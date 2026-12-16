import { timingSafeEqual } from "node:crypto";
import { hapusDariCloudinary } from "@/lib/cloudinary/server";
import { supabaseAdmin } from "@/lib/supabase/admin";

/**
 * Dipanggil Vercel Cron setiap hari (lihat vercel.json) supaya project Supabase
 * gratis tidak di-pause karena tidak ada aktivitas. Dilindungi CRON_SECRET.
 * Juga membersihkan unggahan SPMB yang tidak jadi dikirim (> 2 hari) dan catatan pembatas laju.
 * Tahap 5 menambahkan: hapus selfie absensi guru yang lebih dari 6 bulan.
 */
function sah(request: Request) {
  const secret = process.env.CRON_SECRET;
  const header = request.headers.get("authorization") ?? "";
  if (!secret || secret.length < 16) return false;
  const a = Buffer.from(header);
  const b = Buffer.from(`Bearer ${secret}`);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function GET(request: Request) {
  if (!sah(request)) return Response.json({ ok: false }, { status: 401 });

  const db = supabaseAdmin();
  const waktu = new Date().toISOString();
  const { error } = await db
    .from("pengaturan")
    .upsert({ kunci: "sistem.keepalive", nilai: { terakhir: waktu } }, { onConflict: "kunci" });
  if (error) {
    console.error("keep-alive gagal:", error.message);
    return Response.json({ ok: false }, { status: 500 });
  }

  // Pembersihan SPMB: kegagalan di sini tidak boleh menggagalkan keep-alive.
  let dibersihkan = 0;
  try {
    const { data: yatim } = await db.rpc("spmb_bersihkan");
    for (const b of (yatim ?? []) as { public_id: string; resource_type: string }[]) {
      await hapusDariCloudinary(b.public_id, b.resource_type, "authenticated").catch(() => {});
      dibersihkan++;
    }
  } catch (e) {
    console.error("pembersihan SPMB gagal:", e);
  }

  // Selfie absensi guru lebih dari 6 bulan dihapus (rekap tetap ada).
  let selfieDihapus = 0;
  try {
    const { data: lama } = await db.rpc("absensi_bersihkan");
    for (const b of (lama ?? []) as { public_id: string; resource_type: string }[]) {
      await hapusDariCloudinary(b.public_id, b.resource_type, "authenticated").catch(() => {});
      selfieDihapus++;
    }
  } catch (e) {
    console.error("pembersihan selfie absensi gagal:", e);
  }
  return Response.json({ ok: true, waktu, dibersihkan, selfieDihapus });
}
