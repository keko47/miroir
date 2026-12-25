/* Miroir — moteur (V3).
 * Une seule fonction : la page s'en sert pour les outils communs (base, descriptions,
 * normalisation), et l'appli la relance dans un fil d'exécution en arrière-plan (Web Worker)
 * créé depuis un blob, pour que la politique de sécurité de la page s'y applique aussi.
 *
 * Modèle V2 :
 *  - relations = instantanés datés (snaps + rels), créés seulement par un export « Depuis le début » ;
 *  - activité = une réserve par compte qui ne fait que grossir (act, msg, convs, ev),
 *    chaque élément ayant une empreinte stable : réimporter n'ajoute que les nouveautés.
 * Ajouts V3 : lecteur unique des formats Meta (lvPairs), aucun élément jeté sans le dire (auteur inconnu),
 * rapport de lecture par fichier, fichiers identifiés par leur chemin (Threads), liaison des conversations
 * par indices avec annuaire local (magasin dir).
 * 5.0 : socle multi-plateformes. Ce fichier garde le cœur commun (base, lecteur ZIP sélectif, lecture en flux,
 * tableaux CSV, recherche, sauvegarde) et l'adaptateur Instagram. Les autres plateformes sont des modules
 * branchés (yt-engine.js pour YouTube et YouTube Music ; Snapchat en 5.1 ; TikTok en 5.2 ; Facebook et Messenger en 5.3 ; Netflix en 5.5 ; WhatsApp en 5.7) : chacun déclare ses magasins,
 * sait reconnaître son archive et l'importer. engineMain(modules) reçoit leurs fabriques ; le fil
 * d'arrière-plan est recréé avec les mêmes, pour que la page et le fil lisent la même base.
 */
