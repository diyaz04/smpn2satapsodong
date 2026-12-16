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
