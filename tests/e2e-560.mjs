// Test de bout en bout de la 5.6.0 dans Chromium : les deux langues. Lancement : node tests/e2e-560.mjs [dossier des captures]
//  1. Le réglage : langue du navigateur, choix immédiat et retenu, base et sauvegarde identiques dans les deux langues
//  2. Fuites en anglais : tous les écrans des neuf plateformes, leurs fiches et leurs questions, chaque phrase marquée (tests/fuites.mjs)
//  3. Fuites en anglais, le reste : premier lancement, guides, imports, archives refusées, sauvegarde, restauration, code
//  4. Images à partager en anglais, dans les deux formats
//  5. Fuites en français : les mêmes écrans, sans une phrase d'anglais
//  6. Lisibilité en anglais : contrastes et largeurs, dans les trois habillages, à 360 px
//  7. Archives d'un compte réglé en anglais : importées, catégories publicitaires traduites, recherche dans les deux langues, écrans sans fuite
//     (MIROIR_PARTIES=12 : seulement ces parties)
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import vm from 'node:vm';
import { bench } from './page.mjs';
import { marques, releve, reste, fouille } from './fuites.mjs';
import { enSource } from './cles.mjs';
import * as X from './fixtures-523.mjs';
import * as Mf from './fixtures-meta.mjs';
import * as Sf from './fixtures-snap.mjs';
import * as Tf from './fixtures-tt.mjs';
import * as If from './fixtures.mjs';
import * as Nf from './fixtures-nf.mjs';
import * as Df from './fixtures-dc.mjs';
import { nineEN, PRIVATE_EN } from './fixtures-en.mjs';
import { makeZip } from './zip.mjs';
import { emptied } from './abime.mjs';

const B = await bench('560'), { CUR, check, open, nine, save, importFiles, settings, plat, go, closeSheets, raw, shot, lowText, wide, PLATS, VIEWS } = B;
const part = k => !process.env.MIROIR_PARTIES || process.env.MIROIR_PARTIES.includes(k), wait = (page, ms) => page.waitForTimeout(ms), sp = t => t.replace(/[\u00a0\u202f]/g, ' ');
const ctxEN = vm.createContext({}); vm.runInContext('var self = this;' + enSource(f => readFileSync(join(CUR, f), 'utf8')), ctxEN);
const EN = new Map(Object.values(ctxEN.MIROIR_EN).flatMap(o => Object.entries(o)));
// La base, sans ce que la navigation y range d'elle-même
const base = async page => { const o = JSON.parse(await raw(page)); o.kv = o.kv.filter(r => !/^(platform|sasSeen|plat|rawdate)/.test(r.k)); return JSON.stringify(o); };
// Mots du français de tous les jours, jamais ceux de l'anglais
const FR = /[«»]|\b(?:le|la|les|des|du|une|et|est|sont|avec|pour|dans|sur|pas|ton|tes|ta|cette|qui|que|aux|au|jours?|mois|année|fois|depuis|sans|rien|tous|encore|déjà|jamais|toi|moi|aucune?|vidéos?|écoutes?|abonnés?|messages envoyés)\b/i;
const english = async page => { await page.evaluate(() => localStorage.setItem('miroir-langue', 'en')); await page.reload(); await page.waitForSelector('#main .hero, #main .welcome'); };

