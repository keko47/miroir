// Tests du site vitrine dans Chromium (Playwright). Aucune visite de test n'arrive chez GoatCounter : son script est remplacé
// par un faux compteur (ou ses envois sont arrêtés avant de partir), et toute requête vers l'extérieur est bloquée et signalée.
// Lancement, depuis la racine du dépôt : node site/tests/site.mjs
import http from 'node:http';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { join, extname, resolve } from 'node:path';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { keysOf } from '../../tests/cles.mjs';
import { blocs, net } from './blocs.mjs';
import { chromium } from '../../tests/navigateur.mjs';

const ROOT = resolve(new URL('../..', import.meta.url).pathname);
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
// Même adresse que GitHub Pages : le dépôt sous /miroir/
const server = http.createServer((q, r) => {
  const u = new URL(q.url, 'http://x').pathname;
  let f = u.startsWith('/miroir/') ? join(ROOT, u.slice(8)) : '';
  if (f && existsSync(f) && statSync(f).isDirectory()) f = join(f, 'index.html');
  if (!f || !existsSync(f)) { r.writeHead(404); r.end(); return; }
  r.writeHead(200, { 'content-type': MIME[extname(f)] || 'application/octet-stream', 'cache-control': 'no-cache' });
  r.end(readFileSync(f));
});
await new Promise(ok => server.listen(0, '127.0.0.1', ok));
const BASE = `http://127.0.0.1:${server.address().port}/miroir/`, SITE = BASE + 'site/';
const browser = await chromium.launch();
const FAKE = 'window.__hits = window.__hits || []; window.goatcounter = { count: h => window.__hits.push(h || { path: "page" }) }; window.goatcounter.count();';
let n = 0;
const ok = t => { n++; console.log('ok  ' + t); };

async function open({ w = 390, h = 844, gc = 'fake', url = SITE, lang = 'fr', ctx, ...o } = {}) {
  ctx = ctx || await browser.newContext({ locale: lang === 'en' ? 'en-US' : 'fr-FR', viewport: { width: w, height: h }, ...o });
  const errors = [], outside = [], sent = [];
  if (gc === 'real') await ctx.addInitScript(() => { window.goatcounter = { allow_local: true }; });
  await ctx.route(u => !u.href.startsWith(BASE) || (gc !== 'real' && u.href === SITE + 'count.js'), async route => {
    const u = route.request().url();
    if (gc === 'real' && u.startsWith('https://miroir.goatcounter.com/count?')) { sent.push(new URL(u).searchParams); return route.fulfill({ status: 200, contentType: 'image/gif', body: '' }); }
    if (u === SITE + 'count.js') {
      if (gc === 'blocked') return route.abort();
      if (typeof gc === 'number') await new Promise(k => setTimeout(k, gc));
      return route.fulfill({ contentType: 'text/javascript', body: FAKE });
    }
    outside.push(u);
    return route.abort();
  });
  const page = await ctx.newPage();
  page.on('pageerror', e => errors.push('exception : ' + e.message));
  page.on('console', m => { if (m.type() === 'error' && !(gc === 'blocked' && /ERR_FAILED/.test(m.text()))) errors.push(m.text()); });
  if (url) { await page.goto(url); await page.waitForFunction(() => window.MiroirDemo && document.querySelector('#phone .d-main')); }
  return { ctx, page, errors, outside, sent };
}
const clean = s => { assert.deepEqual(s.errors, [], 'erreurs dans la console'); assert.deepEqual(s.outside, [], 'requêtes vers l\'extérieur'); };

/* 1. Mise en page : six largeurs, dans les deux langues ; aucun débordement, zones tactiles et contrastes */
for (const lang of ['fr', 'en']) for (const [w, h] of [[320, 568], [360, 740], [430, 932], [768, 1024], [1280, 720], [1920, 1080]]) {
  const s = await open({ w, h, lang });
  const r = await s.page.evaluate(() => {
    const vw = document.documentElement.clientWidth, out = [], small = [], cut = [], low = [];
    // Contraste d'un texte avec chacune des couleurs qu'il peut avoir derrière lui : fonds empilés, transparences et dégradés compris ; le pire compte
    const nums = c => { const m = c.match(/[\d.]+/g).map(Number); return [m[0], m[1], m[2], m[3] === undefined ? 1 : m[3]]; }, over = (a, b) => [0, 1, 2].map(i => a[i] * a[3] + b[i] * (1 - a[3])).concat(1);
    const lum = c => { const [r, g, b] = c.map(v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * r + .7152 * g + .0722 * b; };
    const worst = e => {
      const chain = []; for (let p = e; p; p = p.parentElement) chain.unshift(getComputedStyle(p));
      let bgs = [[0, 0, 0, 1]];
      for (const s of chain) { const c = nums(s.backgroundColor), g = /gradient/.test(s.backgroundImage) ? s.backgroundImage.match(/rgba?\([^)]*\)/g).map(nums) : []; if (c[3]) bgs = bgs.map(b => over(c, b)); if (g.length) bgs = g.flatMap(x => bgs.map(b => over(x, b))); }
      return Math.min(...bgs.map(b => { const a = lum(over(nums(getComputedStyle(e).color), b)) + .05, z = lum(b) + .05; return Math.max(a, z) / Math.min(a, z); }));
    };
    for (const e of document.querySelectorAll('header *, main *, footer *')) {
      if (e.closest('.mi, .ring, svg, noscript') || !e.getClientRects().length) continue;
      const b = e.getBoundingClientRect(), cs = getComputedStyle(e);
      if (b.right > vw + 1 || b.left < -1) out.push(e.tagName + '.' + e.className);
      if (e.matches('.b, summary, .seg button, .links a') && b.height < 43.5) small.push(e.textContent.trim() + ' ' + b.height);
      if (e.matches('.b, .seg button, h1, h2, h3, .mail') && e.scrollWidth > e.clientWidth + 1 && cs.display !== 'inline') cut.push(e.textContent.trim());
      if ([...e.childNodes].some(t => t.nodeType === 3 && t.data.trim())) {
        const k = worst(e); if (k < 4.5) low.push(e.textContent.trim().slice(0, 30) + ' ' + k.toFixed(2));
      }
    }
    // Ovale du logo : visible de chaque côté du téléphone, sans toucher la légende ni le titre
    const R = q => document.querySelector(q).getBoundingClientRect(), ring = R('.ring'), fr = R('#frame'), cap = R('.cap'), tx = R('.intro-t'), pill = R('.launch .b');
    const hero = [ring.left < fr.left - 12, ring.right > fr.right + 12, ring.bottom <= cap.top, vw < 960 ? tx.bottom <= ring.top : tx.right <= ring.left + 1, pill.bottom < fr.bottom && pill.left > fr.left, fr.bottom < cap.top].map((v, i) => (v ? '' : 'règle ' + i)).filter(Boolean);
    // Teintes : chaque carte de plateforme a la sienne, et son extrait aussi
    const teints = new Set([...document.querySelectorAll('.plat')].filter(e => getComputedStyle(e).getPropertyValue('--pt').trim() && getComputedStyle(e).backgroundImage !== 'none').map(e => getComputedStyle(e).getPropertyValue('--pt') + getComputedStyle(e.querySelector('.pic')).color + getComputedStyle(e.querySelector('.extract')).getPropertyValue('--pa'))).size;
    return { teints, hero, sw: document.documentElement.scrollWidth - vw, out, small, cut, low, ext: [...document.querySelectorAll('.extract')].map(e => [e.children.length, e.scrollWidth - e.clientWidth, e.dataset.extract]) };
  });
  assert.ok(r.sw <= 0, `défilement horizontal à ${w} px, ${lang} : ${r.sw}`);
  for (const k of ['hero', 'out', 'small', 'cut', 'low']) assert.deepEqual(r[k], [], `${k} à ${w} px, ${lang}`);
  assert.equal(r.teints, 9);
  r.ext.forEach(([c, over, k]) => { assert.ok(c > 1); assert.ok(over <= 0, `extrait trop large à ${w} px : ${k}, ${over}`); });
  clean(s); await s.ctx.close();
}
ok('mise en page de 320 à 1920 px, en français et en anglais : aucun débordement, zones tactiles de 44 px, contrastes de 4,5 au moins');

