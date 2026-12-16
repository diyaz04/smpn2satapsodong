"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { izinAksi, punya, type Pengguna } from "@/lib/auth";
import { berhasil, gagal, pesanError, type HasilAksi } from "@/lib/aksi";
import { hapusDariCloudinary } from "@/lib/cloudinary/server";
import { catatLog } from "@/lib/log";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { waktuWib } from "@/lib/absensi/hitung";
import { bacaKode } from "@/lib/absensi-siswa/kode";
import { KATEGORI, KUNCI_SURAT, ambangTerlewati, bacaSurat, nomorSurat, skemaSurat, TINGKAT_PRESTASI, type Ambang } from "@/lib/pelanggaran/inti";
import { kelasAktifSiswa, tahunAjaranAktif, totalPoin } from "@/lib/pelanggaran/data";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TANGGAL = /^\d{4}-\d{2}-\d{2}$/;
type Admin = ReturnType<typeof supabaseAdmin>;
const SEMUA = ["pelanggaran.input", "pelanggaran.input_kelas", "pelanggaran.kelola", "pelanggaran.atur"] as const;

/** Siapa boleh mencatat untuk siswa ini: pemegang input/kelola, atau wali kelas siswa itu (input_kelas). */
async function bolehCatat(p: Pengguna, db: Admin, siswaId: string) {
  const k = await kelasAktifSiswa(db, siswaId);
  if (punya(p, "pelanggaran.input", "pelanggaran.kelola")) return k;
  if (punya(p, "pelanggaran.input_kelas") && k?.wali === p.id) return k;
  throw new Error("Anda hanya bisa mencatat untuk siswa di kelas perwalian Anda.");
}

// ---------------- Cari siswa (nama atau scan kartu) ----------------
export type HasilCari = { id: string; nama: string; nis: string | null; kelas: string | null; poin: number };

export async function cariSiswa(q: string): Promise<HasilCari[]> {
  try {
    const p = await izinAksi(...SEMUA);
    const db = supabaseAdmin();
    const ta = await tahunAjaranAktif(db);
    const teks = String(q).trim().slice(0, 60);
    if (teks.length < 2) return [];
    let ids: string[] | null = null;
    const kode = teks.toUpperCase().startsWith("SK-") ? bacaKode(teks) : null;
    let siswa: { id: string; nama: string; nis: string | null }[] = [];
    if (kode) {
      const { data } = await db.from("kartu_siswa").select("siswa:siswa_id(id, nama, nis, status)").eq("kode", kode).eq("aktif", true).maybeSingle();
      const s = (data as unknown as { siswa: { id: string; nama: string; nis: string | null; status: string } } | null)?.siswa;
      siswa = s && s.status === "aktif" ? [s] : [];
    } else {
      const aman = teks.replace(/[%_,()]/g, " ");
      const { data } = await db.from("siswa").select("id, nama, nis").eq("status", "aktif").or(`nama.ilike.%${aman}%,nis.ilike.%${aman}%`).order("nama").limit(40);
      siswa = data ?? [];
    }
    if (!punya(p, "pelanggaran.input", "pelanggaran.kelola")) {
      const { data } = await db.from("kelas").select("id").eq("wali_kelas_id", p.id);
      const kelasIds = (data ?? []).map((k) => k.id);
      const { data: ang } = kelasIds.length ? await db.from("anggota_kelas").select("siswa_id").in("kelas_id", kelasIds) : { data: [] };
      ids = (ang ?? []).map((a) => a.siswa_id);
      siswa = siswa.filter((s) => ids!.includes(s.id));
    }
    const hasil: HasilCari[] = [];
    for (const s of siswa.slice(0, 15)) {
      const k = await kelasAktifSiswa(db, s.id);
      hasil.push({ ...s, kelas: k?.nama ?? null, poin: ta ? await totalPoin(db, s.id, ta.id) : 0 });
    }
    return hasil;
  } catch {
    return [];
  }
}

// ---------------- Pelanggaran ----------------
const skemaCatat = z.object({
  siswaId: z.string().regex(UUID), jenisId: z.string().regex(UUID), tanggal: z.string().regex(TANGGAL),
  keterangan: z.string().max(500), buktiId: z.string().regex(UUID).nullable(),
});

export type HasilCatat = { ok: boolean; pesan: string; total?: number; surat?: string[] };

