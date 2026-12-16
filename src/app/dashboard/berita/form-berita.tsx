import { FormAksi, kelasInput, TombolKirim } from "@/components/form";
import { EditorMarkdown } from "@/components/landing/editor-markdown";
import { PilihGambar } from "@/components/landing/pilih-gambar";
import { Kartu, Label } from "@/components/ui";
import { keInputWaktu, potong, teksPolos } from "@/lib/teks";
import { simpanBerita } from "./actions";

export const KATEGORI_BAWAAN = ["Informasi", "Pengumuman", "Kegiatan", "Prestasi", "Akademik"];

type Berita = {
  id: string;
  judul: string;
  kategori: string;
  ringkasan: string | null;
  isi: string;
  status: string;
  tanggal_terbit: string | null;
  gambar_berkas_id: string | null;
  gambar_url: string | null;
};

export function FormBerita({ berita, kategori, sekarang }: { berita?: Berita; kategori: string[]; sekarang: string }) {
  const saran = [...new Set([...KATEGORI_BAWAAN, ...kategori])];
  // Ringkasan otomatis (hasil potongan isi) dikosongkan di formulir agar ikut berubah mengikuti isi.
  const otomatis = berita ? potong(teksPolos(berita.isi), 200) : "";
  const ringkasan = berita && berita.ringkasan !== otomatis ? (berita.ringkasan ?? "") : "";

  return (
    <FormAksi aksi={simpanBerita.bind(null, berita?.id ?? null)} className="grid items-start gap-6 xl:grid-cols-[1fr_340px]">
      <div className="space-y-5">
        <Kartu>
          <div className="space-y-5">
            <Label teks="Judul berita">
              <input name="judul" required maxLength={200} defaultValue={berita?.judul ?? ""} className={`${kelasInput} text-lg font-bold`} placeholder="Tulis judul yang jelas dan singkat" />
            </Label>
            <div>
              <span className="mb-1.5 block text-sm font-semibold">Isi berita</span>
              <EditorMarkdown name="isi" defaultValue={berita?.isi ?? ""} rows={18} bolehGambar maks={60000} />
              <p className="mt-1 text-xs text-muted">Pisahkan paragraf dengan baris kosong. Gunakan tombol di atas untuk tebal, judul, daftar, tautan, dan gambar.</p>
            </div>
          </div>
        </Kartu>
      </div>

      <div className="space-y-5 xl:sticky xl:top-24">
        <Kartu judul="Penerbitan">
          <div className="space-y-4">
            <Label teks="Status">
              <select name="status" defaultValue={berita?.status ?? "draft"} className={kelasInput}>
                <option value="draft">Draf (belum tampil)</option>
                <option value="terbit">Terbit</option>
              </select>
            </Label>
            <Label teks="Waktu terbit" catatan="Isi waktu di masa depan untuk menjadwalkan; berita tayang otomatis saat waktunya tiba (WIB).">
              <input type="datetime-local" name="tanggal_terbit" defaultValue={keInputWaktu(berita?.tanggal_terbit ?? sekarang)} className={kelasInput} />
            </Label>
            <TombolKirim>Simpan</TombolKirim>
          </div>
        </Kartu>
        <Kartu judul="Detail">
          <div className="space-y-4">
            <Label teks="Kategori">
              <input name="kategori" list="saran-kategori" required maxLength={40} defaultValue={berita?.kategori ?? "Informasi"} className={kelasInput} />
              <datalist id="saran-kategori">{saran.map((k) => <option key={k} value={k} />)}</datalist>
            </Label>
            <Label teks="Ringkasan (opsional)" catatan="Kosongkan agar dibuat otomatis dari awal tulisan.">
              <textarea name="ringkasan" rows={3} maxLength={300} defaultValue={ringkasan} className={kelasInput} />
            </Label>
            <PilihGambar name="gambar_berkas_id" label="Gambar utama" awalId={berita?.gambar_berkas_id} awalUrl={berita?.gambar_url} catatan="Rasio 16:9 paling bagus." />
          </div>
        </Kartu>
      </div>
    </FormAksi>
  );
}
