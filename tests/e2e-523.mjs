// Test de bout en bout de la 5.2.3 dans Chromium : fichiers piégés, sauvegardes, parties manquantes, rapport anonyme, clins d'œil.
// Lancement : node tests/e2e-523.mjs [dossier de la 5.2.2] [dossier des captures]   (lancé aussi à la fin de tests/e2e.mjs)
// Avec le dossier de la 5.2.2, chaque attaque est d'abord rejouée sur l'ancienne version : elle doit y réussir, sinon le test ne prouve rien.
import http from 'node:http';
import { readFileSync, writeFileSync, mkdtempSync, mkdirSync, existsSync, readdirSync } from 'node:fs';
import { join, extname, resolve, basename } from 'node:path';
import { tmpdir } from 'node:os';
import { gunzipSync } from 'node:zlib';
import assert from 'node:assert/strict';
import { exportA, exportB } from './fixtures.mjs';
import { ytTakeout } from './fixtures-yt.mjs';
import { snapExports } from './fixtures-snap.mjs';
import { tiktokExport1 } from './fixtures-tt.mjs';
import { metaXss } from './fixtures-meta.mjs';
import { nfXss } from './fixtures-nf.mjs';
import { waXss } from './fixtures-wa.mjs';
import { makeZip } from './zip.mjs';
import { XSS, igXss, ytXss, snXss, ttXss, isPwned, protoZip, bombs, traversal, backupFile, backupBomb, evilBackup, SECRETS, secretFiles } from './fixtures-523.mjs';

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || '/opt/npm-tools/node_modules/playwright/index.mjs');
const CUR = resolve(new URL('..', import.meta.url).pathname), HERE = resolve(new URL('.', import.meta.url).pathname), CURV = readFileSync(join(CUR, 'app.js'), 'utf8').match(/APP_VERSION = '([^']+)'/)[1];
const V522 = process.env.MIROIR_522 || (/e2e-523/.test(process.argv[1] || '') ? process.argv[2] : '') || '';
const SHOTS = (/e2e-523/.test(process.argv[1] || '') ? process.argv[3] : process.argv[14]) || join(tmpdir(), 'miroir-shots');
mkdirSync(SHOTS, { recursive: true });
let ROOT = CUR, CF = false;
// Les règles de _headers, appliquées comme Cloudflare Pages : dans l'ordre, « ! Nom » retire, deux règles pour un même nom s'ajoutent
const cfRules = readFileSync(join(CUR, '_headers'), 'utf8').split('\n').reduce((L, l) => { if (/^\//.test(l)) L.push([l.trim(), []]); else if (/^\s+\S/.test(l) && !/^\s*#/.test(l)) L[L.length - 1][1].push(l.trim()); return L; }, []);
const cfHeaders = p => { const h = {}; for (const [g, L] of cfRules) if (g.endsWith('*') ? p.startsWith(g.slice(0, -1)) : p === g) for (const l of L) { if (l[0] === '!') { delete h[l.slice(1).trim().toLowerCase()]; continue; } const i = l.indexOf(':'), k = l.slice(0, i).trim().toLowerCase(), v = l.slice(i + 1).trim(); h[k] = h[k] ? h[k] + ', ' + v : v; } return h; };
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const server = http.createServer((req, res) => { let p = decodeURIComponent(new URL(req.url, 'http://x').pathname); const cf = CF ? cfHeaders(p) : {}; if (p.endsWith('/')) p += 'index.html'; const f = join(ROOT, p); if (!f.startsWith(ROOT) || !existsSync(f)) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'Content-Type': TYPES[extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store', ...cf }); res.end(readFileSync(f)); });
await new Promise(r => server.listen(0, '127.0.0.1', r));
const URL0 = `http://127.0.0.1:${server.address().port}/`;
const work = mkdtempSync(join(tmpdir(), 'miroir-523-'));
const save = f => { const d = mkdtempSync(join(work, 'f-')), p = join(d, f.name); writeFileSync(p, f.buf); return p; };
const check = (name, fn) => { fn(); console.log('ok', name); };
const errors = [], outside = [];
const part = k => !process.env.MIROIR_PARTIES || process.env.MIROIR_PARTIES.includes(k); // MIROIR_PARTIES=12 : seulement ces parties
async function open(o = {}) {
  const ctx = await chromium.launchPersistentContext(mkdtempSync(join(work, 'p-')), { locale: 'fr-FR', serviceWorkers: o.old ? 'block' : 'allow', acceptDownloads: true, viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, colorScheme: 'dark' });
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: URL0.slice(0, -1) });
  await ctx.addInitScript(() => { try { localStorage.setItem('miroir-sas', 'test'); } catch (_) { /* ignoré */ } });
  const page = ctx.pages()[0] || await ctx.newPage(), logs = [];
  page.on('pageerror', e => { if (!o.old) errors.push(String(e.stack || e)); });
  page.on('console', m => { logs.push(m.text()); if (m.type() === 'error' && !o.old) errors.push(m.text()); });
  page.on('request', q => { if (!q.url().startsWith(URL0) && !/^(blob|data):/.test(q.url())) outside.push(q.url()); });
  await page.goto(URL0);
  await page.waitForSelector('#guide'); await page.click('[data-guide-skip]');
  if (!o.old) await page.waitForFunction(() => navigator.serviceWorker.controller); // coquille en cache : l'appli peut se relancer sans réseau
  if (!o.old) await ctx.setOffline(true); // mode avion : tout ce qui suit se passe sans réseau
  return { ctx, page, logs };
}
const toast = (page, re, ms = 90000) => page.waitForFunction(r => new RegExp(r).test((document.querySelector('#toast') || {}).textContent || ''), re.source, { timeout: ms });
const clearToast = page => page.evaluate(() => { document.querySelector('#toast').innerHTML = ''; });
const idle = page => page.waitForFunction(() => document.querySelector('#iprog').classList.contains('hidden'));
// Ferme les feuilles ouvertes, celle du dessus d'abord
const closeSheets = async (page, ms = 380) => { for (let i = 0; i < 10; i++) { const more = await page.evaluate(() => { const L = document.querySelectorAll('.sheet.on [data-close]'); if (L.length) L[L.length - 1].click(); return L.length; }); if (!more) break; await page.waitForTimeout(ms); } };
async function settings(page) { await closeSheets(page); await page.click('#btn-settings'); await clearToast(page); }
async function importFiles(page, files, plan = true) {
  await settings(page); await page.setInputFiles('#file', files);
  // Refusé dès l'analyse : pas de plan, une bulle, et le motif s'affiche dans la carte sous le nom du fichier
  if (!plan) { await page.waitForFunction(n => document.querySelector('#import-card').innerText.includes(n), basename(files[files.length - 1]) + ' : ', { timeout: 60000 }); await idle(page); await toast(page, /Rien n'a été importé : voir le détail/, 5000); return page.innerText('#import-card'); }
  const end = /Import (terminé|interrompu|annulé)|Rien n'a été importé/;
  await page.waitForSelector('[data-go]', { timeout: 60000 }); await page.click('[data-go]');
  // Questions posées avant d'écrire, l'une après l'autre : profils de Netflix (tout coché), « Qui es-tu ? » de WhatsApp (le nom deviné, sinon le premier)
  const next = () => page.waitForFunction(r => document.querySelector('.sheet.on [data-go]') || new RegExp(r).test(document.querySelector('#toast').textContent), end.source, { timeout: 90000 });
  await page.waitForTimeout(400); await next();
  for (let k = 0; k < 2 && await page.$('.sheet.on [data-go]'); k++) {
    await page.waitForTimeout(350); if (await page.$('.sheet.on [data-all]')) await page.click('.sheet.on [data-all]');
    for (const c of await page.$$('.sheet.on .who-card')) if (!(await c.$('input[type="radio"]:checked'))) await (await c.$('input[type="radio"]')).click();
    await page.click('.sheet.on [data-go]'); await page.waitForTimeout(400); await next();
  }
  await toast(page, end); await idle(page);
  return page.innerText('#import-card');
}
async function restore(page, file, yes = true) {
  await settings(page); await page.setInputFiles('#restore-file', file);
  await page.waitForSelector('.modal'); const first = await page.innerText('.modal');
  if (/Restauration refusée/.test(first)) { await page.click('.modal .btn'); return first; }
  await page.click(yes ? '.modal [data-i="0"]' : '.modal [data-i="1"]');
  await page.waitForFunction(() => /Restauration terminée|Mot de passe/.test(document.querySelector('#toast').textContent) || /Restauration refusée/.test((document.querySelector('.modal') || {}).textContent || ''), null, { timeout: 120000 });
  const m = await page.$('.modal'), t = m ? await m.innerText() : await page.textContent('#toast');
  if (m) await page.click('.modal .btn');
  await idle(page);
  return t;
}
// Toute la base, à l'identique (sans les horodatages de calcul) : sert à prouver que rien n'a bougé
const raw = page => page.evaluate(async () => {
  const db = await new Promise((res, rej) => { const r = indexedDB.open('miroir'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }), o = {};
  // Magasins de Facebook et Messenger (5.3) , de Netflix (5.5) et de WhatsApp (5.7) : absents des versions d'avant, ignorés tant qu'ils sont vides
  for (const s of [...db.objectStoreNames]) if (!/^(?:fba|fbn|fbacc|msm|msc|msacc|nfw|nfs|nfr|nfl|nfacc|wam|wac|waacc)$/.test(s) || await new Promise(res => { const q = db.transaction(s).objectStore(s).count(); q.onsuccess = () => res(q.result); })) o[s] = (await new Promise(res => { const q = db.transaction(s).objectStore(s).getAll(); q.onsuccess = () => res(q.result); })).filter(r => !(s === 'kv' && /^(ui|lastBackup|guideSeen)$/.test(r.k)));
  db.close();
  return JSON.stringify(o, (k, v) => (k === 'at' ? 0 : v && v.buffer ? [...v] : v));
});
// Parcours : chaque plateforme, chaque onglet, et un clic sur chaque genre de bouton (feuilles comprises) ; rien ne doit s'exécuter
const SKIP = /"(?:pick|wipe|delacc|clearact|backup|restore|pin-on|pin-change|pin-off|lock-now|upd-check|share-app|share-copy|dir-pick|dir-del|install|persist|structure|bilan-img|anec-share|guide|sas|recalc)"|data-ywipe|data-scwipe|data-ttwipe|data-fbwipe|data-mswipe|data-nfwipe|data-nfdrop|data-wawipe|data-wadrop|data-delimp|data-yrecalc|data-screcalc|data-ttrecalc|data-fbrecalc|data-msrecalc|data-nfrecalc|data-warecalc|data-close|data-scalias|data-scunalias|data-how|data-setgo/;
async function crawl(page, max = 60) {
  const bad = [], visited = []; let clicks = 0;
  const look = async where => { const p = await page.evaluate(`(${isPwned})()`); if (p.el || p.run) bad.push([where, p]); };
  const closeAll = async () => { await closeSheets(page, 60); await page.evaluate(() => { const m = document.querySelector('.modal .btn:last-child'); if (m) m.click(); }); };
  await page.click('#nav [data-v="accueil"]'); await page.waitForTimeout(150);
  const plats = await page.evaluate(() => { const b = document.querySelector('#btn-plat'); return !b.classList.contains('hidden'); });
  const list = plats ? ['instagram', 'youtube', 'snapchat', 'tiktok', 'facebook', 'messenger', 'netflix', 'whatsapp'] : [null];
  for (const pf of list) {
    if (pf) { await page.click('#nav [data-v="accueil"]'); await page.click('#btn-plat'); const b = await page.waitForSelector(`.sheet.on [data-plat="${pf}"]`); if (!b || !/Ouvrir|Affichée/.test(await b.innerText())) { await closeAll(); continue; } await b.click(); await page.waitForTimeout(450); visited.push(pf); }
    for (const v of ['accueil', 'relations', 'activite', 'anecdotes', 'reglages']) {
      const goto = async () => { if (v === 'reglages') await page.click('#btn-settings'); else await page.click(`#nav [data-v="${v}"]`); await page.waitForTimeout(120); };
      await goto(); await look(`${pf} ${v}`);
      const seen = new Set();
      for (let i = 0; i < max; i++) {
        const key = await page.evaluate(([skip, seenL]) => {
          const S = new Set(seenL), re = new RegExp(skip);
          for (const d of document.querySelectorAll('#main details:not([open])')) d.open = true;
          // Les onglets d'un écran en dernier : tout ce qu'un onglet montre est essayé avant de passer au suivant
          const all = [...document.querySelectorAll('#main button:not([disabled]), #main .vrow')], tab = b => /tab2?=|data-rcat|data-otd|data-back/.test(b.outerHTML.slice(0, 200)) ? 1 : 0;
          for (const b of all.sort((x, y) => tab(x) - tab(y))) {
            const a = [...b.attributes].filter(x => /^data-|^class/.test(x.name)).map(x => x.name + '="' + (/^data-(act|atab|akind|aw|ae|rcat|rtag|clock|goto|cat|smode|sctab|scsort|ytab2|ttmtab|ttntab|ttsec|ttgo|fbtab|fbgo|mstab|msgo|msslot|nftab2|nfsort|nfnote|nfwait|nfjump|watab|wagrp|wasort|wafsrc|waslot|wajump|otd|day)$/.test(x.name) ? x.value : '') + '"').join(' ');
            if (S.has(a) || re.test(b.outerHTML.slice(0, 400))) continue;
            if (b.getBoundingClientRect().width === 0) continue;
            b.scrollIntoView({ block: 'center' }); b.click();
            return a;
          }
          return null;
        }, [SKIP.source, [...seen]]);
        if (key == null) break;
        seen.add(key); clicks++;
        await page.waitForTimeout(110);
        for (const d of await page.$$('.sheet.on details:not([open]) > summary')) await d.click({ force: true, timeout: 500 }).catch(() => {});
        await look(`${pf} ${v} › ${key}`);
        // Un niveau de plus : la première ligne cliquable de la feuille ouverte
        const deeper = await page.$('.sheet.on .body button[data-u], .sheet.on .body button[data-ctx], .sheet.on .body [data-oc], .sheet.on .body [data-scconv], .sheet.on .body [data-ttconv], .sheet.on .body [data-yitem], .sheet.on .body [data-act="openconv"], .sheet.on .body [data-skel], .sheet.on .body [data-msconv], .sheet.on .body [data-msp], .sheet.on .body [data-fbp], .sheet.on .body [data-nfent], .sheet.on .body [data-nfday]');
        if (deeper) { await deeper.click({ force: true, timeout: 800 }).catch(() => {}); await page.waitForTimeout(110); await look(`${pf} ${v} › ${key} › suite`); }
        await closeAll();
        if ((await page.evaluate(() => (document.querySelector('#nav .on') || {}).dataset?.v || 'reglages')) !== v) await goto();
      }
    }
  }
  return { bad, clicks, visited };
}
const evilP = save({ name: 'piege.miroir', buf: evilBackup() }), xssFiles = [igXss(), ytXss(), snXss(), ttXss(), metaXss(XSS), nfXss(XSS), ...waXss(XSS)].map(save);

/* ---------- 0. L'ancienne version tombe dans le panneau (sinon le test ne prouverait rien) ---------- */
if (part('0') && V522 && existsSync(join(V522, 'engine.js'))) {
  ROOT = resolve(V522);
  const { ctx, page } = await open({ old: true });
  await page.click('#btn-settings'); await page.setInputFiles('#restore-file', evilP); await page.waitForSelector('.modal'); await page.click('.modal [data-i="0"]');
  await page.waitForFunction(() => /terminée|impossible|abîm/i.test(document.querySelector('#toast').textContent) || document.querySelector('.pin'), null, { timeout: 30000 }).catch(() => {});
  await page.waitForTimeout(800); await page.reload(); await page.waitForTimeout(1200);
  const lock = !!(await page.$('.pin')), blank = /Chargement/.test(await page.textContent('#main'));
  if (lock) { await page.evaluate(async () => { const db = await new Promise(r => { const q = indexedDB.open('miroir'); q.onsuccess = () => r(q.result); }); await new Promise(r => { const t = db.transaction('kv', 'readwrite'); t.objectStore('kv').delete('lock'); t.oncomplete = r; }); db.close(); }); await page.reload(); await page.waitForTimeout(1200); }
  const n0 = (await page.evaluate(`(${isPwned})()`)).el, r0 = await crawl(page, 12).catch(() => ({ bad: [] }));
  check(`5.2.2, pour comparaison : la même sauvegarde piégée enferme dehors (code glissé dans le fichier) et fait entrer du HTML dans la page (${r0.bad.length} écrans touchés)`, () => { assert.ok(lock, 'code'); assert.ok(n0 + r0.bad.length > 0 || blank, 'injection'); });
  await ctx.close();
  ROOT = CUR;
}

/* ---------- 0 bis. Base remplie par la 5.2.2, ouverte avec la 5.2.3 : sans réimport ni recalcul ---------- */
if (part('b') && V522 && existsSync(join(V522, 'engine.js'))) {
  ROOT = resolve(V522);
  const o = { old: true }, { ctx, page } = await open(o);
  await page.click('#btn-settings'); await page.setInputFiles('#file', [exportA(), exportB(), ...ytTakeout().parts, snapExports().exp1, tiktokExport1()].map(save));
  await page.waitForSelector('[data-go]', { timeout: 60000 }); await page.click('[data-go]'); await toast(page, /Import terminé/); await idle(page); await page.waitForTimeout(400);
  const v0 = await page.evaluate(() => document.body.innerText.match(/5\.2\.\d/)?.[0]), d0 = await raw(page);
  ROOT = CUR; o.old = false; await page.goto(URL0); await page.waitForSelector('#switch button, #main .hero'); await page.waitForTimeout(900);
  const t0 = (await page.textContent('#toast')) || '', busy = await page.$eval('#iprog', e => !e.classList.contains('hidden')), homes = {}, d1 = await raw(page);
  for (const p of ['instagram', 'youtube', 'snapchat', 'tiktok']) { await page.click('#nav [data-v="accueil"]'); await page.click('#btn-plat'); await page.click(`.sheet.on [data-plat="${p}"]`); await page.waitForTimeout(450); homes[p] = (await page.innerText('#main')).length; }
  await page.click('#btn-settings'); const v1 = await page.textContent('[data-egg="version"]');
  check('base de la 5.2.2 (quatre plateformes) ouverte avec la version actuelle : identique à l\'octet près, aucun recalcul, quatre accueils affichés', () => {
    assert.equal(v0 || '5.2.2', '5.2.2'); assert.ok(v1.includes(CURV), v1); assert.equal(d1, d0); assert.ok(!busy && !/Calcul|jour/.test(t0), t0); for (const [p, k] of Object.entries(homes)) assert.ok(k > 200, p + ' ' + k);
  });
  await ctx.close();
}

/* ---------- 1. Archives piégées des huit plateformes : tout s'affiche en texte ---------- */
if (part('1')) {
  const { ctx, page, logs } = await open();
  const card = await importFiles(page, xssFiles);
  const pol = await page.evaluate(() => [({}).n, ({}).size, ({}).like, ({}).last, ({}).pollue]);
  const { bad, clicks, visited } = await crawl(page);
  await page.screenshot({ path: join(SHOTS, '130-attaques-en-texte.png') });
  check(`XSS : les huit archives piégées importées (huit plateformes), ${clicks} boutons et leurs feuilles parcourus, aucun élément créé ni script lancé`, () => { assert.deepEqual(bad, []); assert.deepEqual(visited, ['instagram', 'youtube', 'snapchat', 'tiktok', 'facebook', 'messenger', 'netflix', 'whatsapp']); assert.ok(clicks > 160, String(clicks)); assert.ok(!/illisible|interrompu/.test(card), card); });
  check('pollution : dossiers « __proto__ » et « constructor », pseudos « __proto__ » et « constructor » importés sans toucher aux objets de la page', () => assert.deepEqual(pol, [null, null, null, null, null].map(() => undefined)));
  // Pseudo « constructor » : une fiche comme les autres ; lien « javascript: » et faux site jamais proposés
  await page.click('#nav [data-v="accueil"]'); await page.click('#btn-plat'); await page.click('.sheet.on [data-plat="instagram"]'); await page.waitForTimeout(450);
  await page.click('#btn-search'); await page.waitForTimeout(300); await page.keyboard.type('abonne_1'); await page.waitForTimeout(100); await page.click('#sres [data-u="abonne_1"]'); await page.waitForSelector('#tl');
  const links = await page.$$eval('.sheet.on a[href]', L => L.map(a => [a.getAttribute('href'), a.rel, a.target]));
  check('liens d\'une archive : seul le vrai lien Instagram est cliquable (ni « javascript: », ni site déguisé), sans accès à la page d\'origine', () => {
    assert.ok(links.some(l => l[0] === 'https://www.instagram.com/p/ABCD1236/')); assert.ok(links.every(l => /^https:\/\/www\.instagram\.com\//.test(l[0]) && l[1] === 'noopener noreferrer' && l[2] === '_blank'), JSON.stringify(links));
  });
  await settings(page); await page.click('#nav [data-v="activite"]'); await page.click('[data-atab="msg"]'); await page.waitForSelector('#mq'); // le parcours a pu laisser un autre onglet
  const bars = await page.$$eval('#bars-m svg path', L => L.length);
  check('dates impossibles dans une archive : écrans affichés, graphique borné aux vraies années', () => assert.ok(bars >= 1 && bars < 20, String(bars)));

  /* Clins d'œil : console, recherche, sept touches */
  check('console : message pour les curieux, avec la mise en garde contre le copier-coller, et rien d\'autre', () => { const t = logs.join('\n'); assert.match(t, /Miroir 5\.\d+\.\d+/); assert.match(t, /onglet Réseau[\s\S]*Il restera vide/); assert.match(t, /github\.com\/keko47\/miroir/); assert.match(t, /ne le fais pas/); });
  const egg = async (sel, q) => { await page.fill(sel, ''); await page.waitForTimeout(520); await page.click(sel); await page.keyboard.type(q); await page.waitForTimeout(700); return page.evaluate(() => { const e = document.querySelector('.egg'); return e ? [e.dataset.egg, e.dataset.kind, e.textContent] : null; }); };
  const seen = {};
  for (const [q, id] of [['<script>alert(1)</script>', 'xss'], ["' OR 1=1", 'sql'], ['DROP TABLE users', 'sql'], ['../../', 'chemin'], ['__proto__', 'proto'], ['javascript:alert(1)', 'xss']]) { const r = await egg('#mq', q); seen[q] = r; assert.equal(r && r[0], id, q + ' ' + JSON.stringify(r)); }
  await page.screenshot({ path: join(SHOTS, '131-recherche-piegee.png') });
  const rs = await egg('#mq', 'DROP TABLE'), found = await page.innerText('#mres'), pw = await page.evaluate(`(${isPwned})()`);
  const av = await egg('#mq', 'mode avion'), avR = await page.innerText('#mres'), av2 = await egg('#mq', 'numéro3'), nR = await page.innerText('#mres');
  check('recherche : une réplique selon l\'attaque, saisie sans effet, et les vrais résultats toujours là (« DROP TABLE », « mode avion »)', () => {
    assert.equal(rs[1], 'attaque'); assert.match(found, /\d messages?/); assert.deepEqual(pw, { el: 0, run: 0 }); assert.deepEqual(av.slice(0, 2), ['avion', 'mot']); assert.match(avR, /mode avion activé/); assert.equal(av2, null); assert.match(nR, /numéro3/);
  });
  // Un message ou un mot venu de l'archive ne déclenche jamais rien : conversation ouverte, mot cherché d'un bouton
  await page.evaluate(() => { const b = document.querySelector('[data-word]'); if (b) b.click(); }); await page.waitForTimeout(700);
  const w1 = await page.$('.egg');
  await page.evaluate(() => { const b = [...document.querySelectorAll('#clist [data-oc]')][0]; b.click(); }); await page.waitForTimeout(900);
  const conv = await page.innerText('.sheet.on .body'), w2 = await page.$('.sheet.on .egg');
  check('un message d\'archive qui parle de code (« <script> », « DROP TABLE », « __proto__ ») s\'affiche tel quel, sans aucune réplique', () => { assert.match(conv, /Regarde : <script>alert\(1\)<\/script> et ' OR 1=1, DROP TABLE users/); assert.equal(w1, null); assert.equal(w2, null); });
  await settings(page);
  const ver = '#update-card [data-egg="version"]', fl = () => page.evaluate(() => [document.body.classList.contains('flip'), !!document.querySelector('#flip')]);
  for (let i = 0; i < 6; i++) await page.click(ver); const f6 = await fl(); await page.click(ver); const f7 = await fl(); await page.waitForTimeout(600);
  await page.screenshot({ path: join(SHOTS, '132-reflet-inverse.png') });
  await page.click('[data-flip-off]'); const f8 = await fl();
  await page.click('#nav [data-v="anecdotes"]'); await page.waitForSelector('#anec .mascot'); await page.waitForTimeout(200);
  for (let i = 0; i < 6; i++) await page.click('#anec .mascot'); const s6 = await page.$('.egg-secret'); await page.click('#anec .mascot'); const s7 = await page.textContent('.egg-secret');
  await page.screenshot({ path: join(SHOTS, '133-secret.png') });
  check('sept touches : le numéro de version inverse le reflet (un bouton le remet à l\'endroit), le petit miroir lâche un secret ; six touches ne font rien', () => { assert.deepEqual([f6, f7, f8], [[false, false], [true, true], [false, false]]); assert.equal(s6, null); assert.ok(s7.length > 20); });
  // La règle de sécurité tient même si un script essayait
  const csp = await page.evaluate(async () => { const o = {}; o.fetch = await fetch(location.href).then(() => 'passé', () => 'bloqué'); const s = document.createElement('script'); s.textContent = 'window.__inline = 1'; document.body.append(s); const d = document.createElement('div'); d.innerHTML = '<b onclick="window.__attr = 1">x</b>'; document.body.append(d); d.firstChild.click(); s.remove(); d.remove(); o.inline = window.__inline || 0; o.attr = window.__attr || 0; return o; });
  errors.splice(0, errors.length, ...errors.filter(e => !/Content Security Policy/.test(e)));
  check('CSP : requête sortante, script écrit dans la page et gestionnaire en attribut tous bloqués', () => assert.deepEqual(csp, { fetch: 'bloqué', inline: 0, attr: 0 }));
  await ctx.close();
}

/* ---------- 2. Bombes, pollution, chemins : rien d'écrit ---------- */
if (part('2')) {
  const { ctx, page } = await open(), A = save(exportA());
  await importFiles(page, [A]);
  const b0 = await raw(page), T = {};
  for (const [k, f] of [...Object.entries(bombs()), ['proto', protoZip(false)], ['protoEchappe', { ...protoZip(true), name: 'instagram-test_public-2026-12-02-pe.zip' }]]) { T[k] = await importFiles(page, [save(f)], false); assert.equal(await raw(page), b0, 'base modifiée par ' + k); }
  await page.screenshot({ path: join(SHOTS, '134-bombe-refusee.png') });
  check('bombes ZIP (annoncée, menteuse, superposée) et clés « __proto__ » : refusées, base identique, explication puis remarque sèche', () => {
    for (const k of ['annoncee', 'menteuse', 'superposee']) { assert.match(T[k], /Bombe ZIP[\s\S]*[Rr]ien n'a été écrit/, k); assert.match(T[k], /Recalé à l'entrée/); }
    for (const k of ['proto', 'protoEchappe']) { assert.match(T[k], /Fichier piégé[\s\S]*Rien n'a été écrit[\s\S]*Bien tenté/, k); }
    assert.match(T.proto, /Générer un rapport de structure \(anonyme\)/);
  });
  const tr = await importFiles(page, [save(traversal())]), d = JSON.parse(await raw(page));
  check('chemins « ../ », racine et « C:\\ » : ignorés et comptés, le reste de l\'archive importé', () => { assert.match(tr, /4 fichiers aux chemins anormaux \(« \.\.\/ »\) ont été ignorés/); assert.match(tr, /Instantané d'abonnés/); assert.ok(!JSON.stringify([d.inv, d.rawx]).includes('passwd')); });

  /* ---------- 3. Sauvegardes piégées, abîmées, anciennes ---------- */
  const b1 = await raw(page), line = o => ({ s: 'kv', v: { k: 'x', v: o } }), acc = { s: 'accounts', v: { u: 'intrus' } };
  const bad = {
    proto: backupFile([acc, '{"s":"kv","v":{"k":"ui","v":{"__proto__":{"pollue":1}}}}']), protoEchappe: backupFile([acc, '{"s":"kv","v":{"k":"ui","v":{"\\u005f\\u005fproto__":{"pollue":1}}}}']), ctor: backupFile([acc, '{"s":"kv","v":{"constructor":{"prototype":{"pollue":1}},"k":"ui"}}']),
    bombe: backupBomb(), coupee: backupFile([acc, line(1), line(2)]).subarray(0, -30), coupeeFin: backupFile([acc, line(1), line(2)]).subarray(0, -5), illisible: backupFile([acc, '{"s":"kv","v":']), cle: backupFile([acc, { s: 'msg', v: { a: 'x', c: 'c', ts: '<b>', o: 0 } }]), incomplete: backupFile([acc], { records: 12 }),
    futur: backupFile([acc], { v: 2 }), futurSchema: backupFile([acc, { s: 'kv', v: { k: 'schema', v: 99 } }]), autre: Buffer.from('bonjour'), entete: Buffer.from('MIROIR-SAUVEGARDE\n{"v":1,"date":\nxx'),
  }, R = {};
  for (const [k, buf] of Object.entries(bad)) { R[k] = await restore(page, save({ name: k + '.miroir', buf })); assert.equal(await raw(page), b1, 'base modifiée par la sauvegarde ' + k); }
  check(`sauvegardes piégées ou abîmées (${Object.keys(bad).length} cas) : toutes refusées avant d'écrire, base identique à chaque fois`, () => {
    for (const [k, r] of Object.entries(R)) assert.match(r, /Restauration refusée/, k + ' : ' + r);
    for (const k of ['proto', 'protoEchappe', 'ctor']) assert.match(R[k], /Fichier piégé[\s\S]*ta base n'a pas bougé[\s\S]*Bien tenté/i, k);
    assert.match(R.bombe, /Sauvegarde piégée[\s\S]*Recalé/); for (const k of ['coupee', 'coupeeFin']) assert.match(R[k], /abîmée ou incomplète/, k); assert.match(R.incomplete, /1 éléments sur 12/); for (const k of ['futur', 'futurSchema']) assert.match(R[k], /plus récente/); assert.match(R.autre, /n'est pas une sauvegarde/); assert.match(R.entete, /en-tête/);
  });
  // Panne de place au milieu de l'écriture : tout est annulé (le fil est relancé ici avec une base qui refuse au 40e élément)
  const good = join(HERE, 'sauvegardes', 'miroir-5.2.2.miroir'), g64 = readFileSync(good).toString('base64');
  const quota = await page.evaluate(b64 => new Promise(res => {
    const f = new File([Uint8Array.from(atob(b64), c => c.charCodeAt(0))], 'a.miroir'), src = 'let k = 0; const P = IDBObjectStore.prototype, put = P.put; P.put = function (...a) { if (++k === 40) throw new DOMException("plein", "QuotaExceededError"); return put.apply(this, a); };\n(' + engineMain + ')([' + self.MIROIR_MODULES.join(',') + '])';
    const w = new Worker(URL.createObjectURL(new Blob([src], { type: 'text/javascript' })));
    w.onmessage = e => { if (e.data.type === 'ask') w.postMessage({ type: 'answer', id: e.data.id, value: true }); if (e.data.type === 'done' || e.data.type === 'error') { w.terminate(); res(e.data); } }; w.postMessage({ type: 'restore', file: f, password: '' });
  }), g64);
  const b2 = await raw(page);
  check('plus de place au milieu d\'une restauration : tout est annulé, la base d\'avant est intacte', () => { assert.equal(quota.type, 'error'); assert.match(quota.message, /rien n'a été modifié/); assert.equal(b2, b1); });
  // Sauvegarde au bon format mais aux valeurs piégées : restaurée, nettoyée, sans rien exécuter
  const ev = await restore(page, evilP), dE = JSON.parse(await raw(page)); await page.reload(); await page.waitForSelector('#switch button');
  const cr = await crawl(page, 40);
  check(`sauvegarde aux valeurs piégées : code de verrouillage écarté, valeurs anormales retirées, ${cr.clicks} boutons parcourus sans aucun élément injecté`, () => {
    assert.match(ev, /Restauration terminée.*écartée/); assert.ok(!dE.kv.some(r => r.k === 'lock')); assert.deepEqual(dE.tags.map(t => t.tag), ['keep']); assert.deepEqual(cr.bad, []); assert.equal(dE.msg.length, 5); assert.deepEqual(cr.visited, ['instagram', 'netflix']);
  });
  await ctx.close();
}
if (part('3')) for (const f of readdirSync(join(HERE, 'sauvegardes')).filter(x => /\.miroir$/.test(x)).sort()) {
  const buf = readFileSync(join(HERE, 'sauvegardes', f)), nl = buf.indexOf(10, 18), head = JSON.parse(buf.subarray(18, nl)), L = gunzipSync(buf.subarray(nl + 1)).toString().split('\n').filter(Boolean).map(l => JSON.parse(l));
  const { ctx, page } = await open();
  const t = await restore(page, join(HERE, 'sauvegardes', f)), d = JSON.parse(await raw(page)), cnt = {};
  // Six faux éléments sans date écrits par un défaut de la 3.0.0, retirés par la mise à jour depuis la 3.0.1
  const faux = r => /3\.0\.0/.test(f) && r.s === 'act' && /^story\|\w+\|0\|#n\d$/.test(r.v.id) && !r.v.ts;
  for (const r of L) if (r.s !== 'kv' && !faux(r)) cnt[r.s] = (cnt[r.s] || 0) + 1;
  assert.equal(L.filter(faux).length, /3\.0\.0/.test(f) ? 6 : 0);
  await page.reload(); await page.waitForSelector('#switch button, #main .hero'); await page.waitForTimeout(500);
  const t2 = (await page.textContent('#toast')) || '', home = await page.innerText('#main'), kv = Object.fromEntries(d.kv.map(r => [r.k, r.v]));
  check(`sauvegarde figée de la ${f.match(/\d+\.\d+\.\d+/)[0]} (format ${head.v}) : restaurée en entier, mise au schéma actuel, statistiques prêtes, aucun recalcul au lancement suivant`, () => {
    assert.match(t.replace(/(\d)[\u202f\u00a0](?=\d{3})/g, '$1'), new RegExp(`Restauration terminée : ${head.records} éléments$`)); assert.equal(head.v, 1); assert.equal(kv.schema, 5);
    for (const [s, n] of Object.entries(cnt)) assert.equal(d[s].length, n, s);
    assert.ok(kv['agg|test_public'].msg.total > 0 && kv['aggv|test_public'] === 5); assert.ok(!/Calcul|jour/.test(t2), t2); assert.match(home, /abonnés/);
    if (/5\.2\.\d/.test(f)) for (const k of ['ytagg|yt', 'scagg|sc', 'ttagg|tt']) assert.ok(kv[k], k);
  });
  // Aller-retour avec la version actuelle : l'en-tête porte la version de l'appli et du schéma, et tout revient à l'identique
  if (/5\.2\.2/.test(f)) {
    await settings(page);
    const [dl] = await Promise.all([page.waitForEvent('download'), (async () => { await page.click('[data-act="backup"]'); await page.waitForSelector('.modal'); await page.screenshot({ path: join(SHOTS, '135-sauvegarde.png') }); })().then(async () => { page.bkText = await page.innerText('.modal'); await page.click('.modal .btn.pri'); })]);
    const out = join(work, 'actuelle.miroir'); await dl.saveAs(out); await toast(page, /Sauvegarde enregistrée/);
    const note = await page.innerText('#bk-note'), b = readFileSync(out), h2 = JSON.parse(b.subarray(18, b.indexOf(10, 18)));
    await page.waitForTimeout(300); const vis = await page.$eval('#bk-note', e => { const r = e.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; }); await page.screenshot({ path: join(SHOTS, '136-note-sauvegarde.png') });
    const x0 = await raw(page), t3 = await restore(page, out), x1 = await raw(page);
    check('sauvegarde actuelle : note factuelle (pas chiffré, Google Drive ou iCloud) avant et après, version explicite dans le fichier, aller-retour à l\'identique', () => {
      for (const z of [page.bkText, note]) { assert.match(z, /n'est pas chiffré/); assert.match(z, /Google Drive ou iCloud/); assert.match(z, /endroit sûr/); }
      assert.ok(vis); assert.deepEqual([h2.v, h2.schema, h2.enc], [1, 5, false]); assert.match(h2.appv, /^5\./); assert.match(t3, /terminée/); assert.equal(x1, x0);
    });
  }
  await ctx.close();
}

/* ---------- 4. Archives en plusieurs parties ---------- */
if (part('4')) {
  const st = 'instagram-test_public-2026-12-01-zz', R = 'instagram-test_public-2026-12-01/', P = (n, m) => save({ name: `${st}-part-${n}.zip`, buf: makeZip(m) });
  const fol = (n, a, b) => [R + `connections/followers_and_following/followers_${n}.json`, Array.from({ length: b - a }, (_, i) => ({ string_list_data: [{ value: 'suiveur_' + (a + i), timestamp: 1700000000 + i }] }))];
  const p1 = P(1, [[R + 'personal_information/personal_information/personal_information.json', { profile_user: [{ string_map_data: { Username: { value: 'test_public' } } }] }], fol(1, 0, 20), [R + 'connections/followers_and_following/following.json', { relationships_following: [{ title: 'suiveur_1', string_list_data: [{ timestamp: 1700000000 }] }] }]]);
  const p2 = P(2, [fol(2, 20, 40)]), p3 = P(3, [fol(3, 40, 60)]);
  const { ctx, page } = await open(), b0 = await raw(page);
  await settings(page); await page.setInputFiles('#file', [p1, p3]); await page.waitForSelector('.modal'); const q = await page.innerText('.modal'); await page.waitForTimeout(200); await page.screenshot({ path: join(SHOTS, '137-partie-manquante.png') });
  await page.click('.modal [data-i="0"]'); await toast(page, /Import annulé/); const c0 = await raw(page);
  await settings(page); await page.setInputFiles('#file', [p1, p3]); await page.waitForSelector('.modal'); await page.click('.modal [data-i="1"]'); await page.waitForSelector('[data-go]'); await page.waitForTimeout(350);
  const plan = await page.innerText('.sheet.on'), sel = await page.$eval('.sheet.on [data-mode].on', e => e.dataset.mode); await page.click('[data-go]'); await toast(page, /Import terminé/); await idle(page);
  const res = await page.innerText('#import-card'), d1 = JSON.parse(await raw(page));
  check('parties 1 et 3 sans la 2 : dit avant d\'écrire ; annuler ne touche à rien ; continuer choisit « Période partielle » (aucun faux départ) et le rappelle dans le résultat', () => {
    assert.match(q, /Il manque une partie[\s\S]*Présentes : les parties 1 et 3\. Il manque la partie 2\./); assert.equal(c0, b0); assert.match(plan, /Il manque la partie 2/); assert.equal(sel, 'partial'); assert.equal(d1.snaps.length, 0); assert.match(res, /Incomplet[\s\S]*Il manque la partie 2/);
  });
  // La partie 2 seule, plus tard : plus rien ne manque ; puis les trois ensemble : instantané complet
  const later = await importFiles(page, [p2]), all = await importFiles(page, [p1, p2, p3]), d2 = JSON.parse(await raw(page));
  check('partie manquante ajoutée plus tard sans alerte, puis les trois d\'un coup : instantané complet, sans doublon', () => { assert.ok(!/Incomplet/.test(later)); assert.ok(!/Incomplet/.test(all)); const s = d2.snaps[d2.snaps.length - 1]; assert.equal(s.stats.followers, 60); assert.equal(d2.accounts.length, 1); });
  // Takeout : 001 et 003
  const Y = ytTakeout(), y1 = save(Y.parts[0]), y3 = save({ name: Y.parts[1].name.replace('002', '003'), buf: Y.parts[1].buf });
  await settings(page); await page.setInputFiles('#file', [y1, y3]); await page.waitForSelector('.modal'); const qy = await page.innerText('.modal'); await page.click('.modal [data-i="1"]'); await toast(page, /Import terminé/); await idle(page);
  const d3 = JSON.parse(await raw(page));
  check('Takeout 001 et 003 sans la 002 : même avertissement, données importées', () => { assert.match(qy, /Il manque la partie 2/); assert.ok(d3.ytw.length > 0); });
  await ctx.close();
}

/* ---------- 5. Rapport de structure anonyme ---------- */
if (part('5')) {
  const { ctx, page } = await open(), files = secretFiles().map(save);
  await importFiles(page, [save(exportA())]); const b0 = await raw(page);
  await settings(page); await page.click('#structure-card [data-act="structure"]'); await page.waitForSelector('.sheet.on [data-st-pick]'); await page.waitForTimeout(350);
  await page.setInputFiles('#structure-file', files); await page.waitForSelector('#st-pre', { timeout: 60000 }); await page.waitForTimeout(200);
  const shown = await page.textContent('#st-pre'), txt = await page.innerText('.sheet.on .body');
  await page.screenshot({ path: join(SHOTS, '138-rapport-structure.png') });
  await clearToast(page); await page.click('[data-st-copy]'); await toast(page, /Rapport copié/); const clip = await page.evaluate(() => navigator.clipboard.readText());
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('[data-st-save]')]), out = join(work, dl.suggestedFilename()); await dl.saveAs(out);
  const saved = readFileSync(out, 'utf8'), low = [shown, clip, saved].join('\n').toLowerCase(), b1 = await raw(page);
  check('rapport anonyme : affiché, copié et téléchargé à l\'identique ; aucun des secrets semés ; adresse de contact ; base intacte', () => {
    assert.equal(clip, shown); assert.equal(saved, shown); for (const s of SECRETS) assert.ok(!low.includes(s.toLowerCase()), s); assert.match(txt, /contact\.miroir@proton\.me/); assert.equal(b1, b0);
    const J = JSON.parse(shown); assert.equal(J.fichiers.length, files.length); assert.match(shown, /sender_name/);
  });
  // Depuis un écran d'erreur d'import, et avec de vraies archives : aucun nom des exports de test
  await importFiles(page, [save({ name: 'inconnu.json', buf: Buffer.from('{"quoi": [1,2') })], false); assert.equal(await page.$('.sheet.on'), null); await page.click('#import-card [data-act="structure"]'); await page.waitForSelector('.sheet.on [data-st-pick]'); await page.waitForTimeout(350);
  await page.setInputFiles('#structure-file', [exportA(), exportB(), ...ytTakeout().parts, snapExports().exp1, tiktokExport1()].map(save)); await page.waitForSelector('#st-pre', { timeout: 60000 });
  const real = await page.evaluate(() => new Promise(r => { document.querySelector('[data-st-copy]').click(); setTimeout(() => navigator.clipboard.readText().then(r), 300); }));
  check('rapport anonyme depuis un import en échec, sur les archives de test des quatre plateformes : structures utiles, aucun pseudo ni titre', () => {
    for (const s of ['alice', 'emma', 'lucas', 'robin', 'test_public', 'test_prive', 'damso', 'road trip', 'nina', 'bob', 'zoe', 'http']) assert.ok(!real.toLowerCase().includes(s), s); for (const k of ['string_list_data', 'titleUrl', 'Media Type', 'VideoList']) assert.ok(real.includes(k), k);
  });
  // Lien discret aussi sur l'alerte de format
  await settings(page); await page.setInputFiles('#file', [save({ name: 'page.html', buf: Buffer.from('<!doctype html><html><body>x') })]); await page.waitForSelector('.sheet.fmt-alert [data-fmt-struct]'); await page.click('[data-fmt-struct]'); await page.waitForSelector('.sheet.on [data-st-pick]');
  check('rapport anonyme proposé aussi sur l\'alerte de format', () => assert.ok(true));
  await ctx.close();
}

/* ---------- 6. Les en-têtes prévus pour Cloudflare Pages : l'appli s'installe et marche hors ligne, le site aussi ---------- */
if (part('6')) {
  CF = true;
  const h = cfHeaders('/'), hs = cfHeaders('/site/'), hw = cfHeaders('/sw.js'), { ctx, page } = await open();
  const cached = await page.evaluate(async () => (await (await caches.open((await caches.keys())[0])).keys()).length);
  await page.reload(); await page.waitForSelector('#main'); // sans réseau : tout vient du cache
  const card = await importFiles(page, [save(exportA())]);
  await ctx.setOffline(false);
  const vis = await ctx.newPage(), refus = []; vis.on('console', m => { if (/Content Security Policy|Refused/.test(m.text())) refus.push(m.text()); });
  await vis.goto(URL0 + 'site/'); await vis.waitForTimeout(600); const h1 = await vis.innerText('h1');
  check('_headers (Cloudflare Pages) : même règle que la page, « frame-ancestors » et l\'adresse du partage d\'Android en plus, une seule règle par adresse ; appli installée et relancée sans réseau ; site vitrine sans blocage', () => {
    const meta = readFileSync(join(CUR, 'index.html'), 'utf8').match(/Content-Security-Policy" content="([^"]+)"/)[1];
    assert.match(meta, /connect-src 'none'.*form-action 'none'/); assert.equal(h['content-security-policy'], meta.replace("form-action 'none'", "form-action 'self'") + "; frame-ancestors 'none'"); // 5.7 : 'self' ici seulement, pour le partage d'Android
    for (const x of [h, hs, hw]) { assert.ok(!/, default-src/.test(x['content-security-policy'])); assert.match(x['content-security-policy'], /frame-ancestors 'none'|connect-src 'self'/); }
    assert.ok(cached >= 17, String(cached)); assert.match(card, /Instantané d'abonnés/); assert.ok(h1.length > 3); assert.deepEqual(refus, []);
  });
  await ctx.close(); CF = false;
}
server.close();
check('5.2.3 : aucune requête hors du site, tout le parcours en mode avion ; aucune erreur JavaScript', () => { assert.deepEqual(outside, []); assert.deepEqual(errors.filter(e => !/favicon|Failed to load resource/.test(e)), []); });
