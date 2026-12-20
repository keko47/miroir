// Test de bout en bout dans Chromium (Playwright) :
//  1. import des exports synthétiques avec la V2 d'origine, plus un lien manuel et une étiquette ;
//  2. ouverture de la même base avec la V3 → migration automatique ;
//  3. réimport des mêmes archives avec la V3 → aucun doublon, compteurs = inventaire ;
//  4. import d'un annuaire synthétique → liens attendus ;
//  5. installation neuve de la V3 → mêmes chiffres ; captures d'écran mobiles.
// Lancement : node tests/e2e.mjs <dossier de la V2> [dossier des captures]
import http from 'node:http';
import { readFileSync, writeFileSync, mkdtempSync, mkdirSync, existsSync } from 'node:fs';
import { join, extname, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import assert from 'node:assert/strict';
import { exportA, exportB, ANNUAIRE, EXPECT } from './fixtures.mjs';

const PW = process.env.PLAYWRIGHT_MODULE || '/opt/npm-tools/node_modules/playwright/index.mjs';
const { chromium } = await import(PW);
const V3 = resolve(new URL('..', import.meta.url).pathname);
const V2 = resolve(process.argv[2] || '');
const SHOTS = process.argv[3] || join(tmpdir(), 'miroir-shots');
if (!existsSync(join(V2, 'engine.js'))) { console.error('Indique le dossier de la V2 en argument.'); process.exit(2); }
mkdirSync(SHOTS, { recursive: true });

const work = mkdtempSync(join(tmpdir(), 'miroir-e2e-'));
const A = exportA(), B = exportB();
const zipA = join(work, A.name), zipB = join(work, B.name), dirFile = join(work, 'annuaire-instagram.json');
writeFileSync(zipA, A.buf); writeFileSync(zipB, B.buf); writeFileSync(dirFile, JSON.stringify(ANNUAIRE, null, 1));

let ROOT = V2;
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (p === '/') p = '/index.html';
  const f = join(ROOT, p);
  if (!f.startsWith(ROOT) || !existsSync(f)) { res.writeHead(404); return res.end(); }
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
    const all = s => new Promise((res, rej) => { if (!db.objectStoreNames.contains(s)) return res(null); const q = db.transaction(s).objectStore(s).getAll(); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); });
    const o = { version: db.version, stores: [...db.objectStoreNames] };
    o.accounts = await all('accounts');
    o.act = (await all('act')).map(r => ({ a: r.a, id: r.id, k: r.k, u: r.u }));
    o.ev = (await all('ev')).map(r => ({ a: r.a, f: r.f, id: r.id }));
    o.msg = (await all('msg')).length;
    o.convs = (await all('convs')).map(c => ({ a: c.a, c: c.c, slug: c.slug, conf: c.conf || null, au: c.au || null, st: c.st || null, group: !!c.group, small: !!c.small, n: c.n }));
    o.links = await all('links'); o.tags = await all('tags');
    o.kv = Object.fromEntries((await all('kv')).filter(r => !/^(corpus|agg|known|rawdate)\|/.test(r.k)).map(r => [r.k, r.v]));
    o.inv = (await all('inv')).map(r => ({ s: r.s, p: r.p, kind: r.kind, count: r.count, rd: r.rd || null, skel: !!r.skel }));
    o.dir = await all('dir');
    db.close();
    return o;
  });
}
const toastWait = (page, re, ms = 60000) => page.waitForFunction(r => new RegExp(r).test((document.querySelector('#toast') || {}).textContent || ''), re.source, { timeout: ms });
async function importZips(page, files) {
  await page.setInputFiles('#file', files);
  await page.waitForSelector('[data-go]', { timeout: 30000 });
  await page.click('[data-go]');
  await toastWait(page, /Import terminé|Import interrompu/);
  const t = await page.textContent('#toast');
  assert.ok(/Import terminé/.test(t), 'import : ' + t);
}
const byAcc = (list, a) => list.filter(r => r.a === a);
const countKinds = list => list.reduce((m, r) => ((m[r.k] = (m[r.k] || 0) + 1), m), {});
const check = (name, fn) => { fn(); console.log('ok', name); };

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
check('V2 : comportement d\'origine reproduit (pertes et erreurs connues)', () => {
  assert.equal(byAcc(d2.act, 'test_public').length, EXPECT.actA_v2);
  assert.equal(byAcc(d2.act, 'test_prive').length, EXPECT.actB);
  const kA = countKinds(byAcc(d2.act, 'test_public'));
  assert.equal(kA.saved || 0, 0); assert.equal(kA.story_like, 1);
  const a = d2.accounts.find(x => x.u === 'test_public');
  assert.equal(a.name, 'Robin Threads'); // profil Threads lu à la place du profil Instagram
  assert.equal(a.label, 'Privé');
  assert.equal(byAcc(d2.ev, 'test_public').filter(e => e.f === 'reels').length, 3); // reels de deux dossiers mélangés
});
const v2ids = new Set(d2.act.map(r => r.a + '|' + r.id));
await ctx.close();

