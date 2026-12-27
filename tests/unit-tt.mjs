// Tests du module TikTok (5.2), sans navigateur : appelés par tests/unit.mjs avec ses outils.
import { tiktokExport1, tiktokExport2, tiktokTxtOnly, tiktokOldFormat, TT_EXPECT, TT_ME, SENSITIVE, vid } from './fixtures-tt.mjs';

export async function run({ E, Tt, Y, Sc, ctx, vm, ok, eq, assert, chunked, readFileSync, here }) {
  const X1 = tiktokExport1(), X2 = tiktokExport2();
  // Lecture d'un export comme à l'import : jsonDeep en morceaux aléatoires, puis takeItems (pur)
  async function readExport(text, seed, max) {
    const R = Tt.newRead(), seen = {}, periodW = [0, 0], A = [], M = [];
    for (const k of ['W', 'L', 'F', 'R', 'S', 'Q', 'C', 'P', 'V', 'O', 'm']) seen[k] = 0;
    await E.jsonDeep(chunked(text, seed, max), async items => { const o = Tt.takeItems(items, R, 'tt', seen, periodW); A.push(...o.A); M.push(...o.M); }, Tt.wantFor(R), 300);
    return { R, seen, periodW, A, M };
  }
  // Base simulée : une clé par élément, comme les magasins tta et ttm
  const keyA = r => [r.a, r.k, r.tm, r.h].join('|'), keyM = r => [r.a, r.c, r.tm, r.h].join('|');
  const merge = (store, recs, key) => { let added = 0; for (const r of recs) if (!store.has(key(r))) { store.set(key(r), r); added++; } return added; };
  const count = (A, k) => A.filter(r => r.k === k).length;
  const uniqK = (L, key) => new Set(L.map(key)).size;
  const shuffle = (L, seed) => { const a = L.slice(); let x = seed; for (let i = a.length - 1; i > 0; i--) { x = (x * 9301 + 49297) % 233280; const j = x % (i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const plain = o => JSON.parse(JSON.stringify(o));

  // Lecteur en flux du cœur pour les objets imbriqués (5.2), sur un objet piégé, en morceaux aléatoires
  const deepObj = { 'Your Activity': { 'Watch History': { VideoList: [{ Date: '2026-01-01 10:00:00', Link: 'https://www.tiktokv.com/share/video/1/' }, { Date: 'x "}]{[', Link: null }] }, Searches: { SearchList: null }, N: 12.5, E: [] },
    'Profile And Settings': { 'Profile Info': { ProfileMap: { userName: 'robin', followerCount: 12, birthDate: 'secret', nested: { a: [1, 2] }, t: true, z: null } } },
    'Direct Message': { 'Direct Messages': { ChatHistory: { 'Chat History with alice:': [{ From: 'alice', Content: 'salut \\ ] } {' }, 3, 'x', false], 'Chat History with bob:': null } } },
    Skip: { L: [{ a: 1 }] }, arr: [[1, [2]], { k: [3] }], last: 7 };
  const deepWant = (p, t) => (t === 's' ? !/birthDate/.test(p[p.length - 1]) : p.includes('Skip') ? 0 : p[p.length - 1] === 'ProfileMap' || !p.length ? 2 : 1);
  const deepExp = JSON.stringify([
    [['Your Activity', 'Watch History', 'VideoList'], deepObj['Your Activity']['Watch History'].VideoList[0], 'e'], [['Your Activity', 'Watch History', 'VideoList'], deepObj['Your Activity']['Watch History'].VideoList[1], 'e'],
    [['Profile And Settings', 'Profile Info', 'ProfileMap', 'userName'], 'robin', 's'], [['Profile And Settings', 'Profile Info', 'ProfileMap', 'followerCount'], 12, 's'],
    [['Profile And Settings', 'Profile Info', 'ProfileMap', 'nested', 'a'], 1, 'e'], [['Profile And Settings', 'Profile Info', 'ProfileMap', 'nested', 'a'], 2, 'e'],
    [['Profile And Settings', 'Profile Info', 'ProfileMap', 't'], true, 's'], [['Profile And Settings', 'Profile Info', 'ProfileMap', 'z'], null, 's'],
    ...deepObj['Direct Message']['Direct Messages'].ChatHistory['Chat History with alice:'].map(v => [['Direct Message', 'Direct Messages', 'ChatHistory', 'Chat History with alice:'], v, 'e']),
    [['arr'], [1, [2]], 'e'], [['arr'], { k: [3] }, 'e'], [['last'], 7, 's']]);
  const deepRuns = [];
  for (const [seed, max, pretty] of [[1, 3, 0], [2, 17, 1], [3, 997, 0], [4, 1, 1]]) {
    const got = [];
    const tot = await E.jsonDeep(chunked('\uFEFF ' + JSON.stringify(deepObj, null, pretty ? 2 : 0), seed, max), async b => { got.push(...b); }, deepWant, 2);
    deepRuns.push([tot, JSON.stringify(got)]);
  }
  const top = []; await E.jsonDeep(chunked('[1, {"a":2}, "b" ]', 5, 2), async b => { top.push(...b); });
  ok('lecture en flux d\'un objet imbriqué (5.2) : chemins des clés, éléments des listes, valeurs simples voulues seulement, sections ignorées ou à null', () => {
    for (const [tot, got] of deepRuns) { eq(tot, 15); assert.equal(got, deepExp); }
    assert.ok(!deepRuns[0][1].includes('secret'), 'valeur non voulue jamais décodée');
    eq(JSON.parse(JSON.stringify(top)), [[[], 1, 'e'], [[], { a: 2 }, 'e'], [[], 'b', 'e']]);
  });

  ok('TikTok : dates normalisées (« Date », « date », « TimeStamp », « CreationTime », avec ou sans « UTC »), toujours en UTC', () => {
    const t = Date.UTC(2026, 11, 1, 10, 0, 0);
    for (const v of ['2026-12-01 10:00:00', '2026-12-01 10:00:00 UTC', '2026-12-01T10:00:00Z', '2026/12/01 10:00:00', 1796119200, '1796119200', 1796119200000]) eq(Tt.ttTime(v), t);
    eq(Tt.ttTime('2026-12-01 10:00:00.250 UTC'), t + 250);
    for (const v of ['N/A', '', null, undefined, 'n/a', 'pas une date']) eq(Tt.ttTime(v), 0);
    eq(Tt.whenOf({ date: '2026-12-01 10:00:00' }), t); eq(Tt.whenOf({ TimeStamp: '2026-12-01 10:00:00 UTC' }), t);
    eq(Tt.whenOf({ CreationTime: '2026-12-01 10:00:00' }), t); eq(Tt.whenOf({ Date: '2026-12-01 10:00:00 UTC' }), t);
  });
  ok('TikTok : identifiant canonique des vidéos (tiktokv.com/share/video, tiktok.com/@…/video), « N/A » ou vide ignorés, nombres en texte', () => {
    eq(Tt.videoId('https://www.tiktokv.com/share/video/7300000000000000123/'), '7300000000000000123');
    eq(Tt.videoId('https://www.tiktok.com/@alice_m/video/7300000000000000123?is_from_webapp=1&sender_device=pc'), '7300000000000000123');
    eq(Tt.videoId('https://m.tiktok.com/v/7300000000000000123.html'), '7300000000000000123');
    for (const v of ['N/A', '', null, 'https://www.tiktok.com/t/ZT8abcdef/', 'https://www.tiktok.com/@alice_m', 'https://www.instagram.com/p/ABC/']) eq(Tt.videoId(v), '');
    eq([Tt.intOf('1,290'), Tt.intOf('1 234'), Tt.intOf('56'), Tt.intOf(12), Tt.intOf('1.2K'), Tt.intOf('3M'), Tt.intOf('N/A'), Tt.intOf('beaucoup')], [1290, 1234, 56, 12, 1200, 3000000, null, null]);
  });
  ok('TikTok : messages écrits distingués des vidéos et liens partagés ; liens signés jamais gardés', () => {
    eq(Tt.msgClass('Salut ! Tu as vu ?'), { t: 'T', x: 'Salut ! Tu as vu ?' });
    eq(Tt.msgClass('https://www.tiktokv.com/share/video/7300000000000000201/'), { t: 'V', v: '7300000000000000201' });
    eq(Tt.msgClass(' https://www.tiktok.com/@humour/video/7300000000000000201?x=1 '), { t: 'V', v: '7300000000000000201' });
    eq(Tt.msgClass('https://www.instagram.com/p/ABC123/'), { t: 'L', d: 'instagram.com' });
    eq(Tt.msgClass('https://vm.tiktok.com/ZMabc/'), { t: 'L', d: 'tiktok.com' });
    eq(Tt.msgClass('https://p16-sign-va.tiktokcdn.com/obj/x.webp?x-expires=1&x-signature=AAA'), { t: 'K' });
    eq(Tt.msgClass(''), { t: 'O' }); eq(Tt.msgClass(null), { t: 'O' });
    eq(Tt.msgClass('regarde https://p16-sign.tiktokcdn.com/a.jpg?x-signature=Z et https://www.youtube.com/watch?v=x').x, 'regarde [média] et https://www.youtube.com/watch?v=x');
    eq(Tt.convName('Chat History with alice_m:'), 'alice_m'); eq(Tt.convName('Group Chat with 7301234567890:'), '7301234567890');
  });
  ok('TikTok : sections reconnues sous leurs noms connus (Activity / Your Activity, Profile / Profile And Settings, Video Browsing History / Watch History…)', () => {
    const L = p => Tt.listKind(p);
    eq(L(['Your Activity', 'Watch History', 'VideoList']), 'W'); eq(L(['Activity', 'Video Browsing History', 'VideoList']), 'W');
    eq(L(['Post', 'Posts', 'VideoList']), 'P'); eq(L(['Video', 'Videos', 'VideoList']), 'P'); eq(L(['Autre', 'VideoList']), null);
    eq(L(['Likes and Favorites', 'Like List', 'ItemFavoriteList']), 'L'); eq(L(['Activity', 'Like List', 'ItemFavoriteList']), 'L');
    eq(L(['Likes and Favorites', 'Favorite Videos', 'FavoriteVideoList']), 'F');
    eq(L(['Profile And Settings', 'Follower', 'FansList']), 'nF'); eq(L(['Activity', 'Follower List', 'FansList']), 'nF');
    eq(L(['Profile And Settings', 'Following', 'Following']), 'nG'); eq(L(['Activity', 'Following List', 'Following']), 'nG');
    eq(L(['Profile And Settings', 'Block List', 'BlockList']), 'nB'); eq(L(['Profile And Settings', 'ProfileViews', 'ProfileViewList']), 'V');
    eq(L(['Direct Message', 'Direct Messages', 'ChatHistory', 'Chat History with a:']), 'dm'); eq(L(['Direct Messages', 'Chat History', 'ChatHistory', 'Chat History with a:']), 'dm');
    eq(L(['Direct Message', 'Group Chat', 'GroupChat', 'Group Chat with 1:']), 'gc');
    eq(L(['Profile And Settings', 'Off TikTok Activity', 'OffTikTokActivityDataList']), 'O'); eq(L(['Your Activity', 'Off TikTok Activity', 'OffTikTokActivityDataList']), 'O');
    eq(L(['Your Activity', 'Login History', 'LoginHistoryList']), null); eq(L(['Your Activity', 'Status', 'Status List']), null);
    eq([Tt.want(['Profile And Settings', 'Autofill'], 'o'), Tt.want(['Your Activity', 'Login History'], 'o'), Tt.want(['Profile And Settings', 'Profile Info', 'ProfileMap'], 'o')], [0, 0, 2]);
    eq([Tt.want(['P', 'Profile Info', 'ProfileMap', 'userName'], 's'), Tt.want(['P', 'Profile Info', 'ProfileMap', 'telephoneNumber'], 's'), Tt.want(['P', 'Profile Info', 'ProfileMap', 'emailAddress'], 's'), Tt.want(['P', 'Profile Info', 'ProfileMap', 'birthDate'], 's'), Tt.want(['P', 'Profile Info', 'ProfileMap', 'profilePhoto'], 's')], [true, false, false, false, false]);
  });

  // Export 1 lu en morceaux aléatoires : chaque découpage donne exactement les mêmes enregistrements
  const runs = [];
  for (const [seed, max] of [[1, 997], [2, 13], [3, 5000], [4, 3]]) runs.push(await readExport(X1.text, seed, max));
  const r1 = runs[0], X = TT_EXPECT.e1;
  ok('TikTok : export complet lu en flux, en morceaux aléatoires, toujours la même chose', () => {
    for (const r of runs.slice(1)) { eq(plain(r.A), plain(r1.A)); eq(plain(r.M), plain(r1.M)); eq(plain(r.R.prof), plain(r1.R.prof)); eq(plain(r.R.net), plain(r1.R.net)); }
  });
  ok('TikTok : toutes les listes de l\'export lues (visionnage, j\'aime, favoris, republications, partages, recherches, commentaires, publications, vues, messages)', () => {
    for (const k of ['W', 'L', 'F', 'R', 'S', 'Q', 'C', 'P', 'V']) eq([k, uniqK(r1.A.filter(r => r.k === k), keyA)], [k, X[k]]);
    eq(r1.M.length, X.m); eq(uniqK(r1.M, keyM), X.m);
    eq(Object.entries(r1.R.prof).sort(), [['followers', 5], ['following', 4], ['likes', 1290], ['name', 'Robin'], ['region', 'FR'], ['user', TT_ME]]);
    eq(r1.R.sum, { commented: 52, shared: 14, watchedEnd: 31452 });
    eq([r1.R.net.nF.length, r1.R.net.nG.length, r1.R.net.nB.length], [X.fans, X.follow, X.blocked]);
    eq([r1.R.fav.fs, r1.R.fav.fe], [X.favSounds, X.favEffects]);
    eq(Tt.guessMe(r1.R.partner), TT_ME);
    const post = r1.A.find(r => r.k === 'P' && r.x === 'Mon premier montage');
    eq([post.l, post.w, post.s], [1234, 'Everyone', 'son original - robin.tt']);
    const nolink = r1.A.filter(r => r.k === 'W' && !r.v);
    eq(nolink.length, 1); // l'entrée « N/A » compte, sans identifiant
    const c2 = r1.A.find(r => r.k === 'C' && r.x === 'trop drôle');
    assert.ok(c2 && !c2.v, 'commentaire sans vidéo (« N/A »)');
  });
  ok('TikTok : champs sensibles jamais gardés (téléphone, e-mail, date de naissance, remplissage, IP, GAID, IDFA, IDFV, Android ID, DID, Web ID, liens signés)', () => {
    const all = JSON.stringify({ A: r1.A, M: r1.M, prof: r1.R.prof, sum: r1.R.sum, net: r1.R.net, fav: r1.R.fav });
    for (const [k, v] of Object.entries(SENSITIVE)) assert.ok(!all.includes(v), k + ' trouvé : ' + v);
    assert.ok(!/x-signature|x-expires|tiktokcdn|https?:/.test(all.replace(/"d":"[^"]*"/g, '')), 'aucun lien gardé');
    const keys = new Set(r1.A.flatMap(r => Object.keys(r)).concat(r1.M.flatMap(r => Object.keys(r))));
    eq([...keys].sort(), ['a', 'c', 'd', 'e', 'f', 'h', 'k', 'l', 'm', 's', 't', 'tm', 'u', 'v', 'w', 'x']);
    const sticker = r1.M.find(r => r.t === 'K');
    eq(Object.keys(sticker).sort(), ['a', 'c', 'f', 'h', 't', 'tm']); // autocollant : ni lien ni texte
    eq(r1.M.find(r => r.t === 'L').d, 'instagram.com'); // lien : son site seulement
  });
  ok('TikTok : activité hors TikTok exportée deux fois, comptée une seule fois (clé stricte : TimeStamp, Source, Event)', () => {
    eq(r1.seen.O, X.Oseen); eq(count(r1.A, 'O'), X.Oseen); eq(r1.R.offKeys.size, X.O); eq(uniqK(r1.A.filter(r => r.k === 'O'), keyA), X.O);
    // « 2026-12-01 08:00:00 UTC » et « 2026-12-01 08:00:00 » : le même événement
    eq(new Set(r1.A.filter(r => r.k === 'O' && r.s === 'Vinted').map(keyA)).size, 1);
    // Deux événements à la même seconde, de types différents : deux événements
    eq(new Set(r1.A.filter(r => r.k === 'O' && r.s === 'Decathlon').map(keyA)).size, 2);
    const db = new Map(); merge(db, r1.A, keyA);
    const agg = Tt.buildAgg([...db.values()], r1.M, [], { profile: Object.assign({}, r1.R.prof) });
    eq(agg.off.n, X.O); eq(agg.off.nSources, 3);
    eq(agg.off.sources.map(s => [s[0], s[1]]), [['Amazon', 3], ['Decathlon', 2], ['Vinted', 1]]);
    eq(agg.off.events[0], ['LaunchAPP', 3]); eq(agg.off.events.map(e => e[0]).sort(), ['AddToCart', 'LaunchAPP', 'Purchase', 'ViewContent']);
  });

  // Base simulée après l'export 1
  const dbA = new Map(), dbM = new Map();
  merge(dbA, r1.A, keyA); merge(dbM, r1.M, keyM);
  const net1 = { a: 'tt', date: '2026-12-10', F: r1.R.net.nF, G: r1.R.net.nG, B: r1.R.net.nB };
  const prof1 = Object.assign({}, r1.R.prof, { sum: r1.R.sum, favSounds: r1.R.fav.fs, favEffects: r1.R.fav.fe });
  const agg1 = Tt.buildAgg([...dbA.values()], [...dbM.values()], [net1], { profile: prof1 });
  ok('TikTok : jamais l\'ordre du fichier — tout est retrié par date (listes décroissantes, croissantes ou mêlées)', () => {
    // Le fichier mêle les ordres : messages, j'aime, commentaires décroissants ; visionnages, recherches, groupes croissants
    const dates = L => L.map(r => r.tm);
    const W0 = r1.A.filter(r => r.k === 'W'), L0 = r1.A.filter(r => r.k === 'L'), C0 = r1.A.filter(r => r.k === 'C');
    assert.ok(dates(W0).every((t, i, a) => !i || t >= a[i - 1]), 'visionnage croissant dans le fichier');
    assert.ok(dates(L0).every((t, i, a) => !i || t <= a[i - 1]), "j'aime décroissants dans le fichier");
    assert.ok(dates(C0).every((t, i, a) => !i || t <= a[i - 1]), 'commentaires décroissants dans le fichier');
    // Statistiques identiques quel que soit l'ordre d'arrivée
    for (const seed of [3, 7, 11]) {
      const agg = Tt.buildAgg(shuffle([...dbA.values()], seed), shuffle([...dbM.values()], seed + 1), [net1], { profile: prof1 });
      eq(Object.assign(plain(agg), { at: 0 }), Object.assign(plain(agg1), { at: 0 }));
    }
    eq([agg1.likes.first, agg1.likes.last], [Date.UTC(2026, 9, 3, 12), Date.UTC(2026, 11, 8, 18, 1)]);
    eq([agg1.comments.first, agg1.comments.last], [Date.UTC(2026, 9, 2, 12), Date.UTC(2026, 11, 8, 19)]);
    eq(agg1.comments.recent[0][2], 'Incroyable 😍'); // le plus récent d'abord à l'affichage
    eq(agg1.searches.recent[0][1], 'chat drôle'); eq(agg1.searches.top[0].slice(0, 2), ['recette crêpes', 2]);
    eq([agg1.off.first, agg1.off.last], [Date.UTC(2026, 9, 15, 9), Date.UTC(2026, 11, 5, 7)]);
    const a = agg1.P['d:alice_m'];
    eq([a.first, a.last], [Date.UTC(2026, 11, 2, 8), Date.UTC(2026, 11, 9, 20)]);
    eq(agg1.net.fans[0][0], 'dan_d'); // le plus récent d'abord à l'affichage
    eq(agg1.net.oldestF[0], 'alice_m'); // la liste arrive à l'envers : le plus ancien abonné est retrouvé quand même
  });
  ok('TikTok : visionnage en vidéos ouvertes et sessions (écarts plafonnés à 10 min), jamais en temps regardé', () => {
    const W = agg1.watch;
    eq([W.n, W.sessions, W.distinct], [X.W, X.sessions, X.W - 1]);
    eq(W.sizes.map(s => s[1]), [0, 0, 3, 1, 0, 0]); // 6, 8 et 12 vidéos ; 30 vidéos
    eq(W.top[0], [Date.UTC(2026, 10, 28, 21, 30), Date.UTC(2026, 10, 28, 21, 30) + 29 * 25000, 30]);
    eq(W.perSession, 10); eq(W.meanSession, 14);
    assert.ok(W.gap >= 20000 && W.gap <= 40000, 'écart médian : ' + W.gap);
    eq([W.first, W.last], [Date.UTC(2026, 10, 28, 21, 30), Date.UTC(2026, 11, 8, 18, 0) + 7 * 20000]);
    assert.ok(!JSON.stringify(W).match(/dur|minutes|watchTime/i), 'aucune durée de visionnage');
    eq(Tt.SESSION_GAP, 600000);
    // Un écart de plus de 10 min coupe la session ; 10 min pile ne la coupe pas
    const t0 = Date.UTC(2026, 0, 1, 12);
    eq(Tt.sessionsOf([{ tm: t0 }, { tm: t0 + 600000 }, { tm: t0 + 1200001 }]).S.map(s => s.n), [2, 1]);
  });
  ok('TikTok : vidéos envoyées en message croisées avec les j\'aime et les favoris (dont après réception)', () => {
    const a = agg1.P['d:alice_m'], b = agg1.P['d:bob.l'], A2 = TT_EXPECT.alice;
    eq([a.n, a.me, a.th, a.vin, a.either, a.liked, a.faved, a.after], [A2.n1, A2.me1, A2.n1 - A2.me1, A2.vin1, A2.either1, A2.liked1, A2.faved1, A2.after1]);
    eq(a.k.T, [4, 2]); eq(a.k.V, [1, 4]); eq(a.k.L, [0, 1]); eq(a.k.K, [0, 1]); eq(a.k.O, [0, 1]);
    eq(a.hits.map(h => h[0]).sort(), [vid(201), vid(202), vid(203)].sort());
    eq([b.vin, b.either], [1, 0]);
    eq(agg1.msgs.back.map(x => [x[0], x[2], x[3], x[4]]), [['d:alice_m', 3, 4, 2]]);
    eq([agg1.msgs.tot.vin, agg1.msgs.tot.either, agg1.msgs.tot.after], [6, 3, 2]); // + la vidéo de chloe dans le groupe
    eq(agg1.msgs.ranks.map(r => r[0]), ['d:alice_m', 'd:bob.l']);
    eq(agg1.msgs.groups.map(g => [g[0], g[2], g[3], g[4]]), [['g:7301234567890', 5, 1, 3]]);
    // La vidéo que j'ai moi-même envoyée (205) ne compte pas
    assert.ok(!a.hits.some(h => h[0] === vid(205)));
  });
  ok('TikTok : réseau (mutuels, sans retour, non suivis, bloqués), vues du profil, profil et compteurs depuis l\'inscription', () => {
    const N = agg1.net;
    eq([N.mutual.length, N.notBack.length, N.fansOnly.length, N.blocked.length], [X.mutual, X.notBack, X.fansOnly, X.blocked]);
    eq(N.notBack.map(r => r[0]), ['mila_s']); eq(N.fansOnly.map(r => r[0]).sort(), ['dan_d', 'eve_f']); eq(N.blocked[0][0], 'troll_99');
    eq([N.followers, N.following], [5, 4]);
    eq(agg1.views.people.map(v => [v[0], v[1]]), [['alice_m', 2], ['zoe_k', 1]]);
    eq(agg1.profile.sum, { commented: 52, shared: 14, watchedEnd: 31452 });
    eq([agg1.favs.sounds, agg1.favs.effects], [2, 1]);
    eq([agg1.posts.n, agg1.posts.likes, agg1.posts.best[1]], [2, 1290, 'Mon premier montage']);
    eq(agg1.shares.how.map(x => x[0]).sort(), ['chat_merge', 'copy_link', 'instagram']);
  });
  ok('TikTok : horloge (toutes les actions datées), nuit la plus active, période réelle de chaque liste', () => {
    const C = agg1.clock;
    eq(C.n, X.W + X.L + X.F + X.R + X.S + X.Q + X.C + X.P + 7); // + 7 messages envoyés (5 à alice, 1 à bob, 1 dans le groupe)
    eq(C.hours.reduce((t, v) => t + v, 0), C.n);
    assert.ok(C.bestNight && C.bestNight.n >= 12, JSON.stringify(C.bestNight));
    eq(agg1.period.W, [agg1.watch.first, agg1.watch.last]);
    assert.ok(agg1.period.L[0] < agg1.period.W[0], 'les j\'aime remontent plus loin que l\'historique de visionnage');
  });

  // Export 2 (plus récent, qui recouvre le premier), lu tel quel en fichier JSON : fusion sans doublon
  const r2 = await readExport(X2.text, 9, 4096), X2e = TT_EXPECT.e2, XU = TT_EXPECT.union;
  ok('TikTok : réimport d\'une archive plus récente du même compte, fusionné sans doubler les entrées', () => {
    for (const k of ['W', 'L', 'F', 'Q', 'C', 'V', 'O']) eq([k, uniqK(r2.A.filter(r => r.k === k), keyA)], [k, X2e[k]]);
    eq(r2.seen.O, X2e.Oseen); eq(r2.M.length, X2e.m);
    const before = dbA.size, beforeM = dbM.size;
    const addA = merge(dbA, r2.A, keyA), addM = merge(dbM, r2.M, keyM);
    for (const k of ['W', 'L', 'F', 'R', 'S', 'Q', 'C', 'P', 'V', 'O']) eq([k, count([...dbA.values()], k)], [k, XU[k]]);
    eq(dbM.size, XU.m); eq(addM, 2); eq(dbA.size - before, addA); assert.ok(beforeM < dbM.size);
    // Le même export réimporté : rien n'est ajouté
    eq(merge(dbA, r1.A, keyA) + merge(dbM, r1.M, keyM) + merge(dbA, r2.A, keyA) + merge(dbM, r2.M, keyM), 0);
    // Les deux « ok ok » de la même seconde restent deux messages
    eq([...dbM.values()].filter(r => r.x === 'ok ok').length, 2);
  });
  ok('TikTok : après fusion, sessions, croisement et réseau à jour (le nouveau réseau remplace l\'ancien, l\'historique les compare)', () => {
    const net2 = { a: 'tt', date: '2026-12-20', F: r2.R.net.nF, G: r2.R.net.nG, B: r2.R.net.nB };
    const prof2 = Object.assign({}, r2.R.prof, { sum: r2.R.sum, favSounds: r2.R.fav.fs, favEffects: r2.R.fav.fe });
    const agg = Tt.buildAgg([...dbA.values()], [...dbM.values()], [net2, net1], { profile: prof2 });
    eq([agg.watch.n, agg.watch.sessions], [XU.W, XU.sessions]);
    eq(agg.P['d:alice_m'].vin, TT_EXPECT.alice.vin2);
    eq([agg.net.mutual.length, agg.net.notBack.length, agg.net.fansOnly.length], [XU.mutual, XU.notBack, XU.fansOnly]);
    const hF = agg.net.hist.find(h => h.key === 'F');
    eq([hF.from, hF.to, hF.plus, hF.minus], ['2026-12-10', '2026-12-20', ['zoe_k'], ['eve_f']]);
    eq(agg.profile.sum.watchedEnd, 31600); eq(agg.profile.likes, 1310);
    eq(agg.off.n, XU.O); eq(agg.off.sources.map(s => s[0]), ['Amazon', 'Decathlon', 'Uber Eats', 'Vinted']);
  });
  ok('TikTok : texte de recherche (messages écrits, comptes, commentaires, recherches) sans accents', () => {
    const agg = Tt.buildAgg([...dbA.values()], [...dbM.values()], [net1], { profile: prof1 });
    const C = Tt.buildCorpus([...dbM.values()].sort((a, b) => a.tm - b.tm), [...dbA.values()].sort((a, b) => a.tm - b.tm), agg);
    const find = (q, f) => E.searchIn(C, E.searchPlan(q, { mode: 'word' }), f || {}).hits.map(h => [C.ci[h.i], C.ref[h.i]]);
    eq(find('drole').map(h => h[0]).sort(), [0, 2, 3]); // message, commentaire, recherche
    eq(find('crepes').length, 2);
    eq(find('alice_m', { ci: 1 }).length, 1);
    eq(find('lea').length, 2); // « Léa » dans un message et une recherche
    eq(C.msgs.length, [...dbM.values()].filter(r => r.t === 'T').length);
  });
  const ro = await readExport(tiktokOldFormat().text, 5, 31);
  ok('TikTok : ancienne forme lue, sections absentes, vides ou à null sans erreur ; propriétaire retrouvé sans profil', () => {
    eq([count(ro.A, 'W'), count(ro.A, 'L'), count(ro.A, 'Q'), count(ro.A, 'C'), count(ro.A, 'P'), count(ro.A, 'F')], [2, 1, 1, 0, 0, 0]);
    eq(ro.R.net.nF.map(r => r[0]), ['old_fan']); eq(ro.R.net.nG, []); eq(ro.R.net.nB, null);
    eq(ro.R.prof, {}); eq(ro.M.length, 2); eq(Tt.guessMe(ro.R.partner), 'vieux.moi');
    assert.ok(!JSON.stringify(ro).includes(SENSITIVE.ip));
    const agg = Tt.buildAgg(ro.A, ro.M, [], { me: 'vieux.moi' });
    eq([agg.watch.n, agg.msgs.tot.me, agg.msgs.tot.th], [2, 1, 1]);
    eq(Tt.buildAgg([], [], [], {}).n.W, 0); // base vide : rien ne plante
  });
  ok('TikTok : reconnaissance (ZIP JSON, ZIP TXT, fichier seul par son nom ou son début) ; jamais Instagram, YouTube ni Snapchat', () => {
    const z = (names, name) => ({ name: name || 'x.zip', entries: names.map(n0 => ({ name: n0, usize: 1, csize: 1 })) });
    eq(E.detectPlatform(z(['user_data_tiktok.json'], X1.name)), 'tiktok');
    eq(E.detectPlatform(z(['TikTok_Data/user_data_tiktok.json'])), 'tiktok');
    eq(E.detectPlatform(z(['Your Activity/Watch History.txt', 'Likes and Favorites/Like List.txt', 'Profile And Settings/Profile Info.txt'], 'TikTok_Data_1.zip')), 'tiktok');
    eq(E.detectPlatform({ name: 'user_data_tiktok.json', single: true, head: X2.text.slice(0, 65536), entries: [{ name: 'user_data_tiktok.json' }] }), 'tiktok');
    eq(E.detectPlatform({ name: 'export (1).json', single: true, head: X2.text.slice(0, 65536), entries: [{ name: 'export (1).json' }] }), 'tiktok');
    eq(E.detectPlatform({ name: 'user_data.json', single: true, head: tiktokOldFormat().text, entries: [{ name: 'user_data.json' }] }), 'tiktok');
    eq(E.detectPlatform(z(['json/chat_history.json', 'json/friends.json'])), 'snapchat');
    eq(E.detectPlatform(z(['Takeout/YouTube et YouTube Music/historique/watch-history.json'])), 'youtube');
    eq(E.detectPlatform(z(['personal_information/personal_information/personal_information.json'])), 'instagram');
    eq(E.detectPlatform({ name: 'annuaire.json', single: true, head: '{"alice_a":"Alice"}', entries: [{ name: 'annuaire.json' }] }), null);
    eq([Tt.dateFromName(X1.name), Tt.dateFromName('user_data_tiktok.json')], ['2026-12-10', '']);
  });
  await (async () => {
    let msg = '';
    const T = tiktokTxtOnly();
    try { await E.MODULES.tiktok.importArchives(null, [{ name: T.name, size: T.buf.length, entries: [{ name: 'Your Activity/Watch History.txt' }, { name: 'Likes and Favorites/Like List.txt' }, { name: 'Profile And Settings/Profile Info.txt' }] }], { progress() {} }); }
    catch (e) { msg = e.message; }
    ok('TikTok : archive TXT seule refusée avant toute écriture, avec la marche à suivre (JSON, lien valable 4 jours)', () => {
      assert.match(msg, /^Archive TikTok au format TXT : Miroir ne lit que le format JSON\.[\s\S]*Télécharger tes données[\s\S]*format JSON[\s\S]*expire au bout de 4 jours\. Rien n'a été importé\.$/);
    });
  })();
  ok('TikTok 5.2.1 : valeurs techniques dites en français (Only You, chat_head, copy), même sens additionné, inconnue laissée telle quelle', () => {
    eq(['Only You', 'chat_head', 'copy', 'Friends', 'Everyone', 'instagram', '', null].map(Tt.valueFr), ['Toi uniquement', 'Message privé', 'Lien copié', 'Tes amis', 'Tout le monde', 'instagram', '', null]);
    eq(Tt.valuesFr([['chat_head', 4], ['instagram', 5], ['chat_merge', 3], ['copy', 1], ['constructor', 1]]), [['Message privé', 7], ['instagram', 5], ['Lien copié', 1], ['constructor', 1]]);
    // La base garde la valeur d'origine : rien à recalculer
    eq(agg1.shares.how.map(x => x[0]).sort(), ['chat_merge', 'copy_link', 'instagram']);
  });
  ok('bilan en image, TikTok : chaque liste garde sa vraie période, aucun nom ni texte personnel dans les lignes', () => {
    const rows = Tt.cardRows(agg1, 2026), C = E.yearCard('tiktok', 'TikTok', rows, 2026);
    eq(C.rows.map(r => [r.k, r.n, r.label, r.period]), [['watch', X.W, 'vidéos ouvertes', 'du 28 nov. au 8 déc.'], ['likes', X.L, "j'aime donnés", 'du 3 oct. au 8 déc.'], ['comments', X.C, 'commentaires', 'du 2 oct. au 8 déc.']]);
    eq(C.period, ''); // périodes différentes : aucune n'est donnée pour toute la plateforme
    eq(C.months.map(v => (v ? 1 : 0)), [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1]); eq(C.months.reduce((a, b) => a + b, 0), X.W);
    eq(E.cardYears(rows), [2026]); eq(E.yearCard('tiktok', 'TikTok', rows, 2025), null); eq(Tt.cardRows(null), []);
    const txt = JSON.stringify([rows, C]);
    for (const w of [TT_ME, 'alice', 'bob', 'dan_d', 'zoe_k', 'troll', 'Robin', 'recette', 'drôle', 'astuce', 'Dupont', 'montage']) assert.ok(!txt.includes(w), w);
  });
  ok('5.1.2 → 5.2.0 : migration sans perte (mêmes magasins et mêmes statistiques ; TikTok ajoute les siens ; versions alignées)', () => {
    // Magasins de la 5.1.2, à l'identique (clés et index) : rien n'est converti ni recalculé, la base passe seulement en v6
    const before = { accounts: 'u', imports: 'id', snaps: 'id', rels: 's,c,u', relx: 'a,c,u', act: 'a,id', convs: 'a,c', msg: 'a,c,ts,o', ev: 'a,f,id', inv: 's,p', rawx: 'a,p', links: 'k', tags: 'k', dir: 'k', kv: 'k',
      ytw: 'a,tm,h', yts: 'a,tm,h', ytc: 'a,id', ytacc: 'u', scm: 'a,c,tm,h', scs: 'a,c,tm,h', scmem: 'a,tm,h', scfr: 'a,date', scacc: 'u' };
    for (const [s0, kp] of Object.entries(before)) eq([s0, String(E.STORES[s0] && E.STORES[s0].keyPath)], [s0, kp]);
    eq(Object.keys(E.STORES).filter(s0 => !before[s0]).sort(), ['dcacc', 'dcc', 'dcg', 'dch', 'dcm', 'fba', 'fbacc', 'fbn', 'msacc', 'msc', 'msm', 'nfacc', 'nfl', 'nfr', 'nfs', 'nfw', 'tta', 'ttacc', 'ttm', 'ttn', 'waacc', 'wac', 'wam']);
    for (const [s0, kp] of Object.entries({ tta: 'a,k,tm,h', ttm: 'a,c,tm,h', ttn: 'a,date', ttacc: 'u' })) eq([s0, String(E.STORES[s0].keyPath)], [s0, kp]);
    // 5.3.0 : base v7 pour les seuls magasins de Facebook et Messenger ; 5.5.0 : v8 pour ceux de Netflix ; 5.7.0 : v9 pour ceux de WhatsApp ; 5.8.0 : v10 pour ceux de Discord. Schéma et versions de calcul inchangés, donc rien à recalculer
    eq([E.DB_VERSION, E.SCHEMA, E.AGG_V, Y.AGG_V, Sc.AGG_V, Tt.AGG_V], [10, 5, 5, 1, 3, 1]);
    // Toutes les versions de modules identiques (sinon « mise à jour incomplète »)
    const V = E.VERSION, files = {};
    for (const f of ['app.js', 'ig-app.js', 'yt-app.js', 'snap-app.js', 'tt-app.js', 'fb-app.js', 'ms-app.js', 'wa-app.js', 'nf-app.js', 'dc-app.js', 'sw.js']) files[f] = readFileSync(new URL(f, here), 'utf8');
    eq([V, Y.VERSION, Sc.VERSION, Tt.VERSION, E.MODULES.facebook.api.VERSION, E.MODULES.messenger.api.VERSION, E.MODULES.netflix.api.VERSION, E.MODULES.whatsapp.api.VERSION, E.MODULES.discord.api.VERSION], new Array(9).fill('5.7.1'));
    eq(files['app.js'].match(/APP_VERSION = '([^']+)'/)[1], V);
    eq(readFileSync(new URL('ig-app.js', here), 'utf8').match(/UI\.VERSION = '([^']+)'/)[1], V);
    for (const f of ['yt-app.js', 'snap-app.js', 'tt-app.js', 'fb-app.js', 'ms-app.js', 'wa-app.js', 'nf-app.js', 'dc-app.js']) eq(files[f].match(/UI\.VERSION = '([^']+)'/)[1], V);
    eq(readFileSync(new URL('kit.js', here), 'utf8').match(/miroirKit\.VERSION = '([^']+)'/)[1], V); eq(readFileSync(new URL('geste.js', here), 'utf8').match(/miroirGeste\.VERSION = '([^']+)'/)[1], V);
    eq(files['sw.js'].match(/const VERSION = 'miroir-([^']+)'/)[1], V); eq(readFileSync(new URL('plateformes.js', here), 'utf8').match(/VERSION = '([^']+)'/)[1], V);
    // Script hors ligne : chaque script de la page est mis en cache, dans le même ordre
    const html = readFileSync(new URL('index.html', here), 'utf8');
    const scripts = [...html.matchAll(/<script src="([^"]+)"/g)].map(m => './' + m[1]);
    const shell = eval(files['sw.js'].match(/const SHELL = (\[[^\]]+\])/)[1]);
    eq(scripts.filter(s0 => shell.includes(s0)), scripts);
    eq(scripts, ['./theme.js', './en.js', './en-moteur.js', './en-ig.js', './en-yt.js', './en-snap.js', './en-tt.js', './en-fb.js', './en-ms.js', './en-wa.js', './en-nf.js', './en-dc.js', './en-secrets.js', './i18n.js', './lexique.js', './plateformes.js', './kit.js', './geste.js', './cards.js', './lecture.js', './engine.js', './ig-app.js', './yt-engine.js', './yt-app.js', './snap-engine.js', './snap-app.js', './tt-engine.js', './tt-app.js', './fb-engine.js', './fb-app.js', './ms-engine.js', './ms-app.js', './wa-engine.js', './wa-app.js', './nf-engine.js', './nf-app.js', './dc-engine.js', './dc-app.js', './qr.js', './eggs.js', './secrets.js', './app.js']);
    assert.match(readFileSync(new URL('README.md', here), 'utf8'), new RegExp('^## Nouveautés de la ' + V.replace(/\./g, '\\.'), 'm'));
    // Sauvegarde : les magasins TikTok en font partie, les statistiques sont recalculées à la restauration
    assert.ok(E.MODULES.tiktok.rebuiltKv.test('ttagg|tt') && E.MODULES.tiktok.rebuiltKv.test('ttcorpus|tt') && !E.MODULES.tiktok.rebuiltKv.test('ttprof|tt'));
  });
}
