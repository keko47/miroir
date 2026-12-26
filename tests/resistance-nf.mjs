// Tests de résistance propres à Netflix (5.5.0), sur le vrai fil d'arrière-plan et une base en mémoire. Lancement :
//   node tests/resistance-nf.mjs                 : toutes les parties, l'une après l'autre
//   MIROIR_PARTIES=ab node tests/resistance-nf.mjs : seulement ces parties (à lancer ensemble pour aller plus vite)
//   MIROIR_GRAINE=42 … : d'autres hasards ; MIROIR_CONSTAT=1 : compte les défauts sans s'arrêter
// Le principe : une archive saine donne une base de référence. La même archive, abîmée quelque part, doit donner exactement la même base, moins les
// lignes touchées ; ce qui manque est dit ; et l'archive saine, réimportée ensuite, rend la base de référence, sans fantôme ni doublon.
//  a. Tableaux coupés n'importe où           b. Colonnes, séparateurs et guillemets dans tous les états
//  c. Guillemets, virgules et octets abîmés  d, e. Valeurs absurdes, case par case puis colonne entière (visionnages ; autres tableaux)
//  f. Liste rapide et archives dans tous les ordres   g. Dates de la liste rapide   h. Films ou séries, statistiques recomptées autrement
//  i. Profils : noms, choix, volumes ; chemins dans le ZIP   j. Sauvegardes piégées   k. Fichiers démesurés
import { chrono } from './chrono.mjs';
import assert from 'node:assert/strict';
import { thread, E } from './fil.mjs';
import * as F from './fixtures-nf.mjs';
import { makeZip, readZip } from './zip.mjs';
import { backupFile } from './fixtures-523.mjs';
import { gunzipSync } from 'node:zlib';

const PARTS = process.env.MIROIR_PARTIES || 'abcdefghijk', part = k => PARTS.includes(k), CONSTAT = !!process.env.MIROIR_CONSTAT, SEED = +process.env.MIROIR_GRAINE || 1, T0 = Date.now();
const rng = s => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
let done = 0, runs = 0, faults = 0;
// Une vérification par famille de cas : chaque défaut est montré avec de quoi le rejouer
const check = (name, bad) => { if (!bad.length) { done++; console.log('ok', name); return; } faults++; console.log('DÉFAUT', name, `\n    ${bad.length} cas\n    ` + bad.slice(0, +process.env.MIROIR_VUS || 10).map(x => String(x).slice(0, 420)).join('\n    ')); if (!CONSTAT) process.exit(1); };
const RAW = /Unexpected|position \d|is not (?:a|an|valid|iterable|defined|recognized)\b|Cannot |undefined|\bnull\b|\bNaN\b|\bInvalid|Failed|reading '|terminated|incorrect header|invalid |out of range|exceed|Maximum|Z_|\[object|Error/;
const NF = ['nfw', 'nfs', 'nfr', 'nfl'], KIND = { nfw: 'view', nfs: 'search', nfr: 'rate', nfl: 'list' };
const rowKey = r => r.a + '|' + (r.tm != null ? r.tm + '|' + r.h : r.id);
// L'état de la base Netflix, sans les dates d'import ; names : profils
const state = t => { const d = t.db.all(), o = { names: d.nfacc.map(x => x.u + '=' + x.name).sort() }; for (const s of NF) o[s] = new Map(d[s].map(r => [rowKey(r), JSON.stringify(Object.entries(r).sort(([a], [b]) => (a < b ? -1 : 1)))])); return o; };
const same = (x, y) => { const out = []; if (x.names.join() !== y.names.join()) out.push(`profils ${x.names} au lieu de ${y.names}`); for (const s of NF) { for (const [k, v] of y[s]) if (x[s].get(k) !== v) { out.push(`${s} ${x[s].has(k) ? 'changé' : 'perdu'} : ${v} → ${x[s].get(k)}`); break; } for (const k of x[s].keys()) if (!y[s].has(k)) { out.push(`${s} en trop : ${x[s].get(k)}`); break; } } return out; };
const said = a => (a.error ? [a.error] : [...a.res.errors.map(e => e.err), ...a.res.mods.flatMap(m => m.errors)]);
const mod = a => (a.res && a.res.mods[0]) || null;
// Ce que l'écran d'import peut dire d'une perte : message, date illisible, valeur illisible
const told = a => said(a).length || (mod(a) && (mod(a).undated || mod(a).odd));
// Quatre imports à la fois : le fil simulé passe une bonne part de son temps à attendre sa base
const each = async (L, fn) => { const I = [...L].entries(); await Promise.all([0, 1, 2, 3].map(async () => { for (const [i, x] of I) await fn(x, i); })); };
const HOUR = 3600e3, FUTURE = Date.now() + 2 * 864e5;
// Une base saine : nombres et dates possibles, statistiques calculables et égales à un recomptage naïf des lignes
function sane(t) {
  const d = t.db.all(), bad = [];
  for (const s of ['nfw', 'nfs', 'nfr']) for (const r of d[s]) { if (!(r.tm > 0 && r.tm < FUTURE)) bad.push(`${s} : date ${r.tm}`); for (const k of ['s', 'b', 'v']) if (r[k] != null && !(r[k] >= 0 && r[k] <= 86400)) bad.push(`${s}.${k} = ${r[k]}`); }
  for (const r of d.nfr) if (!['star', 'thumb'].includes(r.k) || !Number.isInteger(r.v) || r.v > (r.k === 'star' ? 5 : 3)) { bad.push(`nfr : note ${r.k} ${r.v}`); break; }
  const names = new Set(d.nfacc.map(x => x.u)); for (const s of NF) for (const r of d[s]) if (!names.has(r.a)) { bad.push(`${s} : ligne sans profil`); break; }
  const G = new Map(d.kv.filter(r => r.k.startsWith('nfagg|')).map(r => [r.k.slice(6), r.v]));
  for (const [u, g] of G) {
    const L = d.nfw.filter(r => (u === '*' ? names.has(r.a) : r.a === u)), M = L.filter(r => !r.k && (r.s == null || r.s >= 60)), sec = M.reduce((n, r) => n + (r.s || 0), 0), Y = Object.values(g.years || {}), at = `statistiques de ${u === '*' ? 'tous' : u} : `;
    if (g.n !== M.length) bad.push(`${at}${g.n} visionnages, ${M.length} recomptés`); if (g.sec !== sec) bad.push(`${at}${g.sec} s, ${sec} recomptées`);
    if (Y.reduce((n, y) => n + y[0], 0) !== M.length || Y.reduce((n, y) => n + y[1], 0) !== sec) bad.push(at + 'la somme des années n\'est pas le total');
    if (g.series.reduce((n, x) => n + x[2], 0) + g.films.reduce((n, x) => n + x[2], 0) !== M.length) bad.push(at + 'séries et films ne font pas le total');
    let S = ''; try { S = JSON.stringify(g, (k, v) => (typeof v === 'number' && !Number.isFinite(v) ? '¤' + v : v === undefined ? '¤undefined' : v)); } catch (e) { bad.push(at + 'démesurées (' + Object.entries(g).map(([k, v]) => k + ' ' + (v && typeof v === 'object' ? Object.keys(v).length : 0)).join(', ') + ')'); }
    if (S.includes('¤')) bad.push(at + S.slice(S.indexOf('¤') - 60, S.indexOf('¤') + 20));
  }
  return bad;
}
const clean = a => (a.error && RAW.test(a.error) ? ['erreur brute : ' + a.error] : said(a).filter(m => RAW.test(m)).map(m => 'message brut : ' + m));

