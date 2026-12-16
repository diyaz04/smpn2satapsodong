import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { IkonP } from "@/components/publik/ikon";
import { KartuBerita } from "@/components/publik/kartu-berita";
import { Bagian, JudulHalamanPublik } from "@/components/publik/umum";
import { BERITA_PER_HALAMAN, cariBerita, kategoriBerita } from "@/lib/landing/publik";

export const metadata: Metadata = { title: "Berita", description: "Kabar dan informasi terbaru dari sekolah." };

function tautan(q: string, kategori: string, halaman: number) {
  const p = new URLSearchParams();
  if (q) p.set("q", q);
  if (kategori) p.set("kategori", kategori);
  if (halaman > 1) p.set("halaman", String(halaman));
  const s = p.toString();
  return s ? `/berita?${s}` : "/berita";
}

async function Daftar({ searchParams }: { searchParams: PageProps<"/berita">["searchParams"] }) {
  const sp = await searchParams;
  const ambil = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : "");
  const q = ambil("q").trim().slice(0, 60);
  const kategori = ambil("kategori").slice(0, 40);
  const halaman = Math.min(Math.max(parseInt(ambil("halaman")) || 1, 1), 500);

  const [{ item, total }, kategoriAda] = await Promise.all([cariBerita({ halaman, kategori, q }), kategoriBerita()]);
  const jumlahHalaman = Math.max(Math.ceil(total / BERITA_PER_HALAMAN), 1);

  return (
    <Bagian abu>
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap gap-2">
          {[{ k: "", l: "Semua" }, ...kategoriAda.map((k) => ({ k, l: k }))].map((c) => (
            <Link key={c.k} href={tautan(q, c.k, 1)} className={`rounded-full px-4 py-2 text-sm font-semibold transition ${kategori === c.k ? "bg-brand-800 text-white" : "bg-white text-ink/80 ring-1 ring-line hover:bg-brand-50"}`}>
              {c.l}
            </Link>
          ))}
        </div>
        <form action="/berita" role="search" className="relative w-full sm:w-72">
          {kategori ? <input type="hidden" name="kategori" value={kategori} /> : null}
          <IkonP nama="search" className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
          <input name="q" type="search" defaultValue={q} placeholder="Cari berita…" aria-label="Cari berita" maxLength={60} className="w-full rounded-full border border-line bg-white py-2.5 pl-9 pr-4 text-sm outline-none focus:border-brand-600 focus:ring-4 focus:ring-brand-500/15" />
        </form>
      </div>

      {q ? <p className="mb-6 text-sm text-muted">{total} hasil untuk “{q}”. <Link href={tautan("", kategori, 1)} className="font-semibold text-brand-700 hover:underline">Hapus pencarian</Link></p> : null}

      {item.length ? (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {item.map((b) => <KartuBerita key={b.id} b={b} />)}
        </div>
      ) : (
        <p className="rounded-3xl border border-dashed border-line bg-white p-12 text-center text-muted">{q || kategori ? "Tidak ada berita yang cocok." : "Belum ada berita yang terbit."}</p>
      )}

      {jumlahHalaman > 1 ? (
        <nav className="mt-10 flex items-center justify-center gap-3" aria-label="Halaman berita">
          {halaman > 1 ? <Link href={tautan(q, kategori, halaman - 1)} className="rounded-xl bg-white px-4 py-2.5 text-sm font-bold ring-1 ring-line hover:bg-brand-50">← Sebelumnya</Link> : null}
          <span className="text-sm text-muted">Halaman {halaman} dari {jumlahHalaman}</span>
          {halaman < jumlahHalaman ? <Link href={tautan(q, kategori, halaman + 1)} className="rounded-xl bg-white px-4 py-2.5 text-sm font-bold ring-1 ring-line hover:bg-brand-50">Berikutnya →</Link> : null}
        </nav>
      ) : null}
    </Bagian>
  );
}

export default function Berita(props: PageProps<"/berita">) {
  return (
    <>
      <JudulHalamanPublik eyebrow="Berita" judul="Kabar Sekolah" lead="Kegiatan, pengumuman, dan informasi terbaru." />
      <Suspense fallback={<Bagian abu><p className="py-20 text-center text-muted">Memuat berita…</p></Bagian>}>
        <Daftar searchParams={props.searchParams} />
      </Suspense>
    </>
  );
}
