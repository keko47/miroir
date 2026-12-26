/* Miroir 5.7.1 — Instagram (interface). Sorti d'app.js en 5.7.1, sans rien changer à ce qu'il fait.
 * Créé au lancement par app.js avec la boîte à outils commune (U). 4 onglets : Accueil (dessiné par app.js), Relations, Activité, Anecdotes.
 * Relations et historique entre exports, comparaison des deux comptes, fiche d'une personne, messages et leur analyse, ce qu'Instagram sait,
 * liaison des conversations, bilan annuel, étiquettes, recherche d'une personne.
 * Ce que rend la dernière ligne est tout ce que le reste de l'appli en connaît : app.js l'appelle par IG. */
function instagramUI(U) {
  'use strict';
  const {
    S, E, $, $$, esc, n, pl, main, LG, $t, $k, word, LX, K, APP_VERSION, COL, DAYF, ICON, accLabel, applyWidths, avatar, bilanCard, copyText,
    dayLabel, derive, dialog, dice, dict, drawBars, drawHist, drawMulti, emoShow, emptyView, fd, fday, fdt, fmtDur, heatHTML, ht, igLink, igUrl,
    lg2, linkOf, monthLabel, moreList, multi, nbspFr, num, ovlHTML, ownNames, pct, placeHourLabels, platsWithData, quipP, refreshBehind, scope,
    sheet, size, sumTotals, toast, topConvData, vibrate
  } = U;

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
  const swiped = () => Date.now() - swallowClick < 350; // le doigt vient de finir un balayage : le clic qui suit n'en est pas un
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
  async function igRows() {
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

  return {
    SORTS, advSet, advSheet, batchSheet, bilanSheet, catItems, clockArr, clockCard, cmpList, compareSheet, contextSheet, convName, convNameOf,
    convOf, createLabel, daySheet, deepOf, diagText, dirCard, displayName, drawConvList, drawRows, evSheet, excludeLink, fillTools, ghostItems,
    histSheet, igResume, igRows, invOf, labRowHTML, labelDef, labelsSheet, liveInv, loadHist, lostItems, nameS, nameT, openConv, openPerson,
    openSearch, pickThread, rawSheet, refreshList, relink, reportSheet, reportText, runSearch, saveLink, scoreLine, scores, setTag, skelSheet,
    swiped, techHTML, threadsSheet, toggleLabel, toolsCard, triageSheet, userListSheet, viewActivity, viewRelations, yearsOf
  };
}
instagramUI.VERSION = '5.7.1';
