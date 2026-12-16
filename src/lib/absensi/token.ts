import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

// QR absensi: token pendek yang berganti tiap DETIK_SLOT detik. Ditandatangani HMAC dengan kunci
// turunan dari kunci layanan Supabase (tidak pernah dikirim ke browser), jadi tidak bisa ditebak.
export const DETIK_SLOT = 30;
/** Token tetap diterima sampai sekian slot setelah dibuat (memberi waktu untuk GPS + selfie). */
const SLOT_KADALUARSA = 6; // 6 × 30 dtk = 3 menit
const SLOT_MASA_DEPAN = 2;

function kunci() {
  const dasar = process.env.SUPABASE_SECRET_KEY;
  if (!dasar) throw new Error("Kunci layanan belum diatur.");
  return createHmac("sha256", "absensi-guru-qr").update(dasar).digest();
}

export const slotDari = (ms: number) => Math.floor(ms / 1000 / DETIK_SLOT);

function tandatangan(slot: number) {
  return createHmac("sha256", kunci()).update(String(slot)).digest("base64url").slice(0, 14);
}

export const buatToken = (slot: number) => `${slot.toString(36)}.${tandatangan(slot)}`;

/** Sekumpulan token untuk kiosk (bisa tetap berputar bila internet kiosk sempat putus). */
export function buatBatchToken(sekarangMs: number, jumlah: number) {
  const mulai = slotDari(sekarangMs);
  return { serverMs: sekarangMs, mulaiSlot: mulai, detikSlot: DETIK_SLOT, token: Array.from({ length: jumlah }, (_, i) => buatToken(mulai + i)) };
}

export function periksaToken(token: string, sekarangMs: number): { sah: boolean; alasan?: string } {
  const m = /^([0-9a-z]{1,8})\.([A-Za-z0-9_-]{14})$/.exec(token.trim());
  if (!m) return { sah: false, alasan: "Kode QR tidak dikenali. Scan ulang dari layar kiosk." };
  const slot = parseInt(m[1], 36);
  const benar = Buffer.from(tandatangan(slot));
  const dikirim = Buffer.from(m[2]);
  if (benar.length !== dikirim.length || !timingSafeEqual(benar, dikirim)) return { sah: false, alasan: "Kode QR tidak sah. Scan ulang dari layar kiosk." };
  const sekarang = slotDari(sekarangMs);
  if (slot > sekarang + SLOT_MASA_DEPAN) return { sah: false, alasan: "Kode QR tidak sah." };
  if (sekarang - slot > SLOT_KADALUARSA) return { sah: false, alasan: "Kode QR sudah kedaluwarsa. Scan ulang dari layar kiosk." };
  return { sah: true };
}
