// Mesures sur une grosse archive Netflix (5.5.0) : quatre profils, dix ans, 40 000 lignes de visionnage. Lancement :
//   node tests/perf-nf.mjs [nombre de lignes]
// Mesuré dans Chromium : la lecture jusqu'à la question des profils, l'écriture et les statistiques, la plus longue attente de l'interface pendant
// ce temps (un écran figé se voit au-delà de 100 ms), la mémoire du navigateur, le réimport sans doublon, une archive plus récente, la liste rapide,
// la sauvegarde et sa restauration, puis chaque écran, à pleine vitesse et avec un processeur bridé quatre fois (un téléphone modeste).
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { bench } from './page.mjs';
import * as F from './fixtures-nf.mjs';

const N = +process.argv[2] || 40000, B = await bench('perf-nf'), { save, settings, toastIs, idle, closeSheets, go, noToast } = B, sp = t => t.replace(/[\u00a0\u202f]/g, ' ');
const W = F.massive(N), OLD_END = F.U(2026, 9, 20), full = F.archive(W), old = F.archive(F.until(W, OLD_END)), size = F.table('view', W.view).length, nOld = F.until(W, OLD_END).view.length;
const say = (what, v) => console.log(('  ' + what + ' ').padEnd(64, '.') + ' ' + v), ms = v => `${Math.round(v)} ms`, sec = v => `${(v / 1000).toFixed(1)} s`;
console.log(`${N} lignes de visionnage (${(size / 1e6).toFixed(1)} Mo), ${W.search.length} recherches, ${W.rate.length} notes, ${W.list.length} titres dans Ma liste, quatre profils, dix ans ; ZIP de ${(full.buf.length / 1e6).toFixed(1)} Mo`);

// Mémoire : tous les processus de la page (affichage et fil d'arrière-plan), lus dans le système. Seulement sous Linux
const kids = () => { try { const P = readdirSync('/proc').filter(d => /^\d+$/.test(d)).map(d => { try { return [+d, +/^PPid:\s*(\d+)/m.exec(readFileSync(`/proc/${d}/status`, 'utf8'))[1], readFileSync(`/proc/${d}/cmdline`, 'utf8')]; } catch (_) { return null; } }).filter(Boolean), up = new Map(P.map(p => [p[0], p[1]])); const mine = p => { for (let i = 0; p && i < 9; i++) { if (p === process.pid) return true; p = up.get(p); } return false; }; return P.filter(p => /--type=renderer/.test(p[2]) && mine(p[0])).map(p => p[0]); } catch (_) { return []; } };
const rss = () => kids().reduce((t, p) => { try { return t + +/^VmRSS:\s*(\d+)/m.exec(readFileSync(`/proc/${p}/status`, 'utf8'))[1] / 1024; } catch (_) { return t; } }, 0);

const { ctx, page } = await B.open({ w: 390, h: 844, at: 0 }), cdp = await ctx.newCDPSession(page);
const count = () => page.evaluate(async () => { const db = await new Promise(r => { const q = indexedDB.open('miroir'); q.onsuccess = () => r(q.result); }), o = {}; for (const s of ['nfw', 'nfs', 'nfr', 'nfl', 'nfacc']) o[s] = await new Promise(r => { const q = db.transaction(s).objectStore(s).count(); q.onsuccess = () => r(q.result); }); db.close(); return o; });
// La plus longue attente entre deux passages de l'interface, depuis watch()
const watch = () => page.evaluate(() => { let last = performance.now(); window.__gap = 0; clearInterval(window.__tick); window.__tick = setInterval(() => { const t = performance.now(); window.__gap = Math.max(window.__gap, t - last - 4); last = t; }, 4); }), gap = () => page.evaluate(() => { clearInterval(window.__tick); return window.__gap; });
// Un import complet : attente jusqu'à la question, réponse « tous », attente jusqu'à la fin
async function load(f, all = true) {
  await settings(page); const p = save(f), idleMem = rss(); let peak = idleMem; const poll = setInterval(() => { peak = Math.max(peak, rss()); }, 60); await watch();
  let t = performance.now(), ask = 0; await page.setInputFiles('#file', [p]);
  if (all) { await page.waitForSelector('.sheet.on [data-all]'); ask = performance.now() - t; if (!(await page.isChecked('.sheet.on [data-all]'))) await page.click('.sheet.on [data-all]'); t = performance.now(); await page.click('.sheet.on [data-go]'); }
  await toastIs(page, /Import terminé/); await idle(page); const write = performance.now() - t; clearInterval(poll);
  return { ask, write, gap: await gap(), idleMem, peak, card: sp(await page.innerText('#import-card')) };
}

console.log('Import');
const a = await load(old); say(`${nOld} lignes : lecture, jusqu'à la question des profils`, sec(a.ask)); say('écriture et statistiques', sec(a.write)); say('plus longue attente de l\'interface', ms(a.gap)); if (a.peak) say('mémoire du navigateur, au repos puis au plus fort', `${Math.round(a.idleMem)} puis ${Math.round(a.peak)} Mo`);
const c1 = await count(); const b = await load(full), c2 = await count(); say(`archive plus récente, ${N - nOld} lignes de plus`, `${sec(b.ask)} puis ${sec(b.write)}`);
const c = await load(full), c3 = await count(); say('la même une seconde fois, rien d\'ajouté', `${sec(c.ask)} puis ${sec(c.write)}`); say('plus longue attente de l\'interface', ms(Math.max(b.gap, c.gap)));
const q = F.quickOf(W, 'Camille', 'fr'), d = await load(q, false), c4 = await count(); say(`liste rapide de ${q.buf.toString('utf8').split('\n').length - 1} lignes, toutes déjà connues`, sec(d.write));
assert.deepEqual([c1.nfw, c2.nfw, c3, c4], [nOld, N, c2, c2], 'des lignes perdues ou en double');

