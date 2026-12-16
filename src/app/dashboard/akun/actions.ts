"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { izinAksi } from "@/lib/auth";
import { berhasil, gagal, pesanError, type HasilAksi } from "@/lib/aksi";
import { supabaseServer } from "@/lib/supabase/server";
import { catatLog } from "@/lib/log";
import { hapusBerkas } from "@/lib/berkas/actions";

const skemaProfil = z.object({
  nama_lengkap: z.string().trim().min(3, "Nama minimal 3 huruf").max(100),
  nip: z.string().trim().max(30).optional().transform((v) => v || null),
  no_hp: z
    .string()
    .trim()
    .regex(/^(\+?62|0)8\d{7,12}$/, "Nomor HP tidak valid (contoh: 081234567890)")
    .or(z.literal(""))
    .transform((v) => v || null),
});

export async function simpanProfil(_: HasilAksi, fd: FormData): Promise<HasilAksi> {
  try {
    const p = await izinAksi("dashboard.lihat");
    const cek = skemaProfil.safeParse(Object.fromEntries(fd));
    if (!cek.success) return gagal(cek.error.issues[0].message);
    const supabase = await supabaseServer();
    const { error } = await supabase.from("profil").update(cek.data).eq("id", p.id);
    if (error) return gagal(pesanError(error));
    refresh();
    return berhasil("Profil disimpan.");
  } catch (e) {
    return gagal(pesanError(e));
  }
}

export async function gantiFoto(berkasId: string): Promise<HasilAksi> {
  try {
    const p = await izinAksi("dashboard.lihat");
    const supabase = await supabaseServer();
    const { data: lama } = await supabase.from("profil").select("foto_berkas_id").eq("id", p.id).single();
    const { error } = await supabase.from("profil").update({ foto_berkas_id: berkasId }).eq("id", p.id);
    if (error) return gagal(pesanError(error));
    if (lama?.foto_berkas_id && lama.foto_berkas_id !== berkasId) await hapusBerkas(lama.foto_berkas_id).catch(() => {});
    refresh();
    return berhasil("Foto diperbarui.");
  } catch (e) {
    return gagal(pesanError(e));
  }
}

const skemaPassword = z
  .object({
    lama: z.string().min(1, "Isi password lama"),
    baru: z.string().min(8, "Password baru minimal 8 karakter").max(72),
    ulang: z.string(),
  })
  .refine((d) => d.baru === d.ulang, "Ulangi password baru dengan benar")
  .refine((d) => d.baru !== d.lama, "Password baru harus berbeda dari yang lama");

export async function gantiPassword(_: HasilAksi, fd: FormData): Promise<HasilAksi> {
  try {
    const p = await izinAksi("dashboard.lihat");
    const cek = skemaPassword.safeParse(Object.fromEntries(fd));
    if (!cek.success) return gagal(cek.error.issues[0].message);
    const supabase = await supabaseServer();
    const { error: salah } = await supabase.auth.signInWithPassword({ email: p.email, password: cek.data.lama });
    if (salah) return gagal("Password lama salah.");
    const { error } = await supabase.auth.updateUser({ password: cek.data.baru });
    if (error) return gagal(error.message);
    await catatLog("ganti_password", "profil", p.id);
    return berhasil("Password berhasil diganti.");
  } catch (e) {
    return gagal(pesanError(e));
  }
}
