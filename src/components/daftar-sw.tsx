"use client";

import { useEffect } from "react";

/** Mendaftarkan service worker (hanya di produksi) agar dashboard bisa dipasang seperti aplikasi. */
export function DaftarSw() {
  useEffect(() => {
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {});
    }
  }, []);
  return null;
}
