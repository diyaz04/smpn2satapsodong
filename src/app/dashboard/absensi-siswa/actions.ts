"use server";

import { refresh } from "next/cache";
import { izinAksi, punya, type Pengguna } from "@/lib/auth";
import { berhasil, gagal, pesanError, type HasilAksi } from "@/lib/aksi";
import { tautanPrivat } from "@/lib/cloudinary/server";
import { catatLog } from "@/lib/log";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { menitDariJam, waktuWib } from "@/lib/absensi/hitung";
import { keputusanScan } from "@/lib/absensi-siswa/hitung";
import { bacaKode, buatKode } from "@/lib/absensi-siswa/kode";
import { bacaAbsensiSiswa, KUNCI_ABSENSI_SISWA, skemaAbsensiSiswa, skemaHari } from "@/lib/absensi-siswa/pengaturan";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TANGGAL = /^\d{4}-\d{2}-\d{2}$/;
type Admin = ReturnType<typeof supabaseAdmin>;

/** Kelas aktif (tahun ajaran aktif) seorang siswa beserta wali kelasnya. */
async function kelasAktif(db: Admin, siswaId: string) {
  const { data: ang } = await db.from("anggota_kelas").select("kelas_id, tahun_ajaran_id").eq("siswa_id", siswaId);
  const { data: ta } = await db.from("tahun_ajaran").select("id").eq("aktif", true).maybeSingle();
  const a = (ang ?? []).find((r) => r.tahun_ajaran_id === ta?.id);
  if (!a) return null;
  const { data: k } = await db.from("kelas").select("id, nama, wali_kelas_id").eq("id", a.kelas_id).maybeSingle();
  return k ? { id: k.id, nama: k.nama, wali: k.wali_kelas_id } : null;
}

/** Wali kelas siswa itu, atau pengatur absensi siswa. */
async function bolehKelolaSiswa(p: Pengguna, db: Admin, siswaId: string) {
  if (punya(p, "absensi_siswa.atur")) return { kelas: await kelasAktif(db, siswaId) };
  const k = await kelasAktif(db, siswaId);
  if (k?.wali === p.id) return { kelas: k };
  throw new Error("Anda bukan wali kelas siswa ini.");
}

async function pengaturan(db: Admin) {
  const { data } = await db.from("pengaturan").select("nilai").eq("kunci", KUNCI_ABSENSI_SISWA).maybeSingle();
  return bacaAbsensiSiswa(data?.nilai);
}

// ---------------- Scanner ----------------
export type HasilScan = {
  ok: boolean;
  tipe: "masuk" | "pulang" | "sudah" | "tolak" | "tidak_dikenal";
  pesan: string;
  nama?: string; kelas?: string; status?: string; jam?: string; fotoUrl?: string | null;
};