/* ---------- Le foyer de référence : trois profils, quatre mois, les quatre tableaux ---------- */
const W = F.household({ from: F.U(2026, 8, 20), to: F.U(2026, 12, 19, 21), scale: 0.45, seed: 11 });
W.rate = W.rate.filter((_, i) => i % 6 === 0); // notes : un échantillon suffit
const TEXT = Object.fromEntries(Object.keys(F.HEAD).map(k => [k, F.table(k, W[k])]));
const ref = thread(), refA = await ref.import([F.archive(W, { closed: false })]); assert.deepEqual([refA.error, said(refA), sane(ref)], [undefined, [], []]); const REF = state(ref);
const fresh = async (Z, a) => { const t = thread(), r = await t.import(Z, a); runs++; return [t, r]; };
// Lignes d'un tableau → clés dans la base de référence, dans l'ordre du fichier (deux lignes identiques ont la même)
const LINES = {};
for (const [s, k] of Object.entries(KIND)) {
  const by = new Map(), full = ref.db.all()[s], P = Object.fromEntries(ref.db.all().nfacc.map(x => [x.name, x.u]));
  for (const r of full) { const id = r.a + '|' + (s === 'nfl' ? r.t + '|' + r.d : s === 'nfs' ? r.tm + '|' + r.q + '|' + r.k : s === 'nfr' ? r.tm + '|' + r.t : r.tm + '|' + r.t + '|' + (r.d || '')); by.set(id, rowKey(r)); }
  LINES[k] = W[k].map(r => by.get(P[r.p] + '|' + (s === 'nfl' ? r.t + '|' + r.at : s === 'nfs' ? r.tm + '|' + r.q.replace(/\s+/g, ' ').trim() + '|' + (r.k || 'select') : s === 'nfr' ? r.tm + '|' + r.t : r.tm + '|' + r.t + '|' + (r.d || ''))));
  assert.ok(LINES[k].every(Boolean), k + ' : une ligne de référence introuvable');
}
const STORE = Object.fromEntries(Object.entries(KIND).map(([s, k]) => [k, s]));
// Base attendue quand il manque des lignes à un tableau : la référence, moins ces lignes (sauf celles qu'une copie intacte garde)
const minus = (kind, lost) => { const keep = new Set(LINES[kind].filter((_, i) => !lost.has(i))), s = STORE[kind], o = { ...REF, [s]: new Map([...REF[s]].filter(([k]) => keep.has(k))) }; return o; };
const profilesOf = o => new Set(NF.flatMap(s => [...o[s].keys()].map(k => k.split('|')[0])));
// Lignes voisines d'une ligne touchée : même seconde, même sorte. Leur rang peut changer, ou l'une prendre la place de l'autre : elles ne sont pas comparées
const twin = q => q.replace(/\.\d+$/, ''), others = (kind, L) => { const X = new Set([...L].map(l => twin(LINES[kind][l]))), s = STORE[kind]; return new Map([...REF[s]].filter(([q]) => !X.has(twin(q)))); };
const trimNames = o => { const U = profilesOf(o); return { ...o, names: o.names.filter(n => U.has(n.split('=')[0])) }; };

/* ================= a. Tableaux coupés n'importe où ================= */
if (part('a')) {
  const R = rng(SEED), bad = []; let n = 0;
  for (const kind of Object.keys(TEXT)) {
    const B = Buffer.from(TEXT[kind]), size = B.length, head = B.indexOf(10) + 1, ends = [...B.keys()].filter(i => B[i] === 10);
    // Partout au hasard, autour de quelques fins de ligne, et dans chacun des derniers octets
    const at = new Set([0, 1, head - 1, head, head + 1, size - 1, ...Array.from({ length: 110 }, () => Math.floor(R() * size)), ...Array.from({ length: 12 }, () => ends[Math.floor(R() * ends.length)]).flatMap(e => [e, e + 1, e + 2]), ...Array.from({ length: 24 }, (_, i) => size - 2 - i)]);
    await each(at, async (p, i) => {
      const cut = B.subarray(0, p), whole = ends.filter(e => e < p).length - 1, clear = p > 0 && B[p - 1] === 10, complete = B[p] === 10; // lignes entières ; coupé juste après une ligne ; ligne entière, sans son retour
      const [t, a] = await fresh([F.archive(W, { closed: false, raw: { [kind]: cut } })]), S = state(t), gone = k => trimNames(minus(kind, new Set(LINES[kind].keys().filter(i => i >= k)))), ex = `${kind} coupé à ${p} sur ${size} (« …${cut.subarray(-30).toString().replace(/\n/g, '⏎')} »)`; n++;
      const d = same(S, gone(Math.max(0, whole))), ok = !d.length || (complete && !same(S, gone(whole + 1)).length);
      if (!ok) bad.push(`${ex} : ${d[0]}`);
      if (!clear && p < size && !complete && !told(a)) bad.push(`${ex} : coupure passée sous silence`);
      bad.push(...clean(a).concat(sane(t)).map(x => `${ex} : ${x}`));
      if (i % 5 === 0) { await t.import([F.archive(W, { closed: false })]); runs++; const e = same(state(t), REF); if (e.length) bad.push(`${ex}, puis l'archive entière : ${e[0]}`); }
    });
  }
  check(`tableaux coupés : ${n} coupures dans les quatre tableaux ; toutes les lignes entières et elles seules, la coupure est dite, l'archive entière complète sans fantôme`, bad);

  // Liste rapide coupée : le jour de la dernière ligne peut encore se lire, mais faux (« 24/12/20 » pour « 24/12/2026 »)
  const bad2 = [], Q = W.view.filter(r => r.p === 'Camille' && !r.k && !/_hook_/.test(r.t) && r.s >= 60).slice(0, 80).map(r => [r.t.replace(/ \([ÉE]pisode \d+\)$/, ''), Math.floor(r.tm / 864e5) * 864e5 + 432e5]); let m = 0;
  for (const fmt of ['fr', 'us', 'iso']) for (const quoted of [true, false]) {
    let text = F.quick(Q, fmt).buf.toString() + '\n'; if (!quoted) text = text.split('\n').map(l => l.replace(/^"((?:[^",]|"")*)","([^"]*)"$/, (_, a, b) => a.replace(/""/g, '"') + ',' + b)).join('\n');
    const B = Buffer.from(text), ends = [...B.keys()].filter(i => B[i] === 10), want = new Map(Q.map(([t, tm], i) => [i, tm + '|' + t]));
    await each(new Set([...Array.from({ length: 40 }, () => 12 + Math.floor(R() * (B.length - 12))), ...[ends[1], ...Array.from({ length: 6 }, () => ends[1 + Math.floor(R() * (ends.length - 1))])].flatMap(e => [e - 4, e - 3, e - 2, e - 1, e])]), async p => {
      const [t, a] = await fresh([{ name: 'NetflixViewingHistory.csv', buf: B.subarray(0, p) }]), whole = ends.filter(e => e < p).length - 1, got = t.db.all().nfw.map(r => r.tm + '|' + r.t).sort(), ex = `liste ${fmt}${quoted ? '' : ' sans guillemets'} coupée à ${p} (« …${B.subarray(Math.max(0, p - 24), p)} »)`; m++;
      const exp = k => [...new Set([...want.values()].slice(0, k))].sort(); // deux fois le même titre le même jour : une seule ligne
      const eqs = k => got.length === exp(k).length && got.every((x, i) => x === exp(k)[i]);
      if (!eqs(whole) && !(B[p] === 10 && eqs(whole + 1)) && !(quoted && B[p - 1] === 34 && eqs(whole + 1))) bad2.push(`${ex} : ${got.find(x => !exp(whole).includes(x)) || got.length + ' lignes au lieu de ' + exp(whole).length}`);
      if (B[p - 1] !== 10 && B[p] !== 10 && !(quoted && B[p - 1] === 34) && !told(a)) bad2.push(`${ex} : coupure passée sous silence`);
      bad2.push(...clean(a).map(x => ex + ' : ' + x));
    });
  }
  check(`liste rapide coupée : ${m} coupures, dans trois formats de date ; jamais un jour faux pour la dernière ligne, la coupure est dite`, bad2);
}

