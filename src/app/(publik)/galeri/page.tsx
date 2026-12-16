import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { IkonP } from "@/components/publik/ikon";
import { Bagian, JudulHalamanPublik } from "@/components/publik/umum";
import { daftarAlbum } from "@/lib/landing/publik";
import { tglPendek } from "@/lib/teks";

export const metadata: Metadata = { title: "Galeri", description: "Foto dan video kegiatan sekolah." };

export default async function Galeri() {
  const album = await daftarAlbum();
  return (
    <>
      <JudulHalamanPublik eyebrow="Galeri" judul="Momen & Kegiatan" lead="Foto dan video kegiatan di sekolah kami." />
      <Bagian abu>
        {album.length ? (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {album.map((a) => (
              <Link key={a.id} href={`/galeri/${a.slug}`} className="group overflow-hidden rounded-3xl border border-line bg-white shadow-sm transition hover:-translate-y-1 hover:shadow-lg">
                <div className="relative aspect-[4/3] overflow-hidden bg-gradient-to-br from-brand-600 to-brand-900">
                  {a.sampul_url ? (
                    <Image src={a.sampul_url} alt="" fill sizes="(min-width:1024px) 380px, (min-width:640px) 50vw, 100vw" className="object-cover transition duration-500 group-hover:scale-105" />
                  ) : (
                    <IkonP nama="image" className="absolute left-1/2 top-1/2 size-12 -translate-x-1/2 -translate-y-1/2 text-white/40" />
                  )}
                </div>
                <div className="p-5">
                  <h2 className="text-lg font-extrabold">{a.judul}</h2>
                  <p className="mt-1 text-sm text-muted">{tglPendek(a.tanggal)} · {a.jumlah} item</p>
                </div>
              </Link>
            ))}
          </div>
        ) : (
          <p className="rounded-3xl border border-dashed border-line bg-white p-12 text-center text-muted">Belum ada album galeri.</p>
        )}
      </Bagian>
    </>
  );
}
