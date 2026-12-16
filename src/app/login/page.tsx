import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { supabaseSiap } from "@/lib/env";
import { FormLogin } from "./form-login";

export const metadata: Metadata = {
  title: "Login Guru",
  robots: { index: false, follow: false },
};

async function FormDenganTujuan({ searchParams }: { searchParams: PageProps<"/login">["searchParams"] }) {
  const sp = await searchParams;
  const lanjut = typeof sp.lanjut === "string" ? sp.lanjut : undefined;
  return <FormLogin lanjut={lanjut} />;
}

export default function HalamanLogin({ searchParams }: PageProps<"/login">) {
  return (
    <main className="grid flex-1 lg:grid-cols-2">
      <section className="relative hidden overflow-hidden bg-gradient-to-br from-brand-950 via-brand-900 to-brand-700 p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div className="absolute -right-24 -top-24 size-96 rounded-full bg-gold/10 blur-3xl" />
        <Link href="/" className="relative flex items-center gap-3 font-bold">
          <Image src="/logo-128.png" alt="" width={128} height={123} className="h-12 w-auto" />
          SMPN Satu Atap 2 Sodonghilir
        </Link>
        <div className="relative max-w-md">
          <p className="mb-3 text-sm font-bold uppercase tracking-[0.2em] text-gold">Dashboard Guru</p>
          <h1 className="text-4xl font-extrabold leading-tight">
            Kelola absensi, nilai, dan data siswa di satu tempat.
          </h1>
        </div>
        <p className="relative text-sm text-white/60">Kabupaten Tasikmalaya</p>
      </section>

      <section className="flex items-center justify-center bg-paper px-6 py-12">
        <div className="w-full max-w-sm">
          <div className="mb-8 text-center lg:text-left">
            <Image
              src="/logo-128.png"
              alt="Logo sekolah"
              width={128}
              height={123}
              className="mx-auto mb-4 h-16 w-auto lg:hidden"
              priority
            />
            <h2 className="text-2xl font-extrabold">Masuk ke dashboard</h2>
            <p className="mt-1 text-sm text-muted">Khusus guru dan tenaga kependidikan.</p>
          </div>

          {supabaseSiap ? (
            <Suspense fallback={<FormLogin />}>
              <FormDenganTujuan searchParams={searchParams} />
            </Suspense>
          ) : (
            <div className="rounded-2xl border border-gold/50 bg-gold/10 p-5 text-sm leading-relaxed">
              <p className="font-bold">Database belum tersambung</p>
              <p className="mt-1 text-muted">
                Isi kunci Supabase di <code className="font-mono">web/.env.local</code> (lihat
                panduan Tahap 0), lalu jalankan ulang server.
              </p>
            </div>
          )}

          <Link href="/" className="mt-8 block text-center text-sm font-semibold text-brand-700 hover:underline">
            ← Kembali ke beranda
          </Link>
        </div>
      </section>
    </main>
  );
}
