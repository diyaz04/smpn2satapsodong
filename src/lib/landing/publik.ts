import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { supabaseSiap } from "@/lib/env";
import { supabasePublik } from "@/lib/supabase/publik";
import { gabungBawaan, snapBawaan } from "./bawaan";
import type { LandingSnap } from "./tipe";

// Semua pembacaan data untuk pengunjung ada di sini. Hasilnya di-cache di server dan
// dibersihkan otomatis (lewat cacheTag) ketika operator menerbitkan / menyimpan.

export type BeritaRingkas = {
  id: string;
  judul: string;
  slug: string;
  ringkasan: string | null;
  kategori: string;
  gambar_url: string | null;
  tanggal_terbit: string;
  penulis_nama: string | null;
  dibaca: number;
};
export type BeritaLengkap = BeritaRingkas & { isi: string };

const KOLOM_RINGKAS = "id, judul, slug, ringkasan, kategori, gambar_url, tanggal_terbit, penulis_nama, dibaca";

export async function ambilLanding(): Promise<LandingSnap> {
  "use cache";
  cacheTag("landing");
  cacheLife("hours");
  if (!supabaseSiap) return snapBawaan();
  try {
    const { data, error } = await supabasePublik().from("landing_terbit").select("isi").eq("id", 1).maybeSingle();
    if (error) throw error;
    return gabungBawaan(data?.isi as Partial<LandingSnap> | undefined);
  } catch (e) {
    console.error("ambilLanding gagal:", e);
    cacheLife("minutes");
    return snapBawaan();
  }
}

export async function beritaTerbaru(jumlah: number): Promise<BeritaRingkas[]> {
  "use cache";
  cacheTag("berita");
  cacheLife("minutes");
  if (!supabaseSiap) return [];
  const { data, error } = await supabasePublik()
    .from("berita")
    .select(KOLOM_RINGKAS)
    .order("tanggal_terbit", { ascending: false })
    .limit(Math.min(Math.max(jumlah, 1), 12));
  if (error) {
    console.error("beritaTerbaru gagal:", error.message);
    return [];
  }
  return (data ?? []) as BeritaRingkas[];
}

export const BERITA_PER_HALAMAN = 9;

