// Une neuvième plateforme, inventée, ajoutée comme le décrit TECHNIQUE.md (« Ajouter une plateforme ») : une entrée au registre, un moteur, une
// interface, ses textes anglais, une teinte, trois balises. Rien d'autre de Miroir n'est touché. Si cette copie marche, le chemin est ouvert pour la prochaine (5.7.1).
import { cpSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { makeZip } from './zip.mjs';

const CUR = resolve(new URL('..', import.meta.url).pathname), src = f => readFileSync(join(CUR, f), 'utf8'), VER = src('engine.js').match(/VERSION = '(\d+\.\d+\.\d+)'/)[1];
const put = (s, a, b) => { if (s.split(a).length !== 2) throw new Error('repère introuvable : ' + a); return s.replace(a, () => b); };

const ENTRY = `    {
      id: 'neuvieme', name: 'Neuvième', card: 'nv-card', tone: ['#7fe0c0', '#16302a'], files: ['nv-engine.js', 'nv-app.js', 'en-nv.js'],
      icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="9" r="5"/><path d="M17 9c0 6-3 10-8 11"/></svg>',
      file: $k('Un ZIP « neuvieme »'), start: $k('un ZIP d\\'essai'), how: $k('Le fichier messages.json, au format JSON.'),
      stat: 'nvagg|nv', text: 'nvcorpus|nv', unit: [$k('message'), $k('messages')], who: 'tous', kinds: [$k('Messages'), $k('Personnes')],
      hours: g => fold([g.hours]), hoursWho: 'tous',
    },
`;
const ENGINE = `/* Miroir — module d'essai (moteur). */
function neuviemeEngine(core) {
  const VERSION = '${VER}', ACC = 'nv', AGG_V = 1, FILE = /(^|\\/)neuvieme\\/messages\\.json$/i;
  const detect = z => (z.entries.some(e => FILE.test(e.name)) ? 500 : 0);
  async function aggregateAll(db) {
    const M = await core.getAll(db, 'nvm'); if (!M.length) return;
    const g = { v: AGG_V, n: M.length, months: {}, days: {}, hours: new Array(24).fill(0), P: core.dict(), first: M[0].tm, last: M[M.length - 1].tm }, lines = [], off = [], ci = [], ts = [], ref = []; let pos = 0;
    const add = (t, k, tm) => { const s = core.normText(t); lines.push(s); off.push(pos); ref.push(ci.length); ci.push(k); ts.push(Math.floor(tm / 1000)); pos += s.length + 1; };
    for (const m of M) { const d = new Date(m.tm), k = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); g.days[k] = (g.days[k] || 0) + 1; g.months[k.slice(0, 7)] = (g.months[k.slice(0, 7)] || 0) + 1; g.hours[d.getHours()]++; const p = g.P[m.f] || (g.P[m.f] = { n: 0, first: m.tm, last: m.tm }); p.n++; p.last = m.tm; add(m.x, 0, m.tm); }
    for (const [f, p] of Object.entries(g.P)) add(f, 1, p.last);
    await core.kvSet(db, 'nvagg|nv', g); await core.kvSet(db, 'nvcorpus|nv', { text: lines.join('\\n'), off: Uint32Array.from(off), ci: Uint8Array.from(ci), ts: Uint32Array.from(ts), ref: Uint32Array.from(ref) });
  }
  async function importArchives(db, zips) {
    let n = 0; for (const z of zips) for (const e of z.entries.filter(x => FILE.test(x.name))) { const L = JSON.parse(await core.readEntryText(z.file, e)); await core.putMany(db, 'nvm', L.map((m, i) => ({ a: ACC, tm: m.t, i, f: core.txt(m.f), x: core.txt(m.x) }))); n += L.length; }
    await core.putMany(db, 'nvacc', [{ u: ACC, imports: [{ at: Date.now(), date: '2026-12-20', parts: zips.map(z => z.name), size: zips.reduce((t, z) => t + z.size, 0) }] }]); await aggregateAll(db); return { added: n };
  }
  const load = async db => { const acc = await core.getOne(db, 'nvacc', ACC), agg = await core.kvGet(db, 'nvagg|nv'); return acc && agg ? { acc, agg } : null; };
  return { id: 'neuvieme', label: 'Neuvième', VERSION, stores: { nvm: { keyPath: ['a', 'tm', 'i'] }, nvacc: { keyPath: 'u' } }, rebuiltKv: /^(nvagg|nvcorpus)\\|/, accStore: 'nvacc', vol: { nvm: ['message', 'messages'] }, detect, importArchives, aggregateAll, task: async () => ({ ok: true }),
    api: { VERSION, load, loadCorpus: db => core.kvGet(db, 'nvcorpus|nv'), stale: async () => false, activity: g => ({ unit: 'messages', months: { ...g.months }, days: { ...g.days } }), people: g => Object.entries(g.P).map(([f, p]) => ({ id: f, name: f, n: p.n, first: p.first, last: p.last })),
      cardRows: g => [{ k: 'n', one: 'message', many: 'messages', months: g.months, first: g.first, last: g.last }] } };
}
if (typeof self !== 'undefined') (self.MIROIR_MODULES = self.MIROIR_MODULES || []).push(neuviemeEngine);
`;
const UI = `/* Miroir — module d'essai (interface). */
function neuviemeUI(U, T) {
  const { S, $t, n, pl, main, LG, $k, esc, word } = U, st = (S.P.neuvieme = { acc: null, agg: null, corpus: null, vocab: null, kind: 'all' });
  const nav = LG.keep(() => ({ accueil: [$t('Accueil')], relations: [$t('Personnes')], activite: [$t('Activité')], anecdotes: [$t('Anecdotes')] })), hasData = () => !!st.agg;
  const load = async () => { const r = await T.load(S.db); st.acc = r && r.acc; st.agg = r && r.agg; st.corpus = null; };
  const resume = () => ({ n: st.agg.n, label: word(st.agg.n, 'message', 'messages'), per: '', months: st.agg.months, hours: st.agg.hours, tiles: [[Object.keys(st.agg.P).length, $k('personne'), $k('personnes')]] });
  function view(v) { const g = st.agg; main.innerHTML = '<div class="view">' + (v === 'accueil' ? U.K.hero({ plat: 'neuvieme', badge: 'Neuvième', n: g.n, sub: word(g.n, 'message', 'messages'), months: g.months, hours: g.hours }) + U.shareTiles() : '<h1 class="ttl">' + nav[v][0] + '</h1>' + (v === 'relations' ? Object.keys(g.P).map(f => '<div class="prow">' + U.avatar(f) + U.K.P(f) + '</div>').join('') : '')) + '</div>'; U.K.fill(main); }
  const openSearch = q => U.K.search({ p: 'nvs', st, title: $t('Rechercher'), ph: '', kinds: [['all', $t('Tout')]], load: () => T.loadCorpus(S.db), idle: () => '', draw: (G) => '<p class="neuf">' + G(0).length + '</p>' }, q);
  return { id: 'neuvieme', label: 'Neuvième', nav, sens: { gens: 'relations', activite: 'activite', anecdotes: 'anecdotes' }, resume, load, hasData, summary: () => (hasData() ? pl(st.agg.n, 'message', 'messages') : $t('Pas encore importé')), switchOpts: () => [], setFilter() {}, view, click: async () => false, openSearch, settingsHTML: () => '<p class="faint">' + n(st.agg.n) + '</p>', resultHTML: m => '<div class="res"><b>' + esc(m.label) + '</b> · ' + pl(m.added, 'message', 'messages') + '</div>', cardRows: () => (hasData() ? T.cardRows(st.agg) : []) };
}
neuviemeUI.VERSION = '${VER}';
if (typeof self !== 'undefined') (self.MIROIR_UI = self.MIROIR_UI || {}).neuvieme = neuviemeUI;
`;
const TEXTS = `/* Miroir — module d'essai (textes anglais). VERSION = '${VER}' */
Object.assign(self.MIROIR_EN, { 'nv-app.js': {
  'Un ZIP « neuvieme »': 'A “neuvieme” ZIP',
  'un ZIP d\\'essai': 'a test ZIP',
  'Le fichier messages.json, au format JSON.': 'The messages.json file, in JSON format.',
} });
`;
// Une copie de l'appli, dans un dossier temporaire, avec la neuvième plateforme en plus. Rend ce dossier
export function appNeuf() {
  const d = mkdtempSync(join(tmpdir(), 'miroir-neuf-'));
  cpSync(CUR, d, { recursive: true, filter: f => !/\/(?:\.git|tests|site)(?:\/|$)/.test(f.slice(CUR.length)) });
  const edit = (f, a, b) => writeFileSync(join(d, f), put(src(f), a, b));
  edit('plateformes.js', '  ];\n  const ORDER = ', ENTRY + '  ];\n  const ORDER = ');
  writeFileSync(join(d, 'index.html'), put(put(src('index.html'), '<script src="qr.js"></script>', '<script src="nv-engine.js"></script>\n<script src="nv-app.js"></script>\n<script src="qr.js"></script>'), '<script src="i18n.js"></script>', '<script src="en-nv.js"></script>\n<script src="i18n.js"></script>'));
  writeFileSync(join(d, 'style.css'), src('style.css') + '\n:root { --p-neuvieme: #7fe0c0; --r-neuvieme: 127, 224, 192; --t-neuvieme: #16302a; }\n[data-plat="neuvieme"], .p-neuvieme { --pa: var(--p-neuvieme); --pr: var(--r-neuvieme); --pt: var(--t-neuvieme); }\n');
  writeFileSync(join(d, 'nv-engine.js'), ENGINE); writeFileSync(join(d, 'nv-app.js'), UI); writeFileSync(join(d, 'en-nv.js'), TEXTS);
  return d;
}
const SAY = ['Salut', 'On joue ce soir ?', 'Pas ce soir', 'Demain alors', 'Ok pour demain'], WHO = ['Léa Martin', 'Théo', 'Robin Essai'];
export const MESSAGES = Array.from({ length: 90 }, (_, i) => ({ t: new Date(2026, i % 12, 1 + (i % 27), (i * 5) % 24, i % 60).getTime(), f: WHO[i % 3], x: SAY[i % 5] })).sort((a, b) => a.t - b.t);
export const archive = () => ({ name: 'neuvieme.zip', buf: makeZip([['neuvieme/messages.json', JSON.stringify(MESSAGES)]]) });
