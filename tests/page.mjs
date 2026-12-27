// Outillage commun des tests dans Chromium (depuis la 5.4.1) : serveur local, navigateur neuf à chaque ouverture, imports, navigation,
// contrastes. bench(nom) rend tout ce qu'il faut à une suite ; bench(nom, dossier) teste une autre version de l'appli. Troisième argument : { seul: true },
// un serveur à elle, pour écouter chaque demande (B.server).
import { writeFileSync, mkdtempSync, mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import * as F from './fixtures-meta.mjs';
import { exportA, exportB } from './fixtures.mjs';
import { ytTakeout } from './fixtures-yt.mjs';
import { snapExports } from './fixtures-snap.mjs';
import { tiktokExport1 } from './fixtures-tt.mjs';
import * as N from './fixtures-nf.mjs';
import * as WA from './fixtures-wa.mjs';
import * as DC from './fixtures-dc.mjs';
import { chromium } from './navigateur.mjs';
import { serve } from './serveur.mjs';

// « Passer » est écrit dans la base : une page rechargée avant remontrerait le guide, à juste titre
export const guideVu = page => page.waitForFunction(() => new Promise(res => { const q = indexedDB.open('miroir'); q.onsuccess = () => { const db = q.result, g = db.transaction('kv').objectStore('kv').get('guideSeen'); g.onsuccess = () => { db.close(); res(!!g.result); }; }; }));
export async function bench(tag, dir, so) {
  const CUR = resolve(new URL('..', import.meta.url).pathname), HERE = resolve(new URL('.', import.meta.url).pathname), ROOT = dir ? resolve(dir) : CUR, SEUL = new RegExp(tag).test(process.argv[1] || '');
  const SHOTS = (SEUL ? process.argv[2] : process.argv[14]) || join(tmpdir(), 'miroir-shots');
  mkdirSync(SHOTS, { recursive: true });
  const srv = await serve({ root: ROOT }, so), URL0 = srv.url, work = mkdtempSync(join(tmpdir(), `miroir-${tag}-`));
  const save = f => { const p = join(mkdtempSync(join(work, 'f-')), f.name); writeFileSync(p, f.buf); return p; };
  const check = (name, fn) => { fn(); console.log('ok', name); };
  const errors = [], outside = [], NOON = new Date(2026, 11, 22, 12), LONG = +process.env.MIROIR_ATTENTE || 90000; // MIROIR_ATTENTE : attente maximale en ms, pour échouer vite en mettant un test au point
  async function open(o = {}) {
    const ctx = await chromium.launchPersistentContext(mkdtempSync(join(work, 'p-')), { serviceWorkers: o.sw ? 'allow' : 'block', acceptDownloads: true, viewport: { width: o.w || 390, height: o.h || 844 }, deviceScaleFactor: o.dpr || 2, hasTouch: !!o.touch, colorScheme: o.scheme || 'dark', reducedMotion: o.calm ? 'reduce' : 'no-preference', timezoneId: 'Europe/Paris', locale: o.locale || 'fr-FR' });
    if (o.sas) await ctx.addInitScript(() => { window.__sas = true; });
    await ctx.addInitScript(() => {
      if (!window.__sas) try { localStorage.setItem('miroir-sas', 'test'); } catch (_) { /* ignoré */ }
      // Fil d'arrière-plan retardé à la demande : le temps de cliquer pendant un import
      const W = window.Worker; window.Worker = class extends W { postMessage(m, t) { if (window.__lag && m && m.type) setTimeout(() => super.postMessage(m), window.__lag); else super.postMessage(m, t); } };
      let s = 7; Math.random = () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; // anecdotes dans le même ordre d'une version à l'autre
    });
    const page = ctx.pages()[0] || await ctx.newPage(); if (process.env.MIROIR_ATTENTE) page.setDefaultTimeout(LONG);
    page.on('pageerror', e => errors.push(String(e.stack || e)));
    page.on('console', m => { if (m.type() === 'error' || /Interface du module ignorée/.test(m.text())) errors.push(m.text()); }); // une plateforme qui ne démarre pas ne fait qu'un avertissement dans l'appli
    page.on('request', q => { if (!q.url().startsWith(URL0) && !/^(blob|data):/.test(q.url())) outside.push(q.url()); });
    if (o.at !== 0) await page.clock.setFixedTime(o.at || NOON); // 0 : la vraie horloge, pour les mesures
    if (o.init) await ctx.addInitScript(o.init);
    await page.goto(URL0); if (o.first) return { ctx, page };
    await page.waitForSelector('#guide'); if (!o.guide) { await page.click('[data-guide-skip]'); await guideVu(page); }
    return { ctx, page };
  }
  const toastIs = (page, re, ms = LONG) => page.waitForFunction(r => new RegExp(r).test((document.querySelector('#toast') || {}).textContent || ''), re.source, { timeout: ms });
  const noToast = page => page.evaluate(() => { document.querySelector('#toast').innerHTML = ''; });
  const toastOf = page => page.textContent('#toast');
  // Tâche finie et écran redessiné : en mode avancé, les Réglages se réaffichent un court instant après le message
  const idle = page => page.waitForFunction(() => document.querySelector('#iprog').classList.contains('hidden') && !document.querySelector('#import-card .prog'));
  const closeSheets = async page => { for (let i = 0; i < 10; i++) { const more = await page.evaluate(() => { const L = document.querySelectorAll('.sheet.on [data-close]'); if (L.length) L[L.length - 1].click(); return L.length; }); if (!more) break; await page.waitForTimeout(380); } };
  async function settings(page) { await closeSheets(page); await page.click('#btn-settings'); await page.waitForSelector('#theme-card, #import-card'); await page.waitForFunction(() => { const b = document.querySelector('#store'); return !b || !/…$/.test(b.textContent); }); await noToast(page); } // la place occupée arrive après le reste, et pousse ce qui la suit
  async function importFiles(page, files, o = {}) {
    const done = async () => !(await page.$('.sheet.on [data-go]'));
    await settings(page); await page.setInputFiles('#file', files);
    await page.waitForFunction(() => document.querySelector('.sheet.on [data-go]') || /Import (terminé|interrompu|annulé)|Rien n'a été importé/.test(document.querySelector('#toast').textContent), null, { timeout: LONG });
    // Fiches posées avant l'import (période d'Instagram, profils de Netflix, « Qui es-tu ? » de WhatsApp) : tout accepter. WhatsApp : le nom deviné, sinon le premier ; Netflix : tous les profils, sauf choix contraire (o.profils : leurs noms)
    for (let k = 0; k < 3 && !(await done()); k++) {
      await page.waitForTimeout(350);
      if (await page.$('.sheet.on [data-all]')) { if (o.profils) for (const l of await page.$$('.sheet.on .picks label:not(.all)')) { const t = (await l.innerText()).split('\n')[0], c = await l.$('input'); if ((await c.isChecked()) !== o.profils.includes(t)) await c.click(); } else if (!(await page.isChecked('.sheet.on [data-all]'))) await page.click('.sheet.on [data-all]'); }
      for (const c of await page.$$('.sheet.on .who-card')) if (!(await c.$('input[type="radio"]:checked'))) await (await c.$('input[type="radio"]')).click();
      await page.click('.sheet.on [data-go]'); await page.waitForTimeout(400);
      await page.waitForFunction(() => document.querySelector('.sheet.on [data-go]') || /Import (terminé|interrompu|annulé)|Rien n'a été importé/.test(document.querySelector('#toast').textContent), null, { timeout: LONG });
    }
    await idle(page); return page.innerText('#import-card');
  }
  const PLATS = ['instagram', 'youtube', 'snapchat', 'tiktok', 'facebook', 'messenger', 'whatsapp', 'netflix', 'discord'], VIEWS = ['accueil', 'relations', 'activite', 'anecdotes'];
  async function plat(page, id) { await closeSheets(page); await page.click('#nav [data-v="accueil"]'); await page.click('#btn-plat'); await page.waitForSelector(`.sheet.on [data-plat="${id}"]`); await page.waitForTimeout(350); await page.click(`.sheet.on [data-plat="${id}"]`); await page.waitForTimeout(450); if (await page.evaluate(() => document.body.dataset.plat) !== id) throw new Error(id + ' : pas de données, l\'écran n\'a pas changé'); }
  const go = async (page, v) => { await page.click(`#nav [data-v="${v}"]`); await page.waitForTimeout(250); };
  const raw = page => page.evaluate(async () => {
    const db = await new Promise((res, rej) => { const r = indexedDB.open('miroir'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }), o = { version: db.version };
    for (const s of [...db.objectStoreNames]) o[s] = (await new Promise(res => { const q = db.transaction(s).objectStore(s).getAll(); q.onsuccess = () => res(q.result); })).filter(r => !(s === 'kv' && /^(ui|lastBackup|guideSeen|persist)/.test(r.k)));
    db.close();
    return JSON.stringify(o, (k, v) => (k === 'at' ? 0 : v && v.buffer ? [...v] : v));
  });
  // « Ce jour-là » de YouTube : la fabrique y met une entrée au jour même. Jour fixe, celui de tests/references/, pour ne pas dépendre de la date du test
  const JOUR = new Date(2026, 11, 24, 12), six = () => [exportA(), exportB(), ...ytTakeout(JOUR).parts, snapExports().exp1, tiktokExport1(), F.metaUnified()].map(save), seven = () => [...six(), save(N.archive(N.household({ from: N.U(2024, 9, 1) })))], eight = () => [...seven(), ...WA.phone().map(save)], nine = () => [...eight(), save(DC.archive(DC.world()))];
  const setTheme = async (page, v) => { await settings(page); await page.click(`[data-theme-set="${v}"]`); await page.waitForTimeout(80); };
  const seen = page => page.evaluate(() => ({ t: document.documentElement.dataset.theme, bg: getComputedStyle(document.body).backgroundColor, bar: document.querySelector('meta[name="theme-color"]').content, on: [...document.querySelectorAll('[data-theme-set].on')].map(b => b.dataset.themeSet + ':' + b.getAttribute('aria-pressed')).join() }));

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
  // Ligne qui commence par une ponctuation : il manquait une espace insécable
  const loose = (page, where, sel = '#main') => page.evaluate(([where, sel]) => {
    const out = new Set(), w = document.createTreeWalker([...document.querySelectorAll(sel)].pop(), NodeFilter.SHOW_TEXT), r = document.createRange();
    const box = (n, i) => { r.setStart(n, i); r.setEnd(n, i + 1); return r.getBoundingClientRect(); };
    while (w.nextNode()) {
      const n = w.currentNode; if (!n.parentElement.getClientRects().length || n.parentElement.closest('svg')) continue;
      for (const m of n.nodeValue.matchAll(/\S\s+[:;?!»·]/g)) { const a = box(n, m.index), b = box(n, m.index + m[0].length - 1); if (a.width && b.width && b.top > a.bottom - 2) out.add(`${where} : ${n.nodeValue.replace(/\s+/g, ' ').trim().slice(0, 80)}`); }
    }
    return [...out];
  }, [where, sel]);
  const shot = (page, name, o = {}) => page.screenshot({ path: join(SHOTS, `${tag}-${name}.png`), animations: 'disabled', ...o });
  // Dernière vérification d'une suite : rien n'est sorti du site, rien n'a échoué en silence
  const end = async ver => { srv.close(); const { default: assert } = await import('node:assert/strict'); check(`${ver} : aucune requête hors du site, aucune erreur JavaScript`, () => { assert.deepEqual(outside, []); assert.deepEqual(errors.filter(e => !/favicon|Failed to load resource|ERR_INTERNET_DISCONNECTED/.test(e)), []); }); };
  return { CUR, HERE, SHOTS, SEUL, URL0, work, save, check, errors, outside, NOON, LONG, open, toastIs, noToast, toastOf, idle, closeSheets, settings, importFiles, PLATS, VIEWS, plat, go, raw, six, seven, eight, nine, setTheme, seen, lowText, wide, loose, shot, end, server: srv.server, srv };
}
