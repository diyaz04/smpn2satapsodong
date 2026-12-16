import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { Bagian, JudulHalamanPublik } from "@/components/publik/umum";
import { statusPeriode } from "@/lib/spmb/pengaturan";
import { ambilSpmbPublik } from "@/lib/spmb/publik";
import { FormDaftar } from "./form-daftar";

export const metadata: Metadata = { title: "Formulir Pendaftaran SPMB" };

async function Isi() {
  await connection();
  const data = await ambilSpmbPublik();
  const status = statusPeriode(data.pengaturan, new Date());
  if (status !== "buka" || data.jalur.length === 0) {
    return (
      <div className="mx-auto max-w-xl rounded-3xl border border-line bg-white p-8 text-center">
        <h2 className="text-xl font-extrabold">{status === "buka" ? "Jalur pendaftaran belum tersedia" : "Pendaftaran sedang tidak dibuka"}</h2>
        <p className="mt-2 text-muted">Lihat jadwal dan informasi lengkap di halaman SPMB.</p>
        <Link href="/spmb" className="mt-5 inline-block rounded-xl bg-brand-800 px-5 py-3 font-bold text-white">Informasi SPMB</Link>
      </div>
    );
  }
  return <FormDaftar data={data} />;
}

export default function HalamanDaftar() {
  return (
    <>
      <JudulHalamanPublik eyebrow="SPMB" judul="Formulir Pendaftaran" lead="Isi data dengan benar sesuai dokumen asli." />
      <Bagian abu>
        <Suspense fallback={<div className="h-96" />}>
          <Isi />
        </Suspense>
      </Bagian>
    </>
  );
}
