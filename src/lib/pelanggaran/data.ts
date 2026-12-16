import "server-only";
import type { supabaseAdmin } from "@/lib/supabase/admin";
import type { supabaseServer } from "@/lib/supabase/server";

type Db = ReturnType<typeof supabaseAdmin> | Awaited<ReturnType<typeof supabaseServer>>;

export async function tahunAjaranAktif(db: Db) {
  const { data } = await db.from("tahun_ajaran").select("id, nama").eq("aktif", true).maybeSingle();
  return data as { id: string; nama: string } | null;
}

/** Kelas aktif (tahun ajaran aktif) seorang siswa beserta wali kelasnya. */
export async function kelasAktifSiswa(db: Db, siswaId: string) {
  const { data: ang } = await db.from("anggota_kelas").select("kelas_id, tahun_ajaran_id").eq("siswa_id", siswaId);
  const { data: ta } = await db.from("tahun_ajaran").select("id").eq("aktif", true).maybeSingle();
  const a = (ang ?? []).find((r) => r.tahun_ajaran_id === ta?.id);
  if (!a) return null;
  const { data: k } = await db.from("kelas").select("id, nama, wali_kelas_id").eq("id", a.kelas_id).maybeSingle();
  return k ? { id: k.id, nama: k.nama, wali: k.wali_kelas_id } : null;
}

export async function totalPoin(db: Db, siswaId: string, tahunAjaranId: string) {
  const { data } = await db.from("pelanggaran").select("poin").eq("siswa_id", siswaId).eq("tahun_ajaran_id", tahunAjaranId).limit(5000);
  return (data ?? []).reduce((a, b) => a + Number(b.poin), 0);
}
