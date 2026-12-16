# Sistem Informasi SMP Negeri Satu Atap 2 Sodonghilir

Website sekolah (landing page + SPMB) dan dashboard guru (data siswa & guru, absensi, nilai harian, pelanggaran).

Rancangan lengkap dan tahapan pengerjaan: [`../dokumen/Rencana-Sistem-SMPN-Satap-2-Sodonghilir.pdf`](../dokumen/Rencana-Sistem-SMPN-Satap-2-Sodonghilir.pdf)

## Teknologi

| Bagian | Pilihan |
|---|---|
| Aplikasi web | Next.js 16 (App Router, TypeScript) + Tailwind CSS 4 |
| Database & login | Supabase |
| File (foto, PDF, Word) | Cloudinary |
| Hosting & cron harian | Vercel |

## Menjalankan di laptop

Butuh Node.js 20 atau lebih baru.

```powershell
npm install
copy .env.example .env.local   # lalu isi nilainya
npm run dev
```

Buka http://localhost:3000.

## Perintah

| Perintah | Fungsi |
|---|---|
| `npm run dev` | Menjalankan mode pengembangan |
| `npm run build` | Membuat versi produksi (cek error sebelum online) |
| `npm run start` | Menjalankan hasil build |
| `npm run lint` | Memeriksa kerapian kode |
| `npm run test:db` | Menguji skema database & aturan hak akses (tanpa internet) |
| `npm run buat-admin -- email "Nama"` | Membuat akun admin pertama |

## Rahasia & keamanan

- Semua kunci disimpan di `.env.local` (tidak ikut ke git). Daftar kunci ada di `.env.example`.
- Kunci tanpa awalan `NEXT_PUBLIC_` hanya dipakai di server dan tidak boleh muncul di browser.
- Jangan pernah mengirim isi `.env.local` lewat chat atau email.

## Warna sekolah (dari logo)

Tersedia sebagai kelas Tailwind: `brand-900` (hijau tua, utama), `gold` (kuning emas, aksen), `alert` (merah, penanda penting), plus `paper`, `line`, `muted`, `ink`.

## Menyambungkan database (sekali saja)

1. Isi `.env.local` (lihat `../dokumen/Panduan-Tahap-0-Akun.md`).
2. Jalankan isi `supabase/migrations/*.sql` di Supabase (SQL Editor, urut nama file), atau minta Claude menjalankannya lewat konektor Supabase.
3. Buat admin pertama: `npm run buat-admin -- email@sekolah.sch.id "Nama Lengkap"`.
4. `npm run dev` → login di http://localhost:3000/login.

## Struktur penting

| Folder | Isi |
|---|---|
| `supabase/migrations/` | Skema database + aturan hak akses (RLS) |
| `supabase/tests/` | Uji otomatis hak akses |
| `src/lib/auth.ts` | Siapa yang login & izin apa saja yang dimiliki |
| `src/lib/cloudinary/` | Aturan & tanda tangan unggah berkas |
| `src/app/dashboard/` | Halaman dashboard |
| `src/app/api/keep-alive/` | Cron harian Vercel (agar Supabase tidak di-pause) |

## Status

- [x] Tahap 0.5 – Kerangka project & lingkungan pengembangan
- [ ] Tahap 0.1 – Akun Supabase & Cloudinary sekolah (menunggu email sekolah)
- [x] Tahap 1 – Fondasi: skema & RLS, login, hak akses, layout dashboard, data master, modul unggah, cron keep-alive (kode selesai, menunggu akun untuk uji langsung)
- [ ] Tahap 1.7 – Deploy ke Vercel
- [x] Tahap 2 – Landing page publik, konfigurasi (bagian beranda, identitas, menu, profil), berita, galeri (kode selesai; migrasi `20261216000200_landing.sql` harus di-apply setelah `...000100_fondasi.sql`)
- [x] Tahap 3 – Data guru & siswa, impor Excel Dapodik, pembagian kelas, naik kelas & kelulusan, jadwal guru + guru pengganti, angka & guru di landing (kode selesai; terapkan migrasi `20261216000300_guru_siswa.sql` setelah dua migrasi sebelumnya)
- [x] Tahap 4 – SPMB: pengaturan periode/jalur/berkas, form builder, pendaftaran publik bertahap (draft otomatis, cek NISN ganda, unggah berkas privat), cek status, bukti PDF ber-QR, verifikasi berkas, seleksi & ranking, pengumuman terjadwal, surat keterangan diterima, daftar ulang, otomatisasi Diterima → Data Siswa, brosur, ajakan SPMB di landing (kode selesai; migrasi `20261216000400_spmb.sql`)
