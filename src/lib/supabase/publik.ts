import "server-only";
import { createClient } from "@supabase/supabase-js";
import { env } from "@/lib/env";

/**
 * Klien TANPA login untuk halaman publik. Hanya bisa membaca apa yang
 * memang dibuka RLS untuk pengunjung (anon): versi terbit, berita terbit, galeri.
 * Aman dipakai di dalam fungsi "use cache" karena tidak membaca cookie.
 */
export function supabasePublik() {
  return createClient(env.supabaseUrl, env.supabaseKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}