/* ================= 1. Le réglage ================= */
if (part('1')) {
  const first = {}; for (const [k, locale] of Object.entries({ français: 'fr-FR', québécois: 'fr-CA', anglais: 'en-US', allemand: 'de-DE' })) { const { ctx, page } = await open({ first: true, locale }); await page.waitForSelector('#guide, .welcome'); first[k] = [await page.getAttribute('html', 'lang'), await page.title(), sp(await page.innerText('#nav')).replace(/\s+/g, ' ').trim(), (await page.getAttribute('#btn-settings', 'aria-label')).split(/ ?:/)[0], await page.evaluate(() => localStorage.getItem('miroir-langue'))]; await ctx.close(); }
  check('premier lancement : la langue du navigateur, sans rien demander ni retenir ; l\'anglais pour toute autre langue', () => {
    const fr = ['fr', 'Miroir : tes données, en face', 'Accueil Relations Activité Anecdotes', 'Réglages', null], en = ['en', EN.get('Miroir : tes données, en face'), 'Home People Activity Trivia', 'Settings', null];
    assert.deepEqual(first, { français: fr, québécois: fr, anglais: en, allemand: en });
  });
  const { ctx, page } = await open({ w: 412 }), files = nine(); await importFiles(page, files); const db0 = await base(page);
  await settings(page); const opts = await page.$$eval('[data-lang-set]', L => L.map(b => [b.dataset.langSet, b.textContent, b.getAttribute('aria-pressed')])); const t0 = Date.now(); await page.click('[data-lang-set="en"]'); await page.waitForFunction(() => document.documentElement.lang === 'en' && /Settings/.test(document.querySelector('#main h1').textContent)); const ms = Date.now() - t0;
  const now = await page.evaluate(() => [document.title, document.querySelector('#nav').textContent.replace(/\s+/g, ' ').trim(), localStorage.getItem('miroir-langue'), document.querySelector('[data-lang-set].on').dataset.langSet]), db1 = await base(page);
  check('Réglages : trois choix ; appuyer sur English change tout de suite l\'écran, l\'onglet du navigateur et la barre du bas', () => { assert.deepEqual(opts.map(o => o[0]), ['auto', 'fr', 'en']); assert.deepEqual(opts.map(o => o[2]), ['true', 'false', 'false']); assert.match(opts[0][1], /^Automatique/); assert.deepEqual(now, [EN.get('Miroir : tes données, en face'), 'Home People Activity Trivia', 'en', 'en']); assert.ok(ms < 3000, ms + ' ms'); });
  check('changer de langue n\'écrit rien dans la base : contenu identique, à l\'octet près', () => assert.equal(db1, db0));
  // Même écran, langue changée en route ou appli relancée en anglais : même texte
  const diff = []; const shown = async () => { const o = {}; for (const p of PLATS) for (const v of VIEWS.slice(0, 3)) { await plat(page, p); await go(page, v); o[p + '-' + v] = await page.evaluate(() => document.querySelector('#main').textContent.replace(/\s+/g, ' ')); } return o; };
  const live = await shown(); await page.reload(); await page.waitForSelector('#main .hero'); const again = await shown(); for (const k of Object.keys(live)) if (live[k] !== again[k]) { let i = 0; while (live[k][i] === again[k][i]) i++; diff.push(`${k} : « ${live[k].slice(i - 30, i + 50)} » / « ${again[k].slice(i - 30, i + 50)} »`); }
  check('langue changée en route ou appli relancée : les mêmes mots, sur 24 écrans', () => assert.deepEqual(diff, []));
  await settings(page); await page.click('[data-lang-set="fr"]'); await page.waitForFunction(() => document.documentElement.lang === 'fr'); await closeSheets(page); const back = await shown(); await page.reload(); await page.waitForSelector('#main .hero'); const fr2 = await shown();
  check('retour au français : aucun mot anglais ne reste derrière', () => assert.deepEqual(back, fr2));
  // Importé en anglais ou en français : la même base
  const o = await open({ w: 412, locale: 'en-US' }); await o.page.evaluate(() => { window.__fin = () => document.querySelector('#toast').textContent; }); const w = await importEN(o.page, files), db2 = await base(o.page);
  check('mêmes archives importées avec l\'appli en anglais : base identique à celle du français', () => { const nu = t => JSON.parse(t.replace(/\b17\d{11}\b/g, '0')), x = nu(db0), y = nu(db2), /* l'heure de l'import fait partie des clés */ diff = Object.keys(x).filter(k => JSON.stringify(x[k]) !== JSON.stringify(y[k])).map(k => (k === 'kv' ? x.kv.filter((r, i) => JSON.stringify(r) !== JSON.stringify(y.kv[i])).map(r => r.k).join() : k)); assert.deepEqual(diff, []); assert.match(w, /Import/); });
  await o.ctx.close(); await ctx.close();
}
// Import quelle que soit la langue : on attend la fin de la tâche, pas une phrase
async function importEN(page, files, at = async () => {}) {
  await closeSheets(page); await page.click('#btn-settings'); await page.waitForSelector('#import-card'); await page.evaluate(() => { document.querySelector('#toast').innerHTML = ''; }); await page.setInputFiles('#file', files); await wait(page, 60); await at(' (en cours)');
  const end = () => page.waitForFunction(() => document.querySelector('.sheet.on [data-go], .modal-wrap, .sheet.on .fmt-h') || (document.querySelector('#toast').textContent && document.querySelector('#iprog').classList.contains('hidden') && !document.querySelector('#import-card .prog')), null, { timeout: B.LONG }); await end();
  for (let k = 0; k < 4 && (await page.$('.sheet.on [data-go]')); k++) { await wait(page, 400); await at(' (question)'); if (await page.$('.sheet.on [data-all]') && !(await page.isChecked('.sheet.on [data-all]'))) await page.click('.sheet.on [data-all]'); for (const c of await page.$$('.sheet.on .who-card')) if (!(await c.$('input[type="radio"]:checked'))) await (await c.$('input[type="radio"]')).click(); await page.click('.sheet.on [data-go]'); await wait(page, 400); await end(); }
  await wait(page, 200); await at(''); const ask = page.locator('.modal-wrap .btn').last(); if (await ask.count()) { await ask.click(); await wait(page, 300); } await closeSheets(page); return page.innerText('#import-card');
}

