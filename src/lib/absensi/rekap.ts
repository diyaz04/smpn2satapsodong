import "server-only";
import { supabaseServer } from "@/lib/supabase/server";
import { bacaAbsensi, KUNCI_ABSENSI } from "./pengaturan";
import { statusHari, tanggalBulan, waktuWib, type StatusHari } from "./hitung";

type Db = Awaited<ReturnType<typeof supabaseServer>>;

export type BarisAbsen = {
  id: string; profil_id: string; tanggal: string; status: string; sumber: string;
  masuk_pada: string | null; pulang_pada: string | null; masuk_jarak_m: number | null; masuk_akurasi_m: number | null;
  masuk_lat: number | null; masuk_lng: number | null; masuk_selfie_id: string | null; pulang_selfie_id: string | null;
  curiga: string[]; catatan: string | null;
};

export const BULAN_VALID = /^\d{4}-(0[1-9]|1[0-2])$/;

/** Rekap satu bulan untuk semua akun aktif (kecuali admin yang tidak pernah absen). */
export async function ambilRekap(db: Db, bulanMasuk: string | undefined) {
  const hariIni = waktuWib(new Date()).tanggal;
  const bulan = bulanMasuk && BULAN_VALID.test(bulanMasuk) ? bulanMasuk : hariIni.slice(0, 7);
  const hari = tanggalBulan(bulan);
  const awal = hari[0], akhir = hari[hari.length - 1];

  const [{ data: pg }, { data: profil }, { data: absen }, { data: izin }, { data: libur }] = await Promise.all([
    db.from("pengaturan").select("nilai").eq("kunci", KUNCI_ABSENSI).maybeSingle(),
    db.from("profil").select("id, nama_lengkap, peran").eq("aktif", true).order("nama_lengkap"),
    db.from("absensi_guru").select("id, profil_id, tanggal, status, sumber, masuk_pada, pulang_pada, masuk_jarak_m, masuk_akurasi_m, masuk_lat, masuk_lng, masuk_selfie_id, pulang_selfie_id, curiga, catatan").gte("tanggal", awal).lte("tanggal", akhir).limit(20000),
    db.from("izin_guru").select("profil_id, jenis, mulai, selesai").eq("status", "disetujui").lte("mulai", akhir).gte("selesai", awal).limit(5000),
    db.from("hari_libur").select("mulai, selesai").lte("mulai", akhir).gte("selesai", awal),
  ]);
  const set = bacaAbsensi(pg?.nilai);
  const baris = (absen ?? []) as BarisAbsen[];
  const adaAbsen = new Set(baris.map((a) => a.profil_id));
  const peserta = (profil ?? []).filter((p) => p.peran !== "admin" || adaAbsen.has(p.id));

  const liburSet = new Set<string>();
  for (const l of libur ?? []) for (const t of hari) if (t >= l.mulai && t <= l.selesai) liburSet.add(t);
  const kunci = new Map(baris.map((a) => [`${a.profil_id}|${a.tanggal}`, a]));

  const ringkas = peserta.map((p) => {
    const harian: Record<string, StatusHari> = {};
    const hitung: Record<string, number> = { hadir: 0, terlambat: 0, izin: 0, sakit: 0, dinas: 0, alpa: 0 };
    for (const t of hari) {
      const st = statusHari({
        tanggal: t, hariIni, hariKerja: set.hari_kerja, libur: liburSet.has(t), sejak: set.berlaku_sejak,
        absen: kunci.get(`${p.id}|${t}`), izin: (izin ?? []).find((i) => i.profil_id === p.id && t >= i.mulai && t <= i.selesai),
      });
      harian[t] = st;
      if (st in hitung) hitung[st]++;
    }
    return { id: p.id, nama: p.nama_lengkap, peran: p.peran, harian, hitung };
  });
  return { bulan, hari, hariIni, set, peserta, ringkas, baris, nama: new Map(peserta.map((p) => [p.id, p.nama_lengkap])) };
}
