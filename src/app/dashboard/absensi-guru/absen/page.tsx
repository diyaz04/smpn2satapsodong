import type { Metadata } from "next";
import Link from "next/link";
import { JudulHalaman, Kartu, Kosong } from "@/components/ui";
import { wajibIzin } from "@/lib/auth";
import { supabaseServer } from "@/lib/supabase/server";
import { bacaAbsensi, KUNCI_ABSENSI } from "@/lib/absensi/pengaturan";
import { FormAbsen } from "./form-absen";

export const metadata: Metadata = { title: "Absen" };

export default async function HalamanAbsen({ searchParams }: PageProps<"/dashboard/absensi-guru/absen">) {
  await wajibIzin("absensi_guru.absen");
  const sp = await searchParams;
  const token = typeof sp.t === "string" ? sp.t : "";
  const db = await supabaseServer();
  const { data: pg } = await db.from("pengaturan").select("nilai").eq("kunci", KUNCI_ABSENSI).maybeSingle();
  const set = bacaAbsensi(pg?.nilai);
  return (
    <>
      <JudulHalaman judul="Absen" sub="Izinkan lokasi, ambil selfie, lalu kirim." />
      {!set.aktif ? <Kosong>Absensi guru belum diaktifkan oleh admin.</Kosong>
        : !token ? <Kosong>Kode QR tidak ada. Scan QR di layar kiosk sekolah dengan kamera HP. <Link href="/dashboard/absensi-guru" className="font-semibold text-brand-700 underline">Kembali</Link></Kosong>
        : <Kartu><FormAbsen token={token} wajibSelfie={set.wajib_selfie} radius={set.radius_m} /></Kartu>}
    </>
  );
}
