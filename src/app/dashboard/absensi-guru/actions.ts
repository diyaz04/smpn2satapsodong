"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { izinAksi } from "@/lib/auth";
import { berhasil, gagal, pesanError, type HasilAksi } from "@/lib/aksi";
import { hapusDariCloudinary } from "@/lib/cloudinary/server";
import { catatLog } from "@/lib/log";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { supabaseServer } from "@/lib/supabase/server";
import { jarakMeter, menitDariJam, tandaCuriga, tentukanStatus, waktuWib } from "@/lib/absensi/hitung";
import { bacaAbsensi, KUNCI_ABSENSI, skemaAbsensi } from "@/lib/absensi/pengaturan";
import { buatBatchToken, periksaToken } from "@/lib/absensi/token";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TANGGAL = /^\d{4}-\d{2}-\d{2}$/;

// ---------------- Kiosk ----------------
/** Token QR untuk 20 menit ke depan; kiosk memutarnya sendiri sehingga tahan putus internet singkat. */
export async function ambilTokenKiosk() {
  await izinAksi("absensi_guru.atur");
  return buatBatchToken(Date.now(), 40);
}

// ---------------- Absen oleh guru ----------------
export type HasilAbsen = { ok: boolean; pesan: string; jenis?: "masuk" | "pulang"; status?: string; jam?: string };

const skemaAbsen = z.object({
  token: z.string().min(5).max(40),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  akurasi: z.number().min(0).max(100000),
  selfie_id: z.string().regex(UUID).nullable(),
  perangkat: z.string().regex(/^[A-Za-z0-9_-]{8,64}$/),
});

async function buangSelfie(id: string | null) {
  if (!id) return;
  try {
    const db = supabaseAdmin();
    const { data: b } = await db.from("berkas").select("public_id, resource_type, tipe_akses").eq("id", id).maybeSingle();
    if (!b) return;
    await db.from("berkas").delete().eq("id", id);
    await hapusDariCloudinary(b.public_id, b.resource_type, b.tipe_akses).catch(() => {});
  } catch {
    // dibiarkan: pembersih harian akan menyapu sisa selfie lama
  }
}

/**
 * Langkah akhir absen. Server memeriksa SEMUA syarat (QR masih berlaku, di dalam radius,
 * hari kerja, selfie milik sendiri); browser hanya mengirim data mentah.
 */
