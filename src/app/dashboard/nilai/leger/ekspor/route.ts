import { NextResponse } from "next/server";
import { penggunaSaatIni, punya } from "@/lib/auth";
import { responsExcel } from "@/lib/ekspor";
import { supabaseServer } from "@/lib/supabase/server";
import { kelasAktifSemua } from "@/lib/absensi-siswa/rekap";
import { ambilKkm, ambilLeger } from "@/lib/nilai/data";

const UUID = /^[0-9a-f-]{36}$/i;

export async function GET(request: Request) {
  const p = await penggunaSaatIni();
  if (!p || !punya(p, "nilai.lihat_kelas", "nilai.lihat_semua")) return new NextResponse("Tidak diizinkan", { status: 403 });
  const u = new URL(request.url);
  const kelasId = u.searchParams.get("kelas") ?? "", semId = u.searchParams.get("semester") ?? "";
  if (!UUID.test(kelasId) || !UUID.test(semId)) return new NextResponse("Parameter tidak valid", { status: 400 });
  const db = await supabaseServer();
  const semua = punya(p, "nilai.lihat_semua", "nilai.kunci");
  const kelas = (await kelasAktifSemua(db)).find((k) => k.id === kelasId && (semua || k.wali_kelas_id === p.id));
  if (!kelas) return new NextResponse("Kelas tidak ditemukan", { status: 404 });
  const [leger, kkm] = await Promise.all([ambilLeger(db, semId, kelasId), ambilKkm(db)]);
  const judul = ["No", "NIS", "Nama", ...leger.mapel.map((m) => m.nama), "Rata-rata"];
  const baris = leger.baris.map((b, i) => [i + 1, b.nis ?? "", b.nama, ...leger.mapel.map((m) => b.per[m.id]), b.total]);
  baris.push([], ["", "", `KKM ${kkm}`]);
  return responsExcel(`leger-${kelas.nama}.xlsx`.replace(/\s+/g, "-"), judul, baris, [5, 14, 30, ...leger.mapel.map(() => 12), 11]);
}