async function prosesScan(db: Admin, masukan: string, waktu: Date, petugas: string): Promise<HasilScan> {
  const kode = bacaKode(masukan);
  if (!kode) return { ok: false, tipe: "tidak_dikenal", pesan: "Kode tidak dikenali. Pastikan memindai kartu siswa." };
  const { data: kartu } = await db.from("kartu_siswa").select("siswa:siswa_id(id, nama, status, foto:berkas!siswa_foto_berkas_id_fkey(public_id, resource_type, format))").eq("kode", kode).eq("aktif", true).maybeSingle();
  const s = (kartu as unknown as { siswa: { id: string; nama: string; status: string; foto: { public_id: string; resource_type: string; format: string | null } | null } } | null)?.siswa;
  if (!s) return { ok: false, tipe: "tidak_dikenal", pesan: "Kartu tidak dikenal atau sudah dinonaktifkan (kartu lama setelah cetak ulang)." };
  if (s.status !== "aktif") return { ok: false, tipe: "tolak", nama: s.nama, pesan: `${s.nama} berstatus “${s.status}”, bukan siswa aktif.` };

  const set = await pengaturan(db);
  if (!set.aktif) return { ok: false, tipe: "tolak", nama: s.nama, pesan: "Absensi siswa belum diaktifkan." };
  const w = waktuWib(waktu);
  const { data: libur } = await db.from("hari_libur").select("keterangan").lte("mulai", w.tanggal).gte("selesai", w.tanggal).limit(1);
  if (libur?.length) return { ok: false, tipe: "tolak", nama: s.nama, pesan: `Hari ini libur: ${libur[0].keterangan}.` };

  const kelas = await kelasAktif(db, s.id);
  const { data: ada } = await db.from("absensi_siswa").select("id, status, masuk_pada, pulang_pada").eq("siswa_id", s.id).eq("tanggal", w.tanggal).maybeSingle();
  const hari = set.hari[String(w.hari)];
  const k = keputusanScan(w.menit, hari, ada);
  const jam = waktu.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" });
  let foto: string | null = null;
  if (s.foto) { try { foto = tautanPrivat(s.foto.public_id, s.foto.resource_type, s.foto.format, 2); } catch { foto = null; } }
  const dasar = { nama: s.nama, kelas: kelas?.nama, fotoUrl: foto, jam };

  if (k.aksi === "tolak") return { ok: false, tipe: "tolak", ...dasar, pesan: k.pesan };
  if (k.aksi === "sudah") return { ok: true, tipe: "sudah", ...dasar, status: ada?.status, pesan: k.pesan };

  if (k.aksi === "masuk") {
    const baris = { siswa_id: s.id, tanggal: w.tanggal, kelas_id: kelas?.id ?? null, status: k.status, masuk_pada: waktu.toISOString(), sumber: "scan" as const, dicatat_oleh: petugas };
    const { error } = ada ? await db.from("absensi_siswa").update(baris).eq("id", ada.id) : await db.from("absensi_siswa").insert(baris);
    if (error) {
      if (error.code === "23505") return { ok: true, tipe: "sudah", ...dasar, pesan: "Sudah tercatat." };
      throw error;
    }
    return { ok: true, tipe: "masuk", ...dasar, status: k.status, pesan: k.status === "hadir" ? "Selamat datang!" : "Terlambat — tetap dicatat hadir terlambat." };
  }
  const { error } = await db.from("absensi_siswa").update({ pulang_pada: waktu.toISOString() }).eq("id", ada!.id);
  if (error) throw error;
  return { ok: true, tipe: "pulang", ...dasar, status: ada!.status, pesan: "Hati-hati di jalan!" };
}

export async function catatScan(masukan: string): Promise<HasilScan> {
  try {
    const p = await izinAksi("absensi_siswa.piket", "absensi_siswa.atur");
    return await prosesScan(supabaseAdmin(), String(masukan).slice(0, 60), new Date(), p.id);
  } catch (e) {
    return { ok: false, tipe: "tolak", pesan: pesanError(e) };
  }
}

/** Sinkron scan yang tersimpan saat internet putus. Waktu asli dari laptop dipakai (maks 36 jam lalu). */
export async function sinkronScan(daftar: { kode: string; waktu: string }[]): Promise<{ sukses: number; ditolak: number; hasil: string[] }> {
  const p = await izinAksi("absensi_siswa.piket", "absensi_siswa.atur");
  const db = supabaseAdmin();
  let sukses = 0, ditolak = 0;
  const hasil: string[] = [];
  for (const it of daftar.slice(0, 300)) {
    const t = new Date(it.waktu);
    if (Number.isNaN(t.getTime()) || t.getTime() > Date.now() + 120000 || t.getTime() < Date.now() - 36 * 3600 * 1000) { ditolak++; continue; }
    try {
      const h = await prosesScan(db, String(it.kode).slice(0, 60), t, p.id);
      if (h.ok) sukses++; else { ditolak++; if (h.nama) hasil.push(`${h.nama}: ${h.pesan}`); }
    } catch { ditolak++; }
  }
  refresh();
  return { sukses, ditolak, hasil: hasil.slice(0, 20) };
}

