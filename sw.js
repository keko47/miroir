/* Miroir — script hors ligne.
 * Il ne télécharge que les fichiers de l'appli elle-même (cœur et modules de plateforme), jamais tes données. */
const VERSION = 'miroir-5.5.0';
const SHELL = ['./', './index.html', './style.css', './theme.js', './kit.js', './geste.js', './cards.js', './engine.js', './yt-engine.js', './yt-app.js', './snap-engine.js', './snap-app.js', './tt-engine.js', './tt-app.js', './fb-engine.js', './fb-app.js', './ms-engine.js', './ms-app.js', './nf-engine.js', './nf-app.js', './qr.js', './eggs.js', './secrets.js', './app.js', './manifest.webmanifest', './icon-192.png', './icon-512.png', './icon-maskable-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })))));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('message', e => {
  if (e.data === 'skip') self.skipWaiting();
  // Réparation demandée par la page (moteur et interface de versions différentes) : fichiers rechargés sans cache
  if (e.data === 'refresh') e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })))).then(() => e.source && e.source.postMessage('refreshed')));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  if (req.mode === 'navigate') {
    e.respondWith(caches.match('./index.html').then(r => r || fetch(req)));
    return;
  }
  e.respondWith(caches.match(req, { ignoreSearch: true }).then(r => r || fetch(req)));
});
