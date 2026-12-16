"use client";

import { useEffect, useState } from "react";

type EventPasang = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

/** Tombol "Pasang di HP" (Android/Chrome) + petunjuk manual untuk iPhone. */
export function PasangAplikasi() {
  const [event, setEvent] = useState<EventPasang | null>(null);
  useEffect(() => {
    const tangkap = (e: Event) => { e.preventDefault(); setEvent(e as EventPasang); };
    const selesai = () => setEvent(null);
    window.addEventListener("beforeinstallprompt", tangkap);
    window.addEventListener("appinstalled", selesai);
    return () => { window.removeEventListener("beforeinstallprompt", tangkap); window.removeEventListener("appinstalled", selesai); };
  }, []);
  return (
    <div className="border-t border-white/10 px-3 py-2 text-xs text-white/70">
      {event ? (
        <button onClick={async () => { await event.prompt(); await event.userChoice; setEvent(null); }} className="w-full rounded-xl bg-white/10 px-3 py-2 text-left text-sm font-semibold text-white hover:bg-white/20">
          📲 Pasang di HP
        </button>
      ) : (
        <details>
          <summary className="cursor-pointer px-3 py-1 text-sm font-medium text-white/80">📲 Pasang di HP</summary>
          <p className="px-3 pb-1 pt-2 leading-relaxed">Android: menu ⋮ browser → “Pasang aplikasi”. iPhone: tombol Bagikan → “Tambah ke Layar Utama”.</p>
        </details>
      )}
    </div>
  );
}
