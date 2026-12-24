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
  const ctx = await chromium.launchPersistentContext(mkdtempSync(join(work, 'p-')), { serviceWorkers: 'block', acceptDownloads: true, viewport: { width: o.w || 390, height: 844 }, deviceScaleFactor: 2, hasTouch: !!o.touch, colorScheme: o.scheme || 'dark', reducedMotion: o.calm ? 'reduce' : 'no-preference', timezoneId: 'Europe/Paris', locale: 'fr-FR' });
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
{
  // Classements : les trois premiers se détachent, et un filtre ne change pas le rang de quelqu'un
  const got = []; for (const [p, v, inp, q, row] of [['youtube', 'relations', '#yrq', 'lomepal', '#yranks .prow'], ['snapchat', 'relations', '#scq', 'lucas', '#sclist .prow'], ['tiktok', 'activite', '#ttq', 'bob', '#ttlist .prow'], ['messenger', 'relations', '#msq', 'zo', '#mslist .prow']]) {
    await plat(page, p); await go(page, v); await page.locator('#main [role="tab"]').first().click(); await page.waitForTimeout(200); const read = () => page.$$eval(row, L => L.slice(0, 4).map(e => [e.querySelector('.rkn').textContent, (e.className.match(/\br\d\b/) || ['-'])[0]])); const all = await read(); await page.fill(inp, q); await page.waitForTimeout(350); got.push([p, all, await read()]); await page.fill(inp, ''); }
  check('classements : les trois premiers se détachent ; filtrée, une personne garde son vrai rang', () => { for (const [p, all, one] of got) { all.forEach(([r, c], i) => { assert.equal(+r, i + 1, p); assert.equal(c, i < 3 ? 'r' + (i + 1) : '-', p); }); assert.equal(one.length, 1, p); assert.ok(+one[0][0] > 1, p + ' ' + JSON.stringify(one)); } });
}
await ctx.close();

