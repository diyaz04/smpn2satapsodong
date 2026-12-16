import type { Metadata } from "next";
import { FormAksi, TombolKirim } from "@/components/form";
import { Medan } from "@/components/landing/medan";
import { Kartu } from "@/components/ui";
import { wajibIzin } from "@/lib/auth";
import { keTeks, petaUrl } from "@/lib/landing/bangun";
import { PROFIL_BIDANG } from "@/lib/landing/bidang";
import { kunciBidang } from "@/lib/landing/validasi";
import { supabaseServer } from "@/lib/supabase/server";
import { simpanProfil } from "../actions";

export const metadata: Metadata = { title: "Halaman Profil" };

export default async function Profil() {
  await wajibIzin("landing.kelola");
  const db = await supabaseServer();
  const { data } = await db.from("pengaturan").select("nilai").eq("kunci", "landing.profil").maybeSingle();
  const nilai = keTeks(data?.nilai);
  const url = await petaUrl(db, [nilai.struktur_berkas_id]);

  return (
    <FormAksi aksi={simpanProfil} className="max-w-3xl space-y-6">
      <p className="text-sm text-muted">
        Isi halaman <b>Profil</b> di website. Bagian yang dikosongkan tidak ditampilkan. Sambutan Kepala Sekolah diatur di tab Bagian Beranda.
      </p>
      <Kartu>
        <div className="space-y-5">
          {PROFIL_BIDANG.map((b) => (
            <Medan key={b.nama} b={b} nilai={nilai[kunciBidang(b)]} gambar={{ id: nilai[kunciBidang(b)], url: url.get(nilai[kunciBidang(b)]) }} />
          ))}
        </div>
      </Kartu>
      <div className="sticky bottom-4 flex justify-end">
        <div className="rounded-2xl border border-line bg-white p-2 shadow-lg">
          <TombolKirim>Simpan draf</TombolKirim>
        </div>
      </div>
    </FormAksi>
  );
}
