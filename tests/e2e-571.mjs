// Tests Chromium de la 5.7.1. Lancement : node tests/e2e-571.mjs [captures] ; MIROIR_PARTIES=12 pour certaines parties.
// 1. partage d'Android accompagné d'un texte (« shared.txt ») ou de médias en vrac, par le vrai script hors ligne ; 2. initiales, accords des
// conversations à relier, marge basse du guide d'export ; 3. registre : lecture et recherche au format commun dans la vraie page, comparées à l'écran ;
// 4. une neuvième plateforme inventée, ajoutée comme le dit TECHNIQUE.md (tests/fixtures-neuf.mjs), présente partout sans toucher au reste.
// 5. première visite : chaque fichier demandé une seule fois au site, mode avion ensuite, dans les deux langues.
import assert from 'node:assert/strict';
import http from 'node:http';
import { existsSync, readFileSync } from 'node:fs';
import { extname, join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { chromium } from './navigateur.mjs';
import { scriptsOf } from './cles.mjs';
import * as F from './fixtures-wa.mjs';
import { exportA, exportB } from './fixtures.mjs';
import { bench } from './page.mjs';
import { appNeuf, archive as neuf, MESSAGES } from './fixtures-neuf.mjs';

const B = await bench('e2e-571'), { URL0, save, check, open, toastIs, noToast, idle, closeSheets, go, plat, settings, raw, shot, end } = B, part = k => !process.env.MIROIR_PARTIES || process.env.MIROIR_PARTIES.includes(k);
const W = F.world(), eq = (a, b, m) => assert.deepEqual(a, b, m), sp = t => t.replace(/[\u00a0\u202f]/g, ' '), db = async page => JSON.parse(await raw(page));

/* ---------- 1. Partage ---------- */
if (part('1')) {
  // Une autre adresse tient le rôle de WhatsApp : elle envoie son formulaire à Miroir, comme Android le fait
  const other = http.createServer((q, r) => { r.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); r.end(`<!doctype html><title>WhatsApp</title><form method="post" enctype="multipart/form-data" action="${URL0}partage"><input type="file" name="fichiers" multiple><button>Partager</button></form>`); }); await new Promise(r => other.listen(0, '127.0.0.1', r));
  const from = `http://127.0.0.1:${other.address().port}/`, note = { name: 'shared.txt', buf: Buffer.from('L\'historique de la discussion est joint sous le nom « Discussion WhatsApp avec Léa Martin ».') }, bulk = [['IMG-20240312-WA0001.jpg'], ['VID-20240312-WA0002.mp4'], ['PTT-20240312-WA0003.opus'], ['STK-20240312-WA0004.webp'], ['Devis.pdf'], ['Karim.vcf'], ['DOC-20240312-WA0005.txt']].map(([name]) => ({ name, buf: Buffer.from('xx') }));
  const { ctx, page } = await open({ sw: true, w: 360, h: 640 }); await page.waitForFunction(() => navigator.serviceWorker.controller || navigator.serviceWorker.ready.then(() => true)); await page.reload(); await page.waitForFunction(() => !!navigator.serviceWorker.controller); if (await page.$('[data-guide-skip]')) await page.click('[data-guide-skip]');
  const share = async files => {
    await page.goto(from); await page.setInputFiles('input[type=file]', files.map(save)); await page.click('button'); await page.waitForURL(u => u.href.startsWith(URL0)); await page.waitForSelector('.sheet.on .who-card'); await page.waitForTimeout(350);
    const cards = await page.locator('.sheet.on .who-card').count(); await page.click('.sheet.on [data-go]'); await toastIs(page, /Import terminé/); const toast = sp(await page.textContent('#toast')); await idle(page);
    return { cards, toast, err: await page.locator('#import-card .res.err').count(), red: await page.evaluate(() => /non reconnu|shared\.txt|IMG-|Devis/.test(document.querySelector('#import-card').textContent)), d: await db(page) };
  };
  const a = await share([F.txt(W.lea, 'androidFR'), note]); await shot(page, 'partage-texte'); const b = await share([...bulk, note, F.txt(W.num, 'androidFR')]), c = await share([note, F.zip(W.group, 'androidFR')]); await shot(page, 'partage-zip');
  check('partage d\'une discussion accompagnée d\'un texte (« shared.txt ») : une seule discussion proposée, import terminé, aucune erreur rouge', () => { eq([a.cards, a.err, a.red, a.d.wac.length], [1, 0, false, 1]); eq(a.toast.trim(), 'Import terminé : Miroir est à jour'); });
  check('partage « Avec médias » en vrac : seule la discussion est lue, les médias sont écartés sans erreur', () => { eq([b.cards, b.err, b.red, b.d.wac.length], [1, 0, false, 2]); });
  check('partage d\'un ZIP accompagné d\'un texte : pareil ; les trois discussions sont là, entières', () => { eq([c.cards, c.err, c.red, c.d.wac.length], [1, 0, false, 3]); eq(c.d.wam.length, W.lea.L.length + W.num.L.length + W.group.L.length); });
  B.outside.splice(0, B.outside.length, ...B.outside.filter(u => !u.startsWith(from))); await ctx.close(); other.close();
}

