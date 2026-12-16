"use client";

import { useRef, useState } from "react";
import { FormAksi, kelasInput, TombolKirim } from "@/components/form";
import { Kartu, Label } from "@/components/ui";
import { NAMA_HARI, type PengaturanAbsensi } from "@/lib/absensi/pengaturan";
import { simpanPengaturanAbsensi } from "../actions";

export function FormPengaturanAbsensi({ p }: { p: PengaturanAbsensi }) {
  const lat = useRef<HTMLInputElement>(null);
  const lng = useRef<HTMLInputElement>(null);
  const [info, setInfo] = useState<string | null>(null);

  function pakaiLokasiSaya() {
    setInfo("Mencari lokasi…");
    navigator.geolocation?.getCurrentPosition(
      (pos) => {
        if (lat.current) lat.current.value = pos.coords.latitude.toFixed(6);
        if (lng.current) lng.current.value = pos.coords.longitude.toFixed(6);
        setInfo(`Terisi (akurasi ±${Math.round(pos.coords.accuracy)} m). Lakukan ini sambil berdiri di tengah sekolah, lalu Simpan.`);
      },
      () => setInfo("Gagal mengambil lokasi. Izinkan lokasi di browser, atau isi manual dari Google Maps (klik kanan titik sekolah → salin koordinat)."),
      { enableHighAccuracy: true, timeout: 20000 },
    );
  }

  return (
    <FormAksi aksi={simpanPengaturanAbsensi} className="grid items-start gap-6 xl:grid-cols-2">
      <div className="space-y-5">
        <Kartu judul="Status">
          <label className="flex items-start gap-2 text-sm"><input type="checkbox" name="aktif" defaultChecked={p.aktif} className="mt-0.5 size-4 accent-brand-700" /><span><b>Absensi guru diaktifkan</b><span className="block text-muted">Guru baru bisa absen setelah ini dicentang dan titik sekolah terisi.</span></span></label>
        </Kartu>
        <Kartu judul="Titik lokasi sekolah">
          <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Label teks="Lintang (latitude)"><input ref={lat} name="lat" defaultValue={p.lat ?? ""} inputMode="decimal" placeholder="-7.3456" className={kelasInput} /></Label>
              <Label teks="Bujur (longitude)"><input ref={lng} name="lng" defaultValue={p.lng ?? ""} inputMode="decimal" placeholder="108.1234" className={kelasInput} /></Label>
            </div>
            <button type="button" onClick={pakaiLokasiSaya} className="rounded-xl border border-line bg-white px-4 py-2.5 text-sm font-semibold hover:bg-paper">Pakai lokasi saya sekarang</button>
            {info ? <p className="text-xs text-muted">{info}</p> : null}
            {p.lat !== null && p.lng !== null ? <p className="text-xs"><a href={`https://www.openstreetmap.org/?mlat=${p.lat}&mlon=${p.lng}#map=18/${p.lat}/${p.lng}`} target="_blank" rel="noopener" className="font-semibold text-brand-700 underline">Lihat titik tersimpan di peta</a></p> : null}
            <Label teks="Radius absen (meter)" catatan="Guru harus berada dalam jarak ini dari titik sekolah. Default 100 m."><input type="number" name="radius_m" min={20} max={1000} defaultValue={p.radius_m} className={kelasInput} /></Label>
          </div>
        </Kartu>
      </div>
      <div className="space-y-5">
        <Kartu judul="Jam & hari kerja">
          <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Label teks="Jam masuk bawaan" catatan="Dipakai bila guru tidak punya jadwal hari itu. Bila ada jadwal, jam mulai jadwal pertama yang dipakai."><input type="time" name="jam_masuk" defaultValue={p.jam_masuk} className={kelasInput} /></Label>
              <Label teks="Jam pulang"><input type="time" name="jam_pulang" defaultValue={p.jam_pulang} className={kelasInput} /></Label>
            </div>
            <Label teks="Toleransi terlambat (menit)" catatan="Absen paling lambat jam mulai + toleransi masih dihitung hadir."><input type="number" name="toleransi_menit" min={0} max={120} defaultValue={p.toleransi_menit} className={kelasInput} /></Label>
            <fieldset>
              <legend className="mb-1.5 text-sm font-semibold">Hari kerja</legend>
              <div className="flex flex-wrap gap-3">
                {[1, 2, 3, 4, 5, 6, 7].map((h) => (
                  <label key={h} className="flex items-center gap-1.5 text-sm"><input type="checkbox" name="hari_kerja" value={h} defaultChecked={p.hari_kerja.includes(h)} className="size-4 accent-brand-700" />{NAMA_HARI[h]}</label>
                ))}
              </div>
            </fieldset>
          </div>
        </Kartu>
        <Kartu judul="Aturan">
          <div className="space-y-3 text-sm">
            <label className="flex items-start gap-2"><input type="checkbox" name="wajib_selfie" defaultChecked={p.wajib_selfie} className="mt-0.5 size-4 accent-brand-700" /><span><b>Selfie wajib</b><span className="block text-muted">Foto dikompres kecil dan dihapus otomatis setelah 6 bulan.</span></span></label>
            <label className="flex items-start gap-2"><input type="checkbox" name="wajib_pulang" defaultChecked={p.wajib_pulang} className="mt-0.5 size-4 accent-brand-700" /><span><b>Ingatkan absen pulang</b><span className="block text-muted">Hanya menampilkan pengingat di halaman guru; absen pulang tetap opsional.</span></span></label>
          </div>
        </Kartu>
        <TombolKirim>Simpan pengaturan</TombolKirim>
      </div>
    </FormAksi>
  );
}
