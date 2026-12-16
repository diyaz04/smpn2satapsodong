"use server";

import { refresh } from "next/cache";
import { readSheet } from "read-excel-file/node";
import { z } from "zod";
import { izinAksi, punya, type Pengguna } from "@/lib/auth";
import { berhasil, gagal, pesanError, type HasilAksi } from "@/lib/aksi";
import { catatLog } from "@/lib/log";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { MAKS_BYTE, normalKunci } from "@/lib/impor/excel";
import { JENIS_NILAI, KUNCI_NILAI, ubahNilai } from "@/lib/nilai/hitung";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
type Admin = ReturnType<typeof supabaseAdmin>;
type Gugus = { semesterId: string; kelasId: string; mapelId: string };

/**
 * Hak mengubah nilai satu mapel di satu kelas: pemegang nilai.kunci (admin), atau guru dengan izin
 * nilai.input yang punya jadwal mapel & kelas itu pada semester tersebut. Semester terkunci menolak semuanya.
 */
async function izinUbah(p: Pengguna, db: Admin, g: Gugus) {
  if (![g.semesterId, g.kelasId, g.mapelId].every((x) => UUID.test(x))) throw new Error("Data tidak valid.");
  const { data: sem } = await db.from("semester").select("tahun_ajaran_id").eq("id", g.semesterId).maybeSingle();
  const { data: kelas } = await db.from("kelas").select("tahun_ajaran_id").eq("id", g.kelasId).maybeSingle();
  if (!sem || !kelas || sem.tahun_ajaran_id !== kelas.tahun_ajaran_id) throw new Error("Kelas tidak termasuk semester ini.");
  const { data: kunci } = await db.from("nilai_kunci").select("semester_id").eq("semester_id", g.semesterId).maybeSingle();
  if (kunci) throw new Error("Nilai semester ini sudah dikunci. Minta admin membukanya terlebih dulu.");
  if (punya(p, "nilai.kunci")) return;
  if (!punya(p, "nilai.input")) throw new Error("Anda tidak memiliki izin mengisi nilai.");
  const { data } = await db.from("jadwal").select("id, guru:guru_id!inner(profil_id)").eq("semester_id", g.semesterId).eq("kelas_id", g.kelasId).eq("mapel_id", g.mapelId).eq("guru.profil_id", p.id).limit(1);
  if (!data?.length) throw new Error("Mapel dan kelas ini tidak ada di jadwal Anda.");
}

export async function tambahKomponen(g: Gugus, nama: string, jenis: string): Promise<HasilAksi> {
  try {
    const p = await izinAksi("nilai.input", "nilai.kunci");
    const db = supabaseAdmin();
    await izinUbah(p, db, g);
    const n = nama.trim().replace(/\s+/g, " ");
    if (n.length < 1 || n.length > 40) return gagal("Nama kolom 1–40 karakter.");
    if (!(JENIS_NILAI as readonly string[]).includes(jenis)) return gagal("Jenis penilaian tidak valid.");
    const { data: akhir } = await db.from("komponen_nilai").select("urutan").eq("semester_id", g.semesterId).eq("kelas_id", g.kelasId).eq("mapel_id", g.mapelId).order("urutan", { ascending: false }).limit(1);
    const { error } = await db.from("komponen_nilai").insert({ semester_id: g.semesterId, kelas_id: g.kelasId, mapel_id: g.mapelId, nama: n, jenis, urutan: (akhir?.[0]?.urutan ?? 0) + 1 });
    if (error) return gagal(error.code === "23505" ? "Sudah ada kolom dengan nama itu." : pesanError(error));
    refresh();
    return berhasil("Kolom ditambahkan.");
  } catch (e) {
    return gagal(pesanError(e));
  }
}

export async function hapusKomponen(g: Gugus, komponenId: string): Promise<HasilAksi> {
  try {
    const p = await izinAksi("nilai.input", "nilai.kunci");
    const db = supabaseAdmin();
    await izinUbah(p, db, g);
    if (!UUID.test(komponenId)) return gagal("Data tidak valid.");
    const { error } = await db.from("komponen_nilai").delete().eq("id", komponenId).eq("semester_id", g.semesterId).eq("kelas_id", g.kelasId).eq("mapel_id", g.mapelId);
    if (error) return gagal(pesanError(error));
    await catatLog("hapus_kolom_nilai", "komponen_nilai", komponenId);
    refresh();
    return berhasil("Kolom beserta nilainya dihapus.");
  } catch (e) {
    return gagal(pesanError(e));
  }
}

