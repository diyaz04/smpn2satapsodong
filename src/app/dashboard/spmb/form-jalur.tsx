"use client";

import { FormAksi, kelasInput, TombolKirim, TombolKonfirmasi } from "@/components/form";
import { Label } from "@/components/ui";
import { NAMA_METODE } from "@/lib/spmb/inti";
import { hapusJalur, hapusSyarat, hapusField, simpanField, simpanJalur, tambahSyarat } from "./actions";

export type Jalur = { id: string; kode: string; nama: string; deskripsi: string | null; persyaratan: string | null; kuota: number; metode: string; urutan: number; aktif: boolean };

export function FormJalur({ j }: { j?: Jalur }) {
  return (
    <div>
    <FormAksi aksi={simpanJalur.bind(null, j?.id ?? null)} resetSetelahBerhasil={!j} className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-3">
        <Label teks="Nama jalur"><input name="nama" required maxLength={80} defaultValue={j?.nama} placeholder="Domisili" className={kelasInput} /></Label>
        <Label teks="Kode" catatan="Unik, huruf kecil."><input name="kode" required maxLength={20} defaultValue={j?.kode} placeholder="domisili" className={kelasInput} /></Label>
        <Label teks="Kuota" catatan="0 = tanpa batas."><input type="number" name="kuota" min={0} max={5000} defaultValue={j?.kuota ?? 0} className={kelasInput} /></Label>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <Label teks="Cara meranking" catatan="Dipakai saat Seleksi otomatis.">
          <select name="metode" defaultValue={j?.metode ?? "skor"} className={kelasInput}>{Object.entries(NAMA_METODE).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        </Label>
        <Label teks="Urutan tampil"><input type="number" name="urutan" min={0} max={999} defaultValue={j?.urutan ?? 0} className={kelasInput} /></Label>
        <label className="flex items-center gap-2 self-end pb-3 text-sm"><input type="checkbox" name="aktif" defaultChecked={j?.aktif ?? true} className="size-4 accent-brand-700" /> Jalur aktif</label>
      </div>
      <Label teks="Deskripsi singkat"><textarea name="deskripsi" rows={2} maxLength={500} defaultValue={j?.deskripsi ?? ""} className={kelasInput} /></Label>
      <Label teks="Persyaratan (satu per baris)"><textarea name="persyaratan" rows={4} maxLength={1500} defaultValue={j?.persyaratan ?? ""} className={kelasInput} /></Label>
      <TombolKirim>{j ? "Simpan jalur" : "Tambah jalur"}</TombolKirim>
    </FormAksi>
    {j ? <div className="mt-2"><TombolKonfirmasi label="Hapus jalur" pesan={`Hapus jalur "${j.nama}"?`} aksi={() => hapusJalur(j.id)} /></div> : null}
    </div>
  );
}

export function FormSyarat({ jalur }: { jalur: { id: string; nama: string }[] }) {
  return (
    <FormAksi aksi={tambahSyarat} resetSetelahBerhasil className="grid items-end gap-3 sm:grid-cols-[1fr_200px_auto_auto]">
      <Label teks="Nama berkas"><input name="label" required maxLength={80} placeholder="Kartu Keluarga" className={kelasInput} /></Label>
      <Label teks="Berlaku untuk">
        <select name="jalur_id" className={kelasInput}><option value="">Semua jalur</option>{jalur.map((j) => <option key={j.id} value={j.id}>{j.nama}</option>)}</select>
      </Label>
      <label className="flex items-center gap-2 pb-3 text-sm"><input type="checkbox" name="wajib" defaultChecked className="size-4 accent-brand-700" /> Wajib</label>
      <div className="pb-0.5"><TombolKirim>Tambah</TombolKirim></div>
    </FormAksi>
  );
}

export const HapusSyarat = ({ id, label }: { id: string; label: string }) => <TombolKonfirmasi label="Hapus" pesan={`Hapus syarat "${label}"?`} aksi={() => hapusSyarat(id)} />;

export type Field = { id: string; kunci: string; label: string; tipe: string; wajib: boolean; pilihan: string[]; urutan: number; aktif: boolean };

export function FormField({ f }: { f?: Field }) {
  return (
    <div>
    <FormAksi aksi={simpanField.bind(null, f?.id ?? null)} resetSetelahBerhasil={!f} className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-4">
        <div className="sm:col-span-2"><Label teks="Pertanyaan / label"><input name="label" required maxLength={100} defaultValue={f?.label} placeholder="Pekerjaan orang tua" className={kelasInput} /></Label></div>
        <Label teks="Kode" catatan="Unik, tidak bisa diganti."><input name="kunci" required maxLength={30} defaultValue={f?.kunci} readOnly={Boolean(f)} placeholder="pekerjaan_ortu" className={kelasInput} /></Label>
        <Label teks="Jenis isian">
          <select name="tipe" defaultValue={f?.tipe ?? "teks"} className={kelasInput}>
            <option value="teks">Teks pendek</option><option value="area">Teks panjang</option><option value="angka">Angka</option><option value="tanggal">Tanggal</option><option value="pilih">Pilihan</option>
          </select>
        </Label>
      </div>
      <Label teks="Opsi pilihan (satu per baris, hanya untuk jenis “Pilihan”)"><textarea name="pilihan" rows={3} defaultValue={f?.pilihan.join("\n") ?? ""} className={kelasInput} /></Label>
      <div className="flex flex-wrap items-center gap-4">
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="wajib" defaultChecked={f?.wajib} className="size-4 accent-brand-700" /> Wajib diisi</label>
        <Label teks="Urutan"><input type="number" name="urutan" min={0} max={999} defaultValue={f?.urutan ?? 0} className={`${kelasInput} w-24`} /></Label>
        {f ? <label className="flex items-center gap-2 text-sm"><input type="hidden" name="aktif" defaultValue={f.aktif ? "on" : "off"} /><input type="checkbox" onChange={(e) => { const h = e.currentTarget.previousElementSibling as HTMLInputElement; h.value = e.currentTarget.checked ? "on" : "off"; }} defaultChecked={f.aktif} className="size-4 accent-brand-700" /> Tampil di formulir</label> : null}
      </div>
      <TombolKirim>{f ? "Simpan" : "Tambah isian"}</TombolKirim>
    </FormAksi>
    {f ? <div className="mt-2"><TombolKonfirmasi label="Hapus isian" pesan={`Hapus isian "${f.label}"? Data yang sudah masuk tetap tersimpan.`} aksi={() => hapusField(f.id)} /></div> : null}
    </div>
  );
}
