"use client";

import Link from "next/link";
import { useActionState, useState, useTransition } from "react";
import { Ikon } from "@/components/ikon";
import { Pesan } from "@/components/form";
import { terbitkan, ubahTampil, urutkanBagian } from "./actions";

export function TombolTerbitkan({ perlu }: { perlu: boolean }) {
  const [hasil, aksi, proses] = useActionState(async () => terbitkan(), null);
  return (
    <form
      action={aksi}
      onSubmit={(e) => {
        if (!confirm("Terbitkan semua perubahan ke website sekarang?")) e.preventDefault();
      }}
      className="space-y-2"
    >
      <button
        disabled={proses}
        className={`rounded-xl px-5 py-2.5 text-sm font-bold transition disabled:opacity-60 ${perlu ? "bg-gold text-brand-950 hover:bg-gold-dark hover:text-white" : "border border-line bg-white hover:bg-paper"}`}
      >
        {proses ? "Menerbitkan…" : perlu ? "Terbitkan perubahan" : "Terbitkan ulang"}
      </button>
      <Pesan hasil={hasil} />
    </form>
  );
}

export type BarisBagian = { kunci: string; nama: string; deskripsi: string; tampil: boolean; info: string; kosong: boolean };

export function DaftarBagian({ awal }: { awal: BarisBagian[] }) {
  const [daftar, setDaftar] = useState(awal);
  const [seret, setSeret] = useState<number | null>(null);
  const [galat, setGalat] = useState<string | null>(null);
  const [, mulai] = useTransition();

  function simpanUrutan(baru: BarisBagian[]) {
    setDaftar(baru);
    mulai(async () => {
      const h = await urutkanBagian(baru.map((b) => b.kunci));
      setGalat(h && !h.ok ? h.pesan : null);
    });
  }
  function pindah(dari: number, ke: number) {
    if (ke < 0 || ke >= daftar.length || dari === ke) return;
    const baru = [...daftar];
    const [x] = baru.splice(dari, 1);
    baru.splice(ke, 0, x);
    simpanUrutan(baru);
  }
  function ganti(kunci: string, tampil: boolean) {
    setDaftar((d) => d.map((b) => (b.kunci === kunci ? { ...b, tampil } : b)));
    mulai(async () => {
      const h = await ubahTampil(kunci, tampil);
      setGalat(h && !h.ok ? h.pesan : null);
    });
  }

  return (
    <div>
      {galat ? <div className="mb-3"><Pesan hasil={{ ok: false, pesan: galat }} /></div> : null}
      <ul className="space-y-2">
        {daftar.map((b, i) => (
          <li
            key={b.kunci}
            draggable
            onDragStart={() => setSeret(i)}
            onDragOver={(e) => e.preventDefault()}
            onDrop={() => {
              if (seret !== null) pindah(seret, i);
              setSeret(null);
            }}
            onDragEnd={() => setSeret(null)}
            className={`flex items-center gap-3 rounded-2xl border bg-white p-3 transition ${seret === i ? "border-brand-500 opacity-50" : "border-line"} ${b.tampil ? "" : "bg-paper"}`}
          >
            <span className="cursor-grab select-none px-1 text-lg text-muted" title="Seret untuk mengubah urutan" aria-hidden>⠿</span>
            <div className="min-w-0 flex-1">
              <p className={`font-bold ${b.tampil ? "" : "text-muted line-through"}`}>{b.nama}</p>
              <p className={`truncate text-xs ${b.kosong && b.tampil ? "text-alert" : "text-muted"}`}>{b.info}</p>
            </div>
            <div className="hidden gap-1 sm:flex">
              <button type="button" onClick={() => pindah(i, i - 1)} disabled={i === 0} className="rounded-lg p-1.5 text-sm hover:bg-paper disabled:opacity-30" aria-label="Naik">▲</button>
              <button type="button" onClick={() => pindah(i, i + 1)} disabled={i === daftar.length - 1} className="rounded-lg p-1.5 text-sm hover:bg-paper disabled:opacity-30" aria-label="Turun">▼</button>
            </div>
            <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold" title="Tampilkan di website">
              <input type="checkbox" checked={b.tampil} onChange={(e) => ganti(b.kunci, e.target.checked)} className="peer sr-only" />
              <span className="relative h-6 w-10 rounded-full bg-line transition peer-checked:bg-brand-600 after:absolute after:left-0.5 after:top-0.5 after:size-5 after:rounded-full after:bg-white after:transition peer-checked:after:translate-x-4" />
              <span className="hidden w-14 sm:inline">{b.tampil ? "Tampil" : "Sembunyi"}</span>
            </label>
            <Link href={`/dashboard/landing/bagian/${b.kunci}`} className="flex items-center gap-1.5 rounded-xl bg-brand-50 px-3 py-2 text-sm font-semibold text-brand-800 hover:bg-brand-100">
              <Ikon nama="ubah" className="size-4" /> Isi
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
