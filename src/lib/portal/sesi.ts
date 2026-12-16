import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

/**
 * Sesi singkat portal orang tua: cookie bertanda tangan (HMAC) berisi id siswa + waktu kedaluwarsa.
 * Tanpa tabel sesi; tidak bisa dipalsukan tanpa kunci server. Berlaku 30 menit, hanya untuk jalur /orang-tua.
 */
const NAMA = "portal_sesi";
const MASA_MENIT = 30;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function kunci() {
  const k = process.env.SUPABASE_SECRET_KEY;
  if (!k || k.length < 16) throw new Error("Kunci server belum diisi.");
  return `portal-ortu:${k}`;
}
const tandai = (isi: string) => createHmac("sha256", kunci()).update(isi).digest("base64url");

export function buatToken(siswaId: string, kedaluwarsa = Date.now() + MASA_MENIT * 60_000) {
  const isi = `${siswaId}.${kedaluwarsa}`;
  return `${isi}.${tandai(isi)}`;
}

/** Mengembalikan id siswa bila token sah dan belum kedaluwarsa. */
export function periksaToken(token: string | undefined, sekarang = Date.now()): string | null {
  if (!token) return null;
  const bagian = token.split(".");
  if (bagian.length !== 3) return null;
  const [id, exp, tanda] = bagian;
  if (!UUID.test(id) || !/^\d{10,15}$/.test(exp) || Number(exp) < sekarang) return null;
  const benar = Buffer.from(tandai(`${id}.${exp}`));
  const ada = Buffer.from(tanda);
  return benar.length === ada.length && timingSafeEqual(benar, ada) ? id : null;
}

export async function mulaiSesi(siswaId: string) {
  (await cookies()).set(NAMA, buatToken(siswaId), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/orang-tua",
    maxAge: MASA_MENIT * 60,
  });
}

export async function sesiSiswaId(): Promise<string | null> {
  return periksaToken((await cookies()).get(NAMA)?.value);
}

export async function akhiriSesi() {
  (await cookies()).set(NAMA, "", { httpOnly: true, path: "/orang-tua", maxAge: 0 });
}
