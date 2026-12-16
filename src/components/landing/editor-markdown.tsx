"use client";

import { useRef, useState } from "react";
import { kelasInput } from "@/components/form";
import { Markdown } from "@/components/markdown";
import { UnggahBerkas } from "@/components/unggah-berkas";

const tombol = "rounded-lg border border-line bg-white px-2.5 py-1 text-xs font-bold hover:bg-paper";

/** Kotak tulis dengan tombol format (tebal, miring, judul, daftar, tautan, gambar) dan pratinjau. */
export function EditorMarkdown({
  name,
  defaultValue = "",
  rows = 10,
  bolehGambar = false,
  maks,
}: {
  name: string;
  defaultValue?: string;
  rows?: number;
  bolehGambar?: boolean;
  maks?: number;
}) {
  const [nilai, setNilai] = useState(defaultValue);
  const [pratinjau, setPratinjau] = useState(false);
  const ref = useRef<HTMLTextAreaElement>(null);

  function setelahUbah(baru: string, mulai: number, akhir: number) {
    setNilai(baru);
    requestAnimationFrame(() => {
      ref.current?.focus();
      ref.current?.setSelectionRange(mulai, akhir);
    });
  }

  function bungkus(awal: string, akhir: string, contoh: string) {
    const el = ref.current;
    if (!el) return;
    const s = el.selectionStart;
    const e = el.selectionEnd;
    const pilih = nilai.slice(s, e) || contoh;
    setelahUbah(nilai.slice(0, s) + awal + pilih + akhir + nilai.slice(e), s + awal.length, s + awal.length + pilih.length);
  }

  function awalan(prefix: string) {
    const el = ref.current;
    if (!el) return;
    const s = nilai.lastIndexOf("\n", el.selectionStart - 1) + 1;
    const eAkhir = nilai.indexOf("\n", el.selectionEnd);
    const e = eAkhir === -1 ? nilai.length : eAkhir;
    const baru = nilai.slice(s, e).split("\n").map((b) => prefix + b.replace(/^(#{1,3}\s+|[-*]\s+|>\s?)/, "")).join("\n");
    setelahUbah(nilai.slice(0, s) + baru + nilai.slice(e), s, s + baru.length);
  }

  function sisipTautan() {
    const url = prompt("Alamat tautan (diawali https://)");
    if (!url) return;
    bungkus("[", `](${url.trim()})`, "teks tautan");
  }

  function sisipGambar(url: string) {
    const el = ref.current;
    const pos = el ? el.selectionEnd : nilai.length;
    const sisip = `\n\n![](${url})\n\n`;
    setelahUbah(nilai.slice(0, pos) + sisip + nilai.slice(pos), pos + sisip.length, pos + sisip.length);
  }

  return (
    <div>
      <div className="mb-2 flex flex-wrap items-center gap-1.5">
        <button type="button" className={tombol} onClick={() => bungkus("**", "**", "teks tebal")} title="Tebal"><b>B</b></button>
        <button type="button" className={tombol} onClick={() => bungkus("*", "*", "teks miring")} title="Miring"><i>I</i></button>
        <button type="button" className={tombol} onClick={() => awalan("## ")} title="Judul bagian">H2</button>
        <button type="button" className={tombol} onClick={() => awalan("### ")} title="Sub-judul">H3</button>
        <button type="button" className={tombol} onClick={() => awalan("- ")} title="Daftar">• Daftar</button>
        <button type="button" className={tombol} onClick={() => awalan("> ")} title="Kutipan">❝ Kutipan</button>
        <button type="button" className={tombol} onClick={sisipTautan} title="Tautan">🔗 Tautan</button>
        <button type="button" onClick={() => setPratinjau((v) => !v)} className={`${tombol} ml-auto ${pratinjau ? "bg-brand-800 text-white hover:bg-brand-700" : ""}`}>
          {pratinjau ? "Kembali menulis" : "Pratinjau"}
        </button>
      </div>
      <textarea
        ref={ref}
        name={name}
        value={nilai}
        onChange={(e) => setNilai(e.target.value)}
        rows={rows}
        maxLength={maks}
        className={`${kelasInput} font-mono leading-relaxed ${pratinjau ? "sr-only" : ""}`}
        tabIndex={pratinjau ? -1 : 0}
      />
      {pratinjau ? (
        <div className="min-h-32 rounded-xl border border-line bg-white p-4">
          {nilai.trim() ? <Markdown teks={nilai} /> : <p className="text-sm text-muted">Belum ada isi.</p>}
        </div>
      ) : null}
      {bolehGambar && !pratinjau ? (
        <div className="mt-3">
          <UnggahBerkas jenis="gambar_website" label="Sisipkan gambar ke tulisan" onSelesai={(b) => { if (b.url) sisipGambar(b.url); }} />
        </div>
      ) : null}
      {maks ? <p className="mt-1 text-right text-xs text-muted">{nilai.length} / {maks}</p> : null}
    </div>
  );
}
