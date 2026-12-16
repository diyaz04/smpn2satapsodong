import { TabHalaman } from "@/components/dashboard/tab";
import { JudulHalaman } from "@/components/ui";

export default function LayoutJadwal({ children }: LayoutProps<"/dashboard/jadwal">) {
  return (
    <>
      <JudulHalaman judul="Jadwal Guru" sub="Jadwal mengajar & jam kerja tiap guru. Jam datang wajib untuk absensi mengikuti jadwal pertama di hari itu." />
      <TabHalaman
        tab={[
          { href: "/dashboard/jadwal", label: "Per Guru", tepat: true },
          { href: "/dashboard/jadwal/kelas", label: "Per Kelas" },
          { href: "/dashboard/jadwal/pengganti", label: "Guru Pengganti" },
        ]}
      />
      {children}
    </>
  );
}
