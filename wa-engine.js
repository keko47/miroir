/* Miroir 5.7.1 — module WhatsApp (moteur).
 * Branché sur le cœur par engineMain([…, whatsappEngine]) : la page comme le fil d'arrière-plan le reçoivent.
 * Lit les discussions exportées une par une depuis WhatsApp : le .txt seul, ou le ZIP qui l'accompagne de ses médias.
 *
 * Règles de lecture :
 *  - D'un ZIP, seul le texte de la discussion est ouvert. Photos, vidéos, vocaux et documents ne sont ni décompressés ni gardés : le sommaire
 *    du ZIP suffit à les compter et à les peser. Un ZIP de plusieurs Go ne coûte donc que la taille de son texte.
 *  - Le texte est lu en flux. Une ligne datée ouvre un message ; toute autre ligne continue le précédent. Le style des dates (crochets ou tiret,
 *    secondes, AM/PM) est celui du fichier entier : une date recopiée dans un message n'en ouvre pas un autre.
 *  - Jour puis mois, ou l'inverse : tranché par les dates elles-mêmes (un 13 ne peut pas être un mois), puis par leur ordre. Sinon, le doute est dit.
 *  - Marques de WhatsApp (médias omis, pièces jointes, messages supprimés ou modifiés, appels, vie du groupe) : reconnues, comptées à part,
 *    jamais prises pour des mots écrits par quelqu'un.
 *  - Jamais gardés : noms de fichiers joints, positions partagées ou liens de carte, fiches de contact, options d'un sondage. D'un lien, seul le site reste.
 * Fusion : l'export ne numérote rien et ne date qu'à la minute (Android) ou à la seconde (iPhone). Les messages déjà connus sont donc reconnus
 * minute par minute, par leur contenu et leur place, jamais par le nom de l'expéditeur seul : un contact renommé, un média d'abord omis, un message
 * modifié ou supprimé depuis ne comptent pas deux fois. WhatsApp coupe les longues discussions : ce qu'un nouvel export n'a plus reste en base. */
