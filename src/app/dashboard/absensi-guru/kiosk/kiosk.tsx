"use client";

import { useEffect, useRef, useState } from "react";
import { Qr } from "@/components/qr";
import { ambilTokenKiosk } from "../actions";

type Batch = { mulaiSlot: number; detikSlot: number; token: string[]; selisihMs: number };

export function Kiosk({ siap }: { siap: boolean }) {
  const batch = useRef<Batch | null>(null);
  const [tampil, setTampil] = useState<{ url: string; sisa: number } | null>(null);
  const [galat, setGalat] = useState<string | null>(null);
  const [ditekan, setDitekan] = useState(false);

  useEffect(() => {
    if (!siap) return;
    let berhenti = false;
    async function muat() {
      try {
        const t0 = Date.now();
        const b = await ambilTokenKiosk();
        batch.current = { mulaiSlot: b.mulaiSlot, detikSlot: b.detikSlot, token: b.token, selisihMs: b.serverMs - (t0 + Date.now()) / 2 };
        if (!berhenti) setGalat(null);
      } catch {
        if (!berhenti) setGalat("Tidak bisa menghubungi server. QR tetap berputar dari cadangan, tetapi segera periksa internet.");
      }
    }
    function putar() {
      const b = batch.current;
      if (!b) return;
      const sekarang = Date.now() + b.selisihMs;
      const slot = Math.floor(sekarang / 1000 / b.detikSlot);
      const t = b.token[slot - b.mulaiSlot];
      if (!t) { setGalat("QR cadangan habis. Periksa koneksi internet kiosk."); setTampil(null); return; }
      const sisa = Math.ceil(((slot + 1) * b.detikSlot * 1000 - sekarang) / 1000);
      const sisaCadangan = b.token.length - (slot - b.mulaiSlot);
      setTampil({ url: `${location.origin}/dashboard/absensi-guru/absen?t=${t}`, sisa });
      if (sisaCadangan < 24) void muat(); // sisa < 12 menit → segarkan
    }
    void muat().then(putar);
    const a = setInterval(putar, 1000);
    const b = setInterval(muat, 5 * 60 * 1000);
    return () => { berhenti = true; clearInterval(a); clearInterval(b); };
  }, [siap]);

  if (!siap) return <p className="rounded-xl border border-dashed border-line px-4 py-8 text-center text-sm text-muted">Aktifkan absensi dan isi titik lokasi sekolah di tab Pengaturan dulu.</p>;

  return (
    <div className={ditekan ? "fixed inset-0 z-50 flex flex-col items-center justify-center gap-6 bg-white p-6" : "flex flex-col items-center gap-5 rounded-2xl border border-line bg-white p-6"}>
      <h2 className="text-center text-2xl font-extrabold text-brand-800">Scan untuk absen</h2>
      <div className="rounded-2xl border border-line p-3">
        {tampil ? <Qr teks={tampil.url} ukuran={ditekan ? 420 : 300} label="Kode QR absensi guru" /> : <div className="grid size-[300px] place-items-center text-sm text-muted">Menyiapkan QR…</div>}
      </div>
      <p className="text-sm text-muted">{tampil ? `Berganti dalam ${tampil.sisa} detik` : ""}</p>
      <p className="max-w-md text-center text-xs text-muted">Buka kamera HP, arahkan ke QR ini, lalu ikuti langkah di layar. Pastikan Anda sudah login dan berada di sekolah.</p>
      {galat ? <p role="alert" className="max-w-md rounded-xl bg-alert/10 px-3.5 py-2.5 text-center text-sm font-medium text-alert">{galat}</p> : null}
      <button type="button" onClick={() => setDitekan((v) => !v)} className="rounded-xl border border-line px-4 py-2 text-sm font-semibold hover:bg-paper">{ditekan ? "Keluar layar penuh" : "Layar penuh"}</button>
    </div>
  );
}
