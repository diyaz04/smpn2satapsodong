"use client";

import { useState } from "react";
import { FormAksi, kelasInput, TombolKirim } from "@/components/form";
import { UnggahBerkas } from "@/components/unggah-berkas";
import { Kartu, Label } from "@/components/ui";
import { keInputWaktu } from "@/lib/teks";
import type { PengaturanSpmb } from "@/lib/spmb/pengaturan";
import { simpanPengaturan } from "./actions";

export function FormPengaturan({ p }: { p: PengaturanSpmb }) {
  const [brosur, setBrosur] = useState({ id: p.brosur_berkas_id, url: p.brosur_url });
  return (
    <FormAksi aksi={simpanPengaturan} className="grid items-start gap-6 xl:grid-cols-2">
      <div className="space-y-5">
        <Kartu judul="Periode pendaftaran">
          <div className="space-y-4">
            <label className="flex items-start gap-2 text-sm"><input type="checkbox" name="aktif" defaultChecked={p.aktif} className="mt-0.5 size-4 accent-brand-700" /><span><b>SPMB diaktifkan</b><span className="block text-muted">Saklar utama. Bila mati, halaman pendaftaran menampilkan “belum dibuka” meski tanggalnya sudah sesuai.</span></span></label>
            <Label teks="Tahun ajaran" catatan="Dipakai pada nomor pendaftaran dan format NIS."><input name="tahun_ajaran" defaultValue={p.tahun_ajaran} placeholder="2027/2028" maxLength={9} className={kelasInput} /></Label>
            <div className="grid gap-4 sm:grid-cols-2">
              <Label teks="Pendaftaran dibuka"><input type="date" name="buka" defaultValue={p.buka} className={kelasInput} /></Label>
              <Label teks="Pendaftaran ditutup (sampai akhir hari)"><input type="date" name="tutup" defaultValue={p.tutup} className={kelasInput} /></Label>
            </div>
            <Label teks="Waktu pengumuman hasil (WIB)" catatan="Pendaftar baru bisa melihat hasil seleksi setelah waktu ini. Kosongkan bila hasil boleh langsung terlihat."><input type="datetime-local" name="pengumuman" defaultValue={keInputWaktu(p.pengumuman || null)} className={kelasInput} /></Label>
            <div className="grid gap-4 sm:grid-cols-2">
              <Label teks="Daftar ulang mulai"><input type="date" name="daftar_ulang_mulai" defaultValue={p.daftar_ulang_mulai} className={kelasInput} /></Label>
              <Label teks="Daftar ulang selesai"><input type="date" name="daftar_ulang_selesai" defaultValue={p.daftar_ulang_selesai} className={kelasInput} /></Label>
            </div>
          </div>
        </Kartu>
        <Kartu judul="Teks di halaman SPMB">
          <div className="space-y-4">
            <Label teks="Kalimat pengantar" catatan="Tampil di kotak status pada halaman SPMB."><textarea name="pengantar" defaultValue={p.pengantar} rows={3} maxLength={1200} className={kelasInput} /></Label>
            <Label teks="Kontak bantuan" catatan="Mis. nomor panitia dan jam layanan. Boleh beberapa baris."><textarea name="kontak" defaultValue={p.kontak} rows={3} maxLength={300} className={kelasInput} /></Label>
          </div>
        </Kartu>
      </div>
      <div className="space-y-5">
        <Kartu judul="Brosur (PDF)">
          <input type="hidden" name="brosur_berkas_id" value={brosur.id} />
          <input type="hidden" name="brosur_url" value={brosur.url} />
          {brosur.url ? <p className="mb-3 text-sm"><a href={brosur.url} target="_blank" rel="noopener" className="font-semibold text-brand-700 underline">Lihat brosur saat ini</a> · <a href="/spmb/brosur" target="_blank" className="font-semibold text-brand-700 underline">halaman brosur</a></p> : <p className="mb-3 text-sm text-muted">Belum ada brosur.</p>}
          <UnggahBerkas jenis="dokumen_publik" label={brosur.url ? "Ganti brosur" : "Unggah brosur"} onSelesai={(b) => { if (b.url) setBrosur({ id: b.id, url: b.url }); }} />
          {brosur.url ? <button type="button" onClick={() => setBrosur({ id: "", url: "" })} className="mt-2 text-xs font-semibold text-alert">Hapus brosur</button> : null}
          <p className="mt-2 text-xs text-muted">Perubahan berlaku setelah menekan Simpan.</p>
        </Kartu>
        <Kartu judul="Nomor induk siswa baru">
          <Label teks="Format NIS" catatan="Tanda # menjadi nomor urut, {TAHUN} menjadi tahun awal tahun ajaran. Contoh: {TAHUN}#### → 20270001. Kosongkan bila NIS diisi manual.">
            <input name="format_nis" defaultValue={p.format_nis} maxLength={30} placeholder="{TAHUN}####" className={kelasInput} />
          </Label>
        </Kartu>
        <Kartu judul="Surat Keterangan Diterima">
          <div className="space-y-4">
            <Label teks="Nama penandatangan"><input name="penandatangan_nama" defaultValue={p.penandatangan_nama} maxLength={120} placeholder="Nama Kepala Sekolah, gelar" className={kelasInput} /></Label>
            <div className="grid gap-4 sm:grid-cols-2">
              <Label teks="NIP"><input name="penandatangan_nip" defaultValue={p.penandatangan_nip} maxLength={30} className={kelasInput} /></Label>
              <Label teks="Jabatan"><input name="penandatangan_jabatan" defaultValue={p.penandatangan_jabatan} maxLength={80} placeholder="Kepala Sekolah" className={kelasInput} /></Label>
            </div>
            <Label teks="Tempat penerbitan surat"><input name="tempat_surat" defaultValue={p.tempat_surat} maxLength={60} placeholder="Sodonghilir" className={kelasInput} /></Label>
          </div>
        </Kartu>
        <TombolKirim>Simpan pengaturan</TombolKirim>
      </div>
    </FormAksi>
  );
}
