import "server-only";
import { createHash } from "node:crypto";
import { headers } from "next/headers";
import { tanggalBulan, waktuWib } from "@/lib/absensi/hitung";
import { statusHariSiswa, type StatusHariSiswa } from "@/lib/absensi-siswa/hitung";
import { bacaAbsensiSiswa, KUNCI_ABSENSI_SISWA } from "@/lib/absensi-siswa/pengaturan";
import { tautanPrivat } from "@/lib/cloudinary/server";
import { bacaKkm, KUNCI_NILAI, rataRata } from "@/lib/nilai/hitung";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { BULAN_PORTAL, MAKS_GAGAL, MENIT_KUNCI } from "./inti";

type Db = ReturnType<typeof supabaseAdmin>;

const sha = (s: string) => createHash("sha256").update(s).digest("hex").slice(0, 32);

async function ipKlien() {
  const h = await headers();
  return (h.get("x-forwarded-for")?.split(",")[0] ?? h.get("x-real-ip") ?? "tak-dikenal").trim().slice(0, 64);
}

/** Kunci pembatas: satu untuk alamat IP, satu untuk NISN yang ditebak (menahan tebakan dari banyak IP). */
async function kunciBatas(nisn: string) {
  return [`portal_ip:${sha(await ipKlien())}`, `portal_nisn:${sha(nisn)}`];
}

/** Terkunci bila sudah ada >= MAKS_GAGAL percobaan gagal dalam MENIT_KUNCI menit terakhir (per IP atau per NISN). */
export async function terkunci(db: Db, nisn: string): Promise<boolean> {
  const sejak = new Date(Date.now() - MENIT_KUNCI * 60_000).toISOString();
  for (const k of await kunciBatas(nisn)) {
    const { count, error } = await db.from("spmb_batas").select("id", { count: "exact", head: true }).eq("aksi", "portal_gagal").eq("kunci", k).gte("dibuat_pada", sejak);
    if (error) throw new Error("Layanan sibuk.");
    if ((count ?? 0) >= MAKS_GAGAL) return true;
  }
  return false;
}

export async function catatGagal(db: Db, nisn: string) {
  await db.from("spmb_batas").insert((await kunciBatas(nisn)).map((kunci) => ({ aksi: "portal_gagal", kunci })));
}

/** Cocokkan NISN + tanggal lahir dengan siswa aktif. null = tidak cocok. */
export async function cocokkanSiswa(db: Db, nisn: string, tglLahir: string): Promise<string | null> {
  const { data } = await db.from("siswa").select("id").eq("nisn", nisn).eq("tanggal_lahir", tglLahir).eq("status", "aktif").maybeSingle();
  return data?.id ?? null;
}

export type DataPortal = {
  profil: { nama: string; nisn: string | null; kelas: string | null; tahunAjaran: string | null; fotoUrl: string | null };
  absensi: { bulan: string; bulanIni: string; hari: { tanggal: string; status: StatusHariSiswa }[]; hitung: Record<string, number>; persen: number | null };
  nilai: { semester: string | null; kkm: number; mapel: { nama: string; rata: number | null; rincian: { nama: string; jenis: string; nilai: number | null }[] }[] };
  pelanggaran: { total: number; daftar: { tanggal: string; jenis: string; kategori: string; poin: number }[] };
  prestasi: { tanggal: string; nama: string; tingkat: string; peringkat: string | null }[];
};