export async function catatAbsen(masukan: unknown): Promise<HasilAbsen> {
  try {
    const p = await izinAksi("absensi_guru.absen");
    const cek = skemaAbsen.safeParse(masukan);
    if (!cek.success) return { ok: false, pesan: "Data absen tidak lengkap. Ulangi dari awal." };
    const m = cek.data;

    const db = supabaseAdmin();
    const { data: pg } = await db.from("pengaturan").select("nilai").eq("kunci", KUNCI_ABSENSI).maybeSingle();
    const set = bacaAbsensi(pg?.nilai);
    if (!set.aktif) return { ok: false, pesan: "Absensi guru belum diaktifkan oleh admin." };
    if (set.lat === null || set.lng === null) return { ok: false, pesan: "Titik lokasi sekolah belum diatur oleh admin." };

    const sekarang = new Date();
    const t = periksaToken(m.token, sekarang.getTime());
    if (!t.sah) return { ok: false, pesan: t.alasan ?? "Kode QR tidak sah." };

    const w = waktuWib(sekarang);
    if (!set.hari_kerja.includes(w.hari)) return { ok: false, pesan: "Hari ini bukan hari kerja sekolah." };
    const { data: libur } = await db.from("hari_libur").select("keterangan").lte("mulai", w.tanggal).gte("selesai", w.tanggal).limit(1);
    if (libur?.length) return { ok: false, pesan: `Hari ini libur: ${libur[0].keterangan}.` };

    const jarak = jarakMeter(set.lat, set.lng, m.lat, m.lng);
    if (jarak > set.radius_m) {
      return { ok: false, pesan: `Anda berada ${jarak} m dari sekolah, di luar radius ${set.radius_m} m. Dekati sekolah lalu coba lagi.` };
    }

    if (set.wajib_selfie) {
      if (!m.selfie_id) return { ok: false, pesan: "Selfie wajib. Ambil foto dulu." };
    }
    if (m.selfie_id) {
      // Selfie harus milik sendiri, baru (≤ 15 menit), dan belum dipakai absen lain.
      const { data: b } = await db.from("berkas").select("diunggah_oleh, folder, dibuat_pada").eq("id", m.selfie_id).maybeSingle();
      const baru = b ? Date.now() - new Date(b.dibuat_pada).getTime() <= 15 * 60 * 1000 : false;
      const { count: dipakai } = await db.from("absensi_guru").select("id", { count: "exact", head: true }).or(`masuk_selfie_id.eq.${m.selfie_id},pulang_selfie_id.eq.${m.selfie_id}`);
      if (!b || b.diunggah_oleh !== p.id || !String(b.folder).endsWith("/privat/selfie-absen") || !baru || dipakai) {
        return { ok: false, pesan: "Selfie tidak valid atau sudah lama. Ambil selfie ulang." };
      }
    }

    // Perangkat yang sama dipakai akun lain hari ini → penanda audit (bukan penolakan).
    const { data: lain } = await db.from("absensi_guru").select("id").eq("tanggal", w.tanggal).eq("perangkat", m.perangkat).neq("profil_id", p.id).limit(1);
    const curiga = tandaCuriga({ jarakM: jarak, radiusM: set.radius_m, akurasiM: Math.round(m.akurasi), perangkatDipakaiLain: Boolean(lain?.length) });

    const { data: ada } = await db.from("absensi_guru").select("id, masuk_pada, pulang_pada, curiga, status, sumber").eq("profil_id", p.id).eq("tanggal", w.tanggal).maybeSingle();
    const jam = sekarang.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" });
    const bagian = {
      lat: m.lat, lng: m.lng, jarak_m: jarak, akurasi_m: Math.round(m.akurasi), selfie_id: m.selfie_id,
    };

    if (!ada || !ada.masuk_pada) {
      // ---- ABSEN MASUK ----
      let mulai = set.jam_masuk;
      const { data: guru } = await db.from("guru").select("id").eq("profil_id", p.id).maybeSingle();
      if (guru) {
        const { data: sem } = await db.from("semester").select("id").eq("aktif", true).maybeSingle();
        if (sem) {
          const { data: jd } = await db.from("jadwal").select("jam_mulai").eq("semester_id", sem.id).eq("guru_id", guru.id).eq("hari", w.hari).order("jam_mulai").limit(1);
          if (jd?.[0]?.jam_mulai) mulai = String(jd[0].jam_mulai).slice(0, 5);
        }
      }
      const status = tentukanStatus(w.menit, mulai, set.toleransi_menit);
      const baris = {
        profil_id: p.id, tanggal: w.tanggal, status, sumber: "qr" as const,
        masuk_pada: sekarang.toISOString(), masuk_lat: bagian.lat, masuk_lng: bagian.lng, masuk_jarak_m: bagian.jarak_m,
        masuk_akurasi_m: bagian.akurasi_m, masuk_selfie_id: bagian.selfie_id,
        perangkat: m.perangkat, curiga, dicatat_oleh: p.id,
      };
      const { error } = ada
        ? await db.from("absensi_guru").update(baris).eq("id", ada.id)
        : await db.from("absensi_guru").insert(baris);
      if (error) throw error;
      await catatLog("absen_masuk", "absensi_guru", undefined, { status, jarak });
      refresh();
      return {
        ok: true, jenis: "masuk", status, jam,
        pesan: status === "hadir" ? `Absen masuk tercatat pukul ${jam}. Selamat bekerja!` : `Absen masuk tercatat pukul ${jam} (terlambat; jadwal pertama ${mulai}).`,
      };
    }

    // ---- ABSEN PULANG ----
    const gabung = Array.from(new Set([...(ada.curiga ?? []), ...curiga]));
    const { error } = await db.from("absensi_guru").update({
      pulang_pada: sekarang.toISOString(), pulang_lat: bagian.lat, pulang_lng: bagian.lng, pulang_jarak_m: bagian.jarak_m,
      pulang_akurasi_m: bagian.akurasi_m, pulang_selfie_id: bagian.selfie_id, curiga: gabung,
    }).eq("id", ada.id);
    if (error) throw error;
    await catatLog("absen_pulang", "absensi_guru", ada.id, { jarak });
    refresh();
    return { ok: true, jenis: "pulang", status: ada.status, jam, pesan: `Absen pulang tercatat pukul ${jam}. Hati-hati di jalan!` };
  } catch (e) {
    return { ok: false, pesan: pesanError(e) };
  }
}

