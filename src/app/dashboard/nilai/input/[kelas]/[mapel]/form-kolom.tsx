"use client";

import { useState, useTransition } from "react";
import { JENIS_NILAI, NAMA_JENIS } from "@/lib/nilai/hitung";
import { kelasInput } from "@/components/form";
import { tambahKomponen } from "../../../actions";

type Gugus = { semesterId: string; kelasId: string; mapelId: string };

export function FormKolom({ gugus }: { gugus: Gugus }) {
  const [nama, setNama] = useState("");
  const [jenis, setJenis] = useState<string>("tugas");
  const [pesan, setPesan] = useState<string | null>(null);
  const [jalan, mulai] = useTransition();
  return (
    <div className="mb-4 flex flex-wrap items-end gap-2 rounded-2xl border border-line bg-white p-4">
      <label className="min-w-40 flex-1 text-sm"><span className="mb-1 block font-semibold">Kolom penilaian baru</span>
        <input value={nama} onChange={(e) => setNama(e.target.value)} placeholder="mis. Tugas 1, UH Bab 2" maxLength={40} className={kelasInput} />
      </label>
      <label className="text-sm"><span className="mb-1 block font-semibold">Jenis</span>
        <select value={jenis} onChange={(e) => setJenis(e.target.value)} className={kelasInput}>
          {JENIS_NILAI.map((j) => <option key={j} value={j}>{NAMA_JENIS[j]}</option>)}
        </select>
      </label>
      <button type="button" disabled={jalan || !nama.trim()} onClick={() => mulai(async () => {
        const h = await tambahKomponen(gugus, nama, jenis);
        setPesan(h?.pesan ?? null);
        if (h?.ok) setNama("");
      })} className="rounded-xl bg-brand-800 px-4 py-2.5 text-sm font-bold text-white hover:bg-brand-700 disabled:opacity-60">Tambah kolom</button>
      {pesan ? <p className="w-full text-sm text-muted">{pesan}</p> : null}
    </div>
  );
}
