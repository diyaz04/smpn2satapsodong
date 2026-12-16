"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { supabaseServer } from "@/lib/supabase/server";
import { supabaseSiap } from "@/lib/env";
import { catatLog } from "@/lib/log";
import { gagal, type HasilAksi } from "@/lib/aksi";

const skema = z.object({
  email: z.string().trim().toLowerCase().email("Format email tidak valid"),
  password: z.string().min(1, "Password wajib diisi"),
  lanjut: z.string().optional(),
});

/** Hanya izinkan kembali ke halaman di dalam dashboard (cegah open redirect). */
function tujuanAman(lanjut?: string) {
  return lanjut && /^\/dashboard(\/[\w\-/?=&%.]*)?$/.test(lanjut) ? lanjut : "/dashboard";
}

export async function masuk(_: HasilAksi, formData: FormData): Promise<HasilAksi> {
  if (!supabaseSiap) return gagal("Sistem belum tersambung ke database. Hubungi admin.");
  const cek = skema.safeParse(Object.fromEntries(formData));
  if (!cek.success) return gagal(cek.error.issues[0].message);

  const supabase = await supabaseServer();
  const { data, error } = await supabase.auth.signInWithPassword({
    email: cek.data.email,
    password: cek.data.password,
  });
  if (error || !data.user) {
    if (error?.status === 429) return gagal("Terlalu banyak percobaan. Tunggu beberapa menit.");
    return gagal("Email atau password salah.");
  }

  const { data: profil } = await supabase.from("profil").select("aktif").eq("id", data.user.id).maybeSingle();
  if (!profil?.aktif) {
    await supabase.auth.signOut();
    return gagal("Akun ini dinonaktifkan. Hubungi admin sekolah.");
  }

  await catatLog("login");
  redirect(tujuanAman(cek.data.lanjut));
}

export async function keluar() {
  if (supabaseSiap) {
    const supabase = await supabaseServer();
    await catatLog("logout");
    await supabase.auth.signOut();
  }
  redirect("/login");
}
