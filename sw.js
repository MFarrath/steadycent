// SteadyCent moved: the app now lives in /app/ and has its own offline helper there.
// This old helper removes itself and its saved files so it can't get in the way.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k === 'steadycent-v1') await caches.delete(k);
    await self.registration.unregister();
    for (const c of await self.clients.matchAll({ type: 'window' })) c.navigate(c.url).catch(() => {});
  })());
});
