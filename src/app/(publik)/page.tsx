import { Beranda } from "@/components/publik/beranda";
import { env } from "@/lib/env";
import { ambilLanding } from "@/lib/landing/publik";

export default async function Home() {
  const data = await ambilLanding();
  const i = data.identitas;
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "School",
    name: i.nama,
    url: env.siteUrl,
    logo: i.logo_url || `${env.siteUrl}/logo-512.png`,
    ...(i.telepon ? { telephone: i.telepon } : {}),
    ...(i.email ? { email: i.email } : {}),
    address: { "@type": "PostalAddress", streetAddress: i.alamat, addressLocality: i.kecamatan, addressRegion: i.provinsi, addressCountry: "ID" },
  };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <Beranda data={data} />
    </>
  );
}
