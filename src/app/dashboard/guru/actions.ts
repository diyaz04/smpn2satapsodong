"use server";

import { redirect } from "next/navigation";
import { refresh } from "next/cache";
import { z } from "zod";
import { izinAksi } from "@/lib/auth";
import { berhasil, gagal, pesanError, type HasilAksi } from "@/lib/aksi";
import { hapusBerkas } from "@/lib/berkas/actions";
import { bacaTabel } from "@/lib/impor/excel";
import { KOLOM_GURU, rapikanGuru, type GuruImpor } from "@/lib/impor/guru";
import type { BarisPratinjau, Pratinjau } from "@/lib/impor/tipe";
import { catatLog } from "@/lib/log";
import { supabaseServer } from "@/lib/supabase/server";

const IZIN = "guru.kelola";
const kosongJadiNull = (v: string) => (v.trim() === "" ? null : v.trim());
const teksOpsional = (maks: number) => z.string().trim().max(maks, `Maksimal ${maks} karakter`).default("").transform(kosongJadiNull);

const skema = z.object({
  nama: z.string().trim().min(2, "Nama minimal 2 huruf").max(120, "Nama maksimal 120 karakter"),
  nip: teksOpsional(30),
  nuptk: teksOpsional(30),
  jenis_kelamin: z.enum(["L", "P", ""]).default("").transform(kosongJadiNull),
  tempat_lahir: teksOpsional(80),
  tanggal_lahir: z.string().default("").refine((v) => v === "" || /^\d{4}-\d{2}-\d{2}$/.test(v), "Tanggal lahir tidak valid").transform(kosongJadiNull),
  jenis: z.enum(["guru", "tendik"]),
  jabatan: teksOpsional(80),
  status_pegawai: teksOpsional(40),
  mapel_diampu: teksOpsional(150),
  no_hp: teksOpsional(20),
  email: z.string().trim().max(120).default("").refine((v) => v === "" || /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v), "Format email tidak valid").transform(kosongJadiNull),
  foto_berkas_id: z.string().default("").refine((v) => v === "" || /^[0-9a-f-]{36}$/i.test(v), "Foto tidak valid").transform(kosongJadiNull),
  profil_id: z.string().default("").refine((v) => v === "" || /^[0-9a-f-]{36}$/i.test(v), "Akun tidak valid").transform(kosongJadiNull),
  urutan_web: z.coerce.number().int().min(0).max(9999).default(100),
  tampil_web: z.string().optional().transform((v) => v === "on"),
  aktif: z.string().optional().transform((v) => v === "on"),
});

export async function simpanGuru(id: string | null, _: HasilAksi, fd: FormData): Promise<HasilAksi> {
  let idBaru: string | null = null;
  try {
    await izinAksi(IZIN);
    const cek = skema.safeParse(Object.fromEntries(fd));
    if (!cek.success) return gagal(cek.error.issues[0].message);
    const db = await supabaseServer();
    const d = cek.data;

    if (d.foto_berkas_id) {
      const { data: b } = await db.from("berkas").select("tipe_akses, resource_type").eq("id", d.foto_berkas_id).maybeSingle();
      if (!b || b.tipe_akses !== "upload" || b.resource_type !== "image") return gagal("Foto tidak valid. Unggah ulang.");
    }

    if (id) {
      const { data: lama } = await db.from("guru").select("foto_berkas_id").eq("id", id).maybeSingle();
      if (!lama) return gagal("Data guru tidak ditemukan.");
      const { error } = await db.from("guru").update(d).eq("id", id);
      if (error) return gagal(pesanError(error));
      if (lama.foto_berkas_id && lama.foto_berkas_id !== d.foto_berkas_id) await hapusBerkas(lama.foto_berkas_id).catch(() => {});
      await catatLog("ubah_guru", "guru", id);
      refresh();
      return berhasil("Data guru disimpan.");
    }
    const { data, error } = await db.from("guru").insert(d).select("id").single();
    if (error) return gagal(pesanError(error));
    idBaru = data.id;
    await catatLog("tambah_guru", "guru", idBaru!);
  } catch (e) {
    return gagal(pesanError(e));
  }
  redirect(`/dashboard/guru/${idBaru}?baru=1`);
}

export async function hapusGuru(id: string): Promise<HasilAksi> {
  try {
    await izinAksi(IZIN);
    const db = await supabaseServer();
    const { data: g } = await db.from("guru").select("foto_berkas_id").eq("id", id).maybeSingle();
    const { error } = await db.from("guru").delete().eq("id", id);
    if (error) return gagal(pesanError(error));
    if (g?.foto_berkas_id) await hapusBerkas(g.foto_berkas_id).catch(() => {});
    await catatLog("hapus_guru", "guru", id);
  } catch (e) {
    return gagal(pesanError(e));
  }
  redirect("/dashboard/guru");
}

// ---------------- Impor Excel ----------------
const skemaImpor = z.array(
  z.object({
    nama: z.string().min(2).max(120), nip: z.string().max(30), nuptk: z.string().max(30),
    jenis_kelamin: z.enum(["L", "P", ""]), tempat_lahir: z.string().max(80), tanggal_lahir: z.string().regex(/^(\d{4}-\d{2}-\d{2})?$/),
    jenis: z.enum(["guru", "tendik"]), jabatan: z.string().max(80), status_pegawai: z.string().max(40),
    mapel_diampu: z.string().max(150), no_hp: z.string().max(20), email: z.string().max(120),
  }),
).max(3000);

