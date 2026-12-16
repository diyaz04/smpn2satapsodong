import type { Metadata } from "next";
import Link from "next/link";
import { FormAksi, kelasInput, TombolKirim } from "@/components/form";
import { Kartu, Kosong } from "@/components/ui";
import { wajibIzin } from "@/lib/auth";
import { supabaseServer } from "@/lib/supabase/server";
import { naikKelas } from "../actions";

export const metadata: Metadata = { title: "Naik Kelas & Kelulusan" };

/** "7A" → "A"; dipakai menebak kelas tujuan (7A → 8A). */
const akhiran = (nama: string) => nama.toUpperCase().replace(/^\s*(VIII|VII|IX|[789])\s*[-\s]*/, "");

export default async function NaikKelas({ searchParams }: PageProps<"/dashboard/siswa/naik">) {
  await wajibIzin("siswa.kelola");
  const sp = await searchParams;
  const db = await supabaseServer();
  const { data: daftarTA } = await db.from("tahun_ajaran").select("id, nama, aktif, mulai").order("mulai", { ascending: false });
  if ((daftarTA?.length ?? 0) < 2) {
    return <Kosong>Untuk naik kelas, buat dulu tahun ajaran berikutnya (beserta kelas-kelasnya) di <Link href="/dashboard/master/tahun-ajaran" className="font-semibold text-brand-700 underline">Data Master</Link>.</Kosong>;
  }
  const asal = daftarTA!.find((t) => t.id === sp.asal) ?? daftarTA!.find((t) => t.aktif) ?? daftarTA![0];
  const urut = [...daftarTA!].sort((a, b) => a.mulai.localeCompare(b.mulai));
  const berikut = urut[urut.findIndex((t) => t.id === asal.id) + 1];
  const tujuan = daftarTA!.find((t) => t.id === sp.tujuan && t.id !== asal.id) ?? berikut ?? daftarTA!.find((t) => t.id !== asal.id)!;

  const [{ data: kelasAsal }, { data: kelasTujuan }, { data: anggota }] = await Promise.all([
    db.from("kelas").select("id, tingkat, nama").eq("tahun_ajaran_id", asal.id).order("tingkat").order("nama"),
    db.from("kelas").select("id, tingkat, nama").eq("tahun_ajaran_id", tujuan.id).order("tingkat").order("nama"),
    db.from("anggota_kelas").select("siswa_id, kelas_id, siswa!inner(status)").eq("tahun_ajaran_id", asal.id).eq("siswa.status", "aktif").limit(5000),
  ]);
  const jumlah = new Map<string, number>();
  for (const a of anggota ?? []) jumlah.set(a.kelas_id, (jumlah.get(a.kelas_id) ?? 0) + 1);

  const tebak = (k: { tingkat: number; nama: string }) => {
    if (k.tingkat === 9) return "lulus";
    const cocok = (kelasTujuan ?? []).find((t) => t.tingkat === k.tingkat + 1 && akhiran(t.nama) === akhiran(k.nama));
    return cocok?.id ?? "lewati";
  };

  return (
    <div className="space-y-6">
      <Kartu judul="Pilih tahun ajaran">
        <form className="flex flex-wrap items-end gap-3">
          <label><span className="mb-1.5 block text-sm font-semibold">Dari</span>
            <select name="asal" defaultValue={asal.id} className={kelasInput}>{daftarTA!.map((t) => <option key={t.id} value={t.id}>{t.nama}</option>)}</select></label>
          <label><span className="mb-1.5 block text-sm font-semibold">Ke</span>
            <select name="tujuan" defaultValue={tujuan.id} className={kelasInput}>{daftarTA!.map((t) => <option key={t.id} value={t.id}>{t.nama}</option>)}</select></label>
          <button className="rounded-xl border border-line bg-white px-4 py-2.5 text-sm font-bold hover:bg-paper">Tampilkan</button>
        </form>
      </Kartu>

      <Kartu judul={`Tentukan tujuan tiap kelas: ${asal.nama} → ${tujuan.nama}`}>
        {!kelasAsal?.length ? <Kosong>Tahun ajaran {asal.nama} belum punya kelas.</Kosong> : (
          <FormAksi aksi={naikKelas.bind(null, asal.id, tujuan.id)}>
            <div className="divide-y divide-line">
              {kelasAsal.map((k) => (
                <div key={k.id} className="flex flex-wrap items-center gap-3 py-3">
                  <span className="grid size-10 place-items-center rounded-xl bg-brand-50 text-sm font-extrabold text-brand-800">{k.nama}</span>
                  <span className="min-w-28 text-sm text-muted">{jumlah.get(k.id) ?? 0} siswa aktif</span>
                  <span aria-hidden className="text-muted">→</span>
                  <select name={`map_${k.id}`} defaultValue={tebak(k)} className={`${kelasInput} max-w-64`}>
                    <option value="lewati">Lewati (jangan diproses)</option>
                    {k.tingkat === 9 ? <option value="lulus">Lulus</option> : null}
                    {(kelasTujuan ?? []).map((t) => <option key={t.id} value={t.id}>Kelas {t.nama}{t.tingkat === k.tingkat ? " (tidak naik)" : ""}</option>)}
                  </select>
                </div>
              ))}
            </div>
            <p className="text-sm text-muted">Hanya siswa berstatus <b>aktif</b> yang diproses. Siswa yang tidak naik kelas: pindahkan manual ke kelas tingkat sama di tab Pembagian Kelas setelah ini. Aman diulang: siswa yang sudah dipindahkan tidak digandakan.</p>
            <TombolKirim>Proses naik kelas</TombolKirim>
          </FormAksi>
        )}
      </Kartu>
    </div>
  );
}
