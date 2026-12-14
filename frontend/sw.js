// Keeps WAQT opening instantly and working offline for the shell.
// Never caches /api/ and never serves a stale page while online.
const C = 'waqt-v5';
const SHELL = ['/', '/logo.png', '/logo-small.png', '/icon-192.png', '/apple-touch-icon.png', '/manifest.webmanifest'];
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(C).then((c) => c.addAll(SHELL)).catch(() => null));
  self.skipWaiting();
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== C).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const r = e.request;
  if (r.method !== 'GET') return;
  const u = new URL(r.url);
  if (u.origin !== location.origin) return;
  if (u.pathname.startsWith('/api/')) return;
  if (r.mode === 'navigate') {
    e.respondWith(
      fetch(r).then((res) => { const c = res.clone(); caches.open(C).then((ca) => ca.put('/', c)); return res; })
        .catch(() => caches.match('/').then((hit) => hit || Response.error()))
    );
    return;
  }
  // Styles and scripts come from the network first, so an update is never stale.
  if (/\.(?:css|js)$/.test(u.pathname)) {
    e.respondWith(
      fetch(r).then((res) => { if (res && res.ok) { const c = res.clone(); caches.open(C).then((ca) => ca.put(r, c)); } return res; })
        .catch(() => caches.match(r).then((hit) => hit || Response.error()))
    );
    return;
  }
  e.respondWith(
    caches.match(r).then((hit) => hit || fetch(r).then((res) => {
      if (res && res.ok) { const c = res.clone(); caches.open(C).then((ca) => ca.put(r, c)); }
      return res;
    }))
  );
});
