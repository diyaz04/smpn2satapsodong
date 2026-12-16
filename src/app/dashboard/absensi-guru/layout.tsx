import { Suspense } from "react";
import { TabHalaman } from "@/components/dashboard/tab";
import { punya, wajibLogin } from "@/lib/auth";

async function TabAbsensi() {
  const p = await wajibLogin();
  const tab = [
    punya(p, "absensi_guru.absen") && { href: "/dashboard/absensi-guru", label: "Absen Saya", tepat: true, juga: ["/dashboard/absensi-guru/absen"] },
    punya(p, "absensi_guru.absen") && { href: "/dashboard/absensi-guru/izin", label: "Izin & Sakit" },
    punya(p, "absensi_guru.rekap", "absensi_guru.atur") && { href: "/dashboard/absensi-guru/hari-ini", label: "Hari Ini" },
    punya(p, "absensi_guru.rekap", "absensi_guru.atur") && { href: "/dashboard/absensi-guru/rekap", label: "Rekap" },
    punya(p, "absensi_guru.setujui") && { href: "/dashboard/absensi-guru/persetujuan", label: "Persetujuan" },
    punya(p, "absensi_guru.atur") && { href: "/dashboard/absensi-guru/kiosk", label: "Layar QR (Kiosk)" },
    punya(p, "absensi_guru.atur") && { href: "/dashboard/absensi-guru/pengaturan", label: "Pengaturan" },
  ].filter(Boolean) as { href: string; label: string; tepat?: boolean; juga?: string[] }[];
  return <TabHalaman tab={tab} />;
}

export default function LayoutAbsensiGuru({ children }: LayoutProps<"/dashboard/absensi-guru">) {
  return (
    <>
      <Suspense fallback={null}>
        <TabAbsensi />
      </Suspense>
      {children}
    </>
  );
}
