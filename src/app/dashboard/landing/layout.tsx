import { TabHalaman } from "@/components/dashboard/tab";
import { JudulHalaman } from "@/components/ui";

export default function LayoutLanding({ children }: LayoutProps<"/dashboard/landing">) {
  return (
    <>
      <JudulHalaman judul="Konfigurasi Landing Page" sub="Atur tampilan website sekolah. Perubahan disimpan sebagai draf dan baru tayang setelah diterbitkan." />
      <TabHalaman
        tab={[
          { href: "/dashboard/landing", label: "Bagian Beranda", tepat: true, juga: ["/dashboard/landing/bagian"] },
          { href: "/dashboard/landing/identitas", label: "Identitas Sekolah" },
          { href: "/dashboard/landing/menu", label: "Menu & Header" },
          { href: "/dashboard/landing/profil", label: "Halaman Profil" },
        ]}
      />
      {children}
    </>
  );
}
