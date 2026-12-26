/* Miroir — interface (V3 : lecteur fiable, rapport de lecture, liaison des conversations, historique, comparaison, bilan annuel, étiquettes, verrouillage, mode avancé ;
 * 5.0 : plusieurs plateformes. Instagram vit ici ; chaque autre plateforme apporte son module moteur (yt-engine.js, snap-engine.js) et son interface
 * (yt-app.js, snap-app.js), branchés au lancement : sélecteur de plateforme en haut, 4 onglets en bas au vocabulaire de la plateforme active.
 * 5.1 : Snapchat. 5.2 : TikTok (tt-engine.js, tt-app.js), export JSON seulement. 5.2.2 : alerte de format, constats, partage et QR code (qr.js).
 * 5.2.3 : garde-fous contre les fichiers piégés, rapport de structure anonyme, parties manquantes, clins d'œil (eggs.js, secrets.js).
 * 5.3 : Facebook (fb-engine.js, fb-app.js) et Messenger (ms-engine.js, ms-app.js), lus ensemble ou séparément dans le ZIP de Meta.
 * 5.3.1 : thème clair ou automatique (theme.js, jetons de style.css), dépôt de fichiers sur ordinateur, nouveaux clins d'œil.
 * 5.4.0 : cartes « Bento », teinte par plateforme, pièces communes (kit.js), changement rapide de plateforme au glisser-relâcher.
 * 5.4.1 : images à partager en deux formats (cards.js), chasse aux secrets (secrets.js), aperçu avant restauration, archives abîmées dites en clair.
 * 5.5 : Netflix (nf-engine.js, nf-app.js), profils choisis avant l'import.
 * 5.7 : WhatsApp (wa-engine.js, wa-app.js), « Qui es-tu ? » avant l'import, discussions reçues par le partage d'Android (sw.js).) */
(() => {
  'use strict';
  const APP_VERSION = '5.7.0';
  // Modules de plateforme chargés par la page (moteur) : passés au moteur ici et au fil d'arrière-plan à chaque tâche
  const MODS = (typeof self !== 'undefined' && self.MIROIR_MODULES) || [];
  const E = engineMain(MODS);
  const THEME = self.miroirTheme || null; // thème : sans ce fichier, l'appli reste sombre
  // 5.6 : français ou anglais (i18n.js, en.js). $t traduit un texte écrit ici, $x un texte arrivé tout fait du moteur ou de la base
  const LG = self.miroirLangue, { $t, $x, $k, word } = LG;
  const LX = self.miroirMots; // lexique hors ligne (lexique.js) : centres d'intérêt et codes que les archives donnent en anglais
  // Dictionnaires sans prototype pour tout ce qui est rangé par pseudo ou par clé venue des archives (« constructor » est un pseudo
  // possible). Définis ici, pas pris au moteur : la page doit démarrer même face à un moteur d'une autre version, pour se réparer.
  const dict = () => Object.create(null);
  const bare = o => (o && typeof o === 'object' && !Array.isArray(o) ? Object.setPrototypeOf(o, null) : o);

  /* ================= Outils ================= */
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const n = x => LG.n(x);
  const DF = LG.date({ day: 'numeric', month: 'short', year: 'numeric' });
  const DTF = LG.date({ day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  const DAYF = LG.date({ weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const MF = LG.date({ month: 'long', year: 'numeric' });
  const MSF = LG.date({ month: 'short', year: 'numeric' });
  // Une date impossible (fichier abîmé) s'écrit « date inconnue » : sans ce garde-fou, elle faisait échouer tout l'écran
  const dfmt = (F, d, no) => (d && !isNaN(d) ? F.format(d) : no);
  const fd = ts => dfmt(DF, ts && new Date(ts * 1000), $t('date inconnue'));
  const fdt = ts => dfmt(DTF, ts && new Date(ts * 1000), $t('date inconnue'));
  const fday = s => dfmt(DF, s && new Date(s + 'T12:00:00'), '—');
  // Nombre posé dans un attribut : toujours un nombre, quoi que contienne la base
  const num = x => +x || 0;
  // Lien venu d'une archive : seulement https vers Instagram (jamais « javascript: » ni un site déguisé en publication)
  const igLink = h => { try { const u = new URL(String(h)); return /^https?:$/.test(u.protocol) && /(^|\.)instagram\.com$/i.test(u.hostname) && !u.username ? 'https://' + u.host + u.pathname + u.search : ''; } catch (_) { return ''; } };
  const pl = (k, one, many) => n(k) + ' ' + word(k, one, many); // les deux formes sont des clés de traduction, comme dans $t
  // Grand chiffre de l'accueil : taille réduite pour les très grands nombres, qui ne dépassent jamais de l'écran
  let bigShown = null; // grand chiffre de l'accueil affiché (clin d'œil des comptes ronds)
  function bigNum(x) {
    bigShown = x;
    const t = n(x), len = t.replace(/\s/g, '').length;
    return `<div class="big${len >= 9 ? ' l9' : len >= 7 ? ' l7' : ''}">${esc(t)}</div>`;
  }
  function size(b) {
    const u = LG.fr() ? ['o', 'Ko', 'Mo', 'Go', 'To'] : ['B', 'KB', 'MB', 'GB', 'TB'];
    let i = 0;
    while (b >= 1000 && i < 4) { b /= 1000; i++; }
    return (i ? LG.n(b, { maximumFractionDigits: b < 10 ? 1 : 0 }) : Math.round(b)) + ' ' + u[i];
  }
  function hue(s) { let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return Math.abs(h) % 12; }
  const avatar = (u, lg) => `<span class="av h${hue(String(u))}${lg ? ' lg' : ''}" aria-hidden="true">${esc(miroirKit.initials(u))}</span>`;
  const igUrl = u => 'https://www.instagram.com/' + encodeURIComponent(u) + '/';
  const lg2 = x => Math.log2(1 + (x || 0));
  function bigrams(s) { const b = new Map(); for (let i = 0; i < s.length - 1; i++) { const g = s.slice(i, i + 2); b.set(g, (b.get(g) || 0) + 1); } return b; }
  function dice(a, b) {
    if (!a || !b) return 0;
    if (a === b) return 1;
    if (a.length < 2 || b.length < 2) return 0;
    const A = bigrams(a), B = bigrams(b);
    let inter = 0;
    for (const [g, c] of A) inter += Math.min(c, B.get(g) || 0);
    return (2 * inter) / (a.length - 1 + b.length - 1);
  }
  // Largeurs posées en JavaScript : la politique de sécurité interdit les attributs style dans le HTML
  const applyWidths = root => {
    $$('[data-w]', root).forEach(e => { e.style.width = Math.max(0, Math.min(100, +e.dataset.w)) + '%'; });
    $$('[data-grow]', root).forEach(e => { e.style.flexGrow = String(+e.dataset.grow || 0); });
    $$('[data-gl]', root).forEach(e => { e.style.left = Math.max(0, Math.min(100, +e.dataset.gl)) + '%'; });
  };
  const vibrate = ms => { try { navigator.vibrate && navigator.vibrate(ms); } catch (_) { /* ignoré */ } };
  const inPreview = window.top !== window;
  // Site de présentation : signature du bilan en image, lien et QR code de partage (à changer ici si le site déménage)
  const CARD_SITE = 'keko47.github.io/miroir/site/', SITE_URL = 'https://' + CARD_SITE;
  // Un emoji d'un seul caractère s'affiche parfois en noir et blanc : on force la version couleur
  const emoShow = e => ([...e].length === 1 ? e + '\uFE0F' : e);
  const ICON = {
    close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg>',
    search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',
    trash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>',
    copy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/></svg>',
    sort: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 4v16M3 16l4 4 4-4M17 20V4M13 8l4-4 4 4"/></svg>',
    upload: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 15V3m0 0L7.5 7.5M12 3l4.5 4.5"/><path d="M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3"/></svg>',
    save: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12m0 0-4.5-4.5M12 15l4.5-4.5"/><path d="M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3"/></svg>',
    share: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 15V3m0 0L7.5 7.5M12 3l4.5 4.5"/><path d="M5 12v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/></svg>',
  };

  /* ================= État ================= */
  const S = {
    db: null, accounts: [], A: {}, sel: null, view: 'accueil',
    rel: { cat: 'notBack', sort: 'recent', q: '', tag: 'all' },
    act: { tab: 'msg', kind: 'all', words: 'mine', emo: 'mine', q: '', sconv: '', syear: '', swho: 'all', clock: 'all' },
    ui: {},
    // Rangés par pseudo ou par clé venue des archives : dictionnaires sans prototype
    links: new Map(), linkRev: 0, adv: dict(), tags: new Map(), inv: dict(), corpus: dict(), vocab: dict(), busy: null, lastImport: null, lastBackup: null,
    dir: new Map(), dirInfo: { size: 0, homonyms: 0, styled: 0, own: [] }, dirInBackup: false,
    installEvt: null, waiting: null, updating: false, scoreCache: null, prof: dict(), pk: null, back: 'accueil',
    labels: { defs: [], by: {}, next: 1 }, lock: null, locked: false, hiddenAt: 0, pickUntil: 0, actCache: dict(),
    // 5.0 : plateforme affichée et données des modules (YouTube…), chargées par leur interface
    plat: null, P: {},
    booting: true, // 5.3.1 : jusqu'au premier affichage
  };
  let K = null; // pièces communes (kit.js), créées avec les interfaces des modules
  let CARDS = null; // images à partager (cards.js)
  let SEC = null; // les 42 secrets (secrets.js, eggs.js) : l'appli marche pareil sans eux
  // Interfaces des modules de plateforme (yt-app.js…), créées au lancement avec la boîte à outils commune
  const UIS = {};
  const PLAT_ORDER = ['instagram', 'youtube', 'snapchat', 'tiktok', 'facebook', 'messenger', 'whatsapp', 'netflix'];
  // Plateformes qui ont des données sur ce téléphone, dans l'ordre d'affichage
  const platsWithData = () => PLAT_ORDER.filter(p => (p === 'instagram' ? S.accounts.length > 0 : !!(UIS[p] && UIS[p].hasData())));
  const curUI = () => (S.plat && S.plat !== 'instagram' ? UIS[S.plat] || null : null);
  const main = $('#main');
  const byDate = (a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : b.at - a.at);

  async function loadAll() {
    const db = S.db;
    S.accounts = (await E.getAll(db, 'accounts')).sort((a, b) => (a.priv === b.priv ? a.u.localeCompare(b.u) : a.priv ? 1 : -1));
    const snaps = await E.getAll(db, 'snaps');
    const imports = (await E.getAll(db, 'imports')).filter(i => i.complete);
    S.links = new Map((await E.getAll(db, 'links')).map(l => [l.k, l]));
    S.linkRev++;
    await loadDir();
    S.tags = new Map((await E.getAll(db, 'tags')).map(t => [t.k, t.tag]));
    S.lastBackup = await E.kvGet(db, 'lastBackup');
    S.labels = Object.assign({ defs: [], by: {}, next: 1 }, (await E.kvGet(db, 'labels')) || {});
    bare(S.labels.by);
    S.ui = (await E.kvGet(db, 'ui')) || {};
    applyDiscreet();
    S.actCache = dict();
    S.A = dict();
    S.corpus = dict();
    S.vocab = dict();
    S.prof = dict();
    for (const a of S.accounts) {
      const sn = snaps.filter(s => s.acc === a.u).sort(byDate);
      const relSnap = sn[0] || null, prevSnap = sn[1] || null;
      const rels = dict();
      if (relSnap) for (const r of await E.getAll(db, 'rels', E.snapRange(relSnap.id))) (rels[r.c] || (rels[r.c] = new Map())).set(r.u, r.ts);
      let prevF = null;
      if (prevSnap) {
        prevF = new Map();
        for (const r of await E.getAll(db, 'rels', IDBKeyRange.bound([prevSnap.id, 'followers'], [prevSnap.id, 'followers', []]))) prevF.set(r.u, r.ts);
      }
      const convs = await E.getAll(db, 'convs', E.prefix(a.u));
      const agg = (await E.kvGet(db, 'agg|' + a.u)) || null;
      if (agg) { bare(agg.people); bare(agg.ev); }
      S.A[a.u] = { a, snaps: sn, relSnap, prevSnap, prevF, rels, convs, agg, people: (agg && agg.people) || dict(), imports: imports.filter(i => i.acc === a.u).sort(byDate), advs: await advSet(a.u) };
      derive(S.A[a.u]);
    }
    if (!S.accounts.length) S.sel = null;
    else if (S.sel !== 'all' && !S.A[S.sel]) S.sel = S.accounts.length > 1 ? 'all' : S.accounts[0].u;
    S.scoreCache = null;
    // Modules de plateforme : chacun recharge ses propres données
    for (const ui of Object.values(UIS)) { try { await ui.load(); } catch (e) { console.warn('Chargement du module', ui.id, e); } }
    // Plateforme affichée : celle choisie la dernière fois si elle a des données, sinon la première qui en a
    const avail = platsWithData();
    const want = S.plat || S.ui.plat || (await E.kvGet(db, 'platform'));
    S.plat = avail.includes(want) ? want : avail[0] || 'instagram';
  }
  // v : l'onglet d'arrivée
  async function setPlat(p, v) {
    if (S.plat !== p) { S.plat = p; S.ui.plat = p; S.an = null; main.scrollTop = 0; }
    go(v);
    try { await E.kvSet(S.db, 'ui', S.ui); } catch (_) { /* ignoré */ }
  }
  async function loadDir() {
    const dir = await E.getAll(S.db, 'dir');
    S.dir = new Map(dir.map(d => [d.k, d.n]));
    const byName = new Map();
    for (const d of dir) { const k = E.nameExact(d.n); byName.set(k, (byName.get(k) || 0) + 1); }
    const own = new Set(S.accounts.map(a => a.u));
    S.dirInfo = {
      size: dir.length, homonyms: [...byName.values()].filter(v => v > 1).reduce((t, v) => t + v, 0),
      styled: dir.filter(d => d.n.normalize('NFKC') !== d.n.normalize('NFC') || /[\u1D00-\u1D2B\u0262\u029C\u026A\u029F\u0274\u0280\u028F\uA730\uA731]/u.test(d.n)).length,
      own: dir.filter(d => own.has(d.k)).map(d => d.k),
    };
    S.dirInBackup = !!(await E.kvGet(S.db, 'dirInBackup'));
  }
  // Lien d'une conversation : manuel d'abord, puis le calcul du moteur. Un lien « probable » n'est qu'une suggestion :
  // il ne compte nulle part (proximité, fiche personne) tant qu'il n'est pas confirmé.
  function linkOf(acc, c) {
    const L = S.links.get(acc + '|' + c.c);
    if (L && typeof L.u === 'string') return { u: L.u || null, conf: L.u ? 'manuel' : 'aucun', sug: null };
    if (c.group) return { u: null, conf: 'groupe', sug: null };
    if (c.st === 'supprime') return { u: null, conf: 'supprime', sug: null };
    if (c.conf === 'sur' || c.conf === 'moi' || c.conf === 'dossier') return { u: c.au, conf: c.conf === 'dossier' ? 'sur' : c.conf, sug: null };
    if (c.conf === 'probable' || c.conf === 'nom') return { u: null, conf: 'probable', sug: c.au || null };
    if (c.conf === 'ambigu') return { u: null, conf: 'ambigu', sug: null };
    return { u: null, conf: null, sug: null };
  }
  function derive(x) {
    x.F = x.rels.followers || new Map();
    x.G = x.rels.following || new Map();
    x.self = new Set(x.a.selfNames || []);
    x.byUser = new Map();
    for (const c of x.convs) {
      const l = linkOf(x.a.u, c);
      c._u = l.u; c._conf = l.conf; c._sug = l.sug;
      if (l.u && !c.group) { if (!x.byUser.has(l.u)) x.byUser.set(l.u, []); x.byUser.get(l.u).push(c); }
    }
  }
  const scope = () => (S.sel === 'all' ? S.accounts.map(a => S.A[a.u]) : S.sel ? [S.A[S.sel]] : []);
  const accLabel = acc => { const a = S.A[acc] && S.A[acc].a; return a ? $t(a.label) || '@' + a.u : '@' + acc; }; // « Public » ou « Privé » en base, traduit ici
  const ownNames = () => new Set(S.accounts.map(a => a.u));
  // Tes propres noms et pseudos, toutes plateformes (secret « Narcisse » : comparés à ce que tu tapes, jamais affichés)
  const ownSelf = () => [...S.accounts.flatMap(a => [a.u, a.name, ...(a.selfNames || [])]), ...Object.values(UIS).flatMap(u => (u.me && u.hasData() ? u.me() : []))].filter(Boolean);
  const multi = () => S.accounts.length > 1 && S.sel === 'all';

  /* ================= Relations ================= */
  const CATS = LG.keep(() => [
    ['notBack', $t('Pas en retour'), $t('Tu le suis depuis')],
    ['fans', $t('Tu ne les suis pas'), $t('Te suit depuis')],
    ['mutual', $t('Mutuels'), $t('Mutuel · te suit depuis')],
    ['followers', $t('Abonnés'), $t('Te suit depuis')],
    ['following', $t('Abonnements'), $t('Suivi depuis')],
    ['nouveaux', $t('Nouveaux'), $t('Abonné depuis')],
    ['partis', $t('Partis'), ''],
    ['req_sent', $t('Demandes envoyées'), $t('Demande envoyée le')],
    ['req_received', $t('Demandes reçues'), $t('Demande reçue le')],
    ['close', $t('Amis proches'), $t('Ami proche depuis')],
    ['hide_story', $t('Stories masquées'), $t('Stories masquées depuis')],
    ['restricted', $t('Restreints'), $t('Restreint le')],
    ['blocked', $t('Bloqués'), $t('Bloqué le')],
    ['unfollowed', $t('Désabonnés récemment'), $t('Désabonné le')],
    ['favorites', $t('Favoris'), $t('Favori depuis')],
    ['req_recent', $t('Demandes récentes'), $t('Demande le')],
    ['dismissed', $t('Suggestions retirées'), $t('Retirée le')],
  ]);
  function catItems(x, cat) {
    const F = x.F, G = x.G, out = [];
    const from = (m, keep) => { if (m) for (const [u, ts] of m) if (!keep || keep(u)) out.push({ u, ts }); };
    switch (cat) {
      case 'notBack': from(G, u => !F.has(u)); break;
      case 'fans': from(F, u => !G.has(u)); break;
      case 'mutual': from(F, u => G.has(u)); break;
      case 'followers': from(F); break;
      case 'following': from(G); break;
      case 'nouveaux': if (x.prevF) from(F, u => !x.prevF.has(u)); break;
      case 'partis': if (x.prevF) from(x.prevF, u => !F.has(u)); break;
      default: from(x.rels[cat]);
    }
    return out;
  }
  function unionItems(cat) {
    const m = new Map();
    for (const x of scope()) for (const it of catItems(x, cat)) {
      const e = m.get(it.u);
      if (e) { e.accs.push(x.a.u); if (it.ts > e.ts) e.ts = it.ts; } else m.set(it.u, { u: it.u, ts: it.ts, accs: [x.a.u] });
    }
    return [...m.values()];
  }
  const catAvailable = cat => scope().some(x => (cat === 'nouveaux' || cat === 'partis') ? !!x.prevF : ['notBack', 'fans', 'mutual', 'followers', 'following'].includes(cat) || (x.rels[cat] && x.rels[cat].size));

  /* ================= Score de proximité ================= */
  function scores(forAll) {
    const sc = forAll ? S.accounts.map(a => S.A[a.u]) : scope();
    const key = (forAll ? 'ALL' : S.sel) + '|' + S.linkRev;
    if (!forAll && S.scoreCache && S.scoreCache.key === key) return S.scoreCache.list;
    const list = scoresOf(sc);
    if (!forAll) S.scoreCache = { key, list };
    return list;
  }
  function scoresOf(sc) {
    const M = new Map(), own = ownNames();
    const get = u => { let s = M.get(u); if (!s) { s = { u, like: 0, comment: 0, story: 0, saved: 0, view: 0, msgs: 0, last: 0, mutual: false }; M.set(u, s); } return s; };
    for (const x of sc) {
      for (const [u, p] of Object.entries(x.people)) {
        if (own.has(u)) continue;
        const s = get(u);
        s.like += p.like + p.like_c; s.comment += p.comment; s.story += p.story + p.story_like; s.saved += p.saved; s.view += p.view;
        if (p.last > s.last) s.last = p.last;
      }
      for (const [u, cs] of x.byUser) {
        if (own.has(u)) continue;
        const s = get(u);
        for (const c of cs) { s.msgs += c.n || 0; if (c.last > s.last) s.last = c.last; }
      }
      for (const s of M.values()) if (x.F.has(s.u) && x.G.has(s.u)) s.mutual = true;
    }
    const now = Date.now() / 1000, list = [];
    for (const s of M.values()) {
      const raw = 10 * lg2(s.like) + 16 * lg2(s.comment) + 12 * lg2(s.story) + 5 * lg2(s.saved) + 3 * lg2(s.view) + 18 * lg2(s.msgs) + (s.mutual ? 4 : 0);
      const age = s.last ? (now - s.last) / 86400 : null;
      s.raw = raw * (age == null ? 0.6 : age <= 183 ? 1 : age <= 365 ? 0.85 : age <= 730 ? 0.65 : 0.45);
      if (s.raw > 0) list.push(s);
    }
    const max = Math.max(1, ...list.map(s => s.raw));
    for (const s of list) s.score = Math.round((100 * s.raw) / max);
    list.sort((a, b) => b.raw - a.raw);
    return list;
  }
  function scoreLine(s) {
    const parts = [];
    if (s.msgs) parts.push(pl(s.msgs, 'message', 'messages'));
    if (s.like) parts.push(pl(s.like, 'like', 'likes'));
    if (s.comment) parts.push(pl(s.comment, 'commentaire', 'commentaires'));
    if (s.story) parts.push(pl(s.story, 'réaction story', 'réactions stories'));
    if (s.saved) parts.push(pl(s.saved, 'enregistrement', 'enregistrements'));
    if (!parts.length && s.view) parts.push(pl(s.view, 'publication vue', 'publications vues'));
    return parts.join(' · ');
  }

  /* ================= Navigation ================= */
  function renderSwitch() {
    const sw = $('#switch');
    const ui = curUI();
    // Filtre rapide propre à la plateforme : comptes Public / Privé / Les deux (Instagram), Les deux / Vidéo / Musique (YouTube), profils (Netflix)
    sw.classList.remove('many');
    if (ui) {
      const opts = ui.switchOpts();
      if (!opts || !opts.length) { sw.classList.add('hidden'); return; }
      sw.classList.remove('hidden');
      sw.setAttribute('aria-label', ui.switchLabel || $t('Filtre'));
      // [valeur, libellé, choisi, vrai si le libellé est un nom à flouter] ; au-delà de trois choix, la rangée défile de côté
      sw.innerHTML = opts.map(([v, l, on, pii]) => `<button role="tab" data-pf="${esc(v)}" class="${on ? 'on' : ''}" aria-selected="${!!on}">${pii ? `<span class="pii">${esc(l)}</span>` : esc(l)}</button>`).join('');
      sw.classList.toggle('many', opts.length > 3);
      const on = $('.on', sw);
      if (on && opts.length > 3) sw.scrollLeft = on.offsetLeft - (sw.clientWidth - on.offsetWidth) / 2;
      return;
    }
    sw.setAttribute('aria-label', $t('Compte affiché'));
    if (!S.accounts.length) { sw.classList.add('hidden'); return; }
    sw.classList.remove('hidden');
    const opts = S.accounts.map(a => [a.u, accLabel(a.u)]);
    if (S.accounts.length > 1) opts.push(['all', $t('Les deux')]);
    sw.innerHTML = opts.map(([v, l]) => `<button role="tab" data-acc="${esc(v)}" class="${S.sel === v ? 'on' : ''}" aria-selected="${S.sel === v}">${esc(l)}</button>`).join('');
  }
  /* ---------- Plateformes : sélecteur en haut, onglets du bas au vocabulaire de la plateforme ---------- */
  const PLAT_ICON = {
    instagram: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="3.5" width="17" height="17" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.2" cy="6.8" r=".6" fill="currentColor"/></svg>',
    youtube: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><rect x="2.5" y="5.5" width="19" height="13" rx="4"/><path d="M10 9.2v5.6l4.8-2.8z" fill="currentColor"/></svg>',
    snapchat: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M12 3.5c3 0 4.8 2.2 4.8 5v2.2l2.2-.6-.6 1.6-1.9.8c.5 1.6 1.9 2.8 3.5 3.3-.6.8-1.9 1-2.9 1.1l-.4 1.3c-1.2-.2-2.4.1-3.4.8-.6.4-1.1.6-1.3.6s-.7-.2-1.3-.6c-1-.7-2.2-1-3.4-.8l-.4-1.3c-1-.1-2.3-.3-2.9-1.1 1.6-.5 3-1.7 3.5-3.3l-1.9-.8-.6-1.6 2.2.6V8.5c0-2.8 1.8-5 4.8-5z"/></svg>',
    tiktok: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 3v11.5a3.5 3.5 0 1 1-3.5-3.5"/><path d="M14 3c.4 2.7 2.3 4.6 5 5"/></svg>',
    facebook: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8.5"/><path d="M12.2 20.4v-9.2c0-1.9 1-2.9 3-2.9M9.5 13h5"/></svg>',
    messenger: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3.5c5 0 8.7 3.5 8.7 8s-3.7 8-8.7 8c-.9 0-1.8-.1-2.6-.4L6 20.8v-3.3c-1.7-1.5-2.7-3.6-2.7-6 0-4.5 3.7-8 8.7-8z"/><path d="m7.8 13.2 2.7-2.8 3 2 2.7-2.7"/></svg>',
    whatsapp: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6.5 4.2h11a3.2 3.2 0 0 1 3.2 3.2v5.7a3.2 3.2 0 0 1-3.2 3.2h-6L6.6 20v-3.7h-.1a3.2 3.2 0 0 1-3.2-3.2V7.4a3.2 3.2 0 0 1 3.2-3.2z"/><path d="m7.3 10.6 2.1 2.1 4-4.6M12.6 12.7l4-4.6"/></svg>',
    netflix: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M7.5 20V4l9 16V4"/></svg>',
  };
  const PLAT_NAME = { instagram: 'Instagram', youtube: 'YouTube', snapchat: 'Snapchat', tiktok: 'TikTok', facebook: 'Facebook', messenger: 'Messenger', whatsapp: 'WhatsApp', netflix: 'Netflix' };
  const NAV_IG = LG.keep(() => ({ accueil: $t('Accueil'), relations: $t('Relations'), activite: $t('Activité'), anecdotes: $t('Anecdotes') }));
  const NAV_IG_IC = {};
  // Icône, nom et teinte de la pastille : la plateforme affichée ou, pendant le geste, celle que tu vises
  function pillFace(id) {
    const b = $('#btn-plat');
    b.className = `plat-pill pl p-${id}${b.classList.contains('hidden') ? ' hidden' : ''}`;
    b.innerHTML = `<span class="pi">${PLAT_ICON[id] || ''}</span><span>${esc(PLAT_NAME[id] || id)}</span><svg class="chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m7 10 5 5 5-5"/></svg>`;
  }
  function renderPlat() {
    const b = $('#btn-plat'), avail = platsWithData();
    if (!b) return;
    // Discret : visible dès que deux plateformes ont des données (sinon : Réglages › Plateformes)
    const show = avail.length > 1 && S.view !== 'reglages';
    b.classList.toggle('hidden', !show);
    if (show) { pillFace(S.plat); b.setAttribute('aria-label', $t`Plateforme affichée : ${PLAT_NAME[S.plat] || S.plat}. Changer de plateforme`); }
    const sb = $('#btn-search');
    if (sb) sb.setAttribute('aria-label', curUI() ? $t('Rechercher dans ton historique') : $t('Chercher une personne'));
    // Onglets du bas : mêmes 4 places, libellés et icônes de la plateforme active
    const ui = curUI(), nav = (ui && ui.nav) || null;
    $$('#nav button').forEach(btn => {
      const v = btn.dataset.v, lab = nav && nav[v] ? nav[v][0] : NAV_IG[v], ic = (nav && nav[v] && nav[v][1]) || NAV_IG_IC[v];
      const t = btn.querySelector('.lab');
      if (t && t.textContent !== lab) t.textContent = lab;
      const s = btn.querySelector('.ic');
      if (s && ic && s.dataset.p !== (S.plat || '')) { s.innerHTML = ic; s.dataset.p = S.plat || ''; }
    });
  }
  function platSheet() {
    const sh = sheet($t('Plateformes'));
    const avail = platsWithData(), list = E.platforms();
    sh.body.innerHTML = `${avail.length > 1 ? `<p class="faint" id="tip-geste">${$t`<b>Plus rapide</b> : reste appuyé sur ce sélecteur ou sur l'onglet Accueil, glisse jusqu'à une plateforme, relâche.`}</p>` : `<p class="faint">${$t`Chaque plateforme a ses propres onglets. Tes données restent séparées et sur ce téléphone.`}</p>`}<div class="plist">${PLAT_ORDER.map(id => {
      const p = list.find(q => q.id === id);
      if (!p) return '';
      const has = avail.includes(id), on = S.plat === id;
      const sub = id === 'instagram' ? (has ? pl(S.accounts.length, 'compte', 'comptes') : $t('Pas encore importé')) : !p.ready ? $t`Arrive avec Miroir ${esc(p.soon || '')}` : UIS[id] ? UIS[id].summary() : $t('Module absent');
      return `<button class="prow plat-row${on ? ' on' : ''}" data-plat="${id}"${!p.ready ? ' disabled' : ''}><span class="pav">${PLAT_ICON[id] || ''}</span><div class="main"><div class="t">${esc(p.label)}</div><div class="s">${sub}</div></div><span class="end">${on ? `<span class="badge acc">${$t`Affichée`}</span>` : has ? $t('Ouvrir ›') : p.ready ? $t('Importer ›') : ''}</span></button>`;
    }).join('')}</div><div class="actions"><button class="btn sm pri" data-act="pick">${ICON.upload}${$t`Ajouter une plateforme`}</button></div>`;
    sh.body.addEventListener('click', e => {
      const r = e.target.closest('[data-plat]');
      if (!r || r.disabled) return;
      const id = r.dataset.plat;
      sh.close();
      if (!avail.includes(id)) pickFile('#file'); else if (id !== S.plat) setPlat(id, sameTab(id));
    });
  }
  /* Changer de plateforme sans se perdre : les quatre places du bas ne portent pas la même chose partout (Activité est la 2e sur TikTok,
   * la 3e sur Instagram). On arrive sur l'onglet de même sens s'il existe, sinon sur l'accueil. */
  const SENS_IG = { gens: 'relations', activite: 'activite', anecdotes: 'anecdotes' };
  const sensOf = id => (id === 'instagram' ? SENS_IG : (UIS[id] && UIS[id].sens) || {});
  function sameTab(to) {
    const f = sensOf(S.plat), k = Object.keys(f).find(q => f[q] === S.view);
    return (k && sensOf(to)[k]) || 'accueil';
  }
  // Le raccourci (geste.js) : depuis la pastille vers le bas, depuis l'onglet Accueil vers le haut. Seulement les plateformes qui ont des données
  function quickPick() {
    const pill = $('#btn-plat'), home = $('#nav button[data-v="accueil"]');
    miroirGeste({
      origins: [[pill, 1, 'pastille'], [home, -1, 'accueil']], vibrate,
      ready: () => !S.locked && !S.booting && !document.body.classList.contains('roll') && !$('.sheet.on, .modal-wrap, #sas, #guide'),
      items: () => { const av = platsWithData(); return PLAT_ORDER.filter(id => av.includes(id)).map(id => ({ id, name: esc(PLAT_NAME[id]), icon: PLAT_ICON[id], on: id === S.plat })); },
      show: id => { renderPlat(); if (id) pillFace(id); pill.classList.toggle('aim', !!id); },
      out: (path, k) => { if (SEC) SEC.ride(path, k); },
      choose: (id, from) => { if (from === 'accueil') setPlat(id, 'accueil'); else if (id !== S.plat) setPlat(id, sameTab(id)); },
    });
  }
  // Anciennes destinations : « Données » vit dans Activité (Ce qu'Instagram sait), « Imports » dans les Réglages
  const VIEW_ALIAS = { donnees: 'activite', imports: 'reglages' };
  function go(v) {
    if (v === 'donnees') S.act.tab = 'sait';
    v = VIEW_ALIAS[v] || v;
    if (v === 'reglages' && S.view !== 'reglages') S.back = S.view;
    if (S.view !== v) main.scrollTop = 0;
    S.view = v;
    $$('#nav button').forEach(b => b.classList.toggle('on', b.dataset.v === v));
    render();
  }
  function render() {
    bigShown = null;
    if (SEC) SEC.day();
    const done = renderView();
    shellCheck();
    return done;
  }
  // 5.1.2 : barre du bas toujours là. Après une mise à jour, une migration, un recalcul ou un redémarrage, rien ne doit la
  // laisser cachée (classe restée en place) ni hors de l'écran (page plus haute que l'écran visible, vu sur Android quand
  // la hauteur « 100dvh » restait périmée) : sinon la hauteur réelle est mesurée et la page s'y cale.
  function shellCheck() {
    const nav = $('#nav');
    if (!nav) return;
    nav.classList.remove('hidden');
    nav.removeAttribute('hidden');
    if (!S.locked) document.body.classList.remove('locked');
    $$('#nav button').forEach(b => b.classList.toggle('on', b.dataset.v === S.view));
    const vh = Math.round(window.innerHeight || 0);
    if (!vh) return;
    const root = document.documentElement, body = document.body;
    if (body.classList.contains('fixh')) { root.style.setProperty('--app-h', vh + 'px'); return; }
    if (nav.getBoundingClientRect().bottom > vh + 1) { root.style.setProperty('--app-h', vh + 'px'); body.classList.add('fixh'); }
  }
  function watchShell() {
    let q = 0;
    const later = () => { if (!q) q = requestAnimationFrame(() => { q = 0; shellCheck(); }); };
    window.addEventListener('resize', later);
    window.addEventListener('orientationchange', later);
    window.addEventListener('pageshow', later);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) later(); });
    if (window.visualViewport) window.visualViewport.addEventListener('resize', later);
  }
  function renderView() {
    renderSwitch();
    const ui = curUI();
    if (!ui) $('#switch').classList.toggle('hidden', !S.accounts.length || S.view === 'reglages');
    else if (S.view === 'reglages') $('#switch').classList.add('hidden');
    renderPlat();
    document.body.dataset.plat = S.plat || 'instagram';
    document.body.classList.toggle('reg', S.view === 'reglages'); // les Réglages gardent le violet de Miroir
    if (S.view !== 'relations') S.vl = null;
    if (S.view === 'reglages') return viewSettings();
    if (ui) return ui.view(S.view);
    return ({ accueil: viewHome, relations: viewRelations, activite: viewActivity, anecdotes: viewAnecdotes })[S.view]();
  }

  /* ================= Accueil ================= */
  const MIRROR_SVG = `<svg class="mirror" viewBox="0 0 340 260" aria-hidden="true">
    <defs><radialGradient id="mg" cx="50%" cy="40%" r="60%"><stop offset="0" stop-color="var(--mir1)"/><stop offset="1" stop-color="var(--bg)"/></radialGradient></defs>
    <ellipse cx="170" cy="130" rx="96" ry="122" fill="#6200ee"/><ellipse cx="170" cy="130" rx="84" ry="110" fill="url(#mg)"/>
    <g stroke="var(--mir2)" stroke-width="1.5" fill="var(--bg)"><path d="M130 92 170 128 214 104M170 128 150 176 196 170 214 104M150 176 120 140 130 92M196 170 222 146"/></g>
    <g fill="var(--acc2)"><circle cx="170" cy="128" r="9"/><circle cx="130" cy="92" r="6"/><circle cx="214" cy="104" r="7"/><circle cx="150" cy="176" r="5"/><circle cx="196" cy="170" r="6"/><circle cx="120" cy="140" r="4"/><circle cx="222" cy="146" r="4"/></g>
    <path d="M110 150c2-34 16-62 40-78" stroke="var(--mir3)" stroke-width="5" stroke-linecap="round" fill="none" opacity=".5"/>
  </svg>`;
  // Rappel de sauvegarde, sur une ligne, sous la carte d'ouverture de chaque accueil ; le pourquoi est dans Réglages, là où il mène
  function backupReminder() {
    if (!platsWithData().length) return '';
    const lb = S.lastBackup, days = lb ? (Date.now() - lb.at) / 864e5 : null;
    if (days !== null && days < 90) return '';
    return `<button class="change bk" data-act="goto-backup"><span>${lb ? $t`Dernière sauvegarde il y a ${pl(Math.floor(days), 'jour', 'jours')}.` : $t('Aucune sauvegarde pour l\'instant.')}</span><b>${$t`Sauvegarder ›`}</b></button>`;
  }
  /* ---------- Constats (5.2.2) ----------
   * Phrases et seuils dans engine.js (QUIPS). Ici, seulement leur place : une par accueil et par jour, et quelques remarques
   * juste sous le chiffre qu'elles commentent. */
  const quipP = q => (q ? `<p class="quip" data-quip="${q.kind}">${esc(nbspFr(q.line))}</p>` : '');
  function homeQuip(list) {
    const t = new Date(), m = SEC && SEC.moment(bigShown); // 5.3.1 : nuit blanche, vendredi 13 ou compte rond passent devant
    if (m) return `<p class="quip home" data-quip="${m.id}">${esc(nbspFr(m.line))}</p>`;
    const q = E.dayQuip(list, Math.floor(Date.UTC(t.getFullYear(), t.getMonth(), t.getDate()) / 864e5));
    return q ? `<p class="quip home" data-quip="${q.kind}">${esc(nbspFr(`${q.fact} ${q.line}`))}</p>` : '';
  }
  // Première conversation face à la suivante, tous comptes affichés
  function topConvData(sc) {
    const L = sc.flatMap(x => x.convs.map(c => c.n || 0)).sort((p, q) => q - p);
    return { n: L[0] || 0, next: L[1] || 0, tot: sumTotals(sc).msgs || 1, sujet: $t('Ta conversation n° 1'), quoi: $t('messages'), suivant: $t('la suivante') };
  }
  const advData = sc => ({ n: new Set(sc.flatMap(x => [...x.advs])).size, abonnes: new Set(sc.flatMap(x => [...x.F.keys()])).size });
  function igQuips(sc) {
    const T = deepOf(sc);
    return [['nuit', { n: T.nightMe, tot: T.sent, quoi: $t('messages envoyés') }], ['ecrase', topConvData(sc)], ['serie', { n: T.streak ? T.streak.n : 0 }], ['rafale', { n: T.bestDay ? T.bestDay.n : 0, quoi: $t('messages') }],
      ['likes', { n: sumTotals(sc).like }], ['annonceurs', advData(sc)], ['fantomes', { n: ghostItems(sc).length }]];
  }
  function viewHome() {
    if (!S.accounts.length) {
      main.innerHTML = nbspFr(`<div class="view welcome">
        <section class="wel-hero"><div class="wel-h"><h1>${$t`Tes données, lues sur ton téléphone.`}</h1>${MIRROR_SVG}</div>
          <p>${$t`Importe l'archive officielle d'une plateforme, telle que tu l'as reçue. Tout est analysé ici, rien ne sort de l'appareil.`}</p>
          <button class="btn pri full" data-act="pick">${ICON.upload}${$t`Importer mes archives`}</button></section>
        <h2 class="wel-t">${$t`Comment obtenir mon archive ?`}</h2>
        <div class="wel-p">${PLAT_ORDER.filter(id => id === 'instagram' || UIS[id]).map(id => `<button class="tile p-${id}" data-how="${id}"><span class="pav">${PLAT_ICON[id]}</span><span class="l">${PLAT_NAME[id]}</span></button>`).join('')}</div>
        <section class="wel-c"><h2>${$t`Ensuite, trois gestes`}</h2><ol class="steps">
          <li>${$t`Télécharge le fichier reçu sans l'ouvrir : un ZIP en JSON, ou tel quel pour YouTube (Google Takeout) et Netflix.`}</li>
          <li>${$t`Appuie sur « Importer » et sélectionne toutes les parties d'un coup : la plateforme est reconnue toute seule.`}</li>
          <li>${$t`Réimporte quand tu veux : seules les nouveautés sont ajoutées.`}</li>
        </ol></section>
        <button class="change" data-act="restore"><span>${$t`Tu as déjà une sauvegarde de Miroir ?`}</span><b>${$t`Restaurer ›`}</b></button>
      </div>`);
      return;
    }
    const sc = scope(), Q = igQuips(sc);
    let h = '<div class="view">';
    if (S.sel === 'all') {
      const uni = k => new Set(sc.flatMap(x => [...x[k].keys()])).size, ok = sc.some(x => x.relSnap);
      h += K.hero(Object.assign({ plat: 'instagram', badge: sc.length === 2 ? $t('Tes deux comptes') : $t`Tes ${sc.length} comptes`, quips: Q }, ok
        ? { n: uni('F'), sub: $t('abonnés sans doublon'), per: $t`${pl(uni('G'), 'abonnement', 'abonnements')}, d'après le dernier instantané de chaque compte` } : { note: $t('Pas encore d\'instantané d\'abonnés.') }));
      h += K.tiles(sc.map(accTile));
      if (sc.length === 2) {
        const [a, b] = sc, la = accLabel(a.a.u), lb = accLabel(b.a.u);
        h += `<div class="card"><h2>${$t`Tes deux comptes comparés`}</h2><p class="faint">${$t`Appuie sur une couleur pour voir la liste.`}</p>
          ${ovlHTML($t('Abonnés'), 'F', a.F, b.F, la, lb)}${ovlHTML($t('Abonnements'), 'G', a.G, b.G, la, lb)}
          <div class="actions"><button class="btn sm pri" data-act="compare">${$t`Comparer en détail`}</button><button class="btn sm" data-act="hist">${$t`Historique`}</button></div></div>`;
      }
    } else {
      const x = sc[0], st = x.relSnap ? x.relSnap.stats : null, who = `<span class="pii">@${esc(x.a.u)}</span>`;
      h += K.hero(Object.assign({ plat: 'instagram', badge: $t(x.a.label) || 'Instagram', who, quips: Q }, st
        ? { n: x.F.size, sub: $t('abonnés'), per: $t`${pl(x.G.size, 'abonnement', 'abonnements')} · instantané du ${fday(x.relSnap.date)}` }
        : { note: $t('Importe un export « Depuis le début » contenant tes abonnés pour créer le premier instantané.') }));
      if (st) {
        if (x.prevF) {
          const nw = catItems(x, 'nouveaux').length, gone = catItems(x, 'partis').length;
          h += `<button class="change" data-cat="partis"><span>${$t`Entre le ${fday(x.prevSnap.date)} et le ${fday(x.relSnap.date)} :`} <b class="plus">+${n(nw)}</b> ${nw > 1 ? $t('nouveaux') : $t('nouveau')}, <b class="minus">−${n(gone)}</b> ${gone > 1 ? $t('partis') : $t('parti')}</span></button>`;
        }
        const cat = (c, l, v, d) => K.tile(`data-cat="${c}"`, l, n(v), d), req = x.rels.req_sent ? x.rels.req_sent.size : 0;
        h += K.tiles([cat('mutual', $t('Mutuels'), st.mutual, $t('vous vous suivez')), cat('notBack', $t('Ne te suivent pas en retour'), st.notBack, $t('tu les suis')), cat('fans', $t('Tu ne les suis pas'), st.fans, $t('ils te suivent')), cat('req_sent', $t('Demandes en attente'), req, $t('envoyées, sans réponse'))]);
        const ns = x.snaps.length;
        h += `<div class="card"><h2>${$t`Tes abonnés au fil du temps`}</h2><div class="chart" id="growth"></div>
          <details class="fold"><summary>${$t`Comment lire cette courbe`}</summary><p class="faint">${ns > 1 ? $t`Points : compte exact à chacun de tes ${ns} instantanés. Entre deux, la zone claire va du minimum certain au maximum possible. Avant le premier, seul un minimum est connu.` : $t`Un seul instantané pour l'instant (le ${fday(x.relSnap.date)}) : avant cette date, la courbe ne montre que les abonnés encore là ; ceux partis avant n'y figurent pas. Chaque nouvel export complet ajoute un point exact.`}</p></details>
          <div class="actions"><button class="btn sm" data-act="hist" data-acc="${esc(x.a.u)}">${$t`Historique détaillé`}</button></div></div>`;
      }
    }
    h += circleCard();
    h += activityCard(sc);
    h += bilanCard(sc) + CARDS.tiles();
    h += '</div>';
    main.innerHTML = h;
    K.fill(main);
    const g = $('#growth');
    if (g && sc.length === 1) {
      const x = sc[0];
      loadHist(x.a.u).then(H => { if (H && g.isConnected) drawHist(g, H.cats.followers.curve, H.dates, $t('abonnés')); }).catch(() => drawLine(g, x.relSnap.stats.growth));
    }
  }
  function accTile(x) {
    const st = x.relSnap && x.relSnap.stats, L = [pl(x.G.size, 'abonnement', 'abonnements')];
    if (st) L.push(pl(st.mutual, 'mutuel', 'mutuels'), $t`${n(st.notBack)} sans retour`, $t`${n(st.fans)} que tu ne suis pas`);
    if (x.relSnap) L.push($t`au ${fday(x.relSnap.date)}`);
    return K.tile(`data-acc="${esc(x.a.u)}"`, `${esc($t(x.a.label) || $t('Compte'))}<span class="pii">@${esc(x.a.u)}</span>`, `${n(x.F.size)} <span class="faint">${word(x.F.size, 'abonné', 'abonnés')}</span>`, L.map(t => `<span class="one">${t}</span>`).join(''));
  }
  function circleCard() {
    const list = scores().slice(0, 8);
    if (!list.length) return '';
    return `<div class="card"><h2>${$t`Ton cercle réel`}</h2><p class="faint">${$t`Les personnes avec qui tu interagis le plus, d'après tes messages, likes, commentaires et réactions.`}</p>
      <div class="plist">${moreList(list.map(s => `<button class="prow" data-u="${esc(s.u)}">${avatar(s.u)}<div class="main">${nameT(s.u)}<div class="s">${nameS(s.u)}${esc(scoreLine(s))}</div><div class="bar-track"><i data-w="${s.score}"></i></div></div><span class="end num">${s.score}</span></button>`), 5)}</div>
      <details class="fold"><summary class="faint">${$t`Comment le score est calculé`}</summary><p class="faint">${$t`Chaque type d'interaction compte selon une échelle logarithmique (passer de 0 à 10 messages pèse autant que de 10 à 100), avec des poids : messages 18, commentaires 16, réactions aux stories 12, likes 10, enregistrements 5, publications vues 3, +4 si vous vous suivez. Le total est réduit si la dernière interaction date de plus de 6 mois, puis ramené sur 100 par rapport à la personne la plus proche.`}</p></details>
    </div>`;
  }
  function sumTotals(sc) {
    const t = { like: 0, comment: 0, story: 0, saved: 0, view: 0, threads: 0, msgs: 0, mine: 0 };
    for (const x of sc) {
      const a = (x.agg && x.agg.totals) || {};
      t.like += (a.like || 0) + (a.like_c || 0); t.comment += a.comment || 0; t.story += (a.story || 0) + (a.story_like || 0); t.saved += a.saved || 0; t.view += a.view || 0;
      if (x.agg) { t.threads += x.agg.msg.convs; t.msgs += x.agg.msg.total; t.mine += x.agg.msg.mine; }
    }
    return t;
  }
  function bilanCard(sc) {
    const ys = yearsOf(sc);
    if (!ys.length) return '';
    return `<button class="card tile bilan-tile" data-act="bilan" data-year="${ys[0]}"><span class="l">${$t`Bilan annuel`}</span><span class="v">${$t`Ton année ${ys[0]}`}</span><span class="d">${$t`Tes chiffres, tes mois, ton rythme, tes personnes et tes mots de l'année${ys.length > 1 ? $t`, et ${pl(ys.length - 1, 'année précédente', 'années précédentes')}` : ''}.`}</span></button>`;
  }
  function activityCard(sc) {
    const t = sumTotals(sc);
    if (!t.like && !t.comment && !t.msgs && !t.story) return `<div class="card"><h2>${$t`Activité`}</h2><p class="faint">${$t`Aucune activité importée pour l'instant. Un export complet ou partiel ajoutera likes, commentaires et messages.`}</p></div>`;
    return `<button class="card tile" data-goto="activite"><span class="l">${$t`Ton activité, tous exports fusionnés`}</span>
      <div class="kv two"><div><b>${n(t.like)}</b><span>${$t`likes donnés`}</span></div><div><b>${n(t.comment)}</b><span>${$t`commentaires`}</span></div><div><b>${n(t.story)}</b><span>${$t`réactions aux stories`}</span></div>
      <div><b>${n(t.threads)}</b><span>${$t`conversations`}</span></div><div><b>${n(t.msgs)}</b><span>${$t`messages`}</span></div><div><b>${n(t.saved)}</b><span>${$t`enregistrements`}</span></div></div></button>`;
  }

  /* ================= Graphiques ================= */
  // Courbe d'une seule série, avec curseur et info-bulle au doigt
  function drawLine(box, growth) {
    if (!growth || growth.length < 2) { box.innerHTML = `<p class="faint">${$t`Pas assez de dates pour tracer une courbe.`}</p>`; return; }
    const pts = growth.map(([m, v, add]) => { const [y, mo] = m.split('-').map(Number); return { t: new Date(y, mo - 1, 15).getTime(), v, add, label: MF.format(new Date(y, mo - 1, 15)) }; });
    box.innerHTML = `<svg role="img" aria-label="${$t`Courbe du nombre d'abonnés actuels selon leur date d'abonnement`}"></svg><div class="tip"></div>`;
    const svg = box.firstChild, tip = box.lastChild;
    let geo = null;
    const draw = () => {
      const W = box.clientWidth || 320, H = 190, pl_ = 4, pr = 46, pt = 16, pb = 24;
      const t0 = pts[0].t, t1 = pts[pts.length - 1].t, vmax = pts[pts.length - 1].v;
      const step = Math.pow(10, Math.floor(Math.log10(Math.max(1, vmax))));
      const top = Math.ceil(vmax / step) * step || 1;
      const X = t => pl_ + ((t - t0) / Math.max(1, t1 - t0)) * (W - pl_ - pr);
      const Y = v => pt + (1 - v / top) * (H - pt - pb);
      let d = '';
      pts.forEach((p, i) => { d += (i ? 'L' : 'M') + X(p.t).toFixed(1) + ' ' + Y(p.v).toFixed(1); });
      const area = d + `L${X(t1).toFixed(1)} ${Y(0)}L${X(t0).toFixed(1)} ${Y(0)}Z`;
      let grid = '';
      for (const v of [0, top / 2, top]) grid += `<line x1="${pl_}" x2="${W - pr}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--grid)" stroke-width="1"/><text x="${W - pr + 8}" y="${Y(v) + 4}">${n(v)}</text>`;
      grid += yearTicks(t0, t1, X, W - pr, H);
      const last = pts[pts.length - 1];
      svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
      svg.setAttribute('height', H);
      svg.innerHTML = `${grid}<path d="${area}" fill="var(--pa)" fill-opacity=".1"/><path d="${d}" fill="none" stroke="var(--pa)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>
        <circle cx="${X(last.t)}" cy="${Y(last.v)}" r="6" fill="var(--pop)"/><circle cx="${X(last.t)}" cy="${Y(last.v)}" r="4" fill="var(--pa)"/>
        <g class="cross" visibility="hidden"><line y1="${pt}" y2="${H - pb}" stroke="var(--cross)" stroke-width="1"/><circle r="6" fill="var(--pop)"/><circle r="4" fill="var(--pa)"/></g>`;
      geo = { X, Y };
    };
    const show = e => {
      if (!geo) return;
      const r = box.getBoundingClientRect(), x = e.clientX - r.left;
      let best = pts[0], bd = Infinity;
      for (const p of pts) { const dd = Math.abs(geo.X(p.t) - x); if (dd < bd) { bd = dd; best = p; } }
      const g = svg.querySelector('.cross'), cx = geo.X(best.t), cy = geo.Y(best.v);
      g.setAttribute('visibility', 'visible');
      g.firstElementChild.setAttribute('x1', cx); g.firstElementChild.setAttribute('x2', cx);
      for (const c of g.querySelectorAll('circle')) { c.setAttribute('cx', cx); c.setAttribute('cy', cy); }
      tip.textContent = $t`${best.label} : ${n(best.v)} abonnés (+${n(best.add)})`;
      tip.style.left = Math.max(70, Math.min(r.width - 70, cx)) + 'px';
      tip.style.top = '-30px';
      tip.classList.add('on');
    };
    bindTip(box, show, () => { const g = svg.querySelector('.cross'); if (g) g.setAttribute('visibility', 'hidden'); });
    new ResizeObserver(draw).observe(box);
    draw();
  }
  function yearTicks(t0, t1, X, right, H) {
    let s = '';
    const y0 = new Date(t0).getFullYear(), y1 = new Date(t1).getFullYear();
    const every = Math.max(1, Math.ceil((y1 - y0 + 1) / Math.max(2, Math.floor(right / 64))));
    for (let y = y0 + 1; y <= y1; y += every) { const x = X(new Date(y, 0, 1).getTime()); if (x > 20 && x < right - 10) s += `<text x="${x}" y="${H - 6}" text-anchor="middle">${y}</text>`; }
    // Période courte, sans 1er janvier visible : premier et dernier mois, pour situer l'axe
    if (!s && t1 > t0) s = `<text x="${X(t0)}" y="${H - 6}" text-anchor="start">${MSF.format(new Date(t0))}</text><text x="${X(t1)}" y="${H - 6}" text-anchor="end">${MSF.format(new Date(t1))}</text>`;
    return s;
  }
  function bindTip(box, show, hide) {
    const tip = box.querySelector('.tip');
    box.addEventListener('pointerdown', show);
    box.addEventListener('pointermove', show);
    const off = () => { tip.classList.remove('on'); hide && hide(); };
    box.addEventListener('pointerleave', off);
    box.addEventListener('pointercancel', off);
  }
  // Colonnes mensuelles d'une seule série (mois sans activité compris)
  const MONTH_KEY = /^(?:19[7-9]|20\d)\d-(?:0[1-9]|1[0-2])$/; // une date hors de 1970-2099 ferait tracer des milliers d'années
  function drawBars(box, months, unit) {
    const keys = Object.keys(months).filter(k => MONTH_KEY.test(k)).sort();
    if (!keys.length) { box.innerHTML = `<p class="faint">${$t`Rien à afficher.`}</p>`; return; }
    const [y0, m0] = keys[0].split('-').map(Number), [y1, m1] = keys[keys.length - 1].split('-').map(Number);
    const pts = [];
    for (let y = y0, m = m0; y < y1 || (y === y1 && m <= m1); m === 12 ? (y++, m = 1) : m++) {
      const k = y + '-' + String(m).padStart(2, '0');
      pts.push({ t: new Date(y, m - 1, 15).getTime(), v: months[k] || 0, label: MF.format(new Date(y, m - 1, 15)) });
    }
    box.innerHTML = `<svg role="img" aria-label="${/^[aàâeéèêhiîoôuy]/i.test(unit) ? $t`Nombre d'${esc(unit)} par mois` : $t`Nombre de ${esc(unit)} par mois`}"></svg><div class="tip"></div>`;
    const svg = box.firstChild, tip = box.lastChild;
    let geo = null;
    const draw = () => {
      const W = box.clientWidth || 320, H = 178, pr = 40, pt = 20, pb = 24;
      const vmax = Math.max(1, ...pts.map(p => p.v));
      const step = Math.pow(10, Math.floor(Math.log10(vmax)));
      const top = Math.ceil(vmax / step) * step;
      const slot = (W - pr) / pts.length, bw = Math.max(1, Math.min(24, slot - 2));
      const X = i => i * slot + (slot - bw) / 2;
      const Y = v => pt + (1 - v / top) * (H - pt - pb);
      let g = '';
      for (const v of [0, top / 2, top]) if (Number.isInteger(v)) g += `<line x1="0" x2="${W - pr}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--grid)" stroke-width="1"/><text x="${W - pr + 8}" y="${Y(v) + 4}">${n(v)}</text>`;
      g += yearTicks(pts[0].t, pts[pts.length - 1].t, t => X(pts.findIndex(p => p.t >= t)) + bw / 2, W - pr, H);
      let bars = '';
      pts.forEach((p, i) => {
        if (!p.v) return;
        const y = Y(p.v), h = Y(0) - y, r = Math.min(4, bw / 2, h);
        bars += `<path d="M${X(i)} ${Y(0)}V${y + r}q0 -${r} ${r} -${r}h${bw - 2 * r}q${r} 0 ${r} ${r}V${Y(0)}Z" fill="var(--pf)" stroke="var(--pa)" stroke-width="var(--pw)"/>`;
      });
      svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
      svg.setAttribute('height', H);
      // La colonne la plus haute porte son chiffre : l'essentiel se lit sans toucher
      const pi = pts.reduce((b, p, i) => (p.v > pts[b].v ? i : b), 0), px = X(pi) + bw / 2, end = px > W - pr - 24 ? 'end' : px < 24 ? 'start' : 'middle';
      const peak = pts[pi].v ? `<text class="pk" x="${end === 'end' ? W - pr : end === 'start' ? 0 : px}" y="${Y(pts[pi].v) - 5}" text-anchor="${end}">${n(pts[pi].v)}</text>` : '';
      svg.innerHTML = g + bars + peak + `<rect class="hl" y="${pt}" height="${H - pt - pb}" fill="var(--hl)" fill-opacity=".06" visibility="hidden"/>`;
      geo = { slot, X, bw };
    };
    const show = e => {
      if (!geo) return;
      const r = box.getBoundingClientRect(), i = Math.max(0, Math.min(pts.length - 1, Math.floor((e.clientX - r.left) / geo.slot)));
      const hl = svg.querySelector('.hl');
      hl.setAttribute('x', i * geo.slot); hl.setAttribute('width', geo.slot); hl.setAttribute('visibility', 'visible');
      tip.textContent = `${pts[i].label} : ${n(pts[i].v)} ${unit}`;
      tip.style.left = Math.max(70, Math.min(r.width - 70, i * geo.slot + geo.slot / 2)) + 'px';
      tip.style.top = '-30px';
      tip.classList.add('on');
    };
    bindTip(box, show, () => { const hl = svg.querySelector('.hl'); if (hl) hl.setAttribute('visibility', 'hidden'); });
    new ResizeObserver(draw).observe(box);
    draw();
  }
  // Couleurs des deux comptes (validées sur les deux thèmes, daltonisme compris) et de leur partie commune : jetons de style.css
  const COL = { a: 'var(--sa)', b: 'var(--sb)', both: 'var(--sc)' };
  const MFU = LG.date({ month: 'long', year: 'numeric', timeZone: 'UTC' });
  // Date d'une borne d'historique : celle de l'instantané quand c'en est un, sinon la date elle-même
  const ht = (H, t) => { const i = H.T.indexOf(t); return i >= 0 ? fday(H.dates[i]) : fd(t); };
  // Courbe d'historique : points exacts aux instantanés, fourchette [certain, possible] entre eux, minimum avant le premier
  function drawHist(box, curve, dates, unit) {
    if (!curve || !curve.length) { box.innerHTML = `<p class="faint">${$t`Pas encore d'instantané.`}</p>`; return; }
    if (curve.length < 2) { box.innerHTML = `<p class="faint">${$t`Un seul point pour l'instant : ${n(curve[0].lo)} ${esc(unit)} le ${fday(dates[0])}.`}</p>`; return; }
    const pts = curve.map(p => Object.assign({}, p, { label: p.snap >= 0 ? fday(dates[p.snap]) + $t(' (instantané)') : MFU.format(new Date(p.t * 1000)) }));
    const iFirst = pts.findIndex(p => p.snap === 0);
    box.innerHTML = `<svg role="img" aria-label="${$t`Nombre d'${esc(unit)} au fil du temps : points exacts aux instantanés, fourchette entre eux`}"></svg><div class="tip"></div>`;
    const svg = box.firstChild, tip = box.lastChild;
    let geo = null;
    const draw = () => {
      const W = box.clientWidth || 320, H = 200, pl_ = 4, pr = 46, pt = 16, pb = 24;
      const t0 = pts[0].t, t1 = pts[pts.length - 1].t;
      const vmax = Math.max(1, ...pts.map(p => (p.hi != null ? p.hi : p.lo)));
      const step = Math.pow(10, Math.floor(Math.log10(vmax)));
      const top = Math.ceil(vmax / step) * step;
      const X = t => pl_ + ((t - t0) / Math.max(1, t1 - t0)) * (W - pl_ - pr);
      const Y = v => pt + (1 - v / top) * (H - pt - pb);
      const path = (list, key) => list.map((p, i) => (i ? 'L' : 'M') + X(p.t).toFixed(1) + ' ' + Y(p[key]).toFixed(1)).join('');
      const known = pts.slice(Math.max(0, iFirst)), early = iFirst > 0 ? pts.slice(0, iFirst + 1) : [];
      let band = '';
      if (known.length > 1 && known.some(p => p.hi > p.lo)) {
        band = `<path d="${path(known, 'hi')}${known.slice().reverse().map(p => 'L' + X(p.t).toFixed(1) + ' ' + Y(p.lo).toFixed(1)).join('')}Z" fill="var(--pa)" fill-opacity=".16"/>`
          + `<path d="${path(known, 'hi')}" fill="none" stroke="var(--pa)" stroke-opacity=".55" stroke-width="1"/>`;
      }
      let grid = '';
      for (const v of [0, top / 2, top]) grid += `<line x1="${pl_}" x2="${W - pr}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--grid)" stroke-width="1"/><text x="${W - pr + 8}" y="${Y(v) + 4}">${n(v)}</text>`;
      grid += yearTicks(t0 * 1000, t1 * 1000, t => X(t / 1000), W - pr, H);
      const lines = (early.length > 1 ? `<path d="${path(early, 'lo')}" fill="none" stroke="var(--pa)" stroke-opacity=".5" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>` : '')
        + (known.length > 1 ? `<path d="${path(known, 'lo')}" fill="none" stroke="var(--pa)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>` : '');
      const dots = pts.filter(p => p.snap >= 0).map(p => `<circle cx="${X(p.t)}" cy="${Y(p.lo)}" r="6" fill="var(--pop)"/><circle cx="${X(p.t)}" cy="${Y(p.lo)}" r="4" fill="var(--pa)"/>`).join('');
      svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
      svg.setAttribute('height', H);
      svg.innerHTML = grid + band + lines + dots + `<g class="cross" visibility="hidden"><line y1="${pt}" y2="${H - pb}" stroke="var(--cross)" stroke-width="1"/></g>`;
      geo = { X };
    };
    const show = e => {
      if (!geo) return;
      const r = box.getBoundingClientRect(), x = e.clientX - r.left;
      let best = pts[0], bd = Infinity;
      for (const p of pts) { const dd = Math.abs(geo.X(p.t) - x) - (p.snap >= 0 ? 6 : 0); if (dd < bd) { bd = dd; best = p; } }
      const g = svg.querySelector('.cross'), cx = geo.X(best.t);
      g.setAttribute('visibility', 'visible');
      g.firstElementChild.setAttribute('x1', cx); g.firstElementChild.setAttribute('x2', cx);
      tip.textContent = best.snap >= 0 ? $t`${best.label} : ${n(best.lo)} ${unit}, compte exact`
        : best.hi == null ? $t`${best.label} : au moins ${n(best.lo)}` : best.hi > best.lo ? $t`${best.label} : entre ${n(best.lo)} et ${n(best.hi)}` : `${best.label} : ${n(best.lo)}`;
      tip.style.left = Math.max(90, Math.min(r.width - 90, cx)) + 'px';
      tip.style.top = '-30px';
      tip.classList.add('on');
    };
    bindTip(box, show, () => { const g = svg.querySelector('.cross'); if (g) g.setAttribute('visibility', 'hidden'); });
    new ResizeObserver(draw).observe(box);
    draw();
  }
  // Deux séries mensuelles sur un seul axe : légende, nom en bout de courbe, curseur commun
  function drawMulti(box, series, unit) {
    const keys = [...new Set(series.flatMap(s => Object.keys(s.months)))].filter(k => MONTH_KEY.test(k)).sort();
    if (!keys.length) { box.innerHTML = `<p class="faint">${$t`Rien à afficher.`}</p>`; return; }
    const [y0, m0] = keys[0].split('-').map(Number), [y1, m1] = keys[keys.length - 1].split('-').map(Number);
    const months = [];
    for (let y = y0, m = m0; y < y1 || (y === y1 && m <= m1); m === 12 ? (y++, m = 1) : m++) months.push([y + '-' + String(m).padStart(2, '0'), new Date(y, m - 1, 15).getTime()]);
    const legend = `<div class="lgd">${series.map(s => `<span><i class="${s.cls}"></i>${esc(s.name)}</span>`).join('')}</div>`;
    box.innerHTML = legend + `<svg role="img" aria-label="${$t`${esc(unit)} par mois, ${esc(series.map(s => s.name).join($t(' et ')))}`}"></svg><div class="tip"></div>`;
    const svg = box.querySelector('svg'), tip = box.querySelector('.tip');
    if (months.length < 2) { svg.remove(); box.insertAdjacentHTML('beforeend', `<p class="faint">${$t`${series.map(s => `${esc(s.name)} : ${n(s.months[keys[0]] || 0)}`).join(' · ')} (un seul mois).`}</p>`); return; }
    let geo = null;
    const draw = () => {
      const W = box.clientWidth || 320, H = 180, pl_ = 4, pr = 46, pt = 22, pb = 24;
      const t0 = months[0][1], t1 = months[months.length - 1][1];
      const vmax = Math.max(1, ...series.flatMap(s => months.map(([k]) => s.months[k] || 0)));
      const step = Math.pow(10, Math.floor(Math.log10(vmax)));
      const top = Math.ceil(vmax / step) * step;
      const X = t => pl_ + ((t - t0) / Math.max(1, t1 - t0)) * (W - pl_ - pr);
      const Y = v => pt + (1 - v / top) * (H - pt - pb);
      let g = '';
      for (const v of [0, top / 2, top]) g += `<line x1="${pl_}" x2="${W - pr}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--grid)" stroke-width="1"/><text x="${W - pr + 8}" y="${Y(v) + 4}">${n(v)}</text>`;
      g += yearTicks(t0, t1, X, W - pr, H);
      let lines = '', ends = '';
      const lastY = series.map(s => Y(s.months[months[months.length - 1][0]] || 0));
      series.forEach((s, si) => {
        const d = months.map(([k, t], i) => (i ? 'L' : 'M') + X(t).toFixed(1) + ' ' + Y(s.months[k] || 0).toFixed(1)).join('');
        lines += `<path d="${d}" fill="none" stroke="${s.color}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`;
        const ex = X(t1), ey = lastY[si];
        ends += `<circle cx="${ex}" cy="${ey}" r="6" fill="var(--pop)"/><circle cx="${ex}" cy="${ey}" r="4" fill="${s.color}"/>`;
      });
      // Noms en bout de courbe seulement s'ils ne se chevauchent pas (la légende reste au-dessus)
      if (series.length === 2 && Math.abs(lastY[0] - lastY[1]) >= 14) series.forEach((s, si) => { ends += `<text class="dl" x="${X(t1) - 8}" y="${lastY[si] - 8}" text-anchor="end">${esc(s.name)}</text>`; });
      svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
      svg.setAttribute('height', H);
      svg.innerHTML = g + lines + ends + `<g class="cross" visibility="hidden"><line y1="${pt}" y2="${H - pb}" stroke="var(--cross)" stroke-width="1"/></g>`;
      geo = { X };
    };
    const show = e => {
      if (!geo) return;
      const r = svg.getBoundingClientRect(), x = e.clientX - r.left;
      let bi = 0, bd = Infinity;
      months.forEach(([, t], i) => { const dd = Math.abs(geo.X(t) - x); if (dd < bd) { bd = dd; bi = i; } });
      const [k, t] = months[bi], cx = geo.X(t);
      const g = svg.querySelector('.cross');
      g.setAttribute('visibility', 'visible');
      g.firstElementChild.setAttribute('x1', cx); g.firstElementChild.setAttribute('x2', cx);
      tip.textContent = `${MF.format(new Date(t))} · ` + series.map(s => `${s.name} ${n(s.months[k] || 0)}`).join(' · ');
      tip.style.left = Math.max(100, Math.min(box.clientWidth - 100, cx)) + 'px';
      tip.style.top = (svg.offsetTop - 30) + 'px';
      tip.classList.add('on');
    };
    bindTip(box, show, () => { const g = svg.querySelector('.cross'); if (g) g.setAttribute('visibility', 'hidden'); });
    new ResizeObserver(draw).observe(box);
    draw();
  }
  // Barre de recouvrement : seulement A | commun | seulement B, avec légende chiffrée (chaque part s'ouvre en liste)
  function ovlHTML(title, kind, A, B, la, lb) {
    let both = 0;
    for (const u of A.keys()) if (B.has(u)) both++;
    const oa = A.size - both, ob = B.size - both, tot = Math.max(1, oa + both + ob);
    const seg = (v, cls, k) => (v ? `<button class="${cls}" data-act="cmplist" data-k="${kind}:${k}" data-grow="${(v / tot).toFixed(4)}" aria-label="${$t`${esc(k)} : ${n(v)}`}"></button>` : '');
    return `<div class="ovl"><div class="ovt"><b>${esc(title)}</b><span class="faint">${$t`${n(oa + both + ob)} sans doublon`}</span></div>
      <div class="ovbar">${seg(oa, 'sa', 'a')}${seg(both, 'sc', 'c')}${seg(ob, 'sb', 'b')}</div>
      <div class="ovleg"><button data-act="cmplist" data-k="${kind}:a"><i class="sa"></i>${$t`Seulement ${esc(la)} <b>${n(oa)}</b>`}</button><button data-act="cmplist" data-k="${kind}:c"><i class="sc"></i>${$t`Les deux <b>${n(both)}</b>`}</button><button data-act="cmplist" data-k="${kind}:b"><i class="sb"></i>${$t`Seulement ${esc(lb)} <b>${n(ob)}</b>`}</button></div></div>`;
  }
  // Carte jour × heure : une seule teinte, du sombre (peu) au clair (beaucoup)
  const DAYS = LG.keep(() => [$t('Lundi'), $t('Mardi'), $t('Mercredi'), $t('Jeudi'), $t('Vendredi'), $t('Samedi'), $t('Dimanche')]);
  function heatHTML(arr, id, unit) {
    const max = Math.max(1, ...arr);
    let cells = '';
    for (let d = 0; d < 7; d++) {
      cells += `<span class="hd">${DAYS[d][0]}</span>`;
      for (let h = 0; h < 24; h++) {
        const v = arr[d * 24 + h], q = v ? Math.min(4, 1 + Math.floor((3.999 * v) / max)) : 0;
        cells += `<i class="q${q}" data-hi="${d * 24 + h}" data-v="${v}" aria-label="${$t`${DAYS[d]} ${h} h : ${v} ${esc(unit)}`}"></i>`;
      }
    }
    const tot = arr.reduce((a, b) => a + b, 0);
    let bi = 0;
    arr.forEach((v, i) => { if (v > arr[bi]) bi = i; });
    return `<div class="heat" id="${id}" data-unit="${esc(unit)}">${cells}<span></span>${[0, 6, 12, 18].map(h => `<b class="hh" data-h="${h}">${LG.fr() ? h + ' h' : LG.hr(h)}</b>`).join('')}</div>
      <div class="heat-legend"><span>${$t`moins`}</span><i class="q1"></i><i class="q2"></i><i class="q3"></i><i class="q4"></i><span>${$t`plus`}</span></div>
      <p class="faint heat-cap">${tot ? $t`Pic : le ${LG.low(DAYS[Math.floor(bi / 24)])} vers ${bi % 24} h (${n(arr[bi])} ${esc(unit)}). Appuie sur une case pour le détail.` : $t('Aucune donnée.')}</p>`;
  }
  function placeHourLabels(root) { $$('.heat .hh', root).forEach(b => { b.style.gridColumn = String(2 + +b.dataset.h) + ' / span 4'; b.style.gridRow = '8'; }); }

  /* ================= Relations (liste) ================= */
  const SORTS = LG.keep(() => ({ recent: $t("Récents d'abord"), old: $t("Anciens d'abord"), az: 'A → Z' }));
  const TAGS = LG.keep(() => [['all', $t('Tous')], ['drop', $t('À désabonner')], ['keep', $t('À garder')], ['none', $t('Sans étiquette')]]);
  const tagOf = it => { for (const a of it.accs) { const t = S.tags.get(a + '|' + it.u); if (t) return t; } return null; };
  function relItems() {
    const R = S.rel;
    let items = unionItems(R.cat);
    if (R.q) { const q = R.q.toLowerCase().replace(/^@/, ''); items = items.filter(i => i.u.toLowerCase().includes(q)); }
    if (R.tag.startsWith('lab:')) { const id = R.tag.slice(4); items = items.filter(i => (S.labels.by[i.u] || []).includes(id)); }
    else if (R.tag !== 'all') items = items.filter(i => { const t = tagOf(i); return R.tag === 'none' ? !t : t === R.tag; });
    if (R.sort === 'az') items.sort((a, b) => a.u.localeCompare(b.u));
    else if (R.sort === 'old') items.sort((a, b) => (a.ts || 9e9) - (b.ts || 9e9));
    else items.sort((a, b) => b.ts - a.ts);
    return items;
  }
  function viewRelations() {
    if (!S.accounts.length) return emptyView($t('Importe une archive pour voir tes relations.'));
    if (!scope().some(x => x.relSnap)) return emptyView($t("Aucun instantané d'abonnés pour l'instant : importe un export « Depuis le début » ou « Abonnés/suivis »."));
    if (!catAvailable(S.rel.cat)) S.rel.cat = 'notBack';
    if (S.rel.tag.startsWith('lab:') && !labelDef(S.rel.tag.slice(4))) S.rel.tag = 'all';
    const R = S.rel;
    const chips = CATS.filter(([c]) => catAvailable(c)).map(([c, l]) => `<button class="chip${R.cat === c ? ' on' : ''}" data-rcat="${c}">${esc(l)} <b>${n(unionItems(c).length)}</b></button>`).join('');
    main.innerHTML = `<div class="view">
      <div class="tools">
        <label class="search">${ICON.search}<input id="rq" type="search" placeholder="${$t`Filtrer par pseudo`}" autocomplete="off" autocapitalize="off" spellcheck="false" value="${esc(R.q)}"></label>
        <div class="chips" id="rcats">${chips}</div>
      </div>
      <div class="chips small">${TAGS.map(([t, l]) => `<button class="chip${R.tag === t ? ' on' : ''}" data-rtag="${t}">${esc(l)}</button>`).join('')}${S.labels.defs.map(d => `<button class="chip lab${R.tag === 'lab:' + d.id ? ' on' : ''}" data-rtag="lab:${esc(d.id)}"><i class="ld lc${num(d.c)}" aria-hidden="true"></i>${esc(d.name)}</button>`).join('')}<button class="chip" data-act="labels">${$t`Étiquettes…`}</button></div>
      <div class="listbar"><span id="rcount"></span><span><button class="btn sm" data-act="hist">${$t`Historique`}</button> <button class="btn sm" data-act="sort">${ICON.sort}<span id="rsort">${SORTS[R.sort]}</span></button> <button class="btn sm" data-act="copy" aria-label="${$t`Copier la liste`}">${ICON.copy}</button></span></div>
      <div class="vlist" id="vl"></div>
      <p class="hint">${$t`Balaye une ligne vers la droite : « à garder », vers la gauche : « à désabonner ». Appuie pour ouvrir la fiche.`}</p>
    </div>`;
    const onChip = $('#rcats .chip.on');
    if (onChip) onChip.scrollIntoView({ inline: 'center', block: 'nearest' });
    refreshList();
  }
  // Liste vide : dite selon la liste, ou selon le filtre
  function emptyRel() {
    const R = S.rel;
    if (R.q.trim()) return $t('Personne à ce pseudo dans cette liste.');
    if (R.tag !== 'all') return $t('Personne avec cette étiquette ici.');
    return { partis: $t('Personne n\'est parti entre tes deux derniers instantanés.'), nouveaux: $t('Pas de nouveau visage entre tes deux derniers instantanés.'), notBack: $t('Personne : tous les comptes que tu suis te suivent aussi.'),
      fans: $t('Personne : tu suis déjà tous tes abonnés.'), req_sent: $t('Aucune demande en attente.') }[R.cat] || $t('Personne ici : la liste est vide.');
  }
  function refreshList() {
    const items = relItems();
    let label = (CATS.find(c => c[0] === S.rel.cat) || CATS[0])[2];
    if (S.rel.cat === 'partis') {
      const x = scope().find(y => y.prevSnap);
      label = x ? $t`Parti entre le ${fday(x.prevSnap.date)} et le ${fday(x.relSnap.date)}` : $t('Parti');
    }
    $('#rcount').textContent = pl(items.length, 'compte', 'comptes');
    S.vl = { items, label, cat: S.rel.cat, host: $('#vl'), pool: [] };
    S.vl.host.style.height = items.length ? items.length * 64 + 'px' : 'auto';
    S.vl.host.innerHTML = items.length ? '' : `<p class="empty">${esc(emptyRel())}</p>`;
    drawRows(true);
  }
  function rowHTML(it) {
    const t = tagOf(it);
    const base = S.vl.cat === 'partis' ? S.vl.label : it.ts ? S.vl.label + ' ' + fd(it.ts) : $t('date inconnue');
    const labs = labelsOf(it.u);
    const sub = base + (multi() ? ' · ' + it.accs.map(accLabel).join(', ') : '') + (labs.length ? ' · ' + labs.map(l => l.name).join(', ') : '');
    return `<div class="bgk">${$t`À garder`}</div><div class="bgd">${$t`À désabonner`}</div><div class="in">${avatar(it.u)}<div class="main"><div class="t"><span class="pii">${esc(displayName(it.u) || '@' + it.u)}</span>${labs.map(l => ` <i class="ld lc${num(l.c)}" aria-hidden="true"></i>`).join('')}</div><div class="s">${nameS(it.u)}${esc(sub)}</div></div>${t ? `<span class="badge ${t === 'drop' ? 'drop' : 'keep'}">${t === 'drop' ? $t('À désabonner') : $t('À garder')}</span>` : ''}</div>`;
  }
  function drawRows(force) {
    const vl = S.vl;
    if (!vl || !vl.items.length || !vl.host.isConnected) return;
    const hostTop = vl.host.getBoundingClientRect().top - main.getBoundingClientRect().top + main.scrollTop;
    const first = Math.max(0, Math.floor((main.scrollTop - hostTop) / 64) - 6);
    const last = Math.min(vl.items.length, first + Math.ceil(main.clientHeight / 64) + 14);
    while (vl.pool.length < last - first) { const el = document.createElement('div'); el.className = 'vrow'; vl.host.appendChild(el); vl.pool.push(el); }
    for (let k = 0; k < vl.pool.length; k++) {
      const el = vl.pool[k], i = first + k;
      if (i >= last) { el.classList.add('hidden'); el._i = -1; continue; }
      el.classList.remove('hidden');
      if (force || el._i !== i) { el._i = i; el.innerHTML = rowHTML(vl.items[i]); el.style.transform = `translateY(${i * 64}px)`; }
    }
  }
  let rowsQueued = false;
  main.addEventListener('scroll', () => {
    if (S.view !== 'relations' || rowsQueued) return;
    rowsQueued = true;
    requestAnimationFrame(() => { rowsQueued = false; drawRows(false); });
  }, { passive: true });
  async function setTag(accs, u, tag) {
    const cur = S.tags.get(accs[0] + '|' + u);
    const next = cur === tag ? null : tag;
    const t = S.db.transaction('tags', 'readwrite');
    for (const a of accs) {
      const k = a + '|' + u;
      if (next) { S.tags.set(k, next); t.objectStore('tags').put({ k, acc: a, u, tag: next }); } else { S.tags.delete(k); t.objectStore('tags').delete(k); }
    }
    await E.txDone(t);
    return next;
  }
  function relevantAccs(u) {
    const out = [];
    for (const a of S.accounts) {
      const x = S.A[a.u];
      const past = x.hist && (x.hist.H.cats.followers.stints.has(u) || x.hist.H.cats.following.stints.has(u));
      if (x.F.has(u) || x.G.has(u) || Object.values(x.rels).some(m => m.has(u)) || x.people[u] || x.byUser.has(u) || (x.prevF && x.prevF.has(u)) || past) out.push(a.u);
    }
    return out;
  }
  let sw = null, swallowClick = 0;
  main.addEventListener('pointerdown', e => {
    const row = e.target.closest('.vrow');
    if (!e.isPrimary) { dropSwipe(); return; } // un second doigt : c'est un zoom, pas un balayage
    if (!row || row._i < 0) return;
    sw = { row, x: e.clientX, y: e.clientY, id: e.pointerId, dx: 0, lock: null, inner: row.querySelector('.in'), buzzed: false };
  });
  main.addEventListener('pointermove', e => {
    if (!sw || e.pointerId !== sw.id) return;
    const dx = e.clientX - sw.x, dy = e.clientY - sw.y;
    if (!sw.lock) {
      if (Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy) * 1.4) { sw.lock = 'h'; try { sw.row.setPointerCapture(e.pointerId); } catch (_) { /* ignoré */ } }
      else if (Math.abs(dy) > 10) { sw = null; return; }
      else return;
    }
    sw.dx = dx;
    const a = Math.abs(dx), v = Math.sign(dx) * (a <= 120 ? a : 120 + (a - 120) * 0.25);
    sw.inner.classList.remove('anim');
    sw.inner.style.transform = `translateX(${v}px)`;
    sw.row.querySelector('.bgk').style.opacity = dx > 0 ? Math.min(1, a / 90) : 0;
    sw.row.querySelector('.bgd').style.opacity = dx < 0 ? Math.min(1, a / 90) : 0;
    if (a > 90 && !sw.buzzed) { sw.buzzed = true; vibrate(8); }
    if (a <= 90) sw.buzzed = false;
  });
  // La ligne revient en place ; rend le balayage en cours s'il était engagé
  function dropSwipe() {
    const s = sw; sw = null;
    if (!s || s.lock !== 'h') return null;
    swallowClick = Date.now();
    s.inner.classList.add('anim');
    s.inner.style.transform = '';
    s.row.querySelector('.bgk').style.opacity = 0;
    s.row.querySelector('.bgd').style.opacity = 0;
    return s;
  }
  const endSwipe = async e => {
    if (!sw || e.pointerId !== sw.id) return;
    const s = dropSwipe();
    if (s && Math.abs(s.dx) > 90 && S.vl) {
      const it = S.vl.items[s.row._i];
      if (!it) return;
      const next = await setTag(it.accs, it.u, s.dx > 0 ? 'keep' : 'drop');
      toast(next ? `@${it.u} : ${next === 'drop' ? $t('à désabonner') : $t('à garder')}` : $t`@${it.u} : étiquette retirée`);
      if (S.rel.tag !== 'all') refreshList(); else drawRows(true);
    }
  };
  main.addEventListener('pointerup', endSwipe);
  main.addEventListener('pointercancel', dropSwipe); // geste repris par le téléphone : rien n'est étiqueté

  /* ================= Historique entre exports ================= */
  // Tous les instantanés d'un compte (abonnés, abonnements, désabonnements notés par Instagram), lus à la demande
  async function loadHist(acc) {
    const x = S.A[acc];
    if (!x || !x.snaps.length) return null;
    const key = x.snaps.map(s => s.id).join(',');
    if (x.hist && x.hist.key === key) return x.hist.H;
    const snaps = [], unf = new Map();
    for (const s of x.snaps) {
      const F = new Map(), G = new Map();
      for (const r of await E.getAll(S.db, 'rels', E.snapRange(s.id))) {
        if (r.c === 'followers') F.set(r.u, r.ts);
        else if (r.c === 'following') G.set(r.u, r.ts);
        else if (r.c === 'unfollowed' && r.ts && !(unf.get(r.u) >= r.ts)) unf.set(r.u, r.ts);
      }
      snaps.push({ id: s.id, date: s.date, F, G, unf: null });
    }
    for (const r of await E.getAll(S.db, 'relx', E.prefix(acc))) if (r.c === 'unfollowed' && r.ts && !(unf.get(r.u) >= r.ts)) unf.set(r.u, r.ts);
    snaps[0].unf = unf;
    const H = E.relHistory(snaps);
    H.unf = unf;
    x.hist = { key, H };
    return H;
  }
  // Une période de présence, en clair
  function stintText(st, H, cat) {
    const who = cat === 'followers' ? [$t('Te suit'), $t('Te suivait')] : [$t('Tu le suis'), $t('Tu le suivais')];
    const start = st.sLo === st.sHi - 1 ? $t`depuis le ${fd(st.sHi)}` : !isFinite(st.sLo) ? $t`déjà le cas le ${ht(H, st.sHi)}` : $t`début entre le ${ht(H, st.sLo)} et le ${ht(H, st.sHi)}`;
    const end = st.open ? $t`toujours le cas le ${fday(H.dates[H.dates.length - 1])}` : st.exactEnd ? $t`fin le ${fd(st.eLo)}` : $t`fin entre le ${ht(H, st.eLo)} et le ${ht(H, st.eHi)}`;
    return `${st.open ? who[0] : who[1]} : ${start} → ${end}`;
  }
  // Désabonnements : la liste d'Instagram (date exacte) et les abonnements disparus entre deux instantanés
  function recentUnfollows(H) {
    const out = new Map();
    for (const [u, ts] of H.unf) out.set(u, { u, ts, when: ts });
    for (const st of H.cats.following.steps) for (const m of st.minus) if (!out.has(m.u)) out.set(m.u, m.exact ? { u: m.u, ts: m.lo, when: m.lo } : { u: m.u, lo: m.lo, hi: m.hi, when: m.hi });
    return [...out.values()].sort((a, b) => b.when - a.when);
  }
  const SNAP_LIST = 30;
  function userRows(items, sub) {
    return items.slice(0, SNAP_LIST).map(it => `<button class="prow" data-u="${esc(it.u)}">${avatar(it.u)}<div class="main">${nameT(it.u)}${nameSub(it.u)}${sub ? `<div class="s">${esc(sub(it))}</div>` : ''}</div></button>`).join('');
  }
  // Liste de pseudos dans une feuille, avec filtre (les grandes listes restent fluides)
  function userListSheet(title, items, sub) {
    const sh = sheet(title);
    sh.body.innerHTML = `<label class="search">${ICON.search}<input type="search" placeholder="${$t`Filtrer par pseudo`}" autocomplete="off" autocapitalize="off" spellcheck="false"></label>
      <div class="listbar"><span class="cnt"></span><button class="btn sm" data-copyl aria-label="${$t`Copier la liste`}">${ICON.copy}</button></div><div class="plist"></div>`;
    const draw = () => {
      const q = ($('input', sh.body).value || '').toLowerCase().replace(/^@/, '');
      const rows = q ? items.filter(i => i.u.toLowerCase().includes(q)) : items;
      $('.cnt', sh.body).textContent = pl(rows.length, 'compte', 'comptes');
      $('.plist', sh.body).innerHTML = moreList(rows.map(it => `<button class="prow" data-u="${esc(it.u)}">${avatar(it.u)}<div class="main">${nameT(it.u)}${nameSub(it.u)}${sub ? `<div class="s">${esc(sub(it))}</div>` : ''}</div></button>`), 100) || `<p class="empty">${$t`Personne ici.`}</p>`;
      applyWidths(sh.body);
    };
    $('input', sh.body).addEventListener('input', draw);
    $('[data-copyl]', sh.body).addEventListener('click', () => copyText(items.map(i => '@' + i.u).join('\n'), $t`Liste de ${pl(items.length, 'pseudo', 'pseudos')}`));
    draw();
    return sh;
  }
  async function histSheet(acc0) {
    const accs = S.accounts.filter(a => S.A[a.u].snaps.length).map(a => a.u);
    if (!accs.length) return toast($t("Aucun instantané d'abonnés pour l'instant."));
    const sh = sheet($t('Historique des relations'));
    const st = { acc: accs.includes(acc0) ? acc0 : accs[0], cat: 'followers', from: null, to: null };
    const delta = (a, b) => (a || b ? ` (<b class="plus">+${n(a)}</b> / <b class="minus">−${n(b)}</b>)` : '');
    const draw = async () => {
      sh.body.innerHTML = `<p class="hint">${$t`Lecture des instantanés…`}</p>`;
      const x = S.A[st.acc], H = await loadHist(st.acc);
      if (sh.closed || !H) return;
      const N = H.dates.length, last = N - 1;
      if (st.from == null || st.to > last) { st.from = Math.max(0, N - 2); st.to = last; }
      const unit = st.cat === 'followers' ? $t('abonnés') : $t('abonnements');
      const C = H.cats;
      st.lists = {};
      const snapRows = H.dates.map((d, i) => {
        const sf = i ? C.followers.steps[i - 1] : null, sg = i ? C.following.steps[i - 1] : null;
        return `<div class="frow"><div class="main"><div class="t">${fday(d)}</div><div class="faint">${$t`${n(C.followers.counts[i])} abonnés${sf ? delta(sf.plus.length + sf.refollow.length, sf.minus.length + sf.refollow.length) : ''} · ${n(C.following.counts[i])} abonnements${sg ? delta(sg.plus.length + sg.refollow.length, sg.minus.length + sg.refollow.length) : ''}`}</div></div></div>`;
      }).reverse().join('');
      let cmp = '';
      if (N > 1) {
        const [i, j] = st.from <= st.to ? [st.from, st.to] : [st.to, st.from];
        const opts = sel => H.dates.map((d, k) => `<option value="${k}"${k === sel ? ' selected' : ''}>${fday(d)}</option>`).join('');
        const parts = [];
        for (const [key, label] of [['F', $t('abonnés')], ['G', 'abonnements']]) {
          const A = H.sets[i][key], B = H.sets[j][key], df = E.snapDiff(A, B);
          const back = [];
          for (const [u, ts] of B) if (A.has(u) && ts && ts > H.T[i] + 86400 && A.get(u) !== ts) back.push({ u, ts });
          parts.push([key, label, df, back]);
        }
        const grp = (title, k, items, sub) => `<h3 class="sec">${esc(title)} · ${n(items.length)}</h3>${items.length ? `<div class="plist">${userRows(items, sub)}</div>${items.length > SNAP_LIST ? `<button class="btn sm full" data-hlist="${k}">${$t`Tout afficher (${n(items.length)})`}</button>` : ''}` : `<p class="faint">${$t`Personne.`}</p>`}`;
        let body = '';
        for (const [key, label, df, back] of parts) {
          const plusT = key === 'F' ? $t('Nouveaux abonnés') : $t('Abonnements ajoutés'), minusT = key === 'F' ? $t('Abonnés partis') : $t('Abonnements retirés');
          const ps = df.plus.sort((p, q) => (q.ts || 0) - (p.ts || 0)), ms = df.minus.sort((p, q) => (q.ts || 0) - (p.ts || 0));
          st.lists[key + '+'] = [plusT, ps, it => (it.ts ? (key === 'F' ? $t('Abonné le ') : $t('Suivi le ')) + fd(it.ts) : $t('date inconnue'))];
          st.lists[key + '-'] = [minusT, ms, it => (key === 'F' ? $t('Te suivait depuis ') : $t('Suivi depuis ')) + fd(it.ts)];
          body += grp(plusT, key + '+', ps, st.lists[key + '+'][2]) + grp(minusT, key + '-', ms, st.lists[key + '-'][2]);
          if (back.length) { st.lists[key + 'r'] = [$t('Partis puis revenus'), back, it => $t('De retour le ') + fd(it.ts)]; body += grp($t`Partis puis revenus (${label})`, key + 'r', back, st.lists[key + 'r'][2]); }
        }
        cmp = `<div class="card"><h2>${$t`Comparer deux instantanés`}</h2>
          <div class="pair"><label>${$t`Du`}<select data-hfrom>${opts(st.from)}</select></label><label>${$t`Au`}<select data-hto>${opts(st.to)}</select></label></div>
          ${i === j ? `<p class="faint">${$t`Choisis deux dates différentes.`}</p>` : `<p class="faint">${$t`Entre le ${fday(H.dates[i])} et le ${fday(H.dates[j])} : arrivées et départs. Un départ a eu lieu entre ces deux dates, sans plus de précision.`}</p>${body}`}</div>`;
      } else {
        cmp = `<div class="card"><h2>${$t`Comparer deux instantanés`}</h2><p class="faint">${$t`Il faut au moins deux instantanés. Réimporte un export complet plus tard : l'ancien instantané reste, le nouveau s'ajoute, et les arrivées et départs apparaîtront ici.`}</p></div>`;
      }
      const unf = recentUnfollows(H), Fl = H.sets[last].F, Gl = H.sets[last].G;
      st.lists.unf = [$t('Tes désabonnements'), unf, it => (it.ts ? $t('Désabonné le ') + fd(it.ts) : $t`Désabonné entre le ${ht(H, it.lo)} et le ${ht(H, it.hi)}`) + (Gl.has(it.u) ? $t(' · suivi à nouveau') : Fl.has(it.u) ? $t(' · te suit toujours') : '')];
      sh.body.innerHTML = `${accs.length > 1 ? `<div class="seg2">${accs.map(a => `<button data-hacc="${esc(a)}" class="${a === st.acc ? 'on' : ''}">${esc(accLabel(a))}</button>`).join('')}</div>` : ''}
        <p class="faint">${$t`${N > 1 ? $t`${N} instantanés, du ${fday(H.dates[0])} au ${fday(H.dates[last])}.` : $t`Un seul instantané, le ${fday(H.dates[0])}.`} Un instantané est la liste exacte de tes abonnés et abonnements à la date d'un export complet.`}</p>
        <div class="card"><h2>${$t`Au fil du temps`}</h2><div class="chips small"><button class="chip${st.cat === 'followers' ? ' on' : ''}" data-hcat="followers">${$t`Abonnés`}</button><button class="chip${st.cat === 'following' ? ' on' : ''}" data-hcat="following">${$t`Abonnements`}</button></div>
          <div class="chart" id="hchart"></div>
          <p class="faint">${$t`Points : compte exact à chaque instantané. Trait : minimum certain.${N > 1 ? $t(' Zone claire entre deux instantanés : maximum possible (départs sans date précise, arrivées sans date).') : ''} Avant le premier instantané, seul un minimum est connu : les ${unit} partis avant n'apparaissent pas. Les allers-retours rapides entre deux exports sont invisibles.`}</p></div>
        <div class="card"><h2>${$t`Instantanés`}</h2><div class="plist">${snapRows}</div></div>
        ${cmp}
        <div class="card"><h2>${$t`Tes désabonnements`}</h2><p class="faint">${$t`D'après la liste « désabonnements récents » d'Instagram (date exacte) et les abonnements disparus entre deux instantanés.`}</p>${unf.length ? `<div class="plist">${userRows(unf, st.lists.unf[2])}</div>${unf.length > SNAP_LIST ? `<button class="btn sm full" data-hlist="unf">${$t`Tout afficher (${n(unf.length)})`}</button>` : ''}` : `<p class="faint">${$t`Aucun désabonnement connu.`}</p>`}</div>`;
      drawHist($('#hchart', sh.body), C[st.cat].curve, H.dates, unit);
    };
    sh.body.addEventListener('click', e => {
      const a = e.target.closest('[data-hacc]');
      if (a) { st.acc = a.dataset.hacc; st.from = st.to = null; return draw(); }
      const c = e.target.closest('[data-hcat]');
      if (c) { st.cat = c.dataset.hcat; return draw(); }
      const l = e.target.closest('[data-hlist]');
      if (l && st.lists && st.lists[l.dataset.hlist]) { const [t, items, sub] = st.lists[l.dataset.hlist]; userListSheet(t, items, sub); }
    });
    sh.body.addEventListener('change', e => {
      if (e.target.matches('[data-hfrom]')) { st.from = +e.target.value; draw(); }
      if (e.target.matches('[data-hto]')) { st.to = +e.target.value; draw(); }
    });
    sh.refresh = draw;
    draw();
  }

  /* ================= Comparaison des deux comptes ================= */
  // Ce qu'Instagram sait de toi côté pub, réutilisé par « Ce qu'Instagram sait » et par la comparaison
  const isPlainV = v => typeof v === 'string' && v.trim() && !/^https?:\/\//i.test(v) && !/^\d{9,13}$/.test(v) && !/^(true|false|vrai|faux|oui|non)$/i.test(v.trim());
  // Fichier des annonceurs : noms de marques, dans l'un ou l'autre des formats de Meta
  function advRead(recs) {
    const adv = [], advCats = [];
    let advRecs = 0;
    for (const r of recs) {
      for (const it of E.recordsOf(r.j)) {
        if (!it || typeof it !== 'object') continue;
        if (Array.isArray(it.label_values) && it.label_values.some(x => x && Array.isArray(x.vec))) {
          for (const lv of it.label_values) if (lv && Array.isArray(lv.vec)) {
            const names = lv.vec.map(v => (v && typeof v === 'object' ? (E.lvPairs(v).find(q => isPlainV(q.v)) || {}).v : v)).filter(isPlainV).map(v => String(v).trim());
            advCats.push({ label: String(lv.label || $t('Annonceurs')), short: advShort(String(lv.label || '')), names });
          }
          continue;
        }
        advRecs++;
        const ps = E.lvPairs(it);
        let name = typeof it.advertiser_name === 'string' ? it.advertiser_name : null;
        if (!name) { const p = ps.find(q => /advertiser|annonceur/i.test(q.k) && isPlainV(q.v)) || ps.find(q => /(^|› )(name|nom)$/i.test(q.k) && isPlainV(q.v)); if (p) name = String(p.v); }
        if (!name && typeof it.title === 'string' && it.title.trim()) name = it.title;
        const flag = re => ps.some(q => re.test(q.k) && /^(true|vrai|oui|yes|1)$/i.test(String(q.v).trim()));
        if (name) adv.push({ name, list: !!it.has_data_file_custom_audience || flag(/liste|list|fichier|file/i), re: !!it.has_remarketing_custom_audience || flag(/recibl|remarket|interact/i), shop: !!it.has_in_person_store_visit || flag(/magasin|store|visit/i) });
      }
    }
    return { adv, advCats, advRecs };
  }
  // Marques distinctes d'un compte (5.2.2), lues au chargement : ce seul fichier est ouvert, pas tout le reste des données brutes
  async function advSet(a) {
    const out = new Set();
    try {
      const keys = await E.reqP(S.db.transaction('rawx').objectStore('rawx').getAllKeys(E.prefix(a)));
      const recs = [];
      for (const k of keys) if (/(^|\/)advertisers_using_your_activity_or_information\.json$/.test(k[1])) recs.push(await E.getOne(S.db, 'rawx', k));
      const r = advRead(recs.filter(Boolean));
      for (const c of r.advCats) for (const nm of c.names) out.add(nm);
      for (const v of r.adv) out.add(v.name);
    } catch (_) { /* sans cette donnée, pas de constat */ }
    return out;
  }
  async function adProfile(a) {
    if (S.prof[a]) return S.prof[a];
    const blocks = [];
    for (const r of await rawFile(a, /^(your_topics|recommended_topics|other_categories_used_to_reach_you)$/)) {
      const vals = new Set();
      for (const p of E.lvPairs(r.j)) if (isPlainV(p.v) && String(p.v).length <= 80) vals.add(String(p.v).trim());
      if (vals.size) blocks.push({ t: E.describe(r.p).title, vals: [...vals] });
    }
    const { adv, advCats, advRecs } = advRead(await rawFile(a, /^advertisers_using_your_activity_or_information$/));
    const interests = new Set(blocks.flatMap(b => b.vals));
    const advertisers = new Set([...advCats.flatMap(c => c.names), ...adv.map(v => v.name)]);
    const adsMonths = {};
    const ads = (S.A[a].agg && S.A[a].agg.ev && S.A[a].agg.ev.ads_viewed) ? await E.getAll(S.db, 'ev', E.prefix(a, 'ads_viewed')) : [];
    for (const r of ads) if (r.ts) { const d = new Date(r.ts * 1000), k = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); adsMonths[k] = (adsMonths[k] || 0) + 1; }
    S.prof[a] = { blocks, advCats, adv, advRecs, interests, advertisers, adsMonths, adsN: ads.length };
    return S.prof[a];
  }
  const inter = (A, B) => { const o = []; for (const k of A) if (B.has(k)) o.push(k); return o; };
  const minus = (A, B) => { const o = []; for (const k of A) if (!B.has(k)) o.push(k); return o; };
  const mutualSet = x => { const m = new Map(); for (const [u, ts] of x.F) if (x.G.has(u)) m.set(u, ts); return m; };
  // Listes ouvertes depuis la comparaison : clé « F:a » = abonnés seulement du premier compte, etc.
  function cmpSets() {
    const [A, B] = S.accounts.map(a => S.A[a.u]);
    const la = accLabel(A.a.u), lb = accLabel(B.a.u);
    const MA = mutualSet(A), MB = mutualSet(B);
    const pick = (k, MA2, MB2, what) => {
      const s = k === 'a' ? minus(MA2.keys(), MB2) : k === 'b' ? minus(MB2.keys(), MA2) : inter(MA2.keys(), MB2);
      const who = k === 'a' ? $t`seulement ${la}` : k === 'b' ? $t`seulement ${lb}` : $t('sur tes deux comptes');
      return [`${what} ${who}`, s];
    };
    return {
      la, lb, A, B, MA, MB,
      get(key) {
        const [kind, k] = key.split(':');
        if (kind === 'F') return pick(k, A.F, B.F, $t('Abonnés'));
        if (kind === 'G') return pick(k, A.G, B.G, $t('Abonnements'));
        if (kind === 'M') return pick(k, MA, MB, $t('Mutuels'));
        if (kind === 'X') return k === 'a' ? [$t`Te suivent sur ${la}, suivis seulement depuis ${lb}`, [...A.F.keys()].filter(u => !A.G.has(u) && B.G.has(u))]
          : [$t`Te suivent sur ${lb}, suivis seulement depuis ${la}`, [...B.F.keys()].filter(u => !B.G.has(u) && A.G.has(u))];
        return ['', []];
      },
    };
  }
  function cmpList(key) {
    if (S.accounts.length < 2) return;
    const C = cmpSets(), [title, us] = C.get(key);
    userListSheet(title, us.sort((p, q) => p.localeCompare(q)).map(u => ({ u })));
  }
  function nameListSheet(title, names) {
    const sh = sheet(title);
    sh.body.innerHTML = `<label class="search">${ICON.search}<input type="search" placeholder="${$t`Chercher`}" autocomplete="off"></label><p class="faint cnt"></p><div class="plist"></div>`;
    const draw = () => {
      const q = E.nameKey($('input', sh.body).value || '');
      const rows = names.filter(nm => !q || E.nameKey(nm).includes(q));
      $('.cnt', sh.body).textContent = pl(rows.length, 'élément', 'éléments');
      $('.plist', sh.body).innerHTML = moreList(rows.map(nm => `<div class="prow">${avatar(nm)}<div class="main"><div class="t">${esc(nm)}</div></div></div>`), 100) || `<p class="empty">${$t`Rien ici.`}</p>`;
    };
    $('input', sh.body).addEventListener('input', draw);
    draw();
  }
  async function compareSheet() {
    if (S.accounts.length < 2) return;
    const sh = sheet($t('Tes deux comptes comparés'));
    sh.body.innerHTML = `<p class="hint">${$t`Lecture…`}</p>`;
    const C = cmpSets(), { A, B, la, lb, MA, MB } = C;
    const PA = await adProfile(A.a.u), PB = await adProfile(B.a.u);
    if (sh.closed) return;
    const st = { serie: 'inter' };
    const ta = sumTotals([A]), tb = sumTotals([B]);
    const row = (label, va, vb) => `<tr><th>${esc(label)}</th><td class="num">${n(va)}</td><td class="num">${n(vb)}</td></tr>`;
    const xa = C.get('X:a')[1].length, xb = C.get('X:b')[1].length;
    const circ = x => scoresOf([x]).slice(0, 8);
    const ca = circ(A), cb = circ(B), inB = new Set(cb.map(s => s.u)), inA = new Set(ca.map(s => s.u));
    const circHTML = (list, other, label) => `<h3 class="sec">${esc(label)}</h3><div class="plist">${list.map(s => `<button class="prow" data-u="${esc(s.u)}">${avatar(s.u)}<div class="main">${nameT(s.u)}<div class="s">${nameS(s.u)}${esc(scoreLine(s))}</div></div>${other.has(s.u) ? `<span class="badge acc">${$t`dans les deux`}</span>` : ''}</button>`).join('') || `<p class="faint">${$t`Aucune interaction.`}</p>`}</div>`;
    const iC = inter(PA.interests, PB.interests), iA = minus(PA.interests, PB.interests), iB = minus(PB.interests, PA.interests);
    const aC = inter(PA.advertisers, PB.advertisers), aA = minus(PA.advertisers, PB.advertisers), aB = minus(PB.advertisers, PA.advertisers);
    st.names = { iC: [$t("Centres d'intérêt communs"), iC], iA: [$t`Centres d'intérêt seulement ${la}`, iA], iB: [$t`Centres d'intérêt seulement ${lb}`, iB], aC: [$t('Annonceurs communs'), aC], aA: [$t`Annonceurs seulement ${la}`, aA], aB: [$t`Annonceurs seulement ${lb}`, aB] };
    const trio = (p, c, a, b, unit) => `<div class="kv"><button data-nl="${p}C"><b>${n(c.length)}</b><span>${$t`${unit} communs`}</span></button><button data-nl="${p}A"><b>${n(a.length)}</b><span>${$t`seulement ${esc(la)}`}</span></button><button data-nl="${p}B"><b>${n(b.length)}</b><span>${$t`seulement ${esc(lb)}`}</span></button></div>`;
    const hasAds = PA.interests.size + PB.interests.size + PA.advertisers.size + PB.advertisers.size + PA.adsN + PB.adsN > 0;
    sh.body.innerHTML = `<p class="faint">${esc(la)} (<span class="pii">@${esc(A.a.u)}</span>${$t`) et ${esc(lb)} (`}<span class="pii">@${esc(B.a.u)}</span>${$t`), d'après le dernier instantané de chacun et toute l'activité fusionnée.`}</p>
      <div class="card"><h2>${$t`Relations`}</h2>
        ${ovlHTML($t('Abonnés'), 'F', A.F, B.F, la, lb)}${ovlHTML($t('Abonnements'), 'G', A.G, B.G, la, lb)}${ovlHTML($t('Mutuels'), 'M', MA, MB, la, lb)}
        <p class="faint">${$t`Appuie sur une couleur ou un chiffre pour voir la liste.`}</p>
        <div class="plist"><button class="frow" data-act="cmplist" data-k="X:a"><div class="main"><div class="t">${$t`Te suivent sur ${esc(la)}, suivis seulement depuis ${esc(lb)}`}</div><div class="faint">${$t`Tu les suis, mais pas depuis le compte qui les a comme abonnés.`}</div></div><div class="end num">${n(xa)}</div></button>
        <button class="frow" data-act="cmplist" data-k="X:b"><div class="main"><div class="t">${$t`Te suivent sur ${esc(lb)}, suivis seulement depuis ${esc(la)}`}</div></div><div class="end num">${n(xb)}</div></button></div></div>
      <div class="card"><h2>${$t`Usage`}</h2>
        <table class="tbl"><thead><tr><th></th><th><i class="sw sa"></i>${esc(la)}</th><th><i class="sw sb"></i>${esc(lb)}</th></tr></thead><tbody>
        ${row($t('Likes donnés'), ta.like, tb.like)}${row($t('Commentaires'), ta.comment, tb.comment)}${row($t('Réactions aux stories'), ta.story, tb.story)}${row($t('Enregistrements'), ta.saved, tb.saved)}${row($t('Conversations'), ta.threads, tb.threads)}${row($t('Messages'), ta.msgs, tb.msgs)}${row($t('Messages envoyés'), ta.mine, tb.mine)}${row($t('Publicités vues'), PA.adsN, PB.adsN)}</tbody></table>
        <h3 class="sec">${$t`Mois par mois`}</h3><div class="chips small"><button class="chip on" data-cser="inter">${$t`Interactions`}</button><button class="chip" data-cser="msg">${$t`Messages`}</button>${PA.adsN + PB.adsN ? `<button class="chip" data-cser="ads">${$t`Pubs vues`}</button>` : ''}</div><div class="chart" id="cmp-m"></div>
        <h3 class="sec">${$t`Quand tu es actif · ${esc(la)}`}</h3>${heatHTML((A.agg && A.agg.heat) || new Array(168).fill(0), 'heat-ca', $t('interactions'))}
        <h3 class="sec">${$t`Quand tu es actif · ${esc(lb)}`}</h3>${heatHTML((B.agg && B.agg.heat) || new Array(168).fill(0), 'heat-cb', $t('interactions'))}
        <p class="faint">${$t`Chaque carte a sa propre échelle : on compare les habitudes, pas les volumes.`}</p></div>
      <div class="card"><h2>${$t`Cercles`}</h2><p class="faint">${$t`Les 8 personnes les plus proches sur chaque compte (même score que « Ton cercle réel »).`}</p>${circHTML(ca, inB, la)}${circHTML(cb, inA, lb)}</div>
      <div class="card"><h2>${$t`Profils publicitaires`}</h2>${hasAds ? `<h3 class="sec">${$t`Centres d'intérêt et catégories`}</h3>${trio('i', iC, iA, iB, $t('centres'))}
        ${iC.length ? `<div class="words">${iC.slice(0, 40).map(LX.puce).join('')}</div>` : ''}
        <h3 class="sec">${$t`Annonceurs qui te ciblent`}</h3>${trio('a', aC, aA, aB, $t('annonceurs'))}
        <p class="faint">${$t`Une marque commune a une liste où figurent tes deux comptes (même e-mail ou même téléphone, le plus souvent).`}</p>` : `<p class="faint">${$t`Aucune donnée publicitaire dans les exports importés.`}</p>`}</div>`;
    applyWidths(sh.body);
    placeHourLabels(sh.body);
    const drawM = () => {
      const pick = x => {
        if (st.serie === 'ads') return x === A ? PA.adsMonths : PB.adsMonths;
        const out = {};
        if (!x.agg) return out;
        if (st.serie === 'msg') { for (const [k, v] of Object.entries(x.agg.msg.months)) out[k] = v[0] + v[1]; return out; }
        for (const [k, mo] of Object.entries(x.agg.monthly)) out[k] = Object.entries(mo).reduce((s, [kk, vv]) => s + (kk === 'view' ? 0 : vv), 0);
        return out;
      };
      drawMulti($('#cmp-m', sh.body), [{ name: la, color: COL.a, cls: 'sa', months: pick(A) }, { name: lb, color: COL.b, cls: 'sb', months: pick(B) }], st.serie === 'msg' ? $t('messages') : st.serie === 'ads' ? $t('publicités vues') : $t('interactions'));
    };
    sh.body.addEventListener('click', e => {
      const c = e.target.closest('[data-cser]');
      if (c) { st.serie = c.dataset.cser; $$('[data-cser]', sh.body).forEach(z => z.classList.toggle('on', z === c)); return drawM(); }
      const nl = e.target.closest('[data-nl]');
      if (nl) { const [t, list] = st.names[nl.dataset.nl]; nameListSheet(t, list.slice().sort((p, q) => p.localeCompare(q, 'fr'))); }
    });
    drawM();
  }

  /* ================= Feuilles, dialogues, messages ================= */
  const sheets = [];
  let ignorePop = 0;
  function sheet(title) {
    const bd = document.createElement('div'); bd.className = 'backdrop';
    const sh = document.createElement('div'); sh.className = 'sheet'; sh.setAttribute('role', 'dialog'); sh.setAttribute('aria-modal', 'true');
    sh.innerHTML = `<div class="grab"><i></i></div><div class="head"><h2></h2><button class="icon-btn" data-close aria-label="${$t`Fermer`}">${ICON.close}</button></div><div class="body"></div>`;
    sh.querySelector('h2').textContent = title || '';
    $('#sheets').append(bd, sh);
    requestAnimationFrame(() => { bd.classList.add('on'); sh.classList.add('on'); });
    const api = {
      el: sh, body: sh.querySelector('.body'),
      title: t => { sh.querySelector('h2').textContent = t; },
      close(fromPop) {
        if (api.closed) return;
        api.closed = true;
        sheets.splice(sheets.indexOf(api), 1);
        bd.classList.remove('on'); sh.classList.remove('on');
        setTimeout(() => { bd.remove(); sh.remove(); }, 320);
        if (!fromPop && api.pushed && history.state && history.state.miroirSheet) { ignorePop++; history.back(); }
        if (api.onClose) api.onClose();
      },
    };
    bd.addEventListener('click', () => api.close());
    sh.querySelector('[data-close]').addEventListener('click', () => api.close());
    const grab = sh.querySelector('.grab');
    let gy = null;
    grab.addEventListener('pointerdown', e => { gy = e.clientY; grab.setPointerCapture(e.pointerId); sh.style.transition = 'none'; });
    grab.addEventListener('pointermove', e => { if (gy !== null) sh.style.transform = `translateY(${Math.max(0, e.clientY - gy)}px)`; });
    grab.addEventListener('pointerup', e => { if (gy === null) return; const d = e.clientY - gy; gy = null; sh.style.transition = ''; sh.style.transform = ''; if (d > 110) api.close(); });
    sheets.push(api);
    if (!inPreview) { try { history.pushState({ miroirSheet: sheets.length }, ''); api.pushed = true; } catch (_) { /* ignoré */ } }
    return api;
  }
  window.addEventListener('popstate', () => { if (ignorePop > 0) { ignorePop--; return; } const top = sheets[sheets.length - 1]; if (top) top.close(true); });
  // html : contenu déjà échappé, à la place du texte ; err : message d'erreur au-dessus du champ
  function dialog({ title, text, html, err, buttons, input, password, top }) {
    return new Promise(res => {
      const w = document.createElement('div'); w.className = 'modal-wrap' + (top ? ' over-lock' : '');
      w.innerHTML = `<div class="modal${html ? ' wide' : ''}" role="alertdialog" aria-modal="true" aria-label="${esc(title)}"><h2>${esc(title)}</h2>${text ? `<p>${esc(text)}</p>` : ''}${html || ''}${err ? `<p class="modal-err" role="alert">${esc(err)}</p>` : ''}${input ? `<input id="dlg-in" type="${password ? 'password' : 'text'}" placeholder="${esc(input)}" autocapitalize="off" autocomplete="${password ? 'new-password' : 'off'}" spellcheck="false">` : ''}<div class="btns">${buttons.map((b, i) => `<button class="btn ${b.cls || ''}" data-i="${i}">${esc(b.label)}</button>`).join('')}</div></div>`;
      document.body.appendChild(w);
      const l = $('.bk-l', w), cue = () => l.classList.toggle('bk-fade', l.scrollHeight - l.clientHeight - l.scrollTop > 4); // la suite de la liste se devine
      if (l) { cue(); l.addEventListener('scroll', cue, { passive: true }); new ResizeObserver(cue).observe(l); }
      w.addEventListener('click', e => {
        const b = e.target.closest('[data-i]');
        if (!b) return;
        const btn = buttons[+b.dataset.i];
        const val = btn.value === '$input' ? ($('#dlg-in', w).value || '').trim() || null : btn.value;
        w.remove();
        res(val);
      });
    });
  }
  let toastT = 0;
  function toast(msg, ms) {
    const t = $('#toast');
    t.classList.toggle('pii', !!S.ui.discreet && /@|«/.test(msg));
    t.innerHTML = `<div>${esc(msg)}</div>`;
    clearTimeout(toastT);
    toastT = setTimeout(() => { t.innerHTML = ''; }, ms || 2800);
  }
  async function copyText(text, what, masc) {
    try { await navigator.clipboard.writeText(text); toast(masc ? $t`${what} copié` : $t`${what} copiée`); } catch (_) { toast($t('Copie refusée par le navigateur ici.')); }
  }

  /* ---------- Listes longues : « Voir les X autres › » (5.0) ----------
   * Au lieu d'un texte figé « … et X autres. », un bouton déplie la suite sur place par tranches de 25
   * (« Tout afficher » d'un coup, « Replier » pour revenir). Les lignes ajoutées sont les mêmes que les autres :
   * cliquables (attributs data-…) et floutées en mode discret (classes pii). */
  const MORE = new Map(), MORE_STEP = 25;
  let moreSeq = 0;
  // rows : lignes HTML déjà échappées (ou fonctions qui les fabriquent à la demande, pour les très longues listes) ;
  // first : lignes visibles d'emblée ; tag : élément des boutons (div, ou li dans une liste)
  const moreHTML = (rows, a, b) => rows.slice(a, b).map(r => (typeof r === 'function' ? r() : r)).join('');
  function moreList(rows, first, tag) {
    if (rows.length <= first) return moreHTML(rows, 0, rows.length);
    const id = 'm' + ++moreSeq;
    MORE.set(id, { rows, first, shown: first, tag: tag || 'div' });
    if (MORE.size > 80) MORE.delete(MORE.keys().next().value);
    const T = tag || 'div';
    return moreHTML(rows, 0, first) + `<${T} class="more-wrap" data-moreid="${id}">${moreBtns(id)}</${T}>`;
  }
  function moreBtns(id) {
    const m = MORE.get(id), rest = m.rows.length - m.shown;
    return (rest > 0 ? `<button class="more" data-more="${id}" data-mv="next">${rest === 1 ? $t('Voir l\'autre ›') : $t`Voir les ${n(rest)} autres ›`}</button>` : '')
      + (rest > MORE_STEP ? `<button class="more alt" data-more="${id}" data-mv="all">${$t`Tout afficher`}</button>` : '')
      + (m.shown > m.first ? `<button class="more alt" data-more="${id}" data-mv="fold">${$t`Replier`}</button>` : '');
  }
  function moreClick(b) {
    const id = b.dataset.more, m = MORE.get(id), wrap = b.closest('.more-wrap');
    if (!m || !wrap) return;
    const root = wrap.parentElement;
    if (b.dataset.mv === 'fold') {
      $$(`[data-mx="${id}"]`, root).forEach(el => el.remove());
      m.shown = m.first;
      wrap.innerHTML = moreBtns(id);
      wrap.scrollIntoView({ block: 'nearest' });
      return;
    }
    const to = b.dataset.mv === 'all' ? m.rows.length : Math.min(m.rows.length, m.shown + MORE_STEP);
    const tpl = document.createElement('template');
    tpl.innerHTML = moreHTML(m.rows, m.shown, to);
    for (const el of tpl.content.children) el.dataset.mx = id;
    wrap.before(tpl.content);
    m.shown = to;
    applyWidths(root);
    wrap.innerHTML = moreBtns(id);
  }

  /* ================= Fiche personne ================= */
  function cursorList(store, range, dir, k) {
    return new Promise((res, rej) => {
      const out = [];
      const r = S.db.transaction(store).objectStore(store).openCursor(range, dir);
      r.onsuccess = () => { const c = r.result; if (c && out.length < k) { out.push(c.value); c.continue(); } else res(out); };
      r.onerror = () => rej(r.error);
    });
  }
  const STATUS = LG.keep(() => [
    ['close', $t('Ami proche'), 'acc'], ['req_sent', $t('Demande envoyée'), 'warn'], ['req_received', $t('Demande reçue'), 'warn'],
    ['hide_story', $t('Stories masquées'), ''], ['restricted', $t('Restreint'), 'drop'], ['blocked', $t('Bloqué'), 'drop'], ['unfollowed', $t('Désabonné récemment'), ''], ['favorites', $t('Favori'), 'acc'],
  ]);
  const CONF = LG.keep(() => ({
    sur: [$t('Relié automatiquement'), 'acc'], moi: [$t('Entre tes comptes'), 'acc'], manuel: [$t('Relié à la main'), 'keep'],
    probable: [$t('Lien probable'), 'warn'], ambigu: [$t('Plusieurs pistes'), 'warn'], supprime: [$t('Compte supprimé'), ''],
    aucun: [$t('Personne de tes listes'), ''], groupe: [$t('Groupe'), ''],
  }));
  const ACT_TXT = LG.keep(() => ({ like: $t('Tu as aimé une publication'), like_c: $t('Tu as aimé un commentaire'), comment: $t('Tu as commenté'), story_like: $t('Tu as aimé une story'), story: $t('Tu as répondu à une story'), saved: $t('Tu as enregistré une publication') }));
  async function openPerson(u) {
    const sh = sheet(displayName(u) || '@' + u);
    sh.el.classList.add('pii-title');
    sh.body.innerHTML = `<p class="hint">${$t`Chargement…`}</p>`;
    sh.refresh = () => renderPerson(sh, u);
    await renderPerson(sh, u);
  }
  async function renderPerson(sh, u) {
    const accs = S.accounts.map(a => a.u).sort((a, b) => (a === S.sel ? -1 : b === S.sel ? 1 : 0));
    const hists = dict();
    for (const acc of accs) hists[acc] = await loadHist(acc).catch(() => null);
    const rel = relevantAccs(u);
    const all = scores(true).find(x => x.u === u) || null;
    const ev = [], many = S.accounts.length > 1;
    let cards = '';
    for (const acc of accs) {
      const x = S.A[acc], L = many ? ' · ' + accLabel(acc) : '';
      const badges = [];
      if (x.F.has(u) && x.G.has(u)) badges.push([$t('Mutuel'), 'acc']);
      if (x.F.has(u)) { badges.push([$t`Te suit depuis ${fd(x.F.get(u))}`, '']); ev.push([x.F.get(u), $t('A commencé à te suivre') + L]); }
      if (x.G.has(u)) { badges.push([$t`Tu le suis depuis ${fd(x.G.get(u))}`, '']); ev.push([x.G.get(u), $t('Tu as commencé à le suivre') + L]); }
      if (x.prevF && x.prevF.has(u) && !x.F.has(u)) badges.push([$t`Ne te suit plus (parti entre le ${fday(x.prevSnap.date)} et le ${fday(x.relSnap.date)})`, 'drop']);
      for (const [c, label, cls] of STATUS) if (x.rels[c] && x.rels[c].has(u)) { badges.push([label, cls]); if (x.rels[c].get(u)) ev.push([x.rels[c].get(u), label + L]); }
      // Périodes de présence d'un instantané à l'autre (départs, retours)
      const H = hists[acc], periods = [];
      if (H) for (const cat of ['followers', 'following']) {
        const sts = H.cats[cat].stints.get(u);
        if (!sts || (H.dates.length < 2 && sts.every(z => z.open))) continue;
        for (const z of sts) {
          periods.push(stintText(z, H, cat));
          if (!z.open) ev.push([z.exactEnd ? z.eLo : z.eHi, (cat === 'followers' ? $t('Ne te suivait plus') : $t('Tu ne le suivais plus')) + (z.exactEnd ? '' : ` ${$t`(constaté le ${ht(H, z.eHi)})`}`) + L]);
          if (z.open && z.sLo !== z.sHi - 1 && isFinite(z.sLo)) ev.push([z.sHi, (cat === 'followers' ? $t('Te suit (arrivé depuis l\'instantané précédent)') : $t('Tu le suis (depuis l\'instantané précédent)')) + L]);
        }
      }
      const acts = await E.getAll(S.db, 'act', IDBKeyRange.only([acc, u]), 'au');
      const cnt = {};
      for (const a of acts) { cnt[a.k] = (cnt[a.k] || 0) + 1; if (a.k !== 'view') ev.push([a.ts, ACT_TXT[a.k] + (a.x ? $t` : « ${a.x} »` : '') + L, a.h]); }
      const cs = (x.byUser.get(u) || []).slice().sort((a, b) => b.last - a.last);
      let thHtml = '';
      for (const c of cs) {
        const last = (await cursorList('msg', E.prefix(acc, c.c), 'prev', 3)).reverse();
        ev.push([c.first, $t('Premier message') + L], [c.last, $t('Dernier message') + L]);
        const [cl, cc] = CONF[c._conf] || ['', ''];
        thHtml += `<div class="thread"><div class="tt"><b><span class="pii">${esc(c.title || c.other)}</span></b>${cl ? `<span class="badge ${cc}">${cl}</span>` : ''}</div>
          <div class="faint">${$t`${pl(c.n, 'message', 'messages')} · toi ${n(c.mine)},`} <span class="pii">${esc(c.other)}</span> ${$t`${n(c.n - c.mine)} · du ${fd(c.first)} au ${fd(c.last)}`}</div>
          ${last.map(m => msgBubble(m, x.self, false, null, c.other)).join('')}
          <div class="actions"><button class="btn sm" data-act="openconv" data-acc="${esc(acc)}" data-c="${esc(c.c)}">${$t`Lire la conversation`}</button>${c._conf !== 'moi' ? `<button class="btn sm" data-act="unlink" data-acc="${esc(acc)}" data-c="${esc(c.c)}" data-u="${esc(u)}">${$t`Ce n'est pas cette personne`}</button>` : ''}</div></div>`;
      }
      // Conversations où ce pseudo n'est qu'une piste probable : à confirmer, jamais comptées avant
      for (const c of x.convs.filter(z => !z._u && z._sug === u)) {
        const s = (c.sugg || []).find(z => z.u === u);
        thHtml += `<div class="thread"><div class="tt"><b><span class="pii">${esc(c.title || c.other)}</span></b><span class="badge warn">${$t`Lien probable`}</span></div>
          <div class="faint">${$t`${pl(c.n, 'message', 'messages')} · du ${fd(c.first)} au ${fd(c.last)}`}</div>
          ${s ? `<div class="status">${evChips(s.ev)}</div>` : ''}
          <div class="actions"><button class="btn sm pri" data-act="confirm" data-acc="${esc(acc)}" data-c="${esc(c.c)}" data-u="${esc(u)}">${$t`Confirmer le lien`}</button><button class="btn sm" data-act="openconv" data-acc="${esc(acc)}" data-c="${esc(c.c)}">${$t`Lire`}</button><button class="btn sm" data-act="unlink" data-acc="${esc(acc)}" data-c="${esc(c.c)}" data-u="${esc(u)}">${$t`Ce n'est pas cette personne`}</button></div></div>`;
      }
      const has = rel.includes(acc);
      const kv = [['like', $t('likes donnés')], ['comment', $t('commentaires')], ['story', $t('réactions stories')]].map(([k, l]) => {
        const v = k === 'story' ? (cnt.story || 0) + (cnt.story_like || 0) : k === 'like' ? (cnt.like || 0) + (cnt.like_c || 0) : cnt[k] || 0;
        return `<div><b>${n(v)}</b><span>${l}</span></div>`;
      }).join('');
      cards += `<div class="card"><h2>${esc($t(x.a.label) || $t('Compte'))} <span class="faint"><span class="pii">@${esc(acc)}</span></span></h2>
        ${has ? `<div class="status">${badges.map(([t, c]) => `<span class="badge ${c}">${esc(t)}</span>`).join('') || `<span class="faint">${$t`Aucune relation dans le dernier instantané`}</span>`}</div>` : `<p class="faint">${$t`Aucune trace de`} <span class="pii">@${esc(u)}</span> ${$t`sur ce compte.`}</p>`}
        ${periods.length ? `<h3 class="sec">${$t`Périodes`}</h3><div class="periods">${periods.map(t2 => `<div class="faint">${esc(t2)}</div>`).join('')}</div>` : ''}
        ${has && acts.length ? `<div class="kv">${kv}</div>` : ''}
        ${x.convs.length ? `<h3 class="sec">${$t`Messages`}</h3>${cs.length ? convStatsHTML(cs, displayName(u) || '@' + u, x.people[u]) : ''}${thHtml || `<p class="faint">${$t`Aucune conversation reliée à ce pseudo.`}</p>`}<div class="actions"><button class="btn sm" data-act="linkthread" data-acc="${esc(acc)}" data-u="${esc(u)}">${$t`Relier une conversation`}</button></div>` : ''}
      </div>`;
    }
    ev.sort((a, b) => b[0] - a[0]);
    const evs = ev.filter(e => e[0]);
    const tagAccs = rel.length ? rel : accs;
    const tag = S.tags.get(tagAccs[0] + '|' + u);
    sh.body.innerHTML = `<div class="pers-head">${avatar(u, true)}<div><div class="n pii">${esc(displayName(u) || '@' + u)}</div>${displayName(u) ? `<div class="u pii"><span class="pii">@${esc(u)}</span></div>` : ''}<a href="${esc(igUrl(u))}" target="_blank" rel="noopener noreferrer">${$t`Ouvrir le profil dans Instagram`}</a></div></div>
      <div class="actions"><button class="btn sm tagbtn keep${tag === 'keep' ? ' on' : ''}" data-act="tag" data-tag="keep">${$t`À garder`}</button><button class="btn sm tagbtn drop${tag === 'drop' ? ' on' : ''}" data-act="tag" data-tag="drop">${$t`À désabonner`}</button></div>
      ${labRowHTML(u)}
      ${all ? `<div class="card"><h2>${$t`Proximité : ${all.score}/100`}</h2><p class="faint">${esc(scoreLine(all))}${all.last ? $t(' · dernière interaction le ') + fd(all.last) : ''}</p><div class="bar-track"><i data-w="${all.score}"></i></div></div>` : ''}
      ${cards}
      ${evs.length ? `<div class="card"><h2>${$t`Chronologie`}</h2><ul class="tl" id="tl">${moreList(evs.map(tlItem), 30, 'li')}</ul></div>` : ''}`;
    sh.evs = evs; sh.tagAccs = tagAccs; sh.u = u;
    applyWidths(sh.body);
  }
  const tlItem = ([ts, what, h]) => `<li><span class="when">${fd(ts)}</span><span class="what">${esc(what)}${igLink(h) ? ` · <a href="${esc(igLink(h))}" target="_blank" rel="noopener noreferrer">${$t`voir`}</a>` : ''}</span></li>`;
  const KIND_TXT = { photo: '[photo]', video: '[vidéo]', audio: '[message vocal]', partage: '[publication partagée]', sticker: '[autocollant]', gif: '[GIF]', appel: '[appel]', autre: '[élément]' };
  function msgBubble(m, self, showName, hl, alias) {
    const cls = E.msgClass(m);
    if (cls === 'systeme' || (cls === 'appel' && m.x)) return `<div class="msg sys">${cls === 'appel' ? '📞 ' : ''}<span class="pii">${esc(m.x || '')}</span> · ${fdt(m.ts)}</div>`;
    const me = self.has(m.f);
    let body = m.x ? esc(m.x) : esc(KIND_TXT[m.k] || '');
    // Surlignage : les mêmes règles que la recherche (mot entier, accents, variantes), sur le texte d'origine
    if (hl && m.x) {
      const ranges = E.hlRanges(m.x, hl).sort((a, b) => a[0] - b[0]);
      if (ranges.length) {
        let out = '', p = 0;
        for (const [a, b] of ranges) { if (a < p) continue; out += esc(m.x.slice(p, a)) + '<mark>' + esc(m.x.slice(a, b)) + '</mark>'; p = b; }
        body = out + esc(m.x.slice(p));
      }
    }
    const react = m.r && m.r.length ? `<span class="react">${esc(m.r.map(r => r[0]).join(''))}</span>` : '';
    const who = !me && alias ? alias : m.f;
    return `<div class="msg${me ? ' me' : ''}"><small>${showName || !me ? esc(who) + ' · ' : ''}${fdt(m.ts)}${m.u ? $t(' · retiré') : ''}</small>${body}${react}</div>`;
  }

  // Liens manuels : { k, u } (u = pseudo, '' = « personne de mes listes ») et/ou { not: [pseudos exclus] }.
  // Après chaque décision, toutes les suggestions sont recalculées (une décision peut en débloquer d'autres).
  async function saveLink(acc, cid, u) {
    const k = acc + '|' + cid, prev = S.links.get(k) || {};
    const rec = { k };
    if (prev.not && prev.not.length) rec.not = prev.not.slice();
    if (typeof u === 'string') { rec.u = u; if (rec.not) rec.not = rec.not.filter(x => x !== u); }
    if (rec.u === undefined && !(rec.not && rec.not.length)) await E.delKeys(S.db, 'links', [k]);
    else await E.putOne(S.db, 'links', rec);
    await relink();
  }
  // « Ce n'est pas cette personne » : ce pseudo est exclu pour cette conversation, les autres pistes restent possibles
  async function excludeLink(acc, cid, u) {
    const k = acc + '|' + cid, prev = S.links.get(k) || {};
    const rec = { k, not: [...new Set([...(prev.not || []), u])] };
    if (typeof prev.u === 'string' && prev.u !== u) rec.u = prev.u;
    await E.putOne(S.db, 'links', rec);
    await relink();
  }
  async function relink() {
    await E.computeLinksAll(S.db);
    S.linkRev++;
    S.links = new Map((await E.getAll(S.db, 'links')).map(l => [l.k, l]));
    for (const a of S.accounts) { const x = S.A[a.u]; x.convs = await E.getAll(S.db, 'convs', E.prefix(a.u)); derive(x); }
    S.scoreCache = null;
  }
  const knownUsers = acc => {
    const x = S.A[acc], set = new Set(Object.keys(x.people));
    for (const [c, m] of Object.entries(x.rels)) if (c !== 'hashtags') for (const u of m.keys()) set.add(u);
    if (x.prevF) for (const u of x.prevF.keys()) set.add(u);
    for (const a of S.accounts) set.delete(a.u);
    return [...set];
  };
  const squeezeKey = s => E.nameKey(s).replace(/ /g, '');
  function pickThread(acc, u, done) {
    const x = S.A[acc], nu = E.norm(u), dn = S.dir.get(u) ? squeezeKey(S.dir.get(u)) : '';
    const sim = c => Math.max(dice(E.norm(c.other), nu), dice(E.norm(c.slug), nu), dn ? dice(squeezeKey(c.otherName || c.other), dn) : 0, c._sug === u ? 2 : 0);
    const list = x.convs.filter(c => !c.group && c._conf !== 'supprime').map(c => ({ c, s: sim(c) })).sort((a, b) => (a.c._u ? 1 : 0) - (b.c._u ? 1 : 0) || b.s - a.s || b.c.n - a.c.n);
    const sh = sheet($t('Relier à @') + u);
    sh.body.innerHTML = `<p class="faint">${$t`Choisis la conversation qui correspond à`} <span class="pii">@${esc(u)}</span>${$t`${S.dir.get(u) ? ' (' + esc(S.dir.get(u)) + ')' : ''} sur ${esc(accLabel(acc))}. Les plus ressemblantes sont en haut.`}</p>
      <label class="search">${ICON.search}<input type="search" placeholder="${$t`Nom affiché ou dossier`}" autocomplete="off"></label><div class="plist" data-pick></div>`;
    const box = $('.plist', sh.body), inp = $('input', sh.body);
    const draw = () => {
      const q = E.nameKey(inp.value);
      const rows = list.filter(({ c }) => !q || E.nameKey(c.other).includes(q) || E.nameKey(c.title).includes(q) || (c.folders || []).some(f => f.toLowerCase().includes(q))).slice(0, 80);
      box.innerHTML = rows.map(({ c }) => `<button class="prow" data-c="${esc(c.c)}">${avatar(c.other || c.c)}<div class="main"><div class="t"><span class="pii">${esc(c.title || c.other)}</span></div><div class="s">${$t`${pl(c.n, 'message', 'messages')} · dernier le ${fd(c.last)} · dossier ${esc(c.lastFolder || c.c)}`}</div></div>${c._u ? `<span class="badge"><span class="pii">@${esc(c._u)}</span></span>` : c._sug === u ? `<span class="badge warn">${$t`probable`}</span>` : ''}</button>`).join('') || `<p class="empty">${$t`Aucune conversation.`}</p>`;
    };
    inp.addEventListener('input', draw);
    box.addEventListener('click', async e => {
      const b = e.target.closest('[data-c]');
      if (!b) return;
      const c = x.convs.find(z => z.c === b.dataset.c);
      if (c._u && c._u !== u) {
        const ok = await dialog({ title: $t('Déjà reliée'), text: $t`Cette conversation est reliée à @${c._u}. La relier plutôt à @${u} ?`, buttons: [{ label: $t('Relier à @') + u, value: true, cls: 'pri' }, { label: $t('Annuler'), value: false }] });
        if (!ok) return;
      }
      await saveLink(acc, c.c, u);
      sh.close();
      toast($t('Conversation reliée à @') + u);
      done && done();
    });
    draw();
  }
  function pickUser(acc, c, done) {
    const pool = new Set([...knownUsers(acc), ...S.dir.keys()]);
    for (const a of S.accounts) pool.delete(a.u);
    const L = S.links.get(acc + '|' + c.c) || {}, not = new Set(L.not || []);
    const ok = squeezeKey(c.otherName || c.other), sl = E.norm(c.slug), on = E.norm(c.other);
    const sug = new Map((c.sugg || []).map(s => [s.u, s]));
    const ranked = [...pool].filter(u => !not.has(u)).map(u => {
      const nm = S.dir.get(u), nu = E.norm(u);
      const s = Math.max(dice(nu, sl), dice(nu, on), nm ? dice(squeezeKey(nm), ok) : 0);
      return { u, s: (sug.has(u) ? 10 + sug.get(u).sc : 0) + s };
    }).sort((p, q) => q.s - p.s);
    const sh = sheet(c.title || c.other);
    const cur = linkOf(acc, c);
    sh.body.innerHTML = `<p class="faint">${$t`Dossier « ${esc(c.lastFolder || c.c)} » · ${pl(c.n, 'message', 'messages')} · ${esc(accLabel(acc))}`}${cur.u ? ` · ${$t`actuellement :`} <span class="pii">@${esc(cur.u)}</span> (${esc((CONF[cur.conf] || ['?'])[0])})` : ''}${not.size ? ` · ${$t`exclus : ${[...not].map(u => '@' + esc(u)).join(', ')}`}` : ''}</p>
      <label class="search">${ICON.search}<input type="search" placeholder="${$t`Pseudo ou nom affiché`}" autocomplete="off" autocapitalize="off" spellcheck="false"></label>
      <div class="plist" data-pick></div>
      <div class="actions"><button class="btn sm" data-none>${$t`Ce n'est personne de mes listes`}</button>${typeof L.u === 'string' || not.size ? `<button class="btn sm" data-reset>${$t`Revenir au calcul automatique`}</button>` : ''}</div>`;
    const box = $('.plist', sh.body), inp = $('input', sh.body);
    const draw = () => {
      const raw = inp.value.trim().replace(/^@/, '').toLowerCase(), q = E.nameKey(raw);
      const rows = (raw ? ranked.filter(r => r.u.toLowerCase().includes(raw) || (q && S.dir.get(r.u) && E.nameKey(S.dir.get(r.u)).includes(q))) : ranked).slice(0, 40);
      let html = rows.map(r => { const s = sug.get(r.u); return `<button class="prow" data-u="${esc(r.u)}">${avatar(r.u)}<div class="main"><div class="t"><span class="pii">@${esc(r.u)}</span>${S.dir.get(r.u) ? ` <span class="faint pii">${esc(S.dir.get(r.u))}</span>` : ''}</div>${s ? `<div class="status">${evChips(s.ev)}</div>` : `<div class="s">${esc(statusSummary(r.u))}</div>`}</div></button>`; }).join('');
      if (raw && E.looksUser(raw) && !pool.has(raw)) html = `<button class="prow" data-u="${esc(raw)}">${avatar(raw)}<div class="main"><div class="t">${$t`Utiliser`} <span class="pii">@${esc(raw)}</span></div><div class="s">${$t`Pseudo absent de tes listes et de l'annuaire`}</div></div></button>` + html;
      box.innerHTML = html || `<p class="empty">${$t`Aucun pseudo.`}</p>`;
    };
    inp.addEventListener('input', draw);
    box.addEventListener('click', async e => {
      const r = e.target.closest('[data-u]');
      if (!r) return;
      await saveLink(acc, c.c, r.dataset.u);
      sh.close(); toast($t('Reliée à @') + r.dataset.u); done && done();
    });
    $('[data-none]', sh.body).addEventListener('click', async () => { await saveLink(acc, c.c, ''); sh.close(); toast($t('Notée : personne de tes listes')); done && done(); });
    const rs = $('[data-reset]', sh.body);
    if (rs) rs.addEventListener('click', async () => { await E.delKeys(S.db, 'links', [acc + '|' + c.c]); await relink(); sh.close(); toast($t('Calcul automatique rétabli')); done && done(); });
    draw();
  }
  function statusSummary(u) {
    const parts = [];
    for (const a of S.accounts) {
      const x = S.A[a.u];
      const s = x.F.has(u) && x.G.has(u) ? $t('Mutuel') : x.F.has(u) ? $t('Te suit') : x.G.has(u) ? $t('Tu le suis') : x.people[u] || x.byUser.has(u) ? $t('Interactions') : null;
      if (s) parts.push(S.accounts.length > 1 ? s + ' (' + accLabel(a.u) + ')' : s);
    }
    return parts.join(' · ') || (S.dir.has(u) ? $t("Dans l'annuaire") : $t('Aucune relation'));
  }

  /* ================= Activité et messages ================= */
  function sumHeat(sc, pick) { const out = new Array(168).fill(0); for (const x of sc) { const h = x.agg && pick(x.agg); if (h) h.forEach((v, i) => { out[i] += v; }); } return out; }
  function mergeTop(sc, pick, nTop) {
    const m = new Map();
    for (const x of sc) { const arr = x.agg && pick(x.agg); if (arr) for (const [k, v] of arr) m.set(k, (m.get(k) || 0) + v); }
    return [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, nTop);
  }
  const KINDS = LG.keep(() => [['all', $t('Tout')], ['like', $t('Likes')], ['comment', $t('Commentaires')], ['story', $t('Stories')], ['saved', $t('Enregistrements')]]);
  async function viewActivity() {
    if (!S.accounts.length) return emptyView($t("Importe une archive pour voir ton activité."));
    const sc = scope();
    const A = S.act;
    const tabs = `<div class="seg2" role="tablist">${[['msg', $t('Messages')], ['inter', $t('Interactions')], ['sait', $t("Ce qu'Instagram sait")]].map(([k, l]) => `<button role="tab" aria-selected="${A.tab === k}" class="${A.tab === k ? 'on' : ''}" data-atab="${k}">${l}</button>`).join('')}</div>`;
    if (A.tab === 'sait') {
      // Ce qu'Instagram sait de toi : centres d'intérêt, annonceurs, publicités, connexions, contacts
      main.innerHTML = `<div class="view">${tabs}<p class="hint">${$t`Lecture…`}</p></div>`;
      let h2 = '';
      for (const x of sc) h2 += `${sc.length > 1 ? `<h2 class="ttl">${esc($t(x.a.label) || $t('Compte'))}</h2>` : ''}${await knowsCards(x)}`;
      if (S.view !== 'activite' || S.act.tab !== 'sait') return;
      main.innerHTML = `<div class="view" id="sait">${tabs}<p class="lede">${$t`Comment Instagram te range pour choisir ce qu'il te montre, et ce qu'il garde de tes connexions.`}</p>${h2}</div>`;
      applyWidths(main);
      return;
    }
    if (!sc.some(x => x.agg)) { main.innerHTML = `<div class="view">${tabs}<p class="empty">${$t`Aucune activité importée : importe un export complet ou partiel depuis les Réglages.`}</p></div>`; return; }
    let h = `<div class="view">${tabs}`;
    const t = sumTotals(sc);
    if (A.tab === 'inter') {
      h += `<div class="kv big3"><div><b>${n(t.like)}</b><span>${$t`likes donnés`}</span></div><div><b>${n(t.comment)}</b><span>${$t`commentaires`}</span></div><div><b>${n(t.story)}</b><span>${$t`réactions aux stories`}</span></div></div>`;
      h += bilanCard(sc);
      h += `<div class="card"><h2>${$t`Quand tu es actif`}</h2><p class="faint">${$t`Likes, commentaires, réactions et enregistrements, à l'heure de ton téléphone.`}</p>${heatHTML(sumHeat(sc, g => g.heat), 'heat-a', $t('interactions'))}</div>`;
      h += `<div class="card"><h2>${$t`Mois par mois`}</h2><div class="chips small">${KINDS.map(([k, l]) => `<button class="chip${A.kind === k ? ' on' : ''}" data-akind="${k}">${l}</button>`).join('')}</div><div class="chart" id="bars-a"></div></div>`;
      for (const [key, title, unit] of [['topLike', $t('Les comptes que tu likes le plus'), $t('likes')], ['topComment', $t('Ceux que tu commentes le plus'), $t('commentaires')], ['topStory', $t('Tes réactions aux stories'), $t('réactions')]]) {
        const top = mergeTop(sc, g => g[key], 10);
        if (!top.length) continue;
        const max = top[0][1];
        h += `<div class="card"><h2>${title}</h2><div class="plist">${top.map(([u, v]) => `<button class="prow" data-u="${esc(u)}">${avatar(u)}<div class="main">${nameT(u)}${nameSub(u)}<div class="bar-track"><i data-w="${(100 * v) / max}"></i></div></div><span class="end num">${n(v)} ${unit}</span></button>`).join('')}</div></div>`;
      }
      if (t.view) h += `<p class="hint">${$t`${pl(t.view, 'publication vue', 'publications vues')} enregistrées par Instagram, comptées à part (Instagram ne garde que les plus récentes).`}</p>`;
      const an = sc.reduce((s2, x) => { const a2 = (x.agg && x.agg.anon) || {}; for (const k in a2) s2 += a2[k]; return s2; }, 0);
      if (an) h += `<p class="hint">${$t`${pl(an, 'élément', 'éléments')} sans auteur identifiable (compte supprimé ou fichier sans pseudo) : ${an > 1 ? $t('comptés') : $t('compté')} dans les totaux, les heures et les mois, mais pas dans les classements de personnes.`}</p>`;
    } else {
      h += `<div class="kv big3"><div><b>${n(t.msgs)}</b><span>${$t`messages`}</span></div><div><b>${n(t.mine)}</b><span>${$t`envoyés par toi`}</span></div><div><b>${n(t.threads)}</b><span>${$t`conversations`}</span></div></div>`;
      h += searchCardHTML(sc);
      const T = deepOf(sc);
      h += dynamicsCard(T, sc) + styleCard(T, sc) + recordsCard(T);
      h += `<div class="card"><h2>${$t`Messages par mois`}</h2><div class="chart" id="bars-m"></div></div>`;
      h += epochsCard(sc) + lostCard(sc) + ghostCard(sc) + clockCard(sc, A.clock);
      const words = mergeTop(sc, g => (A.words === 'mine' ? g.msg.wordsMine : g.msg.wordsAll), 40);
      h += `<div class="card"><h2>${$t`Mots les plus fréquents`}</h2><div class="chips small"><button class="chip${A.words === 'mine' ? ' on' : ''}" data-aw="mine">${$t`Les miens`}</button><button class="chip${A.words === 'all' ? ' on' : ''}" data-aw="all">${$t`Tous`}</button></div>
        <div class="words">${words.map(([w, v]) => `<button class="word" data-word="${esc(w)}">${esc(w)} <b>${n(v)}</b></button>`).join('') || `<p class="faint">${$t`Aucun mot.`}</p>`}</div><p class="faint">${nbspFr($t('Les mots courts et les mots vides du français (« le », « pour », « avec »…) sont exclus. Appuie sur un mot pour le chercher.'))}</p></div>`;
      const emo = mergeTop(sc, g => (A.emo === 'mine' ? g.msg.emoMine : g.msg.emoAll), 24);
      h += `<div class="card"><h2>${$t`Emojis les plus utilisés`}</h2><div class="chips small"><button class="chip${A.emo === 'mine' ? ' on' : ''}" data-ae="mine">${$t`Les miens`}</button><button class="chip${A.emo === 'all' ? ' on' : ''}" data-ae="all">${$t`Tous`}</button></div>
        <div class="emos">${emo.map(([e, v]) => `<div><span class="e">${esc(emoShow(e))}</span><b>${n(v)}</b></div>`).join('') || `<p class="faint">${$t`Aucun emoji.`}</p>`}</div></div>`;
      const convs = sc.flatMap(x => x.convs.map(c => ({ x, c }))).sort((a, b) => (b.c.n || 0) - (a.c.n || 0));
      h += `<div class="card"><h2>${$t`Conversations`}</h2>${quipP(E.quip('ecrase', topConvData(sc)))}<label class="search">${ICON.search}<input id="cq" type="search" placeholder="${$t`Filtrer par nom`}" autocomplete="off"></label><div class="plist" id="clist"></div></div>`;
      for (const x of sc) h += convLinkCard(x);
      S.convList = convs;
    }
    h += '</div>';
    main.innerHTML = h;
    applyWidths(main);
    placeHourLabels(main);
    if (A.tab === 'inter') {
      const months = {};
      for (const x of sc) if (x.agg) for (const [k, mo] of Object.entries(x.agg.monthly)) {
        const v = A.kind === 'all' ? Object.entries(mo).reduce((s, [kk, vv]) => s + (kk === 'view' ? 0 : vv), 0)
          : A.kind === 'like' ? (mo.like || 0) + (mo.like_c || 0) : A.kind === 'story' ? (mo.story || 0) + (mo.story_like || 0) : mo[A.kind] || 0;
        months[k] = (months[k] || 0) + v;
      }
      drawBars($('#bars-a'), months, $t('interactions'));
    } else {
      const months = {};
      for (const x of sc) if (x.agg) for (const [k, v] of Object.entries(x.agg.msg.months)) months[k] = (months[k] || 0) + v[0] + v[1];
      drawBars($('#bars-m'), months, $t('messages'));
      drawConvList('');
      if (A.q) runSearch(A.q);
    }
  }
  function drawConvList(q) {
    const box = $('#clist');
    if (!box) return;
    const nq = E.norm(q);
    const rows = S.convList.filter(({ c }) => !nq || E.norm(c.title).includes(nq) || E.norm(c.other).includes(nq));
    box.innerHTML = moreList(rows.map(({ x, c }) => `<button class="prow" data-oc="${esc(x.a.u)}" data-c="${esc(c.c)}">${avatar(c.other || c.c)}<div class="main"><div class="t"><span class="pii">${esc(c.title || c.other)}</span></div><div class="s">${$t`${pl(c.n || 0, 'message', 'messages')} · ${c.group ? $t('groupe') : c._u ? '<span class="pii">@' + esc(c._u) + '</span>' : $t('non reliée')}${multi() ? ' · ' + esc(accLabel(x.a.u)) : ''} · dernier le ${fd(c.last)}`}</div></div></button>`), q ? 60 : 15) || `<p class="empty">${q ? $t('Aucune conversation à ce nom.') : $t('Aucune conversation.')}</p>`;
  }

  // Recherche : texte normalisé de tous les messages, écrit d'un bloc à l'import, parcouru en entier
  async function loadCorpus(accs) {
    for (const a of accs) if (!S.corpus[a]) S.corpus[a] = (await E.kvGet(S.db, 'corpus|' + a)) || { text: '', off: new Uint32Array(0), ci: new Uint32Array(0), ts: new Uint32Array(0), o: new Uint16Array(0), convs: [] };
  }
  // Recherche : tous les termes dans le même message ; filtres personne (conversation), année, auteur ; apparitions comptées
  // Vocabulaire réel d'un compte (mots distincts de ses messages) : sert à l'orthographe approchante
  function vocabOf(accs) {
    const v = new Set();
    for (const a of accs) { if (!S.vocab[a]) S.vocab[a] = E.buildVocab(S.corpus[a].text); for (const w of S.vocab[a]) v.add(w); }
    return v;
  }
  const searchOpts = () => ({ mode: S.ui.smode === 'contains' ? 'contains' : 'word', fuzzy: !!S.ui.fuzzy });
  function searchCorpus(q, accs, f, limit) {
    f = f || {};
    const opts = searchOpts();
    const plan = E.searchPlan(q, opts, opts.fuzzy ? vocabOf(accs) : null);
    if (!plan) return { total: 0, occ: 0, hits: [], plan: null };
    const [ca, cc] = f.conv ? [f.conv.slice(0, f.conv.indexOf('|')), f.conv.slice(f.conv.indexOf('|') + 1)] : [null, null];
    const t0 = f.year ? new Date(+f.year, 0, 1).getTime() / 1000 : null, t1 = f.year ? new Date(+f.year + 1, 0, 1).getTime() / 1000 : null;
    const hits = [];
    let total = 0, occ = 0;
    for (const a of accs) {
      if (ca && a !== ca) continue;
      const C = S.corpus[a];
      const ci0 = cc ? C.convs.indexOf(cc) : null;
      if (cc && ci0 < 0) continue;
      const r = E.searchIn(C, plan, { ci: ci0, t0, t1, who: f.who });
      total += r.total; occ += r.occ;
      for (const h of r.hits) hits.push({ a, i: h.i, ts: h.ts });
    }
    hits.sort((x, y) => y.ts - x.ts);
    return { total, occ, hits: hits.slice(0, limit || 80), plan };
  }
  let searchT = 0;
  async function runSearch(q) {
    const box = $('#mres');
    if (!box) return;
    S.act.q = q;
    if (!q.trim()) { box.innerHTML = ''; return; }
    const accs = scope().map(x => x.a.u);
    const t0 = performance.now();
    if (accs.some(a => !S.corpus[a])) { box.innerHTML = `<p class="hint">${$t`Préparation de la recherche…`}</p>`; await loadCorpus(accs); }
    const A = S.act;
    if (S.ui.fuzzy && accs.some(a => !S.vocab[a])) box.innerHTML = `<p class="hint">${$t`Préparation de l'orthographe approchante…`}</p>`;
    const r = searchCorpus(q, accs, { conv: A.sconv, year: A.syear, who: A.swho }, 80);
    A.plan = r.plan;
    const ms = Math.round(performance.now() - t0);
    const recs = await Promise.all(r.hits.map(hh => { const C = S.corpus[hh.a]; return E.getOne(S.db, 'msg', [hh.a, C.convs[C.ci[hh.i]], C.ts[hh.i], C.o[hh.i]]).then(m => ({ hh, m, c: C.convs[C.ci[hh.i]] })); }));
    if ($('#mq') && $('#mq').value !== q) return;
    box.dataset.q = q;
    box.innerHTML = `<p class="search-count">${$t`<b>${pl(r.occ, 'apparition', 'apparitions')}</b> dans ${pl(r.total, 'message', 'messages')}`}${r.total > r.hits.length ? ` · ${$t`${n(r.hits.length)} plus récents affichés`}` : ''} <span class="faint">· ${$t`${ms} ms`}</span></p>` +
      recs.filter(z => z.m).map(({ hh, m, c }) => {
        const x = S.A[hh.a], conv = x.convs.find(z => z.c === c) || { title: c };
        return `<button class="hit" data-ctx="${esc(hh.a)}|${esc(c)}|${num(m.ts)}|${num(m.o)}"><span class="faint pii">${esc(convName(conv))}${multi() ? ' · ' + esc(accLabel(hh.a)) : ''}</span>${msgBubble(m, x.self, true, r.plan, conv.group ? null : conv.other)}</button>`;
      }).join('');
  }
  function searchCardHTML(sc) {
    const A = S.act;
    const convs = sc.flatMap(x => x.convs.filter(c => c.n).map(c => ({ x, c }))).sort((a, b) => b.c.n - a.c.n).slice(0, 200);
    const years = [...new Set(sc.flatMap(x => Object.keys((x.agg && x.agg.msg && x.agg.msg.months) || {}).map(k => k.slice(0, 4))))].sort().reverse();
    return `<div class="card"><h2>${$t`Chercher dans tes messages`}</h2><label class="search">${ICON.search}<input id="mq" type="search" placeholder="${$t`Un mot, une phrase (accents facultatifs)`}" autocomplete="off" spellcheck="false" value="${esc(A.q)}"></label>
      <div class="filters"><label class="field">${$t`Personne`}<select data-sf="sconv"${A.sconv ? ' class="pii"' : ''}><option value="">${$t`Toutes`}</option>${convs.map(({ x, c }) => `<option value="${esc(x.a.u + '|' + c.c)}"${A.sconv === x.a.u + '|' + c.c ? ' selected' : ''}>${esc(convName(c))}</option>`).join('')}</select></label>
      <label class="field">${$t`Année`}<select data-sf="syear"><option value="">${$t`Toutes`}</option>${years.map(y => `<option${A.syear === y ? ' selected' : ''}>${y}</option>`).join('')}</select></label></div>
      <div class="chips small">${[['all', $t('Tout le monde')], ['me', $t('Moi')], ['them', $t("L'autre")]].map(([k, l]) => `<button class="chip${A.swho === k ? ' on' : ''}" data-swho="${k}">${l}</button>`).join('')}</div>
      <div class="chips small sopts">${[['word', $t('Mot entier')], ['contains', $t('Contient')]].map(([k, l]) => `<button class="chip${(S.ui.smode === 'contains' ? 'contains' : 'word') === k ? ' on' : ''}" data-smode="${k}">${l}</button>`).join('')}<button class="chip${S.ui.fuzzy ? ' on' : ''}" data-sfuzzy aria-pressed="${!!S.ui.fuzzy}">${$t`Orthographe approchante`}</button></div>
      <details class="fold"><summary class="faint">${$t`Comment la recherche trouve les mots`}</summary><p class="faint">${nbspFr($t('Majuscules et accents ne comptent pas (« e » trouve « é », « c » trouve « ç »). Mot entier : « ami » ne remonte pas dans « amitié », mais trouve « l\'ami ». « Contient » trouve aussi les bouts de mots. Orthographe approchante : pluriels, et une faute de frappe à partir de 5 lettres, parmi les mots de tes propres messages.'))}</p></details>
      <div id="mres"></div></div>`;
  }

  /* ================= Analyse des messages (4.0) ================= */
  // Durées lisibles : délais de réponse, silences
  function fmtDur(sec) {
    if (sec == null) return '—';
    if (sec < 60) return $t("moins d'une minute");
    if (sec < 3600) return $t`${Math.round(sec / 60)} min`;
    if (sec < 86400) { const h = Math.floor(sec / 3600), m = Math.round((sec % 3600) / 60); return m ? $t`${h} h ${String(m).padStart(2, '0')}` : $t`${h} h`; }
    const d = Math.round(sec / 86400);
    if (d < 60) return pl(d, 'jour', 'jours');
    const mo = Math.round(d / 30.44);
    return mo < 24 ? $t`${mo} mois` : $t`${LG.n(Math.round(mo / 12 * 10) / 10)} ans`;
  }
  const pct = (a, b) => (b ? Math.round((100 * a) / b) : 0);
  // Nom affiché d'un pseudo : annuaire local d'abord, puis le nom vu dans une conversation reliée
  function displayName(u) {
    if (!u) return '';
    if (S.dir.has(u)) return S.dir.get(u);
    for (const a of S.accounts) { const cs = S.A[a.u] && S.A[a.u].byUser.get(u); if (cs) for (const c of cs) if (c.otherName) return c.otherName; }
    return '';
  }
  // Une personne : son vrai nom en gros (annuaire, ou nom vu dans une conversation reliée), le pseudo dessous
  const nameT = u => `<div class="t pii">${esc(displayName(u) || '@' + u)}</div>`;
  const nameS = u => (displayName(u) ? `<span class="pii">@${esc(u)}</span> · ` : '');
  const nameSub = u => (displayName(u) ? `<div class="s"><span class="pii">@${esc(u)}</span></div>` : '');
  const convName = c => (c._u ? displayName(c._u) || '@' + c._u : c.title || c.other || $t('Conversation'));
  const convNameOf = c => convName(c);
  // Totaux fusionnés des comptes affichés (les délais médians restent par compte : une médiane ne s'additionne pas)
  function deepOf(sc) {
    const T = { sent: 0, recv: 0, relMe: 0, relThem: 0, wordsMe: 0, wordsThem: 0, lenMe: 0, nLenMe: 0, lenThem: 0, nLenThem: 0, night: 0, nightMe: 0, laughMe: 0, laughThem: 0, fmt: {}, longest: null, streak: null, silence: null, bestDay: null, rt: [] };
    for (const x of sc) {
      const d = x.agg && x.agg.deep;
      if (!d) continue;
      for (const k of ['sent', 'recv', 'relMe', 'relThem', 'wordsMe', 'wordsThem', 'lenMe', 'nLenMe', 'lenThem', 'nLenThem', 'night', 'nightMe', 'laughMe', 'laughThem']) T[k] += d[k] || 0;
      for (const [f, v] of Object.entries(d.fmt || {})) T.fmt[f] = (T.fmt[f] || 0) + v;
      const tag = o => o && Object.assign({ a: x.a.u }, o);
      if (d.longest && (!T.longest || d.longest.n > T.longest.n)) T.longest = tag(d.longest);
      if (d.streak && (!T.streak || d.streak.n > T.streak.n)) T.streak = tag(d.streak);
      if (d.silence && (!T.silence || d.silence.s > T.silence.s)) T.silence = tag(d.silence);
      if (d.bestDay && (!T.bestDay || d.bestDay.n > T.bestDay.n)) T.bestDay = tag(d.bestDay);
      T.rt.push({ a: x.a.u, me: d.rtMe, them: d.rtThem, nMe: d.nRtMe, nThem: d.nRtThem });
    }
    T.avgMe = T.nLenMe ? Math.round(T.lenMe / T.nLenMe) : 0;
    T.avgThem = T.nLenThem ? Math.round(T.lenThem / T.nLenThem) : 0;
    T.has = sc.some(x => x.agg && x.agg.deep);
    return T;
  }
  const convOf = (acc, c) => (S.A[acc] ? S.A[acc].convs.find(z => z.c === c) : null);
  const FMT_TXT = LG.keep(() => ({ texte: $t('textes'), vocal: $t('messages vocaux'), photo: $t('photos'), video: $t('vidéos'), reel: $t('reels partagés'), publication: $t('publications partagées'), story: $t('stories partagées'), lien: $t('liens'), sticker: $t('autocollants'), gif: 'GIF', appel: $t('appels'), autre: $t('autres') }));
  // Pages et romans : ordres de grandeur, annoncés comme tels
  const WORDS_PAGE = 250, WORDS_NOVEL = 80000;
  function dynamicsCard(T, sc) {
    const tot = T.sent + T.recv;
    if (!tot) return '';
    const rt = T.rt.filter(r => r.nMe || r.nThem);
    return `<div class="card"><h2>${$t`Dynamique`}</h2>
      <div class="kv"><div><b>${$t`${pct(T.sent, tot)} %`}</b><span>${$t`des messages viennent de toi`}</span></div><div><b>${n(T.relMe)} / ${n(T.relThem)}</b><span>${$t`relances après 2 jours de silence\u00a0: toi / les autres`}</span></div>
      ${rt.length === 1 ? `<div><b>${fmtDur(rt[0].me)}</b><span>${$t`ton délai de réponse médian`}</span></div>` : ''}</div>
      ${rt.length ? `<table class="tbl"><thead><tr><th>${$t`Délai de réponse médian`}</th><th>${$t`toi`}</th><th>${$t`les autres`}</th></tr></thead><tbody>${rt.map(r => `<tr><th>${esc(rt.length > 1 ? accLabel(r.a) : $t('conversations à deux'))}</th><td class="num">${fmtDur(r.me)}</td><td class="num">${fmtDur(r.them)}</td></tr>`).join('')}</tbody></table>` : ''}
      <p class="faint">${$t`Délai : entre un message de l'autre et ta réponse, dans les conversations à deux. Au-delà de 2 jours, ce n'est plus une réponse mais une relance.`}</p></div>`;
  }
  function styleCard(T, sc) {
    const tot = T.sent + T.recv;
    if (!tot) return '';
    const fm = Object.entries(T.fmt).sort((a, b) => b[1] - a[1]);
    const ftot = fm.reduce((t, [, v]) => t + v, 0) || 1;
    const lc = T.longest && convOf(T.longest.a, T.longest.c);
    const nightConvs = sc.flatMap(x => x.convs.filter(c => !c.group && c.deep && c.deep.night).map(c => ({ x, c }))).sort((a, b) => b.c.deep.night - a.c.deep.night).slice(0, 5);
    const pages = Math.round(T.wordsMe / WORDS_PAGE), novels = T.wordsMe / WORDS_NOVEL;
    const htags = sc.reduce((m, x) => { for (const [t, v] of ((x.agg && x.agg.htags && x.agg.htags.top) || [])) m.set(t, (m.get(t) || 0) + v); return m; }, new Map());
    const tagged = sc.reduce((t, x) => t + ((x.agg && x.agg.htags && x.agg.htags.tagged) || 0), 0), liked = sc.reduce((t, x) => t + ((x.agg && x.agg.htags && x.agg.htags.likes) || 0), 0);
    return `<div class="card"><h2>${$t`Style et habitudes`}</h2>
      <div class="kv two"><div><b>${n(T.avgMe)}</b><span>${$t`caractères par message (toi), ${n(T.avgThem)} pour les autres`}</span></div><div><b>${n(T.wordsMe)}</b><span>${$t`mots écrits par toi ≈ ${n(pages)} pages${novels >= 0.1 ? `, ${LG.n(Math.round(novels * 10) / 10)} ${word(novels >= 2 ? 2 : 1, 'roman', 'romans')}` : ''}`}</span></div><div><b>${$t`${pct(T.nightMe, T.sent)} %`}</b><span>${$t`de tes messages entre minuit et 5 h`}</span></div></div>
      <div class="kv"><div><b>${n(T.laughMe)}</b><span>${$t`rires de ta part (mdr, ptdr, haha, 😂…)`}</span></div><div><b>${n(T.laughThem)}</b><span>${$t`rires des autres`}</span></div><div><b>${n(T.wordsThem)}</b><span>${$t`mots reçus`}</span></div></div>
      ${quipP(E.quip('nuit', { n: T.nightMe, tot: T.sent, quoi: $t('messages') }))}
      <details class="fold"><summary class="faint">${$t`Formats, plus long message, complices de nuit${htags.size ? $t(', mots-dièse') : ''}`}</summary>
        <h3 class="sec">${$t`Formats`}</h3><div class="plist">${fm.map(([f, v]) => `<div class="frow"><div class="main"><div class="t">${esc(FMT_TXT[f] || f)}</div><div class="bar-track"><i data-w="${(100 * v) / ftot}"></i></div></div><div class="end num">${n(v)}</div></div>`).join('')}</div>
        ${T.longest ? `<h3 class="sec">${$t`Plus long message`}</h3><button class="frow" data-ctx="${esc(T.longest.a)}|${esc(T.longest.c)}|${num(T.longest.ts)}|${num(T.longest.o)}"><div class="main"><div class="t">${$t`${n(T.longest.n)} caractères, ${T.longest.me ? $t('de toi') : $t('reçu')}`}</div><div class="faint pii">${esc(lc ? convName(lc) : '')} · ${fd(T.longest.ts)}</div></div><div class="end">${$t`Voir ›`}</div></button>` : ''}
        ${nightConvs.length ? `<h3 class="sec">${$t`Complices de nuit`}</h3><div class="plist">${nightConvs.map(({ x, c }) => `<button class="frow" data-oc="${esc(x.a.u)}" data-c="${esc(c.c)}"><div class="main"><div class="t pii">${esc(convName(c))}</div><div class="faint">${$t`${pct(c.deep.night, c.deep.sent + c.deep.recv)} % de vos messages entre minuit et 5 h`}</div></div><div class="end num">${n(c.deep.night)}</div></button>`).join('')}</div>` : ''}
        ${htags.size ? `<h3 class="sec">${$t`Mots-dièse des publications aimées`}</h3><div class="words">${[...htags].sort((a, b) => b[1] - a[1]).slice(0, 30).map(([t, v]) => `<span class="word">#${esc(t)} <b>${n(v)}</b></span>`).join('')}</div>` : liked ? `<p class="faint">${$t`Mots-dièse des publications aimées : réimporte ton archive pour les lire (c'est la seule donnée que les versions précédentes ne gardaient pas ; rien ne sera dupliqué).`}</p>` : ''}
        ${htags.size && tagged < liked ? `<p class="faint">${$t`Lus sur ${n(tagged)} publications aimées ou enregistrées sur ${n(liked)}.`}</p>` : ''}
      </details>
      <p class="faint">${$t`Pages et romans : ordres de grandeur (≈ ${WORDS_PAGE} mots par page, ≈ ${n(WORDS_NOVEL)} mots par roman).`}</p></div>`;
  }
  function recordsCard(T) {
    if (!T.streak && !T.bestDay && !T.silence) return '';
    const sc_ = T.streak && convOf(T.streak.a, T.streak.c), bc = T.bestDay && T.bestDay.c && convOf(T.bestDay.a, T.bestDay.c), si = T.silence && convOf(T.silence.a, T.silence.c);
    return `<div class="card" id="records"><h2>${$t`Records`}</h2><div class="plist">
      ${T.streak ? `<button class="frow cap" data-oc="${esc(T.streak.a)}" data-c="${esc(T.streak.c)}"><div class="main"><div class="t">${pl(T.streak.n, 'jour de suite', 'jours de suite')}</div><div class="faint"><span class="pii">${esc(sc_ ? convName(sc_) : '')}</span> · ${$t`du ${fday(T.streak.from)} au ${fday(T.streak.to)}`}</div>${quipP(E.quip('serie', { n: T.streak.n }))}</div><div class="end">${$t`Plus longue série`}</div></button>` : ''}
      ${T.bestDay ? `<div class="frow cap"><div class="main"><div class="t">${$t`${pl(T.bestDay.n, 'message', 'messages')} en une journée`}</div><div class="faint">${esc(DAYF.format(new Date(T.bestDay.date + 'T12:00:00')))}${bc ? ` · ${$t`surtout avec`} <span class="pii">${esc(convName(bc))}</span>` : ''}</div>${quipP(E.quip('rafale', { n: T.bestDay.n, quoi: $t('messages') }))}</div><div class="end">${$t`Journée la plus bavarde`}</div></div>` : ''}
      ${T.silence ? `<button class="frow cap" data-ctx="${esc(T.silence.a)}|${esc(T.silence.c)}|${num(T.silence.to)}|0"><div class="main"><div class="t">${$t`${fmtDur(T.silence.s)} de silence`}</div><div class="faint"><span class="pii">${esc(si ? convName(si) : '')}</span> · ${$t`du ${fd(T.silence.from)} au ${fd(T.silence.to)}, brisé par ${T.silence.me ? $t('toi') : $t("l'autre")}`}</div></div><div class="end">${$t`Plus long silence brisé`}</div></button>` : ''}
    </div></div>`;
  }
  // Mes époques : les trois conversations les plus actives de chaque année
  function epochsCard(sc) {
    const years = new Map();
    for (const x of sc) for (const c of x.convs) for (const [k, v] of Object.entries(c.months || {})) {
      const y = k.slice(0, 4);
      if (!years.has(y)) years.set(y, new Map());
      const m = years.get(y), key = x.a.u + '|' + c.c;
      m.set(key, (m.get(key) || 0) + v[0] + v[1]);
    }
    if (!years.size) return '';
    const rows = [...years.keys()].sort().reverse().map(y => {
      const top = [...years.get(y)].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, v]) => { const [a, cc] = [k.slice(0, k.indexOf('|')), k.slice(k.indexOf('|') + 1)]; const c = convOf(a, cc); return c ? `<button class="epo" data-oc="${esc(a)}" data-c="${esc(cc)}"><span class="pii">${esc(convName(c))}</span> <b>${n(v)}</b></button>` : ''; }).join('');
      return `<div class="epoch"><div class="ey">${esc(y)}</div><div class="el">${top}</div></div>`;
    }).join('');
    return `<div class="card"><h2>${$t`Mes époques`}</h2><p class="faint">${$t`Tes trois conversations les plus actives, année par année.`}</p><div class="epochs">${rows}</div></div>`;
  }
  // Proches perdus de vue : beaucoup d'échanges autrefois, plus rien depuis six mois (par rapport à ton dernier message importé)
  function lostItems(sc) {
    const ref = Math.max(0, ...sc.map(x => (x.agg && x.agg.msg && x.agg.msg.last) || 0));
    if (!ref) return [];
    return sc.flatMap(x => x.convs.filter(c => !c.group && c._conf !== 'moi' && (c.n || 0) >= 100 && c.last && ref - c.last >= 182 * 86400).map(c => ({ x, c })))
      .sort((a, b) => b.c.n - a.c.n);
  }
  function lostCard(sc) {
    const L = lostItems(sc);
    if (!L.length) return '';
    return `<div class="card"><h2>${$t`Proches perdus de vue`}</h2><p class="faint">${$t`Au moins 100 messages échangés, et plus rien depuis six mois ou plus (par rapport à ton dernier message importé).`}</p>
      <div class="plist">${moreList(L.map(({ x, c }) => `<button class="frow" data-oc="${esc(x.a.u)}" data-c="${esc(c.c)}"><div class="main"><div class="t pii">${esc(convName(c))}</div><div class="faint">${$t`${pl(c.n, 'message', 'messages')} · dernier le ${fd(c.last)}`}</div></div><div class="end">${fmtDur(Math.max(...sc.map(y => (y.agg && y.agg.msg && y.agg.msg.last) || 0)) - c.last)}</div></button>`), 8)}</div></div>`;
  }
  const interacted = p => !!p && (p.like + p.like_c + p.comment + p.story + p.story_like + p.saved) > 0;
  // Abonnements fantômes : suivis depuis plus d'un an, sans aucun like, commentaire, réaction ni message de ta part
  function ghostItems(sc) {
    const out = new Map();
    for (const x of sc) {
      if (!x.relSnap) continue;
      const ref = E.snapTime(x.relSnap.date);
      for (const [u, ts] of x.G) {
        if (!ts || ref - ts < 365 * 86400) continue;
        if (interacted(x.people[u])) continue;
        if (x.byUser.has(u)) continue;
        const e = out.get(u);
        if (!e || ts < e.ts) out.set(u, { u, ts, back: x.F.has(u), accs: [x.a.u] });
      }
    }
    // Interagi depuis l'autre compte : pas un fantôme
    for (const [u] of [...out]) if (sc.some(x => interacted(x.people[u]) || x.byUser.has(u))) out.delete(u);
    return [...out.values()].sort((a, b) => a.ts - b.ts);
  }
  function ghostCard(sc) {
    const G = ghostItems(sc);
    if (!G.length) return '';
    return `<button class="card tile" data-act="ghosts"><span class="l">${$t`Abonnements fantômes`}</span><span class="v">${n(G.length)}</span><span class="d">${$t`Comptes suivis depuis plus d'un an sans jamais un like, un commentaire, une réaction ni un message de ta part${G.some(g => g.back) ? $t`, dont ${n(G.filter(g => g.back).length)} qui te suivent` : ''}.`}</span></button>`;
  }
  // Ton horloge vue par Instagram : 7 jours × 24 heures, par source
  const CLOCK_SRC = LG.keep(() => [['all', $t('Tout')], ['msg', $t('Messages')], ['login', $t('Connexions')], ['like', $t('Likes')], ['story', $t('Stories')]]);
  function clockArr(sc, src) {
    const out = new Array(168).fill(0);
    for (const x of sc) { const ck = x.agg && x.agg.clock; if (!ck) continue; for (const k of src === 'all' ? ['msg', 'login', 'like', 'story'] : [src]) (ck[k] || []).forEach((v, i) => { out[i] += v; }); }
    return out;
  }
  function clockCard(sc, src) {
    if (!sc.some(x => x.agg && x.agg.clock)) return '';
    const unit = { all: $t('évènements'), msg: $t('messages envoyés'), login: $t('connexions'), like: $t('likes'), story: $t('réactions aux stories') }[src];
    return `<div class="card" id="clock-card"><h2>${$t`Ton horloge vue par Instagram`}</h2><p class="faint">${$t`Tes messages envoyés, connexions, likes et réactions aux stories, jour par jour et heure par heure.`}</p>
      <div class="chips small">${CLOCK_SRC.map(([k, l]) => `<button class="chip${k === src ? ' on' : ''}" data-clock="${k}">${l}</button>`).join('')}</div>${heatHTML(clockArr(sc, src), 'heat-clock', unit)}</div>`;
  }
  // Équilibre d'une relation : jauge de 0 (surtout l'autre) à 1 (surtout toi)
  function mergeDeep(list) {
    const D = { sent: 0, recv: 0, relMe: 0, relThem: 0, rtMe: null, rtThem: null, nRtMe: 0, nRtThem: 0 };
    let wMe = 0, wThem = 0;
    for (const d of list) {
      D.sent += d.sent; D.recv += d.recv; D.relMe += d.relMe; D.relThem += d.relThem;
      // Plusieurs conversations : médianes pondérées par leur nombre de réponses (approximation annoncée)
      if (d.rtMe != null) { D.rtMe = ((D.rtMe || 0) * wMe + d.rtMe * d.nRtMe) / Math.max(1, wMe + d.nRtMe); wMe += d.nRtMe; }
      if (d.rtThem != null) { D.rtThem = ((D.rtThem || 0) * wThem + d.rtThem * d.nRtThem) / Math.max(1, wThem + d.nRtThem); wThem += d.nRtThem; }
    }
    D.nRtMe = wMe; D.nRtThem = wThem;
    return D;
  }
  function gaugeHTML(D, who, extra) {
    const b = E.relationBalance(D);
    if (!b) return '';
    const v = b.v, txt = v > 0.58 ? $t('C\'est surtout toi qui portes la conversation') : v < 0.42 ? $t`C'est surtout ${who} qui porte la conversation` : $t('Une relation plutôt équilibrée');
    const PART = { messages: $t('part des messages envoyés par toi'), relances: $t('part des relances lancées par toi'), délais: $t('rapidité de tes réponses face aux siennes') };
    return `<div class="gauge"><div class="gt"><b>${esc(txt)}</b></div><div class="gbar" role="img" aria-label="${$t`${esc(txt)} : ${Math.round(v * 100)} sur 100`}"><i class="gmid"></i><i class="gdot" data-gl="${(v * 100).toFixed(1)}"></i></div>
      <div class="gl"><span class="pii">${$t`Surtout ${esc(who)}`}</span><span>${$t`équilibre`}</span><span>${$t`Surtout toi`}</span></div>
      <details class="fold"><summary class="faint">${$t`Comment c'est calculé`}</summary><p class="faint">${$t`Moyenne de : ${b.parts.map(([k, x]) => `${PART[k]} (${Math.round(x * 100)} %)`).join(', ')}. 50 % = autant l'un que l'autre.`}${extra ? ' ' + extra : ''}</p></details></div>`;
  }
  function convStatsHTML(cs, who, p) {
    const ds = cs.map(c => c.deep).filter(Boolean);
    if (!ds.length) return '';
    const D = mergeDeep(ds), tot = D.sent + D.recv;
    const streak = ds.reduce((b, d) => (d.streak && (!b || d.streak.n > b.n) ? d.streak : b), null);
    const sil = ds.reduce((b, d) => (d.silence && (!b || d.silence.s > b.s) ? d.silence : b), null);
    const night = ds.reduce((t, d) => t + d.night, 0), lMe = ds.reduce((t, d) => t + d.laughMe, 0), lTh = ds.reduce((t, d) => t + d.laughThem, 0);
    const fmt = {};
    for (const d of ds) for (const [f, v] of Object.entries(d.fmt || {})) fmt[f] = (fmt[f] || 0) + v;
    const hors = p ? [p.like + p.like_c ? pl(p.like + p.like_c, 'like', 'likes') : '', p.comment ? pl(p.comment, 'commentaire', 'commentaires') : '', p.story + p.story_like ? pl(p.story + p.story_like, 'réaction à ses stories', 'réactions à ses stories') : ''].filter(Boolean).join(', ') : '';
    return `${gaugeHTML(D, who, hors ? $t`Hors messages, de ta part : ${hors} (l'export ne contient pas ses likes envers toi, donc la jauge ne les compte pas).` : '')}
      <details class="fold"><summary class="faint">${$t`Votre conversation en chiffres`}</summary>
      <table class="tbl"><tbody>
        <tr><th>${$t`Messages envoyés / reçus`}</th><td class="num">${n(D.sent)} / ${n(D.recv)}</td></tr>
        <tr><th>${$t`Relances après 2 jours de silence : toi / l'autre`}</th><td class="num">${n(D.relMe)} / ${n(D.relThem)}</td></tr>
        <tr><th>${$t`Délai de réponse médian : toi / l'autre`}</th><td class="num">${fmtDur(D.rtMe)} / ${fmtDur(D.rtThem)}</td></tr>
        ${streak ? `<tr><th>${$t`Plus longue série`}</th><td class="num">${pl(streak.n, 'jour', 'jours')}</td></tr>` : ''}
        ${sil ? `<tr><th>${$t`Plus long silence brisé`}</th><td class="num">${$t`${fmtDur(sil.s)} (par ${sil.me ? $t('toi') : $t("l'autre")})`}</td></tr>` : ''}
        <tr><th>${$t`Messages entre minuit et 5 h`}</th><td class="num">${$t`${pct(night, tot)} %`}</td></tr>
        <tr><th>${$t`Rires : toi / l'autre`}</th><td class="num">${n(lMe)} / ${n(lTh)}</td></tr>
        <tr><th>${$t`Formats`}</th><td class="num">${Object.entries(fmt).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([f, v]) => `${n(v)} ${esc(FMT_TXT[f] || f)}`).join(', ')}</td></tr>
      </tbody></table>${cs.length > 1 ? `<p class="faint">${$t`Plusieurs conversations reliées : délais médians combinés (approximation).`}</p>` : ''}</details>`;
  }
  // Contexte d'un message trouvé : quelques messages avant et après
  async function contextSheet(acc, c, ts, o, hl) {
    const x = S.A[acc], conv = convOf(acc, c);
    if (!conv) return;
    const sh = sheet(convName(conv));
    sh.el.classList.add('pii-title');
    const key = [acc, c, ts, o];
    const before = (await cursorList('msg', IDBKeyRange.bound([acc, c], key, false, true), 'prev', 6)).reverse();
    const after = await cursorList('msg', IDBKeyRange.bound(key, [acc, c, []]), 'next', 7);
    sh.body.innerHTML = `<p class="faint">${$t`Les messages juste avant et juste après.`}</p><div class="reader">${before.concat(after).map(m => `<div class="mwrap${m.ts === ts && m.o === o ? ' focus' : ''}">${msgBubble(m, x.self, conv.group, hl || null, conv.group ? null : conv.other)}</div>`).join('')}</div>
      <div class="actions"><button class="btn sm pri" data-oc="${esc(acc)}" data-c="${esc(c)}" data-ts="${num(ts)}" data-o="${num(o)}">${$t`Ouvrir la conversation à cet endroit`}</button></div>`;
  }

  // Messages d'une date exacte (AAAA-MM-JJ, heure locale du téléphone), dans un compte : une conversation ou toutes
  const ymdKey = ts => { const d = new Date(ts * 1000); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  async function daySheet(acc, dk, onlyC) {
    const x = S.A[acc];
    if (!x || !/^\d{4}-\d{2}-\d{2}$/.test(dk)) return;
    const d0 = new Date(+dk.slice(0, 4), +dk.slice(5, 7) - 1, +dk.slice(8, 10)), d1 = new Date(d0.getFullYear(), d0.getMonth(), d0.getDate() + 1);
    const t0 = d0.getTime() / 1000, t1 = d1.getTime() / 1000 - 1, ym = dk.slice(0, 7);
    const title = DAYF.format(d0);
    const sh = sheet(title.charAt(0).toUpperCase() + title.slice(1));
    sh.el.classList.add('day-sheet');
    sh.body.innerHTML = `<p class="hint">${$t`Lecture des messages de ce jour…`}</p>`;
    const groups = [];
    for (const c of x.convs) {
      if (onlyC && c.c !== onlyC) continue;
      if (!onlyC && !(c.months && c.months[ym])) continue;
      const ms = (await E.getAll(S.db, 'msg', IDBKeyRange.bound([acc, c.c, t0], [acc, c.c, t1, []]))).filter(m => m.ts >= t0 && m.ts <= t1);
      if (ms.length) groups.push({ c, ms, n: ms.filter(m => E.msgClass(m) !== 'systeme').length });
    }
    groups.sort((a, b) => b.n - a.n);
    const tot = groups.reduce((t, g) => t + g.n, 0);
    const MAX = 300;
    sh.body.innerHTML = `<p class="faint">${groups.length ? $t`${pl(tot, 'message', 'messages')} ce jour-là${groups.length > 1 ? $t`, dans ${n(groups.length)} conversations` : ''}` : $t('Aucun message ce jour-là')}${$t`${multi() ? ' · ' + esc(accLabel(acc)) : ''}. Heure du téléphone.`}</p>` +
      groups.map(({ c, ms, n: k }) => {
        const f = ms[0];
        return `<section class="dgroup" data-day="${esc(dk)}"><div class="dhead"><span class="t pii">${esc(convName(c))}</span><span class="faint num">${pl(k, 'message', 'messages')}</span></div>
          <div class="reader">${moreList(ms.map(m => `<div class="mwrap" data-ts="${num(m.ts)}">${msgBubble(m, x.self, c.group, null, c.group ? null : c.other)}</div>`), MAX)}</div>
          <div class="actions"><button class="btn sm" data-ctx="${esc(acc)}|${esc(c.c)}|${num(f.ts)}|${num(f.o)}">${$t`Juste avant et après`}</button><button class="btn sm pri" data-oc="${esc(acc)}" data-c="${esc(c.c)}" data-ts="${num(f.ts)}" data-o="${num(f.o)}">${$t`Ouvrir la conversation ici`}</button></div></section>`;
      }).join('');
  }

  // Lecteur de conversation : une fenêtre de messages, chargée par tranches
  async function openConv(acc, c, focus) {
    const x = S.A[acc], conv = x.convs.find(z => z.c === c);
    if (!conv) return toast($t('Conversation introuvable.'));
    const sh = sheet(convName(conv));
    sh.el.classList.add('pii-title');
    const months = {};
    for (const [k, v] of Object.entries(conv.months || {})) months[k] = v[0] + v[1];
    const [cl, cc] = CONF[conv._conf] || [conv.group ? $t('Groupe') : $t('Non reliée'), conv.group ? '' : 'drop'];
    sh.body.innerHTML = `<div class="status"><span class="badge ${cc}">${esc(cl)}</span>${conv._u ? `<button class="badge acc" data-u="${esc(conv._u)}"><span class="pii">@${esc(conv._u)}</span></button>` : ''}<span class="badge">${esc(conv.box === 'message_requests' ? $t('demandes de message') : $t('boîte de réception'))}</span></div>
      <div class="kv"><div><b>${n(conv.n)}</b><span>${$t`messages`}</span></div><div><b>${n(conv.mine)}</b><span>${$t`envoyés par toi`}</span></div><div><b>${n(conv.n - conv.mine)}</b><span>${$t`reçus`}</span></div></div>
      <p class="faint">${$t`Du ${fd(conv.first)} au ${fd(conv.last)}`}${conv.folders && conv.folders.length > 1 ? ` · ${$t`retrouvée sous ${conv.folders.length} noms de dossier`}` : ''}</p>
      <div class="chart" id="cbars"></div>
      ${conv.words && conv.words.length ? `<div class="words">${conv.words.map(([w, v]) => `<span class="word">${esc(w)} <b>${n(v)}</b></span>`).join('')}</div>` : ''}
      ${conv.emo && conv.emo.length ? `<div class="emos">${conv.emo.map(([e, v]) => `<div><span class="e">${esc(emoShow(e))}</span><b>${n(v)}</b></div>`).join('')}</div>` : ''}
      <div class="actions">${!conv.group ? `<button class="btn sm" data-pu>${conv._u ? $t('Changer le pseudo relié') : $t('Relier à un pseudo')}</button>` : ''}</div>
      <h3 class="sec">${$t`Messages`}</h3><div class="reader"><button class="btn sm full" data-older>${$t`Messages plus anciens`}</button><div class="msgs"></div><button class="btn sm full" data-newer>${$t`Messages plus récents`}</button></div>`;
    drawBars($('#cbars', sh.body), months, $t('messages'));
    const pu = $('[data-pu]', sh.body);
    if (pu) pu.addEventListener('click', () => pickUser(acc, conv, refreshBehind));
    const box = $('.msgs', sh.body), lo = IDBKeyRange.bound([acc, c], [acc, c, []]);
    let list = [];
    const render2 = (focusKey) => {
      let html = '', day = '';
      for (const m of list) {
        const d = m.ts ? DAYF.format(new Date(m.ts * 1000)) : '';
        if (d !== day) { html += `<div class="day">${esc(d)}</div>`; day = d; }
        const isF = focusKey && m.ts === focusKey[0] && m.o === focusKey[1];
        html += `<div class="mwrap${isF ? ' focus' : ''}">${msgBubble(m, x.self, conv.group, null, conv.group ? null : conv.other)}</div>`;
      }
      box.innerHTML = html || `<p class="faint">${$t`Aucun message.`}</p>`;
      $('[data-older]', sh.body).classList.toggle('hidden', !list.length);
      $('[data-newer]', sh.body).classList.toggle('hidden', !list.length);
    };
    if (focus) {
      const key = [acc, c, focus[0], focus[1]];
      const before = await cursorList('msg', IDBKeyRange.bound([acc, c], key, false, true), 'prev', 40);
      const after = await cursorList('msg', IDBKeyRange.bound(key, [acc, c, []]), 'next', 41);
      list = before.reverse().concat(after);
      render2(focus);
      const f = $('.focus', box);
      if (f) setTimeout(() => f.scrollIntoView({ block: 'center' }), 350);
    } else {
      list = (await cursorList('msg', lo, 'prev', 80)).reverse();
      render2();
      setTimeout(() => { sh.body.scrollTop = sh.body.scrollHeight; }, 350);
    }
    $('[data-older]', sh.body).addEventListener('click', async () => {
      if (!list.length) return;
      const k = [acc, c, list[0].ts, list[0].o];
      const more = await cursorList('msg', IDBKeyRange.bound([acc, c], k, false, true), 'prev', 100);
      if (!more.length) return toast($t('Début de la conversation'));
      const h0 = box.scrollHeight;
      list = more.reverse().concat(list);
      render2();
      sh.body.scrollTop += box.scrollHeight - h0;
    });
    $('[data-newer]', sh.body).addEventListener('click', async () => {
      if (!list.length) return;
      const l = list[list.length - 1], k = [acc, c, l.ts, l.o];
      const more = await cursorList('msg', IDBKeyRange.bound(k, [acc, c, []], true, false), 'next', 100);
      if (!more.length) return toast($t('Fin de la conversation'));
      list = list.concat(more);
      render2();
    });
  }

  /* ================= Données : ce qu'Instagram sait ================= */
  const TR = LG.keep(() => ({ string_list_data: $t('données'), string_map_data: $t('champs'), media_list_data: $t('médias'), media_map_data: $t('médias'), label_values: $t('valeurs'), timestamp: $t('date'), timestamp_ms: $t('date'), creation_timestamp: $t('date de création'), value: $t('valeur'), href: $t('lien'), title: $t('titre'), label: $t('libellé'), dict: $t('détail'), vec: $t('liste'), uri: $t('fichier'), name: $t('nom') }));
  const isUrl = v => typeof v === 'string' && /^https?:\/\//i.test(v);
  const isPlain = v => typeof v === 'string' && v.trim() && !isUrl(v) && !/^\d{9,13}$/.test(v) && !/^(true|false|vrai|faux|oui|non)$/i.test(v.trim());
  const keyFr = k => k.split(' › ').map(s => TR[s] || s).join(' › ');
  async function rawFile(a, re) {
    const recs = await E.getAll(S.db, 'rawx', E.prefix(a));
    return recs.filter(r => re.test(r.p.split('/').pop().replace(/\.json$/i, '')));
  }
  // Annonceur d'une pub vue : nom de la marque d'abord, sinon son pseudo, sinon le lien de son profil
  function adAuthor(j) {
    const ps = E.lvPairs(j);
    const OWN = /author|auteur|annonceur|advertiser|owner|propri/i;
    let p = ps.find(q => OWN.test(q.k) && /(^|› )(name|nom)$/i.test(q.k) && isPlain(q.v));
    if (!p) p = ps.find(q => /author|auteur|annonceur|advertiser/i.test(q.k) && isPlain(q.v));
    if (!p) p = ps.find(q => OWN.test(q.k) && /user ?name|nom d.?utilisateur|nom de profil|pseudo/i.test(q.k) && isPlain(q.v));
    if (p) return String(p.v).trim();
    for (const q of ps) if (OWN.test(q.k)) { const u = E.userFromUrl(q.h); if (u) return '@' + u; }
    return null;
  }
  // Titre court d'une liste d'annonceurs (les libellés de Meta font deux lignes)
  function advShort(l) {
    if (/consult|store visit|visited|boutique dont/i.test(l)) return $t('Boutique que tu as consultée');
    if (/interaction|site web|application|website|app\b/i.test(l)) return $t("D'après tes interactions avec leur site, appli ou boutique");
    if (/liste|list|fichier|file/i.test(l)) return $t('Liste de clients contenant tes coordonnées');
    return l.length > 60 ? l.slice(0, 57) + $t('…') : l || $t('Annonceurs');
  }
  function advSheet(acc) {
    const A = S.adv[acc];
    if (!A) return;
    const sh = sheet($t('Annonceurs qui te ciblent'));
    let cat = -1;
    const draw = () => {
      const q = E.nameKey(($('input', sh.body) || {}).value || '');
      const pool = cat < 0 ? [...A.all.keys()] : [...new Set(A.cats[cat].names)];
      const rows = pool.filter(nm => !q || E.nameKey(nm).includes(q)).sort((x, y) => x.localeCompare(y, 'fr'));
      $('.plist', sh.body).innerHTML = moreList(rows.map(nm => `<div class="prow">${avatar(nm)}<div class="main"><div class="t">${esc(nm)}</div>${A.all.get(nm) > 1 ? `<div class="s">${$t`dans ${n(A.all.get(nm))} listes`}</div>` : ''}</div></div>`), 100) || `<p class="empty">${$t`Aucune marque.`}</p>`;
      $('#advn', sh.body).textContent = pl(rows.length, 'marque', 'marques');
    };
    sh.body.innerHTML = `<label class="search">${ICON.search}<input type="search" placeholder="${$t`Chercher une marque`}" autocomplete="off"></label>
      <div class="chips small"><button class="chip on" data-advcat="-1">${$t`Toutes`}</button>${A.cats.map((c, i) => `<button class="chip" data-advcat="${i}">${esc(c.short)} · ${n(c.names.length)}</button>`).join('')}</div>
      <p class="faint" id="advn"></p><div class="plist"></div>`;
    $('input', sh.body).addEventListener('input', draw);
    sh.body.addEventListener('click', e => { const b = e.target.closest('[data-advcat]'); if (!b) return; cat = +b.dataset.advcat; $$('[data-advcat]', sh.body).forEach(z => z.classList.toggle('on', z === b)); draw(); });
    draw();
  }
  async function knowsCards(x) {
    const a = x.a.u, ev = (x.agg && x.agg.ev) || {};
    let h = '';
    // Centres d'intérêt, catégories de ciblage et annonceurs (lus une fois, partagés avec la comparaison des comptes)
    const P = await adProfile(a);
    const blocks = P.blocks, advCats = P.advCats, adv = P.adv, advRecs = P.advRecs;
    if (blocks.length) {
      h += `<div class="card"><h2>${$t`Centres d'intérêt et catégories`}</h2><p class="faint">${$t`Comment Instagram te range pour choisir ce qu'il te montre et les pubs qu'il t'adresse.`}</p>${blocks.map(b => `<h3 class="sec">${esc(b.t)} · ${n(b.vals.length)}</h3><div class="words">${b.vals.slice(0, 120).map(LX.puce).join('')}</div>`).join('')}${K.noteLX(blocks.flatMap(b => b.vals))}</div>`;
    }
    if (advCats.length) {
      const all = new Map();
      for (const c of advCats) for (const nm of new Set(c.names)) all.set(nm, (all.get(nm) || 0) + 1);
      S.adv[a] = { cats: advCats, all };
      const multi2 = [...all.values()].filter(v => v > 1).length;
      h += `<div class="card"><h2>${pl(all.size, 'annonceur te cible', 'annonceurs te ciblent')}</h2><p class="faint">${$t`Marques qui ont transmis à Meta une liste de personnes où tu figures. Chacune peut apparaître dans plusieurs listes.`}</p>${quipP(E.quip('annonceurs', { n: all.size, abonnes: x.F.size }))}
        <div class="plist">${advCats.map(c => `<div class="frow"><div class="main"><div class="t">${esc(c.short)}</div>${LX.ici(c.label) ? `<div class="faint">${esc(LX.sujet(c.label))}</div>` : ''}</div><div class="end num">${n(c.names.length)}</div></div>`).join('')}</div>
        ${multi2 ? `<p class="faint">${$t`${pl(multi2, 'marque figure', 'marques figurent')} dans plusieurs listes.`}</p>` : ''}<div class="actions"><button class="btn sm" data-act="adv" data-acc="${esc(a)}">${$t`Voir et chercher les marques`}</button></div></div>`;
    }
    if (adv.length) {
      const nl = adv.filter(v => v.list).length;
      h += `<div class="card"><h2>${pl(adv.length, 'annonceur te cible', 'annonceurs te ciblent')}</h2><p class="faint">${$t`${n(nl)} avec une liste de clients contenant tes coordonnées (fichier envoyé à Meta), les autres d'après ton activité sur leur site ou leur appli (reciblage).`}</p>${quipP(E.quip('annonceurs', { n: adv.length, abonnes: x.F.size }))}
        <div class="plist">${moreList(adv.map(v => `<div class="prow">${avatar(v.name)}<div class="main"><div class="t">${esc(v.name)}</div><div class="status">${v.list ? `<span class="badge warn">${$t`liste de clients`}</span>` : ''}${v.re ? `<span class="badge">${$t`reciblage`}</span>` : ''}${v.shop ? `<span class="badge">${$t`visite en magasin`}</span>` : ''}</div></div></div>`), 60)}</div></div>`;
    } else if (advRecs) {
      h += `<div class="card"><h2>${pl(advRecs, 'entrée sur les annonceurs', 'entrées sur les annonceurs')}</h2><p class="faint">${$t`Miroir n'a pas su y lire de nom de marque. Ouvre le fichier dans la liste plus bas, ou copie son squelette depuis le rapport de lecture pour me le montrer.`}</p></div>`;
    }
    // Contacts du téléphone transmis à Instagram
    for (const r of await rawFile(a, /^synced_contacts$/)) {
      const nb = E.recordsOf(r.j).length;
      if (nb) h += `<div class="card"><h2>${pl(nb, 'contact synchronisé', 'contacts synchronisés')}</h2><p class="faint">${$t`Contacts de ton téléphone transmis à Instagram pour te suggérer des comptes. La synchronisation se coupe dans les réglages d'Instagram (« Synchronisation des contacts »).`}</p></div>`;
    }
    // Publicités vues
    if (ev.ads_viewed) {
      const recs = await E.getAll(S.db, 'ev', E.prefix(a, 'ads_viewed'));
      const by = new Map();
      let unknown = 0;
      for (const r of recs) { const au = adAuthor(r.j); if (au) by.set(au, (by.get(au) || 0) + 1); else unknown++; }
      const top = [...by.entries()].sort((p, q) => q[1] - p[1]).slice(0, 12);
      h += `<div class="card"><h2>${pl(ev.ads_viewed.n, 'publicité vue', 'publicités vues')}</h2><p class="faint">${$t`Du ${fd(ev.ads_viewed.tmin)} au ${fd(ev.ads_viewed.tmax)}, tous exports fusionnés · ${pl(by.size, 'annonceur différent', 'annonceurs différents')}${unknown ? ` · ${$t`${n(unknown)} sans annonceur lisible`}` : ''}.`}</p>
        ${top.length ? `<div class="plist">${top.map(([au, v]) => `<div class="prow">${avatar(au)}<div class="main"><div class="t">${esc(au)}</div></div><span class="end num">${n(v)}</span></div>`).join('')}</div>` : ''}</div>`;
    }
    // Connexions : un appareil = un modèle (ou un navigateur), toutes versions de l'appli confondues
    if (ev.login_activity) {
      const recs = (await E.getAll(S.db, 'ev', E.prefix(a, 'login_activity'))).sort((p, q) => q.ts - p.ts);
      const dev = new Map(), ips = new Set();
      const rows = recs.map(r => {
        const ps = E.lvPairs(r.j);
        const ua = (ps.find(q => /agent|appareil|device/i.test(q.k) && typeof q.v === 'string') || {}).v || '';
        const ip = (ps.find(q => /\bip\b|adresse ip|ip address/i.test(q.k)) || {}).v || '';
        const info = E.uaInfo(ua);
        const d = dev.get(info.key) || { label: info.label, n: 0, last: 0, first: 0, vers: new Set(), os: new Set(), ips: new Set() };
        d.n++; d.last = Math.max(d.last, r.ts); d.first = d.first ? Math.min(d.first, r.ts) : r.ts;
        if (info.ver) d.vers.add(info.ver);
        if (info.os) d.os.add(info.os);
        if (ip) { d.ips.add(ip); ips.add(ip); }
        dev.set(info.key, d);
        return { ts: r.ts, label: info.label, ver: info.ver, ip };
      });
      const verTxt = d => { const v = [...d.vers].sort((p, q) => p - q); return v.length > 1 ? $t`${n(v.length)} versions de l'appli (${v[0]} → ${v[v.length - 1]})` : v.length ? $t`appli version ${v[0]}` : ''; };
      h += `<div class="card"><h2>${pl(ev.login_activity.n, 'connexion enregistrée', 'connexions enregistrées')}</h2><p class="faint">${$t`Du ${fd(ev.login_activity.tmin)} au ${fd(ev.login_activity.tmax)} · ${pl(dev.size, 'appareil ou navigateur', 'appareils ou navigateurs')} · ${pl(ips.size, 'adresse IP différente', 'adresses IP différentes')} (sans localisation : il faudrait une base externe).`}</p>
        <div class="plist">${[...dev.values()].sort((p, q) => q.last - p.last).slice(0, 12).map(d => `<div class="frow"><div class="main"><div class="t">${esc(d.label)}</div><div class="faint">${esc([...d.os].filter(o => !d.label.endsWith(o)).join(', '))}${[...d.os].some(o => !d.label.endsWith(o)) && d.vers.size ? ' · ' : ''}${esc(verTxt(d))}</div></div><div class="end">${$t`${pl(d.n, 'fois', 'fois')}<br>dernière : ${fd(d.last)}`}</div></div>`).join('')}</div>
        <details class="fold"><summary class="faint">${$t`Les 15 dernières connexions`}</summary><ul class="tl">${rows.slice(0, 15).map(r => `<li><span class="when">${fd(r.ts)}</span><span class="what">${esc(r.label)}${r.ver ? ' ' + num(r.ver) : ''}${r.ip ? `\u00a0· <span class="mono">${esc(r.ip)}</span>` : ''}</span></li>`).join('')}</ul></details></div>`;
    }
    return h || `<p class="faint">${$t`Aucune donnée de ce type dans les exports importés.`}</p>`;
  }
  // Journaux bruts (mode avancé) : historiques horodatés de l'export, hors pubs vues et connexions
  function rawLogsCard(x) {
    const a = x.a.u, ev = (x.agg && x.agg.ev) || {};
    let h = '';
    const others = Object.entries(ev).filter(([f]) => !['ads_viewed', 'login_activity'].includes(f)).sort((p, q) => q[1].n - p[1].n);
    if (others.length) {
      const titles = E.uniqueTitles(others.map(([f]) => f));
      h += `<div class="card"><h2>${$t`Journaux bruts`}</h2><p class="faint">${$t`Journaux horodatés de l'export, fusionnés d'un export à l'autre sans doublon.`}</p>${others.map(([f, e]) => { const d = E.describe(f + '.json'); return `<button class="frow" data-evf="${esc(f)}" data-acc="${esc(a)}"><div class="main"><div class="t">${esc(titles.get(f))}</div><div class="faint">${esc(d.text || '')}</div><div class="mono">${$t`${esc(f)}.json`}</div></div><div class="end">${pl(e.n, 'entrée', 'entrées')}<br>${fd(e.tmin)}<br>→ ${fd(e.tmax)}</div></button>`; }).join('')}</div>`;
    }
    return h;
  }
  async function evSheet(a, f) {
    const d = E.describe(f + '.json');
    const sh = sheet(E.uniqueTitles(Object.keys((S.A[a].agg && S.A[a].agg.ev) || {}).concat(f)).get(f) || d.title || f);
    const recs = (await E.getAll(S.db, 'ev', E.prefix(a, f))).sort((p, q) => q.ts - p.ts);
    sh.body.innerHTML = `<p class="faint">${$t`${esc(d.text || '')} ${pl(recs.length, 'entrée', 'entrées')}, les 200 plus récentes affichées.`}</p>
      <ul class="tl">${recs.slice(0, 200).map(r => `<li><span class="when">${fd(r.ts)}</span><span class="what">${E.lvPairs(r.j).filter(q => !/time|heure|timestamp|date/i.test(q.k)).slice(0, 6).map(q => `<span class="k">${$t`${esc(keyFr(q.k))} :`}</span> ${esc(LX.valeur(q.v))}`).join('<br>')}</span></li>`).join('')}</ul>`;
  }
  const latestImport = x => x.imports.find(i => i.jsonCount) || x.imports[0];

  // Ce que dit le rapport de lecture d'un fichier, en une ligne
  function rdShort(f) {
    const r = f.rd;
    if (!r) return '';
    if (f.kind === 'ev') return r.kept ? pl(r.kept, 'entrée datée', 'entrées datées') : '';
    if (r.nodate) return $t('sans dates : ') + (f.raw === false ? $t('trop gros pour être gardé') : $t('copie brute consultable'));
    const bits = [pl(r.kept, 'gardé', 'gardés') + $t(' sur ') + n(r.n)];
    if (r.anon) bits.push(n(r.anon) + $t(' sans pseudo'));
    if (r.rej) bits.push(n(r.rej) + $t(' rejetés'));
    if (r.coll) bits.push(n(r.coll) + $t(' distincts malgré la même seconde'));
    if (r.dup) bits.push(n(r.dup) + $t(' doublons exacts écartés'));
    return bits.join(' · ');
  }
  const rdWarn = f => !!(f.rd && (f.rd.rej || (f.kind === 'act' && f.rd.anon && f.rd.anon === f.rd.kept)));

  // Liaison : résumé par compte
  function convStats(x) {
    const s = { linked: 0, probable: 0, ambigu: 0, none: 0, supprime: 0, moi: 0, small: 0, groups: 0, todo: 0 };
    for (const c of x.convs) {
      if (c.group) { s.groups++; continue; }
      const k = c._conf;
      if (k === 'supprime') s.supprime++;
      else if (k === 'moi') s.moi++;
      else if (c._u || k === 'aucun') s.linked++;
      else { if (k === 'probable') s.probable++; else if (k === 'ambigu') s.ambigu++; else s.none++; if (c.small) s.small++; else s.todo++; }
    }
    return s;
  }
  function dirCard() {
    const d = S.dirInfo;
    return `<div class="card" id="dir-card"><h2>${$t`Annuaire local`}</h2>
      <p class="faint">${$t`Ton fichier « pseudo → nom affiché » sert d'indice pour relier les conversations. Il reste dans la base de ce téléphone (aucune connexion possible), ${S.dirInBackup ? $t('et il est inclus dans tes sauvegardes.') : $t("et n'est pas mis dans tes sauvegardes.")}`}</p>
      ${d.size ? `<div class="kv"><div><b>${n(d.size)}</b><span>${$t`pseudos`}</span></div><div><b>${n(d.homonyms)}</b><span>${$t`noms partagés par plusieurs pseudos`}</span></div><div><b>${n(d.styled)}</b><span>${$t`noms en police stylisée`}</span></div></div>${d.own.length ? `<p class="faint">${$t`Tes comptes repérés et mis de côté :`} <span class="pii">${d.own.map(u => '@' + esc(u)).join(', ')}</span>.</p>` : ''}` : `<p class="faint">${$t`Aucun annuaire importé.`}</p>`}
      ${d.size ? `<label class="tri-opt"><input type="checkbox" data-dirbk${S.dirInBackup ? ' checked' : ''}> ${$t`Inclure l'annuaire dans les sauvegardes`}</label><p class="faint">${$t`Actuellement : ${S.dirInBackup ? `<b>${$t`inclus`}</b>` : `<b>${$t`exclu`}</b>`}.`}</p>` : ''}
      <div class="actions"><button class="btn sm${d.size ? '' : ' pri'}" data-act="dir-pick">${d.size ? $t('Remplacer') : $t("Importer l'annuaire")}</button>${d.size ? `<button class="btn sm danger" data-act="dir-del">${$t`Supprimer`}</button>` : ''}</div></div>`;
  }
  // « Conversations et pseudos » : liaison des conversations aux pseudos (onglet Activité › Messages)
  function convLinkCard(x) {
    if (!x.convs.length) return '';
    const s0 = convStats(x);
    return `<div class="card"><h2>${$t`Conversations et pseudos${multi() ? ` <span class="faint">${esc(accLabel(x.a.u))}</span>` : ''}`}</h2><p class="faint">${$t`Instagram enregistre les conversations par nom affiché, pas par pseudo.`}</p>
      <div class="kv"><div><b>${n(s0.linked)}</b><span>${word(s0.linked, 'reliée', 'reliées')}</span></div><div><b>${n(s0.probable)}</b><span>${word(s0.probable, 'lien probable', 'liens probables')}</span></div><div><b>${n(s0.todo)}</b><span>${$t`à traiter`}</span></div></div>
      <details class="fold"><summary>${$t`Détail`}</summary><p class="faint">${$t`Un lien n'est posé tout seul que sur une preuve qui ne désigne qu'une personne\u00a0; le reste t'est proposé.`}</p><div class="kv"><div><b>${n(s0.ambigu)}</b><span>${$t`plusieurs pistes`}</span></div><div><b>${n(s0.none)}</b><span>${$t`sans piste`}</span></div><div><b>${n(s0.supprime)}</b><span>${word(s0.supprime, 'compte supprimé', 'comptes supprimés')}</span></div><div><b>${n(s0.moi)}</b><span>${$t`entre tes comptes`}</span></div><div><b>${n(s0.small)}</b><span>${word(s0.small, 'petit échange', 'petits échanges')}</span></div><div><b>${n(s0.groups)}</b><span>${word(s0.groups, 'groupe', 'groupes')}</span></div></div></details>
      <div class="actions">${s0.probable ? `<button class="btn sm pri" data-act="batch" data-acc="${esc(x.a.u)}">${$t`Valider en lot (${n(s0.probable)})`}</button>` : ''}${s0.todo + s0.small ? `<button class="btn sm${s0.probable ? '' : ' pri'}" data-act="triage" data-acc="${esc(x.a.u)}">${$t`Relier en série`}</button>` : ''}<button class="btn sm" data-act="threads" data-acc="${esc(x.a.u)}">${$t`Toutes les conversations`}</button></div></div>`;
  }
  // Mode avancé (Réglages) : dernière archive, rapport de lecture, fichiers bruts et journaux horodatés d'un compte
  async function techHTML(x) {
    const imp = latestImport(x);
    let t = `<h3 class="sec pii"><span class="pii">@${esc(x.a.u)}</span></h3>`;
    if (imp) {
      if (!S.inv[imp.id]) S.inv[imp.id] = await E.getAll(S.db, 'inv', E.snapRange(imp.id));
      const inv = S.inv[imp.id], tot = imp.jsonSize + imp.mediaSize || 1;
      const hasRd = inv.some(f => f.rd), warns = inv.filter(rdWarn).length;
      t += `<div class="card"><h2>${$t`Dernière archive : ${size(imp.size)}`}${imp.parts.length > 1 ? ` ${$t`en ${imp.parts.length} parties`}` : ''}</h2><p class="faint">${$t`Export du ${fday(imp.date)}`}${imp.mode === 'partial' ? $t(' (période partielle)') : ''}</p>
        <div class="sizebar"><i class="j" data-w="${Math.max(1.5, (100 * imp.jsonSize) / tot)}"></i><i class="m"></i></div>
        <div class="legend"><span class="j">${$t`Données utiles : ${size(imp.jsonSize)} (${pl(imp.jsonCount, 'fichier', 'fichiers')})`}</span><span>${$t`Photos et vidéos ignorées : ${size(imp.mediaSize)} (${pl(imp.mediaCount, 'fichier', 'fichiers')})`}</span></div>
        <div class="actions"><button class="btn sm" data-act="report" data-acc="${esc(x.a.u)}" data-imp="${esc(imp.id)}">${$t`Rapport de lecture${warns ? ` <span class="badge warn">${n(warns)}</span>` : ''}`}</button></div>
        ${hasRd ? '' : `<p class="faint">${$t`Import fait avant la V3 : réimporte cette archive pour obtenir le rapport de lecture (rien ne sera dupliqué).`}</p>`}</div>`;
      const groups = new Map();
      let msgFiles = 0, msgCount = 0;
      for (const f of inv) {
        if (f.kind === 'msg') { msgFiles++; msgCount += f.count || 0; continue; }
        const fo = E.folderOf(f.p);
        if (!groups.has(fo.key)) groups.set(fo.key, { title: fo.title, files: [] });
        groups.get(fo.key).files.push(f);
      }
      t += `<div class="card"><h2>${$t`Fichiers de cette archive`}</h2><p class="faint">${$t`Ce qu'Instagram a mis dans l'export, traduit. Appuie sur un fichier pour lire sa version la plus récente, ou sa structure s'il est trop gros.`}</p>`;
      if (msgFiles) t += `<div class="frow"><div class="main"><div class="t">${$t`Conversations privées`}</div><div class="faint">${$t`${pl(msgFiles, 'fichier', 'fichiers')} message_N.json`}</div></div><div class="end">${pl(msgCount, 'message', 'messages')}</div></div>`;
      for (const [key, g] of [...groups.entries()].sort((p, q) => (p[0] === 'threads') - (q[0] === 'threads') || p[1].title.localeCompare(q[1].title))) {
        g.files.sort((p, q) => p.p.localeCompare(q.p));
        const titles = E.uniqueTitles(g.files.map(f => f.p));
        t += `<details class="fold"><summary><b>${esc(g.title)}</b> <span class="badge">${n(g.files.length)}</span>${g.files.some(rdWarn) ? ` <span class="badge warn">${$t`à vérifier`}</span>` : ''}</summary>${key === 'threads' ? `<p class="faint">${$t`Threads est une appli séparée : ces fichiers ne comptent jamais dans tes chiffres Instagram.`}</p>` : ''}${g.files.map(f => {
          const dsc = E.describe(f.p), rd = rdShort(f);
          return `<button class="frow" data-raw="${esc(f.p)}" data-acc="${esc(x.a.u)}"><div class="main"><div class="t">${esc(nbspFr(titles.get(f.p)))}</div><div class="faint">${esc(nbspFr(dsc.text || $t('Fichier non documenté.')))}</div>${rd ? `<div class="faint">${rdWarn(f) ? `<span class="badge warn">${$t`à vérifier`}</span> ` : ''}${esc(rd)}</div>` : ''}<div class="mono">${esc(f.p)}</div></div><div class="end">${f.count != null ? pl(f.count, 'élément', 'éléments') : ''}${f.tmax ? `<br>${fd(f.tmin)}<br>→ ${fd(f.tmax)}` : ''}</div></button>`;
        }).join('')}</details>`;
      }
      t += '</div>';
    }
    return t + rawLogsCard(x);
  }
  // Outils techniques (mode avancé) : contenu de la base, recalcul, diagnostic sans donnée perso
  function toolsCard() {
    return `<div class="sec">${$t`Mode avancé · outils`}</div><div class="card" id="tools"><h2>${$t`Outils techniques`}</h2><p class="faint">${$t`Pour vérifier ou réparer la base. Rien ne quitte le téléphone.`}</p>
      <table class="tbl" id="dbcount"><tbody><tr><td class="faint">${$t`Comptage…`}</td></tr></tbody></table>
      <div class="actions"><button class="btn sm" data-act="recalc">${$t`Recalculer statistiques et liens`}</button><button class="btn sm" data-act="diag">${$t`Copier le diagnostic`}</button></div>
      <p class="faint">${$t`Le diagnostic ne contient que des versions, des dates d'export et des nombres : aucun pseudo, nom ni message.`}</p></div>`;
  }
  const STORE_FR = LG.keep(() => ({ accounts: $t('comptes'), imports: $t('imports'), snaps: $t('instantanés'), rels: $t('relations (tous instantanés)'), relx: $t('relations hors instantané'), act: $t('interactions'), convs: $t('conversations'), msg: $t('messages'), ev: $t('entrées de journaux'), inv: $t('inventaires de fichiers'), rawx: $t('fichiers bruts gardés'), links: $t('liens manuels'), tags: $t('étiquettes à garder / à désabonner'), kv: $t('réglages et calculs'), dir: $t('annuaire'), ytw: $t('visionnages et écoutes YouTube'), yts: $t('recherches YouTube'), ytc: $t('commentaires YouTube'), ytacc: $t('profil YouTube') }));
  // Magasins des modules de plateforme (YouTube…) : comptés aussi, jamais leur contenu
  async function storeCounts() {
    const out = [];
    for (const st of Object.keys(STORE_FR)) if (S.db.objectStoreNames.contains(st)) out.push([st, await E.countOf(S.db, st)]);
    return out;
  }
  async function fillTools() {
    const t = $('#dbcount');
    if (!t) return;
    const rows = await storeCounts();
    if (t.isConnected) t.innerHTML = `<tbody>${rows.map(([st, c]) => `<tr><th>${esc(STORE_FR[st])} <span class="mono faint">${esc(st)}</span></th><td class="num">${n(c)}</td></tr>`).join('')}</tbody>`;
  }
  async function diagText() {
    const rows = await storeCounts();
    let est = null;
    try { est = navigator.storage && navigator.storage.estimate ? await navigator.storage.estimate() : null; } catch (_) { /* ignoré */ }
    const ua = E.uaInfo(navigator.userAgent);
    const L = [$t`Miroir ${APP_VERSION} · moteur ${E.VERSION} · schéma ${E.SCHEMA} · base v${S.db.version}`, `${$t`Navigateur : ${ua.label.replace(/ · .*$/, '')}`}${ua.os ? ' · ' + ua.os : ''}`];
    S.accounts.forEach((a, i) => {
      const x = S.A[a.u];
      L.push($t`Compte ${i + 1} (${$t(a.label) || $t('sans étiquette')}) : ${pl(x.snaps.length, 'instantané', 'instantanés')}, ${pl(x.imports.length, 'import', 'imports')}`);
      for (const imp of x.imports) L.push(`  · ${$t`export du ${imp.date || '?'} · ${imp.kind || '?'} · ${imp.mode === 'partial' ? $t('période partielle') : $t('depuis le début')} · ${imp.parts ? imp.parts.length : '?'} partie(s) · ${size(imp.size || 0)}`}`);
    });
    L.push($t('Base : ') + rows.map(([st, c]) => `${st} ${c}`).join(', '));
    L.push($t('Plateformes : ') + E.platforms().map(p => `${p.id} ${p.ready ? (platsWithData().includes(p.id) ? $t('importée') : $t('vide')) : $t('à venir (') + p.soon + ')'}${p.ready && p.VERSION ? ' ' + p.VERSION : ''}`).join(', '));
    L.push($t`Mode avancé : ${S.ui.advanced ? $t('oui') : $t('non')} · Verrouillage : ${S.lock ? $t('oui') : $t('non')} · Étiquettes perso : ${S.labels.defs.length} · Annuaire : ${S.dir.size ? $t('oui') : $t('non')}`);
    if (est) L.push($t`Stockage : ${size(est.usage || 0)} utilisés sur ${size(est.quota || 0)}`);
    return L.join('\n');
  }

  /* ---------- Rapport de lecture ---------- */
  const KIND_FR = LG.keep(() => ({ act: $t('activité'), rel: $t('relations'), ev: $t('journal'), autre: $t('non traité') }));
  // Pseudos et noms connus de l'appli : masqués s'ils servent de libellé dans une structure copiée
  function privacyKeys() {
    if (S.pk && S.pk.rev === S.linkRev) return S.pk.K;
    const users = [], names = [];
    for (const a of S.accounts) {
      users.push(a.u);
      if (a.name) names.push(a.name);
      for (const nme of a.selfNames || []) names.push(nme);
      const x = S.A[a.u];
      if (!x) continue;
      for (const m of Object.values(x.rels)) for (const u of m.keys()) users.push(u);
      if (x.prevF) for (const u of x.prevF.keys()) users.push(u);
      for (const u of Object.keys(x.people)) users.push(u);
      for (const c of x.convs) {
        if (c.au) users.push(c.au);
        if (!c.group && c.title) names.push(c.title);
        for (const nme of c.parts || []) names.push(nme);
      }
    }
    for (const [k, nme] of S.dir) { users.push(k); names.push(nme); }
    const K = E.scrubKeys(users, names);
    S.pk = { rev: S.linkRev, K };
    return K;
  }
  // Les structures sont enregistrées à l'import avec les règles de la version de l'époque. Quand la copie brute du même
  // export est gardée (fichiers de 700 Ko au plus), elles sont recalculées avec les règles actuelles : pas besoin de réimporter.
  async function liveInv(acc, imp, inv) {
    const out = [];
    for (const f of inv) {
      if (f.kind === 'msg' || !(f.skel || f.labs)) { out.push(f); continue; }
      const raw = await E.getOne(S.db, 'rawx', [acc, f.p]);
      if (!raw || raw.date !== imp.date) { out.push(f); continue; }
      const g = Object.assign({}, f);
      try {
        const first = E.firstRecord(raw.j);
        if (f.skel && first !== undefined) g.skel = E.skeleton(first);
        if (f.labs) {
          const base = f.p.split('/').pop().replace(/\.json$/i, '');
          const recs = f.kind === 'rel' ? ((E.relLists(raw.j, base)[0] || [null, []])[1]) : E.recordsOf(raw.j).filter(r => r && typeof r === 'object');
          if (recs.length) g.labs = E.labelInventory(recs);
        }
      } catch (_) { /* on garde la structure enregistrée */ }
      out.push(g);
    }
    return out;
  }
  // Version sûre d'un inventaire de fichier : libellés-données, domaines et dossiers à pseudo masqués
  function safeInv(f) {
    const K = privacyKeys();
    return Object.assign({}, f, {
      p: E.scrubPath(f.p, K), skel: f.skel && E.scrubSkel(f.skel, K), skelAnon: f.skelAnon && E.scrubSkel(f.skelAnon, K),
      skelRej: f.skelRej && E.scrubSkel(f.skelRej, K), labs: f.labs && E.scrubLabs(f.labs, K),
    });
  }
  const labsText = f => (f.labs && f.labs.labs.length ? [`  ${$t`libellés (sur ${pl(f.labs.of, 'élément', 'éléments')}${f.labs.total > f.labs.of ? $t(' parmi ') + f.labs.total : ''}) :`}`, ...f.labs.labs.slice(0, 30).map(([k, c, t]) => `    · ${k} : ${c} · ${t}`)] : []);
  async function invOf(id) { if (!S.inv[id]) S.inv[id] = await E.getAll(S.db, 'inv', E.snapRange(id)); return S.inv[id]; }
  function reportText(x, imp, inv) {
    const lines = [`${$t`Miroir ${APP_VERSION} · rapport de lecture · compte ${$t(x.a.label) || $t('sans étiquette')} · export du ${imp.date}`}${imp.mode === 'partial' ? $t(' (période partielle)') : ''}`,
      $t('Aucune valeur : seulement des chemins de fichiers, des nombres et des structures anonymisées.'),
      $t('Les libellés qui ressemblent à des données (identifiants, noms, pseudos, e-mails, domaines) sont remplacés par ‹…›.'), ''];
    const msgs = inv.filter(f => f.kind === 'msg');
    lines.push($t`Conversations : ${msgs.length} fichiers, ${msgs.reduce((t, f) => t + (f.count || 0), 0)} messages`);
    for (const f0 of inv.filter(g => g.kind !== 'msg').sort((p, q) => p.p.localeCompare(q.p))) {
      const f = safeInv(f0), r = f.rd;
      let l = $t`- ${f.p} [${KIND_FR[f.kind] || f.kind}] éléments ${f.count != null ? f.count : '?'}`;
      if (r) l += ` · ${$t`lus ${r.n} · gardés ${r.kept}`}` + (r.anon ? ` · ${$t`sans pseudo ${r.anon}`}` : '') + (r.rej ? ` · ${$t`rejetés ${r.rej}`}` : '') + (r.coll ? ` · ${$t`distincts même seconde ${r.coll}`}` : '') + (r.dup ? ` · ${$t`doublons exacts ${r.dup}`}` : '') + (r.nodate ? ` · ${$t`sans date ${r.nodate}`}` : '');
      if (f.kind === 'autre') l += f.raw === false ? $t(' · trop gros pour être gardé') : $t(' · copie brute');
      if (!E.describe(f0.p).title) l += $t(' · non documenté');
      lines.push(l);
      if ((f.kind === 'act' || f.kind === 'rel') && f.skel) lines.push($t('  structure du 1er élément : ') + JSON.stringify(f.skel));
      lines.push(...labsText(f));
      if (f.skelAnon) lines.push($t('  1er élément sans pseudo : ') + JSON.stringify(f.skelAnon));
      if (f.skelRej) lines.push($t('  1er élément rejeté : ') + JSON.stringify(f.skelRej));
    }
    return lines.join('\n');
  }
  async function reportSheet(acc, id) {
    const x = S.A[acc], imp = x.imports.find(i => i.id === id);
    if (!imp) return;
    const inv = await invOf(id);
    const sh = sheet($t('Rapport de lecture'));
    const act = inv.filter(f => f.kind === 'act' && f.rd), rel = inv.filter(f => f.kind === 'rel' && f.rd);
    const sum = k => act.reduce((t, f) => t + (f.rd[k] || 0), 0);
    const rows = list => list.map(f => {
      const d = E.describe(f.p);
      return `<button class="frow" data-skel="${esc(f.p)}" data-imp="${esc(id)}" data-acc="${esc(acc)}"><div class="main"><div class="t">${esc(d.title || d.base)}${rdWarn(f) ? ` <span class="badge warn">${$t`à vérifier`}</span>` : ''}</div><div class="faint">${esc(rdShort(f) || (f.count != null ? pl(f.count, 'élément', 'éléments') : ''))}</div><div class="mono">${esc(f.p)}</div></div><div class="end">${$t`structure ›`}</div></button>`;
    }).join('');
    const undoc = inv.filter(f => f.kind !== 'msg' && !E.describe(f.p).title);
    sh.body.innerHTML = `<p class="faint">${$t`Export du ${fday(imp.date)} · ${esc(accLabel(acc))}. Pour chaque fichier : combien d'éléments ont été lus, gardés, gardés sans pseudo (auteur inconnu, compté quand même), rejetés ou vus en double.`}</p>
      ${inv.some(f => f.rd) ? `<div class="kv"><div><b>${n(sum('kept'))}</b><span>${$t`éléments d'activité gardés`}</span></div><div><b>${n(sum('anon'))}</b><span>${$t`dont sans pseudo`}</span></div><div><b>${n(sum('rej') + rel.reduce((t, f) => t + f.rd.rej, 0))}</b><span>${$t`rejetés`}</span></div></div>` : `<p class="warnbox">${$t`Import fait avant la V3 : réimporte cette archive pour obtenir les compteurs et les structures (rien ne sera dupliqué).`}</p>`}
      <div class="actions"><button class="btn sm pri" data-act="copy-report" data-acc="${esc(acc)}" data-imp="${esc(id)}">${$t`Copier le rapport (aucune donnée perso)`}</button></div>
      <p class="faint">${$t`Le texte copié ne contient que des chemins de fichiers, des nombres et des structures où chaque valeur est remplacée par son type. Relis-le avant de le partager.`}</p>
      ${act.length ? `<h3 class="sec">${$t`Activité`}</h3><div class="plist">${rows(act)}</div>` : ''}
      ${rel.length ? `<h3 class="sec">${$t`Relations`}</h3><div class="plist">${rows(rel)}</div>` : ''}
      ${undoc.length ? `<h3 class="sec">${$t`Non documentés · ${n(undoc.length)}`}</h3><div class="plist">${rows(undoc)}</div>` : ''}`;
  }
  async function skelSheet(acc, id, p) {
    const imp = S.A[acc].imports.find(i => i.id === id);
    let f0 = (await invOf(id)).find(g => g.p === p);
    if (f0 && imp) f0 = (await liveInv(acc, imp, [f0]))[0];
    const f = f0 && safeInv(f0);
    const d = E.describe(p);
    const sh = sheet($t('Structure : ') + (d.title || d.base));
    const block = (t, s) => (s ? `<h3 class="sec">${esc(t)}</h3><pre class="pre">${esc(JSON.stringify(s, null, 1))}</pre>` : '');
    const txt = [f ? f.p : E.scrubPath(p, privacyKeys()), f && f.skel && $t('1er élément : ') + JSON.stringify(f.skel), f && f.skelAnon && $t('1er sans pseudo : ') + JSON.stringify(f.skelAnon), f && f.skelRej && $t('1er rejeté : ') + JSON.stringify(f.skelRej), ...(f ? labsText(f) : [])].filter(Boolean).join('\n');
    sh.copyText = txt;
    sh.body.innerHTML = `<p class="mono">${esc(p)}</p><p class="faint">${$t`Noms de champs et libellés de Meta ; chaque valeur est remplacée par son type (texte, date, lien /reel/…), et un libellé qui ressemble à une donnée (identifiant, nom, pseudo, domaine) devient ‹…›.`}${f && f.rd ? ' ' + esc(rdShort(f)) + '.' : ''}</p>
      <div class="actions"><button class="btn sm" data-act="copy-skel">${$t`Copier la structure`}</button></div>
      ${f && f.labs && f.labs.labs.length ? `<h3 class="sec">${$t`Libellés · sur ${pl(f.labs.of, 'élément', 'éléments')}`}${f.labs.total > f.labs.of ? $t(' parmi ') + n(f.labs.total) : ''}</h3><div class="plist">${f.labs.labs.map(([k, c, t]) => `<div class="frow"><div class="main"><div class="t mono">${esc(k)}</div><div class="faint">${esc(t)}</div></div><div class="end num">${n(c)}</div></div>`).join('')}</div>` : ''}
      ${f ? block($t('Premier élément'), f.skel) + block($t('Premier élément sans pseudo'), f.skelAnon) + block($t('Premier élément rejeté'), f.skelRej) : `<p class="faint">${$t`Pas de structure enregistrée : réimporte l'archive.`}</p>`}`;
  }

  /* ---------- Conversations : liste et liaison en série ---------- */
  const EV_TXT = LG.keep(() => ({ dossier: $t('dossier = pseudo'), nom: $t("même nom dans l'annuaire"), nom_proche: $t("nom proche dans l'annuaire"), homonyme: $t('homonyme'), nom_pseudo: $t('nom affiché = pseudo'), story: $t('ses stories dans la conversation'), story1: $t('une story dans la conversation'), autre_compte: $t('relié sur ton autre compte'), relation: $t('dans tes relations'), pris: $t('déjà relié à une autre conversation') }));
  const evChips = ev => (ev || []).map(e => `<span class="badge${e === 'pris' || e === 'homonyme' ? ' warn' : e === 'relation' ? '' : ' acc'}">${esc(EV_TXT[e] || e)}</span>`).join('');
  function threadsSheet(acc) {
    const x = S.A[acc];
    const sh = sheet($t('Conversations · ') + accLabel(acc));
    let filt = 'todo';
    const F = [['todo', $t('À relier')], ['probable', $t('Probables')], ['ambigu', $t('Plusieurs pistes')], ['done', $t('Reliées')], ['supprime', $t('Comptes supprimés')], ['small', $t('Petits échanges')], ['groups', $t('Groupes')], ['all', $t('Toutes')]];
    const keep = c => {
      if (filt === 'all') return true;
      if (filt === 'groups') return c.group;
      if (c.group) return false;
      if (filt === 'supprime') return c._conf === 'supprime';
      if (filt === 'done') return !!c._u || c._conf === 'aucun';
      if (c._u || ['supprime', 'aucun', 'moi'].includes(c._conf)) return false;
      if (filt === 'small') return !!c.small;
      if (filt === 'probable' || filt === 'ambigu') return c._conf === filt;
      return !c.small;
    };
    const draw = () => {
      const rows = x.convs.filter(keep).sort((a, b) => (b.n || 0) - (a.n || 0));
      sh.body.innerHTML = `<p class="faint">${$t`Tes liens manuels sont rattachés à la conversation elle-même : ils suivent même si son dossier change d'un export à l'autre.`}</p>
        <div class="actions"><button class="btn sm pri" data-act="triage" data-acc="${esc(acc)}">${$t`Relier en série`}</button>${x.convs.some(c => !c.group && !c._u && c._conf === 'probable') ? `<button class="btn sm" data-act="batch" data-acc="${esc(acc)}">${$t`Valider en lot`}</button>` : ''}</div>
        <div class="chips small">${F.map(([k, l]) => `<button class="chip${filt === k ? ' on' : ''}" data-f="${k}">${l}</button>`).join('')}</div>
        <div class="plist" data-pick>${rows.map(c => { const [cl, cc] = CONF[c._conf] || [$t('Non reliée'), 'drop']; return `<button class="prow" data-c="${esc(c.c)}">${avatar(c.other || c.c)}<div class="main"><div class="t"><span class="pii">${esc(c.title || c.other)}</span></div><div class="s">${pl(c.n || 0, 'message', 'messages')}${c._u ? ' · @' + esc(c._u) : c._sug ? ' · @' + esc(c._sug) + ' ?' : ''} · ${esc(c.box === 'message_requests' ? $t('demandes de message') : $t('boîte de réception'))}</div></div><span class="badge ${cc}">${esc(cl)}</span></button>`; }).join('') || `<p class="empty">${$t`Rien à afficher.`}</p>`}</div>`;
    };
    sh.refresh = draw;
    sh.body.addEventListener('click', e => {
      const f = e.target.closest('[data-f]');
      if (f) { filt = f.dataset.f; draw(); return; }
      const r = e.target.closest('[data-c]');
      if (!r) return;
      const c = x.convs.find(z => z.c === r.dataset.c);
      if (!c) return;
      if (c.group) { openConv(acc, c.c); return; }
      pickUser(acc, c, () => { draw(); refreshBehind(); });
    });
    draw();
  }
  // Une conversation à la fois, la plus fournie d'abord. Balayer à droite : valider la 1re suggestion ; à gauche : personne.
  function triageSheet(onlyAcc) {
    const sh = sheet($t('Relier en série'));
    const accs = onlyAcc ? [onlyAcc] : scope().map(x => x.a.u);
    const skipped = new Set(), hist = [];
    let withSmall = false, cur = null;
    const queue = () => {
      const q = [];
      for (const acc of accs) for (const c of S.A[acc].convs) {
        if (c.group || c._u || ['supprime', 'aucun', 'moi'].includes(c._conf) || skipped.has(acc + '|' + c.c)) continue;
        if (c.small && !withSmall) continue;
        q.push({ acc, c });
      }
      return q.sort((a, b) => (b.c.n || 0) - (a.c.n || 0));
    };
    const smallLeft = () => accs.reduce((t, acc) => t + S.A[acc].convs.filter(c => !c.group && c.small && !c._u && !['supprime', 'aucun', 'moi'].includes(c._conf)).length, 0);
    const draw = () => {
      const q = queue();
      cur = q[0] || null;
      const head = `<div class="tri-top"><span class="faint">${cur ? $t('Reste ') + pl(q.length, 'conversation', 'conversations') : $t('Terminé')}${multi() && cur ? ' · ' + esc(accLabel(cur.acc)) : ''}</span>${hist.length ? `<button class="btn sm" data-tri="undo">${$t`Annuler`}</button>` : ''}</div>`;
      const small = smallLeft();
      const foot = `<label class="tri-opt"><input type="checkbox" data-tri="small"${withSmall ? ' checked' : ''}> ${$t`Inclure les petits échanges${small ? ' (' + n(small) + ')' : ''}`}</label>`;
      if (!cur) {
        sh.body.innerHTML = head + `<p class="empty">${$t`Plus rien à relier ici.`}${skipped.size ? ` ${$t`${pl(skipped.size, 'conversation mise', 'conversations mises')} de côté pour plus tard.`}` : ''}</p>` + foot;
        return;
      }
      const { c } = cur, sug = c.sugg || [];
      const top = sug.find(s => !s.ev.includes('pris')) || null;
      const [cl, cc] = CONF[c._conf] || [$t('Sans piste'), 'drop'];
      sh.body.innerHTML = head + `<div class="tri-card" id="tri-card"><div class="bgk">${$t`Valider`}</div><div class="bgd">${$t`Personne`}</div><div class="in">
        <div class="pers-head">${avatar(c.other || c.c, true)}<div><div class="n"><span class="pii">${esc(c.title || c.other)}</span></div><div class="faint">${$t`${pl(c.n || 0, 'message', 'messages')} · du ${fd(c.first)} au ${fd(c.last)}`}</div></div></div>
        <div class="status"><span class="badge ${cc}">${esc(cl)}</span><span class="badge">${esc(c.box === 'message_requests' ? $t('demandes de message') : $t('boîte de réception'))}</span><span class="badge">${$t`dossier ${esc(c.slug || c.c)}`}</span></div>
        ${sug.length ? `<div class="plist">${sug.map((s, i) => `<button class="prow${s === top ? ' on' : ''}" data-tri="pick" data-u="${esc(s.u)}">${avatar(s.u)}<div class="main"><div class="t"><span class="pii">@${esc(s.u)}</span>${S.dir.get(s.u) ? ` <span class="faint pii">${esc(S.dir.get(s.u))}</span>` : ''}</div><div class="status">${evChips(s.ev)}</div></div>${i === 0 && s === top ? `<span class="end">${$t`1re`}</span>` : ''}</button>`).join('')}</div>` : `<p class="faint">${$t`Aucune piste : cherche le pseudo toi-même, ou indique « personne ».`}</p>`}
        <div class="actions">${top ? `<button class="btn sm pri" data-tri="ok">${$t`Valider`} <span class="pii">@${esc(top.u)}</span></button>` : ''}<button class="btn sm" data-tri="search">${$t`Chercher un pseudo`}</button><button class="btn sm" data-tri="none">${$t`Personne`}</button><button class="btn sm" data-tri="later">${$t`Plus tard`}</button></div>
        <details class="fold" data-tri="peek"><summary class="faint">${$t`Voir les derniers messages`}</summary><div class="tri-msgs"></div></details>
      </div></div><p class="hint">${$t`Balaye vers la droite pour valider la 1re suggestion, vers la gauche pour « personne ».`}</p>` + foot;
    };
    sh.refresh = draw;
    const act = async (kind, u) => {
      if (!cur) return;
      const { acc, c } = cur, k = acc + '|' + c.c;
      const prev = S.links.get(k);
      hist.push({ k, prev: prev ? Object.assign({}, prev) : null, skip: kind === 'later' });
      if (kind === 'later') { skipped.add(k); draw(); return; }
      if (kind === 'pick') await saveLink(acc, c.c, u);
      else if (kind === 'none') await saveLink(acc, c.c, '');
      draw();
    };
    sh.onClose = () => refreshBehind();
    sh.body.addEventListener('click', async e => {
      const b = e.target.closest('[data-tri]');
      if (!b || b.tagName === 'DETAILS' || b.tagName === 'INPUT') return;
      const t = b.dataset.tri;
      if (t === 'undo') {
        const h = hist.pop();
        if (!h) return;
        if (h.skip) skipped.delete(h.k);
        else { if (h.prev) await E.putOne(S.db, 'links', h.prev); else await E.delKeys(S.db, 'links', [h.k]); await relink(); }
        draw(); return;
      }
      if (t === 'pick' || t === 'ok') { const u = t === 'ok' ? ((cur.c.sugg || []).find(s => !s.ev.includes('pris')) || {}).u : b.dataset.u; if (u) await act('pick', u); return; }
      if (t === 'none') return act('none');
      if (t === 'later') return act('later');
      if (t === 'search') { const { acc, c } = cur; pickUser(acc, c, draw); }
    });
    sh.body.addEventListener('change', e => { if (e.target.matches('[data-tri="small"]')) { withSmall = e.target.checked; draw(); } });
    sh.body.addEventListener('toggle', async e => {
      const d = e.target;
      if (!d.matches || !d.matches('details[data-tri="peek"]') || !d.open || !cur) return;
      const { acc, c } = cur, x = S.A[acc];
      const last = (await cursorList('msg', E.prefix(acc, c.c), 'prev', 4)).reverse();
      $('.tri-msgs', d).innerHTML = last.map(m => msgBubble(m, x.self, false, null, c.other)).join('') || `<p class="faint">${$t`Aucun message.`}</p>`;
    }, true);
    // Balayage de la carte
    let g = null;
    sh.body.addEventListener('pointerdown', e => { const card = e.target.closest('#tri-card'); if (!e.isPrimary) return stop(); if (!card || e.target.closest('button, summary, a, input')) return; g = { card, x: e.clientX, y: e.clientY, id: e.pointerId, dx: 0, lock: null, inner: card.querySelector('.in') }; });
    sh.body.addEventListener('pointermove', e => {
      if (!g || e.pointerId !== g.id) return;
      const dx = e.clientX - g.x, dy = e.clientY - g.y;
      if (!g.lock) { if (Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(dy) * 1.4) { g.lock = 'h'; try { g.card.setPointerCapture(e.pointerId); } catch (_) { /* ignoré */ } } else if (Math.abs(dy) > 12) { g = null; return; } else return; }
      g.dx = dx;
      g.inner.style.transform = `translateX(${dx}px)`;
      g.card.querySelector('.bgk').style.opacity = dx > 0 ? Math.min(1, dx / 100) : 0;
      g.card.querySelector('.bgd').style.opacity = dx < 0 ? Math.min(1, -dx / 100) : 0;
    });
    const stop = () => {
      const s = g; g = null;
      if (!s || s.lock !== 'h') return null;
      s.inner.classList.add('anim'); s.inner.style.transform = '';
      s.card.querySelector('.bgk').style.opacity = 0; s.card.querySelector('.bgd').style.opacity = 0;
      return s;
    };
    const end = async e => {
      if (!g || e.pointerId !== g.id) return;
      const s = stop();
      if (!s) return;
      if (s.dx > 100) { vibrate(8); const top = (cur.c.sugg || []).find(x => !x.ev.includes('pris')); if (top) await act('pick', top.u); else { const { acc, c } = cur; pickUser(acc, c, draw); } }
      else if (s.dx < -100) { vibrate(8); await act('none'); }
    };
    sh.body.addEventListener('pointerup', end);
    sh.body.addEventListener('pointercancel', stop);
    draw();
  }

  // Validation en lot des liens probables : un seul indice chacun, donc c'est toi qui coches. Les noms identiques
  // à l'annuaire sont pré-cochés, les noms simplifiés (polices stylisées, accents) ou les autres indices non.
  function batchSheet(onlyAcc) {
    const sh = sheet($t('Valider en lot'));
    const accs = onlyAcc ? [onlyAcc] : scope().map(x => x.a.u);
    const sel = new Map();
    let filt = 'all', last = null;
    const items = () => {
      const out = [];
      for (const acc of accs) for (const c of S.A[acc].convs) {
        if (c.group || c._u || c._conf !== 'probable' || !c._sug) continue;
        const sg = (c.sugg || []).find(z => z.u === c._sug) || { ev: [] };
        out.push({ k: acc + '|' + c.c, acc, c, u: c._sug, ev: sg.ev, exact: sg.ev.includes('nom') && !sg.ev.includes('pris') });
      }
      return out.sort((x, y) => (y.c.n || 0) - (x.c.n || 0));
    };
    let list = items();
    for (const it of list) sel.set(it.k, it.exact);
    const shown = () => list.filter(it => filt === 'all' || (filt === 'exact' ? it.exact : !it.exact));
    const draw = () => {
      const rows = shown(), nSel = list.filter(it => sel.get(it.k)).length, nEx = list.filter(it => it.exact).length;
      sh.body.innerHTML = `<p class="faint">${$t`Chaque lien probable repose sur un seul indice (souvent le même nom dans l'annuaire). Coche ceux que tu reconnais : les noms identiques à l'annuaire sont pré-cochés, les autres non. Rien n'est enregistré avant « Valider ».`}</p>
        ${last ? `<div class="res">${pl(last.length, 'lien validé', 'liens validés')}. <button class="btn sm" data-b="undo">${$t`Annuler cette validation`}</button></div>` : ''}
        ${list.length ? `<div class="chips small"><button class="chip${filt === 'all' ? ' on' : ''}" data-b="f-all">${$t`Tous · ${n(list.length)}`}</button><button class="chip${filt === 'exact' ? ' on' : ''}" data-b="f-exact">${$t`Nom identique · ${n(nEx)}`}</button><button class="chip${filt === 'other' ? ' on' : ''}" data-b="f-other">${$t`Autres indices · ${n(list.length - nEx)}`}</button></div>
        <div class="actions"><button class="btn sm" data-b="all">${$t`Tout cocher`}</button><button class="btn sm" data-b="none">${$t`Tout décocher`}</button></div>
        <div class="plist">${rows.map(it => `<label class="prow brow"><input type="checkbox" data-k="${esc(it.k)}"${sel.get(it.k) ? ' checked' : ''}>${avatar(it.u)}<div class="main"><div class="t">${esc(it.c.otherName || it.c.title || it.c.other)} → <span class="pii">@${esc(it.u)}</span></div><div class="s">${S.dir.get(it.u) ? $t('annuaire : ') + esc(S.dir.get(it.u)) + ' · ' : ''}${pl(it.c.n || 0, 'message', 'messages')}${multi() ? ' · ' + esc(accLabel(it.acc)) : ''}</div><div class="status">${evChips(it.ev)}</div></div></label>`).join('')}</div>
        <div class="actions sticky-act"><button class="btn pri" data-b="go"${nSel ? '' : ' disabled'}>${$t`Valider la sélection (${n(nSel)})`}</button></div>` : `<p class="empty">${$t`Plus aucun lien probable à valider.`}</p>`}`;
    };
    sh.refresh = draw;
    sh.onClose = () => refreshBehind();
    sh.body.addEventListener('change', e => { const k = e.target.dataset && e.target.dataset.k; if (!k) return; sel.set(k, e.target.checked); const b = $('[data-b="go"]', sh.body); const nSel = list.filter(it => sel.get(it.k)).length; if (b) { b.textContent = $t`Valider la sélection (${n(nSel)})`; b.disabled = !nSel; } });
    sh.body.addEventListener('click', async e => {
      const b = e.target.closest('[data-b]');
      if (!b) return;
      const t = b.dataset.b;
      if (t.startsWith('f-')) { filt = t.slice(2); return draw(); }
      if (t === 'all' || t === 'none') { for (const it of shown()) sel.set(it.k, t === 'all'); return draw(); }
      if (t === 'go') {
        const pick = list.filter(it => sel.get(it.k));
        if (!pick.length) return;
        const prev = pick.map(it => ({ k: it.k, rec: S.links.get(it.k) ? Object.assign({}, S.links.get(it.k)) : null }));
        const tx = S.db.transaction('links', 'readwrite');
        for (const it of pick) { const old = S.links.get(it.k) || {}; const rec = { k: it.k, u: it.u }; if (old.not && old.not.length) rec.not = old.not.filter(x => x !== it.u); tx.objectStore('links').put(rec); }
        await E.txDone(tx);
        await relink();
        last = prev;
        list = items();
        toast(pl(pick.length, 'lien validé', 'liens validés'));
        return draw();
      }
      if (t === 'undo' && last) {
        const tx = S.db.transaction('links', 'readwrite');
        for (const p of last) { if (p.rec) tx.objectStore('links').put(p.rec); else tx.objectStore('links').delete(p.k); }
        await E.txDone(tx);
        await relink();
        toast($t('Validation annulée'));
        last = null;
        list = items();
        for (const it of list) if (!sel.has(it.k)) sel.set(it.k, it.exact);
        return draw();
      }
    });
    draw();
  }

  async function rawSheet(acc, p) {
    const rec = await E.getOne(S.db, 'rawx', [acc, p]);
    const dsc = E.describe(p);
    const sh = sheet(dsc.title || dsc.base);
    if (!rec) {
      // Trop gros pour être gardé en entier : on montre la structure enregistrée au dernier import
      let f = null, impId = null;
      for (const i of S.A[acc].imports) { const inv = await invOf(i.id); f = inv.find(g => g.p === p && g.skel); if (f) { impId = i.id; f = safeInv(f); break; } }
      sh.body.innerHTML = `<p class="faint">${$t`Fichier trop volumineux pour être gardé en entier (plus de 700 Ko).`}${f ? $t(' Voici la structure de son premier élément : noms de champs et libellés, chaque valeur remplacée par son type.') : $t(' Réimporte l\'archive avec la V3 pour voir sa structure.')}</p><p class="mono">${esc(p)}</p>
        ${f ? `<div class="actions"><button class="btn sm" data-skel="${esc(p)}" data-imp="${esc(impId)}" data-acc="${esc(acc)}">${$t`Structure détaillée et copie`}</button></div><pre class="pre">${esc(JSON.stringify(f.skel, null, 1))}</pre>` : ''}`;
      return;
    }
    let budget = 2500;
    const val = (v, k) => {
      if (typeof v === 'string') return `<span class="s">${esc(v) || `<i class="faint">${$t`(vide)`}</i>`}</span>`;
      if (typeof v === 'number') { const isTs = /timestamp|^time$|creation|^date/i.test(k || '') && v > 9e8; return `<span class="n">${esc(v)}</span>${isTs ? `<span class="dt">${fdt(v > 1e12 ? v / 1000 : v)}</span>` : ''}`; }
      if (typeof v === 'boolean') return `<span class="n">${v ? $t('vrai') : $t('faux')}</span>`;
      return `<span class="faint">${$t`vide`}</span>`;
    };
    const key = k => (TR[k] ? `${esc(TR[k])} <span class="mono">${esc(k)}</span>` : esc(k));
    const node = (v, k, depth) => {
      if (budget-- <= 0) return '';
      if (v && typeof v === 'object') {
        const arr = Array.isArray(v), keys = arr ? v.map((_, i) => i) : Object.keys(v);
        if (!keys.length) return `<div class="kvl"><span class="k">${$t`${key(k)} :`}</span> <span class="faint">${$t`vide`}</span></div>`;
        const inner = moreList(keys.map(kk => () => node(v[kk], arr ? '#' + (kk + 1) : kk, depth + 1)), 100);
        if (depth === 0) return inner;
        return `<details${depth < 2 ? ' open' : ''}><summary>${key(k)}${arr ? ` · ${pl(keys.length, 'élément', 'éléments')}` : ''}</summary><div class="kvl">${inner}</div></details>`;
      }
      return `<div class="kvl"><span class="k">${$t`${key(k)} :`}</span> ${val(v, k)}</div>`;
    };
    const K = privacyKeys(), sk = E.scrubSkel(E.skeleton(rec.j), K);
    sh.copyText = E.scrubPath(p, K) + '\n' + JSON.stringify(sk);
    sh.body.innerHTML = `<p class="faint">${$t`${esc(dsc.text || '')} Version de l'export du ${fday(rec.date)}.`}</p><p class="mono">${esc(p)}</p>
      <details class="fold"><summary class="faint">${$t`Structure anonymisée (pour me la montrer)`}</summary><div class="actions"><button class="btn sm" data-act="copy-skel">${$t`Copier la structure`}</button></div><pre class="pre">${esc(JSON.stringify(sk, null, 1))}</pre></details>
      <div class="tree">${node(rec.j, '', 0)}</div>${budget <= 0 ? `<p class="faint">${$t`Aperçu limité pour rester fluide.`}</p>` : ''}`;
  }

  /* ================= Imports ================= */
  const MODE_TXT = LG.keep(() => ({ full: $t('depuis le début'), partial: $t('période partielle') }));
  const KIND_BADGE = LG.keep(() => ({ complet: [$t('Complet'), 'acc'], relations: [$t('Abonnés/suivis'), ''], activite: [$t('Activité seule'), ''], autre: [$t('Autre'), ''] }));
  const ICON_BACK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>';
  // Réglages : tout ce qui sert à entretenir l'appli, rangé à part des quatre onglets
  // Plateformes : celles qui ont des données, celles qu'on peut ajouter, celles qui arrivent
  // Une ligne par plateforme : ce qu'elle contient ; dépliée, ses imports, et de quoi recalculer ou effacer
  const PLAT_CARD = { instagram: 'ig-card', youtube: 'yt-card', snapchat: 'sc-card', tiktok: 'tt-card', facebook: 'fb-card', messenger: 'ms-card', whatsapp: 'wa-card', netflix: 'nf-card' };
  function platCard() {
    const list = E.platforms(), avail = platsWithData();
    return `<div class="card" id="plat-card"><h2>${$t`Plateformes`}</h2><p class="faint">${$t`Appuie sur une ligne pour voir ses imports, recalculer ou effacer.`}</p><div class="lns">${PLAT_ORDER.map(id => {
      const p = list.find(q => q.id === id);
      if (!p) return '';
      const has = avail.includes(id), sub = id === 'instagram' ? (has ? pl(S.accounts.length, 'compte importé', 'comptes importés') : $t('Pas encore importé')) : !p.ready ? $t`Arrive avec Miroir ${esc(p.soon || '')}` : UIS[id] ? UIS[id].summary() : $t('Module absent');
      const row = `<span class="pav">${PLAT_ICON[id] || ''}</span><span class="main"><span class="t">${esc(p.label)}</span><span class="s">${sub}</span></span>`;
      if (!has) return `<div class="ln pl p-${id}"><div class="lnh">${row}${p.ready ? `<button class="btn sm" data-act="pick">${$t`Importer`}</button>` : `<span class="badge">${$t`Bientôt`}</span>`}</div></div>`;
      let inner = '';
      if (id === 'instagram') inner = S.accounts.map(igAccount).join(''); else try { inner = UIS[id].settingsHTML(); } catch (_) { /* module sans réglages */ }
      return `<details class="ln pl p-${id}" id="${PLAT_CARD[id]}"><summary class="lnh">${row}</summary><div class="lnb">${inner}${S.plat === id ? '' : `<div class="actions"><button class="btn sm" data-plat-go="${id}">${$t`Afficher ${esc(p.label)}`}</button></div>`}</div></details>`;
    }).join('')}</div></div>`;
  }
  function igAccount(a) {
    const x = S.A[a.u];
    return `<div class="acc-b"><div class="t"><span class="pii">@${esc(a.u)}</span></div><p class="faint"><span class="pii">${a.name ? esc(a.name) : ''}</span>${a.name ? ' · ' : ''}${$t`${pl(x.imports.length, 'import', 'imports')} · ${pl(x.snaps.length, 'instantané', 'instantanés')} d'abonnés`}</p>
      <div class="seg">${[$k('Public'), $k('Privé')].map(l => `<button class="chip${a.label === l ? ' on' : ''}" data-label="${l}" data-acc="${esc(a.u)}">${$t(l)}</button>`).join('')}</div>
      ${x.imports.map(i => {
          const [kb, kc] = KIND_BADGE[i.kind] || ['', ''];
          // Un import 3.0.0 a pu retirer des entrées d'historique (rangées depuis dans l'activité ou les relations) : signe réel, jamais « +- »
          const sg = (v, what, gone) => (!v ? '' : v > 0 ? `+${n(v)} ${what}` : `−${n(-v)} ${what}${gone ? ' ' + gone : ''}`);
          const ad = i.added ? [sg(i.added.act, $t('interactions')), sg(i.added.msg, $t('messages')), sg(i.added.ev, $t("entrées d'historique"), $t("(rangées ailleurs)"))].filter(Boolean).join(', ') : '';
          return `<div class="snap"><div class="main"><div>${fday(i.date)} <span class="badge ${kc}">${kb}</span>${i.mode === 'partial' ? ` <span class="badge warn">${$t`Période partielle`}</span>` : ''}${i.older ? ` <span class="badge">${$t`Plus ancien`}</span>` : ''}</div>
            <div class="faint">${pl(i.parts.length, 'partie', 'parties')} · ${size(i.size)}${i.snap ? $t(' · instantané d\'abonnés') : ''}${ad ? ' · ' + ad : i.added ? $t(' · rien de nouveau') : i.migrated ? $t(' · repris de la V1') : ''}</div></div>
            <button class="icon-btn" data-delimp="${esc(i.id)}" aria-label="${$t`Supprimer cet import`}">${ICON.trash}</button></div>`;
        }).join('')}
      <div class="actions"><button class="btn sm danger" data-act="clearact" data-acc="${esc(a.u)}">${$t`Effacer l'activité`}</button><button class="btn sm danger" data-act="delacc" data-acc="${esc(a.u)}">${$t`Supprimer ce compte`}</button></div></div>`;
  }
  // Le fichier attendu, plateforme par plateforme : en une ligne, puis le détail
  const HOW = LG.keep(() => [
    ['instagram', 'Instagram', $t('ZIP de l\'export, format JSON'), $t('Toutes ses parties, avec la période « Depuis toujours ». Les pages web (HTML) ne se lisent pas.')],
    ['youtube', $t('YouTube et YouTube Music'), $t('ZIP de Google Takeout, tel quel'), $t('Même 2 Go, photos et vidéos comprises : seuls les fichiers de données sont lus. Historique en JSON ou en HTML, les deux passent.')],
    ['snapchat', 'Snapchat', $t('ZIP « mydata », format JSON'), $t('Toutes ses parties. Coche l\'historique des discussions en le demandant.')],
    ['tiktok', 'TikTok', $t('ZIP « TikTok_Data », format JSON'), $t('JSON, pas TXT ; ou le fichier user_data_tiktok.json seul. Le lien de TikTok expire au bout de 4 jours.')],
    ['facebook', 'Facebook', $t('ZIP de Meta, format JSON'), $t('JSON, pas HTML. Le même fichier contient Messenger. Photos, vidéos et dossiers sensibles ne sont jamais ouverts.')],
    ['messenger', 'Messenger', $t('Le même ZIP que Facebook'), $t('Un seul fichier à importer pour les deux : Miroir les sépare tout seul.')],
    ['whatsapp', 'WhatsApp', $t('Une discussion, .txt ou .zip'), $t('Une discussion à la fois, groupe ou privée, et autant que tu veux. « Sans médias » suffit : Miroir compte les photos et les vidéos d\'un ZIP sans jamais les ouvrir.')],
    ['netflix', 'Netflix', $t('ZIP demandé à Netflix, ou liste rapide'), $t('Le ZIP donne tout : heures, durées, profils, recherches, notes et Ma liste. NetflixViewingHistory.csv, prêt tout de suite, n\'a qu\'un titre et une date par ligne. Le ZIP peut le compléter plus tard, sans doublon.')],
  ]);
  async function viewSettings() {
    const busy = S.busy, lb = S.lastBackup;
    const grp = (id, t) => `<h2 class="set-group" id="g-${id}">${t}</h2>`;
    let h = `<div class="view" id="settings"><button class="top-back" data-back>${ICON_BACK}${$t`Retour`}</button><h1 class="ttl">${$t`Réglages`}</h1>
      <div class="chips jump">${[['donnees', $t('Tes données')], ['protection', $t('Protection')], ['appli', $t('Appli')], ['outils', $t('Outils')]].map(([k, l]) => `<button class="chip" data-setgo="${k}">${l}</button>`).join('')}</div>`;
    h += grp('donnees', $t('Tes données')) + `<div class="card" id="import-card"><h2>${$t`Importer des archives`}</h2><p class="faint">${$t`Choisis le ZIP reçu, sans l'ouvrir : la plateforme est reconnue toute seule, et seules les nouveautés s'ajoutent.`}</p>
      <div class="drop-zone"><button class="btn pri" data-act="pick"${busy ? ' disabled' : ''}>${ICON.upload}${$t`Choisir les fichiers`}</button>
      <p>${$t`Plusieurs parties ? Sélectionne-les toutes d'un coup, ou plus tard : elles se complètent.`}</p><p class="pc">${$t`Sur ordinateur, tu peux aussi les déposer n'importe où dans la page.`}</p></div>
      <div id="progress">${busy ? progressHTML(busy) : ''}</div>${!busy && S.lastImport ? resultsHTML(S.lastImport) : ''}
      <h3 class="sec">${$t`Quel fichier, pour quelle plateforme ?`}</h3><div class="lns">${HOW.map(([id, l, s, d]) => `<details class="ln pl p-${id}"><summary class="lnh"><span class="pav">${PLAT_ICON[id]}</span><span class="main"><span class="t">${l}</span><span class="s">${s}</span></span></summary><div class="lnb"><p class="faint">${nbspFr(d)}</p><div class="actions"><button class="btn sm" data-how="${id}">${$t`Comment l'obtenir`}</button></div></div></details>`).join('')}</div></div>`;
    h += platCard();
    h += grp('protection', $t('Sauvegarde et protection'));
    h += `<div class="card" id="backup-card"><h2>${$t`Sauvegarde`}</h2><p class="faint">${$t`${lb ? $t`Dernière sauvegarde : ${fdt(lb.at / 1000)} (${size(lb.size)}${lb.enc ? $t(', protégée par mot de passe') : ''}).` : $t('Aucune sauvegarde pour l\'instant.')} Un fichier enregistré dans tes téléchargements : toute ta base (historique fusionné, étiquettes, liens), compressée et, si tu veux, chiffrée. C'est elle qui te la rend si ton navigateur vide ses données.`}</p>
      ${S.bkNote ? `<div class="bk-note" id="bk-note" role="status">${$t`<b>Range ce fichier dans un endroit sûr.</b> ${S.bkNote === 'enc' ? $t('Il est chiffré : sans ton mot de passe, personne ne peut le lire, toi non plus.') : $t('Il n\'est pas chiffré : quiconque l\'ouvre peut tout lire.')} Le dossier Téléchargements est souvent synchronisé avec Google Drive ou iCloud : déplace-le si tu ne veux pas qu\'une copie parte en ligne.`}</div>` : ''}
      ${inPreview ? `<p class="faint">${$t`Indisponible dans l'aperçu : fonctionne dans l'appli installée.`}</p>` : `<div class="actions"><button class="btn sm pri" data-act="backup"${busy ? ' disabled' : ''}>${ICON.save}${$t`Sauvegarder`}</button><button class="btn sm" data-act="restore"${busy ? ' disabled' : ''}>${$t`Restaurer une sauvegarde`}</button></div>`}</div>`;
    h += lockCard();
    h += `<div class="card"><h2>${$t`Stockage sur le téléphone`}</h2><p class="faint" id="store">${$t`Calcul…`}</p><div class="actions" id="store-act"></div></div>`;
    h += `<div class="card" id="sas-card"><h2>${$t`Rien ne sort du téléphone`}</h2><p class="faint">${$t`Tes archives sont lues directement par le navigateur de ce téléphone. L'appli n'a le droit de contacter aucun serveur (règle de sécurité`} <span class="mono">connect-src 'none'</span>${$t`) : rien n'est envoyé nulle part. Pour le vérifier, active le mode avion : tout continue de fonctionner.`}</p><div class="actions"><button class="btn sm" data-act="sas">${$t`Vie privée et limites`}</button></div></div>`;
    h += grp('appli', $t('Affichage et appli')) + langCard() + themeCard();
    h += `<div class="card" id="update-card"><h2>${$t`Mises à jour`}</h2><p class="faint"><span data-egg="version">Miroir ${APP_VERSION}</span>${$t`. Une nouvelle version s'installe d'elle-même au lancement suivant ; ici, tu peux la chercher tout de suite.`}</p>
      <div class="actions"><button class="btn sm" data-act="upd-check">${$t`Rechercher des mises à jour`}</button></div><div class="upd-res" id="upd-res" aria-live="polite"></div></div>`;
    if (S.installEvt) h += `<div class="card"><h2>${$t`Installer Miroir`}</h2><p class="faint">${$t`Ajoute l'appli à l'écran d'accueil : plein écran, hors ligne.`}</p><div class="actions"><button class="btn pri sm" data-act="install">${$t`Installer`}</button></div></div>`;
    h += `<div class="card" id="guide-card"><h2>${$t`Guide de démarrage`}</h2><p class="faint">${$t`Demander ton archive, les bons réglages et l'import, en 4 écrans.`}</p><div class="actions"><button class="btn sm" data-act="guide">${$t`Revoir le guide`}</button></div></div>`;
    h += shareCard() + (SEC ? SEC.card() : '');
    h += grp('outils', $t('Dépannage et outils')) + structureCard() + dirCard() + advancedCard();
    if (S.ui.advanced) {
      for (const x of S.accounts.map(a => S.A[a.u])) h += await techHTML(x);
      h += toolsCard();
    }
    h += `<div class="card" id="wipe-card"><h2>${$t`Tout effacer`}</h2><p class="faint">${$t`Supprime toutes les données, étiquettes et liens de cet appareil.`}</p><div class="actions"><button class="btn sm danger" data-act="wipe">${$t`Tout effacer`}</button></div></div>
      <p class="hint" data-egg="version">Miroir ${APP_VERSION}</p>
      ${SEC ? `<div class="no-touch"><button class="btn sm" data-egg="non">${$t`Ne pas cliquer`}</button><p class="quip" role="status"></p></div>` : ''}</div>`;
    if (S.view !== 'reglages') return;
    // Un bloc déplié le reste quand la page se redessine (fin d'un import, plateforme effacée)
    const open = $$('#settings details[id][open]').map(d => d.id);
    main.innerHTML = h;
    for (const id of open) { const d = document.getElementById(id); if (d) d.open = true; }
    applyWidths(main);
    storageInfo();
    if (S.ui.advanced) fillTools();
  }
  /* ---------- Thème (5.3.1) ----------
   * Posé par theme.js avant le premier affichage ; ici, seulement le choix. Les boutons changent sur place : la page ne bouge pas. */
  const THEMES = LG.keep(() => [['dark', $t('Sombre')], ['light', $t('Clair')], ['auto', $t('Automatique')]]);
  const themeCard = () => (THEME ? `<div class="card" id="theme-card"><h2>${$t`Thème`}</h2><p class="faint">${$t`Automatique suit le réglage clair ou sombre de ton appareil. Ce choix reste sur cet appareil : il ne part pas dans les sauvegardes.`}</p>
      <div class="seg theme-seg" role="group" aria-label="${$t`Thème`}">${THEMES.map(([k, l]) => `<button class="chip${THEME.get() === k ? ' on' : ''}" data-theme-set="${k}" aria-pressed="${THEME.get() === k}">${l}</button>`).join('')}</div></div>` : '');
  function markTheme() { $$('[data-theme-set]').forEach(b => { const on = b.dataset.themeSet === THEME.get(); b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); }); }
  if (THEME) THEME.onChange(markTheme);
  function pickTheme(v) {
    const was = THEME.now();
    THEME.set(v);
    if (SEC) SEC.theme(was, v);
  }

  /* ---------- Langue (5.6) ----------
   * Posée par i18n.js avant le premier affichage. Le titre reste dans les deux langues : on doit retrouver ce réglage même dans une langue qu'on ne lit pas */
  const LANGS = LG.keep(() => [['auto', $t('Automatique')], ['fr', 'Français'], ['en', 'English']]);
  const langCard = () => `<div class="card" id="lang-card"><h2><span lang="fr">Langue</span> · <span lang="en">Language</span></h2><p class="faint">${nbspFr($t('Automatique suit la langue de ton navigateur : français s\'il est en français, anglais sinon. Tes données ne changent pas, et il n\'y a rien à réimporter.'))}</p>
      <div class="seg theme-seg" role="group" aria-label="Langue">${LANGS.map(([k, l]) => `<button class="chip${LG.get() === k ? ' on' : ''}" data-lang-set="${k}"${k === 'auto' ? '' : ` lang="${k}"`} aria-pressed="${LG.get() === k}">${l}</button>`).join('')}</div></div>`;
  // Tout ce qui est à l'écran est refait dans la nouvelle langue, sans perdre la place dans la page ; les fiches ouvertes se ferment
  LG.onChange(async () => {
    LG.page(document);
    for (const sh of [...sheets]) sh.close();
    if (S.booting || S.locked) return;
    const at = main.scrollTop;
    S.an = null;
    await loadAll(); // rien n'est recalculé : les écrans repartent des mêmes statistiques, sans phrase gardée dans l'autre langue
    await render();
    main.scrollTop = at;
  });
  function pickLang(v) {
    if (LG.set(v)) return toast($t('Langue : français'));
    $$('[data-lang-set]').forEach(b => { const on = b.dataset.langSet === LG.get(); b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
  }

  /* ---------- Rapport de structure anonyme (5.2.3) ----------
   * Pour un fichier qui ne passe pas : le moteur en tire un squelette sans aucune donnée (structureReport, engine.js), dans le
   * fil d'arrière-plan. Il s'affiche en entier : tu vois exactement ce que tu enverrais, et rien ne part tout seul. */
  const structureCard = () => `<div class="card" id="structure-card"><h2>${$t`Un fichier ne passe pas ?`}</h2><p class="faint">${$t`Miroir peut en tirer un rapport de structure : chemins, noms de clés, types et tailles de listes, sans aucun message, pseudo, titre ni date. De quoi corriger l'appli sans rien montrer de toi.`}</p><div class="actions"><button class="btn sm" data-act="structure"${S.busy ? ' disabled' : ''}>${$t`Générer un rapport de structure (anonyme)`}</button></div></div>`;
  const CONTACT = 'contact.miroir@proton.me';
  let structSh = null;
  function structureSheet() {
    if (S.busy) return toast($t('Une opération est déjà en cours.'));
    const sh = structSh = sheet($t('Rapport de structure (anonyme)'));
    sh.body.innerHTML = `<p>${$t`Choisis le fichier JSON ou l'archive ZIP qui pose problème. Il est analysé ici, sur ton téléphone, et rien n'est ajouté à tes données.`}</p>
      <ul class="g-list"><li>${$t`<b>Dans le rapport</b> : chemins des fichiers, noms de clés connus, types des valeurs, tailles des listes.`}</li><li>${$t`<b>Jamais dedans</b> : messages, pseudos, titres, liens, adresses, dates. Tout nom que Miroir ne connaît pas devient « ‹masqué› ».`}</li></ul>
      <div class="actions"><button class="btn pri" data-st-pick>${ICON.upload}${$t`Choisir le fichier`}</button></div><div id="st-out" aria-live="polite"></div>`;
    sh.onClose = () => { if (structSh === sh) structSh = null; };
    sh.body.addEventListener('click', e => {
      if (e.target.closest('[data-st-pick]')) return pickFile('#structure-file');
      if (!sh.report) return;
      if (e.target.closest('[data-st-copy]')) return copyText(sh.report, $t('Rapport'), true);
      if (e.target.closest('[data-st-save]')) { saveImage(new Blob([sh.report], { type: 'application/json' }), 'miroir-structure.json'); toast($t('Rapport enregistré : miroir-structure.json')); }
    });
    return sh;
  }
  async function makeStructure(files) {
    const sh = structSh || structureSheet(), out = sh && $('#st-out', sh.body);
    if (!out) return;
    out.innerHTML = `<p class="hint">${$t`Lecture de la structure…`}</p>`;
    const r = await runTask('structure', { files }, { phase: 'scan', show: false });
    if (sh.closed || !r) return;
    if (r.error) { out.innerHTML = `<p class="warnbox">${esc($x(r.error))}</p>`; return; }
    sh.report = r.res;
    const big = r.res.length > 60000;
    out.innerHTML = `<div class="actions"><button class="btn sm pri" data-st-copy>${ICON.copy}${$t`Copier`}</button><button class="btn sm" data-st-save>${ICON.save}${$t`Télécharger`}</button></div>
      <p class="faint">${$t`Tu peux envoyer ce rapport anonyme à`} <a href="mailto:${CONTACT}">${CONTACT}</a>${$t`. Rien ne part tout seul : relis-le, c'est tout ce qu'il contient.`}</p>
      <pre class="pre" id="st-pre">${esc(big ? r.res.slice(0, 60000) + $t('\n… (la suite est dans la copie et dans le fichier)') : r.res)}</pre>`;
  }
  /* ---------- Partager Miroir (5.2.2) ----------
   * Seulement l'adresse du site de présentation : rien des données. Le QR code est calculé dans la page (qr.js) ;
   * le partage passe par le téléphone, sans que Miroir ne contacte quoi que ce soit. */
  const shareTxt = () => $t("Miroir lit tes archives Instagram, YouTube, Snapchat, TikTok, Facebook, Messenger, WhatsApp et Netflix directement sur ton téléphone. Rien n'est envoyé nulle part.");
  const canShareLink = () => { try { return typeof navigator.share === 'function' && (typeof navigator.canShare !== 'function' || navigator.canShare({ title: 'Miroir', text: shareTxt(), url: SITE_URL })); } catch (_) { return false; } };
  function shareCard() {
    let qr = '';
    try { qr = miroirQR(SITE_URL).svg($t('QR code vers ') + SITE_URL); } catch (_) { /* sans QR code : le lien et les boutons suffisent */ }
    const nat = canShareLink();
    return `<div class="card" id="share-card"><h2>${$t`Partager Miroir`}</h2><p class="faint">${$t`Fais scanner ce QR code, ou envoie le lien du site. Seule cette adresse est partagée, jamais tes données.`}</p>
      ${qr ? `<div class="qrbox">${qr}</div>` : ''}<p class="mono share-url">${esc(SITE_URL)}</p>
      <div class="actions">${nat ? `<button class="btn sm pri" data-act="share-app">${ICON.share}${$t`Partager`}</button>` : ''}<button class="btn sm${nat ? '' : ' pri'}" data-act="share-copy">${ICON.copy}<span>${$t`Copier le lien`}</span></button></div></div>`;
  }
  async function shareApp() {
    if (canShareLink()) {
      try { await navigator.share({ title: 'Miroir', text: shareTxt(), url: SITE_URL }); return; }
      catch (e) { if (e && e.name === 'AbortError') return; /* refusé par le navigateur : copie du lien */ }
    }
    return copyLink();
  }
  async function copyLink() {
    let ok = false;
    try { await navigator.clipboard.writeText(SITE_URL); ok = true; } catch (_) {
      // Presse-papiers refusé ou absent : ancienne méthode, par une zone de texte invisible
      const t = document.createElement('textarea');
      t.value = SITE_URL; t.readOnly = true; t.className = 'offscreen';
      document.body.append(t); t.select();
      try { ok = document.execCommand('copy'); } catch (_e) { ok = false; }
      t.remove();
    }
    toast(ok ? $t('Lien copié : il ne reste qu\'à le coller.') : $t('Copie refusée ici : le lien est affiché sous le QR code.'));
    const b = $('[data-act="share-copy"]');
    if (!ok || !b) return;
    b.classList.add('done'); $('span', b).textContent = $t('Lien copié ✓');
    setTimeout(() => { b.classList.remove('done'); $('span', b).textContent = $t('Copier le lien'); }, 2500);
  }
  // Recherche manuelle d'une mise à jour : vérification immédiate du script hors ligne
  async function checkUpdate() {
    const out = $('#upd-res');
    const say = html => { if (out) out.innerHTML = html; };
    if (!('serviceWorker' in navigator) || !navigator.serviceWorker.controller) return say($t("Vérification indisponible ici : ouvre l'appli installée (ou la page du site) pour qu'elle puisse se mettre à jour."));
    if (navigator.onLine === false) return say(`${$t`<b>Hors ligne.</b> Connecte-toi à Internet puis réessaie.`}`);
    say($t('Recherche…'));
    let reg;
    try {
      reg = await navigator.serviceWorker.getRegistration();
      if (!reg) return say($t('Vérification indisponible : le gestionnaire hors ligne n\'est pas installé.'));
      await reg.update();
    } catch (_) { return say(`${$t`<b>Hors ligne</b> ou site injoignable. Réessaie plus tard.`}`); }
    const w0 = reg.installing;
    if (w0) await new Promise(res => { const done = () => { if (w0.state === 'installed' || w0.state === 'redundant' || w0.state === 'activated') res(); }; w0.addEventListener('statechange', done); setTimeout(res, 20000); });
    if (reg.waiting) {
      S.waiting = reg.waiting;
      return say(`<b>${$t`Nouvelle version prête.`}</b><div class="actions"><button class="btn sm pri" data-act="upd-install">${$t`Installer et relancer`}</button></div>`);
    }
    say($t`<b>Déjà à jour</b> : Miroir ${esc(APP_VERSION)}.`);
  }

  const LOCK_DELAYS = LG.keep(() => [[0, $t('Dès que tu quittes l\'appli')], [60, $t('Après 1 min hors de l\'appli')], [300, $t('Après 5 min')], [900, $t('Après 15 min')]]);
  function lockCard() {
    const L = S.lock;
    return `<div class="card" id="settings-card"><h2>${$t`Code de verrouillage`}</h2>
      <p class="faint">${$t`${L ? $t`Activé · ${esc((LOCK_DELAYS.find(d => d[0] === L.delay) || LOCK_DELAYS[1])[1].toLowerCase())}.` : $t('Désactivé.')} Il empêche d'ouvrir l'appli et de voir tes données à l'écran.`}</p>
      ${L ? `<label class="field">${$t`Verrouiller`}<select data-lockdelay>${LOCK_DELAYS.map(([v, t]) => `<option value="${v}"${v === L.delay ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select></label>
        <div class="actions"><button class="btn sm" data-act="pin-change">${$t`Changer le code`}</button><button class="btn sm" data-act="pin-off">${$t`Retirer le code`}</button><button class="btn sm" data-act="lock-now">${$t`Verrouiller maintenant`}</button></div>`
        : `<div class="actions"><button class="btn sm pri" data-act="pin-on">${$t`Choisir un code`}</button></div>`}
      ${K.why($t('Ce que le code ne protège pas'), $t('Il ne chiffre pas la base : quelqu\'un qui aurait accès aux outils de développement du navigateur de ton téléphone pourrait encore la lire. Tes sauvegardes, elles, peuvent être chiffrées par mot de passe. Le code ne part jamais dans une sauvegarde.'))}</div>`;
  }
  const advancedCard = () => `<div class="card" id="advanced-card"><h2>${$t`Mode avancé`}</h2>
      <label class="switch"><input type="checkbox" data-advanced${S.ui.advanced ? ' checked' : ''}><span>${$t`Afficher les journaux bruts et les outils techniques`}</span></label>${S.ui.advanced ? '' : `<div class="actions"><button class="btn sm" data-act="advanced-on">${$t`Activer le mode avancé`}</button></div>`}
      <p class="faint">${$t`Rapports de lecture, fichiers bruts de l'archive, journaux horodatés, contenu de la base, recalcul et diagnostic, juste en dessous. Désactivé, l'appli ne montre que l'essentiel.`}</p></div>`;
  // Pendant un import : une ligne qui change toutes les 7 s, toujours vraie. Rien pendant une sauvegarde ou une restauration
  function waitLine(p, sec) {
    if (p.phase === 'final') return $t('Tout est lu. Il ne reste plus qu\'à compter.');
    if (!['scan', 'import', 'yt', 'mod'].includes(p.phase)) return '';
    if (p.phase === 'scan') return $t('Je lis le sommaire. Les photos et les vidéos restent fermées.');
    const L = [$t('Je lis, je trie, je range. Toi, tu n\'as rien à faire.')];
    if (p.totalBytes >= 50e6) L.push($t`${size(p.totalBytes)} de données, sans les photos. Personne ne t'en voudra de ne pas avoir tout relu.`);
    L.push($t('Ce qui est déjà connu est ignoré : rien ne sera compté deux fois.'), $t('C\'est ton appareil qui travaille, pas un serveur. S\'il chauffe un peu, c\'est normal.'));
    return L[Math.floor(sec / 7) % L.length];
  }
  function progressHTML(p) {
    const pct = (100 * (p.bytes || p.done || 0)) / Math.max(1, p.totalBytes || p.total || 1);
    const el = Math.round((Date.now() - p.startedAt) / 1000);
    // « mod » : import d'un module de plateforme (Snapchat…), qui donne son nom
    const what = { scan: $t('Lecture des sommaires'), import: $t('Import de @') + esc(p.acc || ''), yt: $t('Import YouTube et YouTube Music'), mod: $t('Import ') + esc(p.label || ''), final: $t('Calculs'), migrate: $t('Mise à jour des données'), backup: $t('Sauvegarde'), restore: $t('Restauration') }[p.phase] || $t('Travail en cours');
    const flow = p.phase === 'yt' || p.phase === 'mod', wait = waitLine(p, el);
    return `<div class="prog"><b>${what}</b> <span class="faint">· ${$t`${Math.floor(el / 60)} min ${String(el % 60).padStart(2, '0')} s`}</span>
      <div class="track"><i data-w="${pct.toFixed(1)}"></i></div>
      <div class="faint">${p.phase === 'import' ? $t`${n(p.done)} / ${n(p.total)} fichiers de données · ${size(p.bytes)} sur ${size(p.totalBytes)}` : flow ? $t`${n(p.done)} entrées lues · ${size(p.bytes)} sur ${size(p.totalBytes)} de données` : esc($x(p.text || ''))}</div>
      ${p.phase === 'import' || flow ? `<div class="file">${esc($x(p.text || ''))}</div>` : ''}${wait ? `<p class="quip">${esc(wait)}</p>` : ''}<p class="faint">${$t`Garde l'appli ouverte pendant l'opération.`}</p></div>`;
  }
  // Ce qui n'a pas pu être lu, dit partout de la même façon (5.4.1) : éléments sans date, fichiers abîmés, regroupés par raison ;
  // le nom du fichier seulement, jamais celui de son dossier (il porte souvent un pseudo)
  function badLines(r) {
    const L = r.undated ? [pl(r.undated, 'élément sans date lisible, écarté', 'éléments sans date lisible, écartés')] : [], by = new Map(), all = r.bad || (Array.isArray(r.errors) ? r.errors : []);
    for (const e of all) { const i = e.indexOf(' : '), k = (i < 0 ? e : e.slice(0, i).split('/').pop() + e.slice(i)); by.set(k, (by.get(k) || 0) + 1); }
    const G = [...by], more = (r.bad ? r.errors : all.length) - G.slice(0, 8).reduce((t, g) => t + g[1], 0);
    const say = k => { const i = k.indexOf(' : '); return i < 0 ? $x(k) : $t`${k.slice(0, i)} : ${$x(k.slice(i + 3))}`; };
    for (const [k, c] of G.slice(0, 8)) L.push(`${$t`${/ : lu en partie/.test(k) ? $t('Abîmé') : $t('Illisible')} : ${say(k)}`}${c > 1 ? ` ${$t`(${n(c)} fichiers)`}` : ''}`);
    if (more > 0) L.push($t`et ${pl(more, 'autre fichier abîmé', 'autres fichiers abîmés')}`);
    if (r.relBad) L.push($t("Liste d'abonnés ou d'abonnements abîmée : pas d'instantané cette fois, pour ne compter aucun faux départ. Réimporte une archive complète."));
    return L;
  }
  function resultsHTML(r) {
    let h = '';
    if (r.cancelled) h += `<div class="res">${$t`Import annulé : rien n'a été modifié.`}</div>`;
    if (r.format && r.format.length) h += `<div class="fmt-box"><b>${$t`${r.format.length > 1 ? $t('Des fichiers sont') : $t('Un fichier est')} au mauvais format`}</b><p>${$t`Il faut du JSON. La marche à suivre tient en quelques étapes.`}</p><button class="btn sm pri" data-act="fmt-help">${$t`Voir comment faire`}</button></div>`;
    for (const x of r.results || []) {
      const lines = [];
      lines.push(x.snap ? $t`Instantané d'abonnés : ${pl(x.followers, 'abonné', 'abonnés')}, ${pl(x.following, 'abonnement', 'abonnements')}` : x.mode === 'partial' && x.relx ? $t`Période partielle : ${pl(x.relx, 'relation notée', 'relations notées')} sans toucher aux instantanés (pas de faux départs)` : $t('Pas de liste d\'abonnés : instantanés inchangés'));
      const ad = x.added, kn = x.known;
      if (ad.act + ad.msg + ad.ev + kn.act + kn.msg + kn.ev) lines.push($t`Ajoutés : ${n(ad.act)} interactions, ${n(ad.msg)} messages, ${n(ad.ev)} entrées d'historique · déjà connus : ${n(kn.act + kn.msg + kn.ev)}`);
      if (x.older) lines.push($t('Export plus ancien que le dernier importé : rien de remplacé, seuls les éléments manquants ont été ajoutés'));
      if (x.renamed) lines.push($t`${pl(x.renamed, 'conversation retrouvée', 'conversations retrouvées')} malgré un changement de dossier`);
      if (x.moved) lines.push($t`${pl(x.moved, 'entrée déplacée', 'entrées déplacées')} des historiques vers l'activité ou les relations (rien de perdu)`);
      const an = Object.values(x.anon || {}).reduce((t2, v) => t2 + v, 0);
      if (an) lines.push($t`${pl(an, 'élément gardé', 'éléments gardés')} sans pseudo (auteur inconnu) : détail dans le rapport de lecture (Réglages, mode avancé)`);
      if (x.errors) lines.push(pl(x.errors, 'fichier illisible', 'fichiers illisibles') + $t(', le reste est importé'), ...badLines(x));
      h += `<div class="res"><b><span class="pii">@${esc(x.acc)}</span></b> · ${$t`export du ${fday(x.date)} · ${pl(x.parts, 'partie', 'parties')} · ${esc(MODE_TXT[x.mode] || '')}`}<br><span class="faint">${lines.map(l => esc(nbspFr(l))).join('<br>')}</span></div>`;
    }
    if (r.links && r.results && r.results.length) { const L = r.links; h += `<div class="res">${$t`Conversations : ${pl(L.sur + L.moi, 'reliée', 'reliées')} automatiquement, ${pl(L.probable, 'lien probable', 'liens probables')}, ${n(L.ambigu)} à plusieurs pistes, ${pl(L.supprime, 'compte supprimé', 'comptes supprimés')}.`}</div>`; }
    for (const m of r.mods || []) h += UIS[m.plat] ? UIS[m.plat].resultHTML(m) : `<div class="res">${$t`<b>${esc(m.label || m.plat)}</b> importé.`}</div>`;
    for (const g of r.gaps || []) h += `<div class="res"><span class="badge warn">${$t`Incomplet`}</span> ${$t`${esc(gapLine(g))} ${g.missing.length > 1 ? $t('Ajoute-les quand tu les auras') : $t('Ajoute-la quand tu l\'auras')} : rien ne sera compté deux fois.`}</div>`;
    if (r.odd) h += `<div class="res">${pl(r.odd, 'fichier au chemin anormal (« ../ ») a été ignoré', 'fichiers aux chemins anormaux (« ../ ») ont été ignorés')}.</div>`;
    // Un @pseudo dans un message d'erreur (archive d'un autre compte…) est flouté en mode discret, comme ailleurs
    let abyme = false; // plusieurs fichiers de Miroir d'un coup : la phrase une seule fois
    const trapLine = g => { if (!g || !SEC || (g === 'miroir' && abyme)) return ''; if (g === 'miroir') abyme = true; return `<p class="quip">${esc(SEC.trap(g))}</p>`; };
    // Le nom d'une discussion WhatsApp est dans celui de son fichier
    const errName = t => (/whats\s?app/i.test(t) && /\.(?:txt|zip)$/i.test(t) ? K.P(t) : esc($t(t)));
    for (const e of r.errors || []) h += `<div class="res err">${$t`<b>${errName(e.name)}</b> : ${esc($x(e.err)).replace(/@[\w.~-]+/g, m => `<span class="pii">${m}</span>`)}`}${trapLine(e.guard)}</div>`;
    if ((r.errors || []).some(e => e.guard !== 'miroir')) h += `<p class="faint"><button class="lnk" data-act="structure">${$t`Générer un rapport de structure (anonyme)`}</button> ${$t`pour signaler le problème sans rien montrer de tes données.`}</p>`;
    return h;
  }
  async function storageInfo() {
    const box = $('#store'), act = $('#store-act');
    if (!box) return;
    try {
      const est = navigator.storage && navigator.storage.estimate ? await navigator.storage.estimate() : null;
      const per = navigator.storage && navigator.storage.persisted ? await navigator.storage.persisted() : null;
      box.textContent = (est ? `${$t`Utilisé par l'appli : ${size(est.usage || 0)} · espace autorisé : ${size(est.quota || 0)}.`} ` : '') + (per === null ? '' : per ? $t('Protégé : le navigateur ne videra pas ces données en cas de manque de place.') : $t("Non protégé : le navigateur pourrait vider ces données s'il manque de place."));
      if (per === false && act) act.innerHTML = `<button class="btn sm" data-act="persist">${$t`Protéger mes données`}</button>`;
    } catch (_) { box.textContent = $t('Information indisponible dans ce navigateur.'); }
  }

  /* ---------- Stockage durable (5.2.2) ----------
   * Demande au navigateur de ne pas vider la base quand le téléphone manque de place. À chaque import ou restauration, et au
   * démarrage s'il y a des données (une fois par mois au plus, pour ne pas insister là où le navigateur pose la question).
   * Rend true (accordé), false (refusé) ou null (fonction absente) ; ne lève jamais d'erreur. */
  const KEEP_KEY = 'miroir-persist';
  async function keepStorage(start) {
    try {
      const st = navigator.storage;
      if (!st || typeof st.persist !== 'function') return null;
      if (typeof st.persisted === 'function' && (await st.persisted())) return true;
      if (start) {
        let last = 0;
        try { last = +localStorage.getItem(KEEP_KEY) || 0; } catch (_) { /* stockage indisponible */ }
        if (Date.now() - last < 30 * 864e5 && Date.now() >= last) return false;
      }
      try { localStorage.setItem(KEEP_KEY, String(Date.now())); } catch (_) { /* ignoré */ }
      return !!(await st.persist());
    } catch (_) { return null; }
  }
  window.addEventListener('appinstalled', () => { keepStorage(); });

  // Lancement d'une tâche lourde dans le fil d'arrière-plan
  let wakeLock = null, progT = 0;
  async function runTask(type, payload, opts = {}) {
    if (S.busy) { toast($t('Une opération est déjà en cours.')); return null; }
    S.busy = { phase: opts.phase || 'scan', text: $t('Préparation…'), done: 0, total: 1, bytes: 0, totalBytes: 1, startedAt: Date.now() };
    $('#iprog').classList.remove('hidden');
    if (opts.show !== false) go('reglages');
    if (type === 'import' || type === 'restore') keepStorage(); // sans attendre : une question du navigateur (Firefox) ne bloque pas l'import
    const wakeOk = !document.featurePolicy || document.featurePolicy.allowsFeature('screen-wake-lock');
    try { if (navigator.wakeLock && wakeOk) wakeLock = await navigator.wakeLock.request('screen'); } catch (_) { wakeLock = null; }
    const url = URL.createObjectURL(new Blob(['(' + engineMain.toString() + ')([' + MODS.map(f => f.toString()).join(',\n') + '])'], { type: 'text/javascript' }));
    let worker;
    const end = async () => {
      if (worker) worker.terminate();
      URL.revokeObjectURL(url);
      S.busy = null;
      $('#iprog').classList.add('hidden');
      try { if (wakeLock) await wakeLock.release(); } catch (_) { /* ignoré */ }
      S.inv = dict();
      await loadAll();
    };
    return new Promise(resolve => {
      try { worker = new Worker(url); } catch (e) { end().then(() => resolve({ error: e.message })); return; }
      worker.onmessage = async ev => {
        const d = ev.data;
        if (d.type === 'progress') {
          Object.assign(S.busy, d);
          $('#iprog i').style.width = (100 * (d.bytes || d.done || 0)) / Math.max(1, d.totalBytes || d.total || 1) + '%';
          const now = Date.now();
          if (now - progT > 150) { progT = now; const box = $('#progress') || $('#mig'); if (box) { box.innerHTML = progressHTML(S.busy); applyWidths(box); } }
        } else if (d.type === 'ask') {
          worker.postMessage({ type: 'answer', id: d.id, value: await (d.q.kind === 'plan' ? askPlan(d.q.groups) : d.q.kind === 'parts' ? askParts(d.q.gaps) : d.q.kind === 'format' ? formatAlert(d.q) : d.q.kind === 'restore' ? askRestore(d.q) : d.q.kind === 'profils' ? askProfiles(d.q) : d.q.kind === 'moi' ? UIS.whatsapp.askWho(d.q) : askAccount(d.q)) });
        } else if (d.type === 'done') { await end(); resolve({ res: d.res }); }
        else if (d.type === 'error') { await end(); resolve({ error: d.message, guard: d.guard }); }
      };
      worker.onerror = async e => { e.preventDefault(); await end(); resolve({ error: e.message || $t('Erreur inattendue (mémoire insuffisante ?)') }); };
      worker.postMessage(Object.assign({ type }, payload));
    });
  }
  const META_DYI = 'https://accountscenter.instagram.com/info_and_permissions/dyi/', FB_DYI = 'https://accountscenter.facebook.com/info_and_permissions/dyi/';
  /* ---------- Archive au mauvais format (5.2.2) ----------
   * Une alerte plein écran, avant toute écriture : ce qui bloque, pourquoi, et comment redemander l'archive en JSON. */
  const FMT_GUIDE = LG.keep(() => ({
    instagram: { label: 'Instagram', url: META_DYI, link: $t("Ouvrir la page d'export de Meta"), steps: [`${$t`Instagram › <b>Paramètres</b> › <b>Espace Comptes</b> › <b>Vos informations et autorisations</b> › <b>Exporter vos informations</b>.`}`, `${$t`Crée une exportation <b>sur ton appareil</b>.`}`, `${$t`Format : <b>JSON</b>, à la place de HTML. Plage de dates : <b>Depuis toujours</b>.`}`, $t('Importe ici le nouveau ZIP, sans l\'ouvrir.')] },
    tiktok: { label: 'TikTok', steps: [`${$t`TikTok › <b>Profil</b> › menu <b>☰</b> › <b>Paramètres et confidentialité</b> › <b>Compte</b> › <b>Télécharger tes données</b>.`}`, `${$t`Choisis <b>Toutes les données</b>.`}`, `${$t`Format du fichier : <b>JSON</b>, à la place de TXT.`}`, $t('Télécharge-la dans les 4 jours (ensuite le lien expire), puis importe ici le ZIP, sans l\'ouvrir.')] },
    snapchat: { label: 'Snapchat', url: 'https://accounts.snapchat.com/', link: $t('Ouvrir le site de Snapchat'), steps: [`${$t`Snapchat › <b>Paramètres</b> › <b>Mes données</b>.`}`, `${$t`Active <b>« Exporter des fichiers JSON »</b> : sans ça, Snapchat n'envoie que des pages web.`}`, $t('Laisse la plage de dates désactivée, puis envoie la demande.'), `${$t`Importe ici le fichier <b>mydata~….zip</b>, sans l'ouvrir.`}`] },
    facebook: { label: 'Facebook', url: FB_DYI, link: $t("Ouvrir la page d'export de Meta"), steps: [`${$t`Facebook › <b>Paramètres</b> › <b>Espace Comptes</b> › <b>Vos informations et autorisations</b> › <b>Exporter vos informations</b>.`}`, `${$t`Crée une exportation, choisis ton profil <b>Facebook</b>, puis <b>Exporter vers l'appareil</b>.`}`, `${$t`Format : <b>JSON</b>, à la place de HTML. Plage de dates : <b>Depuis toujours</b>.`}`, $t('Importe ici le nouveau ZIP, sans l\'ouvrir : Messenger est dedans.')] },
    messenger: { label: 'Messenger', url: FB_DYI, link: $t("Ouvrir la page d'export de Meta"), steps: [`${$t`Messenger est dans l'export de Facebook : <b>Espace Comptes</b> › <b>Vos informations et autorisations</b> › <b>Exporter vos informations</b>.`}`, `${$t`Crée une exportation, choisis ton profil <b>Facebook</b>, puis <b>Exporter vers l'appareil</b>. Garde au moins <b>Messages</b> dans les informations à inclure.`}`, `${$t`Format : <b>JSON</b>, à la place de HTML. Plage de dates : <b>Depuis toujours</b>.`}`, $t('Importe ici le nouveau ZIP, sans l\'ouvrir.')] },
    youtube: { label: 'YouTube', url: 'https://takeout.google.com/', link: $t('Ouvrir Google Takeout'), steps: [`${$t`Google Takeout › <b>Tout désélectionner</b>, puis coche <b>YouTube et YouTube Music</b>.`}`, `${$t`<b>Formats multiples</b> › ligne « historique » : choisis <b>JSON</b>.`}`, $t('Importe ici le ZIP reçu, sans l\'ouvrir.')], note: $t("L'historique YouTube est la seule exception : dans le ZIP de Takeout, Miroir sait aussi le lire en HTML.") },
  }));
  function formatAlert(q) {
    return new Promise(resolve => {
      const files = q.files || [], rest = q.rest || [], ids = Object.keys(FMT_GUIDE);
      const known = [...new Set(files.map(f => f.plat).filter(p => FMT_GUIDE[p]))], tabs = files.some(f => !FMT_GUIDE[f.plat]) ? ids : known;
      const fmts = [...new Set(files.map(f => (f.fmt === 'txt' ? 'TXT' : 'HTML')))], fmt = fmts.join($t(' et ')), many = files.length > 1;
      let cur = known[0] || tabs[0], go = false;
      const sh = sheet($t('Import arrêté'));
      sh.el.classList.add('fmt-alert'); sh.el.setAttribute('role', 'alertdialog');
      sh.onClose = () => resolve(go);
      const why = [fmts.includes('HTML') ? $t('Le HTML est une page web : fait pour être affiché dans un navigateur, pas pour être analysé de façon fiable.') : '', fmts.includes('TXT') ? $t('Le TXT est un texte brut : fait pour être lu à l\'écran, pas pour être analysé de façon fiable.') : '', $t('Le JSON contient les mêmes informations, rangées pour qu\'une appli les lise sans se tromper.')].filter(Boolean).join(' ');
      const draw = () => {
        const g = FMT_GUIDE[cur];
        sh.body.innerHTML = `<div class="g-mascot">${mascot('surpris')}</div>
          <h1 class="fmt-h" tabindex="-1">${$t`${many ? $t('Ces fichiers sont') : $t('Cette archive est')} au format ${fmt}. Il faut du JSON.`}</h1>
          <p class="fmt-files pii">${files.slice(0, 3).map(f => esc(f.name)).join('<br>')}${files.length > 3 ? `<br>${$t`et ${pl(files.length - 3, 'autre', 'autres')}`}` : ''}</p>
          <p class="fmt-ok">${$t`<b>Rien n'a été importé, rien n'est abîmé.</b> C'est une erreur très courante : ce format est souvent coché d'avance.`}</p>
          <h2>${$t`Pourquoi ça bloque`}</h2><p>${why}</p>
          <h2>${tabs.length > 1 ? $t('Redemander l\'archive en JSON') : $t`Redemander l'archive en JSON à ${g.label}`}</h2>
          ${tabs.length > 1 ? `<div class="chips fmt-tabs">${tabs.map(t => `<button class="chip${t === cur ? ' on' : ''}" data-fmt="${t}" aria-pressed="${t === cur}">${FMT_GUIDE[t].label}</button>`).join('')}</div>` : ''}
          <ol class="g-steps">${g.steps.map(s => `<li>${s}</li>`).join('')}</ol>
          ${g.note ? `<p class="faint">${g.note}</p>` : ''}
          ${g.url ? `<a class="btn full" href="${g.url}" target="_blank" rel="noopener noreferrer">${g.link}</a>` : ''}
          <div class="actions sticky-act">${rest.length ? `<button class="btn pri" data-fmt-go>${rest.length > 1 ? $t`Importer les ${n(rest.length)} autres fichiers` : $t("Importer l'autre fichier")}</button><button class="btn" data-fmt-stop>${$t`Tout annuler`}</button>` : `<button class="btn pri full" data-fmt-stop>${$t`J'ai compris`}</button>`}</div>
          <p class="faint fmt-more">${$t`C'est bien du JSON ?`} <button class="lnk" data-fmt-struct>${$t`Générer un rapport de structure (anonyme)`}</button></p>`;
      };
      sh.body.addEventListener('click', e => {
        const t = e.target.closest('[data-fmt]');
        if (t) { cur = t.dataset.fmt; const y = sh.body.scrollTop; draw(); sh.body.scrollTop = y; return; }
        if (e.target.closest('[data-fmt-struct]')) { sh.close(); return structureSheet(); }
        if (e.target.closest('[data-fmt-go]')) { go = true; sh.close(); } else if (e.target.closest('[data-fmt-stop]')) sh.close();
      });
      draw();
      $('.fmt-h', sh.body).focus({ preventScroll: true });
      vibrate(30);
    });
  }
  function askAccount(q) {
    return dialog({
      title: $t('À quel compte appartient ce fichier ?'),
      text: $t`« ${q.zip} » ne contient pas le pseudo du compte (fichier renommé ou partie sans informations personnelles).`,
      buttons: [...q.options.map(o => ({ label: '@' + o, value: o, cls: 'pri' })), { label: $t('Autre pseudo (saisi ci-dessus)'), value: '$input' }, { label: $t('Ignorer ce fichier'), value: null }],
      input: $t('Autre pseudo'),
    });
  }
  // Parties d'un export qui manquent (5.2.3) : dit avant la moindre écriture, et c'est toi qui décides
  const partsTxt = L => (L.length > 1 ? $t`les parties ${L.slice(0, -1).join(', ')} et ${L[L.length - 1]}` : $t`la partie ${L[0]}`);
  const gapLine = g => $t`${g.have.length > 1 ? $t('Présentes') : $t('Présente')} : ${partsTxt(g.have.slice(0, 20))}. Il manque ${partsTxt(g.missing.slice(0, 20))}${g.missing.length > 20 ? $t('…') : ''}.`;
  function askParts(gaps) {
    return dialog({
      title: gaps.length > 1 || gaps[0].missing.length > 1 ? $t('Il manque des parties') : $t('Il manque une partie'),
      text: gaps.map(gapLine).join(' ') + $t(" Rien n'a encore été importé. Tu peux annuler et sélectionner toutes les parties d'un coup, ou importer celles-ci : tes données resteront justes mais incomplètes, et la partie manquante pourra être ajoutée plus tard sans doublon."),
      buttons: [{ label: $t('Annuler et tout sélectionner'), value: false, cls: 'pri' }, { label: $t('Importer quand même'), value: true }],
    });
  }
  // Sélecteur d'import : « Depuis le début » (par défaut) ou « Période partielle », pour chaque export
  function askPlan(groups) {
    return new Promise(resolve => {
      const modes = {};
      for (const g of groups) modes[g.key] = g.safe ? 'partial' : 'full'; // liste d'abonnés peut-être incomplète : jamais de faux départs d'office
      const sh = sheet($t('Avant d\'importer'));
      let decided = false;
      sh.onClose = () => { if (!decided) resolve(null); };
      const draw = () => {
        sh.body.innerHTML = `<p class="faint">${$t`Indique comment chaque export a été demandé à Instagram. L'activité (likes, commentaires, messages) est toujours fusionnée sans doublon.`}</p>` + groups.map(g => {
          const has = [g.rels ? $t('abonnés/suivis') : '', g.acts ? $t('interactions') : '', g.msgs ? $t('messages') : ''].filter(Boolean).join(', ') || $t('autres données');
          const sel = g.rels;
          return `<div class="card"><h2><span class="pii">@${esc(g.acc)}</span> · ${$t`export du ${fday(g.date)}`}</h2><p class="faint">${$t`${pl(g.parts.length, 'partie', 'parties')} · ${size(g.size)} · contient : ${esc(has)}`}${g.followers != null ? ` · ${pl(g.followers, 'abonné', 'abonnés')}` : ''}</p>
            ${sel ? `<div class="seg2" data-key="${esc(g.key)}"><button class="${modes[g.key] === 'full' ? 'on' : ''}" data-mode="full">${$t`Depuis le début`}</button><button class="${modes[g.key] === 'partial' ? 'on' : ''}" data-mode="partial">${$t`Période partielle`}</button></div>
            <p class="faint">${modes[g.key] === 'full' ? $t('La liste d\'abonnés devient un nouvel instantané daté : arrivées et départs calculés par rapport au précédent.') : $t('La liste d\'abonnés est ignorée pour les comparaisons (elle ne couvre que la période) : aucun faux départ.')}</p>
            ${g.warn ? `<p class="warnbox">${esc($x(g.warn))}</p>` : ''}` : `<p class="faint">${$t`Pas de liste d'abonnés dans cet export : seule l'activité est fusionnée, tes instantanés ne changent pas.`}</p>`}</div>`;
        }).join('') + `<div class="actions"><button class="btn pri" data-go>${$t`Importer`}</button><button class="btn" data-cancel>${$t`Annuler`}</button></div>`;
      };
      sh.body.addEventListener('click', e => {
        const m = e.target.closest('[data-mode]');
        if (m) { modes[m.closest('[data-key]').dataset.key] = m.dataset.mode; draw(); return; }
        if (e.target.closest('[data-go]')) { decided = true; sh.close(); resolve({ modes }); }
        if (e.target.closest('[data-cancel]')) { decided = true; sh.close(); resolve(null); }
      });
      draw();
    });
  }
  /* Profils d'une archive Netflix (5.5) : une même archive réunit ceux de toute la famille. Seuls les profils déjà suivis ici sont cochés d'avance :
     pour les autres, c'est à toi de le dire. Ceux qui restent de côté n'entrent pas dans la base, pas même leur nom. */
  function askProfiles(q) {
    return new Promise(resolve => {
      const L = q.list, on = new Set(L.filter(p => p.known).map(p => p.u)), sh = sheet($t('Avant d\'importer'));
      let ans = null;
      sh.onClose = () => resolve(ans);
      // Période en bref : « mars 2026 », « mars 2025 à juin 2026 » sur moins de deux ans, sinon les années
      const per = p => { const a = new Date(p.first), b = new Date(p.last), y = b.getFullYear() - a.getFullYear(), m = d => MSF.format(d); return y > 1 ? $t`${a.getFullYear()} à ${b.getFullYear()}` : m(a) === m(b) ? m(b) : $t`${m(a)} à ${m(b)}`; };
      const vols = p => [[p.n ? pl(p.n, 'visionnage', 'visionnages') : $t('Aucun visionnage'), p.n && per(p)], [p.s && pl(p.s, 'recherche', 'recherches'), p.r && pl(p.r, 'note', 'notes')], [p.l && pl(p.l, 'titre', 'titres') + $t(' dans Ma liste')]].map(l => l.filter(Boolean).map(t => t.replace(/ /g, '\u00a0')).join(' · ')).filter(Boolean);
      const row = p => `<label class="prow brow"><input type="checkbox" data-prof="${esc(p.u)}"${on.has(p.u) ? ' checked' : ''}><div class="main"><div class="t">${p.name ? `<span class="pii">${esc(p.name)}</span>` : $t('Profil sans nom')}</div>${vols(p).map(t => `<div class="s">${t}</div>`).join('')}${p.known ? `<div class="status"><span class="badge acc">${p.quick ? $t('Suivi par ta liste rapide') : $t('Déjà importé')}</span></div>` : ''}</div></label>`;
      sh.body.innerHTML = nbspFr(`<p class="lede tight">${$t`Cette archive Netflix réunit ${n(L.length)} profils. Coche ceux que tu veux garder.`}</p>
        <div class="plist picks p-netflix"><label class="prow brow all"><input type="checkbox" data-all><div class="main"><div class="t">${$t`Tous les profils`}</div></div></label>${L.map(row).join('')}</div>
        <p class="faint">${$t`Des autres, rien ne sera enregistré, pas même leur nom. Tu pourras en ajouter un plus tard : réimporte la même archive, rien ne sera compté deux fois.`}</p>
        <div class="actions sticky-act"><button class="btn pri" data-go></button><button class="btn" data-cancel>${$t`Annuler`}</button></div>`);
      const draw = () => {
        const all = $('[data-all]', sh.body), b = $('[data-go]', sh.body);
        all.checked = on.size === L.length; all.indeterminate = on.size > 0 && on.size < L.length;
        for (const i of $$('[data-prof]', sh.body)) i.checked = on.has(i.dataset.prof);
        b.disabled = !on.size; b.textContent = on.size > 1 ? $t`Importer ${n(on.size)} profils` : on.size ? $t('Importer ce profil') : $t('Importer');
      };
      sh.body.addEventListener('change', e => {
        const t = e.target;
        if (t.dataset.prof) { if (t.checked) on.add(t.dataset.prof); else on.delete(t.dataset.prof); } else if (t.hasAttribute('data-all')) { on.clear(); if (t.checked) for (const p of L) on.add(p.u); }
        draw();
      });
      sh.body.addEventListener('click', e => {
        if (e.target.closest('[data-go]')) { ans = L.map(p => p.u).filter(u => on.has(u)); sh.close(); } else if (e.target.closest('[data-cancel]')) sh.close();
      });
      draw();
    });
  }
  // Nouvelle version en attente : l'installer d'abord est proposé, avant tout import (bouton ou dépôt)
  async function importReady() {
    if (!S.waiting) return true;
    const go = await dialog({ title: $t('Nouvelle version prête'), text: $t("Installe-la avant d'importer : sinon l'import tournera avec l'ancienne version."), buttons: [{ label: $t('Installer maintenant'), value: 'up', cls: 'pri' }, { label: $t('Importer quand même'), value: 'go' }, { label: $t('Annuler'), value: null }] });
    if (go === 'up') { S.updating = true; S.waiting.postMessage('skip'); }
    return go === 'go';
  }
  /* ---------- Dépôt de fichiers sur ordinateur (5.3.1) ----------
   * N'importe où dans la page. Sans ça, le navigateur quittait Miroir pour ouvrir le fichier déposé : c'est donc empêché même quand
   * le dépôt n'est pas possible (verrou, guide, fiche ou question ouverte, opération en cours). */
  const hasFiles = e => !!e.dataTransfer && [...e.dataTransfer.types].includes('Files');
  const canDrop = () => !S.busy && !S.locked && !S.booting && !$('.modal-wrap, .pin, #sas, #guide, #boom') && (!sheets.length || !!structSh);
  const dragOff = () => document.body.classList.remove('drag');
  document.addEventListener('dragover', e => {
    if (!hasFiles(e)) return;
    e.preventDefault();
    const ok = canDrop();
    e.dataTransfer.dropEffect = ok ? 'copy' : 'none';
    document.body.classList.toggle('drag', ok);
  });
  document.addEventListener('dragleave', e => { if (!e.relatedTarget) dragOff(); });
  document.addEventListener('dragend', dragOff);
  document.addEventListener('drop', async e => {
    if (!hasFiles(e)) return;
    e.preventDefault(); dragOff();
    if (!canDrop()) return;
    const files = [...e.dataTransfer.files];
    if ([...(e.dataTransfer.items || [])].some(i => { const x = i.webkitGetAsEntry && i.webkitGetAsEntry(); return !!x && x.isDirectory; })) return toast($t("C'est un dossier : dépose plutôt le ZIP reçu, sans l'ouvrir."), 4500);
    if (!files.length) return;
    if (structSh) return makeStructure(files);
    if (files.length === 1 && /\.miroir$/i.test(files[0].name)) return doRestore(files[0]); // demande confirmation avant de remplacer quoi que ce soit
    if (await importReady()) startImport(files);
  });
  /* ---------- Fichiers reçus par le partage d'Android (5.7) ----------
   * WhatsApp › Exporter la discussion › Miroir : le script hors ligne (sw.js) range les fichiers dans une boîte sur le téléphone et relance
   * l'appli, qui les prend ici. La boîte est vidée aussitôt lue ; des fichiers oubliés depuis plus d'un quart d'heure sont jetés sans être lus. */
  const SHARED = 'miroir-partage';
  async function takeShared() {
    const why = new URLSearchParams(location.search).get('partage'), files = [];
    if (why !== null) try { history.replaceState(history.state, '', location.pathname); } catch (_) { /* l'adresse reste : sans effet */ }
    try {
      if (!('caches' in window) || !(await caches.has(SHARED))) return { why, files };
      const box = await caches.open(SHARED);
      for (const k of await box.keys()) {
        const r = await box.match(k), t = +r.headers.get('X-Heure');
        if (Date.now() - t < 15 * 60000) { const b = await r.blob(); files.push(new File([b], decodeURIComponent(r.headers.get('X-Nom') || '') || 'partage.zip', { type: b.type })); }
      }
      await caches.delete(SHARED);
    } catch (_) { /* boîte illisible : le fichier reste dans WhatsApp, à partager de nouveau */ }
    return { why, files };
  }
  async function importShared({ why, files }) {
    if (files.length) return startImport(files);
    if (why === 'plein') toast($t('Pas assez de place pour recevoir ce fichier. Libère de l\'espace, ou exporte la discussion sans ses médias.'), 6000);
    else if (why !== null) toast($t('Rien à importer : Miroir attend un fichier .txt ou .zip.'), 5000);
  }
  async function startImport(files) {
    if (!files.length) return;
    S.lastImport = null;
    const r = await runTask('import', { files });
    if (!r) return;
    S.lastImport = r.error ? { results: [], errors: [{ name: $k('Import'), err: r.error, guard: r.guard }] } : r.res;
    if (r.res && r.res.results && r.res.results.length) {
      const accs = [...new Set(r.res.results.map(x => x.acc))];
      S.sel = accs.length === 1 ? accs[0] : S.accounts.length > 1 ? 'all' : S.sel;
    }
    // La plateforme qu'on vient d'importer devient celle affichée (Instagram si les deux à la fois)
    const got = r.res ? [...(r.res.results && r.res.results.length ? ['instagram'] : []), ...(r.res.mods || []).map(m => m.plat)] : [];
    if (got.length && platsWithData().includes(got[0])) { S.plat = got[0]; S.ui.plat = got[0]; try { await E.kvSet(S.db, 'ui', S.ui); } catch (_) { /* ignoré */ } }
    go('reglages');
    const none = r.res && !r.res.cancelled && !(r.res.results || []).length && !(r.res.mods || []).length && (r.res.errors || []).length;
    // Rien d'autre que du HTML (ou du TXT) dans la sélection : l'alerte s'ouvre maintenant, la tâche est déjà finie et la base intacte
    if (none && r.res.format && r.res.format.length) { await formatAlert({ files: r.res.format, rest: [] }); return; }
    // Des fichiers abîmés dans une archive par ailleurs lisible : le message ne dit pas que tout va bien
    const hurt = !r.error && [...(r.res.results || []), ...(r.res.mods || [])].some(x => (Array.isArray(x.errors) ? x.errors.length : x.errors));
    toast(r.error ? $t('Import interrompu') : r.res.cancelled ? $t('Import annulé') : none ? $t("Rien n'a été importé : voir le détail") : hurt ? $t('Import terminé, sauf des fichiers abîmés : voir le détail') : $t('Import terminé : Miroir est à jour'));
  }
  async function doBackup() {
    const pw = await dialog({ title: $t('Sauvegarder'), text: $t('Sans mot de passe, le fichier n\'est pas chiffré : quiconque l\'ouvre peut lire tes messages. Avec, impossible de le restaurer si tu l\'oublies. Le dossier Téléchargements est souvent synchronisé avec Google Drive ou iCloud : range le fichier dans un endroit sûr.'), input: $t('Mot de passe (facultatif)'), password: true, buttons: [{ label: $t('Sauvegarder'), value: '$input', cls: 'pri' }, { label: $t('Annuler'), value: false }] });
    if (pw === false) return;
    if (pw) {
      const pw2 = await dialog({ title: $t('Confirme le mot de passe'), input: $t('Mot de passe'), password: true, buttons: [{ label: $t('Confirmer'), value: '$input', cls: 'pri' }, { label: $t('Annuler'), value: false }] });
      if (pw2 !== pw) { toast(pw2 === false ? $t('Sauvegarde annulée') : $t('Les mots de passe ne correspondent pas')); return; }
    }
    const r = await runTask('backup', { password: pw || '', secrets: SEC ? SEC.list() : [] }, { phase: 'backup' });
    if (!r) return;
    if (r.error) { toast($t('Sauvegarde impossible : ') + $x(r.error)); go('reglages'); return; }
    const d = new Date(), name = $t`miroir-sauvegarde-${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}.miroir`;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(r.res); a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    S.bkNote = pw ? 'enc' : 'clair';
    toast($t('Sauvegarde enregistrée dans tes téléchargements : ') + name);
    go('reglages');
    setTimeout(() => { const b = $('#bk-note'); if (b) b.scrollIntoView({ block: 'center' }); }, 60);
  }
  const bkWhen = h => (h.date ? $t`Sauvegarde du ${fdt(Date.parse(h.date) / 1000)}` : $t('Sauvegarde sans date')) + (h.appv ? $t`, Miroir ${h.appv}` : '');
  /* Aperçu avant restauration (5.4.1) : ce que contient le fichier, plateforme par plateforme, et ce que l'appli y perdrait (dit en premier).
     Appelé par le moteur une fois tout le fichier vérifié : rien n'est écrit avant « Confirmer la restauration ». */
  function askRestore(q) {
    const inFile = q.plats.filter(p => p.inFile), lost = q.plats.filter(p => !p.inFile), over = q.plats.some(p => p.inApp);
    const row = (p, sub, warn) => `<li class="bk-p p-${p.id}"><span class="pav">${PLAT_ICON[p.id]}</span><span class="main"><b>${esc(PLAT_NAME[p.id])}</b>${sub.map(t => `<span class="s">${t}</span>`).join('')}${warn ? `<span class="s w">${warn}</span>` : ''}</span></li>`;
    const two = p => p.words || [$k('compte'), $k('comptes')], vols = p => [...(p.accs > 1 ? [pl(p.accs, two(p)[0], two(p)[1])] : []), ...p.vol.map(v => pl(v.n, v.words[0], v.words[1]))].map(t => t.replace(' ', '\u00a0')); // le nombre reste avec son mot
    const html = `<p>${esc(bkWhen(q))}${q.enc ? $t(', protégée par mot de passe') : ''}. ${size(q.size).replace(' ', '\u00a0')}, ${pl(q.records, 'élément vérifié', 'éléments vérifiés').replace(' ', '\u00a0')}${inFile.length > 1 ? $t`, ${inFile.length}\u00a0plateformes` : ''}.</p>
      ${lost.length ? `<div class="bk-lost"><b>${lost.length > 1 ? $t('Absents de ce fichier') : $t('Absent de ce fichier')}</b><span class="s">${esc(lost.length > 1 ? $t`${lost.map(p => PLAT_NAME[p.id]).join(', ')} : leurs données seront effacées de l'appli.` : $t`${PLAT_NAME[lost[0].id]} : ses données seront effacées de l'appli.`)}</span></div>` : ''}
      <ul class="bk-l">${inFile.map(p => row(p, [vols(p).join('\u00a0· ') || $t`${$t(two(p)[0])} sans activité`], p.more ? (p.more > 1 ? $t`L'appli en a ${n(p.more)} de plus : ils seront perdus.` : $t`L'appli en a ${n(p.more)} de plus : il sera perdu.`) : '')).join('') || `<li class="bk-p off"><span class="main"><b>${$t`Aucune plateforme`}</b><span class="s">${$t`Cette sauvegarde a été faite avec une appli vide.`}</span></span></li>`}</ul>
      ${q.odd ? `<p class="faint">${pl(q.odd, 'valeur anormale sera écartée', 'valeurs anormales seront écartées')}.</p>` : ''}
      <p class="faint">${over ? $t('Restaurer remplace tout ce qui est dans l\'appli par le contenu de ce fichier. Impossible à annuler.') : $t('L\'appli est vide : rien ne sera remplacé.')}</p>`;
    $('#toast').innerHTML = '';
    return dialog({ title: $t('Ce que contient ce fichier'), html: nbspFr(html), buttons: [{ label: $t('Confirmer la restauration'), value: true, cls: over ? 'danger' : 'pri' }, { label: $t('Annuler'), value: false }] });
  }
  async function doRestore(file) {
    let head;
    const refuse = (msg, guard) => dialog({ title: $t('Restauration refusée'), text: msg + (guard && SEC ? ' ' + SEC.trap(guard) : ''), buttons: [{ label: $t('Fermer'), value: true, cls: 'pri' }] });
    try { head = (await E.readHeader(file)).head; } catch (e) { await refuse(e.message, e.guard); return; }
    // Le fichier est lu et vérifié en entier, puis montré (askRestore) ; un mot de passe faux se retape, sans rien perdre
    let r, err = '';
    do {
      let pw = '';
      if (head.enc) {
        pw = await dialog({ title: $t('Sauvegarde protégée'), text: nbspFr($t`${bkWhen(head)}. Saisis son mot de passe : tu verras ce qu'elle contient avant de restaurer.`), err, input: $t('Mot de passe'), password: true, buttons: [{ label: $t('Voir le contenu'), value: '$input', cls: 'pri' }, { label: $t('Annuler'), value: false }] });
        if (pw === false) { if (err) go('reglages'); return; } // après un essai raté, la barre de progression restait à l'écran
        if (!pw) { err = $t('Saisis le mot de passe choisi au moment de la sauvegarde.'); r = null; continue; }
      }
      r = await runTask('restore', { file, password: pw }, { phase: 'restore' });
      if (!r) return;
      err = r.error && /^Mot de passe/.test(r.error) ? $x(r.error) + $t(' Rien n\'a changé dans l\'appli.') : '';
    } while (err);
    if (r.error) { go('reglages'); await refuse($x(r.error), r.guard); return; }
    if (r.res.cancelled) { go('reglages'); toast($t('Restauration annulée : rien n\'a changé')); return; }
    S.bkNote = null;
    if (SEC) SEC.merge(r.res.secrets); // les secrets de la sauvegarde s'ajoutent à ceux déjà trouvés ici
    const odd = (r.res.fixed || 0) + (r.res.dropped || 0);
    toast($t`Restauration terminée : ${n(r.res.records)} éléments${odd ? `, ${pl(odd, 'valeur anormale écartée', 'valeurs anormales écartées')}` : ''}`);
    go('accueil');
  }

  /* ================= Anecdotes ================= */
  // Le petit miroir : un dessin vectoriel codé dans la page (aucune image extérieure). Son visage suit l'anecdote.
  const MOOD_LABEL = LG.keep(() => ({ content: $t("a l'air content"), rieur: $t('rit'), surpris: $t("a l'air surpris"), nuit: $t('somnole'), fier: $t("a l'air fier"), pensif: $t("a l'air pensif"), nostalgique: $t("a l'air nostalgique") }));
  const MOOD_SVG = {
    content: { face: '<ellipse cx="64" cy="78" rx="4" ry="5.5" class="mf"/><ellipse cx="96" cy="78" rx="4" ry="5.5" class="mf"/><path d="M70 98Q80 107 90 98"/>',
      arms: '<path d="M33 96Q22 106 20 118M127 96Q138 106 140 118"/>', cheeks: true },
    rieur: { face: '<path d="M58 80Q64 72 70 80M90 80Q96 72 102 80"/><path d="M68 96Q80 114 92 96Z" class="mf"/>',
      arms: '<path d="M34 82Q20 70 22 52M126 82Q140 70 138 52"/>', extra: '<path class="ma" d="M22 32l-8-6M30 22l-4-9M138 32l8-6M130 22l4-9"/>', cheeks: true },
    surpris: { face: '<circle cx="64" cy="78" r="7"/><circle cx="96" cy="78" r="7"/><circle cx="64" cy="78" r="2.6" class="mf"/><circle cx="96" cy="78" r="2.6" class="mf"/><path d="M56 63Q64 57 72 63M88 63Q96 57 104 63"/><ellipse cx="80" cy="104" rx="5.5" ry="7.5"/>',
      arms: '<path d="M33 90L15 80M127 90L145 80"/>', extra: '<path class="ma" d="M80 3v11M61 7l4 9M99 7l-4 9"/>' },
    nuit: { face: '<path d="M58 78Q64 83 70 78M90 78Q96 83 102 78"/><circle cx="80" cy="100" r="3.5"/>',
      arms: '<path d="M33 98Q26 110 26 122M127 98Q134 110 134 122"/>',
      extra: '<path class="mm" d="M27 6A13 13 0 1 0 38 28A10 10 0 1 1 27 6Z"/><text x="116" y="26" class="mz" font-size="14">z</text><text x="130" y="14" class="mz" font-size="19">Z</text>' },
    fier: { face: '<ellipse cx="64" cy="78" rx="4" ry="5.5" class="mf"/><ellipse cx="96" cy="78" rx="4" ry="5.5" class="mf"/><path d="M56 66L72 65M88 64Q96 58 104 63"/><path d="M70 99Q84 105 92 94"/>',
      arms: '<path d="M33 92L21 104L33 115M127 92L139 104L127 115"/>', extra: '<path class="mm" d="M134 6L137 16L147 19L137 22L134 32L131 22L121 19L131 16Z"/>', cheeks: true },
    pensif: { face: '<ellipse cx="67" cy="75" rx="4" ry="5.5" class="mf"/><ellipse cx="99" cy="75" rx="4" ry="5.5" class="mf"/><path d="M90 63Q98 59 106 64"/><path d="M71 101L87 98"/>',
      arms: '<path d="M33 96Q22 106 20 118"/>',
      // La main au menton passe devant le miroir
      extra: '<g class="marm"><path d="M127 96Q131 118 108 114"/><circle cx="105" cy="113" r="4.5" class="mh"/></g><circle cx="124" cy="28" r="2.5" class="mt"/><circle cx="134" cy="18" r="3.5" class="mt"/><circle cx="147" cy="6" r="4.5" class="mt"/>' },
    nostalgique: { face: '<ellipse cx="64" cy="81" rx="3.5" ry="4.5" class="mf"/><ellipse cx="96" cy="81" rx="3.5" ry="4.5" class="mf"/><path d="M57 67L70 63M103 67L90 63"/><path d="M73 101Q80 105 87 101"/><path class="mm" d="M103 89Q98 97 103 101Q108 97 103 89Z"/>',
      arms: '<path d="M33 98Q29 112 34 123M127 98Q131 112 126 123"/>' },
  };
  function mascot(mood) {
    const M = MOOD_SVG[mood] || MOOD_SVG.content;
    const mono = SEC && SEC.done() ? '<g class="mono"><circle cx="96" cy="78" r="13.5"/><path d="M109 83Q119 104 110 130"/></g>' : ''; // récompense du 42e secret
    return `<svg class="mascot" data-mood="${esc(mood)}" viewBox="0 0 160 192" role="img" aria-label="${$t`Le petit miroir ${esc(MOOD_LABEL[mood] || MOOD_LABEL.content)}`}">
      <ellipse cx="80" cy="185" rx="28" ry="4" class="msh"/>
      <rect x="72" y="140" width="16" height="38" rx="8" class="mhd"/><ellipse cx="80" cy="139" rx="11" ry="5" class="mhd"/>
      <g class="marm">${M.arms}</g>
      <ellipse cx="80" cy="80" rx="48" ry="56" class="mfr"/>
      <path d="M46 64Q48 40 66 30" class="mgl"/><path d="M44 76v5" class="mgl"/>
      ${M.cheeks ? '<circle cx="55" cy="92" r="6" class="mck"/><circle cx="105" cy="92" r="6" class="mck"/>' : ''}
      <g class="mfc">${M.face}</g>${M.extra || ''}${mono}</svg>`;
  }
  // Noms à flouter en mode discret : chaque nom de la liste est entouré, sans jamais imbriquer deux masques
  function markHide(text, hide) {
    let h = esc(text).replace(/[\u0001\u0002]/g, ''); // ces deux caractères servent de repères ci-dessous
    const toks = [];
    for (const s of [...new Set(hide || [])].sort((a, b) => b.length - a.length)) {
      const e = esc(s);
      if (!e || !h.includes(e)) continue;
      h = h.split(e).join('\u0001' + String.fromCharCode(0xe000 + toks.length) + '\u0002');
      toks.push(e);
    }
    return h.replace(/\u0001(.)\u0002/g, (_, c) => `<span class="pii">${toks[c.charCodeAt(0) - 0xe000]}</span>`);
  }
  // Ce que les anecdotes peuvent dire : uniquement des chiffres déjà calculés et rangés dans la base
  function anecInput(sc) {
    const T = deepOf(sc), d = { deep: T }, src = (d.src = {});
    // Où mène « Voir › » : le message exact, les messages d'un jour, une fiche, une conversation, une recherche…
    const accOfConv = c => (sc.find(x => x.convs.includes(c)) || { a: {} }).a.u;
    const toConv = c => (c._u && !c.group ? { person: c._u } : { conv: [accOfConv(c), c.c] });
    if (T.longest) src.long = { ctx: [T.longest.a, T.longest.c, T.longest.ts, T.longest.o] };
    if (T.bestDay) src.jour = { day: [T.bestDay.a, T.bestDay.date] };
    if (T.streak) src.serie = { day: [T.streak.a, T.streak.from, T.streak.c] };
    if (T.silence) src.silence = { ctx: [T.silence.a, T.silence.c, T.silence.to, 0] };
    for (const id of ['rires', 'pages', 'delais', 'vocaux', 'reels', 'relances', 'mois', 'heure']) src[id] = { tab: ['activite', 'msg'] };
    for (const id of ['pubs', 'annonceurs', 'connexions']) src[id] = { tab: ['activite', 'sait'] };
    src.likes = { tab: ['activite', 'inter'] };
    src.mutuels = { rel: 'mutual' };
    src.fantomes = { ghosts: 1 };
    // Compte supprimé : Instagram n'en garde que « Utilisateur Instagram »
    const convName = c => { const s = convNameOf(c); return /^(utilisateur instagram|instagram user)$/i.test(s) ? $t('un compte supprimé') : s; };
    const nm = o => { const c = o && o.c ? convOf(o.a, o.c) : null; return c ? convName(c) : ''; };
    const nightC = sc.flatMap(x => x.convs.filter(c => !c.group && c.deep && c.deep.night)).sort((a, b) => b.deep.night - a.deep.night)[0];
    d.nightName = nightC ? convName(nightC) : '';
    if (nightC) src.nuit = toConv(nightC);
    d.bestDayName = nm(T.bestDay); d.streakName = nm(T.streak); d.silenceName = nm(T.silence);
    const rts = T.rt.filter(r => r.me != null && r.them != null && r.nMe && r.nThem).sort((a, b) => b.nMe + b.nThem - (a.nMe + a.nThem));
    if (rts.length) { d.rtMe = rts[0].me; d.rtThem = rts[0].them; d.rtWho = rts.length > 1 ? accLabel(rts[0].a) : ''; }
    const merge = key => { const m = new Map(); for (const x of sc) for (const [k, v] of ((x.agg && x.agg.msg && x.agg.msg[key]) || [])) m.set(k, (m.get(k) || 0) + v); return [...m].sort((a, b) => b[1] - a[1])[0] || null; };
    const emo = merge('emoMine');
    d.emo = emo ? [emoShow(emo[0]), emo[1]] : null;
    d.word = merge('wordsMine');
    if (emo) src.emoji = { search: emo[0] };
    if (d.word) src.mot = { search: d.word[0] };
    const ck = clockArr(sc, 'all'), pi = ck.indexOf(Math.max(...ck));
    if (ck[pi] > 0) d.peak = { i: pi, n: ck[pi] };
    const likeMonths = new Map(), act = new Map();
    for (const x of sc) for (const [k, mo] of Object.entries((x.agg && x.agg.monthly) || {})) {
      const l = (mo.like || 0) + (mo.like_c || 0);
      if (l) likeMonths.set(k, (likeMonths.get(k) || 0) + l);
      act.set(k, (act.get(k) || 0) + l + (mo.comment || 0));
    }
    for (const x of sc) for (const [k, v] of Object.entries((x.agg && x.agg.msg && x.agg.msg.months) || {})) act.set(k, (act.get(k) || 0) + v[0]);
    if (likeMonths.size) {
      const ks = [...likeMonths.keys()].sort(), [y0, m0] = ks[0].split('-').map(Number), [y1, m1] = ks[ks.length - 1].split('-').map(Number);
      d.likes = [...likeMonths.values()].reduce((t, v) => t + v, 0);
      d.likesFrom = new Date(y0, m0 - 1, 1).getTime() / 1000; d.likesTo = new Date(y1, m1, 0, 23, 59).getTime() / 1000;
    }
    const bm = [...act].sort((a, b) => b[1] - a[1])[0];
    if (bm && bm[1] >= 10 && act.size >= 3) d.bestMonth = { label: monthLabel(bm[0]), n: bm[1] };
    const tl = new Map();
    for (const x of sc) for (const [u, v] of (x.agg && x.agg.topLike) || []) tl.set(u, (tl.get(u) || 0) + v);
    const tl0 = [...tl].sort((a, b) => b[1] - a[1])[0];
    if (tl0) { d.topLike = [displayName(tl0[0]) || '@' + tl0[0], tl0[1]]; src.fan = { person: tl0[0] }; }
    d.ghosts = ghostItems(sc).length;
    const lost = lostItems(sc)[0];
    if (lost) { const ref = Math.max(...sc.map(y => (y.agg && y.agg.msg && y.agg.msg.last) || 0)); d.lost = { name: convName(lost.c), n: lost.c.n, since: ref - lost.c.last }; src.perdu = { day: [lost.x.a.u, ymdKey(lost.c.last), lost.c.c] }; }
    const ev = f => sc.reduce((o, x) => { const e = x.agg && x.agg.ev && x.agg.ev[f]; if (e) { o.n += e.n; if (e.tmin && (!o.from || e.tmin < o.from)) o.from = e.tmin; } return o; }, { n: 0, from: 0 });
    const ads = ev('ads_viewed'), lg = ev('login_activity');
    d.ads = ads.n; d.adsFrom = ads.from; d.logins = lg.n; d.loginsFrom = lg.from;
    d.advertisers = advData(sc).n; // 5.2.2 : compté dans le fichier des annonceurs (sans date, il n'entre pas dans les historiques)
    let old = null;
    const F = new Map(), mutual = new Set();
    for (const x of sc) for (const [u, ts] of x.F) {
      F.set(u, 1);
      if (x.G.has(u)) mutual.add(u);
      if (ts && (!old || ts < old.ts)) old = { u, ts };
    }
    if (old) { d.oldest = { name: displayName(old.u) || '@' + old.u, ts: old.ts }; src.ancien = { person: old.u }; }
    d.followers = F.size; d.mutual = mutual.size;
    const years = new Map();
    for (const x of sc) for (const c of x.convs) for (const [k, v] of Object.entries(c.months || {})) {
      const y = k.slice(0, 4), m = years.get(y) || new Map();
      m.set(c, (m.get(c) || 0) + v[0] + v[1]); years.set(y, m);
    }
    const y0 = [...years.keys()].sort()[0];
    if (y0 && years.size >= 2) { const top = [...years.get(y0)].sort((a, b) => b[1] - a[1])[0]; if (top && top[1] >= 20) { d.epoch = { year: y0, name: convName(top[0]), n: top[1] }; src.epoque = toConv(top[0]); } }
    const first = sc.flatMap(x => x.convs.filter(c => c.first && !c.small)).sort((a, b) => a.first - b.first)[0];
    if (first) { d.firstMsg = { ts: first.first, name: first.group ? '' : convName(first) }; src.premier = { day: [accOfConv(first), ymdKey(first.first), first.c] }; }
    return d;
  }
  // Tout ce qui porte une date : abonnés, abonnements, tes publications, ton profil, records, débuts de conversation, messages du jour
  async function dayItems(sc) {
    const items = [], noon = k => Math.floor(new Date(k + 'T12:00:00').getTime() / 1000);
    for (const x of sc) {
      const acc = x.a.u;
      for (const [u, ts] of x.F) if (ts) items.push({ ts, k: 'follower', u, acc });
      for (const [u, ts] of x.G) if (ts) items.push({ ts, k: 'following', u, acc });
      for (const f of Object.keys((x.agg && x.agg.ev) || {})) {
        if (!E.MOMENT_F.test(f)) continue;
        for (const r of await E.getAll(S.db, 'ev', E.prefix(acc, f))) { const m = E.momentOf(f, r.j); if (m && r.ts) items.push(Object.assign({ ts: r.ts, acc }, m, { k: m.kind })); }
      }
      const D = x.agg && x.agg.deep;
      if (D) {
        if (D.bestDay) items.push({ ts: noon(D.bestDay.date), dk: D.bestDay.date, k: 'rec-day', n: D.bestDay.n, c: D.bestDay.c, acc });
        if (D.streak) items.push({ ts: noon(D.streak.from), dk: D.streak.from, k: 'rec-streak', n: D.streak.n, c: D.streak.c, acc });
        if (D.silence) items.push({ ts: D.silence.to, k: 'rec-silence', s: D.silence.s, c: D.silence.c, me: D.silence.me, acc });
        if (D.longest) items.push({ ts: D.longest.ts, k: 'rec-long', n: D.longest.n, c: D.longest.c, o: D.longest.o, me: D.longest.me, acc });
      }
      for (const c of x.convs) if (!c.group && (c.n || 0) >= 20 && c.first) items.push({ ts: c.first, dk: ymdKey(c.first), k: 'debut', c: c.c, n: c.n, acc });
      for (const [k, v] of Object.entries((x.agg && x.agg.days) || {})) items.push({ ts: noon(k), dk: k, k: 'msgs', n: v[0], c: v[1], acc });
    }
    return items;
  }
  async function viewAnecdotes() {
    const sc = scope();
    if (!sc.length) {
      main.innerHTML = `<div class="view" id="anec"><h1 class="ttl">${$t`Anecdotes`}</h1><section class="anec">${mascot('pensif')}<div class="bubble"><p class="fact">${$t`Rien à raconter pour l'instant : importe une archive Instagram, et je te sors des faits tirés de tes propres données.`}</p></div><div class="anec-nav"><button class="btn pri" data-goto="reglages">${$t`Importer une archive`}</button></div></section></div>`;
      return;
    }
    const key = [S.sel, S.linkRev, S.dir.size, ...sc.map(x => (x.agg && x.agg.at) || 0)].join('|');
    if (!S.an || S.an.key !== key) {
      main.innerHTML = `<div class="view" id="anec"><h1 class="ttl">${$t`Anecdotes`}</h1><p class="hint">${$t`Lecture de tes données…`}</p></div>`;
      const inp = anecInput(sc), facts = E.anecdotes(inp), items = await dayItems(sc);
      for (const f of facts) { f.src = inp.src[f.id] || null; f.hide = f.hide.filter(h => h !== 'un compte supprimé'); }
      S.an = { key, facts, order: K.shuffle(facts.map((_, i) => i)), pos: 0, items, off: S.an ? S.an.off : 0 };
      if (S.view !== 'anecdotes') return;
    }
    main.innerHTML = `<div class="view" id="anec"><h1 class="ttl">${$t`Anecdotes`}</h1>
      <p class="lede">${$t`Des faits tirés de tes propres archives. Rien n'est estimé ni inventé.`}</p>
      <section class="anec" aria-live="polite">${K.factHTML(S.an, FACT)}</section>
      <div class="card" id="otd">${otdHTML()}</div></div>`;
  }
  const FACT = LG.keep(() => ({ none: $t('Pas encore assez de données pour une anecdote sur ce compte. Il en faut un peu plus : des messages, des likes ou des abonnés importés.'), src: 'data-fsrc', share: 'data-act="anec-share"', next: 'data-act="anec-next"',
    txt: { ctx: $t('Lire le message'), day: $t('Lire ces messages'), person: $t('Voir sa fiche'), conv: $t('Ouvrir la conversation'), search: $t('Chercher dans tes messages'), ghosts: $t('Voir la liste'), rel: $t('Voir la liste'), tab: $t('Voir le détail') } }));
  // Typographie française : espace insécable avant « : ; ! ? » et à l'intérieur des guillemets (pas de ligne qui commence par « : »)
  const nbspFr = t => (!LG.fr() ? String(t) : String(t).replace(/ ([:;!?»])/g, '\u202f$1').replace(/« /g, '«\u202f').replace(/(\d)\u202f(?=\d{3})/g, '$1\u00a0'));
  /* Image à partager : partage natif du téléphone, sinon téléchargement (cards.js) */
  function saveImage(blob, name) {
    const url = URL.createObjectURL(blob), a = document.createElement('a');
    a.href = url; a.download = name; document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  }
  // « Voir › » d'une anecdote : aller à sa source
  async function factSource() {
    const A = S.an, f = A && A.facts[A.order[A.pos]], s0 = f && f.src;
    if (!s0) return;
    if (s0.ctx) return contextSheet(...s0.ctx);
    if (s0.day) return daySheet(s0.day[0], s0.day[1], s0.day[2] || null);
    if (s0.person) return openPerson(s0.person);
    if (s0.conv) return openConv(s0.conv[0], s0.conv[1]);
    if (s0.ghosts) { const G = ghostItems(scope()); return userListSheet($t('Abonnements fantômes'), G, g => `${$t`Suivi depuis le ${fd(g.ts)}`}${g.back ? $t(' · te suit') : ''}`); }
    if (s0.rel) { S.rel.cat = s0.rel; S.rel.q = ''; S.rel.tag = 'all'; return go('relations'); }
    if (s0.tab) { S.act.tab = s0.tab[1]; return go(s0.tab[0]); }
    if (s0.search) return gotoSearch(s0.search);
  }
  async function gotoSearch(q) {
    Object.assign(S.act, { tab: 'msg', q, sconv: '', syear: '', swho: 'all' });
    go('activite');
    for (let i = 0; i < 60 && !$('#mq'); i++) await new Promise(r => setTimeout(r, 50));
    const mq = $('#mq');
    if (!mq) return;
    mq.value = q;
    mq.scrollIntoView({ block: 'start' });
    runSearch(q);
  }
  const nextFact = () => K.nextFact(S.an, FACT);
  // Ce jour-là : le même jour, les années précédentes ; ‹ › pour changer de jour
  const otdHTML = () => K.otdHTML({ off: S.an.off, items: S.an.items, dated: true, attr: 'data-otd', intro: $t('Ce qui s\'est passé à cette date les années précédentes : nouveaux abonnés, tes publications, ton profil, tes records et tes conversations.'), rows: otdRows });
  function otdRows(list) {
    const rows = [], tagOf = acc => (multi() ? ` · ${esc(accLabel(acc))}` : '');
    const who = u => `<span class="pii">${esc(displayName(u) || '@' + u)}</span>`;
    const people = (L, one, many) => {
      const byAcc = new Map();
      for (const it of L) { if (!byAcc.has(it.acc)) byAcc.set(it.acc, []); byAcc.get(it.acc).push(it.u); }
      for (const [acc, us] of byAcc) {
        if (us.length === 1) rows.push(`<button class="frow" data-u="${esc(us[0])}"><div class="main"><div class="t">${one(who(us[0]))}</div><div class="faint">${tagOf(acc).replace(/^ · /, '')}</div></div><div class="end">${$t`Voir ›`}</div></button>`);
        // Plusieurs personnes : chacune sur sa ligne (fiche à un clic), les 3 premières visibles, la suite à déplier
        else rows.push(`<div class="frow"><div class="main"><div class="t">${many(us.length)}</div>${tagOf(acc) ? `<div class="faint">${tagOf(acc).replace(/^ · /, '')}</div>` : ''}<div class="sublist">${moreList(us.map(u => `<button class="srow" data-u="${esc(u)}">${who(u)}<span class="end">${$t`Voir ›`}</span></button>`), 3)}</div></div></div>`);
      }
    };
    people(list.filter(i => i.k === 'follower'), w => $t`${w} s'est abonné à toi`, k => $t`${n(k)} nouveaux abonnés`);
    people(list.filter(i => i.k === 'following'), w => $t`Tu t'es abonné à ${w}`, k => $t`Tu t'es abonné à ${n(k)} comptes`);
    const PUB = { post: $t('Publication'), reel: $t('Reel publié'), story: $t('Story publiée'), archive: $t('Publication archivée') };
    for (const it of list.filter(i => PUB[i.k]).slice(0, 6)) rows.push(`<div class="frow"><div class="main"><div class="t">${PUB[it.k]}</div><div class="faint">${it.caption ? `<span class="pii">${$t`« ${esc(it.caption)} »`}</span>` : $t('sans légende')}${tagOf(it.acc)}</div></div></div>`);
    for (const it of list.filter(i => i.k === 'photo')) rows.push(`<div class="frow"><div class="main"><div class="t">${$t`Nouvelle photo de profil`}</div>${tagOf(it.acc) ? `<div class="faint">${tagOf(it.acc).replace(/^ · /, '')}</div>` : ''}</div></div>`);
    for (const it of list.filter(i => i.k === 'profil')) rows.push(`<div class="frow"><div class="main"><div class="t">${$t`Profil : ${esc(it.field)} modifié${/^(bio|adresse|e-mail)/.test(it.field) ? 'e' : ''}`}</div>${it.value ? `<div class="faint"><span class="pii">${esc(it.value)}</span>${tagOf(it.acc)}</div>` : ''}</div></div>`);
    const cn = it => { const c = it.c && convOf(it.acc, it.c); return c ? `<span class="pii">${esc(convName(c))}</span>` : ''; };
    for (const it of list.filter(i => i.k.startsWith('rec-'))) {
      const c = cn(it);
      if (it.k === 'rec-day') rows.push(`<button class="frow" data-day="${esc(it.acc)}|${esc(it.dk)}"><div class="main"><div class="t">${$t`Record : ta journée la plus bavarde`}</div><div class="faint">${pl(it.n, 'message', 'messages')}${c ? $t`, surtout avec ${c}` : ''}${tagOf(it.acc)}</div></div><div class="end">${$t`Lire ›`}</div></button>`);
      if (it.k === 'rec-streak') rows.push(`<button class="frow" data-day="${esc(it.acc)}|${esc(it.dk)}|${esc(it.c)}"><div class="main"><div class="t">${$t`Début de ta plus longue série`}</div><div class="faint">${pl(it.n, 'jour de suite', 'jours de suite')}${c ? ` ${$t`avec ${c}`}` : ''}${tagOf(it.acc)}</div></div><div class="end">${$t`Voir ›`}</div></button>`);
      if (it.k === 'rec-silence') rows.push(`<button class="frow" data-ctx="${esc(it.acc)}|${esc(it.c)}|${num(it.ts)}|0"><div class="main"><div class="t">${$t`Fin de ton plus long silence`}</div><div class="faint">${$t`${fmtDur(it.s)} sans un mot${c ? ` ${$t`avec ${c}`}` : ''}, brisé par ${it.me ? $t('toi') : $t("l'autre")}`}${tagOf(it.acc)}</div></div><div class="end">${$t`Voir ›`}</div></button>`);
      if (it.k === 'rec-long') rows.push(`<button class="frow" data-ctx="${esc(it.acc)}|${esc(it.c)}|${num(it.ts)}|${num(it.o)}"><div class="main"><div class="t">${it.me ? $t('Ton plus long message') : $t('Le plus long message reçu')}</div><div class="faint">${pl(it.n, 'caractère', 'caractères')}${c ? $t`, avec ${c}` : ''}${tagOf(it.acc)}</div></div><div class="end">${$t`Voir ›`}</div></button>`);
    }
    for (const it of list.filter(i => i.k === 'debut')) rows.push(`<button class="frow" data-day="${esc(it.acc)}|${esc(it.dk)}|${esc(it.c)}"><div class="main"><div class="t">${$t`Premier message avec ${cn(it) || $t('une personne')}`}</div><div class="faint">${$t`${pl(it.n, 'message', 'messages')} depuis${tagOf(it.acc)}`}</div></div><div class="end">${$t`Lire ›`}</div></button>`);
    // Messages du jour : ceux de cette date exacte, dans ce compte (toutes les conversations, la plus active d'abord)
    for (const it of list.filter(i => i.k === 'msgs')) { const c = cn(it); rows.push(`<button class="frow" data-day="${esc(it.acc)}|${esc(it.dk)}"><div class="main"><div class="t">${pl(it.n, 'message échangé', 'messages échangés')}</div><div class="faint">${c ? $t`surtout avec ${c}` : ''}${tagOf(it.acc)}</div></div><div class="end">${$t`Lire ›`}</div></button>`); }
    return rows.join('');
  }

  /* ================= Guide de démarrage (4.1) =================
   * Affiché tout seul au premier lancement, base vide seulement ; « Passer » toujours visible ;
   * à revoir depuis Réglages › Guide de démarrage. */
  const GUIDE = LG.keep(() => [
    { mood: 'content', h: $t('Bienvenue dans Miroir'), body: () => `<p>${$t`Miroir analyse tes archives Instagram, YouTube et YouTube Music, Snapchat, TikTok, Facebook, Messenger, WhatsApp et Netflix <b>directement sur ce téléphone</b>.`}</p>
      <ul class="g-list"><li>${$t`Pas de serveur, pas de compte, pas de mot de passe.`}</li><li>${$t`Aucune connexion réseau : rien ne quitte l'appareil.`}</li><li>${$t`Tes données restent dans le navigateur, effaçables à tout moment depuis les Réglages.`}</li></ul>
      <p class="g-q">${$t`Quelle archive veux-tu importer ?`}</p><div class="g-plats" role="radiogroup" aria-label="${$t`Plateforme`}">${[['instagram', 'Instagram', $t('export JSON depuis l\'Espace Comptes de Meta')], ['youtube', $t('YouTube et YouTube Music'), $t('export Google Takeout, le .zip tel quel')], ['snapchat', 'Snapchat', $t('archive « Mes données » en JSON, le .zip tel quel')], ['tiktok', 'TikTok', $t('« Télécharger tes données » en JSON (pas TXT), le .zip tel quel')], ['facebook', 'Facebook', $t('export JSON depuis l\'Espace Comptes de Meta')], ['messenger', 'Messenger', $t('dans le même fichier que Facebook')], ['whatsapp', 'WhatsApp', $t('une discussion exportée, .txt ou .zip')], ['netflix', 'Netflix', $t('le ZIP demandé à Netflix, ou la liste rapide de l\'historique')]].filter(([id]) => id === 'instagram' || UIS[id]).map(([id, l, d]) => `<button role="radio" aria-checked="${guidePlat === id}" class="p-${id}${guidePlat === id ? ' on' : ''}" data-guide-plat="${id}"><span class="pav">${PLAT_ICON[id]}</span><span><b>${l}</b><span class="faint">${d}</span></span></button>`).join('')}${E.platforms().filter(p => !p.ready && !UIS[p.id]).map(p => `<button role="radio" aria-checked="false" disabled><span class="pav">${PLAT_ICON[p.id] || ''}</span><span><b>${esc(p.label)}</b><span class="faint">${$t`arrive avec Miroir ${esc(p.soon || '')}`}</span></span></button>`).join('')}</div>` },
    { mood: 'pensif', h: $t('Demande ton archive à Instagram'), body: () => `<ol class="g-steps"><li>${$t`Ouvre l'<b>Espace Comptes</b> de Meta : bouton ci-dessous, ou Instagram › Paramètres › Espace Comptes.`}</li>
      <li>${$t`<b>Vos informations et autorisations</b> › <b>Exporter vos informations</b> › <b>Créer une exportation</b>.`}</li><li>${$t`Choisis ton profil Instagram, puis <b>Exporter sur mon appareil</b>.`}</li></ol>
      <a class="btn full" data-guide-meta href="${META_DYI}" target="_blank" rel="noopener noreferrer">${$t`Ouvrir la page d'export de Meta`}</a><p class="faint">${$t`Elle s'ouvre dans ton navigateur, sur le site de Meta. Miroir n'y a pas accès.`}</p>` },
    { mood: 'surpris', h: $t('Les deux bons réglages'), body: () => `<div class="g-choice"><div><span class="g-ok" aria-hidden="true">✓</span><b>${$t`Format : JSON`}</b><span class="faint">${$t`des données structurées, que Miroir sait lire`}</span></div>
      <div class="g-no"><span aria-hidden="true">✗</span><b>${$t`Pas HTML`}</b><span class="faint">${$t`des pages web, illisibles pour Miroir`}</span></div></div>
      <div class="g-choice"><div><span class="g-ok" aria-hidden="true">✓</span><b>${$t`Plage de dates : Depuis toujours`}</b><span class="faint">${$t`sinon tes abonnés et ton historique sont incomplets`}</span></div></div>
      <p>${$t`Qualité des médias : « Faible » suffit, Miroir ne lit pas les photos. Lance l'exportation : Instagram t'envoie un e-mail quand elle est prête (parfois plusieurs jours), puis le lien reste valable quelques jours.`}</p>` },
    { mood: 'fier', h: $t('Importe et installe'), body: () => `<p>${$t`Télécharge le fichier ZIP (dossier compressé) sur ton téléphone, sans l'ouvrir, puis importe-le ici. S'il y a plusieurs parties, sélectionne-les toutes d'un coup ; à l'import, laisse « Depuis le début ».`}</p>
      <p class="faint">${$t`Astuce : ajoute Miroir à l'écran d'accueil (menu ⋮ de Chrome › « Ajouter à l'écran d'accueil » ou « Installer l'appli »). Il s'ouvre alors en plein écran, même hors ligne.`}</p>
      ${S.installEvt ? `<button class="btn" data-guide-install>${$t`Installer Miroir`}</button>` : ''}` },
  ]);
  // Facebook et Messenger : même demande, même fichier (5.3). pick : ce qu'il faut garder coché ; note : précision propre à la plateforme
  const metaGuide = (label, pick, note) => [
    { mood: 'pensif', h: $t`Demande ton archive ${label}`, body: () => `<ol class="g-steps"><li>${$t`Ouvre l'<b>Espace Comptes</b> de Meta : bouton ci-dessous, ou Facebook › Paramètres › Espace Comptes.`}</li>
      <li>${$t`<b>Vos informations et autorisations</b> › <b>Exporter vos informations</b> › <b>Créer une exportation</b>.`}</li><li>${$t`Choisis ton profil <b>Facebook</b> (pas Instagram), puis <b>Exporter vers l'appareil</b>.`}</li>${pick}</ol>
      <a class="btn full" data-guide-meta href="${FB_DYI}" target="_blank" rel="noopener noreferrer">${$t`Ouvrir la page d'export de Meta`}</a><p class="faint">${$t`Elle s'ouvre dans ton navigateur, sur le site de Meta. Miroir n'y a pas accès.`}</p>` },
    { mood: 'surpris', h: $t('Les deux bons réglages'), body: () => `<div class="g-choice"><div><span class="g-ok" aria-hidden="true">✓</span><b>${$t`Format : JSON`}</b><span class="faint">${$t`des données structurées, que Miroir sait lire`}</span></div>
      <div class="g-no"><span aria-hidden="true">✗</span><b>${$t`Pas HTML`}</b><span class="faint">${$t`des pages web : Miroir les refuse, sans rien importer, et te dit comment redemander l'archive`}</span></div></div>
      <div class="g-choice"><div><span class="g-ok" aria-hidden="true">✓</span><b>${$t`Plage de dates : Depuis toujours`}</b><span class="faint">${$t`sinon ton historique est incomplet`}</span></div></div>
      <p>${$t`Qualité des médias : la plus basse suffit, Miroir n'ouvre ni photo ni vidéo. Meta te prévient quand l'archive est prête.`}</p>` },
    { mood: 'fier', h: $t('Un seul ZIP pour les deux'), body: () => `<p>${$t`Importe le ZIP reçu <b>sans le décompresser</b>, même s'il pèse plusieurs Go. Facebook et Messenger sont séparés tout seuls, et s'il y a plusieurs parties, sélectionne-les toutes d'un coup.`}</p>
      <p class="faint">${$t`Miroir n'ouvre jamais les dossiers de sécurité et de connexion, les paiements, les lieux ni les carnets d'adresses.`}</p>${note}
      ${S.installEvt ? `<button class="btn" data-guide-install>${$t`Installer Miroir`}</button>` : ''}` },
  ];
  let guideAt = -1, guidePlat = 'instagram';
  // Écrans du guide : l'accueil (choix de la plateforme), puis ceux de la plateforme choisie
  const guideSteps = () => [GUIDE[0], ...(guidePlat !== 'instagram' && UIS[guidePlat] && UIS[guidePlat].guide ? UIS[guidePlat].guide : GUIDE.slice(1))];
  // plat : ouvre directement la marche à suivre de cette plateforme (Réglages › Importer)
  function openGuide(plat) {
    let el = $('#guide');
    if (!el) {
      el = document.createElement('div');
      el.id = 'guide'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', $t('Guide de démarrage'));
      el.tabIndex = -1;
      document.body.append(el);
    }
    guideAt = plat ? 1 : 0;
    if (plat) guidePlat = plat;
    else if (S.plat && S.plat !== 'instagram' && UIS[S.plat]) guidePlat = S.plat;
    drawGuide();
    el.focus({ preventScroll: true });
  }
  function drawGuide() {
    const steps = guideSteps(), el = $('#guide'), st = steps[guideAt], last = guideAt === steps.length - 1;
    if (!el || !st) return;
    el.innerHTML = `<div class="g-top"><span class="faint num">${$t`${guideAt + 1} sur ${steps.length}`}</span><button class="btn sm" data-guide-skip>${$t`Passer`}</button></div>
      <div class="g-body${guideAt ? ' p-' + guidePlat : ''}" data-step="${guideAt + 1}"><div class="g-hero">${mascot(st.mood)}<h1>${nbspFr(st.h)}</h1></div>${nbspFr(st.body())}</div>
      <div class="g-nav${last ? ' last' : ''}"><div class="g-dots" aria-hidden="true">${steps.map((_, k) => `<i${k === guideAt ? ' class="on"' : ''}></i>`).join('')}</div>
        <div class="g-btns">${guideAt ? `<button class="btn" data-guide-prev>${$t`Retour`}</button>` : ''}${last ? `<button class="btn pri" data-guide-import>${$t`Importer mon archive`}</button>` : `<button class="btn pri" data-guide-next>${$t`Suivant`}</button>`}</div></div>`;
    el.scrollTop = 0;
  }
  async function closeGuide() {
    const el = $('#guide');
    if (el) el.remove();
    guideAt = -1;
    try { await E.kvSet(S.db, 'guideSeen', Date.now()); } catch (_) { /* rien de grave : le guide pourra revenir */ }
  }

  /* ================= Sas d'entrée (5.1.2) =================
   * Vie privée et utilisation en un écran sobre : affiché une fois par téléphone (installation neuve, ou première ouverture
   * de la 5.1.2 sur une base déjà remplie), avant le guide ; à revoir depuis Réglages › Vie privée et limites. */
  const SAS_KEY = 'miroir-sas';
  async function sasSeen() {
    try { if (localStorage.getItem(SAS_KEY)) return true; } catch (_) { /* stockage indisponible : la base décide */ }
    try { return !!(await E.kvGet(S.db, 'sasSeen')); } catch (_) { return false; }
  }
  function openSas(then) {
    let el = $('#sas');
    if (!el) {
      el = document.createElement('div');
      el.id = 'sas'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', 'sas-h');
      el.tabIndex = -1;
      document.body.append(el);
    }
    const mirror = '<svg viewBox="0 0 32 32" aria-hidden="true"><ellipse cx="16" cy="16" rx="10.5" ry="13.5" fill="#6200ee"/><ellipse cx="16" cy="16" rx="7.5" ry="10.5" fill="var(--bg)"/><path d="M11.5 17.5c.4-4.2 2.4-7.3 5.4-8.6" stroke="var(--acc2)" stroke-width="2" stroke-linecap="round" fill="none"/></svg>';
    el.innerHTML = nbspFr(`<div class="g-body sas-body"><header class="sas-hero"><div class="sas-brand">${mirror}<span>Miroir</span></div>
      <h1 id="sas-h">${$t`Avant d'entrer`}</h1>
      <p>${$t`Miroir lit tes archives Instagram, YouTube, Snapchat, TikTok, Facebook, Messenger, WhatsApp et Netflix sur ce téléphone. Trois choses à savoir.`}</p></header>
      <section class="sas-sec" data-sas="local"><h2><span class="sas-n">1</span>${$t`Tout reste ici`}</h2><ul class="g-list">
        <li>${$t`Aucun serveur, aucun compte, aucune publicité ni mesure d'audience.`}</li>
        <li>${$t`La page s'interdit toute connexion réseau : même par erreur, rien ne peut partir.`}</li>
        <li>${$t`Tes données vivent dans le stockage du navigateur, effaçables à tout moment depuis les Réglages.`}</li></ul></section>
      <section class="sas-sec" data-sas="avion"><h2><span class="sas-n">2</span>${$t`Vérifie-le : le test du mode avion`}</h2><ol class="g-steps">
        <li>${$t`Ouvre Miroir une fois avec du réseau : il s'enregistre sur le téléphone.`}</li>
        <li>${$t`Active le mode avion.`}</li>
        <li>${$t`Relance Miroir, importe une archive et parcours tout : tout marche sans réseau.`}</li></ol>
        <p class="faint">${$t`Les liens vers l'extérieur (page d'export d'une plateforme, carte d'un Souvenir, profil, chaîne ou vidéo) s'ouvrent dans ton navigateur, et seulement si tu appuies dessus.`}</p></section>
      <section class="sas-sec" data-sas="limites"><h2><span class="sas-n">3</span>${$t`Ce que les exports ne disent pas`}</h2><ul class="g-list">
        <li>${$t`<b>Instagram</b> : tes abonnés sont une photo au jour de l'export ; arrivées et départs se voient d'un export complet à l'autre.`}</li>
        <li>${$t`<b>Snapchat</b> : chaque export ne garde qu'une partie de l'historique, et presque aucun snap que tu envoies (seulement ceux enregistrés).`}</li>
        <li>${$t`<b>YouTube</b> : rien de ce qui a été effacé ou mis en pause dans ton historique Google.`}</li>
        <li>${$t`<b>TikTok</b> : l'historique de visionnage ne couvre que les derniers mois et compte chaque vidéo ouverte, même une seconde : un nombre de vidéos, jamais un temps regardé. Format JSON seulement.`}</li>
        <li>${$t`<b>Facebook et Messenger</b> : Meta ne dit pas toujours à qui s'adresse une réaction ; et les discussions passées au chiffrement de bout en bout s'arrêtent, dans l'export, au jour de ce passage.`}</li>
        <li>${$t`<b>WhatsApp</b> : chaque discussion s'exporte à part, et les plus longues sont coupées : il n'y reste que leurs messages récents. Garde tes anciens exports et importe-les aussi : ils se complètent.`}</li>
        <li>${$t`<b>Netflix</b> : la liste rapide n'a qu'un titre et une date par ligne ; les heures, les durées et les profils ne sont que dans l'archive complète, qui peut mettre jusqu'à 30 jours à arriver.`}</li>
        <li>${$t`Exports en français ou en anglais.`}</li></ul>
        <p class="faint">${$t`Miroir ne comble jamais un trou par une estimation : sans la donnée, pas de chiffre.`}</p></section>
      <p class="faint">${$t`À revoir dans Réglages › Vie privée et limites.`}</p></div>
      <div class="g-nav last"><div class="g-btns"><button class="btn pri" data-sas-ok>${$t`Entrer dans Miroir`}</button></div></div>`);
    el.querySelector('[data-sas-ok]').addEventListener('click', async () => {
      el.remove();
      try { localStorage.setItem(SAS_KEY, String(Date.now())); } catch (_) { /* la base suffit */ }
      try { await E.kvSet(S.db, 'sasSeen', Date.now()); } catch (_) { /* reviendra au prochain lancement */ }
      shellCheck();
      if (then) then();
    }, { once: true });
    el.scrollTop = 0;
    el.focus({ preventScroll: true });
    if (!then && SEC) { el.dataset.again = ''; SEC.reading(el); } // rouvert depuis les Réglages
  }

  /* ================= Bilan annuel ================= */
  function yearsOf(sc) {
    const ys = new Set();
    for (const x of sc) if (x.agg) {
      for (const k of Object.keys(x.agg.monthly || {})) ys.add(+k.slice(0, 4));
      for (const k of Object.keys((x.agg.msg && x.agg.msg.months) || {})) ys.add(+k.slice(0, 4));
    }
    return [...ys].filter(y => y > 2005).sort((a, b) => b - a);
  }
  // L'activité d'un compte, lue une fois par session (réduite à type, pseudo, date)
  async function actsOf(acc) {
    if (!S.actCache[acc]) S.actCache[acc] = (await E.getAll(S.db, 'act', E.prefix(acc))).map(r => ({ k: r.k, u: r.u, ts: r.ts }));
    return S.actCache[acc];
  }
  async function yearData(sc, year) {
    const d = { acts: [], convs: [], msgs: [], ads: [], logins: [], F: new Map(), G: new Map(), self: new Set(), own: ownNames() };
    const t0 = new Date(year, 0, 1).getTime() / 1000, t1 = new Date(year + 1, 0, 1).getTime() / 1000 - 1;
    for (const x of sc) {
      for (const r of await actsOf(x.a.u)) d.acts.push(r);
      for (const c of x.convs) {
        d.convs.push({ a: x.a.u, c: c.c, months: c.months, u: c._u, title: c.title || c.other, group: c.group });
        // Seuls les messages de l'année sont lus (mots, émojis, heures, jour le plus actif)
        if (Object.keys(c.months || {}).some(k => k.startsWith(year + '-'))) for (const m of await E.getAll(S.db, 'msg', IDBKeyRange.bound([x.a.u, c.c, t0], [x.a.u, c.c, t1, []]))) d.msgs.push(m);
      }
      for (const nm of x.self) d.self.add(nm);
      for (const [M, D] of [[x.F, d.F], [x.G, d.G]]) for (const [u, ts] of M) if (!D.has(u) || (ts && ts < D.get(u))) D.set(u, ts);
      const ev = (x.agg && x.agg.ev) || {};
      if (ev.ads_viewed) for (const r of await E.getAll(S.db, 'ev', E.prefix(x.a.u, 'ads_viewed'))) d.ads.push(r.ts);
      if (ev.login_activity) for (const r of await E.getAll(S.db, 'ev', E.prefix(x.a.u, 'login_activity'))) d.logins.push(r.ts);
    }
    return d;
  }
  const BIL_ROWS = LG.keep(() => [['like', $t('likes donnés')], ['comment', $t('commentaires')], ['story', $t('réactions aux stories')], ['saved', $t('enregistrements')], ['sent', $t('messages envoyés')], ['received', $t('messages reçus')], ['convs', $t('conversations actives')], ['ads', $t('publicités vues')], ['logins', $t('connexions enregistrées')]]);
  function deltaTxt(cur, prev) {
    if (!prev && !cur) return '';
    if (!prev) return `<span class="badge acc">${$t`nouveau`}</span>`;
    const p = Math.round((100 * (cur - prev)) / prev);
    return p === 0 ? `<span class="faint">${$t`stable`}</span>` : `<b class="${p > 0 ? 'plus' : 'minus'}">${p > 0 ? '+' : '−'}${$t`${n(Math.abs(p))} %`}</b>`;
  }
  const DAYFU = LG.date({ weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const dayLabel = k => DAYFU.format(new Date(k + 'T12:00:00'));
  const monthLabel = k => MF.format(new Date(k + '-15T12:00:00'));
  function bilanText(Y, who) {
    const T = Y.totals, L = [$t`Mon année ${Y.year} sur Instagram${who ? ' (' + who + ')' : ''}`];
    for (const [k, l] of BIL_ROWS) if (T[k]) L.push(`- ${n(T[k])} ${l}`);
    if (Y.bestMonth) L.push($t`Mois le plus actif : ${monthLabel(Y.bestMonth.month)}`);
    if (Y.bestDay) L.push($t`Jour le plus actif : ${dayLabel(Y.bestDay.date)}`);
    if (Y.people.length) L.push($t`Mes personnes de l'année : ${Y.people.slice(0, 5).map(p => '@' + p.u).join(', ')}`);
    if (Y.words.length) L.push($t`Mes mots : ${Y.words.slice(0, 8).map(([w]) => w).join(', ')}`);
    if (Y.emos.length) L.push($t`Mes émojis : ${Y.emos.slice(0, 6).map(([e]) => emoShow(e)).join(' ')}`);
    return L.join('\n');
  }
  async function bilanSheet(year0) {
    const sc = scope(), years = yearsOf(sc);
    if (!years.length) return toast($t("Pas encore d'activité importée."));
    const sh = sheet($t('Ton bilan'));
    sh.lockClose = true;
    const st = { year: years.includes(year0) ? year0 : years[0], serie: 'inter' };
    const who = sc.length > 1 ? $t('tes deux comptes') : accLabel(sc[0].a.u);
    const draw = async () => {
      sh.body.innerHTML = `<p class="hint">${$t`Calcul de ton année ${st.year}…`}</p>`;
      const Y = E.yearStats(await yearData(sc, st.year), st.year);
      if (sh.closed) return;
      st.Y = Y;
      const T = Y.totals, PT = Y.prev, cur = st.year === new Date().getFullYear();
      const kv = [['like', $t('likes donnés')], ['comment', $t('commentaires')], ['story', $t('réactions aux stories')], ['sent', $t('messages envoyés')], ['convs', $t('conversations actives')], ['saved', $t('enregistrements')]];
      // Comparaison seulement si l'année précédente a des données : sinon tout serait « nouveau »
      const evo = !BIL_ROWS.some(([k]) => PT[k]) ? '' : BIL_ROWS.filter(([k]) => T[k] || PT[k]).map(([k, l]) => `<tr><th>${esc(l)}</th><td class="num">${n(T[k])}</td><td class="num">${deltaTxt(T[k], PT[k])}</td></tr>`).join('');
      const empty = !Y.first && !T.sent && !T.received;
      sh.body.innerHTML = `<div class="chips small" role="tablist">${years.map(y => `<button class="chip${y === st.year ? ' on' : ''}" data-byear="${y}">${y}</button>`).join('')}</div>
        <div class="bilan-hero"><span class="faint">${esc(who)}</span><h1>${$t`Ton année ${st.year}`}</h1>${cur ? `<span class="badge warn">${$t`année en cours, jusqu'à ton dernier export`}</span>` : ''}
          <p class="faint">${Y.first ? $t`Du ${fd(Y.first)} au ${fd(Y.last)} · ${pl(Y.days, 'jour actif', 'jours actifs')}` : $t('Aucune interaction datée cette année.')}</p>
          <div class="actions"><button class="btn pri sm" data-act="bilan-img" data-year="${st.year}">${ICON.share}${$t`Créer l'image à partager`}</button></div></div>
        ${empty ? '' : `<div class="kv">${kv.map(([k, l]) => `<div><b>${n(T[k])}</b><span>${l}</span></div>`).join('')}</div>`}
        ${evo ? `<div class="card"><h2>${$t`Par rapport à ${st.year - 1}`}</h2><table class="tbl"><thead><tr><th></th><th>${st.year}</th><th>${$t`évolution`}</th></tr></thead><tbody>${evo}</tbody></table>${cur ? `<p class="faint">${$t`L'année en cours n'est pas finie : la comparaison porte sur une année incomplète.`}</p>` : ''}</div>` : ''}
        <div class="card"><h2>${$t`Mois par mois`}</h2><div class="chips small"><button class="chip${st.serie === 'inter' ? ' on' : ''}" data-bser="inter">${$t`Interactions`}</button><button class="chip${st.serie === 'msg' ? ' on' : ''}" data-bser="msg">${$t`Messages envoyés`}</button></div><div class="chart" id="bil-m"></div>
          ${Y.bestMonth ? `<p class="faint">${$t`Mois le plus actif : <b>${esc(monthLabel(Y.bestMonth.month))}</b> (${n(Y.bestMonth.n)} interactions et messages envoyés).`}</p>` : ''}</div>
        <div class="card"><h2>${$t`Ton rythme`}</h2><p class="faint">${$t`Interactions et messages envoyés de l'année, à l'heure de ton téléphone.`}</p>${heatHTML(Y.heat, 'heat-y', $t('interactions et messages'))}
          ${Y.bestDay ? `<p class="faint">${$t`Jour le plus actif : <b>${esc(dayLabel(Y.bestDay.date))}</b> (${n(Y.bestDay.n)}).`}</p>` : ''}</div>
        ${Y.people.length ? `<div class="card"><h2>${$t`Les personnes de ton année`}</h2><p class="faint">${$t`Même calcul que « Ton cercle réel », limité à ${st.year}.`}</p><div class="plist">${Y.people.slice(0, 8).map((p, i) => `<button class="prow" data-u="${esc(p.u)}">${avatar(p.u)}<div class="main"><div class="t">${i + 1}. <span class="pii">${esc(displayName(p.u) || '@' + p.u)}</span></div><div class="s">${nameS(p.u)}${esc(scoreLine(p))}</div></div></button>`).join('')}</div></div>` : ''}
        ${Y.topConv ? `<div class="card"><h2>${$t`Conversation de l'année`}</h2><button class="frow" data-oc="${esc(Y.topConv.a)}" data-c="${esc(Y.topConv.c)}"><div class="main"><div class="t pii">${esc(Y.topConv.u ? displayName(Y.topConv.u) || '@' + Y.topConv.u : Y.topConv.title)}</div><div class="faint">${$t`${pl(Y.topConv.n, 'message', 'messages')} en ${st.year}, dont ${n(Y.topConv.mine)} de toi`}</div></div><div class="end">${$t`Lire ›`}</div></button></div>` : ''}
        <div class="card"><h2>${$t`Nouveaux visages`}</h2><p class="faint">${$t`Abonnés et abonnements datés de ${st.year} et toujours là au dernier instantané (ceux partis depuis n'y figurent pas).`}</p>
          <div class="kv"><button data-bnew="F"><b>${n(Y.newF.length)}</b><span>${$t`abonnés gagnés`}</span></button><button data-bnew="G"><b>${n(Y.newG.length)}</b><span>${$t`comptes suivis`}</span></button></div></div>
        ${Y.words.length || Y.emos.length ? `<div class="card"><h2>${$t`Tes mots de l'année`}</h2><p class="faint">${$t`Dans tes messages envoyés, mots courts et mots vides exclus.`}</p><div class="words">${Y.words.slice(0, 24).map(([w, v]) => `<span class="word">${esc(w)} <b>${n(v)}</b></span>`).join('')}</div>
          ${Y.emos.length ? `<div class="emos">${Y.emos.slice(0, 12).map(([e, v]) => `<div><span class="e">${esc(emoShow(e))}</span><b>${n(v)}</b></div>`).join('')}</div>` : ''}</div>` : ''}
        <div class="actions"><button class="btn sm" data-bcopy>${$t`Copier le bilan`}</button></div>
        <p class="faint">${$t`Calculé ici à partir des dates enregistrées dans tes exports : rien n'est estimé. Une année que tes exports ne couvrent qu'en partie (période partielle, ou fichiers qu'Instagram limite comme les publications vues) donne un bilan partiel.`}</p>`;
      placeHourLabels(sh.body);
      drawBars($('#bil-m', sh.body), st.serie === 'msg' ? Y.monthsMsg : Y.months, st.serie === 'msg' ? $t('messages envoyés') : $t('interactions'));
    };
    sh.body.addEventListener('click', e => {
      const y = e.target.closest('[data-byear]');
      if (y) { st.year = +y.dataset.byear; sh.body.scrollTop = 0; return draw(); }
      const b = e.target.closest('[data-bser]');
      if (b && st.Y) { st.serie = b.dataset.bser; $$('[data-bser]', sh.body).forEach(z => z.classList.toggle('on', z === b)); return drawBars($('#bil-m', sh.body), st.serie === 'msg' ? st.Y.monthsMsg : st.Y.months, st.serie === 'msg' ? $t('messages envoyés') : $t('interactions')); }
      const nw = e.target.closest('[data-bnew]');
      if (nw && st.Y) { const F = nw.dataset.bnew === 'F'; return userListSheet((F ? $t('Abonnés gagnés en ') : $t('Comptes suivis en ')) + st.year, (F ? st.Y.newF : st.Y.newG).slice().reverse(), it => (F ? $t('Abonné le ') : $t('Suivi le ')) + fd(it.ts)); }
      if (e.target.closest('[data-bcopy]') && st.Y) copyText(bilanText(st.Y, who), $t('Bilan'), true);
    });
    draw();
  }

  /* ================= Ce qu'Instagram donne aux images à partager (cards.js) =================
   * Celles du ou des comptes choisis en haut de l'écran. Des nombres et des dates seulement. */
  async function cardRowsOf(id, year) {
    if (id !== 'instagram') return UIS[id] && UIS[id].cardRows ? UIS[id].cardRows(year) : [];
    const sc = scope(), acts = [];
    for (const x of sc) for (const r of await actsOf(x.a.u)) acts.push(r);
    return E.igCardRows(acts, sc.flatMap(x => x.convs));
  }
  function igResume() {
    const sc = scope(), t = sumTotals(sc), months = {}, hours = new Array(24).fill(0), snap = sc.map(x => x.relSnap && x.relSnap.date).filter(Boolean).sort().pop();
    const F = new Set(sc.flatMap(x => [...x.F.keys()])).size, G = new Set(sc.flatMap(x => [...x.G.keys()])).size, act = [[t.like, $k('like donné'), $k('likes donnés')], [t.msgs, $k('message'), $k('messages')], [t.comment, $k('commentaire'), $k('commentaires')], [t.story, $k('réaction aux stories'), $k('réactions aux stories')], [t.threads, $k('conversation'), $k('conversations')], [t.saved, $k('enregistrement'), $k('enregistrements')]];
    for (const x of sc) for (const [k, v] of Object.entries(E.igActivity(x.agg).months)) months[k] = (months[k] || 0) + v;
    sumHeat(sc, g => g.heat).forEach((v, i) => { hours[i % 24] += v; }); clockArr(sc, 'msg').forEach((v, i) => { hours[i % 24] += v; });
    const top = act[0][0] >= act[1][0] ? act[0] : act[1];
    return { ...(snap ? { n: F, label: word(F, 'abonné', 'abonnés'), per: $t`${pl(G, 'abonnement', 'abonnements')}, au ${fday(snap)}`, tiles: act } : { n: top[0], label: word(top[0], top[1], top[2]), per: '', tiles: act.filter(a => a !== top) }), months, hours,
      note: S.accounts.length > 1 ? (S.sel === 'all' ? $t('Instagram : tes comptes réunis, comme en haut de l\'écran.') : $t('Instagram : seulement le compte choisi en haut de l\'écran.')) : '' };
  }

  /* ================= Étiquettes personnalisées ================= */
  // Tes propres catégories de personnes (Famille, Lycée…), valables pour les deux comptes, gardées dans la base et les sauvegardes
  const LCOLORS = 8;
  async function saveLabels() { await E.kvSet(S.db, 'labels', S.labels); }
  const labelDef = id => S.labels.defs.find(d => d.id === id) || null;
  const labelsOf = u => (S.labels.by[u] || []).map(labelDef).filter(Boolean);
  const labelCount = id => Object.values(S.labels.by).filter(a => a.includes(id)).length;
  async function askLabelName(title, def) {
    const name = await dialog({ title, text: $t('30 caractères au plus. Visible seulement par toi, sur ce téléphone.'), input: $t('Famille, Lycée, Travail…'), buttons: [{ label: $t('Enregistrer'), value: '$input', cls: 'pri' }, { label: $t('Annuler'), value: false }] });
    if (!name) return null;
    const nm = String(name).replace(/\s+/g, ' ').trim().slice(0, 30);
    if (!nm) return null;
    const twin = S.labels.defs.find(d => d.name.toLowerCase() === nm.toLowerCase() && d.id !== def);
    if (twin) { toast($t`L'étiquette « ${twin.name} » existe déjà`); return null; }
    return nm;
  }
  async function createLabel() {
    const nm = await askLabelName($t('Nouvelle étiquette'));
    if (!nm) return null;
    const id = 'l' + (S.labels.next || 1);
    S.labels.next = (S.labels.next || 1) + 1;
    S.labels.defs.push({ id, name: nm, c: S.labels.defs.length % LCOLORS });
    await saveLabels();
    return id;
  }
  async function toggleLabel(u, id) {
    const a = S.labels.by[u] ? S.labels.by[u].slice() : [];
    const i = a.indexOf(id);
    if (i >= 0) a.splice(i, 1); else a.push(id);
    if (a.length) S.labels.by[u] = a; else delete S.labels.by[u];
    await saveLabels();
    return i < 0;
  }
  const labelChip = (d, on, attr) => `<button class="chip lab${on ? ' on' : ''}" ${attr}="${esc(d.id)}" aria-pressed="${!!on}"><i class="ld lc${num(d.c)}" aria-hidden="true"></i>${esc(d.name)}</button>`;
  function labRowHTML(u) {
    const mine = new Set(S.labels.by[u] || []);
    return `<div class="labrow" data-labu="${esc(u)}">${S.labels.defs.map(d => labelChip(d, mine.has(d.id), 'data-plab')).join('')}<button class="chip" data-act="newlab">${$t`+ Étiquette`}</button></div>`;
  }
  function labelsSheet() {
    const sh = sheet($t('Tes étiquettes'));
    const draw = () => {
      sh.body.innerHTML = `<p class="faint">${$t`Range les personnes à ta façon. Les étiquettes valent pour tes deux comptes, ne changent rien sur Instagram et sont incluses dans tes sauvegardes. On les pose depuis la fiche d'une personne.`}</p>
        <div class="actions"><button class="btn sm pri" data-lnew>${$t`Nouvelle étiquette`}</button></div>
        <div class="plist">${S.labels.defs.map(d => { const c = labelCount(d.id); return `<div class="frow"><div class="main"><div class="t"><i class="ld lc${num(d.c)}" aria-hidden="true"></i> ${esc(d.name)}</div><div class="faint">${pl(c, 'personne', 'personnes')}</div></div>
          <div class="end lbtns">${c ? `<button class="btn sm" data-lsee="${esc(d.id)}">${$t`Voir`}</button>` : ''}<button class="btn sm" data-lren="${esc(d.id)}">${$t`Renommer`}</button><button class="btn sm danger" data-ldel="${esc(d.id)}">${$t`Supprimer`}</button></div></div>`; }).join('') || `<p class="empty">${$t`Aucune étiquette pour l'instant.`}</p>`}</div>`;
    };
    sh.body.addEventListener('click', async e => {
      const t = e.target;
      if (t.closest('[data-lnew]')) { if (await createLabel()) { draw(); refreshBehind(); } return; }
      const see = t.closest('[data-lsee]');
      if (see) { const d = labelDef(see.dataset.lsee); return userListSheet($t`Étiquette « ${d.name} »`, Object.entries(S.labels.by).filter(([, a]) => a.includes(d.id)).map(([u]) => ({ u })).sort((p, q) => p.u.localeCompare(q.u))); }
      const ren = t.closest('[data-lren]');
      if (ren) { const d = labelDef(ren.dataset.lren); const nm = await askLabelName($t`Renommer « ${d.name} »`, d.id); if (nm) { d.name = nm; await saveLabels(); draw(); refreshBehind(); } return; }
      const del = t.closest('[data-ldel]');
      if (del) {
        const d = labelDef(del.dataset.ldel), c = labelCount(d.id);
        const ok = await dialog({ title: $t`Supprimer « ${d.name} » ?`, text: c ? $t`Elle sera retirée de ${pl(c, 'personne', 'personnes')}. Les personnes elles-mêmes ne changent pas.` : $t('Personne ne la porte.'), buttons: [{ label: $t('Supprimer'), value: true, cls: 'danger' }, { label: $t('Annuler'), value: false }] });
        if (!ok) return;
        S.labels.defs = S.labels.defs.filter(z => z.id !== d.id);
        for (const [u, a] of Object.entries(S.labels.by)) { const r = a.filter(z => z !== d.id); if (r.length) S.labels.by[u] = r; else delete S.labels.by[u]; }
        if (S.rel.tag === 'lab:' + d.id) S.rel.tag = 'all';
        await saveLabels(); draw(); refreshBehind();
      }
    });
    sh.refresh = draw;
    draw();
  }

  /* ================= Code de verrouillage ================= */
  // Pavé numérique plein écran. len connu : validation automatique ; sinon bouton « Valider » (4 à 8 chiffres).
  function askPin({ title, sub, len, cancel, forgot, err, until }) {
    return new Promise(resolve => {
      const el = document.createElement('div');
      el.className = 'pin';
      el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', 'pin-t');
      const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', forgot ? 'forgot' : cancel ? 'cancel' : '', '0', 'del'];
      el.innerHTML = `<div class="pin-top">${MIRROR_SVG}<h2 id="pin-t">${esc(title)}</h2><p class="faint pin-sub">${esc(sub || '')}</p><div class="pin-dots" aria-hidden="true"></div><p class="pin-err" role="alert">${esc(err || '')}</p></div>
        <div class="pin-pad">${keys.map(k => (k === 'del' ? `<button data-k="del" aria-label="${$t`Effacer le dernier chiffre`}">⌫</button>` : k === 'forgot' ? `<button data-k="forgot" class="txt" aria-label="${$t`Code oublié ?`}">${$t`Oublié ?`}</button>` : k === 'cancel' ? `<button data-k="cancel" class="txt">${$t`Annuler`}</button>` : k ? `<button data-k="${k}">${k}</button>` : '<span></span>')).join('')}</div>
        ${len ? '' : `<button class="btn pri full pin-ok" data-k="ok" disabled>${$t`Valider`}</button>`}`;
      document.body.appendChild(el);
      let code = '', timer = 0;
      const dots = $('.pin-dots', el), errEl = $('.pin-err', el), ok = $('.pin-ok', el);
      const paint = () => {
        const nDots = len || Math.max(4, code.length);
        dots.innerHTML = Array.from({ length: nDots }, (_, i) => `<i class="${i < code.length ? 'on' : ''}"></i>`).join('');
        if (ok) ok.disabled = code.length < 4;
      };
      const waiting = () => until && until > Date.now();
      const tick = () => {
        if (waiting()) { errEl.textContent = $t`Trop d'essais : réessaie dans ${Math.ceil((until - Date.now()) / 1000)} s.`; el.classList.add('wait'); timer = setTimeout(tick, 500); }
        else { el.classList.remove('wait'); if (until) errEl.textContent = err && !/Trop d'essais/.test(err) ? err : ''; until = 0; }
      };
      const done = v => { clearTimeout(timer); document.removeEventListener('keydown', onKey, true); el.remove(); resolve(v); };
      const press = k => {
        if (k === 'forgot') return done('__forgot');
        if (k === 'cancel') return done(null);
        if (waiting()) return;
        if (k === 'del') code = code.slice(0, -1);
        else if (k === 'ok') { if (code.length >= 4) return done(code); }
        else if (/^\d$/.test(k) && code.length < (len || 8)) { code += k; errEl.textContent = ''; }
        paint();
        if (len && code.length === len) setTimeout(() => done(code), 120);
      };
      const onKey = e => {
        if (/^\d$/.test(e.key)) press(e.key);
        else if (e.key === 'Backspace') press('del');
        else if (e.key === 'Enter') press('ok');
        else if (e.key === 'Escape' && cancel) press('cancel');
        else return;
        e.preventDefault(); e.stopPropagation();
      };
      el.addEventListener('click', e => { const b = e.target.closest('[data-k]'); if (b) { vibrate(5); press(b.dataset.k); } });
      document.addEventListener('keydown', onKey, true);
      paint();
      tick();
      if (err) el.classList.add('no'); // le code refusé : les points font non de la tête
    });
  }
  // Écran de verrouillage : rien n'est lu ni affiché tant que le bon code n'est pas saisi
  async function unlockApp() {
    if (!S.lock) return true;
    S.locked = true;
    document.body.classList.add('locked');
    let err = '';
    for (;;) {
      const fails = (await E.kvGet(S.db, 'lockFails')) || { n: 0, until: 0 };
      const code = await askPin({ title: $t('Miroir est verrouillé'), sub: $t('Saisis ton code.'), len: S.lock.len, forgot: true, err, until: fails.until });
      if (code === '__forgot') { if (await forgotPin()) return false; err = ''; continue; }
      if (code && await E.pinCheck(code, S.lock)) { if (fails.n) await E.kvSet(S.db, 'lockFails', { n: 0, until: 0 }); break; }
      fails.n++;
      const wait = E.pinWait(fails.n);
      fails.until = wait ? Date.now() + wait * 1000 : 0;
      await E.kvSet(S.db, 'lockFails', fails);
      err = $t('Code incorrect.');
      vibrate([30, 40, 30]);
    }
    S.locked = false;
    S.hiddenAt = 0;
    document.body.classList.remove('locked');
    return true;
  }
  async function forgotPin() {
    const a = await dialog({ top: true, title: $t('Code oublié ?'), text: $t("Il n'existe aucun moyen de le retrouver : seule une empreinte du code est gardée, pas le code lui-même. Tu peux tout effacer de ce téléphone et repartir de zéro, puis restaurer une sauvegarde si tu en as une (elle ne contient pas le code)."), buttons: [{ label: $t('Tout effacer et recommencer'), value: true, cls: 'danger' }, { label: $t('Retour'), value: false }] });
    if (!a) return false;
    const b = await dialog({ top: true, title: $t('Vraiment tout effacer ?'), text: $t('Instantanés, activité, messages, étiquettes, liens et annuaire seront supprimés de ce téléphone. Impossible à annuler.'), buttons: [{ label: $t('Tout effacer'), value: true, cls: 'danger' }, { label: $t('Annuler'), value: false }] });
    if (!b) return false;
    S.db.close();
    await new Promise(r => { const q = indexedDB.deleteDatabase('miroir'); q.onsuccess = q.onerror = q.onblocked = () => r(); });
    location.reload();
    return true;
  }
  async function lockNow() {
    if (!S.lock || S.locked) return;
    for (const s of [...sheets]) if (s.lockClose) s.close();
    await unlockApp();
  }
  async function setPin() {
    const a = await askPin({ title: $t('Choisis un code'), sub: $t('De 4 à 8 chiffres, à retenir : il ne peut pas être récupéré.'), cancel: true });
    if (!a) return false;
    const b = await askPin({ title: $t('Confirme le code'), sub: $t('Saisis-le une seconde fois.'), len: a.length, cancel: true });
    if (b == null) return false;
    if (a !== b) { toast($t('Les deux codes ne correspondent pas')); return false; }
    S.lock = await E.pinMake(a, S.lock ? S.lock.delay : 60);
    await E.kvSet(S.db, 'lock', S.lock);
    await E.kvSet(S.db, 'lockFails', { n: 0, until: 0 });
    return true;
  }
  async function checkPin(why) {
    const fails = (await E.kvGet(S.db, 'lockFails')) || { n: 0, until: 0 };
    const c = await askPin({ title: $t('Code actuel'), sub: why, len: S.lock.len, cancel: true, until: fails.until });
    if (c == null) return false;
    if (await E.pinCheck(c, S.lock)) return true;
    fails.n++;
    const wait = E.pinWait(fails.n);
    fails.until = wait ? Date.now() + wait * 1000 : 0;
    await E.kvSet(S.db, 'lockFails', fails);
    toast($t('Code incorrect'));
    return false;
  }
  // Verrouillage en quittant l'appli, sauf pendant le choix d'un fichier (sélecteur du téléphone)
  document.addEventListener('visibilitychange', () => {
    if (!S.lock || S.locked) return;
    if (document.visibilityState === 'hidden') {
      if (S.pickUntil > Date.now()) return;
      S.hiddenAt = Date.now();
      if (!S.lock.delay) lockNow();
      return;
    }
    if (S.pickUntil > Date.now()) { S.pickUntil = 0; return; }
    if (S.hiddenAt && (Date.now() - S.hiddenAt) / 1000 >= (S.lock.delay || 0)) lockNow();
    S.hiddenAt = 0;
  });
  const pickFile = sel => { S.pickUntil = Date.now() + 10 * 60000; $(sel).click(); };

  /* ================= Recherche de personne ================= */
  function openSearch() {
    const sh = sheet($t('Chercher une personne'));
    sh.body.innerHTML = `<label class="search">${ICON.search}<input type="search" placeholder="${$t`Pseudo ou nom affiché`}" autocomplete="off" autocapitalize="off" spellcheck="false"></label><div id="sres"></div>`;
    const inp = $('input', sh.body), box = $('#sres', sh.body);
    const users = new Set();
    for (const a of S.accounts) { for (const u of knownUsers(a.u)) users.add(u); for (const u of S.A[a.u].byUser.keys()) users.add(u); }
    const all = [...users], topics = []; // centres d'intérêt de tous les comptes, trouvés aussi par leur traduction
    Promise.all(S.accounts.map(a => adProfile(a.u))).then(L => { topics.push(...[...new Set(L.flatMap(p => [...p.interests]))].map(t => [t, 'sujet'])); if (inp.value) draw(); }).catch(() => { /* sans eux, la recherche marche */ });
    const draw = () => {
      const q = inp.value.trim().replace(/^@/, '').toLowerCase();
      if (!q) {
        const top = scores().slice(0, 10);
        box.innerHTML = top.length ? `<p class="sec">${$t`Ton cercle réel`}</p><div class="plist">${top.map(s => `<button class="prow" data-u="${esc(s.u)}">${avatar(s.u)}<div class="main">${nameT(s.u)}<div class="s">${nameS(s.u)}${esc(scoreLine(s))}</div></div></button>`).join('')}</div>` : `<p class="hint">${$t`Tape un pseudo.`}</p>`;
        return;
      }
      const nq = E.norm(q);
      const us = all.filter(u => u.toLowerCase().includes(q) || (nq && E.norm(u).includes(nq))).sort((a, b) => (a.toLowerCase().startsWith(q) ? 0 : 1) - (b.toLowerCase().startsWith(q) ? 0 : 1) || a.length - b.length).slice(0, 50);
      const cs = [];
      for (const a of S.accounts) for (const c of S.A[a.u].convs) if (nq && (E.norm(c.title).includes(nq) || E.norm(c.other).includes(nq))) cs.push([a.u, c]);
      const ad = K.pubs(topics, inp.value, true);
      box.innerHTML = (us.length ? `<div class="plist">${us.map(u => `<button class="prow" data-u="${esc(u)}">${avatar(u)}<div class="main">${nameT(u)}<div class="s">${nameS(u)}${esc(statusSummary(u))}</div></div></button>`).join('')}</div>` : '') +
        (cs.length ? `<p class="sec">${$t`Conversations`}</p><div class="plist">${cs.slice(0, 20).map(([acc, c]) => `<button class="prow" data-oc="${esc(acc)}" data-c="${esc(c.c)}">${avatar(c.other || c.c)}<div class="main"><div class="t"><span class="pii">${esc(c.title || c.other)}</span></div><div class="s">${pl(c.n || 0, 'message', 'messages')} · ${c._u ? '<span class="pii">@' + esc(c._u) + '</span>' : c.group ? $t('groupe') : $t('non reliée')}${S.accounts.length > 1 ? ' · ' + esc(accLabel(acc)) : ''}</div></div></button>`).join('')}</div>` : '') + ad.html || `<p class="empty">${$t`Aucun résultat.`}</p>`;
    };
    inp.addEventListener('input', draw);
    draw();
    setTimeout(() => inp.focus(), 250);
  }

  /* ================= Événements ================= */
  function emptyView(text) { main.innerHTML = `<div class="view empty"><p>${esc(text)}</p><p><button class="btn pri" data-act="pick">${ICON.upload}${$t`Importer`}</button></p></div>`; }
  function refreshBehind() {
    render();
    for (const s of sheets) if (s.refresh && !s.closed) s.refresh();
  }
  document.addEventListener('click', async e => {
    if (Date.now() - swallowClick < 350 && e.target.closest('.vrow')) return;
    const t = e.target;
    if (t.closest('#guide')) {
      if (t.closest('[data-guide-skip]')) return closeGuide();
      if (t.closest('[data-guide-next]')) { guideAt = Math.min(guideSteps().length - 1, guideAt + 1); return drawGuide(); }
      const gp = t.closest('[data-guide-plat]');
      if (gp) { guidePlat = gp.dataset.guidePlat; return drawGuide(); }
      if (t.closest('[data-guide-prev]')) { guideAt = Math.max(0, guideAt - 1); return drawGuide(); }
      if (t.closest('[data-guide-install]') && S.installEvt) { S.installEvt.prompt(); S.installEvt = null; return drawGuide(); }
      if (t.closest('[data-guide-import]')) { pickFile('#file'); return closeGuide(); }
      return;
    }
    const nav = t.closest('#nav button');
    if (nav) return go(nav.dataset.v);
    if (t.closest('[data-back]')) return go(S.back && S.back !== 'reglages' ? S.back : 'accueil');
    if (t.closest('#btn-plat')) return platSheet();
    const pg = t.closest('[data-plat-go]');
    if (pg) return setPlat(pg.dataset.platGo, 'accueil');
    // « Voir les X autres › » / « Replier » : listes longues dépliées sur place (toutes plateformes)
    const mo = t.closest('[data-more]');
    if (mo) return moreClick(mo);
    const pf = t.closest('#switch [data-pf]');
    if (pf && curUI()) return curUI().setFilter(pf.dataset.pf);
    // Modules de plateforme : chacun traite ses propres boutons (attributs data-y… pour YouTube), où qu'ils soient
    for (const ui of Object.values(UIS)) if (await ui.click(t, e)) return;
    const accBtn = t.closest('[data-acc]:not([data-act]):not([data-label]):not([data-raw]):not([data-evf]):not([data-skel])');
    if (accBtn && (accBtn.closest('#switch') || accBtn.classList.contains('tile'))) { S.sel = accBtn.dataset.acc; S.scoreCache = null; return render(); }
    const gt = t.closest('[data-goto]');
    if (gt) return go(gt.dataset.goto);
    const row = t.closest('.vrow');
    if (row && S.vl && row._i >= 0) return openPerson(S.vl.items[row._i].u);
    const cat = t.closest('[data-cat]');
    if (cat) { S.rel.cat = cat.dataset.cat; S.rel.q = ''; S.rel.tag = 'all'; return go('relations'); }
    const rc = t.closest('[data-rcat]');
    if (rc) { S.rel.cat = rc.dataset.rcat; $$('#rcats .chip').forEach(c => c.classList.toggle('on', c === rc)); main.scrollTop = 0; return refreshList(); }
    const rt = t.closest('[data-rtag]');
    if (rt) { S.rel.tag = rt.dataset.rtag; $$('[data-rtag]').forEach(c => c.classList.toggle('on', c === rt)); return refreshList(); }
    const at = t.closest('[data-atab]');
    if (at) { S.act.tab = at.dataset.atab; main.scrollTop = 0; return viewActivity(); }
    const ak = t.closest('[data-akind]');
    if (ak) { S.act.kind = ak.dataset.akind; const y = main.scrollTop; viewActivity(); main.scrollTop = y; return; }
    const aw = t.closest('[data-aw]');
    if (aw) { S.act.words = aw.dataset.aw; const y = main.scrollTop; viewActivity(); main.scrollTop = y; return; }
    const ae = t.closest('[data-ae]');
    if (ae) { S.act.emo = ae.dataset.ae; const y = main.scrollTop; viewActivity(); main.scrollTop = y; return; }
    const wd = t.closest('[data-word]');
    if (wd) { const mq = $('#mq'); if (mq) { mq.value = wd.dataset.word; mq.scrollIntoView({ block: 'center' }); runSearch(wd.dataset.word); } return; }
    const hi = t.closest('.heat i');
    if (hi) {
      const i = +hi.dataset.hi, heat = hi.closest('.heat'), cap = heat.parentElement.querySelector('.heat-cap');
      $$('.heat i.sel', heat).forEach(z => z.classList.remove('sel'));
      hi.classList.add('sel');
      if (cap) cap.textContent = $t`${DAYS[Math.floor(i / 24)]} entre ${i % 24} h et ${(i % 24) + 1} h : ${n(+hi.dataset.v)} ${heat.dataset.unit}.`;
      return;
    }
    const ctx = t.closest('[data-ctx]');
    if (ctx) { const [a1, c1, ts1, o1] = ctx.dataset.ctx.split('|'); return contextSheet(a1, c1, +ts1, +o1, ctx.closest('#mres') ? S.act.plan : null); }
    const smd = t.closest('[data-smode]');
    if (smd) { S.ui.smode = smd.dataset.smode; $$('[data-smode]').forEach(z => z.classList.toggle('on', z === smd)); await E.kvSet(S.db, 'ui', S.ui); return runSearch(S.act.q); }
    const sfz = t.closest('[data-sfuzzy]');
    if (sfz) { S.ui.fuzzy = !S.ui.fuzzy; sfz.classList.toggle('on', S.ui.fuzzy); sfz.setAttribute('aria-pressed', String(S.ui.fuzzy)); await E.kvSet(S.db, 'ui', S.ui); return runSearch(S.act.q); }
    const sw2 = t.closest('[data-swho]');
    if (sw2) { S.act.swho = sw2.dataset.swho; $$('[data-swho]').forEach(z => z.classList.toggle('on', z === sw2)); return runSearch(S.act.q); }
    const dy = t.closest('[data-day]:not(section)');
    if (dy) { const [a1, d1, c1] = dy.dataset.day.split('|'); return daySheet(a1, d1, c1 || null); }
    const how = t.closest('[data-how]'), sg = t.closest('[data-setgo]');
    if (how) return openGuide(how.dataset.how);
    if (sg) { const g = $('#g-' + sg.dataset.setgo); if (g) g.scrollIntoView({ block: 'start' }); return; }
    const fs = t.closest('[data-fsrc]');
    if (fs) return factSource();
    const od = t.closest('[data-otd]');
    if (od && S.an) { const v = +od.dataset.otd; S.an.off = v === 0 ? 0 : S.an.off + v; const card = $('#otd'); if (card) card.innerHTML = otdHTML(); return; }
    const ck = t.closest('[data-clock]');
    if (ck) { S.act.clock = ck.dataset.clock; const card = $('#clock-card'); if (card) { card.outerHTML = clockCard(scope(), S.act.clock); placeHourLabels(main); } return; }
    const hit = t.closest('[data-oc]');
    if (hit) return openConv(hit.dataset.oc, hit.dataset.c, hit.dataset.ts ? [+hit.dataset.ts, +hit.dataset.o] : null);
    const pu = t.closest('[data-u]:not([data-act])');
    if (pu && !pu.closest('[data-pick]')) return openPerson(pu.dataset.u);
    const sk = t.closest('[data-skel]');
    if (sk) return skelSheet(sk.dataset.acc, sk.dataset.imp, sk.dataset.skel);
    const raw = t.closest('[data-raw]');
    if (raw) return rawSheet(raw.dataset.acc, raw.dataset.raw);
    const evf = t.closest('[data-evf]');
    if (evf) return evSheet(evf.dataset.acc, evf.dataset.evf);
    const lab = t.closest('[data-label]');
    if (lab) {
      const a = S.A[lab.dataset.acc].a;
      a.label = a.label === lab.dataset.label ? null : lab.dataset.label;
      a.labelManual = !!a.label; // choisi à la main : un réimport ne le change plus
      await E.putOne(S.db, 'accounts', a);
      return render();
    }
    const di = t.closest('[data-delimp]');
    if (di) {
      const ok = await dialog({ title: $t('Supprimer cet import ?'), text: $t("Son instantané d'abonnés (s'il en a un) et son inventaire sont supprimés. L'activité fusionnée (likes, messages…) reste : utilise « Effacer l'activité » pour la retirer."), buttons: [{ label: $t('Supprimer'), value: true, cls: 'danger' }, { label: $t('Annuler'), value: false }] });
      if (!ok) return;
      await E.deleteImport(S.db, di.dataset.delimp);
      S.inv = dict();
      await loadAll();
      toast($t('Import supprimé'));
      return render();
    }
    const lang = t.closest('[data-lang-set]');
    if (lang) return pickLang(lang.dataset.langSet);
    const th = t.closest('[data-theme-set]');
    if (th && THEME) return pickTheme(th.dataset.themeSet);
    const plab = t.closest('[data-plab]');
    if (plab) {
      const row = plab.closest('[data-labu]'), u = row.dataset.labu, d = labelDef(plab.dataset.plab);
      const on = await toggleLabel(u, d.id);
      row.outerHTML = labRowHTML(u);
      toast(on ? $t`@${u} : « ${d.name} »` : $t`« ${d.name} » retirée`);
      if (S.view === 'relations') { if (S.rel.tag.startsWith('lab:')) refreshList(); else drawRows(true); }
      return;
    }
    const act = t.closest('[data-act]');
    if (!act) return;
    const a = act.dataset.act;
    if (a === 'newlab') {
      const row = act.closest('[data-labu]');
      const id = await createLabel();
      if (id && row) { await toggleLabel(row.dataset.labu, id); row.outerHTML = labRowHTML(row.dataset.labu); toast($t('Étiquette créée et posée')); }
      if (S.view === 'relations') viewRelations();
      return;
    }
    if (a === 'pick') { if (await importReady()) pickFile('#file'); return; }
    if (a === 'sort') { const k = Object.keys(SORTS); S.rel.sort = k[(k.indexOf(S.rel.sort) + 1) % k.length]; $('#rsort').textContent = SORTS[S.rel.sort]; return refreshList(); }
    if (a === 'copy') { if (S.vl) copyText(S.vl.items.map(i => '@' + i.u).join('\n'), $t`Liste de ${pl(S.vl.items.length, 'pseudo', 'pseudos')}`); return; }
    if (a === 'threads') return threadsSheet(act.dataset.acc);
    if (a === 'hist') return histSheet(act.dataset.acc || (S.sel !== 'all' ? S.sel : null));
    if (a === 'compare') return compareSheet();
    if (a === 'cmplist') return cmpList(act.dataset.k);
    if (a === 'triage') return triageSheet(act.dataset.acc);
    if (a === 'report') return reportSheet(act.dataset.acc, act.dataset.imp);
    if (a === 'copy-report') { const x = S.A[act.dataset.acc], imp = x.imports.find(i => i.id === act.dataset.imp); return copyText(reportText(x, imp, await liveInv(x.a.u, imp, await invOf(imp.id))), $t('Rapport'), true); }
    if (a === 'copy-skel') { const sh = sheets[sheets.length - 1]; if (sh && sh.copyText) copyText(sh.copyText, $t('Structure')); return; }
    if (a === 'dir-pick') return pickFile('#dir-file');
    if (a === 'adv') return advSheet(act.dataset.acc);
    if (a === 'batch') return batchSheet(act.dataset.acc);
    if (a === 'dir-del') {
      const ok = await dialog({ title: $t("Supprimer l'annuaire ?"), text: $t("Il est effacé de ce téléphone. Tes liens déjà confirmés restent ; les suggestions qui reposaient sur lui disparaissent."), buttons: [{ label: $t('Supprimer'), value: true, cls: 'danger' }, { label: $t('Annuler'), value: false }] });
      if (!ok) return;
      const t2 = S.db.transaction('dir', 'readwrite'); t2.objectStore('dir').clear(); await E.txDone(t2);
      await loadDir(); await relink(); toast($t('Annuaire supprimé')); return render();
    }
    if (a === 'goto-backup') { go('reglages'); setTimeout(() => { const b = $('#backup-card'); if (b) b.scrollIntoView({ block: 'start' }); }, 50); return; }
    if (a === 'backup') return doBackup();
    if (a === 'restore') return pickFile('#restore-file');
    if (a === 'pin-on' || a === 'pin-change') {
      if (a === 'pin-change' && !(await checkPin($t('Pour le changer.')))) return;
      if (await setPin()) toast(a === 'pin-on' ? $t('Code activé') : $t('Code changé'));
      return render();
    }
    if (a === 'pin-off') {
      if (!(await checkPin($t('Pour retirer le verrouillage.')))) return;
      S.lock = null;
      await E.kvSet(S.db, 'lock', null); await E.kvSet(S.db, 'lockFails', null);
      toast($t('Code retiré'));
      return render();
    }
    if (a === 'lock-now') return lockNow();
    if (a === 'upd-check') return checkUpdate();
    if (a === 'anec-next') return nextFact();
    if (a === 'anec-share') { const f = K.factOf(S.an); return f && CARDS.shareFact(f); }
    if (a === 'guide') return openGuide();
    if (a === 'sas') return openSas();
    if (a === 'upd-install' && S.waiting) { S.updating = true; S.waiting.postMessage('skip'); toast($t('Installation…')); return; }
    if (a === 'advanced-on') { S.ui.advanced = true; await E.kvSet(S.db, 'ui', S.ui); toast($t('Mode avancé activé')); return render(); }
    if (a === 'recalc') {
      const r = await runTask('aggregate', { accs: S.accounts.map(acct => acct.u) }, { phase: 'final', show: false });
      toast(r && r.error ? $t('Recalcul impossible : ') + $x(r.error) : $t('Statistiques et liens recalculés'));
      return render();
    }
    if (a === 'diag') return copyText(await diagText(), $t('Diagnostic'), true);
    if (a === 'bilan') return bilanSheet(act.dataset.year ? +act.dataset.year : null);
    if (a === 'bilan-img') return CARDS.openYear(act.dataset.year ? +act.dataset.year : null);
    if (a === 'resume-img') return CARDS.openResume();
    if (a === 'labels') return labelsSheet();
    if (a === 'ghosts') { const G = ghostItems(scope()); return userListSheet($t('Abonnements fantômes'), G, g => `${$t`Suivi depuis le ${fd(g.ts)}`}${g.back ? $t(' · te suit') : ''}`); }
    if (a === 'structure') return structureSheet();
    if (a === 'share-app') return shareApp();
    if (a === 'share-copy') return copyLink();
    if (a === 'fmt-help') { if (S.lastImport && S.lastImport.format && S.lastImport.format.length) formatAlert({ files: S.lastImport.format, rest: [] }); return; }
    if (a === 'persist') { const ok = await keepStorage(); toast(ok ? $t('Données protégées') : $t("Le navigateur a refusé (installe l'appli puis réessaie)")); return storageInfo(); }
    if (a === 'install' && S.installEvt) { S.installEvt.prompt(); S.installEvt = null; return; }
    if (a === 'clearact' || a === 'delacc') {
      const acc = act.dataset.acc;
      const ok = await dialog({ title: a === 'clearact' ? $t`Effacer l'activité de @${acc} ?` : $t`Supprimer @${acc} ?`, text: a === 'clearact' ? $t('Likes, commentaires, messages et historiques fusionnés de ce compte seront supprimés. Les instantanés d\'abonnés restent. Impossible à annuler, sauf avec une sauvegarde.') : $t('Toutes les données de ce compte (instantanés, activité, étiquettes, liens) seront supprimées. Impossible à annuler, sauf avec une sauvegarde.'), buttons: [{ label: a === 'clearact' ? $t('Effacer') : $t('Supprimer'), value: true, cls: 'danger' }, { label: $t('Annuler'), value: false }] });
      if (!ok) return;
      if (a === 'clearact') await E.clearActivity(S.db, acc); else await E.deleteAccount(S.db, acc);
      S.inv = dict();
      await loadAll();
      toast(a === 'clearact' ? $t('Activité effacée') : $t('Compte supprimé'));
      return render();
    }
    if (a === 'wipe') {
      const ok = await dialog({ title: $t('Tout effacer ?'), text: $t('Toutes les données importées, étiquettes et liens manuels seront supprimés de ce téléphone. Impossible à annuler, sauf avec une sauvegarde.'), buttons: [{ label: $t('Tout effacer'), value: true, cls: 'danger' }, { label: $t('Annuler'), value: false }] });
      if (!ok) return;
      S.db.close();
      await new Promise(r => { const q = indexedDB.deleteDatabase('miroir'); q.onsuccess = q.onerror = q.onblocked = () => r(); });
      S.db = await E.openDB();
      await E.kvSet(S.db, 'schema', E.SCHEMA);
      S.inv = dict(); S.lastImport = null;
      await loadAll();
      toast($t('Tout est effacé'));
      return go('accueil');
    }
    const sh = sheets[sheets.length - 1];
    if (a === 'tag' && sh) {
      const next = await setTag(sh.tagAccs, sh.u, act.dataset.tag);
      $$('.tagbtn', sh.el).forEach(b => b.classList.toggle('on', b.dataset.tag === next));
      toast(next ? (next === 'drop' ? $t('Marqué à désabonner') : $t('Marqué à garder')) : $t('Étiquette retirée'));
      if (S.view === 'relations') drawRows(true);
      return;
    }
    if (a === 'openconv') return openConv(act.dataset.acc, act.dataset.c);
    if (a === 'linkthread') return pickThread(act.dataset.acc, act.dataset.u, refreshBehind);
    if (a === 'unlink') { if (act.dataset.u) await excludeLink(act.dataset.acc, act.dataset.c, act.dataset.u); else await saveLink(act.dataset.acc, act.dataset.c, ''); toast($t('Noté : ce n\'est pas cette personne')); return refreshBehind(); }
    if (a === 'confirm') { await saveLink(act.dataset.acc, act.dataset.c, act.dataset.u); toast($t('Lien confirmé')); return refreshBehind(); }
  });
  main.addEventListener('change', async e => {
    if (e.target.matches('[data-sf]')) { S.act[e.target.dataset.sf] = e.target.value; if (e.target.dataset.sf === 'sconv') e.target.classList.toggle('pii', !!e.target.value); return runSearch(S.act.q); }
    if (e.target.matches('[data-advanced]')) {
      S.ui.advanced = e.target.checked;
      await E.kvSet(S.db, 'ui', S.ui);
      toast(S.ui.advanced ? $t('Mode avancé activé : outils en bas des Réglages') : $t('Mode avancé désactivé'));
      return render();
    }
    if (e.target.matches('[data-lockdelay]') && S.lock) {
      S.lock.delay = +e.target.value;
      await E.kvSet(S.db, 'lock', S.lock);
      toast($t('Délai de verrouillage enregistré'));
      return render();
    }
    if (!e.target.matches('[data-dirbk]')) return;
    S.dirInBackup = e.target.checked;
    await E.kvSet(S.db, 'dirInBackup', S.dirInBackup);
    toast(S.dirInBackup ? $t('Annuaire inclus dans les sauvegardes') : $t('Annuaire exclu des sauvegardes'));
    render();
  });
  main.addEventListener('input', e => {
    if (e.target.id === 'rq') { S.rel.q = e.target.value; refreshList(); }
    if (e.target.id === 'mq') { clearTimeout(searchT); const v = e.target.value; searchT = setTimeout(() => runSearch(v), 250); }
    if (e.target.id === 'cq') drawConvList(e.target.value);
  });
  // Mode discret : floute noms, pseudos et messages ; chiffres et graphiques restent lisibles
  function applyDiscreet() {
    document.body.classList.toggle('discreet', !!S.ui.discreet);
    $('#btn-discreet').setAttribute('aria-pressed', String(!!S.ui.discreet));
  }
  $('#btn-discreet').addEventListener('click', async () => {
    S.ui.discreet = !S.ui.discreet;
    applyDiscreet();
    toast(S.ui.discreet ? $t('Mode discret : noms, pseudos et messages floutés') : $t('Mode discret désactivé'));
    if (S.db) await E.kvSet(S.db, 'ui', S.ui);
  });
  $('#btn-settings').addEventListener('click', () => go('reglages'));
  $('#btn-search').addEventListener('click', () => {
    const ui = curUI();
    if (ui) return ui.openSearch();
    if (!S.accounts.length) return toast($t("Importe d'abord une archive."));
    openSearch();
  });
  $('#file').addEventListener('change', e => { const f = [...e.target.files]; e.target.value = ''; startImport(f); });
  $('#structure-file').addEventListener('change', e => { const f = [...e.target.files]; e.target.value = ''; if (f.length) makeStructure(f); });
  $('#restore-file').addEventListener('change', e => { const f = e.target.files[0]; e.target.value = ''; if (f) doRestore(f); });
  $('#dir-file').addEventListener('change', e => { const f = e.target.files[0]; e.target.value = ''; if (f) importDir(f); });
  // Annuaire local : fichier JSON { "pseudo": "Nom affiché" }, lu ici, rangé dans la base du téléphone, jamais envoyé
  async function importDir(file) {
    let obj;
    try { obj = JSON.parse(await file.text()); } catch (_) { return toast($t("Ce fichier n'est pas un JSON lisible.")); }
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return toast($t('Format attendu : { "pseudo": "Nom affiché", … }'));
    const recs = [], bad = [];
    for (const [k, v] of Object.entries(obj)) {
      const u = String(k).trim().replace(/^@/, '').toLowerCase();
      if (E.looksUser(u) && typeof v === 'string' && v.trim()) recs.push({ k: u, n: v.trim() }); else bad.push(k);
    }
    if (!recs.length) return toast($t('Aucune entrée valable dans ce fichier.'));
    const ok = await dialog({ title: $t("Importer l'annuaire ?"), text: $t`${pl(recs.length, 'pseudo', 'pseudos')} lus${bad.length ? $t`, ${pl(bad.length, 'ligne ignorée', 'lignes ignorées')} (pseudo invalide ou nom vide)` : ''}. ${S.dirInfo.size ? $t("L'annuaire actuel sera remplacé. ") : ''}Il reste dans la base de ce téléphone.`, buttons: [{ label: $t('Importer'), value: true, cls: 'pri' }, { label: $t('Annuler'), value: false }] });
    if (!ok) return;
    const t = S.db.transaction('dir', 'readwrite');
    t.objectStore('dir').clear();
    for (const r of recs) t.objectStore('dir').put(r);
    await E.txDone(t);
    await loadDir();
    await relink();
    let sur = 0, prob = 0, amb = 0;
    for (const a of S.accounts) for (const c of S.A[a.u].convs) { if (c.group) continue; if (c._conf === 'sur') sur++; else if (c._conf === 'probable') prob++; else if (c._conf === 'ambigu') amb++; }
    toast($t`Annuaire importé : ${n(sur)} liens sûrs, ${n(prob)} probables, ${n(amb)} à plusieurs pistes`);
    refreshBehind();
  }
  $('#btn-update').addEventListener('click', () => { if (S.waiting) { S.updating = true; S.waiting.postMessage('skip'); } });
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); S.installEvt = e; if (S.view === 'reglages') render(); });

  function registerSW() {
    if (!('serviceWorker' in navigator)) return;
    if (!(location.protocol === 'https:' || /^(localhost|127\.0\.0\.1)$/.test(location.hostname))) return;
    navigator.serviceWorker.register('./sw.js').then(reg => {
      const show = w => { S.waiting = w; $('#update').classList.remove('hidden'); };
      // Une version en attente depuis la dernière fois s'installe tout de suite, tant que rien ne tourne
      if (reg.waiting && navigator.serviceWorker.controller) { if (!S.busy) { S.updating = true; reg.waiting.postMessage('skip'); } else show(reg.waiting); }
      reg.addEventListener('updatefound', () => {
        const w = reg.installing;
        if (w) w.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) show(w); });
      });
      setInterval(() => reg.update().catch(() => {}), 3600 * 1000);
    }).catch(() => { /* aperçu sans script hors ligne */ });
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (S.updating) location.reload(); });
  }

  // Moteur et interface doivent venir de la même version. Sinon (cache mélangé pendant un déploiement),
  // le script hors ligne recharge ses fichiers puis la page se relance, une seule fois.
  function versionMismatch() {
    // Modules compris : chaque module moteur et son interface doivent porter la même version que l'appli
    const modsOk = () => typeof miroirKit === 'function' && miroirKit.VERSION === APP_VERSION && typeof miroirGeste === 'function' && miroirGeste.VERSION === APP_VERSION && typeof miroirCards === 'function' && miroirCards.VERSION === APP_VERSION && (typeof miroirSecrets !== 'function' || miroirSecrets.VERSION === APP_VERSION) && typeof E.platforms === 'function' && E.platforms().every(p => !p.ready || p.VERSION === APP_VERSION)
      && Object.values(self.MIROIR_UI || {}).every(f => f.VERSION === APP_VERSION) && MODS.length === Object.keys(self.MIROIR_UI || {}).length;
    if (E.VERSION === APP_VERSION && modsOk()) return false;
    let tried = false;
    try { tried = sessionStorage.getItem('miroir-fix') === APP_VERSION; sessionStorage.setItem('miroir-fix', APP_VERSION); } catch (_) { /* ignoré */ }
    const what = E.VERSION !== APP_VERSION ? $t`L'interface (${esc(APP_VERSION)}) et le moteur (${esc(E.VERSION || 'ancien')}) ne viennent pas de la même version.` : $t('Un module de plateforme (YouTube, Snapchat, TikTok, Facebook, Messenger, WhatsApp ou Netflix) ne vient pas de la même version que l\'appli, ou manque.');
    main.innerHTML = `<div class="view"><div class="card"><h2>${$t`Mise à jour incomplète`}</h2><p class="faint">${what} ${tried ? $t("Ferme complètement l'appli puis rouvre-la ; si ça persiste, attends quelques minutes (le site met parfois du temps à se mettre à jour partout).") : $t('Réparation en cours…')}</p></div></div>`;
    if (!tried && navigator.serviceWorker && navigator.serviceWorker.controller) {
      navigator.serviceWorker.addEventListener('message', ev => { if (ev.data === 'refreshed') location.reload(); });
      navigator.serviceWorker.controller.postMessage('refresh');
      setTimeout(() => location.reload(), 8000);
    }
    return true;
  }

  /* ---------- Boîte à outils commune passée aux interfaces des modules de plateforme ---------- */
  function buildUIs() {
    const U = {
      S, E, APP_VERSION, $, $$, esc, n, pl, fd, fdt, fday, size, DF, DTF, DAYF, MF, MSF, DAYS, ICON, main,
      avatar, hue, bigNum, sheet, dialog, toast, copyText, applyWidths, drawBars, heatHTML, placeHourLabels, bindTip, yearTicks,
      LG, LX, $t, $x, $k, word, mascot, markHide, nbspFr, PLAT_ICON, PLAT_NAME, backupReminder, homeQuip, quipP, moreList, runTask, loadAll, render, refreshBehind, go, pickFile, fmtDur, pct,
      monthLabel, dayLabel, emoShow, sheets: () => sheets,
      vibrate, badLines, me: ownSelf, metaGuide, uiOf: id => UIS[id] || null, // 5.3 : guide commun à Facebook et Messenger, et passage d'une fiche à l'autre
    };
    U.K = K = miroirKit(U);
    Object.assign(U, { CARD_SITE, saveImage, platsWithData, cardRowsOf, resumeOf: id => (id === 'instagram' ? igResume() : UIS[id] && UIS[id].hasData() ? UIS[id].resume() : null), accLabel });
    CARDS = miroirCards(U);
    U.shareTiles = CARDS.tiles; U.shareFact = CARDS.shareFact;
    if (typeof miroirSecrets === 'function' && typeof miroirEggs === 'function') { SEC = miroirSecrets(U); U.tour = SEC.tour; }
    for (const [id, make] of Object.entries(self.MIROIR_UI || {})) {
      if (!E.MODULES[id]) continue;
      try { UIS[id] = make(U, E.MODULES[id].api); } catch (e) { console.warn('Interface du module ignorée :', id, e); }
    }
  }

  (async function init() {
    watchShell();
    shellCheck();
    LG.page(document);
    if (versionMismatch()) { S.booting = false; return; }
    $$('#nav button').forEach(b => { const ic = b.querySelector('.ic'); if (ic) NAV_IG_IC[b.dataset.v] = ic.innerHTML; });
    buildUIs();
    if (SEC) SEC.hello(APP_VERSION);
    quickPick();
    K.rows(main);
    try { S.db = await E.openDB(); } catch (e) {
      S.booting = false;
      main.innerHTML = `<div class="empty"><p>${$t`Stockage local indisponible : ${esc(e.message || e)}`}</p><p class="faint">${$t`La navigation privée bloque souvent ce stockage. Ouvre l'appli dans un onglet normal.`}</p></div>`;
      return;
    }
    // Code de verrouillage : rien n'est lu ni affiché avant le bon code
    try { S.lock = (await E.kvGet(S.db, 'lock')) || null; } catch (_) { S.lock = null; }
    if (S.lock && !S.lock.hash) S.lock = null;
    if (S.lock && !(await unlockApp())) return;
    // Mise à jour automatique d'une base plus ancienne : rien n'est effacé, statistiques et liens sont recalculés
    if ((await E.kvGet(S.db, 'schema')) !== E.SCHEMA) {
      const legacy = E.LEGACY.every(nm => S.db.objectStoreNames.contains(nm));
      const hasData = (await E.countOf(S.db, 'accounts')) > 0 || (legacy && (await E.countOf(S.db, 'snaps')) > 0);
      if (hasData) {
        main.innerHTML = `<div class="view"><div class="card"><h2>${$t`Mise à jour de tes données (${APP_VERSION})`}</h2><p class="faint">${$t`Statistiques et liens des conversations recalculés. Tes instantanés, ton activité, tes étiquettes et tes liens manuels sont conservés.`}</p><div id="mig"></div></div></div>`;
        const r = await runTask('migrate', {}, { phase: 'migrate', show: false });
        toast(r && r.error ? $t('Mise à jour impossible : ') + $x(r.error) : r && r.res && r.res.migrated ? $t`Données converties : ${n(r.res.msgs)} messages, ${n(r.res.acts)} interactions` : $t`Données mises à jour (${APP_VERSION})${r && r.res && r.res.cleaned ? ` · ${pl(r.res.cleaned, 'faux élément retiré', 'faux éléments retirés')}` : ''}`);
      } else await E.kvSet(S.db, 'schema', E.SCHEMA);
    }
    // Statistiques calculées par une version plus ancienne : recalcul local depuis les messages en base, sans réimport
    try {
      const stale = [];
      for (const a0 of await E.getAll(S.db, 'accounts')) if ((await E.countOf(S.db, 'convs', E.prefix(a0.u))) + (await E.countOf(S.db, 'act', E.prefix(a0.u))) && ((await E.kvGet(S.db, 'aggv|' + a0.u)) || 0) < E.AGG_V) stale.push(a0.u);
      if (stale.length) {
        main.innerHTML = `<div class="view"><div class="card"><h2>${$t`Nouvelles statistiques de messages`}</h2><p class="faint">${$t`Calcul sur ton téléphone des délais de réponse, relances, records et mots, à partir des messages déjà en base. Rien à réimporter.`}</p><div id="mig"></div></div></div>`;
        const r = await runTask('aggregate', { accs: stale }, { phase: 'final', show: false });
        toast(r && r.error ? $t('Calcul impossible : ') + $x(r.error) : $t('Statistiques de messages calculées'));
      }
    } catch (_) { /* l'appli reste utilisable avec les anciennes statistiques */ }
    // Modules de plateforme : statistiques calculées par une version plus ancienne → recalcul local, sans réimport
    try {
      const mods = [];
      for (const [id, m] of Object.entries(E.MODULES)) if (m.api && m.api.stale && (await m.api.stale(S.db))) mods.push(id);
      if (mods.length) {
        main.innerHTML = `<div class="view"><div class="card"><h2>${$t`Nouvelles statistiques`}</h2><p class="faint">${$t`Calcul sur ton téléphone, à partir des données déjà en base. Rien à réimporter.`}</p><div id="mig"></div></div></div>`;
        const r = await runTask('aggregate', { accs: [], mods }, { phase: 'final', show: false });
        toast(r && r.error ? $t('Calcul impossible : ') + $x(r.error) : $t('Statistiques mises à jour'));
      }
    } catch (_) { /* idem */ }
    await loadAll();
    S.booting = false;
    render();
    const shared = await takeShared();
    if (!shared.files.length) registerSW();
    if (platsWithData().length) keepStorage(true);
    // Premier lancement, base vide : le guide de démarrage, une seule fois
    const guideNow = async () => { try { if (!platsWithData().length && !S.lock && !(await E.kvGet(S.db, 'guideSeen'))) openGuide(); } catch (_) { /* sans guide */ } };
    // 5.1.2 : le sas d'entrée (vie privée, test du mode avion, limites des exports) passe avant, une fois par téléphone
    // Fichier reçu par partage : l'import remplace le guide. Une mise à jour en attente s'installera après, pour ne pas recharger la page au milieu
    const next = shared.files.length || shared.why !== null ? async () => { await importShared(shared); if (shared.files.length) registerSW(); } : guideNow;
    if (!(await sasSeen())) openSas(next); else await next();
  })();
})();
