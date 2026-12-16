"use client";

import { useState, useTransition } from "react";
import { kelasInput } from "@/components/form";
import { NAMA_STATUS_KASUS } from "@/lib/pelanggaran/inti";
import { tambahCatatanPembinaan, ubahStatusKasus } from "../actions";

type Kasus = { id: string; status: string; ringkasan: string; siswa: string; tanggal: string; catatan: { id: string; tanggal: string; catatan: string }[] };

function Satu({ k, hariIni }: { k: Kasus; hariIni: string }) {
  const [status, setStatus] = useState(k.status);
  const [catatan, setCatatan] = useState("");
  const [tanggal, setTanggal] = useState(hariIni);
  const [pesan, setPesan] = useState<string | null>(null);
  const [jalan, mulai] = useTransition();
  return (
    <li className="rounded-xl border border-line bg-white p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div><p className="font-bold">{k.siswa}</p><p className="text-sm text-muted">{k.ringkasan} · dibuka {k.tanggal}</p></div>
        <select value={status} disabled={jalan} onChange={(e) => { const v = e.target.value; setStatus(v); mulai(async () => { const h = await ubahStatusKasus(k.id, v); setPesan(h?.pesan ?? null); }); }} className={`${kelasInput} w-auto`} aria-label="Status kasus">
          {Object.entries(NAMA_STATUS_KASUS).map(([v, n]) => <option key={v} value={v}>{n}</option>)}
        </select>
      </div>
      {k.catatan.length ? <ul className="mt-3 space-y-1.5 border-l-2 border-brand-600/40 pl-3 text-sm">{k.catatan.map((c) => <li key={c.id}><span className="text-xs font-semibold text-muted">{c.tanggal}</span><br />{c.catatan}</li>)}</ul> : null}
      <div className="mt-3 flex flex-wrap items-end gap-2">
        <input type="date" value={tanggal} max={hariIni} onChange={(e) => setTanggal(e.target.value)} className={`${kelasInput} w-auto`} aria-label="Tanggal pembinaan" />
        <input value={catatan} onChange={(e) => setCatatan(e.target.value)} maxLength={1000} placeholder="Catatan pembinaan (hasil konseling, kesepakatan…)" className={`${kelasInput} min-w-56 flex-1`} />
        <button type="button" disabled={jalan || catatan.trim().length < 2} onClick={() => mulai(async () => { const h = await tambahCatatanPembinaan(k.id, tanggal, catatan); setPesan(h?.pesan ?? null); if (h?.ok) { setCatatan(""); setStatus((s) => (s === "baru" ? "pembinaan" : s)); } })} className="rounded-xl bg-brand-800 px-4 py-2.5 text-sm font-bold text-white hover:bg-brand-700 disabled:opacity-50">Simpan catatan</button>
      </div>
      {pesan ? <p className="mt-2 text-xs text-muted">{pesan}</p> : null}
    </li>
  );
}

export function PanelKasus({ kasus, hariIni }: { kasus: Kasus[]; hariIni: string }) {
  return <ul className="space-y-3">{kasus.map((k) => <Satu key={k.id} k={k} hariIni={hariIni} />)}</ul>;
}
