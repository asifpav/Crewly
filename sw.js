// Crewly service worker: keeps the app installable and shows the last loaded page when offline.
// Pages are always fetched fresh from the network first, so a new deploy shows up right away.
const C = 'crewly-shell-v1';
self.addEventListener('install', e => { self.skipWaiting(); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== C).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET') return;
  const u = new URL(r.url);
  if (u.origin !== location.origin) return;          // never touch Supabase, YouTube, fonts
  if (r.mode === 'navigate') {
    e.respondWith(fetch(r).then(res => { if (u.pathname === '/') { const c = res.clone(); caches.open(C).then(x => x.put('/', c)); } return res; })
      .catch(() => caches.match('/').then(m => m || new Response('You are offline. Reconnect and open Crewly again.', { status: 503, headers: { 'Content-Type': 'text/plain' } }))));
    return;
  }
  if (/\.(png|svg|webmanifest)$/.test(u.pathname)) {
    e.respondWith(caches.match(r).then(m => m || fetch(r).then(res => { const c = res.clone(); caches.open(C).then(x => x.put(r, c)); return res; })));
  }
});
