import "server-only";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { PDFDocument, rgb, StandardFonts, type PDFFont, type PDFPage } from "pdf-lib";
import qrcode from "qrcode-generator";
import { NAMA_STATUS_BERKAS } from "./inti";

// Pembuat PDF sederhana (bukti pendaftaran & surat keterangan) memakai pdf-lib.
// Font bawaan PDF hanya mendukung Latin-1, jadi karakter lain diganti tanda tanya.

const HIJAU = rgb(0.06, 0.36, 0.2);
const ABU = rgb(0.4, 0.42, 0.4);
const HITAM = rgb(0.1, 0.1, 0.1);

const aman = (t: string) => t.replace(/[^\x20-\x7E -ÿ]/g, "?");

export type Identitas = { nama: string; alamat: string; npsn: string; kabupaten: string; kecamatan: string };

export function identitasDariPengaturan(i: Record<string, string> | undefined): Identitas {
  return {
    nama: i?.nama || "SMP Negeri Satu Atap 2 Sodonghilir",
    alamat: i?.alamat || "",
    npsn: i?.npsn || "",
    kabupaten: i?.kabupaten || "",
    kecamatan: i?.kecamatan || "",
  };
}

export type Konteks = { doc: PDFDocument; page: PDFPage; reg: PDFFont; teb: PDFFont; y: number };

export async function mulai(): Promise<Konteks> {
  const doc = await PDFDocument.create();
  const page = doc.addPage([595, 842]);
  return { doc, page, reg: await doc.embedFont(StandardFonts.Helvetica), teb: await doc.embedFont(StandardFonts.HelveticaBold), y: 800 };
}

export function pecah(teks: string, font: PDFFont, ukuran: number, lebar: number): string[] {
  const hasil: string[] = [];
  for (const para of aman(teks).split("\n")) {
    let baris = "";
    for (const kata of para.split(/\s+/).filter(Boolean)) {
      const coba = baris ? `${baris} ${kata}` : kata;
      if (font.widthOfTextAtSize(coba, ukuran) > lebar && baris) {
        hasil.push(baris);
        baris = kata;
      } else baris = coba;
    }
    hasil.push(baris);
  }
  return hasil;
}

export function tulis(k: Konteks, teks: string, o: { x?: number; ukuran?: number; tebal?: boolean; warna?: ReturnType<typeof rgb>; lebar?: number; tengah?: boolean; jarak?: number } = {}) {
  const ukuran = o.ukuran ?? 10.5;
  const font = o.tebal ? k.teb : k.reg;
  const x0 = o.x ?? 50;
  const lebar = o.lebar ?? 595 - 50 - x0;
  for (const baris of pecah(teks, font, ukuran, lebar)) {
    const x = o.tengah ? (595 - font.widthOfTextAtSize(baris, ukuran)) / 2 : x0;
    k.page.drawText(baris, { x, y: k.y, size: ukuran, font, color: o.warna ?? HITAM });
    k.y -= o.jarak ?? ukuran * 1.45;
  }
}

export async function kopSurat(k: Konteks, i: Identitas) {
  try {
    const png = await readFile(join(process.cwd(), "public", "logo-128.png"));
    const gambar = await k.doc.embedPng(png);
    k.page.drawImage(gambar, { x: 50, y: 765, width: 54, height: 54 });
  } catch {
    /* logo opsional */
  }
  k.y = 812;
  tulis(k, "PEMERINTAH " + (i.kabupaten || "").toUpperCase(), { tengah: true, ukuran: 9.5, warna: ABU, jarak: 13 });
  tulis(k, i.nama.toUpperCase(), { tengah: true, ukuran: 14, tebal: true, warna: HIJAU, jarak: 17 });
  const kecil = [i.alamat, i.npsn && `NPSN ${i.npsn}`].filter(Boolean).join(" | ");
  if (kecil) tulis(k, kecil, { tengah: true, ukuran: 8.5, warna: ABU, lebar: 440, x: 80, jarak: 11 });
  k.page.drawLine({ start: { x: 50, y: 758 }, end: { x: 545, y: 758 }, thickness: 1.6, color: HIJAU });
  k.y = 735;
}

