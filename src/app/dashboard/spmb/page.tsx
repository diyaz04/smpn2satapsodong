import type { Metadata } from "next";
import Link from "next/link";
import { JudulHalaman, Kartu, Kosong, Lencana, sel, Tabel } from "@/components/ui";
import { wajibIzin } from "@/lib/auth";
import { supabaseServer } from "@/lib/supabase/server";
import { tglPendek } from "@/lib/teks";
import { NAMA_STATUS_BERKAS, NAMA_STATUS_SPMB } from "@/lib/spmb/inti";
import { bacaPengaturan, statusPeriode } from "@/lib/spmb/pengaturan";

export const metadata: Metadata = { title: "SPMB" };
const PER_HALAMAN = 50;
const WARNA = { terdaftar: "abu", diterima: "hijau", cadangan: "emas", tidak_diterima: "merah", mundur: "abu" } as const;
const WARNA_BERKAS = { menunggu: "abu", lengkap: "hijau", perbaikan: "merah" } as const;

export default async function DaftarPendaftar({ searchParams }: PageProps<"/dashboard/spmb">) {
  await wajibIzin("spmb.kelola");
  const sp = await searchParams;
  const ambil = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : "");
  const q = ambil("q").trim().slice(0, 60).toLowerCase();
  const fJalur = ambil("jalur"), fStatus = ambil("status"), fBerkas = ambil("berkas");
  const halaman = Math.max(parseInt(ambil("halaman")) || 1, 1);

  const db = await supabaseServer();
  const [{ data: semua }, { data: jalur }, { data: ps }] = await Promise.all([
    db.from("spmb_pendaftar").select("id, nomor, nama, nisn, asal_sekolah, jalur_id, status, status_berkas, dibuat_pada, daftar_ulang_pada").order("dibuat_pada", { ascending: false }).limit(5000),
    db.from("spmb_jalur").select("id, nama").order("urutan"),
    db.from("pengaturan").select("nilai").eq("kunci", "spmb.pengaturan").maybeSingle(),
  ]);
  const set = bacaPengaturan(ps?.nilai);
  const namaJalur = new Map((jalur ?? []).map((j) => [j.id, j.nama]));
  const daftar = semua ?? [];
  const cocok = daftar.filter((p) =>
    (!fJalur || p.jalur_id === fJalur) && (!fStatus || p.status === fStatus) && (!fBerkas || p.status_berkas === fBerkas) &&
    (!q || p.nama.toLowerCase().includes(q) || p.nomor.toLowerCase().includes(q) || (p.nisn ?? "").includes(q)),
  );
  const jumlahHalaman = Math.max(Math.ceil(cocok.length / PER_HALAMAN), 1);
  const tampil = cocok.slice((halaman - 1) * PER_HALAMAN, halaman * PER_HALAMAN);
  const tautan = (n: number) => {
    const u = new URLSearchParams();
    if (q) u.set("q", q);
    if (fJalur) u.set("jalur", fJalur);
    if (fStatus) u.set("status", fStatus);
    if (fBerkas) u.set("berkas", fBerkas);
    if (n > 1) u.set("halaman", String(n));
    return `?${u}`;
  };
  const jml = (f: (p: (typeof daftar)[number]) => boolean) => daftar.filter(f).length;
  const periode = statusPeriode(set, new Date());
  const NAMA_PERIODE = { nonaktif: "SPMB belum diaktifkan", belum: "Pendaftaran belum dibuka", buka: "Pendaftaran dibuka", tutup: "Pendaftaran ditutup" }[periode];

  return (
    <>
      <JudulHalaman
        judul="SPMB"
        sub={`${NAMA_PERIODE}${set.tahun_ajaran ? ` · TA ${set.tahun_ajaran}` : ""}`}
        aksi={
          <div className="flex flex-wrap gap-2">
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a href="/dashboard/spmb/ekspor" className="rounded-xl border border-line bg-white px-4 py-2.5 text-sm font-bold hover:bg-paper">Unduh Excel</a>
            <Link href="/dashboard/spmb/baru" className="rounded-xl bg-brand-800 px-4 py-2.5 text-sm font-bold text-white hover:bg-brand-700">+ Pendaftar manual</Link>
          </div>
        }
      />
      <div className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          ["Total pendaftar", daftar.length],
          ["Berkas menunggu", jml((p) => p.status_berkas === "menunggu")],
          ["Berkas lengkap", jml((p) => p.status_berkas === "lengkap")],
          ["Diterima", jml((p) => p.status === "diterima")],
        ].map(([k, v]) => (
          <div key={k} className="rounded-2xl border border-line bg-white px-4 py-3"><p className="text-xs text-muted">{k}</p><p className="text-2xl font-extrabold">{v}</p></div>
        ))}
      </div>
      <Kartu>
        <form className="mb-4 flex flex-wrap items-end gap-3">
          <input name="q" defaultValue={q} placeholder="Cari nama / nomor / NISN" className="w-56 rounded-xl border border-line px-3.5 py-2.5 text-sm" />
          <select name="jalur" defaultValue={fJalur} className="rounded-xl border border-line bg-white px-3 py-2.5 text-sm"><option value="">Semua jalur</option>{(jalur ?? []).map((j) => <option key={j.id} value={j.id}>{j.nama}</option>)}</select>
          <select name="berkas" defaultValue={fBerkas} className="rounded-xl border border-line bg-white px-3 py-2.5 text-sm"><option value="">Semua status berkas</option>{Object.entries(NAMA_STATUS_BERKAS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
          <select name="status" defaultValue={fStatus} className="rounded-xl border border-line bg-white px-3 py-2.5 text-sm"><option value="">Semua keputusan</option>{Object.entries(NAMA_STATUS_SPMB).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
          <button className="rounded-xl bg-brand-800 px-4 py-2.5 text-sm font-bold text-white">Terapkan</button>
        </form>
        {tampil.length === 0 ? <Kosong>{daftar.length === 0 ? "Belum ada pendaftar." : "Tidak ada pendaftar yang cocok dengan filter."}</Kosong> : (
          <Tabel kepala={["Nomor", "Nama", "Jalur", "Berkas", "Keputusan", "Mendaftar"]}>
            {tampil.map((p) => (
              <tr key={p.id} className="hover:bg-paper">
                <td className={`${sel} whitespace-nowrap font-mono text-xs`}>{p.nomor}</td>
                <td className={sel}><Link href={`/dashboard/spmb/${p.id}`} className="font-semibold text-brand-800 hover:underline">{p.nama}</Link><span className="block text-xs text-muted">{p.asal_sekolah ?? "—"}</span></td>
                <td className={sel}>{namaJalur.get(p.jalur_id) ?? "—"}</td>
                <td className={sel}><Lencana warna={WARNA_BERKAS[p.status_berkas as keyof typeof WARNA_BERKAS]}>{NAMA_STATUS_BERKAS[p.status_berkas]}</Lencana></td>
                <td className={sel}><Lencana warna={WARNA[p.status as keyof typeof WARNA]}>{NAMA_STATUS_SPMB[p.status]}</Lencana>{p.daftar_ulang_pada ? <span className="ml-1 text-xs text-brand-700">· daftar ulang ✓</span> : null}</td>
                <td className={`${sel} whitespace-nowrap text-muted`}>{tglPendek(p.dibuat_pada)}</td>
              </tr>
            ))}
          </Tabel>
        )}
        {jumlahHalaman > 1 ? (
          <div className="mt-4 flex items-center justify-between text-sm">
            <span className="text-muted">Halaman {halaman} dari {jumlahHalaman} · {cocok.length} pendaftar</span>
            <div className="flex gap-2">
              {halaman > 1 ? <Link href={tautan(halaman - 1)} className="rounded-lg border border-line px-3 py-1.5 font-semibold hover:bg-paper">← Sebelumnya</Link> : null}
              {halaman < jumlahHalaman ? <Link href={tautan(halaman + 1)} className="rounded-lg border border-line px-3 py-1.5 font-semibold hover:bg-paper">Berikutnya →</Link> : null}
            </div>
          </div>
        ) : null}
      </Kartu>
    </>
  );
}
