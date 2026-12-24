/* Miroir 5.5 — module Netflix (moteur).
 * Branché sur le cœur par engineMain([netflixEngine]) : la page comme le fil d'arrière-plan le reçoivent.
 * Deux sortes de fichiers :
 *  - l'archive complète (ZIP demandé à Netflix) : quatre tableaux du dossier CONTENT_INTERACTION, et eux seuls (visionnages, recherches,
 *    notes, Ma liste). Le nom du dossier racine, un simple numéro, ne sert jamais. Tout le reste (compte, paiements, adresses IP, appareils,
 *    profils, messages, événements techniques, PDF…) n'est jamais ouvert ;
 *  - la liste rapide (NetflixViewingHistory.csv) : un titre et une date par ligne, sans heure, sans durée et sans profil.
 *
 * Règles de lecture (vérifiées sur la structure réelle d'une archive de dix ans) :
 *  - Colonnes : toujours par leur nom, jamais par leur place.
 *  - Heures : écrites en temps universel, regroupées à l'heure du téléphone. La liste rapide n'a qu'un jour : elle n'entre dans aucune horloge.
 *  - Visionnage : une ligne sans « Supplemental Video Type », sans « _hook_ » dans le titre, et d'au moins une minute. Le reste (bandes-annonces,
 *    aperçus, résumés, lancements de moins d'une minute) est gardé et compté à part : jamais mêlé aux heures.
 *  - Durée : celle que Netflix a notée, telle quelle. Illisible ou de plus de 24 h : le visionnage reste, sans durée. Rien n'est estimé.
 */
