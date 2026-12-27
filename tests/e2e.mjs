// Test de bout en bout dans Chromium (Playwright), chaîne complète des versions :
//  1. import des exports synthétiques avec la V2 d'origine, plus un lien manuel et une étiquette ;
//  2. même base ouverte avec la 3.0 (migration + réimport, qui crée les faux éléments connus) ;
//  3. même base ouverte avec la version de travail → migration 3.0 → 3.0.1 (nettoyage) ;
//  4. réimport → structures réelles lues, aucun doublon, relations, collisions, journaux par chemin ;
//  5. annuaire, validation en lot, cartes de l'onglet Données ; 6. installation neuve ; 7. versions mélangées ;
//  8. base remplie par la 3.0.1 (deux instantanés) ouverte avec la version de travail, SANS réimport :
//     historique, fiche personne, comparaison des comptes, rapport et structure copiés sans fuite ; puis 3e instantané ;
//  9. base remplie par la 3.1 ouverte avec la version de travail, SANS réimport : mode avancé, diagnostic, rapport moins zélé,
//     bilan annuel, étiquettes, code de verrouillage (écran, erreurs, sortie de l'appli, sauvegarde sans code, code oublié) ;
// 10. base remplie par la 3.2 ouverte avec la version de travail : statistiques de messages recalculées sur place (sans réimport),
//     mots filtrés, recherche filtrée avec contexte, dynamique, records, époques, horloge, fiche personne.
//  6 (4.1). guide de démarrage sur base vide, jamais sur base remplie ;
// 10 bis (4.1). même base ouverte d'abord avec la 4.0, puis avec la version de travail : nouveau recalcul local (mots système écartés),
//     recherche par mot entier, sans accents, « contient », orthographe approchante.
// 10 ter (5.0). même base ouverte avec la 4.0, puis la 4.1, puis la version de travail : passage au multi-plateformes
//     sans réimport ni recalcul (schéma 5, base v4), données Instagram intactes ;
// 12 (5.0). YouTube et YouTube Music sur cette même base : import d'un Takeout réaliste en deux parties (faux médias ignorés),
//     puis d'un watch-history.json seul (sans doublon), archive Snapchat refusée poliment, sélecteur de plateforme,
//     filtres Vidéo / Musique / Les deux, fiches artiste et chaîne, « Ce jour-là », activité, anecdotes cliquables et image,
//     recherche globale, « Voir les X autres › », mode discret, Instagram intact après la bascule.
// 13 (5.1). Snapchat sur cette même base : deux exports qui se recouvrent (le second en deux parties), réimport sans doublon,
//     ancienne forme en fichier seul, archive HTML seule et archive d'un autre compte refusées avec la marche à suivre, TikTok
//     annoncé (JSON et TXT), accueil, amis (classement, séries, sans retour, liste, groupes, historique), fiche, discussion,
//     activité (lieux des Souvenirs), « Ce jour-là », anecdotes et image, recherche, mode discret, effacement et sauvegarde.
//     5.1.1 : séries d'échanges (journée basculant à 4 h), pseudo renommé (piste horaire, association et dissociation, à la
//     main), base de la 5.1.0 recalculée au lancement sans réimport, association gardée par la sauvegarde.
// 14 (5.1). Base remplie par la 5.0 (Instagram et YouTube) ouverte avec la 5.1 : base v5 sans réimport ni recalcul.
// 15 (5.1). YouTube avec l'historique en HTML (format par défaut de Google), comme l'amie : lu, puis précisé par le JSON
//     sans doublon, et une page au fuseau faux recalée sur les données déjà là.
// 16 (5.1.2). Base remplie par la 5.1.1 (Instagram et Snapchat, Score Snap lu 456 780 au lieu de 45 678) ouverte avec la 5.1.2 :
//     sas d'entrée une seule fois, recalcul sans réimport (Score Snap, séries, « sans retour »), barre du bas toujours à l'écran
//     (après migration, après recalcul, et quand la page devient plus haute que l'écran), grand chiffre de l'accueil (sans reflet depuis la 5.4.0).
// 17 (5.1.2). Exports de comptes réglés en anglais : Instagram (libellés « Owner », « Username », « Brand partner »…) lu comme
//     le français, puis le même compte réimporté en français sans doublon d'activité ; Takeout YouTube en anglais (dossiers,
//     en-têtes, « Watched », pages web aux dates anglaises) ; aucun import existant ne change.
// 18 (5.2). Base remplie par la 5.1.2 (Instagram, YouTube, Snapchat) ouverte avec la 5.2.0 : base v6 sans réimport ni recalcul,
//     rien de perdu ; puis TikTok : ZIP JSON complet, export plus récent en fichier JSON seul (fusion sans doublon), ancien export
//     réimporté (rien de remplacé), archive TXT et autre compte refusés ; aucun champ sensible dans la base ; accueil (bornes
//     réelles, jamais de temps regardé), activité et hors TikTok, messages et vidéos aimées, réseau, recherche, mode discret,
//     effacement puis restauration par la sauvegarde.
// 19 (5.2.1). Base remplie par la 5.2.0 avec TikTok seul (aucun rappel de sauvegarde : le défaut corrigé) ouverte avec la 5.2.1 :
//     sans réimport ni recalcul, rappel visible, puis éteint par une sauvegarde et rallumé 91 jours après, sur les 4 accueils ;
//     libellés TikTok en français, « 1 session » au singulier ; bilan en image : chaque texte dessiné est intercepté et doit
//     être un libellé connu, un nombre ou une date ; vraies périodes, signature, mêmes totaux que le bilan d'Instagram,
//     plateformes à retirer, PNG 1080 × 1920 (story) téléchargé ou donné au partage du téléphone.
// 20 (5.2.2). Base remplie par la 5.2.1 ouverte avec la 5.2.2, sans réimport ni recalcul ; stockage durable demandé au démarrage,
//     sans erreur s'il est absent, refusé ou sans réponse ; alerte de format (ZIP et page HTML, TXT, sélection mélangée) : base
//     identique avant et après ; constats présents avec de gros chiffres, absents avec de petits, sans nom ni débordement ;
//     partage natif, copie en repli, QR code relu depuis l'image affichée, tout en mode avion et sans requête hors du site.
// 21 (5.2.3). Sécurité, sauvegardes figées, parties manquantes, rapport anonyme, clins d'œil : tests/e2e-523.mjs (variable MIROIR_522 : dossier de la 5.2.2).
// 22 (5.3.0). Facebook et Messenger, base 5.2.3 ouverte telle quelle, sauvegardes figées comparées à la 5.2.3 : tests/e2e-530.mjs (variable MIROIR_523 : dossier de la 5.2.3).
// 23 (5.3.1). Thème clair, dépôt de fichiers, code de Miroir refusé, clins d'œil : tests/e2e-531.mjs (variable MIROIR_530 : dossier de la 5.3.0).
// 24 (5.4.0). Refonte : chiffres et boutons comparés à la 5.3.1, contrastes dans les deux thèmes, geste du sélecteur : tests/e2e-540.mjs.
// 25 (5.4.1). Les 42 secrets, images à partager, premier lancement, aperçu de restauration, archives abîmées : tests/e2e-541.mjs.
// Depuis la 5.2.3, chaque version a sa propre suite (21 à 25, puis 5.5.0 à 5.7.1) : tests/tout.mjs les lance toutes, avec celle-ci.
// Douze parties indépendantes depuis la 5.7.1 (MIROIR_PARTIES=ab : seulement celles-là) : a, 1 à 7 ; b, 8 ; c, 9 ;
// d, 10, 12 et 13, sur la même base ; e, 14 ; f, 15 ; g, 16 ; h, 17 ; i, 18 ; j, 19 ; k, 20 ; l, 11. tests/tout.mjs les lance en même temps.
// Lancement : node tests/e2e.mjs <dossier V2> <dossier 3.0> <dossier 3.0.1> <dossier 3.1> <dossier 3.2> <dossier 4.0> <dossier 4.1> <dossier 5.0> <dossier 5.1.1> <dossier 5.1.2> <dossier 5.2.0> <dossier 5.2.1> [dossier des captures]
import { readFileSync, writeFileSync, mkdtempSync, mkdirSync, existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import assert from 'node:assert/strict';
import { exportA, exportB, exportA0, exportA3, exportE, exportQuips, igHtmlOnly, ANNUAIRE, EXPECT } from './fixtures.mjs';
import { readQR, readSVG } from './qr-decode.mjs';
import { ytTakeout, ytWatchOnly, ytTakeoutHtml, ytTakeoutEN, ytHtmlEN } from './fixtures-yt.mjs';
import { makeZip } from './zip.mjs';
import { snapExports, snapOldChat, snapHtmlOnly, snapOtherAccount, tiktokArchives } from './fixtures-snap.mjs';
import { tiktokExport1, tiktokExport2, tiktokTxtOnly, TT_EXPECT, SENSITIVE } from './fixtures-tt.mjs';
import { chromium } from './navigateur.mjs';
import { serve } from './serveur.mjs';
import { guideVu } from './page.mjs';

const CUR = resolve(new URL('..', import.meta.url).pathname);
const V2 = resolve(process.argv[2] || ''), V30 = resolve(process.argv[3] || ''), V301 = resolve(process.argv[4] || ''), V31 = resolve(process.argv[5] || ''), V32 = resolve(process.argv[6] || ''), V40 = resolve(process.argv[7] || ''), V41 = resolve(process.argv[8] || ''), V50 = resolve(process.argv[9] || ''), V511 = resolve(process.argv[10] || ''), V512 = resolve(process.argv[11] || ''), V520 = resolve(process.argv[12] || ''), V521 = resolve(process.argv[13] || '');
const SHOTS = process.argv[14] || join(tmpdir(), 'miroir-shots');
const CURV = readFileSync(join(CUR, 'app.js'), 'utf8').match(/APP_VERSION = '([^']+)'/)[1];
for (const d of [V2, V30, V301, V31, V32, V40, V41, V50, V511, V512, V520, V521]) if (!existsSync(join(d, 'engine.js'))) { console.error('Usage : node tests/e2e.mjs <dossier V2> <dossier 3.0> <dossier 3.0.1> <dossier 3.1> <dossier 3.2> <dossier 4.0> <dossier 4.1> <dossier 5.0> <dossier 5.1.1> <dossier 5.1.2> <dossier 5.2.0> <dossier 5.2.1> [captures]'); process.exit(2); }
mkdirSync(SHOTS, { recursive: true });

const work = mkdtempSync(join(tmpdir(), 'miroir-e2e-'));
const A = exportA(), B = exportB();
const zipA = join(work, A.name), zipB = join(work, B.name), dirFile = join(work, 'annuaire-instagram.json');
const E1 = exportE(), zipE = join(work, E1.name);
writeFileSync(zipE, E1.buf);
writeFileSync(zipA, A.buf); writeFileSync(zipB, B.buf); writeFileSync(dirFile, JSON.stringify(ANNUAIRE, null, 1));

const srv = await serve({ root: V2 }), URL0 = srv.url;

