"use client";

import { kelasInput } from "@/components/form";
import { Label } from "@/components/ui";
import type { FieldInti } from "@/lib/spmb/inti";
import type { FieldPublik } from "@/lib/spmb/pengaturan";

// Komponen isian yang dipakai bersama oleh formulir publik dan formulir panitia.

export function InputInti({ f, nilai, onNisn }: { f: FieldInti; nilai?: string | null; onNisn?: (v: string) => void }) {
  const awal = nilai ?? undefined;
  const umum = { name: f.nama, required: f.wajib, className: kelasInput, maxLength: f.maks, defaultValue: awal };
  return (
    <div className={f.lebar === "penuh" ? "sm:col-span-2" : ""}>
      <Label teks={f.label + (f.wajib ? " *" : "")} catatan={f.catatan}>
        {f.tipe === "jk" ? (
          <select name={f.nama} required className={kelasInput} defaultValue={awal ?? ""}>
            <option value="" disabled>Pilih…</option><option value="L">Laki-laki</option><option value="P">Perempuan</option>
          </select>
        ) : f.tipe === "tanggal" ? (
          <input {...umum} type="date" maxLength={undefined} />
        ) : f.tipe === "area" ? (
          <textarea {...umum} rows={2} />
        ) : f.tipe === "angka" ? (
          <input {...umum} inputMode="numeric" pattern={f.panjang ? `\\d{${f.panjang}}` : undefined} title={f.panjang ? `${f.panjang} digit angka` : undefined} onBlur={f.nama === "nisn" ? (e) => onNisn?.(e.target.value.trim()) : undefined} />
        ) : f.tipe === "hp" ? (
          <input {...umum} type="tel" inputMode="tel" />
        ) : (
          <input {...umum} />
        )}
      </Label>
    </div>
  );
}

export function InputTambahan({ f, nilai }: { f: FieldPublik; nilai?: string }) {
  const nama = `tambahan_${f.kunci}`;
  return (
    <div className="sm:col-span-2">
      <Label teks={f.label + (f.wajib ? " *" : "")}>
        {f.tipe === "pilih" ? (
          <select name={nama} required={f.wajib} className={kelasInput} defaultValue={nilai ?? ""}>
            <option value="">{f.wajib ? "Pilih…" : "— Tidak diisi —"}</option>
            {f.pilihan.map((p) => <option key={p} value={p}>{p}</option>)}
          </select>
        ) : f.tipe === "area" ? (
          <textarea name={nama} required={f.wajib} maxLength={500} rows={3} defaultValue={nilai} className={kelasInput} />
        ) : (
          <input name={nama} required={f.wajib} defaultValue={nilai} maxLength={200} type={f.tipe === "tanggal" ? "date" : "text"} inputMode={f.tipe === "angka" ? "decimal" : undefined} className={kelasInput} />
        )}
      </Label>
    </div>
  );
}

