"use server";

import { randomInt } from "node:crypto";
import { redirect } from "next/navigation";
import { refresh } from "next/cache";
import { z } from "zod";
import { izinAksi } from "@/lib/auth";
import { berhasil, gagal, pesanError, type HasilAksi } from "@/lib/aksi";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { supabaseServer } from "@/lib/supabase/server";
import { catatLog } from "@/lib/log";
import { hapusBerkas } from "@/lib/berkas/actions";

const PERAN = ["admin", "kepsek", "guru", "bk"] as const;

/** Password sementara yang mudah dibacakan: 3 huruf + 5 angka, tanpa huruf mirip (l/1, O/0). */
function passwordSementara() {
  const huruf = "abcdefghjkmnpqrstuvwxyz";
  const h = Array.from({ length: 3 }, () => huruf[randomInt(huruf.length)]).join("");
  const a = Array.from({ length: 5 }, () => String(randomInt(2, 10))).join("");
  return `${h[0].toUpperCase()}${h.slice(1)}-${a}`;
}

const skemaBaru = z.object({
  nama_lengkap: z.string().trim().min(3, "Nama minimal 3 huruf").max(100),
  email: z.string().trim().toLowerCase().email("Format email tidak valid"),
  peran: z.enum(PERAN),
});

export type HasilAkunBaru = (HasilAksi & { password?: string }) | null;

export async function buatAkun(_: HasilAkunBaru, fd: FormData): Promise<HasilAkunBaru> {
  try {
    await izinAksi("pengguna.kelola");
    const cek = skemaBaru.safeParse(Object.fromEntries(fd));
    if (!cek.success) return gagal(cek.error.issues[0].message);
    const password = passwordSementara();
    const { data, error } = await supabaseAdmin().auth.admin.createUser({
      email: cek.data.email,
      password,
      email_confirm: true,
      app_metadata: { peran: cek.data.peran },
      user_metadata: { nama_lengkap: cek.data.nama_lengkap },
    });
    if (error) {
      return gagal(/already|registered|exists/i.test(error.message) ? "Email ini sudah terdaftar." : error.message);
    }
    // Supabase menerapkan app_metadata SETELAH trigger pembuat profil berjalan, sehingga profil
    // selalu lahir sebagai "guru". Set peran yang dipilih secara eksplisit; gagal = batalkan akun.
    const { error: eProfil, count } = await supabaseAdmin().from("profil").update({ peran: cek.data.peran }, { count: "exact" }).eq("id", data.user.id);
    if (eProfil || !count) {
      await supabaseAdmin().auth.admin.deleteUser(data.user.id).catch(() => {});
      return gagal("Gagal menetapkan peran akun. Coba lagi.");
    }
    await catatLog("buat_akun", "profil", data.user.id, { email: cek.data.email, peran: cek.data.peran });
    refresh();
    return { ok: true, pesan: `Akun ${cek.data.email} dibuat.`, password };
  } catch (e) {
    return gagal(pesanError(e));
  }
}

const skemaUbah = z.object({
  nama_lengkap: z.string().trim().min(3, "Nama minimal 3 huruf").max(100),
  peran: z.enum(PERAN),
  aktif: z.enum(["ya", "tidak"]).transform((v) => v === "ya"),
});

export async function ubahAkun(id: string, _: HasilAksi, fd: FormData): Promise<HasilAksi> {
  try {
    const saya = await izinAksi("pengguna.kelola");
    const cek = skemaUbah.safeParse(Object.fromEntries(fd));
    if (!cek.success) return gagal(cek.error.issues[0].message);
    if (id === saya.id && (!cek.data.aktif || cek.data.peran !== saya.peran)) {
      return gagal("Anda tidak bisa menonaktifkan atau mengubah peran akun sendiri.");
    }
    const supabase = await supabaseServer();
    const { error, count } = await supabase.from("profil").update(cek.data, { count: "exact" }).eq("id", id);
    if (error) return gagal(pesanError(error));
    if (!count) return gagal("Akun tidak ditemukan.");

    // Samakan ke sistem login: peran di app_metadata, dan blokir login akun nonaktif.
    await supabaseAdmin().auth.admin.updateUserById(id, {
      app_metadata: { peran: cek.data.peran },
      ban_duration: cek.data.aktif ? "none" : "876000h",
    });
    await catatLog("ubah_akun", "profil", id, cek.data);
    refresh();
    return berhasil("Perubahan disimpan.");
  } catch (e) {
    return gagal(pesanError(e));
  }
}

export async function resetPassword(id: string): Promise<HasilAkunBaru> {
  try {
    await izinAksi("pengguna.kelola");
    const password = passwordSementara();
    const { error } = await supabaseAdmin().auth.admin.updateUserById(id, { password });
    if (error) return gagal(error.message);
    await catatLog("reset_password", "profil", id);
    return { ok: true, pesan: "Password direset.", password };
  } catch (e) {
    return gagal(pesanError(e));
  }
}

export async function simpanIzinTambahan(id: string, _: HasilAksi, fd: FormData): Promise<HasilAksi> {
  try {
    const saya = await izinAksi("pengguna.kelola");
    const dipilih = fd.getAll("izin").map(String);
    const supabase = await supabaseServer();
    const { data: valid } = await supabase.from("izin").select("kode").in("kode", dipilih.length ? dipilih : ["-"]);
    const kode = (valid ?? []).map((r) => r.kode);

    const { error: e1 } = await supabase.from("izin_pengguna").delete().eq("user_id", id);
    if (e1) return gagal(pesanError(e1));
    if (kode.length) {
      const { error: e2 } = await supabase
        .from("izin_pengguna")
        .insert(kode.map((k) => ({ user_id: id, izin_kode: k, diberikan_oleh: saya.id })));
      if (e2) return gagal(pesanError(e2));
    }
    await catatLog("ubah_hak_akses", "profil", id, { izin: kode });
    refresh();
    return berhasil(`Hak akses tambahan disimpan (${kode.length} izin).`);
  } catch (e) {
    return gagal(pesanError(e));
  }
}

export async function hapusAkun(id: string): Promise<HasilAksi> {
  try {
    const saya = await izinAksi("pengguna.kelola");
    if (id === saya.id) return gagal("Tidak bisa menghapus akun sendiri.");
    const supabase = await supabaseServer();
    const { data: p } = await supabase.from("profil").select("email, peran, aktif, foto_berkas_id").eq("id", id).maybeSingle();
    if (!p) return gagal("Akun tidak ditemukan.");
    if (p.peran === "admin" && p.aktif) {
      return gagal("Turunkan dulu peran admin ini atau nonaktifkan sebelum menghapus.");
    }
    if (p.foto_berkas_id) await hapusBerkas(p.foto_berkas_id).catch(() => {});
    const { error } = await supabaseAdmin().auth.admin.deleteUser(id);
    if (error) return gagal(error.message);
    await catatLog("hapus_akun", "profil", id, { email: p.email });
  } catch (e) {
    return gagal(pesanError(e));
  }
  redirect("/dashboard/pengguna");
}
