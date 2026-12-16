import Link from "next/link";
import type { Teks } from "@/lib/landing/tipe";
import { alamatLengkap, SOSMED } from "./footer";
import { IkonP } from "./ikon";

function koordinat(i: Teks) {
  const lat = Number(i.lat);
  const lng = Number(i.lng);
  return i.lat && i.lng && Number.isFinite(lat) && Number.isFinite(lng) ? { lat, lng } : null;
}

/** Kartu kontak + peta OpenStreetMap. Dipakai di beranda dan halaman Kontak. */
export function KontakIsi({ identitas }: { identitas: Teks }) {
  const alamat = alamatLengkap(identitas);
  const k = koordinat(identitas);
  const wa = (identitas.whatsapp ?? "").replace(/\D/g, "");
  const sosmed = SOSMED.filter((s) => identitas[s.kunci]);

  type Baris = { ikon: string; judul: string; isi: React.ReactNode };
  const baris: Baris[] = [];
  if (alamat) baris.push({ ikon: "pin", judul: "Alamat", isi: alamat });
  if (identitas.telepon)
    baris.push({ ikon: "phone", judul: "Telepon", isi: <a href={`tel:${identitas.telepon.replace(/[^\d+]/g, "")}`} className="hover:text-brand-700">{identitas.telepon}</a> });
  if (identitas.email)
    baris.push({ ikon: "mail", judul: "Email", isi: <a href={`mailto:${identitas.email}`} className="break-all hover:text-brand-700">{identitas.email}</a> });
  if (identitas.jam_layanan) baris.push({ ikon: "clock", judul: "Jam layanan", isi: identitas.jam_layanan });

  const petaBesar = k
    ? `https://www.openstreetmap.org/?mlat=${k.lat}&mlon=${k.lng}#map=17/${k.lat}/${k.lng}`
    : alamat
      ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(alamat)}`
      : null;

  return (
    <div className="grid items-stretch gap-6 lg:grid-cols-[1fr_1.2fr]">
      <div className="space-y-4">
        {baris.length ? (
          <ul className="space-y-4 rounded-3xl border border-line bg-white p-6 shadow-sm">
            {baris.map((b) => (
              <li key={b.ikon} className="flex gap-4">
                <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-brand-50 text-brand-700">
                  <IkonP nama={b.ikon} />
                </span>
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-muted">{b.judul}</p>
                  <div className="mt-0.5 font-medium">{b.isi}</div>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="rounded-3xl border border-dashed border-line p-6 text-muted">Data kontak belum diisi.</p>
        )}
        <div className="flex flex-wrap items-center gap-3">
          {wa ? (
            <a href={`https://wa.me/${wa}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 rounded-xl bg-[#25D366] px-5 py-3 font-bold text-white shadow-sm hover:brightness-95">
              <IkonP nama="whatsapp" className="size-5" /> Chat WhatsApp
            </a>
          ) : null}
          {sosmed.map((s) => (
            <a key={s.kunci} href={identitas[s.kunci]} target="_blank" rel="noopener noreferrer" aria-label={s.label} className="grid size-11 place-items-center rounded-full border border-line bg-white text-brand-800 hover:bg-brand-800 hover:text-white">
              <IkonP nama={s.ikon} className="size-[18px]" />
            </a>
          ))}
        </div>
      </div>

      <div className="overflow-hidden rounded-3xl border border-line bg-paper shadow-sm">
        {k ? (
          <iframe
            title="Peta lokasi sekolah"
            loading="lazy"
            referrerPolicy="no-referrer"
            className="h-80 w-full lg:h-full lg:min-h-96"
            src={`https://www.openstreetmap.org/export/embed.html?bbox=${k.lng - 0.006}%2C${k.lat - 0.004}%2C${k.lng + 0.006}%2C${k.lat + 0.004}&layer=mapnik&marker=${k.lat}%2C${k.lng}`}
          />
        ) : (
          <div className="grid h-80 place-items-center p-8 text-center text-muted lg:h-full">
            <div>
              <IkonP nama="pin" className="mx-auto mb-3 size-10 text-brand-600" />
              <p className="font-semibold text-ink">Peta lokasi belum diatur</p>
              <p className="mt-1 text-sm">Operator dapat mengisi koordinat di Identitas Sekolah.</p>
            </div>
          </div>
        )}
        {petaBesar ? (
          <Link href={petaBesar} target="_blank" rel="noopener noreferrer" className="block border-t border-line bg-white px-5 py-3 text-center text-sm font-bold text-brand-700 hover:bg-brand-50">
            Buka peta lebih besar ↗
          </Link>
        ) : null}
      </div>
    </div>
  );
}
