import "server-only";
import type { supabaseServer } from "@/lib/supabase/server";
import { BAGIAN } from "./bidang";
import type { BagianSnap, ItemSnap, LandingSnap, MenuItem, Teks } from "./tipe";

type Db = Awaited<ReturnType<typeof supabaseServer>>;

const KUNCI_PENGATURAN = ["sekolah.identitas", "landing.menu", "landing.profil"] as const;

export const keTeks = (v: unknown): Teks =>
  Object.fromEntries(Object.entries(v && typeof v === "object" && !Array.isArray(v) ? (v as object) : {}).filter(([, x]) => typeof x === "string")) as Teks;

/** Ganti "<nama>_berkas_id" dengan "<nama>_url" (alamat gambar publik). */
function selesaikan(t: Teks, url: Map<string, string>): Teks {
  const hasil: Teks = {};
  for (const [k, v] of Object.entries(t)) {
    if (k.endsWith("_berkas_id")) {
      const u = url.get(v);
      if (u) hasil[k.replace(/_berkas_id$/, "_url")] = u;
    } else if (v !== "") {
      hasil[k] = v;
    }
  }
  return hasil;
}

/**
 * Membaca seluruh DRAF landing dari database lalu merangkainya menjadi satu snapshot.
 * Dipakai untuk pratinjau, untuk menerbitkan, dan untuk mendeteksi perubahan yang belum terbit.
 * Harus dipanggil dengan klien milik pengguna yang punya izin landing.kelola.
 */
export async function bangunDraf(db: Db): Promise<LandingSnap> {
  const [sec, item, set, stat, orang] = await Promise.all([
    db.from("landing_section").select("kunci, tampil, urutan, konten").order("urutan"),
    db
      .from("landing_item")
      .select("id, section_kunci, urutan, data, gambar:berkas!gambar_berkas_id(url, lebar, tinggi)")
      .order("urutan")
      .order("dibuat_pada"),
    db.from("pengaturan").select("kunci, nilai").in("kunci", [...KUNCI_PENGATURAN]),
    db.rpc("statistik_sekolah"),
    db.rpc("guru_untuk_web"),
  ]);
  if (sec.error) throw sec.error;
  if (item.error) throw item.error;
  if (set.error) throw set.error;

  // Angka & daftar guru bersifat otomatis; bila gagal dibaca, bagian terkait cukup tampil kosong.
  const angkaSekolah = (stat.data ?? {}) as Record<string, number>;
  type GuruWeb = { id: string; nama: string; jabatan: string | null; mapel_diampu: string | null; jenis: string; foto_url: string | null };
  const daftarGuru = (orang.data ?? []) as GuruWeb[];

  const pengaturan = new Map((set.data ?? []).map((r) => [r.kunci, r.nilai as unknown]));
  const identitasMentah = keTeks(pengaturan.get("sekolah.identitas"));
  const profilMentah = keTeks(pengaturan.get("landing.profil"));
  const menuMentah = (pengaturan.get("landing.menu") ?? {}) as { item?: unknown };
  const headerMentah = keTeks(pengaturan.get("landing.menu"));

  // Kumpulkan semua ID gambar yang dirujuk bidang teks, lalu cari alamatnya sekaligus.
  const idGambar = new Set<string>();
  const kumpulkan = (t: Teks) => Object.entries(t).forEach(([k, v]) => k.endsWith("_berkas_id") && v && idGambar.add(v));
  kumpulkan(identitasMentah);
  kumpulkan(profilMentah);
  (sec.data ?? []).forEach((s) => kumpulkan(keTeks(s.konten)));
  const url = new Map<string, string>();
  if (idGambar.size) {
    const { data, error } = await db.from("berkas").select("id, url").in("id", [...idGambar]);
    if (error) throw error;
    (data ?? []).forEach((b) => b.url && url.set(b.id, b.url));
  }

  const itemPerBagian = new Map<string, ItemSnap[]>();
  for (const i of item.data ?? []) {
    const g = i.gambar as unknown as { url: string | null; lebar: number | null; tinggi: number | null } | null;
    const snap: ItemSnap = {
      id: i.id,
      data: keTeks(i.data),
      gambar: g?.url ? { url: g.url, lebar: g.lebar, tinggi: g.tinggi } : null,
    };
    itemPerBagian.set(i.section_kunci, [...(itemPerBagian.get(i.section_kunci) ?? []), snap]);
  }

  const LABEL_ANGKA: Record<string, string> = {
    siswa_aktif: "Siswa aktif", siswa_laki: "Siswa laki-laki", siswa_perempuan: "Siswa perempuan",
    guru: "Guru", tendik: "Tenaga kependidikan", rombel: "Rombongan belajar", mapel: "Mata pelajaran",
  };
  const itemStatistik = (daftar: ItemSnap[]): ItemSnap[] =>
    daftar.flatMap((i) => {
      const sumber = i.data.sumber ?? "manual";
      if (sumber === "manual") return i.data.angka ? [i] : [];
      const nilai = angkaSekolah[sumber];
      if (typeof nilai !== "number") return [];
      return [{ ...i, data: { ...i.data, angka: nilai.toLocaleString("id-ID"), label: i.data.label || LABEL_ANGKA[sumber] || "" } }];
    });
  const itemGuru = (): ItemSnap[] =>
    daftarGuru.map((g) => ({
      id: g.id,
      data: { nama: g.nama, jabatan: g.jabatan ?? "", mapel: g.mapel_diampu ?? "", jenis: g.jenis },
      gambar: g.foto_url ? { url: g.foto_url, lebar: null, tinggi: null } : null,
    }));

  const bagian: BagianSnap[] = (sec.data ?? [])
    .filter((s) => BAGIAN.some((b) => b.kunci === s.kunci))
    .map((s) => ({
      kunci: s.kunci,
      tampil: s.tampil,
      konten: selesaikan(keTeks(s.konten), url),
      item: s.kunci === "statistik" ? itemStatistik(itemPerBagian.get(s.kunci) ?? []) : s.kunci === "guru" ? itemGuru() : (itemPerBagian.get(s.kunci) ?? []),
    }));

  const menu: MenuItem[] = (Array.isArray(menuMentah.item) ? menuMentah.item : [])
    .map((m) => keTeks(m))
    .filter((m) => m.label && m.href)
    .map((m) => ({ label: m.label, href: m.href }));

  const { item: _abaikan, ...sisaHeader } = headerMentah as Teks & { item?: string };
  void _abaikan;

  return {
    versi: 1,
    identitas: selesaikan(identitasMentah, url),
    header: sisaHeader,
    menu,
    profil: selesaikan(profilMentah, url),
    bagian,
  };
}

/** Peta ID berkas → alamat gambar publik (untuk menampilkan gambar yang tersimpan di formulir). */
export async function petaUrl(db: Db, ids: (string | undefined | null)[]) {
  const daftar = [...new Set(ids.filter((x): x is string => Boolean(x)))];
  const peta = new Map<string, string>();
  if (!daftar.length) return peta;
  const { data } = await db.from("berkas").select("id, url").in("id", daftar);
  (data ?? []).forEach((b) => b.url && peta.set(b.id, b.url));
  return peta;
}
