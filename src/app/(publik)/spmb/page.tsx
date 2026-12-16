import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { Bagian, JudulHalamanPublik } from "@/components/publik/umum";
import { tglPanjang, tglWaktu } from "@/lib/teks";
import { statusPeriode, type StatusPeriode } from "@/lib/spmb/pengaturan";
import { ambilSpmbPublik } from "@/lib/spmb/publik";

export const metadata: Metadata = { title: "SPMB", description: "Informasi penerimaan murid baru: jalur, persyaratan, jadwal, dan cara mendaftar." };

const tgl = (v: string) => tglPanjang(v + "T00:00:00+07:00");
const JUDUL: Record<StatusPeriode, { teks: string; gaya: string }> = {
  buka: { teks: "Pendaftaran dibuka", gaya: "bg-brand-100 text-brand-800" },
  belum: { teks: "Segera dibuka", gaya: "bg-gold/20 text-gold-dark" },
  tutup: { teks: "Pendaftaran ditutup", gaya: "bg-alert/10 text-alert" },
  nonaktif: { teks: "Belum dibuka", gaya: "bg-paper text-muted" },
};

async function Isi() {
  await connection(); // status "dibuka/ditutup" bergantung pada tanggal hari ini
  const { pengaturan: p, jalur } = await ambilSpmbPublik();
  const status = statusPeriode(p, new Date());
  const jadwal: [string, string][] = [];
  if (p.buka || p.tutup) jadwal.push(["Pendaftaran", [p.buka && tgl(p.buka), p.tutup && tgl(p.tutup)].filter(Boolean).join(" – ")]);
  if (p.pengumuman) jadwal.push(["Pengumuman hasil", tglWaktu(p.pengumuman)]);
  if (p.daftar_ulang_mulai) jadwal.push(["Daftar ulang", [tgl(p.daftar_ulang_mulai), p.daftar_ulang_selesai && p.daftar_ulang_selesai !== p.daftar_ulang_mulai && tgl(p.daftar_ulang_selesai)].filter(Boolean).join(" – ")]);

  return (
    <>
      <Bagian abu>
        <div className="mx-auto max-w-4xl space-y-8">
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-line bg-white p-6 shadow-sm">
            <div>
              <span className={`inline-block rounded-full px-3 py-1 text-xs font-extrabold ${JUDUL[status].gaya}`}>{JUDUL[status].teks}</span>
              <p className="mt-2 text-xl font-extrabold">Tahun Ajaran {p.tahun_ajaran || "—"}</p>
              {p.pengantar ? <p className="mt-1 max-w-xl text-muted">{p.pengantar}</p> : null}
            </div>
            <div className="flex flex-wrap gap-3">
              {status === "buka" ? <Link href="/spmb/daftar" className="rounded-xl bg-gold px-6 py-3 font-extrabold text-brand-950 hover:brightness-95">Daftar sekarang</Link> : null}
              <Link href="/spmb/status" className="rounded-xl border border-line px-5 py-3 font-bold hover:bg-paper">Cek status</Link>
              {p.brosur_url ? <a href={p.brosur_url} target="_blank" rel="noopener" className="rounded-xl border border-line px-5 py-3 font-bold hover:bg-paper">Brosur (PDF)</a> : null}
            </div>
          </div>

          {jadwal.length ? (
            <section>
              <h2 className="mb-3 text-2xl font-extrabold">Jadwal</h2>
              <dl className="divide-y divide-line rounded-2xl border border-line bg-white">
                {jadwal.map(([k, v]) => <div key={k} className="grid gap-1 px-5 py-3 sm:grid-cols-[200px_1fr]"><dt className="text-muted">{k}</dt><dd className="font-bold">{v}</dd></div>)}
              </dl>
            </section>
          ) : null}

          <section>
            <h2 className="mb-3 text-2xl font-extrabold">Jalur pendaftaran</h2>
            {jalur.length === 0 ? <p className="rounded-2xl border border-dashed border-line bg-white p-8 text-center text-muted">Informasi jalur belum tersedia.</p> : null}
            <div className="grid gap-4 sm:grid-cols-2">
              {jalur.map((j) => (
                <article key={j.id} className="rounded-2xl border border-line bg-white p-5 shadow-sm">
                  <h3 className="text-lg font-extrabold">{j.nama}</h3>
                  {j.kuota ? <p className="text-sm font-semibold text-brand-700">Kuota {j.kuota} peserta</p> : null}
                  {j.deskripsi ? <p className="mt-2 text-sm text-muted">{j.deskripsi}</p> : null}
                  {j.persyaratan ? (
                    <>
                      <p className="mt-3 text-xs font-bold uppercase tracking-wide text-muted">Persyaratan</p>
                      <ul className="mt-1 list-disc space-y-0.5 pl-5 text-sm">{j.persyaratan.split("\n").filter(Boolean).map((s, i) => <li key={i}>{s}</li>)}</ul>
                    </>
                  ) : null}
                </article>
              ))}
            </div>
          </section>

          {p.kontak ? (
            <section className="rounded-2xl bg-brand-50 p-5">
              <h2 className="font-extrabold">Butuh bantuan?</h2>
              <p className="mt-1 whitespace-pre-line text-sm">{p.kontak}</p>
            </section>
          ) : null}
        </div>
      </Bagian>
    </>
  );
}

export default function HalamanSpmb() {
  return (
    <>
      <JudulHalamanPublik eyebrow="SPMB" judul="Penerimaan Murid Baru" lead="Daftar secara online dari rumah, pantau statusnya kapan saja." />
      <Suspense fallback={<div className="h-96 bg-paper" />}>
        <Isi />
      </Suspense>
    </>
  );
}
