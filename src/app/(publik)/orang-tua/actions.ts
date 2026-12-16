"use server";

import { redirect } from "next/navigation";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { bersihkanNisn, tanggalSah } from "@/lib/portal/inti";
import { catatGagal, cocokkanSiswa, terkunci } from "@/lib/portal/data";
import { akhiriSesi, mulaiSesi } from "@/lib/portal/sesi";

export type HasilMasuk = { pesan: string } | null;

const GALAT = "NISN atau tanggal lahir tidak cocok. Periksa kembali data pada kartu siswa.";

export async function masukPortal(_: HasilMasuk, fd: FormData): Promise<HasilMasuk> {
  const nisn = bersihkanNisn(String(fd.get("nisn") ?? ""));
  const tgl = String(fd.get("tanggal_lahir") ?? "");
  if (nisn.length < 5 || !tanggalSah(tgl)) return { pesan: GALAT };
  let siswaId: string | null;
  try {
    const db = supabaseAdmin();
    if (await terkunci(db, nisn)) return { pesan: "Terlalu banyak percobaan yang salah. Coba lagi 15 menit lagi." };
    siswaId = await cocokkanSiswa(db, nisn, tgl);
    if (!siswaId) {
      await catatGagal(db, nisn);
      return { pesan: GALAT };
    }
  } catch (e) {
    console.error("masukPortal gagal:", e);
    return { pesan: "Terjadi kesalahan di server. Coba lagi sebentar lagi." };
  }
  await mulaiSesi(siswaId);
  redirect("/orang-tua");
}

export async function keluarPortal() {
  await akhiriSesi();
  redirect("/orang-tua");
}
