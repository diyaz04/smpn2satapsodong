// Fungsi murni untuk ringkasan dashboard (tanpa database) agar mudah diuji.

export type HarianSiswa = Record<string, string>;

/**
 * Persentase kehadiran per tanggal dari status harian semua siswa.
 * Hari tanpa siswa yang dihitung (libur) dilewati. Untuk hari ini, siswa yang "belum" absen ikut
 * dihitung sebagai pembagi supaya angkanya tidak menyesatkan di pagi hari.
 */
export function tren(semua: HarianSiswa[], hari: string[], hariIni: string): { tanggal: string; persen: number; hadir: number; total: number }[] {
  const hasil: { tanggal: string; persen: number; hadir: number; total: number }[] = [];
  for (const t of hari) {
    if (t > hariIni) break;
    let hadir = 0;
    let total = 0;
    for (const s of semua) {
      const st = s[t];
      if (st === "hadir" || st === "terlambat") { hadir++; total++; }
      else if (st === "izin" || st === "sakit" || st === "alpa") total++;
      else if (st === "belum" && t === hariIni) total++;
    }
    if (total > 0) hasil.push({ tanggal: t, persen: Math.round((hadir / total) * 100), hadir, total });
  }
  return hasil;
}

/** Siswa dengan alpa terbanyak (minimal `minimal` kali), urut menurun lalu nama. */
export function seringAlpa<T extends { nama: string; alpa: number }>(daftar: T[], minimal = 1, batas = 5): T[] {
  return daftar.filter((s) => s.alpa >= minimal).sort((a, b) => b.alpa - a.alpa || a.nama.localeCompare(b.nama, "id")).slice(0, batas);
}
