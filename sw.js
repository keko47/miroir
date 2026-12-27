/* Miroir — script hors ligne.
 * Il ne télécharge que les fichiers de l'appli elle-même (cœur et modules de plateforme), jamais tes données.
 * Depuis la 5.7, il reçoit aussi les fichiers que tu partages avec Miroir (Android) : ils passent de l'appli qui les partage à celle-ci, sur le téléphone. */
const VERSION = 'miroir-5.7.1', NUM = VERSION.match(/\d+\.\d+\.\d+/)[0];
// './' est la page elle-même (index.html) : la demander sous ses deux noms la téléchargeait deux fois
const SHELL = ['./', './style.css', './theme.js', './en.js', './en-moteur.js', './en-ig.js', './en-yt.js', './en-snap.js', './en-tt.js', './en-fb.js', './en-ms.js', './en-wa.js', './en-nf.js', './en-dc.js', './en-secrets.js', './i18n.js', './lexique.js', './plateformes.js', './kit.js', './geste.js', './cards.js', './lecture.js', './engine.js', './ig-app.js', './yt-engine.js', './yt-app.js', './snap-engine.js', './snap-app.js', './tt-engine.js', './tt-app.js', './fb-engine.js', './fb-app.js', './ms-engine.js', './ms-app.js', './wa-engine.js', './wa-app.js', './nf-engine.js', './nf-app.js', './dc-engine.js', './dc-app.js', './qr.js', './eggs.js', './secrets.js', './app.js', './manifest.webmanifest', './manifest-en.webmanifest', './icon-192.png', './icon-512.png', './icon-maskable-512.png'];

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
 * l'appli, relancée, les prend, la vide et ouvre l'import. Un partage raté le dit : « vide » (pas de fichier) ou « plein » (plus de place).
 *   Texte d'accompagnement : WhatsApp en joint un à la discussion. Le manifeste n'a pas de champ pour lui, le navigateur le remet donc sous la forme
 *   d'un fichier de plus, « shared.txt ». À côté d'un vrai fichier, il est écarté (5.7.1).
 *   Médias : WhatsApp peut remettre photos, vidéos, vocaux et documents en vrac à côté du .txt. Miroir ne les lit jamais : écartés à côté
 *   d'un vrai fichier, avant de compter les fichiers et de prendre de la place. Le ZIP, lui, passe entier : ses médias sont comptés d'après son sommaire (5.7.1). */
const BOX = 'miroir-partage';
const LU = /\.(?:txt|zip|json|csv|html?)$/i, MEDIA = /\.(?:jpe?g|png|gif|webp|heic|heif|avif|bmp|tiff?|svg|mp4|m4v|3gpp?|mov|mkv|webm|avi|opus|ogg|oga|mp3|m4a|aac|amr|wav|flac|pdf|vcf|ics|docx?|xlsx?|pptx?|odt|ods|odp|rtf|epub|apk)$/i;
// Les fichiers à remettre à l'import, parmi ceux du partage
function sort(files) {
  const media = f => /^(?:image|video|audio)\//i.test(f.type) || MEDIA.test(f.name) || /^(?:IMG|VID|PTT|AUD|STK|DOC)-\d{8}-WA\d+\b/i.test(f.name); // un document nommé par WhatsApp peut être un .txt ou un .zip
  const rest = files.filter(f => !media(f)), note = f => /^(?:shared\.txt|blob|)$/i.test(f.name || '') && /^(?:text\/|$)/i.test(f.type), real = rest.filter(f => !note(f)), sure = real.filter(f => LU.test(f.name) || /^(?:text\/|application\/(?:zip|x-zip|json))/i.test(f.type));
  return sure.length ? sure : real.length ? real : files; // rien d'autre : tout passe, et l'import dit pourquoi il refuse
}
async function receive(req) {
  const back = why => Response.redirect('./?partage=' + why, 303);
  try {
    const files = sort((await req.formData()).getAll('fichiers').filter(f => typeof f !== 'string' && f.size)).slice(0, 50);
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
