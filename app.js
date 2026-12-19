/* Miroir — interface (V1 : accueil, relations, fiche personne, données, imports) */
(() => {
  'use strict';
  const APP_VERSION = '1.0.0';
  const E = engineMain();

  /* ================= Outils ================= */
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const NF = new Intl.NumberFormat('fr-FR');
  const n = x => NF.format(x || 0);
  const DF = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' });
  const MF = new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric' });
  const fd = ts => (ts ? DF.format(new Date(ts * 1000)) : 'date inconnue');
  const fday = s => (s ? DF.format(new Date(s + 'T12:00:00')) : '—');
  const pl = (k, one, many) => n(k) + ' ' + (k > 1 ? many : one);
  function size(b) {
    const u = ['o', 'Ko', 'Mo', 'Go', 'To'];
    let i = 0;
    while (b >= 1000 && i < 4) { b /= 1000; i++; }
    return (i ? b.toLocaleString('fr-FR', { maximumFractionDigits: b < 10 ? 1 : 0 }) : Math.round(b)) + ' ' + u[i];
  }
  function hue(s) { let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return Math.abs(h) % 12; }
  const initials = u => (u.replace(/[^a-z0-9]/gi, '').slice(0, 2) || '?').toUpperCase();
  const avatar = (u, lg) => `<span class="av h${hue(u)}${lg ? ' lg' : ''}" aria-hidden="true">${esc(initials(u))}</span>`;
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
  const applyWidths = root => $$('[data-w]', root).forEach(e => { e.style.width = Math.max(0, Math.min(100, +e.dataset.w)) + '%'; });
  const vibrate = ms => { try { navigator.vibrate && navigator.vibrate(ms); } catch (_) { /* ignoré */ } };
  const ICON = {
    close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg>',
    search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',
    trash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>',
    ext: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/></svg>',
    copy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/></svg>',
    sort: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 4v16M3 16l4 4 4-4M17 20V4M13 8l4-4 4 4"/></svg>',
    upload: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 15V3m0 0L7.5 7.5M12 3l4.5 4.5"/><path d="M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3"/></svg>',
  };

  /* ================= État ================= */
  const S = {
    db: null, accounts: [], A: {}, sel: null, view: 'accueil',
    rel: { cat: 'notBack', sort: 'recent', q: '', tag: 'all' },
    links: new Map(), tags: new Map(), inv: {}, importing: null, lastImport: null,
    installEvt: null, waiting: null, updating: false, scoreCache: null,
  };
  const main = $('#main');

  async function loadAll() {
    const db = S.db;
    S.accounts = (await E.getAll(db, 'accounts')).sort((a, b) => (a.priv === b.priv ? a.u.localeCompare(b.u) : a.priv ? 1 : -1));
    const snaps = (await E.getAll(db, 'snaps')).filter(s => s.complete);
    S.links = new Map((await E.getAll(db, 'links')).map(l => [l.k, l.u]));
    S.tags = new Map((await E.getAll(db, 'tags')).map(t => [t.k, t.tag]));
    S.A = {};
    const byDate = (a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : b.at - a.at);
    for (const a of S.accounts) {
      const list = snaps.filter(s => s.acc === a.u).sort(byDate);
      const relSnaps = list.filter(s => s.stats && s.stats.hasRels);
      const relSnap = relSnaps[0] || null, prevRel = relSnaps[1] || null;
      const fullSnap = list.find(s => s.full) || null;
      const rels = {};
      if (relSnap) for (const r of await E.getAll(db, 'rels', E.snapRange(relSnap.id))) (rels[r.c] || (rels[r.c] = new Map())).set(r.u, r.ts);
      let prevF = null;
      if (prevRel) {
        prevF = new Map();
        for (const r of await E.getAll(db, 'rels', IDBKeyRange.bound([prevRel.id, 'followers'], [prevRel.id, 'followers', []]))) prevF.set(r.u, r.ts);
      }
      const threads = fullSnap ? await E.getAll(db, 'threads', E.snapRange(fullSnap.id)) : [];
      S.A[a.u] = { a, snaps: list, relSnap, prevRel, prevF, fullSnap, rels, threads, people: (fullSnap && fullSnap.people) || {} };
      derive(S.A[a.u]);
    }
    if (!S.accounts.length) S.sel = null;
    else if (S.sel !== 'all' && !S.A[S.sel]) S.sel = S.accounts.length > 1 ? 'all' : S.accounts[0].u;
    S.scoreCache = null;
  }

  function linkOf(acc, th) {
    const k = acc + '|' + th.t;
    if (S.links.has(k)) { const u = S.links.get(k); return { u: u || null, conf: u ? 'manuel' : 'aucun' }; }
    return th.au ? { u: th.au, conf: th.conf } : { u: null, conf: null };
  }
  function derive(x) {
    x.F = x.rels.followers || new Map();
    x.G = x.rels.following || new Map();
    x.byUser = new Map();
    for (const th of x.threads) {
      const l = linkOf(x.a.u, th);
      th._u = l.u; th._conf = l.conf;
      if (l.u && !th.group) { if (!x.byUser.has(l.u)) x.byUser.set(l.u, []); x.byUser.get(l.u).push(th); }
    }
  }
  const scope = () => (S.sel === 'all' ? S.accounts.map(a => S.A[a.u]) : S.sel ? [S.A[S.sel]] : []);
  const accLabel = acc => { const a = S.A[acc] && S.A[acc].a; return a ? (a.label || '@' + a.u) : '@' + acc; };
  const ownNames = () => new Set(S.accounts.map(a => a.u));

  /* ================= Catégories de relations ================= */
  const CATS = [
    ['notBack', 'Pas en retour', 'Tu le suis depuis'],
    ['fans', 'Tu ne les suis pas', 'Te suit depuis'],
    ['mutual', 'Mutuels', 'Mutuel · te suit depuis'],
    ['followers', 'Abonnés', 'Te suit depuis'],
    ['following', 'Abonnements', 'Suivi depuis'],
    ['nouveaux', 'Nouveaux', 'Abonné depuis'],
    ['partis', 'Partis', 'Te suivait depuis'],
    ['req_sent', 'Demandes envoyées', 'Demande envoyée le'],
    ['req_received', 'Demandes reçues', 'Demande reçue le'],
    ['close', 'Amis proches', 'Ami proche depuis'],
    ['hide_story', 'Stories masquées', 'Stories masquées depuis'],
    ['restricted', 'Restreints', 'Restreint le'],
    ['blocked', 'Bloqués', 'Bloqué le'],
    ['unfollowed', 'Désabonnés récemment', 'Désabonné le'],
  ];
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
  function scores() {
    const key = S.sel + '|' + S.links.size;
    if (S.scoreCache && S.scoreCache.key === key) return S.scoreCache.list;
    const M = new Map(), own = ownNames();
    const get = u => { let s = M.get(u); if (!s) { s = { u, like: 0, comment: 0, story: 0, saved: 0, view: 0, msgs: 0, last: 0, mutual: false }; M.set(u, s); } return s; };
    for (const x of scope()) {
      for (const [u, p] of Object.entries(x.people)) {
        if (own.has(u)) continue;
        const s = get(u);
        s.like += p.like + p.like_c; s.comment += p.comment; s.story += p.story + p.story_like; s.saved += p.saved; s.view += p.view;
        if (p.last > s.last) s.last = p.last;
      }
      for (const [u, ths] of x.byUser) {
        if (own.has(u)) continue;
        const s = get(u);
        for (const th of ths) { s.msgs += th.n; if (th.last > s.last) s.last = th.last; }
      }
      for (const s of M.values()) if (x.F.has(s.u) && x.G.has(s.u)) s.mutual = true;
    }
    const now = Date.now() / 1000;
    const list = [];
    for (const s of M.values()) {
      const raw = 10 * lg2(s.like) + 16 * lg2(s.comment) + 12 * lg2(s.story) + 5 * lg2(s.saved) + 3 * lg2(s.view) + 18 * lg2(s.msgs) + (s.mutual ? 4 : 0);
      const age = s.last ? (now - s.last) / 86400 : null;
      const f = age == null ? 0.6 : age <= 183 ? 1 : age <= 365 ? 0.85 : age <= 730 ? 0.65 : 0.45;
      s.raw = raw * f;
      if (s.raw > 0) list.push(s);
    }
    const max = Math.max(1, ...list.map(s => s.raw));
    for (const s of list) s.score = Math.round((100 * s.raw) / max);
    list.sort((a, b) => b.raw - a.raw);
    S.scoreCache = { key, list };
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
    if (S.accounts.length < 1) { sw.classList.add('hidden'); return; }
    sw.classList.remove('hidden');
    const opts = S.accounts.map(a => [a.u, a.label || '@' + a.u]);
    if (S.accounts.length > 1) opts.push(['all', 'Les deux']);
    sw.innerHTML = opts.map(([v, l]) => `<button role="tab" data-acc="${esc(v)}" class="${S.sel === v ? 'on' : ''}" aria-selected="${S.sel === v}">${esc(l)}</button>`).join('');
  }
  function go(v) {
    if (S.view !== v) main.scrollTop = 0;
    S.view = v;
    $$('#nav button').forEach(b => b.classList.toggle('on', b.dataset.v === v));
    render();
  }
  function render() {
    renderSwitch();
    if (S.view !== 'relations') S.vl = null;
    ({ accueil: viewHome, relations: viewRelations, donnees: viewData, imports: viewImports })[S.view]();
  }

  /* ================= Accueil ================= */
  const MIRROR_SVG = `<svg class="mirror" viewBox="0 0 340 260" aria-hidden="true">
    <defs><radialGradient id="mg" cx="50%" cy="40%" r="60%"><stop offset="0" stop-color="#1b1030"/><stop offset="1" stop-color="#000"/></radialGradient></defs>
    <ellipse cx="170" cy="130" rx="96" ry="122" fill="#6200ee"/><ellipse cx="170" cy="130" rx="84" ry="110" fill="url(#mg)"/>
    <g stroke="#3b2a5c" stroke-width="1.5"><path d="M130 92 170 128 214 104M170 128 150 176 196 170 214 104M150 176 120 140 130 92M196 170 222 146"/></g>
    <g fill="#a77bff"><circle cx="170" cy="128" r="9"/><circle cx="130" cy="92" r="6"/><circle cx="214" cy="104" r="7"/><circle cx="150" cy="176" r="5"/><circle cx="196" cy="170" r="6"/><circle cx="120" cy="140" r="4"/><circle cx="222" cy="146" r="4"/></g>
    <path d="M110 150c2-34 16-62 40-78" stroke="#c7a8ff" stroke-width="5" stroke-linecap="round" fill="none" opacity=".5"/>
  </svg>`;

  function viewHome() {
    if (!S.accounts.length) {
      main.innerHTML = `<div class="view welcome">
        <h1>Tes données Instagram, lues sur ton téléphone.</h1>
        ${MIRROR_SVG}
        <p class="muted">Importe l'export officiel de tes comptes. Tout est analysé ici, rien ne sort de l'appareil.</p>
        <ol class="steps">
          <li>Télécharge les archives ZIP reçues d'Instagram (format JSON).</li>
          <li>Appuie sur « Importer » et sélectionne toutes les parties d'un coup.</li>
          <li>Explore tes relations, la fiche de chaque personne et ce que l'export contient.</li>
        </ol>
        <button class="btn pri full" data-act="pick">${ICON.upload}Importer mes archives</button>
      </div>`;
      return;
    }
    const sc = scope();
    let h = '<div class="view">';
    if (S.sel === 'all') {
      for (const x of sc) h += accSummary(x);
      if (sc.length === 2) {
        const [a, b] = sc;
        let cf = 0, cg = 0;
        for (const u of a.F.keys()) if (b.F.has(u)) cf++;
        for (const u of a.G.keys()) if (b.G.has(u)) cg++;
        h += `<div class="card"><h2>En commun entre tes comptes</h2><p class="faint">La comparaison détaillée arrive en V3.</p>
          <div class="kv"><div><b>${n(cf)}</b><span>abonnés communs</span></div><div><b>${n(cg)}</b><span>abonnements communs</span></div><div><b>${n(a.F.size + b.F.size - cf)}</b><span>abonnés au total, sans doublon</span></div></div></div>`;
      }
    } else {
      const x = sc[0], st = x.relSnap ? x.relSnap.stats : null;
      h += `<div class="hero"><div class="who"><span>@${esc(x.a.u)}</span>${x.a.label ? `<span class="badge acc">${esc(x.a.label)}</span>` : ''}<span class="faint">Export du ${fday(x.relSnap && x.relSnap.date)}</span></div>`;
      if (st) {
        h += `<div class="big">${n(x.F.size)}</div><div class="sub">abonnés · ${pl(x.G.size, 'abonnement', 'abonnements')}</div></div>`;
        if (x.prevF) {
          const nw = catItems(x, 'nouveaux').length, gone = catItems(x, 'partis').length;
          h += `<button class="change" data-cat="partis"><span>Depuis l'export du ${fday(x.prevRel.date)} : <b class="plus">+${n(nw)}</b> ${nw > 1 ? 'nouveaux' : 'nouveau'}, <b class="minus">−${n(gone)}</b> ${gone > 1 ? 'partis' : 'parti'}</span></button>`;
        }
        const req = x.rels.req_sent ? x.rels.req_sent.size : 0;
        h += `<div class="row2">
          ${tile('mutual', 'Mutuels', st.mutual, 'vous vous suivez')}
          ${tile('notBack', 'Ne te suivent pas en retour', st.notBack, 'tu les suis')}
          ${tile('fans', 'Tu ne les suis pas', st.fans, 'ils te suivent')}
          ${tile('req_sent', 'Demandes en attente', req, 'envoyées, sans réponse')}
        </div>`;
        h += `<div class="card"><h2>Tes abonnés actuels, par date d'abonnement</h2><p class="faint">Seuls les abonnés actuels figurent dans l'export : ceux qui sont partis n'y apparaissent pas.</p><div class="chart" id="growth"></div></div>`;
      } else {
        h += `<p class="muted">Cet export ne contient pas la liste des abonnés.</p></div>`;
      }
    }
    h += circleCard();
    h += activityCard(sc);
    h += '</div>';
    main.innerHTML = h;
    applyWidths(main);
    const g = $('#growth');
    if (g && sc.length === 1) drawGrowth(g, sc[0].relSnap.stats.growth);
  }
  function tile(cat, label, v, d) {
    return `<button class="tile" data-cat="${cat}"><span class="l">${esc(label)}</span><span class="v">${n(v)}</span><span class="d">${esc(d)}</span></button>`;
  }
  function accSummary(x) {
    const st = x.relSnap && x.relSnap.stats;
    return `<button class="card tile" data-acc="${esc(x.a.u)}">
      <span class="l">${esc(x.a.label || 'Compte')} · @${esc(x.a.u)} · export du ${fday(x.relSnap && x.relSnap.date)}</span>
      <span class="v">${n(x.F.size)} <span class="faint">abonnés · ${n(x.G.size)} abonnements</span></span>
      ${st ? `<span class="d">${n(st.mutual)} mutuels · ${n(st.notBack)} ne te suivent pas en retour · ${n(st.fans)} que tu ne suis pas</span>` : ''}
    </button>`;
  }
  function circleCard() {
    const list = scores().slice(0, 8);
    if (!list.length) return '';
    return `<div class="card"><h2>Ton cercle réel</h2><p class="faint">Les personnes avec qui tu interagis le plus, d'après tes messages, likes, commentaires et réactions.</p>
      <div class="plist">${list.map(s => `<button class="prow" data-u="${esc(s.u)}">${avatar(s.u)}<div class="main"><div class="t">@${esc(s.u)}</div><div class="s">${esc(scoreLine(s))}</div><div class="bar-track"><i data-w="${s.score}"></i></div></div><span class="end num">${s.score}</span></button>`).join('')}</div>
      <details class="fold"><summary class="faint">Comment le score est calculé</summary><p class="faint">Chaque type d'interaction compte selon une échelle logarithmique (passer de 0 à 10 messages pèse autant que de 10 à 100), avec des poids : messages 18, commentaires 16, réactions aux stories 12, likes 10, enregistrements 5, publications vues 3, +4 si vous vous suivez. Le total est réduit si la dernière interaction date de plus de 6 mois, puis ramené sur 100 par rapport à la personne la plus proche.</p></details>
    </div>`;
  }
  function activityCard(sc) {
    const full = sc.filter(x => x.fullSnap);
    if (!full.length) return `<div class="card"><h2>Activité</h2><p class="faint">Cet export ne contient que les relations. Importe un export complet pour voir likes, commentaires et messages.</p></div>`;
    const t = { like: 0, comment: 0, story: 0, threads: 0, msgs: 0, saved: 0 };
    for (const x of full) {
      const a = x.fullSnap.stats.acts || {};
      t.like += (a.like || 0) + (a.like_c || 0); t.comment += a.comment || 0; t.story += (a.story || 0) + (a.story_like || 0); t.saved += a.saved || 0;
      t.threads += x.fullSnap.stats.threads || 0; t.msgs += x.fullSnap.stats.msgs || 0;
    }
    return `<div class="card"><h2>Ton activité dans l'export</h2><p class="faint">Les analyses détaillées (horaires, mots, emojis) arrivent en V2.</p>
      <div class="kv"><div><b>${n(t.like)}</b><span>likes donnés</span></div><div><b>${n(t.comment)}</b><span>commentaires</span></div><div><b>${n(t.story)}</b><span>réactions aux stories</span></div>
      <div><b>${n(t.threads)}</b><span>conversations</span></div><div><b>${n(t.msgs)}</b><span>messages</span></div><div><b>${n(t.saved)}</b><span>enregistrements</span></div></div></div>`;
  }

  /* ================= Graphique d'évolution ================= */
  function drawGrowth(box, growth) {
    if (!growth || growth.length < 2) { box.innerHTML = '<p class="faint">Pas assez de dates pour tracer une courbe.</p>'; return; }
    const pts = growth.map(([m, v, add]) => { const [y, mo] = m.split('-').map(Number); return { t: new Date(y, mo - 1, 15).getTime(), v, add, label: MF.format(new Date(y, mo - 1, 15)) }; });
    box.innerHTML = '<svg role="img" aria-label="Courbe du nombre d\'abonnés actuels selon leur date d\'abonnement"></svg><div class="tip"></div>';
    const svg = box.firstChild, tip = box.lastChild;
    let geo = null;
    const draw = () => {
      const W = box.clientWidth || 320, H = 190, pl_ = 4, pr = 46, pt = 16, pb = 24;
      const t0 = pts[0].t, t1 = pts[pts.length - 1].t;
      const vmax = pts[pts.length - 1].v;
      const step = Math.pow(10, Math.floor(Math.log10(Math.max(1, vmax))));
      const top = Math.ceil(vmax / step) * step || 1;
      const X = t => pl_ + ((t - t0) / Math.max(1, t1 - t0)) * (W - pl_ - pr);
      const Y = v => pt + (1 - v / top) * (H - pt - pb);
      let d = '';
      pts.forEach((p, i) => { d += (i ? 'L' : 'M') + X(p.t).toFixed(1) + ' ' + Y(p.v).toFixed(1); });
      const area = d + `L${X(t1).toFixed(1)} ${Y(0)}L${X(t0).toFixed(1)} ${Y(0)}Z`;
      let grid = '';
      for (const v of [0, top / 2, top]) grid += `<line x1="${pl_}" x2="${W - pr}" y1="${Y(v)}" y2="${Y(v)}" stroke="#221f2c" stroke-width="1"/><text x="${W - pr + 8}" y="${Y(v) + 4}">${n(v)}</text>`;
      const y0 = new Date(t0).getFullYear(), y1 = new Date(t1).getFullYear();
      const every = Math.max(1, Math.ceil((y1 - y0 + 1) / Math.max(2, Math.floor((W - pr) / 64))));
      for (let y = y0 + 1; y <= y1; y += every) { const x = X(new Date(y, 0, 1).getTime()); if (x > 20 && x < W - pr - 10) grid += `<text x="${x}" y="${H - 6}" text-anchor="middle">${y}</text>`; }
      const last = pts[pts.length - 1];
      svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
      svg.setAttribute('height', H);
      svg.innerHTML = `${grid}<path d="${area}" fill="#a77bff" fill-opacity=".1"/><path d="${d}" fill="none" stroke="#a77bff" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>
        <circle cx="${X(last.t)}" cy="${Y(last.v)}" r="6" fill="#0d0c12"/><circle cx="${X(last.t)}" cy="${Y(last.v)}" r="4" fill="#a77bff"/>
        <g class="cross" visibility="hidden"><line y1="${pt}" y2="${H - pb}" stroke="#7d778b" stroke-width="1"/><circle r="6" fill="#0d0c12"/><circle r="4" fill="#a77bff"/></g>`;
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
      tip.textContent = `${best.label} : ${n(best.v)} abonnés (+${n(best.add)})`;
      tip.style.left = Math.max(70, Math.min(r.width - 70, cx)) + 'px';
      tip.style.top = '-30px';
      tip.classList.add('on');
    };
    const hide = () => { tip.classList.remove('on'); const g = svg.querySelector('.cross'); if (g) g.setAttribute('visibility', 'hidden'); };
    box.addEventListener('pointerdown', show);
    box.addEventListener('pointermove', show);
    box.addEventListener('pointerleave', hide);
    box.addEventListener('pointercancel', hide);
    const ro = new ResizeObserver(draw);
    ro.observe(box);
    draw();
  }

  /* ================= Relations ================= */
  const SORTS = { recent: "Récents d'abord", old: "Anciens d'abord", az: 'A → Z' };
  const TAGS = [['all', 'Tous'], ['drop', 'À désabonner'], ['keep', 'À garder'], ['none', 'Sans étiquette']];
  const tagOf = it => { for (const a of it.accs) { const t = S.tags.get(a + '|' + it.u); if (t) return t; } return null; };

  function relItems() {
    const R = S.rel;
    let items = unionItems(R.cat);
    if (R.q) { const q = R.q.toLowerCase().replace(/^@/, ''); items = items.filter(i => i.u.toLowerCase().includes(q)); }
    if (R.tag !== 'all') items = items.filter(i => { const t = tagOf(i); return R.tag === 'none' ? !t : t === R.tag; });
    if (R.sort === 'az') items.sort((a, b) => a.u.localeCompare(b.u));
    else if (R.sort === 'old') items.sort((a, b) => (a.ts || 9e9) - (b.ts || 9e9));
    else items.sort((a, b) => b.ts - a.ts);
    return items;
  }
  function viewRelations() {
    if (!S.accounts.length) return emptyView('Importe une archive pour voir tes relations.');
    if (!catAvailable(S.rel.cat)) S.rel.cat = 'notBack';
    const R = S.rel;
    const chips = CATS.filter(([c]) => catAvailable(c)).map(([c, l]) => `<button class="chip${R.cat === c ? ' on' : ''}" data-rcat="${c}">${esc(l)} <b>${n(unionItems(c).length)}</b></button>`).join('');
    main.innerHTML = `<div class="view">
      <div class="tools">
        <label class="search">${ICON.search}<input id="rq" type="search" placeholder="Filtrer par pseudo" autocomplete="off" autocapitalize="off" spellcheck="false" value="${esc(R.q)}"></label>
        <div class="chips" id="rcats">${chips}</div>
      </div>
      <div class="chips small">${TAGS.map(([t, l]) => `<button class="chip${R.tag === t ? ' on' : ''}" data-rtag="${t}">${esc(l)}</button>`).join('')}</div>
      <div class="listbar"><span id="rcount"></span><span><button class="btn sm" data-act="sort">${ICON.sort}<span id="rsort">${SORTS[R.sort]}</span></button> <button class="btn sm" data-act="copy" aria-label="Copier la liste">${ICON.copy}</button></span></div>
      <div class="vlist" id="vl"></div>
      <p class="hint">Balaye une ligne vers la droite : « à garder », vers la gauche : « à désabonner ». Appuie pour ouvrir la fiche.</p>
    </div>`;
    const onChip = $('#rcats .chip.on');
    if (onChip) onChip.scrollIntoView({ inline: 'center', block: 'nearest' });
    refreshList();
  }
  function refreshList() {
    const items = relItems();
    const label = (CATS.find(c => c[0] === S.rel.cat) || CATS[0])[2];
    $('#rcount').textContent = pl(items.length, 'compte', 'comptes');
    S.vl = { items, label, host: $('#vl'), pool: [] };
    S.vl.host.style.height = items.length * 64 + 'px';
    S.vl.host.innerHTML = items.length ? '' : '<p class="empty">Personne ici.</p>';
    if (!items.length) S.vl.host.style.height = 'auto';
    drawRows(true);
  }
  function rowHTML(it) {
    const t = tagOf(it), multi = S.accounts.length > 1 && S.sel === 'all';
    const sub = (it.ts ? S.vl.label + ' ' + fd(it.ts) : 'date inconnue') + (multi ? ' · ' + it.accs.map(accLabel).join(', ') : '');
    return `<div class="bgk">À garder</div><div class="bgd">À désabonner</div><div class="in">${avatar(it.u)}<div class="main"><div class="t">@${esc(it.u)}</div><div class="s">${esc(sub)}</div></div>${t ? `<span class="badge ${t}">${t === 'drop' ? 'À désabonner' : 'À garder'}</span>` : ''}</div>`;
  }
  function drawRows(force) {
    const vl = S.vl;
    if (!vl || !vl.items.length || !vl.host.isConnected) return;
    const hostTop = vl.host.getBoundingClientRect().top - main.getBoundingClientRect().top + main.scrollTop;
    const first = Math.max(0, Math.floor((main.scrollTop - hostTop) / 64) - 6);
    const last = Math.min(vl.items.length, first + Math.ceil(main.clientHeight / 64) + 14);
    const need = last - first;
    while (vl.pool.length < need) { const el = document.createElement('div'); el.className = 'vrow'; vl.host.appendChild(el); vl.pool.push(el); }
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
      if (x.F.has(u) || x.G.has(u) || Object.values(x.rels).some(m => m.has(u)) || x.people[u] || x.byUser.has(u)) out.push(a.u);
    }
    return out;
  }

  // Balayage des lignes (étiquettes) + appui (fiche)
  let sw = null, swallowClick = 0;
  main.addEventListener('pointerdown', e => {
    const row = e.target.closest('.vrow');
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
  const endSwipe = async e => {
    if (!sw || e.pointerId !== sw.id) return;
    const s = sw; sw = null;
    if (s.lock !== 'h') return;
    swallowClick = Date.now();
    s.inner.classList.add('anim');
    s.inner.style.transform = '';
    s.row.querySelector('.bgk').style.opacity = 0;
    s.row.querySelector('.bgd').style.opacity = 0;
    if (Math.abs(s.dx) > 90 && S.vl) {
      const it = S.vl.items[s.row._i];
      if (!it) return;
      const next = await setTag(it.accs, it.u, s.dx > 0 ? 'keep' : 'drop');
      toast(next ? `@${it.u} : ${next === 'drop' ? 'à désabonner' : 'à garder'}` : `@${it.u} : étiquette retirée`);
      if (S.rel.tag !== 'all') refreshList(); else drawRows(true);
    }
  };
  main.addEventListener('pointerup', endSwipe);
  main.addEventListener('pointercancel', e => { if (sw && sw.lock === 'h') endSwipe(e); else sw = null; });

  /* ================= Feuilles, dialogues, messages ================= */
  const sheets = [];
  let ignorePop = 0;
  function sheet(title) {
    const bd = document.createElement('div'); bd.className = 'backdrop';
    const sh = document.createElement('div'); sh.className = 'sheet'; sh.setAttribute('role', 'dialog'); sh.setAttribute('aria-modal', 'true');
    sh.innerHTML = `<div class="grab"><i></i></div><div class="head"><h2></h2><button class="icon-btn" data-close aria-label="Fermer">${ICON.close}</button></div><div class="body"></div>`;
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
    if (window.top === window) { try { history.pushState({ miroirSheet: sheets.length }, ''); api.pushed = true; } catch (_) { /* ignoré */ } }
    return api;
  }
  window.addEventListener('popstate', () => { if (ignorePop > 0) { ignorePop--; return; } const top = sheets[sheets.length - 1]; if (top) top.close(true); });

  function dialog({ title, text, buttons, input }) {
    return new Promise(res => {
      const w = document.createElement('div'); w.className = 'modal-wrap';
      w.innerHTML = `<div class="modal" role="alertdialog" aria-modal="true"><h2>${esc(title)}</h2>${text ? `<p>${esc(text)}</p>` : ''}${input ? `<input id="dlg-in" placeholder="${esc(input)}" autocapitalize="off" autocomplete="off" spellcheck="false">` : ''}<div class="btns">${buttons.map((b, i) => `<button class="btn ${b.cls || ''}" data-i="${i}">${esc(b.label)}</button>`).join('')}</div></div>`;
      document.body.appendChild(w);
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
  function toast(msg) {
    const t = $('#toast');
    t.innerHTML = `<div>${esc(msg)}</div>`;
    clearTimeout(toastT);
    toastT = setTimeout(() => { t.innerHTML = ''; }, 2800);
  }
  async function copyText(text, what) {
    try { await navigator.clipboard.writeText(text); toast(what + ' copiée'); } catch (_) { toast("Copie refusée par le navigateur ici."); }
  }

  /* ================= Fiche personne ================= */
  function lastMsgs(sid, t, k) {
    return new Promise((res, rej) => {
      const out = [];
      const r = S.db.transaction('msgs').objectStore('msgs').openCursor(IDBKeyRange.bound([sid, t], [sid, t, []]), 'prev');
      r.onsuccess = () => { const c = r.result; if (c && out.length < k) { out.push(c.value); c.continue(); } else res(out.reverse()); };
      r.onerror = () => rej(r.error);
    });
  }
  const STATUS = [
    ['close', 'Ami proche', 'acc'], ['req_sent', 'Demande envoyée', 'warn'], ['req_received', 'Demande reçue', 'warn'],
    ['hide_story', 'Stories masquées', ''], ['restricted', 'Restreint', 'drop'], ['blocked', 'Bloqué', 'drop'], ['unfollowed', 'Désabonné récemment', ''],
  ];
  const CONF = { dossier: ['Relié automatiquement', 'acc'], nom: ['Lien probable', 'warn'], manuel: ['Relié à la main', 'keep'] };
  const ACT_TXT = { like: 'Tu as aimé une publication', like_c: 'Tu as aimé un commentaire', comment: 'Tu as commenté', story_like: 'Tu as aimé une story', story: 'Tu as répondu à une story', saved: 'Tu as enregistré une publication' };

  async function openPerson(u) {
    const sh = sheet('@' + u);
    sh.body.innerHTML = '<p class="hint">Chargement…</p>';
    sh.refresh = () => renderPerson(sh, u);
    await renderPerson(sh, u);
  }
  async function renderPerson(sh, u) {
    const accs = [...S.accounts.map(a => a.u)].sort((a, b) => (a === S.sel ? -1 : b === S.sel ? 1 : 0));
    const rel = relevantAccs(u);
    const all = scoresFor(u);
    const ev = [];
    const multi = S.accounts.length > 1;
    let cards = '';
    for (const acc of accs) {
      const x = S.A[acc];
      const L = multi ? ' · ' + accLabel(acc) : '';
      const badges = [];
      if (x.F.has(u) && x.G.has(u)) badges.push(['Mutuel', 'acc']);
      if (x.F.has(u)) { badges.push([`Te suit depuis ${fd(x.F.get(u))}`, '']); ev.push([x.F.get(u), 'A commencé à te suivre' + L]); }
      if (x.G.has(u)) { badges.push([`Tu le suis depuis ${fd(x.G.get(u))}`, '']); ev.push([x.G.get(u), 'Tu as commencé à le suivre' + L]); }
      if (x.prevF && x.prevF.has(u) && !x.F.has(u)) badges.push([`Ne te suit plus (depuis l'export du ${fday(x.prevRel.date)})`, 'drop']);
      for (const [c, label, cls] of STATUS) if (x.rels[c] && x.rels[c].has(u)) { badges.push([label, cls]); if (x.rels[c].get(u)) ev.push([x.rels[c].get(u), label + L]); }
      const acts = x.fullSnap ? await E.getAll(S.db, 'acts', IDBKeyRange.only([x.fullSnap.id, u]), 'su') : [];
      const cnt = {};
      for (const a of acts) {
        cnt[a.k] = (cnt[a.k] || 0) + 1;
        if (a.k !== 'view') ev.push([a.ts, ACT_TXT[a.k] + (a.x ? ' : « ' + a.x + ' »' : '') + L, a.h]);
      }
      const ths = (x.byUser.get(u) || []).slice().sort((a, b) => b.last - a.last);
      let thHtml = '';
      for (const th of ths) {
        const mine = th.byS[x.fullSnap.stats.self] || 0, theirs = th.n - mine;
        const last = await lastMsgs(x.fullSnap.id, th.t, 3);
        ev.push([th.first, 'Premier message' + L], [th.last, 'Dernier message' + L]);
        const [cl, cc] = CONF[th._conf] || ['', ''];
        thHtml += `<div class="thread"><div class="tt"><b>${esc(th.title || th.other)}</b>${cl ? `<span class="badge ${cc}">${cl}</span>` : ''}</div>
          <div class="faint">${pl(th.n, 'message', 'messages')} · toi ${n(mine)}, ${esc(th.other)} ${n(theirs)} · du ${fd(th.first)} au ${fd(th.last)}</div>
          ${last.map(m => `<div class="msg${m.f === x.fullSnap.stats.self ? ' me' : ''}"><small>${esc(m.f)} · ${fd(m.ts)}</small>${esc(m.x || '[' + m.k + ']')}</div>`).join('')}
          <div class="actions">${th._conf === 'nom' ? `<button class="btn sm" data-act="confirm" data-acc="${esc(acc)}" data-t="${esc(th.t)}" data-u="${esc(u)}">Confirmer le lien</button>` : ''}<button class="btn sm" data-act="unlink" data-acc="${esc(acc)}" data-t="${esc(th.t)}">Ce n'est pas cette personne</button></div></div>`;
      }
      const has = rel.includes(acc);
      const kv = [['like', 'likes donnés'], ['comment', 'commentaires'], ['story', 'réactions stories']].map(([k, l]) => {
        const v = k === 'story' ? (cnt.story || 0) + (cnt.story_like || 0) : k === 'like' ? (cnt.like || 0) + (cnt.like_c || 0) : cnt[k] || 0;
        return `<div><b>${n(v)}</b><span>${l}</span></div>`;
      }).join('');
      cards += `<div class="card"><h2>${esc(x.a.label || 'Compte')} <span class="faint">@${esc(acc)}</span></h2>
        ${has ? `<div class="status">${badges.map(([t, c]) => `<span class="badge ${c}">${esc(t)}</span>`).join('') || '<span class="faint">Aucune relation enregistrée</span>'}</div>` : `<p class="faint">Aucune trace de @${esc(u)} dans cet export.</p>`}
        ${x.fullSnap && has ? `<div class="kv">${kv}</div>` : ''}
        ${x.fullSnap ? `<h3 class="sec">Messages</h3>${thHtml || '<p class="faint">Aucune conversation reliée à ce pseudo.</p>'}
        <div class="actions"><button class="btn sm" data-act="linkthread" data-acc="${esc(acc)}" data-u="${esc(u)}">Relier une conversation</button></div>` : ''}
      </div>`;
    }
    ev.sort((a, b) => b[0] - a[0]);
    const evs = ev.filter(e => e[0]);
    const tagAccs = rel.length ? rel : accs;
    const tag = S.tags.get(tagAccs[0] + '|' + u);
    sh.body.innerHTML = `<div class="pers-head">${avatar(u, true)}<div><div class="n">@${esc(u)}</div><a href="${esc(igUrl(u))}" target="_blank" rel="noopener noreferrer">Ouvrir le profil dans Instagram</a></div></div>
      <div class="actions"><button class="btn sm tagbtn keep${tag === 'keep' ? ' on' : ''}" data-act="tag" data-tag="keep">À garder</button><button class="btn sm tagbtn drop${tag === 'drop' ? ' on' : ''}" data-act="tag" data-tag="drop">À désabonner</button></div>
      ${all ? `<div class="card"><h2>Proximité : ${all.score}/100</h2><p class="faint">${esc(scoreLine(all))}${all.last ? ' · dernière interaction le ' + fd(all.last) : ''}</p><div class="bar-track"><i data-w="${all.score}"></i></div></div>` : ''}
      ${cards}
      ${evs.length ? `<div class="card"><h2>Chronologie</h2><ul class="tl" id="tl">${evs.slice(0, 30).map(tlItem).join('')}</ul>${evs.length > 30 ? `<button class="btn sm full" data-act="moretl">Tout afficher (${n(evs.length)})</button>` : ''}</div>` : ''}`;
    sh.evs = evs; sh.tagAccs = tagAccs; sh.u = u;
    applyWidths(sh.body);
  }
  const tlItem = ([ts, what, h]) => `<li><span class="when">${fd(ts)}</span><span class="what">${esc(what)}${h ? ` · <a href="${esc(h)}" target="_blank" rel="noopener noreferrer">voir</a>` : ''}</span></li>`;
  function scoresFor(u) {
    const saveSel = S.sel, saveCache = S.scoreCache;
    S.sel = S.accounts.length > 1 ? 'all' : S.sel;
    S.scoreCache = null;
    const s = scores().find(x => x.u === u) || null;
    S.sel = saveSel; S.scoreCache = saveCache;
    return s;
  }

  async function saveLink(acc, t, u) {
    const k = acc + '|' + t;
    if (u === undefined) { S.links.delete(k); await deleteKey('links', k); } else { S.links.set(k, u); await E.putOne(S.db, 'links', { k, u }); }
    derive(S.A[acc]);
    S.scoreCache = null;
  }
  async function deleteKey(store, k) { const t = S.db.transaction(store, 'readwrite'); t.objectStore(store).delete(k); await E.txDone(t); }
  const knownUsers = acc => {
    const x = S.A[acc], set = new Set(Object.keys(x.people));
    for (const [c, m] of Object.entries(x.rels)) if (c !== 'hashtags') for (const u of m.keys()) set.add(u);
    if (x.prevF) for (const u of x.prevF.keys()) set.add(u);
    for (const a of S.accounts) set.delete(a.u);
    return [...set];
  };

  // Conversation → pseudo (depuis une fiche personne)
  function pickThread(acc, u, done) {
    const x = S.A[acc];
    const nu = E.norm(u);
    const sim = th => Math.max(dice(E.norm(th.other), nu), dice(E.norm(th.slug), nu));
    const list = x.threads.filter(t => !t.group).map(t => ({ t, s: sim(t) })).sort((a, b) => (a.t._u ? 1 : 0) - (b.t._u ? 1 : 0) || b.s - a.s || b.t.n - a.t.n);
    const sh = sheet('Relier à @' + u);
    sh.body.innerHTML = `<p class="faint">Choisis la conversation qui correspond à @${esc(u)} (${esc(accLabel(acc))}). Les plus ressemblantes sont en haut.</p>
      <label class="search">${ICON.search}<input type="search" placeholder="Nom affiché ou dossier" autocomplete="off"></label><div class="plist" data-pick></div>`;
    const box = $('.plist', sh.body), inp = $('input', sh.body);
    const draw = () => {
      const q = E.norm(inp.value);
      const rows = list.filter(({ t }) => !q || E.norm(t.other).includes(q) || E.norm(t.title).includes(q) || E.norm(t.t).includes(q)).slice(0, 80);
      box.innerHTML = rows.map(({ t }) => `<button class="prow" data-t="${esc(t.t)}">${avatar(t.other || t.t)}<div class="main"><div class="t">${esc(t.title || t.other)}</div><div class="s">${pl(t.n, 'message', 'messages')} · dernier le ${fd(t.last)} · dossier ${esc(t.t)}</div></div>${t._u ? `<span class="badge">@${esc(t._u)}</span>` : ''}</button>`).join('') || '<p class="empty">Aucune conversation.</p>';
    };
    inp.addEventListener('input', draw);
    box.addEventListener('click', async e => {
      const b = e.target.closest('[data-t]');
      if (!b) return;
      const th = x.threads.find(t => t.t === b.dataset.t);
      if (th._u && th._u !== u) {
        const ok = await dialog({ title: 'Déjà reliée', text: `Cette conversation est reliée à @${th._u}. La relier plutôt à @${u} ?`, buttons: [{ label: 'Relier à @' + u, value: true, cls: 'pri' }, { label: 'Annuler', value: false }] });
        if (!ok) return;
      }
      await saveLink(acc, th.t, u);
      sh.close();
      toast('Conversation reliée à @' + u);
      done && done();
    });
    draw();
  }

  // Pseudo → conversation (depuis la liste des conversations)
  function pickUser(acc, th, done) {
    const cands = knownUsers(acc);
    const a = E.norm(th.other), b = E.norm(th.slug);
    const ranked = cands.map(u => { const nu = E.norm(u); return { u, s: Math.max(dice(a, nu), dice(b, nu), nu === b ? 1.5 : 0) }; }).sort((p, q) => q.s - p.s);
    const sh = sheet(th.title || th.other);
    const cur = linkOf(acc, th);
    sh.body.innerHTML = `<p class="faint">Dossier « ${esc(th.t)} » · ${pl(th.n, 'message', 'messages')} · ${esc(accLabel(acc))}${cur.u ? ` · actuellement : @${esc(cur.u)} (${esc((CONF[cur.conf] || ['?'])[0])})` : ''}</p>
      <label class="search">${ICON.search}<input type="search" placeholder="Pseudo" autocomplete="off" autocapitalize="off" spellcheck="false"></label>
      <div class="plist" data-pick></div>
      <div class="actions"><button class="btn sm" data-none>Ce n'est personne de mes listes</button>${S.links.has(acc + '|' + th.t) ? '<button class="btn sm" data-reset>Revenir au lien automatique</button>' : ''}</div>`;
    const box = $('.plist', sh.body), inp = $('input', sh.body);
    const draw = () => {
      const q = inp.value.trim().replace(/^@/, '').toLowerCase();
      let rows = q ? ranked.filter(r => r.u.toLowerCase().includes(q)) : ranked;
      rows = rows.slice(0, 40);
      let html = rows.map(r => `<button class="prow" data-u="${esc(r.u)}">${avatar(r.u)}<div class="main"><div class="t">@${esc(r.u)}</div><div class="s">${esc(statusSummary(r.u))}</div></div></button>`).join('');
      if (q && E.looksUser(q) && !cands.includes(q)) html = `<button class="prow" data-u="${esc(q)}">${avatar(q)}<div class="main"><div class="t">Utiliser @${esc(q)}</div><div class="s">Pseudo absent de tes listes</div></div></button>` + html;
      box.innerHTML = html || '<p class="empty">Aucun pseudo.</p>';
    };
    inp.addEventListener('input', draw);
    box.addEventListener('click', async e => {
      const r = e.target.closest('[data-u]');
      if (!r) return;
      await saveLink(acc, th.t, r.dataset.u);
      sh.close(); toast('Reliée à @' + r.dataset.u); done && done();
    });
    $('[data-none]', sh.body).addEventListener('click', async () => { await saveLink(acc, th.t, ''); sh.close(); toast('Lien retiré'); done && done(); });
    const rs = $('[data-reset]', sh.body);
    if (rs) rs.addEventListener('click', async () => { await saveLink(acc, th.t, undefined); sh.close(); toast('Lien automatique rétabli'); done && done(); });
    draw();
  }
  function statusSummary(u) {
    const parts = [];
    for (const a of S.accounts) {
      const x = S.A[a.u];
      let s = x.F.has(u) && x.G.has(u) ? 'Mutuel' : x.F.has(u) ? 'Te suit' : x.G.has(u) ? 'Tu le suis' : x.people[u] || x.byUser.has(u) ? 'Interactions' : null;
      if (s) parts.push(S.accounts.length > 1 ? s + ' (' + accLabel(a.u) + ')' : s);
    }
    return parts.join(' · ') || 'Aucune relation';
  }

  /* ================= Données (inventaire) ================= */
  const TR = { string_list_data: 'données', string_map_data: 'champs', media_list_data: 'médias', media_map_data: 'médias', label_values: 'valeurs', timestamp: 'date', timestamp_ms: 'date', creation_timestamp: 'date de création', value: 'valeur', href: 'lien', title: 'titre', label: 'libellé', dict: 'détail', uri: 'fichier', name: 'nom' };
  const snapForData = x => x.fullSnap || x.relSnap || x.snaps[0];

  async function viewData() {
    if (!S.accounts.length) return emptyView("Importe une archive pour voir ce qu'elle contient.");
    const sc = scope();
    main.innerHTML = '<div class="view" id="dv"><p class="hint">Lecture de l\'inventaire…</p></div>';
    let h = '';
    for (const x of sc) {
      const s = snapForData(x);
      if (!s) continue;
      if (!S.inv[s.id]) S.inv[s.id] = await E.getAll(S.db, 'inv', E.snapRange(s.id));
      const inv = S.inv[s.id];
      const tot = s.jsonSize + s.mediaSize || 1;
      const conv = x.threads.filter(t => !t.group), linked = conv.filter(t => t._u).length;
      h += `<div class="sec">${esc(x.a.label || 'Compte')} · @${esc(x.a.u)} · export du ${fday(s.date)}</div>
        <div class="card"><h2>${size(s.size)} d'archive${s.parts.length > 1 ? ` en ${s.parts.length} parties` : ''}</h2>
          <div class="sizebar"><i class="j" data-w="${Math.max(1.5, (100 * s.jsonSize) / tot)}"></i><i class="m"></i></div>
          <div class="legend"><span class="j">Données utiles : ${size(s.jsonSize)} (${pl(s.jsonCount, 'fichier', 'fichiers')})</span><span>Photos et vidéos : ${size(s.mediaSize)} (${pl(s.mediaCount, 'fichier', 'fichiers')})</span></div>
          <p class="faint">Les photos et vidéos ne sont ni lues ni copiées : seules les données sont gardées dans l'appli.${s.dup ? ` ${pl(s.dup, 'fichier présent', 'fichiers présents')} dans plusieurs parties, fusionnés.` : ''}</p>
          ${s.errors && s.errors.length ? `<p class="faint">${pl(s.errors.length, 'fichier illisible', 'fichiers illisibles')} ignoré${s.errors.length > 1 ? 's' : ''}.</p>` : ''}
        </div>`;
      if (x.fullSnap) {
        h += `<div class="card"><h2>Conversations</h2><p class="faint">${pl(x.threads.length, 'conversation', 'conversations')}, dont ${pl(x.threads.length - conv.length, 'de groupe', 'de groupe')}. Dans l'export, les participants sont nommés par leur nom affiché : ${n(linked)} sur ${n(conv.length)} sont reliées à un pseudo.</p>
          <button class="btn sm" data-act="threads" data-acc="${esc(x.a.u)}">Relier les conversations (${n(conv.length - linked)} à faire)</button></div>`;
      }
      const groups = new Map();
      let msgFiles = 0, msgCount = 0;
      for (const f of inv) {
        if (f.kind === 'msg') { msgFiles++; msgCount += f.count || 0; continue; }
        const fo = E.folderOf(f.p);
        if (!groups.has(fo.key)) groups.set(fo.key, { title: fo.title, files: [] });
        groups.get(fo.key).files.push(f);
      }
      h += `<div class="card"><h2>Tous les fichiers de données</h2><p class="faint">Ce qu'Instagram a mis dans l'export, traduit. Appuie sur un fichier pour lire son contenu.</p>`;
      if (msgFiles) h += `<button class="frow" data-act="threads" data-acc="${esc(x.a.u)}"><div class="main"><div class="t">Conversations privées</div><div class="faint">${pl(msgFiles, 'fichier', 'fichiers')} message_N.json</div></div><div class="end">${pl(msgCount, 'message', 'messages')}</div></button>`;
      for (const [, g] of [...groups.entries()].sort((a, b) => a[1].title.localeCompare(b[1].title))) {
        g.files.sort((a, b) => a.p.localeCompare(b.p));
        h += `<details class="fold"><summary><b>${esc(g.title)}</b> <span class="badge">${n(g.files.length)}</span></summary>${g.files.map(f => {
          const dsc = E.describe(f.p);
          return `<button class="frow" data-raw="${esc(f.p)}" data-s="${esc(s.id)}"><div class="main"><div class="t">${esc(dsc.title || dsc.base.replace(/_/g, ' '))}</div><div class="faint">${esc(dsc.text || 'Fichier non documenté.')}</div><div class="mono">${esc(f.p)}</div></div><div class="end">${f.count != null ? pl(f.count, 'élément', 'éléments') : ''}${f.tmax ? `<br>${fd(f.tmin)}<br>→ ${fd(f.tmax)}` : ''}</div></button>`;
        }).join('')}</details>`;
      }
      h += '</div>';
      const media = Object.entries(s.media || {});
      if (media.length) h += `<div class="card"><h2>Fichiers ignorés</h2><p class="faint">Médias et autres fichiers présents dans l'archive, non copiés.</p>${media.sort((a, b) => b[1].size - a[1].size).map(([k, m]) => `<div class="frow"><div class="main"><div class="t">${esc(E.folderOf(k + '/x').title)}</div><div class="mono">${esc(k)}/</div></div><div class="end">${pl(m.n, 'fichier', 'fichiers')}<br>${size(m.size)}</div></div>`).join('')}</div>`;
    }
    const dv = $('#dv');
    if (!dv) return;
    dv.innerHTML = h;
    applyWidths(dv);
  }
  function threadsSheet(acc) {
    const x = S.A[acc];
    const sh = sheet('Conversations · ' + accLabel(acc));
    let filt = 'todo';
    const F = [['todo', 'À relier'], ['probable', 'Liens probables'], ['done', 'Reliées'], ['groups', 'Groupes'], ['all', 'Toutes']];
    const draw = () => {
      const keep = t => filt === 'all' || (filt === 'groups' ? t.group : !t.group && (filt === 'todo' ? !t._u : filt === 'probable' ? t._conf === 'nom' : !!t._u));
      const rows = x.threads.filter(keep).sort((a, b) => b.n - a.n);
      sh.body.innerHTML = `<p class="faint">Les conversations sont enregistrées par nom affiché, pas par pseudo. L'appli relie automatiquement ce qu'elle peut (nom du dossier, nom affiché). Appuie sur une conversation pour choisir le bon pseudo.</p>
        <div class="chips small">${F.map(([k, l]) => `<button class="chip${filt === k ? ' on' : ''}" data-f="${k}">${l}</button>`).join('')}</div>
        <div class="plist">${rows.map(t => {
          const [cl, cc] = CONF[t._conf] || [t.group ? 'Groupe' : 'Non reliée', t.group ? '' : 'drop'];
          return `<button class="prow" data-t="${esc(t.t)}">${avatar(t.other || t.t)}<div class="main"><div class="t">${esc(t.title || t.other)}</div><div class="s">${pl(t.n, 'message', 'messages')}${t._u ? ' · @' + esc(t._u) : ''} · ${esc(t.box === 'inbox' ? 'boîte de réception' : t.box === 'message_requests' ? 'demandes de message' : t.box)}</div></div><span class="badge ${cc}">${esc(cl)}</span></button>`;
        }).join('') || '<p class="empty">Rien à afficher.</p>'}</div>`;
    };
    sh.body.addEventListener('click', e => {
      const f = e.target.closest('[data-f]');
      if (f) { filt = f.dataset.f; draw(); return; }
      const r = e.target.closest('[data-t]');
      if (!r) return;
      const th = x.threads.find(t => t.t === r.dataset.t);
      if (th.group) { toast('Les conversations de groupe ne se relient pas à une seule personne.'); return; }
      if (th._u && th._conf !== 'nom') { openPerson(th._u); return; }
      pickUser(acc, th, () => { draw(); refreshBehind(); });
    });
    draw();
  }
  async function rawSheet(sid, p) {
    const rec = await E.getOne(S.db, 'raw', [sid, p]);
    const dsc = E.describe(p);
    const sh = sheet(dsc.title || dsc.base);
    if (!rec) { sh.body.innerHTML = `<p class="faint">Aperçu indisponible : fichier trop volumineux pour être gardé en entier, ou export plus ancien remplacé par un plus récent.</p><p class="mono">${esc(p)}</p>`; return; }
    let budget = 2500;
    const val = (v, k) => {
      if (typeof v === 'string') return `<span class="s">${esc(v) || '<i class="faint">(vide)</i>'}</span>`;
      if (typeof v === 'number') {
        const isTs = /timestamp|^time$|creation|^date/i.test(k || '') && v > 9e8;
        return `<span class="n">${esc(v)}</span>${isTs ? `<span class="dt">${fd(v > 1e12 ? v / 1000 : v)}</span>` : ''}`;
      }
      if (typeof v === 'boolean') return `<span class="n">${v ? 'vrai' : 'faux'}</span>`;
      if (v === null) return '<span class="faint">vide</span>';
      return '';
    };
    const key = k => (TR[k] ? `${esc(TR[k])} <span class="mono">${esc(k)}</span>` : esc(k));
    const node = (v, k, depth) => {
      if (budget-- <= 0) return '';
      if (v && typeof v === 'object') {
        const arr = Array.isArray(v), keys = arr ? v.map((_, i) => i) : Object.keys(v);
        if (!keys.length) return `<div class="kvl"><span class="k">${key(k)} :</span> <span class="faint">vide</span></div>`;
        const shown = keys.slice(0, 100);
        const inner = shown.map(kk => node(v[kk], arr ? '#' + (kk + 1) : kk, depth + 1)).join('') + (keys.length > 100 ? `<div class="kvl faint">… et ${n(keys.length - 100)} de plus</div>` : '');
        if (depth === 0) return inner;
        return `<details${depth < 2 ? ' open' : ''}><summary>${key(k)}${arr ? ` · ${pl(keys.length, 'élément', 'éléments')}` : ''}</summary><div class="kvl">${inner}</div></details>`;
      }
      return `<div class="kvl"><span class="k">${key(k)} :</span> ${val(v, k)}</div>`;
    };
    sh.body.innerHTML = `<p class="faint">${esc(dsc.text || '')}</p><p class="mono">${esc(p)}</p><div class="tree">${node(rec.j, '', 0)}</div>${budget <= 0 ? '<p class="faint">Aperçu limité pour rester fluide.</p>' : ''}`;
  }

  /* ================= Imports ================= */
  function viewImports() {
    const imp = S.importing;
    let h = `<div class="view"><div class="card"><h2>Importer des archives</h2><p class="faint">Les archives ZIP reçues d'Instagram, au format JSON.</p>
      <div class="drop-zone"><button class="btn pri" data-act="pick"${imp ? ' disabled' : ''}>${ICON.upload}Choisir les fichiers ZIP</button>
      <p>Sélectionne toutes les parties d'un même export d'un coup. Tu peux importer tes deux comptes en même temps. Seuls les fichiers de données sont lus : les photos et vidéos sont ignorées.</p></div>
      <div id="progress">${imp ? progressHTML(imp) : ''}</div>${!imp && S.lastImport ? resultsHTML(S.lastImport) : ''}</div>`;
    for (const a of S.accounts) {
      const x = S.A[a.u];
      h += `<div class="card"><h2>@${esc(a.u)}</h2><p class="faint">${a.name ? esc(a.name) + ' · ' : ''}${pl(x.snaps.length, 'export', 'exports')}</p>
        <div class="seg">${['Public', 'Privé'].map(l => `<button class="chip${a.label === l ? ' on' : ''}" data-label="${l}" data-acc="${esc(a.u)}">${l}</button>`).join('')}</div>
        ${x.snaps.map(s => `<div class="snap"><div class="main"><div>${fday(s.date)} <span class="badge ${s.full ? 'acc' : ''}">${s.full ? 'Complet' : s.pruned ? 'Relations seulement' : 'Léger'}</span></div>
          <div class="faint">${pl(s.parts.length, 'partie', 'parties')} · ${size(s.size)}${s.stats && s.stats.hasRels ? ' · ' + pl(s.stats.followers, 'abonné', 'abonnés') : ''}${s.stats && s.stats.msgs ? ' · ' + pl(s.stats.msgs, 'message', 'messages') : ''}${s.pruned ? ' · activité remplacée par un export plus récent' : ''}</div></div>
          <button class="icon-btn" data-del="${esc(s.id)}" aria-label="Supprimer cet export">${ICON.trash}</button></div>`).join('')}
      </div>`;
    }
    h += `<div class="card"><h2>Stockage sur le téléphone</h2><p class="faint" id="store">Calcul…</p><div class="actions" id="store-act"></div></div>`;
    if (S.installEvt) h += `<div class="card"><h2>Installer Miroir</h2><p class="faint">Ajoute l'appli à l'écran d'accueil : plein écran, hors ligne.</p><div class="actions"><button class="btn pri sm" data-act="install">Installer</button></div></div>`;
    h += `<div class="card"><h2>Confidentialité</h2><p class="faint">Tes archives sont lues directement par le navigateur de ce téléphone. L'appli n'a le droit de contacter aucun serveur (règle de sécurité <span class="mono">connect-src 'none'</span>) : rien n'est envoyé nulle part. Pour le vérifier, active le mode avion : tout continue de fonctionner. Après l'import, tu peux supprimer les ZIP du téléphone.</p></div>
      <div class="card"><h2>Tout effacer</h2><p class="faint">Supprime toutes les données importées et tes étiquettes de cet appareil.</p><div class="actions"><button class="btn sm danger" data-act="wipe">Tout effacer</button></div></div>
      <p class="hint">Miroir ${APP_VERSION} · V1</p></div>`;
    main.innerHTML = h;
    storageInfo();
  }
  function progressHTML(p) {
    const pct = p.phase === 'scan' ? (100 * p.done) / Math.max(1, p.total) : (100 * p.bytes) / Math.max(1, p.totalBytes);
    const el = Math.round((Date.now() - p.startedAt) / 1000);
    const what = p.phase === 'scan' ? 'Lecture des sommaires' : p.phase === 'final' ? 'Finalisation' : `Import de @${esc(p.acc)}`;
    return `<div class="prog"><b>${what}</b> <span class="faint">· ${Math.floor(el / 60)} min ${String(el % 60).padStart(2, '0')} s</span>
      <div class="track"><i data-w="${pct.toFixed(1)}"></i></div>
      <div class="faint">${p.phase === 'import' ? `${n(p.done)} / ${n(p.total)} fichiers de données · ${size(p.bytes)} sur ${size(p.totalBytes)}` : esc(p.text || '')}</div>
      ${p.phase === 'import' ? `<div class="file">${esc(p.text || '')}</div>` : ''}
      <p class="faint">Garde l'appli ouverte pendant l'import.</p></div>`;
  }
  function resultsHTML(r) {
    let h = '';
    for (const x of r.results) {
      const st = x.stats;
      if (x.skipped) { h += `<div class="res"><b>@${esc(x.acc)}</b> · export du ${fday(x.date)} : ${x.parts > 1 ? 'ces parties sont déjà importées' : 'cette partie est déjà importée'}, rien à faire.</div>`; continue; }
      h += `<div class="res"><b>@${esc(x.acc)}</b> · export du ${fday(x.date)} · ${pl(x.parts, 'partie', 'parties')}${x.merged ? ' (complété)' : ''} · ${x.full ? 'complet' : 'léger'}<br><span class="faint">${st.hasRels ? pl(st.followers, 'abonné', 'abonnés') + ', ' + pl(st.following, 'abonnement', 'abonnements') : 'pas de liste d\'abonnés'}${st.msgs ? ` · ${pl(st.msgs, 'message', 'messages')} dans ${pl(st.threads, 'conversation', 'conversations')}, ${n(st.autoLinked)} ${st.autoLinked > 1 ? 'reliées' : 'reliée'} automatiquement` : ''}${x.errors ? ` · ${pl(x.errors, 'fichier illisible', 'fichiers illisibles')}` : ''}</span></div>`;
    }
    for (const e of r.errors) h += `<div class="res err"><b>${esc(e.name)}</b> : ${esc(e.err)}</div>`;
    return h;
  }
  async function storageInfo() {
    const box = $('#store'), act = $('#store-act');
    if (!box) return;
    try {
      const est = navigator.storage && navigator.storage.estimate ? await navigator.storage.estimate() : null;
      const per = navigator.storage && navigator.storage.persisted ? await navigator.storage.persisted() : null;
      box.textContent = (est ? `Utilisé par l'appli : ${size(est.usage || 0)} · espace autorisé : ${size(est.quota || 0)}. ` : '') +
        (per === null ? '' : per ? 'Protégé : le navigateur ne videra pas ces données en cas de manque de place.' : "Non protégé : le navigateur pourrait vider ces données s'il manque de place.");
      if (per === false && act) act.innerHTML = '<button class="btn sm" data-act="persist">Protéger mes données</button>';
    } catch (_) { box.textContent = 'Information indisponible dans ce navigateur.'; }
  }

  let worker = null, wakeLock = null, progT = 0;
  async function startImport(files) {
    if (S.importing || !files.length) return;
    S.importing = { phase: 'scan', text: 'Préparation…', done: 0, total: files.length, bytes: 0, totalBytes: 1, startedAt: Date.now() };
    S.lastImport = null;
    $('#iprog').classList.remove('hidden');
    go('imports');
    try { if (navigator.storage && navigator.storage.persist) await navigator.storage.persist(); } catch (_) { /* ignoré */ }
    const wakeOk = !document.featurePolicy || document.featurePolicy.allowsFeature('screen-wake-lock');
    try { if (navigator.wakeLock && wakeOk) wakeLock = await navigator.wakeLock.request('screen'); } catch (_) { wakeLock = null; }
    const url = URL.createObjectURL(new Blob(['(' + engineMain.toString() + ')()'], { type: 'text/javascript' }));
    try { worker = new Worker(url); } catch (e) {
      S.importing = null; $('#iprog').classList.add('hidden');
      S.lastImport = { results: [], errors: [{ name: 'Import', err: "Impossible de lancer l'import : " + e.message }] };
      return go('imports');
    }
    const finish = async () => {
      worker.terminate(); worker = null; URL.revokeObjectURL(url);
      S.importing = null;
      $('#iprog').classList.add('hidden');
      try { if (wakeLock) await wakeLock.release(); } catch (_) { /* ignoré */ }
      S.inv = {};
      await loadAll();
    };
    worker.onmessage = async ev => {
      const d = ev.data;
      if (d.type === 'progress') {
        Object.assign(S.importing, d);
        const pct = d.phase === 'scan' ? (100 * d.done) / Math.max(1, d.total) : (100 * d.bytes) / Math.max(1, d.totalBytes);
        $('#iprog i').style.width = pct + '%';
        const now = Date.now();
        if (now - progT > 150) { progT = now; const box = $('#progress'); if (box) { box.innerHTML = progressHTML(S.importing); applyWidths(box); } }
      } else if (d.type === 'ask') {
        const q = d.q;
        const v = await dialog({
          title: 'À quel compte appartient ce fichier ?',
          text: `« ${q.zip} » ne contient pas le pseudo du compte (fichier renommé ou partie sans informations personnelles).`,
          buttons: [...q.options.map(o => ({ label: '@' + o, value: o, cls: 'pri' })), { label: 'Autre pseudo (saisi ci-dessus)', value: '$input' }, { label: 'Ignorer ce fichier', value: null }],
          input: 'Autre pseudo',
        });
        worker.postMessage({ type: 'answer', id: d.id, value: v });
      } else if (d.type === 'done') {
        await finish();
        S.lastImport = d.res;
        const accs = d.res.results.map(r => r.acc);
        if (accs.length === 1) S.sel = accs[0];
        else if (S.accounts.length > 1) S.sel = 'all';
        go('imports');
        toast(d.res.results.length ? 'Import terminé' : 'Aucun export importé');
      } else if (d.type === 'error') {
        await finish();
        S.lastImport = { results: [], errors: [{ name: 'Import', err: d.message }] };
        go('imports');
      }
    };
    worker.onerror = async e => {
      e.preventDefault();
      await finish();
      S.lastImport = { results: [], errors: [{ name: 'Import', err: e.message || 'Erreur inattendue (mémoire insuffisante ?)' }] };
      go('imports');
    };
    worker.postMessage({ type: 'import', files: [...files] });
  }

  /* ================= Recherche ================= */
  function openSearch() {
    const sh = sheet('Chercher une personne');
    sh.body.innerHTML = `<label class="search">${ICON.search}<input type="search" placeholder="Pseudo ou nom affiché" autocomplete="off" autocapitalize="off" spellcheck="false"></label><div id="sres"></div>`;
    const inp = $('input', sh.body), box = $('#sres', sh.body);
    const users = new Set();
    for (const a of S.accounts) for (const u of knownUsers(a.u)) users.add(u);
    for (const a of S.accounts) for (const u of S.A[a.u].byUser.keys()) users.add(u);
    const all = [...users];
    const draw = () => {
      const q = inp.value.trim().replace(/^@/, '').toLowerCase();
      if (!q) {
        const top = scores().slice(0, 10);
        box.innerHTML = top.length ? `<p class="sec">Ton cercle réel</p><div class="plist">${top.map(s => `<button class="prow" data-u="${esc(s.u)}">${avatar(s.u)}<div class="main"><div class="t">@${esc(s.u)}</div><div class="s">${esc(scoreLine(s))}</div></div></button>`).join('')}</div>` : '<p class="hint">Tape un pseudo.</p>';
        return;
      }
      const nq = E.norm(q);
      const us = all.filter(u => u.toLowerCase().includes(q) || (nq && E.norm(u).includes(nq))).sort((a, b) => (a.toLowerCase().startsWith(q) ? 0 : 1) - (b.toLowerCase().startsWith(q) ? 0 : 1) || a.length - b.length).slice(0, 50);
      const ths = [];
      for (const a of S.accounts) for (const t of S.A[a.u].threads) if (nq && (E.norm(t.title).includes(nq) || E.norm(t.other).includes(nq))) ths.push([a.u, t]);
      box.innerHTML = (us.length ? `<div class="plist">${us.map(u => `<button class="prow" data-u="${esc(u)}">${avatar(u)}<div class="main"><div class="t">@${esc(u)}</div><div class="s">${esc(statusSummary(u))}</div></div></button>`).join('')}</div>` : '') +
        (ths.length ? `<p class="sec">Conversations</p><div class="plist">${ths.slice(0, 20).map(([acc, t]) => `<button class="prow" data-tacc="${esc(acc)}" data-t="${esc(t.t)}">${avatar(t.other || t.t)}<div class="main"><div class="t">${esc(t.title || t.other)}</div><div class="s">${pl(t.n, 'message', 'messages')} · ${t._u ? '@' + esc(t._u) : t.group ? 'groupe' : 'non reliée'}${S.accounts.length > 1 ? ' · ' + esc(accLabel(acc)) : ''}</div></div></button>`).join('')}</div>` : '') ||
        '<p class="empty">Aucun résultat.</p>';
    };
    inp.addEventListener('input', draw);
    box.addEventListener('click', e => {
      const t = e.target.closest('[data-tacc]');
      if (t) {
        const acc = t.dataset.tacc, th = S.A[acc].threads.find(z => z.t === t.dataset.t);
        if (th._u) openPerson(th._u); else if (!th.group) pickUser(acc, th, refreshBehind); else toast('Conversation de groupe.');
      }
    });
    draw();
    setTimeout(() => inp.focus(), 250);
  }

  /* ================= Événements ================= */
  function emptyView(text) {
    main.innerHTML = `<div class="view empty"><p>${esc(text)}</p><p><button class="btn pri" data-act="pick">${ICON.upload}Importer</button></p></div>`;
  }
  function refreshBehind() {
    if (S.view === 'donnees') viewData(); else if (S.view !== 'imports') render();
    for (const s of sheets) if (s.refresh && !s.closed) s.refresh();
  }

  document.addEventListener('click', async e => {
    if (Date.now() - swallowClick < 350 && e.target.closest('.vrow')) return;
    const t = e.target;
    const nav = t.closest('#nav button');
    if (nav) return go(nav.dataset.v);
    const accBtn = t.closest('[data-acc]:not([data-act]):not([data-label])');
    if (accBtn && (accBtn.closest('#switch') || accBtn.classList.contains('tile'))) {
      S.sel = accBtn.dataset.acc; S.scoreCache = null; render(); return;
    }
    const row = t.closest('.vrow');
    if (row && S.vl && row._i >= 0) return openPerson(S.vl.items[row._i].u);
    const cat = t.closest('[data-cat]');
    if (cat) { S.rel.cat = cat.dataset.cat; S.rel.q = ''; S.rel.tag = 'all'; return go('relations'); }
    const rc = t.closest('[data-rcat]');
    if (rc) { S.rel.cat = rc.dataset.rcat; $$('#rcats .chip').forEach(c => c.classList.toggle('on', c === rc)); main.scrollTop = 0; return refreshList(); }
    const rt = t.closest('[data-rtag]');
    if (rt) { S.rel.tag = rt.dataset.rtag; $$('[data-rtag]').forEach(c => c.classList.toggle('on', c === rt)); return refreshList(); }
    const pu = t.closest('.prow[data-u]');
    if (pu && !pu.closest('[data-pick]')) return openPerson(pu.dataset.u);
    const raw = t.closest('[data-raw]');
    if (raw) return rawSheet(raw.dataset.s, raw.dataset.raw);
    const lab = t.closest('[data-label]');
    if (lab) {
      const a = S.A[lab.dataset.acc].a;
      a.label = a.label === lab.dataset.label ? null : lab.dataset.label;
      await E.putOne(S.db, 'accounts', a);
      return render();
    }
    const del = t.closest('[data-del]');
    if (del) {
      const ok = await dialog({ title: 'Supprimer cet export ?', text: "Ses données seront effacées de l'appli. Tes étiquettes et liens manuels sont gardés.", buttons: [{ label: 'Supprimer', value: true, cls: 'danger' }, { label: 'Annuler', value: false }] });
      if (!ok) return;
      await E.deleteSnapshot(S.db, del.dataset.del);
      const accLeft = (await E.getAll(S.db, 'snaps')).some(s => s.acc === del.dataset.del.split('|')[0]);
      if (!accLeft) await deleteKey('accounts', del.dataset.del.split('|')[0]);
      S.inv = {};
      await loadAll();
      toast('Export supprimé');
      return render();
    }
    const act = t.closest('[data-act]');
    if (!act) return;
    const a = act.dataset.act;
    if (a === 'pick') return $('#file').click();
    if (a === 'sort') { const k = Object.keys(SORTS); S.rel.sort = k[(k.indexOf(S.rel.sort) + 1) % k.length]; $('#rsort').textContent = SORTS[S.rel.sort]; return refreshList(); }
    if (a === 'copy') { if (S.vl) copyText(S.vl.items.map(i => '@' + i.u).join('\n'), `Liste de ${pl(S.vl.items.length, 'pseudo', 'pseudos')}`); return; }
    if (a === 'threads') return threadsSheet(act.dataset.acc);
    if (a === 'persist') { const ok = await navigator.storage.persist(); toast(ok ? 'Données protégées' : 'Le navigateur a refusé (installe l\'appli puis réessaie)'); return storageInfo(); }
    if (a === 'install' && S.installEvt) { S.installEvt.prompt(); S.installEvt = null; return; }
    if (a === 'wipe') {
      const ok = await dialog({ title: 'Tout effacer ?', text: 'Toutes les données importées, étiquettes et liens manuels seront supprimés de ce téléphone. Impossible à annuler.', buttons: [{ label: 'Tout effacer', value: true, cls: 'danger' }, { label: 'Annuler', value: false }] });
      if (!ok) return;
      S.db.close();
      await new Promise(r => { const q = indexedDB.deleteDatabase('miroir'); q.onsuccess = q.onerror = q.onblocked = () => r(); });
      S.db = await E.openDB();
      S.inv = {}; S.lastImport = null;
      await loadAll();
      toast('Tout est effacé');
      return go('accueil');
    }
    const sh = sheets[sheets.length - 1];
    if (a === 'tag' && sh) {
      const next = await setTag(sh.tagAccs, sh.u, act.dataset.tag);
      $$('.tagbtn', sh.el).forEach(b => b.classList.toggle('on', b.dataset.tag === next));
      toast(next ? (next === 'drop' ? 'Marqué à désabonner' : 'Marqué à garder') : 'Étiquette retirée');
      if (S.view === 'relations') drawRows(true);
      return;
    }
    if (a === 'moretl' && sh) { $('#tl', sh.el).innerHTML = sh.evs.map(tlItem).join(''); act.remove(); return; }
    if (a === 'linkthread') return pickThread(act.dataset.acc, act.dataset.u, refreshBehind);
    if (a === 'unlink') { await saveLink(act.dataset.acc, act.dataset.t, ''); toast('Lien retiré'); return refreshBehind(); }
    if (a === 'confirm') { await saveLink(act.dataset.acc, act.dataset.t, act.dataset.u); toast('Lien confirmé'); return refreshBehind(); }
  });
  main.addEventListener('input', e => {
    if (e.target.id === 'rq') { S.rel.q = e.target.value; refreshList(); }
  });
  $('#btn-search').addEventListener('click', () => { if (!S.accounts.length) return toast("Importe d'abord une archive."); openSearch(); });
  $('#file').addEventListener('change', e => { const f = [...e.target.files]; e.target.value = ''; startImport(f); });
  $('#btn-update').addEventListener('click', () => { if (S.waiting) { S.updating = true; S.waiting.postMessage('skip'); } });
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); S.installEvt = e; if (S.view === 'imports') render(); });

  function registerSW() {
    if (!('serviceWorker' in navigator)) return;
    if (!(location.protocol === 'https:' || /^(localhost|127\.0\.0\.1)$/.test(location.hostname))) return;
    navigator.serviceWorker.register('./sw.js').then(reg => {
      const show = w => { S.waiting = w; $('#update').classList.remove('hidden'); };
      if (reg.waiting && navigator.serviceWorker.controller) show(reg.waiting);
      reg.addEventListener('updatefound', () => {
        const w = reg.installing;
        if (w) w.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) show(w); });
      });
      setInterval(() => reg.update().catch(() => {}), 3600 * 1000);
    }).catch(() => { /* aperçu sans script hors ligne */ });
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (S.updating) location.reload(); });
  }

  (async function init() {
    try { S.db = await E.openDB(); } catch (e) {
      main.innerHTML = `<div class="empty"><p>Stockage local indisponible : ${esc(e.message || e)}</p><p class="faint">La navigation privée bloque souvent ce stockage. Ouvre l'appli dans un onglet normal.</p></div>`;
      return;
    }
    await loadAll();
    render();
    registerSW();
  })();
})();
