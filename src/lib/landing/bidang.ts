// Definisi bidang isian yang bisa diedit operator. Dipakai bersama oleh:
// formulir dashboard, validasi server, dan nilai bawaan.
// Menambah bagian baru di landing (Tahap 3/4/9) cukup menambah satu entri di BAGIAN.

export type TipeBidang = "teks" | "email" | "area" | "markdown" | "tautan" | "gambar" | "pilih" | "angka";

export type Bidang = {
  nama: string;
  label: string;
  tipe: TipeBidang;
  catatan?: string;
  placeholder?: string;
  wajib?: boolean;
  /** Panjang maksimum teks */
  maks?: number;
  /** Batas nilai untuk tipe angka: [min, maks] */
  batas?: [number, number];
  pilihan?: { nilai: string; label: string }[];
};

export const IKON_PILIHAN = [
  { nilai: "heart", label: "Hati (karakter)" },
  { nilai: "book", label: "Buku (literasi)" },
  { nilai: "leaf", label: "Daun (lingkungan)" },
  { nilai: "monitor", label: "Layar (digital)" },
  { nilai: "users", label: "Orang (komunitas)" },
  { nilai: "award", label: "Medali (prestasi)" },
  { nilai: "shield", label: "Perisai (disiplin)" },
  { nilai: "cap", label: "Toga (akademik)" },
  { nilai: "clock", label: "Jam" },
  { nilai: "sparkle", label: "Bintang" },
] as const;

export type DefItem = {
  label: string;
  labelJamak: string;
  bidang: Bidang[];
  /** Label bidang gambar (disimpan di kolom gambar_berkas_id). Kosong = tanpa gambar. */
  gambar?: string;
  maks: number;
  /** Bidang yang dipakai sebagai judul ringkas di daftar */
  judul: string;
};

export type DefBagian = {
  kunci: string;
  nama: string;
  deskripsi: string;
  /** Keterangan bila isi bagian ini terisi otomatis dari modul lain */
  otomatis?: string;
  bidang: Bidang[];
  item?: DefItem;
};

const tl = (nama: string, label: string, extra: Partial<Bidang> = {}): Bidang => ({ nama, label, tipe: "teks", maks: 120, ...extra });

