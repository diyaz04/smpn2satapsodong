import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Qr } from "@/components/qr";
import { Bagian, JudulHalamanPublik } from "@/components/publik/umum";
import { env } from "@/lib/env";
import { ambilSpmbPublik } from "@/lib/spmb/publik";

export const metadata: Metadata = { title: "Brosur SPMB", description: "Baca, unduh, dan bagikan brosur penerimaan murid baru." };

async function Isi() {
  const { pengaturan: p } = await ambilSpmbPublik();
  const halaman = `${env.siteUrl.replace(/\/$/, "")}/spmb/brosur`;
  if (!p.brosur_url) {
    return <p className="mx-auto max-w-xl rounded-3xl border border-dashed border-line bg-white p-10 text-center text-muted">Brosur belum tersedia. <Link href="/spmb" className="font-bold text-brand-700 underline">Lihat informasi SPMB</Link>.</p>;
  }
  return (
    <div className="grid items-start gap-6 lg:grid-cols-[1fr_280px]">
      <div className="overflow-hidden rounded-3xl border border-line bg-white shadow-sm">
        <object data={p.brosur_url} type="application/pdf" className="h-[75vh] min-h-[480px] w-full">
          <div className="p-10 text-center"><p className="mb-4 text-muted">Peramban Anda tidak menampilkan PDF di halaman ini.</p><a href={p.brosur_url} target="_blank" rel="noopener" className="rounded-xl bg-brand-800 px-5 py-3 font-bold text-white">Buka brosur</a></div>
        </object>
      </div>
      <aside className="space-y-4 rounded-3xl border border-line bg-white p-6 text-center shadow-sm">
        <a href={p.brosur_url} target="_blank" rel="noopener" download className="block rounded-xl bg-brand-800 px-4 py-3 font-bold text-white hover:bg-brand-700">Unduh PDF</a>
        <a href={`https://wa.me/?text=${encodeURIComponent(`Brosur penerimaan murid baru: ${halaman}`)}`} target="_blank" rel="noopener" className="block rounded-xl border border-line px-4 py-3 font-bold hover:bg-paper">Bagikan lewat WhatsApp</a>
        <div className="pt-2"><div className="mx-auto w-fit rounded-xl border border-line p-2"><Qr teks={halaman} label="Kode QR halaman brosur" ukuran={170} /></div><p className="mt-2 text-xs text-muted">Pindai untuk membuka brosur di HP</p></div>
      </aside>
    </div>
  );
}

export default function Brosur() {
  return (
    <>
      <JudulHalamanPublik eyebrow="SPMB" judul="Brosur Penerimaan Murid Baru" />
      <Bagian abu>
        <Suspense fallback={<div className="h-96" />}><Isi /></Suspense>
      </Bagian>
    </>
  );
}
