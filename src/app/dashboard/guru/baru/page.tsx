import type { Metadata } from "next";
import Link from "next/link";
import { JudulHalaman } from "@/components/ui";
import { wajibIzin } from "@/lib/auth";
import { supabaseServer } from "@/lib/supabase/server";
import { FormGuru } from "../form-guru";

export const metadata: Metadata = { title: "Tambah Guru" };

export default async function GuruBaru() {
  await wajibIzin("guru.kelola");
  const db = await supabaseServer();
  const [{ data: akun }, { data: terpakai }] = await Promise.all([
    db.from("profil").select("id, nama_lengkap, email").eq("aktif", true).order("nama_lengkap"),
    db.from("guru").select("profil_id").not("profil_id", "is", null),
  ]);
  const dipakai = new Set((terpakai ?? []).map((t) => t.profil_id));
  return (
    <>
      <Link href="/dashboard/guru" className="mb-3 inline-block text-sm font-semibold text-brand-700 hover:underline">← Data guru</Link>
      <JudulHalaman judul="Tambah guru / staf" />
      <FormGuru akun={(akun ?? []).map((a) => ({ ...a, dipakai: dipakai.has(a.id) }))} />
    </>
  );
}
