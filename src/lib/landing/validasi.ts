import { z } from "zod";
import { POLA_TAUTAN } from "@/lib/teks";
import type { Bidang } from "./bidang";

const POLA_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Nama kunci tempat nilai bidang disimpan (bidang gambar menyimpan ID berkas). */
export const kunciBidang = (b: Bidang) => (b.tipe === "gambar" ? `${b.nama}_berkas_id` : b.nama);

function skemaBidang(b: Bidang): z.ZodType<string> {
  const kosong = (v: unknown) => (typeof v === "string" ? v : "");
  const syarat = (s: z.ZodString) => (b.wajib ? s.min(1, `${b.label} wajib diisi`) : s);
  switch (b.tipe) {
    case "teks":
      return z.preprocess(kosong, syarat(z.string().trim().max(b.maks ?? 120, `${b.label} maksimal ${b.maks ?? 120} karakter`))) as z.ZodType<string>;
    case "area":
    case "markdown":
      return z.preprocess(kosong, syarat(z.string().trim().max(b.maks ?? 5000, `${b.label} maksimal ${b.maks ?? 5000} karakter`))) as z.ZodType<string>;
    case "email":
      return z.preprocess(
        kosong,
        z.string().trim().toLowerCase().max(b.maks ?? 120).refine((v) => v === "" || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), `${b.label} tidak valid`),
      ) as z.ZodType<string>;
    case "tautan":
      return z.preprocess(
        kosong,
        syarat(z.string().trim().max(500)).refine((v) => v === "" || POLA_TAUTAN.test(v), `${b.label} harus diawali / atau https://`),
      ) as z.ZodType<string>;
    case "angka":
      return z.preprocess(
        kosong,
        z.string().trim().refine((v) => {
          if (v === "") return !b.wajib;
          const n = Number(v);
          return Number.isFinite(n) && (!b.batas || (n >= b.batas[0] && n <= b.batas[1]));
        }, `${b.label} tidak valid`),
      ) as z.ZodType<string>;
    case "pilih": {
      const nilai = (b.pilihan ?? []).map((p) => p.nilai);
      return z.preprocess(kosong, z.string().refine((v) => v === "" || nilai.includes(v), `${b.label} tidak valid`)) as z.ZodType<string>;
    }
    case "gambar":
      return z.preprocess(kosong, z.string().refine((v) => v === "" || POLA_UUID.test(v), `${b.label} tidak valid`)) as z.ZodType<string>;
  }
}

/** Skema validasi dari daftar bidang. Bidang di luar daftar dibuang (tidak pernah tersimpan). */
export function skemaDari(bidang: Bidang[]) {
  return z.object(Object.fromEntries(bidang.map((b) => [kunciBidang(b), skemaBidang(b)])));
}
