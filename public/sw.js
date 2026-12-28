// Minimal service worker: enables PWA install, and shows a plain "you're
// offline" page when a page can't be reached. It never stores the app's own
// pages, photos or any Supabase response. They are private, and an old copy of
// Today would look current. The new cache name clears the copies v1 kept.
const CACHE = "mirror-offline-v2";
const OFFLINE = "/offline.html";

self.addEventListener("install", (event) => {
  self.skipWaiting();
  event.waitUntil(caches.open(CACHE).then((cache) => cache.add(OFFLINE)));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))),
    ),
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  if (event.request.mode !== "navigate") return;
  event.respondWith(
    fetch(event.request).catch(() =>
      caches.match(OFFLINE).then((page) => page || Response.error()),
    ),
  );
});