/* ================= 2. Tous les écrans, en anglais ================= */
const collect = (all, page, sel) => async nom => { const s = sel || (await page.evaluate(() => (document.querySelector('.modal-wrap') ? '.modal-wrap' : document.querySelector('.sheet.on') ? '.sheet.on' : 'body'))); for (const t of await releve(page, s === 'body' ? s : s + ', #toast')) if (!all.has(t)) all.set(t, nom); };
// Codes dits en clair par le lexique (VIEW_CONTENT → Content view)
const CODES = readFileSync(join(CUR, 'lexique.js'), 'utf8').match(/CODES = `([\s\S]*?)`/)[1].split('|').map(x => x.split('=')[2]).join(' ; ');
// Textes que les moteurs rangent en base en français, et qui se disent autrement en anglais
const FAITS = new Set(readdirSync(CUR).filter(f => /engine\.js$/.test(f)).flatMap(f => [...readFileSync(join(CUR, f), 'utf8').matchAll(/\$k\('((?:[^'\\]|\\.)+)'\)/g)].map(m => m[1].replace(/\\'/g, "'"))).filter(k => EN.has(k) && EN.get(k).toLowerCase() !== k.toLowerCase()).map(k => k.toLowerCase()));
const fuite = (all, db, plus = /^$/) => reste([...all.keys()], db + CODES, FAITS).filter(t => !plus.test(t)).map(t => `${all.get(t)} : ${t}`);
if (part('2')) {
  const { ctx, page } = await open({ w: 412, init: marques }), all = new Map(); await importFiles(page, nine()); await english(page);
  const k = await fouille(page, B, collect(all, page)), bad = fuite(all, await raw(page), /^(?:France|Italy|Portugal|https:\/\/keko47\.github\.io\/miroir\/site\/|connect-src 'none'|· (?:iPhone\d|samsung ).*|· youtube\.com|· posts|privé)$/ /* « privé » : un mot écrit dans les messages d'essai */); if (bad.length) console.log(bad.join('\n'));
  check(`anglais : ${k} boutons ouverts sur les neuf plateformes et les Réglages, aucun texte affiché hors du dictionnaire`, () => { assert.ok(k > 250, k); assert.deepEqual(bad, []); });
  await ctx.close();
}

