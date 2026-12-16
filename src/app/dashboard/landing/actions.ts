"use server";

import { refresh, updateTag } from "next/cache";
import { z } from "zod";
import { izinAksi } from "@/lib/auth";
import { berhasil, gagal, pesanError, type HasilAksi } from "@/lib/aksi";
import { hapusBerkas } from "@/lib/berkas/actions";
import { bangunDraf, keTeks } from "@/lib/landing/bangun";
import { BAGIAN, bagianDef, HEADER_BIDANG, IDENTITAS_BIDANG, PROFIL_BIDANG, type Bidang } from "@/lib/landing/bidang";
import { kunciBidang, skemaDari } from "@/lib/landing/validasi";
import { catatLog } from "@/lib/log";
import { supabaseServer } from "@/lib/supabase/server";
import { POLA_TAUTAN } from "@/lib/teks";

type Db = Awaited<ReturnType<typeof supabaseServer>>;
const IZIN = "landing.kelola";
const POLA_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Pastikan ID gambar benar-benar berkas gambar publik (bukan dokumen privat). */
async function cekGambar(db: Db, id: string | null | undefined) {
  if (!id) return;
  const { data } = await db.from("berkas").select("tipe_akses, resource_type").eq("id", id).maybeSingle();
  if (!data || data.tipe_akses !== "upload" || data.resource_type !== "image") throw new Error("Gambar tidak valid. Unggah ulang gambarnya.");
}

/** Hapus berkas lama yang sudah diganti / dibuang supaya tidak menumpuk di Cloudinary. */
async function bersihkanGambar(lama: Iterable<string | undefined | null>, baru: Set<string>) {
  for (const id of lama) {
    if (id && !baru.has(id)) await hapusBerkas(id).catch(() => {});
  }
}

const kunciGambar = (bidang: Bidang[]) => bidang.filter((b) => b.tipe === "gambar").map(kunciBidang);

async function dengan(kerja: (db: Db, saya: Awaited<ReturnType<typeof izinAksi>>) => Promise<HasilAksi>): Promise<HasilAksi> {
  try {
    const saya = await izinAksi(IZIN);
    const hasil = await kerja(await supabaseServer(), saya);
    if (hasil?.ok) refresh();
    return hasil;
  } catch (e) {
    return gagal(pesanError(e));
  }
}

// ---------------- Isi bagian (konten tunggal) ----------------
export async function simpanKonten(kunci: string, _: HasilAksi, fd: FormData): Promise<HasilAksi> {
  return dengan(async (db) => {
    const def = bagianDef(kunci);
    if (!def) return gagal("Bagian tidak ditemukan.");
    const cek = skemaDari(def.bidang).safeParse(Object.fromEntries(fd));
    if (!cek.success) return gagal(cek.error.issues[0].message);
    for (const k of kunciGambar(def.bidang)) await cekGambar(db, cek.data[k]);

    const { data: lama } = await db.from("landing_section").select("konten").eq("kunci", kunci).single();
    const { error } = await db.from("landing_section").update({ konten: cek.data }).eq("kunci", kunci);
    if (error) return gagal(pesanError(error));
    const kontenLama = keTeks(lama?.konten);
    await bersihkanGambar(kunciGambar(def.bidang).map((k) => kontenLama[k]), new Set(kunciGambar(def.bidang).map((k) => cek.data[k])));
    await catatLog("ubah_bagian_landing", "landing_section", kunci);
    return berhasil("Tersimpan sebagai draf. Klik Terbitkan agar tampil di website.");
  });
}

export async function ubahTampil(kunci: string, tampil: boolean): Promise<HasilAksi> {
  return dengan(async (db) => {
    const { error } = await db.from("landing_section").update({ tampil }).eq("kunci", kunci);
    if (error) return gagal(pesanError(error));
    return berhasil(tampil ? "Bagian ditampilkan." : "Bagian disembunyikan.");
  });
}

