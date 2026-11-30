// The old GO/7 Bank app (v3.6.91) is closed and /bankagent/ now opens v4.
// This service worker replaces the old one: it removes the old offline copy and then removes itself.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    try {
      const keys = await caches.keys();
      await Promise.all(keys.filter((k) => k.indexOf('go7-bank-shell') === 0).map((k) => caches.delete(k)));
    } catch (e) {}
    try { await self.clients.claim(); } catch (e) {}
    try { await self.registration.unregister(); } catch (e) {}
    try {
      const list = await self.clients.matchAll({ type: 'window' });
      list.forEach((c) => { try { c.navigate('../bankagent-v4/'); } catch (e) {} });
    } catch (e) {}
  })());
});
