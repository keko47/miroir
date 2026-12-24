/* Miroir 5.1 — module YouTube & YouTube Music (moteur).
 * Branché sur le cœur par engineMain([youtubeEngine]) : la page comme le fil d'arrière-plan le reçoivent.
 * Lit un export Google Takeout (français ou anglais) : historique des vidéos regardées et des recherches (JSON, ou pages HTML depuis la 5.1),
 * abonnements, commentaires, playlists, bibliothèque musicale et chaîne (CSV). Le reste de l'archive (vidéos,
 * miniatures, pages HTML) n'est jamais décompressé.
 *
 * Règles de lecture (vérifiées sur la structure réelle d'un export) :
 *  - Musique ou vidéo : « header » = « YouTube Music » ou lien music.youtube.com. Jamais « products » (toujours ["YouTube"]).
 *  - Titre : préfixe « Vous avez regardé » / « Watched » retiré ; vidéos supprimées ou indisponibles gardées dans les totaux,
 *    écartées des classements ; publicités (« Issu des annonces Google » / « From Google Ads ») comptées à part.
 *  - Artiste ou chaîne : suffixe « - Topic » / « - Sujet » retiré, pour regrouper les écoutes d'un même artiste.
 *  - Dates : « time » en heure universelle ; tout est regroupé à l'heure locale du téléphone.
 */
