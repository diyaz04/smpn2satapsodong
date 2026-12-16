"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { izinAksi } from "@/lib/auth";
import { berhasil, gagal, pesanError, type HasilAksi } from "@/lib/aksi";
import { supabaseServer } from "@/lib/supabase/server";
import { catatLog } from "@/lib/log";

type Hasil = Promise<HasilAksi>;
const tanggal = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Tanggal tidak valid");
const centang = z.string().optional().transform((v) => v === "on");
const uuidOpsional = z.string().optional().transform((v) => (v && /^[0-9a-f-]{36}$/i.test(v) ? v : null));

/** Jalankan aksi data master: cek izin, validasi, simpan, catat log, segarkan halaman. */
async function jalankan<T extends z.ZodType>(
  skema: T,
  fd: FormData | Record<string, unknown>,
  kerja: (data: z.infer<T>, db: Awaited<ReturnType<typeof supabaseServer>>) => Promise<{ error: unknown; pesan: string; log?: [string, string, string?] }>,
): Hasil {
  try {
    await izinAksi("master.kelola");
    const mentah = fd instanceof FormData ? Object.fromEntries(fd) : fd;
    const cek = skema.safeParse(mentah);
    if (!cek.success) return gagal(cek.error.issues[0].message);
    const db = await supabaseServer();
    const { error, pesan, log } = await kerja(cek.data, db);
    if (error) return gagal(pesanError(error));
    if (log) await catatLog(log[0], log[1], log[2]);
    refresh();
    return berhasil(pesan);
  } catch (e) {
    return gagal(pesanError(e));
  }
}

// ---------------- Tahun ajaran & semester ----------------
const skemaTA = z
  .object({ nama: z.string().regex(/^\d{4}\/\d{4}$/, "Format tahun ajaran: 2026/2027"), mulai: tanggal, selesai: tanggal, aktif: centang })
  .refine((d) => Number(d.nama.slice(5)) === Number(d.nama.slice(0, 4)) + 1, "Tahun kedua harus tahun pertama + 1")
  .refine((d) => d.selesai > d.mulai, "Tanggal selesai harus setelah tanggal mulai");

export async function tambahTahunAjaran(_: HasilAksi, fd: FormData) {
  return jalankan(skemaTA, fd, async (d, db) => {
    const { data, error } = await db.from("tahun_ajaran").insert(d).select("id").single();
    if (error) return { error, pesan: "" };
    // Semester dibuat otomatis: ganjil s.d. 31 Desember, genap mulai 1 Januari (bisa diubah).
    const t2 = d.nama.slice(5);
    const { error: e2 } = await db.from("semester").insert([
      { tahun_ajaran_id: data.id, nama: "ganjil", mulai: d.mulai, selesai: `${d.nama.slice(0, 4)}-12-31`, aktif: d.aktif },
      { tahun_ajaran_id: data.id, nama: "genap", mulai: `${t2}-01-01`, selesai: d.selesai, aktif: false },
    ]);
    return { error: e2, pesan: `Tahun ajaran ${d.nama} dibuat beserta semester ganjil & genap.`, log: ["tambah_tahun_ajaran", "tahun_ajaran", data.id] };
  });
}

export async function ubahTahunAjaran(id: string, _: HasilAksi, fd: FormData) {
  return jalankan(skemaTA, fd, async (d, db) => {
    const { error } = await db.from("tahun_ajaran").update({ nama: d.nama, mulai: d.mulai, selesai: d.selesai }).eq("id", id);
    return { error, pesan: "Tahun ajaran diperbarui.", log: ["ubah_tahun_ajaran", "tahun_ajaran", id] };
  });
}

export async function aktifkanTahunAjaran(id: string) {
  return jalankan(z.object({}), {}, async (_, db) => {
    const { error } = await db.from("tahun_ajaran").update({ aktif: true }).eq("id", id);
    if (error) return { error, pesan: "" };
    // Ikut aktifkan semester ganjil tahun tersebut jika belum ada semester aktif di dalamnya.
    const { data: s } = await db.from("semester").select("id, aktif").eq("tahun_ajaran_id", id).order("nama", { ascending: true });
    if (s?.length && !s.some((x) => x.aktif)) {
      await db.from("semester").update({ aktif: true }).eq("id", s[0].id);
    }
    return { error: null, pesan: "Tahun ajaran diaktifkan.", log: ["aktifkan_tahun_ajaran", "tahun_ajaran", id] };
  });
}

