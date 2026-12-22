// Exports Facebook + Messenger synthétiques (aucune donnée réelle), dans l'arborescence de l'export unifié de Meta.
import { makeZip } from './zip.mjs';

export const ME = 'Robin Essai';
const HOUR = 3600, DAY = 86400;
// Midi à Paris, 20 décembre 2026
export const T_END = Date.UTC(2026, 11, 20, 11) / 1000;
/* JSON tel que Meta l'écrit : chaque octet UTF-8 d'un caractère non ASCII devient un « \u00xx » (é → \u00c3\u00a9). */
export const metaJSON = v => JSON.stringify(v, null, 1).replace(/[^\x00-\x7f]+/g, s => [...Buffer.from(s, 'utf8')].map(b => '\\u00' + b.toString(16).padStart(2, '0')).join(''));

// Tout ce qui ne doit jamais entrer dans la base : semé dans des dossiers sensibles et dans des champs à écarter
export const SECRETS = {
  ip: '203.0.113.77', cookie: 'datr-SECRETCOOKIE', device: 'SM-SECRET999', carte: '4970101234567890', iban: 'FR7612345987650123456789014', montant: '123,45 €', lat: '44.203142', lon: '0.616363', ville: 'Ville-Secrète', contact: 'Contact Du Carnet', tel: '+33699887766',
  mail: 'secret.robin@example.org', naissance: '1999-01-02', adresse: '12 rue du Secret', invitation: 'https://m.me/j/LIENSECRET/', prix: '777 €', vendeur: 'Vendeur Secret', pixel: '918273645546372', formulaire: 'Formulaire Secret', rencontre: 'Rencontre Secrète', carte_lien: 'maps.google.com/?q=44.2,0.61', partage: 'Texte de la publication partagée', situation: 'En couple secret',
};
const S = SECRETS, P = 'your_facebook_activity/', M = P + 'messages/';
const n1 = nm => ({ name: nm });

/* ---------- Messenger ---------- */
// i-ième message, par pas d'une heure en remontant depuis t0 ; Meta range du plus récent au plus ancien
const txt = (who, ts, content, more) => ({ sender_name: who, timestamp_ms: ts * 1000 + 123, content, is_geoblocked_for_viewer: false, is_unsent_image_by_messenger_kid_parent: false, ...more });
const desc = L => L.slice().sort((a, b) => b.timestamp_ms - a.timestamp_ms);
const thread = (box, folder, title, parts, messages, more) => [`${M}${box}/${folder}/message_1.json`, metaJSON({ participants: parts.map(n1), messages: desc(messages), title, is_still_participant: true, thread_path: `${box}/${folder}`, magic_words: [], ...more })];
const talk = (a, b, t0, k, step, words) => Array.from({ length: k }, (_, i) => txt(i % 3 === 0 ? a : b, t0 + i * step, words[i % words.length] + ' ' + i));

