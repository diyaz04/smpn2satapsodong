"use server";

import { aturan } from "@/lib/cloudinary/jenis";
import { cloudinarySiap, folderPenuh, hapusDariCloudinary, infoBerkas, tandaTanganUnggah } from "@/lib/cloudinary/server";
import type { BerkasTersimpan } from "@/lib/berkas/actions";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { bacaPengaturan, statusPeriode, sudahDiumumkan } from "@/lib/spmb/pengaturan";
import { ambilSpmbSegar, izinkanLaju, nomorBerikut, PESAN_LAJU } from "@/lib/spmb/server";
import type { HasilDaftar, HasilStatus, StatusPendaftar } from "@/lib/spmb/tipe";
import { bacaTambahan, skemaInti, syaratUntukJalur } from "@/lib/spmb/validasi";
import { FIELD_INTI } from "@/lib/spmb/inti";

const JENIS = "berkas_spmb";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// ---------- Unggah berkas oleh calon pendaftar (tanpa login) ----------

export async function mintaTandaTanganSpmb(jenis: string) {
  if (jenis !== JENIS) throw new Error("Jenis unggahan tidak dikenal.");
  if (!cloudinarySiap()) throw new Error("Penyimpanan berkas belum diatur. Hubungi panitia.");
  if (!(await izinkanLaju("unggah", 40, 60))) throw new Error(PESAN_LAJU);
  return tandaTanganUnggah(aturan(JENIS)!);
}

export async function simpanBerkasSpmb(
  jenis: string,
  unggahan: { public_id: string; resource_type: string; type: string; original_filename?: string },
): Promise<BerkasTersimpan> {
  if (jenis !== JENIS) throw new Error("Jenis unggahan tidak dikenal.");
  const a = aturan(JENIS)!;
  const folder = folderPenuh(a);
  if (!unggahan.public_id.startsWith(folder + "/") || unggahan.type !== a.akses) throw new Error("Berkas tidak valid.");

  const info = await infoBerkas(unggahan.public_id, unggahan.resource_type, a.akses);
  const terlaluBesar = info.bytes > a.maksMB * 1024 * 1024;
  const formatSalah = info.format ? !a.formats.includes(info.format.toLowerCase()) : info.resource_type !== "raw";
  if (terlaluBesar || formatSalah) {
    await hapusDariCloudinary(info.public_id, info.resource_type, a.akses);
    throw new Error(terlaluBesar ? `Ukuran berkas melebihi ${a.maksMB} MB.` : "Format berkas tidak diizinkan (JPG, PNG, WEBP, atau PDF).");
  }
  const { data, error } = await supabaseAdmin()
    .from("berkas")
    .insert({
      public_id: info.public_id, resource_type: info.resource_type, tipe_akses: a.akses, format: info.format ?? null,
      bytes: info.bytes, lebar: info.width ?? null, tinggi: info.height ?? null,
      nama_asli: unggahan.original_filename?.slice(0, 200) ?? null, folder, url: null, diunggah_oleh: null,
    })
    .select("id, nama_asli")
    .single();
  if (error) {
    await hapusDariCloudinary(info.public_id, info.resource_type, a.akses);
    throw new Error("Gagal mencatat berkas.");
  }
  return { id: data.id, url: null, nama: data.nama_asli, privat: true };
}

// ---------- Cek NISN ganda ----------

export async function cekNisnSpmb(nisn: string): Promise<{ ada: boolean }> {
  if (!/^\d{10}$/.test(nisn)) return { ada: false };
  if (!(await izinkanLaju("nisn", 40, 10))) return { ada: false };
  const { count } = await supabaseAdmin().from("spmb_pendaftar").select("id", { count: "exact", head: true }).eq("nisn", nisn).neq("status", "mundur");
  return { ada: (count ?? 0) > 0 };
}

// ---------- Pendaftaran ----------

