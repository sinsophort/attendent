/* GO/7 Bank v4 — service worker
 * - Caches the app shell only (never API responses: they are private data)
 * - Shows notifications and opens the right screen on click
 */
const VERSION = 'go7-v4-4.0.0';
const SHELL = ['./', './index.html', './app.css?v=4.0.0', './app.js?v=4.0.0', './config.js?v=4.0.0', './manifest.json',
  './icons/logo.svg', './icons/favicon.svg', './icons/icon-192.png', './icons/icon-512.png', './icons/apple-touch-icon.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin) return; // API & fonts: network only
  // config.js: network first (so a new API link is picked up), cache fallback
  if (url.pathname.endsWith('/config.js')) {
    e.respondWith(fetch(e.request).then((r) => { const cp = r.clone(); caches.open(VERSION).then((c) => c.put(e.request, cp)); return r; }).catch(() => caches.match(e.request)));
    return;
  }
  e.respondWith(caches.match(e.request).then((hit) => hit || fetch(e.request).then((r) => {
    if (r.ok) { const cp = r.clone(); caches.open(VERSION).then((c) => c.put(e.request, cp)); }
    return r;
  }).catch(() => caches.match('./index.html'))));
});

self.addEventListener('message', (e) => {
  const d = e.data || {};
  if (d.type === 'notify') {
    self.registration.showNotification(d.title || 'GO/7 Bank', {
      body: d.body || '', tag: d.tag || undefined, renotify: !!d.tag,
      icon: './icons/icon-192.png', badge: './icons/icon-192.png', data: { link: d.link || '' }
    });
  }
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const link = (e.notification.data && e.notification.data.link) || '';
  const target = new URL('./index.html' + (link.charAt(0) === '#' ? link : ''), self.location.href).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
    for (const c of list) {
      if (c.url.indexOf(self.location.origin) === 0 && 'focus' in c) { c.postMessage({ type: 'navigate', link }); return c.focus(); }
    }
    return self.clients.openWindow(target);
  }));
});
