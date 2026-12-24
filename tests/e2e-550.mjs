// Test de bout en bout de la 5.5.0 dans Chromium : Netflix. Lancement : node tests/e2e-550.mjs [dossier des captures]
//  1. Le choix des profils : rien de coché d'avance, rien d'écrit avant la réponse, annulation, profil ajouté plus tard, liste rapide puis
//     archive complète, Réglages profil par profil, sauvegarde et aperçu avant restauration
//  2. Accueil et classements comparés aux statistiques de la base, profil par profil et tous ensemble ; contrastes et débordements de tous les
//     écrans dans les trois habillages
//  3. Activité, fiches et recherche
//  4. Anecdotes et leurs sources ; mode discret sur tous les écrans
//  5. Ce que toute l'appli partage : images, bilan annuel, secrets liés au nom affiché et au grand nombre, recalcul, guide, effacement
//  6. Archives abîmées ou incomplètes : chacune importée pour de vrai, tous les écrans parcourus
//     (la chasse aux 42 secrets sur Netflix : partie 6 de e2e-541 ; le geste et les onglets de même sens : e2e-540)
//     (MIROIR_PARTIES=12 : seulement ces parties)
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { bench } from './page.mjs';
import { U as T, archive, quick, quickOf, household, onlyProfile, until, table, SECRETS } from './fixtures-nf.mjs';
import { exportA } from './fixtures.mjs';