export async function cariBerita(opsi: { halaman: number; kategori?: string; q?: string }) {
  "use cache";
  cacheTag("berita");
  cacheLife("minutes");
  const kosong = { item: [] as BeritaRingkas[], total: 0 };
  if (!supabaseSiap) return kosong;
  const dari = (Math.max(opsi.halaman, 1) - 1) * BERITA_PER_HALAMAN;
  let q = supabasePublik()
    .from("berita")
    .select(KOLOM_RINGKAS, { count: "exact" })
    .order("tanggal_terbit", { ascending: false })
    .range(dari, dari + BERITA_PER_HALAMAN - 1);
  if (opsi.kategori) q = q.eq("kategori", opsi.kategori);
  const kata = (opsi.q ?? "").replace(/[%_\\,()*"'.:]/g, " ").replace(/\s+/g, " ").trim().slice(0, 60);
  if (kata) q = q.or(`judul.ilike.%${kata}%,ringkasan.ilike.%${kata}%`);
  const { data, count, error } = await q;
  if (error) {
    console.error("cariBerita gagal:", error.message);
    return kosong;
  }
  return { item: (data ?? []) as BeritaRingkas[], total: count ?? 0 };
}

export async function kategoriBerita(): Promise<string[]> {
  "use cache";
  cacheTag("berita");
  cacheLife("minutes");
  if (!supabaseSiap) return [];
  const { data } = await supabasePublik().from("berita").select("kategori").order("tanggal_terbit", { ascending: false }).limit(300);
  return [...new Set((data ?? []).map((r) => r.kategori))].sort();
}

export async function ambilBerita(slug: string): Promise<BeritaLengkap | null> {
  "use cache";
  cacheTag("berita");
  cacheLife("minutes");
  if (!supabaseSiap || !/^[a-z0-9-]{1,120}$/.test(slug)) return null;
  const { data } = await supabasePublik().from("berita").select(`${KOLOM_RINGKAS}, isi`).eq("slug", slug).maybeSingle();
  return (data as BeritaLengkap | null) ?? null;
}

export async function beritaLain(slug: string, kategori: string): Promise<BeritaRingkas[]> {
  "use cache";
  cacheTag("berita");
  cacheLife("minutes");
  if (!supabaseSiap) return [];
  const { data } = await supabasePublik()
    .from("berita")
    .select(KOLOM_RINGKAS)
    .neq("slug", slug)
    .order("tanggal_terbit", { ascending: false })
    .limit(12);
  const semua = (data ?? []) as BeritaRingkas[];
  return [...semua.filter((b) => b.kategori === kategori), ...semua.filter((b) => b.kategori !== kategori)].slice(0, 3);
}

// ---------------- Galeri ----------------
export type AlbumRingkas = { id: string; judul: string; slug: string; deskripsi: string | null; sampul_url: string | null; tanggal: string; jumlah: number };
export type ItemGaleri = {
  id: string;
  tipe: "foto" | "video";
  url: string | null;
  lebar: number | null;
  tinggi: number | null;
  youtube_id: string | null;
  keterangan: string | null;
  album_judul?: string;
  album_slug?: string;
};

export async function daftarAlbum(): Promise<AlbumRingkas[]> {
  "use cache";
  cacheTag("galeri");
  cacheLife("minutes");
  if (!supabaseSiap) return [];
  const { data, error } = await supabasePublik()
    .from("galeri_album")
    .select("id, judul, slug, deskripsi, sampul_url, tanggal, galeri_item(count)")
    .order("tanggal", { ascending: false });
  if (error) {
    console.error("daftarAlbum gagal:", error.message);
    return [];
  }
  return (data ?? []).map((a) => ({
    id: a.id,
    judul: a.judul,
    slug: a.slug,
    deskripsi: a.deskripsi,
    sampul_url: a.sampul_url,
    tanggal: a.tanggal,
    jumlah: (a.galeri_item as unknown as { count: number }[])?.[0]?.count ?? 0,
  }));
}

export async function ambilAlbum(slug: string) {
  "use cache";
  cacheTag("galeri");
  cacheLife("minutes");
  if (!supabaseSiap || !/^[a-z0-9-]{1,120}$/.test(slug)) return null;
  const db = supabasePublik();
  const { data: album } = await db.from("galeri_album").select("id, judul, slug, deskripsi, sampul_url, tanggal").eq("slug", slug).maybeSingle();
  if (!album) return null;
  const { data: item } = await db
    .from("galeri_item")
    .select("id, tipe, url, lebar, tinggi, youtube_id, keterangan")
    .eq("album_id", album.id)
    .order("urutan")
    .order("dibuat_pada");
  return { album, item: (item ?? []) as ItemGaleri[] };
}

/** Foto terbaru lintas album (untuk beranda). */
export async function fotoTerbaru(jumlah: number): Promise<ItemGaleri[]> {
  "use cache";
  cacheTag("galeri");
  cacheLife("minutes");
  if (!supabaseSiap) return [];
  const { data } = await supabasePublik()
    .from("galeri_item")
    .select("id, tipe, url, lebar, tinggi, youtube_id, keterangan, album:galeri_album(judul, slug)")
    .eq("tipe", "foto")
    .order("dibuat_pada", { ascending: false })
    .limit(Math.min(Math.max(jumlah, 1), 12));
  return (data ?? []).map((r) => {
    const a = r.album as unknown as { judul: string; slug: string } | null;
    return { id: r.id, tipe: "foto", url: r.url, lebar: r.lebar, tinggi: r.tinggi, youtube_id: null, keterangan: r.keterangan, album_judul: a?.judul, album_slug: a?.slug };
  });
}
