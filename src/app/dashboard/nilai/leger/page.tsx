import type { Metadata } from "next";
import Link from "next/link";
import { JudulHalaman, Kartu, Kosong, Lencana } from "@/components/ui";
import { punya, wajibIzin } from "@/lib/auth";
import { supabaseServer } from "@/lib/supabase/server";
import { kelasAktifSemua } from "@/lib/absensi-siswa/rekap";
import { ambilKkm, ambilLeger, semesterTerkunci } from "@/lib/nilai/data";
import { bawahKkm, tampilNilai } from "@/lib/nilai/hitung";
import { PilihKelas } from "../../absensi-siswa/pilih-kelas";

export const metadata: Metadata = { title: "Leger Kelas" };

export default async function Leger({ searchParams }: PageProps<"/dashboard/nilai/leger">) {
  const p = await wajibIzin("nilai.lihat_kelas", "nilai.lihat_semua");
  const sp = await searchParams;
  const db = await supabaseServer();
  const semua = punya(p, "nilai.lihat_semua", "nilai.kunci");
  const kelasSemua = (await kelasAktifSemua(db)).filter((k) => semua || k.wali_kelas_id === p.id);
  if (!kelasSemua.length) return <Kosong>Belum ada kelas yang bisa Anda lihat. Leger tersedia untuk wali kelas (kelas perwalian), kepala sekolah, dan admin.</Kosong>;
  const kelas = kelasSemua.find((k) => k.id === sp.kelas) ?? kelasSemua[0];
  const { data: semesters } = await db.from("semester").select("id, nama, aktif, tahun_ajaran_id, tahun_ajaran:tahun_ajaran_id(nama)").order("mulai", { ascending: false });
  type S = { id: string; nama: string; aktif: boolean; tahun_ajaran: { nama: string } };
  const daftarSem = (semesters ?? []) as unknown as (S & { tahun_ajaran_id: string })[];
  const sem = daftarSem.find((s) => s.id === sp.semester) ?? daftarSem.find((s) => s.aktif) ?? daftarSem[0];
  if (!sem) return <Kosong>Belum ada semester.</Kosong>;
  const [leger, kkm, terkunci] = await Promise.all([ambilLeger(db, sem.id, kelas.id), ambilKkm(db), semesterTerkunci(db, sem.id)]);
  return (
    <>
      <JudulHalaman
        judul={`Leger nilai ${kelas.nama}`}
        sub={`Semester ${sem.nama} ${sem.tahun_ajaran.nama} · rata-rata nilai harian per mapel · KKM ${kkm}. Nilai merah di bawah KKM.`}
        aksi={
          <span className="flex flex-wrap items-center gap-2">
            {terkunci ? <Lencana warna="hijau">Final (dikunci)</Lencana> : <Lencana warna="emas">Belum dikunci</Lencana>}
            <a href={`/dashboard/nilai/leger/ekspor?kelas=${kelas.id}&semester=${sem.id}`} className="rounded-xl border border-line bg-white px-4 py-2.5 text-sm font-bold hover:bg-paper">Unduh leger (Excel)</a>
          </span>
        }
      />
      <PilihKelas daftar={kelasSemua} dipilih={kelas.id} dasar={`?semester=${sem.id}`} />
      {daftarSem.length > 1 ? (
        <div className="mb-4 flex flex-wrap gap-1.5 text-xs">
          {daftarSem.map((s) => (
            <Link key={s.id} href={`?kelas=${kelas.id}&semester=${s.id}`} className={`rounded-lg px-2.5 py-1 font-semibold ${s.id === sem.id ? "bg-ink text-white" : "bg-paper text-muted hover:bg-line"}`}>{s.nama} {s.tahun_ajaran.nama}</Link>
          ))}
        </div>
      ) : null}
      <Kartu>
        {leger.mapel.length && leger.baris.length ? (
          <div className="-mx-5 overflow-x-auto">
            <table className="w-full min-w-max text-sm">
              <thead>
                <tr className="border-y border-line bg-paper text-left text-xs uppercase text-muted">
                  <th className="px-5 py-2.5">Nama</th>
                  {leger.mapel.map((m) => <th key={m.id} className="px-2 py-2.5 text-center">{m.nama}</th>)}
                  <th className="px-3 py-2.5 text-center">Rata-rata</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {leger.baris.map((b) => (
                  <tr key={b.id}>
                    <td className="px-5 py-2 font-medium">{b.nama}</td>
                    {leger.mapel.map((m) => <td key={m.id} className={`px-2 py-2 text-center ${bawahKkm(b.per[m.id], kkm) ? "font-bold text-alert" : ""}`}>{b.per[m.id] === null ? "–" : tampilNilai(b.per[m.id])}</td>)}
                    <td className={`px-3 py-2 text-center font-bold ${bawahKkm(b.total, kkm) ? "text-alert" : ""}`}>{b.total === null ? "–" : tampilNilai(b.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <Kosong>{leger.baris.length ? "Belum ada nilai yang diinput guru mapel untuk kelas ini." : "Belum ada siswa aktif di kelas ini."}</Kosong>}
      </Kartu>
    </>
  );
}
