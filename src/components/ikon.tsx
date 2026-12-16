// Ikon garis sederhana (gaya Lucide), tanpa pustaka tambahan.
const jalur: Record<string, string> = {
  beranda: "M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z",
  web: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm-9-9h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18",
  berita: "M4 5h13v14H6a2 2 0 0 1-2-2zm13 4h3v8a2 2 0 0 1-2 2M8 9h5M8 13h5",
  galeri: "M4 5h16v14H4zM4 15l4-4 5 5 3-3 4 4M15 9h.01",
  spmb: "M12 3 2 8l10 5 10-5-10-5Zm-6 7.5V16c0 1.5 3 3 6 3s6-1.5 6-3v-5.5",
  siswa: "M16 20v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 10a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm13 10v-2a4 4 0 0 0-3-3.9M16 2.1a4 4 0 0 1 0 7.8",
  guru: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-7 9a7 7 0 0 1 14 0",
  jadwal: "M4 6h16v14H4zM4 10h16M8 3v4M16 3v4",
  absen: "M9 11l3 3 8-8M20 12v7a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1h11",
  kartu: "M3 6h18v12H3zM7 10h4M7 14h6M16 10h2v4h-2z",
  nilai: "M4 20V10M10 20V4M16 20v-7M22 20H2",
  pelanggaran: "M12 9v4m0 4h.01M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z",
  master: "M4 6c0-1.7 3.6-3 8-3s8 1.3 8 3-3.6 3-8 3-8-1.3-8-3Zm0 0v12c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3",
  pengguna: "M12 15a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-7 6a7 7 0 0 1 14 0M19 3v4m2-2h-4",
  kunci: "M15 7a4 4 0 1 1-3.5 6H9v2H7v2H4v-3l5.5-5.5A4 4 0 0 1 15 7Zm1 0h.01",
  log: "M12 8v4l3 2M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5",
  akun: "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm7.4-1.5 1.6 1.2-2 3.5-1.9-.7a7 7 0 0 1-1.7 1L15 21h-4l-.4-2.5a7 7 0 0 1-1.7-1l-1.9.7-2-3.5 1.6-1.2a7 7 0 0 1 0-2L5 10.3l2-3.5 1.9.7a7 7 0 0 1 1.7-1L11 3h4l.4 2.5a7 7 0 0 1 1.7 1l1.9-.7 2 3.5-1.6 1.2a7 7 0 0 1 0 2Z",
  keluar: "M15 3h4a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1h-4M10 17l-5-5 5-5M5 12h12",
  menu: "M4 6h16M4 12h16M4 18h16",
  tutup: "M6 6l12 12M18 6 6 18",
  tambah: "M12 5v14M5 12h14",
  hapus: "M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3",
  ubah: "M4 20h4L19 9l-4-4L4 16zM14 6l4 4",
  unggah: "M12 16V4m0 0-4 4m4-4 4 4M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3",
};

export type NamaIkon = keyof typeof jalur;

export function Ikon({ nama, className = "size-5" }: { nama: NamaIkon; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <path d={jalur[nama]} />
    </svg>
  );
}
