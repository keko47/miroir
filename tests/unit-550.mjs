// Tests unitaires de la 5.5.0 : lecteur de tableaux en flux, moteur Netflix (lecture, films ou séries, statistiques, anecdotes), import (lancés par unit.mjs)
import * as F from './fixtures-nf.mjs';
import { thread, file, E as FE } from './fil.mjs';
import { readZip, makeZip } from './zip.mjs';
import { readdirSync } from 'node:fs';
import { tiktokExport1 } from './fixtures-tt.mjs';
import { backupFile } from './fixtures-523.mjs';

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
    // Aucun nombre au-dessus de 12 : l'ordre qui garde la liste rangée, dit certain à partir de six dates ; si les deux la gardent, le nombre qui change le plus est le jour (et le doute est dit)
    const o = L => { const r = q(L.map((d, i) => ['t' + i, d])); return [r.o, r.sure]; };
    eq([o(['3/2/25', '12/1/25', '5/1/25']), o(['2/3/25', '1/12/25', '1/5/25'])], [['dm', false], ['md', false]]); eq([o(['9/3/25', '4/3/25', '11/2/25', '3/2/25', '12/1/25', '5/1/25']), o(['3/9/25', '3/4/25', '2/11/25', '2/3/25', '1/12/25', '1/5/25'])], [['dm', true], ['md', true]]);
    // Mélangée par un tableur : l'autre ordre peut sembler mieux rangé ; deux façons d'écrire dans le même fichier : jamais certain
    eq([o(['05/12/2021', '05/06/2021', '07/06/2021', '07/06/2021', '06/09/2021', '06/10/2021'])[1], o(['24/12/2021', '12/23/2021', '05/12/2021', '04/12/2021', '03/12/2021', '02/12/2021', '01/12/2021'])[1]], [false, false]); eq([o(['12/11/25', '11/11/25', '10/11/25', '1/11/25']), o(['11/12/25', '11/11/25', '11/10/25', '11/1/25'])], [['dm', false], ['md', false]]);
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
    eq([A.auto, A.inter], [2, [['Black Mirror : Bandersnatch', 1, 5400, 'f|black mirror bandersnatch']]]); eq(A.years, { 2024: [15, main, 8, 7, A.series.reduce((t, e) => t + e[3], 0)] }); eq(Object.values(A.months).reduce((t, m) => t + m[1], 0), main);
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
    const Lz = [{ a: 'p2', id: 'x', t: 'Roma', d: '' }], other = { ...W[0], a: 'p2', t: 'Okja', s: 3000, k: '', h: 'autre' }, two = Nf.buildAgg([...W, other], { list: Lz }), none = Nf.buildAgg(W, { list: Lz }); eq([two.list.told, two.list.never, two.list.seen], [1, 1, 0]); // un autre profil l'a vu, pas celui qui l'a ajouté
    eq([none.list.told, none.list.never, none.list.rows[0][2]], [0, 0, 3]); // aucun visionnage de ce profil : on ne peut rien en dire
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
  const one = thread(), r1 = await one.import([F.archive(TWO)], { profils: x => x.list.filter(p => p.name === 'Camille').map(p => p.u) }), cut = thread(), rc = await cut.import([F.archive(TWO), tiktokExport1()], { profils: null }); const solo = thread(), r2 = await solo.import([F.archive({ view: TWO.view.slice(0, 2) })]);
  ok('import : les profils sont proposés avant d\'écrire, seul celui qui est coché entre dans la base, rien des autres', () => {
    eq(one.asked.map(x => x.kind), ['profils']); eq(one.asked[0].list.map(p => [p.name, p.n, p.aside, p.s, p.l, p.known]).sort(), [['Camille', 1, 1, 0, 1, false], ['Sacha', 1, 0, 1, 0, false]]); assert.ok(r1.res, r1.error);
    const m = r1.res.mods[0]; eq([m.plat, m.added, m.left, m.profiles.map(p => p.name)], ['netflix', { w: 2, s: 0, r: 0, l: 1 }, 1, ['Camille']]); const all = JSON.stringify(one.db.all()); assert.ok(!/Sacha|Secrets|dark/.test(all)); eq(one.db.dump('nfw').length, 2); eq(one.db.dump('nfl').length, 1);
    for (const [n, v] of Object.entries(F.SECRETS)) assert.ok(!all.includes(v), n + ' est arrivé dans la base');
    eq([rc.res.cancelled, rc.res.mods.length, cut.db.writes], [true, 0, 0]); // annuler annule tout l'import, l'archive TikTok choisie avec comprise
    eq([solo.asked.length, r2.res.mods[0].profiles.length], [0, 1]); // un seul profil : aucune question
  });

  /* ---------- Réimport, profils ajoutés plus tard, liste rapide puis archive complète, sauvegarde ---------- */
  const H = F.household({ from: F.U(2024, 9, 1), to: F.U(2026, 3, 1), scale: 0.8 }), T1 = F.U(2025, 6, 15, 12), OLD = F.archive(F.until(H, T1), { name: 'ancienne.zip', root: '111/' }), NEW = F.archive(H, { name: 'recente.zip' });
  // Une base, à l'identifiant des profils et à l'ordre des imports près
  const NFS = ['nfw', 'nfs', 'nfr', 'nfl'], state = t => { const nm = Object.fromEntries(t.db.dump('nfacc').map(a => [a.u, a.name])); return Object.fromEntries(NFS.map(k => [k, t.db.dump(k).map(r => JSON.stringify({ ...r, a: nm[r.a] })).sort()])); };
  const same = (x, y, what) => { for (const k of NFS) eq([what, k, x[k].length], [what, k, y[k].length]); eq([what, x], [what, y]); };
  const agg = (t, u) => { const r = t.db.dump('kv').find(x => x.k === 'nfagg|' + u); return r && { ...r.v, at: 0 }; }, by = (t, name) => t.db.dump('nfacc').find(a => a.name === name), added = r => { assert.ok(r.res && !r.res.errors.length, JSON.stringify(r).slice(0, 400)); return r.res.mods[0]; };
  const ref = thread(), refR = added(await ref.import([NEW])), REF = state(ref);
  const grow = thread(), g1 = added(await grow.import([OLD])), g2 = added(await grow.import([NEW])), gS = state(grow), g3 = added(await grow.import([NEW])), g4 = added(await grow.import([OLD])), gE = state(grow);
  const pair = thread(), p1 = added(await pair.import([NEW, OLD]));
  ok('réimport : une archive plus récente n\'ajoute que les nouveautés ; la même, ou une plus ancienne, n\'ajoute rien', () => {
    same(gS, REF, 'ancienne puis récente'); same(gE, REF, 'puis la même et l\'ancienne'); same(state(pair), REF, 'les deux d\'un coup');
    eq([g1.added.w + g2.added.w, g1.added.s + g2.added.s, g1.added.r + g2.added.r], [refR.added.w, refR.added.s, refR.added.r]); assert.ok(g1.added.w > 100 && g2.added.w > 100); eq([g3.added, g4.added], [{ w: 0, s: 0, r: 0, l: 0 }, { w: 0, s: 0, r: 0, l: 0 }]); eq([g2.older, g3.older, g4.older], [false, false, true]);
    eq(p1.added, refR.added); const u = by(ref, 'Camille').u; eq(agg(grow, by(grow, 'Camille').u), agg(ref, u)); eq(agg(grow, '*'), agg(ref, '*'));
  });
  const late = thread(), l1 = added(await late.import([NEW], { profils: q => [q.list.find(p => p.name === 'Camille').u] })), alone = JSON.stringify(late.db.all()), l2 = added(await late.import([NEW], { profils: q => q.list.filter(p => p.known || p.name === 'Sacha').map(p => p.u) }));
  const lone = thread(), l3 = added(await lone.import([F.archive(F.onlyProfile(H, 'Camille'))]));
  ok('profil ajouté plus tard : le premier est déjà coché, le second arrive entier, rien n\'est compté deux fois', () => {
    assert.ok(!/Sacha|Les enfants/.test(alone)); eq([l1.left, l1.added], [2, l3.added]); same(state(late), Object.fromEntries(NFS.map(k => [k, REF[k].filter(r => !r.includes('"Les enfants"'))])), 'deux profils');
    eq(late.asked[1].list.map(p => [p.name, p.known]).sort(), [['Camille', true], ['Les enfants', false], ['Sacha', false]]); eq(l2.profiles.map(p => [p.name, p.fresh, p.added.w > 0]).sort(), [['Camille', false, false], ['Sacha', true, true]]);
    eq(agg(late, by(late, 'Camille').u), agg(ref, by(ref, 'Camille').u)); // les statistiques d'un profil ne dépendent pas des autres
  });
  const named = JSON.parse(JSON.stringify(H).replaceAll('"p":"Camille"', '"p":"Cam ✨"')), ren = thread(); await ren.import([OLD]); const uC = by(ren, 'Camille').u, r9 = added(await ren.import([F.archive(named)]));
  ok('profil renommé entre deux archives : reconnu à ses heures de visionnage, sans doublon, et c\'est dit', () => {
    eq([by(ren, 'Camille'), by(ren, 'Cam ✨').u], [undefined, uC]); eq(r9.profiles.find(p => p.u === uC).was, 'Camille'); same(Object.fromEntries(NFS.map(k => [k, state(ren)[k].map(r => r.replace('Cam ✨', 'Camille')).sort()])), REF, 'renommé');
  });
  const LIST = F.quickOf(H, 'Camille', 'fr'), qk = thread(), q1 = added(await qk.import([LIST])), qA = agg(qk, qk.db.dump('nfacc')[0].u), q2 = added(await qk.import([NEW])), qS = state(qk), q3 = added(await qk.import([LIST])), both = thread(), q4 = added(await both.import([LIST, NEW]));
  ok('liste rapide, puis archive complète : chaque ligne sans heure ni durée laisse la place à la vraie, sans doublon ; l\'inverse n\'ajoute rien', () => {
    const N = q1.added.w; assert.ok(N > 100); eq([qA.n, qA.quick, qA.sec, qA.heat.some(Boolean), qA.run.n, qA.night, qA.dev, qA.list], [N, N, 0, false, 0, null, [], null]); eq([q1.quick[0].sure, q1.quick[0].order, q1.profiles[0].name], [true, 'dm', '']);
    eq(qk.asked[0].list.find(p => p.name === 'Camille').quick, true); eq(q2.upgraded, N); same(qS, REF, 'liste puis archive'); eq([q3.added.w, q3.quick[0].into], [0, 'Camille']); same(state(qk), REF, 'puis encore la liste'); eq(q4.added.w, refR.added.w); same(state(both), REF, 'les deux d\'un coup');
  });
  const part = F.archive(F.onlyProfile(F.until(H, T1), 'Camille')), mix = thread(); await mix.import([part]); const m1 = added(await mix.import([LIST])), mA = agg(mix, by(mix, 'Camille').u);
  ok('archive complète, puis liste rapide plus récente : seuls les titres d\'après l\'archive s\'ajoutent, comptés sans durée', () => { const n0 = H.view.filter(r => r.p === 'Camille' && !r.k && !/_hook_/.test(r.t) && r.s >= 60 && r.tm > T1).length; assert.ok(n0 > 20); eq(m1.quick[0].into, 'Camille'); assert.ok(m1.added.w > 0 && m1.added.w <= n0, `${m1.added.w} / ${n0}`); eq([mA.quick, mA.quick + mA.series.length > 0], [m1.added.w, true]); eq(mA.sec, agg(mix, by(mix, 'Camille').u).sec); });
  // Une liste qui ne ressemble à aucun profil reste à part ; un seul titre en commun ne suffit pas
  const odd1 = thread(); await odd1.import([F.archive(F.onlyProfile(H, 'Camille'))]); const o1 = added(await odd1.import([F.quick(Array.from({ length: 40 }, (_, i) => ['Émission inconnue ' + i, F.U(2025, 1 + (i % 9), 1 + (i % 27), 12)]))]));
  ok('liste rapide d\'un autre profil : gardée à part, sans se mélanger', () => { eq([odd1.db.dump('nfacc').length, o1.profiles[0].name, o1.profiles[0].fresh, o1.added.w], [2, '', true, 40]); assert.ok(agg(odd1, '*').n === agg(odd1, by(odd1, 'Camille').u).n + 40); });

  // Sauvegarde : aller-retour, avec et sans mot de passe, et aperçu avant restauration
  const save = async (t, pw = '') => new File([(await t.task('backup', { password: pw })).res], 'x.miroir'), back = async (t, f, pw = '', a = {}) => { let q = null; const r = await t.task('restore', { file: f, password: pw }, { restore: x => { q = x; return 'restore' in a ? a.restore : true; } }); return { r, q }; };
  const bk = await save(ref), again = thread(), b1 = await back(again, bk), lock = thread(), b2 = await back(lock, await save(ref, 'code'), 'code'), full = thread(); await full.import([tiktokExport1()]); await full.import([NEW]); const b3 = await back(full, await save(late), '', { restore: false }), kept = state(full), b4 = await back(full, await save(late));
  const olds = readdirSync(new URL('sauvegardes', new URL('tests/', here))).filter(f => f.endsWith('.miroir')).sort(), OB = [];
  for (const f of olds) { const t = thread(); await t.import([F.archive(TWO)]); const x = await back(t, new File([readFileSync(new URL('tests/sauvegardes/' + f, here))], f)); OB.push([f, x, NFS.concat('nfacc').reduce((n, s) => n + t.db.dump(s).length, 0), t.db.dump('kv').filter(r => /^nf/.test(r.k)).length]); }
  ok('sauvegarde : Netflix en fait partie, revient à l\'identique (chiffrée ou non), statistiques recalculées', () => {
    assert.ok(!b1.r.error, b1.r.error); same(state(again), REF, 'restaurée'); assert.ok(!b2.r.error, b2.r.error); same(state(lock), REF, 'restaurée, chiffrée'); eq(again.db.dump('nfacc'), ref.db.dump('nfacc')); eq(agg(again, '*'), agg(ref, '*')); eq(again.db.dump('kv').filter(r => /^nf/.test(r.k)).map(r => r.k).sort(), ref.db.dump('kv').filter(r => /^nf/.test(r.k)).map(r => r.k).sort());
  });
  ok('aperçu avant restauration : Netflix avec ses profils et ses volumes, ce qui manque au fichier, et rien n\'est écrit avant l\'accord', () => {
    const p = b1.q.plats.find(x => x.id === 'netflix'); eq([p.accs, p.words, p.inFile, p.inApp, p.more], [3, ['profil', 'profils'], true, false, 0]); eq(p.vol.map(v => [v.n, v.words[1]]), [[REF.nfw.length, 'visionnages et aperçus'], [REF.nfs.length, 'recherches'], [REF.nfr.length, 'notes'], [REF.nfl.length, 'titres dans Ma liste']]); assert.ok(b1.q.plats.filter(x => x.id !== 'netflix').every(x => !x.words));
    eq([b3.r.res.cancelled, b3.q.plats.map(x => [x.id, x.inFile, x.inApp])], [true, [['tiktok', false, true], ['netflix', true, true]]]); const m = b3.q.plats.find(x => x.id === 'netflix'); assert.ok(m.more > 0); same(kept, REF, 'restauration annulée'); assert.ok(!b4.r.error); same(state(full), state(late), 'restauration confirmée'); eq(full.db.dump('ttacc').length, 0);
  });
  ok(`les ${olds.length} sauvegardes figées, de la 2.0.0 à la 5.7.1 : toutes acceptées sans erreur ni élément écarté ; Netflix y est annoncé absent avant la 5.5.0, et complet ensuite`, () => {
    eq([olds.length, olds[0], olds[olds.length - 1]], [23, 'miroir-2.0.0.miroir', 'miroir-5.7.1.miroir']);
    for (const [f, { r, q }, left, kv] of OB) { assert.ok(!r.error, f + ' : ' + r.error); assert.ok(r.res.records > 50, f); const nf = { '5.5.0': 183, '5.6.0': 739, '5.7.0': 965, '5.7.1': 399 }[f.slice(7, -7)] || 0, n = q.plats.find(p => p.id === 'netflix'); eq([f, r.res.fixed || 0, r.res.dropped || 0, q.odd, left, kv], [f, 0, 0, 0, nf, nf ? kv : 0]); eq([f, n.inFile, n.inApp], [f, !!nf, true]); if (nf) { assert.ok(kv > 0); eq(q.plats.filter(p => p.inFile).length, /5\.7\./.test(f) ? 8 : 7); } assert.ok(q.plats.some(p => p.inFile), f); }
  });

  /* ---------- Reconnaissance dans l'import commun ---------- */
  const go = async (files, a) => { const t = thread(), r = await t.import(files, a); return { t, r: r.res || r, e: ((r.res && r.res.errors) || [{ err: r.error }]).map(x => x.err).join(' | ') }; };
  const bare = await go([{ name: 'netflix-report.zip', buf: makeZip(F.closedFiles('12/').filter(([n]) => !/CONTENT_/.test(n))) }]), page = await go([{ name: 'Netflix.html', buf: Buffer.from('<!doctype html><html><title>Netflix</title>') }]), csvs = await go([{ name: 'liste (3).csv', buf: F.quick([['Roma', F.U(2025, 1, 2)]], 'iso').buf }]), pdf = await go([{ name: 'autre.csv', buf: Buffer.from('Nom,Prix\nx,3\n') }]);
  const three = await go([{ name: 'tiktok.zip', buf: makeZip([['TikTok/Activity/Browsing History.txt', 'Date: 2026-01-01']]) }, F.archive(TWO)], { format: true });
  ok('import commun : archive sans ses tableaux, page web, liste renommée, autre tableau : chacun son message, sans jamais réclamer du JSON pour Netflix', () => {
    assert.match(bare.e, /Archive Netflix reconnue, mais sans les tableaux/); eq(bare.t.db.dump('nfacc').length, 0); assert.match(page.e, /pour Netflix, le ZIP reçu par e-mail ou NetflixViewingHistory\.csv/); eq((page.r.format || []).length, 0); eq(csvs.r.mods[0].added.w, 1); assert.match(pdf.e, /Fichier non reconnu/);
    eq(three.t.asked.map(q => q.kind), ['format', 'profils']); eq(three.t.asked[0].rest, ['netflix-report.zip']); eq(three.r.mods.map(m => m.plat), ['netflix']);
  });
  const rep = JSON.parse(await E.structureReport([new File([NEW.buf], 'netflix-report.zip')]));
  ok('rapport de structure : les colonnes des quatre tableaux, jamais un titre, un profil ni un dossier sensible ouvert', () => {
    const t = JSON.stringify(rep), z = rep.fichiers[0]; assert.ok(E.structAudit(rep)); eq(z['plateforme reconnue'], 'netflix'); for (const w of ['Latest Bookmark', 'Supplemental Video Type', 'Thumbs Value', 'Query Typed', 'Utc Title Add Date']) assert.ok(t.includes(w), w);
    for (const w of ['Camille', 'Sacha', 'Dark', 'Roma', '936937668676741237', ...Object.values(F.SECRETS), 'Email Address', 'Mop Last 4']) assert.ok(!t.includes(w), w + ' est dans le rapport'); assert.ok(/sensible, jamais ouvert/.test(t));
  });
  ok('bilan annuel : des secondes en base, des heures à l\'écran, arrondies une seule fois', () => { const u = by(ref, 'Camille').u, g = agg(ref, u), c = E.yearCard('netflix', 'Netflix', Nf.cardRows(g), 2025); eq([c.rows[0].label, c.rows[0].n], ['heures regardées', Math.round(g.years[2025][1] / 3600)]); eq(c.rows[1].n, g.years[2025][0]); });
  /* ---------- Ce que les écrans demandent au moteur ---------- */
  const FN = FE.MODULES.netflix.api, us = ref.db.dump('nfacc').map(p => p.u), views = [...us, '*'], SG = Object.fromEntries(views.map(u => [u, agg(ref, u)])), of = u => (u === '*' ? us : [u]), kvOf = k => ref.db.dump('kv').find(x => x.k === k).v;
  const sY = {}; for (const u of views) for (const y of Object.keys(SG[u].years)) sY[u + ' ' + y] = [(await FN.yearRecords(ref.db, +y, of(u))).filter(FN.isMain), SG[u].years[y]];
  const sD = {}; for (const u of views) for (const dk of [SG[u].bestDay.dk, SG[u].streak.from, ...Object.keys(SG[u].days).slice(0, 20)]) sD[u + ' ' + dk] = [(await FN.dayRecords(ref.db, dk, of(u))).filter(FN.isMain), SG[u].days[dk]];
  const sE = {}; for (const u of views) for (const [c, k] of [['s', 'series'], ['f', 'films']]) for (const e of SG[u][k].slice(0, 12)) { const T = kvOf('nfcorpus|' + u); sE[u + ' ' + c + '|' + e[0]] = [FN.entDetail(await FN.entRecords(ref.db, T, c + '|' + e[0], of(u)), T, c + '|' + e[0]), e]; }
  const sec = L => L.reduce((t, r) => t + (r.s || 0), 0);
  ok('écrans Netflix : une année, une journée, une fiche relisent exactement les lignes que comptent les totaux, profil par profil et tous ensemble', () => {
    assert.ok(Object.keys(sY).length >= 8 && Object.keys(sD).length >= 60 && Object.keys(sE).length >= 60);
    for (const [k, [L, y]] of Object.entries(sY)) eq([k, L.length, sec(L)], [k, y[0], y[1]]); for (const [k, [L, d]] of Object.entries(sD)) eq([k, L.length, sec(L)], [k, d[0], d[1]]);
    for (const [k, [x, e]] of Object.entries(sE)) { eq([k, x.n, x.sec], [k, e[2], e[3]]); if (k.includes(' s|')) eq([k, x.nEps, x.run.length ? x.run[0].n : 0], [k, e[4], e[9]]); else eq([k, x.passes], [k, e[6]]); }
  });
  ok('anecdotes Netflix : au moins seize sur une vraie archive, et chacune mène à un écran qui existe', () => {
    for (const u of views) {
      const g = SG[u], L = Nf.anecdotes(g); assert.ok(u !== '*' || L.length >= 16, L.length); eq(new Set(L.map(a => a.id)).size, L.length);
      const at = { ent: t => (t[0] === 's' ? g.series : g.films).some(e => e[0] === t.slice(2)), day: d => !!g.days[d], tab: t => ({ annees: g.n, horloge: g.n, marathons: g.sec, liste: g.list && g.list.n, recherches: g.search })[t], rank: r => ({ notes: g.rate && g.rate.list.length, appareils: g.dev.length, 'films/laisses': g.films.some(f => f[7] > 0 && f[7] < Nf.STOP) })[r], aside: () => g.short[0] || Object.keys(g.sup).length, search: q => g.search.top.some(t => t[0] === q) };
      for (const a of L) { const [k, v] = Object.entries(a.src || {})[0] || []; assert.ok(k && at[k] && at[k](v), u + ' ' + a.id + ' ' + JSON.stringify(a.src)); assert.ok(!/undefined|NaN|null|Infinity/.test(a.text), a.text); for (const h of a.hide) assert.ok(a.text.includes(h), a.id + ' : ' + h); }
    }
  });
  const blind = thread(); await blind.import([F.archive({ list: [{ p: 'Camille', t: 'Roma', at: '2024-02-01' }, { p: 'Camille', t: 'Okja', at: '2024-03-01' }, { p: 'Sacha', t: 'Roma', at: '2024-04-01' }], view: [{ p: 'Sacha', tm: F.U(2025, 6, 1, 20), s: 3000, t: 'Dark : Saison 1 : Secrets (Épisode 1)' }] })]);
  ok('Ma liste d\'un profil sans le moindre visionnage importé : aucun titre dit « jamais lancé », on ne peut pas le savoir', () => {
    const c = agg(blind, by(blind, 'Camille').u).list, z = agg(blind, by(blind, 'Sacha').u).list, all = agg(blind, '*').list, k = l => [l.n, l.told, l.never, l.brief, l.seen];
    eq([k(c), k(z), k(all)], [[2, 0, 0, 0, 0], [1, 1, 1, 0, 0], [3, 1, 1, 0, 0]]); eq(all.rows.map(r => r[2]), [0, 3, 3]); assert.ok(!Nf.anecdotes(agg(blind, '*')).some(a => a.id === 'cimetiere'));
    const nameless = Nf.buildAgg([{ a: 'x', tm: F.U(2025, 6, 1, 20), h: 'h', s: 3000, t: 'Sans titre' }], { list: [{ a: 'x', id: 'l', t: 'Roma', d: '2024-02-01' }] }).list; eq(k(nameless), [1, 0, 0, 0, 0]); // rien que des visionnages sans titre : on ne sait pas non plus
  });
  /* ---------- Défauts trouvés par les tests de résistance (tests/resistance-nf.mjs) ---------- */
  {
    const row = (p, tm, t, s = 3000) => ({ p, tm, s, t }), rows = t => t.db.dump('nfw').map(r => r.t).sort(), V3 = [row('Camille', F.U(2026, 6, 1, 20), 'Roma'), row('Camille', F.U(2026, 6, 2, 20), 'Okja'), row('Camille', F.U(2026, 6, 3, 20), 'Heat')], S1 = [{ p: 'Camille', q: 'heat', tm: F.U(2026, 6, 3, 19) }];
    const cut = (n, L = V3) => { const t = F.table('view', L); return F.archive({ search: S1 }, { closed: false, raw: { view: t.slice(0, t.length - n) } }); }, ends = async (n, L) => { const { t, r } = await go([cut(n, L)]); return [rows(t), r.mods ? r.mods[0].errors : r]; };
    const c0 = await ends(0), c1 = await ends(1), c9 = await ends(9), nude = F.archive({}, { closed: false, raw: { view: F.table('view', V3).trimEnd(), search: F.table('search', S1).trimEnd() } }), c2 = await go([nude]);
    ok('dernière ligne coupée dans sa dernière case : écartée et dite ; un tableur qui n\'écrit jamais le dernier retour à la ligne ne perd rien', () => {
      const said = ['ViewingActivity.csv : lu en partie (fichier incomplet, la fin manque)'];
      eq(c0, [['Heat', 'Okja', 'Roma'], []]); eq(c1, [['Okja', 'Roma'], said]); eq(c9, [['Okja', 'Roma'], said]); eq([rows(c2.t), c2.r.mods[0].errors], [['Heat', 'Okja', 'Roma'], []]);
    });
    const qCut = async (d, end) => { const { t } = await go([{ name: 'NetflixViewingHistory.csv', buf: Buffer.from('Title,Date\nRoma,24/12/2026\nOkja,23/12/2026\nHeat,' + d + end) }]); return t.db.dump('nfw').map(r => r.t + ' ' + new Date(r.tm).toISOString().slice(0, 10)).sort(); }, q0 = await qCut('22/12/2026', ''), q1 = await qCut('22/12/20', '');
    ok('liste rapide coupée dans sa dernière date : « 22/12/20 » n\'est pas lu comme 2020', () => { eq(q0, ['Heat 2026-12-22', 'Okja 2026-12-23', 'Roma 2026-12-24']); eq(q1, ['Okja 2026-12-23', 'Roma 2026-12-24']); });
    const alone = []; for (const d of ['2026-12-19', '24/12/2026', '2026-12-1', '24/12/20']) { const { t, r } = await go([{ name: 'NetflixViewingHistory.csv', buf: Buffer.from('Title,Date\nHeat,' + d) }]); alone.push([t.db.dump('nfw').map(x => new Date(x.tm).toISOString().slice(0, 10)).join(), /la fin manque/.test(JSON.stringify(r))]); }
    ok('liste rapide d\'une seule ligne : sa date est écrite en entier, ou la ligne est écartée et c\'est dit', () => eq(alone, [['2026-12-19', false], ['2026-12-24', false], ['', true], ['', true]]));
    const un = await go([F.archive({ view: [row('Camille', F.U(2026, 6, 1, 20), 'Roma'), row('Camille', F.U(2026, 6, 2, 20), '', 1800), row('Camille', F.U(2026, 6, 4, 20), '', 1200)] })]), unA = agg(un.t, un.t.db.dump('nfacc')[0].u); await un.t.import([F.archive({ view: [row('Camille', F.U(2026, 6, 1, 20), ''), row('Camille', F.U(2026, 6, 2, 20), 'Okja', 1800), row('Camille', F.U(2026, 6, 5, 20), 'Heat')] })]); const unB = rows(un.t);
    ok('visionnage sans titre : son temps compte, sous « Sans titre », sans passer pour un film revu ; un titre connu n\'est jamais effacé', () => { eq([unA.n, unA.sec, unA.films.map(f => [f[1], f[2], f[3]]), unA.again.n], [3, 6000, [['Sans titre', 2, 3000], ['Roma', 1, 3000]], 0]); eq(unB, ['Heat', 'Okja', 'Roma', 'Sans titre']); });
    const TZ = process.env.TZ; process.env.TZ = 'Europe/Paris'; const wn = Nf.buildAgg([[24, 22], [25, 3], [25, 4]].map(([d, h], i) => ({ a: 'x', tm: F.U(2026, 10, d, h, 30), h: 'h' + i, s: 1800, t: 'Roma' })), {}).night; if (TZ == null) delete process.env.TZ; else process.env.TZ = TZ;
    ok('nuit du passage à l\'heure d\'hiver : de 22 h à 6 h, une seule et même nuit', () => eq([wn.dk, wn.n, wn.sec], ['2026-10-24', 3, 5400]));
    const NON = F.archive({ search: [{ p: '', q: 'heat', tm: F.U(2026, 6, 3, 19) }], view: V3 }, { closed: false }), an = await go([NON]); await an.t.import([NON]);
    ok('profil sans nom et sans visionnage : retrouvé au réimport, jamais compté deux fois', () => eq([an.t.db.dump('nfacc').map(p => p.name).sort(), an.t.db.dump('nfs').length], [['', 'Camille'], 1]));
    const LIST3 = ['Roma', 'Okja', 'Heat'].map((t, i) => ({ p: 'Camille', t, at: `2026-05-0${i + 1}` })), bare = t => t.split('\n').map(l => l.split(',').slice(1).join(',')).join('\n'), keep = await go([F.archive({ view: V3, list: LIST3 }, { closed: false })]), k1 = await keep.t.import([F.archive({ view: V3 }, { closed: false, raw: { list: bare(F.table('list', LIST3)) } })]), k1n = [keep.t.db.dump('nfl').length, keep.t.db.dump('nfacc').length], k2 = await keep.t.import([F.archive({ view: V3 }, { closed: false, raw: { list: F.table('list', LIST3.map(r => ({ ...r, t: '' }))) } })]);
    ok('Ma liste sans nom de profil, ou aux titres illisibles : elle ne vide pas celle qui est connue, et c\'est dit', () => { eq([k1n, k1.res.mods[0].errors], [[3, 1], ['MyList.csv : laissé de côté, aucun nom de profil dans ce tableau']]); eq([keep.t.db.dump('nfl').length, k2.res.mods[0].odd], [3, 3]); });
    const trap = thread(), tr = await back(trap, new File([backupFile([
      { s: 'nfacc', v: { u: 'x', name: 'Camille' } }, { s: 'nfw', v: { a: 'x', tm: F.U(2026, 6, 1, 20), h: 'a', t: { x: 1 }, s: 1800 } }, { s: 'nfw', v: { a: 'x', tm: F.U(2026, 6, 1, 21), h: 'b', t: 'Roma', s: 1e20, b: -5 } },
      { s: 'nfr', v: { a: 'x', tm: F.U(2026, 6, 1, 22), h: 'c', t: 'Roma', k: 'star', v: 4102444800 } }, { s: 'nfr', v: { a: 'x', tm: F.U(2026, 6, 1, 22), h: 'd', t: 'Okja', k: '__proto__', v: 1 } }, { s: 'nfr', v: { a: 'x', tm: F.U(2026, 6, 1, 23), h: 'e', t: 'Heat', k: 'thumb', v: 5 } }, { s: 'nfl', v: { a: 'x', id: 'l', t: 3, d: [] } },
      { s: 'kv', v: { k: 'schema', v: 5 } }])], 'x.miroir')), trA = agg(trap, 'x');
    ok('sauvegarde piégée : titre qui n\'en est pas un, durée sans fin, note à dix chiffres ; restaurée sans erreur, statistiques possibles', () => {
      eq([trap.db.dump('nfw').map(r => [r.t, r.s, r.b]), trA.n, trA.sec], [[['Sans titre', 1800, undefined], ['Roma', undefined, undefined]], 2, 1800]); eq([trA.rate.star.n, trA.rate.star.dist.length, trA.rate.thumb.n, trA.list.rows.map(r => r.slice(0, 2))], [0, 5, 0, [['Sans titre', '']]]); assert.ok(tr.restored || tr); const odd = []; for (const k in {}) odd.push(k); eq(odd, []);
    });
  }
  ok('module Netflix : cinq magasins à lui, aucun nom d\'archive, de colonne ni de dossier pris au hasard, version commune', () => {
    const P = E.MODULES.netflix; eq([P.id, P.label, P.short, P.accStore], ['netflix', 'Netflix', 'Netflix', 'nfacc']); eq(Object.keys(P.stores), ['nfw', 'nfs', 'nfr', 'nfl', 'nfacc']); for (const s of Object.keys(P.stores)) assert.ok(E.STORES[s], s); eq([P.VERSION, P.api.VERSION], [E.VERSION, E.VERSION]);
    assert.ok(P.rebuiltKv.test('nfagg|x') && P.rebuiltKv.test('nfcorpus|*') && P.aggvKv.test('nfaggv|nf') && !P.rebuiltKv.test('nfaggv|nf')); assert.ok(!/fetch\(|XMLHttpRequest|https?:\/\//.test(src('nf-engine.js')));
  });
}
// Seul, comme tests/tout.mjs le lance
if (process.argv[1] && process.argv[1].endsWith('unit-550.mjs')) {
  const { default: assert } = await import('node:assert/strict'), { readFileSync } = await import('node:fs'); let n = 0;
  const chunked = (text, seed, max) => { const enc = new TextEncoder().encode(text); let pos = 0, x = seed; return new ReadableStream({ pull(c) { if (pos >= enc.length) return c.close(); x = (x * 9301 + 49297) % 233280; const k = 1 + (x % (max || 997)); c.enqueue(enc.slice(pos, pos + k)); pos += k; } }); };
  await run({ E: FE, Nf: FE.MODULES.netflix.api, ok: (name, fn) => { fn(); n++; console.log('ok', name); }, eq: (a, b) => assert.equal(JSON.stringify(a), JSON.stringify(b)), assert, chunked, readFileSync, here: new URL('..', import.meta.url) }); console.log(`\n${n} groupes de tests réussis`);
}
