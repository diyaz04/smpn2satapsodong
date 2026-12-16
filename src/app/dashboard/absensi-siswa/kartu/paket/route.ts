import { NextResponse } from "next/server";
import { penggunaSaatIni, punya } from "@/lib/auth";
import { responsExcel } from "@/lib/ekspor";
import { supabaseServer } from "@/lib/supabase/server";
import { teksQr } from "@/lib/absensi-siswa/kode";
import { kelasAktifSemua } from "@/lib/absensi-siswa/rekap";

// Paket data untuk percetakan kartu (bila sekolah memakai jasa cetak): nama, NIS, kelas, dan isi QR.
export async function GET(request: Request) {
  const p = await penggunaSaatIni();
  if (!p || !punya(p, "absensi_siswa.atur")) return new NextResponse("Tidak diizinkan", { status: 403 });
  const kelasId = new URL(request.url).searchParams.get("kelas") ?? "";
  const db = await supabaseServer();
  const kelas = (await kelasAktifSemua(db)).find((k) => k.id === kelasId);
  if (!kelas) return new NextResponse("Kelas tidak ditemukan", { status: 404 });
  const { data } = await db.from("anggota_kelas").select("siswa:siswa_id(nama, nis, nisn, status, kartu:kartu_siswa(kode, aktif))").eq("kelas_id", kelas.id);
  type B = { siswa: { nama: string; nis: string | null; nisn: string | null; status: string; kartu: { kode: string; aktif: boolean }[] } | null };
  const baris = ((data ?? []) as unknown as B[]).filter((b) => b.siswa?.status === "aktif").sort((a, b) => a.siswa!.nama.localeCompare(b.siswa!.nama, "id"))
    .map((b) => { const k = b.siswa!.kartu?.find((x) => x.aktif); return [b.siswa!.nama, b.siswa!.nis ?? "", b.siswa!.nisn ?? "", kelas.nama, k ? teksQr(k.kode) : ""]; });
  return responsExcel(`paket-kartu-${kelas.nama}.xlsx`.replace(/\s+/g, "-"), ["Nama", "NIS", "NISN", "Kelas", "Isi QR"], baris, [30, 12, 14, 8, 28]);
}
