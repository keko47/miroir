/* Miroir 5.3 — module Messenger (moteur).
 * Branché sur le cœur par engineMain([…, messengerEngine]) : la page comme le fil d'arrière-plan le reçoivent.
 * Lit les discussions du ZIP de Meta au format JSON : le même fichier contient souvent Facebook et Messenger, chacun des deux
 * modules n'y prend que sa part. Accepte aussi l'archive « stockage sécurisé » de Messenger (discussions chiffrées de bout en
 * bout), où chaque discussion est un fichier à plat.
 *
 * Règles de lecture :
 *  - Cinq dossiers de discussions, et eux seuls : inbox, e2ee_cutover (historique d'avant le chiffrement de bout en bout),
 *    archived_threads, filtered_threads et message_requests. Dans chacun, un sous-dossier par discussion et ses fichiers numérotés
 *    message_1.json, message_2.json… Photos, vidéos, vocaux et GIF ne sont jamais ouverts : seul leur genre est noté.
 *  - Fichiers lus en flux (jsonDeep), accents cassés de Meta réparés au passage (fixMoji du cœur).
 *  - Jamais gardés : lien d'invitation d'un groupe, montant et texte d'un paiement, position partagée ou lien de carte, contenu
 *    des publications partagées. D'un lien, seul le site reste.
 *  - Toi : le nom présent dans le plus de discussions. Le nom du profil ne sert qu'à départager, le temps de l'import.
 * Fusion : clé d'un message = discussion (identifiant du dossier, pas le nom de la personne) + milliseconde + rang dans cette
 * milliseconde. Ni texte, ni nom, ni langue : réimporter un export plus récent n'ajoute que les nouveautés, même si quelqu'un a
 * changé de nom. Une même personne dans la boîte de réception et dans l'historique d'avant chiffrement forme une seule fiche. */
