import type { Metadata } from "next";
import { JudulHalaman, Kartu, Kosong, Lencana, Tabel, sel } from "@/components/ui";
import { wajibIzin } from "@/lib/auth";
import { supabaseServer } from "@/lib/supabase/server";
import { waktuWib } from "@/lib/absensi/hitung";
import { tglPanjang } from "@/lib/teks";
import { PanelKasus } from "./panel-kasus";

export const metadata: Metadata = { title: "Kasus & Surat" };

export default async function KasusSurat() {
  await wajibIzin("pelanggaran.kelola", "pelanggaran.atur");
  const db = await supabaseServer();
  const [{ data: surat }, { data: kasus }] = await Promise.all([
    db.from("surat_pelanggaran").select("id, nomor, jenis_surat, poin_saat_terbit, tindakan, kelas_nama, tanggal, status, siswa:siswa_id(nama)").order("dibuat_pada", { ascending: false }).limit(100),
    db.from("kasus_bk").select("id, status, ringkasan, dibuat_pada, siswa:siswa_id(nama), catatan:catatan_pembinaan(id, tanggal, catatan)").order("dibuat_pada", { ascending: false }).limit(100),
  ]);
  type S = { id: string; nomor: string; jenis_surat: string; poin_saat_terbit: number; tindakan: string; kelas_nama: string | null; tanggal: string; status: string; siswa: { nama: string } | null };
  type K = { id: string; status: string; ringkasan: string; dibuat_pada: string; siswa: { nama: string } | null; catatan: { id: string; tanggal: string; catatan: string }[] };
  const daftarSurat = (surat ?? []) as unknown as S[];
  const daftarKasus = (kasus ?? []) as unknown as K[];
  const baru = daftarSurat.filter((s) => s.status === "baru").length;
  return (
    <>
      <JudulHalaman judul="Kasus & surat" sub="Surat dibuat otomatis saat poin siswa melewati ambang. Cetak PDF, tanda tangani, dan serahkan lewat wali kelas. Kasus dipantau guru BK." />
      {baru ? <p className="mb-4 rounded-xl bg-gold/15 px-4 py-3 text-sm font-medium">🔔 {baru} surat baru belum dicetak.</p> : null}
      <div className="space-y-6">
        <Kartu judul="Surat peringatan & panggilan">
          {daftarSurat.length ? (
            <Tabel kepala={["Nomor", "Siswa", "Poin", "Tindak lanjut", "Status", ""]}>
              {daftarSurat.map((s) => (
                <tr key={s.id}>
                  <td className={sel}>{s.nomor}<span className="block text-xs text-muted">{tglPanjang(s.tanggal)}</span></td>
                  <td className={sel}>{s.siswa?.nama ?? "–"}{s.kelas_nama ? <span className="text-muted"> · {s.kelas_nama}</span> : null}</td>
                  <td className={`${sel} font-bold`}>{s.poin_saat_terbit}</td>
                  <td className={sel}><Lencana warna={s.jenis_surat === "panggilan" ? "merah" : "emas"}>{s.jenis_surat === "panggilan" ? "Panggilan" : "Peringatan"}</Lencana><span className="block text-xs text-muted">{s.tindakan}</span></td>
                  <td className={sel}>{s.status === "baru" ? <Lencana warna="emas">Belum dicetak</Lencana> : <Lencana warna="hijau">Sudah dicetak</Lencana>}</td>
                  <td className={sel}><a href={`/dashboard/pelanggaran/surat/${s.id}`} target="_blank" rel="noopener" className="rounded-lg border border-line px-3 py-1.5 text-xs font-bold hover:bg-paper">Cetak PDF</a></td>
                </tr>
              ))}
            </Tabel>
          ) : <Kosong>Belum ada surat. Surat muncul otomatis saat poin siswa mencapai ambang.</Kosong>}
        </Kartu>
        <Kartu judul="Kasus & pembinaan BK">
          {daftarKasus.length ? <PanelKasus hariIni={waktuWib(new Date()).tanggal} kasus={daftarKasus.map((k) => ({ id: k.id, status: k.status, ringkasan: k.ringkasan, siswa: k.siswa?.nama ?? "–", tanggal: tglPanjang(k.dibuat_pada.slice(0, 10)), catatan: [...k.catatan].sort((a, b) => b.tanggal.localeCompare(a.tanggal)).map((c) => ({ id: c.id, tanggal: tglPanjang(c.tanggal), catatan: c.catatan })) }))} /> : <Kosong>Belum ada kasus. Kasus dibuka otomatis saat surat pertama terbit.</Kosong>}
        </Kartu>
      </div>
    </>
  );
}
