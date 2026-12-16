import type { Metadata } from "next";
import { JudulHalaman, Kartu, Kosong, Lencana, Tabel, sel } from "@/components/ui";
import { TombolKonfirmasi } from "@/components/form";
import { punya, wajibLogin } from "@/lib/auth";
import { ambilRekap } from "@/lib/absensi/rekap";
import { NAMA_CURIGA, NAMA_STATUS_ABSEN } from "@/lib/absensi/pengaturan";
import { supabaseServer } from "@/lib/supabase/server";
import { hapusAbsensi } from "../actions";
import { FormManual } from "./form-manual";

export const metadata: Metadata = { title: "Absensi Guru Hari Ini" };
const warna = (s: string) => (s === "hadir" ? "hijau" : s === "terlambat" || s === "izin" || s === "sakit" || s === "dinas" ? "emas" : s === "libur" ? "abu" : "merah") as "hijau" | "emas" | "merah" | "abu";
const jam = (iso: string | null) => (iso ? new Date(iso).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" }) : "–");

export default async function HariIni() {
  const p = await wajibLogin();
  const bisaAtur = punya(p, "absensi_guru.atur");
  if (!bisaAtur && !punya(p, "absensi_guru.rekap")) return <Kosong>Anda tidak punya izin melihat halaman ini.</Kosong>;
  const db = await supabaseServer();
  const r = await ambilRekap(db, undefined);
  const baris = new Map(r.baris.filter((a) => a.tanggal === r.hariIni).map((a) => [a.profil_id, a]));
  const daftar = r.ringkas.map((g) => ({ ...g, st: g.harian[r.hariIni] ?? "libur", a: baris.get(g.id) }));
  const jumlah = (s: string) => daftar.filter((d) => d.st === s).length;
  return (
    <>
      <JudulHalaman judul="Absensi hari ini" sub={`${r.hariIni} · ${jumlah("hadir") + jumlah("terlambat")} sudah absen, ${jumlah("belum")} belum, ${jumlah("izin") + jumlah("sakit") + jumlah("dinas")} izin/sakit/dinas.`} />
      <div className="grid items-start gap-6 xl:grid-cols-[1fr_340px]">
        <Kartu>
          <Tabel kepala={["Nama", "Status", "Masuk", "Pulang", "Jarak", "Penanda", ""]}>
            {daftar.map((d) => (
              <tr key={d.id}>
                <td className={sel}>{d.nama}</td>
                <td className={sel}><Lencana warna={warna(d.st)}>{NAMA_STATUS_ABSEN[d.st]}</Lencana></td>
                <td className={sel}>{jam(d.a?.masuk_pada ?? null)}{d.a?.masuk_selfie_id ? <a href={`/dashboard/absensi-guru/selfie/${d.a.masuk_selfie_id}`} target="_blank" rel="noopener" className="ml-2 text-xs font-semibold text-brand-700 underline">selfie</a> : null}</td>
                <td className={sel}>{jam(d.a?.pulang_pada ?? null)}{d.a?.pulang_selfie_id ? <a href={`/dashboard/absensi-guru/selfie/${d.a.pulang_selfie_id}`} target="_blank" rel="noopener" className="ml-2 text-xs font-semibold text-brand-700 underline">selfie</a> : null}</td>
                <td className={sel}>{d.a?.masuk_jarak_m != null ? `${d.a.masuk_jarak_m} m` : "–"}</td>
                <td className={`${sel} text-xs text-muted`}>{d.a?.curiga?.map((c) => NAMA_CURIGA[c] ?? c).join(", ") || "–"}</td>
                <td className={sel}>{bisaAtur && d.a ? <TombolKonfirmasi aksi={hapusAbsensi.bind(null, d.a.id)} pesan="Hapus catatan absensi ini beserta selfie-nya?" label="Hapus" /> : null}</td>
              </tr>
            ))}
          </Tabel>
        </Kartu>
        {bisaAtur ? (
          <Kartu judul="Catat manual (mode darurat)">
            <FormManual hariIni={r.hariIni} guru={r.peserta.map((g) => ({ id: g.id, nama: g.nama_lengkap }))} />
          </Kartu>
        ) : null}
      </div>
    </>
  );
}
