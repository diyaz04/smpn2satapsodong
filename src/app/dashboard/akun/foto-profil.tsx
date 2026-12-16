"use client";

import { useState } from "react";
import { UnggahBerkas } from "@/components/unggah-berkas";
import { gantiFoto } from "./actions";

export function FotoProfil({ fotoUrl, inisial }: { fotoUrl: string | null; inisial: string }) {
  const [pesan, setPesan] = useState<string | null>(null);
  return (
    <div className="flex items-center gap-5">
      {fotoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={fotoUrl} alt="Foto profil" className="size-24 rounded-2xl object-cover" />
      ) : (
        <span className="grid size-24 place-items-center rounded-2xl bg-brand-800 text-2xl font-bold text-white">{inisial}</span>
      )}
      <div>
        <UnggahBerkas
          jenis="foto_profil"
          label="Ganti foto"
          onSelesai={async (b) => {
            const h = await gantiFoto(b.id);
            setPesan(h?.pesan ?? null);
          }}
        />
        {pesan ? <p className="mt-1 text-xs font-medium text-brand-700">{pesan}</p> : null}
      </div>
    </div>
  );
}
