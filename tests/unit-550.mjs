// Tests unitaires de la 5.5.0 : lecteur de tableaux en flux, moteur Netflix (lecture, films ou séries, statistiques, anecdotes), import (lancés par unit.mjs)
import * as F from './fixtures-nf.mjs';
import { thread, file } from './fil.mjs';
import { readZip, makeZip } from './zip.mjs';

export async function run({ E, Nf, ok, eq, assert, chunked, readFileSync, here }) {
  const src = f => readFileSync(new URL(f, here), 'utf8');
  const sp = s => String(s).replace(/[\u202f\u00a0]/g, ' ');
  const flow = (buf, size) => new ReadableStream({ start(c) { for (let i = 0; i < buf.length; i += size) c.enqueue(new Uint8Array(buf.subarray(i, i + size))); c.close(); } });
  const read = async (t, size, o) => {
    const rows = []; let err = '', part = false, head = null;
    try { await E.csvRows(flow(Buffer.isBuffer(t) ? t : Buffer.from(t, 'utf8'), size || 5), (b, h) => { head = h; rows.push(...b); }, o); } catch (e) { err = e.message; part = !!e.part; }
    return { rows, err, part, head };
  };

  /* ---------- Lecteur de tableaux en flux ---------- */
  const C = {};
  for (const [k, t] of Object.entries({
    simple: 'A,B\n1,2\n3,4\n', windows: '\uFEFFA,B\r\n1,2\r\n3,4', guillemets: 'A,B\n"x, y","il dit ""oui"""\n"a\nb",c\n', vides: 'A,B,C\n,,\n"",x,""\n', pointvirgule: 'A;B\n"x; y";2,5\n', tabulation: 'A\tB\n1\t2,3\n', blancs: '\n\nA,B\n\n1,2\n \n3,4\n\n', accents: 'A,B\né,œ\n😀,ü\n', collé: 'A,B\n1,2\nA,B\n3,4\n',
    ouvert: 'A,B\n1,"jamais fermé\n3,4\n5,6\n', ouvert2: 'A,B\n1,"jamais fermé\n2,"bon"\n3,"bon, ""très"""\n', libre: 'A,B\n1,"un "mot" libre"\n3,4\n', colonnes: 'A,B,C\n1,2\n4,5,6\n7,8,9,10\n1,1,1\n', coupé: 'A,B,C\n1,2,3\n4,5', coupé2: 'A,B,C\n1,2,3\n4,5,"coup', titres: 'A,B,C\n',
  })) { C[k] = await read(t, 1000); for (const s of [1, 2, 3, 7]) { const r = await read(t, s); C[k].same = (C[k].same == null || C[k].same) && JSON.stringify([r.rows, r.err]) === JSON.stringify([C[k].rows, C[k].err]); } }
  ok('tableaux en flux : guillemets, virgules, retours à la ligne, BOM, séparateurs, quel que soit le découpage du fichier', () => {
    const is = (k, rows, err = '') => { eq([k, C[k].rows, C[k].err], [k, rows, err]); assert.ok(C[k].same, k + ' : le découpage change le résultat'); };
    is('simple', [['1', '2'], ['3', '4']]); is('windows', [['1', '2'], ['3', '4']]); is('guillemets', [['x, y', 'il dit "oui"'], ['a\nb', 'c']]); is('vides', [['', '', ''], ['', 'x', '']]);
    is('pointvirgule', [['x; y', '2,5']]); is('tabulation', [['1', '2,3']]); is('blancs', [['1', '2'], ['3', '4']]); is('accents', [['é', 'œ'], ['😀', 'ü']]); is('collé', [['1', '2'], ['3', '4']]); is('titres', []);
  });
  ok('tableaux en flux : une ligne abîmée ne coûte qu\'elle-même, un guillemet jamais fermé non plus, la fin manquante est dite', () => {
    const is = (k, rows, err) => { eq([k, C[k].rows, C[k].err, C[k].part], [k, rows, err, !!err]); assert.ok(C[k].same, k); };
    is('ouvert', [['3', '4'], ['5', '6']], 'lu en partie (une ligne abîmée ignorée)'); is('ouvert2', [['2', 'bon'], ['3', 'bon, "très"']], 'lu en partie (une ligne abîmée ignorée)');
    is('libre', [['1', 'un "mot" libre'], ['3', '4']], ''); is('colonnes', [['4', '5', '6'], ['1', '1', '1']], 'lu en partie (2 lignes abîmées ignorées)');
    is('coupé', [['1', '2', '3']], 'lu en partie (fichier incomplet, la fin manque)'); is('coupé2', [['1', '2', '3']], 'lu en partie (fichier incomplet, la fin manque)');
  });
  const odd = { html: await read('<!doctype html><html>'), vide: await read(''), blanc: await read('  \n '), refus: await read('A,B\n1,2\n', 5, { head: h => h.includes('Z') }),
    excel: await read(Buffer.from('Title;Date\nPok\xe9mon;1/2/2020\n\xc9t\xe9;2/2/2020\n', 'latin1'), 4), abîmé: await read(Buffer.concat([Buffer.from('T,D\nété,1\nPok'), Buffer.from([0xff]), Buffer.from('mon,2\nâge,3\n')]), 9) };
  ok('tableaux en flux : page web, fichier vide, mauvaises colonnes, accents d\'un tableur ou abîmés', () => {
    eq(['html', 'vide', 'blanc', 'refus'].map(k => odd[k].err), ['page web à la place des données', 'fichier vide', 'fichier vide', 'contenu inattendu']);
    eq([odd.excel.rows, odd.excel.err], [[['Pokémon', '1/2/2020'], ['Été', '2/2/2020']], '']); eq(odd.abîmé.rows, [['été', '1'], ['Pok\ufffdmon', '2'], ['âge', '3']]);
  });
  // Somme de contrôle : un octet changé dans un tableau rangé sans compression reste du texte lisible, mais faux
  const za = F.archive({ view: [{ p: 'A', tm: F.U(2024, 5, 1, 20), s: 3000, t: 'Roma' }] }), entry = async (buf, re) => { const f = file({ name: 'x.zip', buf }), L = await E.readZipIndex(f), e = L.find(x => re.test(x.name)); let err = ''; const rows = []; try { await E.csvRows(E.checked(await E.entryStream(f, e), e), b => { rows.push(...b); }); } catch (x) { err = x.message; } return { rows, err }; };
  const good = await entry(za.buf, /Viewing/), lied = Buffer.from(za.buf), cd = lied.lastIndexOf(Buffer.from('ViewingActivity.csv')) - 46 - '936937668676741237/CONTENT_INTERACTION/'.length;
  lied.writeUInt32LE((lied.readUInt32LE(cd + 16) ^ 1) >>> 0, cd + 16);
  const bad = await entry(lied, /Viewing/);
  ok('somme de contrôle : un tableau dont le contenu ne correspond pas est refusé, jamais rendu avec des lignes fausses', () => { eq([good.rows.length, good.err], [1, '']); eq(bad.err, 'données compressées abîmées'); });

  /* ---------- Valeurs et colonnes ---------- */
  ok('Netflix : heures universelles et durées lues, impossibles ou à venir refusées', () => {
    eq(Nf.utc('2021-03-04 20:15:09'), Date.UTC(2021, 2, 4, 20, 15, 9)); eq(Nf.utc('2021-03-04T20:15:09.123Z'), Date.UTC(2021, 2, 4, 20, 15, 9)); eq(Nf.utc('2021-03-04 20:15:09 UTC'), Date.UTC(2021, 2, 4, 20, 15, 9)); eq(Nf.utc('2021-03-04 20:15:09+02:00'), Date.UTC(2021, 2, 4, 18, 15, 9));
    for (const x of ['', 'hier', '2021-02-30 10:00:00', '2021-13-01 10:00:00', '2021-03-04 25:00:00', '1999-01-01 10:00:00', '2099-01-01 10:00:00', '04/03/2021 20:15', null, undefined]) eq([x, Nf.utc(x)], [x, 0]);
    eq(['00:42:10', '1:00:00', '00:00:00', '24:00:00'].map(Nf.dur), [2530, 3600, 0, 86400]); eq(['', '24:00:01', '99:00:00', '00:61:00', '-1:00:00', '42', 'Not latest view', '1 day, 0:00:00'].map(Nf.dur), Array(8).fill(-1));
  });
  ok('Netflix : colonnes par leur nom, quel que soit leur ordre ; tableau inconnu refusé', () => {
    for (const k of Object.keys(F.HEAD)) { const h = F.HEAD[k].slice().reverse(), c = Nf.columns(h); eq([k, c.kind], [k, k]); }
    const c = Nf.columns(['Title', 'Start Time']); eq([c.kind, c.title, c.start, c.dur, c.prof], ['view', 0, 1, -1, -1]);
    eq(Nf.columns(['Title', 'Date']).kind, 'quick'); eq(Nf.columns(['Titre', 'Date']).kind, 'quick'); eq(Nf.columns([' TITLE ', 'date']).kind, 'quick');
    for (const h of [[], ['Title'], ['Date', 'Nom'], ['Channel Id', 'Channel Url', 'Channel Title'], ['Profile Name', 'Show']]) eq(Nf.columns(h), null);
    eq([Nf.headKind('\uFEFF"Title","Date"\r\n"x","1/2/20"'), Nf.headKind('<html>'), Nf.headKind(''), Nf.headKind(null)], ['quick', null, null, null]);
  });
  ok('Netflix : quatre tableaux et eux seuls, sous CONTENT_INTERACTION, quel que soit le dossier racine', () => {
    const k = p => Nf.kindOf(p);
    eq(['1/CONTENT_INTERACTION/ViewingActivity.csv', 'CONTENT_INTERACTION/SearchHistory.csv', 'a/b/content_interaction/ratings.CSV', '9\\CONTENT_INTERACTION\\MyList.csv'].map(k), ['view', 'search', 'rate', 'list']);
    for (const p of ['1/CONTENT_INTERACTION/PlaybackRelatedEvents.csv', '1/CONTENT_INTERACTION/IndicatedPreferences.csv', '1/PROFILES/MyList.csv', '1/ViewingActivity.csv', '__MACOSX/1/CONTENT_INTERACTION/._ViewingActivity.csv', '1/CONTENT_INTERACTION/ViewingActivity.csv.txt', '1/XCONTENT_INTERACTION/Ratings.csv']) eq([p, k(p)], [p, null]);
    const z = (...L) => ({ name: 'x.zip', entries: L.map(name => ({ name })) });
    eq(E.detectPlatform(z(...F.closedFiles('77/').map(x => x[0]), '77/CONTENT_INTERACTION/MyList.csv')), 'netflix'); eq(E.detectPlatform(z('77/PAYMENT_AND_BILLING/BillingHistory.csv', '77/PROFILES/Profiles.csv')), 'netflix');
    eq(E.detectPlatform({ name: 'n.csv', single: true, head: 'Title,Date\n"a","b"', entries: [] }), 'netflix'); eq(E.detectPlatform(z('messages/inbox/a_1/message_1.json', 'devices/x.csv')), 'instagram'); eq(E.detectPlatform(z('Takeout/YouTube et YouTube Music/abonnements/abonnements.csv')), 'youtube');
  });

  /* ---------- Liste rapide : l'ordre du jour et du mois ---------- */
  const q = (L, lang) => { const r = Nf.quickDates(L.map(([t, d]) => ({ t, w: Nf.triple(d) })), lang); return { d: r.rows.map(x => new Date(x.tm).toISOString().slice(0, 10)), o: r.order, sure: r.sure, bad: r.undated }; };
  ok('liste rapide : JJ/MM/AAAA, MM/JJ/AA, AAAA-MM-JJ et points, ordre déduit du fichier entier', () => {
    eq(q([['a', '24/12/2025'], ['b', '03/02/2025']]), { d: ['2025-12-24', '2025-02-03'], o: 'dm', sure: true, bad: 0 }); eq(q([['a', '12/24/25'], ['b', '2/3/25']]), { d: ['2025-12-24', '2025-02-03'], o: 'md', sure: true, bad: 0 });
    eq(q([['a', '2025-12-24'], ['b', '2025/2/3']]), { d: ['2025-12-24', '2025-02-03'], o: 'iso', sure: true, bad: 0 }); eq(q([['a', '24.12.25'], ['b', '3.2.2025']]).d, ['2025-12-24', '2025-02-03']);
    // Aucun nombre au-dessus de 12 : l'ordre qui garde la liste rangée ; si les deux la gardent, le nombre qui change le plus est le jour (et le doute est dit)
    const o = L => { const r = q(L.map((d, i) => ['t' + i, d])); return [r.o, r.sure]; };
    eq([o(['3/2/25', '12/1/25', '5/1/25']), o(['2/3/25', '1/12/25', '1/5/25'])], [['dm', true], ['md', true]]); eq([o(['12/11/25', '11/11/25', '10/11/25', '1/11/25']), o(['11/12/25', '11/11/25', '11/10/25', '11/1/25'])], [['dm', false], ['md', false]]);
  });
  ok('liste rapide : à défaut, la langue des titres puis celle du téléphone, et le doute est dit ; dates impossibles écartées', () => {
    eq([q([['The Crown : Saison 1 : x', '01/02/2024']], 'en-US'), q([['x', '01/02/2024']], 'en-US'), q([['x', '01/02/2024']], 'fr-FR')].map(r => [r.d[0], r.sure]), [['2024-02-01', false], ['2024-01-02', false], ['2024-02-01', false]]);
    eq(q([['x', '05/05/2024']], 'fr').sure, true); // le même jour dans les deux sens : aucun doute
    eq(q([['a', '24/12/2025'], ['b', '31/02/2025'], ['c', ''], ['d', 'demain'], ['e', '24/12/2077'], ['f', '3/4/2005']]), { d: ['2025-12-24'], o: 'dm', sure: true, bad: 5 });
  });

  /* ---------- Films ou séries ---------- */
  const T = (L, info) => { const M = Nf.classifyTitles(L, info); return t => M.get(t); };
  const FILMS = ['Mission : Impossible', 'Mission: Impossible - Fallout', 'Mission : Impossible 2', 'Spider-Man : Homecoming', 'Spider-Man : Far from Home', 'Spider-Man : No Way Home', 'Star Wars : Épisode IV : Un nouvel espoir', 'Star Wars : Épisode V : L\'Empire contre-attaque', 'Star Wars: Episode VI: Return of the Jedi', 'Star Wars : Épisode IV', 'Star Wars : Épisode V',
    'Kill Bill : Volume 1', 'Kill Bill: Vol. 2', 'Harry Potter et les Reliques de la Mort : 1re partie', 'Harry Potter et les Reliques de la Mort : 2e partie', 'Fear Street : Partie 1 : 1994', 'Fear Street : Partie 2 : 1978', 'Fear Street : Partie 3 : 1666', 'Rebel Moon : Partie 1 : Enfant du feu', 'Rebel Moon – Partie 2 : L\'Entailleuse',
    'Dune : Première partie', 'Dune: Part Two', 'It: Chapter Two', 'John Wick : Chapitre 2', 'John Wick : Chapitre 4', 'The Hunger Games: Mockingjay: Part 1', 'The Hunger Games: Mockingjay: Part 2', 'Twilight, chapitre 5 : Révélation, 2e partie', 'Re:Zero', '3:10 pour Yuma', 'Alien : Covenant', 'Avatar : La Voie de l\'eau', 'Ip Man 4 : Le Dernier Combat', 'Roma', '1917', 'Black Mirror : Bandersnatch', 'Le Seigneur des anneaux : Les Deux Tours : Version longue'];
  // [titre en français, le même en anglais (ou null), série, saison en clair, numéro]
  const EPS = [
    ['The Crown : Saison 1 : Wolferton Splash (Épisode 1)', 'The Crown: Season 1: Wolferton Splash (Episode 1)', 'The Crown', 'Saison 1', 1], ['Dark : Saison 2 : Fins et commencements (Épisode 8)', 'Dark: Season 2: Endings and Beginnings (Episode 8)', 'Dark', 'Saison 2', 8],
    ['La casa de papel : Partie 2 : Épisode 4 (Épisode 4)', 'La casa de papel: Part 2: Episode 4 (Episode 4)', 'La casa de papel', 'Partie 2', 4], ['Le Jeu de la dame : Mini-série : Ouvertures (Épisode 1)', 'Le Jeu de la dame: Limited Series: Openings (Episode 1)', 'Le Jeu de la dame', 'Mini-série', 1],
    ['Black Mirror : Saison 4 : USS Callister (Épisode 1)', 'Black Mirror: Season 4: USS Callister (Episode 1)', 'Black Mirror', 'Saison 4', 1], ['Love, Death & Robots : Volume 1 : L\'avantage de Sonnie (Épisode 1)', 'Love, Death & Robots: Volume 1: Sonnie\'s Edge (Episode 1)', 'Love, Death & Robots', 'Volume 1', 1],
    ['Stranger Things : Stranger Things 3 : Chapitre un : Suzie, tu me reçois ? (Épisode 1)', 'Stranger Things: Stranger Things 3: Chapter One: Suzie, Do You Copy? (Episode 1)', 'Stranger Things', 'Saison 3', 1], ['Stranger Things : Saison 1 : Chapitre un : La disparition de Will Byers (Épisode 1)', null, 'Stranger Things', 'Saison 1', 1],
    ['Avatar : le dernier maître de l\'air : Livre 1 : Le garçon dans l\'iceberg (Épisode 1)', 'Avatar : le dernier maître de l\'air: Book 1: The Boy in the Iceberg (Episode 1)', 'Avatar : le dernier maître de l\'air', 'Livre 1', 1], ['Law & Order: Special Victims Unit: Season 3: Repression (Episode 1)', null, 'Law & Order: Special Victims Unit', 'Saison 3', 1],
    ['American Horror Story : Murder House : Pilote (Épisode 1)', null, 'American Horror Story', 'Murder House', 1], ['American Horror Story : Asylum : Bienvenue à Briarcliff (Épisode 1)', null, 'American Horror Story', 'Asylum', 1], ['Monstre : L\'histoire de Jeffrey Dahmer : Épisode 1 (Épisode 1)', null, 'Monstre : L\'histoire de Jeffrey Dahmer', '', 1],
    ['13 Reasons Why : Saison 1 : Cassette 1, face A (Épisode 1)', null, '13 Reasons Why', 'Saison 1', 1], ['1983 : Saison 1 : Le piège (Épisode 1)', null, '1983', 'Saison 1', 1], ['Formula 1 : Pilotes de leur destin : Saison 3 : L\'argent est roi (Épisode 2)', null, 'Formula 1 : Pilotes de leur destin', 'Saison 3', 2], ['L\'Attaque des Titans : Saison finale : Le renversement (Épisode 3)', null, 'L\'Attaque des Titans', 'Dernière saison', 3],
    ['La Méthode Kominsky : Saison 2 : Chapitre 10 : La fin (Épisode 2)', null, 'La Méthode Kominsky', 'Saison 2', 2], ['Money Heist: Part 5 Volume 1: The End of the Road (Episode 1)', null, 'Money Heist', 'Partie 5', 1], ['Le Serpent : Mini-série : Épisode 0 (Épisode 0)', null, 'Le Serpent', 'Mini-série', 0], ['Ragnarök : Saison 1 : Un vrai garçon (Épisode 5)', null, 'Ragnarök', 'Saison 1', 5],
  ];
  ok('films ou séries : 37 films restent des films, même avec des deux-points, un volume, une partie ou un épisode', () => {
    const c = T(FILMS.concat(EPS.map(x => x[0])));
    for (const f of FILMS) eq([f, c(f).s, c(f).name], [f, 0, f]);
  });
  ok('films ou séries : une série garde son nom et ses saisons, en français comme en anglais, sans épisode en double', () => {
    const c = T(FILMS.concat(EPS.flatMap(x => x.slice(0, 2).filter(Boolean))));
    for (const [fr, en, name, season, e] of EPS) {
      const r = c(fr); eq([fr, r.s, r.name, r.sl, r.e], [fr, 1, name, season, e]);
      if (en) { const x = c(en); eq([en, x.s, x.key, x.sl, x.id], [en, 1, r.key, r.sl, r.id]); }
    }
  });
  ok('films ou séries : sans numéro d\'épisode (liste rapide), les étiquettes ambiguës demandent une preuve', () => {
    let c = T(['Chef\'s Table : Volume 1 : Massimo Bottura', 'Chef\'s Table : Volume 1 : Dan Barber', 'Kill Bill : Volume 1', 'Kill Bill : Volume 2', 'Élite : Partie 1 : Épisode 1', 'Berlin : Partie 1 : Un seul titre', 'Baby Reindeer : Épisode 3', 'Baby Reindeer : Épisode 4', 'Solitaire : Épisode 2']);
    eq(['Chef\'s Table : Volume 1 : Massimo Bottura', 'Kill Bill : Volume 1', 'Élite : Partie 1 : Épisode 1', 'Berlin : Partie 1 : Un seul titre', 'Baby Reindeer : Épisode 3', 'Solitaire : Épisode 2'].map(t => c(t).s), [1, 0, 1, 0, 1, 0]);
    // Le nom d'une série déjà prouvée suffit pour le reste ; le numéro se retrouve par le titre
    c = T(['La casa de papel : Partie 1 : Faire bonne figure (Épisode 1)', 'La casa de papel : Partie 2 : Un seul titre', 'The Crown : Saison 1 : Gelignite (Épisode 6)', 'The Crown: Season 1: Gelignite', 'The Crown : Saison 1 : Assassins']);
    eq(c('La casa de papel : Partie 2 : Un seul titre').s, 1); eq([c('The Crown: Season 1: Gelignite').id, c('The Crown : Saison 1 : Assassins').e], [c('The Crown : Saison 1 : Gelignite (Épisode 6)').id, null]);
  });
  ok('films ou séries : saisons qui ont un nom, sans étiquette ni numéro : assez de titres, et trop courts pour des films', () => {
    const ahs = ['Pilote', 'Home Invasion', 'Murder House', 'Halloween'].map(t => 'American Horror Story : Murder House : ' + t), mi = ['Fallout', 'Rogue Nation', 'Protocole fantôme', 'Dead Reckoning', 'The Final Reckoning', 'Le film'].map(t => 'Mission : Impossible : ' + t);
    let c = T(ahs.concat(mi), t => ({ len: /Horror/.test(t) ? 2700 : 7800, days: ['2024-01-01'] }));
    eq([c(ahs[0]).s, c(ahs[0]).name, c(mi[0]).s], [1, 'American Horror Story : Murder House', 0]);
    // Sans durée : au moins cinq titres, dont deux le même jour
    c = T(mi, (t => { let i = 0; return () => ({ len: 0, days: ['2024-01-0' + ++i] }); })()); eq(c(mi[0]).s, 0);
  });
  ok('films ou séries : titres hostiles ou démesurés, sans erreur ni boucle', () => {
    const L = ['', ' : ', ': : :', '(Épisode 3)', 'Saison 1', 'Saison 1 : Saison 2 : Saison 3', '__proto__ : Saison 1 : x (Épisode 1)', 'constructor', 'toString : Partie 1 : a', 'toString : Partie 1 : b', '日本沈没 : シーズン1', '🎬 : Saison 1 : 🎬 (Épisode 1)', 'a'.repeat(500), ': '.repeat(250), 'x (Épisode 99999)', '%%% : Saison 1 : a (Épisode 1)'], c = T(L);
    for (const t of L) { const r = c(t); assert.ok(r && (r.s === 0 || r.s === 1) && typeof r.key === 'string' && typeof r.name === 'string', t); }
    eq([c('__proto__ : Saison 1 : x (Épisode 1)').name, c('🎬 : Saison 1 : 🎬 (Épisode 1)').s], ['__proto__', 1]);
  });
  ok('appareils : grandes familles, télé comprise quand elle tourne sous Android ou chez Apple', () => {
    const f = Object.entries({ tv: ['Samsung 2018 Kant-M UHD TV Smart TV', 'Apple TV 4K', 'Android TV Box', 'Chromecast', 'Amazon Fire TV Stick', 'Roku Express', 'Free Freebox Set Top Box', 'LG webOS', 'Philips 2020 Saphi', 'Google TV'], web: ['Chrome PC (Cadmium)', 'Firefox MAC (Cadmium)', 'Microsoft Edge Windows', 'Safari MAC'],
      ios: ['Apple iPhone 12', 'iPad Pro 11'], android: ['Android DefaultWidevineL3Phone Android Phone', 'Google Pixel 7', 'Samsung Galaxy S9'], console: ['Sony PS4 Game Console', 'PlayStation 5', 'Xbox One', 'Nintendo Wii'], autre: ['Truc inconnu', ''] });
    for (const [k, L] of f) for (const d of L) eq([d, Nf.deviceFamily(d)], [d, k]); eq(Object.keys(Nf.FAMILIES).length, 6);
  });

  /* ---------- Statistiques, comptées à la main ---------- */
  const L0 = (y, m, d, h = 12, mi = 0, s = 0) => new Date(y, m - 1, d, h, mi, s).getTime(); // heure du téléphone : vrai quel que soit le fuseau
  let k = 0;
  const V = (tm, s, t, x = {}) => ({ a: 'p1', tm, h: 'h' + k++, t, s, b: x.b != null ? x.b : s, ...x }), ep = (n, sh = 'Dark') => `${sh} : Saison 1 : Titre ${n} (Épisode ${n})`;
  const W = [
    V(L0(2024, 3, 2, 14), 3000, ep(1)), V(L0(2024, 3, 2, 14, 52), 3000, ep(2), { x: 1 }), V(L0(2024, 3, 2, 15, 45), 1200, ep(3), { x: 1 }), V(L0(2024, 3, 2, 17), 1800, ep(3), { b: 3000 }), // une pause de 55 minutes : toujours le même marathon
    V(L0(2024, 3, 2, 18, 31), 3000, ep(4)), // plus d'une heure après la fin : fini
    V(L0(2024, 3, 3, 0, 30), 3000, ep(5)), V(L0(2024, 3, 3, 1, 25), 200, ep(6)), // la nuit du 2 au 3
    V(L0(2024, 3, 9, 20), 6600, 'Roma'), V(L0(2024, 5, 9, 20), 3000, 'Roma'), V(L0(2024, 5, 10, 20), 3600, 'Roma', { b: 6600 }), V(L0(2024, 6, 9, 20), 100, 'Roma'), // vu deux fois ; le dernier essai ne va pas loin
    V(L0(2024, 6, 1, 20), 900, 'Okja'), V(L0(2024, 6, 2, 20), 5400, 'Black Mirror : Bandersnatch', { x: 2, c: 'ES' }),
    V(L0(2024, 6, 3, 20), 45, 'Bird Box'), V(L0(2024, 6, 3, 20, 5), 59, 'The Crown : Saison 1 : Titre (Épisode 1)'), V(L0(2024, 6, 3, 20, 10), 30, 'Bande-annonce', { k: 'TRAILER' }), V(L0(2024, 6, 3, 20, 11), 700, 'x_hook_y', { k: 'HOOK' }), V(L0(2024, 6, 3, 20, 25), 20, 'Truc', { k: 'NOUVEAU' }),
    V(L0(2024, 6, 4, 20), undefined, ep(7), { b: 100 }), { a: 'p1', tm: Date.UTC(2024, 6, 1, 12), h: 'q1', t: 'Interstellar', q: 1 },
  ];
  const lst = [['Roma', '2024-01-01'], ['Dark', '2024-01-02'], ['Bird Box', '2024-01-03'], ['The Crown', '2024-01-04'], ['Cobra Kai', '2023-06-01'], ['Interstellar', ''], ['roma', '2024-02-01']].map(([t, d], i) => ({ a: 'p1', id: 'l' + i, t, d }));
  const A = Nf.buildAgg(W, { list: lst, at: '2024-07-01' }), main = 6600 + 3000 + 3600 + 100 + 900 + 5400 + 3000 * 4 + 1200 + 1800 + 200;
  ok('statistiques : visionnages d\'au moins une minute, bandes-annonces et faux départs comptés à part, jamais dans les heures', () => {
    eq([A.n, A.sec, A.noDur, A.quick], [15, main, 1, 1]); eq([A.short, A.sup], [[2, 104], { TRAILER: [1, 30], HOOK: [1, 700], NOUVEAU: [1, 20] }]);
    eq([A.auto, A.inter], [2, [['Black Mirror : Bandersnatch', 1, 5400, 'f|black mirror bandersnatch']]]); eq(A.years, { 2024: [15, main, 8, 7] }); eq(Object.values(A.months).reduce((t, m) => t + m[1], 0), main);
    eq(A.heat.reduce((t, v) => t + v, 0), 14); eq(A.land, [['ES', 1, 5400]]); eq([A.nEps, A.series.map(e => [e[1], e[2], e[4]])], [7, [['Dark', 8, 7]]]); eq(Nf.supOf(A).map(x => x[0]).sort(), ['aperçus automatiques', 'autres vidéos annexes', 'bandes-annonces']);
  });
  ok('statistiques : marathons au plus une heure entre deux épisodes, un épisode à peine ouvert n\'y compte pas', () => {
    eq([A.run.n, A.run.top[0].slice(0, 5)], [1, ['s|dark', 'Dark', 3, 9000, L0(2024, 3, 2, 14)]]); eq(A.series[0][9], 3);
    const id = r => r.t, far = () => 3000, run = L => Nf.marathonsOf(L, id, far);
    eq(run([V(0, 3000, 'a'), V(3000e3, 3000, 'b')]), []); eq(run([V(0, 3000, 'a'), V(3e6, 3000, 'a'), V(6e6, 3000, 'b')]), []); // trois lignes, deux épisodes
    eq(run([V(0, 3000, 'a'), V(3e6 + 36e5, 3000, 'b'), V(9e6 + 36e5, 200, 'c'), V(10e6 + 36e5, 3000, 'd')]).map(x => [x.n, x.sec]), [[3, 9200]]); eq(run([{ ...V(0, 1, 'a'), q: 1 }, V(1, undefined, 'b')]), []);
  });
  ok('statistiques : relectures lues dans les signets, films jamais dépassés la 20e minute, nuit la plus longue', () => {
    const roma = A.films.find(f => f[1] === 'Roma'); eq([roma[2], roma[3], roma[6]], [4, 13300, 2]); eq(A.again.top, [['Roma', 'f|roma', 2]]); eq(A.stopped, 1); // Okja
    const p = L => Nf.passesOf(L.map(([s, b]) => ({ s, b }))); eq([p([[6000, 6000]]), p([[6000, 6000], [6000, 6000]]), p([[3000, 3000], [3000, 6000]]), p([[6000, 6000], [60, 60]]), p([[300, 300], [300, 300]]), p([[6000, 6000], [6000, 6000], [200, 200], [5800, 6000]]), p([])], [1, 2, 1, 1, 1, 3, 1]);
    eq([A.night.dk, A.night.sec, A.night.top[1]], ['2024-03-02', 3200, 'Dark']); eq(A.bestDay.dk, '2024-03-02'); eq(A.streak, { n: 2, from: '2024-03-02', to: '2024-03-03' }); // le 3 juin, rien n'a tenu une minute : la série du 1er s'arrête au 2
  });
  ok('statistiques : Ma liste, titre vu, à peine ouvert ou jamais lancé, sous son nom ou celui de sa série', () => {
    eq([A.list.n, A.list.seen, A.list.brief, A.list.never], [7, 4, 2, 1]); eq(A.list.rows.map(r => [r[0], r[2]]), [['Cobra Kai', 0], ['Bird Box', 1], ['The Crown', 1], ['Roma', 2], ['Dark', 2], ['roma', 2], ['Interstellar', 2]]);
    const two = Nf.buildAgg(W, { list: [{ a: 'p2', id: 'x', t: 'Roma', d: '' }] }); eq([two.list.never, two.list.seen], [1, 0]); // un autre profil l'a vu, pas celui qui l'a ajouté
  });
  const sr = (tm, q, d, act, a = 'p1') => ({ a, tm, h: 'z' + k++, q, d, k: act }), MN = 60000, t0 = L0(2024, 5, 1, 20);
  ok('statistiques : recherches regroupées à la demi-heure, suivies d\'une lecture ou non, avec et sans texte tapé', () => {
    const S = Nf.searchStats([sr(t0, 'dark', 'Dark', 'select'), sr(t0 + MN, 'Dark', 'Dark', 'play'), sr(t0 + 60 * MN, 'dark', 'Dark', 'select'), sr(t0 + 2 * MN, 'dark', 'Dark', 'select', 'p2'), sr(t0 + 3 * MN, '', 'Roma', 'play'), sr(t0 + 4 * MN, '', 'Okja', 'add'), sr(t0 + 5 * MN, 'okj', 'Okja', 'supplemental-play')]);
    eq([S.rows, S.n, S.typed, S.played, S.distinct], [7, 6, 4, 2, 2]); eq(S.end, { play: 2, download: 0, add: 1, trailer: 1, open: 2 }); eq(S.top.map(x => x.slice(0, 3)), [['dark', 3, 1], ['okj', 1, 0]]); eq(Nf.searchStats([]), null);
  });
  const nt = (tm, t, kind, v) => ({ a: 'p1', tm, h: 'n' + k++, t, k: kind, v });
  ok('statistiques : notes des deux époques, la dernière compte, un pouce retiré ne compte plus', () => {
    const R = Nf.ratingStats([nt(1e12, 'Roma', 'star', 2), nt(2e12, 'roma', 'star', 5), nt(1e12, 'Dark', 'star', 4), nt(2e12, 'Roma', 'thumb', 3), nt(2e12, 'Dark', 'thumb', 2), nt(3e12, 'Dark', 'thumb', 0), nt(3e12, 'Okja', 'thumb', 1)], () => '');
    eq(R.star, { n: 2, dist: [0, 0, 0, 1, 1], sum: 9, off: 0, first: 1e12, last: 2e12 }); eq(R.thumb, { n: 2, up: 0, down: 1, love: 1, off: 1, first: 2e12, last: 3e12 }); eq(R.list.length, 4); eq(Nf.ratingStats([], () => ''), null);
  });
  const FOYER = F.household(), rows = FOYER.view.map((r, i) => ({ a: r.p, tm: r.tm, h: 'v' + i, t: r.t, s: r.s, b: r.b, d: r.d, c: (r.c || 'FR').slice(0, 2), x: /None/.test(r.at || '') ? 1 : /branched/.test(r.at || '') ? 2 : 0, ...(r.k ? { k: r.k } : /_hook_/.test(r.t) ? { k: 'HOOK' } : {}) }));
  const X = { searches: FOYER.search.map((r, i) => ({ a: r.p, tm: r.tm, h: 's' + i, q: r.q, d: r.d, k: r.k })), ratings: FOYER.rate.map((r, i) => ({ a: r.p, tm: r.tm, h: 'r' + i, t: r.t, k: r.k, v: r.v })), list: FOYER.list.map((r, i) => ({ a: r.p, id: 'l' + i, t: r.t, d: r.at })), at: '2026-12-19' };
  const G = Nf.buildAgg(rows, X), an = Nf.anecdotes(G);
  ok('statistiques d\'un foyer entier : totaux recomptés autrement, ordre d\'arrivée sans effet', () => {
    const M = FOYER.view.filter(r => !r.k && !/_hook_/.test(r.t) && r.s >= 60), sum = L => L.reduce((t, r) => t + r.s, 0), sup = FOYER.view.filter(r => r.k || /_hook_/.test(r.t)), low = FOYER.view.filter(r => !r.k && !/_hook_/.test(r.t) && r.s < 60);
    eq([G.n, G.sec, G.short], [M.length, sum(M), [low.length, sum(low)]]); eq(Object.values(G.sup).reduce((t, v) => [t[0] + v[0], t[1] + v[1]], [0, 0]), [sup.length, sum(sup)]);
    eq([G.series.reduce((t, e) => t + e[3], 0) + G.films.reduce((t, e) => t + e[3], 0), G.dev.reduce((t, e) => t + e[2], 0), Object.values(G.days).reduce((t, v) => t + v[1], 0)], [sum(M), sum(M), sum(M)]);
    const refs = new Set(M.map(r => r.ref || r.t)), shows = new Set(M.filter(r => r.ref).map(r => r.ref.split('|')[0])); eq([G.nEps + G.films.length, G.series.length], [refs.size, shows.size]); // chaque épisode compté une fois, en français comme en anglais
    const back = Nf.buildAgg(rows.slice().reverse(), { ...X, searches: X.searches.slice().reverse() }), strip = o => JSON.stringify({ ...o, at: 0 }); eq(strip(back), strip(G));
  });
  ok('anecdotes : au moins seize, toutes vraies, jamais vides, titres et recherches toujours signalés à flouter', () => {
    assert.ok(an.length >= 16, an.map(a => a.id).join(', ')); eq(new Set(an.map(a => a.id)).size, an.length);
    const names = G.series.map(e => e[1]).concat(G.films.map(e => e[1]), G.search.top.map(x => x[0]), G.list.rows.map(r => r[0])).filter(x => x.length > 3).map(x => [x, new RegExp('(?<![\\p{L}\\p{N}])' + x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?![\\p{L}\\p{N}])', 'u')]);
    for (const a of an) {
      assert.ok(!/undefined|NaN|null|Infinity|\[object/.test(a.text) && /[.!?»]$/.test(a.text), a.id + ' : ' + a.text); assert.ok(['content', 'rieur', 'surpris', 'nuit', 'fier', 'pensif', 'nostalgique'].includes(a.mood), a.id);
      let left = a.text; for (const h of a.hide) { assert.ok(a.text.includes(h), a.id + ' : « ' + h + ' » absent du texte'); left = left.split(h).join('…'); } for (const [w, re] of names) assert.ok(!re.test(left), `${a.id} montre « ${w} » sans le flouter`);
    }
    const by = Object.fromEntries(an.map(a => [a.id, sp(a.text)])), get = id => { assert.ok(by[id], id); return by[id]; };
    assert.ok(get('temps').includes(sp(Math.round(G.sec / 3600).toLocaleString('fr-FR')) + ' heures')); assert.ok(get('cimetiere').startsWith(`${G.list.never} titres`)); assert.ok(get('interactif').startsWith('3 lectures')); assert.ok(get('annonces').startsWith(sp(Nf.supOf(G).reduce((t, x) => t + x[1], 0).toLocaleString('fr-FR')) + ' aperçus'));
    for (const id of ['devoree', 'marathon', 'nuit', 'patience', 'faux-departs', 'tout-seul', 'revu', 'journee', 'appareil', 'pays', 'recherche', 'conversion', 'pouces', 'etoiles', 'fidele', 'premier', 'heure', 'mois']) get(id);
    eq(Nf.anecdotes(null), []); eq(Nf.anecdotes(Nf.buildAgg([], {})), []);
  });
  ok('anecdotes d\'une liste rapide : ni heure, ni durée, ni nuit, ni marathon', () => {
    const Q = rows.filter(r => r.a === 'Camille' && !r.k && r.s >= 60).map((r, i) => ({ a: 'q', tm: Date.UTC(new Date(r.tm).getFullYear(), new Date(r.tm).getMonth(), new Date(r.tm).getDate(), 12), h: 'q' + i, t: r.t, q: 1 })), g = Nf.buildAgg(Q, {}), L = Nf.anecdotes(g);
    eq([g.sec, g.quick, g.heat.reduce((t, v) => t + v, 0), g.night, g.run.n, g.dev.length], [0, Q.length, 0, null, 0, 0]); assert.ok(L.length >= 4, L.map(a => a.id).join()); for (const a of L) { assert.ok(!/\d ?h\b|\bmin\b|heure|nuit|traite|d'affilée/.test(a.text), a.text); assert.ok(!['temps', 'marathon', 'nuit', 'heure', 'appareil'].includes(a.id)); }
  });
  ok('constats Netflix : une phrase par chiffre, silencieux sous le seuil', () => {
    const t = (kind, d) => { const x = E.quip(kind, d); return x && sp(x.fact + ' ' + x.line); };
    eq([t('heures', { sec: 20150674 }), t('marathon', { n: 12 }), t('marathon', { n: 18 }), t('cimetiere', { n: 45 }), t('annonces', { sec: 106800 }), t('toutseul', { n: 3138 })], ['5 597 heures de visionnage. À 35 heures par semaine, c\'est 159 semaines de travail. Congés non compris.', '12 épisodes d\'affilée. « Encore un, et au lit. »', '18 épisodes d\'affilée. « Encore un » a fini par vouloir dire « tous ».', '45 titres de Ma liste jamais lancés. À un par soir, il faudrait 45 jours pour en venir à bout.', '1 jour d\'aperçus et de bandes-annonces. De la réclame pour un service déjà payé.', '3 138 visionnages lancés tout seuls. La télécommande a connu des périodes calmes.']);
    for (const [kind, d] of [['heures', { sec: 359999 }], ['marathon', { n: 5 }], ['cimetiere', { n: 19 }], ['annonces', { sec: 3599 }], ['toutseul', { n: 99 }]]) eq([E.quip(kind, d), E.quip(kind, {}), E.quip(kind, null)], [null, null, null]);
  });
  ok('durées en clair, et bilan en image : des nombres et des dates, jamais un titre, un profil ni une recherche', () => {
    eq([0, 59, 2700, 3600, 8040, 360000, 20150674].map(s => sp(Nf.hm(s))), ['0 min', '1 min', '45 min', '1 h', '2 h 14', '100 h', '5 597 h']); eq([Nf.landName('FR'), Nf.landName('ES'), Nf.landName('??')], ['France', 'Espagne', '??']);
    const R = Nf.cardRows(G, 2025); eq(R.map(r => r.k), ['time', 'view', 'search']); const out = JSON.stringify(R); for (const w of ['Camille', 'Sacha', 'Dark', 'Ozark', 'Roma', G.search.top[0][0] + '"']) assert.ok(!out.includes(w), w);
    eq(Object.entries(R[1].months).reduce((t, [m, v]) => t + (m.startsWith('2025') ? v : 0), 0), G.years[2025][0]); eq(Nf.cardRows(null, 2025), []);
  });

  /* ---------- Import, dans le vrai fil d'arrière-plan ---------- */
  const TWO = { view: [{ p: 'Camille', tm: F.U(2025, 5, 1, 20), s: 3000, t: 'Roma' }, { p: 'Camille', tm: F.U(2025, 5, 2, 20), s: 30, t: 'Okja' }, { p: 'Sacha', tm: F.U(2025, 6, 1, 20), s: 3000, t: 'Dark : Saison 1 : Secrets (Épisode 1)' }], search: [{ p: 'Sacha', q: 'dark', d: 'Dark', k: 'play', tm: F.U(2025, 6, 1, 19, 59) }], list: [{ p: 'Camille', t: 'Élite', at: '2025-01-01' }] };
  const one = thread(), r1 = await one.import([F.archive(TWO)], { profils: x => x.list.filter(p => p.name === 'Camille').map(p => p.u) }), cut = thread(); await cut.import([F.archive(TWO)], { profils: null }); const solo = thread(), r2 = await solo.import([F.archive({ view: TWO.view.slice(0, 2) })]);
  ok('import : les profils sont proposés avant d\'écrire, seul celui qui est coché entre dans la base, rien des autres', () => {
    eq(one.asked.map(x => x.kind), ['profils']); eq(one.asked[0].list.map(p => [p.name, p.n, p.aside, p.s, p.l, p.known]).sort(), [['Camille', 1, 1, 0, 1, false], ['Sacha', 1, 0, 1, 0, false]]); assert.ok(r1.res, r1.error);
    const m = r1.res.mods[0]; eq([m.plat, m.added, m.left, m.profiles.map(p => p.name)], ['netflix', { w: 2, s: 0, r: 0, l: 1 }, 1, ['Camille']]); const all = JSON.stringify(one.db.all()); assert.ok(!/Sacha|Secrets|dark/.test(all)); eq(one.db.dump('nfw').length, 2); eq(one.db.dump('nfl').length, 1);
    for (const [n, v] of Object.entries(F.SECRETS)) assert.ok(!all.includes(v), n + ' est arrivé dans la base');
    eq(cut.db.dump('nfw').length + cut.db.dump('nfacc').length, 0); eq([solo.asked.length, r2.res.mods[0].profiles.length], [0, 1]); // un seul profil : aucune question
  });
  ok('module Netflix : cinq magasins à lui, aucun nom d\'archive, de colonne ni de dossier pris au hasard, version commune', () => {
    const P = E.MODULES.netflix; eq([P.id, P.label, P.short, P.accStore], ['netflix', 'Netflix', 'Netflix', 'nfacc']); eq(Object.keys(P.stores), ['nfw', 'nfs', 'nfr', 'nfl', 'nfacc']); for (const s of Object.keys(P.stores)) assert.ok(E.STORES[s], s); eq([P.VERSION, P.api.VERSION], [E.VERSION, E.VERSION]);
    assert.ok(P.rebuiltKv.test('nfagg|x') && P.rebuiltKv.test('nfcorpus|*') && P.aggvKv.test('nfaggv|nf') && !P.rebuiltKv.test('nfaggv|nf')); assert.ok(!/fetch\(|XMLHttpRequest|https?:\/\//.test(src('nf-engine.js')));
  });
}
