import type { MetadataRoute } from "next";
import { env } from "@/lib/env";
import { daftarAlbum, beritaTerbaru } from "@/lib/landing/publik";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [berita, album] = await Promise.all([beritaTerbaru(12), daftarAlbum()]);
  const u = (p: string) => `${env.siteUrl}${p}`;
  return [
    { url: u("/"), changeFrequency: "weekly", priority: 1 },
    { url: u("/profil"), changeFrequency: "monthly", priority: 0.7 },
    { url: u("/berita"), changeFrequency: "daily", priority: 0.8 },
    { url: u("/galeri"), changeFrequency: "weekly", priority: 0.6 },
    { url: u("/spmb"), changeFrequency: "weekly", priority: 0.7 },
    { url: u("/spmb/status"), changeFrequency: "monthly", priority: 0.3 },
    { url: u("/kontak"), changeFrequency: "yearly", priority: 0.5 },
    ...berita.map((b) => ({ url: u(`/berita/${b.slug}`), lastModified: b.tanggal_terbit, priority: 0.6 })),
    ...album.map((a) => ({ url: u(`/galeri/${a.slug}`), lastModified: a.tanggal, priority: 0.4 })),
  ];
}