function gambarQr(k: Konteks, teks: string, x: number, yAtas: number, ukuran: number) {
  const qr = qrcode(0, "M");
  qr.addData(teks);
  qr.make();
  const n = qr.getModuleCount();
  const m = ukuran / (n + 2); // + 2 = bingkai putih
  k.page.drawRectangle({ x, y: yAtas - ukuran, width: ukuran, height: ukuran, color: rgb(1, 1, 1), borderColor: rgb(0.8, 0.8, 0.8), borderWidth: 0.5 });
  for (let r = 0; r < n; r++)
    for (let c = 0; c < n; c++)
      if (qr.isDark(r, c)) k.page.drawRectangle({ x: x + (c + 1) * m, y: yAtas - (r + 2) * m, width: m + 0.2, height: m + 0.2, color: HITAM });
}

export const tglPanjangId = (iso: string) => new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Jakarta" }).format(new Date(iso));
export const tglId = (tgl: string) => tglPanjangId(tgl + "T00:00:00+07:00");

export function baris(k: Konteks, label: string, nilai: string) {
  const y = k.y;
  k.page.drawText(aman(label), { x: 50, y, size: 10.5, font: k.reg, color: ABU });
  k.page.drawText(":", { x: 170, y, size: 10.5, font: k.reg, color: ABU });
  const awal = k.y;
  k.y = y;
  tulis(k, nilai || "-", { x: 180, tebal: true, lebar: 365 });
  if (k.y === awal) k.y -= 15;
  k.y -= 3;
}

export type DataBukti = {
  nomor: string; nama: string; tempat_lahir: string | null; tanggal_lahir: string; jenis_kelamin: string; asal_sekolah: string | null;
  no_hp: string; jalur: string; dibuat_pada: string; tahun_ajaran: string;
  berkas: { label: string; status: string }[];
};

export async function buatBuktiPdf(i: Identitas, d: DataBukti, urlStatus: string): Promise<Uint8Array> {
  const k = await mulai();
  await kopSurat(k, i);
  tulis(k, "BUKTI PENDAFTARAN", { tengah: true, ukuran: 15, tebal: true, jarak: 18 });
  tulis(k, `Seleksi Penerimaan Murid Baru Tahun Ajaran ${d.tahun_ajaran}`, { tengah: true, ukuran: 10.5, warna: ABU, jarak: 28 });

  // Kotak nomor
  k.page.drawRectangle({ x: 50, y: k.y - 40, width: 495, height: 52, color: rgb(0.93, 0.97, 0.94), borderColor: HIJAU, borderWidth: 0.8 });
  k.page.drawText("NOMOR PENDAFTARAN", { x: 64, y: k.y - 8, size: 8.5, font: k.reg, color: ABU });
  k.page.drawText(aman(d.nomor), { x: 64, y: k.y - 30, size: 20, font: k.teb, color: HIJAU });
  k.y -= 72;

  baris(k, "Nama lengkap", d.nama);
  baris(k, "Jenis kelamin", d.jenis_kelamin === "L" ? "Laki-laki" : "Perempuan");
  baris(k, "Tempat, tanggal lahir", `${d.tempat_lahir ?? "-"}, ${tglId(d.tanggal_lahir)}`);
  baris(k, "Asal sekolah", d.asal_sekolah ?? "");
  baris(k, "No. HP orang tua", d.no_hp);
  baris(k, "Jalur pendaftaran", d.jalur);
  baris(k, "Tanggal mendaftar", tglPanjangId(d.dibuat_pada));

  k.y -= 8;
  tulis(k, "Berkas yang diunggah", { tebal: true, jarak: 16 });
  if (d.berkas.length === 0) tulis(k, "Belum ada berkas.", { warna: ABU });
  for (const b of d.berkas) tulis(k, `- ${b.label}  (${NAMA_STATUS_BERKAS[b.status] ?? b.status})`, { x: 56 });

  k.y -= 14;
  const yQr = k.y;
  gambarQr(k, urlStatus, 50, yQr, 96);
  k.y = yQr - 8;
  tulis(k, "Cek status pendaftaran Anda", { x: 160, tebal: true, jarak: 15 });
  tulis(k, `Buka ${urlStatus.replace(/#.*$/, "")} lalu masukkan nomor pendaftaran dan tanggal lahir. Pindai kode QR di samping untuk membukanya langsung.`, { x: 160, lebar: 385, ukuran: 9.5, warna: ABU });
  k.y = yQr - 120;
  tulis(k, "Simpan bukti ini. Dokumen ini dibuat otomatis oleh sistem dan bukan tanda bahwa pendaftar telah diterima; hasil seleksi diumumkan sesuai jadwal panitia.", { ukuran: 9, warna: ABU });
  return doc2bytes(k);
}

