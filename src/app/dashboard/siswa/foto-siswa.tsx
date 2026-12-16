"use client";

import { useState } from "react";
import { UnggahBerkas } from "@/components/unggah-berkas";

/** Foto siswa bersifat privat: dilihat lewat tautan sementara yang dibuat server. */
export function FotoSiswa({ siswaId, awalId, bisaKelola }: { siswaId: string | null; awalId: string | null; bisaKelola: boolean }) {
  const [id, setId] = useState(awalId ?? "");
  const [baruDiunggah, setBaru] = useState(false);
  const bisaTampil = Boolean(siswaId && id && id === awalId);

  return (
    <div className="space-y-3">
      <input type="hidden" name="foto_berkas_id" value={id} />
      {bisaTampil ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={`/dashboard/siswa/${siswaId}/foto`} alt="Foto siswa" className="h-40 w-32 rounded-xl border border-line bg-paper object-cover" />
      ) : (
        <span className="grid h-40 w-32 place-items-center rounded-xl border border-dashed border-line px-2 text-center text-xs text-muted">
          {baruDiunggah ? "Foto terunggah ✓ Simpan untuk menerapkan" : "Belum ada foto"}
        </span>
      )}
      {bisaKelola ? (
        <div className="space-y-2">
          <UnggahBerkas jenis="foto_siswa" label={id ? "Ganti foto" : "Pilih foto"} onSelesai={(b) => { setId(b.id); setBaru(true); }} />
          {id ? <button type="button" onClick={() => { setId(""); setBaru(false); }} className="text-xs font-semibold text-alert hover:underline">Hapus foto</button> : null}
          <p className="text-xs text-muted">Foto ukuran 3×4, latar polos. Disimpan privat.</p>
        </div>
      ) : null}
    </div>
  );
}
