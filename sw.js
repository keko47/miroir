/* Miroir — script hors ligne.
 * Il ne télécharge que les fichiers de l'appli elle-même (cœur et modules de plateforme), jamais tes données.
 * Depuis la 5.7, il reçoit aussi les fichiers que tu partages avec Miroir (Android) : ils passent de l'appli qui les partage à celle-ci, sur le téléphone. */
const VERSION = 'miroir-5.6.0', NUM = VERSION.match(/\d+\.\d+\.\d+/)[0];
// './' est la page elle-même (index.html) : la demander sous ses deux noms la téléchargeait deux fois
const SHELL = ['./', './style.css', './theme.js', './en.js', './i18n.js', './lexique.js', './kit.js', './geste.js', './cards.js', './engine.js', './yt-engine.js', './yt-app.js', './snap-engine.js', './snap-app.js', './tt-engine.js', './tt-app.js', './fb-engine.js', './fb-app.js', './ms-engine.js', './ms-app.js', './wa-engine.js', './wa-app.js', './nf-engine.js', './nf-app.js', './qr.js', './eggs.js', './secrets.js', './app.js', './manifest.webmanifest', './manifest-en.webmanifest', './icon-192.png', './icon-512.png', './icon-maskable-512.png'];

/* Remplir le cache d'une version, d'un bloc ou pas du tout.
 *   Première visite : la page vient de charger ces fichiers. Le navigateur les a encore, il les rend sans les retélécharger ('default').
 *   Mise à jour : chaque fichier est vérifié auprès du site, qui ne renvoie que ceux qui ont changé ('no-cache').
 * Dans les deux cas, un script qui porte un autre numéro que celui-ci (fichier resté en mémoire, site à moitié mis à jour) fait tout
 * retélécharger ('reload'). S'il persiste, l'installation échoue : la version en place continue de servir, entière, et le navigateur réessaiera. */
async function load(cache, want) {
  const seen = new Set(), L = await Promise.all(SHELL.map(async u => {
    const r = await fetch(new Request(u, { cache }));
    if (!r.ok) throw new Error(u + ' : ' + r.status);
    // Lu en entier tout de suite : une réponse laissée ouverte occuperait une des six connexions, et les fichiers suivants attendraient sans fin
    const body = await r.blob(), type = r.headers.get('Content-Type') || '', m = /javascript/.test(type) && (await body.text()).match(/VERSION = '(\d+\.\d+\.\d+)'/);
    if (m) seen.add(m[1]);
    return [u, new Response(body, { headers: { 'Content-Type': type } })];
  }));
  return seen.size === 1 && (!want || seen.has(want)) ? L : null;
}
async function fill(mode, want) {
  const L = (await load(mode, want)) || (mode === 'reload' ? null : await load('reload', want));
  if (!L) throw new Error('fichiers de versions différentes');
  const c = await caches.open(VERSION);
  await Promise.all(L.map(([u, r]) => c.put(u, r)));
}

self.addEventListener('install', e => {
  e.waitUntil(fill(self.registration.active ? 'no-cache' : 'default', NUM));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION && k !== BOX).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('message', e => {
  if (e.data === 'skip') self.skipWaiting();
  // Réparation demandée par la page (moteur et interface de versions différentes) : fichiers rechargés sans cache
  if (e.data === 'refresh') e.waitUntil(fill('reload').then(() => e.source && e.source.postMessage('refreshed')));
});
/* ---------- Partage direct (5.7) ----------
 * Miroir installé apparaît dans « Partager » d'Android (share_target du manifeste). Le téléphone ouvre alors l'adresse « partage » de l'appli avec
 * les fichiers. La demande s'arrête ici : rien ne part sur le réseau. Les fichiers sont posés dans une boîte du navigateur, hors de la base, et
 * l'appli, relancée, les prend, la vide et ouvre l'import. Un partage raté le dit : « vide » (pas de fichier) ou « plein » (plus de place). */
const BOX = 'miroir-partage';
async function receive(req) {
  const back = why => Response.redirect('./?partage=' + why, 303);
  try {
    const files = (await req.formData()).getAll('fichiers').filter(f => typeof f !== 'string' && f.size).slice(0, 50);
    await caches.delete(BOX);
    if (!files.length) return back('vide');
    const box = await caches.open(BOX);
    for (const [i, f] of files.entries()) await box.put('./partage/' + i, new Response(f, { headers: { 'Content-Type': f.type || 'application/octet-stream', 'X-Nom': encodeURIComponent(f.name || ''), 'X-Heure': String(Date.now()) } }));
    return back('ok');
  } catch (_) { try { await caches.delete(BOX); } catch (_e) { /* déjà vide */ } return back('plein'); }
}
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method === 'POST' && req.url === new URL('./partage', self.location.href).href) { e.respondWith(receive(req)); return; }
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  if (req.mode === 'navigate') {
    e.respondWith(caches.match('./').then(r => r || fetch(req)));
    return;
  }
  e.respondWith(caches.match(req, { ignoreSearch: true }).then(r => r || fetch(req)));
});
