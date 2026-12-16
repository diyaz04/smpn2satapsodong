"use client";

import { useState, useTransition } from "react";
import { kelasInput } from "@/components/form";
import { bawahKkm, NAMA_JENIS, rataRata, tampilNilai, ubahNilai, type JenisNilai } from "@/lib/nilai/hitung";
import { bacaNilaiExcel, hapusKomponen, simpanNilai } from "../../../actions";

type Gugus = { semesterId: string; kelasId: string; mapelId: string };
type Komponen = { id: string; nama: string; jenis: string };
type Siswa = { id: string; nama: string; nis: string | null };

const kunci = (k: string, s: string) => `${k}|${s}`;

export function GridNilai({ gugus, komponen, siswa, awal, kkm, terkunci }: { gugus: Gugus; komponen: Komponen[]; siswa: Siswa[]; awal: Record<string, number>; kkm: number; terkunci: boolean }) {
  const dasarAwal = () => Object.fromEntries(Object.entries(awal).map(([k, v]) => [k, tampilNilai(v)]));
  const [dasar, setDasar] = useState<Record<string, string>>(dasarAwal);
  const [isi, setIsi] = useState<Record<string, string>>(dasarAwal);
  const [pesan, setPesan] = useState<{ ok: boolean; teks: string } | null>(null);
  const [catatan, setCatatan] = useState<string[]>([]);
  const [jalan, mulai] = useTransition();

  const nilaiDari = (k: string, s: string) => (isi[kunci(k, s)] ?? "").trim();
  const berubah = () => {
    const hasil: { k: string; s: string; v: number | null }[] = [];
    let salah = 0;
    for (const s of siswa) for (const k of komponen) {
      const a = nilaiDari(k.id, s.id), b = (dasar[kunci(k.id, s.id)] ?? "").trim();
      if (a === b) continue;
      const v = ubahNilai(a);
      if (v === "salah") { salah++; continue; }
      hasil.push({ k: k.id, s: s.id, v });
    }
    return { hasil, salah };
  };
  const { hasil: perubahan, salah } = berubah();

  function simpan() {
    mulai(async () => {
      const h = await simpanNilai(gugus, perubahan);
      setPesan(h ? { ok: h.ok, teks: h.pesan } : null);
      if (h?.ok) setDasar({ ...isi });
    });
  }

  function impor(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    const fd = new FormData();
    fd.set("file", f);
    mulai(async () => {
      const h = await bacaNilaiExcel(gugus, fd);
      setPesan({ ok: h.ok, teks: h.pesan });
      setCatatan(h.dilewati ?? []);
      if (h.ok && h.nilai) setIsi((lama) => ({ ...lama, ...Object.fromEntries(h.nilai!.map((n) => [kunci(n.k, n.s), tampilNilai(n.v)])) }));
    });
  }

  function hapus(k: Komponen) {
    if (!window.confirm(`Hapus kolom “${k.nama}” beserta semua nilainya? Tidak bisa dibatalkan.`)) return;
    mulai(async () => {
      const h = await hapusKomponen(gugus, k.id);
      setPesan(h ? { ok: h.ok, teks: h.pesan } : null);
    });
  }

  if (!komponen.length) return <p className="rounded-2xl border border-dashed border-line bg-white p-8 text-center text-sm text-muted">Belum ada kolom penilaian. Tambahkan kolom (Tugas, UH, Praktik, Proyek) di atas, lalu isi nilainya di sini.</p>;
  if (!siswa.length) return <p className="rounded-2xl border border-dashed border-line bg-white p-8 text-center text-sm text-muted">Belum ada siswa aktif di kelas ini. Atur di Data Siswa → Pembagian Kelas.</p>;

  return (
    <div className="space-y-3">
      <div className="overflow-x-auto rounded-2xl border border-line bg-white">
        <table className="w-full min-w-max text-sm">
          <thead>
            <tr className="border-b border-line bg-paper text-left text-xs uppercase text-muted">
              <th className="sticky left-0 z-10 bg-paper px-3 py-2.5">Nama</th>
              {komponen.map((k) => (
                <th key={k.id} className="px-2 py-2.5 text-center normal-case">
                  <span className="block font-bold text-ink">{k.nama}</span>
                  <span className="text-[11px] font-medium text-muted">{NAMA_JENIS[k.jenis as JenisNilai] ?? k.jenis}</span>
                  {!terkunci ? <button type="button" onClick={() => hapus(k)} disabled={jalan} className="ml-1.5 text-[11px] text-alert hover:underline" aria-label={`Hapus kolom ${k.nama}`}>hapus</button> : null}
                </th>
              ))}
              <th className="px-3 py-2.5 text-center">Rata-rata</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {siswa.map((s) => {
              const ra = rataRata(komponen.map((k) => { const v = ubahNilai(nilaiDari(k.id, s.id)); return typeof v === "number" ? v : null; }));
              return (
                <tr key={s.id}>
                  <td className="sticky left-0 z-10 bg-white px-3 py-1.5 font-medium">{s.nama}</td>
                  {komponen.map((k) => {
                    const v = nilaiDari(k.id, s.id);
                    const sal = ubahNilai(v) === "salah";
                    return (
                      <td key={k.id} className="px-1.5 py-1">
                        <input
                          inputMode="decimal" value={isi[kunci(k.id, s.id)] ?? ""} disabled={terkunci}
                          onChange={(e) => setIsi((l) => ({ ...l, [kunci(k.id, s.id)]: e.target.value }))}
                          aria-label={`${s.nama} ${k.nama}`}
                          className={`${kelasInput} w-20 text-center ${sal ? "border-alert bg-alert/10" : bawahKkm(typeof ubahNilai(v) === "number" ? (ubahNilai(v) as number) : null, kkm) ? "text-alert" : ""}`}
                        />
                      </td>
                    );
                  })}
                  <td className={`px-3 py-1.5 text-center font-bold ${bawahKkm(ra, kkm) ? "text-alert" : ""}`}>{ra === null ? "–" : tampilNilai(ra)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {salah ? <p className="text-sm font-medium text-alert">{salah} isian tidak valid (harus angka 0–100) dan tidak akan disimpan.</p> : null}
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" onClick={simpan} disabled={jalan || terkunci || !perubahan.length} className="rounded-xl bg-brand-800 px-5 py-2.5 text-sm font-bold text-white hover:bg-brand-700 disabled:opacity-50">
          {jalan ? "Menyimpan…" : perubahan.length ? `Simpan ${perubahan.length} perubahan` : "Tidak ada perubahan"}
        </button>
        {!terkunci ? (
          <label className="cursor-pointer rounded-xl border border-line bg-white px-4 py-2.5 text-sm font-bold hover:bg-paper">
            Impor dari Excel
            <input type="file" accept=".xlsx" onChange={impor} className="sr-only" />
          </label>
        ) : <span className="text-sm text-muted">Nilai semester dikunci — tidak bisa diubah.</span>}
        {pesan ? <span className={`text-sm font-medium ${pesan.ok ? "text-brand-800" : "text-alert"}`}>{pesan.teks}</span> : null}
      </div>
      {catatan.length ? <ul className="list-disc space-y-0.5 pl-5 text-xs text-muted">{catatan.map((c, i) => <li key={i}>{c}</li>)}</ul> : null}
      <p className="text-xs text-muted">Nilai merah = di bawah KKM ({kkm}). Isi angka 0–100 (boleh koma). Impor Excel hanya mengisi tabel; tekan Simpan untuk menyimpannya.</p>
    </div>
  );
}
