// Fungsi murni (tanpa database) untuk aturan absensi siswa.
import { hariDariTanggal, menitDariJam } from "../absensi/hitung";
import type { HariSekolah } from "./pengaturan";

export type KeputusanScan =
  | { aksi: "masuk"; status: "hadir" | "terlambat" }
  | { aksi: "pulang" }
  | { aksi: "sudah"; pesan: string }
  | { aksi: "tolak"; pesan: string };

type Baris = { masuk_pada?: string | null; pulang_pada?: string | null } | null | undefined;

const jamWib = (iso: string) =>
  new Date(iso).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" });

/** Putuskan apa arti sebuah scan kartu pada saat tertentu. */
export function keputusanScan(menit: number, hari: HariSekolah, baris: Baris): KeputusanScan {
  if (!hari.aktif) return { aksi: "tolak", pesan: "Hari ini bukan hari sekolah." };
  const mulai = menitDariJam(hari.masuk_mulai), tepat = menitDariJam(hari.tepat), tutup = menitDariJam(hari.tutup), pulang = menitDariJam(hari.pulang);

  if (baris?.pulang_pada) return { aksi: "sudah", pesan: `Sudah absen pulang pukul ${jamWib(baris.pulang_pada)}.` };
  if (baris?.masuk_pada) {
    if (menit >= pulang) return { aksi: "pulang" };
    return { aksi: "sudah", pesan: `Sudah absen masuk pukul ${jamWib(baris.masuk_pada)}. Pulang mulai ${hari.pulang}.` };
  }
  if (menit < mulai) return { aksi: "tolak", pesan: `Belum waktunya absen (mulai ${hari.masuk_mulai}).` };
  if (menit <= tepat) return { aksi: "masuk", status: "hadir" };
  if (menit <= tutup) return { aksi: "masuk", status: "terlambat" };
  if (menit >= pulang) return { aksi: "tolak", pesan: "Jam sekolah sudah selesai." };
  return { aksi: "tolak", pesan: `Lewat batas absen masuk (${hari.tutup}). Laporkan ke guru piket untuk dicatat manual.` };
}

export type StatusHariSiswa = "hadir" | "terlambat" | "izin" | "sakit" | "alpa" | "belum" | "libur";

/**
 * Status siswa pada satu tanggal. Catatan tersimpan menang. Tanpa catatan: hari lewat = alpa,
 * hari ini = alpa setelah jam pulang (sore hari), selain itu belum absen.
 */
export function statusHariSiswa(o: {
  tanggal: string; hariIni: string; menitSekarang: number; hari: Record<string, HariSekolah>;
  libur: boolean; sejak?: string; baris?: { status: string } | null;
}): StatusHariSiswa {
  if (o.baris) return o.baris.status as StatusHariSiswa;
  const h = o.hari[String(hariDariTanggal(o.tanggal))];
  if (!h?.aktif || o.libur) return "libur";
  if (o.sejak && o.tanggal < o.sejak) return "libur";
  if (o.tanggal > o.hariIni) return "libur";
  if (o.tanggal < o.hariIni) return "alpa";
  return o.menitSekarang >= menitDariJam(h.pulang) ? "alpa" : "belum";
}
