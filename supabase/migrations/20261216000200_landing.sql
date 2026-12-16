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
