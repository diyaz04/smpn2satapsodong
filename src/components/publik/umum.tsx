import Link from "next/link";
import type { ReactNode } from "react";

export const wadah = "mx-auto w-full max-w-7xl px-5 sm:px-8";

export function Bagian({ children, id, abu = false, className = "" }: { children: ReactNode; id?: string; abu?: boolean; className?: string }) {
  return (
    <section id={id} className={`py-16 sm:py-20 ${abu ? "bg-paper" : "bg-white"} ${className}`}>
      <div className={wadah}>{children}</div>
    </section>
  );
}

export function KepalaBagian({ eyebrow, judul, lead, kanan, terang = false }: { eyebrow?: string; judul?: string; lead?: string; kanan?: ReactNode; terang?: boolean }) {
  if (!eyebrow && !judul) return null;
  return (
    <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
      <div className="max-w-2xl">
        {eyebrow ? (
          <span className={`mb-2 inline-block text-xs font-bold uppercase tracking-[0.18em] ${terang ? "text-gold" : "text-gold-dark"}`}>{eyebrow}</span>
        ) : null}
        {judul ? <h2 className={`text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl ${terang ? "text-white" : "text-ink"}`}>{judul}</h2> : null}
        {lead ? <p className={`mt-3 text-lg ${terang ? "text-white/75" : "text-muted"}`}>{lead}</p> : null}
      </div>
      {kanan}
    </div>
  );
}

export function TautanPanah({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="group inline-flex items-center gap-1.5 text-sm font-bold text-brand-700 hover:text-brand-900">
      {children}
      <span aria-hidden className="transition group-hover:translate-x-1">→</span>
    </Link>
  );
}

/** Judul halaman dalam (Profil, Berita, Galeri, Kontak). */
export function JudulHalamanPublik({ eyebrow, judul, lead }: { eyebrow?: string; judul: string; lead?: string }) {
  return (
    <div className="relative overflow-hidden bg-gradient-to-br from-brand-950 via-brand-900 to-brand-700 py-14 text-white sm:py-20">
      <div className="absolute -right-20 -top-24 size-80 rounded-full bg-gold/10 blur-3xl" aria-hidden />
      <div className={`${wadah} relative`}>
        {eyebrow ? <p className="mb-2 text-xs font-bold uppercase tracking-[0.2em] text-gold">{eyebrow}</p> : null}
        <h1 className="text-3xl font-extrabold tracking-tight sm:text-5xl">{judul}</h1>
        {lead ? <p className="mt-3 max-w-2xl text-lg text-white/80">{lead}</p> : null}
      </div>
    </div>
  );
}