const LEA = 'Léa Martin', THEO = 'Théo Brun', ZOE = 'Zoé Noël', INES = 'Inès Lopez', ALEX = 'Alex Petit', SPAM = 'Promo Crypto';
export const NAMES = { LEA, THEO, ZOE, INES, ALEX, SPAM };
const T1 = T_END - 40 * DAY;
const leaRecent = [
  ...talk(ME, LEA, T1, 60, 2 * HOUR, ['On va à la fête ce soir ?', 'Ça marche, à tout à l\'heure 😂', 'Déjà réservé à la crêperie', 'Trop bien, j\'arrive']),
  txt(LEA, T_END - 9 * DAY, 'J\'ai adoré cette soirée ❤', { reactions: [{ reaction: '❤', actor: ME }, { reaction: '😆', actor: LEA }] }),
  txt(ME, T_END - 9 * DAY + 60, 'Moi aussi, à refaire', { reactions: [{ reaction: '👍', actor: LEA }] }),
  txt(LEA, T_END - 8 * DAY, `${LEA} vous a appelé.`, { call_duration: 754 }),
  txt(ME, T_END - 8 * DAY + 4000, `Vous avez manqué un appel de ${LEA}.`, { call_duration: 0 }),
  txt(LEA, T_END - 7 * DAY, undefined, { photos: [{ uri: M + 'inbox/leamartin_1001234567890123/photos/1.jpg', creation_timestamp: T_END - 7 * DAY }] }),
  txt(LEA, T_END - 7 * DAY + 30, undefined, { audio_files: [{ uri: M + 'inbox/leamartin_1001234567890123/audio/1.mp4' }] }),
  txt(LEA, T_END - 6 * DAY, 'https://www.youtube.com/watch?v=abc', { share: { link: 'https://l.facebook.com/l.php?u=https%3A%2F%2Fwww.youtube.com%2Fwatch%3Fv%3Dabc&h=XX', share_text: S.partage } }),
  txt(ME, T_END - 6 * DAY + 60, undefined, { share: { link: 'https://' + S.carte_lien } }),
  txt(LEA, T_END - 6 * DAY + 90, `Rendez-vous ici https://${S.carte_lien} à 20 h`),
  txt(LEA, T_END - 5 * DAY, `${LEA} vous a envoyé ${S.montant}.`, { payment_info: { amount: S.montant, card: S.carte } }),
  txt(ME, T_END - 5 * DAY + 60, undefined, { is_unsent: true }),
  txt(LEA, T_END - 4 * DAY, `${LEA} a modifié le thème en Cerise.`),
  txt(ME, T_END - 3 * DAY, 'Bonne nuit', { ip: S.ip }),
];
// Fichier numéroté 2 : la suite, plus ancienne (deux messages à la même milliseconde)
const leaOld = [...talk(LEA, ME, T1 - 100 * DAY, 30, 5 * HOUR, ['Tu fais quoi à Noël ?', 'Rien de prévu, et toi']), txt(LEA, T1 - 50 * DAY, 'doublon exact'), txt(LEA, T1 - 50 * DAY, 'doublon exact')];
// Historique d'avant chiffrement : autre dossier, autre identifiant ; ses 2 derniers messages sont aussi dans la boîte de réception
const leaCut = [...talk(ME, LEA, T1 - 400 * DAY, 40, 6 * HOUR, ['Coucou, ça va ?', 'Oui et toi, ça avance le déménagement ?']), ...leaOld.slice(0, 2)];
const theo = talk(THEO, ME, T_END - 900 * DAY, 70, 3 * HOUR, ['On se voit au lycée', 'Ok à demain']);
const group = [txt(ME, T_END - 30 * DAY, 'Vous avez nommé le groupe Road trip d\'été.'), ...Array.from({ length: 24 }, (_, i) => txt([ME, LEA, ZOE][i % 3], T_END - 30 * DAY + (i + 1) * HOUR, ['Qui prend la tente ?', 'Moi, et la glacière', 'On part à 6 h'][i % 3])), txt(ZOE, T_END - 28 * DAY, `${ZOE} a démarré un appel vidéo.`, { call_duration: 120 })];
const zoe = talk(ZOE, ME, T_END - 200 * DAY, 25, 20 * HOUR, ['Bien reçu', 'Merci à toi']);

