import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { supabaseSiap } from "@/lib/env";
import { supabasePublik } from "@/lib/supabase/publik";
import { bacaDataPublik, type DataSpmbPublik } from "./pengaturan";

/** Info SPMB untuk pengunjung (di-cache; dibersihkan lewat tag "spmb" saat panitia menyimpan). */
export async function ambilSpmbPublik(): Promise<DataSpmbPublik> {
  "use cache";
  cacheTag("spmb");
  cacheLife("minutes");
  if (!supabaseSiap) return bacaDataPublik({});
  const { data, error } = await supabasePublik().rpc("spmb_publik");
  if (error) {
    console.error("ambilSpmbPublik gagal:", error.message);
    return bacaDataPublik({});
  }
  return bacaDataPublik(data);
}
