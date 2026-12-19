/* Miroir — moteur (V2).
 * Une seule fonction : la page s'en sert pour les outils communs (base, descriptions,
 * normalisation), et l'appli la relance dans un fil d'exécution en arrière-plan (Web Worker)
 * créé depuis un blob, pour que la politique de sécurité de la page s'y applique aussi.
 *
 * Modèle V2 :
 *  - relations = instantanés datés (snaps + rels), créés seulement par un export « Depuis le début » ;
 *  - activité = une réserve par compte qui ne fait que grossir (act, msg, convs, ev),
 *    chaque élément ayant une empreinte stable : réimporter n'ajoute que les nouveautés.
 */
function engineMain() {
  'use strict';
  const IS_WORKER = typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope;

  /* ---------- Base de données locale (IndexedDB) ---------- */
  const DB_NAME = 'miroir', DB_VERSION = 2;
  const STORES = {
    accounts: { keyPath: 'u' },
    imports: { keyPath: 'id', idx: [['acc', 'acc']] },
    snaps: { keyPath: 'id', idx: [['acc', 'acc']] },
    rels: { keyPath: ['s', 'c', 'u'], idx: [['su', ['s', 'u']]] },
    relx: { keyPath: ['a', 'c', 'u'] },
    act: { keyPath: ['a', 'id'], idx: [['au', ['a', 'u']]] },
    convs: { keyPath: ['a', 'c'] },
    msg: { keyPath: ['a', 'c', 'ts', 'o'] },
    ev: { keyPath: ['a', 'f', 'id'] },
    inv: { keyPath: ['s', 'p'] },
    rawx: { keyPath: ['a', 'p'] },
    links: { keyPath: 'k' },
    tags: { keyPath: 'k' },
    kv: { keyPath: 'k' },
  };
  const LEGACY = ['acts', 'threads', 'msgs', 'raw']; // magasins de la V1, vidés après migration
  const BACKUP_STORES = Object.keys(STORES);

  function openDB() {
    return new Promise((res, rej) => {
      const r = indexedDB.open(DB_NAME, DB_VERSION);
      r.onupgradeneeded = () => {
        const db = r.result;
        for (const [name, def] of Object.entries(STORES)) {
          if (db.objectStoreNames.contains(name)) continue;
          const st = db.createObjectStore(name, { keyPath: def.keyPath });
          for (const [iname, kp] of def.idx || []) st.createIndex(iname, kp);
        }
      };
      r.onsuccess = () => { const db = r.result; db.onversionchange = () => db.close(); res(db); };
      r.onerror = () => rej(r.error);
      r.onblocked = () => rej(new Error("La base est bloquée : ferme les autres onglets de l'appli."));
    });
  }
  const reqP = r => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
  function txDone(t) {
    return new Promise((res, rej) => {
      t.oncomplete = () => res();
      t.onerror = () => rej(t.error);
      t.onabort = () => rej(t.error || new Error('Écriture annulée'));
    });
  }
  const prefix = (...k) => IDBKeyRange.bound(k, [...k, []]);
  const snapRange = sid => prefix(sid);
  async function getAll(db, store, query, index, count) {
    const st = db.transaction(store).objectStore(store);
    return reqP((index ? st.index(index) : st).getAll(query, count));
  }
  async function getOne(db, store, key) { return reqP(db.transaction(store).objectStore(store).get(key)); }
  async function countOf(db, store, query) { return reqP(db.transaction(store).objectStore(store).count(query)); }
  async function putOne(db, store, rec) { const t = db.transaction(store, 'readwrite'); t.objectStore(store).put(rec); return txDone(t); }
  async function putMany(db, store, recs) { const t = db.transaction(store, 'readwrite'); const st = t.objectStore(store); for (const r of recs) st.put(r); return txDone(t); }
  async function delKeys(db, store, queries) { const t = db.transaction(store, 'readwrite'); for (const q of queries) t.objectStore(store).delete(q); return txDone(t); }
  async function kvGet(db, k) { const r = await getOne(db, 'kv', k); return r ? r.v : undefined; }
  const kvSet = (db, k, v) => putOne(db, 'kv', { k, v });

  // Suppression d'un import : son instantané et son inventaire. L'activité fusionnée reste.
  async function deleteImport(db, id) {
    const imp = await getOne(db, 'imports', id);
    if (imp && imp.snap) {
      const others = (await getAll(db, 'imports', imp.acc, 'acc')).filter(i => i.id !== id && i.snap === imp.snap);
      if (!others.length) { await delKeys(db, 'rels', [snapRange(imp.snap)]); await delKeys(db, 'snaps', [imp.snap]); }
    }
    await delKeys(db, 'inv', [snapRange(id)]);
    await delKeys(db, 'imports', [id]);
  }
  async function clearActivity(db, a) {
    for (const s of ['act', 'msg', 'convs', 'ev', 'rawx']) await delKeys(db, s, [prefix(a)]);
    await delKeys(db, 'kv', ['agg|' + a, 'corpus|' + a, 'rawdate|' + a]);
  }
  async function deleteAccount(db, a) {
    await clearActivity(db, a);
    await delKeys(db, 'relx', [prefix(a)]);
    for (const i of await getAll(db, 'imports', a, 'acc')) await deleteImport(db, i.id);
    for (const s of await getAll(db, 'snaps', a, 'acc')) { await delKeys(db, 'rels', [snapRange(s.id)]); await delKeys(db, 'snaps', [s.id]); }
    await delKeys(db, 'links', [IDBKeyRange.bound(a + '|', a + '|\uffff')]);
    await delKeys(db, 'tags', [IDBKeyRange.bound(a + '|', a + '|\uffff')]);
    await delKeys(db, 'accounts', [a]);
  }

  /* ---------- Lecture d'un ZIP sans le décompresser en entier ---------- */
  const UTF8 = new TextDecoder('utf-8');
  const UTF8_STRICT = new TextDecoder('utf-8', { fatal: true });
  const u16 = (dv, o) => dv.getUint16(o, true);
  const u32 = (dv, o) => dv.getUint32(o, true);
  const u64 = (dv, o) => Number(dv.getBigUint64(o, true));
  async function bytes(file, start, end) { return new DataView(await file.slice(start, end).arrayBuffer()); }

  async function readZipIndex(file) {
    const size = file.size;
    if (size < 22) throw new Error('Fichier trop petit pour être un ZIP.');
    const tailLen = Math.min(size, 65535 + 22 + 20);
    const tail = await bytes(file, size - tailLen, size);
    let eo = -1;
    for (let i = tailLen - 22; i >= 0; i--) {
      if (u32(tail, i) === 0x06054b50 && i + 22 + u16(tail, i + 20) <= tailLen) { eo = i; break; }
    }
    if (eo < 0) throw new Error('Sommaire ZIP introuvable : fichier incomplet (téléchargement interrompu ?) ou pas un ZIP.');
    let count = u16(tail, eo + 10), cdSize = u32(tail, eo + 12), cdOff = u32(tail, eo + 16);
    const lo = eo - 20;
    if (lo >= 0 && u32(tail, lo) === 0x07064b50) {
      const zo = u64(tail, lo + 8);
      const z = await bytes(file, zo, zo + 56);
      if (u32(z, 0) === 0x06064b50) { count = u64(z, 32); cdSize = u64(z, 40); cdOff = u64(z, 48); }
    }
    if (cdOff + cdSize > size) throw new Error('Sommaire ZIP incohérent : fichier probablement tronqué.');
    const cd = await bytes(file, cdOff, cdOff + cdSize);
    const entries = [];
    let p = 0;
    while (p + 46 <= cd.byteLength && u32(cd, p) === 0x02014b50) {
      const flags = u16(cd, p + 8), method = u16(cd, p + 10);
      let csize = u32(cd, p + 20), usize = u32(cd, p + 24), off = u32(cd, p + 42);
      const nlen = u16(cd, p + 28), elen = u16(cd, p + 30), clen = u16(cd, p + 32);
      const name = UTF8.decode(new Uint8Array(cd.buffer, p + 46, nlen));
      let e = p + 46 + nlen;
      const eEnd = e + elen;
      while (e + 4 <= eEnd) {
        const id = u16(cd, e), sz = u16(cd, e + 2);
        if (id === 1) {
          let q = e + 4;
          if (usize === 0xffffffff) { usize = u64(cd, q); q += 8; }
          if (csize === 0xffffffff) { csize = u64(cd, q); q += 8; }
          if (off === 0xffffffff) { off = u64(cd, q); q += 8; }
        }
        e += 4 + sz;
      }
      if (!name.endsWith('/')) entries.push({ name, method, csize, usize, off, enc: !!(flags & 1) });
      p += 46 + nlen + elen + clen;
    }
    if (count && entries.length === 0) throw new Error('Sommaire ZIP illisible.');
    return entries;
  }
  async function readEntryText(file, e) {
    if (e.enc) throw new Error('fichier chiffré');
    const h = await bytes(file, e.off, e.off + 30);
    if (u32(h, 0) !== 0x04034b50) throw new Error('en-tête local invalide');
    const start = e.off + 30 + u16(h, 26) + u16(h, 28);
    const blob = file.slice(start, start + e.csize);
    let stream;
    if (e.method === 0) stream = blob.stream();
    else if (e.method === 8) stream = blob.stream().pipeThrough(new DecompressionStream('deflate-raw'));
    else throw new Error('compression non gérée (méthode ' + e.method + ')');
    return new Response(stream).text();
  }

  /* ---------- Réparation de l'encodage Meta ---------- */
  const MOJI = /(?:\\u00[89a-fA-F][0-9a-fA-F])+/g;
  function fixMoji(t) {
    if (t.indexOf('\\u00') < 0) return t;
    return t.replace(MOJI, (m, off) => {
      let bs = 0, i = off - 1;
      while (i >= 0 && t.charCodeAt(i) === 92) { bs++; i--; }
      if (bs & 1) return m;
      const n = m.length / 6, b = new Uint8Array(n);
      for (let k = 0; k < n; k++) b[k] = parseInt(m.substr(k * 6 + 4, 2), 16);
      try { return UTF8_STRICT.decode(b); } catch (_) { return m; }
    });
  }

  /* ---------- Extraction tolérante aux changements de format ---------- */
  const USER_RE = /^[A-Za-z0-9._]{1,30}$/;
  const looksUser = s => typeof s === 'string' && USER_RE.test(s) && !/^\d+$/.test(s) && !/^(true|false|null)$/i.test(s);
  function normTs(v) {
    if (typeof v === 'string' && /^\d{9,13}$/.test(v)) v = +v;
    if (typeof v !== 'number' || !(v > 0)) return 0;
    return v > 1e12 ? Math.round(v / 1000) : v;
  }
  const NOT_PROFILE = new Set(['p', 'reel', 'reels', 'stories', 'explore', 'tv', 'direct', 'accounts']);
  function fromHref(h) {
    const m = typeof h === 'string' && h.match(/instagram\.com\/(?:_u\/)?([A-Za-z0-9._]{1,30})\/?(?:[?#]|$)/);
    return m && !NOT_PROFILE.has(m[1]) ? m[1] : null;
  }
  // Identifiant court d'une publication : stable même si Instagram change les paramètres de l'adresse
  function shortcode(h) { const m = typeof h === 'string' && h.match(/\/(?:p|reel|reels|tv)\/([A-Za-z0-9_-]{4,})/); return m ? m[1] : ''; }
  const norm = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
  const normText = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[’`]/g, "'").replace(/\s+/g, ' ');
  function walkLV(node, fn) {
    if (Array.isArray(node)) { for (const x of node) walkLV(x, fn); return; }
    if (!node || typeof node !== 'object') return;
    if (typeof node.label === 'string' && node.value !== undefined) fn(node.label, node.value, node);
    if (node.dict) walkLV(node.dict, fn);
    if (node.vec) walkLV(node.vec, fn);
  }
  const REL_KEYS = {
    relationships_followers: 'followers', relationships_following: 'following',
    relationships_follow_requests_sent: 'req_sent', relationships_permanent_follow_requests: 'req_recent',
    relationships_follow_requests_received: 'req_received', relationships_blocked_users: 'blocked',
    relationships_restricted_users: 'restricted', relationships_close_friends: 'close',
    relationships_hide_stories_from: 'hide_story', relationships_unfollowed_users: 'unfollowed',
    relationships_dismissed_suggested_users: 'dismissed', relationships_following_hashtags: 'hashtags',
    relationships_feed_favorites: 'favorites',
  };
  function relLists(json, base) {
    const out = [];
    if (Array.isArray(json)) {
      if (/^followers(_\d+)?$/.test(base)) out.push(['followers', json]);
      else if (/^following(_\d+)?$/.test(base)) out.push(['following', json]);
    } else if (json && typeof json === 'object') {
      for (const k of Object.keys(json)) if (k.startsWith('relationships_') && Array.isArray(json[k])) out.push([REL_KEYS[k] || k.slice(14), json[k]]);
    }
    return out;
  }
  function relItem(it) {
    if (!it || typeof it !== 'object') return null;
    const s = (it.string_list_data || [])[0] || {};
    const u = looksUser(s.value) ? s.value : looksUser(it.title) ? it.title : fromHref(s.href);
    return u ? { u, ts: normTs(s.timestamp) || normTs(it.timestamp) } : null;
  }
  const ACT_FILES = [
    [/^liked_posts$/, 'like'], [/^liked_comments$/, 'like_c'],
    [/^(post_comments(_\d+)?|reels_comments|comments)$/, 'comment'],
    [/^story_likes$/, 'story_like'],
    [/^(polls|quizzes|emoji_sliders|questions|countdowns|emoji_story_reactions|story_reactions|quick_reactions)$/, 'story'],
    [/^saved_posts$/, 'saved'],
    [/^(posts_viewed|videos_watched)$/, 'view'],
  ];
  const actKind = base => { for (const [re, k] of ACT_FILES) if (re.test(base)) return k; return null; };
  const OWNER_K = /owner|propri|author|auteur|user ?name|nom d.?utilisateur|account|compte/i;
  const USERNAME_L = /user ?name|nom d.?utilisateur|pseudo/i;
  function ownerOf(r, kind) {
    if (looksUser(r.title)) return r.title;
    const smd = r.string_map_data;
    if (smd) for (const k in smd) if (OWNER_K.test(k) && smd[k] && looksUser(smd[k].value)) return smd[k].value;
    if (r.label_values) {
      let best = null;
      walkLV(r.label_values, (l, v) => { if (!best && USERNAME_L.test(l) && looksUser(v)) best = v; });
      if (!best) walkLV(r.label_values, (l, v) => { if (!best && OWNER_K.test(l) && looksUser(v)) best = v; });
      if (!best) walkLV(r.label_values, (l, v, n) => { if (!best) best = fromHref(n.href) || fromHref(v); });
      if (best) return best;
    }
    const s = (r.string_list_data || [])[0];
    if (s) {
      if (kind !== 'like' && kind !== 'like_c' && looksUser(s.value)) return s.value;
      const h = fromHref(s.href);
      if (h) return h;
    }
    return null;
  }
  function tsOf(r) {
    let t = normTs(r.timestamp) || normTs(r.creation_timestamp) || normTs(r.timestamp_ms);
    if (t) return t;
    for (const s of r.string_list_data || []) if ((t = normTs(s && s.timestamp))) return t;
    const smd = r.string_map_data;
    if (smd) for (const k in smd) if (smd[k] && (t = normTs(smd[k].timestamp))) return t;
    if (r.label_values) walkLV(r.label_values, (l, v) => { if (!t && /time|heure|date/i.test(l)) t = normTs(v); });
    if (!t && typeof r.title === 'string') t = normTs(r.title);
    return t || 0;
  }
  function textOf(r, kind) {
    const smd = r.string_map_data;
    if (smd) for (const k in smd) if (/comment/i.test(k) && smd[k] && typeof smd[k].value === 'string') return smd[k].value;
    let x = '';
    if (r.label_values) walkLV(r.label_values, (l, v) => { if (!x && /comment/i.test(l) && typeof v === 'string') x = v; });
    if (x) return x;
    if (kind === 'story') { const s = (r.string_list_data || [])[0]; if (s && typeof s.value === 'string') return s.value; }
    return '';
  }
  function hrefOf(r) {
    const s = (r.string_list_data || [])[0];
    if (s && typeof s.href === 'string' && shortcode(s.href)) return s.href;
    const smd = r.string_map_data;
    if (smd) for (const k in smd) if (smd[k] && shortcode(smd[k].href)) return smd[k].href;
    let h = '';
    if (r.label_values) walkLV(r.label_values, (l, v, n) => { if (!h && shortcode(n.href || v)) h = n.href || v; });
    return h;
  }
  function personalInfo(json) {
    const pairs = [];
    (function collect(o) {
      if (!o || typeof o !== 'object') return;
      if (Array.isArray(o)) { o.forEach(collect); return; }
      if (o.string_map_data) for (const k in o.string_map_data) pairs.push([k, o.string_map_data[k] && o.string_map_data[k].value]);
      if (o.label_values) walkLV(o.label_values, (l, v) => pairs.push([l, v]));
      for (const k in o) if (k !== 'string_map_data' && k !== 'label_values' && o[k] && typeof o[k] === 'object') collect(o[k]);
    })(json);
    const find = re => { const x = pairs.find(([k, v]) => re.test(k.trim()) && typeof v === 'string' && v); return x ? x[1] : null; };
    const u = find(/^(user ?name|nom d.?utilisateur|pseudo)$/i);
    const name = find(/^(name|nom|nom complet|full name)$/i);
    const pv = find(/priv/i);
    return { u: looksUser(u) ? u : null, name, priv: pv == null ? null : /^(true|vrai|oui|yes|1)$/i.test(pv.trim()) };
  }
  function mainArrays(json) { return Array.isArray(json) ? [json] : json && typeof json === 'object' ? Object.values(json).filter(Array.isArray) : []; }
  function scanStats(json) {
    const arrs = mainArrays(json);
    const count = Array.isArray(json) ? json.length : arrs.length ? arrs.reduce((a, b) => a + b.length, 0) : json && typeof json === 'object' ? Object.keys(json).length : 0;
    let tmin = Infinity, tmax = 0, budget = 300000;
    (function walk(v, k) {
      if (budget-- <= 0) return;
      if (typeof v === 'number' || (typeof v === 'string' && /^\d{9,13}$/.test(v))) {
        if (k && /timestamp|^time$|creation|^date/i.test(k)) {
          const t = normTs(v);
          if (t > 946684800 && t < 4102444800) { if (t < tmin) tmin = t; if (t > tmax) tmax = t; }
        }
      } else if (Array.isArray(v)) { for (const x of v) walk(x, k); }
      else if (v && typeof v === 'object') { for (const kk in v) walk(v[kk], kk); }
    })(json, '');
    return { count, tmin: tmax ? tmin : 0, tmax };
  }
  // Empreinte compacte (53 bits) d'un texte, pour les journaux immuables (connexions, publicités vues…)
  function h53(str) {
    let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
    for (let i = 0; i < str.length; i++) { const ch = str.charCodeAt(i); h1 = Math.imul(h1 ^ ch, 2654435761); h2 = Math.imul(h2 ^ ch, 1597334677); }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
  }
  function canon(v) {
    if (Array.isArray(v)) return '[' + v.map(canon).join(',') + ']';
    if (v && typeof v === 'object') return '{' + Object.keys(v).sort().map(k => JSON.stringify(k) + ':' + canon(v[k])).join(',') + '}';
    return JSON.stringify(v);
  }

  /* ---------- Texte des messages : mots, emojis, messages automatiques ---------- */
  const STOP = new Set(('les des une est pas que qui dans pour sur avec par plus mais ont ses aux son ces tout tous toute toutes elle elles ils nous vous leur leurs lui moi toi mon ton mes tes nos vos votre notre cette cet comme ete etre avoir fait faire bien tres aussi alors donc car quand suis sont etait avait vais vas fais peux peut veux veut dit dis non oui bah ben hein ouais quoi rien encore deja juste trop meme sans sous chez avant apres moins puis ici faut vraiment fois bon sais cest jsp the and you for that this with are was have not https http www com instagram reel').split(' '));
  const WORD = /\p{L}[\p{L}\p{M}'’]*/gu;
  function eachWord(text, fn) {
    for (const m of String(text).toLowerCase().matchAll(WORD)) {
      const w = m[0].replace(/^(?:[ldjmnstc]|qu)['’]/, '').replace(/['’]+$/, '');
      if (w.length < 3) continue;
      if (STOP.has(w.normalize('NFD').replace(/[\u0300-\u036f]/g, ''))) continue;
      fn(w);
    }
  }
  const EMO = /\p{RI}\p{RI}|\p{Extended_Pictographic}(?:\uFE0F|\p{Emoji_Modifier})?(?:\u200D\p{Extended_Pictographic}(?:\uFE0F|\p{Emoji_Modifier})?)*/gu;
  const NOT_EMO = new Set(['©', '®', '™', '‼', '⁉']);
  function eachEmoji(text, fn) { for (const m of String(text).matchAll(EMO)) if (!NOT_EMO.has(m[0])) fn(m[0].replace(/\uFE0F/g, '')); }
  // Textes générés par Instagram (pas écrits par une personne) : exclus des mots et de la recherche
  const SYSTEM = /^(?:liked a message|a aimé un message|.{1,60} a aimé un message|reacted .{1,12} to your message|a réagi .{1,12} à (?:votre|ton) message|.{1,60} sent an attachment\.?|.{1,60} a envoyé une pièce jointe\.?|you sent an attachment\.?|vous avez envoyé une pièce jointe\.?|.{1,60} started a video chat\.?|.{1,60} a lancé un appel vidéo\.?|.{1,60} unsent a message\.?|.{1,60} a retiré un message\.?)$/i;

  /* ---------- Descriptions en français des fichiers de l'export ---------- */
  const FOLDERS = {
    connections: 'Relations', your_instagram_activity: 'Ton activité', ads_information: 'Publicités et ciblage',
    personal_information: 'Informations personnelles', security_and_login_information: 'Sécurité et connexions',
    logged_information: 'Informations enregistrées par Instagram', preferences: 'Préférences',
    apps_and_websites_off_of_instagram: 'Applis et sites hors Instagram', media: 'Tes photos et vidéos', files: 'Fichiers',
  };
  const DESCR = [
    [/^followers(_\d+)?$/, 'Tes abonnés', 'Les comptes qui te suivent, avec la date où ils ont commencé.'],
    [/^following$/, 'Tes abonnements', 'Les comptes que tu suis, avec la date.'],
    [/^pending_follow_requests$/, 'Demandes envoyées en attente', "Comptes privés à qui tu as demandé à t'abonner, sans réponse."],
    [/^recent_follow_requests$/, 'Demandes envoyées récentes', "Tes demandes d'abonnement récentes, acceptées ou non."],
    [/^follow_requests_you.ve_received$/, 'Demandes reçues', 'Les personnes qui demandent à te suivre.'],
    [/^close_friends$/, 'Amis proches', 'Ta liste « Amis proches » pour les stories.'],
    [/^blocked_profiles$/, 'Comptes bloqués', 'Les comptes que tu as bloqués.'],
    [/^restricted_profiles$/, 'Comptes restreints', 'Les comptes que tu as restreints.'],
    [/^hide_story_from$/, 'Stories masquées', 'Les comptes à qui tu caches tes stories.'],
    [/^recently_unfollowed_profiles$/, 'Désabonnements récents', "Les comptes dont tu t'es désabonné récemment."],
    [/^removed_suggestions$/, 'Suggestions retirées', 'Les suggestions de comptes que tu as écartées.'],
    [/^following_hashtags$/, 'Hashtags suivis', 'Les hashtags auxquels tu es abonné.'],
    [/^liked_posts$/, 'Publications aimées', 'Chaque publication que tu as likée, avec son auteur et la date.'],
    [/^liked_comments$/, 'Commentaires aimés', 'Les commentaires que tu as likés.'],
    [/^post_comments(_\d+)?$/, 'Tes commentaires', 'Ce que tu as écrit sous des publications, et sous les publications de qui.'],
    [/^reels_comments$/, 'Tes commentaires sur des reels', 'Ce que tu as écrit sous des reels.'],
    [/^story_likes$/, 'Stories aimées', 'Les stories que tu as likées.'],
    [/^polls$/, 'Réponses aux sondages', 'Tes réponses aux sondages des stories.'],
    [/^quizzes$/, 'Réponses aux quiz', 'Tes réponses aux quiz des stories.'],
    [/^emoji_sliders$/, 'Curseurs emoji', 'Tes réponses aux curseurs emoji des stories.'],
    [/^questions$/, 'Questions de stories', 'Tes réponses aux boîtes à questions.'],
    [/^countdowns$/, 'Comptes à rebours', 'Les comptes à rebours de stories que tu as suivis.'],
    [/^saved_posts$/, 'Publications enregistrées', 'Ce que tu as mis de côté avec le signet.'],
    [/^saved_collections$/, 'Collections', 'Tes collections de publications enregistrées.'],
    [/^message_\d+$/, 'Conversation privée', 'Les messages d’une conversation.'],
    [/^personal_information$/, 'Informations personnelles', 'Pseudo, nom, e-mail, téléphone, bio, date de naissance…'],
    [/^account_information$/, 'Informations du compte', 'Création du compte, type, appareil…'],
    [/^professional_information$/, 'Informations professionnelles', 'Catégorie et coordonnées du compte professionnel.'],
    [/^profile_changes$/, 'Modifications du profil', 'Historique des changements de pseudo, nom, bio, e-mail…'],
    [/^login_activity$/, 'Connexions', 'Chaque connexion : date, adresse IP, appareil et navigateur.'],
    [/^logout_activity$/, 'Déconnexions', 'Chaque déconnexion : date, adresse IP, appareil.'],
    [/^password_change_activity$/, 'Changements de mot de passe', 'Dates des changements de mot de passe.'],
    [/^devices$/, 'Appareils', 'Les appareils utilisés sur ton compte.'],
    [/^signup_(details|information)$/, 'Création du compte', "Date, appareil et adresse IP à l'inscription."],
    [/^last_known_location$/, 'Dernière position connue', 'La dernière position associée à ton compte.'],
    [/^account_privacy_changes$/, 'Changements de confidentialité', 'Passages du compte entre public et privé.'],
    [/^ads_viewed$/, 'Publicités vues', 'Les pubs affichées et leur annonceur.'],
    [/^ads_clicked$/, 'Publicités cliquées', 'Les pubs sur lesquelles tu as appuyé.'],
    [/^posts_viewed$/, 'Publications vues', 'Les publications affichées, avec leur auteur.'],
    [/^videos_watched$/, 'Vidéos regardées', 'Les vidéos regardées, avec leur auteur.'],
    [/^suggested_profiles_viewed$/, 'Suggestions vues', 'Les profils suggérés qui te sont passés sous les yeux.'],
    [/^advertisers_using_your_activity_or_information$/, 'Annonceurs qui te ciblent', 'Les marques qui ont utilisé ton activité ou une liste de clients contenant tes coordonnées.'],
    [/^other_categories_used_to_reach_you$/, 'Catégories de ciblage', 'Les catégories dans lesquelles Instagram te range pour la pub.'],
    [/^(your_topics|recommended_topics)$/, "Centres d'intérêt attribués", 'Les sujets qu’Instagram pense que tu aimes.'],
    [/^locations_of_interest$/, "Lieux d'intérêt", "Les lieux qu'Instagram associe à toi."],
    [/^(account_based_in|profile_based_in)$/, 'Pays du profil', 'Le pays où Instagram estime que tu te trouves.'],
    [/^possible_phone_numbers$/, 'Numéros possibles', 'Numéros de téléphone qu’Instagram associe peut-être à toi.'],
    [/^(recent_searches|account_searches)$/, 'Recherches de comptes', 'Les comptes que tu as cherchés.'],
    [/^word_or_phrase_searches$/, 'Recherches de mots', 'Les mots et phrases que tu as cherchés.'],
    [/^tag_searches$/, 'Recherches de hashtags', 'Les hashtags que tu as cherchés.'],
    [/^link_history$/, 'Liens ouverts', 'Les sites ouverts depuis Instagram.'],
    [/^(your_activity_off_meta_technologies|off_meta_activity)$/, 'Activité hors Meta', 'Applis et sites qui envoient ton activité à Meta.'],
    [/^posts(_\d+)?$/, 'Tes publications', 'Tes publications, avec légende et date.'],
    [/^stories$/, 'Tes stories', 'Tes stories, avec date.'],
    [/^reels$/, 'Tes reels', 'Tes reels, avec légende et date.'],
    [/^profile_photos$/, 'Photos de profil', 'Tes photos de profil successives.'],
    [/^archived_posts$/, 'Publications archivées', 'Ce que tu as archivé.'],
    [/^recently_deleted_content$/, 'Supprimé récemment', 'Ce que tu as supprimé ces 30 derniers jours.'],
    [/^camera_information$/, 'Infos caméra', 'Réglages et effets de la caméra Instagram.'],
  ];
  function describe(path) {
    const base = path.split('/').pop().replace(/\.json$/i, '');
    for (const [re, title, text] of DESCR) if (re.test(base)) return { title, text, base };
    return { title: null, text: null, base };
  }
  function folderOf(path) { const top = path.split('/')[0]; return { key: top, title: FOLDERS[top] || top.replace(/_/g, ' ') }; }

  /* ---------- Import ---------- */
  function commonPrefix(entries) {
    if (!entries.length) return '';
    const first = entries[0].name.split('/')[0];
    if (FOLDERS[first] || !entries.every(e => e.name.startsWith(first + '/'))) return '';
    return first + '/';
  }
  const localDate = t => { const d = new Date(t * 1000); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const isMsgPath = p => /(^|\/)messages\/[^/]+\/[^/]+\/message_\d+\.json$/i.test(p);
  const isFollowPath = p => /(^|\/)(followers(_\d+)?|following)\.json$/i.test(p);
  const baseOf = p => p.split('/').pop().replace(/\.json$/i, '');

  // Écritures par lots. Export plus ancien que le dernier importé : un élément déjà présent
  // n'est pas remplacé (ajout seulement, l'erreur « clé existante » est ignorée).
  class Sink {
    constructor(db, insertOnly) { this.db = db; this.insertOnly = insertOnly; this.buf = {}; this.n = 0; this.chain = Promise.resolve(); this.done = {}; }
    add(store, rec) { (this.buf[store] || (this.buf[store] = [])).push(rec); this.n++; this.done[store] = (this.done[store] || 0) + 1; }
    maybeFlush() { return this.n >= 4000 ? this.flush() : this.chain; }
    flush() {
      const buf = this.buf, stores = Object.keys(buf);
      this.buf = {}; this.n = 0;
      if (!stores.length) return this.chain;
      this.chain = this.chain.then(() => {
        const t = this.db.transaction(stores, 'readwrite');
        for (const s of stores) {
          const st = t.objectStore(s);
          const keep = this.insertOnly && (s === 'act' || s === 'msg' || s === 'ev' || s === 'relx');
          for (const r of buf[s]) {
            if (keep) { const q = st.add(r); q.onerror = ev => { ev.preventDefault(); ev.stopPropagation(); }; } else st.put(r);
          }
        }
        return txDone(t);
      });
      return this.chain;
    }
  }
  async function pool(items, size, fn) {
    let i = 0;
    const run = async () => { while (i < items.length) { const it = items[i++]; await fn(it); } };
    await Promise.all(Array.from({ length: Math.min(size, items.length) }, run));
  }
  const latest = list => list.slice().sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : b.at - a.at))[0] || null;

  async function runImport(files, io) {
    const db = await openDB();
    for (const i of await getAll(db, 'imports')) if (!i.complete) await deleteImport(db, i.id);

    const zips = [];
    for (let i = 0; i < files.length; i++) {
      const f = files[i];
      io.progress({ phase: 'scan', text: 'Lecture du sommaire de ' + f.name, done: i, total: files.length });
      const z = { file: f, name: f.name, size: f.size, err: null, info: null };
      try {
        z.entries = await readZipIndex(f);
        z.prefix = commonPrefix(z.entries);
        const m = f.name.match(/instagram-([A-Za-z0-9._]{1,30})-(\d{4}-\d{2}-\d{2})/i);
        if (m) { z.hintUser = m[1]; z.date = m[2]; }
        const json = z.entries.filter(e => /\.json$/i.test(e.name));
        if (!json.length) {
          z.err = z.entries.some(e => /\.html?$/i.test(e.name))
            ? 'Export au format HTML : redemande-le au format JSON (« format de fichier de données »).'
            : 'Aucun fichier de données JSON dans ce ZIP.';
        }
        const pe = json.find(e => /(^|\/)personal_information\.json$/i.test(e.name));
        if (pe) z.info = personalInfo(JSON.parse(fixMoji(await readEntryText(f, pe))));
      } catch (e) { z.err = e.message || String(e); }
      zips.push(z);
    }
    const ok = zips.filter(z => !z.err);
    for (const z of ok) z.acc = (z.info && z.info.u) || z.hintUser || null;
    const known = [...new Set(ok.map(z => z.acc).filter(Boolean))];
    const inDb = (await getAll(db, 'accounts')).map(a => a.u);
    for (const z of ok) {
      if (z.acc) continue;
      if (known.length === 1) { z.acc = known[0]; continue; }
      const ans = await io.ask({ kind: 'account', zip: z.name, options: [...new Set([...known, ...inDb])] });
      if (!ans) { z.err = 'Ignoré : aucun compte choisi.'; continue; }
      z.acc = String(ans).replace(/^@/, '').trim();
    }
    const groups = new Map();
    for (const z of ok) {
      if (z.err) continue;
      let date = z.date;
      if (!date) {
        const dates = [...new Set(ok.filter(o => o.acc === z.acc && o.date).map(o => o.date))].sort();
        date = dates.length ? dates[dates.length - 1] : null;
      }
      const key = z.acc + '|' + (date || '');
      if (!groups.has(key)) groups.set(key, { key, acc: z.acc, date, parts: [] });
      groups.get(key).parts.push(z);
    }
    const zipErrors = () => zips.filter(z => z.err).map(z => ({ name: z.name, err: z.err }));
    if (!groups.size) { db.close(); return { results: [], errors: zipErrors() }; }

    // Ce que contient chaque export, et indices pour repérer une période partielle
    const summaries = [];
    for (const g of groups.values()) {
      const all = g.parts.flatMap(z => z.entries.map(e => ({ z, e, p: z.prefix && e.name.startsWith(z.prefix) ? e.name.slice(z.prefix.length) : e.name })));
      const json = all.filter(x => /\.json$/i.test(x.p));
      const sum = {
        key: g.key, acc: g.acc, date: g.date, parts: g.parts.map(z => z.name), size: g.parts.reduce((a, z) => a + z.size, 0),
        rels: json.some(x => isFollowPath(x.p)), acts: json.some(x => actKind(baseOf(x.p))), msgs: json.some(x => isMsgPath(x.p)),
        followers: null, minFollow: 0, prev: null, warn: null,
      };
      const fl = json.filter(x => /(^|\/)followers(_\d+)?\.json$/i.test(x.p));
      if (fl.length) {
        let n = 0, min = Infinity;
        for (const x of fl) {
          try {
            const [, items] = relLists(JSON.parse(fixMoji(await readEntryText(x.z.file, x.e))), baseOf(x.p))[0] || [null, []];
            for (const it of items) { const r = relItem(it); if (r) { n++; if (r.ts && r.ts < min) min = r.ts; } }
          } catch (_) { /* l'erreur sera signalée à l'import */ }
        }
        sum.followers = n; sum.minFollow = min === Infinity ? 0 : min;
      }
      const prevSnap = latest((await getAll(db, 'snaps', g.acc, 'acc')).filter(s => s.date !== g.date && (!g.date || s.date < g.date)));
      if (prevSnap) sum.prev = { date: prevSnap.date, followers: prevSnap.stats.followers };
      const ref = g.date ? new Date(g.date + 'T12:00:00').getTime() / 1000 : Date.now() / 1000;
      const recent = sum.minFollow && sum.minFollow > ref - 400 * 86400;
      if (sum.followers != null && recent && sum.prev && sum.followers < 0.7 * sum.prev.followers) {
        sum.warn = `Nettement moins d'abonnés que le dernier instantané (${sum.followers} contre ${sum.prev.followers}) et aucun abonnement de plus de 13 mois : ça ressemble à un export « Dernière année ».`;
      } else if (sum.followers != null && recent && !sum.prev && sum.followers >= 30) {
        sum.warn = 'Tous les abonnements de cet export datent de moins de 13 mois. Si tu as demandé une période limitée à Instagram, choisis « Période partielle ».';
      }
      summaries.push(sum);
    }
    const plan = await io.ask({ kind: 'plan', groups: summaries });
    if (!plan) { db.close(); return { results: [], cancelled: true, errors: zipErrors() }; }

    const results = [], touched = new Set();
    const ordered = [...groups.values()].sort((a, b) => String(a.date).localeCompare(String(b.date)));
    for (const g of ordered) {
      const mode = (plan.modes && plan.modes[g.key]) === 'partial' ? 'partial' : 'full';
      results.push(await importGroup(db, g, mode, io));
      touched.add(g.acc);
    }
    for (const a of touched) await aggregate(db, a, io);
    db.close();
    return { results, errors: zipErrors() };
  }

  function sigOf(parts, title) { return (parts || []).map(norm).sort().join(',') + '|' + norm(title); }
  function resolveConv(st, folder, parts, title) {
    const num = (folder.match(/_(\d{5,})$/) || [])[1];
    const cand = num || folder;
    if (st.byC.has(cand)) return cand;
    if (st.byFolder.has(folder)) return st.byFolder.get(folder);
    const free = (st.bySig.get(sigOf(parts, title)) || []).filter(c => !st.claimed.has(c));
    if (free.length === 1) { st.renamed++; return free[0]; }
    return cand;
  }

  async function importGroup(db, g, mode, io) {
    const { acc, parts } = g;
    const at = Date.now();
    const date = g.date || localDate(at / 1000);
    const id = acc + '|' + date + '|' + at;
    const info = (parts.find(z => z.info && z.info.u === acc) || parts.find(z => z.info) || {}).info || null;
    const prevImps = (await getAll(db, 'imports', acc, 'acc')).filter(i => i.complete);
    const maxDate = prevImps.reduce((m, i) => (i.date > m ? i.date : m), '');
    const older = !!maxDate && date < maxDate;
    const imp = {
      id, acc, date, at, mode, older, complete: false, parts: parts.map(z => z.name),
      size: parts.reduce((a, z) => a + z.size, 0), jsonSize: 0, jsonCount: 0, mediaSize: 0, mediaCount: 0, media: {}, dup: 0, errors: [],
    };
    await putOne(db, 'imports', imp);

    const byPath = new Map();
    for (const z of parts) {
      for (const e of z.entries) {
        const p = z.prefix && e.name.startsWith(z.prefix) ? e.name.slice(z.prefix.length) : e.name;
        if (!/\.json$/i.test(p)) {
          imp.mediaSize += e.usize; imp.mediaCount++;
          const top = p.split('/')[0];
          const m = imp.media[top] || (imp.media[top] = { n: 0, size: 0 });
          m.n++; m.size += e.usize;
          continue;
        }
        const prev = byPath.get(p);
        if (prev) { imp.dup++; if (e.usize <= prev.e.usize) continue; }
        byPath.set(p, { z, e, p });
      }
    }
    const rank = p => (/^connections\//.test(p) ? 0 : isMsgPath(p) ? 2 : 1);
    const list = [...byPath.values()].sort((a, b) => rank(a.p) - rank(b.p) || a.p.localeCompare(b.p));
    imp.jsonCount = list.length;
    imp.jsonSize = list.reduce((a, x) => a + x.e.usize, 0);
    const hasFollow = list.some(x => isFollowPath(x.p));

    // Instantané de relations : seulement « Depuis le début » avec la liste d'abonnés ou d'abonnements.
    // Même compte + même date (parties importées séparément, ou réimport) : on complète le même instantané.
    let snapId = null;
    if (mode === 'full' && hasFollow) {
      const same = (await getAll(db, 'snaps', acc, 'acc')).find(s => s.date === date);
      snapId = same ? same.id : id;
    }
    const convs = await getAll(db, 'convs', prefix(acc));
    const byC = new Map(convs.map(c => [c.c, c]));
    const byFolder = new Map(), bySig = new Map();
    for (const c of convs) {
      for (const f of c.folders || []) byFolder.set(f, c.c);
      const sg = sigOf(c.parts, c.title);
      if (!bySig.has(sg)) bySig.set(sg, []);
      bySig.get(sg).push(c.c);
    }
    const rawdates = (await kvGet(db, 'rawdate|' + acc)) || {};
    const count3 = async () => ({ act: await countOf(db, 'act', prefix(acc)), msg: await countOf(db, 'msg', prefix(acc)), ev: await countOf(db, 'ev', prefix(acc)) });
    const before = await count3();
    const st = {
      acc, mode, snapId, older, date, relSeen: new Set(), occ: new Map(), threads: new Map(), claimed: new Set(),
      byC, byFolder, bySig, rawdates, rawChanged: false, renamed: 0, hasRels: false, hasActs: false, hasMsgs: false, relx: 0, noOwner: 0,
    };
    const sink = new Sink(db, older);
    const totalBytes = list.reduce((a, x) => a + x.e.csize, 0) || 1;
    let doneBytes = 0, done = 0, lastPost = 0;
    await pool(list, 4, async item => {
      let json = null;
      try { json = JSON.parse(fixMoji(await readEntryText(item.z.file, item.e))); } catch (err) { imp.errors.push(item.p + ' : ' + (err.message || err)); }
      if (json !== null) handleFile(id, item.p, json, item.e, st, sink);
      await sink.maybeFlush();
      doneBytes += item.e.csize; done++;
      const now = Date.now();
      if (now - lastPost > 120 || done === list.length) {
        lastPost = now;
        io.progress({ phase: 'import', acc, text: item.p, done, total: list.length, bytes: doneBytes, totalBytes });
      }
    });
    await sink.flush();

    const convRecs = [];
    for (const T of st.threads.values()) {
      const ex = byC.get(T.c);
      const c = ex ? Object.assign({}, ex) : { a: acc, c: T.c, folders: [], title: '', parts: [], box: T.box };
      c.folders = [...new Set([...(c.folders || []), T.folder])];
      if (!older || !c.title) { c.title = T.title || c.title; c.parts = T.parts.length ? T.parts : c.parts; c.box = T.box || c.box; c.lastFolder = T.folder; }
      convRecs.push(c);
    }
    if (convRecs.length) await putMany(db, 'convs', convRecs);

    if (snapId) {
      const rels = await getAll(db, 'rels', snapRange(snapId));
      const F = new Map(), G = new Map(), cats = {};
      for (const r of rels) { cats[r.c] = (cats[r.c] || 0) + 1; if (r.c === 'followers') F.set(r.u, r.ts); else if (r.c === 'following') G.set(r.u, r.ts); }
      let mutual = 0;
      for (const u of F.keys()) if (G.has(u)) mutual++;
      const months = {};
      let unknownTs = 0;
      for (const ts of F.values()) {
        if (!ts) { unknownTs++; continue; }
        const d = new Date(ts * 1000), k = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
        months[k] = (months[k] || 0) + 1;
      }
      const growth = [];
      let cum = unknownTs;
      for (const k of Object.keys(months).sort()) { cum += months[k]; growth.push([k, cum, months[k]]); }
      const prevSnap = await getOne(db, 'snaps', snapId);
      await putOne(db, 'snaps', {
        id: snapId, acc, date, at: prevSnap ? prevSnap.at : at, imp: prevSnap ? prevSnap.imp : id,
        stats: { cats, followers: F.size, following: G.size, mutual, notBack: G.size - mutual, fans: F.size - mutual, growth, unknownTs },
      });
    }

    const freq = new Map();
    for (const T of st.threads.values()) for (const n of T.parts) freq.set(n, (freq.get(n) || 0) + 1);
    let self = null;
    if (info && info.name && freq.has(info.name)) self = info.name;
    else if (freq.size) self = [...freq.entries()].sort((a, b) => b[1] - a[1])[0][0];
    const prevAcc = await getOne(db, 'accounts', acc);
    const acct = Object.assign({ u: acc, label: null, name: null, priv: null, selfNames: [] }, prevAcc || {});
    if (!Array.isArray(acct.selfNames)) acct.selfNames = acct.self ? [acct.self] : [];
    if (self && !acct.selfNames.includes(self)) acct.selfNames.push(self);
    if (info && info.u === acc && !older) { if (info.name) acct.name = info.name; if (info.priv !== null) acct.priv = info.priv; }
    if (!acct.label) acct.label = acct.priv === true ? 'Privé' : acct.priv === false ? 'Public' : null;
    await putOne(db, 'accounts', acct);
    if (st.rawChanged) await kvSet(db, 'rawdate|' + acc, rawdates);

    const after = await count3();
    const added = { act: after.act - before.act, msg: after.msg - before.msg, ev: after.ev - before.ev };
    const seen = { act: sink.done.act || 0, msg: sink.done.msg || 0, ev: sink.done.ev || 0 };
    Object.assign(imp, {
      complete: true, snap: snapId, added, seen, relx: st.relx, renamed: st.renamed, self,
      kind: st.hasRels ? (st.hasActs || st.hasMsgs ? 'complet' : 'relations') : st.hasActs || st.hasMsgs ? 'activite' : 'autre',
    });
    await putOne(db, 'imports', imp);
    const sn = snapId ? await getOne(db, 'snaps', snapId) : null;
    return {
      acc, date, mode, older, parts: imp.parts.length, kind: imp.kind, snap: !!snapId, followers: sn ? sn.stats.followers : null,
      following: sn ? sn.stats.following : null, added, known: { act: seen.act - added.act, msg: seen.msg - added.msg, ev: seen.ev - added.ev },
      relx: st.relx, renamed: st.renamed, errors: imp.errors.length,
    };
  }

  function handleFile(impId, p, json, e, st, sink) {
    const base = baseOf(p), a = st.acc;
    const inv = { s: impId, p, size: e.usize, csize: e.csize, kind: 'autre' };
    if (isMsgPath(p)) { handleMessages(p, json, st, sink, inv); sink.add('inv', inv); return; }
    Object.assign(inv, scanStats(json));
    if (e.usize <= 700000 && (!st.older || !st.rawdates[p] || st.date >= st.rawdates[p])) {
      sink.add('rawx', { a, p, j: json, date: st.date });
      st.rawdates[p] = st.date; st.rawChanged = true;
    }
    const rl = relLists(json, base);
    for (const [c, items] of rl) {
      inv.kind = 'rel';
      if (c === 'followers' || c === 'following') st.hasRels = true;
      for (const it of items) {
        const r = relItem(it);
        if (!r) continue;
        const key = c + '|' + r.u;
        if (st.relSeen.has(key)) continue;
        st.relSeen.add(key);
        if (st.snapId) sink.add('rels', { s: st.snapId, c, u: r.u, ts: r.ts });
        else { sink.add('relx', { a, c, u: r.u, ts: r.ts, date: st.date }); st.relx++; }
      }
    }
    if (rl.length) { sink.add('inv', inv); return; }
    const kind = actKind(base);
    if (kind) {
      inv.kind = 'act';
      st.hasActs = true;
      for (const arr of mainArrays(json)) for (const r of arr) {
        if (!r || typeof r !== 'object') continue;
        const u = ownerOf(r, kind);
        if (!u) { st.noOwner++; continue; }
        const ts = tsOf(r), h = hrefOf(r), sc = shortcode(h), sub = kind === 'story' ? base : '';
        // Empreinte : type + date + publication (ou rang dans la seconde). Ni pseudo ni texte : ils peuvent changer.
        let id;
        if (sc && kind !== 'view') id = kind + '|' + sub + '|' + ts + '|' + sc;
        else { const ok = kind + '|' + sub + '|' + ts; const o = st.occ.get(ok) || 0; st.occ.set(ok, o + 1); id = ok + '|#' + o; }
        const rec = { a, id, k: kind, u, ts };
        const x = textOf(r, kind); if (x) rec.x = x;
        if (h) rec.h = h;
        if (sub) rec.sub = sub;
        sink.add('act', rec);
      }
      sink.add('inv', inv);
      return;
    }
    // Journaux horodatés (connexions, publicités vues, recherches…) : empreinte du contenu, car ils ne changent jamais
    if (base !== 'personal_information') {
      const recs = mainArrays(json).flat().filter(r => r && typeof r === 'object');
      if (recs.length && recs.filter(r => tsOf(r)).length >= recs.length / 2) {
        inv.kind = 'ev';
        for (const r of recs) sink.add('ev', { a, f: base, id: h53(canon(r)), ts: tsOf(r), j: r });
      }
    }
    sink.add('inv', inv);
  }

  function msgKind(m) {
    if (m.content != null) return 'texte';
    if (m.photos) return 'photo';
    if (m.videos) return 'video';
    if (m.audio_files) return 'audio';
    if (m.share) return 'partage';
    if (m.sticker) return 'sticker';
    if (m.gifs) return 'gif';
    if (m.call_duration != null) return 'appel';
    return 'autre';
  }
  function handleMessages(p, json, st, sink, inv) {
    const seg = p.split('/');
    const folder = seg[seg.length - 2], box = seg[seg.length - 3];
    let T = st.threads.get(folder);
    if (!T) { T = { folder, box, title: '', parts: [], c: null }; st.threads.set(folder, T); }
    if (json && typeof json.title === 'string' && !T.title) T.title = json.title;
    for (const pp of (json && json.participants) || []) if (pp && pp.name && !T.parts.includes(pp.name)) T.parts.push(pp.name);
    if (!T.c) { T.c = resolveConv(st, folder, T.parts, T.title); st.claimed.add(T.c); }
    const msgs = json && Array.isArray(json.messages) ? json.messages : [];
    let tmin = Infinity, tmax = 0;
    for (const m of msgs) {
      if (!m || typeof m !== 'object') continue;
      const ts = normTs(m.timestamp_ms) || normTs(m.timestamp);
      // Empreinte : conversation + seconde + rang dans cette seconde. Ni texte ni nom affiché.
      const ok = T.c + '|' + ts, o = st.occ.get(ok) || 0;
      st.occ.set(ok, o + 1);
      const rec = { a: st.acc, c: T.c, ts, o, f: typeof m.sender_name === 'string' ? m.sender_name : '', k: msgKind(m) };
      if (typeof m.timestamp_ms === 'number') rec.ms = m.timestamp_ms;
      let x = typeof m.content === 'string' ? m.content : '';
      if (!x && m.share) x = m.share.share_text || '';
      if (x) rec.x = x;
      if (rec.k === 'texte' && SYSTEM.test(x)) rec.k = 'systeme';
      if (m.share && m.share.link) rec.l = m.share.link;
      if (Array.isArray(m.reactions) && m.reactions.length) rec.r = m.reactions.map(r => [r.reaction || '', r.actor || '']);
      if (m.is_unsent) rec.u = 1;
      sink.add('msg', rec);
      if (ts) { if (ts < tmin) tmin = ts; if (ts > tmax) tmax = ts; }
    }
    st.hasMsgs = true;
    inv.kind = 'msg';
    inv.count = msgs.length;
    inv.tmin = tmax ? tmin : 0;
    inv.tmax = tmax;
  }

  /* ---------- Agrégats (recalculés sur toute la réserve après chaque import) ---------- */
  const ym = ts => { const d = new Date(ts * 1000); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); };
  const dayHour = ts => { const d = new Date(ts * 1000); return ((d.getDay() + 6) % 7) * 24 + d.getHours(); };
  const topN = (m, n) => [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, n);
  const inc = (m, k) => m.set(k, (m.get(k) || 0) + 1);

  async function aggregate(db, a, io) {
    io && io.progress({ phase: 'final', acc: a, text: 'Calcul des statistiques et du texte de recherche…', done: 0, total: 1, bytes: 0, totalBytes: 1 });
    const acct = (await getOne(db, 'accounts', a)) || { u: a, selfNames: [] };
    const self = new Set(acct.selfNames || []);

    const acts = await getAll(db, 'act', prefix(a));
    const people = {}, heat = new Array(168).fill(0), monthly = {}, totals = {};
    const owners = { like: new Map(), comment: new Map(), story: new Map() };
    for (const r of acts) {
      const p = people[r.u] || (people[r.u] = { like: 0, like_c: 0, comment: 0, story_like: 0, story: 0, saved: 0, view: 0, last: 0 });
      p[r.k] = (p[r.k] || 0) + 1;
      totals[r.k] = (totals[r.k] || 0) + 1;
      if (r.k !== 'view' && r.ts) {
        if (r.ts > p.last) p.last = r.ts;
        heat[dayHour(r.ts)]++;
        const k = ym(r.ts), mo = monthly[k] || (monthly[k] = {});
        mo[r.k] = (mo[r.k] || 0) + 1;
      }
      if (r.k === 'like' || r.k === 'like_c') inc(owners.like, r.u);
      else if (r.k === 'comment') inc(owners.comment, r.u);
      else if (r.k === 'story' || r.k === 'story_like') inc(owners.story, r.u);
    }

    const convs = await getAll(db, 'convs', prefix(a));
    const wMine = new Map(), wAll = new Map(), eMine = new Map(), eAll = new Map(), mMonths = {}, mHeat = new Array(168).fill(0);
    let mTotal = 0, mMine = 0, firstMsg = 0, lastMsg = 0;
    const text = [], off = [], ci = [], tsA = [], oA = [];
    let pos = 0;
    const cand = new Set(Object.keys(people));
    for (const s of await getAll(db, 'snaps', a, 'acc')) for (const r of await getAll(db, 'rels', snapRange(s.id))) if (r.c !== 'hashtags') cand.add(r.u);
    for (const r of await getAll(db, 'relx', prefix(a))) if (r.c !== 'hashtags') cand.add(r.u);
    for (const x of await getAll(db, 'accounts')) cand.delete(x.u);
    const nm = new Map();
    for (const u of cand) { const k = norm(u); if (!k) continue; if (!nm.has(k)) nm.set(k, []); nm.get(k).push(u); }

    for (let i = 0; i < convs.length; i++) {
      const c = convs[i];
      const msgs = await getAll(db, 'msg', prefix(a, c.c));
      const byS = {}, months = {}, wc = new Map(), ec = new Map();
      let first = 0, last = 0, mine = 0;
      for (const m of msgs) {
        byS[m.f] = (byS[m.f] || 0) + 1;
        const me = self.has(m.f);
        if (me) mine++;
        if (m.ts) {
          if (!first || m.ts < first) first = m.ts;
          if (m.ts > last) last = m.ts;
          const k = ym(m.ts);
          (months[k] || (months[k] = [0, 0]))[me ? 0 : 1]++;
          (mMonths[k] || (mMonths[k] = [0, 0]))[me ? 0 : 1]++;
          if (me) mHeat[dayHour(m.ts)]++;
        }
        if (m.x && m.k !== 'systeme') {
          eachWord(m.x, w => { inc(wc, w); inc(wAll, w); if (me) inc(wMine, w); });
          eachEmoji(m.x, e => { inc(ec, e); inc(eAll, e); if (me) inc(eMine, e); });
          const t = normText(m.x);
          text.push(t); off.push(pos); ci.push(i); tsA.push(m.ts >>> 0); oA.push(m.o);
          pos += t.length + 1;
        }
      }
      mTotal += msgs.length; mMine += mine;
      if (first && (!firstMsg || first < firstMsg)) firstMsg = first;
      if (last > lastMsg) lastMsg = last;
      const others = (c.parts || []).filter(nme => !self.has(nme));
      Object.assign(c, { n: msgs.length, byS, mine, first, last, months, words: topN(wc, 12), emo: topN(ec, 8), group: others.length > 1, other: others.join(', ') || c.title || '(sans nom)' });
      c.slug = String(c.lastFolder || (c.folders || [])[(c.folders || []).length - 1] || c.c).replace(/_\d+$/, '');
      delete c.au; delete c.conf;
      if (!c.group) {
        const x = nm.get(norm(c.slug));
        if (x && x.length === 1) { c.au = x[0]; c.conf = 'dossier'; }
        else {
          const nn = norm(others[0] || c.title);
          const y = nn.length >= 3 && nm.get(nn);
          if (y && y.length === 1) { c.au = y[0]; c.conf = 'nom'; }
          else if (nn.length >= 4) {
            const z = [...nm.keys()].filter(k => k.startsWith(nn) || (k.length >= 4 && nn.startsWith(k)));
            if (z.length === 1 && nm.get(z[0]).length === 1) { c.au = nm.get(z[0])[0]; c.conf = 'nom'; }
          }
        }
      }
      if (io && i % 25 === 0) io.progress({ phase: 'final', acc: a, text: `Conversations analysées : ${i + 1} / ${convs.length}`, done: i + 1, total: convs.length, bytes: i + 1, totalBytes: convs.length });
    }
    if (convs.length) await putMany(db, 'convs', convs);

    const ev = {};
    for (const r of await getAll(db, 'ev', prefix(a))) {
      const e = ev[r.f] || (ev[r.f] = { n: 0, tmin: 0, tmax: 0 });
      e.n++;
      if (r.ts) { if (!e.tmin || r.ts < e.tmin) e.tmin = r.ts; if (r.ts > e.tmax) e.tmax = r.ts; }
    }
    await kvSet(db, 'agg|' + a, {
      at: Date.now(), people, heat, monthly, totals,
      topLike: topN(owners.like, 15), topComment: topN(owners.comment, 15), topStory: topN(owners.story, 15),
      msg: {
        total: mTotal, mine: mMine, convs: convs.length, groups: convs.filter(c => c.group).length, first: firstMsg, last: lastMsg,
        wordsMine: topN(wMine, 150), wordsAll: topN(wAll, 150), emoMine: topN(eMine, 60), emoAll: topN(eAll, 60), months: mMonths, heat: mHeat,
      },
      ev,
    });
    await kvSet(db, 'corpus|' + a, { text: text.join('\n'), off: Uint32Array.from(off), ci: Uint32Array.from(ci), ts: Uint32Array.from(tsA), o: Uint16Array.from(oA), convs: convs.map(c => c.c) });
  }

  /* ---------- Passage de la V1 à la V2 ---------- */
  async function migrateV1(io) {
    const db = await openDB();
    if ((await kvGet(db, 'schema')) === 2 || !LEGACY.every(n => db.objectStoreNames.contains(n))) { await kvSet(db, 'schema', 2); db.close(); return { migrated: false }; }
    const old = (await getAll(db, 'snaps')).filter(s => 'complete' in s);
    const accs = new Set();
    let nMsg = 0, nAct = 0;
    for (const s of old) {
      if (!s.complete) { await delKeys(db, 'snaps', [s.id]); continue; }
      accs.add(s.acc);
      io && io.progress({ phase: 'migrate', text: "Conversion de l'export du " + s.date, done: 0, total: 1, bytes: 0, totalBytes: 1 });
      const st = s.stats || {};
      await putOne(db, 'imports', {
        id: s.id, acc: s.acc, date: s.date, at: s.at, mode: 'full', complete: true, migrated: true, parts: s.parts || [],
        size: s.size || 0, jsonSize: s.jsonSize || 0, jsonCount: s.jsonCount || 0, mediaSize: s.mediaSize || 0, mediaCount: s.mediaCount || 0,
        media: s.media || {}, dup: s.dup || 0, errors: s.errors || [], snap: st.hasRels ? s.id : null,
        kind: st.hasRels ? (st.hasActs || st.hasMsgs ? 'complet' : 'relations') : 'activite', added: null,
      });
      if (st.hasRels) {
        await putOne(db, 'snaps', { id: s.id, acc: s.acc, date: s.date, at: s.at, imp: s.id, stats: { cats: st.cats || {}, followers: st.followers, following: st.following, mutual: st.mutual, notBack: st.notBack, fans: st.fans, growth: st.growth || [], unknownTs: st.unknownTs || 0 } });
      } else await delKeys(db, 'snaps', [s.id]);
      const threads = await getAll(db, 'threads', snapRange(s.id));
      const cOf = new Map();
      const convRecs = threads.map(t => {
        const c = (t.t.match(/_(\d{5,})$/) || [])[1] || t.t;
        cOf.set(t.t, c);
        return { a: s.acc, c, folders: [t.t], lastFolder: t.t, title: t.title || '', parts: t.parts || [], box: t.box };
      });
      if (convRecs.length) await putMany(db, 'convs', convRecs);
      // Rang dans la seconde : même ordre que la V1 (ordre du fichier), donc mêmes empreintes qu'un import V2
      const occ = new Map();
      let batch = [];
      for (const t of threads) {
        const ms = (await getAll(db, 'msgs', IDBKeyRange.bound([s.id, t.t], [s.id, t.t, []]))).sort((x, y) => x.ts - y.ts || x.n - y.n);
        for (const m of ms) {
          const c = cOf.get(t.t), k = c + '|' + m.ts, o = occ.get(k) || 0;
          occ.set(k, o + 1);
          const rec = { a: s.acc, c, ts: m.ts, o, f: m.f || '', k: m.k };
          if (m.x) rec.x = m.x;
          if (rec.k === 'texte' && SYSTEM.test(m.x || '')) rec.k = 'systeme';
          if (m.l) rec.l = m.l;
          if (m.r) rec.r = m.r;
          if (m.u) rec.u = 1;
          batch.push(rec);
          if (batch.length >= 4000) { await putMany(db, 'msg', batch); nMsg += batch.length; batch = []; }
        }
      }
      if (batch.length) { await putMany(db, 'msg', batch); nMsg += batch.length; }
      const acts = (await getAll(db, 'acts', snapRange(s.id))).sort((x, y) => x.n - y.n);
      const aocc = new Map(), recs = [];
      for (const r of acts) {
        const sub = r.k === 'story' ? r.sub || '' : '', sc = shortcode(r.h);
        let id;
        if (sc && r.k !== 'view') id = r.k + '|' + sub + '|' + r.ts + '|' + sc;
        else { const ok = r.k + '|' + sub + '|' + r.ts; const o = aocc.get(ok) || 0; aocc.set(ok, o + 1); id = ok + '|#' + o; }
        const rec = { a: s.acc, id, k: r.k, u: r.u, ts: r.ts };
        if (r.x) rec.x = r.x;
        if (r.h) rec.h = r.h;
        if (sub) rec.sub = sub;
        recs.push(rec);
      }
      for (let i = 0; i < recs.length; i += 4000) await putMany(db, 'act', recs.slice(i, i + 4000));
      nAct += recs.length;
      const raws = await getAll(db, 'raw', snapRange(s.id));
      if (raws.length) {
        await putMany(db, 'rawx', raws.map(r => ({ a: s.acc, p: r.p, j: r.j, date: s.date })));
        await kvSet(db, 'rawdate|' + s.acc, Object.fromEntries(raws.map(r => [r.p, s.date])));
      }
      for (const l of await getAll(db, 'links')) {
        const i = l.k.indexOf('|'), acc = l.k.slice(0, i), folder = l.k.slice(i + 1);
        if (acc === s.acc && cOf.has(folder) && cOf.get(folder) !== folder) {
          await delKeys(db, 'links', [l.k]);
          await putOne(db, 'links', { k: acc + '|' + cOf.get(folder), u: l.u });
        }
      }
    }
    for (const a of await getAll(db, 'accounts')) {
      if (!Array.isArray(a.selfNames)) { a.selfNames = a.self ? [a.self] : []; delete a.self; await putOne(db, 'accounts', a); }
      accs.add(a.u);
    }
    for (const n of LEGACY) { const t = db.transaction(n, 'readwrite'); t.objectStore(n).clear(); await txDone(t); }
    await kvSet(db, 'schema', 2);
    for (const a of accs) await aggregate(db, a, io);
    db.close();
    return { migrated: true, accounts: accs.size, msgs: nMsg, acts: nAct };
  }

  /* ---------- Sauvegarde et restauration ---------- */
  const b64 = u8 => { let s = ''; for (let i = 0; i < u8.length; i++) s += String.fromCharCode(u8[i]); return btoa(s); };
  const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  async function keyFrom(password, salt) {
    const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveKey']);
    return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: 250000, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  }
  async function backup(password, io) {
    const db = await openDB();
    const parts = [];
    let n = 0;
    for (const s of BACKUP_STORES) {
      io.progress({ phase: 'backup', text: 'Lecture : ' + s, done: BACKUP_STORES.indexOf(s), total: BACKUP_STORES.length, bytes: BACKUP_STORES.indexOf(s), totalBytes: BACKUP_STORES.length });
      let chunk = [];
      for (const r of await getAll(db, s)) {
        if (s === 'kv' && /^(corpus|agg)\|/.test(String(r.k))) continue; // reconstruits après restauration
        chunk.push(JSON.stringify({ s, v: r }));
        n++;
        if (chunk.length >= 2000) { parts.push(chunk.join('\n') + '\n'); chunk = []; }
      }
      if (chunk.length) parts.push(chunk.join('\n') + '\n');
    }
    io.progress({ phase: 'backup', text: 'Compression…', done: 1, total: 1, bytes: 1, totalBytes: 1 });
    let payload = new Uint8Array(await new Response(new Blob(parts).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());
    const head = { v: 1, app: 'miroir', date: new Date().toISOString(), records: n, enc: !!password };
    if (password) {
      io.progress({ phase: 'backup', text: 'Chiffrement…', done: 1, total: 1, bytes: 1, totalBytes: 1 });
      const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
      payload = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await keyFrom(password, salt), payload));
      head.salt = b64(salt); head.iv = b64(iv);
    }
    await kvSet(db, 'lastBackup', { at: Date.now(), records: n, size: payload.length, enc: !!password });
    db.close();
    return new Blob(['MIROIR-SAUVEGARDE\n' + JSON.stringify(head) + '\n', payload], { type: 'application/octet-stream' });
  }
  async function readHeader(file) {
    const txt = UTF8.decode(new Uint8Array(await file.slice(0, 4096).arrayBuffer()));
    if (!txt.startsWith('MIROIR-SAUVEGARDE\n')) throw new Error("Ce fichier n'est pas une sauvegarde Miroir.");
    const nl = txt.indexOf('\n', 18);
    return { head: JSON.parse(txt.slice(18, nl)), offset: new TextEncoder().encode(txt.slice(0, nl + 1)).length };
  }
  async function restore(file, password, io) {
    const { head, offset } = await readHeader(file);
    let payload = new Uint8Array(await file.slice(offset).arrayBuffer());
    if (head.enc) {
      if (!password) throw new Error('Cette sauvegarde est protégée : saisis son mot de passe.');
      try { payload = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(head.iv) }, await keyFrom(password, unb64(head.salt)), payload)); }
      catch (_) { throw new Error('Mot de passe incorrect (ou fichier abîmé).'); }
    }
    io.progress({ phase: 'restore', text: 'Décompression…', done: 0, total: 1, bytes: 0, totalBytes: 1 });
    const text = await new Response(new Blob([payload]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
    const db = await openDB();
    for (const s of [...BACKUP_STORES, ...LEGACY.filter(x => db.objectStoreNames.contains(x))]) { const t = db.transaction(s, 'readwrite'); t.objectStore(s).clear(); await txDone(t); }
    const buf = {};
    let n = 0;
    const flush = async () => { for (const s of Object.keys(buf)) if (buf[s].length) { await putMany(db, s, buf[s]); buf[s] = []; } };
    for (const line of text.split('\n')) {
      if (!line) continue;
      const { s, v } = JSON.parse(line);
      if (!STORES[s]) continue;
      (buf[s] || (buf[s] = [])).push(v);
      if (++n % 4000 === 0) { await flush(); io.progress({ phase: 'restore', text: `${n} / ${head.records} éléments`, done: n, total: head.records, bytes: n, totalBytes: head.records }); }
    }
    await flush();
    await kvSet(db, 'schema', 2);
    for (const a of await getAll(db, 'accounts')) await aggregate(db, a.u, io);
    db.close();
    return { records: n, date: head.date };
  }

  /* ---------- Fil d'exécution en arrière-plan ---------- */
  if (IS_WORKER) {
    const pending = new Map();
    let qid = 0;
    const io = {
      progress: p => self.postMessage(Object.assign({ type: 'progress' }, p)),
      ask: q => new Promise(r => { const id = ++qid; pending.set(id, r); self.postMessage({ type: 'ask', id, q }); }),
    };
    self.onmessage = async ev => {
      const d = ev.data || {};
      if (d.type === 'answer') { const r = pending.get(d.id); if (r) { pending.delete(d.id); r(d.value); } return; }
      try {
        let res;
        if (d.type === 'import') res = await runImport(d.files, io);
        else if (d.type === 'migrate') res = await migrateV1(io);
        else if (d.type === 'backup') res = await backup(d.password, io);
        else if (d.type === 'restore') res = await restore(d.file, d.password, io);
        else if (d.type === 'aggregate') { const db = await openDB(); for (const a of d.accs) await aggregate(db, a, io); db.close(); res = true; }
        else return;
        self.postMessage({ type: 'done', res });
      } catch (e) {
        const quota = e && (e.name === 'QuotaExceededError' || /quota/i.test(e.message || ''));
        self.postMessage({ type: 'error', message: quota ? "Plus assez d'espace de stockage sur le téléphone." : (e && e.message) || String(e) });
      }
    };
  }

  return {
    openDB, getAll, getOne, putOne, putMany, delKeys, countOf, kvGet, kvSet, prefix, snapRange, reqP, txDone,
    deleteImport, clearActivity, deleteAccount, readHeader,
    readZipIndex, readEntryText, fixMoji, personalInfo, relLists, relItem, ownerOf, tsOf, textOf, hrefOf, shortcode,
    actKind, scanStats, norm, normText, looksUser, describe, folderOf, eachWord, eachEmoji, h53, canon, STORES, LEGACY,
  };
}