type Db = Awaited<ReturnType<typeof supabaseServer>>;

/** Cari guru yang sudah ada: NIP → NUPTK → nama persis (hanya bila tidak punya NIP/NUPTK). */
async function petaGuru(db: Db) {
  const { data } = await db.from("guru").select("id, nama, nip, nuptk");
  const nip = new Map<string, string>(), nuptk = new Map<string, string>(), nama = new Map<string, string>();
  for (const g of data ?? []) {
    if (g.nip) nip.set(g.nip, g.id);
    if (g.nuptk) nuptk.set(g.nuptk, g.id);
    nama.set(g.nama.toLowerCase(), g.id);
  }
  const cari = (r: { nip: string; nuptk: string; nama: string }) =>
    (r.nip && nip.get(r.nip)) || (r.nuptk && nuptk.get(r.nuptk)) || (!r.nip && !r.nuptk ? nama.get(r.nama.toLowerCase()) : undefined) || null;
  return cari;
}

export async function pratinjauImporGuru(fd: FormData): Promise<Pratinjau> {
  try {
    await izinAksi(IZIN);
    const berkas = fd.get("file");
    if (!(berkas instanceof File) || !berkas.size) return { ok: false, pesan: "Pilih file Excel dulu." };
    const tabel = await bacaTabel(berkas, KOLOM_GURU);
    if (tabel.hilang.length) return { ok: false, pesan: `Kolom wajib tidak ditemukan: ${tabel.hilang.join(", ")}. Gunakan template dari tombol “Unduh template”.` };
    if (!tabel.baris.length) return { ok: false, pesan: "Tidak ada baris data di file ini." };

    const cari = await petaGuru(await supabaseServer());
    const lihat = new Set<string>();
    const baris: BarisPratinjau[] = [];
    const bersih: GuruImpor[] = [];
    let baru = 0, perbarui = 0, galat = 0, peringatan = 0;

    for (const b of tabel.baris) {
      const r = rapikanGuru(b.nilai);
      const kunci = r.data?.nip || r.data?.nuptk || "";
      if (!r.data) {
        galat++;
        baris.push({ nomor: b.nomor, status: "galat", nama: b.nilai.nama, kunci, pesan: r.galat });
        continue;
      }
      const pesan = [...r.peringatan];
      const kunciUnik = (r.data.nip || r.data.nuptk || r.data.nama).toLowerCase();
      if (lihat.has(kunciUnik)) {
        galat++;
        baris.push({ nomor: b.nomor, status: "galat", nama: r.data.nama, kunci, pesan: ["Ganda di dalam file"] });
        continue;
      }
      lihat.add(kunciUnik);
      const ada = cari(r.data);
      if (pesan.length) peringatan++;
      if (ada) perbarui++; else baru++;
      bersih.push(r.data);
      baris.push({ nomor: b.nomor, status: ada ? "perbarui" : "baru", nama: r.data.nama, kunci, pesan });
    }
    const catatan: string[] = [];
    if (tabel.dikenali.length < 4) catatan.push("Hanya sedikit kolom yang dikenali. Pastikan judul kolom sesuai template.");
    catatan.push("Data yang sudah ada hanya diperbarui pada kolom yang terisi di file; kolom kosong tidak menghapus data lama.");
    return { ok: true, ringkas: { baru, perbarui, galat, peringatan }, baris, muatan: JSON.stringify(bersih), catatan };
  } catch (e) {
    return { ok: false, pesan: pesanError(e) };
  }
}

export async function imporGuru(muatan: string): Promise<HasilAksi> {
  try {
    await izinAksi(IZIN);
    let mentah: unknown;
    try { mentah = JSON.parse(muatan); } catch { return gagal("Data impor rusak. Ulangi dari awal."); }
    const cek = skemaImpor.safeParse(mentah);
    if (!cek.success) return gagal("Data impor tidak valid. Ulangi dari awal.");
    const db = await supabaseServer();
    const cari = await petaGuru(db);

    const tambah: Record<string, unknown>[] = [];
    const ubah: { id: string; isi: Record<string, unknown> }[] = [];
    for (const r of cek.data) {
      const isi: Record<string, unknown> = { nama: r.nama, jenis: r.jenis };
      for (const k of ["nip", "nuptk", "jenis_kelamin", "tempat_lahir", "tanggal_lahir", "jabatan", "status_pegawai", "mapel_diampu", "no_hp", "email"] as const) {
        if (r[k]) isi[k] = r[k];
      }
      const id = cari(r);
      if (id) ubah.push({ id, isi }); else tambah.push(isi);
    }
    if (tambah.length) {
      const { error } = await db.from("guru").insert(tambah);
      if (error) return gagal(`Gagal menambah: ${pesanError(error)}`);
    }
    for (let i = 0; i < ubah.length; i += 25) {
      const hasil = await Promise.all(ubah.slice(i, i + 25).map((u) => db.from("guru").update(u.isi).eq("id", u.id)));
      const e = hasil.find((h) => h.error)?.error;
      if (e) return gagal(`Sebagian gagal diperbarui: ${pesanError(e)}`);
    }
    await catatLog("impor_guru", "guru", undefined, { baru: tambah.length, diperbarui: ubah.length });
    refresh();
    return berhasil(`Selesai: ${tambah.length} guru/staf baru, ${ubah.length} diperbarui.`);
  } catch (e) {
    return gagal(pesanError(e));
  }
}
