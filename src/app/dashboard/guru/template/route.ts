import { responsExcel } from "@/lib/ekspor";
import { punya, penggunaSaatIni } from "@/lib/auth";

export async function GET() {
  const p = await penggunaSaatIni();
  if (!p || !punya(p, "guru.kelola")) return new Response("Tidak diizinkan", { status: 403 });
  return responsExcel(
    "template-impor-guru.xlsx",
    ["Nama", "Gelar Depan", "Gelar Belakang", "NIP", "NUPTK", "JK", "Tempat Lahir", "Tanggal Lahir", "Jenis PTK", "Jabatan", "Status Kepegawaian", "Mata Pelajaran", "HP", "Email"],
    [["Contoh Nama Guru", "", "S.Pd.", "198001012005011001", "", "L", "Tasikmalaya", "1980-01-01", "Guru Mapel", "Guru Matematika", "PNS", "Matematika", "081234567890", "contoh@email.com"]],
    [28, 12, 14, 22, 20, 6, 16, 14, 18, 22, 18, 24, 16, 26],
  );
}
