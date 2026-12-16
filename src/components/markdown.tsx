import type { ReactNode } from "react";
import cloudLoader from "@/lib/cloud-loader";
import { POLA_TAUTAN } from "@/lib/teks";

// Penampil markdown sederhana & AMAN: tidak memakai innerHTML, hanya elemen React.
// Didukung: paragraf, # / ## / ### judul, **tebal**, *miring*, [teks](tautan),
// daftar (- atau 1.), kutipan (>), dan gambar ![ket](https://res.cloudinary.com/…).

const GAMBAR_AMAN = /^https:\/\/res\.cloudinary\.com\//;

function satuBaris(teks: string, kunci: string): ReactNode[] {
  const hasil: ReactNode[] = [];
  const re = /\*\*([^*]+)\*\*|\*([^*\s][^*]*)\*|\[([^\]]+)\]\(([^)\s]+)\)/g;
  let akhir = 0;
  let n = 0;
  for (let m = re.exec(teks); m; m = re.exec(teks)) {
    if (m.index > akhir) hasil.push(teks.slice(akhir, m.index));
    const k = `${kunci}-${n++}`;
    if (m[1] !== undefined) hasil.push(<strong key={k}>{m[1]}</strong>);
    else if (m[2] !== undefined) hasil.push(<em key={k}>{m[2]}</em>);
    else if (POLA_TAUTAN.test(m[4])) {
      const luar = /^https?:/i.test(m[4]);
      hasil.push(
        <a key={k} href={m[4]} className="font-semibold text-brand-700 underline underline-offset-2 hover:text-brand-900" {...(luar ? { target: "_blank", rel: "noopener noreferrer" } : {})}>
          {m[3]}
        </a>,
      );
    } else hasil.push(m[0]);
    akhir = m.index + m[0].length;
  }
  if (akhir < teks.length) hasil.push(teks.slice(akhir));
  return hasil;
}

function berbaris(baris: string[], kunci: string): ReactNode[] {
  return baris.flatMap((b, i) => (i === 0 ? satuBaris(b, `${kunci}-${i}`) : [<br key={`${kunci}-br${i}`} />, ...satuBaris(b, `${kunci}-${i}`)]));
}

type Blok =
  | { t: "p" | "q"; baris: string[] }
  | { t: "h2" | "h3"; teks: string }
  | { t: "ul" | "ol"; baris: string[] }
  | { t: "img"; alt: string; src: string };

function urai(teks: string): Blok[] {
  const blok: Blok[] = [];
  let p: string[] = [];
  const tutupP = () => {
    if (p.length) blok.push({ t: "p", baris: p });
    p = [];
  };
  for (const mentah of teks.replace(/\r/g, "").split("\n")) {
    const b = mentah.trimEnd();
    let m: RegExpMatchArray | null;
    if (!b.trim()) tutupP();
    else if ((m = b.match(/^(#{1,3})\s+(.+)$/))) {
      tutupP();
      blok.push({ t: m[1].length >= 3 ? "h3" : "h2", teks: m[2] });
    } else if ((m = b.match(/^!\[([^\]]*)\]\((\S+?)\)\s*$/)) && GAMBAR_AMAN.test(m[2])) {
      tutupP();
      blok.push({ t: "img", alt: m[1], src: m[2] });
    } else if ((m = b.match(/^[-*]\s+(.+)$/))) {
      tutupP();
      const akhir = blok[blok.length - 1];
      if (akhir?.t === "ul") akhir.baris.push(m[1]);
      else blok.push({ t: "ul", baris: [m[1]] });
    } else if ((m = b.match(/^\d+[.)]\s+(.+)$/))) {
      tutupP();
      const akhir = blok[blok.length - 1];
      if (akhir?.t === "ol") akhir.baris.push(m[1]);
      else blok.push({ t: "ol", baris: [m[1]] });
    } else if ((m = b.match(/^>\s?(.*)$/))) {
      tutupP();
      const akhir = blok[blok.length - 1];
      if (akhir?.t === "q") akhir.baris.push(m[1]);
      else blok.push({ t: "q", baris: [m[1]] });
    } else p.push(b.trim());
  }
  tutupP();
  return blok;
}

export function Markdown({ teks, className = "" }: { teks: string; className?: string }) {
  const daftar = urai(teks);
  if (!daftar.length) return null;
  return (
    <div className={`text-[1.05rem] leading-relaxed text-ink/90 ${className}`}>
      {daftar.map((b, i) => {
        const k = `b${i}`;
        switch (b.t) {
          case "h2":
            return <h2 key={k} className="mb-3 mt-8 text-2xl font-extrabold tracking-tight text-ink">{satuBaris(b.teks, k)}</h2>;
          case "h3":
            return <h3 key={k} className="mb-2 mt-6 text-xl font-bold text-ink">{satuBaris(b.teks, k)}</h3>;
          case "ul":
            return <ul key={k} className="mb-4 list-disc space-y-1.5 pl-6 marker:text-brand-600">{b.baris.map((x, j) => <li key={j}>{satuBaris(x, `${k}-${j}`)}</li>)}</ul>;
          case "ol":
            return <ol key={k} className="mb-4 list-decimal space-y-1.5 pl-6 marker:font-bold marker:text-brand-700">{b.baris.map((x, j) => <li key={j}>{satuBaris(x, `${k}-${j}`)}</li>)}</ol>;
          case "q":
            return <blockquote key={k} className="mb-4 border-l-4 border-gold bg-paper py-2 pl-4 pr-3 italic">{berbaris(b.baris, k)}</blockquote>;
          case "img":
            return (
              <figure key={k} className="my-6">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={cloudLoader({ src: b.src, width: 1200 })} alt={b.alt} loading="lazy" className="h-auto w-full rounded-2xl" />
                {b.alt ? <figcaption className="mt-2 text-center text-sm text-muted">{b.alt}</figcaption> : null}
              </figure>
            );
          default:
            return <p key={k} className="mb-4">{berbaris(b.baris, k)}</p>;
        }
      })}
    </div>
  );
}
