"use client";

import { useState } from "react";
import { FormAksi, kelasInput, TombolKirim, TombolKonfirmasi } from "@/components/form";
import { Lencana } from "@/components/ui";
import { UnggahBerkas } from "@/components/unggah-berkas";
import type { HasilAksi } from "@/lib/aksi";
import { NAMA_STATUS_BERKAS, NAMA_STATUS_SPMB } from "@/lib/spmb/inti";
import { useActionState } from "react";
import { Pesan } from "@/components/form";
import { hapusPendaftar, naikkanCadangan, tetapkanOtomatis, setDaftarUlang, simpanKeputusan, tambahBerkasPanitia, tandaiBerkas } from "./actions";

export type BerkasPendaftar = { id: string; label: string; status: string; catatan: string | null };

export function DaftarBerkas({ pendaftarId, berkas }: { pendaftarId: string; berkas: BerkasPendaftar[] }) {
  const [label, setLabel] = useState("");
  const [pesan, setPesan] = useState<HasilAksi>(null);
  const WARNA = { menunggu: "abu", sah: "hijau", ditolak: "merah" } as const;
  return (
    <div className="space-y-4">
      {berkas.length === 0 ? <p className="text-sm text-muted">Belum ada berkas.</p> : null}
      <ul className="divide-y divide-line rounded-xl border border-line">
        {berkas.map((b) => (
          <li key={b.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm">
            <div className="min-w-0">
              <b>{b.label}</b> <Lencana warna={WARNA[b.status as keyof typeof WARNA]}>{b.status === "sah" ? "Sah" : b.status === "ditolak" ? "Ditolak" : "Menunggu"}</Lencana>
              {b.catatan ? <p className="text-xs text-alert">{b.catatan}</p> : null}
            </div>
            <div className="flex flex-wrap items-center gap-1">
              <a href={`/dashboard/spmb/berkas/${b.id}`} target="_blank" rel="noopener" className="rounded-lg px-2.5 py-1.5 text-xs font-semibold text-brand-700 hover:bg-brand-50">Lihat</a>
              <TombolKonfirmasi bahaya={false} label="Sah" aksi={() => tandaiBerkas(b.id, "sah", null, pendaftarId)} />
              <TombolKonfirmasi
                label="Tolak"
                aksi={async () => {
                  const alasan = prompt("Alasan penolakan (dilihat pendaftar):", b.catatan ?? "Foto kurang jelas, unggah ulang.");
                  if (alasan === null) return null;
                  return tandaiBerkas(b.id, "ditolak", alasan, pendaftarId);
                }}
              />
              {b.status !== "menunggu" ? <TombolKonfirmasi bahaya={false} label="Reset" aksi={() => tandaiBerkas(b.id, "menunggu", null, pendaftarId)} /> : null}
            </div>
          </li>
        ))}
      </ul>
      <div className="rounded-xl bg-paper p-4">
        <p className="mb-2 text-sm font-semibold">Tambah berkas (untuk pendaftar yang menyerahkan berkas langsung)</p>
        <input value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Nama berkas, mis. Kartu Keluarga" maxLength={80} className={`${kelasInput} mb-2`} />
        {label.trim().length >= 2 ? (
          <UnggahBerkas jenis="berkas_spmb" label="Pilih & unggah" onSelesai={async (b) => { setPesan(await tambahBerkasPanitia(pendaftarId, label, b.id)); setLabel(""); }} />
        ) : <p className="text-xs text-muted">Isi nama berkas dulu.</p>}
        {pesan ? <p className={`mt-2 text-xs font-medium ${pesan.ok ? "text-brand-700" : "text-alert"}`}>{pesan.pesan}</p> : null}
      </div>
    </div>
  );
}

export function PanelKeputusan({ id, p }: { id: string; p: { status_berkas: string; status: string; skor: number | null; jarak_km: number | null; catatan_panitia: string | null; catatan_publik: string | null; daftar_ulang_pada: string | null; siswa_id: string | null } }) {
  return (
    <div className="space-y-5">
      <FormAksi aksi={simpanKeputusan.bind(null, id)}>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block text-sm font-semibold">Status berkas
            <select name="status_berkas" defaultValue={p.status_berkas} className={`${kelasInput} mt-1.5 font-normal`}>{Object.entries(NAMA_STATUS_BERKAS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
          </label>
          <label className="block text-sm font-semibold">Keputusan
            <select name="status" defaultValue={p.status} className={`${kelasInput} mt-1.5 font-normal`}>{Object.entries(NAMA_STATUS_SPMB).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
          </label>
          <label className="block text-sm font-semibold">Skor<input name="skor" defaultValue={p.skor ?? ""} inputMode="decimal" className={`${kelasInput} mt-1.5 font-normal`} /></label>
          <label className="block text-sm font-semibold">Jarak ke sekolah (km)<input name="jarak_km" defaultValue={p.jarak_km ?? ""} inputMode="decimal" className={`${kelasInput} mt-1.5 font-normal`} /></label>
        </div>
        <label className="block text-sm font-semibold">Pesan untuk pendaftar (tampil di Cek Status)
          <textarea name="catatan_publik" defaultValue={p.catatan_publik ?? ""} rows={2} maxLength={500} className={`${kelasInput} mt-1.5 font-normal`} />
        </label>
        <label className="block text-sm font-semibold">Catatan internal panitia
          <textarea name="catatan_panitia" defaultValue={p.catatan_panitia ?? ""} rows={2} maxLength={1000} className={`${kelasInput} mt-1.5 font-normal`} />
        </label>
        <TombolKirim>Simpan keputusan</TombolKirim>
      </FormAksi>
      {p.status === "diterima" ? (
        <div className="flex flex-wrap items-center gap-2 rounded-xl bg-brand-50 p-3 text-sm">
          <span className="font-semibold">Daftar ulang:</span>
          {p.daftar_ulang_pada ? <span className="text-brand-800">sudah ({new Date(p.daftar_ulang_pada).toLocaleDateString("id-ID", { timeZone: "Asia/Jakarta" })})</span> : <span className="text-muted">belum</span>}
          <TombolKonfirmasi bahaya={false} label={p.daftar_ulang_pada ? "Batalkan" : "Tandai sudah daftar ulang"} aksi={() => setDaftarUlang(id, !p.daftar_ulang_pada)} />
        </div>
      ) : null}
      <div className="border-t border-line pt-3">
        <TombolKonfirmasi label="Hapus pendaftar ini" pesan="Hapus pendaftar beserta semua berkasnya? Tidak bisa dibatalkan." aksi={() => hapusPendaftar(id)} />
      </div>
    </div>
  );
}

export function TetapkanOtomatis({ jalurId, nama }: { jalurId: string; nama: string }) {
  const [hasil, jalankan, proses] = useActionState(tetapkanOtomatis.bind(null, jalurId), null);
  return (
    <div className="space-y-2">
    <form
      action={jalankan}
      onSubmit={(e) => { if (!confirm(`Tetapkan hasil seleksi jalur "${nama}" secara otomatis? Keputusan yang sudah ada pada pendaftar berkas lengkap akan ditimpa.`)) e.preventDefault(); }}
      className="flex flex-wrap items-center gap-2"
    >
      <select name="sisa" className={`${kelasInput} w-auto`}><option value="cadangan">Sisanya jadi cadangan</option><option value="tidak">Sisanya tidak diterima</option></select>
      <button disabled={proses} className="rounded-xl bg-brand-800 px-4 py-2.5 text-sm font-bold text-white hover:bg-brand-700 disabled:opacity-60">{proses ? "Memproses…" : "Tetapkan otomatis"}</button>
      <div className="w-full"><Pesan hasil={hasil} /></div>
    </form>
    <TombolKonfirmasi bahaya={false} label="Naikkan cadangan ke kursi kosong" aksi={() => naikkanCadangan(jalurId)} />
    </div>
  );
}
