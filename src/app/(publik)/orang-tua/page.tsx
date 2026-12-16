import type { Metadata } from "next";
import { Suspense } from "react";
import { Bagian, JudulHalamanPublik } from "@/components/publik/umum";
import { ambilPortal } from "@/lib/portal/data";
import { sesiSiswaId } from "@/lib/portal/sesi";
import { FormMasuk } from "./form-masuk";
import { TampilanPortal } from "./tampilan";

export const metadata: Metadata = {
  title: "Cek Perkembangan Siswa",
  description: "Portal orang tua: lihat absensi, nilai, dan catatan kedisiplinan anak.",
  robots: { index: false, follow: false },
};

async function Isi({ searchParams }: { searchParams: Promise<{ bulan?: string }> }) {
  const sp = await searchParams;
  const id = await sesiSiswaId();
  const data = id ? await ambilPortal(id, sp.bulan) : null;
  return data ? <TampilanPortal d={data} /> : <FormMasuk />;
}

export default function HalamanOrangTua({ searchParams }: PageProps<"/orang-tua">) {
  return (
    <>
      <JudulHalamanPublik eyebrow="Orang Tua / Wali" judul="Cek Perkembangan Siswa" lead="Masukkan NISN dan tanggal lahir anak untuk melihat absensi, nilai, serta catatan kedisiplinan." />
      <Bagian abu>
        <Suspense fallback={<p className="text-center text-muted">Memuat…</p>}>
          <Isi searchParams={searchParams} />
        </Suspense>
      </Bagian>
    </>
  );
}
