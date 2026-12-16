import type { Metadata } from "next";
import { JudulHalaman } from "@/components/ui";
import { wajibIzin } from "@/lib/auth";
import { supabaseServer } from "@/lib/supabase/server";
import { bacaAbsensi, KUNCI_ABSENSI } from "@/lib/absensi/pengaturan";
import { FormPengaturanAbsensi } from "./form-pengaturan";

export const metadata: Metadata = { title: "Pengaturan Absensi Guru" };

export default async function PengaturanAbsensi() {
  await wajibIzin("absensi_guru.atur");
  const db = await supabaseServer();
  const { data } = await db.from("pengaturan").select("nilai").eq("kunci", KUNCI_ABSENSI).maybeSingle();
  return (
    <>
      <JudulHalaman judul="Pengaturan absensi guru" sub="Titik lokasi sekolah, radius, jam, dan aturan absen." />
      <FormPengaturanAbsensi p={bacaAbsensi(data?.nilai)} />
    </>
  );
}
