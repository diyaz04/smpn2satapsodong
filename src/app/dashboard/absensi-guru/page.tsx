import type { Metadata } from "next";
import Link from "next/link";
import { JudulHalaman, Kartu, Kosong, Lencana, Tabel, sel } from "@/components/ui";
import { wajibIzin } from "@/lib/auth";
import { supabaseServer } from "@/lib/supabase/server";
import { bacaAbsensi, KUNCI_ABSENSI, NAMA_CURIGA, NAMA_STATUS_ABSEN } from "@/lib/absensi/pengaturan";
import { waktuWib } from "@/lib/absensi/hitung";
import { tglPendek } from "@/lib/teks";

export const metadata: Metadata = { title: "Absensi Guru" };

const warna = (s: string) => (s === "hadir" ? "hijau" : s === "terlambat" || s === "izin" || s === "sakit" || s === "dinas" ? "emas" : "merah") as "hijau" | "emas" | "merah";
const jam = (iso: string | null) => (iso ? new Date(iso).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" }) : "–");

export default async function AbsenSaya() {
  const p = await wajibIzin("absensi_guru.absen");
  const db = await supabaseServer();
  const hariIni = waktuWib(new Date()).tanggal;
  const [{ data: pg }, { data: riwayat }] = await Promise.all([
    db.from("pengaturan").select("nilai").eq("kunci", KUNCI_ABSENSI).maybeSingle(),
    db.from("absensi_guru").select("id, tanggal, status, masuk_pada, pulang_pada, masuk_jarak_m, curiga").eq("profil_id", p.id).order("tanggal", { ascending: false }).limit(21),
  ]);
  const set = bacaAbsensi(pg?.nilai);
  const hariIniRow = riwayat?.find((r) => r.tanggal === hariIni);

  return (
    <>
      <JudulHalaman judul="Absensi Guru" sub="Absen dengan memindai QR di layar kiosk sekolah memakai kamera HP." />
      {!set.aktif ? <Kosong>Absensi guru belum diaktifkan. Admin mengaturnya di tab Pengaturan.</Kosong> : null}
      <div className="grid items-start gap-6 lg:grid-cols-[360px_1fr]">
        <Kartu judul="Hari ini">
          {hariIniRow ? (
            <div className="space-y-2 text-sm">
              <Lencana warna={warna(hariIniRow.status)}>{NAMA_STATUS_ABSEN[hariIniRow.status]}</Lencana>
              <p>Masuk <b>{jam(hariIniRow.masuk_pada)}</b> · Pulang <b>{jam(hariIniRow.pulang_pada)}</b></p>
              {!hariIniRow.pulang_pada && set.wajib_pulang ? <p className="text-muted">Jangan lupa absen pulang (scan QR lagi) sebelum meninggalkan sekolah.</p> : null}
            </div>
          ) : (
            <p className="text-sm text-muted">Belum absen hari ini.</p>
          )}
          <ol className="mt-4 list-decimal space-y-1 pl-5 text-sm text-muted">
            <li>Datang ke sekolah, buka layar QR (kiosk).</li>
            <li>Scan QR dengan kamera HP (atau aplikasi pemindai QR).</li>
            <li>Izinkan lokasi, ambil selfie, tekan <b className="text-ink">Kirim</b>.</li>
          </ol>
          <p className="mt-3 text-xs text-muted">Scan kedua pada hari yang sama tercatat sebagai absen pulang. Tidak bisa absen dari luar radius {set.radius_m} m.</p>
          <p className="mt-3 text-sm">Berhalangan hadir? <Link href="/dashboard/absensi-guru/izin" className="font-semibold text-brand-700 underline">Ajukan izin/sakit/dinas</Link>.</p>
        </Kartu>
        <Kartu judul="Riwayat 3 minggu terakhir">
          {riwayat?.length ? (
            <Tabel kepala={["Tanggal", "Status", "Masuk", "Pulang", "Jarak"]}>
              {riwayat.map((r) => (
                <tr key={r.id} className="border-t border-line">
                  <td className={sel}>{tglPendek(r.tanggal)}</td>
                  <td className={sel}><Lencana warna={warna(r.status)}>{NAMA_STATUS_ABSEN[r.status]}</Lencana>{r.curiga?.includes("manual") ? <span className="ml-2 text-xs text-muted">{NAMA_CURIGA.manual}</span> : null}</td>
                  <td className={sel}>{jam(r.masuk_pada)}</td>
                  <td className={sel}>{jam(r.pulang_pada)}</td>
                  <td className={sel}>{r.masuk_jarak_m !== null ? `${r.masuk_jarak_m} m` : "–"}</td>
                </tr>
              ))}
            </Tabel>
          ) : <Kosong>Belum ada riwayat absensi.</Kosong>}
        </Kartu>
      </div>
    </>
  );
}