export async function urutkanBagian(urutan: string[]): Promise<HasilAksi> {
  return dengan(async (db) => {
    const sah = BAGIAN.map((b) => b.kunci);
    if (urutan.length !== sah.length || !sah.every((k) => urutan.includes(k))) return gagal("Urutan tidak valid.");
    const hasil = await Promise.all(urutan.map((k, i) => db.from("landing_section").update({ urutan: (i + 1) * 10 }).eq("kunci", k)));
    const galat = hasil.find((h) => h.error);
    if (galat?.error) return gagal(pesanError(galat.error));
    return berhasil("Urutan disimpan.");
  });
}

// ---------------- Item dalam bagian ----------------
function bacaItem(kunci: string, fd: FormData) {
  const def = bagianDef(kunci)?.item;
  if (!def) throw new Error("Bagian ini tidak punya daftar item.");
  const cek = skemaDari(def.bidang).safeParse(Object.fromEntries(fd));
  if (!cek.success) throw new Error(cek.error.issues[0].message);
  const gambarId = def.gambar ? String(fd.get("gambar_berkas_id") ?? "") : "";
  if (gambarId && !POLA_UUID.test(gambarId)) throw new Error("Gambar tidak valid.");
  return { def, data: cek.data as Record<string, string>, gambarId: gambarId || null };
}

export async function tambahItem(kunci: string, _: HasilAksi, fd: FormData): Promise<HasilAksi> {
  return dengan(async (db) => {
    const { def, data, gambarId } = bacaItem(kunci, fd);
    await cekGambar(db, gambarId);
    const { data: ada } = await db.from("landing_item").select("urutan").eq("section_kunci", kunci).order("urutan", { ascending: false });
    if ((ada?.length ?? 0) >= def.maks) return gagal(`Maksimal ${def.maks} ${def.label.toLowerCase()}.`);
    const { error } = await db
      .from("landing_item")
      .insert({ section_kunci: kunci, data, gambar_berkas_id: gambarId, urutan: (ada?.[0]?.urutan ?? 0) + 10 });
    if (error) return gagal(pesanError(error));
    await catatLog("tambah_item_landing", "landing_item", kunci);
    return berhasil(`${def.label} ditambahkan (draf).`);
  });
}

export async function ubahItem(id: string, kunci: string, _: HasilAksi, fd: FormData): Promise<HasilAksi> {
  return dengan(async (db) => {
    const { def, data, gambarId } = bacaItem(kunci, fd);
    await cekGambar(db, gambarId);
    const { data: lama } = await db.from("landing_item").select("gambar_berkas_id").eq("id", id).eq("section_kunci", kunci).maybeSingle();
    if (!lama) return gagal("Data tidak ditemukan.");
    const { error } = await db.from("landing_item").update({ data, gambar_berkas_id: gambarId }).eq("id", id);
    if (error) return gagal(pesanError(error));
    await bersihkanGambar([lama.gambar_berkas_id], new Set(gambarId ? [gambarId] : []));
    return berhasil(`${def.label} diperbarui (draf).`);
  });
}

export async function hapusItem(id: string): Promise<HasilAksi> {
  return dengan(async (db) => {
    const { data: lama } = await db.from("landing_item").select("gambar_berkas_id").eq("id", id).maybeSingle();
    const { error } = await db.from("landing_item").delete().eq("id", id);
    if (error) return gagal(pesanError(error));
    await bersihkanGambar([lama?.gambar_berkas_id], new Set());
    return berhasil("Dihapus (draf).");
  });
}

