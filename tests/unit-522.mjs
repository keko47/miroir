// Tests unitaires de la 5.2.2 : archive au mauvais format, constats, QR code local, appli muette sur le réseau (lancés par unit.mjs)
import { readQR, readSVG } from './qr-decode.mjs';
export async function run({ E, Y, Sc, vm, ok, eq, assert, readFileSync, here }) {
  const src = f => readFileSync(new URL(f, here), 'utf8');
  const zip = (name, paths, plat, sure = true) => ({ name, entries: paths.map(p => ({ name: p })), plat, sure, err: null });
  const one = (name, head, plat = null) => ({ name, single: true, head, entries: [{ name }], plat, err: null });
  ok('format : pages web Instagram et Snapchat, TXT de TikTok et page seule reconnus, plateforme déduite ou laissée inconnue', () => {
    const W = E.wrongFormat, html = { fmt: 'html' };
    eq(W(zip('instagram-x-2026-12-01-a.zip', ['start_here.html', 'connections/followers_and_following/followers_1.html', 'media/a.jpg'], 'instagram')), { ...html, plat: 'instagram' });
    eq(W(zip('mydata~1790000000000.zip', ['index.html', 'html/chat_history.html'], 'snapchat')), { ...html, plat: 'snapchat' });
    eq(W(zip('TikTok_Data_1.zip', ['Your Activity/Watch History.txt'], 'tiktok')), { fmt: 'txt', plat: 'tiktok' });
    eq(W(zip('site.zip', ['page.htm'], 'instagram', false)), { ...html, plat: null });
    eq(W(one('followers_1.html', '\ufeff<!DOCTYPE html><html><title>Instagram</title>')), { ...html, plat: 'instagram' });
    eq(W(one('page.bin', '  <html lang="fr"><body>Instagram et TikTok')), { ...html, plat: null });
    eq(W(one('archive_browser.html', '<html><body>YouTube')), { ...html, plat: 'youtube' });
  });
  ok('format : rien à signaler si le JSON est là, pour l\'historique YouTube en HTML (toujours lu), ni pour une partie de photos', () => {
    const W = E.wrongFormat;
    eq(W(zip('a.zip', ['connections/followers_1.json', 'index.html'], 'instagram')), null);
    eq(W(zip('takeout.zip', ['Takeout/YouTube et YouTube Music/historique/watch-history.html'], 'youtube')), null);
    eq(W(one('watch-history.html', '<html>', 'youtube')), null);
    eq(W(zip('b.zip', ['media/posts/1.jpg'], 'instagram')), null);
    eq(W(one('chat_history.json', '{"a":[]}', 'snapchat')), null); eq(W(one('truc.csv', 'a,b')), null);
    // Export Snapchat en deux parties : le JSON est dans l'autre
    const p1 = zip('mydata~179.zip', ['json/friends.json', 'html/friends.html'], 'snapchat'), p2 = zip('mydata~179-2.zip', ['html/chat_history.html', 'memories/a.jpg'], 'snapchat'), other = zip('mydata~555.zip', ['html/friends.html'], 'snapchat');
    eq([W(p1, [p1, p2, other]), W(p2, [p1, p2, other]), W(other, [p1, p2, other])], [null, null, { fmt: 'html', plat: 'snapchat' }]);
  });

  const HIGH = { nuit: { n: 120, tot: 300, quoi: 'messages' }, ecrase: { n: 660, next: 100, tot: 760, sujet: 'Ta conversation n° 1', quoi: 'messages', suivant: 'la suivante' }, serie: { n: 130 }, rafale: { n: 400, quoi: 'messages' }, pouce: { n: 800 }, session: { n: 312 },
    annonceurs: { n: 240, abonnes: 6 }, pistage: { n: 1240, src: 38 }, fantomes: { n: 35 }, likes: { n: 12000 }, plustard: { n: 240 }, boucle: { n: 214 } };
  ok('constats : une phrase exacte par chiffre, la même à chaque fois', () => {
    const t = Object.fromEntries(Object.entries(HIGH).map(([k, d]) => { const q = E.quip(k, d); eq(E.quip(k, d), q); return [k, (q.fact + ' ' + q.line).replace(/[\u202f\u00a0]/g, ' ')]; }));
    eq(t, {
      nuit: '40 % de tes messages entre minuit et 5 h. Ton fuseau horaire officiel reste à confirmer.',
      ecrase: 'Ta conversation n° 1 pèse 87 % de tes messages. Plus de 6 fois la suivante : pas eu besoin de photo-finish.',
      serie: 'Ta plus longue série : 130 jours de suite. Beaucoup de bonnes résolutions ont tenu moins longtemps.',
      rafale: '400 messages en une seule journée. Environ un toutes les 4 minutes, nuit comprise.',
      pouce: '800 vidéos ouvertes en une seule journée. Le pouce a fait des heures sup.',
      session: '312 vidéos dans ta plus longue session. « Allez, la dernière » est une notion assez souple.',
      annonceurs: '240 annonceurs te ciblent. Pour 6 abonnés : ton public le plus fourni n\'est pas celui que tu as choisi.',
      pistage: '1 240 événements envoyés à TikTok par 38 applis et sites. Aucun n\'a eu besoin que tu ouvres TikTok.',
      fantomes: '35 comptes suivis depuis plus d\'un an sans un like ni un mot. Une cohabitation très calme.',
      likes: '12 000 likes donnés. À une seconde pièce, ça fait 3 h de pouce.',
      plustard: '240 vidéos dans « À regarder plus tard ». À une par jour, la liste sera vide dans 8 mois. À condition de ne plus rien y ajouter.',
      boucle: '214 écoutes pour ton morceau le plus rejoué. À ce stade, c\'est lui qui te connaît par cœur.',
    });
    assert.match(E.quip('annonceurs', { n: 60, abonnes: 900 }).line, /^À un par jour, il faudrait 2 mois pour tous les saluer\.$/);
    eq([E.quip('ecrase', { ...HIGH.ecrase, n: 301 }).line.match(/Plus de (\d+) fois/)[1], E.quip('ecrase', { ...HIGH.ecrase, n: 300 })], ['3', null]); // « plus de » reste vrai à la limite
  });
  ok('constats : silencieux sous le seuil et sans donnée, jamais sur un sujet qui peut blesser', () => {
    const LOW = { nuit: { n: 49, tot: 60 }, ecrase: { n: 199, next: 1, tot: 200 }, serie: { n: 29 }, rafale: { n: 299 }, pouce: { n: 499 }, session: { n: 99 }, annonceurs: { n: 49 }, pistage: { n: 99, src: 9 }, fantomes: { n: 29 }, likes: { n: 4999 }, plustard: { n: 29 }, boucle: { n: 49 } };
    for (const [k, d] of Object.entries(LOW)) { eq([k, E.quip(k, d)], [k, null]); eq([k, E.quip(k, {}), E.quip(k, null)], [k, null, null]); }
    eq(E.quip('nuit', { n: 60, tot: 1000, quoi: 'x' }), null); eq(E.quip('ecrase', { ...HIGH.ecrase, next: 0 }), null);
    for (const k of ['silence', 'partis', 'perdu', 'sans-retour', 'bloques', 'sauvegarde', 'erreur', 'constructor']) eq([k, E.quip(k, { n: 1e6 }) && 1], [k, null]);
  });
  ok('constat du jour : fixe dans la journée, différent le lendemain, aucun si rien ne dépasse', () => {
    const L = [['nuit', HIGH.nuit], ['likes', { n: 3 }], ['serie', HIGH.serie]];
    eq([0, 0, 1, 2, -1].map(d => E.dayQuip(L, d).kind), ['nuit', 'nuit', 'serie', 'nuit', 'serie']);
    eq([E.dayQuip([['likes', { n: 3 }]], 5), E.dayQuip([], 5), E.dayQuip(null, 5)], [null, null, null]);
  });
  ok('anecdotes : la remarque s\'ajoute au fait (Instagram, Snapchat), les noms à flouter restent listés', () => {
    const by = Object.fromEntries(E.anecdotes({ deep: { sent: 400, recv: 100, nightMe: 200, streak: { n: 130, from: '2024-01-01', to: '2024-05-09' }, bestDay: { date: '2024-02-01', n: 400 } }, nightName: 'Léa', streakName: 'Emma', bestDayName: 'Emma', followers: 6, mutual: 1, advertisers: 240, ghosts: 35 }).map(f => [f.id, f]));
    assert.match(by.nuit.text, /50 % de tout ce que tu as envoyé\. À ce stade, c'est le jour qui fait exception\. Ton complice de nuit : Léa\.$/); eq(by.nuit.hide, ['Léa']);
    assert.match(by.serie.text, /avec Emma, .*Beaucoup de bonnes résolutions/); eq(by.serie.hide, ['Emma']);
    assert.match(by.jour.text, /nuit comprise\.$/); assert.match(by.annonceurs.text, /240 annonceurs ont utilisé[\s\S]*Pour 6 abonnés/); assert.match(by.fantomes.text, /cohabitation/);
  });

  const miroirQR = new vm.Script(src('qr.js') + '\nmiroirQR').runInNewContext({ TextEncoder }), URL1 = 'https://keko47.github.io/miroir/site/';
  ok('QR code : décodé à l\'identique (lien exact, barre oblique finale), depuis la grille et depuis le SVG', () => {
    const q = miroirQR(URL1), svg = q.svg('QR code vers ' + URL1);
    eq([readQR(q.size, q.get).text, readSVG(svg).text, q.version, q.size], [URL1, URL1, 3, 29]);
    assert.match(svg, /^<svg class="qr" viewBox="0 0 37 37" role="img" aria-label="QR code vers https:\/\/keko47\.github\.io\/miroir\/site\/"/);
    assert.ok(!/href|url\(|<image|<script|style=/.test(svg)); assert.ok(!miroirQR('x').svg('"<b>').includes('<b>'));
    // Même adresse que la signature du bilan en image, écrite une seule fois
    const a = src('app.js'); eq([a.match(/CARD_SITE = '([^']+)', SITE_URL = 'https:\/\/' \+ CARD_SITE/)[1], a.split("'keko47.github.io").length], ['keko47.github.io/miroir/site/', 2]);
  });
  ok('QR code : les six versions et des textes accentués relus sans erreur, texte trop long refusé', () => {
    const seen = new Set();
    for (let l = 1; l <= 106; l++) { const t = Array.from({ length: l }, (_, i) => String.fromCharCode(33 + ((i * 7 + l * 13) % 90))).join(''), q = miroirQR(t), r = readQR(q.size, q.get); eq([r.text, r.mask], [t, q.mask]); seen.add(r.version); }
    eq([...seen], [1, 2, 3, 4, 5, 6]); eq(readQR(miroirQR('été ✓').size, miroirQR('été ✓').get).text, 'été ✓'); assert.throws(() => miroirQR('x'.repeat(107)));
  });
  ok('appli muette sur le réseau : règle connect-src \'none\' en place, aucun appel réseau ni adresse chargée dans les scripts', () => {
    const html = src('index.html');
    for (const r of ["default-src 'none'", "script-src 'self'", "connect-src 'none'", "img-src 'self' data: blob:"]) assert.ok(html.includes(r), r);
    for (const f of ['app.js', 'kit.js', 'geste.js', 'cards.js', 'engine.js', 'theme.js', 'qr.js', 'eggs.js', 'secrets.js', 'yt-app.js', 'yt-engine.js', 'snap-app.js', 'snap-engine.js', 'tt-app.js', 'tt-engine.js', 'fb-app.js', 'fb-engine.js', 'ms-app.js', 'ms-engine.js', 'wa-app.js', 'wa-engine.js', 'nf-app.js', 'nf-engine.js']) assert.ok(!/\bfetch\s*\(|XMLHttpRequest|WebSocket|EventSource|sendBeacon|importScripts|\bimport\(['"`]/.test(src(f)), f);
  });
}