export const messengerFiles = () => [
  thread('inbox', 'leamartin_1001234567890123', LEA, [LEA, ME], leaRecent),
  [M + 'inbox/leamartin_1001234567890123/message_2.json', metaJSON({ participants: [LEA, ME].map(n1), messages: desc(leaOld), title: LEA, is_still_participant: true, thread_path: 'inbox/leamartin_1001234567890123', magic_words: [] })],
  thread('e2ee_cutover', 'leamartin_2001234567890123', LEA, [LEA, ME], leaCut),
  thread('inbox', 'theobrun_1001234567890456', THEO, [THEO, ME], theo),
  thread('inbox', 'roadtripdete_1001234567890789', 'Road trip d\'été', [LEA, ZOE, ME], group, { joinable_mode: { mode: 1, link: S.invitation }, image: { uri: 'x.jpg', creation_timestamp: T_END } }),
  thread('archived_threads', 'zoenoel_1001234567890111', ZOE, [ZOE, ME], zoe),
  thread('inbox', 'facebookuser_1001234567890222', 'Utilisateur Facebook', ['Utilisateur Facebook', ME], talk(ME, 'Utilisateur Facebook', T_END - 700 * DAY, 6, HOUR, ['Toujours dispo ?', 'Oui'])),
  thread('inbox', 'alexpetit_1001234567890333', ALEX, [ALEX, ME], talk(ME, ALEX, T_END - 300 * DAY, 8, HOUR, ['Salut', 'Yo'])),
  thread('inbox', 'alexpetit_1001234567890444', ALEX, [ALEX, ME], talk(ME, ALEX, T_END - 100 * DAY, 4, HOUR, ['Bonjour', 'Bonjour'])),
  thread('filtered_threads', 'promocrypto_1001234567890555', SPAM, [SPAM, ME], [txt(SPAM, T_END - 20 * DAY, 'Gagnez vite'), txt(SPAM, T_END - 19 * DAY, 'Dernière chance')]),
  thread('message_requests', 'ineslopez_1001234567890666', INES, [INES, ME], [txt(INES, T_END - 15 * DAY, 'Bonjour, votre annonce est toujours disponible ?')]),
  [M + 'autofill_information.json', metaJSON({ autofill_information_v2: { PHONE: [S.tel], EMAIL: [S.mail] } })],
];
export const MSG = { lea: leaRecent.length, leaOld: leaOld.length, leaCut: leaCut.length, theo: theo.length, group: group.length, zoe: zoe.length };

/* ---------- Facebook ---------- */
const REACT = ['LIKE', 'LOVE', 'HAHA', 'LIKE', 'WOW'], REACT_FR = { LIKE: "J'aime", LOVE: "J'adore", HAHA: 'Haha', WOW: 'Waouh' };
const WHO = [LEA, THEO, LEA, ZOE, 'Hélène d\'Orgeval'];
const at = i => T_END - i * 3 * DAY - 7 * HOUR;
const cleanR = i => ({ timestamp: at(i), data: [{ reaction: { reaction: REACT[i % 5], actor: ME } }], title: i % 11 === 10 ? `${ME} aime sa propre publication.` : i % 2 ? `${ME} aime la publication de ${WHO[i % 5]}.` : `${ME} a réagi à la photo de ${WHO[i % 5]}.` });
const genR = i => ({ timestamp: at(i), media: [], label_values: [{ ent_field_name: 'Reaction', label: 'Réaction', value: REACT_FR[REACT[i % 5]] }, { label: 'Nom', value: ME }, { label: 'URL', value: 'https://www.facebook.com/x/posts/' + i, href: 'https://www.facebook.com/x/posts/' + i }], fbid: String(900000000000 + i) });
const range = (a, b) => Array.from({ length: b - a }, (_, i) => a + i);
// 50 réactions : 30 + 20 dans les fichiers numérotés, les mêmes 50 dans le fichier générique
export const reactionFiles = (a = 0, b = 50, cut = 30) => [[P + 'comments_and_reactions/likes_and_reactions_1.json', metaJSON(range(a, a + cut).map(cleanR))], [P + 'comments_and_reactions/likes_and_reactions_2.json', metaJSON(range(a + cut, b).map(cleanR))]];
export const genericFile = (a = 0, b = 50) => [P + 'comments_and_reactions/likes_and_reactions.json', metaJSON(range(a, b).map(genR))];

