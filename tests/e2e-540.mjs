// Test de bout en bout de la 5.4.0 dans Chromium : la refonte n'a perdu ni un chiffre ni un bouton, chaque texte est lisible dans les
// deux thèmes, et le changement rapide de plateforme (appui prolongé, glisser, relâcher) fait ce qu'il dit.
// Lancement : node tests/e2e-540.mjs [dossier des captures]
// Référence : tests/references/ecrans-5.3.1.json, relevée sur la 5.3.1 avec les mêmes exports (MIROIR_REF=<dossier de la 5.3.1>).
import http from 'node:http';
import { readFileSync, writeFileSync, mkdtempSync, mkdirSync, existsSync, readdirSync } from 'node:fs';
import { join, extname, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { gunzipSync } from 'node:zlib';
import assert from 'node:assert/strict';
import * as F from './fixtures-meta.mjs';
import { makeZip } from './zip.mjs';
import { exportA, exportB, exportA3, igHtmlOnly } from './fixtures.mjs';
import { ytTakeout } from './fixtures-yt.mjs';
import { snapExports } from './fixtures-snap.mjs';
import { tiktokExport1 } from './fixtures-tt.mjs';

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || '/opt/npm-tools/node_modules/playwright/index.mjs');
const CUR = resolve(new URL('..', import.meta.url).pathname), HERE = resolve(new URL('.', import.meta.url).pathname), SEUL = /e2e-540/.test(process.argv[1] || '');
const REF = process.env.MIROIR_REF ? resolve(process.env.MIROIR_REF) : '', REF_FILE = join(HERE, 'references', 'ecrans-5.3.1.json');
const SHOTS = (SEUL ? process.argv[2] : process.argv[14]) || join(tmpdir(), 'miroir-shots');
mkdirSync(SHOTS, { recursive: true });
const ROOT = REF || CUR;
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const server = http.createServer((req, res) => { let p = decodeURIComponent(new URL(req.url, 'http://x').pathname); if (p.endsWith('/')) p += 'index.html'; const f = join(ROOT, p); if (!f.startsWith(ROOT) || !existsSync(f)) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'Content-Type': TYPES[extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store' }); res.end(readFileSync(f)); });
await new Promise(r => server.listen(0, '127.0.0.1', r));
const URL0 = `http://127.0.0.1:${server.address().port}/`, work = mkdtempSync(join(tmpdir(), 'miroir-540-'));
const save = f => { const p = join(mkdtempSync(join(work, 'f-')), f.name); writeFileSync(p, f.buf); return p; };
const check = (name, fn) => { fn(); console.log('ok', name); };
const errors = [], outside = [], NOON = new Date(2026, 11, 22, 12), LONG = 90000;
async function open(o = {}) {
  const ctx = await chromium.launchPersistentContext(mkdtempSync(join(work, 'p-')), { serviceWorkers: 'block', acceptDownloads: true, viewport: { width: o.w || 390, height: 844 }, deviceScaleFactor: 2, colorScheme: o.scheme || 'dark', reducedMotion: o.calm ? 'reduce' : 'no-preference', timezoneId: 'Europe/Paris', locale: 'fr-FR' });
  await ctx.addInitScript(() => {
    try { localStorage.setItem('miroir-sas', 'test'); } catch (_) { /* ignoré */ }
    // Fil d'arrière-plan retardé à la demande : le temps de cliquer pendant un import
    const W = window.Worker; window.Worker = class extends W { postMessage(m, t) { if (window.__lag && m && m.type) setTimeout(() => super.postMessage(m), window.__lag); else super.postMessage(m, t); } };
    let s = 7; Math.random = () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; // anecdotes dans le même ordre d'une version à l'autre
  });
  const page = ctx.pages()[0] || await ctx.newPage();
  page.on('pageerror', e => errors.push(String(e.stack || e)));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('request', q => { if (!q.url().startsWith(URL0) && !/^(blob|data):/.test(q.url())) outside.push(q.url()); });
  await page.clock.setFixedTime(o.at || NOON);
  await page.goto(URL0); await page.waitForSelector('#guide'); if (!o.guide) await page.click('[data-guide-skip]');
  return { ctx, page };
}
const toastIs = (page, re, ms = LONG) => page.waitForFunction(r => new RegExp(r).test((document.querySelector('#toast') || {}).textContent || ''), re.source, { timeout: ms });
const noToast = page => page.evaluate(() => { document.querySelector('#toast').innerHTML = ''; });
const toastOf = page => page.textContent('#toast');
// Tâche finie et écran redessiné : en mode avancé, les Réglages se réaffichent un court instant après le message
const idle = page => page.waitForFunction(() => document.querySelector('#iprog').classList.contains('hidden') && !document.querySelector('#import-card .prog'));
const closeSheets = async page => { for (let i = 0; i < 10; i++) { const more = await page.evaluate(() => { const L = document.querySelectorAll('.sheet.on [data-close]'); if (L.length) L[L.length - 1].click(); return L.length; }); if (!more) break; await page.waitForTimeout(380); } };
async function settings(page) { await closeSheets(page); await page.click('#btn-settings'); await page.waitForSelector('#theme-card, #import-card'); await noToast(page); }
async function importFiles(page, files) {
  await settings(page); await page.setInputFiles('#file', files);
  await page.waitForFunction(() => document.querySelector('.sheet.on [data-go]') || /Import (terminé|interrompu|annulé)|Rien n'a été importé/.test(document.querySelector('#toast').textContent), null, { timeout: LONG });
  if (await page.$('.sheet.on [data-go]')) { await page.waitForTimeout(350); await page.click('[data-go]'); await toastIs(page, /Import (terminé|interrompu|annulé)|Rien n'a été importé/); }
  await idle(page); return page.innerText('#import-card');
}
const PLATS = ['instagram', 'youtube', 'snapchat', 'tiktok', 'facebook', 'messenger'], VIEWS = ['accueil', 'relations', 'activite', 'anecdotes'];
async function plat(page, id) { await closeSheets(page); await page.click('#nav [data-v="accueil"]'); await page.click('#btn-plat'); await page.waitForSelector(`.sheet.on [data-plat="${id}"]`); await page.waitForTimeout(350); await page.click(`.sheet.on [data-plat="${id}"]`); await page.waitForTimeout(450); }
const go = async (page, v) => { await page.click(`#nav [data-v="${v}"]`); await page.waitForTimeout(250); };
const raw = page => page.evaluate(async () => {
  const db = await new Promise((res, rej) => { const r = indexedDB.open('miroir'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }), o = { version: db.version };
  for (const s of [...db.objectStoreNames]) o[s] = (await new Promise(res => { const q = db.transaction(s).objectStore(s).getAll(); q.onsuccess = () => res(q.result); })).filter(r => !(s === 'kv' && /^(ui|lastBackup|guideSeen|persist)/.test(r.k)));
  db.close();
  return JSON.stringify(o, (k, v) => (k === 'at' ? 0 : v && v.buffer ? [...v] : v));
});
const six = () => [exportA(), exportB(), ...ytTakeout().parts, snapExports().exp1, tiktokExport1(), F.metaUnified()].map(save);
const setTheme = async (page, v) => { await settings(page); await page.click(`[data-theme-set="${v}"]`); await page.waitForTimeout(80); };
const seen = page => page.evaluate(() => ({ t: document.documentElement.dataset.theme, bg: getComputedStyle(document.body).backgroundColor, bar: document.querySelector('meta[name="theme-color"]').content, on: [...document.querySelectorAll('[data-theme-set].on')].map(b => b.dataset.themeSet + ':' + b.getAttribute('aria-pressed')).join() }));
const WHITE = 'rgb(255, 255, 255)', BLACK = 'rgb(0, 0, 0)';

// Chaque texte visible, contre le fond réellement peint derrière lui, transparences et dégradés compris : un dégradé est jugé sur
// sa couleur la plus défavorable. Rend les textes sous 4,5 (3 en grand)
const lowText = (page, where, sel = 'body') => page.evaluate(([where, sel]) => {
  const parse = c => { const m = c.match(/[\d.]+/g); return m ? [+m[0], +m[1], +m[2], m[3] === undefined ? 1 : +m[3]] : [0, 0, 0, 0]; };
  const over = (a, b) => [0, 1, 2].map(i => a[i] * a[3] + b[i] * (1 - a[3])).concat(1);
  const lum = c => { const [r, g, b] = c.map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const stops = s => (/gradient/.test(s.backgroundImage) ? (s.backgroundImage.match(/rgba?\([^)]*\)/g) || []).map(parse) : []);
  const out = [], w = document.createTreeWalker(document.querySelector(sel), NodeFilter.SHOW_TEXT);
  while (w.nextNode()) {
    const e = w.currentNode.parentElement, t = w.currentNode.nodeValue.trim();
    if (!t || !e.getClientRects().length || /SCRIPT|STYLE|OPTION/.test(e.tagName) || e.closest('[disabled], .hidden, .bgk, .bgd')) continue;
    const cs = getComputedStyle(e); if (cs.visibility === 'hidden') continue;
    const chain = []; let op = 1; for (let p = e; p; p = p.parentElement) { const s = getComputedStyle(p); op *= +s.opacity; const b = parse(s.backgroundColor), g = stops(s); if (b[3] > 0 || g.length) chain.push([b, g]); if (b[3] === 1) break; }
    if (op < 0.95) continue;
    let bgs = [[255, 0, 255, 1]];
    for (const [b, g] of chain.reverse()) { bgs = bgs.map(x => over(b, x)); if (g.length) bgs = bgs.concat(...g.map(c => bgs.map(x => over(c, x)))).slice(0, 24); }
    const col = parse(e.closest('svg') ? cs.fill : cs.color), r = Math.min(...bgs.map(bg => { const x = lum(over(col, bg).slice(0, 3)), y = lum(bg.slice(0, 3)); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); })), px = parseFloat(cs.fontSize), big = px >= 24 || (px >= 18.6 && +cs.fontWeight >= 700);
    if (r < (big ? 3 : 4.5) - 0.005) out.push(`${where} : ${t.slice(0, 40)} (${r.toFixed(2)}, ${e.className && e.className.baseVal === undefined ? e.className : e.tagName})`);
  }
  return [...new Set(out)];
}, [where, sel]);
// Ce qui dépasse de l'écran en largeur (hors rangées qui défilent)
const wide = (page, where) => page.evaluate(w => [...document.querySelectorAll('#main *')].filter(e => { const r = e.getBoundingClientRect(); return r.width && !e.closest('.chips, .seg2, svg, .pre') && ![...function* (x) { while ((x = x.parentElement) && x.id !== 'main') yield x; }(e)].some(x => getComputedStyle(x).overflowX !== 'visible') && (r.right > innerWidth + 0.5 || r.left < -0.5); }).map(e => `${w} : ${e.className || e.tagName}`).slice(0, 4), where);
// Tous les écrans et sous-onglets de toutes les plateformes ; at reçoit un nom pour chacun
async function tour(page, at) {
  for (const p of PLATS) {
    await plat(page, p); await noToast(page);
    for (const v of VIEWS) {
      await go(page, v); const T = v === 'accueil' ? 0 : await page.locator('#main [role="tab"]').count();
      if (!T) { await at(`${p}-${v}`); continue; }
      for (let i = 0; i < T; i++) { await page.locator('#main [role="tab"]').nth(i).click(); await page.waitForTimeout(250); await at(`${p}-${v}-${i}`); }
    }
  }
}


/* ---------- Relevé : les chiffres et les boutons de chaque écran, listes dépliées et blocs repliés compris ---------- */
// Un bouton est décrit par ce qu'il ouvre (ses attributs data-…), pas par sa place ni son texte ; l'heure de l'import est retirée
const survey = (page, sel) => page.evaluate(sel => {
  const root = [...document.querySelectorAll(sel)].pop();
  for (let i = 0; i < 60; i++) { const L = [...root.querySelectorAll('.more[data-mv="all"], .more[data-mv="next"]')]; if (!L.length) break; (L.find(b => b.dataset.mv === 'all') || L[0]).click(); }
  const SKIP = /^(?:w|hh|n|gl|grow|h|v|hi|k|moreid|mx|p|mv|more|ts|o|unit|fact|quip|egg|kind|chart)$/, links = new Set(), frags = new Set();
  for (const e of root.querySelectorAll('button, [role="tab"], select, input, a[href^="http"]')) { if (e.classList.contains('more')) continue; const d = Object.entries(e.dataset).filter(([k]) => !SKIP.test(k)).map(([k, v]) => k + '=' + v.replace(/\|\d{13}\b/, '')).sort().join(' '); if (d) links.add(d); else if (e.href) links.add(e.getAttribute('href')); }
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); let txt = '';
  while (w.nextNode()) { if (w.currentNode.parentElement.closest('#store, #dbcount')) continue; const t = w.currentNode.nodeValue; txt += t + ' '; if (t.trim()) frags.add(t.replace(/\s+/g, ' ').trim()); }
  const nums = [...new Set(txt.replace(/(\d)[\u202f\u00a0](?=\d{3})/g, '$1').match(/\d+(?:,\d+)?/g) || [])].sort();
  return { nums, links: [...links].sort(), frags: [...frags] };
}, sel);
// Tous les écrans, avec les filtres du haut et une fiche de chaque sorte. at(nom, sélecteur)
async function screens(page, at) {
  for (const p of PLATS) {
    await plat(page, p); await noToast(page);
    const F = await page.locator('#switch:not(.hidden) button').count();
    for (let f = F ? F - 1 : 0; f >= 0; f--) {
      if (F) { await page.locator('#switch:not(.hidden) button').nth(f).click(); await page.waitForTimeout(150); }
      for (const v of VIEWS) {
        await go(page, v); const T = v === 'accueil' ? 0 : await page.locator('#main [role="tab"]').count(), nom = `${p}${F ? '-f' + f : ''}-${v}`;
        if (!T) { await at(nom, '#main'); continue; }
        for (let i = 0; i < T; i++) { await page.locator('#main [role="tab"]').nth(i).click(); await page.waitForTimeout(250); await at(`${nom}-${i}`, '#main'); }
      }
    }
    if (F) await page.locator('#switch:not(.hidden) button').nth(p === 'instagram' ? F - 1 : 0).click();
  }
}
const FICHES = [['instagram', 'accueil', '[data-u="alice_a"]'], ['instagram', 'accueil', '[data-act="compare"]'], ['instagram', 'accueil', '[data-act="hist"]'], ['instagram', 'accueil', '[data-act="bilan"]'], ['youtube', 'accueil', '[data-yent]'], ['youtube', 'accueil', '[data-yyear]'], ['snapchat', 'accueil', '[data-scp]'], ['snapchat', 'relations', '[data-scconv]'], ['tiktok', 'activite', '[data-ttc]'], ['facebook', 'accueil', '[data-fbp]'], ['messenger', 'accueil', '[data-msp]']];
async function sheetsTour(page, at) {
  for (const [p, v, sel] of FICHES) {
    await plat(page, p); await go(page, v); let b = page.locator('#main ' + sel).first();
    if (!(await b.count())) for (const t of await page.locator('#main [role="tab"]').all()) { await t.click(); await page.waitForTimeout(200); b = page.locator('#main ' + sel).first(); if (await b.count()) break; }
    await b.evaluate(e => { const d = e.closest('details'); if (d) d.open = true; }); await b.click(); await page.waitForSelector('.sheet.on'); await page.waitForTimeout(700); await at(`fiche-${p}-${sel.replace(/\W+/g, '')}`, '.sheet.on .body'); await closeSheets(page);
  }
}
const { ctx, page } = await open({ w: 412 });
await importFiles(page, six());
if (REF) {
  const out = {}, txt = {};
  const at = async (k, sel) => { const s = await survey(page, sel); out[k] = { nums: s.nums, links: s.links }; txt[k] = s.frags; };
  await screens(page, at); await sheetsTour(page, at); await settings(page); await page.click('[data-act="advanced-on"]'); await toastIs(page, /Mode avancé/); await page.waitForTimeout(400); await at('reglages', '#main');
  mkdirSync(join(HERE, 'references'), { recursive: true }); writeFileSync(REF_FILE, JSON.stringify(out).replace(/\},"/g, '},\n"') + '\n');
  if (process.env.MIROIR_TXT) writeFileSync(process.env.MIROIR_TXT, JSON.stringify(txt, null, 1));
  console.log(Object.keys(out).length, 'écrans relevés', errors); await ctx.close(); server.close(); process.exit(0);
}

/* ---------- 1. Rien de perdu : chaque chiffre et chaque bouton de la 5.3.1 est encore là, au même écran ---------- */
// Ce que la refonte a retiré ou déplacé exprès, écran par écran
const VOULU = [
  [/-anecdotes$/, 'links', 'yfsrc='], [/-anecdotes$/, 'links', 'scfsrc='], // le bouton porte maintenant le genre du lien (yfsrc=day), comme sur Instagram
  [/^tiktok-accueil$/, 'links', 'ttsec=inscription'], [/^tiktok-accueil$/, 'links', 'ttsec=reseau'], // deux tuiles menaient à la carte du dessous, qui répétait leurs chiffres : elles ont fusionné
  [/^(tiktok-(relations|anecdotes-4)|facebook-|fiche-(youtube-datayyear|facebook-datafbp))/, 'nums', /^\d,5$/] // graduations « 0,5 vidéo » des graphiques : on ne compte pas des demi-vidéos
];
{
  const ref = JSON.parse(readFileSync(REF_FILE, 'utf8')), lost = [], seenK = [];
  const at = async (k, sel) => { const r = ref[k]; assert.ok(r, k); seenK.push(k); const s = await survey(page, sel); for (const t of ['nums', 'links']) { const L = r[t].filter(x => !s[t].includes(x) && !VOULU.some(([re, y, v]) => y === t && re.test(k) && (v instanceof RegExp ? v.test(x) : v === x))); if (L.length) lost.push(`${k} ${t} : ${L.join(' | ')}`); } if (process.env.MIROIR_TXT) (self.txt540 = self.txt540 || {})[k] = s.frags; };
  await screens(page, at); await sheetsTour(page, at); await settings(page); await page.click('[data-act="advanced-on"]'); await toastIs(page, /Mode avancé/); await page.waitForTimeout(400); await at('reglages', '#main');
  await page.evaluate(() => { document.querySelector('[data-advanced]').click(); }); await page.waitForTimeout(400);
  if (process.env.MIROIR_TXT) writeFileSync(process.env.MIROIR_TXT, JSON.stringify(self.txt540, null, 1));
  if (lost.length) console.log(lost.join('\n'));
  check(`${seenK.length} écrans, filtres et fiches : chaque chiffre et chaque bouton affiché par la 5.3.1 est encore là`, () => { assert.deepEqual(lost, []); assert.deepEqual(seenK.sort(), Object.keys(ref).sort()); });
}

/* ---------- 2. Lisibilité, dans les deux thèmes ---------- */
for (const th of ['dark', 'light']) {
  await setTheme(page, th); const low = [], out = []; let k = 0;
  const at = async (w, sel) => { k++; await page.evaluate(() => document.querySelectorAll('#main details, .sheet.on details').forEach(d => { d.open = true; })); low.push(...await lowText(page, w, sel === '#main' ? 'body' : '.sheet.on')); out.push(...await wide(page, w)); await page.evaluate(() => document.querySelectorAll('#main details, .sheet.on details').forEach(d => { d.open = false; })); await page.screenshot({ path: join(SHOTS, `540-${th === 'dark' ? 'sombre' : 'clair'}-${w}.png`), animations: 'disabled' }); };
  await tour(page, w => at(w, '#main')); await sheetsTour(page, at); await settings(page); await at('reglages', '#main');
  if (low.length || out.length) console.log(low.length, low.slice(0, 40).join('\n'), out.join('\n'));
  check(`thème ${th === 'dark' ? 'sombre' : 'clair'}, ${k} écrans et fiches : chaque texte à 4,5 de contraste au moins (3 en grand), dégradés compris ; rien ne dépasse en largeur`, () => { assert.deepEqual(low, []); assert.deepEqual(out, []); });
}
await ctx.close(); server.close();
check('5.4.0 : aucune requête hors du site, aucune erreur JavaScript', () => { assert.deepEqual(outside, []); assert.deepEqual(errors.filter(e => !/favicon|Failed to load resource|ERR_INTERNET_DISCONNECTED/.test(e)), []); });