/* ================= 3. Le reste, en anglais ================= */
if (part('3')) {
  const { ctx, page } = await open({ w: 412, first: true, sas: true, locale: 'en-US', init: marques }), all = new Map(), at = collect(all, page, 'body'), refus = {};
  await page.waitForSelector('#sas'); await at('entrée'); await page.evaluate(() => { document.querySelector('#sas').scrollTop = 1e6; }); await wait(page, 300); await page.locator('#sas button').last().click(); await page.waitForSelector('#guide'); await at('guide'); await page.click('[data-guide-skip]'); await wait(page, 400); await at('accueil vide');
  for (const id of PLATS) { await page.click(`.welcome [data-how="${id}"]`); await page.waitForSelector('#guide'); for (let i = 2; i < 6; i++) { await at(`guide ${id} ${i}`); if (!await page.$('[data-guide-next]')) break; await page.click('[data-guide-next]'); await wait(page, 100); } await page.click('[data-guide-skip]'); await page.waitForSelector('.welcome'); }
  await page.click('#btn-settings'); await wait(page, 300); await at('réglages vides');
  const file = (name, buf) => [{ name, buf: typeof buf === 'string' ? Buffer.from(buf) : buf }], zip = (name, ...L) => [{ name, buf: makeZip(L) }];
  const CAS = {
    'neuf archives': nine(), 'Instagram en HTML': [If.igHtmlOnly()], 'Snapchat en HTML': [Sf.snapHtmlOnly()], 'TikTok en TXT': [Tf.tiktokTxtOnly()], 'Facebook en HTML': [Mf.metaHtml()], 'Messenger en HTML': [Mf.messengerHtml()], 'autre Snapchat': [Sf.snapOtherAccount()], 'autre TikTok': [Tf.tiktokExport1('quelquun')], 'autre Facebook': [Mf.otherAccount()], 'Messenger chiffré': [Mf.e2eeZip()],
    'bombe annoncée': [X.bombs().annoncee], 'bombe cachée': [X.bombs().menteuse], 'fichiers superposés': [X.bombs().superposee], 'chemins piégés': [X.traversal()], 'clés piégées': [X.protoZip()], 'sans rapport': zip('vacances.zip', ['photo.jpg', 'xx'], ['note.txt', 'bonjour']), 'texte': file('liste.txt', 'bonjour'), 'vide': file('vide.zip', ''), 'coupé': file('instagram-coupe.zip', If.exportA().buf.subarray(0, 4000)),
    'Takeout sans YouTube': zip('takeout.zip', ['Takeout/archive_browser.html', '<html></html>']), 'historique vide': zip('takeout-a.zip', ['Takeout/YouTube and YouTube Music/history/watch-history.json', '']), 'JSON coupé': file('watch-history.json', '{"a":1'), 'JSON faux': file('chat_history.json', 'pas du json'), 'compte neuf': emptied([If.exportA()]),
    'Netflix vide': zip('netflix-report.zip', ['CONTENT_INTERACTION/ViewingActivity.csv', 'Profile Name,Start Time,Duration,Attributes,Title,Supplemental Video Type,Device Type,Bookmark,Latest Bookmark,Country\n']), 'Netflix sans tableaux': zip('netflix-report.zip', ['ACCOUNT/AccountDetails.csv', 'a,b\n1,2\n']), 'liste rapide': [Nf.quick([['Dark : Saison 1 : Secrets', Date.UTC(2026, 3, 2)], ['Le Film', Date.UTC(2026, 3, 3)]])], 'liste sans date': file('NetflixViewingHistory.csv', 'Title,Date\n"X","pas une date"\n'),
    'vieux Facebook': [Mf.metaOld()], 'Facebook plus récent': [Mf.metaLater()], 'copie générique': [Mf.genericOnly()], 'deuxième TikTok': [Tf.tiktokExport2()],
    'WhatsApp sans discussion': file('_chat.txt', 'bonjour'), 'WhatsApp sans texte': zip('WhatsApp Chat with Lea.zip', ['IMG-20240312-WA0001.jpg', 'xx']), 'WhatsApp, annonces seules': file('WhatsApp Chat with Lea.txt', '12/03/2024, 14:00 - Messages and calls are end-to-end encrypted.\n'), 'WhatsApp, dates impossibles': file('WhatsApp Chat with Lea.txt', '99/99/2024, 14:00 - Lea: a\n99/99/2024, 14:01 - Bob: b\n'), 'WhatsApp, ordre douteux': file('WhatsApp Chat with Lea.txt', '05/03/2024, 14:00 - Lea: a\n05/03/2024, 14:01 - Bob: b\n'),
    'autre Discord': [Df.archive(Df.world(), { user: { id: Df.THEO.id, username: 'theo_x' } })], 'Discord sans rien de coché': zip('package.zip', ['LISEZMOI.txt', 'Bienvenue'], ['Messages/index.json', '{}']), 'Discord abîmé': zip('package.zip', ['Compte/user.json', '{"id":'], ['Messages/index.json', 'x'], ['Serveurs/index.json', '[1'])
  };
  for (const [nom, L] of Object.entries(CAS)) refus[nom] = await importEN(page, L.map(f => (typeof f === 'string' ? f : save(f))), s => at(nom + s));
  // Sauvegarde, puis restaurations : bonnes, coupée, fausse, piégée, avec mot de passe
  await settings(page); const dl = async () => { const [d] = await Promise.all([page.waitForEvent('download'), page.click('.modal .btn.pri')]), p = join(B.work, d.suggestedFilename()); await d.saveAs(p); await B.idle(page); await wait(page, 400); return p; };
  await page.click('[data-act="backup"]'); await page.waitForSelector('.modal'); await at('sauvegarder'); const bk = await dl(); await at('sauvegarde faite');
  const rest = async (nom, f, pw) => { await page.evaluate(() => { document.querySelector('#toast').innerHTML = ''; }); await page.setInputFiles('#restore-file', f); await page.waitForFunction(() => document.querySelector('.modal-wrap') || document.querySelector('#toast').textContent, null, { timeout: B.LONG }); await wait(page, 300); await at(nom); if (pw) { await page.fill('.modal input', pw); await page.click('.modal .btn.pri'); await wait(page, 2500); await at(nom + ' (réponse)'); } for (let i = 0; i < 3 && (await page.$('.modal-wrap')); i++) { await page.locator('.modal-wrap .btn').last().click(); await wait(page, 300); } await B.idle(page).catch(async e => { await shot(page, 'bloque'); throw e; }); };
  const put = (n, b) => { const p = join(B.work, n); writeFileSync(p, b); return p; }, buf = readFileSync(bk), off = Buffer.from(buf); off[off.length >> 1] ^= 255;
  await rest('aperçu', bk); for (const v of ['2.0.0', '5.0.0', '5.5.0']) await rest('aperçu ' + v, join(CUR, 'tests/sauvegardes', `miroir-${v}.miroir`)); await rest('coupée', put('c.miroir', buf.subarray(0, buf.length >> 1))); await rest('fausse', put('f.miroir', 'bonjour')); await rest('abîmée', put('a.miroir', off)); await rest('trop gonflée', put('b.miroir', X.backupBomb())); await rest('piégée', put('e.miroir', X.evilBackup()));
  await page.click('[data-act="backup"]'); await page.waitForSelector('.modal'); for (const i of await page.$$('.modal input[type="password"]')) await i.fill('un mot de passe'); await page.click('.modal .btn.pri'); await wait(page, 300); await at('mot de passe, encore'); await page.fill('.modal input', 'un mot de passe'); const pw = await dl(); await rest('protégée', pw, 'faux'); await rest('protégée, bon mot', pw, 'un mot de passe');
  // Le code
  await settings(page); await page.click('[data-act="pin-on"]'); await page.waitForSelector('.pin'); await at('code'); const type = async c => { await page.keyboard.type(c); await page.keyboard.press('Enter'); await wait(page, 300); await at('code ' + c); }; await type('4207'); await type('4208'); await page.click('[data-act="pin-on"]'); await page.waitForSelector('.pin'); await type('4207'); await type('4207'); await page.waitForSelector('.pin', { state: 'detached' }); await at('code posé'); await page.reload(); await page.waitForSelector('.pin'); for (let i = 0; i < 6; i++) await type('1111');
  const bad = fuite(all, (await page.evaluate(() => '')) + JSON.stringify(refus), /\.(?:zip|txt|json|csv|miroir)\b|^\w+ (?:HTML|TXT)$|quelqu|robin|^https:/); if (bad.length) console.log(bad.join('\n'));
  if (process.env.MIROIR_TXT) writeFileSync(process.env.MIROIR_TXT, JSON.stringify(refus, null, 1));
  check(`anglais : entrée, neuf guides, ${Object.keys(CAS).length} imports (${Object.keys(CAS).length - 7} archives refusées ou abîmées), sauvegarde, 12 restaurations et code ; aucun texte hors du dictionnaire`, () => { assert.ok(all.size > 40, all.size); assert.deepEqual(bad, []); });
  await ctx.close();
}