function whatsappEngine(core) {
  'use strict';
  const VERSION = '5.7.1';
  const ACC = 'wa', ALL = '*'; // un seul WhatsApp par appareil (le champ « a » garde la porte ouverte à plusieurs) ; « * » : toutes les discussions
  const AGG_V = 1; // version des statistiques WhatsApp : plus ancienne → recalcul local au lancement
  const okName = v => typeof v === 'string' && v.length <= 400;
  const STORES = {
    wam: { keyPath: ['a', 'c', 'tm', 'o'], idx: [['at', ['a', 'tm']]], types: { f: okName, k: 's', x: 's', l: 's', e: 'n', u: 'n', v: 'n', z: 'n' }, def: { f: '', k: 'autre' } }, // messages
    wac: { keyPath: ['a', 'c'], types: { t: okName, me: okName, g: 'n', p: 'a', first: 'n', last: 'n', med: 'o' }, def: { t: '', me: '', g: 0 } },                             // discussions : nom, toi, participants
    waacc: { keyPath: 'u', types: { me: 'a', imports: 'a' } },                                                                                                      // tes noms et l'historique des imports
  };
  const { h53, pathKey, nameExact, nameKey, LG, $t, $k, pl, word } = core;
  const pad = x => String(x).padStart(2, '0'), cmpS = (x, y) => (x < y ? -1 : x > y ? 1 : 0);
  const dkOf = tm => { const d = new Date(tm); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
  const list = v => (Array.isArray(v) ? v : []);
  const MIN = 60000, HOUR = 3600000, DAY = 86400000, SIL = 8 * HOUR; // au-delà de huit heures sans un mot, le message suivant relance la discussion
  const minOf = tm => Math.floor(tm / MIN);
  const BORN = Date.UTC(2009, 0, 1); // WhatsApp n'existait pas avant

  /* ---------- Caractères invisibles ----------
   * WhatsApp sème des marques de sens d'écriture (devant les pièces jointes, autour des mentions, en tête de ligne) et des espaces insécables. Le
   * liant des émojis composés (U+200D) n'en fait pas partie : le retirer couperait une famille en morceaux. */
  const INV_SET = '\\u200b\\u200e\\u200f\\u202a-\\u202e\\u2060-\\u2064\\u2066-\\u2069\\ufeff';
  const INV = new RegExp(`[${INV_SET}]`, 'g'), INV_HEAD = new RegExp(`^[\\s${INV_SET}]+`), MARKED = new RegExp(`^\\s*[\\u200e\\u200f]`);
  const bare = s => String(s || '').replace(INV, '');
  const flat = s => bare(s).replace(/[\u00a0\u202f\u2007\u2009]/g, ' ');

  /* ---------- Une ligne datée ----------
   * « 12/03/2024, 14:05 - Léa: … », « 12/03/2024 à 14:05 - … », « 3/12/24, 2:05 PM - … » (Android), « [12/03/2024 14:05:33] Léa: … » (iPhone),
   * « 2024-03-12 », « 12.03.24 », « 14 h 05 »… Rend le style du fichier avec ses nombres, encore sans savoir lequel est le mois. */
  const HEAD = /^(\[)?(\d{1,4})([/.-])\s?(\d{1,2})\3\s?(\d{1,4})\.?,?(?:\s(?:à|at|um|às|alle|kl\.?|a\slas))?\s{1,2}(\d{1,2})(?::|\.|\s?h\s?)(\d{2})(?:(?::|\.|\s?min\s?)(\d{2})(?:\s?s)?)?(?:\s?([ap])\.?\s?m\.?)?(\](?:\s|$)|\s[-–—]\s)/i;
  function headOf(line) {
    const l = line.replace(INV_HEAD, ''), c = l.charCodeAt(0);
    if (c !== 91 && !(c >= 48 && c <= 57)) return null;
    const m = HEAD.exec(l);
    if (!m || !!m[1] !== (m[10][0] === ']') || m[2].length === 3 || m[5].length === 3 || m[2].length + m[5].length > 6) return null;
    return { st: (m[1] || '-') + m[3] + (m[8] ? 's' : '') + (m[9] ? 'a' : ''), a: +m[2], b: +m[4], c: +m[5], y4: m[2].length === 4, h: +m[6], mi: +m[7], s: +(m[8] || 0), ap: (m[9] || '').toLowerCase(), z: /^\d\D/.test(m[2] + m[3]) || m[4].length === 1, body: l.slice(m[0].length) };
  }
  // Début de fichier → nombre de lignes datées, pour reconnaître une discussion quel que soit le nom du fichier
  function headLines(text) {
    let k = 0;
    for (const l of String(text || '').replace(/\u0000/g, '').slice(0, 65536).split('\n').slice(0, 400)) if (l.length < 5000 && headOf(l)) k++;
    return k;
  }

  /* ---------- Reconnaissance d'un fichier ---------- */
  const NAMED = /whats[\s_+-]?app/, CHAT = /(^|\/)_chat\.txt$/;
  const TITLES = [/^(?:discussion|conversation|chat)[\s_+]whats[\s_]?app[\s_+](?:avec|with|-)[\s_+](.+)$/i, /^whats[\s_]?app[\s_+](?:chat|discussion|conversation)[\s_+](?:with|avec|-)[\s_+](.+)$/i, /^whats[\s_]?app[\s-]*chat\s(?:mit|con|com)\s(.+)$/i, /^(?:chat de|conversa do)\swhatsapp\s(?:con|com)\s(.+)$/i];
  // « Discussion WhatsApp avec Léa (1).txt » → « Léa ». Un nom de fichier sans espaces (téléchargement) les retrouve
  function titleOf(name) {
    const base = flat(String(name || '').split('/').pop().slice(-400).normalize('NFC')) /* un nom de fichier piégé peut faire 65 000 lettres */.replace(/\.(?:txt|zip)$/i, '').replace(/\s*\(\d{1,3}\)$/, '').trim();
    for (const re of TITLES) { const m = re.exec(base); if (m) return nameExact(/\s/.test(base) ? m[1] : m[1].replace(/[_+]/g, ' ')).slice(0, 200); }
    return '';
  }
  // Les fichiers de discussion d'un ZIP (un seul en général) ; le reste, ce sont ses médias. Un document .txt envoyé dans la discussion n'en est pas une
  function chatsOf(z) {
    if (z.waChats) return z.waChats;
    let L = [];
    if (z.single) L = /\.txt$/i.test(z.name) || headLines(z.head) > 1 ? z.entries.slice(0, 1) : [];
    else {
      const T = z.entries.filter(e => /\.txt$/i.test(e.name) && e.name.split('/').length <= 3 && !/(^|\/)(?:__macosx|\.)/i.test(e.name));
      L = T.filter(e => CHAT.test(pathKey(e.name)));
      if (!L.length) L = T.filter(e => NAMED.test(pathKey(e.name.split('/').pop())));
      if (!L.length) { const stem = pathKey(z.name).replace(/\.zip$/, ''); L = T.filter(e => pathKey(e.name.split('/').pop()).replace(/\.txt$/, '') === stem && NAMED.test(stem)); }
      if (!L.length && headLines(z.head) > 1 && z.headOf) L = T.filter(e => e.name === z.headOf);
    }
    L = L.slice(0, 200);
    if (L.length || z.head) z.waChats = L; // sinon, le début du texte n'a pas encore été lu
    return L;
  }
  function detect(z) {
    if (z.single) { const k = headLines(z.head); return k > 1 || (k && NAMED.test(pathKey(z.name))) ? 60 : /\.txt$/i.test(z.name) && titleOf(z.name) ? 30 : 0; }
    // Un ZIP qui contient aussi des JSON est sans doute l'archive d'une autre plateforme : celle-ci passe devant si elle s'y reconnaît
    return !chatsOf(z).length ? 0 : z.entries.some(e => /\.json$/i.test(e.name)) ? 1 : 60;
  }
  const wants = (e, z) => chatsOf(z).includes(e);

  /* ---------- Pièces jointes ---------- */
  const KIND_FR = LG.keep(() => ({ __proto__: null, texte: $t('messages écrits'), photo: $t('photos'), video: $t('vidéos'), vocal: $t('messages vocaux'), audio: $t('fichiers audio'), sticker: $t('autocollants'), gif: $t('GIF'), doc: $t('documents'), contact: $t('fiches de contact'), lien: $t('liens'), lieu: $t('positions partagées'), sondage: $t('sondages'), appel: $t('appels'), omis: $t('médias omis'), retire: $t('messages supprimés'), autre: $t('autres') }));
  const MEDIA = ['photo', 'video', 'vocal', 'audio', 'sticker', 'gif', 'doc', 'contact', 'omis'], isMedia = k => MEDIA.includes(k);
  const PREFIX = { img: 'photo', vid: 'video', ptt: 'vocal', aud: 'audio', doc: 'doc', stk: 'sticker', gif: 'gif', ptv: 'video' }, IOS = { photo: 'photo', video: 'video', audio: 'vocal', sticker: 'sticker', gif: 'gif' };
  const EXT = { jpg: 'photo', jpeg: 'photo', png: 'photo', heic: 'photo', heif: 'photo', avif: 'photo', bmp: 'photo', webp: 'sticker', mp4: 'video', mov: 'video', '3gp': 'video', mkv: 'video', webm: 'video', avi: 'video', opus: 'vocal', ogg: 'vocal', m4a: 'audio', aac: 'audio', mp3: 'audio', wav: 'audio', amr: 'audio', flac: 'audio', gif: 'gif', vcf: 'contact' };
  // « IMG-20240312-WA0001.jpg », « 00000012-PHOTO-2024-03-12-14-05-33.jpg », « Facture.pdf » → son genre. Le nom n'est pas gardé
  function fileKind(name) {
    const s = bare(name).split('/').pop().trim(), m = /^([a-z]{3})-\d{8}-wa\d+/i.exec(s), i = /^\d{4,10}-([a-z]+)-\d{4}-\d\d-\d\d/i.exec(s), x = /\.([a-z0-9]{1,8})$/i.exec(s);
    return (m && PREFIX[m[1].toLowerCase()]) || (i && IOS[i[1].toLowerCase()]) || (x && EXT[x[1].toLowerCase()]) || 'doc';
  }
  const WHAT = [[/sticker|autocollant/, 'sticker'], [/gif/, 'gif'], [/vocal|voice/, 'vocal'], [/vid[eé]o/, 'video'], [/image|photo/, 'photo'], [/audio/, 'vocal'], [/document/, 'doc'], [/contact/, 'contact']];
  const wordKind = s => { const t = s.toLowerCase(), w = WHAT.find(([re]) => re.test(t)); return w ? w[1] : 'omis'; };

  /* ---------- Textes écrits par WhatsApp, pas par une personne ---------- */
  const OUT = '(?:omise?s?|omitted|absente?s?|manquante?s?|retirée?s?|exclue?s?|non incluse?s?|not included)';
  const EDITED = /\s*<(?:ce message a été modifié|this message was edited)\.?>\s*$/i;
  const GONE = /^(?:(vous avez supprimé ce message|you deleted this message(?: as admin)?|tu as supprimé ce message)|ce message a été supprimé(?: par .{1,80})?|this message was deleted(?: by .{1,80})?|message supprimé|deleted message)\.?$/i;
  const JOINED = /^(.{1,300}?)\s?\((?:fichier joint|pi[eè]ce jointe|fichier attach[ée]|file attached)\)$/i, TAGGED = /^(.{0,300}?)\s*<(?:pi[eè]ce jointe|fichier joint|attached|attachment)\s?:\s?([^<>\n]{1,300})>\s*(.*)$/i;
  const OMIT_TAG = new RegExp(`^<([^<>\\n]{3,60}?)\\s${OUT}>$`, 'i'), OMIT_IOS = new RegExp(`^(image|photo|vid[eé]o|audio|sticker|autocollant|gif|document|fiche contact|fiche de contact|carte de contact|contact(?: card)?|message vidéo|note vidéo|video (?:note|message)|message vocal|voice message)\\s${OUT}$`, 'i'), OMIT_DOC = new RegExp(`^(.{1,300}?)\\s*(document)\\s${OUT}$`, 'i');
  const ONCE = /^<?(?:view once (photo|video|voice message)|(photo|vidéo|message vocal) (?:à|en) (?:vue|affichage) unique)[^<>\n]{0,20}>?$/i;
  const CALL = /^(?:appel (?:vocal|vidéo|audio)|(?:missed |silenced )?(?:group )?(?:voice|video) (?:call|chat)|vous avez manqué un appel (?:vocal|vidéo)|you missed a (?:voice|video) call)(?: (?:de|en) groupe)?(?: manqué| silencieux| refusé)?(?:\s?[,.·•]\s?.{1,40}|\s(?:à|at)\s\d{1,2}[:h]\d\d.{0,3})?\.?$/i, MISSED = /manqu|missed|silenc|aucune réponse|sans réponse|no answer|refus|declined/i;
  const PLACE = /^(?:localisation|position|emplacement|lieu|location)\s?:\s?https?:\/\/\S+$/i, LIVE = /^(?:(?:position|localisation) en direct partagée|live location shared|(?:position|localisation) en temps réel partagée)$/i;
  const POLL = /^(?:sondage|poll)\s?:/i, CHOICE = /^option\s?:/i;
  const WAIT = /^(?:en attente de ce message|waiting for this message)\b/i;
  // Vie de la discussion, sans expéditeur devant : jamais un message, même si un deux-points s'y cache (« … le nom du groupe de "A: B" »)
  const LIFE = /^(?:les messages et (?:les )?appels|messages and calls|les messages envoyés|messages (?:to|you send)|vous avez (?:bloqué|débloqué|ajouté|créé|changé|modifié|rejoint|quitté|retiré|supprimé|activé|désactivé|épinglé|été)|vous (?:êtes|n[’']êtes)|you(?:[’']re| are| were| blocked| unblocked| added| created| changed| joined| left| removed| turned| pinned| can now)\b|cette discussion|ce (?:compte|contact|groupe)|this (?:chat|business|account|group)|votre code de sécurité|your security code)/i;
  const QUOTED = /(?:^|\s)(?:a changé|a modifié|avez changé|avez modifié|a créé|avez créé|a renommé|changed|created|renamed)\s[^:]*["“«][^"”»]*$/i;
  const CROWD = /(?<!\p{L})(?:groupe|group|communauté|community|a ajouté|avez ajouté|a été ajoutée?|a quitté|a retiré|a rejoint|added|joined|removed|left)(?!\p{L})/iu;
  const NAMING = /\b(?:groupe|group)\b[^"“«]{0,40}["“«]\s?([^"”»]{1,120}?)\s?["”»]\s*\.?$/i;

  const URL_RE = /\bhttps?:\/\/[^\s]+|\bwww\.[^\s]+/gi, URL_ONLY = /^(?:https?:\/\/|www\.)\S+$/i;
  const hostOf = u => { const m = /^(?:https?:\/\/)?(?:[^@/?#]*@)?(?:www\.|m\.|mobile\.)?([a-z0-9.-]{1,120})/i.exec(u); return m ? m[1].toLowerCase() : ''; };
  const MAPS = /^(?:https?:\/\/)?(?:www\.)?(?:maps\.app\.goo\.gl|goo\.gl\/maps|maps\.google\.|google\.[a-z.]{2,6}\/maps|bing\.com\/maps|maps\.apple\.com|(?:ul\.)?waze\.com|openstreetmap\.org)/i;
  const scrub = x => (/https?:|www\./i.test(x) ? x.replace(URL_RE, u => (MAPS.test(u) ? '[position]' : u)) : x);
  // Mots d'un message : tout ce que des espaces séparent et qui porte une lettre ou un chiffre. « j'ai » et « 12/03 » en valent un, un émoji ou un lien aucun
  const countWords = x => { let k = 0; for (const w of x.replace(URL_RE, ' ').split(/\s+/)) if (/[\p{L}\p{N}]/u.test(w)) k++; return k; };

  /* Corps d'un message → { k: genre, x: texte écrit, l: site d'un lien, e: modifié, v: appel manqué, z: média absent de l'export, own: supprimé par toi }.
   * ios : fichier d'iPhone, où WhatsApp marque d'un caractère invisible tout ce qu'il écrit lui-même. who : y a-t-il un expéditeur devant */
  function readBody(raw, ios, who) {
    const r = { k: 'texte' }, marked = MARKED.test(raw);
    let s = flat(raw).split('\n').map(l => l.trimEnd()).join('\n').trim();
    const ed = EDITED.exec(s.slice(-80)); // cherché dans la fin seulement : 60 000 espaces dans un message figeraient l'import
    if (ed) { r.e = 1; s = s.slice(0, s.length - ed[0].length).trimEnd(); }
    const nl = s.indexOf('\n'), one = nl < 0 ? s : s.slice(0, nl).trim(), rest = nl < 0 ? '' : s.slice(nl + 1).trim(), legend = t => { t = scrub(t); if (t) r.x = t; return r; };
    if (!s) { r.k = 'autre'; return r; }
    let m = GONE.exec(s);
    if (m) { r.k = 'retire'; r.u = 1; if (m[1]) r.own = 1; delete r.e; return r; }
    if ((m = JOINED.exec(one))) { r.k = fileKind(m[1]); return legend(r.k === 'doc' || r.k === 'contact' ? sameFile(rest, m[1]) : rest); }
    if (one.includes('<') && (m = TAGGED.exec(one))) { r.k = fileKind(m[2]); const near = [m[1], m[3], rest].map(t => t.trim()).filter(Boolean).join('\n'); return legend(r.k === 'doc' || r.k === 'contact' ? sameFile(near, m[2]) : near); }
    if ((m = OMIT_TAG.exec(one))) { r.k = wordKind(m[1]); r.z = 1; return legend(rest); }
    if (one === 'null' && !ios) { r.k = 'omis'; r.z = 1; return legend(rest); } // ce qu'Android écrit à la place d'une photo à vue unique
    if ((m = ONCE.exec(one))) { r.k = wordKind(m[1] || m[2]); r.z = 1; return r; }
    if (ios && (m = OMIT_IOS.exec(one))) { r.k = wordKind(m[1]); r.z = 1; return legend(rest); }
    if (ios && (m = OMIT_DOC.exec(one)) && /•|\.[a-z0-9]{2,5}\b/i.test(m[1])) { r.k = 'doc'; r.z = 1; return legend(rest); }
    if (CALL.test(s) && (marked || !who || /manqu|missed|\d/i.test(s))) { r.k = 'appel'; if (MISSED.test(s)) r.v = 1; return r; }
    if (PLACE.test(one) || LIVE.test(one) || (URL_ONLY.test(s) && MAPS.test(s))) { r.k = 'lieu'; return r; }
    if (POLL.test(s) && nl >= 0) { const Q = s.slice(s.indexOf(':') + 1, 5000).split('\n').map(l => l.trim()).filter(Boolean), i = Q.findIndex(l => CHOICE.test(l)); if (i >= 0) { r.k = 'sondage'; return legend(Q.slice(0, i).join('\n')); } } // la question ; ni les choix, ni les votes
    if (WAIT.test(s)) { r.k = 'autre'; return r; }
    if (URL_ONLY.test(s)) { r.k = 'lien'; r.l = hostOf(s); return r; }
    // iPhone : un texte marqué qui n'est rien de connu est une phrase de WhatsApp. Un numéro ou un lien collé porte parfois la même marque : il reste un message
    if (ios && marked && !/^[+\d(][\d\s().+-]{4,}$/.test(s)) { r.k = 'systeme'; r.x = s.slice(0, 400); return r; }
    r.x = scrub(s);
    return r;
  }
  // Sous un document, WhatsApp répète souvent son nom : ce n'est pas une légende
  function sameFile(t, name) {
    const stem = n => pathKey(n).replace(/\.[a-z0-9]{1,8}$/, '').replace(/^\d{4,10}-/, '').replace(/[^a-z0-9]+/g, '');
    return t.split('\n').map(l => l.trim()).filter(l => l && !/^[^\n]{1,300}\.[a-z0-9]{2,5}$/i.test(l) && !/•\s?\d+\s?pages?/i.test(l) && (!stem(l) || stem(l) !== stem(name))).join('\n');
  }

  /* ---------- Lecture du fichier ---------- */
  const CUT = 100000; // longueur d'un message au-delà de laquelle il n'en est plus un (WhatsApp en admet 65 536)
  function reader() {
    const E = [], N = new Map(); // lignes datées, dans l'ordre du fichier ; nombre de lignes de chaque style
    let rest = '', cur = null, lost = 0, seen = 0, bad = 0;
    const line = l => {
      if (l.endsWith('\r')) l = l.slice(0, -1);
      if (l.includes('\ufffd')) bad++;
      const h = headOf(l.length > 400 ? l.slice(0, 400) : l);
      if (h) { if (l.length > 400) h.body = l.replace(INV_HEAD, '').slice(l.slice(0, 400).replace(INV_HEAD, '').length - h.body.length); h.raw = l; N.set(h.st, (N.get(h.st) || 0) + 1); E.push(h); cur = h; seen++; }
      else if (cur) { if (cur.body.length < CUT) cur.body += '\n' + l; }
      else if (l.trim()) lost++;
    };
    return {
      push(t) { const L = (rest + t).split('\n'); rest = L.pop(); if (rest.length > 4 * CUT) { line(rest); rest = ''; } for (const l of L) line(l); },
      end() { rest = rest.replace(/\ufffd+$/, ''); /* dernière lettre coupée en deux */ if (rest) line(rest); rest = ''; return { E, N, lost, seen, bad }; },
    };
  }
  /* Un seul style par fichier : le plus fréquent. Une ligne datée d'un autre style est un morceau de discussion collé dans un message, et
   * retourne dans celui-ci. Sauf si elles sont nombreuses : deux exports mis bout à bout. */
  function oneStyle({ E, N }) {
    const L = [...N].sort((x, y) => y[1] - x[1]), top = L.length ? L[0][1] : 0, good = new Set(L.filter(([, k], i) => !i || (k >= 20 && k >= top * 0.1)).map(x => x[0])), out = [];
    for (const h of E) { if (good.has(h.st)) out.push(h); else if (out.length) { const p = out[out.length - 1]; if (p.body.length < CUT) p.body += '\n' + h.raw.trim() + (h.body.includes('\n') ? h.body.slice(h.body.indexOf('\n')) : ''); } }
    return out;
  }
  // Date d'une ligne sous une lecture donnée : ymd, dmy ou mdy ; 0 si elle est impossible
  function timeOf(h, order) {
    const [y, mo, d] = h.y4 ? [h.a, h.b, h.c] : order === 'mdy' ? [h.c, h.a, h.b] : [h.c, h.b, h.a], Y = y < 100 ? 2000 + y : y;
    if (h.ap && (h.h < 1 || h.h > 12)) return 0;
    const H = h.ap ? (h.h % 12) + (h.ap === 'p' ? 12 : 0) : h.h;
    if (mo < 1 || mo > 12 || d < 1 || d > 31 || H > 23 || h.mi > 59 || h.s > 59) return 0;
    const t = new Date(Y, mo - 1, d, H, h.mi, h.s);
    return t.getMonth() === mo - 1 && t.getDate() === d && t.getTime() >= BORN && t.getTime() < core.lastTs() * 1000 ? t.getTime() : 0;
  }
  // Jour ou mois d'abord ? { order, sure }. sure : faux si rien dans le fichier ne tranche et que la réponse change les dates
  function orderOf(E) {
    const L = E.filter(h => !h.y4);
    if (!L.length) return { order: 'ymd', sure: true };
    let a = 0, b = 0;
    for (const h of L) { if (h.a > 12) a++; if (h.b > 12) b++; }
    if (a || b) return { order: b > a ? 'mdy' : 'dmy', sure: true };
    if (L.every(h => h.a === h.b)) return { order: 'dmy', sure: true };
    // Une discussion s'écrit dans l'ordre du temps : la bonne lecture recule moins souvent, et ne va jamais dans l'avenir
    const back = o => { let p = 0, k = 0; for (const h of L) { const t = timeOf(h, o); if (!t) { k += 3; continue; } if (t < p) k++; p = t; } return k; }, D = back('dmy'), M = back('mdy');
    if (D !== M) return { order: M < D ? 'mdy' : 'dmy', sure: true };
    return { order: L.some(h => h.ap) && L.some(h => h.z) ? 'mdy' : 'dmy', sure: false };
  }
  // « Boulot: Marc: salut » : un nom de contact peut contenir un deux-points. Si tout ce qu'écrit « Boulot » commence par « Marc: », c'est son nom
  function twoPart(M, ios) {
    const by = new Map();
    for (const r of M) if (r.who) { const L = by.get(r.who); if (L) L.push(r); else by.set(r.who, [r]); }
    for (const [f, L] of by) {
      // iPhone : une phrase de WhatsApp suit la marque invisible, une seule ligne suffit alors à trancher (« Biarritz: on y va: ‎Vous avez créé… »)
      const m = /^([^\n:]{1,60}?): /.exec(flat(L[0].body)), head = m && (L.length > 2 || (ios && L.every(r => /^[^\n:]{1,60}?: [\u200e\u200f]/.test(r.body)))) && m[1] + ': ';
      if (head && L.every(r => flat(r.body).startsWith(head))) for (const r of L) { r.who = f + ': ' + m[1]; r.body = r.body.slice(r.body.indexOf(': ') + 2); }
    }
  }
  const AUTHOR = /^([^\n]{1,160}?)[ \u00a0\u202f]?:(?:[ \u00a0\u202f]|$|(?=\n))/;
  /* Fichier entier → { M: messages dans l'ordre, names: auteurs et leur nombre de messages, own: ceux qui ont « supprimé ce message », group, title
   * (dit par le fichier lui-même), order, sure, ios, undated, lost, bad } */
  function digest(R) {
    const E = oneStyle(R), { order, sure } = orderOf(E), ios = !!E.length && E[0].st[0] === '[', M = [], names = new Map(), own = new Set(), titles = new Map();
    let undated = 0, group = false, named = '';
    for (const h of E) {
      const tm = timeOf(h, order);
      if (!tm) { undated++; continue; }
      const m = AUTHOR.exec(h.body), who = m ? nameExact(bare(m[1])).slice(0, 200) : '', alone = !who || (!ios && (LIFE.test(flat(h.body.slice(0, 400))) || QUOTED.test(flat(m[1]))));
      // Le corps garde ses marques invisibles : elles disent ce que WhatsApp a écrit lui-même
      M.push(alone ? { tm, who: '', body: h.body } : { tm, who, body: h.body.slice(m[0].length) });
    }
    twoPart(M, ios);
    const out = [];
    for (const q of M) {
      let r = readBody(q.body, ios, !!q.who);
      if (!q.who && r.k !== 'appel') r = { k: 'systeme', x: flat(q.body).trim().slice(0, 400) };
      if (ios && r.k === 'texte' && LIFE.test(r.x || '') && /chiffrés de bout en bout|end-to-end encrypted/i.test(r.x)) r = { k: 'systeme', x: r.x.slice(0, 400) };
      if (r.k === 'systeme') {
        const t = r.x || '', nm = NAMING.exec(t);
        if (CROWD.test(t)) group = true;
        if (nm) named = nameExact(nm[1]);
        if (q.who) titles.set(q.who, (titles.get(q.who) || 0) + 1); // iPhone : une phrase de WhatsApp porte le nom de la discussion
      }
      const rec = { tm: q.tm, o: 0, f: r.k === 'systeme' ? '' : q.who, k: r.k };
      if (r.x) rec.x = r.x.length > CUT ? r.x.slice(0, CUT) : r.x;
      for (const k of ['l', 'e', 'u', 'v', 'z']) if (r[k]) rec[k] = r[k];
      if (r.own) own.add(q.who);
      if (rec.f) names.set(rec.f, (names.get(rec.f) || 0) + 1);
      out.push(rec);
    }
    // iPhone : l'auteur des phrases de WhatsApp, quand il n'écrit jamais lui-même, est le nom de la discussion
    const said = [...titles].sort((x, y) => y[1] - x[1]).map(x => x[0]), ghost = said.find(t => !names.has(t)) || (names.size < 3 && !group && said.length === 1 ? said[0] : '');
    if (names.size > 2) group = true;
    out.sort((x, y) => x.tm - y.tm); // tri stable : dans une même minute, l'ordre du fichier
    number(out);
    return { M: out, names, own, group, title: ghost || named, order, sure, ios, undated, lost: R.lost, bad: R.bad };
  }
  // Rang dans la même minute (ou la même seconde) : la clé qui range les messages dans leur ordre
  function number(L) { let p = -1, o = 0; for (const r of L) { o = r.tm === p ? o + 1 : 0; p = r.tm; r.o = o; } return L; }

  // Texte d'un fichier : UTF-8, jeu de Windows ou UTF-16 (réenregistré par un éditeur) ; onBytes suit la lecture
  async function readChat(z, e, onBytes) {
    const rd = core.checked(await core.entryStream(z.file, e, onBytes), e).getReader(), R = reader();
    let dec = null, wide = null, first = true;
    try {
      for (;;) {
        const { value, done } = await core.chunk(rd);
        if (first && value) { first = false; wide = value[0] === 255 && value[1] === 254 ? new TextDecoder('utf-16le') : value[0] === 254 && value[1] === 255 ? new TextDecoder('utf-16be') : null; }
        if (wide) R.push(done ? wide.decode() : wide.decode(value, { stream: true })); else { dec = dec || core.letters(); R.push(dec(done ? new Uint8Array(0) : value, done)); }
        if (done) break;
      }
    } finally { rd.cancel().catch(() => { /* déjà fini */ }); }
    return digest(R.end());
  }
  // Médias du ZIP, d'après son sommaire seul : { genre: [nombre, octets] }
  function mediaOf(z, chat) {
    const mine = chatsOf(z), dir = chat.name.includes('/') ? chat.name.slice(0, chat.name.lastIndexOf('/') + 1) : '', by = {};
    let n = 0, size = 0;
    if (z.single || mine.some(e => e !== chat && e.name.slice(0, e.name.lastIndexOf('/') + 1) === dir)) return { by, n, size }; // plusieurs discussions côte à côte : à qui sont les médias, rien ne le dit
    for (const e of z.entries) {
      if (mine.includes(e) || /(^|\/)(?:__macosx\/|\.)/i.test(e.name) || !e.name.startsWith(dir)) continue;
      const b = by[fileKind(e.name)] || (by[fileKind(e.name)] = [0, 0]), s = e.usize || 0;
      b[0]++; b[1] += s; n++; size += s;
    }
    return { by, n, size };
  }

  /* ---------- Une discussion déjà connue ? ----------
   * Par ses messages, jamais par son seul nom : deux groupes « Famille » restent deux groupes. */
  // Nom de la discussion : celui du fichier, ou celui, plus complet, que dit WhatsApp dedans (un nom de fichier perd « : », « ? », « / »)
  const plainName = t => String(t || '').replace(/[\\/:*?"<>|_]/g, '').replace(/\s+/g, ' ').trim(), nameFor = D => (D.called && D.title && plainName(D.called) === plainName(D.title) ? D.title : D.called || D.title);
  const sig = r => (isMedia(r.k) ? 'm|' + r.k : r.k === 'texte' ? 't' : r.k) + '|' + (r.k === 'systeme' ? '' : r.x || r.l || '');
  const byMinute = L => { const m = new Map(); for (const r of L) { const k = minOf(r.tm), b = m.get(k); if (b) b.push(r); else m.set(k, [r]); } return m; };
  // Part d'un échantillon du fichier qu'on retrouve, au même instant, dans la discussion : { n, hit }
  function overlap(S, D) {
    if (!S.L.length || !D.M.length) return { n: 0, hit: 0 };
    const lo = Math.max(S.L[0].tm, D.M[0].tm) - MIN, hi = Math.min(S.L[S.L.length - 1].tm, D.M[D.M.length - 1].tm) + MIN;
    if (lo > hi) return { n: 0, hit: 0 };
    let T = D.M.filter(r => r.tm >= lo && r.tm <= hi && r.k === 'texte' && !r.e);
    if (T.length < 5) T = D.M.filter(r => r.tm >= lo && r.tm <= hi && r.k !== 'systeme');
    const step = Math.max(1, Math.floor(T.length / 60)), pick = T.filter((_, i) => i % step === 0), I = S.min || (S.min = byMinute(S.L));
    let hit = 0;
    for (const r of pick) if ((I.get(minOf(r.tm)) || []).some(q => sig(q) === sig(r))) hit++;
    return { n: pick.length, hit };
  }

  /* ---------- Fusion d'un export dans une discussion ----------
   * Minute par minute. Appariés dans l'ordre : même contenu et même auteur ; même contenu sous un autre nom ; puis, du même auteur, ce que le
   * temps change : média omis et média joint, texte modifié, texte supprimé depuis. Le reste est nouveau. */
  function pairUp(A, B, an, bn) { // an, bn : les noms connus de chaque côté ; un nom connu des deux n'a pas pu changer
    const pa = new Array(A.length).fill(-1), pb = new Array(B.length).fill(-1), sa = A.map(sig), sb = B.map(sig);
    // Rangés par contenu, pour qu'une minute de cent mille messages ne se compare pas cent mille fois cent mille
    const same = (key, okA, okB) => { const M = new Map(), at = new Map(); A.forEach((a, i) => { if (pa[i] < 0 && (!okA || okA(a))) { const k = key(a, sa[i]), L = M.get(k); if (L) L.push(i); else M.set(k, [i]); } }); B.forEach((b, j) => { if (pb[j] >= 0 || (okB && !okB(b))) return; const k = key(b, sb[j]), L = M.get(k), q = at.get(k) || 0; if (L && q < L.length) { pb[j] = L[q]; pa[L[q]] = j; at.set(k, q + 1); } }); };
    if (A.some(r => r.tm % MIN) && B.some(r => r.tm % MIN)) same((r, g) => r.tm + '\u0001' + r.f + '\u0001' + g); // à la seconde d'abord, quand les deux la connaissent
    same((r, g) => r.f + '\u0001' + g);
    if (an) { same((r, g) => g, a => !bn.has(a.f)); same((r, g) => g, null, b => !an.has(b.f)); } else same((r, g) => g);
    const pass = ok => { const X = pa.map((p, i) => (p < 0 ? i : -1)).filter(i => i >= 0).slice(0, 300); for (let j = 0, k = 0; j < B.length && k < 300; j++) if (pb[j] < 0) { k++; const q = X.findIndex(i => pa[i] < 0 && ok(A[i], B[j])); if (q >= 0) { pb[j] = X[q]; pa[X[q]] = j; } } };
    return { pa, pb, pass };
  }
  const cap = (a, b) => !a.x || !b.x || a.x === b.x; // légendes compatibles
  /* Le dernier message d'un fichier peut être coupé en plein milieu (téléchargement interrompu), et rien ne le dit. Un autre export de la même
   * discussion le montre : x est le début de y, ou y suivi d'un bout de l'en-tête d'après, ou le début d'une phrase de WhatsApp */
  const whole = r => (r.f ? r.f + ': ' : '') + (r.x || '');
  const SAID = ['ce message a été supprimé', 'this message was deleted', 'vous avez ', 'you ', 'https://', 'http://', 'appel ', 'missed ', 'voice call', 'video call', 'sondage :', 'poll:', 'position ', 'position : ', 'location: ', 'live location', '<médias omis>', '<media omitted>', '<pièce jointe : ', '<attached: ', 'img-', 'vid-', 'ptt-', 'stk-', 'doc-', 'aud-'];
  const opening = t => { const x = t.toLowerCase(); return SAID.some(p => p.startsWith(x) || x.startsWith(p)) || /^\d{8}-|^.{0,200}\.[a-z0-9]{2,4}\b/.test(x); };
  function torn(x, y) {
    const X = whole(x), Y = whole(y), at = X.lastIndexOf('\n');
    if (x.k === 'systeme' && !x.f && x.tm === y.tm && (!X || (y.f && (y.k === 'doc' || (y.k !== 'texte' && opening(X)))))) return true; // iPhone : la phrase coupée n'a plus rien qui la rattache à son auteur
    if (!X) return false;
    return (!!x.x && X.length < Y.length && Y.startsWith(X)) || (!!x.f && Y === X.replace(/\s*<[^<>\n]*$/, '')) || (x.k === 'autre' && !x.x && x.f === y.f) || (at > 0 && Y === X.slice(0, at) && /^\[?[\d\s.,/:hà-]*(?:[ap]\.?\s?m?\.?)?\]?[\s-]*$/i.test(X.slice(at + 1))) || (!!x.f && x.f === y.f && y.k !== 'texte' && (x.k === y.k || (x.k === 'texte' && (y.k === 'doc' || y.k === 'contact' || opening(x.x || '')))));
  }
  function blend(a, b) { // le même message, dit par deux exports : ce que chacun sait de plus que l'autre
    const o = Object.assign({}, a);
    if (b.tm % MIN && !(a.tm % MIN)) o.tm = b.tm; // la seconde de l'iPhone précise la minute d'Android
    if (isMedia(a.k) && isMedia(b.k)) { if (a.k === 'omis') o.k = b.k; if (a.z && !b.z) delete o.z; if (!a.x && b.x) o.x = b.x; }
    if (a.k === 'retire' && b.k !== 'retire') Object.assign(o, b, { tm: o.tm, o: a.o, f: a.f, u: 1 });
    else if (b.k === 'retire') o.u = 1;
    else if (b.e && a.k === 'texte' && b.k === 'texte') { o.x = b.x; o.e = 1; }
    if (b.v) o.v = 1;
    return o;
  }
  const FIELDS = ['tm', 'o', 'f', 'k', 'x', 'l', 'e', 'u', 'v', 'z'], alike = (a, b) => FIELDS.every(k => (a[k] || 0) === (b[k] || 0));
  const isMsg = r => !!r.f && r.k !== 'systeme' && r.k !== 'appel'; // ce qui compte comme un message, à l'écran comme dans les comptes rendus : un auteur ; ni annonce de WhatsApp, ni appel
  /* S : { L: messages connus, triés } ; D : le fichier lu. newer : le fichier va plus loin dans le temps que ce qui est connu, et ses noms font foi.
   * Rend { added, known, better, renamed: [[ancien, nouveau]] } ; S.L devient la discussion complète */
  function merge(S, D, newer) {
    const endA = S.L[S.L.length - 1], endB = D.M[D.M.length - 1];
    let cutA = null, cutB = null;
    const I = byMinute(S.L), J = byMinute(D.M), votes = new Map(), R = { added: 0, known: 0, better: 0, renamed: [] }, real = r => r.k !== 'systeme', said = r => (isMsg(r) ? 1 : 0);
    // Un contact renommé : là où le contenu est le même, un autre nom, et l'ancien n'écrit plus. Toi, si tu as changé de nom : c'est toi qui l'as dit
    const an = new Set(S.L.map(r => r.f)), bn = new Set(D.M.map(r => r.f)), alias = new Map();
    for (const [k, B] of J) { const A = I.get(k); if (A) pairUp(A, B).pb.forEach((i, j) => { if (i >= 0 && A[i].f && B[j].f) inc(votes.get(A[i].f) || votes.set(A[i].f, new Map()).get(A[i].f), B[j].f); }); }
    for (const [x, v] of votes) { const [y, k] = [...v].sort((p, q) => q[1] - p[1])[0], all = [...v.values()].reduce((t, q) => t + q, 0); if (x !== y && !bn.has(x) && !an.has(y) && k >= all * 0.8) alias.set(x, y); }
    if (S.was && S.me && S.was !== S.me && !bn.has(S.was) && !an.has(S.me)) alias.set(S.was, S.me);
    const swap = (L, m, T) => { const O = L.map(r => (m.has(r.f) ? Object.assign({}, r, { f: m.get(r.f) }) : r)); for (const [k, x] of byMinute(O)) T.set(k, x); return O; };
    if (alias.size && newer) { S.L = swap(S.L, alias, I); if (alias.has(S.me)) S.me = alias.get(S.me); R.renamed = [...alias]; }
    else if (alias.size) { const back = new Map([...alias].map(([x, y]) => [y, x])); swap(D.M, back, J); if (back.has(S.me)) S.me = back.get(S.me); R.renamed = [...back]; }
    const kn = new Set([...S.L.map(r => r.f), ...an]); // après un changement de nom, l'ancien et le nouveau
    for (const [k, B] of J) {
      const A = I.get(k);
      if (!A) { I.set(k, B); R.added += B.filter(isMsg).length; continue; }
      const { pa, pb, pass } = pairUp(A, B, kn, bn);
      if (endA && k === minOf(endA.tm)) { const i = A.length - 1; pass((a, b) => a === A[i] && torn(a, b) && !!(cutA = a)); }
      if (endB && k === minOf(endB.tm)) { const j = B.length - 1; pass((a, b) => b === B[j] && torn(b, a) && !!(cutB = b)); }
      pass((a, b) => a.f === b.f && isMedia(a.k) && isMedia(b.k) && (a.k === 'omis' || b.k === 'omis') && cap(a, b));
      pass((a, b) => a.f === b.f && a.k === 'texte' && b.k === 'texte' && !!(a.e || b.e));
      pass((a, b) => a.f === b.f && (a.k === 'retire') !== (b.k === 'retire') && real(a) && real(b));
      pass((a, b) => !real(a) && !real(b)); // la même annonce de WhatsApp, dans l'autre langue
      const out = B.map((b, j) => {
        const a = A[pb[j]];
        if (!a) { R.added += said(b); return [b, -1]; }
        const o = a === cutA ? Object.assign({}, b, { o: a.o }) : b === cutB ? a : blend(a, b);
        if (real(b) && !alike(o, a)) R.better++; R.known += said(b);
        return [o, pb[j]];
      });
      // Ce que le fichier n'a pas (coupé, ou effacé du téléphone depuis) garde sa place, juste après son prédécesseur
      const tail = new Map(); let to = -1;
      A.forEach((a, i) => { if (pa[i] >= 0) to = i; else { const L = tail.get(to); if (L) L.push(a); else tail.set(to, [a]); } });
      I.set(k, (tail.get(-1) || []).concat(out.flatMap(([r, i]) => (i >= 0 && tail.has(i) ? [r, ...tail.get(i)] : [r]))));
    }
    // Numérotés à nouveau. Un message que rien n'a changé reste le même objet : il ne sera pas réécrit
    const old = new Map(S.L.map(r => [r.tm + '|' + r.o, r])), all = [...I].sort((x, y) => x[0] - y[0]).flatMap(([, L]) => L.slice().sort((x, y) => x.tm - y.tm));
    let p = -1, o = 0;
    S.L = all.map(r => { o = r.tm === p ? o + 1 : 0; p = r.tm; const was = old.get(p + '|' + o), n = r.o === o ? r : Object.assign({}, r, { o }); return was && alike(was, n) ? was : n; });
    S.min = null;
    return R;
  }

  /* ---------- Import ---------- */
  const NOTHING = $k('Aucun message WhatsApp reconnu dans ce fichier : ce n\'est pas une discussion exportée, ou il a été modifié. Exporte-la à nouveau depuis WhatsApp. Rien n\'en a été importé.');
  const SILENT = $k('Cette discussion ne contient que des annonces de WhatsApp, aucun message écrit. Rien n\'en a été importé.');
  const NO_TEXT = $k('Archive WhatsApp reconnue, mais sans le texte de la discussion : seulement ses médias, que Miroir n\'ouvre pas. Rien n\'en a été importé.');
  // Qui es-tu dans cette discussion ? { name, why } ; name vide si rien ne permet de le dire
  function guessMe(D, title, known) {
    const N = [...D.names.keys()], you = N.find(x => /^(?:vous|you|moi|me)$/i.test(x)), own = N.filter(x => D.own.has(x));
    if (own.length === 1) return { name: own[0], why: 'supprime' };
    if (you) return { name: you, why: 'vous' };
    const had = N.filter(x => list(known).includes(x));
    if (had.length === 1) return { name: had[0], why: 'connu' };
    if (!D.group && N.length === 2 && title) { const i = N.findIndex(x => nameKey(x) === nameKey(title) || x === title || (/\d{6}/.test(x.replace(/\D/g, '')) && x.replace(/\D/g, '') === title.replace(/\D/g, ''))); if (i >= 0) return { name: N[1 - i], why: 'autre' }; }
    return { name: '', why: '' };
  }
  /* prepare lit tout, sans rien écrire, et demande qui tu es dans chaque discussion. importArchives écrit ensuite, en une seule opération. */
  async function prepare(db, zips, io) {
    const jobs = zips.flatMap(z => chatsOf(z).map(e => ({ z, e }))), totalBytes = jobs.reduce((t, x) => t + (x.e.csize || 0), 0) || 1, errors = [], bad = [];
    if (!jobs.length) throw new Error(NO_TEXT);
    let bytes = 0, done = 0, last = 0;
    const post = (text, force) => { const now = Date.now(); if (force || now - last > 120) { last = now; io.progress({ phase: 'mod', label: 'WhatsApp', text, done, total: 0, bytes, totalBytes }); } };
    let A = [];
    for (const [i, x] of jobs.entries()) {
      const text = jobs.length > 1 ? $t`Discussion ${i + 1} sur ${jobs.length}` : $t('Discussion'), name = x.z.single || jobs.length === 1 ? x.z.name : x.e.name.split('/').pop();
      post(text, true);
      try {
        const D = await readChat(x.z, x.e, nb => { bytes += nb; post(text); });
        if (!D.M.length) throw new Error(D.undated ? $t('Aucune date lisible dans ce fichier WhatsApp. Rien n\'en a été importé.') : NOTHING);
        if (!D.names.size) throw new Error(SILENT);
        done += D.M.length;
        A.push(Object.assign(D, { z: x.z, e: x.e, name, called: titleOf(x.e.name) || titleOf(x.z.name), med: mediaOf(x.z, x.e), last: D.M[D.M.length - 1].tm, first: D.M[0].tm }));
      } catch (e) { errors.push(name + ' : ' + core.why(e)); bad.push([name, core.why(e)]); }
    }
    if (!A.length) throw new Error(bad[0][1]);
    A.sort((x, y) => x.last - y.last || x.M.length - y.M.length); // la plus ancienne d'abord, pour que la plus récente ait le dernier mot
    // Rattachées aux discussions déjà connues, puis entre elles
    const acc = (await core.getOne(db, 'waacc', ACC)) || null, K = [];
    for (const w of await core.getAll(db, 'wac', core.prefix(ACC))) K.push({ c: w.c, rec: w, me: w.me || '', L: null, had: true, from: [] });
    const open = async S => { if (!S.L) S.base = S.L = S.had ? await core.getAll(db, 'wam', core.prefix(ACC, S.c)) : []; return S; };
    const used = new Set(K.map(S => S.c));
    for (const D of A) {
      let best = null, bs = 0;
      const title = nameFor(D);
      for (const S of K) {
        if (S.had && !S.L && S.rec.first && (S.rec.first > D.last + MIN || S.rec.last < D.first - MIN)) continue;
        await open(S);
        // Face à ce qui est en base, et aux fichiers déjà rattachés de la même sélection
        const { n, hit } = [S, ...S.from.map(d => d.peek)].map(T => overlap(T, D)).sort((x, y) => y.hit - x.hit)[0], s = n ? hit / n : 0;
        if ((hit >= 3 || (hit && hit === n && nameKey(S.rec.t) === nameKey(title))) && s >= 0.5 && s > bs) { bs = s; best = S; }
      }
      D.twin = null;
      if (!best && title) { // même nom, sans rien de commun : c'est à toi de dire si elles se suivent
        const T = K.filter(S => S.rec.t && nameKey(S.rec.t) === nameKey(title) && !!S.rec.g === D.group);
        if (T.length) { const S = await open(T[T.length - 1]), R = [S.L, ...S.from.map(d => d.M)].filter(L => L.length); D.twin = { S, on: R.every(L => L[L.length - 1].tm < D.first || L[0].tm > D.last) }; }
      }
      if (!best) {
        let c = 'w' + h53([title, D.first, D.M[0].x || '', D.M[0].f].join('\u0001')), k = 1;
        while (used.has(c)) c = c.replace(/~\d+$/, '') + '~' + ++k;
        used.add(c);
        best = { c, rec: { a: ACC, c, t: title, g: D.group ? 1 : 0, me: '', p: [], first: 0, last: 0 }, me: '', L: [], base: [], had: false, from: [] };
        K.push(best);
      }
      D.peek = { L: D.M };
      best.from.push(D);
    }
    // Une question par discussion, même si plusieurs fichiers la racontent. Rien n'est écrit avant la réponse
    const known = list(acc && acc.me).filter(okName), Q = K.filter(S => S.from.length).map(S => {
      const N = new Map(), lastD = S.from[S.from.length - 1], tw = S.from.find(D => D.twin);
      // Les mêmes chiffres que ceux de l'accueil ensuite : un message a un auteur ; ni évènement de WhatsApp, ni appel
      const said = S.from.map(D => D.M.filter(isMsg)).filter(L => L.length), ends = said.length ? said : S.from.map(D => D.M);
      for (const D of S.from) for (const [f, k] of D.names) N.set(f, Math.max(N.get(f) || 0, k));
      const all = { names: N, own: new Set(S.from.flatMap(D => [...D.own])), group: S.from.some(D => D.group) }, title = S.rec.t || nameFor(lastD);
      const g = S.me && N.has(S.me) ? { name: S.me, why: 'deja' } : guessMe(all, title, known);
      return { id: S.c, title, group: S.had ? !!S.rec.g : all.group, n: Math.max(0, ...said.map(L => L.length)), first: Math.min(...ends.map(L => L[0].tm)), last: Math.max(...ends.map(L => L[L.length - 1].tm)), names: [...N].sort((x, y) => y[1] - x[1] || cmpS(x[0], y[0])), guess: g.name, why: g.why, known: S.had, files: S.from.length,
        media: S.from.reduce((t, D) => t + D.med.n, 0), mediaSize: S.from.reduce((t, D) => t + D.med.size, 0), doubt: S.from.some(D => !D.sure) ? S.from.find(D => !D.sure).order : '', twin: tw ? { title: tw.twin.S.rec.t, on: tw.twin.on } : null };
    }).sort((x, y) => y.n - x.n || cmpS(x.id, y.id));
    const ans = await io.ask({ kind: 'moi', list: Q });
    if (!Array.isArray(ans) || !ans.length) return { cancelled: true };
    const by = new Map(ans.filter(a => a && typeof a === 'object').map(a => [a.id, a]));
    for (const S of K.slice()) {
      if (!S.from.length) continue;
      const a = by.get(S.c), q = Q.find(x => x.id === S.c);
      if (!a) return { cancelled: true };
      const me = okName(a.me) && q.names.some(x => x[0] === a.me) ? a.me : '', t = okName(a.title) ? nameExact(a.title).slice(0, 200) : '';
      const other = !a.group && q.names.length === 2 ? (q.names.find(x => x[0] !== me) || [''])[0] : '';
      S.rec = Object.assign({}, S.rec, { t: t || q.title || other, g: a.group ? 1 : 0 });
      S.was = S.me; S.me = me;
      const D = S.from.find(x => x.twin);
      if (D && a.join) { const T = D.twin.S; T.from.push(...S.from); T.was = T.was || T.me; T.me = me || T.me; S.from = []; }
    }
    return { A, K, acc, errors, bad, open };
  }
  async function importArchives(db, zips, io, plan) {
    plan = plan || (await prepare(db, zips, io));
    if (plan.cancelled) return { cancelled: true };
    const { K, acc, errors, bad, open } = plan, at = Date.now(), ops = { wam: { put: [], del: [] }, wac: { put: [], del: [] }, waacc: { put: [], del: [] }, kv: { put: [STALE], del: [] } }, convs = [];
    let added = 0, known = 0, better = 0, media = 0, mediaSize = 0, first = 0, last = 0, seen = 0, undated = 0, lost = 0, hurt = 0, older = true;
    for (const S of K) {
      if (!S.from.length) continue;
      await open(S);
      const tot = { added: 0, known: 0, better: 0 }, was = S.L.length ? S.L[S.L.length - 1].tm : 0, ren = [], far = Math.max(...S.from.map(D => D.last));
      for (const D of S.from.sort((x, y) => x.last - y.last || x.M.length - y.M.length)) {
        const R = merge(S, D, !S.L.length || D.last >= S.L[S.L.length - 1].tm);
        for (const k in tot) tot[k] += R[k];
        ren.push(...R.renamed);
        media += D.med.n; mediaSize += D.med.size; undated += D.undated; lost += D.lost; hurt += D.bad; seen += D.M.length;
        const L = D.M.filter(isMsg); if (L.length && (!first || L[0].tm < first)) first = L[0].tm;
        if (L.length && L[L.length - 1].tm > last) last = L[L.length - 1].tm;
        if (D.med.n && (!S.rec.med || D.last >= (S.rec.med.at || 0))) S.rec.med = { at: D.last, by: D.med.by };
      }
      const P = new Map(); for (const r of S.L) if (r.f) P.set(r.f, (P.get(r.f) || 0) + 1);
      if (!P.has(S.me)) S.me = '';
      Object.assign(S.rec, { a: ACC, c: S.c, me: S.me, p: [...P].sort((x, y) => y[1] - x[1] || cmpS(x[0], y[0])).slice(0, 2000).map(x => x[0]), first: S.L[0].tm, last: S.L[S.L.length - 1].tm });
      const base = new Set(S.base), keys = new Set(S.L.map(r => r.tm + '|' + r.o));
      for (const r of S.base) if (!keys.has(r.tm + '|' + r.o)) ops.wam.del.push([ACC, S.c, r.tm, r.o]);
      for (const r of S.L) if (!base.has(r)) ops.wam.put.push(Object.assign({}, r, { a: ACC, c: S.c }));
      ops.wac.put.push(S.rec);
      if (!was || far >= was) older = false;
      added += tot.added; known += tot.known; better += tot.better;
      convs.push({ c: S.c, t: S.rec.t, g: S.rec.g, me: !!S.me, fresh: !S.had, added: tot.added, known: tot.known, renamed: ren.slice(0, 5), files: S.from.length });
    }
    const me = list(acc && acc.me).filter(okName).slice();
    for (const S of K) if (S.from.length && S.me && !me.includes(S.me)) me.push(S.me);
    const size = zips.reduce((t, z) => t + z.size, 0), date = dkOf(last);
    ops.waacc.put.push({ u: ACC, me, imports: list(acc && acc.imports).concat([{ at, date, older, parts: zips.map(z => z.name), size, media, mediaSize, added, seen, convs: convs.length, errors: errors.length }]) });
    await commit(db, ops, (w, n) => io.progress({ phase: 'mod', label: 'WhatsApp', text: $t('Écriture en base'), done: w, total: n, bytes: w, totalBytes: n || 1 }));
    await aggregate(db, io);
    return { date, older, parts: zips.length, size, media, mediaSize, added, known, better, seen, undated, lost, hurt, convs, period: [first, last], doubt: plan.A.some(D => !D.sure) ? plan.A.find(D => !D.sure).order : '', errors, unread: bad };
  }
  // À refaire : posé en même temps que des messages, levé avec les statistiques qui en tiennent compte
  const STALE = { k: 'waaggv|' + ACC, v: 0 };
  // Écriture : tout passe, ou rien. ops : magasin → { put, del }
  async function commit(db, ops, post) {
    const names = Object.keys(ops).filter(s => ops[s].put.length || ops[s].del.length), total = names.reduce((t, s) => t + ops[s].put.length, 0), t = db.transaction(names, 'readwrite'), end = core.txDone(t);
    let w = 0;
    end.catch(() => { /* traité plus bas */ });
    try {
      for (const s of names) {
        const st = t.objectStore(s), L = ops[s].put;
        for (const k of ops[s].del) st.delete(k);
        for (let i = 0; i < L.length; i += 2000) { let q = null; for (const r of L.slice(i, i + 2000)) q = st.put(r); await core.reqP(q); w += Math.min(2000, L.length - i); post(w, total); }
      }
    } catch (e) { try { t.abort(); } catch (_) { /* déjà annulée */ } throw e; }
    await end;
  }

  /* ---------- Statistiques ----------
   * Calcul pur (testable sans navigateur). Une passe par discussion ; la vue d'ensemble additionne. Rien n'est estimé : sans la donnée, pas de chiffre.
   *  - Un message supprimé reste un message envoyé, sans mot. Les annonces de WhatsApp et les appels ne sont les messages de personne.
   *  - Délai de réponse : du message de quelqu'un d'autre au premier qui suit, s'il vient dans les huit heures. À la minute près sur Android.
   *  - Relance : le premier message après au moins huit heures de silence. */
  const TOP = 400, byN = (x, y) => y[1] - x[1] || cmpS(x[0], y[0]), inc = (m, k, v) => m.set(k, (m.get(k) || 0) + (v || 1));
  const bySec = (x, y) => x.tm - y.tm || x.o - y.o;
  const zero = () => ({ n: 0, w: 0, t: 0, k: {}, ret: 0, ed: 0, rt: [], init: 0, first: 0, last: 0, run: 0, night: 0 });
  const pub = p => ({ n: p.n, w: p.w, t: p.t, k: p.k, ret: p.ret, ed: p.ed, rt: core.median(p.rt), nRt: p.rt.length, init: p.init, first: p.first, last: p.last, run: p.run, night: p.night });
  function frame(u) { return { v: AGG_V, u, n: 0, sys: 0, first: 0, last: 0, me: zero(), th: zero(), calls: [0, 0], hours: new Array(24).fill(0), hoursMe: new Array(24).fill(0), heat: new Array(168).fill(0), heatMe: new Array(168).fill(0), months: {}, years: {}, days: {}, words: new Map(), emo: new Map(), run: null, long: null, hush: null }; }
  // Une discussion : L ses messages triés, C sa fiche. Rend le cadre commun, et who : chaque participant
  function readConv(L, C) {
    const G = frame(C.c), W = new Map(), me = C.me || '', dayWho = new Map();
    let prev = null, run = null;
    G.t = C.t || ''; G.g = C.g ? 1 : 0; G.sec = L.some(r => r.tm % MIN); G.med = C.med && typeof C.med === 'object' ? C.med : null;
    for (const r of L) {
      if (r.k === 'systeme') { G.sys++; continue; }
      if (r.k === 'appel') { G.calls[r.v ? 1 : 0]++; continue; }
      if (!r.f) { G.sys++; continue; }
      const mine = !!me && r.f === me, d = new Date(r.tm), h = d.getHours(), dk = dkOf(r.tm), ym = dk.slice(0, 7), y = dk.slice(0, 4), i = mine ? 0 : 1, wh = ((d.getDay() + 6) % 7) * 24 + h;
      const p = W.get(r.f) || W.set(r.f, zero()).get(r.f), T = mine ? G.me : G.th, kk = KIND_FR[r.k] ? r.k : 'autre', w = r.x && r.k === 'texte' && typeof r.x === 'string' ? countWords(r.x) : 0;
      for (const q of [p, T]) { q.n++; q.k[kk] = (q.k[kk] || 0) + 1; if (r.k === 'texte') { q.t++; q.w += w; } if (r.u) q.ret++; if (r.e) q.ed++; if (!q.first) q.first = r.tm; q.last = r.tm; if (h < 5) q.night++; }
      G.n++; if (!G.first) G.first = r.tm; G.last = r.tm;
      G.hours[h]++; G.heat[wh]++; if (mine) { G.hoursMe[h]++; G.heatMe[wh]++; }
      (G.months[ym] || (G.months[ym] = [0, 0]))[i]++; (G.years[y] || (G.years[y] = [0, 0]))[i]++; G.days[dk] = (G.days[dk] || 0) + 1;
      inc(dayWho.get(dk) || dayWho.set(dk, new Map()).get(dk), r.f);
      const gap = prev ? r.tm - prev.tm : 0;
      if (prev && gap >= SIL) { p.init++; T.init++; if (!G.hush || gap > G.hush.ms) G.hush = { ms: gap, from: prev.tm, to: r.tm, f: r.f, me: mine ? 1 : 0 }; }
      else if (prev && prev.f !== r.f && gap >= 0) { p.rt.push(gap); if (!C.g) T.rt.push(gap); }
      if (run && run.f === r.f && gap < HOUR) run.n++; else run = { f: r.f, n: 1, tm: r.tm, me: mine ? 1 : 0 };
      if (run.n > p.run) p.run = run.n;
      if (run.n > T.run) T.run = run.n;
      if (!G.run || run.n > G.run.n) G.run = Object.assign({}, run);
      if (r.x && typeof r.x === 'string' && r.k !== 'sondage') {
        core.eachWord(r.x.replace(URL_RE, ' '), z => { inc(G.words, z); if (mine) inc(G.wordsMe || (G.wordsMe = new Map()), z); }); core.eachEmoji(r.x, z => { inc(G.emo, z); if (mine) inc(G.emoMe || (G.emoMe = new Map()), z); });
        const len = r.k === 'texte' ? [...r.x].length : 0;
        if (len && (!G.long || len > G.long.n)) G.long = { n: len, tm: r.tm, o: r.o, f: r.f, me: mine ? 1 : 0 };
      }
      prev = r;
    }
    G.W = W; G.dayWho = dayWho; G.knows = !!me && W.has(me);
    return G;
  }
  const best = days => { let b = null; for (const [dk, v] of Object.entries(days)) if (!b || v > b.n || (v === b.n && dk < b.dk)) b = { dk, n: v }; return b; };
  function seal(G, words, emo) { // du cadre de calcul à ce qui est gardé en base
    G.at = Date.now(); G.streak = core.longestStreak(Object.keys(G.days)); G.best = best(G.days);
    G.words = [...(words || G.words)].sort(byN).slice(0, 40); G.emojis = [...(emo || G.emo)].sort(byN).slice(0, 20);
    G.me = pub(G.me); G.th = pub(G.th);
    for (const k of ['emo', 'wordsMe', 'emoMe', 'W', 'dayWho']) delete G[k];
    return G;
  }
  // [{ C: fiche, L: messages triés }] → { '*': ensemble, identifiant: discussion… }
  function buildAgg(list0) {
    const out = core.dict(), A = frame(ALL), P = new Map(), wm = new Map(), em = new Map(), dayC = new Map();
    A.convs = []; A.priv = [0, 0]; A.grp = [0, 0]; A.sec = false; A.knows = list0.some(x => x.C.me); A.med = { by: {} };
    for (const { C, L } of list0) {
      const G = readConv(L, C), who = [...G.W].map(([f, p]) => Object.assign({ f, me: G.knows && f === C.me ? 1 : 0 }, pub(p))).sort((x, y) => y.n - x.n || cmpS(x.f, y.f));
      A.sys += G.sys; A.calls[0] += G.calls[0]; A.calls[1] += G.calls[1];
      if (!G.n) { out[C.c] = seal(Object.assign(G, { who: [], nWho: 0 })); A.convs.push({ c: C.c, t: G.t, g: G.g, n: 0, me: 0, first: 0, last: 0, size: 0, top: null }); continue; }
      A.n += G.n; if (!A.first || G.first < A.first) A.first = G.first; if (G.last > A.last) A.last = G.last; A.sec = A.sec || G.sec;
      for (const [T, q] of [[A.me, G.me], [A.th, G.th]]) { for (const k of ['n', 'w', 't', 'ret', 'ed', 'init', 'night']) T[k] += q[k]; for (const [k, v] of Object.entries(q.k)) T.k[k] = (T.k[k] || 0) + v; for (const v of q.rt) T.rt.push(v); if (q.run > T.run) T.run = q.run; if (q.first && (!T.first || q.first < T.first)) T.first = q.first; if (q.last > T.last) T.last = q.last; }
      const B = G.g ? A.grp : A.priv; B[0] += G.n; B[1] += G.me.n;
      for (const k of ['hours', 'hoursMe', 'heat', 'heatMe']) G[k].forEach((v, i) => { A[k][i] += v; });
      for (const f of ['months', 'years']) for (const [k, v] of Object.entries(G[f])) { const o = A[f][k] || (A[f][k] = [0, 0]); o[0] += v[0]; o[1] += v[1]; }
      for (const [dk, v] of Object.entries(G.days)) { A.days[dk] = (A.days[dk] || 0) + v; const o = dayC.get(dk); if (!o || v > o[1]) dayC.set(dk, [C.c, v]); }
      for (const [w, v] of G.knows ? G.wordsMe || [] : G.words) inc(wm, w, v);
      for (const [w, v] of G.knows ? G.emoMe || [] : G.emo) inc(em, w, v);
      if (G.run && (!A.run || G.run.n > A.run.n)) A.run = Object.assign({ c: C.c }, G.run);
      if (G.long && (!A.long || G.long.n > A.long.n)) A.long = Object.assign({ c: C.c }, G.long);
      if (G.hush && !G.g && (!A.hush || G.hush.ms > A.hush.ms)) A.hush = Object.assign({ c: C.c }, G.hush);
      if (G.med && G.med.by) for (const [k, v] of Object.entries(G.med.by)) if (Array.isArray(v)) { const o = A.med.by[k] || (A.med.by[k] = [0, 0]); o[0] += +v[0] || 0; o[1] += +v[1] || 0; }
      // Une même personne d'une discussion à l'autre : le même nom affiché, celui de ton carnet d'adresses
      for (const q of who) if (!q.me) { const o = P.get(q.f) || P.set(q.f, { f: q.f, n: 0, w: 0, t: 0, m: 0, first: 0, last: 0, in: [] }).get(q.f); o.n += q.n; o.w += q.w; o.t += q.t; o.m += MEDIA.reduce((s, k) => s + (q.k[k] || 0), 0); if (!o.first || q.first < o.first) o.first = q.first; if (q.last > o.last) o.last = q.last; o.in.push([C.c, q.n]); }
      const lead = who[0];
      A.convs.push({ c: C.c, t: G.t, g: G.g, n: G.n, me: G.me.n, first: G.first, last: G.last, size: who.length, top: lead ? [lead.f, lead.n, lead.me] : null, w: G.me.w + G.th.w, rt: G.g ? null : [core.median(G.me.rt), core.median(G.th.rt), G.me.rt.length, G.th.rt.length], init: [G.me.init, G.th.init], streak: core.longestStreak(Object.keys(G.days)) });
      G.dayTop = core.dict(); for (const [dk, m] of G.dayWho) G.dayTop[dk] = [...m].sort(byN)[0][0];
      out[C.c] = seal(Object.assign(G, { who: who.slice(0, TOP), nWho: who.length }));
    }
    A.convs.sort((x, y) => y.n - x.n || y.last - x.last || cmpS(x.c, y.c));
    A.dayTop = core.dict(); for (const [dk, v] of dayC) A.dayTop[dk] = v;
    A.people = [...P.values()].map(p => { p.in.sort(byN); return p; }).sort((x, y) => y.n - x.n || cmpS(x.f, y.f)); A.nPeople = A.people.length; A.people = A.people.slice(0, 3 * TOP);
    out[ALL] = seal(A, wm, em);
    return out;
  }
  // Texte de recherche : messages écrits, participants, discussions. msgs : [discussion, date, rang, toi]
  function buildCorpus(list0) {
    const lines = [], off = [], ci = [], ts = [], ref = [], msgs = [], names = new Map(), convs = [];
    let pos = 0;
    const add = (t, kind, tm, r) => { const s = core.normText(t); lines.push(s); off.push(pos); ci.push(kind); ts.push(Math.floor((tm || 0) / 1000) >>> 0); ref.push(r); pos += s.length + 1; };
    for (const { C, L } of list0) for (const r of L) {
      if (r.f && r.f !== C.me) names.set(r.f, r.tm);
      if (typeof r.x !== 'string' || !r.x || r.k === 'systeme') continue;
      add(r.x.replace(/\n/g, ' '), 0, r.tm, msgs.length); msgs.push([C.c, r.tm, r.o, C.me && r.f === C.me ? 1 : 0]);
    }
    const people = [...names.keys()];
    people.forEach((f, i) => add(f, 1, names.get(f), i));
    for (const { C } of list0) if (C.t) { add(C.t, 2, C.last, convs.length); convs.push(C.c); }
    return { text: lines.join('\n'), off: Uint32Array.from(off), ci: Uint8Array.from(ci), ts: Uint32Array.from(ts), ref: Uint32Array.from(ref), msgs, people, convs };
  }
  // Le même texte, réduit à une discussion
  function corpusOf(K, c, agg) {
    if (!K || !K.off || c === ALL) return K;
    const L = K.text.split('\n'), F = new Set(((agg && agg.who) || []).map(p => p.f)), lines = [], off = [], ci = [], ts = [], ref = [];
    let pos = 0;
    L.forEach((s, i) => { const k = K.ci[i], r = K.ref[i]; if (k === 0 ? K.msgs[r][0] !== c : k === 1 ? !F.has(K.people[r]) : K.convs[r] !== c) return; lines.push(s); off.push(pos); ci.push(k); ts.push(K.ts[i]); ref.push(r); pos += s.length + 1; });
    return { text: lines.join('\n'), off: Uint32Array.from(off), ci: Uint8Array.from(ci), ts: Uint32Array.from(ts), ref: Uint32Array.from(ref), msgs: K.msgs, people: K.people, convs: K.convs };
  }
  async function aggregate(db, io) {
    io && io.progress({ phase: 'final', text: $t('Statistiques WhatsApp et texte de recherche…'), done: 0, total: 1, bytes: 0, totalBytes: 1 });
    const by = new Map((await core.getAll(db, 'wac', core.prefix(ACC))).map(C => [C.c, { C, L: [] }]));
    for (const r of await core.getAll(db, 'wam', core.prefix(ACC))) { let x = by.get(r.c); if (!x) by.set(r.c, (x = { C: { a: ACC, c: r.c, t: '', g: 0, me: '' }, L: [] })); x.L.push(r); }
    const list0 = [...by.values()]; for (const x of list0) x.L.sort(bySec);
    const aggs = buildAgg(list0);
    // D'un bloc : si la place manque, les anciennes statistiques restent, et STALE les fait refaire au prochain lancement
    await commit(db, { kv: { del: [IDBKeyRange.bound('waagg|', 'waagg|\uffff')], put: [...Object.entries(aggs).map(([c, g]) => ({ k: 'waagg|' + c, v: g })), { k: 'wacorpus|' + ALL, v: buildCorpus(list0) }, { k: 'waaggv|' + ACC, v: AGG_V }] } }, () => {});
    return { n: aggs[ALL].n };
  }
  async function aggregateAll(db, io) { if ((await core.getAll(db, 'waacc')).length) await aggregate(db, io); }
  // Effacer une discussion, ou tout WhatsApp (les autres plateformes ne bougent pas)
  async function wipe(db, c, io) {
    const left = (await core.getAll(db, 'wac', core.prefix(ACC))).filter(w => w.c !== c);
    if (c && left.length) {
      await core.putOne(db, 'kv', STALE);
      await core.delKeys(db, 'wam', [core.prefix(ACC, c)]);
      await core.delKeys(db, 'wac', [[ACC, c]]);
      await aggregate(db, io);
      return;
    }
    for (const s of ['wam', 'wac']) await core.delKeys(db, s, [core.prefix(ACC)]);
    await core.delKeys(db, 'kv', [IDBKeyRange.bound('waagg|', 'waagg|\uffff'), 'wacorpus|' + ALL, 'waaggv|' + ACC]);
    await core.delKeys(db, 'waacc', [ACC]);
  }
  // Corriger une discussion après coup : son nom, son genre, et qui tu es dedans
  async function edit(db, d, io) {
    const w = await core.getOne(db, 'wac', [ACC, String(d.c)]);
    if (!w) throw new Error($t('discussion introuvable'));
    if (okName(d.t) && nameExact(d.t)) w.t = nameExact(d.t).slice(0, 200);
    if (d.g != null) w.g = d.g ? 1 : 0;
    if (okName(d.me) && (!d.me || list(w.p).includes(d.me))) w.me = d.me;
    await core.putOne(db, 'kv', STALE);
    await core.putOne(db, 'wac', w);
    const acc = await core.getOne(db, 'waacc', ACC);
    if (acc) { acc.me = [...new Set((await core.getAll(db, 'wac', core.prefix(ACC))).map(x => x.me).filter(Boolean))]; await core.putOne(db, 'waacc', acc); }
    await aggregate(db, io);
  }
  async function task(d, io) {
    const db = await core.openDB();
    try {
      if (d.op === 'aggregate') await aggregateAll(db, io);
      else if (d.op === 'wipe') await wipe(db, d.c || '', io);
      else if (d.op === 'edit') await edit(db, d, io);
      else throw new Error($t('opération inconnue'));
      return { ok: true };
    } finally { db.close(); }
  }

  /* ---------- Pour l'interface : lectures ciblées ---------- */
  async function load(db) {
    const acc = await core.getOne(db, 'waacc', ACC);
    if (!acc) return null;
    const convs = await core.getAll(db, 'wac', core.prefix(ACC)), agg = (await core.kvGet(db, 'waagg|' + ALL)) || null;
    return { acc, convs, agg: tidy(agg) };
  }
  const tidy = g => { if (g) for (const k of ['months', 'years', 'days', 'dayTop']) core.bare(g[k]); return g || null; };
  const loadConv = async (db, c) => tidy(await core.kvGet(db, 'waagg|' + c));
  const loadCorpus = db => core.kvGet(db, 'wacorpus|' + ALL);
  const convRecords = async (db, c) => (await core.getAll(db, 'wam', core.prefix(ACC, c))).sort(bySec);
  // Messages d'une journée (heure du téléphone), dans une discussion ou dans toutes
  async function dayRecords(db, dk, c) {
    const [y, m, d] = dk.split('-').map(Number), t0 = new Date(y, m - 1, d).getTime(), t1 = new Date(y, m - 1, d + 1).getTime() - 1;
    return (c && c !== ALL ? await core.getAll(db, 'wam', IDBKeyRange.bound([ACC, c, t0], [ACC, c, t1, []])) : await core.getAll(db, 'wam', IDBKeyRange.bound([ACC, t0], [ACC, t1]), 'at')).sort(bySec);
  }
  async function stale(db) { if (!(await core.getOne(db, 'waacc', ACC))) return false; return ((await core.kvGet(db, 'waaggv|' + ACC)) || 0) < AGG_V; }
  // Pour « Ce jour-là » : une entrée par journée
  function otdItems(agg) {
    return Object.entries((agg && agg.days) || {}).map(([dk, n]) => ({ ts: Math.floor(new Date(dk + 'T12:00:00').getTime() / 1000), dk, n, top: (agg.dayTop || {})[dk] || '' }));
  }
  const mediaCount = g => MEDIA.reduce((t, k) => t + (g.me.k[k] || 0) + (g.th.k[k] || 0), 0), kindCount = (g, k) => (g.me.k[k] || 0) + (g.th.k[k] || 0);
  // Délai en clair : l'export d'Android ne connaît que la minute
  const lag = ms => (ms == null ? '—' : ms < MIN ? $t('moins d\'une minute') : core.durFr(ms / 1000));

  /* ---------- Anecdotes WhatsApp ----------
   * Uniquement des chiffres déjà calculés. Chaque anecdote : humeur du petit miroir, texte, noms à flouter (hide) et sa source. */
  function anecdotes(g, names) {
    const F = [], add = (id, mood, text, hide, src) => F.push({ id, mood, text, hide: (hide || []).filter(Boolean), src: src || null });
    if (!g || !g.n) return F;
    const nf = x => core.NF0.format(Math.round(x || 0)), pct = (a, b) => nf((100 * a) / (b || 1)), all = g.u === ALL, nameOf = c => (names && typeof names[c] === 'string' && names[c]) || $t('une discussion sans nom'), day = tm => core.fdl(tm / 1000), k = x => kindCount(g, x);
    const top = !all && g.who && g.who[0], c1 = all && g.convs[0], c2 = all && g.convs[1];
    if (c1 && c1.n >= 20 && c2) add('premiere', 'fier', $t`${nameOf(c1.c)} concentre ${pct(c1.n, g.n)} % de tes messages WhatsApp. ${c1.n > 3 * c2.n ? $t('Les autres discussions servent de décor.') : $t('Les autres se partagent le reste.')}`, [nameOf(c1.c)], { conv: c1.c });
    if (top && g.n >= 20) add('bavard', 'rieur', $t`${top.me ? $t('Tu signes') : $t`${top.f} signe`} ${pct(top.n, g.n)} % des messages de cette discussion. ${top.n > g.n / 2 ? $t('Plus que tous les autres réunis.') : $t('Quelqu\'un devait bien le faire.')}`, [top.me ? '' : top.f], { who: top.f });
    if (g.run && g.run.n >= 8) add('monologue', 'surpris', $t`${nf(g.run.n)} messages d'affilée de ${g.run.me ? $t('ta part') : g.run.f}, le ${day(g.run.tm)}, sans que personne ne réponde entre deux. Un monologue, techniquement.`, [g.run.me ? '' : g.run.f, all ? nameOf(g.run.c) : ''], { day: dkOf(g.run.tm) });
    if (g.knows && g.me.w >= 500) { const pages = g.me.w / 250; add('pages', 'fier', $t`Tu as écrit ${nf(g.me.w)} mots, soit environ ${nf(pages)} pages de livre. L'intrigue reste à trouver.`, [], { tab: 'top' }); }
    if (g.knows && g.me.t >= 50 && g.th.t >= 50) add('longueur', 'pensif', $t`${LG.n(Math.round((10 * g.me.w) / g.me.t) / 10)} mots par message pour toi, ${LG.n(Math.round((10 * g.th.w) / g.th.t) / 10)} en face. ${g.me.w / g.me.t > g.th.w / g.th.t ? $t('Tu développes.') : $t('Tu vas à l\'essentiel.')}`, [], { tab: 'top' });
    if (g.knows && g.me.nRt >= 20 && g.th.nRt >= 20) add('delais', 'pensif', $t`En privé, tu réponds en ${lag(g.me.rt)} une fois sur deux ; on te répond en ${lag(g.th.rt)}. ${g.me.rt < g.th.rt ? $t('Tu dégaines plus vite.') : g.me.rt > g.th.rt ? $t('Tu prends ton temps.') : $t('Même tempo.')}`, [], { tab: 'delais' });
    const rel = g.me.init + g.th.init;
    if (g.knows && rel >= 10) add('relance', 'content', $t`Après huit heures de silence, c'est toi qui reprends la parole ${nf(g.me.init)} fois sur ${nf(rel)}.`, [], { tab: 'relances' });
    if (k('vocal') >= 10) add('vocaux', 'content', $t`${nf(k('vocal'))} messages vocaux. Miroir ne les a pas écoutés : il sait seulement les compter.`, [], { tab: 'medias' });
    if (k('sticker') >= 10) add('autocollants', 'rieur', $t`${nf(k('sticker'))} autocollants échangés. Une langue vivante, à sa manière.`, [], { tab: 'medias' });
    if (k('photo') >= 20) add('photos', 'content', $t`${nf(k('photo'))} photos envoyées ici. Combien ont été regardées deux fois, l'archive ne le dit pas.`, [], { tab: 'medias' });
    if (k('omis') >= 10) add('omis', 'pensif', $t`${nf(k('omis'))} médias omis : dans cet export, WhatsApp a gardé leur place et rien d'autre.`, [], { tab: 'medias' });
    if (k('doc') >= 5) add('documents', 'pensif', $t`${nf(k('doc'))} documents partagés. La partie de WhatsApp qui ressemble à un bureau.`, [], { tab: 'medias' });
    const ret = g.me.ret + g.th.ret, ed = g.me.ed + g.th.ed;
    if (ret >= 5) add('supprimes', 'surpris', $t`${nf(ret)} messages supprimés. Ce qu'ils disaient, Miroir n'en sait rien, et n'insistera pas.`, [], { tab: 'marques' });
    if (ed >= 5) add('modifies', 'pensif', $t`${nf(ed)} messages modifiés après envoi. L'esprit de l'escalier, version clavier.`, [], { tab: 'marques' });
    const N = g.knows && all ? g.me.night : g.me.night + g.th.night, Nt = g.knows && all ? g.me.n : g.n;
    if (N >= 10) add('nuit', 'nuit', `${g.knows && all ? $t`${nf(N)} de tes messages sont partis entre minuit et 5 h, soit ${pct(N, Nt)} %.` : $t`${nf(N)} messages entre minuit et 5 h, soit ${pct(N, Nt)} % de la discussion.`}${core.quipLine('nuit', { n: N, tot: Nt, quoi: $t('messages') })}`, [], { tab: 'horloge' });
    const H = all && g.knows ? g.heatMe : g.heat; let pi = 0; H.forEach((v, i) => { if (v > H[pi]) pi = i; });
    if (H[pi] >= 5) add('heure', 'content', all && g.knows ? $t`Ton heure de pointe sur WhatsApp : le ${core.DAYS_FR[Math.floor(pi / 24)]} vers ${pi % 24} h.` : $t`L'heure de pointe de cette discussion : le ${core.DAYS_FR[Math.floor(pi / 24)]} vers ${pi % 24} h.`, [], { tab: 'horloge' });
    if (g.best && g.best.n >= 20) add('jour', 'surpris', `${$t`Le ${core.fdk(g.best.dk)}, ${nf(g.best.n)} messages en une seule journée.`}${core.quipLine('rafale', { n: g.best.n, quoi: $t('messages') })}`, [], { day: g.best.dk });
    if (g.streak && g.streak.n >= 5) add('serie', 'fier', `${$t`${nf(g.streak.n)} jours de suite avec au moins un message, du ${core.fdk(g.streak.from)} au ${core.fdk(g.streak.to)}.`}${core.quipLine('serie', { n: g.streak.n })}`, [], { day: g.streak.from });
    if (g.long && g.long.n >= 400) add('pave', 'surpris', $t`Le plus long message fait ${nf(g.long.n)} caractères, ${g.long.me ? $t('et il est de toi') : $t`signé ${g.long.f}`}, le ${day(g.long.tm)}. Répondre « ok » était risqué.`, [g.long.me ? '' : g.long.f], { msg: [all ? g.long.c : g.u, g.long.tm, g.long.o] });
    if (g.words[0] && g.words[0][1] >= 5) add('mot', 'content', all && g.knows ? $t`Ton mot fétiche sur WhatsApp : « ${g.words[0][0]} », écrit ${nf(g.words[0][1])} fois.` : $t`Le mot de cette discussion : « ${g.words[0][0]} », écrit ${nf(g.words[0][1])} fois.`, [g.words[0][0]], { search: g.words[0][0] });
    if (g.emojis[0] && g.emojis[0][1] >= 5) add('emoji', 'rieur', all && g.knows ? $t`Ton émoji fétiche sur WhatsApp : ${g.emojis[0][0]}, ${nf(g.emojis[0][1])} fois.` : $t`L'émoji de cette discussion : ${g.emojis[0][0]}, ${nf(g.emojis[0][1])} fois.`);
    const big = all && g.convs.filter(c => c.g).sort((x, y) => y.size - x.size)[0];
    if (big && big.size >= 5) add('foule', 'content', $t`${nf(big.size)} personnes ont écrit dans ${nameOf(big.c)}, ton groupe le plus fourni. Ceux qui lisent sans rien dire ne figurent pas dans l'export.`, [nameOf(big.c)], { conv: big.c });
    const Mo = Object.entries(g.months).map(([m, v]) => [m, v[0] + v[1]]).sort(byN)[0];
    if (Mo && Object.keys(g.months).length >= 3) add('mois', 'surpris', $t`Le mois le plus bavard : ${core.MFL.format(new Date(Mo[0] + '-15T12:00:00'))}, avec ${nf(Mo[1])} messages.`, [], { tab: 'mois' });
    add('premier', 'nostalgique', $t`Le plus ancien message de tes exports date du ${day(g.first)}. WhatsApp coupe les longues discussions : l'histoire a peut-être commencé avant.`, [], { day: dkOf(g.first) });
    return F;
  }

  // Socle commun pour croiser les plateformes (voir engine.js) : activité par mois et par jour, et les vraies personnes
  function activity(agg) {
    const months = {}; for (const [k, v] of Object.entries((agg && agg.months) || {})) months[k] = v[0] + v[1];
    return { unit: 'messages', months, days: Object.assign({}, (agg && agg.days) || {}) };
  }
  const people = agg => list(agg && agg.people).map(p => ({ id: p.f, name: p.f, n: p.n, first: p.first, last: p.last }));
  // Bilan en image (5.2.1, voir engine.js) : des nombres et des dates, jamais un nom, un groupe ni un mot
  function cardRows(agg) {
    if (!agg || !agg.n) return [];
    const col = i => Object.fromEntries(Object.entries(agg.months).filter(([, v]) => v[i]).map(([k, v]) => [k, v[i]])), span = { first: agg.first, last: agg.last };
    return agg.knows ? [Object.assign({ k: 'sent', one: $k('message envoyé'), many: $k('messages envoyés'), months: col(0) }, span), Object.assign({ k: 'recv', one: $k('message reçu'), many: $k('messages reçus'), months: col(1) }, span)]
      : [Object.assign({ k: 'msgs', one: $k('message'), many: $k('messages'), months: activity(agg).months }, span)];
  }

  return {
    id: 'whatsapp', label: 'WhatsApp', short: 'WhatsApp', VERSION, AGG_V, ACC, stores: STORES, noParts: true,
    rebuiltKv: /^(waagg|wacorpus)\|/, aggvKv: /^waaggv\|/, accStore: 'waacc', vol: { wam: [$k('message'), $k('messages')], wac: [$k('discussion'), $k('discussions')] }, wants, detect, prepare, importArchives, aggregateAll, task,
    api: {
      VERSION, AGG_V, ACC, ALL, KIND_FR, MEDIA, SIL, headOf, headLines, titleOf, chatsOf, detect, wants, fileKind, readBody, reader, digest, orderOf, readChat, mediaOf, guessMe, merge, overlap, countWords, buildAgg, buildCorpus, corpusOf,
      load, loadConv, loadCorpus, convRecords, dayRecords, stale, otdItems, mediaCount, kindCount, lag, anecdotes, activity, people, cardRows, dkOf, NOTHING, NO_TEXT,
    },
  };
}
// Inscription du module (lu par l'interface, qui le passe au moteur et au fil d'arrière-plan)
if (typeof self !== 'undefined') (self.MIROIR_MODULES = self.MIROIR_MODULES || []).push(whatsappEngine);
