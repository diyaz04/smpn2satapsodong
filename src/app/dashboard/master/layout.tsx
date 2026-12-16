import { JudulHalaman } from "@/components/ui";
import { TabMaster } from "./tab";

export default function LayoutMaster({ children }: LayoutProps<"/dashboard/master">) {
  return (
    <>
      <JudulHalaman judul="Data Master" sub="Data dasar yang dipakai semua modul: tahun ajaran, kelas, mapel, dan kalender libur." />
      <TabMaster />
      {children}
    </>
  );
}