export const doc2bytes = (k: Konteks) => k.doc.save();

export type DataSurat = {
  nomor: string; nama: string; tempat_lahir: string | null; tanggal_lahir: string; asal_sekolah: string | null; jalur: string;
  tahun_ajaran: string; nis: string | null;
  daftar_ulang_mulai: string; daftar_ulang_selesai: string;
  penandatangan_nama: string; penandatangan_nip: string; penandatangan_jabatan: string; tempat_surat: string; tanggal_surat: string;
};

export async function buatSuratDiterimaPdf(i: Identitas, d: DataSurat, urlStatus: string): Promise<Uint8Array> {
  const k = await mulai();
  await kopSurat(k, i);
  tulis(k, "SURAT KETERANGAN DITERIMA", { tengah: true, ukuran: 14, tebal: true, jarak: 16 });
  tulis(k, `Nomor pendaftaran: ${d.nomor}`, { tengah: true, ukuran: 10, warna: ABU, jarak: 30 });

  tulis(k, `Kepala ${i.nama} menerangkan bahwa:`, { jarak: 20 });
  baris(k, "Nama", d.nama);
  baris(k, "Tempat, tanggal lahir", `${d.tempat_lahir ?? "-"}, ${tglId(d.tanggal_lahir)}`);
  baris(k, "Asal sekolah", d.asal_sekolah ?? "");
  baris(k, "Jalur pendaftaran", d.jalur);
  if (d.nis) baris(k, "Nomor induk sekolah", d.nis);
  k.y -= 8;
  tulis(k, `dinyatakan DITERIMA sebagai peserta didik baru ${i.nama} Tahun Ajaran ${d.tahun_ajaran}.`, { jarak: 20 });

  const du = [d.daftar_ulang_mulai && tglId(d.daftar_ulang_mulai), d.daftar_ulang_selesai && d.daftar_ulang_selesai !== d.daftar_ulang_mulai && tglId(d.daftar_ulang_selesai)].filter(Boolean).join(" s.d. ");
  tulis(k, du ? `Daftar ulang dilaksanakan pada ${du} dengan membawa surat ini beserta berkas asli yang diminta panitia.` : "Daftar ulang dilaksanakan sesuai jadwal dari panitia dengan membawa surat ini beserta berkas asli yang diminta panitia.", { jarak: 20 });
  tulis(k, "Demikian surat keterangan ini dibuat untuk dipergunakan sebagaimana mestinya.", { jarak: 36 });

  const x = 340;
  tulis(k, `${d.tempat_surat || i.kecamatan || ""}${d.tempat_surat || i.kecamatan ? ", " : ""}${tglPanjangId(d.tanggal_surat)}`, { x, lebar: 205, jarak: 14 });
  tulis(k, d.penandatangan_jabatan || "Kepala Sekolah", { x, lebar: 205, jarak: 62 });
  tulis(k, d.penandatangan_nama || "........................................", { x, lebar: 205, tebal: true, jarak: 13 });
  if (d.penandatangan_nip) tulis(k, `NIP ${d.penandatangan_nip}`, { x, lebar: 205, ukuran: 9.5 });
  gambarQr(k, urlStatus, 50, k.y + 20, 72);
  return doc2bytes(k);
}

export function responsPdf(bytes: Uint8Array, nama: string) {
  return new Response(Buffer.from(bytes), {
    headers: { "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="${nama}"`, "Cache-Control": "no-store" },
  });
}
