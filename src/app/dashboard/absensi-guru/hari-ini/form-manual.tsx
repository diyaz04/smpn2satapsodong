"use client";

import { FormAksi, kelasInput, TombolKirim } from "@/components/form";
import { Label } from "@/components/ui";
import { catatManual } from "../actions";

export function FormManual({ hariIni, guru }: { hariIni: string; guru: { id: string; nama: string }[] }) {
  return (
    <FormAksi aksi={catatManual} resetSetelahBerhasil>
      <p className="text-xs text-muted">Dipakai bila guru tidak bisa scan (HP rusak, kiosk mati). Tercatat sebagai “manual” dan tampil di audit.</p>
      <Label teks="Guru / staf">
        <select name="profil_id" required className={kelasInput} defaultValue="">
          <option value="" disabled>— pilih —</option>
          {guru.map((g) => <option key={g.id} value={g.id}>{g.nama}</option>)}
        </select>
      </Label>
      <div className="grid gap-4 sm:grid-cols-2">
        <Label teks="Tanggal"><input type="date" name="tanggal" required defaultValue={hariIni} className={kelasInput} /></Label>
        <Label teks="Jam masuk" catatan="Untuk hadir/terlambat."><input type="time" name="jam_masuk" className={kelasInput} /></Label>
      </div>
      <Label teks="Status">
        <select name="status" className={kelasInput} defaultValue="hadir">
          <option value="hadir">Hadir</option><option value="terlambat">Terlambat</option><option value="izin">Izin</option>
          <option value="sakit">Sakit</option><option value="dinas">Dinas luar</option><option value="alpa">Alpa</option>
        </select>
      </Label>
      <Label teks="Alasan pencatatan manual"><input name="catatan" required maxLength={300} className={kelasInput} /></Label>
      <TombolKirim>Catat</TombolKirim>
    </FormAksi>
  );
}
