import { responsExcel } from "@/lib/ekspor";
import { punya, penggunaSaatIni } from "@/lib/auth";

export async function GET() {
  const p = await penggunaSaatIni();
  if (!p || !punya(p, "siswa.kelola")) return new Response("Tidak diizinkan", { status: 403 });
  return responsExcel(
    "template-impor-siswa.xlsx",
    ["Nama", "NIPD", "JK", "NISN", "Tempat Lahir", "Tanggal Lahir", "NIK", "Agama", "Alamat", "RT", "RW", "Kelurahan", "Kecamatan", "Nama Ayah", "Nama Ibu", "Nama Wali", "HP", "Sekolah Asal", "Rombel Saat Ini"],
    [["Contoh Nama Siswa", "1234", "L", "0123456789", "Tasikmalaya", "2012-05-03", "3206000000000000", "Islam", "Kp. Contoh", "01", "02", "Sodonghilir", "Sodonghilir", "Nama Ayah", "Nama Ibu", "", "081234567890", "SDN Contoh 1", "7A"]],
    [28, 10, 5, 14, 16, 14, 20, 10, 24, 5, 5, 16, 16, 22, 22, 18, 16, 22, 14],
  );
}
