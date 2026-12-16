import type { Metadata } from "next";
import Link from "next/link";
import { JudulHalaman, Kartu, Kosong, Lencana, Tabel, sel } from "@/components/ui";
import { wajibLogin } from "@/lib/auth";
import { supabaseServer } from "@/lib/supabase/server";
import { NAMA_STATUS_SISWA } from "@/lib/absensi-siswa/pengaturan";
import { ambilRekapKelas, kelasAktifSemua, kelasBoleh } from "@/lib/absensi-siswa/rekap";
import { tglPanjang } from "@/lib/teks";
import { PilihKelas } from "./pilih-kelas";
import { AksiBaris } from "./aksi-baris";

export const metadata: Metadata = { title: "Absensi Kelas" };
const warna = (s: string) => (s === "hadir" ? "hijau" : s === "terlambat" || s === "izin" || s === "sakit" ? "emas" : s === "alpa" ? "merah" : "abu") as "hijau" | "emas" | "merah" | "abu";
const jam = (iso?: string | null) => (iso ? new Date(iso).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" }) : "–");
const jamInput = (iso?: string | null) => (iso ? new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" }) : "");

export default async function KelasSaya({ searchParams }: PageProps<"/dashboard/absensi-siswa">) {
  const p = await wajibLogin();
  const sp = await searchParams;
  const db = await supabaseServer();
  const kelasSemua = kelasBoleh(await kelasAktifSemua(db), p);
  if (!kelasSemua.length) return <Kosong>Belum ada kelas yang bisa Anda kelola. Wali kelas diatur di Data Master → Kelas.</Kosong>;
  const kelas = kelasSemua.find((k) => k.id === sp.kelas) ?? kelasSemua.find((k) => k.wali_kelas_id === p.id) ?? kelasSemua[0];
  const tglMasuk = typeof sp.tgl === "string" && /^\d{4}-\d{2}-\d{2}$/.test(sp.tgl) ? sp.tgl : undefined;
  const r = await ambilRekapKelas(db, kelas.id, tglMasuk?.slice(0, 7));
  const tgl = tglMasuk ?? r.hariIni;
  const ada = (id: string) => r.peta.get(`${id}|${tgl}`);
  const hitung = (s: string) => r.ringkas.filter((x) => x.harian[tgl] === s).length;
  return (
    <>
      <JudulHalaman judul={`Absensi ${kelas.nama}`} sub={`${tglPanjang(tgl)} · hadir ${hitung("hadir") + hitung("terlambat")}, izin/sakit ${hitung("izin") + hitung("sakit")}, alpa ${hitung("alpa")}, belum ${hitung("belum")}`} />
      {!r.set.aktif ? <Kosong>Absensi siswa belum diaktifkan. Admin mengaturnya di tab Pengaturan.</Kosong> : null}
      <PilihKelas daftar={kelasSemua} dipilih={kelas.id} dasar={`?tgl=${tgl}`} />
      <form className="mb-4 flex items-center gap-2 text-sm">
        <input type="hidden" name="kelas" value={kelas.id} />
        <label className="font-semibold" htmlFor="tgl">Tanggal</label>
        <input id="tgl" type="date" name="tgl" defaultValue={tgl} max={r.hariIni} className="rounded-lg border border-line px-2 py-1.5" />
        <button className="rounded-lg bg-paper px-3 py-1.5 font-semibold hover:bg-line">Tampilkan</button>
        {tgl !== r.hariIni ? <Link href={`?kelas=${kelas.id}`} className="font-semibold text-brand-700 underline">Hari ini</Link> : null}
      </form>
      <Kartu>
        {r.ringkas.length ? (
          <Tabel kepala={["Nama", "Status", "Masuk", "Pulang", "Ubah"]}>
            {r.ringkas.map((s) => {
              const b = ada(s.id);
              const st = s.harian[tgl];
              return (
                <tr key={s.id}>
                  <td className={sel}>{s.nama}</td>
                  <td className={sel}><Lencana warna={warna(st)}>{NAMA_STATUS_SISWA[st]}</Lencana>{b?.sumber && b.sumber !== "scan" ? <span className="ml-1.5 text-xs text-muted">({b.sumber})</span> : null}</td>
                  <td className={sel}>{jam(b?.masuk_pada)}</td>
                  <td className={sel}>{jam(b?.pulang_pada)}</td>
                  <td className={sel}><AksiBaris siswaId={s.id} tanggal={tgl} status={st === "belum" || st === "libur" ? "alpa" : st} pulang={jamInput(b?.pulang_pada)} bisaPulang={Boolean(b && (b.status === "hadir" || b.status === "terlambat"))} /></td>
                </tr>
              );
            })}
          </Tabel>
        ) : <Kosong>Belum ada siswa aktif di kelas ini. Atur di Data Siswa → Pembagian Kelas.</Kosong>}
      </Kartu>
    </>
  );
}
