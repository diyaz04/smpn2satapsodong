export type HasilDaftar = { ok: boolean; pesan: string; nomor?: string; tgl?: string } | null;

export type StatusPendaftar = {
  nomor: string;
  nama: string;
  jalur: string;
  tanggal_lahir: string;
  tahun_ajaran: string;
  dibuat_pada: string;
  status_berkas: string;
  /** Status keputusan yang boleh dilihat pendaftar (sebelum pengumuman: "terdaftar"). */
  status: string;
  menunggu_pengumuman: boolean;
  pengumuman: string;
  catatan_publik: string | null;
  berkas: { id: string; label: string; status: string; catatan: string | null }[];
  daftar_ulang: { mulai: string; selesai: string } | null;
  sudah_daftar_ulang: boolean;
  bisa_surat: boolean;
};
export type HasilStatus = { ok: false; pesan: string } | { ok: true; data: StatusPendaftar } | null;