/* 1 bis. La démo suit l'appli : mêmes pièces, même geste, styles tirés de sa feuille */
{
  const v = spawnSync(process.execPath, [join(ROOT, 'site/maj-demo.mjs'), '--verifie'], { encoding: 'utf8' });
  assert.equal(v.status, 0, v.stderr);
  const css = readFileSync(join(ROOT, 'site/demo.css'), 'utf8'), app = readFileSync(join(ROOT, 'app.js'), 'utf8').match(/APP_VERSION = '([^']+)'/)[1];
  assert.ok(!/:root|#(?:top|main|nav|switch|sheets|toast|guide|btn)\b|position: fixed|env\(/.test(css) && css.split('\n').filter(l => /^[^@\s}/]/.test(l)).every(l => l.startsWith('.mi')), 'une règle de la démo déborde sur le site');
  assert.ok(readFileSync(join(ROOT, 'site/demo.js'), 'utf8').includes(`appli ${app},`), 'version de la démo');
  ok('la démo est à jour avec l\'appli (kit.js, geste.js, styles), et ses styles ne sortent pas du téléphone');
}

/* 2. Métadonnées, liens, sécurité */
{
  const s = await open();
  const m = await s.page.evaluate(() => ({ og: Object.fromEntries([...document.querySelectorAll('meta[property^="og:"]')].map(e => [e.getAttribute('property'), e.content])), desc: document.querySelector('meta[name=description]').content, title: document.title,
    csp: document.querySelector('meta[http-equiv]').content, links: [...document.querySelectorAll('a[href]')].map(a => a.getAttribute('href')), open: [...document.querySelectorAll('[data-open]')].map(a => a.href),
    gc: document.querySelector('script[data-goatcounter]').outerHTML, ids: [...document.querySelectorAll('[id]')].map(e => e.id), blank: [...document.querySelectorAll('a[target=_blank]')].every(a => /noopener/.test(a.rel)) }));
  for (const k of ['type', 'site_name', 'locale', 'url', 'title', 'description', 'image', 'image:alt']) assert.ok(m.og['og:' + k], 'og:' + k);
  assert.ok(m.desc.length <= 170 && m.title.length <= 65);
  const png = readFileSync(join(ROOT, 'site', m.og['og:image'].split('/').pop()));
  assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [1200, 630]);
  assert.equal(m.gc, '<script data-goatcounter="https://miroir.goatcounter.com/count" async="" src="count.js"></script>');
  // Aucun code extérieur : seuls les fichiers du site peuvent s'exécuter, et la copie de GoatCounter est celle qui a été relue
  assert.match(m.csp, /script-src 'self';/);
  assert.equal(createHash('sha256').update(readFileSync(join(ROOT, 'site/count.js'))).digest('hex'), '792b7abd26c1fb6ae62906833e09a301251e2641816e69e4f95aba518f3fe3f0', 'count.js a changé');
  assert.ok(m.open.length >= 4 && m.open.every(u => u === BASE));
  for (const h of m.links.filter(x => x.startsWith('#'))) assert.ok(m.ids.includes(h.slice(1)), 'ancre ' + h);
  assert.equal(new Set(m.ids).size, m.ids.length, 'identifiants en double');
  assert.ok(m.links.some(h => h.startsWith('mailto:contact.miroir@proton.me')) && m.links.some(h => h.startsWith('https://github.com/keko47/miroir')) && m.blank);
  assert.ok(!/unsafe/.test(m.csp));
  clean(s); await s.ctx.close();
  ok('partage (Open Graph), image 1200 × 630, liens et ancres, aucun code extérieur, copie de GoatCounter intacte');
}