/* ================= 4. Images à partager, en anglais ================= */
if (part('4')) {
  const spy = () => { const P = CanvasRenderingContext2D.prototype, ft = P.fillText, rr = P.roundRect; window.__txt = []; window.__box = [];
    P.fillText = function (t, x, y) { if (this.canvas.width === 1080) { const m = this.getTransform(), w = this.measureText(t).width * m.a, X = m.a * x + m.e, Y = m.d * y + m.f, fs = parseFloat(this.font.match(/([\d.]+)px/)[1]) * m.a, a = this.textAlign, l = a === 'right' ? X - w : a === 'center' ? X - w / 2 : X; window.__txt.push({ t, l, r: l + w, b: Y + fs * 0.06, u: Y - fs * 0.74, fs: Math.round(fs) }); } return ft.apply(this, arguments); };
    P.roundRect = function (x, y, w, h) { if (this.canvas.width === 1080 && w > 200 && h > 100 && this.getTransform().a === 1) window.__box.push([x, y, x + w, y + h]); return rr.apply(this, arguments); }; };
  const { ctx, page } = await open({ w: 412, init: spy }), bad = [], words = new Map(); await importFiles(page, nine()); await english(page); const db = (await raw(page)).toLowerCase();
  const both = async nom => { for (const f of ['carre', 'story']) {
    await page.evaluate(() => { window.__txt = []; window.__box = []; }); await page.click(`.sheet.on [data-cfmt="${f}"]`); await page.waitForSelector(`.sheet.on .yearimg.${f}`); await wait(page, 120);
    const r = await page.evaluate(() => { const T = window.__txt, B = window.__box, W = 1080, H = [...document.querySelectorAll('.yearimg')].pop().naturalHeight, out = [];
      for (const t of T) { if (t.l < 40 || t.r > W - 40 || t.u < 40 || t.b > H - 24) out.push('hors de l\'image : ' + t.t); if (t.fs < 22 && !/^z$/i.test(t.t)) out.push(`trop petit (${t.fs}) : ${t.t}`); const c = B.find(b => t.l >= b[0] - 1 && t.l <= b[2] && (t.u + t.b) / 2 > b[1] && (t.u + t.b) / 2 < b[3]); if (c && (t.r > c[2] - 14 || t.b > c[3] - 14 || t.u < c[1] + 14)) out.push('sort de sa carte : ' + t.t); }
      for (let i = 0; i < T.length; i++) for (let j = i + 1; j < T.length; j++) { const a = T[i], b = T[j]; if (a.t !== b.t && a.l < b.r - 1 && b.l < a.r - 1 && a.u < b.b - 1 && b.u < a.b - 1) out.push(`« ${a.t} » sur « ${b.t} »`); } return { out, texts: T.map(t => t.t), alt: [...document.querySelectorAll('.yearimg')].pop().alt }; });
    bad.push(...r.out.map(x => `${nom} ${f} : ${x}`)); for (const t of [...r.texts, r.alt]) if (!words.has(t)) words.set(t, `${nom} ${f}`); if (f === 'story' || /resume/.test(nom)) await page.locator('.sheet.on .yearimg').screenshot({ path: join(B.SHOTS, `560-image-${nom}-${f}.png`) });
  } };
  let k = 0; for (const p of PLATS) { await plat(page, p); await page.click('#main [data-act="resume-img"]'); await page.waitForSelector('.sheet.on .yearimg'); await both('resume-' + p); k++; await closeSheets(page); }
  await plat(page, 'youtube'); await page.click('#main [data-act="bilan-img"]'); await page.waitForSelector('.sheet.on .yearimg'); await both('bilan'); k++; await closeSheets(page);
  const SHARE = { instagram: '[data-act="anec-share"]' }; let facts = 0;
  for (const p of PLATS) { await plat(page, p); await go(page, 'anecdotes'); const next = '#main [data-act="anec-next"], #main [data-yanec="next"], #main [data-scanec="next"], #main [data-ttanec="next"], #main [data-fbanec="next"], #main [data-msanec="next"], #main [data-waanec="next"], #main [data-nfanec="next"], #main [data-dcanec="next"]', share = next.replaceAll('"next"', '"share"').replace('anec-next', 'anec-share'); if (!await page.$(share)) continue; for (let i = 0; i < 6; i++) { await page.locator(share).first().click(); await page.waitForSelector('.sheet.on .yearimg'); await both(`anecdote-${p}-${i}`); facts++; await closeSheets(page); if (!await page.$(next)) break; await page.locator(next).first().click(); await wait(page, 120); } }
  const leak = [...words].filter(([t]) => FR.test(t) && !db.includes(t.toLowerCase().replace(/^[“"]|[”".,]+$/g, ''))).map(([t, n]) => `${n} : ${t}`); if (bad.length || leak.length) console.log([...new Set(bad)].slice(0, 40).join('\n'), '\n' + leak.join('\n'));
  check(`images en anglais : ${k} résumés et bilans, ${facts} anecdotes, dans les deux formats ; aucun texte coupé, serré ni posé sur un autre`, () => { assert.ok(facts >= 20, facts); assert.deepEqual([...new Set(bad)], []); });
  check('images en anglais : pas un mot de français, description pour lecteur d\'écran comprise', () => assert.deepEqual(leak, []));
  await ctx.close();
}

