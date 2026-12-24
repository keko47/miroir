// Mesure de temps sur un gros export synthétique (~130 000 likes, ~120 000 messages), puis bilan annuel,
// onglet Messages (analyse complète), recherche et Anecdotes ; 5.0 : « Voir les X autres › » sur les 400 conversations,
// puis un historique YouTube massif (100 000 entrées, dans un ZIP avec une vidéo à ignorer) : import, accueil,
// classements, fiche artiste, activité, anecdotes, recherche ; 5.1 : le même historique en pages HTML (reconnu sans
// doublon), puis une archive Snapchat massive (150 000 messages, 60 000 snaps, 15 000 Souvenirs, 300 amis) : import,
// réimport sans doublon, accueil, amis, fiche, discussion, activité, anecdotes, recherche : node tests/perf.mjs
// Comparer avec une autre version : MIROIR_ROOT=<dossier> node tests/perf.mjs
import http from 'node:http';
import { readFileSync, writeFileSync, mkdtempSync, existsSync } from 'node:fs';
import { join, extname, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { makeZip } from './zip.mjs';
import { ytMassive, ytMassiveHtml } from './fixtures-yt.mjs';
import { snapMassive } from './fixtures-snap.mjs';
import assert from 'node:assert/strict';

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || '/opt/npm-tools/node_modules/playwright/index.mjs');
const ROOT = resolve(process.env.MIROIR_ROOT || new URL('..', import.meta.url).pathname);
const T = 1500000000;
const users = Array.from({ length: 3000 }, (_, i) => 'user_' + i);
const liked = { likes_media_likes: Array.from({ length: 61771 }, (_, i) => (i % 3
  ? { title: users[i % 3000], string_list_data: [{ href: `https://www.instagram.com/p/P${i}x/`, value: '👍', timestamp: T + i * 60 }] }
  : { timestamp: T + i * 60, media: [], label_values: [{ label: 'URL', value: `https://www.instagram.com/reel/R${i}x/`, href: `https://www.instagram.com/reel/R${i}x/` }] })) };
const likedC = { likes_comment_likes: Array.from({ length: 69856 }, (_, i) => ({ title: users[(i * 7) % 3000], string_list_data: [{ href: `https://www.instagram.com/p/C${i}x/c/${i}/`, value: '👍', timestamp: T + i * 50 }] })) };
const files = [['personal_information/personal_information/personal_information.json', { profile_user: [{ string_map_data: { Username: { value: 'perf_user' }, Name: { value: 'Moi Perf' } } }] }],
  ['your_instagram_activity/likes/liked_posts.json', liked], ['your_instagram_activity/likes/liked_comments.json', likedC]];
