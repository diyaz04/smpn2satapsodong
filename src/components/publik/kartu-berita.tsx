import Image from "next/image";
import Link from "next/link";
import type { BeritaRingkas } from "@/lib/landing/publik";
import { tglPendek } from "@/lib/teks";
import { IkonP } from "./ikon";

export function KartuBerita({ b }: { b: BeritaRingkas }) {
  return (
    <article className="group flex flex-col overflow-hidden rounded-3xl border border-line bg-white shadow-sm transition hover:-translate-y-1 hover:shadow-lg">
      <Link href={`/berita/${b.slug}`} className="relative block aspect-[16/10] overflow-hidden bg-gradient-to-br from-brand-600 to-brand-900">
        {b.gambar_url ? (
          <Image src={b.gambar_url} alt="" fill sizes="(min-width:1024px) 380px, (min-width:640px) 50vw, 100vw" className="object-cover transition duration-500 group-hover:scale-105" />
        ) : (
          <IkonP nama="image" className="absolute left-1/2 top-1/2 size-12 -translate-x-1/2 -translate-y-1/2 text-white/40" />
        )}
        <span className="absolute left-3 top-3 rounded-full bg-gold px-3 py-1 text-xs font-bold text-brand-950">{b.kategori}</span>
      </Link>
      <div className="flex flex-1 flex-col p-5">
        <p className="mb-2 text-xs text-muted">{tglPendek(b.tanggal_terbit)}</p>
        <h3 className="text-lg font-extrabold leading-snug">
          <Link href={`/berita/${b.slug}`} className="hover:text-brand-700">{b.judul}</Link>
        </h3>
        {b.ringkasan ? <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-muted">{b.ringkasan}</p> : null}
        <Link href={`/berita/${b.slug}`} className="mt-auto pt-4 text-sm font-bold text-brand-700 hover:text-brand-900">Baca selengkapnya →</Link>
      </div>
    </article>
  );
}
