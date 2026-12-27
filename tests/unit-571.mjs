// Tests unitaires de la 5.7.1 : tri des fichiers partagés par Android, initiales, pluriels, sauvegarde 5.7.0. Lancé par tests/unit.mjs, ou seul :
// node tests/unit-571.mjs.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import vm from 'node:vm';
import { EN_FILE, enSource, keysOf, pageKeys, scriptsOf } from './cles.mjs';
import * as F from './fixtures-wa.mjs';
import { thread, E as FE } from './fil.mjs';
import { exportA, exportB } from './fixtures.mjs';
import { ytTakeout } from './fixtures-yt.mjs';
import { snapExports } from './fixtures-snap.mjs';
import { tiktokExport1 } from './fixtures-tt.mjs';
import { metaUnified } from './fixtures-meta.mjs';
import * as N from './fixtures-nf.mjs';
import * as DC from './fixtures-dc.mjs';

const plain = v => JSON.parse(JSON.stringify(v)), eq = (a, b, m) => assert.deepEqual(plain(a), plain(b), m), src = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
export async function run({ ok }) {
  /* ---------- Partage d'Android : ce que le script hors ligne garde ---------- */
  const SW = src('sw.js');
  async function share(files) {
    const boxes = new Map(), on = {}, c = { URL, Set, Promise, Error, Date, String, encodeURIComponent, Request, Response: class extends Response { static redirect(u, s) { return { status: s, location: u }; } }, fetch: async () => { throw new Error('aucune demande au réseau'); },
      caches: { open: async k => { if (!boxes.has(k)) boxes.set(k, new Map()); return { put: async (u, r) => { boxes.get(k).set(u, r); } }; }, keys: async () => [...boxes.keys()], delete: async k => boxes.delete(k), match: async () => undefined } };
    c.self = { registration: {}, addEventListener: (t, f) => { on[t] = f; }, location: { origin: 'https://x.io', href: 'https://x.io/miroir/sw.js' } };
    vm.runInContext(SW, vm.createContext(c));
    const form = new FormData(); for (const f of files) form.append('fichiers', f);
    let p; on.fetch({ request: { method: 'POST', url: 'https://x.io/miroir/partage', formData: async () => form }, respondWith: x => { p = x; } });
    const r = await p, box = [...(boxes.get('miroir-partage') || new Map()).values()], out = [];
    for (const x of box) out.push(new File([await x.arrayBuffer()], decodeURIComponent(x.headers.get('X-Nom')), { type: x.headers.get('Content-Type') }));
    return { why: r.location.split('=')[1], files: out, names: out.map(f => f.name) };
  }
  const W = F.world({ days: 30, seed: 5 }), fl = f => new File([f.buf], f.name, { type: /\.zip$/.test(f.name) ? 'application/zip' : 'text/plain' }), txt = fl(F.txt(W.lea, 'androidFR')), zip = fl(F.zip(W.group, 'androidFR'));
  const note = new File(['L\'historique de la discussion est joint à cet e-mail sous le nom « Discussion WhatsApp avec Léa ».'], 'shared.txt', { type: 'text/plain' }), m = (name, type = '') => new File(['xx'], name, { type });
  const BULK = [m('IMG-20240312-WA0001.jpg', 'image/jpeg'), m('VID-20240312-WA0002.mp4', 'video/mp4'), m('PTT-20240312-WA0003.opus', 'audio/ogg'), m('STK-20240312-WA0004.webp', 'image/webp'), m('Devis.pdf', 'application/pdf'), m('Karim.vcf', 'text/x-vcard'), m('DOC-20240312-WA0005.txt', 'text/plain'), m('DOC-20240312-WA0006.zip', 'application/zip'), m('photo', 'image/jpeg'), m('VID-20240312-WA0007.MP4'), m('Rapport.docx'), m('appli.apk')];
  const S = { txt: await share([txt, note]), zip: await share([note, zip]), bulk: await share([...BULK, txt, note]), bulkZip: await share([...BULK, zip]), many: await share([...Array.from({ length: 120 }, (_, i) => m(`IMG-20240312-WA${String(i).padStart(4, '0')}.jpg`, 'image/jpeg')), txt]), two: await share([txt, zip]), seul: await share([note]), photo: await share([m('photo.jpg', 'image/jpeg')]), odd: await share([new File([await txt.arrayBuffer()], 'Discussion WhatsApp avec Léa'), note]), vide: await share([]) };
  ok('partage d\'Android : le texte que WhatsApp joint à la discussion (« shared.txt ») est écarté à côté d\'un vrai fichier, avant ou après lui', () => {
    eq([S.txt.why, S.txt.names], ['ok', [txt.name]]); eq(S.zip.names, [zip.name]); eq(S.two.names, [txt.name, zip.name]); eq(S.odd.names, ['Discussion WhatsApp avec Léa']); // un fichier au nom inhabituel reste un vrai fichier
  });
  ok('partage d\'Android « Avec médias » : photos, vidéos, vocaux, documents et contacts en vrac écartés à côté du .txt ou du .zip, sans jamais lui prendre sa place', () => {
    eq(S.bulk.names, [txt.name]); eq(S.bulkZip.names, [zip.name]); eq(S.many.names, [txt.name]);
  });
  ok('partage d\'Android sans rien d\'importable : rien n\'est écarté en silence, l\'import dira pourquoi il refuse', () => { eq(S.seul.names, ['shared.txt']); eq(S.photo.names, ['photo.jpg']); eq(S.vide.why, 'vide'); });
  // Jusqu'au bout, par le vrai fil d'arrière-plan : la discussion entre, aucune erreur ; et sans le tri, l'erreur rouge du vrai téléphone
  const imp = async files => { const t = thread(), r = await t.task('import', { files }); return { n: t.db.dump('wam').length, err: ((r.res && r.res.errors) || [{ err: r.error }]).map(e => e.name) }; };
  const now = await imp(S.bulk.files), before = await imp([txt, note]), alone = await imp([txt]);
  ok('partage d\'Android, jusqu\'à l\'import : la discussion entre en entier et aucun fichier n\'est signalé ; la même sélection sans le tri donnait « Fichier non reconnu »', () => { eq([now.n, now.err], [alone.n, []]); assert.ok(now.n > 50); eq(before.err, ['shared.txt']); });

  /* ---------- Initiales ---------- */
  const c = vm.createContext({}); vm.runInContext(src('kit.js') + '\n;this.initials = miroirKit.initials;', c); const ini = c.initials;
  ok('initiales : première lettre du premier et du dernier mot, accents gardés, dans toutes les écritures ; un pseudo ou un mot seul donne ses deux premiers signes', () => {
    const T = { 'Léa Martin': 'LM', 'Le\u0301a Martin': 'LM', 'Élodie Àndré': 'ÉÀ', 'E\u0301lodie': 'ÉL', 'Zoé 🌻': 'ZO', 'Jean-Pierre De La Tour': 'JT', 'Ægir ß': 'ÆS', 'Иван Петров': 'ИП', '王小明': '王小', '𝓛𝓮𝓪 𝓜𝓪𝓻𝓽𝓲𝓷': 'LM', '~ Karim': 'KA', 'test_public': 'TE', 'rob.tbn': 'RO', '+33 6 12 34 56 78': '33', 'Groupe 2024': 'GR', 'Biarritz: on y va 🌊': 'BV', '🌻': '?', '': '?', ' ': '?' };
    for (const [k, v] of Object.entries(T)) eq(ini(k), v, k);
    for (const x of [null, undefined, 0, {}, '\ud83c', '<b>"&']) assert.ok(ini(x).length >= 1 && ini(x).length <= 4 && !/[<>&"]/.test(ini(x)), String(x));
  });
  ok('initiales : une seule fabrique, dans kit.js, pour l\'appli et la démo du site', () => { for (const f of ['app.js', 'site/demo.js']) { assert.ok(src(f).includes('miroirKit.initials('), f); assert.ok(!/replace\(\/\[\^a-z0-9\]\/gi?, ''\)\.slice\(0, 2\)/.test(src(f)), f); } });

  /* ---------- Pluriels ---------- */
  const box = vm.createContext({}); vm.runInContext('var self = this;' + enSource(src) + src('i18n.js'), box); const mk = l => { box.l = l; return vm.runInContext("miroirI18n({ root: null, store: () => ({ getItem: () => l, setItem() {} }), nav: {}, en: () => self.MIROIR_EN })", box); }, FR = mk('fr'), EN = mk('en');
  ok('pluriels des conversations à relier : « 1 lien probable », « 2 liens probables », dans les deux langues ; plus aucun nombre devant un pluriel figé', () => {
    const w = (L, k) => [L.word(k, 'lien probable', 'liens probables'), L.word(k, 'reliée', 'reliées'), L.word(k, 'compte supprimé', 'comptes supprimés'), L.word(k, 'petit échange', 'petits échanges'), L.word(k, 'groupe', 'groupes')].join(', ');
    eq([w(FR, 0), w(FR, 1)], Array(2).fill('lien probable, reliée, compte supprimé, petit échange, groupe')); eq(w(FR, 2), 'liens probables, reliées, comptes supprimés, petits échanges, groupes'); eq(w(EN, 1), 'likely link, linked, deleted account, small exchange, group'); eq(w(EN, 2), 'likely links, linked, deleted accounts, small exchanges, groups');
    const app = src('app.js') + src('ig-app.js'); assert.ok(!/\$t`liens probables`|\)\} liens probables/.test(app)); eq((app.match(/'lien probable', 'liens probables'/g) || []).length, 2);
  });

  /* ---------- Registre des plateformes ---------- */
  const reg = vm.createContext({}); vm.runInContext('var self = this;' + src('plateformes.js'), reg); const PL = reg.miroirPlateformes, IDS = PL.LIST.map(p => p.id), html = src('index.html'), css = src('style.css');
  ok('registre : neuf plateformes, dans l\'ordre de l\'écran, les mêmes que le moteur ; chacune décrite en entier, sans rien en double', () => {
    eq(IDS, ['instagram', 'youtube', 'snapchat', 'tiktok', 'facebook', 'messenger', 'whatsapp', 'netflix', 'discord']); eq([...IDS].sort(), FE.platforms().map(p => p.id).sort()); eq(PL.ORDER, IDS); eq(new Set(PL.LIST.map(p => p.card)).size, 9);
    for (const p of PL.LIST) {
      for (const k of ['name', 'icon', 'file', 'how', 'start', 'stat', 'text']) assert.ok(typeof p[k] === 'string' && p[k], p.id + ' ' + k); assert.ok(p.unit.length === 2 && p.kinds.length && ['toi', 'tous'].includes(p.who) && ['toi', 'tous'].includes(p.hoursWho) && typeof p.hours === 'function', p.id);
      assert.match(p.icon, /^<svg viewBox="0 0 24 24"[^<]*>(?:<(?:rect|circle|path)[^<>]*\/>)+<\/svg>$/, p.id); assert.ok(p.files.length && p.files.every(f => html.includes(`<script src="${f}"></script>`) && SW.includes(`'./${f}'`)), p.id); assert.ok(p.native || html.indexOf(p.files[0]) < html.indexOf(p.files[1]), p.id); assert.ok(EN_FILE.test(p.files[p.files.length - 1]) && html.indexOf(p.files[p.files.length - 1]) < html.indexOf('i18n.js'), p.id);
      if (p.format) assert.ok(p.format.steps.length >= 3 && (!p.format.url || (p.format.link && /^https:\/\//.test(p.format.url))), p.id);
    }
    eq(PL.FORMATS, ['instagram', 'tiktok', 'snapchat', 'facebook', 'messenger', 'youtube']); const id = x => x; eq([PL.of('mastodon'), PL.names(id, ' et '), PL.names(id, ' ou ', { but: 'instagram', long: true })], [null, 'Instagram, YouTube, Snapchat, TikTok, Facebook, Messenger, WhatsApp, Netflix et Discord', 'YouTube et YouTube Music, Snapchat, TikTok, Facebook, Messenger, WhatsApp, Netflix ou Discord']);
  });
  ok('registre : teintes du thème sombre, lisibles sur leur fond et sur le noir (4,5 au moins) ; chaque habillage a les siennes', () => {
    const lum = h => { const [r, g, b] = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(v => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; }, ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
    for (const p of PL.LIST) { assert.ok(ratio(p.tone[0], p.tone[1]) >= 4.5 && ratio(p.tone[0], '#000000') >= 4.5, `${p.id} ${ratio(p.tone[0], p.tone[1])}`); for (const v of ['p', 'r', 't']) eq([p.id, v, (css.match(new RegExp(`--${v}-${p.id}:`, 'g')) || []).length], [p.id, v, 3]); assert.ok(css.includes(`[data-plat="${p.id}"], .p-${p.id} {`), p.id); }
  });
  ok('registre : plus aucune liste de plateformes dans l\'appli, le geste, les images et les pièces communes', () => {
    for (const f of ['app.js', 'ig-app.js', 'geste.js', 'cards.js', 'kit.js', 'secrets.js', 'eggs.js']) src(f).split('\n').forEach((l, i) => { const k = IDS.filter(x => new RegExp(`['"\`]${x}['"\`]|\\b${x}: ?['"\`{[]`).test(l)); assert.ok(k.length < 2, `${f}:${i + 1} ${k.join()}`); });
    for (const f of ['yt', 'snap', 'tt', 'fb', 'ms', 'wa', 'nf', 'dc']) { const r = src(f + '-app.js').match(/\n  return \{ id: '[\s\S]*?\n\}/)[0]; for (const k of PL.UI) assert.ok(new RegExp(`[{ ]${k}\\b`).test(r), `${f}-app.js : ${k}`); }
  });
  // Lecture au format commun, face à un second comptage fait ici sur les lignes de la base
  const all = thread(), ri = await all.import([exportA(), exportB(), ...ytTakeout().parts, snapExports().exp1, tiktokExport1(), metaUnified(), N.archive(N.household({ from: N.U(2025, 9, 1), scale: 0.4 })), ...F.phone(F.world({ days: 90 })), DC.archive(DC.world())]), none = thread(); await none.import([tiktokExport1()]);
  const EN2 = Object.assign(Object.create(FE), { getAll: async (d, s) => d.dump(s), kvGet: async (d, k) => (d.dump('kv').find(r => r.k === k) || {}).v }), R = {}; for (const id of IDS) R[id] = await PL.read(EN2, all.db, id); const lone = {}; for (const id of IDS) lone[id] = await PL.read(EN2, none.db, id);
  const day = tm => { const d = new Date(tm); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }, tally = L => { const o = { n: L.length, days: {}, months: {}, years: {}, hours: new Array(24).fill(0) }; for (const tm of L) { const k = day(tm); for (const [T, x] of [[o.days, k], [o.months, k.slice(0, 7)], [o.years, k.slice(0, 4)]]) T[x] = (T[x] || 0) + 1; o.hours[new Date(tm).getHours()]++; } return o; }, sorted = o => Object.entries(o).sort();
  ok('lecture au format commun : frise au mois, au jour et à l\'année, horloge de 24 heures ; mêmes nombres que les lignes de la base, recomptées à part', () => {
    assert.ok(!ri.error, ri.error); const sum = o => Object.values(o).reduce((a, b) => a + b, 0), D = s => all.db.dump(s);
    const want = { youtube: tally(D('ytw').filter(r => !r.ad).map(r => r.tm)), discord: tally(D('dcm').map(r => r.tm)), whatsapp: tally(D('wam').filter(r => !['systeme', 'appel'].includes(r.k)).map(r => r.tm)), tiktok: tally([...D('tta').filter(r => !['V', 'O'].includes(r.k)).map(r => r.tm), ...D('ttm').filter(r => /^robin/i.test(r.f || '')).map(r => r.tm)]), snapchat: tally([...D('scs'), ...D('scm').filter(r => !['X', 'E', 'Z', 'C'].includes(r.t))].map(r => r.tm)) };
    for (const id of Object.keys(want)) { const w = want[id], r = R[id]; eq([id, r.n, r.clock.n], [id, w.n, w.n]); eq(sorted(r.days), sorted(w.days), id); eq(sorted(r.months), sorted(w.months), id); eq(sorted(r.years), sorted(w.years), id); eq(r.clock.hours, w.hours, id); }
    for (const [id, r] of Object.entries(R)) { eq([id, r.id, r.clock.hours.length, sum(r.months), sum(r.years)], [id, id, 24, r.n, r.n]); assert.ok(r.n > 0 && r.clock.n > 0 && r.from <= r.to && r.from, id); if (r.days) eq([id, sum(r.days)], [id, r.n]); if (r.who === r.clock.who) eq([id, r.clock.n], [id, r.n]); else assert.ok(r.clock.n < r.n, id); }
    eq(Object.keys(R).filter(id => !R[id].days), ['instagram']); eq(Object.keys(R).filter(id => !R[id].people.length), ['youtube', 'netflix']); eq(Object.keys(lone).filter(id => lone[id]), ['tiktok']);
    const X = FE.crossActivity(Object.values(R).map(r => ({ plat: r.id, months: r.months, days: r.days }))); eq(X.plats, IDS); eq(sum(Object.fromEntries(Object.entries(X.months).map(([k, v]) => [k, sum(v)]))), sum(Object.fromEntries(IDS.map(id => [id, R[id].n])))); // le croisement écrit en 5.1 l'accepte tel quel
  });
  const mot = 'glacière', found = {}; for (const id of IDS) found[id] = await PL.find(EN2, all.db, id, mot); const part = await PL.find(EN2, all.db, 'whatsapp', 'glaci', { mode: 'contains' }), no = await PL.find(EN2, none.db, 'whatsapp', mot);
  ok('recherche au format commun : le total de WhatsApp et de Messenger est celui des messages qui contiennent le mot, du plus récent au plus ancien ; sans accent, en partie, sur une plateforme vide', () => {
    const L = all.db.dump('wam').filter(r => /glacière/i.test(r.x || '')); assert.ok(L.length > 5); eq([found.whatsapp.total, part.total, no.total], [L.length, L.length, 0]); const h = found.whatsapp.hits; assert.ok(h.every((x, i) => x.kind === 'Messages' && /glaciere/.test(x.text) && (!i || h[i - 1].tm >= x.tm))); eq(h[0].tm, Math.floor(Math.max(...L.map(r => r.tm)) / 1000) * 1000); eq(found.netflix, { total: 0, hits: [] }); const m = all.db.dump('msm').filter(r => /glacière/i.test(r.x || '')).length; assert.ok(m > 0); eq(found.messenger.total, m);
  });

  /* ---------- Découpage des gros fichiers ---------- */
  const page = src('index.html'), scripts = scriptsOf(page), tongues = scripts.filter(f => EN_FILE.test(f)), code = scripts.filter(f => !EN_FILE.test(f));
  ok('textes anglais : un fichier par plateforme, tous avant i18n.js ; une phrase dite par une seule plateforme est dans le sien, une phrase partagée est au socle', () => {
    const PRE = PL.LIST.map(p => p.files.find(f => EN_FILE.test(f)).slice(3, -3)), part = f => PRE.find(x => f.startsWith(x + '-')) || (/^(eggs|secrets)\.js$/.test(f) ? 'secrets' : 'socle'), who = new Map(), home = new Map(), bad = [];
    for (const f of ['index.html', ...code]) for (const k of f === 'index.html' ? pageKeys(page) : keysOf(src(f)).keys()) who.set(k, (who.get(k) || new Set()).add(f));
    for (const f of tongues) { const b = vm.createContext({}); vm.runInContext('var self = this; self.MIROIR_EN = {};' + src(f), b); for (const [sec, o] of Object.entries(b.MIROIR_EN)) for (const k of Object.keys(o)) { if (home.has(k)) bad.push('deux fois : ' + k); home.set(k, [f, sec]); } }
    for (const [k, w] of who) {
      const ps = [...new Set([...w].map(part))], [f, sec] = home.get(k) || [], engine = /^(?:engine|lecture)\.js$/.test(sec);
      const want = ps.length === 1 && ps[0] !== 'socle' ? `en-${ps[0]}.js` : engine ? 'en-moteur.js' : 'en.js';
      if (f !== want || !(w.has(sec) || (/^plusieurs plateformes/.test(sec) && ![...w].some(x => part(x) === 'socle')))) bad.push(`${f} › ${sec} : ${k} (${[...w].join()})`);
    }
    eq(bad, []); eq(tongues.length, PL.LIST.length + 3); assert.ok(scripts.indexOf('i18n.js') > scripts.indexOf(tongues[tongues.length - 1])); eq(readdirSync(new URL('..', import.meta.url)).filter(f => EN_FILE.test(f)).sort(), [...tongues].sort());
  });
  ok('découpage : aucun script de plus de 260 Ko ; chacun porte son numéro de version, que le script hors ligne compare', () => {
    const V = src('sw.js').match(/miroir-(\d+\.\d+\.\d+)/)[1], SANS = ['theme.js', 'i18n.js', 'lexique.js', 'qr.js', 'eggs.js'];
    for (const f of scripts) assert.ok(Buffer.byteLength(src(f)) < 260e3, `${f} ${Buffer.byteLength(src(f))}`);
    eq(scripts.filter(f => (src(f).match(/VERSION = '(\d+\.\d+\.\d+)'/) || [])[1] !== V).sort(), SANS.sort());
  });
  ok('lecteurs communs : lecture.js ne prend rien hors de ses deux arguments ; le fil d\'arrière-plan le reçoit en texte, avec les modules ; sans lui, le moteur donne son numéro et rien d\'autre', () => {
    const text = vm.runInNewContext(src('lecture.js') + ';miroirLecture.toString()'), L = vm.runInNewContext('(' + text + ')', { TextDecoder, TextDecoderStream, TransformStream, DecompressionStream, Response, Blob })({ $t: FR.$t, $k: FR.$k }, j => j);
    const all = src('engine.js').match(/ {2}const \{([^{}]*)\} = LIRE\(LG, recordsOf\);/)[1].split(',').map(x => x.trim()); eq(Object.keys(L), all); assert.ok(all.every(k => L[k] !== undefined), all.join());
    const box = vm.createContext({}); vm.runInContext('var self = this;' + src('yt-engine.js') + src('lecture.js'), box); eq(vm.runInContext('MIROIR_MODULES.map(f => f.name)', box), ['miroirLecture', 'youtubeEngine']);
    const lone = vm.createContext({}); vm.runInContext(src('engine.js'), lone); eq(vm.runInContext('engineMain([])', lone), { VERSION: src('sw.js').match(/miroir-(\d+\.\d+\.\d+)/)[1] }); // fichiers de deux versions mélangés : il se présente, et l'appli se répare
  });
  ok('Instagram : tout ce que l\'appli demande à ig-app.js, il le rend, et rien de plus', () => {
    const out = src('ig-app.js').match(/\n {2}return \{\n([^{}]*)\n {2}\};\n\}\ninstagramUI/)[1].split(',').map(x => x.trim()).filter(Boolean), used = [...new Set([...src('app.js').matchAll(/\bIG\.(\w+)/g)].map(m => m[1]))];
    eq(used.sort(), out.sort());
  });

  /* ---------- Guide et sauvegarde figée ---------- */
  ok('guide d\'export : une marge basse sous la dernière note, plus haute que la barre qui la suit de près', () => { const p = src('style.css').match(/#guide \.g-body \{ padding-bottom: (\d+)px; \}/); assert.ok(p && +p[1] >= 48); });
  const f = new File([readFileSync(new URL('sauvegardes/miroir-5.7.0.miroir', import.meta.url))], 'x.miroir'), t = thread(); let q = null; const r = await t.task('restore', { file: f, password: '' }, { restore: x => { q = x; return true; } });
  ok('sauvegarde figée 5.7.0 : les huit plateformes, trois discussions WhatsApp comprises, reviennent sans rien perdre', () => { assert.ok(!r.error, r.error); eq([r.res.records, r.res.fixed, r.res.dropped, q.odd], [2346, 0, 0, 0]); eq(q.plats.filter(p => p.inFile).length, 8); eq([t.db.dump('wac').length, t.db.dump('wam').length], [3, 371]); eq(readdirSync(new URL('sauvegardes/', import.meta.url)).length, 23); });
}
if (process.argv[1] && process.argv[1].endsWith('unit-571.mjs')) { let n = 0; await run({ ok: (name, fn) => { fn(); n++; console.log('ok', name); }, E: FE }); console.log(`\n${n} groupes de tests réussis`); }
