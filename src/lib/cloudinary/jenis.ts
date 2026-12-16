// Jenis unggahan yang diizinkan. Dipakai di browser (validasi + kompres) dan
// di server (tanda tangan + pemeriksaan). Tidak berisi rahasia.

export type JenisUnggah = keyof typeof JENIS_UNGGAH;

export type AturanUnggah = {
  label: string;
  /** Subfolder di bawah CLOUDINARY_ROOT_FOLDER */
  folder: string;
  /** upload = publik (website), authenticated = privat (hanya lewat tautan sementara) */
  akses: "upload" | "authenticated";
  /** Endpoint Cloudinary: image (foto & PDF) atau auto (termasuk Word) */
  endpoint: "image" | "auto";
  formats: string[];
  accept: string;
  maksMB: number;
  /** Foto dikecilkan di browser sebelum dikirim (hemat kuota & data). */
  kompres?: { sisiMaks: number; kualitas: number };
  /** Izin yang dibutuhkan untuk mengunggah jenis ini (kosong = semua yang login). */
  izin?: string[];
};

export const JENIS_UNGGAH = {
  foto_profil: {
    label: "Foto profil",
    folder: "profil",
    akses: "upload",
    endpoint: "image",
    formats: ["jpg", "jpeg", "png", "webp"],
    accept: "image/jpeg,image/png,image/webp",
    maksMB: 5,
    kompres: { sisiMaks: 600, kualitas: 0.82 },
  },
  foto_siswa: {
    label: "Foto siswa",
    folder: "privat/siswa",
    akses: "authenticated",
    endpoint: "image",
    formats: ["jpg", "jpeg", "png", "webp"],
    accept: "image/jpeg,image/png,image/webp",
    maksMB: 5,
    kompres: { sisiMaks: 600, kualitas: 0.82 },
    izin: ["siswa.kelola"],
  },
  berkas_spmb: {
    label: "Berkas pendaftaran SPMB",
    folder: "privat/spmb",
    akses: "authenticated",
    endpoint: "auto",
    formats: ["jpg", "jpeg", "png", "webp", "pdf"],
    accept: "image/jpeg,image/png,image/webp,application/pdf",
    maksMB: 5,
    kompres: { sisiMaks: 1600, kualitas: 0.8 },
    izin: ["spmb.kelola"],
  },
  selfie_absen: {
    label: "Selfie absensi",
    folder: "privat/selfie-absen",
    akses: "authenticated",
    endpoint: "image",
    formats: ["jpg", "jpeg", "png", "webp"],
    accept: "image/jpeg,image/png,image/webp",
    maksMB: 1,
    kompres: { sisiMaks: 480, kualitas: 0.6 },
    izin: ["absensi_guru.absen"],
  },
  lampiran_izin: {
    label: "Lampiran izin guru",
    folder: "privat/izin-guru",
    akses: "authenticated",
    endpoint: "auto",
    formats: ["jpg", "jpeg", "png", "webp", "pdf"],
    accept: "image/jpeg,image/png,image/webp,application/pdf",
    maksMB: 5,
    kompres: { sisiMaks: 1600, kualitas: 0.8 },
    izin: ["absensi_guru.absen"],
  },
  bukti_pelanggaran: {
    label: "Foto bukti pelanggaran",
    folder: "privat/pelanggaran",
    akses: "authenticated",
    endpoint: "image",
    formats: ["jpg", "jpeg", "png", "webp"],
    accept: "image/jpeg,image/png,image/webp",
    maksMB: 5,
    kompres: { sisiMaks: 1280, kualitas: 0.75 },
    izin: ["pelanggaran.input", "pelanggaran.input_kelas", "pelanggaran.kelola"],
  },
  gambar_website: {
    label: "Gambar website",
    folder: "website",
    akses: "upload",
    endpoint: "image",
    formats: ["jpg", "jpeg", "png", "webp"],
    accept: "image/jpeg,image/png,image/webp",
    maksMB: 10,
    kompres: { sisiMaks: 1920, kualitas: 0.85 },
    izin: ["landing.kelola", "berita.kelola", "galeri.kelola", "spmb.kelola"],
  },
  dokumen_publik: {
    label: "Dokumen publik (PDF)",
    folder: "dokumen-publik",
    akses: "upload",
    endpoint: "image",
    formats: ["pdf"],
    accept: "application/pdf",
    maksMB: 20,
    izin: ["landing.kelola", "spmb.kelola"],
  },
  dokumen_privat: {
    label: "Dokumen privat",
    folder: "privat",
    akses: "authenticated",
    endpoint: "auto",
    formats: ["jpg", "jpeg", "png", "webp", "pdf", "doc", "docx"],
    accept: "image/jpeg,image/png,image/webp,application/pdf,.doc,.docx",
    maksMB: 10,
    kompres: { sisiMaks: 1600, kualitas: 0.8 },
    izin: ["siswa.kelola", "spmb.kelola", "pelanggaran.kelola"],
  },
} satisfies Record<string, AturanUnggah>;

export function aturan(jenis: string): AturanUnggah | null {
  return (JENIS_UNGGAH as Record<string, AturanUnggah>)[jenis] ?? null;
}
