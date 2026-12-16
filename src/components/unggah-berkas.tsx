"use client";

import { useRef, useState } from "react";
import { Ikon } from "@/components/ikon";
import { aturan, type JenisUnggah } from "@/lib/cloudinary/jenis";
import { mintaTandaTangan, simpanBerkas, type BerkasTersimpan } from "@/lib/berkas/actions";

/** Kecilkan foto di browser (canvas → WebP) sebelum diunggah. */
async function kompres(file: File, sisiMaks: number, kualitas: number): Promise<File> {
  if (!file.type.startsWith("image/")) return file;
  const bmp = await createImageBitmap(file);
  const skala = Math.min(1, sisiMaks / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bmp.width * skala);
  canvas.height = Math.round(bmp.height * skala);
  canvas.getContext("2d")!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  bmp.close();
  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/webp", kualitas));
  if (!blob || blob.size >= file.size) return file;
  return new File([blob], file.name.replace(/\.\w+$/, "") + ".webp", { type: "image/webp" });
}

/**
 * Tombol unggah: file dikirim LANGSUNG dari browser ke Cloudinary dengan tanda tangan
 * dari server (tidak lewat server Vercel, jadi tidak kena batas 4,5 MB), lalu dicatat.
 */
export type AksiUnggah = {
  minta: (jenis: string) => Promise<{ url: string; fields: Record<string, string> }>;
  simpan: (jenis: string, u: { public_id: string; resource_type: string; type: string; original_filename?: string }) => Promise<BerkasTersimpan>;
};

export function UnggahBerkas({
  jenis,
  label = "Pilih berkas",
  banyak = false,
  onSelesai,
  aksi,
  kamera = false,
}: {
  jenis: JenisUnggah;
  /** Buka kamera depan langsung (selfie) di HP. */
  kamera?: boolean;
  label?: string;
  /** Boleh memilih beberapa berkas sekaligus (diunggah satu per satu). */
  banyak?: boolean;
  onSelesai: (b: BerkasTersimpan) => void | Promise<void>;
  /** Pengganti aksi bawaan (yang mewajibkan login), mis. untuk formulir pendaftaran publik. */
  aksi?: AksiUnggah;
}) {
  const minta = aksi?.minta ?? mintaTandaTangan;
  const simpan = aksi?.simpan ?? simpanBerkas;
  const a = aturan(jenis)!;
  const input = useRef<HTMLInputElement>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function proses(fileAsli: File, posisi = "") {
    setError(null);
    try {
      setStatus(`Menyiapkan${posisi}…`);
      const file = a.kompres ? await kompres(fileAsli, a.kompres.sisiMaks, a.kompres.kualitas) : fileAsli;
      if (file.size > a.maksMB * 1024 * 1024) throw new Error(`Ukuran maksimal ${a.maksMB} MB.`);

      const { url, fields } = await minta(jenis);
      const fd = new FormData();
      for (const [k, v] of Object.entries(fields)) fd.append(k, v);
      fd.append("file", file);

      setStatus(`Mengunggah${posisi}…`);
      const res = await fetch(url, { method: "POST", body: fd });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error?.message ?? "Unggah gagal.");

      setStatus(`Menyimpan${posisi}…`);
      const b = await simpan(jenis, {
        public_id: json.public_id,
        resource_type: json.resource_type,
        type: json.type,
        original_filename: fileAsli.name,
      });
      await onSelesai(b);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unggah gagal.");
      return false;
    }
    return true;
  }

  async function prosesSemua(daftar: File[]) {
    for (const [i, f] of daftar.entries()) {
      const lanjut = await proses(f, daftar.length > 1 ? ` ${i + 1}/${daftar.length}` : "");
      if (!lanjut) break;
    }
    setStatus(null);
    if (input.current) input.current.value = "";
  }

  return (
    <div>
      <input
        ref={input}
        type="file"
        accept={a.accept}
        multiple={banyak}
        {...(kamera ? { capture: "user" as const } : {})}
        className="hidden"
        onChange={(e) => e.target.files?.length && prosesSemua([...e.target.files])}
      />
      <button
        type="button"
        disabled={Boolean(status)}
        onClick={() => input.current?.click()}
        className="inline-flex items-center gap-2 rounded-xl border border-line bg-white px-4 py-2.5 text-sm font-semibold hover:bg-paper disabled:opacity-60"
      >
        <Ikon nama="unggah" className="size-4" />
        {status ?? label}
      </button>
      <p className="mt-1 text-xs text-muted">
        {a.formats.filter((f) => f !== "jpeg").join(", ").toUpperCase()} · maks {a.maksMB} MB
      </p>
      {error ? <p className="mt-1 text-xs font-medium text-alert">{error}</p> : null}
    </div>
  );
}
