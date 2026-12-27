// Tests de résistance propres à Discord (5.8.0), sur le vrai fil d'arrière-plan et une base en mémoire. Lancement :
//   node tests/resistance-dc.mjs                   : toutes les parties, l'une après l'autre
//   MIROIR_PARTIES=ab node tests/resistance-dc.mjs : seulement ces parties
//   MIROIR_GRAINE=42 … : d'autres hasards ; MIROIR_CONSTAT=1 : compte les défauts sans s'arrêter ; MIROIR_MO=100 : une télémétrie moins lourde (partie i)
// Le principe : une archive saine donne une base de référence, elle-même recomptée depuis le monde inventé qui a servi à l'écrire. La même, abîmée quelque
// part, doit rester saine, compter juste et le dire ; et l'archive saine, réimportée ensuite, doit rendre la référence, sans doublon.
//  a. Français ou anglais, JSON ou CSV, dossiers    b. Messages coupés, octets abîmés
//  c. Télémétrie coupée, mêlée, abîmée              d. Preuve du dédoublonnage par event_id
//  e. Dates de toutes les formes, valeurs absurdes  f. Archives partielles, dans tous les ordres
//  g. Fuseaux horaires et changements d'heure       h. Sauvegardes piégées
//  i. Télémétrie de 500 Mo, mémoire mesurée         j. ZIP piégés, fichiers démesurés, textes faits pour bloquer
import { execFileSync } from 'node:child_process';
import { mkdtempSync, openAsBlob, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gunzipSync } from 'node:zlib';
import { chrono } from './chrono.mjs';
import { thread, resume, file, E } from './fil.mjs';
import * as F from './fixtures-dc.mjs';
import { makeZip } from './zip.mjs';
import { backupFile } from './fixtures-523.mjs';

/* Partie i, dans un processus à elle, qui n'a jamais vu l'archive se fabriquer : il l'ouvre depuis le disque, l'importe, et dit ce qu'il lui a fallu de mémoire */
if (process.argv[2] === '--lourd') {
  const t = thread(), warm = await t.import([F.archive(F.world({ per: 20, tel: 2 }))]), u = thread(); if (warm.error) throw new Error(warm.error);
  const f = new File([await openAsBlob(process.argv[3])], 'package.zip'), rss0 = process.memoryUsage().rss, at = Date.now(), c0 = chrono(); let peak = rss0; const tick = setInterval(() => { peak = Math.max(peak, process.memoryUsage().rss); }, 20);
  const a = await u.task('import', { files: [f] }); clearInterval(tick); const d = u.db.all();
  console.log(JSON.stringify({ error: a.error, res: a.res, ms: Date.now() - at, cpu: chrono() - c0, more: Math.max(peak, process.resourceUsage().maxRSS * 1024) - rss0, tel: (d.kv.find(r => r.k === 'dcagg|dc') || { v: {} }).v.tel, arch: (d.dcacc[0] || {}).tel, rows: Object.fromEntries(['dcm', 'dcc', 'dcg', 'dch'].map(s => [s, d[s].length])), weight: JSON.stringify(d.dch).length }));
  process.exit(0);
}

