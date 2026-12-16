import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { supabaseServer } from "@/lib/supabase/server";
import { supabaseSiap } from "@/lib/env";

export type Peran = "admin" | "kepsek" | "guru" | "bk";

export const NAMA_PERAN: Record<Peran, string> = {
  admin: "Admin / Operator",
  kepsek: "Kepala Sekolah",
  guru: "Guru",
  bk: "Guru BK",
};

export type Pengguna = {
  id: string;
  email: string;
  nama: string;
  peran: Peran;
  waliKelas: boolean;
  izin: string[];
  fotoUrl: string | null;
};

/**
 * Data Access Layer: satu-satunya cara halaman/aksi mengetahui siapa yang login.
 * Identitas diverifikasi dari JWT (getClaims), lalu profil & izin dibaca dari database.
 * Dibungkus cache() agar dalam satu permintaan hanya dibaca sekali.
 */
export const penggunaSaatIni = cache(async (): Promise<Pengguna | null> => {
  await cookies(); // selalu dibaca per permintaan, walau database belum diatur
  if (!supabaseSiap) return null;
  const supabase = await supabaseServer();
  const { data: klaim } = await supabase.auth.getClaims();
  const uid = klaim?.claims?.sub;
  if (!uid) return null;

  const [{ data: profil }, { data: izin }, { data: wali }] = await Promise.all([
    supabase
      .from("profil")
      .select("id, email, nama_lengkap, peran, aktif, foto:berkas!profil_foto_berkas_fk(url)")
      .eq("id", uid)
      .maybeSingle(),
    supabase.rpc("izin_saya"),
    supabase.rpc("adalah_wali_kelas", { p_user: uid }),
  ]);
  if (!profil || !profil.aktif) return null;

  const foto = profil.foto as unknown as { url: string | null } | null;
  return {
    id: profil.id,
    email: profil.email ?? "",
    nama: profil.nama_lengkap || profil.email || "Pengguna",
    peran: profil.peran as Peran,
    waliKelas: Boolean(wali),
    izin: ((izin ?? []) as unknown as string[]).map(String),
    fotoUrl: foto?.url ?? null,
  };
});

/** Wajib login. Tamu atau akun nonaktif diarahkan ke halaman login. */
export async function wajibLogin(): Promise<Pengguna> {
  const p = await penggunaSaatIni();
  if (!p) redirect("/login");
  return p;
}

export function punya(p: Pengguna, ...kode: string[]) {
  return p.peran === "admin" || kode.some((k) => p.izin.includes(k));
}

/** Wajib punya salah satu izin. Kalau tidak, tampilkan halaman 403. */
export async function wajibIzin(...kode: string[]): Promise<Pengguna> {
  const p = await wajibLogin();
  if (!punya(p, ...kode)) redirect("/dashboard?ditolak=1");
  return p;
}

/** Versi untuk Server Action: melempar error, bukan redirect. */
export async function izinAksi(...kode: string[]): Promise<Pengguna> {
  const p = await penggunaSaatIni();
  if (!p) throw new Error("Sesi berakhir. Silakan login ulang.");
  if (!punya(p, ...kode)) throw new Error("Anda tidak punya izin untuk tindakan ini.");
  return p;
}
