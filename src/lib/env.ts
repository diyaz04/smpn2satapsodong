// Pembacaan environment variables di satu tempat.
// Nilai tanpa awalan NEXT_PUBLIC_ hanya tersedia di server.

export const env = {
  siteUrl: process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000",
  supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
  supabaseKey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "",
  cloudName: process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME ?? "",
};

/** Supabase sudah diisi di .env.local? Kalau belum, halaman login menampilkan petunjuk. */
export const supabaseSiap = Boolean(env.supabaseUrl && env.supabaseKey);
