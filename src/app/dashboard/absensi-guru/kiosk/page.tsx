import type { Metadata } from "next";
import { JudulHalaman } from "@/components/ui";
import { wajibIzin } from "@/lib/auth";
import { supabaseServer } from "@/lib/supabase/server";
import { bacaAbsensi, KUNCI_ABSENSI } from "@/lib/absensi/pengaturan";
import { Kiosk } from "./kiosk";

export const metadata: Metadata = { title: "Layar QR Absensi" };

export default async function HalamanKiosk() {
  await wajibIzin("absensi_guru.atur");
  const db = await supabaseServer();
  const { data } = await db.from("pengaturan").select("nilai").eq("kunci", KUNCI_ABSENSI).maybeSingle();
  const set = bacaAbsensi(data?.nilai);
  return (
    <>
      <JudulHalaman judul="Layar QR absensi" sub="Buka halaman ini di laptop/TV/HP di pintu masuk guru. QR berganti tiap 30 detik dan tetap berputar sampai ±20 menit bila internet putus." />
      <Kiosk siap={set.aktif && set.lat !== null} />
    </>
  );
}
