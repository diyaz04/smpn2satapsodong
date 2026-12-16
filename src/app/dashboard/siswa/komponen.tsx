"use client";

import { useState } from "react";
import { FormAksi, kelasInput, TombolKirim } from "@/components/form";
import type { HasilAksi } from "@/lib/aksi";

type Siswa = { id: string; nama: string; jk: string; nisn: string | null };

/** Daftar siswa bercentang untuk dipindahkan ke kelas lain (atau dikeluarkan dari kelas). */
export function PindahSiswa({
  aksi,
  siswa,
  kelas,
  bolehKosong = false,
}: {
  aksi: (s: HasilAksi, f: FormData) => Promise<HasilAksi>;
  siswa: Siswa[];
  kelas: { id: string; nama: string }[];
  bolehKosong?: boolean;
}) {
  const [dipilih, setDipilih] = useState<Set<string>>(new Set());
  const semua = dipilih.size === siswa.length && siswa.length > 0;
  const toggle = (id: string) => {
    const n = new Set(dipilih);
    if (n.has(id)) n.delete(id); else n.add(id);
    setDipilih(n);
  };
  return (
    <FormAksi aksi={aksi} className="space-y-3">
      <div className="max-h-72 overflow-auto rounded-xl border border-line">
        <label className="sticky top-0 flex items-center gap-3 border-b border-line bg-paper px-3 py-2 text-xs font-bold uppercase tracking-wide text-muted">
          <input type="checkbox" checked={semua} onChange={() => setDipilih(semua ? new Set() : new Set(siswa.map((s) => s.id)))} className="size-4 accent-brand-700" />
          Pilih semua ({dipilih.size}/{siswa.length})
        </label>
        <ul className="divide-y divide-line">
          {siswa.map((s) => (
            <li key={s.id}>
              <label className="flex cursor-pointer items-center gap-3 px-3 py-2 text-sm hover:bg-paper">
                <input type="checkbox" name="siswa" value={s.id} checked={dipilih.has(s.id)} onChange={() => toggle(s.id)} className="size-4 accent-brand-700" />
                <span className="flex-1 font-medium">{s.nama}</span>
                <span className="text-xs text-muted">{s.jk}{s.nisn ? ` · ${s.nisn}` : ""}</span>
              </label>
            </li>
          ))}
        </ul>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <select name="kelas_id" required defaultValue="" className={`${kelasInput} max-w-60`}>
          <option value="" disabled>Pindahkan ke…</option>
          {kelas.map((k) => <option key={k.id} value={k.id}>{k.nama}</option>)}
        </select>
        {bolehKosong ? <label className="flex items-center gap-1.5 text-xs text-muted"><input type="checkbox" name="tujuan" value="kosong" className="size-3.5" onChange={(e) => { const s = e.currentTarget.form?.elements.namedItem("kelas_id") as HTMLSelectElement | null; if (s) s.required = !e.currentTarget.checked; }} /> atau keluarkan dari kelas (kosongkan pilihan kelas)</label> : null}
        <TombolKirim>Pindahkan</TombolKirim>
      </div>
    </FormAksi>
  );
}
