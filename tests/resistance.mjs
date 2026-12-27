// Tests de résistance des neuf analyseurs (5.4.1, Netflix en 5.5.0, WhatsApp en 5.7.0, Discord en 5.8.0), sur le vrai fil d'arrière-plan et une base en mémoire. Lancement :
//   node tests/resistance.mjs            : tous les cas, valeurs abîmées par échantillon (~2 min)
//   node tests/resistance.mjs --tout     : chaque champ de chaque fichier, avec chaque valeur (long)
//   node tests/resistance.mjs tiktok,messenger   : seulement ces plateformes
//   node tests/resistance.mjs --anglais          : les mêmes cas sur les archives d'un compte réglé en anglais (5.6.0)
//   MIROIR_PARTIES=1 node tests/resistance.mjs   : seulement ces parties (1 : l'archive elle-même, 2 : ses fichiers, 3 : leurs valeurs, 4 : doublons et
//   comptes vides, 5 : téléphone plein). Pour aller plus vite : la partie 1 d'un côté, les autres plateforme par plateforme, en même temps
// Netflix, WhatsApp et Discord ont en plus leur propre suite : tests/resistance-nf.mjs (les tableaux), tests/resistance-wa.mjs (le texte d'une discussion),
// tests/resistance-dc.mjs (la télémétrie, les deux formats de messages).
// Règles vérifiées à chaque import : jamais d'erreur brute du navigateur, jamais d'échec silencieux, jamais de NaN ni de date impossible en
// base, rien de perdu de ce qui était déjà importé, aucun faux départ dans les listes d'abonnés ou d'amis, et une base toujours sauvegardable.
import assert from 'node:assert/strict';
import { gzipSync } from 'node:zlib';
import { thread, resume, E, STORES } from './fil.mjs';
import { makeZip, readZip } from './zip.mjs';
import { exportA } from './fixtures.mjs';
import { ytTakeout } from './fixtures-yt.mjs';
import { snapExports } from './fixtures-snap.mjs';
import { tiktokExport1 } from './fixtures-tt.mjs';
import { facebookOnly, messengerOnly } from './fixtures-meta.mjs';
import { archive as nfArchive, household, U } from './fixtures-nf.mjs';
import * as WA from './fixtures-wa.mjs';
import * as DC from './fixtures-dc.mjs';
import { igEN, ytEN, snapEN, ttEN, facebookEN, messengerEN, nfEN } from './fixtures-en.mjs';
import { BAD, parsed, damage, emptied } from './abime.mjs';

const TOUT = process.argv.includes('--tout'), EN = process.argv.includes('--anglais'), PICK = process.argv.slice(2).find(a => !a.startsWith('--'));
const HOME = household({ from: U(2026, 11, 20), to: U(2026, 12, 19, 21), scale: 0.4, seed: 5 });
const CHAT = WA.world({ days: 60, per: 8 }), chats = (a, b) => [WA.zip(CHAT.group, a), WA.txt(CHAT.lea, b)];
const DW = DC.world({ per: 120, tel: 5 }), dc = lang => DC.archive(DW, { lang, guilds: DC.GUILDS.slice(0, 3), keep: m => [0, 4, 5, 6, 9].some(i => DC.CHANS[i].id === m.c) }); // un salon de chaque sorte, un fil, un salon perdu, un privé, un groupe
const SRC = EN ? { instagram: [igEN()[0]], youtube: ytEN(), snapchat: [snapEN()], tiktok: [ttEN()], facebook: [facebookEN()], messenger: [messengerEN()], netflix: [nfArchive(nfEN(HOME))], whatsapp: chats('androidUS', 'iphoneUS'), discord: [dc('en')] } : { instagram: [exportA()], youtube: ytTakeout().parts, snapchat: [snapExports().exp1], tiktok: [tiktokExport1()], facebook: [facebookOnly()], messenger: [messengerOnly()],
  netflix: [nfArchive(HOME)], whatsapp: chats('androidFR', 'iphoneFR'), discord: [dc('fr')] };