export const BAGIAN: DefBagian[] = [
  {
    kunci: "pengumuman",
    nama: "Pengumuman berjalan",
    deskripsi: "Teks pengumuman yang bergerak di bawah header. Kosongkan daftar untuk menyembunyikan.",
    bidang: [tl("label", "Label", { maks: 20, placeholder: "PENGUMUMAN" })],
    item: {
      label: "Pengumuman",
      labelJamak: "Daftar pengumuman",
      maks: 8,
      judul: "teks",
      bidang: [
        { nama: "teks", label: "Teks pengumuman", tipe: "teks", maks: 200, wajib: true },
        { nama: "tautan", label: "Tautan (opsional)", tipe: "tautan", catatan: "Contoh: /berita/judul-berita atau https://…" },
      ],
    },
  },
  {
    kunci: "hero",
    nama: "Banner utama",
    deskripsi: "Bagian paling atas beranda. Bisa lebih dari satu slide yang berganti otomatis.",
    bidang: [],
    item: {
      label: "Slide",
      labelJamak: "Slide banner",
      maks: 5,
      judul: "judul",
      bidang: [
        tl("lencana", "Teks kecil di atas judul", { maks: 60, placeholder: "Selamat datang di website resmi" }),
        tl("judul", "Judul besar", {
          wajib: true,
          maks: 100,
          catatan: "Kata di antara tanda bintang akan berwarna emas. Contoh: SMP Negeri *Satu Atap 2* Sodonghilir",
        }),
        { nama: "isi", label: "Kalimat pengantar", tipe: "area", maks: 280 },
        tl("tombol_label", "Tombol utama (tulisan)", { maks: 40 }),
        { nama: "tombol_href", label: "Tombol utama (tujuan)", tipe: "tautan" },
        tl("tombol2_label", "Tombol kedua (tulisan)", { maks: 40 }),
        { nama: "tombol2_href", label: "Tombol kedua (tujuan)", tipe: "tautan" },
      ],
    },
  },
  {
    kunci: "sambutan",
    nama: "Sambutan Kepala Sekolah",
    deskripsi: "Foto dan kata sambutan. Visi & misi singkat diambil dari halaman Profil.",
    bidang: [
      tl("eyebrow", "Label kecil", { maks: 50 }),
      tl("judul", "Judul", { maks: 100 }),
      { nama: "teks", label: "Isi sambutan", tipe: "markdown", maks: 3000, catatan: "Pisahkan paragraf dengan baris kosong." },
      tl("nama", "Nama Kepala Sekolah (dengan gelar)", { maks: 100 }),
      tl("jabatan", "Jabatan", { maks: 60 }),
      { nama: "foto", label: "Foto Kepala Sekolah", tipe: "gambar", catatan: "Disarankan foto setengah badan, orientasi tegak." },
    ],
  },
  {
    kunci: "statistik",
    nama: "Angka-angka sekolah",
    deskripsi: "Deretan angka ringkas. Tiap angka bisa dihitung otomatis dari Data Siswa & Data Guru, atau diketik manual.",
    bidang: [],
    item: {
      label: "Angka",
      labelJamak: "Daftar angka",
      maks: 6,
      judul: "label",
      bidang: [
        {
          nama: "sumber",
          label: "Sumber angka",
          tipe: "pilih",
          catatan: "Pilih otomatis agar angka selalu sesuai data sekolah (diperbarui setiap menekan Terbitkan).",
          pilihan: [
            { nilai: "manual", label: "Ketik manual" },
            { nilai: "siswa_aktif", label: "Otomatis: jumlah siswa aktif" },
            { nilai: "siswa_laki", label: "Otomatis: siswa laki-laki" },
            { nilai: "siswa_perempuan", label: "Otomatis: siswa perempuan" },
            { nilai: "guru", label: "Otomatis: jumlah guru" },
            { nilai: "tendik", label: "Otomatis: jumlah tenaga kependidikan" },
            { nilai: "rombel", label: "Otomatis: jumlah rombongan belajar" },
            { nilai: "mapel", label: "Otomatis: jumlah mata pelajaran" },
          ],
        },
        tl("angka", "Angka (hanya bila diketik manual)", { maks: 12, placeholder: "186" }),
        tl("label", "Keterangan", { maks: 50, placeholder: "Siswa aktif", catatan: "Kosongkan pada angka otomatis untuk memakai keterangan bawaan." }),
      ],
    },
  },
  {
    kunci: "keunggulan",
    nama: "Keunggulan sekolah",
    deskripsi: "Kartu-kartu poin keunggulan dengan ikon.",
    bidang: [tl("eyebrow", "Label kecil", { maks: 50 }), tl("judul", "Judul"), { nama: "lead", label: "Kalimat pengantar", tipe: "area", maks: 240 }],
    item: {
      label: "Keunggulan",
      labelJamak: "Daftar keunggulan",
      maks: 8,
      judul: "judul",
      bidang: [
        { nama: "ikon", label: "Ikon", tipe: "pilih", pilihan: [...IKON_PILIHAN] },
        tl("judul", "Judul", { wajib: true, maks: 60 }),
        { nama: "teks", label: "Keterangan singkat", tipe: "area", maks: 200 },
      ],
    },
  },
  {
    kunci: "fasilitas",
    nama: "Fasilitas",
    deskripsi: "Foto dan keterangan sarana-prasarana sekolah.",
    bidang: [tl("eyebrow", "Label kecil", { maks: 50 }), tl("judul", "Judul")],
    item: {
      label: "Fasilitas",
      labelJamak: "Daftar fasilitas",
      maks: 12,
      judul: "judul",
      gambar: "Foto fasilitas",
      bidang: [tl("judul", "Nama fasilitas", { wajib: true, maks: 60 }), { nama: "teks", label: "Keterangan singkat", tipe: "area", maks: 160 }],
    },
  },
  {
    kunci: "ekskul",
    nama: "Ekstrakurikuler",
    deskripsi: "Daftar kegiatan ekstrakurikuler.",
    bidang: [tl("eyebrow", "Label kecil", { maks: 50 }), tl("judul", "Judul"), { nama: "lead", label: "Kalimat pengantar", tipe: "area", maks: 240 }],
    item: {
      label: "Ekstrakurikuler",
      labelJamak: "Daftar ekstrakurikuler",
      maks: 12,
      judul: "judul",
      bidang: [
        { nama: "ikon", label: "Ikon", tipe: "pilih", pilihan: [...IKON_PILIHAN] },
        tl("judul", "Nama kegiatan", { wajib: true, maks: 60 }),
        tl("teks", "Keterangan singkat", { maks: 140 }),
      ],
    },
  },
  {
    kunci: "prestasi",
    nama: "Prestasi",
    deskripsi: "Daftar prestasi siswa/sekolah.",
    bidang: [tl("eyebrow", "Label kecil", { maks: 50 }), tl("judul", "Judul")],
    item: {
      label: "Prestasi",
      labelJamak: "Daftar prestasi",
      maks: 12,
      judul: "judul",
      bidang: [
        tl("judul", "Prestasi", { wajib: true, maks: 120, placeholder: "Juara 1 Lomba … " }),
        tl("keterangan", "Tingkat / penyelenggara", { maks: 80, placeholder: "Tingkat Kabupaten" }),
        tl("tahun", "Tahun", { maks: 9, placeholder: "2026" }),
      ],
    },
  },
  {
    kunci: "guru",
    nama: "Guru & tenaga kependidikan",
    deskripsi: "Menampilkan foto dan jabatan guru/staf di beranda.",
    otomatis: "Daftar orang diambil otomatis dari menu Data Guru: hanya yang bertanda “Tampilkan di website”. Urutan diatur lewat isian “Urutan di website” pada tiap guru. Bagian ini disembunyikan otomatis bila belum ada yang ditampilkan.",
    bidang: [
      tl("eyebrow", "Label kecil", { maks: 50 }),
      tl("judul", "Judul"),
      { nama: "lead", label: "Kalimat pengantar", tipe: "area", maks: 240 },
      {
        nama: "tampilkan",
        label: "Yang ditampilkan",
        tipe: "pilih",
        pilihan: [
          { nilai: "semua", label: "Guru dan tenaga kependidikan" },
          { nilai: "guru", label: "Guru saja" },
        ],
      },
    ],
  },
  {
    kunci: "spmb",
    nama: "Ajakan SPMB",
    deskripsi: "Kotak ajakan mendaftar penerimaan murid baru, dengan tombol ke halaman SPMB.",
    otomatis: "Jadwal, jalur, dan status pendaftaran diatur di menu SPMB. Bagian ini hanya mengajak pengunjung ke sana; sembunyikan bila SPMB sedang tidak berlangsung.",
    bidang: [
      tl("eyebrow", "Label kecil", { maks: 50 }),
      tl("judul", "Judul"),
      { nama: "lead", label: "Kalimat ajakan", tipe: "area", maks: 240 },
      tl("tombol", "Tulisan tombol", { maks: 30, placeholder: "Lihat info & daftar" }),
    ],
  },
  {
    kunci: "berita",
    nama: "Berita terbaru",
    deskripsi: "Menampilkan berita terbit terbaru secara otomatis. Tulis berita di menu Berita.",
    otomatis: "Isi diambil otomatis dari menu Berita.",
    bidang: [
      tl("eyebrow", "Label kecil", { maks: 50 }),
      tl("judul", "Judul"),
      { nama: "jumlah", label: "Jumlah berita", tipe: "pilih", pilihan: ["3", "4", "6"].map((n) => ({ nilai: n, label: n })) },
    ],
  },
  {
    kunci: "galeri",
    nama: "Galeri",
    deskripsi: "Menampilkan foto terbaru dari galeri secara otomatis. Kelola foto di menu Galeri.",
    otomatis: "Isi diambil otomatis dari menu Galeri.",
    bidang: [
      tl("eyebrow", "Label kecil", { maks: 50 }),
      tl("judul", "Judul"),
      { nama: "jumlah", label: "Jumlah foto", tipe: "pilih", pilihan: ["4", "6", "8"].map((n) => ({ nilai: n, label: n })) },
    ],
  },
  {
    kunci: "testimoni",
    nama: "Testimoni",
    deskripsi: "Kutipan dari alumni atau orang tua. Gunakan hanya kutipan yang sudah disetujui yang bersangkutan.",
    bidang: [tl("eyebrow", "Label kecil", { maks: 50 }), tl("judul", "Judul"), { nama: "lead", label: "Kalimat pengantar", tipe: "area", maks: 240 }],
    item: {
      label: "Testimoni",
      labelJamak: "Daftar testimoni",
      maks: 6,
      judul: "nama",
      gambar: "Foto (opsional)",
      bidang: [
        tl("nama", "Nama", { wajib: true, maks: 60 }),
        tl("peran", "Keterangan", { maks: 80, placeholder: "Alumni 2022 / Orang tua siswa" }),
        { nama: "kutipan", label: "Kutipan", tipe: "area", wajib: true, maks: 360 },
      ],
    },
  },
  {
    kunci: "kontak",
    nama: "Kontak & lokasi",
    deskripsi: "Alamat, kontak, dan peta diambil dari menu Identitas Sekolah.",
    otomatis: "Alamat, kontak, dan peta diambil dari Identitas Sekolah.",
    bidang: [tl("eyebrow", "Label kecil", { maks: 50 }), tl("judul", "Judul")],
  },
];

