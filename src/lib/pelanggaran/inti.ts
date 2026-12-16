// Logika murni pelanggaran: ambang, nomor & isi surat, istilah. Tanpa database.
import { z } from "zod";

export const KUNCI_SURAT = "pelanggaran.surat";
export const KATEGORI = ["ringan", "sedang", "berat"] as const;
export const NAMA_KATEGORI: Record<string, string> = { ringan: "Ringan", sedang: "Sedang", berat: "Berat" };
export const TINGKAT_PRESTASI = ["sekolah", "kecamatan", "kabupaten", "provinsi", "nasional", "internasional"] as const;
export const NAMA_TINGKAT: Record<string, string> = { sekolah: "Sekolah", kecamatan: "Kecamatan", kabupaten: "Kabupaten/Kota", provinsi: "Provinsi", nasional: "Nasional", internasional: "Internasional" };
export const NAMA_STATUS_KASUS: Record<string, string> = { baru: "Baru", pembinaan: "Dalam pembinaan", selesai: "Selesai" };

export type Ambang = { id: string; poin_min: number; jenis_surat: "peringatan" | "panggilan"; tindakan: string };

/** Ambang aktif yang baru terlewati ketika poin naik dari `sebelum` ke `sesudah` (urut kecil→besar). */
export function ambangTerlewati(sebelum: number, sesudah: number, daftar: Ambang[]): Ambang[] {
  return daftar.filter((a) => sebelum < a.poin_min && sesudah >= a.poin_min).sort((a, b) => a.poin_min - b.poin_min);
}

const ROMAWI = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII"];
/** Contoh: 007/BK/SMPN2SDH/XII/2026 */
export function nomorSurat(urut: number, tanggal: string, kode: string): string {
  const [t, b] = tanggal.split("-").map(Number);
  return `${String(urut).padStart(3, "0")}/BK/${kode}/${ROMAWI[b - 1]}/${t}`;
}

export const TEMPLATE_PERINGATAN =
  "Berdasarkan catatan kedisiplinan sekolah, siswa tersebut telah mengumpulkan {poin} poin pelanggaran pada Tahun Ajaran {tahun_ajaran}, sehingga melewati batas {ambang} poin. Tindak lanjut: {tindakan}.\n\nKami mengharapkan dukungan Bapak/Ibu untuk membimbing putra/putri Bapak/Ibu agar mematuhi tata tertib sekolah.";
export const TEMPLATE_PANGGILAN =
  "Berdasarkan catatan kedisiplinan sekolah, siswa tersebut telah mengumpulkan {poin} poin pelanggaran pada Tahun Ajaran {tahun_ajaran}, sehingga melewati batas {ambang} poin. Tindak lanjut: {tindakan}.\n\nSehubungan dengan itu kami mengundang Bapak/Ibu orang tua/wali untuk hadir ke sekolah guna membicarakan pembinaan putra/putri Bapak/Ibu, pada hari/tanggal yang akan diberitahukan oleh wali kelas atau guru BK.";

export const skemaSurat = z.object({
  kode: z.string().regex(/^[A-Za-z0-9-]{2,16}$/).default("SMPN2SDH"),
  penandatangan_nama: z.string().max(120).default(""),
  penandatangan_nip: z.string().max(40).default(""),
  penandatangan_jabatan: z.string().max(80).default("Kepala Sekolah"),
  tempat: z.string().max(80).default(""),
  isi_peringatan: z.string().max(2000).default(TEMPLATE_PERINGATAN),
  isi_panggilan: z.string().max(2000).default(TEMPLATE_PANGGILAN),
});
export type PengaturanSurat = z.infer<typeof skemaSurat>;
export const bacaSurat = (mentah: unknown): PengaturanSurat => {
  const r = skemaSurat.safeParse(mentah ?? {});
  return r.success ? r.data : skemaSurat.parse({});
};

/** Ganti {penanda} dengan nilainya; penanda tak dikenal dibiarkan apa adanya. */
export function isiSurat(templat: string, v: Record<string, string | number>): string {
  return templat.replace(/\{(\w+)\}/g, (m, k: string) => (k in v ? String(v[k]) : m));
}
