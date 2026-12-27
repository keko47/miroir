/* Démo de Miroir — les écrans de l'appli 5.8.0, remplis avec un profil entièrement inventé, en français ou en anglais.
 * Cartes, tuiles, barres et horloge viennent de kit.js, le geste du sélecteur de geste.js, les langues de i18n.js : les mêmes fichiers que
 * l'appli (maj-demo.mjs). Les textes anglais sont dans en.js ; ceux du profil inventé aussi, pour qu'une visite en anglais montre une personne
 * qui écrit, regarde et cherche en anglais. Les nombres sont les mêmes dans les deux langues.
 * Ce fichier n'ouvre aucune base et ne lit rien de l'appli : le site et Miroir partagent la même adresse (donc le même
 * stockage), et la démo ne doit jamais pouvoir toucher aux vraies données de quelqu'un.
 * Personnes, comptes, chaînes, artistes, séries, films et marques : tous fictifs. */
// Une démo complète dans la langue de LG. Le site en refait une quand on change de langue
window.miroirDemo = LG => {
  'use strict';
  const { $t } = LG;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const n = LG.n, pl = (k, one, many) => `${n(k)} ${LG.word(k, one, many)}`;
  const sum = a => a.reduce((x, y) => x + y, 0);
  const norm = s => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/œ/g, 'oe');
  const P = s => `<span class="pii">${esc(s)}</span>`;

  /* ---------- Chiffres inventés, toujours les mêmes d'une visite à l'autre ---------- */
  function rng(a) { return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  // Répartit un total selon des poids : la somme des cases redonne toujours exactement le total affiché
  function spread(total, w) {
    const s = sum(w), raw = w.map(x => (total * x) / s), out = raw.map(Math.floor);
    let left = total - sum(out);
    raw.map((x, i) => [x - out[i], i]).sort((a, b) => b[0] - a[0]).slice(0, left).forEach(([, i]) => { out[i]++; });
    return out;
  }
  const H_JOUR = [6, 3, 1.5, .6, .4, .6, 2, 8, 9, 6, 6, 8, 15, 12, 7, 7, 9, 14, 19, 19, 21, 26, 28, 17];
  const H_NUIT = [22, 15, 8, 3, 1, .6, 1.5, 6, 7, 5, 5, 6, 12, 10, 6, 6, 8, 12, 15, 17, 21, 28, 33, 30];
  const W_JOURS = [1, .95, 1.05, 1.1, 1.3, 1.55, 1.45];
  function heat(total, hours, seed) { const r = rng(seed), w = []; for (const d of W_JOURS) for (const h of hours) w.push(d * h * (.65 + .7 * r())); return spread(total, w); }
  function hoursOf(H) { return Array.from({ length: 24 }, (_, h) => sum(W_JOURS.map((_, d) => H[d * 24 + h]))); }
  function months(total, count, seed) {
    const r = rng(seed), keys = [];
    for (let k = count - 1, y = 2026, m = 12; k >= 0; k--) { keys.unshift(`${y}-${String(m).padStart(2, '0')}`); if (--m === 0) { m = 12; y--; } }
    const v = spread(total, keys.map((_, i) => (.55 + .9 * r()) * (1 + (.8 * i) / count)));
    return keys.map((k, i) => [k, v[i]]);
  }
  const MOIS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
  const DAYS = [$t('Lundi'), $t('Mardi'), $t('Mercredi'), $t('Jeudi'), $t('Vendredi'), $t('Samedi'), $t('Dimanche')];
  const MF = LG.date({ month: 'short', year: 'numeric' }), mLabel = k => { const [y, m] = k.split('-'); return MF.format(new Date(y, m - 1, 15)); };
  /* Le profil inventé est écrit en français. En anglais, tr le relit de bout en bout : textes connus de en.js, dates (« 14 mai 2019 »), heures
   * (« 23 h 08 », « 18:42 »). Un nom qui n'a pas de traduction reste tel quel. Ces textes sont dans la rubrique « profil » de en.js */
  const DM = LG.date({ day: 'numeric', month: 'short', year: 'numeric' }), DL = LG.date({ weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }), HF = LG.date({ hour: '2-digit', minute: '2-digit' });
  const LONGS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
  const clock = (h, m) => HF.format(new Date(2026, 0, 1, +h, +m));
  function say(s) {
    let m = s.match(/^(\d{1,2}) (\S+) (\d{4})(?:, (\d\d):(\d\d))?$/);
    if (m && MOIS.includes(m[2])) return DM.format(new Date(+m[3], MOIS.indexOf(m[2]), +m[1])) + (m[4] ? ', ' + clock(m[4], m[5]) : '');
    if ((m = s.match(/^(?:Le )?(?:[a-z]+di|dimanche) (\d{1,2}) (\S+) (\d{4})$/i))) return DL.format(new Date(+m[3], LONGS.indexOf(m[2]), +m[1]));
    if (/\.demo$/.test(s)) return say(s.slice(0, -5)) + '.demo'; // pseudos
    return LG.known(s) ? $t(s) : (m = s.match(/^(\d{1,2})(?: h |:)(\d\d)$/)) ? clock(m[1], m[2]) : s;
  }
  const tr = LG.fr() ? x => x : x => (typeof x === 'string' ? say(x) : Array.isArray(x) ? x.map(tr) : x && typeof x === 'object' ? Object.fromEntries(Object.entries(x).map(([k, v]) => [/^[A-ZÀ-Ý]./.test(k) ? say(k) : k, tr(v)])) : x);

  const ME = 'Camille';
  const NAMES = tr({ nora: 'Nora', theo: 'Théo', jade: 'Jade', sacha: 'Sacha', ines: 'Inès', malo: 'Malo', clara: 'Clara', hugo: 'Hugo', zoe: 'Zoé', karim: 'Karim' });
  const at = id => id + '.demo';

  /* Instagram */
  const IG = tr((() => {
    // messages de toi, messages reçus, likes, commentaires, réactions aux stories, « se suivent depuis »
    const p = { nora: [1840, 2012, 214, 61, 48, '14 mai 2019'], theo: [1126, 980, 97, 22, 31, '2 sept. 2020'], jade: [702, 815, 188, 40, 57, '19 juil. 2021'], sacha: [468, 402, 35, 9, 12, '7 févr. 2022'],
      ines: [301, 388, 122, 27, 19, '23 oct. 2019'], malo: [144, 201, 64, 11, 8, '5 avr. 2023'], clara: [96, 84, 143, 31, 22, '30 août 2020'], hugo: [61, 70, 28, 4, 3, '11 janv. 2024'], zoe: [22, 31, 41, 6, 5, '16 mars 2024'], karim: [18, 9, 12, 2, 1, '8 nov. 2025'] };
    const lg = x => Math.log2(1 + x), raw = {};
    for (const k in p) { const [a, b, l, c, s] = p[k]; raw[k] = 18 * lg(a + b) + 16 * lg(c) + 12 * lg(s) + 10 * lg(l) + 4; }
    const top = Math.max(...Object.values(raw)), score = {};
    for (const k in raw) score[k] = Math.round((100 * raw[k]) / top);
    const mine = sum(Object.values(p).map(x => x[0])) + 1912, recv = sum(Object.values(p).map(x => x[1])) + 3480;
    const F = 487, G = 612, mutual = 341;
    const ext = L => L.map(([u, d]) => [at(u), d]);
    return { p, score, mine, recv, F, G, mutual, req: 14, plus: 23, minus: 9, likes: 4386, comments: 512, stories: 437, saved: 268, convs: 64,
      heat: heat(mine, H_JOUR, 11), months: months(mine + recv, 36, 12),
      inter: heat(4386 + 512 + 437 + 268, H_JOUR, 13), interM: months(4386 + 512 + 437 + 268, 36, 14),
      curve: [['2019-03', 12], ['2020-01', 61], ['2021-01', 148], ['2022-01', 229], ['2023-01', 304], ['2024-01', 371], ['2025-01', 426], ['2026-01', 459], ['2026-06', 473], ['2026-12', 487]],
      lists: {
        notBack: ['Pas en retour', G - mutual, 'Tu le suis depuis le', ext([['rando_brumes', '28 nov. 2026'], ['studio_papier', '9 oct. 2026'], ['le_potager_bleu', '17 août 2026'], ['photo_argentique', '2 mai 2026'], ['cine_du_coin', '21 févr. 2026'], ['atelier_nuage', '13 déc. 2025'], ['velo_du_nord', '6 sept. 2025'], ['jeux_en_boite', '30 mars 2025'], ['cuisine_du_soir', '12 janv. 2025'], ['plantes_et_cie', '4 juil. 2024']])],
        fans: ['Tu ne les suis pas', F - mutual, 'Te suit depuis le', ext([['promo_mystere', '3 déc. 2026'], ['axel_photo', '19 nov. 2026'], ['club_photo_sud', '27 sept. 2026'], ['mina_dessine', '8 juin 2026'], ['oscar_en_roue', '15 avr. 2026'], ['le_cafe_vert', '1 mars 2026'], ['rose_et_noir', '24 oct. 2025'], ['yuna_voyage', '11 mai 2025']])],
        mutual: ['Mutuels', mutual, 'Mutuel, te suit depuis le', Object.keys(p).map(k => [at(k), p[k][5], k])],
        nouveaux: ['Nouveaux', 23, 'Abonné depuis le', ext([['promo_mystere', '3 déc. 2026'], ['axel_photo', '19 nov. 2026'], ['nils_grimpe', '2 nov. 2026'], ['club_photo_sud', '27 sept. 2026'], ['ada_tricote', '14 août 2026'], ['simon_cuisine', '6 juil. 2026']])],
        partis: ['Partis', 9, 'Parti entre le 3 juin 2026 et le 12 déc. 2026', ext(['eliott_surf', 'maya_lit', 'bar_du_port', 'gabin_foot', 'le_petit_label', 'lola_danse', 'noe_bricole', 'cine_plein_air'].map(u => [norm(u), '']).concat([['victor_en_van', '']]))],
      },
      words: [['demain', 312], ['trop', 287], ['ouais', 254], ['week-end', 163], ['photo', 141], ['resto', 118], ['train', 96], ['bisous', 91], ['anniversaire', 58], ['vacances', 54], ['concert', 47], ['randonnée', 39]],
      topics: ['Randonnée', 'Cuisine maison', 'Photographie', 'Jeux de société', 'Concerts', 'Voyages en train', "Plantes d'intérieur", 'Course à pied', 'Cinéma', 'Décoration', 'Animaux de compagnie', 'Bricolage'],
      adv: [['Une enseigne de sport', 1, 1], ['Une appli de livraison', 1, 0], ['Une banque en ligne', 1, 0], ['Un site de voyages', 0, 1], ['Une marque de cosmétiques', 1, 0], ['Un vendeur de meubles', 0, 1]], nAdv: 138, contacts: 214 };
  })());

  /* YouTube et YouTube Music */
  const YT = tr((() => {
    const Y = [2019, 2020, 2021, 2022, 2023, 2024, 2025, 2026], V = [412, 1630, 1874, 1541, 1722, 1960, 2204, 2318], M = [88, 640, 1212, 1890, 2406, 2733, 3150, 2987];
    const nV = sum(V), nM = sum(M);
    return { Y, V, M, nV, nM,
      artists: [['Velours Nord', 1204, '6 mars 2020'], ['Ondine et Cie', 918, '22 janv. 2021'], ['Minuit Sud', 742, '18 juin 2021'], ['Paul Orage', 566, '3 oct. 2019'], ['Les Marées Hautes', 431, '9 mai 2022'], ['Tilleul', 318, '27 févr. 2023'], ['Station Mercure', 246, '14 nov. 2023'], ['Bleu Pétrole Trio', 171, '1 avr. 2024']],
      tracks: [['Dernier métro', 'Velours Nord', 187, '6 mars 2020'], ['Le phare', 'Ondine et Cie', 164, '22 janv. 2021'], ['Pluie de juin', 'Minuit Sud', 139, '18 juin 2021'], ['Kilomètre zéro', 'Paul Orage', 121, '3 oct. 2019'], ['Sous la dune', 'Les Marées Hautes', 98, '9 mai 2022'], ['Tisane', 'Tilleul', 77, '27 févr. 2023']],
      chans: [['Le Labo du dimanche', 684, '11 avr. 2019'], ['Cuisine de poche', 512, '2 mai 2020'], ['Planète Rando', 437, '19 août 2020'], ['Histoires de rails', 355, '7 janv. 2022'], ['Réparer sans jeter', 298, '30 sept. 2021'], ['Une heure, une partie', 214, '12 mars 2023'], ['Ciels du soir', 163, '5 juil. 2024']],
      tops: { all: ['Paul Orage', 'Velours Nord', 'Velours Nord', 'Ondine et Cie', 'Velours Nord', 'Minuit Sud', 'Velours Nord', 'Les Marées Hautes'], video: ['Le Labo du dimanche', 'Cuisine de poche', 'Cuisine de poche', 'Histoires de rails', 'Le Labo du dimanche', 'Planète Rando', 'Réparer sans jeter', 'Le Labo du dimanche'] },
      hV: hoursOf(heat(nV, H_JOUR, 21)), hM: hoursOf(heat(nM, H_NUIT, 22)),
      obs: [['Dernier métro', 'Velours Nord', '9 mars 2020', '15 mars 2020', 41, 38], ['Pluie de juin', 'Minuit Sud', '19 juin 2021', '25 juin 2021', 33, 44], ['Tisane', 'Tilleul', '2 févr. 2024', '8 févr. 2024', 27, 29]],
      subs: 142, never: 37, old: 41, ghosts: [['Méditation express', 'jamais regardée'], ['Trading facile', 'jamais regardée'], ['Yoga du matin', 'dernière vidéo le 14 janv. 2021'], ['Apprendre le banjo', 'dernière vidéo le 3 avr. 2020']],
      search: [['recette pâte à crêpes', 23], ['réparer chaîne vélo', 14], ['velours nord concert', 11], ['bruit de pluie', 9], ['nœud de cravate', 7]], nSearch: 1846, nDist: 1312 };
  })());

  /* Snapchat : snaps de toi (presque jamais exportés), snaps reçus, messages de toi, messages reçus, façon de s'ajouter, date */
  const SC = tr((() => {
    const p = { jade: [31, 1422, 806, 874, 'ajouté par pseudo', '4 sept. 2018', 211, 211, '16 mai 2026'], nora: [44, 1187, 640, 702, 'ajoutée en retour', '12 juin 2017', 148, 0, '3 janv. 2025', '30 mai 2025'], sacha: [18, 733, 388, 351, 'Snapcode', '27 déc. 2019', 62, 34, '9 nov. 2026'],
      theo: [9, 412, 296, 240, 'ajouté en retour', '1 mars 2018', 41, 0, '2 févr. 2024', '13 mars 2024'], ines: [12, 368, 104, 131, 'discussion de groupe', '18 oct. 2020', 19, 0, '6 août 2025', '24 août 2025'], hugo: [3, 219, 71, 66, 'ajout rapide', '22 avr. 2021', 0, 0], zoe: [2, 104, 23, 40, 'ajout rapide', '9 juil. 2023', 0, 0], karim: [0, 58, 0, 6, 'ajout rapide', '15 mai 2024', 0, 0] };
    const c = i => sum(Object.values(p).map(x => x[i]));
    const sS = c(0) + 26, sR = c(1) + 1904, mS = c(2) + 1377, mR = c(3) + 2461;
    return { p, sS, sR, mS, mR, friends: 96, plus: 5, minus: 2, mem: 1214, score: 84310, hours: { snaps: hoursOf(heat(sS + sR, H_JOUR, 31)), msgs: hoursOf(heat(mS + mR, H_NUIT, 32)) },
      months: { snaps: months(sS + sR, 24, 33), msgs: months(mS + mR, 24, 34) }, interests: ['Musique', 'Mode', 'Cinéma', 'Cuisine', 'Photographie', 'Voyages', 'Jeux vidéo', 'Sport'] };
  })());

  /* TikTok */
  const TT = tr((() => {
    // écrits de toi / reçus, vidéos envoyées / reçues, vidéos reçues finies dans tes j'aime ou favoris, dont après réception
    const p = { jade: [412, 388, 214, 306, 97, 71], theo: [188, 203, 91, 148, 38, 29], nora: [156, 140, 77, 122, 41, 33], malo: [44, 61, 12, 88, 17, 12], zoe: [21, 18, 30, 25, 6, 5], hugo: [9, 14, 3, 19, 2, 2] };
    const c = i => sum(Object.values(p).map(x => x[i]));
    const off = [['Boutique de baskets', { 'Vue de produit': 288, 'Ajout au panier': 124 }], ['Appli de livraison', { "Ouverture de l'appli": 301, Achat: 46 }], ['Jeu de cartes mobile', { "Ouverture de l'appli": 262 }], ['Site de voyages', { 'Vue de produit': 141, Recherche: 58 }], ['Magasin de meubles', { 'Vue de produit': 73, Inscription: 1 }], ['Appli de rencontres', { Inscription: 1, "Ouverture de l'appli": 39 }]];
    const types = {};
    for (const [, e] of off) for (const k in e) types[k] = (types[k] || 0) + e[k];
    const nW = 21480, H = heat(nW, H_NUIT, 41);
    return { p, T: [c(0), c(1)], V: [c(2), c(3)], back: c(4), after: c(5), nW, sessions: 342, per: 41, distinct: 20912, days: 79, sizes: [['1 à 5 vidéos', 58], ['6 à 20', 76], ['21 à 50', 92], ['51 à 100', 71], ['Plus de 100', 45]],
      top: [['Samedi 14 novembre 2026', '23 h 08', '2 h 41', 412], ['Dimanche 4 octobre 2026', '14 h 22', '17 h 03', 368], ['Vendredi 11 décembre 2026', '21 h 47', '0 h 32', 291]],
      hours: hoursOf(H), heat: H, F: 212, G: 389, mutual: 148, likesIn: 1902, likes: 6210, favs: 318, comments: 243, searches: 507, ended: 48730, likesM: months(6210, 36, 42),
      off: off.map(([s, e]) => [s, sum(Object.values(e)), e]).sort((a, b) => b[1] - a[1]), types: Object.entries(types).sort((a, b) => b[1] - a[1]) };
  })());
  const nOff = sum(TT.off.map(o => o[1]));

  /* Facebook : réactions et commentaires chez chaque personne, date de l'amitié */
  const FB = tr((() => {
    const p = { nora: [412, 61, '9 oct. 2016'], ines: [305, 72, '14 févr. 2017'], theo: [268, 38, '3 mai 2018'], clara: [241, 29, '21 sept. 2017'], sacha: [133, 18, '6 janv. 2020'], jade: [96, 11, '19 juil. 2021'], malo: [58, 7, '5 avr. 2023'], karim: [21, 2, '30 nov. 2025'] };
    const c = i => sum(Object.values(p).map(x => x[i])), react = c(0) + 1862, comments = c(1) + 594;
    const off = [['Boutique de baskets', { 'Page vue': 214, 'Ajout au panier': 63, Achat: 4 }], ['Site de recettes', { 'Page vue': 187 }], ['Appli de météo', { 'Appli ouverte': 152 }], ['Magasin de bricolage', { 'Contenu consulté': 71, Achat: 9 }], ['Billetterie de concerts', { Recherche: 38, Achat: 6 }]], types = {};
    for (const [, e] of off) for (const k in e) types[k] = (types[k] || 0) + e[k];
    const codes = ["👍 J'aime", "❤️ J'adore", '😆 Haha', '😮 Waouh', '🥰 Solidaire', '😢 Triste'], w = spread(react, [61, 17, 14, 4, 3, 1]);
    return { p, react, comments, posts: 187, searches: 942, dist: 611, codes: codes.map((k, i) => [k, w[i]]), months: months(react, 36, 51), hours: hoursOf(heat(react + comments, H_JOUR, 52)), friends: 268, silent: 143, plus: 4, minus: 3, nAdv: 412,
      market: [['Vélo pliant', '12 oct. 2026', 'annonce'], ['Table basse en chêne', '3 oct. 2026', 'consulté'], ["Lot de jeux de société", '18 sept. 2026', 'enregistré']], topics: ['Randonnée', 'Trains', 'Jeux de société', 'Cuisine', 'Vélo', 'Concerts'],
      adv: [['Une enseigne de sport', 'liste de clients'], ['Une banque en ligne', 'liste de clients'], ['Un site de voyages', 'site ou appli'], ['Un vendeur de meubles', 'site ou appli']],
      off: off.map(([s, e]) => [s, sum(Object.values(e)), e]).sort((a, b) => b[1] - a[1]), types: Object.entries(types).sort((a, b) => b[1] - a[1]) };
  })());
  const fbOff = sum(FB.off.map(o => o[1]));

  /* Messenger : messages de toi / reçus, appels, minutes, délais (toi / l'autre), plus long silence, dernier message */
  const MS = tr((() => {
    const p = { ines: [2210, 2486, 64, 1312, '4 min', '6 min', '41 jours', '16 déc. 2026'], theo: [1744, 1502, 22, 208, '9 min', '12 min', '3 mois', '14 déc. 2026'], clara: [986, 1120, 41, 1604, '18 min', '7 min', '2 mois', '17 déc. 2026'], nora: [603, 711, 5, 38, '3 min', '3 min', '5 mois', '2 nov. 2026'],
      hugo: [388, 402, 1, 6, '1 h 10', '2 h 05', '2,4 ans', '9 mai 2025'], sacha: [214, 176, 0, 0, '35 min', '50 min', '11 mois', '30 août 2026'], malo: [92, 131, 2, 14, '22 min', '41 min', '7 mois', '4 déc. 2026'] };
    const c = i => sum(Object.values(p).map(x => x[i])), g = [['Les vacances de juillet', 6, 3120, 604, 'Inès'], ['Famille', 9, 2874, 412, 'Clara'], ['Covoit du lundi', 4, 655, 201, 'Théo']], gN = sum(g.map(x => x[2])), gMe = sum(g.map(x => x[3]));
    const me = c(0) + gMe, th = c(1) + gN - gMe, H = heat(me, H_JOUR, 61);
    return { p, g, gN, gMe, me, th, n: me + th, calls: c(2), min: c(3), missed: 31, given: 846, got: 912, months: months(me + th, 48, 62), H, hours: hoursOf(H), best: ['Le mardi 14 juillet 2026', 411], quiet: ['hugo'],
      emo: [['❤️', 402], ['😆', 231], ['👍', 148], ['😮', 65]], formats: spread(me + th, [812, 61, 14, 33, 41, 22, 17]).map((v, i) => [['Écrits', 'Photos', 'Vidéos', 'Vocaux', 'Liens', 'GIF', 'Autocollants'][i], v]) };
  })());

  /* WhatsApp : deux groupes, deux discussions privées, et « Toutes » qui les additionne. Par personne : [messages, mots écrits, délai médian en
   * minutes, relances après huit heures]. med : photos, vidéos, vocaux, autocollants, documents, omis ; size : leur poids en Mo, dans le même ordre */
  const WA = tr((() => {
    const C = {
      raclette: { t: 'Raclette annuelle', g: 1, from: '4 janv. 2021', to: '18 déc. 2026', mo: 72, who: { nora: [2204, 9257, 2, 88], malo: [1630, 5053, 4, 47], me: [1412, 7201, 6, 61], theo: [1105, 7293, 11, 39], jade: [948, 3697, 3, 22], sacha: [391, 2307, 38, 9] }, med: [612, 96, 203, 341, 18, 0], size: [1204, 3120, 88, 31, 12, 0], ret: [14, 52], ed: [61, 118], missed: 0, best: ['Le samedi 17 janvier 2026', 286], streak: [74, '2 nov. 2025'], hush: ['19 jours', '3 août 2023'], seed: 81 },
      famille: { t: 'Famille (version officielle)', g: 1, from: '9 mars 2022', to: '17 déc. 2026', mo: 58, who: { clara: [1866, 13995, 9, 94], ines: [1240, 5952, 7, 52], me: [702, 3089, 14, 21], hugo: [118, 295, 64, 3] }, med: [0, 0, 0, 0, 0, 588], size: null, ret: [3, 21], ed: [12, 44], missed: 4, best: ['Le mercredi 24 décembre 2025', 173], streak: [31, '9 déc. 2025'], hush: ['8 jours', '14 mai 2024'], seed: 82 },
      nora: { t: 'Nora', g: 0, from: '2 sept. 2023', to: '18 déc. 2026', mo: 40, who: { nora: [2093, 9000, 3, 141], me: [1884, 11304, 5, 118] }, med: [288, 41, 167, 402, 3, 0], size: [402, 988, 71, 34, 1, 0], ret: [22, 31], ed: [88, 64], missed: 6, best: ['Le dimanche 8 février 2026', 204], streak: [112, '30 août 2025'], hush: ['6 jours', '21 juil. 2024'], seed: 83 },
      karim: { t: 'Karim', g: 0, from: '11 juin 2025', to: '12 déc. 2026', mo: 19, who: { me: [302, 1933, 12, 14], karim: [268, 2117, 45, 9] }, med: [0, 0, 0, 0, 0, 37], size: null, ret: [2, 1], ed: [9, 4], missed: 1, best: ['Le lundi 14 septembre 2026', 61], streak: [6, '9 sept. 2026'], hush: ['2 mois', '5 mars 2026'], seed: 84 },
    }, zip = (a, b) => a.map((x, i) => x + (b ? b[i] : 0)), ids = Object.keys(C);
    for (const c of Object.values(C)) {
      const W = Object.values(c.who); c.n = sum(W.map(x => x[0])); c.me = c.who.me[0]; c.H = heat(c.n, H_JOUR, c.seed); c.hours = hoursOf(c.H); c.months = months(c.n, c.mo, c.seed + 10); c.init = [c.who.me[3], sum(W.map(x => x[3])) - c.who.me[3]];
      c.words = [c.who.me[1], sum(W.map(x => x[1])) - c.who.me[1]];
    }
    const L = Object.values(C).sort((a, b) => b.n - a.n), all = { t: '', n: sum(L.map(c => c.n)), me: sum(L.map(c => c.me)), from: '4 janv. 2021', to: '18 déc. 2026', best: C.raclette.best, streak: C.nora.streak, missed: sum(L.map(c => c.missed)) };
    for (const k of ['H', 'hours', 'med', 'ret', 'ed', 'init', 'words']) all[k] = L.map(c => c[k]).reduce(zip);
    all.size = zip(C.raclette.size, C.nora.size); all.months = C.raclette.months.map(([k, v]) => [k, v + sum(ids.slice(1).map(i => (C[i].months.find(m => m[0] === k) || [0, 0])[1]))]);
    const P = {}; for (const [i, c] of Object.entries(C)) for (const [k, x] of Object.entries(c.who)) if (k !== 'me') { const o = P[k] || (P[k] = { n: 0, w: 0, in: [] }); o.n += x[0]; o.w += x[1]; o.in.push([i, x[0]]); }
    return { C, all, P, priv: [5, 8], KIND: ['Photos', 'Vidéos', 'Vocaux', 'Autocollants', 'Documents', 'Omis'] };
  })());

  /* Discord : tes messages seulement. Salons : [genre, nom, serveur, messages, mots, premier jour, dernier jour, mois] ; serveurs dont cinq silencieux.
   * tel : télémétrie des douze derniers mois, évènements uniques et lignes par dossier (le même évènement y est recopié) */
  const DC = tr((() => {
    const G = ['Les Naufragés du jeudi', 'Atelier et chats', 'Potager partagé'], C = {
      gen: ['srv', '#général', 0, 2140, 8874, '3 avr. 2019', '18 déc. 2026', 93], theo: ['dm', 'Théo', null, 1412, 7201, '11 mai 2018', '17 déc. 2026', 104], strat: ['srv', '#stratégie', 0, 987, 6614, '3 avr. 2019', '11 déc. 2026', 93], chats: ['srv', '#photos-de-chats', 1, 744, 1190, '20 janv. 2021', '18 déc. 2026', 72],
      nora: ['dm', 'Nora', null, 611, 3482, '6 sept. 2020', '14 déc. 2026', 76], jeudi: ['grp', 'Soirée du jeudi', null, 583, 2391, '12 nov. 2020', '17 déc. 2026', 74], atel: ['srv', '#établi', 1, 402, 3377, '20 janv. 2021', '29 nov. 2026', 71], malo: ['dm', 'Malo', null, 288, 1066, '2 févr. 2022', '3 déc. 2026', 59], semis: ['srv', '#semis', 2, 164, 1410, '1 mars 2024', '22 sept. 2026', 31], cadeau: ['grp', 'Cadeau de Jade', null, 71, 402, '4 juil. 2026', '18 juil. 2026', 1] },
      n0 = sum(Object.values(C).map(c => c[3])), H = heat(n0, H_NUIT, 91), by = { analytics: 214380, reporting: 187214, tns: 96616 }, M = months(n0, 104, 92), days = spread(M[M.length - 1][1], [3, 0, 5, 9, 14, 11, 2, 1, 0, 6, 8, 17, 12, 4, 3, 7, 10, 13]);
    return { G, C, n: n0, w: sum(Object.values(C).map(c => c[4])), H, hours: hoursOf(H), months: M, mute: ['Promo 2019', 'Annonces officielles', 'Voisins du 3e', 'Club de lecture', 'Serveur de test'], friends: 37, since: '9 févr. 2018', streak: [41, '2 mars 2025'], days, from: '11 mai 2018', to: '18 déc. 2026',
      pk: [['Émojis de serveur', 1094], ['Images', 611], ['Mentions', 402], ['Liens', 340], ['Sans rien dedans', 287], ['GIF', 233], ['Vidéos', 52], ['Audios', 18]],
      tel: { n: by.analytics, by, raw: sum(Object.values(by)), size: 412, msgs: sum(M.filter(([k]) => k.startsWith('2026')).map(x => x[1])), from: '1 janv. 2026', to: '18 déc. 2026', app: 3318, active: 301, sec: 412 * 60 + 35, long: 7 * 60 + 12, longAt: '26 sept. 2026', stays: 268, opens: spread(3318, H_JOUR), voc: [['Salons vocaux', 214], ['Appels privés', 54], ['Appels lancés', 31], ['Appels rejoints', 23], ['Appels manqués', 12], ['Messages vocaux', 38]], places: [[0, 338 * 60 + 20], [1, 41 * 60 + 5], ['Théo', 33 * 60 + 10]],
        note: [['Adresse IP', 214380], ['Ville', 214380], ['Fournisseur d\'accès', 213902], ['Mémoire utilisée', 96210], ['Processeur', 96210], ['Décisions de pub', 1284], ['Température', 930], ['Saccades à l\'écran', 211]], games: [['Donjons & Dettes', 186 * 60 + 40, 74], ['Kart Infini', 41 * 60 + 15, 38], ['Simulateur de raclette', 9 * 60 + 5, 6]], gestes: [['Réactions ajoutées', 1406], ['Messages modifiés', 318], ['Recherches lancées', 141], ['Messages supprimés', 87], ['Commandes de bots', 63]] },
      ads: { age: [25, 34], lists: 14, gen: ['Jeux de rôle', 'Course', 'Simulation', 'Coopération'] } };
  })());

  /* Netflix : deux profils, et « Tous » qui les additionne. Durées en minutes.
   * Séries : titre, saisons, épisodes différents à deux, puis par profil [épisodes différents, premier jour, dernier jour, minutes de chaque année depuis la première].
   * Films : titre, puis par profil ses séances [jour, minutes]. Marathons : profil, série, épisodes, minutes, jour, de, à */
  const hm = m => { const h = Math.floor(m / 60); return (m < 60 ? $t`${m} min` : m >= 6000 ? $t`${n(Math.round(m / 60))} h` : m % 60 ? $t`${h} h ${String(m % 60).padStart(2, '0')}` : $t`${h} h`).replace(/ /g, '\u00a0'); };
  const NX = tr((() => {
    const Y = Array.from({ length: 11 }, (_, i) => String(2016 + i));
    const series = [['Colocation avec vue', 8, 164, { c: [88, '4 févr. 2019', '11 déc. 2026', [236, 214, 188, 175, 142, 401, 237, 211]], l: [164, '22 sept. 2018', '15 déc. 2026', [211, 604, 846, 989, 512, 423, 488, 471, 476]] }],
      ['Les Enquêtes du facteur', 9, 126, { c: [126, '12 nov. 2016', '29 nov. 2026', [98, 486, 702, 410, 520, 388, 714, 296, 312, 204, 180]] }],
      ['Station Borée', 5, 62, { c: [62, '3 mai 2019', '27 oct. 2024', [512, 1388, 276, 181, 0, 519]], l: [20, '14 janv. 2021', '2 avr. 2021', [905]] }],
      ['La Dernière Boulangerie', 4, 40, { c: [40, '9 janv. 2021', '27 déc. 2025', [742, 318, 291, 106, 633]], l: [24, '16 janv. 2021', '6 févr. 2023', [522, 446, 292]] }],
      ['Brumes sur Kerzavel', 6, 48, { c: [48, '18 oct. 2019', '1 nov. 2025', [604, 433, 402, 0, 611, 0, 402]] }], ["Maisons à l'envers", 4, 32, { l: [32, '5 mars 2022', '21 sept. 2026', [634, 211, 198, 124, 145]] }],
      ['Dossier Canapé', 1, 10, { c: [10, '10 janv. 2023', '19 janv. 2023', [431]], l: [10, '4 févr. 2023', '12 févr. 2023', [437]] }], ['Rails de nuit', 2, 18, { c: [18, '7 nov. 2022', '3 déc. 2024', [377, 0, 465]] }],
      ["L'Hiver des cartographes", 1, 10, { c: [10, '2 janv. 2026', '11 janv. 2026', [566]] }]];
    const films = [['Deux crêpes et un enterrement', { c: [['24 déc. 2018', 98], ['25 déc. 2019', 96], ['24 déc. 2021', 98], ['26 déc. 2022', 91], ['24 déc. 2024', 98], ['24 déc. 2025', 94]], l: [['13 janv. 2024', 96]] }], ['Noël chez les Morin', { l: [['12 déc. 2019', 93], ['19 déc. 2021', 93], ['17 déc. 2023', 92], ['14 déc. 2025', 94]] }],
      ['Mission : Potager', { c: [['11 avr. 2020', 109], ['8 mai 2023', 107]], l: [['2 juin 2022', 109]] }], ['Le Chat qui répondait aux courriels', { c: [['6 févr. 2021', 91], ['13 nov. 2022', 89], ['22 août 2025', 91]] }], ['Le Train de 14 h 12', { c: [['30 juin 2024', 127]] }],
      ["L'Été des parapluies", { c: [['16 juil. 2022', 118]] }], ['La Randonnée sans fin', { c: [['21 mars 2020', 117]] }], ['Un pizzaïolo à Oslo', { l: [['4 nov. 2023', 104]] }]];
    const runs = [['l', 0, 17, 351, '7 août 2021', '18:12', '00:31'], ['c', 2, 11, 502, '26 déc. 2020', '13:10', '22:04'], ['c', 1, 9, 306, '14 févr. 2022', '19:05', '00:24'], ['c', 4, 8, 409, '1 nov. 2023', '14:20', '21:31'], ['l', 5, 7, 286, '5 mars 2022', '13:45', '18:50'], ['c', 3, 6, 317, '27 déc. 2025', '15:02', '20:38']];
    // Ma liste : titre, ajouté le, 0 jamais lancé, 1 à peine lancé, 2 vu, profil
    const wait = [['Histoire mondiale du tricot', '8 janv. 2018', 0, 'c'], ['Apprendre le finnois en dormant', '6 sept. 2019', 0, 'c'], ["Huit heures d'aquarium", '19 mars 2020', 0, 'l'], ["Moins d'écrans, mode d'emploi", '2 janv. 2021', 0, 'c'], ['Le Silence des radiateurs', '14 nov. 2022', 0, 'l'], ['Symphonie pour une chaise vide', '30 août 2024', 0, 'c'],
      ['Opéra et autres bruits', '5 févr. 2022', 1, 'l'], ['La Théorie du gravier', '11 avr. 2023', 1, 'c'], ["L'Été des parapluies", '9 juil. 2022', 2, 'c'], ['Rails de nuit', '2 nov. 2022', 2, 'c'], ['Un pizzaïolo à Oslo', '28 oct. 2023', 2, 'l']];
    const notes = [["L'Hiver des cartographes", 'Pouce vers le haut', '11 janv. 2026', 'c'], ['Deux crêpes et un enterrement', 'Coup de cœur', '24 déc. 2025', 'c'], ['Un pizzaïolo à Oslo', 'Pouce vers le haut', '4 nov. 2023', 'l'], ['Dossier Canapé', 'Pouce vers le bas', '12 févr. 2023', 'l'], ['Colocation avec vue', 'Coup de cœur', '3 mai 2022', 'l'], ['La Randonnée sans fin', 'Pouce vers le bas', '21 mars 2020', 'c'], ['Les Enquêtes du facteur', '5 étoiles sur 5', '28 mars 2017', 'c']];
    // n visionnages ; S et F : minutes de séries et de films, année par année ; list : jamais, à peine, vus ; ends : comment finissent les recherches ; aside : lignes et minutes écartées
    const c = { who: ME, n: 1312, nS: 64, nF: 142, nE: 713, from: '3 sept. 2016', H: heat(1312, H_JOUR, 71), S: [187, 912, 1704, 2618, 5236, 3871, 3294, 2907, 2688, 2563, 2831], F: [268, 741, 1106, 1288, 2347, 1622, 1391, 1263, 1198, 1124, 1142],
      runs: 43, auto: 402, best: ['samedi 26 décembre 2020', 605], night: ['samedi 21 décembre 2019', 372], list: [41, 5, 28], ends: [224, 3, 31, 22, 106], words: 241, top: [['noël', 14], ['station borée', 9], ['film court', 8], ['crêpes', 6], ['comédie pas triste', 4]],
      thumbs: [14, 63, 21], rated: 'Du 6 mai 2017 au 11 janv. 2026', stars: [4, 10, 8, 3, 1], dev: [25660, 9108, 6214, 0, 1319], land: [['France', 40126], ['Espagne', 1204], ['Portugal', 971]], aside: [[1204, 192], [318, 341], [96, 124], [277, 69]] };
    const l = { who: 'Lou', n: 604, nS: 27, nF: 61, nE: 360, from: '8 sept. 2018', H: heat(604, H_NUIT, 72), S: [0, 0, 402, 1187, 2216, 2483, 1904, 1561, 1342, 1208, 1251], F: [0, 0, 118, 547, 1036, 871, 742, 688, 571, 527, 510],
      runs: 29, auto: 187, best: ['samedi 7 août 2021', 458], night: ['vendredi 13 novembre 2020', 266], list: [9, 1, 12], ends: [77, 0, 12, 9, 43], words: 97, top: [['colocation avec vue', 11], ['maison', 6], ['film de noël', 5], ['documentaire train', 3]],
      thumbs: [9, 31, 6], rated: 'Du 30 sept. 2018 au 4 nov. 2023', stars: null, dev: [12043, 1249, 0, 5872, 0], land: [['France', 18377], ['Belgique', 787]], aside: [[612, 96], [141, 152], [22, 28], [119, 31]] };
    // Chaque année se répartit sur ses mois : plus l'hiver que l'été, et nettement plus au printemps 2020
    const HIVER = [1.25, 1.1, 1, .95, .85, .7, .65, .75, .9, 1.05, 1.25, 1.45], PICS = { c: { '2020-03': 2, '2020-04': 2.6, '2020-12': 1.7 }, l: { '2020-04': 1.8, '2021-08': 4 } };
    const monthly = (g, k, seed) => { const r = rng(seed), y0 = +g.from.slice(-4), out = []; Y.forEach((y, i) => { if (+y < y0) return; const w = HIVER.map((x, m) => (+y === y0 && m < 8 ? 0 : x * (.7 + .6 * r()) * (PICS[k][`${y}-${String(m + 1).padStart(2, '0')}`] || 1))); spread(g.S[i] + g.F[i], w).forEach((v, m) => { if (w[m]) out.push([`${y}-${String(m + 1).padStart(2, '0')}`, v]); }); }); return out; };
    c.months = monthly(c, 'c', 73); l.months = monthly(l, 'l', 74);
    const zip = (a, b) => a.map((x, i) => (Array.isArray(x) ? zip(x, b[i]) : x + b[i])), lm = Object.fromEntries(l.months), land = Object.entries([...c.land, ...l.land].reduce((o, [k, v]) => { o[k] = (o[k] || 0) + v; return o; }, {})).sort((a, b) => b[1] - a[1]);
    const all = { n: c.n + l.n, nS: 82, nF: 188, nE: 918, from: c.from, H: zip(c.H, l.H), S: zip(c.S, l.S), F: zip(c.F, l.F), runs: c.runs + l.runs, auto: c.auto + l.auto, best: ['samedi 26 décembre 2020', 647], night: c.night, list: zip(c.list, l.list), ends: zip(c.ends, l.ends), words: 318,
      top: [...c.top, ...l.top].sort((a, b) => b[1] - a[1]), thumbs: zip(c.thumbs, l.thumbs), rated: c.rated, stars: c.stars, dev: zip(c.dev, l.dev), land, aside: zip(c.aside, l.aside), months: c.months.map(([k, v]) => [k, v + (lm[k] || 0)]) };
    const day = t => { const [d, m, y] = t.split(' '); return y * 1e4 + MOIS.indexOf(m) * 100 + +d; }, early = L => L.reduce((a, b) => (day(b) < day(a) ? b : a)), late = L => L.reduce((a, b) => (day(b) > day(a) ? b : a));
    for (const [k, g] of [['c', c], ['l', l], ['all', all]]) {
      const mine = o => (k === 'all' ? Object.values(o) : o[k] ? [o[k]] : []), of = x => k === 'all' || x === k;
      g.ser = sum(g.S); g.film = sum(g.F); g.min = g.ser + g.film; g.to = k === 'l' ? '15 déc. 2026' : '18 déc. 2026';
      g.series = series.map(([t, saisons, both, o], i) => { const L = mine(o); return L.length && { i, t, saisons, eps: L.length > 1 ? both : L[0][0], min: sum(L.flatMap(x => x[3])), first: early(L.map(x => x[1])), last: late(L.map(x => x[2])), years: L.map(x => Y.map((y, j) => x[3][y - x[1].slice(-4)] || 0)).reduce(zip) }; }).filter(Boolean).sort((a, b) => b.min - a.min);
      g.films = films.map(([t, o], i) => { const L = mine(o); return L.length && { i, t, min: sum(L.flat().map(x => x[1])), times: Math.max(...L.map(x => x.length)), seen: Object.entries(o).filter(([p]) => of(p)).flatMap(([p, x]) => x.map(([d, m]) => [d, m, p])).sort((a, b) => day(b[0]) - day(a[0])) }; }).filter(Boolean).sort((a, b) => b.min - a.min);
      g.run = runs.filter(r => of(r[0])).map(r => [series[r[1]][0], ...r.slice(2), r[0], r[1]]); g.long = Math.max(...g.run.map(r => r[2]));
      g.wait = wait.filter(r => of(r[3])); g.notes = notes.filter(r => of(r[3])); g.nSearch = sum(g.ends); g.hours = hoursOf(g.H);
      g.chart = g.months.map(([m, v]) => [m, Math.round(v / 6) / 10]); g.peak = g.months.reduce((a, b) => (b[1] > a[1] ? b : a)); // les colonnes sont en heures, au dixième
      g.top1 = Y.map((y, j) => g.series.reduce((a, b) => (b.years[j] > a.years[j] ? b : a)).t);
    }
    return { Y, all, c, l, FAM: ['Télé et boîtiers', 'Navigateur', 'iPhone et iPad', 'Android', 'Console'], ENDS: ['Une lecture', 'Un téléchargement', 'Un ajout à Ma liste', 'Une bande-annonce', 'Une fiche, sans suite'], ASIDE: ['Aperçus automatiques', 'Bandes-annonces', 'Résumés', "Lancements de moins d'une minute"] };
  })());
  const inDays = m => $t`${n(Math.round(m / 144) / 10)}\u00a0jours`;

  /* Quelques messages, pour la fiche d'une personne et la recherche : [plateforme, personne, de toi ?, date, texte] */
  const MSG = tr([
    ['instagram', 'nora', 0, '11 déc. 2026, 18:42', 'On se fait un resto vendredi ? Le petit italien a rouvert'],
    ['instagram', 'nora', 1, '11 déc. 2026, 18:44', 'Ouiii, je réserve pour 20 h. Je prends la pizza aux courgettes direct'],
    ['instagram', 'nora', 0, '11 déc. 2026, 18:45', 'Tu prends TOUJOURS la pizza aux courgettes'],
    ['instagram', 'theo', 1, '6 déc. 2026, 12:10', 'Le train de 14 h 12 est encore supprimé, je rêve'],
    ['instagram', 'theo', 0, '6 déc. 2026, 12:31', 'Prends celui de 15 h, je viens te chercher à la gare'],
    ['instagram', 'jade', 0, '29 nov. 2026, 22:03', 'Les photos de la randonnée sont trop belles, envoie-moi celle du lac'],
    ['instagram', 'jade', 1, '29 nov. 2026, 22:15', 'Demain, promis. J\'en ai 240 à trier'],
    ['instagram', 'sacha', 1, '18 oct. 2026, 09:26', 'Joyeux anniversaire ! Rappelle-moi ton âge, que je compte les bougies'],
    ['instagram', 'ines', 0, '2 août 2026, 16:50', 'Alors, ces vacances en Bretagne ? Il fait beau ou il fait breton ?'],
    ['instagram', 'ines', 1, '2 août 2026, 17:12', 'Breton. Mais on a mangé des crêpes quatre jours de suite'],
    ['instagram', 'malo', 1, '21 juin 2026, 19:33', 'Le concert commence à 21 h, on se retrouve devant ?'],
    ['snapchat', 'jade', 1, '17 déc. 2026, 23:51', 'Je dors pas, tu dors pas, on regarde un épisode ?'],
    ['snapchat', 'jade', 0, '17 déc. 2026, 23:52', 'Un seul. Comme hier. (On en a regardé quatre)'],
    ['snapchat', 'nora', 0, '14 déc. 2026, 08:14', 'Mon chat a encore dormi sur mon clavier, le mail est parti tout seul'],
    ['snapchat', 'nora', 1, '14 déc. 2026, 08:20', 'Il écrit mieux que toi le matin'],
    ['snapchat', 'sacha', 1, '9 déc. 2026, 13:05', 'Tu as pris les billets de train pour le week-end ?'],
    ['snapchat', 'theo', 0, '30 nov. 2026, 20:40', 'Pizza ou crêpes ce soir ? Attention, il y a une mauvaise réponse'],
    ['snapchat', 'ines', 0, '22 août 2026, 11:18', 'Dernier jour de vacances, je refuse de faire ma valise'],
    ['tiktok', 'jade', 0, '16 déc. 2026, 21:30', 'La recette de crêpes de la vidéo, il FAUT qu\'on la fasse'],
    ['tiktok', 'jade', 1, '16 déc. 2026, 21:34', 'J\'ai déjà acheté la farine'],
    ['tiktok', 'theo', 0, '8 déc. 2026, 19:02', 'C\'est toi en randonnée au bout de 200 mètres'],
    ['tiktok', 'theo', 1, '8 déc. 2026, 19:05', 'Faux. Au bout de 100'],
    ['tiktok', 'nora', 0, '27 nov. 2026, 00:12', 'Le chat de la vidéo est exactement le mien'],
    ['tiktok', 'malo', 1, '3 nov. 2026, 18:48', 'On fait pareil pour ton anniversaire, sans l\'extincteur'],
    ['facebook', 'nora', 1, '5 déc. 2026, 20:14', 'Ce gâteau méritait mieux que huit minutes de vie'],
    ['facebook', 'ines', 1, '14 nov. 2026, 09:02', 'Magnifique photo, on dirait presque qu\'il faisait beau'],
    ['facebook', 'theo', 1, '2 oct. 2026, 18:37', 'Je confirme : le train était à l\'heure. J\'ai une photo'],
    ['facebook', 'clara', 1, '9 août 2026, 12:20', 'Joyeux anniversaire ! Garde-moi une part de gâteau'],
    ['messenger', 'ines', 0, '16 déc. 2026, 21:08', 'On fait Noël chez toi ou chez les parents ?'],
    ['messenger', 'ines', 1, '16 déc. 2026, 21:12', 'Chez eux. Mon four chauffe d\'un seul côté'],
    ['messenger', 'clara', 0, '17 déc. 2026, 18:55', 'Tu as pensé à la liste de courses pour Noël ?'],
    ['messenger', 'clara', 1, '17 déc. 2026, 19:20', 'Pensé, oui. Faite, non'],
    ['messenger', 'theo', 1, '14 déc. 2026, 08:03', 'Je prends la voiture lundi, le train attendra'],
    ['messenger', 'nora', 0, '2 nov. 2026, 23:40', 'Le chat a mangé la moitié de la pizza. Il assume'],
    ['messenger', 'hugo', 0, '9 mai 2025, 17:16', 'On se refait une partie bientôt ?'],
    // WhatsApp : la discussion vient en dernier
    ['whatsapp', 'nora', 0, '18 déc. 2026, 19:02', 'Qui ramène l\'appareil à raclette ?', 'raclette'],
    ['whatsapp', 'malo', 0, '18 déc. 2026, 19:04', 'Pas moi. L\'an dernier il est revenu avec un poêlon en moins', 'raclette'],
    ['whatsapp', 'nora', 1, '18 déc. 2026, 19:11', 'Je prends le fromage. Deux kilos, on est six, on sera justes', 'raclette'],
    ['whatsapp', 'theo', 0, '18 déc. 2026, 19:12', 'Mon train arrive à 19 h 40, gardez-moi une patate', 'raclette'],
    ['whatsapp', 'clara', 0, '17 déc. 2026, 12:20', 'Rappel : on se retrouve à midi. Midi, pas « vers midi »', 'famille'],
    ['whatsapp', 'ines', 0, '17 déc. 2026, 12:24', 'Donc 13 h', 'famille'],
    ['whatsapp', 'nora', 0, '18 déc. 2026, 08:31', 'J\'ai rêvé que tu oubliais le fromage', 'nora'],
    ['whatsapp', 'nora', 1, '18 déc. 2026, 08:36', 'Je l\'ai mis dans l\'entrée, devant la porte. Impossible à rater', 'nora'],
    // Discord : tes messages seulement ; le salon vient en dernier
    ['discord', '', 1, '18 déc. 2026, 22:14', 'Je lance le vocal dans cinq minutes, finissez vos frites', 'gen'],
    ['discord', '', 1, '18 déc. 2026, 21:58', 'Qui a encore vendu l\'épée légendaire pour acheter un chapeau ?', 'gen'],
    ['discord', '', 1, '17 déc. 2026, 23:41', 'Je te rends la clé du serveur demain, promis', 'theo'],
    ['discord', '', 1, '11 déc. 2026, 21:03', 'Plan simple : on entre, on court, on ne touche à rien', 'strat'],
    ['discord', '', 1, '18 déc. 2026, 09:12', 'Le chat a encore dormi sur le clavier. Il code mieux que moi', 'chats'],
    ['discord', '', 1, '14 déc. 2026, 20:26', 'Tu viens au vocal ou tu fais semblant de travailler ?', 'nora'],
    ['whatsapp', 'karim', 0, '12 déc. 2026, 10:15', 'La réunion de mardi est décalée, je t\'envoie les clés du dossier demain', 'karim'],
  ]);
  const TITLES = { youtube: [...YT.tracks.map(t => [t[0], $t`${t[1]}, ${n(t[2])} écoutes`]), ...YT.artists.map(a => [a[0], $t`artiste, ${n(a[1])} écoutes`]), ...YT.chans.map(c => [c[0], $t`chaîne, ${n(c[1])} vidéos`]), ...YT.search.map(s => [s[0], $t`recherche tapée ${n(s[1])} fois`]),
    ...tr([['Crêpes fines sans grumeaux', 'Cuisine de poche, vue 6 fois'], ['Traverser la France en train de nuit', 'Histoires de rails, vue 3 fois'], ['Trois jours de randonnée sous la pluie', 'Planète Rando, vue 4 fois']])],
    netflix: [...NX.all.series.map(e => [e.t, `${$t('série')}, ${pl(e.eps, 'épisode', 'épisodes')}, ${hm(e.min)}`]), ...NX.all.films.map(e => [e.t, `${$t('film')}, ${e.times > 1 ? $t`vu ${e.times} fois` : $t`le ${e.seen[0][0]}`}`]), ...NX.all.top.map(([w, k]) => [w, $t`recherche, ${k} fois`]), ...NX.all.wait.filter(r => !r[2]).map(r => [r[0], $t`Ma liste, jamais lancé, ajouté le ${r[1]}`])] };
  const SUGG = tr({ instagram: ['pizza', 'train', 'vacances', 'photos'], youtube: ['crêpes', 'train', 'velours nord', 'pluie'], snapchat: ['pizza', 'chat', 'vacances'], tiktok: ['crêpes', 'chat', 'randonnée'], facebook: ['photo', 'gâteau', 'train'], messenger: ['noël', 'train', 'pizza'], whatsapp: ['fromage', 'train', 'midi'], discord: ['vocal', 'chat', 'serveur'], netflix: ['kerzavel', 'crêpes', 'noël', 'potager'] });

  const nightShare = h => Math.round((100 * sum(h.slice(0, 5))) / sum(h));
  const FACTS = {
    instagram: [
      ['fier', $t`Tu as envoyé ${n(IG.mine)} messages et tu en as reçu ${n(IG.recv)}. Nora, à elle seule, en représente ${Math.round((100 * (IG.p.nora[0] + IG.p.nora[1])) / (IG.mine + IG.recv))} %.`, ['Nora']],
      ['surpris', $t`Le 21 juin 2026, 318 messages en une seule journée, surtout avec Malo. Ta journée la plus bavarde.`, ['Malo']],
      ['nostalgique', $t`Le plus long silence brisé : 7 mois sans un mot avec Hugo, puis c'est toi qui as relancé le 11 janvier 2026.`, ['Hugo']],
      ['rieur', $t`Ton émoji fétiche : 🥲, envoyé 411 fois. Personne ne juge.`, []],
      ['nuit', $t`${n(sum(hoursOf(IG.heat).slice(0, 5)))} de tes messages sont partis entre minuit et 5 h, soit ${nightShare(hoursOf(IG.heat))} % de tout ce que tu as envoyé. Ton complice de nuit : Jade.`, ['Jade']],
    ],
    youtube: [
      ['rieur', $t`« ${YT.tracks[0][0]} » de ${YT.tracks[0][1]} : ton morceau le plus rejoué, ${n(YT.tracks[0][2])} écoutes.`, [YT.tracks[0][0], YT.tracks[0][1]]],
      ['pensif', $t`${n(YT.never + YT.old)} abonnements fantômes sur ${n(YT.subs)} : jamais regardés, ou plus depuis un an.`, []],
      ['surpris', $t`Du 9 au 15 mars 2020, « ${YT.tracks[0][0]} » en boucle : 41 écoutes en 7 jours.`, [YT.tracks[0][0]]],
      ['nuit', $t`Ta bande-son de nuit, entre minuit et 5 h : ${YT.artists[2][0]}. Difficile de faire plus logique.`, [YT.artists[2][0]]],
    ],
    snapchat: [
      ['fier', $t`Ta plus longue série d'échanges : ${n(SC.p.jade[6])} jours de suite avec Jade, depuis le ${SC.p.jade[8]}, toujours en cours à ton dernier export.`, ['Jade']],
      ['nostalgique', $t`Ton plus ancien ami Snapchat : Nora, ajoutée le 12 juin 2017.`, ['Nora']],
      ['pensif', $t`Ta façon la plus fréquente de te faire des amis sur Snapchat : « ajout rapide », pour 38 % d'entre eux.`, []],
      ['nuit', $t`${n(sum(SC.hours.msgs.slice(0, 5)))} messages entre minuit et 5 h. Un épisode de plus, sans doute.`, []],
    ],
    whatsapp: [
      ['fier', $t`${WA.C.raclette.t} concentre ${Math.round((100 * WA.C.raclette.n) / WA.all.n)} % de tes messages WhatsApp. ${$t('Les autres se partagent le reste.')}`, [WA.C.raclette.t]],
      ['surpris', $t`${WA.C.raclette.best[0]}, ${n(WA.C.raclette.best[1])} messages en une seule journée. L'appareil à raclette n'était pas encore branché.`, []],
      ['pensif', $t`En privé, tu réponds en ${WA.priv[0]} min une fois sur deux ; on te répond en ${WA.priv[1]} min. Tu dégaines plus vite.`, []],
      ['content', $t`${n(WA.all.med[2])} messages vocaux. Miroir ne les a pas écoutés : il sait seulement les compter.`, []],
      ['rieur', $t`${n(sum(WA.all.ed))} messages modifiés après envoi. L'esprit de l'escalier, version clavier.`, []],
      ['content', $t`Après huit heures de silence, c'est toi qui reprends la parole ${n(WA.all.init[0])} fois sur ${n(sum(WA.all.init))}.`, []],
    ],
    discord: [
      ['surpris', $t`Pour ${pl(DC.tel.msgs, 'message envoyé', 'messages envoyés')}, Discord a noté ${n(DC.tel.n)} évènements sur la même période : ${n(Math.round(DC.tel.n / DC.tel.msgs))} par message. Le greffier ne prend pas de pause.`, []],
      ['pensif', $t`Tu es membre de ${n(DC.G.length + DC.mute.length)} serveurs, et tu n'as jamais écrit dans ${n(DC.mute.length)} d'entre eux. Une présence discrète.`, []],
      ['fier', $t`Ta plus longue présence en vocal a duré ${hm(DC.tel.long)}, commencée le ${DC.tel.longAt}. Personne n'a voulu raccrocher le premier.`, []],
      ['rieur', $t`Discord a noté ${n(930)} fois la température de ton appareil. Un thermomètre aurait suffi.`, []],
      ['content', $t`${DC.C.gen[1]} reçoit ${Math.round((100 * DC.C.gen[3]) / DC.n)} % de tes messages Discord. ${$t('Les autres salons font de la figuration.')}`, [DC.C.gen[1]]],
      ['nuit', $t`${n(sum(DC.hours.slice(0, 5)))} de tes messages sont partis entre minuit et 5 h, soit ${nightShare(DC.hours)} %. Le raid finissait « dans dix minutes ».`, []],
    ],
    netflix: [
      ['fier', $t`${n(Math.round(NX.all.min / 60))} heures de visionnage depuis le ${NX.all.from}, soit ${inDays(NX.all.min)} sans interruption. À 35 heures par semaine, c'est ${n(Math.floor(NX.all.min / 2100))} semaines de travail. Congés non compris.`, []],
      ['surpris', $t`${NX.all.run[0][0]}, le ${NX.all.run[0][3]} : ${NX.all.run[0][1]} épisodes d'affilée, ${hm(NX.all.run[0][2])} de visionnage. « Encore un » a fini par vouloir dire « tous ».`, [NX.all.run[0][0]]],
      ['nostalgique', $t`« ${NX.all.wait[0][0]} » attend dans Ma liste depuis le ${NX.all.wait[0][1]}. Toujours pas lancé.`, [NX.all.wait[0][0]]],
      ['rieur', $t`« ${NX.all.films[0].t} », vu ${NX.all.films[0].times} fois d'après tes signets. La fin ne surprend plus personne.`, [NX.all.films[0].t]],
      ['pensif', $t`${n(sum(NX.all.aside.slice(0, 3).map(x => x[0])))} aperçus et bandes-annonces, soit ${hm(sum(NX.all.aside.slice(0, 3).map(x => x[1])))}. Rien de tout ça ne compte dans tes heures. De la réclame pour un service déjà payé.`, []],
      ['nuit', $t`Ta nuit la plus longue, commencée le ${NX.all.night[0]} : ${hm(NX.all.night[1])} de visionnages lancés entre 22 h et 6 h.`, []],
      ['pensif', $t`${n(NX.all.list[0])} titres de Ma liste n'ont jamais été lancés, sur ${n(sum(NX.all.list))}. À un par soir, il faudrait ${n(NX.all.list[0])} jours pour en venir à bout.`, []],
    ],
  };

  /* ---------- Dessins et petits composants (repris de l'appli) ---------- */
  const svg = (d, w) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w || 2}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const IC = {
    home: svg('<path d="M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-5v-6h-4v6H5a1 1 0 0 1-1-1z"/>'),
    ppl: svg('<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.6-3.6 3.3-5.5 6.5-5.5s5.9 1.9 6.5 5.5"/><path d="M16 4.8a3.5 3.5 0 0 1 0 6.4M18.5 14.8c1.7.8 2.8 2.5 3 5.2"/>'),
    act: svg('<path d="M3 12h4l3-8 4 16 3-8h4"/>'),
    fun: svg('<circle cx="12" cy="12" r="8.5"/><circle cx="9" cy="10.5" r=".6" fill="currentColor"/><circle cx="15" cy="10.5" r=".6" fill="currentColor"/><path d="M8.8 14.5c1.6 1.8 4.8 1.8 6.4 0"/>'),
    note: svg('<path d="M9 18V6l10-2v12"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="16.5" cy="16" r="2.5"/>'),
    msg: svg('<path d="M4 5.5A1.5 1.5 0 0 1 5.5 4h13A1.5 1.5 0 0 1 20 5.5v9a1.5 1.5 0 0 1-1.5 1.5H10l-4.5 4v-4A1.5 1.5 0 0 1 4 14.5z"/>'),
    search: svg('<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>'),
    close: svg('<path d="M6 6l12 12M18 6 6 18"/>'),
    chev: svg('<path d="m7 10 5 5 5-5"/>', 2.4).replace('<svg', '<svg class="chev"'),
    eye: svg('<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>'),
    flame: svg('<path d="M12 3c.5 3.5 5 5.4 5 10.2A5 5 0 0 1 12 18.500a5 5 0 0 1-5-5.300c0-2 1-3.2 2-4.2.3 1.5 1 2.2 1.8 2.500C10.3 8.5 10.8 5.5 12 3z"/>'),
    instagram: svg('<rect x="3.5" y="3.5" width="17" height="17" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.2" cy="6.8" r=".6" fill="currentColor"/>'),
    youtube: svg('<rect x="2.5" y="5.5" width="19" height="13" rx="4"/><path d="M10 9.200v5.600l4.8-2.800z" fill="currentColor"/>'),
    snapchat: svg('<path d="M12 3.500c3 0 4.8 2.2 4.8 5v2.200l2.2-.6-.6 1.6-1.9.8c.5 1.6 1.9 2.8 3.5 3.3-.6.8-1.9 1-2.9 1.100l-.4 1.300c-1.2-.2-2.4.1-3.4.8-.6.4-1.1.6-1.3.6s-.7-.2-1.3-.6c-1-.7-2.2-1-3.4-.8l-.4-1.300c-1-.1-2.3-.3-2.9-1.1 1.6-.5 3-1.7 3.5-3.300l-1.9-.8-.6-1.6 2.2.6V8.500c0-2.8 1.8-5 4.8-5z"/>'),
    tiktok: svg('<path d="M14 3v11.500a3.5 3.5 0 1 1-3.5-3.5"/><path d="M14 3c.4 2.7 2.3 4.6 5 5"/>'),
    facebook: svg('<circle cx="12" cy="12" r="8.5"/><path d="M12.2 20.4v-9.2c0-1.9 1-2.9 3-2.9M9.5 13h5"/>'),
    messenger: svg('<path d="M12 3.5c5 0 8.7 3.5 8.7 8s-3.7 8-8.7 8c-.9 0-1.8-.1-2.6-.4L6 20.8v-3.3c-1.7-1.5-2.7-3.6-2.7-6 0-4.5 3.7-8 8.7-8z"/><path d="m7.8 13.2 2.7-2.8 3 2 2.7-2.7"/>'),
    whatsapp: svg('<path d="M6.5 4.2h11a3.2 3.2 0 0 1 3.2 3.2v5.7a3.2 3.2 0 0 1-3.2 3.2h-6L6.6 20v-3.7h-.1a3.2 3.2 0 0 1-3.2-3.2V7.4a3.2 3.2 0 0 1 3.2-3.2z"/><path d="m7.3 10.6 2.1 2.1 4-4.6M12.6 12.7l4-4.6"/>'),
    discord: svg('<path d="M9.6 4.2 7.6 19.8M16.4 4.2l-2 15.6M4.6 9.2h15.6M3.8 14.8h15.6"/>'),
    srv: svg('<rect x="4" y="4.5" width="16" height="6.2" rx="1.6"/><rect x="4" y="13.3" width="16" height="6.2" rx="1.6"/><path d="M7.5 7.6h.01M7.5 16.4h.01"/>'),
    one: svg('<circle cx="12" cy="8" r="3.8"/><path d="M4.8 20c.7-4 3.7-6 7.2-6s6.5 2 7.2 6"/>'),
    clock: svg('<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>'),
    ads: svg('<path d="M4 10v4h3l8 4V6L7 10z"/><path d="M18.5 9.5a4 4 0 0 1 0 5M8 14.5 9.5 20"/>'),
    netflix: svg('<path d="M7.5 20V4l9 16V4"/>', 2.6),
    film: svg('<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M8 5v14M16 5v14M3 9.7h5M3 14.3h5M16 9.7h5M16 14.3h5"/>'),
    tv: svg('<rect x="3" y="4.5" width="18" height="12.5" rx="3"/><path d="M8 20.5h8"/>'),
  };
  const LOGO = '<svg viewBox="0 0 32 32" aria-hidden="true"><ellipse cx="16" cy="16" rx="10.5" ry="13.5" fill="#6200ee"/><ellipse cx="16" cy="16" rx="7.5" ry="10.5" fill="#000"/><path d="M11.5 17.5c.4-4.2 2.4-7.3 5.4-8.6" stroke="#a77bff" stroke-width="2" stroke-linecap="round" fill="none"/></svg>';
  const eyes = (x, y) => `<ellipse cx="${80 - x}" cy="${y}" rx="4" ry="5.5" class="mf"/><ellipse cx="${80 + x}" cy="${y}" rx="4" ry="5.5" class="mf"/>`;
  const FACE = {
    fier: [eyes(16, 78) + '<path d="M56 66L72 65M88 64Q96 58 104 63"/><path d="M70 99Q84 105 92 94"/>', '<path d="M33 92L21 104L33 115M127 92L139 104L127 115"/>'],
    rieur: ['<path d="M58 80Q64 72 70 80M90 80Q96 72 102 80"/><path d="M68 96Q80 114 92 96Z" class="mf"/>', '<path d="M34 82Q20 70 22 52M126 82Q140 70 138 52"/>'],
    surpris: ['<circle cx="64" cy="78" r="7"/><circle cx="96" cy="78" r="7"/><circle cx="64" cy="78" r="2.6" class="mf"/><circle cx="96" cy="78" r="2.6" class="mf"/><ellipse cx="80" cy="104" rx="5.5" ry="7.5"/>', '<path d="M33 90L15 80M127 90L145 80"/>'],
    nuit: ['<path d="M58 78Q64 83 70 78M90 78Q96 83 102 78"/><circle cx="80" cy="100" r="3.5"/>', '<path d="M33 98Q26 110 26 122M127 98Q134 110 134 122"/>'],
    pensif: [eyes(16, 76) + '<path d="M90 63Q98 59 106 64"/><path d="M71 101L87 98"/>', '<path d="M33 96Q22 106 20 118M127 96Q138 106 140 118"/>'],
    nostalgique: [eyes(16, 81) + '<path d="M57 67L70 63M103 67L90 63"/><path d="M73 101Q80 105 87 101"/>', '<path d="M33 98Q29 112 34 123M127 98Q131 112 126 123"/>'],
  };
  const mascot = m => `<svg class="mascot pop" viewBox="0 0 160 192" aria-hidden="true"><ellipse cx="80" cy="185" rx="28" ry="4" class="msh"/><rect x="72" y="140" width="16" height="38" rx="8" class="mhd"/><ellipse cx="80" cy="139" rx="11" ry="5" class="mhd"/><g class="marm">${FACE[m][1]}</g><ellipse cx="80" cy="80" rx="48" ry="56" class="mfr"/><path d="M46 64Q48 40 66 30" class="mgl"/><path d="M44 76v5" class="mgl"/><g class="mfc">${FACE[m][0]}</g></svg>`;

  const hue = s => { let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return Math.abs(h) % 12; };
  const avatar = (u, lg) => `<span class="av h${hue(u)}${lg ? ' lg' : ''}" aria-hidden="true">${esc(miroirKit.initials(u))}</span>`;
  const applyWidths = r => $$('[data-w]', r).forEach(e => { e.style.width = Math.max(0, Math.min(100, +e.dataset.w)) + '%'; });
  // Les constats de l'appli, avec les chiffres du profil inventé
  const quip = L => (L && L[0] ? `<p class="quip home">${esc(L.join(' ').replace(/« /g, '«\u00a0').replace(/ »/g, '\u00a0»'))}</p>` : '');
  const K = miroirKit({ LG, $t, S: { ui: {} }, E: {}, $, $$, esc, n, pl, fd: x => x, fdt: x => x, DAYF: { format: String }, ICON: {}, PLAT_ICON: IC, applyWidths, moreList: L => L.join(''), nbspFr: t => String(t).replace(/ ([:;?!»])/g, '\u202f$1').replace(/« /g, '«\u202f'), homeQuip: quip, backupReminder: () => '',
    bigNum: x => { const t = n(x), l = t.replace(/\s/g, '').length; return `<div class="big${l >= 9 ? ' l9' : l >= 7 ? ' l7' : ''}">${esc(t)}</div>`; } });
  const { hero, tiles, split, balrow, why } = K, byMonth = L => Object.fromEntries(L);
  const tile = (l, v, d, go, o) => K.tile(`data-d="${esc(go)}"`, l, typeof v === 'string' ? v : n(v), d, Object.assign({ vt: typeof v === 'string' }, o));
  const unitOf = (v, u) => `${n(v)} <span class="faint">${u}</span>`;
  const kv = (L, cls) => `<div class="kv${cls ? ' ' + cls : ''}">${L.map(([v, l]) => `<div><b>${typeof v === 'number' ? n(v) : v}</b><span>${l}</span></div>`).join('')}</div>`;
  const card = (id, h, body) => `<div class="card"${id ? ` data-id="${id}"` : ''}><h2>${h}</h2>${body}</div>`;
  const faint = t => `<p class="faint">${t}</p>`;
  const sec = t => `<h3 class="sec">${t}</h3>`;
  const chips = (key, L, cur, small) => `<div class="chips${small ? ' small' : ''}">${L.map(([k, l, c]) => `<button class="chip${cur === k ? ' on' : ''}" aria-pressed="${cur === k}" data-d="t:${key}:${k}">${l}${c != null ? ` <b>${n(c)}</b>` : ''}</button>`).join('')}</div>`;
  // Une série : celle de l'appli ; deux séries empilées (vidéo et musique, séries et films) : [libellé, [a, b]]
  function hbars(L, fmt) { if (!Array.isArray(L[0][1])) return K.hbars(L, fmt); const max = Math.max(1, ...L.map(e => sum(e[1]))); return `<div class="hbars duo">${L.map(([l, v]) => { return `<div class="hb${sum(v) === max ? ' mx' : ''}"><span class="hl">${esc(l)}</span><span class="ht"><i data-w="${(100 * v[0]) / max}"></i><i class="mu" data-w="${(100 * v[1]) / max}"></i></span><span class="hv num">${(fmt || n)(sum(v))}</span></div>`; }).join('')}</div>`; }
  const hoursHTML = (h, unit) => K.hoursHTML(h, unit);
  function heatHTML(H, unit) {
    const max = Math.max(...H), bi = H.indexOf(max);
    let c = '';
    for (let d = 0; d < 7; d++) { c += `<span class="hd">${DAYS[d][0]}</span>`; for (let h = 0; h < 24; h++) { const v = H[d * 24 + h]; c += `<i class="q${v ? Math.min(4, 1 + Math.floor((3.999 * v) / max)) : 0}" data-d="cell:${d}:${h}:${v}:${unit}"></i>`; } }
    return `<div class="heat">${c}<span></span>${[0, 6, 12, 18].map(h => `<b class="hh hh${h}">${LG.fr() ? h + ' h' : LG.hr(h)}</b>`).join('')}</div><div class="heat-legend"><span>${$t`moins`}</span><i class="q1"></i><i class="q2"></i><i class="q3"></i><i class="q4"></i><span>${$t`plus`}</span></div><p class="faint heat-cap" aria-live="polite">${$t`Pic : le ${LG.low(DAYS[Math.floor(bi / 24)])} vers ${bi % 24} h (${n(max)} ${unit}). Appuie sur une case pour le détail.`}</p>`;
  }
  const chart = (k, unit) => `<div class="chart" data-chart="${k}" data-unit="${unit}"></div>`;
  const CHARTS = { igF: ['line', IG.curve], igM: ['bars', IG.months], igI: ['bars', IG.interM], ttL: ['bars', TT.likesM], fbR: ['bars', FB.months], msM: ['bars', MS.months], nfA: ['bars', NX.all.chart], dcM: ['bars', DC.months] };
  function drawChart(box) {
    const spec = CHARTS[box.dataset.chart] || [], unit = box.dataset.unit;
    const [kind, pts] = box.dataset.chart === 'scM' ? ['bars', scMonths()] : box.dataset.chart === 'waM' ? ['bars', wx().months] : box.dataset.chart.startsWith('dcC') ? ['bars', months(DC.C[box.dataset.chart.slice(3)][3], Math.max(1, DC.C[box.dataset.chart.slice(3)][7]), 95 + box.dataset.chart.length)] : box.dataset.chart.startsWith('waC') ? ['bars', WA.C[box.dataset.chart.slice(3)].months] : box.dataset.chart === 'nfM' ? ['bars', nx().chart] : spec;
    if (!kind) return;
    const W = box.clientWidth || 320, H = kind === 'line' ? 190 : 178, pr = 46, pt = 20, pb = 24;
    const vmax = Math.max(...pts.map(p => p[1])), step = Math.pow(10, Math.floor(Math.log10(vmax))) / (vmax / Math.pow(10, Math.floor(Math.log10(vmax))) < 3 ? 2 : 1), top = Math.ceil(vmax / step) * step;
    const T = k => { const [y, m] = k.split('-').map(Number); return y * 12 + m - 1; };
    const t0 = T(pts[0][0]), t1 = T(pts[pts.length - 1][0]), slot = (W - pr) / pts.length, bw = Math.max(2, Math.min(24, slot - 2));
    const X = i => (kind === 'line' ? 4 + ((T(pts[i][0]) - t0) / (t1 - t0)) * (W - 4 - pr) : i * slot + slot / 2), Y = v => pt + (1 - v / top) * (H - pt - pb);
    // La colonne la plus haute porte son chiffre, comme dans l'appli
    const peak = () => { const i = pts.reduce((b, p, k) => (p[1] > pts[b][1] ? k : b), 0), x = X(i), end = x > W - pr - 24; return `<text class="pk" x="${end ? W - pr : Math.max(0, x)}" y="${Y(pts[i][1]) - 5}" text-anchor="${end ? 'end' : x < 24 ? 'start' : 'middle'}">${n(pts[i][1])}</text>`; };
    let g = '';
    for (const v of [0, top / 2, top]) g += `<line x1="0" x2="${W - pr}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--grid)"/><text x="${W - pr + 8}" y="${Y(v) + 4}">${n(v)}</text>`;
    const every = Math.ceil((t1 - t0) / 12 / Math.max(2, Math.floor((W - pr) / 64)));
    for (let y = Math.ceil(t0 / 12), k = 0; y * 12 <= t1; y++, k++) { const x = kind === 'line' ? 4 + ((y * 12 - t0) / (t1 - t0)) * (W - 4 - pr) : (y * 12 - t0) * slot + slot / 2; if (k % Math.max(1, every) === 0 && x > 18 && x < W - pr - 12) g += `<text x="${x.toFixed(1)}" y="${H - 6}" text-anchor="middle">${y}</text>`; }
    if (kind === 'line') {
      const d = pts.map((p, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)} ${Y(p[1]).toFixed(1)}`).join('');
      g += `<path d="${d}L${X(pts.length - 1)} ${Y(0)}L${X(0)} ${Y(0)}Z" fill="var(--pa)" fill-opacity=".1"/><path d="${d}" fill="none" stroke="var(--pa)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`;
      for (const i of [pts.length - 2, pts.length - 1]) g += `<circle cx="${X(i)}" cy="${Y(pts[i][1])}" r="4" fill="var(--pa)" stroke="var(--s1)" stroke-width="2"/>`;
    } else g += pts.map((p, i) => `<path class="cb" d="M${(X(i) - bw / 2).toFixed(1)} ${Y(0)}V${Y(p[1]).toFixed(1)}h${bw.toFixed(1)}V${Y(0)}z" fill="var(--pf)"/>`).join('') + peak();
    box.innerHTML = `<svg viewBox="0 0 ${W} ${H}" height="${H}" role="img" aria-label="${$t`${kind === 'line' ? $t('Courbe') : $t('Colonnes par mois')} : ${esc(unit)}`}">${g}</svg><div class="tip"></div>`;
    const tip = box.lastChild;
    box.onpointerdown = box.onpointermove = e => {
      const r = box.getBoundingClientRect(), x = ((e.clientX - r.left) * W) / r.width;
      let b = 0;
      pts.forEach((_, i) => { if (Math.abs(X(i) - x) < Math.abs(X(b) - x)) b = i; });
      $$('.cb', box).forEach((c, i) => c.setAttribute('fill', i === b ? 'var(--hl)' : 'var(--pf)'));
      tip.textContent = $t`${mLabel(pts[b][0])} : ${n(pts[b][1])} ${unit}`;
      tip.style.left = Math.max(80, Math.min(W - 80, X(b))) + 'px'; tip.style.top = '-22px';
      tip.classList.add('on');
    };
    box.onpointerleave = box.onpointercancel = () => { tip.classList.remove('on'); $$('.cb', box).forEach(c => c.setAttribute('fill', 'var(--pf)')); };
  }
  // Largeurs et hauteurs posées en JavaScript : comme dans l'appli, la politique de sécurité interdit les attributs style
  function fill(root) { K.fill(root); $$('[data-chart]', root).forEach(drawChart); }

  /* ---------- État ---------- */
  const st = { plat: 'instagram', v: 'accueil', f: { youtube: 'all', snapchat: 'all', whatsapp: 'all', netflix: 'all' }, t: { rel: 'notBack', act: 'msg', rank: 'artists', ami: 'top', net: 'notBack', mp: 'people', msp: 'people', wat: 'all', wao: 'n', dct: 'all', nfr: 'series', nfl: '0' }, an: {}, q: '' };
  const PLAT = { instagram: 'Instagram', youtube: 'YouTube', snapchat: 'Snapchat', tiktok: 'TikTok', facebook: 'Facebook', messenger: 'Messenger', whatsapp: 'WhatsApp', netflix: 'Netflix', discord: 'Discord' };
  const NAV = {
    instagram: [['accueil', $t('Accueil'), IC.home], ['relations', $t('Relations'), IC.ppl], ['activite', $t('Activité'), IC.act], ['anecdotes', $t('Anecdotes'), IC.fun]],
    youtube: [['accueil', $t('Accueil'), IC.home], ['rangs', $t('Classements'), IC.note], ['activite', $t('Activité'), IC.act], ['anecdotes', $t('Anecdotes'), IC.fun]],
    snapchat: [['accueil', $t('Accueil'), IC.home], ['amis', $t('Amis'), IC.ppl], ['activite', $t('Activité'), IC.act], ['anecdotes', $t('Anecdotes'), IC.fun]],
    tiktok: [['accueil', $t('Accueil'), IC.home], ['activite', $t('Activité'), IC.act], ['messages', $t('Messages'), IC.msg], ['reseau', $t('Réseau'), IC.ppl]],
    facebook: [['accueil', $t('Accueil'), IC.home], ['activite', $t('Activité'), IC.act], ['amis', $t('Amis'), IC.ppl], ['pub', $t('Publicité'), IC.ads]],
    messenger: [['accueil', $t('Accueil'), IC.home], ['proches', $t('Proches'), IC.ppl], ['rythmes', $t('Rythmes'), IC.clock], ['echanges', $t('Échanges'), IC.msg]],
    whatsapp: [['accueil', $t('Accueil'), IC.home], ['discussions', $t('Discussions'), IC.msg], ['rythmes', $t('Rythmes'), IC.clock], ['anecdotes', $t('Anecdotes'), IC.fun]],
    netflix: [['accueil', $t('Accueil'), IC.home], ['rangs', $t('Classements'), IC.film], ['activite', $t('Activité'), IC.act], ['anecdotes', $t('Anecdotes'), IC.fun]],
    discord: [['accueil', $t('Accueil'), IC.home], ['salons', $t('Salons'), IC.discord], ['activite', $t('Activité'), IC.act], ['anecdotes', $t('Anecdotes'), IC.fun]],
  };
  // Dernière valeur, vraie si le libellé est un nom à flouter
  const FILTERS = { youtube: [['all', $t('Les deux')], ['video', $t('Vidéo')], ['music', $t('Musique')]], snapchat: [['all', $t('Tout')], ['snaps', $t('Snaps')], ['msgs', $t('Messages')]], whatsapp: [['all', $t('Toutes')], ...Object.entries(WA.C).map(([k, c]) => [k, c.t, 1])], netflix: [['all', $t('Tous')], ['c', NX.c.who, 1], ['l', NX.l.who, 1]] };
  const more = (shown, total, what) => (total > shown ? `<p class="hint">${$t`La démo montre ${n(shown)} ${what} sur ${n(total)}.`}</p>` : '');

  /* ---------- Vues ---------- */
  const scVal = p => { const m = st.f.snapchat, s = m !== 'msgs', g = m !== 'snaps'; return [(s ? p[0] : 0) + (g ? p[2] : 0), (s ? p[1] : 0) + (g ? p[3] : 0)]; };
  const scRanks = () => Object.keys(SC.p).map(k => [k, ...scVal(SC.p[k])]).filter(r => r[1] + r[2]).sort((a, b) => b[1] + b[2] - a[1] - a[2]);
  const scMonths = () => { const m = st.f.snapchat; return m === 'all' ? SC.months.snaps.map(([k, v], i) => [k, v + SC.months.msgs[i][1]]) : SC.months[m]; };
  const scUnit = () => ({ all: $t('snaps et messages'), snaps: $t('snaps'), msgs: $t('messages') }[st.f.snapchat]);
  const scRow = ([k, a, b], i) => `<button class="prow rk" data-d="p:${k}"><span class="rkn num">${i + 1}</span><div class="main"><div class="t">${P(NAMES[k])}</div><div class="s">${$t`${n(a + b)} ${scUnit()} · ${n(a)} de toi, ${n(b)} reçus`}</div>${split(a, b)}</div></button>`;
  const rankRow = ([name, k, since], i, max, unit, sub) => `<button class="prow rk" data-d="ent:${esc(name)}"><span class="rkn num">${i + 1}</span><div class="main"><div class="t">${P(name)}</div><div class="s">${sub ? P(sub) + ', ' : ''}${$t`${n(k)} ${unit}, depuis le ${since}`}</div><div class="bar-track"><i data-w="${(100 * k) / max}"></i></div></div></button>`;
  const circle = k => { const [a, b, l, c, s] = IG.p[k]; return `<button class="prow" data-d="p:${k}">${avatar(NAMES[k])}<div class="main"><div class="t">${P(NAMES[k])}</div><div class="s">${$t`${n(a + b)} messages, ${n(l)} likes, ${n(c)} commentaires, ${n(s)} réactions`}</div><div class="bar-track"><i data-w="${IG.score[k]}"></i></div></div><span class="end num">${IG.score[k]}</span></button>`; };
  const offRow = ([s, k, e]) => `<div class="frow"><div class="main"><div class="t">${esc(s)}</div><div class="faint">${Object.entries(e).map(([t, v]) => `${esc(t)} (${n(v)})`).join(', ')}</div></div><div class="end num">${n(k)}</div></div>`;
  const fbRow = k => { const [r, c] = FB.p[k]; return `<button class="prow" data-d="p:${k}">${avatar(NAMES[k])}<div class="main"><div class="t">${P(NAMES[k])}</div><div class="s">${$t`${n(r)} réactions, ${n(c)} commentaires`}</div></div><span class="end num">${n(r + c)}</span></button>`; };
  const msKeys = () => Object.keys(MS.p).sort((a, b) => MS.p[b][0] + MS.p[b][1] - MS.p[a][0] - MS.p[a][1]);
  const msRow = (k, i) => { const [a, b, , , , , , d] = MS.p[k]; return `<button class="prow rk" data-d="p:${k}"><span class="rkn num">${i + 1}</span><div class="main"><div class="t">${P(NAMES[k])}</div><div class="s">${$t`${n(a + b)} messages, dernier le ${d}`}</div>${split(a, b)}</div></button>`; };
  const msLine = (k, s, end) => `<button class="prow" data-d="p:${k}">${avatar(NAMES[k])}<div class="main"><div class="t">${P(NAMES[k])}</div><div class="s">${s}</div></div>${end ? `<span class="end num">${end}</span>` : ''}</button>`;
  const igChange = `<button class="change" data-d="go:relations:rel:partis"><span>${$t`Entre le 3 juin 2026 et le 12 déc. 2026 :`} <b class="plus">${$t`+${IG.plus}</b> nouveaux,`} <b class="minus">${$t`−${IG.minus}</b> partis`}</span></button>`;

  /* WhatsApp : ce qui est affiché, « Toutes » ou une discussion */
  const wx = () => WA.C[st.f.whatsapp] || WA.all, waAll = () => st.f.whatsapp === 'all', dec = x => n(Math.round(10 * x) / 10), pc = (a, b) => $t`${n(Math.round((100 * a) / b))} %`;
  const waName = k => (k === 'me' ? $t('Toi') : P(NAMES[k])), waFace = k => (k === 'me' ? `<span class="pav">${IC.one}</span>` : avatar(NAMES[k])), two = (a, b) => `<span class="two"><span>${a}</span> <span>${b}</span></span>`, mins = m => $t`${m} min`;
  const mo = v => (v >= 1000 ? $t`${n(Math.round(v / 100) / 10)} Go` : $t`${n(v)} Mo`);
  const waLine = (d, i, face, name, sub, end, w) => `<button class="prow rk" data-d="${d}"><span class="rkn num">${i + 1}</span>${face}<div class="main"><div class="t">${name}</div><div class="s">${sub}</div><div class="bar-track"><i data-w="${w}"></i></div></div><span class="end num">${end}</span></button>`;
  const waChats = g => Object.entries(WA.C).filter(([, c]) => g == null || c.g === g).sort((a, b) => b[1].n - a[1].n);
  const waChat = ([k, c], i, L) => waLine('wc:' + k, i, `<span class="pav">${c.g ? IC.ppl : IC.msg}</span>`, P(c.t), two(c.g ? $t('Groupe') : $t('Privée'), pl(c.n, 'message', 'messages')), pc(c.n, WA.all.n), (100 * c.n) / L[0][1].n);
  const waWho = (c, o = 'n') => { const val = { n: x => x[0], mots: x => x[1] / x[0], delai: x => -x[2], init: x => x[3] }[o], end = { n: x => pc(x[0], c.n), mots: x => dec(x[1] / x[0]), delai: x => mins(x[2]), init: x => n(x[3]) }[o], L = Object.entries(c.who).sort((a, b) => val(b[1]) - val(a[1])), top = Math.max(...L.map(([, x]) => Math.abs(val(x))));
    return L.map(([k, x], i) => waLine(k === 'me' ? 'toast:' + $t('La fiche de Camille n\'est pas dans la démo') : 'p:' + k, i, waFace(k), waName(k), o === 'n' ? two(pl(x[0], 'message', 'messages'), $t`${dec(x[1] / x[0])} mots par message`) : pl(x[0], 'message', 'messages'), end(x), (100 * Math.abs(val(x))) / top)); };
  const waMarks = L => `<div class="plist">${L.map(([t, s]) => `<div class="frow"><div class="main"><div class="t">${t}</div><div class="faint">${s}</div></div></div>`).join('')}</div>`;
  /* Discord : salons, serveurs, calendrier du dernier mois */
  const dcList = k => Object.entries(DC.C).filter(([, c]) => !k || c[0] === k).sort((x, y) => y[1][3] - x[1][3]), dcIn = c => (c[2] == null ? (c[0] === 'dm' ? $t('Message privé') : $t('Groupe')) : P(DC.G[c[2]])), dcFace = c => (c[0] === 'dm' ? avatar(c[1]) : `<span class="pav">${c[0] === 'grp' ? IC.ppl : IC.discord}</span>`);
  const dcRow = ([k, c], i, L) => waLine('dc:' + k, i, dcFace(c), P(c[1]), two(dcIn(c), pl(c[3], 'message', 'messages')), pc(c[3], sum(L.map(x => x[1][3]))), (100 * c[3]) / L[0][1][3]);
  const dcSrv = () => DC.G.map((t, i) => { const L = Object.values(DC.C).filter(c => c[2] === i); return [t, sum(L.map(c => c[3])), L.length]; }).sort((a, b) => b[1] - a[1]);
  const dcCal = () => { const max = Math.max(...DC.days), H = LG.date({ weekday: 'long', day: 'numeric', month: 'long' }); return `<div class="cal">${DAYS.map(d => `<span class="cd">${d[0]}</span>`).join('')}<span></span>${Array.from({ length: 31 }, (_, i) => { const v = DC.days[i] || 0, q = v ? Math.min(4, 1 + Math.floor((3.999 * v) / max)) : 0, d = K.cap(H.format(new Date(2026, 11, i + 1))); return v ? `<button data-d="toast:${esc(`${d}, ${pl(v, 'message', 'messages')}`)}" aria-label="${esc(d)}, ${pl(v, 'message', 'messages')}">${i + 1}<i class="q${q}"></i></button>` : `<span class="no">${i + 1}<i class="q0"></i></span>`; }).join('')}</div>`; };
  const dcNote = () => faint($t("Tout vient de ton archive : son avis sur toi d'un côté, son registre de l'autre.")) + sec($t('Pour ses annonceurs')) + kv([[$t`${DC.ads.age[0]} à ${DC.ads.age[1]} ans`, $t("l'âge qu'il te donne")], [DC.ads.lists, $t("listes d'annonceurs où tu figures")]]) + `<div class="words">${DC.ads.gen.map(x => `<span class="word pub">${esc(x)}</span>`).join('')}</div>` + sec($t('Son registre')) + kv([[DC.tel.n, $t('évènements')], [DC.tel.raw, $t('lignes écrites')], [Math.round(DC.tel.n / DC.tel.msgs), $t('évènements par message')]], 'two trio') + hbars(Object.entries(DC.tel.by)) + faint($t`Les dossiers se recopient : ${n(DC.tel.raw - DC.tel.n)} lignes en double, reconnues à leur identifiant et comptées une seule fois.`);
  const nx = () => NX[st.f.netflix], nxWho = p => (st.f.netflix === 'all' ? ` · ${P(NX[p].who)}` : '');
  const nxSpan = (a, b) => (a.slice(-4) === b.slice(-4) ? a.slice(-4) : $t`${a.slice(-4)} à ${b.slice(-4)}`);
  const nxRow = (kind, e, i, max) => `<button class="prow rk" data-d="nf:${kind}:${e.i}"><span class="rkn num">${i + 1}</span><div class="main"><div class="t">${P(e.t)}</div><div class="s">${kind === 's' ? `${pl(e.eps, 'épisode', 'épisodes')} · ${nxSpan(e.first, e.last)}` : e.times > 1 ? $t`vu ${e.times} fois · ${nxSpan(e.seen[e.seen.length - 1][0], e.seen[0][0])}` : $t`le ${e.seen[0][0]}`}</div><div class="bar-track"><i data-w="${(100 * e.min) / max}"></i></div></div><span class="end num">${hm(e.min)}</span></button>`;
  const nxRun = r => `<div class="frow"><div class="main"><div class="t">${P(r[0])}</div><div class="faint">${$t`${pl(r[1], 'épisode', 'épisodes')}, le ${r[3]}, de ${r[4]} à ${r[5]}`}${nxWho(r[6])}</div></div><div class="end num">${hm(r[2])}</div></div>`;

  const VIEWS = {
    instagram: {
      accueil: () => `${hero({ plat: 'instagram', badge: 'Instagram', who: `<span class="pii">${$t`@camille.demo`}</span>`, n: IG.F, sub: $t('abonnés'), per: $t`${n(IG.G)} abonnements · instantané du 12 déc. 2026`, quips: [$t('318 messages en une seule journée.'), $t('Environ un toutes les 5 minutes, nuit comprise.')] })}${igChange}
        ${tiles([tile($t('Mutuels'), IG.mutual, $t('vous vous suivez'), 'go:relations:rel:mutual'), tile($t('Ne te suivent pas en retour'), IG.G - IG.mutual, $t('tu les suis'), 'go:relations:rel:notBack'), tile($t('Tu ne les suis pas'), IG.F - IG.mutual, $t('ils te suivent'), 'go:relations:rel:fans'), tile($t('Demandes en attente'), IG.req, $t('envoyées, sans réponse'), 'toast:' + $t("Cette liste n'est pas dans la démo"))])}
        ${card('', $t('Tes abonnés au fil du temps'), chart('igF', $t('abonnés')) + why($t('Comment lire cette courbe'), $t('Points : compte exact à chacun de tes instantanés. Avant le premier, seul un minimum est connu.')))}
        ${card('', $t('Ton cercle réel'), faint($t("Les personnes avec qui tu interagis le plus, d'après tes messages, likes, commentaires et réactions.")) + `<div class="plist">${Object.keys(IG.p).sort((a, b) => IG.score[b] - IG.score[a]).slice(0, 6).map(circle).join('')}</div>`)}
        <button class="card tile" data-d="go:activite"><span class="l">${$t`Ton activité, tous exports fusionnés`}</span>${kv([[IG.likes, $t('likes donnés')], [IG.comments, $t('commentaires')], [IG.stories, $t('réactions aux stories')], [IG.convs, $t('conversations')], [IG.mine + IG.recv, $t('messages')], [IG.saved, $t('enregistrements')]], 'two')}</button>`,
      relations: () => {
        const [, total, label, L] = IG.lists[st.t.rel], q = norm(st.q), rows = L.filter(r => norm(r[0]).includes(q));
        return `<div class="tools"><label class="search">${IC.search}<input type="search" data-q placeholder="${$t`Filtrer par pseudo`}" aria-label="${$t`Filtrer par pseudo`}" autocomplete="off" autocapitalize="off" spellcheck="false" value="${esc(st.q)}"></label>${chips('rel', Object.entries(IG.lists).map(([k, x]) => [k, x[0], x[1]]), st.t.rel)}</div>
          <div class="listbar"><span>${pl(total, 'compte', 'comptes')}</span><span></span></div><div class="plist lbox">${rows.map(([u, d, k]) => `<button class="prow" data-d="${k ? 'p:' + k : 'acc:' + u + ':' + st.t.rel + ':' + d}">${avatar(u)}<div class="main"><div class="t">${P('@' + u)}</div><div class="s">${label}${d ? ' ' + d : ''}</div></div></button>`).join('') || `<p class="empty">${$t`Personne ici.`}</p>`}</div>${more(L.length, total, $t('comptes'))}`;
      },
      activite: () => {
        const t = st.t.act, tabs = `<div class="seg2">${[['msg', $t('Messages')], ['inter', $t('Interactions')], ['sait', $t("Ce qu'Instagram sait")]].map(([k, l]) => `<button class="${t === k ? 'on' : ''}" aria-pressed="${t === k}" data-d="t:act:${k}">${l}</button>`).join('')}</div>`;
        if (t === 'inter') return `${tabs}${kv([[IG.likes, $t('likes donnés')], [IG.comments, $t('commentaires')], [IG.stories, $t('réactions aux stories')]], 'big3')}${card('', $t('Quand tu es actif'), faint($t("Likes, commentaires, réactions et enregistrements, à l'heure de ton téléphone.")) + heatHTML(IG.inter, $t('interactions')))}${card('', $t('Mois par mois'), chart('igI', $t('interactions')))}`;
        if (t === 'sait') return `${tabs}<p class="lede">${$t`Comment Instagram te range pour choisir ce qu'il te montre.`}</p>${card('', $t("Centres d'intérêt et catégories"), `<div class="words">${IG.topics.map(x => `<span class="word pub">${esc(x)}</span>`).join('')}</div>`)}${card('', $t`${n(IG.nAdv)} annonceurs te ciblent`, faint($t('Liste de clients : la marque a transmis à Meta un fichier où tu figures. Reciblage : ton passage sur son site ou son appli.')) + `<div class="plist">${IG.adv.map(([x, a, b]) => `<div class="prow">${avatar(x)}<div class="main"><div class="t">${esc(x)}</div><div class="status">${a ? `<span class="badge warn">${$t`liste de clients`}</span>` : ''}${b ? `<span class="badge">${$t`reciblage`}</span>` : ''}</div></div></div>`).join('')}</div>` + more(IG.adv.length, IG.nAdv, $t('annonceurs')))}${card('', $t`${n(IG.contacts)} contacts synchronisés`, faint($t('Contacts de ton téléphone transmis à Instagram pour te suggérer des comptes.')))}`;
        return `${tabs}${kv([[IG.mine + IG.recv, $t('messages')], [IG.mine, $t('envoyés par toi')], [IG.convs, $t('conversations')]], 'big3')}
          ${card('', $t('Ton horloge vue par Instagram'), faint($t('Tes messages envoyés, jour par jour et heure par heure.')) + heatHTML(IG.heat, $t('messages')))}${card('', $t('Messages par mois'), chart('igM', $t('messages')))}
          ${card('', $t('Mots les plus fréquents'), `<div class="words">${IG.words.map(([w, v]) => `<button class="word" data-d="search:${esc(w)}">${esc(w)} <b>${n(v)}</b></button>`).join('')}</div>` + faint($t('Appuie sur un mot pour le chercher.')))}`;
      },
    },
    youtube: {
      accueil: () => {
        const m = st.f.youtube, N = m === 'video' ? YT.nV : m === 'music' ? YT.nM : YT.nV + YT.nM, per = YT.Y.map((_, i) => (m === 'video' ? YT.V[i] : m === 'music' ? YT.M[i] : YT.V[i] + YT.M[i])), max = Math.max(...per);
        const T = [];
        if (m !== 'music') T.push(tile($t('Chaîne n° 1'), P(YT.chans[0][0]), $t`${n(YT.chans[0][1])} vidéos`, 'ent:' + YT.chans[0][0]));
        if (m !== 'video') T.push(tile($t('Artiste n° 1'), P(YT.artists[0][0]), $t`${n(YT.artists[0][1])} écoutes`, 'ent:' + YT.artists[0][0]), tile($t('Morceau n° 1'), P(YT.tracks[0][0]), $t`${P(YT.tracks[0][1])}, ${n(YT.tracks[0][2])} écoutes`, 'ent:' + YT.tracks[0][1]));
        if (m === 'all') T.push(tile($t('Vidéo / Musique'), `${n(YT.nV)} <span class="faint">/ ${n(YT.nM)}</span>`, $t`${Math.round((100 * YT.nM) / (YT.nV + YT.nM))} % de musique`, 'go:activite', { vt: 0, w: 1, bar: split(YT.nV, YT.nM, $t`${n(YT.nV)} vidéos, ${n(YT.nM)} écoutes`) }));
        if (m === 'video') T.push(tile($t('Abonnements fantômes‖yt'), YT.never + YT.old, $t`sur ${n(YT.subs)}`, 'go:activite'));
        return `${hero({ plat: 'youtube', badge: { all: $t('YouTube et YouTube Music'), video: 'YouTube', music: 'YouTube Music' }[m], who: P(ME), n: N, sub: { all: $t('visionnages et écoutes'), video: $t('vidéos regardées'), music: $t('écoutes') }[m], per: $t('du 11 avr. 2019 au 14 déc. 2026'), months: byMonth(months(N, 24, m === 'music' ? 23 : 24)),
          quips: m === 'video' ? null : [$t`${n(YT.tracks[0][2])} écoutes pour ton morceau le plus rejoué.`, $t("À ce stade, c'est lui qui te connaît par cœur.")] })}${tiles(T)}
          ${card('', $t('Année par année'), faint($t('Le total de chaque année, et ton n° 1.')) + `<div class="ylist">${YT.Y.map((y, i) => i).reverse().map(i => `<div class="yrow"><span class="yy">${YT.Y[i]}</span><div class="main"><div class="ybar"><i data-w="${(100 * per[i]) / max}"></i></div><div class="s">${$t`n° 1 : ${P((m === 'video' ? YT.tops.video : YT.tops.all)[i])}`}</div></div><span class="end num">${n(per[i])}</span></div>`).join('')}</div>`)}`;
      },
      rangs: () => {
        const m = st.f.youtube, ok = [['artists', $t('Artistes'), 312], ['tracks', $t('Morceaux'), 2140], ['chans', $t('Chaînes'), 1406]].filter(([k]) => (m === 'music' ? k !== 'chans' : m === 'video' ? k === 'chans' : true));
        if (!ok.some(([k]) => k === st.t.rank)) st.t.rank = ok[0][0];
        const k = st.t.rank, L = YT[k], q = norm(st.q), T = k === 'tracks', max = T ? L[0][2] : L[0][1];
        return `<h1 class="ttl">${$t`Chaînes & Artistes`}</h1><p class="lede">${$t`Tes artistes et morceaux, et tes chaînes. Vidéos supprimées et publicités écartées.`}</p>${chips('rank', ok, k)}<label class="search">${IC.search}<input type="search" data-q placeholder="${$t`Filtrer`}" aria-label="${$t`Filtrer la liste`}" autocomplete="off" spellcheck="false" value="${esc(st.q)}"></label>
          <div class="plist ranks lbox">${L.map((r, i) => (norm(r[0] + (T ? r[1] : '')).includes(q) ? (T ? `<button class="prow rk" data-d="ent:${esc(r[1])}"><span class="rkn num">${i + 1}</span><div class="main"><div class="t">${P(r[0])}</div><div class="s">${$t`${P(r[1])}, ${n(r[2])} écoutes, depuis le ${r[3]}`}</div><div class="bar-track"><i data-w="${(100 * r[2]) / max}"></i></div></div></button>` : rankRow(r, i, max, k === 'chans' ? $t('vidéos') : $t('écoutes'))) : '')).join('') || `<p class="empty">${$t`Rien ici.`}</p>`}</div>${more(L.length, ok.find(x => x[0] === k)[2], { artists: $t('artistes'), tracks: $t('morceaux'), chans: $t('chaînes') }[k])}`;
      },
      activite: () => {
        const m = st.f.youtube, h = m === 'video' ? YT.hV : m === 'music' ? YT.hM : YT.hV.map((v, i) => v + YT.hM[i]);
        return `<h1 class="ttl">${$t`Activité`}</h1><p class="lede">${$t`Tes vidéos et tes écoutes au fil des années et des heures, tes boucles, tes abonnements et tes recherches.`}</p>
          ${card('', $t('Année par année'), hbars(YT.Y.map((y, i) => [y, m === 'video' ? YT.V[i] : m === 'music' ? YT.M[i] : [YT.V[i], YT.M[i]]])) + (m === 'all' ? `<div class="legend"><span class="lv">${$t`Vidéo`}</span><span class="lm">${$t`Musique`}</span></div>` : ''))}
          ${card('', $t('Ton horloge'), faint($t('Sur 24 heures (heure du téléphone) : tes habitudes de jour et de nuit.')) + hoursHTML(h))}
          ${m !== 'video' ? card('', $t("Phases d'obsession"), faint($t('Un même morceau lancé au moins 10 fois en 7 jours.')) + `<div class="plist">${YT.obs.map(o => `<div class="frow"><div class="main"><div class="t">${P($t`« ${o[0]} »`)}</div><div class="faint">${$t`${P(o[1])}, du ${o[2]} au ${o[3]}, ${o[5]} % de tes écoutes ces jours-là`}</div></div><div class="end num">${o[4]}×</div></div>`).join('')}</div>`) : ''}
          ${m !== 'music' ? card('', $t('Abonnements fantômes‖yt'), faint($t`Chaînes de tes ${n(YT.subs)} abonnements jamais regardées, ou plus regardées depuis plus d'un an.`) + kv([[YT.never, $t('jamais regardées')], [YT.old, $t('plus depuis un an')], [YT.subs - YT.never, $t('regardées au moins une fois')]]) + `<div class="plist">${YT.ghosts.map(g => `<div class="frow"><div class="main"><div class="t">${P(g[0])}</div><div class="faint">${g[1]}</div></div></div>`).join('')}</div>`) : ''}
          ${card('', $t('Tes recherches'), faint($t`${n(YT.nSearch)} recherches, dont ${n(YT.nDist)} différentes.`) + `<div class="plist">${YT.search.map(([q, k]) => `<button class="frow" data-d="search:${esc(q)}"><div class="main"><div class="t pii">${esc(q)}</div></div><div class="end num">${k}×</div></button>`).join('')}</div>`)}`;
      },
    },
    snapchat: {
      accueil: () => {
        const m = st.f.snapchat, N = (m !== 'msgs' ? SC.sS + SC.sR : 0) + (m !== 'snaps' ? SC.mS + SC.mR : 0), R = scRanks();
        return `${hero({ plat: 'snapchat', badge: 'Snapchat', who: P(ME), n: N, sub: $t`${scUnit()} échangés`, per: $t('du 4 janv. 2025 au 18 déc. 2026'), months: byMonth(scMonths()), quips: [$t('Ta plus longue série : 211 jours de suite.'), $t('Beaucoup de bonnes résolutions ont tenu moins longtemps.')] })}
          <button class="change" data-d="go:amis"><span>${$t`Entre le 9 août 2026 et le 18 déc. 2026 :`} <b class="plus">${$t`+${SC.plus}</b> amis,`} <b class="minus">−${SC.minus}</b></span></button>
          ${tiles([tile($t('Ami n° 1'), P(NAMES[R[0][0]]), `${n(R[0][1] + R[0][2])} ${scUnit()}`, 'p:' + R[0][0], { bar: split(R[0][1], R[0][2]) }), tile($t('Plus longue série'), unitOf(SC.p.jade[6], $t('jours')), $t`avec ${P('Jade')} · en cours`, 'go:amis:ami:series', { vt: 0 }),
            m !== 'snaps' ? tile($t('Messages envoyés / reçus'), `${n(SC.mS)} <span class="faint">/ ${n(SC.mR)}</span>`, $t`${Math.round((100 * SC.mS) / (SC.mS + SC.mR))} % venus de toi`, 'go:activite', { vt: 0, w: 1, bar: split(SC.mS, SC.mR) }) : tile($t('Snaps reçus'), SC.sR, $t`+ ${n(SC.sS)} envoyés retrouvés`, 'go:activite'),
            tile($t('Amis'), SC.friends, $t('liste du 18 déc. 2026'), 'go:amis'), tile($t('Souvenirs'), SC.mem, $t('depuis le 4 sept. 2018'), 'toast:' + $t('Les Souvenirs ne sont pas dans la démo')), tile($t('Score Snap'), SC.score, $t("d'après ton export"), 'go:activite')])}
          ${card('', $t('Tes meilleurs amis'), faint($t("Échangés dans tes conversations à deux. En violet ce qui vient de toi, en vert ce qui vient de l'autre.")) + `<div class="plist">${R.slice(0, 5).map(scRow).join('')}</div>`)}`;
      },
      amis: () => {
        const t = st.t.ami, ser = Object.keys(SC.p).filter(k => SC.p[k][6]), nb = ['karim'];
        let h = '';
        if (t === 'series') {
          const row = (k, on) => { const p = SC.p[k], s = !on ? $t`du ${p[8]} au ${p[9]}` : p[7] >= p[6] ? `${$t`depuis le ${p[8]},`} <b class="lit">${$t`son record`}</b>` : $t`depuis le ${p[8]}, record : ${p[6]} jours`; return `<button class="prow" data-d="p:${k}"><span class="pav fl${on ? '' : ' off'}">${IC.flame}</span><div class="main"><div class="t">${P(NAMES[k])}</div><div class="s">${s}</div></div><span class="end num">${$t`${on ? p[7] : p[6]} j`}</span></button>`; };
          h = sec($t('En cours')) + `<div class="plist lbox">${ser.filter(k => SC.p[k][7]).map(k => row(k, 1)).join('')}</div>` + sec($t('Terminées')) + `<div class="plist lbox">${ser.filter(k => !SC.p[k][7]).map(k => row(k, 0)).join('')}</div>`;
        } else if (t === 'retour') h = sec($t('Aucune trace de réponse de ta part')) + faint($t("Snapchat ne garde presque aucun snap envoyé : tu as pu leur répondre par snap sans que ça apparaisse ici.")) + `<div class="plist lbox">${nb.map(k => `<button class="prow" data-d="p:${k}">${avatar(NAMES[k])}<div class="main"><div class="t">${P(NAMES[k])}</div><div class="s">${$t`${n(SC.p[k][1])} snaps reçus, ${n(SC.p[k][3])} messages reçus`}</div></div></button>`).join('')}</div>`;
        else h = `<div class="plist ranks lbox">${scRanks().map(scRow).join('')}</div>${more(scRanks().length, SC.friends, $t('amis'))}`;
        return `<h1 class="ttl">${$t`Amis`}</h1><p class="lede">${{ top: $t('Du plus au moins, dans tes conversations à deux.'), series: $t("Jours de suite avec au moins un échange, snap ou message. La journée bascule à 4 h."), retour: $t("Au moins 5 snaps d'un seul côté.") }[t]}</p>${chips('ami', [['top', $t('Meilleurs amis'), SC.friends], ['series', $t('Séries'), ser.length], ['retour', $t('Sans retour'), nb.length]], t)}${h}`;
      },
      activite: () => {
        const m = st.f.snapchat, h = m === 'all' ? SC.hours.snaps.map((v, i) => v + SC.hours.msgs[i]) : SC.hours[m];
        return `<h1 class="ttl">${$t`Activité`}</h1><p class="lede">${$t`Tes snaps et tes messages au fil des mois et des heures, et ce que Snapchat sait de toi.`}</p>
          ${card('', $t('Mois par mois'), chart('scM', scUnit()))}${card('', $t('Ton horloge'), faint($t('Sur 24 heures (heure du téléphone).')) + hoursHTML(h))}
          ${card('', $t('Tes snaps'), kv([[SC.sR, $t('reçus')], [SC.sS, $t('envoyés retrouvés')], ['31 %', $t('de vidéos')]]) + why($t('Pourquoi « envoyés retrouvés »'), $t("Snapchat exporte tous les snaps reçus, mais presque aucun de ceux que tu envoies : « envoyés retrouvés » n'est qu'un minimum.")))}
          ${card('', $t('Ce que Snapchat sait de toi'), kv([[2017 + '', $t('compte créé le 12 juin 2017')], [SC.score, $t('Score Snap')], [SC.friends, $t('amis')]]) + sec($t("Centres d'intérêt qu'il t'attribue")) + `<div class="words">${SC.interests.map(x => `<span class="word pub">${esc(x)}</span>`).join('')}</div>`)}`;
      },
    },
    tiktok: {
      accueil: () => `${hero({ plat: 'tiktok', badge: 'TikTok', who: P(ME), n: TT.nW, sub: $t('vidéos ouvertes'), per: $t('historique de visionnage du 28 sept. 2026 au 18 déc. 2026'), note: $t("TikTok note chaque vidéo qui s'affiche, même un swipe d'une seconde : c'est un nombre de vidéos, pas un temps regardé."),
          quips: [$t('412 vidéos dans ta plus longue session.'), $t('« Allez, la dernière » est une notion assez souple.')] })}
        ${tiles([tile($t('Sessions de visionnage'), TT.sessions, $t`${TT.per} vidéos par session en médiane`, 'go:activite'), tile($t("J'aime donnés"), TT.likes, $t('depuis le 8 févr. 2021'), 'go:activite'), tile($t('Abonnés'), TT.F, $t`dont ${TT.mutual} mutuels`, 'go:reseau:net:mutual'), tile($t('Abonnements'), TT.G, $t`${TT.G - TT.mutual} sans retour`, 'go:reseau:net:notBack'), tile($t("J'aime reçus"), TT.likesIn, $t('sur tes publications'), 'go:activite'), tile($t('Activité hors TikTok'), nOff, $t`${TT.off.length} sources extérieures`, 'go:activite')])}
        ${card('', $t("Depuis l'inscription"), faint($t('Compteurs tenus par TikTok depuis la création du compte : ils couvrent bien plus que les listes détaillées de l\'export.')) + kv([[TT.ended, $t("vidéos vues jusqu'au bout")], [TT.comments, $t('commentaires')]]))}
        ${card('', $t('Ton horloge TikTok'), faint($t('Tes vidéos ouvertes, heure du téléphone.')) + hoursHTML(TT.hours))}`,
      activite: () => `<h1 class="ttl">${$t`Activité`}</h1><p class="lede">${$t`Ce que tu fais sur TikTok, et ce que d'autres applis et sites envoient à TikTok.`}</p>
        ${card('', $t('Visionnage'), `<p class="tt-bounds">${$t`Historique de visionnage du 28 sept. 2026 au 18 déc. 2026`}</p>` + kv([[TT.nW, $t('vidéos ouvertes')], [TT.sessions, $t('sessions')], [TT.per, $t('vidéos par session (médiane)')]]) + sec($t('Taille des sessions')) + hbars(TT.sizes) + sec($t('Tes plus longues sessions')) + `<div class="plist">${TT.top.map(s => `<div class="frow"><div class="main"><div class="t">${s[0]}</div><div class="faint">${$t`de ${s[1]} à ${s[2]}, entre la première et la dernière vidéo`}</div></div><div class="end num">${$t`${s[3]} vidéos`}</div></div>`).join('')}</div>`)}
        ${card('', $t("J'aime et favoris"), kv([[TT.likes, $t("j'aime donnés")], [TT.favs, $t('vidéos en favoris')], [TT.comments, $t('commentaires')]]) + sec($t("J'aime, mois par mois")) + chart('ttL', $t("j'aime")))}
        ${card('', $t('Jour × heure'), heatHTML(TT.heat, $t('vidéos')))}
        ${card('', $t('Activité hors TikTok'), faint($t("Des applis, sites et annonceurs partenaires envoient à TikTok ce que tu fais chez eux, même quand tu n'es pas sur TikTok.")) + kv([[nOff, $t('événements reçus par TikTok')], [TT.off.length, $t('sources extérieures')], [TT.types.length, $t("types d'événement")]]) + sec($t('Qui envoie le plus')) + `<div class="plist">${TT.off.map(offRow).join('')}</div>` + sec($t("Types d'événement")) + hbars(TT.types))}`,
      messages: () => {
        const t = st.t.mp, R = Object.keys(TT.p).map(k => [k, ...TT.p[k]]).sort((a, b) => b[1] + b[2] + b[3] + b[4] - a[1] - a[2] - a[3] - a[4]);
        const L = t === 'people' ? R.map((r, i) => `<button class="prow rk" data-d="p:${r[0]}"><span class="rkn num">${i + 1}</span><div class="main"><div class="t">${P(at(r[0]))}</div><div class="s">${$t`${n(r[1] + r[2])} écrits, ${n(r[3] + r[4])} vidéos`}</div>${split(r[1] + r[3], r[2] + r[4])}</div></button>`)
          : R.map(r => `<button class="prow" data-d="p:${r[0]}">${avatar(r[0])}<div class="main"><div class="t">${P(at(r[0]))}</div><div class="s">${$t`${r[5]} de ses ${n(r[4])} vidéos envoyées, ${r[6]} après réception`}</div></div><span class="end num">${r[5]}</span></button>`);
        return `<h1 class="ttl">${$t`Messages`}</h1><p class="lede">${$t`Tes discussions, et les vidéos qu'on s'y envoie.`}</p><div class="card">${kv([[sum(TT.T), $t('messages écrits')], [sum(TT.V), $t('vidéos TikTok partagées')], [R.length, $t('personnes')]])}<div class="bal">${balrow($t('Écrits'), TT.T[0], TT.T[1])}${balrow($t('Vidéos'), TT.V[0], TT.V[1])}</div></div>
          <button class="change" data-d="t:mp:back"><span>${$t`Vidéos reçues en message qui ont fini dans tes j'aime ou favoris : <b>${n(TT.back)}</b> sur ${n(TT.V[1])} (dont ${n(TT.after)} après réception).`}</span></button><p class="lede">${$t`En violet ce qui vient de toi, en vert ce qui vient de l'autre.`}</p>${chips('mp', [['people', $t('Personnes'), R.length], ['back', $t('Vidéos aimées'), R.length]], t)}<div class="plist ranks lbox">${L.join('')}</div>`;
      },
      reseau: () => {
        const D = { mutual: [$t('Mutuels'), TT.mutual, $t("Vous vous suivez l'un l'autre."), $t('tu le suis depuis le'), Object.keys(TT.p).map((k, i) => [at(k), tr(['3 mars 2022', '19 mai 2022', '7 sept. 2021', '24 janv. 2024', '30 juin 2024', '11 oct. 2025'])[i], k])], notBack: [$t('Sans retour'), TT.G - TT.mutual, $t('Tu les suis, ils ne te suivent pas.'), $t('suivi depuis le'), tr([['chats_en_retard', '2 déc. 2026'], ['pates_en_90_secondes', '14 nov. 2026'], ['guitare_facile', '30 août 2026'], ['le_bricoleur_du_soir', '12 mai 2026'], ['histoires_de_trains', '25 janv. 2026']]).map(([u, d]) => [at(u), d])], fans: [$t('Non suivis'), TT.F - TT.mutual, $t('Ils te suivent, tu ne les suis pas.'), $t('abonné depuis le'), tr([['user_mystere', '9 déc. 2026'], ['danse_du_lundi', '1 nov. 2026'], ['recettes_volantes', '17 juil. 2026']]).map(([u, d]) => [at(u), d])] };
        const [, total, lede, label, L] = D[st.t.net];
        return `<h1 class="ttl">${$t`Réseau`}</h1><p class="lede tight">${$t`${n(TT.F)} abonnés et ${n(TT.G)} abonnements dans la liste du 18 déc. 2026.`}</p><p class="lede">${lede}</p>${chips('net', Object.entries(D).map(([k, x]) => [k, x[0], x[1]]), st.t.net)}<div class="plist lbox">${L.map(([u, d, k]) => `<button class="prow" data-d="${k ? 'p:' + k : 'acc:' + u + ':' + st.t.net + ':' + d}">${avatar(u)}<div class="main"><div class="t">${P('@' + u)}</div><div class="s">${label} ${d}</div></div></button>`).join('')}</div>${more(L.length, total, $t('comptes'))}`;
      },
    },
    facebook: {
      accueil: () => `${hero({ plat: 'facebook', badge: 'Facebook', who: `<span class="faint">${$t`inscription le 9 oct. 2016`}</span>`, n: FB.react, sub: $t('réactions données'), per: $t('du 11 oct. 2016 au 18 déc. 2026'), months: byMonth(FB.months), quips: [$t`${n(fbOff)} événements envoyés à Facebook par ${n(FB.off.length)} applis et sites.`, $t("Aucun n'a eu besoin que tu ouvres Facebook.")] })}
        ${tiles([tile($t('Amis'), FB.friends, $t('liste du 19 déc. 2026'), 'go:amis'), tile($t('Commentaires'), FB.comments, $t('depuis le 2 nov. 2016'), 'go:activite'), tile($t('Annonceurs'), FB.nAdv, $t('ont tes informations'), 'go:pub'), tile($t('Activité hors Facebook'), fbOff, $t`${FB.off.length} sources extérieures`, 'go:pub')])}
        ${card('', $t('Avec qui tu interagis'), faint($t("Tes réactions et commentaires, quand Facebook dit à qui ils s'adressent. Les messages sont à part, dans Messenger.")) + `<div class="plist">${Object.keys(FB.p).slice(0, 5).map(fbRow).join('')}</div>`)}${card('', $t('Ton horloge Facebook'), faint($t('Réactions et commentaires, heure du téléphone.')) + hoursHTML(FB.hours))}`,
      activite: () => `<h1 class="ttl">${$t`Activité`}</h1><p class="lede">${$t`Ce que tu fais sur Facebook, liste par liste.`}</p>${card('', $t('Réactions'), hbars(FB.codes) + sec($t('Mois par mois')) + chart('fbR', $t('réactions')))}
        ${card('', $t('Tes commentaires'), faint($t`${n(FB.comments)} commentaires depuis le 2 nov. 2016.`) + `<div class="plist">${MSG.filter(m => m[0] === 'facebook').map(m => `<div class="frow"><div class="main"><div class="t pii">${esc(m[4])}</div><div class="faint">${$t`${m[3]}, chez ${P(NAMES[m[1]])}`}</div></div></div>`).join('')}</div>`)}
        ${card('', $t('Marketplace'), faint($t("Le nom de l'article et la date, rien d'autre.")) + `<div class="plist">${FB.market.map(m => `<div class="frow"><div class="main"><div class="t">${P(m[0])}</div><div class="faint">${m[1]}, ${m[2]}</div></div></div>`).join('')}</div>`)}${card('', $t('Tes recherches'), kv([[FB.searches, $t('recherches')], [FB.dist, $t('différentes')], [FB.posts, $t('publications')]]))}`,
      amis: () => `<h1 class="ttl">${$t`Amis`}</h1><p class="lede">${$t`Tes amis, et ce qui a changé d'un export à l'autre.`}</p><button class="change" data-d="toast:${esc($t("La liste des arrivées et des départs n'est pas dans la démo"))}"><span>${$t`Entre le 2 juin 2026 et le 19 déc. 2026 :`} <b class="plus">${$t`+${FB.plus}</b> amis,`} <b class="minus">−${FB.minus}</b></span></button>${kv([[FB.friends, $t('amis')], [FB.silent, $t('sans interaction de ta part')]])}
        <div class="plist lbox">${Object.keys(FB.p).map(k => `<button class="prow" data-d="p:${k}">${avatar(NAMES[k])}<div class="main"><div class="t">${P(NAMES[k])}</div><div class="s">${$t`depuis le ${FB.p[k][2]}`}</div></div></button>`).join('')}</div>${more(Object.keys(FB.p).length, FB.friends, $t('amis'))}`,
      pub: () => `<h1 class="ttl">${$t`Publicité`}</h1><p class="lede">${$t`Les annonceurs qui ont tes informations, et ce que d'autres applis et sites racontent à Facebook.`}</p>${card('', $t`${n(FB.nAdv)} annonceurs ont tes informations`, `<div class="plist">${FB.adv.map(([x, w]) => `<div class="prow">${avatar(x)}<div class="main"><div class="t">${esc(x)}</div><div class="s">${w}</div></div></div>`).join('')}</div>`)}
        ${card('', $t("Tes centres d'intérêt, selon Facebook"), `<div class="words">${FB.topics.map(x => `<span class="word pub">${esc(x)}</span>`).join('')}</div>`)}${card('', $t('Activité hors Facebook'), faint($t("Des applis, des sites et des magasins envoient à Meta ce que tu fais chez eux, même quand tu n'es pas sur Facebook.")) + kv([[fbOff, $t('évènements reçus')], [FB.off.length, $t('sources extérieures')], [FB.types.length, $t("types d'évènement")]]) + `<div class="plist">${FB.off.map(offRow).join('')}</div>` + sec($t("Types d'évènement")) + hbars(FB.types))}`,
    },
    messenger: {
      accueil: () => `${hero({ plat: 'messenger', badge: 'Messenger', who: P(ME), n: MS.n, sub: $t('messages échangés'), per: $t('du 14 janv. 2017 au 17 déc. 2026'), months: byMonth(MS.months), quips: [$t('411 messages en une seule journée.'), $t('Environ un toutes les 4 minutes, nuit comprise.')] })}
        ${tiles([tile($t('Messages envoyés'), MS.me, $t`${n(MS.th)} reçus`, 'go:proches', { bar: split(MS.me, MS.th) }), tile($t('Groupes'), MS.g.length, $t`${n(MS.gN)} messages`, 'go:proches:msp:groups'), tile($t('Appels'), MS.calls, $t`${Math.floor(MS.min / 60)} h ${String(MS.min % 60).padStart(2, '0')} au total`, 'go:echanges'), tile($t('Réactions'), MS.given, $t`${n(MS.got)} reçues`, 'go:echanges')])}
        ${card('', $t('À deux ou en groupe'), `<div class="bal">${balrow($t('À deux'), MS.me - MS.gMe, MS.th - MS.gN + MS.gMe)}${balrow($t('En groupe'), MS.gMe, MS.gN - MS.gMe)}</div>` + faint($t('Violet : toi ; vert : les autres.')))}${card('', $t('Tes proches'), `<div class="plist">${msKeys().slice(0, 4).map(msRow).join('')}</div>`)}${card('', $t('Ton horloge Messenger'), faint($t('Tes messages envoyés, heure du téléphone.')) + hoursHTML(MS.hours))}`,
      proches: () => {
        const t = st.t.msp, D = { people: [$t('Personnes'), msKeys().length, $t("En violet ce qui vient de toi, en vert ce qui vient de l'autre.")], groups: [$t('Groupes'), MS.g.length, $t('Tes discussions de groupe.')], quiet: [$t('Perdus de vue'), MS.quiet.length, $t("Beaucoup de messages, puis plus rien depuis un an.")] };
        const L = t === 'groups' ? MS.g.map(g => `<div class="prow"><span class="pav">${IC.ppl}</span><div class="main"><div class="t">${P(g[0])}</div><div class="s">${$t`${n(g[2])} messages, dont ${n(g[3])} de toi, le plus bavard : ${P(g[4])}`}</div></div></div>`) : t === 'quiet' ? MS.quiet.map(k => msLine(k, $t`${n(MS.p[k][0] + MS.p[k][1])} messages, dernier le ${MS.p[k][7]}`)) : msKeys().map(msRow);
        return `<h1 class="ttl">${$t`Proches`}</h1><p class="lede">${D[t][2]}</p>${chips('msp', Object.entries(D).map(([k, x]) => [k, x[0], x[1]]), t)}<div class="plist ranks lbox">${L.join('')}</div>`;
      },
      rythmes: () => `<h1 class="ttl">${$t`Rythmes`}</h1><p class="lede">${$t`Quand tu écris, quand ça s'accélère, et quand plus personne n'écrit.`}</p>${card('', $t('Mois par mois'), chart('msM', $t('messages')) + faint($t`Journée record : ${LG.low(MS.best[0])}, ${n(MS.best[1])} messages.`))}${card('', $t('Jour × heure'), heatHTML(MS.H, $t('messages')))}
        ${card('', $t('Les plus longs silences'), `<div class="plist">${['hugo', 'sacha', 'malo', 'nora'].map(k => msLine(k, $t('entre deux messages'), MS.p[k][6])).join('')}</div>`)}${card('', $t('Délais de réponse'), `<div class="plist">${msKeys().slice(0, 4).map(k => msLine(k, $t`toi : ${MS.p[k][4]}, l'autre : ${MS.p[k][5]}`)).join('')}</div>`)}`,
      echanges: () => `<h1 class="ttl">${$t`Échanges`}</h1><p class="lede">${$t`Écrits, vocaux, appels, réactions.`}</p>${card('', $t('Formats'), hbars(MS.formats))}${card('', $t('Appels'), kv([[MS.calls, $t('appels')], [MS.missed, $t('manqués')]]) + `<div class="plist">${Object.keys(MS.p).filter(k => MS.p[k][2]).sort((a, b) => MS.p[b][3] - MS.p[a][3]).slice(0, 4).map(k => msLine(k, $t`${n(MS.p[k][2])} appels`, $t`${n(MS.p[k][3])} min`)).join('')}</div>`)}
        ${card('', $t('Réactions'), kv([[MS.given, $t('données')], [MS.got, $t('reçues')]]) + sec($t('Les tiennes')) + `<div class="words">${MS.emo.map(([e, v]) => `<span class="word pub">${e} <b>${n(v)}</b></span>`).join('')}</div>`)}`,
    },
    whatsapp: {
      accueil: () => {
        const g = wx(), all = waAll(), med = sum(g.med), th = g.n - g.me, L = g.med.map((v, i) => [WA.KIND[i], v]).filter(x => x[1]).sort((a, b) => b[1] - a[1]), W = g.size && g.size.map((v, i) => [WA.KIND[i], v]).filter(x => x[1]).sort((a, b) => b[1] - a[1]);
        return `${hero({ plat: 'whatsapp', badge: all ? 'WhatsApp' : g.g ? $t('Groupe') : $t('Privée'), who: all ? P(ME) : P(g.t), n: g.n, sub: $t('messages'), per: $t`du ${g.from} au ${g.to}`, months: byMonth(g.months), quips: all || sum(g.ed) >= 100 ? [$t`${n(sum(g.ed))} messages modifiés après envoi.`, $t('Le premier jet manquait de recul.')] : null })}
          ${tiles([all ? tile($t('Messages envoyés'), g.me, $t`${n(th)} reçus`, 'go:rythmes', { w: 1, bar: split(g.me, th) }) : tile($t('Ta part'), pc(g.me, g.n), $t`${n(g.me)} messages sur ${n(g.n)}`, 'go:discussions', { vt: 0, w: 1, bar: split(g.me, th) }),
            ...(all ? [tile($t('Privées'), waChats(0).length, $t`${n(sum(waChats(0).map(x => x[1].n)))} messages`, 'go:discussions:wat:priv'), tile($t('Groupes'), waChats(1).length, $t`${n(sum(waChats(1).map(x => x[1].n)))} messages`, 'go:discussions:wat:grp')] : []),
            tile($t('Mots par message'), dec(g.words[0] / g.me), $t`${dec(g.words[1] / th)} en face`, 'go:discussions', { vt: 0 }), tile($t('Plus longue série'), unitOf(g.streak[0], $t('jours')), $t`depuis le ${g.streak[1]}`, 'go:rythmes', { vt: 0 })])}
          ${all ? card('', $t('Tes discussions'), faint($t("Part de chacune dans tes messages. Appuie sur une ligne pour sa fiche ; en haut de l'écran, choisis-en une pour n'afficher qu'elle.")) + `<div class="plist ranks wr">${waChats().map(waChat).join('')}</div>`) : card('', g.g ? $t('Les plus bavards') : $t('Qui écrit le plus'), faint($t('Part de chacun dans les messages de la discussion.')) + `<div class="plist ranks wr">${waWho(g).join('')}</div>`)}
          ${card('', $t('Médias'), faint($t("Comptés d'après la discussion et le sommaire du ZIP. Miroir n'en a ouvert aucun.")) + hbars(L) + (g.med[5] ? faint($t`${n(g.med[5])} médias omis : exporté « sans médias », WhatsApp dit qu'il y en avait un, pas lequel.`) : '') + (W ? sec($t('Leur poids dans le ZIP')) + hbars(W, mo) + faint($t`${mo(sum(g.size))} en tout.` + (sum(g.size) >= 100 ? ' ' + $t('Un téléphone plein commence souvent ici.') : '')) : ''))}
          ${card('', $t('Supprimés, modifiés'), kv([[sum(g.ret), $t('messages supprimés')], [sum(g.ed), $t('messages modifiés')], ...(g.missed ? [[g.missed, g.missed > 1 ? $t('appels manqués') : $t('appel manqué')]] : [])]) + `<div class="bal">${balrow($t('Supprimés'), ...g.ret)}${balrow($t('Modifiés'), ...g.ed)}</div>` + faint($t('Violet : toi ; vert : les autres.')))}`;
      },
      discussions: () => {
        const g = wx();
        if (!waAll()) return `<h1 class="ttl">${$t`Participants`}</h1><p class="lede">${$t`${n(Object.keys(g.who).length)} personnes ont écrit dans ${P(g.t)}.`}</p>${chips('wao', [['n', $t('Messages')], ['mots', $t('Mots par message')], ['delai', $t('Rapidité')], ['init', $t('Relances')]], st.t.wao)}<div class="plist ranks lbox wr">${waWho(g, st.t.wao).join('')}</div>`;
        const t = st.t.wat, people = Object.entries(WA.P).sort((a, b) => b[1].n - a[1].n), D = { all: [$t('Toutes'), waChats(), $t('Groupes et discussions privées, de la plus fournie à la plus calme.')], grp: [$t('Groupes'), waChats(1), $t('Tes groupes, du plus bruyant au plus calme.')], priv: [$t('Privées'), waChats(0), $t('Tes discussions à deux.')], gens: [$t('Personnes'), people, $t('Chaque personne, toutes discussions réunies.')] };
        return `<h1 class="ttl">${$t`Discussions`}</h1><p class="lede">${D[t][2]}</p>${chips('wat', Object.entries(D).map(([k, x]) => [k, x[0], x[1].length]), t)}<div class="plist ranks lbox wr">${t === 'gens' ? people.map(([k, o], i) => waLine('p:' + k, i, avatar(NAMES[k]), P(NAMES[k]), two($t`${dec(o.w / o.n)} mots par message`, pl(o.in.length, 'discussion', 'discussions')), n(o.n), (100 * o.n) / people[0][1].n)).join('') : D[t][1].map(waChat).join('')}</div>`;
      },
      rythmes: () => {
        const g = wx(), all = waAll(), tot = sum(g.init);
        return `<h1 class="ttl">${$t`Rythmes`}</h1><p class="lede">${$t`Quand ça écrit, qui répond, et qui reprend la parole le premier.`}</p>${card('', $t('Mois par mois'), chart('waM', $t('messages')) + faint($t`Journée record : ${LG.low(g.best[0])}, ${n(g.best[1])} messages.`))}
          ${card('', $t('Horloge'), hoursHTML(g.hours, $t('des messages')) + sec($t('Jour × heure')) + heatHTML(g.H, $t('messages')))}
          ${card('', $t('Délais de réponse'), all ? kv([[mins(WA.priv[0]), $t('toi, une fois sur deux')], [mins(WA.priv[1]), $t('en face')]], 'two') + faint($t('Dans tes discussions privées.')) + waMarks(waChats(0).map(([k, c]) => [P(c.t), $t`toi : ${mins(c.who.me[2])} · l'autre : ${mins(c.who[k][2])}`])) : faint($t('Du plus rapide au plus posé, en délai médian.')) + `<div class="plist">${Object.entries(g.who).sort((a, b) => a[1][2] - b[1][2]).map(([k, x]) => `<div class="frow"><div class="main"><div class="t">${waName(k)}</div></div><div class="end num">${mins(x[2])}</div></div>`).join('')}</div>`)}
          ${card('', $t('Qui relance'), faint($t`Le premier message après au moins huit heures sans un mot : ${n(tot)} relances, dont ${n(g.init[0])} de toi.`) + `<div class="plist">${all ? waChats().map(([, c]) => `<div class="frow"><div class="main"><div class="t">${P(c.t)}</div>${split(...c.init)}</div><div class="end num">${n(c.init[0])} / ${n(c.init[1])}</div></div>`).join('') : Object.entries(g.who).sort((a, b) => b[1][3] - a[1][3]).map(([k, x]) => `<div class="frow"><div class="main"><div class="t">${waName(k)}</div><div class="faint">${$t`${pc(x[3], tot)} des relances`}</div></div><div class="end num">${n(x[3])}</div></div>`).join('')}</div>`)}`;
      },
    },
    discord: {
      accueil: () => `${hero({ plat: 'discord', badge: 'Discord', who: `<span class="pii">${$t`@camille.demo`}</span>`, n: DC.n, sub: $t('messages envoyés'), per: $t`du ${DC.from} au ${DC.to}`, note: $t("Tes messages seulement : Discord n'exporte pas ceux des autres."), months: byMonth(DC.months), quips: [$t`${n(DC.tel.n)} évènements notés pour ${n(DC.tel.msgs)} messages, sur la même période.`, $t`${n(Math.round(DC.tel.n / DC.tel.msgs))} lignes de greffe par message. Tu écris, Discord aussi.`] })}
        ${tiles([tile($t('Serveurs'), DC.G.length + DC.mute.length, $t`dont ${n(DC.mute.length)} silencieux`, 'go:salons:dct:srv', { w: 1 }), tile($t('Amis'), DC.friends, $t('dans ta liste'), 'go:salons:dct:dm'), tile($t('En vocal'), hm(DC.tel.sec), $t`au plus long : ${hm(DC.tel.long)}`, 'go:activite', { vt: 0 }), tile($t('Appels lancés'), DC.tel.voc[2][1], $t`${n(DC.tel.voc[4][1])} manqués`, 'go:activite'), tile($t('Ouvertures'), DC.tel.app, $t`${dec(DC.tel.app / DC.tel.active)} par jour d'activité`, 'go:activite'), tile($t('Compte créé'), DC.since, $t`${n(8)} ans d'ancienneté`, 'toast:' + $t('La date est écrite dans le numéro du compte')), tile($t('Plus longue série'), unitOf(DC.streak[0], $t('jours')), $t`depuis le ${DC.streak[1]}`, 'go:activite', { vt: 0 })])}
        ${card('', $t`${n(Math.round(DC.tel.n / DC.tel.msgs))} évènements par message`, faint($t`Du ${DC.tel.from} au ${DC.tel.to}, ce que tu as écrit et ce que Discord a noté pendant ce temps.`) + hbars([[$t('Tes messages'), DC.tel.msgs], [$t('Évènements notés'), DC.tel.n]]) + faint($t`${mo(DC.tel.size)} de télémétrie dans ton archive, lus ligne par ligne. Il n'en reste ici que des comptes.`))}
        ${card('', $t('Tes salons'), faint($t('Là où partent tes messages, tout confondu. Appuie sur une ligne pour sa fiche.')) + `<div class="plist ranks wr">${dcList().slice(0, 5).map((x, i, L) => dcRow(x, i, dcList())).join('')}</div>`)}
        ${card('', $t('Ce que tu envoies'), kv([[DC.w, $t('mots écrits')], [dec(DC.w / DC.n), $t('mots par message')]]) + hbars(DC.pk) + faint($t("Des pièces jointes, l'archive ne donne que l'adresse : Miroir en garde le genre et le nombre, rien d'autre.")))}`,
      salons: () => {
        const t = st.t.dct, S = dcSrv(), D = { all: [$t('Tous'), dcList(), $t('Salons privés, groupes et serveurs, du plus rempli au plus calme. Seuls tes messages comptent.')], dm: [$t('Privées‖salons'), dcList('dm'), $t("Tes messages privés, un par personne. Ses réponses ne sont pas dans l'archive.")], grp: [$t('Groupes'), dcList('grp'), $t('Tes groupes privés.')], srv: [$t('Serveurs'), [...DC.G, ...DC.mute], $t('Tes serveurs : ceux où tu écris, et ceux où tu te tais.')] };
        return `<h1 class="ttl">${$t`Salons`}</h1><p class="lede">${D[t][2]}</p>${chips('dct', Object.entries(D).map(([k, x]) => [k, x[0], x[1].length]), t)}${t === 'srv' ? `<div class="plist ranks lbox wr">${S.map(([g, v, c], i) => waLine('toast:' + $t("Cette fiche n'est pas dans la démo"), i, `<span class="pav">${IC.srv}</span>`, P(g), two(pl(v, 'message', 'messages'), pl(c, 'salon', 'salons')), pc(v, sum(S.map(x => x[1]))), (100 * v) / S[0][1])).join('')}</div>${card('', `${$t('Serveurs silencieux')} <span class="faint">${n(DC.mute.length)}</span>`, faint($t("Dans ta liste, sans un seul message de toi dans l'archive. Lire compte aussi, mais ça ne se voit pas.")) + `<div class="plist">${DC.mute.map(m => `<div class="frow"><div class="main"><div class="t">${P(m)}</div></div></div>`).join('')}</div>`)}` : `<div class="plist ranks lbox wr">${D[t][1].map(dcRow).join('')}</div>`}`;
      },
      activite: () => `<h1 class="ttl">${$t`Activité`}</h1><p class="lede">${$t`Quand tu écris, quand tu parles, à quoi tu joues, et ce que Discord en retient.`}</p>${card('', $t('Mois par mois'), chart('dcM', $t('messages')) + sec($t('Jour par jour')) + faint($t`Décembre 2026 : ${n(sum(DC.days))} messages. Touche un jour pour son compte.`) + dcCal())}
        ${card('', $t('Horloge'), hoursHTML(DC.hours, $t('de tes messages')) + sec($t('Jour × heure')) + heatHTML(DC.H, $t('messages')))}
        ${card('', $t('Vocal et appels'), kv([[hm(DC.tel.sec), $t('en vocal')], [DC.tel.stays, $t('passages')]], 'two') + hbars(DC.tel.voc) + sec($t('Où tu parles')) + `<div class="plist">${DC.tel.places.map(([g, m]) => `<div class="frow"><div class="main"><div class="t">${P(typeof g === 'number' ? DC.G[g] : g)}</div><div class="faint">${typeof g === 'number' ? $t('serveur') : $t('appel privé')}</div></div><div class="end num">${hm(m)}</div></div>`).join('')}</div>`)}
        ${card('', $t('Jeux'), faint($t('Ce que Discord a vu tourner sur ton appareil, que tu en aies parlé ou non.')) + `<div class="plist">${DC.tel.games.map(([g, m, k]) => `<div class="frow"><div class="main"><div class="t">${P(g)}</div><div class="faint">${pl(k, 'lancement', 'lancements')}</div></div><div class="end num">${hm(m)}</div></div>`).join('')}</div>`)}
        ${card('', $t('Tes gestes'), faint($t("Tout ce qui n'est pas un message, et que Discord note quand même.")) + hbars(DC.tel.gestes))}
        ${card('', $t('Ce que Discord note sur toi'), dcNote() + sec($t('Relevés au passage')) + hbars(DC.tel.note) + faint($t('Adresses IP et villes : comptées, jamais gardées.')))}`,
    },
    netflix: {
      accueil: () => {
        const g = nx(), all = g === NX.all, s = g.series[0], f = g.films.reduce((a, b) => (b.times > a.times ? b : a)), m = g.run[0], per = NX.Y.map((y, i) => [y, g.S[i] + g.F[i], g.top1[i]]).filter(x => x[1]).reverse(), max = Math.max(...per.map(x => x[1]));
        return `${hero({ plat: 'netflix', badge: 'Netflix', who: all ? $t('2 profils') : P(g.who), n: Math.round(g.min / 60), sub: $t`heures de visionnage, soit ${inDays(g.min)} sans interruption`, per: $t`du ${g.from} au ${g.to}`, months: byMonth(g.months),
          quips: all ? [$t`${n(Math.round(g.min / 60))} heures de visionnage.`, $t`À 35 heures par semaine, c'est ${n(Math.floor(g.min / 2100))} semaines de travail. Congés non compris.`] : [$t`${m[1]} épisodes d'affilée.`, m[1] >= 15 ? $t('« Encore un » a fini par vouloir dire « tous ».') : $t('« Encore un, et au lit. »')] })}
          ${tiles([tile($t('Série n° 1'), P(s.t), `${hm(s.min)} · ${pl(s.eps, 'épisode', 'épisodes')}`, 'nf:s:' + s.i), tile($t('Film le plus revu'), P(f.t), $t`vu ${f.times} fois`, 'nf:f:' + f.i), tile($t('Plus long marathon'), pl(m[1], 'épisode', 'épisodes'), `${P(m[0])} · ${hm(m[2])}`, 'go:activite'), tile($t('Ma liste'), g.list[0], $t`titres jamais lancés, sur ${n(sum(g.list))}`, 'go:activite:nfl:0'),
            tile($t('Séries / Films'), `${hm(g.ser)} <span class="faint">/ ${hm(g.film)}</span>`, $t`${Math.round((100 * g.ser) / g.min)} % de séries`, 'go:activite', { vt: 0, w: 1, bar: split(g.ser, g.film, $t`Séries : ${hm(g.ser)}, films : ${hm(g.film)}`) })])}
          ${all ? card('', $t('Par profil'), faint($t("Le temps de chacun. Appuie sur un nom pour n'afficher que lui.")) + `<div class="hbars">${['c', 'l'].map(k => `<button class="hb" data-d="f:${k}"><span class="hl">${P(NX[k].who)}</span><span class="ht"><i data-w="${(100 * NX[k].min) / NX.c.min}"></i></span><span class="hv num">${hm(NX[k].min)}</span></button>`).join('')}</div>`) : ''}
          ${card('', $t('Année par année'), faint($t('Tes heures par année et ton n° 1 de chacune.')) + `<div class="ylist">${per.map(([y, v, t]) => `<div class="yrow"><span class="yy">${y}</span><div class="main"><div class="ybar"><i data-w="${(100 * v) / max}"></i></div><div class="s">${$t`n° 1 : ${P(t)}`}</div></div><span class="end num">${hm(v)}</span></div>`).join('')}</div>`)}
          ${card('', $t('Mis de côté, jamais compté'), faint($t`Netflix range aussi des bandes-annonces et des faux départs parmi tes visionnages : ${n(sum(g.aside.map(x => x[0])))} lignes écartées des heures, des classements et des records.`) + `<div class="plist">${g.aside.map(([k, t], i) => `<div class="frow"><div class="main"><div class="t">${NX.ASIDE[i]}</div><div class="faint">${$t`${hm(t)} en tout`}</div></div><div class="end num">${n(k)}</div></div>`).join('')}</div>`)}`;
      },
      rangs: () => {
        const g = nx(), t = st.t.nfr, L = t === 'films' ? g.films : g.series, max = L[0].min;
        const lede = { series: $t`${n(g.nS)} séries, au temps passé devant.`, films: $t`${n(g.nF)} films, documentaires et spectacles compris\u00a0: tout ce qui n'est pas une série.`, notes: $t("Ce que tu as pensé de ce que tu regardais, quand Netflix t'a demandé ton avis."), appareils: $t("Sur quoi, et d'où, tu regardes.") }[t];
        const stars = g.stars && sum(g.stars.map((k, i) => k * (5 - i))) / sum(g.stars);
        const body = t === 'notes' ? `${card('', $t('Les pouces'), faint($t`${g.rated}. Seule la dernière note de chaque titre compte.`) + kv([[g.thumbs[0], $t('coups de cœur')], [g.thumbs[1], $t('vers le haut')], [g.thumbs[2], $t('vers le bas')]]))}
            ${g.stars ? card('', $t('Du temps des étoiles'), faint($t`Avant les pouces, Netflix demandait une note sur 5. ${n(sum(g.stars))} titres notés du 10 sept. 2016 au 28 mars 2017. Moyenne : ${n(Math.round(10 * stars) / 10)}.`) + hbars(g.stars.map((k, i) => [pl(5 - i, 'étoile', 'étoiles'), k]))) : ''}
            <div class="plist lbox">${g.notes.map(r => `<div class="frow"><div class="main"><div class="t">${P(r[0])}</div><div class="faint">${$t`${r[1]} · le ${r[2]}`}${nxWho(r[3])}</div></div></div>`).join('')}</div>${more(g.notes.length, sum(g.thumbs) + (g.stars ? sum(g.stars) : 0), $t('notes'))}`
          : t === 'appareils' ? card('', $t('Sur quoi'), faint($t("Ton temps par sorte d'appareil.")) + hbars(g.dev.map((v, i) => [NX.FAM[i], v]).filter(x => x[1]).sort((a, b) => b[1] - a[1]), hm)) + card('', $t("D'où"), faint($t('Le pays noté par Netflix à chaque visionnage.')) + hbars(g.land, hm))
          : `<div class="plist ranks lbox">${L.map((e, i) => nxRow(t === 'films' ? 'f' : 's', e, i, max)).join('')}</div>${more(L.length, t === 'films' ? g.nF : g.nS, t === 'films' ? $t('films') : $t('séries'))}`;
        return `<h1 class="ttl">${$t`Classements`}</h1><p class="lede">${lede}</p>${chips('nfr', [['series', $t('Séries‖tv')], ['films', $t('Films')], ['notes', $t('Notes')], ['appareils', $t('Appareils')]], t)}${body}`;
      },
      activite: () => {
        const g = nx(), k = +st.t.nfl, L = g.wait.filter(r => r[2] === k);
        return `<h1 class="ttl">${$t`Activité`}</h1><p class="lede">${$t`Tes années, tes heures, tes marathons, et ce que Ma liste attend encore.`}</p>
          ${card('', $t('Année par année'), faint($t("Tes heures : les séries d'abord, puis les films.")) + hbars(NX.Y.map((y, i) => [y, [g.S[i], g.F[i]]]).filter(x => sum(x[1])), hm) + `<div class="legend"><span class="lv">${$t`Séries`}</span><span class="lm">${$t`Films`}</span></div>` + sec($t('Mois par mois')) + chart('nfM', $t('heures')) + faint($t`Mois le plus chargé : ${mLabel(g.peak[0])} (${hm(g.peak[1])}). Journée record : ${g.best[0]} (${hm(g.best[1])}). ${n(g.auto)} visionnages ont démarré tout seuls, sans geste de ta part.`))}
          ${card('', $t('Ton horloge'), faint($t("Tes visionnages sur 24 heures, à l'heure du téléphone.")) + hoursHTML(g.hours) + faint($t`Nuit la plus longue : celle du ${g.night[0]}, ${hm(g.night[1])} de visionnages lancés entre 22 h et 6 h.`))}
          ${card('', $t('Marathons'), faint($t("Au moins trois épisodes d'une même série, enchaînés.")) + kv([[g.runs, $t('marathons')], [g.run[0][1], $t("épisodes d'affilée, ton record")], [hm(g.long), $t('le plus long')]]) + sec($t('Les plus longs')) + `<div class="plist">${g.run.slice(0, 5).map(nxRun).join('')}</div>` + why($t('Comment un marathon est compté'), $t("Même profil, même série, au moins trois épisodes différents, et moins d'une heure entre la fin de l'un et le début du suivant.")))}
          ${card('', $t('Ma liste'), faint($t`${n(sum(g.list))} titres au 19 déc. 2026, comparés aux visionnages du même profil.`) + kv([[g.list[0], $t('jamais lancés')], [g.list[1], $t('à peine lancés')], [g.list[2], $t('vus')]]) + chips('nfl', [['0', $t('Jamais lancés')], ['1', $t('À peine lancés')], ['2', $t('Vus')]], st.t.nfl, 1) + `<div class="plist">${L.map(r => `<div class="frow"><div class="main"><div class="t">${P(r[0])}</div><div class="faint">${$t`ajouté le ${r[1]}`}${nxWho(r[3])}</div></div></div>`).join('')}</div>${more(L.length, g.list[k], $t('titres'))}`)}
          ${card('', $t('Tes recherches'), faint($t`${n(g.nSearch)} recherches. Le même mot dans la demi-heure ne compte qu'une fois.`) + kv([[$t`${Math.round((100 * g.ends[0]) / g.nSearch)} %`, $t('finissent par une lecture')], [g.words, $t('saisies différentes')]], 'two') + sec($t('Comment elles finissent')) + hbars(NX.ENDS.map((x, i) => [x, g.ends[i]]).filter(x => x[1])) + sec($t('Ce que tu cherches le plus')) + `<div class="plist">${g.top.slice(0, 5).map(([q, c]) => `<button class="frow" data-d="search:${esc(q)}"><div class="main"><div class="t pii">${esc(q)}</div></div><div class="end num">${c}×</div></button>`).join('')}</div>`)}`;
      },
    },
  };
  function anecdotes() {
    const F = FACTS[st.plat], i = (st.an[st.plat] || 0) % F.length, [mood, text, hide] = F[i];
    let h = esc(text);
    for (const x of hide) h = h.split(esc(x)).join(P(x));
    return `<h1 class="ttl">${$t`Anecdotes`}</h1><p class="lede">${$t`Des faits tirés de ton archive. Rien n'est estimé ni inventé (sauf dans cette démo, où tout l'est).`}</p><section class="anec" aria-live="polite">${mascot(mood)}<div class="bubble in"><p class="fact">${h}</p></div><div class="anec-nav"><span class="faint num">${$t`${i + 1} sur ${F.length}`}</span><button class="btn pri" data-d="an">${$t`Une autre`}</button></div></section>`;
  }

  /* ---------- Coque ---------- */
  let root, main;
  function shell(el) {
    root = el;
    root.innerHTML = `<div class="d-top"><div class="bar"><div class="brand">${LOGO}<span>Miroir</span></div><button class="plat-pill" data-d="plats"></button><button class="icon-btn d-disc" data-d="disc" aria-pressed="false" aria-label="${$t`Mode discret : flouter noms, pseudos et messages`}">${IC.eye}</button><button class="icon-btn" data-d="search:" aria-label="${$t`Rechercher`}">${IC.search}</button></div><div class="d-switch"></div></div><div class="d-main" tabindex="-1"></div><div class="d-nav">${NAV.instagram.map(() => '<button><span class="ic"></span><span class="lab"></span></button>').join('')}</div><div class="d-sheets"></div><div class="d-toast" aria-live="polite"></div>`;
    main = $('.d-main', root);
    K.rows(main);
    root.addEventListener('click', onClick);
    root.addEventListener('input', e => { if (!e.target.matches('[data-q]')) return; st.q = e.target.value; const p = e.target.selectionStart; render(true); const i = $('[data-q]', main); i.focus(); try { i.setSelectionRange(p, p); } catch (_) { /* sans importance */ } });
    root.addEventListener('keydown', e => { if (e.key === 'Escape' && sheets.length) { e.stopPropagation(); back(); } });
    let w = 0;
    if (window.ResizeObserver) new ResizeObserver(() => { if (main.clientWidth && main.clientWidth !== w) { w = main.clientWidth; $$('[data-chart]', root).forEach(drawChart); } }).observe(main);
    render();
    gesture();
  }
  // Icône, nom et teinte de la pastille : la plateforme affichée ou, pendant le geste, celle que tu vises
  function pillFace(id) { const p = $('.plat-pill', root); p.className = `plat-pill pl p-${id}`; p.innerHTML = `<span class="pi">${IC[id]}</span><span>${PLAT[id]}</span>${IC.chev}`; }
  /* Changer de plateforme d'un geste, comme dans l'appli : depuis la pastille vers le bas, depuis l'onglet Accueil vers le haut.
   * On arrive sur l'onglet de même sens (les gens, l'activité, les anecdotes), sinon sur l'accueil */
  const SENS = { instagram: ['relations', 'activite', 'anecdotes'], youtube: ['rangs', 'activite', 'anecdotes'], snapchat: ['amis', 'activite', 'anecdotes'], tiktok: ['reseau', 'activite'], facebook: ['amis', 'activite'], messenger: ['proches', 'rythmes'], whatsapp: ['discussions', 'rythmes', 'anecdotes'], netflix: ['rangs', 'activite', 'anecdotes'], discord: ['salons', 'activite', 'anecdotes'] };
  const sameTab = to => { const i = SENS[st.plat].indexOf(st.v); return (i >= 0 && SENS[to][i]) || 'accueil'; };
  function gesture() {
    const pill = $('.plat-pill', root);
    miroirGeste({
      host: () => root, origins: [[pill, 1, 'pastille'], [$('.d-nav button', root), -1, 'accueil']], vibrate: ms => { try { if (navigator.vibrate) navigator.vibrate(ms); } catch (_) { /* ignoré */ } },
      ready: () => !sheets.length && !root.inert, items: () => Object.keys(PLAT).map(id => ({ id, name: PLAT[id], icon: IC[id], on: id === st.plat })),
      show: id => { pillFace(id || st.plat); pill.classList.toggle('aim', !!id); },
      choose: (id, from) => { if (from === 'accueil') setPlat(id); else if (id !== st.plat) setPlat(id, sameTab(id)); },
    });
  }
  function render(keep) {
    const pill = $('.plat-pill', root);
    root.dataset.plat = st.plat;
    pillFace(st.plat);
    pill.setAttribute('aria-label', `Plateforme affichée : ${PLAT[st.plat]}. Changer de plateforme`);
    const F = FILTERS[st.plat], sw = $('.d-switch', root);
    sw.classList.toggle('hidden', !F);
    sw.innerHTML = F ? F.map(([k, l, pii]) => `<button class="${st.f[st.plat] === k ? 'on' : ''}" aria-pressed="${st.f[st.plat] === k}" data-d="f:${k}">${pii ? P(l) : l}</button>`).join('') : '';
    // Au-delà de trois choix, la rangée défile de côté, comme dans l'appli ; le choix reste à l'écran
    sw.classList.toggle('many', !!F && F.length > 3);
    const on = $('.on', sw); sw.scrollLeft = on && F.length > 3 ? on.offsetLeft - sw.offsetLeft - (sw.clientWidth - on.offsetWidth) / 2 : 0;
    if (!NAV[st.plat].some(x => x[0] === st.v)) st.v = 'accueil';
    $$('.d-nav button', root).forEach((b, i) => {
      const [v, l, ic] = NAV[st.plat][i], on = v === st.v;
      b.dataset.v = v; b.dataset.d = 'v:' + v; b.classList.toggle('on', on); $('.ic', b).innerHTML = ic; $('.lab', b).textContent = l;
      if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    });
    main.innerHTML = `<div class="view">${(VIEWS[st.plat][st.v] || anecdotes)()}</div>`;
    fill(main);
    if (!keep) main.scrollTop = 0;
  }
  /* Feuilles : en plein écran, le bouton Retour du téléphone ferme la feuille puis la démo, comme dans l'appli */
  const sheets = [];
  let full = false;
  function sheet(title, html, pii) {
    const bd = document.createElement('div'), sh = document.createElement('div'), from = document.activeElement;
    bd.className = 'backdrop'; sh.className = 'sheet' + (pii ? ' pii-title' : '');
    sh.setAttribute('role', 'dialog'); sh.setAttribute('aria-label', title);
    sh.innerHTML = `<div class="grab"><i></i></div><div class="head"><h2>${esc(title)}</h2><button class="icon-btn" data-d="close" aria-label="${$t`Fermer`}">${IC.close}</button></div><div class="body">${html}</div>`;
    bd.addEventListener('click', back);
    $('.d-sheets', root).append(bd, sh);
    sheets.push({ bd, sh, from });
    if (full) history.pushState({ demo: sheets.length }, '');
    fill(sh);
    void sh.offsetWidth;
    bd.classList.add('on'); sh.classList.add('on');
    $('[data-d="close"]', sh).focus({ preventScroll: true });
    return sh;
  }
  function pop() {
    const s = sheets.pop();
    if (!s) return false;
    s.bd.classList.remove('on'); s.sh.classList.remove('on');
    setTimeout(() => { s.bd.remove(); s.sh.remove(); }, 300);
    if (s.from && s.from.isConnected) s.from.focus({ preventScroll: true });
    return true;
  }
  function back() { if (full) history.back(); else pop(); }
  function toast(t) { const b = $('.d-toast', root); b.innerHTML = `<div>${esc(t)}</div>`; clearTimeout(toast.t); toast.t = setTimeout(() => { b.innerHTML = ''; }, 2600); }

  const bubble = ([, k, me, d, x], hl) => `<div class="msg${me ? ' me' : ''}"><small>${me ? '' : esc(NAMES[k]) + ' · '}${d}</small>${hl ? hl(x) : esc(x)}</div>`;
  function person(k) {
    const pf = st.plat, name = NAMES[k], last = MSG.filter(m => m[0] === pf && m[1] === k).slice(0, 3);
    let h = `<div class="ent-head">${avatar(name, true)}<div><div class="n pii">${esc(name)}</div>${pf === 'facebook' || pf === 'messenger' || pf === 'whatsapp' ? '' : `<div class="u pii">@${at(k)}</div>`}`;
    if (pf === 'instagram') {
      const [a, b, l, c, s, d] = IG.p[k];
      h += `</div></div><div class="status"><span class="badge acc">${$t`Mutuel`}</span><span class="badge">${$t`Te suit depuis le ${d}`}</span></div>${card('', $t`Proximité : ${IG.score[k]}/100`, `<div class="bar-track"><i data-w="${IG.score[k]}"></i></div>`)}${kv([[a + b, $t('messages')], [l, $t('likes donnés')], [c, $t('commentaires')], [s, $t('réactions aux stories')]])}${sec($t('Qui écrit le plus'))}<div class="bal">${balrow($t('Messages'), a, b)}</div>`;
    } else if (pf === 'snapchat') {
      const p = SC.p[k];
      h += `<div class="u">${$t`Ami depuis le ${p[5]}, ${p[4]}`}</div></div></div>${kv([[p[0] + p[1], $t('snaps échangés')], [p[2] + p[3], $t('messages')], [p[6] || '–', $t('jours, plus longue série')]])}${sec($t('Qui envoie quoi'))}<div class="bal">${balrow($t('Snaps'), p[0], p[1])}${balrow($t('Messages'), p[2], p[3])}</div>${faint($t("Snapchat n'exporte pas les snaps envoyés non enregistrés : tes envois sont donc sous-estimés."))}`;
    } else if (pf === 'facebook') {
      const p = FB.p[k], m = MS.p[k];
      h += `<div class="u">${$t`Dans tes amis depuis le ${p[2]}`}</div></div></div>${kv([[p[0], $t('réactions')], [p[1], $t('commentaires')]])}${m ? sec($t('Dans Messenger')) + faint($t`Une discussion porte le même nom : ${n(m[0] + m[1])} messages, le dernier le ${m[7]}.`) : ''}`;
    } else if (pf === 'messenger') {
      const p = MS.p[k];
      h += `</div></div>${kv([[p[0] + p[1], $t('messages')], [p[2], $t('appels')], [p[6], $t('plus long silence')]])}${sec($t('Qui écrit le plus'))}<div class="bal">${balrow($t('Messages'), p[0], p[1])}</div>${faint($t`Délai de réponse médian : toi ${p[4]}, l'autre ${p[5]}.`)}`;
    } else if (pf === 'whatsapp') {
      const o = WA.P[k];
      h += `</div></div>${kv([[o.n, $t('messages')], [o.in.length, o.in.length > 1 ? $t('discussions') : $t('discussion')], [dec(o.w / o.n), $t('mots par message')]])}${sec($t('Discussion par discussion'))}<div class="plist">${o.in.map(([i, v]) => `<div class="frow"><div class="main"><div class="t">${P(WA.C[i].t)}</div><div class="faint">${$t`${pc(v, WA.C[i].n)} des messages`} · ${$t`répond en ${mins(WA.C[i].who[k][2])}`}</div></div><div class="end num">${n(v)}</div></div>`).join('')}</div>`;
      return sheet(name, h, true);
    } else {
      const p = TT.p[k];
      h += `<div class="u">${$t`Abonnement mutuel`}</div></div></div>${kv([[p[0] + p[1], $t('messages écrits')], [p[3], $t('vidéos reçues')], [p[4], $t("dans tes j'aime ou favoris")]])}${sec($t('Qui envoie quoi'))}<div class="bal">${balrow($t('Écrits'), p[0], p[1])}${balrow($t('Vidéos'), p[2], p[3])}</div>`;
    }
    h += (pf === 'facebook' ? '' : faint($t('Violet : toi ; vert : ') + P(name) + '.')) + (last.length ? sec(pf === 'facebook' ? $t('Tes derniers commentaires chez cette personne') : $t('Derniers messages')) + last.map(m => bubble(m)).join('') : '');
    sheet(name, h, true);
  }
  // WhatsApp : fiche d'une discussion
  function waSheet(k) {
    const c = WA.C[k], last = MSG.filter(m => m[5] === k);
    if (!c) return;
    sheet(c.t, `<div class="ent-head"><span class="pav big">${c.g ? IC.ppl : IC.msg}</span><div><div class="n pii">${esc(c.t)}</div><div class="u">${$t`du ${c.from} au ${c.to}`}</div></div></div>${kv([[c.n, $t('messages')], [Object.keys(c.who).length, $t('participants')], [c.streak[0], $t('jours de suite au mieux')]])}
      ${sec(c.g ? $t('Les plus bavards') : $t('Qui écrit le plus'))}<div class="plist ranks wr">${waWho(c).join('')}</div>${sec($t('Mois par mois'))}${chart('waC' + k, $t('messages'))}
      ${sec($t('Repères'))}${waMarks([[$t('Journée record'), $t`${pl(c.best[1], 'message', 'messages')}, ${LG.low(c.best[0])}`], [$t('Plus longue pause'), $t`${c.hush[0]} sans un mot, à partir du ${c.hush[1]}`]])}${sec($t('Derniers messages'))}${last.map(m => bubble(m)).join('')}`, true);
  }
  // Discord : fiche d'un salon ; tes messages, rien d'autre
  function dcSheet(k) {
    const c = DC.C[k], last = MSG.filter(m => m[0] === 'discord' && m[5] === k), H = hoursOf(heat(c[3], H_NUIT, 60 + c[3] % 40));
    sheet(c[1], `<div class="ent-head">${c[0] === 'dm' ? avatar(c[1], true) : `<span class="pav big">${c[0] === 'grp' ? IC.ppl : IC.discord}</span>`}<div><div class="n pii">${esc(c[1])}</div><div class="u">${$t`du ${c[5]} au ${c[6]}`}</div></div></div>${kv([[c[3], $t('messages envoyés')], [dec(c[4] / c[3]), $t('mots par message')]])}${c[2] == null ? '' : faint($t`Sur le serveur ${P(DC.G[c[2]])}.`)}${faint($t("Seulement tes messages : Discord n'exporte pas ceux des autres."))}
      ${sec($t('Mois par mois'))}${chart('dcC' + k, $t('messages'))}${sec($t('À quelle heure'))}${hoursHTML(H, $t('de tes messages'))}${last.length ? sec($t('Tes derniers messages')) + last.map(m => bubble(m)).join('') : ''}`, true);
  }
  function entity(name) {
    const a = YT.artists.find(x => x[0] === name), c = YT.chans.find(x => x[0] === name), r = a || c;
    if (!r) return;
    const T = YT.tracks.filter(t => t[1] === name), R = rng(r[1]), w = YT.Y.map((_, i) => (a ? YT.M[i] : YT.V[i]) * (.4 + R())), from = +r[2].slice(-4), y = spread(r[1], w.map((x, i) => (YT.Y[i] < from ? 0 : x)));
    sheet(name, `<div class="ent-head">${avatar(name, true)}<div><div class="n pii">${esc(name)}</div><div class="u">${$t`${a ? $t('Artiste') : $t('Chaîne')}, depuis le ${r[2]}`}</div></div></div>${kv([[r[1], a ? $t('écoutes') : $t('vidéos regardées')], [y.filter(Boolean).length, $t('années différentes')]])}${sec($t('Année par année'))}${hbars(YT.Y.map((k, i) => [k, y[i]]).filter(x => x[1]))}${T.length ? sec($t('Tes morceaux')) + T.map(t => `<div class="frow"><div class="main"><div class="t">${P(t[0])}</div><div class="faint">${$t`depuis le ${t[3]}`}</div></div><div class="end num">${n(t[2])}×</div></div>`).join('') : ''}`, true);
  }
  // Netflix : fiche d'une série ou d'un film, pour ce qui est affiché en haut (un profil, ou tous)
  function nxSheet(kind, i) {
    const g = nx(), film = kind === 'f', e = g[film ? 'films' : 'series'].find(x => x.i === i);
    if (!e) return;
    const y0 = film ? e.seen[e.seen.length - 1][0] : e.first, y1 = film ? e.seen[0][0] : e.last, run = film ? [] : g.run.filter(r => r[7] === i);
    const years = film ? [] : e.years.map((v, j) => [NX.Y[j], v]).filter(x => x[1]);
    sheet(e.t, `<div class="ent-head"><span class="pav big">${film ? IC.film : IC.tv}</span><div><div class="n pii">${esc(e.t)}</div><div class="u">${film ? $t('Film') : $t('Série')} · ${nxSpan(y0, y1)}</div></div></div>${kv(film ? [[hm(e.min), $t('de visionnage')], [e.seen.length, e.seen.length > 1 ? $t('séances') : $t('séance')]] : [[hm(e.min), $t('de visionnage')], [e.eps, $t('épisodes différents')], [e.saisons, e.saisons > 1 ? $t('saisons') : $t('saison')]])}
      ${film ? (e.times > 1 ? faint($t`Vu ${e.times} fois, d'après tes signets.`) : '') + sec($t('Séances')) + `<div class="plist">${e.seen.map(([d, m, p]) => `<div class="frow"><div class="main"><div class="t">${$t`Le ${d}`}</div><div class="faint">${hm(m)}${nxWho(p)}</div></div></div>`).join('')}</div>`
        : sec($t('Du premier au dernier')) + `<div class="plist"><div class="frow"><div class="main"><div class="t">${$t`Commencée le ${e.first}`}</div></div></div><div class="frow"><div class="main"><div class="t">${$t`Dernier visionnage le ${e.last}`}</div></div></div></div>${run.length ? sec($t('Marathons')) + `<div class="plist">${run.map(r => `<div class="frow"><div class="main"><div class="t">${$t`${r[1]} épisodes d'affilée`}</div><div class="faint">${$t`le ${r[3]}, de ${r[4]} à ${r[5]}`}${nxWho(r[6])}</div></div><div class="end num">${hm(r[2])}</div></div>`).join('')}</div>` : ''}${years.length > 1 ? sec($t('Année par année')) + hbars(years, hm) : ''}`}`, true);
  }
  /* Recherche : mot entier, sans accents ni majuscules, comme dans l'appli */
  function search(q0) {
    const sh = sheet($t`Rechercher dans ${PLAT[st.plat]}`, `<label class="search">${IC.search}<input type="search" data-s placeholder="${{ youtube: $t('Titre, artiste, chaîne, recherche'), netflix: $t('Série, film, recherche, Ma liste') }[st.plat] || $t("Mot d'un message ou prénom")}" aria-label="${$t`Rechercher`}" autocomplete="off" autocapitalize="off" spellcheck="false"></label><div class="chips small sopts">${SUGG[st.plat].map(w => `<button class="chip" data-w0="${esc(w)}">${esc(w)}</button>`).join('')}</div><div data-res></div>`);
    const inp = $('[data-s]', sh), out = $('[data-res]', sh);
    const run = () => {
      const q = norm(inp.value).trim().split(/\s+/).filter(Boolean);
      if (!q.length) { out.innerHTML = `<p class="hint">${$t`Essaie un des mots proposés, ou le tien.`}</p>`; return; }
      const re = /[\p{L}\p{N}]+/gu, hit = x => { const w = (x.match(re) || []).map(norm); return q.every(t => w.includes(t)); };
      const hl = x => x.replace(re, w => `\u0001${q.includes(norm(w)) ? 1 : 0}${w}\u0002`).split(/(\u0001[01][^\u0002]*\u0002)/).map(p => (p[0] !== '\u0001' ? esc(p) : p[1] === '1' ? `<mark>${esc(p.slice(2, -1))}</mark>` : esc(p.slice(2, -1)))).join('');
      let h = '', k = 0;
      if (TITLES[st.plat]) { const L = TITLES[st.plat].filter(t => hit(t[0])); k = L.length; h = L.map(t => `<div class="frow"><div class="main"><div class="t pii">${hl(t[0])}</div><div class="faint">${esc(t[1])}</div></div></div>`).join(''); }
      else {
        const L = MSG.filter(m => m[0] === st.plat && hit(m[4])), who = Object.keys(NAMES).filter(x => hit(NAMES[x]) && ({ instagram: IG.p, snapchat: SC.p, tiktok: TT.p, facebook: FB.p, messenger: MS.p, whatsapp: WA.P, discord: {} }[st.plat])[x]);
        k = L.length + who.length;
        h = who.map(x => `<button class="prow" data-d="p:${x}">${avatar(NAMES[x])}<div class="main"><div class="t">${P(NAMES[x])}</div>${/facebook|messenger|whatsapp/.test(st.plat) ? '' : `<div class="s">@${at(x)}</div>`}</div></button>`).join('') + L.map(m => `<button class="hit" data-d="${m[5] ? (st.plat === 'discord' ? 'dc:' : 'wc:') + m[5] : 'p:' + m[1]}">${m[5] ? `<span class="faint">${$t`dans ${P(st.plat === 'discord' ? DC.C[m[5]][1] : WA.C[m[5]].t)}`}</span>` : m[2] ? `<span class="faint">${$t`à ${P(NAMES[m[1]])}`}</span>` : ''}${bubble(m, hl)}</button>`).join('');
      }
      out.innerHTML = `<p class="faint search-count">${pl(k, 'résultat', 'résultats')} ${{ youtube: $t('dans les titres de la démo'), netflix: $t('dans les titres de la démo'), facebook: $t('dans les commentaires de la démo') }[st.plat] || $t('dans les messages de la démo')}</p>` + (h || `<p class="empty">${$t`Aucun résultat. La démo ne contient que quelques exemples.`}</p>`);
      fill(out);
    };
    inp.addEventListener('input', run);
    sh.addEventListener('click', e => { const w = e.target.closest('[data-w0]'); if (w) { inp.value = w.dataset.w0; run(); } });
    inp.value = q0 || '';
    run();
  }

  function onClick(e) {
    const b = e.target.closest('[data-d]');
    if (!b || !root.contains(b)) return;
    const [a, x, y, z] = b.dataset.d.split(':');
    if (a === 'v') { st.v = x; st.q = ''; render(); }
    else if (a === 'f') { st.f[st.plat] = x; render(true); }
    else if (a === 't') { st.t[x] = y; st.q = ''; render(true); }
    else if (a === 'go') { st.v = x; st.q = ''; if (y) st.t[y] = z; render(); }
    else if (a === 'an') { st.an[st.plat] = (st.an[st.plat] || 0) + 1; render(true); const nx = $('[data-d="an"]', main); if (nx) nx.focus({ preventScroll: true }); }
    else if (a === 'p') person(x);
    else if (a === 'ent') entity(x);
    else if (a === 'nf') nxSheet(x, +y);
    else if (a === 'wc') waSheet(x);
    else if (a === 'dc') dcSheet(x);
    else if (a === 'acc') { const [, , c, d] = b.dataset.d.split(':'), L = { notBack: $t('Tu le suis, il ne te suit pas'), fans: $t('Il te suit, tu ne le suis pas'), nouveaux: $t("Nouvel abonné depuis l'instantané précédent"), partis: $t('Ne te suit plus') }[c]; sheet('@' + x, `<div class="ent-head">${avatar(x, true)}<div><div class="n pii">@${esc(x)}</div></div></div><div class="frow"><div class="main"><div class="t">${L}</div><div class="faint">${d ? $t`depuis le ${esc(d)}` : $t('parti entre le 3 juin 2026 et le 12 déc. 2026')}</div></div></div>${faint($t('Aucun message échangé avec ce compte.'))}`, true); }
    else if (a === 'cell') { $$('.sel', b.parentElement).forEach(c => c.classList.remove('sel')); b.classList.add('sel'); $('.heat-cap', b.closest('.card')).textContent = $t`Le ${LG.low(DAYS[+x])} de ${y} h à ${(+y + 1) % 24} h : ${n(+z)} ${b.dataset.d.split(':')[4]}.`; }
    else if (a === 'plats') sheet($t('Plateformes'), `<p class="faint">${$t`<b>Plus rapide</b> : reste appuyé sur ce sélecteur ou sur l'onglet Accueil, glisse jusqu'à une plateforme, relâche.`}</p><div class="plist">${Object.keys(PLAT).map(k => `<button class="prow plat-row${st.plat === k ? ' on' : ''}" data-plat="${k}" data-d="plat:${k}"><span class="pav">${IC[k]}</span><div class="main"><div class="t">${k === 'youtube' ? $t('YouTube & YouTube Music') : PLAT[k]}</div><div class="s">${{ instagram: $t`${n(IG.F)} abonnés, ${n(IG.mine + IG.recv)} messages`, youtube: $t`${n(YT.nV + YT.nM)} visionnages et écoutes`, snapchat: $t`${n(SC.friends)} amis, ${n(SC.sS + SC.sR + SC.mS + SC.mR)} snaps et messages`, tiktok: $t`${n(TT.nW)} vidéos ouvertes`, facebook: $t`${n(FB.react)} réactions, ${n(FB.friends)} amis`, messenger: $t`${n(MS.n)} messages`, whatsapp: $t`${n(WA.all.n)} messages, ${n(Object.keys(WA.C).length)} discussions`, discord: $t`${n(DC.n)} messages, ${n(DC.G.length + DC.mute.length)} serveurs`, netflix: $t`2 profils, ${n(NX.all.n)} visionnages` }[k]}</div></div><span class="end">${st.plat === k ? `<span class="badge acc">${$t`Affichée`}</span>` : $t('Ouvrir ›')}</span></button>`).join('')}</div>`);
    else if (a === 'plat') { const v = sameTab(x), same = x === st.plat; back(); if (!same) setPlat(x, v); }
    else if (a === 'disc') { const on = root.classList.toggle('discreet'); b.setAttribute('aria-pressed', on); toast(on ? $t('Mode discret : noms et messages floutés') : $t('Mode discret désactivé')); }
    else if (a === 'search') search(x);
    else if (a === 'close') back();
    else if (a === 'toast') toast(x);
  }
  function setPlat(p, v) { if (!PLAT[p]) return; st.plat = p; st.v = v || 'accueil'; st.q = ''; render(); }

  /* Extraits fixes, pour la présentation des plateformes : mêmes chiffres que la démo */
  const EXTRACTS = {
    instagram: () => `<h4>${$t`Tes abonnés au fil du temps`}</h4>${chart('igF', $t('abonnés'))}${igChange}`,
    youtube: () => `<h4>${$t`Tes artistes`}</h4><div class="plist ranks">${YT.artists.slice(0, 4).map((r, i) => rankRow(r, i, YT.artists[0][1], $t('écoutes'))).join('')}</div>`,
    snapchat: () => `<h4>${$t`Tes meilleurs amis`}</h4><div class="plist">${scRanks().slice(0, 4).map(scRow).join('')}</div>`,
    tiktok: () => `<h4>${$t`Activité hors TikTok`}</h4>${faint($t("Ce que d'autres applis et sites envoient à TikTok sur toi."))}<div class="plist">${TT.off.slice(0, 4).map(offRow).join('')}</div>`,
    facebook: () => `<h4>${$t`Avec qui tu interagis`}</h4><div class="plist">${Object.keys(FB.p).slice(0, 4).map(fbRow).join('')}</div>`,
    messenger: () => `<h4>${$t`Tes proches`}</h4><div class="plist ranks">${msKeys().slice(0, 4).map(msRow).join('')}</div>`,
    whatsapp: () => `<h4>${$t`Les plus bavards`}</h4><div class="plist ranks wr">${waWho(WA.C.raclette).slice(0, 4).join('')}</div>`,
    discord: () => `<h4>${$t`Ce que Discord note sur toi`}</h4>${kv([[DC.tel.msgs, $t('messages envoyés')], [DC.tel.n, $t('évènements notés')]])}${sec($t('Relevés au passage'))}${hbars(DC.tel.note.filter((_, i) => [0, 1, 4, 6].includes(i)))}`,
    netflix: () => `<h4>${$t`Tes heures, mois par mois`}</h4>${chart('nfA', $t('heures'))}${kv([[NX.all.runs, $t('marathons')], [NX.all.run[0][1], $t("épisodes d'affilée, ton record")], [hm(NX.all.long), $t('le plus long')]])}`,
  };
  // Le geste du sélecteur, au moment où l'on vise Snapchat
  EXTRACTS.geste = () => `<span class="plat-pill pl p-snapchat aim"><span class="pi">${IC.snapchat}</span><span>Snapchat</span>${IC.chev}</span><div class="qm g2">${Object.keys(PLAT).map(k => `<div class="qm-r pl p-${k}${k === 'instagram' ? ' on' : ''}${k === 'snapchat' ? ' aim' : ''}"><span class="pav">${IC[k]}</span><b>${PLAT[k]}</b></div>`).join('')}</div>`;
  return {
    mount: shell, setPlat, pop,
    get open() { return sheets.length; },
    get at() { return [st.plat, st.v]; }, // où en est la visite, pour la reprendre dans l'autre langue
    setFull(v) { full = v; },
    extract(el, k) { if (PLAT[k]) el.dataset.plat = k; el.innerHTML = EXTRACTS[k](); fill(el); },
    data: { IG, YT, SC, TT, FB, MS, WA, NX, DC, nOff, fbOff },
  };
};