/* ---------- 2. Initiales, accords, guide ---------- */
if (part('2')) {
  const { ctx, page } = await open({ w: 360, h: 640 }); await B.importFiles(page, [exportA(), exportB(), ...F.phone(W)].map(save));
  const res = sp(await page.innerText('#import-card')).match(/Conversations : [^\n]+/)[0], bad = t => [...t.matchAll(/(?<![\d,.] ?)\b([01]) (reliées|liens|comptes supprimés|petits échanges|groupes)\b|\b(\d*[2-9]|\d+\d) (reliée|lien|compte supprimé|petit échange|groupe)\b/g)].map(m => m[0]);
  await plat(page, 'instagram'); await go(page, 'activite'); await page.click('#main [data-tab="msg"], #main [data-atab="msg"]').catch(() => {}); await page.waitForTimeout(400);
  const kv = await page.evaluate(() => { document.querySelectorAll('#main details').forEach(d => { d.open = true; }); return [...document.querySelectorAll('#main .card')].filter(c => /Conversations et pseudos/.test(c.textContent)).map(c => [...c.querySelectorAll('.kv > div')].map(d => d.querySelector('b').textContent + ' ' + d.querySelector('span').textContent)); });
  check('conversations à relier : chaque libellé s\'accorde avec son nombre, à l\'import comme dans l\'onglet Messages', () => { assert.match(res, /lien/); eq(bad(res), [], res); assert.ok(kv.length && kv.flat().some(t => /^\d+ liens? probables?$/.test(t)), JSON.stringify(kv)); eq(kv.flat().flatMap(bad), []); });
  await plat(page, 'whatsapp'); await go(page, 'accueil'); await page.click('#switch button:nth-child(2)'); await page.waitForSelector('#wa-top .av'); const av = await page.evaluate(() => [...document.querySelectorAll('#main .prow')].filter(r => r.querySelector('.av')).map(r => [r.querySelector('.av').textContent, r.querySelector('.pii').textContent])); await shot(page, 'initiales');
  check('initiales à l\'écran : « Léa Martin » donne « LM »', () => { eq(av.find(x => x[1] === F.LEA), ['LM', F.LEA]); assert.ok(av.every(([i]) => /^[\p{L}\p{N}]{1,2}$|^\?$/u.test(i)), JSON.stringify(av)); });
  await noToast(page); await ctx.close();
  const gaps = [];
  for (const lang of ['fr', 'en']) {
    const o = await open({ w: 360, h: 640, guide: true, init: `localStorage.setItem('miroir-langue', '${lang}')` }); await o.page.reload(); await o.page.waitForSelector('#guide'); await o.page.click('[data-guide-plat="whatsapp"]'); for (let k = 0; k < 3; k++) await o.page.click('[data-guide-next]');
    gaps.push(await o.page.evaluate(() => { const g = document.querySelector('#guide'); g.scrollTop = 1e6; return [g.querySelector('.g-body').dataset.step, Math.round(g.querySelector('.g-nav').getBoundingClientRect().top - g.querySelector('.g-body').lastElementChild.getBoundingClientRect().bottom)]; })); await o.page.waitForTimeout(600); await shot(o.page, 'guide-4-' + lang); await o.ctx.close();
  }
  check('guide WhatsApp, étape 4 sur 4 à 360 × 640 : la dernière note s\'arrête à 48 px au moins de la barre du bas, dans les deux langues', () => { for (const [s, g] of gaps) { eq(s, '4'); assert.ok(g >= 48, String(g)); } });
}
/* ---------- 3. Registre : la même chose que l'écran ---------- */
if (part('3')) {
  const { ctx, page } = await open({ w: 412 }); await B.importFiles(page, B.eight()); await noToast(page);
  // Le vrai moteur, la vraie base du navigateur : ce que lira la vue croisée
  const R = await page.evaluate(async () => { const E = engineMain(self.MIROIR_MODULES), d = await E.openDB(), o = {}; for (const id of miroirPlateformes.ORDER) o[id] = await miroirPlateformes.read(E, d, id); d.close(); return o; }), big = {}, res = {};
  const num = t => +sp(t).replace(/\D/g, ''); for (const p of ['youtube', 'snapchat', 'messenger', 'whatsapp']) { await plat(page, p); big[p] = num(await page.textContent('#main .hero .big')); }
  check('registre dans la page : chaque plateforme lue au même format ; le total est le grand chiffre de son accueil', () => { eq(Object.keys(R), B.PLATS); for (const [p, k] of Object.entries(big)) eq([p, R[p].n], [p, k]); for (const r of Object.values(R)) assert.ok(r.clock.hours.length === 24 && r.n > 0 && r.unit.length === 2); });
  const find = (id, q) => page.evaluate(async ([id, q]) => { const E = engineMain(self.MIROIR_MODULES), d = await E.openDB(), r = await miroirPlateformes.find(E, d, id, q); d.close(); return r.total; }, [id, q]);
  for (const [p, q, i] of [['whatsapp', 'demain', '#wasq'], ['youtube', 'luidji', '#ysq'], ['messenger', 'salut', '#mssq']]) { await plat(page, p); await page.click('#btn-search'); await page.waitForSelector(i); await page.fill(i, q); await page.waitForSelector('.sheet.on .search-count'); res[p] = [num((await page.textContent('.sheet.on .search-count')).split('·')[0]), await find(p, q)]; await closeSheets(page); }
  check('recherche du registre : autant de résultats que la recherche de la plateforme', () => { for (const [p, [a, b]] of Object.entries(res)) { eq([p, b], [p, a]); assert.ok(a > 0, p); } });
  // Le dossier des tests n'a aucun de ces fichiers : introuvables, comme pendant une mise en ligne à moitié faite
  const say = [], HERE = new URL('.', import.meta.url).pathname; for (const f of ['/lecture.js', '/ig-app.js', '/plateformes.js']) { await B.srv.sert({ swap: { [f]: HERE } }); await page.reload(); await page.waitForTimeout(400); say.push(/Mise à jour incomplète/.test(await page.innerText('#main'))); } await B.srv.sert({ swap: null });
  check('fichier commun absent (lecteurs, Instagram, registre) : la page le dit et se répare, au lieu de rester blanche', () => eq(say, [true, true, true])); await ctx.close();
}