export async function hapusTahunAjaran(id: string) {
  return jalankan(z.object({}), {}, async (_, db) => {
    const { data } = await db.from("tahun_ajaran").select("aktif").eq("id", id).single();
    if (data?.aktif) return { error: { message: "Tahun ajaran aktif tidak bisa dihapus. Aktifkan tahun lain dulu." }, pesan: "" };
    const { error } = await db.from("tahun_ajaran").delete().eq("id", id);
    return { error, pesan: "Tahun ajaran dihapus.", log: ["hapus_tahun_ajaran", "tahun_ajaran", id] };
  });
}

const skemaSemester = z
  .object({ mulai: tanggal, selesai: tanggal })
  .refine((d) => d.selesai > d.mulai, "Tanggal selesai harus setelah tanggal mulai");

export async function ubahSemester(id: string, _: HasilAksi, fd: FormData) {
  return jalankan(skemaSemester, fd, async (d, db) => {
    const { error } = await db.from("semester").update(d).eq("id", id);
    return { error, pesan: "Semester diperbarui.", log: ["ubah_semester", "semester", id] };
  });
}

export async function aktifkanSemester(id: string) {
  return jalankan(z.object({}), {}, async (_, db) => {
    const { data: s } = await db.from("semester").select("tahun_ajaran_id").eq("id", id).single();
    if (s) await db.from("tahun_ajaran").update({ aktif: true }).eq("id", s.tahun_ajaran_id);
    const { error } = await db.from("semester").update({ aktif: true }).eq("id", id);
    return { error, pesan: "Semester diaktifkan.", log: ["aktifkan_semester", "semester", id] };
  });
}

// ---------------- Kelas ----------------
const skemaKelas = z.object({
  tahun_ajaran_id: z.string().uuid("Pilih tahun ajaran"),
  tingkat: z.coerce.number().int().min(7).max(9),
  nama: z.string().trim().toUpperCase().min(1, "Nama kelas wajib diisi").max(20),
  wali_kelas_id: uuidOpsional,
});

export async function tambahKelas(_: HasilAksi, fd: FormData) {
  return jalankan(skemaKelas, fd, async (d, db) => {
    const { error } = await db.from("kelas").insert(d);
    return { error: tafsirKelas(error), pesan: `Kelas ${d.nama} ditambahkan.`, log: ["tambah_kelas", "kelas", d.nama] };
  });
}

export async function ubahKelas(id: string, _: HasilAksi, fd: FormData) {
  return jalankan(skemaKelas.omit({ tahun_ajaran_id: true }), fd, async (d, db) => {
    const { error } = await db.from("kelas").update(d).eq("id", id);
    return { error: tafsirKelas(error), pesan: `Kelas ${d.nama} diperbarui.`, log: ["ubah_kelas", "kelas", id] };
  });
}

function tafsirKelas(error: unknown) {
  const e = error as { code?: string; message?: string } | null;
  if (e?.code === "23505" && e.message?.includes("wali")) return { message: "Guru tersebut sudah menjadi wali kelas lain tahun ini." };
  if (e?.code === "23505") return { message: "Nama kelas sudah ada di tahun ajaran ini." };
  return error;
}

export async function hapusKelas(id: string) {
  return jalankan(z.object({}), {}, async (_, db) => {
    const { error } = await db.from("kelas").delete().eq("id", id);
    return { error, pesan: "Kelas dihapus.", log: ["hapus_kelas", "kelas", id] };
  });
}

// ---------------- Mata pelajaran ----------------
const skemaMapel = z.object({
  kode: z.string().trim().toUpperCase().regex(/^[A-Z0-9_]{2,12}$/, "Kode 2–12 huruf/angka tanpa spasi, contoh: MTK"),
  nama: z.string().trim().min(2, "Nama mapel wajib diisi").max(80),
  kelompok: z.string().trim().max(40).optional().transform((v) => v || null),
  urutan: z.coerce.number().int().min(0).max(999).default(0),
  aktif: centang,
});

