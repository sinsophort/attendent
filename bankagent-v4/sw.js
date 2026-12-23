/* GO/7 Bank v4 — service worker
 * - Caches the app shell only (never API responses: they are private data)
 * - Web Push (v4.13): the message comes inside the push, encrypted for this device,
 *   and is shown at once. An empty wake-up push (older server / device without keys)
 *   still works: this worker then fetches the user's own notifications and shows them
 * - Shows notifications and opens the right screen on click
 */
const V = '4.22.0';
const VERSION = 'go7-v4-' + V;
const ICON = './icons/icon-192.png';
const SHELL = ['./', './index.html', './app.css?v=' + V, './app.js?v=' + V, './config.js?v=' + V, './manifest.json',
  './icons/logo.svg', './icons/favicon.svg', './icons/icon-192.png', './icons/icon-512.png', './icons/apple-touch-icon.png'];

self.addEventListener('install', (e) => {
  // cache: 'reload' = take the files from the site, never from an older browser copy (v4.11)
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL.map((u) => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin) return; // API & fonts: network only
  if (url.pathname.endsWith('/sw.js')) return;   // v4.11: the app reads sw.js to see if a new version is out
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
  if (d.type === 'skipWaiting') { self.skipWaiting(); return; }
  if (d.type === 'notify') {
    self.registration.showNotification(d.title || 'GO/7 Bank', {
      body: d.body || '', tag: d.tag || undefined, renotify: !!d.tag,
      icon: ICON, badge: ICON, data: { link: d.link || '' }
    });
  }
});

// ---- tiny IndexedDB (same database / store as the page) ----
function kv(mode, fn) {
  return new Promise((resolve) => {
    let rq;
    try { rq = indexedDB.open('go7v4', 1); } catch (e) { return resolve(null); }
    rq.onupgradeneeded = () => rq.result.createObjectStore('kv');
    rq.onerror = () => resolve(null);
    rq.onsuccess = () => {
      const db = rq.result;
      try {
        const tx = db.transaction('kv', mode); const r = fn(tx.objectStore('kv'));
        tx.oncomplete = () => { db.close(); resolve(r ? r.result : null); };
        tx.onerror = () => { db.close(); resolve(null); };
      } catch (e) { db.close(); resolve(null); }
    };
  });
}
const kvGet = (k) => kv('readonly', (s) => s.get(k));
const kvSet = (k, v) => kv('readwrite', (s) => s.put(v, k));

async function fetchMyNotifications(auth, sinceMs) {
  const res = await fetch(auth.api, {
    method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({ action: 'notifications', token: auth.token, data: { sinceMs: sinceMs }, meta: { ua: 'push-sw', v: V } })
  });
  const j = await res.json();
  return j && j.ok ? j : null;
}

self.addEventListener('push', (e) => {
  e.waitUntil((async () => {
    const wins = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    wins.forEach((c) => c.postMessage({ type: 'poll' }));          // open app refreshes at once
    const ua = (self.navigator && self.navigator.userAgent) || '';
    const silentOk = /Chrome|Edg\//.test(ua) && !/iPhone|iPad|Firefox/.test(ua);
    if (silentOk && wins.some((c) => c.visibilityState === 'visible' && c.focused)) return; // user is looking at the app
    // v4.13: the message is in the push → show it now, no server call
    // (only while this device is signed in; after Log out it shows the plain notice below)
    let msg = null;
    try { msg = e.data ? e.data.json() : null; } catch (err) { msg = null; }
    const auth = await kvGet('auth');
    if (msg && msg.v === 1 && msg.title && auth && auth.token) {
      await self.registration.showNotification(msg.title, {
        body: msg.body || '', tag: msg.id || undefined, renotify: !!msg.id, icon: ICON, badge: ICON, timestamp: msg.ms || Date.now(),
        data: { link: msg.link || '#/notifications' }
      });
      try { const last = (await kvGet('pushLastMs')) || 0; if (msg.ms > last) await kvSet('pushLastMs', msg.ms); } catch (err) {}
      return;
    }
    let shown = 0;
    if (auth && auth.api && auth.token) {
      try {
        const last = (await kvGet('pushLastMs')) || (Date.now() - 15 * 60000);
        const r = await fetchMyNotifications(auth, last);
        const items = ((r && r.items) || []).filter((n) => n.ms > last).sort((a, b) => a.ms - b.ms).slice(-3);
        for (const n of items) {
          await self.registration.showNotification(n.title || 'GO/7 Bank', {
            body: n.body || '', tag: n.id, renotify: true, icon: ICON, badge: ICON, timestamp: n.ms,
            data: { link: n.link || (n.rec ? '#/bank/' + n.rec : '#/notifications') }
          });
          shown++;
        }
        if (items.length) await kvSet('pushLastMs', items[items.length - 1].ms);
      } catch (err) { /* network / expired session → generic notice below */ }
    }
    if (!shown) {
      await self.registration.showNotification('GO/7 Bank', {
        body: 'New update — tap to open', tag: 'go7-update', icon: ICON, badge: ICON, data: { link: '#/notifications' }
      });
    }
  })());
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const link = (e.notification.data && e.notification.data.link) || '';
  const target = new URL('./index.html' + (link.charAt(0) === '#' ? link : ''), self.location.href).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
    for (const c of list) {
      if (c.url.indexOf(self.registration.scope) === 0 && 'focus' in c) { c.postMessage({ type: 'navigate', link }); return c.focus(); }
    }
    return self.clients.openWindow(target);
  }));
});