const errors = [];
// 5.1.2 : le sas d'entrée (vie privée) est déjà « vu » dans les contextes de test, sauf où il est lui-même vérifié (sas: true)
const skipSas = ctx => ctx.addInitScript(() => { try { localStorage.setItem('miroir-sas', 'test'); } catch (_) { /* ignoré */ } });
async function open(profile, o = {}) {
  const ctx = await chromium.launchPersistentContext(profile, { locale: 'fr-FR', serviceWorkers: 'block', acceptDownloads: true, viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, colorScheme: 'dark' });
  if (!o.sas) await skipSas(ctx);
  const page = ctx.pages()[0] || await ctx.newPage();
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  return { ctx, page };
}
// 5.3 : la base passe en v7 avec six magasins de plus (Facebook, Messenger), 5.5 : en v8 avec cinq autres (Netflix), 5.7 : en v9 avec trois autres (WhatsApp), 5.8 : en v10 avec cinq autres (Discord), vides tant que rien
// n'y est importé. Pour comparer à une base d'avant : ces magasins doivent exister et être vides, et tout le reste être identique.
const NEW53 = ['fba', 'fbn', 'fbacc', 'msm', 'msc', 'msacc', 'nfw', 'nfs', 'nfr', 'nfl', 'nfacc', 'wam', 'wac', 'waacc', 'dcm', 'dcc', 'dcg', 'dch', 'dcacc'];
const sans53 = o => {
  const x = { ...o };
  if (o.stores) { assert.deepEqual([o.version, o.n53, NEW53.every(s => o.stores.includes(s))], [10, 0, true]); x.version = 6; x.stores = o.stores.filter(s => !NEW53.includes(s)); } else for (const s of NEW53) { assert.equal(o[s], '[]', s); delete x[s]; }
  return x;
};
async function dump(page) {
  return page.evaluate(async () => {
    const db = await new Promise((res, rej) => { const r = indexedDB.open('miroir'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
    const all = s => new Promise((res, rej) => { if (!db.objectStoreNames.contains(s)) return res([]); const q = db.transaction(s).objectStore(s).getAll(); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); });
    const o = { version: db.version, stores: [...db.objectStoreNames] };
    o.n53 = (await Promise.all(['fba', 'fbn', 'fbacc', 'msm', 'msc', 'msacc', 'nfw', 'nfs', 'nfr', 'nfl', 'nfacc', 'wam', 'wac', 'waacc', 'dcm', 'dcc', 'dcg', 'dch', 'dcacc'].map(all))).flat().length;
    o.accounts = await all('accounts');
    o.act = (await all('act')).map(r => ({ a: r.a, id: r.id, k: r.k, u: r.u, ts: r.ts, h: r.h || '' }));
    o.ev = (await all('ev')).map(r => ({ a: r.a, f: r.f, id: r.id, ts: r.ts }));
    o.msg = (await all('msg')).length;
    o.convs = (await all('convs')).map(c => ({ a: c.a, c: c.c, slug: c.slug, conf: c.conf || null, au: c.au || null, st: c.st || null, group: !!c.group, small: !!c.small, n: c.n }));
    o.links = await all('links'); o.tags = await all('tags');
    o.rels = (await all('rels')).map(r => ({ s: r.s, c: r.c, u: r.u }));
    o.imports = (await all('imports')).map(i => ({ id: i.id, acc: i.acc, at: i.at, moved: i.moved, added: i.added }));
    o.kv = Object.fromEntries((await all('kv')).filter(r => !/^(corpus|agg|known|rawdate|ytagg|ytcorpus|scagg|sccorpus|ttagg|ttcorpus)\|/.test(r.k)).map(r => [r.k, r.v]));
    // YouTube (5.0) : compteurs et clés, jamais tout le contenu
    o.ytw = (await all('ytw')).map(r => ({ tm: r.tm, h: r.h, k: r.k, m: r.m, g: r.g || 0, ad: r.ad || 0, t: r.t, x: r.x || 0 }));
    o.yts = (await all('yts')).length; o.ytc = (await all('ytc')).map(r => r.id); o.ytacc = await all('ytacc');
    o.inv = (await all('inv')).map(r => ({ s: r.s, p: r.p, kind: r.kind, count: r.count, rd: r.rd || null, skel: !!r.skel, labs: !!r.labs, raw: r.raw }));
    // Snapchat (5.1) : compteurs, genres, clés des Souvenirs (jamais de lien de téléchargement), listes d'amis datées
    const scm = await all('scm');
    o.scm = scm.length; o.scmMsg = scm.filter(r => !['X', 'E', 'Z', 'C'].includes(r.t)).length; o.scmText = scm.filter(r => r.x).length;
    o.scs = (await all('scs')).length; const mem = await all('scmem'); o.scmem = mem.length; o.scmemKeys = [...new Set(mem.flatMap(r => Object.keys(r)))].sort();
    o.scfr = (await all('scfr')).map(r => ({ date: r.date, n: (r.F || []).length })); o.scacc = (await all('scacc')).map(a => ({ user: a.user, name: a.name, imports: (a.imports || []).length }));
    o.dir = await all('dir');
    // TikTok (5.2) : compteurs par genre, messages, listes du réseau datées, compte
    const tta = await all('tta');
    o.tta = tta.reduce((m, r) => ((m[r.k] = (m[r.k] || 0) + 1), m), {}); o.ttm = (await all('ttm')).length;
    o.ttn = (await all('ttn')).map(r => ({ date: r.date, F: r.F ? r.F.length : null, G: r.G ? r.G.length : null, B: r.B ? r.B.length : null })); o.ttacc = (await all('ttacc')).map(a => ({ user: a.user, imports: (a.imports || []).length }));
    o.ttPosts = tta.filter(r => r.k === 'P').map(r => r.l).sort((x, y) => x - y);
    db.close();
    return o;
  });
}
const toastWait = (page, re, ms = 60000) => page.waitForFunction(r => new RegExp(r).test((document.querySelector('#toast') || {}).textContent || ''), re.source, { timeout: ms });
async function importZips(page, files) {
  // Versions d'avant la 4.0 : onglet Imports ; depuis : bouton Réglages
  await page.click((await page.$('#btn-settings')) ? '#btn-settings' : '#nav button[data-v="imports"]');
  await page.evaluate(() => { const t = document.querySelector('#toast'); if (t) t.innerHTML = ''; }); // le message de l'import précédent ne compte pas : le suivant tournerait encore
  await page.setInputFiles('#file', files);
  await page.waitForSelector('[data-go]', { timeout: 30000 });
  await page.click('[data-go]');
  await toastWait(page, /Import terminé|Import interrompu/);
  const t = await page.textContent('#toast');
  assert.ok(/Import terminé/.test(t), 'import : ' + t);
}
const byAcc = (list, a) => list.filter(r => r.a === a);
const countKinds = list => list.reduce((m, r) => ((m[r.k] = (m[r.k] || 0) + 1), m), {});
// Inventaire du dernier import d'un compte pour un fichier
function latestInv(d, acc, end) {
  const imp = d.imports.filter(i => i.acc === acc).sort((x, y) => y.at - x.at)[0];
  return d.inv.find(r => r.s === imp.id && r.p.endsWith(end));
}
const check = (name, fn) => { fn(); console.log('ok', name); };
// Texte d'une zone, explications dépliées (depuis la 5.4.0, beaucoup sont repliées sous une question) ; l'écran est rendu comme il était
const fullText = (page, sel = '#main') => page.evaluate(s => { const e = document.querySelector(s), D = [...e.querySelectorAll('details:not([open])')]; D.forEach(d => { d.open = true; }); const t = e.innerText; D.forEach(d => { d.open = false; }); return t; }, sel);
const setKV = (page, k, v) => page.evaluate(async ([k, v]) => {
  const db = await new Promise(r => { const q = indexedDB.open('miroir'); q.onsuccess = () => r(q.result); });
  await new Promise(r => { const t = db.transaction('kv', 'readwrite'); t.objectStore('kv').put({ k, v }); t.oncomplete = r; });
  db.close();
}, [k, v]);

let ctx, page;
const part = k => !process.env.MIROIR_PARTIES || process.env.MIROIR_PARTIES.includes(k);

/* ---------- Pièces communes à plusieurs parties ---------- */
const A0 = exportA0(), A3 = exportA3();
const zipA0 = join(work, A0.name), zipA3 = join(work, A3.name);
writeFileSync(zipA0, A0.buf); writeFileSync(zipA3, A3.buf);
const sheetText = () => page.evaluate(() => { const s = [...document.querySelectorAll('.sheet')].pop(); return s ? s.innerText : ''; });
const closeSheet = async () => { await page.goBack().catch(() => {}); await page.waitForTimeout(400); };
const pngOf = async (sel = '[data-act="anec-share"]') => {
  await page.click(sel); await page.waitForSelector('.sheet.on .yearimg'); await page.click('.sheet.on [data-cfmt="carre"]'); await page.waitForSelector('.sheet.on .yearimg.carre'); await page.waitForTimeout(350);
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('.sheet.on [data-csave]')]);
  await page.evaluate(() => document.querySelector('.sheet.on [data-close]').click()); await page.waitForTimeout(400);
  return { name: dl.suggestedFilename(), buf: readFileSync(await dl.path()) };
};
const pxStats = buf => page.evaluate(async b64 => {
  const u8 = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
  const bmp = await createImageBitmap(new Blob([u8], { type: 'image/png' }));
  const cv = new OffscreenCanvas(bmp.width, bmp.height), c = cv.getContext('2d');
  c.drawImage(bmp, 0, 0);
  const d = c.getImageData(0, 0, bmp.width, bmp.height).data;
  let white = 0, violet = 0;
  for (let i = 0; i < d.length; i += 4) { if (d[i] > 225 && d[i + 1] > 225 && d[i + 2] > 225) white++; if (d[i] > 140 && d[i + 2] > 220 && d[i + 1] < 150) violet++; }
  return { w: bmp.width, h: bmp.height, corner: [d[0], d[1], d[2]], white, violet };
}, buf.toString('base64'));
const TK = ytTakeout(new Date(2026, 11, 20, 12));
const ytFiles = TK.parts.map(p => { const f = join(work, p.name); writeFileSync(f, p.buf); return f; });
const importAny = async (files, re = /Import terminé/) => {
  await page.click('#btn-settings');
  await page.evaluate(() => { document.querySelector('#toast').innerHTML = ''; }); // le message de l'import précédent ne compte pas
  await page.setInputFiles('#file', files);
  await page.waitForFunction(() => /Import terminé|Import interrompu|Rien n'a été importé|Import annulé/.test(document.querySelector('#toast').textContent) || document.querySelector('.sheet.fmt-alert.on'), null, { timeout: 120000 });
  await page.waitForFunction(() => document.querySelector('#iprog').classList.contains('hidden'));
  // 5.2.2 : archive au mauvais format, dite par une alerte plein écran (à la place du message en bas de l'écran)
  if (await page.$('.sheet.fmt-alert.on')) {
    const al = await page.innerText('.sheet.fmt-alert');
    await page.click('.sheet.fmt-alert [data-fmt-stop]'); await page.waitForFunction(() => !document.querySelector('.sheet.fmt-alert'));
    assert.ok(re.test(al), 'alerte : ' + al);
    return al + '\n' + (await page.innerText('#import-card'));
  }
  const t = await page.textContent('#toast');
  assert.ok(re.test(t), 'import : ' + t);
  return page.innerText('#import-card');
};
const labs = () => page.$$eval('#nav .lab', e => e.map(x => x.textContent));
const sws = () => page.$$eval('#switch button', e => e.map(x => x.textContent));
const nf = x => new Intl.NumberFormat('fr-FR').format(x).replace(/\u202f/g, '\u00a0'); // comme l'appli : une espace qui se voit même en grand
const SX = snapExports(new Date(2026, 11, 20, 12)), SXE = SX.EXPECT;
const scDir = join(work, 'snap'); mkdirSync(join(scDir, 'ancien'), { recursive: true });
const sc1 = join(scDir, SX.exp1.name); writeFileSync(sc1, SX.exp1.buf);
const big = t => +String(t).replace(/\D/g, '');

/* ---------- 1. V2 d'origine ---------- */
if (part('a')) {
const profile = mkdtempSync(join(tmpdir(), 'miroir-profile-'));
({ ctx, page } = await open(profile));
await page.goto(URL0);
await page.waitForSelector('[data-act="pick"]');
await importZips(page, [zipA, zipB]);
const d2 = await dump(page);
const emmaConv = d2.convs.find(c => c.a === 'test_public' && c.slug === 'emma');
await page.evaluate(async ([k]) => {
  const db = await new Promise(r => { const q = indexedDB.open('miroir'); q.onsuccess = () => r(q.result); });
  await new Promise(r => { const t = db.transaction(['links', 'tags'], 'readwrite'); t.objectStore('links').put({ k, u: 'emma.m1' }); t.objectStore('tags').put({ k: 'test_public|bob_b', acc: 'test_public', u: 'bob_b', tag: 'keep' }); t.oncomplete = r; });
  db.close();
}, ['test_public|' + emmaConv.c]);
check('V2 : comportement d\'origine reproduit', () => {
  assert.equal(byAcc(d2.act, 'test_public').length, EXPECT.actA_v2);
  assert.equal(byAcc(d2.act, 'test_prive').length, EXPECT.actB);
  const kA = countKinds(byAcc(d2.act, 'test_public'));
  assert.equal(kA.saved || 0, 0); assert.equal(kA.story_like, 1);
  assert.equal(d2.accounts.find(x => x.u === 'test_public').name, 'Robin Threads');
});
const v2ids = new Set(d2.act.map(r => r.a + '|' + r.id));
await ctx.close();

/* ---------- 2. La 3.0 (telle que fusionnée dans main) ---------- */
await srv.sert({ root: V30 });
({ ctx, page } = await open(profile));
await page.goto(URL0);
await toastWait(page, /mises à jour pour la V3|Mise à jour impossible/, 90000);
await importZips(page, [zipA, zipB]);
const d30 = await dump(page);
check('3.0 : défauts connus reproduits (sans pseudo, faux éléments du compte privé)', () => {
  assert.equal(byAcc(d30.act, 'test_public').length, EXPECT.actA_v30);
  assert.equal(byAcc(d30.act, 'test_prive').length, EXPECT.actB_v30);
  const anon = byAcc(d30.act, 'test_public').filter(r => !r.u).reduce((m, r) => ((m[r.k] = (m[r.k] || 0) + 1), m), {});
  assert.deepEqual(anon, EXPECT.anonA_v30);
  assert.ok(d30.act.some(r => r.a === 'test_prive' && !r.ts && /\|0\|#n\d+$/.test(r.id)));
});
await setKV(page, 'dirInBackup', true); // l'état constaté sur ton téléphone
const v30ids = new Set(d30.act.filter(r => r.ts || !/\|0\|#n\d+$/.test(r.id)).map(r => r.a + '|' + r.id));
await ctx.close();

/* ---------- 3. Version de travail : migration 3.0 → version courante (nettoyage de la 3.0.1) ---------- */
await srv.sert({ root: CUR });
({ ctx, page } = await open(profile));
await page.goto(URL0);
await toastWait(page, /Données mises à jour \(\d+\.\d+\.\d+\)|Mise à jour impossible/, 90000);
const mtoast = await page.textContent('#toast');
const d3m = await dump(page);
check('migration 3.0 → 3.0.1 : faux éléments retirés, rien d\'autre ne bouge', () => {
  assert.match(mtoast, /6 faux éléments retirés/);
  assert.equal(d3m.kv.schema, 5);
  assert.equal(byAcc(d3m.act, 'test_prive').length, EXPECT.actB);
  assert.equal(byAcc(d3m.act, 'test_public').length, EXPECT.actA_v30);
  assert.equal(d3m.kv.dirInBackup, false);
  assert.deepEqual(d3m.links.map(l => l.u), ['emma.m1']);
  assert.equal(d3m.tags.length, 1);
  assert.equal(d3m.msg, d2.msg);
});

/* ---------- 4. Réimport avec la 3.0.1 ---------- */
await importZips(page, [zipA, zipB]);
const d3 = await dump(page);
const actA = byAcc(d3.act, 'test_public');
check('réimport : structures réelles lues (Propriétaire › Nom de profil), aucun doublon', () => {
  assert.equal(actA.length, EXPECT.actA_v301, 'activité A');
  assert.deepEqual(countKinds(actA), EXPECT.actA);
  assert.deepEqual(actA.filter(r => !r.u).reduce((m, r) => ((m[r.k] = (m[r.k] || 0) + 1), m), {}), EXPECT.anonA);
  for (const [sc, u] of Object.entries(EXPECT.owners)) { const r = actA.find(x => x.h.includes(sc)); assert.ok(r, sc); assert.equal(r.u, u, sc); }
  assert.ok(actA.filter(r => r.k === 'story' && r.h === '' && r.u === 'bob_b').length >= 2, 'sondages au format réel');
  for (const k of v2ids) assert.ok(d3.act.some(r => r.a + '|' + r.id === k), 'empreinte V2 perdue : ' + k);
  for (const k of v30ids) assert.ok(d3.act.some(r => r.a + '|' + r.id === k), 'empreinte 3.0 perdue : ' + k);
  assert.equal(d3.msg, d2.msg);
});
check('élément unique : 1 curseur émoji et 1 réaction au lieu de 4 et 2', () => {
  const B3 = byAcc(d3.act, 'test_prive');
  assert.equal(B3.length, EXPECT.actB_v301);
  assert.ok(B3.some(r => r.k === 'story' && r.u === 'hugo_h' && r.ts));
  assert.equal(latestInv(d3, 'test_prive', 'emoji_sliders.json').count, 1);
});
check('commentaires aimés : collision gardée, doublon exact écarté', () => {
  const lc = latestInv(d3, 'test_public', 'liked_comments.json');
  assert.equal(lc.rd.coll, 1); assert.equal(lc.rd.dup, 1); assert.equal(lc.rd.kept, 8);
});
check('relations sans emballage : amis proches, bloqués, demandes, désabonnés, favoris', () => {
  const snapA = d3.rels.filter(r => r.s.startsWith('test_public|'));
  const has = (c, u) => snapA.some(r => r.c === c && r.u === u);
  assert.ok(has('close', 'alice_a') && has('close', 'bob_b'));
  assert.ok(has('blocked', 'troll_t') && has('req_sent', 'star_s') && has('unfollowed', 'ex_ami') && has('favorites', 'alice_a'));
  const evA = byAcc(d3.ev, 'test_public');
  assert.equal(evA.filter(e => /^(close_friends|blocked_profiles|pending_follow_requests|recently_unfollowed_profiles|profiles_you've_favorited)$/.test(e.f)).length, 0);
  const imp = d3.imports.filter(i => i.acc === 'test_public').sort((x, y) => y.at - x.at)[0];
  assert.equal(imp.moved, 6);
  assert.ok(imp.added.ev >= 0);
});
check('journaux : statistiques séparées de tes stories, dates rangées dans les médias', () => {
  const evA = byAcc(d3.ev, 'test_public'), f = x => evA.filter(e => e.f === x).length;
  assert.equal(f('stories'), 2); assert.equal(f('insights/stories'), 2); assert.equal(f('posts_1'), 3);
  assert.ok(evA.filter(e => e.f === 'posts_1').every(e => e.ts > 0));
  assert.equal(latestInv(d3, 'test_public', 'advertisers_using_your_activity_or_information.json').count, 5);
  assert.equal(latestInv(d3, 'test_public', 'other_categories_used_to_reach_you.json').count, 3);
  const imp = d3.imports.filter(i => i.acc === 'test_public').sort((x, y) => y.at - x.at)[0];
  for (const r of d3.inv.filter(x => x.s === imp.id && x.rd && x.kind === 'act')) assert.equal(r.rd.kept + (r.rd.dup || 0), r.count, r.p);
});

/* ---------- 5. Annuaire (Réglages), validation en lot, « Ce qu'Instagram sait » (Activité) ---------- */
await page.click('#btn-settings');
await page.waitForSelector('#dir-card');
await page.setInputFiles('#dir-file', dirFile);
await page.waitForSelector('.modal .btn.pri');
await page.click('.modal .btn.pri');
await toastWait(page, /Annuaire importé/);
const d4 = await dump(page);
check('annuaire : liens attendus, exclu des sauvegardes par défaut', () => {
  for (const [acc, exp] of Object.entries(EXPECT.links)) for (const [slug, [st, au]] of Object.entries(exp)) {
    const c = d4.convs.find(x => x.a === acc && x.slug === slug);
    assert.ok(c, acc + ' ' + slug);
    assert.deepEqual([c.st || c.conf, c.au], [st, au], acc + ' / ' + slug);
  }
  assert.equal(d4.kv.dirInBackup, false);
});
const dirText = await page.evaluate(() => document.querySelector('#dir-card').innerText);
await page.click('[data-back]');
await page.click('#switch button[data-acc="test_public"]');
await page.click('#nav button[data-v="activite"]');
await page.click('[data-atab="sait"]');
await page.waitForSelector('#sait');
await page.waitForTimeout(400);
const dataText = (await page.evaluate(() => document.querySelector('#main').innerText)) + '\n' + dirText;
check('onglet Données : annonceurs, pubs vues, contacts, interrupteur de l\'annuaire', () => {
  assert.match(dataText, /4 annonceurs te ciblent/);
  assert.match(dataText, /2 annonceurs différents/);
  assert.match(dataText, /Marque Alpha/);
  assert.match(dataText, /3 contacts synchronisés/);
  assert.match(dataText, /Actuellement : exclu/);
});
for (let y = 0, i = 0; i < 8; y += 700, i++) {
  await page.evaluate(v => { document.querySelector('#main').scrollTop = v; }, y);
  await page.waitForTimeout(120);
  await page.screenshot({ path: join(SHOTS, `10-donnees-${i}.png`) });
}
await page.evaluate(() => { document.querySelector('#main').scrollTop = 0; });
await page.click('[data-act="adv"]');
await page.waitForTimeout(400);
await page.screenshot({ path: join(SHOTS, '11-annonceurs.png') });
await page.goBack().catch(() => {}); await page.waitForTimeout(400);
await page.click('[data-atab="msg"]');
await page.waitForSelector('[data-act="batch"]');
await page.click('[data-act="batch"]');
await page.waitForSelector('.brow');
await page.waitForTimeout(300);
await page.screenshot({ path: join(SHOTS, '12-validation-en-lot.png') });
const rows = await page.$$eval('.brow', els => els.map(e => [e.innerText, e.querySelector('input').checked]));
check('validation en lot : noms identiques pré-cochés, noms simplifiés non', () => {
  assert.equal(rows.length, 2, JSON.stringify(rows));
  assert.ok(rows.some(([t, c]) => /lea\.dpt/.test(t) && c));
  assert.ok(rows.some(([t, c]) => /thomas_x/.test(t) && !c));
});
await page.click('[data-b="go"]');
await page.waitForSelector('[data-b="undo"]');
const d5 = await dump(page);
check('validation en lot : seuls les liens cochés sont enregistrés', () => {
  assert.ok(d5.links.some(l => l.u === 'lea.dpt'));
  assert.ok(!d5.links.some(l => l.u === 'thomas_x'));
});
await page.click('[data-b="undo"]');
await page.waitForTimeout(500);
const d6 = await dump(page);
check('validation en lot : « Annuler » retire les liens validés', () => assert.ok(!d6.links.some(l => l.u === 'lea.dpt')));
await page.goBack().catch(() => {}); await page.waitForTimeout(400);
await page.click('#nav button[data-v="relations"]');
await page.waitForTimeout(400);
const chips = await page.$$eval('#rcats .chip', els => els.map(e => e.textContent));
check('onglet Relations : nouvelles catégories visibles', () => {
  for (const c of ['Amis proches', 'Bloqués', 'Demandes envoyées', 'Désabonnés récemment', 'Favoris']) assert.ok(chips.some(t => t.startsWith(c)), c + ' / ' + chips.join(', '));
});
await page.screenshot({ path: join(SHOTS, '13-relations.png') });
await page.click('#nav button[data-v="accueil"]');
await page.waitForTimeout(300);
await page.screenshot({ path: join(SHOTS, '14-accueil.png') });
await ctx.close();

/* ---------- 6. Installation neuve ---------- */
const fresh = mkdtempSync(join(tmpdir(), 'miroir-fresh-'));
({ ctx, page } = await open(fresh));
await page.goto(URL0);
// 4.1 : guide de démarrage au premier lancement (base vide), 4 écrans, puis import direct
await page.waitForSelector('#guide [data-step="1"]');
const guide = [];
for (let i = 1; i <= 4; i++) {
  guide.push(await page.evaluate(() => {
    const g = document.querySelector('#guide'), sk = g.querySelector('[data-guide-skip]'), meta = g.querySelector('[data-guide-meta]'), r = sk.getBoundingClientRect();
    return { step: g.querySelector('.g-body').dataset.step, text: g.innerText.replace(/[\u00a0\u202f]/g, ' '), skip: r.top >= 0 && r.bottom <= innerHeight && getComputedStyle(sk).visibility === 'visible', href: meta ? meta.href : '', target: meta ? meta.target : '' };
  }));
  if (i === 2) await page.screenshot({ path: join(SHOTS, '50-guide-archive.png') });
  if (i < 4) await page.click('[data-guide-next]');
}
await page.screenshot({ path: join(SHOTS, '51-guide-import.png') });
const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.click('[data-guide-import]')]);
await chooser.setFiles([zipA, zipB]);
await page.waitForSelector('[data-go]', { timeout: 30000 });
await page.click('[data-go]');
await toastWait(page, /Import terminé|Import interrompu/);
const guideGone = !(await page.$('#guide'));
const f1 = await dump(page);
check('guide : au premier lancement sur base vide, 4 écrans, « Passer » toujours visible, lien Meta, import direct', () => {
  assert.deepEqual(guide.map(x => x.step), ['1', '2', '3', '4']);
  assert.ok(guide.every(x => x.skip));
  assert.match(guide[0].text, /rien ne quitte l'appareil/);
  assert.equal(guide[1].href, 'https://accountscenter.instagram.com/info_and_permissions/dyi/'); assert.equal(guide[1].target, '_blank');
  assert.match(guide[2].text, /Format : JSON/); assert.match(guide[2].text, /Pas HTML/); assert.match(guide[2].text, /Depuis toujours/);
  assert.match(guide[3].text, /Importer mon archive/);
  assert.ok(guideGone); assert.ok(f1.kv.guideSeen);
});
await page.reload();
await page.waitForSelector('#switch button');
await page.waitForTimeout(600);
const guideAgain = !!(await page.$('#guide'));
await page.click('#btn-settings');
await page.click('[data-act="guide"]');
await page.waitForSelector('#guide [data-step="1"]');
await page.click('[data-guide-skip]');
const guideClosed = !(await page.$('#guide'));
check('guide : jamais imposé sur une base remplie, à revoir depuis Réglages › Guide de démarrage', () => { assert.ok(!guideAgain); assert.ok(guideClosed); });
check('installation neuve : mêmes éléments que la chaîne V2 → 3.0 → 3.0.1', () => {
  assert.equal(f1.kv.schema, 5);
  assert.deepEqual(new Set(f1.act.map(r => r.a + '|' + r.id + '|' + r.u)), new Set(d3.act.map(r => r.a + '|' + r.id + '|' + r.u)));
});
await ctx.close();

/* ---------- 7. Interface et moteur de versions différentes ---------- */
await srv.sert({ swap: { '/engine.js': V30 } });
({ ctx, page } = await open(mkdtempSync(join(tmpdir(), 'miroir-mix-'))));
await page.goto(URL0);
await page.waitForTimeout(800);
const mixText = await page.evaluate(() => document.querySelector('#main').innerText);
check('versions mélangées : détectées, aucune migration lancée', () => assert.match(mixText, /Mise à jour incomplète/));
await ctx.close();
}

/* ---------- 8. 3.0.1 → version de travail, sans réimport ---------- */
if (part('b')) {
await srv.sert({ swap: null });
const prof8 = mkdtempSync(join(tmpdir(), 'miroir-31-'));
await srv.sert({ root: V301 });
({ ctx, page } = await open(prof8));
await page.goto(URL0);
await page.waitForSelector('[data-act="pick"]');
await importZips(page, [zipA0, zipA, zipB]);
const b8 = await dump(page);
const storedMeta = await page.evaluate(async () => {
  const db = await new Promise(r => { const q = indexedDB.open('miroir'); q.onsuccess = () => r(q.result); });
  const all = await new Promise(r => { const q = db.transaction('inv').objectStore('inv').getAll(); q.onsuccess = () => r(q.result); });
  db.close();
  return JSON.stringify(all.filter(f => f.p.endsWith('meta_account.json')).map(f => [f.skel, f.labs]));
});
check('3.0.1 : le rapport enregistré contient bien les fuites signalées (point de départ)', () => {
  assert.ok(EXPECT.secrets.test(storedMeta), storedMeta.slice(0, 300));
  assert.equal(b8.rels.filter(r => r.s.startsWith('test_public|') && r.c === 'followers').length, 14);
});
await ctx.close();

await srv.sert({ root: CUR });
({ ctx, page } = await open(prof8));
await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: URL0.replace(/\/$/, '') });
await page.goto(URL0);
await page.waitForSelector('#switch button');
await page.waitForTimeout(900);
const toast8 = await page.textContent('#toast');
const a8 = await dump(page);
check('3.0.1 → 3.1 : aucune migration, aucun réimport demandé, données intactes', () => {
  assert.ok(!/mises à jour|Mise à jour impossible|incomplète/.test(toast8), toast8);
  assert.equal(a8.kv.schema, 5);
  assert.equal(a8.act.length, b8.act.length); assert.equal(a8.rels.length, b8.rels.length);
  assert.equal(a8.msg, b8.msg); assert.equal(a8.imports.length, b8.imports.length); assert.equal(a8.ev.length, b8.ev.length);
});
await page.click('#switch button[data-acc="test_public"]');
await page.waitForSelector('#growth svg');
await page.waitForTimeout(300);
const dots8 = await page.$$eval('#growth svg circle[r="4"]', els => els.length);
const home8 = await fullText(page);
check('accueil : vraie courbe avec un point exact par instantané', () => {
  assert.equal(dots8, 2);
  assert.match(home8, /Tes abonnés au fil du temps/);
  assert.match(home8, /2 instantanés/);
});
await page.screenshot({ path: join(SHOTS, '20-accueil-courbe.png') });
await page.click('[data-act="hist"]');
await page.waitForSelector('.sheet #hchart svg');
await page.waitForTimeout(400);
let ht8 = await sheetText();
check('historique : deux instantanés, départs et abonnements retirés', () => {
  assert.match(ht8, /2 instantanés, du 1 juin 2026 au 1 déc\. 2026/);
  assert.match(ht8, /Abonnés partis · 2/); assert.match(ht8, /@paul_p/); assert.match(ht8, /@zoe_z/);
  assert.match(ht8, /Nouveaux abonnés · 0/);
  assert.match(ht8, /Abonnements retirés · 1/); assert.match(ht8, /@old_follow/);
  assert.match(ht8, /Désabonné entre le 1 juin 2026 et le 1 déc\. 2026/);
});
await page.screenshot({ path: join(SHOTS, '21-historique.png') });
await page.click('.sheet [data-hacc="test_prive"]');
await page.waitForSelector('.sheet #hchart svg');
const one8 = await sheetText();
check('historique d\'un compte à un seul instantané : courbe minimale, explication honnête', () => {
  assert.match(one8, /Un seul instantané, le 20 nov\. 2026/);
  assert.match(one8, /Il faut au moins deux instantanés/);
  assert.match(one8, /Désabonné le|Aucun désabonnement connu/);
});
await page.screenshot({ path: join(SHOTS, '21-historique-un-instantane.png') });
await page.click('.sheet [data-hacc="test_public"]');
await page.waitForSelector('.sheet #hchart svg');
await page.waitForTimeout(200);
await page.evaluate(() => { const s = [...document.querySelectorAll('.sheet')].pop(); s.querySelector('.body').scrollTop = 900; });
await page.waitForTimeout(200);
await page.screenshot({ path: join(SHOTS, '22-historique-comparer.png') });
await page.click('.sheet [data-u="zoe_z"]');
await page.waitForTimeout(700);
const zoe = await sheetText();
check('fiche personne : période de présence et départ entre deux instantanés', () => {
  assert.match(zoe, /Périodes/);
  assert.match(zoe, /Te suivait : depuis le .+ → fin entre le 1 juin 2026 et le 1 déc\. 2026/);
});
await page.screenshot({ path: join(SHOTS, '23-fiche-periodes.png') });
await closeSheet(); await closeSheet();

// Rapport copié et structure copiée : aucune donnée, sans réimport
await page.click('#btn-settings');
await page.waitForSelector('[data-act="advanced-on"]'); // outils techniques rangés dans le mode avancé (Réglages)
await page.click('[data-act="advanced-on"]');
await page.waitForSelector('[data-act="report"]');
await page.waitForTimeout(400);
const data8 = await page.evaluate(() => document.querySelector('#main').innerText);
check('titres : Threads en français, deux fichiers distincts', () => {
  assert.match(data8, /Threads : demandes d'abonnement reçues/);
  assert.match(data8, /Tes publications · fichier posts\.json/);
  assert.match(data8, /Tes publications · partie 1/);
  assert.ok(!/follow requests you/.test(data8));
});
await page.click('[data-act="report"]');
await page.waitForSelector('[data-act="copy-report"]');
await page.click('[data-act="copy-report"]');
await page.waitForTimeout(300);
const rep8 = await page.evaluate(() => navigator.clipboard.readText());
check('rapport copié : aucun identifiant, nom, pseudo ni domaine perso', () => {
  assert.ok(rep8.length > 500 && /meta_account\.json/.test(rep8), rep8.slice(0, 200));
  const m = rep8.match(EXPECT.secrets);
  assert.ok(!m, 'fuite : ' + (m && m[0]));
  assert.match(rep8, /Services partagés › ‹identifiant›/);
  assert.match(rep8, /lien externe/);
  assert.match(rep8, /Propriétaire › Nom de profil/);
});
writeFileSync(join(SHOTS, 'rapport-copie.txt'), rep8);
await closeSheet();
await page.evaluate(() => document.querySelector('[data-raw$="meta_account.json"]').click()); // fichier rangé dans un dossier replié
await page.waitForTimeout(400);
await page.evaluate(() => [...document.querySelectorAll('.sheet')].pop().querySelector('[data-act="copy-skel"]').click());
await page.waitForTimeout(300);
const skel8 = await page.evaluate(() => navigator.clipboard.readText());
check('structure copiée depuis le fichier : libellés-données masqués', () => {
  assert.ok(/Services partagés/.test(skel8), skel8);
  assert.ok(!EXPECT.secrets.test(skel8), skel8);
});
await closeSheet();

// Comparaison des deux comptes
await page.click('#nav button[data-v="accueil"]');
await page.click('#switch button[data-acc="all"]');
await page.waitForSelector('[data-act="compare"]');
const homeAll = await page.evaluate(() => document.querySelector('#main').innerText);
check('accueil « Les deux » : recouvrement des abonnés et abonnements', () => {
  assert.match(homeAll, /Tes deux comptes comparés/);
  assert.match(homeAll, /Seulement Public\s*4/); assert.match(homeAll, /Les deux\s*2/); assert.match(homeAll, /Seulement Privé\s*1/);
});
await page.screenshot({ path: join(SHOTS, '24-accueil-deux.png') });
await page.click('[data-act="compare"]');
await page.waitForSelector('.sheet #cmp-m svg');
await page.waitForTimeout(400);
const cmp8 = await sheetText();
check('comparaison : relations, usage, cercles, profils publicitaires', () => {
  for (const t of ['Relations', 'Usage', 'Cercles', 'Profils publicitaires', 'Likes donnés', 'Mois par mois']) assert.ok(cmp8.includes(t), t);
  assert.match(cmp8, /Annonceurs qui te ciblent/);
});
await page.screenshot({ path: join(SHOTS, '25-comparaison.png') });
await page.evaluate(() => document.querySelector('.sheet #cmp-m').scrollIntoView({ block: 'center' }));
await page.waitForTimeout(250);
{
  const bb = await page.locator('.sheet #cmp-m svg').boundingBox();
  await page.mouse.move(bb.x + bb.width * 0.3, bb.y + bb.height / 2);
  await page.waitForTimeout(150);
  const tipTxt = await page.textContent('.sheet #cmp-m .tip');
  check('graphique à deux séries : légende et info-bulle avec les deux comptes', () => {
    assert.match(tipTxt, /Public \d+ · Privé \d+/);
  });
  await page.screenshot({ path: join(SHOTS, '25-comparaison-graphe.png') });
}
for (const [y, i] of [[700, 1], [1500, 2], [2400, 3]]) {
  await page.evaluate(v => { [...document.querySelectorAll('.sheet')].pop().querySelector('.body').scrollTop = v; }, y);
  await page.waitForTimeout(200);
  await page.screenshot({ path: join(SHOTS, `25-comparaison-${i}.png`) });
}
await page.evaluate(() => [...document.querySelectorAll('.sheet')].pop().querySelector('[data-k="F:c"]').click());
await page.waitForTimeout(400);
const common = await sheetText();
check('comparaison : la liste des abonnés communs s\'ouvre', () => {
  assert.match(common, /2 comptes/); assert.match(common, /@alice_a/); assert.match(common, /@mathis\.k/);
});
await closeSheet(); await closeSheet();

// Troisième instantané, importé avec la 3.1
await importZips(page, [zipA3]);
await page.click('#nav button[data-v="accueil"]');
await page.click('#switch button[data-acc="test_public"]');
await page.waitForSelector('#growth svg');
await page.waitForTimeout(300);
await page.screenshot({ path: join(SHOTS, '26-accueil-3-instantanes.png') });
await page.click('[data-act="hist"]');
await page.waitForSelector('.sheet #hchart svg');
await page.waitForTimeout(400);
ht8 = await sheetText();
check('3e instantané : arrivée, retour, départ, aller-retour, désabonnement daté', () => {
  assert.match(ht8, /3 instantanés/);
  assert.match(ht8, /Nouveaux abonnés · 2/); assert.match(ht8, /@nina_n/);
  assert.match(ht8, /Abonnés partis · 1/); assert.match(ht8, /@lea\.dpt/);
  assert.match(ht8, /Partis puis revenus \(abonnés\) · 1/); assert.match(ht8, /De retour le 10 déc\. 2026/);
  assert.match(ht8, /Abonnements retirés · 1/); assert.match(ht8, /Désabonné le 7 déc\. 2026/);
});
await page.screenshot({ path: join(SHOTS, '27-historique-3.png') });
await page.click('.sheet [data-u="bob_b"]');
await page.waitForTimeout(700);
const bob = await sheetText();
check('fiche personne : deux périodes pour un aller-retour', () => {
  assert.match(bob, /Te suivait : depuis le .+ → fin entre le 1 déc\. 2026 et le 10 déc\. 2026/);
  assert.match(bob, /Te suit : depuis le 10 déc\. 2026 → toujours le cas le 15 déc\. 2026/);
});
await ctx.close();
}

/* ---------- 9. 3.1 → version de travail, sans réimport ---------- */
if (part('c')) {
const prof9 = mkdtempSync(join(tmpdir(), 'miroir-32-'));
await srv.sert({ root: V31 });
({ ctx, page } = await open(prof9));
await page.goto(URL0);
await page.waitForSelector('[data-act="pick"]');
await importZips(page, [zipA0, zipA, zipB]);
await page.evaluate(async () => {
  const db = await new Promise(r => { const q = indexedDB.open('miroir'); q.onsuccess = () => r(q.result); });
  const imps = await new Promise(r => { const q = db.transaction('imports').objectStore('imports').getAll(); q.onsuccess = () => r(q.result); });
  const old = imps.find(i => i.acc === 'test_public' && i.date === '2026-06-01');
  old.added = { act: 0, msg: 0, ev: -13 }; // ligne d'un import 3.0.0 (entrées déplacées)
  await new Promise(r => { const t = db.transaction(['imports', 'tags'], 'readwrite'); t.objectStore('imports').put(old); t.objectStore('tags').put({ k: 'test_public|alice_a', acc: 'test_public', u: 'alice_a', tag: 'keep' }); t.oncomplete = r; });
  db.close();
});
const b9 = await dump(page);
await ctx.close();

await srv.sert({ root: CUR });
({ ctx, page } = await open(prof9));
await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: URL0.replace(/\/$/, '') });
await page.goto(URL0);
await page.waitForSelector('#switch button');
await page.waitForTimeout(900);
const toast9 = await page.textContent('#toast');
const a9 = await dump(page);
check('3.1 → 3.2 : aucune migration, aucun réimport, étiquettes conservées', () => {
  assert.ok(!/mises à jour|Mise à jour impossible|incomplète/.test(toast9), toast9);
  assert.equal(a9.kv.schema, 5);
  assert.equal(a9.act.length, b9.act.length); assert.equal(a9.rels.length, b9.rels.length); assert.equal(a9.msg, b9.msg); assert.equal(a9.ev.length, b9.ev.length);
  assert.deepEqual(a9.tags, b9.tags);
});
await page.click('#btn-settings');
await page.waitForSelector('#settings-card');
const imp9 = await page.evaluate(() => document.querySelector('#main').textContent); // imports repliés : textContent
check('imports : signe réel pour une ligne 3.0.0, jamais « +- »', () => {
  assert.ok(!imp9.includes('+-'), imp9);
  assert.match(imp9, /−13 entrées d'historique \(rangées ailleurs\)/);
});
await page.screenshot({ path: join(SHOTS, '30-reglages.png') });

// Mode avancé
const plain9 = await page.evaluate(() => document.querySelector('#main').innerText);
await page.click('[data-back]');
await page.click('#nav button[data-v="activite"]');
await page.click('[data-atab="sait"]');
await page.waitForSelector('#sait');
const sait9 = await page.evaluate(() => document.querySelector('#main').innerText);
check('mode avancé désactivé : journaux bruts, fichiers et rapport rangés à part', () => {
  for (const t of ['Fichiers de cette archive', 'Journaux bruts', 'Rapport de lecture', 'Outils techniques']) assert.ok(!plain9.includes(t) && !sait9.includes(t), t);
  assert.match(plain9, /Activer le mode avancé/);
  assert.match(sait9, /annonceurs te ciblent/);
});
await page.click('#btn-settings');
await page.click('[data-advanced]');
await page.waitForSelector('#dbcount th');
const adv9 = await page.evaluate(() => document.querySelector('#main').innerText);
check('mode avancé activé : rapport, fichiers, journaux bruts et outils techniques', () => {
  for (const t of ['Fichiers de cette archive', 'Journaux bruts', 'Rapport de lecture', 'Outils techniques', 'Recalculer statistiques et liens', 'interactions']) assert.ok(adv9.includes(t), t);
  assert.ok(adv9.lastIndexOf('Outils techniques') > adv9.indexOf('Annuaire'), 'section avancée en bas des Réglages');
});
await page.evaluate(() => document.querySelector('#tools').scrollIntoView());
await page.screenshot({ path: join(SHOTS, '31-outils.png') });
await page.click('[data-act="diag"]');
await page.waitForTimeout(300);
const diag9 = await page.evaluate(() => navigator.clipboard.readText());
check('diagnostic copié : versions et nombres, aucun pseudo ni nom', () => {
  assert.match(diag9, /Miroir \d+\.\d+\.\d+ · moteur \d+\.\d+\.\d+ · schéma 5/);
  assert.match(diag9, /act \d+/);
  const m = diag9.match(/test_public|test_prive|alice_a|Robin|Emma/);
  assert.ok(!m, 'fuite : ' + (m && m[0]));
});
await page.click('[data-act="recalc"]');
await toastWait(page, /recalculés|impossible/);
const recalc9 = await page.textContent('#toast');
check('recalcul des statistiques et des liens', () => assert.match(recalc9, /Statistiques et liens recalculés/));
await page.waitForSelector('[data-act="report"]');
await page.click('[data-act="report"]');
await page.waitForSelector('[data-act="copy-report"]');
await page.click('[data-act="copy-report"]');
await page.waitForTimeout(300);
const rep9 = await page.evaluate(() => navigator.clipboard.readText());
check('rapport : clés techniques et libellés courants lisibles, données toujours masquées', () => {
  assert.match(rep9, /exif_data › scene_capture_type/);
  assert.match(rep9, /Mode test des publicités/);
  const m = rep9.match(EXPECT.secrets);
  assert.ok(!m, 'fuite : ' + (m && m[0]));
  assert.ok(!/‹pseudo ou domaine›/.test(rep9), 'clé technique masquée à tort');
});
writeFileSync(join(SHOTS, 'rapport-copie-3.2.txt'), rep9);
await closeSheet();

// Bilan annuel
const in2025 = r => r.ts && new Date(r.ts * 1000).getFullYear() === 2025;
const likes25 = a9.act.filter(r => r.a === 'test_public' && in2025(r) && (r.k === 'like' || r.k === 'like_c')).length;
await page.click('#nav button[data-v="accueil"]');
await page.click('#switch button[data-acc="test_public"]');
await page.waitForSelector('[data-act="bilan"]');
await page.click('[data-act="bilan"]');
await page.waitForSelector('.sheet #bil-m svg');
await page.waitForTimeout(300);
const bil9 = await sheetText();
check('bilan annuel : chiffres de l\'année, mois, rythme, personnes, mots', () => {
  assert.match(bil9, /Ton année 2025/);
  assert.match(bil9, new RegExp(likes25 + '\\s*likes donnés'));
  for (const t of ['Mois par mois', 'Ton rythme', 'Jour le plus actif', 'Les personnes de ton année', 'Conversation de l\'année', 'Nouveaux visages', 'Tes mots de l\'année']) assert.ok(bil9.includes(t), t);
});
await page.screenshot({ path: join(SHOTS, '32-bilan.png') });
await page.evaluate(() => { [...document.querySelectorAll('.sheet')].pop().querySelector('.body').scrollTop = 900; });
await page.waitForTimeout(200);
await page.screenshot({ path: join(SHOTS, '33-bilan-suite.png') });
await page.evaluate(() => [...document.querySelectorAll('.sheet')].pop().querySelector('[data-bcopy]').click());
await page.waitForTimeout(300);
const bilTxt = await page.evaluate(() => navigator.clipboard.readText());
check('bilan copié', () => { assert.match(bilTxt, /^Mon année 2025 sur Instagram \(Public\)/); assert.match(bilTxt, new RegExp('- ' + likes25 + ' likes donnés')); });
await closeSheet();

// Étiquettes
await page.click('#main [data-u="alice_a"]');
await page.waitForSelector('.sheet .labrow');
await page.click('.sheet [data-act="newlab"]');
await page.waitForSelector('#dlg-in');
await page.fill('#dlg-in', 'Famille');
await page.click('.modal .btn.pri');
await page.waitForSelector('.sheet .labrow .chip.lab.on');
await page.screenshot({ path: join(SHOTS, '34-etiquette-fiche.png') });
await closeSheet();
await page.click('#nav button[data-v="relations"]');
await page.click('#rcats [data-rcat="followers"]');
await page.click('[data-rtag^="lab:"]');
await page.waitForTimeout(300);
const lab9 = await page.evaluate(() => ({ n: document.querySelector('#rcount').textContent, rows: [...document.querySelectorAll('.vrow:not(.hidden) .t')].map(e => e.textContent) }));
check('étiquettes : posée depuis la fiche, filtre dans Relations', () => {
  assert.equal(lab9.n, '1 compte');
  assert.deepEqual(lab9.rows.map(t => t.trim()), ['Alice A']); // 4.0 : le vrai nom (conversation reliée) passe devant le pseudo
});
await page.screenshot({ path: join(SHOTS, '35-etiquette-relations.png') });
await page.click('[data-rtag="keep"]');
await page.waitForTimeout(200);
const keep9 = await page.textContent('#rcount');
check('étiquette « à garder » de la 3.1 toujours là', () => assert.equal(keep9, '1 compte'));
await page.click('[data-rtag="all"]');

// Code de verrouillage
await page.click('#btn-settings');
await page.click('[data-act="pin-on"]');
await page.waitForSelector('.pin');
await page.keyboard.type('1234');
await page.keyboard.press('Enter');
await page.waitForSelector('.pin .pin-dots i:nth-child(4)');
await page.waitForTimeout(150);
await page.keyboard.type('1234');
await toastWait(page, /Code activé/);
const lockKV = (await dump(page)).kv.lock;
check('code : seule une empreinte salée est enregistrée', () => {
  assert.ok(lockKV && lockKV.hash && lockKV.salt && lockKV.len === 4 && lockKV.delay === 60);
  assert.ok(!JSON.stringify(lockKV).includes('1234'));
});
await page.reload();
await page.waitForSelector('.pin');
await page.waitForTimeout(500);
const locked9 = await page.evaluate(() => ({ main: document.querySelector('#main').innerText, pin: document.querySelector('.pin').innerText }));
check('au lancement : écran de verrouillage, aucune donnée chargée derrière', () => {
  assert.match(locked9.pin, /Miroir est verrouillé/);
  assert.ok(!/test_public|alice_a|abonnés/.test(locked9.main), locked9.main);
});
await page.screenshot({ path: join(SHOTS, '36-verrouillage.png') });
await page.keyboard.type('0000');
await page.waitForFunction(() => /Code incorrect/.test((document.querySelector('.pin-err') || {}).textContent || ''));
await page.keyboard.type('1234');
await page.waitForSelector('#switch button');
await page.waitForFunction(() => !document.querySelector('.pin'));
check('mauvais code refusé, bon code accepté', () => assert.ok(true));
// Verrouillage en quittant l'appli (délai « immédiat »)
await page.click('#btn-settings');
await page.selectOption('[data-lockdelay]', '0');
await page.waitForTimeout(300);
const setVis = st => page.evaluate(v => { Object.defineProperty(document, 'visibilityState', { value: v, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }, st);
await setVis('hidden');
await page.waitForSelector('.pin');
await setVis('visible');
const back9 = await page.evaluate(() => getComputedStyle(document.querySelector('#main')).visibility);
check('en quittant l\'appli : verrouillée aussitôt, contenu masqué', () => assert.equal(back9, 'hidden'));
await page.keyboard.type('1234');
await page.waitForFunction(() => !document.querySelector('.pin'));
// Choisir un fichier ne verrouille pas
await page.evaluate(() => { document.querySelector('#file').addEventListener('click', e => e.preventDefault(), { once: true }); });
await page.click('[data-act="pick"]');
await setVis('hidden'); await setVis('visible');
await page.waitForTimeout(300);
const picking = await page.$('.pin');
check('le sélecteur de fichiers ne déclenche pas le verrouillage', () => assert.equal(picking, null));
// Sauvegarde : le code n'y est pas ; restaurée ici, le code reste
const dlP = page.waitForEvent('download');
await page.click('[data-act="backup"]');
await page.waitForSelector('.modal .btn.pri');
await page.click('.modal .btn.pri');
const dl = await dlP;
const bk = join(work, 'sauvegarde.miroir');
await dl.saveAs(bk);
await toastWait(page, /Sauvegarde enregistrée/);
const fresh9 = mkdtempSync(join(tmpdir(), 'miroir-restore-'));
const ctxR = await chromium.launchPersistentContext(fresh9, { locale: 'fr-FR', serviceWorkers: 'block', viewport: { width: 390, height: 844 } });
await skipSas(ctxR);
const pr = ctxR.pages()[0] || await ctxR.newPage();
pr.on('pageerror', e => errors.push(String(e)));
await pr.goto(URL0);
await pr.waitForSelector('[data-act="pick"]');
await pr.waitForSelector('#guide');
await pr.click('[data-guide-skip]');
await pr.click('#btn-settings');
await pr.setInputFiles('#restore-file', bk);
await pr.waitForSelector('.modal [data-i="0"]');
await pr.click('.modal [data-i="0"]');
await toastWait(pr, /Restauration terminée|impossible|incorrect/, 90000);
await pr.reload();
await pr.waitForSelector('#switch button');
const r9 = await dump(pr);
check('sauvegarde : étiquettes et réglages inclus, code de verrouillage exclu', () => {
  assert.ok(!r9.kv.lock, 'code dans la sauvegarde');
  assert.equal(r9.kv.labels.defs[0].name, 'Famille');
  assert.deepEqual([...r9.kv.labels.by.alice_a], [r9.kv.labels.defs[0].id]);
  assert.equal(r9.tags.length, 1);
});
await ctxR.close();
await page.click('#btn-settings');
await page.setInputFiles('#restore-file', bk);
await page.waitForSelector('.modal [data-i="0"]');
await page.click('.modal [data-i="0"]');
await toastWait(page, /Restauration terminée|impossible|incorrect/, 90000);
await page.reload();
await page.waitForSelector('.pin');
check('restauration sur ce téléphone : le code reste en place', () => assert.ok(true));
// Code oublié : tout effacer
await page.click('.pin [data-k="forgot"]');
await page.waitForSelector('.modal-wrap.over-lock [data-i="0"]');
await page.screenshot({ path: join(SHOTS, '37-code-oublie.png') });
await page.click('.modal-wrap.over-lock [data-i="0"]');
await page.waitForSelector('.modal-wrap.over-lock [data-i="0"]');
await page.click('.modal-wrap.over-lock [data-i="0"]');
await page.waitForSelector('.welcome', { timeout: 30000 });
const wiped = await dump(page);
check('code oublié : tout effacé, l\'appli repart de zéro', () => { assert.equal(wiped.accounts.length, 0); assert.ok(!wiped.kv.lock); });
await ctx.close();
}

/* ---------- 10. 3.2 → version de travail : analyse des messages recalculée sur place ---------- */
if (part('d')) {
const prof10 = mkdtempSync(join(tmpdir(), 'miroir-40-'));
await srv.sert({ root: V32 });
({ ctx, page } = await open(prof10));
await page.goto(URL0);
await page.waitForSelector('[data-act="pick"]');
await importZips(page, [zipA0, zipA, zipB, zipE]);
const b10 = await dump(page);
await ctx.close();
// 4.0 d'abord (le chemin réel 3.2 → 4.0 → 4.1), qui comptait encore « edited » parmi les mots
await srv.sert({ root: V40 });
({ ctx, page } = await open(prof10));
await page.goto(URL0);
await toastWait(page, /Statistiques de messages calculées|Calcul impossible/, 120000);
const words40 = await page.evaluate(async () => {
  const db = await new Promise(r => { const q = indexedDB.open('miroir'); q.onsuccess = () => r(q.result); });
  const v = await new Promise(r => { const q = db.transaction('kv').objectStore('kv').get('agg|test_public'); q.onsuccess = () => r(q.result.v); });
  db.close();
  return v.msg.wordsMine.map(w => w[0]);
});
await ctx.close();
// Puis la 4.1 (le chemin réel 4.0 → 4.1 → 5.0), qui recalcule encore ses statistiques de messages (mots système écartés)
await srv.sert({ root: V41 });
({ ctx, page } = await open(prof10));
await page.goto(URL0);
await toastWait(page, /Statistiques de messages calculées|Calcul impossible/, 120000);
const t41 = await page.textContent('#toast');
await page.waitForSelector('#switch button');
const b41 = await dump(page);
await ctx.close();
// Enfin la version de travail (5.0) : passage au multi-plateformes, sans réimport ni recalcul
await srv.sert({ root: CUR });
({ ctx, page } = await open(prof10));
await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: URL0.replace(/\/$/, '') });
await page.goto(URL0);
await toastWait(page, /Données mises à jour \(\d+\.\d+\.\d+\)|Mise à jour impossible/, 120000);
const t10 = await page.textContent('#toast');
await page.waitForTimeout(500);
const guide10 = !!(await page.$('#guide'));
await page.waitForSelector('#switch button');
const a10 = await dump(page);
const aggv = await page.evaluate(async () => {
  const db = await new Promise(r => { const q = indexedDB.open('miroir'); q.onsuccess = () => r(q.result); });
  const get = k => new Promise(r => { const q = db.transaction('kv').objectStore('kv').get(k); q.onsuccess = () => r(q.result && q.result.v); });
  const o = { v: await get('aggv|test_public'), deep: !!(await get('agg|test_public')).deep, words: (await get('agg|test_public')).msg.wordsMine.map(w => w[0]), me: !!(await get('corpus|test_public')).me };
  db.close();
  return o;
});
check('3.2 → 4.0 → 4.1 → version de travail : statistiques de messages recalculées sur place, rien réimporté', () => {
  assert.match(t41, /Statistiques de messages calculées/);
  assert.ok(!guide10, 'pas de guide sur une base remplie');
  assert.equal(aggv.v, 5); assert.ok(aggv.deep); assert.ok(aggv.me);
  assert.equal(a10.act.length, b10.act.length); assert.equal(a10.msg, b10.msg); assert.equal(a10.imports.length, b10.imports.length);
});
check('4.1 → 5.0 : passage au multi-plateformes sans réimport ni recalcul, Instagram intact', () => {
  assert.match(t10, /Données mises à jour \(5\.\d+\.\d+\)/);
  assert.equal(b41.kv.schema, 4); assert.equal(b41.version, 3);
  assert.equal(a10.kv.schema, 5); assert.equal(a10.version, 10); // 5.1 : base v5 (Snapchat) ; 5.2 : base v6 (TikTok) ; 5.3 : base v7 (Facebook et Messenger) ; 5.5 : base v8 (Netflix) ; 5.7 : base v9 (WhatsApp) ; 5.8 : base v10 (Discord) ; schéma inchangé
  for (const st of ['ytw', 'yts', 'ytc', 'ytacc', 'scm', 'scs', 'scmem', 'scfr', 'scacc', 'tta', 'ttm', 'ttn', 'ttacc']) assert.ok(a10.stores.includes(st), 'magasin ' + st);
  assert.equal(a10.kv.platform, 'instagram');
  assert.deepEqual(a10.accounts.map(a => [a.u, a.label]).sort(), b41.accounts.map(a => [a.u, a.label]).sort());
  assert.deepEqual(new Set(a10.act.map(r => r.a + '|' + r.id + '|' + r.u)), new Set(b41.act.map(r => r.a + '|' + r.id + '|' + r.u)));
  assert.equal(a10.msg, b41.msg); assert.deepEqual(a10.convs, b41.convs); assert.deepEqual(a10.links, b41.links); assert.deepEqual(a10.tags, b41.tags);
  assert.deepEqual(a10.rels.length, b41.rels.length); assert.equal(a10.imports.length, b41.imports.length);
  assert.equal(a10.kv['aggv|test_public'], 5);
});
check('mots les plus fréquents : ni appels, ni textes automatiques, ni mots courants', () => {
  for (const w of ['audio', 'call', 'ended', 'appel', 'vocal', 'étais', 'avais', 'comment', 'était']) assert.ok(!aggv.words.includes(w), w + ' / ' + aggv.words.join(', '));
  // 4.1 : la 4.0 comptait « edited » et les textes de réaction ; recalculés sans réimport, ils disparaissent
  assert.ok(words40.includes('edited') && words40.includes('réaction'), 'la 4.0 les comptait : ' + words40.join(', '));
  for (const w of ['edited', 'réaction', 'retiré', 'modifié', 'supprimé', 'jointe', 'reacted']) assert.ok(!aggv.words.includes(w), w + ' / ' + aggv.words.join(', '));
  assert.equal(aggv.words[0], 'barbecue');
});
await page.click('#switch button[data-acc="test_public"]');
await page.click('#nav button[data-v="activite"]');
await page.click('[data-atab="msg"]');
await page.waitForSelector('#mq');
const msg10 = await page.evaluate(() => document.querySelector('#main').innerText);
check('analyse des messages : dynamique, style, records, époques, horloge', () => {
  for (const t of ['Dynamique', 'Style et habitudes', 'Records', 'Mes époques', 'Ton horloge vue par Instagram', 'des messages viennent de toi', 'rires de ta part']) assert.ok(msg10.includes(t), t);
});
await page.screenshot({ path: join(SHOTS, '40-messages-analyse.png') });
await page.fill('#mq', 'barbecue');
await page.waitForFunction(() => /apparition/.test((document.querySelector('#mres') || {}).textContent || ''));
const s1 = await page.textContent('#mres .search-count');
await page.click('[data-swho="me"]');
await page.waitForFunction(() => /apparition/.test(document.querySelector('#mres .search-count').textContent) && document.querySelector('[data-swho="me"]').classList.contains('on'));
await page.waitForTimeout(200);
const s2 = await page.textContent('#mres .search-count');
await page.click('[data-swho="all"]');
await page.selectOption('[data-sf="syear"]', '2025');
await page.waitForTimeout(300);
const s4 = await page.textContent('#mres .search-count');
await page.selectOption('[data-sf="sconv"]', { label: 'Alice A' });
await page.waitForTimeout(300);
const s3 = await page.textContent('#mres .search-count');
await page.selectOption('[data-sf="sconv"]', '');
await page.selectOption('[data-sf="syear"]', '');
await page.waitForTimeout(300);
check('recherche : apparitions comptées, filtres auteur et année', () => {
  // « barbecue » : 1 (toi) + 1 (Emma) + 2 (toi, deux fois dans le même message)
  assert.match(s1, /^4 apparitions dans 3 messages/);
  assert.match(s2, /^3 apparitions dans 2 messages/);
  assert.match(s4, /^4 apparitions dans 3 messages/); // tout est de 2025
  assert.match(s3, /^0 apparition dans 0 message/); // filtre sur une autre personne
});
// 4.1 : mot entier par défaut, accents et cédille facultatifs, « contient », orthographe approchante
const searchCount = async q => {
  const prev = await page.evaluate(() => (document.querySelector('#mres') || {}).dataset.q || '');
  await page.fill('#mq', q);
  await page.waitForFunction(([q, p]) => { const b = document.querySelector('#mres'); return b && b.dataset.q === q && /apparition/.test(b.textContent); }, [q, prev]);
  return (await page.textContent('#mres .search-count')).replace(/ ·.*$/, '').trim();
};
const sw = {};
sw.salut = await searchCount('salut');
sw.garcon = await searchCount('garcon');
sw.coeur = await searchCount('coeur');
sw.soireeMaj = await searchCount('SOIRÉE');
sw.edited = await searchCount('edited');
sw.barbecu = await searchCount('barbecu');
const markSoiree = await (async () => { await searchCount('soiree'); return page.$$eval('#mres mark', els => els.map(e => e.textContent)); })();
await page.click('[data-smode="contains"]');
await page.waitForFunction(() => document.querySelector('[data-smode="contains"]').classList.contains('on'));
sw.salutContient = await searchCount('salut ');
await page.click('[data-smode="word"]');
await page.click('[data-sfuzzy]');
sw.barbecuApproche = await searchCount('barbecu ');
sw.soireeApproche = await searchCount('soiree ');
await page.screenshot({ path: join(SHOTS, '46-recherche-approchante.png') });
await page.click('[data-sfuzzy]');
const uiPref = await page.evaluate(async () => {
  const db = await new Promise(r => { const q = indexedDB.open('miroir'); q.onsuccess = () => r(q.result); });
  const v = await new Promise(r => { const q = db.transaction('kv').objectStore('kv').get('ui'); q.onsuccess = () => r(q.result && q.result.v); });
  db.close(); return v;
});
check('recherche : mot entier, majuscules, accents, cédille et ligature facultatifs', () => {
  assert.equal(sw.salut, '3 apparitions dans 3 messages'); // pas « Salutations »
  assert.equal(sw.garcon, '1 apparition dans 1 message');
  assert.equal(sw.coeur, '1 apparition dans 1 message');
  assert.equal(sw.soireeMaj, '2 apparitions dans 2 messages'); // « soirée » (deux conversations), pas « soirées »
  assert.equal(sw.edited, '0 apparition dans 0 message'); // ni « (edited) » ni « Edited » : marques d'Instagram
  assert.equal(sw.barbecu, '0 apparition dans 0 message');
  assert.deepEqual(markSoiree, ['soirée', 'soirée']); // surligné sur le texte d'origine, accent compris
});
check('recherche : « contient » et orthographe approchante en option, choix retenus', () => {
  assert.equal(sw.salutContient, '4 apparitions dans 4 messages');
  assert.equal(sw.barbecuApproche, '4 apparitions dans 3 messages');
  assert.equal(sw.soireeApproche, '3 apparitions dans 3 messages');
  assert.equal(uiPref.smode, 'word'); assert.equal(uiPref.fuzzy, false);
});
await page.fill('#mq', 'barbecue');
await page.waitForFunction(() => (document.querySelector('#mres') || {}).dataset && document.querySelector('#mres').dataset.q === 'barbecue');
await page.click('#mres .hit');
await page.waitForSelector('.sheet .mwrap.focus');
const ctx10 = await sheetText();
check('recherche : contexte avant et après le message trouvé', () => {
  assert.match(ctx10, /Les messages juste avant et juste après/);
  assert.match(ctx10, /Ouvrir la conversation à cet endroit/);
});
await page.screenshot({ path: join(SHOTS, '41-recherche-contexte.png') });
await closeSheet();
await page.click('#nav button[data-v="accueil"]');
await page.click('#main [data-u="alice_a"]');
await page.waitForSelector('.sheet .labrow');
const fiche10 = await sheetText();
check('fiche personne : conversation en chiffres', () => assert.match(fiche10, /Votre conversation en chiffres/));
await closeSheet();
// Vrais noms en avant : nom en gros, pseudo dessous (annuaire)
await page.click('#btn-settings');
await page.setInputFiles('#dir-file', dirFile);
await page.waitForSelector('.modal .btn.pri');
await page.click('.modal .btn.pri');
await toastWait(page, /Annuaire importé/);
await page.click('[data-back]');
await page.click('#nav button[data-v="accueil"]');
await page.waitForSelector('#main .prow');
const names10 = await page.$$eval('#main .prow .main', els => els.slice(0, 3).map(e => e.innerText.split('\n').slice(0, 2)));
check('vrais noms en avant : le nom en gros, le @pseudo dessous', () => {
  assert.deepEqual(names10[0][0], 'Alice A'); assert.match(names10[0][1], /^@alice_a · /);
});
// Mode discret : chaque nom, pseudo ou extrait de message visible doit être flouté, partout
const SECRET_LIST = ['alice_a', 'Alice A', 'bob_b', 'Bob B', 'Emma Martin', 'Léa', 'mathis', 'test_public', 'Robin Test', 'Coucou', 'barbecue', 'Carol C', 'Nora Test', 'Salutations'];
const leaksOf = () => page.evaluate(list => {
  const out = [];
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let nd = w.nextNode(); nd; nd = w.nextNode()) {
    const txt = nd.textContent;
    if (!txt.trim() || !list.some(x => txt.includes(x))) continue;
    const el = nd.parentElement;
    if (!el || el.closest('#toast') || !el.getClientRects().length) continue;
    let hidden = false, blurred = false;
    for (let e = el; e; e = e.parentElement) {
      const cs = getComputedStyle(e);
      if (cs.visibility === 'hidden' || cs.display === 'none') hidden = true;
      if (cs.filter && cs.filter.includes('blur')) blurred = true;
    }
    if (!hidden && !blurred) out.push(txt.trim().slice(0, 70));
  }
  return out;
}, SECRET_LIST);
await page.click('#btn-discreet');
const leakPages = {};
leakPages.accueil = await leaksOf();
await page.click('#nav button[data-v="relations"]'); await page.click('#rcats [data-rcat="followers"]'); await page.waitForTimeout(300);
leakPages.relations = await leaksOf();
await page.click('#nav button[data-v="activite"]'); await page.click('[data-atab="msg"]'); await page.fill('#mq', 'barbecue');
await page.waitForFunction(() => /apparition/.test((document.querySelector('#mres') || {}).textContent || ''));
await page.evaluate(() => document.querySelectorAll('#main details').forEach(d => { d.open = true; }));
leakPages.messages = await leaksOf();
await page.click('#mres .hit'); await page.waitForSelector('.sheet .mwrap.focus');
leakPages.contexte = await leaksOf();
await page.click('.sheet [data-oc]'); await page.waitForTimeout(700);
leakPages.conversation = await leaksOf();
await closeSheet(); await closeSheet();
await page.click('#nav button[data-v="accueil"]'); await page.click('#main [data-u="alice_a"]'); await page.waitForSelector('.sheet .labrow');
await page.evaluate(() => document.querySelectorAll('.sheet details').forEach(d => { d.open = true; }));
leakPages.fiche = await leaksOf();
await closeSheet();
await page.click('[data-act="bilan"]'); await page.waitForSelector('.sheet #bil-m svg');
leakPages.bilan = await leaksOf();
await closeSheet();
await page.click('#btn-settings'); await page.waitForSelector('#settings');
await page.evaluate(() => document.querySelectorAll('#main details').forEach(d => { d.open = true; }));
leakPages.reglages = await leaksOf();
await page.click('[data-back]');
await page.click('#nav button[data-v="activite"]'); await page.click('[data-atab="msg"]');
await page.click('[data-act="threads"]'); await page.waitForTimeout(500);
leakPages.conversations = await leaksOf();
await closeSheet();
await page.screenshot({ path: join(SHOTS, '42-mode-discret.png') });
check('mode discret : aucun nom, pseudo ni message lisible, sur tous les écrans', () => {
  for (const [k, v] of Object.entries(leakPages)) assert.deepEqual(v, [], k + ' : ' + v.join(' | '));
});
const charts10 = await page.evaluate(() => getComputedStyle(document.querySelector('.kv b')).filter);
check('mode discret : les chiffres restent lisibles', () => assert.equal(charts10, 'none'));
// Anecdotes : le petit miroir, des faits tirés des données, « Ce jour-là » (horloge fixée au 10 avril 2026)
await page.clock.setFixedTime(new Date('2026-04-10T10:00:00'));
await page.click('#switch button[data-acc="test_public"]');
await page.click('#nav button[data-v="anecdotes"]');
await page.waitForSelector('#anec .bubble[data-fact]');
const anTotal = +(await page.textContent('#anec .anec-nav .faint')).split(' sur ')[1];
const anFacts = [], anLeaks = [];
for (let i = 0; i < anTotal; i++) {
  anFacts.push(await page.evaluate(() => ({ id: document.querySelector('#anec .bubble').dataset.fact, mood: document.querySelector('#anec .mascot').dataset.mood, t: document.querySelector('#anec .fact').innerText })));
  anLeaks.push(...await leaksOf());
  if (anTotal > 1) await page.click('[data-act="anec-next"]');
}
const otdLeaks = await leaksOf();
await page.click('[data-otd="-1"]');
otdLeaks.push(...await leaksOf());
await page.click('[data-otd="0"]');
check('mode discret : anecdotes et « Ce jour-là » sans nom lisible', () => { assert.deepEqual(anLeaks, []); assert.deepEqual(otdLeaks, []); });
await page.click('#btn-discreet');
const anText = anFacts.map(f => f.t).join('\n');
check('anecdotes : faits uniques tirés des données, petit miroir dont l\'humeur suit le fait', () => {
  assert.ok(anTotal >= 8, 'au moins 8 anecdotes : ' + anTotal);
  assert.equal(new Set(anFacts.map(f => f.id)).size, anTotal);
  assert.ok(new Set(anFacts.map(f => f.mood)).size >= 4);
  for (const f of anFacts) assert.ok(['content', 'rieur', 'surpris', 'nuit', 'fier', 'pensif', 'nostalgique'].includes(f.mood), f.mood);
  assert.match(anText, /Ton mot fétiche\s:\s«\sbarbecue\s»/);
  assert.match(anText, /Ton plus vieux message conservé date du/);
  assert.doesNotMatch(anText, /\b1 jours\b|undefined|NaN/);
});
const otd0 = await page.innerText('#otd');
await page.click('[data-otd="-1"]');
const otd1 = await page.innerText('#otd');
await page.screenshot({ path: join(SHOTS, '45-ce-jour-la.png') });
let otdEmpty = '';
for (let i = 0; i < 60 && !otdEmpty; i++) { await page.click('#otd .daynav [data-otd="1"]'); const tx = await page.innerText('#otd'); if (/Rien de daté/.test(tx)) otdEmpty = tx; }
let otdNext = '';
if (otdEmpty && await page.$('#otd .btn.sm[data-otd]:not([data-otd="0"])')) { await page.click('#otd .btn.sm[data-otd]:not([data-otd="0"])'); otdNext = await page.innerText('#otd'); }
check('ce jour-là : la même date les années précédentes, jour par jour, et le prochain jour qui a un souvenir', () => {
  assert.match(otd0, /Le 10 avril[\s\S]*2025[\s\S]*il y a un an[\s\S]*Nouvelle photo de profil/);
  assert.match(otd1, /Le 9 avril[\s\S]*« Publication 3 »/);
  assert.match(otdEmpty, /Rien de daté un /);
  assert.match(otdNext, /il y a/);
});
// 4.1 : « Lire › » sur « N messages échangés » ouvre strictement les messages de cette date (bug corrigé)
const localDay = ts => page.evaluate(list => list.map(t => { const d = new Date(t * 1000); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }), ts);
const daySheetData = () => page.evaluate(() => { const sh = [...document.querySelectorAll('.sheet.day-sheet')].pop(); return { title: sh.querySelector('.head h2').textContent, ts: [...sh.querySelectorAll('.mwrap[data-ts]')].map(e => +e.dataset.ts), text: sh.querySelector('.body').innerText }; });
await page.clock.setFixedTime(new Date('2026-05-17T10:00:00'));
await page.click('[data-otd="0"]');
await page.waitForFunction(() => /Le 17 mai/.test(document.querySelector('#otd').textContent));
const rowN = await page.evaluate(() => {
  const r = [...document.querySelectorAll('#otd [data-day="test_public|2025-05-17"]')].find(e => /échangé/.test(e.textContent));
  r.setAttribute('data-test', 'msgs');
  return +(r.querySelector('.t').textContent.match(/^(\d+)/) || [])[1];
});
await page.click('#otd [data-test="msgs"]');
await page.waitForSelector('.sheet.day-sheet .mwrap[data-ts]');
const dayA = await daySheetData(), dayA_d = await localDay(dayA.ts);
await page.screenshot({ path: join(SHOTS, '47-messages-du-jour.png') });
await page.click('.sheet.day-sheet [data-oc][data-ts]');
await page.waitForSelector('.sheet:not(.day-sheet) .mwrap.focus');
await page.waitForTimeout(400);
const focusDay = await page.evaluate(() => {
  const f = [...document.querySelectorAll('.sheet .mwrap.focus')].pop();
  let e = f; while (e && !(e.classList && e.classList.contains('day'))) e = e.previousElementSibling;
  return e ? e.textContent : '';
});
await closeSheet(); await closeSheet();
check('ce jour-là : « Lire › » ouvre les messages de la date exacte, puis la conversation à ce moment', () => {
  assert.match(dayA.title, /^Samedi 17 mai 2025$/);
  // Même nombre que la ligne cliquée (heure du téléphone : les appels de 22 h et 23 h UTC tombent le 17 à Paris)
  assert.ok(rowN >= 2); assert.equal(dayA.ts.length, rowN);
  assert.deepEqual([...new Set(dayA_d)], ['2025-05-17']);
  assert.match(dayA.text, /barbecue/);
  assert.ok(dayA.text.includes(rowN + ' messages ce jour-là'));
  assert.equal(focusDay, 'samedi 17 mai 2025');
});
// Anecdotes cliquables : le premier message, la personne la plus likée, le mot fétiche
const toFact = async id => {
  for (let i = 0; i <= anTotal; i++) { if ((await page.getAttribute('#anec .bubble', 'data-fact')) === id) return true; await page.click('[data-act="anec-next"]'); }
  return false;
};
await page.evaluate(() => { document.querySelector('#main').scrollTop = 0; });
const hasPremier = await toFact('premier');
await page.click('#anec [data-fsrc]');
await page.waitForSelector('.sheet.day-sheet .mwrap[data-ts]');
const dayP = await daySheetData(), dayP_d = await localDay(dayP.ts);
await closeSheet();
const hasFan = await toFact('fan');
const fanBtn = await page.textContent('#anec [data-fsrc]');
await page.click('#anec [data-fsrc]');
await page.waitForSelector('.sheet .labrow');
const fanSheet = await sheetText();
await closeSheet();
const hasMot = await toFact('mot');
await page.click('#anec [data-fsrc]');
await page.waitForFunction(() => /apparition/.test((document.querySelector('#mres') || {}).textContent || ''));
const motRes = await page.textContent('#mres .search-count');
check('anecdotes cliquables : le message exact, la fiche de la personne, la recherche du mot', () => {
  assert.ok(hasPremier && hasFan && hasMot);
  assert.deepEqual([...new Set(dayP_d)], ['2025-04-11']); assert.match(dayP.text, /Salut tu viens samedi/);
  assert.match(fanBtn, /Voir sa fiche/); assert.match(fanSheet, /Alice A/);
  assert.match(motRes, /^4 apparitions dans 3 messages/);
});
// 4.1 : partager une anecdote en image PNG (sans partage natif ici : téléchargement), noms floutés en mode discret
await page.click('#nav button[data-v="anecdotes"]');
await page.waitForSelector('#anec .bubble');
await toFact('fan');
// Depuis la 5.4.1, « Partager » ouvre un aperçu : format au choix, puis enregistrement
const img1 = await pngOf();
await page.click('#btn-discreet');
const img2 = await pngOf();
await page.click('#btn-discreet');
writeFileSync(join(SHOTS, '48-partage-anecdote.png'), img1.buf);
writeFileSync(join(SHOTS, '49-partage-anecdote-discret.png'), img2.buf);
const st1 = await pxStats(img1.buf), st2 = await pxStats(img2.buf);
check('partager une anecdote : image PNG carrée sur fond noir, petit miroir, noms floutés en mode discret', () => {
  assert.equal(img1.name, 'miroir-anecdote-fan-carre.png');
  assert.equal(img1.buf.subarray(1, 4).toString(), 'PNG');
  assert.equal(st1.w, 1080); assert.equal(st1.h, 1080);
  assert.deepEqual(st1.corner, [0, 0, 0]);
  assert.ok(st1.violet > 2000, 'petit miroir violet : ' + st1.violet);
  assert.ok(st1.white > 3000, 'texte : ' + st1.white);
  assert.ok(!img1.buf.equals(img2.buf));
  assert.ok(st2.white < st1.white - 300, 'nom remplacé par une tache floue : ' + st1.white + ' → ' + st2.white);
});
if (await page.$('[data-otd="0"]')) await page.click('[data-otd="0"]');
await page.evaluate(() => { document.querySelector('#main').scrollTop = 0; });
await page.screenshot({ path: join(SHOTS, '44-anecdotes.png') });
await ctx.close();

/* ---------- 12. YouTube et YouTube Music (5.0), sur la base Instagram migrée de la 4.1 ---------- */
const WO = ytWatchOnly(TK.W), woFile = join(work, WO.name);
writeFileSync(woFile, WO.buf);
const TT = tiktokArchives(), ttJson = join(work, TT.json.name), ttTxt = join(work, TT.txt.name);
writeFileSync(ttJson, TT.json.buf); writeFileSync(ttTxt, TT.txt.buf);
({ ctx, page } = await open(prof10));
await page.clock.setFixedTime(new Date('2026-12-20T10:00:00'));
await page.goto(URL0);
await page.waitForSelector('#switch button[data-acc]');
const pill0 = await page.evaluate(() => !document.querySelector('#btn-plat').classList.contains('hidden'));
const ig12 = await dump(page);
const res1 = await importAny(ytFiles);
await page.screenshot({ path: join(SHOTS, '60-yt-import.png') });
const y1 = await dump(page);
check('YouTube : Takeout en deux parties importé, médias jamais ouverts, Instagram intact', () => {
  assert.equal(y1.ytw.length, TK.EXPECT.watch);
  assert.equal(y1.ytw.filter(r => r.ad).length, TK.EXPECT.ads);
  assert.equal(y1.ytw.filter(r => r.g).length, TK.EXPECT.gone);
  assert.equal(y1.ytw.filter(r => !r.ad && r.m).length, TK.EXPECT.music);
  assert.equal(y1.yts, TK.EXPECT.searches);
  assert.equal(y1.ytc.length, TK.EXPECT.comments, 'commentaires.csv + commentaires(1).csv, doublon fusionné');
  assert.equal(y1.ytacc[0].name, TK.EXPECT.profile);
  assert.match(res1, /YouTube et YouTube Music/);
  assert.match(res1, new RegExp(`${TK.EXPECT.media} fichiers ignorés sans être ouverts`));
  assert.match(res1, /46 abonnements, 2 playlists, 3 titres de bibliothèque/);
  assert.ok(y1.ytw.every(r => !/^(Vous avez regardé|Watched) /.test(r.t)), 'préfixes retirés');
  assert.ok(y1.ytw.every(r => !/ - (Topic|Sujet)$/.test(r.k)), 'suffixes retirés');
  assert.equal(y1.act.length, ig12.act.length); assert.equal(y1.msg, ig12.msg); assert.deepEqual(y1.accounts, ig12.accounts); assert.deepEqual(y1.links, ig12.links);
  assert.ok(!pill0, 'pas de sélecteur de plateforme avec une seule plateforme');
});
const res2 = await importAny([woFile]);
const y2 = await dump(page);
check('YouTube : watch-history.json importé seul, fusionné sans doublon', () => {
  assert.equal(y2.ytw.length, y1.ytw.length + WO.added);
  assert.match(res2, new RegExp(`Historique : ${WO.added} visionnages et écoutes ajoutés, ${WO.known} déjà connus`));
  assert.equal(y2.ytacc[0].imports.length, 2);
});
const res3b = await importAny([ttTxt], /Rien n'a été importé/);
const y3 = await dump(page);
check('TikTok (5.2) : archive TXT reconnue et refusée avec la marche à suivre (redemander en JSON, lien valable 4 jours), rien d\'importé', () => {
  assert.match(res3b, /au format TXT\. Il faut du JSON\.[\s\S]*Rien n'a été importé[\s\S]*Redemander l'archive en JSON à TikTok[\s\S]*Télécharger tes données[\s\S]*Toutes les données[\s\S]*JSON, à la place de TXT[\s\S]*4 jours[\s\S]*Archive TikTok au format TXT : Miroir a besoin du format JSON\. Rien n'en a été importé\./);
  assert.equal(y3.ytw.length, y2.ytw.length); assert.equal(y3.act.length, ig12.act.length); assert.deepEqual(y3.tta, {}); assert.equal(y3.ttacc.length, 0);
});
const nAll = y2.ytw.filter(r => !r.ad).length, nMus = y2.ytw.filter(r => !r.ad && r.m).length, nVid = nAll - nMus;
// Bascule entre plateformes
await page.click('[data-back]');
await page.waitForSelector('#btn-plat:not(.hidden)');
const navYT = await labs(), swYT = await sws();
await page.click('#btn-plat');
await page.waitForSelector('.sheet [data-plat="instagram"]');
const platTxt = await page.innerText('.sheet .body');
await page.screenshot({ path: join(SHOTS, '61-plateformes.png') });
await page.click('.sheet [data-plat="instagram"]');
await page.waitForSelector('#switch button[data-acc]');
await page.waitForTimeout(300);
const navIG = await labs(), swIG = await sws(), homeIG = await page.innerText('#main');
await page.click('#btn-plat');
await page.click('.sheet [data-plat="youtube"]');
await page.waitForSelector('#switch [data-pf]');
check('sélecteur de plateforme : discret en haut, onglets et filtre au vocabulaire de chaque plateforme', () => {
  assert.deepEqual(navYT, ['Accueil', 'Classements', 'Activité', 'Anecdotes']);
  assert.deepEqual(swYT, ['Les deux', 'Vidéo', 'Musique']);
  assert.match(platTxt, /Instagram[\s\S]*2 comptes[\s\S]*YouTube & YouTube Music[\s\S]*Snapchat[\s\S]*Pas encore importé[\s\S]*TikTok[\s\S]*Pas encore importé/);
  assert.deepEqual(navIG, ['Accueil', 'Relations', 'Activité', 'Anecdotes']);
  assert.equal(swIG[swIG.length - 1], 'Les deux'); assert.equal(swIG.length, 3);
  assert.match(homeIG, /abonnés/);
});
// Accueil : chiffres clés selon le filtre
const homeOf = async pf => {
  await page.click(`#switch [data-pf="${pf}"]`);
  await page.waitForFunction(p => document.querySelector(`#switch [data-pf="${p}"]`).classList.contains('on'), pf);
  await page.waitForTimeout(150);
  return page.evaluate(() => ({ big: document.querySelector('.hero .big').textContent, sub: document.querySelector('.hero .sub').textContent, tiles: [...document.querySelectorAll('.row2 .tile')].map(t => t.innerText.replace(/\s+/g, ' ')) }));
};
const hVid = await homeOf('video'), hMus = await homeOf('music'), hAll = await homeOf('all');
await page.evaluate(() => { document.querySelector('#main').scrollTop = 0; });
await page.screenshot({ path: join(SHOTS, '62-yt-accueil.png') });
check('accueil YouTube : total, période, chaîne, artiste et morceau n° 1, filtres Vidéo / Musique / Les deux', () => {
  assert.equal(hAll.big, nf(nAll)); assert.equal(hMus.big, nf(nMus)); assert.equal(hVid.big, nf(nVid));
  assert.match(hAll.sub, /^visionnages et écoutes du 3 févr\. 2018 au /);
  assert.ok(hAll.tiles.some(t => /^Chaîne n° 1 Science Étonnante/.test(t)), hAll.tiles.join(' | '));
  assert.ok(hAll.tiles.some(t => /^Artiste n° 1 Luidji/.test(t)));
  assert.ok(hAll.tiles.some(t => /^Morceau n° 1 DAMBALLAH Luidji · 21 écoutes/.test(t)));
  assert.ok(hVid.tiles.some(t => /^Vidéo la plus revue/.test(t)) && !hVid.tiles.some(t => /Artiste/.test(t)));
  assert.ok(hMus.tiles.some(t => /^Artiste n° 1 Luidji/.test(t)) && !hMus.tiles.some(t => /Chaîne n° 1/.test(t)));
  assert.match(hMus.sub, /^écoutes/);
});
// « Ce jour-là » (horloge fixée au 20 décembre 2026) et le détail de la journée
const otdYT = await page.innerText('#yotd');
await page.click('#yotd [data-yday="2024-12-20"]');
await page.waitForSelector('.sheet.day-sheet .drow');
const dayYT = await page.evaluate(() => { const sh = [...document.querySelectorAll('.sheet.on')].pop(); return { title: sh.querySelector('h2').textContent, rows: [...sh.querySelectorAll('.drow .t')].map(e => e.textContent) }; });
await page.screenshot({ path: join(SHOTS, '63-yt-journee.png') });
await closeSheet();
check('ce jour-là YouTube : la même date les années précédentes, et le détail de la journée', () => {
  assert.match(otdYT, /Le 20 décembre[\s\S]*2025[\s\S]*il y a un an[\s\S]*2024[\s\S]*il y a 2 ans/);
  assert.match(otdYT, /Ce jour-là, chanson/);
  assert.equal(dayYT.title, 'Vendredi 20 décembre 2024');
  assert.deepEqual(dayYT.rows, ['Ce jour-là, chanson', 'Ce jour-là, chanson']);
});
// Chaînes & Artistes : classements et fiches
await page.click('#nav button[data-v="relations"]');
await page.waitForSelector('#yranks .rk');
const ranksArt = await page.$$eval('#yranks .rk .t', e => e.map(x => x.textContent));
await page.click('#yranks [data-yent="luidji"]');
await page.waitForSelector('.sheet .ent-head');
await page.waitForSelector('.sheet #ent-m svg');
const ficheLui = await page.evaluate(() => [...document.querySelectorAll('.sheet.on')].pop().innerText);
await page.screenshot({ path: join(SHOTS, '64-yt-fiche-artiste.png') });
await closeSheet();
await page.fill('#yrq', 'damso');
await page.click('#yranks [data-yent="damso"]');
await page.waitForSelector('.sheet .ent-head');
const ficheDam = await page.evaluate(() => [...document.querySelectorAll('.sheet.on')].pop().innerText);
await closeSheet();
await page.click('[data-ytab2="channels"]');
await page.waitForSelector('#yranks .rk');
const ranksCh = await page.$$eval('#yranks .rk .t', e => e.map(x => x.textContent));
await page.click('#yranks .rk');
await page.waitForSelector('.sheet .ent-head');
const ficheSci = await page.evaluate(() => { const sh = [...document.querySelectorAll('.sheet.on')].pop(); return { text: sh.innerText, href: (sh.querySelector('a.ext') || {}).href || '' }; });
await page.screenshot({ path: join(SHOTS, '65-yt-fiche-chaine.png') });
await closeSheet();
await page.click('[data-ytab2="tracks"]');
await page.waitForSelector('#yranks .rk');
await page.click('#yranks .rk');
await page.waitForSelector('.sheet #it-m svg');
const ficheTr = await page.evaluate(() => { const sh = [...document.querySelectorAll('.sheet.on')].pop(); return { text: sh.innerText, href: (sh.querySelector('a.ext') || {}).href || '' }; });
await closeSheet();
check('Chaînes & Artistes : classements, fiche artiste (découverte, total, évolution, titres, pics)', () => {
  assert.equal(ranksArt[0], 'Luidji');
  assert.match(ficheLui, /28\s*lectures au total/);
  assert.match(ficheLui, /Découverte\s*Le dimanche 10 mars 2024 à \d\d:\d\d/);
  assert.match(ficheLui, /Première lecture : « DAMBALLAH »/);
  assert.match(ficheLui, /Semaine la plus chargée\s*14 lectures/);
  assert.match(ficheLui, /Année par année[\s\S]*2024[\s\S]*2025[\s\S]*2026/);
  assert.match(ficheLui, /Ses titres que tu écoutes le plus\s*DAMBALLAH[\s\S]*21/);
});
check('regroupement : « Damso - Topic » et « DamsoVEVO » sur une seule fiche ; fiche chaîne et morceau', () => {
  assert.match(ficheDam, /7\s*lectures au total/); assert.match(ficheDam, /4 écoutes · 3 vidéos/);
  assert.equal(ranksCh[0], 'Science Étonnante'); assert.match(ficheSci.href, /youtube\.com\/channel\/UCscience/);
  assert.match(ficheTr.text, /DAMBALLAH[\s\S]*21\s*écoutes/); assert.match(ficheTr.href, /^https:\/\/music\.youtube\.com\/watch\?v=/);
});
// Activité : années, horloge, obsessions, fantômes, playlists, recherches, commentaires ; « Voir les X autres › »
await page.click('#nav button[data-v="activite"]');
await page.waitForSelector('#y-fantomes');
const actYT = await page.innerText('#main');
await page.screenshot({ path: join(SHOTS, '66-yt-activite.png') });
const ghostRows = () => page.$$eval('#y-fantomes .plist > .frow', e => e.length);
const ghostBtns = () => page.$$eval('#y-fantomes .more', e => e.map(x => x.textContent));
const g0 = [await ghostRows(), await ghostBtns()];
await page.click('#y-fantomes .more[data-mv="next"]');
const g1 = [await ghostRows(), await ghostBtns()];
await page.evaluate(() => document.querySelector('#y-fantomes .more-wrap').scrollIntoView({ block: 'center' }));
await page.screenshot({ path: join(SHOTS, '67-voir-les-autres.png') });
await page.click('#btn-discreet');
const blurOpen = await page.$$eval('#y-fantomes [data-mx] .pii', e => e.map(x => getComputedStyle(x).filter));
await page.click('#btn-discreet');
await page.click('#y-fantomes .more[data-mv="next"]'); // les 10 dernières
const g2 = [await ghostRows(), await ghostBtns()];
await page.click('#y-fantomes [data-mx][data-yent]');
await page.waitForSelector('.sheet .ent-head');
const ficheGhost = await page.evaluate(() => [...document.querySelectorAll('.sheet.on')].pop().querySelector('.ent-head').innerText);
await closeSheet();
await page.click('#y-fantomes .more[data-mv="fold"]');
const g3 = [await ghostRows(), await ghostBtns()];
check('activité YouTube : années, horloge, obsessions, abonnements fantômes, playlists, recherches, commentaires', () => {
  assert.match(actYT, /Année par année[\s\S]*Ton horloge[\s\S]*Jours de la semaine[\s\S]*Phases d'obsession/);
  assert.match(actYT, /« DAMBALLAH »[\s\S]*14×/);
  assert.match(actYT, /Abonnements fantômes[\s\S]*42\s*jamais regardées\s*1\s*plus depuis un an/);
  assert.match(actYT, /Playlists[\s\S]*À regarder plus tard[\s\S]*4 vidéos[\s\S]*Road trip/);
  assert.match(actYT, /Tes recherches\s*7 recherches \(4 différentes\)[\s\S]*damballah luidji\s*dernière fois le 12 mars 2024\s*3×/);
  assert.match(actYT, /Tes commentaires\s*3 commentaires, dont 1 réponse/);
  assert.match(actYT, /Le premier\s*Génial, merci pour l'explication 😂/);
});
check('« Voir les X autres › » : par tranches de 25, « Tout afficher », « Replier », lignes cliquables et floutées en mode discret', () => {
  assert.deepEqual(g0, [8, ['Voir les 35 autres ›', 'Tout afficher']]);
  assert.deepEqual(g1, [33, ['Voir les 10 autres ›', 'Replier']]);
  assert.ok(blurOpen.length >= 25 && blurOpen.every(f => f.includes('blur')), 'lignes dépliées floutées : ' + blurOpen.slice(0, 3).join(','));
  assert.deepEqual(g2, [43, ['Replier']]);
  assert.match(ficheGhost, /Cuisine Ancienne/);
  assert.deepEqual(g3, [8, ['Voir les 35 autres ›', 'Tout afficher']]);
});
// Anecdotes : faits YouTube, sources cliquables, image de partage
await page.click('#nav button[data-v="anecdotes"]');
await page.waitForSelector('#anec .bubble[data-fact]');
const ytTotal = +(await page.textContent('#anec .anec-nav .faint')).split(' sur ')[1];
const ytFacts = [];
for (let i = 0; i < ytTotal; i++) {
  ytFacts.push(await page.evaluate(() => ({ id: document.querySelector('#anec .bubble').dataset.fact, t: document.querySelector('#anec .fact').innerText, src: !!document.querySelector('#anec [data-yfsrc]'), mood: document.querySelector('#anec .mascot').dataset.mood })));
  if (i < ytTotal - 1) await page.click('[data-yanec="next"]');
}
const toYtFact = async id => { for (let i = 0; i < ytTotal + 1; i++) { if ((await page.getAttribute('#anec .bubble', 'data-fact')) === id) return; await page.click('[data-yanec="next"]'); } throw new Error('anecdote absente : ' + id); };
await toYtFact('rejoue');
await page.screenshot({ path: join(SHOTS, '68-yt-anecdote.png') });
await page.click('[data-yfsrc]');
await page.waitForSelector('.sheet #it-m svg');
const srcRejoue = await page.evaluate(() => [...document.querySelectorAll('.sheet.on')].pop().querySelector('.ent-head').innerText);
await closeSheet();
await toYtFact('journee');
await page.click('[data-yfsrc]');
await page.waitForSelector('.sheet.day-sheet .drow');
const srcJour = await page.evaluate(() => [...document.querySelectorAll('.sheet.on')].pop().querySelector('h2').textContent);
await closeSheet();
await toYtFact('rejoue');
const ytPng = () => pngOf('[data-yanec="share"]');
const ytImg1 = await ytPng();
await page.click('#btn-discreet');
const ytImg2 = await ytPng();
await page.click('#btn-discreet');
writeFileSync(join(SHOTS, '69-yt-partage.png'), ytImg1.buf);
writeFileSync(join(SHOTS, '70-yt-partage-discret.png'), ytImg2.buf);
const ys1 = await pxStats(ytImg1.buf), ys2 = await pxStats(ytImg2.buf);
check('anecdotes YouTube : faits tirés de l\'historique, chacun avec sa source cliquable', () => {
  const ids = ytFacts.map(f => f.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const id of ['plus-vieux', 'rejoue', 'journee', 'obsession', 'fantomes', 'recherche', 'commentaires', 'pubs', 'part']) assert.ok(ids.includes(id), id + ' / ' + ids.join(','));
  assert.ok(ytFacts.every(f => f.src), 'source sur chaque anecdote');
  assert.match(ytFacts.find(f => f.id === 'plus-vieux').t, /La plus vieille vidéo de ton archive\s*:\s*«\s*La relativité en 5 minutes\s*»/);
  assert.match(ytFacts.find(f => f.id === 'rejoue').t, /«\s*DAMBALLAH\s*» de Luidji\s*: ton morceau le plus rejoué, 21 écoutes/);
  assert.match(srcRejoue, /DAMBALLAH/); assert.equal(srcJour, 'Vendredi 14 juillet 2023'); // la journée record
});
check('image de partage YouTube : PNG carré, fond noir, petit miroir, noms floutés en mode discret', () => {
  assert.equal(ytImg1.name, 'miroir-anecdote-yt-rejoue-carre.png');
  assert.equal(ys1.w, 1080); assert.equal(ys1.h, 1080); assert.deepEqual(ys1.corner, [0, 0, 0]);
  assert.ok(ys1.violet > 2000 && ys1.white > 3000);
  assert.ok(ys2.white < ys1.white - 300, 'noms floutés : ' + ys1.white + ' → ' + ys2.white);
});
// Recherche globale : même moteur que les messages (mot entier, accents, « contient », orthographe approchante)
await page.click('#btn-search');
await page.waitForSelector('#ysq');
const ysearch = async q => { await page.fill('#ysq', q); await page.waitForFunction(q0 => document.querySelector('#ysq').value === q0 && /résultat/.test((document.querySelector('#ysres .search-count') || {}).textContent || ''), q); await page.waitForTimeout(250); return page.innerText('#ysres'); };
const sq1 = await ysearch('damballah'), sq2 = await ysearch('science etonnante'), sq3 = await ysearch('INCROYABLE'), sq4 = await ysearch('relativ');
await page.click('[data-ysmode="contains"]');
await page.waitForTimeout(300);
const sq5 = await page.innerText('#ysres');
await page.click('[data-ysmode="word"]');
await page.click('[data-ysfuzzy]');
const sq6 = await ysearch('damballa');
await page.click('[data-ysfuzzy]');
await ysearch('damballah');
await page.screenshot({ path: join(SHOTS, '71-yt-recherche.png') });
await page.click('#ysres [data-yitem]');
await page.waitForSelector('.sheet #it-m svg');
const sqOpen = await page.evaluate(() => [...document.querySelectorAll('.sheet.on')].pop().querySelector('.ent-head').innerText);
await closeSheet(); await closeSheet();
check('recherche globale YouTube : titres, chaînes et artistes, recherches, commentaires', () => {
  assert.match(sq1, /Titres regardés ou écoutés\s*1[\s\S]*DAMBALLAH[\s\S]*Tes recherches\s*1[\s\S]*damballah luidji/);
  assert.match(sq2, /Chaînes et artistes\s*1[\s\S]*Science Étonnante/);
  assert.match(sq3, /Tes commentaires\s*1[\s\S]*Incroyable cette vidéo sur les bouchons/);
  assert.match(sq4, /^0 résultat/);
  assert.match(sq5, /La relativité en 5 minutes[\s\S]*relativité générale/);
  assert.match(sq6, /DAMBALLAH/);
  assert.match(sqOpen, /DAMBALLAH/);
});
// Mode discret sur les écrans YouTube : aucun titre, artiste, chaîne, recherche ni commentaire lisible
const YT_SECRET = ['DAMBALLAH', 'Luidji', 'Science Étonnante', 'Lomepal', 'Robin Test', 'damballah luidji', 'Incroyable cette vidéo', 'Chaîne fantôme', 'Ce jour-là, chanson', 'Road trip'];
const ytLeaks = () => page.evaluate(list => {
  const out = [];
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let nd = w.nextNode(); nd; nd = w.nextNode()) {
    const txt = nd.textContent;
    if (!txt.trim() || !list.some(x => txt.includes(x))) continue;
    const el = nd.parentElement;
    if (!el || el.closest('#toast') || !el.getClientRects().length) continue;
    let hidden = false, blurred = false;
    for (let e = el; e; e = e.parentElement) { const cs = getComputedStyle(e); if (cs.visibility === 'hidden' || cs.display === 'none') hidden = true; if (cs.filter && cs.filter.includes('blur')) blurred = true; }
    if (!hidden && !blurred) out.push(txt.trim().slice(0, 70));
  }
  return out;
}, YT_SECRET);
await page.click('#btn-discreet');
const ytLeak = {};
await page.click('#nav button[data-v="accueil"]'); await page.waitForTimeout(200); ytLeak.accueil = await ytLeaks();
await page.click('#nav button[data-v="relations"]'); await page.waitForTimeout(200); ytLeak.classements = await ytLeaks();
await page.click('#yranks .rk'); await page.waitForSelector('.sheet .ent-head'); ytLeak.fiche = await ytLeaks(); await closeSheet();
await page.click('#nav button[data-v="activite"]'); await page.waitForTimeout(200); ytLeak.activite = await ytLeaks();
await page.click('#nav button[data-v="anecdotes"]'); await page.waitForTimeout(200); ytLeak.anecdotes = await ytLeaks();
await page.click('#nav button[data-v="accueil"]'); await page.click('#yotd [data-yday="2024-12-20"]'); await page.waitForSelector('.sheet.day-sheet .drow'); ytLeak.journee = await ytLeaks();
await page.screenshot({ path: join(SHOTS, '72-yt-mode-discret.png') });
await closeSheet();
await page.click('#btn-search'); await page.fill('#ysq', 'damballah'); await page.waitForSelector('#ysres .search-count'); await page.waitForTimeout(300); ytLeak.recherche = await ytLeaks(); await closeSheet();
await page.click('#btn-discreet');
check('mode discret YouTube : aucun titre, artiste, chaîne, recherche ni commentaire lisible ; chiffres lisibles', () => {
  for (const [k, v] of Object.entries(ytLeak)) assert.deepEqual(v, [], k + ' : ' + v.join(' | '));
});
// Le filtre et la plateforme sont retenus ; Instagram reste intact après tout ça
await page.click('#switch [data-pf="music"]');
await page.waitForFunction(() => new Promise(res => { const q = indexedDB.open('miroir'); q.onsuccess = () => { const db = q.result; const g = db.transaction('kv').objectStore('kv').get('ui'); g.onsuccess = () => { db.close(); res(!!g.result && g.result.v.ytm === 'music'); }; }; }));
await page.reload();
await page.waitForSelector('#switch [data-pf]');
const kept = await page.evaluate(() => ({ on: document.querySelector('#switch .on').textContent, lab: document.querySelector('#nav button[data-v="relations"] .lab').textContent }));
const y12 = await dump(page);
check('choix retenus (plateforme, filtre) ; Instagram intact après la bascule', () => {
  assert.deepEqual(kept, { on: 'Musique', lab: 'Classements' });
  assert.equal(y12.act.length, ig12.act.length); assert.equal(y12.msg, ig12.msg); assert.deepEqual(y12.convs, ig12.convs);
});
// iPhone : barre d'accueil simulée (marge de sécurité basse de 34 px, haute de 47 px) : rien ne passe dessous
await page.evaluate(() => { const r = document.documentElement.style; r.setProperty('--safe-b', '34px'); r.setProperty('--safe-t', '47px'); });
await page.click('#nav button[data-v="relations"]');
await page.click('#yranks .rk');
await page.waitForSelector('.sheet.on .ent-head');
await page.waitForTimeout(400);
const safe = await page.evaluate(() => {
  const px = (el, k) => parseFloat(getComputedStyle(el)[k]);
  const nav = document.querySelector('#nav'), labs = [...nav.querySelectorAll('.lab')], sh = [...document.querySelectorAll('.sheet.on')].pop();
  const body = sh.querySelector('.body');
  body.scrollTop = body.scrollHeight;
  const lastEl = [...body.querySelectorAll('.actions, .frow, .plist')].pop();
  const w = document.createElement('div'); w.className = 'modal-wrap'; document.body.append(w);
  const o = { navPad: px(nav, 'paddingBottom'), navGap: Math.round(nav.getBoundingClientRect().bottom - Math.max(...labs.map(l => l.getBoundingClientRect().bottom))),
    bodyPad: px(body, 'paddingBottom'), lastGap: Math.round(innerHeight - lastEl.getBoundingClientRect().bottom), sheetTop: Math.round(sh.getBoundingClientRect().top),
    toastBottom: px(document.querySelector('#toast'), 'bottom'), modalPad: px(w, 'paddingBottom'), topPad: px(document.querySelector('#top'), 'paddingTop') };
  w.remove();
  return o;
});
await closeSheet();
await page.evaluate(() => { const r = document.documentElement.style; r.removeProperty('--safe-b'); r.removeProperty('--safe-t'); });
check('iPhone : marges de sécurité (barre d\'accueil, encoche) sur la barre d\'onglets, les fenêtres glissantes, les dialogues et les messages', () => {
  assert.equal(safe.navPad, 40); assert.ok(safe.navGap >= 34, 'onglets au-dessus de la barre d\'accueil : ' + safe.navGap);
  assert.equal(safe.bodyPad, 62); assert.ok(safe.lastGap >= 34, 'fin de la fenêtre glissante visible : ' + safe.lastGap);
  assert.ok(safe.sheetTop >= 47, 'fenêtre glissante sous l\'encoche : ' + safe.sheetTop);
  assert.equal(safe.toastBottom, 118); assert.equal(safe.modalPad, 50); assert.equal(safe.topPad, 53);
});
// Guide de démarrage : choisir YouTube dès le premier écran, instructions exactes pour Google Takeout
await page.click('#btn-settings');
await page.click('[data-act="guide"]');
await page.waitForSelector('#guide [data-guide-plat="youtube"]');
const gy0 = (await page.innerText('#guide')).replace(/[\u00a0\u202f]/g, ' ');
await page.click('[data-guide-plat="youtube"]');
await page.screenshot({ path: join(SHOTS, '73-guide-choix.png') });
const gy = [];
for (let i = 0; i < 3; i++) { await page.click('[data-guide-next]'); gy.push(await page.evaluate(() => { const g = document.querySelector('#guide'), a = g.querySelector('[data-guide-takeout]'); return { step: g.querySelector('.g-body').dataset.step, text: g.innerText.replace(/[\u00a0\u202f]/g, ' '), href: a ? a.href : '', last: !!g.querySelector('[data-guide-import]') }; })); }
await page.screenshot({ path: join(SHOTS, '74-guide-youtube.png') });
await page.click('[data-guide-skip]');
check('guide : choix Instagram, YouTube, Snapchat ou TikTok dès le premier écran, puis les étapes Google Takeout (JSON conseillé, HTML lu)', () => {
  assert.match(gy0, /Quelle archive veux-tu importer[\s\S]*Instagram[\s\S]*YouTube et YouTube Music[\s\S]*Snapchat[\s\S]*TikTok[\s\S]*en JSON \(pas TXT\)/);
  assert.deepEqual(gy.map(x => x.step), ['2', '3', '4']);
  assert.equal(gy[0].href, 'https://takeout.google.com/'); assert.match(gy[0].text, /Tout désélectionner[\s\S]*YouTube et YouTube Music/);
  assert.match(gy[1].text, /Historique : JSON[\s\S]*HTML marche aussi[\s\S]*inutile de refaire l'export/);
  assert.match(gy[2].text, /sans le décompresser[\s\S]*watch-history\.json/); assert.ok(gy[2].last);
});

/* ---------- 13. Snapchat (5.1), sur la même base (Instagram et YouTube déjà là) ---------- */
const sc2 = SX.exp2.map(p => { const f = join(scDir, p.name); writeFileSync(f, p.buf); return f; });
const OC = snapOldChat(), ocFile = join(scDir, 'ancien', OC.name); writeFileSync(ocFile, OC.buf);
const HO = snapHtmlOnly(), hoFile = join(scDir, HO.name); writeFileSync(hoFile, HO.buf);
const OA = snapOtherAccount(), oaFile = join(scDir, OA.name); writeFileSync(oaFile, OA.buf);
const sResA = await importAny([sc1]);
await page.screenshot({ path: join(SHOTS, '80-snap-import.png') });
const sd1 = await dump(page);
check('Snapchat : premier export importé (discussions, snaps, amis, profil) ; médias et pages web jamais ouverts ; Instagram et YouTube intacts', () => {
  assert.equal(sd1.scm, SXE.chat1); assert.equal(sd1.scs, SXE.snaps1); assert.equal(sd1.scmem, 0);
  assert.deepEqual(sd1.scfr, [{ date: SXE.date1, n: SXE.friends1 }]); assert.equal(sd1.scacc[0].user, SXE.user);
  assert.match(sResA, /Snapchat\s*·\s*@robin_snap\s*·\s*export du 11 déc\. 2026/);
  assert.match(sResA, new RegExp(`Discussions : ${SXE.chat1} messages ajoutés`)); assert.match(sResA, new RegExp(`Snaps : ${SXE.snaps1} ajoutés`));
  assert.match(sResA, /Liste d'amis : 7 amis, datée du 11 déc\. 2026/);
  assert.match(sResA, /3 fichiers ignorés sans être ouverts/); assert.match(sResA, /1 autre fichier de données pas encore analysé/);
  assert.equal(sd1.act.length, ig12.act.length); assert.equal(sd1.msg, ig12.msg); assert.equal(sd1.ytw.length, y2.ytw.length);
});
const sResB = await importAny(sc2);
const sd2 = await dump(page);
check('Snapchat : second export (deux parties) fusionné sans doublon, Souvenirs sans lien de téléchargement, seconde liste d\'amis datée', () => {
  assert.equal(sd2.scm, SXE.chat); assert.equal(sd2.scs, SXE.snaps); assert.equal(sd2.scmem, SXE.mem);
  assert.deepEqual(sd2.scfr, [{ date: SXE.date1, n: SXE.friends1 }, { date: SXE.date2, n: SXE.friends2 }]);
  assert.match(sResB, new RegExp(`Discussions : ${SXE.chat - SXE.chat1} messages ajoutés, ${SXE.chat1} déjà connus`));
  assert.match(sResB, new RegExp(`Snaps : ${SXE.snaps - SXE.snaps1} ajoutés, ${SXE.snaps1} déjà connus`));
  assert.match(sResB, new RegExp(`Souvenirs : ${SXE.mem} ajoutés \\(liste seulement`));
  assert.match(sResB, new RegExp(`${SXE.media2} fichiers ignorés sans être ouverts`));
  assert.deepEqual(sd2.scmemKeys, ['a', 'h', 'lat', 'lon', 'tm', 'v']);
});
const sResC = await importAny(sc2);
const sd3 = await dump(page);
const sResD = await importAny([ocFile]);
const sd4 = await dump(page);
check('Snapchat : même export réimporté sans rien ajouter ; ancienne forme (fichier seul, 2021) ajoutée', () => {
  assert.equal(sd3.scm, sd2.scm); assert.equal(sd3.scs, sd2.scs); assert.equal(sd3.scmem, sd2.scmem); assert.equal(sd3.scfr.length, 2);
  assert.match(sResC, new RegExp(`Discussions : 0 messages ajoutés, ${SXE.chat} déjà connus`));
  assert.equal(sd4.scm, sd2.scm + OC.n); assert.match(sResD, /Discussions : 4 messages ajoutés/);
});
const sResE = await importAny([hoFile], /Rien n'a été importé/);
const sResF = await importAny([oaFile], /Rien n'a été importé/);
const sd5 = await dump(page);
check('Snapchat en HTML seulement, ou archive d\'un autre compte : expliqué pas à pas, rien d\'importé', () => {
  assert.match(sResE, /Cette archive est au format HTML\. Il faut du JSON\.[\s\S]*Redemander l'archive en JSON à Snapchat[\s\S]*Mes données[\s\S]*Exporter des fichiers JSON[\s\S]*Archive Snapchat au format HTML : Miroir a besoin du format JSON/);
  assert.match(sResF, /celle de @quelqu_un, mais Miroir contient déjà le Snapchat de @robin_snap/);
  assert.equal(sd5.scm, sd4.scm); assert.equal(sd5.scfr.length, 2); assert.equal(sd5.scacc.length, 1);
});
const scTotal = sd5.scs + sd5.scmMsg;
await page.click('[data-back]');
await page.waitForSelector('#btn-plat:not(.hidden)');
await page.click('#btn-plat');
await page.waitForSelector('.sheet [data-plat="snapchat"]');
const platTxt3 = await page.innerText('.sheet .body');
await page.click('.sheet [data-plat="snapchat"]');
await page.waitForSelector('#switch [data-pf="snaps"]');
await page.click('#nav button[data-v="accueil"]');
await page.click('#switch [data-pf="all"]');
await page.waitForSelector('#main .sc .hero');
const scNav = await labs(), scSw = await sws(), scHome = await fullText(page);
await page.screenshot({ path: join(SHOTS, '81-snap-accueil.png') });
await page.evaluate(() => { document.querySelector('#main').scrollTop = 1400; });
await page.waitForTimeout(200);
await page.screenshot({ path: join(SHOTS, '82-snap-accueil-suite.png') });
await page.click('#switch [data-pf="snaps"]'); await page.waitForTimeout(200);
const scHomeS = await page.textContent('#main .hero .big');
await page.click('#switch [data-pf="msgs"]'); await page.waitForTimeout(200);
const scHomeM = await page.textContent('#main .hero .big');
await page.click('#switch [data-pf="all"]'); await page.waitForTimeout(200);
check('accueil Snapchat : sélecteur à trois plateformes, onglets et filtre au vocabulaire de Snapchat, chiffres clés', () => {
  assert.match(platTxt3, /Instagram[\s\S]*YouTube & YouTube Music[\s\S]*Snapchat[\s\S]*snaps et messages[\s\S]*TikTok[\s\S]*Pas encore importé/);
  assert.deepEqual(scNav, ['Accueil', 'Amis', 'Activité', 'Anecdotes']); assert.deepEqual(scSw, ['Tout', 'Snaps', 'Messages']);
  assert.match(scHome, /Snapchat\s*Robin\s*@robin_snap/);
  assert.equal(big(scHome.match(/\n([\d\s\u202f]+)\n/)[1]), scTotal);
  assert.equal(big(scHomeS), sd5.scs); assert.equal(big(scHomeM), sd5.scmMsg);
  assert.match(scHome, /Entre le 11 déc\. 2026 et le 20 déc\. 2026 : \+1 ami, −1/);
  assert.match(scHome, /Ami n° 1\s*Emma 🌸/); assert.match(scHome, /Plus longue série\s*26\s*jours\s*avec Emma 🌸 · en cours/);
  assert.match(scHome, /Score Snap\s*45\s678/); assert.match(scHome, /Souvenirs\s*32/);
  assert.match(scHome, /Tes meilleurs amis[\s\S]*Emma 🌸[\s\S]*@emma_s/);
  assert.match(scHome, /Ce que couvre ton archive[\s\S]*Snapchat ne garde qu'une partie[\s\S]*Discussions[\s\S]*Snaps[\s\S]*Souvenirs[\s\S]*2 listes datées/);
});
// « Ce jour-là » (horloge fixée au 20 décembre 2026) : Souvenirs, échanges et amitiés à la même date
const scOtd = await page.innerText('#scotd');
await page.click('#scotd [data-scday="2025-12-20"]');
await page.waitForSelector('.sheet.day-sheet .plist');
const scDay = await page.evaluate(() => [...document.querySelectorAll('.sheet.on')].pop().innerText);
await page.screenshot({ path: join(SHOTS, '83-snap-journee.png') });
await closeSheet();
check('ce jour-là Snapchat : Souvenirs, échanges et nouvelle amitié le 20 décembre des années précédentes, détail de la journée', () => {
  assert.match(scOtd, /2025[\s\S]*Souvenir enregistré[\s\S]*2 échanges[\s\S]*Emma 🌸[\s\S]*2024[\s\S]*Souvenir[\s\S]*2023[\s\S]*Nina rejoint tes amis/);
  assert.match(scDay, /Samedi 20 décembre 2025[\s\S]*1 Souvenir enregistré[\s\S]*Joyeux anniversaire de rencontre[\s\S]*Déjà un an, incroyable/);
});
// Amis : classement, flammes, sans retour, liste, groupes, historique
await page.click('#nav button[data-v="relations"]');
await page.waitForSelector('#sclist .rk');
const frTop = await page.$$eval('#sclist .rk .main > .t', e => e.map(x => x.textContent));
await page.screenshot({ path: join(SHOTS, '84-snap-amis.png') });
const tabTxt = {};
for (const k of ['series', 'equilibre', 'tous', 'groupes', 'historique']) {
  await page.click(`[data-sctab="${k}"]`); await page.waitForTimeout(150);
  tabTxt[k] = await fullText(page);
  if (k === 'series') await page.screenshot({ path: join(SHOTS, '85-snap-flammes.png') });
}
await page.click('[data-sctab="tous"]'); await page.fill('#scq', 'zoe'); await page.waitForTimeout(150);
const tousZoe = await page.$$eval('#sclist .prow', e => e.length);
await page.fill('#scq', ''); await page.click('[data-scsort="old"]'); await page.waitForTimeout(150);
const tousOld = await page.$$eval('#sclist .prow .main > .t', e => e.map(x => x.textContent));
check('amis Snapchat : classement (My AI et le groupe exclus), séries, sans retour, liste triée et filtrée, groupes, historique', () => {
  assert.equal(frTop[0], 'Emma 🌸'); assert.ok(!frTop.some(t => /my_ai|potes/i.test(t)), frTop.join(','));
  assert.match(tabTxt.series, /Séries : jours de suite avec au moins un échange, snap ou message, envoyé ou reçu\.[\s\S]*Séries\s*5[\s\S]*En cours\s*1[\s\S]*Emma 🌸[\s\S]*depuis le 25 nov\. 2026 · son record\s*26 j[\s\S]*Terminées\s*4[\s\S]*Lucas[\s\S]*6 j[\s\S]*tom_old[\s\S]*3 j[\s\S]*La journée bascule à 4 h/);
  assert.equal((tabTxt.series.match(/\b26\b/g) || []).length, 1, 'série en cours = record : 26 écrit une seule fois');
  assert.ok(!/Flamme/i.test(tabTxt.series));
  assert.match(tabTxt.equilibre, /Ils ne te renvoient pas tes snaps\s*1[\s\S]*Zoé[\s\S]*8 snaps envoyés, aucun reçu[\s\S]*Aucune trace de réponse de ta part\s*1[\s\S]*Snapchat ne garde presque aucun snap envoyé[\s\S]*hugo_m[\s\S]*6 snaps reçus/);
  assert.ok(!/Tu ne leur renvoies pas/.test(tabTxt.equilibre));
  assert.match(tabTxt.tous, /Tous tes amis\s*7[\s\S]*Ajouté en retour/);
  assert.equal(tousZoe, 1); assert.equal(tousOld[0], 'Paul');
  assert.match(tabTxt.groupes, /Les potes 🍕[\s\S]*15 messages, dont 3 de toi · 4 participants vus/);
  assert.match(tabTxt.historique, /D'un export à l'autre[\s\S]*Du 11 déc\. 2026 au 20 déc\. 2026 :\s*\+1\s*−1[\s\S]*Supprimés de tes amis\s*1[\s\S]*Ancien pote[\s\S]*Bloqués\s*1[\s\S]*Demandes envoyées, sans réponse\s*1[\s\S]*Demandes reçues, en attente\s*1/);
});
// Fiche d'un ami et discussion
await page.click('[data-sctab="top"]');
await page.waitForSelector('#sclist .rk');
await page.click('#sclist .rk');
await page.waitForSelector('.sheet.on #sc-pm svg');
await page.waitForTimeout(400);
const ficheEmma = await page.evaluate(() => [...document.querySelectorAll('.sheet.on')].pop().innerText);
await page.screenshot({ path: join(SHOTS, '86-snap-fiche.png') });
await page.click('.sheet.on [data-scconv]');
await page.waitForSelector('.sheet.on .reader .msg');
await page.waitForTimeout(400);
const discEmma = await page.evaluate(() => { const s0 = [...document.querySelectorAll('.sheet.on')].pop(); return { text: s0.innerText, me: s0.querySelectorAll('.msg.me').length, sys: s0.querySelectorAll('.msg.sys').length, older: !s0.querySelector('[data-scolder]').classList.contains('hidden') }; });
await page.screenshot({ path: join(SHOTS, '87-snap-discussion.png') });
await closeSheet(); await closeSheet();
check('fiche Snapchat : ami depuis (source), qui envoie quoi (envois sous-estimés), série en cours, repères, mois et heures ; discussion avec snaps et messages', () => {
  assert.match(ficheEmma, /Emma 🌸\s*@emma_s\s*Ami depuis le 2 sept\. 2019 · Ajouté en retour/);
  assert.match(ficheEmma, /snaps échangés[\s\S]*messages[\s\S]*jours d'échange[\s\S]*Qui envoie quoi[\s\S]*Snaps[\s\S]*Messages/);
  assert.match(ficheEmma, /Qui envoie quoi[\s\S]*Snapchat n'exporte pas les Snaps envoyés non enregistrés en Souvenirs : tes envois sont donc sous-estimés\./);
  assert.match(ficheEmma, /Plus longue série\s*26 jours d'échanges de suite\s*depuis le 25 nov\. 2026 · toujours en cours au dernier export/);
  assert.ok(!/Série en cours :/.test(ficheEmma) && (ficheEmma.match(/26 jours/g) || []).length === 1, 'série en cours = record, dite une fois');
  assert.ok(!/Pseudo probablement changé|Associer à un ami/.test(ficheEmma));
  assert.match(ficheEmma, /En médiane, tu réponds en/);
  assert.match(discEmma.text, /Premier[\s\S]*Second/); assert.match(discEmma.text, /note vocale/); assert.match(discEmma.text, /Snap envoyé · (photo|vidéo)/);
  assert.match(discEmma.text, /message non conservé/); assert.match(discEmma.text, /enregistré/);
  assert.ok(discEmma.me > 10 && discEmma.sys > 10);
});
// Pseudo renommé (5.1.1) : piste horaire, association, dissociation, association à la main ; jamais rien d'automatique
const sheetTxt = () => page.evaluate(() => [...document.querySelectorAll('.sheet.on')].pop().innerText);
const aliasKv = () => page.evaluate(() => new Promise(res => { const q = indexedDB.open('miroir'); q.onsuccess = () => { const g = q.result.transaction('kv').objectStore('kv').get('scalias|sc'); g.onsuccess = () => { res(g.result ? g.result.v : null); q.result.close(); }; }; }));
await page.click('#sclist [data-scp="tom_old"]');
await page.waitForSelector('.sheet.on [data-scalias]');
const ficheOld = await sheetTxt();
const alias0 = await aliasKv();
await page.click('.sheet.on [data-scalias="tom_old|tom_v"]');
await toastWait(page, /Associé|impossible/);
await page.waitForSelector('.sheet.on [data-scunalias="tom_old"]');
const ficheTom = await sheetTxt();
const alias1 = await aliasKv();
await closeSheet();
await page.click('#nav button[data-v="accueil"]'); await page.click('#nav button[data-v="relations"]');
await page.waitForSelector('#sclist .rk');
const topAl = await page.innerText('#sclist');
await page.click('[data-sctab="series"]'); await page.waitForTimeout(150);
const serAl = await page.innerText('#sclist');
await page.click('[data-sctab="tous"]'); await page.waitForTimeout(150);
await page.click('#sclist [data-scp="tom_v"]');
await page.waitForSelector('.sheet.on [data-scunalias="tom_old"]');
await page.click('.sheet.on [data-scunalias="tom_old"]');
await toastWait(page, /Dissocié|impossible/);
await page.waitForSelector('.sheet.on [data-scpick="tom_old"]');
const ficheBack = await sheetTxt();
const alias2 = await aliasKv();
// À la main, hors fenêtre horaire : n'importe quel ami de la liste (ici Paul, qui a déjà sa propre discussion)
await page.click('.sheet.on [data-scpick="tom_old"]');
await page.waitForSelector('.sheet.on #scaq');
const pickTxt = await sheetTxt();
await page.fill('.sheet.on #scaq', 'paul'); await page.waitForTimeout(150);
const pickN = await page.$$eval('.sheet.on #scal [data-scalias]', e => e.length);
await page.click('.sheet.on #scal [data-scalias="tom_old|paul_d"]');
await toastWait(page, /Associé|impossible/);
await page.waitForSelector('.sheet.on [data-scunalias="tom_old"]');
const fichePaul = await sheetTxt();
const paulConvs = await page.$$eval('.sheet.on [data-scconv]', e => e.map(x => x.dataset.scconv));
await page.click('.sheet.on [data-scunalias="tom_old"]');
await toastWait(page, /Dissocié|impossible/);
await page.waitForSelector('.sheet.on [data-scpick="tom_old"]');
// Et de nouveau la bonne association, gardée pour la sauvegarde plus bas
await page.click('.sheet.on [data-scalias="tom_old|tom_v"]');
await toastWait(page, /Associé|impossible/);
await page.waitForSelector('.sheet.on [data-scunalias="tom_old"]');
const alias3 = await aliasKv();
await closeSheet();
check('pseudo renommé : piste horaire proposée sans rien associer ; association et dissociation réversibles, reflétées partout', () => {
  assert.equal(alias0, null);
  assert.match(ficheOld, /tom_old[\s\S]*Pas dans ta liste d'amis au dernier export[\s\S]*Pseudo probablement changé \? Associer à Tom \(@tom_v\)[\s\S]*Ami ajouté 9 s avant votre premier échange[\s\S]*Associer[\s\S]*Associer à un ami…/);
  assert.match(ficheOld, /Plus longue série\s*3 jours d'échanges de suite\s*du 14 déc\. 2026 au 16 déc\. 2026/); // 16 déc. 1 h 30 compte pour le 15 (bascule à 4 h)
  assert.deepEqual(alias1, { tom_old: 'tom_v' });
  assert.match(ficheTom, /Tom\s*@tom_v\s*Ami depuis le 14 déc\. 2026 · Ajout rapide\s*Ancien pseudo associé : @tom_old\.\s*Dissocier/);
  assert.ok(!/Pas dans ta liste|Pseudo probablement changé/.test(ficheTom));
  assert.match(ficheTom, /Plus longue série\s*3 jours/);
  assert.match(topAl, /Tom\s*@tom_v/); assert.ok(!/tom_old/.test(topAl), topAl); assert.match(serAl, /Tom\s*@tom_v[\s\S]*3 j/);
  assert.equal(alias2, null); assert.match(ficheBack, /tom_old[\s\S]*Pas dans ta liste d'amis[\s\S]*Pseudo probablement changé \? Associer à Tom/);
  assert.match(pickTxt, /Associer à un ami[\s\S]*Sans aucun échange dans tes exports[\s\S]*Tom[\s\S]*Les autres[\s\S]*Emma 🌸/);
  assert.equal(pickN, 1);
  assert.match(fichePaul, /Paul\s*@paul_d\s*Ami depuis le 1 avr\. 2018[\s\S]*Ancien pseudo associé : @tom_old/);
  assert.deepEqual(paulConvs.sort(), ['paul_d', 'tom_old']);
  assert.deepEqual(alias3, { tom_old: 'tom_v' });
});
// Base remplie par la 5.1.0 (statistiques Snapchat de version 1, avec des « flammes ») : recalcul au lancement, sans réimport
const kvGet = k => page.evaluate(k0 => new Promise(res => { const q = indexedDB.open('miroir'); q.onsuccess = () => { const g = q.result.transaction('kv').objectStore('kv').get(k0); g.onsuccess = () => { res(g.result ? g.result.v : null); q.result.close(); }; }; }), k);
await page.evaluate(() => new Promise(res => { const q = indexedDB.open('miroir'); q.onsuccess = () => { const db = q.result, t = db.transaction('kv', 'readwrite'), o = t.objectStore('kv'); const g = o.get('scagg|sc'); g.onsuccess = () => { const v = g.result.v; v.v = 1; v.flames = v.series; delete v.series; delete v.renamed; delete v.alias; o.put({ k: 'scagg|sc', v }); o.put({ k: 'scaggv|sc', v: 1 }); }; t.oncomplete = () => { db.close(); res(); }; }; }));
const s510 = await dump(page);
await page.goto(URL0);
await page.waitForFunction(() => new Promise(res => { const q = indexedDB.open('miroir'); q.onsuccess = () => { const g = q.result.transaction('kv').objectStore('kv').get('scaggv|sc'); g.onsuccess = () => { res(!!g.result && g.result.v >= 2); q.result.close(); }; }; }), null, { timeout: 60000 });
await page.waitForSelector('#btn-plat:not(.hidden)');
const agg511 = await kvGet('scagg|sc');
const s511 = await dump(page);
await page.click('#btn-plat'); await page.waitForSelector('.sheet [data-plat="snapchat"]'); await page.click('.sheet [data-plat="snapchat"]');
await page.waitForSelector('#nav button[data-v="relations"]');
await page.click('#nav button[data-v="relations"]'); await page.waitForSelector('[data-sctab="series"]');
await page.click('[data-sctab="series"]'); await page.waitForTimeout(150);
const ser511 = await page.innerText('#main');
check('base de la 5.1.0 ouverte par la 5.1.1 : séries recalculées au lancement, sans réimport ; association gardée', () => {
  assert.ok(!agg511.flames && agg511.series && agg511.series[0][2] === 26, JSON.stringify(agg511.series && agg511.series[0]));
  assert.equal(s511.scm, s510.scm); assert.equal(s511.scs, s510.scs); assert.equal(s511.scmem, s510.scmem); assert.deepEqual(s511.scfr, s510.scfr);
  assert.equal(s511.scacc[0].imports, s510.scacc[0].imports);
  assert.deepEqual(s511.kv['scalias|sc'], { tom_old: 'tom_v' });
  assert.match(ser511, /Séries[\s\S]*Emma 🌸[\s\S]*26 j[\s\S]*Tom[\s\S]*3 j/);
});
// Activité : années, horloge, snaps, messages, Souvenirs, lieux, amis, profil
await page.click('#nav button[data-v="activite"]');
await page.waitForSelector('#sc-annees .hb');
const scAct = await page.innerText('#main');
const radar = await page.evaluate(() => ({ pts: document.querySelectorAll('#sc-lieux svg.radar .pt').length, home: !!document.querySelector('#sc-lieux svg.radar .home'), rings: document.querySelectorAll('#sc-lieux svg.radar .ring').length }));
await page.screenshot({ path: join(SHOTS, '88-snap-activite.png') });
await page.click('[data-scjump="lieux"]'); await page.waitForTimeout(300);
await page.screenshot({ path: join(SHOTS, '89-snap-lieux.png') });
await page.click('[data-scjump="profil"]'); await page.waitForTimeout(300);
await page.screenshot({ path: join(SHOTS, '90-snap-profil.png') });
check('activité Snapchat : années, horloge, snaps, messages, Souvenirs, rayon d\'action, amis, ce que Snapchat sait (sans e-mail, téléphone ni IP)', () => {
  for (const h2 of ['Année par année', 'Ton horloge', 'Tes snaps', 'Tes messages', 'Tes Souvenirs', 'Lieux de tes Souvenirs', 'Tes amis', 'Ce que Snapchat sait de toi']) assert.ok(scAct.includes(h2), h2);
  assert.match(scAct, /Qui fait des captures d'écran[\s\S]*Lucas/);
  assert.match(scAct, /Notes vocales\s*\d+/);
  assert.match(scAct, /4\s*lieux différents[\s\S]*5\s?8\d\d\s?km[\s\S]*3\s*escapades/);
  assert.match(scAct, /Comment vous vous êtes ajoutés[\s\S]*Ajout rapide/);
  assert.match(scAct, /Score Snap[\s\S]*Ouvertures de l'appli\s*12\s345[\s\S]*Comédie/);
  assert.ok(!/203\.0\.113|example\.invalid|\+336/.test(scAct));
  assert.deepEqual(radar, { pts: 3, home: true, rings: 5 });
});
// Anecdotes : faits Snapchat, sources cliquables, image de partage
await page.click('#nav button[data-v="anecdotes"]');
await page.waitForSelector('#anec .bubble[data-fact]');
const scN = +(await page.textContent('#anec .anec-nav .faint')).split(' sur ')[1];
const scFacts = [];
for (let i = 0; i < scN; i++) { scFacts.push(await page.evaluate(() => ({ id: document.querySelector('#anec .bubble').dataset.fact, t: document.querySelector('#anec .fact').innerText, src: !!document.querySelector('#anec [data-scfsrc]') }))); if (i < scN - 1) await page.click('[data-scanec="next"]'); }
const toScFact = async id => { for (let i = 0; i < scN + 1; i++) { if ((await page.getAttribute('#anec .bubble', 'data-fact')) === id) return; await page.click('[data-scanec="next"]'); } throw new Error('anecdote absente : ' + id); };
await toScFact('serie-ami');
await page.screenshot({ path: join(SHOTS, '91-snap-anecdote.png') });
await page.click('[data-scfsrc]');
await page.waitForSelector('.sheet.on .ent-head');
const scSrc = await page.evaluate(() => [...document.querySelectorAll('.sheet.on')].pop().querySelector('.ent-head').innerText);
await closeSheet();
const scPng = () => pngOf('[data-scanec="share"]');
const scImg1 = await scPng();
await page.click('#btn-discreet');
const scImg2 = await scPng();
await page.click('#btn-discreet');
writeFileSync(join(SHOTS, '92-snap-partage.png'), scImg1.buf); writeFileSync(join(SHOTS, '93-snap-partage-discret.png'), scImg2.buf);
const sp1 = await pxStats(scImg1.buf), sp2 = await pxStats(scImg2.buf);
check('anecdotes Snapchat : faits tirés des exports, chacun avec sa source ; image de partage aux noms floutés en mode discret', () => {
  const ids = scFacts.map(f => f.id);
  for (const id of ['ami1', 'serie-ami', 'sans-retour', 'ancien-ami', 'souvenirs', 'loin', 'escapades', 'vocaux', 'captures', 'groupe', 'score', 'anciennete']) assert.ok(ids.includes(id), id + ' / ' + ids.join(','));
  assert.ok(scFacts.every(f => f.src));
  assert.match(scFacts.find(f => f.id === 'serie-ami').t, /Ta plus longue série d'échanges\s*: 26 jours de suite avec Emma 🌸, depuis le .+, toujours en cours/);
  assert.ok(!ids.includes('serie-cours'));
  assert.ok(!scFacts.some(f => /flamme/i.test(f.t)));
  assert.match(scFacts.find(f => f.id === 'loin').t, /Ton Souvenir le plus lointain a été pris à 5\s?8\d\d km/);
  assert.match(scSrc, /Emma 🌸/);
  assert.equal(scImg1.name, 'miroir-anecdote-snap-serie-ami-carre.png'); assert.equal(sp1.w, 1080); assert.equal(sp1.h, 1080);
  assert.ok(sp2.white < sp1.white - 150, 'noms floutés : ' + sp1.white + ' → ' + sp2.white);
});
// Recherche globale : messages écrits, amis, groupes
await page.click('#btn-search');
await page.waitForSelector('#scsq');
const scSearch = async q => { await page.fill('#scsq', q); await page.waitForFunction(q0 => document.querySelector('#scsq').value === q0 && /résultat/.test((document.querySelector('#scsres .search-count') || {}).textContent || ''), q); await page.waitForTimeout(300); return page.innerText('#scsres'); };
const ss1 = await scSearch('cafe'), ss2 = await scSearch('LUCAS'), ss3 = await scSearch('potes'), ss4 = await scSearch('gard');
await page.click('[data-scsmode="contains"]'); await page.waitForTimeout(300);
const ss5 = await page.innerText('#scsres');
await page.click('[data-scsmode="word"]');
await scSearch('cafe');
await page.screenshot({ path: join(SHOTS, '94-snap-recherche.png') });
await page.click('#scsres [data-scfocus]');
await page.waitForSelector('.sheet.on .mwrap.focus');
const ssFocus = await page.evaluate(() => [...document.querySelectorAll('.sheet.on')].pop().querySelector('.mwrap.focus').innerText);
await closeSheet(); await closeSheet();
check('recherche Snapchat : messages (sans accents), amis par nom ou pseudo, groupes, « contient » ; ouverture au bon message', () => {
  assert.match(ss1, /^7 résultats[\s\S]*Messages\s*7[\s\S]*On se voit au café demain/);
  assert.match(ss2, /Amis\s*1[\s\S]*Lucas/); assert.match(ss3, /Groupes\s*1[\s\S]*Les potes 🍕/);
  assert.match(ss4, /^0 résultat/); assert.match(ss5, /gardé/);
  assert.match(ssFocus, /café/);
});
// Mode discret : aucun nom, pseudo, texte, groupe ni lieu lisible sur les écrans Snapchat
const SC_SECRET = ['Emma', 'emma_s', 'Lucas', 'lucas_b', 'Zoé', 'zoe_r', 'hugo_m', 'Les potes', 'au café', 'robin_snap', 'Joyeux anniversaire', 'Ancien pote', '48.8566', '40.7128'];
const scLeaks = () => page.evaluate(list => {
  const out = [];
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let nd = w.nextNode(); nd; nd = w.nextNode()) {
    const txt = nd.textContent;
    if (!txt.trim() || !list.some(x => txt.includes(x))) continue;
    const el = nd.parentElement;
    if (!el || el.closest('#toast') || !el.getClientRects().length) continue;
    let hidden = false, blurred = false;
    for (let e = el; e; e = e.parentElement) { const cs = getComputedStyle(e); if (cs.visibility === 'hidden' || cs.display === 'none') hidden = true; if (cs.filter && cs.filter.includes('blur')) blurred = true; }
    if (!hidden && !blurred) out.push(txt.trim().slice(0, 70));
  }
  return out;
}, SC_SECRET);
await page.click('#btn-discreet');
const scLeak = {};
await page.click('#nav button[data-v="accueil"]'); await page.waitForTimeout(200); scLeak.accueil = await scLeaks();
await page.click('#scotd [data-scday="2025-12-20"]'); await page.waitForSelector('.sheet.day-sheet .plist'); scLeak.journee = await scLeaks(); await closeSheet();
await page.click('#nav button[data-v="relations"]'); await page.waitForTimeout(200);
for (const k of ['top', 'series', 'equilibre', 'tous', 'groupes', 'historique']) { await page.click(`[data-sctab="${k}"]`); await page.waitForTimeout(120); const [d] = await page.$$('#sclist details'); if (d) await d.click(); scLeak['amis-' + k] = await scLeaks(); }
await page.click('[data-sctab="top"]'); await page.click('#sclist .rk'); await page.waitForSelector('.sheet.on #sc-pm svg'); scLeak.fiche = await scLeaks();
await page.click('.sheet.on [data-scconv]'); await page.waitForSelector('.sheet.on .reader .msg'); scLeak.discussion = await scLeaks();
await page.screenshot({ path: join(SHOTS, '95-snap-mode-discret.png') });
await closeSheet(); await closeSheet();
await page.click('#nav button[data-v="activite"]'); await page.waitForTimeout(200); scLeak.activite = await scLeaks();
await page.click('#nav button[data-v="anecdotes"]'); await page.waitForTimeout(200); scLeak.anecdotes = await scLeaks();
await page.click('#btn-search'); await page.fill('#scsq', 'cafe'); await page.waitForSelector('#scsres .search-count'); await page.waitForTimeout(300); scLeak.recherche = await scLeaks(); await closeSheet();
await page.click('#btn-settings'); await page.click('#sc-card summary'); scLeak.reglages = await scLeaks();
await page.click('[data-back]');
await page.click('#btn-discreet');
check('mode discret Snapchat : aucun nom, pseudo, message, groupe ni coordonnée lisible ; chiffres lisibles', () => {
  for (const [k, v] of Object.entries(scLeak)) assert.deepEqual(v, [], k + ' : ' + v.join(' | '));
});
await page.click('#btn-settings');
// Sauvegarde et restauration : les données YouTube et Snapchat suivent
const [bkYT] = await Promise.all([page.waitForEvent('download'), (async () => { await page.click('[data-act="backup"]'); await page.waitForSelector('.modal'); await page.click('.modal .btn.pri'); })()]);
const bkPath = join(work, 'yt.miroir');
writeFileSync(bkPath, readFileSync(await bkYT.path()));
if (!(await page.isVisible('[data-ywipe]'))) await page.click('#yt-card summary'); // la ligne de Réglages est repliée depuis la 5.4.0
await page.click('[data-ywipe]');
await page.click('.modal .btn.danger');
await toastWait(page, /YouTube effacé|impossible/);
const wipedYT = await dump(page);
if (!(await page.isVisible('[data-scwipe]'))) await page.click('#sc-card summary'); // la ligne de Réglages est repliée depuis la 5.4.0
await page.click('[data-scwipe]');
await page.click('.modal .btn.danger');
await toastWait(page, /Snapchat effacé|impossible/);
const wipedSC = await dump(page);
await page.setInputFiles('#restore-file', bkPath);
await page.click('.modal .btn.danger');
await toastWait(page, /Restauration terminée|incorrect|impossible/, 120000);
const restoredYT = await dump(page);
check('YouTube : effacé seul (Instagram intact), puis rendu par la sauvegarde', () => {
  assert.equal(wipedYT.ytw.length, 0); assert.equal(wipedYT.ytacc.length, 0); assert.equal(wipedYT.act.length, ig12.act.length);
  assert.equal(restoredYT.ytw.length, y2.ytw.length); assert.equal(restoredYT.yts, y2.yts); assert.equal(restoredYT.ytc.length, y2.ytc.length);
  assert.equal(restoredYT.act.length, ig12.act.length);
});
check('Snapchat : effacé seul (Instagram intact), puis rendu par la sauvegarde avec ses statistiques', () => {
  assert.equal(wipedSC.scm, 0); assert.equal(wipedSC.scs, 0); assert.equal(wipedSC.scmem, 0); assert.equal(wipedSC.scfr.length, 0); assert.equal(wipedSC.scacc.length, 0);
  assert.equal(wipedSC.act.length, ig12.act.length);
  assert.equal(restoredYT.scm, sd5.scm); assert.equal(restoredYT.scs, sd5.scs); assert.equal(restoredYT.scmem, sd5.scmem); assert.deepEqual(restoredYT.scfr, sd5.scfr);
  assert.equal(restoredYT.kv['scaggv|sc'], 3); assert.deepEqual(restoredYT.kv['scalias|sc'], { tom_old: 'tom_v' }); // pseudo associé gardé par la sauvegarde
});
await ctx.close();
}

/* ---------- 14. Base remplie par la 5.0 (Instagram et YouTube) ouverte avec la 5.1 : ni réimport ni recalcul ---------- */
if (part('e')) {
  const prof14 = mkdtempSync(join(tmpdir(), 'miroir-50-'));
  await srv.sert({ root: V50 });
  ({ ctx, page } = await open(prof14));
  await page.goto(URL0);
  await page.waitForSelector('[data-act="pick"]');
  await page.waitForSelector('#guide'); await page.click('[data-guide-skip]');
  await importZips(page, [zipA, zipB]);
  await importAny(ytFiles);
  const b50 = await dump(page);
  const stamps = () => page.evaluate(async () => {
    const db = await new Promise(r => { const q = indexedDB.open('miroir'); q.onsuccess = () => r(q.result); });
    const get = k => new Promise(r => { const q = db.transaction('kv').objectStore('kv').get(k); q.onsuccess = () => r(q.result && q.result.v); });
    const o = { ig: (await get('agg|test_public')).at, yt: (await get('ytagg|yt')).at, ytv: await get('ytaggv|yt') };
    db.close();
    return o;
  });
  const st50 = await stamps();
  await ctx.close();
  await srv.sert({ root: CUR });
  ({ ctx, page } = await open(prof14));
  await page.goto(URL0);
  await page.waitForSelector('#switch button');
  await page.waitForTimeout(1200);
  const t14 = await page.textContent('#toast');
  const a51 = await dump(page), st51 = await stamps();
  const home14 = await page.innerText('#main');
  await page.screenshot({ path: join(SHOTS, '96-base-50-ouverte-51.png') });
  check('5.0 → 5.x : base remplie par la 5.0 ouverte telle quelle (base v8 depuis la 5.5, schéma 5), sans réimport ni recalcul ; Instagram et YouTube intacts', () => {
    assert.equal(b50.version, 4); assert.equal(b50.kv.schema, 5);
    assert.equal(a51.version, 10); assert.equal(a51.kv.schema, 5);
    for (const st of ['scm', 'scs', 'scmem', 'scfr', 'scacc']) { assert.ok(!b50.stores.includes(st)); assert.ok(a51.stores.includes(st), 'magasin ' + st); }
    assert.ok(!/mises à jour|Nouvelles statistiques|Calcul/.test(t14 || ''), 'aucun recalcul : ' + t14);
    assert.deepEqual(st51, st50);
    assert.deepEqual(a51.accounts, b50.accounts); assert.deepEqual(a51.act, b50.act); assert.equal(a51.msg, b50.msg); assert.deepEqual(a51.convs, b50.convs);
    assert.deepEqual(a51.links, b50.links); assert.deepEqual(a51.rels, b50.rels); assert.deepEqual(a51.ytw, b50.ytw); assert.equal(a51.yts, b50.yts); assert.deepEqual(a51.ytc, b50.ytc); assert.deepEqual(a51.ytacc, b50.ytacc);
    assert.match(home14, /YouTube/);
  });
  // Snapchat s'ajoute à côté, sans rien toucher
  const r14 = await importAny([sc1]);
  const c51 = await dump(page);
  await page.click('[data-back]');
  await page.click('#btn-plat');
  await page.waitForSelector('.sheet [data-plat="snapchat"]');
  const plat14 = await page.innerText('.sheet .body');
  await closeSheet();
  check('5.1 : Snapchat ajouté à côté d\'Instagram et de YouTube venus de la 5.0', () => {
    assert.match(r14, /Snapchat/); assert.equal(c51.scm, SXE.chat1);
    assert.deepEqual(c51.act, b50.act); assert.deepEqual(c51.ytw, b50.ytw);
    assert.match(plat14, /Instagram[\s\S]*2 comptes[\s\S]*YouTube[\s\S]*Snapchat[\s\S]*snaps et messages/);
  });
  await ctx.close();
}

/* ---------- 15. YouTube : historique en HTML (format par défaut de Google), le cas de l'amie ---------- */
if (part('f')) {
  const prof15 = mkdtempSync(join(tmpdir(), 'miroir-ythtml-'));
  await srv.sert({ root: CUR });
  ({ ctx, page } = await open(prof15));
  await page.goto(URL0);
  await page.waitForSelector('[data-act="pick"]');
  await page.waitForSelector('#guide'); await page.click('[data-guide-skip]');
  const TH = ytTakeoutHtml(TK, 'vrai'), thFile = join(work, 'html-' + TH.name); writeFileSync(thFile, TH.buf);
  const TF = ytTakeoutHtml(TK, 'faux'), tfFile = join(work, 'faux-' + TF.name); writeFileSync(tfFile, TF.buf);
  const h1 = await importAny([thFile]);
  await page.screenshot({ path: join(SHOTS, '97-yt-html-import.png') });
  const d1 = await dump(page);
  const real = TK.W.filter(w => !w.details);
  check('YouTube en HTML : l\'historique des pages web est lu (fini les « 0 visionnages » et les 2 fichiers ignorés), mêmes entrées que le JSON', () => {
    assert.equal(d1.ytw.length, TK.EXPECT.watch); assert.equal(d1.yts, TK.EXPECT.searches);
    assert.equal(d1.ytw.filter(r => r.ad).length, TK.EXPECT.ads); assert.equal(d1.ytw.filter(r => r.g).length, TK.EXPECT.gone);
    assert.equal(d1.ytw.filter(r => !r.ad && r.m).length, real.filter(w => w.header === 'YouTube Music').length);
    assert.ok(d1.ytw.every(r => r.x === 1));
    assert.match(h1, new RegExp(`Historique : ${TK.EXPECT.watch} visionnages et écoutes ajoutés`));
    assert.match(h1, new RegExp(`Historique lu dans les pages web de Google \\(format HTML, celui par défaut\\) : ${TK.EXPECT.watch} visionnages et écoutes, ${TK.EXPECT.searches} recherches\\. Heures à la seconde près`));
    assert.match(h1, /2 fichiers ignorés sans être ouverts/); // la vidéo et la page d'accueil de l'archive, plus l'historique
    assert.ok(!/fuseau|recalé/.test(h1));
  });
  await page.click('[data-back]');
  await page.waitForSelector('#switch [data-pf]');
  const htmlHome = await page.innerText('#main');
  const h2 = await importAny(ytFiles);
  const d2 = await dump(page);
  const h3 = await importAny([thFile]);
  const d3 = await dump(page);
  const h4 = await importAny([tfFile]);
  const d4 = await dump(page);
  check('YouTube : le JSON importé ensuite précise les entrées HTML (à la milliseconde) sans doublon ; la page HTML réimportée n\'ajoute rien', () => {
    assert.match(htmlHome, /DAMBALLAH|Science Étonnante/);
    assert.equal(d2.ytw.length, TK.EXPECT.watch); assert.ok(d2.ytw.every(r => !r.x)); assert.equal(d2.yts, TK.EXPECT.searches);
    assert.match(h2, new RegExp(`Historique : 0 visionnages et écoutes ajoutés, ${TK.EXPECT.watch} déjà connus`));
    assert.match(h2, new RegExp(`${TK.EXPECT.watch + TK.EXPECT.searches} entrées lues auparavant en HTML, précisées à la milliseconde par ce JSON`));
    assert.equal(d3.ytw.length, TK.EXPECT.watch); assert.match(h3, new RegExp(`Historique : 0 visionnages et écoutes ajoutés, ${TK.EXPECT.watch} déjà connus`));
  });
  check('YouTube : page HTML au fuseau faux (« UTC » au lieu de l\'heure de Paris) recalée sur les données déjà là, été comme hiver : aucun doublon', () => {
    assert.equal(d4.ytw.length, TK.EXPECT.watch); assert.equal(d4.yts, TK.EXPECT.searches);
    assert.match(h4, /Fuseau horaire des pages recalé sur l'heure du téléphone \(heure d'été comprise\)/);
  });
  await ctx.close();
}

/* ---------- 16 (5.1.2). Base remplie par la 5.1.1, ouverte avec la 5.1.2 ---------- */
if (part('g')) {
  const SX16 = snapExports(new Date(2026, 11, 20, 12));
  const sFiles16 = SX16.exp2.map(p0 => { const f = join(work, '16-' + p0.name); writeFileSync(f, p0.buf); return f; }); // export complet (avec ranking.json), en deux parties
  const igA16 = join(work, '16-' + A.name); writeFileSync(igA16, A.buf);
  await srv.sert({ root: V511 });
  const prof16 = mkdtempSync(join(tmpdir(), 'miroir-511-'));
  ({ ctx, page } = await open(prof16, { sas: true })); // la 5.1.1 n'a pas de sas ; rien ne doit le marquer « vu » d'avance
  await page.clock.setFixedTime(new Date('2026-12-20T10:00:00'));
  await page.goto(URL0);
  await page.waitForSelector('#guide'); await page.click('[data-guide-skip]');
  await importZips(page, [igA16]);
  await page.click('#btn-settings');
  await page.evaluate(() => { document.querySelector('#toast').innerHTML = ''; });
  await page.setInputFiles('#file', sFiles16);
  await toastWait(page, /Import terminé|Import interrompu|Rien n'a été importé/, 120000);
  await page.waitForFunction(() => document.querySelector('#iprog').classList.contains('hidden'));
  const kv16 = k => page.evaluate(k0 => new Promise(res => { const q = indexedDB.open('miroir'); q.onsuccess = () => { const g = q.result.transaction('kv').objectStore('kv').get(k0); g.onsuccess = () => { res(g.result ? g.result.v : null); q.result.close(); }; }; }), k);
  const prof511 = await kv16('scprof|sc'), d511 = await dump(page);
  await ctx.close();
  // La 5.1.2 sur la même base : profil de test neuf pour le sas (jamais vu sur ce téléphone)
  await srv.sert({ root: CUR });
  ({ ctx, page } = await open(prof16, { sas: true }));
  await page.clock.setFixedTime(new Date('2026-12-20T10:00:00'));
  await page.goto(URL0);
  await page.waitForSelector('#sas [data-sas-ok]', { timeout: 60000 });
  const sasTxt = (await page.innerText('#sas')).replace(/[\u00a0\u202f]/g, ' ');
  const sasNav = await page.evaluate(() => { const r = document.querySelector('#sas [data-sas-ok]').getBoundingClientRect(); return r.bottom <= innerHeight && r.height > 30; });
  await page.screenshot({ path: join(SHOTS, '95-sas.png') });
  await page.click('#sas [data-sas-ok]');
  await page.waitForSelector('#sas', { state: 'detached' });
  const after16 = await dump(page), agg16 = await kv16('scagg|sc'), aggv16 = await kv16('scaggv|sc');
  const navOk = () => page.evaluate(() => { const n = document.querySelector('#nav'), r = n.getBoundingClientRect(), cs = getComputedStyle(n); return { bottom: Math.round(r.bottom), vh: innerHeight, h: Math.round(r.height), vis: cs.visibility, disp: cs.display, on: [...n.querySelectorAll('button.on')].map(b => b.dataset.v) }; });
  const nav1 = await navOk();
  // Snapchat : accueil, amis (séries, sans retour), activité (snaps)
  await page.click('#btn-plat'); await page.waitForSelector('.sheet [data-plat="snapchat"]'); await page.click('.sheet [data-plat="snapchat"]');
  await page.waitForSelector('#main .sc .hero');
  await page.click('#switch [data-pf="all"]'); await page.waitForTimeout(150);
  const home16 = await page.innerText('#main');
  const hero = await page.evaluate(() => {
    const big = document.querySelector('.hero .big'), sub0 = document.querySelector('.hero .lead, .hero .sub'), cs = getComputedStyle(big), af = getComputedStyle(big, '::after');
    const rb = big.getBoundingClientRect(), rs = sub0.getBoundingClientRect(), fs = parseFloat(cs.fontSize);
    return { reflect: cs.webkitBoxReflect || 'none', content: af.content, txt: big.textContent, room: Math.round(rs.top - rb.bottom), fs,
      fits: big.scrollWidth <= big.parentElement.clientWidth + 1, main: document.querySelector('#main').scrollWidth <= document.querySelector('#main').clientWidth + 1 };
  });
  await page.screenshot({ path: join(SHOTS, '96-accueil-grand-chiffre.png') });
  await page.click('#switch [data-pf="snaps"]'); await page.waitForTimeout(150);
  const homeSnaps16 = await page.innerText('#main .row2');
  await page.click('#switch [data-pf="all"]'); await page.waitForTimeout(150);
  await page.click('#nav button[data-v="relations"]'); await page.waitForSelector('[data-sctab="series"]');
  await page.click('[data-sctab="series"]'); await page.waitForTimeout(150);
  const ser16 = await page.innerText('#sclist');
  await page.click('[data-sctab="equilibre"]'); await page.waitForTimeout(150);
  const eq16 = await page.innerText('#main');
  await page.click('#nav button[data-v="activite"]'); await page.waitForSelector('#sc-snaps');
  const snaps16 = await fullText(page, '#sc-snaps'), prof16t = await page.innerText('#main');
  const nav2 = await navOk();
  // Page plus haute que l'écran (hauteur périmée, vue sur Android après une mise à jour) : la barre revient à l'écran
  // (styles posés en ligne par le script : la politique de sécurité de la page refuse toute feuille de style ajoutée)
  await page.evaluate(() => { const b = document.body.style; b.position = 'static'; b.inset = 'auto'; b.height = '1300px'; });
  const navBug = await navOk();
  await page.evaluate(() => window.dispatchEvent(new Event('resize')));
  await page.waitForTimeout(200);
  const nav3 = await navOk(), fixh = await page.evaluate(() => document.body.classList.contains('fixh') && getComputedStyle(document.documentElement).getPropertyValue('--app-h').trim());
  await page.screenshot({ path: join(SHOTS, '97-barre-du-bas.png') });
  // Réglages : le sas se revoit ; relancé, il ne revient pas tout seul
  await page.click('#btn-settings'); await page.waitForSelector('#sas-card');
  await page.click('#sas-card [data-act="sas"]'); await page.waitForSelector('#sas [data-sas-ok]');
  await page.click('#sas [data-sas-ok]'); await page.waitForSelector('#sas', { state: 'detached' });
  await page.reload();
  await page.waitForSelector('#nav button.on');
  await page.waitForTimeout(400);
  const sasAgain = !!(await page.$('#sas')), sasKv = await kv16('sasSeen'), nav4 = await navOk();
  check('5.1.1 → 5.1.2 : sas d\'entrée sobre (100 % local, test du mode avion, limites des exports), une seule fois, à revoir dans les Réglages', () => {
    assert.match(sasTxt, /Avant d'entrer[\s\S]*1\s*Tout reste ici[\s\S]*Aucun serveur, aucun compte[\s\S]*s'interdit toute connexion réseau[\s\S]*2\s*Vérifie-le : le test du mode avion[\s\S]*Active le mode avion[\s\S]*Relance Miroir[\s\S]*3\s*Ce que les exports ne disent pas[\s\S]*Instagram[\s\S]*Snapchat[\s\S]*presque aucun snap que tu envoies[\s\S]*YouTube[\s\S]*TikTok[\s\S]*derniers mois[\s\S]*jamais un temps regardé[\s\S]*JSON seulement[\s\S]*français ou en anglais[\s\S]*Entrer dans Miroir/i);
    assert.ok(sasNav, 'bouton « Entrer » visible sans défiler');
    assert.ok(!sasAgain, 'pas de sas au lancement suivant'); assert.ok(sasKv);
  });
  check('5.1.1 → 5.1.2 : recalcul au lancement, sans réimport ; Score Snap 45 678 (et non 456 780) ; rien d\'autre ne bouge', () => {
    assert.equal(prof511.v.score, 456780, 'la 5.1.1 lisait « 45678.0 » ×10 (défaut reproduit)');
    assert.equal(aggv16, 3); assert.equal(agg16.profile.score, 45678); assert.equal(agg16.profile.sfix, 1);
    assert.match(home16, /Score Snap\s*45\s678/); assert.ok(!/456\s780/.test(home16 + prof16t), 'plus de 456 780 nulle part');
    assert.match(prof16t, /45\s678\s*Score Snap/);
    for (const k of ['scm', 'scs', 'scmem', 'msg']) assert.equal(after16[k], d511[k], k);
    assert.deepEqual(after16.scfr, d511.scfr); assert.deepEqual(after16.act, d511.act); assert.deepEqual(after16.scacc, d511.scacc);
  });
  check('5.1.2 : « Envoyés / reçus » sur les messages seuls (snaps envoyés absents des archives), « Snaps reçus » sûrs, rien d\'inventé', () => {
    const bm = agg16.B.msgs, bs = agg16.B.snaps;
    assert.match(home16, new RegExp(`Messages envoyés / reçus\\s*${nf(bm.sent)}\\s*/\\s*${nf(bm.recv)}\\s*${Math.round((100 * bm.sent) / bm.n)} % venus de toi · snaps à part`));
    assert.ok(!/(^|\n)Envoyés \/ reçus/.test(home16));
    assert.match(homeSnaps16, new RegExp(`Snaps reçus\\s*${nf(bs.recv)}\\s*\\+ ${nf(bs.sent)} envoyés retrouvés`));
    assert.match(snaps16, new RegExp(`${nf(bs.recv)}\\s*reçus\\s*${nf(bs.sent)}\\s*envoyés retrouvés[\\s\\S]*«\\s?envoyés retrouvés\\s?» n'est qu'un minimum`));
    assert.match(eq16, /Seuls les snaps reçus sont exportés en entier[\s\S]*Ils ne te renvoient pas tes snaps\s*1[\s\S]*Aucune trace de réponse de ta part\s*1[\s\S]*hugo_m/);
  });
  check('5.1.2 : onglet « Séries » en cours puis terminées, un même nombre de jours jamais répété', () => {
    assert.match(ser16, /^En cours\s*1\s*Emma 🌸[\s\S]*depuis le 25 nov\. 2026 · son record\s*26 j\s*Terminées\s*4/);
    assert.equal((ser16.match(/\b26\b/g) || []).length, 1);
    assert.ok(!/en cours : /.test(ser16));
    assert.ok(agg16.series.every(f => f.length === 7) && agg16.series.find(f => f[0] === 'emma_s')[6] === '2026-11-25');
  });
  check('5.1.2 : grand chiffre de l\'accueil : sans reflet (retiré en 5.4.0), rien ne le touche, jamais plus large que l\'écran', () => {
    assert.equal(hero.reflect, 'none');
    assert.equal(hero.content, 'none'); assert.match(hero.txt, /^\d/); assert.ok(hero.fs >= 48, String(hero.fs)); assert.ok(hero.room >= 0, String(hero.room));
    assert.ok(hero.fits && hero.main);
  });
  check('5.1.2 : barre du bas toujours à l\'écran (après migration et recalcul, en changeant d\'onglet, page trop haute, relance)', () => {
    for (const nv of [nav1, nav2, nav3, nav4]) { assert.ok(nv.bottom <= nv.vh && nv.h >= 40, JSON.stringify(nv)); assert.equal(nv.vis, 'visible'); assert.notEqual(nv.disp, 'none'); }
    assert.deepEqual(nav1.on, ['accueil']); assert.deepEqual(nav2.on, ['activite']);
    assert.ok(navBug.bottom > navBug.vh, 'défaut simulé : barre poussée hors de l\'écran');
    assert.equal(fixh, nav3.vh + 'px');
  });
  await ctx.close();
}

/* ---------- 17 (5.1.2). Exports de comptes réglés en anglais ---------- */
if (part('h')) {
  await srv.sert({ root: CUR });
  const AE = exportA('en'), BE = exportB('en');
  const fAE = join(work, AE.name), fBE = join(work, BE.name);
  writeFileSync(fAE, AE.buf); writeFileSync(fBE, BE.buf);
  const TE = ytTakeoutEN(new Date('2026-12-20T10:00:00'));
  const yEN = TE.parts.map(p0 => { const f = join(work, 'en-' + p0.name); writeFileSync(f, p0.buf); return f; });
  const ytHtmlZip = join(work, 'takeout-20261221T090000Z-en-001.zip');
  writeFileSync(ytHtmlZip, makeZip([['Takeout/YouTube and YouTube Music/history/watch-history.html', ytHtmlEN(TE.W)], ['Takeout/YouTube and YouTube Music/history/search-history.html', ytHtmlEN(TE.S)], ['Takeout/YouTube and YouTube Music/videos/My video.mp4', Buffer.alloc(100000, 7)]]));
  const prof17 = mkdtempSync(join(tmpdir(), 'miroir-en-'));
  ({ ctx, page } = await open(prof17));
  await page.clock.setFixedTime(new Date('2026-12-20T10:00:00'));
  await page.goto(URL0);
  await page.waitForSelector('#guide'); await page.click('[data-guide-skip]');
  await importZips(page, [fAE, fBE]);
  const e1 = await dump(page);
  const actE = byAcc(e1.act, 'test_public');
  await page.click('[data-back]').catch(() => {});
  await page.click('#nav button[data-v="activite"]'); await page.waitForSelector('[data-atab="sait"]');
  await page.click('[data-atab="sait"]'); await page.waitForTimeout(400);
  const saitEN = await page.innerText('#main');
  check('Instagram en anglais (« Owner › Username », « Brand partner », « Your answer », « Instagram User »…) : lu comme le français', () => {
    assert.deepEqual(countKinds(actE), EXPECT.actA);
    assert.deepEqual(actE.filter(r => !r.u).reduce((m, r) => ((m[r.k] = (m[r.k] || 0) + 1), m), {}), EXPECT.anonA);
    for (const [sc, u] of Object.entries(EXPECT.owners)) { const r = actE.find(x => x.h.includes(sc)); assert.ok(r, sc); assert.equal(r.u, u, sc + ' (jamais le partenaire de marque)'); }
    assert.ok(actE.filter(r => r.k === 'story' && r.h === '' && r.u === 'bob_b').length >= 2, 'sondages : « Your answer » n\'est jamais un pseudo');
    assert.equal(byAcc(e1.act, 'test_prive').length, EXPECT.actB_v301);
    const cA = e1.convs.filter(c => c.a === 'test_public');
    for (const [slug, [st]] of Object.entries(EXPECT.links.test_public)) { const c = cA.find(x => x.slug === slug); assert.ok(c, slug); if (st === 'supprime' || st === 'moi') assert.equal(c.st || c.conf, st, slug); }
    assert.match(saitEN, /Liste de clients contenant tes coordonnées[\s\S]*D'après tes interactions avec leur site, appli ou boutique/);
  });
  // Le même compte, exporté ensuite en français : l'activité, les messages et les abonnés ne doublent pas
  const fA17 = join(work, '17-' + A.name); writeFileSync(fA17, A.buf);
  await importZips(page, [fA17]);
  const e2 = await dump(page);
  check('Instagram : même compte réimporté en français après l\'anglais, sans doublon d\'activité ni de messages', () => {
    assert.equal(byAcc(e2.act, 'test_public').length, actE.length);
    assert.equal(e2.msg, e1.msg);
    assert.deepEqual(countKinds(byAcc(e2.act, 'test_public')), EXPECT.actA);
  });
  // YouTube en anglais : Takeout JSON en deux parties, puis les mêmes historiques en pages web aux dates anglaises
  await page.click('[data-back]').catch(() => {});
  const impYT = async files => {
    await page.click('#btn-settings');
    await page.evaluate(() => { document.querySelector('#toast').innerHTML = ''; });
    await page.setInputFiles('#file', files);
    await toastWait(page, /Import terminé|Import interrompu|Rien n'a été importé/, 120000);
    await page.waitForFunction(() => document.querySelector('#iprog').classList.contains('hidden'));
    const t = await page.textContent('#toast');
    assert.ok(/Import terminé/.test(t), 'import : ' + t);
    return page.innerText('#import-card');
  };
  await impYT(yEN);
  const y1 = await dump(page);
  const resH = await impYT([ytHtmlZip]);
  const y2 = await dump(page);
  await page.click('[data-back]').catch(() => {});
  await page.waitForSelector('#btn-plat:not(.hidden)');
  await page.click('#btn-plat'); await page.waitForSelector('.sheet [data-plat="youtube"]'); await page.click('.sheet [data-plat="youtube"]');
  await page.click('#nav button[data-v="accueil"]');
  await page.waitForSelector('#main .yt .hero');
  const ytHome = await page.innerText('#main');
  check('YouTube en anglais (« YouTube and YouTube Music », history/, en-têtes anglais, « Watched », « From Google Ads ») : comme en français', () => {
    const X = TE.EXPECT;
    assert.equal(y1.ytw.length, X.watch); assert.equal(y1.ytw.filter(r => r.ad).length, X.ads); assert.equal(y1.ytw.filter(r => r.g).length, X.gone);
    assert.equal(y1.ytw.filter(r => !r.ad && r.m).length, X.music); assert.equal(y1.yts, X.searches);
    assert.equal(y1.ytc.length, X.comments, 'comments.csv + comments(1).csv, doublon fusionné');
    assert.equal(y1.ytacc[0].name, X.profile);
    assert.equal(y1.kv['ytsubs|yt'].v.length, X.subs);
    const pls = y1.kv['ytpl|yt'].v;
    assert.equal(pls.length, X.playlists); assert.equal(pls.find(p0 => p0.wl).items.length, X.wl); assert.ok(pls.some(p0 => p0.name === 'Road trip'));
    assert.equal(y1.kv['ytlib|yt'].v.length, X.lib);
    assert.match(ytHome, /Artiste n° 1\s*Luidji/); assert.match(ytHome, /Morceau n° 1\s*DAMBALLAH/);
  });
  check('YouTube en anglais : pages web aux dates anglaises (« Jun 4, 2026, 3:27:34 PM CEST ») reconnues sans doublon', () => {
    assert.equal(y2.ytw.length, y1.ytw.length); assert.equal(y2.yts, y1.yts);
    const X = TE.EXPECT;
    assert.match(resH, new RegExp(`Historique : 0 visionnages et écoutes ajoutés, ${X.watch} déjà connus \\(dont ${X.ads} publicités`));
    assert.match(resH, new RegExp(`Historique lu dans les pages web de Google \\(format HTML[^)]*\\) : ${X.watch} visionnages et écoutes, ${X.searches} recherches`));
  });
  await ctx.close();
}

/* ---------- 18 (5.2). Base remplie par la 5.1.2 ouverte avec la 5.2.0, puis TikTok ---------- */
if (part('i')) {
  const TX1 = tiktokExport1(), TX2 = tiktokExport2(), TXT = tiktokTxtOnly(), TOTH = tiktokExport1('autre.compte'), XU = TT_EXPECT.union;
  const d18 = join(work, 'tt18'); mkdirSync(join(d18, 'json'), { recursive: true }); mkdirSync(join(d18, 'autre'), { recursive: true });
  const fT1 = join(d18, TX1.name), fT2 = join(d18, 'json', 'user_data_tiktok.json'), fTxt = join(d18, TXT.name), fOther = join(d18, 'autre', TOTH.name);
  writeFileSync(fT1, TX1.buf); writeFileSync(fT2, TX2.buf); writeFileSync(fTxt, TXT.buf); writeFileSync(fOther, TOTH.buf);
  const igA18 = join(d18, A.name); writeFileSync(igA18, A.buf);
  const SX18 = snapExports(new Date(2026, 11, 20, 12));
  const sFiles18 = SX18.exp2.map(p0 => { const f = join(d18, p0.name); writeFileSync(f, p0.buf); return f; });
  const kvAll = () => page.evaluate(() => new Promise(res => { const q = indexedDB.open('miroir'); q.onsuccess = () => { const db = q.result; const g = db.transaction('kv').objectStore('kv').getAll(); g.onsuccess = () => { db.close(); res(Object.fromEntries(g.result.map(r => [r.k, JSON.stringify(r.v)]))); }; }; }));
  const rawAll = () => page.evaluate(async () => {
    const db = await new Promise(r => { const q = indexedDB.open('miroir'); q.onsuccess = () => r(q.result); });
    const out = {};
    for (const st of db.objectStoreNames) out[st] = await new Promise(r => { const g = db.transaction(st).objectStore(st).getAll(); g.onsuccess = () => r(g.result); });
    db.close();
    return JSON.stringify(out);
  });
  // Base remplie par la 5.1.2 : Instagram, YouTube (Takeout en deux parties), Snapchat (export complet en deux parties)
  await srv.sert({ root: V512 });
  const prof18 = mkdtempSync(join(tmpdir(), 'miroir-512-'));
  ({ ctx, page } = await open(prof18));
  await page.clock.setFixedTime(new Date('2026-12-21T10:00:00'));
  await page.goto(URL0);
  await page.waitForSelector('#guide'); await page.click('[data-guide-skip]');
  await importZips(page, [igA18]);
  await importAny(ytFiles);
  await importAny(sFiles18);
  const b512 = await dump(page), kv512 = await kvAll();
  await ctx.close();
  // La même base ouverte avec la 5.2.0
  await srv.sert({ root: CUR });
  ({ ctx, page } = await open(prof18));
  await page.clock.setFixedTime(new Date('2026-12-21T10:00:00'));
  await page.goto(URL0);
  await page.waitForSelector('#nav button.on');
  await page.waitForTimeout(1200);
  const t18 = (await page.textContent('#toast')) || '', main18 = await page.innerText('#main');
  const a520 = await dump(page), kv520 = await kvAll();
  check('5.1.2 → 5.x : base remplie par la 5.1.2 ouverte telle quelle (base v8 depuis la 5.5, schéma 5), sans réimport ni recalcul ; rien de perdu', () => {
    assert.equal(b512.version, 5); assert.equal(a520.version, 10); assert.equal(a520.kv.schema, 5);
    for (const st of ['tta', 'ttm', 'ttn', 'ttacc', 'fba', 'fbn', 'fbacc', 'msm', 'msc', 'msacc']) { assert.ok(!b512.stores.includes(st)); assert.ok(a520.stores.includes(st), 'magasin ' + st); }
    assert.ok(!/mises à jour|Nouvelles statistiques|Calcul|impossible/.test(t18), 'aucun recalcul : ' + t18);
    assert.ok(!/Mise à jour incomplète/.test(main18));
    for (const k of ['accounts', 'act', 'msg', 'convs', 'links', 'tags', 'rels', 'imports', 'ev', 'inv', 'dir', 'ytw', 'yts', 'ytc', 'ytacc', 'scm', 'scmMsg', 'scmText', 'scs', 'scmem', 'scmemKeys', 'scfr', 'scacc', 'kv']) assert.deepEqual(a520[k], b512[k], k);
    // Statistiques gardées telles quelles (Instagram, YouTube, Snapchat) : aucune clé de la 5.1.2 n'a changé
    for (const [k, v] of Object.entries(kv512)) assert.equal(kv520[k], v, 'kv ' + k);
    assert.ok(b512.act.length > 0 && b512.ytw.length > 0 && b512.scm > 0);
  });
  // TikTok : archive complète (ZIP JSON)
  const r1 = await importAny([fT1]);
  const t1 = await dump(page), raw1 = await rawAll();
  await page.screenshot({ path: join(SHOTS, '100-tt-import.png') });
  check('TikTok : import du ZIP JSON complet (toutes les listes), sans toucher aux autres plateformes', () => {
    const X = TT_EXPECT.e1;
    assert.deepEqual(t1.tta, { C: X.C, F: X.F, L: X.L, O: X.O, P: X.P, Q: X.Q, R: X.R, S: X.S, V: X.V, W: X.W });
    assert.equal(t1.ttm, X.m); assert.deepEqual(t1.ttn, [{ date: '2026-12-10', F: X.fans, G: X.follow, B: X.blocked }]); assert.deepEqual(t1.ttacc, [{ user: 'robin.tt', imports: 1 }]);
    assert.match(r1, /TikTok · @robin\.tt · export du 10 déc\. 2026[\s\S]*Historique de visionnage : 56 vidéos ajoutées[\s\S]*Historique de visionnage de cette archive : du 28 nov\. 2026 au 8 déc\. 2026[\s\S]*Messages : 22 messages ajoutés[\s\S]*Activité hors TikTok : 6 événements ajoutés\n[\s\S]*Activité hors TikTok exportée en double par TikTok : 6 doublons écartés[\s\S]*Réseau, liste datée du 10 déc\. 2026 : 5 abonnés, 4 abonnements, 1 bloqué/);
    for (const k of ['accounts', 'act', 'msg', 'ytw', 'scm', 'scs', 'scfr']) assert.deepEqual(t1[k], a520[k], k);
  });
  check('TikTok : aucun champ sensible dans la base (téléphone, e-mail, date de naissance, remplissage, IP, GAID, IDFA, IDFV, Android ID, DID, Web ID, liens signés)', () => {
    for (const [k, v] of Object.entries(SENSITIVE)) { if (k === 'zip') continue; assert.ok(!raw1.includes(v), k + ' trouvé dans la base'); }
    assert.ok(!/x-signature|x-expires/.test(raw1));
  });
  // Export plus récent du même compte, choisi seul en fichier JSON : fusion sans doublon
  const r2 = await importAny([fT2]);
  const t2 = await dump(page);
  check('TikTok : export plus récent (fichier JSON seul) fusionné sans doubler, réseau daté, j\'aime des publications mis à jour', () => {
    assert.deepEqual(t2.tta, { C: XU.C, F: XU.F, L: XU.L, O: XU.O, P: XU.P, Q: XU.Q, R: XU.R, S: XU.S, V: XU.V, W: XU.W });
    assert.equal(t2.ttm, XU.m); assert.deepEqual(t2.ttn, [{ date: '2026-12-10', F: 5, G: 4, B: 1 }, { date: '2026-12-18', F: 5, G: 5, B: 1 }]);
    assert.deepEqual(t2.ttPosts, [56, 1250]); assert.deepEqual(t2.ttacc, [{ user: 'robin.tt', imports: 2 }]);
    assert.match(r2, /Historique de visionnage : 19 vidéos ajoutées, 8 déjà connues[\s\S]*J'aime : 2 j'aime ajoutés, 10 déjà connus[\s\S]*Messages : 2 messages ajoutés, 22 déjà connus[\s\S]*Activité hors TikTok : 2 événements ajoutés, 3 déjà connus[\s\S]*5 doublons écartés/);
  });
  // L'ancien export réimporté : rien d'ajouté, rien de remplacé ; puis archive TXT et archive d'un autre compte refusées
  const r3 = await importAny([fT1]);
  const t3 = await dump(page);
  const r4 = await importAny([fTxt], /Rien n'a été importé/);
  const r5 = await importAny([fOther], /Rien n'a été importé/);
  const t5 = await dump(page);
  await page.screenshot({ path: join(SHOTS, '101-tt-refus.png') });
  check('TikTok : ancien export réimporté sans doublon ni remplacement ; archive TXT et autre compte refusés sans rien importer', () => {
    assert.deepEqual(t3.tta, t2.tta); assert.equal(t3.ttm, t2.ttm); assert.deepEqual(t3.ttPosts, [56, 1250]);
    assert.match(r3, /Historique de visionnage : 0 vidéo ajoutée, 56 déjà connues/);
    assert.match(r3, /Archive plus ancienne que la dernière importée/);
    assert.match(r4, /au format TXT\. Il faut du JSON\.[\s\S]*Rien n'a été importé[\s\S]*Redemander l'archive en JSON à TikTok[\s\S]*Télécharger tes données[\s\S]*Toutes les données[\s\S]*JSON, à la place de TXT[\s\S]*4 jours[\s\S]*Archive TikTok au format TXT : Miroir a besoin du format JSON\. Rien n'en a été importé\./);
    assert.match(r5, /Cette archive est celle de @autre\.compte, mais Miroir contient déjà le TikTok de @robin\.tt[\s\S]*Rien n'a été importé/);
    assert.deepEqual(t5.tta, t2.tta); assert.equal(t5.ttm, t2.ttm); assert.deepEqual(t5.ttacc, [{ user: 'robin.tt', imports: 3 }]);
  });
  // Interface : sélecteur, onglets, accueil
  await page.click('[data-back]').catch(() => {});
  await page.click('#btn-plat'); await page.waitForSelector('.sheet [data-plat="tiktok"]');
  const platTT = await page.innerText('.sheet .body');
  await page.click('.sheet [data-plat="tiktok"]');
  await page.click('#nav button[data-v="accueil"]');
  await page.waitForSelector('#main .tt .hero');
  const ttNav = await page.$$eval('#nav .lab', e => e.map(x => x.textContent));
  const swHidden = await page.evaluate(() => document.querySelector('#switch').classList.contains('hidden'));
  const ttHome = await fullText(page);
  const ttBig = await page.textContent('#main .hero .big'), ttSub = await page.textContent('#main .hero .sub');
  await page.evaluate(() => { document.querySelector('#main').scrollTop = 0; });
  await page.screenshot({ path: join(SHOTS, '102-tt-accueil.png') });
  check('TikTok : sélecteur de plateformes, 4 onglets (Accueil, Activité, Messages, Réseau), pas de filtre en haut', () => {
    assert.match(platTT, /Instagram[\s\S]*YouTube & YouTube Music[\s\S]*Snapchat[\s\S]*TikTok\s*75 vidéos ouvertes · 12 j'aime · 24 messages/);
    assert.deepEqual(ttNav, ['Accueil', 'Activité', 'Messages', 'Réseau']); assert.ok(swHidden);
  });
  check('TikTok : accueil avec le grand chiffre, les bornes réelles du visionnage, jamais de temps regardé ; compteurs et réseau', () => {
    assert.equal(ttBig, '75');
    assert.equal(ttSub, 'vidéos ouvertes historique de visionnage du 28 nov. 2026 au 18 déc. 2026');
    assert.match(ttHome, /même un swipe d'une seconde : c'est un nombre de vidéos, pas un temps regardé/);
    assert.ok(!/temps de visionnage|heures regardées|minutes regardées/i.test(ttHome));
    assert.match(ttHome, /Sessions de visionnage\s*6/); assert.equal((ttHome.match(/31\s600/g) || []).length, 1, 'vues jusqu\'au bout : écrit une seule fois, dans « Depuis l\'inscription »');
    assert.match(ttHome, /Abonnés\s*5\s*dont 4 mutuels/); assert.match(ttHome, /Abonnements\s*5\s*1 sans retour/); assert.match(ttHome, /J'aime reçus\s*1\s310/);
    assert.match(ttHome, /Activité hors TikTok\s*8\s*4 sources extérieures/);
    assert.match(ttHome, /Depuis l'inscription[\s\S]*31\s600\s*vidéos vues jusqu'au bout\s*53\s*vidéos commentées\s*14\s*vidéos partagées/);
    assert.match(ttHome, /Ce que couvre ton archive[\s\S]*Historique de visionnage\s*75 vidéos, du 28 nov\. 2026 au 18 déc\. 2026[\s\S]*J'aime\s*12 j'aime, du 3 oct\. 2026 au 17 déc\. 2026[\s\S]*Activité hors TikTok\s*8 événements, du 15 oct\. 2026 au 16 déc\. 2026/);
    assert.match(ttHome, /Ton horloge TikTok[\s\S]*entre minuit et 5 h/);
  });
  // Activité (dont hors TikTok)
  await page.click('#nav button[data-v="relations"]'); await page.waitForSelector('#tt-visionnage');
  const ttAct = await fullText(page), ttChips = await page.$$eval('#main .chips.jump .chip', e => e.map(x => x.textContent));
  await page.click('[data-ttgo="hors"]'); await page.waitForTimeout(300);
  const hors = await fullText(page, '#tt-hors');
  const horsVisible = await page.evaluate(() => { const r = document.querySelector('#tt-hors').getBoundingClientRect(); return r.top < innerHeight && r.bottom > 0; });
  await page.screenshot({ path: join(SHOTS, '103-tt-hors.png') });
  check('TikTok : activité — visionnage en sessions et cadence (sans durée), j\'aime et favoris, commentaires, recherches, partages, publications', () => {
    assert.deepEqual(ttChips, ['Visionnage', "J'aime & favoris", 'Commentaires', 'Recherches', 'Partages', 'Publications', 'Horloge', 'Hors TikTok']);
    assert.match(ttAct, /Historique de visionnage du 28 nov\. 2026 au 18 déc\. 2026\s*75\s*vidéos ouvertes\s*6\s*sessions/);
    assert.match(ttAct, /aucune durée de visionnage n'est calculée/);
    assert.match(ttAct, /Tes plus longues sessions[\s\S]*30 vidéos/);
    assert.match(ttAct, /12\s*j'aime donnés\s*4\s*vidéos en favoris\s*3\s*sons et effets favoris/);
    assert.match(ttAct, /Tes commentaires\s*5 commentaires du 2 oct\. 2026 au 16 déc\. 2026/);
    assert.match(ttAct, /Tes recherches\s*6 recherches \(5 différentes\)[\s\S]*recette crêpes 2/);
    assert.match(ttAct, /Tes publications\s*2\s*publications\s*1\s306\s*j'aime reçus dessus/);
  });
  check('TikTok : activité hors TikTok dédoublonnée — total, sources, types d\'événement, évolution, avec une note factuelle', () => {
    assert.ok(horsVisible);
    assert.match(hors, /Ce que des applis, sites et annonceurs partenaires envoient à TikTok, même quand tu n'es pas sur TikTok\./);
    assert.match(hors, /8\s*événements reçus par TikTok\s*4\s*sources extérieures\s*4\s*types d'événement/);
    assert.match(hors, /exporte cette liste deux fois : chaque événement \(date, source, type\) n'est compté qu'une fois/);
    assert.match(hors, /Qui envoie le plus\s*Amazon[\s\S]*3[\s\S]*Decathlon[\s\S]*3[\s\S]*Uber Eats[\s\S]*Vinted/);
    assert.match(hors, /Types d'événement[\s\S]*Appli ouverte\s*3[\s\S]*Achat\s*3/);
  });
  // Messages : classement, vidéos aimées, fiche, discussion dans l'ordre du temps
  await page.click('#nav button[data-v="activite"]'); await page.waitForSelector('#ttlist .rk');
  const ttMsg = await page.innerText('#main');
  await page.click('#ttlist .rk'); await page.waitForSelector('.sheet.on #tt-pm svg');
  const ttFiche = await page.innerText('.sheet.on .body');
  await page.click('.sheet.on [data-ttconv]'); await page.waitForSelector('.sheet.on .reader .msg');
  await page.waitForTimeout(400);
  const ttConv = await page.innerText('.sheet.on .reader'), ttConvHtml = await page.innerHTML('.sheet.on .reader');
  await page.screenshot({ path: join(SHOTS, '104-tt-discussion.png') });
  await closeSheet(); await closeSheet();
  await page.click('[data-ttmtab="groups"]'); await page.waitForTimeout(150);
  const ttGroups = await page.innerText('#ttlist');
  await page.click('[data-ttmtab="back"]'); await page.waitForTimeout(150);
  const ttBack = await page.innerText('#ttlist');
  await page.click('[data-ttmtab="people"]');
  check('TikTok : messages — interlocuteurs et groupes, messages écrits ou vidéos partagées, vidéos reçues finies dans les j\'aime ou favoris', () => {
    assert.match(ttMsg, /24 messages du 19 nov\. 2026 au 15 déc\. 2026/);
    assert.match(ttMsg, /Vidéos reçues en message qui ont fini dans tes j'aime ou favoris : 3 sur 7 \(dont 2 après réception\)/);
    assert.match(ttMsg, /1\s*alice_m\s*16 messages · 7 écrits, 6 vidéos/);
    assert.match(ttFiche, /16\s*messages[\s\S]*5\s*vidéos reçues de sa part/);
    assert.match(ttFiche, /3 sur 5 vidéos reçues : 2 j'aime, 1 favori, dont 2 après réception/);
    assert.match(ttFiche, /Abonnement mutuel/);
    assert.match(ttGroups, /Groupe 7301234567890\s*5 messages, dont 1 de toi · 3 participants vus/);
    assert.match(ttBack, /alice_m\s*3 de ses 5 vidéos envoyées dans tes j'aime ou favoris · 2 après réception/);
  });
  check('TikTok : discussion dans l\'ordre du temps (le fichier est à l\'envers), vidéos aimées repérées, liens réduits à leur site, autocollants sans lien', () => {
    const at = t => ttConv.indexOf(t);
    assert.ok(at('Salut ! Tu as vu la vidéo de Léa ?') >= 0 && at('Salut ! Tu as vu la vidéo de Léa ?') < at('trop drôle celle-là') && at('trop drôle celle-là') < at('Bonne nuit') && at('Bonne nuit') < at('haha'));
    assert.match(ttConv, /♥ dans tes j'aime/); assert.match(ttConv, /★ en favori/); assert.match(ttConv, /🔗 lien · instagram\.com/); assert.match(ttConv, /autocollant ou média/);
    assert.equal((ttConv.match(/ok ok/g) || []).length, 2);
    assert.ok(!/tiktokcdn|x-signature/.test(ttConvHtml));
  });
  // Réseau
  await page.click('#nav button[data-v="anecdotes"]'); await page.waitForSelector('#ttnet');
  const netChips = await page.$$eval('#main .chips .chip', e => e.map(x => x.textContent.replace(/\s+/g, ' ').trim()));
  const nets = {};
  for (const k of ['mutual', 'notBack', 'fansOnly', 'blocked', 'evolution', 'views']) { await page.click(`[data-ttntab="${k}"]`); await page.waitForTimeout(150); nets[k] = await page.innerText('#ttnet'); }
  await page.click('[data-ttntab="notBack"]'); await page.waitForTimeout(100);
  await page.click('#ttnet [data-ttu]'); await page.waitForSelector('.sheet.on .ent-head');
  const ttAcc = await page.innerText('.sheet.on .body');
  await closeSheet();
  await page.screenshot({ path: join(SHOTS, '105-tt-reseau.png') });
  check('TikTok : réseau — mutuels, abonnements sans retour, abonnés non suivis, bloqués, évolution entre exports, vues du profil', () => {
    assert.deepEqual(netChips, ['Mutuels 4', 'Sans retour 1', 'Non suivis 1', 'Bloqués 1', 'Évolution 2', 'Vues du profil 3']);
    assert.match(nets.mutual, /zoe_k[\s\S]*alice_m/); assert.match(nets.notBack, /mila_s\s*suivi depuis le 1 avr\. 2026/); assert.match(nets.fansOnly, /dan_d/); assert.match(nets.blocked, /troll_99\s*bloqué le 7 juil\. 2026/);
    assert.match(nets.evolution, /Abonnés du 10 déc\. 2026 au 18 déc\. 2026 :\s*\+1\s*−1/); assert.match(nets.evolution, /Abonnements du 10 déc\. 2026 au 18 déc\. 2026 :\s*\+1\s*−0/);
    assert.match(nets.evolution, /Ton plus ancien abonné encore là : @alice_m, depuis le 1 mars 2025/);
    assert.match(nets.views, /4 vues du 1 déc\. 2026 au 18 déc\. 2026[\s\S]*alice_m\s*2 vues/);
    assert.match(ttAcc, /@mila_s\s*Tu le suis, il ne te suit pas[\s\S]*Tu le suis depuis le 1 avr\. 2026[\s\S]*1 vue de ton profil/);
  });
  // Recherche globale
  await page.click('#btn-search'); await page.fill('#ttsq', 'drole'); await page.waitForSelector('#ttsres .search-count'); await page.waitForTimeout(300);
  const ttS1 = await page.innerText('#ttsres');
  await page.fill('#ttsq', 'crepes'); await page.waitForTimeout(500);
  const ttS2 = await page.innerText('#ttsres');
  await closeSheet();
  check('TikTok : recherche dans les messages écrits, les comptes, les commentaires et les recherches (accents facultatifs)', () => {
    assert.match(ttS1, /^3 résultats[\s\S]*Messages\s*1[\s\S]*trop drôle celle-là[\s\S]*Commentaires\s*1[\s\S]*Recherches\s*1[\s\S]*chat drôle/);
    assert.match(ttS2, /^2 résultats[\s\S]*Recherches\s*2/);
  });
  // Mode discret : aucun pseudo, message, commentaire ni recherche lisible
  const TT_SECRET = ['alice_m', 'bob.l', 'chloe_x', 'robin.tt', 'trop drôle', 'Bonne nuit', 'recette crêpes', 'Incroyable', 'mila_s', 'dan_d', 'troll_99', 'zoe_k', 'Mon premier montage', '7301234567890'];
  const ttLeaks = () => page.evaluate(list => {
    const out = [];
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let nd = w.nextNode(); nd; nd = w.nextNode()) {
      const txt = nd.textContent;
      if (!txt.trim() || !list.some(x => txt.includes(x))) continue;
      const el = nd.parentElement;
      if (!el || el.closest('#toast') || !el.getClientRects().length) continue;
      let hidden = false, blurred = false;
      for (let e = el; e; e = e.parentElement) { const cs = getComputedStyle(e); if (cs.visibility === 'hidden' || cs.display === 'none') hidden = true; if (cs.filter && cs.filter.includes('blur')) blurred = true; }
      if (!hidden && !blurred) out.push(txt.trim().slice(0, 70));
    }
    return out;
  }, TT_SECRET);
  await page.click('#btn-discreet');
  const ttLeak = {};
  await page.click('#nav button[data-v="accueil"]'); await page.waitForTimeout(200); ttLeak.accueil = await ttLeaks();
  await page.click('#nav button[data-v="relations"]'); await page.waitForTimeout(200); ttLeak.activite = await ttLeaks();
  await page.click('#nav button[data-v="activite"]'); await page.waitForTimeout(200);
  for (const k of ['people', 'groups', 'back']) { await page.click(`[data-ttmtab="${k}"]`); await page.waitForTimeout(120); ttLeak['messages-' + k] = await ttLeaks(); }
  await page.click('[data-ttmtab="people"]'); await page.click('#ttlist .rk'); await page.waitForSelector('.sheet.on #tt-pm svg'); ttLeak.fiche = await ttLeaks();
  await page.click('.sheet.on [data-ttconv]'); await page.waitForSelector('.sheet.on .reader .msg'); ttLeak.discussion = await ttLeaks();
  await closeSheet(); await closeSheet();
  await page.click('[data-ttmtab="groups"]'); await page.click('#ttlist [data-ttconv]'); await page.waitForSelector('.sheet.on .reader .msg'); ttLeak.groupe = await ttLeaks(); await closeSheet();
  await page.click('#nav button[data-v="anecdotes"]'); await page.waitForTimeout(200);
  for (const k of ['mutual', 'notBack', 'fansOnly', 'blocked', 'evolution', 'views']) { await page.click(`[data-ttntab="${k}"]`); await page.waitForTimeout(120); for (const d of await page.$$('#ttnet details')) await d.click(); ttLeak['reseau-' + k] = await ttLeaks(); }
  await page.click('[data-ttntab="mutual"]'); await page.click('#ttnet [data-ttu]'); await page.waitForSelector('.sheet.on .ent-head'); ttLeak.compte = await ttLeaks(); await closeSheet();
  await page.click('#btn-search'); await page.fill('#ttsq', 'drole'); await page.waitForSelector('#ttsres .search-count'); await page.waitForTimeout(300); ttLeak.recherche = await ttLeaks(); await closeSheet();
  await page.click('#btn-settings'); await page.click('#tt-card summary'); ttLeak.reglages = await ttLeaks();
  await page.screenshot({ path: join(SHOTS, '106-tt-mode-discret.png') });
  await page.click('[data-back]');
  await page.click('#btn-discreet');
  check('mode discret TikTok : aucun pseudo, message, commentaire, recherche ni groupe lisible ; chiffres lisibles', () => {
    for (const [k, v] of Object.entries(ttLeak)) assert.deepEqual(v, [], k + ' : ' + v.join(' | '));
  });
  // Sauvegarde, effacement de TikTok seul, restauration
  await page.click('#btn-settings');
  const [bkTT] = await Promise.all([page.waitForEvent('download'), (async () => { await page.click('[data-act="backup"]'); await page.waitForSelector('.modal'); await page.click('.modal .btn.pri'); })()]);
  const bkTTPath = join(d18, 'tt.miroir');
  writeFileSync(bkTTPath, readFileSync(await bkTT.path()));
  if (!(await page.isVisible('[data-ttwipe]'))) await page.click('#tt-card summary'); // la ligne de Réglages est repliée depuis la 5.4.0
  await page.click('[data-ttwipe]');
  await page.click('.modal .btn.danger');
  await toastWait(page, /TikTok effacé|impossible/);
  const wipedTT = await dump(page);
  await page.setInputFiles('#restore-file', bkTTPath);
  await page.click('.modal .btn.danger');
  await toastWait(page, /Restauration terminée|incorrect|impossible/, 120000);
  const restTT = await dump(page);
  check('TikTok : effacé seul (Instagram, YouTube et Snapchat intacts), puis rendu par la sauvegarde avec ses statistiques', () => {
    assert.deepEqual(wipedTT.tta, {}); assert.equal(wipedTT.ttm, 0); assert.deepEqual(wipedTT.ttn, []); assert.deepEqual(wipedTT.ttacc, []);
    assert.ok(!Object.keys(wipedTT.kv).some(k => /^tt/.test(k)));
    for (const k of ['act', 'msg', 'ytw', 'scm', 'scs']) assert.deepEqual(wipedTT[k], t5[k], k);
    assert.deepEqual(restTT.tta, t5.tta); assert.equal(restTT.ttm, t5.ttm); assert.deepEqual(restTT.ttn, t5.ttn); assert.deepEqual(restTT.ttPosts, t5.ttPosts);
    assert.equal(restTT.kv['ttaggv|tt'], 1); assert.ok(restTT.kv['ttprof|tt']);
    assert.equal(restTT.act.length, t5.act.length); assert.equal(restTT.ytw.length, t5.ytw.length); assert.equal(restTT.scm, t5.scm);
  });
  await ctx.close();
}

/* ---------- 19 (5.2.1). Rappel de sauvegarde partout, bilan en image, libellés TikTok ---------- */
if (part('j')) {
  const d19 = join(work, 'img19'); mkdirSync(join(d19, 'un'), { recursive: true });
  const put19 = (dir, p0) => { const f = join(d19, dir, p0.name); writeFileSync(f, p0.buf); return f; };
  // Export réel réduit à une session d'une vidéo, avec les trois valeurs brutes vues dans une vraie archive
  const j1 = JSON.parse(tiktokExport1().text.replace('"chat_merge"', '"chat_head"').replace('"copy_link"', '"copy"').replace('"Friends"', '"Only You"'));
  j1['Your Activity']['Watch History'].VideoList = j1['Your Activity']['Watch History'].VideoList.slice(0, 1);
  const fUn = put19('un', { name: 'user_data_tiktok.json', buf: Buffer.from(JSON.stringify(j1)) });
  const f1 = put19('', tiktokExport1()), fIg = put19('', A), fYt = TK.parts.map(p0 => put19('', p0)), fSc = snapExports(new Date(2026, 11, 20, 12)).exp2.map(p0 => put19('', p0));
  const REM = '#main [data-act="goto-backup"]', homeOf = async plat => {
    if (await page.evaluate(() => !document.querySelector('#btn-plat').classList.contains('hidden'))) { await page.click('#btn-plat'); await page.click(`.sheet.on [data-plat="${plat}"]`); await page.waitForTimeout(450); }
    await page.click('#nav button[data-v="accueil"]'); await page.waitForTimeout(200);
  };
  // Tout texte dessiné sur un canvas est noté, avec sa place et sa largeur
  const spy = c => c.addInitScript(() => {
    const o = CanvasRenderingContext2D.prototype.fillText; window.__drawn = [];
    CanvasRenderingContext2D.prototype.fillText = function (s, x, y) { const w = this.measureText(s).width, x0 = this.textAlign === 'right' ? x - w : this.textAlign === 'center' ? x - w / 2 : x; window.__drawn.push({ s, x: x0, y, r: x0 + w, fs: +(this.font.match(/([\d.]+)px/) || [])[1] }); return o.apply(this, arguments); };
  });
  const redraw = async act => { await page.evaluate(() => { window.__drawn = []; const i = document.querySelector('.yearimg'); if (i) i.dataset.old = '1'; }); await act(); await page.waitForFunction(() => { const i = document.querySelector('.sheet.on .yearimg'); return i && !i.dataset.old && i.complete && i.naturalWidth > 0; }, null, { timeout: 30000 }); return page.evaluate(() => window.__drawn); };

  // 5.2.0, TikTok seul : aucun rappel, alors que rien n'est sauvegardé
  await srv.sert({ root: V520 });
  const prof19 = mkdtempSync(join(tmpdir(), 'miroir-520-'));
  ({ ctx, page } = await open(prof19));
  await page.clock.setFixedTime(new Date('2026-12-21T10:00:00'));
  await page.goto(URL0);
  await page.waitForSelector('#guide'); await page.click('[data-guide-skip]');
  await importAny([fUn]);
  await homeOf('tiktok');
  const rem520 = await page.$(REM), b520 = await dump(page);
  await ctx.close();

  await srv.sert({ root: CUR });
  ({ ctx, page } = await open(prof19));
  await spy(ctx);
  await page.clock.setFixedTime(new Date('2026-12-21T10:00:00'));
  await page.goto(URL0);
  await page.waitForSelector('#main .tt .hero'); await page.waitForTimeout(800);
  const a521 = await dump(page), t19 = (await page.textContent('#toast')) || '', rem521 = await page.$(REM), remTxt = rem521 ? await page.innerText(REM) : '';
  await page.screenshot({ path: join(SHOTS, '110-rappel-tiktok.png') });
  check('5.2.0 → 5.2.1 : base ouverte telle quelle, sans réimport ni recalcul ; rappel de sauvegarde visible avec TikTok seul (absent avant)', () => {
    assert.deepEqual(sans53(a521), b520); assert.ok(!/Statistiques|Calcul|impossible/.test(t19), t19);
    assert.equal(rem520, null); assert.ok(rem521); assert.match(remTxt, /^Aucune sauvegarde pour l'instant\.\s*Sauvegarder ›$/);
  });
  const home1 = await page.innerText('#main');
  await page.click('#nav button[data-v="relations"]'); await page.waitForSelector('#tt-visionnage');
  const vis1 = await page.innerText('#tt-visionnage'), par1 = await page.innerText('#tt-partages'), pub1 = await page.innerText('#tt-publications');
  check('TikTok : « 1 session » au singulier ; Only You, chat_head et copy dits en français', () => {
    assert.match(home1, /Sessions de visionnage\s*1\s*1 vidéo par session en médiane/);
    assert.match(vis1, /1\s*vidéo ouverte\s*1\s*session\s*1\s*vidéo par session \(médiane\)/); assert.match(vis1, /1\s*vidéo différente\s*1\s*jour avec au moins une vidéo\s*1\s*session par jour \(médiane\)/);
    assert.ok(!/\b1\s+(sessions|vidéos)\b/.test(vis1), vis1);
    assert.match(par1, /Message privé\s*1/); assert.match(par1, /Lien copié\s*1/); assert.match(pub1, /visible par toi uniquement/); assert.match(pub1, /Qui peut les voir[\s\S]*Toi uniquement\s*1/);
    assert.ok(!/chat_|\bcopy\b|Only You|Everyone|Friends/.test(par1 + pub1), par1 + pub1);
  });

  // Une sauvegarde l'éteint ; 91 jours après, il revient sur l'accueil des quatre plateformes
  await page.click('#nav button[data-v="accueil"]');
  await page.click(REM); await page.waitForSelector('#backup-card');
  await Promise.all([page.waitForEvent('download'), (async () => { await page.click('[data-act="backup"]'); await page.waitForSelector('.modal'); await page.click('.modal .btn.pri'); })()]);
  await toastWait(page, /Sauvegarde enregistrée/);
  // La date de sauvegarde est écrite par le script de calcul (worker), où l'horloge simulée de la page ne joue pas : on part d'elle
  const bkAt = await page.evaluate(() => new Promise(res => { const q = indexedDB.open('miroir'); q.onsuccess = () => { const db = q.result; const g = db.transaction('kv').objectStore('kv').get('lastBackup'); g.onsuccess = () => { db.close(); res(g.result.v.at); }; }; }));
  await page.clock.setFixedTime(new Date(bkAt + 3600000));
  await homeOf('tiktok');
  const remAfter = await page.$(REM);
  await page.clock.setFixedTime(new Date('2026-12-21T10:00:00'));
  await importAny([f1]); await importAny(fYt); await importAny(fSc);
  await importZips(page, [fIg]);
  await page.clock.setFixedTime(new Date(bkAt + 91.5 * 86400000));
  const rems = {}, tiles = {};
  for (const id of ['instagram', 'youtube', 'snapchat', 'tiktok']) {
    await homeOf(id);
    rems[id] = await page.$$eval(REM, L => L.map(e => e.innerText)); tiles[id] = await page.$$eval('#main [data-act="bilan-img"]', L => L.length);
    await page.screenshot({ path: join(SHOTS, `111-rappel-${id}.png`) });
  }
  check('rappel de sauvegarde : éteint par une sauvegarde, revenu 91 jours après, une fois sur chacun des quatre accueils', () => {
    assert.equal(remAfter, null);
    for (const [id, L] of Object.entries(rems)) { assert.equal(L.length, 1, id); assert.match(L[0], /^Dernière sauvegarde il y a 91 jours\./, id); }
    for (const [id, k] of Object.entries(tiles)) assert.equal(k, 1, 'bilan proposé sur ' + id);
  });
  await page.clock.setFixedTime(new Date('2026-12-21T10:00:00'));

  // Bilan en image. Rien d'autre que des libellés connus, des nombres et des dates ne peut être dessiné
  const DAY = '(?:1er|[1-9]|[12]\\d|3[01]) (?:janv\\.|févr\\.|mars|avr\\.|mai|juin|juil\\.|août|sept\\.|oct\\.|nov\\.|déc\\.)', PERIOD = `(?:du ${DAY} au ${DAY}|le ${DAY}|année entière)`;
  const LAB = "likes? donnés?|messages? envoyés?|messages? reçus?|réactions? aux stories|commentaires?|enregistrements?|vidéos? regardées?|écoutes? musicales?|recherches?|snaps? reçus?|vidéos? ouvertes?|j'aime donnés?|favoris?";
  const OKTXT = new RegExp(`^(?:Mon année sur (?:les réseaux|Instagram|YouTube|Snapchat|TikTok)|20\\d\\d|[\\d\\s]+|Instagram|YouTube|Snapchat|TikTok|(?:${LAB})(?:, ${PERIOD})?|${PERIOD}|[JFMASOND]|Mois par mois|Une barre par mois, chaque plateforme à son échelle\\.|Miroir|keko47\\.github\\.io/miroir/site/)$`);
  const fine = L => { for (const d of L) { assert.match(d.s, OKTXT); assert.ok(d.x >= 50 && d.r <= 1030 && d.y > 40 && d.y < 1880, 'hors cadre : ' + JSON.stringify(d)); assert.ok(d.fs >= 20, 'trop petit : ' + JSON.stringify(d)); } };
  const four = await redraw(() => page.click('[data-act="bilan-img"]'));
  const alt4 = await page.getAttribute('.yearimg', 'alt'), dim = await page.$eval('.yearimg', i => [i.naturalWidth, i.naturalHeight]);
  await page.waitForTimeout(400);
  await page.screenshot({ path: join(SHOTS, '112-bilan-image.png') });
  const plats26 = await page.$$eval('.sheet.on [data-cplat]', L => L.map(e => e.textContent));
  const [dl19] = await Promise.all([page.waitForEvent('download'), page.click('.sheet.on [data-csave]')]);
  const png19 = readFileSync(await dl19.path()); writeFileSync(join(SHOTS, '113-bilan-2026.png'), png19);
  const T19 = await dump(page), in26 = (L, k) => L.filter(r => r[k] && new Date(r[k]).getFullYear() === 2026).length;
  check('bilan en image : PNG 1080 × 1920, plusieurs plateformes, chaque texte dessiné est un libellé connu, un nombre ou une date', () => {
    fine(four); assert.deepEqual(dim, [1080, 1920]); assert.equal(png19.readUInt32BE(16), 1080); assert.equal(png19.readUInt32BE(20), 1920);
    assert.equal(dl19.suggestedFilename(), 'miroir-bilan-2026-story.png'); assert.ok(plats26.length >= 3, plats26.join());
    for (const w of ['alice', 'robin', 'Robin', 'test_public', 'test_prive', 'recette', TK.EXPECT.profile]) assert.ok(!four.some(d => d.s.includes(w)) && !alt4.includes(w), w);
  });
  check('bilan en image : vraies périodes de chaque liste, totaux de la base, signature avec l\'adresse du site', () => {
    const S4 = four.map(d => d.s);
    assert.equal(S4.filter(s => s === 'keko47.github.io/miroir/site/').length, 1); assert.ok(S4.includes('Miroir'));
    assert.match(alt4, new RegExp(`TikTok : ${TT_EXPECT.e1.W} vidéos ouvertes \\(du 28 nov\\. au 8 déc\\.\\), ${TT_EXPECT.e1.L} j'aime donnés \\(du 3 oct\\. au 8 déc\\.\\), ${TT_EXPECT.e1.C} commentaires`));
    assert.ok(S4.includes('du 28 nov. au 8 déc.'));
    const w26 = T19.ytw.filter(r => !r.ad && new Date(r.tm).getFullYear() === 2026), num = s => +(alt4.match(new RegExp('([\\d\\s]+) ' + s)) || [0, '0'])[1].replace(/\s/g, '');
    assert.equal(num('écoutes musicales'), w26.filter(r => r.m).length); assert.equal(num('vidéos regardées'), w26.filter(r => !r.m).length); assert.ok(in26(T19.ytw, 'tm') > 0);
  });
  // Une plateforme retirée disparaît ; la dernière ne peut pas l'être ; une seule plateforme a son propre titre
  const names26 = { YouTube: 'youtube', Snapchat: 'snapchat', TikTok: 'tiktok', Instagram: 'instagram' };
  let less = null;
  for (const nm of plats26.filter(x => x !== 'TikTok')) less = await redraw(() => page.click(`.sheet.on [data-cplat="${names26[nm]}"]`));
  await page.screenshot({ path: join(SHOTS, '114-bilan-tiktok-seul.png') });
  const back = await redraw(() => page.click('.sheet.on [data-cplat="tiktok"]'));
  check('bilan en image : plateformes à retirer une à une, jamais une image vide', () => {
    fine(less); assert.ok(less.some(d => d.s === 'Mon année sur TikTok')); assert.ok(!less.some(d => /^(YouTube|Snapchat|Instagram)$/.test(d.s)));
    fine(back); assert.ok(back.some(d => d.s === 'Mon année sur les réseaux')); assert.equal(back.length, four.length);
  });
  // Partage du téléphone : le PNG est donné au système ; une annulation ne télécharge rien
  await page.evaluate(() => { window.__sh = []; navigator.canShare = () => true; navigator.share = async o => { window.__sh.push({ n: o.files[0].name, t: o.files[0].type, k: Object.keys(o).sort().join(), size: o.files[0].size }); if (window.__sh.length > 1) throw new DOMException('non', 'AbortError'); }; document.querySelector('#toast').innerHTML = ''; });
  let dls = 0; page.on('download', () => { dls++; });
  await page.click('.sheet.on [data-cshare]'); await page.waitForTimeout(200); await page.click('.sheet.on [data-cshare]'); await page.waitForTimeout(400);
  const sh19 = await page.evaluate(() => window.__sh), toast19 = await page.textContent('#toast');
  check('bilan en image : partage natif du PNG, annulation sans effet', () => {
    assert.equal(sh19.length, 2); assert.equal(sh19[0].n, 'miroir-bilan-2026-story.png'); assert.equal(sh19[0].t, 'image/png'); assert.equal(sh19[0].k, 'files,title'); assert.ok(sh19[0].size > 20000);
    assert.equal(dls, 0); assert.equal(toast19, '');
  });
  await closeSheet();
  // Depuis le bilan annuel d'Instagram : même année, même compte, mêmes nombres
  await homeOf('instagram');
  await page.click('[data-act="bilan"]'); await page.waitForSelector('.sheet.on #bil-m svg'); await page.waitForTimeout(300);
  const igBil = await sheetText();
  const igImg = await redraw(() => page.evaluate(() => [...document.querySelectorAll('.sheet')].pop().querySelector('[data-act="bilan-img"]').click()));
  const igAlt = await page.evaluate(() => [...document.querySelectorAll('.yearimg')].pop().alt), yOn = await page.evaluate(() => [...document.querySelectorAll('.sheet')].pop().querySelector('[data-cyear].on').textContent);
  await page.waitForTimeout(400);
  await page.screenshot({ path: join(SHOTS, '115-bilan-instagram.png') });
  check('bilan en image : ouvert depuis le bilan d\'Instagram, même année et mêmes totaux', () => {
    fine(igImg); assert.ok(igBil.includes('Ton année ' + yOn), yOn);
    const kv = l => (igBil.match(new RegExp('([\\d\\s]+)\\n+' + l)) || [0, ''])[1].replace(/\s/g, ''), im = l => (igAlt.match(new RegExp('([\\d\\s]+) ' + l)) || [0, ''])[1].replace(/\s/g, '');
    for (const l of ['likes donnés', 'messages envoyés']) { assert.ok(+kv(l) > 1, l + ' : ' + kv(l)); assert.equal(im(l), kv(l), l); }
    for (const w of ['@', 'test_', 'alice', 'bob']) assert.ok(!igAlt.includes(w), w);
  });
  await ctx.close();
}

/* ---------- 20 (5.2.2). Alerte de format, constats, partage et QR code, stockage durable ---------- */
if (part('k')) {
  const d20 = join(work, 'v522'); mkdirSync(d20, { recursive: true });
  const put20 = p0 => { const f = join(d20, p0.name); writeFileSync(f, p0.buf); return f; };
  const IH = igHtmlOnly(), fA = put20(A), fIH = put20(IH), fPage = put20(IH.page), fOther = put20(IH.other), fSc = put20(snapHtmlOnly()), fTx = put20(tiktokTxtOnly()), fQ = put20(exportQuips());
  const SITE = 'https://keko47.github.io/miroir/site/', ALERT = '.sheet.fmt-alert.on';
  // Base entière, octet pour octet (tous les magasins), pour prouver qu'aucune écriture n'a eu lieu
  const raw20 = () => page.evaluate(async () => {
    const db = await new Promise(r => { const q = indexedDB.open('miroir'); q.onsuccess = () => r(q.result); }), out = {};
    for (const st of db.objectStoreNames) out[st] = await new Promise(r => { const s = db.transaction(st).objectStore(st), g = s.getAll(); g.onsuccess = () => r(JSON.stringify(g.result)); });
    db.close(); return out;
  });
  const NOKV = o => { const x = { ...o }; delete x.kv; return x; };
  // Rien ne dépasse de l'écran en largeur
  const wide = sel => page.evaluate(s => [...document.querySelectorAll(s + ',' + s + ' *')].filter(e => { const r = e.getBoundingClientRect(); return r.width && !e.closest('.chips, .seg2') && !e.closest('svg') && (r.right > innerWidth + 0.5 || r.left < -0.5); }).map(e => e.className || e.tagName).slice(0, 5), sel);
  // Lisibilité : contraste d'au moins 4,5 pour 1 (norme WCAG AA) et texte d'au moins 13 px, sur chaque texte affiché
  const unread = sel => page.evaluate(s => {
    const rgb = c => (c.match(/[\d.]+/g) || []).map(Number), lum = c => { const [r, g, b] = c.slice(0, 3).map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
    const back = e => { for (; e; e = e.parentElement) { const c = rgb(getComputedStyle(e).backgroundColor); if (c.length === 3 || c[3] === 1) return c; } return [0, 0, 0]; };
    return [...document.querySelectorAll(s + ' *')].filter(e => !e.closest('svg') && [...e.childNodes].some(x => x.nodeType === 3 && x.textContent.trim())).map(e => { const st = getComputedStyle(e), a = lum(rgb(st.color)), b = lum(back(e)); return [e.textContent.trim().slice(0, 40), +((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)).toFixed(2), parseFloat(st.fontSize)]; }).filter(x => x[1] < 4.5 || x[2] < 13);
  }, sel);
  const pick = async files => { await page.click('#btn-settings'); await page.evaluate(() => { document.querySelector('#toast').innerHTML = ''; }); await page.setInputFiles('#file', files); };
  const persistStub = (c, mode) => c.addInitScript(m => {
    window.__persist = 0; localStorage.removeItem('miroir-test');
    const def = (k, v) => Object.defineProperty(StorageManager.prototype, k, { configurable: true, writable: true, value: v });
    if (m === 'absent') { delete StorageManager.prototype.persist; delete StorageManager.prototype.persisted; return; }
    def('persisted', async () => m === 'accordé'); def('persist', () => { window.__persist++; return m === 'erreur' ? Promise.reject(new TypeError('non')) : m === 'muet' ? new Promise(() => {}) : Promise.resolve(true); });
  }, mode);

  // Base remplie par la 5.2.1, puis ouverte avec la 5.2.2
  await srv.sert({ root: V521 });
  const prof20 = mkdtempSync(join(tmpdir(), 'miroir-521-'));
  ({ ctx, page } = await open(prof20));
  await page.goto(URL0); await page.waitForSelector('#guide'); await page.click('[data-guide-skip]');
  await importZips(page, [fA]);
  const b521 = await raw20();
  await ctx.close();
  await srv.sert({ root: CUR });
  ({ ctx, page } = await open(prof20));
  await persistStub(ctx, 'refusé');
  const outside = []; page.on('request', q => { if (!q.url().startsWith(URL0) && !/^(blob|data):/.test(q.url())) outside.push(q.url()); });
  await page.goto(URL0); await page.waitForSelector('#main .hero'); await page.waitForTimeout(500);
  const a522 = await raw20(), t20 = (await page.textContent('#toast')) || '', p1 = await page.evaluate(() => window.__persist);
  await page.reload(); await page.waitForSelector('#main .hero'); await page.waitForTimeout(400);
  const p2 = await page.evaluate(() => window.__persist);
  check('5.2.1 → 5.2.2 : base ouverte telle quelle, sans réimport ni recalcul ; stockage durable demandé au démarrage, sans insister au suivant', () => {
    assert.deepEqual(sans53(a522), b521); assert.ok(!/Statistiques|Calcul|impossible/.test(t20), t20); assert.deepEqual([p1, p2], [1, 0]);
  });
  const quips0 = await page.$$eval('.quip:not([data-quip="insomnie"], [data-quip="vendredi13"])', L => L.map(e => e.textContent));

  // Archive Instagram en HTML : alerte plein écran, base intacte
  await pick([fIH]); await page.waitForSelector(ALERT); await page.waitForTimeout(450);
  const al1 = await page.innerText(ALERT), box1 = await page.$eval(ALERT, e => { const r = e.getBoundingClientRect(); return [r.top, r.left, innerWidth - r.right, innerHeight - r.bottom, e.getAttribute('role')]; });
  const btn1 = await page.$eval(ALERT + ' [data-fmt-stop]', e => { const r = e.getBoundingClientRect(); return r.top > 0 && r.bottom <= innerHeight && document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2) === e; }), w1 = await wide(ALERT);
  await page.screenshot({ path: join(SHOTS, '120-alerte-html.png') });
  const dim1 = await unread(ALERT), h1 = await raw20(), busy1 = await page.$eval('#iprog', e => !e.classList.contains('hidden'));
  await page.goBack(); await page.waitForFunction(() => !document.querySelector('.sheet.fmt-alert')); // retour du téléphone : l'alerte se ferme, l'appli reste
  const card1 = await page.innerText('#import-card');
  await page.screenshot({ path: join(SHOTS, '121-apres-alerte.png') });
  await page.click('[data-act="fmt-help"]'); await page.waitForSelector(ALERT); const al1b = await page.innerText(ALERT); await page.click(ALERT + ' [data-fmt-stop]'); await page.waitForTimeout(400);
  check('archive HTML : alerte plein écran, raison et étapes pour Instagram, bouton toujours visible, aucune écriture en base ; à revoir depuis les Réglages', () => {
    assert.match(al1, /Import arrêté[\s\S]*Cette archive est au format HTML\. Il faut du JSON\.[\s\S]*instagram-test_public-2026-12-20-html01\.zip[\s\S]*Rien n'a été importé, rien n'est abîmé\.[\s\S]*Pourquoi ça bloque[\s\S]*fait pour être affiché dans un navigateur, pas pour être analysé de façon fiable[\s\S]*Redemander l'archive en JSON à Instagram[\s\S]*Espace Comptes[\s\S]*Format : JSON[\s\S]*Depuis toujours/);
    assert.ok(!/TikTok|Snapchat/.test(al1)); assert.deepEqual(box1, [0, 0, 0, 0, 'alertdialog']); assert.ok(btn1); assert.deepEqual(w1, []); assert.deepEqual(dim1, []); assert.equal(busy1, false);
    assert.deepEqual(h1, a522); assert.match(card1, /Un fichier est au mauvais format[\s\S]*Voir comment faire/); assert.equal(al1b, al1);
  });
  // Page inconnue : mini-guide des six plateformes ; page reconnue ; Snapchat et TikTok ensemble
  await pick([fOther]); await page.waitForSelector(ALERT);
  const tabs = await page.$$eval(ALERT + ' [data-fmt]', L => L.map(e => e.textContent)), guides = {};
  for (const id of ['instagram', 'tiktok', 'snapchat', 'facebook', 'messenger', 'youtube']) { await page.click(`${ALERT} [data-fmt="${id}"]`); guides[id] = await page.innerText(ALERT + ' .body'); assert.deepEqual(await wide(ALERT), []); }
  await page.waitForTimeout(400); await page.screenshot({ path: join(SHOTS, '122-alerte-mini-guide.png') });
  await page.click(ALERT + ' [data-fmt-stop]'); await page.waitForTimeout(400);
  await pick([fPage]); await page.waitForSelector(ALERT); const al3 = await page.innerText(ALERT); await page.click(ALERT + ' [data-fmt-stop]'); await page.waitForTimeout(400);
  await pick([fSc, fTx]); await page.waitForSelector(ALERT); const al4 = await page.innerText(ALERT), tabs4 = await page.$$eval(ALERT + ' [data-fmt]', L => L.map(e => e.textContent)); await page.click(ALERT + ' [data-fmt-stop]'); await page.waitForTimeout(400);
  const h4 = await raw20();
  check('mini-guide des six plateformes quand la page est inconnue, étapes propres à chacune ; plusieurs archives refusées d\'un coup ; toujours rien d\'écrit', () => {
    assert.deepEqual(tabs, ['Instagram', 'TikTok', 'Snapchat', 'Facebook', 'Messenger', 'YouTube']); assert.match(guides.facebook, /profil Facebook[\s\S]*Messenger est dedans/); assert.match(guides.messenger, /Messenger est dans l'export de Facebook/);
    assert.match(guides.instagram, /Exporter vos informations/); assert.match(guides.tiktok, /JSON, à la place de TXT/); assert.match(guides.snapchat, /Exporter des fichiers JSON/); assert.match(guides.youtube, /Formats multiples[\s\S]*seule exception[\s\S]*lire en HTML/);
    assert.match(al3, /en JSON à Instagram/); assert.match(al4, /Ces fichiers sont au format HTML et TXT/); assert.deepEqual(tabs4, ['Snapchat', 'TikTok']); assert.deepEqual(h4, a522);
  });
  // Sélection mélangée : l'alerte passe avant toute écriture ; « Tout annuler » puis « Importer l'autre fichier »
  await pick([fIH, fQ]); await page.waitForSelector(ALERT);
  const h5 = await raw20(), al5 = await page.innerText(ALERT);
  await page.click(ALERT + ' [data-fmt-stop]'); await toastWait(page, /Import annulé/); const h5b = await raw20();
  await page.waitForTimeout(400);
  await pick([fIH, fQ]); await page.waitForSelector(ALERT); await page.click(ALERT + ' [data-fmt-go]');
  await page.waitForSelector('[data-go]'); const p20 = await page.evaluate(() => window.__persist); await page.click('[data-go]'); await toastWait(page, /Import terminé/);
  const mixed = await page.innerText('#import-card'), c20 = await raw20();
  check('sélection mélangée : rien d\'écrit avant ta réponse, « Tout annuler » ne touche à rien, sinon seul le JSON est importé', () => {
    assert.match(al5, /Importer l'autre fichier[\s\S]*Tout annuler/); assert.deepEqual(h5, a522); assert.deepEqual(h5b, a522);
    assert.match(mixed, /@test_public[\s\S]*Archive Instagram au format HTML : Miroir a besoin du format JSON\. Rien n'en a été importé/); assert.notEqual(c20.msg, a522.msg); assert.ok(p20 >= 1);
  });

  // Constats : gros chiffres, sur l'accueil (un par jour), sous les records, la conversation n° 1 et les annonceurs
  const homes = new Set(), over = [];
  for (let d = 0; d < 8; d++) {
    await page.clock.setFixedTime(new Date(2026, 11, 21 + d, 12)); await page.click('#nav button[data-v="relations"]'); await page.click('#nav button[data-v="accueil"]'); await page.waitForSelector('#main .hero');
    const L = await page.$$eval('.quip.home', q => q.map(e => e.textContent)); assert.equal(L.length, 1); homes.add(L[0].replace(/[\u202f\u00a0]/g, ' '));
  }
  await page.setViewportSize({ width: 340, height: 700 }); over.push(...(await wide('#main')));
  await page.$eval('.quip.home', e => e.scrollIntoView({ block: 'center' })); await page.screenshot({ path: join(SHOTS, '123-constat-accueil.png') });
  await page.click('#nav button[data-v="activite"]'); await page.click('[data-atab="msg"]').catch(() => {}); await page.waitForSelector('#clist');
  const inMsg = await page.$$eval('.quip', L => L.map(e => e.dataset.quip + ' : ' + e.textContent)); over.push(...(await wide('#main')));
  await page.$eval('.quip[data-quip="serie"]', e => e.scrollIntoView({ block: 'center' })); await page.screenshot({ path: join(SHOTS, '124-constat-records.png') });
  await page.click('[data-atab="sait"]').catch(() => {}); await page.waitForSelector('#sait .card'); const inAdv = await page.$$eval('#sait .quip', L => L.map(e => e.textContent)); over.push(...(await wide('#main')));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.click('#nav button[data-v="anecdotes"]'); await page.waitForSelector('.fact');
  const facts20 = []; for (let i = 0; i < 40; i++) { facts20.push(await page.textContent('.fact')); const nx = await page.$('[data-act="anec-next"]'); if (nx) await nx.click(); }
  check('constats : absents avec de petits chiffres, justes et variés avec de gros, sans aucun nom, sans débordement à 340 px', () => {
    assert.deepEqual(quips0, []); assert.ok(homes.size >= 5, [...homes].join('\n')); const all = [...homes].join('\n');
    assert.match(all, /130 jours de suite/); assert.match(all, /240 annonceurs te ciblent\. Pour 6 abonnés/); assert.match(all, /Ta conversation n° 1 pèse \d+ % de tes messages\. Plus de \d+ fois la suivante/); assert.match(all, /entre minuit et 5 h/);
    assert.deepEqual(inMsg.map(s => s.split(' : ')[0]).sort(), ['ecrase', 'nuit', 'rafale', 'serie']); assert.equal(inAdv.length, 1); assert.deepEqual(over, []);
    for (const w of ['Alice', 'Bob', 'alice_a', 'test_public', 'Robin', 'Marque']) assert.ok(!(all + inMsg.join() + inAdv.join()).includes(w), w);
    const F = facts20.join('\n'); assert.match(F, /240 annonceurs ont utilisé/); assert.match(F, /Beaucoup de bonnes résolutions/);
  });

  // Les trois autres accueils : petits chiffres d'abord, puis statistiques en base grossies (nuits, série, longue session, hors TikTok)
  const f20 = [...TK.parts, ...snapExports(new Date(2026, 11, 20, 12)).exp2, tiktokExport1()].map(put20);
  await importAny(f20);
  await page.evaluate(() => new Promise(res => { const q = indexedDB.open('miroir'); q.onsuccess = () => { const db = q.result, t = db.transaction('kv', 'readwrite'), st = t.objectStore('kv'), g = st.getAll(); t.oncomplete = () => { db.close(); res(); };
    g.onsuccess = () => { for (const r of g.result) { const v = r.v;
      if (/^ytagg\|/.test(r.k)) { v.B.all.hours[2] += 9000; v.B.all.n += 9000; v.B.music.items[0][5] = 80; } else if (/^scagg\|/.test(r.k)) { v.B.all.night = 900; v.B.all.n = 1500; v.series[0][2] = 150; } else if (/^ttagg\|/.test(r.k)) { v.watch.top[0][2] = 312; v.off.n = 1240; v.off.nSources = 38; } else continue;
      st.put(r); } }; }; }));
  await page.reload(); await page.waitForSelector('#main .hero');
  const mods20 = {};
  for (const id of ['youtube', 'snapchat', 'tiktok']) {
    await page.click('#btn-plat'); await page.click(`.sheet.on [data-plat="${id}"]`); await page.waitForTimeout(450); mods20[id] = new Set();
    for (let d = 0; d < 6; d++) { await page.clock.setFixedTime(new Date(2026, 11, 21 + d, 12)); await page.click('#nav button[data-v="relations"]'); await page.click('#nav button[data-v="accueil"]'); await page.waitForSelector('#main .hero'); const q = await page.$$eval('.quip.home', L => L.map(e => e.textContent)); assert.equal(q.length, 1, id); mods20[id].add(q[0].replace(/[\u202f\u00a0]/g, ' ')); }
    assert.deepEqual(await wide('.quip.home'), [], id); assert.ok(await page.$eval('#main', e => e.scrollWidth <= e.clientWidth), id + ' : défilement horizontal'); mods20[id] = [...mods20[id]].join('\n');
  }
  await page.click('#nav button[data-v="relations"]'); await page.waitForSelector('#tt-hors'); const tt20 = await page.$$eval('.quip', L => L.map(e => e.dataset.quip));
  check('constats sur YouTube, Snapchat et TikTok : tirés de leurs propres statistiques', () => {
    assert.match(mods20.youtube, /% de tes vidéos et morceaux entre minuit et 5 h/); assert.match(mods20.youtube, /80 écoutes pour ton morceau le plus rejoué/);
    assert.match(mods20.snapchat, /60 % de tes snaps et messages entre minuit et 5 h\. À ce stade/); assert.match(mods20.snapchat, /150 jours de suite/);
    assert.match(mods20.tiktok, /312 vidéos dans ta plus longue session/); assert.match(mods20.tiktok, /1 240 événements envoyés à TikTok par 38 applis et sites/); assert.deepEqual(tt20, ['session', 'pistage']);
  });

  // Partager Miroir : partage natif, annulation, repli, QR code
  await page.evaluate(() => { window.__sh = []; navigator.canShare = () => true; navigator.share = async o => { window.__sh.push(o); if (window.__sh.length === 2) throw new DOMException('non', 'AbortError'); if (window.__sh.length === 3) throw new DOMException('non', 'NotAllowedError'); };
    window.__clip = []; Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async t => { window.__clip.push(t); } } }); });
  await page.click('#btn-settings'); await page.waitForSelector('#share-card');
  const share1 = await page.innerText('#share-card'), T0 = () => page.evaluate(() => { document.querySelector('#toast').innerHTML = ''; });
  const go20 = async sel => { await T0(); await page.click('#share-card ' + sel); await page.waitForTimeout(200); return page.evaluate(() => [window.__sh.length, window.__clip.length, document.querySelector('#toast').textContent, document.querySelector('[data-act="share-copy"]').textContent]); };
  const s1 = await go20('[data-act="share-app"]'), s2 = await go20('[data-act="share-app"]'), s3 = await go20('[data-act="share-app"]');
  const sent = await page.evaluate(() => [window.__sh, window.__clip]);
  await page.$eval('#share-card', e => e.scrollIntoView({ block: 'center' })); await page.waitForTimeout(150);
  await page.screenshot({ path: join(SHOTS, '125-partager.png') });
  const wSh = await wide('#share-card'), svg20 = await page.$eval('#share-card .qr', e => e.outerHTML), qrShot = await page.locator('#share-card .qr').screenshot(), bx = await page.$eval('#share-card .qr', e => e.getBoundingClientRect().width);
  // Image réellement affichée : pixels relus dans la page, puis décodés
  const px = await page.evaluate(async b64 => { const i = new Image(); i.src = 'data:image/png;base64,' + b64; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const g = c.getContext('2d'); g.drawImage(i, 0, 0); const d = g.getImageData(0, 0, c.width, c.height).data, S = 37, out = []; for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) out.push(d[4 * (Math.floor(((y + 0.5) * c.height) / S) * c.width + Math.floor(((x + 0.5) * c.width) / S))] < 128 ? 1 : 0); return out; }, qrShot.toString('base64'));
  writeFileSync(join(SHOTS, '126-qr.png'), qrShot);
  let js = null; try { const m = await import(process.env.JSQR_MODULE || 'jsqr'); js = m.default.default || m.default; } catch (_) { /* second lecteur, facultatif */ }
  const seen2 = js && (await page.evaluate(async b64 => { const i = new Image(); i.src = 'data:image/png;base64,' + b64; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const g = c.getContext('2d'); g.drawImage(i, 0, 0); return [c.width, c.height, [...g.getImageData(0, 0, c.width, c.height).data]]; }, qrShot.toString('base64')));
  check('partager Miroir : lien exact avec sa barre finale, texte prêt, annulation sans effet, copie si le partage est refusé', () => {
    assert.deepEqual(sent[0][0], { title: 'Miroir', text: "Miroir lit tes archives Instagram, YouTube, Snapchat, TikTok, Facebook, Messenger, WhatsApp, Netflix et Discord directement sur ton téléphone. Rien n'est envoyé nulle part.", url: SITE });
    assert.match(share1, /Partager Miroir[\s\S]*jamais tes données[\s\S]*https:\/\/keko47\.github\.io\/miroir\/site\/[\s\S]*Partager[\s\S]*Copier le lien/);
    assert.deepEqual([s1.slice(0, 3), s2.slice(0, 3)], [[1, 0, ''], [2, 0, '']]); assert.deepEqual([s3[0], s3[1], s3[3]], [3, 1, 'Lien copié ✓']); assert.match(s3[2], /Lien copié/); assert.deepEqual(sent[1], [SITE]);
  });
  check(`QR code affiché : relu depuis le SVG et depuis les pixels de l'écran${js ? ', et par jsQR' : ''}`, () => {
    assert.equal(readSVG(svg20).text, SITE); assert.equal(readQR(29, (x, y) => px[(y + 4) * 37 + x + 4]).text, SITE); assert.ok(bx >= 240, 'largeur ' + bx); assert.deepEqual(wSh, []);
    if (js) assert.equal(js(new Uint8ClampedArray(seen2[2]), seen2[0], seen2[1]).data, SITE);
  });
  // Navigateur sans partage natif : un seul bouton, copie ; presse-papiers absent : ancienne méthode
  await page.evaluate(() => { navigator.share = undefined; }); await page.click('#nav button[data-v="accueil"]'); await page.click('#btn-settings'); await page.waitForSelector('#share-card');
  const btns = await page.$$eval('#share-card .btn', L => L.map(e => e.textContent)), c1 = await go20('[data-act="share-copy"]');
  await page.evaluate(() => { Object.defineProperty(navigator, 'clipboard', { configurable: true, value: undefined }); window.__ex = []; document.execCommand = c => { window.__ex.push(c + ' ' + document.activeElement.value); return window.__ex.length === 1; }; });
  const c2 = await go20('[data-act="share-copy"]'), c3 = await go20('[data-act="share-copy"]'), ex = await page.evaluate(() => [window.__ex, document.querySelectorAll('.offscreen').length]);
  check('sans partage natif : copie du lien confirmée à l\'écran, ancienne méthode si le presse-papiers manque, refus dit clairement', () => {
    assert.deepEqual(btns, ['Copier le lien']); assert.equal(c1[1], 2); assert.match(c1[2], /Lien copié/);
    assert.deepEqual(ex, [['copy ' + SITE, 'copy ' + SITE], 0]); assert.match(c2[2], /Lien copié/); assert.match(c3[2], /Copie refusée ici/);
  });
  check('aucune requête hors du site pendant tout le scénario', () => assert.deepEqual(outside, []));
  await ctx.close();

  // Stockage durable : absent, en erreur, déjà accordé, ou sans réponse (Firefox qui attend) : jamais d'erreur ni d'import bloqué
  const pers = {};
  for (const mode of ['absent', 'erreur', 'accordé', 'muet']) {
    ({ ctx, page } = await open(mkdtempSync(join(tmpdir(), 'miroir-pers-')))); await persistStub(ctx, mode);
    await page.goto(URL0); await page.waitForSelector('#guide'); await page.click('[data-guide-skip]');
    const vide = await page.evaluate(() => window.__persist); await importZips(page, [fA]);
    pers[mode] = [vide, await page.evaluate(() => window.__persist)]; await ctx.close();
  }
  check('stockage durable : rien demandé sur une base vide, demandé à l\'import, sans effet s\'il est absent, en erreur, déjà accordé ou sans réponse', () => {
    assert.deepEqual(pers, { absent: [0, 0], erreur: [0, 1], 'accordé': [0, 0], muet: [0, 1] });
  });

  // Mode avion, appli installée (script hors ligne actif) : elle s'ouvre, le QR code s'affiche, le partage marche
  const ctxO = await chromium.launchPersistentContext(mkdtempSync(join(tmpdir(), 'miroir-avion-')), { locale: 'fr-FR', viewport: { width: 390, height: 844 } });
  await skipSas(ctxO); const po = ctxO.pages()[0] || await ctxO.newPage(); po.on('pageerror', e => errors.push(String(e)));
  await po.goto(URL0); await po.waitForSelector('#guide'); await po.click('[data-guide-skip]'); await guideVu(po); await po.evaluate(() => navigator.serviceWorker.ready); await po.reload(); await po.waitForFunction(() => !!navigator.serviceWorker.controller);
  await ctxO.setOffline(true); await po.reload(); await po.waitForSelector('#btn-settings'); if (await po.$('#guide')) await po.click('[data-guide-skip]');
  await po.click('#btn-settings'); await po.waitForSelector('#share-card .qr');
  const svgO = await po.$eval('#share-card .qr', e => e.outerHTML), shell = await po.evaluate(async () => (await (await caches.open((await caches.keys())[0])).keys()).map(r => new URL(r.url).pathname));
  await ctxO.close();
  check('mode avion : appli ouverte hors ligne, QR code lisible, qr.js dans le script hors ligne', () => { assert.equal(readSVG(svgO).text, SITE); assert.ok(shell.includes('/qr.js'), shell.join()); });
}

/* ---------- 11. Bouton « Rechercher des mises à jour » (script hors ligne actif) ---------- */
if (part('l')) {
  await srv.sert({ root: CUR, tag: '' });
  const ctxU = await chromium.launchPersistentContext(mkdtempSync(join(tmpdir(), 'miroir-upd-')), { locale: 'fr-FR', viewport: { width: 390, height: 844 } });
  await skipSas(ctxU);
  const pu = ctxU.pages()[0] || await ctxU.newPage();
  pu.on('pageerror', e => errors.push(String(e)));
  await pu.goto(URL0);
  await pu.waitForSelector('[data-act="pick"]');
  await pu.waitForSelector('#guide');
  await pu.click('[data-guide-skip]');
  // « Passer » est enregistré dans la base avant de recharger (sinon le guide reviendrait, à juste titre)
  await pu.waitForFunction(() => new Promise(res => { const q = indexedDB.open('miroir'); q.onsuccess = () => { const db = q.result; const g = db.transaction('kv').objectStore('kv').get('guideSeen'); g.onsuccess = () => { db.close(); res(!!g.result); }; g.onerror = () => { db.close(); res(false); }; }; q.onerror = () => res(false); }));
  await pu.evaluate(() => navigator.serviceWorker.ready);
  await pu.reload();
  await pu.waitForFunction(() => !!navigator.serviceWorker.controller);
  await pu.click('#btn-settings');
  await pu.click('[data-act="upd-check"]');
  await pu.waitForFunction(() => /Déjà à jour|Nouvelle version|Hors ligne|indisponible/.test(document.querySelector('#upd-res').textContent), null, { timeout: 30000 });
  const u1 = await pu.textContent('#upd-res');
  await srv.sert({ tag: '-suivante' });
  await pu.click('[data-act="upd-check"]');
  await pu.waitForFunction(() => /Nouvelle version prête|Déjà à jour|Hors ligne/.test(document.querySelector('#upd-res').textContent) && !/Recherche/.test(document.querySelector('#upd-res').textContent), null, { timeout: 30000 });
  const u2 = await pu.textContent('#upd-res');
  await pu.screenshot({ path: join(SHOTS, '43-mise-a-jour.png') });
  const reloaded = pu.waitForEvent('load', { timeout: 30000 });
  await pu.click('[data-act="upd-install"]');
  await reloaded;
  await pu.waitForTimeout(800);
  const caches1 = await pu.evaluate(async () => (await caches.keys()).join(','));
  check('mises à jour : « déjà à jour », puis nouvelle version trouvée, installée et relancée en un clic', () => {
    assert.ok(u1.includes('Déjà à jour : Miroir ' + CURV), u1);
    assert.match(u2, /Nouvelle version prête/);
    assert.ok(caches1.includes('miroir-' + CURV + '-suivante'), caches1);
  });
  await srv.sert({ tag: '' });
  await ctxU.close();
}

srv.close();

const real = errors.filter(e => !/favicon|Failed to load resource/.test(e));
check('aucune erreur JavaScript dans la page', () => assert.deepEqual(real, []));

console.log('\nCaptures :', SHOTS);
