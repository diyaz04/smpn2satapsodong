"use client";

import Image from "next/image";
import { useCallback, useEffect, useState } from "react";
import { IkonP } from "@/components/publik/ikon";

export type ItemLightbox = { id: string; tipe: "foto" | "video"; url: string | null; youtube_id: string | null; keterangan: string | null };

export function GaleriLightbox({ item }: { item: ItemLightbox[] }) {
  const [buka, setBuka] = useState<number | null>(null);
  const tutup = useCallback(() => setBuka(null), []);
  const geser = useCallback((n: number) => setBuka((i) => (i === null ? i : (i + n + item.length) % item.length)), [item.length]);

  useEffect(() => {
    if (buka === null) return;
    const tombol = (e: KeyboardEvent) => {
      if (e.key === "Escape") tutup();
      if (e.key === "ArrowLeft") geser(-1);
      if (e.key === "ArrowRight") geser(1);
    };
    document.addEventListener("keydown", tombol);
    const lama = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", tombol);
      document.body.style.overflow = lama;
    };
  }, [buka, tutup, geser]);

  const aktif = buka === null ? null : item[buka];

  return (
    <>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {item.map((it, n) => (
          <li key={it.id}>
            <button type="button" onClick={() => setBuka(n)} className="group relative block aspect-[4/3] w-full overflow-hidden rounded-2xl bg-paper" aria-label={it.keterangan || (it.tipe === "video" ? "Putar video" : "Perbesar foto")}>
              {it.tipe === "foto" && it.url ? (
                <Image src={it.url} alt={it.keterangan ?? ""} fill sizes="(min-width:1024px) 300px, 50vw" className="object-cover transition duration-500 group-hover:scale-105" />
              ) : it.youtube_id ? (
                <>
                  {/* Gambar mini dari YouTube: tidak lewat Cloudinary. */}
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`https://i.ytimg.com/vi/${it.youtube_id}/hqdefault.jpg`} alt={it.keterangan ?? "Video"} loading="lazy" className="absolute inset-0 size-full object-cover" />
                  <span className="absolute inset-0 grid place-items-center bg-black/25"><span className="grid size-14 place-items-center rounded-full bg-white/90 text-brand-900"><IkonP nama="play" className="ml-0.5 size-6" /></span></span>
                </>
              ) : null}
            </button>
          </li>
        ))}
      </ul>

      {aktif ? (
        <div role="dialog" aria-modal="true" aria-label="Penampil galeri" className="fixed inset-0 z-50 flex flex-col bg-black/90" onClick={tutup}>
          <div className="flex items-center justify-between p-4 text-white">
            <span className="text-sm text-white/70">{buka! + 1} / {item.length}</span>
            <button type="button" onClick={tutup} aria-label="Tutup" className="grid size-10 place-items-center rounded-full hover:bg-white/10"><IkonP nama="x" /></button>
          </div>
          <div className="relative flex min-h-0 flex-1 items-center justify-center px-4 sm:px-16" onClick={(e) => e.stopPropagation()}>
            {item.length > 1 ? (
              <button type="button" onClick={() => geser(-1)} aria-label="Sebelumnya" className="absolute left-2 top-1/2 z-10 grid size-11 -translate-y-1/2 place-items-center rounded-full bg-white/10 text-white hover:bg-white/25 sm:left-4"><IkonP nama="left" /></button>
            ) : null}
            {aktif.tipe === "foto" && aktif.url ? (
              <div className="relative size-full"><Image src={aktif.url} alt={aktif.keterangan ?? ""} fill sizes="100vw" className="object-contain" /></div>
            ) : aktif.youtube_id ? (
              <iframe
                key={aktif.id}
                title={aktif.keterangan || "Video"}
                src={`https://www.youtube-nocookie.com/embed/${aktif.youtube_id}?autoplay=1&rel=0`}
                allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
                allowFullScreen
                className="aspect-video w-full max-w-4xl rounded-xl"
              />
            ) : null}
            {item.length > 1 ? (
              <button type="button" onClick={() => geser(1)} aria-label="Berikutnya" className="absolute right-2 top-1/2 z-10 grid size-11 -translate-y-1/2 place-items-center rounded-full bg-white/10 text-white hover:bg-white/25 sm:right-4"><IkonP nama="right" /></button>
            ) : null}
          </div>
          <p className="min-h-14 p-4 text-center text-sm text-white/85" onClick={(e) => e.stopPropagation()}>{aktif.keterangan}</p>
        </div>
      ) : null}
    </>
  );
}