console.log('Sauvegarde');
await settings(page); await page.click('[data-act="backup"]'); await page.waitForSelector('.modal .btn.pri'); await page.waitForTimeout(300); let t = performance.now(); const dl = page.waitForEvent('download'); await page.click('.modal .btn.pri'); const file = join(B.work, 'perf.miroir'); await (await dl).saveAs(file); say(`écrite (${(readFileSync(file).length / 1e6).toFixed(1)} Mo)`, sec(performance.now() - t));
await idle(page); await noToast(page); await watch(); t = performance.now(); await page.setInputFiles('#restore-file', [file]); await page.waitForSelector('.modal .bk-l'); const prev = performance.now() - t; await page.waitForTimeout(400); t = performance.now(); await page.click('.modal [data-i="0"]'); await toastIs(page, /Restauration terminée/); await idle(page); say('relue jusqu\'à l\'aperçu, puis restaurée', `${sec(prev)} puis ${sec(performance.now() - t)}`); const g2 = await gap(); say('plus longue attente de l\'interface', ms(g2)); assert.deepEqual(await count(), c2);

/* Écrans : du clic à l'image affichée. Chaque ligne dit quoi toucher, et ce qui prouve que l'écran est là */
const SCREENS = [
  ['Accueil', '#nav [data-v="accueil"]', '.nf .hero .big', '#nav [data-v="relations"]'], ['un profil', '#switch button:nth-child(2)', '#switch button:nth-child(2).on', '#nav [data-v="accueil"]'], ['tous les profils', '#switch button:nth-child(1)', '#switch button:nth-child(1).on'],
  ['Classements, Séries', '#nav [data-v="relations"]', '#nfranks .rk', '#nav [data-v="accueil"]'], ['Films', '[data-nftab2="films"]', '[data-nftab2="films"].on'], ['Notes', '[data-nftab2="notes"]', '[data-nftab2="notes"].on'], ['Appareils', '[data-nftab2="appareils"]', '[data-nftab2="appareils"].on'], ['retour aux séries', '[data-nftab2="series"]', '#nfranks .rk'],
  ['fiche de la série la plus regardée', '#nfranks .rk', '.sheet.on #nfe-m svg'], ['Activité', '#nav [data-v="activite"]', '#nf-horloge svg, #nf-horloge .hours', '#nav [data-v="accueil"]'], ['journée du plus long marathon', '#nf-marathons [data-nfday]', '.sheet.on .drow'],
  ['Anecdotes', '#nav [data-v="anecdotes"]', '#anec .mascot', '#nav [data-v="accueil"]'], ['recherche, ouverture', '#btn-search', '.sheet.on #nfsq', '#nav [data-v="accueil"]'], ['recherche « the »', null, '#nfsres .search-count'], ['image « Mon résumé Netflix »', '[data-act="resume-img"]', '.sheet.on .yearimg', '#nav [data-v="accueil"]'], ['image du bilan annuel', '[data-act="bilan-img"]', '.sheet.on .yearimg', '#nav [data-v="accueil"]'],
];
console.log('Écrans, tous les profils ensemble'); const T = {};
for (const slow of [1, 4]) {
  await closeSheets(page); await cdp.send('Emulation.setCPUThrottlingRate', { rate: slow });
  for (const [name, hit, there, from] of SCREENS) {
    if (from) { await closeSheets(page); await page.click(from); await page.waitForTimeout(250); } else if (hit && !hit.startsWith('.sheet')) await closeSheets(page);
    await noToast(page); await page.waitForTimeout(120);
    const v = await page.evaluate(([hit, there]) => new Promise((res, rej) => {
      const t0 = performance.now(), gone = hit ? [...document.querySelectorAll(there)].filter(() => !/\.on$/.test(there)) : []; for (const e of gone) e.dataset.old = 1; // ce qui était déjà là ne compte pas
      if (hit) { const L = document.querySelectorAll(hit), e = L[0]; if (!e) return rej(new Error('rien à toucher : ' + hit)); e.click(); } else { const i = document.querySelector('#nfsq'); i.value = 'the'; i.dispatchEvent(new Event('input', { bubbles: true })); }
      const see = () => ([...document.querySelectorAll(there)].some(e => !e.dataset.old && (e.tagName !== 'IMG' || (e.complete && e.naturalWidth))) ? requestAnimationFrame(() => setTimeout(() => res(performance.now() - t0), 0)) : performance.now() - t0 > 20000 ? rej(new Error('écran jamais venu : ' + there)) : setTimeout(see, 2)); see();
    }), [hit, there]);
    (T[name] = T[name] || []).push(v);
  }
}
await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
for (const [k, [x, y]] of Object.entries(T)) say(k, `${ms(x)} ; bridé quatre fois : ${ms(y)}`);
// Bornes larges : elles n'attrapent qu'un vrai dérapage, pas une machine un peu lente
assert.ok(a.ask + a.write < 40000, 'import trop lent'); assert.ok(Math.max(a.gap, b.gap, c.gap, d.gap, g2) < 400, 'interface figée pendant un import'); if (a.peak) assert.ok(a.peak < 900, 'trop de mémoire');
for (const [k, [x]] of Object.entries(T)) assert.ok(x < 2500, `${k} trop lent : ${ms(x)}`);
await ctx.close(); await B.end('mesures Netflix');
if (process.env.MIROIR_JSON) writeFileSync(process.env.MIROIR_JSON, JSON.stringify({ a, b, c, d, T }));
