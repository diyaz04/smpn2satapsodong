import type { Metadata } from "next";
import { JudulHalaman, Kartu } from "@/components/ui";
import { wajibIzin } from "@/lib/auth";
import { supabaseServer } from "@/lib/supabase/server";
import { FormBiodata } from "../form-biodata";

export const metadata: Metadata = { title: "Pendaftar Manual SPMB" };

export default async function PendaftarBaru() {
  await wajibIzin("spmb.kelola");
  const db = await supabaseServer();
  const [{ data: jalur }, { data: field }] = await Promise.all([
    db.from("spmb_jalur").select("id, nama").eq("aktif", true).order("urutan"),
    db.from("spmb_field").select("kunci, label, tipe, wajib, pilihan").eq("aktif", true).order("urutan"),
  ]);
  return (
    <>
      <JudulHalaman judul="Pendaftar Manual" sub="Untuk calon peserta didik yang mendaftar langsung ke sekolah. Berkas bisa diunggah di halaman berikutnya." />
      <Kartu>
        {(jalur ?? []).length === 0 ? <p className="text-sm text-muted">Buat jalur pendaftaran dulu di tab “Jalur & Berkas”.</p> : <FormBiodata jalur={jalur ?? []} field={(field ?? []).map((f) => ({ ...f, pilihan: (f.pilihan as string[]) ?? [] })) as never} />}
      </Kartu>
    </>
  );
}
