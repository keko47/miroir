// Exports TikTok de test (5.2), calqués sur le schéma réel audité de user_data_tiktok.json :
// sections dans l'ordre alphabétique de TikTok (les messages avant le profil), messages, j'aime et commentaires du plus récent
// au plus ancien, groupes, visionnages et recherches dans l'autre sens, activité hors TikTok mêlée et exportée deux fois,
// champs sensibles présents partout où TikTok les met (téléphone, e-mail, date de naissance, IP, identifiants publicitaires,
// liens signés des médias) : aucun ne doit arriver dans la base.
import { makeZip } from './zip.mjs';

export const TT_ME = 'robin.tt';
const pad = x => String(x).padStart(2, '0');
const U = (y, m, d, h, mi, s = 0) => Date.UTC(y, m - 1, d, h, mi, s);
export const fmtUTC = ms => { const d = new Date(ms); return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}`; };
export const vid = k => String(7300000000000000000n + BigInt(k));
const share = k => `https://www.tiktokv.com/share/video/${vid(k)}/`;
const web = (u, k) => `https://www.tiktok.com/@${u}/video/${vid(k)}?is_from_webapp=1`;

// Valeurs sensibles : jamais dans la base, ni en clair ni en morceau
export const SENSITIVE = {
  phone: '+33612345678', mail: 'robin.secret@example.com', birth: '01-Jan-2001', ip: '192.0.2.44', ip2: '198.51.100.7',
  gaid: '38400000-8cf0-11bd-b23e-10b96e40000d', idfa: 'AEBE52E7-03EE-455A-B3C4-E57283966239', idfv: 'B1C2D3E4-0000-4111-8222-933344445555', androidId: 'a1b2c3d4e5f60718',
  did: '7301000000000000123', webId: '7402000000000000456', sig: 'SECRETSIG', cdn: 'tiktokcdn', zip: '47240', street: '12 rue Secrète',
};
const SIGNED = `https://p16-sign-va.tiktokcdn.com/tos-maliva-avt-0068/abc~c5_720x720.jpeg?x-expires=1797000000&x-signature=${SENSITIVE.sig}%3D`;
const SIGNED_STICKER = `https://p77-sign.tiktokcdn-eu.com/obj/sticker/xyz.webp?x-expires=1797000000&x-signature=${SENSITIVE.sig}2`;

const sessionRows = (start, n, every, firstId) => Array.from({ length: n }, (_, i) => ({ Date: fmtUTC(start + i * every * 1000), Link: share(firstId + i) }));