/* 3. Événements GoatCounter */
{
  const s = await open({ w: 1280, h: 800 });
  await s.page.evaluate(() => document.querySelectorAll('[data-open]').forEach(a => a.addEventListener('click', e => e.preventDefault())));
  await s.page.click('.intro [data-open]');
  await s.page.click('.intro-t [data-demo]');
  await s.page.click('[data-demo=tiktok]');
  await s.page.click('[data-install]');
  await s.page.evaluate(() => window.dispatchEvent(new Event('appinstalled')));
  const hits = await s.page.evaluate(() => window.__hits);
  assert.deepEqual(hits.map(h => h.path), ['page', 'event/open-app', 'event/demo', 'event/install-click', 'event/app-installed']);
  assert.ok(hits.slice(1).every(h => h.event === true && h.title && !h.path.startsWith('/')));
  clean(s); await s.ctx.close();
  // Script encore en route : l'événement attend, puis part une seule fois
  const l = await open({ w: 1280, h: 800, gc: 1200, url: null });
  await l.page.goto(SITE, { waitUntil: 'commit' });
  await l.page.waitForFunction(() => window.MiroirDemo && document.querySelector('#phone .d-main'));
  await l.page.evaluate(() => document.querySelector('.intro-t [data-demo]').click());
  assert.equal(await l.page.evaluate(() => !!window.goatcounter), false);
  await l.page.waitForFunction(() => window.__hits && window.__hits.length === 2);
  assert.deepEqual(await l.page.evaluate(() => window.__hits.map(h => h.path)), ['page', 'event/demo']);
  await l.ctx.close();
  // Script bloqué par un bloqueur de publicité : tout marche, aucune erreur
  const b = await open({ gc: 'blocked' });
  await b.page.evaluate(() => { document.querySelectorAll('[data-open]').forEach(a => a.addEventListener('click', e => e.preventDefault())); window.dispatchEvent(new Event('appinstalled')); });
  for (const q of ['.intro [data-open]', '[data-install]', '.intro-t [data-demo]']) await b.page.click(q);
  assert.equal(await b.page.evaluate(() => document.documentElement.classList.contains('full')), true);
  clean(b); await b.ctx.close();
  // Vrai script de GoatCounter (la copie) : la visite et l'événement partent bien vers miroir.goatcounter.com, sans cookie
  const v = await open({ w: 1280, h: 800, gc: 'real' });
  await v.page.click('.intro-t [data-demo]');
  for (let k = 0; v.sent.length < 2 && k < 50; k++) await v.page.waitForTimeout(100);
  assert.deepEqual(v.sent.map(q => [q.get('p'), q.get('e')]), [['/miroir/site/', null], ['event/demo', 'true']]);
  assert.deepEqual(await v.ctx.cookies(), []);
  clean(v); await v.ctx.close();
  ok('événements open-app, demo, install-click, app-installed ; vrai script de GoatCounter ; script lent ou bloqué sans erreur');
}