export const bagianDef = (kunci: string) => BAGIAN.find((b) => b.kunci === kunci);

// ---------------------------------------------------------------------
// Identitas sekolah (disimpan di pengaturan 'sekolah.identitas')
// ---------------------------------------------------------------------
export const IDENTITAS_BIDANG: { grup: string; bidang: Bidang[] }[] = [
  {
    grup: "Nama & logo",
    bidang: [
      tl("nama", "Nama lengkap sekolah", { wajib: true }),
      tl("nama_singkat", "Nama singkat", { maks: 60, catatan: "Dipakai di header dan judul tab browser." }),
      tl("tagline", "Slogan / keterangan di bawah nama", { maks: 80, placeholder: "Kabupaten Tasikmalaya" }),
      tl("npsn", "NPSN", { maks: 12 }),
      { nama: "logo", label: "Logo sekolah", tipe: "gambar", catatan: "Disarankan PNG/WebP berlatar transparan, minimal 512 px." },
    ],
  },
  {
    grup: "Alamat",
    bidang: [
      { nama: "alamat", label: "Alamat lengkap", tipe: "area", maks: 240 },
      tl("kecamatan", "Kecamatan", { maks: 60 }),
      tl("kabupaten", "Kabupaten", { maks: 60 }),
      tl("provinsi", "Provinsi", { maks: 60 }),
      tl("kode_pos", "Kode pos", { maks: 8 }),
    ],
  },
  {
    grup: "Kontak",
    bidang: [
      tl("telepon", "Telepon", { maks: 30 }),
      tl("whatsapp", "WhatsApp", { maks: 20, catatan: "Format 628123456789. Dipakai untuk tombol chat (bukan notifikasi otomatis)." }),
      { nama: "email", label: "Email", tipe: "email", maks: 120 },
      tl("jam_layanan", "Jam layanan", { maks: 80, placeholder: "Senin–Sabtu, 07.00–14.00" }),
    ],
  },
  {
    grup: "Media sosial",
    bidang: [
      { nama: "facebook", label: "Facebook", tipe: "tautan", placeholder: "https://facebook.com/…" },
      { nama: "instagram", label: "Instagram", tipe: "tautan", placeholder: "https://instagram.com/…" },
      { nama: "youtube", label: "YouTube", tipe: "tautan", placeholder: "https://youtube.com/@…" },
      { nama: "tiktok", label: "TikTok", tipe: "tautan", placeholder: "https://tiktok.com/@…" },
    ],
  },
  {
    grup: "Peta lokasi",
    bidang: [
      { nama: "lat", label: "Lintang (latitude)", tipe: "angka", batas: [-90, 90], placeholder: "-7.5123", catatan: "Buka Google Maps → klik kanan pada lokasi sekolah → klik angka koordinat untuk menyalin." },
      { nama: "lng", label: "Bujur (longitude)", tipe: "angka", batas: [-180, 180], placeholder: "108.1234" },
    ],
  },
  {
    grup: "Mesin pencari & tampilan saat dibagikan",
    bidang: [
      { nama: "seo_deskripsi", label: "Deskripsi website", tipe: "area", maks: 200, catatan: "Muncul di hasil Google dan saat tautan dibagikan ke WhatsApp/Facebook." },
      { nama: "seo_gambar", label: "Gambar saat dibagikan", tipe: "gambar", catatan: "Disarankan 1200×630 px. Kosong = pakai logo." },
    ],
  },
];

