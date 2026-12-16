import Image from "next/image";
import Link from "next/link";
import { Markdown } from "@/components/markdown";
import { beritaTerbaru, fotoTerbaru, type BeritaRingkas, type ItemGaleri } from "@/lib/landing/publik";
import type { BagianSnap, LandingSnap } from "@/lib/landing/tipe";
import { potong, teksPolos } from "@/lib/teks";
import { Hero, type Slide } from "./hero";
import { IkonP } from "./ikon";
import { KartuBerita } from "./kartu-berita";
import { KontakIsi } from "./kontak";
import { Bagian, KepalaBagian, TautanPanah, wadah } from "./umum";

const WARNA_IKON = ["bg-alert/10 text-alert", "bg-gold/20 text-gold-dark", "bg-brand-50 text-brand-600", "bg-blue-50 text-blue-700"];
const KOLOM_STATISTIK: Record<number, string> = { 1: "lg:grid-cols-1", 2: "lg:grid-cols-2", 3: "lg:grid-cols-3", 4: "lg:grid-cols-4", 5: "lg:grid-cols-5", 6: "lg:grid-cols-6" };

type Konteks = { data: LandingSnap; berita: BeritaRingkas[]; foto: ItemGaleri[] };

/** Apakah bagian ini punya sesuatu untuk ditampilkan? Bagian kosong disembunyikan otomatis. */
function adaIsi(b: BagianSnap, { berita, foto, data }: Konteks) {
  switch (b.kunci) {
    case "hero":
    case "kontak":
      return true;
    case "sambutan":
      return Boolean(b.konten.teks);
    case "guru":
      return daftarGuru(b).length > 0;
    case "spmb":
      return Boolean(b.konten.judul);
    case "berita":
      return berita.length > 0;
    case "galeri":
      return foto.length > 0;
    default:
      return b.item.length > 0 && Boolean(data);
  }
}

/** Guru/staf yang ditampilkan menurut pilihan operator (semua atau guru saja). */
function daftarGuru(b: BagianSnap) {
  return b.konten.tampilkan === "guru" ? b.item.filter((i) => i.data.jenis === "guru") : b.item;
}

function Pengumuman({ b }: { b: BagianSnap }) {
  const daftar = b.item.filter((i) => i.data.teks);
  const isi = (kunci: string) =>
    daftar.map((i, n) => (
      <span key={`${kunci}${n}`} className="mx-8 inline-block">
        {i.data.tautan ? <Link href={i.data.tautan} className="hover:text-gold hover:underline">{i.data.teks}</Link> : i.data.teks}
      </span>
    ));
  return (
    <div className="bg-brand-950 text-sm text-white">
      <div className={`${wadah} flex items-center gap-4 py-2.5`}>
        <span className="flex shrink-0 items-center gap-1.5 rounded-full bg-gold px-3 py-1 text-xs font-extrabold tracking-wider text-brand-950">
          <IkonP nama="mega" className="size-3.5" /> {b.konten.label || "PENGUMUMAN"}
        </span>
        <div className="relative min-w-0 flex-1 overflow-hidden [mask-image:linear-gradient(90deg,transparent,#000_4%,#000_96%,transparent)]">
          <div className="animate-ticker flex w-max whitespace-nowrap">
            <div>{isi("a")}</div>
            <div aria-hidden>{isi("b")}</div>
          </div>
        </div>
      </div>
    </div>
  );
}

function BagianHero({ b, data }: { b: BagianSnap; data: LandingSnap }) {
  const nama = data.identitas.nama;
  const slides: Slide[] = b.item.length
    ? b.item.map((i) => ({
        lencana: i.data.lencana ?? "",
        judul: i.data.judul ?? "",
        isi: i.data.isi ?? "",
        tombol_label: i.data.tombol_label ?? "",
        tombol_href: i.data.tombol_href ?? "",
        tombol2_label: i.data.tombol2_label ?? "",
        tombol2_href: i.data.tombol2_href ?? "",
      }))
    : [
        {
          lencana: "Selamat datang di website resmi",
          judul: nama.replace(/(Satu Atap \d+)/i, "*$1*"),
          isi: [data.identitas.tagline, "Informasi, kegiatan, dan layanan sekolah."].filter(Boolean).join(" · "),
          tombol_label: "Kenali sekolah kami",
          tombol_href: "/profil",
          tombol2_label: "Kabar terbaru",
          tombol2_href: "/berita",
        },
      ];
  return <Hero slides={slides} logo={data.identitas.logo_url || "/logo-512.png"} nama={nama} />;
}

