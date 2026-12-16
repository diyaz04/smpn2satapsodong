"use server";

import { supabasePublik } from "@/lib/supabase/publik";

/** Menambah hitungan dibaca. Aman dipanggil publik: fungsi di database hanya menaikkan berita yang sudah terbit. */
export async function catatBaca(slug: string) {
  if (!/^[a-z0-9-]{1,120}$/.test(slug)) return;
  await supabasePublik().rpc("catat_baca", { p_slug: slug });
}
