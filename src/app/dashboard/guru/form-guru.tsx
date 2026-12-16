import { FormAksi, kelasInput, TombolKirim } from "@/components/form";
import { PilihGambar } from "@/components/landing/pilih-gambar";
import { Kartu, Label } from "@/components/ui";
import { simpanGuru } from "./actions";

export type DataGuru = {
  id: string; nama: string; nip: string | null; nuptk: string | null; jenis_kelamin: string | null; tempat_lahir: string | null;
  tanggal_lahir: string | null; jenis: string; jabatan: string | null; status_pegawai: string | null; mapel_diampu: string | null;
  no_hp: string | null; email: string | null; foto_berkas_id: string | null; profil_id: string | null; tampil_web: boolean;
  urutan_web: number; aktif: boolean; foto_url?: string | null;
};

export function FormGuru({ guru, akun }: { guru?: DataGuru; akun: { id: string; nama_lengkap: string; email: string | null; dipakai: boolean }[] }) {
  const v = (x?: string | null) => x ?? "";
  return (
    <FormAksi aksi={simpanGuru.bind(null, guru?.id ?? null)} className="grid items-start gap-6 xl:grid-cols-[1fr_340px]">
      <div className="space-y-5">
        <Kartu judul="Biodata">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <Label teks="Nama lengkap (dengan gelar)">
                <input name="nama" required maxLength={120} defaultValue={v(guru?.nama)} className={kelasInput} placeholder="Contoh: Drs. Ahmad Fauzi, M.Pd." />
              </Label>
            </div>
            <Label teks="NIP"><input name="nip" maxLength={30} inputMode="numeric" defaultValue={v(guru?.nip)} className={kelasInput} /></Label>
            <Label teks="NUPTK"><input name="nuptk" maxLength={30} inputMode="numeric" defaultValue={v(guru?.nuptk)} className={kelasInput} /></Label>
            <Label teks="Jenis kelamin">
              <select name="jenis_kelamin" defaultValue={v(guru?.jenis_kelamin)} className={kelasInput}>
                <option value="">—</option><option value="L">Laki-laki</option><option value="P">Perempuan</option>
              </select>
            </Label>
            <Label teks="Tanggal lahir"><input type="date" name="tanggal_lahir" defaultValue={v(guru?.tanggal_lahir)} className={kelasInput} /></Label>
            <Label teks="Tempat lahir"><input name="tempat_lahir" maxLength={80} defaultValue={v(guru?.tempat_lahir)} className={kelasInput} /></Label>
            <Label teks="No. HP"><input name="no_hp" maxLength={20} inputMode="tel" defaultValue={v(guru?.no_hp)} className={kelasInput} /></Label>
            <div className="sm:col-span-2"><Label teks="Email"><input type="email" name="email" maxLength={120} defaultValue={v(guru?.email)} className={kelasInput} /></Label></div>
          </div>
        </Kartu>
        <Kartu judul="Kepegawaian & tugas">
          <div className="grid gap-4 sm:grid-cols-2">
            <Label teks="Jenis">
              <select name="jenis" defaultValue={guru?.jenis ?? "guru"} className={kelasInput}>
                <option value="guru">Guru</option><option value="tendik">Tenaga kependidikan (TU, dll.)</option>
              </select>
            </Label>
            <Label teks="Status kepegawaian"><input name="status_pegawai" list="status-pegawai" maxLength={40} defaultValue={v(guru?.status_pegawai)} className={kelasInput} />
              <datalist id="status-pegawai"><option value="PNS" /><option value="PPPK" /><option value="GTY/PTY" /><option value="Honorer" /></datalist>
            </Label>
            <Label teks="Jabatan" catatan="Tampil di website. Contoh: Kepala Sekolah, Guru Matematika, Operator Sekolah."><input name="jabatan" maxLength={80} defaultValue={v(guru?.jabatan)} className={kelasInput} /></Label>
            <Label teks="Mata pelajaran yang diampu" catatan="Hanya keterangan. Jadwal mengajar diatur di menu Jadwal Guru."><input name="mapel_diampu" maxLength={150} defaultValue={v(guru?.mapel_diampu)} className={kelasInput} /></Label>
          </div>
        </Kartu>
      </div>

      <div className="space-y-5 xl:sticky xl:top-24">
        <Kartu judul="Foto">
          <PilihGambar name="foto_berkas_id" jenis="foto_profil" label="Foto" awalId={guru?.foto_berkas_id} awalUrl={guru?.foto_url} catatan="Foto setengah badan, latar polos. Tampil di website bila diizinkan." />
        </Kartu>
        <Kartu judul="Tampilan & akun">
          <div className="space-y-4">
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="tampil_web" defaultChecked={guru?.tampil_web ?? true} className="size-4 accent-brand-700" /> Tampilkan di website (bagian Guru & Staf)</label>
            <Label teks="Urutan di website" catatan="Angka kecil tampil lebih dulu (Kepala Sekolah = 1).">
              <input type="number" name="urutan_web" min={0} max={9999} defaultValue={guru?.urutan_web ?? 100} className={kelasInput} />
            </Label>
            <Label teks="Akun login terkait" catatan="Hubungkan agar absensi, jadwal, dan nilai guru ini terhubung ke akunnya.">
              <select name="profil_id" defaultValue={v(guru?.profil_id)} className={kelasInput}>
                <option value="">— Tidak punya akun —</option>
                {akun.map((a) => (
                  <option key={a.id} value={a.id} disabled={a.dipakai && a.id !== guru?.profil_id}>
                    {a.nama_lengkap}{a.email ? ` (${a.email})` : ""}{a.dipakai && a.id !== guru?.profil_id ? " – sudah terhubung" : ""}
                  </option>
                ))}
              </select>
            </Label>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="aktif" defaultChecked={guru?.aktif ?? true} className="size-4 accent-brand-700" /> Masih aktif bertugas</label>
            <TombolKirim>Simpan</TombolKirim>
          </div>
        </Kartu>
      </div>
    </FormAksi>
  );
}
