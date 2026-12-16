import type { Metadata } from "next";
import Link from "next/link";
import { FormAksi, kelasInput, TombolKirim, TombolKonfirmasi } from "@/components/form";
import { Kartu, Kosong, Label, Lencana } from "@/components/ui";
import { wajibIzin } from "@/lib/auth";
import { supabaseServer } from "@/lib/supabase/server";
import { hapusKelas, tambahKelas, ubahKelas } from "../actions";

export const metadata: Metadata = { title: "Kelas" };

export default async function Kelas({ searchParams }: PageProps<"/dashboard/master/kelas">) {
  await wajibIzin("master.kelola");
  const sp = await searchParams;
  const db = await supabaseServer();
  const [{ data: daftarTA }, { data: guru }] = await Promise.all([
    db.from("tahun_ajaran").select("id, nama, aktif").order("mulai", { ascending: false }),
    db.from("profil").select("id, nama_lengkap").eq("aktif", true).order("nama_lengkap"),
  ]);
  const ta = daftarTA?.find((t) => t.id === sp.ta) ?? daftarTA?.find((t) => t.aktif) ?? daftarTA?.[0];

  if (!ta) {
    return (
      <Kosong>
        Buat tahun ajaran dulu di tab{" "}
        <Link href="/dashboard/master/tahun-ajaran" className="font-semibold text-brand-700 underline">Tahun Ajaran</Link>.
      </Kosong>
    );
  }

  const { data: kelas } = await db
    .from("kelas")
    .select("id, tingkat, nama, wali_kelas_id")
    .eq("tahun_ajaran_id", ta.id)
    .order("tingkat")
    .order("nama");
  const namaGuru = new Map((guru ?? []).map((g) => [g.id, g.nama_lengkap]));
  const tingkat = [7, 8, 9] as const;

  const pilihWali = (nilai?: string | null) => (
    <select name="wali_kelas_id" defaultValue={nilai ?? ""} className={kelasInput}>
      <option value="">— Belum ada wali —</option>
      {(guru ?? []).map((g) => (
        <option key={g.id} value={g.id}>{g.nama_lengkap}</option>
      ))}
    </select>
  );

  return (
    <div className="grid items-start gap-6 xl:grid-cols-[1fr_340px]">
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-semibold text-muted">Tahun ajaran:</span>
          {daftarTA?.map((t) => (
            <Link
              key={t.id}
              href={`?ta=${t.id}`}
              className={`rounded-lg px-3 py-1.5 text-sm font-semibold ${t.id === ta.id ? "bg-brand-800 text-white" : "bg-white text-muted hover:bg-line"}`}
            >
              {t.nama} {t.aktif ? "•" : ""}
            </Link>
          ))}
        </div>

        {tingkat.map((tk) => {
          const isi = (kelas ?? []).filter((k) => k.tingkat === tk);
          return (
            <Kartu key={tk} judul={`Kelas ${tk}`}>
              {isi.length ? (
                <ul className="divide-y divide-line">
                  {isi.map((k) => (
                    <li key={k.id} className="py-3">
                      <div className="flex flex-wrap items-center gap-3">
                        <span className="grid size-10 place-items-center rounded-xl bg-brand-50 text-sm font-extrabold text-brand-800">{k.nama}</span>
                        <div className="text-sm">
                          <p className="text-xs text-muted">Wali kelas</p>
                          {k.wali_kelas_id ? <p className="font-semibold">{namaGuru.get(k.wali_kelas_id) ?? "(akun nonaktif)"}</p> : <Lencana warna="merah">Belum ada</Lencana>}
                        </div>
                        <span className="ml-auto">
                          <TombolKonfirmasi aksi={hapusKelas.bind(null, k.id)} label="Hapus" pesan={`Hapus kelas ${k.nama}?`} />
                        </span>
                      </div>
                      <details className="mt-2">
                        <summary className="cursor-pointer text-sm font-semibold text-brand-700">Ubah</summary>
                        <FormAksi aksi={ubahKelas.bind(null, k.id)} className="mt-3 grid gap-3 sm:grid-cols-[90px_120px_1fr_auto] sm:items-end">
                          <Label teks="Tingkat">
                            <select name="tingkat" defaultValue={k.tingkat} className={kelasInput}>
                              {tingkat.map((t) => <option key={t}>{t}</option>)}
                            </select>
                          </Label>
                          <Label teks="Nama">
                            <input name="nama" defaultValue={k.nama} className={kelasInput} required />
                          </Label>
                          <Label teks="Wali kelas">{pilihWali(k.wali_kelas_id)}</Label>
                          <TombolKirim>Simpan</TombolKirim>
                        </FormAksi>
                      </details>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-muted">Belum ada kelas {tk}.</p>
              )}
            </Kartu>
          );
        })}
      </div>

      <Kartu judul={`Tambah kelas · ${ta.nama}`}>
        <FormAksi aksi={tambahKelas} resetSetelahBerhasil>
          <input type="hidden" name="tahun_ajaran_id" value={ta.id} />
          <div className="grid grid-cols-2 gap-3">
            <Label teks="Tingkat">
              <select name="tingkat" className={kelasInput}>
                {tingkat.map((t) => <option key={t}>{t}</option>)}
              </select>
            </Label>
            <Label teks="Nama kelas">
              <input name="nama" placeholder="7A" className={kelasInput} required />
            </Label>
          </div>
          <Label teks="Wali kelas" catatan="Satu guru hanya bisa menjadi wali satu kelas per tahun.">
            {pilihWali()}
          </Label>
          <TombolKirim>Tambah kelas</TombolKirim>
        </FormAksi>
      </Kartu>
    </div>
  );
}
