// Tests unitaires de la 5.7.1 : tri des fichiers partagés par Android, initiales, pluriels, sauvegarde 5.7.0. Lancé par tests/unit.mjs, ou seul :
// node tests/unit-571.mjs.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import vm from 'node:vm';
import * as F from './fixtures-wa.mjs';
import { thread, E as FE } from './fil.mjs';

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
  const box = vm.createContext({}); vm.runInContext('var self = this;' + src('en.js') + src('i18n.js'), box); const mk = l => { box.l = l; return vm.runInContext("miroirI18n({ root: null, store: () => ({ getItem: () => l, setItem() {} }), nav: {}, en: () => self.MIROIR_EN })", box); }, FR = mk('fr'), EN = mk('en');
  ok('pluriels des conversations à relier : « 1 lien probable », « 2 liens probables », dans les deux langues ; plus aucun nombre devant un pluriel figé', () => {
    const w = (L, k) => [L.word(k, 'lien probable', 'liens probables'), L.word(k, 'reliée', 'reliées'), L.word(k, 'compte supprimé', 'comptes supprimés'), L.word(k, 'petit échange', 'petits échanges'), L.word(k, 'groupe', 'groupes')].join(', ');
    eq([w(FR, 0), w(FR, 1)], Array(2).fill('lien probable, reliée, compte supprimé, petit échange, groupe')); eq(w(FR, 2), 'liens probables, reliées, comptes supprimés, petits échanges, groupes'); eq(w(EN, 1), 'likely link, linked, deleted account, small exchange, group'); eq(w(EN, 2), 'likely links, linked, deleted accounts, small exchanges, groups');
    const app = src('app.js'); assert.ok(!/\$t`liens probables`|\)\} liens probables/.test(app)); eq((app.match(/'lien probable', 'liens probables'/g) || []).length, 2);
  });

  /* ---------- Guide et sauvegarde figée ---------- */
  ok('guide d\'export : une marge basse sous la dernière note, plus haute que la barre qui la suit de près', () => { const p = src('style.css').match(/#guide \.g-body \{ padding-bottom: (\d+)px; \}/); assert.ok(p && +p[1] >= 48); });
  const f = new File([readFileSync(new URL('sauvegardes/miroir-5.7.0.miroir', import.meta.url))], 'x.miroir'), t = thread(); let q = null; const r = await t.task('restore', { file: f, password: '' }, { restore: x => { q = x; return true; } });
  ok('sauvegarde figée 5.7.0 : les huit plateformes, trois discussions WhatsApp comprises, reviennent sans rien perdre', () => { assert.ok(!r.error, r.error); eq([r.res.records, r.res.fixed, r.res.dropped, q.odd], [2346, 0, 0, 0]); eq(q.plats.filter(p => p.inFile).length, 8); eq([t.db.dump('wac').length, t.db.dump('wam').length], [3, 371]); eq(readdirSync(new URL('sauvegardes/', import.meta.url)).length, 22); });
}
if (process.argv[1] && process.argv[1].endsWith('unit-571.mjs')) { let n = 0; await run({ ok: (name, fn) => { fn(); n++; console.log('ok', name); }, E: FE }); console.log(`\n${n} groupes de tests réussis`); }
