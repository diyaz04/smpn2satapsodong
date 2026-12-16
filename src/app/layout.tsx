import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import { DaftarSw } from "@/components/daftar-sw";
import "./globals.css";

const jakarta = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
});

// Nanti diambil dari menu Konfigurasi Landing Page (Tahap 2).
export const metadata: Metadata = {
  title: {
    default: "SMP Negeri Satu Atap 2 Sodonghilir",
    template: "%s · SMPN Satu Atap 2 Sodonghilir",
  },
  description:
    "Website resmi SMP Negeri Satu Atap 2 Sodonghilir, Kabupaten Tasikmalaya.",
  icons: { icon: "/logo-128.png", apple: "/icon-192.png" },
  appleWebApp: { capable: true, title: "SMPN Satap 2", statusBarStyle: "default" },
};

export const viewport: Viewport = { themeColor: "#155238" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="id" className={`${jakarta.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col font-sans">
        {children}
        <DaftarSw />
      </body>
    </html>
  );
}
