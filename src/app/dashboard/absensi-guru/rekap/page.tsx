import type { Metadata } from "next";
import Link from "next/link";
import { JudulHalaman, Kartu, Kosong, Tabel, sel } from "@/components/ui";
import { punya, wajibLogin } from "@/lib/auth";
import { ambilRekap } from "@/lib/absensi/rekap";
import { NAMA_CURIGA } from "@/lib/absensi/pengaturan";
import { supabaseServer } from "@/lib/supabase/server";
import { tglPendek } from "@/lib/teks";

export const metadata: Metadata = { title: "Rekap Absensi Guru" };
const jam = (iso: string | null) => (iso ? new Date(iso).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" }) : "–");
const NAMA_BULAN = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
const geser = (b: string, n: number) => { const [y, m] = b.split("-").map(Number); const d = new Date(Date.UTC(y, m - 1 + n, 1)); return d.toISOString().slice(0, 7); };

export default async function Rekap({ searchParams }: PageProps<"/dashboard/absensi-guru/rekap">) {
  const p = await wajibLogin();
  if (!punya(p, "absensi_guru.rekap", "absensi_guru.atur")) return <Kosong>Anda tidak punya izin melihat rekap.</Kosong>;
  const sp = await searchParams;
  const db = await supabaseServer();
  const r = await ambilRekap(db, typeof sp.bulan === "string" ? sp.bulan : undefined);
  const [y, m] = r.bulan.split("-").map(Number);
  const mencurigakan = r.baris.filter((a) => a.curiga.length && !(a.curiga.length === 1 && a.curiga[0] === "manual")).sort((a, b) => (a.tanggal < b.tanggal ? 1 : -1));
  const manual = r.baris.filter((a) => a.sumber === "manual");
  return (
    <>
      <JudulHalaman
        judul={`Rekap ${NAMA_BULAN[m - 1]} ${y}`}
        sub="Hari libur dan hari non-kerja tidak dihitung. Tanpa catatan pada hari kerja yang sudah lewat = alpa."
        aksi={<a href={`/dashboard/absensi-guru/rekap/ekspor?bulan=${r.bulan}`} className="rounded-xl border border-line bg-white px-4 py-2.5 text-sm font-bold hover:bg-paper">Unduh Excel</a>}
      />
      <div className="mb-4 flex items-center gap-2 text-sm font-semibold">
        <Link href={`?bulan=${geser(r.bulan, -1)}`} className="rounded-lg bg-paper px-3 py-1.5 hover:bg-line">← Bulan lalu</Link>
        <Link href={`?bulan=${geser(r.bulan, 1)}`} className="rounded-lg bg-paper px-3 py-1.5 hover:bg-line">Bulan depan →</Link>
      </div>
      <Kartu>
        {r.ringkas.length ? (
          <Tabel kepala={["Nama", "Hadir", "Terlambat", "Izin", "Sakit", "Dinas", "Alpa"]}>
            {r.ringkas.map((g) => (
              <tr key={g.id}>
                <td className={sel}>{g.nama}</td>
                <td className={sel}>{g.hitung.hadir}</td>
                <td className={sel}>{g.hitung.terlambat}</td>
                <td className={sel}>{g.hitung.izin}</td>
                <td className={sel}>{g.hitung.sakit}</td>
                <td className={sel}>{g.hitung.dinas}</td>
                <td className={`${sel} ${g.hitung.alpa ? "font-bold text-alert" : ""}`}>{g.hitung.alpa}</td>
              </tr>
            ))}
          </Tabel>
        ) : <Kosong>Belum ada akun guru.</Kosong>}
      </Kartu>
      <div className="mt-6">
        <Kartu judul={`Audit: absensi dengan penanda (${mencurigakan.length})`}>
          {mencurigakan.length ? (
            <Tabel kepala={["Tanggal", "Nama", "Masuk", "Jarak / akurasi", "Penanda", "Lokasi"]}>
              {mencurigakan.map((a) => (
                <tr key={a.id}>
                  <td className={sel}>{tglPendek(a.tanggal)}</td>
                  <td className={sel}>{r.nama.get(a.profil_id) ?? "—"}</td>
                  <td className={sel}>{jam(a.masuk_pada)}</td>
                  <td className={sel}>{a.masuk_jarak_m ?? "–"} m / ±{a.masuk_akurasi_m ?? "–"} m</td>
                  <td className={`${sel} text-xs`}>{a.curiga.filter((c) => c !== "manual").map((c) => NAMA_CURIGA[c] ?? c).join(", ")}</td>
                  <td className={sel}>{a.masuk_lat != null ? <a href={`https://www.openstreetmap.org/?mlat=${a.masuk_lat}&mlon=${a.masuk_lng}#map=18/${a.masuk_lat}/${a.masuk_lng}`} target="_blank" rel="noopener" className="text-xs font-semibold text-brand-700 underline">Peta</a> : "–"}</td>
                </tr>
              ))}
            </Tabel>
          ) : <Kosong>Tidak ada absensi bertanda pada bulan ini.</Kosong>}
        </Kartu>
      </div>
      {manual.length ? (
        <div className="mt-6">
          <Kartu judul={`Dicatat manual (${manual.length})`}>
            <ul className="divide-y divide-line text-sm">
              {manual.map((a) => <li key={a.id} className="py-2"><b>{r.nama.get(a.profil_id) ?? "—"}</b> · {tglPendek(a.tanggal)} · {a.status} · <span className="text-muted">{a.catatan}</span></li>)}
            </ul>
          </Kartu>
        </div>
      ) : null}
    </>
  );
}
