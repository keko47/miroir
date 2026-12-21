// Exports Snapchat synthétiques (« Mes données », format JSON), structure réelle d'un export récent, aucune donnée réelle.
// Reprend les subtilités de l'extrait fourni : « Created(microseconds) » en millisecondes, « Content » à null (notes vocales,
// messages non enregistrés), « IsSender » / « isSender », « Display Name » vide, sources « added by … », deux Souvenirs
// identiques à la même seconde, liens de téléchargement vides, et l'ancienne forme (« Received Saved Chat History »).
import { makeZip } from './zip.mjs';

const pad = x => String(x).padStart(2, '0');
const utc = t => { const d = new Date(t); return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())} UTC`; };
const U = (y, m, d, h = 12, mi = 0, s = 0, ms = 0) => Date.UTC(y, m - 1, d, h, mi, s, ms); // midi UTC : même jour du calendrier de UTC−11 à UTC+11
export const ME = 'robin_snap';

// Un message au format récent ; flag : clé du drapeau d'envoi (« IsSender » ou « isSender »)
function msg(from, type, t, content, o = {}) {
  const r = { From: from, 'Media Type': type, Created: utc(t), Content: content === undefined ? null : content, 'Conversation Title': o.title || null };
  r[o.flag || 'IsSender'] = from === ME;
  r['Created(microseconds)'] = t; // en réalité des millisecondes, comme dans les vrais exports
  r.IsSaved = !!o.saved;
  r['Media IDs'] = o.media || '';
  return r;
}
function snap(from, type, t, title) {
  return { From: from, 'Media Type': type, Created: utc(t), 'Conversation Title': title || null, IsSender: from === ME, 'Created(microseconds)': t };
}
const fr = (u, name, t, src) => ({ Username: u, 'Display Name': name, 'Creation Timestamp': utc(t), 'Last Modified Timestamp': utc(t), Source: src });

// Export n° 1 (11 déc. 2026) et n° 2 (20 déc. 2026, qui recouvre le premier et ajoute des nouveautés)
export function snapExports(now = new Date(2026, 11, 20, 12)) {
  const md = [now.getMonth() + 1, now.getDate()];
  const GROUP = '9c2f1e7a-4b1d-4e0a-9d3c-1a2b3c4d5e6f';
  // ---- Discussions ----
  const chat = { emma_s: [], lucas_b: [], [GROUP]: [], my_ai: [], nina_k: [], tom_old: [] };
  // Emma : la meilleure amie, discussions mêlées (textes accentués, notes vocales, médias, autocollants, partages)
  const E = chat.emma_s;
  for (let d = 0; d < 20; d++) {
    const day = U(2026, 11, 25 + d, 18);
    E.push(msg(ME, 'TEXT', day + 60000, d % 3 ? 'Salut ! Ça va ce soir ?' : 'On se voit au café demain ? 😂', { saved: d % 2 === 0 }));
    E.push(msg('emma_s', 'TEXT', day + 120000, d % 4 ? 'Oui carrément, à tout à l\'heure' : 'Trop bien 😂😂', { flag: 'isSender', saved: true }));
    if (d % 5 === 0) E.push(msg('emma_s', 'NOTE', day + 180000, null, { flag: 'isSender' }));
    if (d % 6 === 0) E.push(msg(ME, 'MEDIA', day + 240000, null, { media: 'b~abc' + d + ' | b~def' + d }));
    if (d % 7 === 0) E.push(msg('emma_s', 'STICKER', day + 300000, null, { flag: 'isSender' }));
    if (d === 3) E.push(msg(ME, 'SHARE', day + 360000, null));
  }
  // Deux textes de toi dans la même seconde (rang dans la seconde), et un message non enregistré (Content null)
  E.push(msg(ME, 'TEXT', U(2026, 12, 15, 21, 0, 5, 100), 'Premier', { saved: true }));
  E.push(msg(ME, 'TEXT', U(2026, 12, 15, 21, 0, 5, 700), 'Second', { saved: true }));
  E.push(msg('emma_s', 'TEXT', U(2026, 12, 16, 9), null, { flag: 'isSender' }));
  // Un message enregistré d'il y a un an, le même jour (« Ce jour-là »)
  E.push(msg('emma_s', 'TEXT', U(2025, md[0], md[1], 20), 'Joyeux anniversaire de rencontre 🎉', { flag: 'isSender', saved: true }));
  E.push(msg(ME, 'TEXT', U(2025, md[0], md[1], 20, 5), 'Déjà un an, incroyable', { saved: true }));
  // Lucas : messages, une capture d'écran de sa part, un message effacé, un appel manqué
  const L = chat.lucas_b;
  for (let d = 0; d < 6; d++) { L.push(msg('lucas_b', 'TEXT', U(2026, 12, 1 + d, 14), 'Tu as vu le match hier soir ?')); L.push(msg(ME, 'TEXT', U(2026, 12, 1 + d, 14, 3), 'Oui, quelle fin de match')); }
  L.push(msg('lucas_b', 'STATUSCONVERSATIONCAPTURESCREENSHOT', U(2026, 12, 3, 15), null));
  L.push(msg('lucas_b', 'STATUSCONVERSATIONCAPTURESCREENSHOT', U(2026, 12, 4, 15), null));
  L.push(msg(ME, 'STATUSERASEDMESSAGE', U(2026, 12, 4, 16), null));
  L.push(msg('lucas_b', 'STATUSCALLMISSEDAUDIO', U(2026, 12, 5, 22), null));
  // Groupe « Les potes 🍕 » : quatre participants
  const G = chat[GROUP], gt = 'Les potes 🍕';
  for (let i = 0; i < 15; i++) G.push(msg(['emma_s', 'lucas_b', 'nina_k', ME][i % 4], 'TEXT', U(2026, 12, 2 + (i % 7), 19, i), i % 4 === 3 ? 'Moi je ramène les pizzas' : 'Qui vient samedi ?', { title: gt }));
  // My AI : jamais un ami (hors classements)
  for (let i = 0; i < 4; i++) chat.my_ai.push(msg(i % 2 ? 'my_ai' : ME, 'TEXT', U(2026, 12, 10, 10, i), i % 2 ? 'Voici une idée de recette.' : 'Une idée de dîner ?'));
  // Nina : une note vocale reçue, de nuit (heure locale : 2 h à Paris)
  chat.nina_k.push(msg('nina_k', 'NOTE', U(2026, 12, 8, 1), null));
  chat.nina_k.push(msg(ME, 'TEXT', U(2026, 12, 8, 1, 4), 'Je dors pas non plus haha'));
  // Tom a changé de pseudo : l'historique garde « tom_old », la liste d'amis n'a que « tom_v » (ajouté 9 s avant le premier échange)
  chat.tom_old.push(msg('tom_old', 'TEXT', U(2026, 12, 14, 12, 0, 9), 'Coucou, ça roule ?'));
  for (const k of Object.keys(chat)) chat[k].sort((a, b) => Date.parse(b.Created.replace(' UTC', 'Z').replace(' ', 'T')) - Date.parse(a.Created.replace(' UTC', 'Z').replace(' ', 'T'))); // le plus récent d'abord
  // ---- Snaps ----
  const snaps = { emma_s: [], lucas_b: [], zoe_r: [], hugo_m: [], tom_old: [], [GROUP]: [] };
  // Emma : 12 jours de suite dans les deux sens jusqu'au 20 déc. (flamme en cours), un trou, puis 4 jours plus tôt
  for (let d = 0; d < 12; d++) { const day = U(2026, 12, 9 + d, 11); snaps.emma_s.push(snap(ME, d % 3 ? 'IMAGE' : 'VIDEO', day)); snaps.emma_s.push(snap('emma_s', 'IMAGE', day + 3600000)); }
  for (let d = 0; d < 4; d++) { const day = U(2026, 11, 28 + d, 11); snaps.emma_s.push(snap(ME, 'IMAGE', day)); snaps.emma_s.push(snap('emma_s', 'VIDEO', day + 3600000)); }
  // Lucas : 5 jours de suite, terminés le 6 déc. (flamme éteinte)
  for (let d = 0; d < 5; d++) { const day = U(2026, 12, 2 + d, 16); snaps.lucas_b.push(snap(ME, 'IMAGE', day)); snaps.lucas_b.push(snap('lucas_b', 'IMAGE', day + 600000)); }
  // Zoé : 8 snaps envoyés, aucun reçu ; Hugo : 6 reçus, aucun envoyé
  for (let i = 0; i < 8; i++) snaps.zoe_r.push(snap(ME, 'IMAGE', U(2026, 12, 1 + i, 20)));
  for (let i = 0; i < 6; i++) snaps.hugo_m.push(snap('hugo_m', 'VIDEO', U(2026, 12, 3 + i, 21)));
  snaps[GROUP].push(snap('nina_k', 'IMAGE', U(2026, 12, 7, 19), gt));
  // Tom : 14 déc. 13 h, 16 déc. 1 h 30 (compte pour le 15 : journée basculant à 4 h), 16 déc. 20 h (heure de Paris) → série de 3 jours
  snaps.tom_old.push(snap('tom_old', 'IMAGE', U(2026, 12, 16, 0, 30)), snap('tom_old', 'IMAGE', U(2026, 12, 16, 19)));
  for (const k of Object.keys(snaps)) snaps[k].sort((a, b) => b['Created(microseconds)'] - a['Created(microseconds)']);
  // ---- Amis ----
  const friendsJ = (extra) => ({
    Friends: [fr('emma_s', 'Emma 🌸', U(2019, 9, 2, 10), 'added by added me back'), fr('lucas_b', 'Lucas', U(2021, 7, 17, 9, 59, 7), 'added by group chat'), fr('nina_k', 'Nina', U(2023, md[0], md[1], 15), 'added by quick add'),
      fr('zoe_r', 'Zoé', U(2024, 2, 1), 'added by username'), fr('hugo_m', '', U(2024, 5, 5), 'added by snapcode'), fr('paul_d', 'Paul', U(2018, 4, 1), 'added by phone'), fr('lea_t', 'Léa', U(2022, 1, 1), 'added by quick add'),
      ...extra],
    'Friend Requests Sent': [fr('star_x', 'Star', U(2026, 10, 1), 'added by search')],
    'Blocked Users': [fr('spam_bot', 'Spam', U(2025, 3, 3), 'added by quick add')],
    'Deleted Friends': [fr('old_pal', 'Ancien pote', U(2026, 6, 6), 'added by username')],
    'Hidden Friend Suggestions': [], 'Ignored Snapchatters': [fr('ign_1', '', U(2025, 1, 1), 'added by quick add')], 'Pending Requests': [fr('fan_1', 'Fan', U(2026, 12, 1), 'added by quick add')],
  });
  // ---- Souvenirs ----
  const PARIS = '48.8566, 2.3522', MARS = '43.2965, 5.3698', LYON = '45.7640, 4.8357', NYC = '40.7128, -74.0060';
  const mem = (t, type, loc) => ({ Date: utc(t), 'Media Type': type, Location: loc == null ? '' : 'Latitude, Longitude: ' + loc, 'Download Link': '', 'Media Download Url': '' });
  const M = [];
  for (let i = 0; i < 18; i++) M.push(mem(U(2025, 1 + (i % 12), 3 + (i % 20), 15), i % 4 ? 'Image' : 'Video', PARIS));
  for (let d = 0; d < 3; d++) for (let k = 0; k < 2; k++) M.push(mem(U(2025, 7, 14 + d, 10 + k), 'Image', MARS)); // escapade de 3 jours à Marseille
  M.push(mem(U(2024, 10, 2, 12), 'Video', LYON));
  M.push(mem(U(2023, 8, 10, 16), 'Image', NYC)); // le plus lointain
  M.push(mem(U(2024, md[0], md[1], 13), 'Image', PARIS), mem(U(2025, md[0], md[1], 13), 'Video', PARIS)); // « Ce jour-là »
  M.push(mem(U(2026, 12, 18, 16, 43, 44), 'Image', PARIS), mem(U(2026, 12, 18, 16, 43, 44), 'Image', PARIS)); // deux Souvenirs identiques, comme dans l'extrait
  M.push(mem(U(2022, 5, 5), 'Image', '0.0, 0.0'), mem(U(2022, 6, 6), 'Video', null)); // sans lieu
  M.sort((a, b) => Date.parse(b.Date.replace(' UTC', 'Z').replace(' ', 'T')) - Date.parse(a.Date.replace(' UTC', 'Z').replace(' ', 'T')));
  // ---- Profil ----
  const account = { 'Basic Information': { Username: ME, Name: 'Robin', 'Creation Date': utc(U(2018, 3, 4, 10)), 'Registration IP': '203.0.113.9', Country: 'FR' },
    'Device Information': { Make: 'Google', Model: 'Pixel' }, 'Login History': [{ IP: '203.0.113.10', Country: 'FR', Created: utc(U(2026, 12, 1)), Status: 'success', Device: 'Pixel' }],
    'Email Address': 'robin@example.invalid', 'Phone Number': '+33600000000' };
  const profile = { 'App Profile': { Country: 'FR', 'Creation Time': utc(U(2018, 3, 4, 10)), 'In-app Language': 'fr' }, Demographics: { Cohort: '18-24' },
    Engagement: [{ Event: 'Application Opens', Occurrences: 12345 }, { Event: 'Story Views', Occurrences: 678 }], 'Interest Categories': ['Comédie', 'Jeux vidéo', 'Musique'] };
  const ranking = { Statistics: { Snapscore: '45678.0', 'Your Friends': '7' } }; // nombre décimal, comme dans un vrai ranking.json (5.1.2)
  const fake = k => Buffer.alloc(k, 9); // faux médias : jamais décompressés
  const J = o => JSON.stringify(o, null, 1);
  const T1 = 1797000000000, T2 = 1797780000000; // noms des archives : 11 et 20 déc. 2026
  // Export n° 1 : jusqu'au 11 déc. (snaps et discussions coupés à cette date), un ami de moins
  const cut = (obj, t, key) => Object.fromEntries(Object.entries(obj).map(([k, L]) => [k, L.filter(it => it[key] <= t)]));
  const chat1 = cut(chat, T1, 'Created(microseconds)'), snaps1 = cut(snaps, T1, 'Created(microseconds)');
  const p1 = [
    ['mydata~' + T1 + '/index.html', '<html><body>Mes données</body></html>'],
    ['mydata~' + T1 + '/json/account.json', J(account)],
    ['mydata~' + T1 + '/json/user_profile.json', J(profile)],
    ['mydata~' + T1 + '/json/friends.json', J(friendsJ([]))],
    ['mydata~' + T1 + '/json/chat_history.json', J(chat1)],
    ['mydata~' + T1 + '/json/snap_history.json', J(snaps1)],
    ['mydata~' + T1 + '/json/location_history.json', J({ 'Location History': [] })],
    ['mydata~' + T1 + '/html/chat_history.html', '<html>discussions</html>'],
    ['mydata~' + T1 + '/chat_media/2026-12-01_b~abc0.jpg', fake(30000)],
  ];
  // Export n° 2 : tout, plus les Souvenirs (avec leurs médias), le Score Snap, un ami arrivé (tom_v) et un parti (lea_t)
  const f2 = friendsJ([fr('tom_v', 'Tom', U(2026, 12, 14), 'added by quick add')]);
  f2.Friends = f2.Friends.filter(f => f.Username !== 'lea_t');
  const p2a = [
    ['json/account.json', J(account)], ['json/user_profile.json', J(profile)], ['json/ranking.json', J(ranking)], ['json/friends.json', J(f2)],
    ['json/chat_history.json', J(chat)], ['json/snap_history.json', J(snaps)], ['json/memories_history.json', J({ 'Saved Media': M })],
    ['json/bitmoji.json', J({ Bitmoji: {} })], ['html/index.html', '<html></html>'], ['html/friends.html', '<html>amis</html>'],
    ['memories/2026-12-18_aaa-main.jpg', fake(80000)], ['memories/2026-12-18_aaa-overlay.png', fake(20000)],
  ];
  const p2b = [['memories/2025-07-14_bbb-main.mp4', fake(300000)], ['memories/2025-07-15_ccc-main.jpg', fake(60000)]]; // 2e partie : médias seulement
  const all = obj => Object.values(obj).flat();
  const msgs = all(chat).filter(m => !/^STATUS/.test(m['Media Type']));
  const EXPECT = {
    user: ME, name: 'Robin', date1: '2026-12-11', date2: '2026-12-20',
    chat1: all(chat1).length, snaps1: all(snaps1).length, chat: all(chat).length, snaps: all(snaps).length, mem: M.length,
    msgs: msgs.length, msgsMe: msgs.filter(m => m.From === ME).length, notes: msgs.filter(m => m['Media Type'] === 'NOTE').length,
    friends1: 7, friends2: 7, newFriend: 'tom_v', goneFriend: 'lea_t', score: 45678, created: '2018-03-04',
    top: 'emma_s', serie: { u: 'emma_s', n: 26, cur: 26 }, serie2: { u: 'lucas_b', n: 6 }, serieTom: 3, renamed: { from: 'tom_old', to: 'tom_v', d: 9000 },
    noBack: 'zoe_r', noReply: 'hugo_m', shots: ['lucas_b', 2],
    group: 'Les potes 🍕', groupN: 15, memNoLoc: 2, memVid: M.filter(m => m['Media Type'] === 'Video').length, maxKmMin: 5800, trips: 3, md,
    media2: 6, // fichiers jamais ouverts dans l'export n° 2 : 2 pages web, 2 médias de la 1re partie, 2 de la 2e
  };
  return { chat, snaps, M, friends: f2, account, profile, ranking, GROUP, EXPECT,
    exp1: { name: 'mydata~' + T1 + '.zip', buf: makeZip(p1) },
    exp2: [{ name: 'mydata~' + T2 + '.zip', buf: makeZip(p2a) }, { name: 'mydata~' + T2 + '-2.zip', buf: makeZip(p2b) }] };
}

// Ancienne forme (exports d'avant 2023) : listes « Received Saved Chat History » / « Sent Saved Chat History », texte dans « Text »
export function snapOldChat() {
  const R = [{ From: 'emma_s', 'Media Type': 'TEXT', Created: '2021-05-01 18:00:00 UTC', Text: 'Ancien message gardé' }, { From: 'emma_s', 'Media Type': 'MEDIA', Created: '2021-05-01 18:01:00 UTC', Text: '' }];
  const S = [{ To: 'emma_s', 'Media Type': 'TEXT', Created: '2021-05-01 18:02:00 UTC', Text: 'Je l\'ai gardé aussi' }, { To: 'paul_d', 'Media Type': 'TEXT', Created: '2021/05/02 08:00:00 UTC', Text: 'Salut Paul' }];
  return { name: 'chat_history.json', buf: Buffer.from(JSON.stringify({ 'Received Saved Chat History': R, 'Sent Saved Chat History': S })), n: 4 };
}
// Archive « Mes données » demandée sans « Exporter des fichiers JSON » : des pages web seulement
export function snapHtmlOnly() {
  return { name: 'mydata~1790000000000.zip', buf: makeZip([['index.html', '<html></html>'], ['html/chat_history.html', '<html>x</html>'], ['html/friends.html', '<html>y</html>'], ['html/memories_history.html', '<html>z</html>'], ['memories/a.jpg', Buffer.alloc(4000, 1)]]) };
}
// Archive d'un autre compte Snapchat : refusée, jamais mêlée
export function snapOtherAccount() {
  return { name: 'mydata~1797790000000.zip', buf: makeZip([['json/account.json', JSON.stringify({ 'Basic Information': { Username: 'quelqu_un', Name: 'Autre' } })], ['json/friends.json', JSON.stringify({ Friends: [fr('x_y', 'X', U(2020, 1, 1), 'added by search')] })]]) };
}
// TikTok (5.2 à venir) : archive JSON et archive TXT
export function tiktokArchives() {
  const json = { Activity: { 'Video Browsing History': { VideoList: [{ Date: '2026-12-01 10:00:00', Link: 'https://www.tiktokv.com/share/video/1/' }] }, 'Like List': { ItemFavoriteList: [] } }, Profile: { 'Profile Information': { ProfileMap: { userName: 'robin' } } } };
  return {
    json: { name: 'TikTok_Data_1797000000.zip', buf: makeZip([['user_data_tiktok.json', JSON.stringify(json)]]) },
    txt: { name: 'TikTok_Data_1797000001.zip', buf: makeZip([['Activity/Browsing History.txt', 'Date: 2026-12-01 10:00:00\nVideo Link: https://www.tiktokv.com/share/video/1/'], ['Activity/Like List.txt', ''], ['Profile/Profile Info.txt', 'Username: robin']]) },
    single: { name: 'user_data_tiktok.json', buf: Buffer.from(JSON.stringify(json)) },
  };
}

// Archive massive pour le test de performance : n messages, s snaps, k Souvenirs, sur trois ans, 300 amis
export function snapMassive(n = 150000, s = 60000, k = 15000) {
  const t0 = Date.UTC(2024, 0, 1), span = Date.UTC(2026, 11, 1) - t0;
  const chat = {}, snaps = {}, friends = [];
  for (let i = 0; i < 300; i++) { const u = 'ami_' + i; chat[u] = []; snaps[u] = []; friends.push(fr(u, 'Ami ' + i, Date.UTC(2016 + (i % 10), i % 12, 1 + (i % 27)), ['added by quick add', 'added by username', 'added by added me back', 'added by phone'][i % 4])); }
  for (let i = 0; i < n; i++) { const u = 'ami_' + ((i * 7) % 300), t = t0 + Math.floor((span * i) / n); chat[u].push(msg(i % 2 ? ME : u, i % 9 ? 'TEXT' : 'NOTE', t, i % 9 ? `Message numéro ${i} à propos du match de samedi` : null, { saved: i % 3 === 0 })); }
  for (let i = 0; i < s; i++) { const u = 'ami_' + ((i * 11) % 300), t = t0 + Math.floor((span * i) / s); snaps[u].push(snap(i % 2 ? ME : u, i % 4 ? 'IMAGE' : 'VIDEO', t)); }
  const M = [];
  for (let i = 0; i < k; i++) M.push({ Date: utc(t0 + Math.floor((span * i) / k)), 'Media Type': i % 5 ? 'Image' : 'Video', Location: `Latitude, Longitude: ${(48.8 + (i % 40) * 0.05).toFixed(4)}, ${(2.3 + (i % 30) * 0.07).toFixed(4)}`, 'Download Link': '', 'Media Download Url': '' });
  const chatJ = JSON.stringify(chat), snapJ = JSON.stringify(snaps);
  return { name: 'mydata~1797780000000.zip', size: chatJ.length + snapJ.length, n, s, k,
    buf: makeZip([['json/account.json', JSON.stringify({ 'Basic Information': { Username: ME } })], ['json/friends.json', JSON.stringify({ Friends: friends })], ['json/chat_history.json', chatJ], ['json/snap_history.json', snapJ], ['json/memories_history.json', JSON.stringify({ 'Saved Media': M })], ['memories/gros.mp4', Buffer.alloc(2000000, 3)]]) };
}
