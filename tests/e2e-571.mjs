// Tests Chromium de la 5.7.1. Lancement : node tests/e2e-571.mjs [captures] ; MIROIR_PARTIES=12 pour certaines parties.
// 1. partage d'Android accompagné d'un texte (« shared.txt ») ou de médias en vrac, par le vrai script hors ligne ; 2. initiales, accords des
// conversations à relier, marge basse du guide d'export.
import assert from 'node:assert/strict';
import http from 'node:http';
import * as F from './fixtures-wa.mjs';
import { exportA, exportB } from './fixtures.mjs';
import { bench } from './page.mjs';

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
await end('5.7.1');
