import type { Metadata } from "next";
import Link from "next/link";
import { FormAksi, kelasInput, TombolKirim, TombolKonfirmasi } from "@/components/form";
import { Kartu, Kosong, Lencana } from "@/components/ui";
import { wajibIzin } from "@/lib/auth";
import { supabaseServer } from "@/lib/supabase/server";
import { tglPanjang } from "@/lib/teks";
import { hapusPengganti, tambahPengganti } from "../actions";
import { jamPendek, NAMA_HARI } from "../format";

export const metadata: Metadata = { title: "Guru Pengganti" };

/** Tanggal hari ini menurut WIB (YYYY-MM-DD). */
const hariIniWIB = () => new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10);

export default async function GuruPengganti({ searchParams }: PageProps<"/dashboard/jadwal/pengganti">) {
  await wajibIzin("jadwal.kelola");
  const sp = await searchParams;
  const tanggal = typeof sp.tanggal === "string" && /^\d{4}-\d{2}-\d{2}$/.test(sp.tanggal) ? sp.tanggal : hariIniWIB();
  const hari = new Date(`${tanggal}T00:00:00Z`).getUTCDay(); // 0 = Minggu
  const db = await supabaseServer();

  const { data: semester } = await db.from("semester").select("id, nama").lte("mulai", tanggal).gte("selesai", tanggal).maybeSingle();
  const { data: guru } = await db.from("guru").select("id, nama").eq("aktif", true).order("nama");
  const { data: libur } = await db.from("hari_libur").select("keterangan").lte("mulai", tanggal).gte("selesai", tanggal).limit(1);

  let jadwal: { id: string; jam_mulai: string; jam_selesai: string; guru_id: string; guru: unknown; kelas: unknown; mapel: unknown }[] = [];
  if (semester && hari >= 1 && hari <= 6) {
    const { data } = await db
      .from("jadwal")
      .select("id, jam_mulai, jam_selesai, guru_id, guru:guru_id(nama), kelas:kelas_id(nama), mapel:mapel_id(nama)")
      .eq("semester_id", semester.id).eq("hari", hari).not("kelas_id", "is", null).order("jam_mulai");
    jadwal = data ?? [];
  }
  const { data: pengganti } = await db.from("jadwal_pengganti").select("id, jadwal_id, alasan, guru:guru_pengganti_id(nama)").eq("tanggal", tanggal);
  const peng = new Map((pengganti ?? []).map((p) => [p.jadwal_id, p]));
  const nama = (x: unknown) => (x as { nama: string } | null)?.nama ?? "–";

  return (
    <div className="space-y-5">
      <Kartu>
        <form className="flex flex-wrap items-end gap-3">
          <label><span className="mb-1.5 block text-sm font-semibold">Tanggal</span><input type="date" name="tanggal" defaultValue={tanggal} className={kelasInput} /></label>
          <button className="rounded-xl border border-line bg-white px-4 py-2.5 text-sm font-bold hover:bg-paper">Tampilkan</button>
          <span className="pb-2 text-sm text-muted">{tglPanjang(tanggal)}{hari >= 1 && hari <= 6 ? ` · ${NAMA_HARI[hari]}` : ""}</span>
        </form>
        {libur?.length ? <p className="mt-3 text-sm"><Lencana warna="emas">Libur</Lencana> {libur[0].keterangan}</p> : null}
      </Kartu>

      <Kartu judul="Jam mengajar pada tanggal ini">
        {!semester ? <Kosong>Tanggal ini tidak berada dalam semester mana pun. Periksa Data Master.</Kosong> : hari === 0 ? <Kosong>Hari Minggu.</Kosong> : jadwal.length ? (
          <ul className="divide-y divide-line">
            {jadwal.map((j) => {
              const p = peng.get(j.id);
              return (
                <li key={j.id} className="flex flex-wrap items-center gap-3 py-3 text-sm">
                  <span className="w-28 font-mono text-xs font-bold text-brand-800">{jamPendek(j.jam_mulai)}–{jamPendek(j.jam_selesai)}</span>
                  <span className="min-w-40 flex-1"><b>{nama(j.kelas)}</b> · {nama(j.mapel)}<span className="block text-xs text-muted">{nama(j.guru)}</span></span>
                  {p ? (
                    <span className="flex items-center gap-2">
                      <Lencana warna="emas">Diganti {nama(p.guru)}</Lencana>
                      {p.alasan ? <span className="text-xs text-muted">{p.alasan}</span> : null}
                      <TombolKonfirmasi aksi={hapusPengganti.bind(null, p.id)} label="Batalkan" pesan="Batalkan guru pengganti?" />
                    </span>
                  ) : (
                    <FormAksi aksi={tambahPengganti.bind(null, j.id, tanggal)} className="flex flex-wrap items-center gap-2">
                      <select name="guru" required defaultValue="" className={`${kelasInput} w-48`}>
                        <option value="" disabled>Guru pengganti…</option>
                        {(guru ?? []).filter((g) => g.id !== j.guru_id).map((g) => <option key={g.id} value={g.id}>{g.nama}</option>)}
                      </select>
                      <input name="alasan" maxLength={120} placeholder="Alasan (opsional)" className={`${kelasInput} w-44`} />
                      <TombolKirim varian="garis">Tetapkan</TombolKirim>
                    </FormAksi>
                  )}
                </li>
              );
            })}
          </ul>
        ) : (
          <Kosong>Tidak ada jam mengajar pada hari ini. Jadwal diinput di tab “Per Guru”. <Link href="/dashboard/jadwal" className="font-semibold text-brand-700 underline">Ke jadwal</Link></Kosong>
        )}
      </Kartu>
    </div>
  );
}
