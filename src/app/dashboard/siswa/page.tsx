import type { Metadata } from "next";
import Link from "next/link";
import { JudulHalaman, Kartu, Kosong, Lencana, sel, Tabel } from "@/components/ui";
import { punya, wajibIzin } from "@/lib/auth";
import { supabaseServer } from "@/lib/supabase/server";
import { NAMA_STATUS } from "./form-siswa";

export const metadata: Metadata = { title: "Data Siswa" };
const PER_HALAMAN = 50;

export default async function DaftarSiswa({ searchParams }: PageProps<"/dashboard/siswa">) {
  const p = await wajibIzin("siswa.kelola", "absensi_siswa.wali", "absensi_siswa.rekap", "nilai.lihat_semua", "pelanggaran.kelola");
  const kelola = punya(p, "siswa.kelola");
  const sp = await searchParams;
  const ambil = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : "");
  const q = ambil("q").trim().slice(0, 60).toLowerCase();
  const fKelas = ambil("kelas");
  const fStatus = ambil("status") || "aktif";
  const halaman = Math.max(parseInt(ambil("halaman")) || 1, 1);

  const db = await supabaseServer();
  const { data: ta } = await db.from("tahun_ajaran").select("id, nama").eq("aktif", true).maybeSingle();
  const [{ data: siswa }, { data: kelas }, { data: anggota }] = await Promise.all([
    db.from("siswa").select("id, nama, jenis_kelamin, nisn, nis, status, foto_berkas_id").order("nama").limit(3000),
    ta ? db.from("kelas").select("id, nama, tingkat").eq("tahun_ajaran_id", ta.id).order("tingkat").order("nama") : Promise.resolve({ data: [] }),
    ta ? db.from("anggota_kelas").select("siswa_id, kelas_id").eq("tahun_ajaran_id", ta.id).limit(5000) : Promise.resolve({ data: [] }),
  ]);
  const kelasSiswa = new Map((anggota ?? []).map((a) => [a.siswa_id, a.kelas_id]));
  const namaKelas = new Map((kelas ?? []).map((k) => [k.id, k.nama]));

  const semua = siswa ?? [];
  const cocok = semua.filter((s) => {
    if (fStatus !== "semua" && s.status !== fStatus) return false;
    const k = kelasSiswa.get(s.id);
    if (fKelas === "belum" ? k : fKelas && k !== fKelas) return false;
    if (q && !(s.nama.toLowerCase().includes(q) || (s.nisn ?? "").includes(q) || (s.nis ?? "").includes(q))) return false;
    return true;
  });
  const jumlahHalaman = Math.max(Math.ceil(cocok.length / PER_HALAMAN), 1);
  const tampil = cocok.slice((halaman - 1) * PER_HALAMAN, halaman * PER_HALAMAN);
  const tautan = (n: number) => {
    const u = new URLSearchParams();
    if (q) u.set("q", q);
    if (fKelas) u.set("kelas", fKelas);
    if (fStatus !== "aktif") u.set("status", fStatus);
    if (n > 1) u.set("halaman", String(n));
    return `?${u}`;
  };
  const jml = (st: string) => semua.filter((s) => s.status === st).length;

  return (
    <>
      <JudulHalaman
        judul="Data Siswa"
        sub={`${jml("aktif")} siswa aktif${jml("baru") ? `, ${jml("baru")} siswa baru belum aktif` : ""}${ta ? ` · tahun ajaran ${ta.nama}` : ""}.`}
        aksi={
          kelola ? (
            <div className="flex flex-wrap gap-2">
              <a href={`/dashboard/siswa/ekspor?status=${fStatus}`} className="rounded-xl border border-line bg-white px-4 py-2.5 text-sm font-bold hover:bg-paper">Unduh Excel</a>
              <Link href="/dashboard/siswa/baru" className="rounded-xl bg-brand-800 px-4 py-2.5 text-sm font-bold text-white hover:bg-brand-700">+ Tambah siswa</Link>
            </div>
          ) : undefined
        }
      />
      <form className="mb-4 flex flex-wrap gap-3" role="search">
        <input name="q" defaultValue={q} placeholder="Cari nama / NISN / NIS…" className="min-w-56 flex-1 rounded-xl border border-line bg-white px-3.5 py-2.5 text-sm outline-none focus:border-brand-600 focus:ring-4 focus:ring-brand-500/15" />
        <select name="kelas" defaultValue={fKelas} className="rounded-xl border border-line bg-white px-3 py-2.5 text-sm">
          <option value="">Semua kelas</option>
          <option value="belum">Belum dibagi</option>
          {(kelas ?? []).map((k) => <option key={k.id} value={k.id}>{k.nama}</option>)}
        </select>
        <select name="status" defaultValue={fStatus} className="rounded-xl border border-line bg-white px-3 py-2.5 text-sm">
          <option value="semua">Semua status</option>
          {Object.entries(NAMA_STATUS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
        </select>
        <button className="rounded-xl border border-line bg-white px-4 py-2.5 text-sm font-bold hover:bg-paper">Terapkan</button>
      </form>
      <Kartu>
        {tampil.length ? (
          <Tabel kepala={["Nama", "L/P", "NISN", "Kelas", "Status", ""]}>
            {tampil.map((s) => {
              const k = kelasSiswa.get(s.id);
              return (
                <tr key={s.id}>
                  <td className={sel}><Link href={`/dashboard/siswa/${s.id}`} className="font-semibold hover:text-brand-700 hover:underline">{s.nama}</Link></td>
                  <td className={`${sel} text-muted`}>{s.jenis_kelamin}</td>
                  <td className={`${sel} text-muted`}>{s.nisn ?? "–"}</td>
                  <td className={sel}>{k ? <Lencana>{namaKelas.get(k) ?? "?"}</Lencana> : <Lencana warna="abu">Belum dibagi</Lencana>}</td>
                  <td className={sel}>{s.status === "aktif" ? <Lencana>Aktif</Lencana> : <Lencana warna={s.status === "baru" ? "emas" : "abu"}>{NAMA_STATUS[s.status] ?? s.status}</Lencana>}</td>
                  <td className={`${sel} text-right`}><Link href={`/dashboard/siswa/${s.id}`} className="rounded-lg px-2.5 py-1.5 text-xs font-semibold text-brand-700 hover:bg-brand-50">{kelola ? "Ubah" : "Lihat"}</Link></td>
                </tr>
              );
            })}
          </Tabel>
        ) : (
          <Kosong>{semua.length ? "Tidak ada siswa yang cocok dengan filter." : kelola ? "Belum ada data siswa. Tambah satu per satu atau impor dari Excel Dapodik." : "Belum ada siswa di kelas Anda."}</Kosong>
        )}
      </Kartu>
      {jumlahHalaman > 1 ? (
        <nav className="mt-4 flex items-center justify-center gap-3 text-sm" aria-label="Halaman">
          {halaman > 1 ? <Link href={tautan(halaman - 1)} className="rounded-lg border border-line bg-white px-3 py-2 font-semibold hover:bg-paper">← Sebelumnya</Link> : null}
          <span className="text-muted">Halaman {halaman} dari {jumlahHalaman} ({cocok.length} siswa)</span>
          {halaman < jumlahHalaman ? <Link href={tautan(halaman + 1)} className="rounded-lg border border-line bg-white px-3 py-2 font-semibold hover:bg-paper">Berikutnya →</Link> : null}
        </nav>
      ) : null}
    </>
  );
}
