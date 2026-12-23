// Works offline after the first visit. Fresh files win when there is internet.
const CACHE = 'apple-tree-island-5';
const FILES = ['./', './index.html', './game.js', './models.js', './audio.js', './wild.js', './build.js', './voices.bin', './voices.json', './vendor/three.module.js', './manifest.json', './favicon.png', './icon-180.png', './icon-192.png', './icon-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('apple-tree-island') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => { if (e.request.method !== 'GET') return; e.respondWith(fetch(e.request).then(r => { if (r.ok) { const c = r.clone(); caches.open(CACHE).then(k => k.put(e.request, c)); } return r; }).catch(() => caches.match(e.request, { ignoreSearch: true }))); });
