"use client";

import { useState, useTransition } from "react";
import { Pesan } from "@/components/form";
import { UnggahBerkas } from "@/components/unggah-berkas";
import { tambahFoto } from "./actions";

/** Unggah banyak foto sekaligus ke satu album. */
export function UnggahFoto({ albumId }: { albumId: string }) {
  const [galat, setGalat] = useState<string | null>(null);
  const [, mulai] = useTransition();
  return (
    <div>
      <UnggahBerkas
        jenis="gambar_website"
        banyak
        label="Pilih foto (boleh banyak)"
        onSelesai={(b) =>
          new Promise<void>((selesai) =>
            mulai(async () => {
              const h = await tambahFoto(albumId, b.id);
              setGalat(h && !h.ok ? h.pesan : null);
              selesai();
            }),
          )
        }
      />
      {galat ? <div className="mt-2"><Pesan hasil={{ ok: false, pesan: galat }} /></div> : null}
    </div>
  );
}
