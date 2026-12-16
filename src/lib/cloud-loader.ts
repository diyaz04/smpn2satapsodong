// Pemuat gambar next/image: gambar Cloudinary diubah ukurannya oleh Cloudinary sendiri
// (hemat kuota optimasi gambar Vercel). Gambar lokal (public/) dipakai apa adanya.
export default function cloudLoader({ src, width }: { src: string; width: number; quality?: number }) {
  const m = src.match(/^(https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\/)(?!f_|w_|c_|q_)(.+)$/);
  if (!m) return src;
  return `${m[1]}f_auto,q_auto,c_limit,w_${width}/${m[2]}`;
}
