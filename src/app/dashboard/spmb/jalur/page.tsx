import type { Metadata } from "next";
import { JudulHalaman, Kartu, Kosong, Lencana } from "@/components/ui";
import { wajibIzin } from "@/lib/auth";
import { supabaseServer } from "@/lib/supabase/server";
import { FormJalur, FormSyarat, HapusSyarat } from "../form-jalur";

export const metadata: Metadata = { title: "Jalur & Berkas SPMB" };

export default async function JalurSpmb() {
  await wajibIzin("spmb.kelola");
  const db = await supabaseServer();
  const [{ data: jalur }, { data: syarat }] = await Promise.all([
    db.from("spmb_jalur").select("*").order("urutan").order("nama"),
    db.from("spmb_syarat_berkas").select("id, jalur_id, label, wajib").order("urutan").order("label"),
  ]);
  const nama = new Map((jalur ?? []).map((j) => [j.id, j.nama]));
  return (
    <>
      <JudulHalaman judul="Jalur & Berkas" sub="Atur jalur pendaftaran, kuota, cara meranking, dan berkas yang harus diunggah." />
      <div className="space-y-6">
        {(jalur ?? []).map((j) => <Kartu key={j.id} judul={`${j.nama}${j.aktif ? "" : " (nonaktif)"}`}><FormJalur j={j} /></Kartu>)}
        <Kartu judul="Tambah jalur"><FormJalur /></Kartu>
        <Kartu judul="Syarat berkas yang harus diunggah">
          {(syarat ?? []).length === 0 ? <Kosong>Belum ada syarat berkas. Tambahkan di bawah.</Kosong> : (
            <ul className="mb-5 divide-y divide-line rounded-xl border border-line">
              {(syarat ?? []).map((s) => (
                <li key={s.id} className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm">
                  <span><b>{s.label}</b> <Lencana warna={s.wajib ? "hijau" : "abu"}>{s.wajib ? "Wajib" : "Opsional"}</Lencana> <span className="text-muted">· {s.jalur_id ? nama.get(s.jalur_id) : "semua jalur"}</span></span>
                  <HapusSyarat id={s.id} label={s.label} />
                </li>
              ))}
            </ul>
          )}
          <FormSyarat jalur={(jalur ?? []).map((j) => ({ id: j.id, nama: j.nama }))} />
        </Kartu>
      </div>
    </>
  );
}
