import type { Metadata } from "next";
import Link from "next/link";
import { FormAksi, kelasInput, TombolKirim, TombolKonfirmasi } from "@/components/form";
import { Kartu, Kosong, Label } from "@/components/ui";
import { wajibIzin } from "@/lib/auth";
import { supabaseServer } from "@/lib/supabase/server";
import { hapusJadwal, salinJadwal, tambahJadwal } from "./actions";
import { jamPendek, NAMA_HARI } from "./format";

export const metadata: Metadata = { title: "Jadwal Guru" };

export default async function JadwalPerGuru({ searchParams }: PageProps<"/dashboard/jadwal">) {
  await wajibIzin("jadwal.kelola");
  const sp = await searchParams;
  const db = await supabaseServer();
  const [{ data: semua }, { data: guru }, { data: mapel }] = await Promise.all([
    db.from("semester").select("id, nama, aktif, tahun_ajaran_id, tahun_ajaran(nama, mulai)").order("mulai", { ascending: false }),
    db.from("guru").select("id, nama, jenis").eq("aktif", true).order("nama"),
    db.from("mapel").select("id, nama").eq("aktif", true).order("urutan").order("nama"),
  ]);
  const semester = semua?.find((s) => s.id === sp.sem) ?? semua?.find((s) => s.aktif) ?? semua?.[0];
  if (!semester) return <Kosong>Buat tahun ajaran dan semester dulu di <Link href="/dashboard/master/tahun-ajaran" className="font-semibold text-brand-700 underline">Data Master</Link>.</Kosong>;
  if (!guru?.length) return <Kosong>Belum ada data guru. Isi dulu di <Link href="/dashboard/guru" className="font-semibold text-brand-700 underline">Data Guru</Link>.</Kosong>;

  const guruDipilih = guru.find((g) => g.id === sp.guru) ?? guru[0];
  const ta = semester.tahun_ajaran as unknown as { nama: string };
  const [{ data: kelas }, { data: jadwal }, { data: ringkas }] = await Promise.all([
    db.from("kelas").select("id, nama").eq("tahun_ajaran_id", semester.tahun_ajaran_id).order("tingkat").order("nama"),
    db.from("jadwal").select("id, hari, jam_mulai, jam_selesai, keterangan, kelas:kelas_id(nama), mapel:mapel_id(nama)").eq("semester_id", semester.id).eq("guru_id", guruDipilih.id).order("hari").order("jam_mulai"),
    db.from("jadwal").select("guru_id").eq("semester_id", semester.id).limit(5000),
  ]);
  const jumlah = new Map<string, number>();
  for (const j of ringkas ?? []) jumlah.set(j.guru_id, (jumlah.get(j.guru_id) ?? 0) + 1);
  const tanpaJadwal = guru.filter((g) => !jumlah.get(g.id)).length;
  const tautan = (g: string, s = semester.id) => `?sem=${s}&guru=${g}`;

  return (
    <div className="grid items-start gap-6 xl:grid-cols-[280px_1fr]">
      <aside className="space-y-4">
        <Kartu judul="Semester">
          <div className="flex flex-wrap gap-1.5">
            {semua?.map((s) => (
              <Link key={s.id} href={tautan(guruDipilih.id, s.id)} className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold ${s.id === semester.id ? "bg-brand-800 text-white" : "bg-paper text-muted hover:bg-line"}`}>
                {(s.tahun_ajaran as unknown as { nama: string }).nama} {s.nama}{s.aktif ? " •" : ""}
              </Link>
            ))}
          </div>
        </Kartu>
        <Kartu judul={`Guru & staf (${tanpaJadwal} belum punya jadwal)`}>
          <ul className="-mx-2 max-h-[28rem] overflow-auto text-sm">
            {guru.map((g) => (
              <li key={g.id}>
                <Link href={tautan(g.id)} className={`flex items-center justify-between rounded-lg px-2.5 py-2 ${g.id === guruDipilih.id ? "bg-brand-50 font-bold text-brand-800" : "hover:bg-paper"}`}>
                  <span className="truncate">{g.nama}</span>
                  <span className={`ml-2 shrink-0 rounded-md px-1.5 py-0.5 text-xs ${jumlah.get(g.id) ? "bg-brand-50 text-brand-800" : "bg-gold/20 text-gold-dark"}`}>{jumlah.get(g.id) ?? 0}</span>
                </Link>
              </li>
            ))}
          </ul>
        </Kartu>
      </aside>

      <div className="space-y-6">
        <Kartu judul={`Jadwal ${guruDipilih.nama} · ${ta.nama} ${semester.nama}`}>
          {jadwal?.length ? (
            <div className="grid gap-4 md:grid-cols-2">
              {[1, 2, 3, 4, 5, 6].map((h) => {
                const isi = jadwal.filter((j) => j.hari === h);
                if (!isi.length) return null;
                return (
                  <div key={h} className="rounded-xl border border-line p-3">
                    <b className="mb-2 block text-sm">{NAMA_HARI[h]}</b>
                    <ul className="space-y-1.5">
                      {isi.map((j) => (
                        <li key={j.id} className="flex items-center gap-2 rounded-lg bg-paper px-3 py-2 text-sm">
                          <span className="font-mono text-xs font-bold text-brand-800">{jamPendek(j.jam_mulai)}–{jamPendek(j.jam_selesai)}</span>
                          <span className="flex-1">
                            {(j.kelas as unknown as { nama: string } | null) ? <><b>{(j.kelas as unknown as { nama: string }).nama}</b> · {(j.mapel as unknown as { nama: string } | null)?.nama}</> : <i>{j.keterangan}</i>}
                          </span>
                          <TombolKonfirmasi aksi={hapusJadwal.bind(null, j.id)} label="Hapus" pesan="Hapus jadwal ini?" />
                        </li>
                      ))}
                    </ul>
                  </div>
                );
              })}
            </div>
          ) : (
            <Kosong>Belum ada jadwal untuk guru ini. Tambahkan di bawah.</Kosong>
          )}
        </Kartu>

        <Kartu judul="Tambah jadwal">
          <FormAksi aksi={tambahJadwal.bind(null, semester.id, guruDipilih.id)} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-3">
              <Label teks="Hari">
                <select name="hari" className={kelasInput}>{[1, 2, 3, 4, 5, 6].map((h) => <option key={h} value={h}>{NAMA_HARI[h]}</option>)}</select>
              </Label>
              <Label teks="Jam mulai"><input type="time" name="jam_mulai" required defaultValue="07:00" className={kelasInput} /></Label>
              <Label teks="Jam selesai"><input type="time" name="jam_selesai" required defaultValue="08:20" className={kelasInput} /></Label>
              <Label teks="Kelas" catatan="Kosongkan bila bukan jam mengajar.">
                <select name="kelas_id" defaultValue="" className={kelasInput}>
                  <option value="">— Bukan mengajar —</option>
                  {(kelas ?? []).map((k) => <option key={k.id} value={k.id}>{k.nama}</option>)}
                </select>
              </Label>
              <Label teks="Mata pelajaran">
                <select name="mapel_id" defaultValue="" className={kelasInput}>
                  <option value="">—</option>
                  {(mapel ?? []).map((m) => <option key={m.id} value={m.id}>{m.nama}</option>)}
                </select>
              </Label>
              <Label teks="Keterangan" catatan="Untuk jam non-mengajar: Piket, Rapat, dll.">
                <input name="keterangan" maxLength={80} className={kelasInput} />
              </Label>
            </div>
            <TombolKirim>Tambah jadwal</TombolKirim>
          </FormAksi>
        </Kartu>

        <Kartu judul="Salin jadwal dari semester lain">
          <FormAksi aksi={salinJadwal.bind(null, semester.id)} className="flex flex-wrap items-end gap-3">
            <Label teks={`Salin ke ${ta.nama} ${semester.nama} dari`}>
              <select name="asal" defaultValue="" required className={kelasInput}>
                <option value="" disabled>Pilih semester asal…</option>
                {semua?.filter((s) => s.id !== semester.id).map((s) => <option key={s.id} value={s.id}>{(s.tahun_ajaran as unknown as { nama: string }).nama} {s.nama}</option>)}
              </select>
            </Label>
            <TombolKirim varian="garis">Salin semua jadwal</TombolKirim>
          </FormAksi>
          <p className="mt-2 text-xs text-muted">Hanya bisa jika semester tujuan masih kosong. Antar tahun ajaran, kelas dicocokkan lewat nama kelas.</p>
        </Kartu>
      </div>
    </div>
  );
}