// ---------------- Izin / sakit / dinas ----------------
const skemaIzin = z.object({
  jenis: z.enum(["izin", "sakit", "dinas"]),
  mulai: z.string().regex(TANGGAL, "Tanggal mulai tidak valid"),
  selesai: z.string().regex(TANGGAL, "Tanggal selesai tidak valid"),
  alasan: z.string().trim().min(3, "Alasan minimal 3 karakter").max(500),
  berkas_id: z.string().regex(UUID).nullable(),
});

export async function ajukanIzin(_: HasilAksi, fd: FormData): Promise<HasilAksi> {
  try {
    const p = await izinAksi("absensi_guru.absen");
    const berkas = String(fd.get("berkas_id") ?? "");
    const cek = skemaIzin.safeParse({
      jenis: fd.get("jenis"), mulai: fd.get("mulai"), selesai: fd.get("selesai") || fd.get("mulai"),
      alasan: fd.get("alasan"), berkas_id: berkas || null,
    });
    if (!cek.success) return gagal(cek.error.issues[0].message);
    if (cek.data.selesai < cek.data.mulai) return gagal("Tanggal selesai tidak boleh sebelum tanggal mulai.");
    const db = await supabaseServer();
    const { error } = await db.from("izin_guru").insert({ ...cek.data, profil_id: p.id });
    if (error) return gagal(pesanError(error));
    await catatLog("ajukan_izin_guru", "izin_guru", undefined, { jenis: cek.data.jenis });
    refresh();
    return berhasil("Pengajuan terkirim. Menunggu persetujuan.");
  } catch (e) {
    return gagal(pesanError(e));
  }
}

export async function batalkanIzin(id: string): Promise<HasilAksi> {
  try {
    await izinAksi("absensi_guru.absen");
    if (!UUID.test(id)) return gagal("Data tidak valid.");
    const db = await supabaseServer();
    const { error, count } = await db.from("izin_guru").delete({ count: "exact" }).eq("id", id).eq("status", "menunggu");
    if (error || !count) return gagal("Pengajuan tidak bisa dibatalkan (mungkin sudah diproses).");
    refresh();
    return berhasil("Pengajuan dibatalkan.");
  } catch (e) {
    return gagal(pesanError(e));
  }
}

export async function prosesIzin(id: string, setuju: boolean, catatan: string): Promise<HasilAksi> {
  try {
    const p = await izinAksi("absensi_guru.setujui");
    if (!UUID.test(id)) return gagal("Data tidak valid.");
    const db = await supabaseServer();
    const { error, count } = await db.from("izin_guru")
      .update({ status: setuju ? "disetujui" : "ditolak", catatan_pemroses: catatan.trim().slice(0, 300) || null, diproses_oleh: p.id, diproses_pada: new Date().toISOString() }, { count: "exact" })
      .eq("id", id).eq("status", "menunggu");
    if (error || !count) return gagal("Pengajuan sudah diproses atau tidak ditemukan.");
    await catatLog(setuju ? "setujui_izin_guru" : "tolak_izin_guru", "izin_guru", id);
    refresh();
    return berhasil(setuju ? "Pengajuan disetujui." : "Pengajuan ditolak.");
  } catch (e) {
    return gagal(pesanError(e));
  }
}

