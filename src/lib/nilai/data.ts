import "server-only";
import { supabaseServer } from "@/lib/supabase/server";
import { bacaKkm, KUNCI_NILAI, rataRata } from "./hitung";

type Db = Awaited<ReturnType<typeof supabaseServer>>;

export async function semesterAktif(db: Db) {
  const { data } = await db.from("semester").select("id, nama, tahun_ajaran_id, tahun_ajaran:tahun_ajaran_id(nama)").eq("aktif", true).maybeSingle();
  return data as unknown as { id: string; nama: string; tahun_ajaran_id: string; tahun_ajaran: { nama: string } } | null;
}

export async function ambilKkm(db: Db) {
  const { data } = await db.from("pengaturan").select("nilai").eq("kunci", KUNCI_NILAI).maybeSingle();
  return bacaKkm(data?.nilai);
}

export async function semesterTerkunci(db: Db, semesterId: string) {
  const { data } = await db.from("nilai_kunci").select("semester_id").eq("semester_id", semesterId).maybeSingle();
  return Boolean(data);
}

/** Pasangan kelas–mapel pada jadwal (semester aktif). Admin/pengunci melihat semuanya, guru hanya miliknya. */
export async function daftarKelasMapel(db: Db, semesterId: string, profilId: string, semua: boolean) {
  let q = db.from("jadwal").select("kelas_id, mapel_id, kelas:kelas_id(nama, tingkat), mapel:mapel_id(nama, urutan), guru:guru_id!inner(profil_id)").eq("semester_id", semesterId).not("kelas_id", "is", null).not("mapel_id", "is", null);
  if (!semua) q = q.eq("guru.profil_id", profilId);
  const { data } = await q.limit(2000);
  type B = { kelas_id: string; mapel_id: string; kelas: { nama: string; tingkat: number }; mapel: { nama: string; urutan: number } };
  const peta = new Map<string, B>();
  for (const b of (data ?? []) as unknown as B[]) peta.set(`${b.kelas_id}|${b.mapel_id}`, b);
  return [...peta.values()].sort((a, b) => a.kelas.tingkat - b.kelas.tingkat || a.kelas.nama.localeCompare(b.kelas.nama) || a.mapel.urutan - b.mapel.urutan || a.mapel.nama.localeCompare(b.mapel.nama));
}

export type Komponen = { id: string; nama: string; jenis: string; urutan: number };
export type SiswaNilai = { id: string; nama: string; nis: string | null };

/** Siswa aktif sebuah kelas, urut nama. */
export async function siswaKelas(db: Db, kelasId: string): Promise<SiswaNilai[]> {
  const { data } = await db.from("anggota_kelas").select("siswa:siswa_id(id, nama, nis, status)").eq("kelas_id", kelasId);
  return ((data ?? []) as unknown as { siswa: (SiswaNilai & { status: string }) | null }[])
    .map((a) => a.siswa).filter((s): s is SiswaNilai & { status: string } => Boolean(s) && s!.status === "aktif")
    .map(({ id, nama, nis }) => ({ id, nama, nis })).sort((a, b) => a.nama.localeCompare(b.nama, "id"));
}

export async function ambilGrid(db: Db, semesterId: string, kelasId: string, mapelId: string) {
  const [{ data: kom }, siswa] = await Promise.all([
    db.from("komponen_nilai").select("id, nama, jenis, urutan").eq("semester_id", semesterId).eq("kelas_id", kelasId).eq("mapel_id", mapelId).order("urutan").order("dibuat_pada"),
    siswaKelas(db, kelasId),
  ]);
  const komponen = (kom ?? []) as Komponen[];
  const nilai: Record<string, number> = {};
  if (komponen.length) {
    const { data } = await db.from("nilai").select("komponen_id, siswa_id, nilai").in("komponen_id", komponen.map((k) => k.id)).limit(50000);
    for (const n of data ?? []) nilai[`${n.komponen_id}|${n.siswa_id}`] = Number(n.nilai);
  }
  return { komponen, siswa, nilai };
}

/** Rata-rata per siswa per mapel untuk satu kelas (dasar leger). */
export async function ambilLeger(db: Db, semesterId: string, kelasId: string) {
  const [{ data: kom }, siswa] = await Promise.all([
    db.from("komponen_nilai").select("id, mapel_id, mapel:mapel_id(nama, urutan)").eq("semester_id", semesterId).eq("kelas_id", kelasId),
    siswaKelas(db, kelasId),
  ]);
  type K = { id: string; mapel_id: string; mapel: { nama: string; urutan: number } };
  const komponen = (kom ?? []) as unknown as K[];
  const mapel = [...new Map(komponen.map((k) => [k.mapel_id, k.mapel])).entries()].map(([id, m]) => ({ id, ...m })).sort((a, b) => a.urutan - b.urutan || a.nama.localeCompare(b.nama));
  const milikMapel = new Map(komponen.map((k) => [k.id, k.mapel_id]));
  const nilaiSiswa = new Map<string, Map<string, number[]>>();
  if (komponen.length) {
    const { data } = await db.from("nilai").select("komponen_id, siswa_id, nilai").in("komponen_id", komponen.map((k) => k.id)).limit(50000);
    for (const n of data ?? []) {
      const m = milikMapel.get(n.komponen_id)!;
      const perMapel = nilaiSiswa.get(n.siswa_id) ?? new Map<string, number[]>();
      perMapel.set(m, [...(perMapel.get(m) ?? []), Number(n.nilai)]);
      nilaiSiswa.set(n.siswa_id, perMapel);
    }
  }
  const baris = siswa.map((s) => {
    const per: Record<string, number | null> = {};
    for (const m of mapel) per[m.id] = rataRata(nilaiSiswa.get(s.id)?.get(m.id) ?? []);
    return { ...s, per, total: rataRata(Object.values(per)) };
  });
  return { mapel, baris };
}
