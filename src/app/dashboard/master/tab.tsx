"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const TAB = [
  { href: "/dashboard/master/tahun-ajaran", label: "Tahun Ajaran & Semester" },
  { href: "/dashboard/master/kelas", label: "Kelas & Wali Kelas" },
  { href: "/dashboard/master/mapel", label: "Mata Pelajaran" },
  { href: "/dashboard/master/hari-libur", label: "Hari Libur" },
];

export function TabMaster() {
  const path = usePathname();
  return (
    <nav className="mb-6 flex gap-1 overflow-x-auto rounded-2xl border border-line bg-white p-1">
      {TAB.map((t) => (
        <Link
          key={t.href}
          href={t.href}
          className={`whitespace-nowrap rounded-xl px-4 py-2 text-sm font-semibold transition ${
            path.startsWith(t.href) ? "bg-brand-800 text-white" : "text-muted hover:bg-paper"
          }`}
        >
          {t.label}
        </Link>
      ))}
    </nav>
  );
}
