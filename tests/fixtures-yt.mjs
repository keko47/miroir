// Exports synthétiques Google Takeout (YouTube et YouTube Music), structure réelle, aucune donnée réelle.
// Takeout en français, coupé en deux parties (-001, -002), avec faux médias (vidéos, images, page web) à ignorer.
import { makeZip } from './zip.mjs';

const ROOT = 'Takeout/YouTube et YouTube Music/';
const iso = t => new Date(t).toISOString();
const U = (y, m, d, h = 12, mi = 0) => Date.UTC(y, m - 1, d, h, mi); // midi UTC : même jour du calendrier de UTC−11 à UTC+11
const CH = {
  sci: ['Science Étonnante', 'UCscience00000000000001'], noz: ['Dr Nozman', 'UCnozman000000000000001'], fou: ['Fouloscopie', 'UCfoulo0000000000000001'],
  cui: ['Cuisine Ancienne', 'UCcuisine00000000000001'], old: ['Chaîne Oubliée', 'UCoubliee00000000000001'], jd: ['Le Grand JD', 'UCgrandjd00000000000001'],
  lui: ['Luidji - Topic', 'UCluidji000000000000001'], dam: ['Damso - Topic', 'UCdamsot00000000000001'], damv: ['DamsoVEVO', 'UCdamsov00000000000001'],
  lom: ['Lomepal - Sujet', 'UClomepal0000000000001'], nek: ['Nekfeu - Topic', 'UCnekfeu00000000000001'],
};
let vseq = 0;
const vid = () => 'v' + String(++vseq).padStart(10, '0');
const VIDS = new Map(); // titre → identifiant (le même titre garde son identifiant)
const idOf = t => { if (!VIDS.has(t)) VIDS.set(t, vid(t)); return VIDS.get(t); };
function music(t, ch, tm) { const id = idOf(t); return { header: 'YouTube Music', title: 'Vous avez regardé ' + t, titleUrl: 'https://music.youtube.com/watch?v=' + id, subtitles: [{ name: CH[ch][0], url: 'https://www.youtube.com/channel/' + CH[ch][1] }], time: iso(tm), products: ['YouTube'], activityControls: ['YouTube watch history'] }; }
function video(t, ch, tm, en) { const id = idOf(t); return { header: 'YouTube', title: (en ? 'Watched ' : 'Vous avez regardé ') + t, titleUrl: 'https://www.youtube.com/watch?v=' + id, subtitles: [{ name: CH[ch][0], url: 'https://www.youtube.com/channel/' + CH[ch][1] }], time: iso(tm), products: ['YouTube'], activityControls: ['YouTube watch history'] }; }

