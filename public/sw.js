// Pudding Planner service worker.
// Network-first so cloud/auth data stays fresh; falls back to the cached app
// shell and last successful same-origin assets when offline.
const VERSION = "v1";
const CACHE = `pudding-shell-${VERSION}`;
const SCOPE = new URL("./", self.location.href);
const SHELL = SCOPE.href;

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      const shellResponse = await fetch(SHELL, { cache: "reload" }).catch(() => null);
      const assets = [
        new URL("icon-192.png", SCOPE).href,
        new URL("icon-512.png", SCOPE).href,
        new URL("manifest.webmanifest", SCOPE).href,
      ];
      if (shellResponse && shellResponse.ok) {
        await cache.put(SHELL, shellResponse.clone());
        const html = await shellResponse.text();
        for (const match of html.matchAll(/(?:src|href)="([^"]+\.(?:js|css))"/g)) {
          try {
            const asset = new URL(match[1], SHELL);
            if (asset.origin === self.location.origin) assets.push(asset.href);
          } catch {
            // Ignore malformed asset URLs.
          }
        }
      } else {
        assets.push(SHELL);
      }
      await Promise.allSettled([...new Set(assets)].map((asset) => cache.add(asset)));
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((key) => key.startsWith("pudding-shell-") && key !== CACHE)
          .map((key) => caches.delete(key)),
      );
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.endsWith("/sw.js")) return;
  if (url.pathname.includes("/_next/static/") && url.search.includes("hot-reload")) return;

  event.respondWith(
    (async () => {
      try {
        const response = await fetch(request);
        if (response && response.ok) {
          const cache = await caches.open(CACHE);
          cache.put(request, response.clone()).catch(() => {});
        }
        return response;
      } catch {
        const cached = await caches.match(request);
        if (cached) return cached;
        if (request.mode === "navigate") {
          const shell = await caches.match(SHELL);
          if (shell) return shell;
        }
        return new Response("Offline. Reconnect to load this part of Pudding Planner.", {
          status: 503,
          headers: { "Content-Type": "text/plain; charset=utf-8" },
        });
      }
    })(),
  );
});
