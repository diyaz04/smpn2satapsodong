import type { Metadata } from "next";
import { JudulHalaman, Kartu, Kosong } from "@/components/ui";
import { wajibIzin } from "@/lib/auth";
import { supabaseServer } from "@/lib/supabase/server";
import { ambilKkm, semesterAktif, semesterTerkunci } from "@/lib/nilai/data";
import { FormKkm, TombolKunci } from "./form";

export const metadata: Metadata = { title: "KKM & Kunci Nilai" };

export default async function PengaturanNilai() {
  await wajibIzin("nilai.kunci");
  const db = await supabaseServer();
  const [kkm, sem] = await Promise.all([ambilKkm(db), semesterAktif(db)]);
  const terkunci = sem ? await semesterTerkunci(db, sem.id) : false;
  return (
    <>
      <JudulHalaman judul="KKM & kunci nilai" sub="KKM berlaku satu angka untuk semua mapel. Kunci nilai saat semester selesai agar leger tidak berubah." />
      <div className="grid gap-5 lg:grid-cols-2">
        <Kartu judul="KKM"><FormKkm kkm={kkm} /></Kartu>
        <Kartu judul="Kunci nilai semester">
          {sem ? <TombolKunci semesterId={sem.id} nama={`${sem.nama} ${sem.tahun_ajaran.nama}`} terkunci={terkunci} /> : <Kosong>Belum ada semester aktif.</Kosong>}
        </Kartu>
      </div>
    </>
  );
}