/* ---------- Export 1 (10 déc. 2026) ---------- */
function watch1() {
  return [
    ...sessionRows(U(2026, 11, 28, 21, 30), 30, 25, 1),   // A : 30 vidéos, une toutes les 25 s
    ...sessionRows(U(2026, 11, 29, 0, 20), 12, 40, 31),   // B : 12 vidéos, de nuit (0 h 20 UTC)
    ...sessionRows(U(2026, 12, 5, 11, 0), 5, 30, 43),     // C : 5 vidéos…
    { Date: fmtUTC(U(2026, 12, 5, 11, 3)), Link: 'N/A' },  // … + une entrée sans lien
    ...sessionRows(U(2026, 12, 8, 18, 0), 8, 20, 48),     // D : 8 vidéos
  ];
}
const LIKES1 = [ // [id, date]
  [3, U(2026, 11, 28, 21, 31)], [5, U(2026, 11, 28, 21, 32)], [31, U(2026, 11, 29, 0, 21)], [48, U(2026, 12, 8, 18, 1)],
  [201, U(2026, 12, 7, 18, 5)],  // envoyée par alice le 7 déc. à 17 h 58 : aimée après réception
  [202, U(2026, 12, 1, 9, 0)],   // envoyée par alice le 6 déc. : aimée avant
  [300, U(2026, 10, 3, 12, 0)], [301, U(2026, 10, 20, 12, 0)], [302, U(2026, 11, 2, 12, 0)], [303, U(2026, 11, 15, 12, 0)],
];
const FAVS1 = [[203, U(2026, 12, 9, 21, 0)], [5, U(2026, 11, 28, 21, 33)], [304, U(2026, 11, 3, 8, 0)]];
const OFF = {
  E1: { TimeStamp: '2026-11-02 10:00:00', Source: 'Amazon', Event: 'LaunchAPP' },
  E2: { TimeStamp: '2026-10-15 09:00:00', Source: 'Decathlon', Event: 'Purchase' },
  E3: { TimeStamp: '2026-11-20 20:00:00', Source: 'Amazon', Event: 'ViewContent' },
  E4: { TimeStamp: '2026-12-01 08:00:00 UTC', Source: 'Vinted', Event: 'LaunchAPP' },
  E5: { TimeStamp: '2026-10-15 09:00:00', Source: 'Decathlon', Event: 'AddToCart' },
  E6: { TimeStamp: '2026-12-05 07:00:00', Source: 'Amazon', Event: 'LaunchAPP' },
  E7: { TimeStamp: '2026-12-14 12:00:00', Source: 'Decathlon', Event: 'Purchase' },
  E8: { TimeStamp: '2026-12-16 09:00:00 UTC', Source: 'Uber Eats', Event: 'Purchase' },
};
const noUTC = e => Object.assign({}, e, { TimeStamp: e.TimeStamp.replace(/ UTC$/, '') });

function aliceMsgs(extra) {
  const m = [ // du plus récent au plus ancien, comme TikTok
    { Date: fmtUTC(U(2026, 12, 9, 20, 0)), From: TT_ME, Content: 'Bonne nuit 🌙' },
    { Date: fmtUTC(U(2026, 12, 9, 19, 59)), From: 'alice_m', Content: share(203) },
    { Date: fmtUTC(U(2026, 12, 7, 18, 0)), From: 'alice_m', Content: 'trop drôle celle-là' },
    { Date: fmtUTC(U(2026, 12, 7, 17, 58)), From: 'alice_m', Content: web('humour', 201) },
    { Date: fmtUTC(U(2026, 12, 6, 12, 0)), From: 'alice_m', Content: share(202) },
    { Date: fmtUTC(U(2026, 12, 6, 11, 0)), From: 'alice_m', Content: share(204) },
    { Date: fmtUTC(U(2026, 12, 5, 10, 0)), From: TT_ME, Content: share(205) },
    { Date: fmtUTC(U(2026, 12, 5, 9, 59)), From: TT_ME, Content: 'regarde ça' },
    { Date: fmtUTC(U(2026, 12, 4, 9, 0)), From: 'alice_m', Content: SIGNED_STICKER },
    { Date: fmtUTC(U(2026, 12, 4, 8, 59)), From: 'alice_m', Content: 'https://www.instagram.com/p/ABC123/' },
    { Date: fmtUTC(U(2026, 12, 3, 22, 0)), From: TT_ME, Content: 'ok ok' },
    { Date: fmtUTC(U(2026, 12, 3, 22, 0)), From: TT_ME, Content: 'ok ok' }, // deux fois dans la même seconde : deux messages
    { Date: fmtUTC(U(2026, 12, 3, 21, 0)), From: 'alice_m', Content: 'Salut ! Tu as vu la vidéo de Léa ?' },
    { Date: fmtUTC(U(2026, 12, 2, 8, 0)), From: 'alice_m', Content: '' },
  ];
  return extra ? extra.concat(m) : m;
}
const bobMsgs = () => [
  { Date: fmtUTC(U(2026, 11, 20, 15, 0)), From: 'bob.l', Content: share(206) },
  { Date: fmtUTC(U(2026, 11, 20, 14, 0)), From: TT_ME, Content: 'salut bob' },
  { Date: fmtUTC(U(2026, 11, 19, 10, 0)), From: 'bob.l', Content: 'yo' },
];
const groupMsgs = () => [ // dans l'ordre du temps, comme TikTok pour les groupes
  { Date: fmtUTC(U(2026, 11, 25, 18, 0)), From: 'alice_m', Content: 'On se fait un ciné ?' },
  { Date: fmtUTC(U(2026, 11, 25, 18, 1)), From: 'chloe_x', Content: 'grave' },
  { Date: fmtUTC(U(2026, 11, 25, 18, 2)), From: TT_ME, Content: 'Je suis chaud' },
  { Date: fmtUTC(U(2026, 11, 25, 18, 3)), From: 'chloe_x', Content: share(207) },
  { Date: fmtUTC(U(2026, 11, 25, 18, 5)), From: 'alice_m', Content: '😂' },
];
const FANS1 = [['alice_m', U(2025, 3, 1, 10, 0)], ['bob.l', U(2025, 6, 10, 10, 0)], ['chloe_x', U(2026, 1, 15, 10, 0)], ['eve_f', U(2026, 5, 20, 10, 0)], ['dan_d', U(2026, 8, 1, 10, 0)]];
const FOLL1 = [['alice_m', U(2025, 2, 28, 10, 0)], ['bob.l', U(2025, 6, 11, 10, 0)], ['chloe_x', U(2026, 1, 16, 10, 0)], ['mila_s', U(2026, 4, 1, 10, 0)]];
const rowsOf = L => L.slice().reverse().map(([u, t]) => ({ Date: fmtUTC(t), UserName: u }));

