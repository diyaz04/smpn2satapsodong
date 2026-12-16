// Service worker sederhana: hanya untuk syarat pemasangan (PWA) dan halaman "offline".
// SENGAJA tidak menyimpan halaman/data dashboard di perangkat: data siswa bersifat pribadi
// dan perangkat bisa dipakai bergantian. Semua permintaan tetap lewat jaringan.
const CACHE = "smpn-satap2-v1";
const OFFLINE = "/offline.html";

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.add(OFFLINE)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (e) => {
  if (e.request.mode !== "navigate") return;
  e.respondWith(fetch(e.request).catch(() => caches.match(OFFLINE)));
});
