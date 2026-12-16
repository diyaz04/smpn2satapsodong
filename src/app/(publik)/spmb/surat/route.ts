import { env } from "@/lib/env";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { buatSuratDiterimaPdf, identitasDariPengaturan, responsPdf } from "@/lib/spmb/pdf";
import { bacaPengaturan, sudahDiumumkan } from "@/lib/spmb/pengaturan";
import { izinkanLaju } from "@/lib/spmb/server";

/** Surat Keterangan Diterima (PDF) — hanya untuk pendaftar berstatus diterima setelah waktu pengumuman. */
export async function POST(request: Request) {
  const fd = await request.formData();
  const nomor = String(fd.get("nomor") ?? "").trim().toUpperCase();
  const tgl = String(fd.get("tanggal_lahir") ?? "");
  if (!/^SPMB-\d{4}-\d{4,}$/.test(nomor) || !/^\d{4}-\d{2}-\d{2}$/.test(tgl)) return new Response("Data tidak valid", { status: 400 });
  if (!(await izinkanLaju("surat", 20, 15))) return new Response("Terlalu banyak percobaan", { status: 429 });

  const db = supabaseAdmin();
  const { data: p } = await db
    .from("spmb_pendaftar")
    .select("nomor, nama, tempat_lahir, tanggal_lahir, asal_sekolah, status, siswa_id, spmb_jalur(nama)")
    .eq("nomor", nomor).eq("tanggal_lahir", tgl).maybeSingle();
  if (!p) return new Response("Nomor pendaftaran atau tanggal lahir tidak cocok", { status: 404 });

  const [{ data: ps }, { data: idn }, nis] = await Promise.all([
    db.from("pengaturan").select("nilai").eq("kunci", "spmb.pengaturan").maybeSingle(),
    db.from("pengaturan").select("nilai").eq("kunci", "sekolah.identitas").maybeSingle(),
    p.siswa_id ? db.from("siswa").select("nis").eq("id", p.siswa_id).maybeSingle() : Promise.resolve({ data: null }),
  ]);
  const set = bacaPengaturan(ps?.nilai);
  if (p.status !== "diterima" || !sudahDiumumkan(set, new Date())) return new Response("Surat belum tersedia", { status: 403 });

  const jalur = p.spmb_jalur as unknown as { nama: string } | null;
  const bytes = await buatSuratDiterimaPdf(
    identitasDariPengaturan(idn?.nilai as Record<string, string> | undefined),
    {
      nomor: p.nomor, nama: p.nama, tempat_lahir: p.tempat_lahir, tanggal_lahir: p.tanggal_lahir, asal_sekolah: p.asal_sekolah,
      jalur: jalur?.nama ?? "-", tahun_ajaran: set.tahun_ajaran, nis: (nis.data as { nis: string | null } | null)?.nis ?? null,
      daftar_ulang_mulai: set.daftar_ulang_mulai, daftar_ulang_selesai: set.daftar_ulang_selesai,
      penandatangan_nama: set.penandatangan_nama, penandatangan_nip: set.penandatangan_nip, penandatangan_jabatan: set.penandatangan_jabatan,
      tempat_surat: set.tempat_surat, tanggal_surat: set.pengumuman || new Date().toISOString(),
    },
    `${env.siteUrl.replace(/\/$/, "")}/spmb/status#${p.nomor}`,
  );
  return responsPdf(bytes, `Surat-Keterangan-Diterima-${p.nomor}.pdf`);
}
