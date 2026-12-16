"use client";

import Image from "next/image";
import { PasangAplikasi } from "./pasang-aplikasi";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Ikon } from "@/components/ikon";
import type { GrupMenu } from "@/lib/menu";
import { keluar } from "@/app/login/actions";

type Props = {
  menu: GrupMenu[];
  nama: string;
  keteranganPeran: string;
  fotoUrl: string | null;
  children: React.ReactNode;
};

export function Kerangka({ menu, nama, keteranganPeran, fotoUrl, children }: Props) {
  const pathname = usePathname();
  // Menu HP otomatis tertutup saat pindah halaman: catat di halaman mana menu dibuka.
  const [bukaDi, setBukaDi] = useState<string | null>(null);
  const buka = bukaDi === pathname;
  const setBuka = (v: boolean) => setBukaDi(v ? pathname : null);

  const aktif = (href: string) => (href === "/dashboard" ? pathname === href : pathname.startsWith(href));
  const inisial = nama.split(" ").map((k) => k[0]).slice(0, 2).join("").toUpperCase();

  return (
    <div className="flex min-h-dvh bg-paper">
      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-72 flex-col bg-brand-950 text-white transition-transform lg:sticky lg:top-0 lg:h-dvh lg:translate-x-0 ${
          buka ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex items-center gap-3 border-b border-white/10 px-5 py-4">
          <Image src="/logo-128.png" alt="" width={128} height={123} className="h-10 w-auto" />
          <div className="leading-tight">
            <p className="text-sm font-extrabold">SMPN Satap 2</p>
            <p className="text-xs text-white/60">Sodonghilir</p>
          </div>
          <button onClick={() => setBuka(false)} className="ml-auto rounded-lg p-1.5 hover:bg-white/10 lg:hidden" aria-label="Tutup menu">
            <Ikon nama="tutup" />
          </button>
        </div>

        <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
          {menu.map((g) => (
            <div key={g.judul}>
              <p className="mb-1.5 px-3 text-[11px] font-bold uppercase tracking-widest text-white/40">{g.judul}</p>
              <ul className="space-y-0.5">
                {g.item.map((i) =>
                  i.segera ? (
                    <li key={i.href}>
                      <span className="flex cursor-not-allowed items-center gap-3 rounded-xl px-3 py-2 text-sm text-white/35" title={`Dibangun di ${i.segera}`}>
                        <Ikon nama={i.ikon} />
                        <span className="flex-1">{i.label}</span>
                        <span className="rounded-md bg-white/5 px-1.5 py-0.5 text-[10px] font-semibold">{i.segera}</span>
                      </span>
                    </li>
                  ) : (
                    <li key={i.href}>
                      <Link
                        href={i.href}
                        className={`flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition ${
                          aktif(i.href) ? "bg-gold text-brand-950" : "text-white/85 hover:bg-white/10"
                        }`}
                      >
                        <Ikon nama={i.ikon} />
                        {i.label}
                      </Link>
                    </li>
                  ),
                )}
              </ul>
            </div>
          ))}
        </nav>

        <PasangAplikasi />
        <form action={keluar} className="border-t border-white/10 p-3">
          <button className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium text-white/80 hover:bg-white/10">
            <Ikon nama="keluar" /> Keluar
          </button>
        </form>
      </aside>

      {buka ? <div onClick={() => setBuka(false)} className="fixed inset-0 z-30 bg-black/40 lg:hidden" /> : null}

      {/* Konten */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex items-center gap-3 border-b border-line bg-white/90 px-4 py-3 backdrop-blur sm:px-6">
          <button onClick={() => setBuka(true)} className="rounded-lg p-2 hover:bg-paper lg:hidden" aria-label="Buka menu">
            <Ikon nama="menu" />
          </button>
          <Link href="/" className="text-sm font-semibold text-muted hover:text-brand-700">
            Lihat website ↗
          </Link>
          <Link href="/dashboard/akun" className="ml-auto flex items-center gap-3 rounded-xl px-2 py-1 hover:bg-paper">
            <span className="hidden text-right leading-tight sm:block">
              <span className="block text-sm font-bold">{nama}</span>
              <span className="block text-xs text-muted">{keteranganPeran}</span>
            </span>
            {fotoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={fotoUrl} alt="" className="size-9 rounded-full object-cover" />
            ) : (
              <span className="grid size-9 place-items-center rounded-full bg-brand-800 text-xs font-bold text-white">{inisial}</span>
            )}
          </Link>
        </header>
        <main className="flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}

export function KerangkaMemuat() {
  return (
    <div className="flex min-h-dvh bg-paper">
      <aside className="hidden w-72 bg-brand-950 lg:block" />
      <div className="flex-1 p-8">
        <div className="h-8 w-64 animate-pulse rounded-lg bg-line" />
        <div className="mt-6 h-40 animate-pulse rounded-2xl bg-white" />
      </div>
    </div>
  );
}