// Mots du français de tous les jours, absents de l'anglais
const FR = /[àâçèêëîôùûœæ«»]|\b(?:le|la|les|des|du|une|et|est|sont|avec|pour|dans|sur|pas|ton|tes|ta|cette|qui|que|aux|au|jours?|mois|année|fois|depuis|sans|rien|tous|toi|vu|vues?|écoutes?|vidéos?|amis?|profils?)\b/i;
/* 4. Démo : tous les écrans, onglets et fiches, dans les deux langues */
const chiffres = {};
for (const lang of ['fr', 'en']) {
  const s = await open({ w: 1280, h: 900, lang }), en = lang === 'en', leak = new Set();
  const lire = () => s.page.evaluate(() => { const p = document.querySelector('#phone'), out = p.innerText.split('\n'); for (const e of p.querySelectorAll('[aria-label], [placeholder]')) out.push(e.getAttribute('aria-label') || '', e.getAttribute('placeholder') || ''); return out.filter(Boolean); });
  const fuite = async () => { if (en) for (const t of await lire()) if (t.length > 2 && FR.test(t.replace(/Français/g, ''))) leak.add(t); };
  await s.page.click('.intro-t [data-demo]');
  let screens = 0, sheets = 0;
  const check = async where => {
    screens++;
    const r = await s.page.evaluate(() => { const m = document.querySelector('#phone .d-main'), bad = [...m.querySelectorAll('.big, .kv b, .tile .v, .btn, .hv, .balrow .v')].filter(e => e.getBoundingClientRect().right > m.getBoundingClientRect().right + 1 || e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).display !== 'inline').map(e => e.textContent); return { t: document.querySelector('#phone').innerText, over: m.scrollWidth - m.clientWidth, bad, nav: [...document.querySelectorAll('#phone .d-nav button')].map(b => b.scrollWidth - b.clientWidth),
      // Filtre du haut : un nom peut finir en « … », pas se réduire à une lettre ; celui qu'on a choisi est à l'écran
      filtre: [...document.querySelectorAll('#phone .d-switch:not(.hidden) button')].filter(b => (b.scrollWidth > b.clientWidth + 1 && b.clientWidth < 90) || (b.matches('.on') && (b.getBoundingClientRect().left < b.parentNode.getBoundingClientRect().left - 1 || b.getBoundingClientRect().right > b.parentNode.getBoundingClientRect().right + 1))).map(b => b.textContent) }; });
    assert.ok(!/undefined|NaN|null|\[object|Infinity/.test(r.t), where + ' : texte cassé');
    assert.ok(r.over <= 0, where + ' : débordement ' + r.over);
    assert.deepEqual(r.bad, [], where + ' : chiffre coupé');
    assert.ok(r.nav.every(x => x <= 0), where + ' : barre du bas');
    assert.deepEqual(r.filtre, [], where + ' : filtre du haut');
    await fuite();
  };
  const PLATS = ['instagram', 'youtube', 'snapchat', 'tiktok', 'facebook', 'messenger', 'whatsapp', 'netflix', 'discord'];
  for (const p of PLATS) {
    await s.page.evaluate(x => window.MiroirDemo.setPlat(x), p);
    for (let v = 0; v < 4; v++) {
      await s.page.click(`#phone .d-nav button:nth-child(${v + 1})`);
      const F = await s.page.locator('#phone .d-switch:not(.hidden) button').count();
      for (let f = 0; f < Math.max(1, F); f++) {
        if (F) await s.page.click(`#phone .d-switch button:nth-child(${f + 1})`);
        await check(`${p} écran ${v + 1} filtre ${f}`);
        const T = await s.page.locator('#phone .d-main [data-d^="t:"]').count();
        for (let t = 0; t < T; t++) { await s.page.evaluate(i => document.querySelectorAll('#phone .d-main [data-d^="t:"]')[i].click(), t); await check(`${p} écran ${v + 1} onglet ${t}`); }
      }
      if (F) await s.page.click('#phone .d-switch button:nth-child(1)');
      // Toutes les fiches de l'écran s'ouvrent, sans rien casser, et se ferment
      const L = await s.page.evaluate(() => [...new Set([...document.querySelectorAll('#phone .d-main [data-d^="p:"], #phone .d-main [data-d^="ent:"], #phone .d-main [data-d^="acc:"], #phone .d-main [data-d^="nf:"], #phone .d-main [data-d^="wc:"], #phone .d-main [data-d^="dc:"], #phone .d-main [data-d^="search:"]')].map(b => b.dataset.d))]);
      for (const d of L) {
        const r = await s.page.evaluate(x => { [...document.querySelectorAll('#phone .d-main [data-d]')].find(b => b.dataset.d === x).click(); const b = document.querySelector('#phone .sheet.on .body'); const o = { t: b.innerText, over: b.scrollWidth - b.clientWidth, open: window.MiroirDemo.open }; document.querySelector('#phone .sheet.on [data-d=close]').click(); return { ...o, after: window.MiroirDemo.open }; }, d);
        sheets++; if (en && FR.test(r.t)) leak.add(r.t.split('\n').filter(t => FR.test(t)).join(' / '));
        assert.ok(r.open === 1 && r.after === 0 && r.t.length > 20 && !/undefined|NaN|null/.test(r.t) && r.over <= 0, `fiche ${d} ${JSON.stringify(r)}`);
      }
    }
  }
  // Cohérence des chiffres affichés
  const c = await s.page.evaluate(() => { const { IG, SC, TT, YT, FB, MS, fbOff } = window.MiroirDemo.data, S = a => a.reduce((x, y) => x + y, 0), V = (o, i) => S(Object.values(o).map(x => x[i])); return [S(FB.codes.map(x => x[1])) === FB.react, S(FB.months.map(m => m[1])) === FB.react, S(FB.hours) === FB.react + FB.comments, V(FB.p, 0) < FB.react, V(FB.p, 1) < FB.comments, S(FB.types.map(x => x[1])) === fbOff, S(MS.H) === MS.me, S(MS.months.map(m => m[1])) === MS.n, S(MS.formats.map(x => x[1])) === MS.n, V(MS.p, 2) === MS.calls, V(MS.p, 3) === MS.min, MS.me + MS.th === MS.n, S(IG.heat) === IG.mine, S(IG.months.map(m => m[1])) === IG.mine + IG.recv, S(TT.sizes.map(x => x[1])) === TT.sessions, S(TT.hours) === TT.nW, S(TT.heat) === TT.nW, S(YT.hV) === YT.nV, S(YT.hM) === YT.nM, S(SC.hours.snaps) === SC.sS + SC.sR, IG.curve.at(-1)[1] === IG.F, IG.curve.at(-1)[1] - IG.curve.at(-2)[1] === IG.plus - IG.minus, S(YT.artists.map(a => a[1])) < YT.nM, S(YT.chans.map(a => a[1])) < YT.nV]; });
  assert.ok(c.every(Boolean), 'chiffres incohérents ' + c);
  // WhatsApp : chaque discussion retombe sur ses participants, et « Toutes » sur ses discussions
  const w = await s.page.evaluate(() => {
    const { C, all, P } = window.MiroirDemo.data.WA, S = a => a.reduce((p, q) => p + q, 0), bad = [], see = (ok, what) => { if (!ok) bad.push(what); }, L = Object.values(C);
    for (const [k, g] of [...Object.entries(C), ['toutes', all]]) { see(S(g.H) === g.n, k + ' horloge'); see(S(g.hours) === g.n, k + ' heures'); see(S(g.months.map(m => m[1])) === g.n, k + ' mois'); see(S(g.med) < g.n && S(g.ret) + S(g.ed) < g.n, k + ' médias'); if (g.who) { const W = Object.values(g.who); see(S(W.map(x => x[0])) === g.n && S(W.map(x => x[3])) === S(g.init) && S(W.map(x => x[1])) === S(g.words) && g.best[1] < g.n, k + ' participants'); } }
    for (const q of ['n', 'me', 'missed']) see(all[q] === S(L.map(c => c[q])), 'somme : ' + q); for (const q of ['med', 'ret', 'ed', 'init']) see(all[q].every((v, i) => v === S(L.map(c => c[q][i]))), 'somme : ' + q);
    see(S(Object.values(P).map(o => o.n)) === all.n - all.me, 'personnes'); return bad;
  });
  assert.deepEqual(w, [], 'démo WhatsApp');
  // Netflix : pour « Tous » comme pour chaque profil, tout ce qui est réparti retombe sur le total, et « Tous » est la somme des deux profils
  const x = await s.page.evaluate(() => {
    const X = window.MiroirDemo.data.NX, S = a => a.reduce((p, q) => p + q, 0), bad = [], see = (ok, what) => { if (!ok) bad.push(what); };
    for (const k of ['all', 'c', 'l']) {
      const g = X[k];
      see(S(g.H) === g.n, k + ' horloge'); see(S(g.S) + S(g.F) === g.min && g.ser + g.film === g.min, k + ' années');
      see(S(g.months.map(m => m[1])) === g.min, k + ' mois'); see(S(g.dev) === g.min, k + ' appareils'); see(S(g.land.map(m => m[1])) === g.min, k + ' pays');
      see(S(g.ends) === g.nSearch, k + ' recherches'); see(S(g.films.map(f => f.min)) <= g.film && g.films.length <= g.nF && g.series.length <= g.nS, k + ' classements');
      X.Y.forEach((y, j) => see(S(g.series.map(e => e.years[j])) <= g.S[j], `${k} séries de ${y}`));
      for (const e of g.series) see(S(e.years) === e.min, `${k} ${e.t}`);
      for (const r of g.run) see(r[2] <= g.series.find(e => e.i === r[7]).years[X.Y.indexOf(r[3].slice(-4))], `${k} marathon ${r[0]}`);
      for (const w of g.wait) see(g.list[w[2]] >= g.wait.filter(z => z[2] === w[2]).length && (w[2] !== 0 || !g.series.concat(g.films).some(e => e.t === w[0])), `${k} Ma liste ${w[0]}`);
    }
    for (const q of ['n', 'min', 'ser', 'film', 'auto', 'runs', 'nSearch']) see(X.all[q] === X.c[q] + X.l[q], 'somme des profils : ' + q);
    return bad;
  });
  assert.deepEqual(x, [], 'démo Netflix');
  // Discord : les salons, l'horloge, les mois et le calendrier retombent sur le même total ; la télémétrie, sur ses dossiers et ses lieux
  const d = await s.page.evaluate(() => { const X = window.MiroirDemo.data.DC, S = a => a.reduce((p, q) => p + q, 0), L = Object.values(X.C), T = X.tel; return { salons: S(L.map(c => c[3])) === X.n, mots: S(L.map(c => c[4])) === X.w, horloge: S(X.H) === X.n && S(X.hours) === X.n, mois: S(X.months.map(m => m[1])) === X.n, jours: S(X.days) === X.months[X.months.length - 1][1], annee: T.msgs === S(X.months.filter(m => m[0].startsWith('2026')).map(m => m[1])), dossiers: T.raw === S(Object.values(T.by)) && T.n === Math.max(...Object.values(T.by)), lieux: S(T.places.map(x => x[1])) === T.sec, ouvertures: S(T.opens) === T.app, releves: T.note.every(x => x[1] <= T.n) }; });
  assert.deepEqual(Object.entries(d).filter(x => !x[1]), [], 'démo Discord');
  chiffres[lang] = await s.page.evaluate(() => JSON.stringify(window.MiroirDemo.data).match(/(?<=[[,:])-?\d+(?:\.\d+)?(?=[\],}])/g).join());
  // Recherche sans accents, surlignée ; mode discret ; case de l'horloge ; info-bulle
  await s.page.evaluate(() => window.MiroirDemo.setPlat('instagram'));
  await s.page.click('#phone [data-d="search:"]');
  await s.page.fill('#phone .sheet.on [data-s]', en ? 'HIKE' : 'RANDONNEE');
  assert.equal(await s.page.textContent('#phone .sheet.on mark'), en ? 'hike' : 'randonnée');
  await s.page.fill('#phone .sheet.on [data-s]', 'zzz');
  assert.match(await s.page.textContent('#phone .sheet.on [data-res]'), en ? /No results/ : /Aucun résultat/); await fuite();
  await s.page.keyboard.press('Escape');
  await s.page.click('#phone .d-disc');
  await s.page.waitForTimeout(300);
  assert.ok(await s.page.evaluate(() => [...document.querySelectorAll('#phone .d-main .pii, #phone .d-main .av')].every(e => getComputedStyle(e).filter.includes('blur'))));
  await s.page.click('#phone .d-disc');
  await s.page.click('#phone .d-nav button:nth-child(3)');
  await s.page.click('#phone [data-d="t:act:msg"]');
  await s.page.click('#phone .heat i:nth-child(100)');
  assert.match(await s.page.textContent('#phone .heat-cap'), en ? /^\w+day \d+\s[AP]M to \d+\s[AP]M: [\d,]+ messages\.$/ : /^Le \w+ de \d+ h à \d+ h : .+ messages\.$/);
  // Netflix : recherche dans les titres, profils nommés en haut de l'écran et floutés avec le reste
  await s.page.evaluate(() => window.MiroirDemo.setPlat('netflix'));
  await s.page.click('#phone [data-d="search:"]');
  await s.page.fill('#phone .sheet.on [data-s]', en ? 'garden' : 'potager');
  assert.equal(await s.page.textContent('#phone .sheet.on mark'), en ? 'Garden' : 'Potager');
  // Chaque mot proposé trouve quelque chose
  for (const p of PLATS) { await s.page.keyboard.press('Escape'); await s.page.evaluate(x => window.MiroirDemo.setPlat(x), p); await s.page.click('#phone [data-d="search:"]'); for (const b of await s.page.$$('#phone .sheet.on [data-w0]')) { await b.click(); assert.ok(await s.page.locator('#phone mark').count(), `${lang} ${p} : ${await b.textContent()}`); await fuite(); } }
  assert.deepEqual([...leak], [], 'français dans la démo en anglais');
  await s.page.keyboard.press('Escape'); await s.page.evaluate(() => window.MiroirDemo.setPlat('netflix'));
  await s.page.click('#phone .d-disc');
  await s.page.waitForTimeout(300);
  assert.deepEqual(await s.page.evaluate(() => [...document.querySelectorAll('#phone .d-switch button')].map(b => [b.textContent, [b, ...b.querySelectorAll('*')].some(e => getComputedStyle(e).filter.includes('blur'))])), [[en ? 'All' : 'Tous', false], ['Camille', true], ['Lou', true]]);
  assert.ok(await s.page.evaluate(() => { const L = [...document.querySelectorAll('#phone .d-main .pii')]; return L.length > 10 && L.every(e => getComputedStyle(e).filter.includes('blur')); }), 'titres et profils floutés');
  // Discord : salons, serveurs, jeux et personnes floutés, sur chaque écran
  for (const v of ['accueil', 'salons', 'activite']) { await s.page.evaluate(v => window.MiroirDemo.setPlat('discord', v), v); assert.ok(await s.page.evaluate(() => { const L = [...document.querySelectorAll('#phone .d-main .pii, #phone .d-main .av')]; return L.length > 5 && L.every(e => getComputedStyle(e).filter.includes('blur')); }), 'Discord flouté : ' + v); }
  await s.page.click('#phone .d-disc');
  // La démo n'ouvre aucune base et ne garde rien
  assert.deepEqual(await s.page.evaluate(async () => [(await indexedDB.databases()).length, localStorage.length, document.cookie]), [0, 0, '']);
  clean(s); await s.ctx.close();
  ok(`démo en ${en ? 'anglais' : 'français'} : ${screens} écrans et ${sheets} fiches sans texte cassé ni débordement, chiffres cohérents, aucune base ouverte`);
}

