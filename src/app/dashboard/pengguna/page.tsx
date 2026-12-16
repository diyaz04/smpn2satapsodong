import type { Metadata } from "next";
import Link from "next/link";
import { JudulHalaman, Kartu, Kosong, Lencana, sel, Tabel } from "@/components/ui";
import { NAMA_PERAN, wajibIzin, type Peran } from "@/lib/auth";
import { supabaseServer } from "@/lib/supabase/server";
import { FormAkunBaru } from "./komponen";

export const metadata: Metadata = { title: "Pengguna & Hak Akses" };

export default async function HalamanPengguna() {
  await wajibIzin("pengguna.kelola");
  const supabase = await supabaseServer();
  const [{ data: daftar }, { data: kelas }, { data: tambahan }] = await Promise.all([
    supabase.from("profil").select("id, nama_lengkap, email, peran, aktif").order("nama_lengkap"),
    supabase.from("kelas").select("nama, wali_kelas_id, tahun_ajaran!inner(aktif)").eq("tahun_ajaran.aktif", true),
    supabase.from("izin_pengguna").select("user_id"),
  ]);
  const wali = new Map((kelas ?? []).filter((k) => k.wali_kelas_id).map((k) => [k.wali_kelas_id as string, k.nama]));
  const jumlahIzin = new Map<string, number>();
  for (const t of tambahan ?? []) jumlahIzin.set(t.user_id, (jumlahIzin.get(t.user_id) ?? 0) + 1);

  return (
    <>
      <JudulHalaman judul="Pengguna & Hak Akses" sub="Akun dashboard untuk guru, BK, kepala sekolah, dan operator." />
      <div className="grid items-start gap-6 xl:grid-cols-[1fr_360px]">
        <Kartu judul={`Daftar akun (${daftar?.length ?? 0})`}>
          {daftar?.length ? (
            <Tabel kepala={["Nama", "Peran", "Status", ""]}>
              {daftar.map((u) => (
                <tr key={u.id}>
                  <td className={sel}>
                    <p className="font-semibold">{u.nama_lengkap}</p>
                    <p className="text-xs text-muted">{u.email}</p>
                  </td>
                  <td className={sel}>
                    <div className="flex flex-wrap gap-1">
                      <Lencana warna={u.peran === "admin" ? "emas" : "hijau"}>{NAMA_PERAN[u.peran as Peran]}</Lencana>
                      {wali.has(u.id) ? <Lencana warna="abu">Wali {wali.get(u.id)}</Lencana> : null}
                      {jumlahIzin.get(u.id) ? <Lencana warna="abu">+{jumlahIzin.get(u.id)} izin</Lencana> : null}
                    </div>
                  </td>
                  <td className={sel}>{u.aktif ? <Lencana>Aktif</Lencana> : <Lencana warna="merah">Nonaktif</Lencana>}</td>
                  <td className={`${sel} text-right`}>
                    <Link href={`/dashboard/pengguna/${u.id}`} className="rounded-lg px-3 py-1.5 text-sm font-semibold text-brand-700 hover:bg-brand-50">
                      Atur
                    </Link>
                  </td>
                </tr>
              ))}
            </Tabel>
          ) : (
            <Kosong>Belum ada akun.</Kosong>
          )}
        </Kartu>
        <Kartu judul="Tambah akun">
          <FormAkunBaru />
        </Kartu>
      </div>
    </>
  );
}
