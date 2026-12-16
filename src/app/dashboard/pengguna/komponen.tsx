"use client";

import { useActionState, useEffect, useRef } from "react";
import { kelasInput, Pesan, TombolKirim } from "@/components/form";
import { Label } from "@/components/ui";
import { buatAkun, resetPassword, type HasilAkunBaru } from "./actions";

function KotakPassword({ hasil }: { hasil: HasilAkunBaru }) {
  if (!hasil?.ok || !hasil.password) return <Pesan hasil={hasil} />;
  return (
    <div className="rounded-xl border border-gold/60 bg-gold/10 p-4 text-sm">
      <p className="font-semibold">{hasil.pesan}</p>
      <p className="mt-2 text-muted">Password sementara (hanya ditampilkan sekali, sampaikan langsung ke yang bersangkutan):</p>
      <p className="mt-1 select-all font-mono text-lg font-bold tracking-wider">{hasil.password}</p>
      <p className="mt-2 text-xs text-muted">Minta pemilik akun menggantinya di menu Akun Saya setelah login.</p>
    </div>
  );
}

export function FormAkunBaru() {
  const [hasil, aksi] = useActionState(buatAkun, null);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (hasil?.ok) ref.current?.reset();
  }, [hasil]);
  return (
    <form ref={ref} action={aksi} className="space-y-4">
      <Label teks="Nama lengkap">
        <input name="nama_lengkap" required className={kelasInput} placeholder="Contoh: Siti Aminah, S.Pd." />
      </Label>
      <Label teks="Email" catatan="Dipakai untuk login.">
        <input name="email" type="email" required className={kelasInput} />
      </Label>
      <Label teks="Peran" catatan="Wali kelas tidak dipilih di sini: atur di Data Master → Kelas.">
        <select name="peran" defaultValue="guru" className={kelasInput}>
          <option value="guru">Guru</option>
          <option value="bk">Guru BK</option>
          <option value="kepsek">Kepala Sekolah</option>
          <option value="admin">Admin / Operator</option>
        </select>
      </Label>
      <TombolKirim>Buat akun</TombolKirim>
      <KotakPassword hasil={hasil} />
    </form>
  );
}

export function TombolResetPassword({ id }: { id: string }) {
  const [hasil, aksi] = useActionState(resetPassword.bind(null, id), null);
  return (
    <form
      action={aksi}
      onSubmit={(e) => {
        if (!confirm("Buat password sementara baru untuk akun ini? Password lama tidak berlaku lagi.")) e.preventDefault();
      }}
      className="space-y-3"
    >
      <TombolKirim varian="garis">Reset password</TombolKirim>
      <KotakPassword hasil={hasil} />
    </form>
  );
}
