import type { Metadata } from "next";
import { JudulHalaman, Kartu, Lencana } from "@/components/ui";
import { wajibIzin } from "@/lib/auth";
import { bacaBackup, hariSejak, HARI_PENGINGAT, KUNCI_BACKUP, perluPengingat } from "@/lib/backup-inti";
import { supabaseAdmin } from "@/lib/supabase/admin";

export const metadata: Metadata = { title: "Backup Data" };

const waktu = new Intl.DateTimeFormat("id-ID", { dateStyle: "full", timeStyle: "short", timeZone: "Asia/Jakarta" });

export default async function Backup() {
  await wajibIzin("sistem.backup");
  const { data } = await supabaseAdmin().from("pengaturan").select("nilai").eq("kunci", KUNCI_BACKUP).maybeSingle();
  const b = bacaBackup(data?.nilai);
  const hari = hariSejak(b.terakhir);
  const telat = perluPengingat(b.terakhir);
  return (
    <>
      <JudulHalaman judul="Backup data" sub="Salinan seluruh data sekolah dalam satu file Excel (satu lembar per jenis data)." />
      <div className="grid items-start gap-6 lg:grid-cols-[1fr_360px]">
        <Kartu judul="Unduh backup">
          <div className={`mb-4 rounded-xl px-4 py-3 text-sm font-medium ${telat ? "bg-gold/15" : "bg-brand-50"}`}>
            {b.terakhir ? (
              <>Backup terakhir: <b>{waktu.format(new Date(b.terakhir))} WIB</b>{b.oleh ? ` oleh ${b.oleh}` : ""} ({hari === 0 ? "hari ini" : `${hari} hari lalu`}).{telat ? ` Disarankan membuat backup setiap ${HARI_PENGINGAT} hari.` : ""}</>
            ) : (
              <>Belum pernah ada backup. Disarankan membuat backup setiap {HARI_PENGINGAT} hari.</>
            )}
          </div>
          {/* Unduhan biasa (bukan <Link>) agar tidak ditangani router klien */}
          <a href="/dashboard/backup/unduh" className="inline-block rounded-xl bg-brand-800 px-6 py-3 font-bold text-white hover:bg-brand-700">Unduh backup (Excel)</a>
          <p className="mt-3 text-sm text-muted">Pembuatan file bisa memakan waktu beberapa detik. Simpan di tempat aman, mis. flashdisk atau Google Drive sekolah.</p>
        </Kartu>

        <Kartu judul="Yang perlu diperhatikan">
          <ul className="space-y-3 text-sm">
            <li><Lencana warna="merah">Rahasia</Lencana> File berisi data pribadi siswa dan guru (NIK, alamat, nomor HP). Jangan dibagikan sembarangan dan hapus dari perangkat bersama.</li>
            <li><Lencana warna="hijau">Isi</Lencana> Siswa, guru, kelas, jadwal, absensi, nilai, pelanggaran, prestasi, SPMB, berita, dan pengguna.</li>
            <li><Lencana warna="abu">Tidak termasuk</Lencana> Foto & berkas (tersimpan di Cloudinary), kata sandi, serta kode kartu siswa.</li>
            <li className="text-muted">Pemulihan dilakukan manual oleh pengembang dari file ini bila terjadi masalah. Backup tidak disimpan otomatis ke layanan lain.</li>
          </ul>
        </Kartu>
      </div>
    </>
  );
}
