/* Miroir 5.3 — module Facebook (interface).
 * Créé au lancement par app.js avec la boîte à outils commune (U) et les fonctions du moteur Facebook (T).
 * Mêmes 4 places en bas que les autres plateformes : Accueil (dont la chronologie du compte), Activité (réactions, commentaires,
 * publications, recherches, Marketplace, vus récemment), Amis (liste, demandes, départs, évolution) et Publicité (annonceurs,
 * centres d'intérêt, activité hors Facebook). Les messages sont dans la plateforme Messenger.
 * Règle d'honnêteté : Meta ne dit pas toujours à qui s'adresse une réaction ou un commentaire. Quand le nom manque, rien n'est
 * deviné : l'élément compte dans les totaux, pas dans la fiche d'une personne.
 * Tout ce qui nomme une personne, un groupe ou reprend un texte porte la classe pii : le mode discret le floute. */
function facebookUI(U, T) {
  'use strict';
  const { S, E, $, $$, esc, n, pl, fd, fdt, size, DAYF, ICON, main, sheet, toast, applyWidths, drawBars, heatHTML, placeHourLabels, moreList, avatar } = U;
  const st = (S.P.facebook = { acc: null, agg: null, tab: 'close', q: '', corpus: null, vocab: null, kind: 'all' });
  const fdm = tm => (tm ? fd(tm / 1000) : 'date inconnue');
  const fdtm = tm => (tm ? fdt(tm / 1000) : 'date inconnue');
  const fdk = k => (k ? fd(new Date(k + 'T12:00:00').getTime() / 1000) : '—');
  const dayTitle = dk => DAYF.format(new Date(dk + 'T12:00:00'));
  const P = s => `<span class="pii">${esc(s)}</span>`;
  const range = (a, b) => (a ? (fdm(a) === fdm(b) ? `le ${fdm(a)}` : `du ${fdm(a)} au ${fdm(b)}`) : '');
  const span = o => range(o.first, o.last);
  const cap = s => s.replace(/^./, c => c.toUpperCase());
  const applyHeights = root => { $$('[data-hh]', root).forEach(e => { e.style.height = Math.max(0, Math.min(100, +e.dataset.hh)) + '%'; }); };
  const fill = root => { applyWidths(root); applyHeights(root); };
  const LOGO = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8.5"/><path d="M12.2 20.4v-9.2c0-1.9 1-2.9 3-2.9M9.5 13h5"/></svg>';
  const IC = {
    act: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12h4l3-8 4 16 3-8h4"/></svg>',
    ppl: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.6-3.6 3.3-5.5 6.5-5.5s5.9 1.9 6.5 5.5"/><path d="M16 4.8a3.5 3.5 0 0 1 0 6.4M18.5 14.8c1.7.8 2.8 2.5 3 5.2"/></svg>',
    ads: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 10v4h3l8 4V6L7 10z"/><path d="M18.5 9.5a4 4 0 0 1 0 5M8 14.5 9.5 20"/></svg>',
  };
  const EMO = { LIKE: '👍', LOVE: '❤️', HAHA: '😆', WOW: '😮', SAD: '😢', ANGRY: '😡', CARE: '🥰', AUTRE: '' };

  /* ---------- Données ---------- */
  async function load() {
    const r = await T.load(S.db);
    st.acc = r ? r.acc : null; st.agg = r ? r.agg : null;
    st.corpus = null; st.vocab = null;
  }
  const hasData = () => !!(st.acc && st.agg);
  function summary() {
    if (!hasData()) return 'Pas encore importé';
    const A = st.agg, L = [];
    if (A.react.n) L.push(pl(A.react.n, 'réaction', 'réactions'));
    if (A.comments.n) L.push(pl(A.comments.n, 'commentaire', 'commentaires'));
    if (A.net && A.net.F) L.push(pl(A.net.F.length, 'ami', 'amis'));
    return L.join(' · ') || 'Archive sans activité';
  }
  const switchOpts = () => [];
  async function setFilter() { /* Facebook : pas de filtre rapide */ }
  const nav = { accueil: ['Accueil'], relations: ['Activité', IC.act], activite: ['Amis', IC.ppl], anecdotes: ['Publicité', IC.ads] };
  const SLOT = { activity: 'relations', friends: 'activite', ads: 'anecdotes' };
  function view(v) {
    if (!hasData()) { main.innerHTML = `<div class="view empty"><p>Pas encore de données Facebook.</p><p class="faint">Demande ton archive au format JSON (pas HTML) : le guide explique où.</p><p><button class="btn pri" data-act="pick">${ICON.upload}Importer mon archive Facebook</button></p><p><button class="btn" data-act="guide">Comment obtenir mon archive ?</button></p></div>`; return; }
    ({ accueil: home, relations: activity, activite: friends, anecdotes: ads })[v]();
  }
  function goSlot(name, after) { const v = SLOT[name]; if (S.view !== v) { U.go(v); if (after) setTimeout(after, 60); } else if (after) after(); }
  const jump = (slot, sec) => goSlot(slot, () => { const el = document.getElementById('fb-' + sec); if (el) el.scrollIntoView({ block: 'start' }); });

  /* ---------- Morceaux communs ---------- */
  const kvn = (v, one, many) => `<div><b>${n(v)}</b><span>${v > 1 ? many : one}</span></div>`;
  function hbars(entries) {
    const max = Math.max(1, ...entries.map(e => e[1]));
    return `<div class="hbars">${entries.map(([l, v, pii]) => `<div class="hb"><span class="hl${pii ? ' pii' : ''}">${esc(l)}</span><span class="ht"><i data-w="${(100 * v) / max}"></i></span><span class="hv num">${n(v)}</span></div>`).join('')}</div>`;
  }
  function hoursHTML(hours, unit) {
    const max = Math.max(1, ...hours), tot = hours.reduce((a, b) => a + b, 0), night = hours.slice(0, 5).reduce((a, b) => a + b, 0), bi = hours.indexOf(Math.max(...hours));
    return `<div class="hours" role="img" aria-label="Répartition sur 24 heures">${hours.map((v, h) => `<span class="hc${h < 6 || h >= 22 ? ' nt' : ''}${h === bi ? ' pk' : ''}" title="${h} h : ${v}"><i data-hh="${(100 * v) / max}"></i></span>`).join('')}</div>
      <div class="hours-ax"><span>0 h</span><span>6 h</span><span>12 h</span><span>18 h</span><span>23 h</span></div>
      ${tot ? `<p class="faint">Pic vers ${bi} h. ${Math.round((100 * night) / tot)} % ${esc(unit || '')} entre minuit et 5 h.</p>` : ''}`;
  }
  const frow = (t, s, end, pii) => `<div class="frow cmt"><div class="main"><div class="t${pii ? ' pii' : ''}">${t}</div><div class="faint">${s}</div></div>${end ? `<div class="end num">${end}</div>` : ''}</div>`;
  const touches = p => [p.r ? pl(p.r, 'réaction', 'réactions') : '', p.c ? pl(p.c, 'commentaire', 'commentaires') : '', p.w ? pl(p.w, 'publication sur son profil', 'publications sur son profil') : '', p.tg ? pl(p.tg, 'identification', 'identifications') : ''].filter(Boolean).join(' · ');
  // Lien avec cette personne, d'après les dernières listes : une liste absente de l'archive ne dit rien
  const relOf = p => (p.fr != null ? `Ami${p.fr ? ' depuis le ' + fdm(p.fr) : ''}` : p.rm != null ? `Retiré de tes amis${p.rm ? ' le ' + fdm(p.rm) : ''}` : p.rs != null ? 'Demande envoyée, sans réponse' : p.rd != null ? 'Demande reçue' : p.rj != null ? 'Demande refusée' : p.fg != null ? 'Tu suis ce compte' : p.fo != null ? 'Abonné à ton compte' : st.agg.net && st.agg.net.F ? 'Pas dans tes amis' : '');
  const prow = (name, sub, end) => `<button class="prow" data-fbp="${esc('n:' + name)}">${avatar(name)}<div class="main"><div class="t">${P(name)}</div><div class="s">${sub}</div></div>${end ? `<span class="end num">${end}</span>` : ''}</button>`;

  /* ---------- Accueil ---------- */
  const TL = { since: () => 'Inscription sur Facebook', friend: x => `Ton plus ancien ami encore là : ${P(x[2])}`, post: () => 'Première publication de l\'archive', comment: () => 'Premier commentaire de l\'archive', react: () => 'Première réaction de l\'archive', search: () => 'Première recherche de l\'archive',
    day: x => `Journée record : ${pl(x[2], 'action', 'actions')}`, year: x => `Ton année la plus active : ${pl(x[2], 'action', 'actions')}` };
  function home() {
    const A = st.agg, C = A.clock, N = A.net, F = N && N.F;
    let h = `<div class="view tt meta">${U.backupReminder()}<div class="hero"><div class="who"><span class="badge acc">Facebook</span>${A.since ? `<span class="faint">inscription le ${fdm(A.since)}</span>` : ''}</div>`;
    if (A.react.n) h += `${U.bigNum(A.react.n)}<div class="sub">${A.react.n > 1 ? 'réactions données' : 'réaction donnée'} · ${span(A.react)}</div>`;
    else if (F) h += `${U.bigNum(F.length)}<div class="sub">${F.length > 1 ? 'amis' : 'ami'} · liste du ${fdk(N.date)}</div>`;
    else h += `${U.bigNum(C.n)}<div class="sub">${C.n > 1 ? 'actions datées' : 'action datée'}</div>`;
    h += '</div>';
    const tiles = [];
    if (F) tiles.push(`<button class="tile" data-fbtab="friends"><span class="l">Amis</span><span class="v">${n(F.length)}</span><span class="d">liste du ${fdk(N.date)}</span></button>`);
    if (A.comments.n) tiles.push(`<button class="tile" data-fbgo="activity|commentaires"><span class="l">Commentaires</span><span class="v">${n(A.comments.n)}</span><span class="d">depuis le ${fdm(A.comments.first)}</span></button>`);
    if (A.posts.n) tiles.push(`<button class="tile" data-fbgo="activity|publications"><span class="l">Publications</span><span class="v">${n(A.posts.n)}</span><span class="d">depuis le ${fdm(A.posts.first)}</span></button>`);
    if (A.ads.n) tiles.push(`<button class="tile" data-fbgo="ads|annonceurs"><span class="l">Annonceurs</span><span class="v">${n(A.ads.n)}</span><span class="d">ont tes informations</span></button>`);
    if (A.off) tiles.push(`<button class="tile" data-fbgo="ads|hors"><span class="l">Activité hors Facebook</span><span class="v">${n(A.off.n)}</span><span class="d">${pl(A.off.nSources, 'source extérieure', 'sources extérieures')}</span></button>`);
    if (A.searches.n) tiles.push(`<button class="tile" data-fbgo="activity|recherches"><span class="l">Recherches</span><span class="v">${n(A.searches.n)}</span><span class="d">${pl(A.searches.distinct, 'différente', 'différentes')}</span></button>`);
    if (tiles.length > 1) h += `<div class="row2">${tiles.slice(0, tiles.length - (tiles.length % 2)).join('')}</div>`;
    h += U.homeQuip([['nuit', { n: C.night, tot: C.n || 1, quoi: 'actions' }], ['annonceurs', { n: A.ads.n }], ['pistage', { n: A.off ? A.off.n : 0, src: A.off ? A.off.nSources : 0, chez: 'Facebook' }], ['rafale', { n: C.bestDay ? C.bestDay.n : 0, quoi: 'actions' }]]);
    if (A.people.length) h += `<div class="card" id="fb-proches"><h2>Avec qui tu interagis</h2><p class="faint">Tes réactions, commentaires et identifications, quand Facebook dit à qui ils s'adressent. Les messages sont à part, dans Messenger.</p><div class="plist">${moreList(A.people.slice(0, 100).map(id => { const p = A.P[id]; return prow(p.name, touches(p), n(p.n)); }), 5)}</div></div>`;
    const L = T.timeline(A);
    if (L.length) h += `<div class="card" id="fb-chronologie"><h2>Chronologie</h2><ul class="tl">${L.reverse().map(x => `<li><span class="when">${x[1] === 'year' ? esc(x[3]) : fdm(x[0])}</span><span class="what">${TL[x[1]](x)}</span></li>`).join('')}</ul>
      ${A.years.length > 1 ? `<h3 class="sec">Année par année</h3><div class="plist">${moreList(A.years.slice().reverse().map(y => frow(esc(y[0]), [y[1] ? pl(y[1], 'réaction', 'réactions') : '', y[2] ? pl(y[2], 'commentaire', 'commentaires') : '', y[3] ? pl(y[3], 'publication', 'publications') : '', y[4] ? pl(y[4], 'recherche', 'recherches') : ''].filter(Boolean).join(' · '), n(y[1] + y[2] + y[3] + y[4]))), 5)}</div>` : ''}</div>`;
    if (C.n) h += `<div class="card"><h2>Ton horloge Facebook</h2><p class="faint">Réactions, commentaires, publications et recherches, heure du téléphone.</p>${hoursHTML(C.hours, 'de tes actions')}</div>`;
    main.innerHTML = h + U.yearTile() + coverHTML() + '</div>';
    fill(main);
  }
  // Ce que couvre l'archive : la vraie période de chaque liste, et ce qui n'est jamais lu
  function coverHTML() {
    const A = st.agg, N = A.net, line = (l, k, one, many) => (A.n[k] ? `<div class="frow"><div class="main"><div class="t">${l}</div><div class="faint">${pl(A.n[k], one, many)}, ${range(A.period[k][0], A.period[k][1])}</div></div></div>` : '');
    const L = [line('Réactions', 'R', 'réaction', 'réactions'), line('Commentaires', 'C', 'commentaire', 'commentaires'), line('Publications', 'P', 'publication', 'publications'), line('Recherches', 'Q', 'recherche', 'recherches'), line('Marketplace', 'M', 'élément', 'éléments'), line('Vus récemment', 'V', 'élément', 'éléments'), line('Publicités touchées', 'I', 'interaction', 'interactions'), line('Activité hors Facebook', 'O', 'évènement', 'évènements')].filter(Boolean);
    if (N && N.snaps.length) L.push(`<div class="frow"><div class="main"><div class="t">Amis</div><div class="faint">${pl(N.snaps.length, 'liste datée', 'listes datées')}, la dernière du ${fdk(N.date)}</div></div></div>`);
    return `<div class="card" id="fb-couverture"><h2>Ce que couvre ton archive</h2><p class="faint">Chaque liste a sa propre période. Miroir additionne les exports sans doublon (${pl((st.acc.imports || []).length, 'import', 'imports')} jusqu'ici).</p><div class="plist">${L.join('') || '<p class="faint">Aucune liste datée.</p>'}</div>
      <p class="faint">Jamais ouverts : sécurité et connexions, adresses IP, paiements, lieux, carnets d'adresses, photos et vidéos.</p></div>`;
  }

  /* ---------- Activité ---------- */
  const SECS = [['reactions', 'Réactions'], ['commentaires', 'Commentaires'], ['publications', 'Publications'], ['recherches', 'Recherches'], ['marketplace', 'Marketplace'], ['vus', 'Vus récemment'], ['horloge', 'Horloge']];
  function activity() {
    const A = st.agg, R = A.react, Cm = A.comments, Po = A.posts, Q = A.searches, M = A.market, V = A.viewed, C = A.clock;
    const has = { reactions: R.n, commentaires: Cm.n, publications: Po.n, recherches: Q.n, marketplace: M.n, vus: V.n, horloge: C.n };
    let h = `<div class="view tt meta"><h1 class="ttl">Activité</h1><p class="lede">Ce que tu fais sur Facebook, liste par liste, avec la vraie période de chacune.</p><div class="chips jump">${SECS.filter(([k]) => has[k]).map(([k, l]) => `<button class="chip" data-fbgo="activity|${k}">${l}</button>`).join('')}</div>`;
    if (!Object.values(has).some(Boolean)) h += '<p class="empty">Aucune activité dans tes exports.</p>';
    if (R.n) h += `<div class="card" id="fb-reactions"><h2>Réactions</h2><p class="faint">${pl(R.n, 'réaction', 'réactions')} ${span(R)}.</p>${hbars(R.codes.map(([k, v]) => [`${EMO[k] ? EMO[k] + ' ' : ''}${T.REACT_FR[k]}`, v]))}
        ${R.what.length > 1 ? `<h3 class="sec">Sur quoi</h3>${hbars(R.what.map(([k, v]) => [cap(k), v]))}` : ''}<h3 class="sec">Mois par mois</h3><div class="chart" id="fbr-m"></div>
        ${R.generic ? `<p class="faint">${pl(R.generic, 'réaction vient', 'réactions viennent')} du fichier générique de Meta, faute de fichiers numérotés pour cette période : ${R.generic > 1 ? 'elles comptent' : 'elle compte'} dans les totaux, sans dire à qui.</p>` : ''}</div>`;
    if (Cm.n) h += `<div class="card" id="fb-commentaires"><h2>Tes commentaires</h2><p class="faint">${pl(Cm.n, 'commentaire', 'commentaires')} ${span(Cm)}.</p><div class="chart" id="fbc-m"></div>
        <h3 class="sec">Les plus récents</h3><div class="plist">${moreList(Cm.recent.map(c => frow(esc(c[1]), `${fdtm(c[0])}${c[2] ? ' · chez ' + P(c[2]) : ''}${c[3] ? ' · groupe ' + P(c[3]) : ''}`, '', 1)), 5)}</div>
        ${Cm.words.length ? `<h3 class="sec">Tes mots</h3><div class="words">${Cm.words.slice(0, 24).map(([w, v]) => `<button class="word pii" data-fbsearch="${esc(w)}">${esc(w)} <b>${n(v)}</b></button>`).join('')}</div>` : ''}
        ${A.groups.length ? `<h3 class="sec">Groupes où tu participes</h3>${hbars(A.groups.slice(0, 10).map(([g, v]) => [g, v, 1]))}` : ''}</div>`;
    if (Po.n) h += `<div class="card" id="fb-publications"><h2>Tes publications</h2><p class="faint">${pl(Po.n, 'publication', 'publications')} ${span(Po)}. Ni les photos, ni les vidéos, ni les lieux ne sont gardés.</p>${hbars(Po.types.map(([k, v]) => [cap(T.TYPE_FR[k]), v]))}<div class="chart" id="fbp-m"></div>
        <h3 class="sec">Les plus récentes</h3><div class="plist">${moreList(Po.recent.map(p => frow(p[1] ? esc(p[1]) : 'Sans texte', `${fdm(p[0])} · ${{ photo: 'photo', video: 'vidéo', lien: 'lien', texte: 'texte' }[p[2]] || 'autre'}`, '', p[1] ? 1 : 0)), 5)}</div>${Po.sites.length ? `<h3 class="sec">Sites partagés</h3>${hbars(Po.sites)}` : ''}</div>`;
    if (Q.n) h += `<div class="card" id="fb-recherches"><h2>Tes recherches</h2><p class="faint">${pl(Q.n, 'recherche', 'recherches')} (${pl(Q.distinct, 'différente', 'différentes')}) ${span(Q)}.</p>
        <h3 class="sec">Les plus fréquentes</h3><div class="words">${Q.top.slice(0, 20).map(t => `<span class="word pii">${esc(t[0])} <b>${n(t[1])}</b></span>`).join('')}</div>
        <h3 class="sec">Les plus récentes</h3><div class="plist">${moreList(Q.recent.map(q => frow(esc(q[1]), fdtm(q[0]), '', 1)), 5)}</div><h3 class="sec">Mois par mois</h3><div class="chart" id="fbq-m"></div></div>`;
    if (M.n) h += `<div class="card" id="fb-marketplace"><h2>Marketplace</h2><div class="kv">${M.types.map(([k, v]) => kvn(v, ...T.MARKET_FR[k])).join('')}${M.viewed ? kvn(M.viewed, 'article consulté', 'articles consultés') : ''}</div><p class="faint">Le nom de l'article et la date, rien d'autre : ni prix, ni vendeur, ni lieu.</p>
        <div class="plist">${moreList(M.recent.map(m => frow(m[1] ? esc(m[1]) : 'Sans titre', `${fdm(m[0])} · ${{ vente: 'annonce', achat: 'achat', enregistre: 'enregistré', vu: 'consulté' }[m[2]] || 'autre'}`, '', m[1] ? 1 : 0)), 5)}</div></div>`;
    if (V.n) h += `<div class="card" id="fb-vus"><h2>Vus récemment</h2><p class="faint">Ce que Facebook note de tes dernières consultations : ${pl(V.n, 'élément', 'éléments')} ${span(V)}. Une consultation, pas une durée.</p>${hbars(V.cats)}
        ${V.recent.length ? `<h3 class="sec">Les plus récents</h3><div class="plist">${moreList(V.recent.map(v => frow(esc(v[1]), `${fdtm(v[0])} · ${esc(v[2])}`, '', 1)), 5)}</div>` : ''}</div>`;
    if (C.n) {
      const wd = new Array(7).fill(0);
      C.heat.forEach((v, i) => { wd[Math.floor(i / 24)] += v; });
      h += `<div class="card" id="fb-horloge"><h2>Ton horloge</h2><p class="faint">${pl(C.n, 'action datée', 'actions datées')}, heure du téléphone.${C.bestNight ? ` Nuit record : le ${esc(dayTitle(C.bestNight.dk))} (${pl(C.bestNight.n, 'action', 'actions')} entre minuit et 5 h).` : ''}</p>${hoursHTML(C.hours, 'de tes actions')}
        <h3 class="sec">Jours de la semaine</h3>${hbars(U.DAYS.map((d, i) => [d, wd[i]]))}<h3 class="sec">Jour × heure</h3>${heatHTML(C.heat, 'fbheat', 'actions')}</div>`;
    }
    main.innerHTML = h + '</div>';
    fill(main);
    placeHourLabels(main);
    for (const [id, o, unit] of [['fbr-m', R, 'réactions'], ['fbc-m', Cm, 'commentaires'], ['fbp-m', Po, 'publications'], ['fbq-m', Q, 'recherches']]) { const b = $('#' + id); if (b) drawBars(b, o.months, unit); }
  }

  /* ---------- Amis ---------- */
  const TABS = [['friends', 'Amis'], ['silent', 'Sans interaction'], ['asks', 'Demandes'], ['gone', 'Retirés'], ['follow', 'Abonnés et suivis'], ['evolution', 'Évolution']];
  function friends() {
    const N = st.agg.net;
    if (!N) { main.innerHTML = '<div class="view tt meta"><h1 class="ttl">Amis</h1><p class="empty">Aucune liste d\'amis ni de demandes dans tes exports.</p></div>'; return; }
    const len = L => (L ? L.length : 0), cnt = { friends: len(N.F), silent: len(st.agg.silent), asks: len(N.S) + len(N.D) + len(N.J), gone: len(N.X), follow: len(N.W) + len(N.G), evolution: N.snaps.length };
    const ok = TABS.filter(([k]) => cnt[k]);
    if (!ok.some(([k]) => k === st.tab)) st.tab = ok.length ? ok[0][0] : 'friends';
    const lede = { friends: 'Tes amis, du plus récent au plus ancien.', silent: 'Des amis sans une seule réaction, ni commentaire, ni identification de ta part dans l\'archive. Facebook ne dit pas toujours à qui tu réponds : une absence ici n\'est pas une preuve.', asks: 'Demandes envoyées, reçues et refusées.',
      gone: 'Les amis que tu as retirés, d\'après Facebook. Quelqu\'un qui t\'a retiré n\'y figure pas : cela se voit d\'un export à l\'autre, dans Évolution.', follow: 'Ceux qui te suivent sans être tes amis, et les comptes que tu suis.', evolution: 'Quand tes amis sont arrivés, et ce qui a changé d\'un export à l\'autre.' }[st.tab];
    main.innerHTML = `<div class="view tt meta"><h1 class="ttl">Amis</h1><p class="lede">${esc(lede)}</p>
      <div class="chips" role="tablist">${ok.map(([k, l]) => `<button class="chip${st.tab === k ? ' on' : ''}" data-fbtab="${k}" role="tab" aria-selected="${st.tab === k}">${l} <b>${n(cnt[k])}</b></button>`).join('')}</div>
      ${st.tab !== 'evolution' ? `<label class="search">${ICON.search}<input type="search" id="fbq" placeholder="Filtrer par nom" autocomplete="off" autocapitalize="off" spellcheck="false" value="${esc(st.q || '')}"></label>` : ''}<div id="fblist"></div></div>`;
    drawFriends();
  }
  function drawFriends() {
    const box = $('#fblist');
    if (!box) return;
    const A = st.agg, N = A.net, q = E.normText(st.q || '').trim(), match = nm => !q || E.normText(nm).includes(q);
    const rows = (L, f) => (L || []).filter(r => match(r[0])).map(r => prow(r[0], f(r)));
    const group = (t, L, f) => { const R = rows(L, f); return R.length ? `<h3 class="sec">${t} <span class="faint">${n(R.length)}</span></h3><div class="plist">${moreList(R, 20)}</div>` : ''; };
    let h = '';
    if (st.tab === 'friends') h = `<div class="plist">${moreList(rows(N.F, r => { const p = A.P['n:' + r[0]]; return `${r[1] ? 'depuis le ' + fdm(r[1]) : 'date inconnue'}${p && p.n ? ' · ' + touches(p) : ''}`; }), 30)}</div>`;
    else if (st.tab === 'silent') h = `<div class="plist">${moreList((A.silent || []).filter(match).map(nm => { const p = A.P['n:' + nm]; return prow(nm, p && p.fr ? 'ami depuis le ' + fdm(p.fr) : 'date inconnue'); }), 30)}</div>`;
    else if (st.tab === 'asks') h = group('Envoyées', N.S, r => 'le ' + fdm(r[1])) + group('Reçues', N.D, r => 'le ' + fdm(r[1])) + group('Refusées', N.J, r => 'le ' + fdm(r[1]));
    else if (st.tab === 'gone') h = `<div class="plist">${moreList(rows(N.X, r => 'retiré le ' + fdm(r[1])), 30)}</div>`;
    else if (st.tab === 'follow') h = group('Te suivent', N.W, r => 'depuis le ' + fdm(r[1])) + group('Tu suis', N.G, r => 'depuis le ' + fdm(r[1]));
    else h = evolutionHTML();
    box.innerHTML = h.includes('prow') || st.tab === 'evolution' ? h : '<p class="empty">Personne ici.</p>';
    fill(box);
    const c = $('#fbn-m', box);
    if (c) drawBars(c, N.months || {}, 'nouveaux amis');
  }
  function evolutionHTML() {
    const N = st.agg.net, L = L0 => L0.map(nm => `<button class="srow" data-fbp="${esc('n:' + nm)}">${P(nm)}<span class="end">›</span></button>`);
    let h = N.months && Object.keys(N.months).length ? `<div class="card"><h2>Tes amis dans le temps</h2><p class="faint">D'après la date de chaque amitié dans la dernière liste. Les amis partis avant l'export n'y figurent plus.</p><div class="chart" id="fbn-m"></div></div>` : '';
    h += `<div class="card"><h2>D'un export à l'autre</h2><p class="faint">${N.snaps.length > 1 ? `${pl(N.snaps.length, 'liste datée', 'listes datées')} : qui est arrivé et qui est parti entre deux.` : `Une seule liste pour l'instant (le ${fdk(N.date)}) : le prochain export montrera les arrivées et les départs.`}</p>`;
    for (const s of N.hist.slice().reverse()) {
      h += `<details class="fold"><summary>Du ${fdk(s.from)} au ${fdk(s.to)} : <b class="plus">+${n(s.plus.length)}</b> <b class="minus">−${n(s.minus.length)}</b></summary>${s.plus.length ? `<h3 class="sec">Arrivés</h3><div class="sublist">${moreList(L(s.plus), 15)}</div>` : ''}${s.minus.length ? `<h3 class="sec">Partis</h3><div class="sublist">${moreList(L(s.minus), 15)}</div>` : ''}
        ${s.renamed.length ? `<h3 class="sec">Ont changé de nom</h3><div class="sublist">${moreList(s.renamed.map(r => `<button class="srow" data-fbp="${esc('n:' + r[1])}"><span>${P(r[0])} → ${P(r[1])}</span><span class="end">›</span></button>`), 15)}</div>` : ''}</details>`;
    }
    return h + '</div>';
  }
  const PTL = { rs: 'Demande d\'ami envoyée', rd: 'Demande d\'ami reçue', fr: 'Vous devenez amis', fg: 'Tu commences à suivre ce compte', fo: 'Commence à te suivre', rj: 'Demande refusée', first: 'Première interaction de l\'archive', last: 'Dernière interaction', rm: 'Retiré de tes amis' };
  // Même nom dans Messenger : une piste, jamais un lien fait tout seul ; rien si plusieurs discussions portent ce nom
  function msTwin(p) { const o = S.P.messenger, L = o && o.agg ? Object.values(o.agg.P).filter(q => !q.g && !q.gone && !q.self && q.name === p.name) : []; return L.length === 1 ? L[0] : null; }
  function personSheet(id) {
    const p = st.agg.P[id];
    if (!p) return toast('Cette personne n\'est pas dans tes dernières listes.');
    const sh = sheet('Fiche'), tw = msTwin(p), L = T.chrono(p);
    sh.el.classList.add('pii-title', 'tt-fiche');
    let h = `<div class="ent-head">${avatar(p.name, true)}<div><div class="n pii">${esc(p.name)}</div><div class="u">${relOf(p)}</div></div></div>`;
    if (p.homo) h += '<p class="faint">Plusieurs de tes amis portent ce nom : Facebook ne donne rien pour les distinguer, leurs interactions sont réunies ici.</p>';
    h += p.n ? `<div class="kv">${kvn(p.r, 'réaction', 'réactions')}${kvn(p.c, 'commentaire', 'commentaires')}${p.tg ? kvn(p.tg, 'identification', 'identifications') : p.w ? kvn(p.w, 'publication sur son profil', 'publications sur son profil') : ''}</div>` : '<p class="faint">Aucune interaction de ta part retrouvée dans l\'archive.</p>';
    const rc = Object.entries(p.rc).filter(([k]) => T.REACT_FR[k]).sort((x, y) => y[1] - x[1]);
    if (rc.length) h += `<h3 class="sec">Tes réactions</h3><div class="words">${rc.map(([k, v]) => `<span class="word pub">${EMO[k] ? EMO[k] + ' ' : ''}${esc(T.REACT_FR[k])} <b>${n(v)}</b></span>`).join('')}</div>`;
    if (tw) h += `<h3 class="sec">Dans Messenger</h3><p class="faint">Une discussion porte le même nom : ${pl(tw.n, 'message', 'messages')}, le dernier le ${fdm(tw.last)}.</p><div class="actions"><button class="btn sm" data-fbms="${esc(tw.id)}">Voir sa fiche Messenger</button></div>`;
    if (L.length) h += `<h3 class="sec">Chronologie</h3><ul class="tl">${L.reverse().map(x => `<li><span class="when">${fdm(x[0])}</span><span class="what">${esc(PTL[x[1]])}</span></li>`).join('')}</ul>`;
    if (p.n > 1) h += '<h3 class="sec">Mois par mois</h3><div class="chart" id="fb-pm"></div>';
    sh.body.innerHTML = h;
    fill(sh.body);
    const c = $('#fb-pm', sh.body);
    if (c) drawBars(c, p.months, 'interactions');
  }

  /* ---------- Publicité ---------- */
  // Types d'évènement en français : deux noms techniques de même sens sont additionnés
  const evs = L => { const m = new Map(); for (const [e, v] of L) { const l = T.eventFr(e); m.set(l, (m.get(l) || 0) + v); } return [...m].sort((x, y) => y[1] - x[1]); };
  function ads() {
    const A = st.agg, D = A.ads, O = A.off, I = D.touch;
    let h = '<div class="view tt meta"><h1 class="ttl">Publicité</h1><p class="lede">Les annonceurs qui ont tes informations, ce que Facebook pense t\'intéresser, et ce que d\'autres applis et sites lui racontent.</p>';
    if (!D.n && !D.topics.length && !I.n && !O) h += '<p class="empty">Aucune information publicitaire dans tes exports.</p>';
    if (D.n) h += `<div class="card" id="fb-annonceurs"><h2>Annonceurs qui ont tes informations</h2><div class="kv">${kvn(D.n, 'annonceur', 'annonceurs')}</div><p class="faint">D'où ils les tiennent : leur liste de clients, visite de leur site ou de leur appli, passage en magasin.</p>${U.quipP(E.quip('annonceurs', { n: D.n }))}
        ${D.why.some(Boolean) ? hbars([['Liste de clients', D.why[0]], ['Site ou appli', D.why[1]], ['Magasin', D.why[2]]].filter(x => x[1])) : ''}<div class="plist">${moreList(D.list.map(a => frow(esc(a[0]), [a[1] & 1 ? 'liste de clients' : '', a[1] & 2 ? 'site ou appli' : '', a[1] & 4 ? 'magasin' : ''].filter(Boolean).join(' · ') || 'raison non précisée')), 8)}</div></div>`;
    if (I.n) h += `<div class="card" id="fb-touches"><h2>Publicités avec lesquelles tu as interagi</h2><p class="faint">${pl(I.n, 'interaction', 'interactions')} ${span(I)}.</p><div class="plist">${moreList(I.recent.map(i => frow(esc(i[1]), `${fdm(i[0])}${i[2] ? ' · ' + esc(i[2]) : ''}`)), 6)}</div></div>`;
    if (D.topics.length) h += `<div class="card" id="fb-interets"><h2>Tes centres d'intérêt, selon Facebook</h2><p class="faint">Déduits de ton activité pour choisir les publicités. Les étiquettes de profil (situation, études, santé…) ne sont pas gardées.</p><div class="words">${D.topics.slice(0, 120).map(t => `<span class="word pii">${esc(t)}</span>`).join('')}</div></div>`;
    if (O) h += `<div class="card" id="fb-hors"><h2>Activité hors Facebook</h2><p class="faint">Des applis, des sites et des magasins envoient à Meta ce que tu fais chez eux (visiter une page, acheter, ouvrir une appli…), même quand tu n'es pas sur Facebook.</p>
        <div class="kv">${kvn(O.n, 'évènement reçu', 'évènements reçus')}${kvn(O.nSources, 'source extérieure', 'sources extérieures')}${kvn(evs(O.events).length, 'type d\'évènement', 'types d\'évènement')}</div><p class="faint">${cap(span(O))}.</p>${U.quipP(E.quip('pistage', { n: O.n, src: O.nSources, chez: 'Facebook' }))}
        <h3 class="sec">Qui envoie le plus</h3><div class="plist">${moreList(O.sources.map(s => frow(esc(s[0]), `${esc(s[4].map(e => `${T.eventFr(e[0])} (${n(e[1])})`).join(', '))} · ${range(s[2], s[3])}`, n(s[1]))), 8)}</div><h3 class="sec">Types d'évènement</h3>${hbars(evs(O.events).slice(0, 12))}<h3 class="sec">Mois par mois</h3><div class="chart" id="fbo-m"></div></div>`;
    main.innerHTML = h + '</div>';
    fill(main);
    const c = $('#fbo-m');
    if (c) drawBars(c, O.months, 'évènements');
  }

  /* ---------- Recherche globale : commentaires, publications, recherches, personnes, Marketplace ---------- */
  const KINDS = [['all', 'Tout'], ['3', 'Personnes'], ['0', 'Commentaires'], ['1', 'Publications'], ['2', 'Recherches'], ['4', 'Marketplace']];
  async function openSearch(q0) {
    if (!hasData()) return toast("Importe d'abord une archive Facebook.");
    const sh = sheet('Rechercher dans Facebook');
    sh.body.innerHTML = `<label class="search">${ICON.search}<input type="search" id="fbsq" placeholder="Personne, commentaire, publication, recherche" autocomplete="off" autocapitalize="off" spellcheck="false"></label>
      <div class="chips small sopts"><button class="chip${S.ui.smode === 'contains' ? '' : ' on'}" data-fbsmode="word">Mot entier</button><button class="chip${S.ui.smode === 'contains' ? ' on' : ''}" data-fbsmode="contains">Contient</button><button class="chip${S.ui.fuzzy ? ' on' : ''}" data-fbsfuzzy aria-pressed="${!!S.ui.fuzzy}">Orthographe approchante</button></div>
      <div class="chips small">${KINDS.map(([k, l]) => `<button class="chip${st.kind === k ? ' on' : ''}" data-fbskind="${k}">${l}</button>`).join('')}</div><div id="fbsres"><p class="hint">Lecture du texte…</p></div>`;
    if (!st.corpus) st.corpus = await T.loadCorpus(S.db);
    const inp = $('#fbsq', sh.body);
    let tm = 0;
    const run = () => drawSearch(sh, inp.value);
    inp.addEventListener('input', () => { clearTimeout(tm); tm = setTimeout(run, 200); });
    sh.body.addEventListener('click', async e => {
      const md = e.target.closest('[data-fbsmode]'), fz = e.target.closest('[data-fbsfuzzy]'), kd = e.target.closest('[data-fbskind]');
      if (md) { S.ui.smode = md.dataset.fbsmode === 'contains' ? 'contains' : 'word'; $$('[data-fbsmode]', sh.body).forEach(z => z.classList.toggle('on', z === md)); }
      else if (fz) { S.ui.fuzzy = !S.ui.fuzzy; fz.classList.toggle('on', S.ui.fuzzy); fz.setAttribute('aria-pressed', String(S.ui.fuzzy)); }
      else if (kd) { st.kind = kd.dataset.fbskind; $$('[data-fbskind]', sh.body).forEach(z => z.classList.toggle('on', z === kd)); }
      else return;
      try { await E.kvSet(S.db, 'ui', S.ui); } catch (_) { /* ignoré */ }
      run();
    });
    if (q0) inp.value = q0;
    run();
    if (!q0) setTimeout(() => inp.focus(), 250);
  }
  function hlText(x, plan) {
    const ranges = plan ? E.hlRanges(x, plan).sort((a, b) => a[0] - b[0]) : [];
    let out = '', p = 0;
    for (const [a, b] of ranges) { if (a < p) continue; out += esc(x.slice(p, a)) + '<mark>' + esc(x.slice(a, b)) + '</mark>'; p = b; }
    return out + esc(x.slice(p));
  }
  function drawSearch(sh, q) {
    const box = $('#fbsres', sh.body), C = st.corpus;
    if (!box) return;
    if (!C || !C.off) { box.innerHTML = '<p class="empty">Rien à chercher pour l\'instant.</p>'; return; }
    if (!q.trim()) { box.innerHTML = `<p class="hint">${n(C.people.length)} personnes, ${n(C.items.length)} textes (commentaires, publications, recherches, Marketplace).</p>`; return; }
    const t0 = performance.now();
    if (S.ui.fuzzy && !st.vocab) st.vocab = E.buildVocab(C.text);
    const plan = E.searchPlan(q, { mode: S.ui.smode === 'contains' ? 'contains' : 'word', fuzzy: !!S.ui.fuzzy }, S.ui.fuzzy ? st.vocab : null);
    const R = E.searchIn(C, plan, st.kind === 'all' ? {} : { ci: +st.kind }), G = [[], [], [], [], []];
    for (const hh of R.hits) G[C.ci[hh.i]].push(C.ref[hh.i]);
    let html = `<p class="faint search-count">${pl(R.total, 'résultat', 'résultats')} · ${Math.round(performance.now() - t0)} ms</p>`;
    if (G[3].length) html += `<h3 class="sec">Personnes <span class="faint">${n(G[3].length)}</span></h3><div class="plist">${moreList(G[3].map(i => C.people[i]).filter(([id]) => st.agg.P[id]).map(([id, nm]) => `<button class="frow" data-fbp="${esc(id)}"><div class="main"><div class="t pii">${hlText(nm, plan)}</div><div class="faint">${relOf(st.agg.P[id]) || touches(st.agg.P[id])}</div></div><div class="end">›</div></button>`), 10)}</div>`;
    for (const [k, l] of [[0, 'Commentaires'], [1, 'Publications'], [2, 'Recherches'], [4, 'Marketplace']]) if (G[k].length) html += `<h3 class="sec">${l} <span class="faint">${n(G[k].length)}</span></h3><div class="plist">${moreList(G[k].map(i => C.items[i]).sort((x, y) => y[0] - x[0]).map(c => frow(hlText(c[1], plan), `${fdtm(c[0])}${k === 0 && c[2] ? ' · chez ' + P(c[2]) : ''}`, '', 1)), 10)}</div>`;
    box.innerHTML = R.total ? html : html + '<p class="empty">Aucun résultat. Essaie un mot plus court.</p>';
  }

  /* ---------- Réglages et import ---------- */
  function settingsHTML() {
    if (!st.acc) return '';
    const imps = (st.acc.imports || []).slice().reverse(), ad = (i, k) => +((i.added || {})[k]) || 0;
    return `<div class="card" id="fb-card"><h2><span class="h-ic">${LOGO}</span>Facebook</h2><p class="faint">${pl(imps.length, 'import', 'imports')} · ${esc(summary())}</p>
      <details class="fold"><summary>Imports Facebook (${n(imps.length)})</summary>${imps.map(i => `<div class="snap"><div class="main"><div>${esc(fdk(i.date))}${i.older ? ' <span class="badge">Plus ancien</span>' : ''}</div>
        <div class="faint">${pl((i.parts || []).length, 'fichier', 'fichiers')} · ${size(+i.size || 0)} · +${n(ad(i, 'R'))} réactions, +${n(ad(i, 'C'))} commentaires, +${n(ad(i, 'P'))} publications, +${n(ad(i, 'O'))} évènements hors Facebook${i.net && i.net.F != null ? ` · liste de ${pl(+i.net.F || 0, 'ami', 'amis')}` : ''}</div></div></div>`).join('')}
        <div class="actions"><button class="btn sm" data-fbrecalc>Recalculer les statistiques</button><button class="btn sm danger" data-fbwipe>Effacer Facebook</button></div></details></div>`;
  }
  function resultHTML(r) {
    const L = [], ad = r.added, kn = r.known;
    const line = (label, k, one, many, f) => { if (!r.seen[k]) return; const e = f ? 'e' : ''; L.push(`${label} : ${pl(ad[k], one, many)} ajouté${e}${ad[k] > 1 ? 's' : ''}${kn[k] ? `, ${n(kn[k])} déjà connu${e}${kn[k] > 1 ? 's' : ''}` : ''}`); };
    line('Réactions', 'R', 'réaction', 'réactions', 1);
    if (r.skipped) L.push('Réactions exportées deux fois par Meta : fichiers numérotés lus, copie générique laissée de côté');
    if (r.generic) L.push(`Réactions : fichier générique lu en secours, faute de fichiers numérotés${r.dupR ? ` (${pl(r.dupR, 'réaction déjà couverte écartée', 'réactions déjà couvertes écartées')})` : ''}`);
    if (r.replaced) L.push(`${pl(r.replaced, 'réaction d\'un ancien fichier générique remplacée', 'réactions d\'anciens fichiers génériques remplacées')} par les fichiers numérotés`);
    line('Commentaires', 'C', 'commentaire', 'commentaires'); line('Publications', 'P', 'publication', 'publications', 1); line('Recherches', 'Q', 'recherche', 'recherches', 1); line('Marketplace', 'M', 'élément', 'éléments'); line('Vus récemment', 'V', 'élément', 'éléments');
    line('Publicités touchées', 'I', 'interaction', 'interactions', 1); line('Activité hors Facebook', 'O', 'évènement', 'évènements');
    if (r.net) L.push(`Listes du ${fdk(r.date)} : ${[['F', 'ami', 'amis'], ['W', 'abonné', 'abonnés'], ['G', 'compte suivi', 'comptes suivis'], ['S', 'demande envoyée', 'demandes envoyées'], ['D', 'demande reçue', 'demandes reçues'], ['X', 'ami retiré', 'amis retirés']].filter(x => r.net[x[0]] != null).map(x => pl(r.net[x[0]], x[1], x[2])).join(', ')}`);
    if (r.adv) L.push(pl(r.adv, 'annonceur qui a tes informations', 'annonceurs qui ont tes informations'));
    if (r.undated) L.push(pl(r.undated, 'élément sans date lisible, écarté', 'éléments sans date lisible, écartés'));
    L.push(`Jamais ouverts : sécurité et connexions, paiements, lieux, contacts${r.shut ? ` (${pl(r.shut, 'fichier laissé fermé', 'fichiers laissés fermés')})` : ''}`);
    if (r.media) L.push(`${pl(r.media, 'média ignoré', 'médias ignorés')} sans être ouvert${r.media > 1 ? 's' : ''} (${size(r.mediaSize)})`);
    if (r.older) L.push('Archive plus ancienne que la dernière importée : rien de remplacé, seuls les éléments manquants ont été ajoutés');
    for (const e of r.errors || []) L.push('Illisible : ' + e);
    return `<div class="res"><b>Facebook</b> · export du ${esc(fdk(r.date))} · ${pl(r.parts, 'fichier', 'fichiers')} (${size(r.size)})<br><span class="faint">${L.map(esc).join('<br>')}</span></div>`;
  }

  /* ---------- Clics ---------- */
  async function click(t) {
    const g = sel => t.closest(sel);
    let x;
    if ((x = g('[data-fbp]'))) { personSheet(x.dataset.fbp); return true; }
    if ((x = g('[data-fbms]'))) { const ui = U.uiOf('messenger'); if (ui && ui.personSheet) ui.personSheet(x.dataset.fbms); return true; }
    if ((x = g('[data-fbgo]'))) { const [a, b] = x.dataset.fbgo.split('|'); jump(a, b); return true; }
    if ((x = g('[data-fbtab]'))) { st.tab = x.dataset.fbtab; st.q = ''; if (S.view !== SLOT.friends) U.go(SLOT.friends); else friends(); return true; }
    if ((x = g('[data-fbsearch]'))) { openSearch(x.dataset.fbsearch); return true; }
    if (g('[data-fbrecalc]')) { const r = await U.runTask('aggregate', { accs: [], mods: ['facebook'] }, { phase: 'final' }); toast(r && r.error ? 'Recalcul impossible : ' + r.error : 'Statistiques Facebook recalculées'); U.render(); return true; }
    if (g('[data-fbwipe]')) {
      const ok = await U.dialog({ title: 'Effacer Facebook ?', text: 'Réactions, commentaires, publications, recherches, listes d\'amis et informations publicitaires sont supprimés de ce téléphone. Messenger, Instagram et les autres plateformes ne bougent pas. Impossible à annuler, sauf avec une sauvegarde.', buttons: [{ label: 'Effacer', value: true, cls: 'danger' }, { label: 'Annuler', value: false }] });
      if (!ok) return true;
      const r = await U.runTask('mod', { plat: 'facebook', op: 'wipe' }, { phase: 'final', show: false });
      toast(r && r.error ? 'Effacement impossible : ' + r.error : 'Facebook effacé');
      U.go('reglages');
      return true;
    }
    return false;
  }
  main.addEventListener('input', e => { if (e.target.id === 'fbq') { st.q = e.target.value; drawFriends(); } });

  const guide = U.metaGuide('Facebook', '<li>Dans <b>Personnaliser les informations</b>, le plus simple est de tout laisser coché : Miroir n\'ouvre que ce qui lui sert, et Messenger est compris.</li>', '');
  return { id: 'facebook', label: 'Facebook', nav, switchLabel: 'Filtre', load, hasData, summary, switchOpts, setFilter, view, click, openSearch, settingsHTML, resultHTML, guide, personSheet, cardRows: () => (hasData() ? T.cardRows(st.agg) : []) };
}
facebookUI.VERSION = '5.3.0';
if (typeof self !== 'undefined') (self.MIROIR_UI = self.MIROIR_UI || {}).facebook = facebookUI;
