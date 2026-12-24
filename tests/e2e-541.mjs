// Test de bout en bout de la 5.4.1 dans Chromium. Lancement : node tests/e2e-541.mjs [dossier des captures]
//  1. Les 42 secrets déclenchés un par un, avec de vrais gestes (doigt, souris, clavier, réseau coupé), dans l'ordre d'une chasse
//  2. Le bandeau, la carte des Réglages (0, 1, 2, 42 secrets), les indices, la remise à zéro, la sauvegarde
//     (MIROIR_ANCIENNES : dossiers d'anciennes versions séparés par « : », qui doivent pouvoir relire une sauvegarde de la 5.4.1)
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { bench } from './page.mjs';

const B = await bench('541'), { CUR, check, open, six, save, importFiles, settings, plat, go, noToast, toastOf, closeSheets, raw, shot } = B;
const wait = (page, ms) => page.waitForTimeout(ms);
// La base, sans ce que la navigation y range d'elle-même (plateforme affichée, texte d'accueil déjà lu)
const data = j => { const o = JSON.parse(j); o.kv = o.kv.filter(r => !/^(platform|sasSeen|plat)/.test(r.k)); return o; };
const sameBase = (a, b) => { const x = data(a), y = data(b), diff = Object.keys(x).filter(k => JSON.stringify(x[k]) !== JSON.stringify(y[k])).map(k => (k === 'kv' ? x.kv.map((r, i) => (JSON.stringify(r) !== JSON.stringify(y.kv[i]) ? r.k : '')).filter(Boolean).join() : k)); assert.deepEqual(diff, []); };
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
  check('récompense : le petit miroir porte un monocle ; la base n\'a pas bougé d\'un octet pendant toute la chasse', () => { assert.deepEqual([mono, mono2], [1, 1]); sameBase(db1, db0); });
  await ctx.close();
}
/* ================= 2. Le bandeau et la carte des Réglages ================= */
{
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
  for (let i = 0; i < 3; i++) { await page.click('[data-egg="non"]'); await page.waitForTimeout(80); } await page.waitForSelector('#boom'); await page.click('#boom'); await page.waitForSelector('#secret'); const t1 = Date.now(), z2 = await page.evaluate(() => [document.querySelector('.no-touch').getBoundingClientRect().top, !!document.querySelector('#hunt-card')]);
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

  // Appareil qui demande moins d'animations : ni secousse, ni entrée animée ; la phrase le dit
  { const { ctx: c, page: p } = await open({ calm: true }); await importFiles(p, six().slice(4, 5)); await p.click('#btn-search'); await p.waitForTimeout(400); await p.click('.sheet.on input'); await p.keyboard.type('wizz'); await p.waitForSelector('#secret'); const r = await p.evaluate(() => [document.body.classList.contains('wizz'), getComputedStyle(document.querySelector('#secret')).animationName, document.querySelector('.sheet.on .egg').textContent]);
    check('moins d\'animations demandé : aucune secousse, bandeau posé sans mouvement, la phrase le dit', () => { assert.deepEqual(r.slice(0, 2), [false, 'none']); assert.match(r[2], /sans trembler/); }); await c.close(); }

  // Sauvegarde : les trouvailles partent avec, reviennent en s'ajoutant, et ne gênent aucune version plus ancienne
  await put(['42', 'ping', 'sudo']); await settings(page); const [dl] = await Promise.all([page.waitForEvent('download'), (async () => { await page.click('[data-act="backup"]'); await page.click('.modal .btn.pri'); })()]), bk = join(B.work, 'chasse.miroir'); await dl.saveAs(bk); await B.idle(page); const d0 = await raw(page);
  await put(['404']); await page.setInputFiles('#restore-file', bk); await page.waitForSelector('.modal'); await page.click('.modal [data-i="0"]'); await B.toastIs(page, /Restauration terminée/); await B.idle(page); const back = (await hunt(page)).f, d1 = await raw(page);
  check('sauvegarde : les secrets partent dans le fichier et s\'ajoutent à ceux de l\'appareil au retour ; la base est la même', () => { assert.deepEqual([...back].sort(), ['404', '42', 'ping', 'sudo']); sameBase(d1, d0); });
  await ctx.close();
  const seen = []; for (const v of (process.env.MIROIR_ANCIENNES || '').split(':').filter(Boolean)) { const o = await bench('541-ancienne', v), { ctx: c, page: p } = await o.open({ first: true }); await p.waitForTimeout(600);
    seen.push([v.split('/').pop(), await p.evaluate(b => new Promise(res => { const mods = self.MIROIR_MODULES ? '[' + self.MIROIR_MODULES.join(',') + ']' : ''; const w = new Worker(URL.createObjectURL(new Blob(['(' + engineMain + ')(' + mods + ')'], { type: 'text/javascript' }))); w.onmessage = e => { if (/done|error/.test(e.data.type)) { w.terminate(); res(e.data.type === 'error' ? e.data.message : e.data.res.records); } }; w.postMessage({ type: 'restore', file: new File([Uint8Array.from(atob(b), x => x.charCodeAt(0))], 'a.miroir'), password: '' }); }), readFileSync(bk).toString('base64'))]); await c.close(); o.server.close(); }
  if (seen.length) check(`sauvegarde de la 5.4.1 avec des secrets, relue par ${seen.length} versions plus anciennes (${seen.map(x => x[0]).join(', ')}) : acceptée par toutes`, () => { for (const [v, r] of seen) assert.ok(Number.isInteger(r) && r >= 5, `${v} : ${r}`); });
}
await B.end('5.4.1');
