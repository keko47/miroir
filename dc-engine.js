/* Miroir 5.8.0 — module Discord (moteur).
 * Branché sur le cœur par engineMain([…, discordEngine]) : la page comme le fil d'arrière-plan le reçoivent.
 * Lit l'archive « package.zip » que Discord envoie par e-mail, ou son dossier une fois décompressé.
 *
 * Règles de lecture :
 *  - Discord traduit le nom de ses dossiers dans la langue du compte (« Compte » ou « account », « Serveurs » ou « servers »…), et l'archive a parfois un
 *    dossier de plus autour. Les fichiers sont donc reconnus à leur propre nom et à celui, chiffré, de leur salon ou de leur serveur.
 *  - Messages : JSON (depuis 2024) ou CSV (avant). Le même message porte le même identifiant dans les deux : il n'est jamais compté deux fois.
 *    Discord n'exporte que ce que tu as envoyé. Aucune réponse, donc aucun délai, aucune part de discussion : rien de tout cela n'est calculé.
 *  - Télémétrie (dossier « Activité ») : des centaines de Mo, un évènement par ligne. Lue en flux, ligne après ligne ; seules les lignes utiles sont
 *    décodées. Le même évènement est écrit dans deux ou trois dossiers : il est compté une fois, d'après son identifiant (event_id). Aucun évènement n'est
 *    gardé : il n'en reste que des comptes, heure par heure.
 *  - Jamais décodés : e-mail, téléphone, date de naissance, paiements, notes sur les autres, réglages. Jamais gardés : adresse IP, ville, noms de comptes
 *    reliés, adresses des pièces jointes. L'avatar et les médias ne sont pas ouverts. */
