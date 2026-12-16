"use client";

import { useState } from "react";
import { FormAksi, kelasInput, TombolKirim } from "@/components/form";
import { UnggahBerkas } from "@/components/unggah-berkas";
import { Label } from "@/components/ui";
import { ajukanIzin } from "../actions";

export function FormIzin({ hariIni }: { hariIni: string }) {
  const [berkas, setBerkas] = useState<{ id: string; nama: string } | null>(null);
  return (
    <FormAksi aksi={ajukanIzin} resetSetelahBerhasil>
      <input type="hidden" name="berkas_id" value={berkas?.id ?? ""} />
      <Label teks="Jenis">
        <select name="jenis" className={kelasInput} defaultValue="izin">
          <option value="izin">Izin</option>
          <option value="sakit">Sakit</option>
          <option value="dinas">Dinas luar</option>
        </select>
      </Label>
      <div className="grid gap-4 sm:grid-cols-2">
        <Label teks="Mulai"><input type="date" name="mulai" required defaultValue={hariIni} className={kelasInput} /></Label>
        <Label teks="Sampai" catatan="Kosongkan bila satu hari."><input type="date" name="selesai" className={kelasInput} /></Label>
      </div>
      <Label teks="Alasan"><textarea name="alasan" required rows={3} maxLength={500} className={kelasInput} /></Label>
      <div>
        <p className="mb-1 text-sm font-semibold">Lampiran (surat dokter/tugas) — opsional</p>
        {berkas ? <p className="mb-2 text-sm text-brand-800">✓ {berkas.nama} <button type="button" onClick={() => setBerkas(null)} className="ml-2 text-xs font-semibold text-alert">Hapus</button></p> : null}
        <UnggahBerkas jenis="lampiran_izin" label="Pilih lampiran" onSelesai={(b) => setBerkas({ id: b.id, nama: b.nama ?? "berkas" })} />
      </div>
      <TombolKirim>Ajukan</TombolKirim>
    </FormAksi>
  );
}
