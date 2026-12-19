/* Miroir — moteur d'import.
 * Tout ce fichier tient dans une seule fonction : la page s'en sert pour les
 * outils communs (base de données, descriptions), et l'appli la relance dans un
 * fil d'exécution en arrière-plan (Web Worker) créé depuis un blob, pour que la
 * politique de sécurité de la page (aucune connexion réseau) s'y applique aussi.
 */
function engineMain() {
  'use strict';
  const IS_WORKER = typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope;

  /* ---------- Base de données locale (IndexedDB) ---------- */
  const DB_NAME = 'miroir', DB_VERSION = 1;
  const STORES = {
    accounts: { keyPath: 'u' },
    snaps: { keyPath: 'id', idx: [['acc', 'acc']] },
    rels: { keyPath: ['s', 'c', 'u'], idx: [['su', ['s', 'u']]] },
    acts: { keyPath: ['s', 'n'], idx: [['su', ['s', 'u']]] },
    threads: { keyPath: ['s', 't'] },
    msgs: { keyPath: ['s', 't', 'ts', 'n'] },
    inv: { keyPath: ['s', 'p'] },
    raw: { keyPath: ['s', 'p'] },
    links: { keyPath: 'k' },
    tags: { keyPath: 'k' },
    kv: { keyPath: 'k' },
  };
  const SNAP_STORES = ['rels', 'acts', 'threads', 'msgs', 'inv', 'raw'];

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
      r.onsuccess = () => res(r.result);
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
  const snapRange = sid => IDBKeyRange.bound([sid], [sid, []]);
  async function getAll(db, store, query, index) {
    const st = db.transaction(store).objectStore(store);
    return reqP((index ? st.index(index) : st).getAll(query));
  }
  async function getOne(db, store, key) { return reqP(db.transaction(store).objectStore(store).get(key)); }
  async function putOne(db, store, rec) {
    const t = db.transaction(store, 'readwrite');
    t.objectStore(store).put(rec);
    return txDone(t);
  }
  async function deleteSnapData(db, sid, stores) {
    const t = db.transaction(stores, 'readwrite');
    for (const s of stores) t.objectStore(s).delete(snapRange(sid));
    return txDone(t);
  }
  async function deleteSnapshot(db, sid) {
    await deleteSnapData(db, sid, SNAP_STORES);
    const t = db.transaction('snaps', 'readwrite');
    t.objectStore('snaps').delete(sid);
    await txDone(t);
  }

  /* ---------- Lecture d'un ZIP sans le décompresser en entier ---------- */
  const UTF8 = new TextDecoder('utf-8');
  const UTF8_STRICT = new TextDecoder('utf-8', { fatal: true });
  const u16 = (dv, o) => dv.getUint16(o, true);
  const u32 = (dv, o) => dv.getUint32(o, true);
  const u64 = (dv, o) => Number(dv.getBigUint64(o, true));
  async function bytes(file, start, end) { return new DataView(await file.slice(start, end).arrayBuffer()); }

  // Le sommaire (« central directory ») est à la fin du ZIP : on ne lit que lui.
  async function readZipIndex(file) {
    const size = file.size;
    if (size < 22) throw new Error("Fichier trop petit pour être un ZIP.");
    const tailLen = Math.min(size, 65535 + 22 + 20);
    const tail = await bytes(file, size - tailLen, size);
    let eo = -1;
    for (let i = tailLen - 22; i >= 0; i--) {
      if (u32(tail, i) === 0x06054b50 && i + 22 + u16(tail, i + 20) <= tailLen) { eo = i; break; }
    }
    if (eo < 0) throw new Error("Sommaire ZIP introuvable : fichier incomplet (téléchargement interrompu ?) ou pas un ZIP.");
    let count = u16(tail, eo + 10), cdSize = u32(tail, eo + 12), cdOff = u32(tail, eo + 16);
    const lo = eo - 20; // ZIP64 : un « localisateur » précède la fin du sommaire
    if (lo >= 0 && u32(tail, lo) === 0x07064b50) {
      const zo = u64(tail, lo + 8);
      const z = await bytes(file, zo, zo + 56);
      if (u32(z, 0) === 0x06064b50) { count = u64(z, 32); cdSize = u64(z, 40); cdOff = u64(z, 48); }
    }
    if (cdOff + cdSize > size) throw new Error("Sommaire ZIP incohérent : fichier probablement tronqué.");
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
        if (id === 1) { // champ ZIP64 : tailles et position sur 8 octets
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
    if (count && entries.length === 0) throw new Error("Sommaire ZIP illisible.");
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

  /* ---------- Réparation de l'encodage Meta ----------
   * Meta écrit chaque octet UTF-8 comme un caractère séparé : « é » devient
   * « \u00c3\u00a9 ». On regroupe ces séquences et on les relit en UTF-8. */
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

  /* ---------- Outils d'extraction tolérants aux changements de format ---------- */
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
  const norm = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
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
      for (const k of Object.keys(json)) {
        if (k.startsWith('relationships_') && Array.isArray(json[k])) out.push([REL_KEYS[k] || k.slice(14), json[k]]);
      }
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
    if (s && typeof s.href === 'string' && /\/(p|reel)\//.test(s.href)) return s.href;
    let h = '';
    if (r.label_values) walkLV(r.label_values, (l, v, n) => { if (!h && /^url$/i.test(l) && /\/(p|reel)\//.test(n.href || v)) h = n.href || v; });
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

  function scanStats(json) {
    let count = 0;
    if (Array.isArray(json)) count = json.length;
    else if (json && typeof json === 'object') {
      const arrs = Object.values(json).filter(Array.isArray);
      count = arrs.length ? arrs.reduce((a, b) => a + b.length, 0) : Object.keys(json).length;
    }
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

  /* ---------- Descriptions en français des fichiers de l'export ---------- */
  const FOLDERS = {
    connections: 'Relations',
    your_instagram_activity: 'Ton activité',
    ads_information: 'Publicités et ciblage',
    personal_information: 'Informations personnelles',
    security_and_login_information: 'Sécurité et connexions',
    logged_information: 'Informations enregistrées par Instagram',
    preferences: 'Préférences',
    apps_and_websites_off_of_instagram: 'Applis et sites hors Instagram',
    media: 'Tes photos et vidéos',
    files: 'Fichiers',
  };
  const DESCR = [
    [/^followers(_\d+)?$/, 'Tes abonnés', "Les comptes qui te suivent, avec la date où ils ont commencé."],
    [/^following$/, 'Tes abonnements', 'Les comptes que tu suis, avec la date.'],
    [/^pending_follow_requests$/, 'Demandes envoyées en attente', "Comptes privés à qui tu as demandé à t'abonner, sans réponse."],
    [/^recent_follow_requests$/, 'Demandes envoyées récentes', "Tes demandes d'abonnement récentes, acceptées ou non."],
    [/^follow_requests_you.ve_received$/, 'Demandes reçues', "Les personnes qui demandent à te suivre."],
    [/^close_friends$/, 'Amis proches', 'Ta liste « Amis proches » pour les stories.'],
    [/^blocked_profiles$/, 'Comptes bloqués', 'Les comptes que tu as bloqués.'],
    [/^restricted_profiles$/, 'Comptes restreints', 'Les comptes que tu as restreints.'],
    [/^hide_story_from$/, 'Stories masquées', 'Les comptes à qui tu caches tes stories.'],
    [/^recently_unfollowed_profiles$/, 'Désabonnements récents', "Les comptes dont tu t'es désabonné récemment."],
    [/^removed_suggestions$/, 'Suggestions retirées', 'Les suggestions de comptes que tu as écartées.'],
    [/^following_hashtags$/, 'Hashtags suivis', 'Les hashtags auxquels tu es abonné.'],
    [/^liked_posts$/, 'Publications aimées', "Chaque publication que tu as likée, avec son auteur et la date."],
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
    [/^ads_viewed$/, 'Publicités vues', 'Les pubs affichées récemment et leur annonceur.'],
    [/^ads_clicked$/, 'Publicités cliquées', 'Les pubs sur lesquelles tu as appuyé.'],
    [/^posts_viewed$/, 'Publications vues', 'Les publications affichées récemment, avec leur auteur.'],
    [/^videos_watched$/, 'Vidéos regardées', 'Les vidéos regardées récemment, avec leur auteur.'],
    [/^suggested_profiles_viewed$/, 'Suggestions vues', 'Les profils suggérés qui te sont passés sous les yeux.'],
    [/^advertisers_using_your_activity_or_information$/, 'Annonceurs qui te ciblent', "Les marques qui ont utilisé ton activité ou une liste de clients contenant tes coordonnées."],
    [/^other_categories_used_to_reach_you$/, 'Catégories de ciblage', 'Les catégories dans lesquelles Instagram te range pour la pub.'],
    [/^(your_topics|recommended_topics)$/, "Centres d'intérêt attribués", 'Les sujets qu’Instagram pense que tu aimes.'],
    [/^locations_of_interest$/, "Lieux d'intérêt", "Les lieux qu'Instagram associe à toi."],
    [/^(account_based_in|profile_based_in)$/, 'Pays du profil', "Le pays où Instagram estime que tu te trouves."],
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
  function folderOf(path) {
    const top = path.split('/')[0];
    return { key: top, title: FOLDERS[top] || top.replace(/_/g, ' ') };
  }

  /* ---------- Import ---------- */
  function commonPrefix(entries) {
    if (!entries.length) return '';
    const first = entries[0].name.split('/')[0];
    if (FOLDERS[first] || !entries.every(e => e.name.startsWith(first + '/'))) return '';
    return first + '/';
  }
  const localDate = t => { const d = new Date(t * 1000); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };

  class Sink {
    constructor(db) { this.db = db; this.buf = {}; this.n = 0; this.chain = Promise.resolve(); }
    add(store, rec) { (this.buf[store] || (this.buf[store] = [])).push(rec); this.n++; }
    maybeFlush() { return this.n >= 4000 ? this.flush() : this.chain; }
    flush() {
      const buf = this.buf, stores = Object.keys(buf);
      this.buf = {}; this.n = 0;
      if (!stores.length) return this.chain;
      this.chain = this.chain.then(() => {
        const t = this.db.transaction(stores, 'readwrite');
        for (const s of stores) { const st = t.objectStore(s); for (const r of buf[s]) st.put(r); }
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

  async function runImport(files, io) {
    const db = await openDB();
    // Nettoie un import interrompu (appli fermée en plein milieu)
    for (const s of await getAll(db, 'snaps')) if (!s.complete) await deleteSnapshot(db, s.id);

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
            ? "Export au format HTML : redemande-le au format JSON (« format de fichier de données »)."
            : "Aucun fichier de données JSON dans ce ZIP.";
        }
        const pe = json.find(e => /(^|\/)personal_information\.json$/i.test(e.name));
        if (pe) z.info = personalInfo(JSON.parse(fixMoji(await readEntryText(f, pe))));
      } catch (e) { z.err = e.message || String(e); }
      zips.push(z);
    }

    // Attribution de chaque ZIP à un compte : infos perso, sinon nom du fichier, sinon question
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

    // Regroupement : un export = un compte + une date (toutes ses parties ensemble)
    const groups = new Map();
    for (const z of ok) {
      if (z.err) continue;
      let date = z.date;
      if (!date) {
        const dates = [...new Set(ok.filter(o => o.acc === z.acc && o.date).map(o => o.date))].sort();
        date = dates.length ? dates[dates.length - 1] : null;
      }
      const key = z.acc + '|' + (date || '');
      if (!groups.has(key)) groups.set(key, { acc: z.acc, date, parts: [] });
      groups.get(key).parts.push(z);
    }
    const results = [];
    for (const g of groups.values()) results.push(await importExport(db, g, io));
    db.close();
    return { results, errors: zips.filter(z => z.err).map(z => ({ name: z.name, err: z.err })) };
  }

  async function importExport(db, g, io) {
    const { acc } = g;
    let parts = g.parts;
    const at = Date.now();
    const info = (parts.find(z => z.info && z.info.u === acc) || parts.find(z => z.info) || {}).info || null;
    const st = {
      relCats: {}, relSeen: new Set(), F: [], G: [], relUsers: new Set(),
      people: new Map(), actKinds: {}, actN: 0, noOwner: 0,
      threads: new Map(), msgN: 0, msgs: 0, tmax: 0, seenPaths: new Set(),
      hasRels: false, hasActs: false, hasMsgs: false,
    };

    // Parties d'un même export importées à des moments différents : on complète l'export existant.
    const same = g.date ? (await getAll(db, 'snaps', acc, 'acc')).find(s => s.complete && s.date === g.date) : null;
    const fresh = same ? parts.filter(z => !same.parts.includes(z.name)) : parts;
    // Une partie déjà importée, sélectionnée seule : on ne touche à rien (sinon on effacerait les autres parties).
    if (same && !fresh.length && parts.length < same.parts.length) {
      return { acc, date: same.date, skipped: true, parts: parts.length, full: same.full, stats: same.stats, errors: 0 };
    }
    let snap;
    if (same && fresh.length) {
      parts = fresh;
      snap = same;
      snap.parts = snap.parts.concat(parts.map(z => z.name));
      snap.size += parts.reduce((a, z) => a + z.size, 0);
      snap.merged = (snap.merged || 0) + 1;
      const S0 = snap.stats || {};
      for (const r of await getAll(db, 'rels', snapRange(snap.id))) {
        st.relSeen.add(r.c + '|' + r.u);
        if (r.c !== 'hashtags') st.relUsers.add(r.u);
        if (r.c === 'followers') st.F.push(r); else if (r.c === 'following') st.G.push(r);
      }
      Object.assign(st.relCats, S0.cats || {});
      Object.assign(st.actKinds, S0.acts || {});
      for (const [u, p] of Object.entries(snap.people || {})) st.people.set(u, Object.assign({}, p));
      for (const th of await getAll(db, 'threads', snapRange(snap.id))) st.threads.set(th.t, th);
      for (const f of await getAll(db, 'inv', snapRange(snap.id))) { st.seenPaths.add(f.p); if (f.tmax > st.tmax) st.tmax = f.tmax; }
      st.actN = snap.nextAct || 0; st.msgN = snap.nextMsg || 0; st.msgs = S0.msgs || 0; st.noOwner = S0.noOwner || 0;
      st.hasRels = !!S0.hasRels; st.hasActs = !!S0.hasActs; st.hasMsgs = !!S0.hasMsgs;
    } else {
      snap = {
        id: acc + '|' + (g.date || 'x') + '|' + at, acc, date: g.date, at, complete: false, parts: parts.map(z => z.name),
        size: parts.reduce((a, z) => a + z.size, 0), jsonSize: 0, jsonCount: 0, mediaSize: 0, mediaCount: 0,
        dup: 0, errors: [], media: {},
      };
      await putOne(db, 'snaps', snap);
    }
    const sid = snap.id;

    // Chaque partie est un ZIP indépendant : on lit son propre sommaire, puis on fusionne par chemin.
    const byPath = new Map();
    const mediaByFolder = snap.media || {};
    for (const z of parts) {
      for (const e of z.entries) {
        const p = z.prefix && e.name.startsWith(z.prefix) ? e.name.slice(z.prefix.length) : e.name;
        if (!/\.json$/i.test(p)) {
          snap.mediaSize += e.usize; snap.mediaCount++;
          const top = p.split('/')[0];
          const m = mediaByFolder[top] || (mediaByFolder[top] = { n: 0, size: 0 });
          m.n++; m.size += e.usize;
          continue;
        }
        const prev = byPath.get(p);
        if (st.seenPaths.has(p)) { snap.dup++; continue; }
        if (prev) { snap.dup++; if (e.usize <= prev.e.usize) continue; }
        byPath.set(p, { z, e, p });
      }
    }
    snap.media = mediaByFolder;
    const isMsg = p => /(^|\/)messages\/[^/]+\/[^/]+\/message_\d+\.json$/i.test(p);
    const rank = p => (/^connections\//.test(p) ? 0 : isMsg(p) ? 2 : 1);
    const list = [...byPath.values()].sort((a, b) => rank(a.p) - rank(b.p) || a.p.localeCompare(b.p));
    snap.jsonCount += list.length;
    snap.jsonSize += list.reduce((a, x) => a + x.e.usize, 0);

    const sink = new Sink(db);
    const totalBytes = list.reduce((a, x) => a + x.e.csize, 0) || 1;
    let doneBytes = 0, done = 0, lastPost = 0;

    await pool(list, 4, async item => {
      let json = null;
      try {
        const text = await readEntryText(item.z.file, item.e);
        json = JSON.parse(fixMoji(text));
      } catch (err) {
        snap.errors.push(item.p + ' : ' + (err.message || err));
      }
      if (json !== null) handleFile(sid, item.p, json, item.e, st, sink);
      await sink.maybeFlush();
      doneBytes += item.e.csize; done++;
      const now = Date.now();
      if (now - lastPost > 120 || done === list.length) {
        lastPost = now;
        io.progress({ phase: 'import', acc, text: item.p, done, total: list.length, bytes: doneBytes, totalBytes });
      }
    });
    await sink.flush();
    io.progress({ phase: 'final', acc, text: 'Calculs et liens entre conversations et pseudos…', done: list.length, total: list.length, bytes: totalBytes, totalBytes });
    return finalize(db, snap, st, info, g);
  }

  function handleFile(sid, p, json, e, st, sink) {
    const base = p.split('/').pop().replace(/\.json$/i, '');
    const inv = { s: sid, p, size: e.usize, csize: e.csize, kind: 'autre' };
    if (/(^|\/)messages\/[^/]+\/[^/]+\/message_\d+\.json$/i.test(p)) {
      handleMessages(sid, p, json, st, sink, inv);
      sink.add('inv', inv);
      return;
    }
    Object.assign(inv, scanStats(json));
    if (inv.tmax > st.tmax) st.tmax = inv.tmax;
    if (e.usize <= 700000) sink.add('raw', { s: sid, p, j: json });

    const rl = relLists(json, base);
    for (const [c, items] of rl) {
      inv.kind = 'rel';
      if (c === 'followers' || c === 'following') st.hasRels = true;
      st.relCats[c] = st.relCats[c] || 0;
      for (const it of items) {
        const r = relItem(it);
        if (!r) continue;
        const key = c + '|' + r.u;
        if (st.relSeen.has(key)) continue;
        st.relSeen.add(key);
        st.relCats[c]++;
        if (c !== 'hashtags') st.relUsers.add(r.u);
        if (c === 'followers') st.F.push(r);
        else if (c === 'following') st.G.push(r);
        sink.add('rels', { s: sid, c, u: r.u, ts: r.ts });
      }
    }
    const kind = !rl.length && actKind(base);
    if (kind) {
      inv.kind = 'act';
      st.hasActs = true;
      const arrs = Array.isArray(json) ? [json] : Object.values(json || {}).filter(Array.isArray);
      for (const arr of arrs) for (const r of arr) {
        if (!r || typeof r !== 'object') continue;
        const u = ownerOf(r, kind);
        if (!u) { st.noOwner++; continue; }
        const ts = tsOf(r);
        const rec = { s: sid, n: st.actN++, k: kind, u, ts };
        const x = textOf(r, kind); if (x) rec.x = x;
        const h = hrefOf(r); if (h) rec.h = h;
        if (kind === 'story') rec.sub = base;
        sink.add('acts', rec);
        st.actKinds[kind] = (st.actKinds[kind] || 0) + 1;
        let pp = st.people.get(u);
        if (!pp) { pp = { like: 0, like_c: 0, comment: 0, story_like: 0, story: 0, saved: 0, view: 0, last: 0 }; st.people.set(u, pp); }
        pp[kind]++;
        if (kind !== 'view' && ts > pp.last) pp.last = ts;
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
  function handleMessages(sid, p, json, st, sink, inv) {
    const seg = p.split('/');
    const t = seg[seg.length - 2], box = seg[seg.length - 3];
    let th = st.threads.get(t);
    if (!th) { th = { s: sid, t, box, title: '', parts: [], n: 0, byS: {}, first: 0, last: 0 }; st.threads.set(t, th); }
    if (json && typeof json.title === 'string' && !th.title) th.title = json.title;
    for (const pp of (json && json.participants) || []) if (pp && pp.name && !th.parts.includes(pp.name)) th.parts.push(pp.name);
    const msgs = json && Array.isArray(json.messages) ? json.messages : [];
    let tmin = Infinity, tmax = 0;
    for (const m of msgs) {
      if (!m || typeof m !== 'object') continue;
      const ts = normTs(m.timestamp_ms) || normTs(m.timestamp);
      const f = typeof m.sender_name === 'string' ? m.sender_name : '';
      th.n++; st.msgs++;
      th.byS[f] = (th.byS[f] || 0) + 1;
      if (ts) {
        if (!th.first || ts < th.first) th.first = ts;
        if (ts > th.last) th.last = ts;
        if (ts < tmin) tmin = ts;
        if (ts > tmax) tmax = ts;
      }
      const rec = { s: sid, t, ts: ts || 0, n: st.msgN++, f, k: msgKind(m) };
      let x = typeof m.content === 'string' ? m.content : '';
      if (!x && m.share) x = m.share.share_text || '';
      if (x) rec.x = x;
      if (m.share && m.share.link) rec.l = m.share.link;
      if (Array.isArray(m.reactions) && m.reactions.length) rec.r = m.reactions.map(r => [r.reaction || '', r.actor || '']);
      if (m.is_unsent) rec.u = 1;
      sink.add('msgs', rec);
    }
    st.hasMsgs = true;
    inv.kind = 'msg';
    inv.count = msgs.length;
    inv.tmin = tmax ? tmin : 0;
    inv.tmax = tmax;
    if (tmax > st.tmax) st.tmax = tmax;
  }

  async function finalize(db, snap, st, info, g) {
    // Qui suis-je dans les conversations ? Le nom présent dans le plus de conversations.
    const freq = new Map();
    for (const th of st.threads.values()) for (const n of th.parts) freq.set(n, (freq.get(n) || 0) + 1);
    let self = null;
    if (info && info.name && freq.has(info.name)) self = info.name;
    else if (freq.size) self = [...freq.entries()].sort((a, b) => b[1] - a[1])[0][0];

    // Liens automatiques conversation → pseudo
    const cand = new Set([...st.relUsers, ...st.people.keys()]);
    for (const s of await getAll(db, 'snaps', g.acc, 'acc')) {
      if (s.complete && s.id !== snap.id) for (const r of await getAll(db, 'rels', snapRange(s.id))) if (r.c !== 'hashtags') cand.add(r.u);
    }
    const nm = new Map();
    for (const u of cand) { const k = norm(u); if (!k) continue; if (!nm.has(k)) nm.set(k, []); nm.get(k).push(u); }
    const threads = [...st.threads.values()];
    let auto = 0;
    for (const th of threads) {
      delete th.au; delete th.conf;
      const others = th.parts.filter(n => n !== self);
      th.group = others.length > 1;
      th.other = others.join(', ') || th.title || '(sans nom)';
      th.slug = th.t.replace(/_\d+$/, '');
      if (th.group) continue;
      const a = nm.get(norm(th.slug));
      if (a && a.length === 1) { th.au = a[0]; th.conf = 'dossier'; auto++; continue; }
      const nn = norm(others[0] || th.title);
      const b = nn.length >= 3 && nm.get(nn);
      if (b && b.length === 1) { th.au = b[0]; th.conf = 'nom'; auto++; continue; }
      if (nn.length >= 4) {
        const c = [...nm.keys()].filter(k => k.startsWith(nn) || (k.length >= 4 && nn.startsWith(k)));
        if (c.length === 1 && nm.get(c[0]).length === 1) { th.au = nm.get(c[0])[0]; th.conf = 'nom'; auto++; }
      }
    }

    // Statistiques précalculées : chaque écran s'ouvre sans recalcul
    const Fset = new Set(st.F.map(r => r.u)), Gset = new Set(st.G.map(r => r.u));
    let mutual = 0;
    for (const u of Fset) if (Gset.has(u)) mutual++;
    const months = {};
    let unknownTs = 0;
    for (const r of st.F) {
      if (!r.ts) { unknownTs++; continue; }
      const d = new Date(r.ts * 1000);
      const k = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
      months[k] = (months[k] || 0) + 1;
    }
    const growth = [];
    let cum = unknownTs;
    for (const k of Object.keys(months).sort()) { cum += months[k]; growth.push([k, cum, months[k]]); }
    const people = {};
    for (const [u, p] of st.people) people[u] = p;

    snap.date = snap.date || (st.tmax ? localDate(st.tmax) : localDate(Date.now() / 1000));
    snap.full = st.hasActs || st.hasMsgs;
    snap.stats = {
      hasRels: st.hasRels, hasActs: st.hasActs, hasMsgs: st.hasMsgs,
      cats: st.relCats, followers: Fset.size, following: Gset.size, mutual,
      notBack: Gset.size - mutual, fans: Fset.size - mutual, growth, unknownTs,
      acts: st.actKinds, noOwner: st.noOwner, threads: threads.length, groups: threads.filter(t => t.group).length,
      msgs: st.msgs, autoLinked: auto, self,
    };
    snap.people = people;
    snap.nextAct = st.actN;
    snap.nextMsg = st.msgN;

    // Écriture finale
    let t = db.transaction(['threads'], 'readwrite');
    for (const th of threads) t.objectStore('threads').put(th);
    await txDone(t);

    const prevAcc = await getOne(db, 'accounts', g.acc);
    const acct = Object.assign({ u: g.acc, label: null, name: null, priv: null, self: null }, prevAcc || {});
    if (info && info.u === g.acc) { if (info.name) acct.name = info.name; if (info.priv !== null) acct.priv = info.priv; }
    if (self) acct.self = self;
    if (!acct.label) acct.label = acct.priv === true ? 'Privé' : acct.priv === false ? 'Public' : null;
    snap.complete = true;
    t = db.transaction(['snaps', 'accounts'], 'readwrite');
    t.objectStore('snaps').put(snap);
    t.objectStore('accounts').put(acct);
    await txDone(t);

    // Remplacements : même export réimporté, et activité d'un export complet plus ancien
    const all = (await getAll(db, 'snaps', g.acc, 'acc')).filter(s => s.complete);
    for (const s of all) if (s.id !== snap.id && s.date === snap.date) await deleteSnapshot(db, s.id);
    const remaining = (await getAll(db, 'snaps', g.acc, 'acc')).filter(s => s.complete);
    const fulls = remaining.filter(s => s.full).sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : b.at - a.at));
    for (const s of fulls.slice(1)) {
      await deleteSnapData(db, s.id, ['acts', 'threads', 'msgs', 'raw']);
      s.full = false; s.pruned = true;
      await putOne(db, 'snaps', s);
    }
    return { acc: g.acc, date: snap.date, parts: snap.parts.length, merged: !!snap.merged, full: snap.full, stats: snap.stats, errors: snap.errors.length };
  }

  /* ---------- Fil d'exécution en arrière-plan ---------- */
  if (IS_WORKER) {
    const pending = new Map();
    let qid = 0;
    self.onmessage = async ev => {
      const d = ev.data || {};
      if (d.type === 'answer') { const r = pending.get(d.id); if (r) { pending.delete(d.id); r(d.value); } return; }
      if (d.type !== 'import') return;
      try {
        const res = await runImport(d.files, {
          progress: p => self.postMessage(Object.assign({ type: 'progress' }, p)),
          ask: q => new Promise(r => { const id = ++qid; pending.set(id, r); self.postMessage({ type: 'ask', id, q }); }),
        });
        self.postMessage({ type: 'done', res });
      } catch (e) {
        const quota = e && (e.name === 'QuotaExceededError' || /quota/i.test(e.message || ''));
        self.postMessage({ type: 'error', message: quota ? "Plus assez d'espace de stockage sur le téléphone pour cet import." : (e && e.message) || String(e) });
      }
    };
  }

  return {
    openDB, getAll, getOne, putOne, deleteSnapshot, deleteSnapData, snapRange, reqP, txDone,
    readZipIndex, readEntryText, fixMoji, personalInfo, relLists, relItem, ownerOf, tsOf, textOf,
    actKind, scanStats, norm, looksUser, describe, folderOf, STORES,
  };
}
