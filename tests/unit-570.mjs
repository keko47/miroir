// Tests unitaires de la 5.7.0 : module WhatsApp (lecture des formats, médias sans les ouvrir, fusion, « Qui es-tu ? », statistiques). Lancé par
// tests/unit.mjs, ou seul : node tests/unit-570.mjs. Discussions : tests/fixtures-wa.mjs.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import * as F from './fixtures-wa.mjs';
import { thread, file, moi, E as FE, STORES } from './fil.mjs';
import { makeZip } from './zip.mjs';
import { exportA } from './fixtures.mjs';
import { ytTakeout } from './fixtures-yt.mjs';
import { snapExports } from './fixtures-snap.mjs';
import { tiktokExport1 } from './fixtures-tt.mjs';
import { metaUnified } from './fixtures-meta.mjs';

const plain = v => JSON.parse(JSON.stringify(v, (k, x) => (k === 'at' ? 0 : x))), eq = (a, b, m) => assert.deepEqual(plain(a), plain(b), m);
const { ME, LEA, THEO, ZOE, NUM, GROUP, L, NN, NB } = F, at = F.at, W = F.world(), SMALL = F.world({ days: 40, seed: 5 });
export async function run({ ok, E = FE }) {
  const Wa = E.MODULES.whatsapp.api, wam = t => t.db.dump('wam'), agg = (t, c = '*') => { const r = t.db.dump('kv').find(x => x.k === 'waagg|' + c); return r && r.v; }, conv = (t, i = 0) => t.db.dump('wac')[i];
  const imp = async (files, a, t = thread()) => { const r = await t.import(files, a); return { t, r: r.res || r, m: r.res && (r.res.mods || [])[0], e: ((r.res && r.res.errors) || [{ err: r.error }]).map(x => x.err).join(' | '), q: (t.asked.filter(x => x.kind === 'moi').pop() || {}).list }; };
  const read = text => { const R = Wa.reader(); for (let i = 0; i < text.length; i += 777) R.push(text.slice(i, i + 777)); return Wa.digest(R.end()); }, day = tm => { const d = new Date(tm); return [d.getFullYear(), d.getMonth() + 1, d.getDate(), d.getHours(), d.getMinutes(), d.getSeconds()].join(' '); };

  /* ---------- Lignes et dates ---------- */
  ok('lignes datées : Android et iPhone, 24 h et 12 h, français, anglais, ISO, points, « 14 h 05 », marques invisibles et espaces insécables', () => {
    const T = { '12/03/2024, 14:05 - Léa: a': '2024 3 12 14 5 0', '12/03/2024 à 14:05 - Léa: a': '2024 3 12 14 5 0', [`3/13/24, 2:05${NN}PM - Léa: a`]: '2024 3 13 14 5 0', '3/13/24, 12:05 AM - Léa: a': '2024 3 13 0 5 0', [`13/03/2024, 2:05${NB}p.m. - Léa: a`]: '2024 3 13 14 5 0', '2024-03-12, 14:05 - Léa: a': '2024 3 12 14 5 0', '2024-03-12 14 h 05 - Léa: a': '2024 3 12 14 5 0', '13.03.24, 14:05 - Léa: a': '2024 3 13 14 5 0',
      '[12/03/2024 14:05:33] Léa: a': '2024 3 12 14 5 33', [`${L}[12/03/2024, 14:05:33] Léa: a`]: '2024 3 12 14 5 33', [`[3/13/24, 2:05:33${NN}PM] Léa: a`]: '2024 3 13 14 5 33', '[2024-03-12, 14:05:33] Léa: a': '2024 3 12 14 5 33', [`\ufeff${F.R}${L}[13/03/2024, 14:05:33] Léa: a`]: '2024 3 13 14 5 33', '1/3/2024, 14:05 - Léa: a': '2024 3 1 14 5 0' };
    for (const [l, want] of Object.entries(T)) { const D = read(l); eq([l, D.M.map(r => [day(r.tm), r.f, r.x])], [l, [[want, 'Léa', 'a']]]); }
    for (const l of ['12/03 14:05 - Léa: a', '[12/03 14:05] Léa: a', '12/03/2024 réunion avec Léa', '1. Pain', '[ ] fait', '14:05 - Léa: a', '123/03/2024, 14:05 - Léa: a', '[12/03/2024 14:05:33 Léa: a', '12/03/2024, 14:05 Léa: a', '12/03/2024 14:05:33] Léa', '']) eq([l, Wa.headOf(l)], [l, null]);
  });
  ok('jour ou mois d\'abord : tranché par un jour après le 12, sinon par l\'ordre du temps ; sinon le doute est dit', () => {
    const o = (...D) => { const x = read(D.map(d => `${d}, 14:05 - Léa: a`).join('\n')); return [x.order, x.sure, x.undated]; };
    eq([o('05/03/2024', '25/03/2024'), o('3/5/24', '3/25/24'), o('01/02/2024', '02/02/2024', '01/03/2024'), o('2/1/2024', '2/2/2024', '3/1/2024'), o('2024-03-05'), o('04/04/2024'), o('05/03/2024')], [['dmy', true, 0], ['mdy', true, 0], ['dmy', true, 0], ['mdy', true, 0], ['ymd', true, 0], ['dmy', true, 0], ['dmy', false, 0]]);
    eq(read('3/5/24, 2:05 PM - Léa: a').order, 'mdy'); eq(o('05/03/2024', '31/02/2024', '45/03/2024', '05/03/2099', '05/03/1999'), ['dmy', true, 4]); // impossibles, à venir, d'avant WhatsApp
  });
  ok('un message sur plusieurs lignes reste un message ; une date ou un bout de discussion collés dedans n\'en ouvrent pas d\'autres', () => {
    const D = read(['12/03/2024, 14:05 - Léa: un', '', 'trois', '[12/03/2024 14:06:00] Bob: recopié', '12/03/2024 - pas une heure', '12/03/2024, 14:07 - Robin: fin'].join('\r\n'));
    eq(D.M.map(r => [r.f, r.x]), [['Léa', 'un\n\ntrois\n[12/03/2024 14:06:00] Bob: recopié\n12/03/2024 - pas une heure'], ['Robin', 'fin']]);
    const two = read([...Array(40)].map((_, i) => `12/03/2024, 14:${String(i % 60).padStart(2, '0')} - Léa: a${i}`).join('\n') + '\n' + [...Array(40)].map((_, i) => `[13/03/2024 14:${String(i % 60).padStart(2, '0')}:00] Léa: b${i}`).join('\n')); eq(two.M.length, 80); // deux vrais exports mis bout à bout
  });
  ok('expéditeurs : nom, numéro, émoji, deux-points dans le nom ; une annonce de WhatsApp n\'est de personne, même avec un deux-points dedans', () => {
    const D = read(['12/03/2024, 14:00 - Vous avez créé le groupe "Sport: mardi"', '12/03/2024, 14:01 - Léa a changé le nom du groupe de "A: B" à "Sport: mardi"', '12/03/2024, 14:02 - Boulot: Marc: salut', '12/03/2024, 14:03 - Boulot: Marc: ça va', '12/03/2024, 14:04 - Boulot: Marc: oui: non', `12/03/2024, 14:05 - +33${NB}6${NB}12 34 56 78: moi`, '12/03/2024, 14:06 - Zoé 🌻: 👨‍👩‍👧 et toi', '12/03/2024, 14:07 - Léa:', '12/03/2024, 14:08 - Léa a quitté le groupe'].join('\n'));
    eq(D.M.map(r => [r.k, r.f, r.x || '']), [['systeme', '', 'Vous avez créé le groupe "Sport: mardi"'], ['systeme', '', 'Léa a changé le nom du groupe de "A: B" à "Sport: mardi"'], ['texte', 'Boulot: Marc', 'salut'], ['texte', 'Boulot: Marc', 'ça va'], ['texte', 'Boulot: Marc', 'oui: non'], ['texte', '+33 6 12 34 56 78', 'moi'], ['texte', 'Zoé 🌻', '👨‍👩‍👧 et toi'], ['autre', 'Léa', ''], ['systeme', '', 'Léa a quitté le groupe']]);
    eq([D.group, D.title], [true, 'Sport: mardi']); const P = read('12/03/2024, 14:00 - Les messages et les appels sont chiffrés de bout en bout.\n12/03/2024, 14:01 - Léa: a\n12/03/2024, 14:02 - Robin: b'); eq([P.group, P.names.size], [false, 2]);
  });

  /* ---------- Contenus ---------- */
  ok('pièces jointes, médias omis, messages modifiés ou supprimés, appels, positions, sondages : chacun son genre, en français et en anglais ; la légende reste', () => {
    const A = (s, who = true) => { const { k, x, e, u, v, z, own, l } = Wa.readBody(s, false, who); return [k, x || '', [e && 'e', u && 'u', v && 'v', z && 'z', own && 'own', l].filter(Boolean).join()]; }, I = s => { const { k, x, e, u, v, z, own } = Wa.readBody(s, true, true); return [k, x || '', [e && 'e', u && 'u', v && 'v', z && 'z', own && 'own'].filter(Boolean).join()]; };
    const T = { [`${L}IMG-20240312-WA0001.jpg (fichier joint)`]: ['photo', '', ''], [`${L}IMG-20240312-WA0001.jpg (file attached)\nLe chat`]: ['photo', 'Le chat', ''], [`${L}VID-20240312-WA0002.mp4 (fichier joint)`]: ['video', '', ''], [`${L}PTT-20240312-WA0003.opus (fichier joint)`]: ['vocal', '', ''], [`${L}AUD-20240312-WA0003.m4a (fichier joint)`]: ['audio', '', ''], [`${L}STK-20240312-WA0004.webp (fichier joint)`]: ['sticker', '', ''], [`${L}DOC-20240312-WA0005.pdf (fichier joint)\nFacture mars.pdf`]: ['doc', '', ''], [`${L}DOC-20240312-WA0005.pdf (fichier joint)\nÀ signer avant lundi`]: ['doc', 'À signer avant lundi', ''], [`${L}Facture mars.pdf (fichier joint)\nFacture mars`]: ['doc', '', ''], [`${L}Docteur Truc.vcf (fichier joint)`]: ['contact', '', ''],
      '<Médias omis>': ['omis', '', 'z'], '<Media omitted>': ['omis', '', 'z'], '<Médias omis>\nLe chat': ['omis', 'Le chat', 'z'], '<Voice message omitted>': ['vocal', '', 'z'], null: ['omis', '', 'z'], '<Vidéo à vue unique omise>': ['video', '', 'z'],
      'Salut <Ce message a été modifié>': ['texte', 'Salut', 'e'], [`Hi ${L}<This message was edited>`]: ['texte', 'Hi', 'e'], 'Vous avez supprimé ce message': ['retire', '', 'u,own'], 'You deleted this message': ['retire', '', 'u,own'], 'Ce message a été supprimé': ['retire', '', 'u'], 'This message was deleted': ['retire', '', 'u'], 'Ce message a été supprimé par l\'admin Léa': ['retire', '', 'u'],
      'Appel vocal manqué': ['appel', '', 'v'], 'Missed video call': ['appel', '', 'v'], 'position : https://maps.google.com/?q=43.1,-1.5': ['lieu', '', ''], 'Location: https://maps.google.com/?q=43.1,-1.5': ['lieu', '', ''], 'https://maps.app.goo.gl/abc': ['lieu', '', ''], 'position en direct partagée': ['lieu', '', ''], 'SONDAGE :\nOn mange où ?\nOPTION : Ici (2 votes)': ['sondage', 'On mange où ?', ''], 'https://www.example.org/a?b=c': ['lien', '', 'example.org'], 'Viens https://maps.app.goo.gl/abc vite': ['texte', 'Viens [position] vite', ''],
      'Tu as vu le message supprimé ?': ['texte', 'Tu as vu le message supprimé ?', ''], 'Appel vidéo ce soir ?': ['texte', 'Appel vidéo ce soir ?', ''], 'appel vidéo': ['texte', 'appel vidéo', ''], '<3': ['texte', '<3', ''], '<b>omis</b>': ['texte', '<b>omis</b>', ''], 'Ce message a été supprimé, je crois': ['texte', 'Ce message a été supprimé, je crois', ''], 'J\'ai un fichier joint': ['texte', 'J\'ai un fichier joint', ''], '': ['autre', '', ''] };
    for (const [s, w] of Object.entries(T)) eq([s, A(s)], [s, w]);
    const TI = { [`${L}<pièce jointe : 00000012-PHOTO-2024-03-12-14-05-33.jpg>`]: ['photo', '', ''], [`${L}<attached: 00000012-AUDIO-2024-03-12-14-05-33.opus>`]: ['vocal', '', ''], [`Le chat ${L}<attached: 00000012-PHOTO-2024-03-12-14-05-33.jpg>`]: ['photo', 'Le chat', ''], [`Facture.pdf • ${L}3 pages ${L}<pièce jointe : 00000023-Facture.pdf>`]: ['doc', '', ''], [`${L}image absente`]: ['photo', '', 'z'], [`${L}video omitted`]: ['video', '', 'z'], [`${L}audio omis`]: ['vocal', '', 'z'], [`${L}sticker omitted`]: ['sticker', '', 'z'], [`${L}GIF retiré`]: ['gif', '', 'z'], [`Facture.pdf • ${L}3 pages ${L}document manquant`]: ['doc', '', 'z'], [`${L}Contact card omitted`]: ['contact', '', 'z'],
      [`${L}Vous avez supprimé ce message.`]: ['retire', '', 'u,own'], [`${L}Appel vocal, ${L}12 min`]: ['appel', '', ''], [`${L}Vous avez épinglé un message`]: ['systeme', 'Vous avez épinglé un message', ''], [`${L}+33 6 12 34 56 78`]: ['texte', '+33 6 12 34 56 78', ''], 'null': ['texte', 'null', ''], 'Une image absente ?': ['texte', 'Une image absente ?', ''] };
    for (const [s, w] of Object.entries(TI)) eq([s, I(s)], [s, w]);
    eq(['j\'ai c\'est-à-dire', 'un https://x.org/a-b deux', '👍😂', 'l’été 2024 !', '- - -', ''].map(Wa.countWords), [2, 2, 0, 2, 0, 0]);
  });
  ok('noms de fichiers : la discussion s\'y lit, en français comme en anglais, d\'Android comme d\'iPhone, copies et téléchargements compris', () => {
    const T = { 'Discussion WhatsApp avec Léa Martin.txt': 'Léa Martin', 'WhatsApp Chat with Léa Martin.txt': 'Léa Martin', 'WhatsApp Chat - Biarritz 🌊.zip': 'Biarritz 🌊', 'Discussion WhatsApp avec +33 6 12 34 56 78 (2).txt': '+33 6 12 34 56 78', 'Discussion_WhatsApp_avec_Léa_Martin.txt': 'Léa Martin', 'Discussion WhatsApp - Léa.zip': 'Léa', '_chat.txt': '', 'notes.txt': '', 'WhatsApp.zip': '', 'dossier/WhatsApp Chat with Bob.txt': 'Bob' };
    for (const [n, w] of Object.entries(T)) eq([n, Wa.titleOf(n), Wa.titleOf(n.normalize('NFD'))], [n, w, w]);
  });

  /* ---------- Le même monde dans tous les formats ----------
   * Recompté ici, d'une autre façon que le moteur : à partir des évènements, pas du fichier. */
  const NAMEK = { modif: 'texte', texte: 'texte' }, words = x => x.split(/\s+/).filter(w => /[\p{L}\p{N}]/u.test(w)).length;
  const truth = (C, sec) => { const R = C.L.filter(e => e.who && e.k !== 'sys'), T = { n: R.length, hours: Array(24).fill(0), who: {}, months: {}, days: new Set(), k: {}, w: 0, ed: 0, ret: 0, sys: C.L.filter(e => e.k === 'sys').length };
    let prev = null; for (const e of R) { const d = new Date(e.tm), k = NAMEK[e.k] || e.k, p = T.who[e.who] || (T.who[e.who] = { n: 0, w: 0, init: 0, rt: [] }), tm = sec ? e.tm : Math.floor(e.tm / 60000) * 60000; T.hours[d.getHours()]++; p.n++; if (k === 'texte') { p.w += words(e.x); T.w += words(e.x); } T.k[k] = (T.k[k] || 0) + 1; if (e.k === 'modif') T.ed++; if (e.k === 'retire') T.ret++; T.days.add(d.toDateString()); if (prev && tm - prev.tm >= 8 * 3600e3) p.init++; else if (prev && prev.who !== e.who) p.rt.push(tm - prev.tm); prev = { tm, who: e.who }; }
    const med = a => { if (!a.length) return null; const s = a.slice().sort((x, y) => x - y), h = s.length >> 1; return s.length % 2 ? s[h] : Math.round((s[h - 1] + s[h]) / 2); };
    return { n: T.n, sys: T.sys, hours: T.hours, days: T.days.size, k: T.k, w: T.w, ed: T.ed, ret: T.ret, who: Object.entries(T.who).map(([f, p]) => [f, p.n, p.w, p.init, med(p.rt)]).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)) }; };
  const seen = g => { const k = {}; for (const T of [g.me, g.th]) for (const [x, v] of Object.entries(T.k)) k[x] = (k[x] || 0) + v; return { n: g.n, sys: g.sys, hours: g.hours, days: Object.keys(g.days).length, k: Object.fromEntries(Object.entries(k).sort()), w: g.me.w + g.th.w, ed: g.me.ed + g.th.ed, ret: g.me.ret + g.th.ret, who: g.who.map(p => [p.f, p.n, p.w, p.init, p.rt]) }; };
  const got = {}; for (const f of Object.keys(F.FMT)) for (const k of ['group', 'lea', 'num']) got[f + ' ' + k] = await imp([F.zip(W[k], f)]);
  const crlf = await imp([F.txt(W.group, 'androidFR', { crlf: true, bom: true, media: 'joint', marks: false })]);
  ok(`onze formats, trois discussions : ${Object.values(W).reduce((t, c) => t + c.L.length, 0)} messages relus à l'identique ; mots, participants, relances, délais et horloge recomptés autrement`, () => {
    for (const [id, { m, e, t, q }] of Object.entries(got)) { const [f, k] = id.split(' '), C = W[k], w = truth(C, F.FMT[f].ios), g = agg(t, conv(t).c); w.k = Object.fromEntries(Object.entries(w.k).sort()); assert.ok(m, id + ' ' + e); eq([id, m.errors, m.undated, m.lost], [id, [], 0, 0]); eq(seen(g), w, id); eq([id, conv(t).t, conv(t).g, conv(t).me, q[0].doubt], [id, C.title, C.g || 0, ME, '']); eq([m.media, m.mediaSize], [C.L.filter(e2 => /^(photo|video|vocal|sticker|doc|contact)$/.test(e2.k)).length, 40 * m.media], id); }
    eq(seen(agg(crlf.t, conv(crlf.t).c)), seen(agg(got['androidFR group'].t, conv(got['androidFR group'].t).c)));
  });
  ok('jamais dans la base : positions, fiches de contact, noms de documents, options de sondage, adresse complète d\'un lien, caractères invisibles', () => {
    for (const [id, { t }] of Object.entries(got)) { const s = JSON.stringify(t.db.all()); for (const [k, v] of Object.entries(F.SECRETS)) assert.ok(!s.includes(v), `${id} : ${k}`); assert.ok(!/[\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff]/.test(s), id); assert.ok(!/fichier joint|pièce jointe|omis>|omitted|IMG-2024|a été modifié/.test(JSON.stringify(wam(t))), id); }
    assert.ok(wam(got['iphoneUS group'].t).some(r => r.l === 'example.org'));
  });

  /* ---------- ZIP lourd ---------- */
  const H = F.heavy(W.group, 'androidFR', [60e6, 45e6, 30e6, 5e6]), z = { file: H.file, name: H.file.name, size: H.size, entries: await E.readZipIndex(H.file) }, chat = Wa.chatsOf(z)[0], D = await Wa.readChat(z, chat), M = Wa.mediaOf(z, chat);
  ok(`ZIP de ${Math.round(H.size / 1e6)} Mo : seuls le sommaire et le texte sont lus, aucun octet de média ; les médias sont comptés et pesés d'après le sommaire`, () => {
    assert.ok(H.size > 139e6); eq([D.M.length, M.n, M.size, M.by], [W.group.L.length, 4, 140e6, { video: [4, 140e6] }]);
    const [a, b] = H.medias, deep = H.reads.filter(([x, y]) => y > a && x < b && !(x >= b - 70000)); eq(deep, []); // la fin du fichier (sommaire) commence par 64 Ko lus d'un bloc
    assert.ok(H.reads.reduce((t, [x, y]) => t + y - x, 0) < 4 * H.textSize + 200000, 'trop d\'octets lus');
  });

  /* ---------- Fusion ---------- */
  const noid = t => wam(t).map(({ c, ...r }) => r); // l'identifiant d'une discussion vient de son premier export
  const count = t => [wam(t).length, t.db.dump('wac').length], cut = (C, a, b) => ({ ...C, L: C.L.slice(a, b) }), N = C => C.L.length, state = t => plain([wam(t), t.db.dump('wac').map(c => ({ ...c, med: 0 }))]);
  const one = async (...steps) => { const t = thread(); let last; for (const s of steps) last = await imp([].concat(s), undefined, t); return last; };
  const same = await one(F.txt(W.group, 'androidFR'), F.txt(W.group, 'androidFR')), grow = await one(F.txt(cut(W.group, 0, 900), 'androidFR'), F.txt(W.group, 'androidFR')), chop = await one(F.txt(cut(W.group, 0, 900), 'androidFR'), F.txt(cut(W.group, 700), 'androidFR')), back = await one(F.txt(cut(W.group, 700), 'androidFR'), F.txt(cut(W.group, 0, 900), 'androidFR')), whole = await one(F.txt(W.group, 'androidFR'));
  ok('cumul : le même export deux fois n\'ajoute rien et n\'écrit rien ; un export plus long n\'ajoute que la suite ; deux exports coupés se recollent, dans les deux sens', () => {
    eq([same.m.added, same.m.known], [0, whole.m.added]); eq(state(same.t), state(whole.t)); eq(grow.m.added, whole.m.added - (await0(grow))); eq(state(grow.t), state(whole.t)); eq(count(chop.t), [N(W.group), 1]); for (const x of [chop, back]) eq(noid(x.t), noid(whole.t)); eq(back.m.older, true); eq(same.m.older, false);
  });
  function await0(x) { return x.t.db.dump('waacc')[0].imports[0].added; }
  const media = await one(F.txt(W.group, 'androidFR'), F.zip(W.group, 'androidFR')), mediaR = await one(F.zip(W.group, 'androidFR'), F.txt(W.group, 'androidFR')), lang = await one(F.zip(W.group, 'androidFR'), F.zip(W.group, 'androidUS')), phone2 = await one(F.zip(W.group, 'androidFR'), F.zip(W.group, 'iphoneFR')), phone1 = await one(F.zip(W.group, 'iphoneUS'), F.zip(W.group, 'androidUS'));
  ok('sans médias puis avec, français puis anglais, Android puis iPhone : aucun doublon, et ce qui manquait est complété', () => {
    for (const [k, x] of Object.entries({ media, mediaR, lang, phone2, phone1 })) eq([k, x.m.added, count(x.t)], [k, 0, [N(W.group), 1]]);
    const K = t => wam(t).reduce((o, r) => { o[r.k] = (o[r.k] || 0) + 1; return o; }, {}); eq(K(media.t), K(got['androidFR group'].t)); eq(K(mediaR.t), K(got['androidFR group'].t)); assert.ok(media.m.better >= 190); assert.ok(!wam(media.t).some(r => r.k === 'omis')); assert.ok(wam(phone2.t).filter(r => r.tm % 60000).length > 1000, 'les secondes de l\'iPhone précisent les minutes d\'Android');
  });
  const ren = await one(F.txt(cut(W.group, 0, 900), 'androidFR'), F.txt(W.group, 'androidFR', { names: { [NUM]: 'Karim' } })), renB = await one(F.txt(W.group, 'androidFR', { names: { [NUM]: 'Karim' } }), F.txt(cut(W.group, 0, 900), 'androidFR')), meN = await one(F.txt(cut(W.lea, 0, 300), 'androidFR'), F.txt(cut(W.lea, 300), 'androidFR', { names: { [ME]: 'Robin T.' } }));
  ok('contact renommé, ou numéro enregistré depuis : reconnu à ses messages, une seule personne sous son dernier nom ; toi compris, même sans recouvrement', () => {
    for (const x of [ren, renB]) { eq(count(x.t), [N(W.group), 1]); eq([...new Set(wam(x.t).map(r => r.f))].sort(), ['', 'Karim', LEA, ME, THEO, ZOE].sort()); eq(x.m.convs[0].renamed, [[NUM, 'Karim']]); }
    eq([count(meN.t), conv(meN.t).me, [...new Set(wam(meN.t).map(r => r.f))].sort()], [[N(W.lea), 1], 'Robin T.', ['', LEA, 'Robin T.']]);
  });
  const line = (h, who, x) => `12/03/2024, ${h} - ${who}: ${x}`, T0 = [line('14:00', LEA, 'un'), line('14:00', ME, 'deux'), line('14:00', LEA, 'trois'), line('14:01', ME, 'quatre'), line('14:02', LEA, 'cinq')], txtOf = (L0, n = 'Discussion WhatsApp avec Léa Martin.txt') => ({ name: n, buf: Buffer.from(L0.join('\n')) });
  const T1 = T0.slice(); T1[1] = line('14:00', ME, 'deux, corrigé <Ce message a été modifié>'); T1[2] = line('14:00', LEA, 'Ce message a été supprimé'); T1.push(line('14:03', ME, 'six'));
  const ed = await one(txtOf(T0), txtOf(T1)), edB = await one(txtOf(T1), txtOf(T0)), ed3 = await one(txtOf(T0), txtOf(T1), txtOf(T1), txtOf(T0));
  ok('message modifié ou supprimé entre deux exports : le même, noté comme tel ; le texte déjà connu d\'un message supprimé reste ; l\'ordre des exports ne change rien', () => {
    const want = [[LEA, 'un', 0, 0], [ME, 'deux, corrigé', 1, 0], [LEA, 'trois', 0, 1], [ME, 'quatre', 0, 0], [LEA, 'cinq', 0, 0], [ME, 'six', 0, 0]]; for (const x of [ed, edB, ed3]) eq(wam(x.t).map(r => [r.f, r.x, r.e || 0, r.u || 0]), want); const g = agg(ed.t, conv(ed.t).c); eq([g.me.ed, g.th.ret, g.n], [1, 1, 6]);
  });
  const gone = await one(txtOf(T0), txtOf([T0[0], T0[2], line('14:00', LEA, 'trois'), T0[4]])), twice = await one([F.txt(cut(W.lea, 0, 500), 'androidFR'), F.txt(W.lea, 'androidFR', { name: 'Discussion WhatsApp avec Léa Martin (1).txt' }), F.txt(W.group, 'androidFR')]);
  ok('message effacé du téléphone depuis : gardé à sa place ; deux fois le même texte dans la même minute : deux messages ; deux exports de la même discussion choisis ensemble : une seule question', () => {
    eq(wam(gone.t).map(r => r.x), ['un', 'deux', 'trois', 'trois', 'quatre', 'cinq']); eq([twice.q.length, twice.q.map(x => x.files).sort(), count(twice.t)], [2, [1, 2], [N(W.lea) + N(W.group), 2]]);
  });
  const homo = await one(txtOf(T0), txtOf(T0.map((l, i) => l.replace(/: (?=[^:]*$)/, ': autre ' + i + ' ')))), next = await one(txtOf(T0), txtOf(T0.map(l => l.replace('12/03', '14/05')))), split = thread(); await imp([txtOf(T0)], undefined, split); await imp([txtOf(T0.map(l => l.replace('12/03', '14/05')))], { moi: q => moi(q).map(a => ({ ...a, join: false })) }, split);
  ok('même nom, autre discussion : jamais mélangées si leurs messages se contredisent ; si l\'une suit l\'autre, Miroir propose de les réunir et tu décides', () => {
    eq([homo.q[0].twin, count(homo.t)], [{ title: LEA, on: false }, [10, 2]]); eq([next.q[0].twin, count(next.t)], [{ title: LEA, on: true }, [10, 1]]); eq(count(split), [10, 2]);
  });

  /* ---------- « Qui es-tu ? » ---------- */
  const no = thread(); await no.import([tiktokExport1()]); const w0 = JSON.stringify(no.db.all()), stop = await imp([F.txt(W.lea, 'androidFR'), tiktokExport1()], { moi: null }, no), mine = await imp([F.txt(W.num, 'androidFR')], { moi: q => [{ id: q.list[0].id, title: 'Le plombier', group: false, me: NUM }] }), lost = await imp([F.txt(W.num, 'androidFR')], { moi: q => [{ id: q.list[0].id, title: '', group: true, me: 'Quelqu\'un d\'autre' }] });
  const known = await one(F.txt(W.group, 'androidFR'), txtOf([line('10:00', 'Karim', 'a'), line('10:01', ME, 'b'), line('10:02', 'Nadia', 'c')], 'chat.txt')), none = await imp([txtOf([line('10:00', 'Karim', 'a'), line('10:01', 'Nadia', 'b'), line('10:02', 'Paul', 'c')], 'WhatsApp Chat with Foot.txt')]);
  ok('« Qui es-tu ? » : posée avant toute écriture, et l\'annuler annule tout l\'import ; deviné seulement avec une preuve, et c\'est ta réponse qui compte', () => {
    eq([stop.r.cancelled, JSON.stringify(no.db.all()) === w0], [true, true]); eq(got['androidFR lea'].q[0].why, 'supprime'); eq([got['androidUS num'].q[0].guess, got['androidUS num'].q[0].why], [ME, 'autre']); eq([known.q[0].guess, known.q[0].why, known.q[0].group], [ME, 'connu', true]); eq([none.q[0].guess, none.q[0].why], ['', '']);
    eq([conv(mine.t).t, conv(mine.t).me, conv(mine.t).g], ['Le plombier', NUM, 0]); eq([conv(lost.t).me, conv(lost.t).t, agg(lost.t).knows, agg(lost.t).me.n], ['', NUM, false, 0]); // un nom qui n'est pas dans la discussion : personne, plutôt qu'au hasard
  });
  const fix = thread(); await imp([F.txt(W.group, 'androidFR'), F.txt(W.lea, 'androidFR')], undefined, fix); const cg = fix.db.dump('wac').find(c => c.g).c, cl = fix.db.dump('wac').find(c => !c.g).c; await fix.task('mod', { plat: 'whatsapp', op: 'edit', c: cg, t: 'Vacances', me: LEA }); const afterEdit = [fix.db.dump('wac').find(c => c.c === cg), agg(fix, cg).who.find(p => p.me).f, fix.db.dump('waacc')[0].me]; await fix.task('mod', { plat: 'whatsapp', op: 'wipe', c: cg }); const left = [count(fix), fix.db.dump('kv').filter(r => /^wa/.test(r.k)).map(r => r.k).sort()]; await fix.task('mod', { plat: 'whatsapp', op: 'wipe' }); const empty = [count(fix), fix.db.dump('waacc').length, fix.db.dump('kv').filter(r => /^wa/.test(r.k)).length];
  ok('corriger une discussion après coup, en effacer une seule, puis tout WhatsApp', () => { eq([afterEdit[0].t, afterEdit[0].me, afterEdit[1], afterEdit[2]], ['Vacances', LEA, LEA, [LEA, ME]]); eq(left, [[N(W.lea), 1], ['waaggv|wa', 'waagg|*', 'waagg|' + cl, 'wacorpus|*'].sort()]); eq(empty, [[0, 0], 0, 0]); });

  /* ---------- Reconnaissance ---------- */
  const two = await imp([F.txt(SMALL.lea, 'androidFR'), exportA(), ytTakeout().parts[0], snapExports().exp1, tiktokExport1(), metaUnified()]), other = {}; for (const [k, f] of Object.entries({ journal: { name: 'journal.txt', buf: Buffer.from('12/03/2024 : piscine\nRien de spécial') }, vide: { name: 'Discussion WhatsApp avec Léa.txt', buf: Buffer.from('Bonjour,\nceci n\'est pas une discussion.') }, medias: { name: 'WhatsApp Chat - Léa.zip', buf: makeZip([['IMG-20240312-WA0001.jpg', Buffer.from('x')]]) }, page: { name: 'WhatsApp.html', buf: Buffer.from('<!doctype html><html><title>WhatsApp</title>') }, annonces: { name: 'Discussion WhatsApp avec Léa.txt', buf: Buffer.from('12/03/2024, 14:00 - Les messages et les appels sont chiffrés de bout en bout.\n12/03/2024, 14:01 - Vous avez bloqué ce contact') } })) other[k] = await imp([f]);
  const odd = { renomme: await imp([{ name: 'export.zip', buf: makeZip([['discussion.txt', F.write(SMALL.lea, 'androidFR').text], ['IMG-20240312-WA0001.jpg', Buffer.from('x')]]) }]), doc: await imp([{ name: 'WhatsApp Chat - Léa.zip', buf: makeZip([['_chat.txt', F.write(SMALL.lea, 'iphoneFR').text], ['00000010-notes.txt', '12/03/2024, 14:00 - Faux: message\n12/03/2024, 14:01 - Faux: message'], ['00000011-donnees.json', '{"a":1}'], ['00000012-page.html', '<html></html>']]) }]), promo: await imp([{ ...F.txt(SMALL.group, 'androidFR'), name: 'Discussion WhatsApp avec Promo-002.txt' }]), lot: await imp([{ name: 'mes discussions.zip', buf: makeZip([F.txt(SMALL.lea, 'androidFR'), F.txt(SMALL.group, 'androidFR')].map(f => [f.name, f.buf])) }]), utf16: await imp([{ name: 'Discussion WhatsApp avec Léa.txt', buf: Buffer.from('\ufeff' + F.write(SMALL.lea, 'androidFR').text, 'utf16le') }]), ansi: await imp([{ name: 'Discussion WhatsApp avec Lea.txt', buf: Buffer.from([line('14:00', 'Léa', 'été'), line('14:01', 'Zoé', 'déjà')].join('\n'), 'latin1') }]) };
  ok('reconnue à son contenu, sans jamais prendre l\'archive d\'une autre plateforme ; sinon, une raison claire et rien d\'écrit', () => {
    eq([two.r.errors, two.r.mods.map(m => m.plat).sort(), two.r.results.length], [[], ['facebook', 'messenger', 'snapchat', 'tiktok', 'whatsapp', 'youtube'], 1]); assert.match(other.journal.e, /Fichier non reconnu.*WhatsApp, le \.txt ou le \.zip/); assert.match(other.vide.e, /Aucun message WhatsApp reconnu/); assert.match(other.medias.e, /Aucune donnée reconnue/); assert.match(other.page.e, /Fichier non reconnu/); eq((other.page.r.format || []).length, 0); assert.match(other.annonces.e, /que des annonces de WhatsApp/); for (const x of Object.values(other)) eq(count(x.t), [0, 0]);
    for (const k of ['renomme', 'doc', 'utf16']) eq([k, odd[k].e, odd[k].m && odd[k].m.added], [k, '', N(SMALL.lea) - 2]); eq([odd.promo.t.asked.map(q => q.kind), conv(odd.promo.t).t], [['moi'], 'Promo-002']); eq([odd.lot.q.length, count(odd.lot.t)[1]], [2, 2]); eq(wam(odd.ansi.t).map(r => [r.f, r.x]), [['Léa', 'été'], ['Zoé', 'déjà']]);
  });

  /* ---------- Textes hostiles ---------- */
  const evil = [line('14:00', '__proto__', '<img src=x onerror=alert(1)>'), line('14:00', 'constructor', '__proto__'), line('14:01', '"><script>', 'a' + ' '.repeat(60000) + 'b'), line('14:01', ME, '<'.repeat(30000)), line('14:02', ME, 'sondage :' + ' '.repeat(60000) + 'x'), line('14:02', 'hasOwnProperty', ('omis '.repeat(9000)).trim()), line('14:03', ME, '('.repeat(40000) + 'fichier joint'), ...Array.from({ length: 30000 }, (_, i) => line('14:04', i % 2 ? ME : LEA, i % 3 ? 'ok' : 'm' + i))], t9 = process.cpuUsage(), bad = await one(txtOf(evil), txtOf(evil.slice(0, 20000).concat(line('14:04', ME, 'nouveau')))), used = process.cpuUsage(t9), ms = Math.round((used.user + used.system) / 1000); // le temps de calcul, pas celui de l'horloge : les autres suites tournent à côté
  ok(`noms piégés, 60 000 espaces, trente mille messages dans la même minute : lus sans figer (${ms} ms) ni toucher aux prototypes`, () => { assert.ok(ms < 8000, String(ms)); eq([bad.e, count(bad.t)], ['', [evil.length + 1, 1]]); const g = agg(bad.t, conv(bad.t).c); assert.ok(g.who.some(p => p.f === '__proto__' && p.n === 1)); assert.equal(({}).polluted, undefined); });

  /* ---------- Vue d'ensemble, recherche, anecdotes, sauvegarde ---------- */
  const all = await imp(F.phone(W)), A = agg(all.t), C3 = all.t.db.dump('wac'), G3 = C3.map(c => agg(all.t, c.c)), corpus = all.t.db.dump('kv').find(r => r.k === 'wacorpus|*').v, sum = f => G3.reduce((t, g) => t + f(g), 0);
  ok('vue d\'ensemble : la somme des discussions, au message près ; une même personne dans deux discussions n\'a qu\'une fiche ; « Qui es-tu ? » et le compte rendu disent les mêmes chiffres', () => {
    eq([all.m.added, all.m.known, all.m.period], [A.n, 0, [A.first, A.last]]); eq(all.q.map(x => [x.n, x.first, x.last]), G3.slice().sort((x, y) => y.n - x.n).map(g => [g.n, g.first, g.last]));
    eq([A.n, A.me.n, A.th.n, A.me.w, A.sys, A.priv[0] + A.grp[0], A.me.init + A.th.init], [sum(g => g.n), sum(g => g.me.n), sum(g => g.th.n), sum(g => g.me.w), sum(g => g.sys), A.n, sum(g => g.me.init + g.th.init)]); eq(A.hours, G3.reduce((h, g) => h.map((v, i) => v + g.hours[i]), Array(24).fill(0))); eq(A.convs.map(c => c.n), G3.map(g => g.n).sort((a, b) => b - a));
    eq(A.people.map(p => [p.f, p.in.length]).sort(), [[LEA, 2], [NUM, 2], [THEO, 1], [ZOE, 1]].sort()); for (const g of G3) { eq(g.who.reduce((t, p) => t + p.n, 0), g.n); eq(Object.values(g.days).reduce((a, b) => a + b, 0), g.n); eq(Object.values(g.months).reduce((a, b) => a + b[0] + b[1], 0), g.n); }
    eq(E.yearCard('whatsapp', 'WhatsApp', Wa.cardRows(A), 2024).rows.map(r => r.label), ['messages envoyés', 'messages reçus']); eq(Wa.people(A).map(p => p.name).sort(), [LEA, NUM, THEO, ZOE].sort());
  });
  ok('recherche : messages, participants et discussions ; réduite à une discussion, elle ne montre rien des autres', () => {
    const find = (K, q) => E.searchIn(K, E.searchPlan(q, { mode: 'word', fuzzy: false }, null), {}).hits.map(h => K.ci[h.i]), c = C3.find(x => x.t === LEA).c, own = Wa.corpusOf(corpus, c, agg(all.t, c)), k = K => K.msgs && [...K.ci].filter(x => x === 0).length;
    assert.ok(find(corpus, 'glaciere').length > 5); eq([...new Set(find(corpus, 'biarritz'))], [2]); eq(find(corpus, 'theo').includes(1), true); eq([find(own, 'theo').length, find(own, 'biarritz').length], [0, 0]); eq(k(own), wam(all.t).filter(r => r.c === c && r.x && r.k !== 'systeme').length); eq(own.off.length, own.ts.length); eq(own.text.split('\n').length, own.off.length);
  });
  ok('anecdotes : des chiffres exacts, tous les noms à flouter déclarés, aucune sans donnée', () => {
    eq(Wa.anecdotes(null), []); eq(Wa.anecdotes({ n: 0 }), []); const names = Object.fromEntries(C3.map(c => [c.c, c.t])), P = [LEA, THEO, ZOE, NUM, GROUP]; let k = 0;
    for (const g of [A, ...G3]) { const L0 = Wa.anecdotes(g, names); k += L0.length; assert.ok(L0.length >= 5, String(L0.length)); eq(new Set(L0.map(f => f.id)).size, L0.length); for (const f of L0) { for (const p of P) if (f.text.includes(p)) assert.ok(f.hide.includes(p), f.id + ' : ' + f.text); assert.ok(!/undefined|NaN|null|\[object/.test(f.text), f.text); } }
    const f = id => Wa.anecdotes(A, names).find(x => x.id === id), num = s => +s.replace(/[\s\u00a0\u202f]/g, ''); eq(num(f('vocaux').text.match(/^([\d\s\u00a0\u202f]+)/)[1]), sum(g => (g.me.k.vocal || 0) + (g.th.k.vocal || 0))); assert.ok(k > 30);
  });
  const sv = await all.t.task('backup', { password: '' }), re = thread(), rr = await re.task('restore', { file: new File([sv.res], 'x.miroir'), password: '' });
  ok('sauvegarde : WhatsApp en fait partie et revient à l\'identique, statistiques recalculées', () => { assert.ok(!sv.error && !rr.error, rr.error); eq([rr.res.fixed, rr.res.dropped], [0, 0]); eq(plain(re.db.all().wam), plain(all.t.db.all().wam)); eq(agg(re), A); eq(re.db.dump('wac'), C3); const p = re.asked.find(q => q.kind === 'restore').plats.find(x => x.id === 'whatsapp'); eq(p.vol.map(v => [v.n, v.words[1]]), [[wam(all.t).length, 'messages'], [3, 'discussions']]); });

  /* ---------- Partage direct d'Android ---------- */
  const src = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8'), SW = src('sw.js');
  // Un script hors ligne de poche : ses boîtes, et tout ce qu'il tenterait de demander au réseau
  const worker = (o = {}) => {
    const boxes = new Map([['miroir-0.0.1', new Map()]]), on = {}, net = [], c = { URL, Set, Promise, Error, Date, String, encodeURIComponent, Request, Response: class extends Response { static redirect(u, s) { return { status: s, location: u }; } }, fetch: async u => { net.push(String(u.url || u)); return new Response(''); },
      caches: { has: async k => boxes.has(k), open: async k => { if (!boxes.has(k)) boxes.set(k, new Map()); return { put: async (u, r) => { if (o.full) throw new DOMException('', 'QuotaExceededError'); boxes.get(k).set(u, r); } }; }, keys: async () => [...boxes.keys()], delete: async k => boxes.delete(k), match: async () => undefined } };
    c.self = { registration: { active: {} }, addEventListener: (t, f) => { on[t] = f; }, skipWaiting() {}, clients: { claim: async () => {} }, location: { origin: 'https://x.io', href: 'https://x.io/miroir/sw.js' } };
    vm.runInContext(SW, vm.createContext(c));
    const post = async (files, url = 'https://x.io/miroir/partage', extra = {}) => { const f = new FormData(); for (const x of files) f.append('fichiers', x); for (const [k, v] of Object.entries(extra)) f.append(k, v); let p = null; on.fetch({ request: { method: 'POST', url, mode: 'navigate', formData: async () => { if (o.broken) throw new TypeError('x'); return f; } }, respondWith: x => { p = x; } }); return p && (await p); };
    return { boxes, net, post, on };
  };
  const w1 = worker(), a1 = await w1.post([new File(['abc'], 'Discussion WhatsApp avec Léa.txt', { type: 'text/plain' }), new File(['PK'], 'x.zip')], undefined, { titre: 'Discussion' }), box = w1.boxes.get('miroir-partage'), first = box && box.get('./partage/0'), body = first && (await first.text()), w2 = worker(), a2 = await w2.post([], undefined, { texte: 'bonjour' }), w3 = worker({ full: true }), a3 = await w3.post([new File(['abc'], 'a.txt')]), w4 = worker({ broken: true }), a4 = await w4.post([]), other1 = await w1.post([new File(['abc'], 'a.txt')], 'https://x.io/miroir/autre'), other2 = await w1.post([new File(['abc'], 'a.txt')], 'https://y.io/miroir/partage');
  let keep; w1.on.activate({ waitUntil: p => { keep = p; } }); await keep;
  ok('partage d\'Android, script hors ligne : les fichiers restent sur le téléphone, l\'appli est relancée ; aucune demande au réseau, échecs compris', () => {
    eq([a1.status, a1.location, box.size, body, decodeURIComponent(first.headers.get('X-Nom'))], [303, './?partage=ok', 2, 'abc', 'Discussion WhatsApp avec Léa.txt']); assert.ok(Math.abs(+first.headers.get('X-Heure') - Date.now()) < 60000);
    eq([a2.location, w2.boxes.has('miroir-partage')], ['./?partage=vide', false]); eq([a3.location, w3.boxes.has('miroir-partage')], ['./?partage=plein', false]); eq(a4.location, './?partage=plein'); eq([other1, other2], [null, null]); for (const w of [w1, w2, w3, w4]) eq(w.net, []);
    eq([...w1.boxes.keys()], ['miroir-partage']); // une mise à jour vide les anciennes versions, pas un fichier reçu qui attend
  });
  ok('partage d\'Android, manifestes et règles : la même cible dans les deux langues, .txt et .zip seulement ; « connect-src none » intact partout', () => {
    const M = ['manifest.webmanifest', 'manifest-en.webmanifest'].map(f => JSON.parse(src(f))), T0 = M[0].share_target; eq(M[1].share_target, T0); eq([T0.action, T0.method, T0.enctype, Object.keys(T0.params)], ['./partage', 'POST', 'multipart/form-data', ['files']]); eq(T0.params.files, [{ name: 'fichiers', accept: ['text/plain', '.txt', 'application/zip', 'application/x-zip-compressed', '.zip'] }]); assert.ok(SW.includes("getAll('fichiers')") && SW.includes("'./partage'"));
    const page = src('index.html').match(/Content-Security-Policy" content="([^"]+)"/)[1], cf = src('_headers').split('\n').find(l => /^\s+Content-Security-Policy: default-src/.test(l)); assert.match(page, /connect-src 'none'/); assert.match(page, /form-action 'none'/); assert.match(cf, /connect-src 'none'/); assert.match(cf, /form-action 'self'/);
  });
  ok('constats WhatsApp : une phrase par chiffre, silencieux sous le seuil', () => {
    const t = (kind, n) => { const x = E.quip(kind, { n }); return x && (x.fact + ' ' + x.line).replace(/[\u202f\u00a0]/g, ' '); };
    eq([t('vocaux', 1240), t('omis', 200), t('modifies', 30)], ['1 240 vocaux dans tes discussions. Le téléphone sert donc encore à parler.', '200 médias omis à l\'export. WhatsApp jure qu\'ils étaient là.', '30 messages modifiés après envoi. Le premier jet manquait de recul.']);
    eq([t('vocaux', 99), t('omis', 199), t('modifies', 29), E.quip('omis', {}), E.quip('modifies', null)], [null, null, null, null, null]);
  });
  ok('traduction automatique du navigateur bloquée, dans l\'appli comme sur le site', () => { for (const f of ['index.html', 'site/index.html']) { const h = src(f); assert.match(h, /<html lang="fr" translate="no">/); assert.match(h.slice(0, h.indexOf('</head>')), /<meta name="google" content="notranslate">/); } });
}
if (process.argv[1] && process.argv[1].endsWith('unit-570.mjs')) { let n = 0; await run({ ok: (name, fn) => { fn(); n++; console.log('ok', name); } }); console.log(`\n${n} groupes de tests réussis`); }