const B = await bench('550'), { check, open, save, importFiles, settings, go, noToast, toastIs, toastOf, closeSheets, idle, raw, shot, lowText } = B;
const part = k => !process.env.MIROIR_PARTIES || process.env.MIROIR_PARTIES.includes(k);
const wait = (page, ms) => page.waitForTimeout(ms), sp = t => t.replace(/[\u00a0\u202f]/g, ' ');
const NF = ['nfw', 'nfs', 'nfr', 'nfl', 'nfacc'], base = async page => JSON.parse(await raw(page)), rows = d => NF.map(s => d[s].length);
// Contenu de la base hors Netflix, et contenu d'un profil (rangé dans a, ou u pour la fiche du profil)
const other = d => JSON.stringify(Object.fromEntries(Object.entries(d).filter(([s]) => !NF.includes(s) && s !== 'kv'))), of = (d, u) => JSON.stringify(NF.map(s => d[s].filter(r => (r.a || r.u) === u)));
const H = household({ from: T(2019, 1, 1), scale: 0.5 });
// Statistiques gardées dans la base pour une vue (« * » : tous les profils)
const aggs = d => Object.fromEntries(d.kv.filter(r => /^nfagg\|/.test(r.k)).map(r => [r.k.slice(6), r.v])), int = t => +t.replace(/\D/g, '');
const S6 = '.sheet.on ', VIDE = /\b(?:NaN|undefined|null|Infinity)\b|\[object/;

/* ================= 1. Le choix des profils ================= */
if (part('1')) {
  const { ctx, page } = await open({ w: 360, h: 740 }), zip = save(archive(H)), S = '.sheet.on ';
  await importFiles(page, [save(exportA())]); const d0 = await base(page);
  const ask = async files => { await settings(page); await page.setInputFiles('#file', files); await page.waitForSelector(S + '.picks'); await wait(page, 400); };
  const state = () => page.evaluate(() => ({ on: [...document.querySelectorAll('.sheet.on [data-prof]')].map(i => i.checked), all: document.querySelector('.sheet.on [data-all]').checked, mid: document.querySelector('.sheet.on [data-all]').indeterminate, go: [document.querySelector('.sheet.on [data-go]').textContent, document.querySelector('.sheet.on [data-go]').disabled] }));
  const tick = i => page.click(S + `[data-prof] >> nth=${i}`);

  // Instagram dans la même sélection : son choix de compte est déjà fait, une seule question reste
  await ask([zip]); const txt = sp(await page.innerText(S + '.body')), s0 = await state(), d1 = await base(page); await shot(page, 'profils'); const low = await lowText(page, 'profils', '.sheet.on');
  check('plusieurs profils : la fiche s\'ouvre avant toute écriture, avec les volumes et la période de chacun ; rien n\'est coché d\'avance', () => {
    assert.match(txt, /Cette archive Netflix réunit 3 profils/); for (const k of ['Camille', 'Sacha', 'Les enfants']) assert.match(txt, new RegExp(k + '\\n[\\d ]+ visionnages · 2019 à 2026')); assert.match(txt, /\d+ recherches · \d+ notes · \d+ titres dans Ma liste/);
    assert.deepEqual(s0, { on: [false, false, false], all: false, mid: false, go: ['Importer', true] }); assert.deepEqual(rows(d1), [0, 0, 0, 0, 0]); assert.equal(JSON.stringify(d1), JSON.stringify(d0)); assert.deepEqual(low, []);
  });
  await page.click(S + '[data-all]'); const s1 = await state(); await tick(1); const s2 = await state(); await tick(0); await tick(2); const s3 = await state();
  check('cocher : tous d\'un coup, puis un de moins, puis aucun ; le bouton dit ce qu\'il va faire', () => { assert.deepEqual(s1, { on: [true, true, true], all: true, mid: false, go: ['Importer 3 profils', false] }); assert.deepEqual([s2.on, s2.all, s2.mid, s2.go[0]], [[true, false, true], false, true, 'Importer 2 profils']); assert.deepEqual([s3.on, s3.go], [[false, false, false], ['Importer', true]]); });
  await tick(0); const out = []; for (const how of ['[data-cancel]', '[data-close]', 'retour']) {
    if (how !== '[data-cancel]') { await ask([zip]); await tick(0); }
    if (how === 'retour') await page.goBack(); else await page.click(S + how);
    await toastIs(page, /Import annulé/); await idle(page); out.push([how, sp(await page.innerText('#import-card')).includes('Import annulé : rien n\'a été modifié.'), JSON.stringify(await base(page)) === JSON.stringify(d0)]);
  }
  check('annuler, fermer la fiche ou revenir en arrière, même avec une case cochée : rien n\'est écrit, et c\'est dit', () => assert.deepEqual(out, [['[data-cancel]', true, true], ['[data-close]', true, true], ['retour', true, true]]));

  const one = sp(await importFiles(page, [zip], { profils: ['Camille'] })), d2 = await base(page), cam = d2.nfacc[0].u; await go(page, 'accueil'); await B.plat(page, 'netflix');
  const bar = await page.isVisible('#switch'), home1 = sp(await page.innerText('#main'));
  check('un seul profil gardé : rien des deux autres dans la base, pas même leur nom ; pas de sélecteur ; Instagram inchangé', () => {
    assert.match(one, /2 profils laissés de côté : rien d'eux n'a été enregistré/); assert.ok(!/Sacha|Les enfants/.test(one), one); assert.equal(d2.nfacc.length, 1); assert.ok(d2.nfw.length > 300); const t = JSON.stringify(d2); for (const k of ['Sacha', 'Les enfants', ...Object.values(SECRETS)]) assert.ok(!t.includes(k), k);
    assert.equal(other(d2), other(d0)); assert.equal(bar, false); assert.match(home1, /Camille/); assert.match(home1, /heures? de visionnage/);
  });

  await ask([zip]); const s4 = await state(), badge = sp(await page.innerText(S + '.picks')); await tick(1); await page.click(S + '[data-go]'); await toastIs(page, /Import terminé/); await idle(page); const two = sp(await page.innerText('#import-card')), d3 = await base(page), sac = d3.nfacc.find(r => r.u !== cam).u;
  await go(page, 'accueil'); const sw = await page.$$eval('#switch button', L => L.map(b => [b.textContent, !!b.querySelector('.pii')])); await shot(page, 'deux-profils');
  check('même archive, un profil de plus : le premier est déjà coché et ses lignes sont reconnues, le sélecteur apparaît', () => {
    assert.deepEqual(s4.on, [true, false, false]); assert.match(badge, /Camille[\s\S]*Déjà importé\nSacha/); assert.match(two, /Lignes de visionnage : [\d ]+ ajoutées, [\d ]+ déjà connues/); assert.match(two, /Camille \([\d ]+ visionnages, déjà suivi\)/); assert.equal(JSON.stringify(d3.nfw.filter(r => r.a === cam)), JSON.stringify(d2.nfw)); assert.ok(d3.nfw.length > d2.nfw.length);
    assert.deepEqual(sw, [['Tous', false], ['Camille', true], ['Sacha', true]]);
  });
  const again = sp(await importFiles(page, [zip], { profils: ['Camille', 'Sacha'] })), d4 = await base(page);
  check('même archive une troisième fois : aucune ligne de plus', () => { assert.match(again, /Lignes de visionnage : 0 ajoutée, [\d ]+ déjà connues/); for (const s of ['nfw', 'nfs', 'nfr', 'nfl']) assert.equal(JSON.stringify(d4[s]), JSON.stringify(d3[s]), s); });

  // Mode discret : les noms floutés dans la fiche, le sélecteur et les Réglages
  await closeSheets(page); await page.click('#btn-discreet'); await ask([zip]); const blur = await page.$$eval(S + '.picks .t .pii', L => L.map(e => getComputedStyle(e).filter)), blurSw = await page.$$eval('#switch .pii', L => L.map(e => getComputedStyle(e).filter)); await page.click(S + '[data-cancel]'); await toastIs(page, /Import annulé/); await idle(page); await closeSheets(page); await page.click('#btn-discreet');
  check('mode discret : noms de profils floutés dans la fiche de choix', () => { assert.equal(blur.length, 3); assert.ok([...blur, ...blurSw].every(f => /blur/.test(f)), JSON.stringify([blur, blurSw])); });

  // Réglages : un bloc par profil ; en effacer un ne touche pas à l'autre
  await settings(page); await page.evaluate(() => { const d = document.querySelector('#nf-card'); d.open = true; d.scrollIntoView(); }); const card = sp(await page.innerText('#nf-card')), lowS = await lowText(page, 'reglages', '#nf-card'); await shot(page, 'reglages');
  await page.click(`#nf-card [data-nfdrop="${sac}"]`); await page.waitForSelector('.modal'); const q = sp(await page.innerText('.modal')); await page.click('.modal .btn:last-child'); await wait(page, 200); const d5 = await base(page);
  await page.click(`#nf-card [data-nfdrop="${sac}"]`); await page.waitForSelector('.modal'); await page.click('.modal .danger'); await toastIs(page, /Profil effacé/); await idle(page); const d6 = await base(page);
  check('Réglages : un bloc par profil ; effacer l\'un, après confirmation, laisse l\'autre identique', () => {
    assert.match(card, /2 profils · [\d ]+ visionnages/); assert.match(card, /Camille\n[\s\S]*Effacer ce profil[\s\S]*Sacha\n[\s\S]*Effacer ce profil[\s\S]*réimporte l'archive et coche-le/); assert.deepEqual(lowS, []); assert.match(q, /Les autres profils ne bougent pas/);
    assert.equal(JSON.stringify(d5.nfw), JSON.stringify(d4.nfw)); assert.equal(of(d6, cam), of(d4, cam)); assert.equal(of(d6, sac), '[[],[],[],[],[]]'); assert.equal(other(d6), other(d0));
  });

  // Sauvegarde, puis aperçu avant restauration, sur un appareil neuf
  await importFiles(page, [zip], { profils: ['Camille', 'Sacha'] }); const d7 = await base(page); await settings(page);
  await page.click('[data-act="backup"]'); await page.waitForSelector('.modal'); const [dl] = await Promise.all([page.waitForEvent('download'), page.click('.modal .pri')]), bk = save({ name: 'miroir.miroir', buf: readFileSync(await dl.path()) });
  await ctx.close();
  const o = await open({ w: 360, h: 740 }); await settings(o.page); await o.page.setInputFiles('#restore-file', bk); await o.page.waitForSelector('.modal'); await wait(o.page, 300); const pre = sp(await o.page.innerText('.modal')); await shot(o.page, 'restauration');
  await o.page.click('.modal [data-i="0"]'); await toastIs(o.page, /Restauration terminée/); await idle(o.page); const d8 = await base(o.page);
  check('sauvegarde relue sur un appareil neuf : l\'aperçu compte les profils Netflix, et tout revient à l\'identique', () => { assert.match(pre, /Netflix/); assert.match(pre, /2 profils/); for (const s of NF) assert.equal(JSON.stringify(d8[s]), JSON.stringify(d7[s]), s); assert.equal(JSON.stringify(d8.kv.filter(r => /^nf/.test(r.k))), JSON.stringify(d7.kv.filter(r => /^nf/.test(r.k)))); });
  await o.ctx.close();

  // La liste rapide d'abord, l'archive complète ensuite
  const p = (await open({ w: 360, h: 740 })), C = onlyProfile(until(H, T(2026, 9, 1)), 'Camille'), listed = quickOf(C, 'Camille', 'fr'), ql = sp(await importFiles(p.page, [save(listed)]));
  await go(p.page, 'accueil'); const hq = sp(await p.page.innerText('#main')); await shot(p.page, 'liste-rapide'); const up = sp(await importFiles(p.page, [zip], { profils: ['Camille'] })), dq = await base(p.page); await go(p.page, 'accueil'); const hf = sp(await p.page.innerText('#main'));
  check('liste rapide seule : des titres comptés, le manque d\'heures et de durées est dit ; puis l\'archive complète la remplace sans doublon', () => {
    assert.match(ql, /Liste rapide \([\d ]+ titres, sans heure ni durée\)/); assert.match(hq, /sans heure, sans durée et sans profil/); assert.match(hq, /visionnages/); assert.ok(!/heures? de visionnage/.test(hq), hq); assert.match(up, /lignes de la liste rapide remplacées par celles de l'archive complète, avec l'heure et la durée/); assert.match(hf, /heures? de visionnage/); assert.equal(dq.nfacc.length, 1);
  });
  await p.ctx.close();
}

/* ================= 2 à 4. Les écrans ================= */
// Instagram et les trois profils Netflix importés ; G : statistiques de la base (« * » : tous), prof : nom → identifiant
async function stage() {
  const { ctx, page } = await open({ w: 360, h: 740 }); await importFiles(page, [save(exportA()), save(archive(H))]); await B.plat(page, 'netflix');
  const d = await base(page), tab = async t => { await go(page, 'relations'); await page.click(`[data-nftab2="${t}"]`); await wait(page, 120); };
  return { ctx, page, G: aggs(d), prof: Object.fromEntries(d.nfacc.map(a => [a.name, a.u])), tab, text: async (sel = '#main') => sp(await page.innerText(sel)), count: sel => page.$$eval(sel, L => L.length) };
}
// Déplie une liste jusqu'au bout (« Voir les 25 autres »)
const unroll = (page, sel = 'body') => page.evaluate(async sel => { for (let i = 0; i < 60; i++) { const b = document.querySelector(sel + ' [data-mv="next"]'); if (!b) return; b.click(); await new Promise(r => setTimeout(r)); } }, sel);
const S = '.sheet.on ';
if (part('2')) {
  const { ctx, page, G, prof, tab, text, count } = await stage(), A = G['*'], hero = async () => int(await text('#main .hero .big')), hours = g => Math.round(g.sec / 3600), pick = async name => { await page.click(`#switch button:has-text("${name}")`); await wait(page, 200); };

  const big = {}; for (const [name, u] of [['Tous', '*'], ...Object.entries(prof)]) { await go(page, 'accueil'); await pick(name); await noToast(page); await wait(page, 900); big[name] = [await hero(), hours(G[u]), (await text('#main .hero')).includes(name === 'Tous' ? '3 profils' : name), !!(await page.$('#nf-profils'))]; }
  await page.reload(); await page.waitForSelector('#switch .on'); const kept = await page.textContent('#switch .on'); await pick('Tous'); await page.click(`[data-nfprof="${prof.Sacha}"]`); await wait(page, 300); const viaBar = await page.textContent('#switch .on'); await pick('Tous');
  check('sélecteur : les heures affichées sont celles de la base, pour chacun et pour tous ; le choix survit à la fermeture', () => {
    for (const [k, [a, b, who, bars]] of Object.entries(big)) assert.deepEqual([k, a, who, bars], [k, b, true, k === 'Tous']); const us = Object.values(prof); assert.equal(us.length, 3); assert.equal(us.reduce((t, u) => t + G[u].n, 0), G['*'].n); assert.equal(us.reduce((t, u) => t + G[u].sec, 0), G['*'].sec); assert.deepEqual([kept, viaBar], [Object.keys(prof).pop(), 'Sacha']);
  });

  // Chaque onglet, chaque sous-onglet : lisible, sans débordement ni valeur vide, dans les trois habillages
  const low = [], over = [], odd = [], line = {};
  const look = async where => { await wait(page, 120); low.push(...await lowText(page, where)); over.push(...await B.wide(page, where)); const t = await text('#main'); if (VIDE.test(t)) odd.push([where, t.match(VIDE)[0]]); };
  const everywhere = async skin => { await go(page, 'accueil'); await look(skin + ' accueil'); for (const t of ['series', 'films', 'notes', 'appareils']) { await tab(t); await look(skin + ' ' + t); } await go(page, 'activite'); await page.waitForSelector('#nf-annees'); await look(skin + ' activité'); await go(page, 'anecdotes'); await look(skin + ' anecdotes'); };
  await everywhere('sombre'); await page.evaluate(() => document.documentElement.classList.add('retro')); await everywhere('terminal'); await page.evaluate(() => document.documentElement.classList.remove('retro')); await B.setTheme(page, 'light'); await everywhere('clair'); await B.setTheme(page, 'dark');
  for (const w of [320, 360]) { await page.setViewportSize({ width: w, height: 740 }); await tab('series'); line[w] = await page.$eval('#main [role="tablist"]', e => e.scrollWidth <= e.clientWidth); over.push(...await B.wide(page, w + ' px')); } await page.setViewportSize({ width: 360, height: 740 });
  check('quatre onglets, quatre classements : contrastes ≥ 4,5 en sombre, en clair et en terminal ; rien ne dépasse, aucune valeur vide ; les quatre classements sur une ligne à 360 px', () => { assert.deepEqual(low, []); assert.deepEqual(over, []); assert.deepEqual(odd, []); assert.equal(line[360], true); });

  // Mise en page : téléphone étroit, téléphone large, ordinateur
  const typo = [], cut = [], share = {}; for (const w of [360, 412, 1280]) {
    await page.setViewportSize({ width: w, height: 740 }); await go(page, 'accueil'); await wait(page, 150); typo.push(...await B.loose(page, w + ' accueil')); share[w] = await page.$eval('#main .row2:has([data-act="resume-img"])', e => Math.round(e.getBoundingClientRect().right - e.lastElementChild.getBoundingClientRect().right));
    for (const t of ['series', 'films', 'notes', 'appareils']) { await tab(t); typo.push(...await B.loose(page, w + ' ' + t)); cut.push(...await page.$$eval('#nfranks .rk .t', L => L.filter(e => e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 2).map(e => e.textContent))); }
    await go(page, 'activite'); await page.waitForSelector('#nf-annees'); await wait(page, 300); typo.push(...await B.loose(page, w + ' activité')); await go(page, 'anecdotes'); typo.push(...await B.loose(page, w + ' anecdotes'));
  } await page.setViewportSize({ width: 360, height: 740 });
  check('mise en page à 360, 412 et 1 280 px : aucun titre coupé dans les classements, aucune ligne qui commence par une ponctuation, les deux tuiles de partage remplissent leur rangée', () => { assert.deepEqual(typo, []); assert.deepEqual(cut, []); assert.deepEqual(share, { 360: 0, 412: 0, 1280: 0 }); });

  // Classements : l'ordre, le filtre, la suite de la liste
  const top = () => page.$$eval('#nfranks .rk', L => L.slice(0, 3).map(b => b.dataset.nfent)), want = (L, f, p) => L.map((e, i) => [e, i]).sort((x, y) => f(y[0]) - f(x[0]) || x[1] - y[1]).slice(0, 3).map(([e]) => p + e[0]), order = {};
  await tab('series'); for (const s of ['temps', 'eps', 'ans']) { await page.click(`[data-nfsort="${s}"]`); order[s] = await top(); } await tab('films'); order.films = await top(); await page.click('[data-nfsort="revus"]'); order.revus = await text('#nfranks'); await page.click('[data-nfsort="laisses"]'); order.laisses = await count('#nfranks .rk');
  await page.click('[data-nfsort="temps"]'); const n25 = await count('#nfranks .rk'); await page.click('#nfranks [data-mv="next"]'); await wait(page, 150); const nAll = await count('#nfranks .rk'); await page.fill('#nfrq', 'mission impossible'); const hit = (await page.$$eval('#nfranks .rk .t', L => L.map(e => e.textContent))).map(sp), rank = await page.$eval('#nfranks .rkn', e => +e.textContent); await page.fill('#nfrq', 'zzzz'); const none = await text('#nfranks'); await shot(page, 'films');
  check('classements : ordres au temps, aux épisodes, aux années, films revus ou lâchés ; filtre sans accents, le rang d\'origine reste', () => {
    assert.deepEqual(order.temps, want(A.series, e => e[3], 's|')); assert.deepEqual(order.eps, want(A.series, e => e[4], 's|')); assert.deepEqual(order.ans, want(A.series, e => e[8], 's|')); assert.deepEqual(order.films, want(A.films, e => e[3], 'f|')); assert.match(order.revus, /\d fois/); assert.equal(order.laisses, Math.min(25, A.films.filter(f => f[7] > 0 && f[7] < 1200).length));
    assert.deepEqual([n25, nAll], [25, 50]); assert.ok(hit.length > 1 && hit.every(t => /Mission : Impossible/.test(t)), hit.join()); assert.equal(rank, 1 + A.films.findIndex(f => /^Mission : Impossible/.test(f[1]))); assert.match(none, /Aucun titre avec ce mot/);
  });
  await tab('notes'); const notes = await text(), nn = {}; for (const k of ['love', 'up', 'down', 'star']) { await page.click(`[data-nfnote="${k}"]`); await unroll(page, '#main'); nn[k] = await count('#main .plist.lbox .frow'); } await tab('appareils'); const dev = await text(); await shot(page, 'appareils');
  check('notes et appareils : pouces et étoiles séparés, chacun son compte ; familles d\'appareils, modèles et pays en clair', () => {
    const { thumb: t, star: z } = A.rate; assert.deepEqual(nn, { love: t.love, up: t.up, down: t.down, star: z.n }); assert.match(notes, /Les pouces[\s\S]*Seule la dernière note de chaque titre compte[\s\S]*Du temps des étoiles[\s\S]*Avant les pouces, Netflix demandait une note sur 5/); assert.match(dev, /Télé ou boîtier|Télé/); assert.match(dev, /Espagne/); assert.ok(!/\bES\b|\bFR\b/.test(dev), dev.slice(0, 300));
  });

  await ctx.close();
}
if (part('3')) {
  const { ctx, page, G, tab, text, count } = await stage(), A = G['*'];
  // Activité : raccourcis, marathons, Ma liste, recherches
  await go(page, 'activite'); await page.waitForSelector('#nf-annees'); const act = await text(), jumps = []; for (const k of await page.$$eval('#main .chips.jump [data-nfjump]', L => L.map(b => b.dataset.nfjump))) { await page.click(`[data-nfjump="${k}"]`); await wait(page, 60); jumps.push([k, await page.evaluate(k => { const e = document.querySelector('#nf-' + k).getBoundingClientRect(), b = document.querySelector('#main .chips.jump').getBoundingClientRect(), m = document.querySelector('#main'); return e.top >= b.bottom - 1 && (e.top < b.bottom + 40 || m.scrollTop + m.clientHeight >= m.scrollHeight - 2); }, k)]); }
  const wl = {}; for (const i of [0, 1, 2]) if (await page.$(`[data-nfwait="${i}"]`)) { await page.click(`[data-nfwait="${i}"]`); await unroll(page, '#nf-liste'); wl[i] = await count('#nf-liste .plist .frow'); } await shot(page, 'activite', { fullPage: false });
  check('activité : années, horloge, marathons, relectures, histoires à choix, Ma liste et recherches, chacune à un clic ; les totaux sont ceux de la base', () => {
    assert.deepEqual(jumps.map(j => j[0]), ['annees', 'horloge', 'marathons', 'revus', 'choix', 'liste', 'recherches']); assert.deepEqual(jumps.filter(j => !j[1]), []); assert.match(act, new RegExp(`\\n${A.run.n}\\nmarathons`)); assert.match(act, new RegExp(`\\n${A.run.top[0][2]}\\népisodes d'affilée, ton record`)); assert.match(act, /Nuit la plus longue : celle du/); assert.match(act, /Black Mirror : Bandersnatch|Bandersnatch/);
    assert.deepEqual(wl, Object.fromEntries([[0, A.list.never], [1, A.list.brief], [2, A.list.seen]].filter(x => x[1]))); assert.match(act, new RegExp(`${Math.round((100 * A.search.played) / A.search.n)} %\\nfinissent par une lecture`));
  });

  // Fiches : une série, un de ses jours, retour ; un film ; une année
  const show = A.series.find(e => e[9] > 3 && e[5] > 1), film = A.films.find(e => e[6] > 1);
  await tab('series'); await page.fill('#nfrq', show[1]); await page.click(`[data-nfent="s|${show[0]}"]`); await wait(page, 600); const se = await text(S + '.body'), lowF = await lowText(page, 'série', '.sheet.on'); await shot(page, 'fiche-serie'); const folds = await page.$$eval(S + '.body details.fold summary', L => L.map(e => e.textContent));
  await page.click(S + '[data-nfday] >> nth=0'); await wait(page, 700); const two = await count('.sheet.on'), dayT = sp(await page.innerText('.sheet.on.day-sheet .body')); lowF.push(...await lowText(page, 'journée', '.sheet.on.day-sheet')); await page.goBack(); await wait(page, 500); const one = await count('.sheet.on'); await closeSheets(page);
  await tab('films'); await page.fill('#nfrq', film[1]); await page.click(`[data-nfent="f|${film[0]}"]`); await wait(page, 600); const fi = await text(S + '.body'); lowF.push(...await lowText(page, 'film', '.sheet.on')); await closeSheets(page);
  await go(page, 'activite'); await page.click('#nf-annees [data-nfyear="2025"]'); await wait(page, 800); const ye = await text(S + '.body'); lowF.push(...await lowText(page, 'année', '.sheet.on')); await shot(page, 'annee'); await closeSheets(page);
  check('fiches : épisodes rangés par saison, marathons, journée ouverte par-dessus puis refermée par « retour » ; film et ses séances ; année et ses titres', () => {
    assert.match(se, new RegExp(`${show[4]}\\népisodes différents`)); assert.match(se, /Commencée le/); assert.match(se, new RegExp(`${show[9]} épisodes d'affilée`)); assert.ok(folds.length >= show[5], folds.join()); assert.deepEqual([two, one], [2, 1]); assert.match(dayT, /visionnages?, .* ce jour-là/);
    assert.match(fi, new RegExp(`Vu ${film[6]} fois, d'après tes signets`)); assert.match(fi, new RegExp(`${film[2]}\\nséances`)); const y = A.years[2025]; assert.match(ye, new RegExp(`${A.series.length ? '\\d+\\nséries' : ''}`)); assert.ok(ye.includes(Math.round(y[1] / 3600).toLocaleString('fr-FR').replace(/[\u202f\u00a0]/g, ' ') + ' h') || /\d+ h/.test(ye)); assert.deepEqual(lowF, []); for (const t of [se, dayT, fi, ye]) assert.ok(!VIDE.test(t), t.match(VIDE));
  });

  // Recherche : séries, films, épisodes, recherches tapées, titres de Ma liste
  await page.click('#btn-search'); await page.waitForSelector('#nfsq'); const find = async (q, kind = 'all') => { await page.click(`[data-nfskind="${kind}"]`); await page.fill('#nfsq', q); await wait(page, 500); return text('#nfsres'); };
  const idleT = await text('#nfsres'), r1 = await find('dark'), r2 = await find('episode iv'), r3 = await find('cobra kai', '4'), r4 = await find('vieux amis', '2'), q5 = A.search.top[0][0], r5 = await find(q5, '3'), r6 = await find('zzzzz'); await find(film[1], '1'); await shot(page, 'recherche'); const lowR = await lowText(page, 'recherche', '.sheet.on'); await page.click('#nfsres [data-nfent]'); await wait(page, 600); const over2 = await count('.sheet.on'); await closeSheets(page);
  check('recherche : séries, films, épisodes, saisies et Ma liste, sans accents ; un résultat ouvre sa fiche', () => {
    assert.match(idleT, /\d+ séries, \d+ films, [\d ]+ épisodes, \d+ recherches, \d+ titres dans Ma liste/); assert.match(r1, /Séries 1\n[\s\S]*Dark/); assert.match(r2, /Star Wars : Épisode IV/); assert.match(r3, /Cobra Kai\njamais lancé/); assert.match(r4, /Vieux amis, nouveaux ennemis\n/); assert.ok(r5.includes(q5)); assert.match(r6, /Aucun résultat/); assert.equal(over2, 2); assert.deepEqual(lowR, []);
  });
  await ctx.close();
}
if (part('4')) {
  const { ctx, page, G, prof, tab, text } = await stage(), A = G['*'], find = async q => { await page.fill('#nfsq', q); await wait(page, 500); };
  // Anecdotes, une à une, chacune avec sa source
  await go(page, 'anecdotes'); const facts = [], N = int((await text('.anec-nav .num')).split('sur')[1]), dead = [];
  for (let i = 0; i < N; i++) { const [id, t] = await page.evaluate(() => [document.querySelector('.bubble').dataset.fact, document.querySelector('.fact').textContent]); facts.push([id, sp(t)]); await page.click('[data-nffsrc]'); await wait(page, 550); const at = await page.evaluate(() => [document.querySelectorAll('.sheet.on').length, document.querySelector('#nav .on').dataset.v]); if (!at[0] && at[1] === 'anecdotes') dead.push(id); await closeSheets(page); if (at[1] !== 'anecdotes') await go(page, 'anecdotes'); await page.click('[data-nfanec="next"]'); await wait(page, 60); }
  check(`anecdotes : ${N} faits, tous différents, tous reliés à leur source ; épisodes à choix, Ma liste, nuit, bandes-annonces, série la plus dévorée`, () => { assert.ok(N >= 16, N); assert.equal(new Set(facts.map(f => f[0])).size, N); assert.deepEqual(dead, []); for (const k of ['interactif', 'cimetiere', 'nuit', 'annonces', 'faux-departs', 'devoree', 'marathon']) assert.ok(facts.some(f => f[0] === k), k); assert.ok(!facts.some(f => VIDE.test(f[1]))); });

  // Mode discret : profils, titres, épisodes, recherches et Ma liste floutés partout, chiffres et graphiques lisibles
  await go(page, 'accueil'); await page.click('#btn-discreet');
  // Les saisies trop courtes ou d'un seul mot courant (« les », « seul ») se retrouveraient dans n'importe quelle phrase de l'appli
  const W = [...new Set([...Object.keys(prof), ...A.series.map(e => e[1]), ...A.films.map(e => e[1]), ...A.list.rows.map(r => r[0]), ...A.search.top.map(q => q[0]).filter(q => q.length > 7 && q.includes(' ')), 'Vieux amis', 'La maison vide', 'Murder House', 'Bandersnatch'])].filter(w => w.length > 3), leaks = [];
  const blind = async where => { for (const x of await page.evaluate(words => { const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT), out = []; while (w.nextNode()) { const e = w.currentNode.parentElement, t = w.currentNode.nodeValue.replace(/[\u00a0\u202f]/g, ' '); if (!e.getClientRects().length || /SCRIPT|STYLE/.test(e.tagName) || !words.some(q => t.includes(q))) continue; let p = e, hid = false; while (p) { if (getComputedStyle(p).filter.includes('blur')) { hid = true; break; } p = p.parentElement; } if (!hid) out.push(t.trim().slice(0, 60)); } return out; }, W)) leaks.push(where + ' : ' + x); };
  const openAll = async () => { await page.evaluate(() => document.querySelectorAll('details:not([open])').forEach(x => { x.open = true; })); await unroll(page); };
  await blind('accueil'); for (const t of ['series', 'films', 'notes', 'appareils']) { await tab(t); await openAll(); await blind(t); } await go(page, 'activite'); await page.waitForSelector('#nf-annees'); await openAll(); await blind('activité');
  await go(page, 'anecdotes'); for (let i = 0; i < N; i++) { await blind('anecdote'); await page.click('[data-nfanec="next"]'); }
  const ahs = A.series.find(e => /American Horror Story/.test(e[1])); await tab('series'); await page.fill('#nfrq', 'american horror'); await page.click(`[data-nfent="s|${ahs[0]}"]`); await wait(page, 600); await openAll(); await blind('fiche'); await shot(page, 'discret-fiche'); const own = await page.$$eval(S + '.body details.fold summary .pii', L => L.map(e => e.textContent)); await page.click(S + '[data-nfday] >> nth=0'); await wait(page, 600); await blind('journée'); await closeSheets(page);
  await go(page, 'activite'); await page.click('#nf-annees [data-nfyear="2025"]'); await wait(page, 700); await openAll(); await blind('année'); await closeSheets(page); await page.click('#btn-search'); await page.waitForSelector('#nfsq'); await find('dark'); await blind('recherche'); await closeSheets(page); await settings(page); await openAll(); await blind('Réglages'); await go(page, 'accueil'); await shot(page, 'discret'); const nums = await page.$$eval('#main .hero .big, #main .hv, #main .end', L => L.filter(e => { let p = e; while (p) { if (getComputedStyle(p).filter.includes('blur')) return true; p = p.parentElement; } return false; }).length); await page.click('#btn-discreet');
  check('mode discret : profils, titres, saisons nommées, épisodes, recherches et Ma liste floutés sur tous les écrans et toutes les fiches ; les chiffres restent lisibles', () => { assert.deepEqual([...new Set(leaks)], []); assert.ok(own.includes('Murder House'), own.join()); assert.equal(nums, 0); });
  await ctx.close();
}

/* ================= 5. Ce que toute l'appli partage ================= */
if (part('5')) {
  const { ctx, page } = await open({ w: 412 }), S = '.sheet.on ', hunt = () => page.evaluate(() => { try { return JSON.parse(localStorage.getItem('miroir-secrets')).f; } catch (_) { return []; } });
  const ligne = async () => { await settings(page); await page.evaluate(() => { const d = document.querySelector('#nf-card'); d.open = true; d.scrollIntoView(); }); }; // la ligne Netflix des Réglages, dépliée
  // 1 337 lignes dans une liste rapide : un compte rond, écrit en grand sur l'accueil
  await importFiles(page, [save(quick(Array.from({ length: 1337 }, (_, i) => ['Film ' + i, T(2020, 1, 2) + i * 864e5])))]); await go(page, 'accueil');
  const rond = sp(await page.innerText('.hero')), h1 = await hunt(); await ligne(); await page.click('[data-nfwipe]'); await page.waitForSelector('.modal'); await page.click('.modal .danger'); await toastIs(page, /Netflix effacé/); const d0 = await base(page);
  check('compte rond : 1 337 visionnages en grand sur l\'accueil, dit et retenu ; « Effacer Netflix » vide ses cinq magasins et ses calculs', () => { assert.match(rond, /1 337/); assert.match(rond, /1 337\. /); assert.ok(h1.includes('rond'), String(h1)); assert.deepEqual(rows(d0), [0, 0, 0, 0, 0]); assert.deepEqual(d0.kv.filter(r => /^nf/.test(r.k)), []); });

  await importFiles(page, [save(archive(H))]); await go(page, 'accueil'); const d = await base(page), G = aggs(d), name = u => d.nfacc.find(r => r.u === u).name, us = d.nfacc.map(r => r.u);
  // Narcisse : le profil affiché, jamais un autre ; « Tous » n'est le nom de personne
  const say = async (label, q) => { await closeSheets(page); if (label) { await page.click(`#switch button:has-text("${label}")`); await wait(page, 300); } await page.click('#btn-search'); await page.waitForSelector('#nfsq'); await wait(page, 350); await page.click('#nfsq'); await page.keyboard.type(q); await wait(page, 700); const e = await page.$('.sheet.on .egg'), t = e ? await e.innerText() : ''; await closeSheets(page); return t; };
  const narc = [await say('Tous', 'Camille'), await say('Sacha', 'camille'), await say('Sacha', 'SACHA'), await say('Camille', 'camille')];
  check('Narcisse : seulement ton propre nom, celui du profil affiché ; rien dans « Tous » ni pour le profil d\'à côté', () => assert.deepEqual(narc, ['', '', 'Te chercher dans un miroir. Tu y es.', 'Te chercher dans un miroir. Tu y es.']));

  // Résumé et bilan : les nombres du profil affiché, et rien qui vienne de l'archive
  const image = async act => { await go(page, 'accueil'); await page.click(`#main [data-act="${act}"]`); await page.waitForSelector(S + '.yearimg'); await wait(page, 250); return { alt: sp(await page.getAttribute(S + '.yearimg', 'alt')), txt: sp(await page.innerText(S + '.body')) }; };
  const seen = []; for (const u of ['*', ...us]) { await page.click(`#switch button:has-text("${u === '*' ? 'Tous' : name(u)}")`); await wait(page, 350); const r = await image('resume-img'); if (u === '*') await shot(page, 'atelier-resume'); await closeSheets(page); const b = await image('bilan-img'), y = await page.getAttribute(S + '[data-cyear].on', 'data-cyear'); await closeSheets(page); seen.push([u, r, b, y]); }
  const libre = d.nfw.map(r => r.t).concat(d.nfs.map(r => r.x || r.t), d.nfl.map(r => r.t), d.nfacc.map(r => r.name)).filter(t => t && t.length > 5);
  check('résumé et bilan : les heures du profil affiché, dites comme telles ; aucun profil, titre ni recherche dans l\'image ni dans sa description', () => {
    for (const [u, r, b, y] of seen) { const g = G[u], fr = x => String(Math.round(x)).replace(/\B(?=(\d{3})+$)/g, ' '); assert.ok(r.alt.includes(fr(g.sec / 3600) + ' heures de visionnage'), r.alt); assert.ok(b.alt.includes(`Netflix`) && b.alt.includes(fr(g.years[y][1] / 3600) + ' heures regardées'), b.alt); assert.match(r.txt, u === '*' ? /tes profils réunis/ : /seulement le profil choisi/); assert.ok(!libre.some(t => r.alt.includes(t) || b.alt.includes(t) || r.txt.includes(t) || b.txt.includes(t)), r.alt + b.alt); }
  });

  // Recalcul : mêmes statistiques, rien d'autre ne bouge
  await ligne(); await page.click('[data-nfrecalc]'); await toastIs(page, /recalcul|à jour/i); await idle(page); const d2 = await base(page), strip = x => JSON.stringify(x, (k, v) => (k === 'at' ? 0 : v));
  check('recalcul : mêmes statistiques, à l\'identique', () => { assert.equal(strip(aggs(d2)), strip(G)); for (const s of NF) assert.equal(JSON.stringify(d2[s]), JSON.stringify(d[s]), s); });

  // Réglages : la ligne Netflix mène à la marche à suivre, qui dit quel fichier demander, où, et ce que donne chacun des deux
  await ligne(); await shot(page, 'ligne-netflix'); const card = sp(await page.innerText('#nf-card')); await page.click('#nf-card [data-how="netflix"]'); await page.waitForSelector('#guide'); const steps = [], links = [];
  for (let k = 0; k < 4; k++) { steps.push(sp(await page.innerText('#guide'))); links.push(...await page.$$eval('#guide a[href^="http"]', L => L.map(a => a.href))); await shot(page, 'guide-' + k); const next = await page.$('#guide [data-guide-next]'); if (!next || !(await next.isVisible())) break; await next.click(); await wait(page, 300); }
  check('réglages : de la ligne Netflix à la marche à suivre ; les deux fichiers, ce que chacun donne et ne donne pas, et où les demander', () => {
    const t = steps.join('\n'); assert.match(card, /Demander une archive plus récente/); assert.match(t, /L'archive complète, un ZIP[\s\S]*jusqu'à 30 jours/); assert.match(t, /La liste rapide, un petit CSV[\s\S]*Ni heure, ni durée, ni recherche/); assert.match(t, /Seul le titulaire du compte/); assert.match(t, /Tout télécharger/); assert.match(t, /des autres, rien n'est enregistré/);
    assert.deepEqual([...new Set(links)], ['https://www.netflix.com/account/getmyinfo', 'https://www.netflix.com/settings/viewed']); assert.ok(!VIDE.test(t + card));
  });
  await ctx.close();
}

/* ================= 6. Archives abîmées ou incomplètes ================= */
if (part('6')) {
  const { ctx, page } = await open({ w: 360, h: 740 }), few = { view: H.view.filter((_, i) => i % 9 === 0), search: H.search.slice(0, 60), rate: H.rate.slice(0, 60), list: H.list }, ok = { closed: false }, V = table('view', few.view), strip = (t, k) => { const R = t.split('\n').map(l => l.split(',')), x = R[0].indexOf(k); return R.map(r => r.filter((_, i) => i !== x).join(',')).join('\n'); };
  const crowd = Array.from({ length: 60 }, (_, i) => ({ p: 'Profil ' + (i + 1), tm: T(2025, 3, 1 + (i % 28), 20) + i * 1000, s: 1800 + i, t: 'Roma' }));
  const CASES = {
    'visionnages coupés au milieu d\'une ligne': [archive(few, { raw: { view: V.slice(0, V.length * 0.6 | 0) } }), /ViewingActivity\.csv : lu en partie \(fichier incomplet, la fin manque\)/],
    'Ma liste sans nom de profil': [archive(few, { raw: { list: strip(table('list', few.list), 'Profile Name') } }), /MyList\.csv : laissé de côté, aucun nom de profil dans ce tableau/],
    'aucun titre nulle part': [archive({ ...few, view: few.view.map(r => ({ ...r, t: '' })) }), /Import terminé|visionnages/],
    'aucune durée lisible': [archive(few, { raw: { view: V.replace(/,\d\d:\d\d:\d\d/g, ',n/a') } }), /durées ou notes illisibles, laissées vides/],
    'visionnages réduits aux titres des colonnes': [archive({ ...few, view: [] }), /Recherches/], 'sans le tableau des visionnages': [archive({ search: few.search, rate: few.rate, list: few.list }), /le tableau ViewingActivity\.csv manque/],
    'seulement Ma liste': [archive({ list: few.list }), /Ma liste/], 'seulement des notes': [archive({ rate: few.rate }), /Notes/], 'seulement des recherches': [archive({ search: few.search }), /Recherches/],
    'profil sans nom': [archive(Object.fromEntries(Object.entries(onlyProfile(few, 'Camille')).map(([k, L]) => [k, L.map(r => ({ ...r, p: '' }))]))), /visionnage/],
    'guillemet jamais refermé': [archive(few, { raw: { view: V.replace(/\n([^\n]*)\n/, '\n"$1\n') } }), /une ligne abîmée ignorée/],
    'réenregistré par un tableur': [archive(few, { raw: { view: Buffer.from('\ufeff' + V.replace(/\n/g, '\r\n'), 'utf8') } }), /visionnages/],
    'soixante profils': [archive({ view: crowd }), /60 profils|Profils/],
  };
  const bad = [], seen = []; let k = 0, views = 0;
  for (const [name, [f, re]] of Object.entries(CASES)) {
    k++; const path = save(f); let card;
    if (name === 'soixante profils') { await settings(page); await page.setInputFiles('#file', path); await page.waitForSelector(S6 + '.picks'); await wait(page, 400); await shot(page, 'soixante-profils'); const go6 = await page.evaluate(() => { const b = document.querySelector('.sheet.on [data-go]').getBoundingClientRect(); return b.top > 0 && b.bottom <= innerHeight; }); if (!go6) bad.push('soixante profils : le bouton d\'import est hors de l\'écran'); await page.click(S6 + '[data-cancel]'); await toastIs(page, /Import annulé/); await idle(page); }
    card = sp(await importFiles(page, [path])); if (!re.test(card)) bad.push(`${name} : ${card.slice(0, 300)}`); if (VIDE.test(card)) bad.push(`${name}, bilan d'import : ${card.match(VIDE)[0]}`);
    for (const v of ['accueil', 'relations', 'activite', 'anecdotes']) {
      await go(page, v); const tabs = v === 'relations' ? await page.$$eval('[data-nftab2]', L => L.map(b => b.dataset.nftab2)) : [''];
      for (const t of tabs) { if (t) { await page.click(`[data-nftab2="${t}"]`); await wait(page, 80); } const txt = sp(await page.innerText('#main')), w = await B.wide(page, name); views++; if (txt.length < 40 || VIDE.test(txt)) bad.push(`${name}, ${v} ${t} : ${txt.length < 40 ? 'écran vide' : txt.match(VIDE)[0]}`); if (w.length) bad.push(`${name}, ${v} ${t} : déborde ${w[0]}`); }
      if (['sans le tableau des visionnages', 'seulement des recherches', 'aucun titre nulle part', 'soixante profils', 'aucune durée lisible'].includes(name) && v !== 'anecdotes') await shot(page, `abime-${k}-${v}`);
    }
    const n0 = B.errors.length; if (n0) { bad.push(`${name} : ${B.errors.splice(0).join(' | ').slice(0, 300)}`); }
    seen.push(name); await settings(page); await page.evaluate(() => { document.querySelector('#nf-card').open = true; }); await page.click('[data-nfwipe]'); await page.waitForSelector('.modal'); await page.click('.modal .danger'); await toastIs(page, /Netflix effacé/); await idle(page);
  }
  check(`archives abîmées ou incomplètes : ${seen.length} importées pour de vrai, ${views} écrans parcourus ; ce qui manque est dit, aucun écran vide ni cassé, rien qui déborde`, () => assert.deepEqual(bad, []));
  await ctx.close();
}

B.server.close();
check('5.5.0 : aucune requête hors du site, aucune erreur JavaScript', () => { assert.deepEqual(B.outside, []); assert.deepEqual(B.errors.filter(e => !/favicon|Failed to load resource/.test(e)), []); });
