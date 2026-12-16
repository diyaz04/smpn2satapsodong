import type { Metadata } from "next";
import Image from "next/image";
import { Markdown } from "@/components/markdown";
import { Bagian, JudulHalamanPublik } from "@/components/publik/umum";
import { ambilLanding } from "@/lib/landing/publik";

export const metadata: Metadata = { title: "Profil Sekolah", description: "Sejarah, visi, misi, dan tujuan sekolah." };

function Blok({ judul, teks, warna }: { judul: string; teks?: string; warna: string }) {
  if (!teks) return null;
  return (
    <section className="rounded-3xl border border-line bg-white p-6 shadow-sm sm:p-8">
      <h2 className={`mb-4 inline-block border-b-4 pb-1 text-2xl font-extrabold ${warna}`}>{judul}</h2>
      <Markdown teks={teks} />
    </section>
  );
}

export default async function Profil() {
  const data = await ambilLanding();
  const { identitas: i, profil: p } = data;
  const sambutan = data.bagian.find((b) => b.kunci === "sambutan")?.konten;
  const kosong = !p.sejarah && !p.visi && !p.misi && !p.tujuan && !p.struktur_url && !sambutan?.teks;

  return (
    <>
      <JudulHalamanPublik eyebrow="Profil Sekolah" judul={i.nama} lead={[i.npsn && `NPSN ${i.npsn}`, i.kabupaten].filter(Boolean).join(" · ")} />
      <Bagian abu>
        <div className="mx-auto max-w-4xl space-y-6">
          {kosong ? <p className="rounded-3xl border border-dashed border-line bg-white p-10 text-center text-muted">Informasi profil sekolah belum diisi.</p> : null}

          {sambutan?.teks ? (
            <section className="rounded-3xl border border-line bg-white p-6 shadow-sm sm:p-8">
              <h2 className="mb-4 inline-block border-b-4 border-gold pb-1 text-2xl font-extrabold">{sambutan.eyebrow || "Sambutan Kepala Sekolah"}</h2>
              <Markdown teks={sambutan.teks} />
              {sambutan.nama ? (
                <p className="mt-2 font-bold">{sambutan.nama}<span className="block text-sm font-normal text-muted">{sambutan.jabatan}</span></p>
              ) : null}
            </section>
          ) : null}

          <Blok judul="Sejarah" teks={p.sejarah} warna="border-brand-600" />
          <div className="grid gap-6 md:grid-cols-2">
            <Blok judul="Visi" teks={p.visi} warna="border-gold" />
            <Blok judul="Misi" teks={p.misi} warna="border-gold" />
          </div>
          <Blok judul="Tujuan Sekolah" teks={p.tujuan} warna="border-brand-600" />

          {p.struktur_url ? (
            <section className="rounded-3xl border border-line bg-white p-6 shadow-sm sm:p-8">
              <h2 className="mb-4 inline-block border-b-4 border-brand-600 pb-1 text-2xl font-extrabold">Struktur Organisasi</h2>
              <Image src={p.struktur_url} alt="Bagan struktur organisasi sekolah" width={1400} height={900} sizes="(min-width:1024px) 860px, 100vw" className="h-auto w-full rounded-2xl" />
            </section>
          ) : null}
        </div>
      </Bagian>
    </>
  );
}
