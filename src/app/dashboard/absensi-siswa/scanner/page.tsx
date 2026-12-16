import type { Metadata } from "next";
import { JudulHalaman } from "@/components/ui";
import { wajibIzin } from "@/lib/auth";
import { supabaseServer } from "@/lib/supabase/server";
import { bacaAbsensiSiswa, KUNCI_ABSENSI_SISWA } from "@/lib/absensi-siswa/pengaturan";
import { Scanner } from "./scanner";

export const metadata: Metadata = { title: "Scanner Gerbang" };

export default async function HalamanScanner() {
  await wajibIzin("absensi_siswa.piket", "absensi_siswa.atur");
  const db = await supabaseServer();
  const { data } = await db.from("pengaturan").select("nilai").eq("kunci", KUNCI_ABSENSI_SISWA).maybeSingle();
  return (
    <>
      <JudulHalaman judul="Scanner gerbang" sub="Sambungkan pemindai barcode/QR USB ke laptop lalu pindai kartu siswa. Kursor otomatis siap menerima pindaian." />
      <Scanner aktif={bacaAbsensiSiswa(data?.nilai).aktif} />
    </>
  );
}
