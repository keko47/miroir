/* Miroir 5.1 — module YouTube & YouTube Music (interface).
 * Créé au lancement par app.js avec la boîte à outils commune (U) et les fonctions du moteur YouTube (Y).
 * 4 onglets : Accueil, Chaînes & Artistes, Activité, Anecdotes ; filtre rapide en haut : Les deux / Vidéo / Musique.
 * Tout ce qui nomme une chaîne, un artiste, un titre, une recherche ou un commentaire porte la classe pii :
 * le mode discret le floute, les chiffres et graphiques restent lisibles. */
function youtubeUI(U, Y) {
  'use strict';
  const { S, E, $, $$, esc, n, pl, fd, fdt, size, DAYF, MF, ICON, main, sheet, toast, applyWidths, drawBars, heatHTML, placeHourLabels, moreList } = U;
  const st = (S.P.youtube = { acc: null, agg: null, mode: 'all', tab2: '', off: 0, an: null, corpus: null, vocab: null, kind: 'all' });
  const MODES = [['all', 'Les deux'], ['video', 'Vidéo'], ['music', 'Musique']];
  const NOTE_IC = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/></svg>';
  const B = () => (st.agg && st.agg.B && st.agg.B[st.mode]) || null;
  const nfx = x => n(Math.round(x || 0));
  const fdm = tm => (tm ? fd(tm / 1000) : 'date inconnue');
  const fdtm = tm => (tm ? fdt(tm / 1000) : 'date inconnue');
  const HM = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' });
  const DMF = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long' });
  const dayTitle = dk => { const t = DAYF.format(new Date(dk + 'T12:00:00')); return t.charAt(0).toUpperCase() + t.slice(1); };
  const P = s => `<span class="pii">${esc(s)}</span>`;
  const unit = (m, k) => (m === 'music' ? pl(k, 'écoute', 'écoutes') : m === 'video' ? pl(k, 'vidéo', 'vidéos') : pl(k, 'lecture', 'lectures'));
  const unitW = m => (m === 'music' ? 'écoutes' : m === 'video' ? 'vidéos' : 'vidéos et morceaux');
  const ytUrl = (v, m) => (v ? (m ? 'https://music.youtube.com/watch?v=' : 'https://www.youtube.com/watch?v=') + encodeURIComponent(v) : '');
  const chUrl = (cu, name) => (cu ? 'https://www.youtube.com/channel/' + encodeURIComponent(cu) : 'https://www.youtube.com/results?search_query=' + encodeURIComponent(name || ''));
  const ext = (href, label) => `<a class="ext" href="${esc(href)}" target="_blank" rel="noopener noreferrer">${esc(label || 'Ouvrir sur YouTube')} ↗</a>`;
  // Hauteurs des colonnes posées en JavaScript (la politique de sécurité interdit les attributs style dans le HTML)
  const applyHeights = root => { $$('[data-hh]', root).forEach(e => { e.style.height = Math.max(0, Math.min(100, +e.dataset.hh)) + '%'; }); };
  const fill = root => { applyWidths(root); applyHeights(root); };

  /* ---------- Données ---------- */
  async function load() {
    const r = await Y.load(S.db);
    st.acc = r ? r.acc : null; st.agg = r ? r.agg : null;
    st.mode = MODES.some(m => m[0] === S.ui.ytm) ? S.ui.ytm : 'all';
    st.an = null; st.corpus = null; st.vocab = null;
  }
  const hasData = () => !!(st.acc && st.agg);
  function summary() {
    if (!hasData()) return 'Pas encore importé';
    const A = st.agg.B.all;
    return A.n ? `${pl(A.n, 'visionnage ou écoute', 'visionnages et écoutes')} · du ${fdm(A.first)} au ${fdm(A.last)}` : 'Abonnements et playlists, sans historique';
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
  const nav = { accueil: ['Accueil'], relations: ['Chaînes & Artistes', NOTE_IC], activite: ['Activité'], anecdotes: ['Anecdotes'] };

  function emptyHTML() {
    return `<div class="view empty"><p>Rien à refléter ici pour l'instant : pas encore de données YouTube ni YouTube Music.</p><p><button class="btn pri" data-act="pick">${ICON.upload}Importer mon archive Google</button></p></div>`;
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
    if (m !== 'video' && M.ents[1]) L.push(['ecrase', { n: M.ents[0][2], next: M.ents[1][2], tot: M.n, sujet: 'Ton artiste n° 1', quoi: 'écoutes', suivant: 'le suivant' }]);
    if (m !== 'music' && V.ents[1]) L.push(['ecrase', { n: V.ents[0][2], next: V.ents[1][2], tot: V.n, sujet: 'Ta chaîne n° 1', quoi: 'vidéos', suivant: 'la suivante' }]);
    if (m !== 'video' && M.items[0]) L.push(['boucle', { n: M.items[0][5] }]);
    if (b.streak) L.push(['serie', { n: b.streak.n }]);
    if (m !== 'music' && wl) L.push(['plustard', { n: wl.n }]);
    return L;
  }
  function home() {
    const A = st.agg, b = B(), m = st.mode;
    let h = '<div class="view yt">' + U.backupReminder();
    if (!b || !b.n) {
      h += `<div class="hero"><div class="who"><span class="badge acc">YouTube</span></div>${U.bigNum(0)}<div class="sub">${m === 'music' ? 'écoute' : m === 'video' ? 'vidéo' : 'visionnage'} dans l'historique importé${m !== 'all' ? ' avec ce filtre' : ''}</div></div>
        <p class="muted">${A.B.all.n ? 'Change de filtre en haut pour voir le reste.' : "Ton archive ne contenait pas d'historique des vidéos regardées (watch-history.json). Les abonnements, playlists et commentaires sont dans Activité."}</p></div>`;
      main.innerHTML = h;
      return;
    }
    const who = A.profile && A.profile.name ? P(A.profile.name) : '';
    h += `<div class="hero"><div class="who"><span class="badge acc">${m === 'music' ? 'YouTube Music' : m === 'video' ? 'YouTube' : 'YouTube et YouTube Music'}</span>${who}</div>
      ${U.bigNum(b.n)}<div class="sub">${m === 'music' ? (b.n > 1 ? 'écoutes' : 'écoute') : m === 'video' ? (b.n > 1 ? 'vidéos regardées' : 'vidéo regardée') : 'visionnages et écoutes'} · du ${fdm(b.first)} au ${fdm(b.last)}</div></div>`;
    // Chiffres clés : chaîne n° 1, artiste n° 1, morceau n° 1 (selon le filtre)
    const V = A.B.video, M = A.B.music, tiles = [];
    const ch = V.ents[0], ar = M.ents[0], tr = M.items[0], vi = V.items[0];
    if (m !== 'music' && ch) tiles.push(`<button class="tile" data-yent="${esc(ch[0])}"><span class="l">Chaîne n° 1</span><span class="v vt">${P(ch[1])}</span><span class="d">${unit('video', ch[2])}</span></button>`);
    if (m !== 'video' && ar) tiles.push(`<button class="tile" data-yent="${esc(ar[0])}"><span class="l">Artiste n° 1</span><span class="v vt">${P(ar[1])}</span><span class="d">${unit('music', ar[2])}</span></button>`);
    if (m !== 'video' && tr) tiles.push(`<button class="tile" data-yitem="${esc(itemRef(tr))}"><span class="l">Morceau n° 1</span><span class="v vt">${P(tr[0])}</span><span class="d">${tr[1] ? P(tr[1]) + ' · ' : ''}${unit('music', tr[5])}</span></button>`);
    if (m === 'video' && vi) tiles.push(`<button class="tile" data-yitem="${esc(itemRef(vi))}"><span class="l">Vidéo la plus revue</span><span class="v vt">${P(vi[0])}</span><span class="d">${vi[1] ? P(vi[1]) + ' · ' : ''}${pl(vi[5], 'fois', 'fois')}</span></button>`);
    if (m === 'all') tiles.push(`<button class="tile" data-yjump="annees"><span class="l">Vidéo / Musique</span><span class="v">${n(V.n)} <span class="faint">/ ${n(M.n)}</span></span><span class="d">${Math.round((100 * M.n) / Math.max(1, A.B.all.n))} % de musique</span></button>`);
    if (tiles.length % 2) tiles.push(`<button class="tile" data-yjump="annees"><span class="l">Jours avec au moins une lecture</span><span class="v">${n(Object.keys(b.days).length)}</span><span class="d">${b.streak ? `record : ${pl(b.streak.n, 'jour', 'jours')} de suite` : ''}</span></button>`);
    h += `<div class="row2">${tiles.join('')}</div>`;
    h += U.homeQuip(quips(b));
    // Résumé par année
    const ys = b.yearsSum.slice().reverse(), max = Math.max(1, ...ys.map(y => y.n));
    h += `<div class="card"><h2>Année par année</h2><p class="faint">${unitW(m).replace(/^./, c => c.toUpperCase())} par année et ton n° 1 de chacune. Appuie sur une année pour son détail.</p><div class="ylist">${ys.map(y => `<button class="yrow" data-yyear="${y.y}"><span class="yy">${y.y}</span><div class="main"><div class="ybar"><i data-w="${(100 * y.n) / max}"></i></div><div class="s">${y.ent ? `n° 1 : ${P(y.ent[1])} (${n(y.ent[2])})` : ''}${y.item && y.item[0] ? ` · ${P('« ' + y.item[0] + ' »')}` : ''}</div></div><span class="end num">${n(y.n)}</span></button>`).join('')}</div></div>`;
    h += U.yearTile();
    // Ce jour-là
    h += `<div class="card" id="yotd">${otdHTML()}</div>`;
    const notes = [];
    if (b.gone) notes.push(`${pl(b.gone, 'vidéo supprimée ou indisponible', 'vidéos supprimées ou indisponibles')} comptée${b.gone > 1 ? 's' : ''} dans le total, jamais dans les classements`);
    if (m !== 'music' && A.ads && A.ads.n) notes.push(`${pl(A.ads.n, 'publicité vue', 'publicités vues')} écartée${A.ads.n > 1 ? 's' : ''} de tout (comptée${A.ads.n > 1 ? 's' : ''} à part)`);
    if (notes.length) h += `<p class="faint foot">${esc(notes.join(' · '))}. Heures et jours : ceux du téléphone.</p>`;
    h += '</div>';
    main.innerHTML = h;
    fill(main);
  }
  // Référence d'un titre (morceau ou vidéo) pour l'ouvrir : clé de chaîne | identifiant vidéo | titre | musique
  const itemRef = it => [it[2] || '', it[3] || '', it[0] || '', it[4] ? 1 : 0].join('\u0001');
  const parseRef = s => { const [k, v, t, m] = String(s).split('\u0001'); return { k, v, t, m: +m }; };

  /* ---------- Ce jour-là ---------- */
  function otdDay() { const t = new Date(); return new Date(t.getFullYear(), t.getMonth(), t.getDate() + st.off, 12); }
  function otdHTML() {
    const day = otdDay(), items = Y.otdItems(st.agg, st.mode), G = E.onThisDay(items, day), lab = DMF.format(day);
    let nk = 0;
    if (!G.length) {
      const md = new Set(items.map(it => { const d = new Date(it.ts * 1000); return d.getMonth() + '-' + d.getDate() + '-' + d.getFullYear(); }));
      for (let k = 1; k <= 366 && !nk; k++) { const d = new Date(day.getFullYear(), day.getMonth(), day.getDate() + k, 12); for (let y = d.getFullYear() - 1; y >= d.getFullYear() - 30; y--) if (md.has(d.getMonth() + '-' + d.getDate() + '-' + y)) { nk = k; break; } }
    }
    const nav2 = `<div class="daynav"><button class="icon-btn" data-yotd="-1" aria-label="Jour précédent">‹</button><b>Le ${esc(lab)}</b><button class="icon-btn" data-yotd="1" aria-label="Jour suivant">›</button></div>`;
    const body = G.length ? G.map(g => {
      const rows = [];
      for (const it of g.list.filter(i => i.k === 'day')) {
        rows.push(`<button class="frow" data-yday="${esc(it.dk)}"><div class="main"><div class="t">${unit(st.mode, it.n)}${st.mode === 'all' && it.nm ? ` <span class="faint">dont ${pl(it.nm, 'morceau', 'morceaux')}</span>` : ''}</div><div class="faint">${it.t ? `surtout ${P('« ' + it.t + ' »')}${it.c ? ' · ' + P(it.c) : ''}${it.tn > 1 ? ` (${n(it.tn)} fois)` : ''}` : ''}</div></div><div class="end">Voir la journée ›</div></button>`);
      }
      for (const it of g.list.filter(i => i.k === 'decouverte')) rows.push(`<button class="frow" data-yent="${esc(it.key)}"><div class="main"><div class="t">Première lecture de ${P(it.name)}</div><div class="faint">${unit(st.mode, it.n)} depuis</div></div><div class="end">Fiche ›</div></button>`);
      return `<div class="otd-y"><div class="oy">${g.year}<span>il y a ${g.ago > 1 ? n(g.ago) + ' ans' : 'un an'}</span></div><div class="plist">${rows.join('')}</div></div>`;
    }).join('') : `<p class="faint otd-empty">Rien un ${esc(lab)}, les années précédentes. Journée calme, ou absente de l'archive.</p>${nk ? `<button class="btn sm" data-yotd="${nk}">Aller au ${esc(DMF.format(new Date(day.getFullYear(), day.getMonth(), day.getDate() + nk, 12)))}</button>` : ''}`;
    return `<h2>Ce jour-là</h2><p class="faint">Ce que tu regardais ou écoutais à cette date exacte, les années précédentes (heure du téléphone).</p>${nav2}${st.off ? '<button class="btn sm" data-yotd="0">Revenir à aujourd\'hui</button>' : ''}${body}`;
  }

  /* ---------- Chaînes & Artistes ---------- */
  const LISTS = { artists: ['Artistes', 'music', 'ents'], tracks: ['Morceaux', 'music', 'items'], channels: ['Chaînes', 'video', 'ents'], videos: ['Vidéos', 'video', 'items'] };
  const listsFor = m => (m === 'music' ? ['artists', 'tracks'] : m === 'video' ? ['channels', 'videos'] : ['artists', 'tracks', 'channels']);
  function ranks() {
    const ok = listsFor(st.mode);
    if (!ok.includes(st.tab2)) st.tab2 = ok[0];
    const [title, src, kind] = LISTS[st.tab2], b = st.agg.B[src];
    const rows = kind === 'ents' ? b.ents : b.items;
    main.innerHTML = `<div class="view yt"><h1 class="ttl">Chaînes & Artistes</h1><p class="lede">${st.mode === 'music' ? 'Tes artistes et tes morceaux, d\'après YouTube Music et les clips écoutés.' : st.mode === 'video' ? 'Les chaînes que tu regardes le plus, et les vidéos que tu as revues.' : 'Tes artistes et morceaux (musique), et tes chaînes (vidéo).'} Vidéos supprimées et publicités écartées.</p>
      <div class="chips" role="tablist">${ok.map(k => `<button class="chip${st.tab2 === k ? ' on' : ''}" data-ytab2="${k}" role="tab" aria-selected="${st.tab2 === k}">${LISTS[k][0]} <b>${n(LISTS[k][2] === 'ents' ? st.agg.B[LISTS[k][1]].nEnts : st.agg.B[LISTS[k][1]].nItems)}</b></button>`).join('')}</div>
      <label class="search">${ICON.search}<input type="search" id="yrq" placeholder="Filtrer ${esc(title.toLowerCase())}" autocomplete="off" autocapitalize="off" spellcheck="false"></label>
      <div class="plist ranks" id="yranks"></div>${rows.length >= 300 ? '<p class="faint foot">Les 300 premiers ; la recherche (loupe en haut) trouve tous les autres.</p>' : ''}</div>`;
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
        rows.push(`<button class="prow rk" data-yent="${esc(k)}"><span class="rkn num">${i + 1}</span><div class="main"><div class="t">${P(name)}</div><div class="s">${unit(src, cnt)} · depuis le ${fdm(first)}</div><div class="bar-track"><i data-w="${(100 * cnt) / max}"></i></div></div></button>`);
      } else {
        const [t, c, , , , cnt, first] = r;
        if (nq && !E.normText(t + ' ' + c).includes(nq)) return;
        rows.push(`<button class="prow rk" data-yitem="${esc(itemRef(r))}"><span class="rkn num">${i + 1}</span><div class="main"><div class="t">${P(t || 'Sans titre')}</div><div class="s">${c ? P(c) + ' · ' : ''}${src === 'music' ? pl(cnt, 'écoute', 'écoutes') : pl(cnt, 'fois', 'fois')} · depuis le ${fdm(first)}</div><div class="bar-track"><i data-w="${(100 * cnt) / max}"></i></div></div></button>`);
      }
    });
    box.innerHTML = moreList(rows, 25) || '<p class="empty">Rien ici.</p>';
    applyWidths(box);
  }

  /* ---------- Fiches : chaîne ou artiste, titre ---------- */
  function hbars(entries, unitTxt, attr) {
    const max = Math.max(1, ...entries.map(e => e[1]));
    return `<div class="hbars">${entries.map(([l, v, extra]) => `<${attr ? 'button' : 'div'} class="hb"${attr && extra ? ` ${attr}="${esc(extra)}"` : ''}><span class="hl">${esc(l)}</span><span class="ht"><i data-w="${(100 * v) / max}"></i></span><span class="hv num">${n(v)}</span></${attr ? 'button' : 'div'}>`).join('')}</div>`;
  }
  function hoursHTML(hours, label) {
    const max = Math.max(1, ...hours), tot = hours.reduce((a, b) => a + b, 0);
    let bi = 0;
    hours.forEach((v, i) => { if (v > hours[bi]) bi = i; });
    const night = hours.slice(0, 5).reduce((a, b) => a + b, 0);
    return `<div class="hours" role="img" aria-label="${esc(label || 'Répartition sur 24 heures')}">${hours.map((v, h) => `<span class="hc${h < 6 || h >= 22 ? ' nt' : ''}${h === bi ? ' pk' : ''}" title="${h} h : ${v}"><i data-hh="${(100 * v) / max}"></i></span>`).join('')}</div>
      <div class="hours-ax"><span>0 h</span><span>6 h</span><span>12 h</span><span>18 h</span><span>23 h</span></div>
      ${tot ? `<p class="faint">Pic vers ${bi} h. ${Math.round((100 * night) / tot)} % entre minuit et 5 h${Math.round((100 * night) / tot) >= 15 ? ' : un vrai oiseau de nuit' : ''}.</p>` : ''}`;
  }
  async function entSheet(k) {
    const e = st.agg.E[k];
    const sh = sheet(e ? e[0] : 'Chaîne');
    sh.el.classList.add('pii-title');
    sh.body.innerHTML = '<p class="hint">Lecture…</p>';
    const D = Y.entDetail(await Y.entRecords(S.db, k));
    if (!D) { sh.body.innerHTML = '<p class="empty">Aucune lecture retrouvée.</p>'; return; }
    const name = e ? e[0] : k, cu = e ? e[6] : '';
    const ys = Object.entries(D.years).sort((a, b) => a[0] - b[0]);
    const top = D.top.map(it => `<button class="frow" data-yitem="${esc([k, it.v, it.t, it.m ? 1 : 0].join('\u0001'))}"><div class="main"><div class="t pii">${esc(it.t || 'Sans titre')}</div><div class="faint">${it.m ? 'musique' : 'vidéo'} · depuis le ${fdm(it.first)}</div></div><div class="end num">${n(it.n)}</div></button>`);
    sh.body.innerHTML = `<div class="ent-head"><span class="pav big">${D.nm >= D.nv ? NOTE_IC : ytIcon}</span><div><div class="n pii">${esc(name)}</div><div class="u">${D.nm && D.nv ? `${pl(D.nm, 'écoute', 'écoutes')} · ${pl(D.nv, 'vidéo', 'vidéos')}` : D.nm ? 'Artiste (musique)' : 'Chaîne (vidéo)'}</div></div></div>
      <div class="kv"><div><b>${n(D.n)}</b><span>lectures au total</span></div><div><b>${n(D.nTitles)}</b><span>titres différents</span></div><div><b>${n(D.days)}</b><span>jours d'écoute</span></div></div>
      <h3 class="sec">Découverte</h3><button class="frow" data-yday="${esc(Y.dkOf(D.first.tm))}"><div class="main"><div class="t">Le ${esc(DAYF.format(new Date(D.first.tm)))} à ${HM.format(new Date(D.first.tm))}</div><div class="faint">Première lecture : ${P('« ' + (D.first.t || 'vidéo indisponible') + ' »')}</div></div><div class="end">Journée ›</div></button>
      <p class="faint">Dernière lecture le ${fdm(D.last.tm)}.</p>
      <h3 class="sec">Pics d'écoute</h3><div class="plist">
        ${D.bestDay ? `<button class="frow" data-yday="${esc(D.bestDay.dk)}"><div class="main"><div class="t">Meilleure journée : ${esc(dayTitle(D.bestDay.dk).toLowerCase())}</div><div class="faint">${pl(D.bestDay.n, 'lecture', 'lectures')} ce jour-là</div></div><div class="end">Voir ›</div></button>` : ''}
        ${D.bestWeek && D.bestWeek.n > 1 ? `<div class="frow"><div class="main"><div class="t">Semaine la plus chargée</div><div class="faint">${pl(D.bestWeek.n, 'lecture', 'lectures')} du ${fdm(D.bestWeek.from)} au ${fdm(D.bestWeek.to)}</div></div></div>` : ''}
        ${D.peaks.length ? `<div class="frow"><div class="main"><div class="t">Meilleurs mois</div><div class="faint">${D.peaks.map(([k2, v]) => `${esc(MF.format(new Date(k2 + '-15T12:00:00')))} (${n(v)})`).join(' · ')}</div></div></div>` : ''}
        ${D.streak && D.streak.n > 1 ? `<div class="frow"><div class="main"><div class="t">${pl(D.streak.n, 'jour', 'jours')} de suite</div><div class="faint">du ${fd(new Date(D.streak.from + 'T12:00:00') / 1000)} au ${fd(new Date(D.streak.to + 'T12:00:00') / 1000)}</div></div></div>` : ''}
      </div>
      <h3 class="sec">Année par année</h3>${hbars(ys.map(([y, v]) => [y, v]))}
      <h3 class="sec">Mois par mois</h3><div class="chart" id="ent-m"></div>
      <h3 class="sec">À quelle heure</h3>${hoursHTML(D.hours)}
      <h3 class="sec">${D.nm >= D.nv ? 'Ses titres que tu écoutes le plus' : 'Ses vidéos que tu as le plus regardées'}</h3><div class="plist">${moreList(top, 10)}</div>
      <div class="actions">${ext(chUrl(cu, name), 'Ouvrir la chaîne sur YouTube')}</div>`;
    fill(sh.body);
    drawBars($('#ent-m', sh.body), D.months, 'lectures');
  }
  const ytIcon = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><rect x="2.5" y="5.5" width="19" height="13" rx="4"/><path d="M10 9.2v5.6l4.8-2.8z" fill="currentColor"/></svg>';
  // Titre (morceau ou vidéo) : ses lectures, retrouvées dans celles de sa chaîne
  async function itemSheet(ref) {
    const r = parseRef(ref);
    const sh = sheet(r.t || 'Titre');
    sh.el.classList.add('pii-title');
    sh.body.innerHTML = '<p class="hint">Lecture…</p>';
    const nt = E.normText(r.t);
    const recs = (r.k ? await Y.entRecords(S.db, r.k) : []).filter(x => !x.g && !x.ad && ((r.v && x.v === r.v) || (nt && E.normText(x.t) === nt && (!r.v || r.m))));
    const D = Y.entDetail(recs);
    if (!D) { sh.body.innerHTML = '<p class="empty">Aucune lecture retrouvée.</p>'; return; }
    const e = st.agg.E[r.k];
    const ys = Object.entries(D.years).sort((a, b) => a[0] - b[0]);
    sh.body.innerHTML = `<div class="ent-head"><span class="pav big">${r.m ? NOTE_IC : ytIcon}</span><div><div class="n pii">${esc(r.t || 'Sans titre')}</div>${e ? `<button class="u lnk" data-yent="${esc(r.k)}"><span class="pii">${esc(e[0])}</span> ›</button>` : ''}</div></div>
      <div class="kv"><div><b>${n(D.n)}</b><span>${r.m ? 'écoutes' : 'lectures'}</span></div><div><b>${n(D.days)}</b><span>jours différents</span></div><div><b>${D.bestDay ? n(D.bestDay.n) : 0}</b><span>record en un jour</span></div></div>
      <div class="plist"><button class="frow" data-yday="${esc(Y.dkOf(D.first.tm))}"><div class="main"><div class="t">Première ${r.m ? 'écoute' : 'lecture'}</div><div class="faint">le ${esc(DAYF.format(new Date(D.first.tm)))} à ${HM.format(new Date(D.first.tm))}</div></div><div class="end">Journée ›</div></button>
      ${D.bestDay && D.bestDay.n > 1 ? `<button class="frow" data-yday="${esc(D.bestDay.dk)}"><div class="main"><div class="t">Meilleure journée</div><div class="faint">${pl(D.bestDay.n, 'fois', 'fois')}, ${esc(dayTitle(D.bestDay.dk).toLowerCase())}</div></div><div class="end">Voir ›</div></button>` : ''}
      <div class="frow"><div class="main"><div class="t">Dernière ${r.m ? 'écoute' : 'lecture'}</div><div class="faint">le ${fdtm(D.last.tm)}</div></div></div></div>
      <h3 class="sec">Année par année</h3>${hbars(ys.map(([y, v]) => [y, v]))}
      <h3 class="sec">Mois par mois</h3><div class="chart" id="it-m"></div>
      <div class="actions">${r.v ? ext(ytUrl(r.v, r.m), r.m ? 'Écouter sur YouTube Music' : 'Voir sur YouTube') : ''}</div>`;
    fill(sh.body);
    drawBars($('#it-m', sh.body), D.months, r.m ? 'écoutes' : 'lectures');
  }
  // Journée exacte : tout ce qui a été regardé ou écouté ce jour-là, dans l'ordre, à l'heure du téléphone
  async function daySheet(dk) {
    const sh = sheet(dayTitle(dk));
    sh.el.classList.add('day-sheet');
    sh.body.innerHTML = '<p class="hint">Lecture de la journée…</p>';
    const all = (await Y.dayRecords(S.db, dk)).sort((a, b) => a.tm - b.tm);
    const keep = r => !r.ad && (st.mode === 'all' || (st.mode === 'music') === !!r.m);
    const list = all.filter(keep), hidden = all.filter(r => !r.ad).length - list.length, ads = all.filter(r => r.ad).length;
    const rows = list.map(r => {
      const label = r.g ? 'Vidéo supprimée ou indisponible' : r.t || 'Sans titre';
      const attr = r.g ? '' : r.k || r.v ? ` data-yitem="${esc([r.k || '', r.v || '', r.t || '', r.m ? 1 : 0].join('\u0001'))}"` : '';
      return `<${attr ? 'button' : 'div'} class="frow drow"${attr}><span class="when num">${HM.format(new Date(r.tm))}</span><div class="main"><div class="t${r.g ? ' faint' : ' pii'}">${esc(label)}</div><div class="faint">${r.c ? P(r.c) + ' · ' : ''}${r.m ? 'musique' : 'vidéo'}</div></div></${attr ? 'button' : 'div'}>`;
    });
    sh.body.innerHTML = `<p class="faint">${list.length ? unit(st.mode, list.length) + ' ce jour-là' : 'Rien ce jour-là'}${hidden ? `, et ${pl(hidden, 'autre masquée', 'autres masquées')} par le filtre « ${esc(MODES.find(x => x[0] === st.mode)[1])} »` : ''}${ads ? ` · ${pl(ads, 'publicité', 'publicités')} écartée${ads > 1 ? 's' : ''}` : ''}. Heure du téléphone.</p><div class="plist">${moreList(rows, 60)}</div>`;
  }
  // Une année : ses n° 1, ses mois (lecture des seules lectures de l'année)
  async function yearSheet(y) {
    const sh = sheet('Ton année ' + y);
    sh.body.innerHTML = '<p class="hint">Lecture de l\'année…</p>';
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
    sh.body.innerHTML = `<div class="kv"><div><b>${n(recs.length)}</b><span>${unitW(st.mode)}</span></div><div><b>${n(ents.size)}</b><span>${st.mode === 'music' ? 'artistes' : st.mode === 'video' ? 'chaînes' : 'chaînes et artistes'}</span></div><div><b>${n(items.size)}</b><span>titres différents</span></div></div>
      <h3 class="sec">Mois par mois</h3><div class="chart" id="yy-m"></div>
      <h3 class="sec">Tes n° 1 de ${esc(y)}</h3><div class="plist">${moreList(te.map(([k, [c, v]], i) => `<button class="prow rk" data-yent="${esc(k)}"><span class="rkn num">${i + 1}</span><div class="main"><div class="t">${P(c)}</div></div><span class="end num">${n(v)}</span></button>`), 10)}</div>
      <h3 class="sec">Titres de ${esc(y)}</h3><div class="plist">${moreList(ti.map((it, i) => `<button class="prow rk" data-yitem="${esc(itemRef(it))}"><span class="rkn num">${i + 1}</span><div class="main"><div class="t">${P(it[0] || 'Sans titre')}</div><div class="s">${it[1] ? P(it[1]) : ''}</div></div><span class="end num">${n(it[5])}</span></button>`), 10)}</div>`;
    drawBars($('#yy-m', sh.body), months, unitW(st.mode));
  }

  /* ---------- Activité ---------- */
  const SECS = [['annees', 'Années'], ['horloge', 'Horloge'], ['obs', 'Obsessions'], ['fantomes', 'Abonnements'], ['playlists', 'Playlists'], ['recherches', 'Recherches'], ['commentaires', 'Commentaires']];
  function activity() {
    const A = st.agg, b = B(), m = st.mode;
    let h = `<div class="view yt"><h1 class="ttl">Activité</h1><p class="lede">${m === 'music' ? 'Tes écoutes' : m === 'video' ? 'Tes vidéos' : 'Tes vidéos et tes écoutes'} au fil des années et des heures, tes boucles, tes abonnements, tes playlists, recherches et commentaires.</p>
      <div class="chips jump">${SECS.map(([k, l]) => `<button class="chip" data-yjump="${k}">${l}</button>`).join('')}</div>`;
    // Années et mois
    if (b && b.n) {
      const ys = Object.keys(b.years).sort();
      const V = A.B.video.years, M = A.B.music.years, max = Math.max(1, ...ys.map(y => b.years[y]));
      h += `<div class="card" id="y-annees"><h2>Année par année</h2><p class="faint">${m === 'all' ? 'Vidéos (violet) et musique (vert) chaque année.' : unitW(m).replace(/^./, c => c.toUpperCase()) + ' chaque année.'}</p>
        <div class="hbars">${ys.map(y => `<button class="hb" data-yyear="${y}"><span class="hl">${y}</span><span class="ht">${m === 'all' ? `<i data-w="${(100 * (V[y] || 0)) / max}"></i><i class="mu" data-w="${(100 * (M[y] || 0)) / max}"></i>` : `<i data-w="${(100 * b.years[y]) / max}"></i>`}</span><span class="hv num">${n(b.years[y])}</span></button>`).join('')}</div>
        ${m === 'all' ? '<div class="legend"><span class="lv">Vidéo</span><span class="lm">Musique</span></div>' : ''}
        <h3 class="sec">Mois par mois</h3><div class="chart" id="ya-m"></div>
        ${b.bestMonth ? `<p class="faint">Mois le plus chargé : ${esc(MF.format(new Date(b.bestMonth.ym + '-15T12:00:00')))} (${n(b.bestMonth.n)}). ${b.bestDay ? `Journée record : <button class="lnk" data-yday="${esc(b.bestDay.dk)}">${esc(dayTitle(b.bestDay.dk).toLowerCase())} (${n(b.bestDay.n)})</button>.` : ''}</p>` : ''}</div>`;
      // Horloge
      const wd = b.wdays, maxW = Math.max(1, ...wd);
      h += `<div class="card" id="y-horloge"><h2>Ton horloge</h2><p class="faint">Sur 24 heures (heure du téléphone) : tes habitudes de jour et de nuit.</p>${hoursHTML(b.hours)}
        <h3 class="sec">Jours de la semaine</h3>${hbars(U.DAYS.map((d, i) => [d, wd[i]]))}
        ${wd.some(Boolean) ? `<p class="faint">Ton jour : le ${esc(U.DAYS[wd.indexOf(maxW)].toLowerCase())}.</p>` : ''}
        <h3 class="sec">Jour × heure</h3>${heatHTML(b.heat, 'yheat', unitW(m))}</div>`;
      // Obsessions
      const ob = b.obs || [];
      h += `<div class="card" id="y-obs"><h2>Phases d'obsession</h2><p class="faint">Un même morceau lancé au moins 10 fois en 7 jours, ou une même chaîne au moins 15 fois : la semaine la plus intense de chacun.</p>
        ${ob.length ? `<div class="plist">${moreList(ob.map(o => `<button class="frow" ${o.kind === 'morceau' ? `data-yitem="${esc([o.k, '', o.t, 1].join('\u0001'))}"` : `data-yent="${esc(o.k)}"`}><div class="main"><div class="t">${o.kind === 'morceau' ? P('« ' + o.t + ' »') : P(o.c)}</div><div class="faint">${o.kind === 'morceau' && o.c ? P(o.c) + ' · ' : ''}du ${fdm(o.from)} au ${fdm(o.to)} · ${Math.round(100 * o.share)} % de ${o.kind === 'morceau' ? 'tes écoutes' : 'tes vidéos'} ces jours-là</div></div><div class="end num">${n(o.n)}×</div></button>`), 5)}</div>` : '<p class="muted">Aucune boucle aussi intense dans ton historique.</p>'}</div>`;
    } else h += `<div class="card"><p class="muted">Pas d'historique ${m === 'music' ? "d'écoute" : m === 'video' ? 'de vidéos' : ''} avec ce filtre.</p></div>`;
    // Abonnements fantômes
    if (A.subs) {
      const G = A.subs;
      h += `<div class="card" id="y-fantomes"><h2>Abonnements fantômes</h2><p class="faint">Chaînes de tes ${n(G.n)} abonnements jamais regardées, ou plus regardées depuis plus d'un an (par rapport à ta dernière vidéo importée). Ton historique ne remonte qu'à son activation.</p>
        <div class="kv"><div><b>${n(G.never)}</b><span>jamais regardées</span></div><div><b>${n(G.old)}</b><span>plus depuis un an</span></div><div><b>${n(G.watched)}</b><span>regardées au moins une fois</span></div></div>
        <div class="plist">${moreList(G.ghosts.map(g => ghostRow(g)), 8)}</div></div>`;
    }
    // Playlists
    if (A.pl && A.pl.length) {
      h += `<div class="card" id="y-playlists"><h2>Playlists</h2><p class="faint">Tes playlists et « À regarder plus tard ». Les titres sont retrouvés dans ton historique quand tu as vu la vidéo.</p>
        <div class="plist">${moreList(A.pl.map((p, i) => `<button class="frow" data-ypl="${i}"><div class="main"><div class="t">${p.wl ? esc(p.name) : P(p.name)}</div><div class="faint">${pl(p.n, 'vidéo', 'vidéos')}${p.known ? ` · ${n(p.known)} retrouvée${p.known > 1 ? 's' : ''} dans l'historique` : ''}${p.last ? ` · dernier ajout le ${fdm(p.last)}` : ''}</div></div><div class="end">Voir ›</div></button>`), 6)}</div></div>`;
    }
    // Recherches
    if (A.search) {
      const R = A.search, ys = Object.keys(R.years).sort();
      h += `<div class="card" id="y-recherches"><h2>Tes recherches</h2><p class="faint">${pl(R.n, 'recherche', 'recherches')} (${n(R.distinct)} différentes) du ${fdm(R.first[1])} au ${fdm(R.last[1])}${R.music ? `, dont ${n(R.music)} sur YouTube Music` : ''}. Toutes plateformes confondues.</p>
        ${hbars(ys.map(y => [y, R.years[y]]))}
        <h3 class="sec">Ce que tu cherches le plus</h3><div class="plist">${moreList(R.top.map(([q, k, last]) => `<button class="frow" data-ysearch="${esc(q)}"><div class="main"><div class="t pii">${esc(q)}</div><div class="faint">dernière fois le ${fdm(last)}</div></div><div class="end num">${n(k)}×</div></button>`), 10)}</div>
        <p class="faint">Ta toute première recherche : ${P('« ' + R.first[0] + ' »')}, le ${fdm(R.first[1])}.</p></div>`;
    }
    // Commentaires
    if (A.comments) {
      const C = A.comments, ys = Object.keys(C.years).sort();
      h += `<div class="card" id="y-commentaires"><h2>Tes commentaires</h2><p class="faint">${pl(C.n, 'commentaire', 'commentaires')}${C.replies ? `, dont ${pl(C.replies, 'réponse', 'réponses')} à d'autres` : ''}. Toutes plateformes confondues.</p>
        ${ys.length ? hbars(ys.map(y => [y, C.years[y]])) : ''}
        ${C.first ? `<h3 class="sec">Le premier</h3>${commentRow(C.first)}` : ''}${C.longest && C.longest !== C.first ? `<h3 class="sec">Le plus long (${pl(C.longest.x.length, 'caractère', 'caractères')})</h3>${commentRow(C.longest)}` : ''}
        ${C.chans.length ? `<h3 class="sec">Les chaînes que tu commentes le plus</h3><div class="plist">${C.chans.map(([k, name, v]) => `<button class="frow" data-yent="${esc(k)}"><div class="main"><div class="t">${P(name)}</div></div><div class="end num">${n(v)}</div></button>`).join('')}</div>` : ''}
        <h3 class="sec">Les plus récents</h3><div class="plist">${moreList(C.recent.map(commentRow), 5)}</div></div>`;
    }
    if (A.lib) h += `<div class="card" id="y-bibli"><h2>Bibliothèque YouTube Music</h2><p class="faint">${pl(A.lib.n, 'titre enregistré', 'titres enregistrés')}, de ${pl(A.lib.artists, 'artiste', 'artistes')}.</p>${hbars(A.lib.top.map(([a, v]) => [a, v]))}</div>`;
    h += '</div>';
    main.innerHTML = h;
    fill(main);
    placeHourLabels(main);
    const box = $('#ya-m');
    if (box && b) drawBars(box, b.months, unitW(m));
    $$('#y-bibli .hl').forEach(e => e.classList.add('pii'));
  }
  const ghostRow = g => { const [c, k, cnt, last, id] = g; const inner = `<div class="main"><div class="t">${P(c)}</div><div class="faint">${cnt ? `${pl(cnt, 'vidéo vue', 'vidéos vues')}, la dernière le ${fdm(last)}` : 'jamais regardée'}</div></div>`; return k ? `<button class="frow" data-yent="${esc(k)}">${inner}<div class="end">Fiche ›</div></button>` : `<div class="frow">${inner}<div class="end">${ext(chUrl(id, c), 'Chaîne')}</div></div>`; };
  const commentRow = c => `<div class="frow cmt"><div class="main"><div class="t pii">${esc(c.x)}</div><div class="faint">${c.tm ? 'le ' + fdm(c.tm) : 'date inconnue'}${c.t ? ` · sur ${P('« ' + c.t + ' »')}` : ''}${c.v ? ' · ' + ext(ytUrl(c.v), 'vidéo') : ''}</div></div></div>`;
  function playlistSheet(i) {
    const p = st.agg.pl[i];
    if (!p) return;
    const sh = sheet(p.name);
    if (!p.wl) sh.el.classList.add('pii-title');
    sh.body.innerHTML = `<p class="faint">${pl(p.n, 'vidéo', 'vidéos')}${p.known ? `, dont ${n(p.known)} retrouvée${p.known > 1 ? 's' : ''} dans ton historique` : ''}. Les autres apparaissent par leur identifiant YouTube.</p>
      <div class="plist">${moreList(p.items.map(([v, tm, t, c, k]) => `<div class="frow"><div class="main"><div class="t${t ? ' pii' : ' mono'}">${esc(t || v)}</div><div class="faint">${c ? P(c) + ' · ' : ''}${tm ? 'ajoutée le ' + fdm(tm) : ''}</div></div><div class="end">${k ? `<button class="lnk" data-yent="${esc(k)}">Fiche</button> · ` : ''}${ext(ytUrl(v), 'Voir')}</div></div>`), 30)}</div>`;
  }
  function ghostSheet() {
    const G = st.agg.subs;
    if (!G) return;
    const sh = sheet('Abonnements fantômes');
    sh.body.innerHTML = `<p class="faint">${pl(G.never, 'chaîne jamais regardée', 'chaînes jamais regardées')}, ${pl(G.old, 'plus regardée', 'plus regardées')} depuis plus d'un an, sur ${n(G.n)} abonnements.</p><div class="plist">${moreList(G.ghosts.map(ghostRow), 30)}</div>`;
  }

  /* ---------- Anecdotes ---------- */
  function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  function anecdotesView() {
    const key = st.mode + '|' + (st.agg.at || 0);
    if (!st.an || st.an.key !== key) { const facts = Y.anecdotes(st.agg, st.mode); st.an = { key, facts, order: shuffle(facts.map((_, i) => i)), pos: 0 }; }
    main.innerHTML = `<div class="view" id="anec"><h1 class="ttl">Anecdotes</h1><p class="lede">Des faits tirés de ton historique YouTube${st.mode === 'music' ? ' Music' : ''}. Rien n'est estimé ni inventé.</p><section class="anec" aria-live="polite">${factInner()}</section></div>`;
  }
  const curFact = () => st.an && st.an.facts[st.an.order[st.an.pos]];
  const SRC_TXT = { day: 'Voir la journée', ent: 'Voir la fiche', track: 'Voir le morceau', obs: 'Voir les obsessions', ghosts: 'Voir la liste', search: 'Chercher', tab: 'Voir le détail', pl: 'Voir la playlist' };
  function factInner() {
    const f = curFact(), A = st.an;
    if (!f) return `${U.mascot('pensif')}<div class="bubble"><p class="fact">Pas encore assez d'historique pour une anecdote avec ce filtre.</p></div>`;
    const sk = f.src && Object.keys(f.src)[0];
    return `${U.mascot(f.mood)}<div class="bubble" data-fact="${esc(f.id)}"><p class="fact">${U.markHide(U.nbspFr(f.text), f.hide)}</p>${sk ? `<button class="fact-src" data-yfsrc>${SRC_TXT[sk] || 'Voir'} ›</button>` : ''}</div>
      <div class="anec-nav"><span class="faint num">${n(A.pos + 1)} sur ${n(A.facts.length)}</span><span class="anec-btns"><button class="btn" data-yanec="share">${ICON.share}Partager</button>${A.facts.length > 1 ? '<button class="btn pri" data-yanec="next">Une autre</button>' : ''}</span></div>`;
  }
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

  /* ---------- Recherche globale ----------
   * Même moteur que les messages d'Instagram : mot entier, sans accents ni majuscules ni ligatures ; « Contient » et
   * « Orthographe approchante » en option. Dans les titres regardés ou écoutés, les chaînes et artistes, tes recherches et tes commentaires. */
  const KINDS = [['all', 'Tout'], ['0', 'Titres'], ['1', 'Chaînes et artistes'], ['2', 'Recherches'], ['3', 'Commentaires']];
  const KIND_H = ['Titres regardés ou écoutés', 'Chaînes et artistes', 'Tes recherches', 'Tes commentaires'];
  async function openSearch(q0) {
    if (!hasData()) return toast("Importe d'abord une archive YouTube.");
    const sh = sheet('Rechercher dans YouTube');
    sh.body.innerHTML = `<label class="search">${ICON.search}<input type="search" id="ysq" placeholder="Titre, artiste, chaîne, recherche, commentaire" autocomplete="off" autocapitalize="off" spellcheck="false"></label>
      <div class="chips small sopts"><button class="chip${S.ui.smode === 'contains' ? '' : ' on'}" data-ysmode="word">Mot entier</button><button class="chip${S.ui.smode === 'contains' ? ' on' : ''}" data-ysmode="contains">Contient</button><button class="chip${S.ui.fuzzy ? ' on' : ''}" data-ysfuzzy aria-pressed="${!!S.ui.fuzzy}">Orthographe approchante</button></div>
      <div class="chips small">${KINDS.map(([k, l]) => `<button class="chip${st.kind === k ? ' on' : ''}" data-yskind="${k}">${l}</button>`).join('')}</div><div id="ysres"><p class="hint">Lecture du texte…</p></div>`;
    if (!st.corpus) st.corpus = await Y.loadCorpus(S.db);
    const inp = $('#ysq', sh.body);
    const run = () => drawSearch(sh, inp.value);
    let tm = 0;
    inp.addEventListener('input', () => { clearTimeout(tm); tm = setTimeout(run, 200); });
    sh.body.addEventListener('click', async e => {
      const md = e.target.closest('[data-ysmode]'), fz = e.target.closest('[data-ysfuzzy]'), kd = e.target.closest('[data-yskind]');
      if (md) { S.ui.smode = md.dataset.ysmode === 'contains' ? 'contains' : 'word'; $$('[data-ysmode]', sh.body).forEach(z => z.classList.toggle('on', z === md)); }
      else if (fz) { S.ui.fuzzy = !S.ui.fuzzy; fz.classList.toggle('on', S.ui.fuzzy); fz.setAttribute('aria-pressed', String(S.ui.fuzzy)); }
      else if (kd) { st.kind = kd.dataset.yskind; $$('[data-yskind]', sh.body).forEach(z => z.classList.toggle('on', z === kd)); }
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
    const box = $('#ysres', sh.body), C = st.corpus;
    if (!box) return;
    if (!C || !C.off) { box.innerHTML = '<p class="empty">Rien à chercher pour l\'instant.</p>'; return; }
    if (!q.trim()) { box.innerHTML = `<p class="hint">${n(C.items.length)} titres, ${n(C.ents.length)} chaînes et artistes, ${n(C.queries.length)} recherches, ${n(C.comments.length)} commentaires.</p>`; return; }
    const t0 = performance.now();
    if (S.ui.fuzzy && !st.vocab) st.vocab = E.buildVocab(C.text);
    const plan = E.searchPlan(q, { mode: S.ui.smode === 'contains' ? 'contains' : 'word', fuzzy: !!S.ui.fuzzy }, S.ui.fuzzy ? st.vocab : null);
    const f = st.kind === 'all' ? {} : { ci: +st.kind };
    const R = E.searchIn(C, plan, f);
    const groups = [[], [], [], []];
    for (const h of R.hits) groups[C.ci[h.i]].push(C.ref[h.i]);
    const ms = Math.round(performance.now() - t0);
    let html = `<p class="faint search-count">${pl(R.total, 'résultat', 'résultats')} · ${ms} ms</p>`;
    groups.forEach((refs, kind) => {
      if (!refs.length) return;
      let rows;
      if (kind === 0) rows = refs.map(i => C.items[i]).sort((a, b) => b[4] - a[4]).map(it => `<button class="frow" data-yitem="${esc([it[2], it[3], it[0], it[6] ? 1 : 0].join('\u0001'))}"><div class="main"><div class="t pii">${hlText(it[0], plan)}</div><div class="faint">${it[1] ? P(it[1]) + ' · ' : ''}${it[6] ? pl(it[4], 'écoute', 'écoutes') : pl(it[4], 'fois', 'fois')} · dernière le ${fdm(it[5])}</div></div></button>`);
      else if (kind === 1) rows = refs.map(i => C.ents[i]).filter(k => st.agg.E[k]).sort((a, b) => st.agg.E[b][1] - st.agg.E[a][1]).map(k => { const e = st.agg.E[k]; return `<button class="frow" data-yent="${esc(k)}"><div class="main"><div class="t pii">${hlText(e[0], plan)}</div><div class="faint">${pl(e[1], 'lecture', 'lectures')} · depuis le ${fdm(e[4])}</div></div><div class="end">Fiche ›</div></button>`; });
      else if (kind === 2) rows = refs.map(i => C.queries[i]).sort((a, b) => b[1] - a[1]).map(qq => `<div class="frow"><div class="main"><div class="t pii">${hlText(qq[0], plan)}</div><div class="faint">${pl(qq[1], 'fois', 'fois')} · dernière le ${fdm(qq[2])}${qq[3] ? ' · YouTube Music' : ''}</div></div></div>`);
      else rows = refs.map(i => C.comments[i]).sort((a, b) => b[1] - a[1]).map(c => `<div class="frow cmt"><div class="main"><div class="t pii">${hlText(c[0], plan)}</div><div class="faint">${c[1] ? 'le ' + fdm(c[1]) : ''}${c[3] ? ` · sur ${P('« ' + c[3] + ' »')}` : ''}${c[2] ? ' · ' + ext(ytUrl(c[2]), 'vidéo') : ''}</div></div></div>`);
      html += `<h3 class="sec">${KIND_H[kind]} <span class="faint">${n(refs.length)}</span></h3><div class="plist">${moreList(rows, 10)}</div>`;
    });
    box.innerHTML = R.total ? html : html + '<p class="empty">Aucun résultat. Essaie un mot plus court.</p>';
  }

  /* ---------- Réglages et import ---------- */
  function settingsHTML() {
    if (!st.acc) return '';
    const imps = (st.acc.imports || []).slice().reverse();
    return `<div class="card" id="yt-card"><h2><span class="h-ic">${ytIcon}</span>YouTube et YouTube Music</h2><p class="faint">${st.acc.name ? P(st.acc.name) + ' · ' : ''}${pl(imps.length, 'import', 'imports')} · ${esc(summary())}</p>
      <details class="fold"><summary>Imports YouTube (${n(imps.length)})</summary>${imps.map(i => `<div class="snap"><div class="main"><div>${i.date ? esc(new Date(i.date + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' })) : ''}${i.older ? ' <span class="badge">Plus ancien</span>' : ''}</div>
        <div class="faint">${pl(i.parts.length, 'fichier', 'fichiers')} · ${size(i.size)} · +${n(i.added.w)} visionnages, +${n(i.added.s)} recherches, +${n(i.added.c)} commentaires${i.html ? ' · historique lu en HTML' : ''}${i.media ? ` · ${pl(i.media, 'fichier ignoré', 'fichiers ignorés')} (${size(i.mediaSize)})` : ''}</div></div></div>`).join('')}
        <div class="actions"><button class="btn sm" data-yrecalc>Recalculer les statistiques</button><button class="btn sm danger" data-ywipe>Effacer YouTube</button></div></details></div>`;
  }
  function resultHTML(r) {
    const L = [];
    L.push(`Historique : ${n(r.added.w)} visionnages et écoutes ajoutés${r.known.w ? `, ${n(r.known.w)} déjà connus` : ''}${r.seen.ads ? ` (dont ${pl(r.seen.ads, 'publicité', 'publicités')}, comptées à part)` : ''}`);
    if (r.seen.s || r.added.s) L.push(`Recherches : ${n(r.added.s)} ajoutées${r.known.s ? `, ${n(r.known.s)} déjà connues` : ''}`);
    if (r.seen.c || r.added.c) L.push(`Commentaires : ${n(r.added.c)} ajoutés${r.known.c ? `, ${n(r.known.c)} déjà connus` : ''}`);
    const T = [];
    if (r.subs != null) T.push(pl(r.subs, 'abonnement', 'abonnements'));
    if (r.pl) T.push(pl(r.pl, 'playlist', 'playlists'));
    if (r.lib != null) T.push(pl(r.lib, 'titre de bibliothèque', 'titres de bibliothèque'));
    if (T.length) L.push(T.join(', '));
    // 5.1 : historique en pages web (format par défaut de Takeout) lu, et dit clairement
    const H = r.html;
    if (H) {
      L.push(`Historique lu dans les pages web de Google (format HTML, celui par défaut) : ${pl(H.w, 'visionnage ou écoute', 'visionnages et écoutes')}${H.s ? `, ${pl(H.s, 'recherche', 'recherches')}` : ''}. Heures à la seconde près`);
      if (H.local) L.push("Fuseau horaire des pages recalé sur l'heure du téléphone (heure d'été comprise), d'après tes données déjà importées");
      else if (H.shift) { const hh = H.shift / 3600000; L.push(`Fuseau horaire des pages recalé de ${hh > 0 ? '+' : '−'}${String(Math.abs(hh)).replace('.', ',')} h sur tes données déjà importées`); }
      if (H.guess) L.push(`${pl(H.guess, 'entrée', 'entrées')} sans fuseau lisible : rangée${H.guess > 1 ? 's' : ''} à l'heure du téléphone`);
      if (H.bad) L.push(`${pl(H.bad, 'entrée ignorée', 'entrées ignorées')} : date écrite dans une langue que Miroir ne lit pas encore. Refais l'export en JSON pour les récupérer`);
    }
    if (r.upgraded) L.push(`${pl(r.upgraded, 'entrée lue auparavant en HTML', 'entrées lues auparavant en HTML')}, précisée${r.upgraded > 1 ? 's' : ''} à la milliseconde par ce JSON (sans doublon)`);
    if (r.htmlDup) L.push('Historique présent en JSON et en HTML : seul le JSON, plus précis, a été lu');
    if (r.noWatch && !r.added.w) L.push("Pas d'historique des vidéos regardées dans cette archive : dans Takeout, vérifie que « historique » est coché sous « Toutes les données YouTube incluses »");
    if (r.media) L.push(`${pl(r.media, 'fichier ignoré', 'fichiers ignorés')} sans être ouvert${r.media > 1 ? 's' : ''} (vidéos, images, pages sans données : ${size(r.mediaSize)})`);
    if (r.older) L.push('Archive plus ancienne que la dernière importée : rien de remplacé, seuls les éléments manquants ont été ajoutés');
    for (const e of r.errors || []) L.push('Illisible : ' + e);
    return `<div class="res"><b>YouTube et YouTube Music</b>${r.name ? ` · ${P(r.name)}` : ''} · archive du ${esc(new Date(r.date + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' }))} · ${pl(r.parts, 'fichier', 'fichiers')} (${size(r.size)})<br><span class="faint">${L.map(esc).join('<br>')}</span></div>`;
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
      if (x.dataset.yanec === 'share') { const f = curFact(); if (f) U.shareFactObj(Object.assign({}, f, { id: 'yt-' + f.id })); return true; }
      const A = st.an, sec = $('#anec .anec');
      if (A && sec && A.facts.length) { A.pos = (A.pos + 1) % A.facts.length; sec.innerHTML = factInner(); const m = $('.mascot', sec), bb = $('.bubble', sec); if (m) m.classList.add('pop'); if (bb) bb.classList.add('in'); }
      return true;
    }
    if (g('[data-yrecalc]')) { const r = await U.runTask('aggregate', { accs: [], mods: ['youtube'] }, { phase: 'final' }); toast(r && r.error ? 'Recalcul impossible : ' + r.error : 'Statistiques YouTube recalculées'); U.render(); return true; }
    if (g('[data-ywipe]')) {
      const ok = await U.dialog({ title: 'Effacer YouTube ?', text: "Historique, recherches, commentaires, abonnements et playlists YouTube sont supprimés de ce téléphone. Instagram ne bouge pas. Impossible à annuler, sauf avec une sauvegarde.", buttons: [{ label: 'Effacer', value: true, cls: 'danger' }, { label: 'Annuler', value: false }] });
      if (!ok) return true;
      const r = await U.runTask('mod', { plat: 'youtube', op: 'wipe' }, { phase: 'final', show: false });
      toast(r && r.error ? 'Effacement impossible : ' + r.error : 'YouTube effacé');
      U.go('reglages');
      return true;
    }
    return false;
  }
  main.addEventListener('input', e => { if (e.target.id === 'yrq') drawRanks(e.target.value); });

  /* ---------- Guide de démarrage : les écrans propres à Google Takeout ---------- */
  const TAKEOUT = 'https://takeout.google.com/';
  const guide = [
    { mood: 'pensif', h: 'Demande ton archive à Google', body: () => `<ol class="g-steps"><li>Ouvre <b>Google Takeout</b> : bouton ci-dessous (connecte-toi au compte Google de ta chaîne YouTube).</li>
      <li>Appuie sur <b>Tout désélectionner</b>, puis coche seulement <b>YouTube et YouTube Music</b>.</li>
      <li>Garde « Toutes les données YouTube incluses » : historique, abonnements, commentaires, playlists, musique. Tu peux décocher <b>vidéos</b> (tes propres vidéos mises en ligne) pour alléger.</li></ol>
      <a class="btn full" data-guide-takeout href="${TAKEOUT}" target="_blank" rel="noopener noreferrer">Ouvrir Google Takeout</a><p class="faint">Il s'ouvre dans ton navigateur, sur le site de Google. Miroir n'y a pas accès.</p>` },
    { mood: 'surpris', h: 'Le meilleur réglage : JSON', body: () => `<div class="g-choice"><div><span class="g-ok" aria-hidden="true">✓</span><b>Historique : JSON</b><span class="faint">dans « Formats multiples », ligne « historique » : choisis JSON. Les heures sont à la milliseconde près.</span></div>
      <div><span class="g-ok" aria-hidden="true">✓</span><b>HTML marche aussi</b><span class="faint">c'est le format par défaut de Google. Si tu l'as laissé, inutile de refaire l'export : Miroir lit aussi ces pages web (heures à la seconde près). Un JSON importé plus tard les précise, sans doublon.</span></div></div>
      <div class="g-choice"><div><span class="g-ok" aria-hidden="true">✓</span><b>Exporter une fois, fichier .zip</b><span class="faint">taille 2 Go ou 50 Go : Miroir lit les deux</span></div></div>
      <p>Lance l'export : Google t'envoie un e-mail quand l'archive est prête (de quelques minutes à quelques jours).</p>` },
    { mood: 'fier', h: 'Importe le .zip tel quel', body: () => `<p>Télécharge le fichier <b>.zip</b> sur ton téléphone et importe-le ici <b>sans le décompresser</b>, même s'il pèse plusieurs gigaoctets : Miroir ne lit que l'historique et les tableaux utiles, jamais les vidéos ni les images. S'il y a plusieurs parties (-001, -002…), sélectionne-les toutes d'un coup.</p>
      <p class="faint">Tu peux aussi n'importer que <span class="mono">watch-history.json</span> (ou <span class="mono">watch-history.html</span>), l'historique des vidéos regardées. Réimporter plus tard n'ajoute que les nouveautés.</p>
      ${S.installEvt ? '<button class="btn" data-guide-install>Installer Miroir</button>' : ''}` },
  ];

  return { id: 'youtube', label: 'YouTube & YouTube Music', nav, switchLabel: 'Vidéo ou musique', load, hasData, summary, switchOpts, setFilter, view, click, openSearch, settingsHTML, resultHTML, guide, entSheet, daySheet, cardRows: year => (hasData() ? Y.cardRows(st.agg, year) : []) };
}
youtubeUI.VERSION = '5.3.0';
if (typeof self !== 'undefined') (self.MIROIR_UI = self.MIROIR_UI || {}).youtube = youtubeUI;