export function ytTakeout(now = new Date()) {
  vseq = 0; VIDS.clear();
  const W = [];
  // Musique
  W.push(music('On verra', 'nek', U(2019, 5, 1, 20)));
  for (let i = 0; i < 14; i++) W.push(music('DAMBALLAH', 'lui', U(2024, 3, 10 + Math.floor(i / 3), 9 + (i % 3) * 4))); // phase d'obsession : 14 écoutes en 5 jours
  for (let i = 0; i < 6; i++) W.push(music('DAMBALLAH', 'lui', U(2025, 1 + i, 3, 18)));
  for (let i = 0; i < 5; i++) W.push(music('Pour deux âmes', 'lui', U(2024, 6, 1 + i * 5, 17)));
  for (let i = 0; i < 4; i++) W.push(music('Θ. Macarena', 'dam', U(2023, 9, 2 + i * 7, 16)));
  for (let i = 0; i < 3; i++) W.push(video('Damso - Θ. Macarena (Clip officiel)', 'damv', U(2023, 10, 2 + i, 21)));
  for (let i = 0; i < 6; i++) W.push(music('Trop beau', 'lom', U(2022, 11, 4 + i, 1, 30))); // la nuit (1 h 30 UTC)
  // Vidéos
  W.push(video('La relativité en 5 minutes', 'sci', U(2018, 2, 3, 19)));
  for (let i = 0; i < 11; i++) W.push(video('Le paradoxe n°' + (i + 1), 'sci', U(2021 + Math.floor(i / 3), 1 + (i % 12), 8, 20)));
  for (let i = 0; i < 5; i++) W.push(video('Expérience folle ' + (i + 1), 'noz', U(2026, 1 + i, 12, 14)));
  W.push(video('La foule pense-t-elle ?', 'fou', U(2026, 6, 1, 22)));
  W.push(video('Les bouchons expliqués', 'fou', U(2026, 6, 2, 22), true)); // entrée en anglais (Watched …)
  W.push(video('Marcher en groupe', 'fou', U(2026, 6, 3, 22), true));
  W.push(video('Pain du Moyen Âge', 'cui', U(2019, 3, 3, 12)));
  for (let i = 0; i < 11; i++) W.push(video('Marathon de science n°' + (i + 1), 'sci', U(2023, 7, 14, 8 + i))); // journée record : 11 vidéos
  // Supprimées, indisponibles, publicités
  for (let i = 0; i < 3; i++) W.push({ header: 'YouTube', title: 'Vous avez regardé une vidéo qui a été supprimée', time: iso(U(2020, 4, 1 + i, 10)), products: ['YouTube'] });
  for (let i = 0; i < 2; i++) W.push({ header: 'YouTube', title: 'Vous avez regardé https://www.youtube.com/watch?v=privee' + i, titleUrl: 'https://www.youtube.com/watch?v=privee' + i, time: iso(U(2020, 5, 1 + i, 10)), products: ['YouTube'] });
  for (let i = 0; i < 3; i++) W.push({ header: 'YouTube', title: 'Vous avez regardé Super promo ' + i, titleUrl: 'https://www.youtube.com/watch?v=pub' + i, subtitles: [{ name: 'Marque Pub', url: 'https://www.youtube.com/channel/UCpub000000000000000001' }], time: iso(U(2025, 2, 1 + i, 10)), products: ['YouTube'], details: [{ name: 'Issu des annonces Google' }] });
  W.push({ header: 'YouTube', title: 'Watched Big sale', titleUrl: 'https://www.youtube.com/watch?v=pubEN', time: iso(U(2025, 2, 9, 10)), products: ['YouTube'], details: [{ name: 'From Google Ads' }] });
  W.push({ header: 'YouTube', title: 'Watched Summer deal', titleUrl: 'https://www.youtube.com/watch?v=pubEN2', time: iso(U(2025, 7, 9, 10)), products: ['YouTube'], details: [{ name: 'From Google Ads' }] });
  // Ce jour-là : même jour et même mois qu'aujourd'hui, en 2024 et 2025
  const md = [now.getMonth() + 1, now.getDate()];
  W.push(music('Ce jour-là, chanson', 'lui', U(2024, md[0], md[1], 15)));
  W.push(music('Ce jour-là, chanson', 'lui', U(2024, md[0], md[1], 16)));
  W.push(video('Ce jour-là, vidéo', 'sci', U(2025, md[0], md[1], 11)));
  W.sort((a, b) => Date.parse(b.time) - Date.parse(a.time)); // Takeout : le plus récent d'abord
  const S = [
    ...[1, 2, 3].map(i => ({ header: 'YouTube', title: 'Vous avez recherché damballah luidji', titleUrl: 'https://www.youtube.com/results?search_query=damballah+luidji', time: iso(U(2024, 3, 9 + i, 8)), products: ['YouTube'] })),
    ...[1, 2].map(i => ({ header: 'YouTube', title: 'Vous avez recherché relativité générale', titleUrl: 'https://www.youtube.com/results?search_query=relativit%C3%A9+g%C3%A9n%C3%A9rale', time: iso(U(2021, 2, i, 8)), products: ['YouTube'] })),
    { header: 'YouTube', title: 'Searched for fouloscopie', titleUrl: 'https://www.youtube.com/results?search_query=fouloscopie', time: iso(U(2026, 5, 30, 8)), products: ['YouTube'] },
    { header: 'YouTube Music', title: 'Vous avez recherché trop beau lomepal', time: iso(U(2022, 11, 3, 8)), products: ['YouTube'] },
    { header: 'YouTube', title: 'Vous avez regardé Super promo', time: iso(U(2025, 2, 1, 10)), products: ['YouTube'], details: [{ name: 'Issu des annonces Google' }] },
  ];
  const q = s => '"' + String(s).replace(/"/g, '""') + '"';
  const csv = rows => '\uFEFF' + rows.map(r => r.map(q).join(',')).join('\r\n') + '\r\n';
  const sci5 = idOf('Le paradoxe n°5');
  const C_HEAD = ['ID du commentaire', 'ID de la chaîne', 'Horodatage de la création du commentaire', 'Prix', 'ID du commentaire parent', 'ID du post', 'ID de la vidéo', 'Texte du commentaire'];
  const c1 = csv([C_HEAD,
    ['Ugx1', 'UCmoi', '2022-05-08T20:31:00.123+00:00', '0', '', '', sci5, '{"takeoutSegments":[{"text":"Génial, "},{"text":"merci pour l\'explication 😂"}]}'],
    ['Ugx2', 'UCmoi', '2023-01-02T10:00:00+00:00', '0', 'Ugparent', '', 'autreVideo1', '{"text":"Tout à fait d\'accord, la foule a raison"}']]);
  const c2 = csv([C_HEAD,
    ['Ugx2', 'UCmoi', '2023-01-02T10:00:00+00:00', '0', 'Ugparent', '', 'autreVideo1', '{"text":"Tout à fait d\'accord, la foule a raison"}'], // doublon d'un fichier à l'autre
    ['Ugx3', 'UCmoi', '2026-06-02 22:15:00 UTC', '0', '', '', idOf('Les bouchons expliqués'), 'Incroyable cette vidéo sur les bouchons, vraiment']]);
  // 6 chaînes connues + 40 jamais regardées (pour la longue liste « Voir les X autres › »)
  const ghostSubs = Array.from({ length: 40 }, (_, i) => ['UCfantome' + String(i + 1).padStart(14, '0'), 'http://www.youtube.com/channel/UCfantome' + String(i + 1).padStart(14, '0'), 'Chaîne fantôme ' + String(i + 1).padStart(2, '0')]);
  const subs = csv([['ID de la chaîne', 'URL de la chaîne', 'Titre de la chaîne'], ...['sci', 'noz', 'fou', 'cui', 'old', 'jd'].map(k => [CH[k][1], 'http://www.youtube.com/channel/' + CH[k][1], CH[k][0]]), ...ghostSubs]);
  const plRoad = csv([['ID de la vidéo', 'Horodatage de la création de la vidéo de playlist'], [idOf('Le paradoxe n°1'), '2022-07-01T10:00:00+00:00'], [idOf('Expérience folle 2'), '2026-02-20T10:00:00+00:00'], ['inconnue0001', '2026-03-01T10:00:00+00:00']]);
  const plWL = csv([['Video ID', 'Playlist Video Creation Timestamp'], ['wl000000001', '2025-01-01T10:00:00+00:00'], ['wl000000002', '2025-01-02T10:00:00+00:00'], ['wl000000003', '2025-01-03T10:00:00+00:00'], [idOf('Marcher en groupe'), '2026-05-30T10:00:00+00:00']]);
  const plIndex = csv([['ID de la playlist', 'Ajouter de nouvelles vidéos en haut', 'Titre de la playlist (original)', 'Horodatage de la création de la playlist', 'Visibilité de la playlist'], ['PL1', 'False', 'Road trip', '2022-07-01T10:00:00+00:00', 'Private']]);
  const lib = csv([['Song Title', 'Album Title', 'Artist Name 1', 'Artist Name 2'], ['DAMBALLAH', 'Saison 00', 'Luidji', ''], ['Trop beau', 'Jeannine', 'Lomepal', ''], ['Θ. Macarena', 'Lithopédion', 'Damso', '']]);
  const chan = csv([['ID de la chaîne', 'Titre de la chaîne (original)', 'Visibilité'], ['UCmoi', 'Robin Test', 'Public']]);
  const fake = n => Buffer.alloc(n, 7); // faux médias : jamais décompressés par Miroir
  const stamp = 'takeout-20261220T171500Z';
  const p1 = [
    ['Takeout/archive_browser.html', '<html><body>Archive</body></html>'],
    [ROOT + 'historique/watch-history.json', JSON.stringify(W, null, 2)],
    [ROOT + 'historique/Historique des recherches.json', JSON.stringify(S, null, 2)],
    [ROOT + 'abonnements/abonnements.csv', subs],
    [ROOT + 'commentaires/commentaires.csv', c1],
    [ROOT + 'chaînes/chaîne.csv', chan],
    [ROOT + 'chaînes/Fonctionnalités de la chaîne.csv', csv([['Fonctionnalité', 'État'], ['Abonnés visibles', 'Oui']])],
    [ROOT + 'playlists/playlists.csv', plIndex],
    [ROOT + 'playlists/Vidéos de Road trip.csv', plRoad],
    [ROOT + 'playlists/Watch later-videos.csv', plWL],
    [ROOT + 'playlists/Road trip.jpg', fake(40000)],
  ];
  const p2 = [
    [ROOT + 'commentaires/commentaires(1).csv', c2],
    [ROOT + 'music (library and uploads)/music library songs.csv', lib],
    [ROOT + 'vidéos/Ma première vidéo.mp4', fake(600000)],
    [ROOT + 'vidéos/Ma première vidéo.json', '{"titre":"Ma première vidéo"}'], // métadonnées de mes vidéos : ignorées
    [ROOT + 'chaînes/chat_media/miniature.jpg', fake(30000)],
  ];
  const watchRecs = W.filter(w => !w.details);
  const EXPECT = {
    watch: W.length, ads: W.length - watchRecs.length, gone: 5, music: watchRecs.filter(w => w.header === 'YouTube Music').length,
    video: watchRecs.filter(w => w.header !== 'YouTube Music').length, searches: 7, searchDistinct: 4, comments: 3,
    subs: 46, ghostsNever: 42, ghostsOld: 1, playlists: 2, wl: 4, lib: 3, profile: 'Robin Test',
    obsession: { t: 'DAMBALLAH', n: 14 }, topArtist: 'Luidji', topTrack: 'DAMBALLAH', topChannel: 'Science Étonnante',
    damso: { all: 7, music: 4, video: 3 }, md, oldestVideo: 'La relativité en 5 minutes', oldestMusic: 'On verra',
    media: 6, // jamais ouverts : page web, « Fonctionnalités de la chaîne », image de playlist, vidéo, ses métadonnées, miniature
  };
  return { parts: [{ name: stamp + '-001.zip', buf: makeZip(p1) }, { name: stamp + '-002.zip', buf: makeZip(p2) }], W, S, EXPECT, idOf };
}

// Un historique seul (export en anglais) : 3 entrées déjà connues, 2 nouvelles
export function ytWatchOnly(W) {
  const known = W.filter(w => !w.details && w.titleUrl).slice(0, 3).map(w => Object.assign({}, w, { title: w.title.replace(/^Vous avez regardé /, 'Watched ') }));
  const fresh = [
    { header: 'YouTube', title: 'Watched Nouvelle vidéo du lot seul', titleUrl: 'https://www.youtube.com/watch?v=seul000001', subtitles: [{ name: 'Fouloscopie', url: 'https://www.youtube.com/channel/' + CH.fou[1] }], time: iso(U(2026, 12, 18, 20)), products: ['YouTube'] },
    { header: 'YouTube Music', title: 'Watched DAMBALLAH', titleUrl: 'https://music.youtube.com/watch?v=' + W.find(w => /DAMBALLAH/.test(w.title)).titleUrl.split('v=')[1], subtitles: [{ name: 'Luidji - Topic', url: 'https://www.youtube.com/channel/' + CH.lui[1] }], time: iso(U(2026, 12, 19, 20)), products: ['YouTube'] },
  ];
  return { name: 'watch-history.json', buf: Buffer.from(JSON.stringify([...fresh, ...known])), added: 2, known: 3 };
}

// Archive Snapchat : reconnue, refusée poliment jusqu'à la 5.1
export function snapArchive() {
  return { name: 'mydata~1734000000000.zip', buf: makeZip([['json/account.json', { Basic_Information: { Username: 'test' } }], ['json/chat_history.json', { 'Received Saved Chat History': [] }], ['chat_media/2024-01-01_b~media.jpg', Buffer.alloc(5000, 1)], ['index.html', '<html></html>']]) };
}

// Historique massif pour le test de performance : n entrées (60 % musique, 40 % vidéo), sur dix ans
export function ytMassive(n = 100000) {
  const W = massW(n);
  const json = JSON.stringify(W, null, 2);
  return { name: 'takeout-20261201T100000Z-001.zip', size: json.length, W, buf: makeZip([[ROOT + 'historique/watch-history.json', json], [ROOT + 'vidéos/gros.mp4', Buffer.alloc(2000000, 3)]]) };
}
// Le même historique massif en pages web (format par défaut de Takeout)
export function ytMassiveHtml(W) {
  const html = ytHtml(W, 'vrai');
  return { name: 'takeout-20261202T100000Z-001.zip', size: html.length, buf: makeZip([[ROOT + 'historique/watch-history.html', html], [ROOT + 'vidéos/gros.mp4', Buffer.alloc(2000000, 3)]]) };
}
function massW(n) {
  const W = [], t0 = Date.UTC(2016, 0, 1), span = Date.UTC(2026, 11, 1) - t0;
  for (let i = 0; i < n; i++) {
    const tm = t0 + Math.floor((span * (n - i)) / n);
    if (i % 5 < 3) {
      const a = i % 500, t = (i * 7) % 20;
      W.push({ header: 'YouTube Music', title: `Vous avez regardé Morceau ${t} de l'artiste ${a}`, titleUrl: `https://music.youtube.com/watch?v=m${a}x${t}`, subtitles: [{ name: `Artiste ${a} - Topic`, url: `https://www.youtube.com/channel/UCartiste${String(a).padStart(12, '0')}` }], time: new Date(tm).toISOString(), products: ['YouTube'], activityControls: ['YouTube watch history'] });
    } else {
      const c = i % 800;
      W.push({ header: 'YouTube', title: `Vous avez regardé Vidéo ${i} de la chaîne ${c}`, titleUrl: `https://www.youtube.com/watch?v=v${i}`, subtitles: [{ name: `Chaîne ${c}`, url: `https://www.youtube.com/channel/UCchaine${String(c).padStart(13, '0')}` }], time: new Date(tm).toISOString(), products: ['YouTube'], activityControls: ['YouTube watch history'] });
    }
  }
  return W;
}

// Le même historique en pages web, comme Takeout le livre par défaut (cartes « outer-cell », dates en français, heure de Paris).
// tz : fuseau écrit dans la page ('vrai' : UTC+1 / UTC+2 ; 'faux' : « UTC » partout, pour le recalage ; 'aucun' : pas de fuseau)
const FRD = new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit', timeZoneName: 'short' });
const FRD0 = new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit' });
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
export function ytHtml(items, tz = 'vrai') {
  const when = t => { const d = new Date(Date.parse(t)); if (tz === 'aucun') return FRD0.format(d); if (tz === 'faux') return FRD0.format(d) + ' UTC'; return FRD.format(d); };
  const cells = items.map(it => {
    const raw = String(it.title || '');
    const pre = (raw.match(/^(Vous avez regardé|Watched|Vous avez recherché|Searched for)\s+/) || [])[0] || '';
    const label = raw.slice(pre.length);
    const act = it.titleUrl ? `${esc(pre.trim())}&nbsp;<a href="${esc(it.titleUrl)}">${esc(label)}</a>` : esc(raw);
    const ch = it.subtitles && it.subtitles[0] ? `<br><a href="${esc(it.subtitles[0].url)}">${esc(it.subtitles[0].name)}</a>` : '';
    const det = it.details ? `<b>Détails :</b><br>&emsp;${esc(it.details[0].name)}<br>` : '';
    return `<div class="outer-cell mdl-cell mdl-cell--12-col mdl-shadow--2dp"><div class="mdl-grid"><div class="header-cell mdl-cell mdl-cell--12-col"><p class="mdl-typography--title">${esc(it.header)}<br></p></div><div class="content-cell mdl-cell mdl-cell--6-col mdl-typography--body-1">${act}${ch}<br>${when(it.time)}</div><div class="content-cell mdl-cell mdl-cell--6-col mdl-typography--body-1 mdl-typography--text-right"></div><div class="content-cell mdl-cell mdl-cell--12-col mdl-typography--caption"><b>Produits :</b><br>&emsp;YouTube<br>${det}<b>Pourquoi cette activité apparaît-elle ?</b><br>&emsp;Cette activité a été enregistrée dans votre compte Google, car les paramètres suivants étaient activés :&nbsp;Historique des vidéos regardées sur YouTube.</div></div></div>`;
  });
  return '<html><head><meta charset="utf-8"><style>body{}</style></head><body><div class="mdl-grid">' + cells.join('') + '</div></body></html>';
}
// Takeout « comme celui de l'amie » : historique en HTML (2 pages web), abonnements et commentaires en CSV, médias
export function ytTakeoutHtml(TK, tz = 'vrai') {
  const ROOT2 = 'Takeout/YouTube et YouTube Music/';
  return { name: 'takeout-20261221T090000Z-001.zip', buf: makeZip([
    ['Takeout/archive_browser.html', '<html><body>Archive</body></html>'],
    [ROOT2 + 'historique/watch-history.html', ytHtml(TK.W, tz)],
    [ROOT2 + 'historique/search-history.html', ytHtml(TK.S, tz)],
    [ROOT2 + 'vidéos/Ma vidéo.mp4', Buffer.alloc(200000, 7)],
  ]) };
}

// 5.1.2 : le même Takeout pour un compte Google réglé en anglais : dossiers et fichiers (« YouTube and YouTube Music »,
// history/, subscriptions/, comments/, channels/, playlists/), en-têtes de colonnes, libellés (« Watched », « Searched for »,
// « From Google Ads », vidéo supprimée) ; et l'historique en pages web aux dates anglaises (« Dec 20, 2026, 3:27:34 PM CET »).
export function ytTakeoutEN(now = new Date()) {
  const TK = ytTakeout(now);
  const RT = 'Takeout/YouTube and YouTube Music/';
  const en = s => String(s).replace(/^Vous avez regardé une vidéo qui a été supprimée$/, 'Watched a video that has been removed')
    .replace(/^Vous avez regardé /, 'Watched ').replace(/^Vous avez recherché /, 'Searched for ');
  const tr = it => Object.assign({}, it, { title: en(it.title) }, it.details ? { details: [{ name: 'From Google Ads' }] } : {});
  const W = TK.W.map(tr), S = TK.S.map(tr);
  const q = s => '"' + String(s).replace(/"/g, '""') + '"';
  const csv = rows => '\uFEFF' + rows.map(r => r.map(q).join(',')).join('\r\n') + '\r\n';
  const C_HEAD = ['Comment ID', 'Channel ID', 'Comment Create Timestamp', 'Price', 'Parent Comment ID', 'Post ID', 'Video ID', 'Comment Text'];
  const sci5 = TK.idOf('Le paradoxe n°5');
  const c1 = csv([C_HEAD,
    ['Ugx1', 'UCmoi', '2022-05-08T20:31:00.123+00:00', '0', '', '', sci5, '{"takeoutSegments":[{"text":"Génial, "},{"text":"merci pour l\'explication 😂"}]}'],
    ['Ugx2', 'UCmoi', '2023-01-02T10:00:00+00:00', '0', 'Ugparent', '', 'autreVideo1', '{"text":"Tout à fait d\'accord, la foule a raison"}']]);
  const c2 = csv([C_HEAD,
    ['Ugx2', 'UCmoi', '2023-01-02T10:00:00+00:00', '0', 'Ugparent', '', 'autreVideo1', '{"text":"Tout à fait d\'accord, la foule a raison"}'],
    ['Ugx3', 'UCmoi', '2026-06-02 22:15:00 UTC', '0', '', '', TK.idOf('Les bouchons expliqués'), 'Incroyable cette vidéo sur les bouchons, vraiment']]);
  const ghostSubs = Array.from({ length: 40 }, (_, i) => ['UCfantome' + String(i + 1).padStart(14, '0'), 'http://www.youtube.com/channel/UCfantome' + String(i + 1).padStart(14, '0'), 'Chaîne fantôme ' + String(i + 1).padStart(2, '0')]);
  const subs = csv([['Channel Id', 'Channel Url', 'Channel Title'], ...['sci', 'noz', 'fou', 'cui', 'old', 'jd'].map(k => [CH[k][1], 'http://www.youtube.com/channel/' + CH[k][1], CH[k][0]]), ...ghostSubs]);
  const plRoad = csv([['Video ID', 'Playlist Video Creation Timestamp'], [TK.idOf('Le paradoxe n°1'), '2022-07-01T10:00:00+00:00'], [TK.idOf('Expérience folle 2'), '2026-02-20T10:00:00+00:00'], ['inconnue0001', '2026-03-01T10:00:00+00:00']]);
  const plWL = csv([['Video ID', 'Playlist Video Creation Timestamp'], ['wl000000001', '2025-01-01T10:00:00+00:00'], ['wl000000002', '2025-01-02T10:00:00+00:00'], ['wl000000003', '2025-01-03T10:00:00+00:00'], [TK.idOf('Marcher en groupe'), '2026-05-30T10:00:00+00:00']]);
  const plIndex = csv([['Playlist ID', 'Add new videos to top', 'Playlist Title (Original)', 'Playlist Title (Original) Language', 'Playlist Create Timestamp', 'Playlist Visibility'], ['PL1', 'False', 'Road trip', '', '2022-07-01T10:00:00+00:00', 'Private']]);
  const lib = csv([['Song Title', 'Album Title', 'Artist Name 1', 'Artist Name 2'], ['DAMBALLAH', 'Saison 00', 'Luidji', ''], ['Trop beau', 'Jeannine', 'Lomepal', ''], ['Θ. Macarena', 'Lithopédion', 'Damso', '']]);
  const chan = csv([['Channel ID', 'Channel Title (Original)', 'Channel Visibility'], ['UCmoi', 'Robin Test', 'Public']]);
  const fake = k => Buffer.alloc(k, 7);
  const stamp = 'takeout-20261220T171500Z';
  const p1 = [
    ['Takeout/archive_browser.html', '<html><body>Archive</body></html>'],
    [RT + 'history/watch-history.json', JSON.stringify(W, null, 2)],
    [RT + 'history/search-history.json', JSON.stringify(S, null, 2)],
    [RT + 'subscriptions/subscriptions.csv', subs],
    [RT + 'comments/comments.csv', c1],
    [RT + 'channels/channel.csv', chan],
    [RT + 'channels/channel feature data.csv', csv([['Feature', 'State'], ['Subscribers visible', 'Yes']])],
    [RT + 'playlists/playlists.csv', plIndex],
    [RT + 'playlists/Road trip-videos.csv', plRoad],
    [RT + 'playlists/Watch later-videos.csv', plWL],
    [RT + 'playlists/Road trip.jpg', fake(40000)],
  ];
  const p2 = [
    [RT + 'comments/comments(1).csv', c2],
    [RT + 'music (library and uploads)/music library songs.csv', lib],
    [RT + 'videos/My first video.mp4', fake(600000)],
    [RT + 'videos/My first video.json', '{"title":"My first video"}'],
    [RT + 'channels/chat_media/thumbnail.jpg', fake(30000)],
  ];
  return { parts: [{ name: stamp + '-001.zip', buf: makeZip(p1) }, { name: stamp + '-002.zip', buf: makeZip(p2) }], W, S, EXPECT: TK.EXPECT, idOf: TK.idOf };
}
// Historique en pages web d'un compte en anglais : « Watched … », « Products: », « Details: », dates anglaises (heure de Paris)
const END = new Intl.DateTimeFormat('en-US', { timeZone: 'Europe/Paris', month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit', second: '2-digit', hour12: true, timeZoneName: 'short' });
export function ytHtmlEN(items) {
  const cells = items.map(it => {
    const raw = String(it.title || '');
    const pre = (raw.match(/^(Watched|Searched for)\s+/) || [])[0] || '';
    const label = raw.slice(pre.length);
    const act = it.titleUrl ? `${esc(pre.trim())}&nbsp;<a href="${esc(it.titleUrl)}">${esc(label)}</a>` : esc(raw);
    const ch = it.subtitles && it.subtitles[0] ? `<br><a href="${esc(it.subtitles[0].url)}">${esc(it.subtitles[0].name)}</a>` : '';
    const det = it.details ? `<b>Details:</b><br>&emsp;${esc(it.details[0].name)}<br>` : '';
    // « Dec 20, 2026, 3:27:34 PM GMT+1 » (Chrome) → « … PM CET », comme Takeout
    const when = END.format(new Date(Date.parse(it.time))).replace(/GMT\+1$/, 'CET').replace(/GMT\+2$/, 'CEST');
    return `<div class="outer-cell mdl-cell mdl-cell--12-col mdl-shadow--2dp"><div class="mdl-grid"><div class="header-cell mdl-cell mdl-cell--12-col"><p class="mdl-typography--title">${esc(it.header)}<br></p></div><div class="content-cell mdl-cell mdl-cell--6-col mdl-typography--body-1">${act}${ch}<br>${when}</div><div class="content-cell mdl-cell mdl-cell--6-col mdl-typography--body-1 mdl-typography--text-right"></div><div class="content-cell mdl-cell mdl-cell--12-col mdl-typography--caption"><b>Products:</b><br>&emsp;YouTube<br>${det}<b>Why is this here?</b><br>&emsp;This activity was saved to your Google Account because the following settings were on:&nbsp;YouTube watch history.</div></div></div>`;
  });
  return '<html><head><meta charset="utf-8"></head><body><div class="mdl-grid">' + cells.join('') + '</div></body></html>';
}
