// Exports Instagram synthétiques (aucune donnée réelle) pour les tests de Miroir.
// Ils mélangent l'ancien format (title + string_list_data) et le format récent
// (timestamp + label_values avec sous-blocs dict / listes vec), plus les pièges
// repérés sur de vrais exports : Threads, comptes supprimés, polices stylisées…
import { makeZip } from './zip.mjs';

const T = 1735689600; // 1er janvier 2025
const at = (d, h = 12) => T + d * 86400 + h * 3600;

// 5.1.2 : le même export pour un compte Instagram réglé en anglais. Dossiers et clés techniques sont les mêmes ;
// changent les libellés de Meta (label, title, clés de string_map_data), les noms et textes produits par Instagram.
const EN_LABELS = {
  'Propriétaire': 'Owner', 'Nom': 'Name', 'Nom de profil': 'Username', 'Partenaire de marque': 'Brand partner', 'Légende': 'Caption', 'Titre': 'Title',
  'Ta réponse': 'Your answer', 'URL publique de la bibliothèque publicitaire': 'Ad Library public URL', 'Identifiant du compte': 'Account ID',
  'Services partagés': 'Shared services', 'Site web': 'Website', 'Page Facebook': 'Facebook Page', 'Mode test des publicités': 'Ad test mode', 'Heure de création': 'Creation Time',
  'Annonceurs qui ont importé une liste d’audience contenant des entrées correspondant à votre profil Instagram': 'Advertisers who uploaded a customer list containing your information',
  'Annonceurs qui ont importé une liste d’audience correspondant à votre profil en fonction des interactions que vous avez pu avoir avec leur site Web, leur application ou leur boutique': 'Advertisers using your activity or information from their website, app or store',
  'Annonceurs dont vous avez consulté la boutique': 'Advertisers whose store you visited',
};
const EN_TEXT = { 'Appel vocal terminé': 'Audio call ended', 'Utilisateur Instagram': 'Instagram User', 'Nora Test a envoyé une pièce jointe.': 'Nora Test sent an attachment.', 'Vous avez retiré votre réaction': 'You removed your reaction', 'Message supprimé': 'Message deleted' };
export function toEN(o) {
  if (Array.isArray(o)) return o.map(toEN);
  if (!o || typeof o !== 'object') return typeof o === 'string' && EN_TEXT[o] ? EN_TEXT[o] : o;
  const out = {};
  for (const [k, v] of Object.entries(o)) {
    if ((k === 'label' || k === 'title') && typeof v === 'string' && EN_LABELS[v]) out[k] = EN_LABELS[v];
    else if (k === 'string_map_data' && v && typeof v === 'object') out[k] = Object.fromEntries(Object.entries(v).map(([kk, vv]) => [EN_LABELS[kk] || kk, toEN(vv)]));
    else out[k] = toEN(v);
  }
  return out;
}

// Meta écrit le texte UTF-8 octet par octet sous forme de \u00XX : on l'imite.
function metaJSON(obj) {
  const s = JSON.stringify(obj, null, 1);
  let out = '';
  for (const ch of s) {
    const c = ch.codePointAt(0);
    if (c < 0x80) { out += ch; continue; }
    for (const b of Buffer.from(ch, 'utf8')) out += '\\u00' + b.toString(16).padStart(2, '0');
  }
  return out;
}

const sld = (href, value, ts) => ({ title: '', string_list_data: [Object.assign({}, href ? { href } : {}, value != null ? { value } : {}, { timestamp: ts })] });
const ownerBlock = (fields) => ({ label: 'Owner', dict: [{ dict: fields, title: '' }] });
// Format réel (export de décembre 2026) : { title: 'Propriétaire', dict: [{ title: '', dict: [URL externe, Nom, Nom de profil] }] }
const proprio = (u, name) => ({ title: 'Propriétaire', dict: [{ title: '', dict: [{ label: 'URL', value: 'https://linktr.ee/' + (u || 'x'), href: 'https://linktr.ee/' + (u || 'x') }, { label: 'Nom', value: name }, ...(u ? [{ label: 'Nom de profil', value: u }] : [])] }] });
const partenaire = u => ({ title: 'Partenaire de marque', dict: u ? [{ title: '', dict: [{ label: 'Nom', value: 'Marque X' }, { label: 'Nom de profil', value: u }] }] : [] });
const realPost = (path, sc, ts, owner, partner, short) => ({ timestamp: ts, media: [], label_values: [
  { label: 'URL', value: `https://www.instagram.com/${path}/${sc}/`, href: `https://www.instagram.com/${path}/${sc}/` },
  { label: 'Légende', value: 'Une légende #fun' }, { label: 'Titre', value: '' },
  ...(short ? [] : [{ title: 'Hashtags', dict: [{ label: 'Nom', value: '#fun' }, { label: 'Nom', value: '#ete' }] }]),
  owner, ...(short ? [] : [partenaire(partner)]),
] });
const msg = (from, d, h, text, extra) => Object.assign({ sender_name: from, timestamp_ms: at(d, h) * 1000, content: text, is_geoblocked_for_viewer: false }, extra || {});
const conv = (title, parts, messages) => ({ participants: parts.map(name => ({ name })), messages: messages.slice().sort((a, b) => b.timestamp_ms - a.timestamp_ms), title, is_still_participant: true, thread_path: 'inbox/x' });