function youtubeEngine(core) {
  'use strict';
  const VERSION = '5.5.0';
  const ACC = 'yt'; // un seul profil YouTube par appareil (le champ « a » garde la porte ouverte à plusieurs)
  const AGG_V = 1;  // version des statistiques YouTube : plus ancienne → recalcul local au lancement
  const STORES = {
    ytw: { keyPath: ['a', 'tm', 'h'], idx: [['ak', ['a', 'k']]], types: { t: 's', c: 's', k: 's', v: 's', cu: 's', m: 'n', g: 'n', ad: 'n', x: 'n' } }, // visionnages et écoutes, dans l'ordre du temps
    yts: { keyPath: ['a', 'tm', 'h'], types: { q: 's', m: 'n', x: 'n' } },                               // recherches
    ytc: { keyPath: ['a', 'id'], types: { x: 's', v: 's', p: 'n', post: 'n' } },                                    // commentaires
    ytacc: { keyPath: 'u', types: { name: 's', cid: 's', imports: 'a' } },                                          // profil YouTube et historique de ses imports
  };
  const { normText, h53, pathKey, $t, $k, pl } = core;
  const pad = x => String(x).padStart(2, '0');
  const dkOf = tm => { const d = new Date(tm); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
  const ymOf = tm => { const d = new Date(tm); return d.getFullYear() + '-' + pad(d.getMonth() + 1); };

  /* ---------- Nettoyage ---------- */
  const PFX_WATCH = /^(?:vous avez regard[ée]|vous avez [ée]cout[ée]|watched|listened to)\s+/i;
  const PFX_SEARCH = /^(?:vous avez recherch[ée]|searched for)\s+/i;
  const GONE = /^(?:une vid[ée]o qui a [ée]t[ée] (?:supprim[ée]e|retir[ée]e)|a video that has been removed|une vid[ée]o (?:priv[ée]e|indisponible)|a private video|an? (?:unavailable|deleted) video)\.?$/i;
  const AD = /google ads|annonces google|google adverts|anuncios de google/i;
  const TOPIC = /(?<!\s)\s+-\s+(?:topic|sujet|thema|tema|t[óo]pico|argomento)$/i;
  const cleanTitle = t => core.txt(t).normalize('NFC').replace(/\s+/g, ' ').trim().replace(PFX_WATCH, '');
  const cleanArtist = s => core.txt(s).normalize('NFC').replace(/\s+/g, ' ').trim().replace(TOPIC, '').trim();
  // Clé de regroupement : sans casse ni accents ; « DamsoVEVO » rejoint « Damso » (chaîne officielle des clips)
  const keyOf = name => { let s = String(name || ''); if (s.endsWith('VEVO') && /\S\S$/.test(s.slice(0, -4))) s = s.slice(0, -4); return normText(s).trim(); };
  const okTm = t => (t > 0 && t < core.lastTs() * 1000 ? t : 0); // date plausible (jamais dans l'avenir), sinon 0
  const isUrl = s => /^https?:\/\//i.test(s);
  function videoId(u) {
    const m = String(u || '').match(/[?&]v=([\w-]{6,})/) || String(u || '').match(/youtu\.be\/([\w-]{6,})/) || String(u || '').match(/\/(?:shorts|live|embed)\/([\w-]{6,})/);
    return m ? m[1] : '';
  }
  const channelId = u => { const m = String(u || '').match(/\/channel\/(UC[\w-]{10,})/); return m ? m[1] : ''; };
  const isAd = it => Array.isArray(it.details) && it.details.some(d => d && AD.test(String(d.name || d.text || '')));
  const isMusic = it => String(it.header || '').trim().toLowerCase() === 'youtube music' || /music\.youtube\.com/i.test(String(it.titleUrl || ''));
  // Une entrée de l'historique des vidéos regardées → élément compact (ou null si ce n'en est pas une)
  function watchEntry(it, a) {
    if (!it || typeof it !== 'object') return null;
    const tm = okTm(Date.parse(it.time));
    if (!(tm > 0)) return null;
    const raw = core.txt(it.title).normalize('NFC').trim();
    if (PFX_SEARCH.test(raw)) return null;
    if (!PFX_WATCH.test(raw) && !it.titleUrl) return null;
    let t = cleanTitle(raw);
    const v = videoId(it.titleUrl), m = isMusic(it) ? 1 : 0, sub = Array.isArray(it.subtitles) && it.subtitles[0] ? it.subtitles[0] : null;
    let g = 0;
    if (GONE.test(t) || isUrl(t) || (!t && !v)) { g = 1; t = ''; }
    const c = sub ? cleanArtist(sub.name) : '';
    const r = { a: a || ACC, tm, h: h53((v || t || raw) + (m ? '|m' : '')).slice(0, 8), t, c, k: g ? '' : keyOf(c), m };
    if (v) r.v = v;
    if (g) r.g = 1;
    if (isAd(it)) r.ad = 1;
    const cu = sub ? channelId(sub.url) : '';
    if (cu) r.cu = cu;
    return r;
  }
  function searchEntry(it, a) {
    if (!it || typeof it !== 'object' || isAd(it)) return null;
    const tm = okTm(Date.parse(it.time));
    if (!(tm > 0)) return null;
    const raw = core.txt(it.title).normalize('NFC').replace(/\s+/g, ' ').trim();
    let q = PFX_SEARCH.test(raw) ? raw.replace(PFX_SEARCH, '') : '';
    if (!q) { const m = String(it.titleUrl || '').match(/[?&]search_query=([^&]+)/); if (m) { try { q = decodeURIComponent(m[1].replace(/\+/g, ' ')); } catch (_) { q = ''; } } }
    q = q.trim();
    if (!q) return null;
    return { a: a || ACC, tm, h: h53(q).slice(0, 8), q, m: isMusic(it) ? 1 : 0 };
  }
  // Texte d'un commentaire : brut, ou JSON de Takeout ({"text":…} ou {"takeoutSegments":[{"text":…}]})
  function commentText(s) {
    s = String(s || '').trim();
    if (!/^[{[]/.test(s)) return s;
    try {
      const out = [];
      (function walk(o) { if (Array.isArray(o)) o.forEach(walk); else if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) { if (k === 'text' && typeof v === 'string') out.push(v); else if (typeof v === 'object') walk(v); } })(JSON.parse(s));
      return out.join('').trim() || s;
    } catch (_) { return s; }
  }
  // Dates des CSV : ISO (2023-05-04T18:22:10.123+00:00) ou « 2023-05-04 18:22:10 UTC »
  function parseTime(s) {
    s = String(s || '').trim();
    if (!s) return 0;
    let t = Date.parse(s);
    if (!(t > 0)) t = Date.parse(s.replace(' UTC', 'Z').replace(/^(\d{4}-\d{2}-\d{2}) /, '$1T'));
    return okTm(t);
  }

  /* ---------- Historique au format HTML (5.1) ----------
   * Google Takeout sort l'historique en pages web par défaut. Plutôt que de faire refaire l'export (des heures, parfois
   * des jours), Miroir lit ces pages : une « carte » par entrée (outer-cell), avec l'en-tête (YouTube ou YouTube Music),
   * l'action et son lien, la chaîne, la date écrite dans la langue du compte, et les détails (publicité).
   * Seule différence avec le JSON : l'heure est à la seconde, et le fuseau est celui écrit dans la page. */
  const MON3 = { jan: 1, ene: 1, gen: 1, sty: 1, ian: 1, feb: 2, fev: 2, lut: 2, mar: 3, maa: 3, mrt: 3, apr: 4, avr: 4, abr: 4, kwi: 4, may: 5, mai: 5, mag: 5, mei: 5, maj: 5,
    jun: 6, giu: 6, cze: 6, jul: 7, lug: 7, lip: 7, aug: 8, aou: 8, ago: 8, sie: 8, sep: 9, set: 9, wrz: 9, oct: 10, okt: 10, ott: 10, out: 10, paz: 10, nov: 11, lis: 11, dec: 12, dez: 12, dic: 12, gru: 12 };
  const monthOf = w => (w.startsWith('juin') ? 6 : w.startsWith('juil') ? 7 : w.length >= 3 && w !== 'jui' ? MON3[w.slice(0, 3)] || 0 : 0);
  // Abréviations de fuseau (minutes par rapport à UTC) ; plusieurs valeurs : ambiguë, tranchée par le fuseau du téléphone
  const TZ = { UTC: [0], GMT: [0], UT: [0], Z: [0], WET: [0], WEZ: [0], WEST: [60], BST: [60], IST: [330, 60, 120], CET: [60], CEST: [120], MEZ: [60], MESZ: [120], HNEC: [60], HAEC: [120],
    EET: [120], EEST: [180], OEZ: [120], OESZ: [180], MSK: [180], TRT: [180], EST: [-300], EDT: [-240], CST: [-360, 480], CDT: [-300], MST: [-420], MDT: [-360], PST: [-480], PDT: [-420],
    AKST: [-540], AKDT: [-480], HST: [-600], AST: [-240, 180], ADT: [-180], NST: [-210], NDT: [-150], HNE: [-300], HAE: [-240], HNC: [-360], HAC: [-300], HNR: [-420], HAR: [-360],
    HNP: [-480], HAP: [-420], HNA: [-240], HAA: [-180], HNT: [-210], HAT: [-150], JST: [540], KST: [540], HKT: [480], SGT: [480], AWST: [480], ACST: [570], ACDT: [630], AEST: [600], AEDT: [660],
    NZST: [720], NZDT: [780], WIB: [420], ICT: [420], PHT: [480], PKT: [300], BRT: [-180], ART: [-180], CLT: [-240], CLST: [-180], COT: [-300], PET: [-300], SAST: [120], WAT: [60], CAT: [120], EAT: [180] };
  const TIME_RE = /(\d{1,2})(?::|\s?h\s?)(\d{2})(?::|\s?min\s?)(\d{2})(?:\s?s\b)?(?:\s?([ap])\.?\s?m\.?(?![a-z]))?/i;
  // « 20 déc. 2026, 15:27:34 UTC+1 », « Dec 20, 2026, 3:27:34 PM EST », « 20.12.2026, 15:27:34 MEZ », « 20 de dez. de 2026, 15:27:34 GMT-3 »…
  // → { tm (ms), guess } ; guess : aucun fuseau lisible, heure du téléphone. null si la date est illisible.
  function takeoutTime(raw) {
    const s = String(raw || '').replace(/[\u00a0\u202f\u2009]/g, ' ').replace(/\u2212/g, '-').replace(/\s+/g, ' ').trim();
    const t = s.match(TIME_RE);
    if (!t) return null;
    let h = +t[1];
    const mi = +t[2], se = +t[3];
    if (t[4]) { const pm = /p/i.test(t[4]); h = h === 12 ? (pm ? 12 : 0) : pm ? h + 12 : h; }
    const dp = s.slice(0, t.index), tz = s.slice(t.index + t[0].length).trim();
    let y = 0, mo = 0, d = 0, x;
    if ((x = dp.match(/(\d{4})[./-](\d{1,2})[./-](\d{1,2})/))) { y = +x[1]; mo = +x[2]; d = +x[3]; }
    else if ((x = dp.match(/(\d{1,2})[./-](\d{1,2})[./-](\d{2,4})/))) { y = +x[3]; if (y < 100) y += 2000; const p = +x[1], q = +x[2]; if (q > 12) { mo = p; d = q; } else { d = p; mo = q; } }
    else {
      for (const w of dp.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').match(/\p{L}+/gu) || []) { const k = monthOf(w); if (k) { mo = k; break; } }
      const nums = (dp.match(/\d+/g) || []).map(Number);
      y = nums.find(v => v >= 1900 && v < 2100) || 0; d = nums.find(v => v >= 1 && v <= 31 && v !== y) || 0;
    }
    if (!(y && y < 2100 && mo >= 1 && mo <= 12 && d >= 1 && d <= 31 && h < 24 && mi < 60 && se < 61)) return null;
    let off = null, m;
    if ((m = tz.match(/^(?:UTC|GMT|UT)?\s?([+-])(\d{1,2})(?::?(\d{2}))?$/i))) off = (m[1] === '-' ? -1 : 1) * (+m[2] * 60 + (+m[3] || 0));
    else if ((m = tz.match(/^([A-Za-z]{1,5})$/)) && TZ[m[1].toUpperCase()]) {
      const c = TZ[m[1].toUpperCase()], loc = -new Date(y, mo - 1, d, h, mi, se).getTimezoneOffset();
      off = c.includes(loc) ? loc : c[0];
    }
    if (off == null) return { tm: new Date(y, mo - 1, d, h, mi, se).getTime(), guess: true };
    return { tm: Date.UTC(y, mo - 1, d, h, mi, se) - off * 60000, guess: false };
  }
  const ENT = { __proto__: null, amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', emsp: ' ', ensp: ' ', thinsp: ' ' };
  const cp = n => { try { return String.fromCodePoint(n); } catch (_) { return ''; } };
  const unHtml = s => String(s || '').replace(/<br\s*\/?>/gi, '\n').replace(/<[^<>]*>/g, '')
    .replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (z, e) => (e[0] === '#' ? cp(/^#x/i.test(e) ? parseInt(e.slice(2), 16) : +e.slice(1)) : ENT[e.toLowerCase()] != null ? ENT[e.toLowerCase()] : z));
  const A_RE = /<a\s[^<>]*?href="([^"]*)"[^<>]*>([\s\S]*?)<\/a>/i;
  const CELL_MAX = 30000; // une vraie carte fait 1 à 3 Ko : au-delà, page abîmée ou piégée (carte ignorée)
  // Une carte de la page → la même forme qu'un élément du JSON (header, title, titleUrl, subtitles, time, details)
  function htmlCell(cell) {
    if (cell.length > CELL_MAX) return { bad: true };
    const cm = cell.match(/<div class="content-cell[^"]*mdl-typography--body-1(?![^"]*text-right)[^"]*">([\s\S]*?)<\/div>/);
    if (!cm) return null;
    const parts = cm[1].split(/<br\s*\/?>/i);
    let when = '';
    while (parts.length && !(when = unHtml(parts[parts.length - 1]).trim())) parts.pop();
    parts.pop();
    const T = takeoutTime(when);
    if (!T) return { bad: true };
    const hm = cell.match(/<p class="mdl-typography--title">([\s\S]*?)<\/p>/);
    const it = { header: hm ? unHtml(hm[1]).trim() : '', time: new Date(T.tm).toISOString(), html: 1 };
    if (T.guess) it.tzg = 1;
    const first = parts[0] || '', a = first.match(A_RE);
    if (a) { it.titleUrl = unHtml(a[1]); it.title = unHtml(a[2]).replace(/\s+/g, ' ').trim(); }
    else it.title = unHtml(first).replace(/\s+/g, ' ').trim();
    for (const p of parts.slice(1)) { const c = p.match(A_RE); if (c) { it.subtitles = [{ name: unHtml(c[2]).replace(/\s+/g, ' ').trim(), url: unHtml(c[1]) }]; break; } }
    const cap = cell.match(/mdl-typography--caption"[^>]*>([\s\S]*?)<\/div>/);
    if (cap) { const tx = unHtml(cap[1]); const ad = tx.split(/\n/).map(z => z.trim()).find(z => AD.test(z)); if (ad) it.details = [{ name: ad }]; }
    return it;
  }
  // Lecture en flux d'une page d'historique : carte par carte, par paquets (une page de 150 Mo n'est jamais gardée entière)
  async function htmlItems(stream, onBatch, batch) {
    batch = batch || 2000;
    const reader = stream.pipeThrough(new TextDecoderStream('utf-8')).getReader();
    const MARK = '<div class="outer-cell';
    let buf = '', items = [], total = 0, bad = 0;
    const flush = async () => { if (items.length) { const b = items; items = []; total += b.length; await onBatch(b); } };
    const take = cell => { const it = htmlCell(cell); if (it && it.bad) bad++; else if (it) items.push(it); };
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      buf += value;
      let i = buf.indexOf(MARK), j;
      if (i < 0) { buf = buf.slice(-MARK.length); continue; }
      while ((j = buf.indexOf(MARK, i + MARK.length)) >= 0) { take(buf.slice(i, j)); i = j; if (items.length >= batch) await flush(); }
      buf = buf.slice(i);
      if (buf.length > 40 * CELL_MAX) { bad++; buf = buf.slice(-MARK.length); } // carte qui ne finit jamais : lâchée, jamais accumulée
    }
    if (buf.startsWith(MARK)) take(buf);
    await flush();
    return { total, bad };
  }
  // Décalage (multiple d'un quart d'heure, au plus 14 h) qui fait coïncider le plus d'entrées lues « à la seconde » avec
  // celles déjà connues (même empreinte, même seconde une fois décalée). Sert quand le fuseau écrit dans la page ne
  // concorde pas avec les données déjà là (abréviation ambiguë, compte réglé sur un autre fuseau). Deux hypothèses :
  // un décalage fixe, ou « heure du téléphone » (le décalage suit l'heure d'été et d'hiver, entrée par entrée).
  const tzo = tm => new Date(tm).getTimezoneOffset() * 60000; // ms à ajouter à une heure locale lue comme UTC
  function tzShift(recs, known) {
    const by = new Map();
    for (const e of known) { const s = Math.floor(e.tm / 1000), L = by.get(e.h); if (L) L.push(s); else by.set(e.h, [s]); }
    const votes = new Map();
    let tot = 0, loc = 0;
    for (const r of recs) {
      const L = by.get(r.h);
      if (!L) continue;
      const s = Math.floor(r.tm / 1000), sl = Math.floor((r.tm + tzo(r.tm)) / 1000);
      let hit = false, hl = false;
      for (const k of L) { const dd = k - s; if (Math.abs(dd) <= 14 * 3600 && dd % 900 === 0) { votes.set(dd, (votes.get(dd) || 0) + 1); hit = true; } if (k === sl) hl = true; }
      if (hit) tot++;
      if (hl && sl !== s) loc++;
    }
    let best = 0, bn = 0;
    for (const [dd, v] of votes) if (v > bn) { bn = v; best = dd; }
    const zero = votes.get(0) || 0;
    // Décalages bien appuyés (l'heure d'été et d'hiver peuvent en donner deux dans un même paquet)
    const cands = [...votes].filter(([dd, v]) => dd !== 0 && v >= Math.max(3, 0.1 * tot) && v > zero).sort((x, y) => y[1] - x[1]).map(([dd]) => dd * 1000);
    const strong = n0 => n0 >= 5 && n0 >= 0.3 * tot && n0 > 3 * zero;
    // « Heure du téléphone » quand elle explique plus d'entrées que le meilleur décalage fixe
    if (strong(loc) && loc > bn) return { delta: 0, local: true, evidence: tot, cands };
    return { delta: strong(bn) && best !== 0 ? best * 1000 : 0, local: false, evidence: tot, cands };
  }
  /* ---------- Reconnaissance des fichiers d'un export Takeout ---------- */
  const YT_ROOT = /^youtube(?: (?:et|and|y|e|und|i|og|en) youtube music)?$/;
  // Chemin → genre de fichier utile, ou null (médias, pages web, fichiers sans intérêt : jamais décompressés)
  function classify(name) {
    const p = pathKey(name).replace(/\\/g, '/');
    const segs = p.split('/');
    const ri = segs.findIndex(s => YT_ROOT.test(s.trim()));
    const rel = ri >= 0 ? segs.slice(ri + 1) : segs;
    const file = rel[rel.length - 1] || '', dir = rel.slice(0, -1).join('/');
    const ext = (file.match(/\.([a-z0-9]+)$/) || [])[1] || '';
    const base = file.replace(/\.[a-z0-9]+$/, '').replace(/[-_]+/g, ' ').replace(/\s+/g, ' ').trim();
    const inYT = ri >= 0;
    const isWatch = /watch history|historique des videos regardees|videos regardees|historique de visionnage/.test(base);
    const isSearch = /search history|historique des recherches/.test(base);
    // 5.1 : l'historique en pages web (format par défaut de Takeout) est lu aussi ; le JSON reste préféré quand les deux sont là
    if (ext === 'html' && (isWatch || isSearch)) return { kind: isWatch ? 'watch' : 'search', html: true, rel: rel.join('/'), inYT };
    if (ext === 'json') {
      if (isWatch) return { kind: 'watch', rel: rel.join('/'), inYT };
      if (isSearch) return { kind: 'search', rel: rel.join('/'), inYT };
      return null;
    }
    if (ext !== 'csv') return null;
    const top = rel[0] || '';
    if (/^(abonnements|subscriptions)$/.test(base) || (/^(abonnements|subscriptions)$/.test(top) && rel.length > 1)) return { kind: 'subs', rel: rel.join('/'), inYT };
    if (/^(commentaires|comments)( ?\(\d+\)| \d+)?$/.test(base)) return { kind: 'comments', rel: rel.join('/'), inYT };
    if (/(music library songs|morceaux de la bibliotheque|bibliotheque musicale)/.test(base)) return { kind: 'library', rel: rel.join('/'), inYT };
    if (/(^|\/)(chaines|chaine|channels|channel)$/.test(dir) && /^(chaine|channel)$/.test(base)) return { kind: 'channel', rel: rel.join('/'), inYT };
    // Nom d'origine (majuscules et accents) pour l'affichage du nom de la playlist
    if (/(^|\/)playlists$/.test(dir)) return base === 'playlists' ? { kind: 'plindex', rel: rel.join('/'), inYT } : { kind: 'playlist', rel: rel.join('/'), inYT, base: String(name).normalize('NFC').split('/').pop().replace(/\.csv$/i, '') };
    return null;
  }
  // Fichier choisi seul : son nom, sinon son contenu (en-têtes de colonnes, champs « header »/« titleUrl »)
  function classifySingle(name, head) {
    const c = classify(name);
    if (c) return c;
    const h = String(head || '').slice(0, 20000);
    // Page d'historique renommée : cartes de Takeout et liens YouTube
    if (/\.html?$/i.test(name) || /^\s*<(?:!doctype|html)/i.test(h)) {
      if (!/outer-cell/.test(h) || !/youtube\.com/i.test(h)) return null;
      return { kind: /(?:Vous avez recherch|Searched for)/i.test(h) && !/(?:Vous avez regard|Watched)/i.test(h) ? 'search' : 'watch', html: true, rel: name, inYT: true };
    }
    if (/\.json$/i.test(name) || /^\s*\[/.test(h)) {
      if (!/"(header|titleUrl)"\s*:/.test(h) || !/youtube/i.test(h)) return null;
      return { kind: /"title"\s*:\s*"(?:Vous avez recherch|Searched for)/i.test(h) && !/"title"\s*:\s*"(?:Vous avez regard|Watched)/i.test(h) ? 'search' : 'watch', rel: name, inYT: true };
    }
    if (/\.csv$/i.test(name)) {
      const line = pathKey(h.split(/\r?\n/)[0] || '');
      if (/(channel id|id de la chaine)/.test(line) && /(channel title|titre de la chaine)/.test(line) && !/comment/.test(line)) return /visib/.test(line) ? { kind: 'channel', rel: name, inYT: true } : { kind: 'subs', rel: name, inYT: true };
      if (/(comment id|id du commentaire)/.test(line)) return { kind: 'comments', rel: name, inYT: true };
      if (/(song title|titre du morceau)/.test(line)) return { kind: 'library', rel: name, inYT: true };
      if (/(video id|id de la video)/.test(line)) return { kind: 'playlist', rel: name, inYT: true, base: name.replace(/\.csv$/i, '') };
    }
    return null;
  }
  function detect(z) {
    if (z.single) return classifySingle(z.name, z.head) ? 40 : 0;
    let s = 0, root = 0;
    for (const e of z.entries) {
      const c = classify(e.name);
      if (c) { s += c.html ? 1 : 3; if (c.inYT) root = 30; }
      // 5.1 : partie de Takeout sans fichier de données (vos vidéos seulement) : reconnue grâce à son dossier YouTube
      else if (!root && pathKey(e.name).replace(/\\/g, '/').split('/').some(sg => YT_ROOT.test(sg.trim()))) root = 30;
    }
    return s || root ? s + root : 0;
  }

  /* ---------- Tableaux CSV : colonnes reconnues en français et en anglais ---------- */
  const col = (head, re) => head.findIndex(h => re.test(pathKey(h)));
  // Dernière ligne plus courte que les titres : le tableau a été coupé en route
  const shortRow = T => T.rows.length > 0 && T.rows[T.rows.length - 1].length < T.head.length;
  function readSubs(text) {
    const out = [];
    for (const T of core.csvTables(text)) {
      const ic = col(T.head, /(channel id|id de la chaine)/), iu = col(T.head, /(channel url|url de la chaine)/), it = col(T.head, /(channel title|titre de la chaine|nom de la chaine)/);
      if (it < 0) continue;
      out.known = true; out.cut = shortRow(T);
      for (const r of T.rows) { const c = cleanArtist(r[it]); if (c) out.push({ c, id: (r[ic] || '').trim() || channelId(r[iu]), k: keyOf(c) }); }
    }
    return out;
  }
  function readComments(text, a) {
    const out = [];
    for (const T of core.csvTables(text)) {
      const iid = col(T.head, /(comment id|id du commentaire)/), its = col(T.head, /(create timestamp|creation du commentaire|horodatage|timestamp)/);
      const iv = col(T.head, /(video id|id de la video)/), ix = col(T.head, /(comment text|texte du commentaire|^text|^texte)/), ip = col(T.head, /(parent)/), ipo = col(T.head, /(post id|id du post)/);
      if (ix < 0) continue;
      for (const r of T.rows) {
        const x = commentText(r[ix]);
        if (!x) continue;
        const tm = parseTime(r[its]);
        const cid = (r[iid] || '').trim(), rec = { a: a || ACC, id: cid && cid.length <= 300 ? cid : h53(tm + '|' + x), tm, x };
        const v = (r[iv] || '').trim();
        if (v) rec.v = v;
        if (ip >= 0 && (r[ip] || '').trim()) rec.p = 1;
        if (ipo >= 0 && (r[ipo] || '').trim() && !v) rec.post = 1;
        out.push(rec);
      }
    }
    return out;
  }
  // Fichiers numérotés (commentaires.csv, commentaires(1).csv…) : fusionnés, un commentaire présent dans deux fichiers compte une fois
  function mergeComments(lists) {
    const by = new Map();
    for (const L of lists) for (const r of L) if (r && r.id && !by.has(r.id)) by.set(r.id, r);
    return [...by.values()].sort((x, y) => (x.tm || 0) - (y.tm || 0));
  }
  // « Watch later », « À regarder plus tard » : la liste d'attente de YouTube
  const WL = /^(watch later|a regarder plus tard|regarder plus tard|a voir plus tard)$/;
  function playlistName(base) {
    let s = String(base || '').normalize('NFC').replace(/^vid[ée]os de\s+/i, '').replace(/(?<![-_ ])[-_ ]+vid[ée]os$/i, '').trim();
    const wl = WL.test(pathKey(s));
    if (wl) s = $k('À regarder plus tard');
    return { name: s || $k('Playlist'), wl };
  }
  function readPlaylist(text, base) {
    const tables = core.csvTables(text), out = { items: [], title: '' };
    for (const T of tables) {
      const iv = col(T.head, /(video id|id de la video)/), it = col(T.head, /(creation de la video de playlist|playlist video creation|time added|ajout|timestamp|horodatage)/);
      const tt = col(T.head, /^(title|titre)$|playlist title|titre de la playlist/);
      if (iv >= 0) { for (const r of T.rows) { const v = (r[iv] || '').trim(); if (v) out.items.push([v, parseTime(r[it])]); } }
      else if (tt >= 0 && T.rows[0]) out.title = String(T.rows[0][tt] || '').trim();
    }
    const nm = playlistName(out.title || base);
    return Object.assign(nm, { items: out.items });
  }
  function readLibrary(text) {
    const out = [];
    for (const T of core.csvTables(text)) {
      const it = col(T.head, /(song title|titre du morceau|^titre$|^title$)/), ial = col(T.head, /album/);
      const iar = T.head.map((h, i) => (/(artist|artiste)/.test(pathKey(h)) ? i : -1)).filter(i => i >= 0);
      if (it < 0) continue;
      for (const r of T.rows) { const t = (r[it] || '').trim(); if (t) out.push({ t, al: ial >= 0 ? (r[ial] || '').trim() : '', ar: iar.map(i => cleanArtist(r[i])).filter(Boolean) }); }
    }
    return out;
  }
  function readChannel(text) {
    for (const T of core.csvTables(text)) {
      const it = col(T.head, /(channel title|titre de la chaine)/), ic = col(T.head, /(channel id|id de la chaine)/);
      if (it >= 0 && T.rows[0]) return { name: (T.rows[0][it] || '').trim(), id: ic >= 0 ? (T.rows[0][ic] || '').trim() : '' };
    }
    return null;
  }

  /* ---------- Import ---------- */
  const dateFromName = n => { const m = String(n || '').match(/takeout-(\d{4})(\d{2})(\d{2})T/i); return m ? `${m[1]}-${m[2]}-${m[3]}` : ''; };
  // Écriture par paquets ; une archive plus ancienne que la dernière importée n'écrase rien (ajout seulement)
  function putBatch(db, store, recs, insertOnly) {
    if (!recs.length) return Promise.resolve();
    const t = db.transaction(store, 'readwrite'), st = t.objectStore(store);
    for (const r of recs) { if (insertOnly) { const q = st.add(r); q.onerror = ev => { ev.preventDefault(); ev.stopPropagation(); }; } else st.put(r); }
    return core.txDone(t);
  }
  // Fusion d'un paquet d'historique (5.1). Une entrée lue dans une page HTML (x : 1, heure à la seconde) et la même lue
  // dans un JSON (à la milliseconde) ont la même empreinte et la même seconde : elles se reconnaissent, jamais de doublon.
  //  - paquet HTML : une entrée déjà connue (JSON ou HTML) est laissée telle quelle ;
  //  - paquet JSON : il remplace sa jumelle HTML (même entrée, heure plus précise) ; le reste s'ajoute comme avant.
  // Le fuseau écrit dans la page est recalé sur les données déjà là s'il ne concorde pas (tzShift), paquet par paquet ;
  // à défaut d'indice dans un paquet, le dernier recalage du même fichier vaut.
  const H14 = 14 * 3600000;
  async function mergeBatch(db, store, recs, st) {
    if (!recs.length) return;
    let lo = Infinity, hi = -Infinity;
    for (const r of recs) { if (r.tm < lo) lo = r.tm; if (r.tm > hi) hi = r.tm; }
    const a = recs[0].a, html = !!st.html;
    const ex = await core.getAll(db, store, IDBKeyRange.bound([a, lo - H14 - 1000], [a, hi + H14 + 1000, []]));
    // Données de l'autre format dans la plage : de quoi recaler le fuseau de la page
    const other = ex.filter(e => (html ? !e.x : e.x));
    let cands = [];
    if (other.length) {
      const z = html ? tzShift(recs, other) : tzShift(other, recs);
      if (z.local) { st.local = true; st.delta = 0; }
      else if (z.delta) { st.delta = z.delta; st.local = false; }
      else if (z.evidence >= 5) { st.delta = 0; st.local = false; }
      cands = z.cands;
    }
    const D = st.delta || 0, fixed = [...new Set([0, D, ...cands])];
    // Décalages à essayer pour une entrée : fixes, plus « heure du téléphone » si c'est l'hypothèse retenue
    const shifts = tm => (st.local ? fixed.concat(tzo(tm)) : fixed);
    const key = (tm, h) => Math.floor(tm / 1000) + '|' + h;
    const all = new Set(ex.map(e => key(e.tm, e.h))), twins = new Map();
    if (!html) for (const e of ex) if (e.x) twins.set(key(e.tm, e.h), e);
    // 5.6 : une vidéo supprimée n'a ni titre ni lien, seulement la phrase de Google, écrite dans la langue du compte. Même instant : la même,
    // même si le compte est passé d'une langue à l'autre entre deux exports
    const sec = tm => Math.floor(tm / 1000), lost = e => e.g && !e.t && !e.v, gone = new Set(ex.filter(lost).map(e => sec(e.tm)));
    const t = db.transaction(store, 'readwrite'), os = t.objectStore(store);
    for (const r of recs) {
      if (gone.size && lost(r) && shifts(r.tm).some(d => gone.has(sec(html ? r.tm + d : r.tm - d))) && !shifts(r.tm).some(d => all.has(key(html ? r.tm + d : r.tm - d, r.h)))) continue;
      if (html) {
        // Déjà connue, à l'heure écrite ou une fois recalée (été comme hiver) : laissée telle quelle
        if (shifts(r.tm).some(d => all.has(key(r.tm + d, r.h)))) continue;
        r.tm += st.local ? tzo(r.tm) : D;
        if (all.has(key(r.tm, r.h))) continue;
        all.add(key(r.tm, r.h));
      } else {
        // Jumelle lue en HTML : remplacée par l'entrée JSON, plus précise
        let e = null;
        for (const d of shifts(r.tm)) if ((e = twins.get(key(r.tm - d, r.h)))) break;
        if (e) { os.delete([e.a, e.tm, e.h]); twins.delete(key(e.tm, e.h)); st.up++; os.put(r); continue; }
      }
      if (st.older) { const q = os.add(r); q.onerror = ev => { ev.preventDefault(); ev.stopPropagation(); }; } else os.put(r);
    }
    await core.txDone(t);
  }
  async function importArchives(db, zips, io) {
    const a = ACC, at = Date.now();
    const files = new Map(), seenRel = new Map();
    let media = 0, mediaSize = 0, size = 0;
    for (const z of zips) {
      size += z.size;
      for (const e of z.entries) {
        const c = z.single ? classifySingle(z.name, z.head) : classify(e.name);
        if (!c) { media++; mediaSize += e.usize || 0; continue; }
        // Parties d'un même export (-001, -002…) : fusionnées par chemin, la plus grande copie gardée
        const prev = seenRel.get(c.rel);
        if (prev && (prev.e.usize || 0) >= (e.usize || 0)) continue;
        const it = { z, e, c };
        seenRel.set(c.rel, it);
        files.set(c.rel, it);
      }
    }
    if (!files.size) throw new Error($t("Aucun fichier YouTube utile dans cette archive (historique, abonnements, commentaires, playlists)."));
    // Même historique en JSON et en pages web : le JSON, plus précis, suffit (la page n'est pas ouverte)
    let htmlDup = 0;
    for (const kind of ['watch', 'search']) {
      const all = [...files.values()].filter(x => x.c.kind === kind);
      if (all.some(x => !x.c.html)) for (const x of all.filter(y => y.c.html)) { files.delete(x.c.rel); htmlDup++; media++; mediaSize += x.e.usize || 0; }
    }
    const list = [...files.values()];
    const date = zips.map(z => dateFromName(z.name)).filter(Boolean).sort().pop() || core.ymd(at / 1000);
    const prevAcc = (await core.getOne(db, 'ytacc', a)) || { u: a, name: '', imports: [] };
    const maxDate = (prevAcc.imports || []).reduce((m, i) => (i.date > m ? i.date : m), '');
    const older = !!maxDate && date < maxDate;
    const count = async () => ({ w: await core.countOf(db, 'ytw', core.prefix(a)), s: await core.countOf(db, 'yts', core.prefix(a)), c: await core.countOf(db, 'ytc', core.prefix(a)) });
    const before = await count();
    const seen = { w: 0, s: 0, c: 0, ads: 0, gone: 0 }, errors = [], kinds = {};
    let undated = 0; // éléments sans date lisible : écartés, et dits
    // Pages HTML lues : entrées, heures sans fuseau lisible (heure du téléphone), dates illisibles, recalage du fuseau
    const H = { files: 0, w: 0, s: 0, guess: 0, bad: 0, shift: 0, local: false, up: 0 };
    for (const x of list) kinds[x.c.kind] = (kinds[x.c.kind] || 0) + 1;
    const streamed = list.filter(x => x.c.kind === 'watch' || x.c.kind === 'search');
    const totalBytes = streamed.reduce((t, x) => t + (x.e.csize || 0), 0) || 1;
    let bytes = 0, lastPost = 0;
    const post = (text, force) => { const now = Date.now(); if (force || now - lastPost > 120) { lastPost = now; io.progress({ phase: 'yt', text, done: seen.w + seen.s, total: 0, bytes, totalBytes }); } };
    post($t('Lecture des tableaux (abonnements, commentaires, playlists)…'), true);
    // Petits fichiers d'abord : chaîne, abonnements, playlists, bibliothèque, commentaires
    let profile = null, subs = null, lib = null;
    const pls = [], comments = [];
    for (const x of list.filter(y => !(y.c.kind === 'watch' || y.c.kind === 'search'))) {
      try {
        const text = await core.entryText(x.z.file, x.e);
        // Un tableau vide ou remplacé par une page web n'efface jamais ce qui était connu
        if (!text.replace(/^\uFEFF/, '').trim()) throw new Error($t('fichier vide'));
        if (/^\uFEFF?\s*</.test(text)) throw new Error($t('page web à la place des données'));
        if (x.c.kind === 'channel') profile = readChannel(text) || profile;
        else if (x.c.kind === 'subs') {
          const L = readSubs(text);
          // Un tableau abîmé ne remplace pas la liste connue : les absents passeraient pour des désabonnements
          if (!L.known) throw new Error($t('contenu inattendu'));
          if (L.cut) throw new Error($t('tableau incomplet, la fin manque : liste d\'abonnements inchangée'));
          subs = (subs || []).concat(L);
        }
        else if (x.c.kind === 'library') lib = (lib || []).concat(readLibrary(text));
        else if (x.c.kind === 'comments') for (const r of readComments(text, a)) comments.push(r);
        else if (x.c.kind === 'playlist') { const p = readPlaylist(text, x.c.base); if (p.items.length || p.wl) pls.push(p); }
      } catch (e) { errors.push(x.c.rel + ' : ' + core.why(e)); }
    }
    const cs = mergeComments([comments]);
    seen.c = cs.length;
    for (let i = 0; i < cs.length; i += 2000) await putBatch(db, 'ytc', cs.slice(i, i + 2000), older);
    // Abonnements, playlists, bibliothèque : un instantané, remplacé seulement par un export plus récent
    const snap = async (k, val) => { if (val == null) return; const cur = await core.kvGet(db, k); if (!cur || !cur.date || cur.date <= date) await core.kvSet(db, k, { date, v: val }); };
    if (subs) { const m = new Map(); for (const s of subs) m.set(s.id || s.k, s); await snap('ytsubs|' + a, [...m.values()]); }
    if (lib) await snap('ytlib|' + a, lib);
    if (pls.length) {
      const cur = (await core.kvGet(db, 'ytpl|' + a)) || { date: '', v: [] };
      const by = new Map((cur.v || []).map(p => [p.name, p]));
      if (!cur.date || cur.date <= date) for (const p of pls) by.set(p.name, p);
      else for (const p of pls) if (!by.has(p.name)) by.set(p.name, p);
      await core.kvSet(db, 'ytpl|' + a, { date: cur.date && cur.date > date ? cur.date : date, v: [...by.values()] });
    }
    // Historiques : lus en flux, par paquets de 2 000 éléments (le fichier de 50 Mo n'est jamais chargé d'un bloc) ;
    // JSON d'abord, pour que les pages HTML d'un même import se calent sur lui
    streamed.sort((p, q) => (p.c.html ? 1 : 0) - (q.c.html ? 1 : 0));
    for (const x of streamed) {
      const store = x.c.kind === 'watch' ? 'ytw' : 'yts', make = x.c.kind === 'watch' ? watchEntry : searchEntry;
      const st = { html: !!x.c.html, older, delta: 0, local: false, up: 0 };
      const onBatch = async items => {
        const recs = [];
        for (const it of items) {
          const r = make(it, a);
          if (!r) { if (!st.html && it && typeof it === 'object' && !okTm(Date.parse(it.time))) undated++; continue; }
          if (it.html) { r.x = 1; if (it.tzg) H.guess++; }
          recs.push(r); if (r.ad) seen.ads++; if (r.g) seen.gone++;
        }
        if (store === 'ytw') seen.w += recs.length; else seen.s += recs.length;
        if (st.html) { if (store === 'ytw') H.w += recs.length; else H.s += recs.length; }
        await mergeBatch(db, store, recs, st);
        if (st.html && st.delta) H.shift = st.delta;
        if (st.html && st.local) H.local = true;
        post((x.c.kind === 'watch' ? $t('Historique des vidéos : ') : $t('Recherches : ')) + x.c.rel);
      };
      try {
        const s = await core.entryStream(x.z.file, x.e, nb => { bytes += nb; });
        if (x.c.html) { H.files++; const r = await htmlItems(s, onBatch); H.bad += r.bad; }
        else await core.jsonItems(s, onBatch);
      } catch (e) { errors.push(x.c.rel + ' : ' + core.why(e)); }
      H.up += st.up;
    }
    post($t('Calcul des statistiques YouTube…'), true);
    const after = await count();
    const added = { w: after.w - before.w, s: after.s - before.s, c: after.c - before.c };
    const acct = Object.assign({ u: a, name: '', imports: [] }, prevAcc);
    if (profile && profile.name && !older) { acct.name = profile.name; acct.cid = profile.id || acct.cid || ''; }
    const html = H.files ? H : null;
    acct.imports = (acct.imports || []).concat([{ at, date, older, parts: zips.map(z => z.name), size, media, mediaSize, files: kinds, added, seen, errors: errors.length, html, htmlDup }]);
    await core.putOne(db, 'ytacc', acct);
    await aggregate(db, a, io);
    return { date, older, parts: zips.length, size, media, mediaSize, files: kinds, added, known: { w: seen.w - added.w, s: seen.s - added.s, c: seen.c - added.c }, seen, errors, undated, subs: subs ? subs.length : null, pl: pls.length, lib: lib ? lib.length : null, name: acct.name,
      html, htmlDup, upgraded: H.up, noWatch: !kinds.watch };
  }

  /* ---------- Statistiques ----------
   * Calcul pur (testable sans navigateur) sur toute la réserve, trois vues : « all » (les deux), « video », « music ». */
  const MODES = ['all', 'video', 'music'];
  const TOP = 300;
  const OBS = { music: { min: 10, label: $k('écoutes') }, video: { min: 15, label: $k('vidéos') } };
  const itemKey = r => (r.m ? 'm|' + r.k + '|' + normText(r.t) : 'v|' + (r.v || normText(r.t)));
  // Phases d'obsession : la fenêtre de 7 jours la plus chargée de chaque morceau (musique) ou chaîne (vidéo)
  function obsessions(byKey, all, minN, info) {
    const W7 = 7 * 86400000, out = [];
    const countIn = (t0, t1) => { let lo = 0, hi = all.length; while (lo < hi) { const m = (lo + hi) >> 1; if (all[m] < t0) lo = m + 1; else hi = m; } let a = lo; hi = all.length; while (a < hi) { const m = (a + hi) >> 1; if (all[m] <= t1) a = m + 1; else hi = m; } return a - lo; };
    for (const [key, ts] of byKey) {
      if (ts.length < minN) continue;
      let best = 0, bi = 0, j = 0;
      for (let i = 0; i < ts.length; i++) { while (ts[i] - ts[j] > W7) j++; if (i - j + 1 > best) { best = i - j + 1; bi = j; } }
      if (best < minN) continue;
      const from = ts[bi], to = ts[bi + best - 1], tot = countIn(from, to);
      out.push(Object.assign({ key, n: best, from, to, share: tot ? best / tot : 0, total: ts.length }, info(key)));
    }
    return out.sort((x, y) => y.n - x.n || y.share - x.share).slice(0, 12);
  }
  function buildAgg(W, X) {
    X = X || {};
    const mk = () => ({ n: 0, gone: 0, first: 0, last: 0, years: {}, months: {}, heat: new Array(168).fill(0), days: {}, ents: new Map(), items: new Map(), night: new Map(), yItems: new Map(), oldest: null, cd: '', cday: null });
    const B = { all: mk(), video: mk(), music: mk() };
    const ads = { n: 0, first: 0, last: 0, years: {} };
    const vid = new Map(), obsM = new Map(), obsV = new Map(), allTs = { all: [], video: [], music: [] };
    const endDay = b => {
      if (!b.cday) return;
      let top = null;
      for (const it of b.cday.items.values()) if (!top || it.n > top.n) top = it;
      b.days[b.cd] = [b.cday.n, top ? top.t : '', top ? top.c : '', top ? top.n : 0, b.cday.m];
      b.cday = null;
    };
    for (const r of W) {
      if (r.ad) { ads.n++; if (!ads.first) ads.first = r.tm; ads.last = r.tm; const y = new Date(r.tm).getFullYear(); ads.years[y] = (ads.years[y] || 0) + 1; continue; }
      const d = new Date(r.tm), y = d.getFullYear(), ym = y + '-' + pad(d.getMonth() + 1), dk = ym + '-' + pad(d.getDate()), hr = d.getHours(), wd = (d.getDay() + 6) % 7;
      const mode = r.m ? 'music' : 'video', ik = r.g ? '' : itemKey(r);
      for (const name of ['all', mode]) {
        const b = B[name];
        b.n++; if (!b.first) b.first = r.tm; b.last = r.tm;
        b.years[y] = (b.years[y] || 0) + 1; b.months[ym] = (b.months[ym] || 0) + 1; b.heat[wd * 24 + hr]++;
        allTs[name].push(r.tm);
        if (b.cd !== dk) { endDay(b); b.cd = dk; b.cday = { n: 0, m: 0, items: new Map() }; }
        b.cday.n++; if (r.m) b.cday.m++;
        if (r.g) { b.gone++; continue; }
        if (!b.oldest && (r.t || r.v)) b.oldest = { t: r.t, c: r.c, k: r.k, v: r.v || '', m: r.m, tm: r.tm };
        if (r.k) {
          let e = b.ents.get(r.k);
          if (!e) { e = { n: 0, first: r.tm, last: 0, name: r.c, cu: r.cu || '', years: {} }; b.ents.set(r.k, e); }
          e.n++; e.last = r.tm; e.name = r.c || e.name; e.years[y] = (e.years[y] || 0) + 1; if (r.cu && !e.cu) e.cu = r.cu;
          if (hr < 5) b.night.set(r.k, (b.night.get(r.k) || 0) + 1);
        }
        if (ik) {
          let it = b.items.get(ik);
          if (!it) { it = { n: 0, t: r.t, c: r.c, k: r.k, v: r.v || '', m: r.m, first: r.tm, last: 0 }; b.items.set(ik, it); }
          it.n++; it.last = r.tm; if (r.t) it.t = r.t; if (r.c) it.c = r.c;
          let yi = b.yItems.get(y); if (!yi) { yi = new Map(); b.yItems.set(y, yi); }
          yi.set(ik, (yi.get(ik) || 0) + 1);
          const di = b.cday.items.get(ik);
          if (di) di.n++; else b.cday.items.set(ik, { n: 1, t: r.t || '', c: r.c || '' });
        }
      }
      if (r.g) continue;
      if (r.v) vid.set(r.v, { t: r.t, c: r.c, k: r.k, m: r.m });
      if (r.m && ik) { let a = obsM.get(ik); if (!a) obsM.set(ik, (a = [])); a.push(r.tm); }
      else if (!r.m && r.k) { let a = obsV.get(r.k); if (!a) obsV.set(r.k, (a = [])); a.push(r.tm); }
    }
    const out = { v: AGG_V, at: Date.now(), B: {}, ads, ref: B.all.last };
    for (const name of MODES) {
      const b = B[name];
      endDay(b);
      const ents = [...b.ents].sort((x, y) => y[1].n - x[1].n);
      const items = [...b.items].sort((x, y) => y[1].n - x[1].n);
      const hours = new Array(24).fill(0), wdays = new Array(7).fill(0);
      b.heat.forEach((v, i) => { hours[i % 24] += v; wdays[Math.floor(i / 24)] += v; });
      let bestDay = null;
      for (const [k, v] of Object.entries(b.days)) if (!bestDay || v[0] > bestDay.n) bestDay = { dk: k, n: v[0], t: v[1], c: v[2] };
      let bestMonth = null;
      for (const [k, v] of Object.entries(b.months)) if (!bestMonth || v > bestMonth.n) bestMonth = { ym: k, n: v };
      const night = [...b.night].sort((x, y) => y[1] - x[1])[0];
      const yearsSum = Object.keys(b.years).sort().map(y => {
        const yi = b.yItems.get(+y) || new Map();
        let te = null;
        for (const [k, e] of b.ents) { const v = e.years[y] || 0; if (v && (!te || v > te[1])) te = [k, v]; }
        let ti = null;
        for (const [k, v] of yi) if (!ti || v > ti[1]) ti = [k, v];
        const it = ti && b.items.get(ti[0]);
        return { y: +y, n: b.years[y], ent: te ? [te[0], b.ents.get(te[0]).name, te[1]] : null, item: it ? [it.t, it.c, ti[1], it.k] : null };
      });
      const ob = name === 'music' ? obsessions(obsM, allTs.music, OBS.music.min, k => { const it = b.items.get(k); return { t: it.t, c: it.c, k: it.k, kind: 'morceau' }; })
        : name === 'video' ? obsessions(obsV, allTs.video, OBS.video.min, k => { const e = b.ents.get(k); return { t: '', c: e ? e.name : k, k, kind: $k('chaîne') }; })
          : null;
      // « Les deux » : obsessions des deux sortes, les plus fortes d'abord
      out.B[name] = {
        n: b.n, gone: b.gone, first: b.first, last: b.last, years: b.years, months: b.months, heat: b.heat, hours, wdays, days: b.days,
        nEnts: b.ents.size, nItems: b.items.size,
        ents: ents.slice(0, TOP).map(([k, e]) => [k, e.name, e.n, e.first, e.last]),
        items: items.slice(0, TOP).map(([, it]) => [it.t, it.c, it.k, it.v, it.m, it.n, it.first, it.last]),
        bestDay, bestMonth, night: night ? [night[0], b.ents.get(night[0]).name, night[1]] : null,
        streak: core.longestStreak(Object.keys(b.days)), oldest: b.oldest, yearsSum, obs: ob,
        // Fidélité : l'entrée présente le plus d'années différentes ; découverte la plus ancienne dans le top 10
        loyal: ents.slice(0, 200).reduce((best, [k, e]) => { const ny = Object.keys(e.years).length; return !best || ny > best[2] || (ny === best[2] && e.n > best[3]) ? [k, e.name, ny, e.n, e.first] : best; }, null),
        earliest: ents.slice(0, 10).reduce((best, [k, e]) => (!best || e.first < best[2] ? [k, e.name, e.first, e.n] : best), null),
      };
    }
    out.B.all.obs = (out.B.music.obs || []).concat(out.B.video.obs || []).sort((x, y) => y.n - x.n).slice(0, 12);
    // Table complète des chaînes et artistes (fiches et recherche) : nom, total, musique, vidéo, première et dernière lecture, identifiant de chaîne
    const E = core.dict();
    for (const [k, e] of B.all.ents) { const em = B.music.ents.get(k), ev = B.video.ents.get(k); E[k] = [e.name, e.n, em ? em.n : 0, ev ? ev.n : 0, e.first, e.last, e.cu || '']; }
    out.E = E;
    // Recherches
    const S = (X.searches || []).filter(s => s && s.q);
    if (S.length) {
      const by = new Map(), years = {}, months = {};
      for (const s of S) {
        const k = normText(s.q).trim(), e = by.get(k) || { q: s.q, n: 0, last: 0, forms: new Map() };
        e.n++; if (s.tm > e.last) { e.last = s.tm; } e.forms.set(s.q, (e.forms.get(s.q) || 0) + 1); by.set(k, e);
        const d = new Date(s.tm), y = d.getFullYear(); years[y] = (years[y] || 0) + 1; const ym = y + '-' + pad(d.getMonth() + 1); months[ym] = (months[ym] || 0) + 1;
      }
      const top = [...by.values()].sort((x, y) => y.n - x.n || y.last - x.last).slice(0, 100).map(e => [[...e.forms].sort((x, y) => y[1] - x[1])[0][0], e.n, e.last]);
      const sorted = S.slice().sort((x, y) => x.tm - y.tm);
      out.search = { n: S.length, distinct: by.size, music: S.filter(s => s.m).length, top, years, months, first: [sorted[0].q, sorted[0].tm], last: [sorted[sorted.length - 1].q, sorted[sorted.length - 1].tm] };
    }
    // Commentaires : vidéo commentée retrouvée dans l'historique quand c'est possible
    const C = (X.comments || []).filter(c => c && c.x).sort((x, y) => (x.tm || 0) - (y.tm || 0));
    if (C.length) {
      const years = {}, chans = new Map();
      let longest = null, replies = 0;
      for (const c of C) {
        if (c.tm) { const y = new Date(c.tm).getFullYear(); years[y] = (years[y] || 0) + 1; }
        if (c.p) replies++;
        if (!longest || c.x.length > longest.x.length) longest = c;
        const w = c.v && vid.get(c.v);
        if (w && w.k) { const e = chans.get(w.k) || { name: w.c, n: 0 }; e.n++; chans.set(w.k, e); }
      }
      const dated = C.filter(c => c.tm), f = dated[0];
      const res = c => { const w = c && c.v && vid.get(c.v); return c ? { x: c.x, tm: c.tm || 0, v: c.v || '', t: w ? w.t : '', c: w ? w.c : '', id: c.id } : null; };
      out.comments = { n: C.length, replies, years, first: res(f), longest: res(longest), chans: [...chans].sort((x, y) => y[1].n - x[1].n).slice(0, 10).map(([k, e]) => [k, e.name, e.n]), recent: C.slice(-30).reverse().map(res) };
    }
    // Abonnements fantômes : chaînes suivies jamais regardées, ou plus depuis un an (par rapport au dernier visionnage importé)
    const subs = X.subs && X.subs.v;
    if (Array.isArray(subs)) {
      const byCu = new Map();
      for (const [k, e] of B.all.ents) if (e.cu) byCu.set(e.cu, k);
      const ref = B.all.last || Date.now(), YEAR = 365 * 86400000;
      const rows = subs.map(s => {
        const k = (s.id && byCu.get(s.id)) || (B.all.ents.has(s.k) ? s.k : '') || '', e = k ? B.all.ents.get(k) : null;
        return { c: s.c, id: s.id || '', k, n: e ? e.n : 0, last: e ? e.last : 0, first: e ? e.first : 0 };
      });
      const ghosts = rows.filter(r => !r.n || r.last < ref - YEAR).sort((x, y) => (x.n ? 1 : 0) - (y.n ? 1 : 0) || x.last - y.last || x.c.localeCompare(y.c));
      out.subs = { date: X.subs.date, n: rows.length, watched: rows.filter(r => r.n).length, never: ghosts.filter(r => !r.n).length, old: ghosts.filter(r => r.n).length, ghosts: ghosts.map(r => [r.c, r.k, r.n, r.last, r.id]), top: rows.filter(r => r.n).sort((x, y) => y.n - x.n).slice(0, 10).map(r => [r.c, r.k, r.n]) };
    }
    // Playlists : vidéos retrouvées dans l'historique (titre, chaîne) quand c'est possible
    const pls = X.pl && X.pl.v;
    if (Array.isArray(pls) && pls.length) {
      out.pl = pls.map(p => {
        const items = (p.items || []).map(([v, tm]) => { const w = vid.get(v); return [v, tm || 0, w ? w.t : '', w ? w.c : '', w ? w.k : '']; });
        const ts = items.map(i => i[1]).filter(Boolean);
        return { name: p.name, wl: !!p.wl, n: items.length, known: items.filter(i => i[2]).length, first: ts.length ? Math.min(...ts) : 0, last: ts.length ? Math.max(...ts) : 0, items };
      }).sort((x, y) => (y.wl ? 1 : 0) - (x.wl ? 1 : 0) || y.n - x.n);
    }
    const lib = X.lib && X.lib.v;
    if (Array.isArray(lib) && lib.length) {
      const ar = new Map();
      for (const s of lib) for (const x of s.ar.slice(0, 1)) ar.set(x, (ar.get(x) || 0) + 1);
      out.lib = { n: lib.length, artists: ar.size, top: [...ar].sort((x, y) => y[1] - x[1]).slice(0, 10) };
    }
    out.profile = X.profile || null;
    return out;
  }
  // Texte de recherche : titres distincts, chaînes et artistes, recherches distinctes, commentaires (sans accents ni majuscules)
  function buildCorpus(W, agg, X) {
    const lines = [], off = [], ci = [], ts = [], ref = [], items = [];
    let pos = 0;
    const add = (t, kind, tm, r) => { const s = normText(t); lines.push(s); off.push(pos); ci.push(kind); ts.push(Math.floor((tm || 0) / 1000) >>> 0); ref.push(r); pos += s.length + 1; };
    const seen = new Map();
    for (const r of W) {
      if (r.ad || r.g || !r.t) continue;
      const k = itemKey(r), i = seen.get(k);
      if (i !== undefined) { items[i][4]++; items[i][5] = r.tm; continue; }
      seen.set(k, items.length);
      items.push([r.t, r.c, r.k, r.v || '', 1, r.tm, r.m, r.tm]);
    }
    items.forEach((it, i) => add(it[0], 0, it[5], i));
    const ents = Object.keys(agg.E || {});
    ents.forEach((k, i) => add(agg.E[k][0], 1, agg.E[k][5], i));
    const qs = new Map();
    for (const s of X.searches || []) { const k = normText(s.q).trim(); const e = qs.get(k); if (e) { e[1]++; if (s.tm > e[2]) e[2] = s.tm; } else qs.set(k, [s.q, 1, s.tm, s.m || 0]); }
    const queries = [...qs.values()];
    queries.forEach((q, i) => add(q[0], 2, q[2], i));
    const comments = (X.comments || []).filter(c => c.x).map(c => { const w = c.v && W.vidMap && W.vidMap.get(c.v); return [c.x, c.tm || 0, c.v || '', w ? w.t : '', w ? w.c : '', c.id]; });
    comments.forEach((c, i) => add(c[0], 3, c[1], i));
    return { text: lines.join('\n'), off: Uint32Array.from(off), ci: Uint8Array.from(ci), ts: Uint32Array.from(ts), ref: Uint32Array.from(ref), items, ents, queries, comments };
  }
  async function aggregate(db, a, io) {
    a = a || ACC;
    io && io.progress({ phase: 'final', text: $t('Statistiques YouTube et texte de recherche…'), done: 0, total: 1, bytes: 0, totalBytes: 1 });
    const W = await core.getAll(db, 'ytw', core.prefix(a));
    const X = {
      searches: await core.getAll(db, 'yts', core.prefix(a)), comments: await core.getAll(db, 'ytc', core.prefix(a)),
      subs: await core.kvGet(db, 'ytsubs|' + a), pl: await core.kvGet(db, 'ytpl|' + a), lib: await core.kvGet(db, 'ytlib|' + a),
      profile: ((await core.getOne(db, 'ytacc', a)) || {}).name ? { name: (await core.getOne(db, 'ytacc', a)).name } : null,
    };
    const agg = buildAgg(W, X);
    W.vidMap = new Map();
    for (const r of W) if (r.v && !r.g && !r.ad) W.vidMap.set(r.v, { t: r.t, c: r.c });
    await core.kvSet(db, 'ytagg|' + a, agg);
    await core.kvSet(db, 'ytcorpus|' + a, buildCorpus(W, agg, X));
    await core.kvSet(db, 'ytaggv|' + a, AGG_V);
    return { n: W.length };
  }
  async function aggregateAll(db, io) { for (const acc of await core.getAll(db, 'ytacc')) await aggregate(db, acc.u, io); }
  // Tout effacer pour YouTube (les autres plateformes ne bougent pas)
  async function wipe(db, a) {
    a = a || ACC;
    for (const s of ['ytw', 'yts', 'ytc']) await core.delKeys(db, s, [core.prefix(a)]);
    await core.delKeys(db, 'kv', ['ytagg|' + a, 'ytcorpus|' + a, 'ytaggv|' + a, 'ytsubs|' + a, 'ytpl|' + a, 'ytlib|' + a]);
    await core.delKeys(db, 'ytacc', [a]);
  }
  // Tâches lancées dans le fil d'arrière-plan
  async function task(d, io) {
    const db = await core.openDB();
    try {
      if (d.op === 'aggregate') { await aggregateAll(db, io); return { ok: true }; }
      if (d.op === 'wipe') { await wipe(db, d.a); return { ok: true }; }
      throw new Error($t('opération inconnue'));
    } finally { db.close(); }
  }

  /* ---------- Pour l'interface : lectures ciblées et calculs à la demande ---------- */
  // Détail d'une chaîne ou d'un artiste, à partir de ses lectures (index « ak »)
  function entDetail(recs) {
    const R = recs.filter(r => !r.ad && !r.g).sort((x, y) => x.tm - y.tm);
    if (!R.length) return null;
    const years = {}, months = {}, days = new Map(), hours = new Array(24).fill(0), items = new Map();
    let nm = 0;
    for (const r of R) {
      const d = new Date(r.tm), y = d.getFullYear(), ym = y + '-' + pad(d.getMonth() + 1), dk = ym + '-' + pad(d.getDate());
      years[y] = (years[y] || 0) + 1; months[ym] = (months[ym] || 0) + 1; days.set(dk, (days.get(dk) || 0) + 1); hours[d.getHours()]++;
      if (r.m) nm++;
      const ik = itemKey(r), it = items.get(ik) || { t: r.t, v: r.v || '', m: r.m, n: 0, first: r.tm, last: 0 };
      it.n++; it.last = r.tm; if (r.t) it.t = r.t; items.set(ik, it);
    }
    let bestDay = null;
    for (const [k, v] of days) if (!bestDay || v > bestDay.n) bestDay = { dk: k, n: v };
    // Semaine la plus chargée (7 jours glissants)
    const W7 = 7 * 86400000;
    let bw = 0, bi = 0;
    for (let i = 0, j = 0; i < R.length; i++) { while (R[i].tm - R[j].tm > W7) j++; if (i - j + 1 > bw) { bw = i - j + 1; bi = j; } }
    const peaks = Object.entries(months).sort((x, y) => y[1] - x[1]).slice(0, 3);
    const top = [...items.values()].sort((x, y) => y.n - x.n);
    return { n: R.length, nm, nv: R.length - nm, first: R[0], last: R[R.length - 1], years, months, hours, bestDay, bestWeek: { from: R[bi].tm, to: R[bi + bw - 1].tm, n: bw }, peaks, top: top.slice(0, 25), nTitles: items.size, days: days.size, streak: core.longestStreak([...days.keys()]) };
  }
  const entRecords = (db, k, a) => core.getAll(db, 'ytw', IDBKeyRange.only([a || ACC, k]), 'ak');
  // Lectures d'une date exacte (heure du téléphone)
  function dayRecords(db, dk, a) {
    const [y, m, d] = dk.split('-').map(Number), t0 = new Date(y, m - 1, d).getTime(), t1 = new Date(y, m - 1, d + 1).getTime() - 1;
    return core.getAll(db, 'ytw', IDBKeyRange.bound([a || ACC, t0], [a || ACC, t1, []]));
  }
  async function load(db) {
    const acc = await core.getOne(db, 'ytacc', ACC);
    if (!acc) return null;
    const agg = (await core.kvGet(db, 'ytagg|' + ACC)) || null;
    if (agg) core.bare(agg.E);
    return { acc, agg, aggv: (await core.kvGet(db, 'ytaggv|' + ACC)) || 0 };
  }
  const loadCorpus = db => core.kvGet(db, 'ytcorpus|' + ACC);
  async function stale(db) { if (!(await core.getOne(db, 'ytacc', ACC))) return false; return ((await core.kvGet(db, 'ytaggv|' + ACC)) || 0) < AGG_V; }

  // Moments datés pour « Ce jour-là » : journées d'écoute et découvertes (premières lectures) des chaînes et artistes
  function otdItems(agg, mode) {
    const B = agg && agg.B && agg.B[mode || 'all'];
    if (!B) return [];
    const items = [], noon = k => Math.floor(new Date(k + 'T12:00:00').getTime() / 1000);
    for (const [dk, v] of Object.entries(B.days)) items.push({ ts: noon(dk), dk, k: 'day', n: v[0], t: v[1], c: v[2], tn: v[3], nm: v[4] });
    for (const e of B.ents.slice(0, 120)) if (e[3]) items.push({ ts: Math.floor(e[3] / 1000), dk: dkOf(e[3]), k: 'decouverte', key: e[0], name: e[1], n: e[2] });
    return items;
  }

  /* ---------- Anecdotes YouTube ----------
   * Uniquement des chiffres déjà calculés. Chaque anecdote : humeur du petit miroir, texte, noms à flouter (hide),
   * et sa source (fiche, journée, rubrique d'Activité, recherche). Sans la donnée, pas d'anecdote. */
  function anecdotes(agg, mode) {
    const F = [], add = (id, mood, text, hide, src) => F.push({ id, mood, text, hide: (hide || []).filter(Boolean), src: src || null });
    if (!agg || !agg.B) return F;
    mode = mode || 'all';
    const B = agg.B[mode], nf = x => core.NF0.format(Math.round(x || 0)), music = mode === 'music', video = mode === 'video';
    if (!B || !B.n) return F;
    const what = music ? $t('écoutes') : video ? $t('vidéos') : $t('vidéos et morceaux');
    const q = s => $t`« ${s} »`;
    if (B.oldest && B.oldest.t) add('plus-vieux', 'nostalgique', $t`${B.oldest.m ? $t('Le plus vieux morceau') : $t('La plus vieille vidéo')} de ton archive : ${q(B.oldest.t)}${B.oldest.c ? $t`, de ${B.oldest.c}` : ''}, le ${core.fdl(B.oldest.tm / 1000)}.`, [B.oldest.t, B.oldest.c], { day: dkOf(B.oldest.tm) });
    const tracks = B.items.filter(i => i[4]), vids = B.items.filter(i => !i[4]);
    if (!video && tracks[0] && tracks[0][5] >= 3) add('rejoue', 'rieur', `${q(tracks[0][0])}${$t`${tracks[0][1] ? ` ${$t`de ${tracks[0][1]}`}` : ''} : ton morceau le plus rejoué, ${nf(tracks[0][5])} écoutes.`}${core.quipLine('boucle', { n: tracks[0][5] })}`, [tracks[0][0], tracks[0][1]], { track: [tracks[0][2], tracks[0][0]] });
    if (!music && vids[0] && vids[0][5] >= 3) add('revue', 'surpris', $t`La vidéo que tu as le plus revue : ${q(vids[0][0])}, ${nf(vids[0][5])} fois.`, [vids[0][0]], vids[0][2] ? { ent: vids[0][2] } : null);
    if (B.bestDay && B.bestDay.n >= 10) add('journee', 'surpris', $t`Le ${core.fdk(B.bestDay.dk)}, ${nf(B.bestDay.n)} ${what} en une seule journée. Ton record.`, [], { day: B.bestDay.dk });
    if (B.night && B.night[2] >= 5) add('nuit', 'nuit', $t`Ta bande-son de nuit (entre minuit et 5 h) : ${B.night[1]}, ${nf(B.night[2])} ${music ? $t('écoutes') : $t('lectures')} à ces heures-là.`, [B.night[1]], { ent: B.night[0] });
    if (B.earliest && B.ents.length >= 3) add('decouvert', 'fier', $t`${B.earliest[1]} est dans ${music ? $t('ton top 10 des artistes') : video ? $t('ton top 10 des chaînes') : $t('ton top 10')} depuis le plus longtemps : première lecture le ${core.fdl(B.earliest[2] / 1000)}.`, [B.earliest[1]], { ent: B.earliest[0] });
    const ob = B.obs && B.obs[0];
    if (ob) add('obsession', 'rieur', ob.kind === 'morceau' ? $t`Du ${core.fdl(ob.from / 1000)} au ${core.fdl(ob.to / 1000)}, ${q(ob.t)} en boucle : ${nf(ob.n)} écoutes en 7 jours.` : $t`Du ${core.fdl(ob.from / 1000)} au ${core.fdl(ob.to / 1000)}, ${ob.c} en boucle : ${nf(ob.n)} vidéos en 7 jours.`, [ob.t, ob.c], { obs: 1 });
    if (B.streak && B.streak.n >= 5) add('serie', 'fier', `${$t`${nf(B.streak.n)} jours de suite avec au moins ${music ? $t('un morceau') : video ? $t('une vidéo') : $t('une vidéo ou un morceau')}, du ${core.fdk(B.streak.from)} au ${core.fdk(B.streak.to)}.`}${core.quipLine('serie', { n: B.streak.n })}`, [], { day: B.streak.from });
    if (B.loyal && B.loyal[2] >= 3) add('fidele', 'content', $t`${B.loyal[1]} t'accompagne depuis ${nf(B.loyal[2])} années différentes, ${nf(B.loyal[3])} ${music ? $t('écoutes') : $t('lectures')} au total.`, [B.loyal[1]], { ent: B.loyal[0] });
    const t1 = B.ents[0];
    if (t1 && t1[2] >= 5) add(music ? 'artiste1' : video ? 'chaine1' : 'numero1', 'fier', $t`${music ? $t('Ton artiste n° 1') : video ? $t('Ta chaîne n° 1') : $t('Ton n° 1, toutes catégories')} : ${t1[1]}, ${nf(t1[2])} ${music ? $t('écoutes') : video ? $t('vidéos') : $t('lectures')}.`, [t1[1]], { ent: t1[0] });
    let pi = 0;
    B.heat.forEach((v, i) => { if (v > B.heat[pi]) pi = i; });
    if (B.heat[pi] >= 5) add('heure', 'content', $t`Ton heure de pointe sur ${music ? 'YouTube Music' : 'YouTube'} : le ${core.DAYS_FR[Math.floor(pi / 24)]} vers ${pi % 24} h.`, [], { tab: 'horloge' });
    if (B.bestMonth && Object.keys(B.months).length >= 3) add('mois', 'surpris', $t`Ton mois le plus chargé : ${core.MFL.format(new Date(B.bestMonth.ym + '-15T12:00:00'))}, avec ${nf(B.bestMonth.n)} ${what}.`, [], { tab: 'annees' });
    if (mode === 'all' && agg.B.music.n && agg.B.video.n) { const p = (100 * agg.B.music.n) / agg.B.all.n; add('part', 'pensif', $t`${nf(p)} % de ton historique, c'est de la musique (${nf(agg.B.music.n)} écoutes) ; le reste, ${nf(agg.B.video.n)} vidéos.`, [], { tab: 'annees' }); }
    if (!music && agg.subs && agg.subs.never + agg.subs.old >= 1) add('fantomes', 'pensif', $t`${pl(agg.subs.never + agg.subs.old, 'abonnement fantôme', 'abonnements fantômes')} : ${[agg.subs.never && pl(agg.subs.never, 'jamais regardé', 'jamais regardés'), agg.subs.old && pl(agg.subs.old, 'plus regardé depuis un an', 'plus regardés depuis un an')].filter(Boolean).join(', ')}, sur ${nf(agg.subs.n)} chaînes suivies.`, [], { ghosts: 1 });
    if (agg.search && agg.search.top[0] && agg.search.top[0][1] >= 2) add('recherche', 'pensif', $t`Ta recherche la plus fréquente : ${q(agg.search.top[0][0])}, tapée ${nf(agg.search.top[0][1])} fois.`, [agg.search.top[0][0]], { search: agg.search.top[0][0] });
    if (agg.search && agg.search.n >= 10) add('recherches', 'content', $t`${nf(agg.search.n)} recherches depuis le ${core.fdl(agg.search.first[1] / 1000)}, dont ${nf(agg.search.distinct)} différentes.`, [], { tab: 'recherches' });
    if (agg.comments && agg.comments.n >= 1) add('commentaires', 'content', `${pl(agg.comments.n, 'commentaire écrit', 'commentaires écrits')}${agg.comments.first ? $t`, le premier le ${core.fdl(agg.comments.first.tm / 1000)}` : ''}${agg.comments.chans[0] ? $t`. Ta chaîne la plus commentée : ${agg.comments.chans[0][1]}` : ''}.`, [agg.comments.chans[0] && agg.comments.chans[0][1]], { tab: 'commentaires' });
    if (!music && agg.ads && agg.ads.n >= 5) add('pubs', 'surpris', $t`${nf(agg.ads.n)} publicités vues d'après ton historique, depuis le ${core.fdl(agg.ads.first / 1000)}. Elles ne comptent dans aucun classement.`, [], { tab: 'annees' });
    const wl = (agg.pl || []).find(p => p.wl);
    if (!music && wl && wl.n >= 3) add('plus-tard', 'pensif', `${$t`${nf(wl.n)} vidéos attendent toujours dans « À regarder plus tard ».`}${core.quipLine('plustard', { n: wl.n })}`, [], { pl: wl.name });
    if (!video && agg.lib && agg.lib.n >= 5) add('bibliotheque', 'fier', $t`${nf(agg.lib.n)} titres dans ta bibliothèque YouTube Music, de ${nf(agg.lib.artists)} artistes.`, [], { tab: 'annees' });
    return F;
  }

  // Socle commun pour croiser les plateformes (voir engine.js) : activité par mois et par jour ; pas de personnes ici
  function activity(agg) {
    const B = agg && agg.B && agg.B.all;
    if (!B) return { unit: $t('vidéos et morceaux'), months: {}, days: {} };
    const days = {};
    for (const [k, v] of Object.entries(B.days || {})) days[k] = v[0];
    return { unit: $t('vidéos et morceaux'), months: Object.assign({}, B.months), days };
  }
  const people = () => [];
  // Bilan en image (5.2.1, voir engine.js) : des nombres et des dates, jamais une chaîne, un artiste, un titre ni une recherche
  function cardRows(agg, year) {
    const B = (agg && agg.B) || {}, L = [], Q = agg && agg.search;
    const inY = b => Object.entries((b && b.months) || {}).reduce((t, [k, v]) => t + (k.startsWith(year + '-') ? v : 0), 0);
    if (B.video && B.video.n) L.push({ k: 'video', one: $k('vidéo regardée'), many: $k('vidéos regardées'), months: B.video.months, first: B.video.first, last: B.video.last });
    if (B.music && B.music.n) L.push({ k: 'music', one: $k('écoute musicale'), many: $k('écoutes musicales'), months: B.music.months, first: B.music.first, last: B.music.last });
    // Ce que tu fais le plus cette année-là en premier
    if (L.length === 2 && inY(B.music) > inY(B.video)) L.reverse();
    if (Q && Q.n) L.push({ k: 'search', one: $k('recherche'), many: $k('recherches'), months: Q.months || {}, first: Q.first[1], last: Q.last[1] });
    return L;
  }

  return {
    id: 'youtube', label: 'YouTube & YouTube Music', short: 'YouTube', VERSION, AGG_V, ACC, stores: STORES,
    rebuiltKv: /^(ytagg|ytcorpus)\|/, aggvKv: /^ytaggv\|/, accStore: 'ytacc', vol: { ytw: [$k('vidéo ou écoute'), $k('vidéos et écoutes')], yts: [$k('recherche'), $k('recherches')], ytc: [$k('commentaire'), $k('commentaires')] }, wants: (e, z) => !!(z.single ? classifySingle(z.name, z.head) : classify(e.name)), detect, importArchives, aggregateAll, task,
    api: {
      VERSION, AGG_V, ACC, cleanTitle, cleanArtist, keyOf, videoId, channelId, watchEntry, searchEntry, commentText, parseTime, classify, classifySingle,
      takeoutTime, htmlCell, htmlItems, tzShift, tzo, mergeBatch, activity, people, cardRows,
      readSubs, readComments, mergeComments, readPlaylist, readLibrary, readChannel, playlistName, buildAgg, buildCorpus, obsessions, entDetail, otdItems, anecdotes,
      entRecords, dayRecords, load, loadCorpus, stale, itemKey, dkOf, ymOf,
    },
  };
}
// Inscription du module (lu par l'interface, qui le passe au moteur et au fil d'arrière-plan)
if (typeof self !== 'undefined') (self.MIROIR_MODULES = self.MIROIR_MODULES || []).push(youtubeEngine);