/* ---------- 2. Même base ouverte avec la V3 ---------- */
ROOT = V3;
({ ctx, page } = await open(profile));
await page.goto(URL0);
await toastWait(page, /mises à jour pour la V3|Mise à jour impossible/, 90000);
const d3m = await dump(page);
check('migration V2 → V3 : base v3, rien de perdu', () => {
  assert.equal(d3m.version, 3);
  assert.ok(d3m.stores.includes('dir'));
  assert.equal(d3m.kv.schema, 3);
  assert.equal(d3m.act.length, d2.act.length);
  assert.equal(d3m.msg, d2.msg);
  assert.equal(d3m.ev.length, d2.ev.length);
  assert.deepEqual(d3m.links.map(l => l.u), ['emma.m1']);
  assert.equal(d3m.tags.length, 1);
  const alice = d3m.convs.find(c => c.a === 'test_public' && c.slug === 'alicea');
  assert.equal(alice.conf, 'sur');
  assert.equal(d3m.convs.find(c => c.slug === 'instagramuser').st, 'supprime');
  const a = d3m.accounts.find(x => x.u === 'test_public');
  assert.equal(a.name, 'Robin Test'); assert.equal(a.label, 'Public'); // corrigé dès la migration, sans réimport
});
await page.screenshot({ path: join(SHOTS, '01-accueil-apres-migration.png') });

/* ---------- 3. Réimport des mêmes archives avec la V3 ---------- */
await page.click('#nav button[data-v="imports"]');
await importZips(page, [zipA, zipB]);
const d3 = await dump(page);
check('réimport V3 : tout est lu, aucun doublon, empreintes V2 intactes', () => {
  const actA = byAcc(d3.act, 'test_public');
  assert.equal(actA.length, EXPECT.actA_v3, 'activité A');
  assert.deepEqual(countKinds(actA), EXPECT.actA);
  const anon = actA.filter(r => !r.u).reduce((m, r) => ((m[r.k] = (m[r.k] || 0) + 1), m), {});
  assert.deepEqual(anon, EXPECT.anonA);
  assert.equal(byAcc(d3.act, 'test_prive').length, EXPECT.actB);
  for (const k of v2ids) assert.ok(d3.act.some(r => r.a + '|' + r.id === k), 'empreinte V2 perdue : ' + k);
  const polls = actA.filter(r => r.k === 'story' && r.id.includes('polls'));
  assert.ok(polls.every(r => r.u === 'alice_a'), 'réponses de sondage prises pour des pseudos');
  assert.equal(d3.msg, d2.msg);
});
check('réimport V3 : journaux rangés par chemin, copies V2 retirées', () => {
  const evA = byAcc(d3.ev, 'test_public'), f = x => evA.filter(e => e.f === x).length;
  assert.equal(f('reels'), 1); assert.equal(f('subscriptions/reels'), 2);
  assert.equal(f('threads/followers'), 2); assert.equal(f('followers'), 0);
  assert.equal(f('story_reaction_sticker_reactions'), 0); assert.equal(f('hype'), 0);
  assert.equal(f('ads_viewed'), 5); assert.equal(f('login_activity'), 5);
});
check('réimport V3 : profil Instagram (pas Threads), rapport de lecture cohérent', () => {
  const a = d3.accounts.find(x => x.u === 'test_public');
  assert.equal(a.name, 'Robin Test'); assert.equal(a.label, 'Public');
  const imps = d3.inv.filter(r => r.rd && r.p.endsWith('liked_posts.json') && r.s.startsWith('test_public'));
  const lp = imps[imps.length - 1];
  assert.equal(lp.count, 14); assert.equal(lp.rd.kept, 14); assert.equal(lp.rd.anon, 3); assert.ok(lp.skel);
  const cat = d3.inv.filter(r => r.rd && r.p.endsWith('other_categories_used_to_reach_you.json') && r.s.startsWith('test_public')).pop();
  assert.equal(cat.count, 3);
  for (const r of d3.inv.filter(x => x.rd && x.kind === 'act')) assert.equal(r.rd.kept, r.count, r.p);
});

