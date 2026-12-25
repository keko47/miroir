// Test de bout en bout de la 5.3.0 dans Chromium : Facebook et Messenger, et tout ce qui existait avant.
// Lancement : node tests/e2e-530.mjs [dossier de la 5.2.3] [dossier des captures]   (lancé aussi à la fin de tests/e2e.mjs, variable MIROIR_523)
// Les archives piégées de Facebook et Messenger (HTML injecté, noms piégés) sont parcourues bouton par bouton dans tests/e2e-523.mjs.
import http from 'node:http';
import { readFileSync, writeFileSync, mkdtempSync, mkdirSync, existsSync, readdirSync } from 'node:fs';
import { join, extname, resolve, basename } from 'node:path';
import { tmpdir } from 'node:os';
import assert from 'node:assert/strict';
import * as F from './fixtures-meta.mjs';
import { exportA, exportB } from './fixtures.mjs';
import { ytTakeout } from './fixtures-yt.mjs';
import { snapExports } from './fixtures-snap.mjs';
import { tiktokExport1 } from './fixtures-tt.mjs';

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || '/opt/npm-tools/node_modules/playwright/index.mjs');
const CUR = resolve(new URL('..', import.meta.url).pathname), HERE = resolve(new URL('.', import.meta.url).pathname), SEUL = /e2e-530/.test(process.argv[1] || '');
const V523 = process.env.MIROIR_523 || (SEUL ? process.argv[2] : '') || '', SHOTS = (SEUL ? process.argv[3] : process.argv[14]) || join(tmpdir(), 'miroir-shots');
mkdirSync(SHOTS, { recursive: true });
const CURV = readFileSync(join(CUR, 'app.js'), 'utf8').match(/APP_VERSION = '([^']+)'/)[1];
let ROOT = CUR;
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const server = http.createServer((req, res) => { let p = decodeURIComponent(new URL(req.url, 'http://x').pathname); if (p.endsWith('/')) p += 'index.html'; const f = join(ROOT, p); if (!f.startsWith(ROOT) || !existsSync(f)) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'Content-Type': TYPES[extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store' }); res.end(readFileSync(f)); });
await new Promise(r => server.listen(0, '127.0.0.1', r));
const URL0 = `http://127.0.0.1:${server.address().port}/`, work = mkdtempSync(join(tmpdir(), 'miroir-530-'));
const save = f => { const p = join(mkdtempSync(join(work, 'f-')), f.name); writeFileSync(p, f.buf); return p; };
const check = (name, fn) => { fn(); console.log('ok', name); };
const errors = [], outside = [];
async function open(o = {}) {
  const ctx = await chromium.launchPersistentContext(mkdtempSync(join(work, 'p-')), { locale: 'fr-FR', serviceWorkers: 'allow', acceptDownloads: true, viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, colorScheme: 'dark', timezoneId: 'Europe/Paris', locale: 'fr-FR' });
  await ctx.addInitScript(() => { try { localStorage.setItem('miroir-sas', 'test'); } catch (_) { /* ignoré */ } });
  const page = ctx.pages()[0] || await ctx.newPage();
  page.on('pageerror', e => errors.push(String(e.stack || e)));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('request', q => { if (!q.url().startsWith(URL0) && !/^(blob|data):/.test(q.url())) outside.push(q.url()); });
  await page.goto(URL0); await page.waitForSelector('#guide');
  if (!o.guide) await page.click('[data-guide-skip]');
  await page.waitForFunction(() => navigator.serviceWorker.controller);
  if (!o.online) await ctx.setOffline(true); // tout le parcours se fait en mode avion
  return { ctx, page };
}
const toast = (page, re, ms = 90000) => page.waitForFunction(r => new RegExp(r).test((document.querySelector('#toast') || {}).textContent || ''), re.source, { timeout: ms });
const idle = page => page.waitForFunction(() => document.querySelector('#iprog').classList.contains('hidden'));
const closeSheets = async page => { for (let i = 0; i < 10; i++) { const more = await page.evaluate(() => { const L = document.querySelectorAll('.sheet.on [data-close]'); if (L.length) L[L.length - 1].click(); return L.length; }); if (!more) break; await page.waitForTimeout(380); } };
async function settings(page) { await closeSheets(page); await page.click('#btn-settings'); await page.evaluate(() => { document.querySelector('#toast').innerHTML = ''; }); }
async function importFiles(page, files) {
  await settings(page); await page.setInputFiles('#file', files);
  await page.waitForFunction(() => document.querySelector('.sheet.on [data-go]') || /Import (terminé|interrompu|annulé)|Rien n'a été importé/.test(document.querySelector('#toast').textContent), null, { timeout: 90000 });
  if (await page.$('.sheet.on [data-go]')) { await page.click('[data-go]'); await toast(page, /Import (terminé|interrompu|annulé)|Rien n'a été importé/); }
  await idle(page); return page.innerText('#import-card');
}
async function plat(page, id) { await closeSheets(page); await page.click('#nav [data-v="accueil"]'); await page.click('#btn-plat'); await page.waitForSelector(`.sheet.on [data-plat="${id}"]`); await page.waitForTimeout(350); await page.click(`.sheet.on [data-plat="${id}"]`); await page.waitForTimeout(450); }
const go = async (page, v) => { await page.click(`#nav [data-v="${v}"]`); await page.waitForTimeout(200); };
const VIEWS = ['accueil', 'relations', 'activite', 'anecdotes'];
// Toute la base, sans les horodatages de calcul ; only : seulement ces magasins et ces clés
const raw = page => page.evaluate(async () => {
  const db = await new Promise((res, rej) => { const r = indexedDB.open('miroir'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }), o = { version: db.version };
  for (const s of [...db.objectStoreNames]) o[s] = (await new Promise(res => { const q = db.transaction(s).objectStore(s).getAll(); q.onsuccess = () => res(q.result); })).filter(r => !(s === 'kv' && /^(ui|lastBackup|guideSeen|persist)/.test(r.k)));
  db.close();
  return JSON.stringify(o, (k, v) => (k === 'at' ? 0 : v && v.buffer ? [...v] : v));
}).then(JSON.parse);
const NEW = ['fba', 'fbn', 'fbacc', 'msm', 'msc', 'msacc'], NF = ['nfw', 'nfs', 'nfr', 'nfl', 'nfacc', 'wam', 'wac', 'waacc'], META_KV = /^(?:fb|ms)(?:agg|aggv|corpus|ads)\|/;
// Ce qui n'est ni Facebook ni Messenger : doit rester identique (les magasins de Netflix, venus avec la 5.5, sont vérifiés à part : vides)
const others = d => JSON.stringify(Object.fromEntries(Object.entries(d).filter(([s]) => !NEW.includes(s) && !NF.includes(s) && s !== 'version').map(([s, L]) => [s, s === 'kv' ? L.filter(r => !META_KV.test(r.k)) : L])));
const meta = d => JSON.stringify([...NEW.map(s => (/acc$/.test(s) ? d[s].map(r => ({ ...r, imports: 0 })) : d[s])), d.kv.filter(r => META_KV.test(r.k))]);
const { LEA, THEO, ZOE } = F.NAMES;

/* ---------- 1. Une 5.2.3 installée, remplie, mise à jour en 5.3.0 ---------- */
const four = () => [exportA(), exportB(), ...ytTakeout().parts, snapExports().exp1, tiktokExport1()].map(save);
if (V523 && existsSync(join(V523, 'engine.js'))) {
  ROOT = resolve(V523);
  const { ctx, page } = await open({ online: true });
  await importFiles(page, four()); const d0 = await raw(page), v0 = await page.textContent('[data-egg="version"]');
  ROOT = CUR; let v1 = '', loads = 0;
  for (; loads < 6 && !v1.includes(CURV); loads++) { await page.goto(URL0); await page.waitForSelector('#switch button, #main .hero'); await page.waitForTimeout(1500); await page.click('#btn-settings'); v1 = await page.textContent('[data-egg="version"]'); }
  await ctx.setOffline(true); await page.reload(); await page.waitForSelector('#switch button, #main .hero'); await page.waitForTimeout(700); // la nouvelle version est entièrement en cache
  const t0 = await page.textContent('#toast'), d1 = await raw(page), homes = {};
  for (const p of ['instagram', 'youtube', 'snapchat', 'tiktok']) { await plat(page, p); homes[p] = (await page.innerText('#main')).length; }
  check('5.2.3 installée et remplie (quatre plateformes) mise à jour en ' + CURV + ' : base identique à l\'octet près, sans réimport ni recalcul, puis relancée sans réseau', () => {
    assert.match(v0, /5\.2\.3/); assert.ok(v1.includes(CURV), v1); assert.deepEqual([d0.version, d1.version], [6, 9]); assert.equal(others(d1), others(d0)); for (const s of [...NEW, ...NF]) { assert.equal(d0[s], undefined); assert.deepEqual(d1[s], []); }
    assert.ok(!/Calcul|incompl/.test(t0), t0); for (const [p, k] of Object.entries(homes)) assert.ok(k > 200, p);
  });
  const card = await importFiles(page, [save(F.metaUnified())]), d2 = await raw(page);
  check('import Facebook et Messenger sur cette base : Instagram, YouTube, Snapchat et TikTok inchangés à l\'octet près', () => { assert.match(card, /Facebook[\s\S]*Messenger/); assert.equal(others(d2), others(d1)); assert.equal(d2.msm.length, 289); });
  await plat(page, 'instagram'); const ig = await page.innerText('#main'); await go(page, 'relations'); const rel = await page.innerText('#main');
  check('six plateformes côte à côte : Instagram s\'affiche comme avant', () => { assert.match(ig, /abonnés/); assert.match(rel, /mutuel|abonn/i); });
  // Bilan en image : toutes les plateformes de l'année d'abord ; en retirer une suffit pour changer l'image
  await plat(page, 'messenger'); await page.click('[data-act="bilan-img"]'); await page.waitForSelector('.yearimg'); await page.waitForTimeout(400); const bil = await page.innerText('.sheet.on'), nOn = await page.locator('.sheet.on [data-cplat].on').count(); await page.screenshot({ path: join(SHOTS, '146-bilan-six.png') });
  check('bilan en image avec six plateformes : toutes celles de l\'année y sont d\'abord, à retirer d\'une touche', () => { const L = ['YouTube', 'Snapchat', 'TikTok', 'Facebook', 'Messenger']; for (const p of L) assert.ok(bil.includes(p), bil); assert.equal(nOn, L.length); assert.match(bil, /Touche une plateforme pour la retirer/); });
  await ctx.close();
}

/* ---------- 2. Première utilisation : guide, import du ZIP unifié, écrans ---------- */
{
  const { ctx, page } = await open({ guide: true });
  const g0 = (await page.innerText('#guide')).replace(/[\u00a0\u202f]/g, ' '), steps = [];
  await page.click('#guide [data-gplat="facebook"], #guide [data-plat="facebook"], #guide [role="radio"]:has-text("Facebook")');
  for (let i = 0; i < 3; i++) { await page.click('#guide [data-guide-next]'); await page.waitForTimeout(250); steps.push((await page.innerText('#guide')).replace(/[\u00a0\u202f]/g, ' ')); }
  await page.screenshot({ path: join(SHOTS, '140-guide-meta.png') });
  check('guide : six plateformes ; pour Facebook, la marche à suivre jusqu\'au JSON et un seul ZIP pour les deux', () => { for (const p of ['Instagram', 'YouTube', 'Snapchat', 'TikTok', 'Facebook', 'Messenger']) assert.ok(g0.includes(p), p); assert.match(steps[0], /Espace Comptes[\s\S]*profil Facebook/); assert.match(steps[1], /JSON[\s\S]*Pas HTML[\s\S]*Depuis toujours/); assert.match(steps[2], /Un seul ZIP pour les deux/); });
  await page.click('[data-guide-skip]');
  const card = await importFiles(page, [save(F.metaUnified())]), d1 = await raw(page), all = JSON.stringify(d1);
  await page.screenshot({ path: join(SHOTS, '141-import-meta.png') });
  check('ZIP unifié : les deux plateformes importées, dossiers lus annoncés, réactions en double écartées, médias et fichiers sensibles laissés fermés', () => {
    assert.match(card, /Réactions : 50 réactions ajoutées/); assert.match(card, /fichiers numérotés lus, copie générique laissée de côté/); assert.match(card, /289 messages ajoutés, dans 10 discussions/); assert.match(card, /Boîte de réception\s: 6[\s\S]*Avant le chiffrement de bout en bout\s: 1[\s\S]*Archivées\s: 1[\s\S]*Filtrées\s: 1[\s\S]*Demandes de messages\s: 1/);
    assert.match(card, /Jamais ouverts : sécurité et connexions, paiements, lieux, contacts \(\d+ fichiers laissés fermés\)/); assert.match(card, /médias ignorés sans être ouverts/); assert.ok(!/Illisible/.test(card), card); assert.ok(!d1.act.length && !d1.msg.length && !d1.accounts.length); // rien côté Instagram
    for (const [k, v] of Object.entries(F.SECRETS)) assert.ok(!all.includes(v), k); assert.ok(!/Ã[\u0080-\u00bf]/.test(all));
  });
  const scr = {}, bad = [];
  for (const p of ['facebook', 'messenger']) {
    await plat(page, p);
    for (const v of VIEWS) {
      await go(page, v); const T = await page.locator('#main [data-fbtab], #main [data-mstab][role="tab"]').count(); scr[p + ' ' + v] = await page.innerText('#main');
      for (let t = 0; t < Math.max(1, v === 'accueil' ? 1 : T); t++) {
        if (T && v !== 'accueil') { await page.locator('#main [role="tab"]').nth(t).click(); await page.waitForTimeout(120); scr[`${p} ${v} ${t}`] = await page.innerText('#main'); }
        const r = await page.evaluate(() => { const m = document.querySelector('#main'); return { over: m.scrollWidth - m.clientWidth, cut: [...m.querySelectorAll('.big, .kv b, .tile .v, .btn')].filter(e => e.getBoundingClientRect().right > innerWidth + 1).map(e => e.textContent), txt: m.innerText }; });
        if (r.over > 0 || r.cut.length || /undefined|NaN|\[object|Infinity|null/.test(r.txt)) bad.push([p, v, t, r.over, r.cut, (r.txt.match(/.{20}(?:undefined|NaN|\[object|Infinity|null).{20}/) || [''])[0]]);
      }
      await page.screenshot({ path: join(SHOTS, `142-${p}-${v}.png`) });
    }
  }
  check(`Facebook et Messenger : ${Object.keys(scr).length} écrans et onglets affichés à 390 px, sans débordement ni texte cassé, avec les bons chiffres`, () => {
    assert.deepEqual(bad, []); assert.match(scr['facebook accueil'], /réactions données/); assert.match(scr['facebook accueil'], new RegExp(LEA)); assert.match(scr['facebook relations'], /J'aime[\s\S]*crêperie ouverte[\s\S]*Marketplace/); assert.match(scr['facebook activite'], /Hélène d'Orgeval/); assert.match(scr['facebook anecdotes'], /Boutique Été[\s\S]*Activité hors Facebook[\s\S]*Page vue/);
    assert.match(scr['messenger accueil'], /messages échangés[\s\S]*chiffrement de bout en bout/); assert.match(scr['messenger relations'], new RegExp(LEA)); assert.match(scr['messenger activite'], /Les plus longs silences[\s\S]*Délais de réponse/); assert.match(scr['messenger anecdotes'], /Vocaux[\s\S]*Appels[\s\S]*Réactions/);
  });

  /* Fiches, chronologie, passage d'une plateforme à l'autre, discussion, recherche */
  await plat(page, 'facebook'); await page.click(`[data-fbp="n:${LEA}"]`); await page.waitForTimeout(450); const f1 = await page.innerText('.sheet.on .body');
  await page.click('.sheet.on [data-fbms]'); await page.waitForTimeout(500); const f2 = await page.locator('.sheet.on .body').last().innerText(); await page.screenshot({ path: join(SHOTS, '143-fiche-messenger.png') });
  await page.locator('.sheet.on [data-msconv]').last().click(); await page.waitForTimeout(700); const conv = await page.locator('.sheet.on .body').last().innerText(); await page.screenshot({ path: join(SHOTS, '144-discussion.png') }); await closeSheets(page);
  check('fiche Facebook, fiche Messenger de la même personne en une touche, puis la discussion : accents justes, positions et montants absents', () => {
    assert.match(f1, /Ami depuis le[\s\S]*réactions[\s\S]*Dans Messenger[\s\S]*Chronologie/); assert.match(f2, /Boîte de réception[\s\S]*Avant le chiffrement[\s\S]*Votre rythme[\s\S]*Appels[\s\S]*Chronologie/); assert.match(conv, /Bonne nuit/); assert.match(conv, /J'ai adoré cette soirée/); assert.match(conv, /Rendez-vous ici \[position\] à 20 h/); assert.match(conv, /appel, 13 min|appel/); assert.match(conv, /paiement \(jamais lu\)/); assert.ok(!/123,45|44\.2/.test(conv));
  });
  const find = async (sel, q) => { await page.click('#btn-search'); await page.waitForSelector(sel); await page.waitForTimeout(350); await page.fill(sel, q); await page.waitForTimeout(600); return page.locator('.sheet.on .body').last().innerText(); };
  const r1 = await find('#fbsq', 'felicitations'); await closeSheets(page); await plat(page, 'messenger'); const r2 = await find('#mssq', 'demenagement');
  await page.locator('.sheet.on [data-msconv][data-msfocus]').first().click(); await page.waitForTimeout(900); const foc = await page.locator('.sheet.on .focus').last().innerText(); await closeSheets(page); const r3 = await find('#mssq', 'zzzz'); await closeSheets(page);
  check('recherche dans chaque plateforme, sans accents ; un message trouvé s\'ouvre à sa place dans la discussion', () => { assert.match(r1, /Félicitations à vous deux/); assert.match(r2, /déménagement/); assert.match(foc, /déménagement/); assert.ok(!/déménagement|crêperie/.test(r3)); });

  /* Mode discret : aucun nom ni texte personnel lisible */
  await page.click('#btn-discreet'); await page.waitForTimeout(300); const leaks = [], W = [...Object.values(F.NAMES), F.ME, 'Hélène', 'crêperie', 'Félicitations', 'Vélo', 'Road trip', 'Ami Silencieux', 'Bonne nuit', 'Vide-greniers', 'adoré'];
  const look = async where => { for (const x of await page.evaluate(words => { const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT), out = []; while (w.nextNode()) { const e = w.currentNode.parentElement, t = w.currentNode.nodeValue; if (!e.getClientRects().length || /SCRIPT|STYLE/.test(e.tagName) || !words.some(q => t.includes(q))) continue; let p = e, hid = false; while (p) { if (getComputedStyle(p).filter.includes('blur')) { hid = true; break; } p = p.parentElement; } if (!hid) out.push(t.trim().slice(0, 60)); } return out; }, W)) leaks.push(where + ' : ' + x); };
  for (const p of ['facebook', 'messenger']) { await plat(page, p); for (const v of VIEWS) { await go(page, v); await look(p + ' ' + v); } }
  await go(page, 'relations'); await page.locator('#main [data-msp]').first().click(); await page.waitForTimeout(450); await look('fiche'); await page.locator('.sheet.on [data-msconv]').first().click(); await page.waitForTimeout(700); await look('discussion'); await page.screenshot({ path: join(SHOTS, '145-mode-discret.png') }); await closeSheets(page);
  await plat(page, 'facebook'); await page.locator('#main [data-fbp]').first().click(); await page.waitForTimeout(450); await look('fiche Facebook'); await closeSheets(page); await page.click('#btn-discreet');
  check('mode discret : noms, messages, commentaires, recherches et groupes floutés sur tous les écrans des deux plateformes', () => assert.deepEqual(leaks, []));

  /* Réimport, archive d'un autre compte, export HTML */
  const again = await importFiles(page, [save(F.metaUnified())]), d2 = await raw(page), oth = await importFiles(page, [save(F.otherAccount())]), d3 = await raw(page);
  check('réimport : rien d\'ajouté ; archive d\'un autre compte refusée pour les deux plateformes : base identique', () => { assert.match(again, /0 réaction ajoutée, 50 déjà connues/); assert.match(again, /0 message ajouté, 289 déjà connus/); assert.equal(meta(d2), meta(d1)); assert.equal((oth.match(/autre compte/g) || []).length, 2, oth); assert.equal(JSON.stringify(d3), JSON.stringify(d2)); });
  await settings(page); await page.setInputFiles('#file', [save(F.metaHtml())]); await page.waitForSelector('.sheet.fmt-alert'); await page.waitForTimeout(400); const al = await page.innerText('.sheet.fmt-alert'), href = await page.getAttribute('.sheet.fmt-alert a.btn', 'href'); await page.screenshot({ path: join(SHOTS, '147-alerte-html.png') }); await page.click('[data-fmt-stop]'); await idle(page); await page.waitForTimeout(400); const d4 = await raw(page);
  check('export HTML de Facebook : alerte claire, marche à suivre pour le JSON, rien d\'écrit', () => { assert.match(al, /au format HTML\. Il faut du JSON/); assert.match(al, /Rien n'a été importé/); assert.match(al, /profil Facebook[\s\S]*JSON[\s\S]*Depuis toujours/); assert.match(href, /^https:\/\/accountscenter\.facebook\.com\//); assert.equal(JSON.stringify(d4), JSON.stringify(d3)); });
  const later = await importFiles(page, [save(F.metaLater())]); await plat(page, 'facebook'); await go(page, 'activite'); await page.locator('#main [data-fbtab="evolution"]').click(); await page.waitForTimeout(150); await page.evaluate(() => document.querySelectorAll('#main details').forEach(d => { d.open = true; })); const evo = await page.innerText('#main');
  check('export plus récent : seules les nouveautés, et l\'évolution des amis (arrivée, départ, changement de nom)', () => { assert.match(later, /4 réactions ajoutées/); assert.match(later, /1 message ajouté/); assert.match(evo, new RegExp(`Arrivés[\\s\\S]*Nouvelle Amie[\\s\\S]*Partis[\\s\\S]*${ZOE}[\\s\\S]*${THEO} → Théo Brun-Lefèvre`)); });

  /* Sauvegarde, effacement d'une seule plateforme, restauration */
  const full = await raw(page); await settings(page);
  const [dl] = await Promise.all([page.waitForEvent('download'), (async () => { await page.click('[data-act="backup"]'); await page.waitForSelector('.modal'); await page.click('.modal .btn.pri'); })()]), bk = join(work, 'meta.miroir'); await dl.saveAs(bk);
  const wipe = async (sel) => { await settings(page); await page.evaluate(() => document.querySelectorAll('#main details').forEach(d => { d.open = true; })); await page.click(sel); await page.waitForSelector('.modal'); await page.waitForTimeout(150); await page.click('.modal [data-i="0"]'); await page.waitForTimeout(300); await idle(page); await page.waitForTimeout(500); return raw(page); };
  const w1 = await wipe('[data-fbwipe]'), w2 = await wipe('[data-mswipe]');
  check('effacer Facebook laisse Messenger intact ; effacer Messenger vide ses magasins', () => { assert.deepEqual([w1.fba.length, w1.fbn.length, w1.fbacc.length, w1.kv.filter(r => /^fb/.test(r.k)).length], [0, 0, 0, 0]); assert.equal(JSON.stringify([w1.msm, w1.msc]), JSON.stringify([full.msm, full.msc])); for (const s of NEW) assert.equal(w2[s].length, 0, s); assert.equal(w2.kv.filter(r => META_KV.test(r.k)).length, 0); });
  await settings(page); await page.setInputFiles('#restore-file', bk); await page.waitForSelector('.modal'); await page.click('.modal [data-i="0"]'); await toast(page, /Restauration terminée/); await idle(page); const back = await raw(page);
  check('sauvegarde puis restauration : Facebook et Messenger reviennent à l\'identique, statistiques recalculées', () => { assert.equal(JSON.stringify(back.msm), JSON.stringify(full.msm)); assert.equal(meta(back), meta(full)); assert.equal(others(back), others(full)); });
  await page.reload(); await page.waitForSelector('#main .hero'); await page.waitForTimeout(500); const h = await page.innerText('#main');
  check('appli relancée sans réseau après la restauration : tout s\'affiche', () => assert.match(h, /réactions données|messages échangés/));
  await ctx.close();
}

/* ---------- 3. ZIP séparés et parties : le même résultat que le ZIP unique ---------- */
{
  const one = async (...lots) => { const { ctx, page } = await open(), cards = []; for (const l of lots) cards.push(await importFiles(page, l.map(save))); const d = await raw(page), p = await page.evaluate(() => document.querySelector('#btn-plat').textContent); await ctx.close(); return { d, cards, p }; };
  const u = await one([F.metaUnified()]), s = await one([F.facebookOnly()], [F.messengerOnly()]), P = F.metaParts(), t = await one(P), g = await one([F.genericOnly()], [F.metaUnified()]), core = x => JSON.stringify([x.d.fba, x.d.msm, x.d.msc.map(c => ({ ...c, b: [...c.b].sort() }))]);
  check('ZIP Facebook seul puis Messenger seul, et export en trois parties : même contenu que l\'archive unifiée', () => { assert.equal(core(s), core(u)); assert.equal(core(t), core(u)); assert.match(s.cards[0], /Facebook/); assert.ok(!/Messenger · export/.test(s.cards[0]) && !/Facebook · export/.test(s.cards[1])); });
  check('réactions : fichier générique lu en secours, puis remplacé par les fichiers numérotés (70 au total, jamais 80)', () => { assert.match(g.cards[0], /fichier générique lu en secours/); assert.match(g.cards[1], /remplacées? par les fichiers numérotés|fichiers numérotés lus/); const R = g.d.fba.filter(r => r.k === 'R'); assert.deepEqual([R.length, R.filter(r => r.g).length], [70, 20]); });
  const { ctx, page } = await open(); await settings(page); await page.setInputFiles('#file', [P[0], P[2]].map(save)); await page.waitForSelector('.modal'); const q = await page.innerText('.modal'); await page.click('.modal [data-i="0"]'); await toast(page, /Import annulé/); const d0 = await raw(page);
  check('parties 1 et 3 sans la 2 : signalé avant d\'écrire', () => { assert.match(q, /Il manque la partie 2/); for (const k of NEW) assert.equal(d0[k].length, 0); });
  const old = await importFiles(page, [save(F.metaOld())]); await ctx.close();
  const e = await one([F.e2eeZip()]);
  check('ancienne arborescence et archive des discussions chiffrées : importées', () => { assert.match(old, /4 réactions ajoutées/); assert.match(old, /5 messages ajoutés/); assert.match(e.cards[0], /Discussions chiffrées\s: 2/); });
}

/* ---------- 4. Les sauvegardes figées de chaque version : même base qu'avec la 5.2.3 ---------- */
if (V523 && existsSync(join(V523, 'engine.js'))) {
  const files = readdirSync(join(HERE, 'sauvegardes')).filter(x => /\.miroir$/.test(x) && !/-5\.[3-9]\./.test(x)).sort(), diff = [];
  const by = async (root, f) => {
    ROOT = root; const ctx = await chromium.launchPersistentContext(mkdtempSync(join(work, 's-')), { locale: 'fr-FR', serviceWorkers: 'block' }), page = ctx.pages()[0]; await page.goto(URL0); await page.waitForTimeout(200);
    const err = await page.evaluate(b => new Promise(res => { const w = new Worker(URL.createObjectURL(new Blob(['(' + engineMain + ')([' + self.MIROIR_MODULES.join(',') + '])'], { type: 'text/javascript' }))); w.onmessage = e => { if (e.data.type === 'ask') w.postMessage({ type: 'answer', id: e.data.id, value: true }); if (e.data.type === 'done' || e.data.type === 'error') { w.terminate(); res(e.data.type === 'error' ? e.data.message : ''); } }; w.postMessage({ type: 'restore', file: new File([Uint8Array.from(atob(b), c => c.charCodeAt(0))], 'a.miroir'), password: '' }); }), readFileSync(join(HERE, 'sauvegardes', f)).toString('base64'));
    const d = await raw(page); await ctx.close(); return { err, d };
  };
  for (const f of files) { const a = await by(resolve(V523), f), b = await by(CUR, f); if (a.err || b.err || others(a.d) !== others(b.d) || [...NEW, ...NF].some(s => b.d[s].length)) diff.push([f, a.err, b.err]); }
  ROOT = CUR;
  check(`${files.length} sauvegardes figées (${files[0].match(/\d+\.\d+\.\d+/)[0]} à ${files[files.length - 1].match(/\d+\.\d+\.\d+/)[0]}) : chacune donne la même base, à l'octet près, qu'avec la 5.2.3`, () => { assert.deepEqual(diff, []); assert.ok(files.length >= 15); });
}
server.close();
check('5.3.0 : aucune requête hors du site, aucune erreur JavaScript', () => { assert.deepEqual(outside, []); assert.deepEqual(errors.filter(e => !/favicon|Failed to load resource|ERR_INTERNET_DISCONNECTED/.test(e)), []); });
