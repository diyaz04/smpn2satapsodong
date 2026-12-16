import Link from "next/link";
import { Suspense } from "react";
import { Ikon } from "@/components/ikon";
import { JudulHalaman, Kartu, Lencana } from "@/components/ui";
import { NAMA_PERAN, wajibLogin } from "@/lib/auth";
import { menuUntuk } from "@/lib/menu";
import { supabaseServer } from "@/lib/supabase/server";
import { Ringkasan } from "./ringkasan";

export const instant = false;

function sapaan() {
  const jam = Number(new Intl.DateTimeFormat("id-ID", { hour: "numeric", hour12: false, timeZone: "Asia/Jakarta" }).format(new Date()));
  if (jam < 11) return "Selamat pagi";
  if (jam < 15) return "Selamat siang";
  if (jam < 18) return "Selamat sore";
  return "Selamat malam";
}

export default async function Beranda({ searchParams }: PageProps<"/dashboard">) {
  const p = await wajibLogin();
  const sp = await searchParams;
  const supabase = await supabaseServer();
  const [{ data: ta }, { data: smt }] = await Promise.all([
    supabase.from("tahun_ajaran").select("nama").eq("aktif", true).maybeSingle(),
    supabase.from("semester").select("nama").eq("aktif", true).maybeSingle(),
  ]);
  const pintasan = menuUntuk(p.peran, p.izin)
    .flatMap((g) => g.item)
    .filter((i) => i.href !== "/dashboard");

  const tanggal = new Intl.DateTimeFormat("id-ID", { dateStyle: "full", timeZone: "Asia/Jakarta" }).format(new Date());

  return (
    <>
      {sp.ditolak ? (
        <p className="mb-5 rounded-xl bg-alert/10 px-4 py-3 text-sm font-medium text-alert">
          Anda tidak punya izin membuka halaman tersebut. Hubungi admin jika seharusnya bisa.
        </p>
      ) : null}

      <JudulHalaman judul={`${sapaan()}, ${p.nama.split(" ")[0]}`} sub={tanggal} />

      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <Kartu>
          <p className="text-xs font-semibold uppercase tracking-wide text-muted">Tahun ajaran aktif</p>
          <p className="mt-1 text-xl font-extrabold">{ta?.nama ?? "Belum diatur"}</p>
        </Kartu>
        <Kartu>
          <p className="text-xs font-semibold uppercase tracking-wide text-muted">Semester</p>
          <p className="mt-1 text-xl font-extrabold capitalize">{smt?.nama ?? "Belum diatur"}</p>
        </Kartu>
        <Kartu>
          <p className="text-xs font-semibold uppercase tracking-wide text-muted">Peran Anda</p>
          <p className="mt-1 text-xl font-extrabold">{NAMA_PERAN[p.peran]}</p>
          {p.waliKelas ? <Lencana warna="emas">Wali Kelas</Lencana> : null}
        </Kartu>
      </div>

      {!ta && p.peran === "admin" ? (
        <Kartu className="mb-6 border-gold/60 bg-gold/10">
          <p className="font-bold">Langkah pertama</p>
          <p className="mt-1 text-sm text-muted">
            Atur tahun ajaran, semester, kelas, dan mata pelajaran di{" "}
            <Link href="/dashboard/master" className="font-semibold text-brand-700 underline">Data Master</Link>, lalu buat akun guru di{" "}
            <Link href="/dashboard/pengguna" className="font-semibold text-brand-700 underline">Pengguna & Hak Akses</Link>.
          </p>
        </Kartu>
      ) : null}

      <Suspense fallback={<div className="mb-8 h-28 animate-pulse rounded-2xl bg-white/60" aria-hidden />}>
        <Ringkasan />
      </Suspense>

      <h2 className="mb-3 font-bold">Menu Anda</h2>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {pintasan.map((i) =>
          i.segera ? (
            <div key={i.href} className="flex items-center gap-3 rounded-2xl border border-dashed border-line bg-white/60 p-4 text-muted">
              <Ikon nama={i.ikon} className="size-6" />
              <div>
                <p className="text-sm font-semibold">{i.label}</p>
                <p className="text-xs">Segera · {i.segera}</p>
              </div>
            </div>
          ) : (
            <Link key={i.href} href={i.href} className="flex items-center gap-3 rounded-2xl border border-line bg-white p-4 shadow-sm transition hover:border-brand-500 hover:shadow">
              <span className="grid size-10 place-items-center rounded-xl bg-brand-50 text-brand-800">
                <Ikon nama={i.ikon} />
              </span>
              <p className="text-sm font-bold">{i.label}</p>
            </Link>
          ),
        )}
      </div>
    </>
  );
}
