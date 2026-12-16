"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { UnggahBerkas } from "@/components/unggah-berkas";
import { catatAbsen, type HasilAbsen } from "../actions";

type Lokasi = { lat: number; lng: number; akurasi: number };

function idPerangkat() {
  try {
    let v = localStorage.getItem("absen-perangkat");
    if (!v || !/^[A-Za-z0-9_-]{8,64}$/.test(v)) {
      const b = crypto.getRandomValues(new Uint8Array(18));
      v = btoa(String.fromCharCode(...b)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
      localStorage.setItem("absen-perangkat", v);
    }
    return v;
  } catch {
    return "tanpa-penyimpanan-" + Math.random().toString(36).slice(2, 10);
  }
}

export function FormAbsen({ token, wajibSelfie, radius }: { token: string; wajibSelfie: boolean; radius: number }) {
  const [lokasi, setLokasi] = useState<Lokasi | null>(null);
  const [galatLokasi, setGalatLokasi] = useState<string | null>(null);
  const [mencari, setMencari] = useState(true);
  const [selfie, setSelfie] = useState<string | null>(null);
  const [kirim, setKirim] = useState(false);
  const [hasil, setHasil] = useState<HasilAbsen | null>(null);

  function cariLokasi() {
    setMencari(true);
    setGalatLokasi(null);
    if (!navigator.geolocation) {
      setMencari(false);
      setGalatLokasi("Browser ini tidak mendukung lokasi. Gunakan Chrome di HP.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (p) => { setLokasi({ lat: p.coords.latitude, lng: p.coords.longitude, akurasi: p.coords.accuracy }); setMencari(false); },
      (e) => {
        setMencari(false);
        setGalatLokasi(e.code === 1 ? "Izin lokasi ditolak. Aktifkan izin lokasi untuk situs ini di pengaturan browser, lalu coba lagi." : "Lokasi tidak ditemukan. Pastikan GPS aktif dan coba lagi di tempat terbuka.");
      },
      { enableHighAccuracy: true, timeout: 20000, maximumAge: 0 },
    );
  }

  useEffect(() => {
    const t = setTimeout(cariLokasi, 0);
    return () => clearTimeout(t);
  }, []);

  async function proses() {
    if (!lokasi) return;
    setKirim(true);
    setHasil(null);
    const h = await catatAbsen({ token, lat: lokasi.lat, lng: lokasi.lng, akurasi: lokasi.akurasi, selfie_id: selfie, perangkat: idPerangkat() });
    setHasil(h);
    setKirim(false);
  }

  if (hasil?.ok) {
    return (
      <div className="space-y-3 text-center">
        <p className="text-4xl">✓</p>
        <p className="text-lg font-bold text-brand-800">{hasil.jenis === "masuk" ? "Absen masuk berhasil" : "Absen pulang berhasil"}</p>
        <p className="text-sm text-muted">{hasil.pesan}</p>
        <Link href="/dashboard/absensi-guru" className="inline-block rounded-xl bg-brand-800 px-4 py-2.5 text-sm font-bold text-white">Selesai</Link>
      </div>
    );
  }

  const siap = lokasi && (!wajibSelfie || selfie);
  return (
    <div className="space-y-5">
      <section>
        <h3 className="text-sm font-bold">1. Lokasi</h3>
        {mencari ? <p className="mt-1 text-sm text-muted">Mencari lokasi…</p>
          : lokasi ? <p className="mt-1 text-sm text-brand-800">✓ Lokasi ditemukan (akurasi ±{Math.round(lokasi.akurasi)} m)</p>
          : <p className="mt-1 text-sm font-medium text-alert">{galatLokasi}</p>}
        {!mencari ? <button type="button" onClick={cariLokasi} className="mt-2 text-xs font-semibold text-brand-700 underline">{lokasi ? "Perbarui lokasi" : "Coba lagi"}</button> : null}
        <p className="mt-1 text-xs text-muted">Anda harus berada dalam radius {radius} m dari sekolah.</p>
      </section>
      <section>
        <h3 className="text-sm font-bold">2. Selfie {wajibSelfie ? "" : "(opsional)"}</h3>
        {selfie ? <p className="mt-1 text-sm text-brand-800">✓ Selfie tersimpan</p> : null}
        <div className="mt-2">
          <UnggahBerkas jenis="selfie_absen" kamera label={selfie ? "Ambil ulang selfie" : "Ambil selfie"} onSelesai={(b) => setSelfie(b.id)} />
        </div>
      </section>
      <section>
        <button type="button" disabled={!siap || kirim} onClick={proses} className="w-full rounded-xl bg-brand-800 px-4 py-3 text-sm font-bold text-white hover:bg-brand-700 disabled:opacity-50">
          {kirim ? "Mengirim…" : "Kirim absen"}
        </button>
        {hasil && !hasil.ok ? <p role="alert" className="mt-3 rounded-xl bg-alert/10 px-3.5 py-2.5 text-sm font-medium text-alert">{hasil.pesan}</p> : null}
      </section>
    </div>
  );
}
