import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { env } from "@/lib/env";

/**
 * Klien Supabase atas nama pengguna yang sedang login (RLS berlaku).
 * Buat baru di setiap permintaan, jangan dibagi antar-permintaan.
 */
export async function supabaseServer() {
  const cookieStore = await cookies();
  return createServerClient(env.supabaseUrl, env.supabaseKey, {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll(daftar) {
        try {
          for (const { name, value, options } of daftar) cookieStore.set(name, value, options);
        } catch {
          // Dipanggil dari Server Component (cookie read-only). Aman diabaikan:
          // proxy.ts yang memperbarui sesi di setiap permintaan.
        }
      },
    },
  });
}
