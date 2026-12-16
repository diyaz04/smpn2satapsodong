import type { Metadata } from "next";
import { KontakIsi } from "@/components/publik/kontak";
import { Bagian, JudulHalamanPublik } from "@/components/publik/umum";
import { ambilLanding } from "@/lib/landing/publik";

export const metadata: Metadata = { title: "Kontak", description: "Alamat, kontak, dan lokasi sekolah." };

export default async function Kontak() {
  const { identitas } = await ambilLanding();
  return (
    <>
      <JudulHalamanPublik eyebrow="Kontak" judul="Kunjungi & hubungi kami" lead={identitas.nama} />
      <Bagian>
        <KontakIsi identitas={identitas} />
      </Bagian>
    </>
  );
}
