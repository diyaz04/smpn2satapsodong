"use server";

import { randomBytes } from "node:crypto";
import { redirect } from "next/navigation";
import { refresh, updateTag } from "next/cache";
import { z } from "zod";
import { izinAksi } from "@/lib/auth";
import { berhasil, gagal, pesanError, type HasilAksi } from "@/lib/aksi";
import { hapusBerkas } from "@/lib/berkas/actions";
import { catatLog } from "@/lib/log";
import { supabaseServer } from "@/lib/supabase/server";
import { slugify, youtubeId } from "@/lib/teks";

const IZIN = "galeri.kelola";
type Db = Awaited<ReturnType<typeof supabaseServer>>;

async function dengan(kerja: (db: Db) => Promise<HasilAksi>): Promise<HasilAksi> {
  try {
    await izinAksi(IZIN);
    const hasil = await kerja(await supabaseServer());
    if (hasil?.ok) {
      updateTag("galeri");
      refresh();
    }
    return hasil;
  } catch (e) {
    return gagal(pesanError(e));
  }
}

const skemaAlbum = z.object({
  judul: z.string().trim().min(3, "Judul album minimal 3 huruf").max(120, "Judul maksimal 120 karakter"),
  deskripsi: z.string().trim().max(600, "Deskripsi maksimal 600 karakter").default(""),
  tanggal: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Tanggal tidak valid"),
  tampil: z.string().optional().transform((v) => v === "on"),
});

export async function buatAlbum(_: HasilAksi, fd: FormData): Promise<HasilAksi> {
  let id: string | null = null;
  try {
    await izinAksi(IZIN);
    const cek = skemaAlbum.safeParse({ tampil: "on", ...Object.fromEntries(fd) });
    if (!cek.success) return gagal(cek.error.issues[0].message);
    const db = await supabaseServer();
    const dasar = slugify(cek.data.judul, 80);
    for (let coba = 0; coba < 3; coba++) {
      const slug = coba === 0 ? dasar : `${dasar}-${randomBytes(2).toString("hex")}`;
      const { data, error } = await db
        .from("galeri_album")
        .insert({ ...cek.data, deskripsi: cek.data.deskripsi || null, slug })
        .select("id")
        .single();
      if (!error) {
        id = data.id;
        break;
      }
      if (error.code !== "23505") return gagal(pesanError(error));
    }
    if (!id) return gagal("Gagal membuat alamat album. Coba ubah judulnya sedikit.");
    await catatLog("buat_album", "galeri_album", id);
    updateTag("galeri");
  } catch (e) {
    return gagal(pesanError(e));
  }
  redirect(`/dashboard/galeri/${id}`);
}

export async function ubahAlbum(id: string, _: HasilAksi, fd: FormData): Promise<HasilAksi> {
  return dengan(async (db) => {
    const cek = skemaAlbum.safeParse(Object.fromEntries(fd));
    if (!cek.success) return gagal(cek.error.issues[0].message);
    const { error } = await db.from("galeri_album").update({ ...cek.data, deskripsi: cek.data.deskripsi || null }).eq("id", id);
    if (error) return gagal(pesanError(error));
    await catatLog("ubah_album", "galeri_album", id);
    return berhasil("Album diperbarui.");
  });
}

export async function hapusAlbum(id: string): Promise<HasilAksi> {
  try {
    await izinAksi(IZIN);
    const db = await supabaseServer();
    const { data: item } = await db.from("galeri_item").select("berkas_id").eq("album_id", id);
    const { error } = await db.from("galeri_album").delete().eq("id", id);
    if (error) return gagal(pesanError(error));
    for (const i of item ?? []) if (i.berkas_id) await hapusBerkas(i.berkas_id).catch(() => {});
    await catatLog("hapus_album", "galeri_album", id);
    updateTag("galeri");
  } catch (e) {
    return gagal(pesanError(e));
  }
  redirect("/dashboard/galeri");
}

