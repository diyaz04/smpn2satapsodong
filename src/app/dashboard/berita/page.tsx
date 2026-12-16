import type { Metadata } from "next";
import Link from "next/link";
import { JudulHalaman, Kartu, Kosong, Lencana, sel, Tabel } from "@/components/ui";
import { wajibIzin } from "@/lib/auth";
import { supabaseServer } from "@/lib/supabase/server";
import { tglWaktu } from "@/lib/teks";

export const metadata: Metadata = { title: "Berita" };

export default async function DaftarBerita() {
  await wajibIzin("berita.kelola");
  const db = await supabaseServer();
  const { data } = await db
    .from("berita")
    .select("id, judul, slug, kategori, status, tanggal_terbit, dibaca, penulis_nama, dibuat_pada")
    .order("dibuat_pada", { ascending: false })
    .limit(100);
  const sekarang = new Date().getTime();

  return (
    <>
      <JudulHalaman
        judul="Berita"
        sub="Tulis kabar sekolah. Berita yang terbit otomatis muncul di halaman Berita dan beranda."
        aksi={
          <Link href="/dashboard/berita/baru" className="rounded-xl bg-brand-800 px-4 py-2.5 text-sm font-bold text-white hover:bg-brand-700">
            + Tulis berita
          </Link>
        }
      />
      <Kartu>
        {data?.length ? (
          <Tabel kepala={["Judul", "Kategori", "Status", "Waktu terbit", "Dibaca", ""]}>
            {data.map((b) => {
              const terjadwal = b.status === "terbit" && b.tanggal_terbit && new Date(b.tanggal_terbit).getTime() > sekarang;
              return (
                <tr key={b.id}>
                  <td className={sel}>
                    <Link href={`/dashboard/berita/${b.id}`} className="font-semibold hover:text-brand-700 hover:underline">{b.judul}</Link>
                    <p className="text-xs text-muted">oleh {b.penulis_nama ?? "–"}</p>
                  </td>
                  <td className={sel}><Lencana warna="abu">{b.kategori}</Lencana></td>
                  <td className={sel}>
                    {b.status === "draft" ? <Lencana warna="abu">Draf</Lencana> : terjadwal ? <Lencana warna="emas">Terjadwal</Lencana> : <Lencana>Terbit</Lencana>}
                  </td>
                  <td className={`${sel} whitespace-nowrap text-muted`}>{b.tanggal_terbit ? tglWaktu(b.tanggal_terbit) : "–"}</td>
                  <td className={`${sel} text-muted`}>{b.dibaca}</td>
                  <td className={`${sel} whitespace-nowrap text-right`}>
                    {b.status === "terbit" && !terjadwal ? (
                      <Link href={`/berita/${b.slug}`} target="_blank" className="rounded-lg px-2.5 py-1.5 text-xs font-semibold text-muted hover:bg-paper">Lihat ↗</Link>
                    ) : null}
                    <Link href={`/dashboard/berita/${b.id}`} className="rounded-lg px-2.5 py-1.5 text-xs font-semibold text-brand-700 hover:bg-brand-50">Ubah</Link>
                  </td>
                </tr>
              );
            })}
          </Tabel>
        ) : (
          <Kosong>Belum ada berita. Klik “Tulis berita” untuk memulai.</Kosong>
        )}
      </Kartu>
    </>
  );
}
