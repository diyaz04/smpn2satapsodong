import { z } from "zod";

export const KUNCI_ABSENSI_SISWA = "absensi_siswa.pengaturan";

const jam = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Jam harus berbentuk 07:00");
export const skemaHari = z.object({ aktif: z.boolean(), masuk_mulai: jam, tepat: jam, tutup: jam, pulang: jam });
export type HariSekolah = z.infer<typeof skemaHari>;

const bawaan = (pulang: string, aktif = true): HariSekolah => ({ aktif, masuk_mulai: "06:00", tepat: "07:15", tutup: "08:00", pulang });
const HARI_BAWAAN: Record<string, HariSekolah> = {
  "1": bawaan("14:00"), "2": bawaan("14:00"), "3": bawaan("14:00"), "4": bawaan("14:00"),
  "5": bawaan("11:00"), "6": bawaan("12:00"), "7": bawaan("12:00", false),
};

export const skemaAbsensiSiswa = z.object({
  aktif: z.boolean().default(false),
  ambang_alpa: z.number().int().min(1).max(31).default(3),
  hari: z.record(z.string(), skemaHari).default(HARI_BAWAAN),
  /** Tanggal pertama absensi dihitung (otomatis saat pertama diaktifkan). */
  berlaku_sejak: z.string().regex(/^(\d{4}-\d{2}-\d{2})?$/).default(""),
});
export type PengaturanAbsensiSiswa = z.infer<typeof skemaAbsensiSiswa>;

export function bacaAbsensiSiswa(mentah: unknown): PengaturanAbsensiSiswa {
  const r = skemaAbsensiSiswa.safeParse(mentah ?? {});
  const p = r.success ? r.data : skemaAbsensiSiswa.parse({});
  for (const h of ["1", "2", "3", "4", "5", "6", "7"]) p.hari[h] ??= HARI_BAWAAN[h];
  return p;
}

export const NAMA_STATUS_SISWA: Record<string, string> = {
  hadir: "Hadir", terlambat: "Terlambat", izin: "Izin", sakit: "Sakit", alpa: "Alpa", belum: "Belum absen", libur: "Libur",
};
