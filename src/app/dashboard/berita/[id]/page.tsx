import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { TombolKonfirmasi } from "@/components/form";
import { JudulHalaman } from "@/components/ui";
import { wajibIzin } from "@/lib/auth";
import { supabaseServer } from "@/lib/supabase/server";
import { hapusBerita } from "../actions";
import { FormBerita } from "../form-berita";

export const metadata: Metadata = { title: "Ubah Berita" };

export default async function UbahBerita({ params, searchParams }: PageProps<"/dashboard/berita/[id]">) {
  await wajibIzin("berita.kelola");
  const { id } = await params;
  const sp = await searchParams;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();

  const db = await supabaseServer();
  const [{ data: b }, { data: kat }] = await Promise.all([
    db.from("berita").select("id, judul, slug, kategori, ringkasan, isi, status, tanggal_terbit, gambar_berkas_id, gambar_url").eq("id", id).maybeSingle(),
    db.from("berita").select("kategori").limit(200),
  ]);
  if (!b) notFound();

  return (
    <>
      <Link href="/dashboard/berita" className="mb-3 inline-block text-sm font-semibold text-brand-700 hover:underline">← Semua berita</Link>
      <JudulHalaman
        judul="Ubah berita"
        sub={b.status === "terbit" ? `Alamat: /berita/${b.slug}` : "Draf: belum tampil di website"}
        aksi={
          <div className="flex items-center gap-2">
            {b.status === "terbit" ? (
              <Link href={`/berita/${b.slug}`} target="_blank" className="rounded-xl border border-line bg-white px-4 py-2 text-sm font-bold hover:bg-paper">Lihat di website ↗</Link>
            ) : null}
            <TombolKonfirmasi aksi={hapusBerita.bind(null, b.id)} label="Hapus berita" pesan={`Hapus berita "${b.judul}" beserta gambarnya? Tidak bisa dibatalkan.`} />
          </div>
        }
      />
      {sp.baru ? <p className="mb-4 rounded-xl bg-brand-50 px-4 py-3 text-sm font-medium text-brand-800">Berita dibuat. Lanjutkan menulis atau ubah status menjadi Terbit.</p> : null}
      <FormBerita berita={b} kategori={[...new Set((kat ?? []).map((r) => r.kategori))]} sekarang={new Date().toISOString()} />
    </>
  );
}
