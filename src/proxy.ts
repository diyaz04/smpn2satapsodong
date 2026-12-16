import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

// Memperbarui sesi login (token Supabase) di setiap permintaan, dan
// mengarahkan tamu yang membuka /dashboard ke halaman login.
// Ini hanya pemeriksaan awal; izin sebenarnya dicek di server (lib/auth.ts) dan RLS.
export async function proxy(request: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return NextResponse.next({ request });

  let response = NextResponse.next({ request });
  const supabase = createServerClient(url, key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(daftar, headers) {
        for (const { name, value } of daftar) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of daftar) response.cookies.set(name, value, options);
        for (const [k, v] of Object.entries(headers ?? {})) response.headers.set(k, v);
      },
    },
  });

  const { data } = await supabase.auth.getClaims();
  const login = Boolean(data?.claims?.sub);
  const { pathname, search } = request.nextUrl;

  if (!login && pathname.startsWith("/dashboard")) {
    const tujuan = request.nextUrl.clone();
    tujuan.pathname = "/login";
    tujuan.search = `?lanjut=${encodeURIComponent(pathname + search)}`;
    return NextResponse.redirect(tujuan);
  }
  if (login && pathname === "/login") {
    const tujuan = request.nextUrl.clone();
    tujuan.pathname = "/dashboard";
    tujuan.search = "";
    return NextResponse.redirect(tujuan);
  }
  return response;
}

export const config = {
  matcher: ["/dashboard/:path*", "/login"],
};