function messengerEngine(core) {
  'use strict';
  const VERSION = '5.5.0';
  const ACC = 'ms'; // un seul compte Messenger par appareil (le champ « a » garde la porte ouverte à plusieurs)
  const AGG_V = 1; // version des statistiques Messenger : plus ancienne → recalcul local au lancement
  const STORES = {
    msm: { keyPath: ['a', 'c', 'tm', 'h'], idx: [['at', ['a', 'tm']]], types: { f: 's', k: 's', x: 's', l: 's', d: 'n', v: 'n', u: 'n', r: 'a' } }, // messages
    msc: { keyPath: ['a', 'c'], types: { t: 's', p: 'a', b: 'a', g: 'n', s: 'n' } },                                              // discussions : titre, participants, dossiers
    msacc: { keyPath: 'u', types: { me: 'a', since: 'n', imports: 'a' } },                                                       // compte et historique des imports
  };
  const { h53, pathKey, nameExact, nameKey, LG, $t, $k } = core;
  const pad = x => String(x).padStart(2, '0');
  const dkOf = tm => { const d = new Date(tm); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
  const ymOf = tm => dkOf(tm).slice(0, 7);
  const DAY = 86400000;
  const str = v => (typeof v === 'string' ? v.normalize('NFC').trim() : '');
  const list = v => (Array.isArray(v) ? v : []);
  // Date en millisecondes (ou en secondes dans les vieux exports) ; impossible ou illisible : 0
  function timeOf(m) {
    let t = +(m.timestamp_ms != null ? m.timestamp_ms : m.timestamp);
    if (!(t > 0)) return 0;
    if (t < 1e11) t *= 1000;
    t = Math.floor(t);
    return t < core.lastTs() * 1000 ? t : 0;
  }

  /* ---------- Reconnaissance ---------- */
  const BOX_FR = LG.keep(() => ({ __proto__: null, inbox: $t('Boîte de réception'), e2ee_cutover: $t('Avant le chiffrement de bout en bout'), archived_threads: $t('Archivées'), filtered_threads: $t('Filtrées'), message_requests: $t('Demandes de messages'), e2ee: $t('Discussions chiffrées') }));
  const THREAD = /(^|\/)messages\/(inbox|e2ee_cutover|archived_threads|filtered_threads|message_requests)\/([^/]+)\/message_(\d{1,6})\.json$/;
  const THREAD_ANY = /(^|\/)messages\/(?:inbox|e2ee_cutover|archived_threads|filtered_threads|message_requests)\/[^/]+\/[^/]/;
  const FLAT = /^(?:[^/]+\/)?([^/]+)_(\d{1,6})\.json$/;
  const E2EE_HEAD = h => /"threadName"\s*:/.test(h) || (/"participants"\s*:\s*\[\s*"/.test(h) && /"senderName"\s*:/.test(h));
  // Archive des discussions chiffrées (« stockage sécurisé » de Messenger) : reconnue au début de son premier fichier
  const isFlat = z => !core.isFbZip(z) && /^\s*\{/.test(String(z.head || '').replace(/^\uFEFF/, '')) && E2EE_HEAD(z.head);
  function detect(z) {
    if (z.single || !core.isFbZip(z)) return isFlat(z) ? 45 : 0;
    return z.entries.some(e => THREAD_ANY.test(pathKey(e.name))) ? 900 : 0;
  }
  // Clé d'une discussion : l'identifiant qui termine le nom de son dossier (le début, tiré du nom de la personne, peut changer)
  function threadKey(folder) { const m = /_([a-z0-9-]{8,40})$/.exec(folder); return 't:' + (m && /\d/.test(m[1]) ? m[1] : folder.slice(0, 200)); }
  // Fichier de discussion → { c, box, n }, ou null. Un dossier sensible au-dessus (sécurité, paiements…) l'écarte d'office
  function threadOf(e, z) {
    const p = pathKey(e.name);
    if (isFlat(z)) {
      if (z.single) return { c: 'e:' + h53(p.replace(/(?:_\d{1,6})?\.json$/, '')), box: 'e2ee', n: 1 };
      const m = FLAT.exec(p);
      return m && !core.metaDenied(p.slice(0, p.lastIndexOf('/') + 1)) ? { c: 'e:' + h53(m[1]), box: 'e2ee', n: +m[2] } : null;
    }
    const m = p.length > 1000 ? null : THREAD.exec(p);
    return m && !core.metaDenied(p.slice(0, m.index + 1)) ? { c: threadKey(m[3]), box: m[2], n: +m[4] } : null;
  }

  /* ---------- Contenu d'un message ---------- */
  const URL_RE = /\bhttps?:\/\/[^\s]+|\bwww\.[^\s]+/gi;
  const URL_ONLY = /^(?:https?:\/\/|www\.)\S+$/i;
  // Lien réel derrière la redirection de Facebook (l.facebook.com/l.php?u=…)
  function unwrap(u) {
    const m = /^https?:\/\/(?:l|lm|www|m)\.(?:facebook|messenger)\.com\/l\.php\?(?:[^#]*&)?u=([^&#]+)/i.exec(u);
    if (!m) return u;
    try { return decodeURIComponent(m[1]); } catch (_) { return u; }
  }
  const hostOf = u => { const m = /^(?:https?:\/\/)?(?:[^@/?#]*@)?(?:www\.|m\.|mobile\.)?([a-z0-9.-]{1,120})/i.exec(unwrap(u)); return m ? m[1].toLowerCase() : ''; };
  // Lien de carte : une position, jamais gardée
  const MAPS = /^(?:https?:\/\/)?(?:www\.)?(?:maps\.app\.goo\.gl|goo\.gl\/maps|maps\.google\.|google\.[a-z.]{2,6}\/maps|bing\.com\/maps|maps\.apple\.com|(?:ul\.)?waze\.com|openstreetmap\.org)/i;
  const isMap = u => MAPS.test(unwrap(String(u || '')));
  const scrubMaps = x => (/https?:|www\./i.test(x) ? x.replace(URL_RE, u => (isMap(u) ? '[position]' : u)) : x);
  // Textes écrits par Messenger lui-même (vie des groupes, thèmes, surnoms, sondages…), en plus de ceux reconnus par le cœur
  const SYS = new RegExp('^(?:' + [
    '(?:.{1,80} (?:a|ont)|vous avez) (?:créé|nommé|quitté|rejoint) (?:le|ce) (?:groupe|discussion).{0,160}', '(?:.{1,80} a|vous avez) (?:ajouté|retiré|supprimé) .{1,120} (?:au|du) groupe\\.?',
    '(?:.{1,80} a|vous avez) (?:changé|modifié|défini|remplacé|supprimé|retiré|effacé) (?:le |la |les |l[\'’]|votre |son |sa )?(?:thème|photo du groupe|surnom|emoji|réaction rapide|nom du groupe|effets de mots).{0,160}',
    'dites bonjour à .{1,160}', 'vous êtes (?:désormais|maintenant) (?:en contact|amis|connectés).{0,160}', 'vous pouvez (?:désormais|maintenant) .{1,200}',
    '(?:.{1,80} (?:vous )?a|vous avez) (?:fait signe|dit bonjour|envoyé un signe).{0,120}', '(?:.{1,80} a|vous avez) (?:créé|répondu|voté|modifié|participé).{1,60}(?:sondage|évènement|événement|plan).{0,160}',
    '(?:.{1,80} a|vous avez) (?:épinglé|détaché) un message\\.?', '(?:.{1,80} a|vous avez) (?:commencé|démarré|arrêté|cessé).{1,40}(?:position|partage).{0,80}',
    '(?:.{1,80} a|vous avez) envoyé (?:un lien|une position|un fichier|un gif|un autocollant|un message vocal|une (?:photo|vidéo|pièce jointe)|\\d{1,3} (?:photos|vidéos|fichiers))\\.?', 'les messages et les appels sont chiffrés.{0,200}',
    '(?:.{1,80}|you) (?:created|named|left|joined) the (?:group|chat|conversation).{0,160}', '(?:.{1,80}|you) (?:added|removed) .{1,120} (?:to|from) the group\\.?',
    '(?:.{1,80}|you) (?:set|changed|cleared|removed) (?:the|your|his|her|their) (?:own )?(?:theme|group photo|chat theme|nickname|emoji|quick reaction|group name|word effects).{0,160}',
    'say hi to your new facebook friend.{0,160}', 'you are now connected on messenger.{0,80}', 'you can now (?:message|call).{0,200}', '(?:.{1,80}|you) waved at .{1,120}', '.{1,80} waved\\.?',
    '(?:.{1,80}|you) (?:created|responded|voted|changed).{1,60}(?:poll|event|plan).{0,160}', 'this poll is no longer available\\.?', '(?:.{1,80}|you) (?:pinned|unpinned) a message\\.?',
    '(?:.{1,80}|you) (?:started|stopped) sharing.{0,80}', '(?:.{1,80}|you) sent (?:a|an|\\d{1,3}) (?:link|location|files?|gif|sticker|voice message|photos?|videos?|attachment)\\.?', 'messages and calls are secured with.{0,200}',
  ].join('|') + ')$', 'i');
  const MISSED = /manqu|sans réponse|missed|no answer|didn['’]t answer/i;
  const PLACE = /\b(?:position|localisation|location|itinéraire|directions)\b/i;
  const EXT_KIND = [[/\.(?:jpe?g|png|webp|heic|avif)$/i, 'photo'], [/\.(?:mp4|mov|webm)$/i, 'video'], [/\.(?:m4a|aac|ogg|opus|mp3|wav)$/i, 'audio'], [/\.gif$/i, 'gif']];
  function mediaKind(m) {
    if (list(m.photos).length) return 'photo';
    if (list(m.videos).length) return 'video';
    if (list(m.audio_files).length) return 'audio';
    if (list(m.gifs).length) return 'gif';
    if (m.sticker) return 'sticker';
    if (list(m.files).length) return 'fichier';
    const f = list(m.media)[0];
    if (!f) return '';
    const u = String((f && f.uri) || ''), k = EXT_KIND.find(([re]) => re.test(u));
    return k ? k[1] : 'fichier';
  }
  const KIND_FR = LG.keep(() => ({ __proto__: null, texte: $t('messages écrits'), photo: $t('photos'), video: $t('vidéos'), audio: $t('messages vocaux'), partage: $t('liens et publications'), sticker: $t('autocollants'), gif: $t('GIF'), fichier: $t('fichiers'), appel: $t('appels'), lieu: $t('positions partagées'), argent: $t('paiements'), retire: $t('messages retirés'), autre: $t('autres') }));
  // Texte réellement écrit par une personne, sinon la classe du message (appel, systeme, partage)
  function textClass(x) {
    if (URL_ONLY.test(x)) return isMap(x) ? 'lieu' : 'partage';
    const k = core.msgClass({ k: 'texte', x });
    return k === 'texte' && x.length <= 400 && SYS.test(x) ? 'systeme' : k;
  }
  function msgRec(a, c, m, R) {
    if (!m || typeof m !== 'object') return null;
    const tm = timeOf(m);
    if (!tm) { R.undated++; return null; }
    // Rang dans la milliseconde : la même place d'un export à l'autre, quels que soient la langue, le texte et les noms
    const o = R.ranks.get(tm) || 0;
    R.ranks.set(tm, o + 1);
    const r = { a, c, tm, h: String(o), f: nameExact(m.sender_name != null ? m.sender_name : m.senderName).slice(0, 200), k: 'autre' };
    const x = str(m.content != null ? m.content : m.text), ty = String(m.type || ''), sh = m.share && typeof m.share === 'object' ? m.share : null, link = sh && typeof sh.link === 'string' ? sh.link : '';
    const cl = x ? textClass(x) : '', media = mediaKind(m);
    if (m.is_unsent || m.isUnsent) { r.k = 'retire'; r.u = 1; return r; }
    if (m.payment_info || /payment/i.test(ty)) { r.k = 'argent'; return r; } // ni montant, ni texte
    if (typeof m.call_duration === 'number' || /^call$/i.test(ty) || (cl === 'appel' && !media)) {
      r.k = 'appel';
      const d = m.call_duration;
      if (d > 0 && d < 1e7) r.d = Math.round(d); else if (MISSED.test(x) || d === 0) r.v = 1;
      return r;
    }
    if (link && isMap(link)) { r.k = 'lieu'; return r; }
    if (media) { r.k = media; if (cl === 'texte') r.x = scrubMaps(x); }
    else if (link) { r.k = 'partage'; r.l = hostOf(link); if (cl === 'texte') r.x = scrubMaps(x); }
    else if (cl === 'partage') { r.k = 'partage'; r.l = hostOf(x); }
    else if (cl === 'systeme' || /^(?:un)?subscribe$/i.test(ty)) { r.k = 'systeme'; if (x && !PLACE.test(x)) r.x = x.slice(0, 400); }
    else if (cl) { r.k = cl; if (cl === 'texte') r.x = scrubMaps(x); }
    const re = list(m.reactions).filter(q => q && typeof q === 'object').map(q => [str(q.reaction).slice(0, 16), nameExact(q.actor).slice(0, 200)]).filter(q => q[0]);
    if (re.length) r.r = re.slice(0, 500);
    return r;
  }

  /* ---------- Lecture d'un fichier de discussion ---------- */
  const newRead = () => ({ ranks: new Map(), parts: [], title: '', still: null, group: false, undated: 0, seen: 0, latest: 0 });
  // Seuls les participants, les messages et quatre champs simples sont décodés (jamais le lien d'invitation d'un groupe)
  const SCAL = /^(?:title|threadName|is_still_participant|thread_type)$/;
  const wantFor = R => (p, t) => {
    if (!p.length) return t === 'o' ? 2 : 0;
    if (t === 's') return p.length === 1 && SCAL.test(p[0]);
    if (p.length === 1 && p[0] === 'joinable_mode') { R.group = true; return 0; }
    return t === 'a' && p.length === 1 && (p[0] === 'participants' || p[0] === 'messages') ? 1 : 0;
  };
  function takeItems(items, R, a, c) {
    const M = [];
    for (const [p, v, kind] of items) {
      if (kind === 's') {
        if (p[0] === 'title') R.title = nameExact(v).slice(0, 200) || R.title;
        else if (p[0] === 'threadName') R.title = R.title || nameExact(String(v).replace(/_\d{1,6}$/, '')).slice(0, 200);
        else if (p[0] === 'is_still_participant') R.still = v === false ? 0 : 1;
        else if (/group/i.test(String(v))) R.group = true;
      } else if (p[0] === 'participants') { const nm = nameExact(typeof v === 'string' ? v : v && v.name).slice(0, 200); if (nm && !R.parts.includes(nm)) R.parts.push(nm); }
      else if (p[0] === 'messages') { R.seen++; const r = msgRec(a, c, v, R); if (r) { M.push(r); if (r.tm > R.latest) R.latest = r.tm; } }
    }
    return M;
  }
  // Toi : le nom présent dans le plus de discussions. name (profil) ne fait que départager. Sans certitude : rien
  function guessMe(count, name, known) {
    const L = [...count].sort((x, y) => y[1] - x[1] || (x[0] < y[0] ? -1 : 1));
    if (!L.length) return '';
    const top = L[0][1], near = L.filter(q => q[1] >= top * 0.5).map(q => q[0]);
    const k = near.find(q => (known || []).includes(q)) || (name && near.find(q => nameKey(q) === nameKey(name)));
    if (k) return k;
    return top >= 2 && (L.length < 2 || L[1][1] < top) ? L[0][0] : '';
  }

  /* ---------- Import ---------- */
  // « facebook-robin-2026-12-20-AbCd.zip », « facebook-robin-20_12_2026-x.zip » : date de l'export d'après le nom
  function dateFromName(nm) {
    const s = String(nm || ''), m = /(20\d\d)[-_](\d\d)[-_](\d\d)/.exec(s), q = m ? null : /(?:^|\D)(\d\d)[-_](\d\d)[-_](20\d\d)/.exec(s);
    const y = m ? [m[1], m[2], m[3]] : q ? [q[3], q[2], q[1]] : null;
    return y && +y[1] >= 1 && +y[1] <= 12 && +y[2] >= 1 && +y[2] <= 31 ? y.join('-') : '';
  }
  const keyOfConv = (seen, t) => { if (t.box !== 'e2ee') return t.c; const L = seen.get(t.c) || seen.set(t.c, []).get(t.c); let i = L.indexOf(t.n); if (i < 0) i = L.push(t.n) - 1; return i ? t.c + '#' + (i + 1) : t.c; };
  // Participants d'une discussion, sans rien lire d'autre
  async function partsOf(x) {
    const R = newRead(), w = wantFor(R);
    await core.jsonDeep(await core.entryStream(x.z.file, x.e), items => { takeItems(items, R, ACC, x.c); }, (p, t) => (p[0] === 'messages' ? 0 : w(p, t)), 500, core.fixMoji).catch(() => { /* fichier abîmé : ce qui a été lu suffit */ });
    return R.parts;
  }
  const NO_FILE = $k('Aucune discussion Messenger au format JSON (message_1.json) dans cette archive : seulement leurs photos, vidéos ou vocaux, que Miroir n\'ouvre pas. Importe aussi la partie qui contient les données.');
  const OTHER = $k("Cette archive vient d'un autre compte que le Messenger déjà importé. Pour changer de compte, efface d'abord Messenger dans les Réglages. Rien n'en a été importé.");
  async function importArchives(db, zips, io) {
    const a = ACC, at = Date.now(), files = [], boxes = {};
    let media = 0, mediaSize = 0, size = 0;
    for (const z of zips) {
      size += z.size;
      const date = dateFromName(z.name), flat = new Map(), L = [];
      for (const e of z.entries) {
        const t = threadOf(e, z);
        if (t) L.push(Object.assign({ z, e, date }, t));
        else if (isFlat(z) || (THREAD_ANY.test(pathKey(e.name)) && !/\.json$/i.test(e.name))) { media++; mediaSize += e.usize || 0; }
      }
      L.sort((p, q) => (p.c < q.c ? -1 : p.c > q.c ? 1 : p.n - q.n));
      for (const x of L) { x.c = keyOfConv(flat, x); files.push(x); }
    }
    if (!files.length) throw new Error(NO_FILE);
    // Plusieurs exports d'un coup : le plus ancien d'abord, pour que le plus récent ait le dernier mot
    files.sort((p, q) => ((p.date || '9') < (q.date || '9') ? -1 : (p.date || '9') > (q.date || '9') ? 1 : 0));
    const ids = new Set(files.map(x => x.c));
    for (const x of files) (boxes[x.box] || (boxes[x.box] = new Set())).add(x.c);
    const prev = (await core.getOne(db, 'msacc', a)) || null, had = new Map((await core.getAll(db, 'msc', core.prefix(a))).map(c => [c.c, c]));
    const prof = await core.metaProfile(zips);
    // Un seul compte par téléphone, vérifié avant d'écrire : date d'inscription, sinon discussions en commun, sinon ton nom
    if (prev && prev.since && prof.since) { if (prev.since !== prof.since) throw new Error(OTHER); }
    else if (prev && had.size && list(prev.me).length && ![...ids].some(c => had.has(c))) {
      const cnt = new Map();
      for (const x of files.filter(f => f.n === 1).slice(0, 12)) { try { for (const p of await partsOf(x)) cnt.set(p, (cnt.get(p) || 0) + 1); } catch (_) { /* fichier abîmé : signalé à la lecture */ } }
      const me = guessMe(cnt, prof.name, prev.me);
      if (me && !prev.me.some(q => nameKey(q) === nameKey(me))) throw new Error(OTHER);
    }
    const prevMax = list(prev && prev.imports).reduce((m, i) => (i.date > m ? i.date : m), '');
    const totalBytes = files.reduce((t, x) => t + (x.e.csize || 0), 0) || 1, errors = [], count = new Map(), conv = new Map();
    let bytes = 0, lastPost = 0, seen = 0, added = 0, undated = 0, latest = 0, first = 0, date = '', M = [];
    const post = (text, force) => { const now = Date.now(); if (force || now - lastPost > 120) { lastPost = now; io.progress({ phase: 'mod', label: 'Messenger', text, done: seen, total: 0, bytes, totalBytes }); } };
    const isOld = d => !!prevMax && !!d && d < prevMax;
    const flush = async old => { const B = M; M = []; const ad = await core.addFresh(db, 'msm', B, 'c', old ? null : r => !!(r.r || r.u)); for (const v of Object.values(ad)) added += v; };
    for (const [i, x] of files.entries()) {
      const R = newRead(), old = isOld(x.date), text = ids.size > 1 ? $t`Discussion ${i + 1} sur ${files.length}` : $t('Discussion');
      post(text, i === 0);
      try {
        await core.jsonDeep(await core.entryStream(x.z.file, x.e, nb => { bytes += nb; }), async items => { const L = takeItems(items, R, a, x.c); for (const r of L) { M.push(r); if (!first || r.tm < first) first = r.tm; } if (M.length >= 4000) await flush(old); post(text); }, wantFor(R), 2000, core.fixMoji);
      } catch (e) { errors.push($t`fichier ${x.n} d'une discussion (${BOX_FR[x.box]}) : ${core.why(e)}`); }
      seen += R.seen; undated += R.undated; if (R.latest > latest) latest = R.latest;
      if (x.date > date) date = x.date;
      let C = conv.get(x.c);
      if (!C) conv.set(x.c, (C = { a, c: x.c, t: '', p: [], b: [], g: 0, s: 1, old }));
      if (!C.b.includes(x.box)) C.b.push(x.box);
      // Le fichier le plus récent décrit la discussion ; les suivants du même export la complètent
      if (R.title) C.t = C.t && x.n > 1 ? C.t : R.title;
      for (const p of R.parts) if (!C.p.includes(p)) C.p.push(p);
      if (R.group) C.g = 1;
      if (R.still === 0) C.s = 0;
      C.old = C.old && old;
      const nx = files[i + 1];
      if (!nx || nx.date !== x.date) await flush(old);
    }
    if (!date) date = latest ? dkOf(latest) : core.ymd(at / 1000);
    const older = isOld(date), recs = [];
    for (const C of conv.values()) {
      const p = had.get(C.c), o = C.old || older;
      delete C.old;
      for (const q of C.p) count.set(q, (count.get(q) || 0) + 1);
      if (p) {
        for (const q of list(p.b)) if (!C.b.includes(q)) C.b.push(q);
        if (p.g) C.g = 1;
        if (o || !C.t) C.t = p.t || C.t;
        if (o || !C.p.length) C.p = list(p.p).length ? p.p : C.p;
        if (o) C.s = p.s === 0 ? 0 : C.s;
      }
      recs.push(C);
    }
    await core.putMany(db, 'msc', recs);
    const acct = Object.assign({ u: a, me: [], since: 0, imports: [] }, prev || {});
    acct.me = list(acct.me).slice();
    const me = guessMe(count, prof.name, acct.me);
    if (me && !acct.me.includes(me)) acct.me.push(me);
    if (prof.since) acct.since = prof.since;
    const nBox = Object.fromEntries(Object.entries(boxes).map(([k, v]) => [k, v.size])), known = Math.max(0, seen - undated - added);
    acct.imports = list(acct.imports).concat([{ at, date, older, parts: zips.map(z => z.name), size, media, mediaSize, added, seen, convs: ids.size, boxes: nBox, errors: errors.length }]);
    await core.putOne(db, 'msacc', acct);
    await aggregate(db, a, io);
    return { date, older, parts: zips.length, size, media, mediaSize, added, seen, known, undated, convs: ids.size, boxes: nBox, period: [first, latest], meKnown: acct.me.length > 0, errors };
  }

  /* ---------- Statistiques ----------
   * Calcul pur (testable sans navigateur) sur toute la réserve, retriée par date : l'ordre d'arrivée ne compte pas.
   * Rien n'est estimé : sans la donnée, pas de chiffre. */
  const TOP = 400;
  const bySec = (x, y) => x.tm - y.tm || (x.h < y.h ? -1 : x.h > y.h ? 1 : 0) || (x.c < y.c ? -1 : x.c > y.c ? 1 : 0);
  const byN = (x, y) => y[1] - x[1] || (x[0] < y[0] ? -1 : x[0] > y[0] ? 1 : 0);
  const inc = (m, k, v) => m.set(k, (m.get(k) || 0) + (v || 1));
  // Compte supprimé : Meta remplace le nom par « Utilisateur Facebook ». Deux d'entre eux ne sont jamais la même personne
  const GONE = /^(?:(?:utilisateur|utilisatrice)(?: de)? (?:facebook|messenger)|(?:facebook|messenger) user|facebookuser)$/i;
  const SIDE = new Set(['filtered_threads', 'message_requests']);
  // Discussion → { grp, name, self } : à deux, groupe, ou avec toi-même
  function kindOf(C, selfs) {
    const p = list(C.p).filter(x => typeof x === 'string'), others = p.filter(x => !selfs.has(x)), t = typeof C.t === 'string' ? C.t : '';
    if (C.g || others.length > (selfs.size ? 1 : 2)) return { grp: true, name: t || others.slice(0, 3).join(', ') || $k('Groupe sans nom') };
    if (!others.length) return p.length && (!t || selfs.has(t)) ? { grp: false, self: true, name: t || p[0] } : t && !GONE.test(t) ? { grp: p.length > 0, name: t } : { grp: false, name: $k('Compte supprimé'), gone: true };
    if (selfs.size && t && nameKey(t) !== nameKey(others[0]) && !GONE.test(others[0]) && !GONE.test(t)) return { grp: true, name: t };
    const who = others.includes(t) ? t : others[0]; // ton nom inconnu : le titre d'une discussion à deux est le nom de l'autre
    return { grp: false, name: GONE.test(who) ? $k('Compte supprimé') : who, gone: GONE.test(who) };
  }
  // Même message rangé dans deux discussions de la même personne (boîte de réception et historique d'avant chiffrement)
  function dedupe(L) {
    const out = [];
    let dup = 0;
    for (const r of L) {
      let twin = false;
      for (let i = out.length - 1; i >= 0 && out[i].tm === r.tm; i--) if (out[i].c !== r.c && out[i].f === r.f && out[i].k === r.k && (out[i].x || '') === (r.x || '')) { twin = true; break; }
      if (twin) dup++; else out.push(r);
    }
    return { out, dup };
  }
  function buildAgg(M, C, X) {
    X = X || {};
    const meL = list(X.me).filter(x => typeof x === 'string' && x), selfs = new Set(meL), meta = new Map(C.map(c => [c.c, c])), by = new Map();
    for (const r of M) { const L = by.get(r.c); if (L) L.push(r); else by.set(r.c, [r]); }
    const out = { v: AGG_V, at: Date.now(), me: meL, meKnown: selfs.size > 0, since: X.since || 0 };
    // Fiches : une par groupe ; pour les personnes, une par nom si ses discussions sont rangées dans des dossiers différents.
    // Deux discussions du même dossier portant le même nom sont deux homonymes : jamais réunies. Une demande ou un message filtré
    // non plus : un faux compte porte souvent le nom d'un ami.
    const cards = [], names = new Map(), aside = [];
    out.boxes = {}; // par dossier de Meta : discussions et date du dernier message
    for (const [c, L] of by) {
      const m = meta.get(c) || { c, t: '', p: [], b: [] }, end = L.reduce((t, r) => (r.tm > t ? r.tm : t), 0);
      for (const b of list(m.b)) if (BOX_FR[b]) { const o = out.boxes[b] || (out.boxes[b] = [0, 0]); o[0]++; if (end > o[1]) o[1] = end; }
      const k = kindOf(m, selfs), card = { cs: [c], L, k, b: list(m.b), p: list(m.p), s: m.s };
      if (k.grp || k.self || k.gone) { cards.push(card); continue; }
      if (card.b.length && card.b.every(b => SIDE.has(b))) { cards.push(card); aside.push(card); continue; }
      const G = names.get(k.name);
      if (G) G.push(card); else names.set(k.name, [card]);
    }
    for (const G of names.values()) {
      const boxes = G.flatMap(q => (q.b.length ? q.b : ['?']));
      if (G.length === 1 || new Set(boxes).size < boxes.length) { cards.push(...G); if (G.length > 1) for (const q of G) q.homo = true; continue; }
      const big = G.slice().sort((x, y) => y.L.length - x.L.length || (x.cs[0] < y.cs[0] ? -1 : 1));
      cards.push({ cs: big.map(q => q.cs[0]), L: big.flatMap(q => q.L), k: big[0].k, b: [...new Set(boxes)], p: big[0].p, s: big[0].s });
    }
    if (aside.length) {
      const same = new Map();
      for (const q of cards) if (!q.k.grp && !q.k.self && !q.k.gone) { const L = same.get(q.k.name); if (L) L.push(q); else same.set(q.k.name, [q]); }
      for (const q of aside) { const L = same.get(q.k.name); if (L.length > 1) for (const w of L) w.homo = true; }
    }
    const P = {}, people = [], groups = [], side = [], hours = new Array(24).fill(0), heat = new Array(168).fill(0), days = {}, months = {}, years = {}, nights = new Map(), dayWho = new Map(), words = new Map(), emo = new Map();
    const tot = { n: 0, me: 0, th: 0, sys: 0, dup: 0, priv: [0, 0], grp: [0, 0], k: {} }, calls = { n: 0, dur: 0, missed: 0, longest: null, months: {} }, react = { given: 0, got: 0, emoMe: new Map(), emoTh: new Map() }, best = new Map();
    let first = 0, last = 0, night = 0, nMe = 0;
    for (const q of cards) {
      const { out: L, dup } = dedupe(q.L.sort(bySec)), id = (q.k.grp ? 'g:' : 'd:') + q.cs[0], real = L.filter(r => r.k !== 'systeme');
      tot.dup += dup; tot.sys += L.length - real.length;
      if (!real.length) continue;
      const rec = { id, name: q.k.name, cs: q.cs, g: q.k.grp ? 1 : 0, box: q.b, n: real.length, me: 0, th: 0, k: {}, first: real[0].tm, last: real[real.length - 1].tm, months: {}, years: {}, hours: new Array(24).fill(0),
        calls: [0, 0, 0, 0], re: [0, 0], emo: null, who: null, left: q.s === 0 ? 1 : 0, size: q.p.length };
      if (q.k.self) rec.self = 1;
      if (q.k.gone) rec.gone = 1;
      if (q.homo) rec.homo = 1;
      const who = new Map(), em = new Map(), callL = calls;
      for (const r of real) {
        const mine = selfs.has(r.f), i = mine ? 0 : 1, d = new Date(r.tm), h = d.getHours(), dk = dkOf(r.tm), ym = dk.slice(0, 7), y = dk.slice(0, 4);
        if (mine) rec.me++; else { rec.th++; if (q.k.grp && r.f) inc(who, r.f); }
        const kk = KIND_FR[r.k] ? r.k : 'autre';
        (rec.k[kk] || (rec.k[kk] = [0, 0]))[i]++; (tot.k[kk] || (tot.k[kk] = [0, 0]))[i]++;
        (rec.months[ym] || (rec.months[ym] = [0, 0]))[i]++; (months[ym] || (months[ym] = [0, 0]))[i]++;
        (rec.years[y] || (rec.years[y] = [0, 0]))[i]++; (years[y] || (years[y] = [0, 0]))[i]++;
        rec.hours[h]++; days[dk] = (days[dk] || 0) + 1;
        if (!first || r.tm < first) first = r.tm; if (r.tm > last) last = r.tm;
        // Ton horloge : tes envois (tous les messages si ton nom n'est pas connu)
        if (mine || !selfs.size) { hours[h]++; heat[((d.getDay() + 6) % 7) * 24 + h]++; nMe++; if (h < 5) { night++; inc(nights, dk); } }
        if (!q.k.grp) { const b = dayWho.get(dk) || dayWho.set(dk, new Map()).get(dk); inc(b, id); if (!q.k.self) { const Y = best.get(y) || best.set(y, new Map()).get(y); inc(Y, id); } }
        if (r.k === 'appel') {
          if (r.v) { rec.calls[2]++; callL.missed++; } else { rec.calls[0]++; callL.n++; callL.months[ym] = (callL.months[ym] || 0) + 1; }
          if (r.d > 0) { rec.calls[1] += r.d; callL.dur += r.d; if (r.d > rec.calls[3]) rec.calls[3] = r.d; if (!callL.longest || r.d > callL.longest.d) callL.longest = { d: r.d, tm: r.tm, id }; }
        }
        if (r.x && (r.k === 'texte' || KIND_FR[r.k]) && (mine || !selfs.size)) { core.eachWord(r.x, w => inc(words, w)); core.eachEmoji(r.x, w => inc(emo, w)); }
        for (const z of list(r.r)) {
          if (!Array.isArray(z) || typeof z[0] !== 'string') continue;
          if (selfs.has(z[1])) { rec.re[0]++; react.given++; inc(react.emoMe, z[0]); } else { if (mine) { rec.re[1]++; react.got++; } inc(react.emoTh, z[0]); }
          inc(em, z[0]);
        }
      }
      tot.n += rec.n; tot.me += rec.me; tot.th += rec.th; tot[q.k.grp ? 'grp' : 'priv'][0] += rec.n; tot[q.k.grp ? 'grp' : 'priv'][1] += rec.me;
      rec.emo = [...em].sort(byN).slice(0, 5);
      if (q.k.grp) rec.who = [...who].sort(byN).slice(0, 12);
      if (selfs.size && !q.k.self) {
        // Même analyse fine que les conversations d'Instagram : relances, délais, silences, séries, longueurs, rires
        const { D } = core.convDeep(real.map(r => ({ ts: r.tm / 1000, o: 0, f: r.f, k: r.k, x: r.x || '', u: r.u })), selfs, q.k.grp);
        rec.deep = { relMe: D.relMe, relThem: D.relThem, rtMe: D.rtMe, rtThem: D.rtThem, nRtMe: D.nRtMe, nRtThem: D.nRtThem, avgMe: D.avgMe, avgThem: D.avgThem, laughMe: D.laughMe, laughThem: D.laughThem, night: D.night, nightMe: D.nightMe, firstMe: D.firstMe, days: D.activeDays,
          streak: D.streak, bestDay: D.bestDay, silence: D.silence ? { d: Math.round(D.silence.s / 86400), from: Math.round(D.silence.from * 1000), to: Math.round(D.silence.to * 1000), me: D.silence.me ? 1 : 0 } : null, longest: D.longest ? { n: D.longest.n, tm: Math.round(D.longest.ts * 1000), me: D.longest.me ? 1 : 0 } : null };
        const bal = q.k.grp ? null : core.relationBalance(D);
        if (bal) rec.bal = bal.v;
      } else rec.deep = null;
      P[id] = rec;
      // Filtrées et demandes sans réponse de ta part : à part, pour que des inconnus ne passent pas pour des proches
      const isSide = q.b.length && q.b.every(b => SIDE.has(b)) && !rec.me;
      if (isSide) side.push(id); else if (q.k.grp) groups.push(id); else if (!q.k.self) people.push(id);
    }
    const srt = L => L.sort((x, y) => P[y].n - P[x].n || P[y].last - P[x].last || (x < y ? -1 : 1));
    out.n = tot.n; out.first = first; out.last = last; out.tot = tot; out.P = P;
    out.people = srt(people); out.groups = srt(groups); out.side = srt(side);
    // Perdus de vue : au moins 50 messages échangés, plus rien depuis un an avant la fin de l'archive
    out.quiet = people.filter(id => P[id].n >= 50 && !P[id].gone && P[id].last < last - 365 * DAY).sort((x, y) => P[y].n - P[x].n).slice(0, 200);
    // Silences : les plus longs blancs brisés, un par personne
    out.silences = people.filter(id => P[id].n >= 20 && P[id].deep && P[id].deep.silence && P[id].deep.silence.d >= 30).sort((x, y) => P[y].deep.silence.d - P[x].deep.silence.d).slice(0, 50);
    let bd = null, bn = null, st = null;
    for (const [dk, v] of Object.entries(days)) if (!bd || v > bd.n || (v === bd.n && dk < bd.dk)) bd = { dk, n: v };
    if (bd) { const w = [...(dayWho.get(bd.dk) || [])].sort(byN)[0]; if (w) bd.id = w[0]; }
    for (const [dk, v] of nights) if (!bn || v > bn.n) bn = { dk, n: v };
    for (const id of people) { const s = P[id].deep && P[id].deep.streak; if (s && (!st || s.n > st.n)) st = Object.assign({ id }, s); }
    out.clock = { n: nMe, hours, heat, night, bestNight: bn, bestDay: bd, days, months };
    out.years = Object.keys(years).sort().map(y => { const w = [...(best.get(y) || [])].sort(byN)[0]; return [y, years[y][0], years[y][1], w ? w[0] : '', w ? w[1] : 0]; });
    out.streak = st;
    out.calls = Object.assign(calls, { top: people.concat(groups).filter(id => P[id].calls[0] || P[id].calls[2]).sort((x, y) => P[y].calls[1] - P[x].calls[1] || P[y].calls[0] - P[x].calls[0]).slice(0, 50) });
    out.react = { given: react.given, got: react.got, emoMe: [...react.emoMe].sort(byN).slice(0, 12), emoTh: [...react.emoTh].sort(byN).slice(0, 12), top: people.filter(id => P[id].re[0] + P[id].re[1]).sort((x, y) => P[y].re[0] + P[y].re[1] - P[x].re[0] - P[x].re[1]).slice(0, 50) };
    out.words = [...words].sort(byN).slice(0, 40); out.emojis = [...emo].sort(byN).slice(0, 20);
    return out;
  }
  // Repères d'une personne ou d'un groupe, dans l'ordre du temps (la fiche les montre du plus récent au plus ancien)
  function chrono(p) {
    if (!p) return [];
    const D = p.deep || {}, L = [[p.first, 'first', 0]], at = dk => new Date(dk + 'T12:00:00').getTime();
    const Y = Object.entries(p.years || {}).map(([y, v]) => [y, v[0] + v[1]]).sort((x, y) => y[1] - x[1])[0];
    if (Y && Object.keys(p.years).length > 1) L.push([new Date(+Y[0], 0, 1, 12).getTime(), 'year', Y[1], Y[0]]);
    if (D.bestDay && D.bestDay.n >= 10) L.push([at(D.bestDay.date), 'day', D.bestDay.n]);
    if (D.streak && D.streak.n >= 3) L.push([at(D.streak.from), 'streak', D.streak.n]);
    if (D.silence && D.silence.d >= 30) { L.push([D.silence.from, 'hush', D.silence.d]); L.push([D.silence.to, 'back', D.silence.me]); }
    if (D.longest) L.push([D.longest.tm, 'long', D.longest.n, D.longest.me]);
    if (p.last !== p.first) L.push([p.last, 'last', 0]);
    // Les repères d'une journée entière sont posés à midi : jamais avant le premier message ni après le dernier
    const rank = { first: 0, last: 2 };
    for (const x of L) if (x[1] !== 'year') x[0] = Math.min(p.last, Math.max(p.first, x[0]));
    return L.filter(x => x[0] > 0).sort((x, y) => x[0] - y[0] || (rank[x[1]] ?? 1) - (rank[y[1]] ?? 1));
  }
  // Texte de recherche : messages écrits, personnes et groupes
  function buildCorpus(M, agg) {
    const lines = [], off = [], ci = [], ts = [], ref = [], me = [], msgs = [], people = [], selfs = new Set(agg.me), idOf = new Map(), twin = new Set();
    let pos = 0;
    const add = (t, kind, tm, r, mine) => { const s = core.normText(t); lines.push(s); off.push(pos); ci.push(kind); ts.push(Math.floor((tm || 0) / 1000) >>> 0); ref.push(r); me.push(mine ? 1 : 0); pos += s.length + 1; };
    for (const [id, p] of Object.entries(agg.P)) for (const c of p.cs) idOf.set(c, id);
    for (const r of M) {
      if (!r.x || r.k === 'systeme') continue;
      const id = idOf.get(r.c) || r.c, k = id + '|' + r.tm + '|' + r.f + '|' + r.x, mine = selfs.has(r.f);
      if (agg.P[id] && agg.P[id].cs.length > 1) { if (twin.has(k)) continue; twin.add(k); }
      add(r.x.replace(/\n/g, ' '), 0, r.tm, msgs.length, mine); msgs.push([r.c, r.tm, r.h, mine ? 1 : 0]);
    }
    for (const [id, p] of Object.entries(agg.P)) if (!p.gone) { add(p.name, 1, p.last, people.length); people.push([id, p.name]); }
    return { text: lines.join('\n'), off: Uint32Array.from(off), ci: Uint8Array.from(ci), ts: Uint32Array.from(ts), ref: Uint32Array.from(ref), me: Uint8Array.from(me), msgs, people };
  }
  async function aggregate(db, a, io) {
    a = a || ACC;
    io && io.progress({ phase: 'final', text: $t('Statistiques Messenger et texte de recherche…'), done: 0, total: 1, bytes: 0, totalBytes: 1 });
    const M = (await core.getAll(db, 'msm', core.prefix(a))).sort(bySec), C = await core.getAll(db, 'msc', core.prefix(a)), acc = (await core.getOne(db, 'msacc', a)) || {};
    const agg = buildAgg(M, C, { me: acc.me, since: acc.since });
    await core.kvSet(db, 'msagg|' + a, agg);
    await core.kvSet(db, 'mscorpus|' + a, buildCorpus(M, agg));
    await core.kvSet(db, 'msaggv|' + a, AGG_V);
    return { n: M.length };
  }
  async function aggregateAll(db, io) { for (const acc of await core.getAll(db, 'msacc')) await aggregate(db, acc.u, io); }
  // Tout effacer pour Messenger (Facebook et les autres plateformes ne bougent pas)
  async function wipe(db, a) {
    a = a || ACC;
    for (const s of ['msm', 'msc']) await core.delKeys(db, s, [core.prefix(a)]);
    await core.delKeys(db, 'kv', ['msagg|' + a, 'mscorpus|' + a, 'msaggv|' + a]);
    await core.delKeys(db, 'msacc', [a]);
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
  async function convRecords(db, cs, a) {
    let L = [];
    for (const c of cs) L = L.concat(await core.getAll(db, 'msm', core.prefix(a || ACC, c)));
    return dedupe(L.sort(bySec)).out;
  }
  async function load(db) {
    const acc = await core.getOne(db, 'msacc', ACC);
    if (!acc) return null;
    const agg = (await core.kvGet(db, 'msagg|' + ACC)) || null;
    if (agg) core.bare(agg.P);
    return { acc, agg };
  }
  const loadCorpus = db => core.kvGet(db, 'mscorpus|' + ACC);
  async function stale(db) { if (!(await core.getOne(db, 'msacc', ACC))) return false; return ((await core.kvGet(db, 'msaggv|' + ACC)) || 0) < AGG_V; }

  // Socle commun pour croiser les plateformes (voir engine.js) : activité par mois et par jour, et les vraies personnes
  function activity(agg) {
    const C = agg && agg.clock, months = {};
    for (const [k, v] of Object.entries((C && C.months) || {})) months[k] = v[0] + v[1];
    return { unit: 'messages', months, days: Object.assign({}, (C && C.days) || {}) };
  }
  function people(agg) { return ((agg && agg.people) || []).map(id => agg.P[id]).filter(p => p && !p.gone).map(p => ({ id: p.id, name: p.name, n: p.n, first: p.first, last: p.last })); }
  // Bilan en image (5.2.1, voir engine.js) : des nombres et des dates, jamais un nom ni un mot
  function cardRows(agg) {
    if (!agg || !agg.n) return [];
    const col = i => { const m = {}; for (const [k, v] of Object.entries(agg.clock.months)) if (v[i]) m[k] = v[i]; return m; }, L = [], span = { first: agg.first, last: agg.last };
    if (agg.meKnown) L.push(Object.assign({ k: 'sent', one: $k('message envoyé'), many: $k('messages envoyés'), months: col(0) }, span), Object.assign({ k: 'recv', one: $k('message reçu'), many: $k('messages reçus'), months: col(1) }, span));
    else L.push(Object.assign({ k: 'msgs', one: $k('message'), many: $k('messages'), months: activity(agg).months }, span));
    if (agg.calls.n) L.push(Object.assign({ k: 'calls', one: $k('appel'), many: $k('appels'), months: agg.calls.months }, span));
    return L;
  }

  return {
    id: 'messenger', label: 'Messenger', short: 'Messenger', family: 'meta', VERSION, AGG_V, ACC, stores: STORES,
    rebuiltKv: /^(msagg|mscorpus)\|/, aggvKv: /^msaggv\|/, accStore: 'msacc', vol: { msm: [$k('message'), $k('messages')], msc: [$k('discussion'), $k('discussions')] }, wants: (e, z) => !!threadOf(e, z) || (!z.single && core.META_PROFILE.test(pathKey(e.name))), detect, importArchives, aggregateAll, task,
    api: {
      VERSION, AGG_V, ACC, KIND_FR, BOX_FR, detect, isFlat, threadKey, threadOf, textClass, msgRec, newRead, wantFor, takeItems, guessMe, dateFromName, hostOf, isMap, scrubMaps, kindOf, dedupe,
      buildAgg, buildCorpus, chrono, convRecords, load, loadCorpus, stale, activity, people, cardRows, dkOf, ymOf, NO_FILE, OTHER,
    },
  };
}
// Inscription du module (lu par l'interface, qui le passe au moteur et au fil d'arrière-plan)
if (typeof self !== 'undefined') (self.MIROIR_MODULES = self.MIROIR_MODULES || []).push(messengerEngine);