export async function daftarSpmb(_: HasilDaftar, fd: FormData): Promise<HasilDaftar> {
  const gagal = (pesan: string): HasilDaftar => ({ ok: false, pesan });
  try {
    if (!(await izinkanLaju("daftar", 6, 60))) return gagal(PESAN_LAJU);
    // Kolom jebakan: tersembunyi bagi manusia, robot biasanya mengisinya. Pura-pura berhasil agar robot tidak belajar.
    if (String(fd.get("situs_web") ?? "") !== "") return { ok: true, pesan: "Pendaftaran berhasil dikirim." };

    const spmb = await ambilSpmbSegar();
    if (statusPeriode(spmb.pengaturan, new Date()) !== "buka") return gagal("Pendaftaran SPMB sedang tidak dibuka.");

    const jalurId = String(fd.get("jalur_id") ?? "");
    const jalur = spmb.jalur.find((j) => j.id === jalurId);
    if (!jalur) return gagal("Pilih jalur pendaftaran.");

    const inti = skemaInti().safeParse(Object.fromEntries(FIELD_INTI.map((f) => [f.nama, String(fd.get(f.nama) ?? "")])));
    if (!inti.success) return gagal(inti.error.issues[0].message);
    const tambahan = bacaTambahan(spmb.field, (n) => String(fd.get(n) ?? ""));
    if (tambahan.galat) return gagal(tambahan.galat);
    const d = inti.data as Record<string, string | null> & { tanggal_lahir: string; nama: string };

    // Berkas wajib
    const syarat = syaratUntukJalur(spmb.syarat, jalur.id);
    const pilihan: { syaratId: string; label: string; berkasId: string }[] = [];
    for (const s of syarat) {
      const id = String(fd.get(`berkas_${s.id}`) ?? "");
      if (!id) {
        if (s.wajib) return gagal(`Berkas "${s.label}" wajib diunggah.`);
        continue;
      }
      if (!UUID.test(id)) return gagal(`Berkas "${s.label}" tidak valid. Unggah ulang.`);
      pilihan.push({ syaratId: s.id, label: s.label, berkasId: id });
    }

    const db = supabaseAdmin();
    if (pilihan.length) {
      const { data: ada } = await db.from("berkas").select("id").in("id", pilihan.map((p) => p.berkasId)).like("folder", "%/privat/spmb").is("diunggah_oleh", null);
      if ((ada?.length ?? 0) !== pilihan.length) return gagal("Ada berkas yang tidak valid atau kedaluwarsa. Unggah ulang berkas tersebut.");
    }

    if (d.nisn) {
      const { count } = await db.from("spmb_pendaftar").select("id", { count: "exact", head: true }).eq("nisn", d.nisn).neq("status", "mundur");
      if ((count ?? 0) > 0) return gagal("NISN ini sudah terdaftar. Gunakan menu Cek Status untuk melihat pendaftaran Anda.");
    }

    // Nomor pendaftaran: ulangi bila bertabrakan dengan pendaftar lain pada saat yang sama.
    let nomor = await nomorBerikut(spmb.pengaturan.tahun_ajaran);
    let pendaftarId: string | null = null;
    for (let i = 0; i < 6 && !pendaftarId; i++) {
      const { data, error } = await db
        .from("spmb_pendaftar")
        .insert({ ...d, nomor, jalur_id: jalur.id, data_tambahan: tambahan.data })
        .select("id")
        .single();
      if (!error) {
        pendaftarId = data.id;
        break;
      }
      if (error.code === "23505" && error.message.includes("nomor")) {
        const [awalan, tahun, urut] = nomor.split("-");
        nomor = `${awalan}-${tahun}-${String(Number(urut) + 1).padStart(4, "0")}`;
        continue;
      }
      if (error.code === "23505") return gagal("NISN atau NIK ini sudah terdaftar.");
      console.error("daftarSpmb insert gagal:", error.message);
      return gagal("Pendaftaran gagal disimpan. Coba lagi sebentar lagi.");
    }
    if (!pendaftarId) return gagal("Sistem sedang ramai. Coba kirim ulang.");

    if (pilihan.length) {
      const { error } = await db.from("spmb_berkas").insert(pilihan.map((p) => ({ pendaftar_id: pendaftarId, syarat_id: p.syaratId, label: p.label, berkas_id: p.berkasId })));
      if (error) {
        await db.from("spmb_pendaftar").delete().eq("id", pendaftarId);
        return gagal("Berkas gagal disimpan. Coba kirim ulang.");
      }
    }
    return { ok: true, pesan: "Pendaftaran berhasil dikirim.", nomor, tgl: d.tanggal_lahir };
  } catch (e) {
    console.error("daftarSpmb gagal:", e);
    return gagal("Terjadi kesalahan di server. Coba lagi sebentar lagi.");
  }
}

// ---------- Cek status ----------

const GALAT_STATUS = "Nomor pendaftaran atau tanggal lahir tidak cocok.";

