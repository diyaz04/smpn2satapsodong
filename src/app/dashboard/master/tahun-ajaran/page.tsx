import type { Metadata } from "next";
import { FormAksi, kelasInput, TombolKirim, TombolKonfirmasi } from "@/components/form";
import { Kartu, Kosong, Label, Lencana } from "@/components/ui";
import { wajibIzin } from "@/lib/auth";
import { supabaseServer } from "@/lib/supabase/server";
import {
  aktifkanSemester,
  aktifkanTahunAjaran,
  hapusTahunAjaran,
  tambahTahunAjaran,
  ubahSemester,
  ubahTahunAjaran,
} from "../actions";
import { tgl } from "../format";

export const metadata: Metadata = { title: "Tahun Ajaran" };

export default async function TahunAjaran() {
  await wajibIzin("master.kelola");
  const db = await supabaseServer();
  const { data } = await db
    .from("tahun_ajaran")
    .select("id, nama, mulai, selesai, aktif, semester(id, nama, mulai, selesai, aktif)")
    .order("mulai", { ascending: false });

  const tahun = new Date().getFullYear();
  const saranTA = `${tahun}/${tahun + 1}`;

  return (
    <div className="grid items-start gap-6 xl:grid-cols-[1fr_340px]">
      <div className="space-y-4">
        {data?.length ? (
          data.map((ta) => (
            <Kartu key={ta.id} className={ta.aktif ? "border-brand-500 ring-2 ring-brand-500/15" : ""}>
              <div className="flex flex-wrap items-center gap-3">
                <h2 className="text-lg font-extrabold">{ta.nama}</h2>
                {ta.aktif ? <Lencana>Aktif</Lencana> : null}
                <span className="text-sm text-muted">
                  {tgl(ta.mulai)} – {tgl(ta.selesai)}
                </span>
                <div className="ml-auto flex gap-1">
                  {!ta.aktif ? (
                    <>
                      <TombolKonfirmasi
                        aksi={aktifkanTahunAjaran.bind(null, ta.id)}
                        label="Jadikan aktif"
                        bahaya={false}
                        pesan={`Jadikan ${ta.nama} sebagai tahun ajaran aktif? Semua modul akan memakai tahun ini.`}
                      />
                      <TombolKonfirmasi
                        aksi={hapusTahunAjaran.bind(null, ta.id)}
                        label="Hapus"
                        pesan={`Hapus tahun ajaran ${ta.nama} beserta semester dan kelasnya?`}
                      />
                    </>
                  ) : null}
                </div>
              </div>

              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {[...ta.semester].sort((a, b) => a.mulai.localeCompare(b.mulai)).map((s) => (
                  <div key={s.id} className={`rounded-xl border p-3 ${s.aktif ? "border-brand-500 bg-brand-50" : "border-line"}`}>
                    <div className="flex items-center gap-2">
                      <p className="font-bold capitalize">Semester {s.nama}</p>
                      {s.aktif ? <Lencana>Aktif</Lencana> : null}
                      {!s.aktif ? (
                        <span className="ml-auto">
                          <TombolKonfirmasi
                            aksi={aktifkanSemester.bind(null, s.id)}
                            label="Aktifkan"
                            bahaya={false}
                            pesan={`Aktifkan semester ${s.nama} ${ta.nama}?`}
                          />
                        </span>
                      ) : null}
                    </div>
                    <details className="mt-1">
                      <summary className="cursor-pointer text-sm text-muted">
                        {tgl(s.mulai)} – {tgl(s.selesai)} · <span className="text-brand-700">ubah</span>
                      </summary>
                      <FormAksi aksi={ubahSemester.bind(null, s.id)} className="mt-3 space-y-3">
                        <div className="grid grid-cols-2 gap-2">
                          <input type="date" name="mulai" defaultValue={s.mulai} className={kelasInput} required />
                          <input type="date" name="selesai" defaultValue={s.selesai} className={kelasInput} required />
                        </div>
                        <TombolKirim>Simpan</TombolKirim>
                      </FormAksi>
                    </details>
                  </div>
                ))}
              </div>

              <details className="mt-3">
                <summary className="cursor-pointer text-sm font-semibold text-brand-700">Ubah tahun ajaran</summary>
                <FormAksi aksi={ubahTahunAjaran.bind(null, ta.id)} className="mt-3 grid gap-3 sm:grid-cols-[1fr_1fr_1fr_auto] sm:items-end">
                  <Label teks="Nama">
                    <input name="nama" defaultValue={ta.nama} className={kelasInput} required />
                  </Label>
                  <Label teks="Mulai">
                    <input type="date" name="mulai" defaultValue={ta.mulai} className={kelasInput} required />
                  </Label>
                  <Label teks="Selesai">
                    <input type="date" name="selesai" defaultValue={ta.selesai} className={kelasInput} required />
                  </Label>
                  <TombolKirim>Simpan</TombolKirim>
                </FormAksi>
              </details>
            </Kartu>
          ))
        ) : (
          <Kosong>Belum ada tahun ajaran. Tambahkan di samping.</Kosong>
        )}
      </div>

      <Kartu judul="Tambah tahun ajaran">
        <FormAksi aksi={tambahTahunAjaran} resetSetelahBerhasil>
          <Label teks="Nama" catatan="Semester ganjil & genap dibuat otomatis.">
            <input name="nama" placeholder={saranTA} defaultValue={saranTA} className={kelasInput} required />
          </Label>
          <div className="grid grid-cols-2 gap-3">
            <Label teks="Mulai">
              <input type="date" name="mulai" defaultValue={`${tahun}-07-13`} className={kelasInput} required />
            </Label>
            <Label teks="Selesai">
              <input type="date" name="selesai" defaultValue={`${tahun + 1}-06-30`} className={kelasInput} required />
            </Label>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="aktif" className="size-4 accent-brand-700" /> Langsung jadikan aktif
          </label>
          <TombolKirim>Tambah</TombolKirim>
        </FormAksi>
      </Kartu>
    </div>
  );
}