const comment = (i, x, title, more) => ({ timestamp: T_END - i * 5 * DAY, data: [{ comment: { timestamp: T_END - i * 5 * DAY, comment: x, author: ME, ...more } }], title: `${ME} ${title}` });
const friends = [[LEA, 2600], [THEO, 2400], [ZOE, 900], ['Hélène d\'Orgeval', 1500], ['Ami Silencieux', 1200]].map(([name, d]) => ({ name, timestamp: T_END - d * DAY }));
export const profileFile = (since = T_END - 3000 * DAY, name = ME) => ['personal_information/profile_information/profile_information.json', metaJSON({ profile_v2: { name: { full_name: name, first_name: 'Robin', last_name: 'Essai' }, emails: { emails: [S.mail] }, birthday: { year: 1999, month: 1, day: 2 }, phone_numbers: [{ phone_number: S.tel }], address: S.adresse, relationship: { status: S.situation }, registration_timestamp: since, profile_uri: 'https://www.facebook.com/robinessai' } })];
export const facebookFiles = () => [
  [P + 'comments_and_reactions/comments.json', metaJSON({ comments_v2: [comment(1, 'Très belle photo !', `a commenté la photo de ${LEA}.`), comment(2, 'Félicitations à vous deux 🎉', `a répondu au commentaire de ${THEO}.`), comment(3, 'Dispo samedi', 'a commenté la publication de Paul Dupré dans Vide-greniers du 47.', { group: 'Vide-greniers du 47' }), comment(4, 'Merci à tous', 'a commenté sa propre publication.'), comment(5, 'Déjà vu', `a commenté la vidéo de ${LEA}.`)] })],
  [P + 'groups/your_comments_in_groups.json', metaJSON({ group_comments_v2: [comment(3, 'Dispo samedi', 'a commenté la publication de Paul Dupré dans Vide-greniers du 47.', { group: 'Vide-greniers du 47' })] })],
  [P + 'posts/your_posts__check_ins__photos_and_videos_1.json', metaJSON([
    { timestamp: T_END - 12 * DAY, data: [{ post: 'Quel été à la mer !' }, { update_timestamp: T_END - 11 * DAY }], attachments: [{ data: [{ media: { uri: P + 'posts/media/été/1.jpg', creation_timestamp: T_END - 12 * DAY, media_metadata: { photo_metadata: { exif_data: [{ upload_ip: S.ip, latitude: +S.lat }] } } } }, { place: { name: S.ville, coordinate: { latitude: +S.lat, longitude: +S.lon } } }] }], tags: [{ name: LEA }, { name: ZOE }], title: `${ME} est à ${S.ville} avec ${LEA}.` },
    { timestamp: T_END - 100 * DAY, data: [{ post: 'À lire absolument' }], attachments: [{ data: [{ external_context: { name: 'Un article', url: 'https://www.lemonde.fr/article' } }] }], title: `${ME} a partagé un lien.` },
    { timestamp: T_END - 400 * DAY, data: [{ post: 'Joyeux anniversaire !' }], title: `${ME} a écrit sur le journal de ${THEO}.` },
    { timestamp: T_END - 800 * DAY, attachments: [{ data: [{ media: { uri: 'x/vidéo.mp4' } }] }], title: `${ME} a ajouté une nouvelle vidéo.` }])],
  ['logged_information/search/your_search_history.json', metaJSON({ searches_v2: [[1, '"crêperie ouverte"'], [2, '"Léa Martin"'], [30, '"crêperie ouverte"']].map(([d, q]) => ({ timestamp: T_END - d * DAY, title: 'Vous avez cherché', data: [{ text: q }] })) })],
  [P + 'facebook_marketplace/items_sold.json', metaJSON({ items_selling_v2: [{ title: 'Vélo d\'enfant', price: S.prix, seller: S.vendeur, created_timestamp: T_END - 50 * DAY, latitude: +S.lat, longitude: +S.lon, description: 'Appelez-moi au ' + S.tel, location: { name: S.ville } }] })],
  [P + 'facebook_marketplace/payment_history.json', metaJSON({ payments: [{ amount: S.montant, card: S.carte }] })],
  ['logged_information/interactions/recently_viewed.json', metaJSON({ recently_viewed: [{ name: 'Vidéos et émissions', description: 'x', children: [{ name: 'Vidéos regardées', entries: [{ timestamp: T_END - DAY, data: { name: 'Recette de crêpes', uri: 'https://www.facebook.com/watch/?v=1' } }, { timestamp: T_END - 2 * DAY, data: { name: 'Bricolage' } }] }] }, { name: 'Articles Marketplace', entries: [{ timestamp: T_END - 3 * DAY, data: { name: 'Canapé d\'angle', uri: 'x' } }] }] })],
  ['connections/friends/your_friends.json', metaJSON({ friends_v2: friends })],
  ['connections/friends/removed_friends.json', metaJSON({ deleted_friends_v2: [{ name: 'Ancien Contact', timestamp: T_END - 60 * DAY }] })],
  ['connections/friends/sent_friend_requests.json', metaJSON({ sent_requests_v2: [{ name: 'Jamais Répondu', timestamp: T_END - 70 * DAY }] })],
  ['connections/friends/received_friend_requests.json', metaJSON({ received_requests_v2: [{ name: 'Demande Reçue', timestamp: T_END - 80 * DAY }] })],
  ['connections/followers/people_who_followed_you.json', metaJSON({ followers_v3: [{ name: 'Abonné Curieux', timestamp: T_END - 90 * DAY }] })],
  ["connections/followers/who_you've_followed.json", metaJSON({ following_v3: [{ name: 'Mairie d\'Agen', timestamp: T_END - 95 * DAY }] })],
  ['ads_information/advertisers_using_your_activity_or_information.json', metaJSON({ custom_audiences_all_types_v2: [{ advertiser_name: 'Boutique Été', has_data_file_custom_audience: true, has_remarketing_custom_audience: false, has_in_person_store_visit: false }, { advertiser_name: 'Garage Zen', has_data_file_custom_audience: false, has_remarketing_custom_audience: true, has_in_person_store_visit: false }] })],
  ["ads_information/advertisers_you've_interacted_with.json", metaJSON({ history_v2: [{ title: 'Vols pas chers à Noël', action: 'Publicité cliquée', timestamp: T_END - 5 * DAY }] })],
  ['ads_information/ad_preferences.json', metaJSON({ timestamp: T_END, media: [], label_values: [{ label: 'Centres d\'intérêt', vec: [{ value: 'Crêpes' }, { value: 'Randonnée' }] }, { label: 'Situation amoureuse', value: S.situation }], fbid: '1' })],
  ["ads_information/information_you've_submitted_to_advertisers.json", metaJSON({ lead_gen_info_v2: [{ label: 'Téléphone', value: S.tel }, { label: 'x', value: S.formulaire }] })],
  ['apps_and_websites_off_of_facebook/your_activity_off_meta_technologies.json', metaJSON({ off_facebook_activity_v2: [{ name: 'boutique-ete.example', events: [{ id: S.pixel, type: 'PAGE_VIEW', timestamp: T_END - 2 * DAY }, { id: S.pixel, type: 'PURCHASE', timestamp: T_END - 3 * DAY }] }, { name: 'Appli Météo', events: [{ id: S.pixel, type: 'ACTIVATE_APP', timestamp: T_END - 4 * DAY }] }] })],
  profileFile(),
];
// Dossiers et fichiers que Miroir n'a jamais le droit d'ouvrir (unit-530.mjs suit chaque octet demandé à l'archive)
export const sensitiveFiles = () => {
  const bad = v => metaJSON(v) + ' <<< jamais lu >>>';
  return [
    ['security_and_login_information/account_activity.json', bad({ account_activity_v2: [{ action: 'Login', ip_address: S.ip, datr_cookie: S.cookie, city: S.ville, timestamp: T_END }] })],
    ['security_and_login_information/ip_address_activity.json', bad({ used_ip_address_v2: [{ ip: S.ip }] })],
    ['security_and_login_information/recognized_devices.json', bad({ recognized_devices_v2: [{ name: S.device }] })],
    ['security_and_login_information/likes_and_reactions/likes_and_reactions_9.json', bad([{ timestamp: T_END, title: S.ip }])],
    [P + 'facebook_payments/payment_history.json', bad({ payments_v2: { payments: [{ amount: S.montant, card: S.carte, iban: S.iban }] } })],
    ['logged_information/location/primary_location.json', bad({ primary_location_v2: { city_region_pairs: [[S.ville, S.lat, S.lon]] } })],
    ['logged_information/location/timezone.json', bad({ timezone_v2: S.ville })],
    ['personal_information/other_personal_information/your_address_books.json', bad({ address_book_v2: { address_book: [{ name: S.contact, details: [{ contact_point: S.tel }] }] } })],
    ['connections/contacts/synced_contacts.json', bad({ contacts_v2: [{ name: S.contact, phone: S.tel }] })],
    [P + 'facebook_dating/your_dating_activity.json', bad({ dating: [S.rencontre] })],
    ['personal_information/profile_information/contact_info.json', bad({ mail: S.mail, tel: S.tel, naissance: S.naissance })],
    [P + 'posts/places_you_have_been_tagged_in.json', bad([{ name: S.ville }])],
  ];
};
// Médias : plus de 99 % du poids d'un vrai export
const media = i => Buffer.alloc(4000, 65 + (i % 26));
export const mediaFiles = () => [
  [M + 'inbox/leamartin_1001234567890123/photos/1.jpg', media(1)], [M + 'inbox/leamartin_1001234567890123/videos/2.mp4', media(2)], [M + 'inbox/leamartin_1001234567890123/audio/1.mp4', media(3)], [M + 'inbox/leamartin_1001234567890123/gifs/3.gif', media(4)], [M + 'stickers_used/9.png', media(5)],
  ...range(0, 20).map(i => [`${P}posts/media/été/${i}.jpg`, media(i)]), [P + 'posts/media/videos/grosse.mp4', Buffer.alloc(300000, 7)],
];
const zip = (name, files) => ({ name, buf: makeZip(files) });
// Un seul ZIP pour Facebook et Messenger, médias et dossiers sensibles compris
export const metaUnified = () => zip('facebook-robinessai-2026-12-20-AbCdEf12.zip', [...mediaFiles(), ...sensitiveFiles(), ...facebookFiles(), ...reactionFiles(), genericFile(), ...messengerFiles()]);
export const facebookOnly = () => zip('facebook-robinessai-2026-12-20-FbOnly.zip', [...mediaFiles().slice(5), ...facebookFiles(), ...reactionFiles()]);
export const messengerOnly = () => zip('facebook-robinessai-2026-12-20-MsOnly.zip', [...mediaFiles().slice(0, 5), ...messengerFiles()]);
// Export en trois parties : réactions numérotées dans l'une, générique dans une autre, médias seuls dans la troisième
export const metaParts = () => { const F = facebookFiles(), G = messengerFiles(), N = 'facebook-robinessai-2026-12-20-Zz-part-';
  return [zip(N + '1.zip', [...F.slice(0, 8), genericFile(), ...G.slice(0, 5)]), zip(N + '2.zip', [...F.slice(8), ...reactionFiles(), ...G.slice(5)]), zip(N + '3.zip', mediaFiles())]; };
