/* Miroir 5.1 — module Snapchat (interface).
 * Créé au lancement par app.js avec la boîte à outils commune (U) et les fonctions du moteur Snapchat (Sc).
 * 4 onglets : Accueil, Amis, Activité, Anecdotes ; filtre rapide en haut : Tout / Snaps / Messages.
 * Tout ce qui nomme une personne, un pseudo, un groupe, un texte ou un lieu porte la classe pii :
 * le mode discret le floute, les chiffres et graphiques restent lisibles. */
function snapchatUI(U, Sc) {
  'use strict';
  const { S, E, $, esc, n, pl, size, DAYF, MF, ICON, main, sheet, toast, drawBars, heatHTML, placeHourLabels, moreList, avatar, LG, LX, $t, $x, $k, word } = U;
  const { P, fdm, fdtm, fdk, HM, dayTitle, dayName, ext, fill, split, balrow, hbars, hoursHTML, shuffle, hlText, group } = U.K; // pièces communes (kit.js)
  const st = (S.P.snapchat = { acc: null, agg: null, mode: 'all', tab2: 'top', sort: 'az', off: 0, an: null, corpus: null, vocab: null, kind: 'all' });
  const MODES = LG.keep(() => [['all', $t('Tout')], ['snaps', $t('Snaps')], ['msgs', $t('Messages')]]);
  const B = () => (st.agg && st.agg.B && st.agg.B[st.mode]) || null;
  const unitW = m => (m === 'snaps' ? $t('snaps') : m === 'msgs' ? $t('messages') : $t('snaps et messages'));
  const unit = (m, k) => (m === 'snaps' ? pl(k, 'snap', 'snaps') : m === 'msgs' ? pl(k, 'message', 'messages') : pl(k, 'échange', 'échanges'));
  const GHOST = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M12 3.5c3 0 4.8 2.2 4.8 5v2.2l2.2-.6-.6 1.6-1.9.8c.5 1.6 1.9 2.8 3.5 3.3-.6.8-1.9 1-2.9 1.1l-.4 1.3c-1.2-.2-2.4.1-3.4.8-.6.4-1.1.6-1.3.6s-.7-.2-1.3-.6c-1-.7-2.2-1-3.4-.8l-.4-1.3c-1-.1-2.3-.3-2.9-1.1 1.6-.5 3-1.7 3.5-3.3l-1.9-.8-.6-1.6 2.2.6V8.5c0-2.8 1.8-5 4.8-5z"/></svg>';
  const FLAME = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21c-3.9 0-6.5-2.6-6.5-6.1 0-3.4 2.4-5.4 3.6-8.4.4 1.9 1.3 3.1 2.6 3.7.1-2.9 1.4-5.3 3.4-6.7-.2 3 1.4 4.8 2.6 6.6.8 1.3 1.3 2.7 1.3 4.6 0 3.6-3 6.3-7 6.3z"/><path d="M12 21c-1.6 0-2.8-1.1-2.8-2.7 0-1.8 1.6-2.8 2.2-4.4.9.9 3.4 2.4 3.4 4.4 0 1.6-1.2 2.7-2.8 2.7z"/></svg>';
  const snapUrl = u => 'https://www.snapchat.com/add/' + encodeURIComponent(u);
  const mapUrl = (la, lo) => $t`https://www.openstreetmap.org/?mlat=${la}&mlon=${lo}#map=12/${la}/${lo}`;
  // Une personne : son nom en avant (celui de la liste d'amis), le pseudo dessous
  const nameOf = u => { const p = st.agg && st.agg.P && st.agg.P[u]; if (p && p.name) return p.name; const f = st.agg && st.agg.friends && st.agg.friends.list.find(x => x[0] === u); return (f && f[1]) || u; };
  const who = (u, name) => { name = name || nameOf(u); return `<div class="t">${P(name)}</div>${name !== u ? `<div class="s"><span class="pii">@${esc(u)}</span></div>` : ''}`; };
  const fmtDur = ms => (ms == null ? '' : U.fmtDur(Math.round(ms / 1000)));
  // Distances : au kilomètre près au-delà de 10 km, à 100 m près en dessous
  const km = x => (x >= 10 ? n(Math.round(x)) : LG.n(Math.round(x * 10) / 10)) + '\u202fkm';

  /* ---------- Données ---------- */
  async function load() {
    const r = await Sc.load(S.db);
    st.acc = r ? r.acc : null; st.agg = r ? r.agg : null;
    st.mode = MODES.some(m => m[0] === S.ui.scm) ? S.ui.scm : 'all';
    st.an = null; st.corpus = null; st.vocab = null;
  }
  const hasData = () => !!(st.acc && st.agg);
  function summary() {
    if (!hasData()) return $t('Pas encore importé');
    const A = st.agg.B.all, F = st.agg.friends;
    const parts = [];
    if (A.n) parts.push(pl(A.n, 'snap ou message', 'snaps et messages'));
    if (F) parts.push(pl(F.n, 'ami', 'amis'));
    if (st.agg.mem) parts.push(pl(st.agg.mem.n, 'Souvenir', 'Souvenirs'));
    return parts.join(' · ') || $t('Archive sans discussions ni amis');
  }
  const switchOpts = () => (hasData() ? MODES.map(([v, l]) => [v, l, st.mode === v]) : []);
  async function setFilter(v) {
    if (!MODES.some(m => m[0] === v) || st.mode === v) return;
    st.mode = v; S.ui.scm = v; st.an = null;
    try { await E.kvSet(S.db, 'ui', S.ui); } catch (_) { /* ignoré */ }
    const y = main.scrollTop;
    U.render();
    main.scrollTop = y;
  }
  const nav = LG.keep(() => ({ accueil: [$t('Accueil')], relations: [$t('Amis')], activite: [$t('Activité')], anecdotes: [$t('Anecdotes')] }));
  const sens = { gens: 'relations', activite: 'activite', anecdotes: 'anecdotes' }; // l'onglet des gens, celui de l'activité : pour garder le même en changeant de plateforme
  function view(v) {
    if (!hasData()) { main.innerHTML = `<div class="view empty"><p>${$t`Rien à refléter ici pour l'instant : pas encore de données Snapchat.`}</p><p><button class="btn pri" data-act="pick">${ICON.upload}${$t`Importer mon archive Snapchat`}</button></p></div>`; return; }
    ({ accueil: home, relations: friendsView, activite: activity, anecdotes: anecdotesView })[v]();
  }

  /* ---------- Accueil ---------- */
  function home() {
    const A = st.agg, b = B(), m = st.mode;
    let h = '<div class="view sc">';
    const acc = st.acc, whoMe = acc.name || acc.user ? `${acc.name ? P(acc.name) : ''}${acc.user ? ` <span class="pii faint">@${esc(acc.user)}</span>` : ''}` : '';
    const r0 = b && b.ranks[0], fl = A.series && A.series[0], id = { plat: 'snapchat', badge: 'Snapchat', who: whoMe };
    if (b && b.n) h += U.K.hero(Object.assign(id, { n: b.n, sub: $t`${unitW(m)} échangés`, per: $t`du ${fdm(b.first)} au ${fdm(b.last)}`, months: b.months, hours: b.hours,
      quips: [['nuit', { n: b.night, tot: b.n, quoi: unitW(m) }], ['ecrase', { n: r0 ? r0[2] : 0, next: b.ranks[1] ? b.ranks[1][2] : 0, tot: b.n, sujet: $t('Ton ami n° 1'), quoi: unitW(m), suivant: $t('le suivant') }],
        ['serie', { n: fl ? fl[2] : 0 }], ['rafale', { n: b.bestDay ? b.bestDay.n : 0, quoi: unitW(m) }]] }));
    else h += U.K.hero(Object.assign(id, { n: 0, sub: $t`${m === 'snaps' ? $t('snap') : m === 'msgs' ? $t('message') : $t('snap ni message')} dans tes exports${m !== 'all' ? $t(' avec ce filtre') : ''}` }));
    const Hs = A.friends && A.friends.hist && A.friends.hist[A.friends.hist.length - 1];
    if (Hs) h += `<button class="change" data-sclist="hist"><span>${$t`Entre le ${fdk(Hs.from)} et le ${fdk(Hs.to)} :`} <b class="plus">+${n(Hs.plus.length)}</b> ${word(Hs.plus.length, 'ami', 'amis')}, <b class="minus">−${n(Hs.minus.length)}</b></span></button>`;
    const tiles = [], T = U.K.tile;
    if (r0) tiles.push(T(`data-scp="${esc(r0[0])}"`, $t('Ami n° 1'), P(r0[1]), unit(m, r0[2]), { vt: 1, bar: split(r0[3], r0[4]) }));
    if (fl) tiles.push(T(`data-scp="${esc(fl[0])}"`, $t('Plus longue série'), `${n(fl[2])} <span class="faint">${$t`jours`}</span>`, `${$t`avec ${P(fl[1])}`}${fl[5] ? $t(' · en cours') : ''}`));
    // Envoyés / reçus (5.1.2) : Snapchat n'exporte presque aucun snap envoyé (seuls ceux enregistrés). Les messages, eux,
    // sont exportés dans les deux sens : la part « venue de toi » ne se calcule que sur eux ; pour les snaps, seul le reçu est sûr.
    const bm = A.B && A.B.msgs, bs = A.B && A.B.snaps;
    if (m !== 'snaps' && bm && bm.n) tiles.push(T('data-scjump="messages"', $t('Messages envoyés / reçus'), `${n(bm.sent)} <span class="faint">/ ${n(bm.recv)}</span>`, $t`${Math.round((100 * bm.sent) / Math.max(1, bm.n))} % venus de toi${m === 'all' ? $t(' · snaps à part') : ''}`, { w: 1, bar: split(bm.sent, bm.recv) }));
    else if (m !== 'msgs' && bs && bs.n) tiles.push(T('data-scjump="snaps"', $t('Snaps reçus'), n(bs.recv), bs.sent ? `+ ${pl(bs.sent, 'envoyé retrouvé', 'envoyés retrouvés')}` : $t('tes envois ne sont pas exportés')));
    if (A.friends) tiles.push(T('data-sctab="tous"', $t('Amis'), n(A.friends.n), $t`liste du ${fdk(A.friends.date)}`));
    if (A.mem) tiles.push(T('data-scjump="souvenirs"', $t('Souvenirs'), n(A.mem.n), $t`depuis le ${fdm(A.mem.first)}`));
    if (A.profile && A.profile.score) tiles.push(T('data-scjump="profil"', $t('Score Snap'), n(A.profile.score), $t('d\'après ton export')));
    if (tiles.length % 2 && b && b.streak) tiles.push(T('data-scjump="annees"', $t('Jours avec au moins un échange'), n(Object.keys(b.days).length), $t`record : ${pl(b.streak.n, 'jour', 'jours')} de suite`));
    h += U.K.tiles(tiles);
    // Meilleurs amis
    if (b && b.ranks.length) {
      h += `<div class="card"><h2>${$t`Tes meilleurs amis`}</h2><p class="faint">${$t`${m === 'snaps' ? $t('Snaps') : m === 'msgs' ? $t('Messages') : $t('Snaps et messages')} échangés dans tes conversations à deux. En violet ce qui vient de toi, en vert ce qui vient de l'autre.`}</p>
        <div class="plist">${b.ranks.slice(0, 5).map((r, i) => rankRow(r, i)).join('')}</div>
        <div class="actions"><button class="btn sm" data-sctab="top">${$t`Tous tes amis classés`}</button></div></div>`;
    }
    h += U.shareTiles();
    h += `<div class="card" id="scotd">${otdHTML()}</div>`;
    h += coverHTML();
    h += '</div>';
    main.innerHTML = h;
    fill(main);
  }
  const rankRow = (r, i) => `<button class="prow rk" data-scp="${esc(r[0])}"><span class="rkn num">${i + 1}</span><div class="main">${who(r[0], r[1])}<div class="s">${$t`${unit(st.mode, r[2])} · ${n(r[3])} de toi, ${n(r[4])} reçus`}</div>${split(r[3], r[4])}</div></button>`;
  // Ce que couvre l'archive : chaque export Snapchat n'apporte qu'une tranche d'historique, Miroir les accumule
  function coverHTML() {
    const A = st.agg, Pd = A.period, L = [];
    const R = U.K.coverRow;
    if (A.msgs.n) L.push(R($t('Discussions'), $t`${pl(A.msgs.n, 'message', 'messages')}, du ${fdm(Pd.msg[0])} au ${fdm(Pd.msg[1])}`));
    if (A.snaps.n) L.push(R($t('Snaps'), $t`${pl(A.snaps.n, 'snap', 'snaps')}, du ${fdm(Pd.snap[0])} au ${fdm(Pd.snap[1])}`));
    if (A.mem) L.push(R($t('Souvenirs'), $t`${pl(A.mem.n, 'Souvenir', 'Souvenirs')}, du ${fdm(Pd.mem[0])} au ${fdm(Pd.mem[1])}`));
    if (A.friends) L.push(R($t('Amis'), $t`${pl(A.friends.snaps.length, 'liste datée', 'listes datées')}, la dernière du ${fdk(A.friends.date)}`));
    const nImp = (st.acc.imports || []).length;
    return U.K.cover('sc-couverture', $t`Snapchat ne garde qu'une partie de l'historique des snaps et des discussions : chaque export en apporte une tranche. Miroir les additionne d'un import à l'autre, sans doublon (${pl(nImp, 'import', 'imports')} jusqu'ici).`, L);
  }

  /* ---------- Ce jour-là ---------- */
  const otdHTML = () => U.K.otdHTML({ off: st.off, items: Sc.otdItems(st.agg, st.mode), attr: 'data-scotd', intro: $t('Tes Souvenirs, tes échanges et tes nouvelles amitiés à cette date exacte, les années précédentes (heure du téléphone).'), rows: otdRows });
  function otdRows(list) {
    const rows = [];
    for (const it of list.filter(i => i.k === 'mem')) rows.push(`<button class="frow" data-scday="${esc(it.dk)}"><div class="main"><div class="t">${pl(it.n, 'Souvenir enregistré', 'Souvenirs enregistrés')}</div><div class="faint">${$t`photos et vidéos gardées ce jour-là`}</div></div><div class="end">${$t`Voir la journée ›`}</div></button>`);
    for (const it of list.filter(i => i.k === 'day')) rows.push(`<button class="frow" data-scday="${esc(it.dk)}"><div class="main"><div class="t">${unit(st.mode, it.n)}</div><div class="faint">${it.u ? $t`surtout avec ${P(nameOf(it.u))}` : $t`${n(it.sent)} envoyés, ${n(it.recv)} reçus`}</div></div><div class="end">${$t`Voir la journée ›`}</div></button>`);
    for (const it of list.filter(i => i.k === 'ami')) rows.push(`<button class="frow" data-scp="${esc(it.u)}"><div class="main"><div class="t">${$t`${P(it.name)} rejoint tes amis`}</div><div class="faint">${esc($x(it.src))}</div></div><div class="end">${$t`Fiche ›`}</div></button>`);
    return rows.join('');
  }

  /* ---------- Amis ---------- */
  const TABS = LG.keep(() => [['top', $t('Meilleurs amis')], ['series', $t('Séries')], ['equilibre', $t('Sans retour')], ['tous', $t('Tous tes amis')], ['groupes', $t('Groupes')], ['historique', $t('Historique')]]);
  function friendsView() {
    const A = st.agg, b = B();
    const cnt = { top: b ? b.nPeople : 0, series: (A.series || []).length, equilibre: A.balance.noBack.length + A.balance.noReply.length, tous: A.friends ? A.friends.n : 0, groupes: (A.groups || []).length, historique: A.friends ? A.friends.snaps.length : 0 };
    const ok = TABS.filter(([k]) => k === 'top' || k === 'tous' || cnt[k] || (k === 'historique' && A.friends));
    if (!ok.some(([k]) => k === st.tab2)) st.tab2 = ok[0][0];
    const lede = { top: $t`${unitW(st.mode).replace(/^./, c => c.toUpperCase())} échangés dans tes conversations à deux, du plus au moins.`, series: $t('Séries : jours de suite avec au moins un échange, snap ou message, envoyé ou reçu.'),
      equilibre: $t('Sur la période de tes exports, au moins 5 snaps d\'un seul côté. Seuls les snaps reçus sont exportés en entier : tes envois ne le sont presque jamais, Miroir n\'en invente aucun.'), tous: $t('Ta liste d\'amis au dernier export, avec la date de l\'ajout et la façon dont vous vous êtes ajoutés.'),
      groupes: $t('Tes discussions de groupe, de la plus bavarde à la plus calme.'), historique: $t('Ce qui a changé dans ta liste d\'amis d\'un export à l\'autre, et les listes que Snapchat garde (supprimés, bloqués, demandes).') }[st.tab2];
    main.innerHTML = `<div class="view sc"><h1 class="ttl">${$t`Amis`}</h1><p class="lede">${esc(lede)}</p>
      <div class="chips" role="tablist">${ok.map(([k, l]) => `<button class="chip${st.tab2 === k ? ' on' : ''}" data-sctab="${k}" role="tab" aria-selected="${st.tab2 === k}">${l} <b>${n(cnt[k])}</b></button>`).join('')}</div>
      ${st.tab2 === 'top' || st.tab2 === 'tous' ? `<label class="search">${ICON.search}<input type="search" id="scq" placeholder="${$t`Filtrer par nom ou pseudo`}" autocomplete="off" autocapitalize="off" spellcheck="false" value="${esc(st.q || '')}"></label>` : ''}
      ${st.tab2 === 'tous' ? `<div class="chips small">${[['az', 'A → Z'], ['old', $t('Amis depuis longtemps')], ['new', $t('Ajouts récents')]].map(([k, l]) => `<button class="chip${st.sort === k ? ' on' : ''}" data-scsort="${k}">${l}</button>`).join('')}</div>` : ''}
      <div class="lbox" id="sclist"></div>${st.tab2 === 'series' ? U.K.why($t('Comment les jours sont comptés'), $t('La journée bascule à 4 h (heure du téléphone) : un échange après minuit compte pour la veille. « En cours » : dernier échange le dernier jour couvert par tes exports, ou la veille.')) : ''}</div>`;
    drawList();
  }
  // Séries (5.1.2) : en cours d'abord (depuis quand, et le record seulement s'il est plus long), puis les terminées.
  // Un même nombre de jours n'est jamais écrit deux fois sur une ligne.
  function seriesHTML(L) {
    const row = f => {
      const cur = f[5], best = f[2];
      const s = !cur ? $t`du ${fdk(f[3])} au ${fdk(f[4])}`
        : cur >= best ? `${$t`depuis le ${fdk(f[6] || f[3])}`} · <b class="lit">${$t`son record`}</b>`
          : $t`depuis le ${fdk(f[6])} · record : ${pl(best, 'jour', 'jours')}, du ${fdk(f[3])} au ${fdk(f[4])}`;
      return `<button class="prow" data-scp="${esc(f[0])}"><span class="pav fl${cur ? '' : ' off'}">${FLAME}</span><div class="main">${who(f[0], f[1])}<div class="s">${s}</div></div><span class="end num">${$t`${n(cur || best)} j`}</span></button>`;
    };
    const on = L.filter(f => f[5]).sort((x, y) => y[5] - x[5] || y[2] - x[2]), off = L.filter(f => !f[5]);
    let h = '';
    if (on.length) h += `<h3 class="sec">${$t`En cours`} <span class="faint">${n(on.length)}</span></h3><div class="plist">${moreList(on.map(row), 25)}</div>`;
    if (off.length) h += `<h3 class="sec">${$t`Terminées`} <span class="faint">${n(off.length)}</span></h3><div class="plist">${moreList(off.map(row), 25)}</div>`;
    return h || `<p class="empty">${$t`Aucune série de 2 jours ou plus.`}</p>`;
  }
  function drawList() {
    const box = $('#sclist');
    if (!box) return;
    const A = st.agg, b = B(), q = E.normText(st.q || '').trim();
    const match = (u, name) => !q || E.normText(name + ' ' + u).includes(q);
    let h = '';
    if (st.tab2 === 'top') {
      const rows = (b ? b.ranks : []).map((r, i) => [r, i]).filter(([r]) => match(r[0], r[1])).map(([r, i]) => rankRow(r, i)); // filtré, chacun garde son vrai rang
      h = `<div class="plist ranks">${moreList(rows, 25) || `<p class="empty">${$t`Personne ici.`}</p>`}</div>`;
    } else if (st.tab2 === 'series') {
      h = seriesHTML(A.series || []);
    } else if (st.tab2 === 'equilibre') {
      const Bl = A.balance, mr = r => (r[4] ? ` · ${pl(r[4], 'message reçu', 'messages reçus')}` : '');
      h = `<h3 class="sec">${$t`Ils ne te renvoient pas tes snaps`} <span class="faint">${n(Bl.noBack.length)}</span></h3><p class="faint">${$t`Tes snaps retrouvés dans l'export, aucun des leurs. Leurs messages sont indiqués à côté.`}</p><div class="plist">${moreList(Bl.noBack.map(r => `<button class="prow" data-scp="${esc(r[0])}">${avatar(r[1])}<div class="main">${who(r[0], r[1])}<div class="s">${$t`${pl(r[2], 'snap envoyé', 'snaps envoyés')}, aucun reçu${mr(r)} · dernier échange le ${fdm(r[3])}`}</div></div></button>`), 10) || `<p class="faint">${$t`Personne : tout le monde te répond.`}</p>`}</div>
        <h3 class="sec">${$t`Aucune trace de réponse de ta part`} <span class="faint">${n(Bl.noReply.length)}</span></h3><p class="faint">${$t`Ils t'ont envoyé des snaps, et l'export ne contient ni snap ni message de toi pour eux. Snapchat ne garde presque aucun snap envoyé : tu as pu leur répondre par snap sans que ça apparaisse ici.`}</p><div class="plist">${moreList(Bl.noReply.map(r => `<button class="prow" data-scp="${esc(r[0])}">${avatar(r[1])}<div class="main">${who(r[0], r[1])}<div class="s">${pl(r[2], 'snap reçu', 'snaps reçus')}${$t`${mr(r)} · dernier le ${fdm(r[3])}`}</div></div></button>`), 10) || `<p class="faint">${$t`Personne.`}</p>`}</div>`;
    } else if (st.tab2 === 'tous') {
      if (!A.friends) h = `<p class="empty">${$t`Pas de liste d'amis dans tes exports (friends.json).`}</p>`;
      else {
        let L = A.friends.list.filter(f => match(f[0], f[1]));
        if (st.sort === 'old') L = L.slice().sort((x, y) => (x[2] || Infinity) - (y[2] || Infinity));
        else if (st.sort === 'new') L = L.slice().sort((x, y) => (y[2] || 0) - (x[2] || 0));
        const silent = new Set(A.friends.silent.map(s => s[0]));
        h = `<div class="plist">${moreList(L.map(f => () => `<button class="prow" data-scp="${esc(f[0])}">${avatar(f[1])}<div class="main">${who(f[0], f[1])}<div class="s">${f[2] ? $t`ami depuis le ${fdm(f[2])}` : $t('date d\'ajout inconnue')} · ${esc($x(f[3]))}${silent.has(f[0]) ? $t(' · aucun échange') : ''}</div></div></button>`), 30) || `<p class="empty">${$t`Personne.`}</p>`}</div>`;
      }
    } else if (st.tab2 === 'groupes') {
      h = `<div class="plist">${moreList((A.groups || []).map(g => `<button class="prow" data-scconv="${esc(g[0])}"><span class="pav">${GHOST}</span><div class="main"><div class="t">${g[1] ? P(g[1]) : $t('Groupe sans nom')}</div><div class="s">${$t`${pl(g[2], 'message', 'messages')}, dont ${n(g[3])} de toi · ${pl(g[4], 'participant vu', 'participants vus')} · dernier le ${fdm(g[6])}`}</div></div></button>`), 20) || `<p class="empty">${$t`Aucun groupe.`}</p>`}</div>`;
    } else h = histHTML();
    box.innerHTML = h;
    fill(box);
  }
  function histHTML() {
    const F = st.agg.friends;
    if (!F) return `<p class="empty">${$t`Pas de liste d'amis dans tes exports.`}</p>`;
    const nm = u => nameOf(u);
    const userRows = L => L.map(u => `<button class="srow" data-scp="${esc(u)}"><span>${P(nm(u))}${nm(u) !== u ? ` <span class="faint pii">@${esc(u)}</span>` : ''}</span><span class="end">${$t`Fiche ›`}</span></button>`);
    let h = `<div class="card"><h2>${$t`D'un export à l'autre`}</h2><p class="faint">${F.snaps.length > 1 ? $t`${pl(F.snaps.length, 'liste datée', 'listes datées')} : ce qui change entre deux exports.` : $t`Une seule liste pour l'instant (le ${fdk(F.date)}) : le prochain export montrera les arrivées et les départs.`}</p>`;
    for (const s of F.hist.slice().reverse()) {
      h += `<details class="fold"><summary>${$t`Du ${fdk(s.from)} au ${fdk(s.to)} :`} <b class="plus">+${n(s.plus.length)}</b> <b class="minus">−${n(s.minus.length)}</b></summary>
        ${s.plus.length ? `<h3 class="sec">${$t`Nouveaux amis`}</h3><div class="sublist">${moreList(userRows(s.plus), 15)}</div>` : ''}${s.minus.length ? `<h3 class="sec">${$t`Plus dans ta liste`}</h3><div class="sublist">${moreList(userRows(s.minus), 15)}</div>` : ''}</details>`;
    }
    h += `<div class="kv">${F.snaps.slice(-3).map(([d, k]) => `<div><b>${n(k)}</b><span>${$t`amis le ${fdk(d)}`}</span></div>`).join('')}</div></div>`;
    const listCard = (title, L) => (L.length ? `<div class="card"><h2>${title} <span class="faint">${n(L.length)}</span></h2><div class="sublist">${moreList(L.map(r => `<button class="srow" data-scp="${esc(r[0])}"><span>${P(r[1])}${r[1] !== r[0] ? ` <span class="faint pii">@${esc(r[0])}</span>` : ''}</span><span class="end">${r[2] ? $t`le ${fdm(r[2])}` : ''}</span></button>`), 10)}</div></div>` : '');
    h += listCard($t('Supprimés de tes amis'), F.deleted) + listCard($t('Bloqués'), F.blocked) + listCard($t('Demandes envoyées, sans réponse'), F.sent) + listCard($t('Demandes reçues, en attente'), F.pending);
    if (F.ignored || F.hidden) h += `<p class="faint foot">${F.ignored ? pl(F.ignored, 'demande ignorée', 'demandes ignorées') : ''}${F.ignored && F.hidden ? ' · ' : ''}${F.hidden ? pl(F.hidden, 'suggestion masquée', 'suggestions masquées') : ''}.</p>`;
    return h;
  }

  /* ---------- Fiche d'un ami ---------- */
  // Pseudos renommés : piste horaire, association à la main, dissociation (jamais rien d'automatique)
  const ago = ms => { const a = Math.abs(ms) / 1000; return a < 60 ? $t`${Math.round(a)} s` : $t`${Math.round(a / 60)} min`; };
  function aliasHTML(u, p, f) {
    const A = st.agg;
    if (p && p.old) return `<div class="change alias"><div><span class="faint">${$t`Ancien pseudo associé : ${p.old.map(o => `<span class="pii">@${esc(o)}</span>`).join(', ')}.`}</span> ${p.old.map(o => `<button class="lnk" data-scunalias="${esc(o)}">${$t`Dissocier${p.old.length > 1 ? ` <span class="pii">@${esc(o)}</span>` : ''}`}</button>`).join(' ')}</div></div>`;
    if (f || !p || !A.friends) return '';
    const sg = A.renamed && A.renamed[u];
    const fs = sg && A.friends.list.find(x => x[0] === sg[0]);
    let h = '';
    if (fs) h += `<div class="change alias"><div><div>${$t`Pseudo probablement changé ? Associer à`} <b class="pii">${esc(fs[1])}</b> (<span class="pii">@${esc(fs[0])}</span>)</div>
      <div class="faint">${$t`Ami ajouté ${esc(ago(sg[1]))} ${sg[1] >= 0 ? $t('avant') : $t('après')} votre premier échange. Rien n'est associé sans toi, et tu pourras dissocier.`}</div>
      <div class="actions"><button class="btn sm pri" data-scalias="${esc(u)}|${esc(fs[0])}">${$t`Associer`}</button></div></div></div>`;
    return h + `<p class="faint"><button class="lnk" data-scpick="${esc(u)}">${$t`Associer à un ami…`}</button></p>`;
  }
  function aliasPicker(u) {
    const A = st.agg, L = (A.friends && A.friends.list) || [];
    const sh = sheet($t('Associer à un ami'));
    const rows = () => {
      const nz = t => String(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''), q = nz((sh.q || '').trim());
      const keep = f => !q || nz(f[1] + ' ' + f[0]).includes(q);
      const quiet = L.filter(f => !A.P[f[0]] && keep(f)), other = L.filter(f => A.P[f[0]] && keep(f));
      const row = f => `<button class="prow" data-scalias="${esc(u)}|${esc(f[0])}">${avatar(f[1])}<div class="main">${who(f[0], f[1])}<div class="s">${f[2] ? $t`ajouté le ${esc(fdm(f[2]))}` : $t('date d\'ajout inconnue')}${f[3] ? ' · ' + esc(f[3]) : ''}</div></div></button>`;
      return (quiet.length ? `<h3 class="sec">${$t`Sans aucun échange dans tes exports`}</h3><div class="plist">${quiet.map(row).join('')}</div>` : '')
        + (other.length ? `<h3 class="sec">${$t`Les autres`}</h3><div class="plist">${other.map(row).join('')}</div>` : '') || `<p class="muted">${$t`Aucun ami ne correspond.`}</p>`;
    };
    sh.body.innerHTML = `<p class="faint">${$t`Les échanges de`} <span class="pii">@${esc(u)}</span> ${$t`seront comptés avec l'ami choisi, sous son nom. Rien n'est effacé : « Dissocier », sur sa fiche, annule à tout moment.`}</p>
      <label class="search">${ICON.search}<input type="search" id="scaq" placeholder="${$t`Nom ou pseudo`}" autocomplete="off" autocapitalize="off" spellcheck="false"></label><div id="scal">${rows()}</div>`;
    $('#scaq', sh.body).addEventListener('input', e => { sh.q = e.target.value; $('#scal', sh.body).innerHTML = rows(); });
  }
  async function setAlias(from, to) {
    const r = await U.runTask('mod', { plat: 'snapchat', op: 'alias', from, to: to || null }, { phase: 'final', show: false });
    if (r && r.error) { toast(to ? $t`Association impossible : ${$x(r.error)}` : $t`Dissociation impossible : ${$x(r.error)}`); return; }
    // La fiche ouverte est redessinée sur place (pas de nouvelle feuille : l'historique du bouton Retour reste juste)
    const L = U.sheets(), k = L.map(x => x.el.classList.contains('sc-fiche')).lastIndexOf(true);
    for (const s0 of L.slice(k + 1)) s0.close();
    toast(to ? $t('Associé : les échanges suivent ton ami') : $t('Dissocié : l\'ancien pseudo revient à part'));
    U.render();
    personSheet(to || from, k >= 0 ? L[k] : null);
  }
  function personSheet(u, reuse) {
    const A = st.agg, p = A.P[u], f = A.friends && A.friends.list.find(x => x[0] === u), name = nameOf(u);
    const sh = reuse || sheet(name);
    if (reuse) { sh.title(name); sh.body.scrollTop = 0; }
    sh.el.classList.add('pii-title', 'sc-fiche');
    const friend = f ? $t`Ami depuis le ${f[2] ? fdm(f[2]) : $t('(date inconnue)')} · ${esc($x(f[3]))}` : A.friends ? $t('Pas dans ta liste d\'amis au dernier export') : '';
    let h = `<div class="ent-head">${avatar(name, true)}<div><div class="n pii">${esc(name)}</div>${name !== u ? `<div class="u pii">@${esc(u)}</div>` : ''}${friend ? `<div class="u">${friend}</div>` : ''}</div></div>${aliasHTML(u, p, f)}`;
    if (!p) {
      h += `<p class="muted">${$t`Aucun snap ni message avec cette personne dans tes exports.`}</p>`;
      const del = A.friends && A.friends.deleted.find(r => r[0] === u);
      if (del && del[2]) h += `<p class="faint">${$t`Retiré de tes amis le ${fdm(del[2])}.`}</p>`;
      h += `<div class="actions">${ext(snapUrl(u), $t('Ouvrir dans Snapchat'))}</div>`;
      sh.body.innerHTML = h;
      return;
    }
    h += `<div class="kv"><div><b>${n(p.sS + p.sR)}</b><span>${$t`snaps échangés`}</span></div><div><b>${n(p.mS + p.mR)}</b><span>${$t`messages`}</span></div><div><b>${n(p.days)}</b><span>${$t`jours d'échange`}</span></div></div>
      <h3 class="sec">${$t`Qui envoie quoi`}</h3><div class="bal">${p.sS + p.sR ? `${balrow($t('Snaps'), p.sS, p.sR)}` : ''}${p.mS + p.mR ? `${balrow($t('Messages'), p.mS, p.mR)}` : ''}</div>
      <p class="faint">${$t`Violet : toi ; vert : ${P(name)}.`}${p.rtMe != null && p.rtThem != null ? ` ${$t`En médiane, tu réponds en ${esc(fmtDur(p.rtMe))} ; on te répond en ${esc(fmtDur(p.rtThem))}.`}` : ''}</p>
      ${p.sS + p.sR ? `<p class="faint sc-under">${$t`Snapchat n'exporte pas les Snaps envoyés non enregistrés en Souvenirs : tes envois sont donc sous-estimés.`}</p>` : ''}`;
    if (p.ser) {
      // 5.1.2 : série en cours = record → dit une seule fois ; sinon le record, puis la série en cours à part
      const same = p.serCur && p.serCur.n >= p.ser.n;
      h += `<h3 class="sec">${$t`Plus longue série`}</h3><div class="frow"><span class="pav fl">${FLAME}</span><div class="main"><div class="t">${$t`${pl(p.ser.n, 'jour', 'jours')} d'échanges de suite`}</div><div class="faint">${same ? `${$t`depuis le ${fdk(p.ser.from)}`} · <b class="lit">${$t`toujours en cours au dernier export`}</b>` : $t`du ${fdk(p.ser.from)} au ${fdk(p.ser.to)}`}</div></div></div>`;
      if (p.serCur && !same) h += `<div class="frow"><span class="pav fl">${FLAME}</span><div class="main"><div class="t">${$t`Série en cours : ${pl(p.serCur.n, 'jour', 'jours')}`}</div><div class="faint">${$t`depuis le ${fdk(p.serCur.from)}, au dernier export`}</div></div></div>`;
    }
    h += `<h3 class="sec">${$t`Repères`}</h3><div class="plist">
      <button class="frow" data-scday="${esc(Sc.dkOf(p.first))}"><div class="main"><div class="t">${$t`Premier échange dans tes exports`}</div><div class="faint">${$t`le ${esc(DAYF.format(new Date(p.first)))} à ${HM.format(new Date(p.first))}`}</div></div><div class="end">${$t`Journée ›`}</div></button>
      <button class="frow" data-scday="${esc(Sc.dkOf(p.last))}"><div class="main"><div class="t">${$t`Dernier échange`}</div><div class="faint">${$t`le ${esc(DAYF.format(new Date(p.last)))} à ${HM.format(new Date(p.last))}`}</div></div><div class="end">${$t`Journée ›`}</div></button></div>`;
    const det = [[$t('vidéos parmi les snaps'), p.sV], [$t('notes vocales'), p.voice], [$t('photos et vidéos en message'), p.media], [$t('appels'), p.calls], [$t('captures d\'écran de sa part'), p.shots]].filter(x => x[1]);
    if (det.length) h += `<p class="faint">${det.map(([l, v]) => `${n(v)} ${l}`).join(' · ')}.</p>`;
    h += `<h3 class="sec">${$t`Mois par mois`}</h3><div class="chart" id="sc-pm"></div><h3 class="sec">${$t`À quelle heure`}</h3>${hoursHTML(p.hours)}
      <div class="actions">${(p.cs || [p.c]).map((c, i) => `<button class="btn sm${i ? '' : ' pri'}" data-scconv="${esc(c)}">${p.cs ? `${$t`Discussion`} <span class="pii">@${esc(c)}</span>` : $t('Ouvrir la discussion')}</button>`).join('')}${ext(snapUrl(u), $t('Ouvrir dans Snapchat'))}</div>`;
    sh.body.innerHTML = h;
    fill(sh.body);
    drawBars($('#sc-pm', sh.body), p.months, $t('échanges'));
  }

  /* ---------- Discussion : messages et snaps, dans l'ordre du temps ---------- */
  const FAM_TXT = LG.keep(() => ({ N: $t('🎙 note vocale'), M: $t('📷 photo ou vidéo'), K: $t('autocollant'), S: $t('partage'), L: '📍 position', O: $t('élément') }));
  function rowOf(r, group, alias) {
    const t = r.tm + (r.ms || 0), hm = HM.format(new Date(t));
    if (r.v !== undefined && r.t === undefined) return `<div class="msg sys">${r.me ? $t('Snap envoyé') : $t('Snap reçu')} · ${r.v ? $t('vidéo') : $t('photo')} · ${hm}</div>`;
    if (r.t === 'X') return `<div class="msg sys">${r.me ? $t('Tu as fait une capture d\'écran') : `<b class="pii">${$t`${esc(alias(r.f))}</b> a fait une capture d'écran`}`} · ${hm}</div>`;
    if (r.t === 'E') return `<div class="msg sys">${$t`Message effacé · ${hm}`}</div>`;
    if (r.t === 'C') return `<div class="msg sys">${$t`📞 Appel${/MISS/i.test(r.ty || '') ? $t(' manqué') : ''} · ${hm}`}</div>`;
    if (r.t === 'Z') return `<div class="msg sys">${esc(String(r.ty || $t('statut')).replace(/^STATUS/, '').toLowerCase())} · ${hm}</div>`;
    const body = r.x ? esc(r.x) : `<i class="faint">${esc(FAM_TXT[r.t] || (r.t === 'T' ? $t('message non conservé') : $t('élément')))}</i>`;
    return `<div class="msg${r.me ? ' me' : ''}"><small>${!r.me && group ? esc(alias(r.f)) + ' · ' : ''}${hm}${r.sv ? $t(' · enregistré') : ''}</small>${body}</div>`;
  }
  async function convSheet(c, focus) {
    const A = st.agg, cv = A.convs[c] || [0, c, '', 0], group = !!cv[0];
    const title = cv[1] || (group ? $t('Groupe sans nom') : nameOf(cv[2] || c));
    const sh = sheet(title);
    sh.el.classList.add('pii-title');
    sh.body.innerHTML = `<p class="hint">${$t`Lecture de la discussion…`}</p>`;
    const R = await Sc.convRecords(S.db, c);
    const all = R.m.concat(R.s).sort((x, y) => x.tm - y.tm || (x.ms || 0) - (y.ms || 0));
    const nm = all.filter(r => r.t !== undefined && Sc.isMsgFam(r.t)).length, ns = R.s.length;
    let shown = Math.min(all.length, 150);
    if (focus) { const i = all.findIndex(r => r.t !== undefined && r.tm === focus[0] && r.h === focus[1]); if (i >= 0) shown = Math.max(shown, all.length - i + 20); }
    const alias = u => nameOf(u);
    const draw = () => {
      const part = all.slice(Math.max(0, all.length - shown));
      let html = '', day = '';
      for (const r of part) {
        const d = DAYF.format(new Date(r.tm));
        if (d !== day) { html += `<div class="day">${esc(d)}</div>`; day = d; }
        const isF = focus && r.t !== undefined && r.tm === focus[0] && r.h === focus[1];
        html += `<div class="mwrap${isF ? ' focus' : ''}">${rowOf(r, group, alias)}</div>`;
      }
      return html;
    };
    sh.body.innerHTML = `<div class="kv"><div><b>${n(nm)}</b><span>${$t`messages`}</span></div><div><b>${n(ns)}</b><span>${$t`snaps`}</span></div><div><b>${n(all.filter(r => r.me).length)}</b><span>${$t`de toi`}</span></div></div>
      <p class="faint">${all.length ? `${$t`Du ${fdm(all[0].tm)} au ${fdm(all[all.length - 1].tm)}.`} ` : ''}${$t`Seuls les messages que Snapchat a gardés ont un texte ; les autres apparaissent par leur genre. Les snaps n'ont pas de contenu, seulement leur date.`}</p>
      ${!group && cv[2] ? `<div class="actions"><button class="btn sm" data-scp="${esc(cv[2])}">${$t`Fiche de ${P(nameOf(cv[2]))}`}</button></div>` : ''}
      <div class="reader"><button class="btn sm full" data-scolder>${$t`Plus anciens`}</button><div class="msgs">${draw()}</div></div>`;
    const older = $('[data-scolder]', sh.body), box = $('.msgs', sh.body);
    older.classList.toggle('hidden', shown >= all.length);
    older.addEventListener('click', () => {
      const h0 = box.scrollHeight;
      shown = Math.min(all.length, shown + 200);
      box.innerHTML = draw();
      older.classList.toggle('hidden', shown >= all.length);
      sh.body.scrollTop += box.scrollHeight - h0;
    });
    const f = $('.focus', box);
    setTimeout(() => { if (f) f.scrollIntoView({ block: 'center' }); else sh.body.scrollTop = sh.body.scrollHeight; }, 350);
  }
  // Journée exacte : messages, snaps et Souvenirs, à l'heure du téléphone
  async function daySheet(dk) {
    const sh = sheet(dayTitle(dk));
    sh.el.classList.add('day-sheet');
    sh.body.innerHTML = `<p class="hint">${$t`Lecture de la journée…`}</p>`;
    const R = await Sc.dayRecords(S.db, dk), A = st.agg;
    const msgs = st.mode === 'snaps' ? [] : R.m, snaps = st.mode === 'msgs' ? [] : R.s;
    const all = msgs.concat(snaps).sort((x, y) => x.tm - y.tm || (x.ms || 0) - (y.ms || 0));
    const label = c => { const cv = A.convs[c]; return cv ? cv[1] || (cv[0] ? $t('Groupe') : nameOf(cv[2] || c)) : c; };
    const rows = all.map(r => {
      const isSnap = r.t === undefined, what = isSnap ? `${r.me ? $t('Snap envoyé') : $t('Snap reçu')} (${r.v ? $t('vidéo') : $t('photo')})` : r.x ? r.x : FAM_TXT[r.t] || (r.t === 'X' ? $t('capture d\'écran') : r.t === 'E' ? $t('message effacé') : r.t === 'C' ? $t('appel') : r.t === 'T' ? $t('message non conservé') : $t('statut'));
      return `<button class="frow drow" data-scconv="${esc(r.c)}"${isSnap ? '' : ` data-scfocus="${+r.tm || 0}|${esc(r.h)}"`}><span class="when num">${HM.format(new Date(r.tm + (r.ms || 0)))}</span><div class="main"><div class="t${r.x ? ' pii' : ''}">${esc(what)}</div><div class="faint">${r.me ? $t('toi') + ' → ' : ''}${P(label(r.c))}</div></div></button>`;
    });
    const nMem = R.mem.length, vid = R.mem.filter(r => r.v).length;
    sh.body.innerHTML = `<p class="faint">${all.length ? $t`${pl(snaps.length, 'snap', 'snaps')}, ${pl(msgs.length, 'message', 'messages')} ce jour-là` : $t('Ni snap ni message ce jour-là')}${$t`${st.mode !== 'all' ? ` ${$t`(filtre « ${esc(MODES.find(x => x[0] === st.mode)[1])} »)`}` : ''}. Heure du téléphone.`}</p>
      ${nMem ? `<div class="frow"><span class="pav">${GHOST}</span><div class="main"><div class="t">${pl(nMem, 'Souvenir enregistré', 'Souvenirs enregistrés')}</div><div class="faint">${[nMem - vid ? pl(nMem - vid, 'photo', 'photos') : '', vid ? pl(vid, 'vidéo', 'vidéos') : ''].filter(Boolean).join(', ')}${R.mem.some(r => r.lat != null) ? $t(' · avec un lieu') : ''}</div></div></div>` : ''}
      <div class="plist">${moreList(rows, 60)}</div>`;
  }

  /* ---------- Activité ---------- */
  const SECS = LG.keep(() => [['annees', $t('Années')], ['horloge', $t('Horloge')], ['snaps', $t('Snaps')], ['messages', $t('Messages')], ['souvenirs', $t('Souvenirs')], ['lieux', $t('Lieux')], ['amis', $t('Amis')], ['profil', $t('Profil')]]);
  function activity() {
    const A = st.agg, b = B(), m = st.mode;
    const secs = SECS.filter(([k]) => (k === 'souvenirs' || k === 'lieux' ? !!A.mem && (k === 'souvenirs' || A.mem.nPlaces) : k === 'amis' ? !!A.friends : k === 'profil' ? !!(A.profile || A.created) : k === 'snaps' ? A.snaps.n : k === 'messages' ? A.msgs.n : b && b.n));
    let h = `<div class="view sc"><h1 class="ttl">${$t`Activité`}</h1><p class="lede">${$t`Tes snaps et tes messages au fil des années et des heures, tes Souvenirs et leurs lieux, tes amis et ce que Snapchat sait de toi.`}</p>
      <div class="chips jump">${secs.map(([k, l]) => `<button class="chip" data-scjump="${k}">${l}</button>`).join('')}</div>`;
    if (b && b.n) {
      const ys = Object.keys(b.years).sort(), max = Math.max(1, ...ys.map(y => b.years[y])), Sy = A.B.snaps.years, My = A.B.msgs.years;
      h += `<div class="card" id="sc-annees"><h2>${$t`Année par année`}</h2><p class="faint">${m === 'all' ? $t('Snaps (violet) et messages (vert) chaque année.') : $t`${unitW(m).replace(/^./, c => c.toUpperCase())} chaque année.`}</p>
        <div class="hbars${m === 'all' ? ' duo' : ''}">${ys.map(y => `<div class="hb"><span class="hl">${y}</span><span class="ht">${m === 'all' ? `<i data-w="${(100 * (Sy[y] || 0)) / max}"></i><i class="mu" data-w="${(100 * (My[y] || 0)) / max}"></i>` : `<i data-w="${(100 * b.years[y]) / max}"></i>`}</span><span class="hv num">${n(b.years[y])}</span></div>`).join('')}</div>
        ${m === 'all' ? `<div class="legend"><span class="lv">${$t`Snaps`}</span><span class="lm">${$t`Messages`}</span></div>` : ''}
        <h3 class="sec">${$t`Mois par mois`}</h3><div class="chart" id="sca-m"></div>
        ${b.bestMonth ? `<p class="faint">${$t`Mois le plus chargé : ${esc(MF.format(new Date(b.bestMonth.ym + '-15T12:00:00')))} (${n(b.bestMonth.n)}).`}${b.bestDay ? ` ${$t`Journée record :`} <button class="lnk" data-scday="${esc(b.bestDay.dk)}">${esc(dayName(b.bestDay.dk))} (${n(b.bestDay.n)})</button>.` : ''}</p>` : ''}</div>`;
      const wd = b.wdays, maxW = Math.max(1, ...wd);
      h += `<div class="card" id="sc-horloge"><h2>${$t`Ton horloge`}</h2><p class="faint">${$t`Sur 24 heures (heure du téléphone).`}${b.nightTop ? ` ${$t`Ton complice de nuit (entre minuit et 5 h) :`} <button class="lnk" data-scp="${esc(b.nightTop[0])}">${P(b.nightTop[1])}</button>${$t`, ${n(b.nightTop[2])} échanges.`}` : ''}</p>${hoursHTML(b.hours)}
        <h3 class="sec">${$t`Jours de la semaine`}</h3>${hbars(U.DAYS.map((d, i) => [d, wd[i]]))}${wd.some(Boolean) ? `<p class="faint">${$t`Ton jour : le ${esc(LG.low(U.DAYS[wd.indexOf(maxW)]))}.`}</p>` : ''}
        <h3 class="sec">${$t`Jour × heure`}</h3>${heatHTML(b.heat, 'scheat', unitW(m))}</div>`;
    }
    // Snaps
    if (A.snaps.n) {
      const s = A.snaps, sent = s.sentI + s.sentV, recv = s.recvI + s.recvV;
      h += `<div class="card" id="sc-snaps"><h2>${$t`Tes snaps`}</h2><p class="faint">${$t`${pl(s.n, 'snap', 'snaps')} du ${fdm(s.first)} au ${fdm(s.last)}. Snapchat n'en livre que la date, l'ami et le genre : jamais l'image.`}</p>
        <div class="kv"><div><b>${n(recv)}</b><span>${$t`reçus`}</span></div><div><b>${n(sent)}</b><span>${$t`envoyés retrouvés`}</span></div><div><b>${$t`${sent + recv ? Math.round((100 * (s.sentV + s.recvV)) / (sent + recv)) : 0} %`}</b><span>${$t`de vidéos`}</span></div></div>
        ${U.K.why($t('Pourquoi « envoyés retrouvés »'), $t('Snapchat exporte tous les snaps reçus, mais presque aucun de ceux que tu envoies (seulement ceux enregistrés) : « envoyés retrouvés » n\'est qu\'un minimum.'))}
        <h3 class="sec">${$t`Photos et vidéos`}</h3>${hbars([[$t('Photos envoyées'), s.sentI], [$t('Vidéos envoyées'), s.sentV], [$t('Photos reçues'), s.recvI, 'mu'], [$t('Vidéos reçues'), s.recvV, 'mu']])}
        <div class="actions"><button class="btn sm" data-sctab="series">${$t`Séries`}</button><button class="btn sm" data-sctab="equilibre">${$t`Sans retour`}</button></div></div>`;
    }
    // Messages
    if (A.msgs.n) {
      const G = A.msgs, F = G.fam;
      h += `<div class="card" id="sc-messages"><h2>${$t`Tes messages`}</h2><p class="faint">${$t`${pl(G.n, 'message', 'messages')} du ${fdm(G.first)} au ${fdm(G.last)}${G.saved ? $t`, dont ${pl(G.saved, 'enregistré', 'enregistrés')} dans la discussion` : ''}. Statuts (captures, effacés, appels) comptés à part.`}</p>
        ${hbars(Object.keys(Sc.FAM_FR).filter(k => F[k]).map(k => [Sc.FAM_FR[k].replace(/^./, c => c.toUpperCase()), F[k]]))}
        <div class="kv">${[[G.calls, $t('appels')], [G.erased, $t('messages effacés')], [G.shotsMe, $t('captures d\'écran de ta part')], [G.shots.reduce((t, x) => t + x[2], 0), $t('captures par tes amis')], [G.wordsMe, $t('mots écrits par toi')]].filter(x => x[0]).slice(0, 6).map(([v, l]) => `<div><b>${n(v)}</b><span>${l}</span></div>`).join('')}</div>
        ${G.shots.length ? `<h3 class="sec">${$t`Qui fait des captures d'écran`}</h3><div class="plist">${moreList(G.shots.map(([u, nm, k]) => `<button class="frow" data-scp="${esc(u)}"><div class="main"><div class="t">${P(nm)}</div></div><div class="end num">${n(k)}</div></button>`), 5)}</div>` : ''}
        ${G.words.length ? `<h3 class="sec">${$t`Tes mots`}</h3><div class="words">${G.words.slice(0, 30).map(([w, v]) => `<button class="word" data-scsearch="${esc(w)}">${esc(w)} <b>${n(v)}</b></button>`).join('')}</div>` : ''}
        ${G.emos.length ? `<h3 class="sec">${$t`Tes émojis`}</h3><div class="emos">${G.emos.slice(0, 12).map(([e, v]) => `<div><span class="e">${esc(U.emoShow(e))}</span><b>${n(v)}</b></div>`).join('')}</div>` : ''}
        ${G.longest ? `<h3 class="sec">${$t`Le plus long`}</h3><button class="frow" data-scconv="${esc(G.longest.c)}" data-scfocus="${+G.longest.tm || 0}|${esc(G.longest.h)}"><div class="main"><div class="t">${pl(G.longest.n, 'caractère', 'caractères')}, ${G.longest.me ? $t('de toi') : $t('reçu')}</div><div class="faint">${$t`le ${fdm(G.longest.tm)}`}${G.longest.u ? ` · ${$t`avec ${P(nameOf(G.longest.u))}`}` : ''}</div></div><div class="end">${$t`Lire ›`}</div></button>` : ''}
        ${(A.groups || []).length ? `<div class="actions"><button class="btn sm" data-sctab="groupes">${$t`Groupes (${n(A.groups.length)})`}</button></div>` : ''}</div>`;
    }
    // Souvenirs
    if (A.mem) {
      const Mm = A.mem, ys = Object.keys(Mm.years).sort();
      h += `<div class="card" id="sc-souvenirs"><h2>${$t`Tes Souvenirs`}</h2><p class="faint">${$t`${pl(Mm.n, 'Souvenir', 'Souvenirs')} du ${fdm(Mm.first)} au ${fdm(Mm.last)}. Miroir ne lit que leur liste (date, genre, lieu) : ni les photos ni les liens de téléchargement.`}</p>
        <div class="kv"><div><b>${n(Mm.img)}</b><span>${$t`photos`}</span></div><div><b>${n(Mm.vid)}</b><span>${$t`vidéos`}</span></div><div><b>${n(Mm.n - Mm.noLoc)}</b><span>${$t`avec un lieu`}</span></div></div>
        ${hbars(ys.map(y => [y, Mm.years[y]]))}<h3 class="sec">${$t`Mois par mois`}</h3><div class="chart" id="scm-m"></div>
        ${Mm.bestDay ? `<p class="faint">${$t`Journée record :`} <button class="lnk" data-scday="${esc(Mm.bestDay.dk)}">${esc(dayName(Mm.bestDay.dk))}</button>, ${pl(Mm.bestDay.n, 'Souvenir', 'Souvenirs')}.</p>` : ''}
        <h3 class="sec">${$t`À quelle heure`}</h3>${hoursHTML(Mm.hours)}</div>`;
      if (Mm.nPlaces) h += placesHTML(Mm);
    }
    // Amis
    if (A.friends) {
      const F = A.friends, ys = Object.keys(F.byYear).sort();
      h += `<div class="card" id="sc-amis"><h2>${$t`Tes amis`}</h2><p class="faint">${$t`${pl(F.n, 'ami', 'amis')} au ${fdk(F.date)}. Année de l'ajout et façon dont vous vous êtes ajoutés.`}</p>
        ${ys.length ? `<h3 class="sec">${$t`Ajoutés chaque année`}</h3>${hbars(ys.map(y => [y, F.byYear[y]]))}` : ''}
        <h3 class="sec">${$t`Comment vous vous êtes ajoutés`}</h3>${hbars(F.bySrc.map(([l, v]) => [$x(l), v]))}
        ${F.oldest.length ? `<h3 class="sec">${$t`Tes plus anciens amis`}</h3><div class="plist">${moreList(F.oldest.map(f => `<button class="frow" data-scp="${esc(f[0])}"><div class="main"><div class="t">${P(f[1])}</div><div class="faint">${$t`depuis le ${fdm(f[2])} · ${esc($x(f[3]))}`}</div></div><div class="end">${$t`Fiche ›`}</div></button>`), 5)}</div>` : ''}
        ${F.silent.length ? `<p class="faint">${$t`${pl(F.silent.length, 'ami', 'amis')} sans aucun snap ni message dans tes exports.`}</p>` : ''}
        <div class="actions"><button class="btn sm" data-sctab="tous">${$t`Tous tes amis`}</button>${F.hist.length || F.deleted.length || F.blocked.length ? `<button class="btn sm" data-sctab="historique">${$t`Historique`}</button>` : ''}</div></div>`;
    }
    // Profil : ce que Snapchat sait
    if (A.profile || A.created) {
      const Pr = A.profile || {};
      h += `<div class="card" id="sc-profil"><h2>${$t`Ce que Snapchat sait de toi`}</h2><p class="faint">${$t`D'après les fichiers de profil de ton dernier export. Miroir n'en garde pas l'e-mail, le téléphone, la date de naissance ni les adresses IP.`}</p>
        <div class="kv">${A.created ? `<div><b>${esc(new Date(A.created).getFullYear())}</b><span>${$t`compte créé le ${fdm(A.created)}`}</span></div>` : ''}${Pr.score ? `<div><b>${n(Pr.score)}</b><span>${$t`Score Snap`}</span></div>` : ''}${A.friends ? `<div><b>${n(A.friends.n)}</b><span>${$t`amis`}</span></div>` : ''}</div>
        ${Pr.eng && Pr.eng.length ? `<h3 class="sec">${$t`Ton activité selon Snapchat`}</h3><div class="sublist">${Pr.eng.map(([l, v]) => `<div class="srow"><span>${esc($x(l).replace(/^./, c => c.toUpperCase()))}</span><span class="end num">${n(v)}</span></div>`).join('')}</div>` : ''}
        ${Pr.interests && Pr.interests.length ? `<h3 class="sec">${$t`Centres d'intérêt qu'il t'attribue`}</h3><div class="words">${Pr.interests.map(LX.puce).join('')}</div>${U.K.noteLX(Pr.interests)}` : ''}</div>`;
    }
    h += '</div>';
    main.innerHTML = h;
    fill(main);
    placeHourLabels(main);
    const bx = $('#sca-m');
    if (bx && b) drawBars(bx, b.months, unitW(m));
    const bm = $('#scm-m');
    if (bm && A.mem) drawBars(bm, A.mem.months, $t('Souvenirs'));
  }
  // Lieux des Souvenirs : rayon d'action autour du lieu habituel (distance en échelle logarithmique, direction réelle)
  function radarSVG(Mm) {
    const W = 320, C = W / 2, R = 136, maxKm = Math.max(1, Mm.maxKm), top = [10, 100, 1000, 10000, 20040].find(k => k >= maxKm) || 20040;
    const rad = km => (R * Math.log10(1 + km)) / Math.log10(1 + top);
    let g = '';
    // Graduations sur la diagonale sud-est, loin des points cardinaux
    for (const k of [1, 10, 100, 1000, 10000].filter(k => k <= top)) { const r = rad(k), d = r * Math.SQRT1_2; g += `<circle cx="${C}" cy="${C}" r="${r.toFixed(1)}" class="ring"/><text x="${(C + d + 3).toFixed(1)}" y="${(C + d + 11).toFixed(1)}" class="rl">${$t`${n(k)}\u202fkm`}</text>`; }
    g += `<text x="${C}" y="14" class="card-n" text-anchor="middle">N</text><text x="${W - 6}" y="${C + 4}" class="card-n" text-anchor="end">E</text><text x="${C}" y="${W - 4}" class="card-n" text-anchor="middle">S</text><text x="6" y="${C + 4}" class="card-n">O</text>`;
    const maxN = Math.max(1, ...Mm.places.map(p => p[2]));
    const dots = Mm.places.filter(p => p[3] > 0.5).map(p => { const r = rad(p[3]), a = (p[4] * Math.PI) / 180, x = C + r * Math.sin(a), y = C - r * Math.cos(a); return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(2.5 + 5 * Math.sqrt(p[2] / maxN)).toFixed(1)}" class="pt"/>`; }).join('');
    return `<svg class="radar" viewBox="0 0 ${W} ${W}" role="img" aria-label="${$t`Lieux de tes Souvenirs autour de ton lieu habituel : distance et direction`}">${g}${dots}<circle cx="${C}" cy="${C}" r="6" class="home"/></svg>`;
  }
  function placesHTML(Mm) {
    const far = Mm.far.map(p => `<div class="frow"><div class="main"><div class="t">${km(p[3])}</div><div class="faint">${pl(p[2], 'Souvenir', 'Souvenirs')} · ${U.K.range(p[4], p[5])} · <span class="pii mono">${esc(p[0])}, ${esc(p[1])}</span></div></div><div class="end">${ext(mapUrl(p[0], p[1]), $t('Carte'))}</div></div>`);
    const trips = Mm.trips.map(t => `<button class="frow" data-scday="${esc(t[0])}"><div class="main"><div class="t">${U.K.cap(t[0] === t[1] ? $t`le ${fdk(t[0])}` : $t`du ${fdk(t[0])} au ${fdk(t[1])}`)}</div><div class="faint">${$t`${pl(t[3], 'Souvenir', 'Souvenirs')} · jusqu'à ${km(t[4])}`}</div></div><div class="end">${$t`Journée ›`}</div></button>`);
    return `<div class="card" id="sc-lieux"><h2>${$t`Lieux de tes Souvenirs`}</h2><p class="faint">${$t`Ton lieu habituel : celui où tu as enregistré des Souvenirs le plus de jours différents (${pl(Mm.home.nd, 'jour', 'jours')}). Autour, chaque point est un lieu, dans sa vraie direction. La distance suit une échelle qui s'élargit (1, 10, 100, 1\u202f000\u202fkm).`}</p>
      <div class="radar-box">${radarSVG(Mm)}</div>
      <div class="kv"><div><b>${n(Mm.nPlaces)}</b><span>${$t`lieux différents (à 2 km près)`}</span></div><div><b>${km(Mm.maxKm)}</b><span>${$t`le plus loin`}</span></div><div><b>${n(Mm.nTrips)}</b><span>${$t`escapades à plus de 50 km`}</span></div></div>
      ${far.length ? `<h3 class="sec">${$t`Les plus loin de chez toi`}</h3><div class="plist">${moreList(far, 4)}</div>` : ''}
      ${trips.length ? `<h3 class="sec">${$t`Tes escapades`}</h3><div class="plist">${moreList(trips, 5)}</div>` : ''}
      <p class="faint">${Mm.noLoc ? `${$t`${pl(Mm.noLoc, 'Souvenir', 'Souvenirs')} sans lieu.`} ` : ''}${$t`Les coordonnées ne quittent pas le téléphone ; « Carte » ouvre OpenStreetMap dans ton navigateur, seulement si tu appuies dessus.`}</p></div>`;
  }

  /* ---------- Anecdotes ---------- */
  function anecdotesView() {
    const key = st.mode + '|' + (st.agg.at || 0);
    if (!st.an || st.an.key !== key) { const facts = Sc.anecdotes(st.agg, st.mode); st.an = { key, facts, order: shuffle(facts.map((_, i) => i)), pos: 0 }; }
    main.innerHTML = `<div class="view" id="anec"><h1 class="ttl">${$t`Anecdotes`}</h1><p class="lede">${$t`Des faits tirés de tes exports Snapchat. Rien n'est estimé ni inventé.`}</p><section class="anec" aria-live="polite">${U.K.factHTML(st.an, FACT)}</section></div>`;
  }
  const curFact = () => U.K.factOf(st.an);
  const FACT = LG.keep(() => ({ none: $t('Pas encore assez de données pour une anecdote avec ce filtre.'), src: 'data-scfsrc', share: 'data-scanec="share"', next: 'data-scanec="next"', txt: { person: $t('Voir la fiche'), day: $t('Voir la journée'), tab: $t('Voir le détail'), list: $t('Voir la liste'), group: $t('Ouvrir le groupe'), search: $t('Chercher') } }));
  function factSource() {
    const f = curFact(), s0 = f && f.src;
    if (!s0) return;
    if (s0.person) return personSheet(s0.person);
    if (s0.day) return daySheet(s0.day);
    if (s0.group) return convSheet(s0.group);
    if (s0.search) return openSearch(s0.search);
    if (s0.list) { st.tab2 = s0.list === 'noBack' ? 'equilibre' : s0.list === 'silent' ? 'tous' : 'historique'; return U.go('relations'); }
    if (s0.tab) return jump(s0.tab);
  }
  function jump(sec) {
    const go2 = () => { const el = document.getElementById('sc-' + sec); if (el) el.scrollIntoView({ block: 'start' }); };
    if (S.view !== 'activite') { U.go('activite'); setTimeout(go2, 60); } else go2();
  }

  /* ---------- Recherche globale : messages écrits, amis, groupes ---------- */
  const pubList = () => ((st.agg.profile && st.agg.profile.interests) || []).map(t => [t, 'sujet']);
  function openSearch(q0) {
    if (!hasData()) return toast($t("Importe d'abord une archive Snapchat."));
    return U.K.search({ p: 'scs', st, title: $t('Rechercher dans Snapchat'), ph: $t('Mot d\'un message, ami, groupe'), kinds: [['all', $t('Tout')], ['0', $t('Messages')], ['1', $t('Amis')], ['2', $t('Groupes')], ...(pubList().length ? [['pub', $t('Publicité')]] : [])], pubs: pubList,
      load: () => Sc.loadCorpus(S.db), idle: C => $t`${n(C.msgs.length)} messages écrits, ${n(C.people.length)} amis, ${n(C.groups.length)} groupes.`, draw: found }, q0);
  }
  async function found(G, C, plan) {
    const A = st.agg, label = c => { const cv = A.convs[c]; return cv ? cv[1] || (cv[0] ? $t('Groupe') : nameOf(cv[2] || c)) : c; };
    // Messages : le texte d'origine (accents compris) est relu dans la base, pour les 60 plus récents
    const refs = G(0).map(i => C.msgs[i]).sort((x, y) => y[1] - x[1]);
    const recs = await Promise.all(refs.slice(0, 60).map(m => E.getOne(S.db, 'scm', [Sc.ACC, m[0], m[1], m[2]])));
    let h = '';
    if (refs.length) h += group($t('Messages'), refs.length, refs.slice(0, 60).map((m, i) => { const r = recs[i]; return r ? `<button class="frow cmt" data-scconv="${esc(m[0])}" data-scfocus="${+m[1] || 0}|${esc(m[2])}"><div class="main"><div class="t pii">${hlText(r.x || '', plan)}</div><div class="faint">${m[3] ? $t('toi') + ' · ' : ''}${P(label(m[0]))} · ${fdtm(m[1])}</div></div></button>` : ''; }).filter(Boolean), refs.length > 60 ? $t('Les 60 plus récents ; précise ta recherche pour les autres.') : '');
    if (G(1).length) h += group($t('Amis'), G(1).length, G(1).map(i => C.people[i]).map(u => `<button class="frow" data-scp="${esc(u)}"><div class="main"><div class="t pii">${hlText(nameOf(u), plan)}</div><div class="faint pii">@${hlText(u, plan)}</div></div><div class="end">${$t`Fiche ›`}</div></button>`));
    if (G(2).length) h += group($t('Groupes'), G(2).length, G(2).map(i => C.groups[i]).map(c => `<button class="frow" data-scconv="${esc(c)}"><div class="main"><div class="t pii">${hlText(label(c), plan)}</div></div><div class="end">${$t`Ouvrir ›`}</div></button>`));
    return h;
  }

  /* ---------- Réglages et import ---------- */
  // Réglages : ce que déplie la ligne de cette plateforme
  function settingsHTML() {
    if (!st.acc) return '';
    return U.K.imports({ acc: st.acc, a: 'sc', label: 'Snapchat', line: i => `${$t`+${n(i.added.m)} messages, +${n(i.added.s)} snaps, +${n(i.added.mem)} Souvenirs${i.friends != null ? ` · ${$t`liste de ${pl(i.friends, 'ami', 'amis')}`}` : ''}`}${i.media ? ` · ${pl(i.media, 'fichier ignoré', 'fichiers ignorés')} (${size(i.mediaSize)})` : ''}` });
  }
  function resultHTML(r) {
    const L = [];
    if (r.seen.m || r.added.m) L.push($t`Discussions : ${n(r.added.m)} messages ajoutés${r.known.m ? $t`, ${n(r.known.m)} déjà connus` : ''}`);
    if (r.seen.s || r.added.s) L.push($t`Snaps : ${n(r.added.s)} ajoutés${r.known.s ? $t`, ${n(r.known.s)} déjà connus` : ''}`);
    if (r.seen.mem || r.added.mem) L.push($t`Souvenirs : ${n(r.added.mem)} ajoutés${r.known.mem ? $t`, ${n(r.known.mem)} déjà connus` : ''} (liste seulement, sans les photos ni les liens)`);
    if (r.friends != null) L.push($t`Liste d'amis : ${pl(r.friends, 'ami', 'amis')}, datée du ${fdk(r.date)}`);
    if (!r.files.chat && !r.files.snap) L.push($t("Ni discussions ni snaps dans cette archive : dans « Mes données », coche « Historique des discussions » (Chat History)"));
    if (r.media) L.push($t`${pl(r.media, 'fichier ignoré sans être ouvert', 'fichiers ignorés sans être ouverts')} (photos, vidéos, pages web : ${size(r.mediaSize)})`);
    if (r.other) L.push($t`${pl(r.other, 'autre fichier de données pas encore analysé', 'autres fichiers de données pas encore analysés')} (positions, Bitmoji, recherches…)`);
    if (r.older) L.push($t('Archive plus ancienne que la dernière importée : rien de remplacé, seuls les éléments manquants ont été ajoutés'));
    L.push(...U.badLines(r));
    return `<div class="res">${$t`<b>Snapchat</b>${r.user ? ` · <span class="pii">@${esc(r.user)}</span>` : ''} · export du ${esc(fdk(r.date))} · ${pl(r.parts, 'fichier', 'fichiers')} (${size(r.size)})`}<br><span class="faint">${L.map(esc).join('<br>')}</span></div>`;
  }

  /* ---------- Clics ---------- */
  async function click(t) {
    const g = sel => t.closest(sel);
    let x;
    if ((x = g('[data-scconv]'))) { const f = x.dataset.scfocus ? x.dataset.scfocus.split('|') : null; convSheet(x.dataset.scconv, f ? [+f[0], f[1]] : null); return true; }
    if ((x = g('[data-scalias]'))) { const [from, to] = x.dataset.scalias.split('|'); await setAlias(from, to); return true; }
    if ((x = g('[data-scunalias]'))) { await setAlias(x.dataset.scunalias, null); return true; }
    if ((x = g('[data-scpick]'))) { aliasPicker(x.dataset.scpick); return true; }
    if ((x = g('[data-scp]'))) { personSheet(x.dataset.scp); return true; }
    if ((x = g('[data-scday]'))) { daySheet(x.dataset.scday); return true; }
    if ((x = g('[data-sclist]'))) { st.tab2 = x.dataset.sclist === 'hist' ? 'historique' : x.dataset.sclist; U.go('relations'); return true; }
    if ((x = g('[data-sctab]'))) { st.tab2 = x.dataset.sctab; st.q = ''; for (const s of U.sheets().slice()) s.close(); if (S.view !== 'relations') U.go('relations'); else { main.scrollTop = 0; friendsView(); } return true; }
    if ((x = g('[data-scsort]'))) { st.sort = x.dataset.scsort; friendsView(); return true; }
    if ((x = g('[data-scjump]'))) { jump(x.dataset.scjump); return true; }
    if ((x = g('[data-scsearch]'))) { openSearch(x.dataset.scsearch); return true; }
    if ((x = g('[data-scotd]'))) { const v = +x.dataset.scotd; st.off = v === 0 ? 0 : st.off + v; const c = $('#scotd'); if (c) c.innerHTML = otdHTML(); return true; }
    if (g('[data-scfsrc]')) { factSource(); return true; }
    if ((x = g('[data-scanec]'))) {
      if (x.dataset.scanec === 'share') { const f = curFact(); if (f) U.shareFact(Object.assign({}, f, { id: 'snap-' + f.id })); return true; }
      U.K.nextFact(st.an, FACT);
      return true;
    }
    if (g('[data-screcalc]')) { const r = await U.runTask('aggregate', { accs: [], mods: ['snapchat'] }, { phase: 'final' }); toast(r && r.error ? $t`Recalcul impossible : ${$x(r.error)}` : $t('Statistiques Snapchat recalculées')); U.render(); return true; }
    if (g('[data-scwipe]')) {
      const ok = await U.dialog({ title: $t('Effacer Snapchat ?'), text: $t('Discussions, snaps, Souvenirs, listes d\'amis et profil Snapchat sont supprimés de ce téléphone. Instagram et YouTube ne bougent pas. Impossible à annuler, sauf avec une sauvegarde.'), buttons: [{ label: $t('Effacer'), value: true, cls: 'danger' }, { label: $t('Annuler'), value: false }] });
      if (!ok) return true;
      const r = await U.runTask('mod', { plat: 'snapchat', op: 'wipe' }, { phase: 'final', show: false });
      toast(r && r.error ? $t`Effacement impossible : ${$x(r.error)}` : $t('Snapchat effacé'));
      U.go('reglages');
      return true;
    }
    return false;
  }
  main.addEventListener('input', e => { if (e.target.id === 'scq') { st.q = e.target.value; drawList(); } });

  /* ---------- Guide de démarrage : les écrans propres à Snapchat ---------- */
  const ACCOUNTS = 'https://accounts.snapchat.com/';
  const guide = LG.keep(() => [
    { mood: 'pensif', h: $t('Demande ton archive à Snapchat'), body: () => `<ol class="g-steps"><li>${$t`Dans Snapchat, touche ton Bitmoji, puis la roue <b>Paramètres</b>, puis <b>Mes données</b>. Ou, depuis le navigateur : bouton ci-dessous, puis <b>Mes données</b>.`}</li>
      <li>${$t`Coche <b>Informations utilisateur</b> (amis, profil) et <b>Historique des discussions</b> (discussions et snaps).`}</li>
      <li>${$t`Facultatif : <b>Exporter vos souvenirs</b>, pour leurs dates et leurs lieux. L'archive devient lourde (photos et vidéos) : Miroir n'en lit que la liste.`}</li></ol>
      <a class="btn full" data-guide-snap href="${ACCOUNTS}" target="_blank" rel="noopener noreferrer">${$t`Ouvrir le site de Snapchat`}</a><p class="faint">${$t`Il s'ouvre dans ton navigateur, sur le site de Snapchat. Miroir n'y a pas accès.`}</p>` },
    { mood: 'surpris', h: $t('Les deux bons réglages'), body: () => `<div class="g-choice"><div><span class="g-ok" aria-hidden="true">✓</span><b>${$t`« Exporter des fichiers JSON »`}</b><span class="faint">${$t`indispensable : sans lui, Snapchat n'envoie que des pages web, et Miroir le dira sans rien importer`}</span></div></div>
      <div class="g-choice"><div><span class="g-ok" aria-hidden="true">✓</span><b>${$t`Plage de dates : désactivée`}</b><span class="faint">${$t`pour tout recevoir. Snapchat ne garde de toute façon qu'une partie des snaps et des discussions : refais un export de temps en temps, Miroir additionne les tranches sans doublon.`}</span></div></div>
      <p>${$t`Confirme ton adresse e-mail et envoie : Snapchat prévient quand l'archive est prête (quelques heures, parfois plus), à télécharger depuis « Voir les exportations ».`}</p>` },
    { mood: 'fier', h: $t('Importe le .zip tel quel'), body: () => `<p>${$t`Télécharge le fichier <b>mydata~….zip</b> et importe-le ici <b>sans le décompresser</b>. S'il y a plusieurs parties, sélectionne-les toutes d'un coup : Miroir ne lit que le dossier`} <span class="mono">${$t`json`}</span>${$t`, jamais les photos ni les vidéos.`}</p>
      <p class="faint">${$t`Tu peux aussi importer un seul fichier, comme`} <span class="mono">${$t`chat_history.json`}</span> ${$t`ou`} <span class="mono">${$t`friends.json`}</span>${$t`. Chaque nouvel export ajoute sa liste d'amis datée : Miroir montre qui est arrivé et qui est parti entre deux.`}</p>
      ${S.installEvt ? `<button class="btn" data-guide-install>${$t`Installer Miroir`}</button>` : ''}` },
  ]);

  /* Résumé à partager (cards.js) : des nombres, des dates et des libellés fixes, jamais un nom ni un texte venu de l'archive. tiles : [nombre, au
   * singulier, au pluriel] */
  function resume() {
    const A = st.agg, b = A.B.all, s = A.B.snaps, m = A.B.msgs, fl = A.series && A.series[0];
    return { n: b.n, label: word(b.n, 'snap ou message échangé', 'snaps et messages échangés'), per: $t`du ${fdm(b.first)} au ${fdm(b.last)}`, months: b.months, hours: b.hours, note: $t('Snapchat n\'exporte presque aucun snap envoyé : ils manquent au total.'),
      tiles: [[s ? s.recv : 0, $k('snap reçu'), $k('snaps reçus')], [m ? m.sent : 0, $k('message envoyé'), $k('messages envoyés')], [m ? m.recv : 0, $k('message reçu'), $k('messages reçus')], [fl ? fl[2] : 0, $k('jour de suite, mon record'), $k('jours de suite, mon record')], [A.friends ? A.friends.n : 0, $k('ami'), $k('amis')], [A.mem ? A.mem.n : 0, $k('Souvenir'), $k('Souvenirs')]] };
  }

  return { id: 'snapchat', label: 'Snapchat', nav, sens, resume, me: () => [st.acc.user, st.acc.name], get switchLabel() { return $t('Snaps ou messages'); }, load, hasData, summary, switchOpts, setFilter, view, click, openSearch, settingsHTML, resultHTML, guide, personSheet, daySheet, convSheet, cardRows: year => (hasData() ? Sc.cardRows(st.agg, year) : []) };
}
snapchatUI.VERSION = '5.5.0';
if (typeof self !== 'undefined') (self.MIROIR_UI = self.MIROIR_UI || {}).snapchat = snapchatUI;
