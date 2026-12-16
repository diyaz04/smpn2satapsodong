import type { Metadata } from "next";
import Link from "next/link";
import { Kartu } from "@/components/ui";
import { wajibIzin } from "@/lib/auth";
import { kanonik } from "@/lib/landing/bawaan";
import { bangunDraf } from "@/lib/landing/bangun";
import { bagianDef } from "@/lib/landing/bidang";
import { supabaseServer } from "@/lib/supabase/server";
import { tglWaktu } from "@/lib/teks";
import { DaftarBagian, TombolTerbitkan, type BarisBagian } from "./komponen";

export const metadata: Metadata = { title: "Konfigurasi Landing Page" };

export default async function Landing() {
  await wajibIzin("landing.kelola");
  const db = await supabaseServer();
  const [draf, { data: terbit }] = await Promise.all([
    bangunDraf(db),
    db.from("landing_terbit").select("isi, diterbitkan_pada").eq("id", 1).maybeSingle(),
  ]);

  const perlu = !terbit || kanonik(draf) !== kanonik(terbit.isi);
  const baris: BarisBagian[] = draf.bagian.map((b) => {
    const def = bagianDef(b.kunci)!;
    const jumlah = b.item.length;
    const punyaItem = Boolean(def.item);
    return {
      kunci: b.kunci,
      nama: def.nama,
      deskripsi: def.deskripsi,
      tampil: b.tampil,
      kosong: punyaItem && jumlah === 0 && b.kunci !== "hero",
      info: def.otomatis
        ? def.otomatis
        : punyaItem
          ? jumlah
            ? `${jumlah} ${def.item!.label.toLowerCase()}`
            : b.kunci === "hero"
              ? "Belum ada slide: memakai tampilan bawaan"
              : "Belum diisi: bagian ini tidak tampil di website"
          : (b.konten.judul ?? def.deskripsi),
    };
  });

  return (
    <div className="grid items-start gap-6 xl:grid-cols-[1fr_320px]">
      <div>
        <p className="mb-3 text-sm text-muted">
          Seret baris (atau pakai tanda panah) untuk mengubah urutan di beranda. Geser tombol untuk menampilkan/menyembunyikan. Klik <b>Isi</b> untuk mengedit.
        </p>
        <DaftarBagian awal={baris} />
      </div>

      <div className="space-y-4 xl:sticky xl:top-24">
        <Kartu judul="Status website">
          <p className={`mb-1 text-sm font-bold ${perlu ? "text-gold-dark" : "text-brand-700"}`}>
            {!terbit ? "Belum pernah diterbitkan" : perlu ? "Ada perubahan yang belum diterbitkan" : "Semua perubahan sudah tayang"}
          </p>
          {terbit ? <p className="mb-3 text-xs text-muted">Terakhir terbit: {tglWaktu(terbit.diterbitkan_pada)}</p> : <p className="mb-3 text-xs text-muted">Website masih memakai tampilan bawaan.</p>}
          <div className="flex flex-wrap gap-2">
            <Link href="/pratinjau" target="_blank" className="rounded-xl border border-line bg-white px-4 py-2.5 text-sm font-bold hover:bg-paper">
              Pratinjau draf ↗
            </Link>
            <Link href="/" target="_blank" className="rounded-xl border border-line bg-white px-4 py-2.5 text-sm font-bold hover:bg-paper">
              Lihat website ↗
            </Link>
          </div>
          <div className="mt-4 border-t border-line pt-4">
            <TombolTerbitkan perlu={perlu} />
          </div>
        </Kartu>
        <Kartu>
          <p className="text-sm text-muted">
            Berita dan galeri punya tombol terbit sendiri di menu <b>Berita</b> dan <b>Galeri</b>, tidak perlu menunggu tombol di sini.
          </p>
        </Kartu>
      </div>
    </div>
  );
}

