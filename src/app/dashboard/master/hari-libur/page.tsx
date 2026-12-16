import type { Metadata } from "next";
import Link from "next/link";
import { FormAksi, kelasInput, TombolKirim, TombolKonfirmasi } from "@/components/form";
import { Kartu, Kosong, Label, Lencana, sel, Tabel } from "@/components/ui";
import { wajibIzin } from "@/lib/auth";
import { supabaseServer } from "@/lib/supabase/server";
import { hapusLibur, tambahLibur } from "../actions";
import { tgl } from "../format";

export const metadata: Metadata = { title: "Hari Libur" };

const JENIS: Record<string, string> = {
  libur_nasional: "Libur nasional",
  libur_sekolah: "Libur sekolah",
  cuti_bersama: "Cuti bersama",
  lainnya: "Lainnya",
};

export default async function HariLibur({ searchParams }: PageProps<"/dashboard/master/hari-libur">) {
  await wajibIzin("master.kelola");
  const sp = await searchParams;
  const sekarang = new Date().getFullYear();
  const tahun = Number(sp.tahun) || sekarang;
  const db = await supabaseServer();
  const { data } = await db
    .from("hari_libur")
    .select("id, mulai, selesai, keterangan, jenis")
    .lte("mulai", `${tahun}-12-31`)
    .gte("selesai", `${tahun}-01-01`)
    .order("mulai");

  return (
    <div className="grid items-start gap-6 xl:grid-cols-[1fr_340px]">
      <Kartu>
        <div className="mb-4 flex items-center gap-2">
          <Link href={`?tahun=${tahun - 1}`} className="rounded-lg px-2.5 py-1 text-sm font-bold hover:bg-paper">←</Link>
          <h2 className="font-bold">Kalender libur {tahun}</h2>
          <Link href={`?tahun=${tahun + 1}`} className="rounded-lg px-2.5 py-1 text-sm font-bold hover:bg-paper">→</Link>
          <span className="ml-auto text-xs text-muted">Hari libur tidak dihitung alpa di absensi.</span>
        </div>
        {data?.length ? (
          <Tabel kepala={["Tanggal", "Keterangan", "Jenis", ""]}>
            {data.map((l) => (
              <tr key={l.id}>
                <td className={`${sel} whitespace-nowrap`}>
                  {tgl(l.mulai)}
                  {l.selesai !== l.mulai ? ` – ${tgl(l.selesai)}` : ""}
                </td>
                <td className={`${sel} font-semibold`}>{l.keterangan}</td>
                <td className={sel}>
                  <Lencana warna={l.jenis === "libur_nasional" ? "merah" : l.jenis === "cuti_bersama" ? "emas" : "hijau"}>{JENIS[l.jenis]}</Lencana>
                </td>
                <td className={`${sel} text-right`}>
                  <TombolKonfirmasi aksi={hapusLibur.bind(null, l.id)} label="Hapus" pesan={`Hapus "${l.keterangan}"?`} />
                </td>
              </tr>
            ))}
          </Tabel>
        ) : (
          <Kosong>Belum ada hari libur di tahun {tahun}.</Kosong>
        )}
      </Kartu>

      <Kartu judul="Tambah hari libur">
        <FormAksi aksi={tambahLibur} resetSetelahBerhasil>
          <div className="grid grid-cols-2 gap-3">
            <Label teks="Mulai">
              <input type="date" name="mulai" className={kelasInput} required />
            </Label>
            <Label teks="Sampai" catatan="Kosongkan jika 1 hari.">
              <input type="date" name="selesai" className={kelasInput} />
            </Label>
          </div>
          <Label teks="Keterangan">
            <input name="keterangan" placeholder="Contoh: Libur semester ganjil" className={kelasInput} required />
          </Label>
          <Label teks="Jenis">
            <select name="jenis" defaultValue="libur_sekolah" className={kelasInput}>
              {Object.entries(JENIS).map(([k, v]) => (
                <option key={k} value={k}>{v}</option>
              ))}
            </select>
          </Label>
          <TombolKirim>Tambah</TombolKirim>
        </FormAksi>
      </Kartu>
    </div>
  );
}
