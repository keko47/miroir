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
  const { S, E, $, esc, n, pl, size, ICON, main, sheet, toast, drawBars, heatHTML, placeHourLabels, moreList, avatar, LG, LX, $t, $x, $k, word } = U;
  const { P, fdm, fdtm, fdk, range, cap, kvn, fill, hbars, hoursHTML, hlText, group } = U.K; // pièces communes (kit.js)
  const st = (S.P.facebook = { acc: null, agg: null, tab: 'close', q: '', corpus: null, vocab: null, kind: 'all' });
  const dayTitle = U.K.dayName; // sans majuscule : toujours au milieu d'une phrase
  const span = o => range(o.first, o.last);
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
    if (!hasData()) return $t('Pas encore importé');
    const A = st.agg, L = [];
    if (A.react.n) L.push(pl(A.react.n, 'réaction', 'réactions'));
    if (A.comments.n) L.push(pl(A.comments.n, 'commentaire', 'commentaires'));
    if (A.net && A.net.F) L.push(pl(A.net.F.length, 'ami', 'amis'));
    return L.join(' · ') || $t('Archive sans activité');
  }
  const switchOpts = () => [];
  async function setFilter() { /* Facebook : pas de filtre rapide */ }
  const nav = LG.keep(() => ({ accueil: [$t('Accueil')], relations: [$t('Activité'), IC.act], activite: [$t('Amis'), IC.ppl], anecdotes: [$t('Publicité'), IC.ads] }));
  const sens = { gens: 'activite', activite: 'relations' }; // l'onglet des gens, celui de l'activité : pour garder le même en changeant de plateforme
  const SLOT = { activity: 'relations', friends: 'activite', ads: 'anecdotes' };
  function view(v) {
    if (!hasData()) { main.innerHTML = `<div class="view empty"><p>${$t`Pas encore de données Facebook.`}</p><p class="faint">${$t`Demande ton archive au format JSON (pas HTML) : le guide explique où.`}</p><p><button class="btn pri" data-act="pick">${ICON.upload}${$t`Importer mon archive Facebook`}</button></p><p><button class="btn" data-act="guide">${$t`Comment obtenir mon archive ?`}</button></p></div>`; return; }
    ({ accueil: home, relations: activity, activite: friends, anecdotes: ads })[v]();
  }
  function goSlot(name, after) { const v = SLOT[name]; if (S.view !== v) { U.go(v); if (after) setTimeout(after, 60); } else if (after) after(); }
  const jump = (slot, sec) => goSlot(slot, () => { const el = document.getElementById('fb-' + sec); if (el) el.scrollIntoView({ block: 'start' }); });

  /* ---------- Morceaux communs ---------- */
  const frow = (t, s, end, pii) => `<div class="frow cmt"><div class="main"><div class="t${pii ? ' pii' : ''}">${t}</div><div class="faint">${s}</div></div>${end ? `<div class="end num">${end}</div>` : ''}</div>`;
  const touches = p => [p.r ? pl(p.r, 'réaction', 'réactions') : '', p.c ? pl(p.c, 'commentaire', 'commentaires') : '', p.w ? pl(p.w, 'publication sur son profil', 'publications sur son profil') : '', p.tg ? pl(p.tg, 'identification', 'identifications') : ''].filter(Boolean).join(' · ');
  // Lien avec cette personne, d'après les dernières listes : une liste absente de l'archive ne dit rien
  const relOf = p => (p.fr != null ? (p.fr ? $t`Ami depuis le ${fdm(p.fr)}` : $t('Ami')) : p.rm != null ? (p.rm ? $t`Retiré de tes amis le ${fdm(p.rm)}` : $t('Retiré de tes amis')) : p.rs != null ? $t('Demande envoyée, sans réponse') : p.rd != null ? $t('Demande reçue') : p.rj != null ? $t('Demande refusée') : p.fg != null ? $t('Tu suis ce compte') : p.fo != null ? $t('Abonné à ton compte') : st.agg.net && st.agg.net.F ? $t('Pas dans tes amis') : '');
  const prow = (name, sub, end) => `<button class="prow" data-fbp="${esc('n:' + name)}">${avatar(name)}<div class="main"><div class="t">${P(name)}</div><div class="s">${sub}</div></div>${end ? `<span class="end num">${end}</span>` : ''}</button>`;

  /* ---------- Accueil ---------- */
  const TL = { since: () => $t('Inscription sur Facebook'), friend: x => $t`Ton plus ancien ami encore là\u00a0: ${P(x[2])}`, post: () => $t('Première publication de l\'archive'), comment: () => $t('Premier commentaire de l\'archive'), react: () => $t('Première réaction de l\'archive'), search: () => $t('Première recherche de l\'archive'),
    day: x => $t`Journée record : ${pl(x[2], 'action', 'actions')}`, year: x => $t`Ton année la plus active : ${pl(x[2], 'action', 'actions')}` };
  function home() {
    const A = st.agg, C = A.clock, N = A.net, F = N && N.F;
    const [big, sub, per] = A.react.n ? [A.react.n, word(A.react.n, 'réaction donnée', 'réactions données'), span(A.react)] : F ? [F.length, word(F.length, 'ami', 'amis'), $t`liste du ${fdk(N.date)}`] : [C.n, word(C.n, 'action datée', 'actions datées'), ''];
    let h = '<div class="view tt meta">' + U.K.hero({ plat: 'facebook', badge: 'Facebook', who: A.since ? `<span class="faint">${$t`inscription le ${fdm(A.since)}`}</span>` : '', n: big, sub, per, months: A.react.n ? A.react.months : F ? null : C.months,
      quips: [['nuit', { n: C.night, tot: C.n || 1, quoi: $t('actions') }], ['annonceurs', { n: A.ads.n }], ['pistage', { n: A.off ? A.off.n : 0, src: A.off ? A.off.nSources : 0, chez: 'Facebook' }], ['rafale', { n: C.bestDay ? C.bestDay.n : 0, quoi: $t('actions') }]] });
    const K = U.K.tile;
    h += U.K.tiles([
      F && K('data-fbtab="friends"', $t('Amis'), n(F.length), $t`liste du ${fdk(N.date)}`),
      A.comments.n && K('data-fbgo="activity|commentaires"', $t('Commentaires'), n(A.comments.n), $t`depuis le ${fdm(A.comments.first)}`),
      A.posts.n && K('data-fbgo="activity|publications"', $t('Publications'), n(A.posts.n), $t`depuis le ${fdm(A.posts.first)}`),
      A.searches.n && K('data-fbgo="activity|recherches"', $t('Recherches'), n(A.searches.n), pl(A.searches.distinct, 'différente', 'différentes')),
      A.ads.n && K('data-fbgo="ads|annonceurs"', $t('Annonceurs'), n(A.ads.n), $t('ont tes informations'), { w: 1 }),
      A.off && K('data-fbgo="ads|hors"', $t('Activité hors Facebook'), n(A.off.n), pl(A.off.nSources, 'source extérieure', 'sources extérieures')),
    ]);
    if (A.people.length) h += `<div class="card" id="fb-proches"><h2>${$t`Avec qui tu interagis`}</h2><p class="faint">${$t`Tes réactions, commentaires et identifications, quand Facebook dit à qui ils s'adressent. Les messages sont à part, dans Messenger.`}</p><div class="plist">${moreList(A.people.slice(0, 100).map(id => { const p = A.P[id]; return prow(p.name, touches(p), n(p.n)); }), 5)}</div></div>`;
    const L = T.timeline(A);
    if (L.length) h += `<div class="card" id="fb-chronologie"><h2>${$t`Chronologie`}</h2><ul class="tl">${L.reverse().map(x => `<li><span class="when">${x[1] === 'year' ? esc(x[3]) : fdm(x[0])}</span><span class="what">${TL[x[1]](x)}</span></li>`).join('')}</ul>
      ${A.years.length > 1 ? `<h3 class="sec">${$t`Année par année`}</h3><div class="plist">${moreList(A.years.slice().reverse().map(y => frow(esc(y[0]), [y[1] ? pl(y[1], 'réaction', 'réactions') : '', y[2] ? pl(y[2], 'commentaire', 'commentaires') : '', y[3] ? pl(y[3], 'publication', 'publications') : '', y[4] ? pl(y[4], 'recherche', 'recherches') : ''].filter(Boolean).join(' · '), n(y[1] + y[2] + y[3] + y[4]))), 5)}</div>` : ''}</div>`;
    if (C.n) h += `<div class="card"><h2>${$t`Ton horloge Facebook`}</h2><p class="faint">${$t`Réactions, commentaires, publications et recherches, heure du téléphone.`}</p>${hoursHTML(C.hours, $t('de tes actions'))}</div>`;
    main.innerHTML = h + U.shareTiles() + coverHTML() + '</div>';
    fill(main);
  }
  // Ce que couvre l'archive : la vraie période de chaque liste, et ce qui n'est jamais lu
  function coverHTML() {
    const A = st.agg, N = A.net, line = (l, k, one, many) => (A.n[k] ? U.K.coverRow(l, `${pl(A.n[k], one, many)}, ${range(A.period[k][0], A.period[k][1])}`) : '');
    const L = [line($t('Réactions'), 'R', $k('réaction'), $k('réactions')), line($t('Commentaires'), 'C', $k('commentaire'), $k('commentaires')), line($t('Publications'), 'P', $k('publication'), $k('publications')), line($t('Recherches'), 'Q', $k('recherche'), $k('recherches')), line($t('Marketplace'), 'M', $k('élément'), $k('éléments')), line($t('Vus récemment'), 'V', $k('élément'), $k('éléments')), line($t('Publicités touchées'), 'I', $k('interaction'), $k('interactions')), line($t('Activité hors Facebook'), 'O', $k('évènement'), $k('évènements'))].filter(Boolean);
    if (N && N.snaps.length) L.push(U.K.coverRow($t('Amis'), $t`${pl(N.snaps.length, 'liste datée', 'listes datées')}, la dernière du ${fdk(N.date)}`));
    return U.K.cover('fb-couverture', $t`Chaque liste a sa propre période. Miroir additionne les exports sans doublon (${pl((st.acc.imports || []).length, 'import', 'imports')} jusqu'ici).`, L, $t`Jamais ouverts : sécurité et connexions, adresses IP, paiements, lieux, carnets d'adresses, photos et vidéos.`);
  }

  /* ---------- Activité ---------- */
  const SECS = LG.keep(() => [['reactions', $t('Réactions')], ['commentaires', $t('Commentaires')], ['publications', $t('Publications')], ['recherches', $t('Recherches')], ['marketplace', $t('Marketplace')], ['vus', $t('Vus récemment')], ['horloge', $t('Horloge')]]);
  function activity() {
    const A = st.agg, R = A.react, Cm = A.comments, Po = A.posts, Q = A.searches, M = A.market, V = A.viewed, C = A.clock;
    const has = { reactions: R.n, commentaires: Cm.n, publications: Po.n, recherches: Q.n, marketplace: M.n, vus: V.n, horloge: C.n };
    let h = `<div class="view tt meta"><h1 class="ttl">${$t`Activité`}</h1><p class="lede">${$t`Ce que tu fais sur Facebook, liste par liste, avec la vraie période de chacune.`}</p><div class="chips jump">${SECS.filter(([k]) => has[k]).map(([k, l]) => `<button class="chip" data-fbgo="activity|${k}">${l}</button>`).join('')}</div>`;
    if (!Object.values(has).some(Boolean)) h += `<p class="empty">${$t`Aucune activité dans tes exports.`}</p>`;
    if (R.n) h += `<div class="card" id="fb-reactions"><h2>${$t`Réactions`}</h2><p class="faint">${pl(R.n, 'réaction', 'réactions')} ${span(R)}.</p>${hbars(R.codes.map(([k, v]) => [`${EMO[k] ? EMO[k] + ' ' : ''}${T.REACT_FR[k]}`, v]))}
        ${R.what.length > 1 ? `<h3 class="sec">${$t`Sur quoi`}</h3>${hbars(R.what.map(([k, v]) => [cap($x(k)), v]))}` : ''}<h3 class="sec">${$t`Mois par mois`}</h3><div class="chart" id="fbr-m"></div>
        ${R.generic ? `<p class="faint">${$t`${pl(R.generic, 'réaction vient', 'réactions viennent')} du fichier générique de Meta, faute de fichiers numérotés pour cette période : ${word(R.generic, 'elle compte', 'elles comptent')} dans les totaux, sans dire à qui.`}</p>` : ''}</div>`;
    if (Cm.n) h += `<div class="card" id="fb-commentaires"><h2>${$t`Tes commentaires`}</h2><p class="faint">${pl(Cm.n, 'commentaire', 'commentaires')} ${span(Cm)}.</p><div class="chart" id="fbc-m"></div>
        <h3 class="sec">${$t`Les plus récents`}</h3><div class="plist">${moreList(Cm.recent.map(c => frow(esc(c[1]), `${fdtm(c[0])}${c[2] ? ` · ${$t`chez ${P(c[2])}`}` : ''}${c[3] ? ` · ${$t`groupe ${P(c[3])}`}` : ''}`, '', 1)), 5)}</div>
        ${Cm.words.length ? `<h3 class="sec">${$t`Tes mots`}</h3><div class="words">${Cm.words.slice(0, 24).map(([w, v]) => `<button class="word pii" data-fbsearch="${esc(w)}">${esc(w)} <b>${n(v)}</b></button>`).join('')}</div>` : ''}
        ${A.groups.length ? `<h3 class="sec">${$t`Groupes où tu participes`}</h3>${hbars(A.groups.slice(0, 10).map(([g, v]) => [g, v, '', 1]))}` : ''}</div>`;
    if (Po.n) h += `<div class="card" id="fb-publications"><h2>${$t`Tes publications`}</h2><p class="faint">${$t`${pl(Po.n, 'publication', 'publications')} ${span(Po)}. Ni les photos, ni les vidéos, ni les lieux ne sont gardés.`}</p>${hbars(Po.types.map(([k, v]) => [cap(T.TYPE_FR[k]), v]))}<div class="chart" id="fbp-m"></div>
        <h3 class="sec">${$t`Les plus récentes`}</h3><div class="plist">${moreList(Po.recent.map(p => frow(p[1] ? esc(p[1]) : $t('Sans texte'), `${fdm(p[0])} · ${{ photo: $t('photo'), video: $t('vidéo'), lien: $t('lien'), texte: $t('texte') }[p[2]] || $t('autre')}`, '', p[1] ? 1 : 0)), 5)}</div>${Po.sites.length ? `<h3 class="sec">${$t`Sites partagés`}</h3>${hbars(Po.sites.map(([l, v]) => [l, v]))}` : ''}</div>`;
    if (Q.n) h += `<div class="card" id="fb-recherches"><h2>${$t`Tes recherches`}</h2><p class="faint">${pl(Q.n, 'recherche', 'recherches')} (${pl(Q.distinct, 'différente', 'différentes')}) ${span(Q)}.</p>
        <h3 class="sec">${$t`Les plus fréquentes`}</h3><div class="words">${Q.top.slice(0, 20).map(t => `<span class="word pii">${esc(t[0])} <b>${n(t[1])}</b></span>`).join('')}</div>
        <h3 class="sec">${$t`Les plus récentes`}</h3><div class="plist">${moreList(Q.recent.map(q => frow(esc(q[1]), fdtm(q[0]), '', 1)), 5)}</div><h3 class="sec">${$t`Mois par mois`}</h3><div class="chart" id="fbq-m"></div></div>`;
    if (M.n) h += `<div class="card" id="fb-marketplace"><h2>${$t`Marketplace`}</h2><div class="kv">${M.types.map(([k, v]) => kvn(v, ...T.MARKET_FR[k])).join('')}${M.viewed ? kvn(M.viewed, 'article consulté', 'articles consultés') : ''}</div><p class="faint">${$t`Le nom de l'article et la date, rien d'autre : ni prix, ni vendeur, ni lieu.`}</p>
        <div class="plist">${moreList(M.recent.map(m => frow(m[1] ? esc(m[1]) : $t('Sans titre'), `${fdm(m[0])} · ${{ vente: $t('annonce'), achat: $t('achat'), enregistre: $t('enregistré'), vu: $t('consulté') }[m[2]] || $t('autre')}`, '', m[1] ? 1 : 0)), 5)}</div></div>`;
    if (V.n) h += `<div class="card" id="fb-vus"><h2>${$t`Vus récemment`}</h2><p class="faint">${$t`Ce que Facebook note de tes dernières consultations : ${pl(V.n, 'élément', 'éléments')} ${span(V)}. Une consultation, pas une durée.`}</p>${hbars(LX.fusion(V.cats.map(([l, v]) => [$x(l), v]), LX.sujet))}
        ${V.recent.length ? `<h3 class="sec">${$t`Les plus récents`}</h3><div class="plist">${moreList(V.recent.map(v => frow(esc(v[1]), `${fdtm(v[0])} · ${esc(LX.sujet($x(v[2])))}`, '', 1)), 5)}</div>` : ''}</div>`;
    if (C.n) {
      const wd = new Array(7).fill(0);
      C.heat.forEach((v, i) => { wd[Math.floor(i / 24)] += v; });
      h += `<div class="card" id="fb-horloge"><h2>${$t`Ton horloge`}</h2><p class="faint">${$t`${pl(C.n, 'action datée', 'actions datées')}, heure du téléphone.`}${C.bestNight ? ` ${$t`Nuit record : le ${esc(dayTitle(C.bestNight.dk))} (${pl(C.bestNight.n, 'action', 'actions')} entre minuit et 5 h).`}` : ''}</p>${hoursHTML(C.hours, $t('de tes actions'))}
        <h3 class="sec">${$t`Jours de la semaine`}</h3>${hbars(U.DAYS.map((d, i) => [d, wd[i]]))}<h3 class="sec">${$t`Jour × heure`}</h3>${heatHTML(C.heat, 'fbheat', $t('actions'))}</div>`;
    }
    main.innerHTML = h + '</div>';
    fill(main);
    placeHourLabels(main);
    for (const [id, o, unit] of [['fbr-m', R, $t('réactions')], ['fbc-m', Cm, $t('commentaires')], ['fbp-m', Po, $t('publications')], ['fbq-m', Q, $t('recherches')]]) { const b = $('#' + id); if (b) drawBars(b, o.months, unit); }
  }

  /* ---------- Amis ---------- */
  const TABS = LG.keep(() => [['friends', $t('Amis')], ['silent', $t('Sans interaction')], ['asks', $t('Demandes')], ['gone', $t('Retirés')], ['follow', $t('Abonnés et suivis')], ['evolution', $t('Évolution')]]);
  function friends() {
    const N = st.agg.net;
    if (!N) { main.innerHTML = `<div class="view tt meta"><h1 class="ttl">${$t`Amis`}</h1><p class="empty">${$t`Aucune liste d'amis ni de demandes dans tes exports.`}</p></div>`; return; }
    const len = L => (L ? L.length : 0), cnt = { friends: len(N.F), silent: len(st.agg.silent), asks: len(N.S) + len(N.D) + len(N.J), gone: len(N.X), follow: len(N.W) + len(N.G), evolution: N.snaps.length };
    const ok = TABS.filter(([k]) => cnt[k]);
    if (!ok.some(([k]) => k === st.tab)) st.tab = ok.length ? ok[0][0] : 'friends';
    const lede = { friends: $t('Tes amis, du plus récent au plus ancien.'), silent: $t('Des amis sans une seule réaction, ni commentaire, ni identification de ta part dans l\'archive. Facebook ne dit pas toujours à qui tu réponds : une absence ici n\'est pas une preuve.'), asks: $t('Demandes envoyées, reçues et refusées.'),
      gone: $t('Les amis que tu as retirés, d\'après Facebook. Quelqu\'un qui t\'a retiré n\'y figure pas : cela se voit d\'un export à l\'autre, dans Évolution.'), follow: $t('Ceux qui te suivent sans être tes amis, et les comptes que tu suis.'), evolution: $t('Quand tes amis sont arrivés, et ce qui a changé d\'un export à l\'autre.') }[st.tab];
    main.innerHTML = `<div class="view tt meta"><h1 class="ttl">${$t`Amis`}</h1><p class="lede">${esc(lede)}</p>
      <div class="chips" role="tablist">${ok.map(([k, l]) => `<button class="chip${st.tab === k ? ' on' : ''}" data-fbtab="${k}" role="tab" aria-selected="${st.tab === k}">${l} <b>${n(cnt[k])}</b></button>`).join('')}</div>
      ${st.tab !== 'evolution' ? `<label class="search">${ICON.search}<input type="search" id="fbq" placeholder="${$t`Filtrer par nom`}" autocomplete="off" autocapitalize="off" spellcheck="false" value="${esc(st.q || '')}"></label>` : ''}<div class="lbox" id="fblist"></div></div>`;
    drawFriends();
  }
  function drawFriends() {
    const box = $('#fblist');
    if (!box) return;
    const A = st.agg, N = A.net, q = E.normText(st.q || '').trim(), match = nm => !q || E.normText(nm).includes(q);
    const rows = (L, f) => (L || []).filter(r => match(r[0])).map(r => prow(r[0], f(r)));
    const group = (t, L, f) => { const R = rows(L, f); return R.length ? `<h3 class="sec">${t} <span class="faint">${n(R.length)}</span></h3><div class="plist">${moreList(R, 20)}</div>` : ''; };
    let h = '';
    if (st.tab === 'friends') h = `<div class="plist">${moreList(rows(N.F, r => { const p = A.P['n:' + r[0]]; return `${r[1] ? $t`depuis le ${fdm(r[1])}` : $t('date inconnue')}${p && p.n ? ' · ' + touches(p) : ''}`; }), 30)}</div>`;
    else if (st.tab === 'silent') h = `<div class="plist">${moreList((A.silent || []).filter(match).map(nm => { const p = A.P['n:' + nm]; return prow(nm, p && p.fr ? $t`ami depuis le ${fdm(p.fr)}` : $t('date inconnue')); }), 30)}</div>`;
    else if (st.tab === 'asks') h = group($t('Envoyées'), N.S, r => $t`le ${fdm(r[1])}`) + group($t('Reçues'), N.D, r => $t`le ${fdm(r[1])}`) + group($t('Refusées'), N.J, r => $t`le ${fdm(r[1])}`);
    else if (st.tab === 'gone') h = `<div class="plist">${moreList(rows(N.X, r => $t`retiré le ${fdm(r[1])}`), 30)}</div>`;
    else if (st.tab === 'follow') h = group($t('Te suivent'), N.W, r => $t`depuis le ${fdm(r[1])}`) + group($t('Tu suis'), N.G, r => $t`depuis le ${fdm(r[1])}`);
    else h = evolutionHTML();
    box.innerHTML = h.includes('prow') || st.tab === 'evolution' ? h : `<p class="empty">${$t`Personne ici.`}</p>`;
    fill(box);
    const c = $('#fbn-m', box);
    if (c) drawBars(c, N.months || {}, $t('nouveaux amis'));
  }
  function evolutionHTML() {
    const N = st.agg.net, L = L0 => L0.map(nm => `<button class="srow" data-fbp="${esc('n:' + nm)}">${P(nm)}<span class="end">›</span></button>`);
    let h = N.months && Object.keys(N.months).length ? `<div class="card"><h2>${$t`Tes amis dans le temps`}</h2><p class="faint">${$t`D'après la date de chaque amitié dans la dernière liste. Les amis partis avant l'export n'y figurent plus.`}</p><div class="chart" id="fbn-m"></div></div>` : '';
    h += `<div class="card"><h2>${$t`D'un export à l'autre`}</h2><p class="faint">${N.snaps.length > 1 ? $t`${pl(N.snaps.length, 'liste datée', 'listes datées')} : qui est arrivé et qui est parti entre deux.` : $t`Une seule liste pour l'instant (le ${fdk(N.date)}) : le prochain export montrera les arrivées et les départs.`}</p>`;
    for (const s of N.hist.slice().reverse()) {
      h += `<details class="fold"><summary>${$t`Du ${fdk(s.from)} au ${fdk(s.to)} :`} <b class="plus">+${n(s.plus.length)}</b> <b class="minus">−${n(s.minus.length)}</b></summary>${s.plus.length ? `<h3 class="sec">${$t`Arrivés`}</h3><div class="sublist">${moreList(L(s.plus), 15)}</div>` : ''}${s.minus.length ? `<h3 class="sec">${$t`Partis`}</h3><div class="sublist">${moreList(L(s.minus), 15)}</div>` : ''}
        ${s.renamed.length ? `<h3 class="sec">${$t`Ont changé de nom`}</h3><div class="sublist">${moreList(s.renamed.map(r => `<button class="srow" data-fbp="${esc('n:' + r[1])}"><span>${P(r[0])} → ${P(r[1])}</span><span class="end">›</span></button>`), 15)}</div>` : ''}</details>`;
    }
    return h + '</div>';
  }
  const PTL = LG.keep(() => ({ rs: $t('Demande d\'ami envoyée'), rd: $t('Demande d\'ami reçue'), fr: $t('Vous devenez amis'), fg: $t('Tu commences à suivre ce compte'), fo: $t('Commence à te suivre'), rj: $t('Demande refusée'), first: $t('Première interaction de l\'archive'), last: $t('Dernière interaction'), rm: $t('Retiré de tes amis') }));
  // Même nom dans Messenger : une piste, jamais un lien fait tout seul ; rien si plusieurs discussions portent ce nom
  function msTwin(p) { const o = S.P.messenger, L = o && o.agg ? Object.values(o.agg.P).filter(q => !q.g && !q.gone && !q.self && q.name === p.name) : []; return L.length === 1 ? L[0] : null; }
  function personSheet(id) {
    const p = st.agg.P[id];
    if (!p) return toast($t('Cette personne n\'est pas dans tes dernières listes.'));
    const sh = sheet($t('Fiche')), tw = msTwin(p), L = T.chrono(p);
    sh.el.classList.add('pii-title', 'tt-fiche');
    let h = `<div class="ent-head">${avatar(p.name, true)}<div><div class="n pii">${esc(p.name)}</div><div class="u">${relOf(p)}</div></div></div>`;
    if (p.homo) h += `<p class="faint">${$t`Plusieurs de tes amis portent ce nom : Facebook ne donne rien pour les distinguer, leurs interactions sont réunies ici.`}</p>`;
    h += p.n ? `<div class="kv">${kvn(p.r, 'réaction', 'réactions')}${kvn(p.c, 'commentaire', 'commentaires')}${p.tg ? kvn(p.tg, 'identification', 'identifications') : p.w ? kvn(p.w, 'publication sur son profil', 'publications sur son profil') : ''}</div>` : `<p class="faint">${$t`Aucune interaction de ta part retrouvée dans l'archive.`}</p>`;
    const rc = Object.entries(p.rc).filter(([k]) => T.REACT_FR[k]).sort((x, y) => y[1] - x[1]);
    if (rc.length) h += `<h3 class="sec">${$t`Tes réactions`}</h3><div class="words">${rc.map(([k, v]) => `<span class="word pub">${EMO[k] ? EMO[k] + ' ' : ''}${esc(T.REACT_FR[k])} <b>${n(v)}</b></span>`).join('')}</div>`;
    if (tw) h += `<h3 class="sec">${$t`Dans Messenger`}</h3><p class="faint">${$t`Une discussion porte le même nom : ${pl(tw.n, 'message', 'messages')}, le dernier le ${fdm(tw.last)}.`}</p><div class="actions"><button class="btn sm" data-fbms="${esc(tw.id)}">${$t`Voir sa fiche Messenger`}</button></div>`;
    if (L.length) h += `<h3 class="sec">${$t`Chronologie`}</h3><ul class="tl">${L.reverse().map(x => `<li><span class="when">${fdm(x[0])}</span><span class="what">${esc(PTL[x[1]])}</span></li>`).join('')}</ul>`;
    if (p.n > 1) h += `<h3 class="sec">${$t`Mois par mois`}</h3><div class="chart" id="fb-pm"></div>`;
    sh.body.innerHTML = h;
    fill(sh.body);
    const c = $('#fb-pm', sh.body);
    if (c) drawBars(c, p.months, $t('interactions'));
  }

  /* ---------- Publicité ---------- */
  // Types d'évènement en français : deux noms techniques de même sens sont additionnés
  const evs = L => LX.fusion(L.map(([e, v]) => [$x(e), v])); // deux codes de même sens sont additionnés
  function ads() {
    const A = st.agg, D = A.ads, O = A.off, I = D.touch;
    let h = `<div class="view tt meta"><h1 class="ttl">${$t`Publicité`}</h1><p class="lede">${$t`Les annonceurs qui ont tes informations, ce que Facebook pense t'intéresser, et ce que d'autres applis et sites lui racontent.`}</p>`;
    if (!D.n && !D.topics.length && !I.n && !O) h += `<p class="empty">${$t`Aucune information publicitaire dans tes exports.`}</p>`;
    if (D.n) h += `<div class="card" id="fb-annonceurs"><h2>${$t`Annonceurs qui ont tes informations`}</h2><div class="kv">${kvn(D.n, 'annonceur', 'annonceurs')}</div><p class="faint">${$t`D'où ils les tiennent : leur liste de clients, visite de leur site ou de leur appli, passage en magasin.`}</p>${U.quipP(E.quip('annonceurs', { n: D.n }))}
        ${D.why.some(Boolean) ? hbars([[$t('Liste de clients'), D.why[0]], [$t('Site ou appli'), D.why[1]], [$t('Magasin'), D.why[2]]].filter(x => x[1])) : ''}<div class="plist">${moreList(D.list.map(a => frow(esc(a[0]), [a[1] & 1 ? $t('liste de clients') : '', a[1] & 2 ? $t('site ou appli') : '', a[1] & 4 ? $t('magasin') : ''].filter(Boolean).join(' · ') || $t('raison non précisée'))), 8)}</div></div>`;
    if (I.n) h += `<div class="card" id="fb-touches"><h2>${$t`Publicités avec lesquelles tu as interagi`}</h2><p class="faint">${pl(I.n, 'interaction', 'interactions')} ${span(I)}.</p><div class="plist">${moreList(I.recent.map(i => frow(esc(i[1]), `${fdm(i[0])}${i[2] ? ' · ' + esc(LX.sujet(i[2])) : ''}`)), 6)}</div></div>`;
    if (D.topics.length) h += `<div class="card" id="fb-interets"><h2>${$t`Tes centres d'intérêt, selon Facebook`}</h2><p class="faint">${$t`Déduits de ton activité pour choisir les publicités. Les étiquettes de profil (situation, études, santé…) ne sont pas gardées.`}</p><div class="words">${D.topics.slice(0, 120).map(t => LX.puce(t, 'pii')).join('')}</div>${U.K.noteLX(D.topics)}</div>`;
    if (O) h += `<div class="card" id="fb-hors"><h2>${$t`Activité hors Facebook`}</h2><p class="faint">${$t`Des applis, des sites et des magasins envoient à Meta ce que tu fais chez eux (visiter une page, acheter, ouvrir une appli…), même quand tu n'es pas sur Facebook.`}</p>
        <div class="kv">${kvn(O.n, 'évènement reçu', 'évènements reçus')}${kvn(O.nSources, 'source extérieure', 'sources extérieures')}${kvn(evs(O.events).length, 'type d\'évènement', 'types d\'évènement')}</div><p class="faint">${cap(span(O))}.</p>${U.quipP(E.quip('pistage', { n: O.n, src: O.nSources, chez: 'Facebook' }))}
        <h3 class="sec">${$t`Qui envoie le plus`}</h3><div class="plist">${moreList(O.sources.map(s => frow(esc($x(s[0])), `${esc(s[4].map(e => `${LX.evenement($x(e[0]))} (${n(e[1])})`).join(', '))} · ${range(s[2], s[3])}`, n(s[1]))), 8)}</div><h3 class="sec">${$t`Types d'évènement`}</h3>${hbars(evs(O.events).slice(0, 12))}<h3 class="sec">${$t`Mois par mois`}</h3><div class="chart" id="fbo-m"></div></div>`;
    main.innerHTML = h + '</div>';
    fill(main);
    const c = $('#fbo-m');
    if (c) drawBars(c, O.months, $t('évènements'));
  }

  /* ---------- Recherche globale : commentaires, publications, recherches, personnes, Marketplace ---------- */
  const pubList = () => [...st.agg.ads.topics.map(t => [t, 'sujet']), ...((st.agg.off && st.agg.off.events) || []).map(([e, v]) => [$x(e), 'evenement', v])];
  function openSearch(q0) {
    if (!hasData()) return toast($t("Importe d'abord une archive Facebook."));
    return U.K.search({ p: 'fbs', st, title: $t('Rechercher dans Facebook'), ph: $t('Personne, commentaire, publication, recherche'), kinds: [['all', $t('Tout')], ['3', $t('Personnes')], ['0', $t('Commentaires')], ['1', $t('Publications')], ['2', $t('Recherches')], ['4', $t('Marketplace')], ...(pubList().length ? [['pub', $t('Publicité')]] : [])], pubs: pubList, pubCls: 'pii',
      load: () => T.loadCorpus(S.db), idle: C => $t`${n(C.people.length)} personnes, ${n(C.items.length)} textes (commentaires, publications, recherches, Marketplace).`, draw: found }, q0);
  }
  function found(G, C, plan) {
    let h = '';
    if (G(3).length) h += group($t('Personnes'), G(3).length, G(3).map(i => C.people[i]).filter(([id]) => st.agg.P[id]).map(([id, nm]) => `<button class="frow" data-fbp="${esc(id)}"><div class="main"><div class="t pii">${hlText(nm, plan)}</div><div class="faint">${relOf(st.agg.P[id]) || touches(st.agg.P[id])}</div></div><div class="end">›</div></button>`));
    for (const [k, l] of [[0, $t('Commentaires')], [1, $t('Publications')], [2, $t('Recherches')], [4, $t('Marketplace')]]) if (G(k).length) h += group(l, G(k).length, G(k).map(i => C.items[i]).sort((x, y) => y[0] - x[0]).map(c => frow(hlText(c[1], plan), `${fdtm(c[0])}${k === 0 && c[2] ? ` · ${$t`chez ${P(c[2])}`}` : ''}`, '', 1)));
    return h;
  }

  /* ---------- Réglages et import ---------- */
  // Réglages : ce que déplie la ligne de cette plateforme
  function settingsHTML() {
    if (!st.acc) return '';
    const ad = (i, k) => +((i.added || {})[k]) || 0;
    return U.K.imports({ acc: st.acc, a: 'fb', label: 'Facebook', line: i => $t`+${n(ad(i, 'R'))} réactions, +${n(ad(i, 'C'))} commentaires, +${n(ad(i, 'P'))} publications, +${n(ad(i, 'O'))} évènements hors Facebook${i.net && i.net.F != null ? ` · ${$t`liste de ${pl(+i.net.F || 0, 'ami', 'amis')}`}` : ''}` });
  }
  function resultHTML(r) {
    const L = [], ad = r.added, kn = r.known;
    const line = (label, k, one, many, f) => { if (!r.seen[k]) return; L.push(`${$t`${label} : ${pl(ad[k], one, many)} ${f ? word(ad[k], 'ajoutée', 'ajoutées') : word(ad[k], 'ajouté', 'ajoutés')}`}${kn[k] ? `, ${f ? pl(kn[k], 'déjà connue', 'déjà connues') : pl(kn[k], 'déjà connu', 'déjà connus')}` : ''}`); };
    line($t('Réactions'), 'R', $k('réaction'), $k('réactions'), 1);
    if (r.skipped) L.push($t('Réactions exportées deux fois par Meta : fichiers numérotés lus, copie générique laissée de côté'));
    if (r.generic) L.push($t`Réactions : fichier générique lu en secours, faute de fichiers numérotés${r.dupR ? ` (${pl(r.dupR, 'réaction déjà couverte écartée', 'réactions déjà couvertes écartées')})` : ''}`);
    if (r.replaced) L.push($t`${pl(r.replaced, 'réaction d\'un ancien fichier générique remplacée', 'réactions d\'anciens fichiers génériques remplacées')} par les fichiers numérotés`);
    line($t('Commentaires'), 'C', $k('commentaire'), $k('commentaires')); line($t('Publications'), 'P', $k('publication'), $k('publications'), 1); line($t('Recherches'), 'Q', $k('recherche'), $k('recherches'), 1); line($t('Marketplace'), 'M', $k('élément'), $k('éléments')); line($t('Vus récemment'), 'V', $k('élément'), $k('éléments'));
    line($t('Publicités touchées'), 'I', $k('interaction'), $k('interactions'), 1); line($t('Activité hors Facebook'), 'O', $k('évènement'), $k('évènements'));
    if (r.net) L.push($t`Listes du ${fdk(r.date)} : ${[['F', $k('ami'), $k('amis')], ['W', $k('abonné'), $k('abonnés')], ['G', $k('compte suivi'), $k('comptes suivis')], ['S', $k('demande envoyée'), $k('demandes envoyées')], ['D', $k('demande reçue'), $k('demandes reçues')], ['X', $k('ami retiré'), $k('amis retirés')]].filter(x => r.net[x[0]] != null).map(x => pl(r.net[x[0]], x[1], x[2])).join(', ')}`);
    if (r.adv) L.push(pl(r.adv, 'annonceur qui a tes informations', 'annonceurs qui ont tes informations'));
    L.push($t`Jamais ouverts : sécurité et connexions, paiements, lieux, contacts${r.shut ? ` (${pl(r.shut, 'fichier laissé fermé', 'fichiers laissés fermés')})` : ''}`);
    if (r.media) L.push(`${pl(r.media, 'média ignoré sans être ouvert', 'médias ignorés sans être ouverts')} (${size(r.mediaSize)})`);
    if (r.older) L.push($t('Archive plus ancienne que la dernière importée : rien de remplacé, seuls les éléments manquants ont été ajoutés'));
    L.push(...U.badLines(r));
    return `<div class="res">${$t`<b>Facebook</b> · export du ${esc(fdk(r.date))} · ${pl(r.parts, 'fichier', 'fichiers')} (${size(r.size)})`}<br><span class="faint">${L.map(esc).join('<br>')}</span></div>`;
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
    if (g('[data-fbrecalc]')) { const r = await U.runTask('aggregate', { accs: [], mods: ['facebook'] }, { phase: 'final' }); toast(r && r.error ? $t`Recalcul impossible : ${$x(r.error)}` : $t('Statistiques Facebook recalculées')); U.render(); return true; }
    if (g('[data-fbwipe]')) {
      const ok = await U.dialog({ title: $t('Effacer Facebook ?'), text: $t('Réactions, commentaires, publications, recherches, listes d\'amis et informations publicitaires sont supprimés de ce téléphone. Messenger, Instagram et les autres plateformes ne bougent pas. Impossible à annuler, sauf avec une sauvegarde.'), buttons: [{ label: $t('Effacer'), value: true, cls: 'danger' }, { label: $t('Annuler'), value: false }] });
      if (!ok) return true;
      const r = await U.runTask('mod', { plat: 'facebook', op: 'wipe' }, { phase: 'final', show: false });
      toast(r && r.error ? $t`Effacement impossible : ${$x(r.error)}` : $t('Facebook effacé'));
      U.go('reglages');
      return true;
    }
    return false;
  }
  main.addEventListener('input', e => { if (e.target.id === 'fbq') { st.q = e.target.value; drawFriends(); } });

  const guide = LG.keep(() => U.metaGuide('Facebook', `<li>${$t`Dans <b>Personnaliser les informations</b>, le plus simple est de tout laisser coché : Miroir n'ouvre que ce qui lui sert, et Messenger est compris.`}</li>`, ''));
  /* Résumé à partager (cards.js) : des nombres, des dates et des libellés fixes, jamais un nom ni un texte venu de l'archive. tiles : [nombre, au
   * singulier, au pluriel] */
  function resume() {
    const A = st.agg, C = A.clock, F = A.net && A.net.F, re = A.react.n > 0;
    return { ...(re ? { n: A.react.n, label: word(A.react.n, 'réaction donnée', 'réactions données'), per: span(A.react) } : { n: C.n, label: word(C.n, 'action datée', 'actions datées'), per: '' }), months: re ? A.react.months : C.months, hours: C.hours,
      tiles: [[A.comments.n, $k('commentaire'), $k('commentaires')], [A.posts.n, $k('publication'), $k('publications')], [F ? F.length : 0, $k('ami'), $k('amis')], [A.ads.n, $k('annonceur a mes infos'), $k('annonceurs ont mes infos')], [A.searches.n, $k('recherche'), $k('recherches')], [A.off ? A.off.n : 0, $k('événement hors Facebook'), $k('événements hors Facebook')]] };
  }

  return { id: 'facebook', label: 'Facebook', nav, sens, resume, me: () => [st.acc.name], get switchLabel() { return $t('Filtre'); }, load, hasData, summary, switchOpts, setFilter, view, click, openSearch, settingsHTML, resultHTML, guide, personSheet, cardRows: () => (hasData() ? T.cardRows(st.agg) : []) };
}
facebookUI.VERSION = '5.5.0';
if (typeof self !== 'undefined') (self.MIROIR_UI = self.MIROIR_UI || {}).facebook = facebookUI;
