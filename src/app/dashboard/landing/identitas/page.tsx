import type { Metadata } from "next";
import { FormAksi, TombolKirim } from "@/components/form";
import { Medan } from "@/components/landing/medan";
import { Kartu } from "@/components/ui";
import { wajibIzin } from "@/lib/auth";
import { IDENTITAS_BAWAAN } from "@/lib/landing/bawaan";
import { keTeks, petaUrl } from "@/lib/landing/bangun";
import { IDENTITAS_BIDANG } from "@/lib/landing/bidang";
import { kunciBidang } from "@/lib/landing/validasi";
import { supabaseServer } from "@/lib/supabase/server";
import { simpanIdentitas } from "../actions";

export const metadata: Metadata = { title: "Identitas Sekolah" };

export default async function Identitas() {
  await wajibIzin("landing.kelola");
  const db = await supabaseServer();
  const { data } = await db.from("pengaturan").select("nilai").eq("kunci", "sekolah.identitas").maybeSingle();
  const nilai = { ...IDENTITAS_BAWAAN, ...keTeks(data?.nilai) };
  const url = await petaUrl(db, [nilai.logo_berkas_id, nilai.seo_gambar_berkas_id]);

  return (
    <FormAksi aksi={simpanIdentitas} className="max-w-3xl space-y-6">
      {IDENTITAS_BIDANG.map((g) => (
        <Kartu key={g.grup} judul={g.grup}>
          <div className="grid gap-4 sm:grid-cols-2">
            {g.bidang.map((b) => (
              <div key={b.nama} className={b.tipe === "area" || b.tipe === "gambar" || b.nama === "nama" ? "sm:col-span-2" : ""}>
                <Medan
                  b={b}
                  nilai={nilai[kunciBidang(b)]}
                  gambar={{ id: nilai[kunciBidang(b)], url: url.get(nilai[kunciBidang(b)]) }}
                />
              </div>
            ))}
          </div>
        </Kartu>
      ))}
      <div className="sticky bottom-4 flex justify-end">
        <div className="rounded-2xl border border-line bg-white p-2 shadow-lg">
          <TombolKirim>Simpan draf</TombolKirim>
        </div>
      </div>
    </FormAksi>
  );
}
