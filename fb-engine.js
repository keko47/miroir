/* Miroir 5.3 — module Facebook (moteur).
 * Branché sur le cœur par engineMain([…, facebookEngine]) : la page comme le fil d'arrière-plan le reçoivent.
 * Lit l'export « Télécharger vos informations » de Meta au format JSON. Le même ZIP contient souvent aussi Messenger : ses
 * discussions sont l'affaire du module Messenger (ms-engine.js), ce fichier-ci ne les ouvre pas.
 *
 * Règles de lecture :
 *  - Liste fermée (FILES) : seul un fichier dont le chemin y figure est ouvert. Tout le reste (photos, vidéos, dossiers inconnus)
 *    est ignoré sans être lu. Deuxième barrière : metaDenied (cœur) écarte sécurité et connexion, paiements, lieux, carnets
 *    d'adresses, appareils et formulaires envoyés aux annonceurs, même si leur nom finissait par ressembler à un fichier utile.
 *  - Deux formes de fichiers : la forme propre (« data », « title », « friends_v2 »…) et la forme générique de Meta (« label_values »,
 *    des paires étiquette/valeur). Un fichier d'un seul élément, sans liste autour, est lu aussi.
 *  - Réactions : Meta exporte souvent la même période deux fois, dans likes_and_reactions_1.json, _2.json… (forme propre) et dans
 *    likes_and_reactions.json (forme générique). Les fichiers numérotés passent toujours devant ; le générique n'est lu que
 *    s'il n'y en a aucun dans l'export, et jamais pour une période déjà couverte par des fichiers numérotés.
 *  - Titres de Meta (« … aime la publication de X ») : seul le nom de X en est tiré. Le titre n'est jamais gardé (il peut dire un
 *    lieu), pas plus que les lieux, les prix, les liens complets et les médias.
 * Fusion : chaque élément a une clé stable (genre, seconde, empreinte du texte que tu as écrit, rang) ; une réaction n'est repérée
 * que par sa seconde et son type, donc un changement de langue du compte ou de nom d'un ami ne crée pas de doublon. */
