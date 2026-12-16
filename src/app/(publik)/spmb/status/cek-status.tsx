"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { kelasInput } from "@/components/form";
import { Label } from "@/components/ui";
import { UnggahBerkas } from "@/components/unggah-berkas";
import { NAMA_STATUS_BERKAS, NAMA_STATUS_SPMB } from "@/lib/spmb/inti";
import type { HasilStatus, StatusPendaftar } from "@/lib/spmb/tipe";
import { cekStatusSpmb, gantiBerkasSpmb, mintaTandaTanganSpmb, simpanBerkasSpmb } from "../actions";

const tgl = (v: string) => new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Jakarta" }).format(new Date(v + (v.length === 10 ? "T00:00:00+07:00" : "")));
const WARNA: Record<string, string> = {
  terdaftar: "bg-gold/20 text-gold-dark", diterima: "bg-brand-100 text-brand-800", cadangan: "bg-sky-100 text-sky-800",
  tidak_diterima: "bg-alert/10 text-alert", mundur: "bg-paper text-muted",
};

function Kirim({ nomor, tglLahir, aksi, label, gaya = "bg-brand-800 text-white hover:bg-brand-700" }: { nomor: string; tglLahir: string; aksi: string; label: string; gaya?: string }) {
  return (
    <form method="post" action={aksi}>
      <input type="hidden" name="nomor" value={nomor} />
      <input type="hidden" name="tanggal_lahir" value={tglLahir} />
      <button className={`rounded-xl px-4 py-2.5 text-sm font-bold ${gaya}`}>{label}</button>
    </form>
  );
}