const PLATS = PICK ? PICK.split(',') : Object.keys(SRC), B = s => Buffer.from(s), T0 = Date.now();
let done = 0, runs = 0; const part = k => !process.env.MIROIR_PARTIES || process.env.MIROIR_PARTIES.includes(k);
// MIROIR_ROOT=<ancienne version> MIROIR_CONSTAT=1 : ne s'arrête pas au premier défaut, les compte
const CONSTAT = !!process.env.MIROIR_CONSTAT; let faults = 0;
const check = (name, fn) => { try { fn(); } catch (e) { if (!CONSTAT) throw e; faults++; console.log('DÉFAUT', name, '\n   ', String(e.actual ?? e.message).split('\n').slice(0, 14).join('\n    ').slice(0, 1800)); return; } done++; console.log('ok', name); };
const show = L => (CONSTAT && L.length ? `${L.length} cas\n` : '') + [...new Map(L.map(x => [x.replace(/#\d+|\d{3,}/g, '#'), x])).values()].slice(0, 12).join('\n');

/* ---------- Ce qui est contrôlé ---------- */
// Tout ce qui ressemble à un message du navigateur ou à une valeur qui fuit
const RAW = /Unexpected|position \d|is not (?:a|an|valid|iterable|defined|recognized)\b|Cannot |undefined|\bnull\b|\bNaN\b|\bInvalid|Failed|reading '|clé refusée|terminated|incorrect header|invalid |lecture seule|magasin inconnu|out of range|exceed|Maximum|Z_|unexpected|\[object|Error|contenu inattendu, /;
const said = a => (a.error ? [a.error] : [...a.res.errors.map(e => e.err), ...[...(a.res.results || []), ...(a.res.mods || [])].flatMap(x => x.bad || (Array.isArray(x.errors) ? x.errors : []))]);
const imported = a => (a.res ? (a.res.results || []).length + (a.res.mods || []).length : 0);
const keyOf = (s, r) => JSON.stringify([].concat(STORES[s].keyPath).map(k => r[k]));
function badNum(v, at = '', d = 0) {
  if (typeof v === 'number') return Number.isFinite(v) ? null : `${at} = ${v}`;
  if (typeof v === 'string') return v.includes('[object ') ? `${at} = ${v.slice(0, 40)}` : null; // un objet devenu texte
  if (d > 14 || !v || typeof v !== 'object') return null;
  const it = v instanceof Map ? [...v.values()] : v instanceof Set ? [...v] : null;
  for (const k of it ? it.keys() : Object.keys(v)) { const b = badNum(it ? it[k] : v[k], at + '.' + k, d + 1); if (b) return b; }
  return null;
}
const FAR = Date.now() + 3 * 864e5, DATED = ['ts', 'tm', 'first', 'last'];
// Une base saine : aucun nombre impossible, aucune date négative ou dans l'avenir ; rien n'a disparu depuis « before »
function sane(all, before) {
  const bad = [];
  for (const s of Object.keys(all)) for (const r of all[s]) {
    const b = badNum(r); if (b) bad.push(`${s}${s === 'kv' ? ' ' + String(r.k).split('|')[0] : ''}${b}`);
    for (const k of DATED) if (typeof r[k] === 'number' && (r[k] < 0 || (r[k] > 1e11 ? r[k] : r[k] * 1000) > FAR)) bad.push(`${s}.${k} : date ${r[k] < 0 ? 'négative' : 'future'}`);
  }
  if (before) for (const s of Object.keys(before)) { if (s === 'imports') continue; const K = new Set(all[s].map(r => keyOf(s, r))), gone = before[s].filter(r => !K.has(keyOf(s, r))); if (gone.length > (s === 'nfl' ? 1 : 0)) for (const r of gone) bad.push(`${s} : élément perdu`); } // Ma liste est un état : le titre abîmé, et lui seul, y change
  return bad;
}
// Listes de personnes datées, par plateforme : le nombre du dernier instantané de chaque liste
const NET = {
  instagram: d => { const s = d.snaps.slice().sort((a, b) => (a.date < b.date ? 1 : -1))[0]; return s ? [s.stats.followers, s.stats.following] : []; },
  youtube: d => { const s = d.kv.find(r => /^ytsubs\|/.test(r.k)); return s ? [s.v.v.length] : []; },
  snapchat: d => { const s = d.scfr.slice().sort((a, b) => (a.date < b.date ? 1 : -1))[0]; return s ? [s.F.length] : []; },
  tiktok: d => { const s = d.ttn.slice().sort((a, b) => (a.date < b.date ? 1 : -1))[0]; return s ? [s.F, s.G].map(L => (L ? L.length : null)) : []; },
  facebook: d => { const s = d.fbn.slice().sort((a, b) => (a.date < b.date ? 1 : -1))[0]; return s ? ['F', 'W', 'G'].map(k => (s[k] ? s[k].length : null)) : []; },
  messenger: () => [],
  whatsapp: () => [],
  discord: d => [d.dcg.filter(g => g.on).length, ((d.dcacc[0] || {}).prof || { friends: [] }).friends.length], // serveurs de ta liste, et tes amis
  netflix: d => [d.nfl.length], // Ma liste : un titre qui manque passerait pour un titre retiré
};
const saves = async (t, name) => { // une base, quelle qu'elle soit, doit pouvoir être sauvegardée puis relue à l'identique
  const b = await t.task('backup', { password: '' }); if (b.error) return `${name} : sauvegarde impossible, ${b.error}`;
  const u = thread(), r = await u.task('restore', { file: new File([b.res], 'x.miroir'), password: '' }); if (r.error) return `${name} : sauvegarde refusée au retour, ${r.error}`;
  const x = t.db.all(), y = u.db.all(); for (const s of Object.keys(x)) if (s !== 'kv' && x[s].length !== y[s].length) return `${name} : ${s} ${x[s].length} → ${y[s].length}`; return null;
};
const good = {}; for (const p of PLATS) { const t = thread(), a = await t.import(SRC[p]); assert.ok(!a.error && !said(a).length, p + JSON.stringify(a.error || said(a))); assert.deepEqual(sane(t.db.all()), [], p); good[p] = t; }
// Chaque cas part de la même base saine : une copie de celle qu'on vient de vérifier, et non plus un import refait à chaque fois (5.7.1)
const start = async p => resume(good[p]);
// Même archive, datée plus tard : ce qui manque dedans pourrait passer pour des départs
const later = n => n.replace('2026-12-01', '2026-12-08').replace('20261220T', '20261223T').replace(/mydata~\d+/, 'mydata~1798000000000').replace(/TikTok_Data_\d+/, 'TikTok_Data_1798000000').replace('2026-12-20', '2026-12-23');

/* ================= 1. L'archive elle-même ================= */
const rnd = Buffer.from(Array.from({ length: 5000 }, (_, i) => (i * 7919 + 13) % 251));
const crypt = b => { const e = Buffer.from(b); let p = e.readUInt32LE(e.length - 6); while (e.readUInt32LE(p) === 0x02014b50) { e.writeUInt16LE(e.readUInt16LE(p + 8) | 1, p + 8); p += 46 + e.readUInt16LE(p + 28); } return e; };
const scramble = b => { const f = Buffer.from(b), end = f.readUInt32LE(f.length - 6); let p = end; while (f.readUInt32LE(p) === 0x02014b50) { const at = f.readUInt32LE(p + 42), d = at + 30 + f.readUInt16LE(at + 26) + f.readUInt16LE(at + 28), n = f.readUInt32LE(p + 20); for (let i = 0; i < n; i++) f[d + i] ^= 0xa5; p += 46 + f.readUInt16LE(p + 28); } return f; };
const ARCH = {
  'zéro octet': [() => B(''), /Fichier vide \(0 octet\)/], 'un octet': [() => B('P'), /trop petit pour être un ZIP/], 'octets au hasard': [() => rnd, /n'est pas un ZIP/],
  'coupée à 10 %': [b => b.subarray(0, b.length * 0.1 | 0), /Archive incomplète/], 'coupée à 50 %': [b => b.subarray(0, b.length * 0.5 | 0), /Archive incomplète/], 'coupée à 99 %': [b => b.subarray(0, b.length * 0.99 | 0), /Archive incomplète/],
  'données brouillées': [scramble, /Archive abîmée : .*données compressées abîmées/], 'ZIP vide': [() => makeZip([]), /Ce ZIP est vide/], 'dossiers vides': [() => makeZip([['dossier/', ''], ['dossier/vide/', '']]), /que des dossiers vides/],
  'photos seules': [() => makeZip([['IMG_1.jpg', rnd], ['IMG_2.jpg', rnd]]), /Aucune donnée reconnue|seulement des photos|seulement leurs photos/], 'ZIP dans un ZIP': [(b, n) => makeZip([[n, b]]), /en contient un autre|seulement des photos|seulement leurs photos/],
  'image renommée': [() => Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), rnd]), /n'est pas un ZIP/], 'PDF renommé': [() => B('%PDF-1.4\n1 0 obj'), /pas un ZIP|trop petit/], 'page web renommée': [() => B('<!DOCTYPE html><html><body>Connexion requise</body></html>'), /page web, pas une archive/],
  'mot de passe': [crypt, /protégée par un mot de passe/],
};
if (part('1')) {
  const bad = []; let n = 0;
  for (const p of PLATS) for (const [k, [make, re]] of Object.entries(ARCH)) {
    const t = await start(p), w = JSON.stringify(t.db.all()), z = SRC[p][0], a = await t.import([{ name: z.name, buf: make(z.buf, z.name) }]), S = said(a); n++; runs++;
    if (imported(a)) bad.push(`${p}, ${k} : importée quand même`); if (JSON.stringify(t.db.all()) !== w) bad.push(`${p}, ${k} : base modifiée`);
    if (S.length !== 1 || !re.test(S[0])) bad.push(`${p}, ${k} : ${S.join(' | ')}`); if (S.some(m => RAW.test(m))) bad.push(`${p}, ${k}, message brut : ${S.join()}`);
  }
  check(`archives illisibles : ${n} cas (${Object.keys(ARCH).length} par plateforme), chacune refusée avec sa raison et quoi faire, base intacte à l'octet près`, () => assert.equal(show(bad), ''));
}
// Archive d'une plateforme sous le nom d'une autre : reconnue par son contenu, jamais mêlée
if (part('1')) {
  const bad = []; for (const p of PLATS) for (const q of PLATS) { if (p === q) continue; const t = thread(), a = await t.import([{ name: SRC[q][0].name, buf: SRC[p][0].buf }]); runs++; if (a.error || said(a).some(m => RAW.test(m))) bad.push(`${p} sous le nom de ${q} : ${said(a)}`); const got = a.res ? [...((a.res.results || []).length ? ['instagram'] : []), ...(a.res.mods || []).map(m => m.plat)] : []; if (got.some(x => x !== p)) bad.push(`${p} sous le nom de ${q} : lue comme ${got}`); }
  check('mauvais nom : une archive nommée comme celle d\'une autre plateforme est reconnue par son contenu', () => assert.equal(show(bad), ''));
}

/* ================= 2. Les fichiers à l'intérieur ================= */
const RAWS = {
  vide: () => B(''), blancs: () => B(' \n\t '), 'null': () => B('null'), texte: () => B('"x"'), nombre: () => B('42'), 'coupé à 30 %': b => b.subarray(0, b.length * 0.3 | 0), 'coupé à 90 %': b => b.subarray(0, b.length * 0.9 | 0), 'coupé à la fin': b => b.subarray(0, b.length - 2),
  'guillemets simples': b => B(b.toString('utf8').replaceAll('"', "'")), UTF16: b => Buffer.from('\ufeff' + b.toString('utf8'), 'utf16le'), gzip: b => gzipSync(b), 'page web': () => B('<!DOCTYPE html><html><body>x</body></html>'),
  '[]': () => B('[]'), '{}': () => B('{}'), 'virgule en trop': b => B(b.toString('utf8').replace(/([\]}])\s*$/, ',$1')), 'nombres « NaN »': b => B(b.toString('utf8').replace(/:\s*\d+/g, ': NaN')), 'marque BOM': b => Buffer.concat([B('\ufeff'), b]), 'octets faux': b => Buffer.concat([b.subarray(0, 40), Buffer.from([0xff, 0xfe, 0x80]), b.subarray(40)]), 'collé deux fois': b => Buffer.concat([b, b]),
};
// Ces états-là ne peuvent pas passer inaperçus dans un JSON qui sert vraiment
const LOUD = new Set(['vide', 'blancs', 'null', 'texte', 'nombre', 'coupé à 30 %', 'coupé à 90 %', 'coupé à la fin', 'guillemets simples', 'UTF16', 'gzip', 'page web']);
// Une discussion coupée se lit comme une discussion plus courte : rien, dans le texte, ne dit qu'il en manque
const WHOLE = /coupé|guillemets|UTF16/;
if (part('2')) for (const p of PLATS) {
  const bad = [], z0 = SRC[p][0], L = readZip(z0.buf), net0 = NET[p](good[p].db.all()), silent = []; let n = 0;
  const zipOf = (i, buf) => [{ name: later(z0.name), buf: makeZip(buf === null ? L.filter((_, j) => j !== i) : L.map((e, j) => (j === i ? [e[0], buf] : e))) }, ...SRC[p].slice(1).map(z => ({ name: later(z.name), buf: z.buf }))];
  const strip = d => { const o = structuredClone(d); o.imports = []; for (const s of ['accounts', 'ytacc', 'scacc', 'ttacc', 'fbacc', 'msacc', 'nfacc', 'waacc']) o[s] = []; for (const r of o.dcacc) delete r.imports; o.kv = []; o.inv = []; return JSON.stringify(o, (k, v) => (k === 'at' || k === 'id' && /\|\d{13}$/.test(v) || k === 'imp' || k === 's' && /\|\d{13}$/.test(v) ? 0 : v)); };
  const f0 = thread(); await f0.import(zipOf(-1, B(''))); const whole = strip(f0.db.all());
  for (const [i, [name, b]] of L.entries()) {
    if (!(p === 'whatsapp' ? /\.txt$/i : /\.(json|csv|html)$/i).test(name)) continue;
    const g = thread(); await g.import(zipOf(i, null)); const used = strip(g.db.all()) !== whole; // sert-il à quelque chose ?
    for (const [k, make] of Object.entries(RAWS)) {
      const t = await start(p), w = t.db.all(), a = await t.import(zipOf(i, make(b))), S = said(a), all = t.db.all(), f = name.split('/').pop(); n++; runs++;
      if (a.error) bad.push(`${f}, ${k} : tout s'arrête, ${a.error}`); if (S.some(m => RAW.test(m))) bad.push(`${f}, ${k}, message brut : ${S.find(m => RAW.test(m))}`);
      bad.push(...sane(all, w).map(x => `${f}, ${k} : ${x}`));
      // Un tableau sans guillemet, ou coupé pile entre deux lignes, est un tableau sain : rien à en dire
      const x = make(b), same = x.equals(b) || (k.startsWith('coupé') && x.at(-1) === 10);
      if (used && LOUD.has(k) && (/\.json$/i.test(name) || (p === 'netflix' && !same) || (p === 'whatsapp' && !WHOLE.test(k))) && !S.length) silent.push(`${f}, ${k}`);
      const net = NET[p](all); if (LOUD.has(k) || k === '{}') net.forEach((v, j) => { if (v != null && net0[j] != null && v < net0[j]) bad.push(`${f}, ${k} : liste passée de ${net0[j]} à ${v} (${p === 'netflix' ? 'Ma liste amputée' : 'faux départs'})`); });
    }
  }
  check(`${p}, fichiers internes : ${n} imports avec un fichier vide, coupé, brouillé ou remplacé ; rien de perdu, aucun faux départ, aucun message en anglais`, () => assert.equal(show(bad), ''));
  check(`${p} : un fichier utile abîmé est toujours signalé, jamais passé sous silence`, () => assert.equal(show(silent), ''));
}

/* ================= 3. Les valeurs : chaque champ, avec le pire ================= */
if (part('3')) for (const p of PLATS.filter(x => x !== 'whatsapp')) { // un texte n'a pas de champs : voir resistance-wa.mjs
  const F = parsed(SRC[p].map(z => ({ name: later(z.name), buf: z.buf })));
  const most = Math.max(...F.flatMap(z => z.list.map(f => f.P.length))), rounds = TOUT ? most : Math.min(most, 5), bad = []; let n = 0, k0 = 0, sv = 0;
  for (const [kind, v] of Object.entries(BAD)) for (let i = 0; i < rounds; i++) {
    const at = TOUT ? i : (k0++ * 7919) % most, used = [];
    const Z = damage(F, v, at, TOUT, used);
    const t = await start(p), was = t.db.all(), a = await t.import(Z), S = said(a), ex = `« ${kind} » #${at} ${used.slice(0, 3).join(' ')}`; n++; runs++;
    if (a.error) bad.push(`tout s'arrête, ${a.error} ${ex}`); for (const m of S) if (RAW.test(m)) bad.push(`message brut : ${m} ${ex}`);
    for (const x of [...((a.res || {}).results || []), ...((a.res || {}).mods || [])]) { const b = badNum(x); if (b) bad.push(`bilan d'import ${b} ${ex}`); }
    bad.push(...sane(t.db.all(), was).map(x => `${x} ${ex}`));
    if (i % (TOUT ? 25 : 2) === 0) { const s = await saves(t, ex); sv++; if (s) bad.push(s); }
  }
  check(`${p}, valeurs : ${n} imports, chaque fichier abîmé à la fois, ${Object.keys(BAD).length} sortes de valeurs ; base saine et complète, ${sv} sauvegardes relues`, () => assert.equal(show(bad), ''));
}

/* ================= 4. Doublons et comptes vides ================= */
if (part('4')) for (const p of PLATS) {
  const t = await start(p), at = d => { const o = structuredClone(d); o.imports = []; for (const s of ['ytacc', 'scacc', 'ttacc', 'fbacc', 'msacc', 'nfacc', 'waacc', 'dcacc']) for (const r of o[s]) delete r.imports; o.inv = []; return JSON.stringify(o, (k, v) => (k === 'at' ? 0 : k === 'imp' ? 0 : v)); }, w = at(t.db.all());
  const again = await t.import(SRC[p]), w2 = at(t.db.all()), copy = await t.import([...SRC[p], ...SRC[p].map(z => ({ name: z.name.replace(/\.zip$/, ' (1).zip'), buf: z.buf }))]), w3 = at(t.db.all()), u = thread(); await u.import([...SRC[p], ...SRC[p]]); runs += 3;
  const count = d => Object.fromEntries(Object.entries(d).filter(([s]) => !/^(imports|inv|kv)$/.test(s)).map(([s, L]) => [s, L.length]));
  check(`${p}, doublons : même archive réimportée, copie « (1) » jointe, même fichier choisi deux fois ; la base ne change pas`, () => { assert.ok(!said(again).length && !said(copy).length, said(again).concat(said(copy)).join()); assert.equal(w2, w); assert.equal(w3, w); assert.deepEqual(count(u.db.all()), count(good[p].db.all())); });
  if (p === 'whatsapp') continue; // pas de compte vide : un export est une discussion
  // Compte tout neuf : les mêmes fichiers, avec des listes toutes vides ; puis la vraie archive par-dessus
  const Z = emptied(SRC[p]);
  const v = thread(), a = await v.import(Z), all = v.db.all(), s = await saves(v, 'compte vide'), after = await v.import(SRC[p].map(z => ({ name: later(z.name), buf: z.buf }))), full = v.db.all(); runs += 2;
  check(`${p}, compte entièrement vide : importé sans erreur ni nombre impossible, sauvegardable, puis complété par une vraie archive`, () => { assert.ok(!a.error && !said(a).some(m => RAW.test(m)), said(a).join()); assert.deepEqual(sane(all), []); assert.equal(s, null); assert.ok(!after.error && !said(after).length, said(after).join()); const c = count(full), g = count(good[p].db.all()); for (const k of Object.keys(g)) if (!/^(rels|relx|snaps|rawx|accounts)$/.test(k)) assert.ok(c[k] >= g[k], `${k} ${c[k]} ${g[k]}`); });
}

/* ================= 5. Plus de place au milieu d'un import ================= */
if (part('5')) for (const p of PLATS) {
  const t = await start(p), w = t.db.all(), tx = t.db.transaction.bind(t.db); let left = 3;
  t.db.transaction = (names, mode) => { const x = tx(names, mode); if (mode === 'readwrite') { const st = x.objectStore; x.objectStore = n => { const o = st(n), put = o.put, add = o.add, full = () => { if (left-- <= 0) throw Object.assign(new Error('The quota has been exceeded.'), { name: 'QuotaExceededError' }); }; o.put = v => { full(); return put(v); }; o.add = v => { full(); return add(v); }; return o; }; } return x; };
  const a = await t.import(SRC[p].map(z => ({ name: later(z.name), buf: z.buf }))); runs++; t.db.transaction = tx;
  check(`${p}, téléphone plein en plein import : dit clairement, rien de perdu, et l'import suivant se passe bien`, () => { assert.match(a.error || said(a).join(), /Plus assez d'espace|plus assez d'espace/); assert.deepEqual(sane(t.db.all(), w), []); });
  const r = await t.import(SRC[p].map(z => ({ name: later(z.name), buf: z.buf }))); check(`${p} : import suivant complet`, () => assert.ok(!r.error && !said(r).length, p + ' ' + said(r).join()));
}
console.log(`${faults ? faults + ' défauts, ' : ''}${done} vérifications, ${runs} imports abîmés, ${Math.round((Date.now() - T0) / 1000)} s`);
