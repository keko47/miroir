/* Miroir 5.2 — module TikTok (moteur).
 * Branché sur le cœur par engineMain([…, tiktokEngine]) : la page comme le fil d'arrière-plan le reçoivent.
 * Lit l'export « Télécharger tes données » de TikTok au format JSON : un seul gros fichier, user_data_tiktok.json
 * (ancien nom : user_data.json), dans le ZIP ou choisi seul. Le format TXT (celui que TikTok propose par défaut) n'est pas
 * lu : l'archive est refusée avec la marche à suivre pour la redemander en JSON.
 *
 * Règles de lecture (schéma réel audité, et ses variantes connues) :
 *  - Le fichier est parcouru en flux (jsonDeep du cœur) : chaque liste est reconnue par son nom et, si besoin, par les
 *    sections au-dessus (« Activity » ou « Your Activity », « Profile » ou « Profile And Settings », « Video Browsing History »
 *    ou « Watch History »…). Une section absente, vide ou à null ne remet rien et n'arrête rien.
 *  - Dates : « Date », « date », « TimeStamp », « CreationTime », avec ou sans « UTC » à la fin : toutes en UTC, affichées à
 *    l'heure du téléphone. L'ordre du fichier ne compte jamais (messages, j'aime et commentaires du plus récent au plus ancien,
 *    groupes, visionnages et recherches dans l'autre sens, activité hors TikTok mêlée) : tout est rangé par date.
 *  - Identifiant d'une vidéo : le nombre de « tiktokv.com/share/video/<ID>/ » ou « tiktok.com/@…/video/<ID> » ; « N/A » ou vide :
 *    aucun. Les liens eux-mêmes ne sont jamais gardés.
 *  - Jamais lus ni gardés : téléphone, e-mail, date de naissance, remplissage automatique, adresses IP, identifiants
 *    d'appareil et publicitaires (GAID, Android ID, IDFA, IDFV, DID, Web ID), historique de connexion, et liens signés des
 *    médias (photo de profil, avatar IA, couvertures, liens des publications et des autocollants).
 *  - L'activité hors TikTok est exportée deux fois (dans « Profile And Settings » et dans « Your Activity ») : un événement est
 *    identifié strictement par (TimeStamp, Source, Event), il n'est donc jamais compté deux fois.
 * Fusion : chaque élément a une clé stable (genre, seconde, empreinte de son contenu ; pour un message : conversation,
 * seconde, auteur, contenu et rang dans la seconde) ; réimporter une archive plus récente n'ajoute que les nouveautés.
 * Honnêteté : TikTok compte une vidéo dans l'historique dès qu'elle s'affiche, même une seconde. Miroir n'invente aucun
 * « temps regardé » : il compte des vidéos ouvertes, des sessions (écarts entre deux vidéos) et donne les dates réelles. */
