import { responsExcel } from "@/lib/ekspor";
import { punya, penggunaSaatIni } from "@/lib/auth";
import { supabaseServer } from "@/lib/supabase/server";

export async function GET(req: Request) {
  const p = await penggunaSaatIni();
  if (!p || !punya(p, "siswa.kelola")) return new Response("Tidak diizinkan", { status: 403 });
  const status = new URL(req.url).searchParams.get("status") ?? "aktif";
  const db = await supabaseServer();
  const { data: ta } = await db.from("tahun_ajaran").select("id").eq("aktif", true).maybeSingle();
  let kueri = db.from("siswa").select("id, nama, nis, nisn, nik, jenis_kelamin, tempat_lahir, tanggal_lahir, agama, alamat, rt, rw, desa, kecamatan, nama_ayah, nama_ibu, nama_wali, no_hp_ortu, asal_sekolah, status").order("nama").limit(5000);
  if (status !== "semua") kueri = kueri.eq("status", status);
  const [{ data }, { data: ang }, { data: kelas }] = await Promise.all([
    kueri,
    ta ? db.from("anggota_kelas").select("siswa_id, kelas_id").eq("tahun_ajaran_id", ta.id).limit(5000) : Promise.resolve({ data: [] }),
    ta ? db.from("kelas").select("id, nama").eq("tahun_ajaran_id", ta.id) : Promise.resolve({ data: [] }),
  ]);
  const nk = new Map((kelas ?? []).map((k) => [k.id, k.nama]));
  const ks = new Map((ang ?? []).map((a) => [a.siswa_id, nk.get(a.kelas_id) ?? ""]));
  return responsExcel(
    "data-siswa.xlsx",
    ["Nama", "NIPD", "NISN", "NIK", "JK", "Tempat Lahir", "Tanggal Lahir", "Agama", "Alamat", "RT", "RW", "Kelurahan", "Kecamatan", "Nama Ayah", "Nama Ibu", "Nama Wali", "HP", "Sekolah Asal", "Rombel Saat Ini", "Status"],
    (data ?? []).map((s) => [s.nama, s.nis, s.nisn, s.nik, s.jenis_kelamin, s.tempat_lahir, s.tanggal_lahir, s.agama, s.alamat, s.rt, s.rw, s.desa, s.kecamatan, s.nama_ayah, s.nama_ibu, s.nama_wali, s.no_hp_ortu, s.asal_sekolah, ks.get(s.id) ?? "", s.status]),
    [30, 12, 14, 20, 5, 16, 14, 10, 34, 5, 5, 18, 18, 24, 24, 24, 16, 26, 14, 10],
  );
}