// ---------------- Wali kelas / piket ----------------
export async function tandaiSiswa(siswaId: string, tanggal: string, status: string, catatan: string): Promise<HasilAksi> {
  try {
    const p = await izinAksi("dashboard.lihat");
    if (!UUID.test(siswaId) || !TANGGAL.test(tanggal)) return gagal("Data tidak valid.");
    if (!["hadir", "terlambat", "izin", "sakit", "alpa"].includes(status)) return gagal("Status tidak valid.");
    const db = supabaseAdmin();
    const { kelas } = await bolehKelolaSiswa(p, db, siswaId);
    if (tanggal > waktuWib(new Date()).tanggal) return gagal("Tidak bisa mencatat untuk tanggal yang belum tiba.");
    const { error } = await db.from("absensi_siswa").upsert(
      {
        siswa_id: siswaId, tanggal, kelas_id: kelas?.id ?? null, status, sumber: "wali", catatan: catatan.trim().slice(0, 200) || null, dicatat_oleh: p.id,
        // Izin/sakit/alpa tidak punya jam masuk/pulang; hadir/terlambat mempertahankan jam yang sudah ada.
        ...(["hadir", "terlambat"].includes(status) ? {} : { masuk_pada: null, pulang_pada: null }),
      },
      { onConflict: "siswa_id,tanggal" },
    );
    if (error) return gagal(pesanError(error));
    await catatLog("absensi_siswa_wali", "absensi_siswa", siswaId, { tanggal, status });
    refresh();
    return berhasil("Tersimpan.");
  } catch (e) {
    return gagal(pesanError(e));
  }
}

/** Guru piket mencatat siswa yang datang lewat batas scan sebagai terlambat. */
export async function catatTerlambatPiket(siswaId: string): Promise<HasilAksi> {
  try {
    const p = await izinAksi("absensi_siswa.piket", "absensi_siswa.atur");
    if (!UUID.test(siswaId)) return gagal("Data tidak valid.");
    const db = supabaseAdmin();
    const w = waktuWib(new Date());
    const { data: ada } = await db.from("absensi_siswa").select("id, masuk_pada").eq("siswa_id", siswaId).eq("tanggal", w.tanggal).maybeSingle();
    if (ada?.masuk_pada) return gagal("Siswa ini sudah tercatat masuk hari ini.");
    const kelas = await kelasAktif(db, siswaId);
    const baris = { siswa_id: siswaId, tanggal: w.tanggal, kelas_id: kelas?.id ?? null, status: "terlambat", masuk_pada: new Date().toISOString(), sumber: "piket" as const, dicatat_oleh: p.id };
    const { error } = ada ? await db.from("absensi_siswa").update(baris).eq("id", ada.id) : await db.from("absensi_siswa").insert(baris);
    if (error) return gagal(pesanError(error));
    await catatLog("absensi_siswa_piket", "absensi_siswa", siswaId);
    refresh();
    return berhasil("Dicatat terlambat.");
  } catch (e) {
    return gagal(pesanError(e));
  }
}

export async function koreksiPulang(siswaId: string, tanggal: string, jam: string): Promise<HasilAksi> {
  try {
    const p = await izinAksi("dashboard.lihat");
    if (!UUID.test(siswaId) || !TANGGAL.test(tanggal) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(jam)) return gagal("Data tidak valid.");
    const db = supabaseAdmin();
    await bolehKelolaSiswa(p, db, siswaId);
    const { data: ada } = await db.from("absensi_siswa").select("id, masuk_pada, status").eq("siswa_id", siswaId).eq("tanggal", tanggal).maybeSingle();
    if (!ada || !["hadir", "terlambat"].includes(ada.status)) return gagal("Siswa belum tercatat hadir pada tanggal itu.");
    const pulang = new Date(`${tanggal}T${jam}:00+07:00`);
    if (ada.masuk_pada && pulang <= new Date(ada.masuk_pada)) return gagal("Jam pulang harus setelah jam masuk.");
    const { error } = await db.from("absensi_siswa").update({ pulang_pada: pulang.toISOString(), dicatat_oleh: p.id }).eq("id", ada.id);
    if (error) return gagal(pesanError(error));
    await catatLog("koreksi_pulang_siswa", "absensi_siswa", siswaId, { tanggal });
    refresh();
    return berhasil("Jam pulang dikoreksi.");
  } catch (e) {
    return gagal(pesanError(e));
  }
}

// ---------------- Kartu ----------------
async function kartuUntuk(db: Admin, siswaIds: string[], petugas: string, cetakUlang: boolean) {
  let dibuat = 0;
  for (const id of siswaIds) {
    const { data: aktif } = await db.from("kartu_siswa").select("id").eq("siswa_id", id).eq("aktif", true).maybeSingle();
    if (aktif && !cetakUlang) continue;
    if (aktif) await db.from("kartu_siswa").update({ aktif: false, dicabut_pada: new Date().toISOString() }).eq("id", aktif.id);
    const { error } = await db.from("kartu_siswa").insert({ siswa_id: id, kode: buatKode(), dibuat_oleh: petugas });
    if (error) throw error;
    dibuat++;
  }
  return dibuat;
}

