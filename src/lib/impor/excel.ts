import "server-only";
import { readSheet } from "read-excel-file/node";

// Pembaca tabel Excel yang toleran: mencari baris judul kolom sendiri (file Dapodik punya
// beberapa baris judul di atas), mengenali nama kolom dari beberapa penulisan, dan
// mengubah semua sel menjadi teks yang rapi.

export type Kolom = { kunci: string; label: string; alias: string[]; wajib?: boolean };

export type HasilBaca = {
  baris: { nomor: number; nilai: Record<string, string> }[];
  /** kunci kolom yang berhasil dikenali */
  dikenali: string[];
  /** kolom wajib yang tidak ditemukan */
  hilang: string[];
};

export const MAKS_BYTE = 5 * 1024 * 1024;
export const MAKS_BARIS = 3000;

const normal = (s: unknown) => String(s ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");

function teksSel(v: unknown): string {
  if (v === null || v === undefined) return "";
  if (v instanceof Date) return Number.isNaN(v.getTime()) ? "" : v.toISOString().slice(0, 10);
  if (typeof v === "number") return Number.isFinite(v) ? String(v) : "";
  return String(v).replace(/\s+/g, " ").trim();
}

export async function bacaTabel(berkas: File, kolom: Kolom[]): Promise<HasilBaca> {
  if (berkas.size > MAKS_BYTE) throw new Error("Ukuran file maksimal 5 MB.");
  if (!/\.xlsx$/i.test(berkas.name)) throw new Error("Gunakan file Excel berformat .xlsx (bukan .xls atau .csv). Buka file di Excel lalu Simpan Sebagai .xlsx.");

  let data: unknown[][];
  try {
    data = (await readSheet(Buffer.from(await berkas.arrayBuffer()))) as unknown[][];
  } catch {
    throw new Error("File tidak bisa dibaca. Pastikan file Excel (.xlsx) yang valid dan tidak diberi kata sandi.");
  }

  // Cari baris judul di 25 baris pertama: baris dengan kolom dikenali terbanyak.
  const cocok = (baris: unknown[]) => kolom.filter((k) => baris.some((c) => k.alias.includes(normal(c)))).length;
  let idx = -1;
  let terbaik = 0;
  for (let i = 0; i < Math.min(data.length, 25); i++) {
    const n = cocok(data[i] ?? []);
    if (n > terbaik) {
      terbaik = n;
      idx = i;
    }
  }
  if (idx < 0) throw new Error("Baris judul kolom tidak ditemukan. Gunakan template dari tombol “Unduh template”.");

  const judul = (data[idx] ?? []).map(normal);
  const posisi: Record<string, number> = {};
  for (const k of kolom) {
    const i = judul.findIndex((j) => k.alias.includes(j));
    if (i >= 0) posisi[k.kunci] = i;
  }
  const hilang = kolom.filter((k) => k.wajib && !(k.kunci in posisi)).map((k) => k.label);

  const baris: HasilBaca["baris"] = [];
  for (let i = idx + 1; i < data.length; i++) {
    const sel = data[i] ?? [];
    const nilai: Record<string, string> = {};
    let ada = false;
    for (const k of kolom) {
      const v = k.kunci in posisi ? teksSel(sel[posisi[k.kunci]]) : "";
      nilai[k.kunci] = v;
      if (v) ada = true;
    }
    // Lewati baris kosong & baris penomoran kolom/ keterangan yang tak berisi nama.
    if (ada) baris.push({ nomor: i + 1, nilai });
  }
  if (baris.length > MAKS_BARIS) throw new Error(`Maksimal ${MAKS_BARIS} baris per impor. Pecah file menjadi beberapa bagian.`);
  return { baris, dikenali: Object.keys(posisi), hilang };
}

/** Normalisasi nama kolom/ kelas untuk pencocokan (huruf kecil, tanpa tanda baca). */
export const normalKunci = normal;

// ---- Pembersih nilai umum ----
const BULAN: Record<string, string> = {
  januari: "01", februari: "02", maret: "03", april: "04", mei: "05", juni: "06", juli: "07",
  agustus: "08", september: "09", oktober: "10", november: "11", desember: "12",
  jan: "01", feb: "02", mar: "03", apr: "04", jun: "06", jul: "07", agu: "08", ags: "08", sep: "09", okt: "10", nov: "11", des: "12",
};

/** Mengubah beragam tulisan tanggal menjadi YYYY-MM-DD. Mengembalikan null jika tidak terbaca. */
export function ubahTanggal(teks: string): string | null {
  const t = teks.trim().toLowerCase();
  if (!t) return null;
  let y: string, m: string, d: string;
  let h: RegExpMatchArray | null;
  if ((h = t.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/))) [, y, m, d] = h;
  else if ((h = t.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/))) [, d, m, y] = h;
  else if ((h = t.match(/^(\d{1,2})\s+([a-z]+)\s+(\d{4})$/)) && BULAN[h[2]]) {
    d = h[1];
    m = BULAN[h[2]];
    y = h[3];
  } else return null;
  const tgl = new Date(Date.UTC(+y, +m - 1, +d));
  if (tgl.getUTCFullYear() !== +y || tgl.getUTCMonth() !== +m - 1 || tgl.getUTCDate() !== +d) return null;
  if (+y < 1940 || +y > new Date().getUTCFullYear()) return null;
  return `${y}-${m.padStart(2, "0")}-${d.padStart(2, "0")}`;
}

export function ubahJK(teks: string): "L" | "P" | null {
  const t = teks.trim().toLowerCase();
  if (["l", "laki-laki", "laki laki", "laki", "lk", "pria"].includes(t)) return "L";
  if (["p", "perempuan", "pr", "wanita"].includes(t)) return "P";
  return null;
}

/** Hanya angka; angka pendek dilengkapi nol di depan (Excel sering membuang nol di depan). */
export function ubahAngka(teks: string, panjang?: number): string {
  const d = teks.replace(/\D/g, "");
  return panjang && d && d.length < panjang ? d.padStart(panjang, "0") : d;
}
