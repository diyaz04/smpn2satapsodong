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
