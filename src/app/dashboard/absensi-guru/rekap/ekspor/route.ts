import { NextResponse } from "next/server";
import { penggunaSaatIni, punya } from "@/lib/auth";
import { responsExcel } from "@/lib/ekspor";
import { ambilRekap } from "@/lib/absensi/rekap";
import { supabaseServer } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const p = await penggunaSaatIni();
  if (!p || !punya(p, "absensi_guru.rekap", "absensi_guru.atur")) return new NextResponse("Tidak diizinkan", { status: 403 });
  const bulan = new URL(request.url).searchParams.get("bulan") ?? undefined;
  const r = await ambilRekap(await supabaseServer(), bulan);
  const kode: Record<string, string> = { hadir: "H", terlambat: "T", izin: "I", sakit: "S", dinas: "D", alpa: "A", belum: "-", libur: "" };
  const judul = ["Nama", ...r.hari.map((t) => String(Number(t.slice(8)))), "Hadir", "Terlambat", "Izin", "Sakit", "Dinas", "Alpa"];
  const baris = r.ringkas.map((g) => [g.nama, ...r.hari.map((t) => kode[g.harian[t]] ?? ""), g.hitung.hadir, g.hitung.terlambat, g.hitung.izin, g.hitung.sakit, g.hitung.dinas, g.hitung.alpa]);
  return responsExcel(`rekap-absensi-guru-${r.bulan}.xlsx`, judul, baris, [28, ...r.hari.map(() => 4), 8, 10, 6, 6, 6, 6]);
}
