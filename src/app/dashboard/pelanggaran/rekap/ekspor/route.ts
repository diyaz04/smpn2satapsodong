import { NextResponse } from "next/server";
import { penggunaSaatIni, punya } from "@/lib/auth";
import { responsExcel } from "@/lib/ekspor";
import { supabaseServer } from "@/lib/supabase/server";
import { kelasAktifSemua } from "@/lib/absensi-siswa/rekap";
import { NAMA_KATEGORI } from "@/lib/pelanggaran/inti";
import { BULAN_OK, rekapBulan, rekapKelas } from "@/lib/pelanggaran/rekap";

export async function GET(request: Request) {
  const p = await penggunaSaatIni();
  if (!p || !punya(p, "pelanggaran.input", "pelanggaran.input_kelas", "pelanggaran.kelola", "pelanggaran.atur", "pelanggaran.lihat")) return new NextResponse("Tidak diizinkan", { status: 403 });
  const u = new URL(request.url);
  const db = await supabaseServer();
  if (u.searchParams.get("mode") === "bulan") {
    const bulan = u.searchParams.get("bulan") ?? "";
    if (!BULAN_OK.test(bulan)) return new NextResponse("Bulan tidak valid", { status: 400 });
    const r = await rekapBulan(db, bulan);
    return responsExcel(`pelanggaran-${bulan}.xlsx`, ["Tanggal", "Siswa", "Kelas", "Pelanggaran", "Kategori", "Poin"],
      r.rincian.map((x) => [x.tanggal, x.siswa?.nama ?? "", x.kelas?.nama ?? "", x.jenis_nama, NAMA_KATEGORI[x.kategori], x.poin]), [12, 28, 8, 40, 10, 7]);
  }
  const semua = punya(p, "pelanggaran.input", "pelanggaran.kelola", "pelanggaran.atur", "pelanggaran.lihat");
  const kelas = (await kelasAktifSemua(db)).find((k) => k.id === u.searchParams.get("kelas") && (semua || k.wali_kelas_id === p.id));
  if (!kelas) return new NextResponse("Kelas tidak ditemukan", { status: 404 });
  const r = await rekapKelas(db, kelas.id);
  return responsExcel(`pelanggaran-${kelas.nama}.xlsx`.replace(/\s+/g, "-"), ["Nama", "NIS", "Kejadian", "Total poin", "Prestasi"], r.baris.map((s) => [s.nama, s.nis ?? "", s.n, s.poin, s.prestasi]), [30, 14, 10, 11, 10]);
}
