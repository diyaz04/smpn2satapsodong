import type { Metadata } from "next";
import { JudulHalaman, Kartu, Kosong, Lencana, Tabel, sel } from "@/components/ui";
import { TombolKonfirmasi } from "@/components/form";
import { punya, wajibIzin } from "@/lib/auth";
import { supabaseServer } from "@/lib/supabase/server";
import { waktuWib } from "@/lib/absensi/hitung";
import { NAMA_TINGKAT } from "@/lib/pelanggaran/inti";
import { tglPanjang } from "@/lib/teks";
import { hapusPrestasi } from "../actions";
import { FormPrestasi } from "./form-prestasi";

export const metadata: Metadata = { title: "Prestasi Siswa" };

export default async function Prestasi() {
  const p = await wajibIzin("pelanggaran.input", "pelanggaran.input_kelas", "pelanggaran.kelola", "pelanggaran.atur", "pelanggaran.lihat");
  const db = await supabaseServer();
  const { data } = await db.from("prestasi").select("id, tanggal, nama, tingkat, peringkat, catatan, siswa:siswa_id(nama)").order("tanggal", { ascending: false }).limit(100);
  type R = { id: string; tanggal: string; nama: string; tingkat: string; peringkat: string | null; catatan: string | null; siswa: { nama: string } | null };
  const baris = (data ?? []) as unknown as R[];
  return (
    <>
      <JudulHalaman judul="Prestasi siswa" sub="Catat lomba, penghargaan, dan capaian siswa. Prestasi tidak mengurangi poin pelanggaran." />
      {punya(p, "pelanggaran.input", "pelanggaran.input_kelas", "pelanggaran.kelola") ? <FormPrestasi hariIni={waktuWib(new Date()).tanggal} /> : null}
      <div className="mt-6">
        <Kartu judul="Daftar prestasi">
          {baris.length ? (
            <Tabel kepala={["Tanggal", "Siswa", "Prestasi", "Tingkat", ""]}>
              {baris.map((r) => (
                <tr key={r.id}>
                  <td className={sel}>{tglPanjang(r.tanggal)}</td>
                  <td className={sel}>{r.siswa?.nama ?? "–"}</td>
                  <td className={sel}>{r.nama}{r.peringkat ? <span className="text-muted"> · {r.peringkat}</span> : null}{r.catatan ? <span className="block text-xs text-muted">{r.catatan}</span> : null}</td>
                  <td className={sel}><Lencana warna="hijau">{NAMA_TINGKAT[r.tingkat]}</Lencana></td>
                  <td className={sel}>{punya(p, "pelanggaran.kelola") ? <TombolKonfirmasi aksi={hapusPrestasi.bind(null, r.id)} pesan={`Hapus prestasi “${r.nama}”?`} label="Hapus" /> : null}</td>
                </tr>
              ))}
            </Tabel>
          ) : <Kosong>Belum ada prestasi tercatat.</Kosong>}
        </Kartu>
      </div>
    </>
  );
}
