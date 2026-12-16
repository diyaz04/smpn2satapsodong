import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { FormAksi, TombolKirim, TombolKonfirmasi } from "@/components/form";
import { Medan } from "@/components/landing/medan";
import { PilihGambar } from "@/components/landing/pilih-gambar";
import { Kartu } from "@/components/ui";
import { wajibIzin } from "@/lib/auth";
import { KONTEN_BAWAAN } from "@/lib/landing/bawaan";
import { keTeks, petaUrl } from "@/lib/landing/bangun";
import { bagianDef } from "@/lib/landing/bidang";
import { kunciBidang } from "@/lib/landing/validasi";
import { supabaseServer } from "@/lib/supabase/server";
import { geserItem, hapusItem, simpanKonten, tambahItem, ubahItem } from "../../actions";

export const metadata: Metadata = { title: "Isi Bagian Beranda" };

export default async function IsiBagian({ params }: PageProps<"/dashboard/landing/bagian/[kunci]">) {
  await wajibIzin("landing.kelola");
  const { kunci } = await params;
  const def = bagianDef(kunci);
  if (!def) notFound();

  const db = await supabaseServer();
  const [{ data: sec }, { data: item }] = await Promise.all([
    db.from("landing_section").select("konten").eq("kunci", kunci).maybeSingle(),
    db
      .from("landing_item")
      .select("id, data, gambar_berkas_id")
      .eq("section_kunci", kunci)
      .order("urutan")
      .order("dibuat_pada"),
  ]);
  const konten = { ...(KONTEN_BAWAAN[kunci] ?? {}), ...keTeks(sec?.konten) };
  const url = await petaUrl(db, [...Object.entries(konten).filter(([k]) => k.endsWith("_berkas_id")).map(([, v]) => v), ...(item ?? []).map((i) => i.gambar_berkas_id)]);
  const di = def.item;

  return (
    <div className="max-w-3xl">
      <Link href="/dashboard/landing" className="mb-3 inline-block text-sm font-semibold text-brand-700 hover:underline">
        ← Semua bagian
      </Link>
      <h2 className="text-xl font-extrabold">{def.nama}</h2>
      <p className="mb-5 mt-1 text-sm text-muted">{def.deskripsi}</p>

      {def.otomatis ? <p className="mb-5 rounded-xl bg-brand-50 px-4 py-3 text-sm font-medium text-brand-800">{def.otomatis}</p> : null}

      {def.bidang.length ? (
        <Kartu judul="Teks bagian ini" className="mb-6">
          <FormAksi aksi={simpanKonten.bind(null, kunci)}>
            {def.bidang.map((b) => (
              <Medan key={b.nama} b={b} nilai={konten[kunciBidang(b)]} gambar={{ id: konten[kunciBidang(b)], url: url.get(konten[kunciBidang(b)]) }} />
            ))}
            <TombolKirim>Simpan draf</TombolKirim>
          </FormAksi>
        </Kartu>
      ) : null}

      {di ? (
        <Kartu judul={`${di.labelJamak} (${item?.length ?? 0}/${di.maks})`}>
          {item?.length ? (
            <ul className="mb-5 divide-y divide-line rounded-xl border border-line">
              {item.map((it, n) => {
                const data = keTeks(it.data);
                return (
                  <li key={it.id} className="p-3">
                    <div className="flex items-center gap-3">
                      <span className="grid size-7 place-items-center rounded-lg bg-paper text-xs font-bold text-muted">{n + 1}</span>
                      <p className="min-w-0 flex-1 truncate font-semibold">{data[di.judul] || (data.sumber && data.sumber !== "manual" ? `Angka otomatis (${data.sumber.replace("_", " ")})` : "(tanpa judul)")}</p>
                      <TombolKonfirmasi aksi={geserItem.bind(null, it.id, -1)} label="▲" bahaya={false} />
                      <TombolKonfirmasi aksi={geserItem.bind(null, it.id, 1)} label="▼" bahaya={false} />
                      <TombolKonfirmasi aksi={hapusItem.bind(null, it.id)} label="Hapus" pesan={`Hapus "${data[di.judul] ?? di.label}"?`} />
                    </div>
                    <details className="mt-2">
                      <summary className="cursor-pointer text-sm font-semibold text-brand-700">Ubah</summary>
                      <FormAksi aksi={ubahItem.bind(null, it.id, kunci)} className="mt-3 space-y-4">
                        {di.bidang.map((b) => (
                          <Medan key={b.nama} b={b} nilai={data[b.nama]} />
                        ))}
                        {di.gambar ? (
                          <PilihGambar name="gambar_berkas_id" label={di.gambar} awalId={it.gambar_berkas_id} awalUrl={it.gambar_berkas_id ? url.get(it.gambar_berkas_id) : null} />
                        ) : null}
                        <TombolKirim>Simpan draf</TombolKirim>
                      </FormAksi>
                    </details>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="mb-5 rounded-xl border border-dashed border-line px-4 py-6 text-center text-sm text-muted">Belum ada data.</p>
          )}

          {(item?.length ?? 0) < di.maks ? (
            <div className="rounded-xl bg-paper p-4">
              <p className="mb-3 text-sm font-bold">Tambah {di.label.toLowerCase()}</p>
              <FormAksi aksi={tambahItem.bind(null, kunci)} resetSetelahBerhasil className="space-y-4">
                {di.bidang.map((b) => (
                  <Medan key={b.nama} b={b} />
                ))}
                {di.gambar ? <PilihGambar name="gambar_berkas_id" label={di.gambar} /> : null}
                <TombolKirim>Tambah</TombolKirim>
              </FormAksi>
            </div>
          ) : (
            <p className="text-sm text-muted">Sudah mencapai batas {di.maks}. Hapus salah satu untuk menambah yang baru.</p>
          )}
        </Kartu>
      ) : null}
    </div>
  );
}
