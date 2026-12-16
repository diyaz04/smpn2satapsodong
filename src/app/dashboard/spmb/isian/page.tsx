import type { Metadata } from "next";
import { JudulHalaman, Kartu } from "@/components/ui";
import { wajibIzin } from "@/lib/auth";
import { supabaseServer } from "@/lib/supabase/server";
import { FIELD_INTI } from "@/lib/spmb/inti";
import { FormField, type Field } from "../form-jalur";

export const metadata: Metadata = { title: "Isian Tambahan SPMB" };

export default async function IsianSpmb() {
  await wajibIzin("spmb.kelola");
  const db = await supabaseServer();
  const { data } = await db.from("spmb_field").select("*").order("urutan").order("label");
  return (
    <>
      <JudulHalaman judul="Isian Tambahan" sub="Tambah pertanyaan sendiri di formulir pendaftaran. Isian bawaan (nama, NISN, alamat, dst.) terkunci agar data bisa masuk ke Data Siswa." />
      <div className="space-y-6">
        <Kartu judul="Isian bawaan (terkunci)">
          <p className="text-sm text-muted">{FIELD_INTI.map((f) => f.label.replace(/ sesuai.*$/, "")).join(" · ")}</p>
        </Kartu>
        {(data ?? []).map((f) => <Kartu key={f.id} judul={`${f.label}${f.aktif ? "" : " (disembunyikan)"}`}><FormField f={f as unknown as Field} /></Kartu>)}
        <Kartu judul="Tambah isian"><FormField /></Kartu>
      </div>
    </>
  );
}
