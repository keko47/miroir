// Tests de résistance propres à WhatsApp (5.7.0), sur le vrai fil d'arrière-plan et une base en mémoire. Lancement :
//   node tests/resistance-wa.mjs                   : toutes les parties, l'une après l'autre
//   MIROIR_PARTIES=ab node tests/resistance-wa.mjs : seulement ces parties
//   MIROIR_GRAINE=42 … : d'autres hasards ; MIROIR_CONSTAT=1 : compte les défauts sans s'arrêter
// Le principe : une discussion saine donne une base de référence. La même, abîmée quelque part, doit rester saine et compter juste ; et la
// discussion saine, réimportée ensuite, doit rendre tout ce qu'elle contient, sans doublon.
//  a. Discussion coupée n'importe où            b. Lignes perdues, doublées, mêlées ; octets abîmés
//  c. Marques invisibles, fins de ligne, encodages   d. Noms et messages hostiles, en français et en anglais
//  e. Ordre du jour et du mois                  f. Exports partiels, dans tous les ordres et tous les formats
//  g. Fuseaux horaires et changements d'heure   h. Sauvegardes piégées
//  i. ZIP lourds et ZIP piégés                  j. Textes démesurés, lignes faites pour bloquer la lecture
import { chrono } from './chrono.mjs';
import { thread, E, STORES } from './fil.mjs';
import * as F from './fixtures-wa.mjs';
import { makeZip } from './zip.mjs';
import { backupFile } from './fixtures-523.mjs';
import { gunzipSync } from 'node:zlib';