function build(o) {
  const user = o.user || TT_ME;
  return {
    'Ads and data': { 'Ad Interests': { AdInterestCategories: 'Sport, Cuisine' }, 'Usage Data From Third-Party Apps And Websites': { OffTikTokActivityDataList: null } },
    'App Settings': { Settings: { SettingsMap: { 'Interests': 'Humour', 'Web ID': SENSITIVE.webId } }, 'Block List': { BlockList: null } },
    Comment: { Comments: { CommentsList: o.comments } },
    'Direct Message': {
      'Direct Messages': { ChatHistory: { 'Chat History with alice_m:': o.alice, 'Chat History with bob.l:': bobMsgs(), 'Chat History with ghost:': null } },
      'Group Chat': { GroupChat: { 'Group Chat with 7301234567890:': groupMsgs() } },
    },
    'Likes and Favorites': {
      'Favorite Effects': { FavoriteEffectsList: [{ Date: '2026-09-01 10:00:00', EffectLink: SIGNED }] },
      'Favorite Hashtags': { FavoriteHashtagList: null },
      'Favorite Sounds': { FavoriteSoundList: [{ Date: '2026-09-02 10:00:00', Link: 'https://www.tiktok.com/music/son-1' }, { Date: '2026-09-03 10:00:00', Link: 'https://www.tiktok.com/music/son-2' }] },
      'Favorite Videos': { FavoriteVideoList: o.favs.map(([k, t]) => ({ Date: fmtUTC(t), Link: share(k) })) },
      'Like List': { ItemFavoriteList: o.likes.slice().sort((p, q) => q[1] - p[1]).map(([k, t]) => ({ date: fmtUTC(t), link: share(k) })) },
    },
    Post: { Posts: { VideoList: [
      { Date: '2026-09-01 18:00:00', Link: `https://v16-webapp-prime.tiktok.com/video/tos/abc/?x-expires=1&x-signature=${SENSITIVE.sig}3`, Likes: o.postLikes, WhoCanView: 'Everyone', AllowComments: 'Yes', AllowStitches: 'Yes', AllowDuets: 'Yes', AllowStickers: 'Yes', AllowSharingToStory: 'Yes', ContentDisclosure: '', AIGeneratedContent: 'No', Sound: 'son original - robin.tt', Location: '', Title: 'Mon premier montage', AddYoursText: '', AlternativeText: '', CoverImage: SIGNED, Stickers: SIGNED_STICKER },
      { Date: '2026-11-20 18:00:00', Link: SIGNED, Likes: '56', WhoCanView: 'Friends', Sound: 'Lofi beats', Title: 'Coucher de soleil', CoverImage: SIGNED },
    ] } },
    'Profile And Settings': {
      'Autofill': { PhoneNumber: SENSITIVE.phone, Email: SENSITIVE.mail, FirstName: 'Robin', LastName: 'Secret', Address: SENSITIVE.street, ZipCode: SENSITIVE.zip },
      'Block List': { BlockList: [{ Date: '2026-07-07 10:00:00', UserName: 'troll_99' }] },
      Follower: { FansList: rowsOf(o.fans) },
      Following: { Following: rowsOf(o.follow) },
      'Off TikTok Activity': { OffTikTokActivityDataList: o.offA },
      'Profile Info': { ProfileMap: {
        PlatformInfo: [{ Platform: 'Instagram', Name: 'robin.insta' }], aiSelf: SIGNED, bioDescription: 'Bio perso', birthDate: SENSITIVE.birth, displayName: 'Robin',
        emailAddress: SENSITIVE.mail, followerCount: o.fans.length, followingCount: o.follow.length, likesReceived: o.likesRecv, profilePhoto: SIGNED,
        profileVideo: SIGNED, telephoneNumber: SENSITIVE.phone, userName: user, accountRegion: 'FR',
      } },
      ProfileViews: { ProfileViewList: o.views.map(([u, t]) => ({ Date: fmtUTC(t) + ' UTC', Username: u })) },
    },
    'TikTok Live': { 'Go Live History': { GoLiveList: null }, 'Watch Live History': { WatchLiveMap: {} } },
    'Your Activity': {
      'Activity Summary': { ActivitySummaryMap: o.summary },
      Device: { DeviceList: [{ DeviceModel: 'SM-A546B', DeviceSystem: 'Android 15', GAID: SENSITIVE.gaid, IDFA: SENSITIVE.idfa, IDFV: SENSITIVE.idfv, 'Android ID': SENSITIVE.androidId, DID: SENSITIVE.did }] },
      'Login History': { LoginHistoryList: [{ Date: '2026-12-01 10:00:00', IP: SENSITIVE.ip, DeviceModel: 'SM-A546B', DeviceSystem: 'Android 15', NetworkType: 'wifi', Carrier: 'Orange' }, { Date: '2026-12-02 10:00:00', IP: SENSITIVE.ip2 }] },
      'Off TikTok Activity': { OffTikTokActivityDataList: o.offB },
      Reposts: { RepostList: [{ Date: '2026-11-05 10:00:00', Link: share(320) }, { Date: '2026-12-06 10:00:00', Link: share(321) }] },
      Searches: { SearchList: o.searches.map(([t, q]) => ({ Date: fmtUTC(t), SearchTerm: q })) },
      'Share History': { ShareHistoryList: [
        { Date: '2026-12-05 10:00:00', SharedContent: 'video', Link: share(205), Method: 'chat_merge' },
        { Date: '2026-11-10 09:00:00', SharedContent: 'video', Link: share(312), Method: 'copy_link' },
        { Date: '2026-11-11 09:00:00', SharedContent: 'video', Link: share(313), Method: 'instagram' },
      ] },
      Status: { 'Status List': [{ Resolution: '1080p', 'App Version': '37.0', IDFA: SENSITIVE.idfa }] },
      'Watch History': { VideoList: o.watch },
    },
  };
}
const SEARCHES1 = [[U(2026, 10, 5, 10, 0), 'recette crêpes'], [U(2026, 11, 1, 11, 0), 'astuce vélo'], [U(2026, 11, 20, 12, 0), 'recette crêpes'], [U(2026, 12, 2, 13, 0), 'Léa Dupont'], [U(2026, 12, 8, 14, 0), 'chat drôle']];
const COMMENTS1 = [ // du plus récent au plus ancien, dates suivies de « UTC »
  { date: '2026-12-08 19:00:00 UTC', comment: 'Incroyable 😍', photo: 'N/A', url: '', originalPostUrl: web('art', 48) },
  { date: '2026-12-01 10:00:00 UTC', comment: 'trop drôle', photo: SIGNED, url: '', originalPostUrl: 'N/A' },
  { date: '2026-11-15 08:00:00 UTC', comment: "Merci pour l'astuce", photo: 'N/A', url: '', originalPostUrl: share(310) },
  { date: '2026-10-02 12:00:00 UTC', comment: 'trop bien', photo: 'N/A', url: '', originalPostUrl: share(311) },
];
const VIEWS1 = [['alice_m', U(2026, 12, 1, 10, 0)], ['zoe_k', U(2026, 12, 3, 10, 0)], ['alice_m', U(2026, 12, 5, 10, 0)]];
const name = ms => `TikTok_Data_${Math.floor(ms / 1000)}.zip`;

