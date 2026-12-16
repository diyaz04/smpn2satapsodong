"use client";

import { useActionState, useEffect, useRef } from "react";
import { useFormStatus } from "react-dom";
import type { HasilAksi } from "@/lib/aksi";

export const kelasInput =
  "w-full rounded-xl border border-line bg-white px-3.5 py-2.5 text-sm outline-none focus:border-brand-600 focus:ring-4 focus:ring-brand-500/15 disabled:bg-paper";

export function Pesan({ hasil }: { hasil: HasilAksi }) {
  if (!hasil) return null;
  return (
    <p
      role={hasil.ok ? "status" : "alert"}
      className={`rounded-xl px-3.5 py-2.5 text-sm font-medium ${
        hasil.ok ? "bg-brand-50 text-brand-800" : "bg-alert/10 text-alert"
      }`}
    >
      {hasil.pesan}
    </p>
  );
}

export function TombolKirim({ children, varian = "utama" }: { children: React.ReactNode; varian?: "utama" | "bahaya" | "garis" }) {
  const { pending } = useFormStatus();
  const gaya = {
    utama: "bg-brand-800 text-white hover:bg-brand-700",
    bahaya: "bg-alert text-white hover:bg-alert/90",
    garis: "border border-line bg-white hover:bg-paper",
  }[varian];
  return (
    <button disabled={pending} className={`rounded-xl px-4 py-2.5 text-sm font-bold transition disabled:opacity-60 ${gaya}`}>
      {pending ? "Menyimpan…" : children}
    </button>
  );
}

/**
 * Formulir standar yang terhubung ke Server Action.
 * Menampilkan pesan berhasil/gagal dan mengosongkan isian setelah berhasil (opsional).
 */
export function FormAksi({
  aksi,
  children,
  className = "space-y-4",
  resetSetelahBerhasil = false,
}: {
  aksi: (s: HasilAksi, f: FormData) => Promise<HasilAksi>;
  children: React.ReactNode;
  className?: string;
  resetSetelahBerhasil?: boolean;
}) {
  const [hasil, jalankan] = useActionState(aksi, null);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (hasil?.ok && resetSetelahBerhasil) ref.current?.reset();
  }, [hasil, resetSetelahBerhasil]);
  return (
    <form ref={ref} action={jalankan} className={className}>
      {children}
      <Pesan hasil={hasil} />
    </form>
  );
}

/** Tombol kecil dengan konfirmasi, untuk hapus/nonaktifkan. */
export function TombolKonfirmasi({
  aksi,
  pesan,
  label,
  bahaya = true,
}: {
  aksi: () => Promise<HasilAksi>;
  /** Kosong = langsung jalan tanpa tanya */
  pesan?: string;
  label: string;
  bahaya?: boolean;
}) {
  const [hasil, jalankan, proses] = useActionState(async () => aksi(), null);
  return (
    <form
      action={jalankan}
      onSubmit={(e) => {
        if (pesan && !confirm(pesan)) e.preventDefault();
      }}
      className="inline"
    >
      <button
        disabled={proses}
        className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold disabled:opacity-50 ${
          bahaya ? "text-alert hover:bg-alert/10" : "text-brand-700 hover:bg-brand-50"
        }`}
        title={hasil && !hasil.ok ? hasil.pesan : undefined}
      >
        {proses ? "…" : label}
      </button>
      {hasil && !hasil.ok ? <span className="ml-1 text-xs text-alert">{hasil.pesan}</span> : null}
    </form>
  );
}
