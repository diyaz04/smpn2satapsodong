import type { ReactNode } from "react";
import type { LandingSnap } from "@/lib/landing/tipe";
import { FooterPublik } from "./footer";
import { HeaderPublik } from "./header";

/** Kerangka halaman publik: header, isi, footer. */
export function ShellPublik({ data, children }: { data: LandingSnap; children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col bg-white">
      <a href="#isi" className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-gold focus:px-4 focus:py-2 focus:font-bold">
        Lewati ke isi
      </a>
      <HeaderPublik identitas={data.identitas} menu={data.menu} header={data.header} />
      <main id="isi" className="flex-1">{children}</main>
      <FooterPublik identitas={data.identitas} menu={data.menu} />
    </div>
  );
}