/* 5. Démo en plein écran sur téléphone, bouton Retour */
{
  const s = await open({ w: 360, h: 700, hasTouch: true, isMobile: true });
  const state = () => s.page.evaluate(() => { const f = document.querySelector('#frame').getBoundingClientRect(); return { full: document.documentElement.classList.contains('full'), box: [f.left, f.top, f.width, f.height].map(Math.round), sheets: window.MiroirDemo.open, inert: document.querySelector('main').inert }; });
  await s.page.evaluate(() => document.querySelector('[data-demo=snapchat]').scrollIntoView({ behavior: 'instant', block: 'center' }));
  const y = await s.page.evaluate(() => Math.round(scrollY));
  await s.page.tap('[data-demo=snapchat]');
  assert.deepEqual(await state(), { full: true, box: [0, 0, 360, 700], sheets: 0, inert: true });
  assert.match(await s.page.textContent('#phone .plat-pill'), /Snapchat/);
  assert.ok(await s.page.evaluate(() => { const n = document.querySelector('#phone .d-nav').getBoundingClientRect(), m = document.querySelector('#phone .d-main'); return Math.round(n.bottom) <= innerHeight && m.scrollWidth <= m.clientWidth; }), 'barre du bas à l\'écran');
  await s.page.tap('#phone .d-main .rk');
  assert.equal((await state()).sheets, 1);
  await s.page.goBack(); assert.deepEqual([(await state()).full, (await state()).sheets], [true, 0]);
  await s.page.goBack(); await s.page.waitForFunction(() => !document.documentElement.classList.contains('full'));
  assert.equal(await s.page.evaluate(() => Math.round(scrollY)), y, 'la page revient au même endroit');
  await s.page.tap('[data-demo=snapchat]');
  await s.page.tap('#phone .d-main .rk'); await s.page.tap('[data-demo-quit]');
  await s.page.waitForFunction(() => !document.documentElement.classList.contains('full') && window.MiroirDemo.open === 0);
  assert.equal(await s.page.evaluate(() => document.querySelector('main').inert || !document.querySelector('.stage #frame')), false);
  assert.equal(s.page.url(), SITE);
  clean(s); await s.ctx.close();
  ok('démo en plein écran : bouton Retour (fiche puis démo), « Quitter », page rendue telle quelle');
}

