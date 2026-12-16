import { NextResponse } from "next/server";
import { punya, penggunaSaatIni } from "@/lib/auth";
import { tautanPrivat } from "@/lib/cloudinary/server";
import { supabaseServer } from "@/lib/supabase/server";

// Berkas pendaftar bersifat privat: hanya panitia SPMB yang mendapat tautan sementara (5 menit).
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const p = await penggunaSaatIni();
  if (!/^[0-9a-f-]{36}$/i.test(id) || !p || !punya(p, "spmb.kelola")) return new NextResponse("Tidak diizinkan", { status: 403 });
  const db = await supabaseServer();
  const { data } = await db.from("spmb_berkas").select("berkas(public_id, resource_type, format)").eq("id", id).maybeSingle();
  const b = (data as unknown as { berkas: { public_id: string; resource_type: string; format: string | null } | null } | null)?.berkas;
  if (!b) return new NextResponse("Berkas tidak ditemukan", { status: 404 });
  const res = NextResponse.redirect(tautanPrivat(b.public_id, b.resource_type, b.format, 5));
  res.headers.set("Cache-Control", "private, no-store");
  return res;
}