const skemaPerubahan = z.array(z.object({ k: z.string().regex(UUID), s: z.string().regex(UUID), v: z.number().min(0).max(100).nullable() })).max(6000);

/** Simpan sekumpulan perubahan sel (v null = hapus nilai). */
export async function simpanNilai(g: Gugus, perubahan: { k: string; s: string; v: number | null }[]): Promise<HasilAksi> {
  try {
    const p = await izinAksi("nilai.input", "nilai.kunci");
    const db = supabaseAdmin();
    await izinUbah(p, db, g);
    const cek = skemaPerubahan.safeParse(perubahan);
    if (!cek.success) return gagal("Ada nilai yang tidak valid (harus 0–100).");
    if (!cek.data.length) return berhasil("Tidak ada perubahan.");

    const { data: kom } = await db.from("komponen_nilai").select("id").eq("semester_id", g.semesterId).eq("kelas_id", g.kelasId).eq("mapel_id", g.mapelId);
    const komOk = new Set((kom ?? []).map((k) => k.id));
    const { data: ang } = await db.from("anggota_kelas").select("siswa_id").eq("kelas_id", g.kelasId);
    const sisOk = new Set((ang ?? []).map((a) => a.siswa_id));
    for (const c of cek.data) if (!komOk.has(c.k) || !sisOk.has(c.s)) return gagal("Ada kolom atau siswa yang bukan bagian dari kelas ini. Muat ulang halaman.");

    const isi = cek.data.filter((c) => c.v !== null).map((c) => ({ komponen_id: c.k, siswa_id: c.s, nilai: c.v as number, diubah_oleh: p.id, diubah_pada: new Date().toISOString() }));
    const hapus = cek.data.filter((c) => c.v === null);
    for (let i = 0; i < isi.length; i += 500) {
      const { error } = await db.from("nilai").upsert(isi.slice(i, i + 500), { onConflict: "komponen_id,siswa_id" });
      if (error) return gagal(pesanError(error));
    }
    for (const h of hapus) await db.from("nilai").delete().eq("komponen_id", h.k).eq("siswa_id", h.s);
    refresh();
    return berhasil(`${cek.data.length} perubahan tersimpan.`);
  } catch (e) {
    return gagal(pesanError(e));
  }
}

export type HasilBacaExcel = { ok: boolean; pesan: string; nilai?: { k: string; s: string; v: number }[]; dilewati?: string[] };

/**
 * Baca Excel hasil ekspor kelas ini. Hanya MENGEMBALIKAN isinya ke layar (belum disimpan);
 * guru memeriksa dulu lalu menekan Simpan. Siswa dicocokkan lewat NIS (cadangan: nama), kolom lewat nama.
 */
