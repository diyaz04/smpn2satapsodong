import "server-only";
import { doc2bytes, kopSurat, mulai, tglId, tulis, baris, type Identitas } from "@/lib/spmb/pdf";
import { isiSurat, type PengaturanSurat, TEMPLATE_PANGGILAN, TEMPLATE_PERINGATAN } from "./inti";

export type DataSuratPelanggaran = {
  nomor: string; jenis_surat: "peringatan" | "panggilan"; tanggal: string;
  nama: string; nis: string | null; nisn: string | null; kelas: string | null;
  poin: number; ambang: number; tindakan: string; tahun_ajaran: string;
  nama_ortu: string | null;
};

export async function buatSuratPelanggaranPdf(i: Identitas, s: PengaturanSurat, d: DataSuratPelanggaran): Promise<Uint8Array> {
  const k = await mulai();
  await kopSurat(k, i);
  const panggilan = d.jenis_surat === "panggilan";
  tulis(k, panggilan ? "SURAT PANGGILAN ORANG TUA/WALI" : "SURAT PERINGATAN", { tengah: true, ukuran: 14, tebal: true, jarak: 16 });
  tulis(k, `Nomor: ${d.nomor}`, { tengah: true, ukuran: 10, warna: undefined, jarak: 26 });

  tulis(k, `Kepada Yth. Bapak/Ibu ${d.nama_ortu || "Orang Tua/Wali"} dari:`, { jarak: 20 });
  baris(k, "Nama siswa", d.nama);
  if (d.nis || d.nisn) baris(k, "NIS / NISN", `${d.nis ?? "-"} / ${d.nisn ?? "-"}`);
  baris(k, "Kelas", d.kelas ?? "");
  baris(k, "Total poin", `${d.poin} poin (tahun ajaran ${d.tahun_ajaran})`);
  k.y -= 8;
  const isi = isiSurat(panggilan ? s.isi_panggilan || TEMPLATE_PANGGILAN : s.isi_peringatan || TEMPLATE_PERINGATAN, {
    nama: d.nama, kelas: d.kelas ?? "-", poin: d.poin, ambang: d.ambang, tindakan: d.tindakan, tahun_ajaran: d.tahun_ajaran,
  });
  tulis(k, isi, { jarak: 14, lebar: 495 });
  k.y -= 8;
  tulis(k, "Demikian surat ini disampaikan. Atas perhatian dan kerja sama Bapak/Ibu, kami ucapkan terima kasih.", { jarak: 34 });

  const x = 340;
  tulis(k, `${s.tempat || i.kecamatan || ""}${s.tempat || i.kecamatan ? ", " : ""}${tglId(d.tanggal)}`, { x, lebar: 205, jarak: 14 });
  tulis(k, s.penandatangan_jabatan || "Kepala Sekolah", { x, lebar: 205, jarak: 62 });
  tulis(k, s.penandatangan_nama || "........................................", { x, lebar: 205, tebal: true, jarak: 13 });
  if (s.penandatangan_nip) tulis(k, `NIP ${s.penandatangan_nip}`, { x, lebar: 205, ukuran: 9.5 });
  return doc2bytes(k);
}
