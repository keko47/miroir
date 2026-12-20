// Test de bout en bout dans Chromium (Playwright), chaîne complète des versions :
//  1. import des exports synthétiques avec la V2 d'origine, plus un lien manuel et une étiquette ;
//  2. même base ouverte avec la 3.0 (migration + réimport, qui crée les faux éléments connus) ;
//  3. même base ouverte avec la version de travail → migration 3.0 → 3.0.1 (nettoyage) ;
//  4. réimport → structures réelles lues, aucun doublon, relations, collisions, journaux par chemin ;
//  5. annuaire, validation en lot, cartes de l'onglet Données ; 6. installation neuve ; 7. versions mélangées ;
//  8. base remplie par la 3.0.1 (deux instantanés) ouverte avec la version de travail, SANS réimport :
//     historique, fiche personne, comparaison des comptes, rapport et structure copiés sans fuite ; puis 3e instantané ;
//  9. base remplie par la 3.1 ouverte avec la version de travail, SANS réimport : mode avancé, diagnostic, rapport moins zélé,
//     bilan annuel, étiquettes, code de verrouillage (écran, erreurs, sortie de l'appli, sauvegarde sans code, code oublié) ;
// 10. base remplie par la 3.2 ouverte avec la version de travail : statistiques de messages recalculées sur place (sans réimport),
//     mots filtrés, recherche filtrée avec contexte, dynamique, records, époques, horloge, fiche personne.
//  6 (4.1). guide de démarrage sur base vide, jamais sur base remplie ;
// 10 bis (4.1). même base ouverte d'abord avec la 4.0, puis avec la version de travail : nouveau recalcul local (mots système écartés),
//     recherche par mot entier, sans accents, « contient », orthographe approchante.
// Lancement : node tests/e2e.mjs <dossier V2> <dossier 3.0> <dossier 3.0.1> <dossier 3.1> <dossier 3.2> <dossier 4.0> [dossier des captures]
import http from 'node:http';
import { readFileSync, writeFileSync, mkdtempSync, mkdirSync, existsSync } from 'node:fs';
import { join, extname, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import assert from 'node:assert/strict';
import { exportA, exportB, exportA0, exportA3, exportE, ANNUAIRE, EXPECT } from './fixtures.mjs';

const PW = process.env.PLAYWRIGHT_MODULE || '/opt/npm-tools/node_modules/playwright/index.mjs';
const { chromium } = await import(PW);
const CUR = resolve(new URL('..', import.meta.url).pathname);
const V2 = resolve(process.argv[2] || ''), V30 = resolve(process.argv[3] || ''), V301 = resolve(process.argv[4] || ''), V31 = resolve(process.argv[5] || ''), V32 = resolve(process.argv[6] || ''), V40 = resolve(process.argv[7] || '');
const SHOTS = process.argv[8] || join(tmpdir(), 'miroir-shots');
const CURV = readFileSync(join(CUR, 'app.js'), 'utf8').match(/APP_VERSION = '([^']+)'/)[1];
for (const d of [V2, V30, V301, V31, V32, V40]) if (!existsSync(join(d, 'engine.js'))) { console.error('Usage : node tests/e2e.mjs <dossier V2> <dossier 3.0> <dossier 3.0.1> <dossier 3.1> <dossier 3.2> <dossier 4.0> [captures]'); process.exit(2); }
mkdirSync(SHOTS, { recursive: true });

const work = mkdtempSync(join(tmpdir(), 'miroir-e2e-'));
const A = exportA(), B = exportB();
const zipA = join(work, A.name), zipB = join(work, B.name), dirFile = join(work, 'annuaire-instagram.json');
const E1 = exportE(), zipE = join(work, E1.name);
writeFileSync(zipE, E1.buf);
writeFileSync(zipA, A.buf); writeFileSync(zipB, B.buf); writeFileSync(dirFile, JSON.stringify(ANNUAIRE, null, 1));