export function tiktokExport1(user) {
  const j = build({ user, watch: watch1(), likes: LIKES1, favs: FAVS1, alice: aliceMsgs(), comments: COMMENTS1, searches: SEARCHES1, fans: FANS1, follow: FOLL1, views: VIEWS1,
    offA: [OFF.E3, OFF.E1, OFF.E6, OFF.E2, OFF.E5, OFF.E4], offB: [OFF.E6, OFF.E2, noUTC(OFF.E4), OFF.E1, OFF.E3, OFF.E5], postLikes: '1,234', likesRecv: '1,290',
    summary: { videosCommentedOnSinceAccountRegistration: 52, videosSharedSinceAccountRegistration: 14, videosWatchedToTheEndSinceAccountRegistration: 31452 } });
  const text = JSON.stringify(j, null, 2);
  return { json: j, text, name: name(U(2026, 12, 10, 9, 0)), buf: makeZip([['user_data_tiktok.json', text]]) };
}
/* ---------- Export 2 (20 déc. 2026), plus récent, qui recouvre le premier ---------- */
export function tiktokExport2() {
  const watch = [...sessionRows(U(2026, 12, 8, 18, 0), 8, 20, 48), ...sessionRows(U(2026, 12, 15, 20, 0), 15, 30, 60), ...sessionRows(U(2026, 12, 18, 13, 0), 4, 30, 75)];
  const likes = LIKES1.concat([[330, U(2026, 12, 16, 12, 0)], [331, U(2026, 12, 17, 12, 0)]]);
  const favs = FAVS1.concat([[332, U(2026, 12, 17, 13, 0)]]);
  const alice = aliceMsgs([{ Date: fmtUTC(U(2026, 12, 15, 10, 5)), From: TT_ME, Content: 'haha' }, { Date: fmtUTC(U(2026, 12, 15, 10, 0)), From: 'alice_m', Content: share(208) }]);
  const comments = [{ date: '2026-12-16 18:00:00 UTC', comment: 'Je valide', photo: 'N/A', url: '', originalPostUrl: share(340) }].concat(COMMENTS1);
  const searches = SEARCHES1.concat([[U(2026, 12, 17, 9, 0), 'Noël']]);
  const fans = FANS1.filter(f => f[0] !== 'eve_f').concat([['zoe_k', U(2026, 12, 12, 10, 0)]]);
  const follow = FOLL1.concat([['zoe_k', U(2026, 12, 12, 11, 0)]]);
  const j = build({ watch, likes, favs, alice, comments, searches, fans, follow, views: VIEWS1.concat([['mila_s', U(2026, 12, 18, 10, 0)]]),
    offA: [OFF.E8, OFF.E3, OFF.E7, OFF.E4, OFF.E6], offB: [OFF.E6, noUTC(OFF.E8), OFF.E4, OFF.E7, OFF.E3], postLikes: '1,250', likesRecv: '1,310',
    summary: { videosCommentedOnSinceAccountRegistration: 53, videosSharedSinceAccountRegistration: 14, videosWatchedToTheEndSinceAccountRegistration: 31600 } });
  const text = JSON.stringify(j);
  return { json: j, text, name: 'user_data_tiktok.json', buf: Buffer.from(text), zipName: name(U(2026, 12, 20, 9, 0)), zip: makeZip([['TikTok_Data/user_data_tiktok.json', text]]) };
}
// Archive au format TXT (format par défaut de TikTok) : refusée, avec la marche à suivre
export function tiktokTxtOnly() {
  return { name: name(U(2026, 12, 12, 9, 0)), buf: makeZip([['Your Activity/Watch History.txt', 'Date: 2026-12-01 10:00:00\nLink: https://www.tiktokv.com/share/video/1/\n'], ['Likes and Favorites/Like List.txt', 'Date: 2026-12-01 10:00:00\nLink: https://www.tiktokv.com/share/video/2/\n'], ['Profile And Settings/Profile Info.txt', 'Username: robin.tt\n'], ['Direct Message/Direct Messages.txt', '>>> Chat History with alice_m:\n2026-12-01 10:00:00 alice_m: salut\n']]) };
}
// Variante ancienne (« Activity », « Profile », « Video Browsing History », « Follower List »…) avec des sections vides ou à null
export function tiktokOldFormat() {
  const j = {
    Activity: {
      'Video Browsing History': { VideoList: [{ Date: '2023-05-02 10:00:00', Link: share(900) }, { Date: '2023-05-01 10:00:00', Link: share(901) }] },
      'Like List': { ItemFavoriteList: [{ Date: '2023-05-02 11:00:00', Link: share(900) }] },
      'Favorite Videos': { FavoriteVideoList: null },
      'Follower List': { FansList: [{ Date: '2023-01-01 10:00:00', UserName: 'old_fan' }] },
      'Following List': { Following: [] },
      'Search History': { SearchList: [{ Date: '2023-05-03 10:00:00', SearchTerm: 'ancien' }] },
      'Share History': { ShareHistoryList: null },
      'Login History': { LoginHistoryList: [{ Date: '2023-05-01 10:00:00', IP: SENSITIVE.ip }] },
    },
    Comment: { Comments: { CommentsList: null } },
    'Direct Messages': { 'Chat History': { ChatHistory: { 'Chat History with old_fan:': [{ Date: '2023-05-04 10:00:00', From: 'old_fan', Content: 'coucou' }, { Date: '2023-05-04 09:00:00', From: 'vieux.moi', Content: 'hello' }] } } },
    Profile: { 'Profile Information': { ProfileMap: null } },
    Video: { Videos: { VideoList: null } },
    'Your Activity': null,
  };
  return { json: j, text: JSON.stringify(j), name: 'user_data.json' };
}
// Les attendus (comptés à la main sur les données ci-dessus)
export const TT_EXPECT = {
  e1: { W: 56, L: 10, F: 3, R: 2, S: 3, Q: 5, C: 4, P: 2, V: 3, O: 6, Oseen: 12, m: 22, sessions: 4, fans: 5, follow: 4, blocked: 1, mutual: 3, notBack: 1, fansOnly: 2, favSounds: 2, favEffects: 1 },
  e2: { W: 27, L: 12, F: 4, R: 2, S: 3, Q: 6, C: 5, P: 2, V: 4, O: 5, Oseen: 10, m: 24 },
  union: { W: 75, L: 12, F: 4, R: 2, S: 3, Q: 6, C: 5, P: 2, V: 4, O: 8, m: 24, sessions: 6, mutual: 4, notBack: 1, fansOnly: 1 },
  alice: { n1: 14, me1: 5, vin1: 4, either1: 3, liked1: 2, faved1: 1, after1: 2, vin2: 5 },
};
