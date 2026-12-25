// Test de bout en bout de la 5.3.1 dans Chromium : thème clair, dépôt de fichiers, code de Miroir refusé, clins d'œil, et tout ce qui existait.
// Lancement : node tests/e2e-531.mjs [dossier de la 5.3.0] [dossier des captures]   (lancé aussi à la fin de tests/e2e.mjs, variable MIROIR_530)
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
import * as N from './fixtures-nf.mjs';
import { phone as waPhone, world as waWorld } from './fixtures-wa.mjs';

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || '/opt/npm-tools/node_modules/playwright/index.mjs');
const CUR = resolve(new URL('..', import.meta.url).pathname), HERE = resolve(new URL('.', import.meta.url).pathname), SEUL = /e2e-531/.test(process.argv[1] || '');
const V530 = resolve(process.env.MIROIR_530 || (SEUL ? process.argv[2] : '') || '/absent'), OLD = existsSync(join(V530, 'theme.js')) ? false : existsSync(join(V530, 'fb-app.js'));
const SHOTS = (SEUL ? process.argv[3] : process.argv[14]) || join(tmpdir(), 'miroir-shots');
mkdirSync(SHOTS, { recursive: true });
let ROOT = CUR;
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const server = http.createServer((req, res) => { let p = decodeURIComponent(new URL(req.url, 'http://x').pathname); if (p.endsWith('/')) p += 'index.html'; const f = join(ROOT, p); if (!f.startsWith(ROOT) || !existsSync(f)) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'Content-Type': TYPES[extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store' }); res.end(readFileSync(f)); });
await new Promise(r => server.listen(0, '127.0.0.1', r));
const URL0 = `http://127.0.0.1:${server.address().port}/`, work = mkdtempSync(join(tmpdir(), 'miroir-531-'));
const save = f => { const p = join(mkdtempSync(join(work, 'f-')), f.name); writeFileSync(p, f.buf); return p; };
const check = (name, fn) => { fn(); console.log('ok', name); };
const errors = [], outside = [], NOON = new Date(2026, 11, 22, 12), LONG = 90000;
async function open(o = {}) {
  const ctx = await chromium.launchPersistentContext(mkdtempSync(join(work, 'p-')), { locale: 'fr-FR', serviceWorkers: 'block', acceptDownloads: true, viewport: { width: o.w || 390, height: 844 }, deviceScaleFactor: 2, colorScheme: o.scheme || 'dark', reducedMotion: o.calm ? 'reduce' : 'no-preference', timezoneId: 'Europe/Paris', locale: 'fr-FR' });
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
  if (await page.$('.sheet.on [data-go]')) { await page.waitForTimeout(350); await page.click('[data-go]'); await page.waitForFunction(() => document.querySelector('.sheet.on .who-card') || /Import (terminé|interrompu|annulé)|Rien n'a été importé/.test(document.querySelector('#toast').textContent), null, { timeout: LONG }); if (await page.$('.sheet.on .who-card')) { await page.waitForTimeout(350); for (const c of await page.$$('.sheet.on .who-card')) if (!(await c.$('input[type="radio"]:checked'))) await (await c.$('input[type="radio"]')).click(); await page.click('.sheet.on [data-go]'); } await toastIs(page, /Import (terminé|interrompu|annulé)|Rien n'a été importé/); }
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
// La 5.5 passe la base en v8, avec cinq magasins de plus (Netflix) ; la 5.7 en v9, avec trois autres (WhatsApp). Pour comparer à une base d'avant : vides, puis mis à part
const avant = s => { const o = JSON.parse(s); for (const k of ['nfw', 'nfs', 'nfr', 'nfl', 'nfacc', 'wam', 'wac', 'waacc']) { if (o[k] && o[k].length) return k + ' : pas vide'; delete o[k]; } delete o.version; return JSON.stringify(o); };
const six = () => [exportA(), exportB(), ...ytTakeout().parts, snapExports().exp1, tiktokExport1(), F.metaUnified()].map(save);
const setTheme = async (page, v) => { await settings(page); await page.click(`[data-theme-set="${v}"]`); await page.waitForTimeout(80); };
const seen = page => page.evaluate(() => ({ t: document.documentElement.dataset.theme, bg: getComputedStyle(document.body).backgroundColor, bar: document.querySelector('meta[name="theme-color"]').content, on: [...document.querySelectorAll('[data-theme-set].on')].map(b => b.dataset.themeSet + ':' + b.getAttribute('aria-pressed')).join() }));
// Fond du thème clair depuis la 5.4.0 : gris violacé très pâle, pour que les cartes blanches se détachent
const WHITE = 'rgb(243, 240, 248)', WHEX = '#f3f0f8', BLACK = 'rgb(0, 0, 0)';

// Chaque texte visible, contre le fond réellement peint derrière lui (transparences comprises). Rend ceux sous 4,5 (3 en grand)
const lowText = (page, where, sel = 'body') => page.evaluate(([where, sel]) => {
  const parse = c => { const m = c.match(/[\d.]+/g); return m ? [+m[0], +m[1], +m[2], m[3] === undefined ? 1 : +m[3]] : [0, 0, 0, 0]; };
  const over = (a, b) => [0, 1, 2].map(i => a[i] * a[3] + b[i] * (1 - a[3])).concat(1);
  const lum = c => { const [r, g, b] = c.map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const out = [], w = document.createTreeWalker(document.querySelector(sel), NodeFilter.SHOW_TEXT);
  while (w.nextNode()) {
    const e = w.currentNode.parentElement, t = w.currentNode.nodeValue.trim();
    if (!t || !e.getClientRects().length || /SCRIPT|STYLE|OPTION/.test(e.tagName) || e.closest('[disabled], .hidden, .bgk, .bgd')) continue;
    const cs = getComputedStyle(e); if (cs.visibility === 'hidden') continue;
    const chain = []; let op = 1; for (let p = e; p; p = p.parentElement) { const s = getComputedStyle(p); op *= +s.opacity; const b = parse(s.backgroundColor); if (b[3] > 0) { chain.push(b); if (b[3] === 1) break; } }
    if (op < 0.95) continue;
    let bg = [255, 0, 255, 1]; for (const b of chain.reverse()) bg = over(b, bg);
    const fg = over(parse(e.closest('svg') ? cs.fill : cs.color), bg), x = lum(fg.slice(0, 3)), y = lum(bg.slice(0, 3)), r = (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05), px = parseFloat(cs.fontSize), big = px >= 24 || (px >= 18.6 && +cs.fontWeight >= 700);
    if (r < (big ? 3 : 4.5) - 0.005) out.push(`${where} : ${t.slice(0, 40)} (${r.toFixed(2)}, ${e.className && e.className.baseVal === undefined ? e.className : e.tagName})`);
  }
  return [...new Set(out)];
}, [where, sel]);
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

/* ---------- 1. Une 5.3.0 remplie (six plateformes) ouverte avec la 5.3.1 : même base, tous les écrans s'affichent
   (le rendu était comparé au pixel près jusqu'à la 5.3.1 ; la 5.4.0 redessine tout : chiffres et boutons sont comparés dans e2e-540) ---------- */
const { ctx, page } = await (async () => { if (OLD) ROOT = V530; return open(); })();
{
  await importFiles(page, six());
  if (OLD) {
    const d0 = await raw(page), vides = []; let k = 0;
    ROOT = CUR; await page.reload(); await page.waitForSelector('#main .hero, #main .card'); await page.waitForTimeout(500); const t0 = await toastOf(page), d1 = await raw(page);
    await tour(page, async e => { k++; const t = await page.innerText('#main'); if (t.length < 60 || /undefined|NaN|\[object/.test(t)) vides.push(e); });
    check(`base de la 5.3.0 ouverte telle quelle : identique à l'octet près, aucun recalcul ; ${k} écrans affichés, aucun vide ni cassé`, () => { assert.equal(avant(d1), avant(d0)); assert.deepEqual([d0, d1].map(d => JSON.parse(d).version), [7, 9]); assert.ok(!/Calcul|incompl/.test(t0), t0); assert.deepEqual(vides, []); assert.ok(k >= 40, String(k)); });
  }
}

// La suite se fait à huit plateformes : la 5.3.0 ne connaissait ni Netflix ni WhatsApp
await importFiles(page, [save(N.archive(N.onlyProfile(N.household({ from: N.U(2025, 1, 1) }), 'Camille')))]); PLATS.push('netflix');
await importFiles(page, waPhone(waWorld()).map(save)); PLATS.push('whatsapp');

/* ---------- 2. Le réglage : sombre par défaut, clair, automatique ---------- */
{
  await settings(page); const s0 = await seen(page); await page.emulateMedia({ colorScheme: 'light' }); const s1 = await seen(page);
  await page.locator('#theme-card').scrollIntoViewIfNeeded(); const y0 = await page.$eval('#main', e => e.scrollTop);
  await page.click('[data-theme-set="light"]'); const s2 = await seen(page), y1 = await page.$eval('#main', e => e.scrollTop); await page.screenshot({ path: join(SHOTS, '150-reglage-theme.png') });
  await page.emulateMedia({ colorScheme: 'dark' }); const s3 = await seen(page); await page.click('[data-theme-set="auto"]'); const s4 = await seen(page); await page.emulateMedia({ colorScheme: 'light' }); await page.waitForTimeout(200); const s5 = await seen(page);
  check('thème : sombre au départ même sur un appareil en clair ; Clair appliqué sur place, sans faire bouger la page ; Automatique suit l\'appareil en direct', () => {
    assert.deepEqual(s0, { t: 'dark', bg: BLACK, bar: '#000000', on: 'dark:true' }); assert.deepEqual(s1, s0); assert.deepEqual(s2, { t: 'light', bg: WHITE, bar: WHEX, on: 'light:true' }); assert.equal(y1, y0);
    assert.equal(s3.bg, WHITE); assert.deepEqual([s4.t, s4.on], ['dark', 'auto:true']); assert.deepEqual([s5.t, s5.bg], ['light', WHITE]);
  });
  await page.click('[data-theme-set="light"]'); await page.emulateMedia({ colorScheme: 'dark' });
  // Rechargement : le thème est là avant que l'appli n'ait lu quoi que ce soit (app.js et le moteur bloqués)
  await page.route(/engine\.js|app\.js/, r => r.abort()); await page.reload().catch(() => {}); const early = await seen(page); await page.screenshot({ path: join(SHOTS, '151-premier-affichage.png') }); await page.unroute(/engine\.js|app\.js/);
  errors.length = 0; await page.reload(); await page.waitForSelector('#main .hero, #main .card');
  // Sauvegarde, restauration, « Tout effacer » : le thème n'y est pour rien
  await settings(page); const [dl] = await Promise.all([page.waitForEvent('download'), (async () => { await page.click('[data-act="backup"]'); await page.waitForSelector('.modal'); await page.click('.modal .btn.pri'); })()]), bk = join(work, 'clair.miroir'); await dl.saveAs(bk);
  const buf = readFileSync(bk), txt = buf.toString('latin1', 0, 300) + gunzipSync(buf.subarray(buf.indexOf(10, 18) + 1)).toString(); await idle(page); await setTheme(page, 'dark');
  await page.setInputFiles('#restore-file', bk); await page.waitForSelector('.modal'); await page.click('.modal [data-i="0"]'); await toastIs(page, /Restauration terminée/); await idle(page); const s6 = await seen(page);
  check('thème : présent dès le premier affichage, gardé après relance ; absent de la sauvegarde, inchangé par une restauration', () => { assert.deepEqual([early.t, early.bg], ['light', WHITE]); assert.ok(!/miroir-theme|"theme"/.test(txt)); assert.ok(txt.length > 50000); assert.equal(s6.t, 'dark'); });
}

/* ---------- 3. Thème clair sur tous les écrans : chaque texte lisible, rien d'oublié en noir ---------- */
{
  await setTheme(page, 'light'); const low = [], dark = []; let k = 0;
  // Surfaces restées sombres : grandes zones dont le fond peint est presque noir (hors voile derrière une fiche)
  const black = where => page.evaluate(w => [...document.querySelectorAll('body *')].filter(e => { if (!e.getClientRects().length || e.closest('.yearimg, .backdrop, .qr') || e.matches('.backdrop, .modal-wrap')) return false; const b = e.getBoundingClientRect(), c = getComputedStyle(e).backgroundColor.match(/[\d.]+/g).map(Number); return b.width * b.height > 1500 && (c[3] === undefined || c[3] > 0.5) && c[0] + c[1] + c[2] < 90; }).map(e => `${w} : ${e.id || e.className || e.tagName}`)
    // Dessins : une forme sans couleur est noire d'office, invisible sur fond noir mais pas sur fond blanc
    .concat([...document.querySelectorAll('svg:not(.qr) :is(path, circle, ellipse, rect, polygon)')].filter(e => { if (e.closest('.hidden, .qrbox') || !e.getClientRects().length || !e.closest('body')) return false; const b = e.getBoundingClientRect(), c = getComputedStyle(e); return b.width * b.height > 60 && c.fill === 'rgb(0, 0, 0)' && +c.fillOpacity > 0.3; }).map(e => `${w} : dessin noir ${e.outerHTML.slice(0, 60)}`)), where);
  const look = async (w, sel) => { k++; low.push(...await lowText(page, w, sel)); dark.push(...await black(w)); };
  await tour(page, async w => { await look(w); await page.screenshot({ path: join(SHOTS, `clair-${w}.png`), animations: 'disabled' }); });
  check(`thème clair, ${k} écrans des huit plateformes : chaque texte à 4,5 de contraste au moins (3 en grand), aucune surface restée noire`, () => { assert.deepEqual(low, []); assert.deepEqual(dark, []); assert.ok(k >= 50); });

  /* Fiches, questions, alertes, guide, sas, verrou */
  k = 0; const shot = async (n, sel) => { await page.waitForTimeout(450); await look(n, sel); await page.screenshot({ path: join(SHOTS, `clair-fiche-${n}.png`), animations: 'disabled' }); };
  await plat(page, 'instagram'); await go(page, 'relations'); await page.locator('#main .vrow').first().click(); await shot('personne', '.sheet.on'); await closeSheets(page);
  await page.click('#btn-search'); await shot('recherche', '.sheet.on'); await closeSheets(page);
  await go(page, 'accueil'); for (const a of ['compare', 'hist', 'bilan']) { const b = page.locator(`#main [data-act="${a}"]`).first(); if (await b.count()) { await b.click(); await page.waitForTimeout(500); await shot(a, '.sheet.on'); await closeSheets(page); } }
  await go(page, 'relations'); await page.locator('#main [data-act="labels"]').first().click(); await shot('etiquettes', '.sheet.on'); await closeSheets(page);
  await plat(page, 'youtube'); await page.locator('#main [data-act="bilan-img"]').first().click(); await page.waitForSelector('.yearimg'); await shot('image', '.sheet.on'); const img = await page.evaluate(async () => { const i = document.querySelector('.yearimg'), c = document.createElement('canvas'); await i.decode(); c.width = c.height = 4; const x = c.getContext('2d'); x.drawImage(i, 0, 0, 8, 8, 0, 0, 4, 4); return [...x.getImageData(0, 0, 1, 1).data]; }); await closeSheets(page);
  for (const [p, sel] of [['snapchat', '[data-scp]'], ['tiktok', '[data-ttp]'], ['facebook', '[data-fbp]'], ['messenger', '[data-msp]']]) { await plat(page, p); for (const v of ['accueil', 'relations', 'activite', 'anecdotes']) { await go(page, v); const b = page.locator('#main ' + sel).first(); if (await b.count() && await b.isVisible()) { await b.click(); await shot('personne-' + p, '.sheet.on'); await closeSheets(page); break; } } }
  await settings(page); await page.evaluate(() => { document.querySelectorAll('#main details').forEach(d => { d.open = true; }); }); await page.click('[data-act="advanced-on"]'); await page.waitForSelector('#main #tools'); await page.evaluate(() => { document.querySelectorAll('#main details').forEach(d => { d.open = true; }); }); await page.waitForTimeout(500); await look('réglages'); await page.screenshot({ path: join(SHOTS, 'clair-reglages.png'), fullPage: false });
  for (const [id, n] of [['#import-card', 'import'], ['#theme-card', 'theme'], ['#share-card', 'partage'], ['.no-touch', 'bas']]) { await page.locator(id).scrollIntoViewIfNeeded(); await page.screenshot({ path: join(SHOTS, `clair-reglages-${n}.png`) }); }
  await page.click('[data-act="structure"]'); await shot('structure', '.sheet.on'); await closeSheets(page);
  await page.click('[data-act="wipe"]'); await shot('question', '.modal'); await page.click('.modal [data-i="1"]');
  await page.click('[data-act="guide"]'); await shot('guide', '#guide'); await page.click('[data-guide-next]'); await shot('guide-2', '#guide'); await page.click('[data-guide-skip]').catch(() => {}); await page.evaluate(() => { const g = document.querySelector('#guide'); if (g) g.remove(); });
  await page.click('[data-act="sas"]'); await shot('sas', '#sas'); await page.locator('#sas .btn').last().click();
  await settings(page); await page.setInputFiles('#file', [save(igHtmlOnly())]); await page.waitForSelector('.sheet.fmt-alert'); await shot('format', '.sheet.fmt-alert'); await page.click('[data-fmt-stop]'); await idle(page); await shot('refus', '#main');
  await settings(page); await page.setInputFiles('#file', [save(exportA3())]); await page.waitForSelector('.sheet.on [data-go]'); await shot('plan', '.sheet.on'); await page.click('[data-cancel]'); await toastIs(page, /Import annulé/); await idle(page);
  await page.click('#btn-discreet'); await shot('discret', '#top'); await page.click('#btn-discreet');
  check(`thème clair, ${k} fiches, questions et alertes : textes lisibles, aucune surface noire ; l'image à partager reste sur fond noir`, () => { assert.deepEqual(low, []); assert.deepEqual(dark, []); assert.ok(k >= 18, String(k)); assert.deepEqual(img, [0, 0, 0, 255]); });

  // Verrou : clair avant que la base ne soit lue
  await settings(page); await page.click('[data-act="pin-on"]'); await page.waitForSelector('.pin'); await page.keyboard.type('1234'); await page.keyboard.press('Enter'); await page.waitForTimeout(250); await page.keyboard.type('1234'); await toastIs(page, /Code activé/);
  await page.reload(); await page.waitForSelector('.pin'); await noToast(page); const pin = await page.evaluate(() => [getComputedStyle(document.querySelector('.pin')).backgroundColor, document.querySelector('.mirror stop:last-child') && getComputedStyle(document.querySelector('.mirror stop:last-child')).stopColor]); await look('verrou', '.pin'); assert.deepEqual(dark, []); await page.screenshot({ path: join(SHOTS, 'clair-verrou.png') });
  // Aucun clin d'œil par-dessus le verrou : ni impatience, ni Konami, ni réseau coupé
  for (let i = 0; i < 6; i++) await page.click('#pin-t'); for (const q of ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a']) await page.keyboard.press(q); await ctx.setOffline(true); await page.waitForTimeout(200); await ctx.setOffline(false); const quiet = [await toastOf(page), await page.evaluate(() => document.documentElement.className)];
  await page.keyboard.type('1234'); await page.waitForSelector('#main .hero, #main .card'); await settings(page); await page.click('[data-act="pin-off"]'); await page.waitForSelector('.pin'); await page.keyboard.type('1234'); await toastIs(page, /Code retiré/);
  check('écran de verrouillage en clair dès l\'ouverture, sans aucun clin d\'œil', () => { assert.deepEqual(pin, [WHITE, WHITE]); assert.deepEqual(low, []); assert.deepEqual(quiet, ['', '']); });
}

/* ---------- 4. Dépôt de fichiers et code de Miroir : un vrai glisser-déposer du navigateur ---------- */
{
  await setTheme(page, 'dark'); const cdp = await ctx.newCDPSession(page);
  const drag = async (files, drop = true) => { const data = { items: [], files, dragOperationsMask: 1 }, at = { x: 195, y: 500 }; for (const type of ['dragEnter', 'dragOver', 'dragOver']) await cdp.send('Input.dispatchDragEvent', { type, ...at, data }); const c = await page.evaluate(() => document.body.classList.contains('drag')); if (drop) await cdp.send('Input.dispatchDragEvent', { type: 'drop', ...at, data }); return c; };
  await settings(page); const d0 = await raw(page), zip = save({ name: 'miroir-main.zip', buf: makeZip(['engine.js', 'app.js', 'sw.js', 'eggs.js', 'index.html', 'manifest.webmanifest'].map(f => ['miroir-main/' + f, readFileSync(join(CUR, f), 'utf8')])) });
  const res = {};
  for (const [n, L] of [['script', [join(CUR, 'eggs.js')]], ['page', [join(CUR, 'index.html')]], ['zip', [zip]], ['tous', ['app.js', 'engine.js', 'style.css', 'theme.js'].map(f => join(CUR, f))]]) {
    await noToast(page); const mask = await drag(L, false); if (n === 'zip') { await setTheme(page, 'light'); await drag(L, false); await page.screenshot({ path: join(SHOTS, '152-depot.png') }); await setTheme(page, 'dark'); } await drag(L); await toastIs(page, /Rien n'a été importé/); await idle(page); res[n] = [mask, await page.innerText('#import-card'), await page.$('.fmt-alert')];
  }
  await page.locator('#import-card .res.err').first().scrollIntoViewIfNeeded(); await page.screenshot({ path: join(SHOTS, '152-mise-en-abyme.png') }); const d1 = await raw(page);
  check('code de Miroir déposé (script, page, ZIP de GitHub, plusieurs fichiers) : refusé avec la phrase, rien d\'écrit, sans alerte de format', () => {
    for (const [n, [mask, t, al]] of Object.entries(res)) { assert.ok(mask, n); assert.match(t, /C'est le code de Miroir, pas une archive de tes données\. Rien n'en a été importé\./, n); assert.match(t, /Mise en abyme détectée\. Un miroir face à un miroir, ça finit mal\./, n); assert.ok(!/rapport de structure \(anonyme\) pour signaler/.test(t.split('Mise en abyme')[1].slice(0, 200)), n); assert.equal(al, null, n); }
    assert.equal(res.tous[1].split('Mise en abyme').length, 2); assert.equal(res.tous[1].split('le code de Miroir').length, 5);
    assert.equal(d1, d0);
  });
  await noToast(page); await page.setInputFiles('#file', [join(CUR, 'index.html')]); await toastIs(page, /Rien n'a été importé/); await idle(page); const btn = await page.innerText('#import-card');
  // Mélangé à une vraie archive : seule l'archive entre
  await noToast(page); await drag([join(CUR, 'app.js'), save(exportA3())]); await page.waitForSelector('.sheet.on [data-go]'); await page.waitForTimeout(350); const busy = await drag([zip], false); await page.click('[data-go]'); await toastIs(page, /Import terminé/); await idle(page); const mix = await page.innerText('#import-card'), d2 = JSON.parse(await raw(page));
  check('par le bouton : même refus ; mélangé à une vraie archive déposée : seule l\'archive est importée ; dépôt impossible pendant une question', () => { assert.match(btn, /Mise en abyme/); assert.match(mix, /@test_public/); assert.match(mix, /Mise en abyme/); assert.equal(busy, false); assert.equal(d2.imports.length, JSON.parse(d0).imports.length + 1); });
  // Une fiche ouverte : le dépôt ne fait rien, et surtout le navigateur ne quitte pas Miroir
  await page.click('#btn-search'); await page.waitForTimeout(400); const u0 = page.url(), no = await drag([zip]); await page.waitForTimeout(500); const still = [page.url(), await page.$('.sheet.on') !== null]; await closeSheets(page);
  await settings(page); await noToast(page); await drag([join(CUR, 'tests')]); await page.waitForTimeout(400); const dir = await toastOf(page);
  const bk = join(HERE, 'sauvegardes', 'miroir-5.2.3.miroir'); await drag([bk]); await page.waitForSelector('.modal'); const ask = await page.innerText('.modal'); await page.click('.modal [data-i="1"]'); const d3 = JSON.parse(await raw(page));
  await page.click('[data-act="structure"]'); await page.waitForTimeout(400); await drag([save(exportB())]); await page.waitForSelector('#st-pre'); const st = await page.innerText('#st-pre'); await closeSheets(page);
  check('dépôt : fiche ouverte, rien ne se passe et Miroir reste là ; dossier expliqué ; .miroir : confirmation avant de remplacer ; rapport de structure', () => { assert.equal(no, false); assert.deepEqual(still, [u0, true]); assert.match(dir, /C'est un dossier/); assert.match(ask, /Ce que contient ce fichier/); assert.equal(JSON.stringify(d3), JSON.stringify(d2)); assert.match(st, /followers/); });
}

/* ---------- 5. Clins d'œil ---------- */
{
  await settings(page); const box = async (sel, q) => { await page.fill(sel, ''); await page.waitForTimeout(520); await page.click(sel); await page.keyboard.type(q); await page.waitForTimeout(650); return page.evaluate(s => { const i = document.querySelector(s), e = i.closest('label').nextElementSibling; return e && e.classList.contains('egg') ? e.textContent : null; }, sel); };
  await plat(page, 'messenger'); await page.click('#btn-search'); await page.waitForSelector('#mssq'); await page.waitForTimeout(350); const S = '#mssq', got = {};
  for (const q of ['admin', 'sudo rm -rf /', 'zuckerberg', '42', '404', 'ping', '1970', 'kayak', 'administration', 'sudoku']) got[q] = await box(S, q);
  const nuit = await box(S, 'nuit'), hits = await page.locator('.sheet.on [data-msconv], .sheet.on [data-msp]').count(), n0 = await page.$eval(S, i => i.value);
  await box(S, '42'); await page.screenshot({ path: join(SHOTS, '153-recherche-42.png') });
  check('recherche : chaque réplique sous le champ, jamais pour un mot ordinaire ; les vrais résultats restent affichés', () => {
    assert.match(got.admin, /^Bien essayé, mais non\.$/); assert.match(got['sudo rm -rf /'], /sudoers/); assert.match(got.zuckerberg, /Il ne peut pas te voir ici/); assert.match(got['42'], /grande question/); assert.match(got['404'], /première fois/); assert.match(got.ping, /Pong/); assert.match(got['1970'], /dates perdues/); assert.match(got.kayak, /Palindrome/); assert.deepEqual([got.administration, got.sudoku, nuit], [null, null, null]); assert.ok(hits >= 1); assert.equal(n0, 'nuit');
  });
  const geo = () => page.evaluate(() => { const b = document.querySelector('#nav').getBoundingClientRect(); return [Math.round(b.left), Math.round(b.top), Math.round(b.width), document.body.classList.contains('roll')]; });
  const g0 = await geo(); await page.fill(S, ''); await page.click(S); await page.keyboard.type('do a barrel roll'); await page.waitForSelector('body.roll'); await page.waitForTimeout(250); const turn = await page.evaluate(() => getComputedStyle(document.body).transform); await page.screenshot({ path: join(SHOTS, '154-tonneau.png') }); await page.waitForSelector('body:not(.roll)'); const g1 = await geo(), rl = await page.textContent('.sheet.on .egg');
  const rio = await box(S, 'riorim'), fl = await page.evaluate(() => [document.body.classList.contains('flip'), getComputedStyle(document.querySelector('.sheet.on .body')).transform]); await page.screenshot({ path: join(SHOTS, '155-riorim.png') }); await page.click('[data-flip-off]'); const fl2 = await page.evaluate(() => document.body.classList.contains('flip'));
  const kon = await box(S, 'konami'), re = await page.evaluate(() => [document.documentElement.classList.contains('retro'), getComputedStyle(document.body).backgroundColor]); await page.screenshot({ path: join(SHOTS, '156-terminal-recherche.png') });
  check('« do a barrel roll » : la page tourne et revient exactement à sa place ; « riorim » retourne le reflet ; « konami » marche aussi sur téléphone', () => { assert.match(turn, /^matrix\(/); assert.notEqual(turn, 'matrix(1, 0, 0, 1, 0, 0)'); assert.deepEqual(g1, g0); assert.match(rl, /360°/); assert.match(rio, /mon nom/); assert.deepEqual(fl, [true, 'matrix(-1, 0, 0, 1, 0, 0)']); assert.equal(fl2, false); assert.match(kon, /\+30 vies/); assert.deepEqual(re, [true, BLACK]); });
  await closeSheets(page); await page.waitForSelector('html:not(.retro)', { timeout: 15000 });

  // Konami au clavier, par-dessus le thème clair, dix secondes, puis retour exact
  const code = async () => { for (const q of ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a']) await page.keyboard.press(q); };
  await setTheme(page, 'light'); await plat(page, 'instagram'); await page.evaluate(() => document.activeElement.blur()); const v0 = await page.innerText('#main'); await noToast(page); await code(); const k1 = [await toastOf(page), await seen(page)]; await page.waitForTimeout(350); const lowR = await lowText(page, 'terminal'); await page.screenshot({ path: join(SHOTS, '157-konami.png') }); const over = await page.$eval('#main', e => e.scrollWidth - e.clientWidth); await page.waitForSelector('html:not(.retro)', { timeout: 12000 }); const k2 = await seen(page), v1 = await page.innerText('#main');
  await page.click('#btn-search'); await page.waitForTimeout(400); await page.click('.sheet.on input'); await code(); const inField = await page.evaluate(() => document.documentElement.className); await closeSheets(page);
  check('code Konami au clavier : terminal vert lisible, même depuis le thème clair, puis retour exact ; rien quand tu écris dans un champ', () => { assert.match(k1[0], /\+30 vies\. Malheureusement, ça n'annule pas les messages envoyés à 3 h du matin\./); assert.deepEqual([k1[1].bg, k1[1].bar], [BLACK, '#000000']); assert.deepEqual(lowR, []); assert.equal(over, 0); assert.deepEqual([k2.t, k2.bg, k2.bar], ['light', WHITE, WHEX]); assert.equal(v1, v0); assert.equal(inField, ''); });

  // Interrupteur et flashbang (heure figée : 12 h, puis 0 h 30)
  await setTheme(page, 'dark'); await page.clock.setFixedTime(new Date(2026, 11, 23, 9)); await page.reload(); await page.waitForSelector('#main .hero, #main .card'); await settings(page); const sw = []; for (let i = 0; i < 5; i++) { await page.click(`[data-theme-set="${i % 2 ? 'dark' : 'light'}"]`); sw.push(await toastOf(page)); } await page.screenshot({ path: join(SHOTS, '158-ampoule.png') });
  await setTheme(page, 'dark'); await page.clock.setFixedTime(new Date(2026, 11, 24, 0, 30)); await page.reload(); await page.waitForSelector('#main .hero, #main .card'); await settings(page); await page.emulateMedia({ colorScheme: 'light' }); await page.click('[data-theme-set="auto"]'); const fa = [await toastOf(page)]; await page.click('[data-theme-set="dark"]'); await page.click('[data-theme-set="light"]'); fa.push(await toastOf(page)); await noToast(page); await page.clock.setFixedTime(new Date(2026, 11, 24, 0, 40)); await page.click('[data-theme-set="dark"]'); await page.click('[data-theme-set="light"]'); fa.push(await toastOf(page)); await page.click('[data-theme-set="dark"]'); await page.emulateMedia({ colorScheme: 'dark' });
  check('thème basculé cinq fois : l\'ampoule ; clair choisi après minuit : flashbang, une seule fois, jamais en automatique', () => { assert.deepEqual(sw, ['', '', '', '', 'Tu vas finir par griller l\'ampoule.']); assert.deepEqual(fa, ['', 'Mode flashbang activé.', '']); });

  // « Ne pas cliquer »
  await page.clock.setFixedTime(NOON); await settings(page); const nb = page.locator('[data-egg="non"]'), out = page.locator('.no-touch .quip'), d0 = await raw(page); await nb.scrollIntoViewIfNeeded();
  const far = await page.evaluate(() => { const a = document.querySelector('[data-act="wipe"]').getBoundingClientRect(), b = document.querySelector('[data-egg="non"]').getBoundingClientRect(); return b.top - a.bottom; });
  await nb.click(); const n1 = await out.textContent(); await page.screenshot({ path: join(SHOTS, '159-ne-pas-cliquer.png') }); await nb.click(); const n2 = await out.textContent(); await nb.click(); const seq = []; for (let i = 0; i < 48; i++) { const t = await page.evaluate(() => { const b = document.querySelector('#boom'); return b ? (b.classList.contains('off') ? 'noir' : b.textContent) : 'fin'; }); if (seq[seq.length - 1] !== t) seq.push(t); if (t === 'fin') break; await page.waitForTimeout(90); }
  const n3 = [await out.textContent(), await toastOf(page)], d1 = await raw(page); for (let i = 0; i < 3; i++) await nb.click(); await page.waitForSelector('#boom'); await page.click('#boom'); const stop = [await page.$('#boom'), await out.textContent()];
  check('« Ne pas cliquer » : loin de « Tout effacer », deux avertissements, 3, 2, 1, écran noir, puis la vérité ; un appui arrête tout ; base intacte', () => { assert.ok(far > 120, String(far)); assert.deepEqual([n1, n2], ['J\'avais dit de ne pas cliquer.', 'Dernier avertissement.']); assert.deepEqual(seq, ['3', '2', '1', 'noir', 'fin']); assert.deepEqual(n3, ['Non, je rigole, tes données n\'ont pas bougé.', 'Non, je rigole, tes données n\'ont pas bougé.']); assert.equal(d1, d0); assert.deepEqual(stop, [null, 'Non, je rigole, tes données n\'ont pas bougé.']); });

  // Impatience, pendant un import seulement
  await settings(page); const five = async sel => { for (let i = 0; i < 5; i++) await page.locator(sel).first().click({ force: true, noWaitAfter: true }); }; await five('#import-card h2'); const calm = await toastOf(page);
  await page.evaluate(() => { window.__lag = 4000; }); await page.setInputFiles('#file', [save(exportB())]); await page.waitForSelector('.prog'); await five('#import-card h2'); const imp = await toastOf(page); await page.screenshot({ path: join(SHOTS, '160-impatience.png') }); await noToast(page); const bx = await page.locator('#import-card [data-act="pick"]').boundingBox(); for (let i = 0; i < 5; i++) await page.mouse.click(bx.x + 20, bx.y + 20); const imp2 = await toastOf(page); await noToast(page); await page.evaluate(() => { const b = document.querySelector('[data-egg="non"]'); b.click(); }); const nob = await toastOf(page); await page.waitForSelector('.sheet.on [data-go]'); await page.waitForTimeout(350); await noToast(page); await five('.sheet.on .head h2'); const askQ = await toastOf(page); await page.click('[data-cancel]'); await toastIs(page, /Import annulé/); await idle(page);
  await settings(page); await page.click('[data-act="backup"]'); await page.waitForSelector('.modal'); const dlp = page.waitForEvent('download'); await page.click('.modal .btn.pri'); await page.waitForSelector('.prog'); await noToast(page); await five('#import-card h2'); const bkT = await toastOf(page); await dlp; await idle(page); await page.evaluate(() => { window.__lag = 0; });
  check('impatience : cinq appuis pendant un import, y compris sur le bouton grisé ; rien au repos, sur une question ni pendant une sauvegarde', () => { const L = 'Ça ne va pas aller plus vite en cliquant plus fort.'; assert.deepEqual([calm, imp, imp2, askQ, bkT], ['', L, L, '', '']); assert.match(nob, /déjà en cours/); });

  // Réseau coupé : une fois
  await settings(page); await noToast(page); await ctx.setOffline(true); await toastIs(page, /Réseau coupé\. Différence constatée : aucune\./, 5000); await ctx.setOffline(false); await noToast(page); await ctx.setOffline(true); await page.waitForTimeout(300); const again = await toastOf(page); await ctx.setOffline(false);
  // Heures et dates : nuit blanche, vendredi 13, 1er avril, sur les huit accueils
  const homes = {}; for (const [n, t] of [['nuit', new Date(2026, 11, 23, 3, 30)], ['v13', new Date(2026, 10, 13, 12)], ['midi', NOON]]) { await page.clock.setFixedTime(t); homes[n] = []; for (const p of PLATS) { await plat(page, p); homes[n].push((await page.locator('.quip.home').allInnerTexts()).map(t => t.replace(/[\u00a0\u202f]/g, ' '))); } if (n === 'nuit') await page.screenshot({ path: join(SHOTS, '161-toujours-debout.png') }); }
  await page.clock.setFixedTime(new Date(2027, 3, 1, 12)); await go(page, 'relations'); const av = await page.evaluate(() => [document.body.classList.contains('avril'), getComputedStyle(document.querySelector('.brand svg')).transform]); await page.clock.setFixedTime(NOON); await go(page, 'accueil'); const av2 = await page.evaluate(() => document.body.classList.contains('avril'));
  check('réseau coupé : dit une fois ; nuit blanche et vendredi 13 sur les huit accueils, constats habituels le reste du temps ; 1er avril discret et passager', () => { assert.equal(again, ''); for (const L of homes.nuit) assert.deepEqual(L, ['Toujours debout ?']); for (const L of homes.v13) assert.deepEqual(L, ['Vendredi 13. Évite juste de me casser.']); assert.ok(!/debout|Vendredi/.test(JSON.stringify(homes.midi))); assert.deepEqual(av, [true, 'matrix(-1, 0, 0, 1, 0, 0)']); assert.equal(av2, false); });
}
await ctx.close();

/* ---------- 6. Moins d'animations, compte rond, écran large ---------- */
{
  const { ctx: c, page: p } = await open({ calm: true, scheme: 'light', w: 1280 });
  await p.evaluate(() => self.miroirTheme.set('light')); const w0 = await lowText(p, 'bienvenue'), sv = await p.$$eval('.welcome .mirror path, .welcome .mirror circle', L => L.filter(e => getComputedStyle(e).fill === 'rgb(0, 0, 0)').length); await p.screenshot({ path: join(SHOTS, 'clair-bienvenue.png') }); await p.evaluate(() => self.miroirTheme.set('dark'));
  check('écran de bienvenue en clair : lisible, dessin sans tache noire', () => { assert.deepEqual(w0, []); assert.equal(sv, 0); });
  const T = Math.floor(NOON.getTime() / 1000);
  const fol = Array.from({ length: 1024 }, (_, i) => ({ title: '', media_list_data: [], string_list_data: [{ href: 'https://www.instagram.com/abonne_' + i, value: 'abonne_' + i, timestamp: T - 3e7 + i }] }));
  await importFiles(p, [save({ name: 'instagram-rond-2026-12-20-aa.zip', buf: makeZip([['connections/followers_and_following/followers_1.json', JSON.stringify(fol)], ['connections/followers_and_following/following.json', JSON.stringify({ relationships_following: [] })]]) })]);
  await p.click('#nav [data-v="accueil"]'); await p.waitForSelector('.hero .big'); const q = (await p.innerText('.quip.home')).replace(/[\u202f\u00a0]/g, ' '); await p.screenshot({ path: join(SHOTS, '162-compte-rond.png') });
  await p.click('#btn-search'); await p.waitForTimeout(400); await p.click('.sheet.on input'); await p.keyboard.type('do a barrel roll'); await p.waitForSelector('.egg'); const still = await p.evaluate(() => [document.body.classList.contains('roll'), document.querySelector('.egg').textContent]); await closeSheets(p); await p.click('#btn-settings'); const pc = await p.isVisible('.drop-zone .pc');
  check('1 024 abonnés : le compte rond ; appareil qui demande moins d\'animations : la page ne bouge pas, la phrase le dit ; dépôt annoncé sur ordinateur', () => { assert.equal(q, '1 024. Un compte rond, vu d\'une machine.'); assert.equal(still[0], false); assert.match(still[1], /aucune différence/); assert.ok(pc); });
  await c.close();
}

/* ---------- 7. Les sauvegardes figées de chaque version : même base qu'avec la 5.3.0 ---------- */
if (OLD) {
  const files = readdirSync(join(HERE, 'sauvegardes')).filter(x => /\.miroir$/.test(x) && !/-5\.[5-9]\./.test(x)).sort(), diff = []; // à partir de la 5.5.0, une sauvegarde contient Netflix : comparée à la 5.5.0 par tests/figees.mjs
  const by = async (root, f) => {
    ROOT = root; const c = await chromium.launchPersistentContext(mkdtempSync(join(work, 's-')), { locale: 'fr-FR', serviceWorkers: 'block' }), p = c.pages()[0]; await p.goto(URL0); await p.waitForTimeout(200);
    const err = await p.evaluate(b => new Promise(res => { const w = new Worker(URL.createObjectURL(new Blob(['(' + engineMain + ')([' + self.MIROIR_MODULES.join(',') + '])'], { type: 'text/javascript' }))); w.onmessage = e => { if (e.data.type === 'ask') w.postMessage({ type: 'answer', id: e.data.id, value: true }); if (e.data.type === 'done' || e.data.type === 'error') { w.terminate(); res(e.data.type === 'error' ? e.data.message : ''); } }; w.postMessage({ type: 'restore', file: new File([Uint8Array.from(atob(b), x => x.charCodeAt(0))], 'a.miroir'), password: '' }); }), readFileSync(join(HERE, 'sauvegardes', f)).toString('base64'));
    const d = await raw(p); await c.close(); return { err, d };
  };
  for (const f of files) { const a = await by(V530, f), b = await by(CUR, f); if (a.err || b.err || avant(a.d) !== avant(b.d)) diff.push([f, a.err, b.err]); }
  ROOT = CUR;
  check(`${files.length} sauvegardes figées (${files[0].match(/\d+\.\d+\.\d+/)[0]} à ${files[files.length - 1].match(/\d+\.\d+\.\d+/)[0]}) : chacune donne la même base, à l'octet près, qu'avec la 5.3.0`, () => { assert.deepEqual(diff, []); assert.ok(files.length >= 16); });
}
server.close();
check('5.3.1 : aucune requête hors du site, aucune erreur JavaScript', () => { assert.deepEqual(outside, []); assert.deepEqual(errors.filter(e => !/favicon|Failed to load resource|ERR_INTERNET_DISCONNECTED/.test(e)), []); });
