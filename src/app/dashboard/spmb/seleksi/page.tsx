import type { Metadata } from "next";
import Link from "next/link";
import { FormAksi, kelasInput, TombolKirim } from "@/components/form";
import { JudulHalaman, Kartu, Kosong, Lencana, sel } from "@/components/ui";
import { wajibIzin } from "@/lib/auth";
import { supabaseServer } from "@/lib/supabase/server";
import { tglWaktu } from "@/lib/teks";
import { NAMA_METODE, NAMA_STATUS_BERKAS, NAMA_STATUS_SPMB } from "@/lib/spmb/inti";
import { bacaPengaturan, sudahDiumumkan } from "@/lib/spmb/pengaturan";
import { urutkanPeringkat } from "@/lib/spmb/peringkat";
import { simpanPenilaian } from "../actions";
import { TetapkanOtomatis } from "../panel";

export const metadata: Metadata = { title: "Seleksi & Pengumuman SPMB" };
const WARNA = { terdaftar: "abu", diterima: "hijau", cadangan: "emas", tidak_diterima: "merah", mundur: "abu" } as const;

export default async function Seleksi() {
  await wajibIzin("spmb.kelola");
  const db = await supabaseServer();
  const [{ data: jalur }, { data: semua }, { data: ps }] = await Promise.all([
    db.from("spmb_jalur").select("id, nama, kuota, metode, aktif").order("urutan"),
    db.from("spmb_pendaftar").select("id, nomor, nama, jalur_id, status, status_berkas, skor, jarak_km, dibuat_pada").neq("status", "mundur").limit(5000),
    db.from("pengaturan").select("nilai").eq("kunci", "spmb.pengaturan").maybeSingle(),
  ]);
  const set = bacaPengaturan(ps?.nilai);
  const umum = sudahDiumumkan(set, new Date());

  return (
    <>
      <JudulHalaman judul="Seleksi & Pengumuman" sub="Isi skor/jarak, tetapkan hasil otomatis per jalur, lalu atur waktu pengumuman di tab Pengaturan." />
      <p className={`mb-5 rounded-xl px-4 py-3 text-sm ${umum ? "bg-brand-50 text-brand-800" : "bg-gold/15"}`}>
        {set.pengumuman
          ? umum ? `Hasil sudah diumumkan sejak ${tglWaktu(set.pengumuman)}. Pendaftar dapat melihat keputusannya di Cek Status.` : `Hasil akan terlihat oleh pendaftar pada ${tglWaktu(set.pengumuman)}. Sebelum itu mereka hanya melihat status “Terdaftar”.`
          : "Waktu pengumuman belum diatur: keputusan langsung terlihat oleh pendaftar begitu ditetapkan. Atur di tab Pengaturan bila ingin diumumkan serentak."}
      </p>
      {(jalur ?? []).length === 0 ? <Kosong>Belum ada jalur. Buat di tab “Jalur & Berkas”.</Kosong> : null}
      <div className="space-y-6">
        {(jalur ?? []).map((j) => {
          const milik = (semua ?? []).filter((p) => p.jalur_id === j.id);
          const urut = urutkanPeringkat(milik as never[], j.metode) as typeof milik;
          const diterima = milik.filter((p) => p.status === "diterima").length;
          const lengkap = milik.filter((p) => p.status_berkas === "lengkap").length;
          return (
            <Kartu key={j.id} judul={`${j.nama} — ${diterima} diterima${j.kuota ? ` dari kuota ${j.kuota}` : " (tanpa batas kuota)"}`}>
              <p className="mb-4 text-sm text-muted">{milik.length} pendaftar · {lengkap} berkas lengkap · ranking: {NAMA_METODE[j.metode]}</p>
              <div className="mb-4 rounded-xl bg-paper p-4"><TetapkanOtomatis jalurId={j.id} nama={j.nama} /></div>
              {urut.length === 0 ? <Kosong>Belum ada pendaftar di jalur ini.</Kosong> : (
                <FormAksi aksi={simpanPenilaian.bind(null, j.id)}>
                  <div className="-mx-5 overflow-x-auto">
                    <table className="w-full min-w-[640px] text-left text-sm">
                      <thead><tr className="border-y border-line bg-paper text-xs uppercase tracking-wide text-muted"><th className="px-5 py-2.5">#</th><th className="px-3 py-2.5">Pendaftar</th><th className="px-3 py-2.5">Berkas</th><th className="px-3 py-2.5">Skor</th><th className="px-3 py-2.5">Jarak (km)</th><th className="px-3 py-2.5">Keputusan</th></tr></thead>
                      <tbody className="divide-y divide-line">
                        {urut.map((p, i) => (
                          <tr key={p.id}>
                            <td className={`${sel} text-muted`}>{i + 1}</td>
                            <td className="px-3 py-2"><Link href={`/dashboard/spmb/${p.id}`} className="font-semibold text-brand-800 hover:underline">{p.nama}</Link><span className="block font-mono text-xs text-muted">{p.nomor}</span></td>
                            <td className="px-3 py-2 text-xs">{NAMA_STATUS_BERKAS[p.status_berkas]}</td>
                            <td className="px-3 py-2"><input name={`skor_${p.id}`} defaultValue={p.skor ?? ""} inputMode="decimal" className={`${kelasInput} w-24 py-1.5`} /></td>
                            <td className="px-3 py-2"><input name={`jarak_${p.id}`} defaultValue={p.jarak_km ?? ""} inputMode="decimal" className={`${kelasInput} w-24 py-1.5`} /></td>
                            <td className="px-3 py-2"><Lencana warna={WARNA[p.status as keyof typeof WARNA]}>{NAMA_STATUS_SPMB[p.status]}</Lencana></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <TombolKirim>Simpan skor & jarak</TombolKirim>
                </FormAksi>
              )}
            </Kartu>
          );
        })}
      </div>
    </>
  );
}
