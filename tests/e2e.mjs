// Test de bout en bout dans Chromium (Playwright), chaîne complète des versions :
//  1. import des exports synthétiques avec la V2 d'origine, plus un lien manuel et une étiquette ;
//  2. même base ouverte avec la 3.0 (migration + réimport, qui crée les faux éléments connus) ;
//  3. même base ouverte avec la version de travail → migration 3.0 → 3.0.1 (nettoyage) ;
//  4. réimport → structures réelles lues, aucun doublon, relations, collisions, journaux par chemin ;
//  5. annuaire, validation en lot, cartes de l'onglet Données ; 6. installation neuve ; 7. versions mélangées.
// Lancement : node tests/e2e.mjs <dossier V2> <dossier 3.0> [dossier des captures]
import http from 'node:http';
import { readFileSync, writeFileSync, mkdtempSync, mkdirSync, existsSync } from 'node:fs';
import { join, extname, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import assert from 'node:assert/strict';
import { exportA, exportB, ANNUAIRE, EXPECT } from './fixtures.mjs';

const PW = process.env.PLAYWRIGHT_MODULE || '/opt/npm-tools/node_modules/playwright/index.mjs';
const { chromium } = await import(PW);
const CUR = resolve(new URL('..', import.meta.url).pathname);
const V2 = resolve(process.argv[2] || ''), V30 = resolve(process.argv[3] || '');
const SHOTS = process.argv[4] || join(tmpdir(), 'miroir-shots');
for (const d of [V2, V30]) if (!existsSync(join(d, 'engine.js'))) { console.error('Usage : node tests/e2e.mjs <dossier V2> <dossier 3.0> [captures]'); process.exit(2); }
mkdirSync(SHOTS, { recursive: true });

const work = mkdtempSync(join(tmpdir(), 'miroir-e2e-'));
const A = exportA(), B = exportB();
const zipA = join(work, A.name), zipB = join(work, B.name), dirFile = join(work, 'annuaire-instagram.json');
writeFileSync(zipA, A.buf); writeFileSync(zipB, B.buf); writeFileSync(dirFile, JSON.stringify(ANNUAIRE, null, 1));

let ROOT = V2, MIX = false;
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (p === '/') p = '/index.html';
  const root = MIX && p === '/engine.js' ? V30 : ROOT;
  const f = join(root, p);
  if (!f.startsWith(root) || !existsSync(f)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': TYPES[extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
  res.end(readFileSync(f));
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const URL0 = `http://127.0.0.1:${server.address().port}/`;

const errors = [];
async function open(profile) {
  const ctx = await chromium.launchPersistentContext(profile, { serviceWorkers: 'block', viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, colorScheme: 'dark' });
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
  await page.click('#nav button[data-v="imports"]');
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

/* ---------- 3. Version de travail : migration 3.0 → 3.0.1 ---------- */
ROOT = CUR;
({ ctx, page } = await open(profile));
await page.goto(URL0);
await toastWait(page, /Données mises à jour \(3\.0\.1\)|Mise à jour impossible/, 90000);
const mtoast = await page.textContent('#toast');
const d3m = await dump(page);
check('migration 3.0 → 3.0.1 : faux éléments retirés, rien d\'autre ne bouge', () => {
  assert.match(mtoast, /6 faux éléments retirés/);
  assert.equal(d3m.kv.schema, 4);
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

/* ---------- 5. Annuaire, validation en lot, onglet Données ---------- */
await page.click('#nav button[data-v="donnees"]');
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
await page.click('#switch button[data-acc="test_public"]');
await page.waitForTimeout(600);
const dataText = await page.evaluate(() => document.querySelector('#main').innerText);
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
await page.waitForSelector('[data-act="pick"]');
await importZips(page, [zipA, zipB]);
const f1 = await dump(page);
check('installation neuve : mêmes éléments que la chaîne V2 → 3.0 → 3.0.1', () => {
  assert.equal(f1.kv.schema, 4);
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
server.close();

const real = errors.filter(e => !/favicon|Failed to load resource/.test(e));
check('aucune erreur JavaScript dans la page', () => assert.deepEqual(real, []));
console.log('\nCaptures :', SHOTS);
