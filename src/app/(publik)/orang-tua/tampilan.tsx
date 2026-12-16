import Link from "next/link";
import { Lencana } from "@/components/ui";
import { NAMA_STATUS_SISWA } from "@/lib/absensi-siswa/pengaturan";
import { NAMA_KATEGORI, NAMA_TINGKAT } from "@/lib/pelanggaran/inti";
import type { DataPortal } from "@/lib/portal/data";
import { geserBulan, WARNA_STATUS } from "@/lib/portal/inti";
import { tampilNilai } from "@/lib/nilai/hitung";
import { NAMA_JENIS } from "@/lib/nilai/hitung";
import { keluarPortal } from "./actions";

const tgl = (v: string) => new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Jakarta" }).format(new Date(`${v}T00:00:00+07:00`));
const namaBulan = (b: string) => new Intl.DateTimeFormat("id-ID", { month: "long", year: "numeric", timeZone: "Asia/Jakarta" }).format(new Date(`${b}-01T00:00:00+07:00`));
const HARI = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];

function Kartu({ judul, children, kanan }: { judul: string; children: React.ReactNode; kanan?: React.ReactNode }) {
  return (
    <section className="rounded-3xl border border-line bg-white p-5 shadow-sm sm:p-7">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-extrabold">{judul}</h2>
        {kanan}
      </div>
      {children}
    </section>
  );
}

function Kalender({ a }: { a: DataPortal["absensi"] }) {
  const awal = (new Date(`${a.hari[0].tanggal}T00:00:00Z`).getUTCDay() + 6) % 7; // Senin = 0
  return (
    <div>
      <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-bold uppercase text-muted">{HARI.map((h) => <span key={h}>{h}</span>)}</div>
      <div className="mt-1 grid grid-cols-7 gap-1">
        {Array.from({ length: awal }).map((_, i) => <span key={`k${i}`} />)}
        {a.hari.map((h) => (
          <span key={h.tanggal} title={`${tgl(h.tanggal)}: ${NAMA_STATUS_SISWA[h.status] ?? h.status}`} className={`grid aspect-square place-items-center rounded-lg text-sm font-bold ${WARNA_STATUS[h.status] ?? "bg-paper"}`}>
            {Number(h.tanggal.slice(8))}
          </span>
        ))}
      </div>
      <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
        {(["hadir", "terlambat", "izin", "sakit", "alpa"] as const).map((s) => <li key={s} className="flex items-center gap-1.5"><span className={`size-3 rounded ${WARNA_STATUS[s].split(" ")[0]}`} />{NAMA_STATUS_SISWA[s] ?? s}</li>)}
      </ul>
    </div>
  );
}

