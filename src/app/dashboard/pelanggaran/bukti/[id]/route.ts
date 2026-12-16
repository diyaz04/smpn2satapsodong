import { NextResponse } from "next/server";
import { penggunaSaatIni } from "@/lib/auth";
import { tautanPrivat } from "@/lib/cloudinary/server";
import { supabaseServer } from "@/lib/supabase/server";

// Foto bukti pelanggaran bersifat privat. RLS tabel pelanggaran menentukan siapa yang boleh melihat barisnya.
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const p = await penggunaSaatIni();
  if (!/^[0-9a-f-]{36}$/i.test(id) || !p) return new NextResponse("Tidak diizinkan", { status: 403 });
  const db = await supabaseServer();
  const { data: r } = await db.from("pelanggaran").select("id").eq("bukti_berkas_id", id).maybeSingle();
  if (!r) return new NextResponse("Tidak diizinkan", { status: 403 });
  const { data: b } = await db.from("berkas").select("public_id, resource_type, format").eq("id", id).maybeSingle();
  if (!b) return new NextResponse("Foto tidak ditemukan", { status: 404 });
  const res = NextResponse.redirect(tautanPrivat(b.public_id, b.resource_type, b.format, 2));
  res.headers.set("Cache-Control", "private, no-store");
  return res;
}
