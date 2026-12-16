import { NextResponse } from "next/server";
import { penggunaSaatIni } from "@/lib/auth";
import { tautanPrivat } from "@/lib/cloudinary/server";
import { supabaseServer } from "@/lib/supabase/server";

// Foto siswa privat: hanya yang berhak melihat siswa (diatur RLS) mendapat tautan sementara.
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id) || !(await penggunaSaatIni())) return new NextResponse("Tidak diizinkan", { status: 403 });
  const db = await supabaseServer();
  const { data: s } = await db.from("siswa").select("foto:berkas!siswa_foto_berkas_id_fkey(public_id, resource_type, format)").eq("id", id).maybeSingle();
  const f = (s as { foto: { public_id: string; resource_type: string; format: string | null } | null } | null)?.foto;
  if (!f) return new NextResponse("Tidak ada foto", { status: 404 });
  const res = NextResponse.redirect(tautanPrivat(f.public_id, f.resource_type, f.format, 5));
  res.headers.set("Cache-Control", "private, no-store");
  return res;
}
