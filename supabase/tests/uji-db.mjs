// Uji migrasi + aturan hak akses (RLS) di Postgres lokal (PGlite),
// tanpa butuh akun Supabase. Jalankan: npm run test:db
import { PGlite } from "@electric-sql/pglite";
import { readdirSync, readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const dir = dirname(fileURLToPath(import.meta.url));
const migrasiDir = join(dir, "..", "migrations");
const db = new PGlite();

// Tiruan minimal dari lingkungan Supabase (peran + skema auth).
await db.exec(`
  create role anon nologin;
  create role authenticated nologin;
  create role service_role nologin bypassrls;
  create role supabase_admin;
  create schema auth;
  create table auth.users (
    id uuid primary key default gen_random_uuid(),
    email text,
    raw_app_meta_data jsonb not null default '{}',
    raw_user_meta_data jsonb not null default '{}'
  );
  create function auth.uid() returns uuid language sql stable as
    $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  create function auth.jwt() returns jsonb language sql stable as
    $$ select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb $$;
  grant usage on schema auth, public to anon, authenticated, service_role;
  grant execute on all functions in schema auth to anon, authenticated, service_role;
`);

for (const f of readdirSync(migrasiDir).filter((f) => f.endsWith(".sql")).sort()) {
  await db.exec(readFileSync(join(migrasiDir, f), "utf8"));
  console.log("migrasi OK:", f);
}

let lulus = 0;
let gagal = 0;
function cek(nama, kondisi) {
  if (kondisi) { lulus++; console.log("  ✓", nama); }
  else { gagal++; console.log("  ✗", nama); }
}
async function sebagai(uid, fn) {
  await db.exec(`reset role; select set_config('request.jwt.claim.sub', '${uid ?? ""}', false);`);
  await db.exec(uid ? "set role authenticated" : "set role anon");
  try { return await fn(); } finally { await db.exec("reset role"); }
}
async function ditolak(fn) {
  try { await fn(); return false; } catch { return true; }
}
async function buatUser(email, peran) {
  const r = await db.query(
    "insert into auth.users (email, raw_app_meta_data, raw_user_meta_data) values ($1, $2, $3) returning id",
    [email, peran ? { peran } : {}, { nama_lengkap: email.split("@")[0], peran: "admin" }],
  );
  return r.rows[0].id;
}

console.log("\nAkun & profil");
const admin = await buatUser("admin@sekolah.id", "admin");
const guru = await buatUser("guru@sekolah.id", "guru");
const bk = await buatUser("bk@sekolah.id", "bk");
const kepsek = await buatUser("kepsek@sekolah.id", "kepsek");
await buatUser("nakal@sekolah.id"); // mencoba jadi admin lewat user_metadata
const peran = Object.fromEntries((await db.query("select email, peran from public.profil")).rows.map((r) => [r.email, r.peran]));
cek("profil dibuat otomatis untuk 5 akun", Object.keys(peran).length === 5);
cek("peran dari app_metadata dipakai", peran["admin@sekolah.id"] === "admin" && peran["bk@sekolah.id"] === "bk");
cek("peran dari user_metadata DIABAIKAN (tetap guru)", peran["nakal@sekolah.id"] === "guru");

console.log("\nPengunjung tanpa login (anon)");
cek("anon tidak bisa membaca profil", await sebagai(null, () => ditolak(() => db.query("select * from public.profil"))));
cek("anon tidak bisa membaca pengaturan", await sebagai(null, () => ditolak(() => db.query("select * from public.pengaturan"))));
cek("anon tidak bisa memanggil punya_izin", await sebagai(null, () => ditolak(() => db.query("select public.punya_izin('x')"))));

console.log("\nIzin");
const izin = async (uid, kode) => (await sebagai(uid, () => db.query("select public.punya_izin($1) as ok", [kode]))).rows[0].ok;
cek("admin punya semua izin", await izin(admin, "pengguna.kelola") && await izin(admin, "pelanggaran.atur"));
cek("guru bisa input nilai", await izin(guru, "nilai.input"));
cek("guru tidak bisa kelola akun", !(await izin(guru, "pengguna.kelola")));
cek("guru belum wali kelas → tidak punya absensi_siswa.wali", !(await izin(guru, "absensi_siswa.wali")));
cek("bk bisa kelola pelanggaran", await izin(bk, "pelanggaran.kelola"));
cek("kepsek lihat semua nilai", await izin(kepsek, "nilai.lihat_semua"));
cek("kepsek tidak bisa input nilai", !(await izin(kepsek, "nilai.input")));

console.log("\nData master");
const ta = await sebagai(admin, () => db.query(
  "insert into public.tahun_ajaran (nama, mulai, selesai, aktif) values ('2026/2027','2026-07-13','2027-06-30', true) returning id"));
cek("admin bisa membuat tahun ajaran", ta.rows.length === 1);
cek("guru tidak bisa membuat tahun ajaran", await sebagai(guru, () => ditolak(() => db.query(
  "insert into public.tahun_ajaran (nama, mulai, selesai) values ('2027/2028','2027-07-12','2028-06-30')"))));
await sebagai(admin, () => db.query(
  "insert into public.tahun_ajaran (nama, mulai, selesai, aktif) values ('2025/2026','2025-07-14','2026-06-30', true)"));
const aktif = await db.query("select nama from public.tahun_ajaran where aktif");
cek("hanya satu tahun ajaran aktif", aktif.rows.length === 1 && aktif.rows[0].nama === "2025/2026");
await sebagai(admin, () => db.query("update public.tahun_ajaran set aktif = true where id = $1", [ta.rows[0].id]));
const aktif2 = await db.query("select nama from public.tahun_ajaran where aktif");
cek("mengaktifkan lagi memindahkan status aktif", aktif2.rows.length === 1 && aktif2.rows[0].nama === "2026/2027");
cek("format nama tahun ajaran dicek", await sebagai(admin, () => ditolak(() => db.query(
  "insert into public.tahun_ajaran (nama, mulai, selesai) values ('26/27','2026-07-13','2027-06-30')"))));

await sebagai(admin, () => db.query(
  "insert into public.kelas (tahun_ajaran_id, tingkat, nama, wali_kelas_id) values ($1, 7, '7A', $2)", [ta.rows[0].id, guru]));
cek("guru yang jadi wali kelas otomatis dapat izin wali", await izin(guru, "absensi_siswa.wali"));
cek("satu guru tidak bisa wali dua kelas", await sebagai(admin, () => ditolak(() => db.query(
  "insert into public.kelas (tahun_ajaran_id, tingkat, nama, wali_kelas_id) values ($1, 7, '7B', $2)", [ta.rows[0].id, guru]))));
const kelasGuru = await sebagai(guru, () => db.query("select nama from public.kelas"));
cek("guru bisa membaca daftar kelas", kelasGuru.rows.length === 1);

console.log("\nHak akses tambahan per akun");
await sebagai(admin, () => db.query(
  "insert into public.izin_pengguna (user_id, izin_kode, diberikan_oleh) values ($1, 'pelanggaran.input', $2)", [kepsek, admin]));
cek("izin tambahan langsung berlaku", await izin(kepsek, "pelanggaran.input"));
cek("guru tidak bisa memberi izin ke diri sendiri", await sebagai(guru, () => ditolak(() => db.query(
  "insert into public.izin_pengguna (user_id, izin_kode) values ($1, 'pengguna.kelola')", [guru]))));

console.log("\nPenjaga profil");
await sebagai(guru, () => db.query("update public.profil set nama_lengkap = 'Bu Guru', no_hp = '0812' where id = $1", [guru]));
cek("guru bisa mengubah nama & HP sendiri",
  (await db.query("select nama_lengkap from public.profil where id = $1", [guru])).rows[0].nama_lengkap === "Bu Guru");
cek("guru tidak bisa menaikkan peran sendiri jadi admin", await sebagai(guru, () => ditolak(() =>
  db.query("update public.profil set peran = 'admin' where id = $1", [guru]))));
const ubahOrangLain = await sebagai(guru, () => db.query("update public.profil set nama_lengkap = 'x' where id = $1", [bk]));
cek("guru tidak bisa mengubah profil orang lain", ubahOrangLain.affectedRows === 0);
cek("admin terakhir tidak bisa dinonaktifkan", await sebagai(admin, () => ditolak(() =>
  db.query("update public.profil set aktif = false where id = $1", [admin]))));
await sebagai(admin, () => db.query("update public.profil set aktif = false where id = $1", [bk]));
cek("akun nonaktif kehilangan semua izin", !(await izin(bk, "dashboard.lihat")));
cek("admin bisa mengangkat admin kedua", (await sebagai(admin, () =>
  db.query("update public.profil set peran = 'admin' where id = $1", [kepsek]))).affectedRows === 1);

console.log("\nLog & berkas");
await sebagai(guru, () => db.query("insert into public.log_aktivitas (aksi) values ('uji')"));
cek("guru tidak bisa membaca log", (await sebagai(guru, () => db.query("select * from public.log_aktivitas"))).rows.length === 0);
cek("log tercatat atas nama pengguna", (await db.query("select user_id from public.log_aktivitas")).rows[0].user_id === guru);
cek("log tidak bisa dihapus", (await sebagai(admin, () => db.query("delete from public.log_aktivitas"))).affectedRows === 0);
cek("guru tidak bisa mencatat berkas atas nama orang lain", await sebagai(guru, () => ditolak(() => db.query(
  "insert into public.berkas (public_id, resource_type, tipe_akses, diunggah_oleh) values ('a','image','upload',$1)", [admin]))));


console.log("\nTahap 2 – landing, berita, galeri");
const editor = await buatUser("editor@sekolah.id", "guru");
for (const k of ["landing.kelola", "berita.kelola", "galeri.kelola"]) {
  await sebagai(admin, () => db.query("insert into public.izin_pengguna (user_id, izin_kode, diberikan_oleh) values ($1,$2,$3)", [editor, k, admin]));
}
cek("section landing bawaan sudah ada (14)", (await db.query("select count(*)::int n from public.landing_section")).rows[0].n === 14);
cek("anon tidak bisa membaca draf landing", await sebagai(null, () => ditolak(() => db.query("select * from public.landing_section"))));
cek("guru biasa tidak bisa mengubah draf landing", (await sebagai(guru, () => db.query("update public.landing_section set tampil = false"))).affectedRows === 0);
cek("editor bisa mengubah draf landing", (await sebagai(editor, () => db.query("update public.landing_section set konten = '{\"judul\":\"Halo\"}' where kunci = 'hero'"))).affectedRows === 1);
const item = await sebagai(editor, () => db.query("insert into public.landing_item (section_kunci, data) values ('keunggulan', '{\"judul\":\"A\"}') returning id"));
cek("editor bisa menambah item landing", item.rows.length === 1);
cek("guru biasa tidak bisa menambah item landing", await sebagai(guru, () => ditolak(() => db.query("insert into public.landing_item (section_kunci) values ('hero')"))));
cek("guru biasa tidak bisa menerbitkan landing", await sebagai(guru, () => ditolak(() => db.query("insert into public.landing_terbit (isi) values ('{}')"))));
await sebagai(editor, () => db.query("insert into public.landing_terbit (id, isi, diterbitkan_oleh) values (1, '{\"versi\":1}', $1) on conflict (id) do update set isi = excluded.isi", [editor]));
cek("anon bisa membaca versi terbit", (await sebagai(null, () => db.query("select isi from public.landing_terbit"))).rows.length === 1);
cek("hanya satu baris terbit yang diizinkan", await sebagai(editor, () => ditolak(() => db.query("insert into public.landing_terbit (id, isi) values (2, '{}')"))));

const identitas = await sebagai(editor, () => db.query("update public.pengaturan set nilai = nilai || '{\"npsn\":\"123\"}' where kunci = 'sekolah.identitas'"));
cek("editor bisa mengubah identitas sekolah", identitas.affectedRows === 1);
await sebagai(editor, () => db.query("insert into public.pengaturan (kunci, nilai) values ('landing.menu', '{}')"));
cek("editor bisa menyimpan pengaturan landing.*", (await db.query("select 1 from public.pengaturan where kunci = 'landing.menu'")).rows.length === 1);
cek("editor tidak bisa mengubah pengaturan sistem", (await sebagai(editor, () => db.query("update public.pengaturan set nilai = '{}' where kunci = 'sistem.keepalive'"))).affectedRows === 0);

await sebagai(editor, () => db.query(`insert into public.berita (judul, slug, isi, status, tanggal_terbit, penulis_nama) values
  ('Berita Terbit', 'berita-terbit', 'isi', 'terbit', now() - interval '1 hour', 'Editor'),
  ('Berita Draf', 'berita-draf', 'isi', 'draft', null, 'Editor'),
  ('Berita Terjadwal', 'berita-terjadwal', 'isi', 'terbit', now() + interval '2 days', 'Editor')`));
const publik = await sebagai(null, () => db.query("select slug from public.berita"));
cek("anon hanya melihat berita terbit yang waktunya sudah tiba", publik.rows.length === 1 && publik.rows[0].slug === "berita-terbit");
cek("anon tidak bisa membaca kolom penulis_id", await sebagai(null, () => ditolak(() => db.query("select penulis_id from public.berita"))));
cek("guru biasa tidak melihat berita draf", (await sebagai(guru, () => db.query("select slug from public.berita"))).rows.length === 1);
cek("editor melihat semua berita", (await sebagai(editor, () => db.query("select slug from public.berita"))).rows.length === 3);
cek("guru biasa tidak bisa menulis berita", await sebagai(guru, () => ditolak(() => db.query("insert into public.berita (judul, slug, status, tanggal_terbit) values ('Aku','aku','terbit',now())"))));
cek("berita terbit wajib punya tanggal", await sebagai(editor, () => ditolak(() => db.query("insert into public.berita (judul, slug, status) values ('Tanpa Tanggal','tanpa-tanggal','terbit')"))));
cek("slug berita diperiksa formatnya", await sebagai(editor, () => ditolak(() => db.query("insert into public.berita (judul, slug) values ('Salah','Slug Salah!')"))));
await sebagai(null, () => db.query("select public.catat_baca('berita-terbit')"));
await sebagai(null, () => db.query("select public.catat_baca('berita-draf')"));
const baca = Object.fromEntries((await db.query("select slug, dibaca from public.berita")).rows.map((r) => [r.slug, r.dibaca]));
cek("catat_baca menambah hitungan berita terbit saja", baca["berita-terbit"] === 1 && baca["berita-draf"] === 0);
cek("anon tidak bisa mengubah berita langsung", await sebagai(null, () => ditolak(() => db.query("update public.berita set dibaca = 999"))));

const album = await sebagai(editor, () => db.query("insert into public.galeri_album (judul, slug, tampil) values ('Album Tampil', 'album-tampil', true), ('Album Sembunyi', 'album-sembunyi', false) returning id, slug"));
const idTampil = album.rows.find((r) => r.slug === "album-tampil").id;
const idSembunyi = album.rows.find((r) => r.slug === "album-sembunyi").id;
await sebagai(editor, () => db.query("insert into public.galeri_item (album_id, tipe, url) values ($1, 'foto', 'https://x/1.webp'), ($2, 'foto', 'https://x/2.webp')", [idTampil, idSembunyi]));
cek("anon hanya melihat album yang ditampilkan", (await sebagai(null, () => db.query("select slug from public.galeri_album"))).rows.length === 1);
cek("anon tidak melihat foto di album tersembunyi", (await sebagai(null, () => db.query("select id from public.galeri_item"))).rows.length === 1);
cek("item foto wajib punya url", await sebagai(editor, () => ditolak(() => db.query("insert into public.galeri_item (album_id, tipe) values ($1, 'foto')", [idTampil]))));
cek("video wajib punya id YouTube yang valid", await sebagai(editor, () => ditolak(() => db.query("insert into public.galeri_item (album_id, tipe, youtube_id) values ($1, 'video', 'pendek')", [idTampil]))));
await sebagai(editor, () => db.query("insert into public.galeri_item (album_id, tipe, youtube_id) values ($1, 'video', 'dQw4w9WgXcQ')", [idTampil]));
cek("video YouTube valid diterima", (await sebagai(null, () => db.query("select id from public.galeri_item where tipe = 'video'"))).rows.length === 1);

await sebagai(admin, () => db.query("insert into public.berkas (public_id, resource_type, tipe_akses, diunggah_oleh) values ('smpn/website/a', 'image', 'upload', $1), ('smpn/privat/b', 'image', 'authenticated', $1)", [admin]));
const hapusPub = await sebagai(editor, () => db.query("delete from public.berkas where public_id = 'smpn/website/a'"));
cek("editor konten bisa menghapus gambar website milik admin", hapusPub.affectedRows === 1);
const hapusPriv = await sebagai(editor, () => db.query("delete from public.berkas where public_id = 'smpn/privat/b'"));
cek("editor konten TIDAK bisa menghapus berkas privat", hapusPriv.affectedRows === 0);

console.log("\nTahap 3 – guru, siswa, kelas, jadwal");
const pengelola = await buatUser("pengelola@sekolah.id", "guru");
const waliAkun = await buatUser("wali@sekolah.id", "guru");
const pengajar = await buatUser("pengajar@sekolah.id", "guru");
const lain = await buatUser("lain@sekolah.id", "guru");
await sebagai(admin, () => db.query("insert into public.izin_pengguna (user_id, izin_kode) values ($1,'guru.kelola'),($1,'siswa.kelola'),($1,'jadwal.kelola')", [pengelola]));
const ta3 = (await sebagai(admin, () => db.query("insert into public.tahun_ajaran (nama, mulai, selesai, aktif) values ('2030/2031','2030-07-15','2031-06-20', true) returning id"))).rows[0].id;
const sm3 = (await sebagai(admin, () => db.query("insert into public.semester (tahun_ajaran_id, nama, mulai, selesai, aktif) values ($1,'ganjil','2030-07-15','2030-12-31', true) returning id", [ta3]))).rows[0].id;
const k7a = (await sebagai(admin, () => db.query("insert into public.kelas (tahun_ajaran_id, tingkat, nama, wali_kelas_id) values ($1,7,'7A',$2) returning id", [ta3, waliAkun]))).rows[0].id;
const k7b = (await sebagai(admin, () => db.query("insert into public.kelas (tahun_ajaran_id, tingkat, nama) values ($1,7,'7B') returning id", [ta3]))).rows[0].id;

const g1 = (await sebagai(pengelola, () => db.query("insert into public.guru (nama, nip, jenis, jabatan, tampil_web, profil_id) values ('Ibu Guru, S.Pd.','1980','guru','Guru Mapel', true, $1) returning id", [pengajar]))).rows[0].id;
await sebagai(pengelola, () => db.query("insert into public.guru (nama, jenis, tampil_web) values ('Staf Disembunyikan','tendik', false)"));
cek("pengelola guru bisa menambah guru", !!g1);
cek("guru biasa tidak bisa menambah guru", await sebagai(lain, () => ditolak(() => db.query("insert into public.guru (nama) values ('Palsu')"))));
cek("guru biasa bisa melihat direktori guru", (await sebagai(lain, () => db.query("select id from public.guru"))).rows.length === 2);
cek("anon tidak bisa melihat guru", (await sebagai(null, () => ditolak(() => db.query("select id from public.guru")))));
cek("NIP ganda ditolak", await sebagai(pengelola, () => ditolak(() => db.query("insert into public.guru (nama, nip) values ('Kembar','1980')"))));
cek("guru_untuk_web hanya untuk pengelola landing", (await sebagai(lain, () => db.query("select * from public.guru_untuk_web()"))).rows.length === 0);
const web = await sebagai(admin, () => db.query("select nama from public.guru_untuk_web()"));
cek("guru_untuk_web hanya memuat guru yang ditampilkan", web.rows.length === 1 && web.rows[0].nama.startsWith("Ibu"));

const sis = await sebagai(pengelola, () => db.query("insert into public.siswa (nama, jenis_kelamin, nisn, nik) values ('Siswa Satu','L','0011','3201'),('Siswa Dua','P','0022',null),('Siswa Tiga','P',null,null) returning id, nama"));
const s1 = sis.rows.find((r) => r.nama === "Siswa Satu").id;
const s2 = sis.rows.find((r) => r.nama === "Siswa Dua").id;
const s3 = sis.rows.find((r) => r.nama === "Siswa Tiga").id;
cek("NISN ganda ditolak", await sebagai(pengelola, () => ditolak(() => db.query("insert into public.siswa (nama, jenis_kelamin, nisn) values ('Kembar','L','0011')"))));
cek("NISN kosong boleh banyak", (await sebagai(pengelola, () => db.query("select count(*)::int n from public.siswa where nisn is null"))).rows[0].n === 1);
cek("jenis kelamin dibatasi L/P", await sebagai(pengelola, () => ditolak(() => db.query("insert into public.siswa (nama, jenis_kelamin) values ('Salah','X')"))));
cek("status siswa dibatasi", await sebagai(pengelola, () => ditolak(() => db.query("insert into public.siswa (nama, jenis_kelamin, status) values ('Salah','L','kabur')"))));
cek("guru biasa tidak bisa menambah siswa", await sebagai(lain, () => ditolak(() => db.query("insert into public.siswa (nama, jenis_kelamin) values ('Palsu','L')"))));

await sebagai(pengelola, () => db.query("insert into public.anggota_kelas (siswa_id, tahun_ajaran_id, kelas_id) values ($1,$3,$4),($2,$3,$5)", [s1, s2, ta3, k7a, k7b]));
cek("siswa hanya boleh di satu kelas per tahun ajaran", await sebagai(pengelola, () => ditolak(() => db.query("insert into public.anggota_kelas (siswa_id, tahun_ajaran_id, kelas_id) values ($1,$2,$3)", [s1, ta3, k7b]))));
const ta4 = (await sebagai(admin, () => db.query("insert into public.tahun_ajaran (nama, mulai, selesai) values ('2031/2032','2031-07-15','2032-06-20') returning id"))).rows[0].id;
cek("kelas harus milik tahun ajaran yang sama", await sebagai(pengelola, () => ditolak(() => db.query("insert into public.anggota_kelas (siswa_id, tahun_ajaran_id, kelas_id) values ($1,$2,$3)", [s3, ta4, k7a]))));

cek("wali kelas hanya melihat siswa kelasnya", (await sebagai(waliAkun, () => db.query("select nama from public.siswa"))).rows.map((r) => r.nama).join() === "Siswa Satu");
cek("guru tanpa kaitan tidak melihat siswa", (await sebagai(lain, () => db.query("select id from public.siswa"))).rows.length === 0);
cek("anon tidak bisa melihat siswa", await sebagai(null, () => ditolak(() => db.query("select id from public.siswa"))));
cek("kepala sekolah melihat semua siswa", (await sebagai(kepsek, () => db.query("select id from public.siswa"))).rows.length === 3);

await sebagai(pengelola, () => db.query("insert into public.jadwal (semester_id, guru_id, hari, jam_mulai, jam_selesai, kelas_id) values ($1,$2,1,'07:00','08:20',$3)", [sm3, g1, k7b]));
cek("guru pengajar melihat siswa kelas yang diajarnya", (await sebagai(pengajar, () => db.query("select nama from public.siswa"))).rows.map((r) => r.nama).join() === "Siswa Dua");
cek("jadwal bentrok pada guru yang sama ditolak", await sebagai(pengelola, () => ditolak(() => db.query("insert into public.jadwal (semester_id, guru_id, hari, jam_mulai, jam_selesai) values ($1,$2,1,'08:00','09:00')", [sm3, g1]))));
await sebagai(pengelola, () => db.query("insert into public.jadwal (semester_id, guru_id, hari, jam_mulai, jam_selesai) values ($1,$2,1,'08:20','09:00')", [sm3, g1]));
cek("jadwal berurutan (jam menempel) diterima", true);
cek("jadwal beda hari tidak bentrok", !(await sebagai(pengelola, () => ditolak(() => db.query("insert into public.jadwal (semester_id, guru_id, hari, jam_mulai, jam_selesai) values ($1,$2,2,'07:00','08:00')", [sm3, g1])))));
cek("jam selesai harus setelah jam mulai", await sebagai(pengelola, () => ditolak(() => db.query("insert into public.jadwal (semester_id, guru_id, hari, jam_mulai, jam_selesai) values ($1,$2,3,'09:00','08:00')", [sm3, g1]))));
cek("guru biasa tidak bisa mengubah jadwal", await sebagai(lain, () => ditolak(() => db.query("insert into public.jadwal (semester_id, guru_id, hari, jam_mulai, jam_selesai) values ($1,$2,4,'07:00','08:00')", [sm3, g1]))));
cek("guru biasa bisa melihat jadwal", (await sebagai(lain, () => db.query("select id from public.jadwal"))).rows.length === 3);

cek("bagian guru tersedia di landing", (await sebagai(admin, () => db.query("select kunci from public.landing_section where kunci = 'guru'"))).rows.length === 1);
const st = (await sebagai(admin, () => db.query("select public.statistik_sekolah() as s"))).rows[0].s;
cek("statistik sekolah menghitung siswa aktif & guru", st.siswa_aktif === 3 && st.guru === 1 && st.tendik === 1);
cek("statistik sekolah kosong bagi yang bukan pengelola landing", Object.keys((await sebagai(lain, () => db.query("select public.statistik_sekolah() as s"))).rows[0].s).length === 0);

console.log("\nTahap 4 – SPMB");
const panitia = await buatUser("panitia@sekolah.id", "guru");
await sebagai(admin, () => db.query("insert into public.izin_pengguna (user_id, izin_kode) values ($1,'spmb.kelola')", [panitia]));
const jz = (await sebagai(panitia, () => db.query("insert into public.spmb_jalur (kode, nama, kuota, metode) values ('zonasi','Domisili',2,'jarak') returning id"))).rows[0].id;
cek("panitia bisa membuat jalur", !!jz);
cek("guru biasa tidak bisa membuat jalur", await sebagai(lain, () => ditolak(() => db.query("insert into public.spmb_jalur (kode, nama) values ('x1','Percobaan')"))));
cek("anon tidak bisa membaca pendaftar", await sebagai(null, () => ditolak(() => db.query("select id from public.spmb_pendaftar"))));
cek("anon tidak bisa membaca jalur langsung", await sebagai(null, () => ditolak(() => db.query("select id from public.spmb_jalur"))));
cek("anon tidak bisa mendaftar lewat tabel", await sebagai(null, () => ditolak(() => db.query("insert into public.spmb_pendaftar (nomor, jalur_id, nama, jenis_kelamin, tanggal_lahir, no_hp) values ('X',$1,'Bocah','L','2013-01-01','08')", [jz]))));
const pub = (await sebagai(null, () => db.query("select public.spmb_publik() as p"))).rows[0].p;
cek("anon membaca jalur lewat spmb_publik()", pub.jalur.length === 1 && pub.jalur[0].kode === "zonasi");
cek("spmb_publik tidak membocorkan format NIS", pub.pengaturan.format_nis === undefined);
await sebagai(panitia, () => db.query("update public.pengaturan set nilai = nilai || '{\"format_nis\":\"{TAHUN}####\",\"tahun_ajaran\":\"2027/2028\"}'::jsonb where kunci = 'spmb.pengaturan'"));
cek("panitia bisa mengubah pengaturan SPMB", true);
cek("panitia tidak bisa mengubah pengaturan lain", await sebagai(panitia, async () => (await db.query("update public.pengaturan set nilai = '{}'::jsonb where kunci = 'sekolah.identitas' returning kunci")).rows.length === 0));
const p1 = (await db.query("insert into public.spmb_pendaftar (nomor, jalur_id, nama, jenis_kelamin, nisn, tanggal_lahir, no_hp) values ('SPMB-27-0001',$1,'Calon Satu','L','0099000001','2013-02-02','0811') returning id", [jz])).rows[0].id;
cek("NISN ganda ditolak", await ditolak(() => db.query("insert into public.spmb_pendaftar (nomor, jalur_id, nama, jenis_kelamin, nisn, tanggal_lahir, no_hp) values ('SPMB-27-0002',$1,'Calon Kembar','P','0099000001','2013-03-03','0812')", [jz])));
cek("nomor pendaftaran harus unik", await ditolak(() => db.query("insert into public.spmb_pendaftar (nomor, jalur_id, nama, jenis_kelamin, tanggal_lahir, no_hp) values ('SPMB-27-0001',$1,'Lain','P','2013-03-03','0812')", [jz])));
cek("status pendaftar dibatasi", await ditolak(() => db.query("update public.spmb_pendaftar set status = 'lulus' where id = $1", [p1])));
const r1 = (await sebagai(panitia, () => db.query("select public.spmb_ke_siswa($1) as r", [p1]))).rows[0].r;
const sw = (await db.query("select nis, status, nama, spmb_pendaftar_id from public.siswa where id = $1", [r1.siswa_id])).rows[0];
cek("diterima → Data Siswa berstatus 'baru'", r1.baru === true && sw.status === "baru" && sw.nama === "Calon Satu" && sw.spmb_pendaftar_id === p1);
cek("NIS dibuat dari format (20270001)", sw.nis === "20270001");
const r1b = (await sebagai(panitia, () => db.query("select public.spmb_ke_siswa($1) as r", [p1]))).rows[0].r;
cek("memproses dua kali tidak menggandakan siswa", r1b.baru === false && r1b.siswa_id === r1.siswa_id);
const p2 = (await db.query("insert into public.spmb_pendaftar (nomor, jalur_id, nama, jenis_kelamin, tanggal_lahir, no_hp) values ('SPMB-27-0003',$1,'Calon Dua','P','2013-04-04','0813') returning id", [jz])).rows[0].id;
const r2 = (await sebagai(panitia, () => db.query("select public.spmb_ke_siswa($1) as r", [p2]))).rows[0].r;
cek("NIS berikutnya bertambah (20270002)", (await db.query("select nis from public.siswa where id = $1", [r2.siswa_id])).rows[0].nis === "20270002");
const sDup = (await db.query("insert into public.siswa (nama, jenis_kelamin, nisn) values ('Sudah Ada','L','0099000009') returning id")).rows[0].id;
const p3 = (await db.query("insert into public.spmb_pendaftar (nomor, jalur_id, nama, jenis_kelamin, nisn, tanggal_lahir, no_hp) values ('SPMB-27-0004',$1,'Sudah Ada','L','0099000009','2013-05-05','0814') returning id", [jz])).rows[0].id;
const r3 = (await sebagai(panitia, () => db.query("select public.spmb_ke_siswa($1) as r", [p3]))).rows[0].r;
cek("siswa dengan NISN sama hanya ditautkan, tidak digandakan", r3.duplikat === true && r3.siswa_id === sDup);
cek("guru biasa tidak bisa memanggil spmb_ke_siswa", await sebagai(lain, () => ditolak(() => db.query("select public.spmb_ke_siswa($1)", [p2]))));
await sebagai(panitia, () => db.query("select public.spmb_batalkan_siswa($1)", [p2]));
cek("mundur → siswa 'baru' menjadi 'batal'", (await db.query("select status from public.siswa where id = $1", [r2.siswa_id])).rows[0].status === "batal");
await sebagai(panitia, () => db.query("select public.spmb_ke_siswa($1)", [p2]));
cek("diterima kembali → siswa 'batal' hidup lagi sebagai 'baru'", (await db.query("select status from public.siswa where id = $1", [r2.siswa_id])).rows[0].status === "baru");
await sebagai(panitia, () => db.query("select public.spmb_batalkan_siswa($1)", [p2]));
cek("siswa yang sudah aktif tidak ikut dibatalkan", (await db.query("select status from public.siswa where id = $1", [sDup])).rows[0].status !== "batal");
cek("bagian spmb tersedia di landing", (await sebagai(admin, () => db.query("select kunci from public.landing_section where kunci = 'spmb'"))).rows.length === 1);

console.log("\nAbsensi guru (Tahap 5)");
const gA = await buatUser("guruabsen@sekolah.id", "guru");
const gB = await buatUser("guruabsen2@sekolah.id", "guru");
const penyetuju = await buatUser("penyetuju@sekolah.id", "guru");
await db.query("insert into public.izin_pengguna (user_id, kode, diizinkan) values ($1, 'absensi_guru.setujui', true), ($1, 'absensi_guru.rekap', true)", [penyetuju]).catch(() => {});
await db.query("insert into public.absensi_guru (profil_id, tanggal, status, masuk_pada) values ($1, '2027-01-04', 'hadir', now()), ($2, '2027-01-04', 'terlambat', now())", [gA, gB]);
cek("guru hanya melihat absensinya sendiri", (await sebagai(gA, () => db.query("select profil_id from public.absensi_guru"))).rows.length === 1);
cek("admin melihat semua absensi", (await sebagai(admin, () => db.query("select id from public.absensi_guru"))).rows.length === 2);
cek("guru TIDAK bisa menulis absensi langsung", await sebagai(gA, () => ditolak(() => db.query("insert into public.absensi_guru (profil_id, tanggal, status) values ($1, '2027-01-05', 'hadir')", [gA]))));
cek("guru tidak bisa mengubah absensinya", await sebagai(gA, () => ditolak(() => db.query("update public.absensi_guru set status = 'hadir' where profil_id = $1", [gA]))));
cek("anon tidak bisa membaca absensi", await sebagai(null, () => ditolak(() => db.query("select * from public.absensi_guru"))));
cek("satu baris per guru per tanggal", await ditolak(() => db.query("insert into public.absensi_guru (profil_id, tanggal, status) values ($1, '2027-01-04', 'hadir')", [gA])));
cek("status absensi dibatasi", await ditolak(() => db.query("insert into public.absensi_guru (profil_id, tanggal, status) values ($1, '2027-01-06', 'bolos')", [gA])));
const iz = (await sebagai(gA, () => db.query("insert into public.izin_guru (jenis, mulai, selesai, alasan) values ('sakit', '2027-01-10', '2027-01-11', 'Demam') returning id, profil_id, status"))).rows[0];
cek("izin diajukan atas nama sendiri berstatus 'menunggu'", iz.profil_id === gA && iz.status === "menunggu");
cek("guru tidak bisa mengajukan atas nama orang lain", await sebagai(gA, () => ditolak(() => db.query("insert into public.izin_guru (profil_id, jenis, mulai, selesai, alasan) values ($1, 'izin', '2027-01-10', '2027-01-10', 'Menyamar')", [gB]))));
cek("guru tidak bisa langsung menyetujui izinnya", await sebagai(gA, async () => (await db.query("update public.izin_guru set status = 'disetujui' where id = $1 returning id", [iz.id])).rows.length === 0));
cek("guru lain tidak melihat izin orang", (await sebagai(gB, () => db.query("select id from public.izin_guru"))).rows.length === 0);
cek("rentang izin tidak boleh terbalik", await sebagai(gA, () => ditolak(() => db.query("insert into public.izin_guru (jenis, mulai, selesai, alasan) values ('izin', '2027-02-10', '2027-02-01', 'x salah')"))));
cek("admin bisa menyetujui izin", (await sebagai(admin, () => db.query("update public.izin_guru set status = 'disetujui' where id = $1 returning id", [iz.id]))).rows.length === 1);
cek("izin yang sudah diproses tidak bisa dibatalkan guru", await sebagai(gA, async () => (await db.query("delete from public.izin_guru where id = $1 returning id", [iz.id])).rows.length === 0));
cek("pengaturan absensi tersedia (nonaktif bawaan)", (await sebagai(admin, () => db.query("select nilai->>'aktif' as a, nilai->>'radius_m' as r from public.pengaturan where kunci = 'absensi_guru.pengaturan'"))).rows[0].r === "100");
cek("guru biasa tidak bisa mengubah pengaturan absensi", await sebagai(gA, async () => (await db.query("update public.pengaturan set nilai = '{}'::jsonb where kunci = 'absensi_guru.pengaturan' returning kunci")).rows.length === 0));
await db.query("insert into public.berkas (public_id, resource_type, tipe_akses, folder, dibuat_pada) values ('x/privat/selfie-absen/lama', 'image', 'authenticated', 'x/privat/selfie-absen', now() - interval '7 months'), ('x/privat/selfie-absen/baru', 'image', 'authenticated', 'x/privat/selfie-absen', now())");
const bersih = (await db.query("select * from public.absensi_bersihkan()")).rows;
cek("pembersih menghapus selfie > 6 bulan saja", bersih.length === 1 && bersih[0].public_id === "x/privat/selfie-absen/lama");
cek("pembersih tidak bisa dipanggil pengguna biasa", await sebagai(gA, () => ditolak(() => db.query("select * from public.absensi_bersihkan()"))));

console.log("\nKartu & absensi siswa (Tahap 6)");
const sA = (await db.query("insert into public.siswa (nama, jenis_kelamin, status) values ('Siswa Absen A','L','aktif') returning id")).rows[0].id;
const sB = (await db.query("insert into public.siswa (nama, jenis_kelamin, status) values ('Siswa Absen B','P','aktif') returning id")).rows[0].id;
await db.query("insert into public.anggota_kelas (siswa_id, tahun_ajaran_id, kelas_id) values ($1,$3,$4),($2,$3,$5)", [sA, sB, ta3, k7a, k7b]);
await db.query("insert into public.kartu_siswa (siswa_id, kode) values ($1, 'KODEACAK1234567890abc')", [sA]);
cek("hanya satu kartu aktif per siswa", await ditolak(() => db.query("insert into public.kartu_siswa (siswa_id, kode) values ($1, 'KODEACAK9999999999xyz')", [sA])));
await db.query("update public.kartu_siswa set aktif = false, dicabut_pada = now() where siswa_id = $1", [sA]);
cek("setelah kartu lama dimatikan, kartu baru boleh dibuat", !(await ditolak(() => db.query("insert into public.kartu_siswa (siswa_id, kode) values ($1, 'KODEACAK9999999999xyz')", [sA]))));
cek("kode kartu harus unik", await ditolak(() => db.query("insert into public.kartu_siswa (siswa_id, kode) values ($1, 'KODEACAK9999999999xyz')", [sB])));
cek("anon tidak bisa membaca kartu", await sebagai(null, () => ditolak(() => db.query("select kode from public.kartu_siswa"))));
cek("wali kelas TIDAK bisa melihat kode kartu", (await sebagai(waliAkun, () => db.query("select kode from public.kartu_siswa"))).rows.length === 0);
cek("admin bisa melihat kode kartu", (await sebagai(admin, () => db.query("select kode from public.kartu_siswa"))).rows.length === 2);
await db.query("insert into public.absensi_siswa (siswa_id, tanggal, kelas_id, status, masuk_pada) values ($1,'2030-08-05',$3,'hadir', now()), ($2,'2030-08-05',$4,'terlambat', now())", [sA, sB, k7a, k7b]);
cek("wali kelas hanya melihat absensi kelasnya", (await sebagai(waliAkun, () => db.query("select siswa_id from public.absensi_siswa where siswa_id in ($1,$2)", [sA, sB]))).rows.map((r) => r.siswa_id).join() === sA);
cek("admin melihat semua absensi siswa", (await sebagai(admin, () => db.query("select id from public.absensi_siswa where siswa_id in ($1,$2)", [sA, sB]))).rows.length === 2);
cek("anon tidak bisa membaca absensi siswa", await sebagai(null, () => ditolak(() => db.query("select * from public.absensi_siswa"))));
cek("guru biasa tidak bisa menulis absensi siswa", await sebagai(waliAkun, () => ditolak(() => db.query("insert into public.absensi_siswa (siswa_id, tanggal, status) values ($1,'2030-08-06','hadir')", [sA]))));
cek("wali kelas tidak bisa mengubah absensi langsung", await sebagai(waliAkun, () => ditolak(() => db.query("update public.absensi_siswa set status = 'hadir' where siswa_id = $1", [sB]))));
cek("satu baris per siswa per tanggal", await ditolak(() => db.query("insert into public.absensi_siswa (siswa_id, tanggal, status) values ($1,'2030-08-05','hadir')", [sA])));
cek("status absensi siswa dibatasi", await ditolak(() => db.query("insert into public.absensi_siswa (siswa_id, tanggal, status) values ($1,'2030-08-07','bolos')", [sA])));
cek("pengaturan absensi siswa tersedia (nonaktif bawaan)", (await sebagai(admin, () => db.query("select nilai->>'aktif' as a, nilai->'hari'->'5'->>'pulang' as p from public.pengaturan where kunci = 'absensi_siswa.pengaturan'"))).rows[0].p === "11:00");
cek("guru biasa tidak bisa mengubah pengaturan absensi siswa", await sebagai(waliAkun, async () => (await db.query("update public.pengaturan set nilai = '{}'::jsonb where kunci = 'absensi_siswa.pengaturan' returning kunci")).rows.length === 0));
cek("menghapus siswa ikut menghapus kartu & absensinya", (await db.query("delete from public.siswa where id = $1", [sB]), (await db.query("select 1 from public.absensi_siswa where siswa_id = $1", [sB])).rows.length === 0));

console.log("\nNilai harian (Tahap 7)");
const mp = (await db.query("insert into public.mapel (kode, nama) values ('MTKT7','Matematika Uji') returning id")).rows[0].id;
await db.query("insert into public.jadwal (semester_id, guru_id, hari, jam_mulai, jam_selesai, kelas_id, mapel_id) values ($1,$2,5,'10:00','11:00',$3,$4)", [sm3, g1, k7a, mp]);
const sC = (await db.query("insert into public.siswa (nama, jenis_kelamin, status) values ('Siswa Nilai C','L','aktif') returning id")).rows[0].id;
await db.query("insert into public.anggota_kelas (siswa_id, tahun_ajaran_id, kelas_id) values ($1,$2,$3)", [sC, ta3, k7a]);
const kom = (await db.query("insert into public.komponen_nilai (semester_id, kelas_id, mapel_id, nama, jenis, urutan) values ($1,$2,$3,'Tugas 1','tugas',1), ($1,$2,$3,'UH 1','uh',2) returning id, nama", [sm3, k7a, mp])).rows;
const kT = kom.find((k) => k.nama === "Tugas 1").id;
await db.query("insert into public.nilai (komponen_id, siswa_id, nilai) values ($1,$2,80), ($3,$2,60.5)", [kT, sC, kom.find((k) => k.nama === "UH 1").id]);
cek("guru pengampu melihat kolom nilai mapel-kelasnya", (await sebagai(pengajar, () => db.query("select id from public.komponen_nilai"))).rows.length === 2);
cek("guru pengampu melihat nilai siswa", (await sebagai(pengajar, () => db.query("select nilai from public.nilai"))).rows.length === 2);
cek("guru lain (bukan pengampu) tidak melihat nilai", (await sebagai(lain, () => db.query("select nilai from public.nilai"))).rows.length === 0);
cek("wali kelas melihat nilai kelas perwaliannya", (await sebagai(waliAkun, () => db.query("select nilai from public.nilai"))).rows.length === 2);
cek("kepala sekolah melihat semua nilai (read-only)", (await sebagai(kepsek, () => db.query("select nilai from public.nilai"))).rows.length === 2);
cek("admin melihat semua nilai", (await sebagai(admin, () => db.query("select nilai from public.nilai"))).rows.length === 2);
cek("anon tidak bisa membaca nilai", await sebagai(null, () => ditolak(() => db.query("select * from public.nilai"))));
cek("guru TIDAK bisa menulis nilai langsung", await sebagai(pengajar, () => ditolak(() => db.query("insert into public.nilai (komponen_id, siswa_id, nilai) values ($1,$2,100)", [kT, sA]))));
cek("guru TIDAK bisa membuat kolom langsung", await sebagai(pengajar, () => ditolak(() => db.query("insert into public.komponen_nilai (semester_id, kelas_id, mapel_id, nama, jenis) values ($1,$2,$3,'Curang','tugas')", [sm3, k7a, mp]))));
cek("nilai di atas 100 ditolak", await ditolak(() => db.query("insert into public.nilai (komponen_id, siswa_id, nilai) values ($1,$2,101)", [kom[0].id, sA])));
cek("nilai negatif ditolak", await ditolak(() => db.query("insert into public.nilai (komponen_id, siswa_id, nilai) values ($1,$2,-1)", [kom[0].id, sA])));
cek("satu nilai per siswa per kolom", await ditolak(() => db.query("insert into public.nilai (komponen_id, siswa_id, nilai) values ($1,$2,70)", [kT, sC])));
cek("nama kolom unik per mapel-kelas-semester", await ditolak(() => db.query("insert into public.komponen_nilai (semester_id, kelas_id, mapel_id, nama, jenis) values ($1,$2,$3,'Tugas 1','tugas')", [sm3, k7a, mp])));
cek("jenis penilaian dibatasi", await ditolak(() => db.query("insert into public.komponen_nilai (semester_id, kelas_id, mapel_id, nama, jenis) values ($1,$2,$3,'X','lain')", [sm3, k7a, mp])));
cek("KKM bawaan 75", (await sebagai(admin, () => db.query("select nilai->>'kkm' as k from public.pengaturan where kunci = 'nilai.pengaturan'"))).rows[0].k === "75");
cek("guru biasa tidak bisa mengubah KKM", await sebagai(pengajar, async () => (await db.query("update public.pengaturan set nilai = '{\"kkm\": 1}'::jsonb where kunci = 'nilai.pengaturan' returning kunci")).rows.length === 0));
cek("admin bisa mengubah KKM", (await sebagai(admin, () => db.query("update public.pengaturan set nilai = '{\"kkm\": 78}'::jsonb where kunci = 'nilai.pengaturan' returning kunci"))).rows.length === 1);
cek("guru tidak bisa mengunci semester", await sebagai(pengajar, () => ditolak(() => db.query("insert into public.nilai_kunci (semester_id) values ($1)", [sm3]))));
await db.query("insert into public.nilai_kunci (semester_id) values ($1)", [sm3]);
cek("status kunci bisa dibaca guru", (await sebagai(pengajar, () => db.query("select semester_id from public.nilai_kunci"))).rows.length === 1);
await db.query("delete from public.komponen_nilai where id = $1", [kT]);
cek("menghapus kolom ikut menghapus nilainya", (await db.query("select 1 from public.nilai where komponen_id = $1", [kT])).rows.length === 0);

console.log("\nPelanggaran & prestasi (Tahap 8)");
const bkAkun = await buatUser("bk8@sekolah.id", "bk");
const sP = (await db.query("insert into public.siswa (nama, jenis_kelamin, status) values ('Siswa Langgar','L','aktif') returning id")).rows[0].id;
const sQ = (await db.query("insert into public.siswa (nama, jenis_kelamin, status) values ('Siswa Lain Kelas','P','aktif') returning id")).rows[0].id;
await db.query("insert into public.anggota_kelas (siswa_id, tahun_ajaran_id, kelas_id) values ($1,$3,$4),($2,$3,$5)", [sP, sQ, ta3, k7a, k7b]);
const jn = (await db.query("select id, nama, poin from public.jenis_pelanggaran order by poin limit 1")).rows[0];
cek("data awal jenis pelanggaran tersedia", (await db.query("select count(*)::int as n from public.jenis_pelanggaran")).rows[0].n >= 10);
cek("data awal ambang tersedia (25/50/75)", (await db.query("select string_agg(poin_min::text, ',' order by poin_min) as s from public.ambang_pelanggaran")).rows[0].s === "25,50,75");
await db.query("insert into public.pelanggaran (siswa_id, tahun_ajaran_id, jenis_id, jenis_nama, kategori, poin, tanggal, kelas_id) values ($1,$2,$3,$4,'ringan',$5,'2030-08-10',$6), ($7,$2,$3,$4,'ringan',$5,'2030-08-10',$8)", [sP, ta3, jn.id, jn.nama, jn.poin, k7a, sQ, k7b]);
await db.query("insert into public.prestasi (siswa_id, tanggal, nama, tingkat) values ($1,'2030-08-11','Juara 1 Pidato','kecamatan')", [sP]);
cek("admin melihat semua pelanggaran", (await sebagai(admin, () => db.query("select id from public.pelanggaran where siswa_id in ($1,$2)", [sP, sQ]))).rows.length === 2);
cek("BK melihat semua pelanggaran", (await sebagai(bkAkun, () => db.query("select id from public.pelanggaran where siswa_id in ($1,$2)", [sP, sQ]))).rows.length === 2);
cek("wali kelas hanya melihat pelanggaran siswa kelasnya", (await sebagai(waliAkun, () => db.query("select siswa_id from public.pelanggaran where siswa_id in ($1,$2)", [sP, sQ]))).rows.map((r) => r.siswa_id).join() === sP);
cek("wali kelas hanya melihat prestasi siswa kelasnya", (await sebagai(waliAkun, () => db.query("select id from public.prestasi"))).rows.length === 1);
cek("guru biasa tidak melihat pelanggaran", (await sebagai(lain, () => db.query("select id from public.pelanggaran"))).rows.length === 0);
cek("anon tidak bisa membaca pelanggaran", await sebagai(null, () => ditolak(() => db.query("select * from public.pelanggaran"))));
cek("guru TIDAK bisa menulis pelanggaran langsung", await sebagai(waliAkun, () => ditolak(() => db.query("insert into public.pelanggaran (siswa_id, tahun_ajaran_id, jenis_nama, kategori, poin, tanggal) values ($1,$2,'X','ringan',5,'2030-08-12')", [sP, ta3]))));
cek("BK TIDAK bisa menulis pelanggaran langsung (lewat server saja)", await sebagai(bkAkun, () => ditolak(() => db.query("insert into public.pelanggaran (siswa_id, tahun_ajaran_id, jenis_nama, kategori, poin, tanggal) values ($1,$2,'X','ringan',5,'2030-08-12')", [sP, ta3]))));
cek("poin pelanggaran harus positif", await ditolak(() => db.query("insert into public.pelanggaran (siswa_id, tahun_ajaran_id, jenis_nama, kategori, poin, tanggal) values ($1,$2,'X','ringan',0,'2030-08-12')", [sP, ta3])));
cek("jenis pelanggaran terbaca pemegang izin pelanggaran", (await sebagai(waliAkun, () => db.query("select id from public.jenis_pelanggaran"))).rows.length >= 10);
cek("guru biasa tidak melihat master pelanggaran", (await sebagai(lain, () => db.query("select id from public.jenis_pelanggaran"))).rows.length === 0);
cek("nama jenis harus unik", await ditolak(() => db.query("insert into public.jenis_pelanggaran (kategori, nama, poin) values ('ringan', $1, 1)", [jn.nama])));
cek("ambang poin harus unik", await ditolak(() => db.query("insert into public.ambang_pelanggaran (poin_min, jenis_surat, tindakan) values (25, 'peringatan', 'duplikat')")));
const nomor = [(await db.query("select public.nomor_surat_berikut(2030) as n")).rows[0].n, (await db.query("select public.nomor_surat_berikut(2030) as n")).rows[0].n, (await db.query("select public.nomor_surat_berikut(2031) as n")).rows[0].n];
cek("nomor surat berurutan per tahun", nomor.join() === "1,2,1");
cek("pengguna biasa tidak bisa memanggil penomoran surat", await sebagai(bkAkun, () => ditolak(() => db.query("select public.nomor_surat_berikut(2030)"))));
const amb25 = (await db.query("select id from public.ambang_pelanggaran where poin_min = 25")).rows[0].id;
await db.query("insert into public.surat_pelanggaran (nomor, siswa_id, tahun_ajaran_id, ambang_id, jenis_surat, poin_saat_terbit, tindakan, tanggal) values ('001/BK/UJI/VIII/2030',$1,$2,$3,'peringatan',25,'x','2030-08-12')", [sP, ta3, amb25]);
cek("satu surat per ambang per siswa per tahun ajaran", await ditolak(() => db.query("insert into public.surat_pelanggaran (nomor, siswa_id, tahun_ajaran_id, ambang_id, jenis_surat, poin_saat_terbit, tindakan, tanggal) values ('002/BK/UJI/VIII/2030',$1,$2,$3,'peringatan',26,'x','2030-08-13')", [sP, ta3, amb25])));
cek("nomor surat harus unik", await ditolak(() => db.query("insert into public.surat_pelanggaran (nomor, siswa_id, tahun_ajaran_id, jenis_surat, poin_saat_terbit, tindakan, tanggal) values ('001/BK/UJI/VIII/2030',$1,$2,'panggilan',50,'x','2030-08-13')", [sQ, ta3])));
cek("BK melihat surat", (await sebagai(bkAkun, () => db.query("select id from public.surat_pelanggaran"))).rows.length === 1);
cek("wali kelas TIDAK melihat surat", (await sebagai(waliAkun, () => db.query("select id from public.surat_pelanggaran"))).rows.length === 0);
const ks = (await db.query("insert into public.kasus_bk (siswa_id, tahun_ajaran_id, ringkasan) values ($1,$2,'Uji') returning id", [sP, ta3])).rows[0].id;
await db.query("insert into public.catatan_pembinaan (kasus_id, tanggal, catatan) values ($1,'2030-08-14','Konseling pertama')", [ks]);
cek("BK melihat kasus & catatan pembinaan", (await sebagai(bkAkun, () => db.query("select (select count(*)::int from public.kasus_bk) as k, (select count(*)::int from public.catatan_pembinaan) as c"))).rows[0].k === 1);
cek("wali kelas TIDAK melihat kasus BK", (await sebagai(waliAkun, () => db.query("select id from public.kasus_bk"))).rows.length === 0);
cek("status kasus dibatasi", await ditolak(() => db.query("update public.kasus_bk set status = 'aneh' where id = $1", [ks])));
cek("tingkat prestasi dibatasi", await ditolak(() => db.query("insert into public.prestasi (siswa_id, tanggal, nama, tingkat) values ($1,'2030-08-11','Uji','galaksi')", [sP])));
console.log("\nKepala sekolah: izin lihat pelanggaran (hanya baca)");
const kepsekBaru = await buatUser("kepsek9@sekolah.id", "kepsek"); // akun "kepsek" lama sudah dijadikan admin oleh uji sebelumnya
cek("kepsek (izin lihat) melihat semua pelanggaran", (await sebagai(kepsekBaru, () => db.query("select id from public.pelanggaran where siswa_id in ($1,$2)", [sP, sQ]))).rows.length === 2);
cek("kepsek melihat prestasi", (await sebagai(kepsekBaru, () => db.query("select id from public.prestasi"))).rows.length === 1);
cek("kepsek melihat master jenis pelanggaran", (await sebagai(kepsekBaru, () => db.query("select id from public.jenis_pelanggaran"))).rows.length >= 10);
cek("kepsek TIDAK melihat surat BK", (await sebagai(kepsekBaru, () => db.query("select id from public.surat_pelanggaran"))).rows.length === 0);
cek("kepsek TIDAK melihat kasus & catatan pembinaan", (await sebagai(kepsekBaru, () => db.query("select (select count(*)::int from public.kasus_bk) + (select count(*)::int from public.catatan_pembinaan) as n"))).rows[0].n === 0);
cek("kepsek TIDAK bisa menulis pelanggaran langsung", await sebagai(kepsekBaru, () => ditolak(() => db.query("insert into public.pelanggaran (siswa_id, tahun_ajaran_id, jenis_nama, kategori, poin, tanggal) values ($1,$2,'X','ringan',5,'2030-08-12')", [sP, ta3]))));
cek("guru biasa tetap tidak melihat pelanggaran", (await sebagai(lain, () => db.query("select id from public.pelanggaran"))).rows.length === 0);
cek("menghapus siswa ikut menghapus pelanggaran, prestasi & kasusnya", (await db.query("delete from public.siswa where id = $1", [sP]), (await db.query("select (select count(*)::int from public.pelanggaran where siswa_id = $1) + (select count(*)::int from public.prestasi where siswa_id = $1) + (select count(*)::int from public.kasus_bk where siswa_id = $1) as n", [sP])).rows[0].n === 0));

console.log(`\nHasil: ${lulus} lulus, ${gagal} gagal`);
process.exit(gagal ? 1 : 0);
