/* Miroir 5.2 — module TikTok (interface).
 * Créé au lancement par app.js avec la boîte à outils commune (U) et les fonctions du moteur TikTok (T).
 * Mêmes 4 places en bas que les autres plateformes, au vocabulaire de TikTok, dans l'ordre : Accueil, Activité, Messages,
 * Réseau. L'activité hors TikTok (ce que des applis et des sites tiers envoient à TikTok) est la dernière rubrique d'Activité,
 * comme « Ce qu'Instagram sait » ou « Ce que Snapchat sait de toi » ; une tuile de l'accueil y mène directement.
 * Pas de filtre rapide en haut : un seul compte, une seule vue.
 * Règle d'honnêteté : TikTok compte une vidéo dès qu'elle s'affiche (un swipe d'une seconde aussi). Aucun « temps regardé »
 * n'est affiché : des vidéos ouvertes, des sessions, et toujours les vraies dates de début et de fin de chaque liste.
 * Tout ce qui nomme une personne, un pseudo, un groupe, un message, un commentaire ou une recherche porte la classe pii :
 * le mode discret le floute, les chiffres et graphiques restent lisibles. */
function tiktokUI(U, T) {
  'use strict';
  const { S, E, $, esc, n, pl, size, DAYF, ICON, main, sheet, toast, drawBars, heatHTML, placeHourLabels, moreList, avatar, LG, LX, $t, $x, $k, word } = U;
  const { P, fdm, fdtm, fdk, HM, dayTitle, dayName, ext, kvn, fill, split, balrow, hbars, hoursHTML, hlText, group } = U.K; // pièces communes (kit.js)
  const st = (S.P.tiktok = { acc: null, agg: null, mtab: 'people', ntab: 'mutual', q: '', corpus: null, vocab: null, kind: 'all' });
  const range = p => U.K.range(p && p[0], p && p[1]);
  const vidUrl = id => 'https://www.tiktokv.com/share/video/' + encodeURIComponent(id) + '/';
  const userUrl = u => 'https://www.tiktok.com/@' + encodeURIComponent(u);
  const NOTE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 3v11.5a3.5 3.5 0 1 1-3.5-3.5"/><path d="M14 3c.4 2.7 2.3 4.6 5 5"/></svg>';
  const IC = {
    act: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12h4l3-8 4 16 3-8h4"/></svg>',
    msg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M4 5.5A1.5 1.5 0 0 1 5.5 4h13A1.5 1.5 0 0 1 20 5.5v9a1.5 1.5 0 0 1-1.5 1.5H10l-4.5 4v-4h0A1.5 1.5 0 0 1 4 14.5z"/></svg>',
    net: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.6-3.6 3.3-5.5 6.5-5.5s5.9 1.9 6.5 5.5"/><path d="M16 4.8a3.5 3.5 0 0 1 0 6.4M18.5 14.8c1.7.8 2.8 2.5 3 5.2"/></svg>',
  };

  /* ---------- Données ---------- */
  async function load() {
    const r = await T.load(S.db);
    st.acc = r ? r.acc : null; st.agg = r ? r.agg : null;
    st.corpus = null; st.vocab = null;
  }
  const hasData = () => !!(st.acc && st.agg);
  function summary() {
    if (!hasData()) return $t('Pas encore importé');
    const A = st.agg, parts = [];
    if (A.watch) parts.push(pl(A.watch.n, 'vidéo ouverte', 'vidéos ouvertes'));
    if (A.likes.n) parts.push(pl(A.likes.n, "j'aime", "j'aime"));
    if (A.msgs.n) parts.push(pl(A.msgs.n, 'message', 'messages'));
    return parts.join(' · ') || $t('Archive sans historique');
  }
  const switchOpts = () => [];
  async function setFilter() { /* TikTok : pas de filtre rapide */ }
  // Places du bas (identifiants communs à toutes les plateformes) → vues de TikTok, dans l'ordre Accueil, Activité, Messages, Réseau
  const nav = LG.keep(() => ({ accueil: [$t('Accueil')], relations: [$t('Activité'), IC.act], activite: [$t('Messages'), IC.msg], anecdotes: [$t('Réseau'), IC.net] }));
  const sens = { gens: 'anecdotes', activite: 'relations' }; // l'onglet des gens, celui de l'activité : pour garder le même en changeant de plateforme
  const SLOT = { activity: 'relations', messages: 'activite', network: 'anecdotes' };
  function view(v) {
    if (!hasData()) { main.innerHTML = `<div class="view empty"><p>${$t`Pas encore de données TikTok.`}</p><p class="faint">${$t`Demande ton archive au format JSON (pas TXT) : le guide explique où.`}</p><p><button class="btn pri" data-act="pick">${ICON.upload}${$t`Importer mon archive TikTok`}</button></p><p><button class="btn" data-act="guide">${$t`Comment obtenir mon archive ?`}</button></p></div>`; return; }
    ({ accueil: home, relations: activity, activite: messages, anecdotes: network })[v]();
  }
  function goSlot(name, after) { const v = SLOT[name]; if (S.view !== v) { U.go(v); if (after) setTimeout(after, 60); } else if (after) after(); }
  function jump(sec) { goSlot('activity', () => { const el = document.getElementById('tt-' + sec); if (el) el.scrollIntoView({ block: 'start' }); }); }

  /* ---------- Morceaux communs ---------- */
  const visFr = v => { const l = T.valueFr(v); return l === v ? v : $t`visible par ${l.charAt(0).toLowerCase() + l.slice(1)}`; };
  const nm = c => { const p = st.agg.P[c]; return p ? p.name : String(c).slice(2); };
  const who = (u, sub) => `<div class="t">${P(u)}</div>${sub ? `<div class="s">${sub}</div>` : ''}`;
  const periodLine = (label, p, k, unitOne, unitMany) => (k ? U.K.coverRow(label, `${pl(k, unitOne, unitMany)}, ${range(p)}`) : '');

  /* ---------- Accueil ---------- */
  function home() {
    const A = st.agg, W = A.watch, Pr = A.profile || {}, acc = st.acc, N = A.net;
    const whoMe = acc.name || acc.user ? `${acc.name ? P(acc.name) : ''}${acc.user ? ` <span class="pii faint">@${esc(acc.user)}</span>` : ''}` : '';
    const [big, sub, per, months] = W ? [W.n, $t('vidéos ouvertes'), $t`historique de visionnage du ${fdm(W.first)} au ${fdm(W.last)}`, W.months] : A.likes.n ? [A.likes.n, $t("j'aime donnés"), $t`du ${fdm(A.likes.first)} au ${fdm(A.likes.last)}`, A.likes.months] : [A.msgs.n, $t('messages'), range(A.period.m) || $t('aucune date')];
    let h = '<div class="view tt">' + U.K.hero({ plat: 'tiktok', badge: 'TikTok', who: whoMe, n: big, sub, per, months,
      note: W ? $t("TikTok note chaque vidéo qui s'affiche, même un swipe d'une seconde : c'est un nombre de vidéos, pas un temps regardé.") : $t("Pas d'historique de visionnage dans tes exports."),
      quips: [['nuit', { n: A.clock.n ? A.clock.hours.slice(0, 5).reduce((x, v) => x + v, 0) : 0, tot: A.clock.n || 1, quoi: $t('actions') }], ['session', { n: W && W.top[0] ? W.top[0][2] : 0 }],
        ['pouce', { n: W && W.bestDay ? W.bestDay.n : 0 }], ['pistage', { n: A.off ? A.off.n : 0, src: A.off ? A.off.nSources : 0 }]] });
    const tiles = [], sum = Pr.sum || {}, K = U.K.tile;
    if (W) tiles.push(K('data-ttgo="visionnage"', $t('Sessions de visionnage'), n(W.sessions), $t`${pl(W.perSession, 'vidéo', 'vidéos')} par session en médiane`));
    if (A.likes.n) tiles.push(K('data-ttgo="likes"', $t("J'aime donnés"), n(A.likes.n), $t`depuis le ${fdm(A.likes.first)}`));
    // Le réseau : trois tuiles et le détail dessous (avant la 5.4.0, une carte répétait les mêmes chiffres plus bas)
    const fol = Pr.followers != null ? Pr.followers : N && N.nF, fing = Pr.following != null ? Pr.following : N && N.nG;
    if (fol != null) tiles.push(K('data-ttnet="fans"', $t('Abonnés'), n(fol), N && N.mutual ? $t`dont ${n(N.mutual.length)} mutuels` : $t('d\'après ton profil')));
    if (fing != null) tiles.push(K('data-ttnet="notBack"', $t('Abonnements'), n(fing), N && N.notBack ? $t`${n(N.notBack.length)} sans retour` : $t('d\'après ton profil')));
    if (Pr.likes != null) tiles.push(K(A.posts.n ? 'data-ttgo="publications"' : 'data-ttslot="network"', $t("J'aime reçus"), n(Pr.likes), $t('sur tes publications')));
    if (A.msgs.n) tiles.push(K('data-ttslot="messages"', $t('Messages'), n(A.msgs.n), `${pl(A.msgs.nPeople, 'personne', 'personnes')}${A.msgs.groups.length ? ', ' + pl(A.msgs.groups.length, 'groupe', 'groupes') : ''}`));
    if (A.off) tiles.push(K('data-ttgo="hors"', $t('Activité hors TikTok'), n(A.off.n), pl(A.off.nSources, 'source extérieure', 'sources extérieures')));
    if (tiles.length % 2 && A.comments.n) tiles.push(K('data-ttgo="commentaires"', $t('Commentaires'), n(A.comments.n), $t`depuis le ${fdm(A.comments.first)}`));
    h += U.K.tiles(tiles);
    if (N && N.mutual) h += `<button class="change" data-ttslot="network"><span>${$t`${pl(N.mutual.length, 'abonnement mutuel', 'abonnements mutuels')}, ${pl(N.notBack.length, 'compte suivi', 'comptes suivis')} sans retour, ${pl(N.fansOnly.length, 'abonné', 'abonnés')} que tu ne suis pas (listes du ${fdk(N.dateF)}).`}</span></button>`;
    // Compteurs depuis l'inscription (résumé de TikTok)
    if (sum.watchedEnd != null || sum.commented != null || sum.shared != null) {
      h += `<div class="card" id="tt-inscription"><h2>${$t`Depuis l'inscription`}</h2><p class="faint">${$t`Compteurs tenus par TikTok depuis la création du compte : ils couvrent bien plus que les listes détaillées de l'export.`}</p>
        <div class="kv">${sum.watchedEnd != null ? `<div><b>${n(sum.watchedEnd)}</b><span>${$t`vidéos vues jusqu'au bout`}</span></div>` : ''}${sum.commented != null ? `<div><b>${n(sum.commented)}</b><span>${$t`vidéos commentées`}</span></div>` : ''}${sum.shared != null ? `<div><b>${n(sum.shared)}</b><span>${$t`vidéos partagées`}</span></div>` : ''}</div></div>`;
    }
    // Horloge : toutes tes actions datées
    const C = A.clock;
    if (C.n) {
      h += `<div class="card" id="tt-horloge-home"><h2>${$t`Ton horloge TikTok`}</h2><p class="faint">${$t`Toutes tes actions datées (vidéos ouvertes, j'aime, favoris, commentaires, recherches, partages, publications, messages envoyés), heure du téléphone.`}</p>${hoursHTML(C.hours, $t('de tes actions'))}
        ${C.bestNight ? `<p class="faint">${$t`Ta nuit la plus active : le ${esc(dayName(C.bestNight.dk))}, ${pl(C.bestNight.n, 'action', 'actions')} entre minuit et 5 h.`}</p>` : ''}</div>`;
    }
    h += U.shareTiles() + coverHTML() + '</div>';
    main.innerHTML = h;
    fill(main);
  }
  // Ce que couvre l'archive : la vraie période de chaque liste (jamais étendue ni devinée)
  function coverHTML() {
    const A = st.agg, Pd = A.period, Nn = A.n, N = A.net;
    const L = [periodLine($t('Historique de visionnage'), Pd.W, Nn.W, $k('vidéo'), $k('vidéos')), periodLine($t("J'aime"), Pd.L, Nn.L, $k("j'aime"), $k("j'aime")), periodLine($t('Favoris'), Pd.F, Nn.F, $k('favori'), $k('favoris')),
      periodLine($t('Commentaires'), Pd.C, Nn.C, $k('commentaire'), $k('commentaires')), periodLine($t('Recherches'), Pd.Q, Nn.Q, $k('recherche'), $k('recherches')), periodLine($t('Partages'), Pd.S, Nn.S, $k('partage'), $k('partages')),
      periodLine($t('Republications'), Pd.R, Nn.R, $k('republication'), $k('republications')), periodLine($t('Publications'), Pd.P, Nn.P, $k('publication'), $k('publications')), periodLine($t('Messages'), Pd.m, Nn.m, $k('message'), $k('messages')),
      periodLine($t('Vues de ton profil'), Pd.V, Nn.V, $k('vue'), $k('vues')), periodLine($t('Activité hors TikTok'), Pd.O, Nn.O, $k('événement'), $k('événements'))].filter(Boolean);
    if (N && N.snaps.length) L.push(U.K.coverRow($t('Abonnés et abonnements'), $t`${pl(N.snaps.length, 'liste datée', 'listes datées')}, la dernière du ${fdk(N.snaps[N.snaps.length - 1][0])}`));
    const nImp = (st.acc.imports || []).length;
    return U.K.cover('tt-couverture', $t`Chaque liste a sa propre période. L'historique de visionnage ne remonte en général qu'à quelques mois, bien moins loin que tes j'aime ou tes commentaires. Miroir additionne les exports sans doublon (${pl(nImp, 'import', 'imports')} jusqu'ici).`, L);
  }

  /* ---------- Activité ---------- */
  const SECS = LG.keep(() => [['visionnage', $t('Visionnage')], ['likes', $t("J'aime & favoris")], ['commentaires', $t('Commentaires')], ['recherches', $t('Recherches')], ['partages', $t('Partages')], ['publications', $t('Publications')], ['horloge', $t('Horloge')], ['hors', $t('Hors TikTok')]]);
  function activity() {
    const A = st.agg, W = A.watch;
    const has = { visionnage: !!W, likes: A.likes.n || A.favs.n || A.favs.sounds || A.favs.effects, commentaires: A.comments.n, recherches: A.searches.n, partages: A.shares.n || A.reposts.n, publications: A.posts.n, horloge: A.clock.n, hors: !!A.off };
    let h = `<div class="view tt"><h1 class="ttl">${$t`Activité`}</h1><p class="lede">${$t`Ce que tu fais sur TikTok, liste par liste, avec la vraie période de chacune ; et ce que d'autres applis et sites envoient à TikTok.`}</p>
      <div class="chips jump">${SECS.filter(([k]) => has[k]).map(([k, l]) => `<button class="chip" data-ttgo="${k}">${l}</button>`).join('')}</div>`;
    if (W) {
      const gap = W.gap == null ? null : Math.round(W.gap / 1000);
      h += `<div class="card" id="tt-visionnage"><h2>${$t`Visionnage`}</h2><p class="tt-bounds">${$t`Historique de visionnage du ${fdm(W.first)} au ${fdm(W.last)}`}</p>
        <div class="kv">${kvn(W.n, 'vidéo ouverte', 'vidéos ouvertes')}${kvn(W.sessions, 'session', 'sessions')}${kvn(W.perSession, 'vidéo par session (médiane)', 'vidéos par session (médiane)')}</div>
        <div class="kv">${kvn(W.distinct, 'vidéo différente', 'vidéos différentes')}${kvn(W.days, 'jour avec au moins une vidéo', 'jours avec au moins une vidéo')}${kvn(W.perDay, 'session par jour (médiane)', 'sessions par jour (médiane)')}</div>
        ${U.K.why($t('Une session, et pourquoi aucune durée'), $t`Une session : des vidéos ouvertes à moins de ${Math.round(A.session / 60000)} min d'écart.${gap != null ? ` ${$t`Dans une session, une nouvelle vidéo toutes les ${esc(gap < 60 ? $t`${gap} s` : $t`${LG.n(Math.round(gap / 6) / 10)} min`)} en médiane.`}` : ''} TikTok ne dit pas combien de temps chaque vidéo est restée à l'écran : aucune durée de visionnage n'est calculée.`)}
        <h3 class="sec">${$t`Taille des sessions`}</h3>${hbars(W.sizes.map(([l, v]) => [$x(l), v]))}
        <h3 class="sec">${$t`Tes plus longues sessions`}</h3><div class="plist">${moreList(W.top.map(s => `<div class="frow"><div class="main"><div class="t">${esc(dayTitle(T.dkOf(s[0])))}</div><div class="faint">${$t`de ${HM.format(new Date(s[0]))} à ${HM.format(new Date(s[1]))} · entre la première et la dernière vidéo`}</div></div><div class="end num">${pl(s[2], 'vidéo', 'vidéos')}</div></div>`), 5)}</div>
        ${W.top[0] ? U.quipP(E.quip('session', { n: W.top[0][2] })) : ''}
        <h3 class="sec">${$t`Mois par mois`}</h3><div class="chart" id="ttw-m"></div>
        ${W.bestDay ? `<p class="faint">${$t`Journée record : ${esc(dayName(W.bestDay.dk))}, ${pl(W.bestDay.n, 'vidéo ouverte', 'vidéos ouvertes')}. ${pl(W.night, 'vidéo', 'vidéos')} entre minuit et 5 h.`}</p>` : ''}
        <h3 class="sec">${$t`À quelle heure`}</h3>${hoursHTML(W.hours, $t('des vidéos'))}</div>`;
    }
    if (has.likes) {
      const L = A.likes, F = A.favs;
      h += `<div class="card" id="tt-likes"><h2>${$t`J'aime et favoris`}</h2>
        <div class="kv"><div><b>${n(L.n)}</b><span>${$t`j'aime donnés`}</span></div><div><b>${n(F.n)}</b><span>${$t`vidéos en favoris`}</span></div>${F.sounds != null || F.effects != null ? `<div><b>${n((F.sounds || 0) + (F.effects || 0))}</b><span>${$t`sons et effets favoris`}</span></div>` : ''}</div>
        <p class="faint">${L.n ? $t`J'aime ${range([L.first, L.last])}.` : ''} ${F.n ? $t`Favoris ${range([F.first, F.last])}.` : ''}${F.sounds != null ? ` ${pl(F.sounds, 'son favori', 'sons favoris')}` : ''}${F.effects != null ? `, ${pl(F.effects, 'effet favori', 'effets favoris')}` : ''}${F.sounds != null || F.effects != null ? '.' : ''}</p>
        ${L.n ? `<h3 class="sec">${$t`J'aime, mois par mois`}</h3><div class="chart" id="ttl-m"></div>` : ''}${F.n ? `<h3 class="sec">${$t`Favoris, mois par mois`}</h3><div class="chart" id="ttf-m"></div>` : ''}</div>`;
    }
    if (A.comments.n) {
      const Cm = A.comments;
      h += `<div class="card" id="tt-commentaires"><h2>${$t`Tes commentaires`}</h2><p class="faint">${pl(Cm.n, 'commentaire', 'commentaires')} ${range([Cm.first, Cm.last])}.</p>
        <div class="chart" id="ttc-m"></div>
        <h3 class="sec">${$t`Les plus récents`}</h3><div class="plist">${moreList(Cm.recent.map(c => `<div class="frow cmt"><div class="main"><div class="t pii">${esc(c[2])}</div><div class="faint">${fdtm(c[0])}</div></div>${c[3] ? `<div class="end">${ext(vidUrl(c[3]), $t('Vidéo'))}</div>` : ''}</div>`), 5)}</div>
        ${Cm.words.length ? `<h3 class="sec">${$t`Tes mots`}</h3><div class="words">${Cm.words.slice(0, 24).map(([w, v]) => `<button class="word pii" data-ttsearch="${esc(w)}">${esc(w)} <b>${n(v)}</b></button>`).join('')}</div>` : ''}</div>`;
    }
    if (A.searches.n) {
      const Q = A.searches;
      h += `<div class="card" id="tt-recherches"><h2>${$t`Tes recherches`}</h2><p class="faint">${pl(Q.n, 'recherche', 'recherches')} (${pl(Q.distinct, 'différente', 'différentes')}) ${range([Q.first, Q.last])}.</p>
        <h3 class="sec">${$t`Les plus fréquentes`}</h3><div class="words">${Q.top.slice(0, 20).map(t => `<span class="word pii">${esc(t[0])} <b>${n(t[1])}</b></span>`).join('')}</div>
        <h3 class="sec">${$t`Les plus récentes`}</h3><div class="plist">${moreList(Q.recent.map(q => `<div class="frow"><div class="main"><div class="t pii">${esc(q[1])}</div><div class="faint">${fdtm(q[0])}</div></div></div>`), 5)}</div>
        <h3 class="sec">${$t`Mois par mois`}</h3><div class="chart" id="ttq-m"></div></div>`;
    }
    if (has.partages) {
      const Sh = A.shares, Rp = A.reposts;
      h += `<div class="card" id="tt-partages"><h2>${$t`Partages et republications`}</h2>
        <div class="kv"><div><b>${n(Sh.n)}</b><span>${$t`partages`}</span></div><div><b>${n(Rp.n)}</b><span>${$t`republications`}</span></div></div>
        <p class="faint">${Sh.n ? $t`Partages ${range([Sh.first, Sh.last])}.` : ''} ${Rp.n ? $t`Republications ${range([Rp.first, Rp.last])}.` : ''}</p>
        ${Sh.how.length ? `<h3 class="sec">${$t`Comment tu partages`}</h3>${hbars(T.valuesFr(Sh.how))}` : ''}${Sh.what.length > 1 ? `<h3 class="sec">${$t`Ce que tu partages`}</h3>${hbars(Sh.what.map(([l, v]) => [l, v]))}` : ''}
        ${Rp.n ? `<h3 class="sec">${$t`Republications, mois par mois`}</h3><div class="chart" id="ttr-m"></div>` : ''}</div>`;
    }
    if (A.posts.n) {
      const Po = A.posts;
      h += `<div class="card" id="tt-publications"><h2>${$t`Tes publications`}</h2>
        <div class="kv"><div><b>${n(Po.n)}</b><span>${$t`publications`}</span></div><div><b>${n(Po.likes)}</b><span>${$t`j'aime reçus dessus`}</span></div>${Po.best && Po.best[2] != null ? `<div><b>${n(Po.best[2])}</b><span>${$t`pour la plus aimée`}</span></div>` : ''}</div>
        <p class="faint">${$t`${range([Po.first, Po.last]).replace(/^./, c => c.toUpperCase())}. Miroir ne garde ni la vidéo, ni sa couverture, ni ses liens.`}</p>
        <div class="plist">${moreList(Po.list.map(p0 => `<div class="frow"><div class="main"><div class="t pii">${esc(p0[1] || $t('Sans titre'))}</div><div class="faint">${fdm(p0[0])}${p0[3] ? ' · ' + esc(visFr(p0[3])) : ''}${p0[4] ? ` · <span class="pii">${esc(p0[4])}</span>` : ''}</div></div><div class="end num">${p0[2] != null ? n(p0[2]) + ' ♥' : ''}</div></div>`), 5)}</div>
        ${Po.vis.length > 1 ? `<h3 class="sec">${$t`Qui peut les voir`}</h3>${hbars(T.valuesFr(Po.vis))}` : ''}</div>`;
    }
    if (A.clock.n) {
      const C = A.clock, wd = new Array(7).fill(0);
      C.heat.forEach((v, i) => { wd[Math.floor(i / 24)] += v; });
      h += `<div class="card" id="tt-horloge"><h2>${$t`Ton horloge`}</h2><p class="faint">${$t`${pl(C.n, 'action datée', 'actions datées')}, heure du téléphone.`}${C.bestNight ? ` ${$t`Nuit record : ${esc(dayName(C.bestNight.dk))} (${pl(C.bestNight.n, 'action', 'actions')} entre minuit et 5 h).`}` : ''}</p>${hoursHTML(C.hours, $t('de tes actions'))}
        <h3 class="sec">${$t`Jours de la semaine`}</h3>${hbars(U.DAYS.map((d, i) => [d, wd[i]]))}
        <h3 class="sec">${$t`Jour × heure`}</h3>${heatHTML(C.heat, 'ttheat', $t('actions'))}</div>`;
    }
    if (A.off) h += offHTML(A.off);
    h += '</div>';
    main.innerHTML = h;
    fill(main);
    placeHourLabels(main);
    const draw = (id, months, unit) => { const b = $('#' + id); if (b) drawBars(b, months, unit); };
    if (W) draw('ttw-m', W.months, $t('vidéos ouvertes'));
    draw('ttl-m', A.likes.months, $t("j'aime")); draw('ttf-m', A.favs.months, $t('favoris')); draw('ttc-m', A.comments.months, $t('commentaires'));
    draw('ttq-m', A.searches.months, $t('recherches')); draw('ttr-m', A.reposts.months, $t('republications'));
    if (A.off) draw('tto-m', A.off.months, $t('événements'));
  }
  const evs = L => LX.fusion(L.map(([e, v]) => [$x(e), v])); // deux codes de même sens sont additionnés
  // Activité hors TikTok : ce que des applis, sites et annonceurs partenaires transmettent à TikTok
  function offHTML(O) {
    return `<div class="card" id="tt-hors"><h2>${$t`Activité hors TikTok`}</h2>
      <p class="faint">${$t`Ce que des applis, sites et annonceurs partenaires envoient à TikTok, même quand tu n'es pas sur TikTok.`}</p>
      <div class="kv">${kvn(O.n, 'événement reçu par TikTok', 'événements reçus par TikTok')}${kvn(O.nSources, 'source extérieure', 'sources extérieures')}${kvn(evs(O.events).length, "type d'événement", "types d'événement")}</div>
      <p class="faint">${$t`${range([O.first, O.last]).replace(/^./, c => c.toUpperCase())}. TikTok exporte cette liste deux fois : chaque événement (date, source, type) n'est compté qu'une fois.`}</p>${U.quipP(E.quip('pistage', { n: O.n, src: O.nSources }))}${U.K.why($t('Ce qu\'ils envoient, et pourquoi'), $t('Ce que tu fais chez eux (ouvrir une appli, consulter un produit, acheter, t\'inscrire…), pour mesurer et cibler la publicité. TikTok le rattache à ton compte.'))}
      <h3 class="sec">${$t`Qui envoie le plus`}</h3><div class="plist">${moreList(O.sources.map(s0 => `<div class="frow"><div class="main"><div class="t">${esc($x(s0[0]))}</div><div class="faint">${esc(s0[4].map(e => `${LX.evenement($x(e[0]))} (${n(e[1])})`).join(', '))} · ${U.K.range(s0[2], s0[3])}</div></div><div class="end num">${n(s0[1])}</div></div>`), 8)}</div>
      <h3 class="sec">${$t`Types d'événement`}</h3>${hbars(evs(O.events).slice(0, 12))}
      <h3 class="sec">${$t`Mois par mois`}</h3><div class="chart" id="tto-m"></div></div>`;
  }

  /* ---------- Messages ---------- */
  const MTABS = LG.keep(() => [['people', $t('Personnes')], ['groups', $t('Groupes')], ['back', $t('Vidéos aimées')]]);
  function messages() {
    const A = st.agg, Mg = A.msgs, t = Mg.tot;
    if (!Mg.n) { main.innerHTML = `<div class="view tt"><h1 class="ttl">${$t`Messages`}</h1><p class="empty">${$t`Aucun message privé dans tes exports.`}</p></div>`; return; }
    const cnt = { people: Mg.nPeople, groups: Mg.groups.length, back: Mg.back.length };
    if (!cnt[st.mtab] && st.mtab !== 'people') st.mtab = 'people';
    const lede = { people: $t('Tes discussions à deux, de la plus fournie à la plus calme. En violet ce qui vient de toi, en vert ce qui vient de l\'autre.'), groups: $t('Tes discussions de groupe.'), back: $t('Les personnes dont les vidéos envoyées en message ont fini dans tes j\'aime ou tes favoris.') }[st.mtab];
    const written = t.k.T[0] + t.k.T[1], vids = t.k.V[0] + t.k.V[1], links = t.k.L[0] + t.k.L[1];
    let h = `<div class="view tt"><h1 class="ttl">${$t`Messages`}</h1><p class="lede">${pl(Mg.n, 'message', 'messages')} ${range([Mg.first, Mg.last])}.</p>
      <div class="card"><div class="kv"><div><b>${n(written)}</b><span>${$t`messages écrits`}</span></div><div><b>${n(vids)}</b><span>${$t`vidéos TikTok partagées`}</span></div><div><b>${n(links + t.k.K[0] + t.k.K[1] + t.k.O[0] + t.k.O[1])}</b><span>${$t`liens, autocollants et autres`}</span></div></div>
      ${Mg.meKnown ? `<div class="bal">${balrow($t('Écrits'), t.k.T[0], t.k.T[1])}${balrow($t('Vidéos'), t.k.V[0], t.k.V[1])}</div>` : `<p class="faint">${$t`Ton pseudo n'apparaît pas dans l'export : qui écrit quoi ne peut pas être séparé.`}</p>`}</div>
      ${t.vin ? `<button class="change" data-ttmtab="back"><span>${$t`Vidéos reçues en message qui ont fini dans tes j'aime ou favoris : <b>${n(t.either)}</b> sur ${n(t.vin)} (dont ${n(t.after)} après réception).`}</span></button>` : ''}
      <p class="lede">${esc(lede)}</p>
      <div class="chips" role="tablist">${MTABS.map(([k, l]) => `<button class="chip${st.mtab === k ? ' on' : ''}" data-ttmtab="${k}" role="tab" aria-selected="${st.mtab === k}">${l} <b>${n(cnt[k])}</b></button>`).join('')}</div>
      ${st.mtab === 'people' ? `<label class="search">${ICON.search}<input type="search" id="ttq" placeholder="${$t`Filtrer par pseudo`}" autocomplete="off" autocapitalize="off" spellcheck="false" value="${esc(st.q || '')}"></label>` : ''}<div class="lbox" id="ttlist"></div></div>`;
    main.innerHTML = h;
    drawMsgList();
    fill(main);
  }
  function drawMsgList() {
    const box = $('#ttlist');
    if (!box) return;
    const Mg = st.agg.msgs, q = E.normText(st.q || '').trim();
    let h = '';
    if (st.mtab === 'people') {
      const rows = Mg.ranks.map((r, i) => [r, i]).filter(([r]) => !q || E.normText(r[1]).includes(q)).map(([r, i]) => `<button class="prow rk" data-ttc="${esc(r[0])}"><span class="rkn num">${i + 1}</span><div class="main"><div class="t">${P(r[1])}</div><div class="s">${pl(r[2], 'message', 'messages')} · ${pl(r[5], 'écrit', 'écrits')}, ${pl(r[6], 'vidéo', 'vidéos')}</div>${Mg.meKnown ? split(r[3], r[4]) : ''}</div></button>`);
      h = `<div class="plist ranks">${moreList(rows, 25) || `<p class="empty">${$t`Personne ici.`}</p>`}</div>`;
    } else if (st.mtab === 'groups') {
      h = `<div class="plist">${moreList(Mg.groups.map(g => `<button class="prow" data-ttconv="${esc(g[0])}"><span class="pav">${NOTE}</span><div class="main"><div class="t">${$t`Groupe ${P(g[1])}`}</div><div class="s">${$t`${pl(g[2], 'message', 'messages')}, dont ${n(g[3])} de toi · ${pl(g[4], 'participant vu', 'participants vus')}${g[7] ? ` · ${$t`le plus bavard : ${P(g[7][0])}`}` : ''} · dernier le ${fdm(g[6])}`}</div></div></button>`), 20) || `<p class="empty">${$t`Aucun groupe.`}</p>`}</div>`;
    } else {
      h = `<div class="plist">${moreList(Mg.back.map(b => `<button class="prow" data-ttc="${esc(b[0])}">${avatar(b[1])}<div class="main"><div class="t">${P(b[1])}</div><div class="s">${$t`${n(b[2])} de ses ${pl(b[3], 'vidéo envoyée', 'vidéos envoyées')} dans tes j'aime ou favoris · ${n(b[4])} après réception`}</div></div><span class="end num">${n(b[2])}</span></button>`), 20) || `<p class="empty">${$t`Aucune vidéo reçue en message ne se retrouve dans tes j'aime ou tes favoris.`}</p>`}</div>`;
    }
    box.innerHTML = h;
    fill(box);
  }
  function personSheet(c) {
    const p = st.agg.P[c];
    if (!p) return toast($t('Aucun message avec ce compte dans tes exports.'));
    if (p.g) return convSheet(c);
    const sh = sheet(p.name);
    sh.el.classList.add('pii-title', 'tt-fiche');
    const k = p.k, meK = st.agg.msgs.meKnown;
    let h = `<div class="ent-head">${avatar(p.name, true)}<div><div class="n pii">@${esc(p.name)}</div><div class="u">${relOf(p.name)}</div></div></div>
      <div class="kv"><div><b>${n(p.n)}</b><span>${$t`messages`}</span></div><div><b>${n(p.days)}</b><span>${$t`jours d'échange`}</span></div><div><b>${n(p.vin)}</b><span>${$t`vidéos reçues de sa part`}</span></div></div>`;
    if (meK) h += `<h3 class="sec">${$t`Qui envoie quoi`}</h3><div class="bal">${k.T[0] + k.T[1] ? `${balrow($t('Écrits'), k.T[0], k.T[1])}` : ''}${k.V[0] + k.V[1] ? `${balrow($t('Vidéos'), k.V[0], k.V[1])}` : ''}${k.L[0] + k.L[1] ? `${balrow($t('Liens'), k.L[0], k.L[1])}` : ''}</div><p class="faint">${$t`Violet : toi ; vert : ${P('@' + p.name)}.`}</p>`;
    if (p.vin) {
      h += `<h3 class="sec">${$t`Ses vidéos qui ont fini dans tes j'aime ou favoris`}</h3><p class="faint">${$t`${n(p.either)} sur ${pl(p.vin, 'vidéo reçue', 'vidéos reçues')} : ${pl(p.liked, "j'aime", "j'aime")}, ${pl(p.faved, 'favori', 'favoris')}, dont ${n(p.after)} après réception.`}</p>`;
      if (p.hits.length) h += `<div class="plist">${moreList(p.hits.map(x => `<div class="frow"><div class="main"><div class="t">${$t`Reçue le ${fdm(x[1])}`}</div><div class="faint">${[x[2] ? $t`j'aime le ${fdm(x[2])}` : '', x[3] ? $t`favori le ${fdm(x[3])}` : ''].filter(Boolean).join(' · ')}</div></div><div class="end">${ext(vidUrl(x[0]), $t('Vidéo'))}</div></div>`), 5)}</div>`;
    }
    h += `<h3 class="sec">${$t`Repères`}</h3><div class="plist"><div class="frow"><div class="main"><div class="t">${$t`Premier message dans tes exports`}</div><div class="faint">${$t`le ${esc(DAYF.format(new Date(p.first)))} à ${HM.format(new Date(p.first))}`}</div></div></div>
      <div class="frow"><div class="main"><div class="t">${$t`Dernier message`}</div><div class="faint">${$t`le ${esc(DAYF.format(new Date(p.last)))} à ${HM.format(new Date(p.last))}`}</div></div></div></div>
      <h3 class="sec">${$t`Mois par mois`}</h3><div class="chart" id="tt-pm"></div><h3 class="sec">${$t`À quelle heure`}</h3>${hoursHTML(p.hours, $t('des messages'))}
      <div class="actions"><button class="btn sm pri" data-ttconv="${esc(c)}">${$t`Ouvrir la discussion`}</button>${ext(userUrl(p.name), $t('Ouvrir dans TikTok'))}</div>`;
    sh.body.innerHTML = h;
    fill(sh.body);
    drawBars($('#tt-pm', sh.body), p.months, $t('messages'));
  }
  // Où ce compte se trouve dans ton réseau (dernière liste datée)
  function relOf(u) {
    const N = st.agg.net;
    if (!N) return '';
    const has = L => !!(L && L.some(r => r[0].toLowerCase() === u.toLowerCase()));
    if (has(N.blocked)) return $t('Bloqué');
    if (has(N.mutual)) return $t('Abonnement mutuel');
    if (has(N.notBack)) return $t('Tu le suis, il ne te suit pas');
    if (has(N.fansOnly)) return $t('Il te suit, tu ne le suis pas');
    return N.mutual ? $t('Ni abonné ni abonnement') : '';
  }
  const ROW_TXT = LG.keep(() => ({ V: $t('🎬 vidéo TikTok partagée'), K: $t('autocollant ou média'), O: $t('élément vide') }));
  function rowOf(r, group, likeIds, favIds) {
    const t = r.tm + (r.ms || 0), hm = HM.format(new Date(t)), mine = st.agg.me && r.f.toLowerCase() === st.agg.me.toLowerCase();
    let body;
    if (r.t === 'T') body = `<span class="pii">${esc(r.x || '')}</span>`;
    else if (r.t === 'V') body = `<i class="faint">${ROW_TXT.V}</i>${likeIds.has(r.v) ? ` <b class="lit">${$t`♥ dans tes j'aime`}</b>` : ''}${favIds.has(r.v) ? ` <b class="lit">${$t`★ en favori`}</b>` : ''} ${ext(vidUrl(r.v), $t('Voir'))}`;
    else if (r.t === 'L') body = `<i class="faint">${$t`🔗 lien · ${esc(r.d || '')}`}</i>`;
    else body = `<i class="faint">${ROW_TXT[r.t] || $t('élément')}</i>`;
    return `<div class="msg${mine ? ' me' : ''}"><small>${!mine && group ? `<span class="pii">${esc(r.f)}</span> · ` : ''}${hm}</small>${body}</div>`;
  }
  async function convSheet(c, focus) {
    const p = st.agg.P[c] || { name: c.slice(2), g: c[0] === 'g' ? 1 : 0 };
    const sh = sheet(p.g ? $t`Groupe ${p.name}` : '@' + p.name);
    sh.el.classList.add('pii-title');
    sh.body.innerHTML = `<p class="hint">${$t`Lecture de la discussion…`}</p>`;
    const all = await T.convRecords(S.db, c);
    const likeIds = new Set(), favIds = new Set();
    for (const x of p.hits || []) { if (x[2]) likeIds.add(x[0]); if (x[3]) favIds.add(x[0]); }
    let shown = Math.min(all.length, 150);
    if (focus) { const i = all.findIndex(r => r.tm === focus[0] && r.h === focus[1]); if (i >= 0) shown = Math.max(shown, all.length - i + 20); }
    const draw = () => {
      let html = '', day = '';
      for (const r of all.slice(Math.max(0, all.length - shown))) {
        const d = DAYF.format(new Date(r.tm));
        if (d !== day) { html += `<div class="day">${esc(d)}</div>`; day = d; }
        html += `<div class="mwrap${focus && r.tm === focus[0] && r.h === focus[1] ? ' focus' : ''}">${rowOf(r, !!p.g, likeIds, favIds)}</div>`;
      }
      return html;
    };
    sh.body.innerHTML = `<div class="kv"><div><b>${n(all.length)}</b><span>${$t`messages`}</span></div><div><b>${n(all.filter(r => r.t === 'T').length)}</b><span>${$t`écrits`}</span></div><div><b>${n(all.filter(r => r.t === 'V').length)}</b><span>${$t`vidéos`}</span></div></div>
      <p class="faint">${all.length ? `${$t`Du ${fdm(all[0].tm)} au ${fdm(all[all.length - 1].tm)}, dans l'ordre du temps.`} ` : ''}${$t`Les liens ne gardent que leur site ; autocollants et médias n'ont pas de contenu (leurs liens signés ne sont jamais gardés).`}</p>
      ${!p.g ? `<div class="actions"><button class="btn sm" data-ttc="${esc(c)}">${$t`Fiche de ${P('@' + p.name)}`}</button></div>` : ''}
      <div class="reader"><button class="btn sm full" data-ttolder>${$t`Plus anciens`}</button><div class="msgs">${draw()}</div></div>`;
    const older = $('[data-ttolder]', sh.body), box = $('.msgs', sh.body);
    older.classList.toggle('hidden', shown >= all.length);
    older.addEventListener('click', () => { const h0 = box.scrollHeight; shown = Math.min(all.length, shown + 200); box.innerHTML = draw(); older.classList.toggle('hidden', shown >= all.length); sh.body.scrollTop += box.scrollHeight - h0; });
    const f = $('.focus', box);
    setTimeout(() => { if (f) f.scrollIntoView({ block: 'center' }); else sh.body.scrollTop = sh.body.scrollHeight; }, 350);
  }

  /* ---------- Réseau ---------- */
  const NTABS = LG.keep(() => [['mutual', $t('Mutuels')], ['notBack', $t('Sans retour')], ['fansOnly', $t('Non suivis')], ['blocked', $t('Bloqués')], ['evolution', $t('Évolution')], ['views', $t('Vues du profil')]]);
  function network() {
    const A = st.agg, N = A.net;
    if (!N && !A.views) { main.innerHTML = `<div class="view tt"><h1 class="ttl">${$t`Réseau`}</h1><p class="empty">${$t`Ni abonnés, ni abonnements, ni bloqués dans tes exports.`}</p></div>`; return; }
    const cnt = { mutual: N && N.mutual ? N.mutual.length : 0, notBack: N && N.notBack ? N.notBack.length : 0, fansOnly: N && N.fansOnly ? N.fansOnly.length : 0, blocked: N && N.blocked ? N.blocked.length : 0, evolution: N ? N.snaps.length : 0, views: A.views ? A.views.people.length : 0 };
    const ok = NTABS.filter(([k]) => cnt[k] || (N && (k === 'mutual' || k === 'evolution')));
    if (st.ntab === 'fans') st.ntab = 'fansOnly';
    if (!ok.some(([k]) => k === st.ntab)) st.ntab = ok.length ? ok[0][0] : 'views';
    const lede = { mutual: $t('Vous vous suivez l\'un l\'autre.'), notBack: $t('Tu les suis, ils ne te suivent pas.'), fansOnly: $t('Ils te suivent, tu ne les suis pas.'), blocked: $t('Les comptes que tu as bloqués.'),
      evolution: $t('Quand tes abonnés et tes abonnements sont arrivés, et ce qui a changé d\'un export à l\'autre.'), views: $t('Qui a regardé ton profil, d\'après TikTok (il n\'en garde que les dernières semaines, et seulement si la fonction est activée).') }[st.ntab];
    let h = `<div class="view tt"><h1 class="ttl">${$t`Réseau`}</h1>${N ? `<p class="lede tight">${N.nF != null ? $t`${pl(N.nF, 'abonné', 'abonnés')} dans la liste du ${fdk(N.dateF)}` : $t('Pas de liste d\'abonnés')} · ${N.nG != null ? pl(N.nG, 'abonnement', 'abonnements') : $t('pas de liste d\'abonnements')}${N.nB != null ? ' · ' + pl(N.nB, 'bloqué', 'bloqués') : ''}.</p>` : ''}
      <p class="lede">${esc(lede)}</p>
      <div class="chips" role="tablist">${ok.map(([k, l]) => `<button class="chip${st.ntab === k ? ' on' : ''}" data-ttntab="${k}" role="tab" aria-selected="${st.ntab === k}">${l} <b>${n(cnt[k])}</b></button>`).join('')}</div>
      ${['mutual', 'notBack', 'fansOnly', 'blocked'].includes(st.ntab) ? `<label class="search">${ICON.search}<input type="search" id="ttnq" placeholder="${$t`Filtrer par pseudo`}" autocomplete="off" autocapitalize="off" spellcheck="false" value="${esc(st.q || '')}"></label>` : ''}<div class="lbox" id="ttnet"></div></div>`;
    main.innerHTML = h;
    drawNet();
  }
  function drawNet() {
    const box = $('#ttnet');
    if (!box) return;
    const A = st.agg, N = A.net, q = E.normText(st.q || '').trim();
    const match = u => !q || E.normText(u).includes(q);
    const row = (u, sub) => `<button class="prow" data-ttu="${esc(u)}">${avatar(u)}<div class="main">${who('@' + u, sub)}</div></button>`;
    let h = '';
    if (st.ntab === 'mutual') h = N.mutual ? moreList(N.mutual.filter(r => match(r[0])).map(r => row(r[0], $t`tu le suis depuis le ${fdm(r[1])} · il te suit depuis le ${fdm(r[2])}`)), 30) || `<p class="empty">${$t`Personne.`}</p>` : `<p class="empty">${$t`Il faut les deux listes (abonnés et abonnements) dans le même export.`}</p>`;
    else if (st.ntab === 'notBack') h = moreList((N.notBack || []).filter(r => match(r[0])).map(r => row(r[0], $t`suivi depuis le ${fdm(r[1])}`)), 30) || `<p class="empty">${$t`Personne.`}</p>`;
    else if (st.ntab === 'fansOnly') h = moreList((N.fansOnly || []).filter(r => match(r[0])).map(r => row(r[0], $t`abonné depuis le ${fdm(r[1])}`)), 30) || `<p class="empty">${$t`Personne.`}</p>`;
    else if (st.ntab === 'blocked') h = moreList((N.blocked || []).filter(r => match(r[0])).map(r => row(r[0], r[1] ? $t`bloqué le ${fdm(r[1])}` : $t('date inconnue'))), 30) || `<p class="empty">${$t`Personne.`}</p>`;
    else if (st.ntab === 'views') {
      const V = A.views;
      h = V ? `<p class="faint">${pl(V.n, 'vue', 'vues')} ${range([V.first, V.last])}.</p><div class="plist">${moreList(V.people.map(v => row(v[0], $t`${pl(v[1], 'vue', 'vues')} · dernière le ${fdm(v[2])}`)), 30)}</div>` : `<p class="empty">${$t`Aucune vue de profil dans tes exports.`}</p>`;
    } else h = evolutionHTML();
    box.innerHTML = st.ntab === 'evolution' ? h : `<div class="plist">${h}</div>`;
    fill(box);
    const f = $('#ttn-f', box), g = $('#ttn-g', box);
    if (f) drawBars(f, N.monthsF, $t('nouveaux abonnés'));
    if (g) drawBars(g, N.monthsG, $t('nouveaux abonnements'));
  }
  function evolutionHTML() {
    const N = st.agg.net;
    let h = `<div class="card"><h2>${$t`Abonnés et abonnements dans le temps`}</h2><p class="faint">${$t`D'après la date de chaque abonnement dans la dernière liste. Les comptes partis avant l'export n'y figurent plus : seules les arrivées encore présentes se voient.`}</p>
      <div class="kv">${N.followers != null ? `<div><b>${n(N.followers)}</b><span>${$t`abonnés selon ton profil`}</span></div>` : ''}${N.nF != null ? `<div><b>${n(N.nF)}</b><span>${$t`dans la liste d'abonnés`}</span></div>` : ''}${N.nG != null ? `<div><b>${n(N.nG)}</b><span>${$t`dans la liste d'abonnements`}</span></div>` : ''}</div>
      ${Object.keys(N.monthsF).length ? `<h3 class="sec">${$t`Nouveaux abonnés, mois par mois`}</h3><div class="chart" id="ttn-f"></div>` : ''}${Object.keys(N.monthsG).length ? `<h3 class="sec">${$t`Nouveaux abonnements, mois par mois`}</h3><div class="chart" id="ttn-g"></div>` : ''}
      ${N.oldestF ? `<p class="faint">${$t`Ton plus ancien abonné encore là :`} <button class="lnk pii" data-ttu="${esc(N.oldestF[0])}">@${esc(N.oldestF[0])}</button>${$t`, depuis le ${fdm(N.oldestF[1])}.`}</p>` : ''}</div>`;
    h += `<div class="card"><h2>${$t`D'un export à l'autre`}</h2><p class="faint">${N.snaps.length > 1 ? $t`${pl(N.snaps.length, 'liste datée', 'listes datées')} : qui est arrivé et qui est parti entre deux.` : $t`Une seule liste pour l'instant (le ${fdk(N.snaps[0][0])}) : le prochain export montrera les arrivées et les départs.`}</p>`;
    const userRows = L => L.map(u => `<button class="srow" data-ttu="${esc(u)}"><span class="pii">@${esc(u)}</span><span class="end">›</span></button>`);
    for (const s of N.hist.slice().reverse()) {
      h += `<details class="fold"><summary>${$t`${s.key === 'F' ? $t('Abonnés') : $t('Abonnements')} du ${fdk(s.from)} au ${fdk(s.to)} :`} <b class="plus">+${n(s.plus.length)}</b> <b class="minus">−${n(s.minus.length)}</b></summary>
        ${s.plus.length ? `<h3 class="sec">${$t`Arrivés`}</h3><div class="sublist">${moreList(userRows(s.plus), 15)}</div>` : ''}${s.minus.length ? `<h3 class="sec">${$t`Partis`}</h3><div class="sublist">${moreList(userRows(s.minus), 15)}</div>` : ''}</details>`;
    }
    return h + '</div>';
  }
  function accountSheet(u) {
    const A = st.agg, N = A.net, sh = sheet('@' + u);
    sh.el.classList.add('pii-title');
    const find = L => (L || []).find(r => r[0].toLowerCase() === u.toLowerCase());
    const f = N && find(N.fans), g = N && find(N.follows), b = N && find(N.blocked), v = A.views && A.views.people.find(x => x[0].toLowerCase() === u.toLowerCase());
    const c = Object.keys(A.P).find(k => k[0] === 'd' && k.slice(2).toLowerCase() === u.toLowerCase());
    const L = [];
    if (b) L.push(b[1] ? $t`Bloqué le ${fdm(b[1])}` : $t('Bloqué'));
    if (g) L.push($t`Tu le suis depuis le ${fdm(g[1])}`);
    if (f) L.push($t`Il te suit depuis le ${fdm(f[1])}`);
    if (N && N.fans && N.follows && !f && !g && !b) L.push($t('Ni abonné ni abonnement dans la dernière liste'));
    if (v) L.push($t`${pl(v[1], 'vue', 'vues')} de ton profil, la dernière le ${fdm(v[2])}`);
    if (c) L.push(pl(A.P[c].n, 'message échangé', 'messages échangés'));
    sh.body.innerHTML = `<div class="ent-head">${avatar(u, true)}<div><div class="n pii">@${esc(u)}</div><div class="u">${esc(relOf(u))}</div></div></div>
      <div class="plist">${L.map(x => `<div class="frow"><div class="main"><div class="t">${esc(x)}</div></div></div>`).join('')}</div>
      <div class="actions">${c ? `<button class="btn sm pri" data-ttc="${esc(c)}">${$t`Fiche des messages`}</button>` : ''}${ext(userUrl(u), $t('Ouvrir dans TikTok'))}</div>`;
  }

  /* ---------- Recherche globale : messages écrits, comptes, commentaires, recherches ---------- */
  const pubList = () => ((st.agg.off && st.agg.off.events) || []).map(([e, v]) => [$x(e), 'evenement', v]);
  function openSearch(q0) {
    if (!hasData()) return toast($t("Importe d'abord une archive TikTok."));
    return U.K.search({ p: 'tts', st, title: $t('Rechercher dans TikTok'), ph: $t('Mot d\'un message, compte, commentaire, recherche'), kinds: [['all', $t('Tout')], ['0', $t('Messages')], ['1', $t('Comptes')], ['2', $t('Commentaires')], ['3', $t('Recherches')], ...(pubList().length ? [['pub', $t('Publicité')]] : [])], pubs: pubList,
      load: () => T.loadCorpus(S.db), idle: C => $t`${n(C.msgs.length)} messages écrits, ${n(C.people.length)} comptes, ${n(C.cmts.length)} commentaires, ${n(C.srch.length)} recherches.`, draw: found }, q0);
  }
  async function found(G, C, plan) {
    const refs = G(0).map(i => C.msgs[i]).sort((x, y) => y[1] - x[1]), label = c => (c[0] === 'g' ? $t('groupe ') : '@') + nm(c);
    const recs = await Promise.all(refs.slice(0, 60).map(m => E.getOne(S.db, 'ttm', [T.ACC, m[0], m[1], m[2]])));
    let h = '';
    if (refs.length) h += group($t('Messages'), refs.length, refs.slice(0, 60).map((m, i) => { const r = recs[i]; return r ? `<button class="frow cmt" data-ttconv="${esc(m[0])}" data-ttfocus="${+m[1] || 0}|${esc(m[2])}"><div class="main"><div class="t pii">${hlText(r.x || '', plan)}</div><div class="faint">${m[3] ? $t('toi') + ' · ' : ''}${P(label(m[0]))} · ${fdtm(m[1])}</div></div></button>` : ''; }).filter(Boolean), refs.length > 60 ? $t('Les 60 plus récents ; précise ta recherche pour les autres.') : '');
    if (G(1).length) h += group($t('Comptes'), G(1).length, G(1).map(i => C.people[i]).map(([u, k]) => `<button class="frow" ${k === 'd' || k === 'g' ? `data-ttc="${esc(k + ':' + u)}"` : `data-ttu="${esc(u)}"`}><div class="main"><div class="t pii">${k === 'g' ? $t('Groupe ') : '@'}${hlText(u, plan)}</div><div class="faint">${{ d: $t('discussion'), g: $t('groupe'), m: $t('abonnement mutuel'), G: $t('tu le suis'), F: $t('il te suit'), B: $t('bloqué') }[k] || ''}</div></div><div class="end">›</div></button>`));
    if (G(2).length) h += group($t('Commentaires'), G(2).length, G(2).map(i => C.cmts[i]).sort((x, y) => y[0] - x[0]).map(c => `<div class="frow cmt"><div class="main"><div class="t pii">${hlText(c[1], plan)}</div><div class="faint">${fdtm(c[0])}</div></div>${c[2] ? `<div class="end">${ext(vidUrl(c[2]), $t('Vidéo'))}</div>` : ''}</div>`));
    if (G(3).length) h += group($t('Recherches'), G(3).length, G(3).map(i => C.srch[i]).sort((x, y) => y[0] - x[0]).map(s0 => `<div class="frow"><div class="main"><div class="t pii">${hlText(s0[1], plan)}</div><div class="faint">${fdtm(s0[0])}</div></div></div>`));
    return h;
  }

  /* ---------- Réglages et import ---------- */
  // Réglages : ce que déplie la ligne de cette plateforme
  function settingsHTML() {
    if (!st.acc) return '';
    return U.K.imports({ acc: st.acc, a: 'tt', label: 'TikTok', line: i => $t`+${n(i.added.W)} vidéos, +${n(i.added.L)} j'aime, +${n(i.added.m)} messages, +${n(i.added.O)} événements hors TikTok${i.net && i.net.F != null ? ` · ${$t`liste de ${pl(i.net.F, 'abonné', 'abonnés')}`}` : ''}` });
  }
  function resultHTML(r) {
    const L = [], ad = r.added, kn = r.known;
    // « 56 vidéos ajoutées, 8 déjà connues » : accord en genre et en nombre (0 et 1 au singulier)
    const line = (label, k, one, many, f) => { if (!r.seen[k] && !ad[k]) return; L.push(`${$t`${label} : ${pl(ad[k], one, many)} ${f ? word(ad[k], 'ajoutée', 'ajoutées') : word(ad[k], 'ajouté', 'ajoutés')}`}${kn[k] ? `, ${f ? pl(kn[k], 'déjà connue', 'déjà connues') : pl(kn[k], 'déjà connu', 'déjà connus')}` : ''}`); };
    line($t('Historique de visionnage'), 'W', $k('vidéo'), $k('vidéos'), 1);
    if (r.periodW && r.periodW[0]) L.push($t`Historique de visionnage de cette archive : du ${fdm(r.periodW[0])} au ${fdm(r.periodW[1])}`);
    line($t("J'aime"), 'L', $k("j'aime"), $k("j'aime")); line($t('Favoris'), 'F', $k('favori'), $k('favoris')); line($t('Commentaires'), 'C', $k('commentaire'), $k('commentaires')); line($t('Recherches'), 'Q', $k('recherche'), $k('recherches'), 1);
    line($t('Partages'), 'S', $k('partage'), $k('partages')); line($t('Republications'), 'R', $k('republication'), $k('republications'), 1); line($t('Publications'), 'P', $k('publication'), $k('publications'), 1); line($t('Vues du profil'), 'V', $k('vue'), $k('vues'), 1);
    line($t('Messages'), 'm', $k('message'), $k('messages'));
    line($t('Activité hors TikTok'), 'O', $k('événement'), $k('événements'));
    if (r.offDup) L.push($t`Activité hors TikTok exportée en double par TikTok : ${pl(r.offDup, 'doublon écarté', 'doublons écartés')}`);
    if (r.net) L.push($t`Réseau, liste datée du ${fdk(r.date)} : ${[r.net.F != null ? pl(r.net.F, 'abonné', 'abonnés') : '', r.net.G != null ? pl(r.net.G, 'abonnement', 'abonnements') : '', r.net.B != null ? pl(r.net.B, 'bloqué', 'bloqués') : ''].filter(Boolean).join(', ')}`);
    L.push($t('Jamais gardés : téléphone, e-mail, date de naissance, adresses IP, identifiants d\'appareil et liens signés des médias'));
    if (r.media) L.push(`${pl(r.media, 'fichier ignoré sans être ouvert', 'fichiers ignorés sans être ouverts')} (${size(r.mediaSize)})`);
    if (r.txt) L.push($t`${pl(r.txt, 'fichier TXT ignoré', 'fichiers TXT ignorés')} : Miroir lit le JSON`);
    if (r.older) L.push($t('Archive plus ancienne que la dernière importée : rien de remplacé, seuls les éléments manquants ont été ajoutés'));
    L.push(...U.badLines(r));
    return `<div class="res">${$t`<b>TikTok</b>${r.user ? ` · <span class="pii">@${esc(r.user)}</span>` : ''} · export du ${esc(fdk(r.date))} · ${pl(r.parts, 'fichier', 'fichiers')} (${size(r.size)})`}<br><span class="faint">${L.map(esc).join('<br>')}</span></div>`;
  }

  /* ---------- Clics ---------- */
  async function click(t) {
    const g = sel => t.closest(sel);
    let x;
    if ((x = g('[data-ttconv]'))) { const f = x.dataset.ttfocus ? x.dataset.ttfocus.split('|') : null; convSheet(x.dataset.ttconv, f ? [+f[0], f[1]] : null); return true; }
    if ((x = g('[data-ttc]'))) { personSheet(x.dataset.ttc); return true; }
    if ((x = g('[data-ttu]'))) { accountSheet(x.dataset.ttu); return true; }
    if ((x = g('[data-ttgo]'))) { jump(x.dataset.ttgo); return true; }
    if ((x = g('[data-ttslot]'))) { goSlot(x.dataset.ttslot); return true; }
    if ((x = g('[data-ttnet]'))) { st.ntab = x.dataset.ttnet; st.q = ''; goSlot('network'); return true; }
    if ((x = g('[data-ttmtab]'))) { st.mtab = x.dataset.ttmtab; st.q = ''; if (S.view !== SLOT.messages) U.go(SLOT.messages); else messages(); return true; }
    if ((x = g('[data-ttntab]'))) { st.ntab = x.dataset.ttntab; st.q = ''; network(); return true; }
    if ((x = g('[data-ttsearch]'))) { openSearch(x.dataset.ttsearch); return true; }
    if (g('[data-ttrecalc]')) { const r = await U.runTask('aggregate', { accs: [], mods: ['tiktok'] }, { phase: 'final' }); toast(r && r.error ? $t`Recalcul impossible : ${$x(r.error)}` : $t('Statistiques TikTok recalculées')); U.render(); return true; }
    if (g('[data-ttwipe]')) {
      const ok = await U.dialog({ title: $t('Effacer TikTok ?'), text: $t('Visionnages, j\'aime, favoris, commentaires, recherches, messages, réseau et activité hors TikTok sont supprimés de ce téléphone. Instagram, YouTube et Snapchat ne bougent pas. Impossible à annuler, sauf avec une sauvegarde.'), buttons: [{ label: $t('Effacer'), value: true, cls: 'danger' }, { label: $t('Annuler'), value: false }] });
      if (!ok) return true;
      const r = await U.runTask('mod', { plat: 'tiktok', op: 'wipe' }, { phase: 'final', show: false });
      toast(r && r.error ? $t`Effacement impossible : ${$x(r.error)}` : $t('TikTok effacé'));
      U.go('reglages');
      return true;
    }
    return false;
  }
  main.addEventListener('input', e => {
    if (e.target.id === 'ttq') { st.q = e.target.value; drawMsgList(); }
    else if (e.target.id === 'ttnq') { st.q = e.target.value; drawNet(); }
  });

  /* ---------- Guide de démarrage : les écrans propres à TikTok ---------- */
  const guide = LG.keep(() => [
    { mood: 'pensif', h: $t('Demande ton archive à TikTok'), body: () => `<ol class="g-steps"><li>${$t`Dans TikTok : <b>Profil</b>, menu <b>☰</b> en haut, <b>Paramètres et confidentialité</b>, <b>Compte</b>, puis <b>Télécharger tes données</b>.`}</li>
      <li>${$t`Choisis <b>Toutes les données</b>.`}</li><li>${$t`Format du fichier : <b>JSON</b> (voir l'écran suivant), puis <b>Demander les données</b>.`}</li></ol>
      <p class="faint">${$t`TikTok prépare l'archive (de quelques heures à quelques jours). Elle apparaît alors dans l'onglet <b>Télécharger les données</b> du même écran.`}</p>` },
    { mood: 'surpris', h: $t('Le bon format : JSON'), body: () => `<div class="g-choice"><div><span class="g-ok" aria-hidden="true">✓</span><b>${$t`Format : JSON`}</b><span class="faint">${$t`un seul fichier de données structurées, que Miroir sait lire`}</span></div>
      <div class="g-no"><span aria-hidden="true">✗</span><b>${$t`Pas TXT`}</b><span class="faint">${$t`le format proposé par défaut : Miroir le refuse, sans rien importer, et te dit de le redemander en JSON`}</span></div></div>
      <div class="g-choice"><div><span class="g-ok" aria-hidden="true">✓</span><b>${$t`Télécharge-la sans tarder`}</b><span class="faint">${$t`le lien de téléchargement de TikTok expire au bout de 4 jours ; ensuite, il faut refaire la demande`}</span></div></div>` },
    { mood: 'fier', h: $t('Importe le .zip tel quel'), body: () => `<p>${$t`Importe ici le fichier <b>TikTok_Data_….zip</b> <b>sans le décompresser</b>, ou directement`} <span class="mono">${$t`user_data_tiktok.json`}</span> ${$t`s'il est déjà sorti du ZIP.`}</p>
      <p class="faint">${$t`Refais un export de temps en temps : TikTok ne garde que les derniers mois de l'historique de visionnage, et Miroir additionne les exports sans doublon. Il compte des vidéos ouvertes, jamais un temps regardé (un swipe d'une seconde compte aussi).`}</p>
      ${S.installEvt ? `<button class="btn" data-guide-install>${$t`Installer Miroir`}</button>` : ''}` },
  ]);

  /* Résumé à partager (cards.js) : des nombres, des dates et des libellés fixes, jamais un nom ni un texte venu de l'archive. tiles : [nombre, au
   * singulier, au pluriel] */
  function resume() {
    const A = st.agg, W = A.watch, L = A.likes, Pr = A.profile || {}, C = A.clock, fol = Pr.followers != null ? Pr.followers : A.net && A.net.nF;
    return { ...(W ? { n: W.n, label: word(W.n, 'vidéo ouverte', 'vidéos ouvertes'), per: range([W.first, W.last]), months: W.months, note: $t('TikTok compte une vidéo dès qu\'elle s\'affiche, même une seconde.') } : L.n ? { n: L.n, label: word(L.n, "j'aime donné", "j'aime donnés"), per: range([L.first, L.last]), months: L.months } : { n: A.msgs.n, label: word(A.msgs.n, 'message', 'messages'), per: range(A.period.m), months: C.months }), hours: C.hours,
      tiles: [[W ? W.sessions : 0, $k('session de visionnage'), $k('sessions de visionnage')], [W ? L.n : 0, $k("j'aime donné"), $k("j'aime donnés")], [W || L.n ? A.msgs.n : 0, $k('message'), $k('messages')], [A.comments.n, $k('commentaire'), $k('commentaires')], [fol || 0, $k('abonné'), $k('abonnés')], [A.off ? A.off.n : 0, $k('événement hors TikTok'), $k('événements hors TikTok')]] };
  }

  return { id: 'tiktok', label: 'TikTok', nav, sens, resume, me: () => [st.acc.user, st.acc.name], get switchLabel() { return $t('Filtre'); }, load, hasData, summary, switchOpts, setFilter, view, click, openSearch, settingsHTML, resultHTML, guide, personSheet, convSheet, accountSheet, cardRows: year => (hasData() ? T.cardRows(st.agg, year) : []) };
}
tiktokUI.VERSION = '5.7.1';
if (typeof self !== 'undefined') (self.MIROIR_UI = self.MIROIR_UI || {}).tiktok = tiktokUI;
