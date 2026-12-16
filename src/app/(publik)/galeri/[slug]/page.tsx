import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Bagian, JudulHalamanPublik } from "@/components/publik/umum";
import { ambilAlbum, daftarAlbum } from "@/lib/landing/publik";
import { tglPanjang } from "@/lib/teks";
import { GaleriLightbox } from "./lightbox";

export async function generateStaticParams() {
  const album = await daftarAlbum();
  return album.length ? album.slice(0, 12).map((a) => ({ slug: a.slug })) : [{ slug: "contoh" }];
}

export async function generateMetadata({ params }: PageProps<"/galeri/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const d = await ambilAlbum(slug);
  if (!d) return { title: "Album tidak ditemukan", robots: { index: false } };
  return {
    title: d.album.judul,
    description: d.album.deskripsi ?? `Album foto: ${d.album.judul}`,
    alternates: { canonical: `/galeri/${d.album.slug}` },
    openGraph: { title: d.album.judul, images: d.album.sampul_url ? [d.album.sampul_url] : undefined },
  };
}

async function IsiAlbum({ params }: { params: PageProps<"/galeri/[slug]">["params"] }) {
  const { slug } = await params;
  const d = await ambilAlbum(slug);
  if (!d) notFound();
  return (
    <>
      <JudulHalamanPublik eyebrow={tglPanjang(d.album.tanggal)} judul={d.album.judul} lead={d.album.deskripsi ?? undefined} />
      <Bagian abu>
        <Link href="/galeri" className="mb-6 inline-block text-sm font-semibold text-brand-700 hover:underline">← Semua album</Link>
        {d.item.length ? (
          <GaleriLightbox item={d.item.map((i) => ({ id: i.id, tipe: i.tipe, url: i.url, youtube_id: i.youtube_id, keterangan: i.keterangan }))} />
        ) : (
          <p className="rounded-3xl border border-dashed border-line bg-white p-12 text-center text-muted">Album ini belum berisi foto.</p>
        )}
      </Bagian>
    </>
  );
}

export default function Album(props: PageProps<"/galeri/[slug]">) {
  return (
    <Suspense fallback={<p className="py-32 text-center text-muted">Memuat…</p>}>
      <IsiAlbum params={props.params} />
    </Suspense>
  );
}