function BagianSambutan({ b, data, abu }: { b: BagianSnap; data: LandingSnap; abu: boolean }) {
  const k = b.konten;
  const visi = teksPolos(data.profil.visi ?? "");
  const misi = teksPolos(data.profil.misi ?? "");
  return (
    <Bagian id="sambutan" abu={abu}>
      <div className="grid items-center gap-14 lg:grid-cols-[380px_1fr]">
        <div className="relative mx-auto w-full max-w-sm pb-8">
          <div className="relative aspect-[4/5] overflow-hidden rounded-[2rem] bg-gradient-to-br from-brand-600 to-brand-900 shadow-2xl">
            {k.foto_url ? (
              <Image src={k.foto_url} alt={k.nama ? `Foto ${k.nama}` : "Foto Kepala Sekolah"} fill sizes="380px" className="object-cover" />
            ) : (
              <Image src={data.identitas.logo_url || "/logo-512.png"} alt="" fill sizes="380px" className="object-contain p-14 opacity-90" />
            )}
          </div>
          {k.nama ? (
            <div className="absolute inset-x-4 bottom-0 rounded-2xl border-l-4 border-gold bg-white p-4 shadow-xl">
              <b className="block font-extrabold">{k.nama}</b>
              <small className="text-muted">{k.jabatan}</small>
            </div>
          ) : null}
        </div>
        <div>
          <KepalaBagian eyebrow={k.eyebrow} judul={k.judul} />
          <div className="-mt-4 border-l-4 border-gold pl-6">
            <Markdown teks={k.teks} />
          </div>
          {visi || misi ? (
            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              {visi ? (
                <div className="rounded-2xl bg-brand-50 p-5">
                  <b className="mb-1.5 flex items-center gap-2 text-brand-800"><IkonP nama="sparkle" className="size-4" />Visi</b>
                  <p className="text-sm leading-relaxed text-ink/80">{potong(visi, 170)}</p>
                </div>
              ) : null}
              {misi ? (
                <div className="rounded-2xl bg-gold/15 p-5">
                  <b className="mb-1.5 flex items-center gap-2 text-gold-dark"><IkonP nama="shield" className="size-4" />Misi</b>
                  <p className="text-sm leading-relaxed text-ink/80">{potong(misi, 170)}</p>
                </div>
              ) : null}
            </div>
          ) : null}
          <p className="mt-7"><TautanPanah href="/profil">Profil lengkap sekolah</TautanPanah></p>
        </div>
      </div>
    </Bagian>
  );
}

