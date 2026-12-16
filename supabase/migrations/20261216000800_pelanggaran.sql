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
