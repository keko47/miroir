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
  const { S, E, $, $$, esc, n, pl, fd, fdt, size, DAYF, MF, ICON, main, sheet, toast, applyWidths, drawBars, heatHTML, placeHourLabels, moreList, avatar } = U;
  const st = (S.P.tiktok = { acc: null, agg: null, mtab: 'people', ntab: 'mutual', q: '', corpus: null, vocab: null, kind: 'all' });
  const fdm = tm => (tm ? fd(tm / 1000) : 'date inconnue');
  const fdtm = tm => (tm ? fdt(tm / 1000) : 'date inconnue');
  const fdk = k => (k ? fd(new Date(k + 'T12:00:00').getTime() / 1000) : '—');
  const HM = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' });
  const dayTitle = dk => { const t = DAYF.format(new Date(dk + 'T12:00:00')); return t.charAt(0).toUpperCase() + t.slice(1); };
  const P = s => `<span class="pii">${esc(s)}</span>`;
  const range = p => (p && p[0] ? (p[0] === p[1] || fdm(p[0]) === fdm(p[1]) ? `le ${fdm(p[0])}` : `du ${fdm(p[0])} au ${fdm(p[1])}`) : '');
  const ext = (href, label) => `<a class="ext" href="${esc(href)}" target="_blank" rel="noopener noreferrer">${esc(label)} ↗</a>`;
  const vidUrl = id => 'https://www.tiktokv.com/share/video/' + encodeURIComponent(id) + '/';
  const userUrl = u => 'https://www.tiktok.com/@' + encodeURIComponent(u);
  const applyHeights = root => { $$('[data-hh]', root).forEach(e => { e.style.height = Math.max(0, Math.min(100, +e.dataset.hh)) + '%'; }); };
  const fill = root => { applyWidths(root); applyHeights(root); };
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
    if (!hasData()) return 'Pas encore importé';
    const A = st.agg, parts = [];
    if (A.watch) parts.push(pl(A.watch.n, 'vidéo ouverte', 'vidéos ouvertes'));
    if (A.likes.n) parts.push(pl(A.likes.n, "j'aime", "j'aime"));
    if (A.msgs.n) parts.push(pl(A.msgs.n, 'message', 'messages'));
    return parts.join(' · ') || 'Archive sans historique';
  }
  const switchOpts = () => [];
  async function setFilter() { /* TikTok : pas de filtre rapide */ }
  // Places du bas (identifiants communs à toutes les plateformes) → vues de TikTok, dans l'ordre Accueil, Activité, Messages, Réseau
  const nav = { accueil: ['Accueil'], relations: ['Activité', IC.act], activite: ['Messages', IC.msg], anecdotes: ['Réseau', IC.net] };
  const SLOT = { activity: 'relations', messages: 'activite', network: 'anecdotes' };
  function view(v) {
    if (!hasData()) { main.innerHTML = `<div class="view empty"><p>Pas encore de données TikTok.</p><p class="faint">Demande ton archive au format JSON (pas TXT) : le guide explique où.</p><p><button class="btn pri" data-act="pick">${ICON.upload}Importer mon archive TikTok</button></p><p><button class="btn" data-act="guide">Comment obtenir mon archive ?</button></p></div>`; return; }
    ({ accueil: home, relations: activity, activite: messages, anecdotes: network })[v]();
  }
  function goSlot(name, after) { const v = SLOT[name]; if (S.view !== v) { U.go(v); if (after) setTimeout(after, 60); } else if (after) after(); }
  function jump(sec) { goSlot('activity', () => { const el = document.getElementById('tt-' + sec); if (el) el.scrollIntoView({ block: 'start' }); }); }

  /* ---------- Morceaux communs ---------- */
  // Nombre et son libellé accordé (5.2.1)
  const kvn = (v, one, many) => `<div><b>${n(v)}</b><span>${v > 1 ? many : one}</span></div>`;
  const visFr = v => { const l = T.valueFr(v); return l === v ? v : 'visible par ' + l.charAt(0).toLowerCase() + l.slice(1); };
  const split = (a, b) => { const t = Math.max(1, a + b); return `<span class="split" role="img" aria-label="${n(a)} de toi, ${n(b)} de l'autre"><i class="me" data-w="${(100 * a) / t}"></i><i class="th" data-w="${(100 * b) / t}"></i></span>`; };
  function hbars(entries) {
    const max = Math.max(1, ...entries.map(e => e[1]));
    return `<div class="hbars">${entries.map(([l, v, cls, pii]) => `<div class="hb"><span class="hl${pii ? ' pii' : ''}">${esc(l)}</span><span class="ht"><i${cls ? ` class="${cls}"` : ''} data-w="${(100 * v) / max}"></i></span><span class="hv num">${n(v)}</span></div>`).join('')}</div>`;
  }
  function hoursHTML(hours, unit) {
    const max = Math.max(1, ...hours), tot = hours.reduce((a, b) => a + b, 0);
    let bi = 0;
    hours.forEach((v, i) => { if (v > hours[bi]) bi = i; });
    const night = hours.slice(0, 5).reduce((a, b) => a + b, 0);
    return `<div class="hours" role="img" aria-label="Répartition sur 24 heures">${hours.map((v, h) => `<span class="hc${h < 6 || h >= 22 ? ' nt' : ''}${h === bi ? ' pk' : ''}" title="${h} h : ${v}"><i data-hh="${(100 * v) / max}"></i></span>`).join('')}</div>
      <div class="hours-ax"><span>0 h</span><span>6 h</span><span>12 h</span><span>18 h</span><span>23 h</span></div>
      ${tot ? `<p class="faint">Pic vers ${bi} h. ${Math.round((100 * night) / tot)} % ${esc(unit || '')} entre minuit et 5 h.</p>` : ''}`;
  }
  const nm = c => { const p = st.agg.P[c]; return p ? p.name : String(c).slice(2); };
  const who = (u, sub) => `<div class="t">${P(u)}</div>${sub ? `<div class="s">${sub}</div>` : ''}`;
  const periodLine = (label, p, k, unitOne, unitMany) => (k ? `<div class="frow"><div class="main"><div class="t">${label}</div><div class="faint">${pl(k, unitOne, unitMany)}, ${range(p)}</div></div></div>` : '');

  /* ---------- Accueil ---------- */
  function home() {
    const A = st.agg, W = A.watch, Pr = A.profile || {}, acc = st.acc, N = A.net;
    const whoMe = acc.name || acc.user ? `${acc.name ? P(acc.name) : ''}${acc.user ? ` <span class="pii faint">@${esc(acc.user)}</span>` : ''}` : '';
    let h = `<div class="view tt">${U.backupReminder()}<div class="hero"><div class="who"><span class="badge acc">TikTok</span>${whoMe}</div>`;
    if (W) h += `${U.bigNum(W.n)}<div class="sub">vidéos ouvertes · historique de visionnage du ${fdm(W.first)} au ${fdm(W.last)}</div>`;
    else if (A.likes.n) h += `${U.bigNum(A.likes.n)}<div class="sub">j'aime donnés · du ${fdm(A.likes.first)} au ${fdm(A.likes.last)}</div>`;
    else h += `${U.bigNum(A.msgs.n)}<div class="sub">messages · ${range(A.period.m) || 'aucune date'}</div>`;
    h += `<p class="faint tt-honest">${W ? "TikTok note chaque vidéo qui s'affiche, même un swipe d'une seconde : c'est un nombre de vidéos, pas un temps regardé." : "Pas d'historique de visionnage dans tes exports."}</p></div>`;
    const tiles = [], sum = Pr.sum || {};
    if (sum.watchedEnd != null) tiles.push(`<button class="tile" data-ttsec="inscription"><span class="l">Vues jusqu'au bout</span><span class="v">${n(sum.watchedEnd)}</span><span class="d">depuis l'inscription</span></button>`);
    if (W) tiles.push(`<button class="tile" data-ttgo="visionnage"><span class="l">Sessions de visionnage</span><span class="v">${n(W.sessions)}</span><span class="d">${pl(W.perSession, 'vidéo', 'vidéos')} par session en médiane</span></button>`);
    const fol = Pr.followers != null ? Pr.followers : N && N.nF;
    if (fol != null) tiles.push(`<button class="tile" data-ttnet="fans"><span class="l">Abonnés</span><span class="v">${n(fol)}</span><span class="d">${N && N.mutual ? `dont ${n(N.mutual.length)} mutuels` : 'd\'après ton profil'}</span></button>`);
    const fing = Pr.following != null ? Pr.following : N && N.nG;
    if (fing != null) tiles.push(`<button class="tile" data-ttnet="notBack"><span class="l">Abonnements</span><span class="v">${n(fing)}</span><span class="d">${N && N.notBack ? `${n(N.notBack.length)} sans retour` : 'd\'après ton profil'}</span></button>`);
    if (Pr.likes != null) tiles.push(`<button class="tile" data-ttsec="reseau"><span class="l">J'aime reçus</span><span class="v">${n(Pr.likes)}</span><span class="d">sur tes publications</span></button>`);
    if (A.likes.n) tiles.push(`<button class="tile" data-ttgo="likes"><span class="l">J'aime donnés</span><span class="v">${n(A.likes.n)}</span><span class="d">depuis le ${fdm(A.likes.first)}</span></button>`);
    if (A.msgs.n) tiles.push(`<button class="tile" data-ttslot="messages"><span class="l">Messages</span><span class="v">${n(A.msgs.n)}</span><span class="d">${pl(A.msgs.nPeople, 'personne', 'personnes')}${A.msgs.groups.length ? ', ' + pl(A.msgs.groups.length, 'groupe', 'groupes') : ''}</span></button>`);
    if (A.off) tiles.push(`<button class="tile" data-ttgo="hors"><span class="l">Activité hors TikTok</span><span class="v">${n(A.off.n)}</span><span class="d">${pl(A.off.nSources, 'source extérieure', 'sources extérieures')}</span></button>`);
    if (tiles.length % 2 && A.comments.n) tiles.push(`<button class="tile" data-ttgo="commentaires"><span class="l">Commentaires</span><span class="v">${n(A.comments.n)}</span><span class="d">depuis le ${fdm(A.comments.first)}</span></button>`);
    if (tiles.length) h += `<div class="row2">${tiles.join('')}</div>`;
    // Constat du jour (5.2.2)
    h += U.homeQuip([['nuit', { n: A.clock.n ? A.clock.hours.slice(0, 5).reduce((x, v) => x + v, 0) : 0, tot: A.clock.n || 1, quoi: 'actions' }], ['session', { n: W && W.top[0] ? W.top[0][2] : 0 }],
      ['pouce', { n: W && W.bestDay ? W.bestDay.n : 0 }], ['pistage', { n: A.off ? A.off.n : 0, src: A.off ? A.off.nSources : 0 }]]);
    // Compteurs depuis l'inscription (résumé de TikTok)
    if (sum.watchedEnd != null || sum.commented != null || sum.shared != null) {
      h += `<div class="card" id="tt-inscription"><h2>Depuis l'inscription</h2><p class="faint">Compteurs tenus par TikTok depuis la création du compte : ils couvrent bien plus que les listes détaillées de l'export.</p>
        <div class="kv">${sum.watchedEnd != null ? `<div><b>${n(sum.watchedEnd)}</b><span>vidéos vues jusqu'au bout</span></div>` : ''}${sum.commented != null ? `<div><b>${n(sum.commented)}</b><span>vidéos commentées</span></div>` : ''}${sum.shared != null ? `<div><b>${n(sum.shared)}</b><span>vidéos partagées</span></div>` : ''}</div></div>`;
    }
    // Synthèse du réseau
    if (fol != null || fing != null || Pr.likes != null) {
      h += `<div class="card" id="tt-reseau"><h2>Abonnés, abonnements, j'aime reçus</h2>
        <div class="kv">${fol != null ? `<div><b>${n(fol)}</b><span>abonnés</span></div>` : ''}${fing != null ? `<div><b>${n(fing)}</b><span>abonnements</span></div>` : ''}${Pr.likes != null ? `<div><b>${n(Pr.likes)}</b><span>j'aime reçus</span></div>` : ''}</div>
        ${N && N.mutual ? `<p class="faint">${pl(N.mutual.length, 'abonnement mutuel', 'abonnements mutuels')}, ${pl(N.notBack.length, 'compte suivi', 'comptes suivis')} sans retour, ${pl(N.fansOnly.length, 'abonné', 'abonnés')} que tu ne suis pas (listes du ${fdk(N.dateF)}).</p>` : ''}
        <div class="actions"><button class="btn sm" data-ttslot="network">Voir ton réseau</button></div></div>`;
    }
    // Horloge : toutes tes actions datées
    const C = A.clock;
    if (C.n) {
      h += `<div class="card" id="tt-horloge-home"><h2>Ton horloge TikTok</h2><p class="faint">Toutes tes actions datées (vidéos ouvertes, j'aime, favoris, commentaires, recherches, partages, publications, messages envoyés), heure du téléphone.</p>${hoursHTML(C.hours, 'de tes actions')}
        ${C.bestNight ? `<p class="faint">Ta nuit la plus active : le ${esc(dayTitle(C.bestNight.dk).toLowerCase())}, ${pl(C.bestNight.n, 'action', 'actions')} entre minuit et 5 h.</p>` : ''}</div>`;
    }
    h += U.yearTile() + coverHTML() + '</div>';
    main.innerHTML = h;
    fill(main);
  }
  // Ce que couvre l'archive : la vraie période de chaque liste (jamais étendue ni devinée)
  function coverHTML() {
    const A = st.agg, Pd = A.period, Nn = A.n, N = A.net;
    const L = [periodLine('Historique de visionnage', Pd.W, Nn.W, 'vidéo', 'vidéos'), periodLine("J'aime", Pd.L, Nn.L, "j'aime", "j'aime"), periodLine('Favoris', Pd.F, Nn.F, 'favori', 'favoris'),
      periodLine('Commentaires', Pd.C, Nn.C, 'commentaire', 'commentaires'), periodLine('Recherches', Pd.Q, Nn.Q, 'recherche', 'recherches'), periodLine('Partages', Pd.S, Nn.S, 'partage', 'partages'),
      periodLine('Republications', Pd.R, Nn.R, 'republication', 'republications'), periodLine('Publications', Pd.P, Nn.P, 'publication', 'publications'), periodLine('Messages', Pd.m, Nn.m, 'message', 'messages'),
      periodLine('Vues de ton profil', Pd.V, Nn.V, 'vue', 'vues'), periodLine('Activité hors TikTok', Pd.O, Nn.O, 'événement', 'événements')].filter(Boolean);
    if (N && N.snaps.length) L.push(`<div class="frow"><div class="main"><div class="t">Abonnés et abonnements</div><div class="faint">${pl(N.snaps.length, 'liste datée', 'listes datées')}, la dernière du ${fdk(N.snaps[N.snaps.length - 1][0])}</div></div></div>`);
    const nImp = (st.acc.imports || []).length;
    return `<div class="card" id="tt-couverture"><h2>Ce que couvre ton archive</h2><p class="faint">Chaque liste a sa propre période. L'historique de visionnage ne remonte en général qu'à quelques mois, bien moins loin que tes j'aime ou tes commentaires. Miroir additionne les exports sans doublon (${pl(nImp, 'import', 'imports')} jusqu'ici).</p><div class="plist">${L.join('') || '<p class="faint">Aucune liste datée.</p>'}</div></div>`;
  }

  /* ---------- Activité ---------- */
  const SECS = [['visionnage', 'Visionnage'], ['likes', "J'aime & favoris"], ['commentaires', 'Commentaires'], ['recherches', 'Recherches'], ['partages', 'Partages'], ['publications', 'Publications'], ['horloge', 'Horloge'], ['hors', 'Hors TikTok']];
  function activity() {
    const A = st.agg, W = A.watch;
    const has = { visionnage: !!W, likes: A.likes.n || A.favs.n || A.favs.sounds || A.favs.effects, commentaires: A.comments.n, recherches: A.searches.n, partages: A.shares.n || A.reposts.n, publications: A.posts.n, horloge: A.clock.n, hors: !!A.off };
    let h = `<div class="view tt"><h1 class="ttl">Activité</h1><p class="lede">Ce que tu fais sur TikTok, liste par liste, avec la vraie période de chacune ; et ce que d'autres applis et sites envoient à TikTok.</p>
      <div class="chips jump">${SECS.filter(([k]) => has[k]).map(([k, l]) => `<button class="chip" data-ttgo="${k}">${l}</button>`).join('')}</div>`;
    if (W) {
      const gap = W.gap == null ? null : Math.round(W.gap / 1000);
      h += `<div class="card" id="tt-visionnage"><h2>Visionnage</h2><p class="tt-bounds">Historique de visionnage du ${fdm(W.first)} au ${fdm(W.last)}</p>
        <div class="kv">${kvn(W.n, 'vidéo ouverte', 'vidéos ouvertes')}${kvn(W.sessions, 'session', 'sessions')}${kvn(W.perSession, 'vidéo par session (médiane)', 'vidéos par session (médiane)')}</div>
        <p class="faint">Une session : des vidéos ouvertes à moins de ${Math.round(A.session / 60000)} min d'écart.${gap != null ? ` Dans une session, une nouvelle vidéo toutes les ${esc(gap < 60 ? gap + ' s' : Math.round(gap / 6) / 10 + ' min')} en médiane.` : ''} TikTok ne dit pas combien de temps chaque vidéo est restée à l'écran : aucune durée de visionnage n'est calculée.</p>
        <div class="kv">${kvn(W.distinct, 'vidéo différente', 'vidéos différentes')}${kvn(W.days, 'jour avec au moins une vidéo', 'jours avec au moins une vidéo')}${kvn(W.perDay, 'session par jour (médiane)', 'sessions par jour (médiane)')}</div>
        <h3 class="sec">Taille des sessions</h3>${hbars(W.sizes.map(([l, v]) => [l, v]))}
        <h3 class="sec">Tes plus longues sessions</h3><div class="plist">${moreList(W.top.map(s => `<div class="frow"><div class="main"><div class="t">${esc(dayTitle(T.dkOf(s[0])))}</div><div class="faint">de ${HM.format(new Date(s[0]))} à ${HM.format(new Date(s[1]))} · entre la première et la dernière vidéo</div></div><div class="end num">${pl(s[2], 'vidéo', 'vidéos')}</div></div>`), 5)}</div>
        ${W.top[0] ? U.quipP(E.quip('session', { n: W.top[0][2] })) : ''}
        <h3 class="sec">Mois par mois</h3><div class="chart" id="ttw-m"></div>
        ${W.bestDay ? `<p class="faint">Journée record : ${esc(dayTitle(W.bestDay.dk).toLowerCase())}, ${pl(W.bestDay.n, 'vidéo ouverte', 'vidéos ouvertes')}. ${pl(W.night, 'vidéo', 'vidéos')} entre minuit et 5 h.</p>` : ''}
        <h3 class="sec">À quelle heure</h3>${hoursHTML(W.hours, 'des vidéos')}</div>`;
    }
    if (has.likes) {
      const L = A.likes, F = A.favs;
      h += `<div class="card" id="tt-likes"><h2>J'aime et favoris</h2>
        <div class="kv"><div><b>${n(L.n)}</b><span>j'aime donnés</span></div><div><b>${n(F.n)}</b><span>vidéos en favoris</span></div>${F.sounds != null || F.effects != null ? `<div><b>${n((F.sounds || 0) + (F.effects || 0))}</b><span>sons et effets favoris</span></div>` : ''}</div>
        <p class="faint">${L.n ? `J'aime ${range([L.first, L.last])}.` : ''} ${F.n ? `Favoris ${range([F.first, F.last])}.` : ''}${F.sounds != null ? ` ${pl(F.sounds, 'son favori', 'sons favoris')}` : ''}${F.effects != null ? `, ${pl(F.effects, 'effet favori', 'effets favoris')}` : ''}${F.sounds != null || F.effects != null ? '.' : ''}</p>
        ${L.n ? `<h3 class="sec">J'aime, mois par mois</h3><div class="chart" id="ttl-m"></div>` : ''}${F.n ? `<h3 class="sec">Favoris, mois par mois</h3><div class="chart" id="ttf-m"></div>` : ''}</div>`;
    }
    if (A.comments.n) {
      const Cm = A.comments;
      h += `<div class="card" id="tt-commentaires"><h2>Tes commentaires</h2><p class="faint">${pl(Cm.n, 'commentaire', 'commentaires')} ${range([Cm.first, Cm.last])}.</p>
        <div class="chart" id="ttc-m"></div>
        <h3 class="sec">Les plus récents</h3><div class="plist">${moreList(Cm.recent.map(c => `<div class="frow cmt"><div class="main"><div class="t pii">${esc(c[2])}</div><div class="faint">${fdtm(c[0])}</div></div>${c[3] ? `<div class="end">${ext(vidUrl(c[3]), 'Vidéo')}</div>` : ''}</div>`), 5)}</div>
        ${Cm.words.length ? `<h3 class="sec">Tes mots</h3><div class="words">${Cm.words.slice(0, 24).map(([w, v]) => `<button class="word pii" data-ttsearch="${esc(w)}">${esc(w)} <b>${n(v)}</b></button>`).join('')}</div>` : ''}</div>`;
    }
    if (A.searches.n) {
      const Q = A.searches;
      h += `<div class="card" id="tt-recherches"><h2>Tes recherches</h2><p class="faint">${pl(Q.n, 'recherche', 'recherches')} (${pl(Q.distinct, 'différente', 'différentes')}) ${range([Q.first, Q.last])}.</p>
        <h3 class="sec">Les plus fréquentes</h3><div class="words">${Q.top.slice(0, 20).map(t => `<span class="word pii">${esc(t[0])} <b>${n(t[1])}</b></span>`).join('')}</div>
        <h3 class="sec">Les plus récentes</h3><div class="plist">${moreList(Q.recent.map(q => `<div class="frow"><div class="main"><div class="t pii">${esc(q[1])}</div><div class="faint">${fdtm(q[0])}</div></div></div>`), 5)}</div>
        <h3 class="sec">Mois par mois</h3><div class="chart" id="ttq-m"></div></div>`;
    }
    if (has.partages) {
      const Sh = A.shares, Rp = A.reposts;
      h += `<div class="card" id="tt-partages"><h2>Partages et republications</h2>
        <div class="kv"><div><b>${n(Sh.n)}</b><span>partages</span></div><div><b>${n(Rp.n)}</b><span>republications</span></div></div>
        <p class="faint">${Sh.n ? `Partages ${range([Sh.first, Sh.last])}.` : ''} ${Rp.n ? `Republications ${range([Rp.first, Rp.last])}.` : ''}</p>
        ${Sh.how.length ? `<h3 class="sec">Comment tu partages</h3>${hbars(T.valuesFr(Sh.how))}` : ''}${Sh.what.length > 1 ? `<h3 class="sec">Ce que tu partages</h3>${hbars(Sh.what)}` : ''}
        ${Rp.n ? '<h3 class="sec">Republications, mois par mois</h3><div class="chart" id="ttr-m"></div>' : ''}</div>`;
    }
    if (A.posts.n) {
      const Po = A.posts;
      h += `<div class="card" id="tt-publications"><h2>Tes publications</h2>
        <div class="kv"><div><b>${n(Po.n)}</b><span>publications</span></div><div><b>${n(Po.likes)}</b><span>j'aime reçus dessus</span></div>${Po.best && Po.best[2] != null ? `<div><b>${n(Po.best[2])}</b><span>pour la plus aimée</span></div>` : ''}</div>
        <p class="faint">${range([Po.first, Po.last]).replace(/^./, c => c.toUpperCase())}. Miroir ne garde ni la vidéo, ni sa couverture, ni ses liens.</p>
        <div class="plist">${moreList(Po.list.map(p0 => `<div class="frow"><div class="main"><div class="t pii">${esc(p0[1] || 'Sans titre')}</div><div class="faint">${fdm(p0[0])}${p0[3] ? ' · ' + esc(visFr(p0[3])) : ''}${p0[4] ? ' · <span class="pii">' + esc(p0[4]) + '</span>' : ''}</div></div><div class="end num">${p0[2] != null ? n(p0[2]) + ' ♥' : ''}</div></div>`), 5)}</div>
        ${Po.vis.length > 1 ? `<h3 class="sec">Qui peut les voir</h3>${hbars(T.valuesFr(Po.vis))}` : ''}</div>`;
    }
    if (A.clock.n) {
      const C = A.clock, wd = new Array(7).fill(0);
      C.heat.forEach((v, i) => { wd[Math.floor(i / 24)] += v; });
      h += `<div class="card" id="tt-horloge"><h2>Ton horloge</h2><p class="faint">${pl(C.n, 'action datée', 'actions datées')}, heure du téléphone.${C.bestNight ? ` Nuit record : ${esc(dayTitle(C.bestNight.dk).toLowerCase())} (${pl(C.bestNight.n, 'action', 'actions')} entre minuit et 5 h).` : ''}</p>${hoursHTML(C.hours, 'de tes actions')}
        <h3 class="sec">Jours de la semaine</h3>${hbars(U.DAYS.map((d, i) => [d, wd[i]]))}
        <h3 class="sec">Jour × heure</h3>${heatHTML(C.heat, 'ttheat', 'actions')}</div>`;
    }
    if (A.off) h += offHTML(A.off);
    h += '</div>';
    main.innerHTML = h;
    fill(main);
    placeHourLabels(main);
    const draw = (id, months, unit) => { const b = $('#' + id); if (b) drawBars(b, months, unit); };
    if (W) draw('ttw-m', W.months, 'vidéos ouvertes');
    draw('ttl-m', A.likes.months, "j'aime"); draw('ttf-m', A.favs.months, 'favoris'); draw('ttc-m', A.comments.months, 'commentaires');
    draw('ttq-m', A.searches.months, 'recherches'); draw('ttr-m', A.reposts.months, 'republications');
    if (A.off) draw('tto-m', A.off.months, 'événements');
  }
  // Activité hors TikTok : ce que des applis, sites et annonceurs partenaires transmettent à TikTok
  function offHTML(O) {
    return `<div class="card" id="tt-hors"><h2>Activité hors TikTok</h2>
      <p class="faint">Des applis, sites et annonceurs partenaires envoient à TikTok ce que tu fais chez eux (ouvrir une appli, consulter un produit, acheter, t'inscrire…), pour mesurer et cibler la publicité. TikTok les rattache à ton compte, même quand tu n'es pas sur TikTok.</p>
      <div class="kv">${kvn(O.n, 'événement reçu par TikTok', 'événements reçus par TikTok')}${kvn(O.nSources, 'source extérieure', 'sources extérieures')}${kvn(O.events.length, "type d'événement", "types d'événement")}</div>
      <p class="faint">${range([O.first, O.last]).replace(/^./, c => c.toUpperCase())}. TikTok exporte cette liste deux fois : chaque événement (date, source, type) n'est compté qu'une fois.</p>${U.quipP(E.quip('pistage', { n: O.n, src: O.nSources }))}
      <h3 class="sec">Qui envoie le plus</h3><div class="plist">${moreList(O.sources.map(s0 => `<div class="frow"><div class="main"><div class="t">${esc(s0[0])}</div><div class="faint">${esc(s0[4].map(e => `${e[0]} (${n(e[1])})`).join(', '))} · ${s0[2] === s0[3] ? 'le ' + fdm(s0[2]) : `du ${fdm(s0[2])} au ${fdm(s0[3])}`}</div></div><div class="end num">${n(s0[1])}</div></div>`), 8)}</div>
      <h3 class="sec">Types d'événement</h3>${hbars(O.events.slice(0, 12))}
      <h3 class="sec">Mois par mois</h3><div class="chart" id="tto-m"></div></div>`;
  }

  /* ---------- Messages ---------- */
  const MTABS = [['people', 'Personnes'], ['groups', 'Groupes'], ['back', 'Vidéos aimées']];
  function messages() {
    const A = st.agg, Mg = A.msgs, t = Mg.tot;
    if (!Mg.n) { main.innerHTML = '<div class="view tt"><h1 class="ttl">Messages</h1><p class="empty">Aucun message privé dans tes exports.</p></div>'; return; }
    const cnt = { people: Mg.nPeople, groups: Mg.groups.length, back: Mg.back.length };
    if (!cnt[st.mtab] && st.mtab !== 'people') st.mtab = 'people';
    const lede = { people: 'Tes discussions à deux, de la plus fournie à la plus calme. En violet ce qui vient de toi, en vert ce qui vient de l\'autre.', groups: 'Tes discussions de groupe.', back: 'Les personnes dont les vidéos envoyées en message ont fini dans tes j\'aime ou tes favoris.' }[st.mtab];
    const written = t.k.T[0] + t.k.T[1], vids = t.k.V[0] + t.k.V[1], links = t.k.L[0] + t.k.L[1];
    let h = `<div class="view tt"><h1 class="ttl">Messages</h1><p class="faint">${pl(Mg.n, 'message', 'messages')} ${range([Mg.first, Mg.last])}.</p>
      <div class="kv"><div><b>${n(written)}</b><span>messages écrits</span></div><div><b>${n(vids)}</b><span>vidéos TikTok partagées</span></div><div><b>${n(links + t.k.K[0] + t.k.K[1] + t.k.O[0] + t.k.O[1])}</b><span>liens, autocollants et autres</span></div></div>
      ${Mg.meKnown ? `<div class="bal"><div class="balrow"><span class="l">Écrits</span>${split(t.k.T[0], t.k.T[1])}<span class="v num">${n(t.k.T[0])} / ${n(t.k.T[1])}</span></div><div class="balrow"><span class="l">Vidéos</span>${split(t.k.V[0], t.k.V[1])}<span class="v num">${n(t.k.V[0])} / ${n(t.k.V[1])}</span></div></div>` : '<p class="faint">Ton pseudo n\'apparaît pas dans l\'export : qui écrit quoi ne peut pas être séparé.</p>'}
      ${t.vin ? `<button class="change" data-ttmtab="back"><span>Vidéos reçues en message qui ont fini dans tes j'aime ou favoris : <b>${n(t.either)}</b> sur ${n(t.vin)} (dont ${n(t.after)} après réception).</span></button>` : ''}
      <p class="lede">${esc(lede)}</p>
      <div class="chips" role="tablist">${MTABS.map(([k, l]) => `<button class="chip${st.mtab === k ? ' on' : ''}" data-ttmtab="${k}" role="tab" aria-selected="${st.mtab === k}">${l} <b>${n(cnt[k])}</b></button>`).join('')}</div>
      ${st.mtab === 'people' ? `<label class="search">${ICON.search}<input type="search" id="ttq" placeholder="Filtrer par pseudo" autocomplete="off" autocapitalize="off" spellcheck="false" value="${esc(st.q || '')}"></label>` : ''}<div id="ttlist"></div></div>`;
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
      const rows = Mg.ranks.filter(r => !q || E.normText(r[1]).includes(q)).map((r, i) => `<button class="prow rk" data-ttc="${esc(r[0])}"><span class="rkn num">${i + 1}</span><div class="main"><div class="t">${P(r[1])}</div><div class="s">${pl(r[2], 'message', 'messages')} · ${pl(r[5], 'écrit', 'écrits')}, ${pl(r[6], 'vidéo', 'vidéos')}</div>${Mg.meKnown ? split(r[3], r[4]) : ''}</div></button>`);
      h = `<div class="plist ranks">${moreList(rows, 25) || '<p class="empty">Personne ici.</p>'}</div>`;
    } else if (st.mtab === 'groups') {
      h = `<div class="plist">${moreList(Mg.groups.map(g => `<button class="prow" data-ttconv="${esc(g[0])}"><span class="pav">${NOTE}</span><div class="main"><div class="t">Groupe ${P(g[1])}</div><div class="s">${pl(g[2], 'message', 'messages')}, dont ${n(g[3])} de toi · ${pl(g[4], 'participant vu', 'participants vus')}${g[7] ? ` · le plus bavard : ${P(g[7][0])}` : ''} · dernier le ${fdm(g[6])}</div></div></button>`), 20) || '<p class="empty">Aucun groupe.</p>'}</div>`;
    } else {
      h = `<div class="plist">${moreList(Mg.back.map(b => `<button class="prow" data-ttc="${esc(b[0])}">${avatar(b[1])}<div class="main"><div class="t">${P(b[1])}</div><div class="s">${n(b[2])} de ses ${pl(b[3], 'vidéo envoyée', 'vidéos envoyées')} dans tes j'aime ou favoris · ${n(b[4])} après réception</div></div><span class="end num">${n(b[2])}</span></button>`), 20) || '<p class="empty">Aucune vidéo reçue en message ne se retrouve dans tes j\'aime ou tes favoris.</p>'}</div>`;
    }
    box.innerHTML = h;
    fill(box);
  }
  function personSheet(c) {
    const p = st.agg.P[c];
    if (!p) return toast('Aucun message avec ce compte dans tes exports.');
    if (p.g) return convSheet(c);
    const sh = sheet(p.name);
    sh.el.classList.add('pii-title', 'tt-fiche');
    const k = p.k, meK = st.agg.msgs.meKnown;
    let h = `<div class="ent-head">${avatar(p.name, true)}<div><div class="n pii">@${esc(p.name)}</div><div class="u">${relOf(p.name)}</div></div></div>
      <div class="kv"><div><b>${n(p.n)}</b><span>messages</span></div><div><b>${n(p.days)}</b><span>jours d'échange</span></div><div><b>${n(p.vin)}</b><span>vidéos reçues de sa part</span></div></div>`;
    if (meK) h += `<h3 class="sec">Qui envoie quoi</h3><div class="bal">${k.T[0] + k.T[1] ? `<div class="balrow"><span class="l">Écrits</span>${split(k.T[0], k.T[1])}<span class="v num">${n(k.T[0])} / ${n(k.T[1])}</span></div>` : ''}${k.V[0] + k.V[1] ? `<div class="balrow"><span class="l">Vidéos</span>${split(k.V[0], k.V[1])}<span class="v num">${n(k.V[0])} / ${n(k.V[1])}</span></div>` : ''}${k.L[0] + k.L[1] ? `<div class="balrow"><span class="l">Liens</span>${split(k.L[0], k.L[1])}<span class="v num">${n(k.L[0])} / ${n(k.L[1])}</span></div>` : ''}</div><p class="faint">Violet : toi ; vert : ${P('@' + p.name)}.</p>`;
    if (p.vin) {
      h += `<h3 class="sec">Ses vidéos qui ont fini dans tes j'aime ou favoris</h3><p class="faint">${n(p.either)} sur ${pl(p.vin, 'vidéo reçue', 'vidéos reçues')} : ${pl(p.liked, "j'aime", "j'aime")}, ${pl(p.faved, 'favori', 'favoris')}, dont ${n(p.after)} après réception.</p>`;
      if (p.hits.length) h += `<div class="plist">${moreList(p.hits.map(x => `<div class="frow"><div class="main"><div class="t">Reçue le ${fdm(x[1])}</div><div class="faint">${[x[2] ? "j'aime le " + fdm(x[2]) : '', x[3] ? 'favori le ' + fdm(x[3]) : ''].filter(Boolean).join(' · ')}</div></div><div class="end">${ext(vidUrl(x[0]), 'Vidéo')}</div></div>`), 5)}</div>`;
    }
    h += `<h3 class="sec">Repères</h3><div class="plist"><div class="frow"><div class="main"><div class="t">Premier message dans tes exports</div><div class="faint">le ${esc(DAYF.format(new Date(p.first)))} à ${HM.format(new Date(p.first))}</div></div></div>
      <div class="frow"><div class="main"><div class="t">Dernier message</div><div class="faint">le ${esc(DAYF.format(new Date(p.last)))} à ${HM.format(new Date(p.last))}</div></div></div></div>
      <h3 class="sec">Mois par mois</h3><div class="chart" id="tt-pm"></div><h3 class="sec">À quelle heure</h3>${hoursHTML(p.hours, 'des messages')}
      <div class="actions"><button class="btn sm pri" data-ttconv="${esc(c)}">Ouvrir la discussion</button>${ext(userUrl(p.name), 'Ouvrir dans TikTok')}</div>`;
    sh.body.innerHTML = h;
    fill(sh.body);
    drawBars($('#tt-pm', sh.body), p.months, 'messages');
  }
  // Où ce compte se trouve dans ton réseau (dernière liste datée)
  function relOf(u) {
    const N = st.agg.net;
    if (!N) return '';
    const has = L => !!(L && L.some(r => r[0].toLowerCase() === u.toLowerCase()));
    if (has(N.blocked)) return 'Bloqué';
    if (has(N.mutual)) return 'Abonnement mutuel';
    if (has(N.notBack)) return 'Tu le suis, il ne te suit pas';
    if (has(N.fansOnly)) return 'Il te suit, tu ne le suis pas';
    return N.mutual ? 'Ni abonné ni abonnement' : '';
  }
  const ROW_TXT = { V: '🎬 vidéo TikTok partagée', K: 'autocollant ou média', O: 'élément vide' };
  function rowOf(r, group, likeIds, favIds) {
    const t = r.tm + (r.ms || 0), hm = HM.format(new Date(t)), mine = st.agg.me && r.f.toLowerCase() === st.agg.me.toLowerCase();
    let body;
    if (r.t === 'T') body = `<span class="pii">${esc(r.x || '')}</span>`;
    else if (r.t === 'V') body = `<i class="faint">${ROW_TXT.V}</i>${likeIds.has(r.v) ? ' <b class="lit">♥ dans tes j\'aime</b>' : ''}${favIds.has(r.v) ? ' <b class="lit">★ en favori</b>' : ''} ${ext(vidUrl(r.v), 'Voir')}`;
    else if (r.t === 'L') body = `<i class="faint">🔗 lien · ${esc(r.d || '')}</i>`;
    else body = `<i class="faint">${ROW_TXT[r.t] || 'élément'}</i>`;
    return `<div class="msg${mine ? ' me' : ''}"><small>${!mine && group ? `<span class="pii">${esc(r.f)}</span> · ` : ''}${hm}</small>${body}</div>`;
  }
  async function convSheet(c, focus) {
    const p = st.agg.P[c] || { name: c.slice(2), g: c[0] === 'g' ? 1 : 0 };
    const sh = sheet(p.g ? 'Groupe ' + p.name : '@' + p.name);
    sh.el.classList.add('pii-title');
    sh.body.innerHTML = '<p class="hint">Lecture de la discussion…</p>';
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
    sh.body.innerHTML = `<div class="kv"><div><b>${n(all.length)}</b><span>messages</span></div><div><b>${n(all.filter(r => r.t === 'T').length)}</b><span>écrits</span></div><div><b>${n(all.filter(r => r.t === 'V').length)}</b><span>vidéos</span></div></div>
      <p class="faint">${all.length ? `Du ${fdm(all[0].tm)} au ${fdm(all[all.length - 1].tm)}, dans l'ordre du temps. ` : ''}Les liens ne gardent que leur site ; autocollants et médias n'ont pas de contenu (leurs liens signés ne sont jamais gardés).</p>
      ${!p.g ? `<div class="actions"><button class="btn sm" data-ttc="${esc(c)}">Fiche de ${P('@' + p.name)}</button></div>` : ''}
      <div class="reader"><button class="btn sm full" data-ttolder>Plus anciens</button><div class="msgs">${draw()}</div></div>`;
    const older = $('[data-ttolder]', sh.body), box = $('.msgs', sh.body);
    older.classList.toggle('hidden', shown >= all.length);
    older.addEventListener('click', () => { const h0 = box.scrollHeight; shown = Math.min(all.length, shown + 200); box.innerHTML = draw(); older.classList.toggle('hidden', shown >= all.length); sh.body.scrollTop += box.scrollHeight - h0; });
    const f = $('.focus', box);
    setTimeout(() => { if (f) f.scrollIntoView({ block: 'center' }); else sh.body.scrollTop = sh.body.scrollHeight; }, 350);
  }

  /* ---------- Réseau ---------- */
  const NTABS = [['mutual', 'Mutuels'], ['notBack', 'Sans retour'], ['fansOnly', 'Non suivis'], ['blocked', 'Bloqués'], ['evolution', 'Évolution'], ['views', 'Vues du profil']];
  function network() {
    const A = st.agg, N = A.net;
    if (!N && !A.views) { main.innerHTML = '<div class="view tt"><h1 class="ttl">Réseau</h1><p class="empty">Ni abonnés, ni abonnements, ni bloqués dans tes exports.</p></div>'; return; }
    const cnt = { mutual: N && N.mutual ? N.mutual.length : 0, notBack: N && N.notBack ? N.notBack.length : 0, fansOnly: N && N.fansOnly ? N.fansOnly.length : 0, blocked: N && N.blocked ? N.blocked.length : 0, evolution: N ? N.snaps.length : 0, views: A.views ? A.views.people.length : 0 };
    const ok = NTABS.filter(([k]) => cnt[k] || (N && (k === 'mutual' || k === 'evolution')));
    if (st.ntab === 'fans') st.ntab = 'fansOnly';
    if (!ok.some(([k]) => k === st.ntab)) st.ntab = ok.length ? ok[0][0] : 'views';
    const lede = { mutual: 'Vous vous suivez l\'un l\'autre.', notBack: 'Tu les suis, ils ne te suivent pas.', fansOnly: 'Ils te suivent, tu ne les suis pas.', blocked: 'Les comptes que tu as bloqués.',
      evolution: 'Quand tes abonnés et tes abonnements sont arrivés, et ce qui a changé d\'un export à l\'autre.', views: 'Qui a regardé ton profil, d\'après TikTok (il n\'en garde que les dernières semaines, et seulement si la fonction est activée).' }[st.ntab];
    let h = `<div class="view tt"><h1 class="ttl">Réseau</h1>${N ? `<p class="faint">${N.nF != null ? pl(N.nF, 'abonné', 'abonnés') + ` dans la liste du ${fdk(N.dateF)}` : 'Pas de liste d\'abonnés'} · ${N.nG != null ? pl(N.nG, 'abonnement', 'abonnements') : 'pas de liste d\'abonnements'}${N.nB != null ? ' · ' + pl(N.nB, 'bloqué', 'bloqués') : ''}.</p>` : ''}
      <p class="lede">${esc(lede)}</p>
      <div class="chips" role="tablist">${ok.map(([k, l]) => `<button class="chip${st.ntab === k ? ' on' : ''}" data-ttntab="${k}" role="tab" aria-selected="${st.ntab === k}">${l} <b>${n(cnt[k])}</b></button>`).join('')}</div>
      ${['mutual', 'notBack', 'fansOnly', 'blocked'].includes(st.ntab) ? `<label class="search">${ICON.search}<input type="search" id="ttnq" placeholder="Filtrer par pseudo" autocomplete="off" autocapitalize="off" spellcheck="false" value="${esc(st.q || '')}"></label>` : ''}<div id="ttnet"></div></div>`;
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
    if (st.ntab === 'mutual') h = N.mutual ? moreList(N.mutual.filter(r => match(r[0])).map(r => row(r[0], `tu le suis depuis le ${fdm(r[1])} · il te suit depuis le ${fdm(r[2])}`)), 30) || '<p class="empty">Personne.</p>' : '<p class="empty">Il faut les deux listes (abonnés et abonnements) dans le même export.</p>';
    else if (st.ntab === 'notBack') h = moreList((N.notBack || []).filter(r => match(r[0])).map(r => row(r[0], `suivi depuis le ${fdm(r[1])}`)), 30) || '<p class="empty">Personne.</p>';
    else if (st.ntab === 'fansOnly') h = moreList((N.fansOnly || []).filter(r => match(r[0])).map(r => row(r[0], `abonné depuis le ${fdm(r[1])}`)), 30) || '<p class="empty">Personne.</p>';
    else if (st.ntab === 'blocked') h = moreList((N.blocked || []).filter(r => match(r[0])).map(r => row(r[0], r[1] ? `bloqué le ${fdm(r[1])}` : 'date inconnue')), 30) || '<p class="empty">Personne.</p>';
    else if (st.ntab === 'views') {
      const V = A.views;
      h = V ? `<p class="faint">${pl(V.n, 'vue', 'vues')} ${range([V.first, V.last])}.</p><div class="plist">${moreList(V.people.map(v => row(v[0], `${pl(v[1], 'vue', 'vues')} · dernière le ${fdm(v[2])}`)), 30)}</div>` : '<p class="empty">Aucune vue de profil dans tes exports.</p>';
    } else h = evolutionHTML();
    box.innerHTML = st.ntab === 'evolution' ? h : `<div class="plist">${h}</div>`;
    fill(box);
    const f = $('#ttn-f', box), g = $('#ttn-g', box);
    if (f) drawBars(f, N.monthsF, 'nouveaux abonnés');
    if (g) drawBars(g, N.monthsG, 'nouveaux abonnements');
  }
  function evolutionHTML() {
    const N = st.agg.net;
    let h = `<div class="card"><h2>Abonnés et abonnements dans le temps</h2><p class="faint">D'après la date de chaque abonnement dans la dernière liste. Les comptes partis avant l'export n'y figurent plus : seules les arrivées encore présentes se voient.</p>
      <div class="kv">${N.followers != null ? `<div><b>${n(N.followers)}</b><span>abonnés selon ton profil</span></div>` : ''}${N.nF != null ? `<div><b>${n(N.nF)}</b><span>dans la liste d'abonnés</span></div>` : ''}${N.nG != null ? `<div><b>${n(N.nG)}</b><span>dans la liste d'abonnements</span></div>` : ''}</div>
      ${Object.keys(N.monthsF).length ? '<h3 class="sec">Nouveaux abonnés, mois par mois</h3><div class="chart" id="ttn-f"></div>' : ''}${Object.keys(N.monthsG).length ? '<h3 class="sec">Nouveaux abonnements, mois par mois</h3><div class="chart" id="ttn-g"></div>' : ''}
      ${N.oldestF ? `<p class="faint">Ton plus ancien abonné encore là : <button class="lnk pii" data-ttu="${esc(N.oldestF[0])}">@${esc(N.oldestF[0])}</button>, depuis le ${fdm(N.oldestF[1])}.</p>` : ''}</div>`;
    h += `<div class="card"><h2>D'un export à l'autre</h2><p class="faint">${N.snaps.length > 1 ? `${pl(N.snaps.length, 'liste datée', 'listes datées')} : qui est arrivé et qui est parti entre deux.` : `Une seule liste pour l'instant (le ${fdk(N.snaps[0][0])}) : le prochain export montrera les arrivées et les départs.`}</p>`;
    const userRows = L => L.map(u => `<button class="srow" data-ttu="${esc(u)}"><span class="pii">@${esc(u)}</span><span class="end">›</span></button>`);
    for (const s of N.hist.slice().reverse()) {
      h += `<details class="fold"><summary>${s.key === 'F' ? 'Abonnés' : 'Abonnements'} du ${fdk(s.from)} au ${fdk(s.to)} : <b class="plus">+${n(s.plus.length)}</b> <b class="minus">−${n(s.minus.length)}</b></summary>
        ${s.plus.length ? `<h3 class="sec">Arrivés</h3><div class="sublist">${moreList(userRows(s.plus), 15)}</div>` : ''}${s.minus.length ? `<h3 class="sec">Partis</h3><div class="sublist">${moreList(userRows(s.minus), 15)}</div>` : ''}</details>`;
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
    if (b) L.push(`Bloqué${b[1] ? ' le ' + fdm(b[1]) : ''}`);
    if (g) L.push(`Tu le suis depuis le ${fdm(g[1])}`);
    if (f) L.push(`Il te suit depuis le ${fdm(f[1])}`);
    if (N && N.fans && N.follows && !f && !g && !b) L.push('Ni abonné ni abonnement dans la dernière liste');
    if (v) L.push(`${pl(v[1], 'vue', 'vues')} de ton profil, la dernière le ${fdm(v[2])}`);
    if (c) L.push(pl(A.P[c].n, 'message échangé', 'messages échangés'));
    sh.body.innerHTML = `<div class="ent-head">${avatar(u, true)}<div><div class="n pii">@${esc(u)}</div><div class="u">${esc(relOf(u))}</div></div></div>
      <div class="plist">${L.map(x => `<div class="frow"><div class="main"><div class="t">${esc(x)}</div></div></div>`).join('')}</div>
      <div class="actions">${c ? `<button class="btn sm pri" data-ttc="${esc(c)}">Fiche des messages</button>` : ''}${ext(userUrl(u), 'Ouvrir dans TikTok')}</div>`;
  }

  /* ---------- Recherche globale : messages écrits, comptes, commentaires, recherches (même moteur que les messages d'Instagram) ---------- */
  const KINDS = [['all', 'Tout'], ['0', 'Messages'], ['1', 'Comptes'], ['2', 'Commentaires'], ['3', 'Recherches']];
  async function openSearch(q0) {
    if (!hasData()) return toast("Importe d'abord une archive TikTok.");
    const sh = sheet('Rechercher dans TikTok');
    sh.body.innerHTML = `<label class="search">${ICON.search}<input type="search" id="ttsq" placeholder="Mot d'un message, compte, commentaire, recherche" autocomplete="off" autocapitalize="off" spellcheck="false"></label>
      <div class="chips small sopts"><button class="chip${S.ui.smode === 'contains' ? '' : ' on'}" data-ttsmode="word">Mot entier</button><button class="chip${S.ui.smode === 'contains' ? ' on' : ''}" data-ttsmode="contains">Contient</button><button class="chip${S.ui.fuzzy ? ' on' : ''}" data-ttsfuzzy aria-pressed="${!!S.ui.fuzzy}">Orthographe approchante</button></div>
      <div class="chips small">${KINDS.map(([k, l]) => `<button class="chip${st.kind === k ? ' on' : ''}" data-ttskind="${k}">${l}</button>`).join('')}</div><div id="ttsres"><p class="hint">Lecture du texte…</p></div>`;
    if (!st.corpus) st.corpus = await T.loadCorpus(S.db);
    const inp = $('#ttsq', sh.body);
    let seq = 0, tm = 0;
    const run = () => drawSearch(sh, inp.value, ++seq, () => seq);
    inp.addEventListener('input', () => { clearTimeout(tm); tm = setTimeout(run, 200); });
    sh.body.addEventListener('click', async e => {
      const md = e.target.closest('[data-ttsmode]'), fz = e.target.closest('[data-ttsfuzzy]'), kd = e.target.closest('[data-ttskind]');
      if (md) { S.ui.smode = md.dataset.ttsmode === 'contains' ? 'contains' : 'word'; $$('[data-ttsmode]', sh.body).forEach(z => z.classList.toggle('on', z === md)); }
      else if (fz) { S.ui.fuzzy = !S.ui.fuzzy; fz.classList.toggle('on', S.ui.fuzzy); fz.setAttribute('aria-pressed', String(S.ui.fuzzy)); }
      else if (kd) { st.kind = kd.dataset.ttskind; $$('[data-ttskind]', sh.body).forEach(z => z.classList.toggle('on', z === kd)); }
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
  async function drawSearch(sh, q, my, cur) {
    const box = $('#ttsres', sh.body), C = st.corpus;
    if (!box) return;
    if (!C || !C.off) { box.innerHTML = '<p class="empty">Rien à chercher pour l\'instant.</p>'; return; }
    if (!q.trim()) { box.innerHTML = `<p class="hint">${n(C.msgs.length)} messages écrits, ${n(C.people.length)} comptes, ${n(C.cmts.length)} commentaires, ${n(C.srch.length)} recherches.</p>`; return; }
    const t0 = performance.now();
    if (S.ui.fuzzy && !st.vocab) st.vocab = E.buildVocab(C.text);
    const plan = E.searchPlan(q, { mode: S.ui.smode === 'contains' ? 'contains' : 'word', fuzzy: !!S.ui.fuzzy }, S.ui.fuzzy ? st.vocab : null);
    const R = E.searchIn(C, plan, st.kind === 'all' ? {} : { ci: +st.kind });
    const G = [[], [], [], []];
    for (const hh of R.hits) G[C.ci[hh.i]].push(C.ref[hh.i]);
    const msgRefs = G[0].map(i => C.msgs[i]).sort((x, y) => y[1] - x[1]);
    const recs = await Promise.all(msgRefs.slice(0, 60).map(m => E.getOne(S.db, 'ttm', [T.ACC, m[0], m[1], m[2]])));
    if (my !== cur()) return;
    let html = `<p class="faint search-count">${pl(R.total, 'résultat', 'résultats')} · ${Math.round(performance.now() - t0)} ms</p>`;
    const label = c => (c[0] === 'g' ? 'groupe ' : '@') + nm(c);
    if (msgRefs.length) {
      const rows = msgRefs.slice(0, 60).map((m, i) => { const r = recs[i]; return r ? `<button class="frow cmt" data-ttconv="${esc(m[0])}" data-ttfocus="${+m[1] || 0}|${esc(m[2])}"><div class="main"><div class="t pii">${hlText(r.x || '', plan)}</div><div class="faint">${m[3] ? 'toi · ' : ''}${P(label(m[0]))} · ${fdtm(m[1])}</div></div></button>` : ''; }).filter(Boolean);
      html += `<h3 class="sec">Messages <span class="faint">${n(msgRefs.length)}</span></h3><div class="plist">${moreList(rows, 10)}</div>${msgRefs.length > 60 ? '<p class="faint">Les 60 plus récents ; précise ta recherche pour les autres.</p>' : ''}`;
    }
    if (G[1].length) html += `<h3 class="sec">Comptes <span class="faint">${n(G[1].length)}</span></h3><div class="plist">${moreList(G[1].map(i => C.people[i]).map(([u, k]) => `<button class="frow" ${k === 'd' || k === 'g' ? `data-ttc="${esc(k + ':' + u)}"` : `data-ttu="${esc(u)}"`}><div class="main"><div class="t pii">${k === 'g' ? 'Groupe ' : '@'}${hlText(u, plan)}</div><div class="faint">${{ d: 'discussion', g: 'groupe', m: 'abonnement mutuel', G: 'tu le suis', F: 'il te suit', B: 'bloqué' }[k] || ''}</div></div><div class="end">›</div></button>`), 10)}</div>`;
    if (G[2].length) html += `<h3 class="sec">Commentaires <span class="faint">${n(G[2].length)}</span></h3><div class="plist">${moreList(G[2].map(i => C.cmts[i]).sort((x, y) => y[0] - x[0]).map(c => `<div class="frow cmt"><div class="main"><div class="t pii">${hlText(c[1], plan)}</div><div class="faint">${fdtm(c[0])}</div></div>${c[2] ? `<div class="end">${ext(vidUrl(c[2]), 'Vidéo')}</div>` : ''}</div>`), 10)}</div>`;
    if (G[3].length) html += `<h3 class="sec">Recherches <span class="faint">${n(G[3].length)}</span></h3><div class="plist">${moreList(G[3].map(i => C.srch[i]).sort((x, y) => y[0] - x[0]).map(s0 => `<div class="frow"><div class="main"><div class="t pii">${hlText(s0[1], plan)}</div><div class="faint">${fdtm(s0[0])}</div></div></div>`), 10)}</div>`;
    box.innerHTML = R.total ? html : html + '<p class="empty">Aucun résultat. Essaie un mot plus court.</p>';
  }

  /* ---------- Réglages et import ---------- */
  function settingsHTML() {
    if (!st.acc) return '';
    const imps = (st.acc.imports || []).slice().reverse();
    return `<div class="card" id="tt-card"><h2><span class="h-ic">${NOTE}</span>TikTok</h2><p class="faint">${st.acc.user ? `<span class="pii">@${esc(st.acc.user)}</span> · ` : ''}${pl(imps.length, 'import', 'imports')} · ${esc(summary())}</p>
      <details class="fold"><summary>Imports TikTok (${n(imps.length)})</summary>${imps.map(i => `<div class="snap"><div class="main"><div>${esc(fdk(i.date))}${i.older ? ' <span class="badge">Plus ancien</span>' : ''}</div>
        <div class="faint">${pl(i.parts.length, 'fichier', 'fichiers')} · ${size(i.size)} · +${n(i.added.W)} vidéos, +${n(i.added.L)} j'aime, +${n(i.added.m)} messages, +${n(i.added.O)} événements hors TikTok${i.net && i.net.F != null ? ` · liste de ${pl(i.net.F, 'abonné', 'abonnés')}` : ''}</div></div></div>`).join('')}
        <div class="actions"><button class="btn sm" data-ttrecalc>Recalculer les statistiques</button><button class="btn sm danger" data-ttwipe>Effacer TikTok</button></div></details></div>`;
  }
  function resultHTML(r) {
    const L = [], ad = r.added, kn = r.known;
    // « 56 vidéos ajoutées, 8 déjà connues » : accord en genre et en nombre (0 et 1 au singulier)
    const line = (label, k, one, many, f) => { if (!r.seen[k] && !ad[k]) return; const e = f ? 'e' : ''; L.push(`${label} : ${pl(ad[k], one, many)} ajouté${e}${ad[k] > 1 ? 's' : ''}${kn[k] ? `, ${n(kn[k])} déjà connu${e}${kn[k] > 1 ? 's' : ''}` : ''}`); };
    line('Historique de visionnage', 'W', 'vidéo', 'vidéos', 1);
    if (r.periodW && r.periodW[0]) L.push(`Historique de visionnage de cette archive : du ${fdm(r.periodW[0])} au ${fdm(r.periodW[1])}`);
    line("J'aime", 'L', "j'aime", "j'aime"); line('Favoris', 'F', 'favori', 'favoris'); line('Commentaires', 'C', 'commentaire', 'commentaires'); line('Recherches', 'Q', 'recherche', 'recherches', 1);
    line('Partages', 'S', 'partage', 'partages'); line('Republications', 'R', 'republication', 'republications', 1); line('Publications', 'P', 'publication', 'publications', 1); line('Vues du profil', 'V', 'vue', 'vues', 1);
    line('Messages', 'm', 'message', 'messages');
    line('Activité hors TikTok', 'O', 'événement', 'événements');
    if (r.offDup) L.push(`Activité hors TikTok exportée en double par TikTok : ${pl(r.offDup, 'doublon écarté', 'doublons écartés')}`);
    if (r.net) L.push(`Réseau, liste datée du ${fdk(r.date)} : ${[r.net.F != null ? pl(r.net.F, 'abonné', 'abonnés') : '', r.net.G != null ? pl(r.net.G, 'abonnement', 'abonnements') : '', r.net.B != null ? pl(r.net.B, 'bloqué', 'bloqués') : ''].filter(Boolean).join(', ')}`);
    L.push('Jamais gardés : téléphone, e-mail, date de naissance, adresses IP, identifiants d\'appareil et liens signés des médias');
    if (r.media) L.push(`${pl(r.media, 'fichier ignoré', 'fichiers ignorés')} sans être ouvert${r.media > 1 ? 's' : ''} (${size(r.mediaSize)})`);
    if (r.txt) L.push(`${pl(r.txt, 'fichier TXT ignoré', 'fichiers TXT ignorés')} : Miroir lit le JSON`);
    if (r.older) L.push('Archive plus ancienne que la dernière importée : rien de remplacé, seuls les éléments manquants ont été ajoutés');
    for (const e of r.errors || []) L.push('Illisible : ' + e);
    return `<div class="res"><b>TikTok</b>${r.user ? ` · <span class="pii">@${esc(r.user)}</span>` : ''} · export du ${esc(fdk(r.date))} · ${pl(r.parts, 'fichier', 'fichiers')} (${size(r.size)})<br><span class="faint">${L.map(esc).join('<br>')}</span></div>`;
  }

  /* ---------- Clics ---------- */
  async function click(t) {
    const g = sel => t.closest(sel);
    let x;
    if ((x = g('[data-ttconv]'))) { const f = x.dataset.ttfocus ? x.dataset.ttfocus.split('|') : null; convSheet(x.dataset.ttconv, f ? [+f[0], f[1]] : null); return true; }
    if ((x = g('[data-ttc]'))) { personSheet(x.dataset.ttc); return true; }
    if ((x = g('[data-ttu]'))) { accountSheet(x.dataset.ttu); return true; }
    if ((x = g('[data-ttgo]'))) { jump(x.dataset.ttgo); return true; }
    if ((x = g('[data-ttsec]'))) { const el = document.getElementById('tt-' + x.dataset.ttsec); if (el) el.scrollIntoView({ block: 'start' }); return true; }
    if ((x = g('[data-ttslot]'))) { goSlot(x.dataset.ttslot); return true; }
    if ((x = g('[data-ttnet]'))) { st.ntab = x.dataset.ttnet; st.q = ''; goSlot('network'); return true; }
    if ((x = g('[data-ttmtab]'))) { st.mtab = x.dataset.ttmtab; st.q = ''; if (S.view !== SLOT.messages) U.go(SLOT.messages); else messages(); return true; }
    if ((x = g('[data-ttntab]'))) { st.ntab = x.dataset.ttntab; st.q = ''; network(); return true; }
    if ((x = g('[data-ttsearch]'))) { openSearch(x.dataset.ttsearch); return true; }
    if (g('[data-ttrecalc]')) { const r = await U.runTask('aggregate', { accs: [], mods: ['tiktok'] }, { phase: 'final' }); toast(r && r.error ? 'Recalcul impossible : ' + r.error : 'Statistiques TikTok recalculées'); U.render(); return true; }
    if (g('[data-ttwipe]')) {
      const ok = await U.dialog({ title: 'Effacer TikTok ?', text: 'Visionnages, j\'aime, favoris, commentaires, recherches, messages, réseau et activité hors TikTok sont supprimés de ce téléphone. Instagram, YouTube et Snapchat ne bougent pas. Impossible à annuler, sauf avec une sauvegarde.', buttons: [{ label: 'Effacer', value: true, cls: 'danger' }, { label: 'Annuler', value: false }] });
      if (!ok) return true;
      const r = await U.runTask('mod', { plat: 'tiktok', op: 'wipe' }, { phase: 'final', show: false });
      toast(r && r.error ? 'Effacement impossible : ' + r.error : 'TikTok effacé');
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
  const guide = [
    { mood: 'pensif', h: 'Demande ton archive à TikTok', body: () => `<ol class="g-steps"><li>Dans TikTok : <b>Profil</b>, menu <b>☰</b> en haut, <b>Paramètres et confidentialité</b>, <b>Compte</b>, puis <b>Télécharger tes données</b>.</li>
      <li>Choisis <b>Toutes les données</b>.</li><li>Format du fichier : <b>JSON</b> (voir l'écran suivant), puis <b>Demander les données</b>.</li></ol>
      <p class="faint">TikTok prépare l'archive (de quelques heures à quelques jours). Elle apparaît alors dans l'onglet <b>Télécharger les données</b> du même écran.</p>` },
    { mood: 'surpris', h: 'Le bon format : JSON', body: () => `<div class="g-choice"><div><span class="g-ok" aria-hidden="true">✓</span><b>Format : JSON</b><span class="faint">un seul fichier de données structurées, que Miroir sait lire</span></div>
      <div class="g-no"><span aria-hidden="true">✗</span><b>Pas TXT</b><span class="faint">le format proposé par défaut : Miroir le refuse, sans rien importer, et te dit de le redemander en JSON</span></div></div>
      <div class="g-choice"><div><span class="g-ok" aria-hidden="true">✓</span><b>Télécharge-la sans tarder</b><span class="faint">le lien de téléchargement de TikTok expire au bout de 4 jours ; ensuite, il faut refaire la demande</span></div></div>` },
    { mood: 'fier', h: 'Importe le .zip tel quel', body: () => `<p>Importe ici le fichier <b>TikTok_Data_….zip</b> <b>sans le décompresser</b>, ou directement <span class="mono">user_data_tiktok.json</span> s'il est déjà sorti du ZIP.</p>
      <p class="faint">Refais un export de temps en temps : TikTok ne garde que les derniers mois de l'historique de visionnage, et Miroir additionne les exports sans doublon. Il compte des vidéos ouvertes, jamais un temps regardé (un swipe d'une seconde compte aussi).</p>
      ${S.installEvt ? '<button class="btn" data-guide-install>Installer Miroir</button>' : ''}` },
  ];

  return { id: 'tiktok', label: 'TikTok', nav, switchLabel: 'Filtre', load, hasData, summary, switchOpts, setFilter, view, click, openSearch, settingsHTML, resultHTML, guide, personSheet, convSheet, accountSheet, cardRows: year => (hasData() ? T.cardRows(st.agg, year) : []) };
}
tiktokUI.VERSION = '5.2.3';
if (typeof self !== 'undefined') (self.MIROIR_UI = self.MIROIR_UI || {}).tiktok = tiktokUI;
