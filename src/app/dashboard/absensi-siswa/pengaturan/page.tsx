import type { Metadata } from "next";
import { JudulHalaman } from "@/components/ui";
import { wajibIzin } from "@/lib/auth";
import { supabaseServer } from "@/lib/supabase/server";
import { bacaAbsensiSiswa, KUNCI_ABSENSI_SISWA } from "@/lib/absensi-siswa/pengaturan";
import { FormPengaturanSiswa } from "./form-pengaturan";

export const metadata: Metadata = { title: "Pengaturan Absensi Siswa" };

export default async function PengaturanAbsensiSiswa() {
  await wajibIzin("absensi_siswa.atur");
  const db = await supabaseServer();
  const { data } = await db.from("pengaturan").select("nilai").eq("kunci", KUNCI_ABSENSI_SISWA).maybeSingle();
  return (
    <>
      <JudulHalaman judul="Pengaturan absensi siswa" sub="Jam scan per hari. Hari libur diatur di Data Master → Hari Libur." />
      <FormPengaturanSiswa p={bacaAbsensiSiswa(data?.nilai)} />
    </>
  );
}
