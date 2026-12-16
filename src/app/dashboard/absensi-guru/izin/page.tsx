import type { Metadata } from "next";
import { JudulHalaman, Kartu, Kosong, Lencana, Tabel, sel } from "@/components/ui";
import { TombolKonfirmasi } from "@/components/form";
import { wajibIzin } from "@/lib/auth";
import { supabaseServer } from "@/lib/supabase/server";
import { waktuWib } from "@/lib/absensi/hitung";
import { tglPendek } from "@/lib/teks";
import { batalkanIzin } from "../actions";
import { FormIzin } from "./form-izin";

export const metadata: Metadata = { title: "Izin & Sakit Guru" };

const NAMA = { izin: "Izin", sakit: "Sakit", dinas: "Dinas luar" } as const;

export default async function HalamanIzin() {
  const p = await wajibIzin("absensi_guru.absen");
  const db = await supabaseServer();
  const { data } = await db.from("izin_guru").select("id, jenis, mulai, selesai, alasan, status, catatan_pemroses, berkas_id").eq("profil_id", p.id).order("mulai", { ascending: false }).limit(30);
  return (
    <>
      <JudulHalaman judul="Izin, Sakit & Dinas" sub="Ajukan sebelum atau pada hari berhalangan. Setelah disetujui, tercatat otomatis di rekap (bukan alpa)." />
      <div className="grid items-start gap-6 lg:grid-cols-[380px_1fr]">
        <Kartu judul="Ajukan baru"><FormIzin hariIni={waktuWib(new Date()).tanggal} /></Kartu>
        <Kartu judul="Pengajuan Anda">
          {data?.length ? (
            <Tabel kepala={["Jenis", "Tanggal", "Alasan", "Status", ""]}>
              {data.map((r) => (
                <tr key={r.id}>
                  <td className={sel}>{NAMA[r.jenis as keyof typeof NAMA]}</td>
                  <td className={sel}>{tglPendek(r.mulai)}{r.selesai !== r.mulai ? ` – ${tglPendek(r.selesai)}` : ""}</td>
                  <td className={`${sel} max-w-[16rem]`}><span className="line-clamp-2">{r.alasan}</span>{r.catatan_pemroses ? <span className="block text-xs text-muted">Catatan: {r.catatan_pemroses}</span> : null}</td>
                  <td className={sel}><Lencana warna={r.status === "disetujui" ? "hijau" : r.status === "ditolak" ? "merah" : "emas"}>{r.status === "menunggu" ? "Menunggu" : r.status === "disetujui" ? "Disetujui" : "Ditolak"}</Lencana></td>
                  <td className={sel}>{r.status === "menunggu" ? <TombolKonfirmasi aksi={batalkanIzin.bind(null, r.id)} pesan="Batalkan pengajuan ini?" label="Batalkan" /> : null}</td>
                </tr>
              ))}
            </Tabel>
          ) : <Kosong>Belum ada pengajuan.</Kosong>}
        </Kartu>
      </div>
    </>
  );
}
