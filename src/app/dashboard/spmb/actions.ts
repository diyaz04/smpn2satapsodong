"use server";

import { redirect } from "next/navigation";
import { refresh, updateTag } from "next/cache";
import { z } from "zod";
import { izinAksi } from "@/lib/auth";
import { berhasil, gagal, pesanError, type HasilAksi } from "@/lib/aksi";
import { hapusBerkas } from "@/lib/berkas/actions";
import { catatLog } from "@/lib/log";
import { supabaseServer } from "@/lib/supabase/server";
import { dariInputWaktu } from "@/lib/teks";
import { FIELD_INTI } from "@/lib/spmb/inti";
import { KUNCI_PENGATURAN, skemaPengaturan } from "@/lib/spmb/pengaturan";
import { urutkanPeringkat, type Peringkat } from "@/lib/spmb/peringkat";
import { bacaTambahan, skemaInti } from "@/lib/spmb/validasi";

const IZIN = "spmb.kelola";
type Db = Awaited<ReturnType<typeof supabaseServer>>;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const kosongJadiNull = (v: string) => (v.trim() === "" ? null : v.trim());
const segarkanPublik = () => { updateTag("spmb"); refresh(); };

// ---------------- Pengaturan ----------------
export async function simpanPengaturan(_: HasilAksi, fd: FormData): Promise<HasilAksi> {
  try {
    await izinAksi(IZIN);
    const t = (k: string) => String(fd.get(k) ?? "");
    const pengumumanMentah = t("pengumuman");
    if (pengumumanMentah && !dariInputWaktu(pengumumanMentah)) return gagal("Waktu pengumuman tidak valid.");
    const cek = skemaPengaturan.safeParse({
      aktif: fd.get("aktif") === "on",
      tahun_ajaran: t("tahun_ajaran"), buka: t("buka"), tutup: t("tutup"),
      pengumuman: pengumumanMentah ? dariInputWaktu(pengumumanMentah) : "",
      daftar_ulang_mulai: t("daftar_ulang_mulai"), daftar_ulang_selesai: t("daftar_ulang_selesai"),
      pengantar: t("pengantar"), kontak: t("kontak"), format_nis: t("format_nis"),
      brosur_berkas_id: t("brosur_berkas_id"), brosur_url: t("brosur_url"),
      penandatangan_nama: t("penandatangan_nama"), penandatangan_nip: t("penandatangan_nip"),
      penandatangan_jabatan: t("penandatangan_jabatan"), tempat_surat: t("tempat_surat"),
    });
    if (!cek.success) return gagal(cek.error.issues[0].message);
    const d = cek.data;
    if (d.buka && d.tutup && d.tutup < d.buka) return gagal("Tanggal tutup tidak boleh sebelum tanggal buka.");
    if (d.daftar_ulang_mulai && d.daftar_ulang_selesai && d.daftar_ulang_selesai < d.daftar_ulang_mulai) return gagal("Akhir daftar ulang tidak boleh sebelum awalnya.");
    if (d.aktif && !d.tahun_ajaran) return gagal("Isi tahun ajaran sebelum mengaktifkan SPMB.");
    if (d.brosur_berkas_id && !UUID.test(d.brosur_berkas_id)) return gagal("Brosur tidak valid.");
    if (d.brosur_url && !/^https:\/\/res\.cloudinary\.com\//.test(d.brosur_url)) return gagal("Alamat brosur tidak valid. Unggah ulang.");

    const db = await supabaseServer();
    const { data: lama } = await db.from("pengaturan").select("nilai").eq("kunci", KUNCI_PENGATURAN).maybeSingle();
    const idLama = (lama?.nilai as { brosur_berkas_id?: string } | null)?.brosur_berkas_id;
    const { error } = await db.from("pengaturan").upsert({ kunci: KUNCI_PENGATURAN, nilai: d }, { onConflict: "kunci" });
    if (error) return gagal(pesanError(error));
    if (idLama && idLama !== d.brosur_berkas_id) await hapusBerkas(idLama).catch(() => {});
    await catatLog("ubah_pengaturan_spmb", "pengaturan", undefined, { aktif: d.aktif });
    segarkanPublik();
    return berhasil("Pengaturan SPMB disimpan.");
  } catch (e) {
    return gagal(pesanError(e));
  }
}

// ---------------- Jalur & syarat berkas ----------------
const skemaJalur = z.object({
  kode: z.string().trim().toLowerCase().regex(/^[a-z0-9_]{2,20}$/, "Kode 2–20 karakter: huruf kecil, angka, garis bawah"),
  nama: z.string().trim().min(2, "Nama jalur minimal 2 huruf").max(80),
  deskripsi: z.string().trim().max(500).default("").transform(kosongJadiNull),
  persyaratan: z.string().trim().max(1500).default("").transform(kosongJadiNull),
  kuota: z.coerce.number().int().min(0).max(5000).default(0),
  metode: z.enum(["skor", "jarak", "urutan"]),
  urutan: z.coerce.number().int().min(0).max(999).default(0),
  aktif: z.string().optional().transform((v) => v === "on"),
});

export async function simpanJalur(id: string | null, _: HasilAksi, fd: FormData): Promise<HasilAksi> {
  try {
    await izinAksi(IZIN);
    const cek = skemaJalur.safeParse(Object.fromEntries(fd));
    if (!cek.success) return gagal(cek.error.issues[0].message);
    const db = await supabaseServer();
    const { error } = id ? await db.from("spmb_jalur").update(cek.data).eq("id", id) : await db.from("spmb_jalur").insert(cek.data);
    if (error) return gagal(pesanError(error).replace("Data yang sama sudah ada.", "Kode jalur sudah dipakai."));
    await catatLog(id ? "ubah_jalur_spmb" : "tambah_jalur_spmb", "spmb_jalur", id ?? undefined);
    segarkanPublik();
    return berhasil(id ? "Jalur disimpan." : "Jalur ditambahkan.");
  } catch (e) {
    return gagal(pesanError(e));
  }
}

export async function hapusJalur(id: string): Promise<HasilAksi> {
  try {
    await izinAksi(IZIN);
    const db = await supabaseServer();
    const { error } = await db.from("spmb_jalur").delete().eq("id", id);
    if (error) return gagal(error.code === "23503" ? "Jalur ini sudah punya pendaftar. Nonaktifkan saja, jangan dihapus." : pesanError(error));
    segarkanPublik();
    return berhasil("Jalur dihapus.");
  } catch (e) {
    return gagal(pesanError(e));
  }
}

export async function tambahSyarat(_: HasilAksi, fd: FormData): Promise<HasilAksi> {
  try {
    await izinAksi(IZIN);
    const cek = z.object({
      label: z.string().trim().min(2, "Nama berkas minimal 2 huruf").max(80),
      jalur_id: z.string().default("").refine((v) => v === "" || UUID.test(v), "Jalur tidak valid").transform(kosongJadiNull),
      wajib: z.string().optional().transform((v) => v === "on"),
      urutan: z.coerce.number().int().min(0).max(999).default(0),
    }).safeParse(Object.fromEntries(fd));
    if (!cek.success) return gagal(cek.error.issues[0].message);
    const db = await supabaseServer();
    const { error } = await db.from("spmb_syarat_berkas").insert(cek.data);
    if (error) return gagal(pesanError(error));
    segarkanPublik();
    return berhasil("Syarat berkas ditambahkan.");
  } catch (e) {
    return gagal(pesanError(e));
  }
}

export async function hapusSyarat(id: string): Promise<HasilAksi> {
  try {
    await izinAksi(IZIN);
    const db = await supabaseServer();
    const { error } = await db.from("spmb_syarat_berkas").delete().eq("id", id);
    if (error) return gagal(pesanError(error));
    segarkanPublik();
    return berhasil("Dihapus.");
  } catch (e) {
    return gagal(pesanError(e));
  }
}

// ---------------- Isian tambahan (form builder) ----------------
const skemaField = z.object({
  kunci: z.string().trim().toLowerCase().regex(/^[a-z][a-z0-9_]{1,29}$/, "Kode isian: huruf kecil/angka/garis bawah, diawali huruf"),
  label: z.string().trim().min(2, "Label minimal 2 huruf").max(100),
  tipe: z.enum(["teks", "angka", "tanggal", "pilih", "area"]),
  wajib: z.string().optional().transform((v) => v === "on"),
  pilihan: z.string().default(""),
  urutan: z.coerce.number().int().min(0).max(999).default(0),
  aktif: z.string().optional().transform((v) => v !== "off"),
});

export async function simpanField(id: string | null, _: HasilAksi, fd: FormData): Promise<HasilAksi> {
  try {
    await izinAksi(IZIN);
    const cek = skemaField.safeParse(Object.fromEntries(fd));
    if (!cek.success) return gagal(cek.error.issues[0].message);
    const { pilihan: mentah, ...sisa } = cek.data;
    const pilihan = [...new Set(mentah.split("\n").map((x) => x.trim()).filter(Boolean))].slice(0, 30);
    if (sisa.tipe === "pilih" && pilihan.length < 2) return gagal("Isian bertipe pilihan perlu minimal 2 opsi (satu per baris).");
    if (FIELD_INTI.some((f) => f.nama === sisa.kunci)) return gagal("Kode ini dipakai isian bawaan. Pilih kode lain.");
    const db = await supabaseServer();
    const baris = { ...sisa, pilihan: sisa.tipe === "pilih" ? pilihan : [] };
    const { error } = id ? await db.from("spmb_field").update(baris).eq("id", id) : await db.from("spmb_field").insert(baris);
    if (error) return gagal(pesanError(error).replace("Data yang sama sudah ada.", "Kode isian sudah dipakai."));
    segarkanPublik();
    return berhasil(id ? "Isian disimpan." : "Isian ditambahkan.");
  } catch (e) {
    return gagal(pesanError(e));
  }
}

export async function hapusField(id: string): Promise<HasilAksi> {
  try {
    await izinAksi(IZIN);
    const db = await supabaseServer();
    const { error } = await db.from("spmb_field").delete().eq("id", id);
    if (error) return gagal(pesanError(error));
    segarkanPublik();
    return berhasil("Isian dihapus. Data yang sudah masuk tetap tersimpan.");
  } catch (e) {
    return gagal(pesanError(e));
  }
}

// ---------------- Pendaftar ----------------
/** Sinkronkan Data Siswa dengan keputusan: diterima → siswa "baru"; batal diterima → siswa "batal". */
async function terapkanKeputusan(db: Db, id: string, lama: string, baru: string) {
  if (baru === "diterima" && lama !== "diterima") {
    const { error } = await db.rpc("spmb_ke_siswa", { p_id: id });
    if (error) throw error;
  } else if (lama === "diterima" && baru !== "diterima") {
    const { error } = await db.rpc("spmb_batalkan_siswa", { p_id: id });
    if (error) throw error;
  }
}

const skemaKeputusan = z.object({
  status_berkas: z.enum(["menunggu", "lengkap", "perbaikan"]),
  status: z.enum(["terdaftar", "diterima", "cadangan", "tidak_diterima", "mundur"]),
  skor: z.string().default("").transform((v) => (v.trim() === "" ? null : Number(v.replace(",", ".")))).refine((v) => v === null || (Number.isFinite(v) && v >= 0 && v <= 99999), "Skor tidak valid"),
  jarak_km: z.string().default("").transform((v) => (v.trim() === "" ? null : Number(v.replace(",", ".")))).refine((v) => v === null || (Number.isFinite(v) && v >= 0 && v <= 9999), "Jarak tidak valid"),
  catatan_panitia: z.string().trim().max(1000).default("").transform(kosongJadiNull),
  catatan_publik: z.string().trim().max(500).default("").transform(kosongJadiNull),
});

export async function simpanKeputusan(id: string, _: HasilAksi, fd: FormData): Promise<HasilAksi> {
  try {
    await izinAksi(IZIN);
    const cek = skemaKeputusan.safeParse(Object.fromEntries(fd));
    if (!cek.success) return gagal(cek.error.issues[0].message);
    const db = await supabaseServer();
    const { data: lama } = await db.from("spmb_pendaftar").select("status").eq("id", id).maybeSingle();
    if (!lama) return gagal("Pendaftar tidak ditemukan.");
    const { error } = await db.from("spmb_pendaftar").update(cek.data).eq("id", id);
    if (error) return gagal(pesanError(error));
    await terapkanKeputusan(db, id, lama.status, cek.data.status);
    await catatLog("ubah_pendaftar_spmb", "spmb_pendaftar", id, { status: cek.data.status });
    refresh();
    return berhasil(cek.data.status === "diterima" && lama.status !== "diterima" ? "Tersimpan. Pendaftar masuk ke Data Siswa sebagai Siswa Baru." : "Tersimpan.");
  } catch (e) {
    return gagal(pesanError(e));
  }
}

export async function tandaiBerkas(spmbBerkasId: string, status: "sah" | "ditolak" | "menunggu", catatan: string | null, pendaftarId: string): Promise<HasilAksi> {
  try {
    await izinAksi(IZIN);
    if (!UUID.test(spmbBerkasId) || !UUID.test(pendaftarId) || !["sah", "ditolak", "menunggu"].includes(status)) return gagal("Data tidak valid.");
    const db = await supabaseServer();
    const { error } = await db.from("spmb_berkas").update({ status, catatan: status === "ditolak" ? (catatan?.trim().slice(0, 300) || null) : null }).eq("id", spmbBerkasId).eq("pendaftar_id", pendaftarId);
    if (error) return gagal(pesanError(error));
    // Status berkas pendaftar mengikuti: ada yang ditolak → perbaikan; semua sah → lengkap.
    const { data: semua } = await db.from("spmb_berkas").select("status").eq("pendaftar_id", pendaftarId);
    const st = (semua ?? []).map((b) => b.status);
    const baru = st.includes("ditolak") ? "perbaikan" : st.length > 0 && st.every((s) => s === "sah") ? "lengkap" : "menunggu";
    await db.from("spmb_pendaftar").update({ status_berkas: baru }).eq("id", pendaftarId);
    refresh();
    return berhasil("Tersimpan.");
  } catch (e) {
    return gagal(pesanError(e));
  }
}

export async function setDaftarUlang(id: string, sudah: boolean): Promise<HasilAksi> {
  try {
    await izinAksi(IZIN);
    const db = await supabaseServer();
    const { error } = await db.from("spmb_pendaftar").update({ daftar_ulang_pada: sudah ? new Date().toISOString() : null }).eq("id", id);
    if (error) return gagal(pesanError(error));
    refresh();
    return berhasil(sudah ? "Daftar ulang dicatat." : "Daftar ulang dibatalkan.");
  } catch (e) {
    return gagal(pesanError(e));
  }
}

export async function ubahBiodata(id: string, _: HasilAksi, fd: FormData): Promise<HasilAksi> {
  try {
    await izinAksi(IZIN);
    const jalurId = String(fd.get("jalur_id") ?? "");
    if (!UUID.test(jalurId)) return gagal("Pilih jalur pendaftaran.");
    const inti = skemaInti().safeParse(Object.fromEntries(FIELD_INTI.map((f) => [f.nama, String(fd.get(f.nama) ?? "")])));
    if (!inti.success) return gagal(inti.error.issues[0].message);
    const db = await supabaseServer();
    const { data: fields } = await db.from("spmb_field").select("kunci, label, tipe, wajib, pilihan").eq("aktif", true);
    const tambahan = bacaTambahan((fields ?? []).map((f) => ({ ...f, pilihan: (f.pilihan as string[]) ?? [] })) as never, (n) => String(fd.get(n) ?? ""));
    if (tambahan.galat) return gagal(tambahan.galat);
    const { error } = await db.from("spmb_pendaftar").update({ ...inti.data, jalur_id: jalurId, data_tambahan: tambahan.data }).eq("id", id);
    if (error) return gagal(pesanError(error).replace("Data yang sama sudah ada.", "NISN atau NIK ini sudah dipakai pendaftar lain."));
    await catatLog("ubah_biodata_spmb", "spmb_pendaftar", id);
    refresh();
    return berhasil("Biodata disimpan.");
  } catch (e) {
    return gagal(pesanError(e));
  }
}

export async function tambahPendaftar(_: HasilAksi, fd: FormData): Promise<HasilAksi> {
  let idBaru: string | null = null;
  try {
    await izinAksi(IZIN);
    const db = await supabaseServer();
    const { data: ps } = await db.from("pengaturan").select("nilai").eq("kunci", KUNCI_PENGATURAN).maybeSingle();
    const tahun = ((ps?.nilai as { tahun_ajaran?: string } | null)?.tahun_ajaran ?? "").slice(0, 4) || String(new Date().getFullYear());
    const jalurId = String(fd.get("jalur_id") ?? "");
    if (!UUID.test(jalurId)) return gagal("Pilih jalur pendaftaran.");
    const inti = skemaInti().safeParse(Object.fromEntries(FIELD_INTI.map((f) => [f.nama, String(fd.get(f.nama) ?? "")])));
    if (!inti.success) return gagal(inti.error.issues[0].message);
    const { data: fields } = await db.from("spmb_field").select("kunci, label, tipe, wajib, pilihan").eq("aktif", true);
    const tambahan = bacaTambahan((fields ?? []).map((f) => ({ ...f, pilihan: (f.pilihan as string[]) ?? [] })) as never, (n) => String(fd.get(n) ?? ""));
    if (tambahan.galat) return gagal(tambahan.galat);

    const { count } = await db.from("spmb_pendaftar").select("id", { count: "exact", head: true }).like("nomor", `SPMB-${tahun}-%`);
    let urut = (count ?? 0) + 1;
    for (let i = 0; i < 6 && !idBaru; i++, urut++) {
      const { data, error } = await db.from("spmb_pendaftar").insert({ ...inti.data, nomor: `SPMB-${tahun}-${String(urut).padStart(4, "0")}`, jalur_id: jalurId, data_tambahan: tambahan.data }).select("id").single();
      if (!error) { idBaru = data.id; break; }
      if (error.code === "23505" && error.message.includes("nomor")) continue;
      return gagal(pesanError(error).replace("Data yang sama sudah ada.", "NISN atau NIK ini sudah terdaftar."));
    }
    if (!idBaru) return gagal("Nomor pendaftaran bertabrakan. Coba lagi.");
    await catatLog("tambah_pendaftar_spmb", "spmb_pendaftar", idBaru);
  } catch (e) {
    return gagal(pesanError(e));
  }
  redirect(`/dashboard/spmb/${idBaru}?baru=1`);
}

export async function hapusPendaftar(id: string): Promise<HasilAksi> {
  try {
    await izinAksi(IZIN);
    const db = await supabaseServer();
    const { data: berkas } = await db.from("spmb_berkas").select("berkas_id").eq("pendaftar_id", id);
    const { data: p } = await db.from("spmb_pendaftar").select("nama, status").eq("id", id).maybeSingle();
    if (p?.status === "diterima") await db.rpc("spmb_batalkan_siswa", { p_id: id });
    const { error } = await db.from("spmb_pendaftar").delete().eq("id", id);
    if (error) return gagal(pesanError(error));
    for (const b of berkas ?? []) await hapusBerkas(b.berkas_id).catch(() => {});
    await catatLog("hapus_pendaftar_spmb", "spmb_pendaftar", id, { nama: p?.nama });
  } catch (e) {
    return gagal(pesanError(e));
  }
  redirect("/dashboard/spmb");
}

export async function tambahBerkasPanitia(pendaftarId: string, label: string, berkasId: string): Promise<HasilAksi> {
  try {
    await izinAksi(IZIN);
    if (!UUID.test(pendaftarId) || !UUID.test(berkasId) || !label.trim()) return gagal("Data tidak valid.");
    const db = await supabaseServer();
    const { error } = await db.from("spmb_berkas").insert({ pendaftar_id: pendaftarId, label: label.trim().slice(0, 80), berkas_id: berkasId, status: "sah" });
    if (error) return gagal(pesanError(error));
    refresh();
    return berhasil("Berkas ditambahkan.");
  } catch (e) {
    return gagal(pesanError(e));
  }
}

// ---------------- Seleksi ----------------
export async function simpanPenilaian(jalurId: string, _: HasilAksi, fd: FormData): Promise<HasilAksi> {
  try {
    await izinAksi(IZIN);
    const db = await supabaseServer();
    const { data: daftar } = await db.from("spmb_pendaftar").select("id").eq("jalur_id", jalurId);
    const angka = (v: FormDataEntryValue | null) => {
      const s = String(v ?? "").trim().replace(",", ".");
      if (s === "") return null;
      const n = Number(s);
      return Number.isFinite(n) && n >= 0 && n <= 99999 ? n : NaN;
    };
    let ubah = 0;
    for (const p of daftar ?? []) {
      if (!fd.has(`skor_${p.id}`)) continue;
      const skor = angka(fd.get(`skor_${p.id}`)), jarak = angka(fd.get(`jarak_${p.id}`));
      if (Number.isNaN(skor) || Number.isNaN(jarak)) return gagal("Ada skor/jarak yang bukan angka.");
      const { error } = await db.from("spmb_pendaftar").update({ skor, jarak_km: jarak }).eq("id", p.id);
      if (error) return gagal(pesanError(error));
      ubah++;
    }
    refresh();
    return berhasil(`Skor & jarak ${ubah} pendaftar disimpan.`);
  } catch (e) {
    return gagal(pesanError(e));
  }
}

export async function tetapkanOtomatis(jalurId: string, _: HasilAksi, fd: FormData): Promise<HasilAksi> {
  try {
    await izinAksi(IZIN);
    const sisa = fd.get("sisa") === "tidak" ? "tidak_diterima" : "cadangan";
    const db = await supabaseServer();
    const { data: j } = await db.from("spmb_jalur").select("kuota, metode").eq("id", jalurId).maybeSingle();
    if (!j) return gagal("Jalur tidak ditemukan.");
    const { data: semua } = await db.from("spmb_pendaftar").select("id, status, status_berkas, skor, jarak_km, dibuat_pada").eq("jalur_id", jalurId).neq("status", "mundur");
    const layak = urutkanPeringkat((semua ?? []).filter((p) => p.status_berkas === "lengkap") as Peringkat[], j.metode);
    if (layak.length === 0) return gagal("Belum ada pendaftar dengan berkas lengkap di jalur ini.");
    const kuota = j.kuota > 0 ? j.kuota : layak.length;
    let diterima = 0, lain = 0;
    for (const [i, p] of layak.entries()) {
      const baru = i < kuota ? "diterima" : sisa;
      if (p.status !== baru) {
        const { error } = await db.from("spmb_pendaftar").update({ status: baru }).eq("id", p.id);
        if (error) return gagal(pesanError(error));
        await terapkanKeputusan(db, p.id, p.status, baru);
      }
      if (baru === "diterima") diterima++; else lain++;
    }
    await catatLog("seleksi_otomatis_spmb", "spmb_jalur", jalurId, { diterima, lain });
    refresh();
    return berhasil(`${diterima} diterima, ${lain} ${sisa === "cadangan" ? "cadangan" : "tidak diterima"}. Pendaftar yang berkasnya belum lengkap tidak diubah.`);
  } catch (e) {
    return gagal(pesanError(e));
  }
}

export async function naikkanCadangan(jalurId: string): Promise<HasilAksi> {
  try {
    await izinAksi(IZIN);
    const db = await supabaseServer();
    const { data: j } = await db.from("spmb_jalur").select("kuota, metode").eq("id", jalurId).maybeSingle();
    if (!j || j.kuota === 0) return gagal("Jalur ini tanpa batas kuota; tidak ada cadangan yang perlu dinaikkan.");
    const { data: semua } = await db.from("spmb_pendaftar").select("id, status, status_berkas, skor, jarak_km, dibuat_pada").eq("jalur_id", jalurId);
    const terisi = (semua ?? []).filter((p) => p.status === "diterima").length;
    const kosong = j.kuota - terisi;
    if (kosong <= 0) return gagal("Kuota jalur ini masih penuh.");
    const calon = urutkanPeringkat((semua ?? []).filter((p) => p.status === "cadangan" && p.status_berkas === "lengkap") as Peringkat[], j.metode).slice(0, kosong);
    if (calon.length === 0) return gagal("Tidak ada cadangan berkas lengkap yang bisa dinaikkan.");
    for (const p of calon) {
      const { error } = await db.from("spmb_pendaftar").update({ status: "diterima" }).eq("id", p.id);
      if (error) return gagal(pesanError(error));
      await terapkanKeputusan(db, p.id, "cadangan", "diterima");
    }
    refresh();
    return berhasil(`${calon.length} cadangan dinaikkan menjadi diterima.`);
  } catch (e) {
    return gagal(pesanError(e));
  }
}