export const ME_A = 'Robin Test', ME_B = 'Robin Privé';

export function exportA(lang) {
  const likedPosts = { likes_media_likes: [
    // ancien format, auteur dans title (lus par la V2)
    { title: 'alice_a', string_list_data: [{ href: 'https://www.instagram.com/p/SCA00001/', value: '👍', timestamp: at(1) }] },
    { title: 'alice_a', string_list_data: [{ href: 'https://www.instagram.com/p/SCA00002/', value: '👍', timestamp: at(2) }] },
    { title: 'bob_b', string_list_data: [{ href: 'https://www.instagram.com/p/SCA00003/', value: '👍', timestamp: at(3) }] },
    { title: 'bob_b', string_list_data: [{ href: 'https://www.instagram.com/p/SCA00004/', value: '👍', timestamp: at(4) }] },
    { title: 'carol_c', string_list_data: [{ href: 'https://www.instagram.com/p/SCA00005/', value: '👍', timestamp: at(5) }] },
    // ancien format, auteur supprimé (title vide) : jetés par la V2
    { title: '', string_list_data: [{ href: 'https://www.instagram.com/p/SCD00001/', value: '👍', timestamp: at(6) }] },
    { title: '', string_list_data: [{ href: 'https://www.instagram.com/p/SCD00002/', value: '👍', timestamp: at(7) }] },
    { title: '', string_list_data: [{ href: 'https://www.instagram.com/p/SCD00003/', value: '👍', timestamp: at(8) }] },
    // format récent, bloc Propriétaire › Pseudo (lus par la V2)
    ...[['alice_a', 9], ['dave_d', 10], ['dave_d', 11], ['erin_e', 12]].map(([u, d], i) => ({ timestamp: at(d), media: [], label_values: [
      { label: 'URL', value: `https://www.instagram.com/p/SCN0000${i}/`, href: `https://www.instagram.com/p/SCN0000${i}/` },
      ownerBlock([{ label: 'Name', value: u.toUpperCase() }, { label: 'Username', value: u }]),
    ], fbid: String(100 + i) })),
    // format récent, pseudo écrit avec @ : jeté par la V2
    { timestamp: at(13), media: [], label_values: [
      { label: 'URL', value: 'https://www.instagram.com/p/SCN00009/', href: 'https://www.instagram.com/p/SCN00009/' },
      ownerBlock([{ label: 'Name', value: 'Frank F' }, { label: 'Username', value: '@frank_f' }]),
    ] },
    // lien de la forme /<pseudo>/reel/<code>/ : jeté par la V2
    { timestamp: at(14), media: [], label_values: [{ label: 'URL', value: 'https://www.instagram.com/carol_c/reel/SCR00001/', href: 'https://www.instagram.com/carol_c/reel/SCR00001/' }] },
    // format réel : Propriétaire › Nom de profil (jeté par la V2, « sans pseudo » en 3.0)
    realPost('reel', 'RP000001', at(15), proprio('hugo_h', 'Hugo H')),
    realPost('reel', 'RP000002', at(16), proprio('nina_n', 'Robin')), // nom affiché d'un seul mot : jamais pris pour un pseudo
    realPost('p', 'RP000003', at(17), proprio(null, 'Zed'), 'marque_x'), // pas de pseudo du propriétaire ; celui du partenaire ne compte pas
    realPost('reel', 'RP000004', at(18), proprio('iris_i', 'Iris I'), 'marque_x'),
  ] };
  const likedComments = { likes_comment_likes: ['alice_a', 'bob_b', 'bob_b', 'carol_c', 'dave_d', 'erin_e'].map((u, i) =>
    ({ title: u, string_list_data: [{ href: `https://www.instagram.com/p/SCC0000${i}/c/11${i}/`, value: '👍', timestamp: at(20 + i) }] })) };
  // Deux commentaires aimés sous le même reel dans la même seconde (collision), puis un doublon exact
  likedComments.likes_comment_likes.push(
    { title: 'alice_a', string_list_data: [{ href: 'https://www.instagram.com/reel/SCX00001/', value: '👍', timestamp: at(27) }] },
    { title: 'bob_b', string_list_data: [{ href: 'https://www.instagram.com/reel/SCX00001/', value: '👍', timestamp: at(27) }] },
    { title: 'alice_a', string_list_data: [{ href: 'https://www.instagram.com/p/SCC00000/c/110/', value: '👍', timestamp: at(20) }] },
  );
  const saved = { saved_saved_media: [
    realPost('reel', 'SVD00001', at(31), proprio('alice_a', 'Alice A')),
    realPost('reel', 'SVD00002', at(32), proprio('bob_b', 'Bob B')),
    realPost('reel', 'SVD00003', at(33), proprio('carol_c', 'Carol C'), null, true), // 4 libellés seulement, comme l'élément #3 réel
    realPost('reel', 'SVD00004', at(34), proprio(null, 'Compte sans pseudo'), null, true),
    ...[5, 6].map(i => ({ timestamp: at(30 + i), media: [], label_values: [
      { label: 'URL', value: `https://www.instagram.com/gina_g/reel/SVO0000${i}/`, href: `https://www.instagram.com/gina_g/reel/SVO0000${i}/` },
    ] })),
  ] };
  const TS = at(40, 9);
  const storyLikes = { story_activities_story_likes: [
    sld('https://www.instagram.com/stories/frank_f/3001/', null, TS), // même seconde que la suivante : piège pour les empreintes
    { title: 'gina_g', string_list_data: [{ timestamp: TS }] },
    sld('https://www.instagram.com/stories/erin_e/3002/', null, at(41)),
    sld('https://www.instagram.com/stories/erin_e/3003/', null, at(42)),
    sld('https://www.instagram.com/stories/erin_e/3004/', null, at(43)),
    sld(null, null, at(44)),
  ] };
  const polls = { story_activities_polls: [
    sld('https://www.instagram.com/stories/alice_a/4001/', 'Oui', at(50)),
    sld('https://www.instagram.com/stories/alice_a/4002/', 'Non', at(51)),
    sld('https://www.instagram.com/stories/alice_a/4003/', 'Peut-être', at(52)),
    // format réel : options, réponse et bloc Propriétaire
    ...[0, 1].map(i => ({ timestamp: at(52, 14 + i), media: [], label_values: [{ label: 'Option 1', value: 'Oui' }, { label: 'Option 2', value: 'Non' }, { label: 'Ta réponse', value: 'Oui' }, proprio('bob_b', 'Bob B')] })),
  ] };
  const stickers = { story_activities_reaction_sticker_reactions: [
    { title: 'bob_b', string_list_data: [{ value: '😍', timestamp: at(53) }] },
    { title: 'bob_b', string_list_data: [{ value: '🔥', timestamp: at(54) }] },
  ] };
  const hype = [1, 2].map(i => ({ string_map_data: { Comment: { value: 'Trop bien ' + i }, 'Media Owner': { value: 'alice_a' }, Time: { timestamp: at(55 + i) } } }));
  const comments = [1, 2].map(i => ({ string_map_data: { Comment: { value: 'Joli ' + i }, 'Media Owner': { value: 'bob_b' }, Time: { timestamp: at(58 + i) } } }));
  // Format réel : lien de la bibliothèque publicitaire + bloc Propriétaire (3.0 : « 0 annonceur différent »)
  const adsViewed = { impressions_history_ads_seen: [['Marque Alpha', 'marque_alpha', 0], ['Marque Alpha', 'marque_alpha', 1], ['Marque Alpha', 'marque_alpha', 2], ['Marque Beta', 'marque_beta', 3], ['Marque Beta', 'marque_beta', 4]]
    .map(([nm, u, i]) => ({ timestamp: at(60 + i), media: [], label_values: [{ label: 'URL publique de la bibliothèque publicitaire', value: 'https://www.facebook.com/ads/library/?id=' + i, href: 'https://www.facebook.com/ads/library/?id=' + i }, proprio(u, nm)] })) };
  // Format réel : fichier à élément unique, sans liste autour ; chaque libellé porte une liste vec de marques
  const advertisers = { media: [], label_values: [
    { label: 'Annonceurs qui ont importé une liste d’audience contenant des entrées correspondant à votre profil Instagram', vec: [{ value: 'Marque Beta' }, { value: 'Marque Gamma' }, { value: 'Marque Delta' }] },
    { label: 'Annonceurs qui ont importé une liste d’audience correspondant à votre profil en fonction des interactions que vous avez pu avoir avec leur site Web, leur application ou leur boutique', vec: [{ value: 'Marque Beta' }, { value: 'Marque Epsilon' }] },
    { label: 'Annonceurs dont vous avez consulté la boutique', vec: [] },
  ] };
  const categories = { media: [], label_values: [{ label: 'Nom', vec: [{ value: 'Jeux vidéo' }, { value: 'Mécanique automobile' }, { value: 'Pêche en eau douce' }] }] };
  const ua = {
    a431: 'Instagram 431.0.0.37.103 Android (34/14; 480dpi; 1080x2400; samsung; SM-A546B; a54x; s5e8835; fr_FR; 652000001)',
    a440: 'Instagram 440.0.0.12.90 Android (34/14; 480dpi; 1080x2400; samsung; SM-A546B; a54x; s5e8835; fr_FR; 652000002)',
    a449: 'Instagram 449.0.0.37.103 Android (35/15; 480dpi; 1080x2400; samsung; SM-A546B; a54x; s5e8835; fr_FR; 652000003)',
    win: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
    ios: 'Instagram 312.0.0.24.104 (iPhone14,5; iOS 17_1; fr_FR; fr; scale=3.00; 1170x2532; 547000001)',
  };
  const logins = { account_history_login_history: Object.values(ua).map((u, i) => ({ title: '', string_map_data: {
    'Cookie Name': { value: 'ck' + i }, 'IP Address': { value: '192.0.2.' + (10 + i) }, 'Language Code': { value: 'fr' },
    Time: { timestamp: at(70 + i) }, 'User Agent': { value: u },
  } })) };
  const subsReels = { subscriptions_reels: [1, 2].map(i => ({ string_map_data: { Creator: { value: 'createur_x' }, Time: { timestamp: at(80 + i) } } })) };
  const myReels = { ig_reels_media: [{ creation_timestamp: at(83), title: 'Mon reel', media: [{ uri: 'media/reels/1.mp4', creation_timestamp: at(83) }] }] };
  const threadsFollowers = { text_post_app_text_post_app_followers: [sld('https://www.threads.net/@zed_z', 'zed_z', at(84)), sld('https://www.threads.net/@yan_y', 'yan_y', at(85))] };
  const inApp = { in_app_message: [{ string_map_data: { Message: { value: 'Découvre les Instants' }, Time: { timestamp: at(86) } } }] };
  const relArr = list => list.map(([u, d]) => ({ title: '', media_list_data: [], string_list_data: [{ href: 'https://www.instagram.com/' + u, value: u, timestamp: at(d) }] }));
  const closeFriends = relArr([['alice_a', -50], ['bob_b', -49]]);
  const blocked = [{ timestamp: at(-40), media: [], label_values: [{ label: 'URL', value: 'https://www.instagram.com/troll_t', href: 'https://www.instagram.com/troll_t' }, { label: 'Nom de profil', value: 'troll_t' }] }];
  const pending = relArr([['star_s', -30]]);
  const unfollowed = relArr([['ex_ami', -20]]);
  const favorites = relArr([['alice_a', -10]]);
  const insightsStories = [1, 2].map(i => ({ string_map_data: { 'Impressions': { value: String(100 * i) }, 'Heure de création': { timestamp: at(90 + i) } } }));
  const myStories = { ig_stories: [1, 2].map(i => ({ uri: 'media/stories/' + i + '.jpg', creation_timestamp: at(90 + i), title: '' })) };
  const posts1 = [1, 2, 3].map(i => ({ media: [{ uri: 'media/posts/' + i + '.jpg', creation_timestamp: at(95 + i), title: '' }], title: 'Publication ' + i }));
  const contacts = { contacts_contact_info: [1, 2, 3].map(i => ({ string_map_data: { 'First Name': { value: 'Contact ' + i }, 'Contact Information': { value: '06000000' + i } } })) };
  const followers = ['alice_a', 'bob_b', 'erin_e', 'lea.dpt', 'mathis.k', 'emma.m1'].map((u, i) => sld('https://www.instagram.com/' + u, u, at(-300 + i)));
  const following = { relationships_following: ['alice_a', 'bob_b', 'carol_c', 'thomas_x'].map((u, i) => ({ title: u, string_list_data: [{ href: 'https://www.instagram.com/_u/' + u, timestamp: at(-200 + i) }] })) };
  const M = ME_A;
  const inbox = 'your_instagram_activity/messages/inbox/';
  // 3.1 : compte Meta dont les libellés sont des données (identifiants, nom, pseudos) et lien vers un site perso
  const metaAccount = { timestamp: at(700), media: [], label_values: [
    { label: 'Identifiant du compte', value: '17841400000000001' },
    { title: 'Services partagés', dict: [
      { label: '17841400000000001', value: 'Instagram' }, { label: '100012345678901', value: 'Facebook' },
      { label: 'Robin Test', value: 'Facebook' }, { label: 'test_public', value: 'Instagram' }, { label: 'test_prive', value: 'Instagram' }] },
    { label: 'Site web', value: 'https://www.robin-gravure-perso.fr/', href: 'https://www.robin-gravure-perso.fr/' },
    { label: 'Page Facebook', value: 'https://www.facebook.com/robin.test.perso', href: 'https://www.facebook.com/robin.test.perso' },
    // 3.2 : libellé de Meta ordinaire dont un mot (« test ») recoupe le nom d'un contact (« Robin Test »)
    { label: 'Mode test des publicités', value: 'Non' },
  ] };
  // 3.2 : métadonnées photo (clés techniques en snake_case), à ne pas masquer dans le rapport
  const profilePhotos = { ig_profile_picture: [{ uri: 'media/profile/1.jpg', creation_timestamp: at(99), title: '',
    media_metadata: { photo_metadata: { exif_data: [{ scene_capture_type: 'standard', date_time_original: '2025:04:10 12:00:00', source_type: 'camera', iso: 100, lens_model: 'f/1.8' }] } } }] };
  const files = [
    ['personal_information/personal_information/meta_account.json', metaAccount],
    ['your_instagram_activity/media/profile_photos.json', profilePhotos],
    ["your_instagram_activity/threads/follow_requests_you've_received.json", relArr([['yan_y', 600], ['zed_z', 601]])],
    ['your_instagram_activity/media/archived/posts.json', [1, 2].map(i => ({ media: [{ uri: 'media/archived/' + i + '.jpg', creation_timestamp: at(97 + i), title: '' }], title: 'Archivée ' + i }))],
    // Le profil Threads arrive en premier dans le sommaire : piège pour le choix du profil
    ['your_instagram_activity/threads/personal_information.json', { text_post_app_profile: [{ string_map_data: { Username: { value: 'test_public' }, Name: { value: 'Robin Threads' }, 'Private Account': { value: 'True' } } }] }],
    ['personal_information/personal_information/personal_information.json', { profile_user: [{ string_map_data: { Username: { value: 'test_public' }, Name: { value: M }, 'Private Account': { value: 'False' } } }] }],
    ['connections/followers_and_following/followers_1.json', followers],
    ['connections/followers_and_following/following.json', following],
    ['your_instagram_activity/likes/liked_posts.json', likedPosts],
    ['your_instagram_activity/likes/liked_comments.json', likedComments],
    ['your_instagram_activity/saved/saved_posts.json', saved],
    ['your_instagram_activity/story_interactions/story_likes.json', storyLikes],
    ['your_instagram_activity/story_interactions/polls.json', polls],
    ['your_instagram_activity/story_interactions/story_reaction_sticker_reactions.json', stickers],
    ['your_instagram_activity/comments/hype.json', hype],
    ['your_instagram_activity/comments/post_comments_1.json', comments],
    ['ads_information/ads_and_topics/ads_viewed.json', adsViewed],
    ['ads_information/instagram_ads_and_businesses/advertisers_using_your_activity_or_information.json', advertisers],
    ['ads_information/instagram_ads_and_businesses/other_categories_used_to_reach_you.json', categories],
    ['ads_information/ads_and_topics/in-app_message.json', inApp],
    ['security_and_login_information/login_and_profile_creation/login_activity.json', logins],
    ['your_instagram_activity/subscriptions/reels.json', subsReels],
    ['your_instagram_activity/media/reels.json', myReels],
    ['your_instagram_activity/threads/followers.json', threadsFollowers],
    ['connections/followers_and_following/close_friends.json', closeFriends],
    ['connections/followers_and_following/blocked_profiles.json', blocked],
    ['connections/followers_and_following/pending_follow_requests.json', pending],
    ['connections/followers_and_following/recently_unfollowed_profiles.json', unfollowed],
    ["connections/followers_and_following/profiles_you've_favorited.json", favorites],
    ['logged_information/past_instagram_insights/stories.json', insightsStories],
    ['your_instagram_activity/media/stories.json', myStories],
    ['your_instagram_activity/media/posts_1.json', posts1],
    ['connections/contacts/synced_contacts.json', contacts],
    [inbox + 'alicea_1000000001/message_1.json', conv('Alice A', ['Alice A', M], [msg('Alice A', 100, 10, 'Salut tu viens samedi'), msg(M, 100, 11, 'Oui carrément'), msg('Alice A', 101, 9, 'Top'), msg(M, 101, 10, 'A plus')])],
    [inbox + 'instagramuser_1000000002/message_1.json', conv('Utilisateur Instagram', ['Utilisateur Instagram', M], [1, 2, 3, 4, 5].map(i => msg(i % 2 ? 'Utilisateur Instagram' : M, 110 + i, 10, 'Vieux message ' + i)))],
    [inbox + 'user_1000000003/message_1.json', conv('ℳ𝒶𝓉𝒽𝒾𝓈 🌙', ['ℳ𝒶𝓉𝒽𝒾𝓈 🌙', M], [
      msg(M, 120, 10, 'Trop belle ta story', { share: { link: 'https://www.instagram.com/stories/mathis.k/5001' } }),
      msg('ℳ𝒶𝓉𝒽𝒾𝓈 🌙', 120, 11, 'Merci frérot'),
      msg(M, 121, 10, 'Encore une', { share: { link: 'https://www.instagram.com/stories/mathis.k/5002' } }),
      msg('ℳ𝒶𝓉𝒽𝒾𝓈 🌙', 121, 12, 'Haha', { share: { link: 'https://www.instagram.com/stories/test_public/5003' } }),
      msg('ℳ𝒶𝓉𝒽𝒾𝓈 🌙', 122, 12, 'On se voit quand'),
      msg(M, 122, 13, 'Demain'),
    ])],
    [inbox + 'emma_1000000004/message_1.json', conv('Emma Martin', ['Emma Martin', M], [1, 2, 3, 4].map(i => msg(i % 2 ? 'Emma Martin' : M, 130 + i, 10, 'Coucou ' + i)).concat([
      // 4.0 : appels écrits comme des textes, mots courants, rires, nuit, reel partagé
      msg(M, 135, 22, 'Audio call ended', { call_duration: 300 }), msg('Emma Martin', 135, 23, 'Appel vocal terminé'),
      msg(M, 136, 2, "Comment tu étais hier ? J'avais trop ri mdr, le barbecue était génial"), msg('Emma Martin', 136, 3, 'Le barbecue de ton père 😂😂 hahaha'),
      msg(M, 137, 12, 'Regarde ce reel', { share: { link: 'https://www.instagram.com/reel/RLX0001/' } }), msg(M, 138, 12, 'Encore le barbecue, barbecue toujours'),
    ]))],
    [inbox + 'lea_1000000005/message_1.json', conv('Léa Dupont', ['Léa Dupont', M], [1, 2, 3, 4].map(i => msg(i % 2 ? 'Léa Dupont' : M, 140 + i, 10, 'Bonjour ' + i)))],
    [inbox + 'zoe_1000000006/message_1.json', conv('Zoé Inconnue', ['Zoé Inconnue', M], [msg('Zoé Inconnue', 150, 10, 'Salut'), msg(M, 150, 11, 'Salut')])],
    [inbox + 'robinprive_1000000007/message_1.json', conv(ME_B, [ME_B, M], [1, 2, 3].map(i => msg(i % 2 ? ME_B : M, 160 + i, 10, 'Test entre comptes ' + i)))],
    [inbox + 'groupe_1000000008/message_1.json', conv('Les potes', ['Alice A', 'Bob B', M], [1, 2, 3].map(i => msg(['Alice A', 'Bob B', M][i % 3], 170 + i, 10, 'Groupe ' + i)))],
    [inbox + 'thomas_1000000009/message_1.json', conv('ᴛʜᴏᴍᴀs', ['ᴛʜᴏᴍᴀs', M], [1, 2, 3, 4].map(i => msg(i % 2 ? 'ᴛʜᴏᴍᴀs' : M, 180 + i, 10, 'Yo ' + i)))],
    ['your_instagram_activity/messages/message_requests/carolc_1000000010/message_1.json', conv('Carol C', ['Carol C', M], [msg('Carol C', 190, 10, 'Tu me suis ?'), msg(M, 200, 11, 'Oui'), msg('Carol C', 191, 10, 'Cool'), msg(M, 201, 11, 'Bonne soirée')])],
  ];
  const tr = lang === 'en' ? toEN : j => j;
  return { name: `instagram-test_public-2026-12-01-${lang === 'en' ? 'en1234' : 'abc123'}.zip`, buf: makeZip(files.map(([p, j]) => ['instagram-test_public-2026-12-01/' + p, metaJSON(tr(j))])) };
}

