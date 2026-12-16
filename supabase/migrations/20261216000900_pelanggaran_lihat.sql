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
