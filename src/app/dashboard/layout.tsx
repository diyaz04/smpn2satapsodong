import type { Metadata } from "next";
import { Suspense } from "react";
import { Kerangka, KerangkaMemuat } from "@/components/dashboard/kerangka";
import { NAMA_PERAN, wajibLogin } from "@/lib/auth";
import { menuUntuk } from "@/lib/menu";

export const metadata: Metadata = {
  title: { default: "Dashboard", template: "%s · Dashboard SMPN Satap 2 Sodonghilir" },
  robots: { index: false, follow: false },
};

// Seluruh dashboard bergantung pada sesi login, jadi tidak ada tampilan statis yang berarti.
export const instant = false;

async function KerangkaPengguna({ children }: { children: React.ReactNode }) {
  const p = await wajibLogin();
  const keterangan = NAMA_PERAN[p.peran] + (p.waliKelas ? " · Wali Kelas" : "");
  return (
    <Kerangka menu={menuUntuk(p.peran, p.izin)} nama={p.nama} keteranganPeran={keterangan} fotoUrl={p.fotoUrl}>
      {children}
    </Kerangka>
  );
}

export default function LayoutDashboard({ children }: LayoutProps<"/dashboard">) {
  return (
    <Suspense fallback={<KerangkaMemuat />}>
      <KerangkaPengguna>{children}</KerangkaPengguna>
    </Suspense>
  );
}
