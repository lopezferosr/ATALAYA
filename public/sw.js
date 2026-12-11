/* Service worker de Atalaya.
 * - Páginas: primero red, y sin conexión la última copia guardada (la app abre offline).
 * - /_next/static, iconos y fuentes: caché primero (los nombres llevan hash, no caducan).
 * - /api/*, Binance y cualquier otro origen: no se tocan (los datos de mercado siempre en vivo).
 */
const VERSION = 'v2';
const SHELL = `atalaya-shell-${VERSION}`;
const STATIC = `atalaya-static-${VERSION}`;
const PRECACHE = ['/app', '/', '/manifest.webmanifest', '/icons/icon-192.png', '/icons/icon-512.png'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(SHELL).then((c) => c.addAll(PRECACHE)).catch(() => undefined),
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keep = new Set([SHELL, STATIC]);
      for (const key of await caches.keys()) {
        if (key.startsWith('atalaya-') && !keep.has(key)) await caches.delete(key);
      }
      if (self.registration.navigationPreload) await self.registration.navigationPreload.enable();
      await self.clients.claim();
    })(),
  );
});

// La primera visita aún no pasa por el service worker: la página nos manda los ficheros
// que ya cargó para que la app abra sin conexión desde el primer momento.
self.addEventListener('message', (event) => {
  const data = event.data;
  if (data && data.type === 'cache-urls' && Array.isArray(data.urls)) {
    event.waitUntil(
      caches.open(STATIC).then(async (c) => {
        for (const u of data.urls.slice(0, 200)) {
          try {
            const url = new URL(u, self.location.origin);
            if (url.origin !== self.location.origin || !isStatic(url)) continue;
            if (!(await c.match(url.href))) await c.add(url.href);
          } catch { /* uno que falle no bloquea al resto */ }
        }
        await trim(c);
      }),
    );
  }
});

// Tras muchos despliegues se acumulan chunks viejos: guardamos como mucho 400
async function trim(cache) {
  const keys = await cache.keys();
  for (let i = 0; i < keys.length - 400; i++) await cache.delete(keys[i]);
}

const isStatic = (url) =>
  url.pathname.startsWith('/_next/static/') ||
  url.pathname.startsWith('/icons/') ||
  url.pathname.startsWith('/screenshots/') ||
  /\.(?:woff2?|ttf|otf|ico|svg|png)$/.test(url.pathname);

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // Binance, Twelve Data…: directo a la red
  if (url.pathname.startsWith('/api/')) return; // datos y calendario: siempre en vivo

  if (req.mode === 'navigate') {
    event.respondWith(
      (async () => {
        try {
          const preload = await event.preloadResponse;
          const res = preload || (await fetch(req));
          if (res.ok) {
            const copy = res.clone();
            // cada página (inicio, app, directos…) guarda su propia copia
            caches.open(SHELL).then((c) => c.put(url.pathname, copy));
          }
          return res;
        } catch {
          const cached =
            (await caches.match(url.pathname)) || (await caches.match(req)) || (await caches.match('/app')) || (await caches.match('/'));
          return cached || new Response('Sin conexión', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
        }
      })(),
    );
    return;
  }

  if (isStatic(url)) {
    event.respondWith(
      (async () => {
        const cached = await caches.match(req);
        if (cached) return cached;
        const res = await fetch(req);
        if (res.ok && res.type === 'basic') {
          const copy = res.clone();
          caches.open(STATIC).then((c) => c.put(req, copy).then(() => trim(c)));
        }
        return res;
      })(),
    );
  }
});
