"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { catatScan, sinkronScan, type HasilScan } from "../actions";

type Antri = { kode: string; waktu: string };
const KUNCI = "scan-antri";

const bacaAntri = (): Antri[] => { try { return JSON.parse(localStorage.getItem(KUNCI) ?? "[]"); } catch { return []; } };
const simpanAntri = (a: Antri[]) => { try { localStorage.setItem(KUNCI, JSON.stringify(a.slice(-500))); } catch { /* penyimpanan penuh */ } };

function bunyi(jenis: "ok" | "peringatan" | "gagal") {
  try {
    const ctx = new AudioContext();
    const nada: [number, number][] = jenis === "ok" ? [[880, 0.12]] : jenis === "peringatan" ? [[660, 0.12], [660, 0.12]] : [[220, 0.35]];
    let t = ctx.currentTime;
    for (const [f, d] of nada) {
      const o = ctx.createOscillator(); const g = ctx.createGain();
      o.frequency.value = f; o.connect(g); g.connect(ctx.destination); g.gain.value = 0.15;
      o.start(t); o.stop(t + d); t += d + 0.08;
    }
    setTimeout(() => ctx.close(), 1500);
  } catch { /* tanpa suara */ }
}

type Tampil = HasilScan & { offline?: boolean };

export function Scanner({ aktif }: { aktif: boolean }) {
  const input = useRef<HTMLInputElement>(null);
  const terakhir = useRef<{ kode: string; t: number }>({ kode: "", t: 0 });
  const [hasil, setHasil] = useState<Tampil | null>(null);
  const [riwayat, setRiwayat] = useState<Tampil[]>([]);
  const [antri, setAntri] = useState(0);
  const [info, setInfo] = useState<string | null>(null);

  const fokus = useCallback(() => input.current?.focus(), []);

  const sinkron = useCallback(async () => {
    const a = bacaAntri();
    if (!a.length) return;
    try {
      const r = await sinkronScan(a);
      simpanAntri([]);
      setAntri(0);
      setInfo(`Sinkron: ${r.sukses} tercatat, ${r.ditolak} ditolak${r.hasil.length ? " — " + r.hasil.join("; ") : ""}.`);
    } catch { /* masih offline */ }
  }, []);

  useEffect(() => {
    const t0 = setTimeout(() => { setAntri(bacaAntri().length); fokus(); void sinkron(); }, 0);
    const iv = setInterval(() => void sinkron(), 30000);
    window.addEventListener("online", sinkron);
    return () => { clearTimeout(t0); clearInterval(iv); window.removeEventListener("online", sinkron); };
  }, [fokus, sinkron]);

  async function kirim(mentah: string) {
    const kode = mentah.trim();
    if (!kode) return;
    const sekarang = Date.now();
    if (terakhir.current.kode === kode && sekarang - terakhir.current.t < 3000) return; // pindaian ganda
    terakhir.current = { kode, t: sekarang };
    let h: Tampil;
    try {
      h = await catatScan(kode);
    } catch {
      const a = [...bacaAntri(), { kode, waktu: new Date().toISOString() }];
      simpanAntri(a);
      setAntri(a.length);
      h = { ok: true, tipe: "masuk", pesan: "Internet putus — pindaian disimpan di laptop dan dikirim otomatis nanti.", offline: true };
    }
    bunyi(h.offline || h.tipe === "sudah" ? "peringatan" : h.ok ? "ok" : "gagal");
    setHasil(h);
    setRiwayat((r) => [h, ...r].slice(0, 12));
  }

  const warna = !hasil ? "border-line" : hasil.offline || hasil.tipe === "sudah" ? "border-gold bg-gold/10" : hasil.ok ? (hasil.status === "terlambat" ? "border-gold bg-gold/10" : "border-brand-600 bg-brand-50") : "border-alert bg-alert/10";
  const judul = !hasil ? "" : hasil.offline ? "Tersimpan offline" : hasil.tipe === "masuk" ? (hasil.status === "terlambat" ? "TERLAMBAT" : "HADIR") : hasil.tipe === "pulang" ? "PULANG" : hasil.tipe === "sudah" ? "SUDAH TERCATAT" : "DITOLAK";

  return (
    <div className="space-y-5">
      {!aktif ? <p className="rounded-xl bg-alert/10 px-4 py-3 text-sm font-medium text-alert">Absensi siswa belum diaktifkan (tab Pengaturan). Pindaian akan ditolak.</p> : null}
      <form onSubmit={(e) => { e.preventDefault(); const v = input.current?.value ?? ""; if (input.current) input.current.value = ""; void kirim(v); }} className="flex items-center gap-3 rounded-2xl border border-line bg-white p-4">
        <label htmlFor="kode" className="text-sm font-semibold">Pindai kartu:</label>
        <input id="kode" ref={input} autoComplete="off" autoFocus onBlur={() => setTimeout(fokus, 200)} placeholder="(kursor siap menerima pindaian)" className="min-w-0 flex-1 rounded-xl border border-line px-3 py-2.5 text-sm outline-none focus:border-brand-600" />
        <span className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${antri ? "bg-gold/20 text-ink" : "bg-brand-50 text-brand-800"}`}>{antri ? `${antri} menunggu sinkron` : "Terhubung"}</span>
      </form>
      {info ? <p className="rounded-xl bg-brand-50 px-3.5 py-2.5 text-sm text-brand-800">{info}</p> : null}
      <div className={`grid min-h-[22rem] items-center gap-6 rounded-3xl border-4 p-6 sm:grid-cols-[18rem_1fr] ${warna}`}>
        {hasil ? (
          <>
            <div className="mx-auto aspect-[3/4] w-56 overflow-hidden rounded-2xl bg-paper sm:w-72">
              {hasil.fotoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={hasil.fotoUrl} alt={hasil.nama ?? "Foto siswa"} className="size-full object-cover" />
              ) : <div className="grid size-full place-items-center text-6xl text-muted">{hasil.nama ? hasil.nama[0] : "?"}</div>}
            </div>
            <div className="text-center sm:text-left">
              <p className="text-sm font-bold uppercase tracking-widest text-muted">{judul}</p>
              <p className="mt-1 text-4xl font-extrabold leading-tight">{hasil.nama ?? "—"}</p>
              {hasil.kelas ? <p className="mt-1 text-2xl font-semibold text-brand-800">Kelas {hasil.kelas}</p> : null}
              {hasil.jam ? <p className="mt-2 text-xl text-muted">Pukul {hasil.jam}</p> : null}
              <p className="mt-3 text-lg">{hasil.pesan}</p>
            </div>
          </>
        ) : <p className="col-span-full text-center text-lg text-muted">Menunggu pindaian kartu pertama…</p>}
      </div>
      {riwayat.length ? (
        <ul className="divide-y divide-line rounded-2xl border border-line bg-white text-sm">
          {riwayat.map((r, i) => (
            <li key={i} className="flex items-center justify-between gap-3 px-4 py-2">
              <span className="font-semibold">{r.nama ?? "—"}{r.kelas ? ` · ${r.kelas}` : ""}</span>
              <span className={r.ok ? "text-brand-800" : "text-alert"}>{r.offline ? "offline" : r.tipe === "masuk" ? r.status : r.tipe} · {r.jam ?? ""}</span>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
