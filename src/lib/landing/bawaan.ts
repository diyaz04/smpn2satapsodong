import { BAGIAN } from "./bidang";
import type { BagianSnap, LandingSnap, MenuItem, Teks } from "./tipe";

// Nilai bawaan dipakai bila operator belum mengisi / belum menerbitkan.
// Sengaja tidak berisi klaim fakta (prestasi, angka, fasilitas): itu harus diisi sekolah.

export const IDENTITAS_BAWAAN: Teks = {
  nama: "SMP Negeri Satu Atap 2 Sodonghilir",
  nama_singkat: "SMPN Satu Atap 2 Sodonghilir",
  tagline: "Kabupaten Tasikmalaya",
  kecamatan: "Sodonghilir",
  kabupaten: "Kabupaten Tasikmalaya",
  provinsi: "Jawa Barat",
};

export const HEADER_BAWAAN: Teks = {
  cari_tampil: "ya",
  cta_tampil: "tidak",
  cta_label: "Daftar SPMB",
  cta_href: "/spmb",
};

export const MENU_BAWAAN: MenuItem[] = [
  { label: "Beranda", href: "/" },
  { label: "Profil", href: "/profil" },
  { label: "Berita", href: "/berita" },
  { label: "Galeri", href: "/galeri" },
  { label: "Orang Tua", href: "/orang-tua" },
  { label: "Kontak", href: "/kontak" },
];

export const KONTEN_BAWAAN: Record<string, Teks> = {
  pengumuman: { label: "PENGUMUMAN" },
  sambutan: { eyebrow: "Sambutan Kepala Sekolah", judul: "Selamat datang", jabatan: "Kepala Sekolah" },
  keunggulan: { eyebrow: "Keunggulan", judul: "Kenapa memilih kami?" },
  fasilitas: { eyebrow: "Fasilitas", judul: "Sarana belajar" },
  ekskul: { eyebrow: "Ekstrakurikuler", judul: "Kembangkan bakatmu" },
  prestasi: { eyebrow: "Prestasi", judul: "Kebanggaan kami" },
  guru: { eyebrow: "Guru & Staf", judul: "Tenaga pendidik kami", tampilkan: "semua" },
  spmb: { eyebrow: "SPMB", judul: "Penerimaan Murid Baru", lead: "Daftarkan putra-putri Anda secara online dari rumah dan pantau statusnya kapan saja.", tombol: "Lihat info & daftar" },
  berita: { eyebrow: "Berita Terbaru", judul: "Kabar dari sekolah", jumlah: "3" },
  galeri: { eyebrow: "Galeri", judul: "Momen di sekolah", jumlah: "6" },
  testimoni: { eyebrow: "Testimoni", judul: "Kata mereka" },
  kontak: { eyebrow: "Kontak", judul: "Kunjungi & hubungi kami" },
};

export function snapBawaan(): LandingSnap {
  return {
    versi: 1,
    identitas: { ...IDENTITAS_BAWAAN },
    header: { ...HEADER_BAWAAN },
    menu: MENU_BAWAAN.map((m) => ({ ...m })),
    profil: {},
    bagian: BAGIAN.map((b) => ({ kunci: b.kunci, tampil: true, konten: { ...(KONTEN_BAWAAN[b.kunci] ?? {}) }, item: [] })),
  };
}

/** Lengkapi data dari database dengan nilai bawaan (untuk bagian/kolom yang belum ada). */
export function gabungBawaan(isi: Partial<LandingSnap> | null | undefined): LandingSnap {
  const dasar = snapBawaan();
  if (!isi || isi.versi !== 1) return dasar;
  const bagianDb = new Map<string, BagianSnap>((isi.bagian ?? []).map((b) => [b.kunci, b]));
  // Urutan mengikuti isi terbit; bagian baru (yang belum ada di isi) ditaruh di belakang.
  const urut = [...(isi.bagian ?? []).map((b) => b.kunci), ...dasar.bagian.map((b) => b.kunci)].filter(
    (k, i, a) => a.indexOf(k) === i && BAGIAN.some((b) => b.kunci === k),
  );
  return {
    versi: 1,
    identitas: { ...IDENTITAS_BAWAAN, ...(isi.identitas ?? {}) },
    header: { ...HEADER_BAWAAN, ...(isi.header ?? {}) },
    menu: isi.menu?.length ? isi.menu : dasar.menu,
    profil: isi.profil ?? {},
    bagian: urut.map((k) => {
      const d = dasar.bagian.find((b) => b.kunci === k)!;
      const b = bagianDb.get(k);
      return b ? { ...b, konten: { ...d.konten, ...b.konten }, item: b.item ?? [] } : d;
    }),
  };
}

/** Urutkan kunci object supaya dua snapshot yang sama isinya bisa dibandingkan. */
export function kanonik(nilai: unknown): string {
  const urut = (v: unknown): unknown =>
    Array.isArray(v)
      ? v.map(urut)
      : v && typeof v === "object"
        ? Object.fromEntries(Object.entries(v as Record<string, unknown>).sort(([a], [b]) => a.localeCompare(b)).map(([k, x]) => [k, urut(x)]))
        : v;
  return JSON.stringify(urut(nilai));
}
