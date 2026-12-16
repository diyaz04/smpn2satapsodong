"use client";

import { useActionState } from "react";
import { kelasInput } from "@/components/form";
import { Label } from "@/components/ui";
import { masukPortal, type HasilMasuk } from "./actions";

export function FormMasuk() {
  const [hasil, jalankan, proses] = useActionState<HasilMasuk, FormData>(masukPortal, null);
  return (
    <form action={jalankan} className="mx-auto max-w-xl space-y-4 rounded-3xl border border-line bg-white p-6 shadow-sm">
      <Label teks="NISN siswa"><input name="nisn" required inputMode="numeric" autoComplete="off" placeholder="10 digit NISN, tertera di kartu siswa" className={kelasInput} /></Label>
      <Label teks="Tanggal lahir siswa"><input name="tanggal_lahir" type="date" required className={kelasInput} /></Label>
      <button disabled={proses} className="rounded-xl bg-brand-800 px-6 py-3 font-bold text-white hover:bg-brand-700 disabled:opacity-60">{proses ? "Memeriksa…" : "Lihat perkembangan"}</button>
      {hasil ? <p role="alert" className="rounded-xl bg-alert/10 px-4 py-3 text-sm font-medium text-alert">{hasil.pesan}</p> : null}
      <p className="text-xs text-muted">Data hanya dapat dilihat untuk siswa aktif. Sesi otomatis berakhir dalam 30 menit. Gunakan hanya untuk anak Anda.</p>
    </form>
  );
}