export function exportB(lang) {
  const M = ME_B;
  const inbox = 'your_instagram_activity/messages/inbox/';
  const files = [
    ['personal_information/personal_information/personal_information.json', { profile_user: [{ string_map_data: { Username: { value: 'test_prive' }, Name: { value: M }, 'Private Account': { value: 'True' } } }] }],
    ['connections/followers_and_following/followers_1.json', ['alice_a', 'mathis.k', 'hugo_h'].map((u, i) => sld('https://www.instagram.com/' + u, u, at(-100 + i)))],
    ['connections/followers_and_following/following.json', { relationships_following: ['alice_a', 'hugo_h'].map((u, i) => ({ title: u, string_list_data: [{ href: 'https://www.instagram.com/' + u, timestamp: at(-90 + i) }] })) }],
    ['your_instagram_activity/likes/liked_posts.json', { likes_media_likes: ['alice_a', 'hugo_h', 'hugo_h', 'alice_a'].map((u, i) => ({ title: u, string_list_data: [{ href: `https://www.instagram.com/p/SCB0000${i}/`, value: '👍', timestamp: at(200 + i) }] })) }],
    ['your_instagram_activity/story_interactions/story_likes.json', { story_activities_story_likes: ['hugo_h', 'alice_a'].map((u, i) => ({ title: u, string_list_data: [{ timestamp: at(210 + i) }] })) }],
    ['your_instagram_activity/story_interactions/emoji_sliders.json', { timestamp: at(212), media: [], label_values: [
      { label: 'Question', value: 'Ça va ?' }, { label: 'Ta réponse', value: '0.8' },
      { label: 'URL', value: 'https://www.instagram.com/stories/hugo_h/999/', href: 'https://www.instagram.com/stories/hugo_h/999/' }, proprio('hugo_h', 'Hugo H')] }],
    ['your_instagram_activity/story_interactions/story_reaction_sticker_reactions.json', { timestamp: at(213), media: [], label_values: [
      { label: 'Emoji', value: '🔥' }, { label: 'URL', value: 'https://www.instagram.com/stories/alice_a/77/', href: 'https://www.instagram.com/stories/alice_a/77/' }] }],
    [inbox + 'robintest_2000000001/message_1.json', conv(ME_A, [ME_A, M], [1, 2, 3].map(i => msg(i % 2 ? ME_A : M, 220 + i, 10, 'Test entre comptes ' + i)))],
    [inbox + 'u_2000000002/message_1.json', conv('ℳ𝒶𝓉𝒽𝒾𝓈 🌙', ['ℳ𝒶𝓉𝒽𝒾𝓈 🌙', M], [1, 2, 3].map(i => msg(i % 2 ? 'ℳ𝒶𝓉𝒽𝒾𝓈 🌙' : M, 230 + i, 10, 'Message privé ' + i)))],
    [inbox + 'hugoh_2000000003/message_1.json', conv('Hugo H', ['Hugo H', M], [1, 2, 3, 4].map(i => msg(i % 2 ? 'Hugo H' : M, 240 + i, 10, 'Hey ' + i)))],
  ];
  const tr = lang === 'en' ? toEN : j => j;
  return { name: `instagram-test_prive-2026-11-20-${lang === 'en' ? 'en5678' : 'def456'}.zip`, buf: makeZip(files.map(([p, j]) => [p, metaJSON(tr(j))])) };
}

