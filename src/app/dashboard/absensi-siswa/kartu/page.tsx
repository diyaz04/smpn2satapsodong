import type { Metadata } from "next";
import { JudulHalaman, Kartu, Kosong, Lencana, Tabel, sel } from "@/components/ui";
import { TombolKonfirmasi } from "@/components/form";
import { wajibIzin } from "@/lib/auth";
import { supabaseServer } from "@/lib/supabase/server";
import { kelasAktifSemua } from "@/lib/absensi-siswa/rekap";
import { buatKartuKelas, cetakUlangKartu } from "../actions";
import { PilihKelas } from "../pilih-kelas";

export const metadata: Metadata = { title: "Kartu Siswa" };

export default async function KartuSiswa({ searchParams }: PageProps<"/dashboard/absensi-siswa/kartu">) {
  await wajibIzin("absensi_siswa.atur");
  const sp = await searchParams;
  const db = await supabaseServer();
  const kelasSemua = await kelasAktifSemua(db);
  if (!kelasSemua.length) return <Kosong>Belum ada kelas pada tahun ajaran aktif.</Kosong>;
  const kelas = kelasSemua.find((k) => k.id === sp.kelas) ?? kelasSemua[0];
  const { data: anggota } = await db.from("anggota_kelas").select("siswa:siswa_id(id, nama, nis, nisn, status)").eq("kelas_id", kelas.id);
  const siswa = ((anggota ?? []) as unknown as { siswa: { id: string; nama: string; nis: string | null; nisn: string | null; status: string } | null }[])
    .map((a) => a.siswa).filter((s): s is NonNullable<typeof s> => Boolean(s) && s!.status === "aktif").sort((a, b) => a.nama.localeCompare(b.nama, "id"));
  const { data: kartu } = siswa.length ? await db.from("kartu_siswa").select("siswa_id, dibuat_pada").eq("aktif", true).in("siswa_id", siswa.map((s) => s.id)) : { data: [] };
  const punyaKartu = new Map((kartu ?? []).map((k) => [k.siswa_id, k.dibuat_pada]));
  const belum = siswa.filter((s) => !punyaKartu.has(s.id)).length;
  return (
    <>
      <JudulHalaman judul="Kartu siswa" sub="Setiap siswa punya kode QR acak. Cetak ulang membuat kode baru dan langsung mematikan kartu lama (mis. kartu hilang)." />
      <PilihKelas daftar={kelasSemua} dipilih={kelas.id} dasar="?" />
      <Kartu judul={`${kelas.nama} · ${siswa.length - belum} dari ${siswa.length} siswa punya kartu`}>
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <TombolKonfirmasi aksi={buatKartuKelas.bind(null, kelas.id)} label={belum ? `Buat ${belum} kartu yang belum ada` : "Buat kartu yang belum ada"} bahaya={false} />
          <a href={`/dashboard/absensi-siswa/kartu/cetak?kelas=${kelas.id}`} target="_blank" rel="noopener" className="rounded-lg border border-line px-3 py-1.5 text-sm font-semibold hover:bg-paper">Cetak PDF kelas (10 kartu/lembar A4)</a>
          <a href={`/dashboard/absensi-siswa/kartu/paket?kelas=${kelas.id}`} className="rounded-lg border border-line px-3 py-1.5 text-sm font-semibold hover:bg-paper">Paket data percetakan (Excel)</a>
        </div>
        {siswa.length ? (
          <Tabel kepala={["Nama", "NIS", "Kartu", ""]}>
            {siswa.map((s) => (
              <tr key={s.id}>
                <td className={sel}>{s.nama}</td>
                <td className={sel}>{s.nis ?? "–"}</td>
                <td className={sel}>{punyaKartu.has(s.id) ? <Lencana warna="hijau">Aktif</Lencana> : <Lencana warna="abu">Belum dibuat</Lencana>}</td>
                <td className={sel}>
                  {punyaKartu.has(s.id) ? (
                    <span className="flex flex-wrap items-center gap-1">
                      <a href={`/dashboard/absensi-siswa/kartu/cetak?siswa=${s.id}`} target="_blank" rel="noopener" className="rounded-lg px-2.5 py-1.5 text-xs font-semibold text-brand-700 hover:bg-brand-50">Cetak</a>
                      <TombolKonfirmasi aksi={cetakUlangKartu.bind(null, s.id)} pesan={`Buat kode baru untuk ${s.nama}? Kartu lama akan langsung tidak berlaku.`} label="Cetak ulang (kode baru)" />
                    </span>
                  ) : null}
                </td>
              </tr>
            ))}
          </Tabel>
        ) : <Kosong>Belum ada siswa aktif di kelas ini.</Kosong>}
      </Kartu>
    </>
  );
}
