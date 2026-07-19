const CACHE = "jc-static-v1";
const PRECACHE = ["/en", "/es", "/icons/logo-192.png", "/icons/logo-512.png"];
const STATIC_PREFIXES = ["/_next/static/", "/icons/", "/fonts/"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(PRECACHE))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))),
      )
      .then(() => self.clients.claim()),
  );
});

const isStatic = (url) => STATIC_PREFIXES.some((prefix) => url.pathname.startsWith(prefix));

const putCopy = (request, response) => {
  const copy = response.clone();
  caches.open(CACHE).then((cache) => cache.put(request, copy));
};

const cacheFirst = (request) =>
  caches.match(request).then(
    (hit) =>
      hit ??
      fetch(request).then((response) => {
        if (response.ok) putCopy(request, response);
        return response;
      }),
  );

const networkFirst = (request) =>
  fetch(request)
    .then((response) => {
      if (response.ok) putCopy(request, response);
      return response;
    })
    .catch(() => caches.match(request));

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || url.pathname.startsWith("/api/")) return;
  if (isStatic(url)) {
    event.respondWith(cacheFirst(request));
  } else if (request.mode === "navigate") {
    event.respondWith(networkFirst(request));
  }
});
