/* Miroir — interface (V3 : lecteur fiable, rapport de lecture, liaison des conversations, historique, comparaison, bilan annuel, étiquettes, verrouillage, mode avancé ;
 * 5.0 : plusieurs plateformes. Instagram a son interface (ig-app.js, sortie d'ici en 5.7.1) ; chaque autre plateforme apporte son module moteur (yt-engine.js, snap-engine.js) et son interface
 * (yt-app.js, snap-app.js), branchés au lancement : sélecteur de plateforme en haut, 4 onglets en bas au vocabulaire de la plateforme active.
 * 5.1 : Snapchat. 5.2 : TikTok (tt-engine.js, tt-app.js), export JSON seulement. 5.2.2 : alerte de format, constats, partage et QR code (qr.js).
 * 5.2.3 : garde-fous contre les fichiers piégés, rapport de structure anonyme, parties manquantes, clins d'œil (eggs.js, secrets.js).
 * 5.3 : Facebook (fb-engine.js, fb-app.js) et Messenger (ms-engine.js, ms-app.js), lus ensemble ou séparément dans le ZIP de Meta.
 * 5.3.1 : thème clair ou automatique (theme.js, jetons de style.css), dépôt de fichiers sur ordinateur, nouveaux clins d'œil.
 * 5.4.0 : cartes « Bento », teinte par plateforme, pièces communes (kit.js), changement rapide de plateforme au glisser-relâcher.
 * 5.4.1 : images à partager en deux formats (cards.js), chasse aux secrets (secrets.js), aperçu avant restauration, archives abîmées dites en clair.
 * 5.5 : Netflix (nf-engine.js, nf-app.js), profils choisis avant l'import.
 * 5.7 : WhatsApp (wa-engine.js, wa-app.js), « Qui es-tu ? » avant l'import, discussions reçues par le partage d'Android (sw.js).
 * 5.8 : Discord (dc-engine.js, dc-app.js), archives décompressées choisies ou déposées en dossier.
 * 5.7.1 : registre des plateformes (plateformes.js) ; Instagram dans ig-app.js, appelé par IG. Reste ici ce qui sert à toutes : navigation, imports, Réglages,
 * guides, graphiques, anecdotes et leur petit miroir, verrouillage, lancement.) */
