import type { NamaIkon } from "@/components/ikon";

export type ItemMenu = {
  label: string;
  href: string;
  ikon: NamaIkon;
  /** Tampil jika punya salah satu izin ini (kosong = semua yang login). */
  izin?: string[];
  /** Modul belum dibangun: tampil redup dengan label tahap. */
  segera?: string;
};

export type GrupMenu = { judul: string; item: ItemMenu[] };

export const MENU: GrupMenu[] = [
  {
    judul: "Utama",
    item: [{ label: "Beranda", href: "/dashboard", ikon: "beranda" }],
  },
  {
    judul: "Website",
    item: [
      { label: "Konfigurasi Landing Page", href: "/dashboard/landing", ikon: "web", izin: ["landing.kelola"] },
      { label: "Berita", href: "/dashboard/berita", ikon: "berita", izin: ["berita.kelola"] },
      { label: "Galeri", href: "/dashboard/galeri", ikon: "galeri", izin: ["galeri.kelola"] },
      { label: "SPMB", href: "/dashboard/spmb", ikon: "spmb", izin: ["spmb.kelola"] },
    ],
  },
  {
    judul: "Data Sekolah",
    item: [
      { label: "Data Siswa", href: "/dashboard/siswa", ikon: "siswa", izin: ["siswa.kelola", "absensi_siswa.wali"] },
      { label: "Data Guru", href: "/dashboard/guru", ikon: "guru", izin: ["guru.kelola"] },
      { label: "Jadwal Guru", href: "/dashboard/jadwal", ikon: "jadwal", izin: ["jadwal.kelola"] },
    ],
  },
  {
    judul: "Kegiatan",
    item: [
      { label: "Absensi Guru", href: "/dashboard/absensi-guru", ikon: "absen", izin: ["absensi_guru.absen", "absensi_guru.rekap", "absensi_guru.atur", "absensi_guru.setujui"] },
      { label: "Absensi Siswa", href: "/dashboard/absensi-siswa", ikon: "kartu", izin: ["absensi_siswa.wali", "absensi_siswa.piket", "absensi_siswa.rekap", "absensi_siswa.atur"] },
      { label: "Nilai Harian", href: "/dashboard/nilai", ikon: "nilai", izin: ["nilai.input", "nilai.lihat_kelas", "nilai.lihat_semua", "nilai.kunci"] },
      { label: "Pelanggaran", href: "/dashboard/pelanggaran", ikon: "pelanggaran", izin: ["pelanggaran.input_kelas", "pelanggaran.input", "pelanggaran.kelola", "pelanggaran.atur", "pelanggaran.lihat"] },
    ],
  },
  {
    judul: "Pengaturan",
    item: [
      { label: "Data Master", href: "/dashboard/master", ikon: "master", izin: ["master.kelola"] },
      { label: "Pengguna & Hak Akses", href: "/dashboard/pengguna", ikon: "pengguna", izin: ["pengguna.kelola"] },
      { label: "Backup Data", href: "/dashboard/backup", ikon: "master", izin: ["sistem.backup"] },
      { label: "Log Aktivitas", href: "/dashboard/log", ikon: "log", izin: ["log.lihat"] },
      { label: "Akun Saya", href: "/dashboard/akun", ikon: "akun" },
    ],
  },
];

export function menuUntuk(peran: string, izin: string[]): GrupMenu[] {
  const boleh = (i: ItemMenu) => !i.izin || peran === "admin" || i.izin.some((k) => izin.includes(k));
  return MENU.map((g) => ({ ...g, item: g.item.filter(boleh) })).filter((g) => g.item.length > 0);
}