/** Dipanggil browser setelah satu foto selesai diunggah ke Cloudinary. */
export async function tambahFoto(albumId: string, berkasId: string): Promise<HasilAksi> {
  return dengan(async (db) => {
    const { data: b } = await db.from("berkas").select("url, lebar, tinggi, tipe_akses, resource_type").eq("id", berkasId).maybeSingle();
    if (!b?.url || b.tipe_akses !== "upload" || b.resource_type !== "image") return gagal("Foto tidak valid.");
    const { data: album } = await db.from("galeri_album").select("sampul_url").eq("id", albumId).maybeSingle();
    if (!album) return gagal("Album tidak ditemukan.");
    const { error } = await db
      .from("galeri_item")
      .insert({ album_id: albumId, tipe: "foto", berkas_id: berkasId, url: b.url, lebar: b.lebar, tinggi: b.tinggi });
    if (error) return gagal(pesanError(error));
    if (!album.sampul_url) await db.from("galeri_album").update({ sampul_url: b.url }).eq("id", albumId);
    return berhasil("Foto ditambahkan.");
  });
}

export async function tambahVideo(albumId: string, _: HasilAksi, fd: FormData): Promise<HasilAksi> {
  return dengan(async (db) => {
    const id = youtubeId(String(fd.get("url") ?? ""));
    if (!id) return gagal("Tautan YouTube tidak dikenali. Salin alamat dari bilah alamat atau tombol Bagikan.");
    const keterangan = String(fd.get("keterangan") ?? "").trim().slice(0, 200) || null;
    const { error } = await db.from("galeri_item").insert({ album_id: albumId, tipe: "video", youtube_id: id, keterangan });
    if (error) return gagal(pesanError(error));
    return berhasil("Video ditambahkan.");
  });
}

export async function ubahKeterangan(itemId: string, _: HasilAksi, fd: FormData): Promise<HasilAksi> {
  return dengan(async (db) => {
    const keterangan = String(fd.get("keterangan") ?? "").trim().slice(0, 200) || null;
    const { error } = await db.from("galeri_item").update({ keterangan }).eq("id", itemId);
    return error ? gagal(pesanError(error)) : berhasil("Keterangan disimpan.");
  });
}

export async function hapusItem(itemId: string): Promise<HasilAksi> {
  return dengan(async (db) => {
    const { data: it } = await db.from("galeri_item").select("berkas_id, url, album_id").eq("id", itemId).maybeSingle();
    if (!it) return gagal("Item tidak ditemukan.");
    const { error } = await db.from("galeri_item").delete().eq("id", itemId);
    if (error) return gagal(pesanError(error));
    if (it.berkas_id) await hapusBerkas(it.berkas_id).catch(() => {});
    // Sampul yang fotonya dihapus diganti foto pertama yang tersisa.
    const { data: album } = await db.from("galeri_album").select("sampul_url").eq("id", it.album_id).maybeSingle();
    if (album?.sampul_url && album.sampul_url === it.url) {
      const { data: sisa } = await db.from("galeri_item").select("url").eq("album_id", it.album_id).eq("tipe", "foto").order("urutan").order("dibuat_pada").limit(1);
      await db.from("galeri_album").update({ sampul_url: sisa?.[0]?.url ?? null }).eq("id", it.album_id);
    }
    return berhasil("Dihapus.");
  });
}

export async function jadikanSampul(itemId: string): Promise<HasilAksi> {
  return dengan(async (db) => {
    const { data: it } = await db.from("galeri_item").select("url, album_id, tipe").eq("id", itemId).maybeSingle();
    if (!it?.url || it.tipe !== "foto") return gagal("Hanya foto yang bisa jadi sampul.");
    const { error } = await db.from("galeri_album").update({ sampul_url: it.url }).eq("id", it.album_id);
    return error ? gagal(pesanError(error)) : berhasil("Sampul album diganti.");
  });
}
