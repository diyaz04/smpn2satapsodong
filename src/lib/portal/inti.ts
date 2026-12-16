// Fungsi murni portal orang tua (tanpa database).

export const BULAN_PORTAL = /^\d{4}-(0[1-9]|1[0-2])$/;
export const TGL_PORTAL = /^\d{4}-\d{2}-\d{2}$/;
export const MAKS_GAGAL = 5;
export const MENIT_KUNCI = 15;

export const bersihkanNisn = (v: string) => v.replace(/\D/g, "").slice(0, 20);

/** Tanggal ISO (yyyy-mm-dd) yang benar-benar ada di kalender. */
export function tanggalSah(t: string): boolean {
  if (!TGL_PORTAL.test(t)) return false;
  const d = new Date(`${t}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === t;
}

/** Bulan sebelum/sesudah (yyyy-mm). */
export function geserBulan(bulan: string, selisih: number): string {
  const [y, m] = bulan.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + selisih, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

export const WARNA_STATUS: Record<string, string> = {
  hadir: "bg-brand-100 text-brand-800", terlambat: "bg-gold/25 text-gold-dark", izin: "bg-sky-100 text-sky-800",
  sakit: "bg-violet-100 text-violet-800", alpa: "bg-alert/15 text-alert", belum: "bg-paper text-muted", libur: "bg-paper text-muted/60",
};
