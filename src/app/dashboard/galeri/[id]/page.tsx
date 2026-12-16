import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { FormAksi, kelasInput, TombolKirim, TombolKonfirmasi } from "@/components/form";
import { JudulHalaman, Kartu, Label, Lencana } from "@/components/ui";
import { wajibIzin } from "@/lib/auth";
import { supabaseServer } from "@/lib/supabase/server";
import { hapusAlbum, hapusItem, jadikanSampul, tambahVideo, ubahAlbum, ubahKeterangan } from "../actions";
import { UnggahFoto } from "../komponen";

export const metadata: Metadata = { title: "Ubah Album" };

export default async function UbahAlbum({ params }: PageProps<"/dashboard/galeri/[id]">) {
  await wajibIzin("galeri.kelola");
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const db = await supabaseServer();
  const [{ data: a }, { data: item }] = await Promise.all([
    db.from("galeri_album").select("id, judul, slug, deskripsi, tanggal, tampil, sampul_url").eq("id", id).maybeSingle(),
    db.from("galeri_item").select("id, tipe, url, youtube_id, keterangan").eq("album_id", id).order("urutan").order("dibuat_pada"),
  ]);
  if (!a) notFound();

  return (
    <>
      <Link href="/dashboard/galeri" className="mb-3 inline-block text-sm font-semibold text-brand-700 hover:underline">← Semua album</Link>
      <JudulHalaman
        judul={a.judul}
        sub={`${item?.length ?? 0} item · alamat /galeri/${a.slug}`}
        aksi={
          <div className="flex items-center gap-2">
            {a.tampil ? <Link href={`/galeri/${a.slug}`} target="_blank" className="rounded-xl border border-line bg-white px-4 py-2 text-sm font-bold hover:bg-paper">Lihat di website ↗</Link> : null}
            <TombolKonfirmasi aksi={hapusAlbum.bind(null, a.id)} label="Hapus album" pesan={`Hapus album "${a.judul}" beserta semua foto di dalamnya? Tidak bisa dibatalkan.`} />
          </div>
        }
      />

      <div className="grid items-start gap-6 xl:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          <Kartu judul="Tambah isi album">
            <div className="grid gap-6 sm:grid-cols-2">
              <UnggahFoto albumId={a.id} />
              <FormAksi aksi={tambahVideo.bind(null, a.id)} resetSetelahBerhasil className="space-y-3">
                <Label teks="Video YouTube">
                  <input name="url" placeholder="https://youtu.be/…" className={kelasInput} required />
                </Label>
                <input name="keterangan" placeholder="Keterangan (opsional)" maxLength={200} className={kelasInput} />
                <TombolKirim varian="garis">Tambah video</TombolKirim>
              </FormAksi>
            </div>
          </Kartu>

          <Kartu judul="Isi album">
            {item?.length ? (
              <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {item.map((it) => (
                  <li key={it.id} className="overflow-hidden rounded-xl border border-line">
                    <div className="relative aspect-[4/3] bg-paper">
                      {it.tipe === "foto" && it.url ? (
                        <Image src={it.url} alt={it.keterangan ?? ""} fill sizes="260px" className="object-cover" />
                      ) : it.youtube_id ? (
                        <Image src={`https://img.youtube.com/vi/${it.youtube_id}/hqdefault.jpg`} alt="" fill sizes="260px" className="object-cover" unoptimized />
                      ) : null}
                      {it.tipe === "video" ? <span className="absolute left-2 top-2"><Lencana warna="merah">Video</Lencana></span> : null}
                      {it.url && it.url === a.sampul_url ? <span className="absolute right-2 top-2"><Lencana warna="emas">Sampul</Lencana></span> : null}
                    </div>
                    <div className="space-y-2 p-3">
                      <FormAksi aksi={ubahKeterangan.bind(null, it.id)} className="flex gap-2">
                        <input name="keterangan" defaultValue={it.keterangan ?? ""} placeholder="Keterangan" maxLength={200} className={`${kelasInput} !py-1.5`} />
                        <button className="rounded-lg border border-line px-2.5 text-xs font-bold hover:bg-paper">Simpan</button>
                      </FormAksi>
                      <div className="flex items-center justify-between">
                        {it.tipe === "foto" && it.url !== a.sampul_url ? <TombolKonfirmasi aksi={jadikanSampul.bind(null, it.id)} label="Jadikan sampul" bahaya={false} /> : <span />}
                        <TombolKonfirmasi aksi={hapusItem.bind(null, it.id)} label="Hapus" pesan="Hapus item ini?" />
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="rounded-xl border border-dashed border-line px-4 py-8 text-center text-sm text-muted">Album masih kosong. Unggah foto atau tambah video di atas.</p>
            )}
          </Kartu>
        </div>

        <Kartu judul="Pengaturan album">
          <FormAksi aksi={ubahAlbum.bind(null, a.id)}>
            <Label teks="Judul">
              <input name="judul" defaultValue={a.judul} required maxLength={120} className={kelasInput} />
            </Label>
            <Label teks="Tanggal kegiatan">
              <input type="date" name="tanggal" defaultValue={a.tanggal} required className={kelasInput} />
            </Label>
            <Label teks="Deskripsi">
              <textarea name="deskripsi" rows={3} defaultValue={a.deskripsi ?? ""} maxLength={600} className={kelasInput} />
            </Label>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" name="tampil" defaultChecked={a.tampil} className="size-4 accent-brand-700" /> Tampilkan di website
            </label>
            <TombolKirim>Simpan</TombolKirim>
          </FormAksi>
        </Kartu>
      </div>
    </>
  );
}
