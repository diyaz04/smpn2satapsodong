import type { Metadata } from "next";
import { ShellPublik } from "@/components/publik/shell";
import { env } from "@/lib/env";
import { ambilLanding } from "@/lib/landing/publik";

export async function generateMetadata(): Promise<Metadata> {
  const { identitas: i } = await ambilLanding();
  const gambar = i.seo_gambar_url || i.logo_url || "/logo-512.png";
  const deskripsi = i.seo_deskripsi || `Website resmi ${i.nama}${i.kabupaten ? `, ${i.kabupaten}` : ""}. Informasi sekolah, berita, galeri, dan layanan.`;
  return {
    metadataBase: new URL(env.siteUrl),
    title: { default: i.nama, template: `%s · ${i.nama_singkat || i.nama}` },
    description: deskripsi,
    icons: { icon: i.logo_url || "/logo-128.png" },
    openGraph: { type: "website", locale: "id_ID", siteName: i.nama, title: i.nama, description: deskripsi, images: [gambar] },
    twitter: { card: "summary_large_image", title: i.nama, description: deskripsi, images: [gambar] },
  };
}

export default async function LayoutPublik({ children }: LayoutProps<"/">) {
  const data = await ambilLanding();
  return <ShellPublik data={data}>{children}</ShellPublik>;
}
