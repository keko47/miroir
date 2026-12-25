// Tests Chromium de la 5.7.0 : WhatsApp. Lancé par tests/e2e.mjs, ou seul : node tests/e2e-570.mjs [captures] ; MIROIR_PARTIES=12 pour certaines parties.
// 1. « Qui es-tu ? », import, cumul, correction, effacement, base v9 par-dessus une 5.6.0 ; 2. partage direct d'Android (le vrai script hors ligne).
import assert from 'node:assert/strict';
import http from 'node:http';
import { join } from 'node:path';
import * as F from './fixtures-wa.mjs';
import { tiktokExport1 } from './fixtures-tt.mjs';
import { bench } from './page.mjs';

const B = await bench('e2e-570'), { CUR, URL0, save, check, errors, open, toastIs, noToast, toastOf, idle, closeSheets, settings, importFiles, go, plat, raw, shot, end } = B, part = k => !process.env.MIROIR_PARTIES || process.env.MIROIR_PARTIES.includes(k);
const W = F.world(), eq = (a, b, m) => assert.deepEqual(a, b, m), db = async page => JSON.parse(await raw(page)), wa = async page => { const d = await db(page); return { m: d.wam, c: d.wac, a: d.waacc, v: d.version }; };
const ask = async (page, files) => { await settings(page); await page.setInputFiles('#file', files.map(save)); await page.waitForSelector('.sheet.on .who-card'); await page.waitForTimeout(350); };

