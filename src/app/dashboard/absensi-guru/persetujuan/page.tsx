import type { Metadata } from "next";
import { JudulHalaman, Kartu, Kosong, Lencana } from "@/components/ui";
import { wajibIzin } from "@/lib/auth";
import { supabaseServer } from "@/lib/supabase/server";
import { tglPendek } from "@/lib/teks";
import { TombolProses } from "./tombol-proses";

export const metadata: Metadata = { title: "Persetujuan Izin Guru" };
const NAMA = { izin: "Izin", sakit: "Sakit", dinas: "Dinas luar" } as const;

export default async function Persetujuan() {
  await wajibIzin("absensi_guru.setujui");
  const db = await supabaseServer();
  const { data } = await db.from("izin_guru").select("id, jenis, mulai, selesai, alasan, status, catatan_pemroses, berkas_id, profil:profil_id(nama_lengkap)").order("status", { ascending: false }).order("mulai", { ascending: false }).limit(60);
  const menunggu = (data ?? []).filter((r) => r.status === "menunggu");
  const selesai = (data ?? []).filter((r) => r.status !== "menunggu");
  const nama = (r: (typeof menunggu)[number]) => (r.profil as unknown as { nama_lengkap: string } | null)?.nama_lengkap ?? "—";
  return (
    <>
      <JudulHalaman judul="Persetujuan izin, sakit & dinas" sub={`${menunggu.length} menunggu keputusan.`} />
      <div className="space-y-6">
        <Kartu judul="Menunggu">
          {menunggu.length ? (
            <ul className="divide-y divide-line">
              {menunggu.map((r) => (
                <li key={r.id} className="flex flex-wrap items-start justify-between gap-3 py-3 first:pt-0 last:pb-0">
                  <div className="min-w-0 text-sm">
                    <p className="font-semibold">{nama(r)} · {NAMA[r.jenis as keyof typeof NAMA]}</p>
                    <p className="text-muted">{tglPendek(r.mulai)}{r.selesai !== r.mulai ? ` – ${tglPendek(r.selesai)}` : ""}</p>
                    <p className="mt-1">{r.alasan}</p>
                    {r.berkas_id ? <a href={`/dashboard/absensi-guru/izin/lampiran/${r.id}`} target="_blank" rel="noopener" className="text-xs font-semibold text-brand-700 underline">Lihat lampiran</a> : null}
                  </div>
                  <TombolProses id={r.id} />
                </li>
              ))}
            </ul>
          ) : <Kosong>Tidak ada pengajuan yang menunggu.</Kosong>}
        </Kartu>
        <Kartu judul="Sudah diproses">
          {selesai.length ? (
            <ul className="divide-y divide-line text-sm">
              {selesai.map((r) => (
                <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                  <span><b>{nama(r)}</b> · {NAMA[r.jenis as keyof typeof NAMA]} · {tglPendek(r.mulai)}{r.selesai !== r.mulai ? ` – ${tglPendek(r.selesai)}` : ""}</span>
                  <Lencana warna={r.status === "disetujui" ? "hijau" : "merah"}>{r.status === "disetujui" ? "Disetujui" : "Ditolak"}</Lencana>
                </li>
              ))}
            </ul>
          ) : <Kosong>Belum ada.</Kosong>}
        </Kartu>
      </div>
    </>
  );
}
