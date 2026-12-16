import { z } from "zod";

export const KUNCI_PENGATURAN = "spmb.pengaturan";

const tanggalOpsional = z.string().trim().default("").refine((v) => v === "" || /^\d{4}-\d{2}-\d{2}$/.test(v), "Tanggal tidak valid");
const teks = (maks: number) => z.string().trim().max(maks, `Maksimal ${maks} karakter`).default("");

export const skemaPengaturan = z.object({
  aktif: z.boolean().default(false),
  tahun_ajaran: z.string().trim().regex(/^\d{4}\/\d{4}$/, "Tahun ajaran harus berbentuk 2027/2028").default(""),
  buka: tanggalOpsional,
  tutup: tanggalOpsional,
  /** ISO UTC; kosong = hasil langsung terlihat begitu panitia menetapkan. */
  pengumuman: z.string().default(""),
  daftar_ulang_mulai: tanggalOpsional,
  daftar_ulang_selesai: tanggalOpsional,
  pengantar: teks(1200),
  kontak: teks(300),
  format_nis: z.string().trim().max(30).default("").refine((v) => v === "" || /^[A-Za-z0-9{}\-/.]*#{2,8}[A-Za-z0-9{}\-/.]*$/.test(v), "Format NIS harus memuat deretan # (mis. {TAHUN}####)"),
  brosur_berkas_id: z.string().default(""),
  brosur_url: z.string().default(""),
  penandatangan_nama: teks(120),
  penandatangan_nip: teks(30),
  penandatangan_jabatan: teks(80),
  tempat_surat: teks(60),
});
export type PengaturanSpmb = z.infer<typeof skemaPengaturan>;

export function bacaPengaturan(mentah: unknown): PengaturanSpmb {
  const r = skemaPengaturan.safeParse(mentah ?? {});
  return r.success ? r.data : skemaPengaturan.parse({});
}

const WIB_OFFSET = 7 * 3600 * 1000;
/** Tanggal hari ini menurut WIB, format YYYY-MM-DD. */
export const hariIniWib = (now: Date) => new Date(now.getTime() + WIB_OFFSET).toISOString().slice(0, 10);

export type StatusPeriode = "nonaktif" | "belum" | "buka" | "tutup";
export function statusPeriode(p: Pick<PengaturanSpmb, "aktif" | "buka" | "tutup">, now: Date): StatusPeriode {
  if (!p.aktif) return "nonaktif";
  const h = hariIniWib(now);
  if (p.buka && h < p.buka) return "belum";
  if (p.tutup && h > p.tutup) return "tutup";
  return "buka";
}

/** Hasil seleksi baru boleh dilihat pendaftar bila waktu pengumuman sudah lewat. */
export const sudahDiumumkan = (p: Pick<PengaturanSpmb, "pengumuman">, now: Date) => !p.pengumuman || new Date(p.pengumuman).getTime() <= now.getTime();

export type JalurPublik = { id: string; kode: string; nama: string; deskripsi: string | null; persyaratan: string | null; kuota: number };
export type SyaratPublik = { id: string; jalur_id: string | null; label: string; wajib: boolean };
export type FieldPublik = { kunci: string; label: string; tipe: "teks" | "angka" | "tanggal" | "pilih" | "area"; wajib: boolean; pilihan: string[] };
export type DataSpmbPublik = { pengaturan: PengaturanSpmb; jalur: JalurPublik[]; syarat: SyaratPublik[]; field: FieldPublik[] };

export function bacaDataPublik(mentah: unknown): DataSpmbPublik {
  const m = (mentah ?? {}) as Record<string, unknown>;
  const arr = <T,>(x: unknown) => (Array.isArray(x) ? (x as T[]) : []);
  return {
    pengaturan: bacaPengaturan(m.pengaturan),
    jalur: arr<JalurPublik>(m.jalur),
    syarat: arr<SyaratPublik>(m.syarat),
    field: arr<FieldPublik>(m.field).map((f) => ({ ...f, pilihan: arr<string>(f.pilihan) })),
  };
}
