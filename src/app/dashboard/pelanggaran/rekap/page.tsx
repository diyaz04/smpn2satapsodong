import type { Metadata } from "next";
import Link from "next/link";
import { JudulHalaman, Kartu, Kosong, Lencana, Tabel, sel } from "@/components/ui";
import { punya, wajibIzin } from "@/lib/auth";
import { supabaseServer } from "@/lib/supabase/server";
import { waktuWib } from "@/lib/absensi/hitung";
import { kelasAktifSemua } from "@/lib/absensi-siswa/rekap";
import { NAMA_KATEGORI, NAMA_TINGKAT } from "@/lib/pelanggaran/inti";
import { BULAN_OK, rekapBulan, rekapKelas } from "@/lib/pelanggaran/rekap";
import { tahunAjaranAktif } from "@/lib/pelanggaran/data";
import { tglPanjang } from "@/lib/teks";
import { PilihKelas } from "../../absensi-siswa/pilih-kelas";

export const metadata: Metadata = { title: "Rekap Pelanggaran" };
const NAMA_BULAN = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
const geser = (b: string, n: number) => { const [y, m] = b.split("-").map(Number); return new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 7); };
const MODE = [["kelas", "Per kelas"], ["bulan", "Per bulan"]] as const;
const UUID = /^[0-9a-f-]{36}$/i;

