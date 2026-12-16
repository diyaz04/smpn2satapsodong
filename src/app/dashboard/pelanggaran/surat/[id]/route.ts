import { NextResponse } from "next/server";
import { penggunaSaatIni, punya } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { supabaseServer } from "@/lib/supabase/server";
import { bacaSurat, KUNCI_SURAT } from "@/lib/pelanggaran/inti";
import { buatSuratPelanggaranPdf } from "@/lib/pelanggaran/surat-pdf";
import { identitasDariPengaturan, responsPdf } from "@/lib/spmb/pdf";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const p = await penggunaSaatIni();
  if (!/^[0-9a-f-]{36}$/i.test(id) || !p || !punya(p, "pelanggaran.kelola", "pelanggaran.atur")) return new NextResponse("Tidak diizinkan", { status: 403 });
  const db = await supabaseServer();
  const { data: s } = await db.from("surat_pelanggaran").select("*, siswa:siswa_id(nama, nis, nisn, nama_ayah, nama_ibu, nama_wali), ta:tahun_ajaran_id(nama)").eq("id", id).maybeSingle();
  if (!s) return new NextResponse("Surat tidak ditemukan", { status: 404 });
  const { data: a } = s.ambang_id ? await db.from("ambang_pelanggaran").select("poin_min").eq("id", s.ambang_id).maybeSingle() : { data: null };
  const [{ data: idn }, { data: pg }] = await Promise.all([
    db.from("pengaturan").select("nilai").eq("kunci", "sekolah.identitas").maybeSingle(),
    db.from("pengaturan").select("nilai").eq("kunci", KUNCI_SURAT).maybeSingle(),
  ]);
  const sw = s.siswa as { nama: string; nis: string | null; nisn: string | null; nama_ayah: string | null; nama_ibu: string | null; nama_wali: string | null };
  const bytes = await buatSuratPelanggaranPdf(identitasDariPengaturan(idn?.nilai as Record<string, string> | undefined), bacaSurat(pg?.nilai), {
    nomor: s.nomor, jenis_surat: s.jenis_surat, tanggal: s.tanggal, nama: sw.nama, nis: sw.nis, nisn: sw.nisn, kelas: s.kelas_nama,
    poin: s.poin_saat_terbit, ambang: a?.poin_min ?? s.poin_saat_terbit, tindakan: s.tindakan, tahun_ajaran: (s.ta as { nama: string }).nama,
    nama_ortu: sw.nama_wali || sw.nama_ayah || sw.nama_ibu,
  });
  if (s.status === "baru") await supabaseAdmin().from("surat_pelanggaran").update({ status: "dicetak" }).eq("id", id);
  return responsPdf(bytes, `surat-${s.nomor.replace(/[^A-Za-z0-9]+/g, "-")}.pdf`);
}