export async function tambahMapel(_: HasilAksi, fd: FormData) {
  return jalankan(skemaMapel, { aktif: "on", ...Object.fromEntries(fd) }, async (d, db) => {
    const { error } = await db.from("mapel").insert(d);
    return { error, pesan: `Mapel ${d.nama} ditambahkan.`, log: ["tambah_mapel", "mapel", d.kode] };
  });
}

export async function ubahMapel(id: string, _: HasilAksi, fd: FormData) {
  return jalankan(skemaMapel, fd, async (d, db) => {
    const { error } = await db.from("mapel").update(d).eq("id", id);
    return { error, pesan: `Mapel ${d.nama} diperbarui.`, log: ["ubah_mapel", "mapel", id] };
  });
}

export async function hapusMapel(id: string) {
  return jalankan(z.object({}), {}, async (_, db) => {
    const { error } = await db.from("mapel").delete().eq("id", id);
    return { error, pesan: "Mapel dihapus.", log: ["hapus_mapel", "mapel", id] };
  });
}

/** Daftar mapel SMP Kurikulum Merdeka + muatan lokal Jawa Barat. Kode yang sudah ada dilewati. */
const MAPEL_STANDAR = [
  ["PAI", "Pendidikan Agama Islam dan Budi Pekerti", "Umum"],
  ["PPKN", "Pendidikan Pancasila", "Umum"],
  ["BIND", "Bahasa Indonesia", "Umum"],
  ["MTK", "Matematika", "Umum"],
  ["IPA", "Ilmu Pengetahuan Alam", "Umum"],
  ["IPS", "Ilmu Pengetahuan Sosial", "Umum"],
  ["BING", "Bahasa Inggris", "Umum"],
  ["PJOK", "Pendidikan Jasmani, Olahraga, dan Kesehatan", "Umum"],
  ["INF", "Informatika", "Umum"],
  ["SENI", "Seni Budaya", "Umum"],
  ["BSUN", "Bahasa Sunda", "Muatan Lokal"],
  ["BK", "Bimbingan dan Konseling", "Layanan"],
] as const;

export async function isiMapelStandar() {
  return jalankan(z.object({}), {}, async (_, db) => {
    const { error } = await db.from("mapel").upsert(
      MAPEL_STANDAR.map(([kode, nama, kelompok], i) => ({ kode, nama, kelompok, urutan: (i + 1) * 10, aktif: true })),
      { onConflict: "kode", ignoreDuplicates: true },
    );
    return { error, pesan: "Mapel standar ditambahkan (yang sudah ada tidak diubah).", log: ["isi_mapel_standar", "mapel"] };
  });
}

// ---------------- Hari libur ----------------
const skemaLibur = z
  .object({
    mulai: tanggal,
    selesai: z.string().optional(),
    keterangan: z.string().trim().min(3, "Keterangan wajib diisi").max(120),
    jenis: z.enum(["libur_nasional", "libur_sekolah", "cuti_bersama", "lainnya"]),
  })
  .transform((d) => ({ ...d, selesai: d.selesai || d.mulai }))
  .refine((d) => d.selesai >= d.mulai, "Tanggal selesai tidak boleh sebelum tanggal mulai");

export async function tambahLibur(_: HasilAksi, fd: FormData) {
  return jalankan(skemaLibur, fd, async (d, db) => {
    const { error } = await db.from("hari_libur").insert(d);
    return { error, pesan: `"${d.keterangan}" ditambahkan.`, log: ["tambah_hari_libur", "hari_libur", d.mulai] };
  });
}

export async function hapusLibur(id: string) {
  return jalankan(z.object({}), {}, async (_, db) => {
    const { error } = await db.from("hari_libur").delete().eq("id", id);
    return { error, pesan: "Hari libur dihapus.", log: ["hapus_hari_libur", "hari_libur", id] };
  });
}