/* 5 bis. Le geste du sélecteur dans la démo : à la souris dans le téléphone dessiné, au doigt en plein écran */
{
  const s = await open({ w: 1280, h: 860 });
  await s.page.click('.intro-t [data-demo]');
  const mid = q => s.page.locator('#phone ' + q).evaluate(e => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
  const st = () => s.page.evaluate(() => { const p = document.querySelector('#phone'), q = document.querySelector('#phone > .qm'), a = p.getBoundingClientRect(), b = q && q.getBoundingClientRect(); return { plat: p.dataset.plat, v: p.querySelector('.d-nav .on').dataset.v, pill: p.querySelector('.plat-pill').innerText.trim(), aim: q && q.querySelector('.aim') ? q.querySelector('.aim').dataset.q : null, open: !!q, in: !b || (b.left >= a.left && b.right <= a.right && b.top >= a.top && b.bottom <= a.bottom), sheets: window.MiroirDemo.open }; });
  const M = s.page.mouse, drag = async (q, id) => { const a = await mid(q); await M.move(...a); await M.down(); await s.page.waitForTimeout(430); const held = await st(), b = id ? await mid(`.qm [data-q="${id}"]`) : a; await M.move(...b, { steps: 6 }); const over = await st(); await M.up(); await s.page.waitForTimeout(80); return [held, over, await st()]; };
  await s.page.click('#phone .d-nav button:nth-child(2)');
  let [held, over, done] = await drag('.plat-pill', 'tiktok');
  assert.ok(held.open && held.in && !held.aim); assert.deepEqual([over.aim, over.pill], ['tiktok', 'TikTok']); assert.deepEqual([done.plat, done.v, done.open, done.sheets], ['tiktok', 'reseau', false, 0]);
  [held, over, done] = await drag('.d-nav button:first-child', 'youtube');
  assert.ok(held.in); assert.deepEqual([done.plat, done.v], ['youtube', 'accueil']);
  await s.page.click('#phone .d-nav button:nth-child(2)');
  [held, over, done] = await drag('.plat-pill', 'netflix'); // neuf cases, toutes dans le téléphone, et l'onglet de même sens
  assert.ok(held.in); assert.deepEqual([over.aim, over.pill], ['netflix', 'Netflix']); assert.deepEqual([done.plat, done.v, done.open, done.sheets], ['netflix', 'rangs', false, 0]);
  [held, over, done] = await drag('.d-nav button:first-child', 'youtube'); assert.deepEqual([done.plat, done.v], ['youtube', 'accueil']);
  [held, over, done] = await drag('.plat-pill', null); assert.deepEqual([held.open, done.open, done.sheets, done.plat], [true, false, 0, 'youtube']);
  await s.page.click('#phone .plat-pill'); assert.equal((await st()).sheets, 1); assert.match(await s.page.textContent('#phone .sheet.on'), /Plus rapide/); await s.page.keyboard.press('Escape');
  clean(s); await s.ctx.close();
  const t = await open({ w: 360, h: 700, hasTouch: true, isMobile: true }), cdp = await t.ctx.newCDPSession(t.page), T = (type, ...p) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: p.map(([x, y]) => ({ x, y })) });
  await t.page.tap('.intro-t [data-demo]'); await t.page.waitForTimeout(150);
  const at = q => t.page.locator('#phone ' + q).evaluate(e => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }), a = await at('.d-nav button:first-child');
  await T('touchStart', a); await t.page.waitForTimeout(430); const b = await at('.qm [data-q="messenger"]'); await T('touchMove', [a[0], a[1] - 20]); await t.page.waitForTimeout(30); await T('touchMove', b); await t.page.waitForTimeout(30); await T('touchEnd'); await t.page.waitForTimeout(80);
  assert.deepEqual(await t.page.evaluate(() => [document.querySelector('#phone').dataset.plat, document.querySelector('#phone .qm-veil'), window.MiroirDemo.open]), ['messenger', null, 0]);
  await t.page.goBack(); await t.page.waitForFunction(() => !document.documentElement.classList.contains('full'));
  clean(t); await t.ctx.close();
  ok('geste du sélecteur dans la démo : souris et doigt, liste tenue dans le téléphone, onglet de même sens, appui court inchangé');
}

