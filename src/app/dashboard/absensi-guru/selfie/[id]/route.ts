import { NextResponse } from "next/server";
import { penggunaSaatIni, punya } from "@/lib/auth";
import { tautanPrivat } from "@/lib/cloudinary/server";
import { supabaseServer } from "@/lib/supabase/server";

// Selfie absensi bersifat privat: hanya pemiliknya dan pemegang izin rekap/atur yang mendapat tautan sementara (2 menit).
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const p = await penggunaSaatIni();
  if (!/^[0-9a-f-]{36}$/i.test(id) || !p) return new NextResponse("Tidak diizinkan", { status: 403 });
  const db = await supabaseServer();
  // RLS absensi_guru: pemilik atau pemegang izin rekap/atur saja yang bisa melihat barisnya.
  const { data: a } = await db.from("absensi_guru").select("profil_id").or(`masuk_selfie_id.eq.${id},pulang_selfie_id.eq.${id}`).maybeSingle();
  if (!a || (a.profil_id !== p.id && !punya(p, "absensi_guru.rekap", "absensi_guru.atur"))) return new NextResponse("Tidak diizinkan", { status: 403 });
  const { data: b } = await db.from("berkas").select("public_id, resource_type, format").eq("id", id).maybeSingle();
  if (!b) return new NextResponse("Selfie sudah dihapus (lebih dari 6 bulan).", { status: 404 });
  const res = NextResponse.redirect(tautanPrivat(b.public_id, b.resource_type, b.format, 2));
  res.headers.set("Cache-Control", "private, no-store");
  return res;
}