// Export plus récent : 4 réactions de plus, une amie partie, une arrivée, un ami renommé, un message de plus, une réaction ajoutée à un vieux message
export const metaLater = () => {
  const T2 = T_END + 20 * DAY, F = facebookFiles().filter(([p]) => !/your_friends|comments\.json/.test(p)), G = messengerFiles().slice(1);
  const extra = range(1, 5).map(i => ({ ...cleanR(0), timestamp: T_END + i * DAY })), fr = friends.filter(f => f.name !== ZOE).map(f => (f.name === THEO ? { ...f, name: 'Théo Brun-Lefèvre' } : f)).concat([{ name: 'Nouvelle Amie', timestamp: T_END + 3 * DAY }]);
  const lea2 = leaRecent.map(m => (m.content === 'Bonne nuit' ? { ...m, reactions: [{ reaction: '❤', actor: LEA }] } : m)).concat([txt(LEA, T_END + 2 * DAY, 'Bonne année en avance')]);
  return zip('facebook-robinessai-2027-01-09-Later.zip', [...F, ['connections/friends/your_friends.json', metaJSON({ friends_v2: fr })], [P + 'comments_and_reactions/comments.json', metaJSON({ comments_v2: [comment(1, 'Très belle photo !', `a commenté la photo de ${LEA}.`), { ...comment(0, 'Bonne année', `a commenté la publication de ${LEA}.`), timestamp: T2 - DAY }] })],
    [P + 'comments_and_reactions/likes_and_reactions_1.json', metaJSON(extra.reverse().concat(range(0, 50).map(cleanR)))], genericFile(), thread('inbox', 'leamartin_1001234567890123', LEA, [LEA, ME], lea2), ...G]);
};
// Vieil export qui n'a que le fichier générique (réactions 40 à 69 : 10 communes avec les fichiers numérotés, 20 plus anciennes)
export const genericOnly = () => zip('facebook-robinessai-2026-06-01-Gen.zip', [genericFile(40, 70), profileFile()]);
export const otherAccount = () => zip('facebook-quelquun-2026-12-21-Autre.zip', [profileFile(T_END - 1000 * DAY, 'Quelqu\'un D\'autre'), ...reactionFiles(0, 5, 3), thread('inbox', 'x_9991234567890', 'X Inconnu', ['X Inconnu', "Quelqu'un D'autre"], talk("Quelqu'un D'autre", 'X Inconnu', T_END - DAY, 5, 60, ['a']))]);
const page = t => `<!DOCTYPE html><html lang="fr"><head><title>${t}</title></head><body><div>${t}</div></body></html>`;
export const metaHtml = () => zip('facebook-robinessai-2026-12-20-Html.zip', [['start_here.html', page('Vos informations Facebook')], [M + 'inbox/leamartin_1001234567890123/message_1.html', page(LEA)], [P + 'comments_and_reactions/comments.html', page('Commentaires')], ['connections/friends/your_friends.html', page('Amis')], ...mediaFiles().slice(0, 3)]);
export const messengerHtml = () => zip('facebook-robinessai-2026-12-20-HtmlM.zip', [[M + 'inbox/leamartin_1001234567890123/message_1.html', page(LEA)]]);
// Ancienne arborescence (avant 2023) : dossiers à la racine, aucun « your_facebook_activity »
export const metaOld = () => zip('facebook-robinessai.zip', [['comments/comments.json', metaJSON({ comments: [comment(10, 'Vieux commentaire', `a commenté la photo de ${LEA}.`)] })], ['likes_and_reactions/posts_and_comments.json', metaJSON({ reactions: range(60, 64).map(cleanR) })], ['friends/friends.json', metaJSON({ friends: friends.slice(0, 2) })], ['friends/removed_friends.json', metaJSON({ deleted_friends: [] })],
  ['posts/your_posts_1.json', metaJSON([{ timestamp: T_END - 900 * DAY, data: [{ post: 'Ancienne publication' }], title: `${ME} a mis à jour son statut.` }])], ['search_history/your_search_history.json', metaJSON({ searches: [{ timestamp: T_END - 900 * DAY, data: [{ text: '"vieux"' }] }] })], ['location/primary_location.json', metaJSON({ primary_location: { city: S.ville } })],
  ['messages/inbox/LeaMartin_aB3dE5fGhI/message_1.json', metaJSON({ participants: [LEA, ME].map(n1), messages: desc(talk(ME, LEA, T_END - 1200 * DAY, 5, HOUR, ['vieux message'])), title: LEA, thread_type: 'Regular', thread_path: 'inbox/LeaMartin_aB3dE5fGhI' })]]);
