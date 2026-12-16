// Fungsi murni untuk nilai harian (tanpa database).

export const KUNCI_NILAI = "nilai.pengaturan";
export const KKM_BAWAAN = 75;
export const JENIS_NILAI = ["tugas", "uh", "praktik", "proyek"] as const;
export type JenisNilai = (typeof JENIS_NILAI)[number];
export const NAMA_JENIS: Record<JenisNilai, string> = { tugas: "Tugas", uh: "Ulangan Harian", praktik: "Praktik", proyek: "Proyek" };

export function bacaKkm(mentah: unknown): number {
  const k = Number((mentah as { kkm?: unknown } | null)?.kkm);
  return Number.isFinite(k) && k >= 0 && k <= 100 ? k : KKM_BAWAAN;
}

/** Rata-rata sederhana dari nilai yang terisi (kosong dilewati), dibulatkan 2 desimal; null bila tak ada. */
export function rataRata(daftar: (number | null | undefined)[]): number | null {
  const ada = daftar.filter((n): n is number => typeof n === "number" && Number.isFinite(n));
  if (!ada.length) return null;
  return Math.round((ada.reduce((a, b) => a + b, 0) / ada.length) * 100) / 100;
}

export const bawahKkm = (n: number | null, kkm: number) => n !== null && n < kkm;

/** Format tampilan: koma desimal Indonesia, tanpa nol berlebih. */
export const tampilNilai = (n: number | null | undefined) => (n === null || n === undefined ? "" : String(Math.round(n * 100) / 100).replace(".", ","));

/** Ubah isian ("85", "85,5", "") menjadi angka 0–100; null = kosong; "salah" = tidak valid. */
export function ubahNilai(teks: string): number | null | "salah" {
  const t = teks.trim().replace(",", ".");
  if (t === "") return null;
  if (!/^\d{1,3}(\.\d{1,2})?$/.test(t)) return "salah";
  const n = Number(t);
  return n >= 0 && n <= 100 ? n : "salah";
}
