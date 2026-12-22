/* Miroir 5.1 — module Snapchat (interface).
 * Créé au lancement par app.js avec la boîte à outils commune (U) et les fonctions du moteur Snapchat (Sc).
 * 4 onglets : Accueil, Amis, Activité, Anecdotes ; filtre rapide en haut : Tout / Snaps / Messages.
 * Tout ce qui nomme une personne, un pseudo, un groupe, un texte ou un lieu porte la classe pii :
 * le mode discret le floute, les chiffres et graphiques restent lisibles. */
function snapchatUI(U, Sc) {
  'use strict';
  const { S, E, $, $$, esc, n, pl, fd, fdt, size, DAYF, MF, ICON, main, sheet, toast, applyWidths, drawBars, heatHTML, placeHourLabels, moreList, avatar } = U;
  const st = (S.P.snapchat = { acc: null, agg: null, mode: 'all', tab2: 'top', sort: 'az', off: 0, an: null, corpus: null, vocab: null, kind: 'all' });
  const MODES = [['all', 'Tout'], ['snaps', 'Snaps'], ['msgs', 'Messages']];
  const B = () => (st.agg && st.agg.B && st.agg.B[st.mode]) || null;
  const fdm = tm => (tm ? fd(tm / 1000) : 'date inconnue');
  const fdtm = tm => (tm ? fdt(tm / 1000) : 'date inconnue');
  const fdk = k => (k ? fd(new Date(k + 'T12:00:00').getTime() / 1000) : '—');
  const HM = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' });
  const DMF = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long' });
  const dayTitle = dk => { const t = DAYF.format(new Date(dk + 'T12:00:00')); return t.charAt(0).toUpperCase() + t.slice(1); };
  const P = s => `<span class="pii">${esc(s)}</span>`;
  const unitW = m => (m === 'snaps' ? 'snaps' : m === 'msgs' ? 'messages' : 'snaps et messages');
  const unit = (m, k) => (m === 'snaps' ? pl(k, 'snap', 'snaps') : m === 'msgs' ? pl(k, 'message', 'messages') : pl(k, 'échange', 'échanges'));
  const GHOST = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M12 3.5c3 0 4.8 2.2 4.8 5v2.2l2.2-.6-.6 1.6-1.9.8c.5 1.6 1.9 2.8 3.5 3.3-.6.8-1.9 1-2.9 1.1l-.4 1.3c-1.2-.2-2.4.1-3.4.8-.6.4-1.1.6-1.3.6s-.7-.2-1.3-.6c-1-.7-2.2-1-3.4-.8l-.4-1.3c-1-.1-2.3-.3-2.9-1.1 1.6-.5 3-1.7 3.5-3.3l-1.9-.8-.6-1.6 2.2.6V8.5c0-2.8 1.8-5 4.8-5z"/></svg>';
  const FLAME = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21c-3.9 0-6.5-2.6-6.5-6.1 0-3.4 2.4-5.4 3.6-8.4.4 1.9 1.3 3.1 2.6 3.7.1-2.9 1.4-5.3 3.4-6.7-.2 3 1.4 4.8 2.6 6.6.8 1.3 1.3 2.7 1.3 4.6 0 3.6-3 6.3-7 6.3z"/><path d="M12 21c-1.6 0-2.8-1.1-2.8-2.7 0-1.8 1.6-2.8 2.2-4.4.9.9 3.4 2.4 3.4 4.4 0 1.6-1.2 2.7-2.8 2.7z"/></svg>';
  const ext = (href, label) => `<a class="ext" href="${esc(href)}" target="_blank" rel="noopener noreferrer">${esc(label)} ↗</a>`;
  const snapUrl = u => 'https://www.snapchat.com/add/' + encodeURIComponent(u);
  const mapUrl = (la, lo) => `https://www.openstreetmap.org/?mlat=${la}&mlon=${lo}#map=12/${la}/${lo}`;
  const applyHeights = root => { $$('[data-hh]', root).forEach(e => { e.style.height = Math.max(0, Math.min(100, +e.dataset.hh)) + '%'; }); };
  const fill = root => { applyWidths(root); applyHeights(root); };
  // Une personne : son nom en avant (celui de la liste d'amis), le pseudo dessous
  const nameOf = u => { const p = st.agg && st.agg.P && st.agg.P[u]; if (p && p.name) return p.name; const f = st.agg && st.agg.friends && st.agg.friends.list.find(x => x[0] === u); return (f && f[1]) || u; };
  const who = (u, name) => { name = name || nameOf(u); return `<div class="t">${P(name)}</div>${name !== u ? `<div class="s"><span class="pii">@${esc(u)}</span></div>` : ''}`; };
  const fmtDur = ms => (ms == null ? '' : U.fmtDur(Math.round(ms / 1000)));
  // Distances : au kilomètre près au-delà de 10 km, à 100 m près en dessous
  const km = x => (x >= 10 ? n(Math.round(x)) : String(Math.round(x * 10) / 10).replace('.', ',')) + '\u202fkm';

  /* ---------- Données ---------- */
  async function load() {
    const r = await Sc.load(S.db);
    st.acc = r ? r.acc : null; st.agg = r ? r.agg : null;
    st.mode = MODES.some(m => m[0] === S.ui.scm) ? S.ui.scm : 'all';
    st.an = null; st.corpus = null; st.vocab = null;
  }
  const hasData = () => !!(st.acc && st.agg);
  function summary() {
    if (!hasData()) return 'Pas encore importé';
    const A = st.agg.B.all, F = st.agg.friends;
    const parts = [];
    if (A.n) parts.push(pl(A.n, 'snap ou message', 'snaps et messages'));
    if (F) parts.push(pl(F.n, 'ami', 'amis'));
    if (st.agg.mem) parts.push(pl(st.agg.mem.n, 'Souvenir', 'Souvenirs'));
    return parts.join(' · ') || 'Archive sans discussions ni amis';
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
  const nav = { accueil: ['Accueil'], relations: ['Amis'], activite: ['Activité'], anecdotes: ['Anecdotes'] };
  function view(v) {
    if (!hasData()) { main.innerHTML = `<div class="view empty"><p>Rien à refléter ici pour l'instant : pas encore de données Snapchat.</p><p><button class="btn pri" data-act="pick">${ICON.upload}Importer mon archive Snapchat</button></p></div>`; return; }
    ({ accueil: home, relations: friendsView, activite: activity, anecdotes: anecdotesView })[v]();
  }

  /* ---------- Accueil ---------- */
  // Barre partagée toi / l'autre (violet : toi ; vert : l'autre)
  const split = (a, b) => { const t = Math.max(1, a + b); return `<span class="split" role="img" aria-label="${n(a)} de toi, ${n(b)} de l'autre"><i class="me" data-w="${(100 * a) / t}"></i><i class="th" data-w="${(100 * b) / t}"></i></span>`; };
  function home() {
    const A = st.agg, b = B(), m = st.mode;
    let h = '<div class="view sc">' + U.backupReminder();
    const acc = st.acc, whoMe = acc.name || acc.user ? `${acc.name ? P(acc.name) : ''}${acc.user ? ` <span class="pii faint">@${esc(acc.user)}</span>` : ''}` : '';
    h += `<div class="hero"><div class="who"><span class="badge acc">Snapchat</span>${whoMe}</div>`;
    if (b && b.n) h += `${U.bigNum(b.n)}<div class="sub">${unitW(m)} échangés · du ${fdm(b.first)} au ${fdm(b.last)}</div></div>`;
    else h += `${U.bigNum(0)}<div class="sub">${m === 'snaps' ? 'snap' : m === 'msgs' ? 'message' : 'snap ni message'} dans tes exports${m !== 'all' ? ' avec ce filtre' : ''}</div></div>`;
    const Hs = A.friends && A.friends.hist && A.friends.hist[A.friends.hist.length - 1];
    if (Hs) h += `<button class="change" data-sclist="hist"><span>Entre le ${fdk(Hs.from)} et le ${fdk(Hs.to)} : <b class="plus">+${n(Hs.plus.length)}</b> ami${Hs.plus.length > 1 ? 's' : ''}, <b class="minus">−${n(Hs.minus.length)}</b></span></button>`;
    const tiles = [], r0 = b && b.ranks[0], fl = A.series && A.series[0];
    if (r0) tiles.push(`<button class="tile" data-scp="${esc(r0[0])}"><span class="l">Ami n° 1</span><span class="v vt">${P(r0[1])}</span><span class="d">${unit(m, r0[2])}</span></button>`);
    if (fl) tiles.push(`<button class="tile" data-scp="${esc(fl[0])}"><span class="l">Plus longue série</span><span class="v">${n(fl[2])} <span class="faint">jours</span></span><span class="d">avec ${P(fl[1])}${fl[5] ? ' · en cours' : ''}</span></button>`);
    // Envoyés / reçus (5.1.2) : Snapchat n'exporte presque aucun snap envoyé (seuls ceux enregistrés). Les messages, eux,
    // sont exportés dans les deux sens : la part « venue de toi » ne se calcule que sur eux ; pour les snaps, seul le reçu est sûr.
    const bm = A.B && A.B.msgs, bs = A.B && A.B.snaps;
    if (m !== 'snaps' && bm && bm.n) tiles.push(`<button class="tile" data-scjump="messages"><span class="l">Messages envoyés / reçus</span><span class="v">${n(bm.sent)} <span class="faint">/ ${n(bm.recv)}</span></span><span class="d">${Math.round((100 * bm.sent) / Math.max(1, bm.n))} % venus de toi${m === 'all' ? ' · snaps à part' : ''}</span></button>`);
    else if (m !== 'msgs' && bs && bs.n) tiles.push(`<button class="tile" data-scjump="snaps"><span class="l">Snaps reçus</span><span class="v">${n(bs.recv)}</span><span class="d">${bs.sent ? `+ ${pl(bs.sent, 'envoyé retrouvé', 'envoyés retrouvés')}` : 'tes envois ne sont pas exportés'}</span></button>`);
    if (A.friends) tiles.push(`<button class="tile" data-sctab="tous"><span class="l">Amis</span><span class="v">${n(A.friends.n)}</span><span class="d">liste du ${fdk(A.friends.date)}</span></button>`);
    if (A.mem) tiles.push(`<button class="tile" data-scjump="souvenirs"><span class="l">Souvenirs</span><span class="v">${n(A.mem.n)}</span><span class="d">depuis le ${fdm(A.mem.first)}</span></button>`);
    if (A.profile && A.profile.score) tiles.push(`<button class="tile" data-scjump="profil"><span class="l">Score Snap</span><span class="v">${n(A.profile.score)}</span><span class="d">d'après ton export</span></button>`);
    if (tiles.length % 2 && b && b.streak) tiles.push(`<button class="tile" data-scjump="annees"><span class="l">Jours avec au moins un échange</span><span class="v">${n(Object.keys(b.days).length)}</span><span class="d">record : ${pl(b.streak.n, 'jour', 'jours')} de suite</span></button>`);
    if (tiles.length) h += `<div class="row2">${tiles.join('')}</div>`;
    // Constat du jour (5.2.2)
    if (b && b.n) h += U.homeQuip([['nuit', { n: b.night, tot: b.n, quoi: unitW(m) }], ['ecrase', { n: r0 ? r0[2] : 0, next: b.ranks[1] ? b.ranks[1][2] : 0, tot: b.n, sujet: 'Ton ami n° 1', quoi: unitW(m), suivant: 'le suivant' }],
      ['serie', { n: fl ? fl[2] : 0 }], ['rafale', { n: b.bestDay ? b.bestDay.n : 0, quoi: unitW(m) }]]);
    // Meilleurs amis
    if (b && b.ranks.length) {
      h += `<div class="card"><h2>Tes meilleurs amis</h2><p class="faint">${m === 'snaps' ? 'Snaps' : m === 'msgs' ? 'Messages' : 'Snaps et messages'} échangés dans tes conversations à deux. En violet ce qui vient de toi, en vert ce qui vient de l'autre.</p>
        <div class="plist">${b.ranks.slice(0, 5).map((r, i) => rankRow(r, i)).join('')}</div>
        <div class="actions"><button class="btn sm" data-sctab="top">Tous tes amis classés</button></div></div>`;
    }
    h += U.yearTile();
    h += `<div class="card" id="scotd">${otdHTML()}</div>`;
    h += coverHTML();
    h += '</div>';
    main.innerHTML = h;
    fill(main);
  }
  const rankRow = (r, i) => `<button class="prow rk" data-scp="${esc(r[0])}"><span class="rkn num">${i + 1}</span><div class="main">${who(r[0], r[1])}<div class="s">${unit(st.mode, r[2])} · ${n(r[3])} de toi, ${n(r[4])} reçus</div>${split(r[3], r[4])}</div></button>`;
  // Ce que couvre l'archive : chaque export Snapchat n'apporte qu'une tranche d'historique, Miroir les accumule
  function coverHTML() {
    const A = st.agg, Pd = A.period, L = [];
    if (A.msgs.n) L.push(`<div class="frow"><div class="main"><div class="t">Discussions</div><div class="faint">${pl(A.msgs.n, 'message', 'messages')}, du ${fdm(Pd.msg[0])} au ${fdm(Pd.msg[1])}</div></div></div>`);
    if (A.snaps.n) L.push(`<div class="frow"><div class="main"><div class="t">Snaps</div><div class="faint">${pl(A.snaps.n, 'snap', 'snaps')}, du ${fdm(Pd.snap[0])} au ${fdm(Pd.snap[1])}</div></div></div>`);
    if (A.mem) L.push(`<div class="frow"><div class="main"><div class="t">Souvenirs</div><div class="faint">${pl(A.mem.n, 'Souvenir', 'Souvenirs')}, du ${fdm(Pd.mem[0])} au ${fdm(Pd.mem[1])}</div></div></div>`);
    if (A.friends) L.push(`<div class="frow"><div class="main"><div class="t">Amis</div><div class="faint">${pl(A.friends.snaps.length, 'liste datée', 'listes datées')}, la dernière du ${fdk(A.friends.date)}</div></div></div>`);
    const nImp = (st.acc.imports || []).length;
    return `<div class="card"><h2>Ce que couvre ton archive</h2><p class="faint">Snapchat ne garde qu'une partie de l'historique des snaps et des discussions : chaque export en apporte une tranche. Miroir les additionne d'un import à l'autre, sans doublon (${pl(nImp, 'import', 'imports')} jusqu'ici).</p><div class="plist">${L.join('')}</div></div>`;
  }

  /* ---------- Ce jour-là ---------- */
  function otdDay() { const t = new Date(); return new Date(t.getFullYear(), t.getMonth(), t.getDate() + st.off, 12); }
  function otdHTML() {
    const day = otdDay(), items = Sc.otdItems(st.agg, st.mode), G = E.onThisDay(items, day), lab = DMF.format(day);
    let nk = 0;
    if (!G.length) {
      const md = new Set(items.map(it => { const d = new Date(it.ts * 1000); return d.getMonth() + '-' + d.getDate() + '-' + d.getFullYear(); }));
      for (let k = 1; k <= 366 && !nk; k++) { const d = new Date(day.getFullYear(), day.getMonth(), day.getDate() + k, 12); for (let y = d.getFullYear() - 1; y >= d.getFullYear() - 30; y--) if (md.has(d.getMonth() + '-' + d.getDate() + '-' + y)) { nk = k; break; } }
    }
    const nav2 = `<div class="daynav"><button class="icon-btn" data-scotd="-1" aria-label="Jour précédent">‹</button><b>Le ${esc(lab)}</b><button class="icon-btn" data-scotd="1" aria-label="Jour suivant">›</button></div>`;
    const body = G.length ? G.map(g => {
      const rows = [];
      for (const it of g.list.filter(i => i.k === 'mem')) rows.push(`<button class="frow" data-scday="${esc(it.dk)}"><div class="main"><div class="t">${pl(it.n, 'Souvenir enregistré', 'Souvenirs enregistrés')}</div><div class="faint">photos et vidéos gardées ce jour-là</div></div><div class="end">Voir la journée ›</div></button>`);
      for (const it of g.list.filter(i => i.k === 'day')) rows.push(`<button class="frow" data-scday="${esc(it.dk)}"><div class="main"><div class="t">${unit(st.mode, it.n)}</div><div class="faint">${it.u ? `surtout avec ${P(nameOf(it.u))}` : `${n(it.sent)} envoyés, ${n(it.recv)} reçus`}</div></div><div class="end">Voir la journée ›</div></button>`);
      for (const it of g.list.filter(i => i.k === 'ami')) rows.push(`<button class="frow" data-scp="${esc(it.u)}"><div class="main"><div class="t">${P(it.name)} rejoint tes amis</div><div class="faint">${esc(it.src)}</div></div><div class="end">Fiche ›</div></button>`);
      return `<div class="otd-y"><div class="oy">${g.year}<span>il y a ${g.ago > 1 ? n(g.ago) + ' ans' : 'un an'}</span></div><div class="plist">${rows.join('')}</div></div>`;
    }).join('') : `<p class="faint otd-empty">Rien un ${esc(lab)}, les années précédentes. Journée calme, ou absente de l'archive.</p>${nk ? `<button class="btn sm" data-scotd="${nk}">Aller au ${esc(DMF.format(new Date(day.getFullYear(), day.getMonth(), day.getDate() + nk, 12)))}</button>` : ''}`;
    return `<h2>Ce jour-là</h2><p class="faint">Tes Souvenirs, tes échanges et tes nouvelles amitiés à cette date exacte, les années précédentes (heure du téléphone).</p>${nav2}${st.off ? '<button class="btn sm" data-scotd="0">Revenir à aujourd\'hui</button>' : ''}${body}`;
  }

  /* ---------- Amis ---------- */
  const TABS = [['top', 'Meilleurs amis'], ['series', 'Séries'], ['equilibre', 'Sans retour'], ['tous', 'Tous tes amis'], ['groupes', 'Groupes'], ['historique', 'Historique']];
  function friendsView() {
    const A = st.agg, b = B();
    const cnt = { top: b ? b.nPeople : 0, series: (A.series || []).length, equilibre: A.balance.noBack.length + A.balance.noReply.length, tous: A.friends ? A.friends.n : 0, groupes: (A.groups || []).length, historique: A.friends ? A.friends.snaps.length : 0 };
    const ok = TABS.filter(([k]) => k === 'top' || k === 'tous' || cnt[k] || (k === 'historique' && A.friends));
    if (!ok.some(([k]) => k === st.tab2)) st.tab2 = ok[0][0];
    const lede = { top: `${unitW(st.mode).replace(/^./, c => c.toUpperCase())} échangés dans tes conversations à deux, du plus au moins.`, series: 'Séries : jours de suite avec au moins un échange, snap ou message, envoyé ou reçu. La journée bascule à 4 h (heure du téléphone) : un échange après minuit compte pour la veille. « En cours » : dernier échange le dernier jour couvert par tes exports, ou la veille.',
      equilibre: 'Sur la période de tes exports, au moins 5 snaps d\'un seul côté. Seuls les snaps reçus sont exportés en entier : tes envois ne le sont presque jamais, Miroir n\'en invente aucun.', tous: 'Ta liste d\'amis au dernier export, avec la date de l\'ajout et la façon dont vous vous êtes ajoutés.',
      groupes: 'Tes discussions de groupe, de la plus bavarde à la plus calme.', historique: 'Ce qui a changé dans ta liste d\'amis d\'un export à l\'autre, et les listes que Snapchat garde (supprimés, bloqués, demandes).' }[st.tab2];
    main.innerHTML = `<div class="view sc"><h1 class="ttl">Amis</h1><p class="lede">${esc(lede)}</p>
      <div class="chips" role="tablist">${ok.map(([k, l]) => `<button class="chip${st.tab2 === k ? ' on' : ''}" data-sctab="${k}" role="tab" aria-selected="${st.tab2 === k}">${l} <b>${n(cnt[k])}</b></button>`).join('')}</div>
      ${st.tab2 === 'top' || st.tab2 === 'tous' ? `<label class="search">${ICON.search}<input type="search" id="scq" placeholder="Filtrer par nom ou pseudo" autocomplete="off" autocapitalize="off" spellcheck="false" value="${esc(st.q || '')}"></label>` : ''}
      ${st.tab2 === 'tous' ? `<div class="chips small">${[['az', 'A → Z'], ['old', 'Amis depuis longtemps'], ['new', 'Ajouts récents']].map(([k, l]) => `<button class="chip${st.sort === k ? ' on' : ''}" data-scsort="${k}">${l}</button>`).join('')}</div>` : ''}
      <div id="sclist"></div></div>`;
    drawList();
  }
  // Séries (5.1.2) : en cours d'abord (depuis quand, et le record seulement s'il est plus long), puis les terminées.
  // Un même nombre de jours n'est jamais écrit deux fois sur une ligne.
  function seriesHTML(L) {
    const row = f => {
      const cur = f[5], best = f[2];
      const s = !cur ? `du ${fdk(f[3])} au ${fdk(f[4])}`
        : cur >= best ? `depuis le ${fdk(f[6] || f[3])} · <b class="lit">son record</b>`
          : `depuis le ${fdk(f[6])} · record : ${pl(best, 'jour', 'jours')}, du ${fdk(f[3])} au ${fdk(f[4])}`;
      return `<button class="prow" data-scp="${esc(f[0])}"><span class="pav fl${cur ? '' : ' off'}">${FLAME}</span><div class="main">${who(f[0], f[1])}<div class="s">${s}</div></div><span class="end num">${n(cur || best)} j</span></button>`;
    };
    const on = L.filter(f => f[5]).sort((x, y) => y[5] - x[5] || y[2] - x[2]), off = L.filter(f => !f[5]);
    let h = '';
    if (on.length) h += `<h3 class="sec">En cours <span class="faint">${n(on.length)}</span></h3><div class="plist">${moreList(on.map(row), 25)}</div>`;
    if (off.length) h += `<h3 class="sec">Terminées <span class="faint">${n(off.length)}</span></h3><div class="plist">${moreList(off.map(row), 25)}</div>`;
    return h || '<p class="empty">Aucune série de 2 jours ou plus.</p>';
  }
  function drawList() {
    const box = $('#sclist');
    if (!box) return;
    const A = st.agg, b = B(), q = E.normText(st.q || '').trim();
    const match = (u, name) => !q || E.normText(name + ' ' + u).includes(q);
    let h = '';
    if (st.tab2 === 'top') {
      const rows = (b ? b.ranks : []).filter(r => match(r[0], r[1])).map((r, i) => rankRow(r, i));
      h = `<div class="plist ranks">${moreList(rows, 25) || '<p class="empty">Personne ici.</p>'}</div>`;
    } else if (st.tab2 === 'series') {
      h = seriesHTML(A.series || []);
    } else if (st.tab2 === 'equilibre') {
      const Bl = A.balance, mr = r => (r[4] ? ` · ${pl(r[4], 'message reçu', 'messages reçus')}` : '');
      h = `<h3 class="sec">Ils ne te renvoient pas tes snaps <span class="faint">${n(Bl.noBack.length)}</span></h3><p class="faint">Tes snaps retrouvés dans l'export, aucun des leurs. Leurs messages sont indiqués à côté.</p><div class="plist">${moreList(Bl.noBack.map(r => `<button class="prow" data-scp="${esc(r[0])}">${avatar(r[1])}<div class="main">${who(r[0], r[1])}<div class="s">${pl(r[2], 'snap envoyé', 'snaps envoyés')}, aucun reçu${mr(r)} · dernier échange le ${fdm(r[3])}</div></div></button>`), 10) || '<p class="faint">Personne : tout le monde te répond.</p>'}</div>
        <h3 class="sec">Aucune trace de réponse de ta part <span class="faint">${n(Bl.noReply.length)}</span></h3><p class="faint">Ils t'ont envoyé des snaps, et l'export ne contient ni snap ni message de toi pour eux. Snapchat ne garde presque aucun snap envoyé : tu as pu leur répondre par snap sans que ça apparaisse ici.</p><div class="plist">${moreList(Bl.noReply.map(r => `<button class="prow" data-scp="${esc(r[0])}">${avatar(r[1])}<div class="main">${who(r[0], r[1])}<div class="s">${pl(r[2], 'snap reçu', 'snaps reçus')}${mr(r)} · dernier le ${fdm(r[3])}</div></div></button>`), 10) || '<p class="faint">Personne.</p>'}</div>`;
    } else if (st.tab2 === 'tous') {
      if (!A.friends) h = '<p class="empty">Pas de liste d\'amis dans tes exports (friends.json).</p>';
      else {
        let L = A.friends.list.filter(f => match(f[0], f[1]));
        if (st.sort === 'old') L = L.slice().sort((x, y) => (x[2] || Infinity) - (y[2] || Infinity));
        else if (st.sort === 'new') L = L.slice().sort((x, y) => (y[2] || 0) - (x[2] || 0));
        const silent = new Set(A.friends.silent.map(s => s[0]));
        h = `<div class="plist">${moreList(L.map(f => () => `<button class="prow" data-scp="${esc(f[0])}">${avatar(f[1])}<div class="main">${who(f[0], f[1])}<div class="s">${f[2] ? 'ami depuis le ' + fdm(f[2]) : 'date d\'ajout inconnue'} · ${esc(f[3])}${silent.has(f[0]) ? ' · aucun échange' : ''}</div></div></button>`), 30) || '<p class="empty">Personne.</p>'}</div>`;
      }
    } else if (st.tab2 === 'groupes') {
      h = `<div class="plist">${moreList((A.groups || []).map(g => `<button class="prow" data-scconv="${esc(g[0])}"><span class="pav">${GHOST}</span><div class="main"><div class="t">${g[1] ? P(g[1]) : 'Groupe sans nom'}</div><div class="s">${pl(g[2], 'message', 'messages')}, dont ${n(g[3])} de toi · ${pl(g[4], 'participant vu', 'participants vus')} · dernier le ${fdm(g[6])}</div></div></button>`), 20) || '<p class="empty">Aucun groupe.</p>'}</div>`;
    } else h = histHTML();
    box.innerHTML = h;
    fill(box);
  }
  function histHTML() {
    const F = st.agg.friends;
    if (!F) return '<p class="empty">Pas de liste d\'amis dans tes exports.</p>';
    const nm = u => nameOf(u);
    const userRows = L => L.map(u => `<button class="srow" data-scp="${esc(u)}"><span>${P(nm(u))}${nm(u) !== u ? ` <span class="faint pii">@${esc(u)}</span>` : ''}</span><span class="end">Fiche ›</span></button>`);
    let h = `<div class="card"><h2>D'un export à l'autre</h2><p class="faint">${F.snaps.length > 1 ? `${pl(F.snaps.length, 'liste datée', 'listes datées')} : ce qui change entre deux exports.` : `Une seule liste pour l'instant (le ${fdk(F.date)}) : le prochain export montrera les arrivées et les départs.`}</p>`;
    for (const s of F.hist.slice().reverse()) {
      h += `<details class="fold"><summary>Du ${fdk(s.from)} au ${fdk(s.to)} : <b class="plus">+${n(s.plus.length)}</b> <b class="minus">−${n(s.minus.length)}</b></summary>
        ${s.plus.length ? `<h3 class="sec">Nouveaux amis</h3><div class="sublist">${moreList(userRows(s.plus), 15)}</div>` : ''}${s.minus.length ? `<h3 class="sec">Plus dans ta liste</h3><div class="sublist">${moreList(userRows(s.minus), 15)}</div>` : ''}</details>`;
    }
    h += `<div class="kv">${F.snaps.slice(-3).map(([d, k]) => `<div><b>${n(k)}</b><span>amis le ${fdk(d)}</span></div>`).join('')}</div></div>`;
    const listCard = (title, L, label) => (L.length ? `<div class="card"><h2>${title} <span class="faint">${n(L.length)}</span></h2><div class="sublist">${moreList(L.map(r => `<button class="srow" data-scp="${esc(r[0])}"><span>${P(r[1])}${r[1] !== r[0] ? ` <span class="faint pii">@${esc(r[0])}</span>` : ''}</span><span class="end">${r[2] ? label + ' ' + fdm(r[2]) : ''}</span></button>`), 10)}</div></div>` : '');
    h += listCard('Supprimés de tes amis', F.deleted, 'le') + listCard('Bloqués', F.blocked, 'le') + listCard('Demandes envoyées, sans réponse', F.sent, 'le') + listCard('Demandes reçues, en attente', F.pending, 'le');
    if (F.ignored || F.hidden) h += `<p class="faint foot">${F.ignored ? pl(F.ignored, 'demande ignorée', 'demandes ignorées') : ''}${F.ignored && F.hidden ? ' · ' : ''}${F.hidden ? pl(F.hidden, 'suggestion masquée', 'suggestions masquées') : ''}.</p>`;
    return h;
  }

  /* ---------- Fiche d'un ami ---------- */
  function hbars(entries) {
    const max = Math.max(1, ...entries.map(e => e[1]));
    return `<div class="hbars">${entries.map(([l, v, cls]) => `<div class="hb"><span class="hl">${esc(l)}</span><span class="ht"><i${cls ? ` class="${cls}"` : ''} data-w="${(100 * v) / max}"></i></span><span class="hv num">${n(v)}</span></div>`).join('')}</div>`;
  }
  function hoursHTML(hours) {
    const max = Math.max(1, ...hours), tot = hours.reduce((a, b) => a + b, 0);
    let bi = 0;
    hours.forEach((v, i) => { if (v > hours[bi]) bi = i; });
    const night = hours.slice(0, 5).reduce((a, b) => a + b, 0);
    return `<div class="hours" role="img" aria-label="Répartition sur 24 heures">${hours.map((v, h) => `<span class="hc${h < 6 || h >= 22 ? ' nt' : ''}${h === bi ? ' pk' : ''}" title="${h} h : ${v}"><i data-hh="${(100 * v) / max}"></i></span>`).join('')}</div>
      <div class="hours-ax"><span>0 h</span><span>6 h</span><span>12 h</span><span>18 h</span><span>23 h</span></div>
      ${tot ? `<p class="faint">Pic vers ${bi} h. ${Math.round((100 * night) / tot)} % entre minuit et 5 h.</p>` : ''}`;
  }
  // Pseudos renommés : piste horaire, association à la main, dissociation (jamais rien d'automatique)
  const ago = ms => { const a = Math.abs(ms) / 1000; return a < 60 ? `${Math.round(a)} s` : `${Math.round(a / 60)} min`; };
  function aliasHTML(u, p, f) {
    const A = st.agg;
    if (p && p.old) return `<div class="change alias"><div><span class="faint">Ancien pseudo associé : ${p.old.map(o => `<span class="pii">@${esc(o)}</span>`).join(', ')}.</span> ${p.old.map(o => `<button class="lnk" data-scunalias="${esc(o)}">Dissocier${p.old.length > 1 ? ` <span class="pii">@${esc(o)}</span>` : ''}</button>`).join(' ')}</div></div>`;
    if (f || !p || !A.friends) return '';
    const sg = A.renamed && A.renamed[u];
    const fs = sg && A.friends.list.find(x => x[0] === sg[0]);
    let h = '';
    if (fs) h += `<div class="change alias"><div><div>Pseudo probablement changé ? Associer à <b class="pii">${esc(fs[1])}</b> (<span class="pii">@${esc(fs[0])}</span>)</div>
      <div class="faint">Ami ajouté ${esc(ago(sg[1]))} ${sg[1] >= 0 ? 'avant' : 'après'} votre premier échange. Rien n'est associé sans toi, et tu pourras dissocier.</div>
      <div class="actions"><button class="btn sm pri" data-scalias="${esc(u)}|${esc(fs[0])}">Associer</button></div></div></div>`;
    return h + `<p class="faint"><button class="lnk" data-scpick="${esc(u)}">Associer à un ami…</button></p>`;
  }
  function aliasPicker(u) {
    const A = st.agg, L = (A.friends && A.friends.list) || [];
    const sh = sheet('Associer à un ami');
    const rows = () => {
      const nz = t => String(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''), q = nz((sh.q || '').trim());
      const keep = f => !q || nz(f[1] + ' ' + f[0]).includes(q);
      const quiet = L.filter(f => !A.P[f[0]] && keep(f)), other = L.filter(f => A.P[f[0]] && keep(f));
      const row = f => `<button class="prow" data-scalias="${esc(u)}|${esc(f[0])}">${avatar(f[1])}<div class="main">${who(f[0], f[1])}<div class="s">${f[2] ? 'ajouté le ' + esc(fdm(f[2])) : 'date d\'ajout inconnue'}${f[3] ? ' · ' + esc(f[3]) : ''}</div></div></button>`;
      return (quiet.length ? `<h3 class="sec">Sans aucun échange dans tes exports</h3><div class="plist">${quiet.map(row).join('')}</div>` : '')
        + (other.length ? `<h3 class="sec">Les autres</h3><div class="plist">${other.map(row).join('')}</div>` : '') || '<p class="muted">Aucun ami ne correspond.</p>';
    };
    sh.body.innerHTML = `<p class="faint">Les échanges de <span class="pii">@${esc(u)}</span> seront comptés avec l'ami choisi, sous son nom. Rien n'est effacé : « Dissocier », sur sa fiche, annule à tout moment.</p>
      <label class="search">${ICON.search}<input type="search" id="scaq" placeholder="Nom ou pseudo" autocomplete="off" autocapitalize="off" spellcheck="false"></label><div id="scal">${rows()}</div>`;
    $('#scaq', sh.body).addEventListener('input', e => { sh.q = e.target.value; $('#scal', sh.body).innerHTML = rows(); });
  }
  async function setAlias(from, to) {
    const r = await U.runTask('mod', { plat: 'snapchat', op: 'alias', from, to: to || null }, { phase: 'final', show: false });
    if (r && r.error) { toast((to ? 'Association' : 'Dissociation') + ' impossible : ' + r.error); return; }
    // La fiche ouverte est redessinée sur place (pas de nouvelle feuille : l'historique du bouton Retour reste juste)
    const L = U.sheets(), k = L.map(x => x.el.classList.contains('sc-fiche')).lastIndexOf(true);
    for (const s0 of L.slice(k + 1)) s0.close();
    toast(to ? 'Associé : les échanges suivent ton ami' : 'Dissocié : l\'ancien pseudo revient à part');
    U.render();
    personSheet(to || from, k >= 0 ? L[k] : null);
  }
  function personSheet(u, reuse) {
    const A = st.agg, p = A.P[u], f = A.friends && A.friends.list.find(x => x[0] === u), name = nameOf(u);
    const sh = reuse || sheet(name);
    if (reuse) { sh.title(name); sh.body.scrollTop = 0; }
    sh.el.classList.add('pii-title', 'sc-fiche');
    const friend = f ? `Ami depuis le ${f[2] ? fdm(f[2]) : '(date inconnue)'} · ${esc(f[3])}` : A.friends ? 'Pas dans ta liste d\'amis au dernier export' : '';
    let h = `<div class="ent-head">${avatar(name, true)}<div><div class="n pii">${esc(name)}</div>${name !== u ? `<div class="u pii">@${esc(u)}</div>` : ''}${friend ? `<div class="u">${friend}</div>` : ''}</div></div>${aliasHTML(u, p, f)}`;
    if (!p) {
      h += '<p class="muted">Aucun snap ni message avec cette personne dans tes exports.</p>';
      const del = A.friends && A.friends.deleted.find(r => r[0] === u);
      if (del && del[2]) h += `<p class="faint">Retiré de tes amis le ${fdm(del[2])}.</p>`;
      h += `<div class="actions">${ext(snapUrl(u), 'Ouvrir dans Snapchat')}</div>`;
      sh.body.innerHTML = h;
      return;
    }
    h += `<div class="kv"><div><b>${n(p.sS + p.sR)}</b><span>snaps échangés</span></div><div><b>${n(p.mS + p.mR)}</b><span>messages</span></div><div><b>${n(p.days)}</b><span>jours d'échange</span></div></div>
      <h3 class="sec">Qui envoie quoi</h3><div class="bal">${p.sS + p.sR ? `<div class="balrow"><span class="l">Snaps</span>${split(p.sS, p.sR)}<span class="v num">${n(p.sS)} / ${n(p.sR)}</span></div>` : ''}${p.mS + p.mR ? `<div class="balrow"><span class="l">Messages</span>${split(p.mS, p.mR)}<span class="v num">${n(p.mS)} / ${n(p.mR)}</span></div>` : ''}</div>
      <p class="faint">Violet : toi ; vert : ${P(name)}.${p.rtMe != null && p.rtThem != null ? ` En médiane, tu réponds en ${esc(fmtDur(p.rtMe))} ; on te répond en ${esc(fmtDur(p.rtThem))}.` : ''}</p>
      ${p.sS + p.sR ? '<p class="faint sc-under">Snapchat n\'exporte pas les Snaps envoyés non enregistrés en Souvenirs : tes envois sont donc sous-estimés.</p>' : ''}`;
    if (p.ser) {
      // 5.1.2 : série en cours = record → dit une seule fois ; sinon le record, puis la série en cours à part
      const same = p.serCur && p.serCur.n >= p.ser.n;
      h += `<h3 class="sec">Plus longue série</h3><div class="frow"><span class="pav fl">${FLAME}</span><div class="main"><div class="t">${pl(p.ser.n, 'jour', 'jours')} d'échanges de suite</div><div class="faint">${same ? `depuis le ${fdk(p.ser.from)} · <b class="lit">toujours en cours au dernier export</b>` : `du ${fdk(p.ser.from)} au ${fdk(p.ser.to)}`}</div></div></div>`;
      if (p.serCur && !same) h += `<div class="frow"><span class="pav fl">${FLAME}</span><div class="main"><div class="t">Série en cours : ${pl(p.serCur.n, 'jour', 'jours')}</div><div class="faint">depuis le ${fdk(p.serCur.from)}, au dernier export</div></div></div>`;
    }
    h += `<h3 class="sec">Repères</h3><div class="plist">
      <button class="frow" data-scday="${esc(Sc.dkOf(p.first))}"><div class="main"><div class="t">Premier échange dans tes exports</div><div class="faint">le ${esc(DAYF.format(new Date(p.first)))} à ${HM.format(new Date(p.first))}</div></div><div class="end">Journée ›</div></button>
      <button class="frow" data-scday="${esc(Sc.dkOf(p.last))}"><div class="main"><div class="t">Dernier échange</div><div class="faint">le ${esc(DAYF.format(new Date(p.last)))} à ${HM.format(new Date(p.last))}</div></div><div class="end">Journée ›</div></button></div>`;
    const det = [['vidéos parmi les snaps', p.sV], ['notes vocales', p.voice], ['photos et vidéos en message', p.media], ['appels', p.calls], ['captures d\'écran de sa part', p.shots]].filter(x => x[1]);
    if (det.length) h += `<p class="faint">${det.map(([l, v]) => `${n(v)} ${l}`).join(' · ')}.</p>`;
    h += `<h3 class="sec">Mois par mois</h3><div class="chart" id="sc-pm"></div><h3 class="sec">À quelle heure</h3>${hoursHTML(p.hours)}
      <div class="actions">${(p.cs || [p.c]).map((c, i) => `<button class="btn sm${i ? '' : ' pri'}" data-scconv="${esc(c)}">${p.cs ? `Discussion <span class="pii">@${esc(c)}</span>` : 'Ouvrir la discussion'}</button>`).join('')}${ext(snapUrl(u), 'Ouvrir dans Snapchat')}</div>`;
    sh.body.innerHTML = h;
    fill(sh.body);
    drawBars($('#sc-pm', sh.body), p.months, 'échanges');
  }

  /* ---------- Discussion : messages et snaps, dans l'ordre du temps ---------- */
  const FAM_TXT = { N: '🎙 note vocale', M: '📷 photo ou vidéo', K: 'autocollant', S: 'partage', L: '📍 position', O: 'élément' };
  function rowOf(r, group, alias) {
    const t = r.tm + (r.ms || 0), hm = HM.format(new Date(t));
    if (r.v !== undefined && r.t === undefined) return `<div class="msg sys">${r.me ? 'Snap envoyé' : 'Snap reçu'} · ${r.v ? 'vidéo' : 'photo'} · ${hm}</div>`;
    if (r.t === 'X') return `<div class="msg sys">${r.me ? 'Tu as fait' : '<span class="pii">' + esc(alias(r.f)) + '</span> a fait'} une capture d'écran · ${hm}</div>`;
    if (r.t === 'E') return `<div class="msg sys">Message effacé · ${hm}</div>`;
    if (r.t === 'C') return `<div class="msg sys">📞 Appel${/MISS/i.test(r.ty || '') ? ' manqué' : ''} · ${hm}</div>`;
    if (r.t === 'Z') return `<div class="msg sys">${esc(String(r.ty || 'statut').replace(/^STATUS/, '').toLowerCase())} · ${hm}</div>`;
    const body = r.x ? esc(r.x) : `<i class="faint">${esc(FAM_TXT[r.t] || (r.t === 'T' ? 'message non conservé' : 'élément'))}</i>`;
    return `<div class="msg${r.me ? ' me' : ''}"><small>${!r.me && group ? esc(alias(r.f)) + ' · ' : ''}${hm}${r.sv ? ' · enregistré' : ''}</small>${body}</div>`;
  }
  async function convSheet(c, focus) {
    const A = st.agg, cv = A.convs[c] || [0, c, '', 0], group = !!cv[0];
    const title = cv[1] || (group ? 'Groupe sans nom' : nameOf(cv[2] || c));
    const sh = sheet(title);
    sh.el.classList.add('pii-title');
    sh.body.innerHTML = '<p class="hint">Lecture de la discussion…</p>';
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
    sh.body.innerHTML = `<div class="kv"><div><b>${n(nm)}</b><span>messages</span></div><div><b>${n(ns)}</b><span>snaps</span></div><div><b>${n(all.filter(r => r.me).length)}</b><span>de toi</span></div></div>
      <p class="faint">${all.length ? `Du ${fdm(all[0].tm)} au ${fdm(all[all.length - 1].tm)}. ` : ''}Seuls les messages que Snapchat a gardés ont un texte ; les autres apparaissent par leur genre. Les snaps n'ont pas de contenu, seulement leur date.</p>
      ${!group && cv[2] ? `<div class="actions"><button class="btn sm" data-scp="${esc(cv[2])}">Fiche de ${P(nameOf(cv[2]))}</button></div>` : ''}
      <div class="reader"><button class="btn sm full" data-scolder>Plus anciens</button><div class="msgs">${draw()}</div></div>`;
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
    sh.body.innerHTML = '<p class="hint">Lecture de la journée…</p>';
    const R = await Sc.dayRecords(S.db, dk), A = st.agg;
    const msgs = st.mode === 'snaps' ? [] : R.m, snaps = st.mode === 'msgs' ? [] : R.s;
    const all = msgs.concat(snaps).sort((x, y) => x.tm - y.tm || (x.ms || 0) - (y.ms || 0));
    const label = c => { const cv = A.convs[c]; return cv ? cv[1] || (cv[0] ? 'Groupe' : nameOf(cv[2] || c)) : c; };
    const rows = all.map(r => {
      const isSnap = r.t === undefined, what = isSnap ? `${r.me ? 'Snap envoyé' : 'Snap reçu'} (${r.v ? 'vidéo' : 'photo'})` : r.x ? r.x : FAM_TXT[r.t] || (r.t === 'X' ? 'capture d\'écran' : r.t === 'E' ? 'message effacé' : r.t === 'C' ? 'appel' : r.t === 'T' ? 'message non conservé' : 'statut');
      return `<button class="frow drow" data-scconv="${esc(r.c)}"${isSnap ? '' : ` data-scfocus="${+r.tm || 0}|${esc(r.h)}"`}><span class="when num">${HM.format(new Date(r.tm + (r.ms || 0)))}</span><div class="main"><div class="t${r.x ? ' pii' : ''}">${esc(what)}</div><div class="faint">${r.me ? 'toi → ' : ''}${P(label(r.c))}</div></div></button>`;
    });
    const nMem = R.mem.length, vid = R.mem.filter(r => r.v).length;
    sh.body.innerHTML = `<p class="faint">${all.length ? `${pl(snaps.length, 'snap', 'snaps')}, ${pl(msgs.length, 'message', 'messages')} ce jour-là` : 'Ni snap ni message ce jour-là'}${st.mode !== 'all' ? ` (filtre « ${esc(MODES.find(x => x[0] === st.mode)[1])} »)` : ''}. Heure du téléphone.</p>
      ${nMem ? `<div class="frow"><span class="pav">${GHOST}</span><div class="main"><div class="t">${pl(nMem, 'Souvenir enregistré', 'Souvenirs enregistrés')}</div><div class="faint">${[nMem - vid ? pl(nMem - vid, 'photo', 'photos') : '', vid ? pl(vid, 'vidéo', 'vidéos') : ''].filter(Boolean).join(', ')}${R.mem.some(r => r.lat != null) ? ' · avec un lieu' : ''}</div></div></div>` : ''}
      <div class="plist">${moreList(rows, 60)}</div>`;
  }

  /* ---------- Activité ---------- */
  const SECS = [['annees', 'Années'], ['horloge', 'Horloge'], ['snaps', 'Snaps'], ['messages', 'Messages'], ['souvenirs', 'Souvenirs'], ['lieux', 'Lieux'], ['amis', 'Amis'], ['profil', 'Profil']];
  function activity() {
    const A = st.agg, b = B(), m = st.mode;
    const secs = SECS.filter(([k]) => (k === 'souvenirs' || k === 'lieux' ? !!A.mem && (k === 'souvenirs' || A.mem.nPlaces) : k === 'amis' ? !!A.friends : k === 'profil' ? !!(A.profile || A.created) : k === 'snaps' ? A.snaps.n : k === 'messages' ? A.msgs.n : b && b.n));
    let h = `<div class="view sc"><h1 class="ttl">Activité</h1><p class="lede">Tes snaps et tes messages au fil des années et des heures, tes Souvenirs et leurs lieux, tes amis et ce que Snapchat sait de toi.</p>
      <div class="chips jump">${secs.map(([k, l]) => `<button class="chip" data-scjump="${k}">${l}</button>`).join('')}</div>`;
    if (b && b.n) {
      const ys = Object.keys(b.years).sort(), max = Math.max(1, ...ys.map(y => b.years[y])), Sy = A.B.snaps.years, My = A.B.msgs.years;
      h += `<div class="card" id="sc-annees"><h2>Année par année</h2><p class="faint">${m === 'all' ? 'Snaps (violet) et messages (vert) chaque année.' : unitW(m).replace(/^./, c => c.toUpperCase()) + ' chaque année.'}</p>
        <div class="hbars">${ys.map(y => `<div class="hb"><span class="hl">${y}</span><span class="ht">${m === 'all' ? `<i data-w="${(100 * (Sy[y] || 0)) / max}"></i><i class="mu" data-w="${(100 * (My[y] || 0)) / max}"></i>` : `<i data-w="${(100 * b.years[y]) / max}"></i>`}</span><span class="hv num">${n(b.years[y])}</span></div>`).join('')}</div>
        ${m === 'all' ? '<div class="legend"><span class="lv">Snaps</span><span class="lm">Messages</span></div>' : ''}
        <h3 class="sec">Mois par mois</h3><div class="chart" id="sca-m"></div>
        ${b.bestMonth ? `<p class="faint">Mois le plus chargé : ${esc(MF.format(new Date(b.bestMonth.ym + '-15T12:00:00')))} (${n(b.bestMonth.n)}).${b.bestDay ? ` Journée record : <button class="lnk" data-scday="${esc(b.bestDay.dk)}">${esc(dayTitle(b.bestDay.dk).toLowerCase())} (${n(b.bestDay.n)})</button>.` : ''}</p>` : ''}</div>`;
      const wd = b.wdays, maxW = Math.max(1, ...wd);
      h += `<div class="card" id="sc-horloge"><h2>Ton horloge</h2><p class="faint">Sur 24 heures (heure du téléphone).${b.nightTop ? ` Ton complice de nuit (entre minuit et 5 h) : <button class="lnk" data-scp="${esc(b.nightTop[0])}">${P(b.nightTop[1])}</button>, ${n(b.nightTop[2])} échanges.` : ''}</p>${hoursHTML(b.hours)}
        <h3 class="sec">Jours de la semaine</h3>${hbars(U.DAYS.map((d, i) => [d, wd[i]]))}${wd.some(Boolean) ? `<p class="faint">Ton jour : le ${esc(U.DAYS[wd.indexOf(maxW)].toLowerCase())}.</p>` : ''}
        <h3 class="sec">Jour × heure</h3>${heatHTML(b.heat, 'scheat', unitW(m))}</div>`;
    }
    // Snaps
    if (A.snaps.n) {
      const s = A.snaps, sent = s.sentI + s.sentV, recv = s.recvI + s.recvV;
      h += `<div class="card" id="sc-snaps"><h2>Tes snaps</h2><p class="faint">${pl(s.n, 'snap', 'snaps')} du ${fdm(s.first)} au ${fdm(s.last)}. Snapchat n'en livre que la date, l'ami et le genre : jamais l'image.</p>
        <div class="kv"><div><b>${n(recv)}</b><span>reçus</span></div><div><b>${n(sent)}</b><span>envoyés retrouvés</span></div><div><b>${sent + recv ? Math.round((100 * (s.sentV + s.recvV)) / (sent + recv)) : 0} %</b><span>de vidéos</span></div></div>
        <p class="faint">Snapchat exporte tous les snaps reçus, mais presque aucun de ceux que tu envoies (seulement ceux enregistrés) : « envoyés retrouvés » n'est qu'un minimum.</p>
        <h3 class="sec">Photos et vidéos</h3>${hbars([['Photos envoyées', s.sentI], ['Vidéos envoyées', s.sentV], ['Photos reçues', s.recvI, 'mu'], ['Vidéos reçues', s.recvV, 'mu']])}
        <div class="actions"><button class="btn sm" data-sctab="series">Séries</button><button class="btn sm" data-sctab="equilibre">Sans retour</button></div></div>`;
    }
    // Messages
    if (A.msgs.n) {
      const G = A.msgs, F = G.fam;
      h += `<div class="card" id="sc-messages"><h2>Tes messages</h2><p class="faint">${pl(G.n, 'message', 'messages')} du ${fdm(G.first)} au ${fdm(G.last)}${G.saved ? `, dont ${pl(G.saved, 'enregistré', 'enregistrés')} dans la discussion` : ''}. Statuts (captures, effacés, appels) comptés à part.</p>
        ${hbars(Object.keys(Sc.FAM_FR).filter(k => F[k]).map(k => [Sc.FAM_FR[k].replace(/^./, c => c.toUpperCase()), F[k]]))}
        <div class="kv">${[[G.calls, 'appels'], [G.erased, 'messages effacés'], [G.shotsMe, 'captures d\'écran de ta part'], [G.shots.reduce((t, x) => t + x[2], 0), 'captures par tes amis'], [G.wordsMe, 'mots écrits par toi']].filter(x => x[0]).slice(0, 6).map(([v, l]) => `<div><b>${n(v)}</b><span>${l}</span></div>`).join('')}</div>
        ${G.shots.length ? `<h3 class="sec">Qui fait des captures d'écran</h3><div class="plist">${moreList(G.shots.map(([u, nm, k]) => `<button class="frow" data-scp="${esc(u)}"><div class="main"><div class="t">${P(nm)}</div></div><div class="end num">${n(k)}</div></button>`), 5)}</div>` : ''}
        ${G.words.length ? `<h3 class="sec">Tes mots</h3><div class="words">${G.words.slice(0, 30).map(([w, v]) => `<button class="word" data-scsearch="${esc(w)}">${esc(w)} <b>${n(v)}</b></button>`).join('')}</div>` : ''}
        ${G.emos.length ? `<h3 class="sec">Tes émojis</h3><div class="emos">${G.emos.slice(0, 12).map(([e, v]) => `<div><span class="e">${esc(U.emoShow(e))}</span><b>${n(v)}</b></div>`).join('')}</div>` : ''}
        ${G.longest ? `<h3 class="sec">Le plus long</h3><button class="frow" data-scconv="${esc(G.longest.c)}" data-scfocus="${+G.longest.tm || 0}|${esc(G.longest.h)}"><div class="main"><div class="t">${pl(G.longest.n, 'caractère', 'caractères')}, ${G.longest.me ? 'de toi' : 'reçu'}</div><div class="faint">le ${fdm(G.longest.tm)}${G.longest.u ? ` · avec ${P(nameOf(G.longest.u))}` : ''}</div></div><div class="end">Lire ›</div></button>` : ''}
        ${(A.groups || []).length ? `<div class="actions"><button class="btn sm" data-sctab="groupes">Groupes (${n(A.groups.length)})</button></div>` : ''}</div>`;
    }
    // Souvenirs
    if (A.mem) {
      const Mm = A.mem, ys = Object.keys(Mm.years).sort();
      h += `<div class="card" id="sc-souvenirs"><h2>Tes Souvenirs</h2><p class="faint">${pl(Mm.n, 'Souvenir', 'Souvenirs')} du ${fdm(Mm.first)} au ${fdm(Mm.last)}. Miroir ne lit que leur liste (date, genre, lieu) : ni les photos ni les liens de téléchargement.</p>
        <div class="kv"><div><b>${n(Mm.img)}</b><span>photos</span></div><div><b>${n(Mm.vid)}</b><span>vidéos</span></div><div><b>${n(Mm.n - Mm.noLoc)}</b><span>avec un lieu</span></div></div>
        ${hbars(ys.map(y => [y, Mm.years[y]]))}<h3 class="sec">Mois par mois</h3><div class="chart" id="scm-m"></div>
        ${Mm.bestDay ? `<p class="faint">Journée record : <button class="lnk" data-scday="${esc(Mm.bestDay.dk)}">${esc(dayTitle(Mm.bestDay.dk).toLowerCase())}</button>, ${pl(Mm.bestDay.n, 'Souvenir', 'Souvenirs')}.</p>` : ''}
        <h3 class="sec">À quelle heure</h3>${hoursHTML(Mm.hours)}</div>`;
      if (Mm.nPlaces) h += placesHTML(Mm);
    }
    // Amis
    if (A.friends) {
      const F = A.friends, ys = Object.keys(F.byYear).sort();
      h += `<div class="card" id="sc-amis"><h2>Tes amis</h2><p class="faint">${pl(F.n, 'ami', 'amis')} au ${fdk(F.date)}. Année de l'ajout et façon dont vous vous êtes ajoutés.</p>
        ${ys.length ? `<h3 class="sec">Ajoutés chaque année</h3>${hbars(ys.map(y => [y, F.byYear[y]]))}` : ''}
        <h3 class="sec">Comment vous vous êtes ajoutés</h3>${hbars(F.bySrc.map(([l, v]) => [l, v]))}
        ${F.oldest.length ? `<h3 class="sec">Tes plus anciens amis</h3><div class="plist">${moreList(F.oldest.map(f => `<button class="frow" data-scp="${esc(f[0])}"><div class="main"><div class="t">${P(f[1])}</div><div class="faint">depuis le ${fdm(f[2])} · ${esc(f[3])}</div></div><div class="end">Fiche ›</div></button>`), 5)}</div>` : ''}
        ${F.silent.length ? `<p class="faint">${pl(F.silent.length, 'ami', 'amis')} sans aucun snap ni message dans tes exports.</p>` : ''}
        <div class="actions"><button class="btn sm" data-sctab="tous">Tous tes amis</button>${F.hist.length || F.deleted.length || F.blocked.length ? '<button class="btn sm" data-sctab="historique">Historique</button>' : ''}</div></div>`;
    }
    // Profil : ce que Snapchat sait
    if (A.profile || A.created) {
      const Pr = A.profile || {};
      h += `<div class="card" id="sc-profil"><h2>Ce que Snapchat sait de toi</h2><p class="faint">D'après les fichiers de profil de ton dernier export. Miroir n'en garde pas l'e-mail, le téléphone, la date de naissance ni les adresses IP.</p>
        <div class="kv">${A.created ? `<div><b>${esc(new Date(A.created).getFullYear())}</b><span>compte créé le ${fdm(A.created)}</span></div>` : ''}${Pr.score ? `<div><b>${n(Pr.score)}</b><span>Score Snap</span></div>` : ''}${A.friends ? `<div><b>${n(A.friends.n)}</b><span>amis</span></div>` : ''}</div>
        ${Pr.eng && Pr.eng.length ? `<h3 class="sec">Ton activité selon Snapchat</h3><div class="sublist">${Pr.eng.map(([l, v]) => `<div class="srow"><span>${esc(l.replace(/^./, c => c.toUpperCase()))}</span><span class="end num">${n(v)}</span></div>`).join('')}</div>` : ''}
        ${Pr.interests && Pr.interests.length ? `<h3 class="sec">Centres d'intérêt qu'il t'attribue</h3><div class="words">${Pr.interests.map(t => `<span class="word pub">${esc(t)}</span>`).join('')}</div>` : ''}</div>`;
    }
    h += '</div>';
    main.innerHTML = h;
    fill(main);
    placeHourLabels(main);
    const bx = $('#sca-m');
    if (bx && b) drawBars(bx, b.months, unitW(m));
    const bm = $('#scm-m');
    if (bm && A.mem) drawBars(bm, A.mem.months, 'Souvenirs');
  }
  // Lieux des Souvenirs : rayon d'action autour du lieu habituel (distance en échelle logarithmique, direction réelle)
  function radarSVG(Mm) {
    const W = 320, C = W / 2, R = 136, maxKm = Math.max(1, Mm.maxKm), top = [10, 100, 1000, 10000, 20040].find(k => k >= maxKm) || 20040;
    const rad = km => (R * Math.log10(1 + km)) / Math.log10(1 + top);
    let g = '';
    // Graduations sur la diagonale sud-est, loin des points cardinaux
    for (const k of [1, 10, 100, 1000, 10000].filter(k => k <= top)) { const r = rad(k), d = r * Math.SQRT1_2; g += `<circle cx="${C}" cy="${C}" r="${r.toFixed(1)}" class="ring"/><text x="${(C + d + 3).toFixed(1)}" y="${(C + d + 11).toFixed(1)}" class="rl">${k >= 1000 ? n(k / 1000) + '\u202f000' : n(k)}\u202fkm</text>`; }
    g += `<text x="${C}" y="14" class="card-n" text-anchor="middle">N</text><text x="${W - 6}" y="${C + 4}" class="card-n" text-anchor="end">E</text><text x="${C}" y="${W - 4}" class="card-n" text-anchor="middle">S</text><text x="6" y="${C + 4}" class="card-n">O</text>`;
    const maxN = Math.max(1, ...Mm.places.map(p => p[2]));
    const dots = Mm.places.filter(p => p[3] > 0.5).map(p => { const r = rad(p[3]), a = (p[4] * Math.PI) / 180, x = C + r * Math.sin(a), y = C - r * Math.cos(a); return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(2.5 + 5 * Math.sqrt(p[2] / maxN)).toFixed(1)}" class="pt"/>`; }).join('');
    return `<svg class="radar" viewBox="0 0 ${W} ${W}" role="img" aria-label="Lieux de tes Souvenirs autour de ton lieu habituel : distance et direction">${g}${dots}<circle cx="${C}" cy="${C}" r="6" class="home"/></svg>`;
  }
  function placesHTML(Mm) {
    const far = Mm.far.map(p => `<div class="frow"><div class="main"><div class="t">${km(p[3])}</div><div class="faint">${pl(p[2], 'Souvenir', 'Souvenirs')} · ${p[4] === p[5] ? 'le ' + fdm(p[4]) : `du ${fdm(p[4])} au ${fdm(p[5])}`} · <span class="pii mono">${esc(p[0])}, ${esc(p[1])}</span></div></div><div class="end">${ext(mapUrl(p[0], p[1]), 'Carte')}</div></div>`);
    const trips = Mm.trips.map(t => `<button class="frow" data-scday="${esc(t[0])}"><div class="main"><div class="t">${t[0] === t[1] ? 'Le ' + fdk(t[0]) : `Du ${fdk(t[0])} au ${fdk(t[1])}`}</div><div class="faint">${pl(t[3], 'Souvenir', 'Souvenirs')} · jusqu'à ${km(t[4])}</div></div><div class="end">Journée ›</div></button>`);
    return `<div class="card" id="sc-lieux"><h2>Lieux de tes Souvenirs</h2><p class="faint">Ton lieu habituel : celui où tu as enregistré des Souvenirs le plus de jours différents (${pl(Mm.home.nd, 'jour', 'jours')}). Autour, chaque point est un lieu, dans sa vraie direction. La distance suit une échelle qui s'élargit (1, 10, 100, 1\u202f000\u202fkm).</p>
      <div class="radar-box">${radarSVG(Mm)}</div>
      <div class="kv"><div><b>${n(Mm.nPlaces)}</b><span>lieux différents (à 2 km près)</span></div><div><b>${km(Mm.maxKm)}</b><span>le plus loin</span></div><div><b>${n(Mm.nTrips)}</b><span>escapades à plus de 50 km</span></div></div>
      ${far.length ? `<h3 class="sec">Les plus loin de chez toi</h3><div class="plist">${moreList(far, 4)}</div>` : ''}
      ${trips.length ? `<h3 class="sec">Tes escapades</h3><div class="plist">${moreList(trips, 5)}</div>` : ''}
      <p class="faint">${Mm.noLoc ? `${pl(Mm.noLoc, 'Souvenir', 'Souvenirs')} sans lieu. ` : ''}Les coordonnées ne quittent pas le téléphone ; « Carte » ouvre OpenStreetMap dans ton navigateur, seulement si tu appuies dessus.</p></div>`;
  }

  /* ---------- Anecdotes ---------- */
  function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  function anecdotesView() {
    const key = st.mode + '|' + (st.agg.at || 0);
    if (!st.an || st.an.key !== key) { const facts = Sc.anecdotes(st.agg, st.mode); st.an = { key, facts, order: shuffle(facts.map((_, i) => i)), pos: 0 }; }
    main.innerHTML = `<div class="view" id="anec"><h1 class="ttl">Anecdotes</h1><p class="lede">Des faits tirés de tes exports Snapchat. Rien n'est estimé ni inventé.</p><section class="anec" aria-live="polite">${factInner()}</section></div>`;
  }
  const curFact = () => st.an && st.an.facts[st.an.order[st.an.pos]];
  const SRC_TXT = { person: 'Voir la fiche', day: 'Voir la journée', tab: 'Voir le détail', list: 'Voir la liste', group: 'Ouvrir le groupe', search: 'Chercher' };
  function factInner() {
    const f = curFact(), A = st.an;
    if (!f) return `${U.mascot('pensif')}<div class="bubble"><p class="fact">Pas encore assez de données pour une anecdote avec ce filtre.</p></div>`;
    const sk = f.src && Object.keys(f.src)[0];
    return `${U.mascot(f.mood)}<div class="bubble" data-fact="${esc(f.id)}"><p class="fact">${U.markHide(U.nbspFr(f.text), f.hide)}</p>${sk ? `<button class="fact-src" data-scfsrc>${SRC_TXT[sk] || 'Voir'} ›</button>` : ''}</div>
      <div class="anec-nav"><span class="faint num">${n(A.pos + 1)} sur ${n(A.facts.length)}</span><span class="anec-btns"><button class="btn" data-scanec="share">${ICON.share}Partager</button>${A.facts.length > 1 ? '<button class="btn pri" data-scanec="next">Une autre</button>' : ''}</span></div>`;
  }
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

  /* ---------- Recherche globale : messages écrits, amis, groupes (même moteur que les messages d'Instagram) ---------- */
  const KINDS = [['all', 'Tout'], ['0', 'Messages'], ['1', 'Amis'], ['2', 'Groupes']];
  const KIND_H = ['Messages', 'Amis', 'Groupes'];
  async function openSearch(q0) {
    if (!hasData()) return toast("Importe d'abord une archive Snapchat.");
    const sh = sheet('Rechercher dans Snapchat');
    sh.body.innerHTML = `<label class="search">${ICON.search}<input type="search" id="scsq" placeholder="Mot d'un message, ami, groupe" autocomplete="off" autocapitalize="off" spellcheck="false"></label>
      <div class="chips small sopts"><button class="chip${S.ui.smode === 'contains' ? '' : ' on'}" data-scsmode="word">Mot entier</button><button class="chip${S.ui.smode === 'contains' ? ' on' : ''}" data-scsmode="contains">Contient</button><button class="chip${S.ui.fuzzy ? ' on' : ''}" data-scsfuzzy aria-pressed="${!!S.ui.fuzzy}">Orthographe approchante</button></div>
      <div class="chips small">${KINDS.map(([k, l]) => `<button class="chip${st.kind === k ? ' on' : ''}" data-scskind="${k}">${l}</button>`).join('')}</div><div id="scsres"><p class="hint">Lecture du texte…</p></div>`;
    if (!st.corpus) st.corpus = await Sc.loadCorpus(S.db);
    const inp = $('#scsq', sh.body);
    let seq = 0;
    const run = () => drawSearch(sh, inp.value, ++seq, () => seq);
    let tm = 0;
    inp.addEventListener('input', () => { clearTimeout(tm); tm = setTimeout(run, 200); });
    sh.body.addEventListener('click', async e => {
      const md = e.target.closest('[data-scsmode]'), fz = e.target.closest('[data-scsfuzzy]'), kd = e.target.closest('[data-scskind]');
      if (md) { S.ui.smode = md.dataset.scsmode === 'contains' ? 'contains' : 'word'; $$('[data-scsmode]', sh.body).forEach(z => z.classList.toggle('on', z === md)); }
      else if (fz) { S.ui.fuzzy = !S.ui.fuzzy; fz.classList.toggle('on', S.ui.fuzzy); fz.setAttribute('aria-pressed', String(S.ui.fuzzy)); }
      else if (kd) { st.kind = kd.dataset.scskind; $$('[data-scskind]', sh.body).forEach(z => z.classList.toggle('on', z === kd)); }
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
    const box = $('#scsres', sh.body), C = st.corpus, A = st.agg;
    if (!box) return;
    if (!C || !C.off) { box.innerHTML = '<p class="empty">Rien à chercher pour l\'instant.</p>'; return; }
    if (!q.trim()) { box.innerHTML = `<p class="hint">${n(C.msgs.length)} messages écrits, ${n(C.people.length)} amis, ${n(C.groups.length)} groupes.</p>`; return; }
    const t0 = performance.now();
    if (S.ui.fuzzy && !st.vocab) st.vocab = E.buildVocab(C.text);
    const plan = E.searchPlan(q, { mode: S.ui.smode === 'contains' ? 'contains' : 'word', fuzzy: !!S.ui.fuzzy }, S.ui.fuzzy ? st.vocab : null);
    const R = E.searchIn(C, plan, st.kind === 'all' ? {} : { ci: +st.kind });
    const groups = [[], [], []];
    for (const hh of R.hits) groups[C.ci[hh.i]].push(C.ref[hh.i]);
    // Messages : le texte d'origine (accents compris) est relu dans la base, pour les 60 plus récents
    const msgRefs = groups[0].map(i => C.msgs[i]).sort((x, y) => y[1] - x[1]);
    const recs = await Promise.all(msgRefs.slice(0, 60).map(m => E.getOne(S.db, 'scm', [Sc.ACC, m[0], m[1], m[2]])));
    if (my !== cur()) return;
    const ms = Math.round(performance.now() - t0);
    let html = `<p class="faint search-count">${pl(R.total, 'résultat', 'résultats')} · ${ms} ms</p>`;
    const label = c => { const cv = A.convs[c]; return cv ? cv[1] || (cv[0] ? 'Groupe' : nameOf(cv[2] || c)) : c; };
    if (msgRefs.length) {
      const rows = msgRefs.slice(0, 60).map((m, i) => { const r = recs[i]; return r ? `<button class="frow cmt" data-scconv="${esc(m[0])}" data-scfocus="${+m[1] || 0}|${esc(m[2])}"><div class="main"><div class="t pii">${hlText(r.x || '', plan)}</div><div class="faint">${m[3] ? 'toi · ' : ''}${P(label(m[0]))} · ${fdtm(m[1])}</div></div></button>` : ''; });
      html += `<h3 class="sec">${KIND_H[0]} <span class="faint">${n(msgRefs.length)}</span></h3><div class="plist">${moreList(rows.filter(Boolean), 10)}</div>${msgRefs.length > 60 ? '<p class="faint">Les 60 plus récents ; précise ta recherche pour les autres.</p>' : ''}`;
    }
    if (groups[1].length) html += `<h3 class="sec">${KIND_H[1]} <span class="faint">${n(groups[1].length)}</span></h3><div class="plist">${moreList(groups[1].map(i => C.people[i]).map(u => `<button class="frow" data-scp="${esc(u)}"><div class="main"><div class="t pii">${hlText(nameOf(u), plan)}</div><div class="faint pii">@${hlText(u, plan)}</div></div><div class="end">Fiche ›</div></button>`), 10)}</div>`;
    if (groups[2].length) html += `<h3 class="sec">${KIND_H[2]} <span class="faint">${n(groups[2].length)}</span></h3><div class="plist">${moreList(groups[2].map(i => C.groups[i]).map(c => `<button class="frow" data-scconv="${esc(c)}"><div class="main"><div class="t pii">${hlText(label(c), plan)}</div></div><div class="end">Ouvrir ›</div></button>`), 10)}</div>`;
    box.innerHTML = R.total ? html : html + '<p class="empty">Aucun résultat. Essaie un mot plus court.</p>';
  }

  /* ---------- Réglages et import ---------- */
  function settingsHTML() {
    if (!st.acc) return '';
    const imps = (st.acc.imports || []).slice().reverse();
    return `<div class="card" id="sc-card"><h2><span class="h-ic">${GHOST}</span>Snapchat</h2><p class="faint">${st.acc.user ? `<span class="pii">@${esc(st.acc.user)}</span> · ` : ''}${pl(imps.length, 'import', 'imports')} · ${esc(summary())}</p>
      <details class="fold"><summary>Imports Snapchat (${n(imps.length)})</summary>${imps.map(i => `<div class="snap"><div class="main"><div>${esc(fdk(i.date))}${i.older ? ' <span class="badge">Plus ancien</span>' : ''}</div>
        <div class="faint">${pl(i.parts.length, 'fichier', 'fichiers')} · ${size(i.size)} · +${n(i.added.m)} messages, +${n(i.added.s)} snaps, +${n(i.added.mem)} Souvenirs${i.friends != null ? ` · liste de ${pl(i.friends, 'ami', 'amis')}` : ''}${i.media ? ` · ${pl(i.media, 'fichier ignoré', 'fichiers ignorés')} (${size(i.mediaSize)})` : ''}</div></div></div>`).join('')}
        <div class="actions"><button class="btn sm" data-screcalc>Recalculer les statistiques</button><button class="btn sm danger" data-scwipe>Effacer Snapchat</button></div></details></div>`;
  }
  function resultHTML(r) {
    const L = [];
    if (r.seen.m || r.added.m) L.push(`Discussions : ${n(r.added.m)} messages ajoutés${r.known.m ? `, ${n(r.known.m)} déjà connus` : ''}`);
    if (r.seen.s || r.added.s) L.push(`Snaps : ${n(r.added.s)} ajoutés${r.known.s ? `, ${n(r.known.s)} déjà connus` : ''}`);
    if (r.seen.mem || r.added.mem) L.push(`Souvenirs : ${n(r.added.mem)} ajoutés${r.known.mem ? `, ${n(r.known.mem)} déjà connus` : ''} (liste seulement, sans les photos ni les liens)`);
    if (r.friends != null) L.push(`Liste d'amis : ${pl(r.friends, 'ami', 'amis')}, datée du ${fdk(r.date)}`);
    if (!r.files.chat && !r.files.snap) L.push("Ni discussions ni snaps dans cette archive : dans « Mes données », coche « Historique des discussions » (Chat History)");
    if (r.media) L.push(`${pl(r.media, 'fichier ignoré', 'fichiers ignorés')} sans être ouvert${r.media > 1 ? 's' : ''} (photos, vidéos, pages web : ${size(r.mediaSize)})`);
    if (r.other) L.push(`${pl(r.other, 'autre fichier de données', 'autres fichiers de données')} pas encore analysé${r.other > 1 ? 's' : ''} (positions, Bitmoji, recherches…)`);
    if (r.older) L.push('Archive plus ancienne que la dernière importée : rien de remplacé, seuls les éléments manquants ont été ajoutés');
    for (const e of r.errors || []) L.push('Illisible : ' + e);
    return `<div class="res"><b>Snapchat</b>${r.user ? ` · <span class="pii">@${esc(r.user)}</span>` : ''} · export du ${esc(fdk(r.date))} · ${pl(r.parts, 'fichier', 'fichiers')} (${size(r.size)})<br><span class="faint">${L.map(esc).join('<br>')}</span></div>`;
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
      if (x.dataset.scanec === 'share') { const f = curFact(); if (f) U.shareFactObj(Object.assign({}, f, { id: 'snap-' + f.id })); return true; }
      const A = st.an, sec = $('#anec .anec');
      if (A && sec && A.facts.length) { A.pos = (A.pos + 1) % A.facts.length; sec.innerHTML = factInner(); const m = $('.mascot', sec), bb = $('.bubble', sec); if (m) m.classList.add('pop'); if (bb) bb.classList.add('in'); }
      return true;
    }
    if (g('[data-screcalc]')) { const r = await U.runTask('aggregate', { accs: [], mods: ['snapchat'] }, { phase: 'final' }); toast(r && r.error ? 'Recalcul impossible : ' + r.error : 'Statistiques Snapchat recalculées'); U.render(); return true; }
    if (g('[data-scwipe]')) {
      const ok = await U.dialog({ title: 'Effacer Snapchat ?', text: 'Discussions, snaps, Souvenirs, listes d\'amis et profil Snapchat sont supprimés de ce téléphone. Instagram et YouTube ne bougent pas. Impossible à annuler, sauf avec une sauvegarde.', buttons: [{ label: 'Effacer', value: true, cls: 'danger' }, { label: 'Annuler', value: false }] });
      if (!ok) return true;
      const r = await U.runTask('mod', { plat: 'snapchat', op: 'wipe' }, { phase: 'final', show: false });
      toast(r && r.error ? 'Effacement impossible : ' + r.error : 'Snapchat effacé');
      U.go('reglages');
      return true;
    }
    return false;
  }
  main.addEventListener('input', e => { if (e.target.id === 'scq') { st.q = e.target.value; drawList(); } });

  /* ---------- Guide de démarrage : les écrans propres à Snapchat ---------- */
  const ACCOUNTS = 'https://accounts.snapchat.com/';
  const guide = [
    { mood: 'pensif', h: 'Demande ton archive à Snapchat', body: () => `<ol class="g-steps"><li>Dans Snapchat, touche ton Bitmoji, puis la roue <b>Paramètres</b>, puis <b>Mes données</b>. Ou, depuis le navigateur : bouton ci-dessous, puis <b>Mes données</b>.</li>
      <li>Coche <b>Informations utilisateur</b> (amis, profil) et <b>Historique des discussions</b> (discussions et snaps).</li>
      <li>Facultatif : <b>Exporter vos souvenirs</b>, pour leurs dates et leurs lieux. L'archive devient lourde (photos et vidéos) : Miroir n'en lit que la liste.</li></ol>
      <a class="btn full" data-guide-snap href="${ACCOUNTS}" target="_blank" rel="noopener noreferrer">Ouvrir le site de Snapchat</a><p class="faint">Il s'ouvre dans ton navigateur, sur le site de Snapchat. Miroir n'y a pas accès.</p>` },
    { mood: 'surpris', h: 'Les deux bons réglages', body: () => `<div class="g-choice"><div><span class="g-ok" aria-hidden="true">✓</span><b>« Exporter des fichiers JSON »</b><span class="faint">indispensable : sans lui, Snapchat n'envoie que des pages web, et Miroir le dira sans rien importer</span></div></div>
      <div class="g-choice"><div><span class="g-ok" aria-hidden="true">✓</span><b>Plage de dates : désactivée</b><span class="faint">pour tout recevoir. Snapchat ne garde de toute façon qu'une partie des snaps et des discussions : refais un export de temps en temps, Miroir additionne les tranches sans doublon.</span></div></div>
      <p>Confirme ton adresse e-mail et envoie : Snapchat prévient quand l'archive est prête (quelques heures, parfois plus), à télécharger depuis « Voir les exportations ».</p>` },
    { mood: 'fier', h: 'Importe le .zip tel quel', body: () => `<p>Télécharge le fichier <b>mydata~….zip</b> et importe-le ici <b>sans le décompresser</b>. S'il y a plusieurs parties, sélectionne-les toutes d'un coup : Miroir ne lit que le dossier <span class="mono">json</span>, jamais les photos ni les vidéos.</p>
      <p class="faint">Tu peux aussi importer un seul fichier, comme <span class="mono">chat_history.json</span> ou <span class="mono">friends.json</span>. Chaque nouvel export ajoute sa liste d'amis datée : Miroir montre qui est arrivé et qui est parti entre deux.</p>
      ${S.installEvt ? '<button class="btn" data-guide-install>Installer Miroir</button>' : ''}` },
  ];

  return { id: 'snapchat', label: 'Snapchat', nav, switchLabel: 'Snaps ou messages', load, hasData, summary, switchOpts, setFilter, view, click, openSearch, settingsHTML, resultHTML, guide, personSheet, daySheet, convSheet, cardRows: year => (hasData() ? Sc.cardRows(st.agg, year) : []) };
}
snapchatUI.VERSION = '5.2.3';
if (typeof self !== 'undefined') (self.MIROIR_UI = self.MIROIR_UI || {}).snapchat = snapchatUI;
