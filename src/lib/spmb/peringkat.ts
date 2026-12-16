// Peringkat pendaftar dalam satu jalur menurut metode seleksi.

export type Peringkat = { id: string; status: string; status_berkas: string; skor: number | null; jarak_km: number | null; dibuat_pada: string };

export function urutkanPeringkat<T extends Peringkat>(daftar: T[], metode: string): T[] {
  const awal = (a: T, b: T) => a.dibuat_pada.localeCompare(b.dibuat_pada);
  const besar = (x: number | null) => (x === null ? -Infinity : x);
  const kecil = (x: number | null) => (x === null ? Infinity : x);
  return [...daftar].sort((a, b) =>
    metode === "skor" ? besar(b.skor) - besar(a.skor) || awal(a, b)
    : metode === "jarak" ? kecil(a.jarak_km) - kecil(b.jarak_km) || awal(a, b)
    : awal(a, b),
  );
}

