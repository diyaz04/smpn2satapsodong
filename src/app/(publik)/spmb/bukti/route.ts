import { env } from "@/lib/env";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { buatBuktiPdf, identitasDariPengaturan, responsPdf } from "@/lib/spmb/pdf";
import { bacaPengaturan } from "@/lib/spmb/pengaturan";
import { izinkanLaju } from "@/lib/spmb/server";

/** Bukti pendaftaran (PDF). POST (bukan GET) supaya tanggal lahir tidak muncul di alamat URL. */
export async function POST(request: Request) {
  const fd = await request.formData();
  const nomor = String(fd.get("nomor") ?? "").trim().toUpperCase();
  const tgl = String(fd.get("tanggal_lahir") ?? "");
  if (!/^SPMB-\d{4}-\d{4,}$/.test(nomor) || !/^\d{4}-\d{2}-\d{2}$/.test(tgl)) return new Response("Data tidak valid", { status: 400 });
  if (!(await izinkanLaju("bukti", 20, 15))) return new Response("Terlalu banyak percobaan", { status: 429 });

  const db = supabaseAdmin();
  const { data: p } = await db
    .from("spmb_pendaftar")
    .select("id, nomor, nama, tempat_lahir, tanggal_lahir, jenis_kelamin, asal_sekolah, no_hp, dibuat_pada, spmb_jalur(nama)")
    .eq("nomor", nomor).eq("tanggal_lahir", tgl).maybeSingle();
  if (!p) return new Response("Nomor pendaftaran atau tanggal lahir tidak cocok", { status: 404 });

  const [{ data: berkas }, { data: ps }, { data: idn }] = await Promise.all([
    db.from("spmb_berkas").select("label, status").eq("pendaftar_id", p.id).order("dibuat_pada"),
    db.from("pengaturan").select("nilai").eq("kunci", "spmb.pengaturan").maybeSingle(),
    db.from("pengaturan").select("nilai").eq("kunci", "sekolah.identitas").maybeSingle(),
  ]);
  const jalur = p.spmb_jalur as unknown as { nama: string } | null;
  const bytes = await buatBuktiPdf(
    identitasDariPengaturan(idn?.nilai as Record<string, string> | undefined),
    {
      nomor: p.nomor, nama: p.nama, tempat_lahir: p.tempat_lahir, tanggal_lahir: p.tanggal_lahir, jenis_kelamin: p.jenis_kelamin,
      asal_sekolah: p.asal_sekolah, no_hp: p.no_hp, jalur: jalur?.nama ?? "-", dibuat_pada: p.dibuat_pada,
      tahun_ajaran: bacaPengaturan(ps?.nilai).tahun_ajaran, berkas: berkas ?? [],
    },
    `${env.siteUrl.replace(/\/$/, "")}/spmb/status#${p.nomor}`,
  );
  return responsPdf(bytes, `Bukti-Pendaftaran-${p.nomor}.pdf`);
}