function tiktokEngine(core) {
  'use strict';
  const VERSION = '5.7.1';
  const ACC = 'tt'; // un seul compte TikTok par appareil (le champ « a » garde la porte ouverte à plusieurs)
  const AGG_V = 1; // version des statistiques TikTok : plus ancienne → recalcul local au lancement
  const STORES = {
    tta: { keyPath: ['a', 'k', 'tm', 'h'], idx: [['at', ['a', 'tm']]], types: { v: 's', x: 's', m: 's', l: 'n', w: 's', s: 's', e: 's', u: 's', ms: 'n' } }, // activité : visionnages, j'aime, favoris, commentaires…
    ttm: { keyPath: ['a', 'c', 'tm', 'h'], idx: [['at', ['a', 'tm']]], types: { f: 's', t: 's', x: 's', v: 's', d: 's', ms: 'n' } }, // messages privés et de groupe
    ttn: { keyPath: ['a', 'date'], types: { at: 'n', F: 'a', G: 'a', B: 'a' } },                                       // réseau (abonnés, abonnements, bloqués), un par export
    ttacc: { keyPath: 'u', types: { user: 's', name: 's', region: 's', imports: 'a' } },                                               // compte TikTok et historique des imports
  };
  const { h53, pathKey, LG, $t, $k } = core;
  const pad = x => String(x).padStart(2, '0');
  const dkOf = tm => { const d = new Date(tm); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
  const ymOf = tm => { const d = new Date(tm); return d.getFullYear() + '-' + pad(d.getMonth() + 1); };
  const DAY = 86400000;
  // Deux vidéos à plus de 10 minutes d'écart : deux sessions. Dans une session, l'écart entre deux vidéos est donc plafonné.
  const SESSION_GAP = 10 * 60000;

  /* ---------- Lecture tolérante des champs ---------- */
  const kn = k => String(k).toLowerCase().replace(/[^a-z0-9]/g, '');
  function fld(o, ...names) {
    if (!o || typeof o !== 'object') return undefined;
    for (const n of names) if (o[n] !== undefined) return o[n];
    const want = names.map(kn);
    for (const k of Object.keys(o)) if (want.includes(kn(k))) return o[k];
    return undefined;
  }
  const str = v => (typeof v === 'string' ? v.normalize('NFC').trim() : typeof v === 'number' ? String(v) : '');
  const isNA = s => !s || /^(n\/?a|null|none|undefined|-)$/i.test(s);
  const okTm = t => (t > 0 && t < core.lastTs() * 1000 ? t : 0); // date plausible (jamais dans l'avenir), sinon 0
  function numTime(v) {
    const x = typeof v === 'string' ? +v : v;
    if (!(x > 0)) return 0;
    return okTm(Math.floor(x > 1e17 ? x / 1e6 : x > 1e14 ? x / 1000 : x > 1e11 ? x : x > 1e9 ? x * 1000 : 0));
  }
  // « 2026-12-01 10:00:00 », « 2026-12-01 10:00:00 UTC », ISO, nombre (s, ms, µs) → ms UTC ; illisible : 0
  function ttTime(v) {
    if (v == null) return 0;
    if (typeof v === 'number') return numTime(v);
    const s = String(v).trim();
    if (isNA(s)) return 0;
    if (/^\d{9,17}$/.test(s)) return numTime(+s);
    const m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})[ T](\d{1,2}):(\d{2})(?::(\d{2}))?(?:[.,](\d{1,3})\d*)?\s*(?:UTC|GMT|Z|\+00:?00)?$/i);
    const t = m ? Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +(m[6] || 0), +((m[7] || '0') + '00').slice(0, 3)) : Date.parse(s);
    return okTm(t);
  }
  const whenOf = it => ttTime(fld(it, 'Date', 'TimeStamp', 'CreationTime', 'Creation Time', 'Time'));
  // Nombre écrit en texte : « 1234 », « 1 234 », « 1,234 », « 1.2K », « 3M » → entier ; illisible : null
  function intOf(v) {
    if (typeof v === 'number') return Number.isFinite(v) && v >= 0 ? Math.round(v) : null;
    const s = String(v == null ? '' : v).trim().replace(/[\s\u00a0\u202f'’_]/g, '');
    if (isNA(s)) return null;
    let m = s.match(/^(\d+(?:[.,]\d+)?)([kmb])$/i);
    if (m) return Math.round(+m[1].replace(',', '.') * { k: 1e3, m: 1e6, b: 1e9 }[m[2].toLowerCase()]);
    if ((m = s.match(/^\d{1,3}(?:[.,]\d{3})+$/))) return +s.replace(/[.,]/g, '');
    if (/^\d+(?:\.0+)?$/.test(s)) return Math.round(+s);
    return null;
  }

  /* ---------- Vidéos, liens et contenus ---------- */
  function videoId(link) {
    const s = str(link);
    if (isNA(s)) return '';
    const m = s.match(/tiktokv?\.com\/(?:share\/video|@[^/?#\s]*\/video|v)\/(\d{6,25})/i) || s.match(/[?&](?:item_id|share_item_id)=(\d{6,25})/i);
    return m ? m[1] : '';
  }
  // Liens signés ou de serveurs de médias (photo, autocollant, couverture) : jamais gardés
  const CDN = /tiktokcdn(?:-[a-z]+)?\.com|ibyteimg\.com|byteimg\.com|muscdn\.com|byteoversea|bytecdn|ttwstatic|akamaized\.net|[?&]x-(?:expires|signature)=|[?&]signature=/i;
  const URL_RE = /\bhttps?:\/\/[^\s]+|\bwww\.[^\s]+/gi;
  const URL_ONLY = /^(?:https?:\/\/|www\.)\S+$/i;
  const hostOf = u => { const m = String(u).match(/^(?:https?:\/\/)?(?:www\.|m\.|vm\.|vt\.)?([^/?#\s:]+)/i); return m ? m[1].toLowerCase() : ''; };
  const scrubCdn = x => x.replace(URL_RE, u => (CDN.test(u) ? '[média]' : u));
  // Contenu d'un message : T texte écrit, V vidéo TikTok partagée (avec son identifiant), L autre lien (seul son site est
  // gardé), K autocollant ou média (lien signé, jamais gardé), O vide ou illisible
  function msgClass(raw) {
    const x = str(raw);
    if (!x) return { t: 'O' };
    if (URL_ONLY.test(x)) {
      if (CDN.test(x)) return { t: 'K' };
      const id = videoId(x);
      if (id) return { t: 'V', v: id };
      return { t: 'L', d: hostOf(x) || 'lien' };
    }
    return { t: 'T', x: scrubCdn(x) };
  }
  const KIND_FR = LG.keep(() => ({ T: $t('messages écrits'), V: $t('vidéos TikTok partagées'), L: $t('liens'), K: $t('autocollants et médias'), O: $t('autres') }));

  /* ---------- Reconnaissance ---------- */
  const TT_JSON = /(^|\/)user_data(?:_tiktok)?(?:\s*\(\d+\))?\.json$/;
  const TT_TXT = /(^|\/)(?:activity|your activity|direct messages?|profile|profile and settings|likes and favorites|comments?|posts?|videos?|ads and data|app settings|tiktok live|tiktok shopping|income plus wallet transactions)\/(?:[^/]+\/)*[^/]+\.txt$/;
  const TT_HEAD = /"(Ads and data|App Settings|Direct Messages?|Likes and Favorites|Profile And Settings|Your Activity|Video Browsing History|Watch History|ItemFavoriteList|FavoriteVideoList|ProfileMap|FansList|Like List|TikTok Live|TikTok Shopping|Income Plus Wallet Transactions|OffTikTokActivityDataList)"\s*:/g;
  function singleIsTT(z) {
    if (TT_JSON.test(pathKey(z.name))) return true;
    const h = String(z.head || '');
    if (!/^\s*\{/.test(h.replace(/^\uFEFF/, ''))) return false;
    const keys = new Set([...h.matchAll(TT_HEAD)].map(m => m[1]));
    return keys.size >= 2 || (keys.size === 1 && /tiktok/i.test(h));
  }
  function detect(z) {
    if (z.single) return singleIsTT(z) ? 45 : 0;
    let s = /tiktok/i.test(z.name) ? 20 : 0, hit = 0;
    for (const e of z.entries) { const p = pathKey(e.name); if (TT_JSON.test(p)) { s += 40; hit++; } else if (TT_TXT.test(p)) { s += 3; hit++; } }
    return hit ? s : 0;
  }
  // Chemin d'une liste → genre. Sa dernière clé la désigne ; les sections au-dessus la précisent quand il le faut.
  // W visionnage, L j'aime, F favoris, R republications, S partages, Q recherches, C commentaires, P publications,
  // V vues du profil, O activité hors TikTok ; nF abonnés, nG abonnements, nB bloqués ; fs / fe sons et effets favoris ;
  // dm / gc discussions à deux et de groupe
  function listKind(path) {
    const n = path.length, last = kn(path[n - 1] || ''), par = kn(path[n - 2] || ''), up = path.slice(0, -1).map(kn).join('/');
    switch (last) {
      case 'videolist': return /watchhistory|videobrowsinghistory|browsinghistory/.test(up) ? 'W' : /(^|\/)(posts?|videos?)(\/|$)/.test(up) ? 'P' : null;
      case 'itemfavoritelist': case 'likelist': return 'L';
      case 'favoritevideolist': return 'F';
      case 'favoritesoundlist': case 'favoritesoundslist': return 'fs';
      case 'favoriteeffectslist': case 'favoriteeffectlist': return 'fe';
      case 'repostlist': return 'R';
      case 'commentslist': case 'commentlist': return 'C';
      case 'searchlist': return 'Q';
      case 'sharehistorylist': return 'S';
      case 'fanslist': case 'followerlist': return 'nF';
      case 'following': case 'followinglist': return 'nG';
      case 'blocklist': case 'blockedlist': return 'nB';
      case 'profileviewlist': return 'V';
      case 'offtiktokactivitydatalist': return 'O';
      default:
    }
    if (par === 'chathistory') return 'dm';
    if (par === 'groupchat') return 'gc';
    return null;
  }
  // Sections jamais parcourues : données sensibles ou sans intérêt ici (aucune valeur n'y est décodée)
  const SKIP = /^(autofill|loginhistory|devices?|purchasehistory|paymentinformation|payment|wallet|incomepluswallettransactions|accountinfo)$/;
  function want(path, t) {
    const last = kn(path[path.length - 1] || '');
    if (t === 'a') return listKind(path) ? 1 : 0;
    // Valeur simple : seulement les champs retenus du profil et du résumé (téléphone, e-mail, date de naissance, photo…
    // ne sont jamais décodés)
    if (t === 's') { const map = kn(path[path.length - 2] || ''); return map === 'profilemap' ? !!PROFILE_KEYS[last] : map === 'activitysummarymap' ? !!SUMMARY_KEYS[last] : false; }
    if (SKIP.test(last)) return 0;
    return last === 'profilemap' || last === 'activitysummarymap' ? 2 : 1;
  }
  // Profil : seulement ces champs (jamais téléphone, e-mail, date de naissance, photo, identifiants)
  const PROFILE_KEYS = { __proto__: null, username: 'user', displayname: 'name', nickname: 'name', followercount: 'followers', followingcount: 'following', likesreceived: 'likes', accountregion: 'region' };
  const SUMMARY_KEYS = { __proto__: null, videoswatchedtotheendsinceaccountregistration: 'watchedEnd', videoscommentedonsinceaccountregistration: 'commented', videossharedsinceaccountregistration: 'shared' };
  function scalar(R, path, v) {
    const map = kn(path[path.length - 2] || ''), key = kn(path[path.length - 1] || '');
    if (map === 'profilemap') {
      const f = PROFILE_KEYS[key];
      if (!f) return;
      if (f === 'user' || f === 'name' || f === 'region') { const s = str(v); if (s && !isNA(s)) R.prof[f] = s; }
      else { const x = intOf(v); if (x != null) R.prof[f] = x; }
    } else if (map === 'activitysummarymap') {
      const f = SUMMARY_KEYS[key];
      if (f) { const x = intOf(v); if (x != null) R.sum[f] = x; }
    }
  }
  // « Chat History with alice: » → « alice » ; « Group Chat with 7234: » → « 7234 »
  const convName = key => str(key).replace(/^(?:chat history with|group chat with|historique (?:de discussion )?avec|discussion de groupe avec)\s*/i, '').trimEnd().replace(/:$/, '').trim().slice(0, 1000);

  /* ---------- Conversion des éléments en enregistrements ---------- */
  const newRead = () => ({ ranks: new Map(), rankConv: null, prof: {}, sum: {}, net: { nF: null, nG: null, nB: null }, fav: { fs: null, fe: null }, latest: 0, partner: new Map(), offKeys: new Set(), offSeen: 0 });
  function rankOf(R, conv, k) {
    if (R.rankConv !== conv) { R.rankConv = conv; R.ranks.clear(); }
    const n = R.ranks.get(k) || 0;
    R.ranks.set(k, n + 1);
    return n;
  }
  function actRec(k, it, a) {
    if (!it || typeof it !== 'object') return null;
    const full = whenOf(it);
    if (!full) return null;
    const tm = Math.floor(full / 1000) * 1000, r = { a, k, tm, h: '' };
    let key = '';
    if (k === 'W' || k === 'L' || k === 'F' || k === 'R') {
      const link = str(fld(it, 'Link', 'VideoLink', 'Video Link', 'Url'));
      const id = videoId(link);
      if (id) r.v = id;
      key = id || (isNA(link) ? '' : h53(link.replace(/[?#].*$/, '')));
    } else if (k === 'S') {
      const id = videoId(fld(it, 'Link', 'Url')), what = str(fld(it, 'SharedContent', 'Shared Content', 'Content')), how = str(fld(it, 'Method', 'ShareMethod'));
      if (id) r.v = id;
      if (what && !isNA(what) && !URL_ONLY.test(what)) r.x = what.slice(0, 60);
      if (how && !isNA(how)) r.m = how.slice(0, 60);
      key = [id, r.x || '', r.m || ''].join('|');
    } else if (k === 'Q') {
      const q = str(fld(it, 'SearchTerm', 'Search Term', 'Term', 'Query'));
      if (isNA(q)) return null;
      r.x = q;
      key = q;
    } else if (k === 'C') {
      const c = str(fld(it, 'comment', 'Comment', 'Content', 'Text'));
      if (!c) return null;
      const id = videoId(fld(it, 'originalPostUrl', 'OriginalPostUrl', 'url', 'Link', 'VideoLink'));
      r.x = scrubCdn(c);
      if (id) r.v = id;
      key = c + '|' + id;
    } else if (k === 'P') {
      // Jamais le lien de la vidéo (serveur de médias, signé), la couverture ni les autocollants
      const title = str(fld(it, 'Title', 'Description', 'Desc')), likes = intOf(fld(it, 'Likes', 'LikeCount')), who = str(fld(it, 'WhoCanView', 'Who Can View')), sound = str(fld(it, 'Sound', 'Music'));
      if (title && !isNA(title)) r.x = scrubCdn(title);
      if (likes != null) r.l = likes;
      if (who && !isNA(who)) r.w = who.slice(0, 40);
      if (sound && !isNA(sound) && !URL_ONLY.test(sound)) r.s = sound.slice(0, 120);
      key = (r.x || '') + '|' + (r.s || '');
    } else if (k === 'V') {
      const u = str(fld(it, 'Username', 'UserName', 'User'));
      if (isNA(u)) return null;
      r.u = u;
      key = u;
    } else if (k === 'O') {
      const src = str(fld(it, 'Source')), ev = str(fld(it, 'Event'));
      r.s = isNA(src) ? '' : src.slice(0, 120); r.e = isNA(ev) ? '' : ev.slice(0, 80);
      key = r.s + '|' + r.e;
    } else return null;
    if (full - tm) r.ms = full - tm;
    // Seconde + contenu (+ millisecondes si TikTok les donne) : un même élément a toujours la même clé, d'un export à l'autre
    r.h = h53(k + '|' + key + '|' + (r.ms || 0)).slice(0, 8);
    return r;
  }
  function netRow(it) {
    if (!it || typeof it !== 'object') return null;
    const u = str(fld(it, 'UserName', 'Username', 'User'));
    if (isNA(u)) return null;
    return [u, whenOf(it)];
  }
  function msgRec(c, it, R, a) {
    if (!it || typeof it !== 'object') return null;
    const full = whenOf(it);
    if (!full) return null;
    const tm = Math.floor(full / 1000) * 1000, f = str(fld(it, 'From', 'Sender'));
    const cl = msgClass(fld(it, 'Content', 'Message', 'Text'));
    const r = { a, c, tm, h: '', f, t: cl.t };
    if (cl.x) r.x = cl.x;
    if (cl.v) r.v = cl.v;
    if (cl.d) r.d = cl.d;
    const sig = f + '|' + cl.t + '|' + (cl.v || cl.d || (cl.x ? h53(cl.x) : ''));
    r.h = h53(sig + '|' + rankOf(R, c, tm + '|' + sig)).slice(0, 8);
    if (full - tm) r.ms = full - tm;
    return r;
  }
  // Propriétaire du compte sans profil : dans une discussion à deux « avec X », tout auteur autre que X est toi.
  // Celui qu'on retrouve ainsi dans le plus de discussions l'emporte (puis le plus de messages).
  function guessMe(partner) {
    let best = null;
    for (const [u, v] of partner) if (!best || v.convs.size > best[1].convs.size || (v.convs.size === best[1].convs.size && v.n > best[1].n)) best = [u, v];
    return best ? best[0] : '';
  }
  function notePartner(R, c, f) {
    if (!f || c.slice(2).toLowerCase() === f.toLowerCase()) return;
    let v = R.partner.get(f);
    if (!v) R.partner.set(f, (v = { convs: new Set(), n: 0 }));
    v.convs.add(c); v.n++;
  }

  /* ---------- Import ---------- */
  const TXT_ONLY = $k("Archive TikTok au format TXT : Miroir ne lit que le format JSON. Dans TikTok : Profil › menu ☰ › Paramètres et confidentialité › Compte › Télécharger tes données, choisis « Toutes les données » et le format JSON, puis demande les données. Quand elles sont prêtes, télécharge-les sans tarder : le lien expire au bout de 4 jours. Rien n'a été importé.");
  // « TikTok_Data_1734567890.zip » : date de l'export d'après le nom
  const dateFromName = nm => { const m = String(nm || '').match(/(\d{10,13})/); if (!m || !/tiktok/i.test(nm)) return ''; const t = numTime(+m[1]); return t ? dkOf(t) : ''; };
  const swallow = q => { q.onerror = ev => { ev.preventDefault(); ev.stopPropagation(); }; };
  // Ajout sans doublon : clés déjà en base (lues par plage de dates, genre par genre ou conversation par conversation) écartées.
  // over(r) : élément déjà connu à remettre à jour quand même (le nombre de j'aime d'une publication, d'après un export plus récent)
  async function addBatch(db, store, recs, over) {
    if (!recs.length) return {};
    const grp = store === 'tta' ? r => r.k : r => r.c, keyOf = r => [r.a, grp(r), r.tm, r.h].join('\u0001');
    const uniq = new Map();
    for (const r of recs) { const k = keyOf(r); if (!uniq.has(k)) uniq.set(k, r); }
    const groups = new Map();
    for (const r of uniq.values()) { const g = grp(r), L = groups.get(g); if (L) L.push(r); else groups.set(g, [r]); }
    const known = new Set();
    for (const [g, L] of groups) {
      let lo = Infinity, hi = -Infinity;
      for (const r of L) { if (r.tm < lo) lo = r.tm; if (r.tm > hi) hi = r.tm; }
      for (const k of await core.reqP(db.transaction(store).objectStore(store).getAllKeys(IDBKeyRange.bound([L[0].a, g, lo], [L[0].a, g, hi, []])))) known.add(k.join('\u0001'));
    }
    const fresh = [...uniq.values()].filter(r => !known.has(keyOf(r)));
    const upd = over ? [...uniq.values()].filter(r => known.has(keyOf(r)) && over(r)) : [];
    const added = {};
    if (!fresh.length && !upd.length) return added;
    const t = db.transaction(store, 'readwrite'), os = t.objectStore(store);
    for (const r of fresh) { swallow(os.add(r)); const g = store === 'tta' ? r.k : 'm'; added[g] = (added[g] || 0) + 1; }
    for (const r of upd) os.put(r);
    await core.txDone(t);
    return added;
  }
  // Premier passage, sans rien décoder d'autre que le profil : à qui appartient cette archive ?
  async function ownerOf(x) {
    const P = {};
    const s = await core.entryStream(x.z.file, x.e);
    await core.jsonDeep(s, items => { for (const [p, v, k] of items) if (k === 's' && kn(p[p.length - 2] || '') === 'profilemap' && kn(p[p.length - 1]) === 'username') P.user = str(v); },
      (p, t) => (t === 'a' ? 0 : t === 's' ? kn(p[p.length - 1]) === 'username' : SKIP.test(kn(p[p.length - 1] || '')) ? 0 : kn(p[p.length - 1] || '') === 'profilemap' ? 2 : 1));
    return P.user || '';
  }
  const KINDS = ['W', 'L', 'F', 'R', 'S', 'Q', 'C', 'P', 'V', 'O'];
  // Paquet remis par jsonDeep → enregistrements d'activité (A) et messages (M) ; profil, résumé, réseau et favoris notés dans R.
  // Pur (sans base) : les tests le font tourner sur un vrai fichier découpé au hasard.
  function takeItems(items, R, a, seen, periodW) {
    const A = [], M = [];
    for (const [path, v, kind] of items) {
      if (kind === 's') { scalar(R, path, v); continue; }
      const k = listKind(path);
      if (!k) continue;
      if (k === 'dm' || k === 'gc') {
        const c = (k === 'gc' ? 'g:' : 'd:') + convName(path[path.length - 1]);
        if (c.length < 3) continue;
        const r = msgRec(c, v, R, a);
        if (!r) { if (v && typeof v === 'object' && !whenOf(v)) R.undated = (R.undated || 0) + 1; continue; }
        if (k === 'dm') notePartner(R, c, r.f);
        M.push(r);
        if (r.tm > R.latest) R.latest = r.tm;
        continue;
      }
      if (k[0] === 'n') { const r = netRow(v); if (r) (R.net[k] || (R.net[k] = [])).push(r); continue; }
      if (k === 'fs' || k === 'fe') { if (v != null) R.fav[k] = (R.fav[k] || 0) + 1; continue; }
      const r = actRec(k, v, a);
      if (!r) { if (v && typeof v === 'object' && !whenOf(v)) R.undated = (R.undated || 0) + 1; continue; }
      if (seen) seen[k]++;
      if (k === 'O') { R.offSeen++; R.offKeys.add(r.tm + '|' + r.h); }
      if (k === 'W' && periodW) { if (!periodW[0] || r.tm < periodW[0]) periodW[0] = r.tm; if (r.tm > periodW[1]) periodW[1] = r.tm; }
      if (r.tm > R.latest && k !== 'O' && k !== 'V') R.latest = r.tm;
      A.push(r);
    }
    if (seen) seen.m += M.length;
    return { A, M };
  }
  // Choix de jsonDeep pour un fichier ; une liste du réseau ou des favoris ouverte (même vide) est connue pour cet export
  const wantFor = R => (path, t) => {
    const w = want(path, t);
    if (t === 'a' && w) { const k = listKind(path); if (k && k[0] === 'n' && !R.net[k]) R.net[k] = []; if ((k === 'fs' || k === 'fe') && R.fav[k] == null) R.fav[k] = 0; }
    return w;
  };
  async function importArchives(db, zips, io) {
    const a = ACC, at = Date.now();
    const files = [];
    let txt = 0, media = 0, mediaSize = 0, size = 0;
    for (const z of zips) {
      size += z.size;
      for (const e of z.entries) {
        const p = pathKey(e.name);
        if (z.single || TT_JSON.test(p)) files.push({ z, e, date: dateFromName(z.name) });
        else if (TT_TXT.test(p) || /\.txt$/.test(p)) txt++;
        else { media++; mediaSize += e.usize || 0; }
      }
    }
    if (!files.length) throw new Error(txt ? TXT_ONLY : $t("Aucun fichier de données TikTok (user_data_tiktok.json) dans cette archive. Rien n'a été importé."));
    // Plusieurs exports d'un coup : le plus ancien d'abord, pour que le plus récent ait le dernier mot
    files.sort((p, q) => (p.date || '9') < (q.date || '9') ? -1 : (p.date || '9') > (q.date || '9') ? 1 : 0);
    const prevAcc = (await core.getOne(db, 'ttacc', a)) || null;
    // Un seul compte TikTok par téléphone : une archive d'un autre compte n'est jamais mêlée à la base (vérifié avant d'écrire)
    if ((prevAcc && prevAcc.user) || files.length > 1) {
      const users = new Set();
      for (const x of files) { io.progress({ phase: 'mod', label: 'TikTok', text: $t('Vérification du compte…'), done: 0, total: 0, bytes: 0, totalBytes: 1 }); const u = await ownerOf(x).catch(() => ''); if (u) users.add(u.toLowerCase()); }
      const other = prevAcc && prevAcc.user ? [...users].find(u => u !== prevAcc.user.toLowerCase()) : null;
      if (other) throw new Error($t`Cette archive est celle de @${other}, mais Miroir contient déjà le TikTok de @${prevAcc.user}. Pour changer de compte, efface d'abord TikTok dans les Réglages. Rien n'a été importé.`);
      if (users.size > 1) throw new Error($t`Ces archives viennent de comptes TikTok différents (${[...users].map(u => '@' + u).join(', ')}). Importe-les une par une, un seul compte par téléphone. Rien n'a été importé.`);
    }
    const prevMax = ((prevAcc && prevAcc.imports) || []).reduce((m, i) => (i.date > m ? i.date : m), '');
    const totalBytes = files.reduce((t, x) => t + (x.e.csize || 0), 0) || 1;
    const seen = Object.fromEntries(KINDS.concat(['m']).map(k => [k, 0])), added = Object.fromEntries(KINDS.concat(['m']).map(k => [k, 0]));
    const errors = [];
    let undated = 0, bytes = 0, lastPost = 0, offDup = 0, date = '', older = false, net = null, prof = null, user = (prevAcc && prevAcc.user) || '';
    const periodW = [0, 0];
    const post = (text, force) => { const now = Date.now(); if (force || now - lastPost > 120) { lastPost = now; io.progress({ phase: 'mod', label: 'TikTok', text, done: Object.values(seen).reduce((t, v) => t + v, 0), total: 0, bytes, totalBytes }); } };
    for (const x of files) {
      const R = newRead(), olderFile = !!prevMax && !!x.date && x.date < prevMax;
      post($t`Lecture de ${x.e.name}`, true);
      try {
        const s = await core.entryStream(x.z.file, x.e, nb => { bytes += nb; });
        await core.jsonDeep(s, async items => {
          const { A, M } = takeItems(items, R, a, seen, periodW);
          const ad = await addBatch(db, 'tta', A, olderFile ? null : r => r.k === 'P'), am = await addBatch(db, 'ttm', M);
          for (const [k, v] of Object.entries(ad)) added[k] += v;
          added.m += am.m || 0;
          post($t`Lecture de ${x.e.name}`);
        }, wantFor(R));
      } catch (e) { errors.push(x.e.name + ' : ' + core.why(e)); R.net = {}; } // listes peut-être coupées en route : les absents passeraient pour des départs
      offDup += R.offSeen - R.offKeys.size; undated += R.undated || 0;
      const fileUser = R.prof.user || guessMe(R.partner) || '';
      if (!user && fileUser) user = fileUser;
      const d = x.date || (R.latest ? dkOf(R.latest) : core.ymd(at / 1000));
      const old = !!prevMax && d < prevMax;
      if (!date || d > date) { date = d; older = old; }
      // Réseau : un instantané daté par export (seules les listes présentes dans l'export)
      if (R.net.nF || R.net.nG || R.net.nB) {
        const srt = L => (L ? L.sort((p, q) => p[1] - q[1] || (p[0] < q[0] ? -1 : 1)) : null);
        net = { a, date: d, at, F: srt(R.net.nF), G: srt(R.net.nG), B: srt(R.net.nB) };
        await core.putOne(db, 'ttn', net);
      }
      // Profil et compteurs depuis l'inscription : le plus récent l'emporte, un export plus ancien ne remplace rien
      if (Object.keys(R.prof).length || Object.keys(R.sum).length || R.fav.fs != null || R.fav.fe != null) {
        prof = Object.assign({}, R.prof, { sum: R.sum, favSounds: R.fav.fs, favEffects: R.fav.fe });
        const cur = await core.kvGet(db, 'ttprof|' + a);
        if (!cur || !cur.date || cur.date <= d) await core.kvSet(db, 'ttprof|' + a, { date: d, v: prof });
      }
    }
    if (!errors.length && !undated && !prof && !net && !Object.values(seen).some(Boolean)) errors.push(files[0].e.name + ' : ' + $t('aucune donnée TikTok reconnue'));
    const acct = Object.assign({ u: a, user: '', name: '', imports: [] }, prevAcc || {});
    if (user && !acct.user) acct.user = user;
    if (prof && !older) { if (prof.name) acct.name = prof.name; if (prof.region) acct.region = prof.region; }
    const known = Object.fromEntries(Object.keys(seen).map(k => [k, Math.max(0, seen[k] - added[k] - (k === 'O' ? offDup : 0))]));
    const netN = net ? { F: net.F ? net.F.length : null, G: net.G ? net.G.length : null, B: net.B ? net.B.length : null } : null;
    acct.imports = (acct.imports || []).concat([{ at, date, older, parts: zips.map(z => z.name), size, media, mediaSize, txt, added, seen, offDup, net: netN, errors: errors.length }]);
    await core.putOne(db, 'ttacc', acct);
    await aggregate(db, a, io);
    return { date, older, parts: zips.length, size, media, mediaSize, txt, added, known, seen, offDup, undated, net: netN, periodW, user: acct.user, name: acct.name, errors };
  }

  /* ---------- Statistiques ----------
   * Calcul pur (testable sans navigateur) sur toute la réserve. Tout est retrié par date ici : l'ordre d'arrivée ne compte pas.
   * Rien n'est estimé : sans la donnée, pas de chiffre ; une vidéo de l'historique est une vidéo ouverte, pas une durée. */
  const TOP = 300;
  // Ordre du temps ; à la même seconde, un ordre fixe (l'empreinte) : le résultat ne dépend jamais de l'ordre d'arrivée
  const bySec = (x, y) => x.tm - y.tm || (x.ms || 0) - (y.ms || 0) || (x.h < y.h ? -1 : x.h > y.h ? 1 : 0);
  const byN = (x, y) => y[1] - x[1] || (x[0] < y[0] ? -1 : x[0] > y[0] ? 1 : 0);
  const median = L => { if (!L.length) return null; const s = L.slice().sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
  const span = L => (L.length ? [L[0].tm, L[L.length - 1].tm] : [0, 0]);
  function monthsOf(L) { const m = {}; for (const r of L) { const k = ymOf(r.tm); m[k] = (m[k] || 0) + 1; } return m; }
  const lc = s => String(s || '').toLowerCase();
  // Sessions de visionnage : une nouvelle commence après plus de SESSION_GAP sans vidéo
  function sessionsOf(W) {
    const S = [], gaps = [];
    let cur = null;
    for (const r of W) {
      const t = r.tm + (r.ms || 0);
      if (!cur || t - cur.to > SESSION_GAP) { cur = { from: t, to: t, n: 1 }; S.push(cur); } else { gaps.push(t - cur.to); cur.to = t; cur.n++; }
    }
    return { S, gaps };
  }
  const SIZES = [[1, 1, $k('1 vidéo')], [2, 5, $k('2 à 5')], [6, 20, $k('6 à 20')], [21, 50, $k('21 à 50')], [51, 100, $k('51 à 100')], [101, Infinity, $k('plus de 100')]];
  function buildAgg(A, M, N, X) {
    X = X || {};
    const by = {};
    for (const k of KINDS) by[k] = [];
    for (const r of A) if (by[r.k]) by[r.k].push(r);
    for (const k of KINDS) by[k].sort(bySec);
    const Ms = M.slice().sort(bySec);
    const prof = X.profile || null;
    const me = (prof && prof.user) || X.me || '';
    const isMe = f => !!me && lc(f) === lc(me);
    const out = { v: AGG_V, at: Date.now(), me, profile: prof, session: SESSION_GAP };
    // Ce que couvre l'archive : la vraie période de chaque liste (l'historique de visionnage est souvent le plus court)
    out.period = {};
    out.n = {};
    for (const k of KINDS) { out.period[k] = span(by[k]); out.n[k] = by[k].length; }
    out.period.m = span(Ms); out.n.m = Ms.length;
    // Horloge : toutes tes actions datées (vidéos ouvertes, j'aime, favoris, commentaires, recherches, partages, republications,
    // publications, messages envoyés)
    const hours = new Array(24).fill(0), heat = new Array(168).fill(0), nights = new Map(), days = {}, monthsAll = {};
    let night = 0, nAct = 0;
    const hit = tm => {
      const d = new Date(tm), h = d.getHours(), dk = dkOf(tm);
      hours[h]++; heat[((d.getDay() + 6) % 7) * 24 + h]++; nAct++;
      days[dk] = (days[dk] || 0) + 1; const ym = dk.slice(0, 7); monthsAll[ym] = (monthsAll[ym] || 0) + 1;
      if (h < 5) { night++; nights.set(dk, (nights.get(dk) || 0) + 1); }
    };
    for (const k of ['W', 'L', 'F', 'R', 'S', 'Q', 'C', 'P']) for (const r of by[k]) hit(r.tm);
    for (const r of Ms) if (isMe(r.f)) hit(r.tm);
    let bestNight = null;
    for (const [dk, v] of nights) if (!bestNight || v > bestNight.n) bestNight = { dk, n: v };
    let bestDay = null;
    for (const [dk, v] of Object.entries(days)) if (!bestDay || v > bestDay.n) bestDay = { dk, n: v };
    out.clock = { n: nAct, hours, heat, night, bestNight, bestDay, days, months: monthsAll };
    // Visionnage : vidéos ouvertes, sessions, cadence
    const W = by.W;
    if (W.length) {
      const { S, gaps } = sessionsOf(W);
      const wh = new Array(24).fill(0), wheat = new Array(168).fill(0), wdays = {};
      for (const r of W) { const d = new Date(r.tm); wh[d.getHours()]++; wheat[((d.getDay() + 6) % 7) * 24 + d.getHours()]++; const dk = dkOf(r.tm); wdays[dk] = (wdays[dk] || 0) + 1; }
      let wBest = null;
      for (const [dk, v] of Object.entries(wdays)) if (!wBest || v > wBest.n) wBest = { dk, n: v };
      const perDay = {};
      for (const s of S) { const dk = dkOf(s.from); perDay[dk] = (perDay[dk] || 0) + 1; }
      const ids = new Set(W.map(r => r.v).filter(Boolean));
      out.watch = { n: W.length, distinct: ids.size, first: W[0].tm, last: W[W.length - 1].tm, months: monthsOf(W), hours: wh, heat: wheat, days: Object.keys(wdays).length, bestDay: wBest,
        sessions: S.length, perSession: median(S.map(s => s.n)), meanSession: Math.round((10 * W.length) / S.length) / 10, gap: median(gaps), perDay: median(Object.values(perDay)),
        sizes: SIZES.map(([lo, hi, l]) => [l, S.filter(s => s.n >= lo && s.n <= hi).length]),
        top: S.slice().sort((x, y) => y.n - x.n || y.to - y.from - (x.to - x.from)).slice(0, 20).map(s => [s.from, s.to, s.n]),
        night: W.filter(r => new Date(r.tm).getHours() < 5).length };
    }
    // J'aime et favoris dans le temps
    const likeAt = new Map(), favAt = new Map();
    for (const r of by.L) if (r.v && !likeAt.has(r.v)) likeAt.set(r.v, r.tm);
    for (const r of by.F) if (r.v && !favAt.has(r.v)) favAt.set(r.v, r.tm);
    out.likes = { n: by.L.length, first: out.period.L[0], last: out.period.L[1], months: monthsOf(by.L) };
    out.favs = { n: by.F.length, first: out.period.F[0], last: out.period.F[1], months: monthsOf(by.F), sounds: prof ? prof.favSounds : null, effects: prof ? prof.favEffects : null };
    // Commentaires, recherches, republications, partages, publications
    const words = new Map();
    for (const r of by.C) if (r.x) core.eachWord(r.x, w => words.set(w, (words.get(w) || 0) + 1));
    out.comments = { n: by.C.length, first: out.period.C[0], last: out.period.C[1], months: monthsOf(by.C), words: [...words].sort(byN).slice(0, 30),
      recent: by.C.slice(-TOP).reverse().map(r => [r.tm, r.h, r.x, r.v || '']) };
    const terms = new Map();
    for (const r of by.Q) { const t = core.normText(r.x).trim(); if (!t) continue; let e = terms.get(t); if (!e) terms.set(t, (e = [r.x, 0, 0])); e[1]++; if (r.tm > e[2]) { e[2] = r.tm; e[0] = r.x; } }
    out.searches = { n: by.Q.length, first: out.period.Q[0], last: out.period.Q[1], months: monthsOf(by.Q), distinct: terms.size,
      top: [...terms.values()].sort((x, y) => y[1] - x[1] || y[2] - x[2]).slice(0, 50), recent: by.Q.slice(-TOP).reverse().map(r => [r.tm, r.x]) };
    out.reposts = { n: by.R.length, first: out.period.R[0], last: out.period.R[1], months: monthsOf(by.R) };
    const how = new Map(), whatS = new Map();
    for (const r of by.S) { const m0 = r.m || 'inconnu'; how.set(m0, (how.get(m0) || 0) + 1); const w0 = r.x || 'inconnu'; whatS.set(w0, (whatS.get(w0) || 0) + 1); }
    out.shares = { n: by.S.length, first: out.period.S[0], last: out.period.S[1], months: monthsOf(by.S), how: [...how].sort(byN), what: [...whatS].sort(byN) };
    const vis = new Map();
    for (const r of by.P) { const w0 = r.w || 'inconnu'; vis.set(w0, (vis.get(w0) || 0) + 1); }
    const posts = by.P.map(r => [r.tm, r.x || '', r.l == null ? null : r.l, r.w || '', r.s || '']);
    out.posts = { n: by.P.length, first: out.period.P[0], last: out.period.P[1], months: monthsOf(by.P), likes: posts.reduce((t, p) => t + (p[2] || 0), 0), vis: [...vis].sort(byN),
      best: posts.slice().sort((x, y) => (y[2] || 0) - (x[2] || 0))[0] || null, list: posts.slice().reverse() };
    // Messages : discussions à deux et groupes, messages écrits et vidéos partagées, vidéos reçues finies dans tes j'aime ou favoris
    const convs = new Map();
    const cv = c => { let o = convs.get(c); if (!o) convs.set(c, (o = { c, g: c[0] === 'g', name: c.slice(2), n: 0, me: 0, th: 0, k: { T: [0, 0], V: [0, 0], L: [0, 0], K: [0, 0], O: [0, 0] }, first: 0, last: 0, who: new Map(), months: {}, hours: new Array(24).fill(0), days: new Set(), vin: new Map() })); return o; };
    const dom = new Map();
    for (const r of Ms) {
      const o = cv(r.c), mine = isMe(r.f);
      o.n++; if (mine) o.me++; else o.th++;
      (o.k[r.t] || o.k.O)[mine ? 0 : 1]++;
      if (!o.first) o.first = r.tm; o.last = r.tm;
      if (!mine && r.f) o.who.set(r.f, (o.who.get(r.f) || 0) + 1);
      const ym = ymOf(r.tm); o.months[ym] = (o.months[ym] || 0) + 1; o.hours[new Date(r.tm).getHours()]++; o.days.add(dkOf(r.tm));
      if (r.t === 'V' && r.v && !mine && !o.vin.has(r.v)) o.vin.set(r.v, r.tm);
      if (r.t === 'L' && r.d) dom.set(r.d, (dom.get(r.d) || 0) + 1);
    }
    const P = {}, ranks = [], groups = [];
    const tot = { n: Ms.length, me: 0, th: 0, k: { T: [0, 0], V: [0, 0], L: [0, 0], K: [0, 0], O: [0, 0] }, vin: 0, liked: 0, faved: 0, either: 0, after: 0 };
    const back = [];
    for (const o of convs.values()) {
      tot.me += o.me; tot.th += o.th;
      for (const t of Object.keys(tot.k)) { tot.k[t][0] += o.k[t][0]; tot.k[t][1] += o.k[t][1]; }
      // Vidéos envoyées par l'autre (ou les autres) et retrouvées dans tes j'aime ou tes favoris
      let liked = 0, faved = 0, either = 0, after = 0;
      const hits = [];
      for (const [id, tm] of o.vin) {
        const l = likeAt.get(id) || 0, f = favAt.get(id) || 0;
        if (l) liked++; if (f) faved++;
        if (l || f) { either++; const first = Math.min(l || Infinity, f || Infinity); if (first >= tm) after++; hits.push([id, tm, l, f]); }
      }
      tot.vin += o.vin.size; tot.liked += liked; tot.faved += faved; tot.either += either; tot.after += after;
      const top = [...o.who].sort(byN)[0];
      const rec = { name: o.name, g: o.g ? 1 : 0, n: o.n, me: o.me, th: o.th, k: o.k, first: o.first, last: o.last, days: o.days.size, months: o.months, hours: o.hours,
        vin: o.vin.size, liked, faved, either, after, hits: hits.sort((x, y) => y[1] - x[1]).slice(0, 60), who: o.who.size, top: top ? [top[0], top[1]] : null };
      P[o.c] = rec;
      if (o.g) groups.push([o.c, o.name, o.n, o.me, o.who.size + (o.me ? 1 : 0), o.first, o.last, top ? [top[0], top[1]] : null]);
      else ranks.push([o.c, o.name, o.n, o.me, o.th, o.k.T[0] + o.k.T[1], o.k.V[0] + o.k.V[1], o.first, o.last]);
      if (either) back.push([o.c, o.name, either, o.vin.size, after, liked, faved]);
    }
    ranks.sort((x, y) => y[2] - x[2] || y[8] - x[8]);
    groups.sort((x, y) => y[2] - x[2]);
    back.sort((x, y) => y[2] - x[2] || y[3] - x[3]);
    out.msgs = { n: Ms.length, first: out.period.m[0], last: out.period.m[1], tot, ranks: ranks.slice(0, TOP), nPeople: ranks.length, groups, back: back.slice(0, 100), domains: [...dom].sort(byN).slice(0, 10), meKnown: !!me };
    out.P = P;
    // Réseau : la dernière liste datée (mutuels, sans retour, non suivis, bloqués), son évolution, et l'historique entre exports
    const NS = (N || []).slice().sort((p, q) => (p.date < q.date ? -1 : p.date > q.date ? 1 : 0));
    const lastOf = key => { for (let i = NS.length - 1; i >= 0; i--) if (NS[i][key]) return NS[i]; return null; };
    const sF = lastOf('F'), sG = lastOf('G'), sB = lastOf('B');
    if (sF || sG || sB || prof) {
      const asc = L => (L ? L.slice().sort((p, q) => p[1] - q[1] || (p[0] < q[0] ? -1 : p[0] > q[0] ? 1 : 0)) : null);
      const F = asc(sF && sF.F), G = asc(sG && sG.G), B = asc(sB && sB.B);
      const fm = new Map((F || []).map(r => [lc(r[0]), r])), gm = new Map((G || []).map(r => [lc(r[0]), r]));
      const both = F && G;
      const mutual = both ? (G.filter(r => fm.has(lc(r[0]))).map(r => [r[0], r[1], fm.get(lc(r[0]))[1]])) : null;
      const notBack = both ? G.filter(r => !fm.has(lc(r[0]))).map(r => [r[0], r[1]]) : null;
      const fansOnly = both ? F.filter(r => !gm.has(lc(r[0]))).map(r => [r[0], r[1]]) : null;
      const desc = L => (L ? L.slice().sort((x, y) => y[1] - x[1]) : null);
      const hist = [];
      for (const key of ['F', 'G']) {
        const L = NS.filter(s => s[key]);
        for (let i = 1; i < L.length; i++) {
          const A0 = new Set(L[i - 1][key].map(r => lc(r[0]))), B0 = new Set(L[i][key].map(r => lc(r[0])));
          hist.push({ key, from: L[i - 1].date, to: L[i].date, plus: L[i][key].filter(r => !A0.has(lc(r[0]))).map(r => r[0]), minus: L[i - 1][key].filter(r => !B0.has(lc(r[0]))).map(r => r[0]) });
        }
      }
      out.net = { dateF: sF ? sF.date : '', dateG: sG ? sG.date : '', dateB: sB ? sB.date : '', nF: F ? F.length : null, nG: G ? G.length : null, nB: B ? B.length : null,
        followers: prof && prof.followers != null ? prof.followers : null, following: prof && prof.following != null ? prof.following : null,
        mutual: desc(mutual), notBack: desc(notBack), fansOnly: desc(fansOnly), blocked: desc(B), fans: desc(F), follows: desc(G),
        monthsF: F ? monthsOf(F.filter(r => r[1]).map(r => ({ tm: r[1] }))) : {}, monthsG: G ? monthsOf(G.filter(r => r[1]).map(r => ({ tm: r[1] }))) : {},
        oldestF: F ? F.filter(r => r[1])[0] || null : null, snaps: NS.map(s => [s.date, s.F ? s.F.length : null, s.G ? s.G.length : null]), hist };
    }
    // Vues de ton profil (TikTok n'en garde que les dernières semaines)
    if (by.V.length) {
      const vw = new Map();
      for (const r of by.V) { const k = lc(r.u); let e = vw.get(k); if (!e) vw.set(k, (e = [r.u, 0, 0])); e[1]++; e[2] = r.tm; }
      out.views = { n: by.V.length, first: out.period.V[0], last: out.period.V[1], people: [...vw.values()].sort((x, y) => y[1] - x[1] || y[2] - x[2]) };
    }
    // Activité hors TikTok : partenaires (applis, sites, annonceurs) qui transmettent à TikTok ce que tu fais chez eux
    if (by.O.length) {
      const src = new Map(), ev = new Map();
      for (const r of by.O) {
        const s = r.s || $k('Source inconnue'), e = r.e || $k('Événement inconnu');
        let o = src.get(s);
        if (!o) src.set(s, (o = { n: 0, first: r.tm, last: r.tm, ev: new Map() }));
        o.n++; o.last = r.tm; o.ev.set(e, (o.ev.get(e) || 0) + 1);
        ev.set(e, (ev.get(e) || 0) + 1);
      }
      out.off = { n: by.O.length, first: out.period.O[0], last: out.period.O[1], months: monthsOf(by.O), nSources: src.size,
        sources: [...src].map(([s, o]) => [s, o.n, o.first, o.last, [...o.ev].sort(byN).slice(0, 3)]).sort(byN).slice(0, TOP),
        events: [...ev].sort(byN) };
    }
    out.days = days;
    return out;
  }
  // Texte de recherche : messages écrits, comptes (discussions, abonnés, abonnements), commentaires, recherches
  function buildCorpus(M, A, agg) {
    const lines = [], off = [], ci = [], ts = [], ref = [], me = [], msgs = [], people = [], cmts = [], srch = [];
    let pos = 0;
    const isMe = f => !!agg.me && lc(f) === lc(agg.me);
    const add = (t, kind, tm, r, mine) => { const s = core.normText(t); lines.push(s); off.push(pos); ci.push(kind); ts.push(Math.floor((tm || 0) / 1000) >>> 0); ref.push(r); me.push(mine ? 1 : 0); pos += s.length + 1; };
    for (const r of M) { if (r.t !== 'T' || !r.x) continue; const mine = isMe(r.f); add(r.x.replace(/\n/g, ' '), 0, r.tm, msgs.length, mine); msgs.push([r.c, r.tm, r.h, mine ? 1 : 0]); }
    const seen = new Set();
    const person = (u, kind, tm) => { const k = lc(u); if (!u || seen.has(k)) return; seen.add(k); add(u, 1, tm, people.length); people.push([u, kind]); };
    for (const [c, p] of Object.entries(agg.P || {})) person(p.name, c[0], p.last);
    const N = agg.net;
    if (N) for (const [L, kind] of [[N.mutual, 'm'], [N.notBack, 'G'], [N.fansOnly, 'F'], [N.blocked, 'B']]) for (const r of L || []) person(r[0], kind, r[1]);
    for (const r of A) {
      if (r.k === 'C' && r.x) { add(r.x.replace(/\n/g, ' '), 2, r.tm, cmts.length); cmts.push([r.tm, r.x, r.v || '']); }
      else if (r.k === 'Q' && r.x) { add(r.x, 3, r.tm, srch.length); srch.push([r.tm, r.x]); }
    }
    return { text: lines.join('\n'), off: Uint32Array.from(off), ci: Uint8Array.from(ci), ts: Uint32Array.from(ts), ref: Uint32Array.from(ref), me: Uint8Array.from(me), msgs, people, cmts, srch };
  }
  async function aggregate(db, a, io) {
    a = a || ACC;
    io && io.progress({ phase: 'final', text: $t('Statistiques TikTok et texte de recherche…'), done: 0, total: 1, bytes: 0, totalBytes: 1 });
    const A = await core.getAll(db, 'tta', core.prefix(a));
    const M = (await core.getAll(db, 'ttm', core.prefix(a))).sort(bySec);
    const N = await core.getAll(db, 'ttn', core.prefix(a));
    const acc = (await core.getOne(db, 'ttacc', a)) || {};
    const prof = await core.kvGet(db, 'ttprof|' + a);
    const agg = buildAgg(A, M, N, { me: acc.user || '', profile: prof ? prof.v : null });
    await core.kvSet(db, 'ttagg|' + a, agg);
    await core.kvSet(db, 'ttcorpus|' + a, buildCorpus(M, A.slice().sort(bySec), agg));
    await core.kvSet(db, 'ttaggv|' + a, AGG_V);
    return { n: A.length + M.length };
  }
  async function aggregateAll(db, io) { for (const acc of await core.getAll(db, 'ttacc')) await aggregate(db, acc.u, io); }
  // Tout effacer pour TikTok (les autres plateformes ne bougent pas)
  async function wipe(db, a) {
    a = a || ACC;
    for (const s of ['tta', 'ttm', 'ttn']) await core.delKeys(db, s, [core.prefix(a)]);
    await core.delKeys(db, 'kv', ['ttagg|' + a, 'ttcorpus|' + a, 'ttaggv|' + a, 'ttprof|' + a]);
    await core.delKeys(db, 'ttacc', [a]);
  }
  async function task(d, io) {
    const db = await core.openDB();
    try {
      if (d.op === 'aggregate') { await aggregateAll(db, io); return { ok: true }; }
      if (d.op === 'wipe') { await wipe(db, d.a); return { ok: true }; }
      throw new Error($t('opération inconnue'));
    } finally { db.close(); }
  }

  /* ---------- Pour l'interface : lectures ciblées ---------- */
  const convRecords = async (db, c, a) => (await core.getAll(db, 'ttm', core.prefix(a || ACC, c))).sort(bySec);
  async function load(db) {
    const acc = await core.getOne(db, 'ttacc', ACC);
    if (!acc) return null;
    const agg = (await core.kvGet(db, 'ttagg|' + ACC)) || null;
    if (agg) core.bare(agg.P);
    return { acc, agg };
  }
  const loadCorpus = db => core.kvGet(db, 'ttcorpus|' + ACC);
  async function stale(db) { if (!(await core.getOne(db, 'ttacc', ACC))) return false; return ((await core.kvGet(db, 'ttaggv|' + ACC)) || 0) < AGG_V; }

  // Socle commun pour croiser les plateformes (voir engine.js) : activité par mois et par jour, et les vraies personnes
  function activity(agg) {
    const C = agg && agg.clock;
    return { unit: 'actions', months: Object.assign({}, (C && C.months) || {}), days: Object.assign({}, (C && C.days) || {}) };
  }
  function people(agg) {
    return Object.entries((agg && agg.P) || {}).filter(([, p]) => !p.g).map(([c, p]) => ({ id: c.slice(2), name: p.name, n: p.n, first: p.first, last: p.last })).sort((x, y) => y.n - x.n);
  }
  // Bilan en image (5.2.1, voir engine.js) : des nombres et des dates, jamais un pseudo, un commentaire ni une recherche.
  // Chaque liste garde sa vraie période : le visionnage ne couvre souvent que les derniers mois, les j'aime toute l'année.
  function cardRows(agg) {
    const A = agg || {}, L = [];
    const add = (k, one, many, o) => { if (o && o.n) L.push({ k, one, many, months: o.months || {}, first: o.first, last: o.last }); };
    add('watch', $k('vidéo ouverte'), $k('vidéos ouvertes'), A.watch);
    add('likes', $k("j'aime donné"), $k("j'aime donnés"), A.likes);
    add('comments', $k('commentaire'), $k('commentaires'), A.comments);
    add('favs', $k('favori'), $k('favoris'), A.favs);
    return L;
  }

  // Valeurs techniques de l'export, dites en français à l'affichage (5.2.1). La base garde la valeur de TikTok : rien à recalculer.
  // Une valeur inconnue est montrée telle quelle ; deux valeurs de même sens sont additionnées.
  const VALUE_FR = LG.keep(() => ({
    'only you': $t('Toi uniquement'), 'only me': $t('Toi uniquement'), private: $t('Toi uniquement'), friends: $t('Tes amis'), everyone: $t('Tout le monde'), public: $t('Tout le monde'),
    chat_head: $t('Message privé'), chat_merge: $t('Message privé'), copy: $t('Lien copié'), copy_link: $t('Lien copié'),
  }));
  const valueFr = v => { const k = String(v == null ? '' : v).trim().toLowerCase(); return Object.prototype.hasOwnProperty.call(VALUE_FR, k) ? VALUE_FR[k] : v; };
  function valuesFr(entries) {
    const m = new Map();
    for (const [v, k] of entries || []) { const l = valueFr(v); m.set(l, (m.get(l) || 0) + k); }
    return [...m].sort((x, y) => y[1] - x[1]);
  }

  return {
    id: 'tiktok', label: 'TikTok', short: 'TikTok', VERSION, AGG_V, ACC, stores: STORES,
    rebuiltKv: /^(ttagg|ttcorpus)\|/, aggvKv: /^ttaggv\|/, accStore: 'ttacc', vol: { tta: [$k('vidéo ouverte, j\'aime ou autre activité'), $k('vidéos ouvertes, j\'aime et autres activités')], ttm: [$k('message'), $k('messages')] }, wants: (e, z) => z.single || TT_JSON.test(pathKey(e.name)), detect, importArchives, aggregateAll, task,
    api: {
      VERSION, AGG_V, ACC, SESSION_GAP, KIND_FR, fld, ttTime, whenOf, intOf, videoId, msgClass, CDN, listKind, want, convName, actRec, msgRec, netRow, newRead, guessMe, takeItems, wantFor, addBatch, dateFromName,
      notePartner, singleIsTT, detect, sessionsOf, buildAgg, buildCorpus, convRecords, load, loadCorpus, stale, activity, people, cardRows, valueFr, valuesFr, dkOf, ymOf, TXT_ONLY,
    },
  };
}
// Inscription du module (lu par l'interface, qui le passe au moteur et au fil d'arrière-plan)
if (typeof self !== 'undefined') (self.MIROIR_MODULES = self.MIROIR_MODULES || []).push(tiktokEngine);
