import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { FormAksi, kelasInput, TombolKirim } from "@/components/form";
import { JudulHalaman, Kartu, Kosong, Label, Lencana } from "@/components/ui";
import { wajibIzin } from "@/lib/auth";
import { supabaseServer } from "@/lib/supabase/server";
import { tglPendek } from "@/lib/teks";
import { buatAlbum } from "./actions";

export const metadata: Metadata = { title: "Galeri" };

export default async function Galeri() {
  await wajibIzin("galeri.kelola");
  const db = await supabaseServer();
  const { data } = await db
    .from("galeri_album")
    .select("id, judul, tanggal, tampil, sampul_url, galeri_item(count)")
    .order("tanggal", { ascending: false });
  const hariIni = new Date().toISOString().slice(0, 10);

  return (
    <>
      <JudulHalaman judul="Galeri" sub="Kelompokkan foto dan video kegiatan sekolah ke dalam album." />
      <div className="grid items-start gap-6 xl:grid-cols-[1fr_320px]">
        {data?.length ? (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {data.map((a) => (
              <Link key={a.id} href={`/dashboard/galeri/${a.id}`} className="group overflow-hidden rounded-2xl border border-line bg-white shadow-sm transition hover:border-brand-500 hover:shadow">
                <div className="relative aspect-[4/3] bg-paper">
                  {a.sampul_url ? (
                    <Image src={a.sampul_url} alt="" fill sizes="320px" className="object-cover transition group-hover:scale-105" />
                  ) : (
                    <span className="absolute inset-0 grid place-items-center text-sm text-muted">Belum ada foto</span>
                  )}
                </div>
                <div className="p-4">
                  <p className="font-bold">{a.judul}</p>
                  <p className="mt-1 flex items-center gap-2 text-xs text-muted">
                    {tglPendek(a.tanggal)} · {(a.galeri_item as unknown as { count: number }[])?.[0]?.count ?? 0} item
                    {!a.tampil ? <Lencana warna="abu">Disembunyikan</Lencana> : null}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        ) : (
          <Kosong>Belum ada album. Buat album pertama di samping.</Kosong>
        )}

        <Kartu judul="Album baru">
          <FormAksi aksi={buatAlbum}>
            <Label teks="Judul album">
              <input name="judul" required maxLength={120} placeholder="Contoh: Upacara Hari Kemerdekaan" className={kelasInput} />
            </Label>
            <Label teks="Tanggal kegiatan">
              <input type="date" name="tanggal" defaultValue={hariIni} required className={kelasInput} />
            </Label>
            <Label teks="Deskripsi (opsional)">
              <textarea name="deskripsi" rows={3} maxLength={600} className={kelasInput} />
            </Label>
            <TombolKirim>Buat album</TombolKirim>
          </FormAksi>
        </Kartu>
      </div>
    </>
  );
}
