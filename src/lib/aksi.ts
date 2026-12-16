// Bentuk hasil standar Server Action untuk ditampilkan di formulir.
export type HasilAksi = { ok: boolean; pesan: string } | null;

export const berhasil = (pesan: string): HasilAksi => ({ ok: true, pesan });
export const gagal = (pesan: string): HasilAksi => ({ ok: false, pesan });

/** Terjemahkan error umum Postgres/Supabase ke bahasa yang dimengerti guru. */
export function pesanError(e: unknown): string {
  const err = e as { code?: string; message?: string } | null;
  const kode = err?.code;
  const msg = err?.message ?? String(e);
  if (kode === "23505") return "Data yang sama sudah ada.";
  if (kode === "23503") return "Data masih dipakai di tempat lain, jadi tidak bisa dihapus/diubah.";
  if (kode === "23514") return "Isian tidak sesuai aturan. Periksa kembali.";
  if (kode === "42501") return "Anda tidak punya izin untuk tindakan ini.";
  if (msg.includes("Minimal harus ada satu admin aktif")) return "Minimal harus ada satu admin aktif.";
  return msg;
}
