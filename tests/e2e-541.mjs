// Test de bout en bout de la 5.4.1 dans Chromium. Lancement : node tests/e2e-541.mjs [dossier des captures]
//  1. Les 42 secrets déclenchés un par un, avec de vrais gestes (doigt, souris, clavier, réseau coupé), dans l'ordre d'une chasse
//  2. Le bandeau, la carte des Réglages (0, 1, 2, 42 secrets), les indices, la remise à zéro, la sauvegarde
//     (MIROIR_ANCIENNES : dossiers d'anciennes versions séparés par « : », qui doivent pouvoir relire une sauvegarde de la 5.4.1)
//  3. Les images à partager : résumés et bilans dans les deux formats, et des cas extrêmes, jusqu'à neuf plateformes
//  4. Premier lancement, guide, code, aperçu avant restauration, libellés jamais coupés en deux
//  5. Archives abîmées, dans la vraie appli : ce qui est dit, et tous les écrans parcourus sans « NaN », « undefined » ni date impossible
//  6. La chasse de la partie 1, tout entière sur Netflix
//  8. La même chasse sur WhatsApp, puis (9) sur Discord, neuf plateformes dans le changement rapide
//  7. Les images à partager : chaque anecdote de chaque plateforme, noms floutés ou non, et le fichier enregistré
//     (MIROIR_PARTIES=34 : seulement ces parties)
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { bench } from './page.mjs';
import { BAD, parsed, damage, emptied } from './abime.mjs';
import { makeZip, readZip } from './zip.mjs';
import { exportA } from './fixtures.mjs';
import { ytTakeout } from './fixtures-yt.mjs';
import { snapExports } from './fixtures-snap.mjs';
import { tiktokExport1 } from './fixtures-tt.mjs';
import { metaUnified } from './fixtures-meta.mjs';
import { phone } from './fixtures-wa.mjs';
import { archive as dcArchive, world as dcWorld } from './fixtures-dc.mjs';
import { U as T0, archive, household, onlyProfile } from './fixtures-nf.mjs';

const B = await bench('541'), { CUR, check, open, six, seven, save, importFiles, settings, plat, go, noToast, toastOf, closeSheets, raw, shot } = B;
const part = k => !process.env.MIROIR_PARTIES || process.env.MIROIR_PARTIES.includes(k);
const wait = (page, ms) => page.waitForTimeout(ms);
// La base, sans ce que la navigation y range d'elle-même (plateforme affichée, texte d'accueil déjà lu)
const data = j => { const o = JSON.parse(j); o.kv = o.kv.filter(r => !/^(platform|sasSeen|plat)/.test(r.k)); return o; };
const sameBase = (a, b) => { const x = data(a), y = data(b), diff = Object.keys(x).filter(k => JSON.stringify(x[k]) !== JSON.stringify(y[k])).map(k => (k === 'kv' ? x.kv.map((r, i) => (JSON.stringify(r) !== JSON.stringify(y.kv[i]) ? r.k : '')).filter(Boolean).join() : k)); assert.deepEqual(diff, []); };
const hunt = page => page.evaluate(() => { try { return JSON.parse(localStorage.getItem('miroir-secrets')) || { f: [] }; } catch (_) { return { f: [] }; } });

/* ================= 1. Les 42 secrets =================
 * La chasse entière, avec de vrais gestes. q : la plateforme et le champ où l'on cherche ; nuit, jour : les accueils ouverts ; otd : le bouton
 * « jour précédent » de « Ce jour-là » ; moi : ton propre nom ; tout se passe sur jour quand ce n'est pas dit autrement */
