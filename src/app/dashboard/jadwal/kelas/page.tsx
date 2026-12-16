import type { Metadata } from "next";
import Link from "next/link";
import { Kartu, Kosong } from "@/components/ui";
import { wajibIzin } from "@/lib/auth";
import { supabaseServer } from "@/lib/supabase/server";
import { jamPendek, NAMA_HARI } from "../format";

export const metadata: Metadata = { title: "Jadwal per Kelas" };

export default async function JadwalPerKelas({ searchParams }: PageProps<"/dashboard/jadwal/kelas">) {
  await wajibIzin("jadwal.kelola");
  const sp = await searchParams;
  const db = await supabaseServer();
  const { data: semua } = await db.from("semester").select("id, nama, aktif, tahun_ajaran_id, tahun_ajaran(nama)").order("mulai", { ascending: false });
  const semester = semua?.find((s) => s.id === sp.sem) ?? semua?.find((s) => s.aktif) ?? semua?.[0];
  if (!semester) return <Kosong>Belum ada semester.</Kosong>;
  const { data: kelas } = await db.from("kelas").select("id, nama").eq("tahun_ajaran_id", semester.tahun_ajaran_id).order("tingkat").order("nama");
  if (!kelas?.length) return <Kosong>Belum ada kelas pada tahun ajaran ini.</Kosong>;
  const dipilih = kelas.find((k) => k.id === sp.kelas) ?? kelas[0];
  const { data: jadwal } = await db
    .from("jadwal")
    .select("id, hari, jam_mulai, jam_selesai, guru:guru_id(nama), mapel:mapel_id(nama)")
    .eq("semester_id", semester.id).eq("kelas_id", dipilih.id).order("jam_mulai");

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2">
        {kelas.map((k) => (
          <Link key={k.id} href={`?sem=${semester.id}&kelas=${k.id}`} className={`rounded-lg px-3 py-1.5 text-sm font-semibold ${k.id === dipilih.id ? "bg-brand-800 text-white" : "bg-white text-muted hover:bg-line"}`}>{k.nama}</Link>
        ))}
        <span className="mx-2 text-line">|</span>
        {semua?.filter((s) => s.tahun_ajaran_id === semester.tahun_ajaran_id).map((s) => (
          <Link key={s.id} href={`?sem=${s.id}&kelas=${dipilih.id}`} className={`rounded-lg px-3 py-1.5 text-sm font-semibold ${s.id === semester.id ? "bg-gold/30 text-gold-dark" : "bg-white text-muted hover:bg-line"}`}>Semester {s.nama}</Link>
        ))}
      </div>
      <Kartu judul={`Kelas ${dipilih.nama}`}>
        {jadwal?.length ? (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {[1, 2, 3, 4, 5, 6].map((h) => {
              const isi = jadwal.filter((j) => j.hari === h);
              if (!isi.length) return null;
              return (
                <div key={h} className="rounded-xl border border-line p-3">
                  <b className="mb-2 block text-sm">{NAMA_HARI[h]}</b>
                  <ul className="space-y-1.5">
                    {isi.map((j) => (
                      <li key={j.id} className="rounded-lg bg-paper px-3 py-2 text-sm">
                        <span className="font-mono text-xs font-bold text-brand-800">{jamPendek(j.jam_mulai)}–{jamPendek(j.jam_selesai)}</span>
                        <span className="ml-2 font-semibold">{(j.mapel as unknown as { nama: string } | null)?.nama ?? "–"}</span>
                        <span className="block text-xs text-muted">{(j.guru as unknown as { nama: string } | null)?.nama}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        ) : (
          <Kosong>Belum ada jadwal untuk kelas ini. Jadwal diinput per guru di tab “Per Guru”.</Kosong>
        )}
      </Kartu>
    </div>
  );
}
