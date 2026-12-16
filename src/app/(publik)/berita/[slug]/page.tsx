import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Markdown } from "@/components/markdown";
import { IkonP } from "@/components/publik/ikon";
import { KartuBerita } from "@/components/publik/kartu-berita";
import { Bagian, wadah } from "@/components/publik/umum";
import { env } from "@/lib/env";
import { ambilBerita, beritaLain, beritaTerbaru } from "@/lib/landing/publik";
import { tglPanjang } from "@/lib/teks";
import { Bagikan, CatatBaca } from "./komponen";

// Berita terbaru dibangun lebih dulu; sisanya dibuat saat pertama dibuka lalu di-cache.
export async function generateStaticParams() {
  const daftar = await beritaTerbaru(12);
  return daftar.length ? daftar.map((b) => ({ slug: b.slug })) : [{ slug: "contoh" }];
}

export async function generateMetadata({ params }: PageProps<"/berita/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const b = await ambilBerita(slug);
  if (!b) return { title: "Berita tidak ditemukan", robots: { index: false } };
  const gambar = b.gambar_url ?? undefined;
  return {
    title: b.judul,
    description: b.ringkasan ?? undefined,
    alternates: { canonical: `/berita/${b.slug}` },
    openGraph: { type: "article", title: b.judul, description: b.ringkasan ?? undefined, publishedTime: b.tanggal_terbit, images: gambar ? [gambar] : undefined },
    twitter: { card: "summary_large_image", title: b.judul, description: b.ringkasan ?? undefined, images: gambar ? [gambar] : undefined },
  };
}

async function Artikel({ params }: { params: PageProps<"/berita/[slug]">["params"] }) {
  const { slug } = await params;
  const b = await ambilBerita(slug);
  if (!b) notFound();
  const lain = await beritaLain(b.slug, b.kategori);
  const url = `${env.siteUrl}/berita/${b.slug}`;

  return (
    <>
      <CatatBaca slug={b.slug} />
      <article className="bg-white pb-16">
        <div className="bg-gradient-to-br from-brand-950 via-brand-900 to-brand-700 pb-24 pt-10 text-white sm:pb-32 sm:pt-14">
          <div className={`${wadah} max-w-4xl`}>
            <Link href="/berita" className="mb-5 inline-block text-sm font-semibold text-white/70 hover:text-gold">← Semua berita</Link>
            <span className="mb-3 block w-fit rounded-full bg-gold px-3 py-1 text-xs font-bold text-brand-950">{b.kategori}</span>
            <h1 className="text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl lg:text-5xl">{b.judul}</h1>
            <p className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-white/75">
              <span className="inline-flex items-center gap-1.5"><IkonP nama="cal" className="size-4" />{tglPanjang(b.tanggal_terbit)}</span>
              {b.penulis_nama ? <span>oleh {b.penulis_nama}</span> : null}
              <span className="inline-flex items-center gap-1.5"><IkonP nama="eye" className="size-4" />{b.dibaca.toLocaleString("id-ID")}× dibaca</span>
            </p>
          </div>
        </div>

        <div className={`${wadah} -mt-16 max-w-4xl sm:-mt-24`}>
          {b.gambar_url ? (
            <div className="relative mb-8 aspect-[16/9] overflow-hidden rounded-3xl bg-paper shadow-xl">
              <Image src={b.gambar_url} alt="" fill priority sizes="(min-width:896px) 860px, 100vw" className="object-cover" />
            </div>
          ) : null}
          <div className="rounded-3xl bg-white p-1 sm:p-2">
            <Markdown teks={b.isi} />
          </div>
          <div className="mt-10 border-t border-line pt-6">
            <Bagikan url={url} judul={b.judul} />
          </div>
        </div>
      </article>

      {lain.length ? (
        <Bagian abu>
          <h2 className="mb-8 text-2xl font-extrabold">Berita lainnya</h2>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {lain.map((x) => <KartuBerita key={x.id} b={x} />)}
          </div>
        </Bagian>
      ) : null}
    </>
  );
}

export default function HalamanBerita(props: PageProps<"/berita/[slug]">) {
  return (
    <Suspense fallback={<p className="py-32 text-center text-muted">Memuat…</p>}>
      <Artikel params={props.params} />
    </Suspense>
  );
}