/* 6. Installation, appareil, copie */
{
  const s = await open({ w: 1280, h: 800, permissions: ['clipboard-read', 'clipboard-write'] });
  const cdp = await s.ctx.newCDPSession(s.page), man = await cdp.send('Page.getAppManifest');
  assert.equal(man.url, BASE + 'manifest.webmanifest');
  assert.deepEqual(man.errors, []);
  assert.equal(new URL(JSON.parse(man.data).start_url, man.url).href, BASE);
  assert.deepEqual((await cdp.send('Page.getInstallabilityErrors')).installabilityErrors.map(e => e.errorId).filter(e => e !== 'in-incognito'), []);
  // Proposition d'installation simulée : acceptée, et l'appli est mise de côté pour le mode avion
  await s.page.evaluate(() => { const e = new Event('beforeinstallprompt', { cancelable: true }); e.prompt = () => { window.__asked = true; return Promise.resolve(); }; e.userChoice = Promise.resolve({ outcome: 'accepted' }); window.dispatchEvent(e); });
  await s.page.click('[data-install]');
  assert.equal(await s.page.evaluate(() => window.__asked), true);
  // waitForFunction n'attend pas une promesse : on interroge la page jusqu'à ce que les deux scripts soient actifs
  for (let k = 0; ; k++) {
    if (await s.page.evaluate(async () => { const r = await navigator.serviceWorker.getRegistrations(); return r.length === 2 && r.every(x => x.active && x.active.state === 'activated'); })) break;
    assert.ok(k < 100, 'appli jamais mise de côté');
    await s.page.waitForTimeout(100);
  }
  assert.equal(await s.page.evaluate(async () => (await (await caches.open((await caches.keys())[0])).keys()).length), readFileSync(join(ROOT, 'sw.js'), 'utf8').match(/const SHELL = \[([^\]]+)\]/)[1].split(',').length, 'fichiers de l\'appli gardés');
  await s.page.click('[data-copy]');
  assert.equal(await s.page.evaluate(() => navigator.clipboard.readText()), 'contact.miroir@proton.me');
  assert.equal(await s.page.textContent('#copy-msg'), 'Adresse copiée.');
  clean(s);
  await s.ctx.setOffline(true);
  await s.page.goto(BASE);
  await s.page.waitForSelector('#sas, #guide');
  assert.match(await s.page.textContent('#sas'), /mode avion/);
  await s.ctx.close();
  const UA = { ios: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1', android: 'Mozilla/5.0 (Linux; Android 15; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36 Instagram 390.0.0.0 Android' };
  for (const d in UA) {
    const p = await open({ userAgent: UA[d] });
    assert.deepEqual(await p.page.evaluate(() => [...document.querySelectorAll('[data-panel]')].filter(e => !e.hidden).map(e => e.dataset.panel)), [d]);
    assert.equal(await p.page.evaluate(() => document.querySelector('#inapp').hidden), d === 'ios');
    await p.page.click('[data-install]');
    assert.ok((await p.page.textContent('#install-msg')).length > 20);
    clean(p); await p.ctx.close();
  }
  ok('installation : manifeste de l\'appli, appli prête hors ligne, aide par appareil, navigateur intégré signalé ; copie de l\'adresse');
}

/* 7. Cohabitation avec le script hors ligne de l'appli */
{
  const isSite = p => p.waitForFunction(() => document.querySelector('h1') && /Vois ce que/.test(document.querySelector('h1').textContent), null, { timeout: 15000 });
  // Appli déjà ouverte, site jamais visité : le cas qui afficherait l'appli à la place du site
  const a = await open({ url: null });
  await a.page.goto(BASE);
  await a.page.waitForSelector('#sas');
  await a.page.evaluate(() => navigator.serviceWorker.ready);
  await a.page.reload();
  await a.page.waitForFunction(() => !!navigator.serviceWorker.controller);
  await a.page.goto(SITE);
  await isSite(a.page);
  for (const u of [SITE + 'index.html', SITE + '#installer', SITE]) { await a.page.goto(u); await isSite(a.page); }
  // L'appli n'a pas bougé : même script, même cache, toujours hors ligne
  await a.page.goto(BASE);
  await a.page.waitForSelector('#sas');
  const v = readFileSync(join(ROOT, 'sw.js'), 'utf8').match(/VERSION = '([^']+)'/)[1];
  assert.deepEqual(await a.page.evaluate(async () => [navigator.serviceWorker.controller.scriptURL, await caches.keys(), (await navigator.serviceWorker.getRegistrations()).map(r => new URL(r.scope).pathname).sort()]), [BASE + 'sw.js', [v], ['/miroir/', '/miroir/site/']]);
  await a.ctx.setOffline(true);
  await a.page.reload();
  await a.page.waitForSelector('#sas');
  await a.ctx.close();
  // Site d'abord, appli ensuite, retour au site
  const b = await open();
  await b.page.evaluate(() => navigator.serviceWorker.ready);
  await b.page.click('.intro [data-open]');
  await b.page.waitForSelector('#sas');
  await b.page.evaluate(() => navigator.serviceWorker.ready);
  await b.page.reload(); await b.page.waitForFunction(() => !!navigator.serviceWorker.controller);
  await b.page.goto(SITE); await isSite(b.page);
  await b.ctx.close();
  ok('cohabitation : site affiché même si l\'appli était déjà installée, appli intacte et toujours hors ligne');
}

