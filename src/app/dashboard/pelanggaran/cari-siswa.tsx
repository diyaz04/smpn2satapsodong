"use client";

import { useRef, useState, useTransition } from "react";
import { kelasInput } from "@/components/form";
import { cariSiswa, type HasilCari } from "./actions";

/** Cari siswa dengan mengetik nama/NIS, atau memindai kartu siswa (kode SK-…). */
export function CariSiswa({ dipilih, onPilih }: { dipilih: HasilCari | null; onPilih: (s: HasilCari | null) => void }) {
  const [q, setQ] = useState("");
  const [hasil, setHasil] = useState<HasilCari[] | null>(null);
  const [jalan, mulai] = useTransition();
  const tunda = useRef<ReturnType<typeof setTimeout> | null>(null);

  function cari(teks: string) {
    setQ(teks);
    if (tunda.current) clearTimeout(tunda.current);
    if (teks.trim().length < 2) { setHasil(null); return; }
    tunda.current = setTimeout(() => mulai(async () => {
      const h = await cariSiswa(teks);
      if (teks.trim().toUpperCase().startsWith("SK-") && h.length === 1) { onPilih(h[0]); setQ(""); setHasil(null); return; }
      setHasil(h);
    }), 350);
  }

  if (dipilih) {
    return (
      <div className="flex items-center justify-between gap-3 rounded-xl border border-brand-600 bg-brand-50 px-4 py-3">
        <div><p className="font-bold">{dipilih.nama}</p><p className="text-sm text-muted">Kelas {dipilih.kelas ?? "–"} · NIS {dipilih.nis ?? "–"} · poin tahun ini: <b>{dipilih.poin}</b></p></div>
        <button type="button" onClick={() => onPilih(null)} className="rounded-lg border border-line bg-white px-3 py-1.5 text-sm font-semibold hover:bg-paper">Ganti</button>
      </div>
    );
  }
  return (
    <div>
      <input value={q} onChange={(e) => cari(e.target.value)} placeholder="Ketik nama/NIS siswa, atau pindai kartu siswa" autoComplete="off" className={kelasInput} aria-label="Cari siswa" />
      {jalan ? <p className="mt-1.5 text-xs text-muted">Mencari…</p> : null}
      {hasil ? (
        hasil.length ? (
          <ul className="mt-2 divide-y divide-line rounded-xl border border-line bg-white text-sm">
            {hasil.map((s) => (
              <li key={s.id}><button type="button" onClick={() => { onPilih(s); setQ(""); setHasil(null); }} className="flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left hover:bg-paper">
                <span className="font-semibold">{s.nama}</span><span className="text-muted">{s.kelas ?? "–"} · {s.poin} poin</span>
              </button></li>
            ))}
          </ul>
        ) : <p className="mt-2 text-sm text-muted">Tidak ada siswa aktif yang cocok (atau di luar kelas perwalian Anda).</p>
      ) : null}
    </div>
  );
}
