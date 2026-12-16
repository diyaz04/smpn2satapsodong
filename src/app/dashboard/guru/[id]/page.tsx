import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { TombolKonfirmasi } from "@/components/form";
import { JudulHalaman } from "@/components/ui";
import { wajibIzin } from "@/lib/auth";
import { supabaseServer } from "@/lib/supabase/server";
import { hapusGuru } from "../actions";
import { FormGuru } from "../form-guru";

export const metadata: Metadata = { title: "Ubah Guru" };

export default async function UbahGuru({ params, searchParams }: PageProps<"/dashboard/guru/[id]">) {
  await wajibIzin("guru.kelola");
  const { id } = await params;
  const sp = await searchParams;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const db = await supabaseServer();
  const [{ data: g }, { data: akun }, { data: terpakai }] = await Promise.all([
    db.from("guru").select("*, foto:berkas!guru_foto_berkas_id_fkey(url)").eq("id", id).maybeSingle(),
    db.from("profil").select("id, nama_lengkap, email").eq("aktif", true).order("nama_lengkap"),
    db.from("guru").select("profil_id").not("profil_id", "is", null),
  ]);
  if (!g) notFound();
  const dipakai = new Set((terpakai ?? []).map((t) => t.profil_id));
  const { foto, ...data } = g as typeof g & { foto: { url: string | null } | null };

  return (
    <>
      <Link href="/dashboard/guru" className="mb-3 inline-block text-sm font-semibold text-brand-700 hover:underline">← Data guru</Link>
      <JudulHalaman
        judul={g.nama}
        sub={g.aktif ? undefined : "Nonaktif"}
        aksi={<TombolKonfirmasi aksi={hapusGuru.bind(null, g.id)} label="Hapus" pesan={`Hapus ${g.nama}? Jadwal mengajarnya juga ikut terhapus. Jika sekadar sudah tidak bertugas, lebih baik nonaktifkan saja.`} />}
      />
      {sp.baru ? <p className="mb-4 rounded-xl bg-brand-50 px-4 py-3 text-sm font-medium text-brand-800">Data guru dibuat.</p> : null}
      <FormGuru guru={{ ...data, foto_url: foto?.url ?? null }} akun={(akun ?? []).map((a) => ({ ...a, dipakai: dipakai.has(a.id) }))} />
    </>
  );
}
