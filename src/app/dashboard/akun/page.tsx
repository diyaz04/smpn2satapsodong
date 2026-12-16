import type { Metadata } from "next";
import { FormAksi, kelasInput, TombolKirim } from "@/components/form";
import { JudulHalaman, Kartu, Label, Lencana } from "@/components/ui";
import { NAMA_PERAN, wajibLogin } from "@/lib/auth";
import { supabaseServer } from "@/lib/supabase/server";
import { gantiPassword, simpanProfil } from "./actions";
import { FotoProfil } from "./foto-profil";

export const metadata: Metadata = { title: "Akun Saya" };

export default async function AkunSaya() {
  const p = await wajibLogin();
  const supabase = await supabaseServer();
  const { data: profil } = await supabase.from("profil").select("nama_lengkap, nip, no_hp").eq("id", p.id).single();
  const inisial = p.nama.split(" ").map((k) => k[0]).slice(0, 2).join("").toUpperCase();

  return (
    <>
      <JudulHalaman judul="Akun Saya" sub={p.email} />
      <div className="grid gap-6 xl:grid-cols-2">
        <Kartu judul="Profil">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
            <FotoProfil fotoUrl={p.fotoUrl} inisial={inisial} />
            <div className="flex gap-1.5">
              <Lencana>{NAMA_PERAN[p.peran]}</Lencana>
              {p.waliKelas ? <Lencana warna="emas">Wali Kelas</Lencana> : null}
            </div>
          </div>
          <FormAksi aksi={simpanProfil}>
            <Label teks="Nama lengkap (dengan gelar)">
              <input name="nama_lengkap" defaultValue={profil?.nama_lengkap ?? ""} required className={kelasInput} />
            </Label>
            <div className="grid gap-4 sm:grid-cols-2">
              <Label teks="NIP / NUPTK">
                <input name="nip" defaultValue={profil?.nip ?? ""} className={kelasInput} inputMode="numeric" />
              </Label>
              <Label teks="Nomor HP / WhatsApp">
                <input name="no_hp" defaultValue={profil?.no_hp ?? ""} className={kelasInput} inputMode="tel" placeholder="08…" />
              </Label>
            </div>
            <TombolKirim>Simpan profil</TombolKirim>
          </FormAksi>
        </Kartu>

        <Kartu judul="Ganti password">
          <FormAksi aksi={gantiPassword} resetSetelahBerhasil>
            <Label teks="Password lama">
              <input name="lama" type="password" autoComplete="current-password" required className={kelasInput} />
            </Label>
            <Label teks="Password baru" catatan="Minimal 8 karakter.">
              <input name="baru" type="password" autoComplete="new-password" minLength={8} required className={kelasInput} />
            </Label>
            <Label teks="Ulangi password baru">
              <input name="ulang" type="password" autoComplete="new-password" required className={kelasInput} />
            </Label>
            <TombolKirim>Ganti password</TombolKirim>
          </FormAksi>
        </Kartu>
      </div>
    </>
  );
}
