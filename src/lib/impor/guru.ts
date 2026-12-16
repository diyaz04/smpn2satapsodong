import "server-only";
import { ubahAngka, ubahJK, ubahTanggal, type Kolom } from "./excel";

export const KOLOM_GURU: Kolom[] = [
  { kunci: "nama", label: "Nama", alias: ["nama", "namaptk", "namalengkap", "namaguru"], wajib: true },
  { kunci: "gelar_depan", label: "Gelar Depan", alias: ["gelardepan"] },
  { kunci: "gelar_belakang", label: "Gelar Belakang", alias: ["gelarbelakang"] },
  { kunci: "nip", label: "NIP", alias: ["nip"] },
  { kunci: "nuptk", label: "NUPTK", alias: ["nuptk"] },
  { kunci: "jk", label: "JK", alias: ["jk", "lp", "jeniskelamin"] },
  { kunci: "tempat_lahir", label: "Tempat Lahir", alias: ["tempatlahir"] },
  { kunci: "tanggal_lahir", label: "Tanggal Lahir", alias: ["tanggallahir", "tgllahir"] },
  { kunci: "jenis_ptk", label: "Jenis PTK", alias: ["jenisptk", "jenis"] },
  { kunci: "jabatan", label: "Jabatan", alias: ["jabatan", "jabatanptk", "tugastambahan"] },
  { kunci: "status_pegawai", label: "Status Kepegawaian", alias: ["statuskepegawaian", "status"] },
  { kunci: "mapel", label: "Mata Pelajaran", alias: ["matapelajaran", "mapel", "matapelajaranyangdiajarkan", "pembelajaran", "mapeldiampu"] },
  { kunci: "no_hp", label: "HP", alias: ["hp", "nohp", "nomorhp", "telepon"] },
  { kunci: "email", label: "Email", alias: ["email", "e-mail", "surel"] },
];

export type GuruImpor = {
  nama: string; nip: string; nuptk: string; jenis_kelamin: "L" | "P" | ""; tempat_lahir: string; tanggal_lahir: string;
  jenis: "guru" | "tendik"; jabatan: string; status_pegawai: string; mapel_diampu: string; no_hp: string; email: string;
};

export function rapikanGuru(m: Record<string, string>): { data?: GuruImpor; galat: string[]; peringatan: string[] } {
  const galat: string[] = [];
  const peringatan: string[] = [];
  const nama = [m.gelar_depan, m.nama, m.gelar_belakang && `, ${m.gelar_belakang}`].filter(Boolean).join(" ").replace(/\s+,/g, ",").replace(/\s+/g, " ").trim();
  if (nama.length < 2) galat.push("Nama kosong");

  let jk: "L" | "P" | "" = "";
  if (m.jk) {
    const j = ubahJK(m.jk);
    if (!j) peringatan.push(`Jenis kelamin “${m.jk}” tidak dikenal`);
    else jk = j;
  }
  let tanggal = "";
  if (m.tanggal_lahir) {
    const t = ubahTanggal(m.tanggal_lahir);
    if (!t) peringatan.push(`Tanggal lahir “${m.tanggal_lahir}” tidak terbaca, dikosongkan`);
    else tanggal = t;
  }
  const nip = ubahAngka(m.nip);
  const nuptk = ubahAngka(m.nuptk, 16);
  if (nip && nip.length !== 18) peringatan.push("NIP bukan 18 digit");

  const ptk = m.jenis_ptk.toLowerCase();
  // "Guru Mapel", "Guru Kelas", "Guru BK" → guru; selain itu (Tenaga Administrasi, Penjaga, dst.) → tendik.
  const jenis: "guru" | "tendik" = !ptk || ptk.includes("guru") || ptk.includes("kepala") ? "guru" : "tendik";
  if (galat.length) return { galat, peringatan };
  const potong = (s: string, n = 150) => s.slice(0, n);
  return {
    galat,
    peringatan,
    data: {
      nama: potong(nama, 120), nip: nip.slice(0, 30), nuptk: nuptk.slice(0, 30), jenis_kelamin: jk,
      tempat_lahir: potong(m.tempat_lahir, 80), tanggal_lahir: tanggal, jenis,
      jabatan: potong(m.jabatan || m.jenis_ptk, 80), status_pegawai: potong(m.status_pegawai, 40),
      mapel_diampu: potong(m.mapel, 150), no_hp: potong(m.no_hp.replace(/[^\d+]/g, ""), 20), email: potong(m.email.toLowerCase(), 120),
    },
  };
}
