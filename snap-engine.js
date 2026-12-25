/* Miroir 5.1 — module Snapchat (moteur).
 * Branché sur le cœur par engineMain([…, snapchatEngine]) : la page comme le fil d'arrière-plan le reçoivent.
 * Lit l'archive « Mes données » de Snapchat (format JSON) : discussions, historique des snaps, amis, Souvenirs, profil.
 * Les photos et vidéos (memories/, chat_media/…) ne sont jamais décompressées, les liens de téléchargement des Souvenirs
 * ne sont ni gardés ni ouverts : seule la liste (date, photo ou vidéo, lieu) compte.
 *
 * Règles de lecture (vérifiées sur la structure réelle d'un export récent, et sur l'ancienne) :
 *  - Discussions et snaps : un objet dont chaque clé est une conversation (pseudo de l'ami, ou identifiant d'un groupe
 *    avec « Conversation Title »), lu en flux conversation par conversation. Ancienne forme : listes « Received … History »
 *    et « Sent … History », avec « From » / « To » et le texte dans « Text ».
 *  - « IsSender » ou « isSender » selon le fichier : la casse des champs ne compte pas.
 *  - « Created(microseconds) » est en fait en millisecondes (1797780454142 = 20 déc. 2026) : l'unité se déduit de la
 *    grandeur, et la valeur n'est retenue que si elle concorde avec « Created » (« 2026-12-20 15:27:34 UTC »).
 *  - « Content » vaut null pour une note vocale, un média, ou un message non enregistré : le message compte quand même.
 *  - Deux Souvenirs identiques (même seconde, même genre, même lieu) sont deux Souvenirs : rang dans l'empreinte.
 *  - « Display Name » vide : le pseudo le remplace. Statuts (capture d'écran, message effacé, appel…) : à part, jamais des messages.
 *  - Toutes les dates sont regroupées à l'heure du téléphone.
 * Fusion : la clé d'un message est (conversation, seconde, empreinte de l'auteur, du genre et du rang dans la seconde) :
 * réimporter n'ajoute que les nouveautés, et un texte connu n'est jamais effacé par un export où il manque. */
