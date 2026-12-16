import "server-only";
import { hariDariTanggal, waktuWib } from "@/lib/absensi/hitung";
import { ambilRekapKelas, kelasAktifSemua, kelasBoleh } from "@/lib/absensi-siswa/rekap";
import { punya, type Pengguna } from "@/lib/auth";
import { supabaseServer } from "@/lib/supabase/server";
import { seringAlpa, tren, type HarianSiswa } from "./ringkasan-inti";

/**
 * Data ringkasan Beranda per peran. Memakai klien RLS (hak pengguna), jadi bagian yang
 * tidak boleh dilihat otomatis kosong; tiap bagian juga dibatasi izin supaya kartu kosong tidak tampil.
 */
export async function ringkasanDashboard(p: Pengguna) {
  const db = await supabaseServer();
  const sekarang = waktuWib(new Date());
  const bulan = sekarang.tanggal.slice(0, 7);
  const hasil: {
    siswa?: { aktif: number; hadirHariIni: number; belumHariIni: number; tren: ReturnType<typeof tren>; seringAlpa: { id: string; nama: string; kelas: string; alpa: number }[]; ambangAlpa: number; adaKelas: boolean };
    guru?: { total: number; hadir: number; izinSakit: number };
    pelanggaran?: { bulanIni: number; poinBulanIni: number; suratBaru: number };
    spmb?: { baru: number; terbaru: { id: string; nomor: string; nama: string; dibuat_pada: string }[] };
    jadwal?: { hari: string; mulai: string; selesai: string; kelas: string | null; mapel: string | null; keterangan: string | null }[];
    sayaHariIni?: { status: string; masuk: string | null } | null;
  } = {};

  const tugas: Promise<void>[] = [];

  // --- Kehadiran siswa (semua kelas bagi pimpinan/piket, kelas sendiri bagi wali) ---
  if (punya(p, "absensi_siswa.wali", "absensi_siswa.rekap", "absensi_siswa.atur", "absensi_siswa.piket")) {
    tugas.push((async () => {
      const kelas = kelasBoleh(await kelasAktifSemua(db), p);
      if (!kelas.length) { hasil.siswa = { aktif: 0, hadirHariIni: 0, belumHariIni: 0, tren: [], seringAlpa: [], ambangAlpa: 3, adaKelas: false }; return; }
      const rekap = await Promise.all(kelas.map((k) => ambilRekapKelas(db, k.id, bulan).then((r) => ({ k, r }))));
      const harian: HarianSiswa[] = [];
      const alpa: { id: string; nama: string; kelas: string; alpa: number }[] = [];
      let hadir = 0; let belum = 0; let aktif = 0;
      for (const { k, r } of rekap) {
        for (const s of r.ringkas) {
          aktif++;
          harian.push(s.harian);
          const st = s.harian[sekarang.tanggal];
          if (st === "hadir" || st === "terlambat") hadir++;
          else if (st === "belum") belum++;
          alpa.push({ id: s.id, nama: s.nama, kelas: k.nama, alpa: s.hitung.alpa });
        }
      }
      const r0 = rekap[0].r;
      hasil.siswa = { aktif, hadirHariIni: hadir, belumHariIni: belum, tren: tren(harian, r0.hari, sekarang.tanggal), seringAlpa: seringAlpa(alpa, r0.set.ambang_alpa), ambangAlpa: r0.set.ambang_alpa, adaKelas: true };
    })());
  }

  // --- Kehadiran guru hari ini ---
  if (punya(p, "absensi_guru.rekap")) {
    tugas.push((async () => {
      const [{ count: total }, { data: baris }] = await Promise.all([
        db.from("guru").select("id", { count: "exact", head: true }).eq("aktif", true).not("profil_id", "is", null),
        db.from("absensi_guru").select("status").eq("tanggal", sekarang.tanggal),
      ]);
      const st = (baris ?? []).map((b) => b.status);
      hasil.guru = { total: total ?? 0, hadir: st.filter((s) => s === "hadir" || s === "terlambat" || s === "dinas").length, izinSakit: st.filter((s) => s === "izin" || s === "sakit").length };
    })());
  }

  // --- Pelanggaran ---
  if (punya(p, "pelanggaran.kelola", "pelanggaran.atur", "pelanggaran.lihat")) {
    tugas.push((async () => {
      const awal = `${bulan}-01`;
      const [{ data: pel }, { count: surat }] = await Promise.all([
        db.from("pelanggaran").select("poin").gte("tanggal", awal).limit(5000),
        db.from("surat_pelanggaran").select("id", { count: "exact", head: true }).eq("status", "baru"),
      ]);
      hasil.pelanggaran = { bulanIni: pel?.length ?? 0, poinBulanIni: (pel ?? []).reduce((a, x) => a + x.poin, 0), suratBaru: surat ?? 0 };
    })());
  }

  // --- Pendaftar SPMB baru ---
  if (punya(p, "spmb.kelola")) {
    tugas.push((async () => {
      const [{ count }, { data }] = await Promise.all([
        db.from("spmb_pendaftar").select("id", { count: "exact", head: true }).eq("status", "terdaftar"),
        db.from("spmb_pendaftar").select("id, nomor, nama, dibuat_pada").eq("status", "terdaftar").order("dibuat_pada", { ascending: false }).limit(5),
      ]);
      hasil.spmb = { baru: count ?? 0, terbaru: data ?? [] };
    })());
  }

  // --- Jadwal mengajar saya hari ini & status absen saya ---
  tugas.push((async () => {
    const { data: g } = await db.from("guru").select("id").eq("profil_id", p.id).maybeSingle();
    if (g && sekarang.hari <= 6) {
      const { data: smt } = await db.from("semester").select("id").eq("aktif", true).maybeSingle();
      if (smt) {
        const { data } = await db.from("jadwal").select("jam_mulai, jam_selesai, keterangan, kelas:kelas_id(nama), mapel:mapel_id(nama)").eq("semester_id", smt.id).eq("guru_id", g.id).eq("hari", hariDariTanggal(sekarang.tanggal)).order("jam_mulai");
        hasil.jadwal = ((data ?? []) as unknown as { jam_mulai: string; jam_selesai: string; keterangan: string | null; kelas: { nama: string } | null; mapel: { nama: string } | null }[])
          .map((j) => ({ hari: sekarang.tanggal, mulai: j.jam_mulai.slice(0, 5), selesai: j.jam_selesai.slice(0, 5), kelas: j.kelas?.nama ?? null, mapel: j.mapel?.nama ?? null, keterangan: j.keterangan }));
      }
    }
    if (punya(p, "absensi_guru.absen")) {
      const { data } = await db.from("absensi_guru").select("status, masuk_pada").eq("profil_id", p.id).eq("tanggal", sekarang.tanggal).maybeSingle();
      hasil.sayaHariIni = data ? { status: data.status, masuk: data.masuk_pada } : null;
    }
  })());

  await Promise.all(tugas);
  return hasil;
}
