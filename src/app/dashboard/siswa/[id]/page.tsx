import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { TombolKonfirmasi } from "@/components/form";
import { JudulHalaman } from "@/components/ui";
import { punya, wajibIzin } from "@/lib/auth";
import { supabaseServer } from "@/lib/supabase/server";
import { hapusSiswa } from "../actions";
import { FormSiswa, type DataSiswa } from "../form-siswa";

export const metadata: Metadata = { title: "Data Siswa" };

export default async function UbahSiswa({ params, searchParams }: PageProps<"/dashboard/siswa/[id]">) {
  const p = await wajibIzin("siswa.kelola", "absensi_siswa.wali", "absensi_siswa.rekap", "nilai.lihat_semua", "pelanggaran.kelola", "nilai.input");
  const { id } = await params;
  const sp = await searchParams;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const db = await supabaseServer();
  const { data: s } = await db.from("siswa").select("*").eq("id", id).maybeSingle();
  if (!s) notFound(); // termasuk bila tidak berhak melihat siswa ini (RLS)
  const { data: ta } = await db.from("tahun_ajaran").select("id, nama").eq("aktif", true).maybeSingle();
  const [{ data: kelas }, { data: ang }] = await Promise.all([
    ta ? db.from("kelas").select("id, nama").eq("tahun_ajaran_id", ta.id).order("tingkat").order("nama") : Promise.resolve({ data: [] }),
    ta ? db.from("anggota_kelas").select("kelas_id").eq("siswa_id", id).eq("tahun_ajaran_id", ta.id).maybeSingle() : Promise.resolve({ data: null }),
  ]);
  const kelola = punya(p, "siswa.kelola");

  return (
    <>
      <Link href="/dashboard/siswa" className="mb-3 inline-block text-sm font-semibold text-brand-700 hover:underline">← Data siswa</Link>
      <JudulHalaman
        judul={s.nama}
        sub={[s.nisn && `NISN ${s.nisn}`, s.nis && `NIS ${s.nis}`].filter(Boolean).join(" · ") || undefined}
        aksi={kelola ? <TombolKonfirmasi aksi={hapusSiswa.bind(null, s.id)} label="Hapus" pesan={`Hapus ${s.nama} beserta seluruh datanya? Tidak bisa dibatalkan. Untuk siswa yang pindah/lulus, ubah statusnya saja.`} /> : undefined}
      />
      {sp.baru ? <p className="mb-4 rounded-xl bg-brand-50 px-4 py-3 text-sm font-medium text-brand-800">Siswa ditambahkan.</p> : null}
      <FormSiswa siswa={s as DataSiswa} kelas={kelas ?? []} kelasSaatIni={ang?.kelas_id} taNama={ta?.nama} bisaKelola={kelola} />
    </>
  );
}
