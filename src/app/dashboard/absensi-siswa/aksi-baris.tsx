"use client";

import { useState, useTransition } from "react";
import { koreksiPulang, tandaiSiswa } from "./actions";

export function AksiBaris({ siswaId, tanggal, status, pulang, bisaPulang }: { siswaId: string; tanggal: string; status: string; pulang: string; bisaPulang: boolean }) {
  const [st, setSt] = useState(status);
  const [jam, setJam] = useState(pulang);
  const [pesan, setPesan] = useState<string | null>(null);
  const [jalan, mulai] = useTransition();
  const kirim = (f: () => Promise<{ ok: boolean; pesan: string } | null>) => mulai(async () => { const h = await f(); setPesan(h ? (h.ok ? "✓" : h.pesan) : null); });
  return (
    <div className="flex flex-wrap items-center gap-1.5 text-xs">
      <select value={st} onChange={(e) => setSt(e.target.value)} className="rounded-lg border border-line px-1.5 py-1">
        <option value="hadir">Hadir</option><option value="terlambat">Terlambat</option><option value="izin">Izin</option><option value="sakit">Sakit</option><option value="alpa">Alpa</option>
      </select>
      <button type="button" disabled={jalan} onClick={() => kirim(() => tandaiSiswa(siswaId, tanggal, st, ""))} className="rounded-lg bg-brand-800 px-2.5 py-1 font-bold text-white disabled:opacity-60">Simpan</button>
      {bisaPulang ? (
        <>
          <input type="time" value={jam} onChange={(e) => setJam(e.target.value)} className="rounded-lg border border-line px-1.5 py-1" aria-label="Jam pulang" />
          <button type="button" disabled={jalan || !jam} onClick={() => kirim(() => koreksiPulang(siswaId, tanggal, jam))} className="rounded-lg border border-line px-2.5 py-1 font-semibold hover:bg-paper disabled:opacity-60">Koreksi pulang</button>
        </>
      ) : null}
      {pesan ? <span className={pesan === "✓" ? "text-brand-800" : "text-alert"}>{pesan}</span> : null}
    </div>
  );
}
