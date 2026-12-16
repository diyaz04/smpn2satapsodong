"use client";

import { FormAksi, kelasInput, TombolKirim } from "@/components/form";
import { InputInti, InputTambahan } from "@/components/spmb/isian";
import { Label } from "@/components/ui";
import { FIELD_INTI } from "@/lib/spmb/inti";
import type { FieldPublik } from "@/lib/spmb/pengaturan";
import { tambahPendaftar, ubahBiodata } from "./actions";

export type DataPendaftar = Record<string, string | null> & { id: string; data_tambahan: Record<string, string> };

/** Formulir biodata untuk panitia: dipakai untuk menambah pendaftar manual dan mengoreksi data. */
export function FormBiodata({ jalur, field, pendaftar }: { jalur: { id: string; nama: string }[]; field: FieldPublik[]; pendaftar?: DataPendaftar }) {
  return (
    <FormAksi aksi={pendaftar ? ubahBiodata.bind(null, pendaftar.id) : tambahPendaftar} className="space-y-4">
      <Label teks="Jalur pendaftaran *">
        <select name="jalur_id" required defaultValue={pendaftar?.jalur_id ?? ""} className={kelasInput}>
          <option value="" disabled>Pilih jalur…</option>
          {jalur.map((j) => <option key={j.id} value={j.id}>{j.nama}</option>)}
        </select>
      </Label>
      <div className="grid gap-4 sm:grid-cols-2">
        {FIELD_INTI.map((f) => <InputInti key={f.nama} f={f} nilai={pendaftar?.[f.nama]} />)}
        {field.map((f) => <InputTambahan key={f.kunci} f={f} nilai={pendaftar?.data_tambahan?.[f.kunci]} />)}
      </div>
      <TombolKirim>{pendaftar ? "Simpan biodata" : "Simpan pendaftar"}</TombolKirim>
    </FormAksi>
  );
}
