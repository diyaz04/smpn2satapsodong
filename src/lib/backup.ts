import "server-only";
import writeExcelFile from "write-excel-file/node";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { namaLembar, nilaiSel } from "./backup-inti";

/** Urutan lembar di file backup. Sengaja TIDAK memuat: kode kartu siswa, rujukan berkas Cloudinary, pembatas laju. */
const LEMBAR: { nama: string; tabel: string; urut: string }[] = [
  { nama: "Siswa", tabel: "siswa", urut: "nama" },
  { nama: "Guru", tabel: "guru", urut: "nama" },
  { nama: "Tahun Ajaran", tabel: "tahun_ajaran", urut: "mulai" },
  { nama: "Semester", tabel: "semester", urut: "mulai" },
  { nama: "Kelas", tabel: "kelas", urut: "nama" },
  { nama: "Anggota Kelas", tabel: "anggota_kelas", urut: "dibuat_pada" },
  { nama: "Mapel", tabel: "mapel", urut: "urutan" },
  { nama: "Jadwal", tabel: "jadwal", urut: "hari" },
  { nama: "Hari Libur", tabel: "hari_libur", urut: "mulai" },
  { nama: "Absensi Siswa", tabel: "absensi_siswa", urut: "tanggal" },
  { nama: "Absensi Guru", tabel: "absensi_guru", urut: "tanggal" },
  { nama: "Izin Guru", tabel: "izin_guru", urut: "dibuat_pada" },
  { nama: "Komponen Nilai", tabel: "komponen_nilai", urut: "dibuat_pada" },
  { nama: "Nilai", tabel: "nilai", urut: "diubah_pada" },
  { nama: "Jenis Pelanggaran", tabel: "jenis_pelanggaran", urut: "poin" },
  { nama: "Ambang Pelanggaran", tabel: "ambang_pelanggaran", urut: "poin_min" },
  { nama: "Pelanggaran", tabel: "pelanggaran", urut: "tanggal" },
  { nama: "Prestasi", tabel: "prestasi", urut: "tanggal" },
  { nama: "Surat Pelanggaran", tabel: "surat_pelanggaran", urut: "nomor" },
  { nama: "Kasus BK", tabel: "kasus_bk", urut: "dibuat_pada" },
  { nama: "Catatan Pembinaan", tabel: "catatan_pembinaan", urut: "tanggal" },
  { nama: "SPMB Jalur", tabel: "spmb_jalur", urut: "urutan" },
  { nama: "SPMB Pendaftar", tabel: "spmb_pendaftar", urut: "nomor" },
  { nama: "Berita", tabel: "berita", urut: "dibuat_pada" },
  { nama: "Landing Section", tabel: "landing_section", urut: "urutan" },
  { nama: "Pengguna", tabel: "profil", urut: "nama_lengkap" },
];

const HALAMAN = 1000;

async function ambilSemua(db: ReturnType<typeof supabaseAdmin>, tabel: string, urut: string) {
  const semua: Record<string, unknown>[] = [];
  for (let dari = 0; dari < 200_000; dari += HALAMAN) {
    const { data, error } = await db.from(tabel).select("*").order(urut, { ascending: true }).range(dari, dari + HALAMAN - 1);
    if (error) throw new Error(`Gagal membaca ${tabel}: ${error.message}`);
    semua.push(...(data ?? []));
    if ((data?.length ?? 0) < HALAMAN) break;
  }
  return semua;
}

/** Buat file .xlsx berisi satu lembar per tabel penting. Hanya dipanggil setelah pemeriksaan admin. */
export async function buatBackupExcel(): Promise<{ buffer: Buffer; jumlah: Record<string, number> }> {
  const db = supabaseAdmin();
  const jumlah: Record<string, number> = {};
  const lembar: { data: unknown[][]; sheet: string; columns: { width: number }[] }[] = [];
  for (const l of LEMBAR) {
    let baris: Record<string, unknown>[] = [];
    try {
      baris = await ambilSemua(db, l.tabel, l.urut);
    } catch (e) {
      // satu tabel gagal tidak boleh menggagalkan seluruh backup: tandai di lembarnya
      lembar.push({ sheet: namaLembar(l.nama), data: [[{ value: "Gagal dibaca", fontWeight: "bold" }], [{ value: e instanceof Error ? e.message : "kesalahan" }]], columns: [{ width: 60 }] });
      jumlah[l.nama] = -1;
      continue;
    }
    jumlah[l.nama] = baris.length;
    const kolom = baris.length ? Object.keys(baris[0]) : [];
    const data: unknown[][] = kolom.length
      ? [kolom.map((k) => ({ value: k, fontWeight: "bold", backgroundColor: "#DCEBDD" })), ...baris.map((b) => kolom.map((k) => { const v = nilaiSel(b[k]); return v === null ? null : { value: v }; }))]
      : [[{ value: "(belum ada data)", fontWeight: "bold" }]];
    lembar.push({ sheet: namaLembar(l.nama), data, columns: (kolom.length ? kolom : ["-"]).map(() => ({ width: 20 })) });
  }
  const buffer = await writeExcelFile(lembar as never).toBuffer();
  return { buffer: Buffer.from(buffer), jumlah };
}