const PARTS = process.env.MIROIR_PARTIES || 'abcdefghij', part = k => PARTS.includes(k), CONSTAT = !!process.env.MIROIR_CONSTAT, SEED = +process.env.MIROIR_GRAINE || 1, T0 = Date.now();
const rng = s => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
let done = 0, runs = 0, faults = 0;
const check = (name, bad) => { if (!bad.length) { done++; console.log('ok', name); return; } faults++; console.log('DÉFAUT', name, `\n    ${bad.length} cas\n    ` + bad.slice(0, +process.env.MIROIR_VUS || 10).map(x => String(x).slice(0, 420)).join('\n    ')); if (!CONSTAT) { console.error('Arrêt au premier défaut (MIROIR_CONSTAT=1 pour continuer).'); process.exit(1); } };
const RAW = /Unexpected|position \d|is not (?:a|an|valid|iterable|defined|recognized)\b|Cannot |undefined|\bnull\b|\bNaN\b|\bInvalid|Failed|reading '|terminated|incorrect header|invalid |out of range|exceed|Maximum|Z_|\[object|Error/;
const Dc = E.MODULES.discord.api, { HOUR, DAY, utc } = F, plain = v => JSON.stringify(v, (k, x) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.keys(x).sort().map(q => [q, x[q]])) : x)), sum = L => L.reduce((a, b) => a + b, 0);
const said = a => (a.error ? [a.error] : [...a.res.errors.map(e => e.err), ...a.res.mods.flatMap(m => m.errors)]), mod = a => (a.res && a.res.mods.find(m => m.plat === 'discord')) || null, clean = a => said(a).filter(m => RAW.test(m)).map(m => 'message brut : ' + m);
// Ce que la base contient, en lignes comparables. Les messages du monde inventé s'écrivent de la même façon : la comparaison ne demande rien au moteur
const KINDS = { png: 'i', jpg: 'i', mp4: 'v', ogg: 'a', pdf: 'f', gif: 'g' }, rows = { dcm: r => [r.c, r.tm, r.i, r.x || '', r.p || ''].join('¦'), dcc: r => [r.c, r.k, r.t].join('¦'), dcg: r => [r.g, r.t, r.on, r.own || 0].join('¦'), dch: r => r.h + plain({ ...r, a: 0, h: 0 }) };
const see = (t, s) => t.db.dump(s).map(rows[s]).sort(), truth = M => M.map(m => [m.c, Math.floor(m.tm / 1000) * 1000, m.id, m.x, m.att.map(u => KINDS[/\.(\w+)(?:\?|$)/.exec(u.split('/').pop())[1]]).join('')].join('¦')).sort();
const missing = (have, want) => { const m = have.reduce((o, x) => o.set(x, (o.get(x) || 0) + 1), new Map()), out = []; for (const x of want) { const k = m.get(x) || 0; if (k) m.set(x, k - 1); else out.push(x); } return out; };
const same = (a, b, what = '') => { const x = missing(a, b), y = missing(b, a); return [...(x.length ? [`${what}${x.length} perdu(s) : ${x[0].slice(0, 200)}`] : []), ...(y.length ? [`${what}${y.length} en trop : ${y[0].slice(0, 200)}`] : [])]; };
const all4 = (t, u, list = ['dcm', 'dcc', 'dcg', 'dch']) => list.flatMap(s => same(see(t, s), u[s] || see(u, s), s + ' : '));
/* Une base saine : dates et genres possibles, aucun nombre impossible, des statistiques égales à un recomptage naïf, des anecdotes lisibles */
async function sane(t) {
  const d = t.db.all(), bad = [], far = Date.now() + 3 * DAY, C = new Map(d.dcc.map(c => [c.c, c])), G = (d.kv.find(r => r.k === 'dcagg|dc') || {}).v, odd = v => { const s = JSON.stringify(v, (k, x) => (typeof x === 'number' && !Number.isFinite(x) ? '¤' + x : x === undefined ? '¤undefined' : x)), i = s.indexOf('¤'); return i < 0 ? null : [s.slice(Math.max(0, i - 60), i + 20)]; };
  for (const r of d.dcm) { if (!(Number.isInteger(r.tm) && r.tm >= F.EPOCH && r.tm < far)) bad.push(`date ${r.tm}`); if (r.x != null && typeof r.x !== 'string') bad.push('texte qui n\'en est pas un'); if (!/^[ivagf]*$/.test(r.p || '')) bad.push('pièce jointe ' + r.p); if (!C.has(r.c)) bad.push('message sans salon'); }
  for (const c of d.dcc) if (!['dm', 'grp', 'srv', 'autre'].includes(c.k)) bad.push('genre de salon ' + c.k);
  for (const r of d.dch) { const tm = Date.parse(r.h + ':00:00Z'); if (!(tm >= F.EPOCH && tm < far)) bad.push('heure ' + r.h); if (!(r.n >= 0) || (r.m || 0) > DAY / 1000 || (r.m || 0) > (r.s || 0)) bad.push(`heure ${r.h} : ${plain(r).slice(0, 150)}`); }
  const o = odd([d.dcm, d.dcc, d.dcg, d.dch, d.dcacc]); if (o) bad.push('nombre impossible : ' + o[0]);
  if (!d.dcacc.length) return bad; if (!G) return [...bad, 'statistiques absentes'];
  const n = d.dcm.length, at = 'statistiques : '; if (odd(G)) bad.push(at + odd(G)[0]);
  if ([G.n, sum(G.hours), sum(G.heat), sum(Object.values(G.months)), sum(Object.values(G.days)), sum(Object.values(G.years)), sum(G.chans.map(c => c.n)), sum(Object.values(G.kinds).map(k => k[1]))].some(x => x !== n)) bad.push(`${at}${n} messages, ${[G.n, sum(G.hours), sum(Object.values(G.months)), sum(G.chans.map(c => c.n))]} recomptés`);
  if (G.w !== sum(d.dcm.map(m => Dc.countWords(m.x || ''))) || G.w !== sum(G.chans.map(c => c.w))) bad.push(at + 'mots'); if (G.p !== sum(d.dcm.map(m => (m.p || '').length))) bad.push(at + 'pièces jointes');
  if (d.dch.length) { const T = G.tel, H = d.dch, k = q => sum(H.map(r => (r.k || {})[q] || 0)); if (!T || T.n !== sum(H.map(r => r.n)) || sum(Object.values(T.days)) !== T.n || sum(Object.values(T.months)) !== T.n || T.sec !== sum(H.map(r => r.s || 0)) || sum(T.opens) !== k('app') || T.long !== Math.max(...H.map(r => r.m || 0))) bad.push(at + 'télémétrie'); }
  try { const r = await Dc.load(t.db); if (r) for (const a of Dc.anecdotes(r)) if (/undefined|NaN|\[object/.test(a.text)) bad.push('anecdote ' + a.text); if (r) Dc.gamesOf(r); } catch (e) { bad.push('anecdotes : ' + e.message); }
  return bad;
}
const imp = async (L, t = thread(), paths) => { const r = await t.task('import', { files: [].concat(L).map(f => (f.buf ? file(f) : f)), ...(paths ? { paths } : {}) }); runs++; return [t, r]; };
const each = async (L, fn) => { const I = [...L].entries(); await Promise.all([0, 1, 2, 3].map(async () => { for (const [i, x] of I) await fn(x, i); })); };
const zip = (L, name = 'package.zip') => ({ name, buf: makeZip(L.map(([n, v]) => [n, Buffer.isBuffer(v) ? v : Buffer.from(typeof v === 'string' ? v : JSON.stringify(v))])) });
// Un seul fichier changé dans l'archive ; f reçoit son contenu
const swap = (L, re, f) => { let k = 0; const R = L.map(([n, v]) => (re.test(n) ? (k++, [n, f(v, n)]) : [n, v])); if (!k) throw new Error('fichier introuvable : ' + re); return zip(R); };
const EV = /\/events-[^/]*\.json$/, W = F.world({ per: 420, tel: 16, seed: 20 + SEED }), REF = await (async () => { const [t, a] = await imp(F.archive(W)), bad = [...said(a), ...(await sane(t)), ...same(see(t, 'dcm'), truth(W.M))]; if (bad.length) throw new Error('référence : ' + bad.join(' | ')); return t; })(), NEV = W.tel.E.length;

/* ================= a. Toutes les écritures de la même archive ================= */
if (part('a')) {
  const bad = [], V = ['fr', 'en'].flatMap(lang => [false, true].flatMap(csv => [false, true].flatMap(old => ['', 'package', 'Téléchargements/mes données (1)/discord'].map(root => ({ lang, csv, old, root }))))), one = thread();
  for (const o of V) {
    const ex = `${o.lang}, ${o.csv ? 'CSV' : 'JSON'}, ${o.old ? 'ancienne' : 'récente'}, « ${o.root} »`, [t, a] = await imp(F.archive(W, o)), d = F.folder(W, { ...o, root: o.root || 'package' }), [u, b] = await imp(d.files, thread(), d.paths);
    bad.push(...said(a).concat(await sane(t), all4(t, REF)).map(m => `${ex} : ${m}`), ...said(b).concat(all4(u, REF)).map(m => `${ex}, décompressée : ${m}`));
    const [, c] = await imp(F.archive(W, o), one); if (!mod(c) || mod(c).added !== (o === V[0] ? W.M.length : 0)) bad.push(`${ex}, l'une après l'autre : ${mod(c) && mod(c).added} ajoutés, ${said(c)}`); bad.push(...all4(one, REF).map(m => `${ex}, l'une après l'autre : ${m}`));
  }
  check(`${V.length} écritures de la même archive (français ou anglais, JSON ou CSV, avec ou sans « c », avec ou sans dossier autour), en ZIP puis décompressées : la même base, et aucun doublon de l'une à l'autre`, bad);
}

/* ================= b. Messages coupés, octets abîmés ================= */
if (part('b')) {
  const W = F.world({ per: 180, tel: 1, seed: 30 + SEED }), bad = [], R = rng(SEED + 1), at = c => new RegExp(`/c?${F.CHANS[c].id}/messages\\.(?:json|csv)$`); let n = 0; const quiet = [], want = truth(W.M), ids = new Set(W.M.map(m => m.id));
  const hurt = async (csv, L, c, f, ex, soft) => { // soft : un octet faux peut tomber au milieu d'un numéro ou d'une date ; le reste doit revenir
    let whole = false; const [t, a] = await imp(swap(L, at(c), v => { const x = f(v); whole = csv && [10, 13].includes(x.at(-1)); return x; })); n++; // un tableau coupé pile entre deux lignes est un tableau sain bad.push(...clean(a).concat(await sane(t)).map(m => `${ex} : ${m}`)); if (!mod(a)) { bad.push(`${ex} : toute l'archive refusée, ${said(a)}`); return; }
    const odd = t.db.dump('dcm').filter(r => !ids.has(r.i)); if (odd.length && !soft) bad.push(`${ex} : message fantôme ${rows.dcm(odd[0])}`); if (t.db.dump('dcm').length < want.length && !said(a).length && !whole) quiet.push(ex);
    const [, b] = await imp(zip(L), t); bad.push(...said(b).concat(soft ? missing(see(t, 'dcm'), want).map(x => 'perdu : ' + x) : same(see(t, 'dcm'), want)).slice(0, 2).map(m => `${ex}, puis saine : ${m}`));
  };
  for (const csv of [false, true]) {
    const L = F.files(W, { csv, sans: ['activite'] }), len = c => Buffer.byteLength(L.find(([x]) => at(c).test(x))[1]), cut = k => v => Buffer.from(v).subarray(0, k), nm = csv ? 'CSV' : 'JSON';
    await each([...Array.from({ length: 40 }, () => [0, 1 + Math.floor(R() * (len(0) - 1))]), ...Array.from({ length: 90 }, (_, i) => [6, len(6) - 1 - i])], ([c, k]) => hurt(csv, L, c, cut(k), `${nm} coupé à ${k} octets sur ${len(c)}`));
    await each([1, 1, 1, 4, 4, 30, 30, 200].map((k, i) => [k, i]), ([k, i]) => { const r = rng(SEED * 100 + i), f = v => { const b = Buffer.from(v); for (let j = 0; j < k; j++) b[Math.floor(r() * b.length)] = 32 + Math.floor(r() * 95); return b; }; return hurt(csv, L, 0, f, `${nm}, ${k} octets au hasard`, true); });
    await each(Object.entries({ 'fins de ligne de Windows': v => v.replace(/\r?\n/g, '\r\n'), BOM: v => '\ufeff' + v, ...(csv ? { 'colonnes dans un autre ordre': v => reorder(v), 'colonne en plus': v => reorder(v, true) } : { 'une ligne par message': v => v.replace(/\}, \{/g, '},\n  {'), 'numéros entre guillemets': v => v.replace(/"ID": (\d+)/g, '"ID": "$1"'), 'clés en minuscules': v => v.replace(/"(ID|Timestamp|Contents|Attachments)": /g, (m, k) => `"${k.toLowerCase()}": `) }) }), async ([k, f]) => { const [t, a] = await imp(zip(L.map(([x, v]) => (/messages\.(?:json|csv)$/.test(x) ? [x, f(v)] : [x, v])))); n++; bad.push(...said(a).concat(same(see(t, 'dcm'), k.startsWith('fins') ? see(t, 'dcm') : want)).map(m => `${nm}, ${k} : ${m}`)); if (t.db.dump('dcm').length !== want.length) bad.push(`${nm}, ${k} : ${t.db.dump('dcm').length} messages`); });
  }
  if (quiet.length) bad.push(`${quiet.length} fois, des messages manquaient sans un mot : ${quiet.slice(0, 5).join(' ; ')}`);
  check(`messages abîmés : ${n} archives, en JSON et en CSV, fichier coupé n'importe où ou brouillé ; aucun message inventé, la coupure est dite, et l'archive saine rend tout, sans doublon`, bad);
}
function reorder(v, more) { // les mêmes colonnes, à l'envers ; un petit lecteur de tableau, écrit pour ce test
  const L = []; let row = [], x = '', q = false; for (let i = 0; i < v.length; i++) { const c = v[i]; if (q) { if (c === '"') { if (v[i + 1] === '"') { x += '"'; i++; } else q = false; } else x += c; } else if (c === '"') q = true; else if (c === ',') { row.push(x); x = ''; } else if (c === '\n') { row.push(x.replace(/\r$/, '')); L.push(row); row = []; x = ''; } else x += c; }
  return L.map((r, i) => [...(more ? [i ? 'x' : 'Nouveau'] : []), ...r.reverse()].map(s => (/[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s)).join(',')).join('\r\n') + '\r\n';
}

/* ================= c. Télémétrie coupée, mêlée, abîmée ================= */
if (part('c')) {
  const bad = [], R = rng(SEED + 2), pick = k => Math.floor(R() * k), L = F.files(W, { sans: ['serveurs', 'pubs'] }), want = see(REF, 'dch'), byH = new Map(REF.db.dump('dch').map(r => [r.h, r.n])); let n = 0;
  const mix = A => { const M = A.slice(); for (let i = M.length - 1; i > 0; i--) { const j = pick(i + 1); [M[i], M[j]] = [M[j], M[i]]; } return M; }, JUNK = ['', '   ', 'null', '[]', '{}', '{', '}', 'x', '<html>', '"event_type"', '{"event_type":""}', '{"event_type":null,"event_id":null}', '{"a":1}', '\u0000\u0000', '{"event_type"', '{"event_type":"app_opened"', '////', '{"event_type":{"a":1}}'];
  // exact : rien n'est perdu, la base doit être la bonne du premier coup
  const OPS = { 'lignes mélangées': [A => mix(A), 1], 'lignes doublées': [A => A.flatMap(x => (R() < 0.3 ? [x, x, x] : [x])), 1], 'tout deux fois': [A => [...A, ...mix(A)], 1], 'lignes vides': [A => A.flatMap(x => [x, '', '  ']), 1], 'fins de ligne de Windows': [A => A.map(x => x + '\r'), 1], 'lignes parasites': [A => A.flatMap(x => (R() < 0.2 ? [JUNK[pick(JUNK.length)], x] : [x])), 1], 'espaces dans les lignes': [A => A.map(x => '  ' + JSON.stringify(JSON.parse(x), null, 1).replace(/\n\s*/g, ' ') + ' '), 1], 'clés dans un autre ordre': [A => A.map(x => JSON.stringify(Object.fromEntries(Object.entries(JSON.parse(x)).reverse()))), 1],
    'lignes perdues': [A => A.filter(() => R() > 0.3), 0], 'lignes raccourcies': [A => A.map(x => (R() < 0.2 ? x.slice(0, pick(x.length)) : x)), 0], 'débuts perdus': [A => A.map(x => (R() < 0.2 ? x.slice(1 + pick(x.length)) : x)), 0], 'lignes collées': [A => A.reduce((o, x) => (R() < 0.2 && o.length ? (o[o.length - 1] += x) : o.push(x), o), []), 0] };
  const run = async (f, ex, exact, slack = 0) => {
    const [t, a] = await imp(zip(L.map(([x, v]) => (EV.test(x) ? [x, f(v)] : [x, v])))); n++; bad.push(...clean(a).concat(await sane(t)).map(m => `${ex} : ${m}`)); if (exact) bad.push(...same(see(t, 'dch'), want).map(m => `${ex} : ${m}`));
    let over = 0; for (const r of t.db.dump('dch')) over += Math.max(0, r.n - (byH.get(r.h) || 0)); if (over > slack) bad.push(`${ex} : ${over} évènements de trop`); if (!exact && !said(a).length && !/perdues|au hasard/.test(ex)) bad.push(`${ex} : rien n'est dit`); // un octet faux au milieu d'un texte ne se voit pas
    if (slack) return; const [, b] = await imp(zip(L), t); bad.push(...said(b).concat(same(see(t, 'dch'), want)).map(m => `${ex}, puis saine : ${m}`));
  };
  const text = f => v => f(v.split('\n').filter(Boolean)).join('\n') + '\n';
  for (const [k, [f, exact]] of Object.entries(OPS)) for (let i = 0; i < 3; i++) await run(text(f), k, exact);
  await each(Array.from({ length: 60 }, () => R()), x => run(v => { const b = Buffer.from(v), k = Math.floor(b.length * x); return b.subarray(0, b[k - 1] === 10 ? k - 2 : k); }, `coupée à ${(x * 100).toFixed(1)} %`, 0)); // coupée pile entre deux lignes, elle serait saine
  // Un octet faux dans un identifiant ou une date en fait un autre évènement : au plus un de trop par octet
  for (const k of [1, 10, 100, 1000]) await run(v => { const b = Buffer.from(v); for (let i = 0; i < k; i++) b[pick(b.length)] = 32 + pick(95); return b; }, `${k} octets au hasard par fichier`, 0, 3 * k);
  check(`télémétrie abîmée : ${n} archives (${Object.keys(OPS).length} sortes de désordre, soixante coupures, jusqu'à mille octets faux) ; jamais un évènement compté deux fois, et l'archive saine rend le compte exact`, bad);
}

/* ================= d. Preuve du dédoublonnage ================= */
if (part('d')) {
  const bad = [], R = rng(SEED + 3), E0 = W.tel.E, base = F.files(W, { sans: ['activite'] }), want = see(REF, 'dch'), K = W.tel.T.k, A = [];
  const put = L => zip([...base, ...L.map(([d, v], i) => [`Activité/${d}/events-2026-${String(i).padStart(5, '0')}-of-${String(L.length).padStart(5, '0')}.json`, F.ndjson(v)])]), mixed = L => L.map(x => [R(), x]).sort((x, y) => x[0] - y[0]).map(x => x[1]), DIR = ['analytics', 'reporting', 'tns', 'modeling'];
  // Le même lot d'évènements, réparti et recopié de toutes les façons
  A.push(['un seul dossier', [['analytics', E0]]], ['deux dossiers', [['analytics', E0], ['tns', E0]]], ['trois dossiers', [['analytics', E0], ['reporting', E0], ['tns', E0]]], ['quatre dossiers', DIR.map(d => [d, E0])], ['dix copies en désordre', Array.from({ length: 10 }, (_, i) => [DIR[i % 4], mixed(E0)])], ['sans analytics', [['reporting', E0], ['tns', mixed(E0)]]]);
  for (let i = 0; i < 12; i++) { const P = Array.from({ length: 2 + (i % 5) }, () => []); for (const e of E0) { const k = 1 + Math.floor(R() * Math.min(3, P.length)), S = mixed(P.map((_, j) => j)).slice(0, k); for (const j of S) P[j].push(e); } A.push([`éparpillés dans ${P.length} fichiers`, P.map((v, j) => [DIR[j % 4], mixed(v)]).filter(x => x[1].length)]); }
  let raw = 0;
  for (const [k, L] of A) {
    const [t, a] = await imp(put(L)), m = mod(a), lines = sum(L.map(x => x[1].length)); raw += lines; bad.push(...said(a).concat(await sane(t), same(see(t, 'dch'), want)).map(x => `${k} : ${x}`)); if (!m || m.tel.raw !== lines || m.tel.uniq !== NEV) bad.push(`${k} : ${m && plain(m.tel)} au lieu de ${lines} lignes et ${NEV} évènements`);
    const g = t.db.dump('kv').find(r => r.k === 'dcagg|dc').v.tel; if (g.n !== NEV || g.k.app !== K.app_opened || g.k.game !== K.launch_game || g.k.re !== K.add_reaction || g.k.vm !== (K.voice_message_recorded || undefined) || g.sec !== W.tel.T.sec) bad.push(`${k} : ${[g.n, g.k.app, g.k.game, g.k.re, g.k.vm, g.sec]}`);
  }
  check(`dédoublonnage : ${NEV} évènements écrits ${raw} fois au total dans ${A.length} répartitions de dossiers ; chacune en rend exactement ${NEV}, et les mêmes comptes, heure par heure`, bad);
  // L'identifiant seul décide : ni le contenu, ni la place
  const b2 = [], tel = async L => { const [t, a] = await imp(put(L)), m = mod(a); b2.push(...clean(a)); return m && m.tel ? [m.tel.raw, m.tel.uniq] : said(a); }, eq = (k, x, y) => { if (String(x) !== String(y)) b2.push(`${k} : ${x} au lieu de ${y}`); };
  eq('recopié avec d\'autres champs', await tel([['analytics', E0], ['tns', E0.map(e => ({ ...e, client_send_timestamp: F.quoted(utc(2026, 12, 19)), os: 'autre', domain: 'TNS' }))]]), [2 * NEV, NEV]);
  eq('même contenu, autre identifiant', await tel([['analytics', E0], ['tns', E0.map((e, i) => ({ ...e, event_id: 'B' + i }))]]), [2 * NEV, 2 * NEV]);
  const bare = E0.map(({ event_id, ...e }) => e), diff = new Set(bare.map(e => JSON.stringify(e))).size; eq('sans identifiant, ligne pour ligne', await tel([['analytics', bare], ['tns', bare]]), [2 * NEV, diff]);
  eq('identifiant vide ou nul', await tel([['analytics', E0.map((e, i) => ({ ...e, event_id: i % 2 ? null : '' }))]]), [NEV, new Set(E0.map((e, i) => JSON.stringify({ ...e, event_id: i % 2 }))).size]);
  // « event_id » écrit dans un autre champ, avant le vrai : c'est le vrai qui compte
  eq('faux identifiant dans une valeur', await tel([['analytics', E0.map(e => ({ note: 'mon "event_id":"X" à moi', ...e }))]]), [NEV, NEV]);
  // Les empreintes : deux millions d'identifiants de la vraie forme, sans une confusion, dans un tableau de 32 Mo
  const S = Dc.hashSet(), N = 2e6; let twin = 0; const id = i => `AAAAAA${(i * 7919).toString(36).padStart(10, '0')}${((i * 2654435761) >>> 0).toString(36)}==`; for (let i = 0; i < N; i++) { const s = id(i); if (!S.add(Dc.hashAt(s, 0, s.length))) twin++; } for (let i = 0; i < N; i += 7) { const s = 'xx' + id(i); if (S.add(Dc.hashAt(s, 2, s.length))) twin++; } eq('deux millions d\'identifiants', [twin, S.size], [0, N]);
  check('l\'identifiant seul décide : une copie retouchée compte une fois, deux évènements jumeaux comptent deux ; sans identifiant, la ligne entière ; deux millions d\'identifiants sans une confusion', b2);
}

/* ================= e. Dates de toutes les formes, valeurs absurdes ================= */
if (part('e')) {
  const bad = [], want = see(REF, 'dch'), base = F.files(W, { sans: ['activite', 'serveurs', 'pubs'] }), ev = (f, L = W.tel.E, B = base) => zip([...B, ['Activité/analytics/events-2026-00000-of-00001.json', L.map(f).join('\n') + '\n']]), ms = e => Date.parse(JSON.parse(e.timestamp)), iso = e => new Date(ms(e)).toISOString();
  const FORMS = { 'guillemets doublés': e => F.quoted(ms(e)), simple: iso, 'espace et UTC': e => iso(e).replace('T', ' ').replace('Z', ' UTC'), 'décalage nul': e => iso(e).replace('Z', '+00:00'), 'heure de Paris': e => new Date(ms(e) + HOUR).toISOString().replace('Z', '+01:00'), 'heure de l\'Inde': e => new Date(ms(e) + 5.5 * HOUR).toISOString().replace('Z', '+05:30'), microsecondes: e => iso(e).replace('Z', '000+00:00'), 'millisecondes en nombre': ms, 'millisecondes en texte': e => `"${ms(e)}"`, 'sans fuseau': e => iso(e).replace('Z', '') };
  for (const [k, f] of Object.entries(FORMS)) { const [t, a] = await imp(ev(e => JSON.stringify({ ...e, timestamp: f(e) }))); bad.push(...said(a).concat(same(see(t, 'dch'), want)).map(m => `date « ${k} » : ${m}`)); }
  { const [t, a] = await imp(ev(({ timestamp, ...e }) => JSON.stringify({ ...e, timestamp: 'null', client_track_timestamp: timestamp }))); bad.push(...said(a).concat(same(see(t, 'dch'), want)).map(m => `date de l'appareil : ${m}`)); }
  check(`dates : ${Object.keys(FORMS).length + 1} façons d'écrire la même heure, toutes rangées dans la bonne`, bad);
  const worse = [], WILD = [null, true, 0, -1, 1e20, -1e20, 1.5, '', ' ', 'null', '"null"', 'NaN', 'Infinity', '-Infinity', '1e999', '__proto__', 'constructor', '<img src=x>', '\u202e\u0000', '\ud83d', 'é'.repeat(5000), '"'.repeat(50), '\\'.repeat(51), {}, { a: { b: 1 } }, [], [[null]], '9999-99-99T99:99:99Z', '0000-00-00 00:00:00', '1969-12-31T23:59:59Z', '2999-01-01T00:00:00Z', 99999999999999];
  const KEYS = ['event_type', 'timestamp', 'event_id', 'session', 'duration', 'channel_id', 'guild_id', 'channel_type', 'rtc_connection_id', 'game', 'game_name', 'game_id', 'emoji_name', 'emoji_id', 'os', 'browser', 'device_brand', 'device_model', 'isp', 'ip', 'city', 'client_performance_memory', 'client_performance_cpu']; let n = 0;
  const X = F.world({ per: 40, tel: 7, seed: 40 + SEED }), few = F.files(X, { sans: ['activite', 'serveurs', 'pubs'] });
  await each(KEYS.flatMap(k => WILD.map(v => [k, v])), async ([k, v]) => {
    const ex = `${k} = ${JSON.stringify(v).slice(0, 40)}`, [t, a] = await imp(ev(e => JSON.stringify(k in e || !['duration', 'emoji_name', 'game'].includes(k) ? { ...e, [k]: v } : e), X.tel.E, few)); n++;
    worse.push(...clean(a).concat(await sane(t)).map(m => `${ex} : ${m}`)); if (n % 2) return; const b = await t.task('backup', { password: '' }); if (b.error) { worse.push(`${ex} : sauvegarde, ${b.error}`); return; } const u = thread(), r = await u.task('restore', { file: new File([b.res], 'x.miroir'), password: '' }); worse.push(...(r.error ? [`${ex} : sauvegarde refusée au retour, ${r.error}`] : all4(u, t)));
  });
  check(`valeurs absurdes : ${n} archives, ${WILD.length} valeurs dans chacun des ${KEYS.length} champs lus ; base saine, durées bornées, une sauvegarde sur deux relue à l'identique`, worse);
}

/* ================= f. Archives partielles, dans tous les ordres ================= */
if (part('f')) {
  const bad = [], R = rng(SEED + 5), pick = k => Math.floor(R() * k), M = W.M, E0 = W.tel.E, ms = E0.map(e => Date.parse(JSON.parse(e.timestamp))), t0 = ms[0], t1 = ms.at(-1), want = truth(M); let files = 0;
  await each(Array.from({ length: 70 }, (_, i) => i), async i => {
    // Des fenêtres qui se recouvrent d'au moins cinq heures : chaque session et chaque appel tient entier dans l'une d'elles
    const k = 2 + pick(4), cuts = Array.from({ length: k - 1 }, () => t0 + R() * (t1 - t0)).sort((a, b) => a - b), S = [t0 - DAY, ...cuts].map((a, j) => [a - 6 * HOUR, (cuts[j] || t1 + DAY)]), mc = Array.from({ length: k - 1 }, () => pick(M.length)).sort((a, b) => a - b), P = [0, ...mc].map((a, j) => [Math.max(0, a - pick(30)), mc[j] == null ? M.length : mc[j]]);
    const Z = S.map(([a, b], j) => [j, E0.filter((_, q) => ms[q] >= a && ms[q] <= b)]).map(([j, E]) => F.archive(W, { M: M.slice(...P[j]), E, lang: R() < 0.5 ? 'fr' : 'en', csv: R() < 0.5, old: R() < 0.3, root: R() < 0.5 ? 'package' : '', name: `package${j}.zip`, sans: [...['compte', 'pubs'].filter(() => R() < 0.3), ...(E.length ? [] : ['activite'])] })).map(z => [R(), z]).sort((x, y) => x[0] - y[0]).map(x => x[1]); files += k;
    if (R() < 0.4) Z.push(Z[pick(Z.length)]); const t = thread(), ex = `archive ${i}, ${k} morceaux`; while (Z.length) { const [, a] = await imp(Z.splice(0, 1 + pick(2)), t); if (!mod(a) || said(a).length) bad.push(`${ex} : ${said(a)}`); }
    bad.push(...same(see(t, 'dcm'), want).concat(same(see(t, 'dch'), see(REF, 'dch')), await sane(t)).map(m => `${ex} : ${m}`)); const g = t.db.dump('dcg').filter(x => x.on).length; if (g !== F.GUILDS.length) bad.push(`${ex} : ${g} serveurs`);
  });
  check(`archives partielles : 70 comptes en ${files} morceaux qui se recouvrent, dans le désordre, en français et en anglais, en JSON et en CSV mêlés ; toujours tous les messages et toute la télémétrie, une seule fois`, bad);
}

/* ================= g. Fuseaux et changements d'heure ================= */
if (part('g')) {
  const bad = [], was = process.env.TZ, X = F.world({ per: 700, tel: 90, end: utc(2026, 4, 20, 21, 30), seed: 3 }), z = F.archive(X), store = {}; let n = 0;
  for (const tz of ['Europe/Paris', 'UTC', 'America/New_York', 'Asia/Kolkata', 'Australia/Lord_Howe', 'Pacific/Apia', 'America/Sao_Paulo', 'Pacific/Chatham']) {
    process.env.TZ = tz; new Date().getTimezoneOffset(); const [t, a] = await imp(z), g = t.db.dump('kv').find(r => r.k === 'dcagg|dc').v; n++; bad.push(...said(a).concat(await sane(t)).map(m => `${tz} : ${m}`));
    // Recompté par le calendrier du navigateur, à qui l'on donne le fuseau : une autre méthode que celle du moteur
    const f = new Intl.DateTimeFormat('en-CA', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit' }), loc = tm => { const p = Object.fromEntries(f.formatToParts(tm).map(x => [x.type, x.value])); return [`${p.year}-${p.month}-${p.day}`, +p.hour]; }, up = (o, k) => { o[k] = (o[k] || 0) + 1; };
    const H = Array(24).fill(0), D = {}, O = Array(24).fill(0), TD = {}; for (const m of X.M) { const [d, h] = loc(m.tm); H[h]++; up(D, d); } for (const e of X.tel.E) { const tm = Date.parse(JSON.parse(e.timestamp)), [d, h] = loc(Math.floor(tm / HOUR) * HOUR); up(TD, d); if (e.event_type === 'app_opened') O[h]++; }
    if (plain(g.hours) !== plain(H)) bad.push(`${tz} : horloge`); if (plain(g.days) !== plain(D)) bad.push(`${tz} : jours`); if (plain(g.tel.opens) !== plain(O)) bad.push(`${tz} : ouvertures`); if (plain(g.tel.days) !== plain(TD)) bad.push(`${tz} : jours de télémétrie`);
    for (const s of ['dcm', 'dch']) { const x = plain(see(t, s)); if (store[s] && store[s] !== x) bad.push(`${tz} : la base change avec le fuseau (${s})`); store[s] = x; }
  }
  if (was === undefined) delete process.env.TZ; else process.env.TZ = was;
  check(`fuseaux : ${n}, avec leurs changements d'heure et leurs demi-heures ; horloge et calendrier recomptés autrement, la même base partout`, bad);
}

/* ================= h. Sauvegardes piégées ================= */
if (part('h')) {
  const bad = [], small = F.world({ per: 40, tel: 2, seed: 3 }), src = F.archive(small), [ref] = await imp(src), b = await ref.task('backup', { password: '' }), raw = Buffer.from(await b.res.arrayBuffer()), lines = gunzipSync(raw.subarray(raw.indexOf(Buffer.from([0x1f, 0x8b])))).toString('utf8').split('\n').filter(Boolean).map(l => JSON.parse(l)); let n = 0, no = 0;
  const WILD = [null, true, 0, -1, -86400, 1e20, 1.5, 4102444800, 99999999999999, '', 'x', '__proto__', '<img src=x>', 'x'.repeat(30000), {}, { a: 1 }, { a: null }, [], [[1, null]], [{}], '2026-99-99'], few = s => lines.filter(l => l.s === s).slice(0, 12), DC = ['dcacc', 'dcg', 'dcc', 'dch', 'dcm'], base = DC.flatMap(few), cases = [];
  // Chaque champ de chaque magasin, et ceux de ses objets (télémétrie d'une heure, profil publicitaire, volumes)
  const paths = v => Object.keys(v).flatMap(k => [[k], ...(v[k] && typeof v[k] === 'object' && !Array.isArray(v[k]) ? Object.keys(v[k]).slice(0, v.h ? 2 : 30).map(q => [k, q]) : [])]);
  for (const s of DC) for (const p of new Set(few(s).flatMap(l => paths(l.v)).map(x => x.join('¦')))) for (const v of [...WILD, undefined]) cases.push([s, p.split('¦'), v]); 
  const [old] = await imp(F.archive(small, { sans: ['activite', 'pubs'], keep: m => m.c === F.CHANS[0].id })), was = JSON.stringify(old.db.all());
  await each(cases, async ([s, p, v]) => {
    const L = structuredClone(base), k = p.at(-1), box = l => p.slice(0, -1).reduce((x, q) => x && x[q], l.v), x = box(L.find(l => l.s === s && box(l) && typeof box(l) === 'object' && k in box(l))); if (v === undefined) delete x[k]; else x[k] = v; L.push({ s: 'kv', v: { k: 'schema', v: 5 } });
    const t = resume(old), ex = `${s}.${p.join('.')} = ${JSON.stringify(v === undefined ? 'absent' : v).slice(0, 40)}`, r = await t.task('restore', { file: new File([backupFile(L)], 'x.miroir'), password: '' }); n++; runs++;
    if (r.error) { no++; if (RAW.test(r.error)) bad.push(`${ex} : message brut ${r.error}`); if (JSON.stringify(t.db.all()) !== was) bad.push(`${ex} : refusée, mais la base a changé`); return; }
    // Une ligne dont le compte, le salon ou la date a été faussé n'appartient plus à rien : elle reste, elle ne fausse rien
    const S = async () => (await sane(t)).filter(m => !(['a', 'c', 'u', 'g'].includes(p[0]) ? /sans salon|absentes|recomptés|mots|pièces jointes|télémétrie|^date|^heure/ : p[0] === 'tm' ? /^date/ : p[0] === 'h' ? /^heure|télémétrie/ : p[0] === 'p' ? /pièce|pièces jointes/ : p[0] === 'k' ? /genre de salon|^heure/ : /^heure/).test(m)); // une durée faussée est bien écrite telle quelle : c'est l'écran qui doit rester sain
    bad.push(...(await S()).map(m => `${ex} : ${m}`)); if (n % 3) return; const [, a] = await imp(src, t), z = await t.task('backup', { password: '' }); if (z.error || (a.error && !/autre compte/.test(a.error))) bad.push(`${ex}, puis un import : ${a.error || z.error}`); else bad.push(...clean(a).concat(await S()).map(m => `${ex}, puis un import : ${m}`));
  });
  check(`sauvegardes piégées : ${n} champs Discord faussés, ${no} refusées sans toucher à la base ; les autres donnent des statistiques saines et acceptent un nouvel import (un cas sur trois)`, bad);
}

/* ================= i. Télémétrie lourde, mémoire mesurée ================= */
if (part('i')) {
  const bad = [], out = [], dir = mkdtempSync(join(tmpdir(), 'miroir-lourd-')), MO = +process.env.MIROIR_MO || 500, X = F.world({ per: 300, tel: 1 }), mo = x => Math.round(x / 1e6);
  try {
    for (const [k, o] of [['100 Mo', { mo: MO / 5, lang: 'en', csv: true }], ['500 Mo', { mo: MO }]]) {
      const H = await F.heavy(X, o), p = join(dir, 'package.zip'); writeFileSync(p, Buffer.from(await H.file.arrayBuffer()));
      // Cent soixante Mo pour tout JavaScript : garder l'archive, ou seulement une de ses copies, ferait tomber ce processus
      let r; try { r = JSON.parse(execFileSync(process.execPath, ['--max-old-space-size=160', new URL(import.meta.url).pathname, '--lourd', p], { encoding: 'utf8', maxBuffer: 1e8, stdio: ['ignore', 'pipe', 'pipe'] })); } catch (e) { bad.push(`${k} : arrêté net, ${String(e.stderr || e.message).slice(-300)}`); continue; }
      runs++; const m = r.res && r.res.mods[0]; if (r.error || !m || m.errors.length) { bad.push(`${k} : ${r.error || m && m.errors}`); continue; }
      if (m.tel.raw !== H.raw || m.tel.uniq !== H.uniq || r.tel.n !== H.uniq) bad.push(`${k} : ${plain(m.tel)} au lieu de ${H.raw} lignes, ${H.uniq} évènements`);
      const w = q => H.k[q] || 0, got = [r.tel.k.app, r.tel.k.ses, r.tel.k.hb, r.tel.k.re, r.tel.k.ad, r.tel.k.th, r.tel.k.ja], real = [w('app_opened'), w('session_start'), w('running_game_heartbeat'), w('add_reaction'), w('ad_decision_stage_decision'), w('activity_device_thermal_state_changed'), w('android_jank_stats')]; if (String(got) !== String(real)) bad.push(`${k} : ${got} au lieu de ${real}`);
      if (r.rows.dcm !== X.M.length) bad.push(`${k} : ${r.rows.dcm} messages`); if (Math.abs(H.bytes / 1e6 - o.mo) > o.mo * 0.05) bad.push(`${k} : l'archive pèse ${mo(H.bytes)} Mo`); if (r.more > 420e6) bad.push(`${k} : ${mo(r.more)} Mo de mémoire`); if (r.weight > 8e6) bad.push(`${k} : ${mo(r.weight)} Mo écrits en base`);
      out.push(`${mo(H.bytes)} Mo, ${H.raw} lignes, ${H.uniq} évènements : ${mo(r.more)} Mo de mémoire en plus au plus haut, ${Math.round(r.weight / 1000)} Ko en base, ${(r.ms / 1000).toFixed(1)} s`);
    }
  } finally { rmSync(dir, { recursive: true, force: true }); }
  check(`télémétrie lourde, lue en flux avec 160 Mo de mémoire en tout pour JavaScript : ${out.join(' ; ')}`, bad);
}

/* ================= j. ZIP piégés, fichiers démesurés, textes faits pour bloquer ================= */
if (part('j')) {
  const worse = [], L = F.files(W, { sans: ['activite'] }), dir = n => n.split('/')[0], px = p => L.map(([n, v]) => [p + n, v]), jpg = Buffer.from('ceci n\'est pas une image'), want = truth(W.M), other = JSON.stringify({ id: F.snow(utc(2019, 1, 1), 5), username: 'autre' });
  const Z = {
    'chemins qui remontent': [px('../../'), 2], 'chemins absolus': [px('/etc/'), 2], 'bombe : un million de fois la même ligne': [[...L, ['Activité/tns/events-2026-00000-of-00001.json', Buffer.alloc(9e7, '{"event_type":"app_opened","event_id":"x","timestamp":"2025-01-01T00:00:00Z"}\n')]], 2], 'métadonnées de Mac': [[...L, ...L.map(([n]) => ['__MACOSX/._' + n, 'x'])], 1], 'médias aux noms piégés': [[...L, ['__proto__', jpg], ['constructor/x.jpg', jpg], ['Compte/avatar.jpeg', jpg], ['Messages/c1/<img>.jpg', jpg]], 1], 'deux fois chaque fichier': [[...L, ...L], 1], 'deux fois chaque dossier': [[...px('a/'), ...px('b/')], 1], 'sans aucun sommaire': [L.filter(([n]) => !/index\.json$/.test(n)), 1], 'sans fiche de salon': [L.filter(([n]) => !/channel\.json$/.test(n)), 1],
    'JSON et CSV côte à côte': [[...L, ...F.files(W, { csv: true }).filter(([n]) => /messages\.csv$/.test(n))], 1], 'un user.json ailleurs': [[...L, ['Activités/users/user.json', other], ['a/b/c/user.json', other]], 1], 'compte seul': [L.filter(([n]) => dir(n) === 'Compte'), 0], 'sommaires seuls': [L.filter(([n]) => /index\.json$/.test(n)), 0], 'rien que des images': [[['Compte/avatar.png', jpg], ['Messages/c1/a.png', jpg]], 0],
  };
  for (const [k, [f, ok]] of Object.entries(Z)) { const [t, a] = await imp(zip(f)); worse.push(...clean(a).concat(await sane(t), ok === 2 ? (a.res && mod(a)) || !said(a).length || t.db.dump('dcacc').length ? ['acceptée, ou refusée sans le dire'] : [] : ok ? same(see(t, 'dcm'), want) : t.db.dump('dcm').length ? ['des messages venus de nulle part'] : []).map(m => `${k} : ${m}`)); if (/avatar|ceci n'est pas/.test(JSON.stringify(t.db.all()))) worse.push(`${k} : un média a été lu`); }
  { const t = thread(), [, a] = await imp([F.archive(W), F.archive(W, { user: { id: F.snow(utc(2019, 1, 1), 5) }, name: 'autre.zip' })], t); if (!/comptes Discord différents/.test(said(a).join()) || t.db.dump('dcm').length) worse.push('deux comptes ensemble : ' + said(a)); }
  check(`ZIP piégés : ${Object.keys(Z).length + 1} cas ; bombe et chemins qui sortent de l'archive refusés en clair ; sinon, les messages sont lus, une seule fois, le reste laissé de côté, deux comptes jamais mêlés`, worse);

  const bad = [], out = [], C = F.CHANS[0].id, chan = L.filter(([n]) => !/messages\.json$/.test(n)), at = i => utc(2020, 1, 1) + i * 97e3, stamp = tm => new Date(tm).toISOString().slice(0, 19).replace('T', ' '), msg = (i, x) => `{"ID": ${F.snow(at(i), i + 1)}, "Timestamp": "${stamp(at(i))}", "Contents": ${JSON.stringify(x)}, "Attachments": ""}`, many = (n, f) => { const o = []; for (let i = 0; i < n; i++) o.push(f(i)); return o; };
  const one = v => zip([...chan, [`Messages/c${C}/messages.json`, v]]), evs = v => zip([...chan, ['Activité/analytics/events-2026-00000-of-00001.json', v]]), line = (i, more = {}) => JSON.stringify({ event_type: 'app_opened', event_id: 'E' + i, timestamp: F.quoted(at(i)), ...more }), good = many(40, i => line(i)).join('\n') + '\n', nT = t => sum(t.db.dump('dch').map(r => r.n));
  const CASES = {
    'deux cent mille messages': [() => one('[' + many(2e5, i => msg(i, 'message numéro ' + i)).join(', ') + ']'), t => t.db.dump('dcm').length === 2e5], 'le même en CSV': [() => zip([...chan, [`Messages/c${C}/messages.csv`, 'ID,Timestamp,Contents,Attachments\r\n' + many(2e5, i => `${F.snow(at(i), i + 1)},${stamp(at(i))},"message, ""numéro""\n${i}",`).join('\r\n')]]), t => t.db.dump('dcm').length === 2e5],
    'quatre mille salons': [() => zip([L[0], ...many(4000, i => { const c = F.snow(utc(2020, 1, 2) + i * 1000, 9); return [[`Messages/c${c}/channel.json`, { id: c, type: 'GUILD_TEXT', name: 'salon ' + i, guild: { id: F.snow(utc(2020, 1, 1), i % 300), name: 'Serveur ' + (i % 300) } }], [`Messages/c${c}/messages.json`, `[${msg(i, 'x')}]`]]; }).flat()]), t => t.db.dump('dcm').length === 4000 && t.db.dump('dcc').length === 4000],
    'un message de cinq millions de lettres': [() => one(`[${msg(1, 'é'.repeat(5e6))}, ${msg(2, 'après')}]`), t => t.db.dump('dcm').some(r => r.x === 'après') && t.db.dump('dcm').every(r => (r.x || '').length <= 20000)], 'une ligne de télémétrie de trente Mo': [() => evs(good + '{"event_type":"app_opened","x":"' + 'a'.repeat(3e7) + '"}\n' + line(99) + '\n'), t => nT(t) >= 41], 'trente Mo sans un retour à la ligne': [() => evs(good + 'a'.repeat(3e7)), t => nT(t) === 40], 'un million de lignes vides': [() => evs(good + '\n'.repeat(1e6) + line(99)), t => nT(t) === 41], 'dix millions de zéros': [() => evs(good + '\0'.repeat(1e7)), t => nT(t) === 40],
    'la même ligne cinq cent mille fois': [() => evs(Buffer.alloc((line(1).length + 1) * 5e5, line(1) + '\n')), t => nT(t) === 1], 'cent mille genres d\'évènements': [() => evs(many(1e5, i => line(i, { event_type: 'genre_' + i })).join('\n')), t => nT(t) === 1e5 && JSON.stringify(t.db.dump('dcacc')).length < 1e5], 'trente mille jeux': [() => evs(many(3e4, i => line(i, { event_type: 'launch_game', game: 'Jeu ' + i, game_id: String(i) })).join('\n')), t => nT(t) === 3e4],
  };
  for (const [k, [make, ok]] of Object.entries(CASES)) { const z = make(), c0 = chrono(), [t, a] = await imp(z), ms = chrono() - c0; out.push(`${k} ${(ms / 1000).toFixed(1)} s`); if (!mod(a) || !ok(t)) bad.push(`${k} : ${t.db.dump('dcm').length} messages, ${nT(t)} évènements, ${said(a)}`); if (ms > 40000) bad.push(`${k} : ${ms} ms`); bad.push(...clean(a).concat(await sane(t)).map(m => `${k} : ${m}`)); }
  // Motifs qui font exploser une expression régulière mal écrite : chacun doit se lire dans l'instant
  const slow = ['<@'.repeat(5e4), '<@' + '1'.repeat(1e5), '<:' + 'a'.repeat(1e5), '<a:a:'.repeat(2e4), '</' + 'a b '.repeat(3e4), 'https://'.repeat(2e4), 'https://' + 'a@'.repeat(5e4), 'http://a ' + ' '.repeat(1e5) + 'x', '@everyone'.repeat(2e4), ' @here'.repeat(3e4), '"'.repeat(1e5), '"\\'.repeat(5e4), '1'.repeat(1e5), '1234567890123456 '.repeat(1e4), 'Message privé avec ' + ' '.repeat(1e5), 'Salon inconnu' + ', '.repeat(5e4), 'a, '.repeat(5e4), 'a in '.repeat(3e4), 'a dans '.repeat(3e4), '2025-01-01 00:00:00.' + '0'.repeat(1e5), '2025-01-01T00:00:00' + ' '.repeat(1e5) + 'x', 'https://x/' + 'a.'.repeat(5e4), ' https://x/a.png?'.repeat(1e4), 'participant ' + ' '.repeat(1e5) + 'x', '\u0301'.repeat(1e5)];
  for (const s of slow) { const c0 = chrono(); try { Dc.show(s, {}, {}); Dc.countWords(s); Dc.readName(s, 'x'); Dc.readChannel('1', { type: 'DM', name: s }, s); Dc.timeOf(s); Dc.attOf(s); Dc.big(s); Dc.big(`{"a":${s}}`); Dc.readMessage({ ID: s, Timestamp: s, Contents: s, Attachments: s }, Dc.pick); Dc.measure([{ tm: at(1), i: '1', c: '1', x: s, p: '' }]); const Y = Dc.tally(), f = Y.file('tns'); f.push(`{"event_type":"${s.replace(/["\\]/g, '')}","timestamp":"${s}"}\n{"event_type":"app_opened","os":${JSON.stringify(s)}}\n`); f.end(); Y.end(); } catch (e) { bad.push(`texte hostile ${JSON.stringify(s.slice(0, 30))} : ${e.message}`); } const ms = chrono() - c0; if (ms > 1500) bad.push(`${JSON.stringify(s.slice(0, 40))} : ${Math.round(ms)} ms`); }
  check(`fichiers démesurés : ${Object.keys(CASES).length} cas (${out.join(', ')}) ; ${slow.length} textes hostiles lus dans l'instant`, bad);
}

{ const odd = []; for (const k in {}) odd.push(k); check('aucun objet du navigateur modifié en route', odd); }
console.log(`${faults ? faults + ' familles avec défauts, ' : ''}${done} vérifications, ${runs} imports, ${Math.round((Date.now() - T0) / 1000)} s`);
