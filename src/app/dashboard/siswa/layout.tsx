import { Suspense } from "react";
import { TabHalaman } from "@/components/dashboard/tab";
import { punya, penggunaSaatIni } from "@/lib/auth";

async function Tab() {
  const p = await penggunaSaatIni();
  if (!p || !punya(p, "siswa.kelola")) return null;
  return (
    <TabHalaman
      tab={[
        { href: "/dashboard/siswa", label: "Daftar Siswa", tepat: true, juga: ["/dashboard/siswa/baru"] },
        { href: "/dashboard/siswa/kelas", label: "Pembagian Kelas" },
        { href: "/dashboard/siswa/naik", label: "Naik Kelas & Kelulusan" },
        { href: "/dashboard/siswa/impor", label: "Impor Excel" },
      ]}
    />
  );
}

export default function LayoutSiswa({ children }: LayoutProps<"/dashboard/siswa">) {
  return (
    <>
      <Suspense fallback={null}>
        <Tab />
      </Suspense>
      {children}
    </>
  );
}
