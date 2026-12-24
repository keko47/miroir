// Test de bout en bout de la 5.4.1 dans Chromium. Lancement : node tests/e2e-541.mjs [dossier des captures]
//  1. Les 42 secrets déclenchés un par un, avec de vrais gestes (doigt, souris, clavier, réseau coupé), dans l'ordre d'une chasse
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { bench } from './page.mjs';

const B = await bench('541'), { CUR, check, open, six, save, importFiles, settings, plat, go, noToast, toastOf, closeSheets, raw, shot } = B;
const wait = (page, ms) => page.waitForTimeout(ms);
const hunt = page => page.evaluate(() => { try { return JSON.parse(localStorage.getItem('miroir-secrets')) || { f: [] }; } catch (_) { return { f: [] }; } });

/* ================= 1. Les 42 secrets ================= */
{
  const { ctx, page } = await open({ w: 412, touch: true }), cdp = await ctx.newCDPSession(page), log = [], pops = [];
  await page.evaluate(() => { navigator.vibrate = () => true; });
  const T = (type, ...pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], id) => ({ x, y, id })) });
  const mid = sel => page.locator(sel).first().evaluate(e => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
  // Un secret attendu : le bandeau sort (nom et compte), le secret est retenu une seule fois
  async function got(id, act) {
    const n0 = (await hunt(page)).f.length; await page.evaluate(() => { const p = document.querySelector('#secret'); if (p) p.click(); }); await act();
    await page.waitForFunction(k => { try { return JSON.parse(localStorage.getItem('miroir-secrets')).f.includes(k); } catch (_) { return false; } }, id, { timeout: 25000 }).catch(() => { throw new Error('secret jamais trouvé : ' + id); });
    await page.waitForSelector('#secret:not(.out)', { timeout: 12000 }); const f = (await hunt(page)).f; pops.push([id, (await page.innerText('#secret')).replace(/[\s\u00a0\u202f]+/g, ' ')]); log.push(id);
    assert.equal(f.length, n0 + (n0 === 40 ? 2 : 1), id + ' ' + f.slice(n0)); return f;
  }
  const d00 = await page.evaluate(() => localStorage.getItem('miroir-secrets'));
  // Pendant un import : l'impatience ; la carte des Réglages n'existe pas avant
  await settings(page); const none = await page.$('#hunt-card'), txt0 = await page.innerText('#main'); await page.evaluate(() => { window.__lag = 5000; });
  await page.setInputFiles('#file', six()); await page.waitForSelector('.prog');
  await got('impatience', async () => { const p = await mid('#import-card h2'); for (let i = 0; i < 5; i++) { await page.mouse.click(p[0], p[1]); await wait(page, 60); } }); await page.evaluate(() => { window.__lag = 0; });
  await page.waitForSelector('.sheet.on [data-go]', { timeout: 90000 }); await wait(page, 400); await page.click('[data-go]'); await B.toastIs(page, /Import terminé/); await B.idle(page); const db0 = await raw(page);
  // La recherche : chaque mot, tapé au clavier
  await plat(page, 'messenger'); await page.click('#btn-search'); await page.waitForSelector('#mssq'); await wait(page, 400);
  const type = q => async () => { await page.fill('#mssq', ''); await wait(page, 520); await page.click('#mssq'); await page.keyboard.type(q); };
  const WORDS = { 42: '42', 404: '404', 1970: '1970', ping: 'ping', espion: 'zuckerberg', avion: 'mode avion', miroir: 'miroir mon beau miroir', palindrome: 'ressasser', rond: '1337', tars: 'tars', narcisse: 'robin essai', tonneau: 'do a barrel roll', riorim: 'riorim', wizz: 'wizz', admin: 'admin', sudo: 'sudo ls', vim: ':q', xss: '<script>', sql: "' or 1=1", proto: '__proto__', jndi: '${jndi:x', chemin: '../../', rm: 'rm -rf /', vendredi13: 'vendredi 13', avril: "poisson d'avril" }, fx = {};
  for (const [id, q] of Object.entries(WORDS)) {
    await got(id, type(q));
    if (id === 'avril') fx.avril = await page.evaluate(() => [document.body.className.includes('avril2'), getComputedStyle(document.querySelector('.brand svg')).transform]);
    if (id === 'riorim') { fx.flip = await page.evaluate(() => { const a = document.querySelector('#secret').getBoundingClientRect(), b = document.querySelector('#flip').getBoundingClientRect(); return a.bottom <= b.top; }); await page.click('[data-flip-off]'); }
    if (id === '42') { await shot(page, 'secret-recherche'); fx.pop = await page.evaluate(() => { const a = document.querySelector('#secret').getBoundingClientRect(), q = document.querySelector('.sheet.on .egg').getBoundingClientRect(); return [a.top > q.bottom, a.left >= 12 && a.right <= innerWidth - 12, a.bottom <= innerHeight - 60]; }); }
  }
  // Terminal vert, puis un changement de thème avant qu'il ne s'éteigne
  await got('konami', type('konami')); await closeSheets(page); await got('peinture', async () => { await page.evaluate(() => document.querySelector('#btn-settings').click()); await page.waitForSelector('#theme-card'); await page.evaluate(() => document.querySelector('[data-theme-set="light"]').click()); });
  fx.paint = await toastOf(page); await page.waitForSelector('html:not(.retro)', { timeout: 14000 }); fx.after = await page.evaluate(() => document.documentElement.dataset.theme);
  await got('ampoule', async () => { for (const v of ['dark', 'light', 'dark', 'light', 'dark']) { await page.click(`[data-theme-set="${v}"]`); await wait(page, 120); } });
  await got('flashbang', async () => { await page.clock.setFixedTime(new Date(2026, 11, 23, 1, 10)); await page.click('[data-theme-set="light"]'); }); await page.click('[data-theme-set="dark"]');
  // Les Réglages : bouton interdit, texte lu jusqu'en bas (l'horloge de la page avance de vingt secondes)
  await got('bouton', async () => { const b = page.locator('[data-egg="non"]'); for (let i = 0; i < 3; i++) { await b.click(); await wait(page, 150); } await page.waitForSelector('#boom'); await page.waitForSelector('#boom', { state: 'detached', timeout: 12000 }); });
  await page.click('[data-act="sas"]'); await page.waitForSelector('#sas'); await page.evaluate(() => { const s = document.querySelector('#sas'); s.scrollTop = s.scrollHeight; }); await wait(page, 300); const early = (await hunt(page)).f.includes('conditions');
  await got('conditions', async () => { await page.clock.setFixedTime(new Date(2026, 11, 23, 1, 11)); await page.evaluate(() => { const s = document.querySelector('#sas'); s.scrollTop = 0; }); await wait(page, 100); await page.evaluate(() => { const s = document.querySelector('#sas'); s.scrollTop = s.scrollHeight; }); }); fx.sas = await page.innerText('#sas .quip'); await page.click('[data-sas-ok]');
  // Un fichier de Miroir donné à lire, le réseau coupé, une nuit blanche
  await got('piege', async () => { await page.setInputFiles('#file', [join(CUR, 'eggs.js')]); await B.toastIs(page, /Rien n'a été importé/); });
  await noToast(page); await got('reseau', () => ctx.setOffline(true)); await ctx.setOffline(false);
  await got('insomnie', async () => { await page.clock.setFixedTime(new Date(2026, 11, 23, 3, 30)); await plat(page, 'youtube'); });
  await page.clock.setFixedTime(B.NOON); await plat(page, 'snapchat');
  await got('delorean', async () => { await page.locator('[data-scotd="-1"]').scrollIntoViewIfNeeded(); for (let i = 0; i < 16; i++) await page.click('[data-scotd="-1"]'); });
  // Le petit miroir : sept appuis, puis frotté au doigt sans faire défiler la page
  await go(page, 'anecdotes'); await got('mascotte', async () => { const p = await mid('#anec .mascot'); for (let i = 0; i < 7; i++) { await T('touchStart', p); await T('touchEnd'); await wait(page, 60); } });
  await got('astiquer', async () => { const [x, y] = await mid('#anec .mascot'); await T('touchStart', [x, y]); for (let i = 0; i < 9; i++) for (let k = 1; k <= 3; k++) { await T('touchMove', [x + (i % 2 ? 30 - 20 * k : -30 + 20 * k), y + (i % 2)]); await wait(page, 15); } await T('touchEnd'); }); fx.rub = [await page.innerText('.egg-secret'), await page.evaluate(() => document.querySelector('#main').scrollTop)];
  // Mode discret, puis pincement pour zoomer sur du flou
  await page.click('#btn-discreet'); await go(page, 'relations'); await noToast(page);
  // (Chromium sur ordinateur n'interprète pas le pincement : la page est grossie par le navigateur lui-même, comme au bout du geste)
  await got('flou', () => cdp.send('Emulation.setPageScaleFactor', { pageScaleFactor: 2.2 })); await wait(page, 250);
  fx.zoom = await page.evaluate(() => { const v = visualViewport; return ['#secret', '#toast div'].map(s => { const r = document.querySelector(s).getBoundingClientRect(); return r.left >= v.offsetLeft && r.right <= v.offsetLeft + v.width + 1 && r.top >= v.offsetTop && r.bottom <= v.offsetTop + v.height; }).concat(v.scale > 1.6); }); await shot(page, 'secret-zoom');
  await cdp.send('Emulation.setPageScaleFactor', { pageScaleFactor: 1 }); await page.waitForFunction(() => visualViewport.scale < 1.05); await page.click('#btn-discreet');
  // Le geste : descendre la liste, la remonter, relâcher sur le bouton
  await go(page, 'accueil'); await got('manege', async () => { const p = await mid('#btn-plat'); await T('touchStart', p); await wait(page, 480); const r0 = await mid('.qm-r:first-child'), r1 = await mid('.qm-r:last-child'); for (const y of [r0[1], (r0[1] + r1[1]) / 2, r1[1], (r0[1] + r1[1]) / 2, r0[1], p[1]]) { const a = y; await T('touchMove', [p[0], a]); await wait(page, 30); } await T('touchEnd'); });
  fx.stay = await page.evaluate(() => [document.body.dataset.plat, document.querySelectorAll('.qm').length]);
  // Toutes les anecdotes : la dernière trouvaille amène le quarante-deuxième secret
  await go(page, 'anecdotes'); const nb = +(await page.innerText('.anec-nav .num')).match(/sur (\d+)/)[1], before = (await hunt(page)).f.length;
  const last = await got('tour', async () => { for (let i = 0; i < nb; i++) await page.click('#anec .anec-btns .btn.pri'); });
  await page.waitForSelector('#secret.last', { timeout: 12000 }); await wait(page, 400); await shot(page, 'secret-42'); const fin = (await page.innerText('#secret')).replace(/\s+/g, ' ');
  const mono = await page.evaluate(() => { document.querySelector('#secret').click(); return document.querySelectorAll('#anec .mono').length; }); await page.click('#anec .anec-btns .btn.pri'); const mono2 = await page.$$eval('#anec .mono', L => L.length), db1 = await raw(page);
  check(`les 42 secrets : ${log.length} déclencheurs essayés un par un avec de vrais gestes, le dernier vient tout seul`, () => { assert.equal(before, 40); assert.equal(new Set(log).size, 41); assert.equal(last.length, 42); assert.equal(last[41], 'final'); assert.match(fin, /42 \/ 42 Sans tain Quarante-deux\. Tu avais la réponse depuis le début/); });
  check('bandeau : à chaque première fois, avec le nom et le bon compte, de 1 à 41 ; jamais avant, rien dans les Réglages ni dans le stockage', () => { pops.forEach(([id, t], i) => assert.ok(t.includes(`${i + 1} / 42`), `${id} : ${t}`)); assert.match(pops[0][1], /La suite est dans les Réglages/); assert.equal(d00, null); assert.equal(none, null); assert.ok(!/secret|chasse/i.test(txt0)); });
  check('effets : visibles à côté du bandeau (recherche, reflet, zoom), et la page revient à sa place', () => { assert.deepEqual(fx.pop, [true, true, true]); assert.equal(fx.flip, true); assert.deepEqual(fx.avril, [true, 'matrix(-1, 0, 0, 1, 0, 0)']); assert.match(fx.paint, /On ne repeint pas un terminal/); assert.equal(fx.after, 'light'); assert.equal(early, false); assert.match(fx.sas, /Statistiquement/); assert.match(fx.rub[0], /Propre\./); assert.equal(fx.rub[1], 0); assert.deepEqual(fx.zoom, [true, true, true]); assert.deepEqual(fx.stay, ['snapchat', 0]); });
  check('récompense : le petit miroir porte un monocle ; la base n\'a pas bougé d\'un octet pendant toute la chasse', () => { assert.deepEqual([mono, mono2], [1, 1]); assert.equal(db1, db0); });
  await ctx.close();
}
await B.end('5.4.1');