for (let c = 0; c < 400; c++) {
  const other = 'Personne ' + c;
  files.push([`your_instagram_activity/messages/inbox/personne${c}_${1000000 + c}/message_1.json`, { participants: [{ name: other }, { name: 'Moi Perf' }],
    messages: Array.from({ length: 300 }, (_, k) => ({ sender_name: k % 2 ? other : 'Moi Perf', timestamp_ms: (T + c * 100000 + k * 300) * 1000, content: 'message numéro ' + k + ' salut ça va' })).reverse(), title: other }]);
}
const work = mkdtempSync(join(tmpdir(), 'miroir-perf-'));
const zip = join(work, 'instagram-perf_user-2026-12-01-x.zip');
writeFileSync(zip, makeZip(files));
const dir = join(work, 'annuaire.json');
writeFileSync(dir, JSON.stringify(Object.fromEntries(Array.from({ length: 500 }, (_, i) => ['user_' + i, 'Personne ' + i]))));

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.png': 'image/png' };
const server = http.createServer((req, res) => { let p = new URL(req.url, 'http://x').pathname; if (p === '/') p = '/index.html'; const f = join(ROOT, p); if (!existsSync(f)) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'Content-Type': TYPES[extname(f)] || 'application/octet-stream' }); res.end(readFileSync(f)); });
await new Promise(r => server.listen(0, '127.0.0.1', r));
const ctx = await chromium.launchPersistentContext(mkdtempSync(join(tmpdir(), 'miroir-pp-')), { locale: 'fr-FR', serviceWorkers: 'block', acceptDownloads: true, viewport: { width: 390, height: 844 } });
await ctx.addInitScript(() => { try { localStorage.setItem('miroir-sas', 'test'); } catch (_) { /* ignoré */ } }); // écran de bienvenue : hors mesure
const page = ctx.pages()[0];
await page.goto(`http://127.0.0.1:${server.address().port}/`);
await page.waitForSelector('[data-act="pick"]');
if (await page.waitForSelector('#guide', { timeout: 3000 }).catch(() => null)) await page.click('[data-guide-skip]');
let t0 = Date.now();
await page.setInputFiles('#file', [zip]);
await page.waitForSelector('[data-go]', { timeout: 60000 });
await page.click('[data-go]');
await page.waitForFunction(() => /Import terminé|interrompu/.test(document.querySelector('#toast').textContent), null, { timeout: 600000 });
console.log('import complet :', ((Date.now() - t0) / 1000).toFixed(1), 's');
const counts = await page.evaluate(async () => { const db = await new Promise(r => { const q = indexedDB.open('miroir'); q.onsuccess = () => r(q.result); }); const c = s => new Promise(r => { const q = db.transaction(s).objectStore(s).count(); q.onsuccess = () => r(q.result); }); const o = { act: await c('act'), msg: await c('msg'), convs: await c('convs') }; db.close(); return o; });
console.log('éléments :', counts);
await page.click(await page.$('#btn-settings') ? '#btn-settings' : '#nav button[data-v="donnees"]');
await page.waitForSelector('#dir-card');
t0 = Date.now();
await page.setInputFiles('#dir-file', dir);
await page.waitForSelector('.modal .btn.pri');
await page.click('.modal .btn.pri');
await page.waitForFunction(() => /Annuaire importé/.test(document.querySelector('#toast').textContent), null, { timeout: 120000 });
console.log('annuaire + recalcul des liens :', ((Date.now() - t0) / 1000).toFixed(1), 's');
console.log(await page.textContent('#toast'));
if (await page.$('[data-back]')) await page.click('[data-back]');
// Bilan annuel sur l'année la plus chargée (lecture de toute l'activité et des messages de l'année)
await page.click('#nav button[data-v="accueil"]');
await page.waitForSelector('[data-act="bilan"]');
t0 = Date.now();
await page.click('[data-act="bilan"]');
await page.waitForSelector('.sheet #bil-m svg', { timeout: 120000 });
console.log('bilan annuel :', ((Date.now() - t0) / 1000).toFixed(1), 's');
await page.click('.sheet .head button, .sheet [data-close]').catch(() => page.goBack());
await page.waitForTimeout(500);
if (await page.$('#nav button[data-v="anecdotes"]')) {
  // Onglet Messages : dynamique, style, records, époques, horloge, sur les 120 000 messages
  t0 = Date.now();
  await page.click('#nav button[data-v="activite"]');
  await page.click('[data-atab="msg"]');
  await page.waitForFunction(() => /Dynamique/.test(document.querySelector('#main').textContent) && document.querySelector('#mq'), null, { timeout: 120000 });
  console.log('onglet Messages :', ((Date.now() - t0) / 1000).toFixed(1), 's');
  t0 = Date.now();
  await page.fill('#mq', 'salut');
  await page.waitForFunction(() => /apparition/.test((document.querySelector('#mres') || {}).textContent || ''), null, { timeout: 120000 });
  console.log('recherche (premier appel, texte chargé) :', ((Date.now() - t0) / 1000).toFixed(1), 's ·', await page.textContent('#mres .search-count'));
  t0 = Date.now();
  const prev = await page.textContent('#mres .search-count');
  await page.fill('#mq', 'numéro 299');
  await page.waitForFunction(p => { const e = document.querySelector('#mres .search-count'); return e && e.textContent !== p; }, prev, { timeout: 120000 });
  console.log('recherche suivante :', ((Date.now() - t0) / 1000).toFixed(1), 's ·', await page.textContent('#mres .search-count'));
  if (await page.$('[data-sfuzzy]')) {
    const prev2 = await page.textContent('#mres .search-count');
    t0 = Date.now();
    await page.click('[data-sfuzzy]');
    await page.fill('#mq', 'mesage');
    await page.waitForFunction(p => { const e = document.querySelector('#mres .search-count'); return e && e.textContent !== p && /apparition/.test(e.textContent); }, prev2, { timeout: 120000 });
    console.log('orthographe approchante (vocabulaire compris) :', ((Date.now() - t0) / 1000).toFixed(1), 's ·', await page.textContent('#mres .search-count'));
    await page.click('[data-sfuzzy]');
  }
  t0 = Date.now();
  await page.click('#nav button[data-v="anecdotes"]');
  await page.waitForSelector('#anec .mascot', { timeout: 120000 });
  console.log('Anecdotes et « Ce jour-là » :', ((Date.now() - t0) / 1000).toFixed(1), 's ·', await page.textContent('#anec .anec-nav .faint').catch(() => ''));
  if (await page.$('[data-act="anec-share"]')) {
    t0 = Date.now();
    await page.click('[data-act="anec-share"]');
    if (await page.waitForSelector('.sheet.on .yearimg', { timeout: 4000 }).catch(() => null)) { await page.goBack(); await page.waitForTimeout(400); } // aperçu depuis la 5.4.1, téléchargement direct avant
    console.log('image de partage :', ((Date.now() - t0) / 1000).toFixed(1), 's');
  }
}
// 5.0 : la liste des 400 conversations ne montre plus « 385 autres conversations : filtre par nom » mais un bouton qui déplie
if (await page.$('#btn-plat')) {
  await page.click('#nav button[data-v="activite"]');
  await page.click('[data-atab="msg"]');
  await page.waitForSelector('#clist .more');
  const c0 = await page.$$eval('#clist > .prow', e => e.length), b0 = await page.$$eval('#clist .more', e => e.map(x => x.textContent));
  t0 = Date.now();
  await page.click('#clist .more[data-mv="next"]');
  const c1 = await page.$$eval('#clist > .prow', e => e.length);
  console.log('Voir les autres conversations :', Date.now() - t0, 'ms ·', b0.join(' / '), '→', c1, 'lignes');
  await page.click('#btn-discreet');
  const blur = await page.$$eval('#clist [data-mx] .pii', e => e.every(x => getComputedStyle(x).filter.includes('blur')));
  await page.click('#btn-discreet');
  await page.click('#clist [data-mx]');
  await page.waitForSelector('.sheet .msgs');
  await page.goBack(); await page.waitForTimeout(400);
  assert.deepEqual([c0, b0, c1, blur], [15, ['Voir les 385 autres ›', 'Tout afficher'], 40, true]);
  console.log('  lignes dépliées cliquables et floutées en mode discret : ok');

  // YouTube massif
  const Y = ytMassive(100000), yzip = join(work, Y.name);
  writeFileSync(yzip, Y.buf);
  console.log(`YouTube : historique de ${(Y.size / 1e6).toFixed(1)} Mo (non compressé) dans un ZIP de ${(Y.buf.length / 1e6).toFixed(1)} Mo avec une vidéo de 2 Mo`);
  await page.click('#btn-settings');
  await page.evaluate(() => { document.querySelector('#toast').innerHTML = ''; });
  t0 = Date.now();
  await page.setInputFiles('#file', [yzip]);
  await page.waitForFunction(() => /Import terminé|interrompu|Rien/.test(document.querySelector('#toast').textContent), null, { timeout: 600000 });
  const tImp = (Date.now() - t0) / 1000;
  console.log('import YouTube (100 000 entrées) :', tImp.toFixed(1), 's ·', ((await page.innerText('#import-card')).match(/YouTube et YouTube Music · [^\n]*\n[^\n]*/) || [''])[0].replace(/\n/, ' · '));
  const yc = await page.evaluate(async () => { const db = await new Promise(r => { const q = indexedDB.open('miroir'); q.onsuccess = () => r(q.result); }); const c = s => new Promise(r => { const q = db.transaction(s).objectStore(s).count(); q.onsuccess = () => r(q.result); }); const o = { ytw: await c('ytw'), act: await c('act'), msg: await c('msg') }; db.close(); return o; });
  console.log('éléments :', yc);
  assert.equal(yc.ytw, 100000);
  await page.click('[data-back]');
  t0 = Date.now();
  if (!(await page.$('#switch [data-pf]'))) { await page.click('#btn-plat'); await page.click('.sheet [data-plat="youtube"]'); }
  await page.click('#nav button[data-v="accueil"]');
  await page.waitForSelector('.yt .hero .big');
  console.log('accueil YouTube :', Date.now() - t0, 'ms ·', await page.textContent('.yt .hero .big'), 'lectures');
  for (const pf of ['music', 'video', 'all']) { t0 = Date.now(); await page.click(`#switch [data-pf="${pf}"]`); await page.waitForFunction(p => document.querySelector(`#switch [data-pf="${p}"]`).classList.contains('on') && document.querySelector('.yt .hero .big'), pf); console.log(`  filtre ${pf} :`, Date.now() - t0, 'ms ·', await page.textContent('.yt .hero .big')); }
  t0 = Date.now();
  await page.click('#nav button[data-v="relations"]');
  await page.waitForSelector('#yranks .rk');
  console.log('Chaînes & Artistes :', Date.now() - t0, 'ms');
  t0 = Date.now();
  await page.click('#yranks .rk');
  await page.waitForSelector('.sheet #ent-m svg');
  console.log('fiche artiste (lectures lues par l\'index) :', Date.now() - t0, 'ms');
  await page.goBack(); await page.waitForTimeout(400);
  t0 = Date.now();
  await page.click('#nav button[data-v="activite"]');
  await page.waitForSelector('#y-horloge .hours');
  console.log('Activité YouTube :', Date.now() - t0, 'ms');
  t0 = Date.now();
  await page.click('#nav button[data-v="anecdotes"]');
  await page.waitForSelector('#anec .mascot');
  console.log('Anecdotes YouTube :', Date.now() - t0, 'ms ·', await page.textContent('#anec .anec-nav .faint').catch(() => ''));
  t0 = Date.now();
  await page.click('#btn-search');
  await page.waitForSelector('#ysres .hint');
  console.log('recherche YouTube, ouverture (texte chargé) :', Date.now() - t0, 'ms');
  await page.fill('#ysq', 'morceau 7');
  await page.waitForSelector('#ysres .search-count');
  console.log('recherche YouTube « morceau 7 » :', await page.textContent('#ysres .search-count'));
  await page.goBack(); await page.waitForTimeout(400);
  const t2 = Date.now();
  await page.click('#nav button[data-v="accueil"]');
  await page.click('#yotd [data-yotd="-1"]');
  const dk = await page.$('#yotd [data-yday]');
  if (dk) { await dk.click(); await page.waitForSelector('.sheet.day-sheet .drow'); console.log('journée exacte :', Date.now() - t2, 'ms'); }
  assert.ok(tImp < 120, 'import YouTube trop lent : ' + tImp);

  // 5.1 : le même historique en pages HTML, sur la base qui le contient déjà (fusion à la seconde, recalage)
  if (dk) { await page.goBack(); await page.waitForTimeout(400); }
  const YH = ytMassiveHtml(Y.W), yhzip = join(work, YH.name);
  writeFileSync(yhzip, YH.buf);
  console.log(`YouTube HTML : page de ${(YH.size / 1e6).toFixed(1)} Mo (non compressée) dans un ZIP de ${(YH.buf.length / 1e6).toFixed(1)} Mo`);
  await page.click('#btn-settings');
  await page.evaluate(() => { document.querySelector('#toast').innerHTML = ''; });
  t0 = Date.now();
  await page.setInputFiles('#file', [yhzip]);
  await page.waitForFunction(() => /Import terminé|interrompu|Rien/.test(document.querySelector('#toast').textContent), null, { timeout: 600000 });
  const tHtml = (Date.now() - t0) / 1000;
  const yh = await page.evaluate(async () => { const db = await new Promise(r => { const q = indexedDB.open('miroir'); q.onsuccess = () => r(q.result); }); const c = s0 => new Promise(r => { const q = db.transaction(s0).objectStore(s0).count(); q.onsuccess = () => r(q.result); }); const o = { ytw: await c('ytw') }; db.close(); return o; });
  console.log('import YouTube en HTML sur l\'historique déjà là (100 000 cartes) :', tHtml.toFixed(1), 's ·', ((await page.innerText('#import-card')).match(/Historique : [^\n]*/) || [''])[0], '·', yh.ytw, 'entrées en base');
  assert.equal(yh.ytw, 100000, 'aucun doublon');
  assert.ok(tHtml < 150, 'import HTML trop lent : ' + tHtml);

  // 5.1 : Snapchat massif
  const SM = snapMassive(150000, 60000, 15000), szip = join(work, SM.name);
  writeFileSync(szip, SM.buf);
  console.log(`Snapchat : discussions et snaps de ${(SM.size / 1e6).toFixed(1)} Mo (non compressés), ZIP de ${(SM.buf.length / 1e6).toFixed(1)} Mo avec une vidéo de 2 Mo`);
  await page.evaluate(() => { document.querySelector('#toast').innerHTML = ''; });
  t0 = Date.now();
  await page.setInputFiles('#file', [szip]);
  await page.waitForFunction(() => /Import terminé|interrompu|Rien/.test(document.querySelector('#toast').textContent), null, { timeout: 600000 });
  const tSnap = (Date.now() - t0) / 1000;
  const sc = await page.evaluate(async () => { const db = await new Promise(r => { const q = indexedDB.open('miroir'); q.onsuccess = () => r(q.result); }); const c = s0 => new Promise(r => { const q = db.transaction(s0).objectStore(s0).count(); q.onsuccess = () => r(q.result); }); const o = { scm: await c('scm'), scs: await c('scs'), scmem: await c('scmem'), ytw: await c('ytw') }; db.close(); return o; });
  console.log('import Snapchat :', tSnap.toFixed(1), 's ·', sc);
  assert.deepEqual([sc.scm, sc.scs, sc.scmem], [SM.n, SM.s, SM.k]);
  await page.evaluate(() => { document.querySelector('#toast').innerHTML = ''; });
  t0 = Date.now();
  await page.setInputFiles('#file', [szip]);
  await page.waitForFunction(() => /Import terminé|interrompu|Rien/.test(document.querySelector('#toast').textContent), null, { timeout: 600000 });
  const tSnap2 = (Date.now() - t0) / 1000;
  const sc2 = await page.evaluate(async () => { const db = await new Promise(r => { const q = indexedDB.open('miroir'); q.onsuccess = () => r(q.result); }); const c = s0 => new Promise(r => { const q = db.transaction(s0).objectStore(s0).count(); q.onsuccess = () => r(q.result); }); const o = { scm: await c('scm'), scs: await c('scs'), scmem: await c('scmem') }; db.close(); return o; });
  console.log('réimport Snapchat (tout déjà connu) :', tSnap2.toFixed(1), 's ·', ((await page.innerText('#import-card')).match(/Discussions : [^\n]*/) || [''])[0]);
  assert.deepEqual(sc2, { scm: SM.n, scs: SM.s, scmem: SM.k });
  await page.click('[data-back]');
  t0 = Date.now();
  if (!(await page.$('#switch [data-pf="snaps"]'))) { await page.click('#btn-plat'); await page.click('.sheet [data-plat="snapchat"]'); }
  await page.click('#nav button[data-v="accueil"]');
  await page.waitForSelector('.sc .hero .big');
  console.log('accueil Snapchat :', Date.now() - t0, 'ms ·', await page.textContent('.sc .hero .big'), 'échanges');
  for (const pf of ['snaps', 'msgs', 'all']) { t0 = Date.now(); await page.click(`#switch [data-pf="${pf}"]`); await page.waitForFunction(p => document.querySelector(`#switch [data-pf="${p}"]`).classList.contains('on') && document.querySelector('.sc .hero .big'), pf); console.log(`  filtre ${pf} :`, Date.now() - t0, 'ms ·', await page.textContent('.sc .hero .big')); }
  t0 = Date.now();
  await page.click('#nav button[data-v="relations"]');
  await page.waitForSelector('#sclist .rk');
  console.log('Amis (classement de 300) :', Date.now() - t0, 'ms');
  for (const k of ['flammes', 'equilibre', 'tous', 'historique']) { if (!(await page.$(`[data-sctab="${k}"]`))) continue; t0 = Date.now(); await page.click(`[data-sctab="${k}"]`); await page.waitForSelector('#sclist > *'); console.log(`  onglet ${k} :`, Date.now() - t0, 'ms'); }
  await page.click('[data-sctab="top"]');
  t0 = Date.now();
  await page.click('#sclist .rk');
  await page.waitForSelector('.sheet #sc-pm svg');
  console.log('fiche d\'un ami :', Date.now() - t0, 'ms');
  t0 = Date.now();
  await page.click('.sheet.on [data-scconv]');
  await page.waitForSelector('.sheet.on .reader .msg');
  console.log('discussion (messages et snaps de la conversation) :', Date.now() - t0, 'ms');
  await page.goBack(); await page.waitForTimeout(400); await page.goBack(); await page.waitForTimeout(400);
  t0 = Date.now();
  await page.click('#nav button[data-v="activite"]');
  await page.waitForSelector('#sc-lieux svg.radar');
  console.log('Activité Snapchat (dont lieux de 15 000 Souvenirs) :', Date.now() - t0, 'ms');
  t0 = Date.now();
  await page.click('#nav button[data-v="anecdotes"]');
  await page.waitForSelector('#anec .mascot');
  console.log('Anecdotes Snapchat :', Date.now() - t0, 'ms ·', await page.textContent('#anec .anec-nav .faint').catch(() => ''));
  t0 = Date.now();
  await page.click('#btn-search');
  await page.waitForSelector('#scsres .hint');
  console.log('recherche Snapchat, ouverture (texte chargé) :', Date.now() - t0, 'ms ·', await page.textContent('#scsres .hint'));
  t0 = Date.now();
  await page.fill('#scsq', 'match samedi');
  await page.waitForSelector('#scsres .search-count');
  console.log('recherche Snapchat « match samedi » :', Date.now() - t0, 'ms ·', await page.textContent('#scsres .search-count'));
  await page.goBack(); await page.waitForTimeout(400);
  assert.ok(tSnap < 180, 'import Snapchat trop lent : ' + tSnap);
}
await ctx.close(); server.close();
