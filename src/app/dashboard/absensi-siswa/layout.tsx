import { Suspense } from "react";
import { TabHalaman } from "@/components/dashboard/tab";
import { punya, wajibLogin } from "@/lib/auth";

async function TabSiswa() {
  const p = await wajibLogin();
  const tab = [
    punya(p, "absensi_siswa.wali", "absensi_siswa.rekap", "absensi_siswa.atur", "absensi_siswa.piket") && { href: "/dashboard/absensi-siswa", label: "Kelas Saya", tepat: true },
    punya(p, "absensi_siswa.piket", "absensi_siswa.atur") && { href: "/dashboard/absensi-siswa/scanner", label: "Scanner Gerbang" },
    punya(p, "absensi_siswa.piket", "absensi_siswa.atur") && { href: "/dashboard/absensi-siswa/piket", label: "Piket (Terlambat)" },
    punya(p, "absensi_siswa.wali", "absensi_siswa.rekap", "absensi_siswa.atur") && { href: "/dashboard/absensi-siswa/rekap", label: "Rekap" },
    punya(p, "absensi_siswa.atur") && { href: "/dashboard/absensi-siswa/kartu", label: "Kartu Siswa" },
    punya(p, "absensi_siswa.atur") && { href: "/dashboard/absensi-siswa/pengaturan", label: "Pengaturan" },
  ].filter(Boolean) as { href: string; label: string; tepat?: boolean }[];
  return <TabHalaman tab={tab} />;
}

export default function LayoutAbsensiSiswa({ children }: LayoutProps<"/dashboard/absensi-siswa">) {
  return (
    <>
      <Suspense fallback={null}><TabSiswa /></Suspense>
      {children}
    </>
  );
}
