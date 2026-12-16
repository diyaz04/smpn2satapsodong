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
