import { Suspense } from "react";
import { TabHalaman } from "@/components/dashboard/tab";

export default function LayoutSpmb({ children }: LayoutProps<"/dashboard/spmb">) {
  return (
    <>
      <Suspense fallback={null}>
        <TabHalaman
          tab={[
            { href: "/dashboard/spmb", label: "Pendaftar", tepat: true, juga: ["/dashboard/spmb/baru"] },
            { href: "/dashboard/spmb/seleksi", label: "Seleksi & Pengumuman" },
            { href: "/dashboard/spmb/pengaturan", label: "Pengaturan" },
            { href: "/dashboard/spmb/jalur", label: "Jalur & Berkas" },
            { href: "/dashboard/spmb/isian", label: "Isian Tambahan" },
          ]}
        />
      </Suspense>
      {children}
    </>
  );
}
