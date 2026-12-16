import { responsExcel } from "@/lib/ekspor";
import { punya, penggunaSaatIni } from "@/lib/auth";
import { supabaseServer } from "@/lib/supabase/server";

export async function GET() {
  const p = await penggunaSaatIni();
  if (!p || !punya(p, "guru.kelola")) return new Response("Tidak diizinkan", { status: 403 });
  const db = await supabaseServer();
  const { data } = await db.from("guru").select("nama, nip, nuptk, jenis_kelamin, tempat_lahir, tanggal_lahir, jenis, jabatan, status_pegawai, mapel_diampu, no_hp, email, aktif").order("nama");
  return responsExcel(
    "data-guru.xlsx",
    ["Nama", "NIP", "NUPTK", "JK", "Tempat Lahir", "Tanggal Lahir", "Jenis PTK", "Jabatan", "Status Kepegawaian", "Mata Pelajaran", "HP", "Email", "Status"],
    (data ?? []).map((g) => [g.nama, g.nip, g.nuptk, g.jenis_kelamin, g.tempat_lahir, g.tanggal_lahir, g.jenis === "guru" ? "Guru" : "Tenaga Kependidikan", g.jabatan, g.status_pegawai, g.mapel_diampu, g.no_hp, g.email, g.aktif ? "Aktif" : "Nonaktif"]),
    [32, 22, 20, 6, 16, 14, 20, 24, 20, 28, 16, 28, 10],
  );
}
