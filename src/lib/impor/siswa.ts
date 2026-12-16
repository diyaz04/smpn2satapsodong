import "server-only";
import { normalKunci, ubahAngka, ubahJK, ubahTanggal, type Kolom } from "./excel";

// Nama kolom mengikuti ekspor "Daftar Peserta Didik" Dapodik, plus beberapa penulisan lain.
export const KOLOM_SISWA: Kolom[] = [
  { kunci: "nama", label: "Nama", alias: ["nama", "namapesertadidik", "namasiswa", "namalengkap"], wajib: true },
  { kunci: "jk", label: "JK", alias: ["jk", "lp", "jeniskelamin", "kelamin"], wajib: true },
  { kunci: "nisn", label: "NISN", alias: ["nisn"] },
  { kunci: "nis", label: "NIPD", alias: ["nipd", "nis", "nomorinduk", "nomorindukssiswa"] },
  { kunci: "nik", label: "NIK", alias: ["nik"] },
  { kunci: "tempat_lahir", label: "Tempat Lahir", alias: ["tempatlahir", "tmplahir"] },
  { kunci: "tanggal_lahir", label: "Tanggal Lahir", alias: ["tanggallahir", "tgllahir", "tanggallahirttl"] },
  { kunci: "agama", label: "Agama", alias: ["agama"] },
  { kunci: "alamat", label: "Alamat", alias: ["alamat", "alamatjalan", "alamatlengkap"] },
  { kunci: "rt", label: "RT", alias: ["rt"] },
  { kunci: "rw", label: "RW", alias: ["rw"] },
  { kunci: "desa", label: "Kelurahan", alias: ["kelurahan", "desa", "desakelurahan"] },
  { kunci: "kecamatan", label: "Kecamatan", alias: ["kecamatan"] },
  { kunci: "nama_ayah", label: "Nama Ayah", alias: ["namaayah", "namaayahkandung", "ayah"] },
  { kunci: "nama_ibu", label: "Nama Ibu", alias: ["namaibu", "namaibukandung", "ibu"] },
  { kunci: "nama_wali", label: "Nama Wali", alias: ["namawali", "wali"] },
  { kunci: "no_hp_ortu", label: "HP", alias: ["hp", "nohp", "nomorhp", "telepon", "notelepon", "hportu", "hporangtua"] },
  { kunci: "asal_sekolah", label: "Sekolah Asal", alias: ["sekolahasal", "asalsekolah"] },
  { kunci: "rombel", label: "Rombel Saat Ini", alias: ["rombelsaatini", "rombel", "kelas"] },
];

export type SiswaImpor = {
  nama: string; jenis_kelamin: "L" | "P"; nisn: string; nis: string; nik: string;
  tempat_lahir: string; tanggal_lahir: string; agama: string; alamat: string; rt: string; rw: string;
  desa: string; kecamatan: string; nama_ayah: string; nama_ibu: string; nama_wali: string;
  no_hp_ortu: string; asal_sekolah: string; rombel: string;
};

/** Bersihkan satu baris. Mengembalikan data rapi atau daftar kesalahan (baris dilewati) + peringatan. */
export function rapikanSiswa(m: Record<string, string>): { data?: SiswaImpor; galat: string[]; peringatan: string[] } {
  const galat: string[] = [];
  const peringatan: string[] = [];
  const nama = m.nama.replace(/\s+/g, " ").trim();
  if (nama.length < 2) galat.push("Nama kosong");
  const jk = ubahJK(m.jk);
  if (!jk) galat.push(`Jenis kelamin “${m.jk}” tidak dikenal (gunakan L/P)`);

  const nisn = ubahAngka(m.nisn, 10);
  if (nisn && nisn.length !== 10) peringatan.push("NISN bukan 10 digit");
  const nik = ubahAngka(m.nik, 16);
  if (nik && nik.length !== 16) peringatan.push("NIK bukan 16 digit");
  if (!nisn) peringatan.push("NISN kosong");

  let tanggal = "";
  if (m.tanggal_lahir) {
    const t = ubahTanggal(m.tanggal_lahir);
    if (!t) galat.push(`Tanggal lahir “${m.tanggal_lahir}” tidak terbaca`);
    else tanggal = t;
  } else peringatan.push("Tanggal lahir kosong");

  if (galat.length) return { galat, peringatan };
  const potong = (s: string, n = 200) => s.slice(0, n);
  return {
    galat,
    peringatan,
    data: {
      nama: potong(nama, 120), jenis_kelamin: jk!, nisn, nis: ubahAngka(m.nis).slice(0, 30), nik,
      tempat_lahir: potong(m.tempat_lahir, 80), tanggal_lahir: tanggal, agama: potong(m.agama, 30),
      alamat: potong(m.alamat, 300), rt: potong(m.rt, 5), rw: potong(m.rw, 5), desa: potong(m.desa, 80),
      kecamatan: potong(m.kecamatan, 80), nama_ayah: potong(m.nama_ayah, 120), nama_ibu: potong(m.nama_ibu, 120),
      nama_wali: potong(m.nama_wali, 120), no_hp_ortu: potong(m.no_hp_ortu.replace(/[^\d+]/g, ""), 20),
      asal_sekolah: potong(m.asal_sekolah, 120), rombel: potong(m.rombel, 30),
    },
  };
}

const ROMAWI: Record<string, string> = { VII: "7", VIII: "8", IX: "9" };
/** "VII A" / "7-a" / "7A" → "7A" untuk mencocokkan nama rombel Dapodik dengan kelas di sistem. */
export function kunciKelas(teks: string): string {
  let t = teks.toUpperCase().replace(/[^A-Z0-9]/g, "").replace(/^KELAS/, "");
  for (const [r, a] of Object.entries(ROMAWI).sort((x, y) => y[0].length - x[0].length)) {
    if (t.startsWith(r)) {
      t = a + t.slice(r.length);
      break;
    }
  }
  return normalKunci(t).toUpperCase();
}
