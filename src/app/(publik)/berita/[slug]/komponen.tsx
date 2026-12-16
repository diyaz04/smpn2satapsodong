"use client";

import { useEffect, useState } from "react";
import { IkonP } from "@/components/publik/ikon";
import { catatBaca } from "./actions";

/** Mencatat satu pembacaan per sesi browser. Tidak menampilkan apa pun. */
export function CatatBaca({ slug }: { slug: string }) {
  useEffect(() => {
    const kunci = `baca:${slug}`;
    try {
      if (sessionStorage.getItem(kunci)) return;
      sessionStorage.setItem(kunci, "1");
    } catch {
      /* penyimpanan diblokir: tetap catat */
    }
    catatBaca(slug).catch(() => {});
  }, [slug]);
  return null;
}

export function Bagikan({ url, judul }: { url: string; judul: string }) {
  const [tersalin, setTersalin] = useState(false);
  const teks = encodeURIComponent(`${judul}\n${url}`);
  const tombol = "inline-flex items-center gap-2 rounded-full border border-line bg-white px-4 py-2 text-sm font-semibold transition hover:bg-brand-50";

  async function salin() {
    try {
      await navigator.clipboard.writeText(url);
      setTersalin(true);
      setTimeout(() => setTersalin(false), 2000);
    } catch {
      window.prompt("Salin tautan ini:", url);
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="mr-1 text-sm font-bold text-muted">Bagikan:</span>
      <a href={`https://wa.me/?text=${teks}`} target="_blank" rel="noopener noreferrer" className={tombol}><IkonP nama="whatsapp" className="size-4" /> WhatsApp</a>
      <a href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`} target="_blank" rel="noopener noreferrer" className={tombol}><IkonP nama="facebook" className="size-4" /> Facebook</a>
      <button type="button" onClick={salin} className={tombol}><IkonP nama="link" className="size-4" /> {tersalin ? "Tersalin ✓" : "Salin tautan"}</button>
    </div>
  );
}