/* ================= 5. Et l'inverse : aucun anglais dans l'appli en français ================= */
if (part('5')) {
  const { ctx, page } = await open({ w: 412 }), all = new Map(); await importFiles(page, nine()); await fouille(page, B, collect(all, page)); const db = (await raw(page)).toLowerCase();
  const values = new Set([...EN].filter(([k, v]) => k !== v && !EN.has(v) && /[a-z]{4}/i.test(v)).map(([, v]) => v.replace(/\s+/g, ' ').trim())), ANG = /(?<!\p{L})(?:the|your|you|with|from|of|not|is|are|this|that|these|they|and|for|friends?|followers?|days?|years?|views?|searches|chats?|sent|received|unknown|other|add|purchase)(?!\p{L})/iu;
  const bad = [...all].filter(([t]) => values.has(t) || (ANG.test(t) && !db.includes(t.toLowerCase().slice(0, 60)))).map(([t, n]) => `${n} : ${t}`); if (bad.length) console.log(bad.join('\n'));
  check('français : les mêmes écrans, sans une phrase d\'anglais venue de Miroir', () => assert.deepEqual(bad.filter(t => !/connect-src|English|Language|Netflix (?:à|demandait)|match$/.test(t)), [])); await ctx.close();
}

/* ================= 6. Lisibilité en anglais ================= */
// Libellé de Miroir abrégé par des points de suspension, ou nombre coupé en deux au milieu d'un mot (« 10h 53 / m »)
const coupe = (page, nom) => page.evaluate(nom => {
  const out = [], r = document.createRange();
  for (const e of document.querySelectorAll('#nav .lab')) if ((r.selectNodeContents(e), r.getBoundingClientRect().width) > e.getBoundingClientRect().width + 0.05) out.push(`${nom} : onglet abrégé « ${e.textContent} »`);
  for (const e of document.querySelectorAll('.sheet.on .drow .when')) if (e.scrollWidth > e.clientWidth) out.push(`${nom} : heure trop large « ${e.textContent} »`);
  for (const e of document.querySelectorAll('#main .tile .v.vt, #main .tile .l, #main .tile .d')) if (!e.querySelector('.pii') && e.getClientRects().length && e.scrollHeight > e.clientHeight + 2 && getComputedStyle(e).overflow === 'hidden') out.push(`${nom} : abrégé « ${e.textContent} »`);
  for (const b of document.querySelectorAll('#main .kv b')) for (const t of b.childNodes) if (t.nodeType === 3) for (const m of t.data.matchAll(/[^\s\u00a0]+/g)) { r.setStart(t, m.index); r.setEnd(t, m.index + m[0].length); if (r.getClientRects().length > 1) out.push(`${nom} : coupé « ${b.textContent} »`); }
  return out;
}, nom);
if (part('6')) {
  for (const th of ['dark', 'light', 'retro']) {
    const { ctx, page } = await open({ w: 360, h: 740 }), low = [], out = []; let k = 0; await importFiles(page, nine()); await english(page); if (th === 'retro') await page.evaluate(() => localStorage.setItem('miroir-theme', 'retro')); else await B.setTheme(page, th); await page.reload(); await page.waitForSelector('#main .hero'); if (th === 'retro') await page.evaluate(() => document.documentElement.classList.contains('retro') || document.documentElement.classList.add('retro'));
    const at = async nom => { k++; await page.evaluate(() => document.querySelectorAll('#main details').forEach(d => { d.open = true; })); low.push(...await lowText(page, nom)); out.push(...await wide(page, nom), ...await coupe(page, nom)); await page.evaluate(() => document.querySelectorAll('#main details').forEach(d => { d.open = false; })); };
    for (const p of PLATS) { await plat(page, p); for (const v of VIEWS) { await go(page, v); await at(`${p}-${v}`); if (process.argv[2] && th !== 'retro') await shot(page, `${th}-${p}-${v}`); } } await plat(page, 'netflix'); await go(page, 'activite'); await page.locator('#main [data-nfday]').first().click(); await page.waitForSelector('.sheet.on .drow'); out.push(...await coupe(page, 'netflix-journee')); await closeSheets(page); await settings(page); await at('reglages'); await shot(page, `${th}-reglages`);
    const pills = await page.$$eval('#settings .chips.jump .chip, .chips.jump .chip', L => L.map(b => { const r = b.getBoundingClientRect(); return [b.textContent, r.left >= 0 && r.right <= innerWidth, b.scrollWidth <= b.clientWidth + 1]; })); if (low.length || out.length) console.log([...new Set(low)].slice(0, 30).join('\n'), out.join('\n'));
    check(`anglais, ${({ dark: 'sombre', light: 'clair', retro: 'terminal vert' })[th]}, 360 px : ${k} écrans, chaque texte à 4,5 de contraste au moins, rien ne dépasse ; les quatre pastilles des Réglages tiennent`, () => { assert.deepEqual([...new Set(low)], []); assert.deepEqual(out, []); assert.ok(pills.length >= 4 && pills.every(p => p[1] && p[2]), JSON.stringify(pills)); });
    await ctx.close();
  }
}
/* ================= 7. Archives exportées en anglais ================= */
if (part('7')) {
  const { ctx, page } = await open({ w: 412 }), said = await importEN(page, nineEN().map(save)), db = await raw(page);
  check('archives d\'un compte en anglais : les neuf plateformes importées sans une erreur, aucune étiquette privée en base', () => { assert.doesNotMatch(said, /illisible|abîmé|refus/i, said); for (const v of Object.values(PRIVATE_EN)) assert.ok(!db.includes(v), v); });
  const words = {}, note = {}; for (const [p, act] of [['instagram', 'activite'], ['snapchat', 'anecdotes'], ['snapchat', 'activite'], ['snapchat', 'accueil'], ['snapchat', 'relations'], ['facebook', 'anecdotes']]) { await plat(page, p); await go(page, act); await page.evaluate(() => document.querySelectorAll('#main details').forEach(d => { d.open = true; })); const w = await page.$$eval('#main .words', L => L.map(e => e.innerText).join(' ')), t = await page.$$eval('#main .note-lx', L => L.map(e => e.innerText).join(' ')); words[p] = (words[p] || '') + ' ' + w; note[p] = (note[p] || '') + t; }
  if (process.env.MIROIR_VOIR) console.log(words, note);
  check('en français : centres d\'intérêt de Snapchat et de Facebook traduits, marque laissée telle quelle, note discrète', () => {
    for (const t of ['Alimentation', 'LEGO']) assert.ok(words.snapchat.includes(t), t + ' : ' + words.snapchat); for (const t of ['Food & Drink', 'Video Gamers']) assert.ok(!words.snapchat.includes(t), t); assert.match(note.snapchat, /./); assert.match(words.facebook, /Cuisine/); assert.match(words.facebook, /Randonnée/); assert.doesNotMatch(words.facebook, /Cooking|Hiking/); });
  // Recherche : le mot de l'archive ou sa traduction
  const find = async (p, q) => { await plat(page, p); await page.click('#btn-search'); await page.waitForSelector('.sheet.on input[type="search"]'); await page.fill('.sheet.on input[type="search"]', q); await wait(page, 900); const t = await page.innerText('.sheet.on'); await closeSheets(page); return t; };
  const found = {}; for (const q of ['Hiking', 'randonnée', 'RANDONNEE', 'cooking', 'cuisine']) found[q] = await find('facebook', q); if (process.env.MIROIR_VOIR) console.log(found);
  check('recherche dans Facebook : « Hiking » ou « randonnée », le même centre d\'intérêt, accents et majuscules indifférents', () => { for (const q of ['Hiking', 'randonnée', 'RANDONNEE']) assert.match(found[q], /Randonnée/, q); for (const q of ['cooking', 'cuisine']) assert.match(found[q], /Cuisine/, q); });
  // Les mêmes archives, l'appli en anglais : aucun mot français
  await english(page); const all = new Map(); await fouille(page, B, collect(all, page)); const low = db.toLowerCase(), leak = [...all].filter(([t]) => FR.test(t) && !low.includes(t.toLowerCase().replace(/^[“"]|[”".,…]+$/g, '').slice(0, 40)) && !/Français/.test(t)).map(([t, n]) => `${n} : ${t}`); if (leak.length) console.log(leak.slice(0, 40).join('\n'));
  const raw2 = await raw(page), nu = t => { const o = JSON.parse(t); o.kv = o.kv.filter(r => !/^(platform|sasSeen|plat|rawdate)/.test(r.k)); return JSON.stringify(o); };
  check('appli en anglais sur ces archives : aucune phrase française ; et rien n\'a été écrit en base par l\'affichage', () => { assert.deepEqual(leak, []); assert.equal(nu(raw2), nu(db)); });
  await ctx.close();
}
await B.end('5.6.0');