/* ---------- 1. « Qui es-tu ? » ---------- */
if (part('1')) {
  const { ctx, page } = await open(), empty = await raw(page);
  await ask(page, [F.zip(W.group, 'androidFR'), F.txt(W.num, 'iphoneFR')]);
  const seen = () => page.evaluate(() => ({ h: document.querySelector('.sheet.on .head h2').textContent, cards: [...document.querySelectorAll('.sheet.on .who-card')].map(c => ({ title: c.querySelector('[data-watitle]').value, grp: c.querySelector('.seg2 .on').textContent, on: (c.querySelector('input:checked') || { closest: () => ({ innerText: '' }) }).closest('label').innerText.split('\n')[0], why: c.querySelector('[data-wawhy]').textContent, names: c.querySelectorAll('.picks input').length })), go: document.querySelector('.sheet.on [data-go]').textContent, off: document.querySelector('.sheet.on [data-go]').disabled })), q = await seen();
  await shot(page, 'moi'); check('« Qui es-tu ? » : une carte par discussion, nom et genre remplis d\'avance, ton nom deviné et la raison dite ; rien n\'est encore écrit', () => { eq(q.h, 'Qui es-tu ?'); eq(q.cards.map(c => [c.title, c.grp, c.on]), [[F.GROUP, 'Groupe', F.ME], [F.NUM, 'Privée', F.ME]]); assert.match(q.cards[0].why, /supprimé des messages/); assert.match(q.cards[1].why, /l'autre nom est celui de la discussion/); eq([q.cards[0].names, q.off], [6, false]); assert.match(q.go, /Importer 2 discussions/); });
  await page.click('.sheet.on [data-cancel]'); await toastIs(page, /Import annulé/); await idle(page); const back = await raw(page); check('annuler : base intacte', () => eq(back, empty));
  // Rien à deviner : le bouton attend une réponse ; le même nom est proposé dans l'autre discussion ; nom et genre se corrigent
  const L = (h, w, x) => `12/03/2024, ${h} - ${w}: ${x}`, A1 = { name: 'WhatsApp Chat with Foot.txt', buf: Buffer.from([L('10:00', 'Karim', 'a'), L('10:01', 'Nadia', 'b'), L('10:02', 'Paul', 'c')].join('\n')) }, A2 = { name: '_chat.txt', buf: Buffer.from([L('11:00', 'Nadia', 'd'), L('11:01', 'Omar', 'e')].join('\n')) };
  await ask(page, [A1, A2]); const q0 = await seen(); await page.click('.sheet.on [data-wacard="0"] .picks label:nth-of-type(2)'); const q1 = await seen(); await page.fill('.sheet.on [data-watitle="0"]', 'Foot du mardi'); await page.click('.sheet.on [data-wagrp="0|0"]'); await page.click('.sheet.on [data-go]'); await toastIs(page, /Import terminé/); await idle(page); const r1 = await wa(page), res1 = await page.innerText('#import-card');
  check('sans preuve, rien n\'est coché et le bouton attend ; un nom choisi est proposé là où il figure aussi ; nom et genre corrigés avant l\'import', () => { eq(q0.cards.map(c => c.on), ['', '']); eq([q0.off, q0.go], [true, 'Indique qui tu es']); eq(q1.cards.map(c => c.on), ['Nadia', 'Nadia']); eq(r1.c.map(c => [c.t, c.g, c.me]).sort(), [['Foot du mardi', 0, 'Nadia'], ['Omar', 0, 'Nadia']].sort()); assert.match(res1, /Foot du mardi : 3 messages ajoutés/); eq([r1.v, r1.a[0].me], [9, ['Nadia']]); });
  // Cumul, corriger, effacer
  await importFiles(page, F.phone(W).map(save)); const r2 = await wa(page); await importFiles(page, F.phone(W).map(save)); const r3 = await wa(page), res3 = await page.innerText('#import-card'); check('réimport : rien ne s\'ajoute, le bilan le dit', () => { eq([r3.m.length, r3.c.length], [r2.m.length, 5]); eq(r3.m, r2.m); assert.match(res3, /0 message ajouté, 1\s360 déjà connus/); });
  await settings(page); await page.click('#wa-card > summary'); const id = r3.c.find(c => c.t === F.GROUP).c; await page.click(`[data-waedit="${id}"]`); await page.waitForSelector('.sheet.on .who-card'); await page.waitForTimeout(350); const e0 = await seen(); await page.fill('.sheet.on [data-watitle="0"]', 'Biarritz'); await page.click(`.sheet.on .picks label:has-text("${F.LEA}")`); await page.click('.sheet.on [data-go]'); await toastIs(page, /Discussion corrigée/); await idle(page); const r4 = await wa(page);
  check('Réglages › Corriger : la même fiche, sans rien réimporter', () => { eq([e0.cards[0].on, e0.go], [F.ME, 'Enregistrer']); const c = r4.c.find(x => x.c === id); eq([c.t, c.me, r4.m.length], ['Biarritz', F.LEA, r3.m.length]); });
  await settings(page); if (!(await page.evaluate(() => document.querySelector('#wa-card').open))) await page.click('#wa-card > summary'); await page.click(`[data-wadrop="${id}"]`); await page.click('.modal .danger'); await toastIs(page, /Discussion effacée/); await idle(page); const r5 = await wa(page); await page.click('[data-wawipe]'); await page.click('.modal .danger'); await toastIs(page, /WhatsApp effacé/); await idle(page); const r6 = await db(page);
  check('effacer une discussion, puis tout WhatsApp', () => { eq([r5.c.length, r5.m.some(x => x.c === id)], [4, false]); eq([r6.wam, r6.wac, r6.waacc, r6.kv.filter(k => /^wa/.test(k.k))], [[], [], [], []]); });
  await ctx.close();
}

/* ---------- 2. Partage direct (Android) ----------
 * Le téléphone ouvre « ./partage » en POST avec les fichiers. Ici, un formulaire d'un autre site fait la même demande : comme sur le téléphone, ce n'est
 * pas une page de Miroir qui l'envoie. Le serveur note tout ce qui lui parvient. */
if (part('2')) {
  const other = http.createServer((q, r) => { r.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); r.end(`<!doctype html><title>WhatsApp</title><form method="post" enctype="multipart/form-data" action="${URL0}partage"><input type="file" name="fichiers" multiple><input name="titre"><button>Partager</button></form>`); }); await new Promise(r => other.listen(0, '127.0.0.1', r));
  const got = []; B.server.on('request', q => got.push([q.method, q.url]));
  const { ctx, page } = await open({ sw: true }); await page.waitForFunction(() => navigator.serviceWorker.controller || navigator.serviceWorker.ready.then(() => true)); await page.reload(); await page.waitForFunction(() => !!navigator.serviceWorker.controller); if (await page.$('[data-guide-skip]')) await page.click('[data-guide-skip]');
  const share = async (files, wait) => { await page.goto(`http://127.0.0.1:${other.address().port}/`); if (files.length) await page.setInputFiles('input[type=file]', files.map(save)); await page.click('button'); await page.waitForURL(u => u.href.startsWith(URL0)); await page.waitForSelector(wait); }, box = () => page.evaluate(() => caches.keys());
  await share([F.zip(W.group, 'androidFR')], '.sheet.on .who-card'); await page.waitForTimeout(350); const at = page.url(), before = await wa(page), boxes = await box(); await shot(page, 'partage'); await page.click('.sheet.on [data-go]'); await toastIs(page, /Import terminé/); await idle(page); const r = await wa(page);
  check('« Partager » vers Miroir : l\'import s\'ouvre tout seul, « Qui es-tu ? » compris, et le fichier est lu en entier', () => { eq([before.m.length, at], [0, URL0]); eq([r.m.length, r.c.map(c => c.t)], [W.group.L.length, [F.GROUP]]); });
  check('partage : la boîte est vidée aussitôt lue, et rien n\'est parti vers le site : aucune demande « partage » ne lui parvient', () => { eq(boxes.filter(k => /partage/.test(k)), []); eq(got.filter(([m, u]) => m !== 'GET' || /partage/.test(u)), []); });
  await share([F.txt(W.lea, 'androidFR'), tiktokExport1()], '.sheet.on .who-card'); await page.waitForTimeout(350); await page.click('.sheet.on [data-go]'); await toastIs(page, /Import terminé/); await idle(page); const r2 = await db(page); check('partage : plusieurs fichiers d\'un coup, et les archives des autres plateformes aussi', () => { eq([r2.wac.length, r2.ttacc.length], [2, 1]); });
  await share([], '#nav'); await toastIs(page, /Rien à importer/); const none = page.url(); await share([{ name: 'photo.jpg', buf: Buffer.from('xx') }], '#import-card .res.err'); const bad = await page.innerText('#import-card'); check('partage sans fichier, ou d\'un fichier sans rapport : dit en clair, base intacte', () => { eq(none, URL0); assert.match(bad, /photo\.jpg/); });
  // Hors ligne, et avec un code : le fichier attend le bon code
  await page.goto(`http://127.0.0.1:${other.address().port}/`); await page.setInputFiles('input[type=file]', [save(F.txt(W.num, 'androidFR'))]); await page.evaluate(() => { document.querySelector('form').addEventListener('submit', () => {}); }); await ctx.setOffline(true); await page.click('button'); await page.waitForURL(u => u.href.startsWith(URL0)); await page.waitForSelector('.sheet.on .who-card'); await page.waitForTimeout(350); await page.click('.sheet.on [data-go]'); await toastIs(page, /Import terminé/); await idle(page); const r3 = await db(page); await ctx.setOffline(false); check('partage en mode avion : pareil', () => eq(r3.wac.length, 3));
  // Un fichier oublié dans la boîte depuis plus d'un quart d'heure n'est pas lu
  await page.evaluate(async () => { const c = await caches.open('miroir-partage'); await c.put('./partage/0', new Response('12/03/2024, 10:00 - A: b', { headers: { 'X-Nom': 'vieux.txt', 'X-Heure': String(Date.now() - 16 * 60000) } })); }); await page.reload(); await page.waitForSelector('#nav'); await page.waitForTimeout(800); const old = [await box(), !!(await page.$('.sheet.on'))]; check('fichier oublié depuis plus d\'un quart d\'heure : jeté sans être lu', () => { eq(old[0].filter(k => /partage/.test(k)), []); eq(old[1], false); });
  const faux = `http://127.0.0.1:${other.address().port}/`; B.outside.splice(0, B.outside.length, ...B.outside.filter(u => !u.startsWith(faux))); // le faux WhatsApp n'est pas Miroir
  await ctx.close(); other.close();
}
await end('5.7.0');