async function chasse({ files, q: [chez, champ], moi, nuit, jour, otd, titre }) {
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
  await page.setInputFiles('#file', files); await page.waitForSelector('.prog');
  await got('impatience', async () => { const p = await mid('#import-card h2'); for (let i = 0; i < 5; i++) { await page.mouse.click(p[0], p[1]); await wait(page, 60); } }); await page.evaluate(() => { window.__lag = 0; });
  await page.waitForFunction(() => document.querySelector('.sheet.on [data-go]') || /Import terminé/.test(document.querySelector('#toast').textContent), null, { timeout: 90000 }); await wait(page, 400);
  for (let k = 0; k < 3 && (await page.$('.sheet.on [data-go]')); k++) { if (await page.$('.sheet.on [data-all]') && !(await page.isChecked('.sheet.on [data-all]'))) await page.click('.sheet.on [data-all]'); for (const c of await page.$$('.sheet.on .who-card')) if (!(await c.$('input[type="radio"]:checked'))) await (await c.$('input[type="radio"]')).click(); await page.click('.sheet.on [data-go]'); await wait(page, 500); await page.waitForFunction(() => document.querySelector('.sheet.on [data-go]') || /Import terminé/.test(document.querySelector('#toast').textContent), null, { timeout: 90000 }); }
  await B.toastIs(page, /Import terminé/); await B.idle(page); const db0 = await raw(page);
  // La recherche : chaque mot, tapé au clavier
  await plat(page, chez); await page.click('#btn-search'); await page.waitForSelector(champ); await wait(page, 400);
  const type = q => async () => { await page.fill(champ, ''); await wait(page, 520); await page.click(champ); await page.keyboard.type(q); };
  const WORDS = { 42: '42', 404: '404', 1970: '1970', ping: 'ping', espion: 'zuckerberg', avion: 'mode avion', miroir: 'miroir mon beau miroir', palindrome: 'ressasser', rond: '1337', tars: 'tars', narcisse: moi, tonneau: 'do a barrel roll', riorim: 'riorim', wizz: 'wizz', admin: 'admin', sudo: 'sudo ls', vim: ':q', xss: '<script>', sql: "' or 1=1", proto: '__proto__', jndi: '${jndi:x', chemin: '../../', rm: 'rm -rf /', vendredi13: 'vendredi 13', avril: "poisson d'avril" }, fx = {};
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
  await got('insomnie', async () => { await page.clock.setFixedTime(new Date(2026, 11, 23, 3, 30)); await plat(page, nuit); });
  await page.clock.setFixedTime(B.NOON); await plat(page, jour);
  await got('delorean', async () => { await page.locator(otd).scrollIntoViewIfNeeded(); for (let i = 0; i < 16; i++) await page.click(otd); });
  // Le petit miroir : sept appuis, puis frotté au doigt sans faire défiler la page
  await go(page, 'anecdotes'); await got('mascotte', async () => { const p = await mid('#anec .mascot'); for (let i = 0; i < 7; i++) { await T('touchStart', p); await T('touchEnd'); await wait(page, 60); } });
  await got('astiquer', async () => { const [x, y] = await mid('#anec .mascot'); await T('touchStart', [x, y]); for (let i = 0; i < 9; i++) for (let k = 1; k <= 3; k++) { await T('touchMove', [x + (i % 2 ? 30 - 20 * k : -30 + 20 * k), y + (i % 2)]); await wait(page, 15); } await T('touchEnd'); }); fx.rub = [await page.innerText('.egg-secret'), await page.evaluate(() => document.querySelector('#main').scrollTop)];
  // Mode discret, puis pincement pour zoomer sur du flou
  await page.click('#btn-discreet'); await go(page, 'relations'); await noToast(page);
  // (Chromium sur ordinateur n'interprète pas le pincement : la page est grossie par le navigateur lui-même, comme au bout du geste)
  await got('flou', () => cdp.send('Emulation.setPageScaleFactor', { pageScaleFactor: 2.2 })); await wait(page, 250);
  fx.zoom = await page.evaluate(() => { const v = visualViewport; return ['#secret', '#toast div'].map(s => { const r = document.querySelector(s).getBoundingClientRect(); return r.left >= v.offsetLeft && r.right <= v.offsetLeft + v.width + 1 && r.top >= v.offsetTop && r.bottom <= v.offsetTop + v.height; }).concat(v.scale > 1.6); }); await shot(page, 'secret-zoom');
  await cdp.send('Emulation.setPageScaleFactor', { pageScaleFactor: 1 }); await page.waitForFunction(() => visualViewport.scale < 1.05); await page.click('#btn-discreet');
  // Le geste : descendre par la colonne de gauche, remonter par celle de droite, relâcher sur le bouton
  await go(page, 'accueil'); await got('manege', async () => { const p = await mid('#btn-plat'); await T('touchStart', p); await wait(page, 480); const [L, R] = await page.$$eval('.qm-r', E => [0, 1].map(c => E.filter((e, i) => i % 2 === c).map(e => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }))); for (const a of [...L, ...R.reverse(), p]) { await T('touchMove', a); await wait(page, 30); } await T('touchEnd'); });
  fx.stay = await page.evaluate(() => [document.body.dataset.plat, document.querySelectorAll('.qm').length]);
  // Toutes les anecdotes : la dernière trouvaille amène le quarante-deuxième secret
  await go(page, 'anecdotes'); const nb = +(await page.innerText('.anec-nav .num')).match(/sur (\d+)/)[1], before = (await hunt(page)).f.length;
  const last = await got('tour', async () => { for (let i = 0; i < nb; i++) await page.click('#anec .anec-btns .btn.pri'); });
  await page.waitForSelector('#secret.last', { timeout: 12000 }); await wait(page, 400); await shot(page, 'secret-42'); const fin = (await page.innerText('#secret')).replace(/\s+/g, ' ');
  const mono = await page.evaluate(() => { document.querySelector('#secret').click(); return document.querySelectorAll('#anec .mono').length; }); await page.click('#anec .anec-btns .btn.pri'); const mono2 = await page.$$eval('#anec .mono', L => L.length), db1 = await raw(page);
  check(`${titre} : ${log.length} déclencheurs essayés un par un avec de vrais gestes, le dernier vient tout seul`, () => { assert.equal(before, 40); assert.equal(new Set(log).size, 41); assert.equal(last.length, 42); assert.equal(last[41], 'final'); assert.match(fin, /42 \/ 42 Sans tain Quarante-deux\. Tu avais la réponse depuis le début/); });
  check('bandeau : à chaque première fois, avec le nom et le bon compte, de 1 à 41 ; jamais avant, rien dans les Réglages ni dans le stockage', () => { pops.forEach(([id, t], i) => assert.ok(t.includes(`${i + 1} / 42`), `${id} : ${t}`)); assert.match(pops[0][1], /La suite est dans les Réglages/); assert.equal(d00, null); assert.equal(none, null); assert.ok(!/secret|chasse/i.test(txt0)); });
  check('effets : visibles à côté du bandeau (recherche, reflet, zoom), et la page revient à sa place', () => { assert.deepEqual(fx.pop, [true, true, true]); assert.equal(fx.flip, true); assert.deepEqual(fx.avril, [true, 'matrix(-1, 0, 0, 1, 0, 0)']); assert.match(fx.paint, /On ne repeint pas un terminal/); assert.equal(fx.after, 'light'); assert.equal(early, false); assert.match(fx.sas, /Statistiquement/); assert.match(fx.rub[0], /Propre\./); assert.equal(fx.rub[1], 0); assert.deepEqual(fx.zoom, [true, true, true]); assert.deepEqual(fx.stay, [jour, 0]); });
  check('récompense : le petit miroir porte un monocle ; la base n\'a pas bougé d\'un octet pendant toute la chasse', () => { assert.deepEqual([mono, mono2], [1, 1]); sameBase(db1, db0); });
  await ctx.close();
}
if (part('1')) await chasse({ titre: 'les 42 secrets', files: six(), q: ['messenger', '#mssq'], moi: 'robin essai', nuit: 'youtube', jour: 'snapchat', otd: '[data-scotd="-1"]' });
// La même chasse, tout entière sur les écrans de Netflix ; les six autres ne servent qu'au changement rapide
if (part('6')) await chasse({ titre: 'les 42 secrets, tous trouvés sur Netflix', files: [...six(), save(archive(onlyProfile(household({ from: T0(2024, 9, 1) }), 'Camille')))], q: ['netflix', '#nfsq'], moi: 'camille', nuit: 'netflix', jour: 'netflix', otd: '[data-nfotd="-1"]' });
// Et tout entière sur WhatsApp (5.7), puis sur Discord (5.8), dans la grille à neuf
if (part('8')) await chasse({ titre: 'les 42 secrets, tous trouvés sur WhatsApp', files: B.nine(), q: ['whatsapp', '#wasq'], moi: 'robin essai', nuit: 'whatsapp', jour: 'whatsapp', otd: '[data-waotd="-1"]' });
if (part('9')) await chasse({ titre: 'les 42 secrets, tous trouvés sur Discord', files: B.nine(), q: ['discord', '#dcsq'], moi: 'robin essai', nuit: 'discord', jour: 'discord', otd: '[data-dcotd="-1"]' });
/* ================= 2. Le bandeau et la carte des Réglages ================= */
if (part('2')) {
  const { ctx, page } = await open({ w: 412 }), low = [], out = [], IDS = await page.evaluate(() => miroirEggs().LIST.map(x => x.id));
  await importFiles(page, six().slice(2, 5)); // YouTube et Snapchat
  const put = L => page.evaluate(f => { if (f.length) localStorage.setItem('miroir-secrets', JSON.stringify({ v: 1, f, h: [] })); else localStorage.removeItem('miroir-secrets'); }, L);
  const card = () => page.evaluate(() => { const c = document.querySelector('#hunt-card'); if (!c) return null; const q = s => [...c.querySelectorAll(s)]; return { top: c.querySelector('.hunt-top b').textContent.replace(/\s+/g, ' '), bar: c.querySelector('.hunt-top .bar-track i').style.width, cats: q('summary').map(x => x.innerText.replace(/\s+/g, ' ').trim()), on: q('li.on').length, off: q('li:not(.on)').length, hints: q('[data-hunt]').length, html: c.innerHTML, group: (() => { let e = c; while (e && !e.matches('.set-group')) e = e.previousElementSibling; return e && e.id; })() }; });
  const look = async (th, name) => { await B.setTheme(page, th); await page.waitForSelector('#hunt-card'); await page.evaluate(() => { document.querySelectorAll('#hunt-card details').forEach(d => { d.open = true; }); }); low.push(...await B.lowText(page, name + ' ' + th, '#hunt-card')); out.push(...await B.wide(page, name)); await page.evaluate(() => { document.querySelectorAll('#hunt-card details').forEach((d, i) => { d.open = i < 2; }); document.querySelector('#hunt-card').scrollIntoView({ block: 'start' }); document.querySelector('#main').scrollTop -= 70; }); await page.waitForTimeout(80); await noToast(page); await shot(page, `carte-${name}-${th === 'dark' ? 'sombre' : 'clair'}`); };
  // 0 : aucune trace
  await settings(page); const c0 = await card(), t0 = await page.innerText('#main');
  // 1 : trouvé depuis les Réglages (reflet inversé), la carte naît sans déplacer la page
  await page.locator('#update-card').scrollIntoViewIfNeeded(); const y0 = await page.evaluate(() => document.querySelector('#update-card').getBoundingClientRect().top); for (let i = 0; i < 7; i++) await page.click('#update-card [data-egg="version"]');
  await page.waitForSelector('#hunt-card', { state: 'attached' }); const y1 = await page.evaluate(() => document.querySelector('#update-card').getBoundingClientRect().top), c1 = await card(); await page.waitForSelector('#secret'); await page.waitForTimeout(400); await shot(page, 'bandeau-reglages'); await page.click('[data-flip-off]');
  // Le bandeau : se ferme d'un appui ; ailleurs, la page répond ; il s'en va seul au bout de cinq secondes ; en bas de page, rien ne saute
  await page.click('#secret'); await page.waitForTimeout(260); const shut = await page.$('#secret');
  await page.evaluate(() => { document.querySelector('.no-touch').scrollIntoView({ block: 'center' }); }); const z0 = await page.evaluate(() => document.querySelector('.no-touch').getBoundingClientRect().top); await page.evaluate(() => { document.querySelector('#hunt-card').remove(); }); await page.evaluate(() => { document.querySelector('.no-touch').scrollIntoView({ block: 'center' }); }); const z1 = await page.evaluate(() => document.querySelector('.no-touch').getBoundingClientRect().top);
  // De vrais appuis, là où est le bouton : page.click, gêné par un message encore affiché, fait défiler la page lui-même et fausse la mesure
  for (let i = 0; i < 3; i++) { await noToast(page); const at = await page.waitForFunction(() => { const b = document.querySelector('[data-egg="non"]'), r = b.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2; return document.elementFromPoint(x, y) === b && [x, y]; }); await page.mouse.click(...await at.jsonValue()); await page.waitForTimeout(80); } await page.waitForSelector('#boom'); await page.click('#boom'); await page.waitForSelector('#secret'); const t1 = Date.now(), z2 = await page.evaluate(() => [document.querySelector('.no-touch').getBoundingClientRect().top, !!document.querySelector('#hunt-card')]);
  const through = await page.evaluate(() => { const r = document.querySelector('#secret').getBoundingClientRect(), up = document.elementFromPoint(r.left + r.width / 2, r.top - 12), r2 = document.querySelector('#toast div').getBoundingClientRect(); return [!up.closest('#secret, #toast'), r.bottom <= r2.top]; });
  await page.waitForSelector('#secret', { state: 'detached', timeout: 9000 }); const life = Date.now() - t1; await noToast(page);
  await look('dark', '2'); await put(IDS.slice(0, 1)); await page.click('#nav [data-v="accueil"]'); await look('dark', '1'); await look('light', '1');
  // Indices : demandés un par un, gardés ; aucun secret manquant n'est nommé dans la page
  await put(['42', 'ping']); await page.click('#nav [data-v="accueil"]'); await settings(page); const c2 = await card(); await page.evaluate(() => { document.querySelectorAll('#hunt-card details').forEach(d => { d.open = true; }); }); const leak = await page.evaluate(() => { const L = miroirEggs().LIST.filter(x => !['42', 'ping'].includes(x.id)), h = document.querySelector('#hunt-card').innerHTML; return L.filter(x => h.includes(x.name) || h.includes(x.desc) || h.includes(x.hint) || h.includes(`"${x.id}"`)).map(x => x.id); });
  await page.locator('[data-hunt]').first().click(); await page.locator('[data-hunt]').last().click(); const hint = await page.$$eval('#hunt-card li:not(.on) .faint', L => L.map(e => e.textContent)); await page.click('#nav [data-v="accueil"]'); await settings(page); const kept = await page.$$eval('#hunt-card li:not(.on) .faint', L => L.map(e => e.textContent));
  // 42 : la récompense ; terminal vert ; puis remise à zéro, avec question
  await put(IDS); await page.click('#nav [data-v="accueil"]'); await look('dark', '42'); await look('light', '42'); const c42 = await card(), end = await page.innerText('.hunt-end');
  await page.evaluate(() => { document.documentElement.classList.add('retro'); document.querySelectorAll('#hunt-card details').forEach(d => { d.open = true; }); }); low.push(...await B.lowText(page, 'terminal', '#hunt-card')); await shot(page, 'carte-42-terminal'); await page.evaluate(() => { document.documentElement.classList.remove('retro'); });
  await page.click('[data-hunt-reset]'); await page.click('.modal [data-i="1"]'); const no = await card(); await page.click('[data-hunt-reset]'); await page.click('.modal [data-i="0"]'); await page.waitForSelector('#hunt-card', { state: 'detached' }); const store = await page.evaluate(() => localStorage.getItem('miroir-secrets'));
  if (low.length || out.length) console.log(low.join('\n'), out.join('\n'));
  check('carte : absente à 0 (aucun mot, aucune trace), présente dès le premier secret dans le groupe Appli, sans déplacer ce que tu regardes', () => { assert.equal(c0, null); assert.ok(!/secret|chasse/i.test(t0)); assert.equal(c1.top, '1 / 42'); assert.equal(c1.group, 'g-appli'); assert.ok(Math.abs(y1 - y0) < 2, `${y0} ${y1}`); assert.ok(z2[1] && Math.abs(z2[0] - z1) < 3, `${z1} ${z2}`); });
  check('bandeau : fermé d\'un appui ou seul en cinq secondes ; rien n\'est bloqué autour, le message ordinaire reste lisible dessous', () => { assert.equal(shut, null); assert.deepEqual(through, [true, true]); assert.ok(life > 4000 && life < 7500, String(life)); });
  check('carte : barre au bon niveau, familles comptées, secrets manquants en « ??? » ; ni nom, ni solution, ni identifiant dans la page', () => { assert.equal(c2.top, '2 / 42'); assert.ok(Math.abs(parseFloat(c2.bar) - 4.76) < 0.1); assert.deepEqual([c2.on, c2.off, c2.hints], [2, 40, 40]); assert.equal(c2.cats.length, 6); assert.match(c2.cats[0], /2 \/ 11/); assert.deepEqual(leak, []); });
  check('indices : un par un, seulement sur demande, gardés à la réouverture', () => { assert.equal(hint.length, 2); assert.deepEqual(kept, hint); assert.match(hint[1], /après tous les autres/); });
  check('42 sur 42 : récompense, plus rien de masqué ; la remise à zéro demande confirmation et efface tout', () => { assert.equal(c42.top, '42 / 42'); assert.deepEqual([c42.on, c42.off, c42.hints], [42, 0, 0]); assert.match(end, /Miroir sans tain/); assert.equal(no.top, '42 / 42'); assert.equal(store, null); });
  check('carte et indices : textes à 4,5 de contraste en sombre, en clair et en terminal vert ; rien ne dépasse', () => { assert.deepEqual(low, []); assert.deepEqual(out, []); });

  // Le bandeau ne se pose pas sur des boutons : il monte sous les barres du haut quand le bas est pris
  { await put([]); await page.reload(); await page.waitForSelector('#main .hero, #anec'); await plat(page, 'youtube'); await go(page, 'anecdotes'); await page.waitForSelector('#anec .mascot'); await wait(page, 300); for (let i = 0; i < 7; i++) { await page.click('#anec .mascot'); await wait(page, 80); } await page.waitForSelector('#secret'); await wait(page, 500); await shot(page, 'bandeau-anecdotes');
    const cover = await page.evaluate(() => { const r = document.querySelector('#secret').getBoundingClientRect(), hit = [...document.querySelectorAll('#main .btn, #main .chip, #nav button, #switch button, #top button')].filter(e => { const q = e.getBoundingClientRect(); return q.width && q.bottom > r.top && q.top < r.bottom && q.right > r.left && q.left < r.right; }); return [hit.map(e => e.textContent.trim()), r.top >= 0 && r.bottom <= innerHeight]; });
    check('bandeau : jamais posé sur les boutons d\'action quand la place est libre ailleurs', () => assert.deepEqual(cover, [[], true])); }

  // Appareil qui demande moins d'animations : ni secousse, ni entrée animée ; la phrase le dit
  { const { ctx: c, page: p } = await open({ calm: true }); await importFiles(p, six().slice(4, 5)); await p.click('#btn-search'); await p.waitForTimeout(400); await p.click('.sheet.on input'); await p.keyboard.type('wizz'); await p.waitForSelector('#secret'); const r = await p.evaluate(() => [document.body.classList.contains('wizz'), getComputedStyle(document.querySelector('#secret')).animationName, document.querySelector('.sheet.on .egg').textContent]);
    check('moins d\'animations demandé : aucune secousse, bandeau posé sans mouvement, la phrase le dit', () => { assert.deepEqual(r.slice(0, 2), [false, 'none']); assert.match(r[2], /sans trembler/); }); await c.close(); }

  // Sauvegarde : les trouvailles partent avec, reviennent en s'ajoutant, et ne gênent aucune version plus ancienne
  await put(['42', 'ping', 'sudo']); await settings(page); const [dl] = await Promise.all([page.waitForEvent('download'), (async () => { await page.click('[data-act="backup"]'); await page.click('.modal .btn.pri'); })()]), bk = join(B.work, 'chasse.miroir'); await dl.saveAs(bk); await B.idle(page); const d0 = await raw(page);
  await put(['404']); await page.setInputFiles('#restore-file', bk); await page.waitForSelector('.modal'); await page.click('.modal [data-i="0"]'); await B.toastIs(page, /Restauration terminée/); await B.idle(page); const back = (await hunt(page)).f, d1 = await raw(page);
  check('sauvegarde : les secrets partent dans le fichier et s\'ajoutent à ceux de l\'appareil au retour ; la base est la même', () => { assert.deepEqual([...back].sort(), ['404', '42', 'ping', 'sudo']); sameBase(d1, d0); });
  await ctx.close();
  const seen = []; for (const v of (process.env.MIROIR_ANCIENNES || '').split(':').filter(Boolean)) { const o = await bench('541-ancienne', v), { ctx: c, page: p } = await o.open({ first: true }); await p.waitForTimeout(600);
    seen.push([v.split('/').pop(), await p.evaluate(b => new Promise(res => { const mods = self.MIROIR_MODULES ? '[' + self.MIROIR_MODULES.join(',') + ']' : ''; const w = new Worker(URL.createObjectURL(new Blob(['(' + engineMain + ')(' + mods + ')'], { type: 'text/javascript' }))); w.onmessage = e => { if (/done|error/.test(e.data.type)) { w.terminate(); res(e.data.type === 'error' ? e.data.message : e.data.res.records); } }; w.postMessage({ type: 'restore', file: new File([Uint8Array.from(atob(b), x => x.charCodeAt(0))], 'a.miroir'), password: '' }); }), readFileSync(bk).toString('base64'))]); await c.close(); o.srv.close(); }
  if (seen.length) check(`sauvegarde de la 5.4.1 avec des secrets, relue par ${seen.length} versions plus anciennes (${seen.map(x => x[0]).join(', ')}) : acceptée par toutes`, () => { for (const [v, r] of seen) assert.ok(Number.isInteger(r) && r >= 5, `${v} : ${r}`); });
}
/* ================= 3 et 7. Images à partager ================= */
async function atelier() {
  // Chaque texte dessiné est noté avec sa place exacte, et chaque carte avec la sienne : rien ne doit être coupé, serré ni superposé
  const spy = () => { const P = CanvasRenderingContext2D.prototype, ft = P.fillText, rr = P.roundRect; window.__txt = []; window.__box = [];
    P.fillText = function (t, x, y) { if (this.canvas.width === 1080) { const m = this.getTransform(), w = this.measureText(t).width * m.a, X = m.a * x + m.e, Y = m.d * y + m.f, fs = parseFloat(this.font.match(/([\d.]+)px/)[1]) * m.a, a = this.textAlign, l = a === 'right' ? X - w : a === 'center' ? X - w / 2 : X; window.__txt.push({ t, l, r: l + w, b: Y + fs * 0.06, u: Y - fs * 0.74, fs: Math.round(fs) }); } return ft.apply(this, arguments); };
    P.roundRect = function (x, y, w, h) { if (this.canvas.width === 1080 && w > 200 && h > 100 && this.getTransform().a === 1) window.__box.push([x, y, x + w, y + h]); return rr.apply(this, arguments); }; };
  // Rend les défauts d'une image : texte hors de l'image ou de sa carte, texte minuscule, deux textes l'un sur l'autre
  const faults = page => page.evaluate(() => { const T = window.__txt, B = window.__box, W = 1080, H = [...document.querySelectorAll('.yearimg')].pop()?.naturalHeight || window.__h, out = [];
    for (const t of T) { if (t.l < 40 || t.r > W - 40 || t.u < 40 || t.b > H - 24) out.push('hors de l\'image : ' + t.t); if (t.fs < 22 && !/^z$/i.test(t.t)) out.push(`trop petit (${t.fs}) : ${t.t}`);
      const c = B.find(b => t.l >= b[0] - 1 && t.l <= b[2] && (t.u + t.b) / 2 > b[1] && (t.u + t.b) / 2 < b[3]); if (c && (t.r > c[2] - 14 || t.b > c[3] - 14 || t.u < c[1] + 14)) out.push('sort de sa carte : ' + t.t); }
    for (let i = 0; i < T.length; i++) for (let j = i + 1; j < T.length; j++) { const a = T[i], b = T[j]; if (a.t !== b.t && a.l < b.r - 1 && b.l < a.r - 1 && a.u < b.b - 1 && b.u < a.b - 1) out.push(`« ${a.t} » sur « ${b.t} »`); }
    return { out, texts: T.map(t => t.t), boxes: B.length }; });
  const { ctx, page } = await open({ w: 412, init: spy }), bad = [], all = new Set(), sizes = {}, corner = [];
  await importFiles(page, B.nine());
  const img = async name => { const k = await page.evaluate(async () => { const i = [...document.querySelectorAll('.yearimg')].pop(); await i.decode(); const c = document.createElement('canvas'); c.width = i.naturalWidth; c.height = i.naturalHeight; const x = c.getContext('2d'); x.drawImage(i, 0, 0); const at = (a, b) => [...x.getImageData(a, b, 1, 1).data].slice(0, 3).join(); return [i.naturalWidth, i.naturalHeight, at(2, 2), at(c.width - 3, c.height - 3), at(540, 12), i.alt]; }); sizes[name] = k.slice(0, 2); corner.push(...k.slice(2, 5)); return k[5]; };
  const both = async (name, sel) => { const alt = []; for (const f of ['carre', 'story']) { await page.evaluate(() => { window.__txt = []; window.__box = []; }); await page.click(`.sheet.on [data-cfmt="${f}"]`); await page.waitForSelector(`.sheet.on .yearimg.${f}`); await wait(page, 120); alt.push(await img(`${name}-${f}`)); const r = await faults(page); bad.push(...r.out.map(x => `${name} ${f} : ${x}`)); r.texts.forEach(t => all.add(t)); if (sel) await page.locator('.sheet.on .yearimg').screenshot({ path: join(B.SHOTS, `541-image-${name}-${f}.png`) }); } return alt; };
  return { ctx, page, bad, all, sizes, corner, both, faults };
}
const nettes = (sizes, corner, bad, quoi) => {
  if (bad.length) console.log([...new Set(bad)].slice(0, 30).join('\n'));
  check(`${quoi} : ${Object.keys(sizes).length} rendus, deux formats exacts (1080 × 1920 et 1080 × 1080), toujours sur fond noir`, () => { for (const [k, v] of Object.entries(sizes)) assert.deepEqual(v, [1080, k.endsWith('story') ? 1920 : 1080], k); assert.ok(corner.every(c => c === '0,0,0'), [...new Set(corner)].join(' ')); });
  check(`${quoi} : aucun texte coupé, minuscule, sorti de sa carte ni posé sur un autre`, () => assert.deepEqual([...new Set(bad)], []));
};
if (part('3')) {
  const { ctx, page, bad, all, sizes, corner, both, faults } = await atelier();
  const resumes = {}; for (const p of B.PLATS) { await plat(page, p); await page.click('#main [data-act="resume-img"]'); await page.waitForSelector('.sheet.on .yearimg'); resumes[p] = await both('resume-' + p, true); if (p === 'snapchat') { await shot(page, 'atelier-sombre'); } await closeSheets(page); }
  const texts = new Set(all); all.clear();
  // Le bilan, de sept plateformes à une (deux n'ont rien en 2026 dans ces exports ; huit et neuf : plus bas, sur des nombres inventés)
  await plat(page, 'youtube'); await page.click('#main [data-act="bilan-img"]'); await page.waitForSelector('.sheet.on .yearimg'); const redraw = async sel => { await page.evaluate(() => { document.querySelector('.sheet.on .yearimg').dataset.old = '1'; }); await page.locator(sel).first().click(); await page.waitForSelector('.sheet.on .yearimg:not([data-old])'); await wait(page, 100); }; await redraw('[data-cyear="2026"]'); const nb = []; for (const k of [7, 6, 5, 4, 3, 2, 1]) { nb.push(await page.locator('.sheet.on [data-cplat].on').count()); await both('bilan-' + k, true); if (k > 1) await redraw('.sheet.on [data-cplat].on'); }
  const yearTexts = new Set(all); all.clear(); const kept = await page.evaluate(() => document.querySelector('.sheet.on [data-cfmt="story"]').classList.contains('on')); await closeSheets(page); await page.reload(); await page.waitForSelector('#main .hero'); await page.click('#main [data-act="bilan-img"]'); await page.waitForSelector('.sheet.on .yearimg'); const again = await page.evaluate(() => document.querySelector('.sheet.on .yearimg').className); await closeSheets(page);
  // L'atelier en clair : l'image reste noire, les textes autour restent lisibles
  await B.setTheme(page, 'light'); await plat(page, 'tiktok'); await page.click('#main [data-act="resume-img"]'); await page.waitForSelector('.sheet.on .yearimg'); await wait(page, 300); const lowL = await B.lowText(page, 'atelier clair', '.sheet.on'); await shot(page, 'atelier-clair'); await both('clair'); await closeSheets(page); await B.setTheme(page, 'dark');
  // Nombres énormes, libellés longs, texte interminable : dessinés par le même code, sur des données inventées
  const hard = await page.evaluate(async () => { const icon = '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8" fill="none" stroke="currentColor"/></svg>', nf = x => new Intl.NumberFormat('fr-FR').format(x).replace(/\u202f/g, '\u00a0');
    const C = miroirCards({ LG: miroirLangue, $t: miroirLangue.$t, word: miroirLangue.word, S: { ui: {} }, E: {}, $: () => null, esc: x => x, n: nf, sheet() {}, toast() {}, ICON: {}, PLAT_ICON: { snapchat: icon, tiktok: icon, instagram: icon, facebook: icon, youtube: icon, messenger: icon, whatsapp: icon, netflix: icon, discord: icon }, PLAT_NAME: { snapchat: 'Snapchat', tiktok: 'TikTok', instagram: 'Instagram', facebook: 'Facebook' }, mascot: () => '<svg viewBox="0 0 160 192"><ellipse cx="80" cy="80" rx="48" ry="56" class="mfr"/></svg>', nbspFr: x => x, CARD_SITE: 'keko47.github.io/miroir/site/' }), out = [];
    const chk = (name, cv) => { window.__h = cv.height; const T = window.__txt, B = window.__box; out.push([name, JSON.parse(JSON.stringify(T)), JSON.parse(JSON.stringify(B)), cv.height]); window.__txt = []; window.__box = []; };
    window.__txt = []; window.__box = []; const big = 128456789, hours = Array.from({ length: 24 }, (_, i) => i * i), months = Object.fromEntries(Array.from({ length: 12 }, (_, i) => ['2026-' + String(i + 1).padStart(2, '0'), i + 1])), rows = k => ['messages envoyés', 'réactions aux stories', 'écoutes musicales'].slice(0, k).map((label, i) => ({ n: Math.round(big / (i + 3)), label, period: 'du 28 sept. au 31 déc.' }));
    for (const f of ['story', 'carre']) {
      for (let k = 0; k <= 6; k++) for (const M of [months, {}]) for (const H of [hours, null]) chk(`résumé ${k} ${f}`, C.draw.resume({ plat: 'snapchat', n: big, label: 'snaps et messages échangés', per: 'du 28 sept. 2018 au 31 déc. 2026', months: M, hours: H, tiles: Array.from({ length: k }, (_, i) => [Math.round(big / (i + 1)), ['réactions aux stories', 'sessions de visionnage', 'jours de suite, mon record', 'événements hors Facebook', 'discussions à deux', 'enregistrements'][i]]) }, f));
      for (let k = 1; k <= 9; k++) for (const r of [1, 2, 3]) for (const per of ['', 'du 28 sept. au 31 déc.']) chk(`année ${k} ${r} ${f}`, C.draw.year(2026, ['instagram', 'snapchat', 'tiktok', 'facebook', 'youtube', 'messenger', 'netflix', 'whatsapp', 'discord'].slice(0, k).map(id => ({ id, label: id === 'tiktok' ? 'TikTok' : id, period: per, months: Array.from({ length: 12 }, (_, i) => i), rows: rows(r).map(x => (per ? { ...x, period: '' } : x)) })), f));
      for (const t of ['Court.', 'Un texte moyen, avec un nombre : 1 204 fois, et une date.', 'Anticonstitutionnellementanticonstitutionnellement, un seul mot plus large que la carte.', 'Très longue anecdote qui n\'en finit pas, '.repeat(12)]) chk(`anecdote ${t.length} ${f}`, C.draw.fact({ text: t, hide: [], mood: 'fier' }, 'snapchat', false, f));
    }
    return out; });
  const badHard = []; for (const [name, T, Bx, h] of hard) { await page.evaluate(([T, Bx, h]) => { window.__txt = T; window.__box = Bx; window.__h = h; document.querySelectorAll('.yearimg').forEach(e => e.remove()); }, [T, Bx, h]); badHard.push(...(await faults(page)).out.map(x => `${name} : ${x}`)); }
  if (badHard.length) console.log(badHard.length, [...new Set(badHard)].slice(0, 40).join('\n'));
  nettes(sizes, corner, bad, 'résumés et bilans');
  check(`même contrôle sur ${hard.length} cas extrêmes : nombres à neuf chiffres, libellés longs, mots plus larges que la carte`, () => assert.deepEqual([...new Set(badHard)], []));
  check('résumé et bilan : seulement des libellés fixes, des nombres et des dates ; aucun nom, pseudo, titre ni mot venu des archives', () => {
    const WHO = /raid|naufrag|donjon|pogchamp|général|camille|sacha|enfants|emma|lucas|zo[eé]|hugo|nina|alice|bob|chlo|robin|test_|l[eé]a\b|th[eé]o|luidji|damso|lomepal|nekfeu|science|nozman|damballah|potes|amazon|decathlon|garage|@|salut/i; for (const t of [...texts, ...yearTexts]) assert.ok(!WHO.test(t), t);
    const OK = /^(?:[\d\s\u00a0]+|\d{4}|[JFMAMJJASOND]|\d{1,2} h|[jfmasond][a-zéû]{2,4}\.? \d{4}|(?:du|le|au) .*(?:janv|févr|mars|avr|mai|juin|juil|août|sept|oct|nov|déc).*|[\d\u00a0]+ abonnements?, au .*|pic vers \d+\u00a0h|année entière|Mon année.*|Mon résumé|Mon rythme|Mois par mois|Les douze derniers mois|Une barre par mois.*|chaque plateforme à son échelle\.|Miroir|keko47\.github\.io\/miroir\/site\/|Instagram|YouTube|Snapchat|TikTok|Facebook|Messenger|WhatsApp|Netflix|Discord|évènements? notés?(?: \((?:du|le) [^()]*\))?|[Zz]|[a-zéèêàçû' ,]+(?: \((?:du|le) [^()]*\)| \(année entière\))?|événements? hors (?:Facebook|TikTok)|amis?|Souvenirs?)$/;
    assert.deepEqual([...texts, ...yearTexts].filter(t => !OK.test(t)), []); for (const [p, a] of Object.entries(resumes)) assert.ok(!WHO.test(a[0]) && a[0].startsWith('Mon résumé'), p + ' ' + a[0]);
  });
  check('bilan : sept plateformes ensemble, retirées une à une ; format retenu d\'une fois sur l\'autre', () => { assert.deepEqual(nb, [7, 6, 5, 4, 3, 2, 1]); assert.ok(kept); assert.match(again, /story/); });
  check('atelier de partage lisible en thème clair', () => assert.deepEqual(lowL, []));
  await ctx.close();
}
if (part('7')) {
  const { ctx, page, bad, sizes, corner, both } = await atelier();
  // Toutes les anecdotes de six plateformes ; noms floutés à la demande, puis d'office en mode discret
  const facts = []; let blurred = null; for (const p of ['instagram', 'youtube', 'snapchat', 'whatsapp', 'discord', 'netflix']) { await plat(page, p); await go(page, 'anecdotes'); const k = +(await page.innerText('.anec-nav .num')).match(/sur (\d+)/)[1];
    for (let i = 0; i < k; i++) { const t = await page.innerText('.fact'); await page.click('#anec .anec-btns .btn:not(.pri)'); await page.waitForSelector('.sheet.on .yearimg'); await both(`anecdote-${p}`, i === 0); facts.push(t);
      if (!blurred && await page.$('.sheet.on [data-cblur]')) { const seen = await page.evaluate(() => window.__txt.map(x => x.t).join(' ')); await page.evaluate(() => { window.__txt = []; }); await page.click('.sheet.on [data-cblur]'); await wait(page, 300); blurred = [t, seen, await page.evaluate(() => window.__txt.map(x => x.t).join(' ')), await page.innerText('.sheet.on .body'), await page.getAttribute('.sheet.on .yearimg', 'alt')]; }
      await closeSheets(page); await page.click('#anec .anec-btns .btn.pri'); } }
  // Enregistrer : un PNG au bon format
  await page.click('#anec .anec-btns .btn:not(.pri)'); await page.waitForSelector('.sheet.on .yearimg'); await page.click('.sheet.on [data-cfmt="carre"]'); await page.waitForSelector('.sheet.on .yearimg.carre'); const [dl] = await Promise.all([page.waitForEvent('download'), page.click('.sheet.on [data-csave]')]), png = readFileSync(await dl.path()); await closeSheets(page);
  nettes(sizes, corner, bad, 'anecdotes');
  check(`anecdotes : ${facts.length} dessinées dans les deux formats ; « Flouter les noms » retire vraiment les noms de l'image et de sa description`, () => { assert.ok(facts.length > 45 && blurred); assert.notEqual(blurred[1], blurred[2]); assert.ok(blurred[2].length < blurred[1].length); assert.match(blurred[3], /ne sont pas dans l'image/); assert.equal(blurred[4], 'Une anecdote Miroir, noms floutés.'); });
  check('le fichier enregistré est un PNG et porte son format', () => { assert.match(dl.suggestedFilename(), /^miroir-anecdote-nf-.*-carre\.png$/); assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [1080, 1080]); });
  await ctx.close();
}
/* ================= 4. Premier lancement, code, aperçu avant restauration ================= */
if (part('4')) {
  const low = [], out = [], retro = (page, on) => page.evaluate(v => document.documentElement.classList.toggle('retro', v), on);
  // Un écran : textes lisibles en sombre, en clair et en terminal, rien qui dépasse, aucun mot coupé en deux
  const cut = (page, sel) => page.evaluate(sel => { const bad = [], w = document.createTreeWalker(document.querySelector(sel), NodeFilter.SHOW_TEXT); while (w.nextNode()) { const t = w.currentNode, e = t.parentElement; if (!e.getClientRects().length || e.closest('.sr')) continue; const r = document.createRange(); for (const m of t.nodeValue.matchAll(/[\p{L}\d-]{4,}/gu)) { r.setStart(t, m.index); r.setEnd(t, m.index + m[0].length); const ys = new Set([...r.getClientRects()].filter(q => q.width > 1).map(q => Math.round(q.top))); if (ys.size > 1 && !m[0].includes('-')) bad.push(m[0]); } } return bad; }, sel);
  async function look(page, name, sel, cap) {
    for (const t of ['dark', 'light', 'retro']) {
      if (t === 'retro') await retro(page, true); else await page.evaluate(v => self.miroirTheme.set(v), t); await wait(page, 120);
      low.push(...await B.lowText(page, name + ' ' + t, sel)); if (cap !== false && t !== 'retro') await shot(page, `${name}-${t}`); if (t === 'retro') await retro(page, false);
    }
    out.push(...(await page.evaluate(([sel, name]) => { const box = document.querySelector(sel), L = [...box.querySelectorAll('*')].filter(e => { const r = e.getBoundingClientRect(); return r.width && !e.closest('svg') && (r.right > innerWidth + 0.5 || r.left < -0.5); }); return L.slice(0, 3).map(e => `${name} : ${e.className || e.tagName} dépasse`); }, [sel, name])), ...(await cut(page, sel)).map(w => `${name} : « ${w} » coupé`));
    await page.evaluate(() => self.miroirTheme.set('dark'));
  }
  const fits = {}, tiles = {}, pins = {};
  for (const [w, h] of [[390, 844], [360, 640], [320, 568]]) {
    const { ctx, page } = await open({ first: true, sas: true, w, h }), k = `${w}x${h}`;
    await page.waitForSelector('#sas'); await look(page, `entree-${k}`, '#sas'); await page.click('[data-sas-ok]'); await page.waitForSelector('#guide'); await look(page, `guide-${k}`, '#guide'); await page.click('[data-guide-skip]'); await page.waitForSelector('.welcome'); await look(page, `bienvenue-${k}`, '#main');
    fits[k] = await page.evaluate(() => { const b = document.querySelector('.welcome [data-act="pick"]').getBoundingClientRect(), nav = document.querySelector('#nav').getBoundingClientRect(); return b.top > 0 && b.bottom <= nav.top; });
    if (w === 390) {
      // Chaque tuile ouvre la marche à suivre de sa plateforme ; tous les écrans du guide sont contrôlés
      for (const id of B.PLATS) { await page.click(`.welcome [data-how="${id}"]`); await page.waitForSelector('#guide'); tiles[id] = await page.innerText('#guide .g-body'); for (let i = 2; i < 6; i++) { await look(page, `guide-${id}-${i}`, '#guide', id === 'tiktok'); if (!await page.$('[data-guide-next]')) break; await page.click('[data-guide-next]'); await wait(page, 80); } await page.click('[data-guide-skip]'); await page.waitForSelector('.welcome'); }
    }
    // Le code : choisir, confirmer, verrouiller ; tout tient sans défiler, touches assez grandes, refus dit en toutes lettres
    await importFiles(page, [save((await import('./fixtures-tt.mjs')).tiktokExport1())]); await settings(page); await page.click('[data-act="pin-on"]'); await page.waitForSelector('.pin'); await look(page, `code-choix-${k}`, '.pin', w === 390); await page.keyboard.type('4207'); await page.keyboard.press('Enter'); await wait(page, 250); await page.keyboard.type('4207'); await page.waitForSelector('.pin', { state: 'detached' }); await wait(page, 300);
    await page.reload(); await page.waitForSelector('.pin'); await page.keyboard.type('11'); await look(page, `code-${k}`, '.pin'); const main = await page.innerText('#main');
    const box = () => page.evaluate(() => { const p = document.querySelector('.pin'), K = [...p.querySelectorAll('.pin-pad button')].map(b => b.getBoundingClientRect()); return { scroll: p.scrollHeight - p.clientHeight, small: Math.min(...K.map(r => Math.min(r.width, r.height))), in: K.every(r => r.top >= 0 && r.bottom <= innerHeight && r.right <= innerWidth) }; });
    pins[k] = await box(); if (w === 390) { await page.setViewportSize({ width: h, height: w }); await wait(page, 150); pins.couché = await box(); await shot(page, 'code-couche'); await page.setViewportSize({ width: w, height: h }); }
    await page.keyboard.type('11'); await page.waitForFunction(() => /Code incorrect/.test((document.querySelector('.pin-err') || {}).textContent || '')); await look(page, `code-refus-${k}`, '.pin', w === 390); for (const c of '4207') await page.click(`.pin [data-k="${c}"]`); await page.waitForSelector('.pin', { state: 'detached' }); await page.waitForSelector('#main .hero');
    pins[k].hidden = !/vidéo|TikTok/.test(main); await ctx.close();
  }
  if (low.length || out.length) console.log([...new Set(low)].join('\n'), '\n' + [...new Set(out)].join('\n'));
  check('premier lancement : le bouton d\'import visible sans défiler, même sur un petit écran ; chaque plateforme mène à sa marche à suivre', () => { for (const [k, v] of Object.entries(fits)) assert.ok(v, k); for (const [id, re] of Object.entries({ instagram: /Instagram/, youtube: /Google/, snapchat: /Snapchat/, tiktok: /TikTok/, facebook: /Facebook/, messenger: /Messenger/, whatsapp: /WhatsApp/, netflix: /Netflix/ })) assert.match(tiles[id], re, id); });
  check('verrouillage : tout tient sans défiler, debout ou couché ; touches d\'au moins 44 points ; rien n\'est affiché derrière', () => { for (const [k, v] of Object.entries(pins)) { assert.ok(v.in && v.scroll <= 1, k + JSON.stringify(v)); assert.ok(v.small >= 44, k + JSON.stringify(v)); if (k !== 'couché') assert.ok(v.hidden, k); } });
  check('entrée, guide des neuf plateformes, accueil vide et code : 4,5 de contraste en sombre, clair et terminal ; aucun mot coupé, rien ne dépasse', () => { assert.deepEqual([...new Set(low)], []); assert.deepEqual([...new Set(out)], []); });
}
if (part('4')) {
  const { ctx, page } = await open(), bk = async (name, pw) => { await settings(page); const [dl] = await Promise.all([page.waitForEvent('download'), (async () => { await page.click('[data-act="backup"]'); await page.waitForSelector('.modal'); if (pw) { await page.fill('#dlg-in', pw); await page.click('.modal .btn.pri'); await page.waitForFunction(() => /Confirme/.test((document.querySelector('.modal h2') || {}).textContent)); await page.fill('#dlg-in', pw); } await page.click('.modal .btn.pri'); })()]), p = join(B.work, name + '.miroir'); await dl.saveAs(p); await B.idle(page); return p; };
  const put = async f => { await settings(page); await page.setInputFiles('#restore-file', f); await page.waitForSelector('.modal'); }, modal = () => page.innerText('.modal').then(t => t.replace(/[\u00a0\u202f]/g, ' ')), press = i => page.click(`.modal [data-i="${i}"]`), low = [];
  const L = six(), counts = j => { const o = JSON.parse(j), c = k => (o[k] || []).length; return { instagram: [c('msg'), c('act')], youtube: [c('ytw'), c('yts'), c('ytc')], snapchat: [c('scm'), c('scs'), c('scmem')], tiktok: [c('tta'), c('ttm')], facebook: [c('fba')], messenger: [c('msm'), c('msc')] }; };
  // Appli vide : la sauvegarde figée de la 5.3.1, rien à perdre
  const F531 = join(B.HERE, 'sauvegardes', 'miroir-5.3.1.miroir'); await put(F531); const m0 = await modal(), c0 = await page.getAttribute('.modal [data-i="0"]', 'class'), e0 = await raw(page); await press(1); await B.toastIs(page, /Restauration annulée/); const e1 = await raw(page);
  // Six plateformes, deux sauvegardes (claire, chiffrée), puis des données en plus : ce qui serait perdu est écrit
  await importFiles(page, L.filter(f => !/tiktok/i.test(f))); const clair = await bk('claire'), before = await raw(page), enc = await bk('chiffree', 'Mot de passe 1'); await importFiles(page, L.filter(f => /tiktok/i.test(f))); const full = await raw(page);
  await put(clair); await page.waitForSelector('.bk-l'); const m1 = await modal(), c1 = await page.getAttribute('.modal [data-i="0"]', 'class'), during = await raw(page);
  for (const t of ['dark', 'light']) { await page.evaluate(v => self.miroirTheme.set(v), t); await wait(page, 150); low.push(...await B.lowText(page, 'aperçu ' + t, '.modal')); await shot(page, 'apercu-' + t); } await page.evaluate(() => { self.miroirTheme.set('dark'); document.documentElement.classList.add('retro'); }); low.push(...await B.lowText(page, 'aperçu terminal', '.modal')); await page.evaluate(() => document.documentElement.classList.remove('retro'));
  await page.setViewportSize({ width: 360, height: 600 }); await wait(page, 150); const small = await page.evaluate(() => { const m = document.querySelector('.modal').getBoundingClientRect(), B = [...document.querySelectorAll('.modal .btn')].map(b => b.getBoundingClientRect()), l = document.querySelector('.bk-l'); return { in: m.top >= 0 && m.bottom <= innerHeight && B.every(b => b.bottom <= m.bottom - 8 && b.top >= m.top), scroll: l.scrollHeight > l.clientHeight }; }); await shot(page, 'apercu-petit'); const cue = () => page.evaluate(() => document.querySelector('.bk-l').classList.contains('bk-fade')), cue0 = await cue(); await page.evaluate(() => { const l = document.querySelector('.bk-l'); l.scrollTop = l.scrollHeight; }); await wait(page, 150); const cue1 = await cue(); await page.setViewportSize({ width: 390, height: 844 });
  await press(1); await B.toastIs(page, /Restauration annulée : rien n'a changé/); await B.idle(page); const after = await raw(page);
  // Chiffrée : le contenu n'apparaît qu'avec le bon mot de passe ; un mot de passe faux ou vide se retape
  await put(enc); const p0 = await modal(); await press(0); await page.waitForSelector('.modal-err'); const p1 = await modal(); await page.fill('#dlg-in', 'raté'); await press(0); await page.waitForFunction(() => /incorrect/.test((document.querySelector('.modal-err') || {}).textContent || '')); const p2 = await modal(), wrong = await raw(page);
  await page.fill('#dlg-in', 'Mot de passe 1'); await press(0); await page.waitForSelector('.bk-l'); const p3 = await modal(); await press(0); await B.toastIs(page, /Restauration terminée/); await B.idle(page); const back = await raw(page);
  // Même contenu que l'appli : aucun avertissement ; et un fichier sans date reste lisible
  await put(clair); await page.waitForSelector('.bk-l'); await wait(page, 200); const m2 = await modal(), big = await page.evaluate(() => { const l = document.querySelector('.bk-l'), m = document.querySelector('.modal').getBoundingClientRect(), b = l.getBoundingClientRect(); return { h: b.height, all: l.scrollHeight, left: b.height >= l.scrollHeight - 1 || innerHeight - m.height }; }); await press(1); await B.toastIs(page, /annulée/); await B.idle(page);
  const buf = readFileSync(clair), nl = buf.indexOf(10, 18), head = JSON.parse(buf.subarray(18, nl)); delete head.date; delete head.appv; await put(save({ name: 'sans-date.miroir', buf: Buffer.concat([Buffer.from('MIROIR-SAUVEGARDE\n' + JSON.stringify(head) + '\n'), buf.subarray(nl + 1)]) })); await page.waitForSelector('.bk-l'); const m3 = await modal(); await press(1); await B.toastIs(page, /annulée/); await B.idle(page);
  const name = { instagram: 'Instagram', youtube: 'YouTube', snapchat: 'Snapchat', tiktok: 'TikTok', facebook: 'Facebook', messenger: 'Messenger' }, C = counts(before);
  check('aperçu avant restauration : date, version, plateformes et volumes exacts ; rien n\'est écrit tant que tu n\'as pas confirmé, ni si tu annules', () => {
    assert.match(m1, /Ce que contient ce fichier\s+Sauvegarde du \d+ .+ 20\d\d, .+, Miroir 5\.\d+\.\d+\./); assert.match(m1, /Confirmer la restauration/); assert.match(c1, /danger/); assert.equal(during, full); assert.equal(after, full);
    const list = m1.slice(m1.indexOf('effacées de l\'appli')); for (const id of Object.keys(name)) { if (id === 'tiktok') { assert.ok(!list.includes('TikTok')); continue; } assert.ok(list.includes(name[id]), id); for (const k of C[id]) if (k) assert.ok(new RegExp(`(?:^|\\D)${k} `).test(list.split(name[id])[1]), `${id} ${k} : ${m1}`); }
  });
  check('aperçu : ce que l\'appli perdrait est dit, plateforme par plateforme ; rien à dire quand tout est dans le fichier', () => { assert.match(m1, /Absent de ce fichier\s+TikTok : ses données seront effacées de l'appli/); assert.ok(!/de plus|Absent/.test(m2), m2); assert.match(m2, /remplace tout/); });
  check('aperçu dans une appli vide : sauvegarde figée de la 5.3.1, rien ne sera remplacé', () => { assert.match(m0, /Miroir 5\.3\.1/); assert.match(m0, /L'appli est vide : rien ne sera remplacé/); assert.match(c0, /pri/); assert.equal(e1, e0); });
  check('sauvegarde chiffrée : contenu montré seulement avec le bon mot de passe ; faux ou vide, il se retape sans toucher à la base', () => { assert.match(p0, /Sauvegarde protégée/); assert.ok(!/Instagram|YouTube/.test(p0)); assert.match(p1, /Saisis le mot de passe/); assert.match(p2, /Mot de passe incorrect \(ou fichier abîmé\)\. Rien n'a changé/); assert.equal(wrong, full); assert.match(p3, /protégée par mot de passe/); sameBase(back, before); });
  check('sauvegarde sans date ni version : dite telle quelle, jamais « 1970 »', () => { assert.match(m3, /Sauvegarde sans date\./); assert.ok(!/1970|Invalid|NaN|undefined/.test(m3)); });
  check('aperçu : contraste, et boutons toujours visibles sur un petit écran (la liste défile seule, et ça se voit)', () => { assert.deepEqual(low, []); assert.ok(small.in && small.scroll, JSON.stringify(small)); assert.ok(big.left === true || big.left < 60, 'la liste prend toute la place disponible ' + JSON.stringify(big)); assert.deepEqual([cue0, cue1], [true, false]); assert.match(m1, /5 plateformes/); });
  // Libellés sous les chiffres : aucun mot coupé, sur les neuf plateformes, tous les onglets, quatre largeurs
  await importFiles(page, [...L.filter(f => /tiktok/i.test(f)), save(archive(household({ from: T0(2024, 9, 1) }))), ...phone().map(save), save(dcArchive(dcWorld()))]); const cutW = [], act = {};
  for (const w of [320, 360, 390, 430]) { await page.setViewportSize({ width: w, height: 844 }); for (const id of B.PLATS) { await plat(page, id); if (id === 'instagram') { const both = page.locator('#switch [data-acc="all"]'); if (await both.count()) await both.click(); await wait(page, 200); act[w] = await page.evaluate(() => { const t = [...document.querySelectorAll('.tile')].find(e => /tous exports fusionnés/.test(e.textContent)); t.scrollIntoView({ block: 'center' }); return t.innerText; }); await shot(page, 'activite-' + w); }
    for (const v of B.VIEWS) { await go(page, v); cutW.push(...(await page.evaluate(() => { const bad = []; for (const e of document.querySelectorAll('#main .kv span, #main .kv b, #main .tile .l, #main .tile .d')) { if (!e.getClientRects().length) continue; const w = document.createTreeWalker(e, NodeFilter.SHOW_TEXT), r = document.createRange(); while (w.nextNode()) for (const m of w.currentNode.nodeValue.matchAll(/[\p{L}\d]{4,}/gu)) { r.setStart(w.currentNode, m.index); r.setEnd(w.currentNode, m.index + m[0].length); const q = [...r.getClientRects()].filter(z => z.width > 1); if (new Set(q.map(z => Math.round(z.top))).size > 1) bad.push(m[0]); const box = e.closest('.kv > *, .tile').getBoundingClientRect(); if (q.some(z => z.right > box.right - 2)) bad.push(m[0] + ' (déborde)'); } } return bad; })).map(x => `${id} ${v} ${w} : ${x}`)); } } }
  if (cutW.length) console.log([...new Set(cutW)].join('\n'));
  check('libellés sous les chiffres : aucun mot coupé ni débordant, neuf plateformes, de 320 à 430 points de large ; « commentaires » et « enregistrements » entiers', () => { assert.deepEqual([...new Set(cutW)], []); for (const t of Object.values(act)) { assert.match(t, /commentaires/); assert.match(t, /enregistrements/); assert.ok(!t.includes('\u00ad')); } });
  await ctx.close();
}
/* ================= 5. Archives abîmées dans l'appli ================= */
if (part('5')) {
  const SRC = [exportA(), ...ytTakeout().parts, snapExports().exp1, tiktokExport1(), metaUnified()], F = parsed(SRC), sp = t => t.replace(/[\u00a0\u202f]/g, ' ');
  const LEAK = String.raw`\bNaN\b|\bundefined\b|\bnull\b|Invalid|\[object|Infinity|\b(?:1969|1970|2096|2999|5138)\b`;
  // Textes, étiquettes et tracés de l'écran : aucune valeur qui fuit (skip : la chaîne injectée elle-même, qui a le droit d'être un nom)
  const leaks = (page, skip) => page.evaluate(([src, skip]) => {
    const re = new RegExp(src), out = [];
    for (const root of [document.querySelector('#main'), ...document.querySelectorAll('.sheet.on')]) {
      const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); while (w.nextNode()) out.push(w.currentNode.nodeValue);
      for (const e of root.querySelectorAll('[aria-label],[alt]')) out.push(e.getAttribute('aria-label') || '', e.getAttribute('alt') || '');
      for (const e of root.querySelectorAll('svg *')) for (const a of e.attributes) if (/NaN|undefined|Infinity/.test(a.value)) out.push('NaN dans un tracé : ' + a.name);
    }
    return [...new Set(out.filter(t => re.test(t) && !(skip && t.includes(skip))).map(t => t.trim().slice(0, 80)))];
  }, [LEAK, skip]);
  async function crawl(page, skip, tag) {
    const bad = []; let n = 0;
    for (const id of B.PLATS) {
      await closeSheets(page); await page.click('#nav [data-v="accueil"]'); if (await page.evaluate(() => document.querySelector('#btn-plat').classList.contains('hidden'))) { if (id !== 'instagram') continue; } else { await page.click('#btn-plat'); await page.waitForSelector('.sheet.on [data-plat]'); const b = await page.$(`.sheet.on [data-plat="${id}"]`); if (!b) { await closeSheets(page); continue; } await wait(page, 320); await b.click(); await wait(page, 350); }
      for (const v of B.VIEWS) {
        await go(page, v); await page.evaluate(() => document.querySelectorAll('#main details').forEach(d => { d.open = true; })); n++; bad.push(...(await leaks(page, skip)).map(t => `${tag}, ${id} ${v} : ${t}`));
        const k = await page.evaluate(() => { let k = 0; document.querySelectorAll('#main .chip, #main button.tile, #main .prow, #main button.frow').forEach(e => { if (e.getClientRects().length && k < 7) e.dataset.fz = k++; }); return k; });
        for (let i = 0; i < k; i++) { if (!await page.evaluate(i => { const e = document.querySelector(`#main [data-fz="${i}"]`); if (!e || /data-act="(?:pick|backup|restore|resume-img|bilan-img)"/.test(e.outerHTML.slice(0, 200))) return false; e.click(); return true; }, i)) continue; await wait(page, 100); n++; bad.push(...(await leaks(page, skip)).map(t => `${tag}, ${id} ${v} › : ${t}`)); if (await page.$('.sheet.on')) await closeSheets(page); if (await page.evaluate(v => !document.querySelector(`#nav [data-v="${v}"].on`), v)) { await go(page, v); break; } }
      }
    }
    return { bad, n };
  }
  const bad = [], cards = {}; let seen = 0;
  for (const [k, at] of [['comptes vides', 0], ['nul', 119], ['fatras', 38], ['date de 2999', 238], ['géant', 57], ['négatif', 11]]) {
    const { ctx, page } = await open(), n0 = B.errors.length, L = (k === 'comptes vides' ? emptied(SRC) : damage(F, BAD[k], at)).map(save); cards[k] = sp(await importFiles(page, L)); await shot(page, 'abime-' + k.replace(/\s/g, '-'));
    const c = await crawl(page, typeof BAD[k] === 'string' ? BAD[k].slice(0, 12) : '', k); bad.push(...c.bad, ...B.errors.slice(n0).map(e => `${k}, erreur : ${e.slice(0, 160)}`)); seen += c.n; await ctx.close();
  }
  if (bad.length) console.log([...new Set(bad)].slice(0, 30).join('\n'));
  check(`comptes entièrement vides et valeurs impossibles : six plateformes, ${seen} écrans, filtres et fiches parcourus sans « NaN », « undefined », date impossible ni erreur`, () => { assert.deepEqual([...new Set(bad)], []); for (const [k, t] of Object.entries(cards)) assert.ok(!/\bNaN\b|undefined|\[object|interrompu/.test(t), k + t); });

  // Ce qui est dit : archive coupée, fichier abîmé, liste d'abonnés illisible ; et la base d'avant, intacte
  const { ctx, page } = await open({ dpr: 2 }); await importFiles(page, [save(exportA()), save(tiktokExport1())]); const w = JSON.parse(await raw(page)), ig = exportA(), zip = readZip(ig.buf), swap = (re, f) => makeZip(zip.map(([n, b]) => [n, re.test(n) ? f(b) : b]));
  const half = b => b.subarray(0, b.length >> 1), nm = ig.name.replace('2026-12-01', '2026-12-08'), T = tiktokExport1(), one = n => ({ name: n, buf: T.buf.subarray(0, 900) });
  const r1 = sp(await importFiles(page, [save(one(T.name))])), same = JSON.parse(await raw(page));
  // Liste d'abonnés illisible : « Période partielle » est déjà choisie, avec la raison
  await settings(page); await page.setInputFiles('#file', save({ name: nm, buf: swap(/followers_1\.json$|personal_information\.json$|liked_posts\.json$/, half) })); await page.waitForSelector('.sheet.on [data-go]'); await wait(page, 350); const plan = sp(await page.innerText('.sheet.on')), mode = await page.textContent('.sheet.on .seg2 .on'); await shot(page, 'abime-choix'); await page.click('[data-go]'); await B.toastIs(page, /Import terminé, sauf des fichiers abîmés/); await B.idle(page);
  const r2 = sp(await page.innerText('#import-card')); await page.evaluate(() => document.querySelector('.res').scrollIntoView({ block: 'center' })); await shot(page, 'abime-carte'); const low = await B.lowText(page, 'carte', '#import-card');
  // Liste d'abonnements illisible, import « Depuis le début » : pas d'instantané non plus
  const r4 = sp(await importFiles(page, [save({ name: nm.replace('2026-12-08', '2026-12-09'), buf: swap(/following\.json$/, half) })])), after = JSON.parse(await raw(page));
  const r3 = sp(await importFiles(page, [save({ name: T.name.replace(/\d+/, '1797999999'), buf: makeZip(readZip(T.buf).map(([n, b]) => [n, /\.json$/.test(n) ? half(b) : b])) })])), last = JSON.parse(await raw(page)), nets = d => d.ttn.map(x => [x.F && x.F.length, x.G && x.G.length].join());
  await plat(page, 'instagram'); const gone = await page.innerText('#main');
  check('archive coupée : refusée en clair, la base ne bouge pas d\'un octet', () => { assert.match(r1, /Archive incomplète : le téléchargement s'est arrêté en route/); for (const k of Object.keys(w)) if (k !== 'kv') assert.deepEqual(same[k], w[k], k); });
  check('fichiers abîmés dans une bonne archive : nommés un par un avec la raison, sans dossier ni message en anglais ; le reste est importé', () => { assert.match(r2, /4 fichiers illisibles, le reste est importé/); for (const n of ['followers_1.json', 'personal_information.json', 'liked_posts.json']) assert.match(r2, new RegExp(`Illisible : ${n.replace('.', '\\.')} : JSON abîmé`)); assert.match(r2, /personal_information\.json : JSON abîmé \(2 fichiers\)/); assert.ok(!/Unexpected|position|connections\//.test(r2), r2); assert.deepEqual(low, []); });
  check('liste d\'abonnés illisible : pas d\'instantané, aucun faux départ, et c\'est expliqué', () => { assert.match(plan, /Un fichier de la liste d'abonnés est abîmé/); assert.match(mode, /Période partielle/); assert.match(r4, /Liste d'abonnés ou d'abonnements abîmée : pas d'instantané cette fois/); assert.equal(after.snaps.length, w.snaps.length); assert.ok(!/partis?\b/.test(gone), gone.slice(0, 400)); });
  check('fichier TikTok coupé : ce qui précède est gardé, c\'est dit, et la liste d\'abonnés connue ne rétrécit pas', () => { assert.match(r3, /Abîmé : user_data_tiktok\.json : lu en partie \(fichier incomplet, la fin manque\)/); assert.deepEqual(nets(last).slice(0, 1), nets(w)); assert.equal(last.ttn.length, w.ttn.length); });
  await ctx.close();
}
await B.end('5.4.1');