export async function bacaNilaiExcel(g: Gugus, fd: FormData): Promise<HasilBacaExcel> {
  try {
    const p = await izinAksi("nilai.input", "nilai.kunci");
    const db = supabaseAdmin();
    await izinUbah(p, db, g);
    const berkas = fd.get("file");
    if (!(berkas instanceof File) || !berkas.size) return { ok: false, pesan: "Pilih file Excel dulu." };
    if (berkas.size > MAKS_BYTE) return { ok: false, pesan: "Ukuran file maksimal 5 MB." };
    if (!/\.xlsx$/i.test(berkas.name)) return { ok: false, pesan: "Gunakan file .xlsx hasil “Unduh Excel” halaman ini." };
    let data: unknown[][];
    try { data = (await readSheet(Buffer.from(await berkas.arrayBuffer()))) as unknown[][]; } catch { return { ok: false, pesan: "File tidak bisa dibaca." }; }

    const { data: kom } = await db.from("komponen_nilai").select("id, nama").eq("semester_id", g.semesterId).eq("kelas_id", g.kelasId).eq("mapel_id", g.mapelId);
    const { data: ang } = await db.from("anggota_kelas").select("siswa:siswa_id(id, nama, nis, status)").eq("kelas_id", g.kelasId);
    type S = { id: string; nama: string; nis: string | null; status: string };
    const siswa = ((ang ?? []) as unknown as { siswa: S | null }[]).map((a) => a.siswa).filter((s): s is S => Boolean(s) && s!.status === "aktif");
    const perNis = new Map(siswa.filter((s) => s.nis).map((s) => [normalKunci(s.nis), s.id]));
    const perNama = new Map(siswa.map((s) => [normalKunci(s.nama), s.id]));

    const judulIdx = data.findIndex((r) => (r ?? []).some((c) => normalKunci(c) === "nama"));
    if (judulIdx < 0) return { ok: false, pesan: "Baris judul (NIS, Nama, …) tidak ditemukan. Gunakan file hasil “Unduh Excel”." };
    const judul = (data[judulIdx] ?? []).map(normalKunci);
    const iNis = judul.indexOf("nis"), iNama = judul.indexOf("nama");
    const kolom = (kom ?? []).map((k) => ({ id: k.id, idx: judul.indexOf(normalKunci(k.nama)) })).filter((k) => k.idx >= 0);
    if (!kolom.length) return { ok: false, pesan: "Tidak ada kolom nilai yang cocok dengan kolom di halaman ini. Tambahkan kolomnya dulu, lalu unduh Excel." };

    const nilai: { k: string; s: string; v: number }[] = [];
    const dilewati: string[] = [];
    for (let i = judulIdx + 1; i < data.length; i++) {
      const r = data[i] ?? [];
      const nis = iNis >= 0 ? String(r[iNis] ?? "").trim() : "", nama = iNama >= 0 ? String(r[iNama] ?? "").trim() : "";
      if (!nis && !nama) continue;
      const sid = (nis && perNis.get(normalKunci(nis))) || perNama.get(normalKunci(nama));
      if (!sid) { dilewati.push(`Baris ${i + 1}: siswa “${nama || nis}” tidak ada di kelas ini`); continue; }
      for (const k of kolom) {
        const mentah = r[k.idx];
        if (mentah === null || mentah === undefined || String(mentah).trim() === "") continue;
        const v = ubahNilai(String(mentah));
        if (v === "salah" || v === null) { dilewati.push(`Baris ${i + 1}: nilai “${String(mentah)}” tidak valid (harus 0–100)`); continue; }
        nilai.push({ k: k.id, s: sid, v });
      }
    }
    return { ok: true, pesan: `${nilai.length} nilai dibaca. Periksa di tabel lalu tekan Simpan.`, nilai, dilewati: dilewati.slice(0, 15) };
  } catch (e) {
    return { ok: false, pesan: pesanError(e) };
  }
}

export async function kunciSemester(semesterId: string, kunci: boolean): Promise<HasilAksi> {
  try {
    const p = await izinAksi("nilai.kunci");
    if (!UUID.test(semesterId)) return gagal("Data tidak valid.");
    const db = supabaseAdmin();
    const { error } = kunci
      ? await db.from("nilai_kunci").upsert({ semester_id: semesterId, dikunci_oleh: p.id }, { onConflict: "semester_id" })
      : await db.from("nilai_kunci").delete().eq("semester_id", semesterId);
    if (error) return gagal(pesanError(error));
    await catatLog(kunci ? "kunci_nilai_semester" : "buka_nilai_semester", "semester", semesterId);
    refresh();
    return berhasil(kunci ? "Nilai semester dikunci." : "Nilai semester dibuka.");
  } catch (e) {
    return gagal(pesanError(e));
  }
}

export async function simpanKkm(_: HasilAksi, fd: FormData): Promise<HasilAksi> {
  try {
    const p = await izinAksi("nilai.kunci");
    const kkm = Number(String(fd.get("kkm") ?? "").replace(",", "."));
    if (!Number.isFinite(kkm) || kkm < 0 || kkm > 100) return gagal("KKM harus angka 0–100.");
    const { error } = await supabaseAdmin().from("pengaturan").upsert({ kunci: KUNCI_NILAI, nilai: { kkm }, diubah_oleh: p.id }, { onConflict: "kunci" });
    if (error) return gagal(pesanError(error));
    await catatLog("ubah_kkm", "pengaturan", KUNCI_NILAI, { kkm });
    refresh();
    return berhasil("KKM disimpan.");
  } catch (e) {
    return gagal(pesanError(e));
  }
}
