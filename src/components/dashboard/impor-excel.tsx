"use client";

import { useState, useTransition } from "react";
import type { HasilAksi } from "@/lib/aksi";
import type { Pratinjau } from "@/lib/impor/tipe";
import { Lencana } from "@/components/ui";
import { kelasInput, Pesan } from "@/components/form";

/**
 * Alur impor 3 langkah: pilih file → pratinjau (apa yang akan terjadi, baris bermasalah) → impor.
 * Tidak ada data yang tersimpan sebelum tombol "Impor" ditekan.
 */
export function ImporExcel({
  pratinjau,
  impor,
  templateHref,
  satuan,
  opsi,
}: {
  pratinjau: (fd: FormData) => Promise<Pratinjau>;
  impor: (muatan: string, opsi: Record<string, boolean>) => Promise<HasilAksi>;
  templateHref: string;
  satuan: string;
  /** Pilihan tambahan (kotak centang) yang ikut dikirim ke aksi impor. */
  opsi?: { kunci: string; label: string; awal?: boolean }[];
}) {
  const [hasil, setHasil] = useState<Pratinjau | null>(null);
  const [selesai, setSelesai] = useState<HasilAksi>(null);
  const [pilihan, setPilihan] = useState<Record<string, boolean>>(Object.fromEntries((opsi ?? []).map((o) => [o.kunci, o.awal ?? false])));
  const [membaca, bacaMulai] = useTransition();
  const [mengimpor, imporMulai] = useTransition();

  function baca(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    setSelesai(null);
    bacaMulai(async () => setHasil(await pratinjau(fd)));
  }

  function jalankan() {
    if (!hasil?.ok) return;
    const muatan = hasil.muatan;
    imporMulai(async () => {
      const h = await impor(muatan, pilihan);
      setSelesai(h);
      if (h?.ok) setHasil(null);
    });
  }

  return (
    <div className="space-y-5">
      <form onSubmit={baca} className="flex flex-wrap items-end gap-3">
        <label className="min-w-64 flex-1">
          <span className="mb-1.5 block text-sm font-semibold">File Excel (.xlsx)</span>
          <input type="file" name="file" accept=".xlsx" required className={kelasInput} />
        </label>
        <button disabled={membaca} className="rounded-xl bg-brand-800 px-4 py-2.5 text-sm font-bold text-white hover:bg-brand-700 disabled:opacity-60">
          {membaca ? "Membaca…" : "Baca & pratinjau"}
        </button>
        <a href={templateHref} className="rounded-xl border border-line bg-white px-4 py-2.5 text-sm font-bold hover:bg-paper">Unduh template</a>
      </form>

      <Pesan hasil={selesai} />
      {hasil && !hasil.ok ? <Pesan hasil={{ ok: false, pesan: hasil.pesan }} /> : null}

      {hasil?.ok ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <Lencana>{hasil.ringkas.baru} {satuan} baru</Lencana>
            <Lencana warna="emas">{hasil.ringkas.perbarui} diperbarui</Lencana>
            {hasil.ringkas.galat ? <Lencana warna="merah">{hasil.ringkas.galat} baris bermasalah (dilewati)</Lencana> : null}
            {hasil.ringkas.peringatan ? <Lencana warna="abu">{hasil.ringkas.peringatan} dengan catatan</Lencana> : null}
          </div>
          {hasil.catatan.length ? (
            <ul className="list-disc space-y-1 rounded-xl bg-gold/10 py-3 pl-8 pr-4 text-sm text-gold-dark">
              {hasil.catatan.map((c, i) => <li key={i}>{c}</li>)}
            </ul>
          ) : null}

          <div className="max-h-96 overflow-auto rounded-xl border border-line">
            <table className="w-full min-w-[560px] text-left text-sm">
              <thead className="sticky top-0 bg-paper text-xs uppercase tracking-wide text-muted">
                <tr><th className="px-3 py-2">Baris</th><th className="px-3 py-2">Nama</th><th className="px-3 py-2">Kunci</th><th className="px-3 py-2">Hasil</th><th className="px-3 py-2">Catatan</th></tr>
              </thead>
              <tbody className="divide-y divide-line">
                {hasil.baris.slice(0, 300).map((b) => (
                  <tr key={b.nomor} className={b.status === "galat" ? "bg-alert/5" : ""}>
                    <td className="px-3 py-2 text-muted">{b.nomor}</td>
                    <td className="px-3 py-2 font-medium">{b.nama || "–"}</td>
                    <td className="px-3 py-2 text-muted">{b.kunci || "–"}</td>
                    <td className="px-3 py-2">
                      {b.status === "baru" ? <Lencana>Baru</Lencana> : b.status === "perbarui" ? <Lencana warna="emas">Perbarui</Lencana> : <Lencana warna="merah">Dilewati</Lencana>}
                    </td>
                    <td className="px-3 py-2 text-xs text-muted">{b.pesan.join("; ")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {hasil.baris.length > 300 ? <p className="text-xs text-muted">Menampilkan 300 baris pertama dari {hasil.baris.length}.</p> : null}

          {opsi?.length ? (
            <div className="space-y-2">
              {opsi.map((o) => (
                <label key={o.kunci} className="flex items-center gap-2 text-sm">
                  <input type="checkbox" className="size-4 accent-brand-700" checked={pilihan[o.kunci] ?? false} onChange={(e) => setPilihan({ ...pilihan, [o.kunci]: e.target.checked })} />
                  {o.label}
                </label>
              ))}
            </div>
          ) : null}

          <button
            onClick={jalankan}
            disabled={mengimpor || hasil.ringkas.baru + hasil.ringkas.perbarui === 0}
            className="rounded-xl bg-brand-800 px-5 py-3 text-sm font-bold text-white hover:bg-brand-700 disabled:opacity-50"
          >
            {mengimpor ? "Mengimpor… jangan tutup halaman" : `Impor ${hasil.ringkas.baru + hasil.ringkas.perbarui} ${satuan}`}
          </button>
        </div>
      ) : null}
    </div>
  );
}
