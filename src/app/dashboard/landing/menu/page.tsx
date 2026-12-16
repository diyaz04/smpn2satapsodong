import type { Metadata } from "next";
import { FormAksi, TombolKirim } from "@/components/form";
import { Medan } from "@/components/landing/medan";
import { Kartu } from "@/components/ui";
import { wajibIzin } from "@/lib/auth";
import { HEADER_BAWAAN, MENU_BAWAAN } from "@/lib/landing/bawaan";
import { keTeks } from "@/lib/landing/bangun";
import { HEADER_BIDANG } from "@/lib/landing/bidang";
import type { MenuItem } from "@/lib/landing/tipe";
import { supabaseServer } from "@/lib/supabase/server";
import { simpanMenu } from "../actions";
import { DaftarMenu } from "./daftar-menu";

export const metadata: Metadata = { title: "Menu & Header" };

export default async function MenuHeader() {
  await wajibIzin("landing.kelola");
  const db = await supabaseServer();
  const { data } = await db.from("pengaturan").select("nilai").eq("kunci", "landing.menu").maybeSingle();
  const mentah = (data?.nilai ?? {}) as { item?: unknown };
  const tersimpan: MenuItem[] = (Array.isArray(mentah.item) ? mentah.item : [])
    .map((m) => keTeks(m))
    .filter((m) => m.label && m.href)
    .map((m) => ({ label: m.label, href: m.href }));
  const nilai = { ...HEADER_BAWAAN, ...keTeks(data?.nilai) };

  return (
    <FormAksi aksi={simpanMenu} className="max-w-3xl space-y-6">
      <Kartu judul="Menu navigasi">
        <p className="mb-4 text-sm text-muted">
          Maksimal 8 menu. Tujuan diisi alamat halaman di website ini (contoh <code className="font-mono">/berita</code>) atau alamat luar (<code className="font-mono">https://…</code>).
        </p>
        <DaftarMenu awal={tersimpan.length ? tersimpan : MENU_BAWAAN} />
      </Kartu>
      <Kartu judul="Header">
        <div className="grid gap-4 sm:grid-cols-2">
          {HEADER_BIDANG.map((b) => (
            <Medan key={b.nama} b={b} nilai={nilai[b.nama]} />
          ))}
        </div>
        <p className="mt-3 text-xs text-muted">
          Tombol <b>Login</b> untuk guru selalu tampil. Tombol Daftar SPMB baru aktif setelah modul SPMB (Tahap 4) selesai.
        </p>
      </Kartu>
      <div className="sticky bottom-4 flex justify-end">
        <div className="rounded-2xl border border-line bg-white p-2 shadow-lg">
          <TombolKirim>Simpan draf</TombolKirim>
        </div>
      </div>
    </FormAksi>
  );
}
