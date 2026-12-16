"use client";

import { useState, useTransition } from "react";
import { kelasInput } from "@/components/form";
import { NAMA_TINGKAT, TINGKAT_PRESTASI } from "@/lib/pelanggaran/inti";
import { catatPrestasi, type HasilCari } from "../actions";
import { CariSiswa } from "../cari-siswa";

export function FormPrestasi({ hariIni }: { hariIni: string }) {
  const [siswa, setSiswa] = useState<HasilCari | null>(null);
  const [nama, setNama] = useState("");
  const [tingkat, setTingkat] = useState<string>("sekolah");
  const [peringkat, setPeringkat] = useState("");
  const [tanggal, setTanggal] = useState(hariIni);
  const [catatan, setCatatan] = useState("");
  const [pesan, setPesan] = useState<{ ok: boolean; teks: string } | null>(null);
  const [jalan, mulai] = useTransition();
  return (
    <div className="space-y-4 rounded-2xl border border-line bg-white p-5">
      <div><span className="mb-1.5 block text-sm font-semibold">Siswa</span><CariSiswa dipilih={siswa} onPilih={setSiswa} /></div>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block text-sm sm:col-span-2"><span className="mb-1.5 block font-semibold">Nama prestasi / lomba</span><input value={nama} onChange={(e) => setNama(e.target.value)} maxLength={160} placeholder="mis. Juara 1 Lomba Pidato Tingkat Kecamatan" className={kelasInput} /></label>
        <label className="block text-sm"><span className="mb-1.5 block font-semibold">Tingkat</span><select value={tingkat} onChange={(e) => setTingkat(e.target.value)} className={kelasInput}>{TINGKAT_PRESTASI.map((t) => <option key={t} value={t}>{NAMA_TINGKAT[t]}</option>)}</select></label>
        <label className="block text-sm"><span className="mb-1.5 block font-semibold">Peringkat (opsional)</span><input value={peringkat} onChange={(e) => setPeringkat(e.target.value)} maxLength={60} placeholder="Juara 1 / Harapan 2 / Peserta" className={kelasInput} /></label>
        <label className="block text-sm"><span className="mb-1.5 block font-semibold">Tanggal</span><input type="date" value={tanggal} max={hariIni} onChange={(e) => setTanggal(e.target.value)} className={kelasInput} /></label>
        <label className="block text-sm"><span className="mb-1.5 block font-semibold">Catatan (opsional)</span><input value={catatan} onChange={(e) => setCatatan(e.target.value)} maxLength={300} className={kelasInput} /></label>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" disabled={jalan || !siswa || nama.trim().length < 2} onClick={() => mulai(async () => {
          const h = await catatPrestasi({ siswaId: siswa!.id, tanggal, nama, tingkat: tingkat as never, peringkat, catatan });
          setPesan(h ? { ok: h.ok, teks: h.pesan } : null);
          if (h?.ok) { setSiswa(null); setNama(""); setPeringkat(""); setCatatan(""); }
        })} className="rounded-xl bg-brand-800 px-5 py-2.5 text-sm font-bold text-white hover:bg-brand-700 disabled:opacity-50">{jalan ? "Menyimpan…" : "Catat prestasi"}</button>
        {pesan ? <span className={`text-sm font-medium ${pesan.ok ? "text-brand-800" : "text-alert"}`}>{pesan.teks}</span> : null}
      </div>
    </div>
  );
}
