"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export function TabHalaman({ tab }: { tab: { href: string; label: string; tepat?: boolean; juga?: string[] }[] }) {
  const path = usePathname();
  return (
    <nav className="mb-6 flex gap-1 overflow-x-auto rounded-2xl border border-line bg-white p-1">
      {tab.map((t) => {
        const aktif = (t.tepat ? path === t.href : path.startsWith(t.href)) || Boolean(t.juga?.some((j) => path.startsWith(j)));
        return (
          <Link
            key={t.href}
            href={t.href}
            className={`whitespace-nowrap rounded-xl px-4 py-2 text-sm font-semibold transition ${aktif ? "bg-brand-800 text-white" : "text-muted hover:bg-paper"}`}
          >
            {t.label}
          </Link>
        );
      })}
    </nav>
  );
}