/* ---------- 4. Une neuvième plateforme ---------- */
if (part('4')) {
  const N9 = await bench('e2e-571', appNeuf()), { ctx, page } = await N9.open({ w: 360, h: 640, guide: true, touch: true }), cards = await page.$$eval('#guide [data-guide-plat]', L => L.map(b => [b.dataset.guidePlat, b.querySelector('b').textContent, b.querySelector('.faint').textContent])), hello = sp(await page.innerText('#guide .g-list + .g-q, #guide .g-body > p')); await page.click('[data-guide-skip]');
  const res = sp(await N9.importFiles(page, [...N9.eight(), save(neuf())])); await noToast(page); const how = await page.$$eval('#import-card .lns .ln', L => L.map(d => d.querySelector('.t, .main').textContent.trim())), line = await page.isVisible('#nv-card'), d = JSON.parse(await N9.raw(page));
  check('neuvième plateforme : dans le guide, les Réglages et « Quel fichier » ; son archive reconnue parmi les autres, la base agrandie sans toucher au reste', () => {
    eq(cards.length, 9); eq(cards[8], ['neuvieme', 'Neuvième', 'un ZIP d\'essai']); assert.match(hello, /WhatsApp, Netflix et Neuvième/); assert.match(res, /Neuvième · 90 messages/); assert.ok(line); assert.ok(how.some(t => t.startsWith('Neuvième')), how.join()); eq([d.nvm.length, d.wac.length], [MESSAGES.length, 3]);
  });
  await N9.plat(page, 'neuvieme'); const home = await page.evaluate(() => [document.body.dataset.plat, document.querySelector('#main .hero .big').textContent, getComputedStyle(document.querySelector('#main .hero .badge')).color, [...document.querySelectorAll('#nav .lab')].map(e => e.textContent).join()]); await N9.shot(page, 'neuvieme');
  const cdp = await ctx.newCDPSession(page), T = (type, ...pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], id) => ({ x, y, id })) }), at = await page.locator('#btn-plat').evaluate(e => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
  await T('touchStart', at); await page.waitForSelector('.qm-r'); await page.waitForTimeout(250); const grid = await page.$$eval('.qm-r', L => L.map(e => { const r = e.getBoundingClientRect(); return [e.dataset.q, r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight]; })); await N9.shot(page, 'neuvieme-geste'); await T('touchCancel'); await page.waitForTimeout(200);
  check('neuvième plateforme : son accueil, sa teinte, ses onglets, et neuf cases entières à l\'écran dans le changement rapide (360 × 640)', () => { eq(home, ['neuvieme', '90', 'rgb(127, 224, 192)', 'Accueil,Personnes,Activité,Anecdotes']); eq(grid.map(g => g[0]), [...N9.PLATS, 'neuvieme']); assert.ok(grid.every(g => g[1])); });
  await page.click('#main [data-act="resume-img"]'); await page.waitForSelector('.sheet.on .yearimg'); const alt = sp(await page.getAttribute('.sheet.on .yearimg', 'alt')); await N9.closeSheets(page); await page.click('#main [data-act="bilan-img"]'); await page.waitForSelector('.sheet.on .yearimg'); if (await page.$('[data-cyear="2026"]')) { await page.click('[data-cyear="2026"]'); await page.waitForTimeout(600); } const chips = await page.$$eval('.sheet.on [data-cplat]', L => L.map(b => b.textContent)); await N9.closeSheets(page);
  await page.click('#btn-search'); await page.waitForSelector('#nvsq'); await page.fill('#nvsq', 'demain'); await page.waitForSelector('.neuf'); const hits = +(await page.textContent('.neuf')); await N9.closeSheets(page);
  const R = await page.evaluate(async () => { const E = engineMain(self.MIROIR_MODULES), d = await E.openDB(), r = await miroirPlateformes.read(E, d, 'neuvieme'), f = await miroirPlateformes.find(E, d, 'neuvieme', 'demain'); d.close(); return [r.n, r.clock.n, r.people.length, f.total]; });
  check('neuvième plateforme : résumé et bilan en image, recherche, et lecture au format commun de la vue croisée', () => { assert.match(alt, /^Mon résumé Neuvième\. 90 messages/); assert.ok(chips.includes('Neuvième'), chips.join()); const k = MESSAGES.filter(m => /demain/i.test(m.x)).length; eq([hits, R], [k, [90, 90, 3, k]]); });
  await N9.settings(page); await page.click('[data-lang-set="en"]'); await page.waitForFunction(() => document.documentElement.lang === 'en'); await page.waitForTimeout(400); const file = sp(await page.$$eval('#import-card .lns .ln', L => L.map(d => d.textContent).find(t => t.includes('Neuvième')) || '')); await N9.plat(page, 'neuvieme'); const tabs = await page.$$eval('#nav .lab', L => L.map(e => e.textContent).join());
  check('neuvième plateforme : ses textes anglais, dans son propre fichier, s\'ajoutent à ceux du socle', () => { assert.match(file, /A “neuvieme” ZIP/); assert.ok(!/fichier/.test(file), file); eq(tabs, 'Home,People,Activity,Trivia'); });
  check('neuvième plateforme : aucune erreur JavaScript', () => eq(N9.errors, [])); await ctx.close(); N9.srv.close();
}

