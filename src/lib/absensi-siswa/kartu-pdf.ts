import "server-only";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { PDFDocument, rgb, StandardFonts, type PDFFont, type PDFPage } from "pdf-lib";
import qrcode from "qrcode-generator";

// Kartu siswa ukuran KTP (85,6 × 54 mm), 10 kartu per lembar A4 (2 × 5) dengan garis potong.
const aman = (t: string) => t.replace(/[^\x20-\x7E -ÿ]/g, "?");
const HIJAU = rgb(0.06, 0.36, 0.2);
const HITAM = rgb(0.1, 0.1, 0.1);
const ABU = rgb(0.45, 0.47, 0.45);
const KW = 242.6, KH = 153;

export type DataKartu = { nama: string; nis: string; nisn: string; kelas: string; teksQr: string };

function potong(t: string, font: PDFFont, ukuran: number, lebar: number) {
  let s = aman(t);
  while (s.length > 3 && font.widthOfTextAtSize(s, ukuran) > lebar) s = s.slice(0, -2);
  return s === aman(t) ? s : s.trimEnd() + "...";
}

function gambarQr(page: PDFPage, teks: string, x: number, y: number, ukuran: number) {
  const qr = qrcode(0, "M");
  qr.addData(teks);
  qr.make();
  const n = qr.getModuleCount();
  const m = ukuran / (n + 2);
  page.drawRectangle({ x, y, width: ukuran, height: ukuran, color: rgb(1, 1, 1) });
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
    if (qr.isDark(r, c)) page.drawRectangle({ x: x + (c + 1) * m, y: y + ukuran - (r + 2) * m, width: m + 0.2, height: m + 0.2, color: rgb(0.05, 0.05, 0.05) });
  }
}

export async function buatKartuPdf(sekolah: string, data: DataKartu[]): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const reg = await doc.embedFont(StandardFonts.Helvetica);
  const teb = await doc.embedFont(StandardFonts.HelveticaBold);
  let logo: Awaited<ReturnType<typeof doc.embedPng>> | null = null;
  try { logo = await doc.embedPng(await readFile(join(process.cwd(), "public", "logo-128.png"))); } catch { logo = null; }

  const x0 = (595 - KW * 2) / 2, y0 = (842 - KH * 5) / 2;
  for (let i = 0; i < data.length; i += 10) {
    const page = doc.addPage([595, 842]);
    for (let j = 0; j < 10 && i + j < data.length; j++) {
      const d = data[i + j];
      const x = x0 + (j % 2) * KW;
      const y = 842 - y0 - (Math.floor(j / 2) + 1) * KH;
      page.drawRectangle({ x, y, width: KW, height: KH, borderColor: rgb(0.7, 0.7, 0.7), borderWidth: 0.4, borderDashArray: [2, 2] });
      page.drawRectangle({ x: x + 6, y: y + KH - 38, width: KW - 12, height: 32, color: HIJAU });
      if (logo) page.drawImage(logo, { x: x + 10, y: y + KH - 35, width: 26, height: 26 });
      page.drawText("KARTU PELAJAR", { x: x + 42, y: y + KH - 21, size: 9, font: teb, color: rgb(1, 1, 1) });
      page.drawText(potong(sekolah, reg, 7, KW - 60), { x: x + 42, y: y + KH - 32, size: 7, font: reg, color: rgb(1, 1, 1) });
      const lebarTeks = KW - 12 - 96;
      page.drawText(potong(d.nama, teb, 10.5, lebarTeks), { x: x + 10, y: y + KH - 62, size: 10.5, font: teb, color: HITAM });
      page.drawText(`Kelas ${potong(d.kelas || "-", reg, 8.5, 100)}`, { x: x + 10, y: y + KH - 77, size: 8.5, font: reg, color: HITAM });
      page.drawText(`NIS  : ${potong(d.nis || "-", reg, 8.5, lebarTeks - 30)}`, { x: x + 10, y: y + KH - 91, size: 8.5, font: reg, color: HITAM });
      page.drawText(`NISN : ${potong(d.nisn || "-", reg, 8.5, lebarTeks - 30)}`, { x: x + 10, y: y + KH - 104, size: 8.5, font: reg, color: HITAM });
      gambarQr(page, d.teksQr, x + KW - 6 - 84, y + 24, 84);
      page.drawText("Pindai di gerbang untuk absen", { x: x + KW - 6 - 84, y: y + 14, size: 5.5, font: reg, color: ABU });
      page.drawText("Jaga kartu ini. Bila hilang, lapor ke sekolah.", { x: x + 10, y: y + 10, size: 6, font: reg, color: ABU });
    }
  }
  if (!data.length) doc.addPage([595, 842]);
  return doc.save();
}