const PARTS = process.env.MIROIR_PARTIES || 'abcdefghij', part = k => PARTS.includes(k), CONSTAT = !!process.env.MIROIR_CONSTAT, SEED = +process.env.MIROIR_GRAINE || 1, T0 = Date.now();
const rng = s => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
let done = 0, runs = 0, faults = 0;
const check = (name, bad) => { if (!bad.length) { done++; console.log('ok', name); return; } faults++; console.log('DÉFAUT', name, `\n    ${bad.length} cas\n    ` + bad.slice(0, +process.env.MIROIR_VUS || 10).map(x => String(x).slice(0, 420)).join('\n    ')); if (!CONSTAT) process.exit(1); };
const RAW = /Unexpected|position \d|is not (?:a|an|valid|iterable|defined|recognized)\b|Cannot |undefined|\bnull\b|\bNaN\b|\bInvalid|Failed|reading '|terminated|incorrect header|invalid |out of range|exceed|Maximum|Z_|\[object|Error/;
const Wa = E.MODULES.whatsapp.api, KINDS = new Set([...Object.keys(Wa.KIND_FR), 'systeme', 'appel']), DAY = 864e5, INVISIBLE = /[\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff]/, FMT = Object.keys(F.FMT);
const said = a => (a.error ? [a.error] : [...a.res.errors.map(e => e.err), ...a.res.mods.flatMap(m => m.errors)]), mod = a => (a.res && a.res.mods[0]) || null;
const clean = a => said(a).filter(m => RAW.test(m)).map(m => 'message brut : ' + m);
// Un message, sans l'identifiant de sa discussion (il vient du premier export) ni son rang ; min : à la minute, pour comparer Android et iPhone
const lineOf = (r, min) => [min ? Math.floor(r.tm / 60000) : r.tm, r.f, r.k, r.x || '', r.l || '', r.e ? 'e' : '', r.u ? 'u' : ''].join('¦');
const rows = (t, min) => t.db.dump('wam').map(r => lineOf(r, min)).sort(), bag = L => L.reduce((m, x) => m.set(x, (m.get(x) || 0) + 1), new Map());
const missing = (have, want) => { const m = bag(have), out = []; for (const x of want) { const k = m.get(x) || 0; if (k) m.set(x, k - 1); else out.push(x); } return out; };
const same = (a, b) => { const x = missing(a, b), y = missing(b, a); return [...(x.length ? [`${x.length} perdu(s) : ${x[0]}`] : []), ...(y.length ? [`${y.length} en trop : ${y[0]}`] : [])]; };
// Une base saine : dates et genres possibles, aucun caractère invisible, et des statistiques égales à un recomptage naïf des messages
function sane(t) {
  const d = t.db.all(), bad = [], far = Date.now() + 2 * DAY, C = new Map(d.wac.map(w => [w.c, w])), kv = new Map(d.kv.map(r => [r.k, r.v]));
  for (const r of d.wam) {
    if (!(Number.isInteger(r.tm) && r.tm > Date.UTC(2009, 0, 1) && r.tm < far)) bad.push(`date ${r.tm}`);
    if (!KINDS.has(r.k)) bad.push(`genre ${JSON.stringify(r.k)}`); if (typeof r.f !== 'string' || (r.x != null && typeof r.x !== 'string')) bad.push('texte qui n\'en est pas un');
    if (INVISIBLE.test(r.f + (r.x || ''))) bad.push('caractère invisible gardé : ' + JSON.stringify(r.x)); if (!C.has(r.c)) bad.push('message sans discussion');
  }
  for (const w of d.wac) if (w.me && !d.wam.some(r => r.c === w.c && r.f === w.me)) bad.push(`« ${w.me} » n'est pas dans la discussion`);
  if (!d.wac.length) return bad;
  const said1 = d.wam.filter(r => r.f && r.k !== 'systeme' && r.k !== 'appel'), sum = L => L.reduce((a, b) => a + b, 0);
  for (const c of ['*', ...C.keys()]) {
    const g = kv.get('waagg|' + c), L = c === '*' ? said1 : said1.filter(r => r.c === c), at = `statistiques de ${c === '*' ? 'toutes' : 'une discussion'} : `; if (!g) { bad.push(at + 'absentes'); continue; }
    if (g.n !== L.length) bad.push(`${at}${g.n} messages, ${L.length} recomptés`); if (g.me.n + g.th.n !== g.n || sum(g.hours) !== g.n || sum(g.heat) !== g.n) bad.push(at + 'un total ne tombe pas juste');
    if (sum(Object.values(g.months).map(x => x[0] + x[1])) !== g.n || sum(Object.values(g.years).map(x => x[0] + x[1])) !== g.n || (g.who && g.who.length === g.nWho && sum(g.who.map(p => p.n)) !== g.n)) bad.push(at + 'mois, années ou participants');
    const w = sum(L.filter(r => r.k === 'texte').map(r => Wa.countWords(r.x || ''))); if (g.me.w + g.th.w !== w) bad.push(`${at}${g.me.w + g.th.w} mots, ${w} recomptés`);
    const s = JSON.stringify(g, (k, v) => (typeof v === 'number' && !Number.isFinite(v) ? '¤' + v : v === undefined ? '¤undefined' : v)); if (s.includes('¤')) bad.push(at + s.slice(Math.max(0, s.indexOf('¤') - 60), s.indexOf('¤') + 20));
    try { for (const a of Wa.anecdotes(g, {})) if (/undefined|NaN|\[object/.test(a.text)) bad.push('anecdote ' + a.text); } catch (e) { bad.push('anecdotes : ' + e.message); }
  }
  return bad;
}
const imp = async (files, t = thread(), a) => { const r = await t.import([].concat(files), a); runs++; return [t, r]; };
const each = async (L, fn) => { const I = [...L].entries(); await Promise.all([0, 1, 2, 3].map(async () => { for (const [i, x] of I) await fn(x, i); })); };
const NAME = f => (F.FMT[f].ios ? '_chat.txt' : F.FMT[f].w.file('Biarritz on y va 🌊') + '.txt'), T = (f, text) => ({ name: NAME(f), buf: Buffer.isBuffer(text) ? text : Buffer.from(text, 'utf8') });
const W = F.world({ days: 26, per: 7, seed: 10 + SEED }), G = W.group, REF = {}; for (const f of FMT) { const text = F.write(G, f, { media: 'joint' }).text, [t, a] = await imp(T(f, text)); if (said(a).length || sane(t).length) throw new Error(f + ' : ' + said(a).concat(sane(t))); REF[f] = { text, rows: rows(t) }; }

/* ================= a. Coupée n'importe où ================= */
if (part('a')) {
  const bad = [], R = rng(SEED), cases = FMT.flatMap(f => Array.from({ length: 24 }, (_, i) => [f, i < 4 ? [1, 20, 60, 200][i] : Math.floor(R() * REF[f].text.length)])); let n = 0, small = 0, asked = 0;
  await each(cases, async ([f, at]) => {
    const { text, rows: want } = REF[f], cut = Buffer.from(text, 'utf8').subarray(0, at), [t, a] = await imp(T(f, cut)), ex = `${f}, ${at} octets`; n++;
    bad.push(...clean(a).map(m => `${ex} : ${m}`)); if (a.error || !mod(a)) { small++; if (!said(a).length) bad.push(ex + ' : rien d\'importé, rien de dit'); if (t.db.dump('wam').length) bad.push(ex + ' : refusée, mais écrite'); } else bad.push(...sane(t).map(m => `${ex} : ${m}`));
    const few = t.db.dump('wam').length < 6, [, b] = await imp(T(f, text), t); if (few || (t.db.dump('wac').length > 1 && (t.asked.filter(q => q.kind === 'moi').pop().list[0] || {}).twin)) { bad.push(...clean(b).concat(sane(t)).map(m => `${ex}, puis entière : ${m}`)); asked++; return; }
    bad.push(...clean(b).concat(sane(t), same(rows(t), want)).map(m => `${ex}, puis entière : ${m}`));
  });
  check(`coupées : ${n} discussions arrêtées net, dans ${FMT.length} formats (${small} trop courtes, refusées avec la raison) ; la discussion entière, importée ensuite, rend la référence exacte (${asked} fois, trop peu de messages pour les raccorder : à part, ou Miroir demande)`, bad);
}

/* ================= b. Lignes et octets abîmés ================= */
if (part('b')) {
  const bad = [], R = rng(SEED + 1), pick = n => Math.floor(R() * n); let n = 0;
  const JUNK = ['', '   ', '\t', '-----', 'Transféré de Mail', '<html>', '{"a":1}', 'null', '12/03/2024', '12/03/2024, 14:05', '[12/03/2024 14:05:33]', '12/03/2024, 14:05 -', '12/03/2024, 14:05 - :', '99/99/9999, 99:99 - X: a', '00/00/0000, 00:00 - X: a', '\0\0\0', '�', 'a'.repeat(5000), ':', ' - : ', '😀'.repeat(300)];
  const OPS = {
    'lignes perdues': L => L.filter(() => R() > 0.1), 'lignes doublées': L => L.flatMap(x => (R() < 0.1 ? [x, x] : [x])), 'lignes parasites': L => L.flatMap(x => (R() < 0.1 ? [x, JUNK[pick(JUNK.length)]] : [x])), 'lignes échangées': L => { const M = L.slice(); for (let k = 0; k < 6; k++) { const i = pick(M.length - 1); [M[i], M[i + 1]] = [M[i + 1], M[i]]; } return M; }, 'ordre inversé': L => L.slice().reverse(), 'lignes mélangées': L => L.map(x => [R(), x]).sort((a, b) => a[0] - b[0]).map(x => x[1]),
    'lignes raccourcies': L => L.map(x => (R() < 0.1 ? x.slice(0, pick(x.length)) : x)), 'débuts perdus': L => L.map(x => (R() < 0.1 ? x.slice(pick(12)) : x)), 'lignes collées': L => L.reduce((o, x) => (R() < 0.1 && o.length ? (o[o.length - 1] += x) : o.push(x), o), []), 'espaces en trop': L => L.map(x => (R() < 0.3 ? ' '.repeat(pick(4)) + x + ' '.repeat(pick(4)) : x)),
  };
  await each(FMT.flatMap(f => Object.keys(OPS).map(k => [f, k])), async ([f, k]) => {
    const { text, rows: want } = REF[f], [t, a] = await imp(T(f, OPS[k](text.split('\n')).join('\n'))), ex = `${f}, ${k}`; n++; bad.push(...clean(a).map(m => `${ex} : ${m}`)); if (mod(a)) bad.push(...sane(t).map(m => `${ex} : ${m}`)); else if (!said(a).length) bad.push(ex + ' : rien d\'importé, rien de dit');
    const [, b] = await imp(T(f, text), t); if (!mod(b)) bad.push(`${ex}, puis saine : ${said(b)}`); else { const who = L => L.map(x => { const [, f, k, , , , u] = x.split('¦'); return f + ',' + (u ? 'supprimé' : k); }), lost = missing(who(rows(t)), who(want)); /* un message supprimé garde le texte connu, quel qu'il soit */ bad.push(...sane(t).concat(lost.length ? [`${lost.length} message(s) perdu(s) : ${lost[0]}`] : []).map(m => `${ex}, puis saine : ${m}`)); }
  });
  await each(FMT.flatMap(f => [1, 5, 40, 400].map(k => [f, k])), async ([f, k]) => {
    const b = Buffer.from(REF[f].text, 'utf8'); for (let i = 0; i < k; i++) b[pick(b.length)] = pick(256); const [t, a] = await imp(T(f, b)), ex = `${f}, ${k} octets au hasard`; n++;
    bad.push(...clean(a).map(m => `${ex} : ${m}`)); if (mod(a)) bad.push(...sane(t).map(m => `${ex} : ${m}`)); const [, c] = await imp(T(f, REF[f].text), t); bad.push(...clean(c).concat(mod(c) ? sane(t) : said(c)).map(m => `${ex}, puis saine : ${m}`));
  });
  check(`lignes et octets abîmés : ${n} discussions (${Object.keys(OPS).length} sortes de désordre, jusqu'à 400 octets faux) ; base saine, comptes justes, et la discussion saine rend tout ce qui manquait`, bad);
}

/* ================= c. Marques invisibles, fins de ligne, encodages ================= */
if (part('c')) {
  const bad = [], R = rng(SEED + 2), MARKS = ['\u200e', '\u200f', '\ufeff', '\u202a', '\u202c', '\u2066', '\u2069', '\u202e'], mark = () => MARKS[Math.floor(R() * MARKS.length)], u16 = (s, be) => { const b = Buffer.from('\ufeff' + s, 'utf16le'); return be ? b.swap16() : b; }; let n = 0;
  const VAR = {
    'marque devant chaque ligne': s => s.replace(/^/gm, () => mark()), 'deux marques devant chaque ligne': s => s.replace(/^/gm, () => mark() + mark()), 'marque avant chaque deux-points': s => s.replace(/^(.{14,40}?): /gm, (m, a) => a + mark() + ': '), 'marque après chaque deux-points': s => s.replace(/^(.{14,40}?): /gm, (m, a) => a + ': ' + mark()),
    'espaces insécables dans l\'en-tête': s => s.replace(/^\S+ \S+/gm, x => x.replace(/ /g, '\u00a0')), 'espaces fines dans l\'en-tête': s => s.replace(/^\S+ \S+/gm, x => x.replace(/ /g, '\u202f')), 'sans aucune marque': s => s.replace(/[\u200e\u200f]/g, ''),
    'CRLF': s => s.replace(/\n/g, '\r\n'), 'BOM': s => '\ufeff' + s, 'BOM et CRLF': s => '\ufeff' + s.replace(/\n/g, '\r\n'), 'trois BOM': s => '\ufeff\ufeff\ufeff' + s, 'lignes vides à la fin': s => s + '\n\n\n\n', 'UTF-16': s => u16(s), 'UTF-16 à l\'envers': s => u16(s, 1), 'NFD': s => s.normalize('NFD').normalize('NFC'),
  };
  await each(FMT.flatMap(f => Object.keys(VAR).map(k => [f, k])), async ([f, k]) => {
    // Sur iPhone, une marque après le deux-points veut dire « écrit par WhatsApp » : l'ajouter ou l'ôter change le sens
    if (/sans aucune marque|après chaque deux-points/.test(k) && F.FMT[f].ios) return; const [t, a] = await imp(T(f, VAR[k](REF[f].text))), e = same(rows(t), REF[f].rows); n++; bad.push(...said(a).concat(e).map(m => `${f}, ${k} : ${m}`));
  });
  const [t, a] = await imp(T('androidFR', Buffer.from(REF.androidFR.text.replace(/[^\u0000-\u00ff]/g, ''), 'latin1'))); bad.push(...clean(a).concat(sane(t)).map(m => 'Latin-1 : ' + m));
  check(`marques invisibles, espaces, fins de ligne et encodages : ${n} variantes, la même discussion à chaque fois`, bad);
}

/* ================= d. Noms et messages hostiles ================= */
const NASTY = ['__proto__', 'constructor', 'prototype', 'toString', 'hasOwnProperty', '<script>alert(1)</script>', '"><img src=x onerror=alert(1)>', '${alert(1)}', '{{7*7}}', '‹nom›', '*', '|', '*|*', 'a|b', 'waagg|*', '-', ' - ', ': ', 'A: B: C', '12/03/2024, 14:05 - Léa', '[12/03/2024 14:05:33] Léa', 'Vous', 'You', 'null', 'undefined', 'NaN', '0', '-1', '1e999', '👨‍👩‍👧‍👦🏳️‍🌈', 'e\u0301', 'z\u0301\u0302\u0303'.repeat(60), 'ﷺ', '\u202eabc', '\ud83d', '\u0000', 'x'.repeat(3000), 'WhatsApp', 'système', '⟦0⟧', '{0}', '‖', '%s%n', '../../etc/passwd', 'C:\\x', '\\', '\'', '`', '&amp;', '=1+1', '‎', '‎‎', '١٢٣'];
const MARKERS = ['<Médias omis>', '<Media omitted>', 'null', 'Vous avez supprimé ce message', 'This message was deleted', '<Ce message a été modifié>', '<This message was edited>', 'IMG-20240312-WA0001.jpg (fichier joint)', '<attached: 00000001-PHOTO-2024-03-12-14-05-33.jpg>', 'x (fichier joint)', '(fichier joint)', '<pièce jointe : >', 'Appel vocal manqué', 'https://', 'https://[', 'http://a@b:c', 'https://' + 'a.'.repeat(500) + 'fr', 'https://xn--e1afmkfd.xn--p1ai/', 'position : ', 'SONDAGE :', 'SONDAGE :\nOPTION :', 'POLL:\n\nOPTION: ()'];
if (part('d')) {
  const bad = [], L2 = [...NASTY, ...MARKERS]; let n = 0;
  const chat = (f, L) => L.map(([who, x], i) => F.FMT[f].head(new Date(F.at(2024, 3, 12 + (i % 15), 8, 0) + i * 61000)) + who + ': ' + x).join('\n') + '\n';
  await each(['androidFR', 'androidUS', 'iphoneFR', 'iphoneUS'].flatMap(f => L2.map(x => [f, x])), async ([f, x]) => {
    const ex = `${f}, ${JSON.stringify(x.slice(0, 40))}`, body = chat(f, [['Léa', 'un'], [x.replace(/\n/g, ' '), 'deux'], ['Léa', x], [x.replace(/\n/g, ' '), x], ['Robin', 'trois'], ['Léa', 'fin']]), [t, a] = await imp([T(f, body), { name: `Discussion WhatsApp avec ${x.replace(/\n/g, ' ').slice(0, 200)}.txt`, buf: Buffer.from(chat(f, [['Paul', 'a'], ['Robin', 'b'], ['Paul', x]])) }]); n++;
    bad.push(...clean(a).concat(sane(t)).map(m => `${ex} : ${m}`)); const w = t.db.dump('wam'); if (!w.some(r => r.x === 'fin') || !w.some(r => r.x === 'un')) bad.push(`${ex} : la suite de la discussion a disparu`);
    const k0 = w.length; await imp(T(f, body), t); if (t.db.dump('wam').length !== k0) bad.push(`${ex} : réimporté, ${t.db.dump('wam').length} messages au lieu de ${k0}`);
    const b = await t.task('backup', { password: '' }), u = thread(), r = b.error ? b : await u.task('restore', { file: new File([b.res], 'x.miroir'), password: '' }); if (r.error) bad.push(`${ex} : sauvegarde, ${r.error}`); else bad.push(...same(rows(u), rows(t)).concat(sane(u)).map(m => `${ex}, sauvegarde relue : ${m}`));
  });
  // La question posée ne dépend pas de la réponse : une réponse impossible n'écrit rien de faux
  for (const [k, v] of Object.entries({ rien: null, 'liste vide': [], 'mauvais identifiant': [{ id: 'x' }], objet: { a: 1 }, nombre: 3, 'nom inconnu': q => q.list.map(x => ({ id: x.id, title: 'T', group: true, me: 'Personne' })), 'champs manquants': q => q.list.map(x => ({ id: x.id })), 'champs absurdes': q => q.list.map(x => ({ id: x.id, title: { a: 1 }, group: 'non', me: ['x'], join: 7 })), 'nom démesuré': q => q.list.map(x => ({ id: x.id, title: 'é'.repeat(1e5), group: false, me: F.ME })) })) {
    const [t, a] = await imp([T('androidFR', REF.androidFR.text)], thread(), { moi: v }); n++; bad.push(...clean(a).map(m => `réponse « ${k} » : ${m}`)); if (mod(a)) bad.push(...sane(t).map(m => `réponse « ${k} » : ${m}`)); else if (t.db.dump('wam').length || t.db.dump('wac').length) bad.push(`réponse « ${k} » : rien d'accepté, mais quelque chose est écrit`);
  }
  check(`noms et messages hostiles : ${n} discussions (${NASTY.length} noms piégés, ${MARKERS.length} fausses phrases de WhatsApp, réponses impossibles) ; suite lue, réimport sans doublon, sauvegarde relue à l'identique`, bad);
}

/* ================= e. Jour et mois ================= */
if (part('e')) {
  const bad = [], R = rng(SEED + 4), N = 6000, pad = x => String(x).padStart(2, '0'); let sure = 0, wrong = 0;
  for (let i = 0; i < N; i++) {
    const mdy = R() < 0.5, k = 1 + Math.floor(R() * 14), D = []; let t = F.at(2018 + Math.floor(R() * 8), 1 + Math.floor(R() * 12), 1 + Math.floor(R() * 28)); const gap = [0.4, 2, 12, 40][Math.floor(R() * 4)];
    for (let j = 0; j < k; j++) { t += R() * gap * DAY; if (t > Date.now() - DAY) break; D.push(new Date(t)); } if (!D.length) continue;
    const text = D.map((d, j) => `${mdy ? `${pad(d.getMonth() + 1)}/${pad(d.getDate())}` : `${pad(d.getDate())}/${pad(d.getMonth() + 1)}`}/${d.getFullYear()}, ${pad(d.getHours())}:${pad(d.getMinutes())} - Léa: ${j}`).join('\n'), rd = Wa.reader(); rd.push(text); const X = Wa.digest(rd.end()), good = X.M.length === D.length && X.M.every((r, j) => { const a = new Date(r.tm); return a.getDate() === D[j].getDate() && a.getMonth() === D[j].getMonth() && a.getHours() === D[j].getHours(); });
    if (X.sure) { sure++; if (!good) bad.push(`${mdy ? 'MM/JJ' : 'JJ/MM'} lu ${X.order}, sans doute annoncé : ${text.slice(0, 200)}`); } else if (!good) wrong++;
  }
  check(`jour ou mois d'abord : ${N} discussions tirées au hasard ; ${sure} ordres affirmés, tous justes ; sur ${N - sure} signalés douteux, ${wrong} se lisent à l'envers`, bad);
}

/* ================= f. Exports partiels, dans tous les ordres ================= */
if (part('f')) {
  const bad = [], R = rng(SEED + 5), pick = n => Math.floor(R() * n), len = G.L.length; let n = 0, files = 0;
  const FAM = [['androidFR', 'androidFRa', 'androidCA'], ['androidUS', 'androidEN', 'androidAU', 'androidISO'], ['iphoneFR', 'iphoneFRv'], ['iphoneUS', 'iphoneISO'], ['androidFR', 'androidUS'], ['iphoneFR', 'iphoneUS'], ['androidFR', 'iphoneFR'], ['androidUS', 'iphoneUS', 'androidFR', 'iphoneFR']];
  // Des morceaux qui se recouvrent d'au moins trente messages et couvrent tout, importés dans le désordre, parfois plusieurs à la fois ou deux fois le même
  await each(Array.from({ length: 160 }, (_, i) => i), async i => {
    const fam = FAM[i % FAM.length], k = 2 + pick(4), cuts = [0, ...Array.from({ length: k - 1 }, () => 40 + pick(len - 80)).sort((a, b) => a - b), len], S = cuts.slice(0, -1).map((a, j) => [Math.max(0, a - 30 - pick(40)), cuts[j + 1]]); if (R() < 0.4) S.push([0, len]); if (R() < 0.3) S.push(S[pick(S.length)]);
    const order = S.map(x => [R(), x]).sort((a, b) => a[0] - b[0]).map(x => x[1]), Z = order.map(([a, b]) => { const f = fam[pick(fam.length)], C = { ...G, L: G.L.slice(a, b) }; return R() < 0.5 ? F.zip(C, f) : { ...F.txt(C, f, { media: 'joint' }), name: NAME(f) }; }), t = thread(), ex = `#${i} ${fam.join('+')} ${JSON.stringify(order)}`; n++; files += Z.length;
    while (Z.length) { const [, a] = await imp(Z.splice(0, 1 + pick(2)), t); if (!mod(a) || said(a).length) bad.push(`${ex} : ${said(a)}`); }
    const min = new Set(fam.map(f => !!F.FMT[f].ios)).size > 1, want = REF[fam.find(f => F.FMT[f].ios) || fam[0]].rows, H = t.db.dump('wam');
    if (t.db.dump('wac').length !== 1) bad.push(`${ex} : ${t.db.dump('wac').length} discussions au lieu d'une`); if (H.length !== len) bad.push(`${ex} : ${H.length} messages au lieu de ${len}`);
    // Les phrases de WhatsApp changent de langue d'un export à l'autre : seuls les messages des gens se comparent mot pour mot
    const ppl = L => L.filter(x => !/¦systeme¦/.test(x)), cutMin = L => (min ? L.map(x => { const [a, ...r] = x.split('¦'); return [Math.floor(+a / 60000), ...r].join('¦'); }) : L); bad.push(...same(ppl(rows(t, min)), ppl(cutMin(want))).concat(sane(t)).map(m => `${ex} : ${m}`));
  });
  check(`exports partiels : ${n} discussions en ${files} morceaux qui se recouvrent, dans le désordre, Android et iPhone mêlés, français et anglais mêlés ; toujours la discussion entière, une seule fois`, bad);
}

/* ================= g. Fuseaux et changements d'heure ================= */
if (part('g')) {
  const bad = [], was = process.env.TZ; let n = 0;
  const pad = x => String(x).padStart(2, '0'), lines = []; for (const [y, m, d] of [[2024, 3, 9], [2024, 3, 10], [2024, 3, 30], [2024, 3, 31], [2024, 4, 6], [2024, 4, 7], [2024, 10, 26], [2024, 10, 27], [2024, 11, 2], [2024, 11, 3], [2024, 12, 31]]) for (let h = 0; h < 24; h++) for (const mi of [0, 30, 59]) lines.push([y, m, d, h, mi]);
  for (const tz of ['Europe/Paris', 'UTC', 'America/New_York', 'Asia/Kolkata', 'Australia/Lord_Howe', 'Pacific/Apia', 'America/Sao_Paulo', 'Pacific/Chatham']) {
    process.env.TZ = tz; new Date().getTimezoneOffset();
    const text = lines.map(([y, m, d, h, mi], i) => `${pad(d)}/${pad(m)}/${y}, ${pad(h)}:${pad(mi)} - ${i % 3 ? 'Léa' : 'Robin'}: m${i}`).join('\n'), [t, a] = await imp({ name: 'Discussion WhatsApp avec Léa.txt', buf: Buffer.from(text) }), w = t.db.dump('wam').sort((x, y) => x.tm - y.tm || x.o - y.o); n++;
    bad.push(...clean(a).concat(sane(t)).map(m => `${tz} : ${m}`)); if (w.length !== lines.length) { bad.push(`${tz} : ${w.length} messages au lieu de ${lines.length}`); continue; }
    // L'heure affichée est celle écrite dans le fichier, sauf dans l'heure qui n'existe pas (une par an au plus) ; le jour ne change jamais
    // L'ordre non plus, hors de cette heure-là : ce qu'elle contient tombe dans la suivante
    let off = 0, kept = []; w.forEach(r => { const i = +r.x.slice(1), d = new Date(r.tm), [y, m, dd, h] = lines[i]; if (d.getHours() === h) kept.push(i); if (d.getDate() !== dd || d.getMonth() + 1 !== m || d.getFullYear() !== y) bad.push(`${tz} : ${lines[i]} rangé le ${d}`); else if (d.getHours() !== h) off++; }); if (off > 6) bad.push(`${tz} : ${off} heures déplacées`); if (kept.some((x, i) => i && x < kept[i - 1])) bad.push(`${tz} : l'ordre a changé`);
    const k0 = w.length; await imp({ name: 'Discussion WhatsApp avec Léa.txt', buf: Buffer.from(text) }, t); if (t.db.dump('wam').length !== k0) bad.push(`${tz} : réimport, ${t.db.dump('wam').length}`);
  }
  if (was === undefined) delete process.env.TZ; else process.env.TZ = was;
  check(`fuseaux : ${n}, avec leurs changements d'heure ; aucun message ne change de jour ni de place, réimport sans doublon`, bad);
}

/* ================= h. Sauvegardes piégées ================= */
if (part('h')) {
  const bad = [], small = F.world({ days: 6, per: 5, seed: 3 }), src = [F.zip(small.group, 'androidFR'), F.txt(small.lea, 'androidFR')], [ref] = await imp(src), b = await ref.task('backup', { password: '' }), raw = Buffer.from(await b.res.arrayBuffer()), lines = gunzipSync(raw.subarray(raw.indexOf(Buffer.from([0x1f, 0x8b])))).toString('utf8').split('\n').filter(Boolean).map(l => JSON.parse(l)); let n = 0, no = 0;
  const WILD = [null, true, 0, -1, -86400, 1e20, 1.5, 4102444800, 99999999999999, '', 'x', '__proto__', '<img src=x>', 'x'.repeat(30000), {}, { a: 1 }, [], [[1, null]], [{}], '2026-99-99'], few = s => lines.filter(l => l.s === s).slice(0, 25), base = ['waacc', 'wac', 'wam'].flatMap(few), cases = [];
  for (const s of ['waacc', 'wac', 'wam']) for (const k of new Set(few(s).flatMap(l => Object.keys(l.v)))) for (const v of [...WILD, undefined]) cases.push([s, k, v]);
  await each(cases, async ([s, k, v]) => {
    const L = structuredClone(base), x = L.find(l => l.s === s && k in l.v); if (v === undefined) delete x.v[k]; else x.v[k] = v; L.push({ s: 'kv', v: { k: 'schema', v: 5 } });
    const t = thread(), ex = `${s}.${k} = ${JSON.stringify(v === undefined ? 'absent' : v).slice(0, 40)}`; await imp(F.txt(small.num, 'androidFR'), t); const was = JSON.stringify(t.db.all()), r = await t.task('restore', { file: new File([backupFile(L)], 'x.miroir'), password: '' }); n++; runs++;
    if (r.error) { no++; if (RAW.test(r.error)) bad.push(`${ex} : message brut ${r.error}`); if (JSON.stringify(t.db.all()) !== was) bad.push(`${ex} : refusée, mais la base a changé`); return; }
    // Une ligne dont la discussion ou la date a été faussée n'appartient plus à rien : elle reste, elle ne fausse rien
    const S = () => sane(t).filter(m => !(k === 'a' || k === 'c' || k === 'u' ? /sans discussion|absentes|pas dans la discussion|recomptés|tombe pas juste|participants/ : k === 'tm' ? /^date/ : k === 'me' ? /pas dans la discussion/ : k === 'f' || k === 'x' || k === 'k' ? /n'en est pas un|^genre|pas dans la discussion/ : /^$/).test(m));
    bad.push(...S().map(m => `${ex} : ${m}`)); const [, a] = await imp(src, t), z = await t.task('backup', { password: '' }); if (a.error || z.error) bad.push(`${ex}, puis un import : ${a.error || z.error}`); else bad.push(...clean(a).concat(S()).map(m => `${ex}, puis un import : ${m}`));
  });
  check(`sauvegardes piégées : ${n} champs WhatsApp faussés, ${no} refusées sans toucher à la base ; les autres donnent des statistiques saines et acceptent un nouvel import`, bad);
}

/* ================= i. ZIP lourds, ZIP piégés ================= */
const mem = () => { if (global.gc) global.gc(); const m = process.memoryUsage(); return m.heapUsed + m.external + m.arrayBuffers; }, Mo = x => Math.round(x / 1e6);
if (part('i')) {
  const bad = [], out = [];
  for (const [f, sizes] of [['androidFR', [60e6, 45e6, 30e6, 5e6]], ['iphoneUS', [60e6, 45e6, 30e6, 5e6]], ['androidUS', Array(2000).fill(1.9e6)], ['iphoneFR', [4e9]]]) {
    const H = F.heavy(G, f, sizes), z = { file: H.file, name: H.file.name, size: H.size }, m0 = mem(); let peak = 0; const tick = setInterval(() => { const m = process.memoryUsage(); peak = Math.max(peak, m.heapUsed + m.external); }, 5), at = Date.now();
    z.entries = await E.readZipIndex(H.file); const c = Wa.chatsOf(z)[0], D = await Wa.readChat(z, c), M = Wa.mediaOf(z, c); clearInterval(tick); const [a, b] = H.medias, deep = H.reads.filter(([x, y]) => y > a && x < b && x < b - 2e6), read = H.reads.reduce((t, [x, y]) => t + y - x, 0);
    if (D.M.length !== G.L.length || M.n !== sizes.length || M.size !== sizes.reduce((x, y) => x + y, 0)) bad.push(`${f} ${Mo(H.size)} Mo : ${[D.M.length, M.n, M.size]}`); if (deep.length) bad.push(`${f} ${Mo(H.size)} Mo : un média a été lu, ${deep[0]}`); if (read > 6e6) bad.push(`${f} ${Mo(H.size)} Mo : ${read} octets lus`); if (peak - m0 > 80e6) bad.push(`${f} ${Mo(H.size)} Mo : ${Mo(peak - m0)} Mo de mémoire`);
    out.push(`${Mo(H.size)} Mo : ${Math.round(read / 1000)} Ko lus, ${Math.max(0, Mo(peak - m0))} Mo de mémoire, ${Date.now() - at} ms`);
  }
  check(`ZIP lourds : texte et sommaire seuls, aucun octet de média (${out.join(' ; ')})`, bad);
  // ZIP piégés : chemins, doublons, bombe, plusieurs textes
  const worse = [], X = REF.androidFR.text, want = REF.androidFR.rows, N0 = 'Discussion WhatsApp avec Biarritz on y va 🌊.txt', jpg = Buffer.from('ceci n\'est pas une image'), Z = {
    'texte dans un sous-dossier': [[['a/b/' + N0, X]], want], 'chemin qui remonte': [[['../../' + N0, X]], null], 'chemin absolu': [[['/etc/' + N0, X]], null], 'médias aux noms piégés': [[[N0, X], ['__proto__', jpg], ['constructor.jpg', jpg], ['../x.mp4', jpg], ['<img>.jpg', jpg], ['IMG-1.jpg/IMG-2.jpg', jpg]], want], 'deux discussions dans un ZIP': [[[N0, X], ['Discussion WhatsApp avec Léa Martin.txt', F.write(W.lea, 'androidFR', { media: 'omis' }).text]], 2],
    'une note à côté': [[[N0, X], ['notes.txt', 'acheter du pain']], want], 'fiche de contact à côté': [[[N0, X], [F.SECRETS.vcf + '.vcf', 'BEGIN:VCARD\nFN:Docteur Secret\nEND:VCARD']], want], 'métadonnées de Mac': [[[N0, X], ['__MACOSX/._' + N0, 'x']], want], 'deux fois le même nom': [[[N0, X], [N0, X]], want], 'aucun texte': [[['IMG-20240312-WA0001.jpg', jpg]], 0], 'texte qui n\'est pas une discussion': [[['_chat.txt', 'bonjour']], 0], 'texte vide': [[[N0, '']], 0], 'bombe : 300 Mo de la même ligne': [[[N0, Buffer.alloc(3e8, '12/03/2024, 14:05 - Léa: a\n')]], 0],
  };
  for (const [k, [L, w]] of Object.entries(Z)) {
    const [t, a] = await imp({ name: 'Discussion WhatsApp avec Biarritz on y va 🌊.zip', buf: makeZip(L) }), H = rows(t); worse.push(...clean(a).map(m => `${k} : ${m}`)); if (w === 0) { if (H.length || !said(a).length) worse.push(`${k} : ${H.length} messages, ${said(a) || 'rien de dit'}`); } else if (w === 2) { if (t.db.dump('wac').length !== 2) worse.push(`${k} : ${t.db.dump('wac').length} discussions`); } else if (w) worse.push(...same(H, w).map(m => `${k} : ${m}`)); worse.push(...sane(t).map(m => `${k} : ${m}`)); if (JSON.stringify(t.db.all()).includes('Docteur')) worse.push(`${k} : une fiche de contact a été lue`);
  }
  check(`ZIP piégés : ${Object.keys(Z).length} cas ; la discussion est lue, le reste laissé de côté`, worse);
}

/* ================= j. Textes démesurés, lignes hostiles ================= */
if (part('j')) {
  const bad = [], out = [], L = (i, who, x) => { const d = new Date(F.at(2016, 1, 1) + i * 97e3), p = v => String(v).padStart(2, '0'); return `${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()}, ${p(d.getHours())}:${p(d.getMinutes())} - ${who}: ${x}\n`; }, good = Array.from({ length: 40 }, (_, i) => L(i, i % 2 ? 'Léa' : 'Robin', 'bonjour ' + i)).join('');
  const CASES = {
    'deux cent mille messages': [() => { const o = []; for (let i = 0; i < 2e5; i++) o.push(L(i, i % 3 ? 'Léa' : 'Robin', 'message numéro ' + i)); return o.join(''); }, t => t.length === 2e5], 'trois mille participants': [() => { const o = []; for (let i = 0; i < 3e4; i++) o.push(L(i, 'Personne ' + (i % 3000), 'salut')); return o.join(''); }, t => t.length === 3e4],
    'trente mille messages dans la même minute': [() => good + Array.from({ length: 3e4 }, (_, i) => `05/06/2024, 10:00 - Léa: ${i % 50}\n`).join(''), t => t.length === 30040], 'une ligne de vingt millions de lettres': [() => good + L(50, 'Léa', 'é'.repeat(2e7)) + L(51, 'Robin', 'après'), t => t.length === 42 && t.some(r => r.x === 'après')], 'un message d\'un million de lignes': [() => good + L(50, 'Léa', 'a') + 'b\n'.repeat(1e6) + L(51, 'Robin', 'après'), t => t.length === 42],
    'un million de lignes vides': [() => good + '\n'.repeat(1e6) + L(51, 'Robin', 'après'), t => t.length === 41], 'que des zéros': [() => good + '\0'.repeat(1e7), t => t.length === 40], 'un nom de dix mille lettres': [() => good + L(50, 'x'.repeat(1e4), 'a') + L(51, 'Robin', 'après'), t => t.some(r => r.x === 'après')],
  };
  for (const [k, [make, ok]] of Object.entries(CASES)) { const at = Date.now(), [t, a] = await imp({ name: 'Discussion WhatsApp avec Léa.txt', buf: Buffer.from(make()) }), ms = Date.now() - at, w = t.db.dump('wam'); out.push(`${k} ${(ms / 1000).toFixed(1)} s`); if (!mod(a) || !ok(w)) bad.push(`${k} : ${w.length} messages, ${said(a)}`); if (ms > 25000) bad.push(`${k} : ${ms} ms`); bad.push(...clean(a).map(m => `${k} : ${m}`)); if (w.length < 5e4) bad.push(...sane(t).map(m => `${k} : ${m}`)); }
  // Motifs qui font exploser une expression régulière mal écrite : chacun doit se lire dans l'instant
  const slow = ['12/03/2024, 14:05 - ' + 'a: '.repeat(3e4), '12/03/2024, 14:05 - ' + ' '.repeat(1e5), '12/03/2024, 14:05 - Léa: ' + '<'.repeat(1e5), '12/03/2024, 14:05 - Léa: ' + '<attached: '.repeat(1e4), '12/03/2024, 14:05 - Léa: ' + 'IMG-'.repeat(3e4) + '(fichier joint)', '12/03/2024, 14:05 - Léa: SONDAGE :\n' + 'OPTION : a (1 votes) '.repeat(1e4), '12/03/2024, 14:05 - Léa: https://' + 'a.'.repeat(5e4), '12/03/2024, 14:05 - Léa: ' + 'https://a '.repeat(2e4), '[12/03/2024 14:05:33] ' + '\u200e'.repeat(1e5) + 'Léa: a', '1/'.repeat(1e5), '12/03/2024'.repeat(2e4), '['.repeat(1e5), '12/03/2024, 14:05 - Léa: ' + 'Ce message a été '.repeat(1e4), '12/03/2024, 14:05 - ' + '"a: "'.repeat(2e4), '12/03/2024, 14:05 - Léa: ' + '\u200e<pièce jointe : '.repeat(1e4), ' '.repeat(2e5) + '12/03/2024, 14:05 - Léa: a', '12/03/2024, 14:05 - Léa: a' + ' '.repeat(2e5) + '<'];
  for (const s of slow) { const at = chrono(), r = Wa.reader(); r.push(s); try { Wa.digest(r.end()); Wa.headOf(s); Wa.titleOf('Discussion WhatsApp avec ' + s + '.txt'); for (const x of s.split('\n')) for (const ios of [false, true]) Wa.readBody(x, ios, true); } catch (e) { bad.push('ligne hostile : ' + e.message); } const ms = chrono() - at; if (ms > 1000) bad.push(`${JSON.stringify(s.slice(0, 50))} : ${Math.round(ms)} ms`); }
  check(`textes démesurés : ${Object.keys(CASES).length} cas (${out.join(', ')}) ; ${slow.length} lignes hostiles lues en moins d'une seconde chacune`, bad);
}

{ const odd = []; for (const k in {}) odd.push(k); check('aucun objet du navigateur modifié en route', odd); }
console.log(`${faults ? faults + ' familles avec défauts, ' : ''}${done} vérifications, ${runs} imports, ${Math.round((Date.now() - T0) / 1000)} s`);