function Hasil({ d, segarkan }: { d: StatusPendaftar; segarkan: () => void }) {
  const [pesan, setPesan] = useState<string | null>(null);
  return (
    <div className="space-y-5 rounded-3xl border border-line bg-white p-6 shadow-sm sm:p-8">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-wide text-muted">{d.nomor}</p>
          <h2 className="text-2xl font-extrabold">{d.nama}</h2>
          <p className="text-sm text-muted">Jalur {d.jalur} · mendaftar {tgl(d.dibuat_pada)}</p>
        </div>
        <span className={`rounded-full px-4 py-1.5 text-sm font-extrabold ${WARNA[d.status] ?? "bg-paper"}`}>{NAMA_STATUS_SPMB[d.status] ?? d.status}</span>
      </div>

      {d.menunggu_pengumuman ? (
        <p className="rounded-xl bg-gold/15 px-4 py-3 text-sm font-medium">Hasil seleksi belum diumumkan{d.pengumuman ? ` (dijadwalkan ${new Intl.DateTimeFormat("id-ID", { dateStyle: "long", timeStyle: "short", timeZone: "Asia/Jakarta" }).format(new Date(d.pengumuman))} WIB)` : ""}. Cek kembali nanti.</p>
      ) : null}
      {d.status === "diterima" ? (
        <div className="rounded-2xl bg-brand-50 p-5">
          <p className="font-extrabold text-brand-800">Selamat, Anda diterima!</p>
          <p className="mt-1 text-sm">{d.sudah_daftar_ulang ? "Daftar ulang Anda sudah tercatat." : d.daftar_ulang?.mulai ? `Lakukan daftar ulang pada ${tgl(d.daftar_ulang.mulai)}${d.daftar_ulang.selesai && d.daftar_ulang.selesai !== d.daftar_ulang.mulai ? ` s.d. ${tgl(d.daftar_ulang.selesai)}` : ""} dengan membawa surat keterangan dan berkas asli.` : "Daftar ulang sesuai jadwal dari panitia. Bawa surat keterangan dan berkas asli."}</p>
        </div>
      ) : null}
      {d.status === "cadangan" ? <p className="rounded-xl bg-sky-50 px-4 py-3 text-sm">Anda berada dalam daftar cadangan. Jika ada kursi kosong, panitia akan menghubungi Anda.</p> : null}
      {d.catatan_publik ? <p className="rounded-xl bg-paper px-4 py-3 text-sm"><b>Pesan panitia:</b> {d.catatan_publik}</p> : null}

      <div>
        <h3 className="mb-2 font-extrabold">Pemeriksaan berkas — {NAMA_STATUS_BERKAS[d.status_berkas] ?? d.status_berkas}</h3>
        {d.berkas.length === 0 ? <p className="text-sm text-muted">Tidak ada berkas yang diunggah.</p> : null}
        <ul className="divide-y divide-line rounded-2xl border border-line">
          {d.berkas.map((b) => (
            <li key={b.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm">
              <div>
                <b>{b.label}</b>
                <span className={`ml-2 text-xs font-bold ${b.status === "sah" ? "text-brand-700" : b.status === "ditolak" ? "text-alert" : "text-muted"}`}>{b.status === "sah" ? "✓ Sah" : b.status === "ditolak" ? "✗ Ditolak" : "Menunggu"}</span>
                {b.catatan ? <p className="text-alert">{b.catatan}</p> : null}
              </div>
              {b.status === "ditolak" ? (
                <UnggahBerkas
                  jenis="berkas_spmb"
                  label="Unggah ulang"
                  aksi={{ minta: mintaTandaTanganSpmb, simpan: simpanBerkasSpmb }}
                  onSelesai={async (baru) => {
                    const r = await gantiBerkasSpmb(d.nomor, d.tanggal_lahir, b.id, baru.id);
                    setPesan(r.pesan);
                    if (r.ok) segarkan();
                  }}
                />
              ) : null}
            </li>
          ))}
        </ul>
        {pesan ? <p className="mt-2 text-sm font-medium text-brand-700">{pesan}</p> : null}
      </div>

      <div className="flex flex-wrap gap-3">
        <Kirim nomor={d.nomor} tglLahir={d.tanggal_lahir} aksi="/spmb/bukti" label="Unduh bukti pendaftaran" />
        {d.bisa_surat ? <Kirim nomor={d.nomor} tglLahir={d.tanggal_lahir} aksi="/spmb/surat" label="Unduh surat keterangan diterima" gaya="bg-gold text-brand-950 hover:brightness-95" /> : null}
      </div>
    </div>
  );
}

export function CekStatus() {
  const form = useRef<HTMLFormElement>(null);
  const [tampil, jalankan, proses] = useActionState(cekStatusSpmb as (s: HasilStatus, f: FormData) => Promise<HasilStatus>, null);

  // Nomor dari kode QR di bukti pendaftaran dikirim lewat bagian "#" (tidak dikirim ke server).
  useEffect(() => {
    const h = decodeURIComponent(window.location.hash.slice(1));
    const el = form.current?.elements.namedItem("nomor");
    if (el instanceof HTMLInputElement && !el.value && /^SPMB-\d{4}-\d{4,}$/i.test(h)) el.value = h.toUpperCase();
  }, []);

  function segarkan() {
    if (tampil?.ok) form.current?.requestSubmit();
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <form ref={form} action={jalankan} className="space-y-4 rounded-3xl border border-line bg-white p-6 shadow-sm">
        <Label teks="Nomor pendaftaran"><input name="nomor" required placeholder="SPMB-2027-0001" autoCapitalize="characters" className={kelasInput} /></Label>
        <Label teks="Tanggal lahir calon peserta didik"><input name="tanggal_lahir" type="date" required className={kelasInput} /></Label>
        <button disabled={proses} className="rounded-xl bg-brand-800 px-6 py-3 font-bold text-white hover:bg-brand-700 disabled:opacity-60">{proses ? "Memeriksa…" : "Cek status"}</button>
        {tampil && !tampil.ok ? <p role="alert" className="rounded-xl bg-alert/10 px-4 py-3 text-sm font-medium text-alert">{tampil.pesan}</p> : null}
      </form>
      {tampil?.ok ? <Hasil d={tampil.data} segarkan={segarkan} /> : null}
    </div>
  );
}