let ROOT = V2, MIX = false, SWTAG = '';
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (p === '/') p = '/index.html';
  const root = MIX && p === '/engine.js' ? V30 : ROOT;
  const f = join(root, p);
  if (!f.startsWith(root) || !existsSync(f)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': TYPES[extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
  // Simulation d'une nouvelle version publiée : seul le numéro du script hors ligne change
  if (SWTAG && p === '/sw.js') return res.end(readFileSync(f, 'utf8').replace(/const VERSION = '([^']+)'/, `const VERSION = '$1${SWTAG}'`));
  res.end(readFileSync(f));
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const URL0 = `http://127.0.0.1:${server.address().port}/`;

const errors = [];
async function open(profile) {
  const ctx = await chromium.launchPersistentContext(profile, { serviceWorkers: 'block', acceptDownloads: true, viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, colorScheme: 'dark' });
  const page = ctx.pages()[0] || await ctx.newPage();
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  return { ctx, page };
}
async function dump(page) {
  return page.evaluate(async () => {
    const db = await new Promise((res, rej) => { const r = indexedDB.open('miroir'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
    const all = s => new Promise((res, rej) => { if (!db.objectStoreNames.contains(s)) return res([]); const q = db.transaction(s).objectStore(s).getAll(); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); });
    const o = { version: db.version, stores: [...db.objectStoreNames] };
    o.accounts = await all('accounts');
    o.act = (await all('act')).map(r => ({ a: r.a, id: r.id, k: r.k, u: r.u, ts: r.ts, h: r.h || '' }));
    o.ev = (await all('ev')).map(r => ({ a: r.a, f: r.f, id: r.id, ts: r.ts }));
    o.msg = (await all('msg')).length;
    o.convs = (await all('convs')).map(c => ({ a: c.a, c: c.c, slug: c.slug, conf: c.conf || null, au: c.au || null, st: c.st || null, group: !!c.group, small: !!c.small, n: c.n }));
    o.links = await all('links'); o.tags = await all('tags');
    o.rels = (await all('rels')).map(r => ({ s: r.s, c: r.c, u: r.u }));
    o.imports = (await all('imports')).map(i => ({ id: i.id, acc: i.acc, at: i.at, moved: i.moved, added: i.added }));
    o.kv = Object.fromEntries((await all('kv')).filter(r => !/^(corpus|agg|known|rawdate)\|/.test(r.k)).map(r => [r.k, r.v]));
    o.inv = (await all('inv')).map(r => ({ s: r.s, p: r.p, kind: r.kind, count: r.count, rd: r.rd || null, skel: !!r.skel, labs: !!r.labs, raw: r.raw }));
    o.dir = await all('dir');
    db.close();
    return o;
  });
}
const toastWait = (page, re, ms = 60000) => page.waitForFunction(r => new RegExp(r).test((document.querySelector('#toast') || {}).textContent || ''), re.source, { timeout: ms });
async function importZips(page, files) {
  // Versions d'avant la 4.0 : onglet Imports ; depuis : bouton Réglages
  await page.click((await page.$('#btn-settings')) ? '#btn-settings' : '#nav button[data-v="imports"]');
  await page.setInputFiles('#file', files);
  await page.waitForSelector('[data-go]', { timeout: 30000 });
  await page.click('[data-go]');
  await toastWait(page, /Import terminé|Import interrompu/);
  const t = await page.textContent('#toast');
  assert.ok(/Import terminé/.test(t), 'import : ' + t);
}
const byAcc = (list, a) => list.filter(r => r.a === a);
const countKinds = list => list.reduce((m, r) => ((m[r.k] = (m[r.k] || 0) + 1), m), {});
// Inventaire du dernier import d'un compte pour un fichier
function latestInv(d, acc, end) {
  const imp = d.imports.filter(i => i.acc === acc).sort((x, y) => y.at - x.at)[0];
  return d.inv.find(r => r.s === imp.id && r.p.endsWith(end));
}
const check = (name, fn) => { fn(); console.log('ok', name); };
const setKV = (page, k, v) => page.evaluate(async ([k, v]) => {
  const db = await new Promise(r => { const q = indexedDB.open('miroir'); q.onsuccess = () => r(q.result); });
  await new Promise(r => { const t = db.transaction('kv', 'readwrite'); t.objectStore('kv').put({ k, v }); t.oncomplete = r; });
  db.close();
}, [k, v]);

/* ---------- 1. V2 d'origine ---------- */
const profile = mkdtempSync(join(tmpdir(), 'miroir-profile-'));
let { ctx, page } = await open(profile);
await page.goto(URL0);
await page.waitForSelector('[data-act="pick"]');
await importZips(page, [zipA, zipB]);
const d2 = await dump(page);
const emmaConv = d2.convs.find(c => c.a === 'test_public' && c.slug === 'emma');
await page.evaluate(async ([k]) => {
  const db = await new Promise(r => { const q = indexedDB.open('miroir'); q.onsuccess = () => r(q.result); });
  await new Promise(r => { const t = db.transaction(['links', 'tags'], 'readwrite'); t.objectStore('links').put({ k, u: 'emma.m1' }); t.objectStore('tags').put({ k: 'test_public|bob_b', acc: 'test_public', u: 'bob_b', tag: 'keep' }); t.oncomplete = r; });
  db.close();
}, ['test_public|' + emmaConv.c]);
check('V2 : comportement d\'origine reproduit', () => {
  assert.equal(byAcc(d2.act, 'test_public').length, EXPECT.actA_v2);
  assert.equal(byAcc(d2.act, 'test_prive').length, EXPECT.actB);
  const kA = countKinds(byAcc(d2.act, 'test_public'));
  assert.equal(kA.saved || 0, 0); assert.equal(kA.story_like, 1);
  assert.equal(d2.accounts.find(x => x.u === 'test_public').name, 'Robin Threads');
});
const v2ids = new Set(d2.act.map(r => r.a + '|' + r.id));
await ctx.close();

/* ---------- 2. La 3.0 (telle que fusionnée dans main) ---------- */
ROOT = V30;
({ ctx, page } = await open(profile));
await page.goto(URL0);
await toastWait(page, /mises à jour pour la V3|Mise à jour impossible/, 90000);
await importZips(page, [zipA, zipB]);
const d30 = await dump(page);
check('3.0 : défauts connus reproduits (sans pseudo, faux éléments du compte privé)', () => {
  assert.equal(byAcc(d30.act, 'test_public').length, EXPECT.actA_v30);
  assert.equal(byAcc(d30.act, 'test_prive').length, EXPECT.actB_v30);
  const anon = byAcc(d30.act, 'test_public').filter(r => !r.u).reduce((m, r) => ((m[r.k] = (m[r.k] || 0) + 1), m), {});
  assert.deepEqual(anon, EXPECT.anonA_v30);
  assert.ok(d30.act.some(r => r.a === 'test_prive' && !r.ts && /\|0\|#n\d+$/.test(r.id)));
});
await setKV(page, 'dirInBackup', true); // l'état constaté sur ton téléphone
const v30ids = new Set(d30.act.filter(r => r.ts || !/\|0\|#n\d+$/.test(r.id)).map(r => r.a + '|' + r.id));
await ctx.close();

/* ---------- 3. Version de travail : migration 3.0 → version courante (nettoyage de la 3.0.1) ---------- */
ROOT = CUR;
({ ctx, page } = await open(profile));
await page.goto(URL0);
await toastWait(page, /Données mises à jour \(\d+\.\d+\.\d+\)|Mise à jour impossible/, 90000);
const mtoast = await page.textContent('#toast');
const d3m = await dump(page);
check('migration 3.0 → 3.0.1 : faux éléments retirés, rien d\'autre ne bouge', () => {
  assert.match(mtoast, /6 faux éléments retirés/);
  assert.equal(d3m.kv.schema, 5);
  assert.equal(byAcc(d3m.act, 'test_prive').length, EXPECT.actB);
  assert.equal(byAcc(d3m.act, 'test_public').length, EXPECT.actA_v30);
  assert.equal(d3m.kv.dirInBackup, false);
  assert.deepEqual(d3m.links.map(l => l.u), ['emma.m1']);
  assert.equal(d3m.tags.length, 1);
  assert.equal(d3m.msg, d2.msg);
});

/* ---------- 4. Réimport avec la 3.0.1 ---------- */
await importZips(page, [zipA, zipB]);
const d3 = await dump(page);
const actA = byAcc(d3.act, 'test_public');
check('réimport : structures réelles lues (Propriétaire › Nom de profil), aucun doublon', () => {
  assert.equal(actA.length, EXPECT.actA_v301, 'activité A');
  assert.deepEqual(countKinds(actA), EXPECT.actA);
  assert.deepEqual(actA.filter(r => !r.u).reduce((m, r) => ((m[r.k] = (m[r.k] || 0) + 1), m), {}), EXPECT.anonA);
  for (const [sc, u] of Object.entries(EXPECT.owners)) { const r = actA.find(x => x.h.includes(sc)); assert.ok(r, sc); assert.equal(r.u, u, sc); }
  assert.ok(actA.filter(r => r.k === 'story' && r.h === '' && r.u === 'bob_b').length >= 2, 'sondages au format réel');
  for (const k of v2ids) assert.ok(d3.act.some(r => r.a + '|' + r.id === k), 'empreinte V2 perdue : ' + k);
  for (const k of v30ids) assert.ok(d3.act.some(r => r.a + '|' + r.id === k), 'empreinte 3.0 perdue : ' + k);
  assert.equal(d3.msg, d2.msg);
});
check('élément unique : 1 curseur émoji et 1 réaction au lieu de 4 et 2', () => {
  const B3 = byAcc(d3.act, 'test_prive');
  assert.equal(B3.length, EXPECT.actB_v301);
  assert.ok(B3.some(r => r.k === 'story' && r.u === 'hugo_h' && r.ts));
  assert.equal(latestInv(d3, 'test_prive', 'emoji_sliders.json').count, 1);
});
check('commentaires aimés : collision gardée, doublon exact écarté', () => {
  const lc = latestInv(d3, 'test_public', 'liked_comments.json');
  assert.equal(lc.rd.coll, 1); assert.equal(lc.rd.dup, 1); assert.equal(lc.rd.kept, 8);
});
check('relations sans emballage : amis proches, bloqués, demandes, désabonnés, favoris', () => {
  const snapA = d3.rels.filter(r => r.s.startsWith('test_public|'));
  const has = (c, u) => snapA.some(r => r.c === c && r.u === u);
  assert.ok(has('close', 'alice_a') && has('close', 'bob_b'));
  assert.ok(has('blocked', 'troll_t') && has('req_sent', 'star_s') && has('unfollowed', 'ex_ami') && has('favorites', 'alice_a'));
  const evA = byAcc(d3.ev, 'test_public');
  assert.equal(evA.filter(e => /^(close_friends|blocked_profiles|pending_follow_requests|recently_unfollowed_profiles|profiles_you've_favorited)$/.test(e.f)).length, 0);
  const imp = d3.imports.filter(i => i.acc === 'test_public').sort((x, y) => y.at - x.at)[0];
  assert.equal(imp.moved, 6);
  assert.ok(imp.added.ev >= 0);
});
check('journaux : statistiques séparées de tes stories, dates rangées dans les médias', () => {
  const evA = byAcc(d3.ev, 'test_public'), f = x => evA.filter(e => e.f === x).length;
  assert.equal(f('stories'), 2); assert.equal(f('insights/stories'), 2); assert.equal(f('posts_1'), 3);
  assert.ok(evA.filter(e => e.f === 'posts_1').every(e => e.ts > 0));
  assert.equal(latestInv(d3, 'test_public', 'advertisers_using_your_activity_or_information.json').count, 5);
  assert.equal(latestInv(d3, 'test_public', 'other_categories_used_to_reach_you.json').count, 3);
  const imp = d3.imports.filter(i => i.acc === 'test_public').sort((x, y) => y.at - x.at)[0];
  for (const r of d3.inv.filter(x => x.s === imp.id && x.rd && x.kind === 'act')) assert.equal(r.rd.kept + (r.rd.dup || 0), r.count, r.p);
});

/* ---------- 5. Annuaire (Réglages), validation en lot, « Ce qu'Instagram sait » (Activité) ---------- */
await page.click('#btn-settings');
await page.waitForSelector('#dir-card');
await page.setInputFiles('#dir-file', dirFile);
await page.waitForSelector('.modal .btn.pri');
await page.click('.modal .btn.pri');
await toastWait(page, /Annuaire importé/);
const d4 = await dump(page);
check('annuaire : liens attendus, exclu des sauvegardes par défaut', () => {
  for (const [acc, exp] of Object.entries(EXPECT.links)) for (const [slug, [st, au]] of Object.entries(exp)) {
    const c = d4.convs.find(x => x.a === acc && x.slug === slug);
    assert.ok(c, acc + ' ' + slug);
    assert.deepEqual([c.st || c.conf, c.au], [st, au], acc + ' / ' + slug);
  }
  assert.equal(d4.kv.dirInBackup, false);
});
const dirText = await page.evaluate(() => document.querySelector('#dir-card').innerText);
await page.click('[data-back]');
await page.click('#switch button[data-acc="test_public"]');
await page.click('#nav button[data-v="activite"]');
await page.click('[data-atab="sait"]');
await page.waitForSelector('#sait');
await page.waitForTimeout(400);
const dataText = (await page.evaluate(() => document.querySelector('#main').innerText)) + '\n' + dirText;
check('onglet Données : annonceurs, pubs vues, contacts, interrupteur de l\'annuaire', () => {
  assert.match(dataText, /4 annonceurs te ciblent/);
  assert.match(dataText, /2 annonceurs différents/);
  assert.match(dataText, /Marque Alpha/);
  assert.match(dataText, /3 contacts synchronisés/);
  assert.match(dataText, /Actuellement : exclu/);
});
for (let y = 0, i = 0; i < 8; y += 700, i++) {
  await page.evaluate(v => { document.querySelector('#main').scrollTop = v; }, y);
  await page.waitForTimeout(120);
  await page.screenshot({ path: join(SHOTS, `10-donnees-${i}.png`) });
}
await page.evaluate(() => { document.querySelector('#main').scrollTop = 0; });
await page.click('[data-act="adv"]');
await page.waitForTimeout(400);
await page.screenshot({ path: join(SHOTS, '11-annonceurs.png') });
await page.goBack().catch(() => {}); await page.waitForTimeout(400);
await page.click('[data-atab="msg"]');
await page.waitForSelector('[data-act="batch"]');
await page.click('[data-act="batch"]');
await page.waitForSelector('.brow');
await page.waitForTimeout(300);
await page.screenshot({ path: join(SHOTS, '12-validation-en-lot.png') });
const rows = await page.$$eval('.brow', els => els.map(e => [e.innerText, e.querySelector('input').checked]));
check('validation en lot : noms identiques pré-cochés, noms simplifiés non', () => {
  assert.equal(rows.length, 2, JSON.stringify(rows));
  assert.ok(rows.some(([t, c]) => /lea\.dpt/.test(t) && c));
  assert.ok(rows.some(([t, c]) => /thomas_x/.test(t) && !c));
});
await page.click('[data-b="go"]');
await page.waitForSelector('[data-b="undo"]');
const d5 = await dump(page);
check('validation en lot : seuls les liens cochés sont enregistrés', () => {
  assert.ok(d5.links.some(l => l.u === 'lea.dpt'));
  assert.ok(!d5.links.some(l => l.u === 'thomas_x'));
});
await page.click('[data-b="undo"]');
await page.waitForTimeout(500);
const d6 = await dump(page);
check('validation en lot : « Annuler » retire les liens validés', () => assert.ok(!d6.links.some(l => l.u === 'lea.dpt')));
await page.goBack().catch(() => {}); await page.waitForTimeout(400);
await page.click('#nav button[data-v="relations"]');
await page.waitForTimeout(400);
const chips = await page.$$eval('#rcats .chip', els => els.map(e => e.textContent));
check('onglet Relations : nouvelles catégories visibles', () => {
  for (const c of ['Amis proches', 'Bloqués', 'Demandes envoyées', 'Désabonnés récemment', 'Favoris']) assert.ok(chips.some(t => t.startsWith(c)), c + ' / ' + chips.join(', '));
});
await page.screenshot({ path: join(SHOTS, '13-relations.png') });
await page.click('#nav button[data-v="accueil"]');
await page.waitForTimeout(300);
await page.screenshot({ path: join(SHOTS, '14-accueil.png') });
await ctx.close();

/* ---------- 6. Installation neuve ---------- */
const fresh = mkdtempSync(join(tmpdir(), 'miroir-fresh-'));
({ ctx, page } = await open(fresh));
await page.goto(URL0);
// 4.1 : guide de démarrage au premier lancement (base vide), 4 écrans, puis import direct
await page.waitForSelector('#guide [data-step="1"]');
const guide = [];
for (let i = 1; i <= 4; i++) {
  guide.push(await page.evaluate(() => {
    const g = document.querySelector('#guide'), sk = g.querySelector('[data-guide-skip]'), meta = g.querySelector('[data-guide-meta]'), r = sk.getBoundingClientRect();
    return { step: g.querySelector('.g-body').dataset.step, text: g.innerText, skip: r.top >= 0 && r.bottom <= innerHeight && getComputedStyle(sk).visibility === 'visible', href: meta ? meta.href : '', target: meta ? meta.target : '' };
  }));
  if (i === 2) await page.screenshot({ path: join(SHOTS, '50-guide-archive.png') });
  if (i < 4) await page.click('[data-guide-next]');
}
await page.screenshot({ path: join(SHOTS, '51-guide-import.png') });
const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.click('[data-guide-import]')]);
await chooser.setFiles([zipA, zipB]);
await page.waitForSelector('[data-go]', { timeout: 30000 });
await page.click('[data-go]');
await toastWait(page, /Import terminé|Import interrompu/);
const guideGone = !(await page.$('#guide'));
const f1 = await dump(page);
check('guide : au premier lancement sur base vide, 4 écrans, « Passer » toujours visible, lien Meta, import direct', () => {
  assert.deepEqual(guide.map(x => x.step), ['1', '2', '3', '4']);
  assert.ok(guide.every(x => x.skip));
  assert.match(guide[0].text, /rien ne quitte l'appareil/);
  assert.equal(guide[1].href, 'https://accountscenter.instagram.com/info_and_permissions/dyi/'); assert.equal(guide[1].target, '_blank');
  assert.match(guide[2].text, /Format : JSON/); assert.match(guide[2].text, /Pas HTML/); assert.match(guide[2].text, /Depuis toujours/);
  assert.match(guide[3].text, /Importer mon archive/);
  assert.ok(guideGone); assert.ok(f1.kv.guideSeen);
});
await page.reload();
await page.waitForSelector('#switch button');
await page.waitForTimeout(600);
const guideAgain = !!(await page.$('#guide'));
await page.click('#btn-settings');
await page.click('[data-act="guide"]');
await page.waitForSelector('#guide [data-step="1"]');
await page.click('[data-guide-skip]');
const guideClosed = !(await page.$('#guide'));
check('guide : jamais imposé sur une base remplie, à revoir depuis Réglages › Guide de démarrage', () => { assert.ok(!guideAgain); assert.ok(guideClosed); });
check('installation neuve : mêmes éléments que la chaîne V2 → 3.0 → 3.0.1', () => {
  assert.equal(f1.kv.schema, 5);
  assert.deepEqual(new Set(f1.act.map(r => r.a + '|' + r.id + '|' + r.u)), new Set(d3.act.map(r => r.a + '|' + r.id + '|' + r.u)));
});
await ctx.close();

/* ---------- 7. Interface et moteur de versions différentes ---------- */
MIX = true;
({ ctx, page } = await open(mkdtempSync(join(tmpdir(), 'miroir-mix-'))));
await page.goto(URL0);
await page.waitForTimeout(800);
const mixText = await page.evaluate(() => document.querySelector('#main').innerText);
check('versions mélangées : détectées, aucune migration lancée', () => assert.match(mixText, /Mise à jour incomplète/));
await ctx.close();

/* ---------- 8. 3.0.1 → version de travail, sans réimport ---------- */
MIX = false;
const A0 = exportA0(), A3 = exportA3();
const zipA0 = join(work, A0.name), zipA3 = join(work, A3.name);
writeFileSync(zipA0, A0.buf); writeFileSync(zipA3, A3.buf);
const prof8 = mkdtempSync(join(tmpdir(), 'miroir-31-'));
ROOT = V301;
({ ctx, page } = await open(prof8));
await page.goto(URL0);
await page.waitForSelector('[data-act="pick"]');
await importZips(page, [zipA0, zipA, zipB]);
const b8 = await dump(page);
const storedMeta = await page.evaluate(async () => {
  const db = await new Promise(r => { const q = indexedDB.open('miroir'); q.onsuccess = () => r(q.result); });
  const all = await new Promise(r => { const q = db.transaction('inv').objectStore('inv').getAll(); q.onsuccess = () => r(q.result); });
  db.close();
  return JSON.stringify(all.filter(f => f.p.endsWith('meta_account.json')).map(f => [f.skel, f.labs]));
});
check('3.0.1 : le rapport enregistré contient bien les fuites signalées (point de départ)', () => {
  assert.ok(EXPECT.secrets.test(storedMeta), storedMeta.slice(0, 300));
  assert.equal(b8.rels.filter(r => r.s.startsWith('test_public|') && r.c === 'followers').length, 14);
});
await ctx.close();

ROOT = CUR;
({ ctx, page } = await open(prof8));
await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: URL0.replace(/\/$/, '') });
await page.goto(URL0);
await page.waitForSelector('#switch button');
await page.waitForTimeout(900);
const toast8 = await page.textContent('#toast');
const a8 = await dump(page);
check('3.0.1 → 3.1 : aucune migration, aucun réimport demandé, données intactes', () => {
  assert.ok(!/mises à jour|Mise à jour impossible|incomplète/.test(toast8), toast8);
  assert.equal(a8.kv.schema, 5);
  assert.equal(a8.act.length, b8.act.length); assert.equal(a8.rels.length, b8.rels.length);
  assert.equal(a8.msg, b8.msg); assert.equal(a8.imports.length, b8.imports.length); assert.equal(a8.ev.length, b8.ev.length);
});
const sheetText = () => page.evaluate(() => { const s = [...document.querySelectorAll('.sheet')].pop(); return s ? s.innerText : ''; });
const closeSheet = async () => { await page.goBack().catch(() => {}); await page.waitForTimeout(400); };
await page.click('#switch button[data-acc="test_public"]');
await page.waitForSelector('#growth svg');
await page.waitForTimeout(300);
const dots8 = await page.$$eval('#growth svg circle[r="4"]', els => els.length);
const home8 = await page.evaluate(() => document.querySelector('#main').innerText);
check('accueil : vraie courbe avec un point exact par instantané', () => {
  assert.equal(dots8, 2);
  assert.match(home8, /Tes abonnés au fil du temps/);
  assert.match(home8, /2 instantanés/);
});
await page.screenshot({ path: join(SHOTS, '20-accueil-courbe.png') });
await page.click('[data-act="hist"]');
await page.waitForSelector('.sheet #hchart svg');
await page.waitForTimeout(400);
let ht8 = await sheetText();
check('historique : deux instantanés, départs et abonnements retirés', () => {
  assert.match(ht8, /2 instantanés, du 1 juin 2026 au 1 déc\. 2026/);
  assert.match(ht8, /Abonnés partis · 2/); assert.match(ht8, /@paul_p/); assert.match(ht8, /@zoe_z/);
  assert.match(ht8, /Nouveaux abonnés · 0/);
  assert.match(ht8, /Abonnements retirés · 1/); assert.match(ht8, /@old_follow/);
  assert.match(ht8, /Désabonné entre le 1 juin 2026 et le 1 déc\. 2026/);
});
await page.screenshot({ path: join(SHOTS, '21-historique.png') });
await page.click('.sheet [data-hacc="test_prive"]');
await page.waitForSelector('.sheet #hchart svg');
const one8 = await sheetText();
check('historique d\'un compte à un seul instantané : courbe minimale, explication honnête', () => {
  assert.match(one8, /Un seul instantané, le 20 nov\. 2026/);
  assert.match(one8, /Il faut au moins deux instantanés/);
  assert.match(one8, /Désabonné le|Aucun désabonnement connu/);
});
await page.screenshot({ path: join(SHOTS, '21-historique-un-instantane.png') });
await page.click('.sheet [data-hacc="test_public"]');
await page.waitForSelector('.sheet #hchart svg');
await page.waitForTimeout(200);
await page.evaluate(() => { const s = [...document.querySelectorAll('.sheet')].pop(); s.querySelector('.body').scrollTop = 900; });
await page.waitForTimeout(200);
await page.screenshot({ path: join(SHOTS, '22-historique-comparer.png') });
await page.click('.sheet [data-u="zoe_z"]');
await page.waitForTimeout(700);
const zoe = await sheetText();
check('fiche personne : période de présence et départ entre deux instantanés', () => {
  assert.match(zoe, /Périodes/);
  assert.match(zoe, /Te suivait : depuis le .+ → fin entre le 1 juin 2026 et le 1 déc\. 2026/);
});
await page.screenshot({ path: join(SHOTS, '23-fiche-periodes.png') });
await closeSheet(); await closeSheet();

// Rapport copié et structure copiée : aucune donnée, sans réimport
await page.click('#btn-settings');
await page.waitForSelector('[data-act="advanced-on"]'); // outils techniques rangés dans le mode avancé (Réglages)
await page.click('[data-act="advanced-on"]');
await page.waitForSelector('[data-act="report"]');
await page.waitForTimeout(400);
const data8 = await page.evaluate(() => document.querySelector('#main').innerText);
check('titres : Threads en français, deux fichiers distincts', () => {
  assert.match(data8, /Threads : demandes d'abonnement reçues/);
  assert.match(data8, /Tes publications · fichier posts\.json/);
  assert.match(data8, /Tes publications · partie 1/);
  assert.ok(!/follow requests you/.test(data8));
});
await page.click('[data-act="report"]');
await page.waitForSelector('[data-act="copy-report"]');
await page.click('[data-act="copy-report"]');
await page.waitForTimeout(300);
const rep8 = await page.evaluate(() => navigator.clipboard.readText());
check('rapport copié : aucun identifiant, nom, pseudo ni domaine perso', () => {
  assert.ok(rep8.length > 500 && /meta_account\.json/.test(rep8), rep8.slice(0, 200));
  const m = rep8.match(EXPECT.secrets);
  assert.ok(!m, 'fuite : ' + (m && m[0]));
  assert.match(rep8, /Services partagés › ‹identifiant›/);
  assert.match(rep8, /lien externe/);
  assert.match(rep8, /Propriétaire › Nom de profil/);
});
writeFileSync(join(SHOTS, 'rapport-copie.txt'), rep8);
await closeSheet();
await page.evaluate(() => document.querySelector('[data-raw$="meta_account.json"]').click()); // fichier rangé dans un dossier replié
await page.waitForTimeout(400);
await page.evaluate(() => [...document.querySelectorAll('.sheet')].pop().querySelector('[data-act="copy-skel"]').click());
await page.waitForTimeout(300);
const skel8 = await page.evaluate(() => navigator.clipboard.readText());
check('structure copiée depuis le fichier : libellés-données masqués', () => {
  assert.ok(/Services partagés/.test(skel8), skel8);
  assert.ok(!EXPECT.secrets.test(skel8), skel8);
});
await closeSheet();

// Comparaison des deux comptes
await page.click('#nav button[data-v="accueil"]');
await page.click('#switch button[data-acc="all"]');
await page.waitForSelector('[data-act="compare"]');
const homeAll = await page.evaluate(() => document.querySelector('#main').innerText);
check('accueil « Les deux » : recouvrement des abonnés et abonnements', () => {
  assert.match(homeAll, /Tes deux comptes comparés/);
  assert.match(homeAll, /Seulement Public\s*4/); assert.match(homeAll, /Les deux\s*2/); assert.match(homeAll, /Seulement Privé\s*1/);
});
await page.screenshot({ path: join(SHOTS, '24-accueil-deux.png') });
await page.click('[data-act="compare"]');
await page.waitForSelector('.sheet #cmp-m svg');
await page.waitForTimeout(400);
const cmp8 = await sheetText();
check('comparaison : relations, usage, cercles, profils publicitaires', () => {
  for (const t of ['Relations', 'Usage', 'Cercles', 'Profils publicitaires', 'Likes donnés', 'Mois par mois']) assert.ok(cmp8.includes(t), t);
  assert.match(cmp8, /Annonceurs qui te ciblent/);
});
await page.screenshot({ path: join(SHOTS, '25-comparaison.png') });
await page.evaluate(() => document.querySelector('.sheet #cmp-m').scrollIntoView({ block: 'center' }));
await page.waitForTimeout(250);
{
  const bb = await page.locator('.sheet #cmp-m svg').boundingBox();
  await page.mouse.move(bb.x + bb.width * 0.3, bb.y + bb.height / 2);
  await page.waitForTimeout(150);
  const tipTxt = await page.textContent('.sheet #cmp-m .tip');
  check('graphique à deux séries : légende et info-bulle avec les deux comptes', () => {
    assert.match(tipTxt, /Public \d+ · Privé \d+/);
  });
  await page.screenshot({ path: join(SHOTS, '25-comparaison-graphe.png') });
}
for (const [y, i] of [[700, 1], [1500, 2], [2400, 3]]) {
  await page.evaluate(v => { [...document.querySelectorAll('.sheet')].pop().querySelector('.body').scrollTop = v; }, y);
  await page.waitForTimeout(200);
  await page.screenshot({ path: join(SHOTS, `25-comparaison-${i}.png`) });
}
await page.evaluate(() => [...document.querySelectorAll('.sheet')].pop().querySelector('[data-k="F:c"]').click());
await page.waitForTimeout(400);
const common = await sheetText();
check('comparaison : la liste des abonnés communs s\'ouvre', () => {
  assert.match(common, /2 comptes/); assert.match(common, /@alice_a/); assert.match(common, /@mathis\.k/);
});
await closeSheet(); await closeSheet();

// Troisième instantané, importé avec la 3.1
await importZips(page, [zipA3]);
await page.click('#nav button[data-v="accueil"]');
await page.click('#switch button[data-acc="test_public"]');
await page.waitForSelector('#growth svg');
await page.waitForTimeout(300);
await page.screenshot({ path: join(SHOTS, '26-accueil-3-instantanes.png') });
await page.click('[data-act="hist"]');
await page.waitForSelector('.sheet #hchart svg');
await page.waitForTimeout(400);
ht8 = await sheetText();
check('3e instantané : arrivée, retour, départ, aller-retour, désabonnement daté', () => {
  assert.match(ht8, /3 instantanés/);
  assert.match(ht8, /Nouveaux abonnés · 2/); assert.match(ht8, /@nina_n/);
  assert.match(ht8, /Abonnés partis · 1/); assert.match(ht8, /@lea\.dpt/);
  assert.match(ht8, /Partis puis revenus \(abonnés\) · 1/); assert.match(ht8, /De retour le 10 déc\. 2026/);
  assert.match(ht8, /Abonnements retirés · 1/); assert.match(ht8, /Désabonné le 7 déc\. 2026/);
});
await page.screenshot({ path: join(SHOTS, '27-historique-3.png') });
await page.click('.sheet [data-u="bob_b"]');
await page.waitForTimeout(700);
const bob = await sheetText();
check('fiche personne : deux périodes pour un aller-retour', () => {
  assert.match(bob, /Te suivait : depuis le .+ → fin entre le 1 déc\. 2026 et le 10 déc\. 2026/);
  assert.match(bob, /Te suit : depuis le 10 déc\. 2026 → toujours le cas le 15 déc\. 2026/);
});
await ctx.close();

/* ---------- 9. 3.1 → version de travail, sans réimport ---------- */
const prof9 = mkdtempSync(join(tmpdir(), 'miroir-32-'));
ROOT = V31;
({ ctx, page } = await open(prof9));
await page.goto(URL0);
await page.waitForSelector('[data-act="pick"]');
await importZips(page, [zipA0, zipA, zipB]);
await page.evaluate(async () => {
  const db = await new Promise(r => { const q = indexedDB.open('miroir'); q.onsuccess = () => r(q.result); });
  const imps = await new Promise(r => { const q = db.transaction('imports').objectStore('imports').getAll(); q.onsuccess = () => r(q.result); });
  const old = imps.find(i => i.acc === 'test_public' && i.date === '2026-06-01');
  old.added = { act: 0, msg: 0, ev: -13 }; // ligne d'un import 3.0.0 (entrées déplacées)
  await new Promise(r => { const t = db.transaction(['imports', 'tags'], 'readwrite'); t.objectStore('imports').put(old); t.objectStore('tags').put({ k: 'test_public|alice_a', acc: 'test_public', u: 'alice_a', tag: 'keep' }); t.oncomplete = r; });
  db.close();
});
const b9 = await dump(page);
await ctx.close();

ROOT = CUR;
({ ctx, page } = await open(prof9));
await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: URL0.replace(/\/$/, '') });
await page.goto(URL0);
await page.waitForSelector('#switch button');
await page.waitForTimeout(900);
const toast9 = await page.textContent('#toast');
const a9 = await dump(page);
check('3.1 → 3.2 : aucune migration, aucun réimport, étiquettes conservées', () => {
  assert.ok(!/mises à jour|Mise à jour impossible|incomplète/.test(toast9), toast9);
  assert.equal(a9.kv.schema, 5);
  assert.equal(a9.act.length, b9.act.length); assert.equal(a9.rels.length, b9.rels.length); assert.equal(a9.msg, b9.msg); assert.equal(a9.ev.length, b9.ev.length);
  assert.deepEqual(a9.tags, b9.tags);
});
await page.click('#btn-settings');
await page.waitForSelector('#settings-card');
const imp9 = await page.evaluate(() => document.querySelector('#main').textContent); // imports repliés : textContent
check('imports : signe réel pour une ligne 3.0.0, jamais « +- »', () => {
  assert.ok(!imp9.includes('+-'), imp9);
  assert.match(imp9, /−13 entrées d'historique \(rangées ailleurs\)/);
});
await page.screenshot({ path: join(SHOTS, '30-reglages.png') });

// Mode avancé
const plain9 = await page.evaluate(() => document.querySelector('#main').innerText);
await page.click('[data-back]');
await page.click('#nav button[data-v="activite"]');
await page.click('[data-atab="sait"]');
await page.waitForSelector('#sait');
const sait9 = await page.evaluate(() => document.querySelector('#main').innerText);
check('mode avancé désactivé : journaux bruts, fichiers et rapport rangés à part', () => {
  for (const t of ['Fichiers de cette archive', 'Journaux bruts', 'Rapport de lecture', 'Outils techniques']) assert.ok(!plain9.includes(t) && !sait9.includes(t), t);
  assert.match(plain9, /Activer le mode avancé/);
  assert.match(sait9, /annonceurs te ciblent/);
});
await page.click('#btn-settings');
await page.click('[data-advanced]');
await page.waitForSelector('#dbcount th');
const adv9 = await page.evaluate(() => document.querySelector('#main').innerText);
check('mode avancé activé : rapport, fichiers, journaux bruts et outils techniques', () => {
  for (const t of ['Fichiers de cette archive', 'Journaux bruts', 'Rapport de lecture', 'Outils techniques', 'Recalculer statistiques et liens', 'interactions']) assert.ok(adv9.includes(t), t);
  assert.ok(adv9.lastIndexOf('Outils techniques') > adv9.indexOf('Annuaire'), 'section avancée en bas des Réglages');
});
await page.evaluate(() => document.querySelector('#tools').scrollIntoView());
await page.screenshot({ path: join(SHOTS, '31-outils.png') });
await page.click('[data-act="diag"]');
await page.waitForTimeout(300);
const diag9 = await page.evaluate(() => navigator.clipboard.readText());
check('diagnostic copié : versions et nombres, aucun pseudo ni nom', () => {
  assert.match(diag9, /Miroir \d+\.\d+\.\d+ · moteur \d+\.\d+\.\d+ · schéma 5/);
  assert.match(diag9, /act \d+/);
  const m = diag9.match(/test_public|test_prive|alice_a|Robin|Emma/);
  assert.ok(!m, 'fuite : ' + (m && m[0]));
});
await page.click('[data-act="recalc"]');
await toastWait(page, /recalculés|impossible/);
const recalc9 = await page.textContent('#toast');
check('recalcul des statistiques et des liens', () => assert.match(recalc9, /Statistiques et liens recalculés/));
await page.waitForSelector('[data-act="report"]');
await page.click('[data-act="report"]');
await page.waitForSelector('[data-act="copy-report"]');
await page.click('[data-act="copy-report"]');
await page.waitForTimeout(300);
const rep9 = await page.evaluate(() => navigator.clipboard.readText());
check('rapport : clés techniques et libellés courants lisibles, données toujours masquées', () => {
  assert.match(rep9, /exif_data › scene_capture_type/);
  assert.match(rep9, /Mode test des publicités/);
  const m = rep9.match(EXPECT.secrets);
  assert.ok(!m, 'fuite : ' + (m && m[0]));
  assert.ok(!/‹pseudo ou domaine›/.test(rep9), 'clé technique masquée à tort');
});
writeFileSync(join(SHOTS, 'rapport-copie-3.2.txt'), rep9);
await closeSheet();

// Bilan annuel
const in2025 = r => r.ts && new Date(r.ts * 1000).getFullYear() === 2025;
const likes25 = a9.act.filter(r => r.a === 'test_public' && in2025(r) && (r.k === 'like' || r.k === 'like_c')).length;
await page.click('#nav button[data-v="accueil"]');
await page.click('#switch button[data-acc="test_public"]');
await page.waitForSelector('[data-act="bilan"]');
await page.click('[data-act="bilan"]');
await page.waitForSelector('.sheet #bil-m svg');
await page.waitForTimeout(300);
const bil9 = await sheetText();
check('bilan annuel : chiffres de l\'année, mois, rythme, personnes, mots', () => {
  assert.match(bil9, /Ton année 2025/);
  assert.match(bil9, new RegExp(likes25 + '\\s*likes donnés'));
  for (const t of ['Mois par mois', 'Ton rythme', 'Jour le plus actif', 'Les personnes de ton année', 'Conversation de l\'année', 'Nouveaux visages', 'Tes mots de l\'année']) assert.ok(bil9.includes(t), t);
});
await page.screenshot({ path: join(SHOTS, '32-bilan.png') });
await page.evaluate(() => { [...document.querySelectorAll('.sheet')].pop().querySelector('.body').scrollTop = 900; });
await page.waitForTimeout(200);
await page.screenshot({ path: join(SHOTS, '33-bilan-suite.png') });
await page.evaluate(() => [...document.querySelectorAll('.sheet')].pop().querySelector('[data-bcopy]').click());
await page.waitForTimeout(300);
const bilTxt = await page.evaluate(() => navigator.clipboard.readText());
check('bilan copié', () => { assert.match(bilTxt, /^Mon année 2025 sur Instagram \(Public\)/); assert.match(bilTxt, new RegExp('- ' + likes25 + ' likes donnés')); });
await closeSheet();

// Étiquettes
await page.click('#main [data-u="alice_a"]');
await page.waitForSelector('.sheet .labrow');
await page.click('.sheet [data-act="newlab"]');
await page.waitForSelector('#dlg-in');
await page.fill('#dlg-in', 'Famille');
await page.click('.modal .btn.pri');
await page.waitForSelector('.sheet .labrow .chip.lab.on');
await page.screenshot({ path: join(SHOTS, '34-etiquette-fiche.png') });
await closeSheet();
await page.click('#nav button[data-v="relations"]');
await page.click('#rcats [data-rcat="followers"]');
await page.click('[data-rtag^="lab:"]');
await page.waitForTimeout(300);
const lab9 = await page.evaluate(() => ({ n: document.querySelector('#rcount').textContent, rows: [...document.querySelectorAll('.vrow:not(.hidden) .t')].map(e => e.textContent) }));
check('étiquettes : posée depuis la fiche, filtre dans Relations', () => {
  assert.equal(lab9.n, '1 compte');
  assert.deepEqual(lab9.rows.map(t => t.trim()), ['Alice A']); // 4.0 : le vrai nom (conversation reliée) passe devant le pseudo
});
await page.screenshot({ path: join(SHOTS, '35-etiquette-relations.png') });
await page.click('[data-rtag="keep"]');
await page.waitForTimeout(200);
const keep9 = await page.textContent('#rcount');
check('étiquette « à garder » de la 3.1 toujours là', () => assert.equal(keep9, '1 compte'));
await page.click('[data-rtag="all"]');

// Code de verrouillage
await page.click('#btn-settings');
await page.click('[data-act="pin-on"]');
await page.waitForSelector('.pin');
await page.keyboard.type('1234');
await page.keyboard.press('Enter');
await page.waitForSelector('.pin .pin-dots i:nth-child(4)');
await page.waitForTimeout(150);
await page.keyboard.type('1234');
await toastWait(page, /Code activé/);
const lockKV = (await dump(page)).kv.lock;
check('code : seule une empreinte salée est enregistrée', () => {
  assert.ok(lockKV && lockKV.hash && lockKV.salt && lockKV.len === 4 && lockKV.delay === 60);
  assert.ok(!JSON.stringify(lockKV).includes('1234'));
});
await page.reload();
await page.waitForSelector('.pin');
await page.waitForTimeout(500);
const locked9 = await page.evaluate(() => ({ main: document.querySelector('#main').innerText, pin: document.querySelector('.pin').innerText }));
check('au lancement : écran de verrouillage, aucune donnée chargée derrière', () => {
  assert.match(locked9.pin, /Miroir est verrouillé/);
  assert.ok(!/test_public|alice_a|abonnés/.test(locked9.main), locked9.main);
});
await page.screenshot({ path: join(SHOTS, '36-verrouillage.png') });
await page.keyboard.type('0000');
await page.waitForFunction(() => /Code incorrect/.test((document.querySelector('.pin-err') || {}).textContent || ''));
await page.keyboard.type('1234');
await page.waitForSelector('#switch button');
await page.waitForFunction(() => !document.querySelector('.pin'));
check('mauvais code refusé, bon code accepté', () => assert.ok(true));
// Verrouillage en quittant l'appli (délai « immédiat »)
await page.click('#btn-settings');
await page.selectOption('[data-lockdelay]', '0');
await page.waitForTimeout(300);
const setVis = st => page.evaluate(v => { Object.defineProperty(document, 'visibilityState', { value: v, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }, st);
await setVis('hidden');
await page.waitForSelector('.pin');
await setVis('visible');
const back9 = await page.evaluate(() => getComputedStyle(document.querySelector('#main')).visibility);
check('en quittant l\'appli : verrouillée aussitôt, contenu masqué', () => assert.equal(back9, 'hidden'));
await page.keyboard.type('1234');
await page.waitForFunction(() => !document.querySelector('.pin'));
// Choisir un fichier ne verrouille pas
await page.evaluate(() => { document.querySelector('#file').addEventListener('click', e => e.preventDefault(), { once: true }); });
await page.click('[data-act="pick"]');
await setVis('hidden'); await setVis('visible');
await page.waitForTimeout(300);
const picking = await page.$('.pin');
check('le sélecteur de fichiers ne déclenche pas le verrouillage', () => assert.equal(picking, null));
// Sauvegarde : le code n'y est pas ; restaurée ici, le code reste
const dlP = page.waitForEvent('download');
await page.click('[data-act="backup"]');
await page.waitForSelector('.modal .btn.pri');
await page.click('.modal .btn.pri');
const dl = await dlP;
const bk = join(work, 'sauvegarde.miroir');
await dl.saveAs(bk);
await toastWait(page, /Sauvegarde enregistrée/);
const fresh9 = mkdtempSync(join(tmpdir(), 'miroir-restore-'));
const ctxR = await chromium.launchPersistentContext(fresh9, { serviceWorkers: 'block', viewport: { width: 390, height: 844 } });
const pr = ctxR.pages()[0] || await ctxR.newPage();
pr.on('pageerror', e => errors.push(String(e)));
await pr.goto(URL0);
await pr.waitForSelector('[data-act="pick"]');
await pr.waitForSelector('#guide');
await pr.click('[data-guide-skip]');
await pr.click('#btn-settings');
await pr.setInputFiles('#restore-file', bk);
await pr.waitForSelector('.modal [data-i="0"]');
await pr.click('.modal [data-i="0"]');
await toastWait(pr, /Restauration terminée|impossible|incorrect/, 90000);
await pr.reload();
await pr.waitForSelector('#switch button');
const r9 = await dump(pr);
check('sauvegarde : étiquettes et réglages inclus, code de verrouillage exclu', () => {
  assert.ok(!r9.kv.lock, 'code dans la sauvegarde');
  assert.equal(r9.kv.labels.defs[0].name, 'Famille');
  assert.deepEqual([...r9.kv.labels.by.alice_a], [r9.kv.labels.defs[0].id]);
  assert.equal(r9.tags.length, 1);
});
await ctxR.close();
await page.click('#btn-settings');
await page.setInputFiles('#restore-file', bk);
await page.waitForSelector('.modal [data-i="0"]');
await page.click('.modal [data-i="0"]');
await toastWait(page, /Restauration terminée|impossible|incorrect/, 90000);
await page.reload();
await page.waitForSelector('.pin');
check('restauration sur ce téléphone : le code reste en place', () => assert.ok(true));
// Code oublié : tout effacer
await page.click('.pin [data-k="forgot"]');
await page.waitForSelector('.modal-wrap.over-lock [data-i="0"]');
await page.screenshot({ path: join(SHOTS, '37-code-oublie.png') });
await page.click('.modal-wrap.over-lock [data-i="0"]');
await page.waitForSelector('.modal-wrap.over-lock [data-i="0"]');
await page.click('.modal-wrap.over-lock [data-i="0"]');
await page.waitForSelector('.welcome', { timeout: 30000 });
const wiped = await dump(page);
check('code oublié : tout effacé, l\'appli repart de zéro', () => { assert.equal(wiped.accounts.length, 0); assert.ok(!wiped.kv.lock); });
await ctx.close();

/* ---------- 10. 3.2 → version de travail : analyse des messages recalculée sur place ---------- */
const prof10 = mkdtempSync(join(tmpdir(), 'miroir-40-'));
ROOT = V32;
({ ctx, page } = await open(prof10));
await page.goto(URL0);
await page.waitForSelector('[data-act="pick"]');
await importZips(page, [zipA0, zipA, zipB, zipE]);
const b10 = await dump(page);
await ctx.close();
// 4.0 d'abord (le chemin réel 3.2 → 4.0 → 4.1), qui comptait encore « edited » parmi les mots
ROOT = V40;
({ ctx, page } = await open(prof10));
await page.goto(URL0);
await toastWait(page, /Statistiques de messages calculées|Calcul impossible/, 120000);
const words40 = await page.evaluate(async () => {
  const db = await new Promise(r => { const q = indexedDB.open('miroir'); q.onsuccess = () => r(q.result); });
  const v = await new Promise(r => { const q = db.transaction('kv').objectStore('kv').get('agg|test_public'); q.onsuccess = () => r(q.result.v); });
  db.close();
  return v.msg.wordsMine.map(w => w[0]);
});
await ctx.close();
ROOT = CUR;
({ ctx, page } = await open(prof10));
await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: URL0.replace(/\/$/, '') });
await page.goto(URL0);
await toastWait(page, /Statistiques de messages calculées|Calcul impossible/, 120000);
const t10 = await page.textContent('#toast');
await page.waitForTimeout(500);
const guide10 = !!(await page.$('#guide'));
await page.waitForSelector('#switch button');
const a10 = await dump(page);
const aggv = await page.evaluate(async () => {
  const db = await new Promise(r => { const q = indexedDB.open('miroir'); q.onsuccess = () => r(q.result); });
  const get = k => new Promise(r => { const q = db.transaction('kv').objectStore('kv').get(k); q.onsuccess = () => r(q.result && q.result.v); });
  const o = { v: await get('aggv|test_public'), deep: !!(await get('agg|test_public')).deep, words: (await get('agg|test_public')).msg.wordsMine.map(w => w[0]), me: !!(await get('corpus|test_public')).me };
  db.close();
  return o;
});
check('3.2 → 4.0 → version de travail : statistiques de messages recalculées sur place, rien réimporté', () => {
  assert.match(t10, /Statistiques de messages calculées/);
  assert.ok(!guide10, 'pas de guide sur une base remplie');
  assert.equal(aggv.v, 5); assert.ok(aggv.deep); assert.ok(aggv.me);
  assert.equal(a10.act.length, b10.act.length); assert.equal(a10.msg, b10.msg); assert.equal(a10.imports.length, b10.imports.length);
});
check('mots les plus fréquents : ni appels, ni textes automatiques, ni mots courants', () => {
  for (const w of ['audio', 'call', 'ended', 'appel', 'vocal', 'étais', 'avais', 'comment', 'était']) assert.ok(!aggv.words.includes(w), w + ' / ' + aggv.words.join(', '));
  // 4.1 : la 4.0 comptait « edited » et les textes de réaction ; recalculés sans réimport, ils disparaissent
  assert.ok(words40.includes('edited') && words40.includes('réaction'), 'la 4.0 les comptait : ' + words40.join(', '));
  for (const w of ['edited', 'réaction', 'retiré', 'modifié', 'supprimé', 'jointe', 'reacted']) assert.ok(!aggv.words.includes(w), w + ' / ' + aggv.words.join(', '));
  assert.equal(aggv.words[0], 'barbecue');
});
await page.click('#switch button[data-acc="test_public"]');
await page.click('#nav button[data-v="activite"]');
await page.click('[data-atab="msg"]');
await page.waitForSelector('#mq');
const msg10 = await page.evaluate(() => document.querySelector('#main').innerText);
check('analyse des messages : dynamique, style, records, époques, horloge', () => {
  for (const t of ['Dynamique', 'Style et habitudes', 'Records', 'Mes époques', 'Ton horloge vue par Instagram', 'des messages viennent de toi', 'rires de ta part']) assert.ok(msg10.includes(t), t);
});
await page.screenshot({ path: join(SHOTS, '40-messages-analyse.png') });
await page.fill('#mq', 'barbecue');
await page.waitForFunction(() => /apparition/.test((document.querySelector('#mres') || {}).textContent || ''));
const s1 = await page.textContent('#mres .search-count');
await page.click('[data-swho="me"]');
await page.waitForFunction(() => /apparition/.test(document.querySelector('#mres .search-count').textContent) && document.querySelector('[data-swho="me"]').classList.contains('on'));
await page.waitForTimeout(200);
const s2 = await page.textContent('#mres .search-count');
await page.click('[data-swho="all"]');
await page.selectOption('[data-sf="syear"]', '2025');
await page.waitForTimeout(300);
const s4 = await page.textContent('#mres .search-count');
await page.selectOption('[data-sf="sconv"]', { label: 'Alice A' });
await page.waitForTimeout(300);
const s3 = await page.textContent('#mres .search-count');
await page.selectOption('[data-sf="sconv"]', '');
await page.selectOption('[data-sf="syear"]', '');
await page.waitForTimeout(300);
check('recherche : apparitions comptées, filtres auteur et année', () => {
  // « barbecue » : 1 (toi) + 1 (Emma) + 2 (toi, deux fois dans le même message)
  assert.match(s1, /^4 apparitions dans 3 messages/);
  assert.match(s2, /^3 apparitions dans 2 messages/);
  assert.match(s4, /^4 apparitions dans 3 messages/); // tout est de 2025
  assert.match(s3, /^0 apparition dans 0 message/); // filtre sur une autre personne
});
// 4.1 : mot entier par défaut, accents et cédille facultatifs, « contient », orthographe approchante
const searchCount = async q => {
  const prev = await page.evaluate(() => (document.querySelector('#mres') || {}).dataset.q || '');
  await page.fill('#mq', q);
  await page.waitForFunction(([q, p]) => { const b = document.querySelector('#mres'); return b && b.dataset.q === q && /apparition/.test(b.textContent); }, [q, prev]);
  return (await page.textContent('#mres .search-count')).replace(/ ·.*$/, '').trim();
};
const sw = {};
sw.salut = await searchCount('salut');
sw.garcon = await searchCount('garcon');
sw.coeur = await searchCount('coeur');
sw.soireeMaj = await searchCount('SOIRÉE');
sw.edited = await searchCount('edited');
sw.barbecu = await searchCount('barbecu');
const markSoiree = await (async () => { await searchCount('soiree'); return page.$$eval('#mres mark', els => els.map(e => e.textContent)); })();
await page.click('[data-smode="contains"]');
await page.waitForFunction(() => document.querySelector('[data-smode="contains"]').classList.contains('on'));
sw.salutContient = await searchCount('salut ');
await page.click('[data-smode="word"]');
await page.click('[data-sfuzzy]');
sw.barbecuApproche = await searchCount('barbecu ');
sw.soireeApproche = await searchCount('soiree ');
await page.screenshot({ path: join(SHOTS, '46-recherche-approchante.png') });
await page.click('[data-sfuzzy]');
const uiPref = await page.evaluate(async () => {
  const db = await new Promise(r => { const q = indexedDB.open('miroir'); q.onsuccess = () => r(q.result); });
  const v = await new Promise(r => { const q = db.transaction('kv').objectStore('kv').get('ui'); q.onsuccess = () => r(q.result && q.result.v); });
  db.close(); return v;
});
check('recherche : mot entier, majuscules, accents, cédille et ligature facultatifs', () => {
  assert.equal(sw.salut, '3 apparitions dans 3 messages'); // pas « Salutations »
  assert.equal(sw.garcon, '1 apparition dans 1 message');
  assert.equal(sw.coeur, '1 apparition dans 1 message');
  assert.equal(sw.soireeMaj, '2 apparitions dans 2 messages'); // « soirée » (deux conversations), pas « soirées »
  assert.equal(sw.edited, '0 apparition dans 0 message'); // ni « (edited) » ni « Edited » : marques d'Instagram
  assert.equal(sw.barbecu, '0 apparition dans 0 message');
  assert.deepEqual(markSoiree, ['soirée', 'soirée']); // surligné sur le texte d'origine, accent compris
});
check('recherche : « contient » et orthographe approchante en option, choix retenus', () => {
  assert.equal(sw.salutContient, '4 apparitions dans 4 messages');
  assert.equal(sw.barbecuApproche, '4 apparitions dans 3 messages');
  assert.equal(sw.soireeApproche, '3 apparitions dans 3 messages');
  assert.equal(uiPref.smode, 'word'); assert.equal(uiPref.fuzzy, false);
});
await page.fill('#mq', 'barbecue');
await page.waitForFunction(() => (document.querySelector('#mres') || {}).dataset && document.querySelector('#mres').dataset.q === 'barbecue');
await page.click('#mres .hit');
await page.waitForSelector('.sheet .mwrap.focus');
const ctx10 = await sheetText();
check('recherche : contexte avant et après le message trouvé', () => {
  assert.match(ctx10, /Les messages juste avant et juste après/);
  assert.match(ctx10, /Ouvrir la conversation à cet endroit/);
});
await page.screenshot({ path: join(SHOTS, '41-recherche-contexte.png') });
await closeSheet();
await page.click('#nav button[data-v="accueil"]');
await page.click('#main [data-u="alice_a"]');
await page.waitForSelector('.sheet .labrow');
const fiche10 = await sheetText();
check('fiche personne : conversation en chiffres', () => assert.match(fiche10, /Votre conversation en chiffres/));
await closeSheet();
// Vrais noms en avant : nom en gros, pseudo dessous (annuaire)
await page.click('#btn-settings');
await page.setInputFiles('#dir-file', dirFile);
await page.waitForSelector('.modal .btn.pri');
await page.click('.modal .btn.pri');
await toastWait(page, /Annuaire importé/);
await page.click('[data-back]');
await page.click('#nav button[data-v="accueil"]');
await page.waitForSelector('#main .prow');
const names10 = await page.$$eval('#main .prow .main', els => els.slice(0, 3).map(e => e.innerText.split('\n').slice(0, 2)));
check('vrais noms en avant : le nom en gros, le @pseudo dessous', () => {
  assert.deepEqual(names10[0][0], 'Alice A'); assert.match(names10[0][1], /^@alice_a · /);
});
// Mode discret : chaque nom, pseudo ou extrait de message visible doit être flouté, partout
const SECRET_LIST = ['alice_a', 'Alice A', 'bob_b', 'Bob B', 'Emma Martin', 'Léa', 'mathis', 'test_public', 'Robin Test', 'Coucou', 'barbecue', 'Carol C', 'Nora Test', 'Salutations'];
const leaksOf = () => page.evaluate(list => {
  const out = [];
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let nd = w.nextNode(); nd; nd = w.nextNode()) {
    const txt = nd.textContent;
    if (!txt.trim() || !list.some(x => txt.includes(x))) continue;
    const el = nd.parentElement;
    if (!el || el.closest('#toast') || !el.getClientRects().length) continue;
    let hidden = false, blurred = false;
    for (let e = el; e; e = e.parentElement) {
      const cs = getComputedStyle(e);
      if (cs.visibility === 'hidden' || cs.display === 'none') hidden = true;
      if (cs.filter && cs.filter.includes('blur')) blurred = true;
    }
    if (!hidden && !blurred) out.push(txt.trim().slice(0, 70));
  }
  return out;
}, SECRET_LIST);
await page.click('#btn-discreet');
const leakPages = {};
leakPages.accueil = await leaksOf();
await page.click('#nav button[data-v="relations"]'); await page.click('#rcats [data-rcat="followers"]'); await page.waitForTimeout(300);
leakPages.relations = await leaksOf();
await page.click('#nav button[data-v="activite"]'); await page.click('[data-atab="msg"]'); await page.fill('#mq', 'barbecue');
await page.waitForFunction(() => /apparition/.test((document.querySelector('#mres') || {}).textContent || ''));
await page.evaluate(() => document.querySelectorAll('#main details').forEach(d => { d.open = true; }));
leakPages.messages = await leaksOf();
await page.click('#mres .hit'); await page.waitForSelector('.sheet .mwrap.focus');
leakPages.contexte = await leaksOf();
await page.click('.sheet [data-oc]'); await page.waitForTimeout(700);
leakPages.conversation = await leaksOf();
await closeSheet(); await closeSheet();
await page.click('#nav button[data-v="accueil"]'); await page.click('#main [data-u="alice_a"]'); await page.waitForSelector('.sheet .labrow');
await page.evaluate(() => document.querySelectorAll('.sheet details').forEach(d => { d.open = true; }));
leakPages.fiche = await leaksOf();
await closeSheet();
await page.click('[data-act="bilan"]'); await page.waitForSelector('.sheet #bil-m svg');
leakPages.bilan = await leaksOf();
await closeSheet();
await page.click('#btn-settings'); await page.waitForSelector('#settings');
await page.evaluate(() => document.querySelectorAll('#main details').forEach(d => { d.open = true; }));
leakPages.reglages = await leaksOf();
await page.click('[data-back]');
await page.click('#nav button[data-v="activite"]'); await page.click('[data-atab="msg"]');
await page.click('[data-act="threads"]'); await page.waitForTimeout(500);
leakPages.conversations = await leaksOf();
await closeSheet();
await page.screenshot({ path: join(SHOTS, '42-mode-discret.png') });
check('mode discret : aucun nom, pseudo ni message lisible, sur tous les écrans', () => {
  for (const [k, v] of Object.entries(leakPages)) assert.deepEqual(v, [], k + ' : ' + v.join(' | '));
});
const charts10 = await page.evaluate(() => getComputedStyle(document.querySelector('.kv b')).filter);
check('mode discret : les chiffres restent lisibles', () => assert.equal(charts10, 'none'));
// Anecdotes : le petit miroir, des faits tirés des données, « Ce jour-là » (horloge fixée au 10 avril 2026)
await page.clock.setFixedTime(new Date('2026-04-10T10:00:00'));
await page.click('#switch button[data-acc="test_public"]');
await page.click('#nav button[data-v="anecdotes"]');
await page.waitForSelector('#anec .bubble[data-fact]');
const anTotal = +(await page.textContent('#anec .anec-nav .faint')).split(' sur ')[1];
const anFacts = [], anLeaks = [];
for (let i = 0; i < anTotal; i++) {
  anFacts.push(await page.evaluate(() => ({ id: document.querySelector('#anec .bubble').dataset.fact, mood: document.querySelector('#anec .mascot').dataset.mood, t: document.querySelector('#anec .fact').innerText })));
  anLeaks.push(...await leaksOf());
  if (anTotal > 1) await page.click('[data-act="anec-next"]');
}
const otdLeaks = await leaksOf();
await page.click('[data-otd="-1"]');
otdLeaks.push(...await leaksOf());
await page.click('[data-otd="0"]');
check('mode discret : anecdotes et « Ce jour-là » sans nom lisible', () => { assert.deepEqual(anLeaks, []); assert.deepEqual(otdLeaks, []); });
await page.click('#btn-discreet');
const anText = anFacts.map(f => f.t).join('\n');
check('anecdotes : faits uniques tirés des données, petit miroir dont l\'humeur suit le fait', () => {
  assert.ok(anTotal >= 8, 'au moins 8 anecdotes : ' + anTotal);
  assert.equal(new Set(anFacts.map(f => f.id)).size, anTotal);
  assert.ok(new Set(anFacts.map(f => f.mood)).size >= 4);
  for (const f of anFacts) assert.ok(['content', 'rieur', 'surpris', 'nuit', 'fier', 'pensif', 'nostalgique'].includes(f.mood), f.mood);
  assert.match(anText, /Ton mot fétiche\s:\s«\sbarbecue\s»/);
  assert.match(anText, /Ton plus vieux message conservé date du/);
  assert.doesNotMatch(anText, /\b1 jours\b|undefined|NaN/);
});
const otd0 = await page.innerText('#otd');
await page.click('[data-otd="-1"]');
const otd1 = await page.innerText('#otd');
await page.screenshot({ path: join(SHOTS, '45-ce-jour-la.png') });
let otdEmpty = '';
for (let i = 0; i < 60 && !otdEmpty; i++) { await page.click('#otd .daynav [data-otd="1"]'); const tx = await page.innerText('#otd'); if (/Rien de daté/.test(tx)) otdEmpty = tx; }
let otdNext = '';
if (otdEmpty && await page.$('#otd .btn.sm[data-otd]:not([data-otd="0"])')) { await page.click('#otd .btn.sm[data-otd]:not([data-otd="0"])'); otdNext = await page.innerText('#otd'); }
check('ce jour-là : la même date les années précédentes, jour par jour, et le prochain jour qui a un souvenir', () => {
  assert.match(otd0, /Le 10 avril[\s\S]*2025[\s\S]*il y a un an[\s\S]*Nouvelle photo de profil/);
  assert.match(otd1, /Le 9 avril[\s\S]*« Publication 3 »/);
  assert.match(otdEmpty, /Rien de daté un /);
  assert.match(otdNext, /il y a/);
});
// 4.1 : « Lire › » sur « N messages échangés » ouvre strictement les messages de cette date (bug corrigé)
const localDay = ts => page.evaluate(list => list.map(t => { const d = new Date(t * 1000); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }), ts);
const daySheetData = () => page.evaluate(() => { const sh = [...document.querySelectorAll('.sheet.day-sheet')].pop(); return { title: sh.querySelector('.head h2').textContent, ts: [...sh.querySelectorAll('.mwrap[data-ts]')].map(e => +e.dataset.ts), text: sh.querySelector('.body').innerText }; });
await page.clock.setFixedTime(new Date('2026-05-17T10:00:00'));
await page.click('[data-otd="0"]');
await page.waitForFunction(() => /Le 17 mai/.test(document.querySelector('#otd').textContent));
const rowN = await page.evaluate(() => {
  const r = [...document.querySelectorAll('#otd [data-day="test_public|2025-05-17"]')].find(e => /échangé/.test(e.textContent));
  r.setAttribute('data-test', 'msgs');
  return +(r.querySelector('.t').textContent.match(/^(\d+)/) || [])[1];
});
await page.click('#otd [data-test="msgs"]');
await page.waitForSelector('.sheet.day-sheet .mwrap[data-ts]');
const dayA = await daySheetData(), dayA_d = await localDay(dayA.ts);
await page.screenshot({ path: join(SHOTS, '47-messages-du-jour.png') });
await page.click('.sheet.day-sheet [data-oc][data-ts]');
await page.waitForSelector('.sheet:not(.day-sheet) .mwrap.focus');
await page.waitForTimeout(400);
const focusDay = await page.evaluate(() => {
  const f = [...document.querySelectorAll('.sheet .mwrap.focus')].pop();
  let e = f; while (e && !(e.classList && e.classList.contains('day'))) e = e.previousElementSibling;
  return e ? e.textContent : '';
});
await closeSheet(); await closeSheet();
check('ce jour-là : « Lire › » ouvre les messages de la date exacte, puis la conversation à ce moment', () => {
  assert.match(dayA.title, /^Samedi 17 mai 2025$/);
  // Même nombre que la ligne cliquée (heure du téléphone : les appels de 22 h et 23 h UTC tombent le 17 à Paris)
  assert.ok(rowN >= 2); assert.equal(dayA.ts.length, rowN);
  assert.deepEqual([...new Set(dayA_d)], ['2025-05-17']);
  assert.match(dayA.text, /barbecue/);
  assert.ok(dayA.text.includes(rowN + ' messages ce jour-là'));
  assert.equal(focusDay, 'samedi 17 mai 2025');
});
// Anecdotes cliquables : le premier message, la personne la plus likée, le mot fétiche
const toFact = async id => {
  for (let i = 0; i <= anTotal; i++) { if ((await page.getAttribute('#anec .bubble', 'data-fact')) === id) return true; await page.click('[data-act="anec-next"]'); }
  return false;
};
await page.evaluate(() => { document.querySelector('#main').scrollTop = 0; });
const hasPremier = await toFact('premier');
await page.click('#anec [data-fsrc]');
await page.waitForSelector('.sheet.day-sheet .mwrap[data-ts]');
const dayP = await daySheetData(), dayP_d = await localDay(dayP.ts);
await closeSheet();
const hasFan = await toFact('fan');
const fanBtn = await page.textContent('#anec [data-fsrc]');
await page.click('#anec [data-fsrc]');
await page.waitForSelector('.sheet .labrow');
const fanSheet = await sheetText();
await closeSheet();
const hasMot = await toFact('mot');
await page.click('#anec [data-fsrc]');
await page.waitForFunction(() => /apparition/.test((document.querySelector('#mres') || {}).textContent || ''));
const motRes = await page.textContent('#mres .search-count');
check('anecdotes cliquables : le message exact, la fiche de la personne, la recherche du mot', () => {
  assert.ok(hasPremier && hasFan && hasMot);
  assert.deepEqual([...new Set(dayP_d)], ['2025-04-11']); assert.match(dayP.text, /Salut tu viens samedi/);
  assert.match(fanBtn, /Voir sa fiche/); assert.match(fanSheet, /Alice A/);
  assert.match(motRes, /^4 apparitions dans 3 messages/);
});
// 4.1 : partager une anecdote en image PNG (sans partage natif ici : téléchargement), noms floutés en mode discret
await page.click('#nav button[data-v="anecdotes"]');
await page.waitForSelector('#anec .bubble');
await toFact('fan');
const pngOf = async () => {
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('[data-act="anec-share"]')]);
  return { name: dl.suggestedFilename(), buf: readFileSync(await dl.path()) };
};
const img1 = await pngOf();
await page.click('#btn-discreet');
const img2 = await pngOf();
await page.click('#btn-discreet');
writeFileSync(join(SHOTS, '48-partage-anecdote.png'), img1.buf);
writeFileSync(join(SHOTS, '49-partage-anecdote-discret.png'), img2.buf);
const pxStats = buf => page.evaluate(async b64 => {
  const u8 = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
  const bmp = await createImageBitmap(new Blob([u8], { type: 'image/png' }));
  const cv = new OffscreenCanvas(bmp.width, bmp.height), c = cv.getContext('2d');
  c.drawImage(bmp, 0, 0);
  const d = c.getImageData(0, 0, bmp.width, bmp.height).data;
  let white = 0, violet = 0;
  for (let i = 0; i < d.length; i += 4) { if (d[i] > 225 && d[i + 1] > 225 && d[i + 2] > 225) white++; if (d[i] > 140 && d[i + 2] > 220 && d[i + 1] < 150) violet++; }
  return { w: bmp.width, h: bmp.height, corner: [d[0], d[1], d[2]], white, violet };
}, buf.toString('base64'));
const st1 = await pxStats(img1.buf), st2 = await pxStats(img2.buf);
check('partager une anecdote : image PNG 1080 × 1350 sur fond noir, petit miroir, noms floutés en mode discret', () => {
  assert.equal(img1.name, 'miroir-anecdote-fan.png');
  assert.equal(img1.buf.subarray(1, 4).toString(), 'PNG');
  assert.equal(st1.w, 1080); assert.equal(st1.h, 1350);
  assert.deepEqual(st1.corner, [0, 0, 0]);
  assert.ok(st1.violet > 2000, 'petit miroir violet : ' + st1.violet);
  assert.ok(st1.white > 3000, 'texte : ' + st1.white);
  assert.ok(!img1.buf.equals(img2.buf));
  assert.ok(st2.white < st1.white - 300, 'nom remplacé par une tache floue : ' + st1.white + ' → ' + st2.white);
});
if (await page.$('[data-otd="0"]')) await page.click('[data-otd="0"]');
await page.evaluate(() => { document.querySelector('#main').scrollTop = 0; });
await page.screenshot({ path: join(SHOTS, '44-anecdotes.png') });
await ctx.close();

/* ---------- 11. Bouton « Rechercher des mises à jour » (script hors ligne actif) ---------- */
{
  ROOT = CUR; SWTAG = '';
  const ctxU = await chromium.launchPersistentContext(mkdtempSync(join(tmpdir(), 'miroir-upd-')), { viewport: { width: 390, height: 844 } });
  const pu = ctxU.pages()[0] || await ctxU.newPage();
  pu.on('pageerror', e => errors.push(String(e)));
  await pu.goto(URL0);
  await pu.waitForSelector('[data-act="pick"]');
  await pu.waitForSelector('#guide');
  await pu.click('[data-guide-skip]');
  // « Passer » est enregistré dans la base avant de recharger (sinon le guide reviendrait, à juste titre)
  await pu.waitForFunction(() => new Promise(res => { const q = indexedDB.open('miroir'); q.onsuccess = () => { const db = q.result; const g = db.transaction('kv').objectStore('kv').get('guideSeen'); g.onsuccess = () => { db.close(); res(!!g.result); }; g.onerror = () => { db.close(); res(false); }; }; q.onerror = () => res(false); }));
  await pu.evaluate(() => navigator.serviceWorker.ready);
  await pu.reload();
  await pu.waitForFunction(() => !!navigator.serviceWorker.controller);
  await pu.click('#btn-settings');
  await pu.click('[data-act="upd-check"]');
  await pu.waitForFunction(() => /Déjà à jour|Nouvelle version|Hors ligne|indisponible/.test(document.querySelector('#upd-res').textContent), null, { timeout: 30000 });
  const u1 = await pu.textContent('#upd-res');
  SWTAG = '-suivante';
  await pu.click('[data-act="upd-check"]');
  await pu.waitForFunction(() => /Nouvelle version prête|Déjà à jour|Hors ligne/.test(document.querySelector('#upd-res').textContent) && !/Recherche/.test(document.querySelector('#upd-res').textContent), null, { timeout: 30000 });
  const u2 = await pu.textContent('#upd-res');
  await pu.screenshot({ path: join(SHOTS, '43-mise-a-jour.png') });
  const reloaded = pu.waitForEvent('load', { timeout: 30000 });
  await pu.click('[data-act="upd-install"]');
  await reloaded;
  await pu.waitForTimeout(800);
  const caches1 = await pu.evaluate(async () => (await caches.keys()).join(','));
  check('mises à jour : « déjà à jour », puis nouvelle version trouvée, installée et relancée en un clic', () => {
    assert.ok(u1.includes('Déjà à jour : Miroir ' + CURV), u1);
    assert.match(u2, /Nouvelle version prête/);
    assert.ok(caches1.includes('miroir-' + CURV + '-suivante'), caches1);
  });
  SWTAG = '';
  await ctxU.close();
}

server.close();

const real = errors.filter(e => !/favicon|Failed to load resource/.test(e));
check('aucune erreur JavaScript dans la page', () => assert.deepEqual(real, []));
console.log('\nCaptures :', SHOTS);
