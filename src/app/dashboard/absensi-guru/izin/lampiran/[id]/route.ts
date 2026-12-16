import { NextResponse } from "next/server";
import { penggunaSaatIni, punya } from "@/lib/auth";
import { tautanPrivat } from "@/lib/cloudinary/server";
import { supabaseServer } from "@/lib/supabase/server";

// Lampiran izin bersifat privat: pemilik pengajuan dan penyetuju/rekap saja (tautan 5 menit).
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const p = await penggunaSaatIni();
  if (!/^[0-9a-f-]{36}$/i.test(id) || !p) return new NextResponse("Tidak diizinkan", { status: 403 });
  const db = await supabaseServer();
  const { data: z } = await db.from("izin_guru").select("profil_id, berkas:berkas_id(public_id, resource_type, format)").eq("id", id).maybeSingle();
  const b = (z as unknown as { berkas: { public_id: string; resource_type: string; format: string | null } | null } | null)?.berkas;
  if (!z || !b || (z.profil_id !== p.id && !punya(p, "absensi_guru.setujui", "absensi_guru.rekap"))) return new NextResponse("Tidak ditemukan", { status: 404 });
  const res = NextResponse.redirect(tautanPrivat(b.public_id, b.resource_type, b.format, 5));
  res.headers.set("Cache-Control", "private, no-store");
  return res;
}