// 3.1 : exports « abonnés et abonnements » du compte public à d'autres dates, pour l'historique entre instantanés.
// 2026-06-01 (avant l'export A du 2026-12-01) : zoe_z et paul_p partiront, old_follow sera retiré des abonnements.
// 2026-12-15 (après) : nina_n arrive, zoe_z revient (nouvelle date), lea.dpt part, bob_b est parti puis revenu
// (date d'abonnement postérieure à l'export A), thomas_x est retiré avec une date exacte (désabonnements récents).
function relExport(date, followers, following, extra) {
  const files = [
    ['personal_information/personal_information/personal_information.json', { profile_user: [{ string_map_data: { Username: { value: 'test_public' }, Name: { value: ME_A }, 'Private Account': { value: 'False' } } }] }],
    ['connections/followers_and_following/followers_1.json', followers.map(([u, d]) => sld('https://www.instagram.com/' + u, u, at(d)))],
    ['connections/followers_and_following/following.json', { relationships_following: following.map(([u, d]) => ({ title: u, string_list_data: [{ href: 'https://www.instagram.com/_u/' + u, timestamp: at(d) }] })) }],
    ...(extra || []),
  ];
  return { name: `instagram-test_public-${date}-rel.zip`, buf: makeZip(files.map(([p, j]) => [`instagram-test_public-${date}/` + p, metaJSON(j)])) };
}
const FA = [['alice_a', -300], ['bob_b', -299], ['erin_e', -298], ['lea.dpt', -297], ['mathis.k', -296], ['emma.m1', -295]];
const GA = [['alice_a', -200], ['bob_b', -199], ['carol_c', -198], ['thomas_x', -197]];
export function exportA0() {
  return relExport('2026-06-01', [...FA, ['zoe_z', -310], ['paul_p', -305]], [...GA, ['old_follow', -250]]);
}
export function exportA3() {
  const F = FA.filter(([u]) => u !== 'lea.dpt' && u !== 'bob_b').concat([['bob_b', 708], ['zoe_z', 709], ['nina_n', 710]]);
  const G = GA.filter(([u]) => u !== 'thomas_x').concat([['nina_n', 711]]);
  const unf = [{ title: '', media_list_data: [], string_list_data: [{ href: 'https://www.instagram.com/thomas_x', value: 'thomas_x', timestamp: at(705) }] }];
  return relExport('2026-12-15', F, G, [['connections/followers_and_following/recently_unfollowed_profiles.json', unf]]);
}

