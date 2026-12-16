import { Suspense } from "react";
import { TabHalaman } from "@/components/dashboard/tab";
import { punya, wajibLogin } from "@/lib/auth";

async function TabNilai() {
  const p = await wajibLogin();
  const tab = [
    punya(p, "nilai.input", "nilai.kunci") && { href: "/dashboard/nilai", label: "Input Nilai", tepat: true },
    punya(p, "nilai.lihat_kelas", "nilai.lihat_semua") && { href: "/dashboard/nilai/leger", label: "Leger Kelas" },
    punya(p, "nilai.kunci") && { href: "/dashboard/nilai/pengaturan", label: "KKM & Kunci" },
  ].filter(Boolean) as { href: string; label: string; tepat?: boolean }[];
  return <TabHalaman tab={tab} />;
}

export default function LayoutNilai({ children }: LayoutProps<"/dashboard/nilai">) {
  return (
    <>
      <Suspense fallback={null}><TabNilai /></Suspense>
      {children}
    </>
  );
}
