"use client";

import { useState } from "react";
import { kelasInput } from "@/components/form";
import type { MenuItem } from "@/lib/landing/tipe";

const SARAN = ["/", "/profil", "/berita", "/galeri", "/kontak", "/spmb", "/orang-tua", "/login"];

/** Daftar menu navigasi yang bisa ditambah, dihapus, dan diurutkan. Dikirim sebagai JSON tersembunyi. */
export function DaftarMenu({ awal }: { awal: MenuItem[] }) {
  const [daftar, setDaftar] = useState(awal);
  const ubah = (i: number, k: keyof MenuItem, v: string) => setDaftar((d) => d.map((m, j) => (j === i ? { ...m, [k]: v } : m)));
  const pindah = (i: number, ke: number) =>
    setDaftar((d) => {
      if (ke < 0 || ke >= d.length) return d;
      const b = [...d];
      [b[i], b[ke]] = [b[ke], b[i]];
      return b;
    });

  return (
    <div>
      <input type="hidden" name="menu" value={JSON.stringify(daftar)} />
      <datalist id="saran-tujuan">{SARAN.map((s) => <option key={s} value={s} />)}</datalist>
      <ul className="space-y-2">
        {daftar.map((m, i) => (
          <li key={i} className="grid grid-cols-[1fr_1fr_auto] items-center gap-2">
            <input value={m.label} onChange={(e) => ubah(i, "label", e.target.value)} maxLength={30} placeholder="Nama menu" aria-label="Nama menu" className={kelasInput} />
            <input value={m.href} onChange={(e) => ubah(i, "href", e.target.value)} list="saran-tujuan" placeholder="/halaman" aria-label="Tujuan" className={kelasInput} />
            <div className="flex gap-0.5">
              <button type="button" onClick={() => pindah(i, i - 1)} disabled={i === 0} className="rounded-lg p-2 text-sm hover:bg-paper disabled:opacity-30" aria-label="Naik">▲</button>
              <button type="button" onClick={() => pindah(i, i + 1)} disabled={i === daftar.length - 1} className="rounded-lg p-2 text-sm hover:bg-paper disabled:opacity-30" aria-label="Turun">▼</button>
              <button type="button" onClick={() => setDaftar((d) => d.filter((_, j) => j !== i))} className="rounded-lg p-2 text-sm text-alert hover:bg-alert/10" aria-label="Hapus menu">✕</button>
            </div>
          </li>
        ))}
      </ul>
      {daftar.length < 8 ? (
        <button type="button" onClick={() => setDaftar((d) => [...d, { label: "", href: "" }])} className="mt-3 rounded-xl border border-dashed border-line px-4 py-2 text-sm font-semibold text-brand-700 hover:bg-brand-50">
          + Tambah menu
        </button>
      ) : null}
    </div>
  );
}
