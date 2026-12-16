import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { JudulHalaman, Kosong, Lencana } from "@/components/ui";
import { punya, wajibIzin } from "@/lib/auth";
import { supabaseServer } from "@/lib/supabase/server";
import { ambilGrid, ambilKkm, semesterAktif, semesterTerkunci } from "@/lib/nilai/data";
import { GridNilai } from "./grid";
import { FormKolom } from "./form-kolom";

export const metadata: Metadata = { title: "Input Nilai" };
const UUID = /^[0-9a-f-]{36}$/i;

export default async function HalamanGrid({ params }: PageProps<"/dashboard/nilai/input/[kelas]/[mapel]">) {
  const p = await wajibIzin("nilai.input", "nilai.kunci");
  const { kelas: kelasId, mapel: mapelId } = await params;
  if (!UUID.test(kelasId) || !UUID.test(mapelId)) notFound();
  const db = await supabaseServer();
  const sem = await semesterAktif(db);
  if (!sem) return <Kosong>Belum ada semester aktif.</Kosong>;
  const [{ data: kelas }, { data: mapel }] = await Promise.all([db.from("kelas").select("nama, tahun_ajaran_id").eq("id", kelasId).maybeSingle(), db.from("mapel").select("nama").eq("id", mapelId).maybeSingle()]);
  if (!kelas || !mapel || kelas.tahun_ajaran_id !== sem.tahun_ajaran_id) notFound();
  // Guru hanya boleh membuka mapel-kelas yang ada di jadwalnya (pengunci/admin boleh semua).
  if (!punya(p, "nilai.kunci")) {
    const { data } = await db.from("jadwal").select("id, guru:guru_id!inner(profil_id)").eq("semester_id", sem.id).eq("kelas_id", kelasId).eq("mapel_id", mapelId).eq("guru.profil_id", p.id).limit(1);
    if (!data?.length) notFound();
  }
  const [grid, kkm, terkunci] = await Promise.all([ambilGrid(db, sem.id, kelasId, mapelId), ambilKkm(db), semesterTerkunci(db, sem.id)]);
  const gugus = { semesterId: sem.id, kelasId, mapelId };
  return (
    <>
      <Link href="/dashboard/nilai" className="mb-3 inline-block text-sm font-semibold text-brand-700 hover:underline">← Pilih mapel & kelas</Link>
      <JudulHalaman
        judul={`${mapel.nama} · Kelas ${kelas.nama}`}
        sub={`Semester ${sem.nama} ${sem.tahun_ajaran.nama} · KKM ${kkm}. Rata-rata dihitung otomatis dari semua kolom yang terisi.`}
        aksi={
          <span className="flex flex-wrap items-center gap-2">
            {terkunci ? <Lencana warna="merah">Dikunci</Lencana> : null}
            <a href={`/dashboard/nilai/input/${kelasId}/${mapelId}/ekspor`} className="rounded-xl border border-line bg-white px-4 py-2.5 text-sm font-bold hover:bg-paper">Unduh Excel</a>
          </span>
        }
      />
      {!terkunci ? <FormKolom gugus={gugus} /> : null}
      <GridNilai gugus={gugus} komponen={grid.komponen} siswa={grid.siswa} awal={grid.nilai} kkm={kkm} terkunci={terkunci} />
    </>
  );
}