export async function catatPelanggaran(masuk: z.infer<typeof skemaCatat>): Promise<HasilCatat> {
  try {
    const p = await izinAksi("pelanggaran.input", "pelanggaran.input_kelas", "pelanggaran.kelola");
    const m = skemaCatat.safeParse(masuk);
    if (!m.success) return { ok: false, pesan: "Data tidak lengkap atau tidak valid." };
    const d = m.data;
    const db = supabaseAdmin();
    const kelas = await bolehCatat(p, db, d.siswaId);
    const ta = await tahunAjaranAktif(db);
    if (!ta) return { ok: false, pesan: "Belum ada tahun ajaran aktif." };
    const hariIni = waktuWib(new Date()).tanggal;
    if (d.tanggal > hariIni) return { ok: false, pesan: "Tanggal tidak boleh di masa depan." };
    const { data: siswa } = await db.from("siswa").select("nama, nis, nisn, nama_ayah, nama_ibu, nama_wali, status").eq("id", d.siswaId).maybeSingle();
    if (!siswa || siswa.status !== "aktif") return { ok: false, pesan: "Siswa tidak ditemukan atau bukan siswa aktif." };
    const { data: jenis } = await db.from("jenis_pelanggaran").select("id, nama, kategori, poin, aktif").eq("id", d.jenisId).maybeSingle();
    if (!jenis || !jenis.aktif) return { ok: false, pesan: "Jenis pelanggaran tidak tersedia." };

    if (d.buktiId) {
      const { data: b } = await db.from("berkas").select("diunggah_oleh, folder").eq("id", d.buktiId).maybeSingle();
      const { count: dipakai } = await db.from("pelanggaran").select("id", { count: "exact", head: true }).eq("bukti_berkas_id", d.buktiId);
      if (!b || b.diunggah_oleh !== p.id || !String(b.folder).endsWith("/privat/pelanggaran") || dipakai) return { ok: false, pesan: "Foto bukti tidak valid. Unggah ulang." };
    }

    const sebelum = await totalPoin(db, d.siswaId, ta.id);
    const { error } = await db.from("pelanggaran").insert({
      siswa_id: d.siswaId, tahun_ajaran_id: ta.id, jenis_id: jenis.id, jenis_nama: jenis.nama, kategori: jenis.kategori, poin: jenis.poin,
      tanggal: d.tanggal, kelas_id: kelas?.id ?? null, keterangan: d.keterangan.trim() || null, bukti_berkas_id: d.buktiId, dicatat_oleh: p.id,
    });
    if (error) return { ok: false, pesan: pesanError(error) };
    const sesudah = sebelum + jenis.poin;

    // Surat otomatis untuk setiap ambang yang baru terlewati.
    const { data: ambangDb } = await db.from("ambang_pelanggaran").select("id, poin_min, jenis_surat, tindakan").eq("aktif", true);
    const lewat = ambangTerlewati(sebelum, sesudah, (ambangDb ?? []) as Ambang[]);
    const surat: string[] = [];
    if (lewat.length) {
      const { data: pg } = await db.from("pengaturan").select("nilai").eq("kunci", KUNCI_SURAT).maybeSingle();
      const set = bacaSurat(pg?.nilai);
      const [tahun] = hariIni.split("-").map(Number);
      for (const a of lewat) {
        const { data: ada } = await db.from("surat_pelanggaran").select("id").eq("siswa_id", d.siswaId).eq("tahun_ajaran_id", ta.id).eq("ambang_id", a.id).maybeSingle();
        if (ada) continue;
        const { data: urut, error: eu } = await db.rpc("nomor_surat_berikut", { p_tahun: tahun });
        if (eu || typeof urut !== "number") continue;
        const nomor = nomorSurat(urut, hariIni, set.kode);
        const { error: es } = await db.from("surat_pelanggaran").insert({
          nomor, siswa_id: d.siswaId, tahun_ajaran_id: ta.id, ambang_id: a.id, jenis_surat: a.jenis_surat,
          poin_saat_terbit: sesudah, tindakan: a.tindakan, kelas_nama: kelas?.nama ?? null, tanggal: hariIni,
        });
        if (es) continue;
        surat.push(nomor);
      }
      if (surat.length) {
        const { data: terbuka } = await db.from("kasus_bk").select("id").eq("siswa_id", d.siswaId).eq("tahun_ajaran_id", ta.id).neq("status", "selesai").limit(1);
        if (!terbuka?.length) await db.from("kasus_bk").insert({ siswa_id: d.siswaId, tahun_ajaran_id: ta.id, ringkasan: `Poin pelanggaran mencapai ${sesudah} (melewati ambang ${lewat[lewat.length - 1].poin_min}).` });
      }
    }
    refresh();
    return { ok: true, total: sesudah, surat, pesan: `${siswa.nama}: +${jenis.poin} poin (total ${sesudah}).${surat.length ? ` Surat otomatis dibuat: ${surat.join(", ")}.` : ""}` };
  } catch (e) {
    return { ok: false, pesan: pesanError(e) };
  }
}

