import { NextResponse } from "next/server";
import { penggunaSaatIni } from "@/lib/auth";
import { responsExcel } from "@/lib/ekspor";
import { supabaseServer } from "@/lib/supabase/server";
import { ambilRekapKelas, kelasAktifSemua, kelasBoleh } from "@/lib/absensi-siswa/rekap";

export async function GET(request: Request) {
  const p = await penggunaSaatIni();
  if (!p) return new NextResponse("Tidak diizinkan", { status: 403 });
  const u = new URL(request.url);
  const db = await supabaseServer();
  const kelas = kelasBoleh(await kelasAktifSemua(db), p).find((k) => k.id === u.searchParams.get("kelas"));
  if (!kelas) return new NextResponse("Kelas tidak ditemukan", { status: 404 });
  const r = await ambilRekapKelas(db, kelas.id, u.searchParams.get("bulan") ?? undefined);
  const kode: Record<string, string> = { hadir: "H", terlambat: "T", izin: "I", sakit: "S", alpa: "A", belum: "-", libur: "" };
  const judul = ["Nama", "NIS", ...r.hari.map((t) => String(Number(t.slice(8)))), "Hadir", "Terlambat", "Izin", "Sakit", "Alpa", "% Hadir"];
  const baris = r.ringkas.map((s) => [s.nama, s.nis ?? "", ...r.hari.map((t) => kode[s.harian[t]] ?? ""), s.hitung.hadir, s.hitung.terlambat, s.hitung.izin, s.hitung.sakit, s.hitung.alpa, s.persen === null ? "" : `${s.persen}%`]);
  return responsExcel(`rekap-absensi-${kelas.nama}-${r.bulan}.xlsx`.replace(/\s+/g, "-"), judul, baris, [28, 12, ...r.hari.map(() => 4), 8, 10, 6, 6, 6, 9]);
}
