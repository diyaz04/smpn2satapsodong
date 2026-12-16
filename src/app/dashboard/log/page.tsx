import type { Metadata } from "next";
import { Kartu, Kosong, JudulHalaman, sel, Tabel } from "@/components/ui";
import { wajibIzin } from "@/lib/auth";
import { supabaseServer } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Log Aktivitas" };

const waktu = new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Jakarta" });

export default async function Log() {
  await wajibIzin("log.lihat");
  const db = await supabaseServer();
  const { data } = await db
    .from("log_aktivitas")
    .select("id, aksi, entitas, entitas_id, dibuat_pada, pelaku:profil(nama_lengkap)")
    .order("dibuat_pada", { ascending: false })
    .limit(200);

  return (
    <>
      <JudulHalaman judul="Log Aktivitas" sub="200 aktivitas terakhir: siapa melakukan apa dan kapan." />
      <Kartu>
        {data?.length ? (
          <Tabel kepala={["Waktu", "Pengguna", "Aktivitas", "Data"]}>
            {data.map((l) => {
              const pelaku = l.pelaku as unknown as { nama_lengkap: string } | null;
              return (
                <tr key={l.id}>
                  <td className={`${sel} whitespace-nowrap text-muted`}>{waktu.format(new Date(l.dibuat_pada))}</td>
                  <td className={`${sel} font-semibold`}>{pelaku?.nama_lengkap ?? "Sistem"}</td>
                  <td className={sel}>{l.aksi.replaceAll("_", " ")}</td>
                  <td className={`${sel} text-xs text-muted`}>{l.entitas ?? ""}</td>
                </tr>
              );
            })}
          </Tabel>
        ) : (
          <Kosong>Belum ada aktivitas.</Kosong>
        )}
      </Kartu>
    </>
  );
}
