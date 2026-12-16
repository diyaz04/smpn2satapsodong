"use client";

import { useState, useTransition } from "react";
import { FormAksi, kelasInput, TombolKirim } from "@/components/form";
import { KATEGORI, NAMA_KATEGORI, type PengaturanSurat } from "@/lib/pelanggaran/inti";
import { hapusAmbang, hapusJenis, simpanAmbang, simpanJenis, simpanSurat } from "../actions";

type Jenis = { id: string; kategori: string; nama: string; poin: number; aktif: boolean };
type Ambang = { id: string; poin_min: number; jenis_surat: string; tindakan: string; aktif: boolean };

function BarisJenis({ j }: { j: Jenis | null }) {
  const [kat, setKat] = useState(j?.kategori ?? "ringan");
  const [nama, setNama] = useState(j?.nama ?? "");
  const [poin, setPoin] = useState(String(j?.poin ?? ""));
  const [aktif, setAktif] = useState(j?.aktif ?? true);
  const [pesan, setPesan] = useState<string | null>(null);
  const [jalan, mulai] = useTransition();
  return (
    <div className="flex flex-wrap items-center gap-2 border-b border-line py-2 last:border-0">
      <select value={kat} onChange={(e) => setKat(e.target.value)} className={`${kelasInput} w-28`} aria-label="Kategori">{KATEGORI.map((k) => <option key={k} value={k}>{NAMA_KATEGORI[k]}</option>)}</select>
      <input value={nama} onChange={(e) => setNama(e.target.value)} placeholder="Nama pelanggaran" className={`${kelasInput} min-w-48 flex-1`} aria-label="Nama" />
      <input value={poin} onChange={(e) => setPoin(e.target.value)} inputMode="numeric" placeholder="Poin" className={`${kelasInput} w-20`} aria-label="Poin" />
      <label className="flex items-center gap-1 text-xs"><input type="checkbox" checked={aktif} onChange={(e) => setAktif(e.target.checked)} className="size-4 accent-brand-700" />aktif</label>
      <button type="button" disabled={jalan} onClick={() => mulai(async () => {
        const h = await simpanJenis(j?.id ?? null, { kategori: kat as never, nama, poin: Number(poin), aktif });
        setPesan(h?.pesan ?? null);
        if (h?.ok && !j) { setNama(""); setPoin(""); }
      })} className="rounded-lg bg-brand-800 px-3 py-2 text-xs font-bold text-white disabled:opacity-60">{j ? "Simpan" : "Tambah"}</button>
      {j ? <button type="button" disabled={jalan} onClick={() => { if (window.confirm(`Hapus jenis “${j.nama}”? Riwayat lama tetap tersimpan.`)) mulai(async () => { const h = await hapusJenis(j.id); setPesan(h?.pesan ?? null); }); }} className="rounded-lg border border-line px-3 py-2 text-xs font-semibold text-alert hover:bg-paper">Hapus</button> : null}
      {pesan ? <span className="w-full text-xs text-muted">{pesan}</span> : null}
    </div>
  );
}

export function EditorJenis({ daftar }: { daftar: Jenis[] }) {
  return <div>{daftar.map((j) => <BarisJenis key={j.id + j.nama + j.poin + j.aktif + j.kategori} j={j} />)}<div className="mt-3 rounded-xl bg-paper p-3"><p className="mb-1 text-xs font-bold uppercase text-muted">Tambah jenis baru</p><BarisJenis j={null} /></div></div>;
}

