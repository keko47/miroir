// Fabrique d'archives abîmées (5.4.1), pour les tests de résistance : chaque champ d'un export réel remplacé par le pire.
import { makeZip, readZip } from './zip.mjs';

const B = s => Buffer.from(s);
export const DEL = Symbol('absent'), deep = n => { let x = 'fond'; for (let i = 0; i < n; i++) x = i % 2 ? [x] : { a: x }; return x; };
export const BAD = {
  nul: null, absent: DEL, vrai: true, zéro: 0, négatif: -86400, 'très négatif': -1e15, énorme: 1e20, 'date de 2096': 3976214400, 'date de 2096 en ms': 3976214400000, 'date de 5138': 99999999999999,
  vide: '', blancs: ' \n', mot: 'n\'importe quoi', '-1': '-1', 'date impossible': '9999-99-99 99:99:99 UTC', 'date zéro': '0000-00-00 00:00:00', 'date de 1969': '1969-12-31 23:59:59 UTC', 'date de 2999': '2999-01-01T00:00:00.000Z',
  émojis: '👨‍👩‍👧‍👦🏳️‍🌈🇫🇷👩🏽‍🚀' + 'z\u0301\u0302\u0303'.repeat(40), 'demi-émoji': 'a\ud83d', 'sens inversé': '\u202e\u0000\u0007<b>x</b>\u2028', __proto: '__proto__', constructor: 'constructor',
  'liste vide': [], 'objet vide': {}, 'liste de null': [null], fatras: [[[]], 3, 'x', null, {}], 'objet de null': { a: null }, géant: 'Aé🙂 '.repeat(60000), profond: deep(60),
};
function paths(v) { // un représentant par forme : premiers et dernier éléments de chaque liste
  const out = [], seen = new Set();
  (function go(x, p, k) {
    if (p.length && !seen.has(k)) { seen.add(k); out.push(p); }
    if (p.length > 12 || !x || typeof x !== 'object') return;
    for (const i of Array.isArray(x) ? new Set([0, 1, x.length - 1].filter(q => q >= 0 && q < x.length)) : Object.keys(x)) go(x[i], [...p, i], k + (Array.isArray(x) ? '[]' : '.' + i));
  })(v, [], '');
  return out;
}
const mutate = (v, p, bad) => { const c = structuredClone(v); let x = c; for (const k of p.slice(0, -1)) x = x[k]; const k = p.at(-1); if (bad !== DEL) x[k] = structuredClone(bad); else if (Array.isArray(x)) x.splice(k, 1); else delete x[k]; return c; };
// Fichiers en tableau (YouTube) : une case abîmée à la fois
const cells = t => { const R = t.replace(/\r/g, '').split('\n').map(l => l.split(',')); return R.flatMap((r, i) => (i < 3 ? r.map((_, j) => [i, j]) : [])); };
const cell = (t, [i, j], bad) => { const R = t.replace(/\r/g, '').split('\n').map(l => l.split(',')); if (bad === DEL) R[i].splice(j, 1); else R[i][j] = typeof bad === 'string' ? '"' + bad.replaceAll('"', '""') + '"' : bad === null ? '' : String(JSON.stringify(bad)).replaceAll(',', ';'); return R.map(r => r.join(',')).join('\n'); };
// Un évènement par ligne (télémétrie de Discord) : le même champ est abîmé sur toutes les lignes qui le portent
const LINES = /\/events-[^/]*\.json$/i, lines = t => t.split('\n').filter(Boolean).map(x => JSON.parse(x)), whole = t => JSON.parse(t.replace(/([:[,]\s*)(\d{16,})(?=\s*[,\]}])/g, '$1"$2"')); // un identifiant de 19 chiffres perdrait les derniers
// Archives dépliées, avec les champs de chaque fichier
export const parsed = L => L.map(z => ({ name: z.name, list: readZip(z.buf).map(([n, b]) => {
  let j, P = [], csv = null; if (LINES.test(n)) { const L = lines(b.toString('utf8')); return { n, b, L, csv, P: [...new Set(L.flatMap(Object.keys))].map(k => [k]) }; }
  if (/\.json$/i.test(n)) { try { j = whole(b.toString('utf8')); P = paths(j); } catch (_) { /* tel quel */ } } else if (/\.csv$/i.test(n)) { csv = b.toString('utf8'); P = cells(csv); }
  return { n, b, j, csv, P };
}) }));
// Dans chaque fichier à la fois, le champ n° at remplacé par v (all : les fichiers qui ont moins de champs restent sains la plupart du temps)
export const damage = (F, v, at, all, used = []) => F.map(z => ({ name: z.name, buf: makeZip(z.list.map(f => {
  if (!f.P.length || (f.P.length <= at && at % 7 && all)) return [f.n, f.b];
  const q = f.P[at % f.P.length]; used.push(f.n.split('/').pop() + ':' + q.join('.'));
  if (f.L) return [f.n, B(f.L.map(e => JSON.stringify(q[0] in e ? mutate(e, q, v) : e)).join('\n') + '\n')];
  return [f.n, f.csv != null ? B(cell(f.csv, q, v)) : B(JSON.stringify(mutate(f.j, q, v)))];
})) }));
// Un compte tout neuf : les mêmes fichiers, avec des listes toutes vides
const empty = v => (Array.isArray(v) ? [] : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, empty(x)])) : v);
export const emptied = L => L.map(z => ({ name: z.name, buf: makeZip(readZip(z.buf).map(([n, b]) => { if (/\.csv$/i.test(n)) return [n, B(b.toString('utf8').split('\n')[0] + '\n')]; if (LINES.test(n)) return [n, B('')]; try { return [n, B(JSON.stringify(empty(JSON.parse(b.toString('utf8')))))]; } catch (_) { return [n, b]; } })) }));
