-- GABUNGAN SEMUA MIGRASI (dibuat otomatis dari supabase/migrations/*.sql, urut nama file).
-- Untuk database KOSONG saja. Database yang sudah terpasang cukup menjalankan migrasi baru (file terakhir) satu per satu.

-- ===== 20261216000100_fondasi.sql =====
-- =====================================================================
--  TAHAP 1 – FONDASI
--  Akun & peran, hak akses (izin), data master, berkas (Cloudinary),
--  log aktivitas, dan pengaturan umum.
--
--  Prinsip keamanan:
--  * Semua tabel memakai Row Level Security (RLS).
--  * Pengunjung tanpa login (anon) TIDAK punya akses ke tabel-tabel ini.
--  * Peran pengguna hanya bisa di-set lewat app_metadata (oleh server/admin),
--    tidak bisa dari data pendaftaran yang dikirim pengguna.
-- =====================================================================

-- ---------------------------------------------------------------------
-- Fungsi bantu: kolom diubah_pada otomatis
-- ---------------------------------------------------------------------
create or replace function public.set_diubah_pada()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.diubah_pada := now();
  return new;
end;
$$;

-- Apakah permintaan ini dari server (secret key / service role / migrasi)?
create or replace function public.dari_server()
returns boolean
language sql
stable
set search_path = ''
as $$
  select coalesce(auth.jwt() ->> 'role', '') = 'service_role'
      or current_user in ('postgres', 'service_role', 'supabase_admin');
$$;

-- =====================================================================
-- 1. PROFIL PENGGUNA (guru, admin, kepala sekolah, BK)
-- =====================================================================
create table public.profil (
  id            uuid primary key references auth.users (id) on delete cascade,
  nama_lengkap  text not null default '',
  email         text,
  nip           text,
  no_hp         text,
  peran         text not null default 'guru'
                check (peran in ('admin', 'kepsek', 'guru', 'bk')),
  aktif         boolean not null default true,
  foto_berkas_id uuid,
  dibuat_pada   timestamptz not null default now(),
  diubah_pada   timestamptz not null default now()
);
comment on table public.profil is 'Akun dashboard. Wali kelas tidak disimpan di sini: diturunkan dari tabel kelas.';

create trigger profil_diubah_pada
  before update on public.profil
  for each row execute function public.set_diubah_pada();

-- Profil dibuat otomatis saat akun auth dibuat.
-- Peran HANYA dibaca dari app_metadata (tidak bisa diisi pengguna sendiri).
create or replace function public.buat_profil_pengguna_baru()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_peran text := coalesce(nullif(new.raw_app_meta_data ->> 'peran', ''), 'guru');
begin
  if v_peran not in ('admin', 'kepsek', 'guru', 'bk') then
    v_peran := 'guru';
  end if;

  insert into public.profil (id, email, nama_lengkap, peran)
  values (
    new.id,
    new.email,
    coalesce(nullif(new.raw_user_meta_data ->> 'nama_lengkap', ''), split_part(coalesce(new.email, ''), '@', 1)),
    v_peran
  );
  return new;
end;
$$;

create trigger auth_user_dibuat
  after insert on auth.users
  for each row execute function public.buat_profil_pengguna_baru();

-- =====================================================================
-- 2. HAK AKSES (IZIN)
-- =====================================================================
create table public.izin (
  kode       text primary key,
  nama       text not null,
  keterangan text,
  grup       text not null,
  urutan     int not null default 0
);

-- Izin bawaan per peran. 'wali_kelas' diberikan otomatis kepada guru
-- yang menjadi wali kelas di tahun ajaran aktif.
create table public.izin_peran (
  peran     text not null check (peran in ('kepsek', 'guru', 'bk', 'wali_kelas')),
  izin_kode text not null references public.izin (kode) on delete cascade,
  primary key (peran, izin_kode)
);

-- Izin tambahan per akun (dicentang admin di menu Hak Akses).
create table public.izin_pengguna (
  user_id       uuid not null references public.profil (id) on delete cascade,
  izin_kode     text not null references public.izin (kode) on delete cascade,
  diberikan_oleh uuid references public.profil (id) on delete set null,
  dibuat_pada   timestamptz not null default now(),
  primary key (user_id, izin_kode)
);

insert into public.izin (kode, nama, keterangan, grup, urutan) values
  -- Umum
  ('dashboard.lihat',          'Membuka dashboard',                    null,                                              'Umum', 10),
  ('log.lihat',                'Melihat log aktivitas',                null,                                              'Umum', 20),
  ('backup.unduh',             'Mengunduh backup data',                null,                                              'Umum', 30),
  -- Pengguna & master
  ('pengguna.kelola',          'Kelola akun & hak akses',              'Membuat akun guru, mengubah peran, mencentang izin', 'Pengguna & Data Master', 10),
  ('master.kelola',            'Kelola data master',                   'Tahun ajaran, semester, kelas, mapel, hari libur', 'Pengguna & Data Master', 20),
  -- Website
  ('landing.kelola',           'Kelola tampilan landing page',         null,                                              'Website', 10),
  ('berita.kelola',            'Kelola berita',                        null,                                              'Website', 20),
  ('galeri.kelola',            'Kelola galeri',                        null,                                              'Website', 30),
  ('spmb.kelola',              'Kelola Penerimaan Murid Baru',         'Panitia SPMB',                                    'Website', 40),
  -- Data sekolah
  ('siswa.kelola',             'Kelola data siswa',                    null,                                              'Data Sekolah', 10),
  ('guru.kelola',              'Kelola data guru',                     null,                                              'Data Sekolah', 20),
  ('jadwal.kelola',            'Input jadwal guru',                    null,                                              'Data Sekolah', 30),
  -- Absensi guru
  ('absensi_guru.absen',       'Absen masuk/pulang (guru)',            null,                                              'Absensi Guru', 10),
  ('absensi_guru.setujui',     'Menyetujui izin/sakit/dinas guru',     null,                                              'Absensi Guru', 20),
  ('absensi_guru.atur',        'Pengaturan absensi guru & kiosk',      null,                                              'Absensi Guru', 30),
  ('absensi_guru.rekap',       'Melihat rekap absensi semua guru',     null,                                              'Absensi Guru', 40),
  -- Absensi siswa
  ('absensi_siswa.wali',       'Kelola absensi kelas perwalian',       'Tandai S/I/A, koreksi pulang',                    'Absensi Siswa', 10),
  ('absensi_siswa.piket',      'Catat siswa terlambat (guru piket)',   null,                                              'Absensi Siswa', 20),
  ('absensi_siswa.atur',       'Pengaturan absensi siswa & scanner',   null,                                              'Absensi Siswa', 30),
  ('absensi_siswa.rekap',      'Melihat rekap absensi semua kelas',    null,                                              'Absensi Siswa', 40),
  -- Nilai
  ('nilai.input',              'Input nilai mapel sendiri',            'Sesuai jadwal mengajar',                          'Nilai', 10),
  ('nilai.lihat_kelas',        'Melihat nilai semua mapel di kelas perwalian', 'Termasuk export leger',               'Nilai', 20),
  ('nilai.lihat_semua',        'Melihat semua nilai (read-only)',      null,                                              'Nilai', 30),
  ('nilai.kunci',              'Mengunci/membuka nilai semester',      null,                                              'Nilai', 40),
  -- Pelanggaran
  ('pelanggaran.input_kelas',  'Input pelanggaran siswa kelas perwalian', null,                                           'Pelanggaran', 10),
  ('pelanggaran.input',        'Input pelanggaran semua siswa',        null,                                              'Pelanggaran', 20),
  ('pelanggaran.kelola',       'Kelola pelanggaran, surat & pembinaan', 'Guru BK',                                        'Pelanggaran', 30),
  ('pelanggaran.atur',         'Pengaturan jenis, poin & ambang',      null,                                              'Pelanggaran', 40);

insert into public.izin_peran (peran, izin_kode) values
  -- Kepala sekolah: melihat semua (read-only) + menyetujui izin guru
  ('kepsek', 'dashboard.lihat'), ('kepsek', 'log.lihat'),
  ('kepsek', 'absensi_guru.setujui'), ('kepsek', 'absensi_guru.rekap'),
  ('kepsek', 'absensi_siswa.rekap'), ('kepsek', 'nilai.lihat_semua'),
  ('kepsek', 'absensi_guru.absen'),
  -- Guru mapel
  ('guru', 'dashboard.lihat'), ('guru', 'absensi_guru.absen'), ('guru', 'nilai.input'),
  -- Guru BK
  ('bk', 'dashboard.lihat'), ('bk', 'absensi_guru.absen'), ('bk', 'nilai.input'),
  ('bk', 'pelanggaran.input'), ('bk', 'pelanggaran.kelola'),
  -- Wali kelas (otomatis untuk guru yang menjadi wali kelas)
  ('wali_kelas', 'absensi_siswa.wali'), ('wali_kelas', 'nilai.lihat_kelas'),
  ('wali_kelas', 'pelanggaran.input_kelas');

-- =====================================================================
-- 3. DATA MASTER
-- =====================================================================
create table public.tahun_ajaran (
  id          uuid primary key default gen_random_uuid(),
  nama        text not null unique check (nama ~ '^\d{4}/\d{4}$'),
  mulai       date not null,
  selesai     date not null,
  aktif       boolean not null default false,
  dibuat_pada timestamptz not null default now(),
  diubah_pada timestamptz not null default now(),
  check (selesai > mulai)
);
create unique index tahun_ajaran_satu_aktif on public.tahun_ajaran (aktif) where aktif;
create trigger tahun_ajaran_diubah_pada before update on public.tahun_ajaran
  for each row execute function public.set_diubah_pada();

create table public.semester (
  id              uuid primary key default gen_random_uuid(),
  tahun_ajaran_id uuid not null references public.tahun_ajaran (id) on delete cascade,
  nama            text not null check (nama in ('ganjil', 'genap')),
  mulai           date not null,
  selesai         date not null,
  aktif           boolean not null default false,
  dibuat_pada     timestamptz not null default now(),
  diubah_pada     timestamptz not null default now(),
  unique (tahun_ajaran_id, nama),
  check (selesai > mulai)
);
create unique index semester_satu_aktif on public.semester (aktif) where aktif;
create trigger semester_diubah_pada before update on public.semester
  for each row execute function public.set_diubah_pada();

-- Mengaktifkan satu tahun ajaran / semester otomatis menonaktifkan yang lain.
create or replace function public.jaga_satu_aktif()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.aktif then
    if tg_table_name = 'tahun_ajaran' then
      update public.tahun_ajaran set aktif = false where aktif and id <> new.id;
    elsif tg_table_name = 'semester' then
      update public.semester set aktif = false where aktif and id <> new.id;
    end if;
  end if;
  return new;
end;
$$;
create trigger tahun_ajaran_satu_aktif before insert or update of aktif on public.tahun_ajaran
  for each row when (new.aktif) execute function public.jaga_satu_aktif();
create trigger semester_satu_aktif before insert or update of aktif on public.semester
  for each row when (new.aktif) execute function public.jaga_satu_aktif();

create table public.kelas (
  id              uuid primary key default gen_random_uuid(),
  tahun_ajaran_id uuid not null references public.tahun_ajaran (id) on delete cascade,
  tingkat         smallint not null check (tingkat between 7 and 9),
  nama            text not null check (length(trim(nama)) between 1 and 20),
  wali_kelas_id   uuid references public.profil (id) on delete set null,
  dibuat_pada     timestamptz not null default now(),
  diubah_pada     timestamptz not null default now(),
  unique (tahun_ajaran_id, nama)
);
-- Satu guru hanya boleh menjadi wali satu kelas dalam satu tahun ajaran.
create unique index kelas_satu_wali_per_tahun on public.kelas (tahun_ajaran_id, wali_kelas_id)
  where wali_kelas_id is not null;
create index kelas_wali_idx on public.kelas (wali_kelas_id);
create trigger kelas_diubah_pada before update on public.kelas
  for each row execute function public.set_diubah_pada();

create table public.mapel (
  id          uuid primary key default gen_random_uuid(),
  kode        text not null unique check (kode ~ '^[A-Z0-9_]{2,12}$'),
  nama        text not null,
  kelompok    text,
  urutan      int not null default 0,
  aktif       boolean not null default true,
  dibuat_pada timestamptz not null default now(),
  diubah_pada timestamptz not null default now()
);
create trigger mapel_diubah_pada before update on public.mapel
  for each row execute function public.set_diubah_pada();

create table public.hari_libur (
  id          uuid primary key default gen_random_uuid(),
  mulai       date not null,
  selesai     date not null,
  keterangan  text not null,
  jenis       text not null default 'libur_sekolah'
              check (jenis in ('libur_nasional', 'libur_sekolah', 'cuti_bersama', 'lainnya')),
  dibuat_pada timestamptz not null default now(),
  check (selesai >= mulai)
);
create index hari_libur_rentang_idx on public.hari_libur (mulai, selesai);

-- =====================================================================
-- 4. BERKAS (referensi file di Cloudinary)
-- =====================================================================
create table public.berkas (
  id            uuid primary key default gen_random_uuid(),
  public_id     text not null unique,
  resource_type text not null check (resource_type in ('image', 'raw', 'video')),
  tipe_akses    text not null check (tipe_akses in ('upload', 'authenticated')),
  format        text,
  bytes         int,
  lebar         int,
  tinggi        int,
  nama_asli     text,
  folder        text,
  url           text,
  diunggah_oleh uuid default auth.uid() references public.profil (id) on delete set null,
  dibuat_pada   timestamptz not null default now()
);
comment on column public.berkas.tipe_akses is 'upload = publik, authenticated = privat (hanya lewat tautan bertanda tangan)';
comment on column public.berkas.url is 'Hanya diisi untuk berkas publik';

alter table public.profil
  add constraint profil_foto_berkas_fk foreign key (foto_berkas_id)
  references public.berkas (id) on delete set null;

-- =====================================================================
-- 5. LOG AKTIVITAS & PENGATURAN
-- =====================================================================
create table public.log_aktivitas (
  id          bigint generated always as identity primary key,
  user_id     uuid default auth.uid() references public.profil (id) on delete set null,
  aksi        text not null,
  entitas     text,
  entitas_id  text,
  detail      jsonb,
  dibuat_pada timestamptz not null default now()
);
create index log_aktivitas_waktu_idx on public.log_aktivitas (dibuat_pada desc);

create table public.pengaturan (
  kunci       text primary key,
  nilai       jsonb not null,
  diubah_oleh uuid references public.profil (id) on delete set null,
  diubah_pada timestamptz not null default now()
);
create trigger pengaturan_diubah_pada before update on public.pengaturan
  for each row execute function public.set_diubah_pada();

insert into public.pengaturan (kunci, nilai) values
  ('sekolah.identitas', jsonb_build_object(
     'nama', 'SMP Negeri Satu Atap 2 Sodonghilir',
     'nama_singkat', 'SMPN Satu Atap 2 Sodonghilir',
     'kabupaten', 'Kabupaten Tasikmalaya',
     'kecamatan', 'Sodonghilir')),
  ('sistem.keepalive', jsonb_build_object('terakhir', null));

-- =====================================================================
-- 6. FUNGSI HAK AKSES
-- =====================================================================
create or replace function public.adalah_wali_kelas(p_user uuid default auth.uid())
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.kelas k
    join public.tahun_ajaran t on t.id = k.tahun_ajaran_id
    where k.wali_kelas_id = p_user and t.aktif
  );
$$;

create or replace function public.punya_izin(p_kode text)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid   uuid := auth.uid();
  v_peran text;
begin
  if v_uid is null then
    return false;
  end if;

  select peran into v_peran from public.profil where id = v_uid and aktif;
  if v_peran is null then
    return false;                       -- akun tidak ada / dinonaktifkan
  end if;
  if v_peran = 'admin' then
    return true;                        -- admin punya semua izin
  end if;

  return exists (select 1 from public.izin_peran where peran = v_peran and izin_kode = p_kode)
      or exists (select 1 from public.izin_pengguna where user_id = v_uid and izin_kode = p_kode)
      or (exists (select 1 from public.izin_peran where peran = 'wali_kelas' and izin_kode = p_kode)
          and public.adalah_wali_kelas(v_uid));
end;
$$;

-- Daftar semua izin milik pengguna yang sedang login (untuk menu dashboard).
create or replace function public.izin_saya()
returns setof text
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid   uuid := auth.uid();
  v_peran text;
begin
  select peran into v_peran from public.profil where id = v_uid and aktif;
  if v_peran is null then
    return;
  end if;
  if v_peran = 'admin' then
    return query select kode from public.izin;
    return;
  end if;
  return query
    select izin_kode from public.izin_peran where peran = v_peran
    union
    select izin_kode from public.izin_pengguna where user_id = v_uid
    union
    select izin_kode from public.izin_peran
     where peran = 'wali_kelas' and public.adalah_wali_kelas(v_uid);
end;
$$;

revoke all on function public.punya_izin(text) from public, anon;
revoke all on function public.izin_saya() from public, anon;
revoke all on function public.adalah_wali_kelas(uuid) from public, anon;
grant execute on function public.punya_izin(text) to authenticated, service_role;
grant execute on function public.izin_saya() to authenticated, service_role;
grant execute on function public.adalah_wali_kelas(uuid) to authenticated, service_role;

-- =====================================================================
-- 7. PENJAGA PROFIL
--    * Hanya pengelola akun yang boleh mengubah peran/status aktif/email.
--    * Minimal harus selalu ada satu admin aktif.
-- =====================================================================
create or replace function public.ada_admin_aktif_lain(p_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.profil where peran = 'admin' and aktif and id <> p_id);
$$;
revoke all on function public.ada_admin_aktif_lain(uuid) from public, anon;
grant execute on function public.ada_admin_aktif_lain(uuid) to authenticated, service_role;

-- Sengaja BUKAN security definer: current_user harus tetap peran pemanggil
-- supaya dari_server() bisa membedakan server dan pengguna biasa.
create or replace function public.jaga_profil()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' and not public.dari_server() and not public.punya_izin('pengguna.kelola') then
    if new.peran is distinct from old.peran
       or new.aktif is distinct from old.aktif
       or new.email is distinct from old.email then
      raise exception 'Tidak boleh mengubah peran, status, atau email akun sendiri'
        using errcode = '42501';
    end if;
  end if;

  if old.peran = 'admin' and old.aktif
     and (tg_op = 'DELETE' or new.peran <> 'admin' or not new.aktif)
     and not public.ada_admin_aktif_lain(old.id) then
    raise exception 'Minimal harus ada satu admin aktif' using errcode = 'P0001';
  end if;

  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;
create trigger profil_jaga before update or delete on public.profil
  for each row execute function public.jaga_profil();

-- =====================================================================
-- 8. ROW LEVEL SECURITY
-- =====================================================================
alter table public.profil         enable row level security;
alter table public.izin           enable row level security;
alter table public.izin_peran     enable row level security;
alter table public.izin_pengguna  enable row level security;
alter table public.tahun_ajaran   enable row level security;
alter table public.semester       enable row level security;
alter table public.kelas          enable row level security;
alter table public.mapel          enable row level security;
alter table public.hari_libur     enable row level security;
alter table public.berkas         enable row level security;
alter table public.log_aktivitas  enable row level security;
alter table public.pengaturan     enable row level security;

-- Hak dasar tabel: hanya pengguna login. Pengunjung (anon) tidak bisa apa-apa.
revoke all on all tables in schema public from anon;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant all on all tables in schema public to service_role;
grant usage on all sequences in schema public to authenticated, service_role;

-- PROFIL: semua akun aktif boleh melihat daftar rekan (nama, peran);
-- mengubah: diri sendiri (dijaga trigger) atau pengelola akun.
create policy profil_lihat on public.profil for select to authenticated
  using (public.punya_izin('dashboard.lihat') or id = (select auth.uid()));
create policy profil_ubah on public.profil for update to authenticated
  using (id = (select auth.uid()) or public.punya_izin('pengguna.kelola'))
  with check (id = (select auth.uid()) or public.punya_izin('pengguna.kelola'));
create policy profil_hapus on public.profil for delete to authenticated
  using (public.punya_izin('pengguna.kelola') and id <> (select auth.uid()));
-- (Pembuatan profil hanya lewat trigger auth.users.)

-- IZIN: katalog bisa dibaca semua akun; perubahan hanya pengelola akun.
create policy izin_lihat on public.izin for select to authenticated using (true);
create policy izin_peran_lihat on public.izin_peran for select to authenticated using (true);
create policy izin_peran_kelola on public.izin_peran for all to authenticated
  using (public.punya_izin('pengguna.kelola')) with check (public.punya_izin('pengguna.kelola'));
create policy izin_pengguna_lihat on public.izin_pengguna for select to authenticated
  using (user_id = (select auth.uid()) or public.punya_izin('pengguna.kelola'));
create policy izin_pengguna_kelola on public.izin_pengguna for all to authenticated
  using (public.punya_izin('pengguna.kelola')) with check (public.punya_izin('pengguna.kelola'));

-- DATA MASTER: dibaca semua akun; dikelola pemegang izin master.kelola.
create policy tahun_ajaran_lihat on public.tahun_ajaran for select to authenticated using (true);
create policy tahun_ajaran_kelola on public.tahun_ajaran for all to authenticated
  using (public.punya_izin('master.kelola')) with check (public.punya_izin('master.kelola'));
create policy semester_lihat on public.semester for select to authenticated using (true);
create policy semester_kelola on public.semester for all to authenticated
  using (public.punya_izin('master.kelola')) with check (public.punya_izin('master.kelola'));
create policy kelas_lihat on public.kelas for select to authenticated using (true);
create policy kelas_kelola on public.kelas for all to authenticated
  using (public.punya_izin('master.kelola')) with check (public.punya_izin('master.kelola'));
create policy mapel_lihat on public.mapel for select to authenticated using (true);
create policy mapel_kelola on public.mapel for all to authenticated
  using (public.punya_izin('master.kelola')) with check (public.punya_izin('master.kelola'));
create policy hari_libur_lihat on public.hari_libur for select to authenticated using (true);
create policy hari_libur_kelola on public.hari_libur for all to authenticated
  using (public.punya_izin('master.kelola')) with check (public.punya_izin('master.kelola'));

-- BERKAS: dibaca semua akun (tautan privat tetap dibuat server per permintaan);
-- dicatat oleh pengunggah; dihapus pengunggah atau pengelola akun.
create policy berkas_lihat on public.berkas for select to authenticated using (true);
create policy berkas_tambah on public.berkas for insert to authenticated
  with check (diunggah_oleh = (select auth.uid()));
create policy berkas_hapus on public.berkas for delete to authenticated
  using (diunggah_oleh = (select auth.uid()) or public.punya_izin('pengguna.kelola'));

-- LOG: siapa pun yang login boleh menulis log atas namanya sendiri;
-- membaca hanya pemegang izin log.lihat. Log tidak bisa diubah/dihapus.
create policy log_tambah on public.log_aktivitas for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy log_lihat on public.log_aktivitas for select to authenticated
  using (public.punya_izin('log.lihat'));

-- PENGATURAN: dibaca semua akun; diubah admin (pengguna.kelola).
create policy pengaturan_lihat on public.pengaturan for select to authenticated using (true);
create policy pengaturan_kelola on public.pengaturan for all to authenticated
  using (public.punya_izin('pengguna.kelola')) with check (public.punya_izin('pengguna.kelola'));

-- ===== 20261216000200_landing.sql =====
-- =====================================================================
--  TAHAP 2 – LANDING PAGE, BERITA, GALERI
--
--  Model draf → terbit:
--  * Operator mengedit DRAF (tabel landing_section, landing_item, dan
--    pengaturan 'sekolah.identitas' / 'landing.*'). Hanya pemegang izin
--    landing.kelola yang bisa membacanya.
--  * Tombol "Terbitkan" menyalin seluruh draf menjadi SATU baris JSON di
--    landing_terbit. Pengunjung (anon) hanya bisa membaca baris itu.
--  * Berita & galeri punya status sendiri (draft/terbit); pengunjung
--    hanya melihat yang sudah terbit.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. LANDING (draf + terbit)
-- ---------------------------------------------------------------------
create table public.landing_section (
  kunci       text primary key check (kunci ~ '^[a-z_]{3,30}$'),
  tampil      boolean not null default true,
  urutan      int not null default 0,
  konten      jsonb not null default '{}'::jsonb,
  diubah_pada timestamptz not null default now()
);
create trigger landing_section_diubah_pada before update on public.landing_section
  for each row execute function public.set_diubah_pada();

create table public.landing_item (
  id               uuid primary key default gen_random_uuid(),
  section_kunci    text not null references public.landing_section (kunci) on delete cascade,
  urutan           int not null default 0,
  data             jsonb not null default '{}'::jsonb,
  gambar_berkas_id uuid references public.berkas (id) on delete set null,
  dibuat_pada      timestamptz not null default now(),
  diubah_pada      timestamptz not null default now()
);
create index landing_item_urut_idx on public.landing_item (section_kunci, urutan);
create trigger landing_item_diubah_pada before update on public.landing_item
  for each row execute function public.set_diubah_pada();

-- Versi yang dilihat pengunjung: tepat satu baris.
create table public.landing_terbit (
  id               smallint primary key default 1 check (id = 1),
  isi              jsonb not null,
  diterbitkan_pada timestamptz not null default now(),
  diterbitkan_oleh uuid references public.profil (id) on delete set null
);

insert into public.landing_section (kunci, tampil, urutan) values
  ('pengumuman', true,  10),
  ('hero',       true,  20),
  ('sambutan',   true,  30),
  ('statistik',  true,  40),
  ('keunggulan', true,  50),
  ('fasilitas',  true,  60),
  ('ekskul',     true,  70),
  ('prestasi',   true,  80),
  ('berita',     true,  90),
  ('galeri',     true, 100),
  ('testimoni',  true, 110),
  ('kontak',     true, 120);

-- ---------------------------------------------------------------------
-- 2. BERITA
-- ---------------------------------------------------------------------
create table public.berita (
  id               uuid primary key default gen_random_uuid(),
  judul            text not null check (length(trim(judul)) between 3 and 200),
  slug             text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(slug) <= 120),
  ringkasan        text check (length(ringkasan) <= 300),
  isi              text not null default '' check (length(isi) <= 60000),
  kategori         text not null default 'Informasi' check (length(trim(kategori)) between 2 and 40),
  gambar_berkas_id uuid references public.berkas (id) on delete set null,
  gambar_url       text,
  status           text not null default 'draft' check (status in ('draft', 'terbit')),
  tanggal_terbit   timestamptz,
  penulis_id       uuid default auth.uid() references public.profil (id) on delete set null,
  penulis_nama     text,
  dibaca           int not null default 0,
  dibuat_pada      timestamptz not null default now(),
  diubah_pada      timestamptz not null default now(),
  check (status <> 'terbit' or tanggal_terbit is not null)
);
create index berita_terbit_idx on public.berita (tanggal_terbit desc) where status = 'terbit';
create index berita_kategori_idx on public.berita (kategori);
create trigger berita_diubah_pada before update on public.berita
  for each row execute function public.set_diubah_pada();

-- Pengunjung menambah hitungan pembaca lewat fungsi ini saja (hanya berita terbit).
create or replace function public.catat_baca(p_slug text)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.berita
     set dibaca = dibaca + 1
   where slug = p_slug and status = 'terbit' and tanggal_terbit <= now();
$$;
revoke all on function public.catat_baca(text) from public;
grant execute on function public.catat_baca(text) to anon, authenticated, service_role;

-- ---------------------------------------------------------------------
-- 3. GALERI
-- ---------------------------------------------------------------------
create table public.galeri_album (
  id          uuid primary key default gen_random_uuid(),
  judul       text not null check (length(trim(judul)) between 3 and 120),
  slug        text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(slug) <= 120),
  deskripsi   text check (length(deskripsi) <= 600),
  sampul_url  text,
  tanggal     date not null default current_date,
  tampil      boolean not null default true,
  dibuat_pada timestamptz not null default now(),
  diubah_pada timestamptz not null default now()
);
create trigger galeri_album_diubah_pada before update on public.galeri_album
  for each row execute function public.set_diubah_pada();

create table public.galeri_item (
  id          uuid primary key default gen_random_uuid(),
  album_id    uuid not null references public.galeri_album (id) on delete cascade,
  tipe        text not null check (tipe in ('foto', 'video')),
  berkas_id   uuid references public.berkas (id) on delete set null,
  url         text,
  lebar       int,
  tinggi      int,
  youtube_id  text check (youtube_id ~ '^[A-Za-z0-9_-]{11}$'),
  keterangan  text check (length(keterangan) <= 200),
  urutan      int not null default 0,
  dibuat_pada timestamptz not null default now(),
  check ((tipe = 'foto' and url is not null) or (tipe = 'video' and youtube_id is not null))
);
create index galeri_item_album_idx on public.galeri_item (album_id, urutan);

-- ---------------------------------------------------------------------
-- 4. HAK AKSES TABEL (di Supabase asli tabel baru otomatis boleh diakses
--    anon, jadi dicabut eksplisit lalu diberikan seperlunya)
-- ---------------------------------------------------------------------
revoke all on public.landing_section, public.landing_item, public.landing_terbit,
              public.berita, public.galeri_album, public.galeri_item from anon;
grant select, insert, update, delete on public.landing_section, public.landing_item,
              public.landing_terbit, public.berita, public.galeri_album, public.galeri_item to authenticated;
grant all on public.landing_section, public.landing_item, public.landing_terbit,
              public.berita, public.galeri_album, public.galeri_item to service_role;

-- Pengunjung: hanya hal yang memang untuk publik.
grant select on public.landing_terbit to anon;
grant select (id, judul, slug, ringkasan, isi, kategori, gambar_url, status, tanggal_terbit,
              penulis_nama, dibaca, dibuat_pada, diubah_pada) on public.berita to anon;
grant select on public.galeri_album, public.galeri_item to anon;

alter table public.landing_section enable row level security;
alter table public.landing_item    enable row level security;
alter table public.landing_terbit  enable row level security;
alter table public.berita          enable row level security;
alter table public.galeri_album    enable row level security;
alter table public.galeri_item     enable row level security;

-- Draf landing: hanya pengelola landing.
create policy landing_section_kelola on public.landing_section for all to authenticated
  using (public.punya_izin('landing.kelola')) with check (public.punya_izin('landing.kelola'));
create policy landing_item_kelola on public.landing_item for all to authenticated
  using (public.punya_izin('landing.kelola')) with check (public.punya_izin('landing.kelola'));

-- Versi terbit: semua boleh baca; hanya pengelola landing yang boleh menerbitkan.
create policy landing_terbit_lihat on public.landing_terbit for select to anon, authenticated using (true);
create policy landing_terbit_tulis on public.landing_terbit for all to authenticated
  using (public.punya_izin('landing.kelola')) with check (public.punya_izin('landing.kelola'));

-- Berita: pengunjung hanya yang sudah terbit & waktunya tiba.
create policy berita_publik on public.berita for select to anon, authenticated
  using (status = 'terbit' and tanggal_terbit <= now());
create policy berita_kelola on public.berita for all to authenticated
  using (public.punya_izin('berita.kelola')) with check (public.punya_izin('berita.kelola'));

-- Galeri: pengunjung hanya album yang ditampilkan beserta isinya.
create policy galeri_album_publik on public.galeri_album for select to anon, authenticated using (tampil);
create policy galeri_album_kelola on public.galeri_album for all to authenticated
  using (public.punya_izin('galeri.kelola')) with check (public.punya_izin('galeri.kelola'));
create policy galeri_item_publik on public.galeri_item for select to anon, authenticated
  using (exists (select 1 from public.galeri_album a where a.id = album_id and a.tampil));
create policy galeri_item_kelola on public.galeri_item for all to authenticated
  using (public.punya_izin('galeri.kelola')) with check (public.punya_izin('galeri.kelola'));

-- Pemegang izin landing boleh menyimpan identitas sekolah & pengaturan landing.
create policy pengaturan_landing on public.pengaturan for all to authenticated
  using ((kunci = 'sekolah.identitas' or kunci like 'landing.%') and public.punya_izin('landing.kelola'))
  with check ((kunci = 'sekolah.identitas' or kunci like 'landing.%') and public.punya_izin('landing.kelola'));

-- Pengelola konten boleh menghapus berkas publik (gambar website) milik siapa pun.
create policy berkas_hapus_konten on public.berkas for delete to authenticated
  using (tipe_akses = 'upload'
         and (public.punya_izin('landing.kelola') or public.punya_izin('berita.kelola') or public.punya_izin('galeri.kelola')));

-- ===== 20261216000300_guru_siswa.sql =====
-- =====================================================================
-- TAHAP 3: Data guru, data siswa, pembagian kelas, jadwal guru
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. DATA GURU & TENDIK
--    Terpisah dari akun (profil): tidak semua guru/staf punya akun, tetapi
--    semuanya perlu tercatat (Dapodik) dan bisa tampil di website.
-- ---------------------------------------------------------------------
create table public.guru (
  id                uuid primary key default gen_random_uuid(),
  profil_id         uuid unique references public.profil (id) on delete set null,
  nama              text not null check (length(trim(nama)) between 2 and 120),
  nip               text,
  nuptk             text,
  jenis_kelamin     text check (jenis_kelamin in ('L', 'P')),
  tempat_lahir      text,
  tanggal_lahir     date,
  jenis             text not null default 'guru' check (jenis in ('guru', 'tendik')),
  jabatan           text,
  status_pegawai    text,
  mapel_diampu      text,
  no_hp             text,
  email             text,
  foto_berkas_id    uuid references public.berkas (id) on delete set null,
  tampil_web        boolean not null default true,
  urutan_web        int not null default 100,
  aktif             boolean not null default true,
  dibuat_pada       timestamptz not null default now(),
  diubah_pada       timestamptz not null default now()
);
create unique index guru_nip_unik on public.guru (nip) where nip is not null and nip <> '';
create unique index guru_nuptk_unik on public.guru (nuptk) where nuptk is not null and nuptk <> '';
create index guru_nama_idx on public.guru (lower(nama));
create trigger guru_diubah_pada before update on public.guru
  for each row execute function public.set_diubah_pada();

-- ---------------------------------------------------------------------
-- 2. DATA SISWA
-- ---------------------------------------------------------------------
create table public.siswa (
  id              uuid primary key default gen_random_uuid(),
  nisn            text,
  nis             text,
  nik             text,
  nama            text not null check (length(trim(nama)) between 2 and 120),
  jenis_kelamin   text not null check (jenis_kelamin in ('L', 'P')),
  tempat_lahir    text,
  tanggal_lahir   date,
  agama           text,
  alamat          text,
  rt              text,
  rw              text,
  desa            text,
  kecamatan       text,
  nama_ayah       text,
  nama_ibu        text,
  nama_wali       text,
  no_hp_ortu      text,
  asal_sekolah    text,
  tahun_masuk     int check (tahun_masuk between 2000 and 2100),
  tahun_lulus     int check (tahun_lulus between 2000 and 2100),
  -- baru = siswa baru belum aktif (hasil SPMB); aktif; lulus; pindah; keluar; batal
  status          text not null default 'aktif'
                  check (status in ('baru', 'aktif', 'lulus', 'pindah', 'keluar', 'batal')),
  foto_berkas_id  uuid references public.berkas (id) on delete set null,
  data_tambahan   jsonb not null default '{}'::jsonb,
  catatan         text,
  dibuat_pada     timestamptz not null default now(),
  diubah_pada     timestamptz not null default now()
);
create unique index siswa_nisn_unik on public.siswa (nisn) where nisn is not null and nisn <> '';
create unique index siswa_nik_unik  on public.siswa (nik)  where nik is not null and nik <> '';
create unique index siswa_nis_unik  on public.siswa (nis)  where nis is not null and nis <> '';
create index siswa_nama_idx on public.siswa (lower(nama));
create index siswa_status_idx on public.siswa (status);
create trigger siswa_diubah_pada before update on public.siswa
  for each row execute function public.set_diubah_pada();

-- Keanggotaan kelas per tahun ajaran. Tidak ada baris = "belum dibagi".
create table public.anggota_kelas (
  siswa_id        uuid not null references public.siswa (id) on delete cascade,
  tahun_ajaran_id uuid not null references public.tahun_ajaran (id) on delete cascade,
  kelas_id        uuid not null,
  dibuat_pada     timestamptz not null default now(),
  primary key (siswa_id, tahun_ajaran_id)
);
alter table public.kelas add constraint kelas_id_tahun_unik unique (id, tahun_ajaran_id);
alter table public.anggota_kelas
  add constraint anggota_kelas_kelas_fk foreign key (kelas_id, tahun_ajaran_id)
  references public.kelas (id, tahun_ajaran_id) on delete cascade;
create index anggota_kelas_kelas_idx on public.anggota_kelas (kelas_id);

-- ---------------------------------------------------------------------
-- 3. JADWAL GURU
-- ---------------------------------------------------------------------
create table public.jadwal (
  id              uuid primary key default gen_random_uuid(),
  semester_id     uuid not null references public.semester (id) on delete cascade,
  guru_id         uuid not null references public.guru (id) on delete cascade,
  hari            smallint not null check (hari between 1 and 6),   -- 1 = Senin ... 6 = Sabtu
  jam_mulai       time not null,
  jam_selesai     time not null,
  kelas_id        uuid references public.kelas (id) on delete cascade,
  mapel_id        uuid references public.mapel (id) on delete restrict,
  keterangan      text,                                              -- mis. piket, rapat
  dibuat_pada     timestamptz not null default now(),
  check (jam_selesai > jam_mulai)
);
create index jadwal_guru_idx on public.jadwal (guru_id, semester_id, hari);
create index jadwal_kelas_idx on public.jadwal (kelas_id);

-- Satu guru tidak boleh punya dua jadwal yang beririsan pada hari & semester yang sama.
create or replace function public.cek_bentrok_jadwal()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if exists (
    select 1 from public.jadwal j
    where j.guru_id = new.guru_id and j.semester_id = new.semester_id and j.hari = new.hari
      and j.id <> new.id
      and j.jam_mulai < new.jam_selesai and new.jam_mulai < j.jam_selesai
  ) then
    raise exception 'Jadwal bentrok dengan jadwal lain guru ini pada jam yang sama' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
create trigger jadwal_bentrok before insert or update on public.jadwal
  for each row execute function public.cek_bentrok_jadwal();

-- Guru pengganti untuk satu tanggal tertentu.
create table public.jadwal_pengganti (
  id                  uuid primary key default gen_random_uuid(),
  jadwal_id           uuid not null references public.jadwal (id) on delete cascade,
  tanggal             date not null,
  guru_pengganti_id   uuid not null references public.guru (id) on delete cascade,
  alasan              text,
  dibuat_oleh         uuid default auth.uid() references public.profil (id) on delete set null,
  dibuat_pada         timestamptz not null default now(),
  unique (jadwal_id, tanggal)
);
create index jadwal_pengganti_tanggal_idx on public.jadwal_pengganti (tanggal);

-- ---------------------------------------------------------------------
-- 4. FUNGSI BANTU HAK AKSES
-- ---------------------------------------------------------------------
-- Guru yang sedang login (baris guru miliknya), bila ada.
create or replace function public.guru_saya()
returns uuid
language sql stable security definer
set search_path = ''
as $$
  select id from public.guru where profil_id = auth.uid()
$$;

-- Boleh melihat siswa ini? Pengelola siswa, kepala sekolah/rekap, wali kelasnya,
-- atau guru yang mengajar di kelasnya.
create or replace function public.boleh_lihat_siswa(p_siswa uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select public.punya_izin('siswa.kelola')
      or public.punya_izin('absensi_siswa.rekap')
      or public.punya_izin('nilai.lihat_semua')
      or public.punya_izin('pelanggaran.kelola')
      or exists (
        select 1
        from public.anggota_kelas ak
        join public.kelas k on k.id = ak.kelas_id
        where ak.siswa_id = p_siswa
          and (
            k.wali_kelas_id = auth.uid()
            or exists (
              select 1 from public.jadwal j
              join public.guru g on g.id = j.guru_id
              where j.kelas_id = k.id and g.profil_id = auth.uid()
            )
          )
      )
$$;

-- Angka ringkas sekolah untuk landing page (hanya hitungan, tidak membocorkan data pribadi).
create or replace function public.statistik_sekolah()
returns jsonb
language sql stable security definer
set search_path = ''
as $$
  select case when public.punya_izin('landing.kelola') then jsonb_build_object(
    'siswa_aktif', (select count(*) from public.siswa where status = 'aktif'),
    'siswa_laki',  (select count(*) from public.siswa where status = 'aktif' and jenis_kelamin = 'L'),
    'siswa_perempuan', (select count(*) from public.siswa where status = 'aktif' and jenis_kelamin = 'P'),
    'guru',        (select count(*) from public.guru where aktif and jenis = 'guru'),
    'tendik',      (select count(*) from public.guru where aktif and jenis = 'tendik'),
    'rombel',      (select count(*) from public.kelas k join public.tahun_ajaran t on t.id = k.tahun_ajaran_id where t.aktif),
    'mapel',       (select count(*) from public.mapel where aktif)
  ) else '{}'::jsonb end
$$;

-- Daftar guru & staf yang ditampilkan di website (hanya bidang yang memang dipublikasikan).
create or replace function public.guru_untuk_web()
returns table (id uuid, nama text, jabatan text, mapel_diampu text, jenis text, foto_url text)
language sql stable security definer
set search_path = ''
as $$
  select g.id, g.nama, g.jabatan, g.mapel_diampu, g.jenis, b.url
  from public.guru g
  left join public.berkas b on b.id = g.foto_berkas_id and b.tipe_akses = 'upload'
  where g.aktif and g.tampil_web and public.punya_izin('landing.kelola')
  order by g.urutan_web, g.nama
$$;
revoke all on function public.statistik_sekolah(), public.guru_untuk_web(), public.guru_saya(), public.boleh_lihat_siswa(uuid) from public, anon;
grant execute on function public.statistik_sekolah(), public.guru_untuk_web(), public.guru_saya(), public.boleh_lihat_siswa(uuid) to authenticated, service_role;

-- ---------------------------------------------------------------------
-- 5. RLS
-- ---------------------------------------------------------------------
alter table public.guru              enable row level security;
alter table public.siswa             enable row level security;
alter table public.anggota_kelas     enable row level security;
alter table public.jadwal            enable row level security;
alter table public.jadwal_pengganti  enable row level security;

revoke all on public.guru, public.siswa, public.anggota_kelas, public.jadwal, public.jadwal_pengganti from anon;
grant select, insert, update, delete on public.guru, public.siswa, public.anggota_kelas, public.jadwal, public.jadwal_pengganti to authenticated;
grant all on public.guru, public.siswa, public.anggota_kelas, public.jadwal, public.jadwal_pengganti to service_role;

-- GURU: direktori internal bisa dilihat semua akun dashboard; diubah pengelola guru.
create policy guru_lihat on public.guru for select to authenticated
  using (public.punya_izin('dashboard.lihat') or profil_id = (select auth.uid()));
create policy guru_kelola on public.guru for all to authenticated
  using (public.punya_izin('guru.kelola')) with check (public.punya_izin('guru.kelola'));

-- SISWA
create policy siswa_lihat on public.siswa for select to authenticated
  using (public.boleh_lihat_siswa(id));
create policy siswa_kelola on public.siswa for all to authenticated
  using (public.punya_izin('siswa.kelola')) with check (public.punya_izin('siswa.kelola'));

create policy anggota_lihat on public.anggota_kelas for select to authenticated
  using (public.boleh_lihat_siswa(siswa_id));
create policy anggota_kelola on public.anggota_kelas for all to authenticated
  using (public.punya_izin('siswa.kelola')) with check (public.punya_izin('siswa.kelola'));

-- JADWAL: dilihat semua akun dashboard; diinput hanya pemegang jadwal.kelola.
create policy jadwal_lihat on public.jadwal for select to authenticated
  using (public.punya_izin('dashboard.lihat'));
create policy jadwal_kelola on public.jadwal for all to authenticated
  using (public.punya_izin('jadwal.kelola')) with check (public.punya_izin('jadwal.kelola'));
create policy pengganti_lihat on public.jadwal_pengganti for select to authenticated
  using (public.punya_izin('dashboard.lihat'));
create policy pengganti_kelola on public.jadwal_pengganti for all to authenticated
  using (public.punya_izin('jadwal.kelola')) with check (public.punya_izin('jadwal.kelola'));

-- ---------------------------------------------------------------------
-- 6. BAGIAN "GURU & STAF" DI LANDING PAGE
-- ---------------------------------------------------------------------
insert into public.landing_section (kunci, tampil, urutan) values ('guru', true, 85)
on conflict (kunci) do nothing;

-- ===== 20261216000400_spmb.sql =====
-- =====================================================================
-- TAHAP 4: SPMB (Sistem Penerimaan Murid Baru)
--  * Pengaturan umum disimpan di tabel pengaturan (kunci 'spmb.pengaturan').
--  * Pengunjung (anon) TIDAK punya akses langsung ke tabel SPMB. Mereka
--    hanya membaca lewat fungsi spmb_publik(); pendaftaran & cek status
--    dilakukan server (dengan pemeriksaan anti-bot & pembatasan).
--  * Panitia (izin spmb.kelola) mengelola semuanya.
-- =====================================================================

create table public.spmb_jalur (
  id            uuid primary key default gen_random_uuid(),
  kode          text not null unique check (kode ~ '^[a-z0-9_]{2,20}$'),
  nama          text not null check (length(trim(nama)) between 2 and 80),
  deskripsi     text,
  persyaratan   text,                       -- satu syarat per baris (tampil sebagai daftar)
  kuota         int not null default 0 check (kuota >= 0),
  -- cara meranking: skor (besar → atas), jarak (kecil → atas), urutan (siapa mendaftar lebih dulu)
  metode        text not null default 'skor' check (metode in ('skor', 'jarak', 'urutan')),
  urutan        int not null default 0,
  aktif         boolean not null default true,
  dibuat_pada   timestamptz not null default now()
);

-- Berkas yang harus diunggah. jalur_id kosong = berlaku untuk semua jalur.
create table public.spmb_syarat_berkas (
  id        uuid primary key default gen_random_uuid(),
  jalur_id  uuid references public.spmb_jalur (id) on delete cascade,
  label     text not null check (length(trim(label)) between 2 and 80),
  wajib     boolean not null default true,
  urutan    int not null default 0
);

-- Isian tambahan buatan panitia (isian inti — nama, NISN, dst. — tetap di kode).
create table public.spmb_field (
  id        uuid primary key default gen_random_uuid(),
  kunci     text not null unique check (kunci ~ '^[a-z][a-z0-9_]{1,29}$'),
  label     text not null check (length(trim(label)) between 2 and 100),
  tipe      text not null default 'teks' check (tipe in ('teks', 'angka', 'tanggal', 'pilih', 'area')),
  wajib     boolean not null default false,
  pilihan   jsonb not null default '[]'::jsonb,
  urutan    int not null default 0,
  aktif     boolean not null default true
);

create table public.spmb_pendaftar (
  id              uuid primary key default gen_random_uuid(),
  nomor           text not null unique,
  jalur_id        uuid not null references public.spmb_jalur (id) on delete restrict,
  -- isian inti (memetakan ke Data Siswa)
  nama            text not null check (length(trim(nama)) between 2 and 120),
  jenis_kelamin   text not null check (jenis_kelamin in ('L', 'P')),
  nisn            text,
  nik             text,
  tempat_lahir    text,
  tanggal_lahir   date not null,
  agama           text,
  alamat          text,
  rt              text,
  rw              text,
  desa            text,
  kecamatan       text,
  nama_ayah       text,
  nama_ibu        text,
  nama_wali       text,
  no_hp           text not null,
  asal_sekolah    text,
  data_tambahan   jsonb not null default '{}'::jsonb,
  -- proses
  status_berkas   text not null default 'menunggu' check (status_berkas in ('menunggu', 'lengkap', 'perbaikan')),
  status          text not null default 'terdaftar'
                  check (status in ('terdaftar', 'diterima', 'cadangan', 'tidak_diterima', 'mundur')),
  skor            numeric(8, 2),
  jarak_km        numeric(7, 2),
  catatan_panitia text,
  catatan_publik  text,                     -- pesan untuk pendaftar (mis. berkas apa yang perlu diperbaiki)
  daftar_ulang_pada timestamptz,
  siswa_id        uuid references public.siswa (id) on delete set null,
  dibuat_pada     timestamptz not null default now(),
  diubah_pada     timestamptz not null default now()
);
create unique index spmb_nisn_unik on public.spmb_pendaftar (nisn) where nisn is not null and nisn <> '' and status <> 'mundur';
create unique index spmb_nik_unik  on public.spmb_pendaftar (nik)  where nik  is not null and nik  <> '' and status <> 'mundur';
create index spmb_pendaftar_jalur_idx on public.spmb_pendaftar (jalur_id, status);
create trigger spmb_pendaftar_diubah_pada before update on public.spmb_pendaftar
  for each row execute function public.set_diubah_pada();

create table public.spmb_berkas (
  id            uuid primary key default gen_random_uuid(),
  pendaftar_id  uuid not null references public.spmb_pendaftar (id) on delete cascade,
  syarat_id     uuid references public.spmb_syarat_berkas (id) on delete set null,
  label         text not null,
  berkas_id     uuid not null references public.berkas (id) on delete cascade,
  status        text not null default 'menunggu' check (status in ('menunggu', 'sah', 'ditolak')),
  catatan       text,
  dibuat_pada   timestamptz not null default now()
);
create index spmb_berkas_pendaftar_idx on public.spmb_berkas (pendaftar_id);

-- Pembatas laju (anti-spam) untuk pendaftaran & cek status. Hanya server (service role) yang memakainya.
create table public.spmb_batas (
  id          bigint generated always as identity primary key,
  aksi        text not null,
  kunci       text not null,
  dibuat_pada timestamptz not null default now()
);
create index spmb_batas_idx on public.spmb_batas (aksi, kunci, dibuat_pada desc);

alter table public.siswa add column spmb_pendaftar_id uuid references public.spmb_pendaftar (id) on delete set null;

-- ---------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------
alter table public.spmb_jalur         enable row level security;
alter table public.spmb_syarat_berkas enable row level security;
alter table public.spmb_field         enable row level security;
alter table public.spmb_pendaftar     enable row level security;
alter table public.spmb_berkas        enable row level security;
alter table public.spmb_batas         enable row level security;

revoke all on public.spmb_jalur, public.spmb_syarat_berkas, public.spmb_field, public.spmb_pendaftar,
              public.spmb_berkas, public.spmb_batas from anon, authenticated;
grant select, insert, update, delete on public.spmb_jalur, public.spmb_syarat_berkas, public.spmb_field,
              public.spmb_pendaftar, public.spmb_berkas to authenticated;
grant all on public.spmb_jalur, public.spmb_syarat_berkas, public.spmb_field, public.spmb_pendaftar,
              public.spmb_berkas, public.spmb_batas to service_role;
grant usage on all sequences in schema public to service_role;

create policy spmb_jalur_kelola on public.spmb_jalur for all to authenticated
  using (public.punya_izin('spmb.kelola')) with check (public.punya_izin('spmb.kelola'));
create policy spmb_syarat_kelola on public.spmb_syarat_berkas for all to authenticated
  using (public.punya_izin('spmb.kelola')) with check (public.punya_izin('spmb.kelola'));
create policy spmb_field_kelola on public.spmb_field for all to authenticated
  using (public.punya_izin('spmb.kelola')) with check (public.punya_izin('spmb.kelola'));
create policy spmb_pendaftar_kelola on public.spmb_pendaftar for all to authenticated
  using (public.punya_izin('spmb.kelola')) with check (public.punya_izin('spmb.kelola'));
create policy spmb_berkas_kelola on public.spmb_berkas for all to authenticated
  using (public.punya_izin('spmb.kelola')) with check (public.punya_izin('spmb.kelola'));

-- Pengaturan SPMB boleh diubah panitia (selain admin).
create policy pengaturan_spmb on public.pengaturan for all to authenticated
  using (kunci like 'spmb.%' and public.punya_izin('spmb.kelola'))
  with check (kunci like 'spmb.%' and public.punya_izin('spmb.kelola'));

-- Panitia boleh menghapus berkas privat SPMB (saat pendaftar/berkas dihapus).
create policy berkas_hapus_spmb on public.berkas for delete to authenticated
  using (tipe_akses = 'authenticated' and folder like '%/privat/spmb' and public.punya_izin('spmb.kelola'));

insert into public.pengaturan (kunci, nilai) values
  ('spmb.pengaturan', jsonb_build_object('aktif', false, 'label', 'SPMB'))
on conflict (kunci) do nothing;

-- ---------------------------------------------------------------------
-- BACAAN PUBLIK (satu-satunya pintu masuk anon)
-- ---------------------------------------------------------------------
create or replace function public.spmb_publik()
returns jsonb
language sql stable security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'pengaturan', coalesce((select nilai from public.pengaturan where kunci = 'spmb.pengaturan'), '{}'::jsonb)
                  - 'format_nis' - 'penandatangan_nip',
    'jalur', coalesce((select jsonb_agg(jsonb_build_object(
                 'id', j.id, 'kode', j.kode, 'nama', j.nama, 'deskripsi', j.deskripsi,
                 'persyaratan', j.persyaratan, 'kuota', j.kuota) order by j.urutan, j.nama)
               from public.spmb_jalur j where j.aktif), '[]'::jsonb),
    'syarat', coalesce((select jsonb_agg(jsonb_build_object(
                 'id', s.id, 'jalur_id', s.jalur_id, 'label', s.label, 'wajib', s.wajib) order by s.urutan, s.label)
               from public.spmb_syarat_berkas s), '[]'::jsonb),
    'field', coalesce((select jsonb_agg(jsonb_build_object(
                 'kunci', f.kunci, 'label', f.label, 'tipe', f.tipe, 'wajib', f.wajib, 'pilihan', f.pilihan) order by f.urutan, f.label)
               from public.spmb_field f where f.aktif), '[]'::jsonb)
  )
$$;
revoke all on function public.spmb_publik() from public;
grant execute on function public.spmb_publik() to anon, authenticated, service_role;

-- ---------------------------------------------------------------------
-- DITERIMA → DATA SISWA
-- ---------------------------------------------------------------------
-- Nomor induk berikutnya menurut format di pengaturan, mis. "2027####" → 20270001.
create or replace function public.spmb_nis_berikut()
returns text
language plpgsql
set search_path = ''
as $$
declare
  fmt text; tahun text; n int; pre text; suf text; esc_pre text; esc_suf text; maks int;
begin
  select nilai->>'format_nis', coalesce(substring(nilai->>'tahun_ajaran' from '^\d{4}'), to_char(now(), 'YYYY'))
    into fmt, tahun from public.pengaturan where kunci = 'spmb.pengaturan';
  if fmt is null or fmt !~ '#' then return null; end if;
  n := length(substring(fmt from '#+'));
  pre := replace(substring(fmt from '^([^#]*)#'), '{TAHUN}', tahun);
  suf := replace(coalesce(substring(fmt from '#([^#]*)$'), ''), '{TAHUN}', tahun);
  esc_pre := regexp_replace(pre, '([^A-Za-z0-9])', '\\\1', 'g');
  esc_suf := regexp_replace(suf, '([^A-Za-z0-9])', '\\\1', 'g');
  select max(substring(nis from length(pre) + 1 for n)::int) into maks
    from public.siswa where nis ~ ('^' || esc_pre || '\d{' || n || '}' || esc_suf || '$');
  return pre || lpad((coalesce(maks, 0) + 1)::text, n, '0') || suf;
end;
$$;

create or replace function public.spmb_ke_siswa(p_id uuid)
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  v public.spmb_pendaftar%rowtype;
  s uuid;
  tahun int;
begin
  if not public.punya_izin('spmb.kelola') then
    raise exception 'Tidak diizinkan' using errcode = '42501';
  end if;
  select * into v from public.spmb_pendaftar where id = p_id for update;
  if not found then raise exception 'Pendaftar tidak ditemukan' using errcode = 'P0001'; end if;
  if v.siswa_id is not null then
    -- Diterima kembali setelah sempat dibatalkan: hidupkan lagi siswa "baru"-nya.
    update public.siswa set status = 'baru' where id = v.siswa_id and status = 'batal' and spmb_pendaftar_id = v.id;
    return jsonb_build_object('siswa_id', v.siswa_id, 'baru', false, 'duplikat', false);
  end if;

  -- Sudah ada di Data Siswa (NISN/NIK sama)? Tautkan saja, jangan gandakan.
  select id into s from public.siswa
   where (v.nisn is not null and v.nisn <> '' and nisn = v.nisn)
      or (v.nik  is not null and v.nik  <> '' and nik  = v.nik)
   limit 1;
  if s is not null then
    update public.spmb_pendaftar set siswa_id = s where id = v.id;
    return jsonb_build_object('siswa_id', s, 'baru', false, 'duplikat', true);
  end if;

  select coalesce(substring(nilai->>'tahun_ajaran' from '^\d{4}')::int, extract(year from now())::int)
    into tahun from public.pengaturan where kunci = 'spmb.pengaturan';
  insert into public.siswa (nama, jenis_kelamin, nisn, nis, nik, tempat_lahir, tanggal_lahir, agama, alamat, rt, rw, desa, kecamatan,
                            nama_ayah, nama_ibu, nama_wali, no_hp_ortu, asal_sekolah, tahun_masuk, status, data_tambahan, spmb_pendaftar_id)
  values (v.nama, v.jenis_kelamin, nullif(v.nisn, ''), public.spmb_nis_berikut(), nullif(v.nik, ''), v.tempat_lahir, v.tanggal_lahir, v.agama,
          v.alamat, v.rt, v.rw, v.desa, v.kecamatan, v.nama_ayah, v.nama_ibu, v.nama_wali, v.no_hp, v.asal_sekolah,
          coalesce(tahun, extract(year from now())::int), 'baru', v.data_tambahan, v.id)
  returning id into s;
  update public.spmb_pendaftar set siswa_id = s where id = v.id;
  return jsonb_build_object('siswa_id', s, 'baru', true, 'duplikat', false);
end;
$$;

-- Pendaftar mundur / batal diterima: siswa "baru" yang dibuat darinya menjadi "batal".
create or replace function public.spmb_batalkan_siswa(p_id uuid)
returns void
language plpgsql security definer
set search_path = ''
as $$
begin
  if not public.punya_izin('spmb.kelola') then
    raise exception 'Tidak diizinkan' using errcode = '42501';
  end if;
  update public.siswa set status = 'batal'
   where spmb_pendaftar_id = p_id and status = 'baru';
end;
$$;
revoke all on function public.spmb_ke_siswa(uuid), public.spmb_batalkan_siswa(uuid), public.spmb_nis_berikut() from public, anon;
grant execute on function public.spmb_ke_siswa(uuid), public.spmb_batalkan_siswa(uuid), public.spmb_nis_berikut() to authenticated, service_role;

-- ---------------------------------------------------------------------
-- BAGIAN "SPMB" DI LANDING PAGE (tersembunyi sampai operator menyalakannya saat SPMB berlangsung)
-- ---------------------------------------------------------------------
insert into public.landing_section (kunci, tampil, urutan) values ('spmb', false, 45)
on conflict (kunci) do nothing;

-- Satu berkas hanya boleh dipakai satu kali (mencegah berkas orang lain ditempel).
create unique index spmb_berkas_berkas_unik on public.spmb_berkas (berkas_id);

-- Membersihkan unggahan yatim (diunggah tapi pendaftaran tidak jadi dikirim) & catatan pembatas laju lama.
create or replace function public.spmb_bersihkan()
returns table (public_id text, resource_type text)
language plpgsql security definer
set search_path = ''
as $$
begin
  delete from public.spmb_batas where dibuat_pada < now() - interval '2 days';
  return query
    with yatim as (
      delete from public.berkas b
       where b.folder like '%/privat/spmb' and b.diunggah_oleh is null
         and b.dibuat_pada < now() - interval '2 days'
         and not exists (select 1 from public.spmb_berkas sb where sb.berkas_id = b.id)
      returning b.public_id, b.resource_type
    ) select y.public_id, y.resource_type from yatim y;
end;
$$;
revoke all on function public.spmb_bersihkan() from public, anon, authenticated;
grant execute on function public.spmb_bersihkan() to service_role;

-- ===== 20261216000500_absensi_guru.sql =====
-- =====================================================================
-- TAHAP 5 · ABSENSI GURU
--  QR dinamis di kiosk + GPS (radius) + selfie. Pencatatan absen hanya lewat
--  server (memeriksa QR, jarak, jam), jadi pengguna biasa TIDAK bisa
--  menulis langsung ke tabel absensi_guru.
-- =====================================================================

-- 1. Absensi harian (satu baris per akun per tanggal)
create table public.absensi_guru (
  id               uuid primary key default gen_random_uuid(),
  profil_id        uuid not null references public.profil (id) on delete cascade,
  tanggal          date not null,
  status           text not null check (status in ('hadir', 'terlambat', 'izin', 'sakit', 'dinas', 'alpa')),
  sumber           text not null default 'qr' check (sumber in ('qr', 'manual')),

  masuk_pada       timestamptz,
  masuk_lat        double precision,
  masuk_lng        double precision,
  masuk_jarak_m    int,
  masuk_akurasi_m  int,
  masuk_selfie_id  uuid references public.berkas (id) on delete set null,

  pulang_pada      timestamptz,
  pulang_lat       double precision,
  pulang_lng       double precision,
  pulang_jarak_m   int,
  pulang_akurasi_m int,
  pulang_selfie_id uuid references public.berkas (id) on delete set null,

  perangkat        text,                                   -- sidik perangkat (acak, dari browser)
  curiga           text[] not null default '{}',           -- penanda untuk audit
  catatan          text,
  dicatat_oleh     uuid references public.profil (id) on delete set null,
  dibuat_pada      timestamptz not null default now(),
  diubah_pada      timestamptz not null default now(),
  unique (profil_id, tanggal)
);
create index absensi_guru_tanggal_idx on public.absensi_guru (tanggal);
create trigger absensi_guru_diubah_pada before update on public.absensi_guru
  for each row execute function public.set_diubah_pada();

-- 2. Pengajuan izin / sakit / dinas
create table public.izin_guru (
  id              uuid primary key default gen_random_uuid(),
  profil_id       uuid not null default auth.uid() references public.profil (id) on delete cascade,
  jenis           text not null check (jenis in ('izin', 'sakit', 'dinas')),
  mulai           date not null,
  selesai         date not null,
  alasan          text not null check (length(trim(alasan)) between 3 and 500),
  berkas_id       uuid references public.berkas (id) on delete set null,
  status          text not null default 'menunggu' check (status in ('menunggu', 'disetujui', 'ditolak')),
  catatan_pemroses text,
  diproses_oleh   uuid references public.profil (id) on delete set null,
  diproses_pada   timestamptz,
  dibuat_pada     timestamptz not null default now(),
  check (selesai >= mulai),
  check (selesai - mulai <= 60)
);
create index izin_guru_profil_idx on public.izin_guru (profil_id, mulai);
create index izin_guru_status_idx on public.izin_guru (status);

-- 3. RLS
alter table public.absensi_guru enable row level security;
alter table public.izin_guru    enable row level security;

-- Absensi: dibaca pemilik atau pemegang izin rekap/pengaturan. Tidak ada kebijakan tulis
-- (semua penulisan lewat server dengan kunci layanan setelah QR/GPS/jam diperiksa).
create policy absensi_guru_lihat on public.absensi_guru for select to authenticated
  using (profil_id = (select auth.uid())
         or public.punya_izin('absensi_guru.rekap') or public.punya_izin('absensi_guru.atur'));

-- Izin: guru mengajukan & melihat miliknya; penyetuju melihat semua.
create policy izin_guru_lihat on public.izin_guru for select to authenticated
  using (profil_id = (select auth.uid())
         or public.punya_izin('absensi_guru.setujui') or public.punya_izin('absensi_guru.rekap'));
create policy izin_guru_ajukan on public.izin_guru for insert to authenticated
  with check (profil_id = (select auth.uid()) and status = 'menunggu');
create policy izin_guru_batal on public.izin_guru for delete to authenticated
  using (profil_id = (select auth.uid()) and status = 'menunggu');
create policy izin_guru_proses on public.izin_guru for update to authenticated
  using (public.punya_izin('absensi_guru.setujui'))
  with check (public.punya_izin('absensi_guru.setujui'));

-- Pengaturan absensi boleh diubah pemegang izin absensi_guru.atur (selain admin).
create policy pengaturan_absensi on public.pengaturan for all to authenticated
  using (kunci like 'absensi_guru.%' and public.punya_izin('absensi_guru.atur'))
  with check (kunci like 'absensi_guru.%' and public.punya_izin('absensi_guru.atur'));

-- Pemegang izin atur boleh menghapus selfie absensi (privat) bila rekap dihapus/dibersihkan manual.
create policy berkas_hapus_selfie on public.berkas for delete to authenticated
  using (tipe_akses = 'authenticated' and folder like '%/privat/selfie-absen' and public.punya_izin('absensi_guru.atur'));

insert into public.pengaturan (kunci, nilai) values
  ('absensi_guru.pengaturan', jsonb_build_object(
    'aktif', false,
    'lat', null,
    'lng', null,
    'radius_m', 100,
    'toleransi_menit', 10,
    'jam_masuk', '07:00',
    'jam_pulang', '14:00',
    'hari_kerja', jsonb_build_array(1, 2, 3, 4, 5, 6),
    'wajib_selfie', true,
    'wajib_pulang', false
  ))
on conflict (kunci) do nothing;

-- 4. Pembersihan: selfie lebih dari 6 bulan dihapus (rekap tetap ada). Dipanggil cron harian.
create or replace function public.absensi_bersihkan()
returns table (public_id text, resource_type text)
language plpgsql security definer
set search_path = ''
as $$
begin
  return query
    with lama as (
      delete from public.berkas b
       where b.folder like '%/privat/selfie-absen'
         and b.dibuat_pada < now() - interval '6 months'
      returning b.public_id, b.resource_type
    ) select l.public_id, l.resource_type from lama l;
end;
$$;
revoke all on function public.absensi_bersihkan() from public, anon, authenticated;
grant execute on function public.absensi_bersihkan() to service_role;

-- Hak tabel eksplisit (tabel baru tidak otomatis ikut hak migrasi sebelumnya).
-- absensi_guru: pengguna login hanya boleh MEMBACA (dibatasi RLS); penulisan lewat server (service_role).
grant select on public.absensi_guru to authenticated;
grant select, insert, update, delete on public.izin_guru to authenticated;
grant all on public.absensi_guru, public.izin_guru to service_role;

-- ===== 20261216000600_absensi_siswa.sql =====
-- =====================================================================
-- TAHAP 6 · KARTU SISWA & ABSENSI SISWA
--  Kartu ber-QR acak (kode acak, bukan NISN). Cetak ulang mematikan kode lama.
--  Scanner di laptop gerbang mencatat masuk/pulang. Semua penulisan lewat server
--  (kunci layanan) setelah izin & aturan jam diperiksa; pengguna hanya bisa MEMBACA.
-- =====================================================================

-- 1. Kartu siswa
create table public.kartu_siswa (
  id          uuid primary key default gen_random_uuid(),
  siswa_id    uuid not null references public.siswa (id) on delete cascade,
  kode        text not null unique check (length(kode) between 12 and 40),
  aktif       boolean not null default true,
  dibuat_oleh uuid references public.profil (id) on delete set null,
  dibuat_pada timestamptz not null default now(),
  dicabut_pada timestamptz
);
-- Hanya satu kartu aktif per siswa.
create unique index kartu_siswa_satu_aktif on public.kartu_siswa (siswa_id) where aktif;

-- 2. Absensi harian siswa (satu baris per siswa per tanggal)
create table public.absensi_siswa (
  id           uuid primary key default gen_random_uuid(),
  siswa_id     uuid not null references public.siswa (id) on delete cascade,
  tanggal      date not null,
  kelas_id     uuid references public.kelas (id) on delete set null,
  status       text not null check (status in ('hadir', 'terlambat', 'izin', 'sakit', 'alpa')),
  masuk_pada   timestamptz,
  pulang_pada  timestamptz,
  sumber       text not null default 'scan' check (sumber in ('scan', 'piket', 'wali')),
  catatan      text,
  dicatat_oleh uuid references public.profil (id) on delete set null,
  dibuat_pada  timestamptz not null default now(),
  diubah_pada  timestamptz not null default now(),
  unique (siswa_id, tanggal)
);
create index absensi_siswa_tanggal_idx on public.absensi_siswa (tanggal, kelas_id);
create trigger absensi_siswa_diubah_pada before update on public.absensi_siswa
  for each row execute function public.set_diubah_pada();

-- 3. RLS
alter table public.kartu_siswa   enable row level security;
alter table public.absensi_siswa enable row level security;

-- Kartu: hanya pengelola siswa / pengatur absensi siswa yang boleh melihat kode.
create policy kartu_siswa_lihat on public.kartu_siswa for select to authenticated
  using (public.punya_izin('siswa.kelola') or public.punya_izin('absensi_siswa.atur'));

-- Absensi: wali kelas, pengajar kelas, rekap, piket, dan pengatur boleh melihat.
create policy absensi_siswa_lihat on public.absensi_siswa for select to authenticated
  using (public.boleh_lihat_siswa(siswa_id)
         or public.punya_izin('absensi_siswa.piket') or public.punya_izin('absensi_siswa.atur'));

-- Pengaturan absensi siswa boleh diubah pemegang izin absensi_siswa.atur.
create policy pengaturan_absensi_siswa on public.pengaturan for all to authenticated
  using (kunci like 'absensi_siswa.%' and public.punya_izin('absensi_siswa.atur'))
  with check (kunci like 'absensi_siswa.%' and public.punya_izin('absensi_siswa.atur'));

-- Jam default per hari: Senin–Kamis pulang 14.00, Jumat 11.00, Sabtu 12.00; Minggu libur.
insert into public.pengaturan (kunci, nilai) values
  ('absensi_siswa.pengaturan', jsonb_build_object(
    'aktif', false,
    'ambang_alpa', 3,
    'hari', jsonb_build_object(
      '1', jsonb_build_object('aktif', true,  'masuk_mulai', '06:00', 'tepat', '07:15', 'tutup', '08:00', 'pulang', '14:00'),
      '2', jsonb_build_object('aktif', true,  'masuk_mulai', '06:00', 'tepat', '07:15', 'tutup', '08:00', 'pulang', '14:00'),
      '3', jsonb_build_object('aktif', true,  'masuk_mulai', '06:00', 'tepat', '07:15', 'tutup', '08:00', 'pulang', '14:00'),
      '4', jsonb_build_object('aktif', true,  'masuk_mulai', '06:00', 'tepat', '07:15', 'tutup', '08:00', 'pulang', '14:00'),
      '5', jsonb_build_object('aktif', true,  'masuk_mulai', '06:00', 'tepat', '07:15', 'tutup', '08:00', 'pulang', '11:00'),
      '6', jsonb_build_object('aktif', true,  'masuk_mulai', '06:00', 'tepat', '07:15', 'tutup', '08:00', 'pulang', '12:00'),
      '7', jsonb_build_object('aktif', false, 'masuk_mulai', '06:00', 'tepat', '07:15', 'tutup', '08:00', 'pulang', '12:00')
    )
  ))
on conflict (kunci) do nothing;

-- Hak tabel eksplisit. Pengguna login hanya membaca (dibatasi RLS); penulisan lewat server (service_role).
grant select on public.kartu_siswa, public.absensi_siswa to authenticated;
grant all on public.kartu_siswa, public.absensi_siswa to service_role;

-- ===== 20261216000700_nilai.sql =====
-- =====================================================================
-- TAHAP 7 · NILAI HARIAN
--  Per semester + kelas + mapel: kolom penilaian (Tugas, UH, Praktik, Proyek) dan nilai tiap siswa.
--  Rata-rata sederhana, KKM tunggal (pengaturan nilai.pengaturan). Semester bisa dikunci.
--  Penulisan lewat server (kunci layanan) setelah hak input sesuai jadwal diperiksa;
--  pengguna hanya bisa MEMBACA, dibatasi RLS.
-- =====================================================================

create table public.komponen_nilai (
  id          uuid primary key default gen_random_uuid(),
  semester_id uuid not null references public.semester (id) on delete cascade,
  kelas_id    uuid not null references public.kelas (id) on delete cascade,
  mapel_id    uuid not null references public.mapel (id) on delete cascade,
  nama        text not null check (length(trim(nama)) between 1 and 40),
  jenis       text not null check (jenis in ('tugas', 'uh', 'praktik', 'proyek')),
  urutan      int not null default 0,
  dibuat_pada timestamptz not null default now(),
  unique (semester_id, kelas_id, mapel_id, nama)
);
create index komponen_nilai_kelas_idx on public.komponen_nilai (semester_id, kelas_id, mapel_id);

create table public.nilai (
  komponen_id uuid not null references public.komponen_nilai (id) on delete cascade,
  siswa_id    uuid not null references public.siswa (id) on delete cascade,
  nilai       numeric(5, 2) not null check (nilai between 0 and 100),
  diubah_oleh uuid references public.profil (id) on delete set null,
  diubah_pada timestamptz not null default now(),
  primary key (komponen_id, siswa_id)
);
create index nilai_siswa_idx on public.nilai (siswa_id);

-- Baris ada = nilai semester itu terkunci (tak bisa diubah sampai dibuka).
create table public.nilai_kunci (
  semester_id uuid primary key references public.semester (id) on delete cascade,
  dikunci_oleh uuid references public.profil (id) on delete set null,
  dikunci_pada timestamptz not null default now()
);

-- Siapa boleh MELIHAT nilai satu mapel di satu kelas.
create or replace function public.boleh_lihat_nilai(p_semester uuid, p_kelas uuid, p_mapel uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select public.punya_izin('nilai.lihat_semua')
      or (public.punya_izin('nilai.lihat_kelas')
          and exists (select 1 from public.kelas k where k.id = p_kelas and k.wali_kelas_id = auth.uid()))
      or exists (
        select 1
        from public.jadwal j
        join public.guru g on g.id = j.guru_id
        where g.profil_id = auth.uid()
          and j.semester_id = p_semester and j.kelas_id = p_kelas and j.mapel_id = p_mapel
      )
$$;
revoke all on function public.boleh_lihat_nilai(uuid, uuid, uuid) from public, anon;
grant execute on function public.boleh_lihat_nilai(uuid, uuid, uuid) to authenticated, service_role;

alter table public.komponen_nilai enable row level security;
alter table public.nilai          enable row level security;
alter table public.nilai_kunci    enable row level security;

create policy komponen_nilai_lihat on public.komponen_nilai for select to authenticated
  using (public.boleh_lihat_nilai(semester_id, kelas_id, mapel_id));
create policy nilai_lihat on public.nilai for select to authenticated
  using (exists (
    select 1 from public.komponen_nilai k
    where k.id = komponen_id and public.boleh_lihat_nilai(k.semester_id, k.kelas_id, k.mapel_id)
  ));
create policy nilai_kunci_lihat on public.nilai_kunci for select to authenticated using (true);

-- KKM & pengaturan nilai diubah pemegang izin nilai.kunci.
create policy pengaturan_nilai on public.pengaturan for all to authenticated
  using (kunci like 'nilai.%' and public.punya_izin('nilai.kunci'))
  with check (kunci like 'nilai.%' and public.punya_izin('nilai.kunci'));

insert into public.pengaturan (kunci, nilai) values ('nilai.pengaturan', '{"kkm": 75}'::jsonb)
on conflict (kunci) do nothing;

grant select on public.komponen_nilai, public.nilai, public.nilai_kunci to authenticated;
grant all on public.komponen_nilai, public.nilai, public.nilai_kunci to service_role;

-- ===== 20261216000800_pelanggaran.sql =====
-- =====================================================================
-- TAHAP 8 · PELANGGARAN & PRESTASI
--  Master jenis & poin, ambang & tindakan (diatur admin), pencatatan pelanggaran dengan
--  foto bukti privat, akumulasi poin per tahun ajaran, surat otomatis saat melewati ambang
--  (nomor otomatis), kasus & catatan pembinaan BK, dan prestasi.
--  Penulisan lewat server (kunci layanan) setelah izin diperiksa; pengguna hanya MEMBACA (RLS).
-- =====================================================================

create table public.jenis_pelanggaran (
  id          uuid primary key default gen_random_uuid(),
  kategori    text not null check (kategori in ('ringan', 'sedang', 'berat')),
  nama        text not null check (length(trim(nama)) between 2 and 120),
  poin        int not null check (poin between 1 and 1000),
  aktif       boolean not null default true,
  dibuat_pada timestamptz not null default now(),
  unique (nama)
);

-- Saat akumulasi poin siswa (per tahun ajaran) mencapai poin_min, surat dibuat otomatis.
create table public.ambang_pelanggaran (
  id          uuid primary key default gen_random_uuid(),
  poin_min    int not null unique check (poin_min between 1 and 5000),
  jenis_surat text not null check (jenis_surat in ('peringatan', 'panggilan')),
  tindakan    text not null check (length(trim(tindakan)) between 3 and 200),
  aktif       boolean not null default true,
  dibuat_pada timestamptz not null default now()
);

create table public.pelanggaran (
  id              uuid primary key default gen_random_uuid(),
  siswa_id        uuid not null references public.siswa (id) on delete cascade,
  tahun_ajaran_id uuid not null references public.tahun_ajaran (id) on delete cascade,
  jenis_id        uuid references public.jenis_pelanggaran (id) on delete set null,
  jenis_nama      text not null,                      -- salinan agar riwayat tak berubah bila master diubah
  kategori        text not null,
  poin            int not null check (poin >= 1),     -- salinan poin saat dicatat
  tanggal         date not null,
  kelas_id        uuid references public.kelas (id) on delete set null,
  keterangan      text,
  bukti_berkas_id uuid references public.berkas (id) on delete set null,
  dicatat_oleh    uuid references public.profil (id) on delete set null,
  dibuat_pada     timestamptz not null default now()
);
create index pelanggaran_siswa_idx on public.pelanggaran (siswa_id, tahun_ajaran_id);
create index pelanggaran_tanggal_idx on public.pelanggaran (tanggal);

create table public.prestasi (
  id           uuid primary key default gen_random_uuid(),
  siswa_id     uuid not null references public.siswa (id) on delete cascade,
  tanggal      date not null,
  nama         text not null check (length(trim(nama)) between 2 and 160),
  tingkat      text not null check (tingkat in ('sekolah', 'kecamatan', 'kabupaten', 'provinsi', 'nasional', 'internasional')),
  peringkat    text,
  catatan      text,
  dicatat_oleh uuid references public.profil (id) on delete set null,
  dibuat_pada  timestamptz not null default now()
);
create index prestasi_siswa_idx on public.prestasi (siswa_id);

-- Penomoran surat per tahun, atomik.
create table public.surat_urut (
  tahun    int primary key,
  terakhir int not null default 0
);
create or replace function public.nomor_surat_berikut(p_tahun int)
returns int
language sql
security definer
set search_path = ''
as $$
  insert into public.surat_urut as s (tahun, terakhir) values (p_tahun, 1)
  on conflict (tahun) do update set terakhir = s.terakhir + 1
  returning terakhir
$$;
revoke all on function public.nomor_surat_berikut(int) from public, anon, authenticated;
grant execute on function public.nomor_surat_berikut(int) to service_role;

create table public.surat_pelanggaran (
  id              uuid primary key default gen_random_uuid(),
  nomor           text not null unique,
  siswa_id        uuid not null references public.siswa (id) on delete cascade,
  tahun_ajaran_id uuid not null references public.tahun_ajaran (id) on delete cascade,
  ambang_id       uuid references public.ambang_pelanggaran (id) on delete set null,
  jenis_surat     text not null check (jenis_surat in ('peringatan', 'panggilan')),
  poin_saat_terbit int not null,
  tindakan        text not null,
  kelas_nama      text,
  tanggal         date not null,
  status          text not null default 'baru' check (status in ('baru', 'dicetak')),
  dibuat_pada     timestamptz not null default now(),
  -- satu surat per ambang per siswa per tahun ajaran
  unique (siswa_id, tahun_ajaran_id, ambang_id)
);
create index surat_status_idx on public.surat_pelanggaran (status);

create table public.kasus_bk (
  id              uuid primary key default gen_random_uuid(),
  siswa_id        uuid not null references public.siswa (id) on delete cascade,
  tahun_ajaran_id uuid not null references public.tahun_ajaran (id) on delete cascade,
  status          text not null default 'baru' check (status in ('baru', 'pembinaan', 'selesai')),
  ringkasan       text not null,
  dibuat_pada     timestamptz not null default now(),
  diubah_pada     timestamptz not null default now()
);
create index kasus_bk_siswa_idx on public.kasus_bk (siswa_id);
create trigger kasus_bk_diubah_pada before update on public.kasus_bk
  for each row execute function public.set_diubah_pada();

create table public.catatan_pembinaan (
  id          uuid primary key default gen_random_uuid(),
  kasus_id    uuid not null references public.kasus_bk (id) on delete cascade,
  tanggal     date not null,
  catatan     text not null check (length(trim(catatan)) >= 2),
  dibuat_oleh uuid references public.profil (id) on delete set null,
  dibuat_pada timestamptz not null default now()
);
create index catatan_pembinaan_kasus_idx on public.catatan_pembinaan (kasus_id);

-- Siapa boleh MELIHAT catatan pelanggaran/prestasi siswa.
create or replace function public.boleh_lihat_pelanggaran(p_siswa uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select public.punya_izin('pelanggaran.kelola')
      or public.punya_izin('pelanggaran.input')
      or public.punya_izin('pelanggaran.atur')
      or (public.punya_izin('pelanggaran.input_kelas') and exists (
            select 1 from public.anggota_kelas ak
            join public.kelas k on k.id = ak.kelas_id
            where ak.siswa_id = p_siswa and k.wali_kelas_id = auth.uid()))
$$;
revoke all on function public.boleh_lihat_pelanggaran(uuid) from public, anon;
grant execute on function public.boleh_lihat_pelanggaran(uuid) to authenticated, service_role;

create or replace function public.punya_izin_pelanggaran()
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select public.punya_izin('pelanggaran.kelola') or public.punya_izin('pelanggaran.input')
      or public.punya_izin('pelanggaran.atur') or public.punya_izin('pelanggaran.input_kelas')
$$;
revoke all on function public.punya_izin_pelanggaran() from public, anon;
grant execute on function public.punya_izin_pelanggaran() to authenticated, service_role;

alter table public.jenis_pelanggaran  enable row level security;
alter table public.ambang_pelanggaran enable row level security;
alter table public.pelanggaran        enable row level security;
alter table public.prestasi           enable row level security;
alter table public.surat_urut         enable row level security;
alter table public.surat_pelanggaran  enable row level security;
alter table public.kasus_bk           enable row level security;
alter table public.catatan_pembinaan  enable row level security;

create policy jenis_pelanggaran_lihat on public.jenis_pelanggaran for select to authenticated using (public.punya_izin_pelanggaran());
create policy ambang_pelanggaran_lihat on public.ambang_pelanggaran for select to authenticated using (public.punya_izin_pelanggaran());
create policy pelanggaran_lihat on public.pelanggaran for select to authenticated using (public.boleh_lihat_pelanggaran(siswa_id));
create policy prestasi_lihat on public.prestasi for select to authenticated using (public.boleh_lihat_pelanggaran(siswa_id));
-- Surat, kasus & catatan pembinaan: hanya BK (kelola) dan pengatur.
create policy surat_pelanggaran_lihat on public.surat_pelanggaran for select to authenticated
  using (public.punya_izin('pelanggaran.kelola') or public.punya_izin('pelanggaran.atur'));
create policy kasus_bk_lihat on public.kasus_bk for select to authenticated
  using (public.punya_izin('pelanggaran.kelola') or public.punya_izin('pelanggaran.atur'));
create policy catatan_pembinaan_lihat on public.catatan_pembinaan for select to authenticated
  using (public.punya_izin('pelanggaran.kelola') or public.punya_izin('pelanggaran.atur'));

-- Pengaturan surat (penandatangan, isi) oleh pengatur.
create policy pengaturan_pelanggaran on public.pengaturan for all to authenticated
  using (kunci like 'pelanggaran.%' and public.punya_izin('pelanggaran.atur'))
  with check (kunci like 'pelanggaran.%' and public.punya_izin('pelanggaran.atur'));

-- Data awal (bisa diubah admin): contoh jenis pelanggaran & ambang.
insert into public.jenis_pelanggaran (kategori, nama, poin) values
  ('ringan', 'Terlambat masuk sekolah', 3),
  ('ringan', 'Seragam/atribut tidak lengkap', 5),
  ('ringan', 'Rambut/kuku tidak sesuai aturan', 5),
  ('ringan', 'Tidak mengerjakan tugas', 5),
  ('ringan', 'Membuat gaduh di kelas', 5),
  ('sedang', 'Tidak hadir tanpa keterangan (membolos)', 15),
  ('sedang', 'Membawa HP tanpa izin', 10),
  ('sedang', 'Menyontek saat ulangan', 15),
  ('sedang', 'Merusak fasilitas sekolah', 20),
  ('berat', 'Berkelahi', 40),
  ('berat', 'Merokok / membawa rokok', 40),
  ('berat', 'Perundungan (bullying)', 50),
  ('berat', 'Membawa benda tajam / berbahaya', 50)
on conflict (nama) do nothing;
insert into public.ambang_pelanggaran (poin_min, jenis_surat, tindakan) values
  (25, 'peringatan', 'Surat peringatan pertama dan pembinaan oleh wali kelas'),
  (50, 'panggilan', 'Pemanggilan orang tua/wali dan pembinaan oleh guru BK'),
  (75, 'panggilan', 'Pemanggilan orang tua/wali bersama kepala sekolah dan perjanjian tertulis')
on conflict (poin_min) do nothing;

grant select on public.jenis_pelanggaran, public.ambang_pelanggaran, public.pelanggaran, public.prestasi,
  public.surat_pelanggaran, public.kasus_bk, public.catatan_pembinaan to authenticated;
grant all on public.jenis_pelanggaran, public.ambang_pelanggaran, public.pelanggaran, public.prestasi,
  public.surat_urut, public.surat_pelanggaran, public.kasus_bk, public.catatan_pembinaan to service_role;

-- ===== 20261216000900_pelanggaran_lihat.sql =====
-- =====================================================================
-- TAHAP 10: izin "pelanggaran.lihat" (hanya baca)
--   Untuk kepala sekolah (dan akun lain yang diberi admin): melihat catatan pelanggaran,
--   prestasi, dan rekap SEMUA siswa tanpa bisa mengubah apa pun. Surat, kasus & catatan
--   pembinaan BK TETAP hanya untuk BK/admin (tidak ikut terbuka).
--   Aman dijalankan sekali pada database yang sudah ada.
-- =====================================================================

insert into public.izin (kode, nama, keterangan, grup, urutan) values
  ('pelanggaran.lihat', 'Melihat pelanggaran & prestasi semua siswa (hanya baca)',
   'Tidak termasuk surat, kasus & catatan pembinaan BK', 'Pelanggaran', 5)
on conflict (kode) do nothing;

insert into public.izin_peran (peran, izin_kode) values ('kepsek', 'pelanggaran.lihat')
on conflict do nothing;

create or replace function public.boleh_lihat_pelanggaran(p_siswa uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select public.punya_izin('pelanggaran.kelola')
      or public.punya_izin('pelanggaran.input')
      or public.punya_izin('pelanggaran.atur')
      or public.punya_izin('pelanggaran.lihat')
      or (public.punya_izin('pelanggaran.input_kelas') and exists (
            select 1 from public.anggota_kelas ak
            join public.kelas k on k.id = ak.kelas_id
            where ak.siswa_id = p_siswa and k.wali_kelas_id = auth.uid()))
$$;

create or replace function public.punya_izin_pelanggaran()
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select public.punya_izin('pelanggaran.kelola') or public.punya_izin('pelanggaran.input')
      or public.punya_izin('pelanggaran.atur') or public.punya_izin('pelanggaran.input_kelas')
      or public.punya_izin('pelanggaran.lihat')
$$;
