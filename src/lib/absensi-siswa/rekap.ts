import "server-only";
import { supabaseServer } from "@/lib/supabase/server";
import { tanggalBulan, waktuWib } from "@/lib/absensi/hitung";
import { statusHariSiswa, type StatusHariSiswa } from "./hitung";
import { bacaAbsensiSiswa, KUNCI_ABSENSI_SISWA } from "./pengaturan";

type Db = Awaited<ReturnType<typeof supabaseServer>>;
export const BULAN_OK = /^\d{4}-(0[1-9]|1[0-2])$/;

export type BarisHarian = { id: string; siswa_id: string; tanggal: string; status: string; masuk_pada: string | null; pulang_pada: string | null; sumber: string; catatan: string | null };

/** Daftar kelas pada tahun ajaran aktif. */
export async function kelasAktifSemua(db: Db) {
  const { data } = await db.from("kelas").select("id, nama, tingkat, wali_kelas_id, tahun_ajaran:tahun_ajaran_id!inner(aktif)").eq("tahun_ajaran.aktif", true).order("tingkat").order("nama");
  return (data ?? []) as unknown as { id: string; nama: string; tingkat: number; wali_kelas_id: string | null }[];
}

/** Rekap satu kelas untuk satu bulan: tiap siswa aktif, status per tanggal, dan jumlahnya. */
export async function ambilRekapKelas(db: Db, kelasId: string, bulanMasuk?: string) {
  const sekarang = waktuWib(new Date());
  const bulan = bulanMasuk && BULAN_OK.test(bulanMasuk) ? bulanMasuk : sekarang.tanggal.slice(0, 7);
  const hari = tanggalBulan(bulan);
  const [{ data: pg }, { data: anggota }, { data: libur }] = await Promise.all([
    db.from("pengaturan").select("nilai").eq("kunci", KUNCI_ABSENSI_SISWA).maybeSingle(),
    db.from("anggota_kelas").select("siswa:siswa_id(id, nama, nis, nisn, jenis_kelamin, status)").eq("kelas_id", kelasId),
    db.from("hari_libur").select("mulai, selesai").lte("mulai", hari[hari.length - 1]).gte("selesai", hari[0]),
  ]);
  const set = bacaAbsensiSiswa(pg?.nilai);
  const siswa = ((anggota ?? []) as unknown as { siswa: { id: string; nama: string; nis: string | null; nisn: string | null; jenis_kelamin: string; status: string } | null }[])
    .map((a) => a.siswa).filter((s): s is NonNullable<typeof s> => Boolean(s) && s!.status === "aktif").sort((a, b) => a.nama.localeCompare(b.nama, "id"));
  const ids = siswa.map((s) => s.id);
  const { data: baris } = ids.length
    ? await db.from("absensi_siswa").select("id, siswa_id, tanggal, status, masuk_pada, pulang_pada, sumber, catatan").in("siswa_id", ids).gte("tanggal", hari[0]).lte("tanggal", hari[hari.length - 1]).limit(30000)
    : { data: [] };
  const peta = new Map(((baris ?? []) as BarisHarian[]).map((b) => [`${b.siswa_id}|${b.tanggal}`, b]));
  const liburSet = new Set<string>();
  for (const l of libur ?? []) for (const t of hari) if (t >= l.mulai && t <= l.selesai) liburSet.add(t);

  const ringkas = siswa.map((s) => {
    const harian: Record<string, StatusHariSiswa> = {};
    const hitung: Record<string, number> = { hadir: 0, terlambat: 0, izin: 0, sakit: 0, alpa: 0 };
    for (const t of hari) {
      const st = statusHariSiswa({ tanggal: t, hariIni: sekarang.tanggal, menitSekarang: sekarang.menit, hari: set.hari, libur: liburSet.has(t), sejak: set.berlaku_sejak, baris: peta.get(`${s.id}|${t}`) });
      harian[t] = st;
      if (st in hitung) hitung[st]++;
    }
    const wajib = hitung.hadir + hitung.terlambat + hitung.izin + hitung.sakit + hitung.alpa;
    const persen = wajib ? Math.round(((hitung.hadir + hitung.terlambat) / wajib) * 100) : null;
    return { ...s, harian, hitung, persen, peringatan: hitung.alpa >= set.ambang_alpa };
  });
  return { bulan, hari, hariIni: sekarang.tanggal, menitSekarang: sekarang.menit, set, ringkas, peta };
}

/** Kelas yang boleh dilihat: semua bagi pemegang izin rekap/atur/piket, selain itu hanya kelas perwalian. */
export function kelasBoleh<T extends { id: string; wali_kelas_id: string | null }>(daftar: T[], p: { id: string; peran: string; izin: string[] }): T[] {
  const semua = p.peran === "admin" || ["absensi_siswa.rekap", "absensi_siswa.atur", "absensi_siswa.piket"].some((k) => p.izin.includes(k));
  return semua ? daftar : daftar.filter((k) => k.wali_kelas_id === p.id);
}
