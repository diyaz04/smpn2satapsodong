"use client";

import { useState, useTransition } from "react";
import { kelasInput } from "@/components/form";
import { UnggahBerkas } from "@/components/unggah-berkas";
import { NAMA_KATEGORI } from "@/lib/pelanggaran/inti";
import { catatPelanggaran, type HasilCari } from "./actions";
import { CariSiswa } from "./cari-siswa";

type Jenis = { id: string; kategori: string; nama: string; poin: number };

export function FormInput({ jenis, hariIni }: { jenis: Jenis[]; hariIni: string }) {
  const [siswa, setSiswa] = useState<HasilCari | null>(null);
  const [jenisId, setJenisId] = useState("");
  const [tanggal, setTanggal] = useState(hariIni);
  const [ket, setKet] = useState("");
  const [bukti, setBukti] = useState<{ id: string; nama: string | null } | null>(null);
  const [pesan, setPesan] = useState<{ ok: boolean; teks: string } | null>(null);
  const [jalan, mulai] = useTransition();
  const terpilih = jenis.find((j) => j.id === jenisId);

  function kirim() {
    if (!siswa || !jenisId) return;
    mulai(async () => {
      const h = await catatPelanggaran({ siswaId: siswa.id, jenisId, tanggal, keterangan: ket, buktiId: bukti?.id ?? null });
      setPesan({ ok: h.ok, teks: h.pesan });
      if (h.ok) { setSiswa(null); setJenisId(""); setKet(""); setBukti(null); }
    });
  }

  return (
    <div className="space-y-4 rounded-2xl border border-line bg-white p-5">
      <div><span className="mb-1.5 block text-sm font-semibold">1. Siswa</span><CariSiswa dipilih={siswa} onPilih={setSiswa} /></div>
      <label className="block text-sm"><span className="mb-1.5 block font-semibold">2. Jenis pelanggaran</span>
        <select value={jenisId} onChange={(e) => setJenisId(e.target.value)} className={kelasInput}>
          <option value="">— pilih —</option>
          {(["ringan", "sedang", "berat"] as const).map((k) => (
            <optgroup key={k} label={`${NAMA_KATEGORI[k]}`}>
              {jenis.filter((j) => j.kategori === k).map((j) => <option key={j.id} value={j.id}>{j.nama} (+{j.poin})</option>)}
            </optgroup>
          ))}
        </select>
      </label>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block text-sm"><span className="mb-1.5 block font-semibold">Tanggal kejadian</span><input type="date" value={tanggal} max={hariIni} onChange={(e) => setTanggal(e.target.value)} className={kelasInput} /></label>
        <div className="text-sm"><span className="mb-1.5 block font-semibold">Foto bukti (opsional, privat)</span>
          {bukti ? <p className="flex items-center gap-2">📎 {bukti.nama ?? "foto"} <button type="button" onClick={() => setBukti(null)} className="text-alert hover:underline">buang</button></p> : <UnggahBerkas jenis="bukti_pelanggaran" label="Ambil / pilih foto" onSelesai={(b) => setBukti({ id: b.id, nama: b.nama })} />}
        </div>
      </div>
      <label className="block text-sm"><span className="mb-1.5 block font-semibold">Keterangan (opsional)</span><textarea value={ket} onChange={(e) => setKet(e.target.value)} rows={2} maxLength={500} className={kelasInput} /></label>
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" onClick={kirim} disabled={jalan || !siswa || !jenisId} className="rounded-xl bg-brand-800 px-5 py-2.5 text-sm font-bold text-white hover:bg-brand-700 disabled:opacity-50">{jalan ? "Menyimpan…" : terpilih ? `Catat (+${terpilih.poin} poin)` : "Catat pelanggaran"}</button>
        {pesan ? <span className={`text-sm font-medium ${pesan.ok ? "text-brand-800" : "text-alert"}`}>{pesan.teks}</span> : null}
      </div>
    </div>
  );
}
