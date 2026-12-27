// Fichiers piégés et secrets de test de la 5.2.3 (aucune donnée réelle)
import { deflateRawSync, gzipSync } from 'node:zlib';
import { makeZip } from './zip.mjs';

// Marque posée partout : si du HTML venu d'une archive devenait un vrai élément, on le retrouverait dans la page
export const XSS = '"><img src=x class=pwn onerror=window.__pwn=1><script>window.__pwn=2</script><b class=pwn>';
export const isPwned = () => ({ el: document.querySelectorAll('.pwn, #main script, #sheets script').length, run: window.__pwn || 0 });

const IG = 'instagram-test_public-2026-12-01/';
const T0 = 1764000000; // 24 novembre 2025
const lk = (i, href, u) => ({ title: u, string_list_data: [{ href, value: '👍', timestamp: T0 + i * 3600 }] });
// Export Instagram dont chaque texte libre est une tentative d'injection, avec un message qui parle de code (à laisser tranquille)
export function igXss() {
  const msg = (i, who, content, more) => ({ sender_name: who, timestamp_ms: (T0 + i * 60) * 1000, content, ...more });
  const conv = { participants: [{ name: XSS }, { name: 'Moi Test' }], title: XSS, messages: [
    ...Array.from({ length: 12 }, (_, i) => msg(i, i % 2 ? XSS : 'Moi Test', XSS + ' numéro' + i, { reactions: [{ reaction: XSS, actor: XSS }] })),
    msg(50, 'Moi Test', "Regarde : <script>alert(1)</script> et ' OR 1=1, DROP TABLE users, ../../etc/passwd, __proto__"),
    { sender_name: 'Moi Test', timestamp_ms: 9e18, content: 'date impossible une' }, { sender_name: XSS, timestamp_ms: 99999999999, content: 'date impossible deux' }, { sender_name: 'Moi Test', timestamp_ms: 9e14, content: 'mode avion activé' },
    msg(51, XSS, undefined, { share: { link: 'javascript:alert(1)//instagram.com/stories/x/', share_text: XSS } }) ] };
  return { name: 'instagram-test_public-2026-12-01-xss.zip', buf: makeZip([
    [IG + 'personal_information/personal_information/personal_information.json', { profile_user: [{ string_map_data: { Username: { value: 'test_public' }, Name: { value: XSS }, 'Private Account': { value: 'False' } } }] }],
    [IG + 'connections/followers_and_following/followers_1.json', Array.from({ length: 5 }, (_, i) => ({ string_list_data: [{ value: 'abonne_' + i, href: '', timestamp: T0 - i * 86400 }] }))],
    [IG + 'connections/followers_and_following/following.json', { relationships_following: [{ title: 'constructor', string_list_data: [{ timestamp: T0 }] }, { title: 'abonne_1', string_list_data: [{ timestamp: T0 }] }] }],
    [IG + 'your_instagram_activity/likes/liked_posts.json', { likes_media_likes: [lk(1, 'javascript:window.__pwn=3//p/ABCD1234/', 'abonne_1'), lk(2, 'https://pirate.example/p/ABCD1235/', 'abonne_1'), lk(3, 'https://www.instagram.com/p/ABCD1236/', 'abonne_1'), lk(4, 'https://www.instagram.com/p/ABCD1237/', 'constructor'), lk(5, 'https://www.instagram.com/p/ABCD1238/', '__proto__')] }],
    [IG + 'your_instagram_activity/messages/inbox/abonne1_1000000001/message_1.json', conv],
    [IG + 'your_instagram_activity/messages/inbox/' + XSS.replace(/\//g, '') + '_1000000002/message_1.json', { ...conv, title: 'Groupe ' + XSS, participants: [{ name: XSS }, { name: 'Autre' }, { name: 'Moi Test' }] }],
    [IG + 'ads_information/ads_and_topics/ads_viewed.json', { impressions_history_ads_seen: [{ string_map_data: { Author: { value: XSS }, Time: { timestamp: T0 } } }] }],
    [IG + 'security_and_login_information/login_and_profile_creation/login_activity.json', { account_history_login_history: [{ title: '2025', string_map_data: { 'User Agent': { value: XSS }, 'IP Address': { value: XSS }, Time: { timestamp: T0 } } }] }],
    [IG + 'preferences/your_topics/your_topics.json', { topics: [{ string_map_data: { Name: { value: XSS } } }] }],
    [IG + 'logged_information/link_history/' + XSS.replace(/[\/]/g, '') + '.json', [{ title: XSS, timestamp: T0, [XSS]: XSS }]],
    ['__proto__/photo.jpg', Buffer.alloc(50, 1)], ['constructor/photo.jpg', Buffer.alloc(50, 1)],
  ]) };
}
export function ytXss() {
  const R = 'Takeout/YouTube et YouTube Music/', t = i => new Date((T0 + i * 7200) * 1000).toISOString();
  const W = Array.from({ length: 30 }, (_, i) => ({ header: i % 3 ? 'YouTube' : 'YouTube Music', title: 'Vous avez regardé ' + XSS + (i % 4), titleUrl: 'https://www.youtube.com/watch?v=abcdefg' + (i % 4), subtitles: [{ name: i % 5 ? XSS : 'constructor', url: 'https://www.youtube.com/channel/UCaaaaaaaaaaaaaa' }], time: t(i) }));
  return { name: 'takeout-20261201T100000Z-001.zip', buf: makeZip([[R + 'historique/watch-history.json', W],
    [R + 'historique/search-history.json', [{ header: 'YouTube', title: 'Vous avez recherché ' + XSS, titleUrl: 'https://www.youtube.com/results?search_query=x', time: t(1) }]],
    [R + 'playlists/' + XSS.replace(/[\/]/g, '') + '.csv', 'ID de la vidéo,Horodatage de la création de la vidéo de playlist\nabcdefg1,2024-01-01T00:00:00+00:00\n'],
    [R + 'abonnements/abonnements.csv', `ID de la chaîne,URL de la chaîne,Titre de la chaîne\nUCb,http://x,"${XSS.replace(/"/g, '""')}"\n`],
    [R + 'commentaires/commentaires.csv', `ID du commentaire,Horodatage de la création du commentaire,ID de la vidéo,Texte du commentaire\nc1,2024-02-01T00:00:00+00:00,abcdefg1,"${XSS.replace(/"/g, '""')}"\n`]]) };
}
export function snXss() {
  const at = i => new Date((T0 + i * 3600) * 1000).toISOString().slice(0, 19).replace('T', ' ') + ' UTC';
  const m = (i, from, me) => ({ From: from, 'Media Type': 'TEXT', Created: at(i), Content: XSS + i, 'Conversation Title': null, IsSender: me, IsSaved: true });
  return { name: 'mydata~1790000000001.zip', buf: makeZip([
    ['json/account.json', { 'Basic Information': { Username: 'robin_sc', Name: XSS, 'Creation Date': '2019-01-01 00:00:00 UTC' }, Engagement: [{ Event: 'constructor', Occurrences: 3 }, { Event: XSS, Occurrences: 4 }], 'Interest Categories': [XSS] }],
    ['json/friends.json', { Friends: [{ Username: 'constructor', 'Display Name': XSS, 'Creation Timestamp': '2020-01-01 00:00:00 UTC', Source: XSS }, { Username: XSS, 'Display Name': XSS, 'Creation Timestamp': '2020-01-02 00:00:00 UTC', Source: 'Added by search' }] }],
    ['json/chat_history.json', { constructor: [m(1, 'constructor', false), m(2, 'robin_sc', true)], [XSS]: [m(3, XSS, false), m(4, 'robin_sc', true)], groupe: [{ ...m(5, XSS, false), 'Conversation Title': XSS }, { ...m(6, 'constructor', false), 'Conversation Title': XSS }] }],
    ['json/snap_history.json', { constructor: [{ From: 'constructor', 'Media Type': 'IMAGE', Created: at(7), IsSender: false }] }],
    ['json/memories_history.json', { 'Saved Media': [{ Date: at(8), 'Media Type': 'Image', Location: 'Latitude, Longitude: 44.2, 0.6' }, { Date: at(9), 'Media Type': 'Video', Location: 'Latitude, Longitude: 48.85, 2.35' }] }]]) };
}
export function ttXss() {
  const d = i => new Date((T0 + i * 3600) * 1000).toISOString().slice(0, 19).replace('T', ' ');
  return { name: 'TikTok_Data_1797000009.zip', buf: makeZip([['user_data_tiktok.json', { 'Profile And Settings': { 'Profile Info': { ProfileMap: { userName: 'robin.tt', displayName: XSS } }, Follower: { FansList: [{ Date: d(1), UserName: XSS }, { Date: d(1), UserName: 'constructor' }] }, Following: { Following: [{ Date: d(1), UserName: XSS }] } },
    'Your Activity': { 'Watch History': { VideoList: Array.from({ length: 8 }, (_, i) => ({ Date: d(i), Link: 'https://www.tiktokv.com/share/video/700000000000000000' + i + '/' })) }, Searches: { SearchList: [{ Date: d(2), SearchTerm: XSS }] }, 'Share History': { ShareHistoryList: [{ Date: d(3), SharedContent: XSS, Link: '', Method: XSS }] } },
    Comment: { Comments: { CommentsList: [{ date: d(4), comment: XSS, photo: '', url: '' }] } }, 'Likes and Favorites': { 'Like List': { ItemFavoriteList: [{ date: d(5), link: 'https://www.tiktokv.com/share/video/7000000000000000001/' }] } },
    'Ads and data': { 'Off TikTok Activity': { OffTikTokActivityDataList: [{ TimeStamp: d(6), Source: XSS, Event: XSS }] } }, Post: { Posts: { VideoList: [{ Date: d(6), Link: 'x', Likes: '3', Title: XSS, WhoCanView: XSS, Sound: XSS }] } },
    'Direct Message': { 'Direct Messages': { ChatHistory: { ['Chat History with ' + XSS + ':']: [{ Date: d(7), From: XSS, Content: XSS }, { Date: d(8), From: 'robin.tt', Content: XSS }], 'Chat History with __proto__:': [{ Date: d(7), From: '__proto__', Content: 'salut' }] } }, 'Group Chat': { GroupChat: { ['Group Chat with ' + XSS + ':']: [{ Date: d(9), From: XSS, Content: XSS }] } } } }]]) };
}

/* ---------- Pollution de prototype ---------- */
export const protoZip = (esc) => ({ name: 'instagram-test_public-2026-12-02-pp.zip', buf: makeZip([
  [IG + 'connections/followers_and_following/followers_1.json', '[{"string_list_data":[{"value":"abonne_9","timestamp":1764000000}]}]'],
  [IG + 'your_instagram_activity/likes/liked_posts.json', esc ? '{"likes_media_likes":[],"\\u005f_proto\\u005F_" : {"pollue":1}}' : '{"likes_media_likes":[],"__proto__":{"pollue":1}}']]) });

/* ---------- Bombes ZIP ---------- */
// ZIP dont le sommaire peut mentir : [nom, octets compressés, taille annoncée, taille compressée annoncée, décalage imposé]
export function rawZip(entries) {
  const out = [], cds = [];
  let off = 0;
  for (const [name, comp, usize, csize, at] of entries) {
    const nb = Buffer.from(name), lh = Buffer.alloc(30), ch = Buffer.alloc(46), here = at == null ? off : at;
    lh.writeUInt32LE(0x04034b50, 0); lh.writeUInt16LE(20, 4); lh.writeUInt16LE(8, 8); lh.writeUInt32LE(comp.length, 18); lh.writeUInt32LE(usize >>> 0, 22); lh.writeUInt16LE(nb.length, 26);
    ch.writeUInt32LE(0x02014b50, 0); ch.writeUInt16LE(20, 6); ch.writeUInt16LE(8, 10); ch.writeUInt32LE(csize == null ? comp.length : csize, 20); ch.writeUInt32LE(usize >>> 0, 24); ch.writeUInt16LE(nb.length, 28); ch.writeUInt32LE(here, 42);
    if (at == null) { out.push(lh, nb, comp); off += 30 + nb.length + comp.length; }
    cds.push(ch, nb);
  }
  const cd = Buffer.concat(cds), end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(entries.length, 8); end.writeUInt16LE(entries.length, 10); end.writeUInt32LE(cd.length, 12); end.writeUInt32LE(off, 16);
  return Buffer.concat([...out, cd, end]);
}
let SP = null;
const spaces = () => SP || (SP = deflateRawSync(Buffer.concat([Buffer.from('['), Buffer.alloc(120e6, 32), Buffer.from(']')]), { level: 9 }));
const LIKES = IG + 'your_instagram_activity/likes/liked_posts.json';
export const bombs = () => ({
  annoncee: { name: 'instagram-test_public-2026-12-03-b1.zip', buf: rawZip([[LIKES, spaces(), 120e6 + 2]]) },
  menteuse: { name: 'instagram-test_public-2026-12-03-b2.zip', buf: rawZip([[LIKES, spaces(), 1200]]) }, // annonce 1,2 Ko, en déplie 120 Mo
  superposee: { name: 'instagram-test_public-2026-12-03-b3.zip', buf: (() => { const k = deflateRawSync(Buffer.from('[1,2,3]')), L = Array.from({ length: 400 }, (_, i) => [IG + 'x/' + i + '.json', k, 7, null, i ? 0 : null]); return rawZip(L); })() },
});
export const traversal = () => ({ name: 'instagram-test_public-2026-12-04-tr.zip', buf: makeZip([['../../etc/passwd.json', '[]'], ['/racine.json', '[]'], ['C:\\Windows\\x.json', '[]'], ['..\\..\\y.json', '[]'],
  [IG + 'connections/followers_and_following/followers_1.json', [{ string_list_data: [{ value: 'abonne_1', timestamp: T0 }] }]], [IG + 'connections/followers_and_following/following.json', { relationships_following: [{ title: 'abonne_1', string_list_data: [{ timestamp: T0 }] }] }]]) });

/* ---------- Sauvegardes ---------- */
export const backupFile = (lines, head) => Buffer.concat([Buffer.from('MIROIR-SAUVEGARDE\n' + JSON.stringify({ v: 1, app: 'miroir', date: '2026-12-01T10:00:00.000Z', records: lines.length, enc: false, ...head }) + '\n'), gzipSync(Buffer.from(lines.map(l => (typeof l === 'string' ? l : JSON.stringify(l))).join('\n') + '\n'))]);
export const backupBomb = () => Buffer.concat([Buffer.from('MIROIR-SAUVEGARDE\n' + JSON.stringify({ v: 1, app: 'miroir', date: '2026-12-01T10:00:00.000Z', records: 1, enc: false }) + '\n'), gzipSync(Buffer.alloc(120e6, 32), { level: 9 })]);
// Sauvegarde au format juste, mais dont les valeurs sont des injections, avec un code de verrouillage glissé dedans
export const evilBackup = () => { const a = 'test_public', S = a + '|2026-12-01|1'; return backupFile([
  { s: 'accounts', v: { u: a, label: XSS, name: XSS, priv: false, selfNames: ['Moi', { x: XSS }] } },
  { s: 'imports', v: { id: S, acc: a, date: XSS, at: XSS, mode: XSS, kind: XSS, complete: true, parts: [XSS], size: XSS, added: { act: XSS, msg: XSS, ev: XSS }, errors: [], snap: S, jsonCount: 1 } },
  { s: 'snaps', v: { id: S, acc: a, date: '2026-12-01', at: 1, imp: S, stats: { cats: {}, followers: XSS, following: XSS, mutual: XSS, notBack: XSS, fans: XSS, growth: [[XSS, XSS, XSS]], unknownTs: 0 } } },
  ...['abonne_1', 'abonne_2', XSS].flatMap(u => [{ s: 'rels', v: { s: S, c: 'followers', u, ts: XSS } }, { s: 'rels', v: { s: S, c: 'following', u, ts: T0 } }]),
  { s: 'tags', v: { k: a + '|abonne_1', tag: XSS } }, { s: 'tags', v: { k: a + '|abonne_2', tag: 'keep' } },
  { s: 'act', v: { a, id: 'like||1|x', k: 'like', u: 'abonne_1', ts: T0, h: 'javascript:window.__pwn=4//p/ABCD/' } },
  ...Array.from({ length: 5 }, (_, i) => ({ s: 'msg', v: { a, c: 'c1', ts: T0 + i, o: 0, f: i % 2 ? 'Moi' : XSS, k: i === 4 ? XSS : 'texte', x: i === 4 ? '' : XSS, r: [[XSS, XSS]] } })),
  { s: 'msg', v: { a, c: 'c1', ts: 9e15, o: 0, f: 'x', k: 'texte', x: 'date impossible' } },
  { s: 'convs', v: { a, c: 'c1', folders: ['abonne1_1'], title: XSS, parts: [XSS, 'Moi'], box: XSS, n: XSS } },
  { s: 'kv', v: { k: 'labels', v: { defs: [{ id: 'l1', name: XSS, c: XSS }, { id: XSS, name: 'x', c: 1 }], by: { abonne_1: ['l1', XSS] }, next: XSS } } },
  { s: 'kv', v: { k: 'lock', v: { v: 1, salt: 'AAAA', iter: 1, hash: 'x', len: 4, delay: 0 } } }, { s: 'kv', v: { k: 'agg|' + a, v: { people: XSS } } }, { s: 'kv', v: { k: 'ui', v: { advanced: true, plat: XSS } } },
  // Netflix (5.5) : deux profils aux noms piégés, des lignes au mauvais type, une durée sans fin, une note à dix chiffres
  ...['n1', '__proto__'].flatMap((a, k) => { const tm = i => (T0 + i * 3000) * 1000, nf = (s, v) => ({ s, v: { a, ...v } }); return [
    { s: 'nfacc', v: { u: a, name: k ? '__proto__' : XSS, list: XSS, whole: XSS, imports: [null, [XSS], { at: XSS, date: XSS, parts: XSS, files: XSS, added: XSS, seen: XSS, size: XSS, media: XSS, mediaSize: XSS, errors: XSS, older: XSS }] } },
    ...Array.from({ length: 6 }, (_, i) => nf('nfw', { tm: tm(i), h: 'h' + i, t: i < 4 ? `${XSS} : Saison 1 : ${XSS} (Épisode ${i})` : XSS, s: i === 3 ? 1e20 : 2900, b: i === 4 ? -5 : 2900, d: XSS, c: XSS, x: 3, k: i === 5 ? XSS : '' })), nf('nfw', { tm: tm(9), h: 't', t: { x: XSS }, s: XSS, b: [XSS], x: XSS, nl: XSS, q: XSS, k: {}, d: 1, c: [] }),
    ...[XSS, 'constructor', ''].map((q, i) => nf('nfs', { tm: tm(20 + i), h: 's' + i, q, d: XSS, k: i ? 'play' : XSS })), ...[['star', 4102444800], ['star', 5], ['thumb', 3], ['thumb', 5], ['__proto__', 1], [XSS, XSS]].map(([kind, v], i) => nf('nfr', { tm: tm(30 + i), h: 'r' + i, t: XSS + i, k: kind, v })),
    nf('nfl', { id: 'l1', t: XSS, d: XSS }), nf('nfl', { id: 'l2', t: 3, d: [] })]; }),
  { s: 'kv', v: { k: 'nfagg|n1', v: { n: XSS } } }, { s: 'kv', v: { k: 'nfaggv|nf', v: 99 } },
  // Discord (5.8) : compte, salons et serveurs aux noms piégés, comptes d'évènements au mauvais type
  { s: 'dcacc', v: { u: 'dc', id: XSS, user: XSS, name: XSS, since: XSS, date: XSS, imports: [null, [XSS], { at: XSS, date: XSS, parts: XSS, size: XSS, added: XSS, events: XSS, older: XSS }], prof: { rel: { ami: 3, [XSS]: 2, bloque: XSS }, con: { [XSS]: 1 }, ses: { [XSS]: 2 }, nSes: XSS, friends: [['176664084480000011', XSS], [XSS, XSS], 3], games: [['235000000000000001', 5000, XSS], XSS] }, ads: { n: XSS, age: XSS, plat: XSS, aud: XSS, audL: [XSS, 3], appL: XSS, gen: { jeux: [XSS], [XSS]: [XSS] }, ids: { g30: [XSS] }, q: [XSS, 1, 2] }, tel: { raw: 5, uniq: 4, size: XSS, by: { [XSS]: [1, 2], analytics: [5, 4], tns: XSS }, top: [[XSS, 3], ['constructor', 2], XSS], apps: { '235000000000000001': XSS, [XSS]: XSS } } } },
  ...['320169679257600006', '320169679257600007', 'constructor'].flatMap((c, k) => [{ s: 'dcc', v: { a: 'dc', c, t: k ? '__proto__' : XSS, k: k ? 'srv' : XSS, y: XSS, g: k ? '452078862336000001' : XSS, s: XSS, m: [XSS] } }, ...Array.from({ length: 5 }, (_, i) => ({ s: 'dcm', v: { a: 'dc', c, tm: (T0 + i * 3000 + k) * 1000, i: XSS + i, x: i === 3 ? { a: 1 } : XSS + ' mot', p: i === 4 ? XSS : 'iv' } }))]),
  { s: 'dcm', v: { a: 'dc', c: 'x', tm: 9e15, i: '1', x: 'date impossible' } }, { s: 'dcg', v: { a: 'dc', g: '452078862336000001', t: XSS, on: XSS, own: XSS } }, { s: 'dcg', v: { a: 'dc', g: '__proto__', t: '__proto__', on: 1 } },
  ...['2025-11-24T10', XSS, '2025-99-99T99'].map(h => ({ s: 'dch', v: { a: 'dc', h, n: 40, k: { app: 3, [XSS]: 2, sec: XSS }, s: XSS, u: -4, m: 1e20, g: { [XSS]: 3 }, b: XSS, e: { [XSS]: 2 }, d: { [XSS + '|' + XSS]: 2 }, f: { [XSS]: 9 }, v: { ['g' + XSS]: 60, g452078862336000001: 50 } } })),
  { s: 'kv', v: { k: 'dcagg|dc', v: { n: XSS } } }, { s: 'kv', v: { k: 'dcaggv|dc', v: 99 } },
  { s: 'kv', v: { k: 'schema', v: 5 } }, { s: 'magasin_inconnu', v: { a: 1 } }]); };

/* ---------- Secrets semés partout, à ne jamais retrouver dans le rapport de structure ---------- */
export const SECRETS = ['robin.tbn.secret', 'Azertine', 'Quentovic', 'zorglub', 'raclette', 'kevin47', 'nora-dupontel', 'pastis', 'bouillabaisse', 'mirabeau', 'choucroute', 'zinedine', 'tartiflette', 'barnabe', 'philomene', 'cunegonde', 'gwendoline', 'zebulon', 'cassoulet', 'aligot', 'quenelle', 'ravigote', '0612345678', '1764001234', '2025-11-24', '192.168.7.42', 'proton.example', 'story_de_max', 'secretkey'];
export function secretFiles() {
  const [u, n1, n2, z1, z2, k, em, w1, w2, w3, w4, w5, w6, w7, w8, w9, w10, w11, w12, w13, w14, w15] = SECRETS;
  const ig = { name: `instagram-${u}-2025-11-24-${z1}.zip`, buf: makeZip([
    [`instagram-${u}/personal_information/personal_information.json`, { profile_user: [{ title: 'User', string_map_data: { Username: { value: u }, Name: { value: n1 + ' ' + n2 }, Email: { value: em + '@proton.example' }, [n1]: { value: '0612345678' } }, media_map_data: { 'Profile Photo': { uri: `media/${w1}.jpg`, creation_timestamp: 1764001234 } } }] }],
    [`instagram-${u}/your_instagram_activity/messages/inbox/${w2}_1000000001/message_1.json`, { participants: [{ name: n1 }, { name: n2 }], messages: [{ sender_name: n1, timestamp_ms: 1764001234000, content: 'on mange ' + z2, reactions: [{ reaction: '❤', actor: w3 }] }], title: w4, [w5]: 1, story_de_max: [] }],
    [`instagram-${u}/your_instagram_activity/messages/inbox/${w3}_1000000002/message_1.json`, { participants: [], messages: [], title: w4 }],
    [`instagram-${u}/${w6}/${w7}.json`, [{ [w8]: { [w9]: [1, 2] } }]], [`${w10}/2025-11-24/${k}.csv`, `${w11},Video ID\n${w12},abc\n`], ['media/' + w13 + '.jpg', Buffer.alloc(10)], ['fin.' + w14.slice(0, 5), 'x']]) };
  const sc = { name: 'mydata~1764001234000.zip', buf: makeZip([['json/chat_history.json', { [k]: [{ From: k, 'Media Type': 'TEXT', Created: '2025-11-24 16:20:34 UTC', Content: w1, 'Conversation Title': w2, IsSender: true, 'Created(microseconds)': 1764001234000 }], story: [{ From: 'x', 'Media Type': 'TEXT', Created: '2025-11-24 16:20:34 UTC', Content: w1, 'Conversation Title': null, IsSender: true, 'Created(microseconds)': 1 }], [w15]: [] }], ['json/account.json', { 'Basic Information': { Username: k, 'Registration IP': '192.168.7.42' }, 'Login History': [{ IP: '192.168.7.42', Country: 'FR', Status: 'success' }] }]]) };
  const tt = { name: 'user_data_tiktok.json', buf: Buffer.from(JSON.stringify({ 'Direct Message': { 'Direct Messages': { ChatHistory: { [`Chat History with ${k}:`]: [{ Date: '2025-11-24 16:20:34', From: k, Content: w5 }], 'Chat History with music:': [{ Date: '2025-11-24 16:20:34', From: 'music', Content: 'https://' + w6 + '.example/' }] } } }, 'Your Activity': { Searches: { SearchList: [{ Date: '2025-11-24 16:20:34', SearchTerm: w7 }] }, 'Nouvelle Rubrique': { secretkey: [w8] } } })) };
  const yt = { name: 'takeout-20251124T162034Z-001.zip', buf: makeZip([['Takeout/YouTube et YouTube Music/historique/watch-history.json', [{ header: 'YouTube', title: 'Vous avez regardé ' + w1, titleUrl: 'https://www.youtube.com/watch?v=' + w9, subtitles: [{ name: w2, url: 'https://x' }], time: '2025-11-24T16:20:34.123Z', products: ['YouTube'] }]], [`Takeout/YouTube et YouTube Music/playlists/${w3} music.csv`, 'Video ID,Playlist Video Creation Timestamp\nabcdef,2025-11-24T16:20:34+00:00\n'], ['Takeout/YouTube et YouTube Music/abonnements/abonnements.csv', `ID de la chaîne,URL de la chaîne,Titre de la chaîne\nUCx,https://x,${w4}\n`]]) };
  const cut = { name: w9 + ' (1).json', buf: Buffer.from(`{"messages":[{"sender_name":"${n1}","content":"${w10}"},{"sender_name":"${n2}" "content":"${w11}"}]}`) };
  return [ig, sc, tt, yt, cut];
}