/* ---------- 3. Le geste du sélecteur, au doigt (événements tactiles du navigateur) puis à la souris ---------- */
{
  const { ctx, page } = await open({ w: 412, touch: true }), cdp = await ctx.newCDPSession(page);
  await page.evaluate(() => { window.__vib = []; navigator.vibrate = v => { window.__vib.push(v); return true; }; window.__ctx = 0; });
  const T = (type, ...pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], id) => ({ x, y, id })) });
  const mid = sel => page.locator(sel).evaluate(e => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }), wait = ms => page.waitForTimeout(ms);
  const PILL = '#btn-plat', HOME = '#nav button[data-v="accueil"]', row = id => mid(`.qm [data-q="${id}"]`);
  const st = () => page.evaluate(() => ({ plat: document.body.dataset.plat, view: document.querySelector('#nav button.on')?.dataset.v, qm: document.querySelectorAll('.qm').length, veil: document.querySelectorAll('.qm-veil').length, aim: document.querySelector('.qm-r.aim')?.dataset.q || null, pill: document.querySelector('#btn-plat').innerText.trim(), sheet: document.querySelectorAll('.sheet.on').length }));
  const slideTo = async (a, b, n = 5) => { for (let i = 1; i <= n; i++) { await T("touchMove", [a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n]); await wait(20); } };
  const tap = async sel => { const p = await mid(sel); await T('touchStart', p); await T('touchEnd'); await wait(120); };

  // Une seule plateforme : aucun geste, l'onglet Accueil marche comme avant
  await importFiles(page, six().slice(0, 1)); await page.click(HOME); await noToast(page);
  { const p = await mid(HOME); await T('touchStart', p); await wait(480); const s = await st(); await T('touchEnd'); check('geste : rien avec une seule plateforme', () => assert.equal(s.qm, 0)); }
  await importFiles(page, six()); await page.click(HOME); await noToast(page); await plat(page, 'instagram'); await noToast(page);

  // Appui prolongé sur la pastille, vers le bas
  let p = await mid(PILL); await page.evaluate(() => { window.__vib.length = 0; }); await T('touchStart', p); await wait(200); const early = await st(); await wait(300); const held = await st();
  const rows = await page.$$eval('.qm-r', L => L.map(e => [e.dataset.q, Math.round(e.getBoundingClientRect().height), e.classList.contains('on')])), below = await page.evaluate(() => document.querySelector('.qm').getBoundingClientRect().top - document.querySelector('#btn-plat').getBoundingClientRect().bottom);
  let q = await row('tiktok'); await slideTo(p, q); const over = await st(); await shotG('pastille'); await T('touchEnd'); await wait(250); const done = await st(), vib = await page.evaluate(() => window.__vib);
  check('pastille : la liste s\'ouvre après un appui prolongé, sous elle, avec les six plateformes dans l\'ordre ; la visée s\'écrit dans la pastille ; relâcher y va', () => {
    assert.equal(early.qm, 0); assert.equal(held.qm, 1); assert.equal(held.aim, null); assert.deepEqual(rows, ['instagram', 'youtube', 'snapchat', 'tiktok', 'facebook', 'messenger'].map(id => [id, 52, id === 'instagram'])); assert.ok(below >= 4);
    assert.equal(over.aim, 'tiktok'); assert.equal(over.pill, 'TikTok'); assert.deepEqual([done.plat, done.view, done.qm, done.veil, done.sheet], ['tiktok', 'accueil', 0, 0, 0]); assert.equal(vib[0], 10); assert.equal(vib.length, 5); // ouverture, puis Instagram, YouTube, Snapchat, TikTok au passage
  });
  // Glissement franc : sans attendre
  p = await mid(PILL); await T('touchStart', p); await slideTo(p, [p[0], p[1] + 30], 3); const fast = await st(); q = await row('messenger'); await slideTo([p[0], p[1] + 30], q); await T('touchEnd'); await wait(250); const f2 = await st();
  check('pastille : un glissement franc vers le bas ouvre sans attendre', () => { assert.equal(fast.qm, 1); assert.equal(f2.plat, 'messenger'); });
  // Onglet Accueil, vers le haut
  await page.click('#nav button[data-v="relations"]'); p = await mid(HOME); await T('touchStart', p); await wait(450); const up = await page.evaluate(() => { const m = document.querySelector('.qm').getBoundingClientRect(), n = document.querySelector('#nav').getBoundingClientRect(); return [m.bottom <= n.top + 8, m.top > 0, m.left]; });
  q = await row('snapchat'); await slideTo(p, [p[0], q[1]]); const upOver = await st(); await shotG('accueil'); await T('touchEnd'); await wait(250); const upDone = await st();
  check('onglet Accueil : la liste monte, à côté du doigt ; le doigt peut rester à sa verticale ; on arrive sur l\'accueil de la plateforme', () => { assert.ok(up[0] && up[1] && up[2] > p[0] + 20, String(up)); assert.equal(upOver.aim, 'snapchat'); assert.equal(upOver.pill, 'Snapchat'); assert.deepEqual([upDone.plat, upDone.view, upDone.qm], ['snapchat', 'accueil', 0]); });

  // Annulations : rien ne change, et l'appui suivant marche
  await page.click('#nav button[data-v="activite"]'); const start = await st(), after = {};
  const held2 = async sel => { const o = await mid(sel); await T('touchStart', o); await wait(430); assert.equal((await st()).qm, 1, sel); return o; };
  let o = await held2(PILL); await slideTo(o, [o[0], 800]); after.dehors = [await st()]; await T('touchEnd'); await wait(150); after.dehors.push(await st());
  o = await held2(PILL); await T('touchEnd'); await wait(150); after.origine = [null, await st()];
  o = await held2(HOME); await T('touchEnd'); await wait(150); after.origineAccueil = [null, await st()];
  o = await held2(HOME); q = await row('youtube'); await slideTo(o, q); await slideTo(q, o); await T('touchEnd'); await wait(150); after.retour = [null, await st()];
  o = await held2(PILL); q = await row('youtube'); await slideTo(o, q); await T('touchStart', q, [200, 600]); await wait(80); after.secondDoigt = [await st()]; await T('touchEnd'); await wait(150); after.secondDoigt.push(await st());
  o = await held2(PILL); q = await row('youtube'); await slideTo(o, q); await page.keyboard.press('Escape'); after.echap = [await st()]; await T('touchEnd'); await wait(150); after.echap.push(await st());
  o = await held2(PILL); q = await row('youtube'); await slideTo(o, q); await T('touchCancel'); await wait(150); after.systeme = [null, await st()];
  o = await held2(PILL); q = await row('youtube'); await slideTo(o, q); await page.evaluate(() => { Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); delete document.hidden; }); after.quittee = [await st()]; await T('touchEnd'); await wait(150); after.quittee.push(await st());
  o = await held2(PILL); q = await row('youtube'); await slideTo(o, q); await page.setViewportSize({ width: 844, height: 412 }); await wait(200); after.tournee = [await st()]; await T('touchEnd'); await wait(100); await page.setViewportSize({ width: 412, height: 844 }); await wait(200); after.tournee.push(await st());
  check('annulation : relâcher dehors, revenir sur le bouton, second doigt, Échap, geste repris par le téléphone, appli quittée, écran tourné ; rien ne bouge', () => {
    for (const [k, [a, b]] of Object.entries(after)) { if (a) { assert.equal(a.aim, null, k); if (k !== 'dehors') assert.equal(a.qm, 0, k); } assert.deepEqual({ ...b }, { ...start }, k); }
  });

  // Appui court : le clic ordinaire, sans attente
  const tapTime = await page.evaluate(() => new Promise(r => { const nav = document.querySelector('#nav button[data-v="accueil"]'); let t0 = 0; nav.addEventListener('pointerup', () => { t0 = performance.now(); }, { once: true, capture: true }); new MutationObserver((_, ob) => { if (nav.classList.contains('on')) { ob.disconnect(); window.__tap(performance.now() - t0); } }).observe(nav, { attributes: true, attributeFilter: ['class'] }); window.__tap = v => { window.__dt = v; }; r(); })).then(async () => { await tap(HOME); return page.evaluate(() => window.__dt); });
  const tapped = await st(); await tap(PILL); await wait(450); const listed = await st(), tip = await page.innerText('.sheet.on .body'); await closeSheets(page); await tap(HOME); const again = await st();
  check(`appui court : Accueil répond en ${Math.round(tapTime)} ms (sous 100), la pastille ouvre la liste complète, qui dit le raccourci`, () => { assert.ok(tapTime < 100, String(tapTime)); assert.deepEqual([tapped.view, tapped.plat, tapped.qm], ['accueil', 'snapchat', 0]); assert.equal(listed.sheet, 1); assert.match(tip, /Plus rapide : reste appuyé/); assert.equal(again.sheet, 0); });

  // Onglets de même sens
  const S = []; for (const [from, v, to, want] of [['instagram', 'relations', 'tiktok', 'anecdotes'], ['tiktok', 'relations', 'instagram', 'activite'], ['instagram', 'relations', 'facebook', 'activite'], ['facebook', 'activite', 'messenger', 'relations'], ['messenger', 'anecdotes', 'youtube', 'accueil'], ['youtube', 'anecdotes', 'snapchat', 'anecdotes'], ['snapchat', 'activite', 'facebook', 'relations'], ['facebook', 'anecdotes', 'tiktok', 'accueil']]) {
    await plat(page, from); await page.click(`#nav button[data-v="${v}"]`); await noToast(page); const a = await mid(PILL); await T('touchStart', a); await slideTo(a, [a[0], a[1] + 40], 2); await slideTo([a[0], a[1] + 40], await row(to)); await T('touchEnd'); await wait(200); const s = await st(); S.push([from, v, to, s.plat, s.view, want]);
  }
  check('arrivée : l\'onglet de même sens (les gens, l\'activité, les anecdotes), sinon l\'accueil', () => { for (const x of S) assert.deepEqual([x[3], x[4]], [x[2], x[5]], x.join(' ')); });

  // Souris : le clic qui suit l'appui prolongé est avalé ; clin d'œil du tonneau en cours : pas de geste
  await plat(page, 'instagram'); await page.click('#nav button[data-v="relations"]'); await noToast(page);
  const hold = async sel => { const a = await mid(sel); await page.mouse.move(...a); await page.mouse.down(); await wait(430); const n = (await st()).qm; await page.mouse.up(); await wait(250); return [n, await st()]; };
  const m1 = await hold(PILL), m2 = await hold(HOME); await page.click(HOME); const m3 = await st();
  await page.evaluate(() => document.body.classList.add('roll')); const m4 = await hold(PILL); await page.evaluate(() => document.body.classList.remove('roll')); await closeSheets(page);
  check('souris : un appui prolongé relâché sur place n\'ouvre ni la liste complète ni l\'onglet ; le clic suivant marche ; rien pendant le tonneau', () => { assert.deepEqual([m1[0], m1[1].sheet], [1, 0]); assert.deepEqual([m2[0], m2[1].view], [1, 'relations']); assert.equal(m3.view, 'accueil'); assert.equal(m4[0], 0); });

  // Contraste et place, dans les deux thèmes ; écran couché
  const low = []; for (const th of ['dark', 'light']) { await setTheme(page, th); await page.click(HOME); await noToast(page); for (const sel of [PILL, HOME]) { const a = await held2(sel); await slideTo(a, sel === PILL ? await row('snapchat') : [a[0], (await row('snapchat'))[1]]); await wait(200); low.push(...await lowText(page, th + ' ' + sel, '.qm')); await shotG(`${sel === PILL ? 'pastille' : 'accueil'}-${th}`); await T('touchCancel'); await wait(80); } }
  await page.setViewportSize({ width: 740, height: 360 }); await wait(250); const low2 = []; for (const sel of [PILL, HOME]) { await held2(sel); low2.push(await page.evaluate(() => { const r = document.querySelector('.qm').getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight && r.right <= innerWidth && document.querySelector('.qm-r').offsetHeight >= 36; })); await T('touchCancel'); await wait(80); }
  check('liste du geste : textes à 4,5 de contraste dans les deux thèmes ; tout tient sur un écran couché de 360 px', () => { assert.deepEqual(low, []); assert.deepEqual(low2, [true, true]); });
  async function shotG(n) { if (process.argv[2]) await page.screenshot({ path: join(process.argv[2], `540-geste-${n}.png`) }); }
  await ctx.close();
}

