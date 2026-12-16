import type { Metadata } from "next";
import Link from "next/link";
import { JudulHalaman } from "@/components/ui";
import { wajibIzin } from "@/lib/auth";
import { supabaseServer } from "@/lib/supabase/server";
import { FormBerita } from "../form-berita";

export const metadata: Metadata = { title: "Tulis Berita" };

export default async function BeritaBaru() {
  await wajibIzin("berita.kelola");
  const db = await supabaseServer();
  const { data } = await db.from("berita").select("kategori").limit(200);
  const kategori = [...new Set((data ?? []).map((r) => r.kategori))];
  return (
    <>
      <Link href="/dashboard/berita" className="mb-3 inline-block text-sm font-semibold text-brand-700 hover:underline">← Semua berita</Link>
      <JudulHalaman judul="Tulis berita" />
      <FormBerita kategori={kategori} sekarang={new Date().toISOString()} />
    </>
  );
}