export default async function RekapPelanggaran({ searchParams }: PageProps<"/dashboard/pelanggaran/rekap">) {
  const p = await wajibIzin("pelanggaran.input", "pelanggaran.input_kelas", "pelanggaran.kelola", "pelanggaran.atur", "pelanggaran.lihat");
  const sp = await searchParams;
  const db = await supabaseServer();
  const semua = punya(p, "pelanggaran.input", "pelanggaran.kelola", "pelanggaran.atur", "pelanggaran.lihat");
  const mode = typeof sp.siswa === "string" ? "siswa" : sp.mode === "bulan" ? "bulan" : "kelas";

  const tabs = (
    <div className="mb-4 flex flex-wrap gap-1.5">
      {MODE.map(([k, n]) => <Link key={k} href={`?mode=${k}`} className={`rounded-lg px-3 py-1.5 text-sm font-semibold ${mode === k ? "bg-ink text-white" : "bg-paper text-muted hover:bg-line"}`}>{n}</Link>)}
    </div>
  );

  if (mode === "siswa") {
    const id = String(sp.siswa);
    if (!UUID.test(id)) return <Kosong>Siswa tidak valid.</Kosong>;
    const [{ data: s }, { data: pl }, { data: pr }, ta] = await Promise.all([
      db.from("siswa").select("nama, nis").eq("id", id).maybeSingle(),
      db.from("pelanggaran").select("id, tanggal, jenis_nama, kategori, poin, keterangan, tahun_ajaran_id, ta:tahun_ajaran_id(nama)").eq("siswa_id", id).order("tanggal", { ascending: false }).limit(500),
      db.from("prestasi").select("id, tanggal, nama, tingkat, peringkat").eq("siswa_id", id).order("tanggal", { ascending: false }),
      tahunAjaranAktif(db),
    ]);
    if (!s) return <Kosong>Siswa tidak ditemukan atau di luar hak akses Anda.</Kosong>;
    type R = { id: string; tanggal: string; jenis_nama: string; kategori: string; poin: number; keterangan: string | null; tahun_ajaran_id: string; ta: { nama: string } };
    const riwayat = (pl ?? []) as unknown as R[];
    const total = riwayat.filter((r) => r.tahun_ajaran_id === ta?.id).reduce((a, r) => a + r.poin, 0);
    return (
      <>
        <Link href="?mode=kelas" className="mb-3 inline-block text-sm font-semibold text-brand-700 hover:underline">← Rekap</Link>
        <JudulHalaman judul={s.nama} sub={`NIS ${s.nis ?? "–"} · poin tahun ajaran ${ta?.nama ?? "–"}: ${total}`} />
        <div className="space-y-5">
          <Kartu judul="Riwayat pelanggaran">
            {riwayat.length ? <Tabel kepala={["Tanggal", "Pelanggaran", "Poin", "Tahun ajaran"]}>{riwayat.map((r) => <tr key={r.id}><td className={sel}>{tglPanjang(r.tanggal)}</td><td className={sel}>{r.jenis_nama} <Lencana warna={r.kategori === "berat" ? "merah" : r.kategori === "sedang" ? "emas" : "abu"}>{NAMA_KATEGORI[r.kategori]}</Lencana>{r.keterangan ? <span className="block text-xs text-muted">{r.keterangan}</span> : null}</td><td className={`${sel} font-bold`}>+{r.poin}</td><td className={sel}>{r.ta?.nama}</td></tr>)}</Tabel> : <Kosong>Tidak ada catatan pelanggaran.</Kosong>}
          </Kartu>
          <Kartu judul="Prestasi">
            {pr?.length ? <Tabel kepala={["Tanggal", "Prestasi", "Tingkat"]}>{pr.map((r) => <tr key={r.id}><td className={sel}>{tglPanjang(r.tanggal)}</td><td className={sel}>{r.nama}{r.peringkat ? ` · ${r.peringkat}` : ""}</td><td className={sel}>{NAMA_TINGKAT[r.tingkat]}</td></tr>)}</Tabel> : <Kosong>Belum ada prestasi.</Kosong>}
          </Kartu>
        </div>
      </>
    );
  }

  if (mode === "bulan") {
    const bulan = typeof sp.bulan === "string" && BULAN_OK.test(sp.bulan) ? sp.bulan : waktuWib(new Date()).tanggal.slice(0, 7);
    const r = await rekapBulan(db, bulan);
    const [y, m] = bulan.split("-").map(Number);
    return (
      <>
        <JudulHalaman judul={`Rekap pelanggaran ${NAMA_BULAN[m - 1]} ${y}`} sub={`${r.rincian.length} catatan · ${r.rincian.reduce((a, x) => a + x.poin, 0)} poin`}
          aksi={<a href={`/dashboard/pelanggaran/rekap/ekspor?mode=bulan&bulan=${bulan}`} className="rounded-xl border border-line bg-white px-4 py-2.5 text-sm font-bold hover:bg-paper">Unduh Excel</a>} />
        {tabs}
        <div className="mb-4 flex gap-2 text-sm font-semibold">
          <Link href={`?mode=bulan&bulan=${geser(bulan, -1)}`} className="rounded-lg bg-paper px-3 py-1.5 hover:bg-line">← Bulan lalu</Link>
          <Link href={`?mode=bulan&bulan=${geser(bulan, 1)}`} className="rounded-lg bg-paper px-3 py-1.5 hover:bg-line">Bulan depan →</Link>
        </div>
        {r.rincian.length ? (
          <div className="grid gap-5 lg:grid-cols-2">
            <Kartu judul="Per jenis"><Tabel kepala={["Jenis", "Kejadian", "Poin"]}>{r.perJenis.map((j) => <tr key={j.nama}><td className={sel}>{j.nama}</td><td className={sel}>{j.n}</td><td className={sel}>{j.poin}</td></tr>)}</Tabel></Kartu>
            <Kartu judul="Per kelas"><Tabel kepala={["Kelas", "Kejadian", "Poin"]}>{r.perKelas.map((k) => <tr key={k.nama}><td className={sel}>{k.nama}</td><td className={sel}>{k.n}</td><td className={sel}>{k.poin}</td></tr>)}</Tabel></Kartu>
          </div>
        ) : <Kosong>Tidak ada pelanggaran pada bulan ini.</Kosong>}
      </>
    );
  }

  const kelasSemua = (await kelasAktifSemua(db)).filter((k) => semua || k.wali_kelas_id === p.id);
  if (!kelasSemua.length) return <Kosong>Belum ada kelas yang bisa Anda lihat.</Kosong>;
  const kelas = kelasSemua.find((k) => k.id === sp.kelas) ?? kelasSemua[0];
  const r = await rekapKelas(db, kelas.id);
  return (
    <>
      <JudulHalaman judul={`Rekap pelanggaran ${kelas.nama}`} sub={`Tahun ajaran ${r.ta?.nama ?? "–"} · diurutkan dari poin terbanyak`}
        aksi={<a href={`/dashboard/pelanggaran/rekap/ekspor?mode=kelas&kelas=${kelas.id}`} className="rounded-xl border border-line bg-white px-4 py-2.5 text-sm font-bold hover:bg-paper">Unduh Excel</a>} />
      {tabs}
      <PilihKelas daftar={kelasSemua} dipilih={kelas.id} dasar="?mode=kelas" />
      <Kartu>
        {r.baris.length ? (
          <Tabel kepala={["Nama", "Kejadian", "Total poin", "Prestasi", ""]}>
            {r.baris.map((s) => (
              <tr key={s.id}>
                <td className={sel}>{s.nama}</td><td className={sel}>{s.n}</td>
                <td className={`${sel} font-bold ${s.poin >= 25 ? "text-alert" : ""}`}>{s.poin}</td><td className={sel}>{s.prestasi}</td>
                <td className={sel}><Link href={`?siswa=${s.id}`} className="font-semibold text-brand-700 hover:underline">Riwayat</Link></td>
              </tr>
            ))}
          </Tabel>
        ) : <Kosong>Belum ada siswa aktif di kelas ini.</Kosong>}
      </Kartu>
    </>
  );
}
