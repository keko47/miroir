/* Miroir 5.8.0 — lecteurs communs, sortis d'engine.js en 5.7.1 sans rien changer à ce qu'ils font.
 * Ce qui touche aux octets d'une archive, quelle que soit la plateforme : garde-fous contre les fichiers piégés, erreurs dites en clair,
 * ZIP lu sans le décompresser en entier, JSON et CSV lus en flux. Rien ici ne connaît la base, ni une plateforme.
 * Appelée par engineMain, dans la page comme dans le fil d'arrière-plan : elle voyage en tête de MIROIR_MODULES, sous forme de texte, et ne doit donc
 * rien prendre hors de ses deux arguments. LG : la langue (i18n.js) ; recordsOf : la liste d'éléments d'un JSON de Meta (engine.js). */
function miroirLecture(LG, recordsOf) {
  'use strict';
  const { $t, $k } = LG;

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
  const RELEASED = Date.UTC(2026, 11, 27) / 1000, lastTs = () => Math.min(MAX_TS, Math.max(Date.now() / 1000, RELEASED) + 2 * 86400);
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
  const hasProtoKey = text => /proto|\\u00/i.test(text) && PROTO_KEY.test(text); // sans ces lettres, ni échappement, rien à trouver : trois fois plus rapide sur des centaines de Mo (5.8.0)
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
    if (e.file) return entryText(file, e); // dossier décompressé (5.8.0)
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
  /* Dossier décompressé (5.8.0) : chaque fichier est une entrée, avec son chemin et ses octets à elle (e.file). Les lecteurs n'y voient pas de différence avec un ZIP */
  const folderEntry = (f, path) => Object.assign(singleEntry(f), { name: path, file: f });
  async function entryText(file, e) {
    if (e.method !== SINGLE) return readEntryText(file, e);
    if (e.file && e.usize > LIMITS.text) throw new Error($t`fichier trop gros pour être lu (plus de ${mo(LIMITS.text)})`);
    try { return await (e.file || file).text(); } catch (err) { throw readErr(err); }
  }
  // Flux décompressé d'une entrée, morceau par morceau (jamais tout en mémoire) ; onBytes compte les octets lus dans l'archive
  async function entryStream(file, e, onBytes) {
    let s;
    if (e.method === SINGLE) { const f = e.file || file; try { await f.slice(0, 1).arrayBuffer(); } catch (err) { throw readErr(err); } s = f.stream(); } // un fichier devenu inaccessible le dit ici ; en flux, l'erreur n'a plus son nom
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
      if (e.method === SINGLE && !json && !e.file) { if (z.head && z.head.trim()) { R.n++; R.ok++; } else fail(e, $t('fichier vide')); continue; }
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
    const batch = (o && o.batch) || 2000, LINES = (o && o.lines) || CSV_LINES, reader = stream.getReader(), text = csvDecoder(), NONE = new Uint8Array(0);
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
            while (nl >= 0 && nl < to) { if (++lines > LINES) return -2; nl = s.indexOf('\n', nl + 1); }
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

  return {
    UTF8_STRICT, lastTs, jsonDeep, entryStream, dict, peekText, readZipIndex, singleEntry, folderEntry, why, guardArchive, deadZip, readEntryText, bare, tooDeep,
    LIMITS, UTF8, hasProtoKey, guardErr, PROTO_MSG, MAX_TS, metered, meter, SINGLE, csvTables, entryText, jsonItems, jsonGroups, parseCSV, csvRows,
    checked, chunk, csvDecoder, unsafePath, readErr
  };
}
miroirLecture.VERSION = '5.8.0';
if (typeof self !== 'undefined') (self.MIROIR_MODULES = self.MIROIR_MODULES || []).unshift(miroirLecture);