// 4.1 : export d'activité seule (sans abonnés) : mentions de modification, réactions, suppressions, pièces jointes,
// et des mots pour la recherche (mot entier, accents, cédille, ligature, pluriel)
export function exportE() {
  const M = ME_A, N = 'Nora Test';
  const files = [
    ['personal_information/personal_information/personal_information.json', { profile_user: [{ string_map_data: { Username: { value: 'test_public' }, Name: { value: M }, 'Private Account': { value: 'False' } } }] }],
    ['your_instagram_activity/messages/inbox/noratest_1000000077/message_1.json', conv(N, [N, M], [
      msg(N, 200, 10, 'Salutations à tous !'), msg(M, 200, 11, 'On se voit demain (edited)'), msg(N, 200, 12, 'Edited'),
      msg(N, 200, 13, 'Reacted ❤️ to your message'), msg(M, 200, 14, 'Vous avez retiré votre réaction'), msg(N, 200, 15, 'Nora Test a envoyé une pièce jointe.'),
      msg(M, 201, 20, 'Quelle soirée hier, le garçon du bar était top'), msg(N, 201, 21, "Les soirées d'été, rien de mieux. Mon cœur est en vacances"),
      msg(M, 201, 22, 'Message supprimé'), msg(N, 202, 9, "Trop bien, j'ai modifié mon planning pour samedi"),
    ])],
  ];
  return { name: 'instagram-test_public-2025-08-01-msg.zip', buf: makeZip(files.map(([p, j]) => ['instagram-test_public-2025-08-01/' + p, metaJSON(j)])) };
}

