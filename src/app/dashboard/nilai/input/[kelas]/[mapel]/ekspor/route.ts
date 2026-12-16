import { NextResponse } from "next/server";
import { penggunaSaatIni, punya } from "@/lib/auth";
import { responsExcel } from "@/lib/ekspor";
import { supabaseServer } from "@/lib/supabase/server";
import { ambilGrid, semesterAktif } from "@/lib/nilai/data";
import { rataRata } from "@/lib/nilai/hitung";

const UUID = /^[0-9a-f-]{36}$/i;

// Ekspor sekaligus template impor: kolom NIS, Nama, lalu tiap kolom penilaian, lalu rata-rata.
export async function GET(_: Request, { params }: RouteContext<"/dashboard/nilai/input/[kelas]/[mapel]/ekspor">) {
  const p = await penggunaSaatIni();
  if (!p || !punya(p, "nilai.input", "nilai.kunci")) return new NextResponse("Tidak diizinkan", { status: 403 });
  const { kelas: kelasId, mapel: mapelId } = await params;
  if (!UUID.test(kelasId) || !UUID.test(mapelId)) return new NextResponse("Tidak ditemukan", { status: 404 });
  const db = await supabaseServer();
  const sem = await semesterAktif(db);
  if (!sem) return new NextResponse("Belum ada semester aktif", { status: 404 });
  // RLS membatasi: guru hanya melihat komponen mapel-kelas di jadwalnya.
  const [{ data: kelas }, { data: mapel }] = await Promise.all([db.from("kelas").select("nama").eq("id", kelasId).maybeSingle(), db.from("mapel").select("nama").eq("id", mapelId).maybeSingle()]);
  if (!kelas || !mapel) return new NextResponse("Tidak ditemukan", { status: 404 });
  if (!punya(p, "nilai.kunci")) {
    const { data } = await db.from("jadwal").select("id, guru:guru_id!inner(profil_id)").eq("semester_id", sem.id).eq("kelas_id", kelasId).eq("mapel_id", mapelId).eq("guru.profil_id", p.id).limit(1);
    if (!data?.length) return new NextResponse("Tidak diizinkan", { status: 403 });
  }
  const g = await ambilGrid(db, sem.id, kelasId, mapelId);
  const judul = ["NIS", "Nama", ...g.komponen.map((k) => k.nama), "Rata-rata"];
  const baris = g.siswa.map((s) => {
    const vals = g.komponen.map((k) => g.nilai[`${k.id}|${s.id}`] ?? null);
    return [s.nis ?? "", s.nama, ...vals, rataRata(vals)];
  });
  const nama = `nilai-${mapel.nama}-${kelas.nama}`.replace(/[^A-Za-z0-9-]+/g, "-");
  return responsExcel(`${nama}.xlsx`, judul, baris, [14, 30, ...g.komponen.map(() => 12), 11]);
}