export async function ambilStatus(nomor: string, tgl: string): Promise<StatusPendaftar | null> {
  if (!/^SPMB-\d{4}-\d{4,}$/.test(nomor) || !/^\d{4}-\d{2}-\d{2}$/.test(tgl)) return null;
  const db = supabaseAdmin();
  const { data: p } = await db
    .from("spmb_pendaftar")
    .select("id, nomor, nama, tanggal_lahir, dibuat_pada, status_berkas, status, catatan_publik, daftar_ulang_pada, spmb_jalur(nama)")
    .eq("nomor", nomor)
    .eq("tanggal_lahir", tgl)
    .maybeSingle();
  if (!p) return null;
  const [{ data: berkas }, { data: ps }] = await Promise.all([
    db.from("spmb_berkas").select("id, label, status, catatan").eq("pendaftar_id", p.id).order("dibuat_pada"),
    db.from("pengaturan").select("nilai").eq("kunci", "spmb.pengaturan").maybeSingle(),
  ]);
  const set = bacaPengaturan(ps?.nilai);
  const umum = sudahDiumumkan(set, new Date());
  const keputusan = ["diterima", "cadangan", "tidak_diterima"].includes(p.status);
  const jalur = p.spmb_jalur as unknown as { nama: string } | null;
  return {
    nomor: p.nomor,
    nama: p.nama,
    jalur: jalur?.nama ?? "-",
    tanggal_lahir: p.tanggal_lahir,
    tahun_ajaran: set.tahun_ajaran,
    dibuat_pada: p.dibuat_pada,
    status_berkas: p.status_berkas,
    status: keputusan && !umum ? "terdaftar" : p.status,
    menunggu_pengumuman: keputusan && !umum,
    pengumuman: set.pengumuman,
    catatan_publik: p.catatan_publik,
    berkas: (berkas ?? []).map((b) => ({ id: b.id, label: b.label, status: b.status, catatan: b.catatan })),
    daftar_ulang: p.status === "diterima" && umum ? { mulai: set.daftar_ulang_mulai, selesai: set.daftar_ulang_selesai } : null,
    sudah_daftar_ulang: Boolean(p.daftar_ulang_pada),
    bisa_surat: p.status === "diterima" && umum,
  };
}

export async function cekStatusSpmb(_: HasilStatus, fd: FormData): Promise<HasilStatus> {
  try {
    if (!(await izinkanLaju("status", 12, 15))) return { ok: false, pesan: PESAN_LAJU };
    const nomor = String(fd.get("nomor") ?? "").trim().toUpperCase();
    const tgl = String(fd.get("tanggal_lahir") ?? "");
    const data = await ambilStatus(nomor, tgl);
    return data ? { ok: true, data } : { ok: false, pesan: GALAT_STATUS };
  } catch (e) {
    console.error("cekStatusSpmb gagal:", e);
    return { ok: false, pesan: "Terjadi kesalahan di server. Coba lagi sebentar lagi." };
  }
}

/** Pendaftar mengganti berkas yang ditolak panitia dengan berkas baru. */
export async function gantiBerkasSpmb(nomor: string, tgl: string, spmbBerkasId: string, berkasBaruId: string): Promise<{ ok: boolean; pesan: string }> {
  try {
    if (!UUID.test(spmbBerkasId) || !UUID.test(berkasBaruId)) return { ok: false, pesan: "Data tidak valid." };
    if (!(await izinkanLaju("ganti", 20, 60))) return { ok: false, pesan: PESAN_LAJU };
    const db = supabaseAdmin();
    const { data: p } = await db.from("spmb_pendaftar").select("id, status_berkas").eq("nomor", nomor).eq("tanggal_lahir", tgl).maybeSingle();
    if (!p) return { ok: false, pesan: GALAT_STATUS };
    const { data: lama } = await db.from("spmb_berkas").select("id, berkas_id, status, berkas(public_id, resource_type, tipe_akses)").eq("id", spmbBerkasId).eq("pendaftar_id", p.id).maybeSingle();
    if (!lama || lama.status !== "ditolak") return { ok: false, pesan: "Hanya berkas yang ditolak yang bisa diganti." };
    const { data: baru } = await db.from("berkas").select("id").eq("id", berkasBaruId).like("folder", "%/privat/spmb").is("diunggah_oleh", null).maybeSingle();
    if (!baru) return { ok: false, pesan: "Berkas baru tidak valid. Unggah ulang." };

    const { error } = await db.from("spmb_berkas").update({ berkas_id: baru.id, status: "menunggu", catatan: null }).eq("id", lama.id);
    if (error) return { ok: false, pesan: "Gagal mengganti berkas." };
    const { count } = await db.from("spmb_berkas").select("id", { count: "exact", head: true }).eq("pendaftar_id", p.id).eq("status", "ditolak");
    if ((count ?? 0) === 0 && p.status_berkas === "perbaikan") await db.from("spmb_pendaftar").update({ status_berkas: "menunggu" }).eq("id", p.id);

    const b = lama.berkas as unknown as { public_id: string; resource_type: string; tipe_akses: string } | null;
    await db.from("berkas").delete().eq("id", lama.berkas_id);
    if (b) await hapusDariCloudinary(b.public_id, b.resource_type, b.tipe_akses).catch(() => {});
    return { ok: true, pesan: "Berkas diganti. Panitia akan memeriksanya kembali." };
  } catch (e) {
    console.error("gantiBerkasSpmb gagal:", e);
    return { ok: false, pesan: "Terjadi kesalahan di server." };
  }
}