export async function hapusPelanggaran(id: string): Promise<HasilAksi> {
  try {
    await izinAksi("pelanggaran.kelola");
    if (!UUID.test(id)) return gagal("Data tidak valid.");
    const db = supabaseAdmin();
    const { data: r } = await db.from("pelanggaran").select("siswa_id, jenis_nama, poin, bukti_berkas_id").eq("id", id).maybeSingle();
    if (!r) return gagal("Catatan tidak ditemukan.");
    const { error } = await db.from("pelanggaran").delete().eq("id", id);
    if (error) return gagal(pesanError(error));
    if (r.bukti_berkas_id) {
      const { data: b } = await db.from("berkas").select("public_id, resource_type, tipe_akses").eq("id", r.bukti_berkas_id).maybeSingle();
      if (b) { try { await hapusDariCloudinary(b.public_id, b.resource_type, b.tipe_akses); } catch { /* sisa file disapu manual */ } await db.from("berkas").delete().eq("id", r.bukti_berkas_id); }
    }
    await catatLog("hapus_pelanggaran", "siswa", r.siswa_id, { jenis: r.jenis_nama, poin: r.poin });
    refresh();
    return berhasil("Catatan dihapus. Surat yang sudah terbit tidak ikut terhapus.");
  } catch (e) {
    return gagal(pesanError(e));
  }
}

// ---------------- Prestasi ----------------
const skemaPrestasi = z.object({
  siswaId: z.string().regex(UUID), tanggal: z.string().regex(TANGGAL), nama: z.string().trim().min(2).max(160),
  tingkat: z.enum(TINGKAT_PRESTASI), peringkat: z.string().max(60), catatan: z.string().max(300),
});

export async function catatPrestasi(masuk: z.infer<typeof skemaPrestasi>): Promise<HasilAksi> {
  try {
    const p = await izinAksi("pelanggaran.input", "pelanggaran.input_kelas", "pelanggaran.kelola");
    const m = skemaPrestasi.safeParse(masuk);
    if (!m.success) return gagal("Isi nama prestasi (min. 2 huruf) dan pilih siswa.");
    const db = supabaseAdmin();
    await bolehCatat(p, db, m.data.siswaId);
    if (m.data.tanggal > waktuWib(new Date()).tanggal) return gagal("Tanggal tidak boleh di masa depan.");
    const { error } = await db.from("prestasi").insert({
      siswa_id: m.data.siswaId, tanggal: m.data.tanggal, nama: m.data.nama, tingkat: m.data.tingkat,
      peringkat: m.data.peringkat.trim() || null, catatan: m.data.catatan.trim() || null, dicatat_oleh: p.id,
    });
    if (error) return gagal(pesanError(error));
    refresh();
    return berhasil("Prestasi dicatat.");
  } catch (e) {
    return gagal(pesanError(e));
  }
}

export async function hapusPrestasi(id: string): Promise<HasilAksi> {
  try {
    await izinAksi("pelanggaran.kelola");
    if (!UUID.test(id)) return gagal("Data tidak valid.");
    const { error } = await supabaseAdmin().from("prestasi").delete().eq("id", id);
    if (error) return gagal(pesanError(error));
    refresh();
    return berhasil("Prestasi dihapus.");
  } catch (e) {
    return gagal(pesanError(e));
  }
}

// ---------------- Kasus & pembinaan BK ----------------
export async function ubahStatusKasus(id: string, status: string): Promise<HasilAksi> {
  try {
    await izinAksi("pelanggaran.kelola");
    if (!UUID.test(id) || !["baru", "pembinaan", "selesai"].includes(status)) return gagal("Data tidak valid.");
    const { error } = await supabaseAdmin().from("kasus_bk").update({ status }).eq("id", id);
    if (error) return gagal(pesanError(error));
    refresh();
    return berhasil("Status diperbarui.");
  } catch (e) {
    return gagal(pesanError(e));
  }
}

export async function tambahCatatanPembinaan(kasusId: string, tanggal: string, catatan: string): Promise<HasilAksi> {
  try {
    const p = await izinAksi("pelanggaran.kelola");
    if (!UUID.test(kasusId) || !TANGGAL.test(tanggal)) return gagal("Data tidak valid.");
    const c = catatan.trim();
    if (c.length < 2 || c.length > 1000) return gagal("Catatan 2–1000 karakter.");
    const db = supabaseAdmin();
    const { error } = await db.from("catatan_pembinaan").insert({ kasus_id: kasusId, tanggal, catatan: c, dibuat_oleh: p.id });
    if (error) return gagal(pesanError(error));
    // Catatan pertama otomatis memindahkan kasus "baru" menjadi "dalam pembinaan".
    await db.from("kasus_bk").update({ status: "pembinaan" }).eq("id", kasusId).eq("status", "baru");
    refresh();
    return berhasil("Catatan pembinaan disimpan.");
  } catch (e) {
    return gagal(pesanError(e));
  }
}