/* ---------- 4. Détails tenus d'un écran à l'autre ---------- */
{
  const { ctx, page } = await open({ w: 412 }); await importFiles(page, six()); await noToast(page);
  const R = {}, grand = [], jours = [], menus = [], onglets = [];
  for (const w of [360, 412, 1280]) {
    await page.setViewportSize({ width: w, height: w === 1280 ? 800 : 780 }); const bars = [];
    for (const p of PLATS) for (const v of VIEWS) {
      await plat(page, p); await go(page, v); await noToast(page);
      bars.push(await page.evaluate(() => { const n = document.querySelector('#nav').getBoundingClientRect(), on = document.querySelector('#nav button.on'), i = on.querySelector('.ic').getBoundingClientRect(), L = [...document.querySelectorAll('#nav .lab')]; return JSON.stringify([Math.round(n.height), Math.round(i.top - n.top), Math.round(i.height), Math.round(i.width), Math.round(on.querySelector('.lab').getBoundingClientRect().top - i.bottom), L.every(l => l.scrollWidth <= l.clientWidth && l.getClientRects().length === 1 && l.offsetHeight === 20)]); }));
      if (w === 412) { grand.push(...await page.$$eval('.hero .big, .tile .v, .kv b, .prow .end, .hv', L => L.map(e => e.textContent).filter(t => /\d\u202f\d/.test(t) || /^\d{4,}$/.test(t.trim()) && +t > 2100)));
        // Onglets internes : celui qu'on choisit reste à l'écran après que la page s'est redessinée
        const T = v === 'accueil' ? 0 : await page.locator('#main [role="tab"]').count(); for (let i = 0; i < T; i++) { await page.locator('#main [role="tab"]').nth(i).click(); await page.waitForTimeout(120); if (!await page.evaluate(() => [...document.querySelectorAll('#main [role="tab"].on, #main [role="tab"][aria-selected="true"]')].every(e => { const r = e.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth; }))) onglets.push(`${p} ${v} ${i}`); } }
    }
    R[w] = [...new Set(bars)];
  }
  await page.setViewportSize({ width: 412, height: 844 });
  for (const p of ['snapchat', 'messenger']) { await plat(page, p); await go(page, 'accueil'); jours.push(await page.evaluate(() => { const t = [...document.querySelectorAll('.tile')].find(e => /Plus longue série/.test(e.textContent)), v = t.querySelector('.v'), f = v.querySelector('.faint'); return [v.firstChild.data.trim().replace(/\d+/, 'n'), f.textContent, getComputedStyle(v).fontSize, getComputedStyle(f).fontSize, getComputedStyle(f).fontWeight]; })); }
  // Liste ouverte depuis Accueil : même distance au bouton partout, et le bouton reste allumé
  for (const th of ['dark', 'light']) { await setTheme(page, th); await go(page, 'accueil'); for (const [w, h] of [[320, 568], [360, 640], [412, 915], [844, 412], [1280, 800]]) { await page.setViewportSize({ width: w, height: h }); await page.waitForTimeout(120); const b = await page.locator('#nav button[data-v="accueil"]').boundingBox(); await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await page.mouse.down(); await page.waitForTimeout(430); menus.push(await page.evaluate(() => { const q = document.querySelector('.qm').getBoundingClientRect(), e = document.querySelector('#nav button[data-v="accueil"]'), n = document.querySelector('#nav'); return [Math.round(e.getBoundingClientRect().top - q.bottom), +getComputedStyle(e).opacity, +getComputedStyle(n).zIndex > +getComputedStyle(document.querySelector('.qm-veil')).zIndex]; })); await page.keyboard.press('Escape'); await page.mouse.up(); } }
  await page.setViewportSize({ width: 412, height: 844 });
  // Barre collée : rien au repos, un filet et un fondu dès que du texte passe dessous, dans les Réglages comme dans Activité
  const stuck = async sel => { await page.waitForTimeout(100); return page.evaluate(s => { const e = document.querySelector(s); return [e.classList.contains('stuck'), getComputedStyle(e).boxShadow !== 'none']; }, sel); }, bars2 = [];
  await settings(page); bars2.push(await stuck('#main .chips.jump')); await page.click('[data-setgo="protection"]'); await page.waitForTimeout(250); bars2.push(await stuck('#main .chips.jump')); await page.evaluate(() => { document.querySelector('#main').scrollTop = 0; }); await page.waitForTimeout(250); bars2.push(await stuck('#main .chips.jump'));
  await plat(page, 'youtube'); await go(page, 'activite'); await page.evaluate(() => { document.querySelector('#main').scrollTop = 500; }); await page.waitForTimeout(250); bars2.push(await stuck('#main .chips.jump'));
  check('barre du bas : même hauteur, mêmes pastilles et libellés d\'une ligne sur les 24 onglets, à 360, 412 et 1280 px', () => { for (const w in R) { assert.equal(R[w].length, 1, w + ' ' + R[w]); assert.ok(R[w][0].endsWith('true]'), w + ' ' + R[w]); } });
  check('nombres : milliers séparés par une espace qui se voit ; « Plus longue série » écrite pareil sur Snapchat et Messenger', () => { assert.deepEqual(grand, []); assert.deepEqual(jours[0], jours[1]); assert.deepEqual(jours[0].slice(0, 2), ['n', 'jours']); });
  check('liste du geste : à 8 px du bouton Accueil sur cinq tailles d\'écran et dans les deux thèmes, bouton resté allumé', () => assert.deepEqual(menus, menus.map(() => [8, 1, true])));
  check('barres collées : filet et fondu seulement quand du texte passe dessous ; onglet interne choisi toujours à l\'écran', () => { assert.deepEqual(bars2, [[false, false], [true, true], [false, false], [true, true]]); assert.deepEqual(onglets, []); });
  await ctx.close();
}
server.close();
check('5.4.0 : aucune requête hors du site, aucune erreur JavaScript', () => { assert.deepEqual(outside, []); assert.deepEqual(errors.filter(e => !/favicon|Failed to load resource|ERR_INTERNET_DISCONNECTED/.test(e)), []); });
