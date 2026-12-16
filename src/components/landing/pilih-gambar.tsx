"use client";

import { useEffect, useRef, useState } from "react";
import cloudLoader from "@/lib/cloud-loader";
import { UnggahBerkas } from "@/components/unggah-berkas";
import type { JenisUnggah } from "@/lib/cloudinary/jenis";

/**
 * Pilih/ganti gambar di dalam formulir. File langsung diunggah ke Cloudinary;
 * yang ikut terkirim saat formulir disimpan hanya ID berkasnya.
 */
export function PilihGambar({
  name,
  label,
  catatan,
  awalId,
  awalUrl,
  jenis = "gambar_website",
}: {
  name: string;
  label: string;
  catatan?: string;
  awalId?: string | null;
  awalUrl?: string | null;
  jenis?: JenisUnggah;
}) {
  const [id, setId] = useState(awalId ?? "");
  const [url, setUrl] = useState(awalUrl ?? null);
  const akar = useRef<HTMLDivElement>(null);

  // Ikut kosong saat formulir di-reset (setelah berhasil menambah data baru).
  useEffect(() => {
    const form = akar.current?.closest("form");
    if (!form) return;
    const kosongkan = () => {
      setId("");
      setUrl(null);
    };
    form.addEventListener("reset", kosongkan);
    return () => form.removeEventListener("reset", kosongkan);
  }, []);

  return (
    <div ref={akar}>
      <span className="mb-1.5 block text-sm font-semibold">{label}</span>
      <input type="hidden" name={name} value={id} />
      <div className="flex flex-wrap items-start gap-4">
        {url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={cloudLoader({ src: url, width: 320 })} alt="" className="h-24 w-36 rounded-xl border border-line bg-paper object-contain" />
        ) : (
          <span className="grid h-24 w-36 place-items-center rounded-xl border border-dashed border-line text-xs text-muted">Belum ada gambar</span>
        )}
        <div className="space-y-2">
          <UnggahBerkas
            jenis={jenis}
            label={url ? "Ganti gambar" : "Pilih gambar"}
            onSelesai={(b) => {
              setId(b.id);
              setUrl(b.url);
            }}
          />
          {url ? (
            <button
              type="button"
              onClick={() => {
                setId("");
                setUrl(null);
              }}
              className="text-xs font-semibold text-alert hover:underline"
            >
              Hapus gambar
            </button>
          ) : null}
        </div>
      </div>
      {catatan ? <span className="mt-1 block text-xs text-muted">{catatan}</span> : null}
    </div>
  );
}
