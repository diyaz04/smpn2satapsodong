// Bentuk data landing. Semua nilai berupa teks sederhana supaya mudah disimpan sebagai JSON.

export type Teks = Record<string, string>;

export type ItemSnap = {
  id: string;
  data: Teks;
  gambar: { url: string; lebar: number | null; tinggi: number | null } | null;
};

export type BagianSnap = {
  kunci: string;
  tampil: boolean;
  konten: Teks;
  item: ItemSnap[];
};

export type MenuItem = { label: string; href: string };

/** Satu "foto" lengkap halaman beranda & halaman lain. Inilah yang disimpan di landing_terbit. */
export type LandingSnap = {
  versi: 1;
  identitas: Teks;
  header: Teks;
  menu: MenuItem[];
  profil: Teks;
  bagian: BagianSnap[];
};
