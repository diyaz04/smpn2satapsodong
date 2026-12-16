import type { Metadata } from "next";
import { Bagian, JudulHalamanPublik } from "@/components/publik/umum";
import { CekStatus } from "./cek-status";

export const metadata: Metadata = { title: "Cek Status Pendaftaran", description: "Pantau status pendaftaran SPMB dengan nomor pendaftaran dan tanggal lahir." };

export default function HalamanStatus() {
  return (
    <>
      <JudulHalamanPublik eyebrow="SPMB" judul="Cek Status Pendaftaran" lead="Masukkan nomor pendaftaran dan tanggal lahir." />
      <Bagian abu>
        <CekStatus />
      </Bagian>
    </>
  );
}