/* ================= b. Colonnes, séparateurs et guillemets dans tous les états ================= */
if (part('b')) {
  const R = rng(SEED + 1), bad = [], mix = L => { const a = L.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }, pick = L => L[Math.floor(R() * L.length)]; let n = 0;
  const parse = t => { const L = []; E.parseCSV(t).forEach(r => L.push(r)); return L; }, RAWS = Object.fromEntries(Object.entries(TEXT).map(([k, t]) => [k, parse(t)]));
  await each(Array.from({ length: 260 }), async (_, i) => {
    const raw = {}, how = [];
    for (const kind of Object.keys(TEXT)) {
      const rows = RAWS[kind], extra = Math.floor(R() * 4), order = mix([...rows[0].keys(), ...Array.from({ length: extra }, (_, k) => -1 - k)]), sep = pick([',', ',', ',', ';', '\t']), eol = pick(['\n', '\n', '\r\n']), all = R() < 0.4, bom = R() < 0.3, wide = R() < 0.2, last = R() < 0.8, blank = R() < 0.2, shout = R() < 0.3;
      const cell = v => (all || new RegExp(`["${sep}\\r\\n]`).test(v) ? '"' + v.replace(/"/g, '""') + '"' : v), hd = h => (shout ? pick([h.toUpperCase(), h.toLowerCase(), ' ' + h + ' ', h.replace(/ /g, '_')]) : h);
      const lines = rows.map((r, y) => order.map(c => (c >= 0 ? (y ? r[c] : hd(r[c])) : y ? pick(['', 'x, y', 'il a dit ""non""', '12:00:00', 'é\nè']) : pick(['Colonne', 'Reserved', '', 'Notes']) + -c)).map(cell).join(sep));
      raw[kind] = (bom ? '\ufeff' : '') + (blank ? eol : '') + lines.join(eol + (blank ? eol : '')) + (last ? eol : ''); if (wide) raw[kind] = raw[kind] + eol + eol; how.push(`${kind} ${sep === '\t' ? 'tab' : sep}${eol === '\r\n' ? ' CRLF' : ''}${all ? ' tout entre guillemets' : ''}${bom ? ' BOM' : ''}${last || wide ? '' : ' sans retour final'}${blank ? ' lignes vides' : ''} +${extra}`);
    }
    // Le dernier retour à la ligne manque partout ou nulle part : c'est une façon d'écrire, pas une coupure
    if (!Object.values(raw).every(t => /\n$/.test(t))) for (const k of Object.keys(raw)) raw[k] = raw[k].replace(/[\r\n]+$/, '');
    const [t, a] = await fresh([F.archive(W, { closed: false, raw })]), d = same(state(t), REF), ex = `#${i} ${how.join(' · ')}`; n++;
    if (d.length) bad.push(`${ex} : ${d[0]}`); if (told(a)) bad.push(`${ex} : ${said(a)[0] || 'valeurs dites illisibles'}`);
  });
  check(`colonnes : ${n} archives aux colonnes mélangées, avec des colonnes inconnues, d'autres séparateurs, guillemets, fins de ligne et lignes vides ; toujours la même base, sans rien signaler`, bad);

  // Un tableau qui ne dit plus à qui sont ses lignes est laissé de côté : ni profil inventé, ni liste vidée
  const badP = [];
  for (const kind of Object.keys(TEXT)) {
    const rows = RAWS[kind], x = rows[0].indexOf('Profile Name'), Z = F.archive(W, { closed: false, raw: { [kind]: F.csv(rows[0].filter((_, i) => i !== x), rows.slice(1).map(r => r.filter((_, i) => i !== x))) } });
    const [t, a] = await fresh([Z]), d = same(state(t), trimNames({ ...REF, [STORE[kind]]: new Map() })); if (d.length) badP.push(`${kind} : ${d[0]}`); if (!said(a).some(m => /laissé de côté, aucun nom de profil/.test(m))) badP.push(kind + ' : passé sous silence');
    const h = thread(); await h.import([F.archive(W, { closed: false })]); await h.import([Z]); runs += 2; const e = same(state(h), REF); if (e.length) badP.push(`${kind}, après l'archive saine : ${e[0]}`);
  }
  check('colonne des profils absente : ce tableau est laissé de côté et c\'est dit, le reste est intact', badP);
}

/* ================= c. Guillemets, virgules et octets abîmés ================= */
if (part('c')) {
  const R = rng(SEED + 2), bad = [], kinds = { 'guillemet en trop': (b, p) => Buffer.concat([b.subarray(0, p), Buffer.from('"'), b.subarray(p)]), 'virgule en trop': (b, p) => Buffer.concat([b.subarray(0, p), Buffer.from(','), b.subarray(p)]), 'retour à la ligne en trop': (b, p) => Buffer.concat([b.subarray(0, p), Buffer.from('\n'), b.subarray(p)]),
    'octet perdu': (b, p) => Buffer.concat([b.subarray(0, p), b.subarray(p + 1)]), 'octet faux': (b, p) => { const c = Buffer.from(b); c[p] = Math.floor(R() * 256); return c; }, 'zéros': (b, p) => { const c = Buffer.from(b); c.fill(0, p, Math.min(c.length, p + 1 + Math.floor(R() * 40))); return c; }, 'trou': (b, p) => Buffer.concat([b.subarray(0, p), b.subarray(p + 2 + Math.floor(R() * 300))]) };
  let n = 0;
  const cases = Object.keys(TEXT).flatMap(kind => Object.keys(kinds).flatMap(k => Array.from({ length: kind === 'view' ? 34 : 14 }, () => [kind, k])));
  await each(cases, async ([kind, k], i) => {
    const B0 = Buffer.from(TEXT[kind]), head = B0.indexOf(10) + 1, starts = [...B0.keys()].filter(i => B0[i] === 10).map(i => i + 1); let B = B0; const hit = new Set(), at = [];
    // Un à quatre endroits abîmés, de la fin vers le début ; hit : lignes touchées (la voisine aussi, si le retour à la ligne disparaît)
    for (const p of Array.from({ length: k === 'trou' ? 1 : 1 + Math.floor(R() * 4) }, () => head + Math.floor(R() * (B0.length - head))).sort((x, y) => y - x)) {
      const before = B.length, C = kinds[k](B, p), len = Math.max(1, before - C.length, k === 'zéros' ? 41 : 1); B = C; at.push(p);
      const lineOf = q => { let lo = 0, hi = starts.length - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (starts[m] <= q) lo = m; else hi = m - 1; } return lo; };
      for (let l = lineOf(p); l <= lineOf(Math.min(p + len, B0.length - 1)) + (B0[p] === 10 ? 1 : 0); l++) if (l < W[kind].length) hit.add(l);
      if (p === starts[lineOf(p)]) hit.add(Math.max(0, lineOf(p) - 1));
    }
    const [t, a] = await fresh([F.archive(W, { closed: false, raw: { [kind]: B } })]), S = state(t), ex = `${kind}, ${k} à ${at.join(', ')}`; n++;
    // Les lignes intactes sont là, à l'identique ; ce qui est en trop vient d'une ligne touchée
    const need = others(kind, hit), got = S[STORE[kind]], miss = [...need].find(([q, v]) => got.get(q) !== v), touched = new Set([...hit].map(l => LINES[kind][l])), odd = [...got.keys()].filter(q => !REF[STORE[kind]].has(q));
    if (miss) bad.push(`${ex} : ligne intacte ${got.has(miss[0]) ? 'changée' : 'perdue'} : ${miss[1]}`);
    if (odd.length > hit.size) bad.push(`${ex} : ${odd.length} lignes inventées pour ${hit.size} touchées : ${got.get(odd[0])}`);
    for (const s of NF) if (s !== STORE[kind]) { const e = same({ ...S, names: [] }, { ...REF, [STORE[kind]]: got, names: [] }); if (e.length) bad.push(`${ex} : ${e[0]}`); break; }
    const lost = [...touched].filter(q => !got.has(q)).length; if (lost > odd.length && k !== 'trou' && !told(a)) bad.push(`${ex} : ${lost} ligne(s) perdue(s) sans le dire`);
    bad.push(...clean(a).concat(sane(t)).map(x => `${ex} : ${x}`));
    if (i % 6 === 0) { const T = await t.task('backup', { password: '' }); if (T.error) bad.push(`${ex} : sauvegarde impossible, ${T.error}`); }
  });
  check(`tableaux abîmés : ${n} fichiers avec des guillemets, virgules, retours à la ligne ou octets en trop, faux ou perdus ; chaque dégât ne coûte que sa ligne, et une ligne perdue est dite`, bad); // un trou qui recolle deux bouts en une ligne valable ne se voit pas : dans un vrai ZIP, c'est la somme de contrôle qui le refuse
}

/* ================= d, e. Valeurs absurdes ================= */
const WILD = ['', ' ', '0', '-1', 'null', 'NaN', 'undefined', '99:99:99', '24:00:00', '24:00:01', '00:00:59', '00:01:00', '-00:42:10', '1:2:3', '999:00:00', '00:42', '1 day, 02:00:00', '00:42:10.500', '2150-01-01 10:00:00', '2027-01-01 00:00:00', '1969-12-31 23:59:59', '0000-00-00 00:00:00', '2026-02-30 10:00:00', '2026-13-01 10:00:00', '2026-06-01 25:61:61', '2026-06-01', '2026-06-01T10:00:00Z', '2026-06-01 10:00:00+02:00', '01/06/2026 10:00', '1780300000', '1e9', '4', '5', '6', '9', '2.0', '3.7', '٣', '⭐⭐⭐', 'Not latest view', 'HOOK', 'hook', '_hook_', 'Autoplayed: user action: None; ', '__proto__', 'constructor', 'toString', '<img src=x onerror=alert(1)>', 'a|b|c', '=SOMME(A1:A9)', '\u202e\u0000\u0007', 'a\ud83d', '👨‍👩‍👧‍👦'.repeat(80), 'Aé🙂 '.repeat(3000), ': : : : ', ':', '(Épisode 99999)', 'Saison 0 : Épisode 0', ' '.repeat(5000), 'x\ny', 'FR', 'zz (Nulle part)'];
const UNREAD = { view: [], search: ['Country Iso Code', 'Device', 'Is Kids', 'Section'], rate: ['Device Model', 'Region View Date'], list: ['Country'] }; // colonnes que Miroir ne lit pas : abîmées toutes à la fois
for (const [letter, tables] of [['d', ['view']], ['e', ['search', 'rate', 'list']]]) if (part(letter)) {
  const R = rng(SEED + 3), bad = [], cases = []; let n = 0;
  for (const kind of tables) for (const c of F.HEAD[kind].map((h, i) => (UNREAD[kind].includes(h) ? null : [i])).filter(Boolean).concat(UNREAD[kind].length ? [UNREAD[kind].map(h => F.HEAD[kind].indexOf(h))] : [])) for (const v of WILD) cases.push([kind, c, v, cases.length % 7 === 0]); // une case, ou de temps en temps toute la colonne
  await each(cases, async ([kind, c, v, whole], i) => {
    const rows = E.parseCSV(TEXT[kind]), l = 1 + Math.floor(R() * (rows.length - 1)), col = c.map(x => rows[0][x]).join(', '); for (let y = 1; y < rows.length; y++) if (whole || y === l) for (const x of c) rows[y][x] = v;
    const Z = F.archive(W, { closed: false, raw: { [kind]: F.csv(rows[0], rows.slice(1)) } }), [t, a] = await fresh([Z]), S = state(t), ex = `${kind}.${col} = « ${v.slice(0, 40)} »${whole ? ' partout' : ''}`; n++;
    if (!whole) {
      const need = others(kind, [l - 1]), got = S[STORE[kind]], miss = [...need].find(([q, x]) => got.get(q) !== x); if (miss) bad.push(`${ex} : autre ligne ${got.has(miss[0]) ? 'changée' : 'perdue'} : ${miss[1]} → ${got.get(miss[0])}`);
      if (got.size < REF[STORE[kind]].size && !got.has(LINES[kind][l - 1]) && !told(a) && [...got.keys()].every(q => REF[STORE[kind]].has(q))) bad.push(`${ex} : ligne perdue sans le dire`);
    } else if (!a.error && !S[STORE[kind]].size && !told(a)) bad.push(`${ex} : tableau perdu sans le dire`);
    bad.push(...clean(a).concat(a.error && !whole ? ['tout s\'arrête : ' + a.error] : [], sane(t)).map(x => `${ex} : ${x}`));
    // La même archive abîmée, importée après la saine : elle n'efface, ne vide ni ne raccourcit rien de ce qui était déjà là. Seule exception,
    // la colonne des profils remplacée d'un bout à l'autre : reconnus à leurs heures, ils ont changé de nom, et leur liste avec
    if (i % 4 === 1 && !(whole && col === 'Profile Name')) {
      const h = thread(); await h.import([F.archive(W, { closed: false })]); await h.import([Z]); runs += 2; const H = state(h), st = STORE[kind], field = x => Object.fromEntries(JSON.parse(x)); let worst = '';
      for (const s of NF) for (const [q, x] of REF[s]) { const y = H[s].get(q); if (s !== st) { if (y !== x) worst = worst || `${s} ${x} → ${y}`; } else if (!y) { if (s !== 'nfl') worst = worst || 'perdu ' + x; } else { const X = field(x), Y = field(y); if ((X.s || 0) > (Y.s || 0) || (X.t && (!Y.t || (Y.t === 'Sans titre' && X.t !== Y.t)))) worst = worst || `${x} → ${y}`; } }
      if (kind === 'list') { const gone = [...REF.nfl.keys()].filter(q => !H.nfl.has(q)).length; if (gone > (whole ? 0 : 1) && !(whole && H.nfl.size >= REF.nfl.size - 5)) worst = worst || `Ma liste amputée de ${gone} titres`; }
      if (worst) bad.push(`${ex}, après l'archive saine : ${worst}`);
    }
    if (i % 9 === 0) { const T = await t.task('backup', { password: '' }), u = thread(), r = T.error ? T : await u.task('restore', { file: new File([T.res], 'x.miroir'), password: '' }); if (r.error) bad.push(`${ex} : sauvegarde ${r.error}`); else { const e = same(state(u), S); if (e.length) bad.push(`${ex}, après restauration : ${e[0]}`); } }
  });
  check(`valeurs absurdes, ${letter === 'd' ? 'visionnages' : 'recherches, notes et Ma liste'} : ${n} imports, ${WILD.length} valeurs dans chaque colonne ; le reste intact, statistiques recomptées à l'identique, sauvegardes relues`, bad);
}

/* ================= f. Liste rapide et archives, dans tous les ordres =================
 * Un profil, suivi de date en date par des fichiers de toutes sortes : archives entières, archives sans leur tableau de visionnages, listes rapides
 * (trois formats, titres dans l'autre langue ou non), fichiers déjà importés, plusieurs à la fois. À la fin, la base doit être celle qu'on aurait
 * eue en important directement les deux fichiers les plus complets : l'archive la plus récente, puis la liste la plus récente. */
if (part('f')) {
  const R = rng(SEED + 4), bad = [], pick = L => L[Math.floor(R() * L.length)]; let n = 0, imports = 0;
  const LONG = F.household({ from: F.U(2026, 1, 3), to: F.U(2026, 12, 19, 21), scale: 0.5, seed: 21 }), DATES = [F.U(2026, 4, 2, 3), F.U(2026, 6, 15, 3), F.U(2026, 9, 1, 3), F.U(2026, 11, 20, 3), F.U(2026, 12, 19, 22)];
  const ONE = Object.fromEntries(['Camille', 'Sacha'].map(p => [p, F.onlyProfile(LONG, p)])), EN = t => t.replace(/ : Saison (\d+) : /, ': Season $1: ').replace(/ : Partie (\d+) : /, ': Part $1: ');
  const make = (p, x) => (x.zip ? F.archive(F.until(ONE[p], DATES[x.d]), { closed: false, name: `netflix-${p}-${x.d}.zip` }) : (() => { const z = F.quickOf(F.until(ONE[p], DATES[x.d]), p, x.fmt, `NetflixViewingHistory-${p}-${x.d}.csv`); return x.en ? { name: z.name, buf: Buffer.from(z.buf.toString().split('\n').map(EN).join('\n')) } : z; })());
  // Un titre et un jour, sans l'heure ni la langue : c'est tout ce que les deux sortes de fichiers ont en commun
  await each(Array.from({ length: 260 }), async (_, i) => {
    const p = i % 2 ? 'Camille' : 'Sacha', steps = Array.from({ length: 2 + Math.floor(R() * 4) }, () => (R() < 0.5 ? { zip: 1, d: Math.floor(R() * 5) } : { d: Math.floor(R() * 5), fmt: pick(['fr', 'us', 'iso']), en: R() < 0.25 })), t = thread(), log = [];
    for (let k = 0; k < steps.length;) { const Z = steps.slice(k, (k += R() < 0.2 ? 2 : 1)), a = await t.import(Z.map(x => make(p, x))); runs++; imports++; log.push(Z.map(x => (x.zip ? 'ZIP' : 'liste ' + x.fmt + (x.en ? ' en anglais' : '')) + ' ' + x.d).join(' + ')); bad.push(...clean(a).concat(a.error ? ['tout s\'arrête : ' + a.error] : [], sane(t)).map(x => `#${i} ${p}, ${log.join(' puis ')} : ${x}`)); }
    n++;
    const zips = steps.filter(x => x.zip).map(x => x.d), lists = steps.filter(x => !x.zip).map(x => x.d), z = zips.length ? Math.max(...zips) : -1, q = lists.length ? Math.max(...lists) : -1, d = t.db.all(), ex = `#${i} ${p}, ${log.join(' puis ')}`;
    if (d.nfacc.length !== 1) { bad.push(`${ex} : ${d.nfacc.length} profils (${d.nfacc.map(x => x.name || 'liste rapide').join(', ')})`); return; }
    const full = d.nfw.filter(r => !r.q), rest = d.nfw.filter(r => r.q), wantFull = z < 0 ? 0 : new Set(F.until(ONE[p], DATES[z]).view.map(r => r.tm + '|' + (r.d || '') + '|' + (r.k || (/_hook_/.test(r.t) ? 'HOOK' : '')))).size;
    if (full.length !== wantFull) bad.push(`${ex} : ${full.length} lignes précises au lieu de ${wantFull}`);
    // Lignes de liste attendues : une par titre et par jour, seulement après la dernière archive (au jour près)
    const day = tm => new Date(tm).toLocaleDateString('en-CA', { timeZone: 'Europe/Paris' }), last = z < 0 ? '' : day(Math.max(...F.until(ONE[p], DATES[z]).view.map(r => r.tm)));
    const want = q <= z ? new Set() : new Set(F.until(ONE[p], DATES[q]).view.filter(r => !r.k && !/_hook_/.test(r.t) && r.s >= 60 && day(r.tm) >= last && (z < 0 || r.tm > DATES[z] - 864e5)).map(r => day(r.tm) + '|' + r.t.replace(/ \([ÉE]pisode \d+\)$/, '').replace(/[^\p{L}\p{N}]+/gu, ' ').toLowerCase())), got = new Set(rest.map(r => new Date(r.tm).toISOString().slice(0, 10) + '|' + r.t.replace(/[^\p{L}\p{N}]+/gu, ' ').toLowerCase()));
    const known = new Set(z < 0 ? [] : F.until(ONE[p], DATES[z]).view.map(r => day(r.tm) + '|' + r.t.replace(/ \([ÉE]pisode \d+\)$/, '').replace(/[^\p{L}\p{N}]+/gu, ' ').toLowerCase())), miss = [...want].filter(x => !got.has(x) && !known.has(x)), over = [...got].filter(x => !want.has(x));
    if (steps.some(x => x.en)) { if (Math.abs(got.size - [...want].filter(x => !known.has(x)).length) > 1) bad.push(`${ex} : ${got.size} lignes de liste au lieu de ${want.size}`); return; }
    if (miss.length) bad.push(`${ex} : ${miss.length} titres de la liste manquent : ${miss[0]}`); if (over.length) bad.push(`${ex} : ${over.length} titres comptés deux fois : ${over[0]}`);
  });
  check(`liste rapide et archives : ${n} suites de ${imports} imports, dans tous les ordres et trois formats de date ; un seul profil, aucun doublon, rien de perdu`, bad);
}

/* ================= g. Dates de la liste rapide ================= */
const Nf = E.MODULES.netflix.api;
if (part('g')) {
  const R = rng(SEED + 5), bad = [], pick = L => L[Math.floor(R() * L.length)], p2 = x => String(x).padStart(2, '0'); let n = 0, sure = 0, long = 0, clear = 0;
  for (let i = 0; i < 20000; i++) {
    const N = 1 + Math.floor(R() ** 2 * 90), md = R() < 0.5, short = R() < 0.4, padded = R() < 0.6, sep = pick(['/', '/', '.', '-']), order = R(), gap = pick([1, 1, 3, 12]); let t = F.U(2026, 12, 18) - Math.floor(R() * 2500) * 864e5; const T = [];
    for (let k = 0; k < N; k++) { T.push(t); t -= Math.floor(R() * R() * gap * 3) * 864e5; }
    if (order < 0.15) T.reverse(); else if (order < 0.3) T.sort(() => R() - 0.5); // rangée du plus récent au plus ancien ; parfois l'inverse, ou triée autrement par un tableur
    const f = x => (padded ? p2(x) : String(x)), text = T.map(x => { const D = new Date(x), d = f(D.getUTCDate()), m = f(D.getUTCMonth() + 1), y = short ? p2(D.getUTCFullYear() % 100) : D.getUTCFullYear(); return (md ? [m, d, y] : [d, m, y]).join(sep); });
    const Q = Nf.quickDates(text.map((x, k) => ({ t: pick(['Roma', 'Lupin : Partie 1 : Chapitre 1', 'Dark: Season 1: Secrets']) + k, w: Nf.triple(x) })), pick(['fr-FR', 'en-US', 'en-GB', ''])), right = Q.rows.length === N && Q.rows.every((r, k) => Math.floor(r.tm / 864e5) === Math.floor(T[k] / 864e5)); n++;
    if (Q.sure) sure++; if (N >= 25) { long++; if (Q.sure && right) clear++; }
    if (Q.sure && !right) bad.push(`#${i} ${N} dates ${md ? 'mois/jour' : 'jour/mois'}${order < 0.3 && order >= 0.15 ? ' en désordre' : ''}, lues dans l'autre ordre sans le dire : ${text.slice(0, 6).join(' ')}`);
  }
  if (clear < long * 0.9) bad.push(`listes de 25 dates ou plus : ${clear} sur ${long} lues sans hésiter`);
  check(`dates de la liste rapide : ${n} listes de 1 à 90 dates, jour ou mois d'abord ; jamais lues dans le mauvais ordre sans le signaler (${clear} listes longues sur ${long} lues sans hésiter)`, bad);
}

/* ================= h. Films ou séries, statistiques recomptées autrement ================= */
if (part('h')) {
  const R = rng(SEED + 6), bad = [], pick = L => L[Math.floor(R() * L.length)], mix = L => { const a = L.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }; let n = 0;
  const big = F.household({ from: F.U(2017, 1, 3), to: F.U(2026, 12, 19, 21), scale: 0.6, seed: 31 }), titles = [...new Set(big.view.filter(r => !r.k && r.s >= 60 && !/_hook_/.test(r.t)).map(r => r.t))], show = c => c.key + '|' + c.id;
  // Le classement ne dépend ni de l'ordre des titres, ni de ce que d'autres ont regardé quand un titre porte son numéro d'épisode
  const C0 = Nf.classifyTitles(titles), P0 = JSON.stringify([...C0].map(([t, c]) => [t, c.s, c.key, c.id]).sort());
  for (let i = 0; i < 25; i++) { const c = Nf.classifyTitles(mix(titles)); n++; if (JSON.stringify([...c].map(([t, x]) => [t, x.s, x.key, x.id]).sort()) !== P0) { const [t, x] = [...c].find(([t, x]) => JSON.stringify([x.s, x.key, x.id]) !== JSON.stringify([C0.get(t).s, C0.get(t).key, C0.get(t).id])); bad.push(`ordre des titres : « ${t} » devient ${JSON.stringify([x.s, x.name])}`); } }
  for (let i = 0; i < 160; i++) {
    const k = 1 + Math.floor(R() * 60), L = mix(titles).slice(0, k), c = Nf.classifyTitles(L); n++;
    // « American Horror Story : Coven : … » : sans étiquette, et seule saison du tirage, son nom reste collé à celui de la série ; rien ne permet de trancher
    for (const t of L) if (/\([ÉE]pisode \d+\)$/.test(t) && (!c.get(t).s || (c.get(t).key !== C0.get(t).key && !(/Murder House|Asylum|Coven/.test(t) && c.get(t).key.startsWith(C0.get(t).key))))) { bad.push(`parmi ${k} titres : « ${t} » n'est plus rangé sous ${C0.get(t).name} mais ${c.get(t).s ? c.get(t).name : 'en film'}`); break; }
  }
  // Titres fabriqués : noms et étiquettes collés n'importe comment, dans les deux langues, avec des espaces de toutes sortes
  const bits = ['Saison', 'Season', 'Partie', 'Part', 'Épisode', 'Episode', 'Chapitre', 'Chapter', 'Volume', 'Collection', 'Mini-série', 'Limited Series', 'Livre', 'Book', '1', '2', '10', 'IV', 'XII', '999999999999', 'Le retour', 'Mission', 'Impossible', 'Star Wars', '', ' ', 'Partie 1', '(Épisode 3)', '(Episode 0)', '2e partie', 'Dernière saison', '日本', '👻', '__proto__', '\u00a0', "L'été"], gl = [' : ', ': ', ':', ' :', '\u00a0: ', ' ', ' - ', ' (', ') '];
  for (let i = 0; i < 900; i++) {
    const L = [...new Set(Array.from({ length: 40 }, () => { let t = ''; for (let k = 1 + Math.floor(R() * 7); k > 0; k--) t += pick(bits) + pick(gl); return t.trim(); }))].filter(Boolean), at = chrono(); let c; n++;
    try { c = Nf.classifyTitles(L); } catch (e) { bad.push(`titres fabriqués #${i} : ${e.message}`); continue; }
    if (chrono() - at > 400) bad.push(`titres fabriqués #${i} : ${Math.round(chrono() - at)} ms pour 40 titres`);
    const no = L.find(t => !c.get(t) || (c.get(t).s && (!c.get(t).name || !c.get(t).id))); if (no) bad.push(`titres fabriqués #${i} : « ${no} » ${JSON.stringify(c.get(no))}`);
    const again = Nf.classifyTitles(mix(L)), diff = L.find(t => again.get(t).s !== c.get(t).s || again.get(t).key !== c.get(t).key); if (diff) bad.push(`titres fabriqués #${i} : « ${diff} » dépend de l'ordre des titres`);
  }
  check(`films ou séries : ${n} tirages ; le classement ne dépend pas de l'ordre des titres, un numéro d'épisode fait toujours une série, aucun titre fabriqué ne bloque`, bad);

  // Statistiques : des lignes au hasard, recomptées par une autre voie, sous sept fuseaux horaires (heure d'été comprise)
  const wrong = [], zone = process.env.TZ, D2 = 864e5; let m = 0;
  for (const tz of ['Europe/Paris', 'America/New_York', 'Asia/Kolkata', 'Pacific/Kiritimati', 'Pacific/Pago_Pago', 'America/St_Johns', 'Australia/Lord_Howe']) {
    process.env.TZ = tz; new Date().getTimezoneOffset();
    const fmt = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23', weekday: 'short' }), loc = tm => { const o = Object.fromEntries(fmt.formatToParts(tm).map(x => [x.type, x.value])); return { dk: `${o.year}-${o.month}-${o.day}`, h: +o.hour, w: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].indexOf(o.weekday) }; };
    for (let i = 0; i < 60; i++) {
      // Autour des changements d'heure, des nuits et du jour de l'an ; durées, appareils et profils qui se chevauchent
      const base = pick([F.U(2026, 3, 28), F.U(2026, 10, 24), F.U(2026, 3, 7), F.U(2026, 10, 31), F.U(2025, 12, 30), F.U(2024, 2, 28), F.U(2026, 4, 4)]), rows = []; let t = base + Math.floor(R() * 40) * HOUR;
      for (let k = 0; k < 120; k++) { const s = pick([5, 59, 60, 61, 299, 300, 1200, 2500, 3400, 7000, 86400, null]), sh = pick(['Ozark', 'Dark', 'Lupin']); rows.push({ a: pick(['p1', 'p1', 'p1', 'p2']), tm: t, h: 'x' + k, t: R() < 0.8 ? `${sh} : Saison 1 : T${1 + Math.floor(R() * 9)} (Épisode ${1 + Math.floor(R() * 9)})` : pick(['Roma', 'Okja']), ...(s == null ? {} : { s, b: Math.min(s, 3400) }), ...(R() < 0.1 ? { k: pick(['TRAILER', 'HOOK']) } : {}), ...(R() < 0.05 ? { q: 1 } : {}), d: 'TV', c: 'FR' }); if (rows[k].q) { delete rows[k].s; delete rows[k].b; rows[k].tm = Math.floor(rows[k].tm / D2) * D2 + D2 / 2; } t += Math.floor(R() * pick([0, 600e3, 4000e3, 9 * HOUR])) + (R() < 0.6 ? (rows[k].s || 0) * 1000 : 0); }
      const g = Nf.buildAgg(mix(rows)), M = rows.filter(r => !r.k && (r.s == null || r.s >= 60)), of = r => (r.q ? { dk: new Date(r.tm).toISOString().slice(0, 10), h: -1, w: 0 } : loc(r.tm)), is = (what, x, y) => { if (JSON.stringify(x) !== JSON.stringify(y)) wrong.push(`${tz} #${i}, ${what} : ${JSON.stringify(x).slice(0, 120)} au lieu de ${JSON.stringify(y).slice(0, 120)}`); }; m++;
      const days = {}, heat = new Array(168).fill(0), nights = {}; for (const r of M) { const w = of(r); (days[w.dk] = days[w.dk] || [0, 0])[0]++; days[w.dk][1] += r.s || 0; if (w.h >= 0) heat[w.w * 24 + w.h]++; if (w.h >= 22 || (w.h >= 0 && w.h < 6)) { const nk = w.h >= 22 ? w.dk : new Date(Date.parse(w.dk + 'T12:00:00Z') - D2).toISOString().slice(0, 10); nights[nk] = (nights[nk] || 0) + (r.s || 0); } }
      is('jours', Object.entries(g.days).map(([k, v]) => [k, v[0], v[1]]).sort(), Object.entries(days).map(([k, v]) => [k, ...v]).sort()); is('horloge', g.heat, heat); is('nuit la plus longue', g.night ? g.night.sec : 0, Math.max(0, ...Object.values(nights)));
      is('mois', Object.values(g.months).reduce((x, v) => x + v[1], 0), g.sec); is('moins d\'une minute', g.short[0], rows.filter(r => !r.k && r.s != null && r.s < 60).length); is('sans durée', g.noDur + g.quick, M.filter(r => r.s == null).length);
      // Marathons : un épisode rejoint le groupe si moins d'une heure le sépare de la fin d'un épisode déjà dans le groupe
      const runs = []; for (const a of ['p1', 'p2']) for (const sh of ['Ozark', 'Dark', 'Lupin']) { const L = M.filter(r => r.a === a && !r.q && r.s != null && r.t.startsWith(sh + ' ')), id = r => r.t.match(/Épisode (\d+)/)[1], far = {}; for (const r of M) if (r.t.startsWith(sh + ' ') && r.b > (far[id(r)] || 0)) far[id(r)] = r.b; const G = L.map(r => [r]); for (let ch = true; ch;) { ch = false; for (let x = 0; x < G.length && !ch; x++) for (let y = 0; y < G.length && !ch; y++) if (x !== y && G[y].some(q => G[x].some(r => q.tm >= r.tm && q.tm - (r.tm + r.s * 1000) <= HOUR))) { G[x] = G[x].concat(G.splice(y, 1)[0]); ch = true; } }
        for (const g1 of G) { const by = {}; for (const r of g1) by[id(r)] = (by[id(r)] || 0) + r.s; const ok = Object.entries(by).filter(([k, s]) => s >= Math.min(300, far[k] ? far[k] / 2 : 300)).length; if (ok > 2) runs.push([ok, g1.reduce((z, r) => z + r.s, 0), Math.min(...g1.map(r => r.tm))]); } }
      is('marathons', g.run.top.map(x => [x[2], x[3], x[4]]).sort(), runs.sort()); // plus de 60 marathons : jamais dans ces tirages
    }
  }
  if (zone === undefined) delete process.env.TZ; else process.env.TZ = zone;
  check(`statistiques : ${m} tirages sous sept fuseaux horaires ; jours, horloge, nuits, marathons, lancements et durées recomptés par une autre voie`, wrong);
}

/* ================= i. Profils et chemins ================= */
if (part('i')) {
  const R = rng(SEED + 7), bad = [], pick = L => L[Math.floor(R() * L.length)], NAMES = ['', 'Camille', 'camille', ' CAMILLE  ', 'Ca  mille', 'Élodie', 'E\u0301lodie\u0301', 'Tous', '*', 'null', '__proto__', 'constructor', 'a|b', '👨‍👩‍👧', 'x'.repeat(99), '<b>x</b>', '"Zoé"', 'Léa, la vraie', 'Les\nenfants', 'Sans nom'], tidy = x => x.normalize('NFC').replace(/\s+/g, ' ').trim(); let n = 0;
  await each(Array.from({ length: 150 }), async (_, i) => {
    // De un à soixante profils ; certains n'ont rien regardé et n'existent que par une note, une recherche ou un titre de Ma liste
    const N = i % 30 === 7 ? 60 : 1 + Math.floor(R() * 7), used = new Set(), P = []; while (P.length < N) { const p = N > 20 ? 'Profil ' + P.length : pick(NAMES); if (used.has(tidy(p))) { if (used.size >= 17) break; continue; } used.add(tidy(p)); P.push(p); }
    const T = { view: [], search: [], rate: [], list: [] }, want = new Map();
    P.forEach((p, k) => {
      const m = `mrq${k}q`, only = R() < 0.25 && P.length > 1 ? pick(['search', 'rate', 'list']) : '', t0 = F.U(2026, 1 + Math.floor(R() * 10), 3, 20) + k * 7000, V = only ? [] : Array.from({ length: 1 + Math.floor(R() * 25) }, (_, j) => ({ p, tm: t0 + j * 5400e3, s: pick([20, 59, 60, 1500, 3000]), t: `${m} : Saison 1 : ${j} (Épisode ${j + 1})`, k: R() < 0.1 ? 'TRAILER' : '' }));
      T.view.push(...V); for (const x of ['search', 'rate', 'list']) if (x === only || R() < 0.5) T[x].push(x === 'search' ? { p, q: m + 'r', d: m, tm: t0 } : x === 'rate' ? { p, t: m, k: 'thumb', v: 2, tm: t0 } : { p, t: m + 'l', at: '2026-01-05' });
      const M = V.filter(r => !r.k && r.s >= 60); want.set(tidy(p), { k: m, n: M.length, first: M.length ? Math.min(...M.map(r => r.tm)) : 0, last: M.length ? Math.max(...M.map(r => r.tm)) : 0, w: V.length });
    });
    const real = [...want.keys()].filter(p => T.view.concat(T.search, T.rate, T.list).some(r => tidy(r.p) === p)), keep = new Set(real.filter(() => R() < 0.5)); if (!keep.size) keep.add(real[0]);
    const Z = F.archive(T, { closed: false }), ex = `#${i} ${P.length} profils (${P.map(p => JSON.stringify(p.slice(0, 20))).slice(0, 8).join(' ')})`, t = thread(); n++; runs += 2; let q = null;
    // Annuler d'abord : rien d'écrit. Puis seulement les profils cochés
    if (real.length > 1) { const w = JSON.stringify(t.db.all()), c = await t.import([Z], { profils: () => null }); runs++; if (JSON.stringify(t.db.all()) !== w || c.error) bad.push(`${ex} : annulé, mais quelque chose a été écrit ${c.error || ''}`); }
    const a = await t.import([Z], { profils: x => { q = x; return x.list.filter(p => keep.has(p.name)).map(p => p.u); } }); if (a.error || told(a)) { bad.push(`${ex} : ${a.error || said(a)[0]}`); return; }
    if (real.length > 1 !== !!q) { bad.push(`${ex} : question ${q ? 'posée pour un seul profil' : 'oubliée'}`); return; }
    if (q) for (const p of q.list) { const w = want.get(p.name); if (!w) bad.push(`${ex} : profil inconnu proposé ${JSON.stringify(p.name)}`); else if (p.n !== w.n || p.first !== w.first || p.last !== w.last) bad.push(`${ex} : volumes de ${JSON.stringify(p.name)} ${[p.n, p.first, p.last]} au lieu de ${[w.n, w.first, w.last]}`); }
    if (q && q.list.length !== real.length) bad.push(`${ex} : ${q.list.length} profils proposés au lieu de ${real.length}`);
    const kept = q ? keep : new Set(real), dump = JSON.stringify(t.db.all(), (k, v) => (v instanceof Map ? [...v] : v)), out = real.filter(p => !kept.has(p) && dump.includes(want.get(p).k)); if (out.length) bad.push(`${ex} : trace du profil écarté ${JSON.stringify(out[0])}`);
    const names = t.db.all().nfacc.map(x => x.name).sort(); if (JSON.stringify(names) !== JSON.stringify([...kept].sort())) bad.push(`${ex} : profils gardés ${JSON.stringify(names)} au lieu de ${JSON.stringify([...kept])}`);
    bad.push(...sane(t).map(x => `${ex} : ${x}`));
    await t.import([Z]); const u = thread(); await u.import([Z]); const e = same(state(t), state(u)); if (e.length) bad.push(`${ex}, puis tous les profils : ${e[0]}`);
  });
  check(`profils : ${n} archives de un à soixante profils aux noms retors ; volumes annoncés exacts, aucune trace des profils écartés, puis ajoutés plus tard sans doublon`, bad);

  // Le bon dossier, sous n'importe quelle racine ; et tout ce qui lui ressemble sans en être, jamais ouvert
  const ways = [], small = { view: W.view.slice(0, 40), search: W.search.slice(0, 5), rate: W.rate.slice(0, 5), list: W.list.slice(0, 5) }, want = thread(); await want.import([F.archive(small, { closed: false })]); const WANT = state(want), L0 = readZip(F.archive(small, { closed: false, root: '' }).buf);
  const lure = Buffer.from(F.table('view', [{ p: 'Leurre', tm: F.U(2026, 9, 9), s: 3000, t: 'leurre' }]));
  for (const root of ['', '1/', '936937668676741237/', './', 'a/b/c/', 'Mon dossier é/', 'x'.repeat(200) + '/', 'CONTENT_INTERACTION/', 'content/interaction/']) for (const style of [n => n, n => n.toLowerCase(), n => n.toUpperCase(), n => n.replaceAll('/', '\\')]) ways.push(L0.map(([n, b]) => [style(root + n), b]));
  const lures = ['ViewingActivity.csv', 'DEVICES/ViewingActivity.csv', 'ACCOUNT/MyList.csv', 'CONTENT_INTERACTION/ViewingActivity.csv.bak', 'CONTENT_INTERACTION/ancien/ViewingActivity.csv', 'CONTENT_INTERACTION_2/ViewingActivity.csv', '__MACOSX/CONTENT_INTERACTION/._ViewingActivity.csv', 'CONTENT_INTERACTION/ViewingActivity2.csv', 'CONTENT_INTERACTION/PlaybackRelatedEvents.csv', 'CONTENT_INTERACTION/IndicatedPreferences.csv', 'MESSAGES/SearchHistory.csv'];
  const badP = []; let m = 0;
  await each(ways, async (L, i) => { const [t, a] = await fresh([{ name: 'netflix-report.zip', buf: makeZip([...lures.map(x => ['77/' + x, lure]), ...L]) }]), e = same(state(t), WANT); m++; if (a.error || e.length || told(a) || JSON.stringify(t.db.all()).includes('eurre')) badP.push(`${L[0][0].slice(0, 80)} : ${a.error || e[0] || said(a)[0] || 'un leurre a été lu'}`); });
  const twice = await fresh([{ name: 'x.zip', buf: makeZip([...L0.map(([n, b]) => ['1/' + n, b]), ...L0.map(([n, b]) => ['2/' + n, b])]) }]), e2 = same(state(twice[0]), WANT); if (e2.length) badP.push('archive en double dans le même ZIP : ' + e2[0]);
  check(`chemins : ${m} racines et écritures du dossier, onze fichiers ressemblants à côté ; seuls les quatre tableaux sont lus`, badP);
}

/* ================= j. Sauvegardes piégées ================= */
if (part('j')) {
  const bad = [], b = await ref.task('backup', { password: '' }), raw = Buffer.from(await b.res.arrayBuffer()), g = raw.indexOf(Buffer.from([0x1f, 0x8b])), lines = gunzipSync(raw.subarray(g)).toString('utf8').split('\n').filter(Boolean).map(l => JSON.parse(l));
  const WILD2 = [null, true, 0, -1, -86400, 1e20, 1.5, 4102444800, 99999999999999, '', 'x', '__proto__', '<img src=x>', 'x'.repeat(30000), {}, { a: 1 }, [], [[1, null]], [{}], '2026-99-99'], few = s => lines.filter(l => l.s === s).slice(0, 12), base = ['nfacc', ...NF].flatMap(few), cases = []; let n = 0, no = 0;
  // Peu de lignes, mais de toutes les sortes ; puis chaque champ de la première de chaque magasin remplacé par le pire, ou retiré
  for (const s of ['nfacc', ...NF]) { const keys = new Set(few(s).flatMap(l => Object.keys(l.v))); for (const k of keys) for (const v of [...WILD2, undefined]) cases.push([s, k, v]); }
  await each(cases, async ([s, k, v], i) => {
    const L = structuredClone(base), x = L.find(l => l.s === s && (k in l.v)); if (v === undefined) delete x.v[k]; else x.v[k] = v; L.push({ s: 'kv', v: { k: 'schema', v: 5 } });
    const t = thread(), ex = `${s}.${k} = ${JSON.stringify(v === undefined ? 'absent' : v).slice(0, 40)}`; await t.import([F.archive({ view: [{ p: 'Avant', tm: F.U(2026, 5, 1), s: 3000, t: 'Roma' }] }, { closed: false })]); const was = JSON.stringify(t.db.all()), r = await t.task('restore', { file: new File([backupFile(L)], 'x.miroir'), password: '' }); n++; runs++;
    if (r.error) { no++; if (RAW.test(r.error)) bad.push(`${ex} : message brut ${r.error}`); if (JSON.stringify(t.db.all()) !== was) bad.push(`${ex} : refusée, mais la base a changé`); return; }
    const T = () => sane(t).filter(m => !(k === 'a' || k === 'u' ? /ligne sans profil/ : s === 'nfr' && (k === 'k' || k === 'v') ? /^nfr : note/ : /^nf\w : date 0$/).test(m)); // une ligne dont le profil a été faussé n'appartient plus à personne
    bad.push(...T().map(m => `${ex} : ${m}`));
    const a = await t.import([F.archive(W, { closed: false })]), z = await t.task('backup', { password: '' }); if (a.error || z.error) bad.push(`${ex}, puis un import : ${a.error || z.error}`); else bad.push(...clean(a).concat(T()).map(m => `${ex}, puis un import : ${m}`));
  });
  check(`sauvegardes piégées : ${n} champs Netflix faussés, ${no} refusées sans toucher à la base ; les autres donnent des statistiques saines et acceptent un nouvel import`, bad);
}

/* ================= k. Fichiers démesurés ================= */
if (part('k')) {
  const bad = [], HEAD = F.HEAD.view.join(',') + '\n', row = (i, t = 'Roma') => `Camille,${F.stamp(F.U(2015, 1, 1) + i * 211e3)},00:42:${String(i % 60).padStart(2, '0')},,${t},,TV,00:42:00,00:42:00,FR (France)\n`, good = Array.from({ length: 50 }, (_, i) => row(i)).join(''), huge = 25e6, out = [];
  const CASES = {
    'plus d\'un million de lignes': [() => { const L = [HEAD]; for (let i = 0; i < 1000400; i++) L.push(row(i)); return L.join(''); }, a => /plus d'un million de lignes/.test(a.error || said(a).join())],
    'quarante mille fois la même ligne': [() => HEAD + row(1).repeat(40000), (a, t) => t.db.all().nfw.length === 1 && !told(a)],
    'une ligne qui ne finit jamais': [() => HEAD + good + 'x'.repeat(huge), (a, t) => t.db.all().nfw.length === 50 && told(a)],
    'un guillemet jamais refermé': [() => HEAD + good + '"' + 'x '.repeat(huge / 2), (a, t) => t.db.all().nfw.length === 50 && told(a)],
    'que des guillemets': [() => HEAD + good + '"'.repeat(huge), (a, t) => t.db.all().nfw.length === 50 && told(a)],
    'que des virgules': [() => HEAD + good + ','.repeat(huge / 5), (a, t) => t.db.all().nfw.length === 50 && told(a)],
    'que des lignes vides': [() => HEAD + good + '\n'.repeat(huge / 5), (a, t) => t.db.all().nfw.length === 50 && !told(a)],
    'que des zéros': [() => HEAD + good + '\0'.repeat(huge), (a, t) => t.db.all().nfw.length === 50 && told(a)],
    'cent mille colonnes': [() => HEAD.trim() + ',x'.repeat(1e5) + '\n' + row(1).trim() + ',y'.repeat(1e5) + '\n', (a, t) => t.db.all().nfw.length === 1 && !told(a)],
    'un titre de quatre millions de lettres': [() => HEAD + row(99, 'A : '.repeat(1e6)) + good, (a, t) => t.db.all().nfw.length === 51 && !told(a)],
    'un titre de vingt millions de lettres': [() => HEAD + row(99, 'A : '.repeat(5e6)) + good, (a, t) => t.db.all().nfw.length === 50 && told(a)],
    'vingt mille titres aux cent deux-points': [() => HEAD + Array.from({ length: 20000 }, (_, i) => row(i, (i + ' : ').repeat(100))).join(''), (a, t) => t.db.all().nfw.length === 20000 && !told(a)],
    'vingt mille séries d\'un seul épisode': [() => HEAD + Array.from({ length: 20000 }, (_, i) => row(i, `Série ${i} : Saison 1 : x (Épisode 1)`)).join(''), (a, t) => t.db.all().nfw.length === 20000 && !told(a)],
    'bombe : cent vingt millions de zéros': [() => Buffer.alloc(12e7), a => /Bombe ZIP/.test(a.error || said(a).join())],
  };
  for (const [k, [make, ok]] of Object.entries(CASES)) {
    const Z = [F.archive({}, { closed: false, raw: { view: make() } })], at = Date.now(), [t, a] = await fresh(Z), ms = Date.now() - at; out.push(`${k} ${(ms / 1000).toFixed(1)} s`);
    if (!ok(a, t)) bad.push(`${k} : ${a.error || said(a).join(' | ') || 'rien de dit'}, ${t.db.all().nfw.length} lignes`); if (ms > 20000) bad.push(`${k} : ${ms} ms`); bad.push(...clean(a).map(m => `${k} : ${m}`));
  }
  check(`fichiers démesurés : ${Object.keys(CASES).length} cas, aucun ne bloque ni n'emporte le reste (${out.join(', ')})`, bad);
}

// Aucun de ces textes n'a touché aux objets du navigateur (« __proto__ » pris pour un nom de profil, de titre ou de note)
{ const odd = []; for (const k in {}) odd.push(k); check('aucun objet du navigateur modifié en route', odd); }
console.log(`${faults ? faults + ' familles avec défauts, ' : ''}${done} vérifications, ${runs} imports, ${Math.round((Date.now() - T0) / 1000)} s`);
