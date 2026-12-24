// Tests des sept moteurs sur des archives d'un compte réglé en anglais (5.6.0). Lancé par tests/unit.mjs, ou seul : node tests/unit-en.mjs
// Le vrai fil d'arrière-plan, sur une base en mémoire (tests/fil.mjs) ; archives : tests/fixtures-en.mjs.
import assert from 'node:assert/strict';
import { thread, E } from './fil.mjs';
import * as X from './fixtures-en.mjs';
import { exportA, exportB } from './fixtures.mjs';
import { ytTakeout, ytHtml, ytHtmlEN } from './fixtures-yt.mjs';
import { snapExports } from './fixtures-snap.mjs';
import { tiktokExport1 } from './fixtures-tt.mjs';
import * as M from './fixtures-meta.mjs';
import * as N from './fixtures-nf.mjs';

const plain = v => JSON.parse(JSON.stringify(v, (k, x) => (k === 'at' ? 0 : x instanceof Map ? [...x] : x))), eq = (a, b, m) => assert.deepEqual(plain(a), plain(b), m);
export async function run({ ok }) {
  const W = X.nfWorld(), FR = { instagram: [exportA(), exportB()], youtube: ytTakeout().parts, snapchat: [snapExports().exp1], tiktok: [tiktokExport1()], facebook: [M.facebookOnly()], messenger: [M.messengerOnly()], netflix: [N.archive(W)] };
  const EN = { instagram: X.igEN(), youtube: X.ytEN(), snapchat: [X.snapEN()], tiktok: [X.ttEN()], facebook: [X.facebookEN()], messenger: [X.messengerEN()], netflix: [N.archive(X.nfEN(W))] };
  const AGG = { instagram: /^agg\|/, youtube: /^ytagg\|/, snapchat: /^scagg\|/, tiktok: /^ttagg\|/, facebook: /^fbagg\|/, messenger: /^msagg\|/, netflix: /^nfagg\|/ };
  const agg = (t, p) => plain(Object.fromEntries(t.db.all().kv.filter(r => AGG[p].test(r.k)).map(r => [r.k, r.v]))), sizes = t => Object.fromEntries(Object.entries(t.db.all()).map(([s, L]) => [s, L.length]));
  // Textes de la plateforme que Miroir garde tels quels (catégories, centres d'intérêt, titres) : mis à part pour comparer
  const sans = { facebook: a => { for (const x of Object.values(a)) { x.viewed.cats = x.viewed.cats.map(c => c[1]); x.viewed.recent = x.viewed.recent.map(c => c.slice(0, 2)); x.ads.topics = x.ads.topics.length; x.ads.touch.recent = x.ads.touch.recent.map(c => c.slice(0, 2)); } return a; }, snapchat: a => { for (const x of Object.values(a)) x.profile.interests = 0; return a; } };

  const both = {}; for (const p of Object.keys(FR)) { const f = thread(), e = thread(), rf = await f.import(FR[p]), re = await e.import(EN[p]); both[p] = { f, e, rf, re }; }
  ok('compte en anglais : les sept archives reconnues et lues sans erreur, autant d\'enregistrements qu\'en français', () => { for (const [p, b] of Object.entries(both)) { assert.ok(!b.re.error, p + ' ' + b.re.error); eq(b.re.res.errors, [], p); for (const m of b.re.res.mods || []) eq(m.errors || [], [], p); eq(sizes(b.e), sizes(b.f), p); } });
  ok('compte en anglais : mêmes statistiques, au chiffre près, pour Instagram, YouTube, Snapchat, TikTok, Facebook et Messenger', () => { for (const p of ['instagram', 'youtube', 'snapchat', 'tiktok', 'facebook', 'messenger']) { const S = sans[p] || (x => x); eq(S(agg(both[p].e, p)), S(agg(both[p].f, p)), p); assert.ok(Object.keys(agg(both[p].e, p)).length, p); } });
  ok('compte en anglais : Netflix, mêmes heures, mêmes séries et films, mêmes marathons, profil par profil', () => {
    const a = agg(both.netflix.f, 'netflix'), b = agg(both.netflix.e, 'netflix'); eq(Object.keys(b), Object.keys(a)); assert.ok(Object.keys(a).length >= 4);
    for (const k of Object.keys(a)) { const s = x => [x.n, x.sec, x.nEps, x.series.length, x.films.length, x.run.n, x.run.top.map(r => r[2]), x.again.n, x.hours, x.heat, x.short, x.sup, x.dev, x.land, x.auto, x.streak, x.series.map(r => [r[2], r[3], r[4]]).sort(), x.films.map(r => [r[2], r[3]]).sort(), x.list && [x.list.n, x.list.never, x.list.brief, x.list.seen], x.rate && [x.rate.thumb, x.rate.star.n]]; eq(s(b[k]), s(a[k]), k); }
  });

  // La langue du compte change entre deux exports : la même archive, dans l'autre langue, ne compte rien deux fois
  const again = []; for (const p of Object.keys(FR)) for (const [A, Z] of [[FR[p], EN[p]], [EN[p], FR[p]]]) { const t = thread(); await t.import(A); const n0 = sizes(t), a0 = agg(t, p); await t.import(Z); const n1 = sizes(t); again.push([p, Object.keys(n0).filter(s => !/^(imports|inv)$/.test(s) && n0[s] !== n1[s]).map(s => `${s} ${n0[s]} → ${n1[s]}`)]); if (p === 'messenger' || p === 'youtube') again.push([p + ' stats', JSON.stringify(agg(t, p)) === JSON.stringify(a0) ? [] : ['statistiques différentes']]); }
  ok('langue du compte changée entre deux exports : la même archive réimportée dans l\'autre langue n\'ajoute rien, dans un sens comme dans l\'autre', () => eq(again.filter(x => x[1].length), []));

  const Fb = E.MODULES.facebook.api, Ms = E.MODULES.messenger.api, Nf = E.MODULES.netflix.api, Y = E.MODULES.youtube.api;
  ok('Facebook en anglais : la personne visée par chaque titre, photo de profil et vidéo en direct comprises ; un titre vague ne donne personne', () => {
    const T = [["Robin likes Léa Martin's post.", 'Léa Martin', 'publication'], ["Robin liked James' comment.", 'James', 'commentaire'], ["Robin liked Léa Martin's live video.", 'Léa Martin', 'video'], ["Robin likes Léa Martin's profile picture.", 'Léa Martin', 'photo'], ["Robin liked Léa Martin's cover photo.", 'Léa Martin', 'photo'], ["Robin commented on Léa Martin's shared post.", 'Léa Martin', 'publication'], ["Robin commented on Mairie d'Agen's link.", "Mairie d'Agen", 'lien'], ["Robin replied to O'Brien's comment.", "O'Brien", 'commentaire'], ['Robin aime la vidéo en direct de Léa Martin.', 'Léa Martin', 'video'], ['Robin likes a post.', '', 'publication'], ['Robin liked his own profile picture.', '', 'photo']];
    eq(T.map(x => { const r = Fb.target(x[0]); return [x[0], r.w, r.t]; }), T); eq(['Robin wrote on Théo Brun\'s timeline.', 'Robin shared a post to Théo Brun\'s timeline.', 'Robin was live.'].map(Fb.wallOf), ['Théo Brun', 'Théo Brun', '']); eq(['Like', 'Love', 'Haha', 'Wow', 'Sad', 'Angry', 'Care'].map(Fb.codeOf), ['LIKE', 'LOVE', 'HAHA', 'WOW', 'SAD', 'ANGRY', 'CARE']);
  });
  ok('Facebook en anglais : situation, orientation, travail, origine, santé ou opinions rangés dans les préférences publicitaires ne sont jamais gardés', () => { const t = JSON.stringify(both.facebook.e.db.all()); for (const v of Object.values(X.PRIVATE_EN)) assert.ok(!t.includes(v), v); eq(agg(both.facebook.e, 'facebook')['fbagg|fb'].ads.topics, ['Cooking', 'Hiking']); for (const [k, v] of Object.entries(M.SECRETS)) if (typeof v === 'string') assert.ok(!t.includes(v), k); });
  ok('textes automatiques d\'Instagram et de Messenger en anglais : appels et vie des groupes reconnus, jamais comptés comme des mots écrits', () => {
    const sys = x => E.msgClass({ k: 'texte', x });
    for (const x of ['Missed voice call', 'The video chat ended.', 'The call ended.', 'Audio call ended', 'You started an audio call', 'Léa joined the call.', 'You missed a call from Léa.']) eq([x, sys(x)], [x, 'appel']);
    for (const x of ['Léa liked a message', 'You replied to their story', "You replied to Léa's story", 'You turned on vanish mode', "You turned on disappearing messages. New messages will disappear 24 hours after they're sent.", 'Léa made Bob an admin', 'You added Léa as a group admin.', 'Léa is now an admin.', 'You created this group.', 'Léa pinned a message.', 'Léa created a poll: Resto ?', 'You sent a live location.', 'Live location ended.', 'Location sharing ended', 'Léa accepted your message request', 'This message is no longer available because it was unsent by the sender.', "Léa wasn't notified about this message because they're in quiet mode.", 'Vous avez activé les messages éphémères.', 'Léa est maintenant administratrice.', 'Léa a épinglé un message.']) eq([x, sys(x), Ms.textClass(x)], [x, 'systeme', 'systeme']);
    for (const x of ['See you tomorrow', 'I missed you', 'Call me later', 'I sent a location', 'My mum called you', 'I created the group', "J'ai épinglé un message", 'He is now an admin', 'The party ended', 'I liked a message you sent']) eq([x, sys(x)], [x, 'texte']);
  });
  ok('Netflix en anglais : dates américaines MM/JJ/AA de la liste rapide, saisons, épisodes et séries limitées', async () => {
    const q = L => { const r = Nf.quickDates(L.map(([t, d]) => ({ t, w: Nf.triple(d) })), 'en-US'); return [r.rows.map(x => new Date(x.tm).toISOString().slice(0, 10)), r.order, r.sure]; };
    eq(q([['The Crown: Season 1: Wolferton Splash', '12/24/25'], ['Roma', '1/2/25']]), [['2025-12-24', '2025-01-02'], 'md', true]); eq(q([['The Crown: Season 1: x', '1/2/24']]), [['2024-01-02'], 'md', false]); eq(q([['The Crown: Series 1: x', '24/12/2025']]), [['2025-12-24'], 'dm', true]);
    const T = Nf.classifyTitles(['The Crown: Season 1: Wolferton Splash (Episode 1)', 'Unorthodox: Limited Series: Part 1', 'Money Heist: Part 2: Episode 4', 'Mission: Impossible', 'Dune: Part Two']); eq([...T.values()].map(r => [r.s, r.name || '']), [[1, 'The Crown'], [1, 'Unorthodox'], [1, 'Money Heist'], [0, 'Mission: Impossible'], [0, 'Dune: Part Two']]);
  });
  const time = s => { const r = Y.takeoutTime(s); return r && new Date(r.tm).toISOString().slice(0, 19); };
  ok('YouTube en anglais : pages web aux dates américaines, britanniques, australiennes et canadiennes, espaces fines comprises', () => {
    eq(['Dec 20, 2026, 3:27:34 PM CET', 'Dec 20, 2026, 3:27:34\u202fPM CET', '20 Dec 2026, 15:27:34 CET', '20 Dec 2026, 14:27:34 GMT', 'Jun 4, 2026, 3:27:34 PM BST', 'Sept 4, 2026, 9:27:34 a.m. EDT', 'Dec 20, 2026, 12:05:01 AM UTC', '2026-12-20, 3:27:34 p.m. EST'].map(time), ['2026-12-20T14:27:34', '2026-12-20T14:27:34', '2026-12-20T14:27:34', '2026-12-20T14:27:34', '2026-06-04T14:27:34', '2026-09-04T13:27:34', '2026-12-20T00:05:01', '2026-12-20T20:27:34']);
  });
}
if (process.argv[1] && process.argv[1].endsWith('unit-en.mjs')) { let n = 0; await run({ ok: (name, fn) => { const r = fn(); n++; console.log('ok', name); return r; } }); console.log(`\n${n} groupes de tests réussis`); }
