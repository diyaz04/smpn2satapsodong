import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { JudulHalaman, Kartu, Kosong, Lencana, Tabel, sel } from "@/components/ui";
import { TombolKonfirmasi } from "@/components/form";
import { punya, wajibIzin } from "@/lib/auth";
import { supabaseServer } from "@/lib/supabase/server";
import { waktuWib } from "@/lib/absensi/hitung";
import { NAMA_KATEGORI } from "@/lib/pelanggaran/inti";
import { tglPanjang } from "@/lib/teks";
import { hapusPelanggaran } from "./actions";
import { FormInput } from "./form-input";

export const metadata: Metadata = { title: "Input Pelanggaran" };
const warnaKat = (k: string) => (k === "berat" ? "merah" : k === "sedang" ? "emas" : "abu") as "merah" | "emas" | "abu";

export default async function InputPelanggaran() {
  const p = await wajibIzin("pelanggaran.input", "pelanggaran.input_kelas", "pelanggaran.kelola", "pelanggaran.atur", "pelanggaran.lihat");
  // Pemegang izin lihat-saja (mis. kepala sekolah) tidak punya formulir input: arahkan ke rekap.
  if (!punya(p, "pelanggaran.input", "pelanggaran.input_kelas", "pelanggaran.kelola", "pelanggaran.atur")) redirect("/dashboard/pelanggaran/rekap");
  const db = await supabaseServer();
  const bisaInput = punya(p, "pelanggaran.input", "pelanggaran.input_kelas", "pelanggaran.kelola");
  const [{ data: jenis }, { data: terbaru }] = await Promise.all([
    db.from("jenis_pelanggaran").select("id, kategori, nama, poin").eq("aktif", true).order("poin").order("nama"),
    db.from("pelanggaran").select("id, tanggal, jenis_nama, kategori, poin, keterangan, bukti_berkas_id, siswa:siswa_id(nama), kelas:kelas_id(nama)").order("dibuat_pada", { ascending: false }).limit(20),
  ]);
  type R = { id: string; tanggal: string; jenis_nama: string; kategori: string; poin: number; keterangan: string | null; bukti_berkas_id: string | null; siswa: { nama: string } | null; kelas: { nama: string } | null };
  const baris = (terbaru ?? []) as unknown as R[];
  return (
    <>
      <JudulHalaman judul="Input pelanggaran siswa" sub="Cari siswa (atau pindai kartunya), pilih jenis, simpan. Poin dijumlahkan per tahun ajaran dan surat dibuat otomatis saat melewati ambang." />
      {bisaInput ? (
        jenis?.length ? <FormInput jenis={jenis} hariIni={waktuWib(new Date()).tanggal} /> : <Kosong>Belum ada jenis pelanggaran aktif. Admin menambahkannya di tab Pengaturan.</Kosong>
      ) : <Kosong>Akun Anda hanya bisa melihat. Input dilakukan guru BK, wali kelas, atau guru yang diberi izin.</Kosong>}
      <div className="mt-6">
        <Kartu judul="Catatan terbaru">
          {baris.length ? (
            <Tabel kepala={["Tanggal", "Siswa", "Pelanggaran", "Poin", "Bukti", ""]}>
              {baris.map((r) => (
                <tr key={r.id}>
                  <td className={sel}>{tglPanjang(r.tanggal)}</td>
                  <td className={sel}>{r.siswa?.nama ?? "–"}{r.kelas ? <span className="text-muted"> · {r.kelas.nama}</span> : null}</td>
                  <td className={sel}>{r.jenis_nama} <Lencana warna={warnaKat(r.kategori)}>{NAMA_KATEGORI[r.kategori]}</Lencana>{r.keterangan ? <span className="block text-xs text-muted">{r.keterangan}</span> : null}</td>
                  <td className={`${sel} font-bold`}>+{r.poin}</td>
                  <td className={sel}>{r.bukti_berkas_id ? <a href={`/dashboard/pelanggaran/bukti/${r.bukti_berkas_id}`} target="_blank" rel="noopener" className="font-semibold text-brand-700 hover:underline">Lihat foto</a> : "–"}</td>
                  <td className={sel}>{punya(p, "pelanggaran.kelola") ? <TombolKonfirmasi aksi={hapusPelanggaran.bind(null, r.id)} pesan={`Hapus catatan “${r.jenis_nama}” untuk ${r.siswa?.nama ?? "siswa"}? Poin dikurangi.`} label="Hapus" /> : null}</td>
                </tr>
              ))}
            </Tabel>
          ) : <Kosong>Belum ada catatan pelanggaran.</Kosong>}
        </Kartu>
      </div>
    </>
  );
}
