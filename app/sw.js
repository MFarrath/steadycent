// SteadyCent offline helper: keeps the app and its on-phone receipt reader saved on the device,
// so the app opens and reads receipts without an internet connection.
// The app page itself is fetched fresh whenever there's a connection (so updates arrive), and the saved copy is used when offline.
// Requests to other sites (AI services etc.) are never touched.
// The app lives in /app/; its icons and the receipt reader (ocr/) sit at the site root beside it.
const CACHE = 'steadycent-app-v1';
const APP = ['./', 'manifest.webmanifest', '../apple-touch-icon.png', '../icon-192.png', '../icon-512.png'];
const READER = ['../ocr/lib.js', '../ocr/tesseract-worker.js', '../ocr/tesseract-core.wasm', '../ocr/tesseract-core-fallback.wasm', '../ocr/eng.traineddata.gz'];
const abs = u => new URL(u, location).href;
const SAVED = new Set([...APP.slice(1), ...READER].map(abs));
const PAGE = abs('./');

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    await c.addAll(APP);
    // the reader is about 5 MB: save each file, but don't let one failure stop the app being saved
    await Promise.all(READER.map(u => c.add(u).catch(() => {})));
    self.skipWaiting();
  })());
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== CACHE && k.startsWith('steadycent-')) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  const href = url.origin + url.pathname;
  if (href === PAGE || href === PAGE + 'index.html') {
    // the app page: newest from the internet, saved copy when offline
    e.respondWith((async () => {
      const c = await caches.open(CACHE);
      try {
        const r = await fetch(href, { cache: 'no-store' });
        if (r.ok && !r.redirected) c.put('./', r.clone());
        return r.redirected ? Response.redirect(r.url, 302) : r;
      } catch (err) {
        return (await c.match('./')) || Response.error();
      }
    })());
    return;
  }
  if (SAVED.has(href)) {
    // reader and icons never change for a given version: use the saved copy, fetch and save it if missing
    e.respondWith((async () => {
      const c = await caches.open(CACHE);
      const hit = await c.match(href);
      if (hit) return hit;
      const r = await fetch(req);
      if (r.ok) c.put(href, r.clone());
      return r;
    })());
  }
});
