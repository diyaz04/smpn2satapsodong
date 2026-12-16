import "server-only";
import { createClient } from "@supabase/supabase-js";
import { env } from "@/lib/env";

/**
 * Klien dengan SECRET KEY: melewati RLS. Hanya untuk tugas server yang
 * sudah dicek izinnya (membuat akun guru, cron). Jangan pernah dipakai
 * untuk membaca data atas permintaan pengguna tanpa pemeriksaan izin.
 */
export function supabaseAdmin() {
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (!env.supabaseUrl || !secret) {
    throw new Error("SUPABASE_SECRET_KEY belum diisi di .env.local");
  }
  return createClient(env.supabaseUrl, secret, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
