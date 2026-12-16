import type { Metadata } from "next";
import Link from "next/link";
import { JudulHalaman } from "@/components/ui";
import { wajibIzin } from "@/lib/auth";
import { supabaseServer } from "@/lib/supabase/server";
import { FormSiswa } from "../form-siswa";

export const metadata: Metadata = { title: "Tambah Siswa" };

export default async function SiswaBaru() {
  await wajibIzin("siswa.kelola");
  const db = await supabaseServer();
  const { data: ta } = await db.from("tahun_ajaran").select("id, nama").eq("aktif", true).maybeSingle();
  const { data: kelas } = ta ? await db.from("kelas").select("id, nama").eq("tahun_ajaran_id", ta.id).order("tingkat").order("nama") : { data: [] };
  return (
    <>
      <Link href="/dashboard/siswa" className="mb-3 inline-block text-sm font-semibold text-brand-700 hover:underline">← Data siswa</Link>
      <JudulHalaman judul="Tambah siswa" />
      <FormSiswa kelas={kelas ?? []} taNama={ta?.nama} bisaKelola />
    </>
  );
}