function facebookEngine(core) {
  'use strict';
  const VERSION = '5.5.0';
  const ACC = 'fb'; // un seul compte Facebook par appareil (le champ « a » garde la porte ouverte à plusieurs)
  const AGG_V = 1; // version des statistiques Facebook : plus ancienne → recalcul local au lancement
  const STORES = {
    fba: { keyPath: ['a', 'k', 'tm', 'h'], idx: [['at', ['a', 'tm']]], types: { x: 's', w: 's', t: 's', e: 's', s: 's', g: 'n', p: 'a' } }, // activité : réactions, commentaires, publications…
    fbn: { keyPath: ['a', 'date'], types: { at: 'n', F: 'a', W: 'a', G: 'a', S: 'a', D: 'a', J: 'a', X: 'a' } },                            // amis, abonnés et demandes, une liste datée par export
    fbacc: { keyPath: 'u', types: { since: 'n', uh: 's', imports: 'a', spans: 'a' } },                                                // compte et historique des imports
  };
  const { h53, pathKey, normTs, nameExact, nameKey, lvPairs, LG, $t, $k } = core;
  const pad = x => String(x).padStart(2, '0');
  const dkOf = tm => { const d = new Date(tm); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
  const ymOf = tm => dkOf(tm).slice(0, 7);
  const str = v => (typeof v === 'string' ? v.normalize('NFC').trim() : '');
  const list = v => (Array.isArray(v) ? v : []);
  const obj = v => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});

  /* ---------- Reconnaissance : liste fermée des fichiers ouverts ----------
   * R réactions (numérotées), r réactions (générique, en secours), C commentaires, P publications, Q recherches, M Marketplace,
   * V vus récemment ; F amis, W abonnés, G suivis, S demandes envoyées, D reçues, J refusées, X amis retirés ;
   * A annonceurs qui ont tes données, I annonceurs touchés, T centres d'intérêt publicitaires, O activité hors Facebook. */
  const FILES = [
    ['R', /(^|\/)(?:comments_and_reactions|likes_and_reactions|reactions)\/likes_and_reactions_\d{1,4}$/],
    ['R', /(^|\/)likes_and_reactions\/(?:posts_and_comments|reactions)$/], // ancienne arborescence, même forme propre
    ['r', /(^|\/)(?:comments_and_reactions|likes_and_reactions|reactions)\/likes_and_reactions$/],
    ['C', /(^|\/)(?:comments_and_reactions|comments)\/comments(?:_\d{1,4})?$/],
    ['C', /(^|\/)groups\/your_comments_in_groups(?:_\d{1,4})?$/],
    ['P', /(^|\/)posts\/(?:your_posts(?:__check_ins__photos_and_videos)?|posts_on_other_pages_and_profiles)(?:_\d{1,4})?$/],
    ['P', /(^|\/)groups\/(?:group_posts_and_comments|your_posts_in_groups)(?:_\d{1,4})?$/],
    ['Q', /(^|\/)(?:search|search_history|logged_information)\/your_search_history$/],
    ['M', /(^|\/)(?:facebook_marketplace|marketplace)\/[^/]{1,120}$/],
    ['V', /(^|\/)(?:interactions|your_interactions_on_facebook|logged_information)\/recently_(?:viewed|visited)$/],
    ['F', /(^|\/)(?:friends|friends_and_followers)\/(?:your_friends|friends)$/],
    ['S', /(^|\/)(?:friends|friends_and_followers)\/(?:sent_friend_requests|friend_requests_sent)$/],
    ['D', /(^|\/)(?:friends|friends_and_followers)\/(?:received_friend_requests|friend_requests_received)$/],
    ['J', /(^|\/)(?:friends|friends_and_followers)\/(?:rejected_friend_requests|friend_requests_rejected)$/],
    ['X', /(^|\/)(?:friends|friends_and_followers)\/removed_friends$/],
    ['W', /(^|\/)(?:followers|friends_and_followers|following_and_followers)\/(?:people_who_followed_you|followers)$/],
    ['G', /(^|\/)(?:followers|friends_and_followers|following_and_followers)\/(?:who_you.{0,3}ve_followed|following)$/],
    ['A', /(^|\/)(?:ads_information|ads_and_businesses)\/(?:[^/]{1,80}\/)?advertisers_(?:using_your_activity_or_information|who_uploaded_a_contact_list_with_your_information)$/],
    ['I', /(^|\/)(?:ads_information|ads_and_businesses)\/(?:[^/]{1,80}\/)?advertisers_you.{0,3}ve_interacted_with$/],
    ['T', /(^|\/)(?:ads_information|ads_and_businesses|other_logged_information|your_topics|logged_information)\/(?:[^/]{1,80}\/)?(?:ad_preferences|ads_interests|your_topics)$/],
    ['O', /(^|\/)(?:apps_and_websites_off_of_facebook|ads_information|ads_and_businesses)\/(?:your_activity_off_meta_technologies|your_off-facebook_activity)$/],
  ];
  // Chemin → genre, ou null (jamais ouvert). html : seulement pour reconnaître un export demandé en pages web
  function fileKind(name, html) {
    const p = pathKey(name), m = (html ? /\.(?:json|html)$/ : /\.json$/).exec(p);
    if (!m || p.length > 600 || core.metaDenied(p)) return null;
    const q = p.slice(0, m.index);
    for (const [k, re] of FILES) if (re.test(q)) return k;
    return null;
  }
  const THREADS = /(^|\/)messages\/[^/]+\/[^/]+\//;
  function detect(z) {
    if (z.single || !core.isFbZip(z)) return 0;
    return z.entries.some(e => fileKind(e.name, true)) || !z.entries.some(e => THREADS.test(pathKey(e.name))) ? 1000 : 0;
  }

  /* ---------- Lecture tolérante d'un élément ---------- */
  // Première valeur dont l'étiquette répond au motif, dans la forme générique (« label_values »)
  function lv(it, re) {
    if (!it.label_values) return '';
    for (const p of lvPairs({ label_values: it.label_values })) if ((typeof p.v === 'string' || typeof p.v === 'number') && re.test(p.path[p.path.length - 1] || '')) { const s = str(String(p.v)); if (s) return s; }
    return '';
  }
  function tmOf(it) {
    for (const k of ['timestamp', 'created_timestamp', 'creation_timestamp', 'timestamp_ms']) { const t = normTs(it[k]); if (t) return Math.floor(t) * 1000; }
    for (const d of list(it.data)) for (const v of Object.values(obj(d))) { const t = normTs(obj(v).timestamp); if (t) return Math.floor(t) * 1000; }
    if (it.label_values) for (const p of lvPairs({ label_values: it.label_values })) if (/date|time|heure|re[çc]u|received/i.test(p.path[p.path.length - 1] || '')) { const t = normTs(p.v); if (t) return Math.floor(t) * 1000; }
    return 0;
  }
  const hostOf = u => { const m = /^(?:https?:\/\/)?(?:[^@/?#]*@)?(?:www\.|m\.)?([a-z0-9.-]{1,120})/i.exec(String(u || '')); return m ? m[1].toLowerCase() : ''; };
  // Lien de carte dans un texte que tu as écrit : une position, jamais gardée
  const MAP_URL = /\b(?:https?:\/\/)?(?:www\.)?(?:maps\.app\.goo\.gl|goo\.gl\/maps|maps\.google\.|google\.[a-z.]{2,6}\/maps|bing\.com\/maps|maps\.apple\.com|(?:ul\.)?waze\.com|openstreetmap\.org)[^\s]*/gi;
  const text = v => { const s = str(v); return /maps|waze/i.test(s) ? s.replace(MAP_URL, '[position]') : s; };

  /* Titre de Meta → la personne visée et ce qu'elle a publié. Français et anglais ; un titre inconnu ne donne rien (jamais deviné).
     own : ta propre publication. */
  const NOUN = 'publication|photo|vid[ée]o|commentaire|lien|statut|album|reel|story|souvenir|[ée]v[ée]nement|article|sondage|note|activit[ée]|mise à jour|r[ée]ponse';
  const T_FR = new RegExp(`(?:^|\\s)(?:sur |à |a )?(?:la|le|l['’]|au|une?)\\s?(${NOUN})(?: de profil| de couverture)?\\s(?:de |d['’])(.{1,120}?)(?:\\s(?:dans|sur)\\s.{1,200})?\\.?$`, 'i');
  const T_EN = /\s(?:likes?|liked|loves?|loved|reacted to|commented on|replied to|shared)\s(.{1,120}?)['’]s?\s(?:own\s)?(post|photo|video|comment|link|status|album|reel|story|memory|event|note|reply|activity|update)\b/i;
  const OWN = /\s(?:sa|son|ses|votre|vos|ta|ton)\s(?:propre\s)?(?:publication|photo|vid|commentaire|lien|statut|album|reel|story)|\s(?:his|her|their|its|your)\s(?:own\s)?(?:post|photo|video|comment|link|status|album|reel|story)\b/i;
  const WHAT = [[/photo|album/i, 'photo'], [/vid|reel/i, 'video'], [/commentaire|comment|r[ée]ponse|reply/i, 'commentaire'], [/lien|link|article/i, 'lien'], [/story/i, 'story']];
  function target(title) {
    const s = str(title).slice(0, 400);
    if (!s) return { w: '', t: '' };
    const kind = x => { const k = WHAT.find(([re]) => re.test(x)); return k ? k[1] : 'publication'; };
    if (OWN.test(s)) return { w: '', t: kind(s), own: true };
    let m = T_FR.exec(s);
    if (m) return { w: nameExact(m[2]).slice(0, 120), t: kind(m[1]) };
    if ((m = T_EN.exec(s))) return { w: nameExact(m[1]).slice(0, 120), t: kind(m[2]) };
    return { w: '', t: kind(s) };
  }
  // Sur le profil de quelqu'un d'autre
  function wallOf(title) {
    const s = str(title).slice(0, 400), m = /\ssur le (?:journal|profil|mur) (?:de |d['’])(.{1,120}?)\.?$/i.exec(s) || /\son (.{1,120}?)['’]s? (?:timeline|profile|wall)\.?$/i.exec(s);
    return m ? nameExact(m[1]).slice(0, 120) : '';
  }
  const groupOf = title => { const m = /\s(?:dans|in)\s(?:le groupe\s|the group\s)?(.{1,160}?)\.?$/i.exec(str(title).slice(0, 400)); return m ? nameExact(m[1]) : ''; };
  // Type de réaction, dit de la même façon dans les deux formats et les deux langues
  const CODES = { __proto__: null, like: 'LIKE', "j'aime": 'LIKE', 'j’aime': 'LIKE', love: 'LOVE', "j'adore": 'LOVE', 'j’adore': 'LOVE', haha: 'HAHA', wow: 'WOW', waouh: 'WOW', ouah: 'WOW', sorry: 'SAD', sad: 'SAD', triste: 'SAD', anger: 'ANGRY', angry: 'ANGRY', grrr: 'ANGRY', 'en colère': 'ANGRY', support: 'CARE', care: 'CARE', solidaire: 'CARE' };
  const codeOf = v => CODES[str(v).toLowerCase()] || 'AUTRE';
  const REACT_FR = LG.keep(() => ({ __proto__: null, LIKE: $t("J'aime"), LOVE: $t("J'adore"), HAHA: $t('Haha'), WOW: $t('Waouh'), SAD: $t('Triste'), ANGRY: $t('Grrr'), CARE: $t('Solidaire'), AUTRE: $t('Autre') }));
  // Évènements envoyés par les sites et les applis : noms techniques de Meta, dits en français à l'affichage (la base garde l'original)
  const EVENT_FR = LG.keep(() => ({ __proto__: null, PAGE_VIEW: $t('Page vue'), VIEW_CONTENT: $t('Contenu consulté'), PURCHASE: $t('Achat'), ADD_TO_CART: $t('Ajout au panier'), ADD_TO_WISHLIST: $t('Ajout aux envies'), INITIATE_CHECKOUT: $t('Commande commencée'), INITIATED_CHECKOUT: $t('Commande commencée'), ADD_PAYMENT_INFO: $t('Moyen de paiement ajouté'),
    ACTIVATE_APP: $t('Appli ouverte'), INSTALL: $t('Appli installée'), MOBILE_APP_INSTALL: $t('Appli installée'), COMPLETE_REGISTRATION: $t('Inscription'), LEAD: $t('Coordonnées laissées'), SEARCH: $t('Recherche'), SUBSCRIBE: $t('Abonnement'), CONTACT: $t('Prise de contact'), LOGIN: $t('Connexion'), CUSTOM: $t('Autre évènement'), CUSTOM_EVENTS: $t('Autre évènement'), OTHER: $t('Autre évènement') }));
  const eventFr = e => EVENT_FR[String(e || '').trim().toUpperCase().replace(/[\s-]+/g, '_').replace(/^FB_MOBILE_/, '')] || e;
  const TYPE_FR = LG.keep(() => ({ __proto__: null, texte: $t('textes'), photo: $t('photos'), video: $t('vidéos'), lien: $t('liens partagés'), autre: $t('autres') }));
  const MARKET_FR = { __proto__: null, vente: [$k('annonce publiée'), $k('annonces publiées')], achat: [$k('achat'), $k('achats')], enregistre: [$k('article enregistré'), $k('articles enregistrés')], autre: [$k('autre interaction'), $k('autres interactions')] };

  /* ---------- Conversion des éléments en enregistrements ---------- */
  const newRead = (kind, name) => ({ kind, base: pathKey(name || '').split('/').pop().replace(/\.json$/, ''), group: /(^|\/)groups\//.test(pathKey(name || '')), ranks: new Map(), one: null, open: false, rows: [], adv: [], topics: [], undated: 0, lo: 0, hi: 0 });
  function mk(R, k, tm, sig, more) {
    if (!tm) { R.undated++; return null; }
    const q = k + '|' + sig, id = q + '|' + tm, o = R.ranks.get(id) || 0;
    R.ranks.set(id, o + 1);
    const r = { a: ACC, k, tm, h: h53(q + '|' + o).slice(0, 8) };
    for (const [f, v] of Object.entries(more)) if (v !== '' && v != null && v !== 0 && !(Array.isArray(v) && !v.length)) r[f] = v;
    if (!R.lo || tm < R.lo) R.lo = tm; if (tm > R.hi) R.hi = tm;
    return r;
  }
  function fromReaction(it, R) {
    const d = list(it.data).map(x => obj(x).reaction).find(x => x && typeof x === 'object'), T = target(it.title || lv(it, /^(?:titre|title)$/i));
    const e = codeOf(d ? d.reaction : lv(it, /r[ée]action/i));
    return [mk(R, 'R', tmOf(it), e, { e, w: T.w, t: T.t, g: R.kind === 'r' ? 1 : 0 })];
  }
  function fromComment(it, R) {
    const c = obj(list(it.data).map(x => obj(x).comment).find(x => x && typeof x === 'object')), x = text(c.comment) || text(lv(it, /^(?:commentaire|comment|texte|text)$/i)), T = target(it.title);
    return [mk(R, 'C', tmOf(it), x, { x, w: T.w, s: nameExact(c.group).slice(0, 160) || (R.group ? groupOf(it.title) : '') })];
  }
  function fromPost(it, R) {
    if (R.group && list(it.data).some(x => obj(x).comment)) return fromComment(it, R);
    const x = text(list(it.data).map(q => obj(q).post).find(q => typeof q === 'string')) || text(lv(it, /^(?:texte|text|message|publication|post|contenu|content)$/i));
    let t = '', s = '';
    const seen = (uri, link) => { if (uri && !t) t = /\.(?:mp4|mov|webm|m4v)$/i.test(uri) ? 'video' : 'photo'; if (link && !t) { t = 'lien'; s = hostOf(link); } };
    for (const A of list(it.attachments)) for (const q of list(obj(A).data)) { const o = obj(q); seen(str(obj(o.media).uri), str(obj(o.external_context).url)); }
    for (const q of list(it.media)) seen(str(obj(q).uri), '');
    // Personnes identifiées : leur nom, rien d'autre
    const p = list(it.tags).map(q => nameExact(typeof q === 'string' ? q : obj(q).name).slice(0, 120)).filter(Boolean).slice(0, 100);
    return [mk(R, 'P', tmOf(it), x, { x, t: t || (x ? 'texte' : 'autre'), s: R.group ? groupOf(it.title) : s, w: wallOf(it.title), p })];
  }
  function fromSearch(it, R) {
    const T = list(it.data).concat(list(it.attachments).flatMap(q => list(obj(q).data))).map(q => str(obj(q).text)).find(Boolean) || lv(it, /requ[êe]te|recherche|query|search|^text[e]?$/i);
    const x = T.replace(/^["“”«»\s]{1,4}|["“”«»\s]{1,4}$/g, '').slice(0, 300);
    return x ? [mk(R, 'Q', tmOf(it), x, { x })] : [];
  }
  function fromMarket(it, R) {
    const t = /sold|sell|listed|listing/.test(R.base) ? 'vente' : /bought|buy/.test(R.base) ? 'achat' : /saved|collection/.test(R.base) ? 'enregistre' : 'autre';
    // Titre de l'article seulement : ni prix, ni vendeur, ni lieu, ni description
    const x = (str(it.title) || str(it.name) || list(it.data).concat(list(it.attachments).flatMap(q => list(obj(q).data))).map(q => str(obj(q).name) || str(obj(obj(q).external_context).name)).find(Boolean) || lv(it, /^(?:titre|title|nom|name|article|item)/i)).slice(0, 200);
    return [mk(R, 'M', tmOf(it), t + '|' + x, { x, t })];
  }
  // « Vus récemment » : des catégories, parfois des sous-catégories, et dans chacune des entrées datées
  function fromViewed(it, R) {
    const out = [], cat = str(it.name).slice(0, 80) || $k('Autre');
    const walk = (o, d) => {
      for (const e of list(o.entries)) { const q = obj(obj(e).data), x = str(q.name).slice(0, 200); out.push(mk(R, 'V', tmOf(obj(e)), cat + '|' + x, { x, t: cat })); }
      if (d < 4) for (const c of list(o.children)) walk(obj(c), d + 1);
    };
    walk(it, 0);
    return out;
  }
  function fromAdTouch(it, R) {
    const x = (str(it.title) || lv(it, /annonceur|advertiser|titre|title|^nom$|^name$/i)).slice(0, 200), t = (str(it.action) || lv(it, /action/i)).slice(0, 80);
    return x ? [mk(R, 'I', tmOf(it), x, { x, t })] : [];
  }
  // Activité hors Facebook : { name, events: [{ id, type, timestamp }] }. L'identifiant technique de l'évènement n'est pas gardé
  function fromOff(it, R) {
    const s = (str(it.name) || lv(it, /^(?:nom|name|titre|title)/i)).slice(0, 160), out = [];
    let ev = list(it.events).map(e => [str(obj(e).type), tmOf(obj(e))]);
    if (!ev.length) for (const L of list(it.label_values)) for (const v of list(obj(L).vec)) { const o = { label_values: list(obj(v).dict) }; ev.push([lv(o, /type|[ée]v[ée]nement|event/i), tmOf(o)]); }
    ev = ev.filter(q => q[1] || q[0]);
    for (const [e0, tm] of ev) { const e = e0.slice(0, 80); out.push(mk(R, 'O', tm, s + '|' + e, { s, e })); }
    return out;
  }
  const rowOf = it => { const nm = nameExact(it.name || lv(it, /^(?:nom|name|nom complet|full name)$/i) || it.title).slice(0, 200); return nm ? [nm, tmOf(it)] : null; };
  const YESNO = /^(?:true|false|vrai|faux|oui|non|yes|no|\d+)$/i;
  // Étiquettes de profil (situation, études, santé, opinions, lieu…) : jamais reprises, même rangées dans les préférences publicitaires
  const PRIVATE = /situation|relation|employ|formation|[ée]ducation|[ée]cole|school|religi|politi|sant[ée]|health|\b[âa]ge\b|genre|gender|sexe|ethni|revenu|income|location|localisation|lieu|ville|city|phone|t[ée]l[ée]phone|mail|adresse|address|naissance|birth/i;
  const values = it => (typeof it === 'string' ? [it] : it.label_values ? lvPairs({ label_values: it.label_values }).filter(p => typeof p.v === 'string' && !p.path.some(q => PRIVATE.test(q))).map(p => p.v) : [it.name, it.value, it.topic].filter(x => typeof x === 'string')).map(str).filter(x => x && x.length <= 160 && !YESNO.test(x) && !/^https?:/i.test(x));
  // Élément → enregistrements d'activité ; listes (amis, annonceurs, intérêts) rangées dans R
  function convert(it, R) {
    const k = R.kind;
    if (k === 'T') { for (const v of values(it)) R.topics.push(v); return []; }
    if (!it || typeof it !== 'object') return [];
    switch (k) {
      case 'R': case 'r': return fromReaction(it, R);
      case 'C': return fromComment(it, R);
      case 'P': return fromPost(it, R);
      case 'Q': return fromSearch(it, R);
      case 'M': return fromMarket(it, R);
      case 'V': return fromViewed(it, R);
      case 'I': return fromAdTouch(it, R);
      case 'O': return fromOff(it, R);
      case 'A': {
        const nm = str(it.advertiser_name).slice(0, 160);
        // Pourquoi il a tes données : 1 liste de clients, 2 visite de son site ou de son appli, 4 passage en magasin
        if (nm) R.adv.push([nm, (it.has_data_file_custom_audience ? 1 : 0) + (it.has_remarketing_custom_audience ? 2 : 0) + (it.has_in_person_store_visit ? 4 : 0)]);
        else for (const v of values(it)) R.adv.push([v, 0]);
        return [];
      }
      default: { const r = rowOf(it); if (r) R.rows.push(r); return []; }
    }
  }
  /* Parcours en flux : chaque élément des listes, à quelque niveau qu'elles soient rangées. Un fichier d'un seul élément n'a pas de
     liste autour ({ timestamp, label_values: […] }) : il est reconstitué, puis lu comme les autres. */
  const PART = /^(?:label_values|data|attachments|tags|media)$/;
  const wantFor = R => (p, t) => {
    if (t === 's') return p.length === 1 && /^(?:timestamp|title|name)$/.test(p[0]);
    if (t === 'a') { if (p.length <= 3) { if (!(p.length === 1 && PART.test(p[0]))) R.open = true; return 1; } return 0; }
    return p.length === 0 ? 2 : p.length <= 2 ? 1 : 0;
  };
  function takeItems(items, R) {
    const out = [];
    for (const [p, v, kind] of items) {
      if (kind === 's') { (R.one || (R.one = {}))[p[0]] = v; continue; }
      if (p.length === 1 && PART.test(p[0])) { const o = R.one || (R.one = {}); (o[p[0]] || (o[p[0]] = [])).push(v); continue; }
      for (const r of convert(v, R)) if (r) out.push(r);
    }
    return out;
  }
  function takeEnd(R) {
    const o = R.one, out = [];
    if (!o || !(o.label_values || o.data || o.attachments || o.media)) return out;
    const L = o.label_values || normTs(o.timestamp) ? [o] : list(o.data);
    R.open = true;
    for (const v of L) for (const r of convert(v, R)) if (r) out.push(r);
    return out;
  }

  /* ---------- Import ---------- */
  function dateFromName(nm) {
    const s = String(nm || ''), m = /(20\d\d)[-_](\d\d)[-_](\d\d)/.exec(s), q = m ? null : /(?:^|\D)(\d\d)[-_](\d\d)[-_](20\d\d)/.exec(s);
    const y = m ? [m[1], m[2], m[3]] : q ? [q[3], q[2], q[1]] : null;
    return y && +y[1] >= 1 && +y[1] <= 12 && +y[2] >= 1 && +y[2] <= 31 ? y.join('-') : '';
  }
  // Empreinte de l'identifiant écrit dans le nom du ZIP (« facebook-<identifiant>-2026-… ») : compare deux exports, sans le garder
  const userHash = nm => { const m = /^facebook[-_]([a-z0-9.]{3,60})[-_](?:20\d\d|\d\d)[-_]\d\d[-_]/i.exec(String(nm || '')); return m ? h53('fb|' + m[1].toLowerCase()) : ''; };
  const NO_FILE = $k("Aucun fichier de données Facebook reconnu dans cette archive : seulement des photos, des vidéos ou des dossiers que Miroir n'ouvre pas. Importe aussi la partie qui contient les données, au format JSON.");
  const OTHER = $k("Cette archive vient d'un autre compte que le Facebook déjà importé. Pour changer de compte, efface d'abord Facebook dans les Réglages. Rien n'en a été importé.");
  const ACTS = ['R', 'C', 'P', 'Q', 'M', 'V', 'I', 'O'], NETS = ['F', 'W', 'G', 'S', 'D', 'J', 'X'];
  const hasNumbered = z => z.fbnum || (z.fbnum = { v: z.entries.some(e => fileKind(e.name) === 'R') });
  const wants = (e, z) => { if (z.single) return false; const k = fileKind(e.name); return (k && !(k === 'r' && hasNumbered(z).v)) || core.META_PROFILE.test(pathKey(e.name)); };
  // Deux copies d'une même liste (archive et « archive (1) » choisies ensemble) : chacun une seule fois. Deux homonymes d'un même fichier
  // restent deux : pour chaque ligne, le plus grand des deux comptes.
  function union(A, B) {
    if (!A) return B;
    const have = new Map(), out = A.slice(), id = r => r[0] + '|' + r[1];
    for (const r of A) have.set(id(r), (have.get(id(r)) || 0) + 1);
    for (const r of B) { const n = have.get(id(r)) || 0; if (n) have.set(id(r), n - 1); else out.push(r); }
    return out;
  }
  async function importArchives(db, zips, io) {
    const a = ACC, at = Date.now(), files = [];
    let media = 0, mediaSize = 0, size = 0, shut = 0;
    for (const z of zips) {
      size += z.size;
      const date = dateFromName(z.name);
      for (const e of z.entries) {
        const kind = fileKind(e.name);
        if (kind) { files.push({ z, e, date, kind }); continue; }
        const p = pathKey(e.name);
        if (/\.json$/.test(p)) { if (core.metaDenied(p)) shut++; }
        else if (!THREADS.test(p)) { media++; mediaSize += e.usize || 0; }
      }
    }
    if (!files.length) throw new Error(NO_FILE);
    const prev = (await core.getOne(db, 'fbacc', a)) || null, prof = await core.metaProfile(zips), uh = zips.map(z => userHash(z.name)).find(Boolean) || '';
    // Un seul compte par téléphone, vérifié avant d'écrire : date d'inscription, à défaut identifiant du nom de l'archive
    if (prev && (prev.since && prof.since ? prev.since !== prof.since : prev.uh && uh && prev.uh !== uh)) throw new Error(OTHER);
    /* Réactions : dans un export qui a des fichiers numérotés, le fichier générique n'est même pas ouvert. Sinon il sert de
       secours, sauf pour les périodes que des fichiers numérotés ont déjà couvertes (spans, gardés d'un import à l'autre). */
    const numbered = new Set(files.filter(f => f.kind === 'R').map(f => f.date));
    const skipped = files.filter(f => f.kind === 'r' && numbered.has(f.date)).length;
    const run = files.filter(f => !(f.kind === 'r' && numbered.has(f.date)));
    // Le plus ancien export d'abord ; les réactions numérotées avant les génériques, quel que soit l'export
    const ord = f => (f.kind === 'r' ? '9' : (f.date || '8')) + f.kind + f.e.name;
    run.sort((p, q) => (ord(p) < ord(q) ? -1 : 1));
    const prevMax = list(prev && prev.imports).reduce((m, i) => (i.date > m ? i.date : m), ''), isOld = d => !!prevMax && !!d && d < prevMax;
    const spans = list(prev && prev.spans).filter(s => Array.isArray(s) && s[0] > 0 && s[1] >= s[0]).slice(), covered = tm => spans.some(s => tm >= s[0] && tm <= s[1]), fresh = new Map();
    const totalBytes = run.reduce((t, x) => t + (x.e.csize || 0), 0) || 1, errors = [], seen = {}, added = {}, nets = new Map(), ads = new Map();
    for (const k of ACTS) { seen[k] = 0; added[k] = 0; }
    let bytes = 0, lastPost = 0, undated = 0, dupR = 0, generic = 0, latest = 0, date = '', B = [];
    const post = (t, force) => { const now = Date.now(); if (force || now - lastPost > 120) { lastPost = now; io.progress({ phase: 'mod', label: 'Facebook', text: t, done: Object.values(seen).reduce((s, v) => s + v, 0), total: 0, bytes, totalBytes }); } };
    // Une réaction prise autrefois dans le fichier générique et retrouvée dans un fichier numéroté : la version propre la remplace
    const over = prev && prev.gen ? r => r.k === 'R' && !r.g : null;
    const flush = async () => { const L = B; B = []; for (const [k, v] of Object.entries(await core.addFresh(db, 'fba', L, 'k', over))) added[k] += v; };
    for (const x of run) {
      const R = newRead(x.kind, x.e.name), t = $t`Lecture de ${R.base}.json`;
      let whole = true;
      const take = L => { for (const r of L) { seen[r.k]++; if (r.g) { if (covered(r.tm)) { dupR++; continue; } generic++; } B.push(r); if (r.tm > latest && r.k !== 'O' && r.k !== 'V') latest = r.tm; } };
      post(t, true);
      try {
        await core.jsonDeep(await core.entryStream(x.z.file, x.e, nb => { bytes += nb; }), async items => { take(takeItems(items, R)); if (B.length >= 4000) await flush(); post(t); }, wantFor(R), 2000, core.fixMoji);
        take(takeEnd(R));
      } catch (e) { whole = false; errors.push(R.base + '.json : ' + core.why(e)); if (e.part) take(takeEnd(R)); }
      const k = x.kind;
      undated += R.undated;
      if (x.date > date) date = x.date;
      if (x.kind === 'R' && R.lo) { const s = fresh.get(x.date); fresh.set(x.date, s ? [Math.min(s[0], R.lo), Math.max(s[1], R.hi)] : [R.lo, R.hi]); }
      // Une liste d'amis ou d'annonceurs coupée en route n'est pas gardée : les absents passeraient pour des départs
      if (NETS.includes(k) && R.open && whole) { const N = nets.get(x.date) || nets.set(x.date, {}).get(x.date); N[k] = union(N[k], R.rows); }
      if ((k === 'A' || k === 'T') && R.open && whole) { const D = ads.get(x.date) || ads.set(x.date, {}).get(x.date); D[k] = (D[k] || []).concat(k === 'A' ? R.adv : R.topics); }
      // Dernier fichier numéroté : la période de chaque export est connue avant d'ouvrir le moindre fichier générique
      if (x.kind === 'R' && !run.slice(run.indexOf(x) + 1).some(f => f.kind === 'R')) spans.push(...fresh.values());
    }
    await flush();
    // Réactions prises autrefois dans un fichier générique, pour une période que des fichiers numérotés couvrent maintenant : retirées
    let replaced = 0;
    if (over && fresh.size) {
      const old = (await core.getAll(db, 'fba', core.prefix(a, 'R'))).filter(r => r.g && covered(r.tm)).map(r => [r.a, r.k, r.tm, r.h]);
      if (old.length) { await core.delKeys(db, 'fba', old); replaced = old.length; }
    }
    if (!date) date = latest ? dkOf(latest) : core.ymd(at / 1000);
    const older = isOld(date);
    // Amis, abonnés et demandes : une liste datée par export, complétée si une autre partie du même export arrive plus tard
    let net = null;
    for (const [d0, N] of nets) {
      const d = d0 || date, cur = (await core.getOne(db, 'fbn', [a, d])) || { a, date: d };
      net = Object.assign(cur, { at }, N);
      for (const k of NETS) if (N[k]) net[k] = N[k].slice().sort((p, q) => p[1] - q[1] || (p[0] < q[0] ? -1 : 1));
      await core.putOne(db, 'fbn', net);
    }
    for (const [d0, D] of ads) {
      const d = d0 || date, cur = (await core.kvGet(db, 'fbads|' + a)) || {};
      if (cur.date && cur.date > d) continue;
      const by = new Map();
      for (const [nm, f] of D.A || []) by.set(nm, (by.get(nm) || 0) | f);
      await core.kvSet(db, 'fbads|' + a, { date: d, adv: D.A ? [...by] : list(cur.adv), topics: D.T ? [...new Set(D.T)] : list(cur.topics) });
    }
    const acct = Object.assign({ u: a, since: 0, uh: '', imports: [] }, prev || {});
    if (prof.since) acct.since = prof.since;
    if (uh) acct.uh = uh;
    if (generic) acct.gen = 1;
    // Périodes couvertes par des fichiers numérotés : celles qui se touchent sont réunies
    acct.spans = spans.sort((p, q) => p[0] - q[0]).reduce((L, s) => { const l = L[L.length - 1]; if (l && s[0] <= l[1]) l[1] = Math.max(l[1], s[1]); else L.push(s.slice()); return L; }, []);
    const nNet = net ? Object.fromEntries(NETS.filter(k => net[k]).map(k => [k, net[k].length])) : null, known = Object.fromEntries(ACTS.map(k => [k, Math.max(0, seen[k] - added[k] - (k === 'R' ? dupR : 0))]));
    acct.imports = list(acct.imports).concat([{ at, date, older, parts: zips.map(z => z.name), size, media, mediaSize, added, seen, net: nNet, errors: errors.length }]);
    await core.putOne(db, 'fbacc', acct);
    await aggregate(db, a, io);
    const D = (await core.kvGet(db, 'fbads|' + a)) || {};
    return { date, older, parts: zips.length, size, media, mediaSize, shut, added, seen, known, undated, skipped, generic, dupR, replaced, net: nNet, adv: ads.size ? list(D.adv).length : null, topics: ads.size ? list(D.topics).length : null, errors };
  }

  /* ---------- Statistiques ----------
   * Calcul pur (testable sans navigateur) sur toute la réserve, retriée par date. Sans la donnée, pas de chiffre. */
  const TOP = 300;
  const bySec = (x, y) => x.tm - y.tm || (x.h < y.h ? -1 : x.h > y.h ? 1 : 0);
  const byN = (x, y) => y[1] - x[1] || (x[0] < y[0] ? -1 : x[0] > y[0] ? 1 : 0);
  const inc = (m, k, v) => m.set(k, (m.get(k) || 0) + (v || 1));
  const span = L => (L.length ? [L[0].tm, L[L.length - 1].tm] : [0, 0]);
  const monthsOf = L => { const m = {}; for (const r of L) { const k = ymOf(r.tm); m[k] = (m[k] || 0) + 1; } return m; };
  const rows = L => (Array.isArray(L) ? L.filter(r => Array.isArray(r) && typeof r[0] === 'string' && r[0]).map(r => [r[0], +r[1] || 0]) : null);
  const base = L => ({ n: L.length, first: span(L)[0], last: span(L)[1], months: monthsOf(L) });
  function buildAgg(A, N, X) {
    X = X || {};
    const by = {};
    for (const k of ACTS) by[k] = [];
    for (const r of A) if (Object.hasOwn(by, r.k)) by[r.k].push(r);
    for (const k of ACTS) by[k].sort(bySec);
    const out = { v: AGG_V, at: Date.now(), since: X.since || 0, n: {}, period: {} }, P = {};
    for (const k of ACTS) { out.n[k] = by[k].length; out.period[k] = span(by[k]); }
    // Une personne = un nom affiché (Meta ne donne rien d'autre). Clé préfixée : un nom ne touche jamais aux objets de la page
    const pers = nm => { const id = 'n:' + nm; return P[id] || (P[id] = { id, name: nm, n: 0, r: 0, rc: {}, c: 0, w: 0, tg: 0, first: 0, last: 0, months: {} }); };
    const touch = (nm, tm, f) => { const p = pers(nm); p[f]++; p.n++; if (!p.first || tm < p.first) p.first = tm; if (tm > p.last) p.last = tm; const m = ymOf(tm); p.months[m] = (p.months[m] || 0) + 1; return p; };

    // Horloge : réactions, commentaires, publications et recherches (ce que tu fais, pas ce que Facebook enregistre)
    const hours = new Array(24).fill(0), heat = new Array(168).fill(0), days = {}, months = {}, years = {}, nights = new Map();
    let night = 0, nAct = 0;
    for (const k of ['R', 'C', 'P', 'Q']) for (const r of by[k]) {
      const d = new Date(r.tm), h = d.getHours(), dk = dkOf(r.tm), ym = dk.slice(0, 7), y = dk.slice(0, 4);
      hours[h]++; heat[((d.getDay() + 6) % 7) * 24 + h]++; nAct++;
      days[dk] = (days[dk] || 0) + 1; months[ym] = (months[ym] || 0) + 1;
      const Y = years[y] || (years[y] = { R: 0, C: 0, P: 0, Q: 0 }); Y[k]++;
      if (h < 5) { night++; inc(nights, dk); }
    }
    let bn = null, bd = null;
    for (const [dk, v] of nights) if (!bn || v > bn.n) bn = { dk, n: v };
    for (const [dk, v] of Object.entries(days)) if (!bd || v > bd.n || (v === bd.n && dk < bd.dk)) bd = { dk, n: v };
    out.clock = { n: nAct, hours, heat, night, bestNight: bn, bestDay: bd, days, months };
    out.years = Object.keys(years).sort().map(y => [y, years[y].R, years[y].C, years[y].P, years[y].Q]);
    // Réactions
    const codes = new Map(), what = new Map();
    let generic = 0;
    for (const r of by.R) {
      const e = REACT_FR[r.e] ? r.e : 'AUTRE';
      inc(codes, e); if (r.t) inc(what, r.t); if (r.g) generic++;
      if (r.w) { const p = touch(r.w, r.tm, 'r'); p.rc[e] = (p.rc[e] || 0) + 1; }
    }
    out.react = Object.assign(base(by.R), { codes: [...codes].sort(byN), what: [...what].sort(byN), generic });
    // Commentaires
    const words = new Map(), gr = new Map();
    for (const r of by.C) { if (r.x) core.eachWord(r.x, w => inc(words, w)); if (r.s) inc(gr, r.s); if (r.w) touch(r.w, r.tm, 'c'); }
    out.comments = Object.assign(base(by.C), { words: [...words].sort(byN).slice(0, 30), recent: by.C.filter(r => r.x).slice(-TOP).reverse().map(r => [r.tm, r.x, r.w || '', r.s || '']) });
    // Publications
    const types = new Map(), sites = new Map();
    for (const r of by.P) { inc(types, TYPE_FR[r.t] ? r.t : 'autre'); if (r.t === 'lien' && r.s) inc(sites, r.s); else if (r.s) inc(gr, r.s); if (r.w) touch(r.w, r.tm, 'w'); for (const nm of list(r.p)) if (typeof nm === 'string' && nm) touch(nm, r.tm, 'tg'); }
    out.posts = Object.assign(base(by.P), { types: [...types].sort(byN), sites: [...sites].sort(byN).slice(0, 12), recent: by.P.slice(-TOP).reverse().map(r => [r.tm, r.x || '', r.t || '']) });
    out.groups = [...gr].sort(byN).slice(0, 50);
    // Recherches
    const terms = new Map();
    for (const r of by.Q) { const t = core.normText(r.x || '').trim(); if (!t) continue; let e = terms.get(t); if (!e) terms.set(t, (e = [r.x, 0, 0])); e[1]++; if (r.tm > e[2]) { e[2] = r.tm; e[0] = r.x; } }
    out.searches = Object.assign(base(by.Q), { distinct: terms.size, top: [...terms.values()].sort((x, y) => y[1] - x[1] || y[2] - x[2]).slice(0, 50), recent: by.Q.slice(-TOP).reverse().map(r => [r.tm, r.x || '']) });
    // Marketplace : annonces, achats et articles enregistrés, plus les articles consultés notés dans « vus récemment »
    const mt = new Map(), seenM = by.V.filter(r => /marketplace/i.test(r.t || ''));
    for (const r of by.M) inc(mt, MARKET_FR[r.t] ? r.t : 'autre');
    out.market = Object.assign(base(by.M.concat(seenM).sort(bySec)), { types: [...mt].sort(byN), viewed: seenM.length, recent: by.M.concat(seenM).sort(bySec).slice(-TOP).reverse().map(r => [r.tm, r.x || '', r.k === 'V' ? 'vu' : r.t || 'autre']) });
    // Vus récemment, par catégorie de Facebook
    const cats = new Map();
    for (const r of by.V) inc(cats, r.t || $k('Autre'));
    out.viewed = Object.assign(base(by.V), { cats: [...cats].sort(byN).slice(0, 20), recent: by.V.filter(r => r.x).slice(-TOP).reverse().map(r => [r.tm, r.x, r.t || '']) });
    // Publicité
    const D = X.ads || {}, it = new Map(), adv = list(D.adv).filter(r => Array.isArray(r) && typeof r[0] === 'string').map(r => [r[0], +r[1] || 0]);
    for (const r of by.I) if (r.x) inc(it, r.x);
    out.ads = { date: typeof D.date === 'string' ? D.date : '', n: adv.length, list: adv.sort((x, y) => (nameKey(x[0]) < nameKey(y[0]) ? -1 : 1)).slice(0, 3000), why: [1, 2, 4].map(b => adv.filter(r => r[1] & b).length), topics: list(D.topics).filter(x => typeof x === 'string').slice(0, 500),
      touch: Object.assign(base(by.I), { top: [...it].sort(byN).slice(0, 50), recent: by.I.slice(-TOP).reverse().map(r => [r.tm, r.x || '', r.t || '']) }) };
    // Activité hors Facebook : ce que des applis et des sites partenaires envoient à Meta
    if (by.O.length) {
      const src = new Map(), ev = new Map();
      for (const r of by.O) {
        const s = r.s || $k('Source inconnue'), e = r.e || $k('Événement inconnu');
        let o = src.get(s);
        if (!o) src.set(s, (o = { n: 0, first: r.tm, last: r.tm, ev: new Map() }));
        o.n++; o.last = r.tm; inc(o.ev, e); inc(ev, e);
      }
      out.off = Object.assign(base(by.O), { nSources: src.size, sources: [...src].map(([s, o]) => [s, o.n, o.first, o.last, [...o.ev].sort(byN).slice(0, 3)]).sort(byN).slice(0, TOP), events: [...ev].sort(byN).slice(0, 40) });
    } else out.off = null;
    // Amis, abonnés, demandes : la dernière liste datée de chaque genre, et ce qui a changé d'un export à l'autre
    const NS = (N || []).slice().sort((p, q) => (p.date < q.date ? -1 : p.date > q.date ? 1 : 0)), lastOf = k => { for (let i = NS.length - 1; i >= 0; i--) if (Array.isArray(NS[i][k])) return NS[i]; return null; };
    const net = { date: '', snaps: NS.filter(s => Array.isArray(s.F)).map(s => [s.date, s.F.length]), hist: [] };
    for (const k of NETS) { const s = lastOf(k); net[k] = s ? rows(s[k]).sort((x, y) => y[1] - x[1] || (x[0] < y[0] ? -1 : 1)) : null; if (k === 'F' && s) net.date = s.date; }
    const fl = NS.filter(s => Array.isArray(s.F));
    for (let i = 1; i < fl.length; i++) {
      // Un ami se reconnaît à son nom et à la date de l'amitié ; même date et autre nom : il a changé de nom, il n'est pas parti
      const p = rows(fl[i - 1].F), q = rows(fl[i].F), key = r => r[1] + '|' + r[0], pk = new Set(p.map(key)), qk = new Set(q.map(key)), pt = new Map(p.filter(r => !qk.has(key(r)) && r[1]).map(r => [r[1], r[0]]));
      const plus = q.filter(r => !pk.has(key(r))), ren = plus.filter(r => r[1] && pt.has(r[1])), rt = new Set(ren.map(r => r[1]));
      net.hist.push({ from: fl[i - 1].date, to: fl[i].date, plus: plus.filter(r => !rt.has(r[1])).map(r => r[0]), minus: p.filter(r => !qk.has(key(r)) && !rt.has(r[1])).map(r => r[0]), renamed: ren.map(r => [pt.get(r[1]), r[0]]) });
    }
    for (const [k, f] of [['F', 'fr'], ['X', 'rm'], ['S', 'rs'], ['D', 'rd'], ['J', 'rj'], ['W', 'fo'], ['G', 'fg']]) for (const [nm, tm] of net[k] || []) { const p = pers(nm); if (p[f] != null && k === 'F') p.homo = 1; p[f] = Math.max(p[f] || 0, tm) || p[f] || 0; }
    if (net.F) net.months = monthsOf(net.F.filter(r => r[1]).map(r => ({ tm: r[1] })));
    out.net = NETS.some(k => net[k]) ? net : null;
    out.P = P;
    out.people = Object.keys(P).filter(id => P[id].n).sort((x, y) => P[y].n - P[x].n || P[y].last - P[x].last || (x < y ? -1 : 1)).slice(0, 1000);
    // Amis avec qui tu n'as aucune interaction dans l'archive
    out.silent = net.F ? net.F.filter(([nm]) => !P['n:' + nm].n).map(r => r[0]) : null;
    return out;
  }
  const isEmpty = agg => !agg || (!ACTS.some(k => agg.n[k]) && !agg.net && !agg.ads.n && !agg.ads.topics.length);
  // Repères datés d'une personne, dans l'ordre du temps
  function chrono(p) {
    if (!p) return [];
    return [[p.rs, 'rs'], [p.rd, 'rd'], [p.fr, 'fr'], [p.fg, 'fg'], [p.fo, 'fo'], [p.rj, 'rj'], [p.first, 'first'], [p.last !== p.first ? p.last : 0, 'last'], [p.rm, 'rm']].filter(x => x[0] > 0).sort((x, y) => x[0] - y[0]);
  }
  // Repères de tout le compte : la chronologie de l'accueil
  function timeline(agg) {
    if (!agg) return [];
    const L = [], F = agg.net && agg.net.F ? agg.net.F.filter(r => r[1]) : [], old = F[F.length - 1];
    if (agg.since) L.push([agg.since, 'since']);
    if (old) L.push([old[1], 'friend', old[0]]);
    for (const [k, o] of [['post', agg.posts], ['comment', agg.comments], ['react', agg.react], ['search', agg.searches]]) if (o.n) L.push([o.first, k]);
    if (agg.clock.bestDay && agg.clock.bestDay.n >= 10) L.push([new Date(agg.clock.bestDay.dk + 'T12:00:00').getTime(), 'day', agg.clock.bestDay.n]);
    const Y = agg.years.map(y => [y[0], y[1] + y[2] + y[3] + y[4]]).sort((x, y) => y[1] - x[1])[0];
    if (Y && agg.years.length > 1) L.push([new Date(+Y[0], 0, 1, 12).getTime(), 'year', Y[1], Y[0]]);
    return L.sort((x, y) => x[0] - y[0]);
  }
  // Texte de recherche : commentaires, publications, recherches, personnes, Marketplace
  function buildCorpus(A, agg) {
    const lines = [], off = [], ci = [], ts = [], ref = [], items = [], people = [];
    let pos = 0;
    const add = (t, kind, tm, r) => { const s = core.normText(t); lines.push(s); off.push(pos); ci.push(kind); ts.push(Math.floor((tm || 0) / 1000) >>> 0); ref.push(r); pos += s.length + 1; };
    const K = { __proto__: null, C: 0, P: 1, Q: 2, M: 4 };
    for (const r of A) if (r.x && K[r.k] != null) { add(r.x.replace(/\n/g, ' '), K[r.k], r.tm, items.length); items.push([r.tm, r.x, r.w || '', r.s || '']); }
    for (const [id, p] of Object.entries(agg.P)) { add(p.name, 3, p.last || p.fr || 0, people.length); people.push([id, p.name]); }
    return { text: lines.join('\n'), off: Uint32Array.from(off), ci: Uint8Array.from(ci), ts: Uint32Array.from(ts), ref: Uint32Array.from(ref), items, people };
  }
  async function aggregate(db, a, io) {
    a = a || ACC;
    io && io.progress({ phase: 'final', text: $t('Statistiques Facebook et texte de recherche…'), done: 0, total: 1, bytes: 0, totalBytes: 1 });
    const A = (await core.getAll(db, 'fba', core.prefix(a))).sort(bySec), N = await core.getAll(db, 'fbn', core.prefix(a)), acc = (await core.getOne(db, 'fbacc', a)) || {};
    const agg = buildAgg(A, N, { since: acc.since, ads: await core.kvGet(db, 'fbads|' + a) });
    await core.kvSet(db, 'fbagg|' + a, agg);
    await core.kvSet(db, 'fbcorpus|' + a, buildCorpus(A, agg));
    await core.kvSet(db, 'fbaggv|' + a, AGG_V);
    return { n: A.length };
  }
  async function aggregateAll(db, io) { for (const acc of await core.getAll(db, 'fbacc')) await aggregate(db, acc.u, io); }
  // Tout effacer pour Facebook (Messenger et les autres plateformes ne bougent pas)
  async function wipe(db, a) {
    a = a || ACC;
    for (const s of ['fba', 'fbn']) await core.delKeys(db, s, [core.prefix(a)]);
    await core.delKeys(db, 'kv', ['fbagg|' + a, 'fbcorpus|' + a, 'fbaggv|' + a, 'fbads|' + a]);
    await core.delKeys(db, 'fbacc', [a]);
  }
  async function task(d, io) {
    const db = await core.openDB();
    try {
      if (d.op === 'aggregate') { await aggregateAll(db, io); return { ok: true }; }
      if (d.op === 'wipe') { await wipe(db, d.a); return { ok: true }; }
      throw new Error($t('opération inconnue'));
    } finally { db.close(); }
  }

  /* ---------- Pour l'interface ---------- */
  async function load(db) {
    const acc = await core.getOne(db, 'fbacc', ACC);
    if (!acc) return null;
    const agg = (await core.kvGet(db, 'fbagg|' + ACC)) || null;
    if (agg) core.bare(agg.P);
    return { acc, agg };
  }
  const loadCorpus = db => core.kvGet(db, 'fbcorpus|' + ACC);
  async function stale(db) { if (!(await core.getOne(db, 'fbacc', ACC))) return false; return ((await core.kvGet(db, 'fbaggv|' + ACC)) || 0) < AGG_V; }
  // Socle commun pour croiser les plateformes (voir engine.js) : activité par mois et par jour, et les vraies personnes
  function activity(agg) { const C = agg && agg.clock; return { unit: 'actions', months: Object.assign({}, (C && C.months) || {}), days: Object.assign({}, (C && C.days) || {}) }; }
  function people(agg) { return Object.values((agg && agg.P) || {}).map(p => ({ id: p.id, name: p.name, n: p.n, first: p.first || p.fr || 0, last: p.last })).sort((x, y) => y.n - x.n); }
  // Bilan en image (5.2.1, voir engine.js) : des nombres et des dates, jamais un nom ni un mot
  function cardRows(agg) {
    const A = agg || {}, L = [], add = (k, one, many, o) => { if (o && o.n) L.push({ k, one, many, months: o.months || {}, first: o.first, last: o.last }); };
    add('react', $k('réaction donnée'), $k('réactions données'), A.react);
    add('comments', $k('commentaire'), $k('commentaires'), A.comments);
    add('posts', $k('publication'), $k('publications'), A.posts);
    add('searches', $k('recherche'), $k('recherches'), A.searches);
    return L;
  }

  return {
    id: 'facebook', label: 'Facebook', short: 'Facebook', family: 'meta', VERSION, AGG_V, ACC, stores: STORES,
    rebuiltKv: /^(fbagg|fbcorpus)\|/, aggvKv: /^fbaggv\|/, accStore: 'fbacc', vol: { fba: [$k('réaction, publication ou autre activité'), $k('réactions, publications et autres activités')] }, wants, detect, importArchives, aggregateAll, task,
    api: {
      VERSION, AGG_V, ACC, REACT_FR, TYPE_FR, MARKET_FR, eventFr, detect, wants, fileKind, target, wallOf, codeOf, tmOf, newRead, wantFor, takeItems, takeEnd, union, convert, dateFromName, userHash,
      buildAgg, buildCorpus, chrono, timeline, isEmpty, load, loadCorpus, stale, activity, people, cardRows, dkOf, ymOf, NO_FILE, OTHER,
    },
  };
}
// Inscription du module (lu par l'interface, qui le passe au moteur et au fil d'arrière-plan)
if (typeof self !== 'undefined') (self.MIROIR_MODULES = self.MIROIR_MODULES || []).push(facebookEngine);