(() => {
  'use strict';
  const APP_VERSION = '5.8.0';
  // Modules de plateforme chargés par la page (moteur) : passés au moteur ici et au fil d'arrière-plan à chaque tâche
  const MODS = (typeof self !== 'undefined' && self.MIROIR_MODULES) || [];
  const E = engineMain(MODS);
  const THEME = self.miroirTheme || null; // thème : sans ce fichier, l'appli reste sombre
  // 5.7.1 : registre des plateformes (plateformes.js). Absent ou d'une autre version : la page démarre quand même, pour se réparer (versionMismatch)
  const PL = self.miroirPlateformes || { VERSION: '', LIST: [], ORDER: [], FORMATS: [], UI: [], of: () => null, map: () => ({}), title: () => '', names: () => 'plateformes.js' };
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
  // Parts, durées, mois et jours en clair
  const pct = (a, b) => (b ? Math.round((100 * a) / b) : 0);
  const ymdKey = ts => { const d = new Date(ts * 1000); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const DAYFU = LG.date({ weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const monthLabel = k => MF.format(new Date(k + '-15T12:00:00'));
  const dayLabel = k => DAYFU.format(new Date(k + 'T12:00:00'));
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
  // Interfaces des plateformes : Instagram, puis les modules (yt-app.js…), créées au lancement avec la boîte à outils commune. Toutes savent faire PL.UI
  const UIS = {};
  const IG = {}; // ce que l'interface d'Instagram met à disposition (ig-app.js), rempli au lancement
  // Plateformes qui ont des données sur ce téléphone, dans l'ordre d'affichage
  const platsWithData = () => PL.ORDER.filter(p => UIS[p] && UIS[p].hasData());
  // L'interface du module affiché. Instagram, le premier arrivé, est encore dessiné par les écrans communs (UIS.instagram, buildUIs) : pour lui, null
  const curUI = () => { const ui = UIS[S.plat]; return ui && !ui.native ? ui : null; };
  // Les lignes d'une plateforme pour le bilan annuel et son résumé (cards.js) : des nombres et des dates seulement
  const cardRowsOf = async (id, year) => (UIS[id] ? UIS[id].cardRows(year) : []), resumeOf = id => (UIS[id] && UIS[id].hasData() ? UIS[id].resume() : null);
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
      S.A[a.u] = { a, snaps: sn, relSnap, prevSnap, prevF, rels, convs, agg, people: (agg && agg.people) || dict(), imports: imports.filter(i => i.acc === a.u).sort(byDate), advs: await IG.advSet(a.u) };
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
  const PLAT_ICON = PL.map(p => p.icon), PLAT_NAME = PL.map(p => p.name);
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
    sh.body.innerHTML = `${avail.length > 1 ? `<p class="faint" id="tip-geste">${$t`<b>Plus rapide</b> : reste appuyé sur ce sélecteur ou sur l'onglet Accueil, glisse jusqu'à une plateforme, relâche.`}</p>` : `<p class="faint">${$t`Chaque plateforme a ses propres onglets. Tes données restent séparées et sur ce téléphone.`}</p>`}<div class="plist">${PL.ORDER.map(id => {
      const p = list.find(q => q.id === id);
      if (!p) return '';
      const has = avail.includes(id), on = S.plat === id;
      const sub = !p.ready ? $t`Arrive avec Miroir ${esc(p.soon || '')}` : UIS[id] ? UIS[id].summary() : $t('Module absent');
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
  const sensOf = id => (UIS[id] && UIS[id].sens) || {};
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
      items: () => { const av = platsWithData(); return PL.LIST.filter(p => av.includes(p.id)).map(p => ({ id: p.id, name: esc(p.name), icon: p.icon, on: p.id === S.plat })); },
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
    return ({ accueil: viewHome, relations: IG.viewRelations, activite: IG.viewActivity, anecdotes: viewAnecdotes })[S.view]();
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
    const T = IG.deepOf(sc);
    return [['nuit', { n: T.nightMe, tot: T.sent, quoi: $t('messages envoyés') }], ['ecrase', topConvData(sc)], ['serie', { n: T.streak ? T.streak.n : 0 }], ['rafale', { n: T.bestDay ? T.bestDay.n : 0, quoi: $t('messages') }],
      ['likes', { n: sumTotals(sc).like }], ['annonceurs', advData(sc)], ['fantomes', { n: IG.ghostItems(sc).length }]];
  }
  function viewHome() {
    if (!S.accounts.length) {
      main.innerHTML = nbspFr(`<div class="view welcome">
        <section class="wel-hero"><div class="wel-h"><h1>${$t`Tes données, lues sur ton téléphone.`}</h1>${MIRROR_SVG}</div>
          <p>${$t`Importe l'archive officielle d'une plateforme, telle que tu l'as reçue. Tout est analysé ici, rien ne sort de l'appareil.`}</p>
          <button class="btn pri full" data-act="pick">${ICON.upload}${$t`Importer mes archives`}</button></section>
        <h2 class="wel-t">${$t`Comment obtenir mon archive ?`}</h2>
        <div class="wel-p">${PL.ORDER.filter(id => UIS[id]).map(id => `<button class="tile p-${id}" data-how="${id}"><span class="pav">${PLAT_ICON[id]}</span><span class="l">${PLAT_NAME[id]}</span></button>`).join('')}</div>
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
          const nw = IG.catItems(x, 'nouveaux').length, gone = IG.catItems(x, 'partis').length;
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
      IG.loadHist(x.a.u).then(H => { if (H && g.isConnected) drawHist(g, H.cats.followers.curve, H.dates, $t('abonnés')); }).catch(() => drawLine(g, x.relSnap.stats.growth));
    }
  }
  function accTile(x) {
    const st = x.relSnap && x.relSnap.stats, L = [pl(x.G.size, 'abonnement', 'abonnements')];
    if (st) L.push(pl(st.mutual, 'mutuel', 'mutuels'), $t`${n(st.notBack)} sans retour`, $t`${n(st.fans)} que tu ne suis pas`);
    if (x.relSnap) L.push($t`au ${fday(x.relSnap.date)}`);
    return K.tile(`data-acc="${esc(x.a.u)}"`, `${esc($t(x.a.label) || $t('Compte'))}<span class="pii">@${esc(x.a.u)}</span>`, `${n(x.F.size)} <span class="faint">${word(x.F.size, 'abonné', 'abonnés')}</span>`, L.map(t => `<span class="one">${t}</span>`).join(''));
  }
  function circleCard() {
    const list = IG.scores().slice(0, 8);
    if (!list.length) return '';
    return `<div class="card"><h2>${$t`Ton cercle réel`}</h2><p class="faint">${$t`Les personnes avec qui tu interagis le plus, d'après tes messages, likes, commentaires et réactions.`}</p>
      <div class="plist">${moreList(list.map(s => `<button class="prow" data-u="${esc(s.u)}">${avatar(s.u)}<div class="main">${IG.nameT(s.u)}<div class="s">${IG.nameS(s.u)}${esc(IG.scoreLine(s))}</div><div class="bar-track"><i data-w="${s.score}"></i></div></div><span class="end num">${s.score}</span></button>`), 5)}</div>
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
    const ys = IG.yearsOf(sc);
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

  /* ================= Imports ================= */
  const MODE_TXT = LG.keep(() => ({ full: $t('depuis le début'), partial: $t('période partielle') }));
  const KIND_BADGE = LG.keep(() => ({ complet: [$t('Complet'), 'acc'], relations: [$t('Abonnés/suivis'), ''], activite: [$t('Activité seule'), ''], autre: [$t('Autre'), ''] }));
  const ICON_BACK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>';
  // Réglages : tout ce qui sert à entretenir l'appli, rangé à part des quatre onglets
  // Plateformes : celles qui ont des données, celles qu'on peut ajouter, celles qui arrivent
  // Une ligne par plateforme : ce qu'elle contient ; dépliée, ses imports, et de quoi recalculer ou effacer
  function platCard() {
    const list = E.platforms(), avail = platsWithData();
    return `<div class="card" id="plat-card"><h2>${$t`Plateformes`}</h2><p class="faint">${$t`Appuie sur une ligne pour voir ses imports, recalculer ou effacer.`}</p><div class="lns">${PL.ORDER.map(id => {
      const p = list.find(q => q.id === id);
      if (!p) return '';
      const has = avail.includes(id), sub = !p.ready ? $t`Arrive avec Miroir ${esc(p.soon || '')}` : UIS[id] ? UIS[id].summary(true) : $t('Module absent');
      const row = `<span class="pav">${PLAT_ICON[id] || ''}</span><span class="main"><span class="t">${esc(p.label)}</span><span class="s">${sub}</span></span>`;
      if (!has) return `<div class="ln pl p-${id}"><div class="lnh">${row}${p.ready ? `<button class="btn sm" data-act="pick">${$t`Importer`}</button>` : `<span class="badge">${$t`Bientôt`}</span>`}</div></div>`;
      let inner = '';
      try { inner = UIS[id].settingsHTML(); } catch (_) { /* module sans réglages */ }
      return `<details class="ln pl p-${id}" id="${PL.of(id).card}"><summary class="lnh">${row}</summary><div class="lnb">${inner}${S.plat === id ? '' : `<div class="actions"><button class="btn sm" data-plat-go="${id}">${$t`Afficher ${esc(p.label)}`}</button></div>`}</div></details>`;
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
  async function viewSettings() {
    const busy = S.busy, lb = S.lastBackup;
    const grp = (id, t) => `<h2 class="set-group" id="g-${id}">${t}</h2>`;
    let h = `<div class="view" id="settings"><button class="top-back" data-back>${ICON_BACK}${$t`Retour`}</button><h1 class="ttl">${$t`Réglages`}</h1>
      <div class="chips jump">${[['donnees', $t('Tes données')], ['protection', $t('Protection')], ['appli', $t('Appli')], ['outils', $t('Outils')]].map(([k, l]) => `<button class="chip" data-setgo="${k}">${l}</button>`).join('')}</div>`;
    h += grp('donnees', $t('Tes données')) + `<div class="card" id="import-card"><h2>${$t`Importer des archives`}</h2><p class="faint">${$t`Choisis le ZIP reçu, sans l'ouvrir : la plateforme est reconnue toute seule, et seules les nouveautés s'ajoutent.`}</p>
      <div class="drop-zone"><button class="btn pri" data-act="pick"${busy ? ' disabled' : ''}>${ICON.upload}${$t`Choisir les fichiers`}</button>
      <p>${$t`Plusieurs parties ? Sélectionne-les toutes d'un coup, ou plus tard : elles se complètent.`}</p>${CAN_FOLDER ? `<p>${$t`Archive déjà décompressée ?`} <button class="lnk" data-act="pick-folder"${busy ? ' disabled' : ''}>${$t`Choisir son dossier`}</button></p>` : ''}<p class="pc">${$t`Sur ordinateur, tu peux aussi les déposer n'importe où dans la page.`}</p></div>
      <div id="progress">${busy ? progressHTML(busy) : ''}</div>${!busy && S.lastImport ? resultsHTML(S.lastImport) : ''}
      <h3 class="sec">${$t`Quel fichier, pour quelle plateforme ?`}</h3><div class="lns">${PL.LIST.map(p => [p.id, PL.title($t, p), $t(p.file), $t(p.how)]).map(([id, l, s, d]) => `<details class="ln pl p-${id}"><summary class="lnh"><span class="pav">${PLAT_ICON[id]}</span><span class="main"><span class="t">${l}</span><span class="s">${s}</span></span></summary><div class="lnb"><p class="faint">${nbspFr(d)}</p><div class="actions"><button class="btn sm" data-how="${id}">${$t`Comment l'obtenir`}</button></div></div></details>`).join('')}</div></div>`;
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
    h += grp('outils', $t('Dépannage et outils')) + structureCard() + IG.dirCard() + advancedCard();
    if (S.ui.advanced) {
      for (const x of S.accounts.map(a => S.A[a.u])) h += await IG.techHTML(x);
      h += IG.toolsCard();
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
    if (S.ui.advanced) IG.fillTools();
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
  const shareTxt = () => $t`Miroir lit tes archives ${PL.names($t, $k(' et '))} directement sur ton téléphone. Rien n'est envoyé nulle part.`;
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
          worker.postMessage({ type: 'answer', id: d.id, value: await (d.q.kind === 'plan' ? askPlan(d.q.groups) : d.q.kind === 'parts' ? askParts(d.q.gaps) : d.q.kind === 'format' ? formatAlert(d.q) : d.q.kind === 'restore' ? askRestore(d.q) : d.q.kind === 'profils' ? askProfiles(d.q) : askOf(d.q.kind) ? askOf(d.q.kind)(d.q) : askAccount(d.q)) });
        } else if (d.type === 'done') { await end(); resolve({ res: d.res }); }
        else if (d.type === 'error') { await end(); resolve({ error: d.message, guard: d.guard }); }
      };
      worker.onerror = async e => { e.preventDefault(); await end(); resolve({ error: e.message || $t('Erreur inattendue (mémoire insuffisante ?)') }); };
      worker.postMessage(Object.assign({ type }, payload));
    });
  }
  // Une question propre à une plateforme (« Qui es-tu ? » de WhatsApp) : c'est son interface qui la pose (asks, plateformes.js)
  const askOf = kind => { const p = PL.LIST.find(x => x.asks && x.asks[kind] && UIS[x.id]); return p && UIS[p.id][p.asks[kind]]; };
  /* ---------- Archive au mauvais format (5.2.2) ----------
   * Une alerte plein écran, avant toute écriture : ce qui bloque, pourquoi, et comment redemander l'archive en JSON. */
  function formatAlert(q) {
    return new Promise(resolve => {
      const files = q.files || [], rest = q.rest || [], ids = PL.FORMATS;
      const known = [...new Set(files.map(f => f.plat).filter(p => ids.includes(p)))], tabs = files.some(f => !ids.includes(f.plat)) ? ids : known;
      const fmts = [...new Set(files.map(f => (f.fmt === 'txt' ? 'TXT' : 'HTML')))], fmt = fmts.join($t(' et ')), many = files.length > 1;
      let cur = known[0] || tabs[0], go = false;
      const sh = sheet($t('Import arrêté'));
      sh.el.classList.add('fmt-alert'); sh.el.setAttribute('role', 'alertdialog');
      sh.onClose = () => resolve(go);
      const why = [fmts.includes('HTML') ? $t('Le HTML est une page web : fait pour être affiché dans un navigateur, pas pour être analysé de façon fiable.') : '', fmts.includes('TXT') ? $t('Le TXT est un texte brut : fait pour être lu à l\'écran, pas pour être analysé de façon fiable.') : '', $t('Le JSON contient les mêmes informations, rangées pour qu\'une appli les lise sans se tromper.')].filter(Boolean).join(' ');
      const draw = () => {
        const g = PL.of(cur).format;
        sh.body.innerHTML = `<div class="g-mascot">${mascot('surpris')}</div>
          <h1 class="fmt-h" tabindex="-1">${$t`${many ? $t('Ces fichiers sont') : $t('Cette archive est')} au format ${fmt}. Il faut du JSON.`}</h1>
          <p class="fmt-files pii">${files.slice(0, 3).map(f => esc(f.name)).join('<br>')}${files.length > 3 ? `<br>${$t`et ${pl(files.length - 3, 'autre', 'autres')}`}` : ''}</p>
          <p class="fmt-ok">${$t`<b>Rien n'a été importé, rien n'est abîmé.</b> C'est une erreur très courante : ce format est souvent coché d'avance.`}</p>
          <h2>${$t`Pourquoi ça bloque`}</h2><p>${why}</p>
          <h2>${tabs.length > 1 ? $t('Redemander l\'archive en JSON') : $t`Redemander l'archive en JSON à ${PLAT_NAME[cur]}`}</h2>
          ${tabs.length > 1 ? `<div class="chips fmt-tabs">${tabs.map(t => `<button class="chip${t === cur ? ' on' : ''}" data-fmt="${t}" aria-pressed="${t === cur}">${PLAT_NAME[t]}</button>`).join('')}</div>` : ''}
          <ol class="g-steps">${g.steps.map(s => `<li>${$t(s)}</li>`).join('')}</ol>
          ${g.note ? `<p class="faint">${$t(g.note)}</p>` : ''}
          ${g.url ? `<a class="btn full" href="${g.url}" target="_blank" rel="noopener noreferrer">${$t(g.link)}</a>` : ''}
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
    // Un dossier déposé (5.8.0) : ses entrées doivent être prises tout de suite, elles disparaissent après la première attente
    const files = [...e.dataTransfer.files], IN = [...(e.dataTransfer.items || [])].map(i => i.webkitGetAsEntry && i.webkitGetAsEntry()).filter(Boolean);
    if (IN.some(x => x.isDirectory)) {
      if (structSh) return toast($t("C'est un dossier : dépose plutôt le ZIP reçu, sans l'ouvrir."), 4500);
      const D = await openFolder(IN);
      if (!D) return toast($t('Ce dossier contient trop de fichiers, ou n\'est pas lisible. Choisis celui de l\'archive, pas celui qui le contient.'), 6000);
      if (await importReady()) startImport(D.files, D.paths);
      return;
    }
    if (!files.length) return;
    if (structSh) return makeStructure(files);
    if (files.length === 1 && /\.miroir$/i.test(files[0].name)) return doRestore(files[0]); // demande confirmation avant de remplacer quoi que ce soit
    if (await importReady()) startImport(files);
  });
  /* ---------- Dossier décompressé (5.8.0) ----------
   * Choisi depuis les Réglages ou déposé dans la page : le navigateur en donne les fichiers un par un, avec leur chemin. Le moteur les réunit en une archive. */
  const CAN_FOLDER = 'webkitdirectory' in document.createElement('input'), MAX_FILES = 60000;
  async function openFolder(entries) {
    const files = [], paths = [];
    const walk = async x => {
      if (files.length > MAX_FILES) throw new Error('trop');
      if (x.isFile) { const f = await new Promise((ok, no) => x.file(ok, no)); files.push(f); paths.push(x.fullPath.replace(/^\//, '')); return; }
      const rd = x.createReader();
      for (;;) { const L = await new Promise((ok, no) => rd.readEntries(ok, no)); if (!L.length) break; await Promise.all(L.map(walk)); } // par paquets de cent, au plus
    };
    try { for (const x of entries) await walk(x); return files.length ? { files, paths } : null; } catch (_) { return null; }
  }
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
  // paths : le chemin de chaque fichier, quand ils viennent d'un dossier
  async function startImport(files, paths) {
    if (!files.length) return;
    S.lastImport = null;
    const r = await runTask('import', { files, paths });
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
    const T = IG.deepOf(sc), d = { deep: T }, src = (d.src = {});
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
    const convName = c => { const s = IG.convNameOf(c); return /^(utilisateur instagram|instagram user)$/i.test(s) ? $t('un compte supprimé') : s; };
    const nm = o => { const c = o && o.c ? IG.convOf(o.a, o.c) : null; return c ? convName(c) : ''; };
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
    const ck = IG.clockArr(sc, 'all'), pi = ck.indexOf(Math.max(...ck));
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
    if (tl0) { d.topLike = [IG.displayName(tl0[0]) || '@' + tl0[0], tl0[1]]; src.fan = { person: tl0[0] }; }
    d.ghosts = IG.ghostItems(sc).length;
    const lost = IG.lostItems(sc)[0];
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
    if (old) { d.oldest = { name: IG.displayName(old.u) || '@' + old.u, ts: old.ts }; src.ancien = { person: old.u }; }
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
    if (s0.ctx) return IG.contextSheet(...s0.ctx);
    if (s0.day) return IG.daySheet(s0.day[0], s0.day[1], s0.day[2] || null);
    if (s0.person) return IG.openPerson(s0.person);
    if (s0.conv) return IG.openConv(s0.conv[0], s0.conv[1]);
    if (s0.ghosts) { const G = IG.ghostItems(scope()); return IG.userListSheet($t('Abonnements fantômes'), G, g => `${$t`Suivi depuis le ${fd(g.ts)}`}${g.back ? $t(' · te suit') : ''}`); }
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
    IG.runSearch(q);
  }
  const nextFact = () => K.nextFact(S.an, FACT);
  // Ce jour-là : le même jour, les années précédentes ; ‹ › pour changer de jour
  const otdHTML = () => K.otdHTML({ off: S.an.off, items: S.an.items, dated: true, attr: 'data-otd', intro: $t('Ce qui s\'est passé à cette date les années précédentes : nouveaux abonnés, tes publications, ton profil, tes records et tes conversations.'), rows: otdRows });
  function otdRows(list) {
    const rows = [], tagOf = acc => (multi() ? ` · ${esc(accLabel(acc))}` : '');
    const who = u => `<span class="pii">${esc(IG.displayName(u) || '@' + u)}</span>`;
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
    const cn = it => { const c = it.c && IG.convOf(it.acc, it.c); return c ? `<span class="pii">${esc(IG.convName(c))}</span>` : ''; };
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
    { mood: 'content', h: $t('Bienvenue dans Miroir'), body: () => `<p>${$t`Miroir analyse tes archives ${PL.names($t, $k(' et '), { long: true })} <b>directement sur ce téléphone</b>.`}</p>
      <ul class="g-list"><li>${$t`Pas de serveur, pas de compte, pas de mot de passe.`}</li><li>${$t`Aucune connexion réseau : rien ne quitte l'appareil.`}</li><li>${$t`Tes données restent dans le navigateur, effaçables à tout moment depuis les Réglages.`}</li></ul>
      <p class="g-q">${$t`Quelle archive veux-tu importer ?`}</p><div class="g-plats" role="radiogroup" aria-label="${$t`Plateforme`}">${PL.LIST.filter(p => UIS[p.id]).map(p => [p.id, PL.title($t, p), $t(p.start)]).map(([id, l, d]) => `<button role="radio" aria-checked="${guidePlat === id}" class="p-${id}${guidePlat === id ? ' on' : ''}" data-guide-plat="${id}"><span class="pav">${PLAT_ICON[id]}</span><span><b>${l}</b><span class="faint">${d}</span></span></button>`).join('')}${E.platforms().filter(p => !p.ready && !UIS[p.id]).map(p => `<button role="radio" aria-checked="false" disabled><span class="pav">${PLAT_ICON[p.id] || ''}</span><span><b>${esc(p.label)}</b><span class="faint">${$t`arrive avec Miroir ${esc(p.soon || '')}`}</span></span></button>`).join('')}</div>` },
    { mood: 'pensif', h: $t('Demande ton archive à Instagram'), body: () => `<ol class="g-steps"><li>${$t`Ouvre l'<b>Espace Comptes</b> de Meta : bouton ci-dessous, ou Instagram › Paramètres › Espace Comptes.`}</li>
      <li>${$t`<b>Vos informations et autorisations</b> › <b>Exporter vos informations</b> › <b>Créer une exportation</b>.`}</li><li>${$t`Choisis ton profil Instagram, puis <b>Exporter sur mon appareil</b>.`}</li></ol>
      <a class="btn full" data-guide-meta href="${PL.of('instagram').format.url}" target="_blank" rel="noopener noreferrer">${$t`Ouvrir la page d'export de Meta`}</a><p class="faint">${$t`Elle s'ouvre dans ton navigateur, sur le site de Meta. Miroir n'y a pas accès.`}</p>` },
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
      <a class="btn full" data-guide-meta href="${PL.of('facebook').format.url}" target="_blank" rel="noopener noreferrer">${$t`Ouvrir la page d'export de Meta`}</a><p class="faint">${$t`Elle s'ouvre dans ton navigateur, sur le site de Meta. Miroir n'y a pas accès.`}</p>` },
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
  const guideSteps = () => [GUIDE[0], ...(UIS[guidePlat] && UIS[guidePlat].guide ? UIS[guidePlat].guide : GUIDE.slice(1))];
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
    else if (curUI()) guidePlat = S.plat;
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
      <p>${$t`Miroir lit tes archives ${PL.names($t, $k(' et '))} sur ce téléphone. Trois choses à savoir.`}</p></header>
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

  /* ================= Événements ================= */
  let searchT = 0;
  function emptyView(text) { main.innerHTML = `<div class="view empty"><p>${esc(text)}</p><p><button class="btn pri" data-act="pick">${ICON.upload}${$t`Importer`}</button></p></div>`; }
  function refreshBehind() {
    render();
    for (const s of sheets) if (s.refresh && !s.closed) s.refresh();
  }
  document.addEventListener('click', async e => {
    if (IG.swiped() && e.target.closest('.vrow')) return;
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
    if (row && S.vl && row._i >= 0) return IG.openPerson(S.vl.items[row._i].u);
    const cat = t.closest('[data-cat]');
    if (cat) { S.rel.cat = cat.dataset.cat; S.rel.q = ''; S.rel.tag = 'all'; return go('relations'); }
    const rc = t.closest('[data-rcat]');
    if (rc) { S.rel.cat = rc.dataset.rcat; $$('#rcats .chip').forEach(c => c.classList.toggle('on', c === rc)); main.scrollTop = 0; return IG.refreshList(); }
    const rt = t.closest('[data-rtag]');
    if (rt) { S.rel.tag = rt.dataset.rtag; $$('[data-rtag]').forEach(c => c.classList.toggle('on', c === rt)); return IG.refreshList(); }
    const at = t.closest('[data-atab]');
    if (at) { S.act.tab = at.dataset.atab; main.scrollTop = 0; return IG.viewActivity(); }
    const ak = t.closest('[data-akind]');
    if (ak) { S.act.kind = ak.dataset.akind; const y = main.scrollTop; IG.viewActivity(); main.scrollTop = y; return; }
    const aw = t.closest('[data-aw]');
    if (aw) { S.act.words = aw.dataset.aw; const y = main.scrollTop; IG.viewActivity(); main.scrollTop = y; return; }
    const ae = t.closest('[data-ae]');
    if (ae) { S.act.emo = ae.dataset.ae; const y = main.scrollTop; IG.viewActivity(); main.scrollTop = y; return; }
    const wd = t.closest('[data-word]');
    if (wd) { const mq = $('#mq'); if (mq) { mq.value = wd.dataset.word; mq.scrollIntoView({ block: 'center' }); IG.runSearch(wd.dataset.word); } return; }
    const hi = t.closest('.heat i');
    if (hi) {
      const i = +hi.dataset.hi, heat = hi.closest('.heat'), cap = heat.parentElement.querySelector('.heat-cap');
      $$('.heat i.sel', heat).forEach(z => z.classList.remove('sel'));
      hi.classList.add('sel');
      if (cap) cap.textContent = $t`${DAYS[Math.floor(i / 24)]} entre ${i % 24} h et ${(i % 24) + 1} h : ${n(+hi.dataset.v)} ${heat.dataset.unit}.`;
      return;
    }
    const ctx = t.closest('[data-ctx]');
    if (ctx) { const [a1, c1, ts1, o1] = ctx.dataset.ctx.split('|'); return IG.contextSheet(a1, c1, +ts1, +o1, ctx.closest('#mres') ? S.act.plan : null); }
    const smd = t.closest('[data-smode]');
    if (smd) { S.ui.smode = smd.dataset.smode; $$('[data-smode]').forEach(z => z.classList.toggle('on', z === smd)); await E.kvSet(S.db, 'ui', S.ui); return IG.runSearch(S.act.q); }
    const sfz = t.closest('[data-sfuzzy]');
    if (sfz) { S.ui.fuzzy = !S.ui.fuzzy; sfz.classList.toggle('on', S.ui.fuzzy); sfz.setAttribute('aria-pressed', String(S.ui.fuzzy)); await E.kvSet(S.db, 'ui', S.ui); return IG.runSearch(S.act.q); }
    const sw2 = t.closest('[data-swho]');
    if (sw2) { S.act.swho = sw2.dataset.swho; $$('[data-swho]').forEach(z => z.classList.toggle('on', z === sw2)); return IG.runSearch(S.act.q); }
    const dy = t.closest('[data-day]:not(section)');
    if (dy) { const [a1, d1, c1] = dy.dataset.day.split('|'); return IG.daySheet(a1, d1, c1 || null); }
    const how = t.closest('[data-how]'), sg = t.closest('[data-setgo]');
    if (how) return openGuide(how.dataset.how);
    if (sg) { const g = $('#g-' + sg.dataset.setgo); if (g) g.scrollIntoView({ block: 'start' }); return; }
    const fs = t.closest('[data-fsrc]');
    if (fs) return factSource();
    const od = t.closest('[data-otd]');
    if (od && S.an) { const v = +od.dataset.otd; S.an.off = v === 0 ? 0 : S.an.off + v; const card = $('#otd'); if (card) card.innerHTML = otdHTML(); return; }
    const ck = t.closest('[data-clock]');
    if (ck) { S.act.clock = ck.dataset.clock; const card = $('#clock-card'); if (card) { card.outerHTML = IG.clockCard(scope(), S.act.clock); placeHourLabels(main); } return; }
    const hit = t.closest('[data-oc]');
    if (hit) return IG.openConv(hit.dataset.oc, hit.dataset.c, hit.dataset.ts ? [+hit.dataset.ts, +hit.dataset.o] : null);
    const pu = t.closest('[data-u]:not([data-act])');
    if (pu && !pu.closest('[data-pick]')) return IG.openPerson(pu.dataset.u);
    const sk = t.closest('[data-skel]');
    if (sk) return IG.skelSheet(sk.dataset.acc, sk.dataset.imp, sk.dataset.skel);
    const raw = t.closest('[data-raw]');
    if (raw) return IG.rawSheet(raw.dataset.acc, raw.dataset.raw);
    const evf = t.closest('[data-evf]');
    if (evf) return IG.evSheet(evf.dataset.acc, evf.dataset.evf);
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
      const row = plab.closest('[data-labu]'), u = row.dataset.labu, d = IG.labelDef(plab.dataset.plab);
      const on = await IG.toggleLabel(u, d.id);
      row.outerHTML = IG.labRowHTML(u);
      toast(on ? $t`@${u} : « ${d.name} »` : $t`« ${d.name} » retirée`);
      if (S.view === 'relations') { if (S.rel.tag.startsWith('lab:')) IG.refreshList(); else IG.drawRows(true); }
      return;
    }
    const act = t.closest('[data-act]');
    if (!act) return;
    const a = act.dataset.act;
    if (a === 'newlab') {
      const row = act.closest('[data-labu]');
      const id = await IG.createLabel();
      if (id && row) { await IG.toggleLabel(row.dataset.labu, id); row.outerHTML = IG.labRowHTML(row.dataset.labu); toast($t('Étiquette créée et posée')); }
      if (S.view === 'relations') IG.viewRelations();
      return;
    }
    if (a === 'pick') { if (await importReady()) pickFile('#file'); return; }
    if (a === 'pick-folder') { if (await importReady()) pickFile('#folder'); return; }
    if (a === 'sort') { const k = Object.keys(IG.SORTS); S.rel.sort = k[(k.indexOf(S.rel.sort) + 1) % k.length]; $('#rsort').textContent = IG.SORTS[S.rel.sort]; return IG.refreshList(); }
    if (a === 'copy') { if (S.vl) copyText(S.vl.items.map(i => '@' + i.u).join('\n'), $t`Liste de ${pl(S.vl.items.length, 'pseudo', 'pseudos')}`); return; }
    if (a === 'threads') return IG.threadsSheet(act.dataset.acc);
    if (a === 'hist') return IG.histSheet(act.dataset.acc || (S.sel !== 'all' ? S.sel : null));
    if (a === 'compare') return IG.compareSheet();
    if (a === 'cmplist') return IG.cmpList(act.dataset.k);
    if (a === 'triage') return IG.triageSheet(act.dataset.acc);
    if (a === 'report') return IG.reportSheet(act.dataset.acc, act.dataset.imp);
    if (a === 'copy-report') { const x = S.A[act.dataset.acc], imp = x.imports.find(i => i.id === act.dataset.imp); return copyText(IG.reportText(x, imp, await IG.liveInv(x.a.u, imp, await IG.invOf(imp.id))), $t('Rapport'), true); }
    if (a === 'copy-skel') { const sh = sheets[sheets.length - 1]; if (sh && sh.copyText) copyText(sh.copyText, $t('Structure')); return; }
    if (a === 'dir-pick') return pickFile('#dir-file');
    if (a === 'adv') return IG.advSheet(act.dataset.acc);
    if (a === 'batch') return IG.batchSheet(act.dataset.acc);
    if (a === 'dir-del') {
      const ok = await dialog({ title: $t("Supprimer l'annuaire ?"), text: $t("Il est effacé de ce téléphone. Tes liens déjà confirmés restent ; les suggestions qui reposaient sur lui disparaissent."), buttons: [{ label: $t('Supprimer'), value: true, cls: 'danger' }, { label: $t('Annuler'), value: false }] });
      if (!ok) return;
      const t2 = S.db.transaction('dir', 'readwrite'); t2.objectStore('dir').clear(); await E.txDone(t2);
      await loadDir(); await IG.relink(); toast($t('Annuaire supprimé')); return render();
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
    if (a === 'diag') return copyText(await IG.diagText(), $t('Diagnostic'), true);
    if (a === 'bilan') return IG.bilanSheet(act.dataset.year ? +act.dataset.year : null);
    if (a === 'bilan-img') return CARDS.openYear(act.dataset.year ? +act.dataset.year : null);
    if (a === 'resume-img') return CARDS.openResume();
    if (a === 'labels') return IG.labelsSheet();
    if (a === 'ghosts') { const G = IG.ghostItems(scope()); return IG.userListSheet($t('Abonnements fantômes'), G, g => `${$t`Suivi depuis le ${fd(g.ts)}`}${g.back ? $t(' · te suit') : ''}`); }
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
      const next = await IG.setTag(sh.tagAccs, sh.u, act.dataset.tag);
      $$('.tagbtn', sh.el).forEach(b => b.classList.toggle('on', b.dataset.tag === next));
      toast(next ? (next === 'drop' ? $t('Marqué à désabonner') : $t('Marqué à garder')) : $t('Étiquette retirée'));
      if (S.view === 'relations') IG.drawRows(true);
      return;
    }
    if (a === 'openconv') return IG.openConv(act.dataset.acc, act.dataset.c);
    if (a === 'linkthread') return IG.pickThread(act.dataset.acc, act.dataset.u, refreshBehind);
    if (a === 'unlink') { if (act.dataset.u) await IG.excludeLink(act.dataset.acc, act.dataset.c, act.dataset.u); else await IG.saveLink(act.dataset.acc, act.dataset.c, ''); toast($t('Noté : ce n\'est pas cette personne')); return refreshBehind(); }
    if (a === 'confirm') { await IG.saveLink(act.dataset.acc, act.dataset.c, act.dataset.u); toast($t('Lien confirmé')); return refreshBehind(); }
  });
  main.addEventListener('change', async e => {
    if (e.target.matches('[data-sf]')) { S.act[e.target.dataset.sf] = e.target.value; if (e.target.dataset.sf === 'sconv') e.target.classList.toggle('pii', !!e.target.value); return IG.runSearch(S.act.q); }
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
    if (e.target.id === 'rq') { S.rel.q = e.target.value; IG.refreshList(); }
    if (e.target.id === 'mq') { clearTimeout(searchT); const v = e.target.value; searchT = setTimeout(() => IG.runSearch(v), 250); }
    if (e.target.id === 'cq') IG.drawConvList(e.target.value);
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
    IG.openSearch();
  });
  $('#file').addEventListener('change', e => { const f = [...e.target.files]; e.target.value = ''; startImport(f); });
  $('#folder').addEventListener('change', e => { const f = [...e.target.files], p = f.map(x => x.webkitRelativePath || ''); e.target.value = ''; startImport(f, p); });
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
    await IG.relink();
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
    const modsOk = () => PL.VERSION === APP_VERSION && typeof instagramUI === 'function' && instagramUI.VERSION === APP_VERSION && typeof miroirKit === 'function' && miroirKit.VERSION === APP_VERSION && typeof miroirGeste === 'function' && miroirGeste.VERSION === APP_VERSION && typeof miroirCards === 'function' && miroirCards.VERSION === APP_VERSION && (typeof miroirSecrets !== 'function' || miroirSecrets.VERSION === APP_VERSION) && typeof E.platforms === 'function' && E.platforms().every(p => !p.ready || p.VERSION === APP_VERSION)
      && Object.values(self.MIROIR_UI || {}).every(f => f.VERSION === APP_VERSION) && typeof miroirLecture === 'function' && miroirLecture.VERSION === APP_VERSION && MODS.filter(f => f !== miroirLecture).length === Object.keys(self.MIROIR_UI || {}).length;
    if (E.VERSION === APP_VERSION && modsOk()) return false;
    let tried = false;
    try { tried = sessionStorage.getItem('miroir-fix') === APP_VERSION; sessionStorage.setItem('miroir-fix', APP_VERSION); } catch (_) { /* ignoré */ }
    const what = E.VERSION !== APP_VERSION ? $t`L'interface (${esc(APP_VERSION)}) et le moteur (${esc(E.VERSION || 'ancien')}) ne viennent pas de la même version.` : $t`Un module de plateforme (${PL.names($t, $k(' ou '), { but: 'instagram' })}) ne vient pas de la même version que l'appli, ou manque.`;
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
      LG, LX, $t, $x, $k, word, mascot, markHide, nbspFr, PL, PLAT_ICON, PLAT_NAME, backupReminder, homeQuip, quipP, moreList, runTask, loadAll, render, refreshBehind, go, pickFile, fmtDur, pct,
      monthLabel, dayLabel, emoShow, sheets: () => sheets,
      vibrate, badLines, me: ownSelf, metaGuide, uiOf: id => UIS[id] || null, // 5.3 : guide commun à Facebook et Messenger, et passage d'une fiche à l'autre
    };
    U.K = K = miroirKit(U);
    Object.assign(U, { CARD_SITE, saveImage, platsWithData, cardRowsOf, resumeOf, accLabel });
    CARDS = miroirCards(U);
    U.shareTiles = CARDS.tiles; U.shareFact = CARDS.shareFact;
    if (typeof miroirSecrets === 'function' && typeof miroirEggs === 'function') { SEC = miroirSecrets(U); U.tour = SEC.tour; }
    Object.assign(IG, instagramUI({ ...U, COL, bilanCard, derive, dice, dict, drawHist, drawMulti, emptyView, ht, igLink, igUrl, lg2, linkOf, multi, num, ovlHTML, ownNames, scope, sumTotals, topConvData }));
    // Instagram répond aux mêmes questions que les modules (PL.UI)
    UIS.instagram = {
      id: 'instagram', native: true, sens: SENS_IG, load: async () => {}, click: () => false, hasData: () => S.accounts.length > 0, openSearch: IG.openSearch, resume: IG.igResume, cardRows: IG.igRows,
      summary: set => (!S.accounts.length ? $t('Pas encore importé') : set ? pl(S.accounts.length, 'compte importé', 'comptes importés') : pl(S.accounts.length, 'compte', 'comptes')), settingsHTML: () => S.accounts.map(igAccount).join(''),
    };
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
