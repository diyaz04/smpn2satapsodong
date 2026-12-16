import { punya, penggunaSaatIni } from "@/lib/auth";
import { responsExcel } from "@/lib/ekspor";
import { supabaseServer } from "@/lib/supabase/server";
import { NAMA_STATUS_BERKAS, NAMA_STATUS_SPMB } from "@/lib/spmb/inti";

export async function GET() {
  const p = await penggunaSaatIni();
  if (!p || !punya(p, "spmb.kelola")) return new Response("Tidak diizinkan", { status: 403 });
  const db = await supabaseServer();
  const [{ data }, { data: jalur }, { data: field }] = await Promise.all([
    db.from("spmb_pendaftar").select("nomor, nama, jenis_kelamin, nisn, nik, tempat_lahir, tanggal_lahir, agama, asal_sekolah, alamat, rt, rw, desa, kecamatan, nama_ayah, nama_ibu, nama_wali, no_hp, jalur_id, skor, jarak_km, status_berkas, status, daftar_ulang_pada, dibuat_pada, data_tambahan").order("nomor").limit(10000),
    db.from("spmb_jalur").select("id, nama"),
    db.from("spmb_field").select("kunci, label").order("urutan"),
  ]);
  const nj = new Map((jalur ?? []).map((j) => [j.id, j.nama]));
  const tambahan = field ?? [];
  return responsExcel(
    "pendaftar-spmb.xlsx",
    ["Nomor", "Nama", "JK", "NISN", "NIK", "Tempat Lahir", "Tanggal Lahir", "Agama", "Asal Sekolah", "Alamat", "RT", "RW", "Desa", "Kecamatan", "Ayah", "Ibu", "Wali", "HP", "Jalur", "Skor", "Jarak (km)", "Status Berkas", "Keputusan", "Daftar Ulang", "Tanggal Daftar", ...tambahan.map((t) => t.label)],
    (data ?? []).map((d) => [
      d.nomor, d.nama, d.jenis_kelamin, d.nisn, d.nik, d.tempat_lahir, d.tanggal_lahir, d.agama, d.asal_sekolah, d.alamat, d.rt, d.rw, d.desa, d.kecamatan,
      d.nama_ayah, d.nama_ibu, d.nama_wali, d.no_hp, nj.get(d.jalur_id) ?? "", d.skor, d.jarak_km, NAMA_STATUS_BERKAS[d.status_berkas], NAMA_STATUS_SPMB[d.status],
      d.daftar_ulang_pada ? "Ya" : "", d.dibuat_pada.slice(0, 10), ...tambahan.map((t) => (d.data_tambahan as Record<string, string>)?.[t.kunci] ?? ""),
    ]),
    [16, 28, 5, 13, 19, 16, 13, 10, 24, 30, 5, 5, 16, 16, 22, 22, 22, 15, 16, 8, 9, 18, 16, 10, 13],
  );
}