// 5.2.2 : compte aux chiffres marqués, pour les constats (nuits, conversation n° 1, série, journée record, annonceurs, abonnements fantômes)
export function exportQuips() {
  const M = ME_A, A1 = 'Alice A', B1 = 'Bob B', L = [];
  for (let d = 0; d < 130; d++) L.push(msg(M, d, 2, 'Message de nuit ' + d), msg(A1, d, 13, 'Message de jour ' + d));
  for (let i = 0; i < 400; i++) L.push(msg(i % 2 ? M : A1, 50, 14 + i / 100, 'Rafale ' + i));
  const B = Array.from({ length: 100 }, (_, i) => msg(i % 2 ? M : B1, 200 + i, 15, 'Salut ' + i));
  const brands = Array.from({ length: 240 }, (_, i) => ({ value: 'Marque ' + String(i).padStart(3, '0') }));
  const x = relExport('2026-12-15', FA, [...GA, ...Array.from({ length: 35 }, (_, i) => ['compte_' + i, -400 + i])], [
    ['your_instagram_activity/messages/inbox/alicea_1000000001/message_1.json', conv(A1, [A1, M], L)],
    ['your_instagram_activity/messages/inbox/bobb_1000000002/message_1.json', conv(B1, [B1, M], B)],
    ['ads_information/instagram_ads_and_businesses/advertisers_using_your_activity_or_information.json', { media: [], label_values: [{ label: 'Annonceurs qui ont importé une liste d’audience contenant des entrées correspondant à votre profil Instagram', vec: brands }] }],
  ]);
  return { name: 'instagram-test_public-2026-12-15-quips.zip', buf: x.buf };
}
// 5.2.2 : la même demande faite en HTML (le format coché d'avance par Meta), et une de ses pages sortie du ZIP
export function igHtmlOnly() {
  const page = t => `<!DOCTYPE html><html><head><title>${t}</title></head><body>Instagram</body></html>`;
  return { name: 'instagram-test_public-2026-12-20-html01.zip', page: { name: 'followers_1.html', buf: Buffer.from(page('Followers')) }, other: { name: 'page.html', buf: Buffer.from('<html><body>Une page</body></html>') },
    buf: makeZip([['start_here.html', page('Accueil')], ['connections/followers_and_following/followers_1.html', page('Followers')], ['your_instagram_activity/messages/inbox/alicea_1/message_1.html', page('Alice')], ['media/posts/a.jpg', Buffer.alloc(3000, 1)]]) };
}