// Archive « stockage sécurisé » de Messenger : discussions chiffrées, fichiers à plat, UTF-8 normal
const flat = (nm, i, parts, msgs) => [`${nm}_${i}.json`, JSON.stringify({ participants: parts, threadName: `${nm}_${i}`, messages: msgs.map(([senderName, d, text, more]) => ({ isUnsent: false, media: [], reactions: [], senderName, text, timestamp: (T_END - d * DAY) * 1000, type: 'text', ...more })) })];
export const e2eeZip = () => zip('messages.zip', [flat(LEA, 12, [LEA, ME], [[LEA, 2, 'message chiffré'], [ME, 1.9, 'bien reçu à l\'instant', { reactions: [{ actor: LEA, reaction: '👍' }] }], [LEA, 1.8, '', { type: 'media', media: [{ uri: './media/a.jpeg' }] }], [LEA, 1.7, '', { isUnsent: true }]]), flat('Projet Été', 3, [LEA, ZOE, ME], [[ZOE, 1, 'on commence quand ?']]), ['media/a.jpeg', media(1)]]);

/* ---------- Cas piégés ---------- */
export function metaXss(X) {
  const F = '../'.repeat(0);
  return zip('facebook-robinessai-2026-12-22-Xss.zip', [
    [F + P + 'comments_and_reactions/likes_and_reactions_1.json', metaJSON(range(0, 12).map(i => ({ timestamp: T_END - i * DAY, data: [{ reaction: { reaction: i % 2 ? X : 'LIKE', actor: X } }], title: `${ME} aime la publication de ${i % 3 ? X.slice(0, 100) : i % 2 ? 'constructor' : '__proto__'}.` })))],
    [P + 'comments_and_reactions/comments.json', metaJSON({ comments_v2: range(0, 5).map(i => comment(i + 1, X + i, `a commenté la photo de ${X}.`, { group: X })) })],
    [P + 'posts/your_posts_1.json', metaJSON(range(0, 4).map(i => ({ timestamp: T_END - i * DAY, data: [{ post: X }], attachments: [{ data: [{ external_context: { url: i % 2 ? 'javascript:window.__pwn=5' : 'https://' + X } }] }], tags: [{ name: X }, { name: 'constructor' }], title: X })))],
    ['logged_information/search/your_search_history.json', metaJSON({ searches_v2: [{ timestamp: T_END, data: [{ text: X }] }] })], ['logged_information/interactions/recently_viewed.json', metaJSON({ recently_viewed: [{ name: X, entries: [{ timestamp: T_END, data: { name: X, uri: 'javascript:1' } }] }, { name: 'constructor', entries: [{ timestamp: T_END, data: { name: X } }] }] })],
    [P + 'facebook_marketplace/items_sold.json', metaJSON({ items_selling_v2: [{ title: X, created_timestamp: T_END }] })],
    ['connections/friends/your_friends.json', metaJSON({ friends_v2: [X, 'constructor', '__proto__', 'toString'].map((name, i) => ({ name, timestamp: T_END - i * DAY })) })], ['connections/friends/removed_friends.json', metaJSON({ deleted_friends_v2: [{ name: X, timestamp: T_END }] })],
    ['ads_information/advertisers_using_your_activity_or_information.json', metaJSON({ custom_audiences_all_types_v2: [{ advertiser_name: X, has_data_file_custom_audience: X }] })], ['ads_information/ad_preferences.json', metaJSON({ topics_v2: [X, 'constructor'] })], ["ads_information/advertisers_you've_interacted_with.json", metaJSON({ history_v2: [{ title: X, action: X, timestamp: T_END }] })],
    ['apps_and_websites_off_of_facebook/your_activity_off_meta_technologies.json', metaJSON({ off_facebook_activity_v2: [{ name: X, events: [{ id: 1, type: X, timestamp: T_END }, { id: 2, type: 'constructor', timestamp: T_END }] }] })], profileFile(T_END - 3000 * DAY, X),
    thread('inbox', X.replace(/[\/]/g, '') + '_1001234567890901', X, [X, ME], [...range(0, 14).map(i => txt(i % 2 ? X : ME, T_END - i * HOUR, X + ' numéro' + i, { reactions: [{ reaction: X, actor: X }] })), txt(X, T_END - DAY, undefined, { share: { link: 'javascript:window.__pwn=6', share_text: X } }), { sender_name: X, timestamp_ms: 9e18, content: 'date impossible' }, txt(X, T_END - 2 * DAY, X, { call_duration: 60 })]),
    thread('inbox', 'constructor_1001234567890902', 'constructor', ['constructor', '__proto__', ME], [txt('constructor', T_END, X), txt('__proto__', T_END + 1, 'salut')]),
    thread('filtered_threads', 'x_1001234567890903', X, [X, ME], [txt(X, T_END, X)]),
  ]);
}
export const metaProto = () => [
  zip('facebook-robinessai-2026-12-23-P1.zip', [...reactionFiles(0, 5, 3), thread('inbox', 'a_1001234567890', 'A', ['A', ME], []).map((x, i) => (i ? '{"participants":[],"messages":[{"__proto__":{"pollue":1}}]}' : x))]),
  zip('facebook-robinessai-2026-12-23-P2.zip', [[P + 'comments_and_reactions/comments.json', '{"comments_v2":[],"\\u005f_proto\\u005F_":{"pollue":1}}']]),
];
