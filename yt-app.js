/* Miroir 5.1 — module YouTube & YouTube Music (interface).
 * Créé au lancement par app.js avec la boîte à outils commune (U) et les fonctions du moteur YouTube (Y).
 * 4 onglets : Accueil, Classements (chaînes et artistes), Activité, Anecdotes ; filtre rapide en haut : Les deux / Vidéo / Musique.
 * Tout ce qui nomme une chaîne, un artiste, un titre, une recherche ou un commentaire porte la classe pii :
 * le mode discret le floute, les chiffres et graphiques restent lisibles. */
function youtubeUI(U, Y) {
  'use strict';
  const { S, E, $, $$, esc, n, pl, fd, size, DAYF, MF, ICON, main, sheet, toast, drawBars, heatHTML, placeHourLabels, moreList, LG, $t, $x, $k, word } = U;
  const { P, fdm, fdtm, HM, dayTitle, dayName, ext, fill, hbars, hoursHTML, shuffle, hlText, group } = U.K; // pièces communes (kit.js)
  const st = (S.P.youtube = { acc: null, agg: null, mode: 'all', tab2: '', off: 0, an: null, corpus: null, vocab: null, kind: 'all' });
  const MODES = LG.keep(() => [['all', $t('Les deux')], ['video', $t('Vidéo')], ['music', $t('Musique')]]);
  const NOTE_IC = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/></svg>';
  const B = () => (st.agg && st.agg.B && st.agg.B[st.mode]) || null;
  const unit = (m, k) => (m === 'music' ? pl(k, 'écoute', 'écoutes') : m === 'video' ? pl(k, 'vidéo', 'vidéos') : pl(k, 'lecture', 'lectures'));
  const unitW = m => (m === 'music' ? $t('écoutes') : m === 'video' ? $t('vidéos') : $t('vidéos et morceaux'));
  const ytUrl = (v, m) => (v ? (m ? 'https://music.youtube.com/watch?v=' : 'https://www.youtube.com/watch?v=') + encodeURIComponent(v) : '');
  const chUrl = (cu, name) => (cu ? 'https://www.youtube.com/channel/' + encodeURIComponent(cu) : 'https://www.youtube.com/results?search_query=' + encodeURIComponent(name || ''));

  /* ---------- Données ---------- */
  async function load() {
    const r = await Y.load(S.db);
    st.acc = r ? r.acc : null; st.agg = r ? r.agg : null;
    st.mode = MODES.some(m => m[0] === S.ui.ytm) ? S.ui.ytm : 'all';
    st.an = null; st.corpus = null; st.vocab = null;
  }
  const hasData = () => !!(st.acc && st.agg);
  function summary() {
    if (!hasData()) return $t('Pas encore importé');
    const A = st.agg.B.all;
    return A.n ? $t`${pl(A.n, 'visionnage ou écoute', 'visionnages et écoutes')} · du ${fdm(A.first)} au ${fdm(A.last)}` : $t('Abonnements et playlists, sans historique');
  }
  const switchOpts = () => (hasData() ? MODES.map(([v, l]) => [v, l, st.mode === v]) : []);
  async function setFilter(v) {
    if (!MODES.some(m => m[0] === v) || st.mode === v) return;
    st.mode = v; S.ui.ytm = v; st.an = null;
    try { await E.kvSet(S.db, 'ui', S.ui); } catch (_) { /* ignoré */ }
    const y = main.scrollTop;
    U.render();
    main.scrollTop = y;
  }
  const nav = LG.keep(() => ({ accueil: [$t('Accueil')], relations: [$t('Classements'), NOTE_IC], activite: [$t('Activité')], anecdotes: [$t('Anecdotes')] }));
  const sens = { gens: 'relations', activite: 'activite', anecdotes: 'anecdotes' }; // l'onglet des gens, celui de l'activité : pour garder le même en changeant de plateforme

  function emptyHTML() {
    return `<div class="view empty"><p>${$t`Rien à refléter ici pour l'instant : pas encore de données YouTube ni YouTube Music.`}</p><p><button class="btn pri" data-act="pick">${ICON.upload}${$t`Importer mon archive Google`}</button></p></div>`;
  }
  function view(v) {
    if (!hasData()) { main.innerHTML = emptyHTML(); return; }
    ({ accueil: home, relations: ranks, activite: activity, anecdotes: anecdotesView })[v]();
  }

  /* ---------- Accueil ---------- */
  // Constats du jour (5.2.2) : selon le filtre, à partir des chiffres déjà affichés ailleurs
  function quips(b) {
    const A = st.agg, m = st.mode, V = A.B.video, M = A.B.music, wl = (A.pl || []).find(p => p.wl), L = [];
    L.push(['nuit', { n: (b.hours || []).slice(0, 5).reduce((t, v) => t + v, 0), tot: b.n, quoi: unitW(m) }]);
    if (m !== 'video' && M.ents[1]) L.push(['ecrase', { n: M.ents[0][2], next: M.ents[1][2], tot: M.n, sujet: $t('Ton artiste n° 1'), quoi: $t('écoutes'), suivant: $t('le suivant') }]);
    if (m !== 'music' && V.ents[1]) L.push(['ecrase', { n: V.ents[0][2], next: V.ents[1][2], tot: V.n, sujet: $t('Ta chaîne n° 1'), quoi: $t('vidéos'), suivant: $t('la suivante') }]);
    if (m !== 'video' && M.items[0]) L.push(['boucle', { n: M.items[0][5] }]);
    if (b.streak) L.push(['serie', { n: b.streak.n }]);
    if (m !== 'music' && wl) L.push(['plustard', { n: wl.n }]);
    return L;
  }
  function home() {
    const A = st.agg, b = B(), m = st.mode;
    let h = '<div class="view yt">';
    if (!b || !b.n) {
      h += `${U.K.hero({ plat: 'youtube', badge: 'YouTube', n: 0, sub: `${m === 'music' ? $t('écoute dans l\'historique importé') : m === 'video' ? $t('vidéo dans l\'historique importé') : $t('visionnage dans l\'historique importé')}${m !== 'all' ? $t(' avec ce filtre') : ''}` })}
        <p class="muted">${A.B.all.n ? $t('Change de filtre en haut pour voir le reste.') : $t("Ton archive ne contenait pas d'historique des vidéos regardées (watch-history.json). Les abonnements, playlists et commentaires sont dans Activité.")}</p></div>`;
      main.innerHTML = h;
      return;
    }
    const who = A.profile && A.profile.name ? P(A.profile.name) : '';
    h += U.K.hero({ plat: 'youtube', badge: m === 'music' ? 'YouTube Music' : m === 'video' ? 'YouTube' : $t('YouTube et YouTube Music'), who, n: b.n, sub: m === 'music' ? word(b.n, 'écoute', 'écoutes') : m === 'video' ? word(b.n, 'vidéo regardée', 'vidéos regardées') : $t('visionnages et écoutes'),
      per: $t`du ${fdm(b.first)} au ${fdm(b.last)}`, months: b.months, hours: b.hours, quips: quips(b) });
    // Chiffres clés : chaîne n° 1, artiste n° 1, morceau n° 1 (selon le filtre)
    const V = A.B.video, M = A.B.music, tiles = [];
    const ch = V.ents[0], ar = M.ents[0], tr = M.items[0], vi = V.items[0];
    const T = U.K.tile, vm = $t`${n(V.n)} vidéos, ${n(M.n)} écoutes`;
    if (m !== 'music' && ch) tiles.push(T(`data-yent="${esc(ch[0])}"`, $t('Chaîne n° 1'), P(ch[1]), unit('video', ch[2]), { vt: 1 }));
    if (m !== 'video' && ar) tiles.push(T(`data-yent="${esc(ar[0])}"`, $t('Artiste n° 1'), P(ar[1]), unit('music', ar[2]), { vt: 1 }));
    if (m !== 'video' && tr) tiles.push(T(`data-yitem="${esc(itemRef(tr))}"`, $t('Morceau n° 1'), P(tr[0]), `${tr[1] ? P(tr[1]) + ' · ' : ''}${unit('music', tr[5])}`, { vt: 1 }));
    if (m === 'video' && vi) tiles.push(T(`data-yitem="${esc(itemRef(vi))}"`, $t('Vidéo la plus revue'), P(vi[0]), `${vi[1] ? P(vi[1]) + ' · ' : ''}${pl(vi[5], 'fois', 'fois')}`, { vt: 1 }));
    if (m === 'all') tiles.push(T('data-yjump="annees"', $t('Vidéo / Musique'), `${n(V.n)} <span class="faint">/ ${n(M.n)}</span>`, $t`${Math.round((100 * M.n) / Math.max(1, A.B.all.n))} % de musique`, { w: 1, bar: U.K.split(V.n, M.n, vm) }));
    if (tiles.length % 2 && m !== 'all') tiles.push(T('data-yjump="annees"', $t('Jours avec au moins une lecture'), n(Object.keys(b.days).length), b.streak ? $t`record : ${pl(b.streak.n, 'jour', 'jours')} de suite` : ''));
    h += U.K.tiles(tiles);
    // Résumé par année
    const ys = b.yearsSum.slice().reverse(), max = Math.max(1, ...ys.map(y => y.n));
    h += `<div class="card"><h2>${$t`Année par année`}</h2><p class="faint">${$t`${unitW(m).replace(/^./, c => c.toUpperCase())} par année et ton n° 1 de chacune. Appuie sur une année pour son détail.`}</p><div class="ylist">${U.moreList(ys.map(y => `<button class="yrow" data-yyear="${y.y}"><span class="yy">${y.y}</span><div class="main"><div class="ybar"><i data-w="${(100 * y.n) / max}"></i></div><div class="s">${y.ent ? $t`n° 1 : ${P(y.ent[1])} (${n(y.ent[2])})` : ''}${y.item && y.item[0] ? ` · ${P($t`« ${y.item[0]} »`)}` : ''}</div></div><span class="end num">${n(y.n)}</span></button>`), 6)}</div></div>`;
    h += U.shareTiles();
    // Ce jour-là
    h += `<div class="card" id="yotd">${otdHTML()}</div>`;
    const notes = [];
    if (b.gone) notes.push($t`${pl(b.gone, 'vidéo supprimée ou indisponible, comptée', 'vidéos supprimées ou indisponibles, comptées')} dans le total, jamais dans les classements`);
    if (m !== 'music' && A.ads && A.ads.n) notes.push(pl(A.ads.n, 'publicité vue, écartée de tout et comptée à part', 'publicités vues, écartées de tout et comptées à part'));
    if (notes.length) h += `<p class="faint foot">${$t`${esc(notes.join(' · '))}. Heures et jours : ceux du téléphone.`}</p>`;
    h += '</div>';
    main.innerHTML = h;
    fill(main);
  }
  // Référence d'un titre (morceau ou vidéo) pour l'ouvrir : clé de chaîne | identifiant vidéo | titre | musique
  const itemRef = it => [it[2] || '', it[3] || '', it[0] || '', it[4] ? 1 : 0].join('\u0001');
  const parseRef = s => { const [k, v, t, m] = String(s).split('\u0001'); return { k, v, t, m: +m }; };

  /* ---------- Ce jour-là ---------- */
  const otdHTML = () => U.K.otdHTML({ off: st.off, items: Y.otdItems(st.agg, st.mode), attr: 'data-yotd', intro: $t('Ce que tu regardais ou écoutais à cette date exacte, les années précédentes (heure du téléphone).'), rows: otdRows });
  function otdRows(list) {
    const rows = [];
    for (const it of list.filter(i => i.k === 'day')) {
      rows.push(`<button class="frow" data-yday="${esc(it.dk)}"><div class="main"><div class="t">${unit(st.mode, it.n)}${st.mode === 'all' && it.nm ? ` <span class="faint">${$t`dont ${pl(it.nm, 'morceau', 'morceaux')}`}</span>` : ''}</div><div class="faint">${it.t ? `${$t`surtout ${P($t`« ${it.t} »`)}`}${it.c ? ' · ' + P(it.c) : ''}${it.tn > 1 ? ` ${$t`(${n(it.tn)} fois)`}` : ''}` : ''}</div></div><div class="end">${$t`Voir la journée ›`}</div></button>`);
    }
    for (const it of list.filter(i => i.k === 'decouverte')) rows.push(`<button class="frow" data-yent="${esc(it.key)}"><div class="main"><div class="t">${$t`Première lecture de ${P(it.name)}`}</div><div class="faint">${$t`${unit(st.mode, it.n)} depuis`}</div></div><div class="end">${$t`Fiche ›`}</div></button>`);
    return rows.join('');
  }

  /* ---------- Chaînes & Artistes ---------- */
  const LISTS = LG.keep(() => ({ artists: [$t('Artistes'), 'music', 'ents'], tracks: [$t('Morceaux'), 'music', 'items'], channels: [$t('Chaînes'), 'video', 'ents'], videos: [$t('Vidéos'), 'video', 'items'] }));
  const listsFor = m => (m === 'music' ? ['artists', 'tracks'] : m === 'video' ? ['channels', 'videos'] : ['artists', 'tracks', 'channels']);
  function ranks() {
    const ok = listsFor(st.mode);
    if (!ok.includes(st.tab2)) st.tab2 = ok[0];
    const [title, src, kind] = LISTS[st.tab2], b = st.agg.B[src];
    const rows = kind === 'ents' ? b.ents : b.items;
    main.innerHTML = `<div class="view yt"><h1 class="ttl">${$t`Chaînes & Artistes`}</h1><p class="lede">${$t`${st.mode === 'music' ? $t('Tes artistes et tes morceaux, d\'après YouTube Music et les clips écoutés.') : st.mode === 'video' ? $t('Les chaînes que tu regardes le plus, et les vidéos que tu as revues.') : $t('Tes artistes et morceaux (musique), et tes chaînes (vidéo).')} Vidéos supprimées et publicités écartées.`}</p>
      <div class="chips" role="tablist">${ok.map(k => `<button class="chip${st.tab2 === k ? ' on' : ''}" data-ytab2="${k}" role="tab" aria-selected="${st.tab2 === k}">${LISTS[k][0]} <b>${n(LISTS[k][2] === 'ents' ? st.agg.B[LISTS[k][1]].nEnts : st.agg.B[LISTS[k][1]].nItems)}</b></button>`).join('')}</div>
      <label class="search">${ICON.search}<input type="search" id="yrq" placeholder="${$t`Filtrer ${esc(title.toLowerCase())}`}" autocomplete="off" autocapitalize="off" spellcheck="false"></label>
      <div class="plist ranks lbox" id="yranks"></div>${rows.length >= 300 ? `<p class="faint foot">${$t`Les 300 premiers ; la recherche (loupe en haut) trouve tous les autres.`}</p>` : ''}</div>`;
    drawRanks('');
  }
  function drawRanks(q) {
    const box = $('#yranks');
    if (!box) return;
    const [, src, kind] = LISTS[st.tab2], b = st.agg.B[src], nq = E.normText(q || '').trim();
    const all = kind === 'ents' ? b.ents : b.items, max = Math.max(1, ...(all.length ? [all[0][kind === 'ents' ? 2 : 5]] : [1]));
    const rows = [];
    all.forEach((r, i) => {
      if (kind === 'ents') {
        const [k, name, cnt, first] = r;
        if (nq && !E.normText(name).includes(nq)) return;
        rows.push(`<button class="prow rk" data-yent="${esc(k)}"><span class="rkn num">${i + 1}</span><div class="main"><div class="t">${P(name)}</div><div class="s">${$t`${unit(src, cnt)} · depuis le ${fdm(first)}`}</div><div class="bar-track"><i data-w="${(100 * cnt) / max}"></i></div></div></button>`);
      } else {
        const [t, c, , , , cnt, first] = r;
        if (nq && !E.normText(t + ' ' + c).includes(nq)) return;
        rows.push(`<button class="prow rk" data-yitem="${esc(itemRef(r))}"><span class="rkn num">${i + 1}</span><div class="main"><div class="t">${P(t || $t('Sans titre'))}</div><div class="s">${c ? P(c) + ' · ' : ''}${$t`${src === 'music' ? pl(cnt, 'écoute', 'écoutes') : pl(cnt, 'fois', 'fois')} · depuis le ${fdm(first)}`}</div><div class="bar-track"><i data-w="${(100 * cnt) / max}"></i></div></div></button>`);
      }
    });
    box.innerHTML = moreList(rows, 25) || `<p class="empty">${$t`Rien ici.`}</p>`;
    fill(box);
  }

  /* ---------- Fiches : chaîne ou artiste, titre ---------- */
  async function entSheet(k) {
    const e = st.agg.E[k];
    const sh = sheet(e ? e[0] : $t('Chaîne'));
    sh.el.classList.add('pii-title');
    sh.body.innerHTML = `<p class="hint">${$t`Lecture…`}</p>`;
    const D = Y.entDetail(await Y.entRecords(S.db, k));
    if (!D) { sh.body.innerHTML = `<p class="empty">${$t`Aucune lecture retrouvée.`}</p>`; return; }
    const name = e ? e[0] : k, cu = e ? e[6] : '';
    const ys = Object.entries(D.years).sort((a, b) => a[0] - b[0]);
    const top = D.top.map(it => `<button class="frow" data-yitem="${esc([k, it.v, it.t, it.m ? 1 : 0].join('\u0001'))}"><div class="main"><div class="t pii">${esc(it.t || $t('Sans titre'))}</div><div class="faint">${$t`${it.m ? $t('musique') : $t('vidéo')} · depuis le ${fdm(it.first)}`}</div></div><div class="end num">${n(it.n)}</div></button>`);
    sh.body.innerHTML = `<div class="ent-head"><span class="pav big">${D.nm >= D.nv ? NOTE_IC : ytIcon}</span><div><div class="n pii">${esc(name)}</div><div class="u">${D.nm && D.nv ? `${pl(D.nm, 'écoute', 'écoutes')} · ${pl(D.nv, 'vidéo', 'vidéos')}` : D.nm ? $t('Artiste (musique)') : $t('Chaîne (vidéo)')}</div></div></div>
      <div class="kv"><div><b>${n(D.n)}</b><span>${$t`lectures au total`}</span></div><div><b>${n(D.nTitles)}</b><span>${$t`titres différents`}</span></div><div><b>${n(D.days)}</b><span>${$t`jours d'écoute`}</span></div></div>
      <h3 class="sec">${$t`Découverte`}</h3><button class="frow" data-yday="${esc(Y.dkOf(D.first.tm))}"><div class="main"><div class="t">${$t`Le ${esc(DAYF.format(new Date(D.first.tm)))} à ${HM.format(new Date(D.first.tm))}`}</div><div class="faint">${$t`Première lecture : ${P($t`« ${(D.first.t || $t('vidéo indisponible'))} »`)}`}</div></div><div class="end">${$t`Journée ›`}</div></button>
      <p class="faint">${$t`Dernière lecture le ${fdm(D.last.tm)}.`}</p>
      <h3 class="sec">${$t`Pics d'écoute`}</h3><div class="plist">
        ${D.bestDay ? `<button class="frow" data-yday="${esc(D.bestDay.dk)}"><div class="main"><div class="t">${$t`Meilleure journée : ${esc(dayName(D.bestDay.dk))}`}</div><div class="faint">${$t`${pl(D.bestDay.n, 'lecture', 'lectures')} ce jour-là`}</div></div><div class="end">${$t`Voir ›`}</div></button>` : ''}
        ${D.bestWeek && D.bestWeek.n > 1 ? `<div class="frow"><div class="main"><div class="t">${$t`Semaine la plus chargée`}</div><div class="faint">${$t`${pl(D.bestWeek.n, 'lecture', 'lectures')} du ${fdm(D.bestWeek.from)} au ${fdm(D.bestWeek.to)}`}</div></div></div>` : ''}
        ${D.peaks.length ? `<div class="frow"><div class="main"><div class="t">${$t`Meilleurs mois`}</div><div class="faint">${D.peaks.map(([k2, v]) => `${esc(MF.format(new Date(k2 + '-15T12:00:00')))} (${n(v)})`).join(' · ')}</div></div></div>` : ''}
        ${D.streak && D.streak.n > 1 ? `<div class="frow"><div class="main"><div class="t">${$t`${pl(D.streak.n, 'jour', 'jours')} de suite`}</div><div class="faint">${$t`du ${fd(new Date(D.streak.from + 'T12:00:00') / 1000)} au ${fd(new Date(D.streak.to + 'T12:00:00') / 1000)}`}</div></div></div>` : ''}
      </div>
      <h3 class="sec">${$t`Année par année`}</h3>${hbars(ys.map(([y, v]) => [y, v]))}
      <h3 class="sec">${$t`Mois par mois`}</h3><div class="chart" id="ent-m"></div>
      <h3 class="sec">${$t`À quelle heure`}</h3>${hoursHTML(D.hours, '', true)}
      <h3 class="sec">${D.nm >= D.nv ? $t('Ses titres que tu écoutes le plus') : $t('Ses vidéos que tu as le plus regardées')}</h3><div class="plist">${moreList(top, 10)}</div>
      <div class="actions">${ext(chUrl(cu, name), $t('Ouvrir la chaîne sur YouTube'))}</div>`;
    fill(sh.body);
    drawBars($('#ent-m', sh.body), D.months, $t('lectures'));
  }
  const ytIcon = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><rect x="2.5" y="5.5" width="19" height="13" rx="4"/><path d="M10 9.2v5.6l4.8-2.8z" fill="currentColor"/></svg>';
  // Titre (morceau ou vidéo) : ses lectures, retrouvées dans celles de sa chaîne
  async function itemSheet(ref) {
    const r = parseRef(ref);
    const sh = sheet(r.t || $t('Titre'));
    sh.el.classList.add('pii-title');
    sh.body.innerHTML = `<p class="hint">${$t`Lecture…`}</p>`;
    const nt = E.normText(r.t);
    const recs = (r.k ? await Y.entRecords(S.db, r.k) : []).filter(x => !x.g && !x.ad && ((r.v && x.v === r.v) || (nt && E.normText(x.t) === nt && (!r.v || r.m))));
    const D = Y.entDetail(recs);
    if (!D) { sh.body.innerHTML = `<p class="empty">${$t`Aucune lecture retrouvée.`}</p>`; return; }
    const e = st.agg.E[r.k];
    const ys = Object.entries(D.years).sort((a, b) => a[0] - b[0]);
    sh.body.innerHTML = `<div class="ent-head"><span class="pav big">${r.m ? NOTE_IC : ytIcon}</span><div><div class="n pii">${esc(r.t || $t('Sans titre'))}</div>${e ? `<button class="u lnk" data-yent="${esc(r.k)}"><span class="pii">${esc(e[0])}</span> ›</button>` : ''}</div></div>
      <div class="kv"><div><b>${n(D.n)}</b><span>${r.m ? $t('écoutes') : $t('lectures')}</span></div><div><b>${n(D.days)}</b><span>${$t`jours différents`}</span></div><div><b>${D.bestDay ? n(D.bestDay.n) : 0}</b><span>${$t`record en un jour`}</span></div></div>
      <div class="plist"><button class="frow" data-yday="${esc(Y.dkOf(D.first.tm))}"><div class="main"><div class="t">${r.m ? $t('Première écoute') : $t('Première lecture')}</div><div class="faint">${$t`le ${esc(DAYF.format(new Date(D.first.tm)))} à ${HM.format(new Date(D.first.tm))}`}</div></div><div class="end">${$t`Journée ›`}</div></button>
      ${D.bestDay && D.bestDay.n > 1 ? `<button class="frow" data-yday="${esc(D.bestDay.dk)}"><div class="main"><div class="t">${$t`Meilleure journée`}</div><div class="faint">${pl(D.bestDay.n, 'fois', 'fois')}, ${esc(dayName(D.bestDay.dk))}</div></div><div class="end">${$t`Voir ›`}</div></button>` : ''}
      <div class="frow"><div class="main"><div class="t">${r.m ? $t('Dernière écoute') : $t('Dernière lecture')}</div><div class="faint">${$t`le ${fdtm(D.last.tm)}`}</div></div></div></div>
      <h3 class="sec">${$t`Année par année`}</h3>${hbars(ys.map(([y, v]) => [y, v]))}
      <h3 class="sec">${$t`Mois par mois`}</h3><div class="chart" id="it-m"></div>
      <div class="actions">${r.v ? ext(ytUrl(r.v, r.m), r.m ? $t('Écouter sur YouTube Music') : $t('Voir sur YouTube')) : ''}</div>`;
    fill(sh.body);
    drawBars($('#it-m', sh.body), D.months, r.m ? $t('écoutes') : $t('lectures'));
  }
  // Journée exacte : tout ce qui a été regardé ou écouté ce jour-là, dans l'ordre, à l'heure du téléphone
  async function daySheet(dk) {
    const sh = sheet(dayTitle(dk));
    sh.el.classList.add('day-sheet');
    sh.body.innerHTML = `<p class="hint">${$t`Lecture de la journée…`}</p>`;
    const all = (await Y.dayRecords(S.db, dk)).sort((a, b) => a.tm - b.tm);
    const keep = r => !r.ad && (st.mode === 'all' || (st.mode === 'music') === !!r.m);
    const list = all.filter(keep), hidden = all.filter(r => !r.ad).length - list.length, ads = all.filter(r => r.ad).length;
    const rows = list.map(r => {
      const label = r.g ? $t('Vidéo supprimée ou indisponible') : r.t || $t('Sans titre');
      const attr = r.g ? '' : r.k || r.v ? ` data-yitem="${esc([r.k || '', r.v || '', r.t || '', r.m ? 1 : 0].join('\u0001'))}"` : '';
      return `<${attr ? 'button' : 'div'} class="frow drow"${attr}><span class="when num">${HM.format(new Date(r.tm))}</span><div class="main"><div class="t${r.g ? ' faint' : ' pii'}">${esc(label)}</div><div class="faint">${r.c ? P(r.c) + ' · ' : ''}${r.m ? $t('musique') : $t('vidéo')}</div></div></${attr ? 'button' : 'div'}>`;
    });
    sh.body.innerHTML = `<p class="faint">${list.length ? $t`${unit(st.mode, list.length)} ce jour-là` : $t('Rien ce jour-là')}${hidden ? $t`, et ${pl(hidden, 'autre masquée', 'autres masquées')} par le filtre « ${esc(MODES.find(x => x[0] === st.mode)[1])} »` : ''}${$t`${ads ? ` · ${pl(ads, 'publicité écartée', 'publicités écartées')}` : ''}. Heure du téléphone.`}</p><div class="plist">${moreList(rows, 60)}</div>`;
  }
  // Une année : ses n° 1, ses mois (lecture des seules lectures de l'année)
  async function yearSheet(y) {
    const sh = sheet($t`Ton année ${y}`);
    sh.body.innerHTML = `<p class="hint">${$t`Lecture de l'année…`}</p>`;
    const recs = (await E.getAll(S.db, 'ytw', IDBKeyRange.bound([Y.ACC, new Date(+y, 0, 1).getTime()], [Y.ACC, new Date(+y + 1, 0, 1).getTime() - 1, []])))
      .filter(r => !r.ad && (st.mode === 'all' || (st.mode === 'music') === !!r.m));
    const months = {}, ents = new Map(), items = new Map();
    for (const r of recs) {
      const ym = Y.ymOf(r.tm);
      months[ym] = (months[ym] || 0) + 1;
      if (r.g) continue;
      if (r.k) { const e = ents.get(r.k) || [r.c, 0]; e[1]++; ents.set(r.k, e); }
      const ik = Y.itemKey(r), it = items.get(ik) || [r.t, r.c, r.k, r.v || '', r.m, 0]; it[5]++; items.set(ik, it);
    }
    const te = [...ents].sort((a, b) => b[1][1] - a[1][1]), ti = [...items.values()].sort((a, b) => b[5] - a[5]);
    sh.body.innerHTML = `<div class="kv"><div><b>${n(recs.length)}</b><span>${unitW(st.mode)}</span></div><div><b>${n(ents.size)}</b><span>${st.mode === 'music' ? $t('artistes') : st.mode === 'video' ? $t('chaînes') : $t('chaînes et artistes')}</span></div><div><b>${n(items.size)}</b><span>${$t`titres différents`}</span></div></div>
      <h3 class="sec">${$t`Mois par mois`}</h3><div class="chart" id="yy-m"></div>
      <h3 class="sec">${$t`Tes n° 1 de ${esc(y)}`}</h3><div class="plist">${moreList(te.map(([k, [c, v]], i) => `<button class="prow rk" data-yent="${esc(k)}"><span class="rkn num">${i + 1}</span><div class="main"><div class="t">${P(c)}</div></div><span class="end num">${n(v)}</span></button>`), 10)}</div>
      <h3 class="sec">${$t`Titres de ${esc(y)}`}</h3><div class="plist">${moreList(ti.map((it, i) => `<button class="prow rk" data-yitem="${esc(itemRef(it))}"><span class="rkn num">${i + 1}</span><div class="main"><div class="t">${P(it[0] || $t('Sans titre'))}</div><div class="s">${it[1] ? P(it[1]) : ''}</div></div><span class="end num">${n(it[5])}</span></button>`), 10)}</div>`;
    fill(sh.body);
    drawBars($('#yy-m', sh.body), months, unitW(st.mode));
  }

  /* ---------- Activité ---------- */
  const SECS = LG.keep(() => [['annees', $t('Années')], ['horloge', $t('Horloge')], ['obs', $t('Obsessions')], ['fantomes', $t('Abonnements‖yt')], ['playlists', $t('Playlists')], ['recherches', $t('Recherches')], ['commentaires', $t('Commentaires')]]);
  function activity() {
    const A = st.agg, b = B(), m = st.mode;
    let h = `<div class="view yt"><h1 class="ttl">${$t`Activité`}</h1><p class="lede">${$t`${m === 'music' ? $t('Tes écoutes') : m === 'video' ? $t('Tes vidéos') : $t('Tes vidéos et tes écoutes')} au fil des années et des heures, tes boucles, tes abonnements, tes playlists, recherches et commentaires.`}</p>
      <div class="chips jump">${SECS.map(([k, l]) => `<button class="chip" data-yjump="${k}">${l}</button>`).join('')}</div>`;
    // Années et mois
    if (b && b.n) {
      const ys = Object.keys(b.years).sort();
      const V = A.B.video.years, M = A.B.music.years, max = Math.max(1, ...ys.map(y => b.years[y]));
      h += `<div class="card" id="y-annees"><h2>${$t`Année par année`}</h2><p class="faint">${m === 'all' ? $t('Vidéos (violet) et musique (vert) chaque année.') : $t`${unitW(m).replace(/^./, c => c.toUpperCase())} chaque année.`}</p>
        <div class="hbars${m === 'all' ? ' duo' : ''}">${ys.map(y => `<button class="hb" data-yyear="${y}"><span class="hl">${y}</span><span class="ht">${m === 'all' ? `<i data-w="${(100 * (V[y] || 0)) / max}"></i><i class="mu" data-w="${(100 * (M[y] || 0)) / max}"></i>` : `<i data-w="${(100 * b.years[y]) / max}"></i>`}</span><span class="hv num">${n(b.years[y])}</span></button>`).join('')}</div>
        ${m === 'all' ? `<div class="legend"><span class="lv">${$t`Vidéo`}</span><span class="lm">${$t`Musique`}</span></div>` : ''}
        <h3 class="sec">${$t`Mois par mois`}</h3><div class="chart" id="ya-m"></div>
        ${b.bestMonth ? `<p class="faint">${$t`Mois le plus chargé : ${esc(MF.format(new Date(b.bestMonth.ym + '-15T12:00:00')))} (${n(b.bestMonth.n)}). ${b.bestDay ? `${$t`Journée record :`} <button class="lnk" data-yday="${esc(b.bestDay.dk)}">${esc(dayName(b.bestDay.dk))} (${n(b.bestDay.n)})</button>.` : ''}`}</p>` : ''}</div>`;
      // Horloge
      const wd = b.wdays, maxW = Math.max(1, ...wd);
      h += `<div class="card" id="y-horloge"><h2>${$t`Ton horloge`}</h2><p class="faint">${$t`Sur 24 heures (heure du téléphone) : tes habitudes de jour et de nuit.`}</p>${hoursHTML(b.hours, '', true)}
        <h3 class="sec">${$t`Jours de la semaine`}</h3>${hbars(U.DAYS.map((d, i) => [d, wd[i]]))}
        ${wd.some(Boolean) ? `<p class="faint">${$t`Ton jour : le ${esc(LG.low(U.DAYS[wd.indexOf(maxW)]))}.`}</p>` : ''}
        <h3 class="sec">${$t`Jour × heure`}</h3>${heatHTML(b.heat, 'yheat', unitW(m))}</div>`;
      // Obsessions
      const ob = b.obs || [];
      h += `<div class="card" id="y-obs"><h2>${$t`Phases d'obsession`}</h2><p class="faint">${$t`Un même morceau lancé au moins 10 fois en 7 jours, ou une même chaîne au moins 15 fois : la semaine la plus intense de chacun.`}</p>
        ${ob.length ? `<div class="plist">${moreList(ob.map(o => `<button class="frow" ${o.kind === 'morceau' ? `data-yitem="${esc([o.k, '', o.t, 1].join('\u0001'))}"` : `data-yent="${esc(o.k)}"`}><div class="main"><div class="t">${o.kind === 'morceau' ? P($t`« ${o.t} »`) : P(o.c)}</div><div class="faint">${o.kind === 'morceau' && o.c ? P(o.c) + ' · ' : ''}${$t`du ${fdm(o.from)} au ${fdm(o.to)} · ${Math.round(100 * o.share)} % de ${o.kind === 'morceau' ? $t('tes écoutes') : $t('tes vidéos')} ces jours-là`}</div></div><div class="end num">${n(o.n)}×</div></button>`), 5)}</div>` : `<p class="muted">${$t`Aucune boucle aussi intense dans ton historique.`}</p>`}</div>`;
    } else h += `<div class="card"><p class="muted">${$t`Pas d'historique ${m === 'music' ? $t("d'écoute") : m === 'video' ? $t('de vidéos') : ''} avec ce filtre.`}</p></div>`;
    // Abonnements fantômes
    if (A.subs) {
      const G = A.subs;
      h += `<div class="card" id="y-fantomes"><h2>${$t('Abonnements fantômes‖yt')}</h2><p class="faint">${$t`Chaînes de tes ${n(G.n)} abonnements jamais regardées, ou plus regardées depuis plus d'un an (par rapport à ta dernière vidéo importée). Ton historique ne remonte qu'à son activation.`}</p>
        <div class="kv"><div><b>${n(G.never)}</b><span>${$t`jamais regardées`}</span></div><div><b>${n(G.old)}</b><span>${$t`plus depuis un an`}</span></div><div><b>${n(G.watched)}</b><span>${$t`regardées au moins une fois`}</span></div></div>
        <div class="plist">${moreList(G.ghosts.map(g => ghostRow(g)), 8)}</div></div>`;
    }
    // Playlists
    if (A.pl && A.pl.length) {
      h += `<div class="card" id="y-playlists"><h2>${$t`Playlists`}</h2><p class="faint">${$t`Tes playlists et « À regarder plus tard ». Les titres sont retrouvés dans ton historique quand tu as vu la vidéo.`}</p>
        <div class="plist">${moreList(A.pl.map((p, i) => `<button class="frow" data-ypl="${i}"><div class="main"><div class="t">${p.wl ? esc(U.K.own(p.name)) : P(p.name)}</div><div class="faint">${pl(p.n, 'vidéo', 'vidéos')}${p.known ? ` · ${pl(p.known, 'retrouvée dans l\'historique', 'retrouvées dans l\'historique')}` : ''}${p.last ? ` · ${$t`dernier ajout le ${fdm(p.last)}`}` : ''}</div></div><div class="end">${$t`Voir ›`}</div></button>`), 6)}</div></div>`;
    }
    // Recherches
    if (A.search) {
      const R = A.search, ys = Object.keys(R.years).sort();
      h += `<div class="card" id="y-recherches"><h2>${$t`Tes recherches`}</h2><p class="faint">${$t`${pl(R.n, 'recherche', 'recherches')} (${n(R.distinct)} différentes) du ${fdm(R.first[1])} au ${fdm(R.last[1])}${R.music ? $t`, dont ${n(R.music)} sur YouTube Music` : ''}. Toutes plateformes confondues.`}</p>
        ${hbars(ys.map(y => [y, R.years[y]]))}
        <h3 class="sec">${$t`Ce que tu cherches le plus`}</h3><div class="plist">${moreList(R.top.map(([q, k, last]) => `<button class="frow" data-ysearch="${esc(q)}"><div class="main"><div class="t pii">${esc(q)}</div><div class="faint">${$t`dernière fois le ${fdm(last)}`}</div></div><div class="end num">${n(k)}×</div></button>`), 10)}</div>
        <p class="faint">${$t`Ta toute première recherche : ${P($t`« ${R.first[0]} »`)}, le ${fdm(R.first[1])}.`}</p></div>`;
    }
    // Commentaires
    if (A.comments) {
      const C = A.comments, ys = Object.keys(C.years).sort();
      h += `<div class="card" id="y-commentaires"><h2>${$t`Tes commentaires`}</h2><p class="faint">${pl(C.n, 'commentaire', 'commentaires')}${$t`${C.replies ? $t`, dont ${pl(C.replies, 'réponse', 'réponses')} à d'autres` : ''}. Toutes plateformes confondues.`}</p>
        ${ys.length ? hbars(ys.map(y => [y, C.years[y]])) : ''}
        ${C.first ? `<h3 class="sec">${$t`Le premier`}</h3>${commentRow(C.first)}` : ''}${C.longest && C.longest !== C.first ? `<h3 class="sec">${$t`Le plus long (${pl(C.longest.x.length, 'caractère', 'caractères')})`}</h3>${commentRow(C.longest)}` : ''}
        ${C.chans.length ? `<h3 class="sec">${$t`Les chaînes que tu commentes le plus`}</h3><div class="plist">${C.chans.map(([k, name, v]) => `<button class="frow" data-yent="${esc(k)}"><div class="main"><div class="t">${P(name)}</div></div><div class="end num">${n(v)}</div></button>`).join('')}</div>` : ''}
        <h3 class="sec">${$t`Les plus récents`}</h3><div class="plist">${moreList(C.recent.map(commentRow), 5)}</div></div>`;
    }
    if (A.lib) h += `<div class="card" id="y-bibli"><h2>${$t`Bibliothèque YouTube Music`}</h2><p class="faint">${$t`${pl(A.lib.n, 'titre enregistré', 'titres enregistrés')}, de ${pl(A.lib.artists, 'artiste', 'artistes')}.`}</p>${hbars(A.lib.top.map(([a, v]) => [a, v]))}</div>`;
    h += '</div>';
    main.innerHTML = h;
    fill(main);
    placeHourLabels(main);
    const box = $('#ya-m');
    if (box && b) drawBars(box, b.months, unitW(m));
    $$('#y-bibli .hl').forEach(e => e.classList.add('pii'));
  }
  const ghostRow = g => { const [c, k, cnt, last, id] = g; const inner = `<div class="main"><div class="t">${P(c)}</div><div class="faint">${cnt ? $t`${pl(cnt, 'vidéo vue', 'vidéos vues')}, la dernière le ${fdm(last)}` : $t('jamais regardée')}</div></div>`; return k ? `<button class="frow" data-yent="${esc(k)}">${inner}<div class="end">${$t`Fiche ›`}</div></button>` : `<div class="frow">${inner}<div class="end">${ext(chUrl(id, c), $t('Chaîne'))}</div></div>`; };
  const commentRow = c => `<div class="frow cmt"><div class="main"><div class="t pii">${esc(c.x)}</div><div class="faint">${c.tm ? $t`le ${fdm(c.tm)}` : $t('date inconnue')}${c.t ? ` · ${$t`sur ${P($t`« ${c.t} »`)}`}` : ''}${c.v ? ' · ' + ext(ytUrl(c.v), $t('vidéo')) : ''}</div></div></div>`;
  function playlistSheet(i) {
    const p = st.agg.pl[i];
    if (!p) return;
    const sh = sheet(U.K.own(p.name));
    if (!p.wl) sh.el.classList.add('pii-title');
    sh.body.innerHTML = `<p class="faint">${pl(p.n, 'vidéo', 'vidéos')}${$t`${p.known ? $t`, dont ${pl(p.known, 'retrouvée dans ton historique', 'retrouvées dans ton historique')}` : ''}. Les autres apparaissent par leur identifiant YouTube.`}</p>
      <div class="plist">${moreList(p.items.map(([v, tm, t, c, k]) => `<div class="frow"><div class="main"><div class="t${t ? ' pii' : ' mono'}">${esc(t || v)}</div><div class="faint">${c ? P(c) + ' · ' : ''}${tm ? $t`ajoutée le ${fdm(tm)}` : ''}</div></div><div class="end">${k ? `<button class="lnk" data-yent="${esc(k)}">${$t`Fiche`}</button> · ` : ''}${ext(ytUrl(v), $t('Voir'))}</div></div>`), 30)}</div>`;
  }
  function ghostSheet() {
    const G = st.agg.subs;
    if (!G) return;
    const sh = sheet($t('Abonnements fantômes‖yt'));
    sh.body.innerHTML = `<p class="faint">${$t`${pl(G.never, 'chaîne jamais regardée', 'chaînes jamais regardées')}, ${pl(G.old, 'plus regardée', 'plus regardées')} depuis plus d'un an, sur ${n(G.n)} abonnements.`}</p><div class="plist">${moreList(G.ghosts.map(ghostRow), 30)}</div>`;
  }

  /* ---------- Anecdotes ---------- */
  function anecdotesView() {
    const key = st.mode + '|' + (st.agg.at || 0);
    if (!st.an || st.an.key !== key) { const facts = Y.anecdotes(st.agg, st.mode); st.an = { key, facts, order: shuffle(facts.map((_, i) => i)), pos: 0 }; }
    main.innerHTML = `<div class="view" id="anec"><h1 class="ttl">${$t`Anecdotes`}</h1><p class="lede">${$t`${st.mode === 'music' ? $t('Des faits tirés de ton historique YouTube Music.') : $t('Des faits tirés de ton historique YouTube.')} Rien n'est estimé ni inventé.`}</p><section class="anec" aria-live="polite">${U.K.factHTML(st.an, FACT)}</section></div>`;
  }
  const curFact = () => U.K.factOf(st.an);
  const FACT = LG.keep(() => ({ none: $t('Pas encore assez d\'historique pour une anecdote avec ce filtre.'), src: 'data-yfsrc', share: 'data-yanec="share"', next: 'data-yanec="next"', txt: { day: $t('Voir la journée'), ent: $t('Voir la fiche'), track: $t('Voir le morceau'), obs: $t('Voir les obsessions'), ghosts: $t('Voir la liste'), search: $t('Chercher'), tab: $t('Voir le détail'), pl: $t('Voir la playlist') } }));
  function factSource() {
    const f = curFact(), s0 = f && f.src;
    if (!s0) return;
    if (s0.day) return daySheet(s0.day);
    if (s0.ent) return entSheet(s0.ent);
    if (s0.track) return itemSheet([s0.track[0], '', s0.track[1], 1].join('\u0001'));
    if (s0.ghosts) return ghostSheet();
    if (s0.search) return openSearch(s0.search);
    if (s0.pl) { const i = (st.agg.pl || []).findIndex(p => p.name === s0.pl); return playlistSheet(i); }
    if (s0.obs) return jump('obs');
    if (s0.tab) return jump(s0.tab);
  }
  function jump(sec) {
    const id = 'y-' + sec;
    const go2 = () => { const el = document.getElementById(id); if (el) el.scrollIntoView({ block: 'start' }); };
    if (S.view !== 'activite') { U.go('activite'); setTimeout(go2, 60); } else go2();
  }

  /* ---------- Recherche globale : titres regardés ou écoutés, chaînes et artistes, tes recherches, tes commentaires ---------- */
  function openSearch(q0) {
    if (!hasData()) return toast($t("Importe d'abord une archive YouTube."));
    return U.K.search({ p: 'ys', st, title: $t('Rechercher dans YouTube'), ph: $t('Titre, artiste, chaîne, recherche, commentaire'), kinds: [['all', $t('Tout')], ['0', $t('Titres')], ['1', $t('Chaînes et artistes')], ['2', $t('Recherches')], ['3', $t('Commentaires')]],
      load: () => Y.loadCorpus(S.db), idle: C => $t`${n(C.items.length)} titres, ${n(C.ents.length)} chaînes et artistes, ${n(C.queries.length)} recherches, ${n(C.comments.length)} commentaires.`, draw: found }, q0);
  }
  function found(G, C, plan) {
    let h = '';
    if (G(0).length) h += group($t('Titres regardés ou écoutés'), G(0).length, G(0).map(i => C.items[i]).sort((a, b) => b[4] - a[4]).map(it => `<button class="frow" data-yitem="${esc([it[2], it[3], it[0], it[6] ? 1 : 0].join('\u0001'))}"><div class="main"><div class="t pii">${hlText(it[0], plan)}</div><div class="faint">${it[1] ? P(it[1]) + ' · ' : ''}${$t`${it[6] ? pl(it[4], 'écoute', 'écoutes') : pl(it[4], 'fois', 'fois')} · dernière le ${fdm(it[5])}`}</div></div></button>`));
    if (G(1).length) h += group($t('Chaînes et artistes'), G(1).length, G(1).map(i => C.ents[i]).filter(k => st.agg.E[k]).sort((a, b) => st.agg.E[b][1] - st.agg.E[a][1]).map(k => { const e = st.agg.E[k]; return `<button class="frow" data-yent="${esc(k)}"><div class="main"><div class="t pii">${hlText(e[0], plan)}</div><div class="faint">${$t`${pl(e[1], 'lecture', 'lectures')} · depuis le ${fdm(e[4])}`}</div></div><div class="end">${$t`Fiche ›`}</div></button>`; }));
    if (G(2).length) h += group($t('Tes recherches'), G(2).length, G(2).map(i => C.queries[i]).sort((a, b) => b[1] - a[1]).map(q => `<div class="frow"><div class="main"><div class="t pii">${hlText(q[0], plan)}</div><div class="faint">${$t`${pl(q[1], 'fois', 'fois')} · dernière le ${fdm(q[2])}`}${q[3] ? $t(' · YouTube Music') : ''}</div></div></div>`));
    if (G(3).length) h += group($t('Tes commentaires'), G(3).length, G(3).map(i => C.comments[i]).sort((a, b) => b[1] - a[1]).map(c => `<div class="frow cmt"><div class="main"><div class="t pii">${hlText(c[0], plan)}</div><div class="faint">${c[1] ? $t`le ${fdm(c[1])}` : ''}${c[3] ? ` · ${$t`sur ${P($t`« ${c[3]} »`)}`}` : ''}${c[2] ? ' · ' + ext(ytUrl(c[2]), $t('vidéo')) : ''}</div></div></div>`));
    return h;
  }

  /* ---------- Réglages et import ---------- */
  // Réglages : ce que déplie la ligne de cette plateforme
  function settingsHTML() {
    if (!st.acc) return '';
    return U.K.imports({ acc: st.acc, a: 'y', label: 'YouTube', who: !!st.acc.name, line: i => `${$t`+${n(i.added.w)} visionnages, +${n(i.added.s)} recherches, +${n(i.added.c)} commentaires${i.html ? $t(' · historique lu en HTML') : ''}`}${i.media ? ` · ${pl(i.media, 'fichier ignoré', 'fichiers ignorés')} (${size(i.mediaSize)})` : ''}` });
  }
  function resultHTML(r) {
    const L = [];
    L.push(`${$t`Historique : ${n(r.added.w)} visionnages et écoutes ajoutés${r.known.w ? $t`, ${n(r.known.w)} déjà connus` : ''}`}${r.seen.ads ? ` ${$t`(dont ${pl(r.seen.ads, 'publicité', 'publicités')}, comptées à part)`}` : ''}`);
    if (r.seen.s || r.added.s) L.push($t`Recherches : ${n(r.added.s)} ajoutées${r.known.s ? $t`, ${n(r.known.s)} déjà connues` : ''}`);
    if (r.seen.c || r.added.c) L.push($t`Commentaires : ${n(r.added.c)} ajoutés${r.known.c ? $t`, ${n(r.known.c)} déjà connus` : ''}`);
    const T = [];
    if (r.subs != null) T.push(pl(r.subs, 'abonnement‖yt', 'abonnements‖yt'));
    if (r.pl) T.push(pl(r.pl, 'playlist', 'playlists'));
    if (r.lib != null) T.push(pl(r.lib, 'titre de bibliothèque', 'titres de bibliothèque'));
    if (T.length) L.push(T.join(', '));
    // 5.1 : historique en pages web (format par défaut de Takeout) lu, et dit clairement
    const H = r.html;
    if (H) {
      L.push($t`Historique lu dans les pages web de Google (format HTML, celui par défaut) : ${pl(H.w, 'visionnage ou écoute', 'visionnages et écoutes')}${H.s ? `, ${pl(H.s, 'recherche', 'recherches')}` : ''}. Heures à la seconde près`);
      if (H.local) L.push($t("Fuseau horaire des pages recalé sur l'heure du téléphone (heure d'été comprise), d'après tes données déjà importées"));
      else if (H.shift) { const hh = H.shift / 3600000; L.push($t`Fuseau horaire des pages recalé de ${hh > 0 ? '+' : '−'}${LG.n(Math.abs(hh), { maximumFractionDigits: 2 })} h sur tes données déjà importées`); }
      if (H.guess) L.push(pl(H.guess, 'entrée sans fuseau lisible : rangée à l\'heure du téléphone', 'entrées sans fuseau lisible : rangées à l\'heure du téléphone'));
      if (H.bad) L.push($t`${pl(H.bad, 'entrée ignorée', 'entrées ignorées')} : date écrite dans une langue que Miroir ne lit pas encore. Refais l'export en JSON pour les récupérer`);
    }
    if (r.upgraded) L.push($t`${pl(r.upgraded, 'entrée lue auparavant en HTML, précisée', 'entrées lues auparavant en HTML, précisées')} à la milliseconde par ce JSON (sans doublon)`);
    if (r.htmlDup) L.push($t('Historique présent en JSON et en HTML : seul le JSON, plus précis, a été lu'));
    if (r.noWatch && !r.added.w) L.push($t("Pas d'historique des vidéos regardées dans cette archive : dans Takeout, vérifie que « historique » est coché sous « Toutes les données YouTube incluses »"));
    if (r.media) L.push($t`${pl(r.media, 'fichier ignoré sans être ouvert', 'fichiers ignorés sans être ouverts')} (vidéos, images, pages sans données : ${size(r.mediaSize)})`);
    if (r.older) L.push($t('Archive plus ancienne que la dernière importée : rien de remplacé, seuls les éléments manquants ont été ajoutés'));
    L.push(...U.badLines(r));
    return `<div class="res">${$t`<b>YouTube et YouTube Music</b>${r.name ? ` · ${P(r.name)}` : ''} · archive du ${esc(U.fday(r.date))} · ${pl(r.parts, 'fichier', 'fichiers')} (${size(r.size)})`}<br><span class="faint">${L.map(esc).join('<br>')}</span></div>`;
  }

  /* ---------- Clics ---------- */
  async function click(t) {
    const g = sel => t.closest(sel);
    let x;
    if ((x = g('[data-yent]'))) { entSheet(x.dataset.yent); return true; }
    if ((x = g('[data-yitem]'))) { itemSheet(x.dataset.yitem); return true; }
    if ((x = g('[data-yday]'))) { daySheet(x.dataset.yday); return true; }
    if ((x = g('[data-yyear]'))) { yearSheet(x.dataset.yyear); return true; }
    if ((x = g('[data-ypl]'))) { playlistSheet(+x.dataset.ypl); return true; }
    if ((x = g('[data-ysearch]'))) { openSearch(x.dataset.ysearch); return true; }
    if ((x = g('[data-yjump]'))) { jump(x.dataset.yjump); return true; }
    if ((x = g('[data-ytab2]'))) { st.tab2 = x.dataset.ytab2; ranks(); return true; }
    if ((x = g('[data-yotd]'))) { const v = +x.dataset.yotd; st.off = v === 0 ? 0 : st.off + v; const c = $('#yotd'); if (c) c.innerHTML = otdHTML(); return true; }
    if (g('[data-yfsrc]')) { factSource(); return true; }
    if ((x = g('[data-yanec]'))) {
      if (x.dataset.yanec === 'share') { const f = curFact(); if (f) U.shareFact(Object.assign({}, f, { id: 'yt-' + f.id })); return true; }
      U.K.nextFact(st.an, FACT);
      return true;
    }
    if (g('[data-yrecalc]')) { const r = await U.runTask('aggregate', { accs: [], mods: ['youtube'] }, { phase: 'final' }); toast(r && r.error ? $t`Recalcul impossible : ${$x(r.error)}` : $t('Statistiques YouTube recalculées')); U.render(); return true; }
    if (g('[data-ywipe]')) {
      const ok = await U.dialog({ title: $t('Effacer YouTube ?'), text: $t("Historique, recherches, commentaires, abonnements et playlists YouTube sont supprimés de ce téléphone. Instagram ne bouge pas. Impossible à annuler, sauf avec une sauvegarde."), buttons: [{ label: $t('Effacer'), value: true, cls: 'danger' }, { label: $t('Annuler'), value: false }] });
      if (!ok) return true;
      const r = await U.runTask('mod', { plat: 'youtube', op: 'wipe' }, { phase: 'final', show: false });
      toast(r && r.error ? $t`Effacement impossible : ${$x(r.error)}` : $t('YouTube effacé'));
      U.go('reglages');
      return true;
    }
    return false;
  }
  main.addEventListener('input', e => { if (e.target.id === 'yrq') drawRanks(e.target.value); });

  /* ---------- Guide de démarrage : les écrans propres à Google Takeout ---------- */
  const TAKEOUT = 'https://takeout.google.com/';
  const guide = LG.keep(() => [
    { mood: 'pensif', h: $t('Demande ton archive à Google'), body: () => `<ol class="g-steps"><li>${$t`Ouvre <b>Google Takeout</b> : bouton ci-dessous (connecte-toi au compte Google de ta chaîne YouTube).`}</li>
      <li>${$t`Appuie sur <b>Tout désélectionner</b>, puis coche seulement <b>YouTube et YouTube Music</b>.`}</li>
      <li>${$t`Garde « Toutes les données YouTube incluses » : historique, abonnements, commentaires, playlists, musique. Tu peux décocher <b>vidéos</b> (tes propres vidéos mises en ligne) pour alléger.`}</li></ol>
      <a class="btn full" data-guide-takeout href="${TAKEOUT}" target="_blank" rel="noopener noreferrer">${$t`Ouvrir Google Takeout`}</a><p class="faint">${$t`Il s'ouvre dans ton navigateur, sur le site de Google. Miroir n'y a pas accès.`}</p>` },
    { mood: 'surpris', h: $t('Le meilleur réglage : JSON'), body: () => `<div class="g-choice"><div><span class="g-ok" aria-hidden="true">✓</span><b>${$t`Historique : JSON`}</b><span class="faint">${$t`dans « Formats multiples », ligne « historique » : choisis JSON. Les heures sont à la milliseconde près.`}</span></div>
      <div><span class="g-ok" aria-hidden="true">✓</span><b>${$t`HTML marche aussi`}</b><span class="faint">${$t`c'est le format par défaut de Google. Si tu l'as laissé, inutile de refaire l'export : Miroir lit aussi ces pages web (heures à la seconde près). Un JSON importé plus tard les précise, sans doublon.`}</span></div></div>
      <div class="g-choice"><div><span class="g-ok" aria-hidden="true">✓</span><b>${$t`Exporter une fois, fichier .zip`}</b><span class="faint">${$t`taille 2 Go ou 50 Go : Miroir lit les deux`}</span></div></div>
      <p>${$t`Lance l'export : Google t'envoie un e-mail quand l'archive est prête (de quelques minutes à quelques jours).`}</p>` },
    { mood: 'fier', h: $t('Importe le .zip tel quel'), body: () => `<p>${$t`Télécharge le fichier <b>.zip</b> sur ton téléphone et importe-le ici <b>sans le décompresser</b>, même s'il pèse plusieurs gigaoctets : Miroir ne lit que l'historique et les tableaux utiles, jamais les vidéos ni les images. S'il y a plusieurs parties (-001, -002…), sélectionne-les toutes d'un coup.`}</p>
      <p class="faint">${$t`Tu peux aussi n'importer que`} <span class="mono">${$t`watch-history.json`}</span> ${$t`(ou`} <span class="mono">${$t`watch-history.html`}</span>${$t`), l'historique des vidéos regardées. Réimporter plus tard n'ajoute que les nouveautés.`}</p>
      ${S.installEvt ? `<button class="btn" data-guide-install>${$t`Installer Miroir`}</button>` : ''}` },
  ]);

  /* Résumé à partager (cards.js) : des nombres, des dates et des libellés fixes, jamais un nom ni un texte venu de l'archive. tiles : [nombre, au
   * singulier, au pluriel] */
  function resume() {
    const A = st.agg, b = A.B.all;
    return { n: b.n, label: word(b.n, 'visionnage ou écoute', 'visionnages et écoutes'), per: $t`du ${fdm(b.first)} au ${fdm(b.last)}`, months: b.months, hours: b.hours,
      tiles: [[A.B.video.n, $k('vidéo regardée'), $k('vidéos regardées')], [A.B.music.n, $k('écoute musicale'), $k('écoutes musicales')], [Object.keys(b.days || {}).length, $k('jour avec une lecture'), $k('jours avec une lecture')], [b.streak ? b.streak.n : 0, $k('jour de suite, mon record'), $k('jours de suite, mon record')], [A.search ? A.search.n : 0, $k('recherche'), $k('recherches')]] };
  }

  return { id: 'youtube', label: 'YouTube & YouTube Music', nav, sens, resume, me: () => [st.acc.name], get switchLabel() { return $t('Vidéo ou musique'); }, load, hasData, summary, switchOpts, setFilter, view, click, openSearch, settingsHTML, resultHTML, guide, entSheet, daySheet, cardRows: year => (hasData() ? Y.cardRows(st.agg, year) : []) };
}
youtubeUI.VERSION = '5.7.0';
if (typeof self !== 'undefined') (self.MIROIR_UI = self.MIROIR_UI || {}).youtube = youtubeUI;
