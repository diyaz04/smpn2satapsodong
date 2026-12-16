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