function discordEngine(core) {
  'use strict';
  const VERSION = '5.8.0';
  const ACC = 'dc'; // un seul compte Discord par appareil (le champ « a » garde la porte ouverte à plusieurs)
  const AGG_V = 1; // version des statistiques Discord : plus ancienne → recalcul local au lancement
  const { h53, pathKey, nameExact, dict, LG, $t, $k, pl } = core;
  const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v), list = v => (Array.isArray(v) ? v : []), okName = v => typeof v === 'string' && v.length <= 400;
  const good = v => typeof v === 'number' && Number.isFinite(v) && v >= 0, okCount = v => isObj(v) && Object.values(v).every(good), okIds = v => Array.isArray(v) && v.every(x => typeof x === 'string' && x.length < 40);
  const HOUR = 3600000, DAY = 86400000, okHour = v => /^\d{4}-\d\d-\d\dT\d\d$/.test(v);
  const STORES = {
    dcm: { keyPath: ['a', 'c', 'tm', 'i'], idx: [['at', ['a', 'tm']]], types: { x: 's', p: 's' } },                                                                              // tes messages : texte, une lettre par pièce jointe
    dcc: { keyPath: ['a', 'c'], types: { t: okName, k: 's', y: 's', g: 's', s: okName, m: okIds }, def: { t: '', k: 'autre' } },                                             // salons : nom, genre, serveur, participants
    dcg: { keyPath: ['a', 'g'], types: { t: okName, on: 'n', own: 'n' }, def: { t: '', on: 0 } },                                                                                // serveurs ; on : dans la liste de la dernière archive
    dch: { keyPath: ['a', 'h'], types: { n: good, s: good, u: good, m: good, k: okCount, g: okCount, b: okCount, e: okCount, d: okCount, f: okCount, v: okCount }, def: { n: 0 } }, // télémétrie : une ligne par heure (temps universel), des comptes seulement
    dcacc: { keyPath: 'u', types: { id: 's', user: okName, name: okName, since: 'n', date: 's', imports: 'a', prof: 'o', ads: 'o', tel: 'o' } },                                   // ton compte, ce que Discord en déduit, l'historique des imports
  };
  const pad = x => String(x).padStart(2, '0'), cmpS = (x, y) => (x < y ? -1 : x > y ? 1 : 0), byN = (x, y) => y[1] - x[1] || cmpS(x[0], y[0]);
  const dkOf = tm => { const d = new Date(tm); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
  const inc = (m, k, v) => m.set(k, (m.get(k) || 0) + (v || 1)), up = (o, k, v) => { o[k] = (o[k] || 0) + (v == null ? 1 : v); };

  /* ---------- Identifiants et dates ----------
   * Un identifiant Discord (« snowflake ») contient sa date de création, en millisecondes depuis 2015 : c'est ainsi qu'on date un compte. */
  const EPOCH = 1420070400000, SNOW = /^\d{15,21}$/;
  const idOf = v => { const s = typeof v === 'number' ? (Number.isSafeInteger(v) ? String(v) : '') : typeof v === 'string' ? v.trim() : ''; return /^\d{1,24}$/.test(s) ? s : ''; };
  const okTime = t => (t >= EPOCH && t < core.lastTs() * 1000 ? t : 0);
  function snowTime(id) { if (!SNOW.test(id)) return 0; return okTime(Number(BigInt(id) >> 22n) + EPOCH); }
  /* Une date telle que Discord l'écrit : « 2024-02-10 14:27:24 » (temps universel), « 2021-03-12 14:05:33.123000+00:00 », ou, dans la télémétrie, entre des
   * guillemets de trop : « "2025-03-01T20:00:00.123Z" ». Rend des millisecondes, 0 si elle est illisible ou impossible. */
  const TIME = /^(\d{4})-(\d\d)-(\d\d)[T ](\d\d):(\d\d)(?::(\d\d)(?:[.,](\d{1,9}))?)?\s*(Z|UTC|GMT|([+-])(\d\d):?(\d\d)?)?$/i;
  function timeOf(v) {
    if (typeof v === 'number' || (typeof v === 'string' && /^\s*"?\d{10,17}"?\s*$/.test(v))) { const x = typeof v === 'number' ? v : +v.replace(/["\s]/g, ''); return Number.isFinite(x) ? okTime(Math.floor(x > 1e14 ? x / 1000 : x > 1e11 ? x : x * 1000)) : 0; }
    if (typeof v !== 'string' || v.length > 60) return 0;
    const m = TIME.exec(v.replace(/["\\]/g, '').trim());
    if (!m) return 0;
    const [y, mo, d, h, mi, s] = [m[1], m[2], m[3], m[4], m[5], m[6] || 0].map(Number), t = Date.UTC(y, mo - 1, d, h, mi, s), q = new Date(t);
    if (mo < 1 || mo > 12 || h > 23 || mi > 59 || s > 59 || q.getUTCDate() !== d || q.getUTCMonth() !== mo - 1) return 0;
    const z = m[9] ? (m[9] === '-' ? -1 : 1) * (+m[10] * 60 + +(m[11] || 0)) * 60000 : 0;
    return okTime(t + (m[7] ? Math.floor(+('0.' + m[7]) * 1000) : 0) - z);
  }
  /* Un identifiant de 19 chiffres écrit sans guillemets perd ses derniers chiffres une fois décodé : JavaScript ne sait compter juste que jusqu'à 16.
   * Il est donc mis entre guillemets avant, hors des textes. */
  const BIG = /"[^"\\]*(?:\\[\s\S][^"\\]*)*"|(?<![\w.+-])\d{16,24}(?![\w.])/g, big = t => (/[^"\d]\d{16}/.test(t) ? t.replace(BIG, m => (m[0] === '"' ? m : `"${m}"`)) : t);
  // Une valeur de la télémétrie : souvent un texte dans un texte (« "\"1800000\"" »), ou « null » en toutes lettres
  const val = v => { if (v == null || typeof v === 'object') return ''; const s = String(v).trim().replace(/^"([\s\S]*)"$/, '$1').trim(); return /^(?:null|none|undefined|nan)$/i.test(s) ? '' : s; }, num = v => { const x = +val(v); return Number.isFinite(x) ? x : 0; };

  /* ---------- Les fichiers de l'archive ----------
   * Liste fermée. Le reste (avatar, applications, tickets, programmes, activités intégrées…) n'est jamais ouvert. */
  const F_CHAN = /(?:^|\/)c?(\d{15,21})\/(channel\.json|messages\.json|messages\.csv)$/, F_GUILD = /(?:^|\/)(\d{15,21})\/guild\.json$/, F_EV = /(?:^|\/)(analytics|reporting|tns|modeling)\/events[^/]*\.(?:json|jsonl|ndjson)$/, F_ADS = /(?:^|\/)(traits|quests_user_status)\.json$/;
  const HIDDEN = /(?:^|\/)(?:__macosx\/|\._)/;
  function filesOf(z) {
    if (z.dc) return z.dc;
    const R = { chans: new Map(), guilds: [], events: [], msgIndex: null, guildIndex: null, user: null, traits: null, quests: null, hit: 0 }, E = z.single ? [] : z.entries, K = new Map();
    let mRoot = null, gRoot = null;
    for (const e of E) {
      if (e.name.length > 1000) continue;
      const p = pathKey(e.name); let m;
      if (HIDDEN.test(p)) continue;
      K.set(p, e);
      if ((m = F_CHAN.exec(p))) { const c = R.chans.get(m[1]) || R.chans.set(m[1], { c: m[1] }).get(m[1]), k = m[2] === 'channel.json' ? 'info' : m[2] === 'messages.csv' ? 'csv' : 'json'; if (!c[k]) c[k] = e; R.hit++; if (mRoot == null) mRoot = p.slice(0, m.index + (p[m.index] === '/' ? 1 : 0)); }
      else if ((m = F_GUILD.exec(p))) { R.guilds.push([m[1], e]); R.hit++; if (gRoot == null) gRoot = p.slice(0, m.index + (p[m.index] === '/' ? 1 : 0)); }
      else if ((m = F_EV.exec(p))) { R.events.push([m[1], e]); R.hit++; }
      else if ((m = F_ADS.exec(p))) { const k = m[1] === 'traits' ? 'traits' : 'quests'; if (!R[k]) R[k] = e; R.hit++; }
    }
    // Les deux sommaires, à côté des dossiers chiffrés ; à défaut, sous leur nom français ou anglais
    const find = re => { for (const [p, e] of K) if (re.test(p)) return e; return null; };
    R.msgIndex = (mRoot != null && K.get(mRoot + 'index.json')) || find(/(?:^|\/)messages\/index\.json$/); R.guildIndex = (gRoot != null && K.get(gRoot + 'index.json')) || find(/(?:^|\/)(?:servers|serveurs)\/index\.json$/);
    // Le compte : « Compte/user.json ». Les activités intégrées ont aussi un user.json, dans un dossier « users »
    const users = [...K].filter(([p]) => /\/user\.json$/.test(p) && !/\/users\/user\.json$/.test(p)).sort((x, y) => /(?:^|\/)(?:account|compte)\/user\.json$/.test(y[0]) - /(?:^|\/)(?:account|compte)\/user\.json$/.test(x[0]) || x[0].split('/').length - y[0].split('/').length);
    if (users.length && (R.hit || /(?:^|\/)(?:account|compte)\/user\.json$/.test(users[0][0]))) { R.user = users[0][1]; R.hit++; }
    R.events.sort((x, y) => (x[0] === y[0] ? cmpS(x[1].name, y[1].name) : x[0] === 'analytics' ? -1 : y[0] === 'analytics' ? 1 : cmpS(x[0], y[0]))); // le dossier le plus complet d'abord
    R.all = new Set([R.msgIndex, R.guildIndex, R.user, R.traits, R.quests, ...R.guilds.map(x => x[1]), ...R.events.map(x => x[1]), ...[...R.chans.values()].flatMap(c => [c.info, c.json || c.csv])].filter(Boolean));
    z.dc = R;
    return R;
  }
  const detect = z => { if (z.single) return 0; const R = filesOf(z); return R.chans.size || R.guilds.length || R.events.length || R.traits || R.quests ? 2000 : R.user && /(?:^|\/)(?:compte|account)\/user\.json$/.test(pathKey(R.user.name)) ? 30 : 0; };
  const wants = (e, z) => filesOf(z).all.has(e);

  /* ---------- Noms des salons ----------
   * index.json les écrit dans la langue de l'archive : « Message privé avec Léa », « général, Mon serveur », « general in My server », « Salon inconnu, … » */
  const DM_NAME = /^(?:message priv[ée] avec|direct message with|mp avec|dm with)\s+([\s\S]+)$/i, NOBODY = /^(?:unknown participant|deleted user|(?:participant|utilisateur|membre)(?:\(e\)|·e|s|\(s\))?\s*(?:inconnu|supprim)[\s\S]{0,20}|inconnu)$/i, LOST = /^(?:unknown channel|salon inconnu)(?:(?:,|\s+in|\s+dans)\s+([\s\S]+))?$/i;
  const plainName = s => { const t = nameExact(typeof s === 'string' ? s : '').slice(0, 200); return /^(?:none|null)$/i.test(t) ? '' : t; }, noTag = s => s.replace(/#\d{1,4}$/, '').trim() || s; // « lea#0 », « lea#1234 »
  function readName(s, guild) { // → { dm, t, s } : personne en face, nom du salon, nom du serveur
    const t = plainName(s); let m;
    if (!t) return {};
    if ((m = DM_NAME.exec(t))) { const who = noTag(m[1].trim()); return { dm: 1, t: NOBODY.test(who) ? '' : who }; }
    if ((m = LOST.exec(t))) return { t: '', s: m[1] ? m[1].trim() : '' };
    if (guild) for (const sep of [', ', ' in ', ' dans ']) if (t.endsWith(sep + guild)) return { t: t.slice(0, -(sep + guild).length), s: guild };
    if ((m = /^([\s\S]+?)(?:, | in | dans )([\s\S]+)$/.exec(t))) return { t: m[1], s: m[2], unsure: 1 };
    return { t };
  }
  const KIND = { __proto__: null, dm: 'dm', 1: 'dm', group_dm: 'grp', 3: 'grp' }, SORT = { __proto__: null, 0: 'texte', guild_text: 'texte', 2: 'vocal', guild_voice: 'vocal', 5: 'annonce', guild_news: 'annonce', guild_announcement: 'annonce', 10: 'fil', 11: 'fil', 12: 'fil', public_thread: 'fil', private_thread: 'fil', announcement_thread: 'fil', news_thread: 'fil', 13: 'vocal', guild_stage_voice: 'vocal', 15: 'forum', guild_forum: 'forum', 16: 'forum', guild_media: 'forum' };
  // Un salon, d'après sa fiche (channel.json) et le sommaire. m : les participants d'un message privé ou d'un groupe, toi compris
  function readChannel(c, j, label) {
    const o = isObj(j) ? j : {}, ty = String(o.type == null ? '' : o.type).toLowerCase(), G = isObj(o.guild) ? o.guild : {}, gn = plainName(G.name), N = readName(label, gn), who = list(o.recipients).map(x => idOf(isObj(x) ? x.id : x)).filter(Boolean).slice(0, 100);
    const k = KIND[ty] || (SORT[ty] || G.id || gn ? 'srv' : N.dm ? 'dm' : who.length === 2 ? 'dm' : who.length > 2 ? 'grp' : N.s || LOST.test(plainName(label)) ? 'srv' : 'autre'), r = { a: ACC, c, k, t: '' };
    if (k === 'srv') { r.t = plainName(o.name) || N.t || ''; r.y = SORT[ty] || 'texte'; const g = idOf(G.id) || idOf(o.guild_id); if (g) r.g = g; r.s = gn || N.s || ''; }
    else if (k === 'dm') { r.t = N.dm || !N.s ? N.t || '' : plainName(label); if (who.length) r.m = who; }
    else { r.t = plainName(o.name) || (N.s ? plainName(label) : N.t || ''); if (who.length) r.m = who; }
    return r;
  }

  /* ---------- Messages ----------
   * Un message : { tm, i, x : son texte, p : une lettre par pièce jointe }. Sans texte ni pièce jointe, il compte quand même : un autocollant, un appel, un
   * message épinglé… L'archive garde sa date et rien d'autre. */
  const EXT = { i: /\.(?:jpe?g|png|webp|heic|heif|avif|bmp|tiff?|svg|jfif)$/i, g: /\.gif$/i, v: /\.(?:mp4|mov|webm|mkv|avi|m4v)$/i, a: /\.(?:mp3|ogg|opus|wav|m4a|flac|aac)$/i };
  function attOf(v) { // « https://cdn…/photo.png?ex=1 https://cdn…/clip.mp4 » → « iv » : le genre se lit dans l'adresse, qui n'est pas gardée
    const L = typeof v === 'string' ? v.split(/\s+/) : list(v).map(x => (typeof x === 'string' ? x : isObj(x) ? x.url || x.filename || '' : ''));
    let out = '';
    for (const u of L) { if (typeof u !== 'string' || !/^(?:https?:\/\/|[^\s/]+\.[a-z0-9]{2,5}$)/i.test(u) || out.length >= 100) continue; const p = u.replace(/[?#][\s\S]*$/, ''); out += Object.keys(EXT).find(k => EXT[k].test(p)) || 'f'; }
    return out;
  }
  const CUT = 20000; // un message Discord fait 4 000 caractères au plus
  function readMessage(o, get) {
    const id = idOf(get(o, 'id')), tm = timeOf(get(o, 'timestamp')) || snowTime(id); // sans date lisible, celle que contient l'identifiant
    if (!tm) return null;
    const raw = get(o, 'contents'), x = (typeof raw === 'string' ? raw : typeof raw === 'number' ? String(raw) : '').replace(/\u0000/g, '').slice(0, CUT), p = attOf(get(o, 'attachments')), r = { tm: Math.floor(tm / 1000) * 1000, i: id || 'h' + h53([tm, x, p].join('\u0001')) };
    if (x.trim()) r.x = x;
    if (p) r.p = p;
    return r;
  }
  const NAMES = { id: ['ID', 'id', 'Id'], timestamp: ['Timestamp', 'timestamp'], contents: ['Contents', 'contents', 'Content', 'content'], attachments: ['Attachments', 'attachments'] };
  const pick = (o, k) => { for (const n of NAMES[k]) if (o[n] !== undefined) return o[n]; return undefined; };
  // Lit un fichier de messages, JSON ou CSV. Tout ce qui est lisible passe par put, même si la suite lève une erreur
  async function readMessages(z, e, csv, put, onBytes) {
    const bad = { undated: 0, odd: 0, open: false }, s = await core.entryStream(z.file, e, onBytes);
    const one = (o, get) => { const r = readMessage(o, get); if (r) put(r); else bad.undated++; };
    if (csv) {
      let at = null; const has = h => { const H = h.map(x => x.toLowerCase()); at = { id: H.indexOf('id'), timestamp: H.indexOf('timestamp'), contents: H.findIndex(x => /^contents?$/.test(x)), attachments: H.indexOf('attachments') }; return at.timestamp >= 0 && at.contents >= 0; }, get = (r, k) => r[at[k]];
      let last = null;
      try { await core.csvRows(core.checked(s, e), rows => { for (const r of rows) one(r, get); }, { head: has, lines: 5000, end: (r, nl) => { last = r; bad.open = !nl; } }); } finally { if (last) one(last, get); }
    } else await core.jsonDeep(s, items => { for (const [, v] of items) if (isObj(v)) one(v, pick); else bad.odd++; }, (p, t) => (!p.length && t === 'a' ? 1 : 0), 1000, big);
    return bad;
  }

  /* ---------- Le compte (user.json) ----------
   * Seuls les champs demandés sont décodés. E-mail, téléphone, naissance, paiements, notes et réglages restent du texte jamais lu. */
  const REL = { __proto__: null, 1: 'ami', friend: 'ami', 2: 'bloque', blocked: 'bloque', 3: 'recue', pending_incoming: 'recue', 4: 'envoyee', pending_outgoing: 'envoyee' };
  async function readUser(z, e, onBytes, U) { // U : rempli au fil de la lecture, pour savoir à qui est l'archive même si la suite du fichier est abîmée
    const P = { rel: dict(), friends: [], con: dict(), ses: dict(), nSes: 0, games: [] }, seen = new Set();
    const take = items => {
      for (const [p, v, t] of items) {
        if (t === 's') { const k = p[0]; if (k === 'id') U.id = idOf(v); else if (k === 'username') U.user = plainName(v); else if (k === 'global_name') U.name = plainName(v); continue; }
        if (!isObj(v)) continue;
        if (p[0] === 'relationships') {
          const k = REL[String(v.type).toLowerCase()], w = isObj(v.user) ? v.user : {}, id = idOf(v.id) || idOf(w.id);
          if (!k) continue;
          up(P.rel, k);
          if (k === 'ami' && id && P.friends.length < 5000) P.friends.push([id, plainName(v.nickname) || plainName(w.global_name) || plainName(w.username)]); // seuls les amis ont un nom ici : il sert à dire qui est « @ » dans tes messages
        } else if (p[0] === 'connections') { const k = val(v.type).toLowerCase(); if (/^[a-z0-9_.-]{2,40}$/.test(k)) up(P.con, k); }
        else if (p[0] === 'user_sessions') { const q = isObj(v.client_info) ? v.client_info : v, os = val(q.os) || val(v.os), cl = val(q.client) || val(q.platform) || val(q.browser); P.nSes++; const k = [os, cl].filter(Boolean).join(' · ').slice(0, 80); if (k) up(P.ses, k); }
        else { const id = idOf(v.application_id), s = +v.total_duration; if (id && good(s) && s > 0 && s < 4e9) P.games.push([id, Math.round(s), timeOf(v.last_played_at)]); }
      }
    };
    const LISTS = ['relationships', 'connections', 'user_sessions', 'user_activity_application_statistics'];
    await core.jsonDeep(await core.entryStream(z.file, e, onBytes), take, (p, t) => (t === 'o' ? (p.length ? 0 : 2) : t === 'a' ? (p.length === 1 && LISTS.includes(p[0]) ? (seen.add(p[0]), 1) : 0) : p.length === 1 && /^(?:id|username|global_name)$/.test(p[0])), 500, big);
    if (!U.id) throw new Error($t('contenu inattendu'));
    // Une liste absente du fichier n'est pas une liste vide : ce que l'on en savait reste
    if (!seen.has(LISTS[0])) { delete P.rel; delete P.friends; }
    if (!seen.has(LISTS[1])) delete P.con;
    if (!seen.has(LISTS[2])) { delete P.ses; delete P.nSes; }
    if (seen.has(LISTS[3])) P.games.sort((x, y) => y[1] - x[1] || cmpS(x[0], y[0])); else delete P.games;
    return P;
  }

  /* ---------- Ce que Discord déduit de toi (traits.json, quests_user_status.json) ----------
   * Liste fermée là aussi : ni pays, ni région, ni genre déduit. Un champ inconnu est compté, pas gardé. */
  const GENRES = { __proto__: null, genre_names_l90: 'jeux', mobile_genre_names: 'mobile', movie_and_tv_genre_names: 'video', music_and_audio_genre_names: 'musique' }, PLAYED = { __proto__: null, game_ids_l30: 'g30', game_ids_l90: 'g90', game_ids_l365: 'g365', game_ids_l730: 'g730' };
  function readTraits(j) {
    if (!isObj(j)) return null;
    const A = { n: 0, gen: {}, ids: {} }, words = v => [...new Set(list(v).map(x => plainName(val(x))).filter(x => x && !/^\d+$/.test(x)))].slice(0, 100);
    for (const [k, v] of Object.entries(j)) {
      if (v == null || v === '' || (Array.isArray(v) && !v.length)) continue;
      A.n++;
      if (k === 'age_group') A.age = val(v).slice(0, 40);
      else if (k === 'primary_platform_l30') A.plat = val(v).slice(0, 40);
      else if (k === 'custom_audiences') { const L = list(v); if (L.length) { A.aud = L.length; A.audL = words(L.map(x => (isObj(x) ? x.name : x))); } }
      else if (k === 'has_active_subscription') A.sub = v === true || val(v) === 'true' ? 1 : 0;
      else if (k === 'mobile_apps_installed') { if (list(v).length) { A.apps = list(v).length; A.appL = words(v); } }
      else if (GENRES[k]) { const L = words(v); if (L.length) A.gen[GENRES[k]] = L; }
      else if (PLAYED[k]) { const L = [...new Set(list(v).map(idOf).filter(Boolean))].slice(0, 500); if (L.length) A.ids[PLAYED[k]] = L; }
    }
    return A.n ? A : null;
  }
  function readQuests(j) {
    const L = (Array.isArray(j) ? j : isObj(j) ? list(j.quests || j.quest_user_status || Object.values(j)[0]) : []).filter(isObj), on = (q, re) => Object.entries(q).some(([k, v]) => re.test(k) && val(v));
    return L.length ? [L.length, L.filter(q => on(q, /^enrolled_at$/)).length, L.filter(q => on(q, /^completed_at$/)).length] : null;
  }

  /* ---------- Télémétrie ----------
   * Un évènement par ligne : {"event_type":"app_opened","event_id":"…","timestamp":"\"2025-03-04T08:15:00.123Z\"", …}, une centaine de champs. Le texte
   * est parcouru morceau par morceau. Sur chaque ligne, trois valeurs sont lues directement dans le texte : le genre, l'identifiant et la date. Seuls les genres
   * de WANT sont décodés en entier, et rien n'en est gardé que des comptes, par heure. */
  const WANT = {
    __proto__: null, app_opened: 'app', session_start: 'ses', session_end: 'fin', join_voice_channel: 'vj', leave_voice_channel: 'vl', voice_disconnect: 'vx', start_call: 'call', join_call: 'jc', call_missed: 'miss', missed_call: 'miss', voice_message_recorded: 'vm',
    launch_game: 'game', running_game_heartbeat: 'hb', add_reaction: 're', remove_reaction: 'rr', search_started: 'se', search_opened: 'so', search_v2_opened: 'so', message_edited: 'ed', message_deleted: 'de', application_command_used: 'cmd', slash_command_used: 'cmd',
  };
  // Télémétrie technique : comptée d'après le nom du genre, jamais décodée
  const TECH = [['ad', /^ad_decision/], ['th', /thermal/], ['ja', /jank|stutter|slow_frame|frozen_frame|dropped_frame|frame_drop|hitch/], ['cr', /^app(?:_native)?_crashed?$|^app_native_crash/]];
  // Champs relevés sur n'importe quel évènement, s'ils sont remplis : fournisseur d'accès, adresse IP, ville, mémoire, processeur
  const FIELDS = [['isp', '"isp"'], ['ip', '"ip"'], ['city', '"city"'], ['mem', '"client_performance_memory"'], ['cpu', '"client_performance_cpu"']];
  const MAX_LINE = 4e6, LONG = 24 * HOUR; // au-delà d'un jour, un appel ou une session est une appli qui n'a jamais dit au revoir
  /* Ensemble d'empreintes (53 bits) dans un tableau de nombres : deux millions d'identifiants tiennent en 32 Mo, là où autant de textes en prendraient dix fois plus.
   * À ce nombre, le risque que deux identifiants différents se confondent est d'environ un sur quatre mille, pour toute l'archive. */
  function hashSet(cap) {
    let size = cap || 65536, T = new Float64Array(size), n = 0;
    const slot = (A, m, v) => { let i = (v % 4294967296) & (m - 1); while (A[i] && A[i] !== v) i = (i + 1) & (m - 1); return i; };
    return {
      add(v) { let i = slot(T, size, v); if (T[i]) return false; T[i] = v; if (++n > size * 0.7) { const B = new Float64Array(size * 2); for (const x of T) if (x) B[slot(B, size * 2, x)] = x; size *= 2; T = B; } return true; },
      get size() { return n; },
    };
  }
  const mul = Math.imul;
  function hashAt(s, a, b) { // même mélange que h53, directement dans le texte : aucun morceau n'est copié
    let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
    for (let i = a; i < b; i++) { const c = s.charCodeAt(i); h1 = mul(h1 ^ c, 2654435761); h2 = mul(h2 ^ c, 1597334677); }
    h1 = mul(h1 ^ (h1 >>> 16), 2246822507) ^ mul(h2 ^ (h2 >>> 13), 3266489909); h2 = mul(h2 ^ (h2 >>> 16), 2246822507) ^ mul(h1 ^ (h1 >>> 13), 3266489909);
    return 4294967296 * (2097151 & h2) + (h1 >>> 0) || 1;
  }
  function tally() {
    const H = new Map(), ids = hashSet(), T = { raw: 0, uniq: 0, bad: 0, undated: 0, by: dict(), types: new Map(), apps: dict(), first: 0, last: 0 }, voice = [], joins = [], S = new Map(), cls = dict();
    let rec = null, hourK = '', isp = '', ispK = '';
    const recOf = k => H.get(k) || H.set(k, { a: ACC, h: k, n: 0, k: dict() }).get(k), bump = (r, f, k, v) => up(r[f] || (r[f] = dict()), k, v);
    const classOf = t => { if (t in cls) return cls[t]; const x = TECH.find(([, re]) => re.test(t)); return (cls[t] = x ? x[0] : ''); };
    const hourOf = tm => new Date(tm).toISOString().slice(0, 13);
    const label = v => { const t = plainName(val(v)).slice(0, 120); return t === '__proto__' ? '_proto_' : t; }; // sert de clé : ce nom-là ferait refuser la sauvegarde
    const plainText = t => { if (!t.includes('\\')) return t; try { return JSON.parse('"' + t + '"'); } catch (_) { return t; } }; // « T\u00e9l\u00e9com » : une lettre accentuée écrite par son numéro
    const privy = v => /^(?:1|3|dm|group_dm)$/i.test(val(v)); // appel privé ou de groupe, et non un salon de serveur
    function decode(k, line, tm, r) {
      let e; try { e = JSON.parse(line); } catch (_) { return false; }
      if (!isObj(e)) return false;
      const K = r ? r.k : {}, chan = idOf(val(e.channel_id) || val(e.channel)), srv = idOf(val(e.guild_id) || val(e.server)), t = tm || 0;
      if (k === 'app' || k === 'ses') { const os = label(e.os), br = label(e.device_brand), mo = label(e.device_model) || label(e.device), md = mo.toLowerCase().startsWith(br.toLowerCase()) ? mo : (br + ' ' + mo).trim(), cl = label(e.browser); if (r && (os || md || cl)) bump(r, 'd', [os, md, cl].join('|')); }
      if (k === 'ses' || k === 'fin') { const id = val(e.session) || val(e.session_id) || val(e.client_heartbeat_session_id); if (id && t) { const q = S.get(id) || S.set(id, [0, 0]).get(id), i = k === 'ses' ? 0 : 1; if (!q[i] || (i ? t > q[i] : t < q[i])) q[i] = t; } }
      if (k === 'vj') { up(K, privy(e.channel_type) ? 'vd' : 'vj'); if (t) joins.push({ t, c: chan }); return true; }
      if (k === 'vl' || k === 'vx') { if (t) voice.push({ k, t, ms: num(e.duration), c: chan, g: srv, d: privy(e.channel_type), id: val(e.rtc_connection_id) || val(e.media_session_id) }); if (k === 'vl') up(K, k); return true; }
      if (k === 'game' || k === 'hb') { const nm = label(e.game_name) || label(e.game) || label(e.application_name), id = idOf(val(e.game_id) || val(e.application_id)), real = nm && !SNOW.test(nm); if (real && id && !T.apps[id]) T.apps[id] = nm; if (real && r) bump(r, k === 'game' ? 'g' : 'b', nm); }
      if (k === 're' && r) { const nm = label(e.emoji_name); if (nm) bump(r, 'e', idOf(val(e.emoji_id)) ? ':' + nm + ':' : nm); }
      up(K, k); return true;
    }
    /* Les lignes entières de s, de a à b. Chaque motif n'est cherché qu'une fois dans le texte : sa prochaine place est retenue tant qu'elle est devant */
    function scan(s, b, F) {
      const at = dict(), next = (p, i) => { let x = at[p]; if (x === undefined || (x >= 0 && x < i)) x = at[p] = s.indexOf(p, i); return x < 0 ? Infinity : x; };
      const Z = [0, 0], value = (i, z) => { // la valeur simple qui suit une clé, sans ses guillemets, même doublés ; faux si elle est vide ou nulle
        let c = s.charCodeAt(i); while (c === 32 || c === 58) c = s.charCodeAt(++i);
        if (c === 34) { i++; const twice = s.charCodeAt(i) === 92 && s.charCodeAt(i + 1) === 34; if (twice) i += 2; Z[0] = i; while (i < z && (c = s.charCodeAt(i)) !== 34) { if (c === 92) { if (twice && s.charCodeAt(i + 1) === 34) break; i++; } i++; } } else { Z[0] = i; while (i < z && (c = s.charCodeAt(i)) !== 44 && c !== 125 && c > 32) i++; }
        Z[1] = i; return i > Z[0] && !(i - Z[0] === 4 && s.startsWith('null', Z[0])) && !s.startsWith('{', Z[0]) && !s.startsWith('[', Z[0]);
      };
      for (let p = 0; p < b;) {
        let z = s.indexOf('\n', p); if (z < 0 || z > b) z = b;
        let i = p, j = z; p = z + 1;
        while (i < j && s.charCodeAt(i) <= 32) i++; while (j > i && s.charCodeAt(j - 1) <= 32) j--;
        if (i >= j) continue;
        F.lines++;
        if (s.charCodeAt(i) !== 123 || s.charCodeAt(j - 1) !== 125) { F.bad++; continue; }
        // Deux évènements collés sur une ligne : les champs du second passeraient pour ceux du premier
        let q = next('}{"', i); if (q < j) { try { JSON.parse(s.slice(i, j)); } catch (_) { F.bad++; continue; } }
        q = next('"event_type"', i);
        if (q >= j || !value(q + 12, j)) { F.odd++; continue; }
        const type = s.slice(Z[0], Math.min(Z[1], Z[0] + 80));
        q = next('"event_id"', i);
        const h = q < j && value(q + 10, j) ? hashAt(s, Z[0], Z[1]) : hashAt(s, i, j), k = WANT[type]; // sans identifiant : la ligne entière en tient lieu
        F.ok++;
        if (!ids.add(h)) continue;
        // Date : à l'heure près, lue dans le texte ; à défaut, celle que l'appareil a notée
        let when = ''; for (const key of ['"timestamp"', '"client_track_timestamp"', '"client_send_timestamp"']) { q = next(key, i); if (q < j && value(q + key.length, j)) { when = s.slice(Z[0], Math.min(Z[1], Z[0] + 40)); break; } }
        let r = null, tm = 0;
        if (when) {
          if (rec && !k && when.startsWith(hourK) && when.length > 18 && when.charCodeAt(when.length - 1) === 90) r = rec; // même heure que la ligne d'avant : rien à recalculer
          else { tm = timeOf(when); if (tm) { r = rec = recOf(hourOf(tm)); hourK = /Z$/.test(when) ? when.slice(0, 14) : '\u0000'; } }
        }
        if (k && !decode(k, s.slice(i, j), tm, r)) { F.bad++; continue; }
        T.uniq++; F.uniq++; T.types.set(type, (T.types.get(type) || 0) + 1);
        if (!r) { T.undated++; continue; }
        r.n++;
        const c = k ? '' : classOf(type); if (c) up(r.k, c);
        for (const [f, key] of FIELDS) { q = next(key, i); if (q >= j || !value(q + key.length, j)) continue; up(r.k, f); if (f === 'isp') { if (!(Z[1] - Z[0] === isp.length && s.startsWith(isp, Z[0]))) { isp = s.slice(Z[0], Math.min(Z[1], Z[0] + 600)); ispK = label(plainText(isp)); } if (ispK) bump(r, 'f', ispK); } }
      }
    }
    return {
      T,
      // Un fichier : { push(texte), end() }. Les morceaux sont réunis par Mo avant d'être parcourus
      file(folder) {
        const F = { lines: 0, ok: 0, uniq: 0, bad: 0, odd: 0, cut: false }; let buf = [], len = 0, rest = '', skip = false;
        const run = last => { let s = rest + buf.join(''); buf = []; len = 0; if (skip) { const k = s.indexOf('\n'); if (k < 0) { rest = ''; return; } s = s.slice(k + 1); skip = false; } let b = last ? s.length : s.lastIndexOf('\n'); if (last) { const l = s.slice(s.lastIndexOf('\n') + 1).trim(); if (l && l[0] === '{' && l[l.length - 1] !== '}') { F.cut = true; b = s.lastIndexOf('\n') + 1; } } if (b > 0) { const n0 = F.lines; scan(s, b, F); T.raw += F.lines - n0; } rest = last ? '' : s.slice(b + 1); if (rest.length > MAX_LINE) { rest = ''; skip = true; F.lines++; F.bad++; T.raw++; } };
        return { push(t) { buf.push(t); len += t.length; if (len > 1e6) run(false); }, end() { run(true); T.bad += F.bad + F.odd; const o = T.by[folder] || (T.by[folder] = [0, 0]); o[0] += F.lines; o[1] += F.uniq; return F; } };
      },
      // Tout est lu : sessions et vocal sont appariés, puis il ne reste que les comptes par heure
      end() {
        for (const [t0, t1] of S.values()) { const ms = t1 - t0; if (!t0 || !(ms > 0) || ms > LONG) continue; const r = recOf(hourOf(t0)); r.u = (r.u || 0) + Math.round(ms / 1000); up(r.k, 'su'); }
        /* Vocal : Discord note parfois la même connexion deux fois (« leave_voice_channel » et « voice_disconnect ») ; la plus longue des deux est gardée. Sans durée écrite, celle
         * qui sépare l'arrivée du départ dans le même salon */
        const by = new Map(), left = voice.some(v => v.k === 'vl'); joins.sort((x, y) => x.t - y.t); voice.sort((x, y) => x.t - y.t);
        for (const v of voice) {
          if (!(v.ms > 0) && v.k === 'vl' && v.c) { let b = null; for (const x of joins) { if (x.t >= v.t) break; if (x.c === v.c && !x.used) b = x; } if (b && v.t - b.t <= LONG) { v.ms = v.t - b.t; b.used = 1; } }
          if (!(v.ms > 0) || v.ms > LONG || (v.k === 'vx' && !v.id && left)) continue;
          const key = v.id || 'x' + by.size, o = by.get(key); if (!o || v.ms > o.ms) by.set(key, o ? { ...v, c: v.c || o.c, g: v.g || o.g, d: v.d || o.d } : v);
        }
        for (const v of by.values()) { const r = recOf(hourOf(v.t - v.ms)), s = Math.max(1, Math.round(v.ms / 1000)); r.s = (r.s || 0) + s; r.m = Math.max(r.m || 0, s); up(r.k, 'vs'); bump(r, 'v', v.d && v.c ? 'c' + v.c : v.g ? 'g' + v.g : v.c ? 'c' + v.c : '', s); }
        const L = [...H.values()].sort((x, y) => cmpS(x.h, y.h));
        if (L.length) { T.first = Date.parse(L[0].h + ':00:00Z'); T.last = Date.parse(L[L.length - 1].h + ':00:00Z') + HOUR - 1; }
        return L;
      },
    };
  }
  /* La même heure vue par deux archives : les mêmes évènements, sauf aux deux bouts (une archive demandée en pleine heure, ou un évènement que Discord a effacé
   * depuis). Le plus grand compte est le bon ; les additionner compterait deux fois. */
  function mergeHour(a, b) {
    const o = { ...a };
    for (const [k, v] of Object.entries(b)) { if (typeof v === 'number') o[k] = Math.max(+a[k] || 0, v); else if (isObj(v)) { const q = Object.assign(dict(), isObj(a[k]) ? a[k] : null); for (const [x, y] of Object.entries(v)) q[x] = Math.max(+q[x] || 0, y); o[k] = q; } }
    return o;
  }
  async function readEvents(z, folder, e, Y, onBytes) {
    const rd = (await core.entryStream(z.file, e, onBytes)).pipeThrough(new TextDecoderStream('utf-8')).getReader(), f = Y.file(folder); let first = '', err = null;
    try { for (;;) { const { value, done } = await core.chunk(rd); if (done) break; if (!first) first = value.replace(/^\uFEFF/, '').trimStart()[0] || ''; f.push(value); } } catch (x) { err = x; } finally { rd.cancel().catch(() => { /* déjà fini */ }); }
    const F = f.end(), W = [];
    if (err) throw err;
    if (!first) throw new Error($t('fichier vide'));
    if (!F.ok) throw new Error(first === '<' ? $t('page web à la place des données') : $t('contenu inattendu'));
    if (F.bad + F.odd) W.push(F.bad + F.odd > 1 ? `${F.bad + F.odd} ${$t('lignes abîmées ignorées')}` : $t('une ligne abîmée ignorée'));
    if (F.cut) W.push($t('fichier incomplet, la fin manque'));
    if (W.length) throw new Error($t`lu en partie (${W.join(' ; ')})`);
    return F;
  }

  /* ---------- Import ----------
   * Tout est lu avant la moindre écriture, puis écrit d'un bloc : une panne de place ne laisse jamais une moitié d'archive. */
  const OTHER = $k("Cette archive vient d'un autre compte que le Discord déjà importé. Pour changer de compte, efface d'abord Discord dans les Réglages. Rien n'en a été importé.");
  const MIXED = $k('Ces archives viennent de comptes Discord différents. Importe-les une par une, un seul compte par téléphone. Rien n\'a été importé.');
  const base = n => n.split('/').slice(-2).join('/').replace(/^c?\d{15,21}\//, ''); // le dossier chiffré d'un salon ne dit rien à personne
  async function readJSON(z, e, onBytes) { if (onBytes) onBytes(e.csize || 0); const t = await core.entryText(z.file, e); if (!t.trim()) throw new Error($t('fichier vide')); return JSON.parse(big(t.replace(/^\uFEFF/, ''))); }
  async function readAll(zips, io) {
    const seen = new Map(), errors = [], twin = e => { const k = pathKey(e.name).split('/').slice(-3).join('/') + '|' + e.usize, L = seen.get(k), c = e.file ? '' : e.crc; if (L && L.some(x => x === c || x === '' || c === '')) return true; if (L) L.push(c); else seen.set(k, [c]); return false; }; // la même archive choisie deux fois, en ZIP ou en dossier (qui n'a pas de somme de contrôle)
    const Z = zips.map(z => ({ z, F: filesOf(z) })), all = Z.flatMap(x => [...x.F.all]), totalBytes = all.reduce((t, e) => t + (e.csize || 0), 0) || 1;
    let bytes = 0, done = 0, last = 0, shut = 0; const open = [];
    const post = (text, force) => { const now = Date.now(); if (force || now - last > 120) { last = now; io.progress({ phase: 'mod', label: 'Discord', text, done, total: 0, bytes, totalBytes }); } };
    const on = text => nb => { bytes += nb; post(text); }, fail = (e, x) => errors.push(`${base(e.name)} : ${core.why(x)}`);
    const R = { id: '', user: '', name: '', prof: null, ads: null, chans: new Map(), guilds: null, msgs: new Map(), n: 0, undated: 0, tel: null, hours: [], errors, has: {}, last: 0, ids: new Set() };
    const text = async (z, e, what) => { try { return await readJSON(z, e, on(what)); } catch (x) { fail(e, x); return undefined; } };
    // 1. Le compte d'abord : il dit à qui sont les archives, et quel participant d'un message privé est toi
    for (const { z, F } of Z) if (F.user && !twin(F.user)) { const U = { id: '', user: '', name: '' }; try { R.prof = Object.assign(R.prof || {}, await readUser(z, F.user, on($t('Compte')), U)); R.has.user = 1; } catch (x) { fail(F.user, x); } if (U.id) { R.ids.add(U.id); R.id = U.id; } if (U.user) R.user = U.user; if (U.name) R.name = U.name; }
    if (R.ids.size > 1) throw new Error(MIXED);
    // 2. Serveurs, publicité
    for (const { z, F } of Z) {
      if (F.guildIndex || F.guilds.length) {
        const G = R.guilds || (R.guilds = new Map()), put = (id, t, own) => { if (!SNOW.test(id)) return; const o = G.get(id) || G.set(id, { t: '', own: 0 }).get(id); if (t) o.t = t; if (own) o.own = 1; }, odd = e => { fail(e, new Error($t('contenu inattendu'))); R.half = 1; };
        if (F.guildIndex && !twin(F.guildIndex)) { const j = await text(z, F.guildIndex, $t('Serveurs')); if (isObj(j)) { for (const [id, t] of Object.entries(j)) put(id, plainName(isObj(t) ? t.name : t)); } else if (j !== undefined) odd(F.guildIndex); else R.half = 1; }
        for (const [id, e] of F.guilds) { if (twin(e)) continue; const j = await text(z, e, $t('Serveurs')); put(id, isObj(j) ? plainName(j.name) : '', isObj(j) && R.id && idOf(j.owner_id) === R.id); if (j === undefined) R.half = 1; else if (!isObj(j)) odd(e); }
        R.has.guilds = 1;
      }
      if (F.traits && !twin(F.traits)) { const j = await text(z, F.traits, $t('Publicité')); if (isObj(j)) R.ads = Object.assign(R.ads || {}, readTraits(j)); else if (j !== undefined) fail(F.traits, new Error($t('contenu inattendu'))); }
      if (F.quests && !twin(F.quests)) { const j = await text(z, F.quests, $t('Publicité')); if (j && typeof j === 'object') { const q = readQuests(j); if (q) R.ads = Object.assign(R.ads || {}, { q }); } else if (j !== undefined) fail(F.quests, new Error($t('contenu inattendu'))); }
    }
    // 3. Salons et messages. Deux archives ensemble : la plus récente nomme les salons, et un message commun compte une fois
    for (const { z, F } of Z) {
      let names = null;
      if (F.msgIndex && !twin(F.msgIndex)) { const j = await text(z, F.msgIndex, $t('Messages')); if (isObj(j)) { names = j; R.has.msgs = 1; } else if (j !== undefined) fail(F.msgIndex, new Error($t('contenu inattendu'))); }
      for (const C of F.chans.values()) {
        let j; const what = $t('Messages');
        if (C.info && !twin(C.info)) { j = await text(z, C.info, what); if (j !== undefined && !isObj(j)) fail(C.info, new Error($t('contenu inattendu'))); }
        const L = new Map(), e = C.json || C.csv, old = R.msgs.get(C.c);
        if (e && !twin(e)) {
          R.has.msgs = 1;
          try { const b = await readMessages(z, e, !C.json, m => { L.set(m.i, m); done++; }, on(what)); if (!C.json) { if (b.open) open.push(e); else shut++; } R.undated += b.undated; if (b.odd) throw Object.assign(new Error($t`lu en partie (${b.odd > 1 ? `${b.odd} ${$t('éléments abîmés ignorés')}` : $t('un élément abîmé ignoré')})`), { part: true }); } catch (x) { if (!C.json && !x.part) L.clear(); /* un tableau aux octets faux rendrait des messages inventés */ fail(e, x); }
        }
        let far = 0; for (const m of L.values()) if (m.tm > far) far = m.tm;
        const r = readChannel(C.c, j, names && Object.hasOwn(names, C.c) ? names[C.c] : ''), was = R.chans.get(C.c);
        if (!was) R.chans.set(C.c, Object.assign(r, { far })); else R.chans.set(C.c, Object.assign(far >= was.far ? blendChan(was, r) : blendChan(r, was), { far: Math.max(far, was.far) }));
        if (old) for (const [i, m] of L) old.set(i, m); else if (L.size) R.msgs.set(C.c, L);
        if (far > R.last) R.last = far;
      }
    }
    // Un tableau coupé au milieu de sa dernière case ressemble à un tableau entier. Discord finit les siens par un retour à la ligne : si les autres l'ont, il manque une fin à celui-ci
    if (shut) for (const e of open) fail(e, new Error($t`lu en partie (${$t('fichier incomplet, la fin manque')})`));
    for (const L of R.msgs.values()) R.n += L.size;
    // 4. La télémétrie, de loin le plus lourd
    const EV = Z.flatMap(({ z, F }) => F.events.map(([k, e]) => ({ z, k, e }))).filter(x => !twin(x.e));
    if (EV.length) {
      const Y = tally(), n0 = done; let size = 0;
      for (const { z, k, e } of EV) { size += e.usize || 0; const what = $t`Télémétrie : ${k}`; try { await readEvents(z, k, e, Y, nb => { bytes += nb; done = n0 + Y.T.raw; post(what); }); } catch (x) { fail(e, x); } }
      R.hours = Y.end();
      const T = Y.T;
      if (T.uniq) { R.has.tel = 1; R.tel = { raw: T.raw, uniq: T.uniq, undated: T.undated, size, by: Object.assign({}, T.by), kinds: T.types.size, top: [...T.types].sort(byN).slice(0, 40), apps: Object.assign({}, T.apps), first: T.first, last: T.last }; if (T.last > R.last) R.last = T.last; }
    }
    return R;
  }
  // Le même salon vu deux fois : b, plus récent, l'emporte là où il sait quelque chose
  function blendChan(a, b) { const o = { ...a }; for (const [k, v] of Object.entries(b)) if (v && (k !== 'k' || v !== 'autre')) o[k] = v; if (o.k !== 'srv') { delete o.g; delete o.s; delete o.y; } return o; }
  async function prepare(db, zips, io) { // lit tout, n'écrit rien : un autre compte est refusé ici, avant que les autres plateformes de la même sélection ne s'écrivent
    const acc = (await core.getOne(db, 'dcacc', ACC)) || null, R = await readAll(zips, io);
    if (acc && acc.id && R.id && acc.id !== R.id) throw new Error(OTHER);
    if (!R.n && !R.has.user && !R.has.guilds && !R.has.msgs && !R.has.tel && !R.ads) throw new Error(R.errors[0] ? $t`Archive Discord reconnue, mais rien de lisible dedans (${R.errors[0]}). Rien n'en a été importé.` : $t('Archive Discord reconnue, mais vide : au moment de la demander, coche au moins « Messages » et « Activité ». Rien n\'en a été importé.'));
    return { R, acc };
  }
  const FRESH = ['tm', 'i', 'x', 'p'], alike = (a, b) => FRESH.every(k => (a[k] || '') === (b[k] || ''));
  async function importArchives(db, zips, io, plan) {
    const { R, acc } = plan || (await prepare(db, zips, io)), at = Date.now(), ops = { dcm: { put: [], del: [] }, dcc: { put: [], del: [] }, dcg: { put: [], del: [] }, dch: { put: [], del: [] }, dcacc: { put: [], del: [] }, kv: { put: [STALE], del: [] } };
    const date = dkOf(R.last || at), older = !!(acc && acc.date && date < acc.date);
    let added = 0, known = 0, hours = 0;
    // Messages : un identifiant déjà connu n'est jamais compté deux fois. Un message effacé de Discord depuis reste ici
    for (const [c, L] of R.msgs) {
      const had = new Map((await core.getAll(db, 'dcm', core.prefix(ACC, c))).map(m => [m.i, m]));
      for (const m of L.values()) {
        const o = had.get(m.i), n = Object.assign({ a: ACC, c }, m);
        if (!o) { added++; ops.dcm.put.push(n); continue; }
        known++;
        for (const k of ['x', 'p']) if (!n[k] && o[k]) n[k] = o[k]; // un texte connu ne s'efface pas : une modification le remplace, un fichier abîmé non
        if (older || alike(o, n)) continue;
        if (o.tm !== n.tm) ops.dcm.del.push([ACC, c, o.tm, o.i]);
        ops.dcm.put.push(n);
      }
    }
    for (const r of R.chans.values()) { const { far, ...n } = r, o = await core.getOne(db, 'dcc', [ACC, r.c]), x = !o ? n : older ? blendChan(n, o) : blendChan(o, n); if (!o || JSON.stringify(sorted(x)) !== JSON.stringify(sorted(o))) ops.dcc.put.push(x); }
    // Serveurs : la liste de la dernière archive. Une liste abîmée n'efface rien : sinon chaque serveur absent passerait pour un départ
    const G0 = new Map((await core.getAll(db, 'dcg', core.prefix(ACC))).map(g => [g.g, g])), whole = R.has.guilds && !older && !R.half;
    if (R.guilds) for (const [g, o] of R.guilds) { const w = G0.get(g), n = { a: ACC, g, t: (older && w && w.t) || o.t || (w && w.t) || '', on: older ? (w ? w.on : 0) : 1 }; if (o.own || (w && w.own)) n.own = 1; if (!w || w.t !== n.t || w.on !== n.on || (w.own || 0) !== (n.own || 0)) ops.dcg.put.push(n); G0.delete(g); }
    if (whole) for (const w of G0.values()) if (w.on) ops.dcg.put.push(Object.assign({}, w, { on: 0 }));
    // Télémétrie : chaque heure complète celle qui est déjà en base
    if (R.hours.length) { const had = new Map((await core.getAll(db, 'dch', IDBKeyRange.bound([ACC, R.hours[0].h], [ACC, R.hours[R.hours.length - 1].h]))).map(r => [r.h, r])); for (const r of R.hours) { const o = had.get(r.h), x = o ? mergeHour(o, r) : r; if (!o || JSON.stringify(sorted(x)) !== JSON.stringify(sorted(o))) { ops.dch.put.push(x); hours++; } } }
    const A = Object.assign({ u: ACC, id: '', user: '', name: '', since: 0, date: '', imports: [] }, acc || {}), take = (k, v) => { if (v && (!older || !A[k])) A[k] = v; };
    if (R.id && !A.id) A.id = R.id;
    if (A.id) A.since = snowTime(A.id);
    take('user', R.user); take('name', R.name); if (R.prof) A.prof = clean.prof(older ? Object.assign({}, R.prof, acc.prof) : Object.assign({}, acc && acc.prof, R.prof)); if (R.ads && (R.ads.n || R.ads.q)) take('ads', clean.ads(R.ads)); if (R.tel && (!A.tel || R.tel.last >= A.tel.last)) A.tel = clean.tel(R.tel);
    if (A.date < date) A.date = date;
    const size = zips.reduce((t, z) => t + z.size, 0);
    A.imports = list(acc && acc.imports).concat([{ at, date, older, parts: zips.map(z => z.name), size, added, known, events: R.tel ? R.tel.uniq : 0, errors: R.errors.length }]);
    ops.dcacc.put.push(A);
    await commit(db, ops, (w, n) => io.progress({ phase: 'mod', label: 'Discord', text: $t('Écriture en base'), done: w, total: n, bytes: w, totalBytes: n || 1 }));
    await aggregate(db, io);
    return { date, older, parts: zips.length, size, added, known, undated: R.undated, chans: R.msgs.size, guilds: R.guilds ? R.guilds.size : 0, tel: R.tel ? { raw: R.tel.raw, uniq: R.tel.uniq, hours } : null, has: R.has, errors: R.errors };
  }
  const sorted = o => (isObj(o) ? Object.fromEntries(Object.keys(o).sort().map(k => [k, sorted(o[k])])) : o);
  // À refaire : posé en même temps que des messages, levé avec les statistiques qui en tiennent compte
  const STALE = { k: 'dcaggv|' + ACC, v: 0 };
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
  /* Ce que le compte garde en bloc : relu champ par champ, à l'import comme au retour d'une sauvegarde. Une valeur inattendue est laissée de côté */
  const counts = (o, max) => Object.fromEntries(Object.entries(isObj(o) ? o : {}).filter(([k, v]) => k.length <= 200 && good(v) && k !== '__proto__').slice(0, max || 500)), texts = (L, max) => list(L).filter(x => typeof x === 'string' && x.length <= 400).slice(0, max || 100);
  const clean = {
    prof: p => (isObj(p) ? { rel: counts(p.rel), con: counts(p.con), ses: counts(p.ses), nSes: good(p.nSes) ? p.nSes : 0, friends: list(p.friends).filter(x => Array.isArray(x) && idOf(x[0]) && okName(x[1])).map(x => [x[0], x[1]]).slice(0, 5000), games: list(p.games).filter(x => Array.isArray(x) && idOf(x[0]) && good(x[1])).map(x => [x[0], x[1], good(x[2]) ? x[2] : 0]).slice(0, 2000) } : null),
    ads: a => { if (!isObj(a)) return null; const o = { n: good(a.n) ? a.n : 0, gen: {}, ids: {} }; for (const k of ['age', 'plat']) if (okName(a[k]) && a[k]) o[k] = a[k]; for (const k of ['aud', 'apps', 'sub']) if (good(a[k])) o[k] = a[k]; for (const k of ['audL', 'appL']) if (texts(a[k]).length) o[k] = texts(a[k]); for (const [f, max] of [['gen', 100], ['ids', 500]]) for (const [k, L] of Object.entries(isObj(a[f]) ? a[f] : {})) if (/^\w{2,8}$/.test(k) && texts(L, max).length) o[f][k] = texts(L, max); if (Array.isArray(a.q) && a.q.length === 3 && a.q.every(good)) o.q = a.q; return o; },
    tel: t => (isObj(t) && good(t.raw) && good(t.uniq) ? { raw: t.raw, uniq: t.uniq, undated: good(t.undated) ? t.undated : 0, size: good(t.size) ? t.size : 0, kinds: good(t.kinds) ? t.kinds : 0, first: good(t.first) ? t.first : 0, last: good(t.last) ? t.last : 0, by: Object.fromEntries(Object.entries(isObj(t.by) ? t.by : {}).filter(([k, v]) => /^\w{2,20}$/.test(k) && Array.isArray(v) && v.length === 2 && v.every(good))), top: list(t.top).filter(x => Array.isArray(x) && okName(x[0]) && good(x[1])).map(x => [x[0], x[1]]).slice(0, 40), apps: Object.fromEntries(Object.entries(isObj(t.apps) ? t.apps : {}).filter(([k, v]) => idOf(k) && okName(v)).slice(0, 2000)) } : null),
  };

  /* ---------- Le texte d'un message ----------
   * Discord écrit « <@123> » pour une personne, « <:pog:456> » pour un émoji de serveur, « <#789> » pour un salon. who et chan : ce que l'on sait en nommer. */
  const TAG = /<(@[!&]?|#|a?:([\w~]{1,64}):|t:|\/[^:<>\n]{1,100}:)(-?\d{1,24})(?::[a-zA-Z])?>/g, URL_RE = /\bhttps?:\/\/[^\s<>]+/gi;
  const show = (x, who, chan) => String(x || '').replace(TAG, (m, k, emo, id) => (emo ? `:${emo}:` : k === '@' || k === '@!' ? '@' + ((who && who[id]) || $t('quelqu\'un')) : k === '@&' ? '@' + $t('un rôle') : k === '#' ? '#' + ((chan && chan[id]) || $t('un salon')) : k === 't:' ? core.fdl(+id) : k.slice(0, -1)));
  const bare = x => x.replace(TAG, ' ').replace(URL_RE, ' ').replace(/(?<!\S)@(?:everyone|here)(?!\S)/g, ' '), hostOf = u => { const m = /^https?:\/\/(?:[^@/?#]*@)?(?:www\.|m\.)?([a-z0-9.-]{1,120})/i.exec(u); return m ? m[1].toLowerCase() : ''; };
  // Mots : ce que des espaces séparent et qui porte une lettre ou un chiffre ; ni mention (« @everyone » compris), ni émoji, ni lien
  const countWords = x => { let k = 0; for (const w of bare(x).split(/\s+/)) if (/[\p{L}\p{N}]/u.test(w)) k++; return k; };

  /* ---------- Statistiques ----------
   * Calcul pur (testable sans navigateur). Rien n'est estimé : sans la donnée, pas de chiffre. L : des messages triés. */
  const TOP = 60, best = days => { let b = null; for (const [dk, v] of Object.entries(days)) if (!b || v > b.n || (v === b.n && dk < b.dk)) b = { dk, n: v }; return b; };
  function measure(L) {
    const G = { n: 0, w: 0, t: 0, empty: 0, p: 0, pn: 0, pk: {}, links: 0, linked: 0, ment: 0, every: 0, emoC: 0, night: 0, first: 0, last: 0, hours: new Array(24).fill(0), heat: new Array(168).fill(0), months: {}, years: {}, days: {}, long: null }, words = new Map(), emo = new Map(), own = new Map(), who = new Map(), hosts = new Map();
    for (const r of L) {
      const d = new Date(r.tm), h = d.getHours(), dk = dkOf(r.tm), x = typeof r.x === 'string' ? r.x : '', p = typeof r.p === 'string' ? r.p : '';
      G.n++; if (!G.first) G.first = r.tm; G.last = r.tm; if (h < 5) G.night++;
      G.hours[h]++; G.heat[((d.getDay() + 6) % 7) * 24 + h]++; up(G.days, dk); up(G.months, dk.slice(0, 7)); up(G.years, dk.slice(0, 4));
      if (p) { G.pn++; G.p += p.length; for (const c of p) up(G.pk, c); }
      if (!x) { if (!p) G.empty++; continue; }
      G.t++; G.w += countWords(x);
      const U = x.match(URL_RE); if (U) { G.linked++; G.links += U.length; for (const u of U) { const s = hostOf(u); if (s) inc(hosts, s); } }
      for (const m of x.matchAll(TAG)) { if (m[2]) { G.emoC++; inc(own, m[2]); } else if (m[1] === '@' || m[1] === '@!') { G.ment++; inc(who, m[3]); } else if (m[1] === '@&') G.ment++; }
      G.every += (x.match(/(?<!\S)@(?:everyone|here)(?!\S)/g) || []).length;
      const y = bare(x); core.eachWord(y, w => inc(words, w)); core.eachEmoji(y, e => inc(emo, e));
      if (!G.long || x.length >= G.long.n) { const len = [...show(x)].length; if (!G.long || len > G.long.n) G.long = { n: len, tm: r.tm, i: r.i, c: r.c }; }
    }
    const top = (m, k) => [...m].sort(byN).slice(0, k);
    return Object.assign(G, { best: best(G.days), streak: core.longestStreak(Object.keys(G.days)), words: top(words, 40), emojis: top(emo, 20), own: top(own, 20), who: top(who, 20), hosts: top(hosts, 20) });
  }
  // Les heures de télémétrie, additionnées à l'heure du téléphone. M : tes messages, pour les comparer sur la même période
  function foldHours(H, M) {
    if (!H.length) return null;
    const T = { n: 0, k: dict(), sec: 0, used: 0, long: 0, longAt: 0, first: 0, last: 0, months: {}, days: {}, opens: new Array(24).fill(0), openDays: {}, vocMonths: {}, active: 0 }, g = new Map(), b = new Map(), e = new Map(), d = new Map(), f = new Map(), v = new Map();
    const each = (o, m) => { for (const [k, x] of Object.entries(isObj(o) ? o : {})) if (good(x) && x) inc(m, k, x); };
    for (const r of H.slice().sort((x, y) => cmpS(x.h, y.h))) {
      if (!okHour(r.h)) continue;
      const tm = Date.parse(r.h + ':00:00Z'); if (!okTime(tm)) continue;
      const dk = dkOf(tm), n = good(r.n) ? r.n : 0, k = isObj(r.k) ? r.k : {};
      if (!T.first) T.first = tm; T.last = tm + HOUR - 1; T.n += n; up(T.days, dk, n); up(T.months, dk.slice(0, 7), n);
      for (const [q, x] of Object.entries(k)) if (good(x)) up(T.k, q, x);
      if (good(k.app) && k.app) { T.opens[new Date(tm).getHours()] += k.app; up(T.openDays, dk, k.app); }
      if (good(r.s) && r.s) { T.sec += r.s; up(T.vocMonths, dk.slice(0, 7), r.s); } if (good(r.u)) T.used += r.u; if (good(r.m) && r.m > T.long) { T.long = r.m; T.longAt = tm; }
      each(r.g, g); each(r.b, b); each(r.e, e); each(r.f, f); each(r.v, v);
      for (const [q, x] of Object.entries(isObj(r.d) ? r.d : {})) if (good(x) && x) { const o = d.get(q); if (o) { o[0] += x; o[2] = tm; } else d.set(q, [x, tm, tm]); }
    }
    if (!T.first) return null;
    T.active = Object.values(T.days).filter(Boolean).length;
    T.games = [...new Set([...g.keys(), ...b.keys()])].map(q => [q, g.get(q) || 0, b.get(q) || 0]).sort((x, y) => y[1] - x[1] || y[2] - x[2] || cmpS(x[0], y[0])).slice(0, 200);
    T.reacts = [...e].sort(byN).slice(0, 30); T.isps = [...f].sort(byN).slice(0, 30); T.places = [...v].sort(byN).slice(0, 200); T.devices = [...d].map(([q, x]) => [q, ...x]).sort((x, y) => y[1] - x[1] || cmpS(x[0], y[0])).slice(0, 30); T.bestOpen = best(T.openDays); delete T.openDays;
    T.msgs = M.filter(m => m.tm >= T.first && m.tm <= T.last).length;
    return T;
  }
  function buildAgg(X) { // X : { msgs, chans, guilds, hours, acc }
    const L = X.msgs.slice().sort((x, y) => x.tm - y.tm || cmpS(x.i, y.i)), G = Object.assign({ v: AGG_V, at: Date.now() }, measure(L)), C = new Map(X.chans.map(c => [c.c, c])), by = new Map(), A = X.acc || {}, others = c => list(c.m).filter(x => x !== A.id);
    for (const m of L) { const l = by.get(m.c); if (l) l.push(m); else by.set(m.c, [m]); }
    // Un serveur dont l'archive ne donne que le nom retrouve son numéro, si un seul le porte
    const gid = new Map(), names = new Map(); for (const g of X.guilds) { gid.set(g.g, g); if (g.t) names.set(g.t, names.has(g.t) ? '' : g.g); } for (const c of X.chans) if (c.g && c.s && !gid.has(c.g) && !names.has(c.s)) names.set(c.s, c.g);
    const S = new Map(X.guilds.map(g => [g.g, { g: g.g, t: g.t || '', on: g.on ? 1 : 0, own: g.own ? 1 : 0, n: 0, w: 0, ch: 0, first: 0, last: 0 }])), P = { dm: [0, 0], grp: [0, 0], srv: [0, 0], autre: [0, 0] };
    G.chans = [];
    for (const [c, l] of by) {
      const i = C.get(c) || { c, k: 'autre', t: '' }, k = Object.hasOwn(P, i.k) ? i.k : 'autre', q = { c, k, t: i.t || '', ...measureLight(l) };
      P[k][0]++; P[k][1] += l.length;
      if (k === 'srv') { const g = i.g || names.get(i.s) || (i.s ? 'n:' + i.s : ''); if (i.y) q.y = i.y; if (g) { q.g = g; const o = S.get(g) || S.set(g, { g, t: i.s || '', on: 0, own: 0, n: 0, w: 0, ch: 0, first: 0, last: 0 }).get(g); if (!o.t && i.s) o.t = i.s; o.n += q.n; o.w += q.w; o.ch++; if (!o.first || q.first < o.first) o.first = q.first; if (q.last > o.last) o.last = q.last; } }
      const m = others(i); if (k === 'dm' && m.length === 1) q.id = m[0]; if (k === 'grp' && m.length) q.m = m;
      G.chans.push(q);
    }
    G.chans.sort((x, y) => y.n - x.n || y.last - x.last || cmpS(x.c, y.c));
    G.guilds = [...S.values()].sort((x, y) => y.n - x.n || cmpS(x.t, y.t) || cmpS(x.g, y.g)); G.kinds = P;
    /* Serveurs : actifs (dans ta liste, et tu y as écrit), silencieux (dans ta liste, jamais un message), quittés (tu y as écrit, mais ta dernière archive ne les
     * cite plus). Sans la liste des serveurs, on ne sait pas : on ne dit rien */
    const listed = X.guilds.some(g => g.on); G.srv = listed ? { on: G.guilds.filter(g => g.on && g.n).length, mute: G.guilds.filter(g => g.on && !g.n).length, left: G.guilds.filter(g => !g.on && g.n).length, listed: 1 } : { on: G.guilds.filter(g => g.n).length, mute: 0, left: 0, listed: 0 };
    // Qui est « @123 » : tes amis, puis les personnes de tes messages privés
    const prof = clean.prof(A.prof); G.names = dict(); for (const c of X.chans) if (c.k === 'dm' && c.t && others(c).length === 1) G.names[others(c)[0]] = c.t; for (const [id, t] of prof ? prof.friends : []) if (t) G.names[id] = t;
    G.dayTop = dict(); { const D = new Map(); for (const m of L) { const dk = dkOf(m.tm), o = D.get(dk) || D.set(dk, new Map()).get(dk); inc(o, m.c); } for (const [dk, o] of D) G.dayTop[dk] = [...o].sort(byN)[0]; }
    G.tel = foldHours(X.hours, L);
    return G;
  }
  // Le strict nécessaire pour une ligne de classement
  function measureLight(L) { const o = { n: 0, w: 0, tx: 0, p: 0, first: 0, last: 0 }; for (const r of L) { o.n++; if (!o.first) o.first = r.tm; o.last = r.tm; if (typeof r.x === 'string' && r.x) { o.tx++; o.w += countWords(r.x); } if (typeof r.p === 'string') o.p += r.p.length; } return o; }
  /* Nom d'un salon à l'écran : le sien, sinon les membres d'un groupe que l'on sait nommer. '' : à l'écran de dire « Salon sans nom » */
  const groupName = (m, names) => { const L = list(m).map(x => names[x]).filter(Boolean); return L.length ? L.slice(0, 3).join(', ') + (list(m).length > Math.min(3, L.length) ? ` + ${list(m).length - Math.min(3, L.length)}` : '') : ''; };
  // Texte de recherche : tes messages, les salons, les serveurs. msgs : [salon, date, identifiant]
  function buildCorpus(X, G) {
    const lines = [], off = [], ci = [], ts = [], ref = [], msgs = [], chans = [], guilds = [], cn = dict(); let pos = 0;
    for (const c of X.chans) if (c.t) cn[c.c] = c.t;
    const add = (t, kind, tm, r) => { const s = core.normText(t); lines.push(s); off.push(pos); ci.push(kind); ts.push(Math.floor((tm || 0) / 1000) >>> 0); ref.push(r); pos += s.length + 1; };
    for (const m of X.msgs) if (typeof m.x === 'string' && m.x) { add(show(m.x, G.names, cn).replace(/\n/g, ' '), 0, m.tm, msgs.length); msgs.push([m.c, m.tm, m.i]); }
    for (const c of G.chans) { const t = c.t || groupName(c.m, G.names); if (t) { add(t, 1, c.last, chans.length); chans.push(c.c); } }
    for (const g of G.guilds) if (g.t) { add(g.t, 2, g.last, guilds.length); guilds.push(g.g); }
    return { text: lines.join('\n'), off: Uint32Array.from(off), ci: Uint8Array.from(ci), ts: Uint32Array.from(ts), ref: Uint32Array.from(ref), msgs, chans, guilds };
  }
  async function aggregate(db, io) {
    io && io.progress({ phase: 'final', text: $t('Statistiques Discord et texte de recherche…'), done: 0, total: 1, bytes: 0, totalBytes: 1 });
    const get = s => core.getAll(db, s, core.prefix(ACC)), X = { msgs: await get('dcm'), chans: await get('dcc'), guilds: await get('dcg'), hours: await get('dch'), acc: await core.getOne(db, 'dcacc', ACC) }, G = buildAgg(X);
    // D'un bloc : si la place manque, les anciennes statistiques restent, et STALE les fait refaire au prochain lancement
    await commit(db, { kv: { del: [], put: [{ k: 'dcagg|' + ACC, v: G }, { k: 'dccorpus|' + ACC, v: buildCorpus(X, G) }, { k: 'dcaggv|' + ACC, v: AGG_V }] } }, () => {});
  }
  async function aggregateAll(db, io) { if ((await core.getAll(db, 'dcacc')).length) await aggregate(db, io); }
  // Effacer Discord (les autres plateformes ne bougent pas)
  async function wipe(db) {
    for (const s of ['dcm', 'dcc', 'dcg', 'dch']) await core.delKeys(db, s, [core.prefix(ACC)]);
    await core.delKeys(db, 'kv', ['dcagg|' + ACC, 'dccorpus|' + ACC, 'dcaggv|' + ACC]);
    await core.delKeys(db, 'dcacc', [ACC]);
  }
  async function task(d, io) {
    const db = await core.openDB();
    try {
      if (d.op === 'aggregate') await aggregateAll(db, io);
      else if (d.op === 'wipe') await wipe(db);
      else throw new Error($t('opération inconnue'));
      return { ok: true };
    } finally { db.close(); }
  }

  /* ---------- Pour l'interface : lectures ciblées ---------- */
  async function load(db) {
    const acc = await core.getOne(db, 'dcacc', ACC);
    if (!acc) return null;
    const agg = (await core.kvGet(db, 'dcagg|' + ACC)) || null;
    if (agg) { for (const k of ['months', 'years', 'days', 'dayTop', 'names']) core.bare(agg[k]); if (agg.tel) for (const k of ['months', 'days', 'vocMonths', 'k']) core.bare(agg.tel[k]); }
    const prof = clean.prof(acc.prof), tel = clean.tel(acc.tel);
    return { acc: { id: acc.id || '', user: acc.user || '', name: acc.name || '', since: okTime(acc.since), imports: list(acc.imports).filter(isObj) }, prof, ads: clean.ads(acc.ads), arch: tel, agg };
  }
  const loadCorpus = db => core.kvGet(db, 'dccorpus|' + ACC), byTime = (x, y) => x.tm - y.tm || cmpS(x.i, y.i);
  const chanRecords = async (db, c) => (await core.getAll(db, 'dcm', core.prefix(ACC, c))).sort(byTime);
  async function dayRecords(db, dk) { const [y, m, d] = dk.split('-').map(Number), t0 = new Date(y, m - 1, d).getTime(), t1 = new Date(y, m - 1, d + 1).getTime() - 1; return (await core.getAll(db, 'dcm', IDBKeyRange.bound([ACC, t0], [ACC, t1]), 'at')).sort(byTime); }
  async function stale(db) { if (!(await core.getOne(db, 'dcacc', ACC))) return false; return ((await core.kvGet(db, 'dcaggv|' + ACC)) || 0) < AGG_V; }
  // Pour « Ce jour-là » : une entrée par journée où tu as écrit
  const otdItems = g => Object.entries((g && g.days) || {}).map(([dk, n]) => ({ ts: Math.floor(new Date(dk + 'T12:00:00').getTime() / 1000), dk, n, top: ((g.dayTop || {})[dk] || [''])[0] }));
  /* Jeux : ceux que Discord a vus tourner. Le temps vient de ton compte (en secondes, écrit par Discord), les lancements et les relevés de la télémétrie. Le compte ne
   * donne qu'un numéro d'application : sans évènement qui la nomme, elle est comptée, jamais devinée. Rend { list: [[nom, secondes, lancements, relevés, dernière fois]], unnamed, sec } */
  function gamesOf(r) {
    const M = new Map(), apps = (r.arch && r.arch.apps) || {}; let unnamed = 0, sec = 0;
    for (const [t, a, b] of (r.agg && r.agg.tel && r.agg.tel.games) || []) M.set(t, [t, 0, a, b, 0]);
    for (const [id, s, last] of (r.prof && r.prof.games) || []) { sec += s; const t = Object.hasOwn(apps, id) ? apps[id] : ''; if (!t) { unnamed++; continue; } const o = M.get(t) || M.set(t, [t, 0, 0, 0, 0]).get(t); o[1] += s; if (last > o[4]) o[4] = last; }
    return { list: [...M.values()].sort((x, y) => y[1] - x[1] || y[2] - x[2] || y[3] - x[3] || cmpS(x[0], y[0])), unnamed, sec };
  }
  // « 25_34 » → [25, 34] ; « 65_plus » → [65, 0] ; autre chose : null, affiché tel quel
  const ageOf = s => { const m = /^(\d{1,2})\s?(?:_|-|_to_)\s?(\d{1,3}|plus)$/i.exec(s || '') || /^(\d{1,2})(\+)$/.exec(s || ''); return m ? [+m[1], +m[2] || 0] : null; };
  // Un temps en clair, à la minute : « 87 h 05 » ; durFr arrondirait à l'heure
  const spent = s => { const m = Math.round(s / 60); return m < 60 ? $t`${Math.max(1, m)} min` : $t`${core.NF0.format(Math.floor(m / 60))} h ${pad(m % 60)}`; };

  /* ---------- Anecdotes Discord ----------
   * Uniquement des chiffres déjà calculés. Chaque anecdote : humeur du petit miroir, texte, noms à flouter (hide) et sa source. */
  function anecdotes(r) {
    const F = [], add = (id, mood, text, hide, src) => F.push({ id, mood, text, hide: (hide || []).filter(Boolean), src: src || null }), g = r.agg;
    if (!g) return F;
    const nf = x => core.NF0.format(Math.round(x || 0)), pct = (a, b) => nf((100 * a) / (b || 1)), one = x => LG.n(Math.round(10 * x) / 10), day = tm => core.fdl(tm / 1000), T = g.tel, A = r.arch, k = (T && T.k) || {}, P = r.prof, D = r.ads, srv = id => { const s = g.guilds.find(x => x.g === id); return (s && s.t) || $t('un serveur sans nom'); }, chan = c => c.t || groupName(c.m, g.names) || $t('un salon sans nom');
    if (T && T.msgs >= 10 && T.n > 10 * T.msgs) add('telemetrie', 'surpris', $t`Pour ${pl(T.msgs, 'message envoyé', 'messages envoyés')}, Discord a noté ${nf(T.n)} évènements sur la même période : ${nf(T.n / T.msgs)} par message. Le greffier ne prend pas de pause.`, [], { tab: 'note' });
    if (A && A.uniq >= 100 && A.raw > 1.2 * A.uniq) add('doublons', 'pensif', $t`Ton archive écrit chaque évènement ${one(A.raw / A.uniq)} fois en moyenne : ${nf(A.raw)} lignes pour ${nf(A.uniq)} évènements. Miroir n'en compte qu'un.`, [], { tab: 'note' });
    if (r.acc.since) add('naissance', 'nostalgique', $t`Ton compte a été créé le ${day(r.acc.since)}. Discord n'a pas besoin de le noter : la date est écrite dans ton numéro.`, []);
    const c1 = g.chans[0], c2 = g.chans[1], s1 = g.guilds.find(x => x.n), s2 = g.guilds.filter(x => x.n)[1];
    if (c1 && c2 && c1.n >= 20) add('salon', 'fier', $t`${chan(c1)} reçoit ${pct(c1.n, g.n)} % de tes messages Discord. ${c1.n > 3 * c2.n ? $t('Les autres salons font de la figuration.') : $t('Les autres se partagent le reste.')}`, [chan(c1)], { chan: c1.c });
    if (s1 && s2 && s1.n >= 20 && s1.t) add('serveur', 'content', $t`Ton serveur n° 1 : ${s1.t}, ${nf(s1.n)} messages dans ${pl(s1.ch, 'salon', 'salons')}.`, [s1.t], { srv: s1.g });
    if (g.srv.listed && g.srv.mute >= 3) add('silencieux', 'pensif', $t`Tu es membre de ${nf(g.srv.on + g.srv.mute)} serveurs, et tu n'as jamais écrit dans ${nf(g.srv.mute)} d'entre eux. Une présence discrète.`, [], { tab: 'muets' });
    if (g.empty >= 10) add('vides', 'pensif', $t`${nf(g.empty)} messages sans texte ni pièce jointe : autocollants, appels, épingles. L'archive garde l'heure, pas le contenu.`, [], { tab: 'contenu' });
    if (g.p >= 20) add('pieces', 'content', $t`${nf(g.p)} pièces jointes envoyées${g.pk.i ? $t`, dont ${pl(g.pk.i, 'image', 'images')}` : ''}. L'archive n'en contient que l'adresse ; Miroir ne garde que le compte.`, [], { tab: 'contenu' });
    if (T && T.sec >= 36000) add('vocal', 'fier', $t`${nf(T.sec / 3600)} heures en vocal. ${T.sec >= 10 * 86400 ? $t`Mises bout à bout : ${nf(T.sec / 86400)} jours sans raccrocher.` : $t('Le clavier, lui, s\'est reposé.')}`, [], { tab: 'vocal' });
    if (T && T.long >= 3 * 3600) add('marathon', 'surpris', $t`Ta plus longue présence en vocal a duré ${spent(T.long)}, commencée le ${day(T.longAt)}. Personne n'a voulu raccrocher le premier.`, [], { tab: 'vocal' });
    if (k.miss >= 5) add('manques', 'pensif', $t`${nf(k.miss)} appels manqués. Discord n'a pas oublié, lui.`, [], { tab: 'vocal' });
    if (k.app >= 100 && T.active >= 7) add('ouvertures', 'surpris', `${$t`${nf(k.app)} ouvertures de Discord en ${nf(T.active)} jours d'activité, soit ${one(k.app / T.active)} par jour.`}${T.bestOpen && T.bestOpen.n >= 20 ? ' ' + $t`Record : ${nf(T.bestOpen.n)} le ${core.fdk(T.bestOpen.dk)}.` : ''}`, [], { tab: 'horloge' });
    if (k.ad >= 20) add('pubs', 'surpris', $t`${nf(k.ad)} décisions publicitaires prises à ton sujet. Tu n'as été consulté pour aucune.`, [], { tab: 'note' });
    if (k.th >= 5) add('thermique', 'rieur', $t`Discord a noté ${nf(k.th)} fois la température de ton appareil. Un thermomètre aurait suffi.`, [], { tab: 'note' });
    if (k.ip >= 100) add('adresse', 'pensif', $t`Ton adresse IP accompagne ${nf(k.ip)} évènements. Miroir les a comptés, pas recopiés.`, [], { tab: 'note' });
    if (D && ageOf(D.age)) { const [a, b] = ageOf(D.age); add('age', 'pensif', b ? $t`Pour ses annonceurs, Discord te range chez les ${a} à ${b} ans. C'est son avis.` : $t`Pour ses annonceurs, Discord te range chez les ${a} ans et plus. C'est son avis.`, [], { tab: 'note' }); }
    const J = gamesOf(r), j1 = J.list[0]; if (j1 && j1[1] >= 36000) add('jeu', 'fier', $t`${j1[0]} : ${nf(j1[1] / 3600)} heures de jeu relevées par Discord. Le score, lui, n'est pas dans l'archive.`, [j1[0]], { tab: 'jeux' });
    if (k.re >= 20) add('reactions', 'rieur', `${$t`${nf(k.re)} réactions ajoutées.`}${T.reacts[0] && T.reacts[0][1] >= 5 ? ' ' + $t`Ta préférée : ${T.reacts[0][0]}, ${nf(T.reacts[0][1])} fois.` : ''}`, [], { tab: 'actions' });
    if (k.ed >= 20) add('corrections', 'pensif', $t`${nf(k.ed)} messages modifiés${k.de >= 5 ? $t` et ${nf(k.de)} supprimés` : ''} : Discord compte aussi les repentirs.`, [], { tab: 'actions' });
    if (g.w >= 500) add('pages', 'fier', $t`Tu as écrit ${nf(g.w)} mots, soit environ ${nf(g.w / 250)} pages de livre. Sans les répliques des autres, l'intrigue est confuse.`, [], { tab: 'contenu' });
    if (g.night >= 10) add('nuit', 'nuit', `${$t`${nf(g.night)} de tes messages sont partis entre minuit et 5 h, soit ${pct(g.night, g.n)} %.`}${core.quipLine('nuit', { n: g.night, tot: g.n, quoi: $t('messages') })}`, [], { tab: 'horloge' });
    let pi = 0; g.heat.forEach((v, i) => { if (v > g.heat[pi]) pi = i; });
    if (g.heat[pi] >= 5) add('heure', 'content', $t`Ton heure de pointe sur Discord : le ${core.DAYS_FR[Math.floor(pi / 24)]} vers ${pi % 24} h.`, [], { tab: 'horloge' });
    if (g.best && g.best.n >= 20) add('jour', 'surpris', `${$t`Le ${core.fdk(g.best.dk)}, ${nf(g.best.n)} messages en une seule journée.`}${core.quipLine('rafale', { n: g.best.n, quoi: $t('messages') })}`, [], { day: g.best.dk });
    if (g.streak && g.streak.n >= 5) add('serie', 'fier', `${$t`${nf(g.streak.n)} jours de suite avec au moins un message, du ${core.fdk(g.streak.from)} au ${core.fdk(g.streak.to)}.`}${core.quipLine('serie', { n: g.streak.n })}`, [], { day: g.streak.from });
    if (g.long && g.long.n >= 400) add('pave', 'surpris', $t`Ton plus long message fait ${nf(g.long.n)} caractères, le ${day(g.long.tm)}. Ce que l'on t'a répondu n'est pas dans l'archive.`, [], { msg: [g.long.c, g.long.tm, g.long.i] });
    if (g.words[0] && g.words[0][1] >= 5) add('mot', 'content', $t`Ton mot fétiche sur Discord : « ${g.words[0][0]} », écrit ${nf(g.words[0][1])} fois.`, [g.words[0][0]], { search: g.words[0][0] });
    if (g.emojis[0] && g.emojis[0][1] >= 5) add('emoji', 'rieur', $t`Ton émoji fétiche sur Discord : ${g.emojis[0][0]}, ${nf(g.emojis[0][1])} fois.`, [], { tab: 'contenu' });
    if (g.own[0] && g.own[0][1] >= 5) add('perso', 'rieur', $t`:${g.own[0][0]}: est ton émoji de serveur préféré, ${nf(g.own[0][1])} fois. Hors de Discord, personne ne sait à quoi il ressemble.`, [':' + g.own[0][0] + ':'], { tab: 'contenu' });
    const w1 = g.who[0], nm = w1 && g.names[w1[0]]; if (nm && w1[1] >= 5) add('mention', 'content', $t`La personne que tu interpelles le plus : ${nm}, ${nf(w1[1])} mentions.`, [nm]);
    if (P && P.rel.ami >= 5) add('amis', 'content', $t`${nf(P.rel.ami)} amis sur Discord, et des messages privés avec ${nf(g.kinds.dm[0])} personnes.`, [], { tab: 'dm' });
    if (g.first) add('premier', 'nostalgique', $t`Ton plus ancien message exporté date du ${day(g.first)}. Ceux que tu as effacés ne sont pas dans l'archive.`, [], { day: dkOf(g.first) });
    return F;
  }

  // Socle commun pour croiser les plateformes (voir engine.js) : tes messages par mois et par jour, et les personnes de tes messages privés
  const activity = g => ({ unit: 'messages envoyés', months: Object.assign({}, (g && g.months) || {}), days: Object.assign({}, (g && g.days) || {}) });
  const people = g => list(g && g.chans).filter(c => c.k === 'dm' && c.t).map(c => ({ id: c.id || c.c, name: c.t, n: c.n, first: c.first, last: c.last }));
  // Bilan en image (5.2.1, voir engine.js) : des nombres et des dates, jamais un nom, un salon ni un mot
  function cardRows(g) {
    if (!g) return [];
    const L = [], T = g.tel;
    if (g.n) L.push({ k: 'sent', one: $k('message envoyé'), many: $k('messages envoyés'), months: Object.assign({}, g.months), first: g.first, last: g.last });
    if (T && T.sec) L.push({ k: 'voc', one: $k('heure en vocal'), many: $k('heures en vocal'), div: 3600, months: Object.assign({}, T.vocMonths), first: T.first, last: T.last });
    if (T && T.n) L.push({ k: 'tel', one: $k('évènement noté'), many: $k('évènements notés'), months: Object.assign({}, T.months), first: T.first, last: T.last });
    return L;
  }

  return {
    id: 'discord', label: 'Discord', short: 'Discord', VERSION, AGG_V, ACC, stores: STORES, noParts: true,
    rebuiltKv: /^(dcagg|dccorpus)\|/, aggvKv: /^dcaggv\|/, accStore: 'dcacc', vol: { dcm: [$k('message envoyé'), $k('messages envoyés')], dcg: [$k('serveur'), $k('serveurs')], dch: [$k('heure de télémétrie'), $k('heures de télémétrie')] }, wants, detect, prepare, importArchives, aggregateAll, task,
    api: {
      VERSION, AGG_V, ACC, filesOf, detect, wants, idOf, snowTime, timeOf, big, readName, readChannel, attOf, readMessage, pick, readTraits, readQuests, hashSet, hashAt, tally, mergeHour, clean, show, countWords, measure, foldHours, buildAgg, buildCorpus, groupName, gamesOf, ageOf, spent,
      load, loadCorpus, chanRecords, dayRecords, stale, otdItems, anecdotes, activity, people, cardRows, dkOf, OTHER, MIXED,
    },
  };
}
// Inscription du module (lu par l'interface, qui le passe au moteur et au fil d'arrière-plan)
if (typeof self !== 'undefined') (self.MIROIR_MODULES = self.MIROIR_MODULES || []).push(discordEngine);
