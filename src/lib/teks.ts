// Fungsi teks kecil yang dipakai di banyak tempat (aman dipakai di server maupun browser).

export function slugify(teks: string, maks = 80) {
  const s = teks
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return (s || "tanpa-judul").slice(0, maks).replace(/-+$/g, "");
}

/** Hanya tautan aman: /halaman, #bagian, http(s)://, mailto:, tel:. Menolak javascript: dan //host. */
export const POLA_TAUTAN = /^(\/(?!\/)[^\s]*|#[\w-]*|https?:\/\/[^\s]+|mailto:[^\s]+|tel:[+\d\s-]+)$/i;
export const tautanAman = (u: string) => POLA_TAUTAN.test(u.trim());

/** Ambil ID video YouTube (11 karakter) dari berbagai bentuk tautan. */
export function youtubeId(masukan: string): string | null {
  const t = masukan.trim();
  if (/^[A-Za-z0-9_-]{11}$/.test(t)) return t;
  const m = t.match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/);
  return m ? m[1] : null;
}

export function potong(teks: string, maks: number) {
  const t = teks.replace(/\s+/g, " ").trim();
  return t.length > maks ? t.slice(0, maks - 1).trimEnd() + "…" : t;
}

/** Buang tanda markdown untuk dipakai sebagai ringkasan / deskripsi SEO. */
export function teksPolos(md: string) {
  return md
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/[*#>_`-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const WIB = "Asia/Jakarta";
export const tglPanjang = (iso: string) =>
  new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "long", year: "numeric", timeZone: WIB }).format(new Date(iso));
export const tglPendek = (iso: string) =>
  new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric", timeZone: WIB }).format(new Date(iso));
export const tglWaktu = (iso: string) =>
  new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short", timeZone: WIB }).format(new Date(iso));

/** ISO → nilai input datetime-local (waktu WIB). */
export function keInputWaktu(iso: string | null) {
  if (!iso) return "";
  const p = new Intl.DateTimeFormat("sv-SE", { timeZone: WIB, dateStyle: "short", timeStyle: "short" }).format(new Date(iso));
  return p.replace(" ", "T");
}
/** Nilai input datetime-local (anggap WIB) → ISO UTC. */
export function dariInputWaktu(v: string) {
  return /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(v) ? new Date(`${v}:00+07:00`).toISOString() : null;
}
