"use client";

import { useState, useTransition } from "react";
import { FormAksi, kelasInput, TombolKirim } from "@/components/form";
import { Lencana } from "@/components/ui";
import { kunciSemester, simpanKkm } from "../actions";

export function FormKkm({ kkm }: { kkm: number }) {
  return (
    <FormAksi aksi={simpanKkm} className="flex flex-wrap items-end gap-3">
      <label className="text-sm"><span className="mb-1 block font-semibold">Nilai KKM (0–100)</span>
        <input name="kkm" defaultValue={kkm} inputMode="decimal" className={`${kelasInput} w-28`} />
      </label>
      <TombolKirim>Simpan KKM</TombolKirim>
    </FormAksi>
  );
}

export function TombolKunci({ semesterId, nama, terkunci }: { semesterId: string; nama: string; terkunci: boolean }) {
  const [pesan, setPesan] = useState<string | null>(null);
  const [jalan, mulai] = useTransition();
  return (
    <div className="space-y-3 text-sm">
      <p>Semester <b>{nama}</b>: {terkunci ? <Lencana warna="merah">Terkunci</Lencana> : <Lencana warna="hijau">Terbuka</Lencana>}</p>
      <p className="text-muted">{terkunci ? "Guru tidak bisa mengubah nilai. Buka kembali bila ada koreksi." : "Setelah dikunci, semua input dan impor nilai semester ini ditolak, termasuk oleh admin, sampai dibuka lagi."}</p>
      <button type="button" disabled={jalan} onClick={() => {
        if (!terkunci && !window.confirm(`Kunci nilai semester ${nama}? Guru tidak bisa mengubah nilai lagi sampai dibuka.`)) return;
        mulai(async () => { const h = await kunciSemester(semesterId, !terkunci); setPesan(h?.pesan ?? null); });
      }} className={`rounded-xl px-4 py-2.5 font-bold disabled:opacity-60 ${terkunci ? "border border-line bg-white hover:bg-paper" : "bg-alert text-white"}`}>{terkunci ? "Buka kunci" : "Kunci nilai semester"}</button>
      {pesan ? <p className="text-muted">{pesan}</p> : null}
    </div>
  );
}
