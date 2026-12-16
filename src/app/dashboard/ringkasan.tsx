import Link from "next/link";
import { Kartu, Lencana } from "@/components/ui";
import { penggunaSaatIni } from "@/lib/auth";
import { bacaBackup, hariSejak, KUNCI_BACKUP, perluPengingat } from "@/lib/backup-inti";
import { ringkasanDashboard } from "@/lib/ringkasan";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { NAMA_STATUS_ABSEN } from "@/lib/absensi/pengaturan";

function Statistik({ label, nilai, sub, href, warna = "" }: { label: string; nilai: string | number; sub?: string; href?: string; warna?: string }) {
  const isi = (
    <>
      <p className="text-xs font-semibold uppercase tracking-wide text-muted">{label}</p>
      <p className={`mt-1 text-2xl font-extrabold ${warna}`}>{nilai}</p>
      {sub ? <p className="mt-0.5 text-xs text-muted">{sub}</p> : null}
    </>
  );
  const kelas = "rounded-2xl border border-line bg-white p-4 shadow-sm";
  return href ? <Link href={href} className={`${kelas} block transition hover:border-brand-500`}>{isi}</Link> : <div className={kelas}>{isi}</div>;
}

const tglPendek = (t: string) => new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", timeZone: "Asia/Jakarta" }).format(new Date(`${t}T00:00:00+07:00`));

export async function Ringkasan() {
  const p = await penggunaSaatIni();
  if (!p) return null;
  const [r, bk] = await Promise.all([
    ringkasanDashboard(p),
    p.peran === "admin" ? supabaseAdmin().from("pengaturan").select("nilai").eq("kunci", KUNCI_BACKUP).maybeSingle().then((x) => bacaBackup(x.data?.nilai)) : Promise.resolve(null),
  ]);
  const hariBackup = bk ? hariSejak(bk.terakhir) : null;
  const s = r.siswa;
  const ada = s?.adaKelas;
  const persenHariIni = s && s.aktif ? Math.round((s.hadirHariIni / s.aktif) * 100) : null;
  const kartu: React.ReactNode[] = [];
  if (ada && s) kartu.push(<Statistik key="s" label="Siswa hadir hari ini" nilai={`${s.hadirHariIni}/${s.aktif}`} sub={persenHariIni === null ? undefined : `${persenHariIni}% · ${s.belumHariIni} belum absen`} href="/dashboard/absensi-siswa" />);
  if (r.guru) kartu.push(<Statistik key="g" label="Guru hadir hari ini" nilai={`${r.guru.hadir}/${r.guru.total}`} sub={r.guru.izinSakit ? `${r.guru.izinSakit} izin/sakit` : "akun guru aktif"} href="/dashboard/absensi-guru" />);
  if (r.pelanggaran) kartu.push(<Statistik key="p" label="Pelanggaran bulan ini" nilai={r.pelanggaran.bulanIni} sub={`${r.pelanggaran.poinBulanIni} poin${r.pelanggaran.suratBaru ? ` · ${r.pelanggaran.suratBaru} surat belum dicetak` : ""}`} href="/dashboard/pelanggaran" warna={r.pelanggaran.suratBaru ? "text-alert" : ""} />);
  if (r.spmb) kartu.push(<Statistik key="m" label="Pendaftar SPMB baru" nilai={r.spmb.baru} sub="menunggu diproses" href="/dashboard/spmb" />);
  if (r.sayaHariIni !== undefined) kartu.push(<Statistik key="a" label="Absen Anda hari ini" nilai={r.sayaHariIni ? NAMA_STATUS_ABSEN[r.sayaHariIni.status] ?? r.sayaHariIni.status : "Belum absen"} href="/dashboard/absensi-guru" warna={r.sayaHariIni ? "text-brand-800" : "text-gold-dark"} />);

  return (
    <div className="mb-8 space-y-6">
      {bk && perluPengingat(bk.terakhir) ? (
        <Link href="/dashboard/backup" className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-gold/60 bg-gold/10 px-5 py-3 text-sm font-medium hover:bg-gold/20">
          <span>💾 {hariBackup === null ? "Data belum pernah di-backup." : `Backup terakhir ${hariBackup} hari lalu.`} Unduh backup mingguan.</span>
          <span className="font-bold text-brand-800">Buka halaman backup →</span>
        </Link>
      ) : null}
      {kartu.length ? <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{kartu}</div> : null}

      <div className="grid gap-6 xl:grid-cols-2">
        {ada && s && s.tren.length ? (
          <Kartu judul="Kehadiran siswa bulan ini (per hari)">
            <div className="flex h-40 items-end gap-1.5" role="img" aria-label="Grafik batang persentase kehadiran siswa per hari">
              {s.tren.map((t) => (
                <div key={t.tanggal} className="flex h-full min-w-0 flex-1 flex-col justify-end" title={`${tglPendek(t.tanggal)}: ${t.persen}% (${t.hadir}/${t.total})`}>
                  <span className="mb-1 text-center text-[10px] font-bold text-muted">{t.persen}</span>
                  <div className={`w-full rounded-t ${t.persen >= 90 ? "bg-brand-600" : t.persen >= 75 ? "bg-gold" : "bg-alert"}`} style={{ height: `${Math.max(t.persen, 3)}%` }} />
                </div>
              ))}
            </div>
            <div className="mt-1 flex gap-1.5 text-center text-[10px] text-muted">{s.tren.map((t) => <span key={t.tanggal} className="min-w-0 flex-1">{Number(t.tanggal.slice(8))}</span>)}</div>
          </Kartu>
        ) : null}

        {ada && s ? (
          <Kartu judul={`Siswa sering alpa bulan ini (≥ ${s.ambangAlpa} hari)`}>
            {s.seringAlpa.length === 0 ? <p className="text-sm text-muted">Tidak ada siswa yang melewati batas. 👍</p> : (
              <ul className="divide-y divide-line text-sm">
                {s.seringAlpa.map((x) => (
                  <li key={x.id} className="flex items-center justify-between gap-3 py-2"><span><b>{x.nama}</b> <span className="text-muted">· {x.kelas}</span></span><Lencana warna="merah">{x.alpa} hari alpa</Lencana></li>
                ))}
              </ul>
            )}
          </Kartu>
        ) : null}

        {r.spmb && r.spmb.terbaru.length ? (
          <Kartu judul="Pendaftar SPMB terbaru">
            <ul className="divide-y divide-line text-sm">
              {r.spmb.terbaru.map((x) => (
                <li key={x.id} className="flex items-center justify-between gap-3 py-2"><span><b>{x.nama}</b> <span className="text-muted">· {x.nomor}</span></span><span className="text-xs text-muted">{tglPendek(x.dibuat_pada.slice(0, 10))}</span></li>
              ))}
            </ul>
          </Kartu>
        ) : null}

        {r.jadwal ? (
          <Kartu judul="Jadwal mengajar Anda hari ini">
            {r.jadwal.length === 0 ? <p className="text-sm text-muted">Tidak ada jadwal mengajar hari ini.</p> : (
              <ul className="divide-y divide-line text-sm">
                {r.jadwal.map((j, i) => (
                  <li key={i} className="flex items-center justify-between gap-3 py-2"><span><b>{j.mapel ?? j.keterangan ?? "Kegiatan"}</b>{j.kelas ? <span className="text-muted"> · Kelas {j.kelas}</span> : null}</span><span className="font-mono text-xs text-muted">{j.mulai}–{j.selesai}</span></li>
                ))}
              </ul>
            )}
          </Kartu>
        ) : null}
      </div>
    </div>
  );
}