/* ---------- 4. Annuaire local ---------- */
await page.click('#nav button[data-v="donnees"]');
await page.waitForSelector('#dir-card');
await page.setInputFiles('#dir-file', dirFile);
await page.waitForSelector('.modal .btn.pri');
await page.click('.modal .btn.pri');
await toastWait(page, /Annuaire importé/);
const d4 = await dump(page);
check('annuaire : liens sûrs, probables, ambigus, supprimés, entre comptes', () => {
  assert.equal(d4.dir.length, Object.keys(ANNUAIRE).length);
  for (const [acc, exp] of Object.entries(EXPECT.links)) for (const [slug, [st, au]] of Object.entries(exp)) {
    const c = d4.convs.find(x => x.a === acc && x.slug === slug);
    assert.ok(c, acc + ' ' + slug);
    assert.deepEqual([c.st || c.conf, c.au], [st, au], acc + ' / ' + slug);
  }
  assert.ok(!d4.convs.some(c => c.group && c.conf), 'groupe relié');
});
await page.evaluate(() => { document.querySelector('#main').scrollTop = 0; });
await page.screenshot({ path: join(SHOTS, '02-donnees.png') });
await page.click('#switch button[data-acc="test_public"]');
await page.waitForTimeout(400);
await page.screenshot({ path: join(SHOTS, '03-donnees-public.png'), fullPage: false });
// Captures de la page entière, par tranches
const tall = await page.evaluate(() => document.querySelector('#main').scrollHeight);
for (let y = 0, i = 0; y < tall && i < 8; y += 700, i++) {
  await page.evaluate(v => { document.querySelector('#main').scrollTop = v; }, y);
  await page.waitForTimeout(150);
  await page.screenshot({ path: join(SHOTS, `04-donnees-${i}.png`) });
}
await page.evaluate(() => { document.querySelector('#main').scrollTop = 0; });
await page.click('[data-act="report"]');
await page.waitForTimeout(500);
await page.screenshot({ path: join(SHOTS, '05-rapport.png') });
const rep = await page.evaluate(() => document.querySelector('.sheet.on .body').innerText);
assert.ok(/sans pseudo/.test(rep));
await page.click('.sheet.on [data-skel]');
await page.waitForTimeout(500);
await page.screenshot({ path: join(SHOTS, '06-structure.png') });
await page.keyboard.press('Escape');
await page.goBack().catch(() => {}); await page.goBack().catch(() => {});
await page.waitForTimeout(400);
await page.click('#nav button[data-v="donnees"]');
await page.waitForSelector('[data-act="triage"]');
await page.click('[data-act="triage"]');
await page.waitForSelector('#tri-card');
await page.waitForTimeout(400);
await page.screenshot({ path: join(SHOTS, '07-relier-en-serie.png') });
// Valider la 1re suggestion de la 1re carte (Léa, lien probable), puis annuler
const before = await page.evaluate(() => document.querySelector('#tri-card .n').textContent);
await page.click('[data-tri="ok"]');
await page.waitForTimeout(600);
const d5 = await dump(page);
check('liaison en série : validation enregistrée comme lien manuel', () => {
  assert.ok(d5.links.some(l => l.u === 'lea.dpt'), JSON.stringify(d5.links) + ' ' + before);
});
await page.click('[data-tri="undo"]');
await page.waitForTimeout(600);
const d6 = await dump(page);
check('liaison en série : « Annuler » rétablit l\'état précédent', () => assert.ok(!d6.links.some(l => l.u === 'lea.dpt')));
await page.screenshot({ path: join(SHOTS, '08-apres-annulation.png') });
await ctx.close();

/* ---------- 5. Installation neuve de la V3 ---------- */
const fresh = mkdtempSync(join(tmpdir(), 'miroir-fresh-'));
({ ctx, page } = await open(fresh));
await page.goto(URL0);
await page.waitForSelector('[data-act="pick"]');
await importZips(page, [zipA, zipB]);
const f1 = await dump(page);
check('installation neuve : mêmes chiffres qu\'après migration + réimport', () => {
  assert.equal(f1.kv.schema, 3);
  assert.equal(byAcc(f1.act, 'test_public').length, EXPECT.actA_v3);
  assert.deepEqual(new Set(f1.act.map(r => r.a + '|' + r.id)), new Set(d3.act.map(r => r.a + '|' + r.id)));
});
await page.click('#nav button[data-v="activite"]');
await page.waitForTimeout(500);
await page.screenshot({ path: join(SHOTS, '09-activite.png') });
await ctx.close();
server.close();

const real = errors.filter(e => !/favicon|Failed to load resource/.test(e));
check('aucune erreur JavaScript dans la page', () => assert.deepEqual(real, []));
console.log('\nCaptures :', SHOTS);
