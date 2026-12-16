// Membuat (atau menjadikan) akun ADMIN pertama. Dijalankan sekali oleh operator di laptop:
//   npm run buat-admin -- email@sekolah.sch.id "Nama Lengkap"
// Password sementara hanya tampil di terminal ini. Segera ganti setelah login.
import { createClient } from "@supabase/supabase-js";
import { randomInt } from "node:crypto";

const [email, ...namaBagian] = process.argv.slice(2);
const nama = namaBagian.join(" ").trim();
if (!email || !email.includes("@") || nama.length < 3) {
  console.error('Cara pakai: npm run buat-admin -- email@sekolah.sch.id "Nama Lengkap"');
  process.exit(1);
}
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const secret = process.env.SUPABASE_SECRET_KEY;
if (!url || !secret) {
  console.error("NEXT_PUBLIC_SUPABASE_URL / SUPABASE_SECRET_KEY belum diisi di .env.local");
  process.exit(1);
}

const db = createClient(url, secret, { auth: { persistSession: false, autoRefreshToken: false } });
const huruf = "abcdefghjkmnpqrstuvwxyz";
const password =
  Array.from({ length: 4 }, () => huruf[randomInt(huruf.length)]).join("") + "-" +
  Array.from({ length: 6 }, () => randomInt(2, 10)).join("");

const { data, error } = await db.auth.admin.createUser({
  email: email.toLowerCase(),
  password,
  email_confirm: true,
  app_metadata: { peran: "admin" },
  user_metadata: { nama_lengkap: nama },
});

if (error && /already|registered|exists/i.test(error.message)) {
  // Akun sudah ada (mis. dibuat lewat dashboard Supabase): jadikan admin, password tidak diubah.
  let ada = null;
  for (let hal = 1; !ada && hal <= 20; hal++) {
    const { data: l, error: e1 } = await db.auth.admin.listUsers({ page: hal, perPage: 200 });
    if (e1) { console.error("Gagal membaca daftar akun:", e1.message); process.exit(1); }
    ada = l.users.find((u) => u.email?.toLowerCase() === email.toLowerCase()) ?? null;
    if (l.users.length < 200) break;
  }
  if (!ada) { console.error("Akun tidak ditemukan."); process.exit(1); }
  const { error: e2 } = await db.from("profil").upsert({ id: ada.id, email: email.toLowerCase(), nama_lengkap: nama, peran: "admin", aktif: true }, { onConflict: "id" });
  if (e2) {
    console.error("Gagal mengisi profil (sudah menjalankan semua migrasi SQL?):", e2.message);
    process.exit(1);
  }
  await db.auth.admin.updateUserById(ada.id, { app_metadata: { peran: "admin" }, ban_duration: "none" });
  console.log(`✓ ${email} sekarang menjadi admin (password tidak diubah).`);
  process.exit(0);
}
if (error) {
  console.error("Gagal:", error.message);
  process.exit(1);
}
console.log(`✓ Admin dibuat: ${data.user.email}`);
console.log(`  Password sementara: ${password}`);
console.log("  Login di /login lalu ganti password di menu Akun Saya.");
