import type { Metadata } from "next";
import Link from "next/link";
import { JudulHalaman, Kartu, Kosong, Lencana, sel, Tabel } from "@/components/ui";
import { wajibIzin } from "@/lib/auth";
import { supabaseServer } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Data Guru" };

export default async function DaftarGuru({ searchParams }: PageProps<"/dashboard/guru">) {
  await wajibIzin("guru.kelola");
  const sp = await searchParams;
  const q = (typeof sp.q === "string" ? sp.q : "").trim().slice(0, 60);
  const db = await supabaseServer();
  let kueri = db.from("guru").select("id, nama, nip, jenis, jabatan, status_pegawai, tampil_web, aktif, profil_id").order("aktif", { ascending: false }).order("urutan_web").order("nama").limit(500);
  if (q) kueri = kueri.ilike("nama", `%${q.replace(/[%_\\]/g, " ")}%`);
  const { data } = await kueri;

  return (
    <>
      <JudulHalaman
        judul="Data Guru & Staf"
        sub={`${data?.length ?? 0} orang${q ? ` untuk “${q}”` : ""}. Semua guru dan tenaga kependidikan, termasuk yang belum punya akun login.`}
        aksi={
          <div className="flex flex-wrap gap-2">
            <Link href="/dashboard/guru/impor" className="rounded-xl border border-line bg-white px-4 py-2.5 text-sm font-bold hover:bg-paper">Impor Excel</Link>
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a href="/dashboard/guru/ekspor" className="rounded-xl border border-line bg-white px-4 py-2.5 text-sm font-bold hover:bg-paper">Unduh Excel</a>
            <Link href="/dashboard/guru/baru" className="rounded-xl bg-brand-800 px-4 py-2.5 text-sm font-bold text-white hover:bg-brand-700">+ Tambah</Link>
          </div>
        }
      />
      <form className="mb-4" role="search">
        <input name="q" defaultValue={q} placeholder="Cari nama…" className="w-full max-w-sm rounded-xl border border-line bg-white px-3.5 py-2.5 text-sm outline-none focus:border-brand-600 focus:ring-4 focus:ring-brand-500/15" />
      </form>
      <Kartu>
        {data?.length ? (
          <Tabel kepala={["Nama", "Jabatan", "Status", "Akun", "Website", ""]}>
            {data.map((g) => (
              <tr key={g.id} className={g.aktif ? "" : "opacity-60"}>
                <td className={sel}>
                  <Link href={`/dashboard/guru/${g.id}`} className="font-semibold hover:text-brand-700 hover:underline">{g.nama}</Link>
                  <p className="text-xs text-muted">{g.nip ? `NIP ${g.nip}` : g.jenis === "tendik" ? "Tenaga kependidikan" : "Guru"}</p>
                </td>
                <td className={`${sel} text-muted`}>{g.jabatan ?? "–"}</td>
                <td className={sel}>{g.aktif ? <Lencana>{g.status_pegawai ?? "Aktif"}</Lencana> : <Lencana warna="abu">Nonaktif</Lencana>}</td>
                <td className={sel}>{g.profil_id ? <Lencana>Ada</Lencana> : <Lencana warna="abu">Belum</Lencana>}</td>
                <td className={sel}>{g.tampil_web ? <Lencana>Tampil</Lencana> : <Lencana warna="abu">Disembunyikan</Lencana>}</td>
                <td className={`${sel} text-right`}><Link href={`/dashboard/guru/${g.id}`} className="rounded-lg px-2.5 py-1.5 text-xs font-semibold text-brand-700 hover:bg-brand-50">Ubah</Link></td>
              </tr>
            ))}
          </Tabel>
        ) : (
          <Kosong>{q ? "Tidak ada yang cocok." : "Belum ada data guru. Tambah satu per satu atau impor dari Excel Dapodik."}</Kosong>
        )}
      </Kartu>
    </>
  );
}
