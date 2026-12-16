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
