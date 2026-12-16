import type { Metadata } from "next";
import { FormAksi, kelasInput, TombolKirim, TombolKonfirmasi } from "@/components/form";
import { Kartu, Kosong, Label, Lencana, sel, Tabel } from "@/components/ui";
import { wajibIzin } from "@/lib/auth";
import { supabaseServer } from "@/lib/supabase/server";
import { hapusMapel, isiMapelStandar, tambahMapel, ubahMapel } from "../actions";

export const metadata: Metadata = { title: "Mata Pelajaran" };

export default async function Mapel() {
  await wajibIzin("master.kelola");
  const db = await supabaseServer();
  const { data } = await db.from("mapel").select("id, kode, nama, kelompok, urutan, aktif").order("urutan").order("nama");

  return (
    <div className="grid items-start gap-6 xl:grid-cols-[1fr_340px]">
      <Kartu judul={`Mata pelajaran (${data?.length ?? 0})`}>
        {data?.length ? (
          <Tabel kepala={["Kode", "Nama", "Kelompok", "Status", ""]}>
            {data.map((m) => (
              <tr key={m.id}>
                <td className={`${sel} font-mono text-xs font-bold`}>{m.kode}</td>
                <td className={sel}>
                  <p className="font-semibold">{m.nama}</p>
                  <details>
                    <summary className="cursor-pointer text-xs font-semibold text-brand-700">ubah</summary>
                    <FormAksi aksi={ubahMapel.bind(null, m.id)} className="mt-2 grid gap-2 sm:grid-cols-2">
                      <input name="kode" defaultValue={m.kode} className={kelasInput} required />
                      <input name="nama" defaultValue={m.nama} className={kelasInput} required />
                      <input name="kelompok" defaultValue={m.kelompok ?? ""} placeholder="Kelompok" className={kelasInput} />
                      <input name="urutan" type="number" defaultValue={m.urutan} className={kelasInput} />
                      <label className="flex items-center gap-2 text-sm">
                        <input type="checkbox" name="aktif" defaultChecked={m.aktif} className="size-4 accent-brand-700" /> Aktif
                      </label>
                      <TombolKirim>Simpan</TombolKirim>
                    </FormAksi>
                  </details>
                </td>
                <td className={`${sel} text-muted`}>{m.kelompok ?? "–"}</td>
                <td className={sel}>{m.aktif ? <Lencana>Aktif</Lencana> : <Lencana warna="abu">Nonaktif</Lencana>}</td>
                <td className={`${sel} text-right`}>
                  <TombolKonfirmasi aksi={hapusMapel.bind(null, m.id)} label="Hapus" pesan={`Hapus mapel ${m.nama}?`} />
                </td>
              </tr>
            ))}
          </Tabel>
        ) : (
          <Kosong>Belum ada mata pelajaran.</Kosong>
        )}
      </Kartu>

      <div className="space-y-6">
        <Kartu judul="Isi cepat">
          <p className="mb-3 text-sm text-muted">
            Tambahkan mapel SMP Kurikulum Merdeka + Bahasa Sunda sekaligus. Mapel dengan kode yang sama tidak ditimpa.
          </p>
          <TombolKonfirmasi
            aksi={isiMapelStandar}
            label="Isi mapel standar"
            bahaya={false}
            pesan="Tambahkan 12 mata pelajaran standar SMP?"
          />
        </Kartu>
        <Kartu judul="Tambah mapel">
          <FormAksi aksi={tambahMapel} resetSetelahBerhasil>
            <div className="grid grid-cols-[110px_1fr] gap-3">
              <Label teks="Kode">
                <input name="kode" placeholder="MTK" className={kelasInput} required />
              </Label>
              <Label teks="Nama">
                <input name="nama" placeholder="Matematika" className={kelasInput} required />
              </Label>
            </div>
            <div className="grid grid-cols-[1fr_110px] gap-3">
              <Label teks="Kelompok">
                <input name="kelompok" placeholder="Umum" className={kelasInput} />
              </Label>
              <Label teks="Urutan">
                <input name="urutan" type="number" defaultValue={100} className={kelasInput} />
              </Label>
            </div>
            <TombolKirim>Tambah mapel</TombolKirim>
          </FormAksi>
        </Kartu>
      </div>
    </div>
  );
}