export const PROFIL_BIDANG: Bidang[] = [
  { nama: "sejarah", label: "Sejarah singkat", tipe: "markdown", maks: 8000 },
  { nama: "visi", label: "Visi", tipe: "markdown", maks: 1500 },
  { nama: "misi", label: "Misi", tipe: "markdown", maks: 4000, catatan: "Tulis satu misi per baris diawali tanda minus (- ) agar tampil sebagai daftar." },
  { nama: "tujuan", label: "Tujuan sekolah", tipe: "markdown", maks: 4000 },
  { nama: "struktur", label: "Bagan struktur organisasi (gambar)", tipe: "gambar" },
];

export const HEADER_BIDANG: Bidang[] = [
  { nama: "cari_tampil", label: "Kotak pencarian berita", tipe: "pilih", pilihan: [{ nilai: "ya", label: "Tampilkan" }, { nilai: "tidak", label: "Sembunyikan" }] },
  { nama: "cta_tampil", label: "Tombol di pojok kanan atas", tipe: "pilih", pilihan: [{ nilai: "ya", label: "Tampilkan" }, { nilai: "tidak", label: "Sembunyikan" }] },
  tl("cta_label", "Tulisan tombol", { maks: 30, placeholder: "Daftar SPMB", catatan: "Aktifkan tombol ini saat SPMB berlangsung; tujuan bawaannya halaman /spmb." }),
  { nama: "cta_href", label: "Tujuan tombol", tipe: "tautan", placeholder: "/spmb" },
];
