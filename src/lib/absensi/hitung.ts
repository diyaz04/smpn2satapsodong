// Fungsi murni (tanpa akses database) supaya mudah diuji.

const WIB = 7 * 3600 * 1000;

/** Tanggal (YYYY-MM-DD) dan menit-sejak-tengah-malam menurut WIB. */
export function waktuWib(d: Date) {
  const w = new Date(d.getTime() + WIB);
  const iso = w.toISOString();
  const hari = w.getUTCDay() === 0 ? 7 : w.getUTCDay(); // 1 = Senin ... 7 = Minggu
  return { tanggal: iso.slice(0, 10), menit: w.getUTCHours() * 60 + w.getUTCMinutes(), hari };
}

export const menitDariJam = (j: string) => {
  const [h, m] = j.split(":").map(Number);
  return h * 60 + m;
};

/** Jarak dua titik di bumi dalam meter (rumus haversine). */
export function jarakMeter(lat1: number, lng1: number, lat2: number, lng2: number) {
  const r = 6371000;
  const rad = (x: number) => (x * Math.PI) / 180;
  const dLat = rad(lat2 - lat1);
  const dLng = rad(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLng / 2) ** 2;
  return Math.round(2 * r * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

/**
 * Hadir bila absen masuk paling lambat (jam mulai pertama + toleransi), jika tidak terlambat.
 * jamMulaiPertama: jam mulai jadwal terawal guru hari itu, atau jam masuk bawaan sekolah.
 */
export function tentukanStatus(menitAbsen: number, jamMulaiPertama: string, toleransiMenit: number): "hadir" | "terlambat" {
  return menitAbsen <= menitDariJam(jamMulaiPertama) + toleransiMenit ? "hadir" : "terlambat";
}

/** Penanda untuk audit. */
export function tandaCuriga(o: { jarakM: number; radiusM: number; akurasiM: number; perangkatDipakaiLain: boolean }) {
  const t: string[] = [];
  if (o.akurasiM > 80) t.push("akurasi_rendah");
  if (o.jarakM > o.radiusM * 0.9) t.push("tepi_radius");
  if (o.perangkatDipakaiLain) t.push("perangkat_sama");
  return t;
}

export type StatusHari = "hadir" | "terlambat" | "izin" | "sakit" | "dinas" | "alpa" | "belum" | "libur";

/** Semua tanggal (YYYY-MM-DD) pada bulan "YYYY-MM". */
export function tanggalBulan(bulan: string): string[] {
  const [y, m] = bulan.split("-").map(Number);
  const n = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return Array.from({ length: n }, (_, i) => `${bulan}-${String(i + 1).padStart(2, "0")}`);
}

export const hariDariTanggal = (t: string) => {
  const d = new Date(`${t}T00:00:00Z`).getUTCDay();
  return d === 0 ? 7 : d;
};

/**
 * Status seorang guru pada satu tanggal. Absensi tercatat menang; bila tidak ada, izin yang
 * disetujui; bila tanggal sudah lewat tanpa catatan → alpa; hari ini → belum absen.
 * Hari bukan hari kerja / hari libur → "libur" (tidak dihitung).
 */
export function statusHari(o: {
  tanggal: string; hariIni: string; hariKerja: number[]; libur: boolean;
  absen?: { status: string } | null; izin?: { jenis: string } | null;
  /** Sebelum tanggal ini tidak ada kewajiban absen (sistem belum dipakai). */
  sejak?: string;
}): StatusHari {
  if (o.absen) return o.absen.status as StatusHari;
  if (o.sejak && o.tanggal < o.sejak) return "libur";
  if (!o.hariKerja.includes(hariDariTanggal(o.tanggal)) || o.libur) return "libur";
  if (o.izin) return o.izin.jenis as StatusHari;
  if (o.tanggal > o.hariIni) return "libur";
  return o.tanggal === o.hariIni ? "belum" : "alpa";
}
