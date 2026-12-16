"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { IkonP } from "./ikon";
import { wadah } from "./umum";

export type Slide = {
  lencana: string;
  judul: string;
  isi: string;
  tombol_label: string;
  tombol_href: string;
  tombol2_label: string;
  tombol2_href: string;
};

/** Kata di antara tanda bintang menjadi berwarna emas. */
function Sorot({ teks }: { teks: string }) {
  return (
    <>
      {teks.split(/\*([^*]+)\*/g).map((bagian, i) =>
        i % 2 ? <span key={i} className="text-gold">{bagian}</span> : bagian,
      )}
    </>
  );
}

export function Hero({ slides, logo, nama }: { slides: Slide[]; logo: string; nama: string }) {
  const [aktif, setAktif] = useState(0);
  const [jeda, setJeda] = useState(false);

  useEffect(() => {
    if (slides.length < 2 || jeda) return;
    const t = setInterval(() => setAktif((a) => (a + 1) % slides.length), 7000);
    return () => clearInterval(t);
  }, [slides.length, jeda]);

  return (
    <section
      className="relative overflow-hidden bg-gradient-to-br from-brand-950 via-brand-900 to-brand-700 text-white"
      onMouseEnter={() => setJeda(true)}
      onMouseLeave={() => setJeda(false)}
    >
      <IkonP nama="leaf" className="absolute -bottom-28 -left-32 size-[520px] rotate-12 text-white/[0.04]" />
      <IkonP nama="leaf" className="absolute -top-20 right-1/3 size-64 rotate-[140deg] text-white/[0.04]" />

      <div className={`${wadah} relative grid items-center gap-10 pb-28 pt-14 lg:grid-cols-[1.25fr_1fr] lg:pb-36 lg:pt-20`}>
        <div>
          {/* Semua slide ditumpuk di satu sel grid agar tinggi tidak melompat saat berganti. */}
          <div className="grid">
            {slides.map((s, i) => (
              <div
                key={i}
                aria-hidden={i !== aktif}
                className={`col-start-1 row-start-1 transition-opacity duration-700 ${i === aktif ? "opacity-100" : "pointer-events-none opacity-0"}`}
              >
                {s.lencana ? (
                  <span className="mb-5 inline-flex items-center gap-2 rounded-full bg-white/10 px-4 py-1.5 text-sm font-semibold backdrop-blur">
                    <span className="size-2 animate-pulse rounded-full bg-gold" />
                    {s.lencana}
                  </span>
                ) : null}
                <h1 className="text-4xl font-extrabold leading-[1.1] tracking-tight sm:text-5xl xl:text-6xl">
                  <Sorot teks={s.judul} />
                </h1>
                {s.isi ? <p className="mt-5 max-w-xl text-lg leading-relaxed text-white/80">{s.isi}</p> : null}
                {(s.tombol_label && s.tombol_href) || (s.tombol2_label && s.tombol2_href) ? (
                  <div className="mt-8 flex flex-wrap gap-3">
                    {s.tombol_label && s.tombol_href ? (
                      <Link href={s.tombol_href} tabIndex={i === aktif ? 0 : -1} className="inline-flex items-center gap-2 rounded-xl bg-gold px-6 py-3.5 font-bold text-brand-950 shadow-lg transition hover:bg-white">
                        {s.tombol_label} <IkonP nama="arrow" className="size-4" />
                      </Link>
                    ) : null}
                    {s.tombol2_label && s.tombol2_href ? (
                      <Link href={s.tombol2_href} tabIndex={i === aktif ? 0 : -1} className="inline-flex items-center rounded-xl border border-white/30 px-6 py-3.5 font-bold transition hover:bg-white/10">
                        {s.tombol2_label}
                      </Link>
                    ) : null}
                  </div>
                ) : null}
              </div>
            ))}
          </div>

          {slides.length > 1 ? (
            <div className="mt-8 flex gap-2" role="tablist" aria-label="Pilih slide">
              {slides.map((_, i) => (
                <button
                  key={i}
                  role="tab"
                  aria-selected={i === aktif}
                  aria-label={`Slide ${i + 1}`}
                  onClick={() => setAktif(i)}
                  className={`h-2 rounded-full transition-all ${i === aktif ? "w-8 bg-gold" : "w-2 bg-white/40 hover:bg-white/70"}`}
                />
              ))}
            </div>
          ) : null}
        </div>

        <div className="relative mx-auto hidden w-full max-w-md lg:block">
          <div className="absolute inset-6 rounded-full bg-gold/25 blur-3xl" aria-hidden />
          <Image src={logo} alt={`Logo ${nama}`} width={512} height={493} priority className="relative mx-auto h-auto w-72 drop-shadow-2xl xl:w-80" />
        </div>
      </div>

      <svg viewBox="0 0 1440 80" preserveAspectRatio="none" className="absolute inset-x-0 bottom-0 h-14 w-full sm:h-20" aria-hidden>
        <path d="M0 50 C 240 90 480 0 720 30 C 960 60 1200 80 1440 30 L1440 80 L0 80Z" fill="#fff" />
      </svg>
    </section>
  );
}