function netflixEngine(core) {
  'use strict';
  const VERSION = '5.5.0';
  const AGG_V = 1; // version des statistiques Netflix : plus ancienne → recalcul local au lancement
  const ALL = '*'; // la vue « Tous les profils »
  const UNTITLED = core.$k('Sans titre'); // case vide : la durée est vraie, elle compte ; le titre manquant est dit tel quel
  // Ce qu'une sauvegarde peut rapporter : une durée d'un jour au plus, une note de 0 à 5. Le reste est retiré à la restauration
  const oneDay = v => typeof v === 'number' && v >= 0 && v <= 86400, mark = v => Number.isInteger(v) && v >= 0 && v <= 5;
  // Le champ « a » est le profil Netflix (une empreinte de son nom) : chaque ligne appartient à un seul profil
  const STORES = {
    nfw: { keyPath: ['a', 'tm', 'h'], idx: [['at', ['a', 't']]], types: { t: 's', s: oneDay, b: oneDay, nl: 'n', k: 's', d: 's', c: 's', x: 'n', q: 'n' }, def: { t: UNTITLED } }, // visionnages, bandes-annonces et aperçus compris
    nfs: { keyPath: ['a', 'tm', 'h'], types: { q: 's', d: 's', k: 's' } },   // recherches
    nfr: { keyPath: ['a', 'tm', 'h'], types: { t: 's', k: 's', v: mark }, def: { t: UNTITLED } }, // notes : pouces et étoiles
    nfl: { keyPath: ['a', 'id'], types: { t: 's', d: 's' }, def: { t: UNTITLED, d: '' } },       // Ma liste (le dernier état connu)
    nfacc: { keyPath: 'u', types: { name: 's', list: 's', whole: 'n', imports: 'a' } },  // profils et historique de leurs imports
  };
  const { normText, h53, pathKey, norm, txt, LG, $t, $k, pl, word } = core;
  const pad = x => String(x).padStart(2, '0'), MIN = 60000, DAY = 86400000;
  const SHORT = 60; // en secondes : en dessous, c'est un lancement, pas un visionnage
  const ROWS_MAX = 1e6; // dix ans d'une famille entière en font 40 000 : au-delà d'un million, le fichier n'est pas une archive Netflix

  /* ---------- Valeurs ---------- */
  const clean = (v, max) => txt(v).normalize('NFC').replace(/\s+/g, ' ').trim().slice(0, max || 500);
  const BORN = Date.UTC(1997, 7, 29), STREAM = Date.UTC(2007, 0, 1); // Netflix, puis la lecture en ligne : rien ne peut dater d'avant
  const UTC_RE = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{1,2}):(\d{2})(?::(\d{2})(?:[.,]\d+)?)?)?\s*(?:Z|UTC|GMT|([+-])(\d{2}):?(\d{2}))?$/i;
  // « 2021-03-04 20:15:09 », en temps universel → millisecondes ; 0 : illisible, impossible, ou dans l'avenir
  function utc(v, floor) {
    const m = UTC_RE.exec(txt(v).trim());
    if (!m) return 0;
    const h = +(m[4] || 0), mi = +(m[5] || 0), s = +(m[6] || 0), t = Date.UTC(+m[1], m[2] - 1, +m[3], h, mi, s);
    if (h > 23 || mi > 59 || s > 59 || new Date(t).getUTCDate() !== +m[3] || new Date(t).getUTCMonth() !== m[2] - 1) return 0;
    const tm = m[7] ? t - (m[7] === '-' ? -1 : 1) * (+m[8] * 60 + +m[9]) * MIN : t;
    return tm >= (floor || STREAM) && tm < core.lastTs() * 1000 ? tm : 0;
  }
  // « HH:MM:SS » → secondes ; -1 : vide, illisible, ou plus de 24 h (impossible pour un seul visionnage)
  function dur(v) {
    const m = /^(\d{1,3}):([0-5]\d):([0-5]\d)$/.exec(txt(v).trim()), s = m ? +m[1] * 3600 + +m[2] * 60 + +m[3] : -1;
    return s <= 86400 ? s : -1;
  }
  // Jour et heure d'une ligne, à l'heure du téléphone. La liste rapide ne porte qu'un jour (rangé à midi, temps universel) : lu tel quel, heure -1
  function when(r) {
    const d = new Date(r.tm);
    return r.q ? { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate(), w: (d.getUTCDay() + 6) % 7, h: -1 } : { y: d.getFullYear(), m: d.getMonth() + 1, d: d.getDate(), w: (d.getDay() + 6) % 7, h: d.getHours() };
  }
  const dk3 = w => w.y + '-' + pad(w.m) + '-' + pad(w.d);
  const dkOf = tm => dk3(when({ tm })), dayOf = r => dk3(when(r)), ymOf = tm => dkOf(tm).slice(0, 7);
  const dayNum = dk => Date.UTC(+dk.slice(0, 4), dk.slice(5, 7) - 1, +dk.slice(8, 10)) / DAY;
  const isMain = r => !r.k && (r.s == null || r.s >= SHORT);

  /* ---------- Reconnaissance ---------- */
  const TABLES = { viewingactivity: 'view', searchhistory: 'search', ratings: 'rate', mylist: 'list' };
  const NAMES = { view: 'ViewingActivity.csv', search: 'SearchHistory.csv', rate: 'Ratings.csv', list: 'MyList.csv' };
  // Chemin → tableau utile, ou null : le reste de l'archive n'est jamais ouvert, quel que soit le dossier racine
  function kindOf(name) {
    const m = /(?:^|\/)content_interaction\/(viewingactivity|searchhistory|ratings|mylist)\.csv$/.exec(pathKey(name).replace(/\\/g, '/'));
    return m ? TABLES[m[1]] : null;
  }
  // Colonnes attendues ; les premières de chaque ligne (avant « | ») sont indispensables
  const COLS = {
    view: 'title:title start:starttime | dur:duration mark:bookmark last:latestbookmark prof:profilename country:country sup:supplementalvideotype attr:attributes dev:devicetype',
    search: 'at:utctimestamp act:action | q:querytyped name:displayedname prof:profilename',
    rate: 'title:titlename at:eventutcts | star:starvalue thumb:thumbsvalue type:ratingtype prof:profilename',
    list: 'title:titlename at:utctitleadddate | prof:profilename',
    quick: 'title:title at:date',
  };
  // Ligne de titres → { kind, place de chaque colonne }, ou null si ce n'est aucun des cinq tableaux
  function columns(head) {
    const at = new Map();
    (head || []).forEach((h, i) => { const k = norm(h); if (k && !at.has(k)) at.set(k === 'titre' ? 'title' : k, i); });
    for (const kind of Object.keys(COLS)) {
      const [must, more] = COLS[kind].split(' | ').map(L => L.split(' ').map(x => x.split(':')));
      if (!must.every(([, k]) => at.has(k))) continue;
      const c = { kind };
      for (const [n, k] of must.concat(more || [])) c[n] = at.has(k) ? at.get(k) : -1;
      return c;
    }
    return null;
  }
  // Fichier choisi seul : reconnu à ses titres de colonnes, jamais à son nom
  function headKind(head) {
    const line = String(head || '').replace(/^\uFEFF/, '').split(/\r\n|\n|\r/).find(l => l.trim());
    const c = line && line.length < 2000 ? columns(core.parseCSV(line)[0]) : null;
    return c ? c.kind : null;
  }
  // Dossiers propres à une archive Netflix : elle est reconnue même quand les quatre tableaux n'y sont pas, pour le dire clairement
  const DIRS = /(?:^|\/)(account|clickstream|content_interaction|customer_service|devices|games|ip_addresses|messages|payment_and_billing|profiles|surveys)\/[^/]+\.csv$/;
  const OWN = new Set(['clickstream', 'content_interaction', 'customer_service', 'ip_addresses', 'payment_and_billing']);
  function detect(z) {
    if (z.single) return headKind(z.head) ? 40 : 0;
    let n = 0;
    const dirs = new Set();
    for (const e of z.entries) { if (kindOf(e.name)) n++; const m = DIRS.exec(pathKey(e.name)); if (m) dirs.add(m[1]); }
    return n ? 60 + 10 * n : dirs.size > 1 && [...dirs].some(d => OWN.has(d)) ? 30 + dirs.size : 0;
  }
  const wants = (e, z) => !!(z.single ? headKind(z.head) : kindOf(e.name));

  /* ---------- Lignes des tableaux ---------- */
  const AUTO = 1, BRANCH = 2; // lancé tout seul ; histoire à choix
  const secret = v => txt(v).trim().toUpperCase().replace(/[^A-Z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 40);
  const MAKE = {
    view(r, c) {
      const tm = utc(r[c.start]);
      if (!tm) return null;
      const o = { p: clean(r[c.prof], 100), tm, t: clean(r[c.title]) || UNTITLED }, s = dur(r[c.dur]), b = dur(r[c.mark]), last = txt(r[c.last]).trim(), k = secret(r[c.sup]), at = txt(r[c.attr]), cc = /^\s*([A-Z]{2})\b/.exec(txt(r[c.country]));
      if (s >= 0) o.s = s; else if (txt(r[c.dur]).trim()) o.odd = 1;
      if (b >= 0) o.b = b;
      if (last && dur(last) < 0) o.nl = 1; // « Not latest view » : ce titre a été relancé plus tard
      if (k) o.k = k; else if (/_hook_/i.test(o.t)) o.k = 'HOOK';
      const x = (/autoplayed:\s*user action:\s*none/i.test(at) ? AUTO : 0) | (/has branched playback/i.test(at) ? BRANCH : 0);
      if (x) o.x = x;
      const d = clean(r[c.dev], 120);
      if (d) o.d = d;
      if (cc) o.c = cc[1];
      return o;
    },
    search(r, c) {
      const tm = utc(r[c.at]);
      return tm ? { p: clean(r[c.prof], 100), tm, q: clean(r[c.q], 300), d: clean(r[c.name], 300), k: txt(r[c.act]).trim().toLowerCase().slice(0, 40) } : null;
    },
    rate(r, c) {
      const tm = utc(r[c.at], BORN), t = clean(r[c.title]), n = v => { const s = txt(v).trim(); return /^\d(?:\.0+)?$/.test(s) ? +s : -1; };
      if (!tm) return null;
      const kind = txt(r[c.type]).trim().toLowerCase(), th = n(r[c.thumb]), st = n(r[c.star]);
      // Deux époques : les étoiles (1 à 5) jusqu'en 2017, les pouces ensuite (0 retiré, 1 bas, 2 haut, 3 coup de cœur)
      const k = /star/.test(kind) ? 'star' : /thumb/.test(kind) ? 'thumb' : th >= 0 ? 'thumb' : 'star', v = k === 'star' ? st : th;
      return t && v >= 0 && v <= (k === 'star' ? 5 : 3) ? { p: clean(r[c.prof], 100), tm, t, k, v } : { odd: 1, no: 1 };
    },
    list(r, c) {
      const t = clean(r[c.title]), tm = utc(r[c.at], BORN);
      return t ? { p: clean(r[c.prof], 100), t, d: tm ? new Date(tm).toISOString().slice(0, 10) : '' } : { odd: 1, no: 1 };
    },
    quick(r, c) { const t = clean(r[c.title]); return t ? { t, w: triple(r[c.at]) } : { odd: 1, no: 1 }; },
  };

  /* ---------- Dates de la liste rapide ----------
   * « 24/12/2026 », « 12/24/26 », « 2026-12-24 », « 24.12.26 » : l'ordre du jour et du mois dépend de la langue du compte et n'est écrit nulle
   * part. Il est déduit du fichier entier : un nombre au-dessus de 12 est un jour ; sinon l'ordre sans date dans l'avenir, puis celui qui
   * garde la liste rangée par date. À défaut, le nombre qui change le plus souvent d'une ligne à l'autre est pris pour le jour, puis la
   * langue des titres et celle du téléphone tranchent. L'incertitude est signalée dans ces deux derniers cas, et aussi quand la liste
   * n'est pas parfaitement rangée ou change de date moins de cinq fois : quelques lignes mélangées semblent vite rangées par hasard. */
  function triple(v) {
    const m = /^(\d{1,4})\s?[./\-\s]\s?(\d{1,2})\s?[./\-\s]\s?(\d{1,4})\.?$/.exec(txt(v).trim());
    if (!m) return null;
    if (m[1].length === 4) return { y: +m[1], m: +m[2], d: +m[3] };
    if (m[1].length > 2 || m[3].length === 3 || m[3].length === 1) return null;
    return { a: +m[1], b: +m[2], y: m[3].length === 2 ? 2000 + +m[3] : +m[3] };
  }
  // Jour, mois, année → midi en temps universel ; 0 si la date n'existe pas
  function noon(y, m, d) {
    const t = Date.UTC(y, m - 1, d, 12), D = new Date(t);
    return D.getUTCMonth() === m - 1 && D.getUTCDate() === d && t >= STREAM && t < core.lastTs() * 1000 ? t : 0;
  }
  const FR_WORDS = /(?:^|[\s:(])(?:saison|[ée]pisode|partie|mini-s[ée]rie|chapitre)\s/i;
  function quickDates(rows, lang) {
    const L = rows.filter(r => r.w && r.w.a != null), O = { dm: w => noon(w.y, w.b, w.a), md: w => noon(w.y, w.a, w.b) };
    let order = 'dm', sure = true;
    if (L.length) {
      const dm = L.filter(r => r.w.a > 12 && r.w.b <= 12).length, md = L.filter(r => r.w.b > 12 && r.w.a <= 12).length;
      if (dm !== md) { order = dm > md ? 'dm' : 'md'; sure = !(dm && md); } else {
        // Dates impossibles, et ruptures dans une liste normalement rangée (dans un sens ou dans l'autre)
        const look = f => { const T = L.map(r => f(r.w)), up = T.filter((t, i) => i && t > T[i - 1]).length, down = T.filter((t, i) => i && t < T[i - 1]).length; return { no: T.filter(t => !t).length, cut: Math.min(up, down), moves: up + down }; };
        const a = look(O.dm), b = look(O.md), gap = a.no - b.no || a.cut - b.cut, best = gap < 0 ? a : b;
        if (gap) { order = gap < 0 ? 'dm' : 'md'; sure = !dm && (a.no !== b.no || (!best.cut && best.moves >= 5)); }
        else if (L.some(r => r.w.a !== r.w.b)) {
          const moves = k => L.reduce((n, r, i) => n + (i && r.w[k] !== L[i - 1].w[k] ? 1 : 0), 0), d = moves('a') - moves('b');
          sure = false; order = d ? (d > 0 ? 'dm' : 'md') : L.some(r => FR_WORDS.test(r.t)) ? 'dm' : /^en(?:-(?:us|ca|ph))?$/i.test(lang || '') ? 'md' : 'dm';
        }
      }
    }
    const out = [];
    let undated = 0;
    for (const r of rows) { const w = r.w, tm = !w ? 0 : w.a != null ? O[order](w) : noon(w.y, w.m, w.d); if (tm) out.push({ tm, t: r.t, q: 1 }); else undated++; }
    return { rows: out, undated, order: L.length ? order : 'iso', sure };
  }

  /* ---------- Films ou séries ----------
   * Un titre de Netflix peut contenir de zéro à quatre deux-points, en français, en anglais, ou les deux dans la même archive :
   *   « The Crown : Saison 1 : Wolferton Splash (Épisode 1) », « La casa de papel: Part 2: Episode 4 (Episode 4) », « Mission : Impossible ».
   * Le découpage se fait sur l'ensemble des titres, du plus sûr au moins sûr :
   *  1. « (Épisode 3) » à la fin, ou une étiquette de saison (Saison, Season, Mini-série, Limited Series, « Stranger Things 3 » sous
   *     « Stranger Things ») : c'est une série, et son nom est tout ce qui précède l'étiquette.
   *  2. Une étiquette ambiguë (Partie, Volume, Chapitre, Livre, Collection, Épisode IV…) existe aussi dans des titres de films : elle ne compte
   *     que si le nom est déjà celui d'une série, ou si deux titres différents la partagent (« Partie 1 : Épisode 1 », « Partie 1 : Épisode 2 »).
   *  3. Sans étiquette (« American Horror Story : Murder House : … »), il faut au moins trois titres différents sous le même début, et trop courts
   *     pour être des films (les six « Mission : Impossible » restent des films).
   *  4. Sans preuve, c'est un film : aucun regroupement au hasard, même quand plusieurs films partagent leur début (« Spider-Man : … »). */
  const EP_TAIL = /\s*\((?:[ée]pisode|episodio|epis[óo]dio|folge|aflevering|odcinek|avsnitt)\s+(\d{1,4})\)$/i;
  const CUT = /\s*(?::\s+|：\s*)/g; // un deux-points suivi d'une espace : « Re:Zero » et « 3:10 pour Yuma » restent entiers
  const keyOf = s => { const t = normText(s); return t.replace(/[^\p{L}\p{N}]+/gu, ' ').trim() || t.trim(); };
  const WORDS = { un: 1, une: 1, one: 1, premier: 1, premiere: 1, first: 1, deux: 2, two: 2, second: 2, seconde: 2, deuxieme: 2, trois: 3, three: 3, quatre: 4, four: 4, cinq: 5, five: 5, six: 6, sept: 7, seven: 7, huit: 8, eight: 8, neuf: 9, nine: 9, dix: 10, ten: 10 };
  const ROMAN = /^(x{0,3})(ix|iv|v?i{0,3})$/, ONES = { '': 0, i: 1, ii: 2, iii: 3, iv: 4, v: 5, vi: 6, vii: 7, viii: 8, ix: 9 };
  // Numéro d'une étiquette → [nombre, chiffres romains ?], ou null
  function numOf(w) {
    if (/^\d{1,4}$/.test(w)) return [+w, false];
    if (Object.hasOwn(WORDS, w)) return [WORDS[w], false];
    const m = w && ROMAN.exec(w);
    return m ? [m[1].length * 10 + ONES[m[2]], true] : null;
  }
  // Familles d'étiquettes : la même en français et en anglais, pour qu'une saison ne se dédouble pas quand la langue change
  const FAM = {};
  for (const [f, L] of Object.entries({ s: 'saison season series staffel temporada stagione seizoen sezon sasong sesong', p: 'partie part parte teil', v: 'volume vol volumen', c: 'chapitre chapter capitulo kapitel', b: 'livre book libro buch', k: 'collection coleccion collezione', t: 'tome', y: 'cycle', a: 'annee year', e: 'episode ep episodio folge aflevering' })) for (const w of L.split(' ')) FAM[w] = f;
  const FAM_FR = { s: n => $t`Saison ${n}`, p: n => $t`Partie ${n}`, v: n => $t`Volume ${n}`, c: n => $t`Chapitre ${n}`, b: n => $t`Livre ${n}`, k: n => $t`Collection ${n}`, t: n => $t`Tome ${n}`, y: n => $t`Cycle ${n}`, a: n => $t`Année ${n}`, e: n => $t`Épisode ${n}` };
  const MINI = /^(?:mini[- ]?series?|limited series|series? limitee|serie limitada|miniserie)$/, LAST = /^(?:(?:la )?derniere saison|(?:la )?saison finale|(?:the )?(?:final|last) season)$/;
  /* Un segment entier est-il une étiquette ? → { f famille, n numéro, sure, rom }, ou null. « Saison 5, partie 2 » : la saison 5.
     name : ce qui précède (« Stranger Things 3 » sous « Stranger Things » est la saison 3) */
  function label(seg, name) {
    const z = normText(seg).replace(/\s+/g, ' ').trim();
    if (MINI.test(z)) return { f: 'm', n: 1, sure: true };
    if (LAST.test(z)) return { f: 's', n: 999, sure: true };
    let m = /^([a-z]+)\.?\s+([a-z0-9]+)(?:\s*[,(–—-]?\s*(?:partie|part|volume|vol)\.?\s+[a-z0-9]+\)?)?$/.exec(z), w = m && m[1], x = m && m[2];
    if (!m && (m = /^(\d{1,2})\s?(?:re|ere|er|e|eme|st|nd|rd|th)\s+([a-z]+)$/.exec(z))) { w = m[2]; x = m[1]; }
    if (m && Object.hasOwn(FAM, w)) { const n = numOf(x); if (n && (n[0] || !n[1])) return { f: FAM[w], n: n[0], sure: FAM[w] === 's', rom: n[1] }; }
    const k = keyOf(name || ''), s = keyOf(seg);
    if (k && s.startsWith(k + ' ')) { const n = s.slice(k.length + 1); if (/^\d{1,2}$/.test(n)) return { f: 's', n: +n, sure: true }; }
    return null;
  }
  // Un titre → { raw, seg (segments), end (fin de chaque segment dans le titre), ep (numéro final), lab et i (étiquette et sa place) }
  function splitTitle(raw) {
    const m = EP_TAIL.exec(raw), body = m ? raw.slice(0, m.index) : raw, P = { raw, seg: [], end: [], ep: m ? +m[1] : null, lab: null, i: -1 };
    let from = 0;
    CUT.lastIndex = 0;
    for (let c; ;) { c = CUT.exec(body); const to = c ? c.index : body.length, s = body.slice(from, to).trim(); if (s) { P.seg.push(s); P.end.push(to); } if (!c) break; from = c.index + c[0].length; }
    for (let i = 1; i < P.seg.length; i++) {
      const l = label(P.seg[i], P.seg[i - 1]);
      if (l && (!P.lab || (l.sure && !P.lab.sure))) { P.lab = l; P.i = i; if (l.sure) break; }
    }
    return P;
  }
  const FILM_MIN = 75 * 60; // en secondes : trois titres qui se suivent sous le même début et restent plus courts sont des épisodes
  /* titles : titres distincts ; info(titre) → { len: plus longue lecture connue (s), days: jours }. Rend un Map :
     titre → { s: 1, key, name, sk (saison), sl (son nom en clair), e (numéro d'épisode), et (titre de l'épisode), id } ou { s: 0, key, name } */
  function classifyTitles(titles, info) {
    const out = new Map(), Ps = [], proven = new Set(), name = (P, i) => P.raw.slice(0, P.end[i - 1]).trim();
    for (const raw of titles) { const P = splitTitle(raw); if (P.seg.length) Ps.push(P); else out.set(raw, { s: 0, key: keyOf(raw), name: raw }); }
    const ok = (P, i) => { P.at = i; P.name = name(P, i); P.ok = true; proven.add(keyOf(P.name)); };
    const bucket = (L, k, v) => { const M = new Map(); for (const P of L) { const kk = k(P); let S = M.get(kk); if (!S) M.set(kk, (S = new Set())); S.add(v(P)); } return M; };
    const rest = (P, i) => keyOf(P.seg.slice(i).join(' '));
    // 1. Preuves directes
    for (const P of Ps) { if (P.lab && (P.lab.sure || P.ep != null)) ok(P, P.i); else if (P.ep != null && P.seg.length < 3) ok(P, 1); }
    // « Série : Saison qui a un nom : Titre (Épisode 1) » : le nom de la série est le premier segment s'il a plusieurs saisons, sinon les deux
    const named = Ps.filter(P => !P.ok && P.ep != null), two = bucket(named, P => keyOf(P.seg[0]), P => keyOf(P.seg[1]));
    for (const P of named) { const k = keyOf(P.seg[0]); ok(P, proven.has(k) || two.get(k).size > 1 ? 1 : 2); }
    // 2. Étiquettes ambiguës, relues tant qu'un nouveau nom de série est prouvé
    const weak = Ps.filter(P => !P.ok && P.lab), wk = P => keyOf(name(P, P.i)) + '|' + P.lab.f, shared = bucket(weak, P => wk(P) + (P.lab.f === 'e' ? '' : P.lab.n), P => (P.lab.f === 'e' ? (P.lab.rom || P.seg.length > P.i + 1 ? '' : P.lab.n) : rest(P, P.i + 1)));
    for (const s of shared.values()) s.delete('');
    for (let n = -1; n !== proven.size;) {
      n = proven.size;
      for (const P of weak) {
        if (P.ok) continue;
        const k = keyOf(name(P, P.i)), next = P.seg[P.i + 1] ? label(P.seg[P.i + 1], P.seg[P.i]) : null, S = shared.get(wk(P) + (P.lab.f === 'e' ? '' : P.lab.n));
        if (proven.has(k) || (S.size > 1 && (P.lab.f !== 'e' ? P.seg.length > P.i + 1 : !P.lab.rom && P.seg.length === P.i + 1)) || (P.lab.f !== 'e' && next && !next.rom)) ok(P, P.i);
      }
    }
    // 3. Saisons qui ont un nom, sans aucune étiquette ni numéro (liste rapide)
    const bare = Ps.filter(P => !P.ok && !P.lab && P.seg.length > 2), tri = new Map();
    for (const P of bare) { const k = keyOf(P.seg[0]) + '|' + keyOf(P.seg[1]); if (!tri.has(k)) tri.set(k, []); tri.get(k).push(P); }
    const good = new Set();
    for (const [k, L] of tri) {
      if (new Set(L.map(P => rest(P, 2))).size < 3) continue;
      const I = L.map(P => (info && info(P.raw)) || {}), len = I.map(x => x.len || 0).filter(Boolean).sort((x, y) => x - y);
      const days = I.flatMap(x => [...new Set(x.days || [])]);
      if (len.length >= 3 ? len[len.length >> 1] < FILM_MIN : L.length > 4 && new Set(days).size < days.length) good.add(k);
    }
    const firsts = new Map();
    for (const k of good) { const f = k.split('|')[0]; firsts.set(f, (firsts.get(f) || 0) + 1); }
    for (const P of bare) { const f = keyOf(P.seg[0]); if (proven.has(f)) ok(P, 1); else if (good.has(f + '|' + keyOf(P.seg[1]))) { P.at = firsts.get(f) > 1 ? 1 : 2; P.name = name(P, P.at); P.ok = true; } }
    // Fiche de chaque titre, puis numéro d'épisode retrouvé quand un autre titre de la même saison le donne
    const nums = new Map();
    for (const P of Ps) {
      if (!P.ok) { out.set(P.raw, { s: 0, key: keyOf(P.raw), name: P.raw }); continue; }
      const L = P.at === P.i ? P.lab : null, r = { s: 1, key: keyOf(P.name), name: P.name, sk: '', sl: '', e: P.ep, et: '' };
      let tail = P.seg.slice(P.at);
      if (L && L.f !== 'e') {
        r.sk = L.f + L.n; tail = tail.slice(1);
        r.sl = L.f === 'm' ? $k('Mini-série') : L.n === 999 ? $k('Dernière saison') : FAM_FR[L.f](L.n);
        // « Saison 5 : Volume 1 : … » : la partie précise la saison
        const sub = L.f === 's' && tail.length > 1 ? label(tail[0], '') : null;
        if (sub && (sub.f === 'p' || sub.f === 'v')) { r.sk += sub.f + sub.n; r.sl += sub.f === 'p' ? `, partie ${sub.n}` : `, volume ${sub.n}`; tail = tail.slice(1); }
      } else if (!L && tail.length > 1) { r.sk = 'n' + keyOf(tail[0]); r.sl = tail[0]; tail = tail.slice(1); }
      if (r.e == null && tail.length) { const q = label(tail[0], ''); if (q && (q.f === 'e' || q.f === 'c') && !q.rom) r.e = q.n; }
      r.et = tail.join(' : ');
      if (r.e != null && r.et) nums.set(r.key + '|' + r.sk + '|' + keyOf(r.et), r.e);
      out.set(P.raw, r);
    }
    for (const r of out.values()) if (r.s) { if (r.e == null) { const e = nums.get(r.key + '|' + r.sk + '|' + keyOf(r.et)); if (e != null) r.e = e; } r.id = r.sk + '|' + (r.e != null ? 'e' + r.e : 't' + keyOf(r.et)); }
    return out;
  }

  /* ---------- Appareils ---------- */
  const FAMILIES = LG.keep(() => ({ tv: $t('Télé et boîtiers'), web: $t('Navigateur'), android: $t('Android'), ios: $t('iPhone et iPad'), console: $t('Console'), autre: $t('Autres') }));
  function deviceFamily(raw) {
    const s = normText(raw);
    if (/playstation|\bps ?[2-6]\b|\bxbox|nintendo|\bwii\b/.test(s)) return 'console';
    if (/iphone|ipad|ipod/.test(s)) return 'ios';
    if (/\btvs?\b|smart ?tv|chromecast|fire ?(?:tv|stick)|roku|set[- ]?top|\bstb\b|blu-?ray|freebox|livebox|\bbbox\b|streaming (?:stick|player)|decodeur|\bshield\b|bravia|webos|tizen|vidaa|projector|soundbar/.test(s)) return 'tv';
    if (/android|\bpixel\b|galaxy|huawei|oneplus|redmi|\boppo\b/.test(s)) return 'android';
    if (/chrome|firefox|safari|\bedge\b|\bopera\b|\bbrave\b|browser|navigateur|cadmium|silverlight|\bmac(?:os)?\b|\bpc\b|windows|linux/.test(s)) return 'web';
    if (/samsung|\blg\b|\bsony\b|panasonic|philips|\btcl\b|hisense|sharp|toshiba|vizio|vestel|thomson/.test(s)) return 'tv';
    return 'autre';
  }

  /* ---------- Lecture d'une archive ---------- */
  const langOf = () => { try { return (typeof navigator !== 'undefined' && navigator.language) || Intl.DateTimeFormat().resolvedOptions().locale; } catch (_) { return ''; } };
  /* Rend { profs: nom → { name, view, search, rate, list }, quick, files, errors, seen, dup, undated, odd, part, date }. Rien n'est écrit ici.
     Un tableau dont la somme de contrôle est fausse est ignoré en entier ; un tableau coupé ou aux lignes abîmées rend ce qui est lisible.
     Une dernière ligne sans retour à la ligne est peut-être coupée au milieu de sa dernière case (« 24/12/20 » pour « 24/12/2026 », un titre
     sans sa fin) : elle est écartée si un autre tableau de l'archive finit, lui, par un retour à la ligne, ou si sa date ou sa durée n'a pas
     l'allure de celle d'avant ; seule de son tableau, si cette date ou cette durée n'est pas écrite en entier (« 2026-12-1 », « 24/12/20 »).
     Sans indice, elle est gardée : certains tableurs enregistrent sans ce dernier retour. */
  const TIMED = new Set(['start', 'at', 'dur', 'mark', 'last']);
  const nums = v => txt(v).match(/\d+/g) || [];
  function whole(row, before, c) {
    const k = Object.keys(c).find(x => c[x] === row.length - 1);
    if (!TIMED.has(k)) return true;
    const v = row[row.length - 1], a = nums(v), end = a.length ? a[a.length - 1].length : 0;
    if (!before) return !end || (a.length % 3 === 0 && (a[0].length === 4 || /:/.test(v) ? end > 1 : end === 4));
    const b = nums(before[before.length - 1]);
    return end && b.length ? a.length === b.length && end === b[b.length - 1].length : k !== 'at' && k !== 'start' && (!txt(v).trim() || /^not latest view$/i.test(txt(v).trim()));
  }
  async function readArchive(z, post) {
    const A = { z, profs: new Map(), quick: null, files: {}, errors: [], undated: 0, odd: 0, part: {}, media: 0, mediaSize: 0, last: 0 }, all = new Map(), T = [];
    const one = s => { const t = all.get(s); if (t !== undefined) return t; all.set(s, s); return s; }; // un même titre, un même appareil : une seule fois en mémoire
    const prof = p => { let P = A.profs.get(p); if (!P) A.profs.set(p, (P = { name: p, view: [], search: [], rate: [], list: [] })); return P; };
    for (const e of z.entries) {
      const kind = z.single ? headKind(z.head) : kindOf(e.name);
      if (!kind) { A.media++; A.mediaSize += e.usize || 0; continue; }
      const label = z.single ? z.name : NAMES[kind], L = [];
      const t = { kind, label, L, c: null, n: 0, undated: 0, odd: 0, loose: null, before: null, nl: false };
      const take = rows => {
        if ((t.n += rows.length) > ROWS_MAX) throw Object.assign(new Error($t('plus d\'un million de lignes : ce n\'est pas une archive Netflix')), { said: true });
        for (const r of rows) { const o = MAKE[kind](r, t.c); if (!o) { t.undated++; continue; } if (o.odd) { t.odd++; delete o.odd; } if (!o.no) { for (const k of ['t', 'd', 'q']) if (typeof o[k] === 'string') o[k] = one(o[k]); L.push(o); } }
        t.before = rows[rows.length - 1];
        post(label, rows.length, 0);
      };
      t.take = take;
      try {
        const s = core.checked(await core.entryStream(z.file, e, nb => post(label, 0, nb)), e);
        await core.csvRows(s, take, { head: h => { t.c = columns(h); return !!t.c && t.c.kind === kind; }, end: (row, nl) => { t.loose = row; t.nl = nl; } });
      } catch (err) {
        A.errors.push(label + ' : ' + core.why(err)); A.part[kind] = 1;
        if (!err.part) continue; // illisible, ou contenu faux : aucune de ses lignes n'est gardée
      }
      T.push(t);
    }
    const ended = T.some(t => t.nl), noName = t => !!t.c && t.kind !== 'quick' && t.c.prof < 0, named = T.some(t => t.c && t.kind !== 'quick' && !noName(t));
    for (const t of T) {
      const { kind, label, L, c } = t;
      // Sans nom de profil, impossible de dire à qui sont ces lignes : elles n'entrent pas, et ne remplacent rien
      if (noName(t)) { A.errors.push(label + (named ? $t(' : laissé de côté, aucun nom de profil dans ce tableau') : $t(' : aucun nom de profil dans ce tableau'))); if (named) continue; }
      if (t.loose && !ended && whole(t.loose, t.before, c)) t.take([t.loose]);
      else if (t.loose || (ended && !t.nl && !t.n && !A.part[kind])) { A.errors.push(label + ' : ' + $t('lu en partie (fichier incomplet, la fin manque)')); A.part[kind] = 1; } // coupé dans sa dernière ligne, ou dès ses titres
      if ((t.n - L.length) * 2 > t.n) A.part[kind] = 1; // plus de la moitié de ses lignes illisibles : ce tableau complète, il ne remplace rien
      A.files[kind] = (A.files[kind] || 0) + 1; A.undated += t.undated; A.odd += t.odd;
      if (c && kind === 'view' && c.dur < 0) A.errors.push(label + ' : ' + $t('aucune durée dans ce tableau'));
      if (kind === 'quick') { const Q = quickDates(L, langOf()); A.undated += Q.undated; if (Q.rows.length || t.n) A.quick = Object.assign(Q, { n: t.n, file: z.name }); for (const r of Q.rows) if (r.tm > A.last) A.last = r.tm; continue; }
      for (const o of L) { prof(o.p)[kind].push(o); delete o.p; if (o.tm > A.last) A.last = o.tm; }
    }
    // Archive datée de sa dernière activité : Netflix n'écrit sa date nulle part
    A.date = A.last ? (A.quick ? new Date(A.last).toISOString().slice(0, 10) : dkOf(A.last)) : [...A.profs.values()].flatMap(P => P.list.map(r => r.d)).reduce((m, d) => (d > m ? d : m), '') || dkOf(Date.now());
    return A;
  }

  /* ---------- Empreintes, fusion ----------
   * Une ligne se reconnaît d'un export à l'autre à sa seconde de départ, à son appareil et à sa sorte. Ni son titre (sa langue peut changer) ni sa
   * durée (un visionnage en cours au moment de l'export s'allonge dans le suivant) n'en font partie. Deux lignes différentes à la même seconde
   * se distinguent par leur rang ; une ligne répétée à l'identique ne compte qu'une fois. */
  function keyed(rows, id, twin, order) {
    const G = new Map(), out = [];
    for (const r of rows) { const h = id(r), k = r.tm + '|' + h, L = G.get(k); if (L) L.r.push(r); else G.set(k, { h, r: [r] }); }
    for (const { h, r: L } of G.values()) {
      const U = new Map();
      if (L.length > 1) for (const r of L) { const t = twin(r), o = U.get(t); if (!o) U.set(t, r); else if (!r.nl) delete o.nl; }
      const V = L.length > 1 ? [...U.values()].sort(order) : L;
      V.forEach((r, i) => { r.h = i ? h + '.' + i : h; out.push(r); });
    }
    return { rows: out, dup: rows.length - out.length };
  }
  const cmpS = (x, y) => (x < y ? -1 : x > y ? 1 : 0);
  const KEYED = {
    view: L => keyed(L, r => h53((r.d || '') + '|' + (r.k || '')).slice(0, 7), r => [r.t, r.s, r.b].join('\u0001'), (x, y) => (y.s || 0) - (x.s || 0) || (y.b || 0) - (x.b || 0) || cmpS(x.t, y.t)),
    search: L => keyed(L, r => h53(r.q + '|' + r.k).slice(0, 7), r => r.d, (x, y) => cmpS(x.d, y.d)),
    rate: L => keyed(L, r => r.k + r.v, r => r.t, (x, y) => cmpS(x.t, y.t)),
  };
  // Même ligne dans deux exports → la ligne à écrire, ou null si rien ne change. newer : r vient du plus récent des deux
  const LATEST = { view: ['t', 'nl'], search: ['d'], rate: ['t'] }; // ce qu'un export plus récent corrige
  function mergeRow(kind, o, r, newer) {
    const m = Object.assign({}, o);
    let ch = false;
    const set = (k, v) => { if (m[k] === v || (v == null && m[k] == null)) return; ch = true; if (v == null) delete m[k]; else m[k] = v; };
    if (kind === 'view') {
      if ((r.s == null ? -1 : r.s) > (o.s == null ? -1 : o.s)) { set('s', r.s); set('b', r.b); }
      if (r.x) set('x', (o.x || 0) | r.x);
    }
    if (newer || o.t === UNTITLED) for (const k of LATEST[kind]) if ((r[k] && r[k] !== UNTITLED) || (k === 'nl' && newer)) set(k, r[k]);
    return ch ? m : null;
  }
  // Ajoute rows à M (clé → ligne connue). Rend { put: lignes à écrire, n: nouvelles }
  function mergeRows(kind, M, rows, newer) {
    const put = [];
    let n = 0;
    for (const r of rows) {
      const k = r.tm + '|' + r.h, o = M.get(k);
      if (!o) { M.set(k, r); put.push(r); n++; continue; }
      const m = mergeRow(kind, o, r, newer);
      if (m) { M.set(k, m); put.push(m); }
    }
    return { put, n };
  }

  /* ---------- Liste rapide et archive complète ----------
   * La liste rapide ne dit ni son profil ni ses heures. Elle est rattachée au profil dont au moins la moitié de ses lignes se retrouvent (même titre,
   * au jour près) ; sinon elle reste à part. Quand l'archive complète du même profil arrive, ses lignes précises remplacent celles de la liste. */
  const bareKey = t => keyOf(String(t).replace(EP_TAIL, ''));
  // « Série | saison » : même épisode, même quand son titre a changé de langue
  const seasonKey = t => { const P = splitTitle(t); return P.lab ? keyOf(P.raw.slice(0, P.end[P.i - 1])) + '|' + P.lab.f + P.lab.n : ''; };
  // Index d'un profil : jour | titre, et ce que couvrent ses lignes précises
  function dayIndex(rows) {
    const set = new Set(), memo = new Map();
    let first = Infinity, last = -Infinity;
    for (const r of rows) {
      const n = dayNum(dayOf(r));
      if (!r.q) { if (r.tm < first) first = r.tm; if (r.tm > last) last = r.tm; }
      let k = memo.get(r.t);
      if (!k) memo.set(r.t, (k = [bareKey(r.t), seasonKey(r.t)]));
      for (const x of k) if (x) set.add(n + '|' + x);
    }
    return { set, first: first < Infinity ? dayNum(dkOf(first)) : null, last: last > -Infinity ? dayNum(dkOf(last)) : null };
  }
  function inIndex(I, r) { const n = dayNum(dayOf(r)), a = bareKey(r.t), b = seasonKey(r.t); for (let d = -1; d < 2; d++) if (I.set.has(n + d + '|' + a) || (b && I.set.has(n + d + '|' + b))) return true; return false; }
  // Part des lignes de la liste retrouvées dans un profil, sur la période qu'ils ont en commun ; 0 si elle est trop maigre pour conclure
  function quickScore(quick, rows) {
    if (!rows.length || !quick.length) return 0;
    const I = dayIndex(rows);
    let lo = Infinity, hi = -Infinity, n = 0, hit = 0;
    for (const r of rows) { const d = dayNum(dayOf(r)); if (d < lo) lo = d; if (d > hi) hi = d; }
    for (const r of quick) { const d = dayNum(dayOf(r)); if (d < lo - 1 || d > hi + 1) continue; n++; if (inIndex(I, r)) hit++; }
    return hit >= Math.min(3, quick.length) && n ? hit / n : 0;
  }
  // Une ligne de la liste est-elle déjà dite, en mieux, par l'archive complète ? whole : le tableau des visionnages était entier
  function covered(I, r, whole) {
    if (I.first == null) return false;
    const n = dayNum(dayOf(r));
    return (whole && n > I.first && n < I.last) || inIndex(I, r);
  }

  /* ---------- Profils ----------
   * Un profil peut changer de nom d'un export à l'autre : ce sont ses heures de départ, à la seconde, qui le trahissent. L'archive ne donne rien
   * d'autre. Le nom départage le reste ; un profil neuf qui reprend l'ancien nom d'un autre n'est pas confondu avec lui. */
  function overlap(a, b) { const [s, l] = a.size < b.size ? [a, b] : [b, a]; let n = 0; for (const x of s) if (l.has(x)) n++; return s.size ? n / s.size : 0; }
  // Liste rapide rangée à part : ni nom ni heure. Un profil sans nom de l'archive complète, lui, a autre chose que des lignes de liste rapide
  const apart = k => !k.name && k.quick.length > 0 && !k.tms.size;
  // profs : profils lus ; known : [{ u, name, tms (départs précis), quick (lignes de liste rapide) }]. Rend un Map : nom lu → u, ou '' (nouveau)
  function linkProfiles(profs, known) {
    const out = new Map(), free = new Set(known), pairs = [];
    const tms = new Map(profs.map(P => [P.name, new Set(P.view.map(r => r.tm))]));
    for (const P of profs) for (const K of known) { const t = tms.get(P.name); if (t.size < 3 || K.tms.size < 3) continue; const s = overlap(t, K.tms); if (s >= 0.5) pairs.push([s, P.name === K.name ? 1 : 0, P.name, K]); }
    pairs.sort((x, y) => y[0] - x[0] || y[1] - x[1] || cmpS(x[2], y[2]));
    for (const [, , n, K] of pairs) if (!out.has(n) && free.has(K)) { out.set(n, K.u); free.delete(K); }
    const span = S => { let lo = Infinity, hi = -Infinity; for (const x of S) { if (x < lo) lo = x; if (x > hi) hi = x; } return [lo, hi]; };
    for (const P of profs) {
      if (out.has(P.name)) continue;
      const K = [...free].find(k => k.name === P.name && !apart(k)), t = tms.get(P.name);
      // Même nom, mêmes années, mais pas une seule heure en commun : ce n'est pas la même personne
      if (K && !(t.size > 9 && K.tms.size > 9 && !overlap(t, K.tms) && span(t)[0] < span(K.tms)[1] && span(K.tms)[0] < span(t)[1])) { out.set(P.name, K.u); free.delete(K); }
    }
    for (const P of profs) {
      if (out.has(P.name) || !P.view.length) continue;
      let best = null, bs = 0.5;
      for (const K of free) { if (K.tms.size || !K.quick.length) continue; const s = quickScore(K.quick, P.view); if (s >= bs) { bs = s; best = K; } }
      if (best) { out.set(P.name, best.u); free.delete(best); }
    }
    for (const P of profs) if (!out.has(P.name)) out.set(P.name, '');
    return out;
  }
  const newId = (name, used) => { const b = h53('netflix|' + name).slice(0, 9); let u = b; for (let i = 2; used.has(u); i++) u = b + '-' + i; return u; };

  /* ---------- Import ----------
   * prepare lit tout, sans rien écrire, et demande quels profils garder. importArchives écrit ensuite les profils choisis, en une seule opération.
   * Les lignes d'un profil laissé de côté ne sont jamais enregistrées ; son nom non plus, seulement combien ils étaient. */
  async function prepare(db, zips, io) {
    const wanted = z => z.entries.filter(e => (z.single ? headKind(z.head) : kindOf(e.name)));
    const totalBytes = zips.reduce((t, z) => t + wanted(z).reduce((s, e) => s + (e.csize || 0), 0), 0) || 1;
    let bytes = 0, done = 0, lastPost = 0;
    const post = (label, dn, nb) => { bytes += nb; done += dn; const now = Date.now(); if (now - lastPost > 120) { lastPost = now; io.progress({ phase: 'mod', label: 'Netflix', text: $t`Lecture de ${label}`, done, total: 0, bytes, totalBytes }); } };
    const A = [];
    for (const z of zips) if (wanted(z).length) A.push(await readArchive(z, post));
    if (!A.length) throw new Error($t('Archive Netflix reconnue, mais sans les tableaux que Miroir lit (visionnages, recherches, notes, Ma liste) : redemande-la en cochant toutes les données. Rien n\'a été importé.'));
    // La plus ancienne d'abord, pour que la plus récente ait le dernier mot
    A.sort((x, y) => cmpS(x.date, y.date));
    const errors = A.flatMap(x => x.errors.map(e => (A.length > 1 && !x.z.single ? x.z.name + ' › ' : '') + e));
    const full = A.filter(x => x.profs.size), quick = A.filter(x => x.quick && x.quick.rows.length);
    if (!full.length && !quick.length) throw new Error(errors.length ? $t`Aucune ligne lisible dans cette archive Netflix (${errors[0]}). Rien n'a été importé.` : A.some(x => x.undated) ? $t('Aucune date lisible dans ce fichier Netflix. Rien n\'a été importé.') : $t('Cette archive Netflix est vide : aucun visionnage, aucune recherche, aucune note, aucun titre dans Ma liste. Rien n\'a été importé.'));
    // Profils déjà là, puis ceux de chaque archive, reliés entre eux
    const K = new Map();
    for (const acc of await core.getAll(db, 'nfacc')) { const rows = await core.getAll(db, 'nfw', core.prefix(acc.u)); const k = { u: acc.u, acc, name: acc.name || '', rows, tms: new Set(rows.filter(r => !r.q).map(r => r.tm)), quick: rows.filter(r => r.q), known: true }; k.apart = apart(k); K.set(acc.u, k); }
    let dup = 0;
    for (const x of full) {
      x.by = new Map();
      for (const P of x.profs.values()) for (const k of ['view', 'search', 'rate']) { const R = KEYED[k](P[k]); P[k] = R.rows; dup += R.dup; }
      const links = linkProfiles([...x.profs.values()], [...K.values()]);
      for (const P of x.profs.values()) {
        let u = links.get(P.name);
        if (!u) { u = newId(P.name, K); K.set(u, { u, acc: null, name: P.name, rows: [], tms: new Set(), quick: [], known: false }); }
        const k = K.get(u);
        for (const r of P.view) k.tms.add(r.tm);
        x.by.set(u, P);
      }
    }
    // Ce que contient chaque profil, toutes archives confondues : visionnages (comme sur l'accueil), période, recherches, notes, Ma liste
    const list = [];
    for (const k of K.values()) {
      const Ps = full.map(x => x.by.get(k.u)).filter(Boolean);
      if (!Ps.length) continue;
      const uniq = f => new Set(Ps.flatMap(P => P[f].map(r => r.tm + '|' + r.h))).size, seen = new Set(), last = Ps[Ps.length - 1];
      let n = 0, lo = Infinity, hi = 0;
      for (const P of Ps) for (const r of P.view) { const id = r.tm + '|' + r.h; if (seen.has(id)) continue; seen.add(id); if (!isMain(r)) continue; n++; if (r.tm < lo) lo = r.tm; if (r.tm > hi) hi = r.tm; }
      list.push({ u: k.u, name: last.name, n, first: n ? lo : 0, last: hi, aside: seen.size - n, s: uniq('search'), r: uniq('rate'), l: last.list.length, known: k.known, quick: !!k.apart });
    }
    list.sort((x, y) => y.n - x.n || cmpS(x.name, y.name));
    let picked = list.map(p => p.u);
    if (list.length > 1) {
      const ans = await io.ask({ kind: 'profils', list, files: full.map(x => x.z.name) });
      picked = Array.isArray(ans) ? list.map(p => p.u).filter(u => ans.includes(u)) : [];
      if (!picked.length) return { cancelled: true };
    }
    return { A, full, quick, K, picked, left: list.length - picked.length, errors, dup };
  }
  // Écriture : tout passe, ou rien. ops : magasin → { put, del }
  async function commit(db, ops, post) {
    const names = Object.keys(ops).filter(s => ops[s].put.length || ops[s].del.length);
    if (!names.length) return;
    const total = names.reduce((t, s) => t + ops[s].put.length, 0), t = db.transaction(names, 'readwrite'), end = core.txDone(t);
    let w = 0;
    end.catch(() => { /* traité plus bas */ });
    try {
      for (const s of names) {
        const st = t.objectStore(s), L = ops[s].put;
        for (const k of ops[s].del) st.delete(k);
        for (let i = 0; i < L.length; i += 2000) { let last = null; for (const r of L.slice(i, i + 2000)) last = st.put(r); await core.reqP(last); w += Math.min(2000, L.length - i); post(w, total); }
      }
    } catch (e) { try { t.abort(); } catch (_) { /* déjà annulée */ } throw e; }
    await end;
  }
  async function importArchives(db, zips, io, plan) {
    plan = plan || (await prepare(db, zips, io));
    if (plan.cancelled) return { cancelled: true };
    const { A, K, picked } = plan, at = Date.now(), ops = {}, zero = () => ({ w: 0, s: 0, r: 0, l: 0 }), size = zips.reduce((t, z) => t + z.size, 0);
    for (const s of Object.keys(STORES)) ops[s] = { put: [], del: [] };
    const P = new Map(), seen = zero(), added = zero();
    let upgraded = 0, aside = 0;
    // État d'un profil : ses lignes connues, chargées une fois
    const open = async u => {
      let S = P.get(u);
      if (S) return S;
      const k = K.get(u), map = L => new Map(L.map(r => [r.tm + '|' + r.h, r])), get = s => core.getAll(db, s, core.prefix(u));
      S = { u, acc: Object.assign({ u, name: '', imports: [] }, k.acc), view: map(k.rows), search: map(k.known ? await get('nfs') : []), rate: map(k.known ? await get('nfr') : []), list: k.known ? await get('nfl') : [], ids: { w: new Set(), s: new Set(), r: new Set(), l: new Set() }, added: zero(), fresh: !k.known, was: '', files: {}, date: '', put: { view: new Map(), search: new Map(), rate: new Map() }, del: [] };
      S.max = (S.acc.imports || []).reduce((m, i) => (i.date > m ? i.date : m), '');
      P.set(u, S);
      return S;
    };
    const store = { view: 'nfw', search: 'nfs', rate: 'nfr' }, ab = { view: 'w', search: 's', rate: 'r' };
    // 1. Archives complètes, de la plus ancienne à la plus récente
    for (const x of plan.full) for (const u of picked) {
      const p = x.by.get(u);
      if (!p) continue;
      const S = await open(u), newer = !S.max || x.date >= S.max;
      if (newer && p.name && S.acc.name !== p.name) { S.was = S.was || S.acc.name; S.acc.name = p.name; } // le profil a changé de nom
      for (const f of ['view', 'search', 'rate']) {
        const rows = p[f].map(r => Object.assign({ a: u }, r)), M = mergeRows(f, S[f], rows, newer);
        for (const r of M.put) S.put[f].set(r.tm + '|' + r.h, r);
        for (const r of rows) S.ids[ab[f]].add(r.tm + '|' + r.h);
        S.added[ab[f]] += M.n;
        if (rows.length) S.files[f] = 1;
      }
      if (p.view.length && (!x.part.view || S.acc.whole == null)) S.acc.whole = x.part.view ? 0 : 1; // tableau des visionnages lu en entier ?
      // Ma liste : un état à une date. Seul un tableau entier et plus récent remplace celui qui est connu
      if (x.files.list) {
        const L = new Map(p.list.map(r => { const id = h53(keyOf(r.t) + '|' + r.d).slice(0, 10); return [id, { a: u, id, t: r.t, d: r.d }]; })), had = new Set(S.list.map(r => r.id)), at0 = S.acc.list || '';
        for (const id of L.keys()) S.ids.l.add(id);
        if (L.size) S.files.list = 1;
        if (!at0 || (x.date >= at0 && !x.part.list)) { S.added.l += [...L.keys()].filter(id => !had.has(id)).length; S.newList = [...L.values()]; S.list = S.newList; S.acc.list = x.date; }
      }
      // Les lignes précises prennent la place de celles de la liste rapide, sur la période qu'elles couvrent
      const old = [...S.view.values()].filter(r => r.q);
      if (old.length && p.view.length) {
        const I = dayIndex([...S.view.values()].filter(r => !r.q));
        for (const r of old) if (covered(I, r, !!S.acc.whole)) { const k = r.tm + '|' + r.h; S.view.delete(k); if (!S.put.view.delete(k) || !S.fresh) S.del.push([u, r.tm, r.h]); upgraded++; }
      }
      if (!S.date || x.date > S.date) S.date = x.date;
    }
    // 2. Listes rapides : rattachées au profil qui leur ressemble, sinon rangées à part
    const quick = [];
    for (const x of plan.quick) {
      const seenQ = new Map(), Q = x.quick;
      for (const r of Q.rows) { const h = 'q' + h53(keyOf(r.t)).slice(0, 8); seenQ.set(r.tm + '|' + h, Object.assign(r, { h })); }
      const rows = [...seenQ.values()];
      let best = null, bs = 0.5;
      for (const k of K.values()) { if (!k.known && !P.has(k.u)) continue; const s = quickScore(rows, P.has(k.u) ? [...P.get(k.u).view.values()] : k.rows); if (s >= bs) { bs = s; best = k.u; } }
      if (!best) { best = newId('', K); K.set(best, { u: best, acc: null, name: '', rows: [], known: false }); }
      const S = await open(best), all = [...S.view.values()], I = dayIndex(all.filter(r => !r.q)), mine = all.filter(r => r.q);
      // Même jour, un titre disparu et un titre nouveau : la langue de la liste a changé, pas le visionnage
      const gone = new Map();
      if (!x.part.quick) for (const r of mine) if (!seenQ.has(r.tm + '|' + r.h)) { if (!gone.has(r.tm)) gone.set(r.tm, []); gone.get(r.tm).push(r); }
      let n = 0, kept = 0;
      for (const r of rows) {
        const k = r.tm + '|' + r.h;
        if (S.view.has(k) || covered(I, r, !!S.acc.whole)) { kept++; continue; }
        const g = (gone.get(r.tm) || []).shift(), o = Object.assign({ a: best }, r);
        if (g) { const gk = g.tm + '|' + g.h; S.view.delete(gk); if (!S.put.view.delete(gk) || !S.fresh) S.del.push([best, g.tm, g.h]); } else { n++; S.added.w++; }
        S.view.set(k, o); S.put.view.set(k, o);
      }
      for (const k of seenQ.keys()) S.ids.w.add(k);
      S.files.quick = 1;
      if (!S.date || x.date > S.date) S.date = x.date;
      quick.push({ file: Q.file, n: rows.length, added: n, known: kept, into: S.acc.name, u: best, order: Q.order, sure: Q.sure, twin: Q.rows.length - rows.length });
    }
    // 3. Écriture en une seule opération, puis statistiques
    const media = A.reduce((t, x) => t + x.media, 0), mediaSize = A.reduce((t, x) => t + x.mediaSize, 0), files = {}, profiles = [];
    for (const S of P.values()) {
      for (const f of ['view', 'search', 'rate']) for (const r of S.put[f].values()) ops[store[f]].put.push(r);
      for (const k of S.del) ops.nfw.del.push(k);
      if (S.newList) { ops.nfl.del.push(core.prefix(S.u)); for (const r of S.newList) ops.nfl.put.push(r); }
      const older = !!S.max && S.date < S.max;
      S.seen = Object.fromEntries(Object.entries(S.ids).map(([k, I]) => [k, I.size]));
      S.acc.imports = (S.acc.imports || []).concat([{ at, date: S.date, older, parts: zips.map(z => z.name), size, media, mediaSize, files: S.files, added: S.added, seen: S.seen, errors: plan.errors.length }]);
      ops.nfacc.put.push(S.acc);
      for (const k of 'wsrl') { seen[k] += S.seen[k]; added[k] += S.added[k]; }
      for (const f of Object.keys(S.files)) files[f] = 1;
      let main = 0, quickN = 0;
      for (const r of S.view.values()) { if (isMain(r)) main++; else aside++; if (r.q) quickN++; }
      profiles.push({ u: S.u, name: S.acc.name, apart: !S.acc.name && quickN > 0 && quickN === S.view.size, fresh: S.fresh, was: S.was, added: S.added, seen: S.seen, older, n: main });
    }
    let lastPost = 0;
    await commit(db, ops, (w, n) => { const now = Date.now(); if (now - lastPost > 120) { lastPost = now; io.progress({ phase: 'mod', label: 'Netflix', text: $t('Écriture…'), done: w, total: n, bytes: w, totalBytes: n || 1 }); } });
    await aggregate(db, io);
    return { date: A[A.length - 1].date, older: profiles.length > 0 && profiles.every(p => p.older), parts: zips.length, size, media, mediaSize, files, added, known: Object.fromEntries([...'wsrl'].map(k => [k, Math.max(0, seen[k] - added[k])])), seen, aside, profiles, left: plan.left, quick, upgraded,
      dup: plan.dup, undated: A.reduce((t, x) => t + x.undated, 0), odd: A.reduce((t, x) => t + x.odd, 0), errors: plan.errors, noView: !files.view && !files.quick };
  }

  /* ---------- Statistiques ----------
   * Calcul pur (testable sans navigateur) sur toutes les lignes d'un profil, ou de tous. L'ordre d'arrivée ne compte pas. Rien n'est estimé :
   * une durée est celle que Netflix a notée, et une ligne sans durée (liste rapide, durée illisible) ne pèse dans aucun temps. */
  const GAP = 60 * MIN;        // marathon : au plus une heure entre la fin d'un épisode et le début du suivant
  const ENOUGH = 5 * 60;       // et un épisode y compte à partir de 5 minutes regardées (ou de la moitié, s'il est plus court)
  const LOOK_GAP = 30 * MIN;   // même recherche dans la demi-heure : une seule
  const STOP = 20 * 60;        // « jamais dépassé la 20e minute »
  const bySec = (x, y) => x.tm - y.tm || cmpS(x.a || '', y.a || '') || cmpS(x.h || '', y.h || '');
  const inc = (o, k, v) => { o[k] = (o[k] || 0) + (v == null ? 1 : v); };
  /* Fois où un contenu a été repris du début. Chaque ligne dit où la lecture s'est arrêtée (Bookmark) et combien elle a duré : le point de départ
     en découle. Une lecture compte une fois de plus quand elle repart du début après être allée loin, et qu'elle dépasse à son tour la moitié. */
  function passesOf(L) {
    const B = L.filter(r => r.b != null && r.s != null), R = B.reduce((m, r) => Math.max(m, r.b), 0);
    if (B.length < 2 || R < 600) return 1;
    const P = [];
    for (const r of B) { const far = P[P.length - 1]; if (!P.length || (r.b - r.s <= Math.max(180, R / 10) && far >= 0.7 * R)) P.push(r.b); else if (r.b > far) P[P.length - 1] = r.b; }
    return Math.max(1, P.filter(f => f >= R / 2).length);
  }
  // Marathons d'une même série, pour un même profil. L : ses lignes dans l'ordre du temps ; idOf : son épisode ; far : plus loin atteint dans cet épisode
  function marathonsOf(L, idOf, far) {
    const out = [];
    let c = null;
    const close = () => { if (!c) return; let n = 0; for (const [id, s] of c.eps) if (s >= Math.min(ENOUGH, far(id) ? far(id) / 2 : ENOUGH)) n++; if (n > 2) out.push({ n, sec: c.sec, from: c.from, to: c.to }); };
    for (const r of L) {
      if (r.q || r.s == null) continue; // sans durée, pas d'heure de fin
      if (!c || r.tm - c.to > GAP) { close(); c = { from: r.tm, to: r.tm, sec: 0, eps: new Map() }; }
      c.to = Math.max(c.to, r.tm + r.s * 1000); c.sec += r.s; c.eps.set(idOf(r), (c.eps.get(idOf(r)) || 0) + r.s);
    }
    close();
    return out;
  }
  // Classement de tous les titres vus au moins une minute : le même pour tous les profils, pour qu'un titre ne change pas de sorte d'une vue à l'autre
  function classifyRows(rows) {
    const I = new Map();
    for (const r of rows) { if (!isMain(r)) continue; let i = I.get(r.t); if (!i) I.set(r.t, (i = { len: 0, days: [] })); i.len = Math.max(i.len, r.b || 0, r.s || 0); if (i.days.length < 50) i.days.push(dayOf(r)); }
    return classifyTitles([...I.keys()], t => I.get(t));
  }
  function searchStats(L) {
    if (!L.length) return null;
    const open = new Map(), G = [], by = new Map(), names = new Map(), out = { rows: L.length, n: 0, typed: 0, played: 0, end: { play: 0, download: 0, add: 0, trailer: 0, open: 0 }, years: {}, months: {} };
    for (const r of L.slice().sort(bySec)) {
      const k = r.a + '|' + (r.q ? 'q' + keyOf(r.q) : 'd' + keyOf(r.d)), g = open.get(k);
      if (g && r.tm - g.last <= LOOK_GAP) { g.last = r.tm; g.k.add(r.k); if (r.d) g.d.add(r.d); continue; }
      const f = { q: r.q, tm: r.tm, last: r.tm, k: new Set([r.k]), d: new Set(r.d ? [r.d] : []) };
      open.set(k, f); G.push(f);
    }
    for (const g of G) {
      const p = g.k.has('play'), w = when(g);
      out.n++; if (p) out.played++;
      out.end[p ? 'play' : g.k.has('download') ? 'download' : g.k.has('add') ? 'add' : g.k.has('supplemental-play') ? 'trailer' : 'open']++;
      inc(out.years, w.y); inc(out.months, dk3(w).slice(0, 7));
      for (const d of g.d) { const e = names.get(keyOf(d)) || { t: d, n: 0, p: 0 }; e.n++; if (p) e.p++; names.set(keyOf(d), e); }
      if (!g.q) continue;
      out.typed++;
      const k = keyOf(g.q), e = by.get(k) || { f: new Map(), n: 0, p: 0, last: 0 };
      e.f.set(g.q, (e.f.get(g.q) || 0) + 1); e.n++; if (p) e.p++; e.last = g.tm; by.set(k, e);
    }
    const form = f => [...f].sort((x, y) => y[1] - x[1] || cmpS(x[0], y[0]))[0][0], order = (x, y) => y.n - x.n || y.p - x.p || (y.last || 0) - (x.last || 0) || cmpS(x.t || '', y.t || '');
    out.distinct = by.size; out.first = G[0].tm; out.last = G[G.length - 1].tm;
    out.top = [...by.values()].sort(order).slice(0, 300).map(e => [form(e.f), e.n, e.p, e.last]);
    out.names = [...names.values()].sort(order).slice(0, 100).map(e => [e.t, e.n, e.p]);
    return out;
  }
  // Notes : la dernière donnée à chaque titre, pour chacune des deux époques. Un pouce retiré (0) efface le précédent
  function ratingStats(L, link) {
    if (!L.length) return null;
    const last = new Map(), out = { rows: L.length, thumb: { n: 0, up: 0, down: 0, love: 0, off: 0, first: 0, last: 0 }, star: { n: 0, dist: [0, 0, 0, 0, 0], sum: 0, off: 0, first: 0, last: 0 }, list: [] };
    for (const r of L.slice().sort(bySec)) { if (r.k !== 'star' && r.k !== 'thumb') continue; const o = out[r.k]; if (!o.first) o.first = r.tm; o.last = r.tm; last.set(r.a + '|' + r.k + '|' + keyOf(r.t), r); }
    for (const r of last.values()) {
      const o = out[r.k], way = ['', 'down', 'up', 'love'][r.v];
      if (!r.v || (r.k === 'thumb' && !way)) { o.off++; continue; }
      o.n++;
      if (r.k === 'star') { o.dist[r.v - 1]++; o.sum += r.v; } else o[way]++;
      out.list.push([r.t, r.k, r.v, r.tm, link(r.t)]);
    }
    out.list.sort((x, y) => y[3] - x[3] || cmpS(x[0], y[0]));
    return out;
  }
  // W : lignes ; X : { searches, ratings, list, at (date de Ma liste), profs: [{ u, name }] } ; C : classement des titres (classifyRows)
  function buildAgg(W, X, C) {
    X = X || {}; C = C || classifyRows(W);
    const rows = W.slice().sort(bySec), D = () => core.dict();
    const out = { v: AGG_V, at: Date.now(), n: 0, sec: 0, noDur: 0, quick: 0, first: 0, last: 0, years: D(), months: D(), days: D(), heat: new Array(168).fill(0), auto: 0, short: [0, 0], sup: D() };
    const S = new Map(), F = new Map(), cont = new Map(), runs = new Map(), dev = new Map(), land = new Map(), nights = new Map(), dayT = new Map(), yearT = new Map(), inter = new Map(), brief = new Map(), full = { n: 0, first: 0, last: 0 }, light = { n: 0, first: 0, last: 0 };
    const add = (M, k, r, s) => { const e = M.get(k) || [0, 0]; e[0]++; e[1] += s; M.set(k, e); };
    const set = (M, k, v) => { let x = M.get(k); if (!x) M.set(k, (x = new Set())); x.add(v); };
    for (const r of rows) {
      const s = r.s || 0, c0 = r.q ? light : full;
      c0.n++; if (!c0.first) c0.first = r.tm; c0.last = r.tm;
      if (!isMain(r)) {
        if (r.k) { const e = out.sup[r.k] || (out.sup[r.k] = [0, 0]); e[0]++; e[1] += s; } else { out.short[0]++; out.short[1] += s; set(brief, r.a, r.t); }
        continue;
      }
      const w = when(r), dk = dk3(w), ym = dk.slice(0, 7), c = C.get(r.t) || { s: 0, key: keyOf(r.t), name: r.t }, tag = (c.s ? 's|' : 'f|') + c.key;
      out.n++; out.sec += s;
      if (r.q) out.quick++; else if (r.s == null) out.noDur++;
      if (!out.first) { out.first = r.tm; out.oldest = [r.t, tag, r.tm, r.q ? 1 : 0]; }
      out.last = r.tm;
      const y = out.years[w.y] || (out.years[w.y] = [0, 0, 0, 0, 0]), m = out.months[ym] || (out.months[ym] = [0, 0]), d = out.days[dk] || (out.days[dk] = [0, 0]);
      y[0]++; y[1] += s; y[c.s ? 2 : 3]++; if (c.s) y[4] += s; m[0]++; m[1] += s; d[0]++; d[1] += s;
      if (w.h >= 0) out.heat[w.w * 24 + w.h]++;
      if (c.key) { if (!dayT.has(dk)) dayT.set(dk, new Map()); add(dayT.get(dk), tag, r, s); if (!yearT.has(w.y)) yearT.set(w.y, new Map()); add(yearT.get(w.y), tag, r, s); }
      if (r.x & AUTO) out.auto++;
      if (r.x & BRANCH) add(inter, r.t, r, s);
      if (r.d) add(dev, r.d, r, s);
      if (r.c) add(land, r.c, r, s);
      if (w.h >= 22 || (w.h >= 0 && w.h < 6)) { const nk = w.h >= 22 ? dk : new Date(Date.UTC(w.y, w.m - 1, w.d - 1)).toISOString().slice(0, 10), e = nights.get(nk) || { n: 0, sec: 0, t: new Map() }; e.n++; e.sec += s; if (c.key) add(e.t, tag, r, s); nights.set(nk, e); }
      if (!c.key) continue; // titre vide : compté partout, sauf dans les classements
      const M = c.s ? S : F, id = c.s ? tag + '|' + c.id : tag;
      let e = M.get(c.key);
      if (!e) M.set(c.key, (e = { key: c.key, names: new Map(), n: 0, sec: 0, first: r.tm, last: 0, eps: new Set(), seas: new Set(), years: new Set() }));
      e.names.set(c.name, (e.names.get(c.name) || 0) + 1); e.n++; e.sec += s; e.last = r.tm; e.years.add(w.y);
      if (c.s) { e.eps.add(c.id); if (c.sk) e.seas.add(c.sk); const k = r.a + '|' + c.key; if (!runs.has(k)) runs.set(k, []); runs.get(k).push(r); }
      if (!cont.has(id)) cont.set(id, { t: r.t, tag, by: new Map(), far: 0 });
      const o = cont.get(id); if (!o.by.has(r.a)) o.by.set(r.a, []); o.by.get(r.a).push(r); if (r.b > o.far) o.far = r.b;
    }
    const nameOf = e => e.disp || (e.disp = [...e.names].sort((x, y) => y[1] - x[1] || cmpS(x[0], y[0]))[0][0]);
    const label = tag => { const e = (tag[0] === 's' ? S : F).get(tag.slice(2)); return e ? nameOf(e) : ''; };
    // Le plus regardé d'une journée, d'une nuit ou d'une année : au temps passé, ou au nombre quand il n'y a pas de durées
    const lead = M => { let b = null; for (const [k, v] of M) if (!b || v[1] > b[1][1] || (v[1] === b[1][1] && (v[0] > b[1][0] || (v[0] === b[1][0] && k < b[0])))) b = [k, v]; return b ? [b[0], label(b[0]), b[1][0], b[1][1]] : null; };
    for (const [dk, M] of dayT) { const t = lead(M); if (t) out.days[dk].push(t[0], t[1]); }
    out.yearTop = D(); for (const [y, M] of yearT) out.yearTop[y] = lead(M);
    // Relectures : par contenu et par profil (deux personnes qui voient le même film ne l'ont pas « revu »)
    const again = [];
    let stopped = 0;
    for (const [id, o] of cont) {
      if (o.t === UNTITLED) continue; // plusieurs titres sans nom, pas un film revu
      let p = 1; for (const L of o.by.values()) p = Math.max(p, passesOf(L));
      if (id[0] === 'f') { const f = F.get(o.tag.slice(2)); f.passes = p; f.far = o.far; if (o.far > 0 && o.far < STOP) stopped++; }
      if (p > 1) again.push([o.t, o.tag, p]);
    }
    again.sort((x, y) => y[2] - x[2] || (x[1][0] === 'f' ? 0 : 1) - (y[1][0] === 'f' ? 0 : 1) || cmpS(x[0], y[0]));
    out.again = { n: again.length, top: again.slice(0, 50) }; out.stopped = stopped;
    // Marathons
    const run = [];
    for (const [k, L] of runs) {
      const key = k.slice(k.indexOf('|') + 1), tag = 's|' + key;
      for (const x of marathonsOf(L, r => C.get(r.t).id, id => (cont.get(tag + '|' + id) || {}).far)) run.push([tag, label(tag), x.n, x.sec, x.from, x.to, k.slice(0, k.indexOf('|'))]);
    }
    run.sort((x, y) => y[2] - x[2] || y[3] - x[3] || x[4] - y[4]);
    const my = D(); for (const x of run) inc(my, new Date(x[4]).getFullYear());
    out.run = { n: run.length, top: run.slice(0, 60), long: run.reduce((b, x) => (!b || x[3] > b[3] ? x : b), null), years: my };
    const bestRun = new Map(); for (const x of run) if (!(bestRun.get(x[0]) >= x[2])) bestRun.set(x[0], x[2]);
    // Classements : au temps passé, puis au nombre
    const rank = (x, y) => y.sec - x.sec || y.n - x.n || cmpS(x.key, y.key);
    out.series = [...S.values()].sort(rank).map(e => [e.key, nameOf(e), e.n, e.sec, e.eps.size, e.seas.size, e.first, e.last, e.years.size, bestRun.get('s|' + e.key) || 0]);
    out.films = [...F.values()].sort(rank).map(e => [e.key, nameOf(e), e.n, e.sec, e.first, e.last, e.passes || 1, e.far || 0]);
    out.nEps = out.series.reduce((t, e) => t + e[4], 0);
    out.loyal = out.series.reduce((b, e) => (!b || e[8] > b[8] || (e[8] === b[8] && e[3] > b[3]) ? e : b), null);
    // Appareils, pays, histoires à choix
    const fam = new Map();
    for (const [d, v] of dev) { const f = deviceFamily(d), e = fam.get(f) || { n: 0, sec: 0, L: [] }; e.n += v[0]; e.sec += v[1]; e.L.push([d, v[0], v[1]]); fam.set(f, e); }
    const byTime = (x, y) => y[2] - x[2] || y[1] - x[1] || cmpS(x[0], y[0]);
    out.dev = [...fam].map(([f, e]) => [f, e.n, e.sec, e.L.sort(byTime).slice(0, 30), e.L.length]).sort(byTime);
    out.land = [...land].map(([k, v]) => [k, v[0], v[1]]).sort(byTime);
    out.inter = [...inter].map(([t, v]) => [t, v[0], v[1], C.get(t) ? (C.get(t).s ? 's|' : 'f|') + C.get(t).key : '']).sort((x, y) => y[1] - x[1] || cmpS(x[0], y[0]));
    // Records
    const best = (o, f) => { let b = null; for (const k of Object.keys(o).sort()) if (!b || f(o[k]) > f(b[1])) b = [k, o[k]]; return b; }, timed = out.sec > 0, pick = v => (timed ? v[1] : v[0]);
    const bd = best(out.days, pick), bm = best(out.months, pick);
    out.bestDay = bd && { dk: bd[0], n: bd[1][0], sec: bd[1][1], tag: bd[1][2] || '', t: bd[1][3] || '' };
    out.bestMonth = bm && { ym: bm[0], n: bm[1][0], sec: bm[1][1] };
    out.night = null;
    for (const [dk, e] of [...nights].sort((x, y) => cmpS(x[0], y[0]))) if (e.sec && (!out.night || e.sec > out.night.sec)) out.night = { dk, n: e.n, sec: e.sec, top: lead(e.t) };
    out.streak = core.longestStreak(Object.keys(out.days));
    // Ma liste : un titre est « vu » si le profil qui l'a ajouté l'a regardé au moins une minute, sous ce nom ou sous celui de sa série.
    // Un profil sans un seul visionnage importé (tableau absent de l'archive) : rien ne permet de dire que ses titres n'ont jamais été lancés
    const seen = new Map(), touch = new Map(), told = new Set(rows.filter(r => r.t !== UNTITLED).map(r => r.a));
    for (const r of rows) if (isMain(r)) set(seen, r.a, r.t);
    // Débuts d'un titre, segment par segment : « Law & Order », « Law & Order : Special Victims Unit »
    const heads = t => { const P = splitTitle(t); return P.end.map(e => keyOf(t.slice(0, e))); };
    const keysOf = L => { const K = new Set(), done = new Set(); for (const t of L) { const c = C.get(t); if (!c || !c.s) K.add(keyOf(t)); else if (!done.has(c.name)) { done.add(c.name); K.add(c.key); for (const k of heads(c.name)) K.add(k); } } return K; };
    const link = t => { const k = keyOf(t); return S.has(k) ? 's|' + k : F.has(k) ? 'f|' + k : ''; };
    for (const [a, L] of seen) seen.set(a, keysOf(L));
    for (const [a, L] of brief) touch.set(a, new Set([...L].flatMap(heads)));
    const L = X.list || [];
    if (L.length || X.at) {
      const R = L.map(r => { const k = keyOf(r.t), st = !told.has(r.a) ? 3 : (seen.get(r.a) || new Set()).has(k) ? 2 : (touch.get(r.a) || new Set()).has(k) ? 1 : 0; return [r.t, r.d, st, st === 2 ? link(r.t) : '', r.a]; });
      R.sort((x, y) => x[2] - y[2] || cmpS(x[1] || '9', y[1] || '9') || cmpS(x[0], y[0]));
      const yl = D(); for (const r of L) if (r.d) inc(yl, r.d.slice(0, 4));
      const nb = k => R.filter(r => r[2] === k).length;
      out.list = { at: X.at || '', n: R.length, seen: nb(2), brief: nb(1), never: nb(0), told: R.length - nb(3), rows: R, years: yl }; // told : titres comparés à des visionnages
    } else out.list = null;
    out.rate = ratingStats(X.ratings || [], link);
    out.search = searchStats(X.searches || []);
    out.profs = X.profs && X.profs.length > 1 ? X.profs.map(p => { let n = 0, sec = 0; for (const r of rows) if (r.a === p.u && isMain(r)) { n++; sec += r.s || 0; } return [p.u, n, sec]; }).sort((x, y) => y[2] - x[2] || y[1] - x[1]) : null;
    // Ce que couvre l'archive, tableau par tableau
    const sp = T => { if (!T || !T.length) return null; let lo = Infinity, hi = 0; for (const r of T) { if (r.tm < lo) lo = r.tm; if (r.tm > hi) hi = r.tm; } return [T.length, lo, hi]; };
    out.cover = { view: full.n ? [full.n, full.first, full.last] : null, quick: light.n ? [light.n, light.first, light.last] : null, search: sp(X.searches), rate: sp(X.ratings), list: out.list ? [out.list.n, out.list.at] : null };
    return out;
  }
  /* Texte de recherche : séries, films, épisodes, recherches tapées, titres de Ma liste (sans accents ni majuscules). T garde aussi, pour les fiches,
     chaque titre exact de l'archive et sa place : [titre, sorte|clé, saison, son nom, numéro, titre de l'épisode, fois, secondes, dernière]. */
  const KIND = { serie: 0, film: 1, ep: 2, search: 3, list: 4 };
  function buildCorpus(W, agg, C) {
    const lines = [], off = [], ci = [], ts = [], ref = [], T = [], at = new Map();
    let pos = 0;
    const add = (t, kind, tm, i) => { const s = normText(t); lines.push(s); off.push(pos); ci.push(kind); ts.push(Math.floor((tm || 0) / 1000) >>> 0); ref.push(i); pos += s.length + 1; };
    for (const r of W) {
      if (!isMain(r) || !r.t) continue;
      const i = at.get(r.t);
      if (i !== undefined) { const e = T[i]; e[6]++; e[7] += r.s || 0; if (r.tm > e[8]) e[8] = r.tm; continue; }
      const c = C.get(r.t);
      if (!c || !c.key) continue;
      at.set(r.t, T.length);
      T.push([r.t, (c.s ? 's|' : 'f|') + c.key, c.sk || '', c.sl || '', c.e == null ? -1 : c.e, c.et || '', 1, r.s || 0, r.tm]);
    }
    agg.series.forEach((e, i) => add(e[1], KIND.serie, e[7], i));
    agg.films.forEach((e, i) => add(e[1], KIND.film, e[5], i));
    T.forEach((e, i) => { if (e[1][0] === 's' && e[5]) add(e[5], KIND.ep, e[8], i); });
    if (agg.search) agg.search.top.forEach((q, i) => add(q[0], KIND.search, q[3], i));
    if (agg.list) agg.list.rows.forEach((r, i) => add(r[0], KIND.list, r[1] ? Date.parse(r[1] + 'T12:00:00Z') : 0, i));
    return { text: lines.join('\n'), off: Uint32Array.from(off), ci: Uint8Array.from(ci), ts: Uint32Array.from(ts), ref: Uint32Array.from(ref), T };
  }
  async function aggregate(db, io) {
    const post = (done, total) => io && io.progress({ phase: 'final', text: $t('Statistiques Netflix et texte de recherche…'), done, total, bytes: done, totalBytes: total });
    const accs = await core.getAll(db, 'nfacc'), G = [];
    post(0, accs.length + 1);
    for (const acc of accs) G.push({ acc, W: await core.getAll(db, 'nfw', core.prefix(acc.u)), S: await core.getAll(db, 'nfs', core.prefix(acc.u)), R: await core.getAll(db, 'nfr', core.prefix(acc.u)), L: await core.getAll(db, 'nfl', core.prefix(acc.u)) });
    const C = classifyRows(G.flatMap(g => g.W)), views = G.map(g => ({ u: g.acc.u, W: g.W, X: { searches: g.S, ratings: g.R, list: g.L, at: g.acc.list || '' } }));
    if (G.length > 1) views.push({ u: ALL, W: G.flatMap(g => g.W), X: { searches: G.flatMap(g => g.S), ratings: G.flatMap(g => g.R), list: G.flatMap(g => g.L), at: G.reduce((m, g) => ((g.acc.list || '') > m ? g.acc.list : m), ''), profs: accs.map(a => ({ u: a.u })) } });
    else await core.delKeys(db, 'kv', ['nfagg|' + ALL, 'nfcorpus|' + ALL]);
    for (let i = 0; i < views.length; i++) {
      const v = views[i], agg = buildAgg(v.W, v.X, C);
      await core.kvSet(db, 'nfagg|' + v.u, agg);
      await core.kvSet(db, 'nfcorpus|' + v.u, buildCorpus(v.W, agg, C));
      post(i + 1, views.length + 1);
    }
    await core.kvSet(db, 'nfaggv|nf', AGG_V);
    return { n: G.reduce((t, g) => t + g.W.length, 0) };
  }
  async function aggregateAll(db, io) { if ((await core.getAll(db, 'nfacc')).length) await aggregate(db, io); }
  // Effacer un profil, ou tout Netflix (les autres plateformes ne bougent pas)
  async function wipe(db, u, io) {
    const all = (await core.getAll(db, 'nfacc')).map(a => a.u), L = u ? all.filter(a => a === u) : all;
    for (const a of L) {
      for (const s of ['nfw', 'nfs', 'nfr', 'nfl']) await core.delKeys(db, s, [core.prefix(a)]);
      await core.delKeys(db, 'kv', ['nfagg|' + a, 'nfcorpus|' + a]);
      await core.delKeys(db, 'nfacc', [a]);
    }
    if (all.length > L.length) { await aggregate(db, io); return; }
    await core.delKeys(db, 'kv', ['nfagg|' + ALL, 'nfcorpus|' + ALL, 'nfaggv|nf']);
  }
  // Tâches lancées dans le fil d'arrière-plan
  async function task(d, io) {
    const db = await core.openDB();
    try {
      if (d.op === 'aggregate') { await aggregateAll(db, io); return { ok: true }; }
      if (d.op === 'wipe') { await wipe(db, d.a, io); return { ok: true }; }
      throw new Error($t('opération inconnue'));
    } finally { db.close(); }
  }

  /* ---------- Pour l'interface : lectures ciblées et calculs à la demande ---------- */
  // profils : [{ u, name, imports… }], le plus actif d'abord ; aggs : statistiques de chacun, et « * » pour tous ensemble quand il y en a plusieurs
  async function load(db) {
    const profs = await core.getAll(db, 'nfacc');
    if (!profs.length) return null;
    const aggs = core.dict();
    for (const u of [...profs.map(p => p.u), ALL]) { const g = await core.kvGet(db, 'nfagg|' + u); if (g) { for (const k of ['years', 'months', 'days', 'sup', 'yearTop']) core.bare(g[k]); aggs[u] = g; } }
    const w = p => (aggs[p.u] ? aggs[p.u].n : 0);
    profs.sort((x, y) => w(y) - w(x) || cmpS(x.name || '', y.name || ''));
    return { profs, aggs, aggv: (await core.kvGet(db, 'nfaggv|nf')) || 0 };
  }
  const loadCorpus = (db, u) => core.kvGet(db, 'nfcorpus|' + u);
  async function stale(db) { return (await core.getAll(db, 'nfacc')).length > 0 && ((await core.kvGet(db, 'nfaggv|nf')) || 0) < AGG_V; }
  // Lignes d'une série ou d'un film (tag : « s|clé » ou « f|clé »), par l'index des titres exacts
  async function entRecords(db, corpus, tag, us) {
    const out = [];
    for (const e of (corpus && corpus.T) || []) if (e[1] === tag) for (const u of us) for (const r of await core.getAll(db, 'nfw', IDBKeyRange.only([u, e[0]]), 'at')) if (isMain(r)) out.push(r);
    return out.sort(bySec);
  }
  // Visionnages d'une date (heure du téléphone), liste rapide comprise
  async function dayRecords(db, dk, us) {
    const [y, m, d] = dk.split('-').map(Number), t0 = new Date(y, m - 1, d).getTime(), t1 = new Date(y, m - 1, d + 1).getTime() - 1, q = Date.UTC(y, m - 1, d, 12), out = [];
    for (const u of us) for (const r of await core.getAll(db, 'nfw', IDBKeyRange.bound([u, Math.min(t0, q)], [u, Math.max(t1, q), []]))) if (dayOf(r) === dk) out.push(r);
    return out.sort(bySec);
  }
  // Visionnages d'une année (heure du téléphone), liste rapide comprise
  async function yearRecords(db, y, us) {
    const t0 = Math.min(new Date(y, 0, 1).getTime(), Date.UTC(y, 0, 1)), t1 = Math.max(new Date(y + 1, 0, 1).getTime(), Date.UTC(y + 1, 0, 1)) - 1, out = [];
    for (const u of us) for (const r of await core.getAll(db, 'nfw', IDBKeyRange.bound([u, t0], [u, t1, []]))) if (when(r).y === y) out.push(r);
    return out.sort(bySec);
  }
  // Fiche d'une série ou d'un film, à partir de ses lignes et des titres exacts du texte de recherche. own : la saison porte un nom à elle (« Asylum »), pas un numéro
  function entDetail(rows, corpus, tag) {
    const R = rows.filter(isMain).sort(bySec);
    if (!R.length) return null;
    const info = new Map(((corpus && corpus.T) || []).filter(e => e[1] === tag).map(e => [e[0], e])), idOf = r => { const e = info.get(r.t); return !e ? r.t : e[2] + '|' + (e[4] >= 0 ? 'e' + e[4] : 't' + keyOf(e[5])); };
    const years = {}, months = {}, hours = new Array(24).fill(0), days = new Map(), seas = new Map(), far = new Map(), dev = new Map(), by = new Map();
    let sec = 0, noDur = 0;
    for (const r of R) {
      const w = when(r), dk = dk3(w), s = r.s || 0, e = info.get(r.t), id = idOf(r);
      sec += s; if (r.s == null) noDur++;
      const y = years[w.y] || (years[w.y] = [0, 0]); y[0]++; y[1] += s;
      const m = months[dk.slice(0, 7)] || (months[dk.slice(0, 7)] = [0, 0]); m[0]++; m[1] += s;
      if (w.h >= 0) hours[w.h]++;
      const d = days.get(dk) || [0, 0]; d[0]++; d[1] += s; days.set(dk, d);
      if (r.b > (far.get(id) || 0)) far.set(id, r.b);
      if (r.d) { const f = deviceFamily(r.d); dev.set(f, (dev.get(f) || 0) + 1); }
      if (!by.has(r.a)) by.set(r.a, []); by.get(r.a).push(r);
      if (!e || tag[0] !== 's') continue;
      if (!seas.has(e[2])) seas.set(e[2], { k: e[2], name: e[3], eps: new Map() });
      const E = seas.get(e[2]).eps, p = E.get(id) || { e: e[4], t: e[5], n: 0, sec: 0, first: r.tm, last: 0, q: 0, L: [] };
      p.n++; p.sec += s; p.last = r.tm; p.q = r.q || 0; if (e[5]) p.t = e[5]; p.L.push(r); E.set(id, p);
    }
    let bestDay = null; for (const [dk, v] of days) if (!bestDay || v[1] > bestDay.sec || (v[1] === bestDay.sec && v[0] > bestDay.n)) bestDay = { dk, n: v[0], sec: v[1] };
    const run = [], perProf = f => { let p = 1; for (const L of by.values()) { const G = new Map(); for (const r of L) { const k = f(r); if (!G.has(k)) G.set(k, []); G.get(k).push(r); } for (const x of G.values()) p = Math.max(p, passesOf(x)); } return p; };
    if (tag[0] === 's') for (const L of by.values()) run.push(...marathonsOf(L, idOf, id => far.get(id)));
    run.sort((x, y) => y.n - x.n || y.sec - x.sec);
    const num = k => { const m = /^([a-z])(\d+)/.exec(k); return m ? +m[2] : 1e9; };
    const seasons = [...seas.values()].sort((x, y) => num(x.k) - num(y.k) || cmpS(x.name, y.name)).map(s => ({ name: s.name, own: s.k[0] === 'n', eps: [...s.eps.values()].sort((x, y) => (x.e < 0 ? 1e9 : x.e) - (y.e < 0 ? 1e9 : y.e) || x.first - y.first).map(p => ({ e: p.e, t: p.t, n: p.n, sec: p.sec, first: p.first, last: p.last, q: p.q, passes: passesOf(p.L) })) }));
    return { n: R.length, sec, noDur, first: R[0], last: R[R.length - 1], years, months, hours, days: days.size, bestDay, seasons, nEps: seasons.reduce((t, s) => t + s.eps.length, 0), run, passes: tag[0] === 'f' ? perProf(() => '') : perProf(idOf), dev: [...dev].sort((x, y) => y[1] - x[1] || cmpS(x[0], y[0])), rows: R };
  }
  // Moments datés pour « Ce jour-là » : journées et premiers épisodes
  function otdItems(agg) {
    if (!agg) return [];
    const items = [], noonOf = k => Math.floor(new Date(k + 'T12:00:00').getTime() / 1000);
    for (const [dk, v] of Object.entries(agg.days || {})) items.push({ ts: noonOf(dk), dk, k: 'day', n: v[0], sec: v[1], tag: v[2] || '', t: v[3] || '' });
    for (const e of (agg.series || []).slice(0, 200)) if (e[4] > 2) { const dk = dkOf(e[6]); items.push({ ts: noonOf(dk), dk, k: 'debut', tag: 's|' + e[0], t: e[1], n: e[4], sec: e[3] }); }
    return items;
  }

  /* ---------- Durées et noms en clair ---------- */
  const wide = t => t.replace(/\u202f/g, '\u00a0'); // milliers séparés par une espace qui se voit, comme partout dans l'appli
  // 2 700 s → « 45 min » ; 8 040 s → « 2 h 14 » ; au-delà de 100 h, l'heure suffit
  function hm(sec) {
    const m = Math.round((sec || 0) / 60), h = Math.floor(m / 60);
    return m < 60 ? $t`${m} min` : h >= 100 ? $t`${wide(core.NF0.format(Math.round(sec / 3600)))} h` : m % 60 ? $t`${h} h ${pad(m % 60)}` : $t`${h} h`;
  }
  const daysOf = sec => { const d = sec / 86400; const v = d < 100 ? Math.round(d * 10) / 10 : Math.round(d); return LG.n(v) + ' ' + word(LG.fr() ? (d < 1.95 ? 1 : 2) : v, 'jour', 'jours'); };
  const REG = {};
  const landName = c => { const l = LG.fr() ? 'fr' : 'en'; try { REG[l] = REG[l] || new Intl.DisplayNames([l], { type: 'region' }); return REG[l].of(c) || c; } catch (_) { return c; } };
  const SUP_FR = LG.keep(() => ({ HOOK: $t('aperçus automatiques'), TRAILER: $t('bandes-annonces'), TEASER_TRAILER: $t('bandes-annonces courtes'), RECAP: $t('résumés'), CINEMAGRAPH: $t('images animées'), TUTORIAL: $t('modes d\'emploi'), PREVIEW: $t('extraits'), BUMPER: $t('génériques courts'), BONUS_VIDEO: $t('bonus') }));
  const supOf = agg => Object.entries((agg && agg.sup) || {}).map(([k, v]) => [SUP_FR[k] || $t('autres vidéos annexes'), v[0], v[1]]).reduce((L, x) => { const o = L.find(y => y[0] === x[0]); if (o) { o[1] += x[1]; o[2] += x[2]; } else L.push(x); return L; }, []).sort((x, y) => y[1] - x[1]);

  /* ---------- Anecdotes Netflix ----------
   * Uniquement des chiffres déjà calculés. Chaque anecdote : humeur du petit miroir, texte, noms à flouter (hide), et sa source (fiche, journée,
   * classement, rubrique d'Activité, recherche). Sans la donnée, pas d'anecdote : une liste rapide n'en a ni sur les heures, ni sur les durées. */
  function anecdotes(agg) {
    const F = [], add = (id, mood, text, hide, src) => F.push({ id, mood, text, hide: (hide || []).filter(Boolean), src: src || null });
    if (!agg || !agg.n) return F;
    const nf = x => core.NF0.format(Math.round(x || 0)), q = s => $t`« ${s} »`, day = tm => core.fdl(tm / 1000), dayQ = (tm, quick) => (quick ? core.fdk(new Date(tm).toISOString().slice(0, 10)) : day(tm));
    const src = tag => (tag ? { ent: tag } : null), T = agg.series[0], sup = supOf(agg), supN = sup.reduce((t, x) => t + x[1], 0), supS = sup.reduce((t, x) => t + x[2], 0);
    if (agg.sec >= 36000) add('temps', 'fier', `${$t`${nf(agg.sec / 3600)} heures de visionnage depuis le ${dayQ(agg.first, agg.oldest[3])}, soit ${daysOf(agg.sec)} sans interruption.`}${core.quipLine('heures', { sec: agg.sec })}`, [], { tab: 'annees' });
    if (T && T[4] >= 5) add('devoree', 'rieur', $t`Ta série la plus dévorée : ${T[1]}, ${T[3] ? `${$t`${hm(T[3])} pour`} ` : ''}${pl(T[4], 'épisode', 'épisodes')} différents.`, [T[1]], src('s|' + T[0]));
    const m = agg.run && agg.run.top[0], ml = agg.run && agg.run.long;
    if (m && m[2] >= 4) add('marathon', 'surpris', `${$t`${m[1]}, le ${day(m[4])} : ${nf(m[2])} épisodes d'affilée, ${hm(m[3])} de visionnage.`}${core.quipLine('marathon', { n: m[2] })}`, [m[1]], { tab: 'marathons' });
    if (ml && m && ml[4] !== m[4] && ml[3] >= 3 * 3600) add('marathon-long', 'pensif', $t`Ta plus longue traite sur une même série : ${ml[1]}, ${hm(ml[3])}, le ${day(ml[4])}.`, [ml[1]], { tab: 'marathons' });
    if (agg.night && agg.night.sec >= 3 * 3600) { const d = new Date(agg.night.dk + 'T12:00:00'), e = new Date(d); e.setDate(d.getDate() + 1); add('nuit', 'nuit', $t`Ta nuit la plus longue, commencée le ${core.fdk(agg.night.dk)} : ${hm(agg.night.sec)} de visionnages lancés entre 22 h et 6 h${agg.night.top && agg.night.top[1] ? $t`, surtout ${agg.night.top[1]}` : ''}.`, [agg.night.top && agg.night.top[1]], { day: agg.night.dk }); }
    const L = agg.list;
    if (L && L.never >= 3) add('cimetiere', 'pensif', `${$t`${nf(L.never)} titres de Ma liste n'ont jamais été lancés, sur ${nf(L.told)}.`}${core.quipLine('cimetiere', { n: L.never })}`, [], { tab: 'liste' });
    const old = L && L.rows.find(r => !r[2] && r[1]);
    if (old) add('patience', 'nostalgique', $t`${q(old[0])} attend dans Ma liste depuis le ${core.fdk(old[1])}. Toujours pas lancé.`, [old[0]], { tab: 'liste' });
    if (supN >= 20) add('annonces', 'surpris', `${$t`${nf(supN)} aperçus et bandes-annonces${supS >= 60 ? $t`, soit ${hm(supS)}` : ''}. Rien de tout ça ne compte dans tes heures.`}${core.quipLine('annonces', { sec: supS })}`, [], { aside: 1 });
    if (agg.short[0] >= 20) add('faux-departs', 'pensif', $t`${nf(agg.short[0])} lancements n'ont pas tenu une minute. Ils sont comptés à part, eux aussi.`, [], { aside: 1 });
    if (agg.inter.length) { const n = agg.inter.reduce((t, x) => t + x[1], 0); add('interactif', 'content', $t`${pl(n, 'lecture', 'lectures')} d'histoires où c'est toi qui choisis la suite, dont ${q(agg.inter[0][0])}.`, [agg.inter[0][0]], src(agg.inter[0][3])); }
    if (agg.auto >= 20) add('tout-seul', 'rieur', `${$t`${nf(agg.auto)} visionnages ont démarré tout seuls, sans la moindre action de ta part.`}${core.quipLine('toutseul', { n: agg.auto })}`, [], { tab: 'annees' });
    const ag = agg.again.top[0];
    if (ag) add('revu', 'nostalgique', `${$t`${q(ag[0])}, vu ${nf(ag[2])} fois d'après tes signets.`}${ag[2] > 4 ? $t(' La fin ne surprend plus personne.') : ''}`, [ag[0]], src(ag[1]));
    if (agg.bestDay && (agg.bestDay.sec >= 3 * 3600 || (!agg.sec && agg.bestDay.n >= 5))) add('journee', 'surpris', $t`Le ${core.fdk(agg.bestDay.dk)}, ${agg.bestDay.sec ? $t`${hm(agg.bestDay.sec)} de visionnage` : $t`${nf(agg.bestDay.n)} titres`} en une seule journée. Ton record.`, [], { day: agg.bestDay.dk });
    const dv = agg.dev[0], dt = agg.dev.reduce((t, x) => t + x[2], 0);
    if (dv && dt >= 36000 && dv[0] !== 'autre') add('appareil', 'content', $t`${nf((100 * dv[2]) / dt)} % de ton temps passe par ${{ tv: $t('la télé ou un boîtier'), web: $t('un navigateur'), android: $t('un appareil Android'), ios: $t('un iPhone ou un iPad'), console: $t('une console de jeu') }[dv[0]]}.`, [], { rank: 'appareils' });
    if (agg.land.length > 1) { const N = agg.land.map(x => landName(x[0])), t = N.length > 5 ? $t`${N.slice(0, 4).join(', ')} et ${N.length - 4} autres` : $t`${N.slice(0, -1).join(', ')} et ${N[N.length - 1]}`; add('pays', 'fier', $t`Regardé depuis ${nf(N.length)} pays : ${t}.`, [t], { rank: 'appareils' }); }
    const Q = agg.search;
    if (Q && Q.top[0] && Q.top[0][1] > 1) add('recherche', 'pensif', $t`Ta recherche la plus fréquente : ${q(Q.top[0][0])}, tapée ${nf(Q.top[0][1])} fois.`, [Q.top[0][0]], { search: Q.top[0][0] });
    if (Q && Q.n >= 20) add('conversion', 'content', $t`${nf(Q.played)} de tes ${nf(Q.n)} recherches ont fini par une lecture, soit ${nf((100 * Q.played) / Q.n)} %.`, [], { tab: 'recherches' });
    const N = agg.rate;
    if (N && N.thumb.n >= 3) add('pouces', 'content', [[N.thumb.love, $t('coup de cœur'), $t('coups de cœur')], [N.thumb.up, $t('pouce vers le haut'), $t('pouces vers le haut')], [N.thumb.down, $t('pouce vers le bas'), $t('pouces vers le bas')]].filter(x => x[0]).map(x => pl(x[0], x[1], x[2])).join(', ').replace(/, ([^,]*)$/, (z, a) => $t(' et ') + a) + '.', [], { rank: 'notes' });
    if (N && N.star.n >= 3) add('etoiles', 'nostalgique', $t`Du temps des étoiles, tu as noté ${nf(N.star.n)} titres : ${LG.n(Math.round((10 * N.star.sum) / N.star.n) / 10)} sur 5 en moyenne. La dernière date du ${day(N.star.last)}.`, [], { rank: 'notes' });
    if (agg.loyal && agg.loyal[8] >= 3) add('fidele', 'fier', $t`${agg.loyal[1]} revient dans ton historique sur ${nf(agg.loyal[8])} années différentes.`, [agg.loyal[1]], src('s|' + agg.loyal[0]));
    if (agg.oldest && agg.oldest[0]) add('premier', 'nostalgique', $t`Le plus vieux visionnage de ton archive : ${q(agg.oldest[0])}, le ${dayQ(agg.oldest[2], agg.oldest[3])}.`, [agg.oldest[0]], { day: agg.oldest[3] ? new Date(agg.oldest[2]).toISOString().slice(0, 10) : dkOf(agg.oldest[2]) });
    let pi = 0;
    agg.heat.forEach((v, i) => { if (v > agg.heat[pi]) pi = i; });
    if (agg.heat[pi] >= 5) add('heure', 'content', $t`Ton heure de pointe sur Netflix : le ${core.DAYS_FR[Math.floor(pi / 24)]} vers ${pi % 24} h.`, [], { tab: 'horloge' });
    if (agg.streak && agg.streak.n >= 5) add('jours', 'fier', `${$t`${nf(agg.streak.n)} jours de suite avec au moins un visionnage, du ${core.fdk(agg.streak.from)} au ${core.fdk(agg.streak.to)}.`}${core.quipLine('serie', { n: agg.streak.n })}`, [], { day: agg.streak.from });
    if (agg.bestMonth && Object.keys(agg.months).length >= 3) add('mois', 'surpris', $t`Ton mois le plus chargé : ${core.MFL.format(new Date(agg.bestMonth.ym + '-15T12:00:00'))}, avec ${agg.bestMonth.sec ? $t`${hm(agg.bestMonth.sec)} de visionnage` : $t`${nf(agg.bestMonth.n)} titres`}.`, [], { tab: 'annees' });
    if (agg.stopped >= 3) add('vingt-minutes', 'pensif', $t`${nf(agg.stopped)} films ou programmes n'ont jamais dépassé la 20e minute.`, [], { rank: 'films/laisses' });
    return F;
  }

  // Socle commun pour croiser les plateformes (voir engine.js) : visionnages par mois et par jour ; pas de personnes ici
  function activity(agg) {
    const f = o => Object.fromEntries(Object.entries(o || {}).map(([k, v]) => [k, v[0]]));
    return { unit: 'visionnages', months: f(agg && agg.months), days: f(agg && agg.days) };
  }
  const people = () => [];
  // Bilan en image (5.2.1, voir engine.js) : des nombres et des dates, jamais un titre, un profil ni une recherche. div : secondes → heures
  function cardRows(agg) {
    const L = [], f = i => Object.fromEntries(Object.entries(agg.months).map(([k, v]) => [k, v[i]]));
    if (!agg || !agg.n) return L;
    if (agg.sec) L.push({ k: 'time', one: $k('heure regardée'), many: $k('heures regardées'), months: f(1), div: 3600, first: agg.first, last: agg.last });
    L.push({ k: 'view', one: $k('visionnage'), many: $k('visionnages'), months: f(0), first: agg.first, last: agg.last });
    if (agg.search) L.push({ k: 'search', one: $k('recherche'), many: $k('recherches'), months: agg.search.months, first: agg.search.first, last: agg.search.last });
    return L;
  }

  return {
    id: 'netflix', label: 'Netflix', short: 'Netflix', VERSION, AGG_V, ACC: ALL, stores: STORES,
    rebuiltKv: /^(nfagg|nfcorpus)\|/, aggvKv: /^nfaggv\|/, accStore: 'nfacc', accWords: [$k('profil'), $k('profils')], vol: { nfw: [$k('visionnage ou aperçu'), $k('visionnages et aperçus')], nfs: [$k('recherche'), $k('recherches')], nfr: [$k('note'), $k('notes')], nfl: [$k('titre dans Ma liste'), $k('titres dans Ma liste')] },
    wants, detect, prepare, importArchives, aggregateAll, task,
    api: {
      VERSION, AGG_V, ALL, KIND, FAMILIES, utc, dur, when, dkOf, ymOf, dayOf, isMain, kindOf, columns, headKind, triple, quickDates, keyOf, splitTitle, classifyTitles, classifyRows, deviceFamily, readArchive,
      keyed: KEYED, mergeRow, mergeRows, quickScore, linkProfiles, passesOf, marathonsOf, searchStats, ratingStats, buildAgg, buildCorpus, entDetail, otdItems, anecdotes, activity, people, cardRows,
      entRecords, dayRecords, yearRecords, STOP, load, loadCorpus, stale, hm, daysOf, landName, supOf,
    },
  };
}
// Inscription du module (lu par l'interface, qui le passe au moteur et au fil d'arrière-plan)
if (typeof self !== 'undefined') (self.MIROIR_MODULES = self.MIROIR_MODULES || []).push(netflixEngine);
