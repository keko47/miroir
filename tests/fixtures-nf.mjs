// Archives Netflix de test (5.5), calquées sur la structure réelle auditée d'une archive de dix ans : dossier racine en chiffres, quatre tableaux
// utiles dans CONTENT_INTERACTION, et tout le reste (compte, paiements, adresses IP, appareils, messages…) qui ne doit jamais arriver dans la base.
// Aucune donnée réelle. Le hasard est semé : la même archive à chaque fois.
import { makeZip } from './zip.mjs';

const pad = x => String(x).padStart(2, '0');
export const U = (y, m, d, h = 0, mi = 0, s = 0) => Date.UTC(y, m - 1, d, h, mi, s);
export const stamp = ms => new Date(ms).toISOString().slice(0, 19).replace('T', ' ');
export const hms = s => `${pad(Math.floor(s / 3600))}:${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}`;
const cell = v => { v = String(v == null ? '' : v); return /[",\r\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
export const csv = (head, rows, eol = '\n') => [head, ...rows].map(r => r.map(cell).join(',')).join(eol) + eol;

// En-têtes exacts, dans l'ordre observé
export const HEAD = {
  view: ['Profile Name', 'Start Time', 'Duration', 'Attributes', 'Title', 'Supplemental Video Type', 'Device Type', 'Bookmark', 'Latest Bookmark', 'Country'],
  search: ['Profile Name', 'Country Iso Code', 'Device', 'Is Kids', 'Query Typed', 'Displayed Name', 'Action', 'Section', 'Utc Timestamp'],
  rate: ['Profile Name', 'Title Name', 'Rating Type', 'Star Value', 'Thumbs Value', 'Device Model', 'Event Utc Ts', 'Region View Date'],
  list: ['Profile Name', 'Title Name', 'Country', 'Utc Title Add Date'],
};
const FILE = { view: 'ViewingActivity.csv', search: 'SearchHistory.csv', rate: 'Ratings.csv', list: 'MyList.csv' };
const AUTO = 'Autoplayed: user action: None; ', INTER = 'Has branched playback; ';
// Une ligne de chaque tableau, à partir d'un objet court ; order : colonnes dans un autre ordre
const CELLS = {
  view: r => ({ 'Profile Name': r.p, 'Start Time': stamp(r.tm), Duration: r.dur != null ? r.dur : hms(r.s), Attributes: r.at || '', Title: r.t, 'Supplemental Video Type': r.k || '', 'Device Type': r.d || 'Samsung 2019 UHD TV Smart TV', Bookmark: hms(r.b != null ? r.b : r.s || 0), 'Latest Bookmark': r.nl ? 'Not latest view' : hms(r.b != null ? r.b : r.s || 0), Country: r.c || 'FR (France)' }),
  search: r => ({ 'Profile Name': r.p, 'Country Iso Code': 'FR', Device: r.dv || 'Smart TV', 'Is Kids': r.kid ? 1 : 0, 'Query Typed': r.q, 'Displayed Name': r.d || '', Action: r.k || 'select', Section: r.se || 'Titles', 'Utc Timestamp': stamp(r.tm) }),
  rate: r => ({ 'Profile Name': r.p, 'Title Name': r.t, 'Rating Type': r.k, 'Star Value': r.k === 'star' ? r.v : '', 'Thumbs Value': r.k === 'thumb' ? r.v : '', 'Device Model': 'Smart TV', 'Event Utc Ts': stamp(r.tm), 'Region View Date': '' }),
  list: r => ({ 'Profile Name': r.p, 'Title Name': r.t, Country: 'FR (France)', 'Utc Title Add Date': r.at }),
};
export const table = (kind, rows, order) => { const h = order || HEAD[kind]; return csv(h, rows.map(r => { const c = CELLS[kind](r); return h.map(k => c[k]); })); };

// Valeurs sensibles des dossiers ignorés : jamais dans la base, ni en clair ni en morceau
export const SECRETS = { mail: 'camille.secret@example.com', phone: '+33698765432', card: '4970105555555557', ip: '203.0.113.77', street: '8 impasse des Lilas', esn: 'NFCDCH-02-AZERTY9988', msg: 'Votre moyen de paiement a été refusé', game: 'Partie secrète', birth: '1991-02-03' };
const S = SECRETS;
export const closedFiles = root => [
  ['ACCOUNT/AccountDetails.csv', csv(['First Name', 'Last Name', 'Email Address', 'Phone Number'], [['Camille', 'Secret', S.mail, S.phone]])],
  ['PAYMENT_AND_BILLING/BillingHistory.csv', csv(['Transaction Date', 'Mop Last 4', 'Card'], [['2026-01-04', '5557', S.card]])],
  ['IP_ADDRESSES/IpAddressesLogin.csv', csv(['Esn', 'Country', 'Device Description', 'Ip', 'Region Code', 'Ts'], [[S.esn, 'FR', 'Smart TV', S.ip, 'IDF', '2026-01-04 10:00:00']])],
  ['DEVICES/Devices.csv', csv(['Profile Name', 'Esn', 'Device Type'], [['Camille', S.esn, 'Smart TV']])],
  ['PROFILES/Profiles.csv', csv(['Profile Name', 'Maturity Level', 'Primary Lang', 'Birth'], [['Camille', 'adult', 'fr-FR', S.birth]])],
  ['CLICKSTREAM/Clickstream.csv', csv(['Profile Name', 'Source', 'Navigation Level', 'Click Utc Ts'], [['Camille', 'Smart TV', 'browseTitles', '2026-01-04 10:00:00']])],
  ['MESSAGES/MessagesSentByNetflix.csv', csv(['Profile Name', 'Message Name', 'Content'], [['Camille', 'BILLING', S.msg]])],
  ['GAMES/GamePlaySession.csv', csv(['Profile Name', 'Game Title', 'Duration'], [['Camille', S.game, '00:12:00']])],
  ['SURVEYS/ProductCancellationSurvey.txt', S.street],
  ['CUSTOMER_SERVICE/CSContact.txt', S.street],
  ['CONTENT_INTERACTION/PlaybackRelatedEvents.csv', csv(['Profile Name', 'Title Description', 'Playback Start Utc Ts', 'Playtraces'], [['Camille', 'The Crown', '2026-01-04 10:00:00', `[{""eventType"":""start"",""esn"":""${S.esn}""}]`]])],
  ['CONTENT_INTERACTION/IndicatedPreferences.csv', csv(['Profile Name', 'Show', 'Has Watched', 'Is Interested', 'Event Date'], [['Camille', 'Préférence secrète', 'false', 'true', '2016-05-01']])],
  ['Cover sheet.pdf', '%PDF-1.4 ' + S.street], ['Additional Information.pdf', '%PDF-1.4 ' + S.mail],
].map(([n, c]) => [root + n, c]);

/* tables : { view, search, rate, list } en lignes courtes ; un tableau absent n'est pas dans le ZIP. o.root, o.name, o.order (colonnes), o.raw (textes
   tout prêts à la place d'un tableau), o.closed: false (sans les dossiers ignorés) */
export function archive(tables, o = {}) {
  const root = o.root == null ? '936937668676741237/' : o.root, D = root + 'CONTENT_INTERACTION/', L = [];
  for (const k of Object.keys(FILE)) { const c = o.raw && o.raw[k] != null ? o.raw[k] : tables[k] ? table(k, tables[k], o.order && o.order[k]) : null; if (c != null) L.push([D + FILE[k], c]); }
  return { name: o.name || 'netflix-report.zip', buf: makeZip([...(o.closed === false ? [] : closedFiles(root)), ...L]) };
}
const D3 = { fr: d => `${pad(d.getUTCDate())}/${pad(d.getUTCMonth() + 1)}/${d.getUTCFullYear()}`, us: d => `${d.getUTCMonth() + 1}/${d.getUTCDate()}/${pad(d.getUTCFullYear() % 100)}`, iso: d => d.toISOString().slice(0, 10) };
// Liste rapide : [[titre, date (ms)]], du plus récent au plus ancien, comme Netflix ; fmt : fr, us ou iso
export const quick = (rows, fmt = 'fr', name = 'NetflixViewingHistory.csv') => ({ name, buf: Buffer.from('Title,Date\n' + rows.map(([t, tm]) => `"${t.replace(/"/g, '""')}","${D3[fmt](new Date(tm))}"`).join('\n'), 'utf8') });

/* ---------- Un foyer entier, simulé ----------
   Trois profils, de 2017 à fin 2026 : séries suivies soir après soir, films, relectures, week-ends de marathon, bandes-annonces lancées toutes seules,
   faux départs, vacances à l'étranger, appareils qui changent. from/to : période ; scale : densité (1 : environ 9 000 lignes). */
const rng = seed => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
// [nom, saisons, épisodes par saison, minutes, étiquette]
const SHOWS = [
  ['The Crown', 6, 10, 55, 'Saison'], ['Stranger Things', 4, 8, 52, 'Saison'], ['La casa de papel', 5, 8, 47, 'Partie'], ['Lupin', 3, 6, 45, 'Partie'], ['Dark', 3, 8, 53, 'Saison'], ['Black Mirror', 6, 5, 58, 'Saison'],
  ['The Office (U.S.)', 9, 22, 22, 'Saison'], ['Brooklyn Nine-Nine', 8, 18, 21, 'Saison'], ['Le Jeu de la dame', 1, 7, 56, 'Mini-série'], ['Unorthodox', 1, 4, 53, 'Mini-série'], ['Chef\'s Table', 6, 5, 50, 'Volume'],
  ['American Horror Story', 3, 10, 44, 'Murder House|Asylum|Coven'], ['Dix pour cent', 4, 6, 54, 'Saison'], ['The Witcher', 3, 8, 59, 'Saison'], ['Ozark', 4, 10, 60, 'Saison'], ['Mindhunter', 2, 9, 54, 'Saison'],
];
const KIDS = [['Avatar : le dernier maître de l\'air', 3, 20, 23, 'Livre'], ['Pokémon : Les voyages', 3, 16, 22, 'Saison'], ['Hilda', 2, 13, 24, 'Saison'], ['La Pat\' Patrouille', 5, 20, 23, 'Saison']];
const FILMS = [['Mission : Impossible', 110], ['Spider-Man : No Way Home', 148], ['Star Wars : Épisode IV : Un nouvel espoir', 121], ['Roma', 135], ['The Irishman', 209], ['Bird Box', 124], ['Le Roi', 140], ['Okja', 120], ['Kill Bill : Volume 1', 111], ['Kill Bill : Volume 2', 137],
  ['Marriage Story', 137], ['À couteaux tirés', 130], ['Glass Onion : Une histoire à couteaux tirés', 139], ['Don\'t Look Up : Déni cosmique', 138], ['La Haine', 98], ['Le Fabuleux Destin d\'Amélie Poulain', 122], ['Interstellar', 169], ['Rebel Moon : Partie 1 : Enfant du feu', 134],
  ['La Tresse', 120], ['Fear Street : Partie 1 : 1994', 107], ['Fear Street : Partie 2 : 1978', 110], ['Mission : Impossible : Fallout', 147], ['Mission : Impossible : Rogue Nation', 131], ['Mission : Impossible : Protocole fantôme', 133], ['Intouchables', 112], ['Le Dîner de cons', 80],
  ...('La Plateforme|Annihilation|Le Bon Dinosaure|Extraction|Extraction 2|Enola Holmes|Enola Holmes 2|I Care a Lot|El Camino : Un film Breaking Bad|Les Deux Papes|La Main de Dieu|The Power of the Dog|Mank|Tick, Tick… Boom!|L\'Affaire Collini|Balle perdue|Balle perdue 2|Banlieusards|Banlieusards 2|Le Chant du loup|Au revoir là-haut|OSS 117 : Le Caire, nid d\'espions|OSS 117 : Rio ne répond plus|' +
    'Le Prénom|Bac Nord|Athena|Le Cercle des poètes disparus|Forrest Gump|Inception|Shutter Island|Blade Runner 2049|Seul sur Mars|Premier Contact|Gravity|La La Land|Whiplash|Drive|Prisoners|Zodiac|Seven|Fight Club|Gone Girl|Le Parrain|Le Parrain : 2e partie|Les Affranchis|Casino|Heat|Collatéral|Jackie Brown|Pulp Fiction|Django Unchained|Les Huit Salopards|' +
    'Le Bon, la Brute et le Truand|Cube|Matrix|Matrix Reloaded|Matrix Revolutions|John Wick : Chapitre 2|John Wick : Chapitre 4|Alien : Covenant|Avatar : La Voie de l\'eau|Dune : Première partie|Dune : Deuxième partie|Ça : Chapitre 2|Ip Man 4 : Le Dernier Combat|1917|Dunkerque|Tenet|Le Prestige|Memento|Insomnia|Old Boy|Parasite|Snowpiercer : Le Transperceneige|The Host|' +
    'Le Dernier Samouraï|Troie|Gladiator|Kingdom of Heaven|Braveheart|Apocalypto|Mystic River|Gran Torino|Sully|Million Dollar Baby|Les Évadés|La Ligne verte|Arrête-moi si tu peux|Le Terminal|Minority Report|A.I. Intelligence artificielle').split('|').map((t, i) => [t, 88 + (i * 37) % 71])];
const KFILMS = [['Klaus', 96], ['Les Mitchell contre les machines', 114], ['Le Voyage de Chihiro', 125], ['Shrek', 90]];
const W1 = ['Le retour', 'La dette', 'Deuxième chance', 'Au pied du mur', 'Vieux amis, nouveaux ennemis', 'La maison vide', 'Rien ne va plus', 'Une nuit de trop', 'Le "plan B"', 'Avant l\'aube', 'Les absents', 'Faux départ', 'Terre promise', 'L\'invitation', 'Pris au piège', 'La chute', 'Tout commence', 'Trois jours', 'La lettre', 'Sous la glace'];
const W2 = ['The Return', 'The Debt', 'Second Chance', 'Up Against the Wall', 'Old Friends, New Enemies', 'The Empty House', 'All Bets Are Off', 'One Night Too Many', 'The "Plan B"', 'Before Dawn', 'The Missing', 'False Start', 'Promised Land', 'The Invitation', 'Trapped', 'The Fall', 'It Begins', 'Three Days', 'The Letter', 'Under the Ice'];
const EN = { Saison: 'Season', Partie: 'Part', Volume: 'Volume', Livre: 'Book', 'Mini-série': 'Limited Series' };
export function epTitle(sh, s, e, en) {
  const lab = sh[4].includes('|') ? sh[4].split('|')[s - 1] : sh[4] === 'Mini-série' ? (en ? EN[sh[4]] : sh[4]) : `${en ? EN[sh[4]] : sh[4]} ${s}`, w = (en ? W2 : W1)[(s * 7 + e * 3 + sh[0].length) % 20], c = en ? ': ' : ' : ';
  return `${sh[0]}${c}${lab}${c}${w} (${en ? 'Episode' : 'Épisode'} ${e})`;
}
const TV = ['Samsung 2016 Kant-SU UHD TV Smart TV', 'LG 2020 K7Lp UHD TV Smart TV', 'Chromecast Streaming Stick'], WEB = 'Chrome PC (Cadmium)', AND = 'Android DefaultWidevineL3Phone Android Phone', IPAD = 'Apple iPad Air 2 Wi-Fi iPad', PS = 'Sony PS4 Game Console';
export function household(o = {}) {
  const R = rng(o.seed || 7), from = o.from || U(2017, 1, 3), to = o.to || U(2026, 12, 19, 21), scale = o.scale || 1, DAY = 86400000, view = [], search = [], rate = [], list = [];
  const pick = L => L[Math.floor(R() * L.length)], between = (a, b) => a + R() * (b - a);
  const PROF = [{ p: 'Camille', shows: SHOWS, films: FILMS, rhythm: 0.5, h: [19, 22] }, { p: 'Sacha', shows: SHOWS.slice(4), films: FILMS.slice(5), rhythm: 0.28, h: [20, 23.5] }, { p: 'Les enfants', shows: KIDS, films: KFILMS, rhythm: 0.2, h: [7, 18] }];
  for (const P of PROF) {
    const at = P.shows.map(() => [1, 1]), fresh = P.films.slice();
    let cur = 0;
    for (let day = from; day < to; day += DAY) {
      const wd = new Date(day).getUTCDay(), y = new Date(day).getUTCFullYear(), trip = new Date(day).getUTCMonth() === 7 && P.p !== 'Les enfants' ? ['ES (Spain)', 'IT (Italy)', 'PT (Portugal)', 'BE (Belgium)'][y % 4] : '';
      if (R() > P.rhythm * scale * (wd === 0 || wd === 6 ? 1.35 : 0.9)) continue;
      const late = P.p === 'Sacha' && R() < 0.12, binge = R() < 0.035, dev = trip ? IPAD : P.p === 'Les enfants' ? pick([TV[1], IPAD]) : R() < 0.62 ? TV[Math.min(2, Math.floor((y - 2017) / 3))] : P.p === 'Sacha' ? pick([PS, WEB, AND]) : pick([WEB, IPAD, AND]);
      let t = day + between(late ? 22.5 : P.h[0], late ? 24.5 : P.h[1]) * 3600000;
      if (binge) t = day + 11 * 3600000;
      t = Math.floor(t / 1000) * 1000;
      const put = (title, s, b, x = {}) => { if (t + s * 1000 < to) view.push({ p: P.p, tm: t, s, b, t: title, d: dev, c: trip || undefined, ...x }); t += (s + Math.floor(between(4, 50))) * 1000; };
      // Aperçus qui se lancent tout seuls pendant qu'on choisit
      for (let i = Math.floor(R() * 4); i > 0; i--) put(R() < 0.3 ? `${pick(P.shows)[0]}_hook_primary_16x9` : `Bande-annonce : ${pick(P.films)[0]}`, Math.floor(between(3, 45)), 0, { k: R() < 0.3 ? '' : pick(['HOOK', 'TRAILER', 'TEASER_TRAILER', 'RECAP']), at: AUTO });
      if (R() < 0.16) { const f = pick(P.films); put(f[0], Math.floor(between(4, 58)), 30, { nl: 1 }); } // faux départ
      if (R() < 0.12) {
        const f = pick(P.films), sh = pick(P.shows), n = R() < 0.5 ? f[0] : sh[0], typed = n.replace(/[^\p{L}\p{N} ]/gu, '').toLowerCase().slice(0, 3 + Math.floor(R() * 9)).trim(), blank = R() < 0.12, done = R() < 0.42;
        const r = { p: P.p, q: blank ? '' : typed, d: n, tm: t - 90000, k: R() < 0.2 ? 'supplemental-play' : 'select' };
        search.push(r); if (R() < 0.3) search.push({ ...r });
        if (done) search.push({ ...r, tm: t - 60000, k: 'play' }); else if (R() < 0.2) search.push({ ...r, tm: t - 50000, k: 'add' });
      }
      if (!binge && R() < 0.12) {
        // Un film pas encore vu le plus souvent, un ancien de temps en temps
        const f = fresh.length && R() < 0.85 ? fresh.splice(Math.floor(R() * fresh.length), 1)[0] : pick(P.films), L = f[1] * 60, z = R();
        if (z < 0.12) put(f[0], Math.floor(between(120, 1100)), Math.floor(between(120, 1100)));
        else if (z < 0.3) { const half = Math.floor(L * between(0.3, 0.7)); put(f[0], half, half, { nl: 1 }); t += DAY; put(f[0], L - half, L); t -= DAY; } else put(f[0], L - Math.floor(between(0, 300)), L);
        continue;
      }
      const n = binge ? 4 + Math.floor(R() * 9) : 1 + Math.floor(R() * (P.p === 'Les enfants' ? 3 : 2.6));
      for (let i = 0; i < n; i++) {
        const sh = P.shows[cur], a = at[cur], L = Math.floor(sh[3] * 60 * between(0.93, 1.04)), en = y < 2020 ? R() < 0.35 : R() < 0.06;
        put(epTitle(sh, a[0], a[1], en), L, L, { ref: `${sh[0]}|${a[0]}|${a[1]}`, ...(i ? { at: AUTO } : {}) }); // ref : l'épisode, quelle que soit la langue du titre
        if (++a[1] > sh[2]) { a[1] = 1; if (++a[0] > sh[1]) { a[0] = 1; cur = (cur + 1) % P.shows.length; break; } }
      }
      if (R() < 0.05) cur = Math.floor(R() * P.shows.length);
    }
    // Notes : des étoiles jusqu'au printemps 2017, puis des pouces ; quelques-unes changées ou retirées
    P.films.concat(P.shows).forEach((x, i) => {
      if (P.p === 'Les enfants') return;
      if (i % 3 === 0) rate.push({ p: P.p, t: x[0], k: 'star', v: 1 + ((i * 7) % 5), tm: U(2017, 1 + (i % 3), 4 + (i % 20), 20, i % 60) });
      if (i % 2 === 0) { const v = [2, 2, 3, 1, 2][i % 5]; rate.push({ p: P.p, t: x[0], k: 'thumb', v, tm: U(2018 + (i % 8), 1 + (i % 12), 2 + (i % 25), 21, i % 60) }); if (i % 10 === 0) rate.push({ p: P.p, t: x[0], k: 'thumb', v: i % 20 ? 3 : 0, tm: U(2026, 2 + (i % 5), 3 + (i % 20), 21, 5) }); }
    });
    // Ma liste : des titres regardés, et d'autres jamais lancés
    const never = P.p === 'Les enfants' ? ['Kiki la petite sorcière', 'Ponyo sur la falaise'] : ['Roma', 'Sinister', 'Le Sel de la Terre', 'My Octopus Teacher', 'Cobra Kai', 'Peaky Blinders', 'Downton Abbey', 'The Queen\'s Gambit : le jeu', 'Better Call Saul', 'Narcos', 'Sex Education', 'Élite', 'Le Monde de demain', 'Squid Game', 'Shtisel', 'Midnight Mass', 'BoJack Horseman', 'Seinfeld', 'Friends', 'Gilmore Girls', 'Vikings', 'Il était une fois dans l\'Ouest'].map(t => (P.p === 'Sacha' ? t + ' : bis' : t));
    [...P.shows.slice(0, 6), ...P.films.slice(0, 5)].map(x => x[0]).concat(never).forEach((t, i) => list.push({ p: P.p, t, at: new Date(U(2018 + (i % 8), 1 + ((i * 5) % 12), 1 + ((i * 7) % 27))).toISOString().slice(0, 10) }));
  }
  // Un épisode interactif, et une histoire à choix reprise plusieurs fois
  for (const [d, p] of [[U(2019, 1, 12, 20, 5), 'Camille'], [U(2019, 1, 19, 21), 'Camille'], [U(2019, 2, 2, 22, 40), 'Sacha']]) view.push({ p, tm: d, s: 5400, b: 5400, t: 'Black Mirror : Bandersnatch', at: INTER, d: WEB });
  view.sort((x, y) => (x.p < y.p ? -1 : x.p > y.p ? 1 : 0) || y.tm - x.tm);
  const seen = new Set();
  for (const r of view) { const k = r.p + '|' + r.t; if (seen.has(k)) r.nl = 1; seen.add(k); }
  search.sort((x, y) => y.tm - x.tm); rate.sort((x, y) => y.tm - x.tm);
  return { view, search, rate, list };
}
// Dix ans d'un compte partagé à quatre, au volume d'une vraie archive : exactement n lignes de visionnage, les plus récentes
export function massive(n = 40000) {
  const A = household({ from: U(2016, 12, 20), scale: 5 }), B = household({ from: U(2018, 3, 1), scale: 1.2, seed: 21 }), papi = Object.fromEntries(Object.entries(B).map(([k, L]) => [k, L.filter(r => r.p === 'Sacha').map(r => ({ ...r, p: 'Papi' }))]));
  const keep = new Set(A.view.concat(papi.view).sort((x, y) => y.tm - x.tm).slice(0, n)), all = k => A[k].concat(papi[k]);
  if (keep.size !== n) throw new Error(`${keep.size} lignes au lieu de ${n}`);
  return { view: all('view').filter(r => keep.has(r)), search: all('search'), rate: all('rate'), list: all('list') };
}
// Le même foyer, vu à une date donnée : de quoi fabriquer une archive plus ancienne et une plus récente
export const until = (W, t) => ({ view: W.view.filter(r => r.tm + r.s * 1000 <= t), search: W.search.filter(r => r.tm <= t), rate: W.rate.filter(r => r.tm <= t), list: W.list.filter(r => Date.parse(r.at) <= t) });
export const onlyProfile = (W, p) => Object.fromEntries(Object.entries(W).map(([k, L]) => [k, L.filter(r => r.p === p)]));
// Liste rapide d'un profil : un titre et un jour (à l'heure de Paris, comme la page de Netflix), sans les aperçus ni les faux départs
export const quickOf = (W, p, fmt, name) => { const day = tm => Date.parse(new Date(tm).toLocaleDateString('en-CA', { timeZone: 'Europe/Paris' }) + 'T12:00:00Z'); return quick(W.view.filter(r => r.p === p && !r.k && !/_hook_/.test(r.t) && r.s >= 60).map(r => [r.t.replace(/ \([ÉE]pisode \d+\)$/, ''), day(r.tm)]).sort((x, y) => y[1] - x[1]), fmt, name); };
// Archive piégée : du HTML et des noms d'objets partout où Netflix écrit du texte (profils, titres, appareils, pays, recherches, notes, Ma liste)
export function nfXss(X) {
  const A = X + 'Camille', B = '__proto__', view = [], ep = (s, i, t) => `${s} : Saison 1 : ${t} (Épisode ${i})`;
  [X + 'Série', 'constructor', '__proto__'].forEach((s, k) => { for (let i = 1; i < 6; i++) for (const p of [A, B]) view.push({ p, tm: U(2025, 3 + k, 7, 19) + i * 3000e3, s: 2900, t: ep(s, i, i % 2 ? X : 'toString'), d: X + ' TV', c: X, at: AUTO }); });
  for (const [i, t] of [X + 'Film', 'toString', '__proto__', 'hasOwnProperty : ' + X].entries()) for (const y of [2024, 2025, 2026]) view.push({ p: i % 2 ? A : B, tm: U(y, 5, 10 + i, 20), s: 5400, b: 5400, t, d: 'constructor', c: '__proto__ (' + X + ')', at: INTER }, { p: A, tm: U(y, 6, 10 + i, 20), s: 20, t: X, k: ['HOOK', X, '__proto__', 'constructor'][i] });
  return archive({ view, search: [X, '__proto__', 'constructor', X + ' 2'].flatMap((q, i) => [A, B].flatMap(p => [2, 30].map(d => ({ p, q, d: X + 'Affiché', k: i % 2 ? 'play' : X, tm: U(2025, 7, d, 20, i) })))),
    rate: [X, '__proto__', 'constructor', X + 'Film'].flatMap((t, i) => [{ p: A, t, k: 'thumb', v: 1 + (i % 3), tm: U(2025, 8, 1 + i) }, { p: B, t, k: 'star', v: 1 + i, tm: U(2016, 8, 1 + i) }]), list: [X, '__proto__', 'constructor', X + 'Série'].map((t, i) => ({ p: i % 2 ? A : B, t, at: '2025-01-0' + (i + 1) })) }, { name: 'piege-netflix.zip' });
}
