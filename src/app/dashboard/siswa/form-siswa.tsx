import { FormAksi, kelasInput, TombolKirim } from "@/components/form";
import { Kartu, Label } from "@/components/ui";
import { simpanSiswa } from "./actions";
import { FotoSiswa } from "./foto-siswa";

export type DataSiswa = {
  id: string; nama: string; jenis_kelamin: string; nisn: string | null; nis: string | null; nik: string | null; tempat_lahir: string | null;
  tanggal_lahir: string | null; agama: string | null; alamat: string | null; rt: string | null; rw: string | null; desa: string | null;
  kecamatan: string | null; nama_ayah: string | null; nama_ibu: string | null; nama_wali: string | null; no_hp_ortu: string | null;
  asal_sekolah: string | null; tahun_masuk: number | null; status: string; catatan: string | null; foto_berkas_id: string | null;
};

export const NAMA_STATUS: Record<string, string> = { baru: "Siswa baru (belum aktif)", aktif: "Aktif", lulus: "Lulus", pindah: "Pindah sekolah", keluar: "Keluar / putus sekolah", batal: "Batal mendaftar" };

export function FormSiswa({
  siswa,
  kelas,
  kelasSaatIni,
  taNama,
  bisaKelola,
}: {
  siswa?: DataSiswa;
  kelas: { id: string; nama: string }[];
  kelasSaatIni?: string | null;
  taNama?: string;
  bisaKelola: boolean;
}) {
  const v = (x?: string | number | null) => (x === null || x === undefined ? "" : String(x));
  const dis = !bisaKelola;
  return (
    <FormAksi aksi={simpanSiswa.bind(null, siswa?.id ?? null)} className="grid items-start gap-6 xl:grid-cols-[1fr_340px]">
      <fieldset disabled={dis} className="min-w-0 space-y-5">
        <Kartu judul="Identitas">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2"><Label teks="Nama lengkap"><input name="nama" required maxLength={120} defaultValue={v(siswa?.nama)} className={kelasInput} /></Label></div>
            <Label teks="Jenis kelamin">
              <select name="jenis_kelamin" required defaultValue={v(siswa?.jenis_kelamin)} className={kelasInput}>
                <option value="" disabled>Pilih…</option><option value="L">Laki-laki</option><option value="P">Perempuan</option>
              </select>
            </Label>
            <Label teks="Agama"><input name="agama" maxLength={30} defaultValue={v(siswa?.agama)} className={kelasInput} /></Label>
            <Label teks="NISN" catatan="10 digit"><input name="nisn" inputMode="numeric" maxLength={10} defaultValue={v(siswa?.nisn)} className={kelasInput} /></Label>
            <Label teks="NIS / NIPD"><input name="nis" maxLength={30} defaultValue={v(siswa?.nis)} className={kelasInput} /></Label>
            <Label teks="NIK" catatan="16 digit"><input name="nik" inputMode="numeric" maxLength={16} defaultValue={v(siswa?.nik)} className={kelasInput} /></Label>
            <Label teks="Tempat lahir"><input name="tempat_lahir" maxLength={80} defaultValue={v(siswa?.tempat_lahir)} className={kelasInput} /></Label>
            <Label teks="Tanggal lahir"><input type="date" name="tanggal_lahir" defaultValue={v(siswa?.tanggal_lahir)} className={kelasInput} /></Label>
            <Label teks="Sekolah asal"><input name="asal_sekolah" maxLength={120} defaultValue={v(siswa?.asal_sekolah)} className={kelasInput} /></Label>
          </div>
        </Kartu>
        <Kartu judul="Alamat">
          <div className="grid gap-4 sm:grid-cols-4">
            <div className="sm:col-span-4"><Label teks="Alamat"><textarea name="alamat" rows={2} maxLength={300} defaultValue={v(siswa?.alamat)} className={kelasInput} /></Label></div>
            <Label teks="RT"><input name="rt" maxLength={5} defaultValue={v(siswa?.rt)} className={kelasInput} /></Label>
            <Label teks="RW"><input name="rw" maxLength={5} defaultValue={v(siswa?.rw)} className={kelasInput} /></Label>
            <Label teks="Desa / Kelurahan"><input name="desa" maxLength={80} defaultValue={v(siswa?.desa)} className={kelasInput} /></Label>
            <Label teks="Kecamatan"><input name="kecamatan" maxLength={80} defaultValue={v(siswa?.kecamatan)} className={kelasInput} /></Label>
          </div>
        </Kartu>
        <Kartu judul="Orang tua / wali">
          <div className="grid gap-4 sm:grid-cols-2">
            <Label teks="Nama ayah"><input name="nama_ayah" maxLength={120} defaultValue={v(siswa?.nama_ayah)} className={kelasInput} /></Label>
            <Label teks="Nama ibu"><input name="nama_ibu" maxLength={120} defaultValue={v(siswa?.nama_ibu)} className={kelasInput} /></Label>
            <Label teks="Nama wali (bila ada)"><input name="nama_wali" maxLength={120} defaultValue={v(siswa?.nama_wali)} className={kelasInput} /></Label>
            <Label teks="No. HP orang tua / wali"><input name="no_hp_ortu" inputMode="tel" maxLength={20} defaultValue={v(siswa?.no_hp_ortu)} className={kelasInput} /></Label>
          </div>
        </Kartu>
      </fieldset>

      <div className="space-y-5 xl:sticky xl:top-24">
        <Kartu judul="Foto">
          <FotoSiswa siswaId={siswa?.id ?? null} awalId={siswa?.foto_berkas_id ?? null} bisaKelola={bisaKelola} />
        </Kartu>
        <Kartu judul="Status & kelas">
          <fieldset disabled={dis} className="space-y-4">
            <Label teks="Status">
              <select name="status" defaultValue={siswa?.status ?? "aktif"} className={kelasInput}>
                {Object.entries(NAMA_STATUS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
              </select>
            </Label>
            <Label teks={`Kelas${taNama ? ` (${taNama})` : ""}`}>
              <select name="kelas_id" defaultValue={kelasSaatIni ?? ""} className={kelasInput}>
                <option value="">— Belum dibagi —</option>
                {kelas.map((k) => <option key={k.id} value={k.id}>{k.nama}</option>)}
              </select>
            </Label>
            <Label teks="Tahun masuk"><input name="tahun_masuk" inputMode="numeric" maxLength={4} placeholder="2026" defaultValue={v(siswa?.tahun_masuk)} className={kelasInput} /></Label>
            <Label teks="Catatan"><textarea name="catatan" rows={3} maxLength={500} defaultValue={v(siswa?.catatan)} className={kelasInput} /></Label>
            {bisaKelola ? <TombolKirim>Simpan</TombolKirim> : <p className="text-xs text-muted">Anda hanya dapat melihat data ini.</p>}
          </fieldset>
        </Kartu>
      </div>
    </FormAksi>
  );
}
