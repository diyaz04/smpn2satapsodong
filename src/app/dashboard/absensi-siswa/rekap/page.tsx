import type { Metadata } from "next";
import Link from "next/link";
import { JudulHalaman, Kartu, Kosong, Lencana, Tabel, sel } from "@/components/ui";
import { wajibLogin } from "@/lib/auth";
import { supabaseServer } from "@/lib/supabase/server";
import { ambilRekapKelas, kelasAktifSemua, kelasBoleh } from "@/lib/absensi-siswa/rekap";
import { PilihKelas } from "../pilih-kelas";

export const metadata: Metadata = { title: "Rekap Absensi Siswa" };
const NAMA_BULAN = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
const geser = (b: string, n: number) => { const [y, m] = b.split("-").map(Number); return new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 7); };

export default async function RekapSiswa({ searchParams }: PageProps<"/dashboard/absensi-siswa/rekap">) {
  const p = await wajibLogin();
  const sp = await searchParams;
  const db = await supabaseServer();
  const kelasSemua = kelasBoleh(await kelasAktifSemua(db), p);
  if (!kelasSemua.length) return <Kosong>Belum ada kelas yang bisa Anda lihat.</Kosong>;
  const kelas = kelasSemua.find((k) => k.id === sp.kelas) ?? kelasSemua.find((k) => k.wali_kelas_id === p.id) ?? kelasSemua[0];
  const r = await ambilRekapKelas(db, kelas.id, typeof sp.bulan === "string" ? sp.bulan : undefined);
  const [y, m] = r.bulan.split("-").map(Number);
  const sering = r.ringkas.filter((s) => s.peringatan);
  return (
    <>
      <JudulHalaman
        judul={`Rekap ${kelas.nama} · ${NAMA_BULAN[m - 1]} ${y}`}
        sub="Hari libur & non-sekolah tidak dihitung. Tanpa catatan pada hari sekolah yang sudah lewat = alpa."
        aksi={<a href={`/dashboard/absensi-siswa/rekap/ekspor?kelas=${kelas.id}&bulan=${r.bulan}`} className="rounded-xl border border-line bg-white px-4 py-2.5 text-sm font-bold hover:bg-paper">Unduh Excel</a>}
      />
      <PilihKelas daftar={kelasSemua} dipilih={kelas.id} dasar={`?bulan=${r.bulan}`} />
      <div className="mb-4 flex gap-2 text-sm font-semibold">
        <Link href={`?kelas=${kelas.id}&bulan=${geser(r.bulan, -1)}`} className="rounded-lg bg-paper px-3 py-1.5 hover:bg-line">← Bulan lalu</Link>
        <Link href={`?kelas=${kelas.id}&bulan=${geser(r.bulan, 1)}`} className="rounded-lg bg-paper px-3 py-1.5 hover:bg-line">Bulan depan →</Link>
      </div>
      {sering.length ? (
        <p className="mb-4 rounded-xl bg-alert/10 px-4 py-3 text-sm font-medium text-alert">⚠ {sering.length} siswa alpa ≥ {r.set.ambang_alpa} hari bulan ini: {sering.map((s) => s.nama).join(", ")}.</p>
      ) : null}
      <Kartu>
        {r.ringkas.length ? (
          <Tabel kepala={["Nama", "Hadir", "Terlambat", "Izin", "Sakit", "Alpa", "% Hadir"]}>
            {r.ringkas.map((s) => (
              <tr key={s.id}>
                <td className={sel}>{s.nama}{s.peringatan ? <span className="ml-2"><Lencana warna="merah">Sering alpa</Lencana></span> : null}</td>
                <td className={sel}>{s.hitung.hadir}</td><td className={sel}>{s.hitung.terlambat}</td>
                <td className={sel}>{s.hitung.izin}</td><td className={sel}>{s.hitung.sakit}</td>
                <td className={`${sel} ${s.hitung.alpa ? "font-bold text-alert" : ""}`}>{s.hitung.alpa}</td>
                <td className={sel}>{s.persen === null ? "–" : `${s.persen}%`}</td>
              </tr>
            ))}
          </Tabel>
        ) : <Kosong>Belum ada siswa aktif di kelas ini.</Kosong>}
      </Kartu>
    </>
  );
}
