import { z } from "zod";
import { FIELD_INTI } from "./inti";
import type { FieldPublik } from "./pengaturan";

const kosongJadiNull = (v: string) => (v === "" ? null : v);

/** Bentuk isian inti yang valid. Dipakai pendaftaran publik & input manual panitia. */
export function skemaInti(opsi: { hpWajib?: boolean } = {}) {
  const bentuk: Record<string, z.ZodType> = {};
  for (const f of FIELD_INTI) {
    let s: z.ZodType;
    if (f.tipe === "jk") {
      s = z.enum(["L", "P"], { error: "Pilih jenis kelamin" });
    } else if (f.tipe === "tanggal") {
      s = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, `${f.label} tidak valid`).refine((v) => {
        const t = new Date(v + "T00:00:00Z").getTime();
        return t > Date.UTC(1990, 0, 1) && t < Date.now();
      }, `${f.label} tidak masuk akal`);
    } else if (f.tipe === "angka" && f.panjang) {
      const pola = new RegExp(`^\\d{${f.panjang}}$`);
      s = z.string().trim().refine((v) => v === "" || pola.test(v), `${f.label} harus ${f.panjang} digit angka`).transform(kosongJadiNull);
    } else if (f.tipe === "hp") {
      const wajib = opsi.hpWajib ?? true;
      s = z.string().trim().refine((v) => (wajib ? /^[0-9+\s-]{8,20}$/.test(v) : v === "" || /^[0-9+\s-]{8,20}$/.test(v)), "No. HP tidak valid");
    } else {
      const dasar = z.string().trim().max(f.maks, `${f.label} maksimal ${f.maks} karakter`);
      s = f.wajib ? dasar.min(1, `${f.label} wajib diisi`) : dasar.transform(kosongJadiNull);
    }
    bentuk[f.nama] = s;
  }
  return z.object(bentuk);
}

/** Cocokkan isian tambahan (form builder) dengan isi formulir; kunci di FormData: "tambahan_<kunci>". */
export function bacaTambahan(field: FieldPublik[], ambil: (nama: string) => string): { data: Record<string, string>; galat: string | null } {
  const data: Record<string, string> = {};
  for (const f of field) {
    const v = ambil(`tambahan_${f.kunci}`).trim().slice(0, 500);
    if (!v) {
      if (f.wajib) return { data, galat: `${f.label} wajib diisi` };
      continue;
    }
    if (f.tipe === "angka" && !/^-?\d+([.,]\d+)?$/.test(v)) return { data, galat: `${f.label} harus berupa angka` };
    if (f.tipe === "tanggal" && !/^\d{4}-\d{2}-\d{2}$/.test(v)) return { data, galat: `${f.label} bukan tanggal yang valid` };
    if (f.tipe === "pilih" && !f.pilihan.includes(v)) return { data, galat: `Pilihan ${f.label} tidak valid` };
    data[f.kunci] = v;
  }
  return { data, galat: null };
}

/** Syarat berkas yang berlaku untuk satu jalur (syarat umum + khusus jalur). */
export const syaratUntukJalur = <T extends { jalur_id: string | null }>(syarat: T[], jalurId: string) =>
  syarat.filter((s) => s.jalur_id === null || s.jalur_id === jalurId);
