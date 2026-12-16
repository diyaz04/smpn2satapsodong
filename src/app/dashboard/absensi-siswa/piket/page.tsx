import type { Metadata } from "next";
import { JudulHalaman, Kartu, Kosong, Tabel, sel } from "@/components/ui";
import { TombolKonfirmasi } from "@/components/form";
import { wajibIzin } from "@/lib/auth";
import { supabaseServer } from "@/lib/supabase/server";
import { ambilRekapKelas, kelasAktifSemua } from "@/lib/absensi-siswa/rekap";
import { catatTerlambatPiket } from "../actions";
import { PilihKelas } from "../pilih-kelas";

export const metadata: Metadata = { title: "Piket — Catat Terlambat" };

export default async function Piket({ searchParams }: PageProps<"/dashboard/absensi-siswa/piket">) {
  await wajibIzin("absensi_siswa.piket", "absensi_siswa.atur");
  const sp = await searchParams;
  const db = await supabaseServer();
  const kelasSemua = await kelasAktifSemua(db);
  if (!kelasSemua.length) return <Kosong>Belum ada kelas pada tahun ajaran aktif.</Kosong>;
  const kelas = kelasSemua.find((k) => k.id === sp.kelas) ?? kelasSemua[0];
  const r = await ambilRekapKelas(db, kelas.id, undefined);
  const belum = r.ringkas.filter((s) => { const b = r.peta.get(`${s.id}|${r.hariIni}`); return !b?.masuk_pada; });
  return (
    <>
      <JudulHalaman judul="Piket: catat siswa terlambat" sub="Untuk siswa yang datang setelah batas scan atau lupa kartu. Dicatat sebagai terlambat pada jam sekarang." />
      <PilihKelas daftar={kelasSemua} dipilih={kelas.id} dasar="?" />
      <Kartu judul={`${kelas.nama} · ${belum.length} siswa belum tercatat masuk hari ini`}>
        {belum.length ? (
          <Tabel kepala={["Nama", "NIS", ""]}>
            {belum.map((s) => (
              <tr key={s.id}>
                <td className={sel}>{s.nama}</td>
                <td className={sel}>{s.nis ?? "–"}</td>
                <td className={sel}><TombolKonfirmasi aksi={catatTerlambatPiket.bind(null, s.id)} pesan={`Catat ${s.nama} terlambat masuk sekarang?`} label="Catat terlambat" bahaya={false} /></td>
              </tr>
            ))}
          </Tabel>
        ) : <Kosong>Semua siswa kelas ini sudah tercatat masuk.</Kosong>}
      </Kartu>
    </>
  );
}
