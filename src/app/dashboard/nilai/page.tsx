import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { JudulHalaman, Kartu, Kosong, Lencana } from "@/components/ui";
import { punya, wajibLogin } from "@/lib/auth";
import { supabaseServer } from "@/lib/supabase/server";
import { daftarKelasMapel, semesterAktif, semesterTerkunci } from "@/lib/nilai/data";

export const metadata: Metadata = { title: "Input Nilai" };

export default async function InputNilai() {
  const p = await wajibLogin();
  if (!punya(p, "nilai.input", "nilai.kunci")) redirect("/dashboard/nilai/leger");
  const db = await supabaseServer();
  const sem = await semesterAktif(db);
  if (!sem) return <Kosong>Belum ada semester aktif. Admin mengaturnya di Data Master → Semester.</Kosong>;
  const semua = punya(p, "nilai.kunci");
  const [daftar, terkunci] = await Promise.all([daftarKelasMapel(db, sem.id, p.id, semua), semesterTerkunci(db, sem.id)]);
  const perKelas = new Map<string, { nama: string; mapel: typeof daftar }>();
  for (const d of daftar) {
    const e = perKelas.get(d.kelas_id) ?? { nama: d.kelas.nama, mapel: [] };
    e.mapel.push(d);
    perKelas.set(d.kelas_id, e);
  }
  return (
    <>
      <JudulHalaman judul="Input nilai harian" sub={`Semester ${sem.nama} ${sem.tahun_ajaran.nama}. Pilih mapel dan kelas sesuai jadwal mengajar Anda.`} aksi={terkunci ? <Lencana warna="merah">Nilai semester dikunci</Lencana> : undefined} />
      {perKelas.size ? (
        <div className="space-y-4">
          {[...perKelas.entries()].map(([id, k]) => (
            <Kartu key={id} judul={`Kelas ${k.nama}`}>
              <div className="flex flex-wrap gap-2">
                {k.mapel.map((m) => (
                  <Link key={m.mapel_id} href={`/dashboard/nilai/input/${id}/${m.mapel_id}`} className="rounded-xl border border-line bg-white px-4 py-2.5 text-sm font-semibold hover:border-brand-600 hover:bg-brand-50">{m.mapel.nama}</Link>
                ))}
              </div>
            </Kartu>
          ))}
        </div>
      ) : <Kosong>Belum ada jadwal mengajar untuk Anda pada semester ini. Minta admin mengisi Jadwal Guru (mapel dan kelas) dan menautkan akun Anda ke data guru.</Kosong>}
    </>
  );
}