/** Data seperlunya untuk orang tua: tanpa NIK, alamat, data orang tua, dan catatan internal/BK. */
export async function ambilPortal(siswaId: string, bulanMasuk?: string): Promise<DataPortal | null> {
  const db = supabaseAdmin();
  const sekarang = waktuWib(new Date());
  const bulan = bulanMasuk && BULAN_PORTAL.test(bulanMasuk) ? bulanMasuk : sekarang.tanggal.slice(0, 7);
  const hari = tanggalBulan(bulan);

  const { data: s } = await db.from("siswa").select("id, nama, nisn, status, foto:berkas!siswa_foto_berkas_id_fkey(public_id, resource_type, format)").eq("id", siswaId).maybeSingle();
  if (!s || s.status !== "aktif") return null;
  const foto = (s as unknown as { foto: { public_id: string; resource_type: string; format: string | null } | null }).foto;
  let fotoUrl: string | null = null;
  if (foto) { try { fotoUrl = tautanPrivat(foto.public_id, foto.resource_type, foto.format, 15); } catch { fotoUrl = null; } }

  const { data: ta } = await db.from("tahun_ajaran").select("id, nama").eq("aktif", true).maybeSingle();
  const { data: ang } = ta ? await db.from("anggota_kelas").select("kelas_id").eq("siswa_id", siswaId).eq("tahun_ajaran_id", ta.id).maybeSingle() : { data: null };
  const { data: kelas } = ang ? await db.from("kelas").select("id, nama").eq("id", ang.kelas_id).maybeSingle() : { data: null };
  const { data: smt } = ta ? await db.from("semester").select("id, nama").eq("tahun_ajaran_id", ta.id).eq("aktif", true).maybeSingle() : { data: null };

  const [{ data: pgAbs }, { data: pgNilai }, { data: libur }, { data: abs }] = await Promise.all([
    db.from("pengaturan").select("nilai").eq("kunci", KUNCI_ABSENSI_SISWA).maybeSingle(),
    db.from("pengaturan").select("nilai").eq("kunci", KUNCI_NILAI).maybeSingle(),
    db.from("hari_libur").select("mulai, selesai").lte("mulai", hari[hari.length - 1]).gte("selesai", hari[0]),
    db.from("absensi_siswa").select("tanggal, status").eq("siswa_id", siswaId).gte("tanggal", hari[0]).lte("tanggal", hari[hari.length - 1]),
  ]);

  // Absensi bulan terpilih
  const set = bacaAbsensiSiswa(pgAbs?.nilai);
  const liburSet = new Set<string>();
  for (const l of libur ?? []) for (const t of hari) if (t >= l.mulai && t <= l.selesai) liburSet.add(t);
  const peta = new Map((abs ?? []).map((b) => [b.tanggal, b]));
  const hitung: Record<string, number> = { hadir: 0, terlambat: 0, izin: 0, sakit: 0, alpa: 0 };
  const harian = hari.map((t) => {
    const status = statusHariSiswa({ tanggal: t, hariIni: sekarang.tanggal, menitSekarang: sekarang.menit, hari: set.hari, libur: liburSet.has(t), sejak: set.berlaku_sejak, baris: peta.get(t) ?? null });
    if (status in hitung) hitung[status]++;
    return { tanggal: t, status };
  });
  const wajib = Object.values(hitung).reduce((a, b) => a + b, 0);
  const persen = wajib ? Math.round(((hitung.hadir + hitung.terlambat) / wajib) * 100) : null;

  // Nilai semester aktif
  const kkm = bacaKkm(pgNilai?.nilai);
  const mapel: DataPortal["nilai"]["mapel"] = [];
  if (smt && kelas) {
    const { data: komp } = await db.from("komponen_nilai").select("id, nama, jenis, urutan, mapel:mapel_id(nama, urutan)").eq("semester_id", smt.id).eq("kelas_id", kelas.id);
    const ids = (komp ?? []).map((k) => k.id);
    const { data: nl } = ids.length ? await db.from("nilai").select("komponen_id, nilai").eq("siswa_id", siswaId).in("komponen_id", ids) : { data: [] };
    const nilaiPer = new Map((nl ?? []).map((n) => [n.komponen_id, Number(n.nilai)]));
    const per = new Map<string, { urut: number; nama: string; rincian: { nama: string; jenis: string; nilai: number | null; u: number }[] }>();
    for (const k of (komp ?? []) as unknown as { id: string; nama: string; jenis: string; urutan: number; mapel: { nama: string; urutan: number } | null }[]) {
      if (!k.mapel) continue;
      const g = per.get(k.mapel.nama) ?? { urut: k.mapel.urutan, nama: k.mapel.nama, rincian: [] };
      g.rincian.push({ nama: k.nama, jenis: k.jenis, nilai: nilaiPer.get(k.id) ?? null, u: k.urutan });
      per.set(k.mapel.nama, g);
    }
    for (const g of [...per.values()].sort((a, b) => a.urut - b.urut || a.nama.localeCompare(b.nama, "id"))) {
      const rincian = g.rincian.sort((a, b) => a.u - b.u).map(({ nama, jenis, nilai }) => ({ nama, jenis, nilai }));
      const rata = rataRata(rincian.map((r) => r.nilai));
      if (rata !== null) mapel.push({ nama: g.nama, rata, rincian });
    }
  }

  // Pelanggaran (tahun ajaran berjalan) & prestasi
  const { data: pel } = ta ? await db.from("pelanggaran").select("tanggal, jenis_nama, kategori, poin").eq("siswa_id", siswaId).eq("tahun_ajaran_id", ta.id).order("tanggal", { ascending: false }).limit(200) : { data: [] };
  const { data: pres } = await db.from("prestasi").select("tanggal, nama, tingkat, peringkat").eq("siswa_id", siswaId).order("tanggal", { ascending: false }).limit(100);

  return {
    profil: { nama: s.nama, nisn: s.nisn, kelas: kelas?.nama ?? null, tahunAjaran: ta?.nama ?? null, fotoUrl },
    absensi: { bulan, bulanIni: sekarang.tanggal.slice(0, 7), hari: harian, hitung, persen },
    nilai: { semester: smt?.nama ?? null, kkm, mapel },
    pelanggaran: { total: (pel ?? []).reduce((a, p) => a + p.poin, 0), daftar: (pel ?? []).map((p) => ({ tanggal: p.tanggal, jenis: p.jenis_nama, kategori: p.kategori, poin: p.poin })) },
    prestasi: (pres ?? []).map((p) => ({ tanggal: p.tanggal, nama: p.nama, tingkat: p.tingkat, peringkat: p.peringkat })),
  };
}
