"use server";

import { izinAksi, punya } from "@/lib/auth";
import { aturan } from "@/lib/cloudinary/jenis";
import { cloudinarySiap, folderPenuh, hapusDariCloudinary, infoBerkas, tandaTanganUnggah } from "@/lib/cloudinary/server";
import { supabaseServer } from "@/lib/supabase/server";
import { catatLog } from "@/lib/log";

export type BerkasTersimpan = { id: string; url: string | null; nama: string | null; privat: boolean };

async function cekJenis(jenis: string) {
  const a = aturan(jenis);
  if (!a) throw new Error("Jenis unggahan tidak dikenal.");
  const p = await izinAksi("dashboard.lihat");
  if (a.izin && !punya(p, ...a.izin)) throw new Error("Anda tidak punya izin mengunggah berkas ini.");
  if (!cloudinarySiap()) throw new Error("Penyimpanan berkas (Cloudinary) belum diatur. Hubungi admin.");
  return a;
}

/** Langkah 1: browser meminta tanda tangan untuk mengunggah langsung ke Cloudinary. */
export async function mintaTandaTangan(jenis: string) {
  const a = await cekJenis(jenis);
  return tandaTanganUnggah(a);
}

/**
 * Langkah 2: setelah unggah berhasil, server memeriksa berkas di Cloudinary
 * (folder, ukuran, format) lalu mencatatnya di tabel berkas.
 */
export async function simpanBerkas(
  jenis: string,
  unggahan: { public_id: string; resource_type: string; type: string; original_filename?: string },
): Promise<BerkasTersimpan> {
  const a = await cekJenis(jenis);
  const folder = folderPenuh(a);
  if (!unggahan.public_id.startsWith(folder + "/")) throw new Error("Berkas tidak valid.");
  if (unggahan.type !== a.akses) throw new Error("Jenis akses berkas tidak sesuai.");

  const info = await infoBerkas(unggahan.public_id, unggahan.resource_type, a.akses);
  const terlaluBesar = info.bytes > a.maksMB * 1024 * 1024;
  const formatSalah = info.format ? !a.formats.includes(info.format.toLowerCase()) : info.resource_type !== "raw";
  if (terlaluBesar || formatSalah) {
    await hapusDariCloudinary(info.public_id, info.resource_type, a.akses);
    throw new Error(terlaluBesar ? `Ukuran berkas melebihi ${a.maksMB} MB.` : "Format berkas tidak diizinkan.");
  }

  const supabase = await supabaseServer();
  const { data, error } = await supabase
    .from("berkas")
    .insert({
      public_id: info.public_id,
      resource_type: info.resource_type,
      tipe_akses: a.akses,
      format: info.format ?? null,
      bytes: info.bytes,
      lebar: info.width ?? null,
      tinggi: info.height ?? null,
      nama_asli: unggahan.original_filename?.slice(0, 200) ?? null,
      folder,
      url: a.akses === "upload" ? info.secure_url : null,
    })
    .select("id, url, nama_asli")
    .single();
  if (error) {
    await hapusDariCloudinary(info.public_id, info.resource_type, a.akses);
    throw new Error("Gagal mencatat berkas.");
  }
  await catatLog("unggah_berkas", "berkas", data.id, { jenis });
  return { id: data.id, url: data.url, nama: data.nama_asli, privat: a.akses === "authenticated" };
}

/** Hapus berkas dari Cloudinary sekaligus dari database. Dipakai modul lain (server-side). */
export async function hapusBerkas(id: string) {
  await izinAksi("dashboard.lihat");
  const supabase = await supabaseServer();
  const { data: b } = await supabase.from("berkas").select("public_id, resource_type, tipe_akses").eq("id", id).maybeSingle();
  if (!b) return;
  const { error, count } = await supabase.from("berkas").delete({ count: "exact" }).eq("id", id);
  if (error || !count) throw new Error("Tidak bisa menghapus berkas ini.");
  await hapusDariCloudinary(b.public_id, b.resource_type, b.tipe_akses).catch(() => {});
}
