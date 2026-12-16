import "server-only";
import { supabaseServer } from "@/lib/supabase/server";

/** Catat aktivitas penting (siapa melakukan apa). Gagal mencatat tidak menggagalkan aksi. */
export async function catatLog(aksi: string, entitas?: string, entitasId?: string, detail?: Record<string, unknown>) {
  try {
    const supabase = await supabaseServer();
    await supabase.from("log_aktivitas").insert({
      aksi,
      entitas: entitas ?? null,
      entitas_id: entitasId ?? null,
      detail: detail ?? null,
    });
  } catch {
    // diabaikan
  }
}