// ---------------- Master & pengaturan (pelanggaran.atur) ----------------
const skemaJenis = z.object({ kategori: z.enum(KATEGORI), nama: z.string().trim().min(2).max(120), poin: z.number().int().min(1).max(1000), aktif: z.boolean() });

export async function simpanJenis(id: string | null, masuk: z.infer<typeof skemaJenis>): Promise<HasilAksi> {
  try {
    await izinAksi("pelanggaran.atur");
    const m = skemaJenis.safeParse(masuk);
    if (!m.success) return gagal("Nama 2–120 huruf, poin 1–1000.");
    if (id && !UUID.test(id)) return gagal("Data tidak valid.");
    const db = supabaseAdmin();
    const { error } = id ? await db.from("jenis_pelanggaran").update(m.data).eq("id", id) : await db.from("jenis_pelanggaran").insert(m.data);
    if (error) return gagal(error.code === "23505" ? "Sudah ada jenis dengan nama itu." : pesanError(error));
    refresh();
    return berhasil("Tersimpan. Perubahan poin hanya berlaku untuk catatan baru.");
  } catch (e) {
    return gagal(pesanError(e));
  }
}

export async function hapusJenis(id: string): Promise<HasilAksi> {
  try {
    await izinAksi("pelanggaran.atur");
    if (!UUID.test(id)) return gagal("Data tidak valid.");
    const { error } = await supabaseAdmin().from("jenis_pelanggaran").delete().eq("id", id);
    if (error) return gagal(pesanError(error));
    refresh();
    return berhasil("Jenis dihapus. Riwayat lama tetap tersimpan.");
  } catch (e) {
    return gagal(pesanError(e));
  }
}

const skemaAmbang = z.object({ poin_min: z.number().int().min(1).max(5000), jenis_surat: z.enum(["peringatan", "panggilan"]), tindakan: z.string().trim().min(3).max(200), aktif: z.boolean() });

export async function simpanAmbang(id: string | null, masuk: z.infer<typeof skemaAmbang>): Promise<HasilAksi> {
  try {
    await izinAksi("pelanggaran.atur");
    const m = skemaAmbang.safeParse(masuk);
    if (!m.success) return gagal("Poin 1–5000 dan tindakan 3–200 huruf.");
    if (id && !UUID.test(id)) return gagal("Data tidak valid.");
    const db = supabaseAdmin();
    const { error } = id ? await db.from("ambang_pelanggaran").update(m.data).eq("id", id) : await db.from("ambang_pelanggaran").insert(m.data);
    if (error) return gagal(error.code === "23505" ? "Sudah ada ambang dengan jumlah poin itu." : pesanError(error));
    refresh();
    return berhasil("Ambang tersimpan.");
  } catch (e) {
    return gagal(pesanError(e));
  }
}

export async function hapusAmbang(id: string): Promise<HasilAksi> {
  try {
    await izinAksi("pelanggaran.atur");
    if (!UUID.test(id)) return gagal("Data tidak valid.");
    const { error } = await supabaseAdmin().from("ambang_pelanggaran").delete().eq("id", id);
    if (error) return gagal(pesanError(error));
    refresh();
    return berhasil("Ambang dihapus.");
  } catch (e) {
    return gagal(pesanError(e));
  }
}

export async function simpanSurat(_: HasilAksi, fd: FormData): Promise<HasilAksi> {
  try {
    const p = await izinAksi("pelanggaran.atur");
    const cek = skemaSurat.safeParse({
      kode: String(fd.get("kode") ?? ""), penandatangan_nama: String(fd.get("penandatangan_nama") ?? "").trim(),
      penandatangan_nip: String(fd.get("penandatangan_nip") ?? "").trim(), penandatangan_jabatan: String(fd.get("penandatangan_jabatan") ?? "").trim() || "Kepala Sekolah",
      tempat: String(fd.get("tempat") ?? "").trim(), isi_peringatan: String(fd.get("isi_peringatan") ?? ""), isi_panggilan: String(fd.get("isi_panggilan") ?? ""),
    });
    if (!cek.success) return gagal("Kode surat hanya huruf/angka/strip (2–16 karakter); periksa juga panjang isian.");
    const { error } = await supabaseAdmin().from("pengaturan").upsert({ kunci: KUNCI_SURAT, nilai: cek.data, diubah_oleh: p.id }, { onConflict: "kunci" });
    if (error) return gagal(pesanError(error));
    refresh();
    return berhasil("Template surat disimpan.");
  } catch (e) {
    return gagal(pesanError(e));
  }
}