function engineMain(platformModules) {
  'use strict';
  const IS_WORKER = typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope;
  /* Langue (5.6) : dans la page, celle de l'appli (i18n.js). Dans le fil d'arrière-plan et les tests, toujours le français : ce qui en sort
   * ou entre en base est le même dans les deux langues, et la page le traduit en l'affichant ($x). */
  const LG = (typeof self !== 'undefined' && self.miroirLangue) || {
    $t: (s, ...v) => (Array.isArray(s) ? s.reduce((out, x, i) => out + v[i - 1] + x) : s == null ? '' : String(s)), $k: s => s, $x: s => (s == null ? '' : s),
    n: (x, o) => new Intl.NumberFormat('fr-FR', o).format(x || 0).replace(/\u202f/g, '\u00a0'), date: o => new Intl.DateTimeFormat('fr-FR', o), word: (k, a, b) => (k > 1 ? b : a), hr: h => h + '\u00a0h', keep: f => f(), fr: () => true,
  };
  const { $t, $k, word } = LG, pl = (k, a, b) => LG.n(k) + ' ' + word(k, a, b);

  /* ---------- Base de données locale (IndexedDB) ---------- */
  // Base v4 (5.0) : seuls des magasins s'ajoutent (YouTube), ceux d'Instagram ne bougent pas : rien à réimporter.
  // Base v5 (5.1) : idem pour Snapchat. Base v6 (5.2) : idem pour TikTok. Base v7 (5.3) : idem pour Facebook et Messenger.
  // Base v8 (5.5) : idem pour Netflix. Base v9 (5.7) : idem pour WhatsApp.
  // Le schéma des données reste le 5 : aucune migration, aucun recalcul, rien à réimporter.
  const DB_NAME = 'miroir', DB_VERSION = 9, SCHEMA = 5, VERSION = '5.7.0';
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
    dir: { keyPath: 'k' }, // annuaire local pseudo → nom affiché (V3)
    kv: { keyPath: 'k' },
  };
  const LEGACY = ['acts', 'threads', 'msgs', 'raw']; // magasins de la V1, vidés après migration
  // Magasins sauvegardés : ceux du cœur et d'Instagram, plus ceux des modules (complété au branchement des modules)
  let BACKUP_STORES = Object.keys(STORES);

  function openRaw(version) {
    return new Promise((res, rej) => {
      const r = version ? indexedDB.open(DB_NAME, version) : indexedDB.open(DB_NAME);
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
      r.onblocked = () => rej(new Error($t("La base est bloquée : ferme les autres onglets de l'appli.")));
    });
  }
  // Ouverture à la version déjà en place ; mise à niveau seulement s'il manque un magasin (nouvelle plateforme)
  // ou si la base est plus ancienne. Une base montée plus haut par un module reste lisible (jamais de version imposée vers le bas).
  async function openDB() {
    let db = await openRaw(0);
    const missing = Object.keys(STORES).some(s => !db.objectStoreNames.contains(s));
    if (db.version >= DB_VERSION && !missing) return db;
    const v = Math.max(DB_VERSION, db.version + 1);
    db.close();
    db = await openRaw(v);
    return db;
  }
  const reqP = r => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
  function txDone(t) {
    return new Promise((res, rej) => {
      t.oncomplete = () => res();
      t.onerror = () => rej(t.error);
      t.onabort = () => rej(t.error || new Error($t('Écriture annulée')));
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
    await delKeys(db, 'kv', ['agg|' + a, 'corpus|' + a, 'rawdate|' + a, 'htags|' + a, 'aggv|' + a]);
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

  /* ---------- Garde-fous (5.2.3) ----------
   * Une archive est un fichier venu de l'extérieur : rien de ce qu'elle contient n'est cru sur parole.
   * - Dictionnaires remplis avec des noms venus des archives (pseudos, dossiers, conversations) : sans prototype, pour qu'un
   *   pseudo « constructor » reste une simple clé et qu'un « __proto__ » ne touche jamais aux objets de la page.
   * - Taille décompressée plafonnée et vérifiée en décompressant pour de vrai (la taille annoncée peut mentir).
   * - Clés JSON « __proto__ » (ou constructor › prototype) : fichier refusé avant toute écriture. Seule une clé compte :
   *   un message qui parle de « __proto__ » est un texte comme un autre. */
  const dict = () => Object.create(null);
  const bare = o => (o && typeof o === 'object' && !Array.isArray(o) ? Object.setPrototypeOf(o, null) : o);
  function guardErr(kind, msg) { const e = new Error(msg); e.guard = kind; return e; }
  const MAX_TS = 4102444800; // 1er janvier 2100 : une date au-delà est abîmée ou piégée (elle ferait tracer des milliers d'années)
  /* À l'import (5.4.1), une date plus loin que demain est impossible : aucune archive ne raconte l'avenir. Elle étirerait les courbes sur
     des dizaines d'années vides. Deux jours de marge pour les fuseaux ; la date de cette version sert de plancher, pour qu'un téléphone à
     l'horloge en retard ne fasse perdre aucune vraie date. En secondes. */
  const RELEASED = Date.UTC(2026, 11, 24) / 1000, lastTs = () => Math.min(MAX_TS, Math.max(Date.now() / 1000, RELEASED) + 2 * 86400);
  const LIMITS = {
    text: 4e8,        // fichier lu d'un bloc
    entry: 2e9,       // fichier lu en flux
    total: 6e9,       // tous les fichiers de données d'une archive
    ratio: 200,       // un export réel se compresse 5 à 30 fois ; le maximum du format ZIP est d'environ 1 000
    ratioMin: 5e7,    // en dessous, même un rapport énorme ne peut rien faire de grave
    depth: 200,       // objets JSON imbriqués les uns dans les autres (les exports n'en dépassent pas 20)
    index: 3e8,       // sommaire du ZIP
  };
  const mo = b => Math.max(1, Math.round(b / 1e6)).toLocaleString('fr-FR') + ' Mo'; // relu et traduit par $x, comme le message qui le porte
  // Compteur de décompression : lève une erreur dès que la sortie dépasse les plafonds. src : octets compressés
  function meter(src, max) {
    let out = 0;
    return nb => {
      out += nb;
      if (max === LIMITS.text && out > max) throw new Error($t`fichier trop gros pour être lu (plus de ${mo(max)})`);
      if (out > max || (out > LIMITS.ratioMin && out > src * LIMITS.ratio)) throw guardErr('bombe', src >= 1.5e6 ? $t`Bombe ZIP : ${mo(src)} compressés qui se déplient en plus de ${mo(out)}. Lecture arrêtée, rien n'a été écrit.` : $t`Bombe ZIP : ${mo(src)} compressé qui se déplie en plus de ${mo(out)}. Lecture arrêtée, rien n'a été écrit.`);
      return out;
    };
  }
  /* ---------- Erreurs dites en clair (5.4.1) ----------
   * Une archive abîmée déclenche toutes sortes d'erreurs du navigateur, en anglais (JSON coupé, décompression, fichier déplacé…).
   * Aucune n'est montrée telle quelle : readErr pour une lecture d'octets qui casse, why pour tout le reste. */
  const GONE_FILE = /^(NotReadableError|NotFoundError|SecurityError|AbortError)$/, MOVED = $k('fichier devenu inaccessible : déplacé, supprimé, ou pas encore téléchargé sur ce téléphone');
  const readErr = e => (e && (e.guard || e.said) ? e : Object.assign(new Error(e && GONE_FILE.test(e.name) ? MOVED : $t('données compressées abîmées')), { said: true }));
  const why = e => (!e ? $t('erreur inconnue') : e.guard || e.said || (e.name === 'Error' && !e.code) ? e.message : GONE_FILE.test(e.name) ? MOVED : e.name === 'SyntaxError' ? $t('JSON abîmé') : /^(QuotaExceededError)$/.test(e.name) ? $t("plus assez d'espace de stockage") : $t('contenu inattendu'));
  // Fin d'une lecture en flux : ce qui était lisible a déjà été remis ; ce qui manque est dit, jamais passé sous silence
  function streamEnd(r, words) {
    if (r.first == null) throw new Error($t('fichier vide'));
    if (!r.root) throw new Error(r.first === '<' ? $t('page web à la place des données') : $t('contenu inattendu'));
    const L = [];
    if (r.bad) L.push(r.bad > 1 ? `${r.bad} ${words ? words[1] : $t('éléments abîmés ignorés')}` : words ? words[0] : $t('un élément abîmé ignoré'));
    if (r.odd) L.push($t('texte mal formé'));
    if (!r.closed) L.push($t('fichier incomplet, la fin manque'));
    if (L.length) throw Object.assign(new Error($t`lu en partie (${L.join(' ; ')})`), { part: true });
  }
  const chunk = async rd => { try { return await rd.read(); } catch (e) { throw readErr(e); } };
  const metered = (stream, m) => stream.pipeThrough(new TransformStream({ transform(ch, c) { m(ch.byteLength); c.enqueue(ch); } }));
  // Clé JSON piégée, y compris écrite avec des échappements (« \u005f_proto__ »)
  const jsonKey = w => [...w].map(c => { const h = c.charCodeAt(0).toString(16).padStart(4, '0'); return `(?:${c}|\\\\u${[...h].map(x => (/[a-f]/.test(x) ? `[${x}${x.toUpperCase()}]` : x)).join('')})`; }).join('');
  const PROTO_KEY = new RegExp(`"(?:${jsonKey('__proto__')}|${jsonKey('constructor')}"\\s*:\\s*\\{\\s*"${jsonKey('prototype')})"\\s*:`);
  const hasProtoKey = text => PROTO_KEY.test(text);
  const PROTO_MSG = $k("Fichier piégé : une clé « __proto__ » essaie de modifier le fonctionnement interne de l'appli. Rien n'a été écrit.");
  // Imbrication d'un JSON déjà lu, sans récursion (une structure de 100 000 niveaux ferait déborder la pile)
  function tooDeep(v, max) {
    let level = [v];
    for (let d = 0; level.length; d++) {
      if (d > max) return true;
      const next = [];
      for (const o of level) if (o && typeof o === 'object') for (const x of Array.isArray(o) ? o : Object.values(o)) if (x && typeof x === 'object') next.push(x);
      level = next;
    }
    return false;
  }
  // Chemins d'une archive : jamais de remontée (« ../ »), de racine, de lecteur (« C: ») ni de caractère de contrôle
  function unsafePath(name) {
    const p = String(name).replace(/\\/g, '/');
    return !p || p.length > 4096 || /[\u0000-\u001f\u007f]/.test(p) || p[0] === '/' || /^[a-z]:/i.test(p) || p.split('/').some(s => s === '..');
  }

  /* ---------- Lecture d'un ZIP sans le décompresser en entier ---------- */
  const UTF8 = new TextDecoder('utf-8');
  const UTF8_STRICT = new TextDecoder('utf-8', { fatal: true });
  const u16 = (dv, o) => dv.getUint16(o, true);
  const u32 = (dv, o) => dv.getUint32(o, true);
  const u64 = (dv, o) => Number(dv.getBigUint64(o, true));
  async function bytes(file, start, end) { return new DataView(await file.slice(start, end).arrayBuffer()); }

  async function readZipIndex(file) {
    try { return await zipIndex(file); }
    catch (e) { if (e instanceof RangeError) throw new Error($t('Sommaire ZIP incohérent : fichier abîmé ou modifié.')); throw e && e.name !== 'Error' ? readErr(e) : e; }
  }
  // Rend la liste des fichiers ; .odd : chemins anormaux écartés (« ../ », racine…), jamais lus ni gardés
  async function zipIndex(file) {
    const size = file.size;
    if (!size) throw new Error($t("Fichier vide (0 octet) : le téléchargement n'a pas abouti. Retélécharge-le, puis réessaie."));
    if (size < 22) throw new Error($t('Fichier trop petit pour être un ZIP : le téléchargement n\'a pas abouti. Retélécharge-le, puis réessaie.'));
    const tailLen = Math.min(size, 65535 + 22 + 20);
    const tail = await bytes(file, size - tailLen, size);
    let eo = -1;
    for (let i = tailLen - 22; i >= 0; i--) {
      if (u32(tail, i) === 0x06054b50 && i + 22 + u16(tail, i + 20) <= tailLen) { eo = i; break; }
    }
    if (eo < 0) {
      const h = await peekText(file, 64), t = h.replace(/^\uFEFF/, '').trimStart();
      if (/^PK/.test(h)) throw new Error($t("Archive incomplète : le téléchargement s'est arrêté en route. Retélécharge-la en entier, puis importe-la sans l'ouvrir."));
      if (t[0] === '<') throw new Error($t("C'est une page web, pas une archive : le lien de téléchargement a sans doute expiré. Reconnecte-toi au site d'origine et retélécharge l'archive."));
      throw new Error($t("Ce fichier n'est pas un ZIP, malgré son nom. Choisis l'archive telle que la plateforme te l'a donnée."));
    }
    // Vraie archive en volumes (.z01, .z02… puis .zip) : le sommaire est dans le dernier, les données dans les autres
    const disk = u16(tail, eo + 4);
    if (disk && disk !== 0xffff) throw new Error($t('Morceau d\'une archive coupée en volumes (.z01, .z02…) : réunis-les d\'abord en un seul ZIP avec une appli de décompression, puis importe-le.'));
    let count = u16(tail, eo + 10), cdSize = u32(tail, eo + 12), cdOff = u32(tail, eo + 16);
    const lo = eo - 20;
    if (lo >= 0 && u32(tail, lo) === 0x07064b50) {
      const zo = u64(tail, lo + 8);
      const z = await bytes(file, zo, zo + 56);
      if (u32(z, 0) === 0x06064b50) { count = u64(z, 32); cdSize = u64(z, 40); cdOff = u64(z, 48); }
    }
    if (cdOff + cdSize > size) throw new Error($t('Sommaire ZIP incohérent : archive incomplète ou abîmée. Retélécharge-la.'));
    if (cdSize > LIMITS.index) throw guardErr('bombe', $t('Sommaire ZIP démesuré : fichier refusé, rien n\'a été écrit.'));
    const cd = await bytes(file, cdOff, cdOff + cdSize);
    const entries = [];
    let p = 0, packed = 0, odd = 0;
    while (p + 46 <= cd.byteLength && u32(cd, p) === 0x02014b50) {
      const flags = u16(cd, p + 8), method = u16(cd, p + 10);
      let csize = u32(cd, p + 20), usize = u32(cd, p + 24), off = u32(cd, p + 42);
      const crc = u32(cd, p + 16);
      const nlen = u16(cd, p + 28), elen = u16(cd, p + 30), clen = u16(cd, p + 32);
      let name = UTF8.decode(new Uint8Array(cd.buffer, p + 46, nlen));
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
      if (name.includes('\\') && !name.includes('/')) name = name.replace(/\\/g, '/'); // ZIP refait sous Windows
      packed += csize;
      if (!name.endsWith('/')) { if (unsafePath(name)) odd++; else entries.push({ name, method, csize, usize, off, crc, enc: !!(flags & 1) }); }
      p += 46 + nlen + elen + clen;
    }
    if (!entries.length && !odd) throw new Error(!count ? $t('Ce ZIP est vide : il ne contient aucun fichier.') : p ? $t('Ce ZIP ne contient que des dossiers vides.') : $t('Sommaire ZIP illisible : archive abîmée. Retélécharge-la.'));
    // Fichiers qui se partagent les mêmes octets : impossible dans une vraie archive, classique dans une bombe
    if (packed > cdOff) throw guardErr('bombe', $t('Bombe ZIP : les fichiers de cette archive se recouvrent. Rien n\'a été écrit.'));
    entries.odd = odd;
    return entries;
  }
  const LOCKED = $k('protégé par un mot de passe');
  async function readEntryText(file, e) {
    if (e.enc) throw new Error(LOCKED);
    const h = await bytes(file, e.off, e.off + 30);
    if (u32(h, 0) !== 0x04034b50) throw new Error($t('données compressées abîmées'));
    const start = e.off + 30 + u16(h, 26) + u16(h, 28);
    const blob = file.slice(start, start + e.csize);
    let stream;
    if (e.method === 0) stream = blob.stream();
    else if (e.method === 8) stream = metered(blob.stream().pipeThrough(new DecompressionStream('deflate-raw')), meter(e.csize, LIMITS.text));
    else throw new Error($t`compression non gérée (méthode ${e.method})`);
    try { return await new Response(stream).text(); } catch (err) { throw readErr(err); }
  }
  // Fichier choisi seul (JSON ou CSV, sans ZIP autour) : une « entrée » qui couvre tout le fichier
  const SINGLE = -1;
  const singleEntry = f => ({ name: f.name, method: SINGLE, csize: f.size, usize: f.size, off: 0, enc: false });
  async function entryText(file, e) { return e.method === SINGLE ? file.text() : readEntryText(file, e); }
  // Flux décompressé d'une entrée, morceau par morceau (jamais tout en mémoire) ; onBytes compte les octets lus dans l'archive
  async function entryStream(file, e, onBytes) {
    let s;
    if (e.method === SINGLE) s = file.stream();
    else {
      if (e.enc) throw new Error(LOCKED);
      const h = await bytes(file, e.off, e.off + 30);
      if (u32(h, 0) !== 0x04034b50) throw new Error($t('données compressées abîmées'));
      const start = e.off + 30 + u16(h, 26) + u16(h, 28);
      s = file.slice(start, start + e.csize).stream();
    }
    if (onBytes) s = s.pipeThrough(new TransformStream({ transform(ch, c) { onBytes(ch.byteLength); c.enqueue(ch); } }));
    if (e.method === 8) s = metered(s.pipeThrough(new DecompressionStream('deflate-raw')), meter(e.csize, LIMITS.entry));
    else if (e.method !== 0 && e.method !== SINGLE) throw new Error($t`compression non gérée (méthode ${e.method})`);
    return s;
  }
  /* Contrôle d'une archive reconnue, avant toute écriture en base : chaque fichier de données qui sera lu est déplié pour de vrai
     (taille réelle, pas celle annoncée) et parcouru à la recherche d'une clé JSON piégée. Les médias ne sont jamais ouverts.
     Un fichier simplement illisible n'est pas une attaque : l'import le signalera lui-même. Rend { n, ok, why } : fichiers à lire,
     fichiers lisibles, et la première raison d'un échec ; quand rien n'est lisible, l'archive est refusée avant toute écriture (5.4.1). */
  async function guardArchive(z, wanted, tick) {
    const list = z.entries.filter(wanted), R = { n: 0, ok: 0, why: '', enc: 0 }, fail = (e, m) => { R.n++; if (e.enc) R.enc++; if (!R.why) R.why = m; };
    let total = 0;
    for (const e of list) {
      total += e.usize;
      if (e.method !== SINGLE && (e.usize > LIMITS.entry || total > LIMITS.total || (e.usize > LIMITS.ratioMin && e.usize > e.csize * LIMITS.ratio))) throw guardErr('bombe', z.size >= 1.5e6 ? $t`Bombe ZIP : ${mo(z.size)} qui annoncent ${mo(Math.max(e.usize, total))} une fois dépliés. Rien n'a été écrit.` : $t`Bombe ZIP : ${mo(z.size)} qui annonce ${mo(Math.max(e.usize, total))} une fois dépliés. Rien n'a été écrit.`);
    }
    const all = list.reduce((t, e) => t + (e.csize || 0), 0) || 1;
    let read = 0, out = 0;
    for (const e of list) {
      const json = /\.json$/i.test(e.name) || (e.method === SINGLE && /^[\s\uFEFF]*[[{]/.test(z.head || ''));
      if (e.method === SINGLE && !json) { if (z.head && z.head.trim()) { R.n++; R.ok++; } else fail(e, $t('fichier vide')); continue; }
      let s;
      try { s = await entryStream(z.file, e, nb => { read += nb; if (tick) tick(read, all); }); if (/\.csv$/i.test(e.name)) s = checked(s, e); } catch (err) { fail(e, why(err)); continue; }
      const rd = s.getReader(), dec = new TextDecoder('latin1');
      let tail = '', first = '';
      try {
        for (;;) {
          const { value, done } = await chunk(rd);
          if (done) break;
          out += value.byteLength;
          if (!first) first = new TextDecoder('latin1').decode(value.subarray(0, 4096)).replace(/^\u00ef\u00bb\u00bf/, '').trimStart()[0] || '';
          if (out > LIMITS.total) throw guardErr('bombe', $t`Bombe ZIP : plus de ${mo(LIMITS.total)} une fois dépliés. Rien n'a été écrit.`);
          if (!json) continue;
          const t = tail + dec.decode(value, { stream: true });
          if (hasProtoKey(t)) throw guardErr('proto', PROTO_MSG);
          tail = t.slice(-160);
        }
        if (!first) fail(e, $t('fichier vide')); else if (json && first !== '{' && first !== '[') fail(e, first === '<' ? $t('page web à la place des données') : $t('contenu inattendu')); else { R.n++; R.ok++; }
      } catch (err) { rd.cancel().catch(() => { /* déjà fini */ }); if (err && err.guard) throw err; fail(e, why(err)); }
    }
    return R;
  }
  // Aucun fichier lisible : l'archive entière est refusée, avec la raison et ce qu'il faut faire
  const deadZip = (z, R) => (R.enc === R.n ? $t("Archive protégée par un mot de passe : Miroir ne peut pas l'ouvrir. Décompresse-la avec ce mot de passe, refais un ZIP sans mot de passe, puis importe-le.") : z.single ? $t`Fichier illisible : ${R.why}. Rien n'en a été importé.`
    : $t`Archive abîmée : ${R.n > 1 ? $t`aucun de ses ${R.n} fichiers de données n'est lisible` : $t('son fichier de données est illisible')} (${R.why}). Retélécharge-la, puis importe-la sans l'ouvrir. Rien n'en a été importé.`);
  // Début d'un fichier (pour reconnaître un JSON ou un CSV choisi seul), sans le lire en entier
  // Un .txt réenregistré par un éditeur peut être en UTF-16 : ses deux premiers octets le disent
  async function peekText(file, n) {
    const b = new Uint8Array(await file.slice(0, n || 65536).arrayBuffer()), wide = /\.txt$/i.test(file.name || '') && (b[0] === 255 && b[1] === 254 ? 'utf-16le' : b[0] === 254 && b[1] === 255 ? 'utf-16be' : '');
    return (wide ? new TextDecoder(wide) : UTF8).decode(b);
  }

  /* ---------- Lecture en flux d'une liste JSON (5.0) ----------
   * Un historique de 50 Mo ([ {…}, {…}, … ]) est lu morceau par morceau : chaque élément est découpé à la volée
   * (profondeur, chaînes, échappements), décodé seul, puis remis par paquets. Ni le texte entier ni l'arbre complet
   * ne sont gardés : la mémoire reste celle d'un paquet. Un fichier qui n'est pas une liste ({ … }) est lu d'un bloc. */
  async function jsonItems(stream, onBatch, batch) {
    batch = batch || 2000;
    const reader = stream.pipeThrough(new TextDecoderStream('utf-8')).getReader();
    let mode = 0; // 0 : début, 1 : liste, 2 : objet entier
    let depth = 0, inStr = false, escp = false, start = -1, buf = '', items = [], total = 0, whole = '';
    const R = { first: null, root: false, closed: false, bad: 0 }, one = t => { try { items.push(JSON.parse(t)); } catch (_) { R.bad++; } }; // un élément abîmé n'arrête pas les suivants
    const flush = async () => { if (items.length) { const b = items; items = []; total += b.length; await onBatch(b); } };
    for (;;) {
      const { value, done } = await chunk(reader);
      if (done) break;
      if (mode === 2) { whole += value; continue; }
      let s = buf ? buf + value : value, i = buf ? buf.length : 0;
      if (mode === 0) {
        const t = s.replace(/^\uFEFF/, '').trimStart();
        if (!t) { buf = ''; continue; }
        R.first = t[0];
        if (t[0] !== '[') { mode = 2; whole = t; continue; }
        s = t; i = 1; depth = 1; mode = 1; R.root = true;
      }
      const L = s.length;
      for (; i < L; i++) {
        const c = s.charCodeAt(i);
        if (inStr) {
          if (escp) escp = false;
          else if (c === 92) escp = true; // \
          else if (c === 34) inStr = false; // "
          continue;
        }
        if (c === 34) { inStr = true; if (depth === 1 && start < 0) start = i; continue; }
        if (c === 123 || c === 91) { if (depth === 1 && start < 0) start = i; depth++; continue; } // { [
        if (c === 125 || c === 93) { // } ]
          depth--;
          if (depth === 1 && start >= 0) { one(s.slice(start, i + 1)); start = -1; if (items.length >= batch) await flush(); }
          else if (depth === 0) { if (start >= 0) { one(s.slice(start, i).trim()); start = -1; } R.closed = true; }
          continue;
        }
        if (depth === 1) {
          if (c === 44) { if (start >= 0) { one(s.slice(start, i).trim()); start = -1; } } // , après une valeur simple
          else if (start < 0 && c > 32) start = i;
        }
      }
      if (start >= 0) { buf = s.slice(start); start = 0; } else buf = '';
    }
    if (mode === 2 && R.first === '{') { const j = JSON.parse(whole); R.root = R.closed = true; for (const it of recordsOf(j)) items.push(it); }
    await flush();
    streamEnd(R);
    return total;
  }

  /* ---------- Lecture en flux d'un objet de listes JSON (5.1) ----------
   * { "clé": [ {…}, {…} ], "autre": [ … ], "réglage": {…} } : chaque élément des listes est remis avec sa clé ([clé, élément]),
   * par paquets, sans garder le texte entier ni l'arbre complet (historique Snapchat de plusieurs dizaines de Mo, rangé
   * par conversation). Une valeur qui n'est pas une liste est remise entière : [clé, valeur, true]. Une liste au premier
   * niveau ([…]) est lue élément par élément, avec une clé vide. Chaînes, échappements et crochets dans les textes : sans effet. */
  async function jsonGroups(stream, onBatch, batch) {
    batch = batch || 2000;
    const reader = stream.pipeThrough(new TextDecoderStream('utf-8')).getReader();
    // top : 0 début, 1 objet, 2 liste ; ph (dans l'objet, profondeur 1) : key, colon, value, whole, wstr, wprim
    let top = 0, depth = 0, inStr = false, escp = false, ph = 'key', key = '', inArr = false, arrD = 0;
    let kS = -1, eS = -1, wS = -1, buf = '', items = [], total = 0, done = false;
    const flush = async () => { if (items.length) { const b = items; items = []; total += b.length; await onBatch(b); } };
    const R = { first: null, root: false, closed: false, bad: 0 }, one = (t, w) => { try { const v = JSON.parse(t); items.push(w ? [key, v, true] : [key, v]); } catch (_) { R.bad++; } }; // un élément abîmé n'arrête pas les suivants
    const elem = (s, a, b) => one(s.slice(a, b).trim());
    for (;;) {
      const { value, done: end } = await chunk(reader);
      if (end || done) break;
      let s = buf ? buf + value : value, i = buf.length;
      if (!top) {
        const t = s.replace(/^\uFEFF/, '').trimStart();
        if (!t) { buf = ''; continue; }
        R.first = t[0]; R.root = t[0] === '{' || t[0] === '[';
        s = t; i = 1;
        if (t[0] === '{') { top = 1; depth = 1; ph = 'key'; }
        else if (t[0] === '[') { top = 2; depth = 1; inArr = true; arrD = 1; key = ''; }
        else { done = true; break; } // ni objet ni liste : rien à lire ici
      }
      const L = s.length;
      for (; i < L; i++) {
        const c = s.charCodeAt(i);
        if (inStr) {
          if (escp) escp = false;
          else if (c === 92) escp = true;
          else if (c === 34) {
            inStr = false;
            if (top === 1 && depth === 1 && !inArr) {
              if (ph === 'key' && kS >= 0) { try { key = JSON.parse(s.slice(kS, i + 1)); } catch (_) { key = ''; R.bad++; } kS = -1; ph = 'colon'; }
              else if (ph === 'wstr') { one(s.slice(wS, i + 1), true); wS = -1; ph = 'key'; }
            }
          }
          continue;
        }
        if (inArr) {
          if (eS < 0) {
            if (depth !== arrD) continue;
            if (c === 93) { depth--; inArr = false; if (top === 2) { done = true; break; } ph = 'key'; continue; } // ]
            if (c === 123 || c === 91) { eS = i; depth++; continue; } // { [
            if (c === 34) { eS = i; inStr = true; continue; }
            if (c > 32 && c !== 44) eS = i; // nombre, true, false, null
            continue;
          }
          if (c === 34) { inStr = true; continue; }
          if (c === 123 || c === 91) { depth++; continue; }
          if (c === 125 || c === 93) {
            if (depth > arrD) { depth--; if (depth === arrD) { elem(s, eS, i + 1); eS = -1; if (items.length >= batch) await flush(); } continue; }
            // ] juste après une valeur simple : fin de l'élément, puis de la liste
            elem(s, eS, i); eS = -1;
            depth--; inArr = false; if (top === 2) { done = true; break; } ph = 'key';
            continue;
          }
          if (c === 44 && depth === arrD) { elem(s, eS, i); eS = -1; if (items.length >= batch) await flush(); }
          continue;
        }
        if (top !== 1) continue;
        if (ph === 'whole') {
          if (c === 34) inStr = true;
          else if (c === 123 || c === 91) depth++;
          else if (c === 125 || c === 93) { depth--; if (depth === 1) { one(s.slice(wS, i + 1), true); wS = -1; ph = 'key'; } }
          continue;
        }
        if (ph === 'wprim') {
          if (c === 44 || c === 125) { one(s.slice(wS, i).trim(), true); wS = -1; ph = 'key'; if (c === 125) { done = true; break; } }
          continue;
        }
        if (c <= 32) continue;
        if (ph === 'key') {
          if (c === 34) { kS = i; inStr = true; }
          else if (c === 125) { done = true; break; } // fin de l'objet
          else if (c !== 44) R.odd = true;
          continue;
        }
        if (ph === 'colon') { if (c === 58) ph = 'value'; else R.odd = true; continue; }
        if (ph === 'value') {
          if (c === 91) { inArr = true; arrD = 2; depth = 2; }
          else if (c === 123) { wS = i; depth = 2; ph = 'whole'; }
          else if (c === 34) { wS = i; inStr = true; ph = 'wstr'; }
          else { wS = i; ph = 'wprim'; }
        }
      }
      if (done) break;
      // Seul le début de ce qui n'est pas encore lu est gardé (élément, clé ou valeur en cours)
      const keep = Math.min(...[eS, kS, wS].map(x => (x < 0 ? Infinity : x)));
      if (keep === Infinity) buf = '';
      else { buf = s.slice(keep); if (eS >= 0) eS -= keep; if (kS >= 0) kS -= keep; if (wS >= 0) wS -= keep; }
      if (items.length >= batch) await flush();
    }
    reader.cancel().catch(() => { /* déjà fini */ });
    await flush();
    R.closed = done; streamEnd(R);
    return total;
  }

  /* ---------- Lecture en flux d'un objet JSON imbriqué (5.2) ----------
   * L'export TikTok est un seul gros objet (user_data_tiktok.json, parfois plus de 100 Mo) dont les listes sont rangées à
   * plusieurs niveaux (« Your Activity › Watch History › VideoList »). Le texte est parcouru morceau par morceau en suivant
   * le chemin des clés : chaque élément d'une liste est décodé seul et remis [chemin de la liste, élément, 'e'] ; une valeur
   * simple d'un objet est remise [chemin jusqu'à sa clé, valeur, 's']. À l'ouverture de chaque objet ('o') ou liste ('a'),
   * want(chemin, genre) décide : 0 tout ignorer dedans (rien n'est décodé), 1 parcourir, 2 parcourir en remettant aussi les
   * valeurs simples dont want(chemin de la clé, 's') veut (les autres ne sont jamais décodées). Un null, une liste vide ou une section absente ne remettent rien. Seul le jeton en cours est gardé en
   * mémoire ; chaînes, échappements, crochets et accolades dans les textes sont sans effet.
   * fix (5.3) : réparation du texte brut de chaque jeton avant décodage (fixMoji pour les exports Meta). Un jeton est toujours
   * complet : une lettre accentuée n'est jamais coupée en deux par le découpage du fichier.
   * Les trois lecteurs en flux finissent de la même façon (streamEnd, 5.4.1) : fichier vide, coupé, ou avec des éléments
   * abîmés → une erreur, une fois remis tout ce qui a pu être lu. */
  async function jsonDeep(stream, onBatch, want, batch, fix) {
    batch = batch || 2000;
    want = want || (() => 2);
    const R = { first: null, root: false, closed: false, bad: 0 }, BAD = {}; // un jeton abîmé n'arrête pas les suivants : il est compté
    const parse = x => { try { return JSON.parse(fix ? fix(x) : x); } catch (_) { R.bad++; return BAD; } };
    const reader = stream.pipeThrough(new TextDecoderStream('utf-8')).getReader();
    // Cadres ouverts : a (liste ?), p (chemin), k (clé en cours), ph (objet : 0 clé, 1 deux-points, 2 valeur), m (0 ignoré, 1, 2)
    const st = [];
    // Jeton en cours : cS (début), cT ('c' composé, 's' chaîne, 'p' nombre, vrai, faux, null), cU ('k' clé, 'v' valeur, 'e' élément)
    let cS = -1, cT = '', cU = '', cD = 0, inStr = false, escp = false;
    let buf = '', items = [], total = 0, started = false, done = false;
    const flush = async () => { if (items.length) { const b = items; items = []; total += b.length; await onBatch(b); } };
    const take = (s, e) => {
      const f = st[st.length - 1], a = cS;
      cS = -1;
      if (cU === 'k') { const k = parse(s.slice(a, e)); f.k = k === BAD ? '' : k; f.ph = 1; return; }
      if (cU === 'e') { if (f.m) { const v = parse(s.slice(a, e).trim()); if (v !== BAD) items.push([f.p, v, 'e']); } return; }
      f.ph = 0;
      // Valeur simple : décodée seulement si sa clé est voulue (want(chemin, 's')) ; les autres ne sont jamais lues
      if (f.m === 2) { const p = f.p.concat(f.k); if (want(p, 's')) { const v = parse(s.slice(a, e).trim()); if (v !== BAD) items.push([p, v, 's']); } }
    };
    const pop = () => { st.pop(); if (!st.length) done = true; };
    for (;;) {
      const { value, done: fin } = await chunk(reader);
      if (fin) break;
      let s = buf ? buf + value : value, i = buf.length;
      if (!started) {
        const t = s.replace(/^\uFEFF/, '').trimStart();
        if (!t) { buf = ''; continue; }
        s = t; i = 0; started = true; R.first = t[0]; R.root = t[0] === '{' || t[0] === '[';
      }
      const L = s.length;
      for (; i < L; i++) {
        const c = s.charCodeAt(i);
        if (cS >= 0) {
          if (cT === 's') { if (escp) escp = false; else if (c === 92) escp = true; else if (c === 34) take(s, i + 1); continue; }
          if (cT === 'c') {
            if (inStr) { if (escp) escp = false; else if (c === 92) escp = true; else if (c === 34) inStr = false; continue; }
            if (c === 34) inStr = true;
            else if (c === 123 || c === 91) cD++;
            else if ((c === 125 || c === 93) && --cD === 0) take(s, i + 1);
            continue;
          }
          // Nombre, true, false, null : fini au premier séparateur, qui est ensuite lu normalement
          if (c !== 44 && c !== 125 && c !== 93 && c > 32) continue;
          take(s, i);
        }
        if (c <= 32) continue;
        const f = st[st.length - 1];
        if (!f) {
          if (c === 123 || c === 91) { const a = c === 91; st.push({ a, p: [], k: null, ph: 0, m: want([], a ? 'a' : 'o') }); continue; }
          done = true; break; // ni objet ni liste : rien à lire
        }
        if (f.a) {
          if (c === 44) continue;
          if (c === 93) { pop(); if (done) break; continue; }
          cS = i; cU = 'e';
          if (c === 123 || c === 91) { cT = 'c'; cD = 1; inStr = false; escp = false; } else if (c === 34) { cT = 's'; escp = false; } else cT = 'p';
          continue;
        }
        if (f.ph === 0) {
          if (c === 125) { pop(); if (done) break; continue; }
          if (c === 34) { cS = i; cT = 's'; cU = 'k'; escp = false; } else if (c !== 44) R.odd = true;
          continue;
        }
        if (f.ph === 1) { if (c === 58) f.ph = 2; else R.odd = true; continue; }
        if (c === 123 || c === 91) {
          const a = c === 91, p = f.p.concat(f.k);
          f.ph = 0;
          st.push({ a, p, k: null, ph: 0, m: f.m ? want(p, a ? 'a' : 'o') : 0 });
          continue;
        }
        cS = i; cU = 'v';
        if (c === 34) { cT = 's'; escp = false; } else cT = 'p';
      }
      if (done) break;
      if (cS >= 0) { buf = s.slice(cS); cS = 0; } else buf = '';
      if (items.length >= batch) await flush();
    }
    reader.cancel().catch(() => { /* déjà fini */ });
    await flush();
    R.closed = done; streamEnd(R);
    return total;
  }

  /* ---------- Tableaux CSV (5.0) ----------
   * Guillemets, guillemets doublés, retours à la ligne dans un champ, marque BOM ; séparateur deviné sur la 1re ligne
   * (virgule, point-virgule ou tabulation). Plusieurs tableaux séparés par une ligne vide (anciens exports Google) : csvTables. */
  function parseCSV(text) {
    text = String(text || '').replace(/^\uFEFF/, '');
    const first = text.slice(0, Math.max(0, text.search(/\r?\n/)) || text.length).replace(/"[^"]*"/g, '');
    const cnt = ch => first.split(ch).length - 1;
    const sep = cnt(';') > cnt(',') && cnt(';') >= cnt('\t') ? ';' : cnt('\t') > cnt(',') ? '\t' : ',';
    const rows = [];
    let row = [], f = '', q = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (q) {
        if (c === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; }
        else f += c;
      } else if (c === '"' && f === '') q = true;
      else if (c === sep) { row.push(f); f = ''; }
      else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(f); rows.push(row); row = []; f = ''; }
      else f += c;
    }
    if (f !== '' || row.length) { row.push(f); rows.push(row); }
    return rows;
  }
  function csvTables(text) {
    const out = [];
    let cur = null;
    for (const r of parseCSV(text)) {
      if (r.length === 1 && !r[0].trim()) { cur = null; continue; }
      if (!cur) { cur = { head: r.map(h => h.trim()), rows: [] }; out.push(cur); } else cur.rows.push(r);
    }
    return out;
  }

  /* ---------- Lecture en flux d'un tableau CSV (5.5) ----------
   * Un historique de 8 Mo et 40 000 lignes (Netflix) est lu morceau par morceau, selon la RFC 4180 : guillemets, guillemets doublés, virgules
   * et retours à la ligne dans un champ, marque BOM, fins de ligne de Windows ; séparateur deviné sur la ligne de titres. Un fichier abîmé
   * rend tout ce qui est lisible : une ligne qui n'a pas le bon nombre de champs est écartée et comptée, et un guillemet jamais refermé ne
   * coûte que sa propre ligne, pas la suite du fichier. o.head(titres) dit si les colonnes conviennent ; onBatch reçoit chaque paquet de
   * lignes et les titres. Comme les lecteurs JSON : tout ce qui était lisible est remis, puis ce qui manque est dit (streamEnd).
   * o.end(ligne, fini) : si le texte ne finit pas par un retour à la ligne, sa dernière ligne a peut-être été coupée au milieu de sa dernière
   * case. Elle est remise à part, et c'est au module de juger ; fini : le texte se termine bien par un retour à la ligne. */
  const CSV_LINES = 20, CSV_MAX = 5e6; // retours à la ligne admis dans un champ ; longueur au-delà de laquelle une ligne sans fin est lâchée
  /* Lettres d'un tableau : UTF-8, ou le jeu de Windows quand un tableur a réenregistré le fichier (il n'a alors aucune lettre accentuée
     valable en UTF-8). Une lettre coupée en deux par le découpage du fichier attend le morceau suivant. */
  function csvDecoder() {
    const strict = new TextDecoder('utf-8', { fatal: true });
    let loose = null, accents = false, rest = new Uint8Array(0);
    return (b, end) => {
      if (rest.length) { const j = new Uint8Array(rest.length + b.length); j.set(rest); j.set(b, rest.length); b = j; }
      let n = b.length;
      if (!end) for (let k = 1; k <= 3 && k <= b.length; k++) { const c = b[b.length - k]; if (c < 0x80) break; if (c >= 0xc0) { if ((c >= 0xf0 ? 4 : c >= 0xe0 ? 3 : 2) > k) n -= k; break; } }
      rest = b.slice(n); b = b.subarray(0, n);
      if (!loose) {
        try { const t = strict.decode(b); accents = accents || /[^\u0000-\u007f\ufeff]/.test(t); return t; }
        catch (_) { loose = new TextDecoder(accents || /[^\u0000-\u007f\ufffd\ufeff]/.test(UTF8.decode(b)) ? 'utf-8' : 'windows-1252'); }
      }
      return loose.decode(b);
    };
  }
  async function csvRows(stream, onBatch, o) {
    const batch = (o && o.batch) || 2000, reader = stream.getReader(), text = csvDecoder(), NONE = new Uint8Array(0);
    const R = { first: null, root: false, closed: true, bad: 0, n: 0 };
    let buf = '', head = null, twin = '', sep = 44, rows = [], F = [], stray = false, lines = 0, skip = false, open = false, loose = null, nl = false, wait = 0;
    const flush = async () => { if (rows.length) { const b = rows; rows = []; R.n += b.length; await onBatch(b, head); } };
    // Une ligne du tableau à partir de i, champs rangés dans F. Rend l'indice de la suivante ; -1 : il manque la fin ; -2 : guillemet jamais refermé
    const record = (s, i, eof) => {
      const L = s.length;
      F = []; stray = false; lines = 0; open = false;
      for (;;) {
        const bare = s.charCodeAt(i) !== 34;
        let v = '';
        if (!bare) {
          let from = i + 1, nl = s.indexOf('\n', from);
          for (;;) {
            const q = s.indexOf('"', from), to = q < 0 ? L : q;
            while (nl >= 0 && nl < to) { if (++lines > CSV_LINES) return -2; nl = s.indexOf('\n', nl + 1); }
            if (q < 0 || (q + 1 >= L && !eof)) return -1;
            if (s.charCodeAt(q + 1) === 34) { v += s.slice(from, q + 1); from = q + 2; continue; }
            let j = q + 1; while (s.charCodeAt(j) === 32) j++;
            const c = j < L ? s.charCodeAt(j) : 10;
            v += s.slice(from, q);
            if (c === sep || c === 10 || c === 13) { i = j; break; }
            v += '"'; stray = true; from = q + 1; // guillemet oublié au milieu d'un texte : gardé tel quel
          }
        } else {
          let j = i;
          for (; j < L; j++) { const c = s.charCodeAt(j); if (c === sep || c === 10 || c === 13) break; }
          if (j >= L && !eof) return -1;
          v = s.slice(i, j); i = j;
        }
        F.push(v);
        if (i >= L) { open = bare; return eof ? L : -1; }
        const c = s.charCodeAt(i);
        if (c === sep) { if (++i >= L) { if (!eof) return -1; F.push(''); open = true; return L; } continue; }
        if (c === 13) { if (i + 1 >= L && !eof) return -1; if (s.charCodeAt(i + 1) === 10) i++; }
        return i + 1;
      }
    };
    const blank = () => F.length === 1 && !F[0].trim(), title = () => F.map(h => h.trim());
    try {
      for (let eof = false; !eof;) {
        const { value, done } = await chunk(reader);
        eof = done;
        const more = text(done ? NONE : value, done);
        if (more) nl = /[\r\n]$/.test(more);
        if (!eof && buf.length + more.length < wait) { buf += more; continue; }
        let s = buf + more, i = 0;
        wait = 0;
        if (R.first == null) {
          s = s.replace(/^\uFEFF/, '');
          const t = s.trimStart(); if (t) R.first = t[0];
          if (R.first === '<') break;
        }
        while (i < s.length) {
          if (skip) { const k = s.indexOf('\n', i); if (k < 0) { i = s.length; break; } i = k + 1; skip = false; continue; }
          if (!head) { // ligne de titres : elle doit être là en entier pour choisir le séparateur
            const k = s.indexOf('\n', i); if (k < 0 && !eof && s.length < CSV_MAX) break;
            const first = s.slice(i, k < 0 ? s.length : k).replace(/"[^"]*"/g, ''), cnt = ch => first.split(ch).length - 1;
            sep = cnt(';') > cnt(',') && cnt(';') >= cnt('\t') ? 59 : cnt('\t') > cnt(',') ? 9 : 44;
          }
          const j = record(s, i, eof);
          if (!head) {
            if (j < 0) { eof = true; break; }
            i = j; if (blank()) continue;
            head = title(); twin = head.join('\u0001');
            if (o && o.head && !o.head(head)) { head = null; eof = true; break; }
            R.root = true; continue;
          }
          if (j === -1 && !eof) {
            if (s.length - i > CSV_MAX) { R.bad++; skip = true; continue; }
            wait = Math.min(2 * (s.length - i), CSV_MAX + 1); break; // ligne interminable : relue quand elle a doublé, pas à chaque morceau
          }
          if (j >= 0 && F.length === head.length && !(stray && lines)) {
            i = j;
            if (F[0].trim() === head[0] && title().join('\u0001') === twin) continue; // titres répétés : deux copies collées bout à bout
            if (open && o && o.end) { loose = F; continue; }
            rows.push(F); if (rows.length >= batch) await flush();
            continue;
          }
          if (j >= 0 && blank()) { i = j; continue; }
          // Ligne abîmée : seule sa première ligne écrite est perdue, la lecture reprend juste après. Au bout du fichier, c'est la fin qui manque
          const k = s.indexOf('\n', i);
          if (k < 0 && (j < 0 || F.length < head.length)) R.closed = false; else R.bad++;
          i = j >= 0 && !lines ? j : k < 0 ? s.length : k + 1;
        }
        buf = eof ? '' : s.slice(i);
      }
    } finally { reader.cancel().catch(() => { /* déjà fini */ }); }
    await flush();
    if (o && o.end) o.end(loose, nl);
    streamEnd(R, [$t('une ligne abîmée ignorée'), $t('lignes abîmées ignorées')]);
    return R;
  }
  /* Somme de contrôle du ZIP (CRC-32). Un JSON abîmé se voit à la lecture ; un tableau, lui, resterait lisible avec des titres ou des dates
     faux. Un tableau dont la somme ne correspond pas est donc refusé, au lieu de rendre des lignes inventées. */
  const CRC_T = new Int32Array(256).map((_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n; });
  function checked(stream, e) {
    if (e.method === SINGLE || !e.crc) return stream;
    let c = -1;
    return stream.pipeThrough(new TransformStream({
      transform(ch, k) { for (let i = 0; i < ch.length; i++) c = CRC_T[(c ^ ch[i]) & 255] ^ (c >>> 8); k.enqueue(ch); },
      flush(k) { if ((c ^ -1) >>> 0 !== e.crc) k.error(readErr(null)); },
    }));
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
    const t = v > 1e12 ? Math.round(v / 1000) : v;
    return t < lastTs() ? t : 0; // date impossible (abîmée, piégée ou dans l'avenir) : élément gardé, sans date
  }
  const NOT_PROFILE = new Set(['p', 'reel', 'reels', 'stories', 'explore', 'tv', 'direct', 'accounts']);
  function fromHref(h) {
    const m = typeof h === 'string' && h.match(/instagram\.com\/(?:_u\/)?([A-Za-z0-9._]{1,30})\/?(?:[?#]|$)/);
    return m && !NOT_PROFILE.has(m[1]) ? m[1] : null;
  }
  // Identifiant court d'une publication : stable même si Instagram change les paramètres de l'adresse
  function shortcode(h) { const m = typeof h === 'string' && h.match(/\/(?:p|reel|reels|tv)\/([A-Za-z0-9_-]{4,})/); return m ? m[1] : ''; }
  const norm = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
  // Texte de recherche : minuscules, sans accents ni cédille (é → e, ç → c), ligatures dépliées (œ → oe), apostrophes unifiées
  const LIG = { 'œ': 'oe', 'æ': 'ae', 'ß': 'ss', 'ﬁ': 'fi', 'ﬂ': 'fl' };
  const normText = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[œæßﬁﬂ]/g, c => LIG[c]).replace(/[’`ʼ]/g, "'").replace(/\s+/g, ' ');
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
  // Listes de relations rangées sans l'emballage « relationships_… » dans les exports récents : reconnues par leur nom de fichier
  const REL_FILES = [
    [/^close_friends$/, 'close'], [/^blocked_profiles$/, 'blocked'], [/^restricted_profiles$/, 'restricted'],
    [/^pending_follow_requests$/, 'req_sent'], [/^recent_follow_requests$/, 'req_recent'], [/^follow_requests_you.ve_received$/, 'req_received'],
    [/^hide_story_from$/, 'hide_story'], [/^recently_unfollowed_profiles$/, 'unfollowed'], [/^removed_suggestions$/, 'dismissed'],
    [/^profiles_you.ve_favorited$/, 'favorites'], [/^following_hashtags$/, 'hashtags'],
  ];
  const relFileCat = base => { for (const [re, c] of REL_FILES) if (re.test(base)) return c; return null; };
  function relLists(json, base) {
    const out = [];
    if (Array.isArray(json)) {
      if (/^followers(_\d+)?$/.test(base)) out.push(['followers', json]);
      else if (/^following(_\d+)?$/.test(base)) out.push(['following', json]);
    } else if (json && typeof json === 'object') {
      for (const k of Object.keys(json)) if (k.startsWith('relationships_') && Array.isArray(json[k])) out.push([REL_KEYS[k] || k.slice(14), json[k]]);
    }
    if (!out.length) { const c = relFileCat(base); if (c) { const recs = recordsOf(json); if (recs.length) out.push([c, recs]); } }
    return out;
  }
  function relItem(it) {
    if (!it || typeof it !== 'object') return null;
    const s = (it.string_list_data || [])[0] || {};
    // Lecture V2 d'abord (mêmes résultats qu'avant), puis libellés et liens des formats récents
    const u = (looksUser(s.value) ? s.value : looksUser(it.title) ? it.title : fromHref(s.href)) || ownerOf(it, 'rel');
    return u ? { u, ts: normTs(s.timestamp) || normTs(it.timestamp) || tsOf(it) } : null;
  }
  const ACT_FILES = [
    [/^liked_posts$/, 'like'], [/^liked_comments$/, 'like_c'],
    [/^(post_comments(_\d+)?|reels_comments|comments)$/, 'comment'],
    [/^story_likes$/, 'story_like'],
    [/^(polls|quizzes|emoji_sliders|questions|countdowns|emoji_story_reactions|story_reactions|quick_reactions|story_reaction_sticker_reactions)$/, 'story'],
    [/^hype$/, 'comment'],
    [/^saved_posts$/, 'saved'],
    [/^(posts_viewed|videos_watched)$/, 'view'],
  ];
  const actKind = base => { for (const [re, k] of ACT_FILES) if (re.test(base)) return k; return null; };
  const OWNER_K = /owner|propri|author|auteur|user ?name|nom d.?utilisateur|account|compte/i;
  const USERNAME_L = /user ?name|nom d.?utilisateur|pseudo/i;
  // Recherche du pseudo telle que la V2 la faisait. Gardée pour une seule raison : savoir quels éléments
  // la V2 lisait déjà, afin que leurs empreintes restent identiques (réimport sans doublon).
  function ownerOfV2(r, kind) {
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

  /* Lecteur unique des éléments Meta : chaque valeur avec le chemin de ses libellés (« Propriétaire › Nom de profil »),
     quelle que soit la profondeur. Trois formes de libellés existent : { label, value | dict | vec | timestamp_value },
     les blocs { title, dict } sans « label » (Propriétaire, Hashtags, Partenaire de marque…) et les clés de string_map_data. */
  function lvPairs(r) {
    const out = [];
    const add = (path, v, h) => {
      if (v === undefined || v === null || v === '') { if (!h) return; v = h; }
      const href = typeof h === 'string' && h ? h : typeof v === 'string' && /^https?:\/\//i.test(v) ? v : '';
      out.push({ path, k: path.join(' › '), v, h: href });
    };
    (function walk(o, path, depth) {
      if (o == null || depth > 14) return;
      if (Array.isArray(o)) { for (const x of o) walk(x, path, depth + 1); return; }
      if (typeof o !== 'object') { add(path, o); return; }
      if (typeof o.label === 'string' && ('value' in o || 'dict' in o || 'vec' in o || 'href' in o || 'timestamp_value' in o)) {
        const p = o.label ? path.concat(o.label) : path;
        if (o.value !== undefined || o.href) add(p, o.value, o.href);
        if (o.timestamp_value !== undefined) add(p, o.timestamp_value);
        if (o.dict) walk(o.dict, p, depth + 1);
        if (o.vec) walk(o.vec, p, depth + 1);
        return;
      }
      // Bloc nommé par « title » (pas de « label ») : le titre devient un élément du chemin
      if (!('label' in o) && typeof o.title === 'string' && (Array.isArray(o.dict) || Array.isArray(o.vec))) {
        const p = o.title ? path.concat(o.title) : path;
        if (o.dict) walk(o.dict, p, depth + 1);
        if (o.vec) walk(o.vec, p, depth + 1);
        return;
      }
      for (const k in o) {
        const v = o[k];
        if (k === 'string_map_data' && v && typeof v === 'object') {
          for (const kk in v) {
            const e = v[kk];
            if (!e || typeof e !== 'object') continue;
            const p = path.concat(kk);
            if (e.value !== undefined && e.value !== '') add(p, e.value, e.href); else if (e.href) add(p, e.href, e.href);
            if (e.timestamp) add(p.concat('timestamp'), e.timestamp);
          }
        } else if (k === 'string_list_data' && Array.isArray(v)) {
          for (const e of v) {
            if (!e || typeof e !== 'object') continue;
            if (e.value !== undefined && e.value !== '') add(path.concat('value'), e.value, e.href); else if (e.href) add(path.concat('href'), e.href, e.href);
            if (e.timestamp) add(path.concat('timestamp'), e.timestamp);
          }
        } else if (k === 'label_values' || k === 'dict' || k === 'vec') walk(v, path, depth + 1);
        else if (k === 'media_list_data' || k === 'media_map_data' || k === 'media' || k === 'fbid') continue;
        else if (v && typeof v === 'object') walk(v, path.concat(k), depth + 1);
        else add(path.concat(k), v);
      }
    })(r, [], 0);
    return out;
  }

  // Pseudo tiré d'un lien : profil, /_u/pseudo, /stories/pseudo/…, /pseudo/reel/… ou /pseudo/p/…
  const NOT_USER = new Set([...NOT_PROFILE, 'highlights', 'audio', 'music', 'about', 'legal', 'privacy', 'web', 'ar', 'challenge',
    'emails', 'developer', 'oauth', 'sessions', 'lite', 'locations', 'tags', 'help', 'invites', 'popular', 'channel', 'shop',
    'shopping', 'guide', 'guides', 'live', 'create', 'notifications', 'settings', 'u']);
  function userFromUrl(h) {
    if (typeof h !== 'string') return null;
    const m = h.match(/^https?:\/\/(?:www\.|m\.)?instagram\.com\/([^?#]*)/i);
    if (!m) return null;
    const seg = m[1].split('/').filter(Boolean);
    let u = null;
    if (seg[0] === '_u' || seg[0] === 'stories') u = seg[1];
    else if (seg.length === 1 || /^(p|reel|reels|tv)$/.test(seg[1] || '')) u = seg[0];
    return u && !NOT_USER.has(u.toLowerCase()) && looksUser(u) ? u : null;
  }
  const cleanUser = v => { if (typeof v !== 'string') return null; const s = v.trim().replace(/^@/, ''); return looksUser(s) ? s : null; };
  const OWNER_SEG = /owner|propri|author|auteur|cr[ée]at|account|compte/i;
  // Libellé d'un pseudo. « Nom de profil » est celui des exports récents en français.
  const USER_SEG = /user ?name|nom d.?utilisateur|nom de profil|profile ?name|pseudo|identifiant/i;
  // Nom affiché : jamais pris pour un pseudo, même s'il ressemble à un mot
  const NAME_SEG = /^(nom|name|nom complet|full name|nom affich[ée])$/i;
  // Blocs qui parlent d'autres comptes que l'auteur : partenaire de marque, personnes identifiées, hashtags, mentions
  const OTHER_SEG = /partenaire|partner|collab|identifi[ée]|tagged|mention|hashtag|co-?auteur|coauthor/i;
  function ownerOf(r, kind) {
    if (!r || typeof r !== 'object') return null;
    // Dans les réponses aux stories (sondage, question…), « value » est la réponse, jamais un pseudo
    const story = kind === 'story' || kind === 'story_like';
    const pairs = lvPairs(r);
    const last = p => p.path[p.path.length - 1] || '';
    const other = p => p.path.slice(0, -1).some(s => OTHER_SEG.test(s));
    // 5.1.2 : la recherche de la V2 lit « Username » partout ; dans un export en anglais, elle prenait ainsi le pseudo
    // du partenaire de marque (« Brand partner › Username »). Sa réponse n'est gardée que si elle ne vient pas d'un tel bloc.
    if (!story) {
      const v2 = ownerOfV2(r, kind);
      if (v2 && !(r.label_values && pairs.some(p => other(p) && cleanUser(p.v) === v2) && !pairs.some(p => !other(p) && cleanUser(p.v) === v2))) return v2;
    } else if (looksUser(r.title)) return r.title;
    const owned = p => p.path.slice(0, -1).some(s => OWNER_SEG.test(s)) || OWNER_SEG.test(last(p));
    // 1. Propriétaire › Nom de profil (ou Owner › Username)
    for (const p of pairs) if (owned(p) && !other(p) && USER_SEG.test(last(p))) { const u = cleanUser(p.v); if (u) return u; }
    // 2. Pseudo libellé ailleurs, hors blocs qui parlent d'autres comptes
    for (const p of pairs) if (!other(p) && USER_SEG.test(last(p))) { const u = cleanUser(p.v); if (u) return u; }
    // 3. Valeur ou lien de profil Instagram rangé sous le propriétaire (jamais son nom affiché)
    for (const p of pairs) if (owned(p) && !other(p) && !NAME_SEG.test(last(p))) { const u = (!/^url$/i.test(last(p)) && cleanUser(p.v)) || userFromUrl(p.h); if (u) return u; }
    // 4. Lien Instagram qui contient un pseudo (stories, /pseudo/reel/…)
    for (const p of pairs) if (!other(p)) { const u = userFromUrl(p.h); if (u) return u; }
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

  // Éléments d'un fichier. Meta écrit un fichier à élément unique sans liste autour ({ timestamp, media, label_values } directement) :
  // sans cette précaution, ses libellés seraient pris pour autant d'éléments.
  const isRecord = o => !!o && typeof o === 'object' && !Array.isArray(o) &&
    ('label_values' in o || 'string_map_data' in o || 'string_list_data' in o || ('media' in o && ('timestamp' in o || 'title' in o)));
  function recordsOf(json) {
    if (Array.isArray(json)) return json;
    if (isRecord(json)) return [json];
    return mainArrays(json).flat();
  }
  // Nombre réel d'éléments : certaines listes sont emballées dans un seul bloc (label_values › vec)
  function realCount(json, count) {
    const recs = recordsOf(json);
    if (recs.length === 1 && Array.isArray(recs[0].label_values)) {
      const lv = recs[0].label_values;
      if (lv.length && lv.length <= 4 && lv.every(x => x && typeof x === 'object' && Array.isArray(x.vec))) return lv.reduce((t, x) => t + x.vec.length, 0);
    }
    if (recs.length && recs.length !== count && recs.every(isRecord)) return recs.length;
    return count;
  }
  function firstRecord(json) {
    const recs = recordsOf(json);
    if (recs.length) return recs[0];
    return json && typeof json === 'object' && !Array.isArray(json) ? json : undefined;
  }
  // Date d'un journal : aussi dans les sous-blocs (timestamp_value, date du premier média), pour tes publications, stories…
  function tsOfEv(r) {
    const t = tsOf(r);
    if (t) return t;
    const m = Array.isArray(r.media) && r.media[0];
    if (m && typeof m === 'object') { const mt = normTs(m.creation_timestamp) || normTs(m.timestamp); if (mt) return mt; }
    for (const p of lvPairs(r)) if (/time|date|heure|cr[ée]ation/i.test(p.k)) { const v = normTs(p.v); if (v > 946684800 && v < 4102444800) return v; }
    return 0;
  }
  // Inventaire des libellés d'un fichier (sur un échantillon) : chemin du libellé, sur combien d'éléments, type de valeur.
  // Les chemins sont faits des libellés et clés de Meta ; les valeurs sont remplacées par leur type.
  function labelInventory(recs, max) {
    const m = new Map();
    const sample = recs.slice(0, max || 500);
    for (const r of sample) {
      if (!r || typeof r !== 'object') continue;
      const seen = new Set();
      for (const p of lvPairs(r)) {
        const key = p.path.map(s => labSeg(String(s), null)).map(s => (s.length > 60 ? s.slice(0, 57) + '…' : s)).join(' › ') || '(racine)';
        let e = m.get(key);
        if (!e) { e = { n: 0, t: new Set() }; m.set(key, e); }
        if (!seen.has(key)) { e.n++; seen.add(key); }
        if (e.t.size < 3) e.t.add(skelValue(p.v, String(p.path[p.path.length - 1] || '')));
      }
    }
    return { of: sample.length, total: recs.length, labs: [...m.entries()].sort((a, b) => b[1].n - a[1].n).slice(0, 40).map(([k, e]) => [k, e.n, [...e.t].join(' / ')]) };
  }

  /* Squelette anonymisé d'un élément : noms de champs, libellés de Meta et type de chaque valeur, jamais la valeur.
     Sert au rapport de lecture, et peut être copié pour signaler un format inconnu sans rien dévoiler. */
  // Plateformes dont le nom de domaine ne dit rien de toi ; tout autre domaine devient « lien externe »
  const PLATFORMS = ['instagram.com', 'cdninstagram.com', 'facebook.com', 'fb.com', 'fb.me', 'fb.watch', 'fbcdn.net', 'fbsbx.com', 'messenger.com',
    'meta.com', 'threads.net', 'threads.com', 'whatsapp.com', 'whatsapp.net', 'wa.me', 'giphy.com', 'tenor.com', 'youtube.com', 'youtu.be',
    'spotify.com', 'deezer.com', 'soundcloud.com', 'tiktok.com', 'twitter.com', 'x.com', 'google.com', 'apple.com', 'snapchat.com',
    'pinterest.com', 'linkedin.com', 'twitch.tv', 'netflix.com'];
  function platformOf(host) {
    const h = String(host || '').toLowerCase().replace(/^www\./, '').replace(/\.$/, '');
    for (const p of PLATFORMS) if (h === p || h.endsWith('.' + p)) return p;
    return null;
  }
  // Segments d'adresse Instagram qui ne sont pas des pseudos
  const IG_ROUTES = new Set([...NOT_USER, 's', 'graphql', 'api', 'ads', 'business', 'data', 'download', 'terms', 'about-us']);
  function linkKind(s) {
    const m = String(s).match(/^https?:\/\/(?:[^@/?#]*@)?([^/?#:]+)(?::\d+)?\/?([^?#]*)/i);
    if (!m) return 'lien';
    const pf = platformOf(m[1]), seg = m[2].split('/').filter(Boolean);
    if (pf !== 'instagram.com') return pf ? 'lien ' + pf : 'lien externe';
    if (!seg.length) return 'lien instagram.com';
    const s0 = seg[0].toLowerCase();
    if (/^(p|reel|reels|tv)$/.test(s0)) return `lien /${s0}/…`;
    if (s0 === 'stories') return 'lien /stories/<pseudo>/…';
    if (s0 === '_u') return 'lien /_u/<pseudo>';
    if (seg.length === 1) return IG_ROUTES.has(s0) ? `lien /${s0}` : 'lien de profil';
    if (/^(p|reel|reels|tv)$/i.test(seg[1])) return `lien /<pseudo>/${seg[1].toLowerCase()}/…`;
    return IG_ROUTES.has(s0) ? `lien /${s0}/…` : 'lien /<pseudo>/…';
  }
  // Description de lien enregistrée par une version précédente (« lien monsite.fr », « lien instagram.com/xxx/… »)
  function scrubLinkDesc(d) {
    let m = d.match(/^lien instagram\.com\/([^/]+)\/…$/);
    if (m) return IG_ROUTES.has(m[1]) ? `lien /${m[1]}/…` : 'lien /<pseudo>/…';
    m = d.match(/^lien (?!de profil$|externe$)([^\s/<>]+\.[^\s/<>]+)$/);
    if (m) { const pf = platformOf(m[1]); return pf ? 'lien ' + pf : 'lien externe'; }
    if (/^lien( |$)/.test(d) && /^lien( instagram\.com| externe| de profil| \/[a-z_]+(\/…)?| \/<pseudo>\/[a-z]+\/…| \/stories\/<pseudo>\/…| \/_u\/<pseudo>| \/<pseudo>\/…| [a-z0-9.-]+)?$/.test(d)) return d;
    return 'lien';
  }
  function skelValue(v, k) {
    if (v === null) return 'null';
    if (typeof v === 'boolean') return 'vrai/faux';
    if (typeof v === 'number') return /time|creation|date/i.test(k || '') || (v > 9e8 && v < 5e12) ? 'date' : 'nombre';
    if (typeof v === 'string') {
      if (!v) return '(vide)';
      if (/^https?:\/\//i.test(v)) return linkKind(v);
      if (/^\d{9,13}$/.test(v)) return 'date (texte)';
      if (/^(true|false|vrai|faux|oui|non)$/i.test(v)) return 'vrai/faux (texte)';
      if (/^@?[A-Za-z0-9._]{1,30}$/.test(v) && /[a-z]/i.test(v)) return v[0] === '@' ? 'texte (@pseudo ?)' : 'texte (un mot ou un pseudo)';
      return 'texte';
    }
    return typeof v;
  }

  /* Masquage des libellés qui sont en fait des données. Meta prend parfois un identifiant, ton nom ou un pseudo
     comme libellé (« Services partagés » de meta_account.json, par exemple) : le rapport ne doit jamais les montrer.
     Règles sans contexte (chiffres, @, adresses, pseudos, noms propres), plus les noms et pseudos connus de l'appli
     quand on les fournit (K = scrubKeys(...)). Appliqué à la création et, de nouveau, à l'affichage et à la copie,
     ce qui couvre les rapports enregistrés par les versions précédentes sans réimport. */
  const FIELD_WORDS = new Set((
    'nom noms prenom date dates heure heures adresse adresses url lien liens externe externes profil profils utilisateur utilisateurs identifiant identifiants ' +
    'compte comptes appareil appareils pays ville region langue langues service services partage partages partagee partagees statut type types valeur valeurs ' +
    'titre titres description proprietaire proprietaires partenaire partenaires marque marques hashtag hashtags media medias publication publications story ' +
    'stories reel reels commentaire commentaires message messages contact contacts email emails mail mails telephone numero numeros mot mots passe connexion ' +
    'connexions deconnexion session sessions cookie cookies ip navigateur navigateurs application applications appli version versions source sources cible ' +
    'categorie categories centre centres interet interets annonceur annonceurs publicite publicites pub pubs achat achats paiement paiements montant devise ' +
    'produit produits boutique boutiques commande commandes evenement evenements inscription creation modification suppression demande demandes abonne abonnes ' +
    'abonnement abonnements ami amis proche proches bloque bloques restreint restreints favori favoris recherche recherches historique activite activites ' +
    'parametre parametres confidentialite securite notification notifications position localisation lieu lieux latitude longitude duree nombre total oui non ' +
    'vrai faux actif active inactif prive privee public publique page pages groupe groupes meta facebook instagram threads messenger whatsapp avatar photo ' +
    'photos video videos audio son sons musique texte textes legende filtre filtres effet effets sticker autocollant sondage quiz question questions reponse ' +
    'reponses emoji emojis curseur mention mentions identification identifications collaboration collaborateur collaborateurs coauteur auteur auteurs createur ' +
    'createurs sponsorise contenu contenus sujet sujets cle code codes jeton raison motif resultat etat niveau score taille format largeur hauteur origine ' +
    'destination envoye envoyes recu recus lu lus ouvert ferme valide verifie confirme accepte refuse annule ajoute supprime modifie cree mis jour jours ' +
    'information informations personnelle personnelles donnees fichier fichiers telechargement export synchronise synchronises ancien ancienne nouveau ' +
    'nouvelle premier premiere dernier derniere debut fin mois annee semaine minute seconde vue vues vu aime aimes enregistre enregistrements partenariat ' +
    'espace espaces centre lie lies liee liees associe associes associee connecte connectes portefeuille carte cartes facturation abonnes disponible ' +
    'name names first last user username usernames profile account accounts id ids time timestamp address phone number link links external owner owners cookie ' +
    'device devices country city language service shared status value title description partner brand post posts comment comments contact password login ' +
    'logout browser app version source target category interest interests advertiser advertisers ad ads purchase payment amount currency product shop order ' +
    'event events signup created updated deleted request requests follower followers following friend friends close blocked restricted favorite favorites ' +
    'search history activity setting settings privacy security notification location place duration count yes no true false active private public group ' +
    'groups text caption filter effect poll answer slider tag tags collaborator author creator sponsored content topic topics key token reason result state ' +
    'level size width height origin sent received read open valid verified confirmed accepted declined cancelled added removed new old start end month day ' +
    'year week hour second view views like likes saved information personal data file download synced linked connected center accounts wallet card billing ' +
    'de du des la le les l d un une et ou a au aux en par pour sur avec sans dans ton ta tes votre vos ce cette ces qui que est of the and or in on for by to from with your ' +
    // Mots techniques des métadonnées photo et vidéo, et des journaux
    'iso aperture software orientation flash exposure lens make model altitude bitrate fps codec encoder focal brightness shutter speed scene subject ' +
    'balance metering sharpness contrast saturation zoom gain upload camera metadata exif uri fbid href ratio quality portrait landscape original ' +
    'digitized frame frames rate audio channels sample agent platform network carrier timezone zone locale region os build engine tag tags code'
  ).split(/\s+/));
  // Petits mots qui n'empêchent pas un libellé d'avoir l'allure d'un nom (« Page de Robin »)
  const FUNC_WORDS = new Set('de du des d la le les l et à a au aux en of the and van von da di del'.split(' '));
  // Clés de structure de Meta : jamais des données
  const KNOWN_KEYS = new Set(['string_list_data', 'string_map_data', 'media_list_data', 'media_map_data', 'label_values', 'timestamp', 'timestamp_ms',
    'creation_timestamp', 'value', 'href', 'title', 'label', 'dict', 'vec', 'uri', 'name', 'media', 'fbid', 'ent_field_name', 'timestamp_value',
    'participants', 'messages', 'sender_name', 'content', 'share', 'link', 'photos', 'videos', 'reactions', 'reaction', 'actor', 'is_still_participant',
    'thread_path', 'magic_words', 'joinable_mode', 'image_versions2', 'cross_post_source', 'source_app', 'data', 'type', 'text', 'owner', 'url']);
  const TYPE_RE = /^(null|vrai\/faux|nombre|date|texte|\(vide\)|date \(texte\)|vrai\/faux \(texte\)|texte \(@pseudo \?\)|texte \(un mot ou un pseudo\)|object|undefined|function|bigint|symbol|…|… \d+ éléments|‹[^›]{1,40}›)$/;
  const lowerUser = s => String(s || '').toLowerCase().replace(/^@/, '').replace(/^\.+|\.+$/g, '');
  // Pseudos et noms connus (comptes, abonnés, annuaire, conversations) pour masquer ceux qui servent de libellé
  function scrubKeys(users, names) {
    const u = new Set(), n = new Set(), t = new Set();
    for (const x of users || []) { const k = lowerUser(x); if (k.length >= 3 && !FIELD_WORDS.has(k)) u.add(k); }
    for (const x of names || []) {
      const k = nameKey(x);
      if (k.length < 3) continue;
      n.add(k);
      for (const w of k.split(' ')) if (w.length >= 3 && !FIELD_WORDS.has(w) && !/^\d+$/.test(w)) t.add(w);
    }
    return { u, n, t };
  }
  // kind : 'label' (libellé ou titre de Meta), 'key' (nom de champ), 'seg' (dossier d'un chemin)
  function scrubText(s, K, kind) {
    if (typeof s !== 'string' || !s) return s;
    const str = s.trim();
    if (!str) return s;
    if (kind === 'key' && KNOWN_KEYS.has(str)) return s;
    if (/^‹[^›]{1,40}›$/.test(str)) return s;
    if (/^https?:\/\//i.test(str)) return linkKind(str);
    if (/[^\s@]@[^\s@]+\.[a-z]{2,}/i.test(str)) return '‹e-mail›';
    if (/^@[A-Za-z0-9._]{1,30}$/.test(str)) return '‹@pseudo›';
    if (str.includes('@')) return '‹texte avec @›';
    if (/^\+?[\d\s().-]{8,}$/.test(str) && (str.match(/\d/g) || []).length >= 7) return /^\d+$/.test(str) ? '‹identifiant›' : '‹numéro›';
    if (/\d{5,}/.test(str)) return /^\d+$/.test(str) ? '‹identifiant›' : '‹texte avec identifiant›';
    // Domaine sans http (monsite.fr) : seules les plateformes connues restent
    const dm = str.match(/^(?:www\.)?((?:[a-z0-9-]+\.)+[a-z]{2,24})(?:\/\S*)?$/i);
    if (dm && platformOf(dm[1])) return s;
    const words = str.match(/[\p{L}][\p{L}'’-]*/gu) || [];
    if (K) {
      // Pseudo connu : partout s'il porte un point, un tiret bas ou un chiffre (aucun mot courant n'en a) ;
      // un pseudo fait d'un mot ordinaire ne compte que s'il forme tout le libellé
      const toks = str.split(/[^\p{L}\p{N}._]+/u).filter(Boolean);
      for (const tok of toks) { const k = lowerUser(tok); if (k && K.u.has(k) && (/[._\d]/.test(k) || toks.length === 1)) return '‹pseudo›'; }
      const nk = nameKey(str);
      if (nk && K.n.has(nk)) return '‹nom›';
      if (nk) {
        const ws = nk.split(' ');
        for (let len = Math.min(4, ws.length); len >= 2; len--) for (let i = 0; i + len <= ws.length; i++) if (K.n.has(ws.slice(i, i + len).join(' '))) return '‹contient un nom›';
        // Un prénom seul ne compte que si le libellé a l'allure d'un nom (un seul mot, ou tous ses mots à majuscule) :
        // « Mode test des publicités » reste lisible même si un contact s'appelle Test
        const nameLike = words.length === 1 || (words.length > 0 && words.every(w => /^\p{Lu}/u.test(w) || FUNC_WORDS.has(w.toLowerCase())));
        if (nameLike) for (const w of ws) if (K.t.has(w)) return '‹contient un nom›';
      }
    }
    // Clé technique en snake_case (exif_data, scene_capture_type, image_versions2…) : gardée, où qu'elle soit
    if (/^[a-z]+\d{0,2}(_[a-z]+\d{0,2})+$/.test(str)) return s;
    if (dm || /^[A-Za-z0-9._]{2,30}$/.test(str) && (/[._]/.test(str) && /[a-z]/i.test(str) || /\d/.test(str) && /[a-z]/i.test(str))) return '‹pseudo ou domaine›';
    // Un seul mot en minuscules, inconnu : peut-être un pseudo (les libellés de Meta commencent par une majuscule)
    if (kind !== 'key' && /^[a-z0-9]{3,30}$/.test(str) && /[a-z]/.test(str) && !FIELD_WORDS.has(str)) return '‹mot ou pseudo›';
    // Deux mots à majuscule à la suite, sans mot de champ (« Robin Tabanon », « Jules & John ») : un nom propre
    let run = 0, best = 0;
    for (const w of words) { run = /^\p{Lu}/u.test(w) && !FIELD_WORDS.has(nameKey(w).split(' ')[0]) ? run + 1 : 0; if (run > best) best = run; }
    if (best >= 2) return words.length === best ? '‹nom ?›' : '‹contient un nom ?›';
    return s;
  }
  // Valeur d'un squelette : un type (« texte », « date », « lien … ») ou, sous label/title, un libellé de Meta
  function scrubSkel(v, K, k) {
    if (Array.isArray(v)) return v.map(x => scrubSkel(x, K, k));
    if (v && typeof v === 'object') {
      const o = {};
      for (const kk of Object.keys(v)) {
        let nk = scrubText(kk, K, 'key');
        while (nk !== kk && nk in o) nk += '′';
        o[nk] = scrubSkel(v[kk], K, kk);
      }
      return o;
    }
    if (typeof v !== 'string') return v;
    if (/^lien( |$)/.test(v)) return scrubLinkDesc(v);
    if (k !== 'label' && k !== 'title' && TYPE_RE.test(v)) return v;
    return scrubText(v, K, 'label');
  }
  const labSeg = (seg, K) => (KNOWN_KEYS.has(seg) ? seg : scrubText(seg, K, 'label'));
  // Inventaire des libellés : chaque segment du chemin est un libellé, chaque type peut être une description de lien
  function scrubLabs(labs, K) {
    if (!labs || !Array.isArray(labs.labs)) return labs;
    return Object.assign({}, labs, {
      labs: labs.labs.map(([path, c, t]) => [
        String(path).split(' › ').map(seg => (seg === '(racine)' ? seg : labSeg(seg, K))).join(' › '), c,
        String(t || '').split(' / ').map(x => (/^lien( |$)/.test(x) ? scrubLinkDesc(x) : TYPE_RE.test(x) ? x : scrubText(x, K, 'label'))).join(' / '),
      ]),
    });
  }
  // Chemin de fichier : un dossier qui porte un identifiant ou un pseudo connu est masqué
  function scrubPath(p, K) {
    return String(p).split('/').map((seg, i, all) => {
      if (i === all.length - 1) return /\d{6,}/.test(seg) ? seg.replace(/\d{6,}/g, '‹n›') : seg;
      if (/\d{6,}/.test(seg)) return '‹dossier›';
      if (K) for (const tok of seg.split(/[^\p{L}\p{N}._]+/u)) if (K.u.has(lowerUser(tok))) return '‹dossier›';
      return seg;
    }).join('/');
  }
  function skeleton(v, k, depth) {
    depth = depth || 0;
    if (depth > 9) return '…';
    if (Array.isArray(v)) {
      if (!v.length) return [];
      // Listes de libellés ou de blocs nommés : tous montrés (c'est la structure) ; autres listes : le premier élément suffit
      if (v.some(x => x && typeof x === 'object' && (typeof x.label === 'string' || (typeof x.title === 'string' && (x.dict || x.vec))))) {
        return v.slice(0, 25).map(x => skeleton(x, k, depth + 1)).concat(v.length > 25 ? [`… ${v.length} éléments`] : []);
      }
      return v.length > 1 ? [skeleton(v[0], k, depth + 1), `… ${v.length} éléments`] : [skeleton(v[0], k, depth + 1)];
    }
    if (v && typeof v === 'object') {
      const o = {};
      // Le titre d'un bloc nommé (Propriétaire, Hashtags…) est un libellé de Meta ; ailleurs, « title » peut être un pseudo
      const named = typeof v.title === 'string' && (Array.isArray(v.dict) || Array.isArray(v.vec)) && !('label' in v);
      for (const kk of Object.keys(v).slice(0, 40)) {
        let key = scrubText(kk, null, 'key');
        while (key !== kk && key in o) key += '′';
        o[key] = (kk === 'label' || (kk === 'title' && named)) && typeof v[kk] === 'string' && v[kk].length <= 60 ? (v[kk] ? scrubText(v[kk], null, 'label') : '(vide)') : skeleton(v[kk], kk, depth + 1);
      }
      return o;
    }
    return skelValue(v, k);
  }

  // Agent utilisateur → appareil lisible ; la version de l'appli n'en fait pas partie (sinon chaque mise à jour = un « appareil »)
  function uaInfo(ua) {
    const s = String(ua || '').trim();
    if (!s) return { key: '?', label: $t('Appareil inconnu'), os: '', ver: null };
    const appName = n => { const k = /barcelona/i.test(n) ? $k('Appli Threads') : $k('Appli Instagram'); return [k, $t(k)]; }; // la clé d'un appareil ne dépend pas de la langue
    let m = s.match(/(Instagram|Barcelona)\s+(\d+)[\d.]*\s+Android\s*\(([^)]*)\)/i);
    if (m) {
      const p = m[3].split(';').map(x => x.trim());
      const rel = (p[0] || '').split('/')[1] || '', maker = p[3] || '', model = p[4] || '';
      const app = appName(m[1]);
      return { key: app[0] + '|android|' + (maker + ' ' + model).toLowerCase().trim(), label: `${app[1]} · ${maker} ${model}`.trim(), os: rel ? 'Android ' + rel : 'Android', ver: +m[2] };
    }
    m = s.match(/(Instagram|Barcelona)\s+(\d+)[\d.]*\s*\(([^)]*)\)/i);
    if (m) {
      const p = m[3].split(';').map(x => x.trim());
      const model = p[0] || '', osm = (p[1] || '').match(/(iOS|iPadOS)\s*([\d_.]+)/i);
      const app = appName(m[1]);
      return { key: app[0] + '|ios|' + model.toLowerCase(), label: `${app[1]} · ${model}`, os: osm ? osm[1] + ' ' + osm[2].replace(/_/g, '.') : 'iOS', ver: +m[2] };
    }
    const os = /Windows NT/i.test(s) ? 'Windows' : /Android/i.test(s) ? 'Android' : /iPhone|iPad|iPod/i.test(s) ? 'iOS' : /Mac OS X|Macintosh/i.test(s) ? 'macOS' : /CrOS/i.test(s) ? 'ChromeOS' : /Linux/i.test(s) ? 'Linux' : '';
    const br = /Edg\//.test(s) ? 'Edge' : /OPR\/|Opera/.test(s) ? 'Opera' : /SamsungBrowser/.test(s) ? 'Samsung Internet' : /Firefox\/|FxiOS/.test(s) ? 'Firefox' : /CriOS|Chrome\//.test(s) ? 'Chrome' : /Safari\//.test(s) ? 'Safari' : '';
    if (br || os) return { key: 'web|' + br + '|' + os, label: `${$t`Navigateur ${br || 'web'}`}${os ? ' · ' + os : ''}`, os, ver: null };
    return { key: 'raw|' + s, label: s, os: '', ver: null };
  }

  // Noms affichés. Exact : seules les formes Unicode équivalentes sont unifiées (accents décomposés compris).
  // Un texte attendu : un objet ou une liste à sa place (export abîmé) ne devient jamais « [object Object] » à l'écran (5.4.1)
  const txt = v => (typeof v === 'string' ? v : typeof v === 'number' && Number.isFinite(v) ? String(v) : '');
  const nameExact = s => txt(s).normalize('NFC').replace(/\s+/g, ' ').trim();
  // Simplifié : polices stylisées (NFKC), petites capitales, accents, émojis et ponctuation retirés
  const SMALL_CAPS = { 'ᴀ': 'a', 'ʙ': 'b', 'ᴄ': 'c', 'ᴅ': 'd', 'ᴇ': 'e', 'ꜰ': 'f', 'ɢ': 'g', 'ʜ': 'h', 'ɪ': 'i', 'ᴊ': 'j', 'ᴋ': 'k', 'ʟ': 'l', 'ᴍ': 'm', 'ɴ': 'n', 'ᴏ': 'o', 'ᴘ': 'p', 'ǫ': 'q', 'ʀ': 'r', 'ꜱ': 's', 'ᴛ': 't', 'ᴜ': 'u', 'ᴠ': 'v', 'ᴡ': 'w', 'ʏ': 'y', 'ᴢ': 'z' };
  const SMALL_RE = new RegExp('[' + Object.keys(SMALL_CAPS).join('') + ']', 'gu');
  const nameKey = s => String(s || '').normalize('NFKC').replace(SMALL_RE, c => SMALL_CAPS[c]).normalize('NFD').replace(/\p{M}/gu, '')
    .toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

  const isThreadsPath = p => /(^|\/)threads\//i.test(p) && !/(^|\/)messages\//i.test(p);
  // Clé d'un journal : le nom du fichier, ou le chemin quand le nom existe dans plusieurs dossiers
  function evKey(p) {
    const seg = p.split('/'), base = baseOf(p), parent = seg[seg.length - 2] || '';
    if (isThreadsPath(p)) return 'threads/' + base;
    if (parent === 'subscriptions') return 'subscriptions/' + base;
    if (parent === 'past_instagram_insights') return 'insights/' + base; // statistiques passées ≠ tes publications et stories
    return base;
  }
  const MOVED_TO_ACT = /^(story_reaction_sticker_reactions|hype)$/;
  // Journaux qu'une version précédente remplissait et qui partent vers l'activité ou les relations
  const MOVED_BASES = ['story_reaction_sticker_reactions', 'hype', 'close_friends', 'blocked_profiles', 'restricted_profiles', 'pending_follow_requests',
    'recent_follow_requests', "follow_requests_you've_received", 'hide_story_from', 'recently_unfollowed_profiles', 'removed_suggestions', "profiles_you've_favorited", 'following_hashtags'];

  /* ---------- Texte des messages : mots, emojis, messages automatiques ---------- */
  const STOP = new Set(('les des une est pas que qui dans pour sur avec par plus mais ont ses aux son ces tout tous toute toutes elle elles ils nous vous leur leurs lui moi toi mon ton mes tes nos vos votre notre cette cet comme ete etre avoir fait faire bien tres aussi alors donc car quand suis sont etait avait vais vas fais peux peut veux veut dit dis non oui bah ben hein ouais quoi rien encore deja juste trop meme sans sous chez avant apres moins puis ici faut vraiment fois bon sais cest jsp the and you for that this with are was have not https http www com instagram reel ' +
    // 4.0 : formes conjuguées et mots-outils les plus courants (« étais », « avais », « comment »…)
    'etais etions etiez etaient avais avions aviez avaient serai seras sera serons serez seront serais serait serions seriez seraient aurai auras aura aurons aurez auront aurais aurait aurions auriez auraient ' +
    'soit sois soient sommes etes avons avez eue eues ferai feras fera ferons ferez feront ferais ferait faisais faisait faites font allais allait allez allons vont aller alle allee venir viens vient venu ' +
    'pouvais pouvait pouvoir voulais voulait vouloir voulu savais savait savoir fallait devoir dois doit devais devait mettre mis prendre prends prend pris dire disais disait voir vois voit vue vus ' +
    'comment pourquoi combien quel quelle quels quelles lequel laquelle dont celui celle ceux celles cela ceci autre autres chaque quelque quelques plusieurs aucun aucune certains certaines ' +
    'toujours jamais souvent peu beaucoup assez mieux plutot enfin ensuite depuis pendant vers contre entre parmi selon malgre ainsi lors tant tellement presque surtout parce pourtant cependant ' +
    'chose choses truc trucs eux soi ' +
    'but all can your just what when where who how why will would could should about from they them their there then than its our out get got ' +
    'call audio video chat missed ended started joined left message messages sent attachment reacted liked appel vocal termine manque ' +
    // 4.1 : mentions d'Instagram liées aux modifications, réactions, suppressions et pièces jointes
    'edited edit editing unsent unsend deleted removed reaction reactions attachments modifie modifiee modifies reagi jointe jointes').split(' '));
  const WORD = /\p{L}[\p{L}\p{M}'’]*/gu;
  function eachWord(text, fn) {
    for (const m of String(text).toLowerCase().matchAll(WORD)) {
      const w = m[0].replace(/^(?:[ldjmnstc]|qu)['’]/, '').replace(/(?<!['’])['’]+$/, '');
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

  /* ---------- Classes de messages et analyse fine des conversations (4.0) ---------- */
  // Appels : Instagram les écrit comme des textes (« Audio call ended », « Appel vocal terminé »…)
  const CALL = /^(?:the\s+)?(?:(?:audio|video|voice)\s+)?(?:call|chat)\s+ended\.?$|^appel(?:\s+(?:vocal|vidéo))?\s+(?:terminé|manqué)\.?$|^missed\s+(?:audio|video|voice)\s+(?:call|chat)\.?$|\b(?:missed|started|joined|left)\s+(?:an?\s+|your\s+|the\s+)?(?:audio\s+|video\s+)?(?:call|chat)\b|\b(?:a|as|avez)\s+(?:manqué|lancé|démarré|rejoint|quitté)\s+(?:un|votre|ton|l['’])\s*appel\b/i;
  // Autres textes générés par Instagram : vie des groupes, surnoms, thèmes, mentions, messages retirés…
  const SYSTEM2 = /^(?:.{1,80}\s)?(?:named the group|a nommé le groupe|changed the group (?:name|photo)|a modifié (?:le nom|la photo) du groupe|added .{1,80} to the group|a ajouté .{1,80} au groupe|left the group|a quitté le groupe|removed .{1,80} from the group|a retiré .{1,80} du groupe|set (?:the|your|his|her|their) nickname|a défini (?:le|votre|ton|son) surnom|changed the (?:chat )?theme|a modifié le thème|set the (?:quick reaction|emoji)|a (?:remplacé|défini) (?:l['’]emoji|la réaction)|mentioned you in (?:their|his|her) story|(?:vous|t['’]) a mentionnée? dans (?:sa|son) story|sent a voice message|a envoyé un message vocal|you are now connected|you can now message|vous pouvez maintenant|this message was unsent|ce message a été (?:retiré|supprimé))/i;
  // 4.1 : modifications, réactions, suppressions et pièces jointes, en anglais et en français (message entier, auteur facultatif devant)
  const SYSTEM3 = new RegExp('^(?:.{1,60}\\s)?(?:' + [
    '(?:you\\s)?edited (?:a|your|their|his|her|the) message', '(?:vous avez |a |as )?modifié (?:un|votre|ton|son|le|ce) message',
    'reacted(?: .{1,16})? to (?:your|a|their|his|her|the) message', '(?:removed|changed) (?:a |their |your |his |her )?reaction(?: to .{1,40})?', 'liked your message',
    '(?:vous avez |a |as )?réagi(?: .{1,16})? à (?:votre|ton|un|son|ce|leur) message', '(?:vous avez |a |as )?(?:retiré|supprimé|modifié) (?:une|sa|votre|ta|leur) réaction',
    'a aimé (?:votre|ton|son) message', '(?:you\\s)?unsent a message', 'this message (?:was|has been) (?:deleted|removed|unsent)',
    '(?:vous avez |a |as )?(?:annulé l[\'’]envoi d[\'’]un|retiré un|supprimé un) message',
    '(?:sent|you sent) (?:you )?an? (?:attachment|photo|video|gif|sticker|voice message|audio clip|file)',
    '(?:vous avez |a |as )?envoyé (?:une pièce jointe|une photo|une vidéo|un gif|un autocollant|un fichier|un message vocal)', 'vous a envoyé (?:une pièce jointe|une photo|une vidéo)',
  ].join('|') + ')[.!]?$', 'i');
  // 5.6 : les mêmes événements dans un compte en anglais ou en français (message entier) : administrateurs, messages éphémères, sondages, positions
  const SYSTEM4 = new RegExp('^(?!(?:i|we|he|she|je|on|il|elle)\\s|j[\'’]ai\\s)(?:.{1,60}\\s)?(?:' + [
    'liked a message', '(?:replied|responded) to (?:your|their|his|her|.{1,60}[\'’]s) story', 'mentioned .{1,60} in (?:your|their|his|her) story', '(?:a |avez )répondu à (?:votre|sa|leur) story',
    'turned (?:on|off) (?:vanish mode|disappearing messages)(?:\\. new messages .{1,120})?', '(?:a |avez )(?:activé|désactivé) (?:le mode éphémère|les messages éphémères)(?:\\. les nouveaux messages .{1,120})?',
    '(?:made|added|removed) .{1,60} (?:as )?an? (?:group )?admin', '(?:is|are) (?:now|no longer) an? (?:group )?admin', '(?:est|êtes) (?:maintenant|désormais) administrat(?:eur|rice)(?: du groupe)?', '(?:a |avez )(?:ajouté|retiré) .{1,60} comme admin(?:istrat(?:eur|rice))?(?: du groupe)?',
    'created (?:the|this) group', '(?:a |avez )créé (?:le|ce) groupe', '(?:pinned|unpinned) a message', '(?:a |avez )(?:épinglé|détaché) un message', 'created a poll(?:\\s?: .{1,120})?', '(?:a |avez )créé un sondage(?:\\s?: .{1,120})?',
    '(?:started|stopped) sharing (?:their |his |her |your )?(?:live )?location', '(?:live )?location (?:sharing )?ended', '(?:sent|shared) (?:a|their|his|her|your) (?:live )?location', '(?:a |avez )(?:envoyé|partagé) (?:une|sa|votre) position(?: en direct)?',
    'accepted your (?:message|chat) request', '(?:a accepté votre|avez accepté la) demande de message', 'this message is no longer available because it was unsent by the sender', 'ce message n[\'’]est plus disponible,? car .{1,80}',
    'wasn[\'’]t notified about this message because .{1,60}', 'n[\'’]a pas (?:été averti|reçu de notification).{1,100}',
  ].join('|') + ')[.!]?$', 'i');
  // Texte réduit à la marque elle-même : « Edited », « (modifié) », « Message supprimé »…
  const SYSTEM_BARE = /^(?:\(?(?:edited|modifié|modifie)\)?|message (?:edited|deleted|removed|unavailable|modifié|supprimé|retiré|indisponible))[.!]?$/i;
  // « (edited) », « · Modifié » en fin de texte : marque d'Instagram, pas un mot de la personne
  // (5.2.3 : les espaces sont retirés à part ; cherchés par le motif, 60 000 espaces dans un message figeaient l'import)
  const EDIT_TAIL = /(?:\((?:edited|modifié|modifie)\)|[·•-]\s*(?:edited|modifié|modifie))$/i;
  const cleanMsgText = x => { const s = String(x || ''), t = s.trimEnd(), m = EDIT_TAIL.exec(t.slice(-60)); return m ? t.slice(0, t.length - m[0].length).trimEnd() : s; };
  // Classe recalculée à la lecture : les appels et textes automatiques rangés en « texte » par les versions précédentes sont reconnus
  function msgClass(m) {
    if (!m) return 'autre';
    const k = m.k || (m.x ? 'texte' : 'autre');
    if (k === 'texte' && m.x && m.x.length <= 200) {
      if (CALL.test(m.x)) return 'appel';
      if (SYSTEM.test(m.x) || SYSTEM2.test(m.x) || SYSTEM3.test(m.x.trim()) || SYSTEM4.test(m.x.trim()) || SYSTEM_BARE.test(m.x.trim())) return 'systeme';
    }
    return k;
  }
  // Format d'un message pour la répartition : texte, vocal, photo, vidéo, reel partagé, publication partagée…
  function fmtOf(m, cls) {
    if (cls === 'audio') return 'vocal';
    if (cls !== 'partage') return cls;
    const l = m.l || '';
    if (/instagram\.com\/(?:reels?\/|[^/?#]+\/reels?\/)/i.test(l)) return 'reel';
    if (/instagram\.com\/(?:p\/|tv\/|[^/?#]+\/p\/)/i.test(l)) return 'publication';
    if (/instagram\.com\/stories\//i.test(l)) return 'story';
    return 'lien';
  }
  const SILENCE = 2 * 86400; // au-delà, le message suivant est une relance, pas une réponse
  const AGG_V = 5; // version des statistiques calculées : plus ancienne → recalcul local au lancement, sans réimport
  const LAUGH = /(?<![\p{L}\p{N}])(?:mdr+|ptdr+|xptdr+|lol+|lmao+|jpp+|(?:a?ha){2,}h?|(?:h[eé]){2,}|(?:hi){2,}h?|xd+)(?![\p{L}\p{N}])|😂|🤣|😹|😆/giu;
  const countWords = x => (String(x).match(/[\p{L}\p{N}]+/gu) || []).length;
  const median = a => { if (!a.length) return null; const s = Float64Array.from(a).sort(); const h = s.length >> 1; return s.length % 2 ? s[h] : Math.round((s[h - 1] + s[h]) / 2); };
  const dayNum = k => Date.UTC(+k.slice(0, 4), +k.slice(5, 7) - 1, +k.slice(8, 10)) / 86400000;
  // Plus longue série de jours consécutifs à partir des jours actifs (« AAAA-MM-JJ »)
  function longestStreak(dayKeys) {
    const ks = [...dayKeys].sort();
    let best = null, start = 0;
    for (let i = 0; i < ks.length; i++) {
      if (i && dayNum(ks[i]) - dayNum(ks[i - 1]) !== 1) start = i;
      const n = i - start + 1;
      if (!best || n > best.n) best = { n, from: ks[start], to: ks[i] };
    }
    return best;
  }
  // msgs : messages d'une conversation dans l'ordre chronologique ; self : tes noms affichés
  function convDeep(msgs, self, group) {
    const D = { sent: 0, recv: 0, sys: 0, relMe: 0, relThem: 0, firstMe: null, lenMe: 0, lenThem: 0, nLenMe: 0, nLenThem: 0,
      wordsMe: 0, wordsThem: 0, longest: null, night: 0, nightMe: 0, laughMe: 0, laughThem: 0, fmt: {}, silence: null };
    const rtMe = [], rtThem = [], days = new Map();
    let prev = null;
    for (const m of msgs) {
      const cls = msgClass(m);
      if (cls === 'systeme') { D.sys++; continue; }
      const me = self.has(m.f);
      if (me) D.sent++; else D.recv++;
      const f = fmtOf(m, cls);
      D.fmt[f] = (D.fmt[f] || 0) + 1;
      if (m.ts) {
        if (new Date(m.ts * 1000).getHours() < 5) { D.night++; if (me) D.nightMe++; }
        const dk = ymd(m.ts);
        days.set(dk, (days.get(dk) || 0) + 1);
        if (!prev) D.firstMe = me;
        else {
          const gap = m.ts - prev.ts;
          if (gap >= SILENCE) {
            if (me) D.relMe++; else D.relThem++;
            if (!D.silence || gap > D.silence.s) D.silence = { s: gap, from: prev.ts, to: m.ts, me };
          } else if (!group && me !== prev.me && gap >= 0) (me ? rtMe : rtThem).push(gap);
        }
        prev = { ts: m.ts, me };
      }
      if (cls === 'texte' && m.x && !m.u) {
        const tx = cleanMsgText(m.x), len = [...tx].length, w = countWords(tx);
        if (me) { D.lenMe += len; D.nLenMe++; D.wordsMe += w; } else { D.lenThem += len; D.nLenThem++; D.wordsThem += w; }
        if (!D.longest || len > D.longest.n) D.longest = { n: len, ts: m.ts, o: m.o, me };
        const lg = (m.x.match(LAUGH) || []).length;
        if (lg) { if (me) D.laughMe += lg; else D.laughThem += lg; }
      }
    }
    D.avgMe = D.nLenMe ? Math.round(D.lenMe / D.nLenMe) : 0;
    D.avgThem = D.nLenThem ? Math.round(D.lenThem / D.nLenThem) : 0;
    D.rtMe = median(rtMe); D.rtThem = median(rtThem); D.nRtMe = rtMe.length; D.nRtThem = rtThem.length;
    D.streak = longestStreak(days.keys());
    let bd = null;
    for (const [k, v] of days) if (!bd || v > bd.n) bd = { date: k, n: v };
    D.bestDay = bd;
    D.activeDays = days.size;
    return { D, rtMe, rtThem, days };
  }
  // Mots-dièse d'une publication aimée ou enregistrée (bloc « Hashtags », légende) : gardés à l'import
  function tagsOf(r) {
    const out = new Set();
    for (const p of lvPairs(r)) {
      if (typeof p.v !== 'string') continue;
      if (/hashtag|mot-dièse|l[ée]gende|caption|description|titre|title/i.test(p.k)) for (const m of p.v.matchAll(/#([\p{L}\p{N}_]{2,40})/gu)) out.add(m[1].toLowerCase());
    }
    return [...out];
  }
  // Relation vue dans les messages : de 0 (c'est surtout l'autre) à 1 (c'est surtout toi), 0,5 = équilibre
  function relationBalance(D) {
    const parts = [];
    if (D.sent + D.recv >= 10) parts.push(['messages', D.sent / (D.sent + D.recv)]);
    if (D.relMe + D.relThem >= 3) parts.push(['relances', D.relMe / (D.relMe + D.relThem)]);
    if (D.rtMe != null && D.rtThem != null && D.nRtMe >= 5 && D.nRtThem >= 5 && D.rtMe + D.rtThem > 0) parts.push(['délais', D.rtThem / (D.rtMe + D.rtThem)]);
    if (!parts.length) return null;
    return { v: parts.reduce((t, [, v]) => t + v, 0) / parts.length, parts };
  }

  /* ---------- Descriptions en français des fichiers de l'export ---------- */
  const FOLDERS = {
    __proto__: null, // table lue avec des noms de dossiers venus des archives : aucun nom hérité
    connections: $k('Relations'), your_instagram_activity: $k('Ton activité'), ads_information: $k('Publicités et ciblage'),
    personal_information: $k('Informations personnelles'), security_and_login_information: $k('Sécurité et connexions'),
    logged_information: $k('Informations enregistrées par Instagram'), preferences: $k('Préférences'),
    apps_and_websites_off_of_instagram: $k('Applis et sites hors Instagram'), media: $k('Tes photos et vidéos'), files: $k('Fichiers'),
  };
  // Testées sur le chemin, avant les descriptions par nom : un même nom de fichier existe dans plusieurs dossiers
  const PDESCR = [
    [/(^|\/)threads\/followers\.json$/i, $k('Threads : tes abonnés'), $k('Les comptes qui te suivent sur Threads (appli séparée, pas Instagram).')],
    [/(^|\/)threads\/following\.json$/i, $k('Threads : tes abonnements'), $k('Les comptes que tu suis sur Threads (appli séparée, pas Instagram).')],
    [/(^|\/)threads\/personal_information\.json$/i, $k('Threads : ton profil'), $k('Pseudo, nom et statut de ton profil Threads, distinct de ton profil Instagram.')],
    [/(^|\/)threads\/recently_unfollowed_profiles\.json$/i, $k('Threads : désabonnements récents'), $k("Les comptes dont tu t'es désabonné sur Threads.")],
    [/(^|\/)threads\/liked_threads\.json$/i, $k('Threads : publications aimées'), $k('Les threads que tu as aimés.')],
    [/(^|\/)threads\/threads_and_replies\.json$/i, $k('Threads : tes publications et réponses'), $k('Ce que tu as publié ou répondu sur Threads.')],
    [/(^|\/)threads\/follow_requests_you.ve_received\.json$/i, $k("Threads : demandes d'abonnement reçues"), $k('Les personnes qui demandent à te suivre sur Threads.')],
    [/(^|\/)threads\/pending_follow_requests\.json$/i, $k("Threads : demandes d'abonnement envoyées"), $k("Comptes privés à qui tu as demandé à t'abonner sur Threads, sans réponse.")],
    [/(^|\/)threads\/saved_threads\.json$/i, $k('Threads : publications enregistrées'), $k('Les threads que tu as enregistrés.')],
    [/(^|\/)threads\/threads_viewed\.json$/i, $k('Threads : publications vues'), $k('Les threads qui te sont passés sous les yeux.')],
    [/(^|\/)(past_instagram_)?insights\/posts\.json$/i, $k('Statistiques : tes publications'), $k('Ce qu’Instagram mesurait de tes publications (portée, interactions).')],
    [/(^|\/)(past_instagram_)?insights\/stories\.json$/i, $k('Statistiques : tes stories'), $k('Ce qu’Instagram mesurait de tes stories (vues, réponses).')],
    [/(^|\/)(past_instagram_)?insights\/reels\.json$/i, $k('Statistiques : tes reels'), $k('Ce qu’Instagram mesurait de tes reels.')],
    [/(^|\/)subscriptions\/reels\.json$/i, $k('Abonnements payants : reels'), $k('Reels liés aux abonnements payants à des créateurs (à confirmer en lisant le fichier).')],
  ];
  const DESCR = [
    [/^followers(_\d+)?$/, $k('Tes abonnés'), $k('Les comptes qui te suivent, avec la date où ils ont commencé.')],
    [/^following$/, $k('Tes abonnements'), $k('Les comptes que tu suis, avec la date.')],
    [/^pending_follow_requests$/, $k('Demandes envoyées en attente'), $k("Comptes privés à qui tu as demandé à t'abonner, sans réponse.")],
    [/^recent_follow_requests$/, $k('Demandes envoyées récentes'), $k("Tes demandes d'abonnement récentes, acceptées ou non.")],
    [/^follow_requests_you.ve_received$/, $k('Demandes reçues'), $k('Les personnes qui demandent à te suivre.')],
    [/^close_friends$/, $k('Amis proches'), $k('Ta liste « Amis proches » pour les stories.')],
    [/^blocked_profiles$/, $k('Comptes bloqués'), $k('Les comptes que tu as bloqués.')],
    [/^restricted_profiles$/, $k('Comptes restreints'), $k('Les comptes que tu as restreints.')],
    [/^hide_story_from$/, $k('Stories masquées'), $k('Les comptes à qui tu caches tes stories.')],
    [/^recently_unfollowed_profiles$/, $k('Désabonnements récents'), $k("Les comptes dont tu t'es désabonné récemment.")],
    [/^removed_suggestions$/, $k('Suggestions retirées'), $k('Les suggestions de comptes que tu as écartées.')],
    [/^following_hashtags$/, $k('Hashtags suivis'), $k('Les hashtags auxquels tu es abonné.')],
    [/^liked_posts$/, $k('Publications aimées'), $k('Chaque publication que tu as likée, avec son auteur et la date.')],
    [/^liked_comments$/, $k('Commentaires aimés'), $k('Les commentaires que tu as likés.')],
    [/^post_comments(_\d+)?$/, $k('Tes commentaires'), $k('Ce que tu as écrit sous des publications, et sous les publications de qui.')],
    [/^reels_comments$/, $k('Tes commentaires sur des reels'), $k('Ce que tu as écrit sous des reels.')],
    [/^hype$/, $k('Commentaires Hype'), $k('Tes commentaires publics sous les stories des autres, visibles par tous ceux qui regardent la story.')],
    [/^story_likes$/, $k('Stories aimées'), $k('Les stories que tu as likées.')],
    [/^polls$/, $k('Réponses aux sondages'), $k('Tes réponses aux sondages des stories.')],
    [/^quizzes$/, $k('Réponses aux quiz'), $k('Tes réponses aux quiz des stories.')],
    [/^emoji_sliders$/, $k('Curseurs emoji'), $k('Tes réponses aux curseurs emoji des stories.')],
    [/^questions$/, $k('Questions de stories'), $k('Tes réponses aux boîtes à questions.')],
    [/^countdowns$/, $k('Comptes à rebours'), $k('Les comptes à rebours de stories que tu as suivis.')],
    [/^story_reaction_sticker_reactions$/, $k('Réactions par autocollant'), $k("Tes réactions avec l'autocollant de réaction des stories.")],
    [/^stories_viewed$/, $k('Stories vues'), $k('Les stories qui te sont passées sous les yeux.')],
    [/^saved_posts$/, $k('Publications enregistrées'), $k('Ce que tu as mis de côté avec le signet.')],
    [/^saved_collections$/, $k('Collections'), $k('Tes collections de publications enregistrées.')],
    [/^saved_music$/, $k('Musiques enregistrées'), $k('Les sons et musiques que tu as mis de côté.')],
    [/^message_\d+$/, $k('Conversation privée'), $k('Les messages d’une conversation.')],
    [/^reported_conversations$/, $k('Conversations signalées'), $k('Les conversations que tu as signalées à Instagram.')],
    [/^personal_information$/, $k('Informations personnelles'), $k('Pseudo, nom, e-mail, téléphone, bio, date de naissance…')],
    [/^account_information$/, $k('Informations du compte'), $k('Création du compte, type, appareil…')],
    [/^professional_information$/, $k('Informations professionnelles'), $k('Catégorie et coordonnées du compte professionnel.')],
    [/^profile_changes$/, $k('Modifications du profil'), $k('Historique des changements de pseudo, nom, bio, e-mail…')],
    [/^login_activity$/, $k('Connexions'), $k('Chaque connexion : date, adresse IP, appareil et navigateur.')],
    [/^logout_activity$/, $k('Déconnexions'), $k('Chaque déconnexion : date, adresse IP, appareil.')],
    [/^password_change_activity$/, $k('Changements de mot de passe'), $k('Dates des changements de mot de passe.')],
    [/^devices$/, $k('Appareils'), $k('Les appareils utilisés sur ton compte.')],
    [/^signup_(details|information)$/, $k('Création du compte'), $k("Date, appareil et adresse IP à l'inscription.")],
    [/^last_known_location$/, $k('Dernière position connue'), $k('La dernière position associée à ton compte.')],
    [/^account_privacy_changes$/, $k('Changements de confidentialité'), $k('Passages du compte entre public et privé.')],
    [/^your_information_download_requests$/, $k("Tes demandes d'export"), $k('Historique de tes téléchargements de données, comme celui-ci.')],
    [/^ads_viewed$/, $k('Publicités vues'), $k('Les pubs affichées et leur annonceur.')],
    [/^ads_clicked$/, $k('Publicités cliquées'), $k('Les pubs sur lesquelles tu as appuyé.')],
    [/^in-app_message$/, $k("Messages dans l'appli"), $k("Messages promotionnels ou d'information affichés par Instagram (à confirmer en lisant le fichier).")],
    [/^posts_you.re_interested_or_not_interested_in$/, $k('Tes avis « Intéressé / Pas intéressé »'), $k('Les publications suggérées que tu as notées.')],
    [/^posts_you.re_not_interested_in$/, $k('Publications marquées « Pas intéressé »'), $k("Les publications suggérées que tu as écartées.")],
    [/^profiles_you.re_not_interested_in$/, $k('Profils marqués « Pas intéressé »'), $k('Les profils suggérés que tu as écartés.')],
    [/^ad_preferences$/, $k('Tes réglages publicitaires'), $k('Ce que tu as choisi dans les préférences publicitaires.')],
    [/^information_you.ve_submitted_to_advertisers$/, $k('Infos transmises aux annonceurs'), $k('Ce que tu as rempli dans des formulaires ouverts depuis une pub.')],
    [/^subscription_for_no_ads$/, $k('Abonnement sans publicité'), $k("Statut de l'abonnement payant pour ne plus voir de pub.")],
    [/^posts_viewed$/, $k('Publications vues'), $k('Les publications affichées, avec leur auteur.')],
    [/^videos_watched$/, $k('Vidéos regardées'), $k('Les vidéos regardées, avec leur auteur.')],
    [/^suggested_profiles_viewed$/, $k('Suggestions vues'), $k('Les profils suggérés qui te sont passés sous les yeux.')],
    [/^advertisers_using_your_activity_or_information$/, $k('Annonceurs qui te ciblent'), $k('Les marques qui ont utilisé ton activité ou une liste de clients contenant tes coordonnées.')],
    [/^other_categories_used_to_reach_you$/, $k('Catégories de ciblage'), $k('Les catégories dans lesquelles Instagram te range pour la pub.')],
    [/^(your_topics|recommended_topics)$/, $k("Centres d'intérêt attribués"), $k('Les sujets qu’Instagram pense que tu aimes.')],
    [/^locations_of_interest$/, $k("Lieux d'intérêt"), $k("Les lieux qu'Instagram associe à toi.")],
    [/^(account_based_in|profile_based_in)$/, $k('Pays du profil'), $k('Le pays où Instagram estime que tu te trouves.')],
    [/^possible_phone_numbers$/, $k('Numéros possibles'), $k('Numéros de téléphone qu’Instagram associe peut-être à toi.')],
    [/^(recent_searches|account_searches)$/, $k('Recherches de comptes'), $k('Les comptes que tu as cherchés.')],
    [/^word_or_phrase_searches$/, $k('Recherches de mots'), $k('Les mots et phrases que tu as cherchés.')],
    [/^tag_searches$/, $k('Recherches de hashtags'), $k('Les hashtags que tu as cherchés.')],
    [/^link_history$/, $k('Liens ouverts'), $k('Les sites ouverts depuis Instagram.')],
    [/^(your_activity_off_meta_technologies|off_meta_activity)$/, $k('Activité hors Meta'), $k('Applis et sites qui envoient ton activité à Meta.')],
    [/^posts(_\d+)?$/, $k('Tes publications'), $k('Tes publications, avec légende et date.')],
    [/^stories$/, $k('Tes stories'), $k('Tes stories, avec date.')],
    [/^reels$/, $k('Tes reels'), $k('Tes reels, avec légende et date.')],
    [/^reposts$/, $k('Tes republications'), $k('Les publications et reels que tu as republiés.')],
    [/^other_content$/, $k('Autres contenus publiés'), $k('Contenus qui ne sont ni publications, ni stories, ni reels (à confirmer en lisant le fichier).')],
    [/^profile_photos$/, $k('Photos de profil'), $k('Tes photos de profil successives.')],
    [/^archived_posts$/, $k('Publications archivées'), $k('Ce que tu as archivé.')],
    [/^recently_deleted_content$/, $k('Supprimé récemment'), $k('Ce que tu as supprimé ces 30 derniers jours.')],
    [/^camera_information$/, $k('Infos caméra'), $k('Réglages et effets de la caméra Instagram.')],
    [/^instants_interactions$/, $k('Instants : interactions'), $k('Réactions et réponses aux Instants, les photos éphémères envoyées aux amis proches ou aux abonnés mutuels.')],
    [/^your_instants$/, $k('Tes Instants'), $k('Les photos éphémères que tu as envoyées (gardées dans ton archive privée).')],
    [/^avatar_items$/, $k('Articles de ton avatar'), $k('Vêtements et accessoires de ton avatar.')],
    [/^your_stars_transfers$/, $k('Étoiles offertes ou reçues'), $k('Cadeaux en étoiles envoyés à des créateurs, ou reçus.')],
    [/^eligibility$/, $k('Éligibilité à la monétisation'), $k('Ce qu’Instagram indique sur la possibilité de gagner de l’argent avec ton compte.')],
    [/^digital_product_payment_quotes$/, $k("Devis d'achats numériques"), $k('Prix proposés pour des achats dans l’appli (à confirmer en lisant le fichier).')],
    [/^your_ownership_of_digital_items$/, $k('Objets numériques possédés'), $k('Objets numériques rattachés à ton compte (à confirmer en lisant le fichier).')],
    [/^checkout_payment_information$/, $k('Infos de paiement (achats)'), $k('Moyens de paiement enregistrés pour les achats. Sensible : garde ce fichier pour toi.')],
    [/^recently_viewed_items$/, $k('Articles consultés récemment'), $k('Produits vus dans la partie Shopping.')],
    [/^synced_contacts$/, $k('Contacts synchronisés'), $k('Les contacts de ton téléphone transmis à Instagram pour te suggérer des comptes.')],
    [/^custom_lists$/, $k('Listes personnalisées'), $k('Les listes de comptes que tu as créées.')],
    [/^profiles_you.ve_favorited$/, $k('Profils favoris'), $k('Les comptes de ta liste « Favoris » (affichés en priorité dans le fil).')],
    [/^your_activity_off_meta_technologies_settings$/, $k("Réglages de l'activité hors Meta"), $k("Ce que tu as autorisé ou coupé pour l'activité transmise par d'autres sites et applis.")],
    [/^expired_apps$/, $k('Applis expirées'), $k('Applis et sites connectés à ton compte dont l’accès a expiré.')],
    [/^your_link_history_settings$/, $k("Réglages de l'historique des liens"), $k("Si Instagram garde ou non la liste des liens que tu ouvres.")],
    [/^your_meta_account_password_information$/, $k('Mot de passe du compte Meta'), $k('Informations sur le mot de passe (dates de changement), jamais le mot de passe lui-même.')],
    [/^advanced_protection$/, $k('Protection avancée'), $k('Réglages de protection renforcée du compte.')],
    [/^confirmed_emails$/, $k('E-mails confirmés'), $k('Les adresses e-mail confirmées sur ton compte.')],
    [/^confirmed_mobile_numbers$/, $k('Numéros de mobile confirmés'), $k('Les numéros de téléphone confirmés sur ton compte.')],
    [/^instagram_friend_map$/, $k('Carte des amis'), $k('Réglages et partages de la Carte des amis (position partagée avec des amis).')],
    [/^instagram_profile_information$/, $k('Informations du profil Instagram'), $k('Détails du profil : catégorie, liens, réglages d’affichage…')],
    [/^meta_account$/, $k('Compte Meta'), $k('Le compte Meta auquel ton compte Instagram est rattaché.')],
    [/^note_and_repost_interactions$/, $k('Interactions avec les notes et republications'), $k('Réactions et réponses autour des notes (petits statuts) et des republications.')],
    [/^consents$/, $k('Consentements'), $k('Les autorisations que tu as données ou refusées (cookies, traitements…).')],
    [/^see_less_topics$/, $k('Sujets à voir moins'), $k('Les sujets publicitaires que tu as demandé à voir moins.')],
    [/^notification_preferences$/, $k('Préférences de notification'), $k('Les notifications activées ou coupées.')],
    [/^profile_activity$/, $k('Activité du profil'), $k('Événements du compte : changements, connexions à des services, actions sensibles.')],
    [/^profile_privacy_changes$/, $k('Changements de confidentialité'), $k('Passages du compte entre public et privé.')],
    [/^profile_searches$/, $k('Recherches de profils'), $k('Les profils que tu as cherchés.')],
    [/^autofill_information$/, $k('Infos de saisie automatique'), $k('Ce que Meta garde pour préremplir les formulaires (adresse, téléphone…). Sensible.')],
    [/^device_camera_effects_support$/, $k('Effets caméra pris en charge'), $k('Ce que la caméra de ton appareil peut faire dans Instagram.')],
    [/^two-factor_authentication$/, $k('Double authentification'), $k('Réglages de la validation en deux étapes. Sensible.')],
    [/^audience_insights$/, $k('Statistiques : audience'), $k('Ce qu’Instagram mesurait de ton audience (âge, villes, heures…).')],
    [/^content_interactions$/, $k('Statistiques : interactions'), $k('Interactions mesurées sur tes contenus.')],
    [/^live_videos$/, $k('Statistiques : lives'), $k('Mesures de tes vidéos en direct.')],
    [/^profiles_reached$/, $k('Statistiques : comptes touchés'), $k('Le nombre de comptes que tes contenus ont atteints.')],
  ];
  function describe(path) {
    const base = baseOf(path);
    for (const [re, title, text] of PDESCR) if (re.test(path)) return { title: $t(title), text: $t(text), base };
    if (isThreadsPath(path)) {
      // Fichier Threads sans description propre : celle du fichier Instagram du même nom, ou un titre neutre
      for (const [re, title, text] of DESCR) if (re.test(base)) { const low = s => $t(s).charAt(0).toLowerCase() + $t(s).slice(1); return { title: $t`Threads : ${low(title)}`, text: $t`Sur Threads (appli séparée) : ${low(text)}`, base }; }
      return { title: $t('Threads : fichier non décrit'), text: $t('Fichier de Threads (appli séparée), pas encore décrit.'), base };
    }
    for (const [re, title, text] of DESCR) if (re.test(base)) return { title: $t(title), text: $t(text), base };
    return { title: null, text: null, base };
  }
  function folderOf(path) {
    if (isThreadsPath(path)) return { key: 'threads', title: $t('Threads (appli séparée)') };
    const top = path.split('/')[0];
    return { key: top, title: $t(FOLDERS[top]) || top.replace(/_/g, ' ') };
  }

  /* ---------- Import ---------- */
  function commonPrefix(entries) {
    if (!entries.length) return '';
    const first = entries[0].name.split('/')[0];
    if (FOLDERS[first] || !entries.every(e => e.name.startsWith(first + '/'))) return '';
    return first + '/';
  }
  const localDate = t => { const d = new Date(t * 1000); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const isMsgPath = p => /(^|\/)messages\/[^/]+\/[^/]+\/message_\d+\.json$/i.test(p);
  const isFollowPath = p => !isThreadsPath(p) && /(^|\/)(followers(_\d+)?|following)\.json$/i.test(p);
  const baseOf = p => p.split('/').pop().replace(/\.json$/i, '');

  // Empreinte jumelle d'un élément numéroté dans la seconde : « …|#3 » ↔ « …|#n3 » (même rang, l'autre série)
  function rankTwin(id) {
    const m = /^(.*\|)#(n?)(\d+)((?:\|#c\d+)?)$/.exec(String(id || ''));
    return m ? m[1] + '#' + (m[2] ? '' : 'n') + m[3] + m[4] : null;
  }
  // Entrées déjà en base d'un journal, retrouvées par leur empreinte ou, à défaut, par leur date et leurs valeurs (libellés mis à part)
  const evSig = (ts, j) => h53(ts + '|' + lvPairs(j).map(p => String(p.v) + '|' + (p.h || '')).sort().join('\u0001'));
  async function evKnown(db, a, f) {
    const L = await getAll(db, 'ev', prefix(a, f)); if (!L.length) return null;
    const ids = new Set(L.map(r => r.id)), sigs = new Map(); let loaded = false;
    const load = () => { for (const r of L) if (!mine.has(r.id)) { const s = evSig(r.ts, r.j); (sigs.get(s) || sigs.set(s, new Set()).get(s)).add(r.id); } loaded = true; };
    // Les entrées identiques d'abord : une copie en base déjà reconnue ne peut pas en cacher une autre
    const mine = new Set();
    return { claim(L) { for (const id of L) if (ids.has(id)) mine.add(id); }, twin(id, r) {
      if (ids.has(id)) return false;
      if (!loaded) load();
      const S = sigs.get(evSig(tsOfEv(r), r)); if (!S || !S.size) return false;
      S.delete(S.values().next().value); return true; // une copie en base ne sert qu'à une entrée de l'archive
    } };
  }
  // Écritures par lots. Export plus ancien que le dernier importé : un élément déjà présent
  // n'est pas remplacé (ajout seulement, l'erreur « clé existante » est ignorée).
  // Les suppressions (copies rangées autrement par la V2) passent dans la même transaction.
  class Sink {
    constructor(db, insertOnly) { this.db = db; this.insertOnly = insertOnly; this.buf = {}; this.dels = {}; this.n = 0; this.chain = Promise.resolve(); this.done = {}; this.ids = new Set(); }
    add(store, rec) { (this.buf[store] || (this.buf[store] = [])).push(rec); this.n++; this.done[store] = (this.done[store] || 0) + 1; if (store === 'act') this.ids.add(rec.id); }
    del(store, key) { (this.dels[store] || (this.dels[store] = [])).push(key); this.n++; }
    delRange(store, range) { this.del(store, range); }
    maybeFlush() { return this.n >= 4000 ? this.flush() : this.chain; }
    flush() {
      const buf = this.buf, dels = this.dels, stores = [...new Set([...Object.keys(buf), ...Object.keys(dels)])];
      this.buf = {}; this.dels = {}; this.n = 0;
      if (!stores.length) return this.chain;
      this.chain = this.chain.then(() => {
        const t = this.db.transaction(stores, 'readwrite');
        for (const s of stores) {
          const st = t.objectStore(s);
          for (const k of dels[s] || []) st.delete(k);
          const keep = this.insertOnly && (s === 'act' || s === 'msg' || s === 'ev' || s === 'relx');
          const write = r => {
            // Un élément sans pseudo n'écrase jamais le même élément déjà connu, qui a peut-être son auteur
            if (keep || (s === 'act' && !r.u)) { const q = st.add(r); q.onerror = ev => { ev.preventDefault(); ev.stopPropagation(); }; } else st.put(r);
          };
          for (const r of buf[s] || []) {
            // 5.1.2 : un élément sans lien (réponse à un sondage…) est numéroté dans la seconde, dans la série « V2 » (#) ou non (#n)
            // selon que la V2 lisait son auteur, ce qui dépend de la langue des libellés (« Username » oui, « Nom de profil » non).
            // Le même élément déjà en base sous l'autre série est le même : complété s'il le faut, jamais dupliqué.
            const sib = s === 'act' ? rankTwin(r.id) : null;
            if (!sib || this.ids.has(sib)) { write(r); continue; } // jumelle venue de ce même export : un autre élément
            const g = st.get([r.a, sib]);
            g.onsuccess = () => {
              const e = g.result;
              if (!e) return write(r);
              if (!e.u && r.u && !keep) st.put(Object.assign({}, e, { u: r.u }));
            };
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

  /* ---------- Plateformes (5.0) ----------
   * Chaque archive choisie est reconnue d'après ses chemins (ou, pour un fichier seul, son nom et son début),
   * puis confiée à l'adaptateur de sa plateforme. Instagram vit ici ; YouTube et les suivantes sont des modules. */
  const pathKey = p => String(p || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  /* ---------- Archives Facebook et Messenger (5.3) ----------
   * Meta range Facebook et Messenger dans le même ZIP, avec des dossiers qui portent souvent le même nom que chez Instagram
   * (« personal_information », « ads_information », « messages/inbox »…). Une archive Facebook se reconnaît à ses dossiers propres
   * ou à son nom ; elle n'est alors jamais lue comme de l'Instagram. */
  const FB_MARK = /(^|\/)(?:your_facebook_activity|apps_and_websites_off_of_facebook|your_interactions_on_facebook|facebook_marketplace|friends_and_followers|following_and_followers|connections\/friends|comments_and_reactions)\/|(^|\/)(?:profile_information\/profile_information|friends\/friends|search_history\/your_search_history|likes_and_reactions\/posts_and_comments)\.(?:json|html)$/;
  function isFbZip(z) {
    if (z.fbz == null) {
      const P = z.single ? [] : z.entries.map(e => pathKey(e.name));
      z.fbz = !z.single && !P.some(p => /(^|\/)your_instagram_activity\//.test(p)) && (/^facebook[-_]/i.test(z.name) || P.some(p => FB_MARK.test(p)));
    }
    return z.fbz;
  }
  // Dossiers et fichiers jamais ouverts, quoi qu'il arrive (sécurité et connexion, paiements, lieux, carnets d'adresses, appareils,
  // formulaires envoyés à des annonceurs, rencontres, vote…). Les modules ne lisent de toute façon qu'une liste fermée de fichiers :
  // ceci est la deuxième barrière, et vaut aussi pour le rapport de structure.
  const META_DENY = /(^|\/)(?:security(?:_and_login_information)?|(?:facebook_)?payments?(?:_information)?|meta_pay|fundraisers|donations|locations?|your_places|places|contacts|(?:your_)?address_books?|other_personal_information|about_you|facebook_dating|dating|voting[^/]*|devices?|facebook_portal|preferences\/language_and_locale)\/|(^|\/)[^/]*(?:address_book|contacts?_uploaded|uploaded_contacts|imported_contacts|synced_contacts|your_contacts|contact_(?:info|point|details)|phone_number|payment|purchase|billing|wallet|location|timezone|places_you|login|logged_in|logins|session|cookie|recognized_device|device|ip_address|two[-_]factor|password|submitted_to_advertisers|autofill|email|birthday|birth_date)[^/]*\.(?:json|html)$/;
  // Un chemin démesuré (aucun export n'en a) est écarté sans être examiné : il ne servirait qu'à figer l'appli
  const metaDenied = name => String(name || '').length > 1000 || META_DENY.test(pathKey(name));
  /* Date d'inscription et nom affiché, seuls champs décodés de profile_information.json (jamais e-mail, téléphone, naissance, adresse).
     La date identifie le compte d'un export à l'autre ; le nom sert le temps de l'import à savoir quels messages viennent de toi. */
  const META_PROFILE = /(^|\/)profile_information\/profile_information\.json$/;
  async function metaProfile(zips) {
    const out = { since: 0, name: '' };
    const keep = (k, v) => {
      if (/^registration_timestamp$|registration|inscription/i.test(k)) { const t = normTs(v); if (t) out.since = t * 1000; }
      else if (/^(?:full_name|full name|nom complet)$/i.test(k) && typeof v === 'string') out.name = nameExact(v).slice(0, 200);
    };
    for (const z of zips) for (const e of z.entries) {
      if (!META_PROFILE.test(pathKey(e.name))) continue;
      try {
        await jsonDeep(await entryStream(z.file, e), items => { for (const [p, v, k] of items) { if (k === 's') keep(p[p.length - 1], v); else for (const q of lvPairs(v)) keep(q.path[q.path.length - 1] || '', q.v); } },
          (p, t) => (t === 'a' ? (p[p.length - 1] === 'label_values' ? 1 : 0) : t === 's' ? /^(?:registration_timestamp|full_name)$/.test(p[p.length - 1]) : p.length < 3 ? 2 : 0), 500, fixMoji);
      } catch (_) { /* sans profil : l'import continue, le propriétaire est déduit des discussions */ }
    }
    return out;
  }
  // Début d'un fichier du ZIP, pour un ZIP que ses chemins ne disent pas (discussions chiffrées de Messenger, des fichiers à plat ; discussion
  // WhatsApp dont le fichier a été renommé)
  async function sniff(z) {
    const at = re => z.entries.find(x => re.test(x.name) && !metaDenied(x.name)), e = z.single ? null : at(/^[^/]+(?:\/[^/]+)?\.json$/i) || at(/^(?!__MACOSX\/)[^/]+(?:\/[^/]+)?\.txt$/i); // jamais un fichier au nom sensible
    if (!e || z.head) return;
    let rd = null, t = '';
    try { rd = (await entryStream(z.file, e)).pipeThrough(new TextDecoderStream('utf-8')).getReader(); while (t.length < 4096) { const { value, done } = await rd.read(); if (done) break; t += value; } } catch (_) { /* illisible : signalé plus loin */ }
    if (rd) rd.cancel().catch(() => { /* déjà fini */ });
    z.head = t.slice(0, 65536); z.headOf = e.name;
  }
  // Ajout sans doublon par paquets, commun aux modules récents : clés déjà en base (lues groupe par groupe, sur la seule plage de
  // dates utile) écartées. g : champ du groupe ; over(r) : élément connu à remettre à jour. Rend { groupe: ajouts }
  async function addFresh(db, store, recs, g, over) {
    const added = dict();
    if (!recs.length) return added;
    const keyOf = r => [r.a, r[g], r.tm, r.h].join('\u0001'), uniq = new Map(), groups = new Map(), known = new Set();
    for (const r of recs) { const k = keyOf(r); if (!uniq.has(k)) uniq.set(k, r); }
    for (const r of uniq.values()) { const L = groups.get(r[g]); if (L) L.push(r); else groups.set(r[g], [r]); }
    for (const [k, L] of groups) {
      let lo = Infinity, hi = -Infinity;
      for (const r of L) { if (r.tm < lo) lo = r.tm; if (r.tm > hi) hi = r.tm; }
      for (const q of await reqP(db.transaction(store).objectStore(store).getAllKeys(IDBKeyRange.bound([L[0].a, k, lo], [L[0].a, k, hi, []])))) known.add(q.join('\u0001'));
    }
    const fresh = [], upd = [];
    for (const [k, r] of uniq) { if (!known.has(k)) fresh.push(r); else if (over && over(r)) upd.push(r); }
    if (!fresh.length && !upd.length) return added;
    const t = db.transaction(store, 'readwrite'), os = t.objectStore(store);
    for (const r of fresh) { os.put(r); added[r[g]] = (added[r[g]] || 0) + 1; }
    for (const r of upd) os.put(r);
    await txDone(t);
    return added;
  }
  const IG_DETECT = /(^|\/)(personal_information|connections\/followers_and_following|your_instagram_activity|logged_information|ads_information|security_and_login_information|apps_and_websites_off_of_instagram|preferences\/your_topics)\/|(^|\/)messages\/(inbox|message_requests)\/[^/]+\/message_\d+\.json$/;
  const SNAP_DETECT = /(^|\/)json\/(account|account_history|chat_history|snap_history|memories_history|friends|user_profile|location_history|bitmoji)\.json$|(^|\/)(chat_media|memories)\/[^/]+\.(jpe?g|png|mp4|webp)$/;
  // TikTok : analysé depuis la 5.2 par son module (tt-engine.js), qui remplace l'entrée ci-dessous ; sans lui (module absent),
  // l'archive JSON ou TXT est seulement reconnue et refusée poliment. Seuls les chemins et, pour un fichier seul, son nom et son début comptent.
  const TT_JSON = /(^|\/)user_data(?:_tiktok)?\.json$/;
  const TT_TXT = /(^|\/)(?:activity|your activity|direct messages?|profile|comments?|video|ads and data|app settings|tiktok live|tiktok shopping)\/(?:[^/]+\/)?(?:video browsing history|browsing history|watch history|like list|favorite videos|search history|follower list|following list|login history|profile info|chat history[^/]*|comments|share history|hashtag)\.txt$/;
  const TT_HEAD = /"(?:Video Browsing History|VideoList|ItemFavoriteList|ProfileMap|FansList|Like List|Your Activity|Watch History)"\s*:/;
  function tiktokDetect(z) {
    if (z.single) return /(^|\/)user_data(?:_tiktok)?\.json$/i.test(z.name) || (/^\s*\{/.test(z.head || '') && TT_HEAD.test(z.head || '') && /tiktok/i.test(z.head || '')) ? 45 : 0;
    let s = /tiktok/i.test(z.name) ? 20 : 0, hit = 0;
    for (const e of z.entries) { const p = pathKey(e.name); if (TT_JSON.test(p)) { s += 40; hit++; } else if (TT_TXT.test(p)) { s += 3; hit++; } }
    return hit ? s : 0;
  }
  const tiktokNote = z => (z.single || z.entries.some(e => TT_JSON.test(pathKey(e.name)))
    ? $t('Garde-la telle quelle : la 5.2 la lira sans rien changer.')
    : $t("Elle est au format TXT : pour la 5.2, redemande-la au format JSON (TikTok › Paramètres et confidentialité › Compte › Télécharger tes données)."));
  const PLATS = [
    { id: 'instagram', label: 'Instagram', short: 'Instagram', ready: true, native: true,
      // Le contenu décide (5.4.1) : le nom « instagram-… » ne pèse que s'il est confirmé, ou si l'archive ne ressemble à aucune autre
      detect: z => { if (z.single || isFbZip(z)) return 0; const k = z.entries.reduce((t, e) => t + (IG_DETECT.test(pathKey(e.name)) ? 1 : 0), 0); return k + (/^instagram-/i.test(z.name) ? (k ? 50 : 1) : 0); } },
    // Snapchat : analysé depuis la 5.1 par son module (snap-engine.js), qui remplace cette entrée ; sans lui, archive reconnue et refusée
    { id: 'snapchat', label: 'Snapchat', short: 'Snapchat', ready: false, soon: '5.1',
      detect: z => (z.single ? 0 : z.entries.reduce((t, e) => t + (SNAP_DETECT.test(pathKey(e.name)) ? 1 : 0), 0)) },
    // TikTok : analysé par son module depuis la 5.2 (tt-engine.js), qui remplace cette entrée
    { id: 'tiktok', label: 'TikTok', short: 'TikTok', ready: false, soon: '5.2', detect: tiktokDetect, note: tiktokNote },
    // Facebook et Messenger : analysés par leurs modules depuis la 5.3 (fb-engine.js, ms-engine.js), qui remplacent ces entrées
    { id: 'facebook', label: 'Facebook', short: 'Facebook', ready: false, soon: '5.3', detect: z => (isFbZip(z) ? 1000 : 0) },
    { id: 'messenger', label: 'Messenger', short: 'Messenger', ready: false, soon: '5.3', detect: () => 0 },
  ];
  // Toutes les plateformes d'une archive : une seule en général ; Facebook et Messenger ensemble quand le ZIP de Meta contient les deux
  const platsOf = (z, p) => [p.id, ...PLATS.filter(q => q !== p && q.ready && q.family && q.family === p.family && q.detect(z) > 0).map(q => q.id)];
  const platOf = id => PLATS.find(p => p.id === id) || null;
  function detectPlatform(z) {
    let best = null, bs = 0;
    for (const p of PLATS) { let s = 0; try { s = p.detect(z) || 0; } catch (_) { s = 0; } if (s > bs) { bs = s; best = p; } }
    return best;
  }
  /* ---------- Archive au mauvais format (5.2.2) ----------
   * Pages web (.html) au lieu du JSON, ou TXT pour TikTok : reconnues avant toute écriture, pour que l'interface l'explique
   * et donne la marche à suivre. L'historique YouTube en HTML reste lu (5.1), et Netflix n'exporte que des tableaux (5.5) : ils ne sont
   * jamais signalés ici.
   * Rend { fmt: 'html' | 'txt', plat: plateforme ou null si rien ne permet de la dire }, ou null si le format convient. */
  const HTML_FILE = /\.x?html?$/i;
  const noJson = z => z.plat === 'youtube' || z.plat === 'netflix' || z.plat === 'whatsapp'; // archives utiles même sans un seul fichier JSON
  const htmlHead = h => /^\s*(?:<\?xml[^>]*>\s*)?<(?:!doctype\s+html|html)\b/i.test(String(h || '').replace(/^\uFEFF/, ''));
  function guessPlat(txt) {
    const t = pathKey(txt), at = [['whatsapp', /whatsapp/], ['instagram', /instagram/], ['messenger', /messenger/], ['facebook', /facebook/], ['snapchat', /snapchat|mydata[~_-]?\d/], ['tiktok', /tiktok/], ['netflix', /netflix/], ['youtube', /youtube|takeout/]].filter(([, re]) => re.test(t));
    return at.length === 1 ? at[0][0] : null;
  }
  function wrongFormat(z, all) {
    if (z.own) return null;
    if (z.single) {
      if (z.plat || !(HTML_FILE.test(z.name) || htmlHead(z.head))) return null;
      const plat = guessPlat(z.name) || guessPlat((z.head || '').slice(0, 20000));
      return plat === 'netflix' || plat === 'whatsapp' ? null : { fmt: 'html', plat }; // ni l'un ni l'autre n'existe en JSON : le message ordinaire dit quoi choisir
    }
    if (z.err || noJson(z)) return null;
    const has = (y, re) => y.entries.some(e => re.test(e.name));
    if (has(z, /\.json$/i)) return null;
    if (z.plat === 'tiktok') return has(z, /\.txt$/i) ? { fmt: 'txt', plat: 'tiktok' } : null;
    if (!has(z, HTML_FILE)) return null;
    // Snapchat découpe un gros export en « mydata~123.zip », « mydata~123-2.zip »… : le JSON peut être dans une autre partie
    const stem = y => { const q = partOf(y.name); return q ? q.stem : pathKey(y.name).replace(/\.zip$/, '').replace(/-\d{1,3}$/, ''); };
    if (z.plat === 'snapchat' && (all || []).some(y => y !== z && y.plat === 'snapchat' && !y.single && stem(y) === stem(z) && has(y, /\.json$/i))) return null;
    return { fmt: 'html', plat: z.sure ? z.plat : guessPlat(z.name) };
  }
  /* ---------- Archives en plusieurs parties (5.2.3) ----------
   * Chaque partie est un ZIP indépendant : elles se complètent, ensemble ou l'une après l'autre. Le nom dit seulement laquelle
   * c'est. Rend { stem, n, of } (nom commun, numéro, nombre total s'il est écrit), ou null si le nom n'est pas numéroté :
   *   « …-part-2.zip », « …_part_2_of_5.zip », « takeout-20261220T101010Z-002.zip », « takeout-…Z-2-001.zip »,
   *   « mydata~1712345678901-2.zip » (la première n'est pas numérotée), « export-002.zip ».
   * Une date (« …-2026-12-19.zip ») ou un horodatage n'est jamais pris pour un numéro. */
  function partOf(name) {
    const s = pathKey(name).slice(-200).replace(/\.(?:zip|tgz)$/, '').replace(/(?<!\s)\s*\(\d{1,3}\)$/, '').trim();
    let m;
    if ((m = s.match(/^(takeout-\d{8}t\d{6}z)-(\d{1,3})-(\d{3})$/))) return { stem: m[1] + '-' + m[2], n: +m[3], of: 0, alt: { stem: m[1], n: +m[2] } };
    if ((m = s.match(/(?<![a-z])(?:part|partie)[-_. ]?(\d{1,3})(?:[-_. ]?(?:of|sur|de)[-_. ]?(\d{1,3}))?$/)) && +m[1]) return { stem: s.slice(0, m.index).replace(/[-_. ]$/, ''), n: +m[1], of: +m[2] || 0 };
    if ((m = s.match(/^(mydata[~_-]?\d{10,13})(?:-(\d{1,3}))?$/))) return { stem: m[1], n: +(m[2] || 1) };
    if ((m = s.match(/^(.*[^\d]|.*\d[tz])[-_](0\d\d)$/)) && +m[2]) return { stem: m[1].replace(/[-_]$/, ''), n: +m[2] };
    if ((m = s.match(/^(takeout-\d{8}t\d{6}z)-(\d{3})$/))) return { stem: m[1], n: +m[2] };
    return null;
  }
  // Numéros qui manquent. names : fichiers choisis ; known : parties déjà importées auparavant (elles comptent comme présentes)
  function missingParts(names, known) {
    const G = new Map(), all = (names || []).concat(known || []).map(partOf).filter(Boolean);
    // « takeout-…Z-2-001.zip » : c'est le premier nombre qui compte les parties, sauf si le second monte lui aussi
    const deep = new Set(all.filter(q => q.alt && q.n > 1).map(q => q.alt.stem));
    const add = (nm, now) => { let q = partOf(nm); if (!q) return; if (q.alt && !deep.has(q.alt.stem)) q = q.alt; let g = G.get(q.stem); if (!g) G.set(q.stem, (g = { stem: q.stem, have: new Set(), now: new Set(), of: 0 })); g.have.add(q.n); if (now) g.now.add(nm); if (q.of) g.of = Math.max(g.of, Math.min(q.of, 999)); };
    for (const nm of names || []) add(nm, true);
    for (const nm of known || []) add(nm, false);
    const out = [];
    for (const g of G.values()) {
      if (!g.now.size) continue;
      const max = Math.max(g.of, ...g.have), miss = [];
      for (let k = 1; k <= max; k++) if (!g.have.has(k)) miss.push(k);
      if (miss.length) out.push({ stem: g.stem, names: [...g.now], have: [...g.have].sort((x, y) => x - y), missing: miss });
    }
    return out;
  }

  /* ---------- Le code de Miroir pris pour une archive (5.3.1) ----------
   * Un script, la feuille de style ou la page de l'appli, ou le ZIP de son dépôt GitHub (« miroir-main.zip ») : refusé avant toute
   * écriture. Un script n'est reconnu que par son contenu, une page par son titre et ses scripts, un ZIP par sa racine : une
   * discussion qui parle de Miroir, ou un Takeout qui contient une copie du dépôt, n'est jamais pris pour lui. */
  const OWN_FILES = ['engine.js', 'app.js', 'sw.js', 'manifest.webmanifest'];
  function ownCode(z) {
    if (!z.single) { const L = new Set((z.entries || []).map(x => x.name)); return OWN_FILES.every(f => L.has((z.prefix || '') + f)); }
    const h = String(z.head || '');
    if (/\.(?:m?js|css)$/i.test(z.name)) return /^\uFEFF?\s{0,20}\/[*/][^\n]{0,80}\bMiroir\b/.test(h) || /\b(?:engineMain|miroirEggs|miroirSecrets|MIROIR_UI|MIROIR_MODULES)\b/.test(h);
    if (!HTML_FILE.test(z.name) && !htmlHead(h)) return false;
    return /<title>Miroir\b/.test(h) && (/<script src="[^"]{0,300}\bengine\.js"/.test(h) || h.includes('href="https://keko47.github.io/miroir/site/"'));
  }

  const isZipFile = async f => /\.zip$/i.test(f.name) || (f.size >= 4 && (await peekText(f, 2)) === 'PK');

  async function runImport(files, io) {
    const all = [];
    for (let i = 0; i < files.length; i++) {
      const f = files[i];
      io.progress({ phase: 'scan', text: $t`Lecture du sommaire de ${f.name}`, done: i, total: files.length });
      const z = { file: f, name: f.name, size: f.size, err: null, info: null, plat: null };
      try {
        if (/\.(?:z\d\d|zip\.\d{3})$/i.test(f.name)) throw new Error($t('Morceau d\'une archive coupée en volumes : réunis-les d\'abord en un seul ZIP avec une appli de décompression, puis importe-le.'));
        if (await isZipFile(f)) {
          // Sommaire seul (fin de l'archive) : ni les photos ni les vidéos ne sont lues
          z.entries = await readZipIndex(f);
          z.prefix = commonPrefix(z.entries);
          if (!detectPlatform(z)) await sniff(z);
        } else {
          z.single = true;
          z.head = await peekText(f, 65536);
          z.entries = [singleEntry(f)];
          z.prefix = '';
        }
        z.own = ownCode(z);
        const p = z.own ? null : detectPlatform(z);
        if (z.own) { z.err = $t("C'est le code de Miroir, pas une archive de tes données. Rien n'en a été importé."); z.guard = 'miroir'; }
        else if (p && !p.ready) z.err = $t`Archive ${p.label} reconnue : son analyse arrive avec Miroir ${p.soon}. Rien n'a été importé.` + (p.note ? ' ' + p.note(z) : '');
        else if (p) { z.plat = p.id; z.plats = platsOf(z, p); z.sure = true; }
        else if (z.single) z.err = /^\s*\{/.test(z.head) && /"[A-Za-z0-9._]{1,30}"\s*:\s*"[^"]*"\s*[,}]/.test(z.head.slice(0, 400)) && !/"(header|title|titleUrl)"/.test(z.head)
          ? $t("Ce fichier ressemble à un annuaire (pseudo → nom) : importe-le dans Réglages › Annuaire local.")
          : $t('Fichier non reconnu : pour Instagram, choisis le ZIP de l\'export ; pour YouTube, le ZIP Google Takeout ou watch-history (.json ou .html) ; pour Snapchat, le ZIP « mydata » ou un de ses fichiers JSON ; pour TikTok, le ZIP « TikTok_Data » au format JSON ou user_data_tiktok.json ; pour Facebook et Messenger, le ZIP de Meta au format JSON ; pour Netflix, le ZIP reçu par e-mail ou NetflixViewingHistory.csv ; pour WhatsApp, le .txt ou le .zip d\'une discussion exportée.');
        else if (z.entries.some(e => /^takeout\//i.test(e.name))) z.err = $t("Archive Google Takeout sans YouTube : dans Takeout, coche « YouTube et YouTube Music ».");
        else z.plat = 'instagram'; // format inconnu : lu comme Instagram, comme avant la 5.0 (aucune régression)
      } catch (e) { z.err = why(e); z.guard = e.guard; }
      all.push(z);
    }
    const errOf = () => all.filter(z => z.err).map(z => Object.assign({ name: z.name, err: z.err }, z.guard ? { guard: z.guard } : null));
    // 5.2.2 : pages web au lieu du JSON (ou TXT pour TikTok), signalées avant la moindre écriture. S'il y a aussi des fichiers
    // lisibles dans la sélection, c'est toi qui décides de les importer ou de tout arrêter.
    const bad = all.map(z => ({ z, b: wrongFormat(z, all) })).filter(x => x.b);
    const format = bad.map(({ z, b }) => Object.assign({ name: z.name }, b));
    for (const { z, b } of bad) {
      const p = platOf(b.plat);
      z.err = $t`Archive${p ? ' ' + p.label : ''} au format ${b.fmt.toUpperCase()} : Miroir a besoin du format JSON. Rien n'en a été importé.`;
    }
    if (bad.length) {
      // Une partie qui ne contient que des photos n'a rien à apporter seule
      const rest = all.filter(z => !z.err && (z.single || noJson(z) || z.entries.some(e => /\.json$/i.test(e.name))));
      const go = rest.length ? await io.ask({ kind: 'format', files: format, rest: rest.map(z => z.name) }) : false;
      if (!go) return { results: [], mods: [], cancelled: !!rest.length, errors: errOf(), format };
    }
    // 5.2.3 : bombe ZIP ou clé JSON piégée → fichier refusé ici, avant la moindre écriture
    for (const z of all) {
      if (z.err) continue;
      const L = (z.plats || [z.plat]).map(platOf).filter(P => P && P.wants), wanted = L.length ? e => L.some(P => P.wants(e, z)) : e => z.single || /\.json$/i.test(e.name);
      let last = 0, R = null;
      try { R = await guardArchive(z, wanted, (b, t) => { const now = Date.now(); if (now - last > 120) { last = now; io.progress({ phase: 'scan', text: $t`Contrôle de ${z.name}`, done: b, total: t, bytes: b, totalBytes: t }); } }); }
      catch (e) { z.err = why(e); z.guard = e.guard; }
      if (R && R.n && !R.ok) z.err = deadZip(z, R); // rien de lisible : refusée ici, base intacte
    }
    if (all.length && all.every(z => z.err)) return { results: [], mods: [], errors: errOf(), format };
    const db = await openDB();
    // Parties manquantes (1 et 3 sans la 2) : dit avant d'écrire, en comptant les parties importées une autre fois
    const readable = all.filter(z => !z.err);
    const known = [];
    for (const s of ['imports', ...PLATS.filter(p => p.accStore && !p.noParts).map(p => p.accStore)]) for (const r of await getAll(db, s)) for (const i of s === 'imports' ? [r] : r.imports || []) if (Array.isArray(i.parts) && i.complete !== false) known.push(...i.parts);
    // Une discussion WhatsApp tient dans un fichier : « Promo-002 » y est un nom de groupe, pas un numéro
    const whole = z => { const p = platOf(z.plat); return !!p && !!p.noParts; }, gaps = missingParts(readable.filter(z => !whole(z)).map(z => z.name), known.concat(all.filter(z => z.err && !whole(z)).map(z => z.name)));
    if (gaps.length && !(await io.ask({ kind: 'parts', gaps }))) { db.close(); return { results: [], mods: [], cancelled: true, errors: errOf(), format }; }
    for (const z of readable) z.gap = gaps.find(g => g.names.includes(z.name)) || null;
    for (const i of await getAll(db, 'imports')) if (!i.complete) await deleteImport(db, i.id);
    // Instagram : choix « Depuis le début » / « Période partielle » demandé avant toute écriture ;
    // l'annuler annule tout l'import (aucune plateforme n'est touchée)
    const igZ = all.filter(z => !z.err && z.plat === 'instagram');
    const ig = igZ.length ? await igPrepare(db, igZ, io) : null;
    if (ig && ig.cancelled) { db.close(); return { results: [], mods: [], cancelled: true, errors: errOf(), format }; }
    const out = { results: [], mods: [], errors: [] }, isQuota = e => !!e && (e.name === 'QuotaExceededError' || /quota/i.test(e.message || ''));
    const jobs = PLATS.filter(p => !p.native && p.ready).map(p => ({ p, zs: all.filter(z => !z.err && (z.plats || [z.plat]).includes(p.id)) })).filter(j => j.zs.length);
    // 5.5 : un module peut lire et poser sa question avant la moindre écriture (profils de Netflix) ; l'annuler annule tout l'import, comme Instagram
    for (const j of jobs) {
      if (!j.p.prepare) continue;
      try { j.plan = await j.p.prepare(db, j.zs, io); } catch (e) { out.errors.push({ name: j.p.label, err: why(e) }); j.off = true; }
      if (j.plan && j.plan.cancelled) { db.close(); return { results: [], mods: [], cancelled: true, errors: errOf(), format }; }
    }
    if (ig && ig.groups.length) Object.assign(out, await igRun(db, ig, io));
    for (const { p, zs, plan, off } of jobs) {
      if (off) continue;
      try { out.mods.push(Object.assign({ plat: p.id, label: p.label }, await p.importArchives(db, zs, io, plan))); }
      catch (e) { if (isQuota(e)) throw e; out.errors.push({ name: p.label, err: why(e) }); }
    }
    db.close();
    out.errors = errOf().concat(out.errors);
    if (format.length) out.format = format;
    if (gaps.length) out.gaps = gaps;
    out.odd = all.reduce((t, z) => t + ((z.entries && z.entries.odd) || 0), 0);
    return out;
  }

  // Instagram, 1re partie : compte de chaque ZIP, regroupement par export, résumé et choix du mode d'import
  async function igPrepare(db, zips, io) {
    for (const z of zips) {
      try {
        const m = z.name.match(/instagram-([A-Za-z0-9._]{1,30})-(\d{4}-\d{2}-\d{2})/i);
        if (m) { z.hintUser = m[1]; z.date = m[2]; }
        const json = z.entries.filter(e => /\.json$/i.test(e.name));
        if (!json.length) {
          z.err = z.entries.some(e => /\.html?$/i.test(e.name))
            ? $t('Export au format HTML : redemande-le au format JSON (« format de fichier de données »).')
            : (z.entries.find(e => /\.zip$/i.test(e.name)) || {}).name ? $t('Ce ZIP en contient un autre : décompresse-le une fois, puis importe celui qui est à l\'intérieur, sans l\'ouvrir.')
              : $t('Aucune donnée reconnue dans ce ZIP (ni fichier JSON, ni export Google Takeout ou Netflix, ni discussion WhatsApp). Si c\'est une partie qui ne contient que des photos ou des vidéos, importe-la avec les autres.');
        }
        // Profil Instagram, jamais celui de Threads (même nom de fichier, ailleurs dans l'archive)
        const pis = json.filter(e => /(^|\/)personal_information\.json$/i.test(e.name) && !isThreadsPath(e.name));
        const pe = pis.find(e => /personal_information\/personal_information\.json$/i.test(e.name)) || pis[0];
        // Profil illisible : le nom de l'archive ou ta réponse dit à quel compte elle appartient ; le reste s'importe (signalé à la lecture)
        if (pe) try { z.info = personalInfo(JSON.parse(fixMoji(await readEntryText(z.file, pe)))); } catch (_) { z.info = null; }
      } catch (e) { z.err = why(e); }
    }
    const ok = zips.filter(z => !z.err);
    for (const z of ok) z.acc = (z.info && z.info.u) || z.hintUser || null;
    const known = [...new Set(ok.map(z => z.acc).filter(Boolean))];
    const inDb = (await getAll(db, 'accounts')).map(a => a.u);
    for (const z of ok) {
      if (z.acc) continue;
      if (known.length === 1) { z.acc = known[0]; continue; }
      const ans = await io.ask({ kind: 'account', zip: z.name, options: [...new Set([...known, ...inDb])] });
      if (!ans) { z.err = $t('Ignoré : aucun compte choisi.'); continue; }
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
    if (!groups.size) return { groups: [] };

    // Ce que contient chaque export, et indices pour repérer une période partielle
    const summaries = [];
    for (const g of groups.values()) {
      const all = g.parts.flatMap(z => z.entries.map(e => ({ z, e, p: z.prefix && e.name.startsWith(z.prefix) ? e.name.slice(z.prefix.length) : e.name })));
      const json = all.filter(x => /\.json$/i.test(x.p));
      const sum = {
        key: g.key, acc: g.acc, date: g.date, parts: g.parts.map(z => z.name), size: g.parts.reduce((a, z) => a + z.size, 0),
        rels: json.some(x => isFollowPath(x.p)), acts: json.some(x => actKind(baseOf(x.p))), msgs: json.some(x => isMsgPath(x.p)),
        followers: null, minFollow: 0, prev: null, warn: null, gap: [...new Set(g.parts.flatMap(z => (z.gap ? z.gap.missing : [])))],
      };
      // Listes d'abonnés numérotées (followers_1, followers_3…) dont un numéro manque : même prudence
      const fn = json.map(x => (isThreadsPath(x.p) ? null : x.p.match(/(?:^|\/)followers_(\d{1,3})\.json$/i))).filter(Boolean).map(m => +m[1]);
      sum.cut = fn.length > 0 && new Set(fn).size < Math.max(...fn);
      const fl = json.filter(x => !isThreadsPath(x.p) && /(^|\/)followers(_\d+)?\.json$/i.test(x.p));
      if (fl.length) {
        let n = 0, min = Infinity;
        for (const x of fl) {
          try {
            const [, items] = relLists(JSON.parse(fixMoji(await readEntryText(x.z.file, x.e))), baseOf(x.p))[0] || [null, []];
            for (const it of items) { const r = relItem(it); if (r) { n++; if (r.ts && r.ts < min) min = r.ts; } }
          } catch (_) { sum.bad = true; /* l'erreur sera signalée à l'import */ }
        }
        sum.followers = n; sum.minFollow = min === Infinity ? 0 : min;
      }
      const prevSnap = latest((await getAll(db, 'snaps', g.acc, 'acc')).filter(s => s.date !== g.date && (!g.date || s.date < g.date)));
      if (prevSnap) sum.prev = { date: prevSnap.date, followers: prevSnap.stats.followers };
      const ref = g.date ? new Date(g.date + 'T12:00:00').getTime() / 1000 : Date.now() / 1000;
      const recent = sum.minFollow && sum.minFollow > ref - 400 * 86400;
      if (sum.followers != null && recent && sum.prev && sum.followers < 0.7 * sum.prev.followers) {
        sum.warn = $t`Nettement moins d'abonnés que le dernier instantané (${sum.followers} contre ${sum.prev.followers}) et aucun abonnement de plus de 13 mois : ça ressemble à un export « Dernière année ».`;
      } else if (sum.followers != null && recent && !sum.prev && sum.followers >= 30) {
        sum.warn = $t('Tous les abonnements de cet export datent de moins de 13 mois. Si tu as demandé une période limitée à Instagram, choisis « Période partielle ».');
      }
      // Liste vide alors que tu avais des abonnés (5.4.1) : le plus souvent, un export limité ou un fichier vide
      if (sum.bad) { sum.followers = null; sum.safe = true; sum.warn = $t('Un fichier de la liste d\'abonnés est abîmé, illisible. « Période partielle » est choisie par prudence (aucun faux départ). Pour un nouvel instantané, retélécharge l\'archive.'); }
      else if (sum.followers === 0 && sum.prev && sum.prev.followers > 0) { sum.safe = true; sum.warn = $t`La liste d'abonnés de cet export est vide, alors que le dernier instantané en comptait ${sum.prev.followers}. « Période partielle » est choisie par prudence (aucun faux départ).`; }
      // Une liste d'abonnés incomplète ferait croire à des départs : « Période partielle » est alors proposée d'office
      if (sum.rels && (sum.gap.length || sum.cut)) {
        sum.safe = true;
        sum.warn = $t`${sum.gap.length ? $t`Il manque ${sum.gap.length > 1 ? $t('les parties') : $t('la partie')} ${sum.gap.join(', ')}` : $t('Il manque un fichier de la liste d\'abonnés')} : la liste peut être incomplète. « Période partielle » est choisie par prudence (aucun faux départ). Quand tu auras toutes les parties, réimporte-les ensemble pour un instantané complet.`;
      }
      summaries.push(sum);
    }
    const plan = await io.ask({ kind: 'plan', groups: summaries });
    if (!plan) return { cancelled: true, groups: [] };
    return { groups: [...groups.values()], plan };
  }
  // Instagram, 2e partie : import de chaque export (du plus ancien au plus récent), puis statistiques et liens
  async function igRun(db, prep, io) {
    const results = [], touched = new Set(), { plan } = prep;
    const ordered = prep.groups.slice().sort((a, b) => String(a.date).localeCompare(String(b.date)));
    for (const g of ordered) {
      const mode = (plan.modes && plan.modes[g.key]) === 'partial' ? 'partial' : 'full';
      results.push(await importGroup(db, g, mode, io));
      touched.add(g.acc);
    }
    for (const a of touched) await aggregate(db, a, io);
    const links = await computeLinksAll(db);
    return { results, links };
  }

  function sigOf(parts, title) {
    const ks = (parts || []).map(nameKey);
    if (!ks.length || ks.some(k => !k)) return ''; // un nom réduit à rien (émojis seuls) ne sert pas à reconnaître une conversation
    return ks.sort().join(',') + '|' + nameKey(title);
  }
  function resolveConv(st, folder, parts, title) {
    const num = (folder.match(/_(\d{5,})$/) || [])[1];
    const cand = num || folder;
    if (st.byC.has(cand)) return cand;
    if (st.byFolder.has(folder)) return st.byFolder.get(folder);
    const sg = sigOf(parts, title);
    const free = sg ? (st.bySig.get(sg) || []).filter(c => !st.claimed.has(c)) : [];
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
      size: parts.reduce((a, z) => a + z.size, 0), jsonSize: 0, jsonCount: 0, mediaSize: 0, mediaCount: 0, media: dict(), dup: 0, errors: [],
    };
    await putOne(db, 'imports', imp);

    const byPath = new Map();
    for (const z of parts) {
      for (const e of z.entries) {
        const p = z.prefix && e.name.startsWith(z.prefix) ? e.name.slice(z.prefix.length) : e.name;
        if (!/\.json$/i.test(p)) {
          imp.mediaSize += e.usize; imp.mediaCount++;
          const top = p.split('/')[0];
          const m = imp.media[top] || (imp.media[top] = { n: 0, size: 0 }); // imp.media : sans prototype (un dossier « __proto__ » reste un nom)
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
    /* Une liste d'abonnés ou d'abonnements illisible ferait passer tout le monde pour parti (5.4.1) : pas d'instantané cette fois,
       les personnes lisibles sont gardées comme dans une période partielle. */
    let relBad = false;
    if (mode === 'full') for (const x of list.filter(y => isFollowPath(y.p))) {
      try { if (!relLists(JSON.parse(fixMoji(await readEntryText(x.z.file, x.e))), baseOf(x.p)).some(([, L]) => Array.isArray(L))) relBad = true; } catch (_) { relBad = true; }
    }
    if (mode === 'full' && hasFollow && !relBad) {
      const same = (await getAll(db, 'snaps', acc, 'acc')).find(s => s.date === date);
      snapId = same ? same.id : id;
    }
    const convs = await getAll(db, 'convs', prefix(acc));
    const byC = new Map(convs.map(c => [c.c, c]));
    const byFolder = new Map(), bySig = new Map();
    for (const c of convs) {
      for (const f of c.folders || []) byFolder.set(f, c.c);
      const sg = sigOf(c.parts, c.title);
      if (!sg) continue;
      if (!bySig.has(sg)) bySig.set(sg, []);
      bySig.get(sg).push(c.c);
    }
    const rawdates = bare(await kvGet(db, 'rawdate|' + acc)) || dict();
    const count3 = async () => ({ act: await countOf(db, 'act', prefix(acc)), msg: await countOf(db, 'msg', prefix(acc)), ev: await countOf(db, 'ev', prefix(acc)) });
    const before = await count3();
    // Entrées de journal que cet import va déplacer vers l'activité ou les relations : comptées à part, ce ne sont pas des pertes
    const movedNow = async () => { let t = 0; for (const b of MOVED_BASES) t += await countOf(db, 'ev', prefix(acc, b)); return t; };
    const movedBefore = await movedNow();
    const st = {
      acc, mode, snapId, older, date, relSeen: new Set(), occ: new Map(), threads: new Map(), claimed: new Set(),
      byC, byFolder, bySig, rawdates, rawChanged: false, renamed: 0, hasRels: false, hasActs: false, hasMsgs: false, relx: 0, anon: {}, htags: new Map(),
    };
    const sink = new Sink(db, older);
    const totalBytes = list.reduce((a, x) => a + x.e.csize, 0) || 1;
    let doneBytes = 0, done = 0, lastPost = 0;
    await pool(list, 4, async item => {
      let json, read = false;
      try { json = JSON.parse(fixMoji(await readEntryText(item.z.file, item.e))); read = true; } catch (err) { imp.errors.push(item.p + ' : ' + why(err)); }
      // Un fichier à la structure anormale est signalé et n'arrête pas les autres
      if (read) try {
        if (!json || typeof json !== 'object') throw new Error($t('contenu inattendu'));
        if (tooDeep(json, LIMITS.depth)) throw new Error($t('structure anormalement imbriquée, fichier ignoré'));
        st.known = await evKnown(db, acc, evKey(item.p));
        handleFile(id, item.p, json, item.e, st, sink);
      } catch (err) { imp.errors.push(item.p + ' : ' + why(err)); }
      await sink.maybeFlush();
      doneBytes += item.e.csize; done++;
      const now = Date.now();
      if (now - lastPost > 120 || done === list.length) {
        lastPost = now;
        io.progress({ phase: 'import', acc, text: item.p, done, total: list.length, bytes: doneBytes, totalBytes });
      }
    });
    await sink.flush();
    if (st.htags.size) {
      const all = bare(await kvGet(db, 'htags|' + acc)) || dict();
      for (const [id, t] of st.htags) all[id] = t;
      await kvSet(db, 'htags|' + acc, all);
    }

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
      const F = new Map(), G = new Map(), cats = dict();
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
    if (info && info.u === acc && !older) {
      if (info.name) acct.name = info.name;
      // Public / Privé suit le vrai profil Instagram, sauf si tu l'as choisi toi-même dans Imports
      if (info.priv !== null) { acct.priv = info.priv; if (!acct.labelManual) acct.label = info.priv ? $k('Privé') : $k('Public'); }
    }
    if (!acct.label) acct.label = acct.priv === true ? $k('Privé') : acct.priv === false ? $k('Public') : null;
    await putOne(db, 'accounts', acct);
    if (st.rawChanged) await kvSet(db, 'rawdate|' + acc, rawdates);

    const after = await count3();
    const moved = movedBefore - (await movedNow());
    const added = { act: after.act - before.act, msg: after.msg - before.msg, ev: after.ev - before.ev + moved };
    const seen = { act: sink.done.act || 0, msg: sink.done.msg || 0, ev: sink.done.ev || 0 };
    Object.assign(imp, {
      complete: true, snap: snapId, added, seen, relx: st.relx, renamed: st.renamed, self, anon: st.anon, moved,
      kind: st.hasRels ? (st.hasActs || st.hasMsgs ? 'complet' : 'relations') : st.hasActs || st.hasMsgs ? 'activite' : 'autre',
    });
    await putOne(db, 'imports', imp);
    const sn = snapId ? await getOne(db, 'snaps', snapId) : null;
    return {
      acc, date, mode, older, parts: imp.parts.length, kind: imp.kind, snap: !!snapId, followers: sn ? sn.stats.followers : null,
      following: sn ? sn.stats.following : null, added, known: { act: seen.act - added.act, msg: seen.msg - added.msg, ev: seen.ev - added.ev },
      relx: st.relx, renamed: st.renamed, errors: imp.errors.length, bad: imp.errors.slice(0, 12), relBad, anon: st.anon, moved,
    };
  }

  function handleFile(impId, p, json, e, st, sink) {
    const base = baseOf(p), a = st.acc, thr = isThreadsPath(p);
    const inv = { s: impId, p, size: e.usize, csize: e.csize, kind: 'autre' };
    if (isMsgPath(p)) { handleMessages(p, json, st, sink, inv); sink.add('inv', inv); return; }
    Object.assign(inv, scanStats(json));
    inv.count = realCount(json, inv.count);
    // Squelette anonymisé du 1er élément (noms de champs et types, aucune valeur) : lisible même pour les gros fichiers
    const first = firstRecord(json);
    if (first !== undefined) inv.skel = skeleton(first);
    if (e.usize <= 700000 && (!st.older || !st.rawdates[p] || st.date >= st.rawdates[p])) {
      sink.add('rawx', { a, p, j: json, date: st.date });
      st.rawdates[p] = st.date; st.rawChanged = true;
    }
    if (e.usize <= 700000) inv.raw = true; // copie brute consultable dans le lecteur
    // Les fichiers de Threads (appli séparée) ne sont jamais mêlés aux relations ni à l'activité Instagram
    const rl = thr ? [] : relLists(json, base);
    if (rl.length) {
      inv.kind = 'rel';
      const rd = { n: 0, kept: 0, rej: 0 };
      for (const [c, items] of rl) {
        if (c === 'followers' || c === 'following') st.hasRels = true;
        for (const it of items) {
          rd.n++;
          const r = relItem(it);
          if (!r) { rd.rej++; if (!inv.skelRej) inv.skelRej = skeleton(it); continue; }
          rd.kept++;
          const key = c + '|' + r.u;
          if (st.relSeen.has(key)) continue;
          st.relSeen.add(key);
          if (st.snapId) sink.add('rels', { s: st.snapId, c, u: r.u, ts: r.ts });
          else { sink.add('relx', { a, c, u: r.u, ts: r.ts, date: st.date }); st.relx++; }
        }
      }
      inv.labs = labelInventory(rl[0][1]);
      // Liste que les versions précédentes rangeaient en journal : l'ancienne copie est retirée
      if (relFileCat(base)) sink.delRange('ev', prefix(a, base));
      inv.rd = rd;
      sink.add('inv', inv);
      return;
    }
    const kind = thr ? null : actKind(base);
    if (kind) {
      inv.kind = 'act';
      st.hasActs = true;
      const sub = kind === 'story' ? base : base === 'hype' ? 'hype' : '';
      const rd = { n: 0, kept: 0, anon: 0, rej: 0, dup: 0, coll: 0 };
      const firstById = new Map(), collN = new Map();
      const recs = recordsOf(json);
      for (const r of recs) {
        rd.n++;
        if (!r || typeof r !== 'object') { rd.rej++; continue; }
        // Rien n'est plus jeté : sans pseudo, l'élément est gardé avec un auteur inconnu.
        const v2 = !!ownerOfV2(r, kind);
        const u = ownerOf(r, kind) || '';
        const ts = tsOf(r), h = hrefOf(r), sc = shortcode(h);
        // Empreinte : type + date + publication (ou rang dans la seconde). Ni pseudo ni texte : ils peuvent changer.
        // Le rang des éléments que la V2 ne lisait pas suit une série à part : aucune empreinte V2 ne bouge.
        let id;
        if (sc && kind !== 'view') id = kind + '|' + sub + '|' + ts + '|' + sc;
        else {
          const ok = kind + '|' + sub + '|' + ts, ck = v2 ? ok : 'n|' + ok;
          const o = st.occ.get(ck) || 0;
          st.occ.set(ck, o + 1);
          id = ok + (v2 ? '|#' : '|#n') + o;
        }
        // Même publication, même seconde : doublon exact écarté, sinon deux likes distincts (deux commentaires du même reel)
        const prev = firstById.get(id);
        if (prev) {
          if (canon(prev) === canon(r)) { rd.dup++; continue; }
          const k = (collN.get(id) || 0) + 1;
          collN.set(id, k);
          id += '|#c' + k;
          rd.coll++;
        } else firstById.set(id, r);
        rd.kept++;
        if (!u) { rd.anon++; st.anon[kind] = (st.anon[kind] || 0) + 1; if (!inv.skelAnon) inv.skelAnon = skeleton(r); }
        const rec = { a, id, k: kind, u, ts };
        const x = textOf(r, kind); if (x) rec.x = x;
        if (h) rec.h = h;
        // Mots-dièse des publications aimées ou enregistrées (gardés à part : une publication déjà en base n'est pas réécrite)
        if (kind === 'like' || kind === 'saved') { const tg = tagsOf(r); if (tg.length) st.htags.set(id, tg.join(' ')); }
        if (sub) rec.sub = sub;
        sink.add('act', rec);
      }
      inv.labs = labelInventory(recs);
      // Fichiers que la V2 rangeait comme simples journaux : l'ancienne copie est retirée
      if (MOVED_TO_ACT.test(base)) sink.delRange('ev', prefix(a, base));
      inv.rd = rd;
      sink.add('inv', inv);
      return;
    }
    // Journaux horodatés (connexions, publicités vues, recherches…) : empreinte du contenu, car ils ne changent jamais
    if (base !== 'personal_information') {
      const recs = recordsOf(json).filter(r => r && typeof r === 'object');
      const dated = recs.filter(r => tsOfEv(r)).length;
      if (recs.length && dated >= recs.length / 2) {
        inv.kind = 'ev';
        // Rangés par chemin quand deux fichiers portent le même nom (threads/, subscriptions/, statistiques passées…)
        const f = evKey(p);
        inv.f = f;
        // 5.6 : les libellés de Meta entrent dans l'empreinte. Un compte passé du français à l'anglais donnerait donc une seconde copie de
        // chaque entrée : une entrée au même instant et aux mêmes valeurs, déjà en base sous d'autres libellés, est la même
        const ids = recs.map(r => h53(canon(r)));
        if (st.known) st.known.claim(ids);
        for (const [i, r] of recs.entries()) {
          const id = ids[i];
          if (st.known && st.known.twin(id, r)) continue;
          sink.add('ev', { a, f, id, ts: tsOfEv(r), j: r });
          if (f !== base) sink.del('ev', [a, base, id]); // copie rangée sous le seul nom de fichier par une version précédente
        }
        inv.rd = { n: recs.length, kept: recs.length };
        inv.labs = labelInventory(recs);
      } else if (recs.length) inv.rd = { n: recs.length, kept: 0, nodate: recs.length - dated };
    }
    sink.add('inv', inv);
  }

  function msgKind(m) {
    if (m.call_duration != null) return 'appel';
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
    for (const pp of json && Array.isArray(json.participants) ? json.participants : []) if (pp && typeof pp.name === 'string' && pp.name && !T.parts.includes(pp.name)) T.parts.push(pp.name);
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
      if (!x && m.share && typeof m.share.share_text === 'string') x = m.share.share_text;
      if (x) rec.x = x;
      if (rec.k === 'texte') rec.k = msgClass(rec);
      if (m.share && typeof m.share.link === 'string' && m.share.link) rec.l = m.share.link;
      if (Array.isArray(m.reactions) && m.reactions.length) rec.r = m.reactions.map(r => [String((r && r.reaction) || ''), String((r && r.actor) || '')]);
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
    io && io.progress({ phase: 'final', acc: a, text: $t('Calcul des statistiques et du texte de recherche…'), done: 0, total: 1, bytes: 0, totalBytes: 1 });
    const acct = (await getOne(db, 'accounts', a)) || { u: a, selfNames: [] };
    const self = new Set(acct.selfNames || []);
    const ownAccs = new Set((await getAll(db, 'accounts')).map(x => x.u));

    const acts = await getAll(db, 'act', prefix(a));
    const people = dict(), heat = new Array(168).fill(0), monthly = {}, totals = dict(), anon = dict();
    const owners = { like: new Map(), comment: new Map(), story: new Map() };
    // Horloge vue par Instagram : une carte par source (likes, stories ; messages et connexions plus bas)
    const clock = { like: new Array(168).fill(0), story: new Array(168).fill(0), msg: null, login: new Array(168).fill(0) };
    const htags = bare(await kvGet(db, 'htags|' + a)) || dict(), tagCount = new Map();
    let tagged = 0;
    for (const r of acts) {
      totals[r.k] = (totals[r.k] || 0) + 1;
      if ((r.k === 'like' || r.k === 'saved') && htags[r.id]) { tagged++; for (const t of htags[r.id].split(' ')) inc(tagCount, t); }
      if (r.k !== 'view' && r.ts) {
        heat[dayHour(r.ts)]++;
        if (r.k === 'like' || r.k === 'like_c') clock.like[dayHour(r.ts)]++;
        else if (r.k === 'story' || r.k === 'story_like') clock.story[dayHour(r.ts)]++;
        const k = ym(r.ts), mo = monthly[k] || (monthly[k] = dict());
        mo[r.k] = (mo[r.k] || 0) + 1;
      }
      // Auteur inconnu (compte supprimé, format sans pseudo) : compté partout sauf dans les classements de personnes
      if (!r.u) { anon[r.k] = (anon[r.k] || 0) + 1; continue; }
      const p = people[r.u] || (people[r.u] = { like: 0, like_c: 0, comment: 0, story_like: 0, story: 0, saved: 0, view: 0, last: 0 });
      p[r.k] = (p[r.k] || 0) + 1;
      if (r.k !== 'view' && r.ts > p.last) p.last = r.ts;
      if (r.k === 'like' || r.k === 'like_c') inc(owners.like, r.u);
      else if (r.k === 'comment') inc(owners.comment, r.u);
      else if (r.k === 'story' || r.k === 'story_like') inc(owners.story, r.u);
    }

    const convs = await getAll(db, 'convs', prefix(a));
    const wMine = new Map(), wAll = new Map(), eMine = new Map(), eAll = new Map(), mMonths = {}, mHeat = new Array(168).fill(0);
    let mTotal = 0, mMine = 0, firstMsg = 0, lastMsg = 0;
    const text = [], off = [], ci = [], tsA = [], oA = [], meA = [];
    let pos = 0;
    // Analyse fine (4.0) : totaux, délais, records, à l'échelle de tout l'historique
    const G = { sent: 0, recv: 0, relMe: 0, relThem: 0, wordsMe: 0, wordsThem: 0, lenMe: 0, nLenMe: 0, lenThem: 0, nLenThem: 0, night: 0, nightMe: 0,
      laughMe: 0, laughThem: 0, fmt: {}, longest: null, streak: null, silence: null };
    const rtMeAll = [], rtThemAll = [], dayAll = new Map();
    // Pseudos connus de ce compte (activité, relations) : servent d'indice pour relier les conversations
    const cand = new Set(Object.keys(people));
    for (const s of await getAll(db, 'snaps', a, 'acc')) for (const r of await getAll(db, 'rels', snapRange(s.id))) if (r.c !== 'hashtags') cand.add(r.u);
    for (const r of await getAll(db, 'relx', prefix(a))) if (r.c !== 'hashtags') cand.add(r.u);
    for (const u of ownAccs) cand.delete(u);

    for (let i = 0; i < convs.length; i++) {
      const c = convs[i];
      const msgs = await getAll(db, 'msg', prefix(a, c.c));
      const byS = dict(), months = {}, wc = new Map(), ec = new Map(), sl = new Map();
      let first = 0, last = 0, mine = 0, sys = 0, slN = 0;
      const cls = msgs.map(msgClass);
      for (let j = 0; j < msgs.length; j++) {
        const m = msgs[j];
        byS[m.f] = (byS[m.f] || 0) + 1;
        const me = self.has(m.f);
        if (me) mine++;
        if (cls[j] === 'systeme') sys++;
        if (m.ts) {
          if (!first || m.ts < first) first = m.ts;
          if (m.ts > last) last = m.ts;
          const k = ym(m.ts);
          (months[k] || (months[k] = [0, 0]))[me ? 0 : 1]++;
          (mMonths[k] || (mMonths[k] = [0, 0]))[me ? 0 : 1]++;
          if (me) mHeat[dayHour(m.ts)]++;
        }
        // Stories partagées ou commentées dans la conversation : le pseudo de leur auteur est un indice
        if (m.l && /instagram\.com\/stories\//i.test(m.l)) {
          const su = userFromUrl(m.l);
          if (su && !ownAccs.has(su)) { inc(sl, su); slN++; }
        }
        // Mots et émojis : seulement ce qu'une personne a écrit (ni appels, ni textes automatiques, ni légendes partagées)
        if (m.x && cls[j] === 'texte') {
          eachWord(cleanMsgText(m.x), w => { inc(wc, w); inc(wAll, w); if (me) inc(wMine, w); });
          eachEmoji(m.x, e => { inc(ec, e); inc(eAll, e); if (me) inc(eMine, e); });
        }
        if (m.x && cls[j] !== 'systeme' && cls[j] !== 'appel') {
          const t = normText(cleanMsgText(m.x));
          text.push(t); off.push(pos); ci.push(i); tsA.push(m.ts >>> 0); oA.push(m.o); meA.push(me ? 1 : 0);
          pos += t.length + 1;
        }
      }
      const others0 = (c.parts || []).filter(nme => !self.has(nme)), group0 = others0.length > 1;
      const { D, rtMe, rtThem, days } = convDeep(msgs, self, group0);
      c.deep = D;
      for (const k of ['sent', 'recv', 'wordsMe', 'wordsThem', 'lenMe', 'nLenMe', 'lenThem', 'nLenThem', 'night', 'nightMe', 'laughMe', 'laughThem']) G[k] += D[k];
      if (!group0) { G.relMe += D.relMe; G.relThem += D.relThem; for (const v of rtMe) rtMeAll.push(v); for (const v of rtThem) rtThemAll.push(v); }
      for (const [f, v] of Object.entries(D.fmt)) G.fmt[f] = (G.fmt[f] || 0) + v;
      if (D.longest && (!G.longest || D.longest.n > G.longest.n)) G.longest = Object.assign({ c: c.c }, D.longest);
      if (!group0 && D.streak && (!G.streak || D.streak.n > G.streak.n)) G.streak = Object.assign({ c: c.c }, D.streak);
      if (D.silence && (!G.silence || D.silence.s > G.silence.s)) G.silence = Object.assign({ c: c.c }, D.silence);
      for (const [dk, v] of days) { const g = dayAll.get(dk) || { n: 0, c: null, cn: 0 }; g.n += v; if (v > g.cn) { g.cn = v; g.c = c.c; } dayAll.set(dk, g); }
      mTotal += msgs.length; mMine += mine;
      if (first && (!firstMsg || first < firstMsg)) firstMsg = first;
      if (last > lastMsg) lastMsg = last;
      const others = others0;
      Object.assign(c, {
        n: msgs.length, byS, mine, first, last, months, words: topN(wc, 12), emo: topN(ec, 8), group: others.length > 1,
        other: others.join(', ') || c.title || $k('(sans nom)'), otherName: others.length === 1 ? others[0] : others.length ? '' : c.title || '',
        small: msgs.length <= 3 || sys === msgs.length, sl: topN(sl, 3), slN,
      });
      c.slug = String(c.lastFolder || (c.folders || [])[(c.folders || []).length - 1] || c.c).replace(/_\d+$/, '');
      if (io && i % 25 === 0) io.progress({ phase: 'final', acc: a, text: $t`Conversations analysées : ${i + 1} / ${convs.length}`, done: i + 1, total: convs.length, bytes: i + 1, totalBytes: convs.length });
    }
    if (convs.length) await putMany(db, 'convs', convs);
    await kvSet(db, 'known|' + a, [...cand]);

    const ev = dict();
    for (const r of await getAll(db, 'ev', prefix(a))) {
      const e = ev[r.f] || (ev[r.f] = { n: 0, tmin: 0, tmax: 0 });
      e.n++;
      if (r.f === 'login_activity' && r.ts) clock.login[dayHour(r.ts)]++;
      if (r.ts) { if (!e.tmin || r.ts < e.tmin) e.tmin = r.ts; if (r.ts > e.tmax) e.tmax = r.ts; }
    }
    await kvSet(db, 'agg|' + a, {
      at: Date.now(), people, heat, monthly, totals, anon,
      topLike: topN(owners.like, 15), topComment: topN(owners.comment, 15), topStory: topN(owners.story, 15),
      msg: {
        total: mTotal, mine: mMine, convs: convs.length, groups: convs.filter(c => c.group).length, first: firstMsg, last: lastMsg,
        wordsMine: topN(wMine, 150), wordsAll: topN(wAll, 150), emoMine: topN(eMine, 60), emoAll: topN(eAll, 60), months: mMonths, heat: mHeat,
      },
      deep: Object.assign(G, {
        rtMe: median(rtMeAll), rtThem: median(rtThemAll), nRtMe: rtMeAll.length, nRtThem: rtThemAll.length,
        avgMe: G.nLenMe ? Math.round(G.lenMe / G.nLenMe) : 0, avgThem: G.nLenThem ? Math.round(G.lenThem / G.nLenThem) : 0,
        bestDay: [...dayAll].reduce((b, [k, g]) => (!b || g.n > b.n ? { date: k, n: g.n, c: g.c, cn: g.cn } : b), null),
        activeDays: dayAll.size,
      }),
      // Messages par jour (et la conversation la plus active ce jour-là) : pour « Ce jour-là »
      days: Object.fromEntries([...dayAll].map(([k, g]) => [k, [g.n, g.c]])),
      clock: Object.assign(clock, { msg: mHeat }),
      htags: { top: topN(tagCount, 40), tagged, likes: (totals.like || 0) + (totals.saved || 0) },
      ev,
    });
    await kvSet(db, 'corpus|' + a, { text: text.join('\n'), off: Uint32Array.from(off), ci: Uint32Array.from(ci), ts: Uint32Array.from(tsA), o: Uint16Array.from(oA), me: Uint8Array.from(meA), convs: convs.map(c => c.c) });
    await kvSet(db, 'aggv|' + a, AGG_V);
  }

  /* ---------- Liaison des conversations aux pseudos ----------
   * Les conversations sont enregistrées par nom affiché. Règle : aucun lien automatique sans preuve
   * qui ne désigne qu'une personne ; le reste devient une suggestion à confirmer.
   * Indices : dossier = pseudo, nom affiché dans l'annuaire local, stories partagées dans la conversation,
   * même nom déjà relié sur l'autre compte, pseudo présent dans les relations ou l'activité du compte. */
  const DELETED_NAME = /^(utilisateur instagram|instagram user)$/i;
  const EV_SCORE = { dossier: 5, story: 4, nom: 3, autre_compte: 3, nom_proche: 2, nom_pseudo: 2, story1: 2, relation: 1, homonyme: 1 };
  function buildDir(entries) {
    const raw = new Map(), key = new Map(), names = new Map();
    const add = (m, k, u) => { if (!k) return; if (!m.has(k)) m.set(k, new Set()); m.get(k).add(u); };
    for (const e of entries || []) {
      const u = String(e.k || '').toLowerCase();
      if (!looksUser(u) || typeof e.n !== 'string') continue;
      names.set(u, e.n);
      add(raw, nameExact(e.n), u);
      add(key, nameKey(e.n), u);
    }
    return { raw, key, names, size: names.size };
  }
  // ctx : { own: Set(pseudos de tes comptes), D: buildDir(…), links: Map(clé → lien manuel), accs: { pseudo: { acct, convs, known: Set } } }
  function linkAll(ctx) { linkPass(ctx); linkPass(ctx); return ctx; }
  function linkPass(ctx) {
    const ownNames = new Map();
    for (const [u, A] of Object.entries(ctx.accs)) for (const n of [A.acct.name, ...(A.acct.selfNames || [])]) if (n) ownNames.set(nameExact(n), u);
    for (const [n, set] of ctx.D.raw) for (const u of set) if (ctx.own.has(u)) ownNames.set(n, u);
    const linkedByName = new Map(), taken = dict();
    for (const [acc, A] of Object.entries(ctx.accs)) {
      taken[acc] = new Map();
      for (const c of A.convs) {
        if (c.group) continue;
        const L = ctx.links.get(acc + '|' + c.c);
        const u = L && typeof L.u === 'string' ? L.u : c.conf === 'sur' ? c.au : null;
        if (!u) continue;
        if (!taken[acc].has(u)) taken[acc].set(u, new Set());
        taken[acc].get(u).add(c.c);
        const nx = nameExact(c.otherName);
        if (nx) { if (!linkedByName.has(nx)) linkedByName.set(nx, new Map()); linkedByName.get(nx).set(acc, u); }
      }
    }
    for (const [acc, A] of Object.entries(ctx.accs)) {
      const bySlug = new Map();
      for (const u of new Set([...A.known, ...ctx.D.names.keys()])) {
        if (ctx.own.has(u)) continue;
        const k = norm(u);
        if (!bySlug.has(k)) bySlug.set(k, new Set());
        bySlug.get(k).add(u);
      }
      for (const c of A.convs) decideLink(ctx, acc, A, c, { ownNames, linkedByName, taken: taken[acc], bySlug });
    }
  }
  function decideLink(ctx, acc, A, c, P) {
    delete c.au; delete c.conf; delete c.sugg; delete c.st;
    if (c.group) return;
    const other = c.otherName || '', nx = nameExact(other), nk = nameKey(other), slugN = norm(c.slug || '');
    if (DELETED_NAME.test(nx) || /^(instagramuser|utilisateurinstagram)$/.test(slugN)) { c.st = 'supprime'; return; }
    let own = P.ownNames.get(nx);
    if (!own) for (const u of ctx.own) if (u !== acc && slugN && norm(u) === slugN) own = u;
    if (own && own !== acc) { c.st = 'moi'; c.au = own; c.conf = 'moi'; return; }
    const L = ctx.links.get(acc + '|' + c.c) || {};
    const not = new Set(L.not || []);
    const cands = new Map();
    const ev = (u, e) => {
      if (!u || not.has(u) || ctx.own.has(u)) return;
      if (!cands.has(u)) cands.set(u, new Set());
      cands.get(u).add(e);
    };
    if (slugN.length >= 3) { const hits = P.bySlug.get(slugN); if (hits && hits.size === 1) ev([...hits][0], 'dossier'); }
    // Nom affiché : la forme exacte passe avant la forme simplifiée (« Mathis » et « ℳ𝒶𝓉𝒽𝒾𝓈 » sont deux noms différents)
    const rawHits = nx ? ctx.D.raw.get(nx) : null;
    if (rawHits && rawHits.size) { for (const u of rawHits) ev(u, rawHits.size === 1 ? 'nom' : 'homonyme'); }
    else if (nk) { const kh = ctx.D.key.get(nk); if (kh) for (const u of kh) ev(u, kh.size === 1 ? 'nom_proche' : 'homonyme'); }
    const np = norm(other);
    if (np.length >= 3) { const hits = P.bySlug.get(np); if (hits && hits.size === 1) ev([...hits][0], 'nom_pseudo'); }
    const sl = c.sl || [], slN = c.slN || 0;
    if (sl.length) {
      const [u, n] = sl[0];
      if (n >= 2 && n >= 0.8 * slN) ev(u, 'story');
      else if (n === 1 && slN === 1) ev(u, 'story1');
    }
    const lb = nx ? P.linkedByName.get(nx) : null;
    if (lb) for (const [a2, u2] of lb) if (a2 !== acc) ev(u2, 'autre_compte');
    for (const [u, s] of cands) if (A.known.has(u)) s.add('relation');
    if (!cands.size) return;
    const score = s => [...s].reduce((t, e) => t + (EV_SCORE[e] || 0), 0);
    const list = [...cands].map(([u, s]) => {
      const tk = P.taken.get(u);
      if (tk && [...tk].some(id => id !== c.c)) s.add('pris');
      return { u, ev: [...s], sc: score(s), s };
    }).sort((x, y) => y.sc - x.sc || x.u.localeCompare(y.u));
    const isSure = s => !s.has('pris') && (s.has('dossier') || (s.has('story') && (s.has('nom') || s.has('nom_proche') || s.has('nom_pseudo') || s.has('relation'))) || (s.has('nom') && (s.has('autre_compte') || s.has('story') || s.has('story1'))));
    const sure = list.filter(x => isSure(x.s));
    const weak = x => x.sc <= 1 || x.ev.every(e => e === 'relation' || e === 'pris');
    c.sugg = list.slice(0, 4).map(({ u, ev: e, sc }) => ({ u, ev: e, sc }));
    if (sure.length === 1 && list.every(x => x === sure[0] || weak(x))) { c.au = sure[0].u; c.conf = 'sur'; }
    else if (list.length === 1 || list[0].sc >= list[1].sc + 2) { c.au = list[0].u; c.conf = 'probable'; }
    else c.conf = 'ambigu';
  }
  async function computeLinksAll(db) {
    const accounts = await getAll(db, 'accounts');
    const ctx = {
      own: new Set(accounts.map(a => a.u)), D: buildDir(await getAll(db, 'dir')),
      links: new Map((await getAll(db, 'links')).map(l => [l.k, l])), accs: dict(),
    };
    for (const a of accounts) ctx.accs[a.u] = { acct: a, convs: await getAll(db, 'convs', prefix(a.u)), known: new Set((await kvGet(db, 'known|' + a.u)) || []) };
    const sig = c => JSON.stringify([c.au, c.conf, c.st, c.sugg]);
    const before = new Map();
    for (const a of accounts) for (const c of ctx.accs[a.u].convs) before.set(a.u + '|' + c.c, sig(c));
    linkAll(ctx);
    const sum = { sur: 0, probable: 0, ambigu: 0, supprime: 0, moi: 0, aucun: 0 };
    for (const a of accounts) {
      const cs = ctx.accs[a.u].convs;
      for (const c of cs) if (!c.group) sum[c.st || c.conf || 'aucun'] = (sum[c.st || c.conf || 'aucun'] || 0) + 1;
      const changed = cs.filter(c => before.get(a.u + '|' + c.c) !== sig(c));
      if (changed.length) await putMany(db, 'convs', changed);
    }
    return sum;
  }

  /* ---------- Passage de la V1 à la V2 ---------- */
  async function migrateV1(io) {
    const db = await openDB();
    const sc = await kvGet(db, 'schema');
    if (sc >= 2 || !LEGACY.every(n => db.objectStoreNames.contains(n))) { if (!(sc >= 2)) await kvSet(db, 'schema', 2); db.close(); return { migrated: false }; }
    const old = (await getAll(db, 'snaps')).filter(s => 'complete' in s);
    const accs = new Set();
    let nMsg = 0, nAct = 0;
    for (const s of old) {
      if (!s.complete) { await delKeys(db, 'snaps', [s.id]); continue; }
      accs.add(s.acc);
      io && io.progress({ phase: 'migrate', text: $t`Conversion de l'export du ${s.date}`, done: 0, total: 1, bytes: 0, totalBytes: 1 });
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

  // Mises à jour de la base : V1 → V2 (conversion des magasins), puis V2 → V3 (statistiques, auteurs inconnus et liens
  // recalculés). Rien n'est effacé : liens manuels, étiquettes, instantanés et activité restent tels quels.
  async function migrate(io) {
    const r1 = await migrateV1(io);
    const db = await openDB();
    const sc = await kvGet(db, 'schema');
    if (sc === SCHEMA) { db.close(); return Object.assign({ upgraded: false }, r1); }
    const accs = await getAll(db, 'accounts');
    // 4 → 5 (Miroir 5.0, multi-plateformes) : la base a seulement reçu les magasins des nouvelles plateformes.
    // Les données Instagram restent telles quelles sous la plateforme Instagram : ni recalcul lourd, ni réimport.
    if (sc === 4) {
      io && io.progress({ phase: 'migrate', text: $t`Mise à jour de la base (${VERSION}) : passage au multi-plateformes`, done: 0, total: 1, bytes: 0, totalBytes: 1 });
      if (accs.length && !(await kvGet(db, 'platform'))) await kvSet(db, 'platform', 'instagram');
      for (const p of PLATS) if (p.migrate) await p.migrate(db, sc, io);
      await kvSet(db, 'schema', SCHEMA);
      db.close();
      return Object.assign({ upgraded: true, accounts: accs.length, platforms: true, cleaned: 0 }, r1);
    }
    io && io.progress({ phase: 'migrate', text: $t`Mise à jour de la base (${VERSION}) : recalcul des statistiques et des liens`, done: 0, total: 1, bytes: 0, totalBytes: 1 });
    // V2 → V3 : nom et Public/Privé relus dans le profil Instagram gardé en brut (la V2 lisait parfois celui de Threads)
    if (!(sc >= 3)) for (const acct of accs) {
      const raw = (await getAll(db, 'rawx', prefix(acct.u))).filter(r => /personal_information\/personal_information\.json$/i.test(r.p) && !isThreadsPath(r.p))
        .sort((x, y) => String(y.date).localeCompare(String(x.date)))[0];
      const info = raw ? personalInfo(raw.j) : null;
      if (!info || info.u !== acct.u) continue;
      if (info.name) acct.name = info.name;
      if (info.priv !== null) { acct.priv = info.priv; if (!acct.labelManual) acct.label = info.priv ? $k('Privé') : $k('Public'); }
      await putOne(db, 'accounts', acct);
    }
    // 3.0 → 3.0.1 : la 3.0 prenait les libellés d'un fichier à élément unique pour autant d'éléments (sans date, rang « #n »)
    let cleaned = 0;
    if (sc === 3) for (const a of accs) {
      const bad = (await getAll(db, 'act', prefix(a.u))).filter(r => !r.ts && /\|0\|#n\d+$/.test(r.id)).map(r => [r.a, r.id]);
      if (bad.length) { await delKeys(db, 'act', bad); cleaned += bad.length; }
    }
    // L'annuaire ne va dans les sauvegardes que si tu le choisis toi-même
    if (!(sc >= 4)) await kvSet(db, 'dirInBackup', false);
    if (!r1.migrated) for (const a of accs) await aggregate(db, a.u, io);
    const links = await computeLinksAll(db);
    if (accs.length && !(await kvGet(db, 'platform'))) await kvSet(db, 'platform', 'instagram');
    for (const p of PLATS) if (p.migrate) await p.migrate(db, sc, io);
    await kvSet(db, 'schema', SCHEMA);
    db.close();
    return Object.assign({ upgraded: true, accounts: accs.length, links, cleaned }, r1);
  }


  /* ---------- Sauvegarde et restauration ---------- */
  const b64 = u8 => { let s = ''; for (let i = 0; i < u8.length; i++) s += String.fromCharCode(u8[i]); return btoa(s); };
  const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  async function keyFrom(password, salt) {
    const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveKey']);
    return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: 250000, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  }
  // Réglages propres à l'appareil : jamais dans une sauvegarde, jamais écrasés par une restauration
  const DEVICE_KV = new Set(['lock', 'lockFails']);
  // Secrets trouvés (5.4.1) : une ligne de plus, dans la partie compressée (et chiffrée si tu mets un mot de passe). Ce n'est pas un magasin de
  // la base : toutes les versions de Miroir passent une ligne qu'elles ne connaissent pas, et elle n'entre pas dans le compte des éléments.
  const SECRETS_LINE = 'secrets', secretIds = L => [...new Set((Array.isArray(L) ? L : []).filter(x => typeof x === 'string' && /^[\w-]{1,24}$/.test(x)))].slice(0, 100);
  async function backup(password, io, secrets) {
    const db = await openDB();
    const parts = [];
    let n = 0;
    const withDir = !!(await kvGet(db, 'dirInBackup')); // l'annuaire ne sort de la base que si tu l'as demandé
    for (const s of BACKUP_STORES) {
      if (s === 'dir' && !withDir) continue;
      io.progress({ phase: 'backup', text: $t`Lecture : ${s}`, done: BACKUP_STORES.indexOf(s), total: BACKUP_STORES.length, bytes: BACKUP_STORES.indexOf(s), totalBytes: BACKUP_STORES.length });
      let chunk = [];
      for (const r of await getAll(db, s)) {
        if (s === 'kv' && /^(corpus|agg)\|/.test(String(r.k))) continue; // reconstruits après restauration
        if (s === 'kv' && PLATS.some(p => p.rebuiltKv && p.rebuiltKv.test(String(r.k)))) continue; // idem pour les modules
        if (s === 'kv' && DEVICE_KV.has(String(r.k))) continue; // code de verrouillage : propre à ce téléphone
        chunk.push(JSON.stringify({ s, v: r }));
        n++;
        if (chunk.length >= 2000) { parts.push(chunk.join('\n') + '\n'); chunk = []; }
      }
      if (chunk.length) parts.push(chunk.join('\n') + '\n');
    }
    const found = secretIds(secrets);
    if (found.length) parts.push(JSON.stringify({ s: SECRETS_LINE, v: found }) + '\n');
    io.progress({ phase: 'backup', text: $t('Compression…'), done: 1, total: 1, bytes: 1, totalBytes: 1 });
    let payload = new Uint8Array(await new Response(new Blob(parts).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());
    const head = { v: BACKUP_V, app: 'miroir', appv: VERSION, schema: SCHEMA, date: new Date().toISOString(), records: n, enc: !!password };
    if (password) {
      io.progress({ phase: 'backup', text: $t('Chiffrement…'), done: 1, total: 1, bytes: 1, totalBytes: 1 });
      const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
      payload = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await keyFrom(password, salt), payload));
      head.salt = b64(salt); head.iv = b64(iv);
    }
    await kvSet(db, 'lastBackup', { at: Date.now(), records: n, size: payload.length, enc: !!password });
    db.close();
    return new Blob(['MIROIR-SAUVEGARDE\n' + JSON.stringify(head) + '\n', payload], { type: 'application/octet-stream' });
  }
  // Format de sauvegarde : « v » est son numéro de version (1 depuis la V2 ; changer ce nombre si le format devient illisible
  // pour les versions d'avant), « appv » la version de Miroir et « schema » celle des données (notés depuis la 5.2.3).
  const BACKUP_V = 1;
  async function readHeader(file) {
    const u8 = new Uint8Array(await file.slice(0, 4096).arrayBuffer());
    const txt = UTF8.decode(u8);
    if (!txt.startsWith('MIROIR-SAUVEGARDE\n')) throw new Error($t("Ce fichier n'est pas une sauvegarde Miroir."));
    const nl = u8.indexOf(10, 18);
    let head = null;
    if (nl > 0) { const line = UTF8.decode(u8.subarray(18, nl)); if (hasProtoKey(line)) throw guardErr('proto', PROTO_MSG); try { head = JSON.parse(line); } catch (_) { /* signalé juste après */ } }
    if (!head || typeof head !== 'object' || Array.isArray(head)) throw new Error($t('Sauvegarde abîmée : son en-tête est illisible.'));
    if (!Number.isInteger(head.v) || head.v < 1) throw new Error($t('Sauvegarde abîmée : numéro de version absent.'));
    if (head.v > BACKUP_V || head.schema > SCHEMA) throw new Error($t("Sauvegarde créée par une version plus récente de Miroir : mets l'appli à jour, puis restaure-la."));
    const b64ok = x => typeof x === 'string' && /^[A-Za-z0-9+/]{16,64}={0,2}$/.test(x);
    if (head.enc && !(b64ok(head.salt) && b64ok(head.iv))) throw new Error($t('Sauvegarde abîmée : paramètres de chiffrement illisibles.'));
    // Seuls les champs connus, au bon type, sortent d'ici
    const t = Date.parse(head.date);
    return { head: { v: head.v, appv: typeof head.appv === 'string' ? head.appv.slice(0, 20) : null, schema: Number.isInteger(head.schema) ? head.schema : null, date: t > 0 && t < MAX_TS * 1000 ? new Date(t).toISOString() : null,
      records: Number.isInteger(head.records) && head.records >= 0 ? head.records : null, enc: !!head.enc, salt: head.salt, iv: head.iv }, offset: nl + 1 };
  }
  /* Types attendus dans la base (5.2.3). s : texte, n : nombre, a : liste, o : objet, d : date plausible ; un module peut aussi donner sa propre vérification.
     Les clés (keyPath) doivent être exactes, sinon la sauvegarde entière est refusée : l'appli n'en écrit jamais d'autres.
     Un autre champ au mauvais type est retiré (l'élément reste) : rien d'inattendu n'arrive à l'affichage. Un champ que les statistiques lisent
     toujours reprend alors la valeur prévue par son module (def). */
  const NUM_KEYS = new Set(['ts', 'tm', 'o']);
  const TYPES = {
    accounts: { label: 's', name: 's', selfNames: 'a' }, imports: { acc: 's', date: 's', at: 'n', mode: 's', kind: 's', parts: 'a', errors: 'a', size: 'n', jsonSize: 'n', jsonCount: 'n', mediaSize: 'n', mediaCount: 'n', snap: 's', added: 'o', seen: 'o', media: 'o', anon: 'o' },
    snaps: { acc: 's', date: 's', at: 'n', imp: 's', stats: 'o' }, rels: { ts: 'd' }, relx: { ts: 'd', date: 's' },
    act: { k: 's', u: 's', ts: 'd', x: 's', h: 's', sub: 's' }, msg: { f: 's', k: 's', x: 's', l: 's', ms: 'n', r: 'a' },
    convs: { title: 's', box: 's', lastFolder: 's', slug: 's', other: 's', otherName: 's', parts: 'a', folders: 'a', words: 'a', emo: 'a', sl: 'a', sugg: 'a', months: 'o', byS: 'o', deep: 'o', n: 'n', mine: 'n', first: 'd', last: 'd', au: 's', conf: 's', st: 's' },
    ev: { ts: 'd' }, inv: { size: 'n', csize: 'n', count: 'n', kind: 's', f: 's', tmin: 'n', tmax: 'n', rd: 'o', labs: 'o' }, rawx: { date: 's' },
    links: { u: 's', not: 'a' }, tags: { tag: 's' }, dir: { n: 's' }, kv: {},
  };
  const okType = (t, v) => (typeof t === 'function' ? t(v) : t === 's' ? typeof v === 'string' : t === 'a' ? Array.isArray(v) : t === 'o' ? typeof v === 'object' && !Array.isArray(v) : typeof v === 'number' && Number.isFinite(v) && (t === 'n' || (v >= 0 && v < MAX_TS)));
  // Élément de sauvegarde → 0 : clé invalide (fichier abîmé ou fabriqué), 1 : date impossible (élément écarté), sinon l'élément nettoyé
  function cleanRecord(s, v, fix) {
    if (!v || typeof v !== 'object' || Array.isArray(v)) return 0;
    for (const k of [].concat(STORES[s].keyPath)) {
      const x = v[k];
      if (NUM_KEYS.has(k)) { if (typeof x !== 'number' || !Number.isFinite(x)) return 0; if (k !== 'o' && !(x >= 0 && x < (k === 'tm' ? MAX_TS * 1000 : MAX_TS))) return 1; }
      else if (typeof x !== 'string') return 0;
      else if (x.length > 20000) return 1; // identifiant démesuré, venu d'un export abîmé : cet élément seul est écarté, pas toute la sauvegarde (5.4.1)
    }
    const T = TYPES[s] || (STORES[s].types || {}), D = STORES[s].def || {};
    for (const k in T) if (v[k] != null && !okType(T[k], v[k])) { delete v[k]; fix.n++; }
    for (const k in D) if (v[k] == null || v[k] === '') v[k] = D[k];
    // Historique des imports d'un compte : des fiches datées, dont l'écran lit le nombre d'ajouts
    if (T.imports && v.imports) {
      const L = v.imports.filter(i => i && typeof i === 'object' && typeof i.date === 'string');
      for (const i of L) if (!i.added || typeof i.added === 'string') i.added = {};
      fix.n += v.imports.length - L.length; v.imports = L;
    }
    if (s === 'tags' && v.tag !== 'drop' && v.tag !== 'keep') return 1;
    if (s === 'convs') for (const k of ['parts', 'folders']) if (v[k]) v[k] = v[k].filter(x => typeof x === 'string');
    if (s === 'accounts' && v.selfNames) v.selfNames = v.selfNames.filter(x => typeof x === 'string');
    if (s === 'kv' && v.k === 'labels') {
      const L = v.v && typeof v.v === 'object' ? v.v : {}, by = dict();
      const defs = (Array.isArray(L.defs) ? L.defs : []).filter(d => d && typeof d.id === 'string' && /^[\w-]{1,24}$/.test(d.id) && typeof d.name === 'string').map(d => ({ id: d.id, name: d.name.slice(0, 60), c: Number.isInteger(d.c) ? Math.abs(d.c) % 8 : 0 }));
      for (const [u, a] of Object.entries(L.by && typeof L.by === 'object' ? L.by : {})) if (Array.isArray(a)) { const ids = a.filter(x => defs.some(d => d.id === x)); if (ids.length) by[u] = ids; }
      v.v = { defs, by, next: Number.isInteger(L.next) && L.next > 0 ? L.next : defs.length + 1 };
    }
    return v;
  }
  // Clés de « kv » jamais reprises d'une sauvegarde : réglages propres à ce téléphone (un code de verrouillage glissé dans un
  // fichier piégé enfermerait dehors), et tout ce qui est recalculé juste après
  const skipKv = k => DEVICE_KV.has(k) || /^(corpus|agg|aggv|known)\|/.test(k) || PLATS.some(p => (p.rebuiltKv && p.rebuiltKv.test(k)) || (p.aggvKv && p.aggvKv.test(k)));
  /* Aperçu d'une sauvegarde (5.4.1) : ce qu'elle contient, plateforme par plateforme, face à ce qui est déjà dans l'appli.
     Compté sur les éléments vérifiés, donc exactement ce qui sera écrit. Chaque module dit ce qu'il range et où (vol). */
  const IG_VOL = { id: 'instagram', accStore: 'accounts', vol: { msg: [$k('message'), $k('messages')], act: [$k('like, commentaire ou autre activité'), $k('likes, commentaires et autres activités')] } };
  async function restoreSummary(db, recs) {
    const count = s => (db.objectStoreNames.contains(s) ? reqP(db.transaction(s).objectStore(s).count()) : 0), size = s => (recs.get(s) || []).length, plats = [];
    for (const p of [IG_VOL, ...PLATS]) {
      const x = { id: p.id, accs: size(p.accStore), accsNow: await count(p.accStore), vol: [], more: 0 };
      if (p.accWords) x.words = p.accWords; // « profils » pour Netflix, « comptes » ailleurs
      let here = 0, there = 0;
      for (const [s, words] of Object.entries(p.vol || {})) { const k = size(s); here += await count(s); there += k; if (k) x.vol.push({ n: k, words }); }
      x.more = Math.max(0, here - there); // éléments de l'appli que ce fichier n'a pas (au moins)
      if (x.accs || there || x.accsNow || here) plats.push(Object.assign(x, { inFile: !!(x.accs || there), inApp: !!(x.accsNow || here) }));
    }
    return plats;
  }
  /* Restauration (5.2.3) : tout est lu, vérifié et nettoyé d'abord, puis montré (5.4.1) ; la base n'est touchée qu'après ta confirmation, en
     une seule opération. Un fichier abîmé, piégé ou une panne de place en plein milieu laissent la base actuelle exactement comme elle était. */
  async function restore(file, password, io) {
    const { head, offset } = await readHeader(file);
    let payload = file.slice(offset);
    if (head.enc) {
      if (!password) throw new Error($t('Cette sauvegarde est protégée : saisis son mot de passe.'));
      try { payload = new Blob([await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(head.iv) }, await keyFrom(password, unb64(head.salt)), await payload.arrayBuffer())]); }
      catch (_) { throw new Error($t('Mot de passe incorrect (ou fichier abîmé).')); }
    }
    const post = (text, n, total) => io.progress({ phase: 'restore', text, done: n, total, bytes: n, totalBytes: total || 1 });
    post($t('Vérification de la sauvegarde…'), 0, 1);
    const recs = new Map(), fix = { n: 0 };
    let n = 0, gone = 0, sc = 2, secrets = [];
    const take = line => {
      if (!line) return;
      if (hasProtoKey(line)) throw guardErr('proto', PROTO_MSG.replace("Rien n'a été écrit.", "Restauration refusée, ta base n'a pas bougé."));
      let j = null;
      try { j = JSON.parse(line); } catch (_) { /* signalé juste après */ }
      if (!j || typeof j !== 'object' || typeof j.s !== 'string') throw new Error($t("Sauvegarde abîmée ou modifiée (une ligne est illisible). Ta base n'a pas bougé."));
      if (j.s === SECRETS_LINE) { secrets = secretIds(j.v); return; }
      n++;
      if (n % 20000 === 0) post($t`Vérification : ${n} éléments`, n, head.records || n);
      if (!Object.hasOwn(STORES, j.s)) return; // magasin inconnu de cette version
      const v = cleanRecord(j.s, j.v, fix);
      if (v === 0) throw new Error($t("Sauvegarde abîmée ou modifiée (un élément n'a pas la forme attendue). Ta base n'a pas bougé."));
      if (v === 1) { gone++; return; }
      if (j.s === 'kv') { if (v.k === 'schema') { sc = Number.isInteger(v.v) ? v.v : 2; return; } if (skipKv(v.k)) return; }
      if (tooDeep(v, LIMITS.depth + 10)) throw new Error($t("Sauvegarde abîmée ou modifiée (structure anormale). Ta base n'a pas bougé."));
      let L = recs.get(j.s);
      if (!L) recs.set(j.s, (L = []));
      L.push(v);
    };
    try {
      const rd = metered(payload.stream().pipeThrough(new DecompressionStream('gzip')), meter(payload.size, LIMITS.entry)).pipeThrough(new TextDecoderStream('utf-8')).getReader();
      let tail = '';
      for (;;) {
        const { value, done } = await rd.read();
        if (done) break;
        const parts = (tail + value).split('\n');
        tail = parts.pop();
        for (const l of parts) take(l);
      }
      take(tail);
    } catch (e) {
      if (e && e.guard === 'bombe') throw guardErr('bombe', $t("Sauvegarde piégée : quelques octets qui se déplient en plusieurs centaines de Mo. Restauration refusée, ta base n'a pas bougé."));
      if (e && (e.guard || /Ta base/.test(e.message || ''))) throw e;
      throw new Error($t("Sauvegarde abîmée ou incomplète (téléchargement interrompu ?). Ta base n'a pas bougé."));
    }
    if (head.records != null && n < head.records) throw new Error($t`Sauvegarde incomplète : ${n} éléments sur ${head.records}. Ta base n'a pas bougé.`);
    if (sc > SCHEMA) throw new Error($t("Sauvegarde créée par une version plus récente de Miroir : mets l'appli à jour, puis restaure-la. Ta base n'a pas bougé."));

    let db = await openDB();
    if (!(await io.ask({ kind: 'restore', date: head.date, appv: head.appv, enc: head.enc, size: file.size, records: n, odd: fix.n + gone, plats: await restoreSummary(db, recs) }))) { db.close(); return { cancelled: true }; }
    const keep = [];
    for (const k of DEVICE_KV) { const v = await kvGet(db, k); if (v != null) keep.push({ k, v }); }
    // L'annuaire n'est remplacé que si la sauvegarde en contient un
    const stores = [...BACKUP_STORES, ...LEGACY.filter(x => db.objectStoreNames.contains(x))].filter(s => s !== 'dir' || recs.has('dir'));
    const t = db.transaction(stores, 'readwrite'), end = txDone(t);
    end.catch(() => { /* traité plus bas */ });
    let w = 0;
    try {
      for (const s of stores) t.objectStore(s).clear();
      for (const r of [...keep, { k: 'schema', v: sc }]) t.objectStore('kv').put(r);
      for (const s of stores) {
        const L = recs.get(s) || [], st = t.objectStore(s);
        for (let i = 0; i < L.length; i += 2000) {
          let last = null;
          for (const v of L.slice(i, i + 2000)) last = st.put(v);
          await reqP(last); // la transaction reste ouverte : tout passe, ou rien
          w += Math.min(2000, L.length - i);
          post($t`Écriture : ${w} éléments`, w, n);
        }
        recs.delete(s);
      }
    } catch (e) { try { t.abort(); } catch (_) { /* déjà annulée */ } db.close(); throw e; }
    try { await end; } catch (e) { db.close(); throw e; }
    // Sauvegarde d'une version plus ancienne : mêmes étapes de mise à jour que pour une base ancienne ouverte telle quelle
    if (sc !== SCHEMA) { db.close(); await migrate(io); db = await openDB(); }
    for (const a of await getAll(db, 'accounts')) await aggregate(db, a.u, io);
    await computeLinksAll(db);
    for (const p of PLATS) if (p.aggregateAll) await p.aggregateAll(db, io);
    db.close();
    return { records: n, date: head.date, fixed: fix.n, dropped: gone, secrets };
  }

  /* ---------- Rapport de structure anonyme (5.2.3) ----------
   * Pour signaler un fichier qui ne passe pas sans rien montrer de soi : un squelette avec les chemins, les noms de clés, le
   * type des valeurs et la taille des listes. Le vocabulaire est fermé : un mot n'apparaît que s'il figure dans les listes
   * ci-dessous (clés et dossiers connus des huit plateformes). Tout le reste (pseudo, titre, date, clé inconnue) devient
   * « ‹masqué› », et le rapport est relu mot à mot avant d'être rendu : tout texte qui contient un mot hors liste est masqué.
   * Le fichier est parcouru en flux, sans jamais être décodé : un JSON abîmé donne quand même sa structure et l'endroit de l'erreur. */
  const ST_KEYS = new Set(('string_list_data|string_map_data|media_list_data|media_map_data|label_values|timestamp|timestamp_ms|creation_timestamp|timestamp_value|value|href|title|label|dict|vec|uri|name|media|fbid|' +
    'ent_field_name|participants|messages|sender_name|content|share|share_text|link|photos|videos|audio_files|gifs|sticker|reactions|reaction|actor|call_duration|is_unsent|is_still_participant|is_geoblocked_for_viewer|' +
    'thread_path|magic_words|joinable_mode|image|image_versions2|cross_post_source|source_app|data|type|text|owner|url|profile_user|relationships_followers|relationships_following|relationships_follow_requests_sent|' +
    'relationships_permanent_follow_requests|relationships_follow_requests_received|relationships_blocked_users|relationships_restricted_users|relationships_close_friends|relationships_hide_stories_from|' +
    'relationships_unfollowed_users|relationships_dismissed_suggested_users|relationships_following_hashtags|relationships_feed_favorites|likes_media_likes|likes_comment_likes|comments_media_comments|comments_reels_comments|' +
    'story_activities_story_likes|saved_saved_media|account_history_login_history|media_metadata|photo_metadata|video_metadata|exif_data|impressions_history_ads_seen|custom_audiences|ig_custom_audiences_all_types|' +
    'advertiser_name|has_data_file_custom_audience|has_remarketing_custom_audience|has_in_person_store_visit|' +
    'header|titleUrl|subtitles|time|products|activityControls|details|description|' +
    'Basic Information|App Profile|Creation Date|Creation Time|Creation Timestamp|Last Modified Timestamp|Registration IP|Country|In-app Language|Device Information|Make|Model|Device|Login History|Status|Created|IP|Username|Name|' +
    'Display Name|User Name|Email Address|Phone Number|Demographics|Cohort|Engagement|Event|Occurrences|Interest Categories|Statistics|Snapscore|Your Friends|Friends|Friend Requests Sent|Blocked Users|Deleted Friends|' +
    'Hidden Friend Suggestions|Ignored Snapchatters|Pending Requests|Source|From|To|Media Type|Content|Text|Conversation Title|IsSender|isSender|IsSaved|isSaved|Media IDs|Created(microseconds)|Received Saved Chat History|' +
    'Sent Saved Chat History|Received Snap History|Sent Snap History|Saved Media|Date|Location|Latitude, Longitude|Download Link|Media Download Url|Location History|Bitmoji|Basic_Information|' +
    'Ads and data|Ad Interests|AdInterestCategories|Usage Data From Third-Party Apps And Websites|Off TikTok Activity|OffTikTokActivityDataList|App Settings|Settings|SettingsMap|Interests|Web ID|Block List|BlockList|Comment|' +
    'Comments|CommentsList|date|comment|photo|originalPostUrl|Direct Message|Direct Messages|ChatHistory|Chat History|Group Chat|GroupChat|Likes and Favorites|Like List|ItemFavoriteList|Favorite Effects|FavoriteEffectsList|' +
    'EffectLink|Favorite Hashtags|FavoriteHashtagList|Favorite Sounds|FavoriteSoundList|Favorite Videos|FavoriteVideoList|Link|Post|Posts|Video|Videos|VideoList|Likes|WhoCanView|AllowComments|AllowStitches|AllowDuets|' +
    'AllowStickers|AllowSharingToStory|ContentDisclosure|AIGeneratedContent|Sound|Title|AddYoursText|AlternativeText|CoverImage|Stickers|Profile|Profile And Settings|Autofill|PhoneNumber|Email|FirstName|LastName|Address|ZipCode|' +
    'UserName|Follower|Follower List|FansList|Following|Following List|TimeStamp|Profile Info|Profile Information|ProfileMap|PlatformInfo|Platform|aiSelf|bioDescription|birthDate|displayName|emailAddress|followerCount|followingCount|' +
    'likesReceived|profilePhoto|profileVideo|telephoneNumber|accountRegion|userName|ProfileViews|ProfileViewList|TikTok Live|TikTok Shopping|Go Live History|GoLiveList|Watch Live History|WatchLiveMap|Your Activity|Activity|' +
    'Activity Summary|ActivitySummaryMap|videosCommentedOnSinceAccountRegistration|videosSharedSinceAccountRegistration|videosWatchedToTheEndSinceAccountRegistration|DeviceList|DeviceModel|DeviceSystem|Android ID|' +
    'LoginHistoryList|NetworkType|Carrier|Reposts|RepostList|Searches|SearchList|SearchTerm|Share History|ShareHistoryList|SharedContent|Method|Status List|Resolution|App Version|Watch History|Video Browsing History|' +
    'Income Plus Wallet Transactions|Likes|link|likes|' +
    'ID de la chaîne|URL de la chaîne|Titre de la chaîne|ID du commentaire|Horodatage de la création du commentaire|Prix|ID du commentaire parent|ID du post|ID de la vidéo|Texte du commentaire|Titre de la chaîne (original)|' +
    'Visibilité|État|ID de la playlist|Ajouter de nouvelles vidéos en haut|Titre de la playlist (original)|Horodatage de la création de la playlist|Visibilité de la playlist|Horodatage de la création de la vidéo de playlist|' +
    'Titre du morceau|Titre de l’album|Nom de l’artiste 1|Video ID|Playlist Video Creation Timestamp|Song Title|Album Title|Artist Name 1|Artist Name 2|Channel Id|Channel ID|Channel Url|Channel Title|Comment ID|Comment Create Timestamp|Price|' +
    // Netflix (5.5) : colonnes des quatre tableaux lus, et de la liste rapide
    'Profile Name|Start Time|Duration|Attributes|Supplemental Video Type|Device Type|Bookmark|Latest Bookmark|Country Iso Code|Is Kids|Query Typed|Displayed Name|Action|Section|Utc Timestamp|' +
    'Title Name|Rating Type|Star Value|Thumbs Value|Device Model|Event Utc Ts|Region View Date|Utc Title Add Date|' +
    // Facebook et Messenger (5.3)
    'friends_v2|sent_requests_v2|received_requests_v2|rejected_requests_v2|deleted_friends_v2|followers_v2|followers_v3|following_v2|following_v3|comments_v2|searches_v2|reactions_v2|group_comments_v2|group_posts_v2|' +
    'items_selling_v2|items_bought_v2|custom_audiences_all_types_v2|history_v2|topics_v2|inferred_topics_v2|off_facebook_activity_v2|installed_apps_v2|visited_things_v2|recently_viewed|profile_v2|registration_timestamp|' +
    'full_name|author|group|post|tags|attachments|place|external_context|update_timestamp|children|entries|events|action|id|backup_timestamp|marked_as_spam|threadName|senderName|isUnsent|payment_info|files|' +
    'Parent Comment ID|Post ID|Comment Text|Channel Title (Original)|Channel Visibility|State|Playlist ID|Add new videos to top|Playlist Title (Original)|Playlist Title (Original) Language|Playlist Create Timestamp|Playlist Visibility').split('|'));
  // Mots des dossiers et fichiers d'export (les noms de personnes, de groupes et de playlists n'y sont pas : ils sont masqués)
  const ST_PATHS = 'connections followers followers_and_following your_instagram_activity inbox message_requests archived_threads filtered_threads broadcast personal_information security_and_login_information login_activity ' +
    'logged_information ads_information instagram_ads_and_businesses ads_and_topics apps_and_websites_off_of_instagram preferences your_topics recommended_topics threads subscriptions past_instagram_insights liked liked_posts ' +
    'liked_comments post_comments reels_comments story_interactions story_likes polls quizzes emoji_sliders questions countdowns saved saved_posts saved_collections recently_unfollowed_profiles close_friends blocked_profiles ' +
    'restricted_profiles pending_follow_requests recent_follow_requests follow_requests hide_story_from removed_suggestions profiles_favorited following_hashtags posts_viewed videos_watched suggested_profiles_viewed ads_viewed ' +
    'ads_clicked advertisers_using_your_activity_or_information other_categories_used_to_reach_you synced_contacts devices device_information account_information profile_changes profile_photos start_here index archived_posts ' +
    'takeout youtube et and music historique history watch search recherches des videos regardees visionnage abonnements commentaires chaines chaine channels channel fonctionnalites feature data playlists playlist library ' +
    'uploads songs you tube snapchat bibliotheque musicale morceaux archive browser later regarder plus tard json html account chat snap memories user ranking bitmoji talk terms purchase shop in app surveys spotlight connected lenses cameos metadata ' +
    'tiktok activity browsing like list favorite login info direct message messages share comments likes profile settings export part partie mydata instagram zip csv txt ' +
    // Netflix (5.5)
    'netflix content_interaction viewingactivity viewing searchhistory ratings mylist my playbackrelatedevents playback related events indicatedpreferences indicated netflixviewinghistory report ' +
    'payment_and_billing payment billing ip_addresses ip addresses profiles clickstream games surveys customer_service customer service cover sheet additional ' +
    // Facebook et Messenger (5.3)
    'your_facebook_activity facebook messenger e2ee_cutover comments_and_reactions likes_and_reactions groups group posts posts__check_ins__photos_and_videos your_uncategorized_photos your_videos album events event_responses pages pages_and_profiles_you_follow ' +
    'facebook_marketplace marketplace items_sold items_bought stories archived_stories story_reactions reels polls other_activity pokes_and_gestures saved_items_and_collections friends your_friends sent_friend_requests received_friend_requests ' +
    'rejected_friend_requests removed_friends people_who_followed_you who_you_ve_followed ad_preferences advertisers_you_ve_interacted_with ads_interests your_topics interactions recently_viewed recently_visited your_search_history ' +
    'apps_and_websites_off_of_facebook your_activity_off_meta_technologies connected_apps_and_websites profile_information profile_update_history notifications other_logged_information facebook_payments payment_history location device_location ' +
    'your_address_books in on other profiles comment edits';
  const stWords = s => String(s).replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().match(/[a-z]+/g) || [];
  let stVoc = null;
  const ST_REPORT = "rapport structure anonyme miroir fichiers type modele nom taille plateforme reconnue aucune contenu chemin copies lues lus sur liste listes element elements a de vide texte nombre vrai faux null lien date heure " +
    "aaaa mm jj thh hh ss t utc z ms us s ko mo go moins autres page web cartes lignes colonnes masque masquee cle cles dossier fichier ext objet objets au choix erreur json invalide pres du caractere virgule ou fin attendue attendu deux points valeur " +
    "inattendue coupe avant la lu en partie facultatif note illisible archive sommaire chiffre e mail long tableau brut trop imbrique gros instagram takeout mydata tiktok aucun seul x zip csv html htm txt jpg jpeg png webp gif mp4 mov m a aac heic srt pdf octets n sensible jamais ouvert facebook messenger netflix";
  const voc = () => stVoc || (stVoc = new Set([...FIELD_WORDS, ...[...ST_KEYS].flatMap(stWords), ...stWords(ST_PATHS)]));
  const HID = '‹masqué›';
  // Clé → elle-même si elle est connue (ou faite de plusieurs mots tous connus), sinon null. raw : clés d'un dossier de discussions
  function structKey(k, raw) {
    if (raw || typeof k !== 'string' || !k || k.length > 90) return null;
    if (ST_KEYS.has(k)) return k;
    if (!/^[\p{L}\d _().,'’:&/-]+$/u.test(k) || /\d{3}/.test(k)) return null;
    const w = stWords(k), V = voc();
    return w.length >= 2 && w.every(x => V.has(x)) && !/\b(?:with|avec)\b/i.test(k) ? k : null;
  }
  const ST_EXT = new Set(['json', 'csv', 'html', 'htm', 'txt', 'jpg', 'jpeg', 'png', 'webp', 'gif', 'mp4', 'mov', 'm4a', 'aac', 'heic', 'srt', 'pdf', 'zip']);
  // Dossiers dont le contenu porte des noms de personnes, de groupes, de playlists ou de vidéos : toujours masqué dessous
  const ST_PRIV = /^(inbox|e2ee_cutover|message_requests|archived_threads|filtered_threads|broadcast|secret_conversations|playlists|videos|vid[ée]os|media|posts|photos|audio|files)$/i;
  function structPath(name) {
    const seg = String(name).normalize('NFC').split('/'), V = voc();
    return seg.map((s, i) => {
      const last = i === seg.length - 1, m = last ? s.match(/^(.*)\.([A-Za-z0-9]{1,5})$/) : null, b = m ? m[1] : s, ext = m ? (ST_EXT.has(m[2].toLowerCase()) ? '.' + m[2].toLowerCase() : '.‹ext›') : '';
      const w = stWords(b), ok = w.length && w.every(x => V.has(x)) && !/\d{4}/.test(b) && /^[\p{L}\d _().,'’&-]+$/u.test(b);
      return (ok && !(i && ST_PRIV.test(seg[i - 1]) && !/^(playlists|message_\d{1,3}|your_posts[a-z_]*(?:_\d{1,3})?)$/i.test(b)) ? b : last ? '‹fichier›' : '‹dossier›') + ext;
    }).join('/');
  }
  // Modèle du nom de l'archive, sans pseudo ni date
  function structName(name) {
    const s = pathKey(name), e = (s.match(/\.([a-z0-9]{1,5})$/) || [])[1] || '', q = partOf(name), n = q ? '-n' : '', x = ST_EXT.has(e) ? '.' + e : '.‹ext›';
    return /^instagram-/.test(s) ? 'instagram-' + HID + n + x : /^takeout-/.test(s) ? 'takeout-‹date›' + n + x : /^mydata[~_-]/.test(s) ? 'mydata~‹date›' + n + x : /^tiktok_data/.test(s) ? 'tiktok_data_‹date›' + x : /^facebook[-_]/.test(s) ? 'facebook-' + HID + n + x : /^netflix-report/.test(s) ? 'netflix-report' + x : /^netflixviewing/.test(s) ? 'netflixviewinghistory' + x : '‹fichier›' + n + x;
  }
  const structSize = b => (b < 1000 ? 'moins de 1 Ko' : b < 1e6 ? Math.round(b / 1e3) + ' Ko' : b < 1e9 ? Math.round(b / 1e6) + ' Mo' : Math.round(b / 1e9) + ' Go');
  // Texte ou nombre → son type, jamais sa valeur (le format d'une date aide à comprendre une panne ; la date, non)
  function structText(s, long) {
    if (!s && !long) return 'texte (vide)';
    if (/^https?:\/\//i.test(s)) return 'texte (lien)';
    if (long) return 'texte';
    let m = s.match(/^\d{4}([-/.])\d{1,2}\1\d{1,2}(?:([T ])\d{1,2}:\d{2}(:\d{2})?([.,]\d+)?\s?(Z|UTC|[+-]\d{2}:?\d{2})?)?$/);
    if (m) return `texte (date AAAA${m[1]}MM${m[1]}JJ${m[2] ? `${m[2]}hh:mm${m[3] ? ':ss' : ''}${m[4] ? '.ms' : ''}${m[5] ? (/^[ZU]/.test(m[5]) ? ' UTC' : ' UTC+n') : ''}` : ''})`;
    if (/^\d{1,2}[-/.]\d{1,2}[-/.]\d{2,4}\b/.test(s)) return 'texte (date JJ/MM/AAAA)';
    if (/^[+-]?\d+(?:[.,]\d+)?$/.test(s)) return s.length > 8 ? 'texte (nombre long)' : 'texte (nombre)';
    if (/^(?:true|false|yes|no|oui|non|vrai|faux)$/i.test(s)) return 'texte (vrai/faux)';
    if (/^[^\s@]{1,64}@[^\s@]{1,80}\.[a-z]{2,24}$/i.test(s)) return 'texte (e-mail)';
    return 'texte';
  }
  const structNum = s => { const v = Math.abs(+s); return v >= 9e8 && v < 5e9 ? 'nombre (date en s)' : v >= 9e11 && v < 5e12 ? 'nombre (date en ms)' : v >= 9e14 && v < 5e15 ? 'nombre (date en us)' : 'nombre'; };
  // Lecteur en flux : une seule passe, sans décoder ; tout ce qui est au même endroit est fondu dans le même nœud
  const stNode = () => ({ t: new Map(), on: 0, k: new Map(), ln: 0, li: 0, el: null });
  class StructScan {
    constructor(root, raw0) { this.st = [{ n: root, kind: 'v' }]; this.pos = 0; this.err = null; this.mode = 0; this.buf = ''; this.long = false; this.want = 'value'; this.done = false; this.raw0 = raw0; }
    type(t) { const n = this.st[this.st.length - 1].n; if (n) n.t.set(t, (n.t.get(t) || 0) + 1); this.after(); }
    after() { const f = this.st[this.st.length - 1]; if (f.kind === 'v') { this.st.pop(); } const p = this.st[this.st.length - 1]; if (!p) { this.done = true; this.want = 'end'; } else this.want = 'comma'; }
    child(n) { this.st.push({ n, kind: 'v' }); this.want = 'value'; }
    fail(what) { this.err = `JSON invalide près du caractère ${this.pos} : ${what}`; }
    open(arr) {
      const f = this.st[this.st.length - 1], n = f.n && this.st.length < 40 ? f.n : null;
      f.kind = arr ? 'a' : 'o'; f.c = 0; f.hid = 0; f.n = n;
      if (n) { if (arr) { n.ln++; if (!n.el) n.el = stNode(); } else n.on++; }
      if (arr) { this.want = 'value]'; } else this.want = 'key}';
    }
    close() {
      const f = this.st.pop();
      if (f.n && f.kind === 'a') f.n.li += f.c;
      this.st.push({ n: null, kind: 'v' });
      this.after();
    }
    key(k) {
      const f = this.st[this.st.length - 1];
      let n = null;
      if (f.n) {
        const d = structKey(k, f.raw || (this.st.length === 1 && this.raw0 && !/[A-Z ]/.test(k))) || HID;
        let e = f.n.k.get(d);
        if (!e) f.n.k.set(d, (e = { n: 0, max: 0, node: stNode(), seen: null }));
        if (d === HID) { f.hid++; if (f.hid > e.max) e.max = f.hid; if (e.seen !== f) { e.seen = f; e.n++; } } else e.n++;
        n = e.node;
        this.rawNext = /^(ChatHistory|GroupChat|Chat History|Group Chat)$/.test(k);
      }
      this.next = n; this.want = 'colon';
    }
    feed(s) {
      for (let i = 0; i < s.length && !this.err; i++) {
        const c = s.charCodeAt(i);
        this.pos++;
        if (this.mode === 1) { // dans une chaîne : 100 caractères suffisent pour en deviner le type
          if (this.esc) { this.esc = false; this.add(s[i]); } else if (c === 92) { this.esc = true; this.add('\\'); } else if (c === 34) {
            this.mode = 0;
            let t = this.buf;
            if (t.includes('\\')) { try { t = JSON.parse('"' + t + '"'); } catch (_) { this.long = true; } }
            if (this.isKey) this.key(this.long ? '' : t); else this.type(structText(t, this.long));
          } else this.add(s[i]);
          continue;
        }
        if (this.mode === 2) { // nombre, true, false, null
          if (c > 32 && c !== 44 && c !== 93 && c !== 125) { this.add(s[i]); continue; }
          this.mode = 0;
          const t = this.buf;
          if (t === 'true' || t === 'false') this.type('vrai/faux'); else if (t === 'null') this.type('null'); else if (/^-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?$/.test(t)) this.type(structNum(t)); else { this.fail('valeur inattendue'); return; }
        }
        if (c <= 32 || c === 0xfeff) continue;
        const w = this.want;
        if (w === 'end') { this.fail('fin attendue'); return; }
        if (w === 'colon') { if (c !== 58) { this.fail('deux-points attendu'); return; } this.child(this.next); if (this.rawNext) { this.st[this.st.length - 1].raw = true; this.rawNext = false; } continue; }
        if (w === 'comma') {
          const f = this.st[this.st.length - 1];
          if (c === 44) { if (f.kind === 'a') { this.want = 'value'; this.item(f); } else this.want = 'key'; continue; }
          if ((c === 93 && f.kind === 'a') || (c === 125 && f.kind === 'o')) { this.close(); continue; }
          this.fail('virgule ou fin attendue'); return;
        }
        if (w === 'key' || w === 'key}') {
          if (c === 34) { this.mode = 1; this.isKey = true; this.buf = ''; this.long = false; this.esc = false; continue; }
          if (c === 125 && w === 'key}') { this.close(); continue; }
          this.fail('clé attendue'); return;
        }
        if (w === 'value]') { if (c === 93) { this.close(); continue; } this.item(this.st[this.st.length - 1]); }
        if (c === 34) { this.mode = 1; this.isKey = false; this.buf = ''; this.long = false; this.esc = false; }
        else if (c === 123 || c === 91) this.open(c === 91);
        else if (c === 45 || (c >= 48 && c <= 57) || c === 116 || c === 102 || c === 110) { this.mode = 2; this.buf = s[i]; this.long = false; }
        else { this.fail('valeur inattendue'); return; }
      }
    }
    item(f) { f.c++; this.child(f.n ? f.n.el : null); }
    add(ch) { if (this.buf.length < 100) this.buf += ch; else this.long = true; }
    end(cut) { if (this.mode === 2 && !this.err) this.feed(' '); if (!this.err && !this.done && !cut) this.err = `JSON invalide près du caractère ${this.pos} : fichier coupé avant la fin`; if (this.err || !this.done) for (const f of this.st) if (f.kind === 'a' && f.n) f.n.li += f.c; // listes coupées en route : ce qui a été lu compte
      return this.err; }
  }
  // Nœud → squelette lisible. « clé ? » : absente de certains éléments ; « ‹masqué› × 12 » : 12 clés inconnues au même endroit
  function structOut(n, depth) {
    const out = [];
    if (n.on) {
      const o = {};
      for (const [k, e] of n.k) o[k === HID && e.max > 1 ? `${HID} × ${e.max}` : e.n < n.on ? k + ' ?' : k] = depth > 14 ? 'objet' : structOut(e.node, depth + 1);
      out.push(o);
    }
    if (n.ln) out.push([n.ln > 1 ? `${n.ln} listes, ${n.li} élément${n.li > 1 ? 's' : ''}` : `liste de ${n.li}`, ...(n.li && depth <= 14 ? [structOut(n.el, depth + 1)] : [])]);
    if (n.t.size) out.push([...n.t].sort((x, y) => y[1] - x[1]).map(x => x[0]).join(' | '));
    return out.length === 1 ? out[0] : out.length ? { '‹au choix›': out } : 'vide';
  }
  async function structFile(z, e, G, budget) {
    const single = e.method === SINGLE, ext = (e.name.match(/\.([a-z0-9]+)$/i) || [])[1] || '', head = z.head || '';
    const kind = /^json$/i.test(ext) || (single && /^[\s\uFEFF]*[[{]/.test(head)) ? 'json' : /^csv$/i.test(ext) ? 'csv' : /^html?$/i.test(ext) || (single && htmlHead(head)) ? 'html' : 'txt';
    if (kind === 'txt') { G.note = 'texte brut'; return; }
    const max = Math.min(6e7, budget.left);
    const rd = (await entryStream(z.file, e)).pipeThrough(new TextDecoderStream('utf-8')).getReader();
    const scan = kind === 'json' ? new StructScan(G.root || (G.root = stNode()), /(^|\/)(?:chat|snap)_history\.json$/i.test(e.name) || /"(?:IsSender|isSender|Media Type)"\s*:/.test(head)) : null;
    let n = 0, cut = false, text = '', cards = 0, tail = '';
    for (;;) {
      const { value, done } = await rd.read();
      if (done) break;
      n += value.length; budget.left -= value.length;
      if (scan) { scan.feed(value); if (scan.err) break; }
      else if (kind === 'csv') { if (text.length < 3e6) text += value; }
      else { const t = tail + value; cards += t.split('<div class="outer-cell').length - 1; tail = t.slice(-21); }
      if (n >= max) { cut = true; break; }
    }
    rd.cancel().catch(() => { /* déjà fini */ });
    if (cut) G.part = true;
    if (scan) { const err = scan.end(cut); if (err && !G.err) G.err = err; }
    else if (kind === 'csv') {
      const T = csvTables(text);
      G.csv = T.slice(0, 5).map(t => ({ colonnes: t.head.slice(0, 40).map((h, i) => { const col = new Map(); for (const r of t.rows.slice(0, 500)) { const v = String(r[i] || '').trim(), y = structText(v.slice(0, 100), v.length > 100); col.set(y, (col.get(y) || 0) + 1); } return [structKey(h) || HID, [...col].sort((x, y) => y[1] - x[1]).slice(0, 3).map(x => x[0]).join(' | ') || 'vide']; }), lignes: t.rows.length }));
    } else G.html = (G.html || 0) + cards;
  }
  // Dernier contrôle : chaque mot du rapport doit appartenir au vocabulaire fermé. Un texte ou une clé qui n'y est pas est masqué.
  function structWordsOk(s) { const V = structWordsOk.v || (structWordsOk.v = new Set([...voc(), ...stWords(ST_REPORT)])); return stWords(s).every(w => V.has(w)) && !/\d{4}[-/.]\d{2}|[@\\]|:\/\//.test(s) && /^[\p{Script=Latin}\p{N}\s\p{P}\p{S}]*$/u.test(s); }
  function structAudit(v) { return typeof v === 'string' ? structWordsOk(v) : Array.isArray(v) ? v.every(structAudit) : v && typeof v === 'object' ? Object.entries(v).every(([k, x]) => structWordsOk(k) && structAudit(x)) : true; }
  function structClean(v) {
    if (typeof v === 'string') return structWordsOk(v) ? v : HID;
    if (Array.isArray(v)) return v.map(structClean);
    if (!v || typeof v !== 'object') return v;
    const o = {};
    for (const [k, x] of Object.entries(v)) o[structWordsOk(k) ? k : HID] = structClean(x);
    return o;
  }
  async function structureReport(files, io) {
    const rep = { rapport: 'structure anonyme', miroir: VERSION, fichiers: [] }, budget = { left: 2e8 };
    for (const f of files) {
      const R = { nom: structName(f.name), taille: structSize(f.size) };
      rep.fichiers.push(R);
      const z = { file: f, name: f.name, size: f.size };
      try {
        if (await isZipFile(f)) { R.type = 'archive zip'; z.entries = await readZipIndex(f); z.prefix = ''; if (!detectPlatform(z)) await sniff(z); }
        else { R.type = 'fichier seul'; z.single = true; z.head = await peekText(f, 65536); z.entries = [singleEntry(f)]; }
      } catch (e) { R.erreur = e.guard ? 'archive trop gros' : /chiffr/.test(e.message) ? 'archive chiffré' : 'sommaire illisible'; continue; }
      const P = detectPlatform(z);
      R['plateforme reconnue'] = P ? platsOf(z, P).join(' et ') : 'aucune';
      const groups = new Map(), other = {};
      for (const e of z.entries) {
        const p = z.single ? structName(e.name) : structPath(e.name), x = (p.match(/\.([a-z0-9]+)$/) || [])[1];
        if (!z.single && !/^(json|csv|html?|txt)$/.test(x || '')) { const k = x ? '.' + x : '‹ext›'; other[k] = (other[k] || 0) + 1; continue; }
        // Facebook (sécurité, paiements, lieux, contacts) et Netflix (tout sauf quatre tableaux) : pas ouverts non plus pour en tirer la structure
        const shut = !z.single && ((isFbZip(z) && metaDenied(e.name)) || (!!P && P.id === 'netflix' && !P.wants(e, z))), gk = shut ? p + '\u0001' : p;
        let g = groups.get(gk);
        if (!g) groups.set(gk, (g = { p, list: [], size: 0, shut }));
        g.list.push(e); g.size += e.usize || 0;
      }
      if (Object.keys(other).length) R['autres fichiers'] = other;
      const L = [...groups.values()];
      R.contenu = [];
      for (const [i, g] of L.slice(0, 400).entries()) {
        io && io.progress({ phase: 'scan', text: 'Lecture de la structure', done: i, total: L.length, bytes: i, totalBytes: L.length });
        const G = {};
        let read = 0;
        for (const e of g.shut ? [] : g.list.slice(0, 40)) {
          if (budget.left <= 0) break;
          try { await structFile(z, e, G, budget); read++; } catch (err) { if (!G.err) G.err = err.guard ? 'fichier trop gros' : 'fichier illisible'; }
        }
        const o = { chemin: g.p, taille: structSize(g.size) };
        if (g.list.length > 1) o.copies = `${g.list.length}, ${read} lues`;
        if (g.shut) o.note = 'sensible, jamais ouvert';
        else if (G.part || read < Math.min(40, g.list.length)) o.note = 'lu en partie';
        if (G.note) o.note = G.note;
        if (G.err) o.erreur = G.err;
        if (G.root) o.structure = structOut(G.root, 0);
        if (G.csv) o.tableau = G.csv;
        if (G.html != null) { o.type = 'page web'; if (G.html) o.cartes = G.html; }
        R.contenu.push(o);
      }
      if (L.length > 400) R.note = `400 fichiers lus sur ${L.length}`;
    }
    return JSON.stringify(structClean(rep), null, 1);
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
        else if (d.type === 'migrate') res = await migrate(io);
        else if (d.type === 'backup') res = await backup(d.password, io, d.secrets);
        else if (d.type === 'restore') res = await restore(d.file, d.password, io);
        else if (d.type === 'structure') res = await structureReport(d.files, io);
        else if (d.type === 'aggregate') {
          const db = await openDB();
          for (const a of d.accs || []) await aggregate(db, a, io);
          res = await computeLinksAll(db);
          // Modules : recalcul de leurs statistiques (toutes, ou celles d'une plateforme)
          for (const p of PLATS) if (p.aggregateAll && (d.mods === true || (Array.isArray(d.mods) && d.mods.includes(p.id)))) await p.aggregateAll(db, io);
          db.close();
        }
        else if (d.type === 'mod') { const p = platOf(d.plat); if (!p || !p.task) throw new Error($t`Module absent : ${d.plat}`); res = await p.task(d, io); }
        else return;
        self.postMessage({ type: 'done', res });
      } catch (e) {
        const quota = e && (e.name === 'QuotaExceededError' || /quota/i.test(e.message || ''));
        self.postMessage({ type: 'error', guard: (e && e.guard) || null, message: quota ? (d.type === 'restore' ? $t("Plus assez d'espace de stockage sur le téléphone : rien n'a été modifié.") : $t("Plus assez d'espace de stockage sur le téléphone.")) : (e && e.message) || String(e) });
      }
    };
  }

  /* ---------- Historique entre instantanés ----------
   * Un instantané = la liste exacte de tes abonnés et abonnements à la date d'un export complet.
   * Entre deux instantanés on ne sait pas tout : un départ a eu lieu « entre les deux » ; une arrivée a la date
   * d'abonnement donnée par Instagram si elle existe. Rien n'est inventé : la courbe a des points exacts aux
   * instantanés et, entre eux, une fourchette [certain, possible]. Avant le premier instantané, seul un minimum
   * est connu (les départs d'avant sont invisibles). */
  const DAY = 86400;
  // Midi UTC : la date affichée reste celle de l'export partout de UTC−11 à UTC+11 ; une date d'abonnement plus tardive le même jour est ramenée à l'instantané
  const snapTime = d => { const [y, m, dd] = String(d).split('-').map(Number); return Date.UTC(y, (m || 1) - 1, dd || 1, 12) / 1000; };
  // snaps : [{ id, date, F: Map(pseudo → date), G: Map(pseudo → date), unf: Map(pseudo → date de désabonnement) }]
  function relHistory(snaps) {
    const list = (snaps || []).filter(s => s && s.date).slice().sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
    const T = list.map(s => snapTime(s.date));
    return {
      dates: list.map(s => s.date), ids: list.map(s => s.id), T,
      sets: list.map(s => ({ F: s.F || new Map(), G: s.G || new Map() })),
      cats: { followers: histCat(list, T, 'F', null), following: histCat(list, T, 'G', list.map(s => s.unf)) },
    };
  }
  function histCat(list, T, key, unfs) {
    const N = list.length;
    const ends = new Map();
    if (unfs) for (const m of unfs) if (m) for (const [u, ts] of m) if (ts) { const a = ends.get(u) || []; if (!a.includes(ts)) a.push(ts); ends.set(u, a); }
    const stints = new Map(), open = new Map(), counts = [], steps = [];
    const push = (u, st) => { const a = stints.get(u); if (a) a.push(st); else stints.set(u, [st]); };
    for (let i = 0; i < N; i++) {
      const M = list[i][key] || new Map();
      counts.push(M.size);
      const step = i ? { from: list[i - 1].date, to: list[i].date, plus: [], minus: [], refollow: [] } : null;
      if (i) for (const [u, st] of [...open]) {
        if (M.has(u)) continue;
        // Parti entre les deux instantanés ; date exacte si Instagram l'a notée (désabonnements récents)
        const ex = (ends.get(u) || []).filter(t => t > T[i - 1] - DAY && t <= T[i]).sort((a, b) => b - a)[0];
        if (ex) { st.eLo = Math.max(ex, T[i - 1]); st.eHi = st.eLo + 1; st.exactEnd = true; } else { st.eLo = T[i - 1]; st.eHi = T[i]; }
        st.open = false;
        open.delete(u);
        step.minus.push({ u, lo: st.eLo, hi: st.eHi, exact: !!st.exactEnd, since: st.sHi, sinceExact: st.sLo === st.sHi - 1 });
      }
      for (const [u, ts0] of M) {
        const ts = ts0 || 0;
        let st = open.get(u);
        // Encore là, mais avec une date d'abonnement postérieure à l'instantané précédent : parti puis revenu entre les deux
        if (st && i && ts && ts > T[i - 1] + DAY && st.ts !== ts) {
          st.eLo = T[i - 1]; st.eHi = Math.min(ts, T[i]); st.open = false;
          open.delete(u);
          step.refollow.push({ u, ts });
          st = null;
        }
        if (st) { st.eLo = T[i]; if (ts) st.ts = ts; continue; }
        const before = stints.has(u);
        let sLo, sHi, kind;
        if (ts && (!i || ts > T[i - 1])) { sHi = Math.min(ts, T[i]); sLo = sHi - 1; kind = before ? 'back' : 'new'; }
        else if (i) { sLo = T[i - 1]; sHi = T[i]; kind = before || ts ? 'back' : 'new'; }
        else { sLo = -Infinity; sHi = T[0]; kind = 'new'; }
        const ns = { sLo, sHi, eLo: T[i], eHi: Infinity, open: true, ts };
        push(u, ns);
        open.set(u, ns);
        if (step && !step.refollow.some(r => r.u === u)) step.plus.push({ u, ts, kind });
      }
      if (step) steps.push(step);
    }
    return { counts, steps, stints, curve: histCurve(stints, T) };
  }
  // Fourchette du nombre de personnes présentes : début de chaque mois et chaque instantané
  function histCurve(stints, T) {
    const N = T.length;
    if (!N) return [];
    const all = [];
    let t0 = T[0];
    for (const arr of stints.values()) for (const st of arr) { all.push(st); if (isFinite(st.sLo) && st.sHi < t0) t0 = st.sHi; }
    const times = new Set(T);
    const d0 = new Date(t0 * 1000), d1 = new Date(T[N - 1] * 1000);
    for (let y = d0.getUTCFullYear(), m = d0.getUTCMonth() + 1; ; m === 11 ? (y++, m = 0) : m++) {
      const t = Date.UTC(y, m, 1) / 1000;
      if (t > T[N - 1] || y > d1.getUTCFullYear() + 1) break;
      times.add(t);
    }
    // Début de la courbe : juste avant la première arrivée connue
    if (t0 < T[0]) times.add(t0);
    const pts = [];
    for (const t of [...times].sort((a, b) => a - b)) {
      let lo = 0, hi = 0;
      for (const st of all) { if (st.sHi <= t && t <= st.eLo) lo++; if (st.sLo < t && t < st.eHi) hi++; }
      const si = T.indexOf(t);
      pts.push({ t, lo, hi: t < T[0] ? null : hi, snap: si >= 0 ? si : -1 });
    }
    return pts;
  }
  // Arrivées et départs entre deux instantanés quelconques
  function snapDiff(A, B) {
    const plus = [], minus = [];
    for (const [u, ts] of B) if (!A.has(u)) plus.push({ u, ts });
    for (const [u, ts] of A) if (!B.has(u)) minus.push({ u, ts });
    return { plus, minus };
  }
  // Titres distincts quand deux fichiers partagent la même description (posts.json et posts_1.json, par exemple)
  function uniqueTitles(paths) {
    const out = new Map(), by = new Map();
    for (const p of paths) {
      const d = describe(String(p).endsWith('.json') ? p : p + '.json');
      const t = d.title || d.base.replace(/_/g, ' ');
      out.set(p, t);
      if (!by.has(t)) by.set(t, []);
      by.get(t).push(p);
    }
    for (const [t, ps] of by) {
      if (ps.length < 2) continue;
      const bases = ps.map(p => baseOf(String(p).endsWith('.json') ? p : p + '.json'));
      ps.forEach((p, i) => {
        const b = bases[i], m = b.match(/_(\d+)$/);
        let suf;
        if (bases.filter(x => x === b).length > 1) { const seg = String(p).split('/'); suf = $t`dossier ${(seg[seg.length - 2] || '?').replace(/_/g, ' ')}`; }
        else suf = m ? $t`partie ${m[1]}` : $t`fichier ${b}.json`;
        out.set(p, t + ' · ' + suf);
      });
    }
    return out;
  }

  /* ---------- Code de verrouillage ----------
   * Seule une empreinte du code est gardée (PBKDF2-SHA-256, sel aléatoire) : le code lui-même n'est écrit nulle part. */
  const PIN_ITER = 150000;
  async function pinDerive(pin, salt, iter) {
    const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(String(pin)), 'PBKDF2', false, ['deriveBits']);
    return b64(new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: iter }, key, 256)));
  }
  async function pinMake(pin, delay) {
    const salt = crypto.getRandomValues(new Uint8Array(16));
    return { v: 1, salt: b64(salt), iter: PIN_ITER, hash: await pinDerive(pin, salt, PIN_ITER), len: String(pin).length, delay: delay == null ? 60 : delay };
  }
  async function pinCheck(pin, lock) {
    if (!lock || !lock.hash || !/^\d{4,8}$/.test(String(pin))) return false;
    const h = await pinDerive(pin, unb64(lock.salt), lock.iter || PIN_ITER);
    let diff = h.length ^ lock.hash.length;
    for (let i = 0; i < h.length; i++) diff |= h.charCodeAt(i) ^ (lock.hash.charCodeAt(i) || 0);
    return diff === 0;
  }
  // Attente imposée après des erreurs : 5 essais libres, puis 30 s, 1 min, 2 min… plafonnée à 15 min
  const pinWait = fails => (fails < 5 ? 0 : Math.min(900, 30 * 2 ** (fails - 5)));

  /* ---------- Bilan annuel ----------
   * d : activité [{k,u,ts}], conversations [{c, months {AAAA-MM: [toi, autres]}, u, title, group}],
   * messages de l'année [{f,ts,x,k}], pubs vues et connexions [ts], abonnés F et abonnements G (pseudo → date),
   * self : tes noms affichés, own : tes pseudos. Rien n'est estimé : tout vient des dates enregistrées. */
  const ymd = ts => { const d = new Date(ts * 1000); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  function yearStats(d, year) {
    const Y = String(year), P = String(year - 1);
    const yearOf = ts => new Date(ts * 1000).getFullYear();
    const tot = () => ({ like: 0, comment: 0, story: 0, saved: 0, sent: 0, received: 0, convs: 0, ads: 0, logins: 0 });
    const T = tot(), PT = tot(), months = {}, monthsMsg = {};
    for (let m = 1; m <= 12; m++) { const k = Y + '-' + String(m).padStart(2, '0'); months[k] = 0; monthsMsg[k] = 0; }
    const heat = new Array(168).fill(0), days = new Map(), people = new Map(), own = d.own || new Set();
    const person = u => { let p = people.get(u); if (!p) people.set(u, (p = { u, like: 0, comment: 0, story: 0, saved: 0, msgs: 0 })); return p; };
    let first = 0, last = 0;
    const seen = ts => { const dk = ymd(ts); days.set(dk, (days.get(dk) || 0) + 1); heat[dayHour(ts)]++; if (!first || ts < first) first = ts; if (ts > last) last = ts; };
    for (const a of d.acts || []) {
      if (!a.ts || a.k === 'view') continue;
      const k = a.k === 'like_c' ? 'like' : a.k === 'story_like' ? 'story' : a.k, y = yearOf(a.ts);
      if (!(k in T)) continue;
      if (y === year - 1) { PT[k]++; continue; }
      if (y !== year) continue;
      T[k]++;
      months[ym(a.ts)]++;
      seen(a.ts);
      if (a.u && !own.has(a.u)) person(a.u)[k]++;
    }
    let topConv = null;
    for (const c of d.convs || []) {
      let nn = 0, mine = 0, pn = 0, pmine = 0;
      for (const [mk, v] of Object.entries(c.months || {})) {
        if (mk.startsWith(Y + '-')) { nn += v[0] + v[1]; mine += v[0]; monthsMsg[mk] = (monthsMsg[mk] || 0) + v[0]; }
        else if (mk.startsWith(P + '-')) { pn += v[0] + v[1]; pmine += v[0]; }
      }
      T.sent += mine; T.received += nn - mine; if (nn) T.convs++;
      PT.sent += pmine; PT.received += pn - pmine; if (pn) PT.convs++;
      if (nn && c.u && !c.group && !own.has(c.u)) person(c.u).msgs += nn;
      if (nn && (!topConv || nn > topConv.n)) topConv = { a: c.a, c: c.c, n: nn, mine, title: c.title || '', u: c.u || null, group: !!c.group };
    }
    const self = d.self || new Set(), words = new Map(), emos = new Map();
    for (const m of d.msgs || []) {
      if (!m.ts || yearOf(m.ts) !== year || !self.has(m.f) || msgClass(m) === 'systeme') continue;
      seen(m.ts);
      if (m.x && msgClass(m) === 'texte') { eachWord(cleanMsgText(m.x), w => inc(words, w)); eachEmoji(m.x, e => inc(emos, e)); }
    }
    for (const [key, list] of [['ads', d.ads], ['logins', d.logins]]) for (const ts of list || []) { if (!ts) continue; const y = yearOf(ts); if (y === year) T[key]++; else if (y === year - 1) PT[key]++; }
    const fresh = M => [...(M || new Map())].filter(([u, ts]) => ts && yearOf(ts) === year && !own.has(u)).sort((a, b) => a[1] - b[1]).map(([u, ts]) => ({ u, ts }));
    let bestDay = null;
    for (const [k, v] of days) if (!bestDay || v > bestDay.n || (v === bestDay.n && k < bestDay.date)) bestDay = { date: k, n: v };
    let bestMonth = null;
    for (const [k, v] of Object.entries(months)) { const t = v + (monthsMsg[k] || 0); if (t && (!bestMonth || t > bestMonth.n)) bestMonth = { month: k, n: t }; }
    const lg = x => Math.log2(1 + (x || 0));
    const top = [...people.values()].map(p => Object.assign(p, { score: 10 * lg(p.like) + 16 * lg(p.comment) + 12 * lg(p.story) + 5 * lg(p.saved) + 18 * lg(p.msgs) }))
      .filter(p => p.score > 0).sort((a, b) => b.score - a.score || a.u.localeCompare(b.u)).slice(0, 10);
    return { year, totals: T, prev: PT, months, monthsMsg, heat, days: days.size, bestDay, bestMonth, people: top, topConv,
      words: topN(words, 30), emos: topN(emos, 16), first, last, newF: fresh(d.F), newG: fresh(d.G) };
  }

  /* ---------- Anecdotes (4.0) ----------
   * Faits tirés des statistiques déjà calculées. Chaque anecdote : humeur du petit personnage, texte,
   * et les noms à flouter en mode discret (hide). Rien n'est estimé : sans la donnée, pas d'anecdote. */
  const NF_FR = new Intl.NumberFormat('fr-FR'), NF0 = { format: x => (LG.fr() ? NF_FR.format(x) : LG.n(x)) };
  const DFL = LG.date({ day: 'numeric', month: 'long', year: 'numeric' });
  const DAYS_FR = LG.keep(() => [$t('lundi'), $t('mardi'), $t('mercredi'), $t('jeudi'), $t('vendredi'), $t('samedi'), $t('dimanche')]);
  const fdl = ts => DFL.format(new Date(ts * 1000));
  const fdk = k => DFL.format(new Date(k + 'T12:00:00'));
  const MFL = LG.date({ month: 'long', year: 'numeric' });
  function durFr(sec) {
    if (sec < 3600) return $t`${Math.max(1, Math.round(sec / 60))} min`;
    if (sec < 86400) return $t`${Math.round(sec / 3600)} h`;
    const d = Math.round(sec / 86400);
    if (d < 60) return pl(d, 'jour', 'jours');
    const m = Math.round(d / 30.44);
    return m < 24 ? $t`${m} mois` : $t`${LG.n(Math.round((m / 12) * 10) / 10)} ans`;
  }
  /* ---------- Constats (5.2.2) ----------
   * Une remarque pince-sans-rire, posée sous un vrai chiffre. Règles tenues par les tests :
   *  - jamais au hasard : les mêmes chiffres donnent toujours la même phrase, et rien ne s'affiche sous le seuil ;
   *  - jamais un nom, un pseudo ni un mot de l'archive : seulement des nombres déjà affichés ailleurs dans l'appli ;
   *  - rien sur ce qui peut blesser (départs, silences, messages sans réponse, blocages), ni sur les sauvegardes et les erreurs.
   * quip(genre, chiffres) rend { fact, line } (le constat complet, et la remarque seule quand le chiffre est déjà à l'écran), ou null. */
  const nfq = x => NF0.format(Math.round(x || 0));
  const QUIPS = {
    // { n, tot, quoi } : ce qui se passe entre minuit et 5 h
    nuit(d) {
      const p = d.n / d.tot;
      if (!(d.n >= 50 && p >= 0.15)) return null;
      return [$t`${nfq(100 * p)} % de tes ${d.quoi} entre minuit et 5 h.`, p >= 0.5 ? $t("À ce stade, c'est le jour qui fait exception.") : p >= 0.3 ? $t('Ton fuseau horaire officiel reste à confirmer.') : $t("Le reste de la journée sert d'échauffement.")];
    },
    // { n, next, tot, sujet, quoi, suivant } : un n° 1 très loin devant
    ecrase(d) {
      if (!(d.n >= 200 && d.next > 0 && d.n > 3 * d.next)) return null;
      return [$t`${d.sujet} pèse ${nfq((100 * d.n) / d.tot)} % de tes ${d.quoi}.`, $t`Plus de ${nfq(Math.ceil(d.n / d.next) - 1)} fois ${d.suivant} : pas eu besoin de photo-finish.`];
    },
    // { n } jours de suite
    serie(d) {
      if (!(d.n >= 30)) return null;
      return [$t`Ta plus longue série : ${nfq(d.n)} jours de suite.`, d.n >= 366 ? $t("Plus d'un an sans en sauter un. Peu de plantes vertes ont ce suivi.") : d.n >= 100 ? $t('Beaucoup de bonnes résolutions ont tenu moins longtemps.') : $t('Dimanches compris.')];
    },
    // { n, quoi } en une seule journée
    rafale(d) {
      if (!(d.n >= 300)) return null;
      const m = Math.round(1440 / d.n);
      return [$t`${nfq(d.n)} ${d.quoi} en une seule journée.`, d.n > 1440 ? $t("Plus d'un par minute, nuit comprise.") : m <= 1 ? $t('Environ un par minute, nuit comprise.') : $t`Environ un toutes les ${m} minutes, nuit comprise.`];
    },
    // TikTok : { n } vidéos ouvertes en une journée ; { n } vidéos dans une même session
    pouce: d => (d.n >= 500 ? [$t`${nfq(d.n)} vidéos ouvertes en une seule journée.`, $t('Le pouce a fait des heures sup.')] : null),
    session: d => (d.n >= 100 ? [$t`${nfq(d.n)} vidéos dans ta plus longue session.`, $t('« Allez, la dernière » est une notion assez souple.')] : null),
    // { n, abonnes } : annonceurs
    annonceurs(d) {
      if (!(d.n >= 50)) return null;
      return [$t`${nfq(d.n)} annonceurs te ciblent.`, d.abonnes && d.n > d.abonnes ? $t`Pour ${pl(d.abonnes, 'abonné', 'abonnés')} : ton public le plus fourni n'est pas celui que tu as choisi.` : $t`À un par jour, il faudrait ${durFr(d.n * 86400)} pour tous les saluer.`];
    },
    // { n, src, chez } : activité hors TikTok, ou hors Facebook (5.3)
    pistage(d) {
      const chez = d.chez === 'Facebook' ? 'Facebook' : 'TikTok';
      return d.n >= 100 && d.src >= 2 ? [$t`${nfq(d.n)} événements envoyés à ${chez} par ${nfq(d.src)} applis et sites.`, $t`Aucun n'a eu besoin que tu ouvres ${chez}.`] : null;
    },
    fantomes: d => (d.n >= 30 ? [$t`${nfq(d.n)} comptes suivis depuis plus d'un an sans un like ni un mot.`, $t('Une cohabitation très calme.')] : null),
    likes: d => (d.n >= 5000 ? [$t`${nfq(d.n)} likes donnés.`, $t`À une seconde pièce, ça fait ${durFr(d.n)} de pouce.`] : null),
    plustard: d => (d.n >= 30 ? [$t`${nfq(d.n)} vidéos dans « À regarder plus tard ».`, $t`À une par jour, la liste sera vide dans ${durFr(d.n * 86400)}. À condition de ne plus rien y ajouter.`] : null),
    boucle: d => (d.n >= 50 ? [$t`${nfq(d.n)} écoutes pour ton morceau le plus rejoué.`, $t("À ce stade, c'est lui qui te connaît par cœur.")] : null),
    // Netflix (5.5) : { sec } de visionnage ; { n } épisodes d'affilée ; { n } titres de Ma liste jamais lancés ; { sec } de bandes-annonces ; { n } lancés tout seuls
    heures: d => (d.sec >= 360000 ? [$t`${nfq(d.sec / 3600)} heures de visionnage.`, $t`À 35 heures par semaine, c'est ${nfq(Math.floor(d.sec / 126000))} semaines de travail. Congés non compris.`] : null),
    marathon: d => (d.n >= 6 ? [$t`${nfq(d.n)} épisodes d'affilée.`, d.n >= 15 ? $t('« Encore un » a fini par vouloir dire « tous ».') : $t('« Encore un, et au lit. »')] : null),
    cimetiere: d => (d.n >= 20 ? [$t`${nfq(d.n)} titres de Ma liste jamais lancés.`, $t`À un par soir, il faudrait ${durFr(d.n * 86400)} pour en venir à bout.`] : null),
    annonces: d => (d.sec >= 3600 ? [$t`${durFr(d.sec)} d'aperçus et de bandes-annonces.`, $t('De la réclame pour un service déjà payé.')] : null),
    toutseul: d => (d.n >= 100 ? [$t`${nfq(d.n)} visionnages lancés tout seuls.`, $t('La télécommande a connu des périodes calmes.')] : null),
    // WhatsApp (5.7) : { n } vocaux ; { n } médias exportés sans leur fichier ; { n } messages modifiés
    vocaux: d => (d.n >= 100 ? [$t`${nfq(d.n)} vocaux dans tes discussions.`, $t('Le téléphone sert donc encore à parler.')] : null),
    omis: d => (d.n >= 200 ? [$t`${nfq(d.n)} médias omis à l'export.`, $t("WhatsApp jure qu'ils étaient là.")] : null),
    modifies: d => (d.n >= 30 ? [$t`${nfq(d.n)} messages modifiés après envoi.`, $t('Le premier jet manquait de recul.')] : null),
  };
  function quip(kind, d) {
    const r = d && Object.prototype.hasOwnProperty.call(QUIPS, kind) ? QUIPS[kind](d) : null;
    return r ? { kind, fact: r[0], line: r[1] } : null;
  }
  const quipLine = (kind, d) => { const q = quip(kind, d); return q ? ' ' + q.line : ''; };
  // Le constat du jour, sur un accueil : toujours le même dans la journée, un autre le lendemain s'il y en a plusieurs
  function dayQuip(list, day) {
    const L = (list || []).map(([k, d]) => quip(k, d)).filter(Boolean);
    return L.length ? L[((day % L.length) + L.length) % L.length] : null;
  }
  function anecdotes(d) {
    const F = [], add = (id, mood, text, hide) => F.push({ id, mood, text, hide: (hide || []).filter(Boolean) });
    const T = d.deep || {}, nf = x => NF0.format(Math.round(x || 0));
    if (T.laughMe >= 3) add('rires', 'rieur', $t`Tu as ri ${nf(T.laughMe)} fois par écrit (mdr, ptdr, haha, 😂…), contre ${nf(T.laughThem)} fois chez les autres. ${T.laughMe > T.laughThem ? $t('Tu ris plus qu\'on ne rit avec toi.') : $t('On rit plus avec toi que tu ne ris.')}`);
    if (T.nightMe >= 5 && T.sent) add('nuit', 'nuit', `${$t`${nf(T.nightMe)} de tes messages sont partis entre minuit et 5 h, soit ${nf((100 * T.nightMe) / T.sent)} % de tout ce que tu as envoyé.`}${quipLine('nuit', { n: T.nightMe, tot: T.sent, quoi: 'messages' })}${d.nightName ? ` ${$t`Ton complice de nuit : ${d.nightName}.`}` : ''}`, [d.nightName]);
    if (T.wordsMe >= 500) { const pages = T.wordsMe / 250, novels = T.wordsMe / 80000; add('pages', 'fier', $t`Tu as écrit ${nf(T.wordsMe)} mots dans tes messages : de quoi remplir environ ${nf(pages)} pages de livre${novels >= 1 ? `, soit ${LG.n(Math.round(novels * 10) / 10)} ${word(novels >= 2 ? 2 : 1, 'roman', 'romans')}` : ''}.`); }
    if (T.longest && T.longest.n >= 200) add('long', 'surpris', $t`${T.longest.me ? $t('Ton plus long message') : $t('Le plus long message que tu as reçu')} fait ${nf(T.longest.n)} caractères, le ${fdl(T.longest.ts)}. À ce stade, c'est une lettre.`);
    if (T.bestDay && T.bestDay.n >= 20) add('jour', 'surpris', `${$t`Le ${fdk(T.bestDay.date)}, ${nf(T.bestDay.n)} messages en une seule journée${d.bestDayName ? $t`, surtout avec ${d.bestDayName}` : ''}. Ta journée la plus bavarde.`}${quipLine('rafale', { n: T.bestDay.n, quoi: $t('messages') })}`, [d.bestDayName]);
    if (T.streak && T.streak.n >= 3) add('serie', 'fier', `${$t`${nf(T.streak.n)} jours de suite à échanger avec ${d.streakName || $t('la même personne')}, du ${fdk(T.streak.from)} au ${fdk(T.streak.to)}.`}${quipLine('serie', { n: T.streak.n })}`, [d.streakName]);
    if (T.silence && T.silence.s >= 60 * 86400) add('silence', 'nostalgique', $t`Le plus long silence brisé : ${durFr(T.silence.s)} sans un mot${d.silenceName ? $t` avec ${d.silenceName}` : ''}, puis ${T.silence.me ? $t('c\'est toi qui as relancé') : $t('on t\'a relancé')} le ${fdl(T.silence.to)}.`, [d.silenceName]);
    if (d.rtMe != null && d.rtThem != null) add('delais', 'pensif', `${$t`En médiane, tu réponds en ${durFr(d.rtMe)} ; on te répond en ${durFr(d.rtThem)}. ${d.rtMe < d.rtThem ? $t('Tu dégaines plus vite.') : d.rtMe > d.rtThem ? $t('Tu prends ton temps.') : $t('Même tempo.')}`}${d.rtWho ? $t` (Compte ${d.rtWho}.)` : ''}`, [d.rtWho]);
    if (d.emo && d.emo[1] >= 3) add('emoji', 'rieur', $t`Ton émoji fétiche : ${d.emo[0]}, envoyé ${nf(d.emo[1])} fois.`);
    if (d.word && d.word[1] >= 3) add('mot', 'content', $t`Ton mot fétiche : « ${d.word[0]} », écrit ${nf(d.word[1])} fois.`, [d.word[0]]);
    if (d.peak && d.peak.n) add('heure', 'content', $t`Ton heure de pointe sur Instagram : le ${DAYS_FR[Math.floor(d.peak.i / 24)]} vers ${d.peak.i % 24} h.`);
    if (d.likes >= 10 && d.likesFrom) { const days = Math.max(1, ((d.likesTo || d.likesFrom) - d.likesFrom) / 86400); add('likes', 'fier', `${$t`${nf(d.likes)} likes donnés depuis ${MFL.format(new Date(d.likesFrom * 1000))}, soit ${LG.n(Math.round((d.likes / days) * 10) / 10)} par jour en moyenne.`}${quipLine('likes', { n: d.likes })}`); }
    if (d.topLike && d.topLike[1] >= 3) add('fan', 'content', $t`La personne que tu likes le plus : ${d.topLike[0]}, ${nf(d.topLike[1])} fois.`, [d.topLike[0]]);
    if (d.ghosts >= 1) add('fantomes', 'pensif', `${$t`${pl(d.ghosts, 'compte suivi', 'comptes suivis')} depuis plus d'un an sans un seul like, commentaire ni message de ta part.`}${quipLine('fantomes', { n: d.ghosts })}`);
    if (d.lost) add('perdu', 'nostalgique', $t`${d.lost.name} : ${nf(d.lost.n)} messages échangés, puis plus rien depuis ${durFr(d.lost.since)}.`, [d.lost.name]);
    if (d.ads >= 5 && d.adsFrom) add('pubs', 'surpris', $t`${nf(d.ads)} publicités vues, d'après ton archive, depuis le ${fdl(d.adsFrom)}.`);
    if (d.advertisers >= 1) add('annonceurs', 'surpris', `${$t`${pl(d.advertisers, 'annonceur a', 'annonceurs ont')} utilisé ton activité ou une liste de clients contenant tes coordonnées.`}${quipLine('annonceurs', { n: d.advertisers, abonnes: d.followers })}`);
    if (d.logins >= 5 && d.loginsFrom) add('connexions', 'pensif', $t`${nf(d.logins)} connexions enregistrées par Instagram depuis le ${fdl(d.loginsFrom)}.`);
    if (d.firstMsg && d.firstMsg.ts) add('premier', 'nostalgique', $t`Ton plus vieux message conservé date du ${fdl(d.firstMsg.ts)}${d.firstMsg.name ? $t`, avec ${d.firstMsg.name}` : ''}.`, [d.firstMsg.name]);
    if (d.oldest) add('ancien', 'fier', $t`Ton plus ancien abonné encore là : ${d.oldest.name}, depuis le ${fdl(d.oldest.ts)}.`, [d.oldest.name]);
    if (d.followers >= 10) add('mutuels', 'content', $t`${nf((100 * d.mutual) / d.followers)} % de tes abonnés sont des mutuels : tu les suis aussi.`);
    if (d.epoch) add('epoque', 'nostalgique', $t`En ${d.epoch.year}, ta conversation la plus active était avec ${d.epoch.name} : ${nf(d.epoch.n)} messages cette année-là.`, [d.epoch.name]);
    if ((T.fmt || {}).vocal >= 3) add('vocaux', 'content', $t`${nf(T.fmt.vocal)} messages vocaux échangés. Les doigts, eux, se reposent.`);
    if ((T.fmt || {}).reel >= 3) add('reels', 'rieur', $t`${nf(T.fmt.reel)} reels partagés en message : autant de « regarde ça ».`);
    if (T.relMe + T.relThem >= 3) add('relances', 'pensif', $t`Tu as relancé ${nf(T.relMe)} conversations après au moins 2 jours de silence ; on t'a relancé ${nf(T.relThem)} fois.`);
    if (d.bestMonth) add('mois', 'surpris', $t`Ton mois le plus actif de tout l'historique : ${d.bestMonth.label}, avec ${nf(d.bestMonth.n)} likes, commentaires et messages envoyés.`);
    return F;
  }
  // Moments datés de ton propre compte (publications, stories, reels, photo et changements de profil) pour « Ce jour-là »
  const MOMENT_F = /^(posts(_\d+)?|archived_posts|reels|stories|profile_photos|profile_changes)$/;
  const PROFILE_FIELD = [[/^(name|nom)$/i, 'nom', true], [/^(username|nom d.utilisateur|pseudo)$/i, 'pseudo', true], [/^(bio|biograph)/i, 'bio', true],
    [/^(website|site)/i, $k('site web'), false], [/^(e-?mail|adresse e-?mail)/i, $k('adresse e-mail'), false], [/(phone|t[ée]l[ée]phone)/i, $k('numéro de téléphone'), false], [/^(gender|genre)/i, 'genre', false]];
  function momentOf(f, j) {
    if (!MOMENT_F.test(f) || !j || typeof j !== 'object') return null;
    const cap = s => { s = typeof s === 'string' ? s.replace(/\s+/g, ' ').trim() : ''; return s.length > 90 ? s.slice(0, 88) + '…' : s; };
    const media0 = Array.isArray(j.media) && j.media[0] && typeof j.media[0] === 'object' ? j.media[0] : {};
    if (f === 'profile_photos') return { kind: 'photo' };
    if (f === 'profile_changes') {
      const P = lvPairs(j), get = re => { const q = P.find(x => re.test(x.path[x.path.length - 1] || '') && typeof x.v === 'string'); return q ? q.v : ''; };
      const ch = get(/^(changed|changement|modifi|élément modifié|champ)/i), nv = get(/^(new value|nouvelle valeur)/i);
      const fd0 = PROFILE_FIELD.find(([re]) => re.test(ch.trim()));
      // E-mail, téléphone, site : jamais la valeur, seulement ce qui a changé
      return { kind: 'profil', field: fd0 ? fd0[1] : ch ? ch.toLowerCase() : 'profil', value: fd0 && fd0[2] ? cap(nv) : '' };
    }
    const kind = f === 'reels' ? 'reel' : f === 'stories' ? 'story' : f === 'archived_posts' ? 'archive' : 'post';
    return { kind, caption: cap(j.title || media0.title || '') };
  }
  // Ce jour-là : éléments datés tombant le même jour et le même mois, les années précédentes (heure locale)
  function onThisDay(items, today) {
    const t = new Date(today), m = t.getMonth(), dd = t.getDate(), y0 = t.getFullYear();
    const out = new Map();
    for (const it of items) {
      if (!it.ts) continue;
      const d = new Date(it.ts * 1000);
      if (d.getMonth() !== m || d.getDate() !== dd || d.getFullYear() >= y0) continue;
      const y = d.getFullYear();
      if (!out.has(y)) out.set(y, []);
      out.get(y).push(it);
    }
    return [...out.entries()].sort((a, b) => b[0] - a[0]).map(([year, list]) => ({ year, ago: y0 - year, list }));
  }

  /* ---------- Recherche dans les messages (4.1) ----------
   * Sur le texte normalisé (minuscules, sans accents, ligatures dépliées). Mot entier par défaut :
   * un mot ne remonte plus à l'intérieur d'un autre (« ami » ne trouve pas « amitié », mais trouve « l'ami »).
   * « Contient » cherche aussi les bouts de mots. « Orthographe approchante » ajoute les pluriels et,
   * à partir de 5 lettres, les mots du vocabulaire réel à une faute de frappe près. */
  const WB_L = '(?<![\\p{L}\\p{N}])', WB_R = '(?![\\p{L}\\p{N}])';
  const reEsc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  // Distance d'au plus une opération : remplacement, ajout, suppression ou inversion de deux lettres voisines
  function within1(a, b) {
    if (a === b) return true;
    const la = a.length, lb = b.length;
    if (Math.abs(la - lb) > 1) return false;
    let i = 0;
    while (i < la && i < lb && a[i] === b[i]) i++;
    if (la === lb) {
      if (a.slice(i + 1) === b.slice(i + 1)) return true;
      return a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2);
    }
    return la > lb ? a.slice(i + 1) === b.slice(i) : a.slice(i) === b.slice(i + 1);
  }
  function buildVocab(text) {
    const v = new Set();
    for (const m of String(text || '').matchAll(/[\p{L}\p{N}]+/gu)) v.add(m[0]);
    return v;
  }
  function termVariants(t, vocab, fuzzy) {
    const out = new Set([t]);
    if (!fuzzy || !vocab || !/^[\p{L}\p{N}]+$/u.test(t)) return [...out];
    const add = w => { if (vocab.has(w)) out.add(w); };
    if (t.length >= 3) {
      add(t + 's'); add(t + 'x'); add(t + 'es');
      if (/[sx]$/.test(t)) add(t.slice(0, -1));
      if (/es$/.test(t)) add(t.slice(0, -2));
      if (/al$/.test(t)) add(t.slice(0, -2) + 'aux');
      if (/aux$/.test(t)) add(t.slice(0, -3) + 'al');
    }
    if (t.length >= 5) for (const w of vocab) {
      if (out.size >= 40) break;
      if (w.length >= 4 && Math.abs(w.length - t.length) <= 1 && within1(w, t)) out.add(w);
    }
    return [...out];
  }
  // Plan de recherche : un motif par terme (ses variantes), le terme le plus long sert au balayage
  function searchPlan(q, opts, vocab) {
    opts = opts || {};
    const terms = normText(q).trim().split(' ').filter(Boolean);
    if (!terms.length) return null;
    const whole = opts.mode !== 'contains';
    const parts = terms.map(t => {
      const vs = termVariants(t, vocab, !!opts.fuzzy).sort((a, b) => b.length - a.length);
      return { t, vs, src: (whole ? WB_L : '') + '(?:' + vs.map(reEsc).join('|') + ')' + (whole ? WB_R : '') };
    });
    const primary = parts.reduce((a, b) => (b.t.length > a.t.length ? b : a));
    return { q, terms, parts, primary, whole, fuzzy: !!opts.fuzzy, phrase: parts.length > 1 ? parts.map(p => p.src).join('[^\\p{L}\\p{N}\\n]+') : null };
  }
  // Une archive : { text, off, ci, ts, me } ; filtres : ci (conversation), t0/t1 (dates), who ('me' | 'them')
  function searchIn(C, plan, f) {
    f = f || {};
    const out = { total: 0, occ: 0, hits: [] };
    if (!plan || !C || !C.off || !C.off.length) return out;
    const text = C.text, off = C.off;
    const re = new RegExp(plan.primary.src, 'gu');
    const others = plan.parts.filter(p => p !== plan.primary).map(p => new RegExp(p.src, 'u'));
    let m;
    while ((m = re.exec(text))) {
      const p = m.index;
      let lo = 0, hi = off.length - 1;
      while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (off[mid] <= p) lo = mid; else hi = mid - 1; }
      const end = lo + 1 < off.length ? off[lo + 1] - 1 : text.length;
      re.lastIndex = end + 1;
      if (f.ci != null && C.ci[lo] !== f.ci) continue;
      if (f.t0 != null && !(C.ts[lo] >= f.t0 && C.ts[lo] < f.t1)) continue;
      if (f.who === 'me' && !(C.me && C.me[lo])) continue;
      if (f.who === 'them' && !(C.me && !C.me[lo])) continue;
      const msg = text.slice(off[lo], end);
      if (others.some(r => !r.test(msg))) continue;
      out.total++;
      // Apparitions : la phrase entière si elle y figure, sinon le terme le plus long
      const ph = plan.phrase ? (msg.match(new RegExp(plan.phrase, 'gu')) || []).length : 0;
      out.occ += ph || (msg.match(new RegExp(plan.primary.src, 'gu')) || []).length;
      out.hits.push({ i: lo, ts: C.ts[lo] });
    }
    return out;
  }
  // Passages à surligner dans le texte d'origine (accents et majuscules conservés à l'affichage)
  function hlRanges(x, plan) {
    if (!plan || !x) return [];
    let s = '';
    const st = [], en = [];
    for (let i = 0; i < x.length;) {
      const ch = String.fromCodePoint(x.codePointAt(i)), n = /\s/.test(ch) ? ' ' : normText(ch);
      for (let k = 0; k < n.length; k++) { s += n[k]; st.push(i); en.push(i + ch.length); }
      i += ch.length;
    }
    const re = new RegExp(plan.parts.map(p => p.src).join('|'), 'gu'), R = [];
    let m;
    while ((m = re.exec(s))) { if (!m[0].length) { re.lastIndex++; continue; } R.push([st[m.index], en[m.index + m[0].length - 1]]); }
    return R;
  }

  /* ---------- Croiser les plateformes (5.1) : socle commun ----------
   * Aucune plateforme ne lit les données d'une autre. Pour qu'un jour une vue les croise (activité de toutes tes applis
   * sur un même calendrier, même personne sur deux plateformes), chacune expose deux vues au même format :
   *   activity(agg) → { unit, months: { 'AAAA-MM': n }, days: { 'AAAA-MM-JJ': n } | null }   (heure du téléphone)
   *   people(agg)   → [{ id, name, n, first, last }]   (vraies personnes ; [] si la plateforme n'en a pas, comme YouTube)
   * Instagram : igActivity / igPeople ci-dessous ; modules : api.activity / api.people. Les deux fonctions pures suivantes
   * assemblent ces vues. Un rapprochement de personnes n'est qu'une piste (même nom simplifié, porté par une seule
   * personne de chaque côté) : rien n'est jamais relié tout seul, comme pour les conversations d'Instagram. */
  function crossActivity(list) {
    const months = {}, days = {};
    const add = (T, k, plat, v) => { if (!(v > 0)) return; const o = T[k] || (T[k] = {}); o[plat] = (o[plat] || 0) + v; };
    for (const x of list || []) {
      if (!x || !x.plat) continue;
      for (const [k, v] of Object.entries(x.months || {})) add(months, k, x.plat, v);
      for (const [k, v] of Object.entries(x.days || {})) add(days, k, x.plat, v);
    }
    return { plats: (list || []).filter(x => x && x.plat).map(x => x.plat), months, days };
  }
  function crossPeople(list) {
    const by = new Map();
    for (const x of list || []) for (const p of (x && x.people) || []) {
      const k = nameKey(p.name || '');
      if (!k || k.replace(/\s/g, '').length < 3) continue;
      let e = by.get(k);
      if (!e) by.set(k, (e = { key: k, plats: {} }));
      (e.plats[x.plat] || (e.plats[x.plat] = [])).push(p);
    }
    return [...by.values()].filter(e => Object.keys(e.plats).length > 1 && Object.values(e.plats).every(a => a.length === 1));
  }
  // Instagram au même format : likes, commentaires, stories… par mois, plus les messages ; personnes par pseudo
  function igActivity(agg) {
    const months = {};
    const add = (k, v) => { if (v > 0) months[k] = (months[k] || 0) + v; };
    for (const [k, mo] of Object.entries((agg && agg.monthly) || {})) for (const [kind, v] of Object.entries(mo || {})) if (kind !== 'view') add(k, +v || 0);
    for (const [k, v] of Object.entries((agg && agg.msg && agg.msg.months) || {})) add(k, Array.isArray(v) ? v.reduce((a, b) => a + (+b || 0), 0) : +v || 0);
    return { unit: 'interactions', months, days: null };
  }
  function igPeople(agg) {
    return Object.entries((agg && agg.people) || {}).map(([u, p]) => ({ id: u, name: u, n: Object.entries(p).reduce((t, [k, v]) => (k === 'last' || k === 'view' ? t : t + (+v || 0)), 0), first: 0, last: (p.last || 0) * 1000 }))
      .filter(p => p.n > 0).sort((a, b) => b.n - a.n);
  }

  /* ---------- Bilan en image, toutes plateformes (5.2.1) ----------
   * Chaque plateforme rend ses lignes au même format, tirées des statistiques déjà en base :
   *   cardRows(agg, année) → [{ k, one, many, months: { 'AAAA-MM': n }, first, last }]   (first et last en millisecondes)
   * L'image est faite pour être publique : ces lignes ne portent que des libellés fixes, des nombres et des dates de début et
   * de fin. Aucun nom, pseudo, mot, titre ni recherche n'y entre, donc aucun ne peut être dessiné.
   * La période est celle de la liste elle-même (première et dernière entrée), coupée à l'année : jamais étendue ni devinée. */
  const CARD_MONTHS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'], CARD_DAY = LG.date({ day: 'numeric', month: 'short' });
  function cardSpan(from, to) {
    if (!from || !to) return '';
    const a = new Date(from), b = new Date(to), f = d => (!LG.fr() ? CARD_DAY.format(d) : (d.getDate() === 1 ? '1er' : d.getDate()) + ' ' + CARD_MONTHS[d.getMonth()]), is = (d, m, j) => d.getMonth() === m && d.getDate() === j;
    if (is(a, 0, 1) && is(b, 11, 31)) return $t('année entière');
    return f(a) === f(b) ? $t`le ${f(a)}` : $t`du ${f(a)} au ${f(b)}`;
  }
  // Les 3 premières lignes non vides de l'année. La première donne aussi les 12 cases (une par mois).
  // Une seule période si toutes les lignes couvrent la même ; sinon chaque nombre porte la sienne.
  // r.div : les mois sont dans une unité plus fine que le nombre affiché (des secondes, pour des heures), arrondi une seule fois, sur le total.
  function yearCard(id, label, rows, year) {
    const t0 = new Date(year, 0, 1).getTime(), t1 = new Date(year + 1, 0, 1).getTime() - 1, DAY = 86400000, M = [];
    for (const r of rows || []) {
      const months = new Array(12).fill(0);
      for (const [k, v] of Object.entries(r.months || {})) if (k.startsWith(year + '-')) months[+k.slice(5, 7) - 1] += v;
      const nb = Math.round(months.reduce((a, b) => a + b, 0) / (r.div || 1));
      if (nb > 0) M.push({ k: r.k, n: nb, label: word(nb, r.one, r.many), months, from: r.first ? Math.max(r.first, t0) : 0, to: r.last ? Math.min(r.last, t1) : 0 });
    }
    if (!M.length) return null;
    const top = M.slice(0, 3), H = top[0];
    const same = top.every(m => Math.abs(m.from - H.from) <= 7 * DAY && Math.abs(m.to - H.to) <= 14 * DAY);
    return { id, label, year, months: H.months, period: same ? cardSpan(H.from, H.to) : '', rows: top.map(m => ({ k: m.k, n: m.n, label: m.label, period: same ? '' : cardSpan(m.from, m.to) })) };
  }
  const cardYears = rows => [...new Set((rows || []).flatMap(r => Object.keys(r.months || {}).filter(k => r.months[k] > 0).map(k => +k.slice(0, 4))))].filter(y => y > 2004).sort((a, b) => b - a);
  // Instagram : mêmes règles que le bilan annuel (yearStats). acts : { k, ts } ; convs : { months: { mois: [envoyés, reçus] }, first, last }
  function igCardRows(acts, convs) {
    const mk = (k, one, many) => ({ k, one, many, months: {}, first: 0, last: 0 });
    const L = { like: mk('like', $k('like donné'), $k('likes donnés')), sent: mk('sent', $k('message envoyé'), $k('messages envoyés')), story: mk('story', $k('réaction aux stories'), $k('réactions aux stories')),
      comment: mk('comment', $k('commentaire'), $k('commentaires')), saved: mk('saved', $k('enregistrement'), $k('enregistrements')) };
    const seen = (r, a, b) => { if (a && (!r.first || a < r.first)) r.first = a; if (b > r.last) r.last = b; };
    for (const a of acts || []) {
      const r = a.ts && L[a.k === 'like_c' ? 'like' : a.k === 'story_like' ? 'story' : a.k];
      if (!r || r === L.sent) continue;
      const mo = ym(a.ts);
      r.months[mo] = (r.months[mo] || 0) + 1;
      seen(r, a.ts * 1000, a.ts * 1000);
    }
    for (const c of convs || []) {
      for (const [mo, v] of Object.entries(c.months || {})) if (v[0] > 0) L.sent.months[mo] = (L.sent.months[mo] || 0) + v[0];
      seen(L.sent, (c.first || 0) * 1000, (c.last || 0) * 1000);
    }
    return Object.values(L);
  }

  /* ---------- Modules de plateforme (5.0) ----------
   * Une fabrique par plateforme reçoit les outils communs et rend son adaptateur : magasins, reconnaissance,
   * import, statistiques, et les fonctions pures dont l'interface a besoin (api). Un module en panne
   * n'empêche pas Instagram de fonctionner : il est simplement absent (l'interface le signale). */
  const core = {
    LG, $t, $k, $x: LG.$x, pl, word, // 5.6 : langue, et accord des nombres
    VERSION, IS_WORKER, openDB, getAll, getOne, putOne, putMany, delKeys, countOf, kvGet, kvSet, prefix, reqP, txDone,
    readEntryText, entryText, entryStream, jsonItems, jsonGroups, jsonDeep, why, parseCSV, csvTables, csvRows, checked, chunk, letters: csvDecoder, peekText, pathKey, h53, norm, normText, eachWord, eachEmoji,
    nameKey, searchPlan, searchIn, buildVocab, hlRanges, onThisDay, ymd, median, longestStreak, dayNum, pool, durFr, fdl, fdk, NF0, DAYS_FR, MFL, quip, quipLine,
    dict, bare, MAX_TS, lastTs, txt, // 5.2.3 : dictionnaires sans prototype, date maximale plausible
    // 5.3 : lecture des archives Facebook et Messenger, et analyse fine des conversations partagée avec Instagram
    fixMoji, lvPairs, normTs, isFbZip, metaDenied, metaProfile, META_PROFILE, addFresh, nameExact, msgClass, cleanMsgText, convDeep, relationBalance,
  };
  const MODULES = {};
  for (const make of platformModules || []) {
    if (typeof make !== 'function') continue;
    try {
      const m = make(core);
      if (!m || !m.id || PLATS.some(p => p.id === m.id && p.ready)) continue;
      for (const [k, def] of Object.entries(m.stores || {})) if (!STORES[k]) STORES[k] = def;
      const at = PLATS.findIndex(p => p.id === m.id);
      const p = Object.assign({ ready: true }, m);
      const soon = PLATS.findIndex(q => !q.ready);
      if (at >= 0) PLATS[at] = p; else if (soon >= 0) PLATS.splice(soon, 0, p); else PLATS.push(p);
      MODULES[m.id] = p;
    } catch (e) { if (typeof console !== 'undefined') console.warn('Module de plateforme ignoré :', e); }
  }
  BACKUP_STORES = Object.keys(STORES);
  // Plateformes connues de cette version, pour l'interface (sans les fonctions)
  const platforms = () => PLATS.map(p => ({ id: p.id, label: p.label, short: p.short || p.label, ready: !!p.ready, soon: p.soon || null, VERSION: p.VERSION || VERSION }));

  return {
    LG, MODULES, platforms, platOf: id => { const p = platOf(id); return p ? { id: p.id, label: p.label, ready: !!p.ready } : null; }, detectPlatform: z => (detectPlatform(z) || {}).id || null,
    parseCSV, csvTables, csvRows, checked, jsonItems, jsonGroups, jsonDeep, entryStream, entryText, singleEntry, pathKey, DB_VERSION,
    crossActivity, crossPeople, igActivity, igPeople, cardSpan, yearCard, cardYears, igCardRows,
    openDB, getAll, getOne, putOne, putMany, delKeys, countOf, kvGet, kvSet, prefix, snapRange, reqP, txDone,
    deleteImport, clearActivity, deleteAccount, readHeader,
    structureReport, structKey, structPath, structName, structAudit, structClean,
    dict, bare, hasProtoKey, tooDeep, unsafePath, ownCode, partOf, missingParts, guardArchive, cleanRecord, LIMITS, MAX_TS, lastTs, why, readErr, normTs, txt, BACKUP_V,
    readZipIndex, readEntryText, fixMoji, personalInfo, relLists, relItem, ownerOf, ownerOfV2, rankTwin, tsOf, textOf, hrefOf, shortcode,
    actKind, scanStats, realCount, recordsOf, tsOfEv, labelInventory, relFileCat, VERSION, norm, normText, looksUser, describe, folderOf, eachWord, eachEmoji, h53, canon, STORES, LEGACY, SCHEMA,
    lvPairs, userFromUrl, uaInfo, nameExact, nameKey, skeleton, evKey, isThreadsPath, buildDir, linkAll, computeLinksAll,
    linkKind, platformOf, scrubKeys, scrubText, scrubSkel, scrubLabs, scrubPath, relHistory, snapDiff, snapTime, uniqueTitles,
    pinMake, pinCheck, pinWait, yearStats, ymd, firstRecord,
    msgClass, fmtOf, convDeep, longestStreak, relationBalance, tagsOf, median, countWords, AGG_V, SILENCE, anecdotes, quip, dayQuip, wrongFormat, onThisDay, momentOf, MOMENT_F,
    isFbZip, metaDenied, metaProfile, sniff, platsOf: z => { const p = detectPlatform(z); return p ? platsOf(z, p) : []; },
    cleanMsgText, within1, buildVocab, termVariants, searchPlan, searchIn, hlRanges,
  };
}
