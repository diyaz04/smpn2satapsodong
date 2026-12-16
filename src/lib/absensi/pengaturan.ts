import { z } from "zod";

export const KUNCI_ABSENSI = "absensi_guru.pengaturan";

const jam = z.string().trim().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Jam harus berbentuk 07:00");

export const skemaAbsensi = z.object({
  aktif: z.boolean().default(false),
  lat: z.number().min(-90).max(90).nullable().default(null),
  lng: z.number().min(-180).max(180).nullable().default(null),
  radius_m: z.number().int().min(20, "Radius minimal 20 m").max(1000, "Radius maksimal 1000 m").default(100),
  toleransi_menit: z.number().int().min(0).max(120).default(10),
  jam_masuk: jam.default("07:00"),
  jam_pulang: jam.default("14:00"),
  hari_kerja: z.array(z.number().int().min(1).max(7)).min(1, "Pilih minimal satu hari kerja").default([1, 2, 3, 4, 5, 6]),
  wajib_selfie: z.boolean().default(true),
  wajib_pulang: z.boolean().default(false),
  /** Tanggal pertama absensi dihitung (diisi otomatis saat pertama diaktifkan); sebelum itu tidak dianggap alpa. */
  berlaku_sejak: z.string().regex(/^(\d{4}-\d{2}-\d{2})?$/).default(""),
});
export type PengaturanAbsensi = z.infer<typeof skemaAbsensi>;

export function bacaAbsensi(mentah: unknown): PengaturanAbsensi {
  const r = skemaAbsensi.safeParse(mentah ?? {});
  return r.success ? r.data : skemaAbsensi.parse({});
}

export const NAMA_HARI = ["", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"];
export const NAMA_STATUS_ABSEN: Record<string, string> = {
  hadir: "Hadir", terlambat: "Terlambat", izin: "Izin", sakit: "Sakit", dinas: "Dinas luar", alpa: "Alpa", belum: "Belum absen", libur: "Libur",
};
export const NAMA_CURIGA: Record<string, string> = {
  akurasi_rendah: "Akurasi GPS rendah",
  tepi_radius: "Di tepi batas radius",
  perangkat_sama: "Perangkat dipakai akun lain hari ini",
  manual: "Dicatat manual",
};
