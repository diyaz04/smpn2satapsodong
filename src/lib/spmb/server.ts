import "server-only";
import { createHash } from "node:crypto";
import { headers } from "next/headers";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { bacaDataPublik, type DataSpmbPublik } from "./pengaturan";

/** Baca info SPMB langsung (tanpa cache) dengan hak server: untuk pemeriksaan saat pendaftaran. */
export async function ambilSpmbSegar(): Promise<DataSpmbPublik> {
  const { data, error } = await supabaseAdmin().rpc("spmb_publik");
  if (error) throw new Error("Data SPMB tidak dapat dibaca.");
  return bacaDataPublik(data);
}

export async function ipKlien(): Promise<string> {
  const h = await headers();
  return (h.get("x-forwarded-for")?.split(",")[0] ?? h.get("x-real-ip") ?? "tak-dikenal").trim().slice(0, 64);
}

/**
 * Pembatas laju sederhana per alamat IP (disimpan di database karena server Vercel tanpa memori bersama).
 * Mengembalikan false bila sudah melewati batas; bila diizinkan, percobaan ini dicatat.
 */
export async function izinkanLaju(aksi: string, maks: number, menit: number): Promise<boolean> {
  const db = supabaseAdmin();
  const kunci = createHash("sha256").update(await ipKlien()).digest("hex").slice(0, 32);
  const sejak = new Date(Date.now() - menit * 60_000).toISOString();
  const { count, error } = await db.from("spmb_batas").select("id", { count: "exact", head: true }).eq("aksi", aksi).eq("kunci", kunci).gte("dibuat_pada", sejak);
  if (error) throw new Error("Layanan sibuk, coba lagi sebentar lagi.");
  if ((count ?? 0) >= maks) return false;
  await db.from("spmb_batas").insert({ aksi, kunci });
  return true;
}

export const PESAN_LAJU = "Terlalu banyak percobaan. Tunggu beberapa menit lalu coba lagi.";

/** Nomor pendaftaran: SPMB-<tahun>-<urut 4 digit>, mis. SPMB-2027-0042. */
export async function nomorBerikut(tahunAjaran: string): Promise<string> {
  const tahun = tahunAjaran.slice(0, 4) || String(new Date().getFullYear());
  const { count } = await supabaseAdmin().from("spmb_pendaftar").select("id", { count: "exact", head: true }).like("nomor", `SPMB-${tahun}-%`);
  return `SPMB-${tahun}-${String((count ?? 0) + 1).padStart(4, "0")}`;
}