function BarisAmbang({ a }: { a: Ambang | null }) {
  const [poin, setPoin] = useState(String(a?.poin_min ?? ""));
  const [jenis, setJenis] = useState(a?.jenis_surat ?? "peringatan");
  const [tindakan, setTindakan] = useState(a?.tindakan ?? "");
  const [aktif, setAktif] = useState(a?.aktif ?? true);
  const [pesan, setPesan] = useState<string | null>(null);
  const [jalan, mulai] = useTransition();
  return (
    <div className="flex flex-wrap items-center gap-2 border-b border-line py-2 last:border-0">
      <input value={poin} onChange={(e) => setPoin(e.target.value)} inputMode="numeric" placeholder="Poin ≥" className={`${kelasInput} w-24`} aria-label="Poin minimal" />
      <select value={jenis} onChange={(e) => setJenis(e.target.value)} className={`${kelasInput} w-36`} aria-label="Jenis surat"><option value="peringatan">Peringatan</option><option value="panggilan">Panggilan ortu</option></select>
      <input value={tindakan} onChange={(e) => setTindakan(e.target.value)} placeholder="Tindak lanjut (tercetak di surat)" className={`${kelasInput} min-w-48 flex-1`} aria-label="Tindak lanjut" />
      <label className="flex items-center gap-1 text-xs"><input type="checkbox" checked={aktif} onChange={(e) => setAktif(e.target.checked)} className="size-4 accent-brand-700" />aktif</label>
      <button type="button" disabled={jalan} onClick={() => mulai(async () => {
        const h = await simpanAmbang(a?.id ?? null, { poin_min: Number(poin), jenis_surat: jenis as never, tindakan, aktif });
        setPesan(h?.pesan ?? null);
        if (h?.ok && !a) { setPoin(""); setTindakan(""); }
      })} className="rounded-lg bg-brand-800 px-3 py-2 text-xs font-bold text-white disabled:opacity-60">{a ? "Simpan" : "Tambah"}</button>
      {a ? <button type="button" disabled={jalan} onClick={() => { if (window.confirm(`Hapus ambang ${a.poin_min} poin?`)) mulai(async () => { const h = await hapusAmbang(a.id); setPesan(h?.pesan ?? null); }); }} className="rounded-lg border border-line px-3 py-2 text-xs font-semibold text-alert hover:bg-paper">Hapus</button> : null}
      {pesan ? <span className="w-full text-xs text-muted">{pesan}</span> : null}
    </div>
  );
}

export function EditorAmbang({ daftar }: { daftar: Ambang[] }) {
  return <div><p className="mb-2 text-xs text-muted">Saat total poin siswa (per tahun ajaran) mencapai angka ini, surat dibuat otomatis — satu kali per ambang.</p>{daftar.map((a) => <BarisAmbang key={a.id + a.poin_min + a.tindakan + a.jenis_surat + a.aktif} a={a} />)}<div className="mt-3 rounded-xl bg-paper p-3"><p className="mb-1 text-xs font-bold uppercase text-muted">Tambah ambang baru</p><BarisAmbang a={null} /></div></div>;
}

export function FormSurat({ s }: { s: PengaturanSurat }) {
  return (
    <FormAksi aksi={simpanSurat} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block text-sm"><span className="mb-1.5 block font-semibold">Kode di nomor surat</span><input name="kode" defaultValue={s.kode} className={kelasInput} /><span className="mt-1 block text-xs text-muted">Contoh nomor: 001/BK/{s.kode}/XII/2026</span></label>
        <label className="block text-sm"><span className="mb-1.5 block font-semibold">Kota/tempat surat</span><input name="tempat" defaultValue={s.tempat} placeholder="mis. Sodonghilir" className={kelasInput} /></label>
        <label className="block text-sm"><span className="mb-1.5 block font-semibold">Penandatangan</span><input name="penandatangan_nama" defaultValue={s.penandatangan_nama} className={kelasInput} /></label>
        <label className="block text-sm"><span className="mb-1.5 block font-semibold">NIP penandatangan</span><input name="penandatangan_nip" defaultValue={s.penandatangan_nip} className={kelasInput} /></label>
        <label className="block text-sm"><span className="mb-1.5 block font-semibold">Jabatan</span><input name="penandatangan_jabatan" defaultValue={s.penandatangan_jabatan} className={kelasInput} /></label>
      </div>
      <p className="text-xs text-muted">Penanda yang bisa dipakai di isi surat: {"{nama} {kelas} {poin} {ambang} {tindakan} {tahun_ajaran}"}</p>
      <label className="block text-sm"><span className="mb-1.5 block font-semibold">Isi surat peringatan</span><textarea name="isi_peringatan" rows={6} defaultValue={s.isi_peringatan} className={kelasInput} /></label>
      <label className="block text-sm"><span className="mb-1.5 block font-semibold">Isi surat panggilan orang tua</span><textarea name="isi_panggilan" rows={6} defaultValue={s.isi_panggilan} className={kelasInput} /></label>
      <TombolKirim>Simpan template</TombolKirim>
    </FormAksi>
  );
}