export async function geserItem(id: string, arah: -1 | 1): Promise<HasilAksi> {
  return dengan(async (db) => {
    const { data: ini } = await db.from("landing_item").select("section_kunci").eq("id", id).maybeSingle();
    if (!ini) return gagal("Data tidak ditemukan.");
    const { data: saudara } = await db.from("landing_item").select("id").eq("section_kunci", ini.section_kunci).order("urutan").order("dibuat_pada");
    const ids = (saudara ?? []).map((s) => s.id);
    const i = ids.indexOf(id);
    const j = i + arah;
    if (i < 0 || j < 0 || j >= ids.length) return berhasil("Sudah di ujung.");
    [ids[i], ids[j]] = [ids[j], ids[i]];
    const hasil = await Promise.all(ids.map((x, n) => db.from("landing_item").update({ urutan: (n + 1) * 10 }).eq("id", x)));
    const galat = hasil.find((h) => h.error);
    if (galat?.error) return gagal(pesanError(galat.error));
    return berhasil("Urutan diubah.");
  });
}

// ---------------- Identitas, profil, menu ----------------
async function simpanPengaturan(kunci: string, bidang: Bidang[], fd: FormData, ekstra: Record<string, unknown> = {}): Promise<HasilAksi> {
  return dengan(async (db, saya) => {
    const cek = skemaDari(bidang).safeParse(Object.fromEntries(fd));
    if (!cek.success) return gagal(cek.error.issues[0].message);
    for (const k of kunciGambar(bidang)) await cekGambar(db, cek.data[k]);
    const { data: lama } = await db.from("pengaturan").select("nilai").eq("kunci", kunci).maybeSingle();
    const nilaiLama = keTeks(lama?.nilai);
    const { error } = await db
      .from("pengaturan")
      .upsert({ kunci, nilai: { ...cek.data, ...ekstra }, diubah_oleh: saya.id }, { onConflict: "kunci" });
    if (error) return gagal(pesanError(error));
    await bersihkanGambar(kunciGambar(bidang).map((k) => nilaiLama[k]), new Set(kunciGambar(bidang).map((k) => cek.data[k])));
    await catatLog("ubah_pengaturan_landing", "pengaturan", kunci);
    return berhasil("Tersimpan sebagai draf. Klik Terbitkan agar tampil di website.");
  });
}

export async function simpanIdentitas(_: HasilAksi, fd: FormData): Promise<HasilAksi> {
  return simpanPengaturan("sekolah.identitas", IDENTITAS_BIDANG.flatMap((g) => g.bidang), fd);
}

export async function simpanProfil(_: HasilAksi, fd: FormData): Promise<HasilAksi> {
  return simpanPengaturan("landing.profil", PROFIL_BIDANG, fd);
}

const skemaMenu = z
  .array(
    z.object({
      label: z.string().trim().min(1, "Nama menu tidak boleh kosong").max(30, "Nama menu maksimal 30 karakter"),
      href: z.string().trim().refine((v) => POLA_TAUTAN.test(v), "Tujuan menu harus diawali / atau https://"),
    }),
  )
  .min(1, "Minimal 1 menu")
  .max(8, "Maksimal 8 menu");

export async function simpanMenu(_: HasilAksi, fd: FormData): Promise<HasilAksi> {
  let item: unknown;
  try {
    item = JSON.parse(String(fd.get("menu") ?? "[]"));
  } catch {
    return gagal("Data menu rusak. Muat ulang halaman.");
  }
  const cek = skemaMenu.safeParse(item);
  if (!cek.success) return gagal(cek.error.issues[0].message);
  return simpanPengaturan("landing.menu", HEADER_BIDANG, fd, { item: cek.data });
}

// ---------------- Terbitkan ----------------
export async function terbitkan(): Promise<HasilAksi> {
  return dengan(async (db, saya) => {
    const snap = await bangunDraf(db);
    if (!snap.identitas.nama) return gagal("Isi nama sekolah di Identitas Sekolah dulu.");
    const { error } = await db
      .from("landing_terbit")
      .upsert({ id: 1, isi: snap, diterbitkan_pada: new Date().toISOString(), diterbitkan_oleh: saya.id }, { onConflict: "id" });
    if (error) return gagal(pesanError(error));
    updateTag("landing");
    await catatLog("terbitkan_landing", "landing_terbit", "1");
    return berhasil("Berhasil diterbitkan. Website sudah memakai isi terbaru.");
  });
}
