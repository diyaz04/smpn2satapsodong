// Fungsi murni untuk backup (tanpa database).

export const KUNCI_BACKUP = "sistem.backup";
export const HARI_PENGINGAT = 7;

export type CatatanBackup = { terakhir: string | null; oleh: string | null };

export function bacaBackup(mentah: unknown): CatatanBackup {
  const m = (mentah ?? {}) as { terakhir?: unknown; oleh?: unknown };
  const t = typeof m.terakhir === "string" && !Number.isNaN(Date.parse(m.terakhir)) ? m.terakhir : null;
  return { terakhir: t, oleh: typeof m.oleh === "string" ? m.oleh : null };
}

/** Berapa hari sejak backup terakhir; null bila belum pernah. */
export function hariSejak(terakhir: string | null, sekarang = Date.now()): number | null {
  if (!terakhir) return null;
  return Math.max(0, Math.floor((sekarang - Date.parse(terakhir)) / 86_400_000));
}

export const perluPengingat = (terakhir: string | null, sekarang = Date.now()) => {
  const h = hariSejak(terakhir, sekarang);
  return h === null || h >= HARI_PENGINGAT;
};

/** Nama lembar Excel: maks 31 huruf, tanpa karakter terlarang. */
export const namaLembar = (n: string) => n.replace(/[\\/?*[\]:]/g, " ").slice(0, 31);

/** Nilai sel aman untuk Excel: objek → JSON, teks dipotong di batas sel Excel. */
export function nilaiSel(v: unknown): string | number | boolean | Date | null {
  if (v === null || v === undefined || v === "") return null;
  if (typeof v === "number" || typeof v === "boolean") return v;
  const t = typeof v === "string" ? v : JSON.stringify(v);
  return t.length > 32000 ? t.slice(0, 32000) : t;
}
