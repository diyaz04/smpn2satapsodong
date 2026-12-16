import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { JudulHalaman, Kartu, Lencana } from "@/components/ui";
import { wajibIzin } from "@/lib/auth";
import { supabaseServer } from "@/lib/supabase/server";
import { tglWaktu } from "@/lib/teks";
import { NAMA_STATUS_SPMB } from "@/lib/spmb/inti";
import { FormBiodata, type DataPendaftar } from "../form-biodata";
import { DaftarBerkas, PanelKeputusan } from "../panel";

export const metadata: Metadata = { title: "Detail Pendaftar SPMB" };

export default async function DetailPendaftar({ params, searchParams }: PageProps<"/dashboard/spmb/[id]">) {
  await wajibIzin("spmb.kelola");
  const { id } = await params;
  const sp = await searchParams;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const db = await supabaseServer();
  const [{ data: p }, { data: berkas }, { data: jalur }, { data: field }] = await Promise.all([
    db.from("spmb_pendaftar").select("*").eq("id", id).maybeSingle(),
    db.from("spmb_berkas").select("id, label, status, catatan").eq("pendaftar_id", id).order("dibuat_pada"),
    db.from("spmb_jalur").select("id, nama").order("urutan"),
    db.from("spmb_field").select("kunci, label, tipe, wajib, pilihan").eq("aktif", true).order("urutan"),
  ]);
  if (!p) notFound();
  const namaJalur = (jalur ?? []).find((j) => j.id === p.jalur_id)?.nama ?? "—";

  return (
    <>
      <JudulHalaman
        judul={p.nama}
        sub={`${p.nomor} · Jalur ${namaJalur} · mendaftar ${tglWaktu(p.dibuat_pada)}`}
        aksi={<Lencana warna={p.status === "diterima" ? "hijau" : p.status === "tidak_diterima" ? "merah" : "abu"}>{NAMA_STATUS_SPMB[p.status]}</Lencana>}
      />
      {sp.baru ? <p className="mb-4 rounded-xl bg-brand-50 px-4 py-3 text-sm font-medium text-brand-800">Pendaftar ditambahkan dengan nomor {p.nomor}. Unggah berkas di panel sebelah bila perlu.</p> : null}
      {p.siswa_id ? (
        <p className="mb-4 rounded-xl bg-brand-50 px-4 py-3 text-sm">Sudah masuk Data Siswa. <Link href={`/dashboard/siswa/${p.siswa_id}`} className="font-bold text-brand-800 underline">Buka data siswa →</Link></p>
      ) : null}
      <div className="grid items-start gap-6 xl:grid-cols-[1fr_400px]">
        <div className="space-y-5">
          <Kartu judul="Berkas">
            <DaftarBerkas pendaftarId={id} berkas={berkas ?? []} />
          </Kartu>
          <Kartu judul="Biodata (bisa dikoreksi)">
            <FormBiodata jalur={jalur ?? []} field={(field ?? []).map((f) => ({ ...f, pilihan: (f.pilihan as string[]) ?? [] })) as never} pendaftar={p as unknown as DataPendaftar} />
          </Kartu>
        </div>
        <div className="xl:sticky xl:top-24">
          <Kartu judul="Verifikasi & keputusan">
            <PanelKeputusan id={id} p={p} />
          </Kartu>
        </div>
      </div>
    </>
  );
}
