const CACHE_NAME = "applyeasy-pwa-v2";
const SHELL_URLS = [
  "/",
  "/add-jd",
  "/tracker",
  "/tracker/view",
  "/tracker/resume",
  "/projects",
  "/profile",
  "/share-target",
  "/manifest.webmanifest",
  "/icons/icon-192.png",
  "/icons/icon-512.png"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(SHELL_URLS)).catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/")) return;

  // Cache-first for immutable Next static bundles and icons
  if (
    url.pathname.startsWith("/_next/static/") ||
    url.pathname.startsWith("/icons/")
  ) {
    event.respondWith(
      caches.match(request).then((cached) => {
        if (cached) return cached;
        return fetch(request).then((res) => {
          if (res.ok) {
            const clone = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, clone));
          }
          return res;
        });
      })
    );
    return;
  }

  // Network-first for HTML pages; match with ignoreSearch so ?id=... and ?title=... work offline
  event.respondWith(
    fetch(request)
      .then((res) => {
        if (res.ok && !url.search) {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, clone));
        }
        return res;
      })
      .catch(async () => {
        const matched = await caches.match(request, { ignoreSearch: true });
        if (matched) return matched;
        const byPath = await caches.match(url.pathname, { ignoreSearch: true });
        if (byPath) return byPath;
        return (await caches.match("/")) || Response.error();
      })
  );
});
