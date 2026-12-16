import type { Metadata } from "next";
import { JudulHalaman, Kartu } from "@/components/ui";
import { wajibIzin } from "@/lib/auth";
import { supabaseServer } from "@/lib/supabase/server";
import { bacaSurat, KUNCI_SURAT } from "@/lib/pelanggaran/inti";
import { EditorAmbang, EditorJenis, FormSurat } from "./editor";

export const metadata: Metadata = { title: "Pengaturan Pelanggaran" };

export default async function PengaturanPelanggaran() {
  await wajibIzin("pelanggaran.atur");
  const db = await supabaseServer();
  const [{ data: jenis }, { data: ambang }, { data: pg }] = await Promise.all([
    db.from("jenis_pelanggaran").select("id, kategori, nama, poin, aktif").order("poin").order("nama"),
    db.from("ambang_pelanggaran").select("id, poin_min, jenis_surat, tindakan, aktif").order("poin_min"),
    db.from("pengaturan").select("nilai").eq("kunci", KUNCI_SURAT).maybeSingle(),
  ]);
  return (
    <>
      <JudulHalaman judul="Pengaturan pelanggaran" sub="Jenis & poin, ambang yang memicu surat otomatis, dan isi surat. Mengubah poin hanya berlaku untuk catatan baru." />
      <div className="space-y-6">
        <Kartu judul="Jenis pelanggaran & poin"><EditorJenis daftar={jenis ?? []} /></Kartu>
        <Kartu judul="Ambang poin & tindak lanjut"><EditorAmbang daftar={(ambang ?? []) as never} /></Kartu>
        <Kartu judul="Template surat"><FormSurat s={bacaSurat(pg?.nilai)} /></Kartu>
      </div>
    </>
  );
}
