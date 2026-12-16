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
