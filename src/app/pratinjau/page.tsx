import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Beranda } from "@/components/publik/beranda";
import { ShellPublik } from "@/components/publik/shell";
import { wajibIzin } from "@/lib/auth";
import { gabungBawaan } from "@/lib/landing/bawaan";
import { bangunDraf } from "@/lib/landing/bangun";
import { supabaseServer } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Pratinjau Beranda", robots: { index: false, follow: false } };

async function Isi() {
  await wajibIzin("landing.kelola");
  const data = gabungBawaan(await bangunDraf(await supabaseServer()));
  return (
    <>
      <div className="sticky top-0 z-50 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 bg-gold px-4 py-2 text-center text-sm font-bold text-brand-950">
        <span>PRATINJAU DRAF: pengunjung belum melihat perubahan ini sampai Anda menekan “Terbitkan”.</span>
        <Link href="/dashboard/landing" className="underline">← Kembali ke pengaturan</Link>
      </div>
      <ShellPublik data={data}>
        <Beranda data={data} />
      </ShellPublik>
    </>
  );
}

export default function Pratinjau() {
  return (
    <Suspense fallback={<p className="py-32 text-center text-muted">Memuat pratinjau…</p>}>
      <Isi />
    </Suspense>
  );
}