function BagianStatistik({ b }: { b: BagianSnap }) {
  const n = Math.min(b.item.length, 6);
  return (
    <section className="bg-white py-10">
      <div className={wadah}>
        <div className={`grid grid-cols-2 gap-px overflow-hidden rounded-3xl bg-white/10 shadow-xl ${KOLOM_STATISTIK[n]}`}>
          {b.item.map((i) => (
            <div key={i.id} className="bg-gradient-to-br from-brand-900 to-brand-800 px-6 py-8 text-center text-white">
              <div className="text-4xl font-extrabold tracking-tight text-gold sm:text-5xl">{i.data.angka}</div>
              <div className="mt-2 text-sm font-medium text-white/80">{i.data.label}</div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function BagianKeunggulan({ b, abu }: { b: BagianSnap; abu: boolean }) {
  return (
    <Bagian abu={abu}>
      <KepalaBagian eyebrow={b.konten.eyebrow} judul={b.konten.judul} lead={b.konten.lead} />
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {b.item.map((i, n) => (
          <div key={i.id} className="rounded-3xl border border-line bg-white p-6 shadow-sm transition hover:-translate-y-1 hover:shadow-lg">
            <span className={`mb-4 grid size-14 place-items-center rounded-2xl ${WARNA_IKON[n % WARNA_IKON.length]}`}>
              <IkonP nama={i.data.ikon || "sparkle"} className="size-7" />
            </span>
            <h3 className="text-lg font-extrabold">{i.data.judul}</h3>
            {i.data.teks ? <p className="mt-2 text-sm leading-relaxed text-muted">{i.data.teks}</p> : null}
          </div>
        ))}
      </div>
    </Bagian>
  );
}

function BagianFasilitas({ b, abu }: { b: BagianSnap; abu: boolean }) {
  return (
    <Bagian abu={abu}>
      <KepalaBagian eyebrow={b.konten.eyebrow} judul={b.konten.judul} />
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {b.item.map((i) => (
          <figure key={i.id} className="overflow-hidden rounded-3xl border border-line bg-white shadow-sm">
            <div className="relative aspect-[4/3] bg-gradient-to-br from-brand-600 to-brand-900">
              {i.gambar ? (
                <Image src={i.gambar.url} alt={i.data.judul ?? ""} fill sizes="(min-width:1024px) 380px, (min-width:640px) 50vw, 100vw" className="object-cover" />
              ) : (
                <IkonP nama="image" className="absolute left-1/2 top-1/2 size-12 -translate-x-1/2 -translate-y-1/2 text-white/40" />
              )}
            </div>
            <figcaption className="p-5">
              <b className="block text-lg font-extrabold">{i.data.judul}</b>
              {i.data.teks ? <span className="mt-1 block text-sm text-muted">{i.data.teks}</span> : null}
            </figcaption>
          </figure>
        ))}
      </div>
    </Bagian>
  );
}

function BagianEkskul({ b, abu }: { b: BagianSnap; abu: boolean }) {
  return (
    <Bagian abu={abu}>
      <KepalaBagian eyebrow={b.konten.eyebrow} judul={b.konten.judul} lead={b.konten.lead} />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {b.item.map((i) => (
          <div key={i.id} className="flex items-center gap-4 rounded-2xl border border-line bg-white p-4 shadow-sm">
            <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-700">
              <IkonP nama={i.data.ikon || "sparkle"} />
            </span>
            <div>
              <b className="block font-extrabold">{i.data.judul}</b>
              {i.data.teks ? <span className="text-sm text-muted">{i.data.teks}</span> : null}
            </div>
          </div>
        ))}
      </div>
    </Bagian>
  );
}

function BagianPrestasi({ b, abu }: { b: BagianSnap; abu: boolean }) {
  return (
    <Bagian abu={abu}>
      <KepalaBagian eyebrow={b.konten.eyebrow} judul={b.konten.judul} />
      <ul className="grid gap-3 md:grid-cols-2">
        {b.item.map((i) => (
          <li key={i.id} className="flex items-center gap-4 rounded-2xl border border-line bg-white p-4 shadow-sm">
            <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-gold/20 text-gold-dark">
              <IkonP nama="award" />
            </span>
            <div className="min-w-0 flex-1">
              <b className="block font-extrabold leading-snug">{i.data.judul}</b>
              {i.data.keterangan ? <span className="text-sm text-muted">{i.data.keterangan}</span> : null}
            </div>
            {i.data.tahun ? <span className="rounded-lg bg-brand-50 px-2.5 py-1 text-xs font-bold text-brand-800">{i.data.tahun}</span> : null}
          </li>
        ))}
      </ul>
    </Bagian>
  );
}

function BagianGuru({ b, abu }: { b: BagianSnap; abu: boolean }) {
  return (
    <Bagian id="guru" abu={abu}>
      <KepalaBagian eyebrow={b.konten.eyebrow} judul={b.konten.judul} lead={b.konten.lead} />
      <ul className="grid grid-cols-2 gap-5 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
        {daftarGuru(b).map((g) => (
          <li key={g.id} className="rounded-3xl border border-line bg-white p-4 text-center shadow-sm transition hover:-translate-y-1 hover:shadow-lg">
            <div className="relative mx-auto mb-3 aspect-square w-full max-w-36 overflow-hidden rounded-2xl bg-gradient-to-br from-brand-600 to-brand-900">
              {g.gambar ? (
                <Image src={g.gambar.url} alt={g.data.nama ?? ""} fill sizes="160px" className="object-cover" />
              ) : (
                <span className="absolute inset-0 grid place-items-center text-4xl font-extrabold text-white/80">{(g.data.nama ?? "?").replace(/^(Drs?\.|Hj?\.|Ir\.)\s*/i, "")[0]}</span>
              )}
            </div>
            <b className="block text-sm font-extrabold leading-snug">{g.data.nama}</b>
            {g.data.jabatan ? <span className="mt-0.5 block text-xs text-muted">{g.data.jabatan}</span> : null}
          </li>
        ))}
      </ul>
    </Bagian>
  );
}

function BagianSpmb({ b }: { b: BagianSnap }) {
  return (
    <section id="spmb" className="bg-white py-10 sm:py-14">
      <div className={wadah}>
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-brand-950 via-brand-900 to-brand-700 px-6 py-10 text-white sm:px-12 sm:py-14">
          <div className="absolute -right-16 -top-20 size-72 rounded-full bg-gold/15 blur-3xl" aria-hidden />
          <div className="relative flex flex-wrap items-center justify-between gap-6">
            <div className="max-w-2xl">
              {b.konten.eyebrow ? <span className="mb-2 inline-block text-xs font-bold uppercase tracking-[0.18em] text-gold">{b.konten.eyebrow}</span> : null}
              <h2 className="text-3xl font-extrabold tracking-tight sm:text-4xl">{b.konten.judul}</h2>
              {b.konten.lead ? <p className="mt-3 text-lg text-white/80">{b.konten.lead}</p> : null}
            </div>
            <div className="flex flex-wrap gap-3">
              <Link href="/spmb" className="rounded-xl bg-gold px-6 py-3.5 font-extrabold text-brand-950 shadow-lg transition hover:brightness-95">{b.konten.tombol || "Lihat info & daftar"}</Link>
              <Link href="/spmb/status" className="rounded-xl border border-white/30 px-6 py-3.5 font-bold text-white transition hover:bg-white/10">Cek status</Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function BagianBerita({ b, berita, abu }: { b: BagianSnap; berita: BeritaRingkas[]; abu: boolean }) {
  return (
    <Bagian id="berita" abu={abu}>
      <KepalaBagian eyebrow={b.konten.eyebrow} judul={b.konten.judul} kanan={<TautanPanah href="/berita">Semua berita</TautanPanah>} />
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {berita.map((x) => (
          <KartuBerita key={x.id} b={x} />
        ))}
      </div>
    </Bagian>
  );
}

function BagianGaleri({ b, foto, abu }: { b: BagianSnap; foto: ItemGaleri[]; abu: boolean }) {
  return (
    <Bagian id="galeri" abu={abu}>
      <KepalaBagian eyebrow={b.konten.eyebrow} judul={b.konten.judul} kanan={<TautanPanah href="/galeri">Lihat semua galeri</TautanPanah>} />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {foto.map((f, n) => (
          <Link
            key={f.id}
            href={f.album_slug ? `/galeri/${f.album_slug}` : "/galeri"}
            className={`group relative overflow-hidden rounded-2xl bg-paper ${n === 0 ? "col-span-2 row-span-2" : ""}`}
          >
            <div className={`relative ${n === 0 ? "aspect-square" : "aspect-[4/3]"}`}>
              {f.url ? <Image src={f.url} alt={f.keterangan ?? f.album_judul ?? ""} fill sizes="(min-width:1024px) 300px, 50vw" className="object-cover transition duration-500 group-hover:scale-105" /> : null}
            </div>
            {f.album_judul ? (
              <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent p-3 text-xs font-semibold text-white opacity-0 transition group-hover:opacity-100">{f.album_judul}</span>
            ) : null}
          </Link>
        ))}
      </div>
    </Bagian>
  );
}

function BagianTestimoni({ b }: { b: BagianSnap }) {
  return (
    <section className="bg-gradient-to-br from-brand-950 to-brand-800 py-16 sm:py-20">
      <div className={wadah}>
        <KepalaBagian eyebrow={b.konten.eyebrow} judul={b.konten.judul} lead={b.konten.lead} terang />
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {b.item.map((i) => (
            <figure key={i.id} className="flex flex-col rounded-3xl bg-white/10 p-6 text-white backdrop-blur">
              <blockquote className="flex-1 leading-relaxed text-white/90">“{i.data.kutipan}”</blockquote>
              <figcaption className="mt-5 flex items-center gap-3">
                {i.gambar ? (
                  <Image src={i.gambar.url} alt="" width={96} height={96} className="size-11 rounded-full object-cover" />
                ) : (
                  <span className="grid size-11 place-items-center rounded-full bg-gold font-extrabold text-brand-950">{(i.data.nama ?? "?")[0]}</span>
                )}
                <span className="text-sm leading-tight">
                  <b className="block">{i.data.nama}</b>
                  <span className="text-white/60">{i.data.peran}</span>
                </span>
              </figcaption>
            </figure>
          ))}
        </div>
      </div>
    </section>
  );
}

function BagianKontak({ b, data, abu }: { b: BagianSnap; data: LandingSnap; abu: boolean }) {
  return (
    <Bagian id="kontak" abu={abu}>
      <KepalaBagian eyebrow={b.konten.eyebrow} judul={b.konten.judul} />
      <KontakIsi identitas={data.identitas} />
    </Bagian>
  );
}

/** Beranda: merangkai bagian-bagian sesuai urutan & status tampil dari konfigurasi. */
export async function Beranda({ data }: { data: LandingSnap }) {
  const tampil = data.bagian.filter((b) => b.tampil);
  const jumlahBerita = Number(tampil.find((b) => b.kunci === "berita")?.konten.jumlah) || 3;
  const jumlahFoto = Number(tampil.find((b) => b.kunci === "galeri")?.konten.jumlah) || 6;
  const [berita, foto] = await Promise.all([
    tampil.some((b) => b.kunci === "berita") ? beritaTerbaru(jumlahBerita) : Promise.resolve([]),
    tampil.some((b) => b.kunci === "galeri") ? fotoTerbaru(jumlahFoto) : Promise.resolve([]),
  ]);
  const ctx: Konteks = { data, berita, foto };

  // Latar putih/abu berselang-seling hanya untuk bagian berlatar biasa yang benar-benar tampil.
  const khusus = new Set(["pengumuman", "hero", "statistik", "testimoni", "spmb"]);
  const terlihat = tampil.filter((b) => adaIsi(b, ctx));
  const latarAbu = new Map<string, boolean>();
  let urut = 0;
  for (const b of terlihat) {
    if (khusus.has(b.kunci)) {
      if (b.kunci === "hero" || b.kunci === "testimoni") urut = 0;
      continue;
    }
    latarAbu.set(b.kunci, urut % 2 === 1);
    urut++;
  }

  return (
    <>
      {terlihat.map((b) => {
        const abu = latarAbu.get(b.kunci) ?? false;
        switch (b.kunci) {
          case "pengumuman": return <Pengumuman key={b.kunci} b={b} />;
          case "hero": return <BagianHero key={b.kunci} b={b} data={data} />;
          case "statistik": return <BagianStatistik key={b.kunci} b={b} />;
          case "testimoni": return <BagianTestimoni key={b.kunci} b={b} />;
          case "sambutan": return <BagianSambutan key={b.kunci} b={b} data={data} abu={abu} />;
          case "keunggulan": return <BagianKeunggulan key={b.kunci} b={b} abu={abu} />;
          case "fasilitas": return <BagianFasilitas key={b.kunci} b={b} abu={abu} />;
          case "ekskul": return <BagianEkskul key={b.kunci} b={b} abu={abu} />;
          case "prestasi": return <BagianPrestasi key={b.kunci} b={b} abu={abu} />;
          case "guru": return <BagianGuru key={b.kunci} b={b} abu={abu} />;
          case "spmb": return <BagianSpmb key={b.kunci} b={b} />;
          case "berita": return <BagianBerita key={b.kunci} b={b} berita={berita} abu={abu} />;
          case "galeri": return <BagianGaleri key={b.kunci} b={b} foto={foto} abu={abu} />;
          case "kontak": return <BagianKontak key={b.kunci} b={b} data={data} abu={abu} />;
          default: return null;
        }
      })}
    </>
  );
}
