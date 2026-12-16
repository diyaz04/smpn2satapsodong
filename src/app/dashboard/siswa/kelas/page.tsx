import type { Metadata } from "next";
import Link from "next/link";
import { FormAksi, TombolKirim, TombolKonfirmasi } from "@/components/form";
import { Kartu, Kosong, Lencana } from "@/components/ui";
import { wajibIzin } from "@/lib/auth";
import { supabaseServer } from "@/lib/supabase/server";
import { aktifkanSiswaBaru, bagiOtomatis, tetapkanKelas } from "../actions";
import { PindahSiswa } from "../komponen";

export const metadata: Metadata = { title: "Pembagian Kelas" };

export default async function PembagianKelas({ searchParams }: PageProps<"/dashboard/siswa/kelas">) {
  await wajibIzin("siswa.kelola");
  const sp = await searchParams;
  const db = await supabaseServer();
  const { data: daftarTA } = await db.from("tahun_ajaran").select("id, nama, aktif").order("mulai", { ascending: false });
  const ta = daftarTA?.find((t) => t.id === sp.ta) ?? daftarTA?.find((t) => t.aktif) ?? daftarTA?.[0];
  if (!ta) return <Kosong>Buat tahun ajaran dulu di Data Master.</Kosong>;

  const [{ data: kelas }, { data: anggota }, { data: siswa }, { data: guru }] = await Promise.all([
    db.from("kelas").select("id, tingkat, nama, wali_kelas_id").eq("tahun_ajaran_id", ta.id).order("tingkat").order("nama"),
    db.from("anggota_kelas").select("siswa_id, kelas_id").eq("tahun_ajaran_id", ta.id).limit(5000),
    db.from("siswa").select("id, nama, jenis_kelamin, nisn, status").in("status", ["aktif", "baru"]).order("nama").limit(3000),
    db.from("profil").select("id, nama_lengkap"),
  ]);
  if (!kelas?.length) {
    return <Kosong>Belum ada kelas di tahun ajaran {ta.nama}. Buat dulu di <Link href="/dashboard/master/kelas" className="font-semibold text-brand-700 underline">Data Master → Kelas</Link>.</Kosong>;
  }
  const wali = new Map((guru ?? []).map((g) => [g.id, g.nama_lengkap]));
  const kelasDari = new Map((anggota ?? []).map((a) => [a.siswa_id, a.kelas_id]));
  const belum = (siswa ?? []).filter((s) => !kelasDari.has(s.id));
  const isi = (id: string) => (siswa ?? []).filter((s) => kelasDari.get(s.id) === id);
  const bentuk = (s: NonNullable<typeof siswa>[number]) => ({ id: s.id, nama: s.nama, jk: s.jenis_kelamin, nisn: s.nisn });
  const opsiKelas = kelas.map((k) => ({ id: k.id, nama: k.nama }));
  const baruAda = (siswa ?? []).some((s) => s.status === "baru" && kelasDari.has(s.id));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm font-semibold text-muted">Tahun ajaran:</span>
        {daftarTA?.map((t) => (
          <Link key={t.id} href={`?ta=${t.id}`} className={`rounded-lg px-3 py-1.5 text-sm font-semibold ${t.id === ta.id ? "bg-brand-800 text-white" : "bg-white text-muted hover:bg-line"}`}>
            {t.nama} {t.aktif ? "•" : ""}
          </Link>
        ))}
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {kelas.map((k) => {
          const a = isi(k.id);
          const l = a.filter((s) => s.jenis_kelamin === "L").length;
          return (
            <div key={k.id} className="rounded-2xl border border-line bg-white p-4 shadow-sm">
              <div className="flex items-center justify-between">
                <b className="text-lg">Kelas {k.nama}</b>
                <Lencana>{a.length} siswa</Lencana>
              </div>
              <p className="mt-1 text-xs text-muted">L {l} · P {a.length - l}</p>
              <p className="mt-1 truncate text-xs text-muted">Wali: {k.wali_kelas_id ? wali.get(k.wali_kelas_id) ?? "?" : "belum ada"}</p>
            </div>
          );
        })}
        <div className={`rounded-2xl border p-4 shadow-sm ${belum.length ? "border-gold bg-gold/10" : "border-line bg-white"}`}>
          <b className="text-lg">Belum dibagi</b>
          <p className="mt-1 text-2xl font-extrabold">{belum.length}</p>
        </div>
      </div>

      <div className="grid items-start gap-6 xl:grid-cols-2">
        <Kartu judul={`Siswa belum punya kelas (${belum.length})`}>
          {belum.length ? <PindahSiswa aksi={tetapkanKelas.bind(null, ta.id)} siswa={belum.map(bentuk)} kelas={opsiKelas} /> : <Kosong>Semua siswa sudah punya kelas. 🎉</Kosong>}
        </Kartu>

        <div className="space-y-6">
          <Kartu judul="Bagi otomatis">
            <p className="mb-3 text-sm text-muted">Siswa yang belum punya kelas dibagi merata ke kelas yang Anda centang, dengan jumlah laki-laki dan perempuan seimbang.</p>
            <FormAksi aksi={bagiOtomatis.bind(null, ta.id)}>
              <div className="flex flex-wrap gap-2">
                {kelas.map((k) => (
                  <label key={k.id} className="flex items-center gap-2 rounded-lg border border-line px-3 py-1.5 text-sm">
                    <input type="checkbox" name="kelas" value={k.id} className="size-4 accent-brand-700" /> {k.nama}
                  </label>
                ))}
              </div>
              <div className="flex flex-wrap gap-4 text-sm">
                <label className="flex items-center gap-2"><input type="radio" name="asal" value="semua" defaultChecked /> Semua siswa tanpa kelas</label>
                <label className="flex items-center gap-2"><input type="radio" name="asal" value="baru" /> Hanya siswa baru</label>
              </div>
              <TombolKirim>Bagi otomatis</TombolKirim>
            </FormAksi>
          </Kartu>
          <Kartu judul="Aktifkan siswa baru">
            <p className="mb-3 text-sm text-muted">Siswa berstatus “baru” (hasil SPMB) yang sudah punya kelas diubah menjadi aktif.{!baruAda ? " Saat ini tidak ada yang perlu diaktifkan." : ""}</p>
            <TombolKonfirmasi aksi={aktifkanSiswaBaru} label="Aktifkan siswa baru" bahaya={false} pesan="Aktifkan semua siswa baru yang sudah punya kelas?" />
          </Kartu>
        </div>
      </div>

      <div className="space-y-3">
        <h2 className="font-bold">Isi tiap kelas</h2>
        {kelas.map((k) => {
          const a = isi(k.id);
          return (
            <details key={k.id} className="rounded-2xl border border-line bg-white p-4 shadow-sm">
              <summary className="cursor-pointer font-bold">Kelas {k.nama} <span className="ml-2 text-sm font-normal text-muted">{a.length} siswa</span></summary>
              <div className="mt-4">
                {a.length ? <PindahSiswa aksi={tetapkanKelas.bind(null, ta.id)} siswa={a.map(bentuk)} kelas={opsiKelas.filter((o) => o.id !== k.id)} bolehKosong /> : <Kosong>Kelas ini masih kosong.</Kosong>}
              </div>
            </details>
          );
        })}
      </div>
    </div>
  );
}
