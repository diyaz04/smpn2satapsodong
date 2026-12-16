import "server-only";
import { randomBytes } from "node:crypto";

/** Kode kartu acak (96 bit). Tidak diturunkan dari NISN sehingga tidak bisa ditebak. */
export const buatKode = () => randomBytes(12).toString("base64url");
export const AWALAN_KARTU = "SK-";
export const teksQr = (kode: string) => AWALAN_KARTU + kode;
/** Terima isi QR (dengan atau tanpa awalan); kembalikan kode atau null. */
export function bacaKode(masukan: string): string | null {
  const t = masukan.trim().replace(/^SK-/i, "");
  return /^[A-Za-z0-9_-]{16}$/.test(t) ? t : null;
}
