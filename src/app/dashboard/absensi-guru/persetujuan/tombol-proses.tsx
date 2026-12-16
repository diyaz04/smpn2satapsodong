"use client";

import { useState, useTransition } from "react";
import { kelasInput } from "@/components/form";
import { prosesIzin } from "../actions";

export function TombolProses({ id }: { id: string }) {
  const [catatan, setCatatan] = useState("");
  const [pesan, setPesan] = useState<string | null>(null);
  const [jalan, mulai] = useTransition();
  const kirim = (setuju: boolean) => mulai(async () => { const h = await prosesIzin(id, setuju, catatan); if (h && !h.ok) setPesan(h.pesan); });
  return (
    <div className="flex w-full max-w-xs flex-col gap-2 sm:w-64">
      <input value={catatan} onChange={(e) => setCatatan(e.target.value)} placeholder="Catatan (opsional)" maxLength={300} className={kelasInput} />
      <div className="flex gap-2">
        <button type="button" disabled={jalan} onClick={() => kirim(true)} className="flex-1 rounded-xl bg-brand-800 px-3 py-2 text-sm font-bold text-white hover:bg-brand-700 disabled:opacity-60">Setujui</button>
        <button type="button" disabled={jalan} onClick={() => kirim(false)} className="flex-1 rounded-xl border border-line px-3 py-2 text-sm font-bold text-alert hover:bg-alert/10 disabled:opacity-60">Tolak</button>
      </div>
      {pesan ? <p className="text-xs text-alert">{pesan}</p> : null}
    </div>
  );
}
