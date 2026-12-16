import { Suspense } from "react";
import { TabHalaman } from "@/components/dashboard/tab";
import { punya, wajibLogin } from "@/lib/auth";

async function TabPelanggaran() {
  const p = await wajibLogin();
  const tab = [
    punya(p, "pelanggaran.input", "pelanggaran.input_kelas", "pelanggaran.kelola", "pelanggaran.atur") && { href: "/dashboard/pelanggaran", label: "Input Pelanggaran", tepat: true },
    punya(p, "pelanggaran.kelola", "pelanggaran.atur") && { href: "/dashboard/pelanggaran/kasus", label: "Kasus & Surat" },
    { href: "/dashboard/pelanggaran/prestasi", label: "Prestasi" },
    { href: "/dashboard/pelanggaran/rekap", label: "Rekap" },
    punya(p, "pelanggaran.atur") && { href: "/dashboard/pelanggaran/pengaturan", label: "Pengaturan" },
  ].filter(Boolean) as { href: string; label: string; tepat?: boolean }[];
  return <TabHalaman tab={tab} />;
}

export default function LayoutPelanggaran({ children }: LayoutProps<"/dashboard/pelanggaran">) {
  return (
    <>
      <Suspense fallback={null}><TabPelanggaran /></Suspense>
      {children}
    </>
  );
}
