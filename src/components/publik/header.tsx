"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import type { MenuItem, Teks } from "@/lib/landing/tipe";
import { IkonP } from "./ikon";
import { wadah } from "./umum";

function Info({ ikon, judul, isi }: { ikon: string; judul: string; isi: string }) {
  return (
    <div className="flex items-center gap-2.5">
      <span className="grid size-9 shrink-0 place-items-center rounded-full bg-brand-50 text-brand-700">
        <IkonP nama={ikon} className="size-4" />
      </span>
      <span className="text-xs leading-tight text-muted">
        <b className="block text-[13px] text-ink">{judul}</b>
        {isi}
      </span>
    </div>
  );
}

/** Header putih dua baris: baris atas (logo, info, tombol) + baris menu dengan kotak cari. */
export function HeaderPublik({ identitas, menu, header }: { identitas: Teks; menu: MenuItem[]; header: Teks }) {
  const pathname = usePathname();
  // Menu HP tertutup otomatis saat pindah halaman.
  const [bukaDi, setBukaDi] = useState<string | null>(null);
  const buka = bukaDi === pathname;
  const aktif = (href: string) => (href === "/" ? pathname === "/" : href.startsWith("/") && pathname.startsWith(href));

  const logo = identitas.logo_url || "/logo-128.png";
  const nama = identitas.nama_singkat || identitas.nama;
  const info = [
    identitas.kecamatan ? { ikon: "pin", judul: `Kec. ${identitas.kecamatan}`, isi: identitas.kabupaten?.replace(/^Kabupaten/, "Kab.") ?? "" } : null,
    identitas.email ? { ikon: "mail", judul: "Email", isi: identitas.email } : null,
    identitas.jam_layanan ? { ikon: "clock", judul: "Jam layanan", isi: identitas.jam_layanan } : null,
  ].filter((x): x is { ikon: string; judul: string; isi: string } => Boolean(x));
  const cta = header.cta_tampil === "ya" && header.cta_label && header.cta_href;
  const cari = header.cari_tampil !== "tidak";

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-white/95 backdrop-blur">
      <div className={wadah}>
        <div className="flex items-center gap-5 py-3">
          <Link href="/" className="flex min-w-0 items-center gap-3">
            <Image src={logo} alt={`Logo ${identitas.nama}`} width={96} height={92} priority className="h-11 w-auto shrink-0" />
            <span className="min-w-0 leading-tight">
              <b className="block truncate text-[15px] font-extrabold text-brand-900">{nama}</b>
              {identitas.tagline ? <small className="block truncate text-xs text-muted">{identitas.tagline}</small> : null}
            </span>
          </Link>

          <div className="ml-auto hidden items-center gap-6 xl:flex">
            {info.map((i) => (
              <Info key={i.ikon} {...i} />
            ))}
          </div>

          <div className="ml-auto flex items-center gap-2 xl:ml-0">
            <Link href="/login" className="hidden items-center gap-1.5 rounded-xl border border-line px-3.5 py-2 text-sm font-bold text-ink hover:bg-paper lg:inline-flex">
              <IkonP nama="login" className="size-4" /> Login
            </Link>
            {cta ? (
              <Link href={header.cta_href} className="hidden rounded-xl bg-gold px-4 py-2 text-sm font-bold text-brand-950 shadow-sm hover:bg-gold-dark hover:text-white lg:inline-block">
                {header.cta_label}
              </Link>
            ) : null}
            <button onClick={() => setBukaDi(buka ? null : pathname)} className="grid size-10 place-items-center rounded-xl hover:bg-paper lg:hidden" aria-label={buka ? "Tutup menu" : "Buka menu"} aria-expanded={buka}>
              <IkonP nama={buka ? "x" : "menu"} />
            </button>
          </div>
        </div>

        <nav className="hidden items-center justify-between gap-6 border-t border-line lg:flex" aria-label="Menu utama">
          <ul className="flex items-center">
            {menu.map((m) => (
              <li key={m.href + m.label}>
                <Link
                  href={m.href}
                  className={`relative block px-4 py-3 text-sm font-semibold transition hover:text-brand-700 ${aktif(m.href) ? "text-brand-700 after:absolute after:inset-x-4 after:bottom-0 after:h-[3px] after:rounded-t after:bg-gold" : "text-ink/80"}`}
                >
                  {m.label}
                </Link>
              </li>
            ))}
          </ul>
          {cari ? (
            <form action="/berita" role="search" className="relative">
              <IkonP nama="search" className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
              <input name="q" type="search" placeholder="Cari berita…" aria-label="Cari berita" maxLength={60} className="w-56 rounded-full border border-line bg-paper py-2 pl-9 pr-4 text-sm outline-none focus:border-brand-600 focus:bg-white focus:ring-4 focus:ring-brand-500/15" />
            </form>
          ) : null}
        </nav>
      </div>

      {buka ? (
        <div className="border-t border-line bg-white lg:hidden">
          <div className={`${wadah} space-y-1 py-3`}>
            {cari ? (
              <form action="/berita" role="search" className="relative mb-2">
                <IkonP nama="search" className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
                <input name="q" type="search" placeholder="Cari berita…" aria-label="Cari berita" maxLength={60} className="w-full rounded-full border border-line bg-paper py-2.5 pl-9 pr-4 text-sm outline-none focus:border-brand-600" />
              </form>
            ) : null}
            {menu.map((m) => (
              <Link key={m.href + m.label} href={m.href} className={`block rounded-xl px-4 py-3 font-semibold ${aktif(m.href) ? "bg-brand-50 text-brand-800" : "hover:bg-paper"}`}>
                {m.label}
              </Link>
            ))}
            <div className="flex gap-2 pt-2">
              <Link href="/login" className="flex-1 rounded-xl border border-line px-4 py-2.5 text-center text-sm font-bold">Login</Link>
              {cta ? <Link href={header.cta_href} className="flex-1 rounded-xl bg-gold px-4 py-2.5 text-center text-sm font-bold text-brand-950">{header.cta_label}</Link> : null}
            </div>
            {info.length ? (
              <div className="grid gap-3 border-t border-line pt-4">
                {info.map((i) => (
                  <Info key={i.ikon} {...i} />
                ))}
              </div>
            ) : null}
          </div>
        </div>
      ) : null}
    </header>
  );
}
