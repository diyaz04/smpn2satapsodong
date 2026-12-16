import { NextResponse } from "next/server";
import { penggunaSaatIni, punya } from "@/lib/auth";
import { supabaseServer } from "@/lib/supabase/server";
import { buatKartuPdf, type DataKartu } from "@/lib/absensi-siswa/kartu-pdf";
import { teksQr } from "@/lib/absensi-siswa/kode";
import { kelasAktifSemua } from "@/lib/absensi-siswa/rekap";
import { responsPdf } from "@/lib/spmb/pdf";

const UUID = /^[0-9a-f-]{36}$/i;

export async function GET(request: Request) {
  const p = await penggunaSaatIni();
  if (!p || !punya(p, "absensi_siswa.atur")) return new NextResponse("Tidak diizinkan", { status: 403 });
  const u = new URL(request.url);
  const kelasId = u.searchParams.get("kelas"), siswaId = u.searchParams.get("siswa");
  if (!(kelasId && UUID.test(kelasId)) && !(siswaId && UUID.test(siswaId))) return new NextResponse("Parameter tidak valid", { status: 400 });
  const db = await supabaseServer();
  const kelasMap = new Map((await kelasAktifSemua(db)).map((k) => [k.id, k.nama]));

  const q = db.from("anggota_kelas").select("kelas_id, siswa:siswa_id(id, nama, nis, nisn, status, kartu:kartu_siswa(kode, aktif))");
  const { data } = await (kelasId ? q.eq("kelas_id", kelasId) : q.eq("siswa_id", siswaId!));
  type Baris = { kelas_id: string; siswa: { id: string; nama: string; nis: string | null; nisn: string | null; status: string; kartu: { kode: string; aktif: boolean }[] } | null };
  const kartu: DataKartu[] = ((data ?? []) as unknown as Baris[])
    .filter((b) => b.siswa && b.siswa.status === "aktif" && kelasMap.has(b.kelas_id))
    .sort((a, b) => a.siswa!.nama.localeCompare(b.siswa!.nama, "id"))
    .flatMap((b) => {
      const k = b.siswa!.kartu?.find((x) => x.aktif);
      return k ? [{ nama: b.siswa!.nama, nis: b.siswa!.nis ?? "", nisn: b.siswa!.nisn ?? "", kelas: kelasMap.get(b.kelas_id) ?? "", teksQr: teksQr(k.kode) }] : [];
    });
  if (!kartu.length) return new NextResponse("Belum ada kartu aktif. Buat kartu dulu.", { status: 404 });
  const { data: id } = await db.from("pengaturan").select("nilai").eq("kunci", "sekolah.identitas").maybeSingle();
  const nama = (id?.nilai as Record<string, string> | undefined)?.nama || "SMP Negeri Satu Atap 2 Sodonghilir";
  return responsPdf(await buatKartuPdf(nama, kartu), "kartu-siswa.pdf");
}