function snapchatEngine(core) {
  'use strict';
  const VERSION = '5.6.0';
  const ACC = 'sc'; // un seul compte Snapchat par appareil (le champ « a » garde la porte ouverte à plusieurs)
  // version des statistiques Snapchat : plus ancienne → recalcul local au lancement (2 : séries d'échanges, pseudos associés ;
  // 3 : Score Snap lu sans facteur ×10, séries en cours datées, « sans retour » qui ne compte plus les envois absents de l'export)
  const AGG_V = 3;
  const STORES = {
    scm: { keyPath: ['a', 'c', 'tm', 'h'], idx: [['at', ['a', 'tm']]], types: { f: 's', t: 's', ty: 's', x: 's', ms: 'n', me: 'n', sv: 'n', nm: 'n' } },   // messages, par conversation puis dans l'ordre du temps
    scs: { keyPath: ['a', 'c', 'tm', 'h'], idx: [['at', ['a', 'tm']]], types: { f: 's', ms: 'n', me: 'n', v: 'n' } },   // snaps envoyés et reçus (sans le contenu)
    scmem: { keyPath: ['a', 'tm', 'h'], types: { v: 'n', lat: 'n', lon: 'n' } },                                   // Souvenirs : date, photo ou vidéo, lieu
    scfr: { keyPath: ['a', 'date'], types: { F: 'a', lists: 'o', at: 'n' } },                                       // instantanés de la liste d'amis, un par export
    scacc: { keyPath: 'u', types: { user: 's', name: 's', created: 'n', imports: 'a' } },                                                // profil Snapchat et historique des imports
  };
  const { normText, h53, pathKey, LG, $t, $k, pl } = core;
  const pad = x => String(x).padStart(2, '0');
  const dkOf = tm => { const d = new Date(tm); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
  const ymOf = tm => { const d = new Date(tm); return d.getFullYear() + '-' + pad(d.getMonth() + 1); };
  const DAY = 86400000;

  /* ---------- Lecture tolérante des champs ---------- */
  const kn = k => String(k).toLowerCase().replace(/[^a-z0-9]/g, '');
  // Champ d'un élément quelle que soit sa casse ou sa ponctuation (« IsSender » / « isSender », « Display Name » / « DisplayName »)
  function fld(o, ...names) {
    if (!o || typeof o !== 'object') return undefined;
    for (const n of names) if (o[n] !== undefined) return o[n];
    const want = names.map(kn);
    for (const k of Object.keys(o)) if (want.includes(kn(k))) return o[k];
    return undefined;
  }
  const bool = v => (typeof v === 'boolean' ? v : typeof v === 'string' ? /^(true|1|yes|oui|vrai)$/i.test(v.trim()) ? true : /^(false|0|no|non|faux)$/i.test(v.trim()) ? false : null : typeof v === 'number' ? !!v : null);
  // « 2026-12-20 15:27:34 UTC », « 2021/07/17 09:59:07 UTC », ISO → ms (UTC)
  function snapTime(v) {
    if (typeof v === 'number') return numTime(v);
    const s = String(v || '').trim();
    if (!s) return 0;
    const m = s.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})[ T](\d{1,2}):(\d{2})(?::(\d{2}))?(?:\.(\d{1,3})\d*)?\s*(?:UTC|GMT|Z)?$/i);
    const t = m ? Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +(m[6] || 0), +((m[7] || '0') + '00').slice(0, 3)) : Date.parse(s);
    return okTm(t);
  }
  // Nombre → ms, d'après sa grandeur (secondes, millisecondes ou microsecondes)
  const okTm = t => (t > 0 && t < core.lastTs() * 1000 ? t : 0); // date plausible (jamais dans l'avenir), sinon 0
  function numTime(v) {
    const x = typeof v === 'string' ? +v : v;
    if (!(x > 0)) return 0;
    return okTm(Math.floor(x > 1e17 ? x / 1e6 : x > 1e14 ? x / 1000 : x > 1e11 ? x : x > 1e9 ? x * 1000 : 0));
  }
  function whenOf(it) {
    const s = snapTime(fld(it, 'Created', 'Date', 'Timestamp', 'Date and time'));
    const n = numTime(fld(it, 'Created(microseconds)', 'Created (microseconds)', 'CreatedMicroseconds', 'Created(ms)'));
    return n && (!s || Math.abs(n - s) < 2000) ? n : s;
  }

  /* ---------- Genres ---------- */
  // Famille d'un message d'après « Media Type » : T texte, N note vocale, M photo ou vidéo, K autocollant, S partage,
  // L position, C appel ; à part : X capture ou enregistrement d'écran, E message effacé, Z autre statut ; O inconnu
  function msgFam(ty, hasText) {
    const t = String(ty || '').toUpperCase().replace(/[^A-Z]/g, '');
    if (!t) return hasText ? 'T' : 'O';
    if (t === 'TEXT' || t === 'CHAT') return 'T';
    if (/SCREENSHOT|SCREENRECORD|CAPTURESCREEN|CAPTURERECORD|SCREENCAPTURE/.test(t)) return 'X';
    if (/ERASE|DELETE|UNSEND|REMOVEDMESSAGE/.test(t)) return 'E';
    if (/CALL/.test(t)) return 'C';
    if (/^STATUS/.test(t)) return 'Z';
    if (/NOTE|AUDIO|VOICE/.test(t)) return 'N';
    if (/STICKER|BITMOJI|GIF/.test(t)) return 'K';
    if (/SHARE|LINK|STORY|SPOTLIGHT|LENS|MUSIC|URL/.test(t)) return 'S';
    if (/LOCATION|MAP/.test(t)) return 'L';
    if (/MEDIA|IMAGE|PHOTO|VIDEO|SNAP/.test(t)) return 'M';
    return 'O';
  }
  const isMsgFam = f => f !== 'X' && f !== 'E' && f !== 'Z' && f !== 'C';
  const FAM_FR = LG.keep(() => ({ T: $t('textes'), N: $t('notes vocales'), M: $t('photos et vidéos'), K: $t('autocollants'), S: $t('partages'), L: $t('positions'), O: $t('autres') }));
  const isVideo = ty => /VIDEO/i.test(String(ty || ''));
  // Conversations qui ne sont pas des amis : My AI, Team Snapchat
  const SYS_CONV = /^(my_?ai|myai|team_?snapchat|teamsnapchat)$/i;

  /* ---------- Reconnaissance des fichiers ---------- */
  const KIND = { __proto__: null, chat_history: 'chat', snap_history: 'snap', memories_history: 'mem', friends: 'friends', account: 'profile', user_profile: 'profile', ranking: 'profile' };
  const OTHER = /^(account_history|location_history|bitmoji|talk_history|story_history|spotlight_history|search_history|connected_apps|subscriptions|snap_map_places(?:_history)?|terms_history|purchase_history|shop_history|in_app_surveys|communities|cameos_metadata|email_campaign_history|my_ai|snapchat_ai|ads_manager|payouts|countdowns|lenses|selfie_and_cameos|my_sounds|saved_chat_history)$/;
  function classify(name) {
    const p = pathKey(name).replace(/\\/g, '/');
    let m = p.match(/(?:^|\/)json\/([^/]+)\.json$/);
    if (m) { const b = m[1]; return KIND[b] ? { kind: KIND[b], rel: 'json/' + b + '.json' } : OTHER.test(b) ? { kind: 'other', rel: 'json/' + b + '.json' } : null; }
    m = p.match(/(?:^|\/)html\/([^/]+)\.html?$/);
    if (m && (KIND[m[1]] || OTHER.test(m[1]))) return { kind: 'html', rel: 'html/' + m[1] + '.html' };
    return null;
  }
  // Fichier choisi seul : son nom, sinon son début
  function classifySingle(name, head) {
    const b = pathKey(name).replace(/^.*[\\/]/, '').replace(/\.json$/, '').replace(/\s*\(\d+\)$/, '');
    if (/\.json$/i.test(name) && KIND[b]) return { kind: KIND[b], rel: 'json/' + b + '.json' };
    const h = String(head || '').slice(0, 20000);
    if (!/^\s*\{/.test(h)) return null;
    if (/"Saved Media"\s*:/.test(h)) return { kind: 'mem', rel: 'json/memories_history.json' };
    if (/"Friends"\s*:\s*\[/.test(h) && /"Username"\s*:/.test(h)) return { kind: 'friends', rel: 'json/friends.json' };
    if (/"Media Type"\s*:/.test(h) && /"Created"\s*:/.test(h)) {
      return /"(?:Content|Text|IsSaved|isSaved)"\s*:|Chat History"\s*:/.test(h) ? { kind: 'chat', rel: 'json/chat_history.json' } : { kind: 'snap', rel: 'json/snap_history.json' };
    }
    return null;
  }
  // Médias d'un export (Souvenirs, médias des discussions, stories partagées) : une partie peut ne contenir qu'eux
  const MEDIA = /(?:^|\/)(?:memories|chat_media|shared_story|spotlight)\/[^/]+\.(?:jpe?g|png|webp|gif|mp4|mov|m4a|aac)$/;
  function detect(z) {
    if (z.single) return classifySingle(z.name, z.head) ? 40 : 0;
    const named = /^mydata[~_-]?\d/i.test(z.name);
    let s = named ? 30 : 0, hit = 0, media = 0;
    for (const e of z.entries) { const c = classify(e.name); if (c) { hit++; s += c.kind === 'html' ? 1 : 3; } else if (media < 20 && MEDIA.test(pathKey(e.name))) media++; }
    // Partie sans données (seconde partie d'un gros export) : reconnue pour être rangée avec les autres, sans rien lire
    return hit ? s : media && (named || media >= 3) ? s + media : 0;
  }

  /* ---------- Fichiers lus d'un bloc : amis, profil ---------- */
  const FR_LISTS = [[/^(friends|amis)$/i, 'F'], [/deleted|supprim/i, 'deleted'], [/blocked|bloqu/i, 'blocked'], [/(requests? sent|sent requests?|demandes? envoy)/i, 'sent'], [/pending|en attente/i, 'pending'], [/ignored|ignor/i, 'ignored'], [/(hidden|suggestion|masqu)/i, 'hidden']];
  // friends.json → { F: [[pseudo, nom, ajouté le (ms), source, modifié le]], lists: { deleted, blocked, sent, pending, ignored, hidden } }
  function readFriends(j) {
    const out = { F: [], lists: {} };
    for (const [k, v] of Object.entries(j || {})) {
      if (!Array.isArray(v)) continue;
      const m = FR_LISTS.find(([re]) => re.test(String(k).trim()));
      if (!m) continue;
      const rows = [];
      for (const fr of v) {
        const u = core.txt(fld(fr, 'Username', 'User Name')).trim();
        if (!u) continue;
        rows.push([u, core.txt(fld(fr, 'Display Name', 'DisplayName')).normalize('NFC').trim(), snapTime(fld(fr, 'Creation Timestamp', 'Created', 'Date')), core.txt(fld(fr, 'Source')).trim(), snapTime(fld(fr, 'Last Modified Timestamp'))]);
      }
      if (m[1] === 'F') { out.F = out.F.concat(rows); out.known = true; } else out.lists[m[1]] = (out.lists[m[1]] || []).concat(rows);
    }
    return out;
  }
  // Valeurs anglaises (compte en anglais) et françaises (compte en français) : même libellé dans Miroir
  const SOURCES = [[/added me back|added you back|\bback\b|en retour|m.a ajout[ée]/i, $k('Ajouté en retour')], [/quick ?add|suggest|ajout rapide/i, $k('Ajout rapide')], [/snapcode|scan|qr|code snap/i, $k('Snapcode')],
    [/phone|contact|address|r[ée]pertoire|t[ée]l[ée]phone/i, $k('Contacts du téléphone')], [/group|groupe/i, $k('Discussion de groupe')], [/mention/i, $k('Mention')], [/story|spotlight|discover|subscription|d[ée]couvrir|abonnement/i, $k('Story ou Spotlight')],
    [/nearby|community|school|club|communaut|[ée]cole|[àa] proximit/i, $k('Communauté')], [/link|share|invite|url|deep|lien|partag|invitation/i, $k('Lien partagé')], [/search|username|name|recherche|pseudo|nom d.utilisateur/i, $k('Recherche du pseudo')]];
  // Comment l'ami a été ajouté, en français (« added by added me back » → « Ajouté en retour » ; « Ajouté par Ajout rapide » aussi)
  function srcLabel(s) {
    s = String(s || '').replace(/^(?:added by|ajout[ée]e?s?\s+(?:par|via))\s*/i, '').trim();
    if (!s) return $k('Inconnue');
    const m = SOURCES.find(([re]) => re.test(s));
    return m ? m[1] : s.charAt(0).toUpperCase() + s.slice(1);
  }
  // Profil : seulement le pseudo, le nom, la date de création, le Score Snap, l'engagement et les centres d'intérêt
  // (jamais l'e-mail, le téléphone, la date de naissance ni les adresses IP)
  const ENG_FR = { __proto__: null, 'application opens': $k("ouvertures de l'appli"), 'story views': $k('stories regardées'), 'snaps sent': $k('snaps envoyés'), 'snaps received': $k('snaps reçus'),
    'snaps viewed in a story': $k('snaps regardés en story'), 'discover editions viewed': $k('éditions Discover vues'), 'discover snap views': $k('snaps Discover vus'), 'lens swipes': $k('filtres essayés'),
    'geofilter swipes': $k('géofiltres essayés'), 'snap map opens': $k('ouvertures de la Snap Map'), 'chats sent': $k('messages envoyés'), 'spotlight views': $k('vidéos Spotlight vues') };
  // Score Snap (5.1.2) : ranking.json l'écrit en nombre décimal (« 59307.0 ») ; garder tous les chiffres donnait 593 070.
  // Lu comme un nombre : « 59307.0 », 59307, « 59 307 », « 59,307 » (anglais), « 59.307 » (groupes de 3) → 59307.
  function scoreNum(v) {
    if (typeof v === 'number') return Number.isFinite(v) && v >= 0 ? Math.round(v) : null;
    const s = String(v == null ? '' : v).trim().replace(/[\s\u00a0\u202f'’_]/g, '');
    if (!s) return null;
    let m;
    if ((m = s.match(/^(\d{1,3}(?:,\d{3})+)(\.\d+)?$/))) return Math.round(+(m[1].replace(/,/g, '') + (m[2] || '')));
    if ((m = s.match(/^(\d{1,3}(?:\.\d{3})+)(,\d+)?$/))) return Math.round(+(m[1].replace(/\./g, '') + (m[2] ? '.' + m[2].slice(1) : '')));
    if (/^\d+(?:[.,]\d+)?$/.test(s)) return Math.round(+s.replace(',', '.'));
    if (/^\d+(?:\.\d+)?e\+?\d+$/i.test(s)) return Math.round(+s);
    return null;
  }
  // Score gardé par la 5.1.1 ou avant (sans sa valeur brute) : « 59307.0 » y devenait 593070. Corrigé une fois, sans réimport,
  // quand il finit par 0 (la forme décimale de Snapchat) ; réimporter l'export le relit de toute façon depuis sa valeur brute.
  function fixLegacyScore(P) {
    if (!P || P.score == null || P.sraw !== undefined || P.sfix) return null;
    const out = Object.assign({}, P, { sfix: 1 });
    if (P.score > 0 && P.score % 10 === 0) out.score = P.score / 10;
    return out;
  }
  function readProfile(j, P) {
    P = P || { user: '', name: '', created: 0, score: null, sraw: null, eng: [], interests: [] };
    (function walk(o, path) {
      if (Array.isArray(o)) {
        if (/engagement$/i.test(path) && o.length && o.every(x => x && typeof x === 'object')) {
          for (const x of o) { const ev = fld(x, 'Event', 'Name'), nb = +fld(x, 'Occurrences', 'Count', 'Value'); if (core.txt(ev) && nb >= 0) P.eng.push([ENG_FR[String(ev).toLowerCase()] || String(ev), nb]); }
          return;
        }
        if (/(interest|categor|lifestyle)/i.test(path)) {
          for (const x of o) { const t = typeof x === 'string' ? x : x && typeof x === 'object' ? fld(x, 'Name', 'Category', 'Interest', 'Value') : ''; if (t && typeof t === 'string' && P.interests.length < 80 && !P.interests.includes(t.trim())) P.interests.push(t.trim()); }
          return;
        }
        for (const x of o) walk(x, path);
        return;
      }
      if (!o || typeof o !== 'object') return;
      for (const [k, v] of Object.entries(o)) {
        const kk = kn(k), here = path + '/' + k;
        if (v && typeof v === 'object') { walk(v, here); continue; }
        if (kk === 'username' && typeof v === 'string' && v.trim() && !P.user && !/(device|login|bitmoji|connected|friend|block|request)/i.test(path)) P.user = v.trim();
        else if ((kk === 'name' || kk === 'displayname') && typeof v === 'string' && v.trim() && !P.name && /(basic|profile|account)/i.test(path) && !/(device|bitmoji|connected|lens)/i.test(path)) P.name = v.normalize('NFC').trim();
        else if (/^(creationdate|creationtime|created|accountcreationdate|registrationdate|datecreated)$/.test(kk) && /(basic|profile|account)/i.test(path) && !/(login|device|connected)/i.test(path)) { const t = snapTime(v); if (t && (!P.created || t < P.created)) P.created = t; }
        else if (/snapscore|snapchatscore|scoresnap/.test(kk)) { const x = scoreNum(v); if (x != null) { P.score = x; P.sraw = String(v).slice(0, 40); } }
      }
    })(j, '');
    return P;
  }
  // « Latitude, Longitude: 48.8566, 2.3522 » → [48.8566, 2.3522] ; 0, 0 ou illisible : pas de lieu
  function latLon(s) {
    if (s && typeof s === 'object') { const la = +fld(s, 'Latitude', 'lat'), lo = +fld(s, 'Longitude', 'lon', 'lng'); return isFinite(la) && isFinite(lo) && (la || lo) && Math.abs(la) <= 90 && Math.abs(lo) <= 180 ? [la, lo] : null; }
    const m = String(s || '').replace(/^[^:]*:/, '').match(/(?<![\d.])(-?\d{1,3}(?:\.\d{1,30})?)\s{0,9}[,;]\s{0,9}(-?\d{1,3}(?:\.\d{1,30})?)(?![\d.])/);
    if (!m) return null;
    const la = +m[1], lo = +m[2];
    return (la || lo) && Math.abs(la) <= 90 && Math.abs(lo) <= 180 ? [la, lo] : null;
  }

  /* ---------- Conversion des éléments en enregistrements ---------- */
  const OLD_LIST = /^(received|sent)(?: saved)? (?:chat|snap) history$/i;
  // État de lecture d'un fichier : rangs dans la seconde, titres des conversations, auteurs repérés comme « moi »
  const newRead = () => ({ ranks: new Map(), rankConv: null, titles: new Map(), meFrom: new Map(), kinds: new Map() });
  function rankOf(R, conv, k) {
    if (R.rankConv !== conv) { R.rankConv = conv; R.ranks.clear(); }
    const n = R.ranks.get(k) || 0;
    R.ranks.set(k, n + 1);
    return n;
  }
  // Un élément de chat_history.json ou snap_history.json → enregistrement (ou null)
  function convRec(key, it, snap, R, me, a) {
    if (!it || typeof it !== 'object') return null;
    const full = whenOf(it);
    if (!full) { R.undated = (R.undated || 0) + 1; return null; }
    const old = OLD_LIST.test(key) && fld(it, 'IsSender') === undefined;
    const from = core.txt(fld(it, 'From', 'Sender')).trim(), to = core.txt(fld(it, 'To', 'Recipient')).trim();
    let mine = bool(fld(it, 'IsSender'));
    if (mine == null) mine = old ? /^sent/i.test(key) : !!(me && from && from === me);
    const conv = old ? (mine ? to : from) : String(key);
    if (!conv || conv.length > 1000) return null; // identifiant démesuré : jamais une vraie conversation
    const title = fld(it, 'Conversation Title', 'ConversationTitle');
    if (typeof title === 'string' && title.trim()) R.titles.set(conv, title.normalize('NFC').trim());
    if (mine && from) R.meFrom.set(from, (R.meFrom.get(from) || 0) + 1);
    const tm = Math.floor(full / 1000) * 1000, f = mine && !from ? me || '' : from;
    const ty = core.txt(fld(it, 'Media Type', 'MediaType', 'Type')).toUpperCase();
    R.kinds.set(ty || '(vide)', (R.kinds.get(ty || '(vide)') || 0) + 1);
    if (snap) {
      const v = isVideo(ty) ? 1 : 0;
      const r = { a, c: conv, tm, h: '', f, me: mine ? 1 : 0, v };
      r.h = h53(f + '|' + v + '|' + rankOf(R, old ? '#ancien' : conv, conv + '|' + tm + '|' + f + '|' + v)).slice(0, 8);
      if (full - tm) r.ms = full - tm;
      return r;
    }
    const raw = fld(it, 'Content', 'Text', 'Message');
    const x = typeof raw === 'string' ? raw.normalize('NFC') : '';
    const fam = msgFam(ty, !!x.trim());
    const r = { a, c: conv, tm, h: '', f, me: mine ? 1 : 0, t: fam };
    if (ty) r.ty = ty;
    if (x.trim()) r.x = x;
    if (bool(fld(it, 'IsSaved')) === true) r.sv = 1;
    const ids = fld(it, 'Media IDs', 'MediaIDs');
    if (typeof ids === 'string' && ids.trim()) r.nm = ids.split('|').filter(z => z.trim()).length;
    r.h = h53(f + '|' + fam + '|' + rankOf(R, old ? '#ancien' : conv, conv + '|' + tm + '|' + f + '|' + fam)).slice(0, 8);
    if (full - tm) r.ms = full - tm;
    return r;
  }
  function memRec(it, R, a) {
    if (!it || typeof it !== 'object') return null;
    const full = whenOf(it);
    if (!full) { R.undated = (R.undated || 0) + 1; return null; }
    const tm = Math.floor(full / 1000) * 1000, v = isVideo(fld(it, 'Media Type', 'MediaType', 'Type')) ? 1 : 0;
    const ll = latLon(fld(it, 'Location', 'Latitude, Longitude'));
    const loc = ll ? ll[0].toFixed(4) + ',' + ll[1].toFixed(4) : '';
    const r = { a, tm, h: h53(v + '|' + loc + '|' + rankOf(R, '', tm + '|' + v + '|' + loc)).slice(0, 8), v };
    if (ll) { r.lat = +ll[0].toFixed(5); r.lon = +ll[1].toFixed(5); }
    return r; // les liens de téléchargement ne sont jamais gardés
  }

  /* ---------- Import ---------- */
  // « mydata~1734000000000.zip » : date de l'export d'après le nom
  const dateFromName = n => { const m = String(n || '').match(/mydata[~_-]?(\d{10,13})/i); if (!m) return ''; const t = numTime(+m[1]); return t ? dkOf(t) : ''; };
  const swallow = q => { q.onerror = ev => { ev.preventDefault(); ev.stopPropagation(); }; };
  // Messages : un texte déjà connu n'est jamais effacé par un export où il manque ; un export plus ancien ne remplace rien
  async function mergeMsgs(db, recs, older) {
    const by = new Map();
    for (const r of recs) { const L = by.get(r.c); if (L) L.push(r); else by.set(r.c, [r]); }
    for (const [c, L] of by) {
      let lo = Infinity, hi = -Infinity;
      for (const r of L) { if (r.tm < lo) lo = r.tm; if (r.tm > hi) hi = r.tm; }
      const ex = new Map((await core.getAll(db, 'scm', IDBKeyRange.bound([L[0].a, c, lo], [L[0].a, c, hi, []]))).map(e => [e.tm + '|' + e.h, e]));
      const t = db.transaction('scm', 'readwrite'), os = t.objectStore('scm');
      for (const r of L) {
        const e = ex.get(r.tm + '|' + r.h);
        if (!e) { os.put(r); continue; }
        const m = older ? Object.assign({}, r, e) : Object.assign({}, e, r);
        if (!m.x && (e.x || r.x)) m.x = e.x || r.x;
        if (e.sv || r.sv) m.sv = 1;
        if (!sameRec(m, e)) os.put(m); // déjà connu et inchangé : rien à réécrire
      }
      await core.txDone(t);
    }
  }
  const sameRec = (p, q) => { const kp = Object.keys(p), kq = Object.keys(q); return kp.length === kq.length && kp.every(k => p[k] === q[k]); };
  // Snaps et Souvenirs : jamais modifiés, seulement ajoutés ; les clés déjà en base (lues par plage : conversation et
  // dates du paquet pour les snaps, dates pour les Souvenirs) sont écartées avant l'écriture
  async function addBatch(db, store, recs) {
    if (!recs.length) return;
    const groups = new Map();
    for (const r of recs) { const g = store === 'scmem' ? '' : r.c, L = groups.get(g); if (L) L.push(r); else groups.set(g, [r]); }
    const known = new Set(), keyOf = r => (store === 'scmem' ? [r.a, r.tm, r.h] : [r.a, r.c, r.tm, r.h]).join('\u0001');
    for (const [c, L] of groups) {
      let lo = Infinity, hi = -Infinity;
      for (const r of L) { if (r.tm < lo) lo = r.tm; if (r.tm > hi) hi = r.tm; }
      const a = L[0].a, range = store === 'scmem' ? IDBKeyRange.bound([a, lo], [a, hi, []]) : IDBKeyRange.bound([a, c, lo], [a, c, hi, []]);
      for (const k of await core.reqP(db.transaction(store).objectStore(store).getAllKeys(range))) known.add(k.join('\u0001'));
    }
    const fresh = recs.filter(r => !known.has(keyOf(r)));
    if (!fresh.length) return;
    const t = db.transaction(store, 'readwrite'), os = t.objectStore(store);
    for (const r of fresh) swallow(os.add(r));
    await core.txDone(t);
  }
  async function importArchives(db, zips, io) {
    const a = ACC, at = Date.now();
    const files = new Map();
    let media = 0, mediaSize = 0, size = 0, html = 0, other = 0;
    for (const z of zips) {
      size += z.size;
      for (const e of z.entries) {
        const c = z.single ? classifySingle(z.name, z.head) : classify(e.name);
        if (!c || c.kind === 'html' || c.kind === 'other') { if (c && c.kind === 'html') html++; if (c && c.kind === 'other') other++; else { media++; mediaSize += e.usize || 0; } continue; }
        // Parties d'un même export : fusionnées par chemin, la plus grande copie gardée
        const prev = files.get(c.rel);
        if (prev && (prev.e.usize || 0) >= (e.usize || 0)) continue;
        files.set(c.rel, { z, e, c });
      }
    }
    if (!files.size) {
      throw new Error(html ? $t("Archive Snapchat au format HTML seulement : Miroir lit le format JSON. Dans Snapchat › Paramètres › Mes données, active « Exporter des fichiers JSON », puis refais la demande. Rien n'a été importé.")
        : $t("Aucun fichier Snapchat utile dans cette archive (discussions, snaps, amis, Souvenirs). Rien n'a été importé."));
    }
    const list = [...files.values()];
    const kinds = {};
    for (const x of list) kinds[x.c.kind] = (kinds[x.c.kind] || 0) + 1;
    const errors = [];
    // Profil et amis : petits fichiers, lus d'un bloc
    let prof = null, fr = null;
    for (const x of list.filter(y => y.c.kind === 'profile' || y.c.kind === 'friends')) {
      try {
        const j = JSON.parse((await core.entryText(x.z.file, x.e)).replace(/^\uFEFF/, ''));
        if (x.c.kind === 'profile') prof = readProfile(j, prof);
        else { fr = readFriends(j); if (!fr.known) { fr = null; throw new Error($t('liste d\'amis absente du fichier')); } } // sinon tous tes amis passeraient pour partis
      } catch (e) { errors.push(x.c.rel + ' : ' + core.why(e)); }
    }
    const prevAcc = (await core.getOne(db, 'scacc', a)) || null;
    // Un seul compte Snapchat par téléphone : une archive d'un autre compte n'est jamais mêlée à la base
    if (prevAcc && prevAcc.user && prof && prof.user && prof.user.toLowerCase() !== prevAcc.user.toLowerCase()) {
      throw new Error($t`Cette archive est celle de @${prof.user}, mais Miroir contient déjà le Snapchat de @${prevAcc.user}. Pour changer de compte, efface d'abord Snapchat dans les Réglages. Rien n'a été importé.`);
    }
    let me = (prof && prof.user) || (prevAcc && prevAcc.user) || '';
    const nameDate = zips.map(z => dateFromName(z.name)).filter(Boolean).sort().pop() || '';
    const prevMax = ((prevAcc && prevAcc.imports) || []).reduce((m, i) => (i.date > m ? i.date : m), '');
    const count = async () => ({ m: await core.countOf(db, 'scm', core.prefix(a)), s: await core.countOf(db, 'scs', core.prefix(a)), mem: await core.countOf(db, 'scmem', core.prefix(a)) });
    const before = await count();
    const seen = { m: 0, s: 0, mem: 0 }, R = newRead();
    let latest = 0;
    const streamed = list.filter(x => x.c.kind === 'chat' || x.c.kind === 'snap' || x.c.kind === 'mem');
    const totalBytes = streamed.reduce((t, x) => t + (x.e.csize || 0), 0) || 1;
    let bytes = 0, lastPost = 0;
    const post = (text, force) => { const now = Date.now(); if (force || now - lastPost > 120) { lastPost = now; io.progress({ phase: 'mod', label: 'Snapchat', text, done: seen.m + seen.s + seen.mem, total: 0, bytes, totalBytes }); } };
    post($t('Lecture des amis et du profil…'), true);
    // Date de l'export : celle du nom de l'archive ; sinon le dernier élément daté ; sinon aujourd'hui (connue après lecture)
    const older0 = !!prevMax && !!nameDate && nameDate < prevMax;
    // Ordre : discussions (qui disent aussi qui est « moi »), puis snaps, puis Souvenirs
    streamed.sort((p, q) => ['chat', 'snap', 'mem'].indexOf(p.c.kind) - ['chat', 'snap', 'mem'].indexOf(q.c.kind));
    for (const x of streamed) {
      const kind = x.c.kind;
      R.rankConv = null; R.ranks.clear(); // rangs dans la seconde : propres à chaque fichier
      try {
        const s = await core.entryStream(x.z.file, x.e, nb => { bytes += nb; });
        await core.jsonGroups(s, async items => {
          const recs = [];
          const take = (key, it) => {
            const r = kind === 'mem' ? memRec(it, R, a) : convRec(key, it, kind === 'snap', R, me, a);
            if (!r) return;
            recs.push(r);
            if (r.tm > latest) latest = r.tm;
          };
          for (const [key, it, whole] of items) {
            // Valeur emballée ({ "Chat History": { "ami": […] } }) : ses listes sont lues aussi, d'un bloc
            if (whole) { if (it && typeof it === 'object' && !Array.isArray(it)) for (const [k2, L] of Object.entries(it)) if (Array.isArray(L)) for (const x of L) take(k2, x); continue; }
            take(key, it);
          }
          if (kind === 'chat') { seen.m += recs.length; await mergeMsgs(db, recs, older0); }
          else if (kind === 'snap') { seen.s += recs.length; await addBatch(db, 'scs', recs); }
          else { seen.mem += recs.length; await addBatch(db, 'scmem', recs); }
          post((kind === 'chat' ? $t('Discussions : ') : kind === 'snap' ? $t('Snaps : ') : $t('Souvenirs : ')) + x.c.rel);
        });
      } catch (e) { errors.push(x.c.rel + ' : ' + core.why(e)); }
      // Sans profil : « moi » = l'auteur de tes messages (IsSender)
      if (!me && R.meFrom.size) me = [...R.meFrom].sort((p, q) => q[1] - p[1])[0][0];
    }
    const date = nameDate || (latest ? dkOf(latest) : core.ymd(at / 1000));
    const older = !!prevMax && date < prevMax;
    post($t('Amis et profil…'), true);
    // Liste d'amis : un instantané daté par export (arrivées et départs calculés entre deux)
    if (fr) await core.putOne(db, 'scfr', { a, date, at, F: fr.F, lists: fr.lists });
    // Titres des conversations de groupe : le plus récent l'emporte, un export plus ancien ne remplace rien
    if (R.titles.size) {
      const cur = core.bare(await core.kvGet(db, 'scconv|' + a)) || core.dict();
      for (const [c, t] of R.titles) if (!cur[c] || !older) cur[c] = t;
      await core.kvSet(db, 'scconv|' + a, cur);
    }
    if (prof) { const cur = await core.kvGet(db, 'scprof|' + a); if (!cur || !cur.date || cur.date <= date) await core.kvSet(db, 'scprof|' + a, { date, v: prof }); }
    const after = await count();
    const added = { m: after.m - before.m, s: after.s - before.s, mem: after.mem - before.mem };
    const acct = Object.assign({ u: a, user: '', name: '', created: 0, imports: [] }, prevAcc || {});
    if (me && !acct.user) acct.user = me;
    if (prof && !older) { if (prof.name) acct.name = prof.name; if (prof.created) acct.created = prof.created; }
    const types = [...R.kinds].sort((p, q) => q[1] - p[1]).slice(0, 30);
    acct.imports = (acct.imports || []).concat([{ at, date, older, parts: zips.map(z => z.name), size, media, mediaSize, files: kinds, added, seen, friends: fr ? fr.F.length : null, errors: errors.length, other, types }]);
    await core.putOne(db, 'scacc', acct);
    await aggregate(db, a, io);
    return { date, older, parts: zips.length, size, media, mediaSize, other, files: kinds, added, known: { m: seen.m - added.m, s: seen.s - added.s, mem: seen.mem - added.mem }, seen, undated: R.undated || 0,
      friends: fr ? fr.F.length : null, user: acct.user, name: acct.name, errors };
  }

  /* ---------- Statistiques ----------
   * Calcul pur (testable sans navigateur) sur toute la réserve, trois vues : « all » (snaps et messages), « snaps », « msgs ».
   * Séries (5.1.1, à la place des flammes) : jours de suite avec au moins un échange (snap ou message, envoyé ou reçu), la journée
   * basculant à 4 h, heure du téléphone. Les flammes bilatérales ne tenaient pas : Snapchat n'exporte presque aucun snap envoyé
   * qui n'a pas été enregistré. Rien n'est estimé : sans la donnée, pas de chiffre.
   * Pseudos renommés : jamais de fusion automatique. X.alias (ancien pseudo → pseudo de la liste d'amis, choisi par toi) est
   * appliqué ici ; out.renamed propose des pistes (ajout en ami de 5 min après à 60 min avant le premier échange). */
  const MODES = ['all', 'snaps', 'msgs'];
  const TOP = 300;
  const KM = (a, b) => { const R = 6371, r = Math.PI / 180, dLa = (b[0] - a[0]) * r, dLo = (b[1] - a[1]) * r; const h = Math.sin(dLa / 2) ** 2 + Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin(dLo / 2) ** 2; return 2 * R * Math.asin(Math.min(1, Math.sqrt(h))); };
  const BRG = (a, b) => { const r = Math.PI / 180, y = Math.sin((b[1] - a[1]) * r) * Math.cos(b[0] * r), x = Math.cos(a[0] * r) * Math.sin(b[0] * r) - Math.sin(a[0] * r) * Math.cos(b[0] * r) * Math.cos((b[1] - a[1]) * r); return (Math.atan2(y, x) / r + 360) % 360; };
  // Plus longue série de jours consécutifs dans une liste triée de clés de jour ; et la série qui finit à « fin » (ou la veille)
  function runs(keys, endKey) {
    let best = null, start = 0, cur = null;
    for (let i = 0; i < keys.length; i++) {
      if (i && core.dayNum(keys[i]) - core.dayNum(keys[i - 1]) !== 1) start = i;
      const n = i - start + 1;
      if (!best || n > best.n) best = { n, from: keys[start], to: keys[i] };
      if (i === keys.length - 1 && endKey && core.dayNum(endKey) - core.dayNum(keys[i]) <= 1) cur = { n, from: keys[start], to: keys[i] };
    }
    return { best, cur };
  }
  // Journée basculant à 4 h (heure du téléphone) : un échange à 1 h 30 compte pour la veille
  const DAY_SHIFT = 4;
  function day4(tm) { const d = new Date(tm); if (d.getHours() < DAY_SHIFT) d.setDate(d.getDate() - 1); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  const ALIAS_WIN = [-5 * 60000, 60 * 60000]; // premier échange − ajout en ami : de 5 min avant à 60 min après
  function buildAgg(M, Sn, Mem, X) {
    X = X || {};
    const me = X.me || '';
    const ALIAS = X.alias || {};
    const al = u => (u && Object.prototype.hasOwnProperty.call(ALIAS, u) && ALIAS[u]) || u;
    const titles = core.bare(X.titles) || core.dict();
    // Amis : instantanés (le plus récent pour les noms), sans oublier les noms des anciens amis et des listes
    const FS = (X.friends || []).slice().sort((p, q) => (p.date < q.date ? -1 : p.date > q.date ? 1 : 0));
    const lastFS = FS[FS.length - 1] || null;
    const names = new Map();
    for (const s of FS) { for (const L of [s.F || [], ...Object.values(s.lists || {})]) for (const r of L) if (r[1]) names.set(r[0], r[1]); }
    const nameOf = u => names.get(al(u)) || names.get(u) || al(u);
    // Conversations : groupe ou personne (o.raw : le pseudo tel qu'écrit dans l'historique ; o.u : après association)
    const convs = new Map();
    const cv = c => { let o = convs.get(c); if (!o) convs.set(c, (o = { c, others: new Set(), n: 0, nMe: 0, first: 0, last: 0, title: titles[c] || '' })); return o; };
    const seeC = r => { const o = cv(r.c); if (!r.me && r.f) o.others.add(r.f); if (!o.first || r.tm < o.first) o.first = r.tm; };
    for (const r of M) seeC(r);
    for (const r of Sn) seeC(r);
    for (const o of convs.values()) {
      o.group = !!o.title || o.others.size > 1;
      o.raw = o.group ? null : o.others.size === 1 ? [...o.others][0] : o.c;
      o.u = al(o.raw);
      o.sys = !o.group && SYS_CONV.test(o.raw || '');
    }
    const personOf = c => { const o = convs.get(c); return o && !o.group && !o.sys ? o.u : null; };
    // Personnes (conversations à deux seulement)
    const P = new Map();
    const pp = u => { let p = P.get(u); if (!p) P.set(u, (p = { u, sS: 0, sR: 0, sV: 0, mS: 0, mR: 0, voice: 0, media: 0, calls: 0, shots: 0, first: 0, last: 0, days: new Set(), d4: new Set(), months: {}, hours: new Array(24).fill(0), c: null, cs: new Map(), rtMe: [], rtThem: [] })); return p; };
    const mk = () => ({ n: 0, sent: 0, recv: 0, first: 0, last: 0, years: {}, months: {}, heat: new Array(168).fill(0), days: new Map(), dayP: new Map(), night: 0, nightP: new Map() });
    const B = { all: mk(), snaps: mk(), msgs: mk() };
    const hit = (b, tm, mine, u) => {
      const d = new Date(tm), y = d.getFullYear(), ym = y + '-' + pad(d.getMonth() + 1), dk = ym + '-' + pad(d.getDate()), hr = d.getHours();
      b.n++; if (mine) b.sent++; else b.recv++;
      if (!b.first || tm < b.first) b.first = tm; if (tm > b.last) b.last = tm;
      b.years[y] = (b.years[y] || 0) + 1; b.months[ym] = (b.months[ym] || 0) + 1; b.heat[((d.getDay() + 6) % 7) * 24 + hr]++;
      const dv = b.days.get(dk) || [0, 0, 0]; dv[0]++; dv[mine ? 1 : 2]++; b.days.set(dk, dv);
      if (u) { let m = b.dayP.get(dk); if (!m) b.dayP.set(dk, (m = new Map())); m.set(u, (m.get(u) || 0) + 1); }
      if (hr < 5) { b.night++; if (u) b.nightP.set(u, (b.nightP.get(u) || 0) + 1); }
      return dk;
    };
    const touch = (p, tm, dk, c) => { if (!p.first || tm < p.first) p.first = tm; if (tm > p.last) p.last = tm; p.days.add(dk); p.d4.add(day4(tm)); p.cs.set(c, (p.cs.get(c) || 0) + 1); const ym = dk.slice(0, 7); p.months[ym] = (p.months[ym] || 0) + 1; p.hours[new Date(tm).getHours()]++; };
    // Snaps
    const st = { sentI: 0, sentV: 0, recvI: 0, recvV: 0 };
    for (const r of Sn) {
      const u = personOf(r.c);
      hit(B.all, r.tm, r.me, u); const dk = hit(B.snaps, r.tm, r.me, u);
      if (r.me) { if (r.v) st.sentV++; else st.sentI++; } else if (r.v) st.recvV++; else st.recvI++;
      if (!u) continue;
      const p = pp(u);
      if (r.me) p.sS++; else p.sR++;
      if (r.v) p.sV++;
      touch(p, r.tm, dk, r.c);
    }
    // Messages : textes, notes vocales, médias… ; statuts (captures, effacés, appels) à part
    const fam = {}, famMe = {}, shots = new Map(), words = new Map(), emos = new Map();
    let saved = 0, erased = 0, calls = 0, shotsMe = 0, wordsMe = 0, longest = null, status = 0;
    const gstat = new Map();
    for (const r of M) {
      const o = convs.get(r.c), u = personOf(r.c);
      if (!isMsgFam(r.t)) {
        if (r.t === 'X') { if (r.me) shotsMe++; else if (r.f) { const f = al(r.f); shots.set(f, (shots.get(f) || 0) + 1); if (u) pp(u).shots++; } }
        else if (r.t === 'E') erased++;
        else if (r.t === 'C') { calls++; if (u) pp(u).calls++; }
        else status++;
        continue;
      }
      fam[r.t] = (fam[r.t] || 0) + 1; if (r.me) famMe[r.t] = (famMe[r.t] || 0) + 1;
      if (r.sv) saved++;
      hit(B.all, r.tm, r.me, u); const dk = hit(B.msgs, r.tm, r.me, u);
      if (o && o.group) { const g = gstat.get(r.c) || { n: 0, nMe: 0, first: 0, last: 0, who: new Map() }; g.n++; if (r.me) g.nMe++; else if (r.f) { const f = al(r.f); g.who.set(f, (g.who.get(f) || 0) + 1); } if (!g.first || r.tm < g.first) g.first = r.tm; if (r.tm > g.last) g.last = r.tm; gstat.set(r.c, g); }
      if (u) { const p = pp(u); if (r.me) p.mS++; else p.mR++; if (r.t === 'N') p.voice++; if (r.t === 'M') p.media++; touch(p, r.tm, dk, r.c); }
      if (r.t === 'T' && r.x) {
        const len = [...r.x].length;
        if (!longest || len > longest.n) longest = { n: len, tm: r.tm, c: r.c, h: r.h, me: r.me, u: u || '' };
        if (r.me) { core.eachWord(r.x, w => words.set(w, (words.get(w) || 0) + 1)); core.eachEmoji(r.x, e => emos.set(e, (emos.get(e) || 0) + 1)); wordsMe += (r.x.match(/[\p{L}\p{N}]+/gu) || []).length; }
      }
    }
    // Délais de réponse (conversations à deux) : changement de sens en moins de 2 jours, messages et snaps confondus
    const evBy = new Map();
    const evAdd = (c, tm, mine) => { const L = evBy.get(c); if (L) L.push([tm, mine]); else evBy.set(c, [[tm, mine]]); };
    for (const r of M) if (isMsgFam(r.t) && personOf(r.c)) evAdd(r.c, r.tm + (r.ms || 0), r.me);
    for (const r of Sn) if (personOf(r.c)) evAdd(r.c, r.tm + (r.ms || 0), r.me);
    for (const p of P.values()) {
      // Conversation principale : la plus fournie (plusieurs seulement si un ancien pseudo a été associé)
      const top = [...p.cs].sort((x, y) => y[1] - x[1])[0];
      p.c = top ? top[0] : ([...convs.values()].find(o => o.u === p.u && !o.group) || {}).c || null;
      for (const c of p.cs.keys()) {
        const ev = evBy.get(c);
        if (!ev) continue;
        ev.sort((x, y) => x[0] - y[0]);
        for (let i = 1; i < ev.length; i++) { const g = ev[i][0] - ev[i - 1][0]; if (ev[i][1] !== ev[i - 1][1] && g >= 0 && g < 2 * DAY) (ev[i][1] ? p.rtMe : p.rtThem).push(g); }
      }
    }
    // Dernier jour couvert : celui du dernier échange de toute l'archive (journée basculant à 4 h)
    const endDay = B.all.last ? day4(B.all.last) : '';
    // Séries d'échanges et équilibre des snaps
    const series = [], noBack = [], noReply = [];
    for (const p of P.values()) {
      const fr = runs([...p.d4].sort(), endDay);
      p.ser = fr.best && fr.best.n >= 2 ? fr.best : null;
      p.serCur = fr.cur && fr.cur.n >= 2 ? fr.cur : null;
      // 5.1.2 : une série en cours aussi longue que le record EST le record (jamais deux fois le même nombre de jours)
      if (p.serCur && (!p.ser || p.serCur.n >= p.ser.n)) p.ser = p.serCur;
      // [pseudo, nom, record, du, au, jours en cours (0 : terminée), début de la série en cours]
      if (p.ser) series.push([p.u, nameOf(p.u), p.ser.n, p.ser.from, p.ser.to, p.serCur ? p.serCur.n : 0, p.serCur ? p.serCur.from : '']);
      // Sans retour : les snaps reçus sont tous exportés, les tiens presque jamais (seuls ceux enregistrés le sont).
      // « Ils ne te renvoient pas » : tes snaps retrouvés, aucun des siens (ses messages sont donnés à côté) ;
      // « Aucune trace de réponse » : ses snaps, et ni snap ni message de toi dans l'export. Rien n'est estimé.
      if (p.sS >= 5 && !p.sR) noBack.push([p.u, nameOf(p.u), p.sS, p.last, p.mR]);
      if (p.sR >= 5 && !p.sS && !p.mS) noReply.push([p.u, nameOf(p.u), p.sR, p.last, p.mR]);
    }
    series.sort((x, y) => y[2] - x[2] || (y[5] ? 1 : 0) - (x[5] ? 1 : 0));
    noBack.sort((x, y) => y[2] - x[2]); noReply.sort((x, y) => y[2] - x[2]);
    // Classements et vues
    const nOf = (p, m) => (m === 'snaps' ? p.sS + p.sR : m === 'msgs' ? p.mS + p.mR : p.sS + p.sR + p.mS + p.mR);
    const sOf = (p, m) => (m === 'snaps' ? p.sS : m === 'msgs' ? p.mS : p.sS + p.mS);
    const out = { v: AGG_V, at: Date.now(), me, B: {}, ref: B.all.last };
    for (const name of MODES) {
      const b = B[name];
      const days = {};
      for (const [dk, v] of b.days) {
        const pm = b.dayP.get(dk);
        let top = null;
        if (pm) for (const [u, k] of pm) if (!top || k > top[1]) top = [u, k];
        days[dk] = [v[0], v[1], v[2], top ? top[0] : '', top ? top[1] : 0];
      }
      let bestDay = null;
      for (const [k, v] of Object.entries(days)) if (!bestDay || v[0] > bestDay.n) bestDay = { dk: k, n: v[0], u: v[3], un: v[4] };
      let bestMonth = null;
      for (const [k, v] of Object.entries(b.months)) if (!bestMonth || v > bestMonth.n) bestMonth = { ym: k, n: v };
      const hours = new Array(24).fill(0), wdays = new Array(7).fill(0);
      b.heat.forEach((v, i) => { hours[i % 24] += v; wdays[Math.floor(i / 24)] += v; });
      const nightTop = [...b.nightP].sort((x, y) => y[1] - x[1])[0];
      const ranked = [...P.values()].filter(p => nOf(p, name) > 0).sort((x, y) => nOf(y, name) - nOf(x, name) || y.last - x.last);
      out.B[name] = {
        n: b.n, sent: b.sent, recv: b.recv, first: b.first, last: b.last, years: b.years, months: b.months, heat: b.heat, hours, wdays, days, bestDay, bestMonth,
        streak: core.longestStreak(Object.keys(days)), night: b.night, nightTop: nightTop ? [nightTop[0], nameOf(nightTop[0]), nightTop[1]] : null,
        nPeople: ranked.length, ranks: ranked.slice(0, TOP).map(p => [p.u, nameOf(p.u), nOf(p, name), sOf(p, name), nOf(p, name) - sOf(p, name), p.first, p.last]),
      };
    }
    // Table complète des personnes (fiches, recherche) : nom, conversation, snaps envoyés et reçus, messages envoyés et reçus,
    // jours d'échange, première et dernière fois, plus longue série et série en cours, notes vocales, médias, appels, captures,
    // délais médians ; old : anciens pseudos associés à cette personne, cs : ses conversations s'il y en a plusieurs
    const PT = core.dict(), oldOf = core.dict(); // rangés par pseudo : « constructor » est un pseudo possible
    for (const [raw, to] of Object.entries(ALIAS)) if (raw !== to && P.has(to)) (oldOf[to] = oldOf[to] || []).push(raw);
    for (const p of P.values()) {
      PT[p.u] = { name: nameOf(p.u), c: p.c, sS: p.sS, sR: p.sR, sV: p.sV, mS: p.mS, mR: p.mR, days: p.days.size, first: p.first, last: p.last, ser: p.ser, serCur: p.serCur,
        voice: p.voice, media: p.media, calls: p.calls, shots: p.shots, months: p.months, hours: p.hours, rtMe: core.median(p.rtMe), rtThem: core.median(p.rtThem) };
      if (oldOf[p.u]) PT[p.u].old = oldOf[p.u].sort();
      if (p.cs.size > 1) PT[p.u].cs = [...p.cs].sort((x, y) => y[1] - x[1]).map(x => x[0]);
    }
    out.P = PT;
    out.alias = Object.assign(core.dict(), ALIAS);
    out.series = series.slice(0, 200);
    out.balance = { noBack: noBack.slice(0, 200), noReply: noReply.slice(0, 200) };
    out.snaps = Object.assign({ n: Sn.length, first: B.snaps.first, last: B.snaps.last }, st);
    out.msgs = { n: B.msgs.n, fam, famMe, saved, erased, calls, status, shotsMe, shots: [...shots].sort((x, y) => y[1] - x[1]).slice(0, 20).map(([u, k]) => [u, nameOf(u), k]),
      words: [...words].sort((x, y) => y[1] - x[1]).slice(0, 40), emos: [...emos].sort((x, y) => y[1] - x[1]).slice(0, 20), wordsMe, longest, first: B.msgs.first, last: B.msgs.last };
    out.groups = [...gstat].map(([c, g]) => { const t = (convs.get(c) || {}).title || ''; const top = [...g.who].sort((x, y) => y[1] - x[1])[0]; return [c, t, g.n, g.nMe, g.who.size + 1, g.first, g.last, top ? [top[0], nameOf(top[0]), top[1]] : null]; }).sort((x, y) => y[2] - x[2]);
    out.convs = core.dict();
    for (const o of convs.values()) out.convs[o.c] = [o.group ? 1 : 0, o.title || (o.group ? '' : nameOf(o.u || o.c)), o.u || '', o.sys ? 1 : 0];
    // Amis
    if (lastFS) {
      const F = lastFS.F || [], L = lastFS.lists || {};
      const byYear = {}, bySrc = new Map();
      for (const f of F) { if (f[2]) { const y = new Date(f[2]).getFullYear(); byYear[y] = (byYear[y] || 0) + 1; } const s = srcLabel(f[3]); bySrc.set(s, (bySrc.get(s) || 0) + 1); }
      const dated = F.filter(f => f[2]).sort((x, y) => x[2] - y[2]);
      const silent = F.filter(f => !P.has(f[0])).map(f => [f[0], f[1] || f[0], f[2]]);
      const hist = [];
      for (let i = 1; i < FS.length; i++) {
        const A = new Set((FS[i - 1].F || []).map(f => f[0])), Bn = new Set((FS[i].F || []).map(f => f[0]));
        hist.push({ from: FS[i - 1].date, to: FS[i].date, plus: [...Bn].filter(u => !A.has(u)), minus: [...A].filter(u => !Bn.has(u)) });
      }
      const lst = k => (L[k] || []).map(r => [r[0], r[1] || r[0], r[2] || r[4] || 0]).sort((x, y) => y[2] - x[2]);
      out.friends = {
        date: lastFS.date, n: F.length, snaps: FS.map(s => [s.date, (s.F || []).length]), byYear, bySrc: [...bySrc].sort((x, y) => y[1] - x[1]),
        list: F.map(f => [f[0], f[1] || f[0], f[2], srcLabel(f[3])]).sort((x, y) => (x[1] || '').localeCompare(y[1] || '', 'fr')),
        oldest: dated.slice(0, 10).map(f => [f[0], f[1] || f[0], f[2], srcLabel(f[3])]), newest: dated.slice(-10).reverse().map(f => [f[0], f[1] || f[0], f[2], srcLabel(f[3])]),
        silent, hist, deleted: lst('deleted'), blocked: lst('blocked'), sent: lst('sent'), pending: lst('pending'), ignored: (L.ignored || []).length, hidden: (L.hidden || []).length,
      };
    }
    // Pistes de pseudos renommés : une personne de l'historique absente de la liste d'amis, et un ami sans aucun échange ajouté
    // juste avant votre premier échange. Chaque piste n'est qu'une proposition : rien n'est associé sans toi.
    out.renamed = core.dict();
    if (lastFS) {
      const inF = new Set((lastFS.F || []).map(f => f[0])), targets = new Set(Object.values(ALIAS));
      const firstOf = new Map();
      for (const o of convs.values()) if (!o.group && !o.sys && o.raw && o.u === o.raw && !inF.has(o.raw) && P.has(o.raw)) { const t = firstOf.get(o.raw); if (!t || o.first < t) firstOf.set(o.raw, o.first); }
      const free = (lastFS.F || []).filter(f => f[2] && !P.has(f[0]) && !targets.has(f[0]));
      const pairs = [];
      for (const [raw, t] of firstOf) for (const f of free) { const d = t - f[2]; if (d >= ALIAS_WIN[0] && d <= ALIAS_WIN[1]) pairs.push([raw, f[0], d]); }
      pairs.sort((x, y) => Math.abs(x[2]) - Math.abs(y[2]));
      const usedR = new Set(), usedF = new Set();
      for (const [raw, f, d] of pairs) { if (usedR.has(raw) || usedF.has(f)) continue; usedR.add(raw); usedF.add(f); out.renamed[raw] = [f, d]; }
    }
    // Souvenirs : années, journées, et lieux (amas d'environ 2 km ; « ton lieu habituel » = celui des jours les plus nombreux)
    if (Mem.length) {
      const years = {}, months = {}, days = {}, hours = new Array(24).fill(0);
      let vid = 0, noLoc = 0;
      const cl = new Map();
      for (const r of Mem) {
        const d = new Date(r.tm), y = d.getFullYear(), ym = y + '-' + pad(d.getMonth() + 1), dk = ym + '-' + pad(d.getDate());
        years[y] = (years[y] || 0) + 1; months[ym] = (months[ym] || 0) + 1; days[dk] = (days[dk] || 0) + 1; hours[d.getHours()]++;
        if (r.v) vid++;
        if (r.lat == null) { noLoc++; continue; }
        const k = Math.round(r.lat * 50) + ',' + Math.round(r.lon * 50);
        let c = cl.get(k);
        if (!c) cl.set(k, (c = { la: 0, lo: 0, n: 0, first: r.tm, last: r.tm, days: new Set() }));
        c.la += r.lat; c.lo += r.lon; c.n++; c.last = r.tm; c.days.add(dk);
      }
      const places = [...cl.values()].map(c => ({ lat: +(c.la / c.n).toFixed(4), lon: +(c.lo / c.n).toFixed(4), n: c.n, first: c.first, last: c.last, nd: c.days.size, days: [...c.days] }));
      const home = places.slice().sort((x, y) => y.nd - x.nd || y.n - x.n)[0] || null;
      for (const p of places) { p.km = home ? Math.round(KM([home.lat, home.lon], [p.lat, p.lon]) * 10) / 10 : 0; p.brg = home ? Math.round(BRG([home.lat, home.lon], [p.lat, p.lon])) : 0; }
      // Escapades : jours consécutifs de Souvenirs pris à plus de 50 km du lieu habituel
      const far = new Map();
      for (const p of places) if (p.km > 50) for (const dk of p.days) { const e = far.get(dk); if (!e || p.km > e.km) far.set(dk, p); }
      const trips = [];
      for (const dk of [...far.keys()].sort()) {
        const p = far.get(dk), t = trips[trips.length - 1];
        if (t && core.dayNum(dk) - core.dayNum(t.to) <= 1) { t.to = dk; t.nd++; if (p.km > t.km) Object.assign(t, { km: p.km, lat: p.lat, lon: p.lon }); }
        else trips.push({ from: dk, to: dk, nd: 1, km: p.km, lat: p.lat, lon: p.lon });
      }
      for (const t of trips) { let k = 0; for (const [dk, v] of Object.entries(days)) if (dk >= t.from && dk <= t.to) k += v; t.n = k; }
      let bestDay = null;
      for (const [k, v] of Object.entries(days)) if (!bestDay || v > bestDay.n) bestDay = { dk: k, n: v };
      const sorted = places.slice().sort((x, y) => y.n - x.n);
      out.mem = { n: Mem.length, vid, img: Mem.length - vid, first: Mem[0].tm, last: Mem[Mem.length - 1].tm, years, months, days, hours, bestDay, noLoc,
        home: home ? { lat: home.lat, lon: home.lon, n: home.n, nd: home.nd } : null, nPlaces: places.length,
        places: sorted.slice(0, 200).map(p => [p.lat, p.lon, p.n, p.km, p.brg, p.first, p.last]),
        far: places.filter(p => p.km > 0).sort((x, y) => y.km - x.km).slice(0, 8).map(p => [p.lat, p.lon, p.n, p.km, p.first, p.last]),
        trips: trips.reverse().slice(0, 60).map(t => [t.from, t.to, t.nd, t.n, t.km, t.lat, t.lon]), nTrips: trips.length,
        maxKm: places.reduce((m, p) => Math.max(m, p.km), 0) };
    }
    out.profile = X.profile || null;
    out.created = (X.profile && X.profile.created) || X.created || 0;
    out.period = { msg: [B.msgs.first, B.msgs.last], snap: [B.snaps.first, B.snaps.last], mem: out.mem ? [out.mem.first, out.mem.last] : [0, 0] };
    return out;
  }
  // Texte de recherche : messages écrits (sans accents ni majuscules), amis (nom et pseudo), groupes
  function buildCorpus(M, agg) {
    const lines = [], off = [], ci = [], ts = [], ref = [], me = [], msgs = [], people = [], groups = [];
    let pos = 0;
    const add = (t, kind, tm, r, mine) => { const s = normText(t); lines.push(s); off.push(pos); ci.push(kind); ts.push(Math.floor((tm || 0) / 1000) >>> 0); ref.push(r); me.push(mine ? 1 : 0); pos += s.length + 1; };
    for (const r of M) { if (r.t !== 'T' || !r.x) continue; add(r.x.replace(/\n/g, ' '), 0, r.tm, msgs.length, r.me); msgs.push([r.c, r.tm, r.h, r.me]); }
    const seen = new Set();
    for (const [u, p] of Object.entries(agg.P || {})) { seen.add(u); add((p.name === u ? u : p.name + ' ' + u) + (p.old ? ' ' + p.old.join(' ') : ''), 1, p.last, people.length); people.push(u); }
    for (const f of (agg.friends && agg.friends.list) || []) { if (seen.has(f[0])) continue; seen.add(f[0]); add(f[1] === f[0] ? f[0] : f[1] + ' ' + f[0], 1, f[2], people.length); people.push(f[0]); }
    for (const g of agg.groups || []) { if (!g[1]) continue; add(g[1], 2, g[6], groups.length); groups.push(g[0]); }
    return { text: lines.join('\n'), off: Uint32Array.from(off), ci: Uint8Array.from(ci), ts: Uint32Array.from(ts), ref: Uint32Array.from(ref), me: Uint8Array.from(me), msgs, people, groups };
  }
  async function aggregate(db, a, io) {
    a = a || ACC;
    io && io.progress({ phase: 'final', text: $t('Statistiques Snapchat et texte de recherche…'), done: 0, total: 1, bytes: 0, totalBytes: 1 });
    const bySec = (x, y) => x.tm - y.tm || (x.ms || 0) - (y.ms || 0);
    const M = (await core.getAll(db, 'scm', core.prefix(a))).sort(bySec);
    const Sn = (await core.getAll(db, 'scs', core.prefix(a))).sort(bySec);
    const Mem = await core.getAll(db, 'scmem', core.prefix(a));
    const acc = (await core.getOne(db, 'scacc', a)) || {};
    const prof = await core.kvGet(db, 'scprof|' + a);
    const fixed = prof && fixLegacyScore(prof.v);
    if (fixed) { prof.v = fixed; await core.kvSet(db, 'scprof|' + a, prof); }
    const X = { me: acc.user || '', titles: (await core.kvGet(db, 'scconv|' + a)) || {}, friends: await core.getAll(db, 'scfr', core.prefix(a)), profile: prof ? prof.v : null, created: acc.created || 0, alias: (await core.kvGet(db, 'scalias|' + a)) || {} };
    const agg = buildAgg(M, Sn, Mem, X);
    await core.kvSet(db, 'scagg|' + a, agg);
    await core.kvSet(db, 'sccorpus|' + a, buildCorpus(M, agg));
    await core.kvSet(db, 'scaggv|' + a, AGG_V);
    return { n: M.length + Sn.length };
  }
  async function aggregateAll(db, io) { for (const acc of await core.getAll(db, 'scacc')) await aggregate(db, acc.u, io); }
  // Tout effacer pour Snapchat (les autres plateformes ne bougent pas)
  async function wipe(db, a) {
    a = a || ACC;
    for (const s of ['scm', 'scs', 'scmem', 'scfr']) await core.delKeys(db, s, [core.prefix(a)]);
    await core.delKeys(db, 'kv', ['scagg|' + a, 'sccorpus|' + a, 'scaggv|' + a, 'scconv|' + a, 'scprof|' + a, 'scalias|' + a]);
    await core.delKeys(db, 'scacc', [a]);
  }
  // Association d'un ancien pseudo à un ami (to vide : dissocier). Gardée dans kv (scalias|), donc dans les sauvegardes.
  async function setAlias(db, from, to, a) {
    a = a || ACC;
    if (typeof from !== 'string' || !from) throw new Error($t('pseudo manquant'));
    const cur = Object.assign(core.dict(), (await core.kvGet(db, 'scalias|' + a)) || {});
    if (to && typeof to === 'string' && cur[to]) to = cur[to]; // l'ami visé a lui-même été associé : on suit
    if (to && typeof to === 'string' && to !== from) cur[from] = to; else delete cur[from];
    // Jamais de chaîne : ce qui pointait vers l'ancien pseudo pointe vers le nouveau
    for (const k of Object.keys(cur)) if (cur[k] === from && cur[from]) cur[k] = cur[from];
    if (Object.keys(cur).length) await core.kvSet(db, 'scalias|' + a, cur); else await core.delKeys(db, 'kv', ['scalias|' + a]);
    return cur;
  }
  async function task(d, io) {
    const db = await core.openDB();
    try {
      if (d.op === 'aggregate') { await aggregateAll(db, io); return { ok: true }; }
      if (d.op === 'wipe') { await wipe(db, d.a); return { ok: true }; }
      if (d.op === 'alias') { await setAlias(db, d.from, d.to, d.a); await aggregate(db, d.a || ACC, io); return { ok: true }; }
      throw new Error($t('opération inconnue'));
    } finally { db.close(); }
  }

  /* ---------- Pour l'interface : lectures ciblées ---------- */
  const convRecords = async (db, c, a) => ({ m: await core.getAll(db, 'scm', core.prefix(a || ACC, c)), s: await core.getAll(db, 'scs', core.prefix(a || ACC, c)) });
  function dayRange(dk) { const [y, m, d] = dk.split('-').map(Number); return [new Date(y, m - 1, d).getTime(), new Date(y, m - 1, d + 1).getTime() - 1]; }
  async function dayRecords(db, dk, a) {
    a = a || ACC;
    const [t0, t1] = dayRange(dk), q = IDBKeyRange.bound([a, t0], [a, t1]);
    return { m: await core.getAll(db, 'scm', q, 'at'), s: await core.getAll(db, 'scs', q, 'at'), mem: await core.getAll(db, 'scmem', IDBKeyRange.bound([a, t0], [a, t1, []])) };
  }
  async function load(db) {
    const acc = await core.getOne(db, 'scacc', ACC);
    if (!acc) return null;
    const agg = (await core.kvGet(db, 'scagg|' + ACC)) || null;
    if (agg) for (const k of ['P', 'convs', 'renamed', 'alias']) core.bare(agg[k]); // rangés par pseudo
    return { acc, agg };
  }
  const loadCorpus = db => core.kvGet(db, 'sccorpus|' + ACC);
  async function stale(db) { if (!(await core.getOne(db, 'scacc', ACC))) return false; return ((await core.kvGet(db, 'scaggv|' + ACC)) || 0) < AGG_V; }

  // Moments datés pour « Ce jour-là » : journées d'échanges, Souvenirs du jour, amitiés nées ce jour-là
  function otdItems(agg, mode) {
    const out = [];
    if (!agg) return out;
    const noon = k => Math.floor(new Date(k + 'T12:00:00').getTime() / 1000);
    const B = agg.B && agg.B[mode || 'all'];
    if (B) for (const [dk, v] of Object.entries(B.days)) out.push({ ts: noon(dk), dk, k: 'day', n: v[0], sent: v[1], recv: v[2], u: v[3], un: v[4] });
    if (agg.mem) for (const [dk, v] of Object.entries(agg.mem.days)) out.push({ ts: noon(dk), dk, k: 'mem', n: v });
    if (agg.friends) for (const f of agg.friends.list) if (f[2]) out.push({ ts: Math.floor(f[2] / 1000), dk: dkOf(f[2]), k: 'ami', u: f[0], name: f[1], src: f[3] });
    return out;
  }

  /* ---------- Anecdotes Snapchat ----------
   * Uniquement des chiffres déjà calculés. Chaque anecdote : humeur du petit miroir, texte, noms à flouter (hide),
   * et sa source (fiche d'un ami, journée, rubrique d'Activité, liste). Sans la donnée, pas d'anecdote. */
  function anecdotes(agg, mode) {
    const F = [], add = (id, mood, text, hide, src) => F.push({ id, mood, text, hide: (hide || []).filter(Boolean), src: src || null });
    if (!agg || !agg.B) return F;
    mode = mode || 'all';
    const B = agg.B[mode], nf = x => core.NF0.format(Math.round(x || 0)), snaps = mode === 'snaps', msgs = mode === 'msgs';
    const what = snaps ? $t('snaps') : msgs ? $t('messages') : $t('snaps et messages');
    const fdl = tm => core.fdl(tm / 1000);
    if (B && B.ranks[0] && B.ranks[0][2] >= 5) { const r = B.ranks[0]; add('ami1', 'fier', $t`Ton n° 1 sur Snapchat${snaps ? ' (snaps)' : msgs ? ' (messages)' : ''} : ${r[1]}, ${nf(r[2])} ${what} échangés.`, [r[1]], { person: r[0] }); }
    const sr = agg.series && agg.series[0];
    const live = sr && sr[5] && sr[5] >= sr[2]; // le record est la série en cours : dit une fois
    if (sr && sr[2] >= 3) add('serie-ami', 'fier', live ? `${$t`Ta plus longue série d'échanges : ${nf(sr[2])} jours de suite avec ${sr[1]}, depuis le ${core.fdk(sr[3])}, toujours en cours à ton dernier export.`}${core.quipLine('serie', { n: sr[2] })}` : `${$t`Ta plus longue série d'échanges : ${nf(sr[2])} jours de suite avec ${sr[1]}, du ${core.fdk(sr[3])} au ${core.fdk(sr[4])}.`}${core.quipLine('serie', { n: sr[2] })}`, [sr[1]], { person: sr[0] });
    const cur = (agg.series || []).filter(f => f[5] >= 3 && !(live && f === sr)).sort((x, y) => y[5] - x[5])[0];
    if (cur) add('serie-cours', 'content', $t`Série en cours à la date de ton dernier export : ${nf(cur[5])} jours d'échanges de suite avec ${cur[1]}.`, [cur[1]], { person: cur[0] });
    const nb = agg.balance && agg.balance.noBack;
    if (!msgs && nb && nb[0]) add('sans-retour', 'pensif', $t`${nb[0][1]} a reçu ${nf(nb[0][2])} snaps de toi sans t'en renvoyer un seul${nb.length > 1 ? ` ${$t`; ${pl(nb.length - 1, 'autre', 'autres')} dans ce cas`}` : ''}, sur la période de tes exports.`, [nb[0][1]], { list: 'noBack' });
    const s = agg.snaps;
    if (!msgs && s && s.sentI + s.sentV >= 10) add('photo-video', 'content', $t`${nf((100 * s.sentI) / (s.sentI + s.sentV))} % de tes snaps envoyés sont des photos, ${nf((100 * s.sentV) / (s.sentI + s.sentV))} % des vidéos.`, [], { tab: 'snaps' });
    if (B && B.bestDay && B.bestDay.n >= 10) add('journee', 'surpris', `${$t`Le ${core.fdk(B.bestDay.dk)}, ${nf(B.bestDay.n)} ${what} en une seule journée${B.bestDay.u ? $t`, surtout avec ${(agg.P[B.bestDay.u] || {}).name || B.bestDay.u}` : ''}. Ton record.`}${core.quipLine('rafale', { n: B.bestDay.n, quoi: what })}`, [B.bestDay.u && ((agg.P[B.bestDay.u] || {}).name || B.bestDay.u)], { day: B.bestDay.dk });
    if (B && B.night >= 5 && B.n) add('nuit', 'nuit', `${$t`${nf(B.night)} ${what} entre minuit et 5 h, soit ${nf((100 * B.night) / B.n)} % du total.`}${core.quipLine('nuit', { n: B.night, tot: B.n, quoi: what })}${B.nightTop ? ` ${$t`Ton complice de nuit : ${B.nightTop[1]}.`}` : ''}`, [B.nightTop && B.nightTop[1]], B.nightTop ? { person: B.nightTop[0] } : { tab: 'horloge' });
    if (B && B.streak && B.streak.n >= 5) add('serie', 'fier', $t`${nf(B.streak.n)} jours de suite avec au moins un ${snaps ? $t('snap') : msgs ? $t('message') : $t('snap ou message')}, du ${core.fdk(B.streak.from)} au ${core.fdk(B.streak.to)}.`, [], { day: B.streak.from });
    const Fr = agg.friends;
    if (Fr && Fr.oldest[0] && Fr.oldest[0][2]) { const o = Fr.oldest[0]; add('ancien-ami', 'nostalgique', $t`Ton plus ancien ami Snapchat : ${o[1]}, ajouté le ${fdl(o[2])}.`, [o[1]], { person: o[0] }); }
    if (Fr && Fr.n >= 5 && Fr.bySrc[0]) add('source', 'pensif', $t`Ta façon la plus fréquente de te faire des amis sur Snapchat : « ${LG.$x(Fr.bySrc[0][0])} », pour ${nf((100 * Fr.bySrc[0][1]) / Fr.n)} % d'entre eux.`, [], { tab: 'amis' });
    if (Fr && Fr.silent.length >= 3 && agg.B.all.n) add('silencieux', 'pensif', $t`${nf(Fr.silent.length)} de tes ${nf(Fr.n)} amis n'apparaissent dans aucun snap ni message de tes exports.`, [], { list: 'silent' });
    const H = Fr && Fr.hist && Fr.hist[Fr.hist.length - 1];
    if (H && (H.plus.length || H.minus.length)) add('amis-bouge', 'surpris', $t`Entre le ${core.fdk(H.from)} et le ${core.fdk(H.to)} : ${pl(H.plus.length, 'ami', 'amis')} en plus, ${nf(H.minus.length)} en moins.`, [], { list: 'hist' });
    const Mm = agg.mem;
    if (Mm && Mm.n >= 3) add('souvenirs', 'content', $t`${nf(Mm.n)} Souvenirs enregistrés depuis le ${fdl(Mm.first)}, dont ${pl(Mm.vid, 'vidéo', 'vidéos')}.`, [], { tab: 'souvenirs' });
    if (Mm && Mm.far[0] && Mm.far[0][3] >= 20) add('loin', 'surpris', $t`Ton Souvenir le plus lointain a été pris à ${nf(Mm.far[0][3])} km de ton lieu habituel, le ${fdl(Mm.far[0][4])}.`, [], { tab: 'lieux' });
    if (Mm && Mm.bestDay && Mm.bestDay.n >= 5) add('souvenirs-jour', 'surpris', $t`Le ${core.fdk(Mm.bestDay.dk)}, ${nf(Mm.bestDay.n)} Souvenirs enregistrés en une seule journée.`, [], { day: Mm.bestDay.dk });
    if (Mm && Mm.nTrips >= 2) add('escapades', 'fier', $t`${nf(Mm.nTrips)} escapades à plus de 50 km de ton lieu habituel, d'après tes Souvenirs.`, [], { tab: 'lieux' });
    const G = agg.msgs;
    if (!snaps && G && (G.fam.N || 0) >= 3) add('vocaux', 'content', $t`${nf(G.fam.N)} notes vocales échangées, dont ${nf(G.famMe.N || 0)} de toi.`, [], { tab: 'messages' });
    if (!snaps && G && G.saved >= 5) add('enregistres', 'nostalgique', $t`${nf(G.saved)} messages enregistrés dans tes discussions : gardés au lieu de disparaître.`, [], { tab: 'messages' });
    if (!snaps && G && G.shots[0] && G.shots[0][2] >= 2) add('captures', 'surpris', $t`${G.shots[0][1]} a fait ${nf(G.shots[0][2])} captures d'écran de vos discussions.`, [G.shots[0][1]], { person: G.shots[0][0] });
    const g0 = agg.groups && agg.groups[0];
    if (!snaps && g0 && g0[2] >= 10) add('groupe', 'rieur', $t`Ton groupe le plus bavard : « ${g0[1] || $t('sans nom')} », ${nf(g0[2])} messages, dont ${nf(g0[3])} de toi.`, [g0[1]], { group: g0[0] });
    if (!snaps && G && G.words[0] && G.words[0][1] >= 3) add('mot', 'content', $t`Ton mot fétiche sur Snapchat : « ${G.words[0][0]} », écrit ${nf(G.words[0][1])} fois.`, [G.words[0][0]], { search: G.words[0][0] });
    if (!snaps && G && G.emos[0] && G.emos[0][1] >= 3) add('emoji', 'rieur', $t`Ton émoji fétiche sur Snapchat : ${G.emos[0][0]}, envoyé ${nf(G.emos[0][1])} fois.`, [], { tab: 'messages' });
    if (B && B.heat) { let pi = 0; B.heat.forEach((v, i) => { if (v > B.heat[pi]) pi = i; }); if (B.heat[pi] >= 5) add('heure', 'content', $t`Ton heure de pointe sur Snapchat : le ${core.DAYS_FR[Math.floor(pi / 24)]} vers ${pi % 24} h.`, [], { tab: 'horloge' }); }
    if (agg.created) { const y = (Date.now() - agg.created) / (365.25 * DAY); if (y >= 1) add('anciennete', 'nostalgique', $t`Sur Snapchat depuis le ${fdl(agg.created)} : ${pl(Math.floor(y), 'an', 'ans')}.`, [], { tab: 'profil' }); }
    if (agg.profile && agg.profile.score != null && agg.profile.score > 0) add('score', 'fier', $t`Ton Score Snap d'après ton dernier export : ${nf(agg.profile.score)}.`, [], { tab: 'profil' });
    return F;
  }

  // Socle commun pour croiser les plateformes (voir engine.js) : activité par mois et par jour, et les vraies personnes
  function activity(agg) {
    const B = agg && agg.B && agg.B.all;
    if (!B) return { unit: $t('snaps et messages'), months: {}, days: {} };
    const days = {};
    for (const [k, v] of Object.entries(B.days || {})) days[k] = v[0];
    return { unit: $t('snaps et messages'), months: Object.assign({}, B.months), days };
  }
  function people(agg) {
    return Object.entries((agg && agg.P) || {}).map(([u, p]) => ({ id: u, name: p.name || u, n: p.sS + p.sR + p.mS + p.mR, first: p.first, last: p.last })).sort((x, y) => y.n - x.n);
  }
  // Bilan en image (5.2.1, voir engine.js) : des nombres et des dates, jamais un ami. Les snaps envoyés n'y sont pas :
  // Snapchat n'en exporte presque aucun, le nombre serait faux.
  function cardRows(agg) {
    const B = (agg && agg.B) || {};
    const by = (b, i) => { const m = {}; for (const [dk, v] of Object.entries((b && b.days) || {})) if (v[i]) { const k = dk.slice(0, 7); m[k] = (m[k] || 0) + v[i]; } return m; };
    const row = (k, one, many, b, i) => ({ k, one, many, months: by(b, i), first: (b && b.first) || 0, last: (b && b.last) || 0 });
    return [row('snapR', $k('snap reçu'), $k('snaps reçus'), B.snaps, 2), row('msgS', $k('message envoyé'), $k('messages envoyés'), B.msgs, 1), row('msgR', $k('message reçu'), $k('messages reçus'), B.msgs, 2)];
  }

  return {
    id: 'snapchat', label: 'Snapchat', short: 'Snapchat', VERSION, AGG_V, ACC, stores: STORES,
    rebuiltKv: /^(scagg|sccorpus)\|/, aggvKv: /^scaggv\|/, accStore: 'scacc', vol: { scm: [$k('message'), $k('messages')], scs: [$k('snap'), $k('snaps')], scmem: [$k('Souvenir'), $k('Souvenirs')] }, wants: (e, z) => { const c = z.single ? classifySingle(z.name, z.head) : classify(e.name); return !!c && c.kind !== 'html' && c.kind !== 'other'; }, detect, importArchives, aggregateAll, task,
    api: {
      VERSION, AGG_V, ACC, fld, snapTime, numTime, whenOf, msgFam, isMsgFam, FAM_FR, classify, classifySingle, readFriends, readProfile, scoreNum, fixLegacyScore, srcLabel, latLon,
      convRec, memRec, newRead, mergeMsgs, buildAgg, buildCorpus, runs, day4, ALIAS_WIN, setAlias, otdItems, anecdotes, activity, people, cardRows, convRecords, dayRecords, load, loadCorpus, stale, dkOf, ymOf, KM,
    },
  };
}
// Inscription du module (lu par l'interface, qui le passe au moteur et au fil d'arrière-plan)
if (typeof self !== 'undefined') (self.MIROIR_MODULES = self.MIROIR_MODULES || []).push(snapchatEngine);
