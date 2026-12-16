// Isian inti formulir SPMB. Terkunci di kode (selalu ada & dipetakan ke Data Siswa);
// panitia hanya menambah isian tambahan lewat form builder.

export type FieldInti = {
  nama: string;
  label: string;
  tipe: "teks" | "tanggal" | "jk" | "angka" | "area" | "hp";
  wajib: boolean;
  maks: number;
  bagian: "diri" | "ortu";
  catatan?: string;
  /** Hanya digit, dengan panjang tepat (mis. NISN 10, NIK 16). */
  panjang?: number;
  lebar?: "penuh";
};

export const FIELD_INTI: FieldInti[] = [
  { nama: "nama", label: "Nama lengkap sesuai ijazah/akta", tipe: "teks", wajib: true, maks: 120, bagian: "diri", lebar: "penuh" },
  { nama: "jenis_kelamin", label: "Jenis kelamin", tipe: "jk", wajib: true, maks: 1, bagian: "diri" },
  { nama: "tanggal_lahir", label: "Tanggal lahir", tipe: "tanggal", wajib: true, maks: 10, bagian: "diri", catatan: "Dipakai untuk mengecek status pendaftaran." },
  { nama: "tempat_lahir", label: "Tempat lahir", tipe: "teks", wajib: true, maks: 80, bagian: "diri" },
  { nama: "agama", label: "Agama", tipe: "teks", wajib: false, maks: 30, bagian: "diri" },
  { nama: "nisn", label: "NISN", tipe: "angka", wajib: false, maks: 10, panjang: 10, bagian: "diri", catatan: "10 digit. Kosongkan bila belum punya." },
  { nama: "nik", label: "NIK", tipe: "angka", wajib: false, maks: 16, panjang: 16, bagian: "diri", catatan: "16 digit, tertera di Kartu Keluarga." },
  { nama: "asal_sekolah", label: "Asal sekolah (SD/MI)", tipe: "teks", wajib: true, maks: 120, bagian: "diri", lebar: "penuh" },
  { nama: "alamat", label: "Alamat (kampung/jalan)", tipe: "area", wajib: true, maks: 250, bagian: "ortu", lebar: "penuh" },
  { nama: "rt", label: "RT", tipe: "teks", wajib: false, maks: 5, bagian: "ortu" },
  { nama: "rw", label: "RW", tipe: "teks", wajib: false, maks: 5, bagian: "ortu" },
  { nama: "desa", label: "Desa/Kelurahan", tipe: "teks", wajib: true, maks: 80, bagian: "ortu" },
  { nama: "kecamatan", label: "Kecamatan", tipe: "teks", wajib: true, maks: 80, bagian: "ortu" },
  { nama: "nama_ayah", label: "Nama ayah", tipe: "teks", wajib: false, maks: 120, bagian: "ortu" },
  { nama: "nama_ibu", label: "Nama ibu", tipe: "teks", wajib: true, maks: 120, bagian: "ortu" },
  { nama: "nama_wali", label: "Nama wali (bila ada)", tipe: "teks", wajib: false, maks: 120, bagian: "ortu" },
  { nama: "no_hp", label: "No. HP/WhatsApp orang tua", tipe: "hp", wajib: true, maks: 20, bagian: "ortu", catatan: "Dipakai panitia bila perlu menghubungi." },
];

export const NAMA_STATUS_SPMB: Record<string, string> = {
  terdaftar: "Terdaftar",
  diterima: "Diterima",
  cadangan: "Cadangan",
  tidak_diterima: "Tidak diterima",
  mundur: "Mengundurkan diri",
};
export const NAMA_STATUS_BERKAS: Record<string, string> = {
  menunggu: "Menunggu pemeriksaan",
  lengkap: "Berkas lengkap",
  perbaikan: "Perlu perbaikan",
};
export const NAMA_METODE: Record<string, string> = {
  skor: "Skor tertinggi",
  jarak: "Jarak terdekat",
  urutan: "Urutan pendaftaran",
};

export type FieldTambahan = { kunci: string; label: string; tipe: "teks" | "angka" | "tanggal" | "pilih" | "area"; wajib: boolean; pilihan: string[] };