export function TampilanPortal({ d }: { d: DataPortal }) {
  const { profil: p, absensi: a, nilai: n, pelanggaran: pl } = d;
  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <section className="flex flex-wrap items-center gap-4 rounded-3xl border border-line bg-white p-4 shadow-sm sm:p-7">
        {p.fotoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={p.fotoUrl} alt={`Foto ${p.nama}`} className="size-16 rounded-2xl object-cover sm:size-24" />
        ) : <span className="grid size-16 place-items-center rounded-2xl bg-brand-50 text-2xl sm:size-24 sm:text-3xl font-extrabold text-brand-800">{p.nama.slice(0, 1)}</span>}
        <div className="min-w-0 flex-1">
          <h2 className="text-xl font-extrabold sm:text-2xl">{p.nama}</h2>
          <p className="text-sm text-muted">{p.kelas ? `Kelas ${p.kelas}` : "Belum dibagi kelas"}{p.tahunAjaran ? ` · TA ${p.tahunAjaran}` : ""}{p.nisn ? ` · NISN ${p.nisn}` : ""}</p>
        </div>
        <form action={keluarPortal}><button className="rounded-xl border border-line px-4 py-2 text-sm font-bold hover:bg-paper">Keluar</button></form>
      </section>

      <Kartu
        judul={`Absensi — ${namaBulan(a.bulan)}`}
        kanan={
          <div className="flex gap-2 text-sm font-bold">
            <Link href={`?bulan=${geserBulan(a.bulan, -1)}`} className="rounded-lg border border-line px-3 py-1.5 hover:bg-paper">← Sebelumnya</Link>
            {a.bulan < a.bulanIni ? <Link href={`?bulan=${geserBulan(a.bulan, 1)}`} className="rounded-lg border border-line px-3 py-1.5 hover:bg-paper">Berikutnya →</Link> : null}
          </div>
        }
      >
        <div className="mb-4 grid grid-cols-3 gap-2 sm:grid-cols-6">
          {([["Hadir", a.hitung.hadir], ["Terlambat", a.hitung.terlambat], ["Izin", a.hitung.izin], ["Sakit", a.hitung.sakit], ["Alpa", a.hitung.alpa]] as const).map(([l, v]) => (
            <div key={l} className="rounded-2xl bg-paper px-3 py-2 text-center"><p className="text-xl font-extrabold">{v}</p><p className="text-xs text-muted">{l}</p></div>
          ))}
          <div className="rounded-2xl bg-brand-50 px-3 py-2 text-center"><p className="text-xl font-extrabold text-brand-800">{a.persen === null ? "–" : `${a.persen}%`}</p><p className="text-xs text-muted">Kehadiran</p></div>
        </div>
        <Kalender a={a} />
      </Kartu>

      <Kartu judul={`Nilai${n.semester ? ` — Semester ${n.semester}` : ""}`} kanan={<span className="text-xs text-muted">KKM {tampilNilai(n.kkm)} · rata-rata dari semua nilai yang sudah diinput</span>}>
        {n.mapel.length === 0 ? <p className="text-sm text-muted">Belum ada nilai yang diinput.</p> : (
          <ul className="divide-y divide-line">
            {n.mapel.map((m) => (
              <li key={m.nama} className="py-3">
                <details>
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-3">
                    <span className="font-bold">{m.nama}</span>
                    <span className={`rounded-full px-3 py-1 text-sm font-extrabold ${m.rata !== null && m.rata < n.kkm ? "bg-alert/10 text-alert" : "bg-brand-50 text-brand-800"}`}>{tampilNilai(m.rata)}</span>
                  </summary>
                  <ul className="mt-2 grid gap-1 text-sm sm:grid-cols-2">
                    {m.rincian.map((r) => (
                      <li key={r.nama} className="flex justify-between rounded-lg bg-paper px-3 py-1.5">
                        <span>{r.nama} <span className="text-xs text-muted">({NAMA_JENIS[r.jenis as keyof typeof NAMA_JENIS] ?? r.jenis})</span></span>
                        <b className={r.nilai !== null && r.nilai < n.kkm ? "text-alert" : ""}>{r.nilai === null ? "–" : tampilNilai(r.nilai)}</b>
                      </li>
                    ))}
                  </ul>
                </details>
              </li>
            ))}
          </ul>
        )}
      </Kartu>

      <Kartu judul="Pelanggaran" kanan={<Lencana warna={pl.total > 0 ? "merah" : "hijau"}>{pl.total} poin tahun ajaran ini</Lencana>}>
        {pl.daftar.length === 0 ? <p className="text-sm text-muted">Tidak ada catatan pelanggaran. Pertahankan!</p> : (
          <ul className="divide-y divide-line text-sm">
            {pl.daftar.map((x, i) => (
              <li key={i} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                <span><b>{x.jenis}</b> <span className="text-muted">· {NAMA_KATEGORI[x.kategori as keyof typeof NAMA_KATEGORI] ?? x.kategori} · {tgl(x.tanggal)}</span></span>
                <b className="text-alert">+{x.poin}</b>
              </li>
            ))}
          </ul>
        )}
      </Kartu>

      <Kartu judul="Prestasi">
        {d.prestasi.length === 0 ? <p className="text-sm text-muted">Belum ada prestasi yang dicatat.</p> : (
          <ul className="divide-y divide-line text-sm">
            {d.prestasi.map((x, i) => (
              <li key={i} className="py-2.5"><b>{x.nama}</b>{x.peringkat ? <span> · {x.peringkat}</span> : null} <span className="text-muted">· {NAMA_TINGKAT[x.tingkat as keyof typeof NAMA_TINGKAT] ?? x.tingkat} · {tgl(x.tanggal)}</span></li>
            ))}
          </ul>
        )}
      </Kartu>
      <p className="text-center text-xs text-muted">Halaman ini bersifat pribadi. Tutup dengan tombol Keluar bila memakai perangkat bersama.</p>
    </div>
  );
}
