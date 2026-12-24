const CACHE_NAME = "md-tracker-pwa-v10-4";
const SHELL_ASSETS = [
  "./",
  "./index.html",
  "./manifest.json"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(SHELL_ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  // Google Apps Script API 請求一律直連網路，絕不攔截快取
  if (url.origin !== self.location.origin) return;

  // App Shell 採 Cache-First + 背景靜默更新（達成 0.2 秒瞬開）
  event.respondWith(
    caches.match(req, { ignoreSearch: true }).then((cached) => {
      const netFetch = fetch(req).then((resp) => {
        if (resp && resp.status === 200 && resp.type === "basic") {
          const clone = resp.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, clone)).catch(() => {});
        }
        return resp;
      }).catch(() => {
        if (cached) return cached;
        if (req.mode === "navigate") {
          return caches.match("./index.html", { ignoreSearch: true }).then(
            (fallback) => fallback || new Response("Offline", { status: 503, statusText: "Offline" })
          );
        }
        return new Response("Offline", { status: 503, statusText: "Offline" });
      });
      if (cached) {
        event.waitUntil(netFetch);
        return cached;
      }
      return netFetch;
    })
  );
});
