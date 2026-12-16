"use client";

import { FormAksi, kelasInput, TombolKirim } from "@/components/form";
import { Kartu, Label } from "@/components/ui";
import { NAMA_HARI } from "@/lib/absensi/pengaturan";
import type { PengaturanAbsensiSiswa } from "@/lib/absensi-siswa/pengaturan";
import { simpanPengaturanSiswa } from "../actions";

export function FormPengaturanSiswa({ p }: { p: PengaturanAbsensiSiswa }) {
  return (
    <FormAksi aksi={simpanPengaturanSiswa} className="space-y-5">
      <Kartu judul="Status">
        <div className="space-y-4">
          <label className="flex items-start gap-2 text-sm"><input type="checkbox" name="aktif" defaultChecked={p.aktif} className="mt-0.5 size-4 accent-brand-700" /><span><b>Absensi siswa diaktifkan</b><span className="block text-muted">Scanner baru menerima pindaian setelah ini dicentang.</span></span></label>
          <Label teks="Peringatan sering alpa" catatan="Siswa dengan alpa sebanyak ini atau lebih dalam sebulan ditandai merah di rekap."><input type="number" name="ambang_alpa" min={1} max={31} defaultValue={p.ambang_alpa} className={`${kelasInput} max-w-32`} /></Label>
        </div>
      </Kartu>
      <Kartu judul="Jam per hari">
        <p className="mb-3 text-xs text-muted">Scan sebelum <b>Mulai</b> ditolak. Sampai <b>Tepat waktu</b> = hadir. Sampai <b>Batas masuk</b> = terlambat. Setelahnya scanner menolak dan siswa dicatat manual oleh guru piket. Scan setelah jam <b>Pulang</b> = absen pulang.</p>
        <div className="-mx-5 overflow-x-auto">
          <table className="w-full min-w-[640px] text-sm">
            <thead><tr className="border-y border-line bg-paper text-left text-xs uppercase text-muted"><th className="px-5 py-2">Hari</th><th className="px-2 py-2">Sekolah?</th><th className="px-2 py-2">Mulai</th><th className="px-2 py-2">Tepat waktu</th><th className="px-2 py-2">Batas masuk</th><th className="px-2 py-2">Pulang</th></tr></thead>
            <tbody className="divide-y divide-line">
              {[1, 2, 3, 4, 5, 6, 7].map((h) => {
                const x = p.hari[String(h)];
                return (
                  <tr key={h}>
                    <td className="px-5 py-2 font-semibold">{NAMA_HARI[h]}</td>
                    <td className="px-2 py-2"><input type="checkbox" name={`aktif_${h}`} defaultChecked={x.aktif} className="size-4 accent-brand-700" aria-label={`${NAMA_HARI[h]} hari sekolah`} /></td>
                    <td className="px-2 py-2"><input type="time" name={`masuk_mulai_${h}`} defaultValue={x.masuk_mulai} className={kelasInput} /></td>
                    <td className="px-2 py-2"><input type="time" name={`tepat_${h}`} defaultValue={x.tepat} className={kelasInput} /></td>
                    <td className="px-2 py-2"><input type="time" name={`tutup_${h}`} defaultValue={x.tutup} className={kelasInput} /></td>
                    <td className="px-2 py-2"><input type="time" name={`pulang_${h}`} defaultValue={x.pulang} className={kelasInput} /></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Kartu>
      <TombolKirim>Simpan pengaturan</TombolKirim>
    </FormAksi>
  );
}
