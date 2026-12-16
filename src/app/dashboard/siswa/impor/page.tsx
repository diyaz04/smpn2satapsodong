import type { Metadata } from "next";
import { ImporExcel } from "@/components/dashboard/impor-excel";
import { Kartu } from "@/components/ui";
import { wajibIzin } from "@/lib/auth";
import { imporSiswa, pratinjauImporSiswa } from "../actions";

export const metadata: Metadata = { title: "Impor Siswa" };

export default async function ImporSiswaHalaman() {
  await wajibIzin("siswa.kelola");
  return (
    <div className="space-y-5">
      <Kartu judul="Langkah">
        <ol className="list-decimal space-y-1 pl-5 text-sm text-muted">
          <li>Di Dapodik, unduh <b className="text-ink">Daftar Peserta Didik</b> (Excel). Atau pakai template dari tombol di bawah.</li>
          <li>Pilih file .xlsx, lalu klik <b className="text-ink">Baca & pratinjau</b>. Periksa baris bermasalah.</li>
          <li>Jika sudah sesuai, klik <b className="text-ink">Impor</b>. Siswa yang sudah ada (NISN/NIK/NIPD sama) diperbarui, bukan digandakan.</li>
        </ol>
      </Kartu>
      <Kartu>
        <ImporExcel
          pratinjau={pratinjauImporSiswa}
          impor={imporSiswa}
          templateHref="/dashboard/siswa/template"
          satuan="siswa"
          opsi={[{ kunci: "tetapkan_kelas", label: "Masukkan siswa ke kelas sesuai kolom “Rombel” (tahun ajaran aktif)", awal: true }]}
        />
      </Kartu>
    </div>
  );
}