export async function buatKartuKelas(kelasId: string): Promise<HasilAksi> {
  try {
    const p = await izinAksi("absensi_siswa.atur");
    if (!UUID.test(kelasId)) return gagal("Kelas tidak valid.");
    const db = supabaseAdmin();
    const { data } = await db.from("anggota_kelas").select("siswa_id, siswa:siswa_id(status)").eq("kelas_id", kelasId);
    const ids = ((data ?? []) as unknown as { siswa_id: string; siswa: { status: string } }[]).filter((r) => r.siswa?.status === "aktif").map((r) => r.siswa_id);
    const n = await kartuUntuk(db, ids, p.id, false);
    await catatLog("buat_kartu_siswa", "kelas", kelasId, { jumlah: n });
    refresh();
    return berhasil(n ? `${n} kartu baru dibuat.` : "Semua siswa kelas ini sudah punya kartu aktif.");
  } catch (e) {
    return gagal(pesanError(e));
  }
}

export async function cetakUlangKartu(siswaId: string): Promise<HasilAksi> {
  try {
    const p = await izinAksi("absensi_siswa.atur");
    if (!UUID.test(siswaId)) return gagal("Data tidak valid.");
    await kartuUntuk(supabaseAdmin(), [siswaId], p.id, true);
    await catatLog("cetak_ulang_kartu", "siswa", siswaId);
    refresh();
    return berhasil("Kode baru dibuat. Kartu lama langsung tidak berlaku — cetak kartu barunya.");
  } catch (e) {
    return gagal(pesanError(e));
  }
}

// ---------------- Pengaturan ----------------
export async function simpanPengaturanSiswa(_: HasilAksi, fd: FormData): Promise<HasilAksi> {
  try {
    const p = await izinAksi("absensi_siswa.atur");
    const hari: Record<string, unknown> = {};
    for (const h of [1, 2, 3, 4, 5, 6, 7]) {
      const c = skemaHari.safeParse({
        aktif: fd.get(`aktif_${h}`) === "on",
        masuk_mulai: String(fd.get(`masuk_mulai_${h}`) ?? ""), tepat: String(fd.get(`tepat_${h}`) ?? ""),
        tutup: String(fd.get(`tutup_${h}`) ?? ""), pulang: String(fd.get(`pulang_${h}`) ?? ""),
      });
      if (!c.success) return gagal(`Jam hari ke-${h}: ${c.error.issues[0].message}`);
      const m = c.data;
      if (m.aktif && !(menitDariJam(m.masuk_mulai) < menitDariJam(m.tepat) && menitDariJam(m.tepat) <= menitDariJam(m.tutup) && menitDariJam(m.tutup) < menitDariJam(m.pulang))) {
        return gagal(`Urutan jam hari ke-${h} harus: mulai < tepat waktu ≤ batas masuk < pulang.`);
      }
      hari[String(h)] = m;
    }
    const db = supabaseAdmin();
    const lama = await pengaturan(db);
    const cek = skemaAbsensiSiswa.safeParse({
      aktif: fd.get("aktif") === "on", ambang_alpa: Number(fd.get("ambang_alpa")), hari,
      berlaku_sejak: lama.berlaku_sejak || (fd.get("aktif") === "on" ? waktuWib(new Date()).tanggal : ""),
    });
    if (!cek.success) return gagal(cek.error.issues[0].message);
    const { error } = await db.from("pengaturan").upsert({ kunci: KUNCI_ABSENSI_SISWA, nilai: cek.data, diubah_oleh: p.id }, { onConflict: "kunci" });
    if (error) return gagal(pesanError(error));
    await catatLog("ubah_pengaturan_absensi_siswa", "pengaturan", KUNCI_ABSENSI_SISWA);
    refresh();
    return berhasil("Pengaturan absensi siswa disimpan.");
  } catch (e) {
    return gagal(pesanError(e));
  }
}