/* ---------- 5. Première visite ---------- */
if (part('5')) {
  // Un site qui répond comme GitHub Pages : fichiers compressés, gardés dix minutes par le navigateur. Chaque demande est notée
  const ROOT = new URL('..', import.meta.url).pathname, TYPE = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/manifest+json' }, asked = []; let off = false;
  const site = http.createServer((q, r) => {
    if (off) return q.socket.destroy(); const u = new URL(q.url, 'http://x').pathname, f = join(ROOT, u.endsWith('/') ? u + 'index.html' : u), e = extname(f); if (!existsSync(f)) { asked.push([u, 404]); r.writeHead(404); return r.end(); }
    const b = readFileSync(f), z = e === '.png' ? b : gzipSync(b); asked.push([u, 200, b.length, z.length]); r.writeHead(200, { 'Content-Type': TYPE[e] + (e === '.png' ? '' : '; charset=utf-8'), 'Cache-Control': 'max-age=600', ...(e === '.png' ? {} : { 'Content-Encoding': 'gzip' }) }); r.end(z);
  });
  await new Promise(r => site.listen(0, '127.0.0.1', r)); const br = await chromium.launch(), url = `http://127.0.0.1:${site.address().port}/`, seen = {};
  for (const locale of ['fr-FR', 'en-US']) {
    off = false; asked.length = 0; const ctx = await br.newContext({ locale, viewport: { width: 360, height: 640 } }), page = await ctx.newPage(), bad = []; page.on('pageerror', e => bad.push(e.message));
    await page.goto(url); await page.waitForFunction(() => navigator.serviceWorker.ready.then(() => !!navigator.serviceWorker.controller)); await page.waitForTimeout(800); const first = asked.slice();
    off = true; site.closeAllConnections(); await page.reload(); await page.waitForSelector('#main .btn'); const say = sp(await page.innerText('#main')), missing = await page.evaluate(() => (typeof miroirLecture === 'function' && typeof instagramUI === 'function' && self.miroirPlateformes ? 0 : 1));
    seen[locale] = { first, say, missing, bad, more: asked.length - first.length }; await ctx.close();
  }
  await br.close(); site.close(); const list = scriptsOf(readFileSync(join(ROOT, 'index.html'), 'utf8'));
  check('première visite dans Chromium : chaque fichier demandé une seule fois au site, aucun introuvable, tous les scripts gardés', () => {
    for (const { first } of Object.values(seen)) { const U = first.map(a => a[0]); eq(U.filter((u, i) => U.indexOf(u) !== i), []); eq(first.filter(a => a[1] !== 200), []); for (const f of list) assert.ok(U.includes('/' + f), f); }
    const L = seen['fr-FR'].first; console.log(`   ${L.length} demandes, ${Math.round(L.reduce((n, a) => n + a[2], 0) / 1e3)} Ko, ${Math.round(L.reduce((n, a) => n + a[3], 0) / 1e3)} Ko compressés`);
  });
  check('site coupé ensuite : l\'appli s\'ouvre entière depuis le téléphone, en français comme en anglais', () => { for (const [l, x] of Object.entries(seen)) { eq([x.missing, x.bad, x.more], [0, [], 0], l); assert.match(x.say, l === 'fr-FR' ? /Importer mes archives/ : /Import my archives/); assert.ok(!/Mise à jour incomplète|Incomplete update/.test(x.say)); } });
}
await end('5.7.1');
