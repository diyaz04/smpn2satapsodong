import "server-only";
import type { supabaseServer } from "@/lib/supabase/server";
import { siswaKelas } from "@/lib/nilai/data";
import { tahunAjaranAktif } from "./data";

type Db = Awaited<ReturnType<typeof supabaseServer>>;
export const BULAN_OK = /^\d{4}-(0[1-9]|1[0-2])$/;

/** Rekap satu kelas pada tahun ajaran aktif: jumlah, total poin, dan jumlah prestasi tiap siswa. */
export async function rekapKelas(db: Db, kelasId: string) {
  const ta = await tahunAjaranAktif(db);
  const siswa = await siswaKelas(db, kelasId);
  const ids = siswa.map((s) => s.id);
  const poin = new Map<string, { n: number; poin: number }>();
  const prestasi = new Map<string, number>();
  if (ta && ids.length) {
    const [{ data: pl }, { data: pr }] = await Promise.all([
      db.from("pelanggaran").select("siswa_id, poin").eq("tahun_ajaran_id", ta.id).in("siswa_id", ids).limit(20000),
      db.from("prestasi").select("siswa_id").in("siswa_id", ids).limit(20000),
    ]);
    for (const r of pl ?? []) { const e = poin.get(r.siswa_id) ?? { n: 0, poin: 0 }; e.n++; e.poin += Number(r.poin); poin.set(r.siswa_id, e); }
    for (const r of pr ?? []) prestasi.set(r.siswa_id, (prestasi.get(r.siswa_id) ?? 0) + 1);
  }
  const baris = siswa.map((s) => ({ ...s, n: poin.get(s.id)?.n ?? 0, poin: poin.get(s.id)?.poin ?? 0, prestasi: prestasi.get(s.id) ?? 0 })).sort((a, b) => b.poin - a.poin || a.nama.localeCompare(b.nama, "id"));
  return { ta, baris };
}

/** Rekap satu bulan: per jenis, per kelas, dan rincian. */
export async function rekapBulan(db: Db, bulan: string) {
  const [t, b] = bulan.split("-").map(Number);
  const awal = `${bulan}-01`;
  const akhir = new Date(Date.UTC(t, b, 0)).toISOString().slice(0, 10);
  const { data } = await db.from("pelanggaran").select("id, tanggal, jenis_nama, kategori, poin, siswa:siswa_id(nama), kelas:kelas_id(nama)").gte("tanggal", awal).lte("tanggal", akhir).order("tanggal").limit(20000);
  type R = { id: string; tanggal: string; jenis_nama: string; kategori: string; poin: number; siswa: { nama: string } | null; kelas: { nama: string } | null };
  const rincian = (data ?? []) as unknown as R[];
  const perJenis = new Map<string, { kategori: string; n: number; poin: number }>();
  const perKelas = new Map<string, { n: number; poin: number }>();
  for (const r of rincian) {
    const j = perJenis.get(r.jenis_nama) ?? { kategori: r.kategori, n: 0, poin: 0 }; j.n++; j.poin += Number(r.poin); perJenis.set(r.jenis_nama, j);
    const kn = r.kelas?.nama ?? "(tanpa kelas)"; const k = perKelas.get(kn) ?? { n: 0, poin: 0 }; k.n++; k.poin += Number(r.poin); perKelas.set(kn, k);
  }
  return {
    rincian,
    perJenis: [...perJenis.entries()].map(([nama, v]) => ({ nama, ...v })).sort((a, b) => b.n - a.n),
    perKelas: [...perKelas.entries()].map(([nama, v]) => ({ nama, ...v })).sort((a, b) => b.poin - a.poin),
  };
}