// ---------------- Pengaturan & mode darurat ----------------
export async function simpanPengaturanAbsensi(_: HasilAksi, fd: FormData): Promise<HasilAksi> {
  try {
    await izinAksi("absensi_guru.atur");
    const angka = (k: string) => { const v = String(fd.get(k) ?? "").replace(",", ".").trim(); return v === "" ? null : Number(v); };
    const hari = fd.getAll("hari_kerja").map(Number).filter((n) => n >= 1 && n <= 7);
    const cek = skemaAbsensi.safeParse({
      aktif: fd.get("aktif") === "on",
      lat: angka("lat"), lng: angka("lng"),
      radius_m: Number(fd.get("radius_m")), toleransi_menit: Number(fd.get("toleransi_menit")),
      jam_masuk: String(fd.get("jam_masuk") ?? ""), jam_pulang: String(fd.get("jam_pulang") ?? ""),
      hari_kerja: hari,
      wajib_selfie: fd.get("wajib_selfie") === "on", wajib_pulang: fd.get("wajib_pulang") === "on",
    });
    if (!cek.success) return gagal(cek.error.issues[0].message);
    if (cek.data.aktif && (cek.data.lat === null || cek.data.lng === null)) return gagal("Isi titik lokasi sekolah sebelum mengaktifkan absensi.");
    if (Number.isNaN(cek.data.radius_m) || menitDariJam(cek.data.jam_pulang) <= menitDariJam(cek.data.jam_masuk)) return gagal("Jam pulang harus setelah jam masuk.");
    const db = await supabaseServer();
    const { data: lama } = await db.from("pengaturan").select("nilai").eq("kunci", KUNCI_ABSENSI).maybeSingle();
    const sebelumnya = bacaAbsensi(lama?.nilai).berlaku_sejak;
    // Tanggal mulai dihitung: dipertahankan, atau hari ini saat pertama kali diaktifkan.
    cek.data.berlaku_sejak = sebelumnya || (cek.data.aktif ? waktuWib(new Date()).tanggal : "");
    const { error } = await db.from("pengaturan").upsert({ kunci: KUNCI_ABSENSI, nilai: cek.data }, { onConflict: "kunci" });
    if (error) return gagal(pesanError(error));
    await catatLog("ubah_pengaturan_absensi", "pengaturan", KUNCI_ABSENSI);
    refresh();
    return berhasil("Pengaturan absensi disimpan.");
  } catch (e) {
    return gagal(pesanError(e));
  }
}

/** Mode darurat: admin mencatat absensi guru secara manual (HP rusak, kiosk mati, dll.). */
export async function catatManual(_: HasilAksi, fd: FormData): Promise<HasilAksi> {
  try {
    const p = await izinAksi("absensi_guru.atur");
    const profil = String(fd.get("profil_id") ?? "");
    const tanggal = String(fd.get("tanggal") ?? "");
    const status = String(fd.get("status") ?? "");
    const catatan = String(fd.get("catatan") ?? "").trim().slice(0, 300);
    if (!UUID.test(profil) || !TANGGAL.test(tanggal)) return gagal("Pilih guru dan tanggal.");
    if (!["hadir", "terlambat", "izin", "sakit", "dinas", "alpa"].includes(status)) return gagal("Status tidak valid.");
    if (!catatan) return gagal("Isi alasan pencatatan manual (untuk audit).");
    const db = supabaseAdmin();
    const jamMasuk = String(fd.get("jam_masuk") ?? "");
    const masuk = /^([01]\d|2[0-3]):[0-5]\d$/.test(jamMasuk) && (status === "hadir" || status === "terlambat")
      ? new Date(`${tanggal}T${jamMasuk}:00+07:00`).toISOString() : null;
    const { error } = await db.from("absensi_guru").upsert(
      { profil_id: profil, tanggal, status, sumber: "manual", masuk_pada: masuk, curiga: ["manual"], catatan, dicatat_oleh: p.id },
      { onConflict: "profil_id,tanggal" },
    );
    if (error) return gagal(pesanError(error));
    await catatLog("absensi_manual", "absensi_guru", undefined, { profil, tanggal, status });
    refresh();
    return berhasil("Absensi manual dicatat.");
  } catch (e) {
    return gagal(pesanError(e));
  }
}

export async function hapusAbsensi(id: string): Promise<HasilAksi> {
  try {
    await izinAksi("absensi_guru.atur");
    if (!UUID.test(id)) return gagal("Data tidak valid.");
    const db = supabaseAdmin();
    const { data: a } = await db.from("absensi_guru").select("masuk_selfie_id, pulang_selfie_id").eq("id", id).maybeSingle();
    await db.from("absensi_guru").delete().eq("id", id);
    await buangSelfie(a?.masuk_selfie_id ?? null);
    await buangSelfie(a?.pulang_selfie_id ?? null);
    await catatLog("hapus_absensi_guru", "absensi_guru", id);
    refresh();
    return berhasil("Absensi dihapus.");
  } catch (e) {
    return gagal(pesanError(e));
  }
}