/* 8. Les deux langues */
{
  assert.equal(chiffres.fr, chiffres.en, 'les nombres de la démo changent avec la langue');
  // Dictionnaire : chaque phrase de la page et du code a son anglais, avec les mêmes valeurs et les mêmes balises ; rien en trop
  const read = f => readFileSync(join(ROOT, 'site', f), 'utf8'), box = vm.createContext({}); vm.runInContext('var self = this;' + read('en.js') + read('kit-en.js'), box);
  const EN = box.MIROIR_EN, all = new Map(Object.values(EN).flatMap(o => Object.entries(o))), html = read('index.html'), demo = read('demo.js');
  const asked = new Set([...blocs(html), ...keysOf(read('site.js')).keys(), ...keysOf(demo).keys(), ...keysOf(read('kit.js')).keys(), ...keysOf(read('geste.js')).keys()]);
  assert.deepEqual([...asked].filter(k => !all.has(k)), [], 'sans traduction');
  assert.deepEqual(Object.entries(EN).filter(([f]) => f !== 'profil').flatMap(([, o]) => Object.keys(o)).filter(k => !asked.has(k)), [], 'traduction sans phrase');
  assert.deepEqual(Object.keys(EN.profil).filter(k => !demo.includes(k.replace(/'/g, "\\'")) && !demo.includes(k)), [], 'profil : traduction sans texte');
  const vars = t => [...new Set([...t.matchAll(/\{(\d+)/g)].map(m => m[1]))].sort().join(), tags = t => (t.match(/<\/?\w+[^>]*>/g) || []).sort().join();
  for (const [k, v] of all) { assert.equal(vars(v), vars(k), k); assert.equal(tags(v), tags(k), k); assert.ok(!FR.test(v.replace(/<[^>]*>/g, '')), v); }
  // Première visite : la langue du navigateur ; rien n'est écrit tant que rien n'est choisi
  const texts = p => p.evaluate(() => ({ lang: document.documentElement.lang, title: document.title, desc: document.querySelector('meta[name=description]').content, h1: document.querySelector('h1').textContent, on: document.querySelector('[data-lang][aria-pressed="true"]').dataset.lang, demo: document.querySelector('#phone .d-nav').innerText.replace(/\s+/g, ' ').trim(), mail: document.querySelector('a[href^="mailto:"]').href.split('=')[1], man: document.querySelector('link[rel=manifest]').getAttribute('href'), keep: localStorage.getItem('miroir-langue') }));
  const S = { fr: ['fr', 'Vois ce que', '../manifest.webmanifest', 'Retour%20sur%20Miroir'], en: ['en', 'See what', '../manifest-en.webmanifest', 'Feedback%20on%20Miroir'] };
  for (const [locale, want] of [['fr-FR', 'fr'], ['fr-CA', 'fr'], ['en-GB', 'en'], ['de-DE', 'en']]) {
    const s = await open({ locale }), t = await texts(s.page), [l, h1, man, mail] = S[want];
    assert.deepEqual([t.lang, t.on, t.keep, t.man, t.mail], [l, want, null, man, mail], locale); assert.ok(t.h1.startsWith(h1) && t.title.length <= 65 && t.desc.length <= 170, locale);
    clean(s); await s.ctx.close();
  }
  // Tout le texte de la page en anglais, sans un mot de français ; retour au français, au caractère près
  const s = await open({ w: 1280, h: 900 }), page = () => s.page.evaluate(() => [...document.querySelectorAll('header, main, footer')].map(e => { const c = e.cloneNode(true); c.querySelectorAll('.mi, noscript').forEach(x => x.remove()); return c.innerHTML; }).join('').replace(/aria-pressed="\w+"/g, '')), fr0 = await page();
  await s.page.click('.intro-t [data-demo]'); await s.page.evaluate(() => window.MiroirDemo.setPlat('netflix', 'activite'));
  await s.page.click('[data-lang="en"]');
  const t = await texts(s.page); assert.deepEqual([t.lang, t.on, t.keep, t.demo], ['en', 'en', 'en', 'Home Rankings Activity Trivia']); assert.ok(t.h1.startsWith('See what'));
  assert.deepEqual(await s.page.evaluate(() => [...window.miroirLangue.missing]), [], 'phrases restées sans traduction dans le navigateur');
  assert.deepEqual(await s.page.evaluate(() => window.MiroirDemo.at), ['netflix', 'activite'], 'la démo reste au même écran');
  assert.deepEqual((await s.page.evaluate(() => [...document.querySelectorAll('header, main, footer')].flatMap(e => e.innerText.split('\n').concat([...e.querySelectorAll('[aria-label]')].map(x => x.getAttribute('aria-label')))).filter(Boolean))).filter(x => FR.test(x) && !/^(?:Français|Langue \/ Language)$/.test(x)), [], 'français dans la page en anglais');
  // Un seul choix pour le site et l'appli, retenu d'une visite à l'autre
  await s.page.goto(BASE); await s.page.waitForSelector('#sas'); assert.equal(await s.page.evaluate(() => document.documentElement.lang), 'en');
  await s.page.goto(SITE); await s.page.waitForFunction(() => window.MiroirDemo); assert.equal((await texts(s.page)).lang, 'en');
  await s.page.click('[data-lang="fr"]'); assert.equal(await page(), fr0); assert.equal((await texts(s.page)).demo, 'Accueil Relations Activité Anecdotes');
  // La démo refaite répond toujours, une seule fois par appui
  await s.page.click('.intro-t [data-demo]'); await s.page.click('#phone .d-disc'); assert.equal(await s.page.evaluate(() => document.querySelector('#phone').classList.contains('discreet')), true);
  await s.page.click('.intro [data-open]'); clean(s); await s.ctx.close();
  // Script de la page absent : en anglais non plus, la page ne reste jamais cachée
  const c = await browser.newContext({ locale: 'en-US' }); await c.route('**/site.js', r => r.abort()); await c.route(u => !u.href.startsWith(BASE), r => r.abort()); const p = await c.newPage(); await p.goto(SITE); assert.equal(await p.evaluate(() => getComputedStyle(document.body).visibility), 'hidden'); await p.waitForFunction(() => getComputedStyle(document.body).visibility === 'visible', null, { timeout: 4000 }); await c.close();
  ok(`langues : ${all.size} phrases, page et démo entières dans les deux ; langue du navigateur, choix immédiat, retenu et commun avec l'appli ; aucun texte d'une langue dans l'autre`);
}

await browser.close();
server.close();
console.log(`\n${n} groupes de tests passés.`);
