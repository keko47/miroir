/* Miroir 5.5 — module Netflix (interface).
 * Créé au lancement par app.js avec la boîte à outils commune (U) et les fonctions du moteur Netflix (Y).
 * 4 onglets : Accueil, Classements (séries, films, notes, appareils), Activité, Anecdotes ; en haut, le profil affiché, ou tous ensemble.
 * Temps : la durée notée par Netflix, jamais une estimation. Une liste rapide n'a ni heure ni durée : l'écran compte alors des titres et le dit.
 * Un nom de profil, un titre, une recherche portent la classe pii : le mode discret les floute, chiffres et graphiques restent lisibles. */
function netflixUI(U, Y) {
  'use strict';
  const { S, E, $, esc, n, pl, size, MF, ICON, main, sheet, toast, drawBars, heatHTML, placeHourLabels, moreList, LG, $t, $x, $k, word } = U;
  const { fdm, fdtm, HM, cap, dayTitle, dayName, range, kvn, fill, hbars, hoursHTML, shuffle, hlText, group, why, coverRow } = U.K; // pièces communes (kit.js)
  const P = t => U.K.P(U.nbspFr(t)); // un titre à deux-points ne se coupe pas devant eux : « Mission : / Impossible »
  const st = (S.P.netflix = { profs: [], aggs: {}, u: '', tab2: 'series', sort: { series: 'temps', films: 'temps' }, note: 'all', wait: 0, off: 0, an: null, corpus: null, titles: null, names: null, vocab: null, kind: 'all' });
  const ALL = Y.ALL, A = () => st.aggs[st.u] || null; // statistiques de ce qui est affiché : un profil, ou tous
  const hm = sec => Y.hm(sec).replace(/ /g, '\u00a0'); // « 2 h 14 » ne se coupe pas en fin de ligne
  const timed = g => !!g && g.sec > 0; // une liste rapide seule n'a aucune durée
  const seen = k => pl(k, 'visionnage', 'visionnages'), eps = k => pl(k, 'épisode', 'épisodes');
  const worth = (g, k, sec) => (timed(g) ? hm(sec) : n(k)); // ce que pèse une ligne : un temps, ou un nombre faute de durées
  const line = (paths) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${paths}</svg>`;
  const FILM_IC = line('<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M8 5v14M16 5v14M3 9.7h5M3 14.3h5M16 9.7h5M16 14.3h5"/>'), TV_IC = line('<rect x="3" y="4.5" width="18" height="12.5" rx="3"/><path d="M8 20.5h8"/>');

  /* ---------- Données et profils ---------- */
  // Liste rapide rangée à part : elle ne dit pas de quel profil elle vient
  const quickOnly = p => { const g = st.aggs[p.u]; return !!g && !!g.n && g.quick === g.n; };
  const profName = p => (p && p.name) || (p && quickOnly(p) ? $t('Liste rapide') : $t('Profil sans nom'));
  const profHTML = p => (p && p.name ? P(p.name) : esc(profName(p)));
  const profOf = u => st.profs.find(p => p.u === u) || null;
  const several = () => st.profs.length > 1;
  // Profils derrière la vue affichée ; qui : le nom de celui à qui appartient une ligne, seulement quand la vue en mélange plusieurs
  const shown = () => (st.u === ALL ? st.profs.map(p => p.u) : [st.u]);
  const who = u => (st.u === ALL ? '\u00a0· ' + profHTML(profOf(u)) : '');
  const views = () => (several() ? [ALL, ...st.profs.map(p => p.u)] : st.profs.map(p => p.u));
  const forget = () => { st.an = null; st.corpus = null; st.titles = null; st.names = null; st.vocab = null; };
  async function load() {
    const r = await Y.load(S.db);
    st.profs = r ? r.profs : []; st.aggs = r ? r.aggs : {};
    const V = views();
    st.u = V.includes(S.ui.nfp) ? S.ui.nfp : V[0] || '';
    forget();
  }
  const hasData = () => !!(st.profs.length && A());
  const period = g => $t`du ${fdm(g.first)} au ${fdm(g.last)}`;
  const solid = g => period(g).replace(/ (?!au )/g, '\u00a0'); // au fil d'une phrase : la coupure se fait entre les deux dates, jamais dedans
  function summary() {
    if (!hasData()) return $t('Pas encore importé');
    const g = st.aggs[views()[0]];
    return `${several() ? pl(st.profs.length, 'profil', 'profils') + ' · ' : ''}${g.n ? `${seen(g.n)} · ${solid(g)}` : $t('recherches, notes et Ma liste, sans visionnage')}`;
  }
  // Un seul profil : pas de sélecteur
  const switchOpts = () => (hasData() && several() ? [[ALL, $t('Tous'), st.u === ALL], ...st.profs.map(p => [p.u, profName(p), st.u === p.u, !!p.name])] : []);
  async function setFilter(v) {
    if (!views().includes(v) || st.u === v) return;
    st.u = v; S.ui.nfp = v; forget();
    try { await E.kvSet(S.db, 'ui', S.ui); } catch (_) { /* ignoré */ }
    const y = main.scrollTop;
    U.render();
    main.scrollTop = y;
  }
  const nav = LG.keep(() => ({ accueil: [$t('Accueil')], relations: [$t('Classements'), FILM_IC], activite: [$t('Activité')], anecdotes: [$t('Anecdotes')] }));
  const sens = { gens: 'relations', activite: 'activite', anecdotes: 'anecdotes' }; // pour garder le même onglet en changeant de plateforme
  // Titres exacts et noms de la vue affichée, pour les fiches : lus une fois
  async function titles() {
    if (!st.corpus) st.corpus = await Y.loadCorpus(S.db, st.u);
    return st.titles || (st.titles = new Map(((st.corpus && st.corpus.T) || []).map(e => [e[0], e])));
  }
  const ent = tag => { const g = A(); st.names = st.names || new Map([...g.series.map(e => ['s|' + e[0], e]), ...g.films.map(e => ['f|' + e[0], e])]); return st.names.get(tag) || null; };
  // D'une ligne : le nom de sa série et de son épisode, ou le titre du film
  function named(T, raw) {
    const e = T.get(raw), x = e && ent(e[1]);
    if (!e || e[1][0] !== 's' || !x) return { tag: e ? e[1] : '', t: raw || $t('Titre absent de l\'archive'), sub: '' };
    return { tag: e[1], t: x[1], sub: [$x(e[3]), e[4] >= 0 ? $t`épisode ${e[4]}` : '', e[5]].filter(Boolean).join(' · ') };
  }

  function emptyHTML() {
    return `<div class="view empty"><p>${$t`Rien à refléter ici pour l'instant : pas encore de données Netflix.`}</p><p><button class="btn pri" data-act="pick">${ICON.upload}${$t`Importer mon archive Netflix`}</button></p></div>`;
  }
  function view(v) {
    if (!hasData()) { main.innerHTML = emptyHTML(); return; }
    ({ accueil: home, relations: ranks, activite: activity, anecdotes: anecdotesView })[v]();
  }

  /* ---------- Accueil ---------- */
  const monthly = (g, i) => Object.fromEntries(Object.entries(g.months).map(([k, v]) => [k, v[i]]));
  const inHours = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, Math.round(v / 360) / 10])); // un graphique en heures, au dixième
  const day24 = g => { const H = new Array(24).fill(0); g.heat.forEach((v, i) => { H[i % 24] += v; }); return H; };
  const chart = g => (timed(g) ? [inHours(monthly(g, 1)), $t('heures')] : [monthly(g, 0), $t('visionnages')]);
  const QUICK = () => $t('Liste rapide : un titre et une date par ligne, sans heure, sans durée et sans profil. L\'archive complète de Netflix les ajoutera, sans rien compter deux fois.');
  // Constats du jour, à partir des chiffres affichés ailleurs
  function quips(g) {
    const m = g.run.top[0], L = [['heures', { sec: g.sec }], ['annonces', { sec: Y.supOf(g).reduce((t, x) => t + x[2], 0) }], ['toutseul', { n: g.auto }], ['nuit', { n: day24(g).slice(0, 5).reduce((a, b) => a + b, 0), tot: g.n, quoi: $t('visionnages') }]];
    if (m) L.push(['marathon', { n: m[2] }]);
    if (g.list && g.list.never) L.push(['cimetiere', { n: g.list.never }]);
    if (g.streak) L.push(['serie', { n: g.streak.n }]);
    return L;
  }
  function hero(g) {
    const t = timed(g), h = Math.round(g.sec / 3600), less = g.quick + g.noDur;
    const o = { plat: 'netflix', badge: 'Netflix', who: st.u === ALL ? $t`${n(st.profs.length)} profils` : profHTML(profOf(st.u)), per: g.n ? period(g) : '', months: monthly(g, t ? 1 : 0), hours: day24(g) };
    if (!g.n) return U.K.hero(Object.assign(o, { n: 0, sub: $t('visionnage dans les fichiers importés') }));
    o.quips = quips(g);
    if (!t) return U.K.hero(Object.assign(o, { n: g.n, sub: word(g.n, 'visionnage', 'visionnages'), note: g.quick ? QUICK() : $t('Aucune durée lisible dans ces fichiers : Miroir compte les visionnages, pas les heures.') }));
    return U.K.hero(Object.assign(o, { n: h, sub: $t`${word(h, 'heure', 'heures')} de visionnage, soit ${Y.daysOf(g.sec).replace(/ /g, '\u00a0')} sans interruption`,
      note: less ? $t`${pl(less, 'visionnage n\'a', 'visionnages n\'ont')} pas de durée dans tes fichiers : ${word(less, 'compté, sans être ajouté', 'comptés, sans être ajoutés')} aux heures.` : '' }));
  }
  function keyTiles(g) {
    const T = U.K.tile, t = timed(g), s = g.series[0], f = g.films[0], ag = g.again.top.find(x => x[1][0] === 'f'), m = g.run.top[0], L = g.list, out = [], open = tag => `data-nfent="${esc(tag)}"`;
    if (s) out.push(T(open('s|' + s[0]), $t('Série n° 1'), P(s[1]), `${t ? hm(s[3]) + ' · ' : ''}${eps(s[4])}`, { vt: 1 }));
    if (ag) out.push(T(open(ag[1]), $t('Film le plus revu'), P(ag[0]), $t`vu ${n(ag[2])} fois`, { vt: 1 }));
    else if (f) out.push(T(open('f|' + f[0]), $t('Film n° 1'), P(f[1]), t ? hm(f[3]) : seen(f[2]), { vt: 1 }));
    if (m) out.push(T('data-nfjump="marathons"', $t('Plus long marathon'), eps(m[2]), `${P(m[1])} · ${hm(m[3])}`, { vt: 1 }));
    if (L && L.told) out.push(T('data-nfjump="liste"', $t('Ma liste'), n(L.never), $t`${word(L.never, 'titre jamais lancé', 'titres jamais lancés')}, sur\u00a0${n(L.told)}`));
    const ys = Object.values(g.years), a = ys.reduce((x, y) => x + (t ? y[4] : y[2]), 0), all = t ? g.sec : g.n, b = all - a;
    if (all) out.push(T('data-nfjump="annees"', $t('Séries / Films'), `${t ? hm(a) : n(a)} <span class="faint">/ ${t ? hm(b) : n(b)}</span>`, $t`${Math.round((100 * a) / all)} % de séries`, { w: 1, bar: U.K.split(a, b, $t`Séries : ${worth(g, a, a)}, films : ${worth(g, b, b)}`) }));
    return U.K.tiles(out);
  }
  function profsHTML(g) {
    if (!g.profs) return '';
    const v = p => (timed(g) ? p[2] : p[1]), max = Math.max(1, ...g.profs.map(v));
    return `<div class="card" id="nf-profils"><h2>${$t`Par profil`}</h2><p class="faint">${$t`${timed(g) ? $t('Le temps de chacun') : $t('Les visionnages de chacun')}. Appuie sur un nom pour n'afficher que lui.`}</p>
      <div class="hbars">${g.profs.map(p => `<button class="hb" data-nfprof="${esc(p[0])}"><span class="hl">${profHTML(profOf(p[0]))}</span><span class="ht"><i data-w="${(100 * v(p)) / max}"></i></span><span class="hv num">${worth(g, p[1], p[2])}</span></button>`).join('')}</div></div>`;
  }
  function yearsList(g) {
    const t = timed(g), v = y => g.years[y][t ? 1 : 0], ys = Object.keys(g.years).sort().reverse(), max = Math.max(1, ...ys.map(v));
    return `<div class="card"><h2>${$t`Année par année`}</h2><p class="faint">${$t`${t ? $t('Tes heures') : $t('Tes visionnages')} par année et ton n° 1 de chacune. Appuie sur une année pour son détail.`}</p><div class="ylist">${moreList(ys.map(y => { const b = g.yearTop[y]; return `<button class="yrow" data-nfyear="${y}"><span class="yy">${y}</span><div class="main"><div class="ybar"><i data-w="${(100 * v(y)) / max}"></i></div>${b && b[1] ? `<div class="s">${$t`n° 1 : ${P(b[1])} (${worth(g, b[2], b[3])})`}</div>` : ''}</div><span class="end num">${worth(g, g.years[y][0], g.years[y][1])}</span></button>`; }), 6)}</div></div>`;
  }
  // Ce que Netflix note comme une lecture et qui n'en est pas une : montré, pour que chacun puisse refaire le compte
  function asideHTML(g) {
    const [k, sec] = g.short, L = Y.supOf(g).concat(k ? [[$t('lancements de moins d\'une minute'), k, sec]] : []), tot = L.reduce((t, x) => t + x[1], 0);
    if (!tot) return '';
    return `<div class="card" id="nf-aside"><h2>${$t`Mis de côté, jamais compté`}</h2><p class="faint">${$t`Netflix range aussi des bandes-annonces et des faux départs parmi tes visionnages : ${pl(tot, 'ligne écartée', 'lignes écartées')} des heures, des classements et des records.`}</p>
      <div class="plist">${L.map(([l, c, s]) => `<div class="frow"><div class="main"><div class="t">${esc(cap(l))}</div><div class="faint">${$t`${s >= 60 ? hm(s) : $t('moins d\'une minute')} en tout`}</div></div><div class="end num">${n(c)}</div></div>`).join('')}</div></div>`;
  }
  function coverHTML(g) {
    const c = g.cover, imps = new Set(st.profs.filter(p => shown().includes(p.u)).flatMap(p => (p.imports || []).map(i => i.at))).size, L = [], row = (t, x, one, many) => { if (x) L.push(coverRow(t, `${pl(x[0], one, many)}, ${range(x[1], x[2])}`)); };
    row($t('Visionnages'), c.view, $k('ligne'), $k('lignes')); row($t('Liste rapide'), c.quick, $k('ligne sans heure ni durée'), $k('lignes sans heure ni durée')); row($t('Recherches'), c.search, $k('ligne'), $k('lignes')); row($t('Notes'), c.rate, $k('ligne'), $k('lignes'));
    if (c.list) L.push(coverRow($t('Ma liste'), `${pl(c.list[0], 'titre', 'titres')}${c.list[1] ? $t`, telle qu'elle était le ${esc(U.fday(c.list[1]))}` : ''}`));
    return U.K.cover('nf-couverture', $t`Chaque tableau de l'archive a sa propre période. Miroir additionne les exports sans doublon (${pl(imps, 'import', 'imports')} jusqu'ici).`, L, $t('Jamais ouverts : compte, paiements, adresses IP, appareils connectés, messages, service client et navigation dans l\'appli.'));
  }
  function home() {
    const g = A();
    main.innerHTML = `<div class="view nf">${hero(g)}${g.n ? keyTiles(g) + profsHTML(g) + yearsList(g) + U.shareTiles() + `<div class="card" id="nfotd">${otdHTML()}</div>` : muted($t('Pas de visionnages dans ces fichiers. Recherches, notes et Ma liste sont dans Classements et Activité.'))}${asideHTML(g)}${coverHTML(g)}
      ${g.n ? `<p class="faint foot">${timed(g) ? $t('Temps : la durée notée par Netflix à chaque visionnage, rien d\'autre. ') : ''}${$t`Heures et jours : ceux du téléphone.`}</p>` : ''}</div>`;
    fill(main);
  }

  /* ---------- Ce jour-là ---------- */
  const otdHTML = () => U.K.otdHTML({ off: st.off, items: Y.otdItems(A()), attr: 'data-nfotd', intro: $t('Ce que tu regardais à cette date exacte, les années précédentes (heure du téléphone).'), rows: otdRows });
  function otdRows(list) {
    return list.filter(i => i.k === 'day').map(i => `<button class="frow" data-nfday="${esc(i.dk)}"><div class="main"><div class="t">${seen(i.n)}${i.sec ? `, ${hm(i.sec)}` : ''}</div>${i.t ? `<div class="faint">${i.n > 1 ? $t`surtout ${P(i.t)}` : P(i.t)}</div>` : ''}</div><div class="end">${$t`Voir la journée ›`}</div></button>`).join('')
      + list.filter(i => i.k === 'debut').map(i => `<button class="frow" data-nfent="${esc(i.tag)}"><div class="main"><div class="t">${$t`Premier épisode : ${P(i.t)}`}</div><div class="faint">${$t`${eps(i.n)} depuis${i.sec ? `, ${hm(i.sec)}` : ''}`}</div></div><div class="end">${$t`Fiche ›`}</div></button>`).join('');
  }

  /* ---------- Classements ---------- */
  const TABS = LG.keep(() => [['series', $t('Séries‖tv')], ['films', $t('Films')], ['notes', $t('Notes')], ['appareils', $t('Appareils')]]);
  const muted = t => `<div class="card"><p class="muted">${t}</p></div>`;
  const NOPE = () => $t('Une liste rapide ne contient que des titres et des dates.');
  // Ordres proposés : [clé, libellé]. Sans durées, on compte des visionnages, et ni les reprises ni les arrêts ne se voient
  const sorts = g => ({ series: [['temps', timed(g) ? $t('Temps') : $t('Visionnages')], ['eps', $t('Épisodes')], ['ans', $t('Fidélité')]], films: timed(g) ? [['temps', $t('Temps')], ['revus', $t('Revus')], ['laisses', $t('Lâchés avant 20 min')]] : [['temps', $t('Visionnages')]] })[st.tab2];
  function ranks() {
    const g = A(); // les nombres sont dans la phrase d'en-tête : les quatre onglets tiennent sur une ligne de 360 px
    const lede = { series: `${g.series.length ? pl(g.series.length, 'série', 'séries') : $t('Tes séries')}, ${timed(g) ? $t('au temps passé devant') : $t('au nombre de visionnages')}.`, films: $t`${g.films.length ? $t`${pl(g.films.length, 'film', 'films')}, documentaires et spectacles compris` : $t('Films, documentaires et spectacles')}\u00a0: tout ce qui n'est pas une série.`, notes: $t('Ce que tu as pensé de ce que tu regardais, quand Netflix t\'a demandé ton avis.'), appareils: $t('Sur quoi, et d\'où, tu regardes.') }[st.tab2];
    main.innerHTML = `<div class="view nf"><h1 class="ttl">${$t`Classements`}</h1><p class="lede">${lede}</p>
      <div class="chips" role="tablist">${TABS.map(([k, l]) => `<button class="chip${st.tab2 === k ? ' on' : ''}" data-nftab2="${k}" role="tab" aria-selected="${st.tab2 === k}">${l}</button>`).join('')}</div>${st.tab2 === 'notes' ? notesHTML(g) : st.tab2 === 'appareils' ? devicesHTML(g) : rankHTML(g)}</div>`;
    if ($('#nfranks')) drawRanks('');
    fill(main);
  }
  function rankHTML(g) {
    const L = sorts(g), film = st.tab2 === 'films';
    if (!g[st.tab2].length) return muted(film ? $t('Aucun film dans les fichiers importés.') : $t('Aucune série dans les fichiers importés.'));
    if (!L.some(x => x[0] === st.sort[st.tab2])) st.sort[st.tab2] = 'temps';
    return `${L.length > 1 ? `<div class="chips small">${L.map(([k, l]) => `<button class="chip${st.sort[st.tab2] === k ? ' on' : ''}" data-nfsort="${k}">${l}</button>`).join('')}</div>` : ''}
      <label class="search">${ICON.search}<input type="search" id="nfrq" placeholder="${$t`Filtrer les ${film ? $t('films') : $t('séries')}`}" autocomplete="off" autocapitalize="off" spellcheck="false"></label><div class="plist ranks lbox" id="nfranks"></div>${film && timed(g) ? why($t('Ce que veut dire « vu 3 fois »'), PASSES()) : ''}`;
  }
  const PASSES = () => $t('Netflix note où chaque lecture s\'est arrêtée et combien de temps elle a duré. Une fois de plus : la lecture repart du début après être allée loin, puis dépasse à son tour la moitié. Reprendre un film où tu l\'avais laissé ne compte pas double.');
  const span = (a, b) => { const x = new Date(a).getFullYear(), y = new Date(b).getFullYear(); return x === y ? String(x) : $t`${x} à ${y}`; };
  const flat = t => E.normText(t).replace(/[^\p{L}\p{N}]+/gu, ' ').trim(); // « mission impossible » trouve « Mission : Impossible »
  const filmSub = (e, times) => (e[6] > 1 ? `${times ? `${$t`vu ${n(e[6])} fois`} · ` : ''}${span(e[4], e[5])}` : $t`le ${fdm(e[5])}`);
  function drawRanks(q) {
    const box = $('#nfranks'), g = A();
    if (!box) return;
    const film = st.tab2 === 'films', k = st.sort[st.tab2], t = timed(g), nq = flat(q || '');
    // Un ordre : ce qui le mesure, ce qu'il affiche, et ce qu'il garde
    const O = film ? { temps: [e => (t ? e[3] : e[2]), e => worth(g, e[2], e[3])], revus: [e => e[6], e => $t`${n(e[6])} fois`, e => e[6] > 1], laisses: [e => e[5], e => hm(e[7]), e => e[7] > 0 && e[7] < Y.STOP] }[k]
      : { temps: [e => (t ? e[3] : e[2]), e => worth(g, e[2], e[3])], eps: [e => e[4], e => n(e[4])], ans: [e => e[8], e => pl(e[8], 'année', 'années')] }[k];
    const L = g[st.tab2].filter(O[2] || (() => true)).map((e, i) => [e, i]).sort((x, y) => O[0](y[0]) - O[0](x[0]) || x[1] - y[1]).map(x => x[0]), max = Math.max(1, ...L.map(O[0])), bar = !(film && k === 'laisses');
    const sub = film ? e => filmSub(e, k !== 'revus') : e => `${k !== 'eps' ? eps(e[4]) + ' · ' : e[5] > 1 ? pl(e[5], 'saison', 'saisons') + ' · ' : ''}${span(e[6], e[7])}`;
    const rows = L.map((e, i) => (nq && !flat(e[1]).includes(nq) ? '' : `<button class="prow rk" data-nfent="${film ? 'f' : 's'}|${esc(e[0])}"><span class="rkn num">${i + 1}</span><div class="main"><div class="t">${P(e[1])}</div><div class="s">${sub(e)}</div>${bar ? `<div class="bar-track"><i data-w="${(100 * O[0](e)) / max}"></i></div>` : ''}</div><span class="end num">${O[1](e)}</span></button>`)).filter(Boolean);
    box.innerHTML = moreList(rows, 25) || `<p class="empty">${nq ? $t('Aucun titre avec ce mot.') : k === 'revus' ? $t('Aucun film revu. Une fois suffit, manifestement.') : $t('Aucun film lâché en route.')}</p>`;
    fill(box);
  }
  const NOTES = LG.keep(() => [['all', $t('Toutes')], ['love', $t('Coups de cœur')], ['up', $t('Vers le haut')], ['down', $t('Vers le bas')], ['star', $t('Étoiles')]]);
  const noteOf = r => (r[1] === 'star' ? 'star' : ['', 'down', 'up', 'love'][r[2]]);
  const noteTxt = r => (r[1] === 'star' ? $t`${pl(r[2], 'étoile', 'étoiles')} sur 5` : ['', $t('Pouce vers le bas'), $t('Pouce vers le haut'), $t('Coup de cœur')][r[2]]);
  function notesHTML(g) {
    const N = g.rate, T = N && N.thumb, R = N && N.star;
    if (!N || !N.list.length) return muted(timed(g) || !g.n ? $t('Aucune note dans les fichiers importés.') : $t`${NOPE()} Les notes sont dans l'archive complète.`);
    const K = NOTES.filter(([k]) => k === 'all' || N.list.some(r => noteOf(r) === k));
    if (!K.some(x => x[0] === st.note)) st.note = 'all';
    const L = N.list.filter(r => st.note === 'all' || noteOf(r) === st.note);
    return `${T.n + T.off ? `<div class="card" id="nf-pouces"><h2>${$t`Les pouces`}</h2><p class="faint">${$t`${cap(range(T.first, T.last))}. Seule la dernière note de chaque titre compte.`}</p><div class="kv">${kvn(T.love, 'coup de cœur', 'coups de cœur')}${kvn(T.up, 'vers le haut', 'vers le haut')}${kvn(T.down, 'vers le bas', 'vers le bas')}</div>${T.off ? `<p class="faint">${$t`${pl(T.off, 'note retirée depuis : elle ne compte', 'notes retirées depuis : elles ne comptent')} plus.`}</p>` : ''}</div>` : ''}
      ${R.n ? `<div class="card" id="nf-etoiles"><h2>${$t`Du temps des étoiles`}</h2><p class="faint">${$t`Avant les pouces, Netflix demandait une note sur 5. ${pl(R.n, 'titre noté', 'titres notés')} ${range(R.first, R.last)}. Moyenne\u00a0: ${LG.n(Math.round((10 * R.sum) / R.n) / 10)}.`}</p>${hbars([5, 4, 3, 2, 1].map(k => [pl(k, 'étoile', 'étoiles'), R.dist[k - 1]]))}</div>` : ''}
      ${K.length > 2 ? `<div class="chips small">${K.map(([k, l]) => `<button class="chip${st.note === k ? ' on' : ''}" data-nfnote="${k}">${l}</button>`).join('')}</div>` : ''}
      <div class="plist lbox">${moreList(L.map(r => { const b = `<div class="main"><div class="t">${P(r[0])}</div><div class="faint">${$t`${noteTxt(r)} · le ${fdm(r[3])}`}</div></div>`; return r[4] ? `<button class="frow" data-nfent="${esc(r[4])}">${b}<div class="end">${$t`Fiche ›`}</div></button>` : `<div class="frow">${b}</div>`; }), 15)}</div>`;
  }
  function devicesHTML(g) {
    const t = timed(g), v = e => (t ? e[2] : e[1]), f = t ? hm : null;
    if (!g.dev.length && !g.land.length) return muted(g.n && !t ? $t`${NOPE()} Les appareils et les pays sont dans l'archive complète.` : $t('Aucun appareil dans les fichiers importés.'));
    return `${g.dev.length ? `<div class="card" id="nf-familles"><h2>${$t`Sur quoi`}</h2><p class="faint">${$t`${t ? $t('Ton temps') : $t('Tes visionnages')} par sorte d'appareil. En dessous, les modèles tels que Netflix les nomme.`}</p>${hbars(g.dev.map(e => [Y.FAMILIES[e[0]], v(e)]), f)}
      ${g.dev.map(e => `<details class="fold"><summary>${Y.FAMILIES[e[0]]} <span class="faint">${pl(e[4], 'modèle', 'modèles')}</span></summary><div class="plist">${moreList(e[3].map(m => `<div class="frow"><div class="main"><div class="t">${esc(m[0])}</div><div class="faint">${seen(m[1])}</div></div><div class="end num">${worth(g, m[1], m[2])}</div></div>`), 10)}</div></details>`).join('')}</div>` : ''}
      ${g.land.length ? `<div class="card" id="nf-pays"><h2>${$t`D'où`}</h2><p class="faint">${$t`Le pays noté par Netflix à chaque visionnage.`}</p>${hbars(g.land.map(e => [Y.landName(e[0]), v(e)]), f)}</div>` : ''}`;
  }

  /* ---------- Fiches : série ou film, journée, année ---------- */
  const open = (title, pii) => { const sh = sheet(title); if (pii) sh.el.classList.add('pii-title'); sh.body.innerHTML = `<p class="hint">${$t`Lecture…`}</p>`; return sh; };
  const hourOf = r => (r.q ? '' : HM.format(new Date(r.tm)));
  const atDay = r => (r.q ? fdm(r.tm) : fdtm(r.tm)); // une ligne de liste rapide n'a pas d'heure
  const lasted = r => (r.s == null ? (r.q ? '' : $t('durée inconnue')) : hm(r.s));
  const device = r => (r.d ? Y.FAMILIES[Y.deviceFamily(r.d)] : '');
  async function entSheet(tag) {
    const x = ent(tag), film = tag[0] === 'f', sh = open(x ? x[1] : film ? $t('Film') : $t('Série'), true);
    await titles();
    const D = Y.entDetail(await Y.entRecords(S.db, st.corpus, tag, shown()), st.corpus, tag);
    if (!D) { sh.body.innerHTML = `<p class="empty">${$t`Aucun visionnage retrouvé.`}</p>`; return; }
    const t = D.sec > 0, name = x ? x[1] : D.first.t, ys = Object.keys(D.years).sort(), day = r => esc(Y.dayOf(r)), months = Object.fromEntries(Object.entries(D.months).map(([k, v]) => [k, v[t ? 1 : 0]]));
    const by = new Map(); for (const r of D.rows) { const b = by.get(r.a) || [0, 0]; b[0]++; b[1] += r.s || 0; by.set(r.a, b); }
    let h = `<div class="ent-head"><span class="pav big">${film ? FILM_IC : TV_IC}</span><div><div class="n pii">${esc(name)}</div><div class="u">${film ? $t('Film') : $t('Série')} · ${span(D.first.tm, D.last.tm)}</div></div></div>
      <div class="kv">${t ? `<div><b>${hm(D.sec)}</b><span>${$t`de visionnage`}</span></div>` : ''}${film ? kvn(D.n, 'séance', 'séances') : kvn(D.nEps, 'épisode différent', 'épisodes différents')}${t ? kvn(D.days, 'jour', 'jours') : kvn(D.n, 'visionnage', 'visionnages')}</div>`;
    if (D.noDur && t) h += `<p class="faint">${$t`${pl(D.noDur, 'visionnage sans durée dans tes fichiers, pas ajouté', 'visionnages sans durée dans tes fichiers, pas ajoutés')} au temps.`}</p>`;
    if (film) {
      const far = Math.max(0, ...D.rows.map(r => r.b || 0));
      if (D.passes > 1) h += `<p class="faint">${$t`Vu ${n(D.passes)} fois, d'après tes signets.`}</p>`; else if (far && far < Y.STOP) h += `<p class="faint">${$t`Jamais allé plus loin que ${hm(far)}.`}</p>`;
      h += `<h3 class="sec">${$t`Séances`}</h3><div class="plist">${moreList(D.rows.slice().reverse().map(r => `<button class="frow" data-nfday="${day(r)}"><div class="main"><div class="t">${$t`Le ${atDay(r)}`}</div><div class="faint">${[lasted(r), r.b ? $t`arrêt à ${hm(r.b)}` : '', device(r)].filter(Boolean).join(' · ')}${who(r.a)}</div></div><div class="end">${$t`Journée ›`}</div></button>`), 8)}</div>`;
    } else {
      const T = st.titles, at = r => { const e = named(T, r.t); return e.sub ? P(cap(e.sub)) : P(r.t); };
      h += `<h3 class="sec">${$t`Du premier au dernier`}</h3><div class="plist"><button class="frow" data-nfday="${day(D.first)}"><div class="main"><div class="t">${$t`Commencée le ${atDay(D.first)}`}</div><div class="faint">${at(D.first)}</div></div><div class="end">${$t`Journée ›`}</div></button>${D.n > 1 ? `<button class="frow" data-nfday="${day(D.last)}"><div class="main"><div class="t">${$t`Dernier visionnage le ${atDay(D.last)}`}</div><div class="faint">${at(D.last)}</div></div><div class="end">${$t`Journée ›`}</div></button>` : ''}
        ${D.bestDay && D.bestDay.n > 1 ? `<button class="frow" data-nfday="${esc(D.bestDay.dk)}"><div class="main"><div class="t">${$t`Plus grosse journée`}</div><div class="faint">${eps(D.bestDay.n)}${D.bestDay.sec ? `, ${hm(D.bestDay.sec)}` : ''}, ${esc(dayName(D.bestDay.dk))}</div></div><div class="end">${$t`Voir ›`}</div></button>` : ''}</div>`;
      if (D.run.length) h += `<h3 class="sec">${$t`Marathons`}</h3><div class="plist">${moreList(D.run.map(r => `<button class="frow" data-nfday="${esc(Y.dkOf(r.from))}"><div class="main"><div class="t">${$t`${eps(r.n)} d'affilée`}</div><div class="faint">${stretch(r.from, r.to)}</div></div><div class="end num">${hm(r.sec)}</div></button>`), 4)}</div>`;
      h += `<h3 class="sec">${$t`Saison par saison`}</h3>${D.seasons.map(s => { const sec = s.eps.reduce((a, e) => a + e.sec, 0); return `<details class="fold"><summary>${s.own ? P(cap(s.name)) : esc(cap($x(s.name) || $t('Épisodes')))} <span class="faint">${eps(s.eps.length)}${sec ? ` · ${hm(sec)}` : ''}</span></summary><div class="plist">${moreList(s.eps.map(e => `<button class="frow drow" data-nfday="${esc(e.q ? new Date(e.last).toISOString().slice(0, 10) : Y.dkOf(e.last))}"><span class="when num">${e.e >= 0 ? $t`É${n(e.e)}` : ''}</span><div class="main"><div class="t">${e.t ? P(e.t) : e.e >= 0 ? $t`Épisode ${n(e.e)}` : $t('Sans titre')}</div><div class="faint">${[e.sec ? hm(e.sec) : '', e.passes > 1 ? $t`vu ${n(e.passes)} fois` : '', $t`le ${fdm(e.last)}`].filter(Boolean).join(' · ')}</div></div></button>`), 12)}</div></details>`; }).join('')}`;
    }
    if (st.u === ALL && by.size > 1) h += `<h3 class="sec">${$t`Par profil`}</h3>${hbars([...by].sort((a, b) => b[1][1] - a[1][1] || b[1][0] - a[1][0]).map(([u, v]) => [profName(profOf(u)), t ? v[1] : v[0], '', 1]), t ? hm : null)}`;
    if (ys.length > 1) h += `<h3 class="sec">${$t`Année par année`}</h3>${hbars(ys.map(y => [y, D.years[y][t ? 1 : 0]]), t ? hm : null)}`;
    if (Object.keys(months).length > 1) h += `<h3 class="sec">${$t`Mois par mois`}</h3><div class="chart" id="nfe-m"></div>`;
    if (D.hours.some(Boolean)) h += `<h3 class="sec">${$t`À quelle heure`}</h3>${hoursHTML(D.hours, '', true)}`;
    if (D.dev.length > 1) h += `<h3 class="sec">${$t`Sur quoi`}</h3>${hbars(D.dev.map(([f, k]) => [Y.FAMILIES[f], k]))}<p class="faint">${$t`En nombre de visionnages.`}</p>`;
    sh.body.innerHTML = h;
    fill(sh.body);
    const box = $('#nfe-m', sh.body);
    if (box) drawBars(box, t ? inHours(months) : months, t ? $t('heures') : $t('visionnages'));
  }
  // « le 12 mars 2022, de 21:40 à 03:15 »
  const stretch = (a, b) => $t`le ${fdm(a)}, de ${HM.format(new Date(a))} à ${HM.format(new Date(b))}`;
  // Journée exacte : chaque visionnage dans l'ordre, à l'heure du téléphone
  async function daySheet(dk) {
    const sh = open(dayTitle(dk)), T = await titles(), all = await Y.dayRecords(S.db, dk, shown()), L = all.filter(Y.isMain), out = all.length - L.length, sec = L.reduce((t, r) => t + (r.s || 0), 0);
    sh.el.classList.add('day-sheet');
    const rows = L.map(r => { const e = named(T, r.t), info = [e.sub ? P(cap(e.sub)) : '', st.u === ALL ? profHTML(profOf(r.a)) : ''].filter(Boolean).join(' · '), k = e.tag ? 'button' : 'div'; return `<${k} class="frow drow"${e.tag ? ` data-nfent="${esc(e.tag)}"` : ''}><span class="when num">${hourOf(r)}</span><div class="main"><div class="t">${P(e.t)}</div>${info ? `<div class="faint">${info}</div>` : ''}</div><div class="end num">${lasted(r)}</div></${k}>`; });
    sh.body.innerHTML = `<p class="faint">${L.length ? `${seen(L.length)}${$t`${sec ? `, ${hm(sec)}` : ''} ce jour-là`}` : $t('Aucun visionnage ce jour-là')}${$t`${out ? $t`, et ${pl(out, 'aperçu ou faux départ mis', 'aperçus ou faux départs mis')} de côté` : ''}. Heure du téléphone.`}</p><div class="plist">${moreList(rows, 60)}</div>`;
  }
  async function yearSheet(y) {
    const sh = open($t`Ton année ${y}`), g = A(), T = await titles(), R = (await Y.yearRecords(S.db, +y, shown())).filter(Y.isMain), t = timed(g), M = {}, by = new Map();
    let sec = 0;
    for (const r of R) {
      const k = Y.dayOf(r).slice(0, 7), e = T.get(r.t), s = r.s || 0;
      M[k] = (M[k] || 0) + (t ? s : 1); sec += s;
      if (!e) continue;
      const b = by.get(e[1]) || [0, 0, new Set()]; b[0]++; b[1] += s; b[2].add(e[2] + '|' + (e[4] >= 0 ? e[4] : e[5] || e[0])); by.set(e[1], b);
    }
    const top = c => [...by].filter(([k]) => k[0] === c).sort((a, b) => (t ? b[1][1] - a[1][1] : 0) || b[1][0] - a[1][0]), list = (c, title) => { const L = top(c); return L.length ? `<h3 class="sec">${title}</h3><div class="plist">${moreList(L.map(([k, v], i) => { const e = ent(k); return `<button class="prow rk" data-nfent="${esc(k)}"><span class="rkn num">${i + 1}</span><div class="main"><div class="t">${P(e ? e[1] : '')}</div>${c === 's' ? `<div class="s">${eps(v[2].size)}</div>` : ''}</div><span class="end num">${t ? hm(v[1]) : n(v[0])}</span></button>`; }), 8)}</div>` : ''; };
    const days = Object.keys(g.days).filter(k => k.startsWith(y + '-')), best = days.reduce((b, k) => (!b || g.days[k][t ? 1 : 0] > g.days[b][t ? 1 : 0] ? k : b), '');
    sh.body.innerHTML = `<div class="kv">${t ? `<div><b>${hm(sec)}</b><span>${$t`de visionnage`}</span></div>` : kvn(R.length, 'visionnage', 'visionnages')}${kvn(top('s').length, 'série', 'séries')}${kvn(top('f').length, 'film', 'films')}</div>
      <h3 class="sec">${$t`Mois par mois`}</h3><div class="chart" id="nfy-m"></div>${best ? `<button class="frow" data-nfday="${esc(best)}"><div class="main"><div class="t">${$t`Journée record`}</div><div class="faint">${$t`${esc(dayName(best))} : ${worth(g, g.days[best][0], g.days[best][1])}`}${g.days[best][3] ? $t`, surtout ${P(g.days[best][3])}` : ''}</div></div><div class="end">${$t`Voir ›`}</div></button>` : ''}
      ${list('s', $t`Tes séries de ${esc(y)}`)}${list('f', $t`Tes films de ${esc(y)}`)}`;
    fill(sh.body);
    drawBars($('#nfy-m', sh.body), t ? inHours(M) : M, t ? $t('heures') : $t('visionnages'));
  }

  /* ---------- Activité ---------- */
  function yearsCard(g) {
    if (!g.n) return '';
    const t = timed(g), ys = Object.keys(g.years).sort(), all = y => g.years[y][t ? 1 : 0], ser = y => g.years[y][t ? 4 : 2], max = Math.max(1, ...ys.map(all)), m = g.bestMonth, d = g.bestDay;
    return `<div class="card" id="nf-annees"><h2>${$t`Année par année`}</h2><p class="faint">${$t`${t ? $t('Tes heures') : $t('Tes visionnages')} : les séries d'abord, puis les films.`}</p>
      <div class="hbars duo">${ys.map(y => `<button class="hb" data-nfyear="${y}"><span class="hl">${y}</span><span class="ht"><i data-w="${(100 * ser(y)) / max}"></i><i class="mu" data-w="${(100 * (all(y) - ser(y))) / max}"></i></span><span class="hv num">${worth(g, g.years[y][0], g.years[y][1])}</span></button>`).join('')}</div>
      <div class="legend"><span class="lv">${$t('Séries‖tv')}</span><span class="lm">${$t`Films`}</span></div><h3 class="sec">${$t`Mois par mois`}</h3><div class="chart" id="nfa-m"></div>
      <p class="faint">${$t`Mois le plus chargé : ${esc(MF.format(new Date(m.ym + '-15T12:00:00')))} (${worth(g, m.n, m.sec)}). Journée record :`} <button class="lnk" data-nfday="${esc(d.dk)}">${esc(dayName(d.dk))} (${worth(g, d.n, d.sec)})</button>.${g.auto ? ` ${$t`${pl(g.auto, 'visionnage a démarré tout seul', 'visionnages ont démarré tout seuls')}, sans geste de ta part.`}` : ''}</p></div>`;
  }
  function clockCard(g) {
    if (!g.n) return '';
    const H = day24(g), any = H.some(Boolean), W = new Array(7).fill(0);
    for (const [k, v] of Object.entries(g.days)) W[(new Date(k + 'T12:00:00').getDay() + 6) % 7] += v[0];
    return `<div class="card" id="nf-horloge"><h2>${$t`Ton horloge`}</h2><p class="faint">${any ? $t('Tes visionnages sur 24 heures, à l\'heure du téléphone.') : $t('Une liste rapide donne le jour, pas l\'heure. L\'archive complète, si.')}</p>${any ? hoursHTML(H, '', true) : ''}
      <h3 class="sec">${$t`Jours de la semaine`}</h3>${hbars(U.DAYS.map((d, i) => [d, W[i]]))}<p class="faint">${$t`Ton jour : le ${esc(LG.low(U.DAYS[W.indexOf(Math.max(...W))]))}.`}</p>${any ? `<h3 class="sec">${$t`Jour × heure`}</h3>${heatHTML(g.heat, 'nfheat', $t('visionnages'))}` : ''}
      ${g.night ? `<p class="faint">${$t`Nuit la plus longue : celle du`} <button class="lnk" data-nfday="${esc(g.night.dk)}">${esc(dayName(g.night.dk))}</button>${$t`, ${hm(g.night.sec)} de visionnages lancés entre 22 h et 6 h.`}</p>` : ''}</div>`;
  }
  function runsCard(g) {
    if (!timed(g)) return '';
    const R = g.run, ys = Object.keys(R.years).sort();
    return `<div class="card" id="nf-marathons"><h2>${$t`Marathons`}</h2>${R.n ? `<p class="faint">${$t`Au moins trois épisodes d'une même série, enchaînés.`}</p>
      <div class="kv">${kvn(R.n, 'marathon', 'marathons')}<div><b>${n(R.top[0][2])}</b><span>${$t`épisodes d'affilée, ton record`}</span></div><div><b>${hm(R.long[3])}</b><span>${$t`le plus long`}</span></div></div>
      <h3 class="sec">${$t`Les plus longs`}</h3><div class="plist">${moreList(R.top.map(x => `<button class="frow" data-nfday="${esc(Y.dkOf(x[4]))}"><div class="main"><div class="t">${P(x[1])}</div><div class="faint">${eps(x[2])}, ${stretch(x[4], x[5])}${who(x[6])}</div></div><div class="end num">${hm(x[3])}</div></button>`), 5)}</div>
      ${ys.length > 1 ? `<h3 class="sec">${$t`Par année`}</h3>${hbars(ys.map(y => [y, R.years[y]]))}` : ''}` : `<p class="muted">${$t`Aucun : jamais trois épisodes d'une même série à la suite.`}</p>`}
      ${why($t('Comment un marathon est compté'), $t('Même profil, même série, au moins trois épisodes différents, et moins d\'une heure entre la fin de l\'un et le début du suivant. Un épisode compte à partir de cinq minutes regardées, ou de sa moitié s\'il est plus court. Le temps affiché est celui des épisodes, pauses non comprises.'))}</div>`;
  }
  function againCard(g) {
    if (!g.again.n) return '';
    return `<div class="card" id="nf-revus"><h2>${$t`Vu et revu`}</h2><p class="faint">${$t`${pl(g.again.n, 'titre vu, puis repris', 'titres vus, puis repris')} du début.`}</p><div class="plist">${moreList(g.again.top.map(x => { const e = named(st.titles || new Map(), x[0]); return `<button class="frow" data-nfent="${esc(x[1])}"><div class="main"><div class="t">${P(e.t)}</div><div class="faint">${x[1][0] === 'f' ? $t('Film') : e.sub ? P(cap(e.sub)) : $t('Épisode')}</div></div><div class="end num">${$t`${n(x[2])} fois`}</div></button>`; }), 5)}</div>${why($t('Comment Miroir sait que c\'est revu'), PASSES())}</div>`;
  }
  function choiceCard(g) {
    if (!g.inter.length) return '';
    return `<div class="card" id="nf-choix"><h2>${$t`Tu choisis la suite`}</h2><p class="faint">${$t`Les histoires dont tu es le héros, d'après la mention que Netflix leur met.`}</p><div class="plist">${moreList(g.inter.map(x => `<button class="frow" data-nfent="${esc(x[3])}"><div class="main"><div class="t">${P(x[0])}</div><div class="faint">${seen(x[1])}</div></div><div class="end num">${worth(g, x[1], x[2])}</div></button>`), 5)}</div></div>`;
  }
  const WAIT = LG.keep(() => [$t('Jamais lancés'), $t('À peine lancés'), $t('Vus'), $t('Sans historique')]), STATE = LG.keep(() => [$t('jamais lancé'), $t('à peine lancé'), $t('vu'), '']);
  function listCard(g) {
    const L = g.list;
    if (!L || !L.n) return '';
    const cnt = [L.never, L.brief, L.seen, L.n - L.told], k = cnt[st.wait] ? st.wait : cnt.findIndex(Boolean);
    return `<div class="card" id="nf-liste"><h2>${$t`Ma liste`}</h2><p class="faint">${pl(L.n, 'titre', 'titres')}${L.at ? ` ${$t`au ${esc(U.fday(L.at))}`}` : ''}${L.told ? $t`, ${word(L.n, 'comparé', 'comparés')} aux visionnages du même profil` : $t('. Sans visionnages à comparer, impossible de dire lesquels ont été lancés')}.</p>
      ${L.told ? `<div class="kv">${kvn(L.never, 'jamais lancé', 'jamais lancés')}${kvn(L.brief, 'à peine lancé', 'à peine lancés')}${kvn(L.seen, 'vu', 'vus')}</div>` : ''}
      ${cnt.filter(Boolean).length > 1 ? `<div class="chips small nf-wait">${WAIT.map((l, i) => (cnt[i] ? `<button class="chip${i === k ? ' on' : ''}" data-nfwait="${i}">${l}</button>` : '')).join('')}</div>` : ''}
      <div class="plist">${moreList(L.rows.filter(r => r[2] === k).map(r => { const b = `<div class="main"><div class="t">${P(r[0])}</div><div class="faint">${r[1] ? $t`ajouté le ${esc(U.fday(r[1]))}` : $t('date d\'ajout inconnue')}${who(r[4])}</div></div>`; return r[3] ? `<button class="frow" data-nfent="${esc(r[3])}">${b}<div class="end">${$t`Fiche ›`}</div></button>` : `<div class="frow">${b}</div>`; }), 8)}</div>
      ${!L.told ? '' : why($t('Jamais lancé, à peine lancé, vu'), $t('Vu : au moins une minute, sous ce titre ou celui de sa série. À peine lancé : seulement un aperçu manqué ou un départ de moins d\'une minute. Netflix peut changer un titre d\'une langue à l\'autre : un titre renommé depuis passe pour jamais lancé.'))}</div>`;
  }
  const ENDS = LG.keep(() => [['play', $t('Une lecture')], ['download', $t('Un téléchargement')], ['add', $t('Un ajout à Ma liste')], ['trailer', $t('Une bande-annonce')], ['open', $t('Une fiche, sans suite')]]);
  function searchCard(g) {
    const Q = g.search;
    if (!Q) return '';
    const ys = Object.keys(Q.years).sort();
    return `<div class="card" id="nf-recherches"><h2>${$t`Tes recherches`}</h2><p class="faint">${$t`${pl(Q.n, 'recherche', 'recherches')} ${range(Q.first, Q.last)}. ${Q.typed < Q.n ? `${$t`Netflix a gardé ce que tu as tapé pour ${n(Q.typed)} d'entre elles.`} ` : ''}Le même mot dans la demi-heure ne compte qu'une fois.`}</p>
      <div class="kv two"><div><b>${$t`${Math.round((100 * Q.played) / Q.n)} %`}</b><span>${$t`finissent par une lecture`}</span></div>${kvn(Q.distinct, 'saisie différente', 'saisies différentes')}</div>
      <h3 class="sec">${$t`Comment elles finissent`}</h3>${hbars(ENDS.filter(([k]) => Q.end[k]).map(([k, l]) => [l, Q.end[k]]))}
      ${ys.length > 1 ? `<h3 class="sec">${$t`Par année`}</h3>${hbars(ys.map(y => [y, Q.years[y]]))}` : ''}
      ${Q.top.length ? `<h3 class="sec">${$t`Ce que tu cherches le plus`}</h3><div class="plist">${moreList(Q.top.map(([q, k, p, last]) => `<button class="frow" data-nfsearch="${esc(q)}"><div class="main"><div class="t pii">${esc(q)}</div><div class="faint">${p ? `${pl(p, 'lecture', 'lectures')} · ` : ''}${$t`dernière fois le ${fdm(last)}`}</div></div><div class="end num">${n(k)}×</div></button>`), 8)}</div>` : ''}</div>`;
  }
  async function activity() {
    const g = A(), SECS = [['annees', $t('Années'), yearsCard], ['horloge', $t('Horloge'), clockCard], ['marathons', $t('Marathons'), runsCard], ['revus', $t('Revus'), againCard], ['choix', $t('À choix'), choiceCard], ['liste', $t('Ma liste'), listCard], ['recherches', $t('Recherches'), searchCard]];
    if (g.again.n && !st.titles) { main.innerHTML = `<div class="view nf"><h1 class="ttl">${$t`Activité`}</h1><p class="hint">${$t`Lecture…`}</p></div>`; const u = st.u; await titles(); if (S.view !== 'activite' || S.plat !== 'netflix' || st.u !== u) return; }
    const C = SECS.map(([k, l, f]) => [k, l, f(g)]).filter(x => x[2]);
    main.innerHTML = `<div class="view nf"><h1 class="ttl">${$t`Activité`}</h1><p class="lede">${$t`Tes années, tes heures, tes marathons, et ce que Ma liste attend encore.`}</p>
      ${C.length > 1 ? `<div class="chips jump">${C.map(([k, l]) => `<button class="chip" data-nfjump="${k}">${l}</button>`).join('')}</div>` : ''}${C.map(x => x[2]).join('') || muted($t('Rien de daté dans les fichiers importés.'))}</div>`;
    fill(main);
    placeHourLabels(main);
    const box = $('#nfa-m');
    if (box) drawBars(box, ...chart(g));
  }
  function jump(sec) {
    const id = 'nf-' + sec, there = sec === 'aside' ? 'accueil' : 'activite', reach = k => { const el = document.getElementById(id); if (el) el.scrollIntoView({ block: 'start' }); else if (k) setTimeout(() => reach(k - 1), 60); };
    if (S.view !== there) { U.go(there); setTimeout(() => reach(20), 60); } else reach(0);
  }

  /* ---------- Anecdotes ---------- */
  function anecdotesView() {
    const g = A(), key = st.u + '|' + g.at;
    if (!st.an || st.an.key !== key) { const facts = Y.anecdotes(g); st.an = { key, facts, order: shuffle(facts.map((_, i) => i)), pos: 0 }; }
    main.innerHTML = `<div class="view" id="anec"><h1 class="ttl">${$t`Anecdotes`}</h1><p class="lede">${$t`Des faits tirés de ${timed(g) ? $t('ton archive') : $t('tes fichiers')} Netflix. Rien n'est estimé ni inventé.`}</p><section class="anec" aria-live="polite">${U.K.factHTML(st.an, FACT)}</section></div>`;
  }
  const curFact = () => U.K.factOf(st.an);
  const FACT = LG.keep(() => ({ none: $t('Pas encore assez de visionnages pour une anecdote.'), src: 'data-nffsrc', share: 'data-nfanec="share"', next: 'data-nfanec="next"', txt: { day: $t('Voir la journée'), ent: $t('Voir la fiche'), tab: $t('Voir le détail'), rank: $t('Voir le classement'), aside: $t('Voir ce qui est écarté'), search: $t('Chercher') } }));
  function factSource() {
    const f = curFact(), s0 = f && f.src;
    if (!s0) return;
    if (s0.day) daySheet(s0.day);
    else if (s0.ent) entSheet(s0.ent);
    else if (s0.search) openSearch(s0.search);
    else if (s0.tab) jump(s0.tab);
    else if (s0.aside) jump('aside');
    else if (s0.rank) { const [tab, sort] = s0.rank.split('/'); st.tab2 = tab; if (sort) st.sort[tab] = sort; U.go('relations'); }
  }

  /* ---------- Recherche globale : séries, films, épisodes, recherches tapées, titres de Ma liste ---------- */
  function openSearch(q0) {
    if (!hasData()) return toast($t("Importe d'abord une archive Netflix."));
    const g = A();
    return U.K.search({ p: 'nfs', st, title: $t('Rechercher dans Netflix'), ph: $t('Série, film, épisode, recherche'), kinds: [['all', $t('Tout')], ['0', $t('Séries‖tv')], ['1', $t('Films')], ['2', $t('Épisodes')], ['3', $t('Recherches')], ['4', $t('Ma liste')]],
      load: () => Y.loadCorpus(S.db, st.u), idle: () => $t`${pl(g.series.length, 'série', 'séries')}, ${pl(g.films.length, 'film', 'films')}, ${eps(g.nEps)}, ${pl(g.search ? g.search.top.length : 0, 'recherche', 'recherches')}, ${pl(g.list ? g.list.n : 0, 'titre', 'titres')} dans Ma liste.`, draw: found }, q0);
  }
  function found(G, C, plan) {
    const g = A(), row = (tag, name, sub, end) => { const b = `<div class="main"><div class="t pii">${hlText(U.nbspFr(name), plan)}</div><div class="faint">${sub}</div></div>`; return tag ? `<button class="frow" data-nfent="${esc(tag)}">${b}<div class="end">${end || $t('Fiche ›')}</div></button>` : `<div class="frow">${b}</div>`; };
    const part = (k, title, L) => (L.length ? group(title, L.length, L) : '');
    return part(0, $t('Séries‖tv'), G(0).map(i => g.series[i]).map(e => row('s|' + e[0], e[1], `${eps(e[4])}${e[3] ? `, ${hm(e[3])}` : ''} · ${span(e[6], e[7])}`)))
      + part(1, $t('Films'), G(1).map(i => g.films[i]).map(e => row('f|' + e[0], e[1], `${e[3] ? hm(e[3]) + ' · ' : ''}${filmSub(e, 1)}`)))
      + part(2, $t('Épisodes'), G(2).map(i => C.T[i]).sort((a, b) => b[8] - a[8]).map(e => { const x = ent(e[1]); return row(e[1], e[5], `${x ? P(x[1]) + ' · ' : ''}${esc([e[3], e[4] >= 0 ? $t`épisode ${e[4]}` : ''].filter(Boolean).join(', '))}${e[3] || e[4] >= 0 ? ' · ' : ''}${e[6] > 1 ? $t`dernière fois le ${fdm(e[8])}` : $t`le ${fdm(e[8])}`}`); }))
      + part(3, $t('Tes recherches'), G(3).map(i => g.search.top[i]).map(q => row('', q[0], $t`${pl(q[1], 'fois', 'fois')} · dernière le ${fdm(q[3])}`)))
      + part(4, $t('Ma liste'), G(4).map(i => g.list.rows[i]).map(r => row(r[3], r[0], `${[STATE[r[2]], r[1] ? $t`ajouté le ${esc(U.fday(r[1]))}` : ''].filter(Boolean).join(' · ')}${who(r[4])}`)));
  }

  /* ---------- Réglages et import ---------- */
  const added = a => [a.w && $t`+${pl(a.w, 'ligne', 'lignes')} de visionnage`, a.s && `+${pl(a.s, 'recherche', 'recherches')}`, a.r && `+${pl(a.r, 'note', 'notes')}`, a.l && $t`+${pl(a.l, 'titre', 'titres')} dans Ma liste`].filter(Boolean).map(t => t.replace(' ', '\u00a0')).join(', ') || $t('rien de nouveau');
  const impLine = i => added(i.added) + (i.files && i.files.quick && !i.files.view ? $t(' · liste rapide') : '');
  // Un bloc par profil quand il y en a plusieurs ; sinon la même ligne que les autres plateformes
  function settingsHTML() {
    if (!st.profs.length) return '';
    const light = st.profs.every(p => p.whole == null); // que des listes rapides
    const more = `<p class="faint">${light ? $t('Une liste rapide ne donne ni heures ni durées. L\'archive complète les donne, et la remplace sans rien compter deux fois.') : $t('Pour ajouter un autre profil, réimporte l\'archive et coche-le : ce qui est déjà là ne sera pas compté deux fois.')}</p>
      <div class="actions"><button class="btn sm" data-how="netflix">${light ? $t('Obtenir l\'archive complète') : $t('Demander une archive plus récente')}</button></div>`;
    if (!several()) { const p = st.profs[0]; return U.K.imports({ acc: p, a: 'nf', label: 'Netflix', who: !!p.name, line: impLine }) + more; }
    return st.profs.map(p => {
      const g = st.aggs[p.u];
      return `<div class="acc-b"><div class="t">${profHTML(p)}</div><p class="faint">${pl((p.imports || []).length, 'import', 'imports')}${g && g.n ? ` · ${pl(g.n, 'visionnage', 'visionnages')} · ${solid(g)}` : ''}</p>${U.K.importRows(p, impLine)}
        <div class="actions"><button class="btn sm danger" data-nfdrop="${esc(p.u)}">${$t`Effacer ce profil`}</button></div></div>`;
    }).join('') + `<div class="acc-b">${more}${U.K.upkeep('nf', 'Netflix')}</div>`; // un bloc à part : ces boutons valent pour tous les profils
  }
  function resultHTML(r) {
    const L = [], say = t => L.push(esc(t)), who = p => (p.name ? P(p.name) : p.apart ? $t('Liste rapide') : $t('Profil sans nom')), tab = (k, one, new1, newN, f) => { const a = r.added[k], o = r.known[k]; if (a || o) say(`${$t`${one} : ${pl(a, new1, newN)}`}${o ? `, ${f ? pl(o, 'déjà connue', 'déjà connues') : pl(o, 'déjà connu', 'déjà connus')}` : ''}`); };
    tab('w', $t('Lignes de visionnage'), $k('ajoutée'), $k('ajoutées'), 'e'); tab('s', $t('Recherches'), $k('ajoutée'), $k('ajoutées'), 'e'); tab('r', $t('Notes'), $k('ajoutée'), $k('ajoutées'), 'e'); tab('l', $t('Ma liste'), $k('titre ajouté'), $k('titres ajoutés'), '');
    if (r.aside) say($t`Aperçus, bandes-annonces et lancements de moins d'une minute : ${n(r.aside)}, comptés à part, jamais dans tes heures`);
    // Profils : leur nom est à flouter
    if (r.profiles.length > 1 || r.left) L.push($t`Profils : ${r.profiles.map(p => `${who(p)} (${pl(p.n, 'visionnage', 'visionnages')}${p.fresh ? '' : $t(', déjà suivi')})`).join(', ')}`);
    for (const p of r.profiles) if (p.was) L.push($t`${P(p.name)} s'appelait ${P(p.was)} : même profil, reconnu à ses visionnages`);
    if (r.left) say(`${pl(r.left, 'profil laissé de côté : rien de lui n\'a été enregistré', 'profils laissés de côté : rien d\'eux n\'a été enregistré')}`);
    for (const q of r.quick) {
      const p = r.profiles.find(x => x.u === q.u);
      L.push($t`Liste rapide (${pl(q.n, 'titre', 'titres')}, sans heure ni durée) : ${p && !p.apart ? $t`rattachée au profil ${p.name ? P(p.name) : $t('sans nom')}, dont elle partage les titres et les dates` : several() ? $t('gardée à part, aucun profil ne lui ressemble') : $t('l\'archive complète pourra la préciser, sans doublon')}`);
      if (!q.sure) say($t`Dates de cette liste lues ${q.order === 'md' ? $t('mois puis jour') : $t('jour puis mois')} : rien dans le fichier ne permettait d'en être certain`);
    }
    if (r.upgraded) say($t`${pl(r.upgraded, 'ligne de la liste rapide remplacée', 'lignes de la liste rapide remplacées')} par ${word(r.upgraded, 'celle', 'celles')} de l'archive complète, avec l'heure et la durée`);
    if (r.dup) say($t`${pl(r.dup, 'ligne écrite deux fois dans l\'archive, comptée', 'lignes écrites deux fois dans l\'archive, comptées')} une seule fois`);
    if (r.odd) say(`${pl(r.odd, 'durée ou note illisible, laissée vide', 'durées ou notes illisibles, laissées vides')}`);
    if (r.noView) say($t('Pas de visionnages dans cette archive : le tableau ViewingActivity.csv manque'));
    if (r.media) say($t`${pl(r.media, 'fichier jamais ouvert', 'fichiers jamais ouverts')} (compte, paiements, adresses, appareils… : ${size(r.mediaSize)})`);
    if (r.older) say($t('Archive plus ancienne que la dernière importée : rien de remplacé, seuls les éléments manquants ont été ajoutés'));
    U.badLines(r).forEach(say);
    return `<div class="res">${$t`<b>Netflix</b> · jusqu'au ${esc(U.fday(r.date))} · ${pl(r.parts, 'fichier', 'fichiers')} (${size(r.size)})`}<br><span class="faint">${L.join('<br>')}</span></div>`;
  }

  /* ---------- Clics ---------- */
  async function wipe(u) {
    const p = u && profOf(u);
    const ok = await U.dialog(p ? { title: $t('Effacer ce profil ?'), text: $t('Ses visionnages, ses recherches, ses notes et sa liste sont supprimés de ce téléphone. Les autres profils ne bougent pas. Impossible à annuler, sauf avec une sauvegarde.'), buttons: [{ label: $t('Effacer ce profil'), value: true, cls: 'danger' }, { label: $t('Annuler'), value: false }] }
      : { title: $t('Effacer Netflix ?'), text: $t('Visionnages, recherches, notes et Ma liste, pour tous les profils, sont supprimés de ce téléphone. Les autres plateformes ne bougent pas. Impossible à annuler, sauf avec une sauvegarde.'), buttons: [{ label: $t('Effacer'), value: true, cls: 'danger' }, { label: $t('Annuler'), value: false }] });
    if (!ok) return;
    const r = await U.runTask('mod', { plat: 'netflix', op: 'wipe', a: p ? p.u : '' }, { phase: 'final', show: false });
    toast(r && r.error ? $t`Effacement impossible : ${$x(r.error)}` : p ? $t('Profil effacé') : $t('Netflix effacé'));
    U.go('reglages');
  }
  async function click(t) {
    const g = sel => t.closest(sel);
    let x;
    if ((x = g('[data-nfent]'))) { if (x.dataset.nfent) entSheet(x.dataset.nfent); return true; }
    if ((x = g('[data-nfday]'))) { daySheet(x.dataset.nfday); return true; }
    if ((x = g('[data-nfyear]'))) { yearSheet(x.dataset.nfyear); return true; }
    if ((x = g('[data-nfprof]'))) { setFilter(x.dataset.nfprof).then(() => { main.scrollTop = 0; }); return true; }
    if ((x = g('[data-nfsearch]'))) { openSearch(x.dataset.nfsearch); return true; }
    if ((x = g('[data-nfjump]'))) { jump(x.dataset.nfjump); return true; }
    if ((x = g('[data-nftab2]'))) { st.tab2 = x.dataset.nftab2; ranks(); return true; }
    if ((x = g('[data-nfsort]'))) { st.sort[st.tab2] = x.dataset.nfsort; ranks(); return true; }
    if ((x = g('[data-nfnote]'))) { st.note = x.dataset.nfnote; const y = main.scrollTop; ranks(); main.scrollTop = y; return true; }
    if ((x = g('[data-nfwait]'))) { st.wait = +x.dataset.nfwait; const c = $('#nf-liste'); if (c) { c.outerHTML = listCard(A()); fill(main); } return true; }
    if ((x = g('[data-nfotd]'))) { const v = +x.dataset.nfotd; st.off = v === 0 ? 0 : st.off + v; const c = $('#nfotd'); if (c) c.innerHTML = otdHTML(); return true; }
    if (g('[data-nffsrc]')) { factSource(); return true; }
    if ((x = g('[data-nfanec]'))) {
      if (x.dataset.nfanec === 'share') { const f = curFact(); if (f) U.shareFact(Object.assign({}, f, { id: 'nf-' + f.id })); return true; }
      U.K.nextFact(st.an, FACT);
      return true;
    }
    if (g('[data-nfrecalc]')) { const r = await U.runTask('aggregate', { accs: [], mods: ['netflix'] }, { phase: 'final' }); toast(r && r.error ? $t`Recalcul impossible : ${$x(r.error)}` : $t('Statistiques Netflix recalculées')); U.render(); return true; }
    if (g('[data-nfwipe]')) { await wipe(); return true; }
    if ((x = g('[data-nfdrop]'))) { await wipe(x.dataset.nfdrop); return true; }
    return false;
  }
  main.addEventListener('input', e => { if (e.target.id === 'nfrq') drawRanks(e.target.value); });

  /* ---------- Guide de démarrage : les écrans propres à Netflix (marche à suivre vérifiée sur son centre d'aide) ---------- */
  const ASK = 'https://www.netflix.com/account/getmyinfo', HISTORY = 'https://www.netflix.com/settings/viewed';
  const guide = LG.keep(() => [
    { mood: 'pensif', h: $t('Deux fichiers, au choix'), body: () => `<div class="g-choice"><div><span class="g-ok" aria-hidden="true">✓</span><b>${$t`L'archive complète, un ZIP`}</b><span class="faint">${$t`Tout ce que Miroir sait montrer : heures et durées réelles, profils, marathons, recherches, notes, Ma liste, appareils. Netflix peut mettre jusqu'à 30 jours à l'envoyer.`}</span></div>
      <div><span class="g-ok" aria-hidden="true">✓</span><b>${$t`La liste rapide, un petit CSV`}</b><span class="faint">${$t`Prête tout de suite, pour un seul profil : un titre et une date par ligne. Ni heure, ni durée, ni recherche.`}</span></div></div>
      <p>${$t`Le mieux : demande l'archive complète maintenant, et commence avec la liste rapide en attendant. À l'arrivée du ZIP, Miroir remplace les lignes de la liste par les vraies, sans rien compter deux fois.`}</p>` },
    { mood: 'surpris', h: $t('Les obtenir'), body: () => `<h2>${$t`L'archive complète`}</h2><ol class="g-steps"><li>${$t`Ouvre la <b>page de demande</b> de Netflix, bouton ci-dessous, et connecte-toi. Seul le titulaire du compte peut la demander.`}</li>
      <li>${$t`Suis les étapes à l'écran, puis confirme ta demande.`}</li><li>${$t`Netflix te prévient quand l'archive est prête : télécharge le ZIP.`}</li></ol>
      <a class="btn full" data-guide-netflix href="${ASK}" target="_blank" rel="noopener noreferrer">${$t`Demander mon archive à Netflix`}</a>
      <h2>${$t`La liste rapide`}</h2><ol class="g-steps"><li>${$t`Dans un <b>navigateur</b>, pas dans l'appli : <b>Compte</b> › <b>Profils</b> › ton profil › <b>Historique</b>.`}</li><li>${$t`Tout en bas de la page : <b>Tout télécharger</b>.`}</li></ol>
      <a class="btn full" data-guide-netflix href="${HISTORY}" target="_blank" rel="noopener noreferrer">${$t`Ouvrir l'historique`}</a><p class="faint">${$t`Ces pages s'ouvrent dans ton navigateur, sur le site de Netflix. Miroir n'y a pas accès.`}</p>` },
    { mood: 'fier', h: $t('Importe le fichier tel quel'), body: () => `<p>${$t`Importe ici le <b>ZIP sans le décompresser</b>, ou`} <span class="mono">${$t`NetflixViewingHistory.csv`}</span>${$t`. Si l'archive réunit plusieurs profils, Miroir te demande lesquels garder : des autres, rien n'est enregistré.`}</p>
      <p class="faint">${$t`Miroir n'ouvre que quatre tableaux du ZIP : visionnages, recherches, notes et Ma liste. Le compte, les paiements, les adresses IP et les appareils restent fermés.`}</p>
      ${S.installEvt ? `<button class="btn" data-guide-install>${$t`Installer Miroir`}</button>` : ''}` },
  ]);

  /* Résumé à partager (cards.js) : des nombres, des dates et des libellés fixes, jamais un titre, un profil ni une recherche.
   * tiles : [nombre, au singulier, au pluriel] */
  function resume() {
    const g = A(), t = timed(g), h = Math.round(g.sec / 3600);
    return { n: t ? h : g.n, label: t ? word(h, 'heure de visionnage', 'heures de visionnage') : word(g.n, 'visionnage', 'visionnages'), per: g.n ? period(g) : '', months: monthly(g, t ? 1 : 0), hours: day24(g),
      tiles: [[g.series.length, $k('série'), $k('séries')], [g.films.length, $k('film'), $k('films')], [g.nEps, $k('épisode différent'), $k('épisodes différents')], [g.run.top[0] ? g.run.top[0][2] : 0, $k('épisode d\'affilée, record'), $k('épisodes d\'affilée, record')], [g.streak ? g.streak.n : 0, $k('jour de suite, mon record'), $k('jours de suite, mon record')], [g.search ? g.search.n : 0, $k('recherche'), $k('recherches')]],
      note: several() ? (st.u === ALL ? $t('Netflix : tes profils réunis, comme en haut de l\'écran.') : $t('Netflix : seulement le profil choisi en haut de l\'écran.')) : '' };
  }

  // Secret « Narcisse » : le seul profil importé, sinon celui qu'on regarde ; « Tous » n'est le nom de personne
  const me = () => { const p = several() ? profOf(st.u) : st.profs[0]; return p ? [p.name] : []; };

  return { id: 'netflix', label: 'Netflix', nav, sens, resume, me, get switchLabel() { return $t('Profil affiché'); }, load, hasData, summary, switchOpts, setFilter, view, click, openSearch, settingsHTML, resultHTML, guide, entSheet, daySheet,
    cardRows: () => (hasData() ? Y.cardRows(A()) : []) };
}
netflixUI.VERSION = '5.7.0';
if (typeof self !== 'undefined') (self.MIROIR_UI = self.MIROIR_UI || {}).netflix = netflixUI;
