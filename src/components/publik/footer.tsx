import Image from "next/image";
import Link from "next/link";
import type { MenuItem, Teks } from "@/lib/landing/tipe";
import { IkonP } from "./ikon";
import { wadah } from "./umum";

export const SOSMED = [
  { kunci: "facebook", label: "Facebook", ikon: "facebook" },
  { kunci: "instagram", label: "Instagram", ikon: "instagram" },
  { kunci: "youtube", label: "YouTube", ikon: "youtube" },
  { kunci: "tiktok", label: "TikTok", ikon: "tiktok" },
] as const;

export function alamatLengkap(i: Teks) {
  return [i.alamat, i.kecamatan && `Kec. ${i.kecamatan}`, i.kabupaten, i.provinsi, i.kode_pos].filter(Boolean).join(", ");
}

export function FooterPublik({ identitas, menu }: { identitas: Teks; menu: MenuItem[] }) {
  const logo = identitas.logo_url || "/logo-128.png";
  const sosmed = SOSMED.filter((s) => identitas[s.kunci]);
  const alamat = alamatLengkap(identitas);

  return (
    <footer className="bg-brand-950 text-white/80">
      <div className={`${wadah} grid gap-10 py-14 md:grid-cols-[1.4fr_1fr_1.2fr]`}>
        <div>
          <div className="flex items-center gap-3">
            <Image src={logo} alt="" width={96} height={92} className="h-12 w-auto" />
            <b className="text-lg font-extrabold leading-tight text-white">{identitas.nama}</b>
          </div>
          {identitas.npsn ? <p className="mt-4 text-sm">NPSN {identitas.npsn}</p> : null}
          {sosmed.length ? (
            <div className="mt-5 flex gap-2">
              {sosmed.map((s) => (
                <a key={s.kunci} href={identitas[s.kunci]} target="_blank" rel="noopener noreferrer" aria-label={s.label} className="grid size-10 place-items-center rounded-full bg-white/10 transition hover:bg-gold hover:text-brand-950">
                  <IkonP nama={s.ikon} className="size-[18px]" />
                </a>
              ))}
            </div>
          ) : null}
        </div>

        <nav aria-label="Menu footer">
          <p className="mb-4 text-xs font-bold uppercase tracking-[0.18em] text-gold">Menu</p>
          <ul className="space-y-2.5 text-sm">
            {menu.map((m) => (
              <li key={m.href + m.label}>
                <Link href={m.href} className="hover:text-gold">{m.label}</Link>
              </li>
            ))}
            <li><Link href="/login" className="hover:text-gold">Login Guru</Link></li>
          </ul>
        </nav>

        <div>
          <p className="mb-4 text-xs font-bold uppercase tracking-[0.18em] text-gold">Kontak</p>
          <ul className="space-y-3 text-sm">
            {alamat ? <li className="flex gap-3"><IkonP nama="pin" className="mt-0.5 size-4 shrink-0 text-gold" />{alamat}</li> : null}
            {identitas.telepon ? <li className="flex gap-3"><IkonP nama="phone" className="mt-0.5 size-4 shrink-0 text-gold" />{identitas.telepon}</li> : null}
            {identitas.email ? <li className="flex gap-3"><IkonP nama="mail" className="mt-0.5 size-4 shrink-0 text-gold" /><a href={`mailto:${identitas.email}`} className="break-all hover:text-gold">{identitas.email}</a></li> : null}
            {identitas.jam_layanan ? <li className="flex gap-3"><IkonP nama="clock" className="mt-0.5 size-4 shrink-0 text-gold" />{identitas.jam_layanan}</li> : null}
          </ul>
        </div>
      </div>
      <div className="border-t border-white/10">
        <p className={`${wadah} py-5 text-center text-xs text-white/50`}>© {identitas.nama}. Hak cipta dilindungi.</p>
      </div>
    </footer>
  );
}
