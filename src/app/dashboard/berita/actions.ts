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
import { dariInputWaktu, potong, slugify, teksPolos } from "@/lib/teks";

const IZIN = "berita.kelola";
const POLA_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const skema = z.object({
  judul: z.string().trim().min(3, "Judul minimal 3 huruf").max(200, "Judul maksimal 200 karakter"),
  kategori: z.string().trim().min(2, "Kategori minimal 2 huruf").max(40, "Kategori maksimal 40 karakter"),
  ringkasan: z.string().trim().max(300, "Ringkasan maksimal 300 karakter").default(""),
  isi: z.string().max(60000, "Tulisan terlalu panjang").default(""),
  status: z.enum(["draft", "terbit"]),
  tanggal_terbit: z.string().default(""),
  gambar_berkas_id: z.string().default("").refine((v) => v === "" || POLA_UUID.test(v), "Gambar tidak valid"),
});

/** Alamat gambar yang disisipkan di dalam tulisan (![](url)) → ID berkasnya, untuk ikut dihapus. */
async function berkasDalamTulisan(db: Awaited<ReturnType<typeof supabaseServer>>, isi: string) {
  const url = [...isi.matchAll(/!\[[^\]]*\]\((https:\/\/res\.cloudinary\.com\/\S+?)\)/g)].map((m) => m[1]);
  if (!url.length) return [];
  const { data } = await db.from("berkas").select("id").in("url", url);
  return (data ?? []).map((b) => b.id);
}

export async function simpanBerita(id: string | null, _: HasilAksi, fd: FormData): Promise<HasilAksi> {
  let idBaru: string | null = null;
  try {
    const saya = await izinAksi(IZIN);
    const cek = skema.safeParse(Object.fromEntries(fd));
    if (!cek.success) return gagal(cek.error.issues[0].message);
    const d = cek.data;
    const db = await supabaseServer();

    let gambarUrl: string | null = null;
    if (d.gambar_berkas_id) {
      const { data: b } = await db.from("berkas").select("url, tipe_akses, resource_type").eq("id", d.gambar_berkas_id).maybeSingle();
      if (!b || b.tipe_akses !== "upload" || b.resource_type !== "image") return gagal("Gambar tidak valid. Unggah ulang gambarnya.");
      gambarUrl = b.url;
    }

    let tanggal: string | null = d.tanggal_terbit ? dariInputWaktu(d.tanggal_terbit) : null;
    if (d.tanggal_terbit && !tanggal) return gagal("Tanggal terbit tidak valid.");
    if (d.status === "terbit" && !tanggal) tanggal = new Date().toISOString();

    const baris = {
      judul: d.judul,
      kategori: d.kategori,
      ringkasan: d.ringkasan || potong(teksPolos(d.isi), 200) || null,
      isi: d.isi,
      status: d.status,
      tanggal_terbit: tanggal,
      gambar_berkas_id: d.gambar_berkas_id || null,
      gambar_url: gambarUrl,
    };

    if (id) {
      const { data: lama } = await db.from("berita").select("gambar_berkas_id").eq("id", id).maybeSingle();
      if (!lama) return gagal("Berita tidak ditemukan.");
      const { error } = await db.from("berita").update(baris).eq("id", id);
      if (error) return gagal(pesanError(error));
      if (lama.gambar_berkas_id && lama.gambar_berkas_id !== baris.gambar_berkas_id) await hapusBerkas(lama.gambar_berkas_id).catch(() => {});
      await catatLog("ubah_berita", "berita", id);
      updateTag("berita");
      refresh();
      return berhasil(
        d.status === "draft"
          ? "Tersimpan sebagai draf (belum tampil di website)."
          : tanggal && new Date(tanggal) > new Date()
            ? "Tersimpan. Berita akan terbit otomatis pada waktu yang dijadwalkan."
            : "Tersimpan dan sudah tayang di website.",
      );
    }

    // Berita baru: slug dari judul; bila kembar, tambahkan akhiran acak.
    const dasar = slugify(d.judul, 80);
    for (let coba = 0; coba < 3; coba++) {
      const slug = coba === 0 ? dasar : `${dasar}-${randomBytes(2).toString("hex")}`;
      const { data, error } = await db
        .from("berita")
        .insert({ ...baris, slug, penulis_nama: saya.nama })
        .select("id")
        .single();
      if (!error) {
        idBaru = data.id;
        break;
      }
      if (error.code !== "23505") return gagal(pesanError(error));
    }
    if (!idBaru) return gagal("Gagal membuat alamat berita. Coba ubah judulnya sedikit.");
    await catatLog("tulis_berita", "berita", idBaru);
    updateTag("berita");
  } catch (e) {
    return gagal(pesanError(e));
  }
  redirect(`/dashboard/berita/${idBaru}?baru=1`);
}

export async function hapusBerita(id: string): Promise<HasilAksi> {
  try {
    await izinAksi(IZIN);
    const db = await supabaseServer();
    const { data: b } = await db.from("berita").select("gambar_berkas_id, isi").eq("id", id).maybeSingle();
    if (!b) return gagal("Berita tidak ditemukan.");
    const { error } = await db.from("berita").delete().eq("id", id);
    if (error) return gagal(pesanError(error));
    for (const berkas of [b.gambar_berkas_id, ...(await berkasDalamTulisan(db, b.isi))]) {
      if (berkas) await hapusBerkas(berkas).catch(() => {});
    }
    await catatLog("hapus_berita", "berita", id);
    updateTag("berita");
  } catch (e) {
    return gagal(pesanError(e));
  }
  redirect("/dashboard/berita");
}
