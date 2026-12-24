/* GO/7 Attendance — Service Worker
 * - បើក App លឿន៖ ផ្ទុក App (index.html, icon, font) លើទូរស័ព្ទ ហើយធ្វើបច្ចុប្បន្នភាពនៅពីក្រោយ
 * - មិនផ្ទុកទិន្នន័យ API (Check-in, PIN ...) ទេ — API ជា POST ទៅ Server តែប៉ុណ្ណោះ
 * - Push ពិតប្រាកដ (Cloudflare Worker ផ្ញើ Web Push) ទោះបិទ App ក៏ដោយ
 * - v4.2: កំណែថ្មីរង់ចាំ → App បង្ហាញប៊ូតុង "Update" → App ផ្ញើ SKIP_WAITING មក
 * ពេលកែ index.html → ប្តូរលេខ VERSION ខាងក្រោម ដើម្បីឱ្យទូរស័ព្ទដឹងថាមានកំណែថ្មី
 */
var VERSION = 'go7-v4.11.0';
var SHELL = ['./', 'index.html', 'config.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png'];

self.addEventListener('install', function (e) {
  // cache:'reload' = ទាញពី Server ផ្ទាល់ (មិនយកពី HTTP cache ចាស់)
  e.waitUntil(caches.open(VERSION).then(function (c) {
    return c.addAll(SHELL.map(function (u) { return new Request(u, { cache: 'reload' }); }));
  }));
  // មិន skipWaiting ដោយខ្លួនឯងទេ៖ រង់ចាំអ្នកប្រើចុច "Update" (មិនបាត់អ្វីដែលកំពុងវាយ)
});

self.addEventListener('message', function (e) {
  if (e.data && e.data.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k !== VERSION; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return; // API (POST) ទៅ Server ផ្ទាល់ជានិច្ច
  var url = new URL(req.url);
  var isFont = url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com';
  if (url.origin !== self.location.origin && !isFont) return;

  if (isFont) { // Font: យកពី Cache មុន
    e.respondWith(caches.open(VERSION).then(function (c) {
      return c.match(req).then(function (hit) {
        return hit || fetch(req).then(function (res) { if (res.ok || res.type === 'opaque') c.put(req, res.clone()); return res; });
      });
    }));
    return;
  }
  // config.js (URL Server): យកពី Network មុន ដើម្បីឱ្យការប្តូរ URL ចូលភ្លាម; គ្មាន Network → ប្រើ Cache
  if (/\/config\.js$/.test(url.pathname)) {
    e.respondWith(fetch(req).then(function (res) {
      if (res.ok) { var copy = res.clone(); caches.open(VERSION).then(function (c) { c.put(req, copy); }); }
      return res;
    }).catch(function () { return caches.match(req); }));
    return;
  }
  // App: បង្ហាញពី Cache ភ្លាម + ទាញថ្មីនៅពីក្រោយ (stale-while-revalidate)
  e.respondWith(caches.open(VERSION).then(function (c) {
    return c.match(req, { ignoreSearch: req.mode === 'navigate' }).then(function (hit) {
      var net = fetch(req).then(function (res) { if (res.ok) c.put(req, res.clone()); return res; }).catch(function () { return hit; });
      return hit || net;
    });
  }));
});

/* Push ពិតប្រាកដ (ពេល App បិទ) — ប្រើពេល Server ផ្ញើ Web Push (Cloudflare Worker) */
self.addEventListener('push', function (e) {
  var d = {};
  try { d = e.data ? e.data.json() : {}; } catch (x) { d = { title: 'GO/7', body: e.data ? e.data.text() : '' }; }
  e.waitUntil(Promise.all([
    self.registration.showNotification(d.title || 'GO/7', {
      body: d.body || '', icon: 'icon-192.png', badge: 'icon-192.png', tag: d.tag || 'go7', data: { link: d.link || '' }
    }),
    // v4.4: App ដែលកំពុងបើក → ទាញទិន្នន័យថ្មីភ្លាម
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (list) {
      list.forEach(function (c) { try { c.postMessage({ type: 'PUSH' }); } catch (x) {} });
    })
  ]));
});

self.addEventListener('notificationclick', function (e) {
  e.notification.close();
  var link = String((e.notification.data && e.notification.data.link) || '').replace(/^#/, '');
  var target = './' + (link ? '#' + link : '');
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (list) {
    for (var i = 0; i < list.length; i++) {
      if ('focus' in list[i]) { if (link) list[i].navigate(target).catch(function () {}); return list[i].focus(); }
    }
    return self.clients.openWindow(target);
  }));
});
