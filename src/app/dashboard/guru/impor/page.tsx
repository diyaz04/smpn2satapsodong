import type { Metadata } from "next";
import Link from "next/link";
import { ImporExcel } from "@/components/dashboard/impor-excel";
import { JudulHalaman, Kartu } from "@/components/ui";
import { wajibIzin } from "@/lib/auth";
import { imporGuru, pratinjauImporGuru } from "../actions";

export const metadata: Metadata = { title: "Impor Guru" };

export default async function ImporGuruHalaman() {
  await wajibIzin("guru.kelola");
  return (
    <>
      <Link href="/dashboard/guru" className="mb-3 inline-block text-sm font-semibold text-brand-700 hover:underline">← Data guru</Link>
      <JudulHalaman judul="Impor guru & staf dari Excel" sub="Cocok dengan ekspor GTK dari Dapodik. Anda melihat pratinjau dulu; tidak ada yang tersimpan sebelum menekan Impor." />
      <Kartu>
        <ImporExcel pratinjau={pratinjauImporGuru} impor={imporGuru} templateHref="/dashboard/guru/template" satuan="guru/staf" />
      </Kartu>
    </>
  );
}