// Annuaire local synthétique : homonymes exacts, polices stylisées, accents décomposés, émojis, propres comptes
export const ANNUAIRE = {
  alice_a: 'Alice A', bob_b: 'Bob B', carol_c: 'Carol C',
  'mathis.k': 'ℳ𝒶𝓉𝒽𝒾𝓈 🌙', mathis_b: 'Mathis',
  'emma.m1': 'Emma Martin', emmamartin_: 'Emma Martin',
  'lea.dpt': 'Le\u0301a Dupont', thomas_x: 'Thomas', hugo_h: 'Hugo H', 'alix.s': '𝕬𝖑𝖎𝖝',
  test_public: 'Robin Test', test_prive: 'Robin Privé',
};

// Ce que la V3 doit obtenir après réimport (V2 entre parenthèses dans les commentaires)
export const EXPECT = {
  // 3.0.1 après réimport (V2 : like 9, like_c 7, saved 0, story_like 1, story 2, comment 2)
  actA: { like: 18, like_c: 8, saved: 6, story_like: 6, story: 7, comment: 4 },
  actA_v2: 21, actA_v30: 48, actA_v301: 49, anonA: { like: 4, saved: 1, story_like: 1 }, anonA_v30: { like: 7, saved: 4, story_like: 1, story: 2 },
  actB: 6, actB_v30: 12, actB_v301: 8,
  // Historique du compte public : 2026-06-01 → 2026-12-01 → 2026-12-15
  hist: { a0a: { minusF: ['paul_p', 'zoe_z'], plusF: [], minusG: ['old_follow'] }, aa3: { plusF: ['nina_n:new', 'zoe_z:back'], minusF: ['lea.dpt'], refollowF: ['bob_b'], exactG: 'thomas_x', plusG: ['nina_n'] } },
  secrets: /17841400000000001|100012345678901|Robin Test|test_public|test_prive|robin-gravure-perso|robin\.test\.perso/,
  owners: { RP000001: 'hugo_h', RP000002: 'nina_n', RP000003: '', RP000004: 'iris_i', SVD00001: 'alice_a', SVD00003: 'carol_c', SVD00004: '' },
  links: {
    test_public: { alicea: ['sur', 'alice_a'], instagramuser: ['supprime', null], user: ['sur', 'mathis.k'], emma: ['ambigu', null],
      lea: ['probable', 'lea.dpt'], zoe: [null, null], robinprive: ['moi', 'test_prive'], thomas: ['probable', 'thomas_x'], carolc: ['sur', 'carol_c'] },
    test_prive: { robintest: ['moi', 'test_public'], u: ['sur', 'mathis.k'], hugoh: ['sur', 'hugo_h'] },
  },
};
