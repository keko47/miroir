// Test de bout en bout de la 5.5.0 dans Chromium : Netflix. Lancement : node tests/e2e-550.mjs [dossier des captures]
//  1. Le choix des profils : rien de coché d'avance, rien d'écrit avant la réponse, annulation, profil ajouté plus tard, liste rapide puis
//     archive complète, Réglages profil par profil, sauvegarde et aperçu avant restauration
//     (MIROIR_PARTIES=12 : seulement ces parties)
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { bench } from './page.mjs';
import { U as T, archive, quickOf, household, onlyProfile, until, SECRETS } from './fixtures-nf.mjs';
import { exportA } from './fixtures.mjs';

const B = await bench('550'), { check, open, save, importFiles, settings, go, noToast, toastIs, toastOf, closeSheets, idle, raw, shot, lowText } = B;
const part = k => !process.env.MIROIR_PARTIES || process.env.MIROIR_PARTIES.includes(k);
const wait = (page, ms) => page.waitForTimeout(ms), sp = t => t.replace(/[\u00a0\u202f]/g, ' ');
const NF = ['nfw', 'nfs', 'nfr', 'nfl', 'nfacc'], base = async page => JSON.parse(await raw(page)), rows = d => NF.map(s => d[s].length);
// Contenu de la base hors Netflix, et contenu d'un profil (rangé dans a, ou u pour la fiche du profil)
const other = d => JSON.stringify(Object.fromEntries(Object.entries(d).filter(([s]) => !NF.includes(s) && s !== 'kv'))), of = (d, u) => JSON.stringify(NF.map(s => d[s].filter(r => (r.a || r.u) === u)));
const H = household({ from: T(2019, 1, 1), scale: 0.5 });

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

B.server.close();
check('5.5.0 : aucune requête hors du site, aucune erreur JavaScript', () => { assert.deepEqual(B.outside, []); assert.deepEqual(B.errors.filter(e => !/favicon|Failed to load resource/.test(e)), []); });
