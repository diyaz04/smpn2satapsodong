import type { Metadata } from "next";
import { JudulHalaman } from "@/components/ui";
import { wajibIzin } from "@/lib/auth";
import { supabaseServer } from "@/lib/supabase/server";
import { bacaPengaturan } from "@/lib/spmb/pengaturan";
import { FormPengaturan } from "../form-pengaturan";

export const metadata: Metadata = { title: "Pengaturan SPMB" };

export default async function PengaturanSpmb() {
  await wajibIzin("spmb.kelola");
  const db = await supabaseServer();
  const { data } = await db.from("pengaturan").select("nilai").eq("kunci", "spmb.pengaturan").maybeSingle();
  return (
    <>
      <JudulHalaman judul="Pengaturan SPMB" sub="Periode, pengumuman, brosur, dan data untuk surat keterangan." />
      <FormPengaturan p={bacaPengaturan(data?.nilai)} />
    </>
  );
}
