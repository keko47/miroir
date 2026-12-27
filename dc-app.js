/* Miroir 5.8.0 — module Discord (interface).
 * Créé au lancement par app.js avec la boîte à outils commune (U) et les fonctions du moteur Discord (T).
 * 4 onglets : Accueil, Salons (privés, groupes, serveurs), Activité (rythme, vocal, jeux, appareils, « Ce que Discord note sur toi »), Anecdotes.
 * Règle d'honnêteté : Discord n'exporte que ce que tu as envoyé. Aucune réponse reçue, donc ni délai, ni part de discussion ; l'accueil et les fiches le disent.
 * Un nom de personne, de salon, de serveur, de jeu, un message portent la classe pii : le mode discret les floute, chiffres et graphiques restent lisibles. */
function discordUI(U, T) {
  'use strict';
  const { S, E, $, esc, n, pl, size, DAYF, ICON, main, sheet, toast, drawBars, heatHTML, placeHourLabels, moreList, avatar, emoShow, LG, LX, $k, word } = U;
  const dur = s => T.spent(s).replace(/ /g, '\u00a0'); // « 1 h 56 » ne se coupe pas en fin de ligne
  // Le traducteur commun, plus l'espace insécable devant « : ; ? ! » : posée sur les phrases de Miroir, jamais sur les noms qu'elles contiennent
  const glued = new WeakMap(), $t = (s, ...v) => { if (!LG.fr() || !Array.isArray(s)) return typeof s === 'string' ? U.nbspFr(U.$t(s)) : U.$t(s, ...v); if (!glued.has(s)) glued.set(s, s.map(U.nbspFr)); return glued.get(s).reduce((out, x, i) => out + v[i - 1] + x); };
  const { P, fdm, fdtm, fdk, HM, MSF, cap, range, dayName, dayTitle, kvn, fill, hbars, hoursHTML, shuffle, hlText, group, why } = U.K; // pièces communes (kit.js)
  const st = (S.P.discord = { r: null, corpus: null, vocab: null, kind: 'all', an: null, off: 0, tab: 'all', by: 'g', mes: 'msg', clk: 'msg', mois: '' });
  const A = () => (st.r && st.r.agg) || null, line = paths => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${paths}</svg>`;
  const HASH_IC = line('<path d="M9.5 4.5 7.8 19.5M16.2 4.5l-1.7 15M4.8 9.3h15.2M4 14.7h15.2"/>'), VOICE_IC = line('<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z"/><path d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11"/>'),
    PPL_IC = line('<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.6-3.6 3.3-5.5 6.5-5.5s5.9 1.9 6.5 5.5"/><path d="M16 4.8a3.5 3.5 0 0 1 0 6.4M18.5 14.8c1.7.8 2.8 2.5 3 5.2"/>'), SRV_IC = line('<rect x="4" y="4.5" width="16" height="6.2" rx="1.6"/><rect x="4" y="13.3" width="16" height="6.2" rx="1.6"/><path d="M7.5 7.6h.01M7.5 16.4h.01"/>');

  /* ---------- Données ---------- */
  async function load() { st.r = await T.load(S.db); st.an = null; st.corpus = null; st.vocab = null; }
  const hasData = () => !!A();
  function summary() {
    if (!hasData()) return $t('Pas encore importé');
    const g = A(), sv = g.srv.on + g.srv.mute;
    return [g.n ? pl(g.n, 'message envoyé', 'messages envoyés') : '', sv ? pl(sv, 'serveur', 'serveurs') : '', !g.n && g.tel ? pl(g.tel.n, 'évènement', 'évènements') : ''].filter(Boolean).join(' · ') || $t('Importé');
  }
  const nav = LG.keep(() => ({ accueil: [$t('Accueil')], relations: [$t('Salons'), HASH_IC], activite: [$t('Activité')], anecdotes: [$t('Anecdotes')] }));
  const sens = { gens: 'relations', activite: 'activite', anecdotes: 'anecdotes' }; // pour garder le même onglet en changeant de plateforme
  function view(v) {
    if (!hasData()) { main.innerHTML = `<div class="view empty"><p>${$t`Rien à refléter ici pour l'instant : pas encore d'archive Discord.`}</p><p><button class="btn pri" data-act="pick">${ICON.upload}${$t`Importer mon archive`}</button></p><p><button class="btn" data-act="guide">${$t`Comment l'obtenir`}</button></p></div>`; return; }
    ({ accueil: home, relations: channels, activite: activity, anecdotes: anecdotesView })[v]();
  }

  /* ---------- Morceaux communs ---------- */
  const dec = x => LG.n(Math.round(10 * x) / 10), msgs = k => pl(k, 'message', 'messages'), avg = x => { const t = x.tx == null ? x.t : x.tx; return t ? dec(x.w / t) : '—'; };
  const pc = (a, b) => { const v = (100 * a) / (b || 1); return $t`${v < 10 ? dec(v) : n(Math.round(v))} %`; };
  const two = (a, b) => `<span class="two"><span>${a}</span> <span>${b}</span></span>`; // deux informations sur une ligne, ou l'une sous l'autre : jamais coupées en plein milieu
  // Noms : un groupe sans nom se dit par ses membres ; l'archive ne connaît parfois plus la personne en face
  const chanOf = c => (A() ? A().chans.find(x => x.c === c) : null) || null, guildOf = g => (A() ? A().guilds.find(x => x.g === g) : null) || null;
  const chanName = c => (c && (c.t || T.groupName(c.m, A().names))) || '', noName = c => (c && c.k === 'dm' ? $t('Compte inconnu') : c && c.k === 'grp' ? $t('Groupe sans nom') : $t('Salon sans nom'));
  const chanText = c => (chanName(c) ? (c.k === 'srv' ? '#' : '') + chanName(c) : noName(c)), chanHTML = c => (chanName(c) ? P(chanText(c)) : esc(noName(c)));
  const guildText = g => (g && g.t) || $t('Serveur sans nom'), guildHTML = g => (g && g.t ? P(g.t) : esc($t('Serveur sans nom')));
  const names = () => Object.fromEntries(A().chans.filter(c => c.t).map(c => [c.c, c.t])); // « <#123> » dans un message
  const KINDS = LG.keep(() => ({ dm: $t('Message privé'), grp: $t('Groupe'), srv: $t('Salon de serveur'), autre: $t('Salon') })), TYPES = LG.keep(() => ({ __proto__: null, vocal: $t('vocal'), annonce: $t('annonces'), fil: $t('fil'), forum: $t('forum') }));
  // Où se trouve un salon : son serveur, sinon son genre
  const whereHTML = c => (!c ? '' : c.g ? guildHTML(guildOf(c.g)) + (c.y && TYPES[c.y] ? ` · ${TYPES[c.y]}` : '') : KINDS[c.k] || KINDS.autre);
  const face = (c, big) => (c.k === 'dm' && c.t ? avatar(c.t, big) : `<span class="pav${big ? ' big' : ''}">${c.k === 'grp' || c.k === 'dm' ? PPL_IC : c.y === 'vocal' ? VOICE_IC : HASH_IC}</span>`), guildFace = big => `<span class="pav${big ? ' big' : ''}">${SRV_IC}</span>`;
  // Une ligne de classement : rang, visage, nom, détail, barre à l'échelle du premier
  const rkRow = (attr, rank, pic, name, sub, end, bar) => `<button class="prow rk" ${attr}><span class="rkn num">${rank}</span>${pic}<div class="main"><div class="t">${name}</div><div class="s">${sub}</div><div class="bar-track"><i data-w="${bar}"></i></div></div><span class="end num">${end}</span></button>`;
  const chanRow = (c, rank, tot, max) => rkRow(`data-dcchan="${esc(c.c)}"`, rank, face(c), chanHTML(c), two(whereHTML(c), msgs(c.n)), pc(c.n, tot), (100 * c.n) / max);
  const guildRow = (g, rank, tot, max) => rkRow(`data-dcguild="${esc(g.g)}"`, rank, guildFace(), guildHTML(g), two(msgs(g.n), pl(g.ch, 'salon', 'salons')), pc(g.n, tot), (100 * g.n) / max);
  const quiet = (g, sub) => `<button class="frow" data-dcguild="${esc(g.g)}"><div class="main"><div class="t">${guildHTML(g)}</div>${sub ? `<div class="faint">${sub}</div>` : ''}</div><div class="end">›</div></button>`;
  const PIECES = LG.keep(() => ({ i: $t('Images'), g: $t('GIF'), v: $t('Vidéos'), a: $t('Audios'), f: $t('Autres fichiers') }));
  const kept = L => L.filter(x => x[1]); // libellés de Miroir et leur nombre : ce qui vaut zéro n'a pas de ligne
  // Ce que contient ce que tu as envoyé, en barres : les pièces jointes par genre, puis le reste
  const contents = g => kept([...Object.keys(PIECES).map(k => [PIECES[k], g.pk[k] || 0]), [$t('Liens'), g.links], [$t('Mentions'), g.ment], [$t('Émojis de serveur'), g.emoC], ['@everyone', g.every], [$t('Sans rien dedans'), g.empty]]).sort((x, y) => y[1] - x[1]);

  /* ---------- Accueil ---------- */
  function quips(g) {
    const t = g.tel, a = g.chans[0], b = g.chans[1], L = [['nuit', { n: g.night, tot: g.n || 1, quoi: $t('messages envoyés') }], ['serie', { n: g.streak ? g.streak.n : 0 }], ['rafale', { n: g.best ? g.best.n : 0, quoi: $t('messages') }], ['muets', { n: g.srv.mute, on: g.srv.on }]];
    if (t) L.push(['greffier', { n: t.n, msgs: t.msgs }], ['vocal', { sec: t.sec }]);
    if (b) L.push(['ecrase', { n: a.n, next: b.n, tot: g.n, sujet: $t('Ton salon n° 1'), quoi: $t('messages'), suivant: $t('le suivant') }]);
    return L;
  }
  const yearsOf = tm => { const a = new Date(tm), b = new Date(); return b.getFullYear() - a.getFullYear() - (b.getMonth() < a.getMonth() || (b.getMonth() === a.getMonth() && b.getDate() < a.getDate()) ? 1 : 0); };
  function home() {
    const g = A(), t = g.tel, k = (t && t.k) || {}, r = st.r, pr = r.prof, K = U.K.tile, L = [], sv = g.srv, y = r.acc.since ? yearsOf(r.acc.since) : 0;
    if (sv.on + sv.mute) L.push(K('data-dctab="srv"', $t('Serveurs'), n(sv.on + sv.mute), sv.listed ? (sv.mute ? $t`dont ${pl(sv.mute, 'silencieux', 'silencieux')}` : $t('tous avec un message de toi')) : $t('où tu as écrit'), { w: 1 }));
    if (pr && pr.rel && pr.rel.ami) L.push(K('data-dctab="dm"', $t('Amis'), n(pr.rel.ami), g.kinds.dm[0] ? pl(g.kinds.dm[0], 'message privé ouvert', 'messages privés ouverts') : $t('dans ta liste')));
    if (t && t.sec) L.push(K('data-dcjump="vocal"', $t('En vocal'), dur(t.sec), t.long ? $t`au plus long : ${dur(t.long)}` : ''));
    if (k.call || k.jc || k.miss) L.push(K('data-dcjump="vocal"', $t('Appels lancés'), n(k.call || 0), k.miss ? pl(k.miss, 'manqué', 'manqués') : pl(k.jc || 0, 'rejoint', 'rejoints')));
    if (k.app) L.push(K('data-dcjump="horloge"', $t('Ouvertures'), n(k.app), $t`${dec(k.app / Math.max(1, t.active))} par jour d'activité`));
    if (r.acc.since) L.push(K('data-dcjump="couverture"', $t('Compte créé'), esc(fdm(r.acc.since)), y ? $t`${pl(y, 'an', 'ans')} d'ancienneté` : $t('cette année'), { vt: 1 }));
    if (g.streak && g.streak.n > 1) L.push(K(`data-dcday="${esc(g.streak.from)}"`, $t('Plus longue série'), `${n(g.streak.n)} <span class="faint">${$t`jours`}</span>`, $t`depuis le ${fdk(g.streak.from)}`));
    const big = g.n || !t ? { n: g.n, sub: word(g.n, 'message envoyé', 'messages envoyés'), per: range(g.first, g.last), months: g.months, hours: g.hours } : { n: t.n, sub: word(t.n, 'évènement noté par Discord', 'évènements notés par Discord'), per: range(t.first, t.last), months: t.months, hours: t.opens };
    main.innerHTML = `<div class="view dc">${U.K.hero({ plat: 'discord', badge: 'Discord', who: r.acc.user ? `<span class="pii">@${esc(r.acc.user)}</span>` : '', ...big, note: g.n ? $t`Tes messages seulement : Discord n'exporte pas ceux des autres.` : '', quips: quips(g) })}
      ${U.K.tiles(L)}${shockCard(g)}${topChans(g)}${contentCard(g)}${U.shareTiles()}${g.n ? `<div class="card" id="dcotd">${otdHTML()}</div>` : ''}${coverHTML(g)}</div>`;
    fill(main);
  }
  // Ce que tu as écrit, face à ce que Discord a noté : même période des deux côtés
  function shockCard(g) {
    const t = g.tel, a = st.r.arch;
    if (!t || !t.n) return '';
    return `<div class="card" id="dc-choc"><h2>${t.msgs ? $t`${n(Math.round(t.n / t.msgs))} évènements par message` : $t('Aucun message, mais du monde au greffe')}</h2><p class="faint">${$t`${cap(range(t.first, t.last))}, ce que tu as écrit et ce que Discord a noté pendant ce temps.`}</p>
      ${hbars([[$t('Tes messages'), t.msgs], [$t('Évènements notés'), t.n]])}${a && a.size ? `<p class="faint">${$t`${size(a.size)} de télémétrie dans ton archive, lus ligne par ligne. Il n'en reste ici que des comptes.`}</p>` : ''}
      <div class="actions"><button class="btn sm" data-dcjump="note">${$t`Voir ce que Discord note`}</button></div></div>`;
  }
  function topChans(g) {
    if (!g.chans.length) return '';
    const max = Math.max(1, g.chans[0].n);
    return `<div class="card" id="dc-top"><h2>${$t`Tes salons`}</h2><p class="faint">${$t`Là où partent tes messages, tout confondu. Appuie sur une ligne pour sa fiche.`}</p><div class="plist ranks wr">${moreList(g.chans.slice(0, 20).map((c, i) => chanRow(c, i + 1, g.n, max)), 5)}</div>${g.chans.length > 20 ? `<div class="actions"><button class="btn sm" data-dctab="all">${$t`Tous les salons`}</button></div>` : ''}</div>`;
  }
  function contentCard(g) {
    const L = contents(g);
    if (!g.n) return '';
    return `<div class="card" id="dc-contenu"><h2>${$t`Ce que tu envoies`}</h2><div class="kv two trio">${kvn(g.w, 'mot écrit', 'mots écrits')}<div><b>${avg(g)}</b><span>${$t`mots par message`}</span></div>${kvn(g.p, 'pièce jointe', 'pièces jointes')}</div>${L.length ? `<div class="gap">${hbars(contents(g))}</div>` : ''}
      <p class="faint">${$t`Des pièces jointes, l'archive ne donne que l'adresse : Miroir en garde le genre et le nombre, rien d'autre.`}${g.empty ? ` ${$t`Sans rien dedans : autocollants, appels, épingles. Discord ne dit pas lequel.`}` : ''}</p>${g.hosts.length ? `<h3 class="sec">${$t`Sites partagés`}</h3>${hbars(g.hosts.slice(0, 8).map(([h, v]) => [h, v, '', true]))}` : ''}</div>`;
  }
  function coverHTML(g) {
    const r = st.r, a = r.arch, R = U.K.coverRow, L = [];
    if (g.n) L.push(R($t('Messages'), `${pl(g.n, 'message envoyé', 'messages envoyés')}, ${range(g.first, g.last)}`));
    if (g.srv.listed) L.push(R($t('Serveurs'), $t`${pl(g.srv.on + g.srv.mute, 'serveur', 'serveurs')} dans ta liste, ${fdk(lastImport())}`));
    if (g.tel) L.push(R($t('Télémétrie'), `${pl(g.tel.n, 'évènement daté', 'évènements datés')}, ${range(g.tel.first, g.tel.last)}${a && a.undated ? ` · ${pl(a.undated, 'sans date', 'sans date')}` : ''}`));
    if (r.acc.since) L.push(R($t('Compte'), $t`créé le ${fdm(r.acc.since)}, d'après son numéro`));
    return U.K.cover('dc-couverture', $t`Discord n'exporte que ce que tu as envoyé, sans les réponses : Miroir n'affiche donc ni délai de réponse, ni part de discussion. Les messages effacés, et ceux de comptes ou de salons disparus, peuvent manquer (${pl(r.acc.imports.length, 'import', 'imports')} jusqu'ici).`, L, $t('Jamais lus : e-mail, téléphone, date de naissance, paiements, notes sur les autres. Jamais gardés : adresses IP, villes, noms de tes comptes reliés, adresses des pièces jointes, évènements eux-mêmes.'));
  }
  const lastImport = () => st.r.acc.imports.reduce((d, i) => (i.date > d ? i.date : d), '');

  /* ---------- Ce jour-là ---------- */
  const otdHTML = () => U.K.otdHTML({ off: st.off, items: T.otdItems(A()), attr: 'data-dcotd', intro: $t('Ce que tu écrivais à cette date exacte, les années précédentes (heure du téléphone).'), rows: L => L.map(i => { const c = chanOf(i.top); return `<button class="frow" data-dcday="${esc(i.dk)}"><div class="main"><div class="t">${msgs(i.n)}</div>${c ? `<div class="faint">${$t`surtout dans ${chanHTML(c)}`}</div>` : ''}</div><div class="end">${$t`Voir la journée ›`}</div></button>`; }).join('') });

  /* ---------- Salons et serveurs ---------- */
  const TABS = LG.keep(() => [['all', $t('Tous')], ['dm', $t('Privées‖salons')], ['grp', $t('Groupes')], ['srv', $t('Serveurs')]]);
  function channels() {
    const g = A(), cnt = { all: g.chans.length, dm: g.kinds.dm[0], grp: g.kinds.grp[0], srv: g.guilds.length };
    if (!cnt[st.tab]) st.tab = 'all';
    const lede = { all: $t('Salons privés, groupes et serveurs, du plus rempli au plus calme. Seuls tes messages comptent.'), dm: $t('Tes messages privés, un par personne. Ses réponses ne sont pas dans l\'archive.'), grp: $t('Tes groupes privés.'), srv: $t('Tes serveurs : ceux où tu écris, ceux où tu te tais, ceux que tu as quittés.') }[st.tab], long = (st.tab === 'srv' ? g.guilds.length : cnt[st.tab]) > 8;
    main.innerHTML = `<div class="view dc"><h1 class="ttl">${$t`Salons`}</h1><p class="lede">${esc(lede)}</p>
      <div class="chips" role="tablist">${TABS.filter(([k]) => cnt[k] || k === 'all').map(([k, l]) => `<button class="chip${st.tab === k ? ' on' : ''}" data-dctab="${k}" role="tab" aria-selected="${st.tab === k}">${l} <b>${n(cnt[k])}</b></button>`).join('')}</div>
      ${st.tab === 'srv' && g.kinds.srv[0] ? `<div class="chips small"><button class="chip${st.by === 'g' ? ' on' : ''}" data-dcby="g">${$t`Par serveur`}</button><button class="chip${st.by === 'c' ? ' on' : ''}" data-dcby="c">${$t`Par salon`}</button></div>` : ''}
      ${long ? `<label class="search">${ICON.search}<input type="search" id="dcq" placeholder="${$t`Filtrer par nom`}" autocomplete="off" autocapitalize="off" spellcheck="false"></label>` : ''}<div id="dclist"></div></div>`;
    drawList('');
    fill(main);
  }
  const PALE = q => `<p class="empty">${q ? $t('Aucun salon ni serveur de ce nom.') : $t('Rien ici : aucun message de toi dans cette archive.')}</p>`;
  function drawList(q) {
    const box = $('#dclist'), g = A(), nq = E.normText(q || '').trim(), hit = t => !nq || E.normText(t).includes(nq);
    if (!box) return;
    const ranked = R => (R.length ? `<div class="plist ranks lbox wr">${moreList(R, 25)}</div>` : '');
    if (st.tab === 'srv' && st.by === 'g') {
      const on = g.guilds.filter(x => x.n), tot = g.kinds.srv[1], max = Math.max(1, ...on.map(x => x.n)), left = x => g.srv.listed && !x.on;
      const act = on.map((x, i) => [x, i + 1]).filter(([x]) => hit(guildText(x))), mute = g.guilds.filter(x => !x.n && x.on && hit(guildText(x)));
      box.innerHTML = (ranked(act.map(([x, i]) => { const r = guildRow(x, i, tot, max); return left(x) ? r.replace('<div class="s">', `<div class="s"><span class="badge">${$t`quitté`}</span> `) : r; }))
        + (g.srv.listed ? (mute.length ? `<div class="card" id="dc-muets"><h2>${$t`Serveurs silencieux`} <span class="faint">${n(mute.length)}</span></h2><p class="faint">${$t`Dans ta liste, sans un seul message de toi dans l'archive. Lire compte aussi, mais ça ne se voit pas.`}</p><div class="plist">${moreList(mute.map(x => quiet(x, x.own ? $t('il est à toi') : '')), 10)}</div></div>` : '')
          : `<p class="hint">${$t`La liste de tes serveurs n'est pas dans cette archive : seuls ceux où tu as écrit apparaissent. Coche « Serveurs » la prochaine fois.`}</p>`)) || PALE(nq);
      if (nq && !act.length && !mute.length) box.innerHTML = PALE(nq);
    } else {
      const L = g.chans.filter(c => st.tab === 'all' || c.k === st.tab), tot = L.reduce((a, c) => a + c.n, 0), max = Math.max(1, ...L.map(c => c.n));
      box.innerHTML = ranked(L.map((c, i) => (hit(chanText(c)) || (c.g && hit(guildText(guildOf(c.g)))) ? chanRow(c, i + 1, tot, max) : '')).filter(Boolean)) || PALE(nq);
    }
    fill(box);
  }

  /* ---------- Fiches ---------- */
  const OWN = () => `<p class="faint">${$t`Seulement tes messages : Discord n'exporte pas ceux des autres.`}</p>`;
  const recordsHTML = (g, c) => {
    const L = [], go = (attr, t, d) => L.push(`<button class="frow" ${attr}><div class="main"><div class="t">${t}</div><div class="faint">${d}</div></div><div class="end">${$t`Voir ›`}</div></button>`), day = dk => `data-dcday="${esc(dk)}"${c ? ` data-dcin="${esc(c)}"` : ''}`;
    if (g.best) go(day(g.best.dk), $t('Journée record'), `${msgs(g.best.n)}, ${esc(dayName(g.best.dk))}`);
    if (g.streak && g.streak.n >= 3) go(day(g.streak.from), $t('Plus longue série'), $t`${pl(g.streak.n, 'jour', 'jours')} de suite, à partir du ${fdk(g.streak.from)}`);
    if (g.long && g.long.n >= 200) go(`data-dcread="${esc(g.long.c)}" data-dcfocus="${+g.long.tm || 0}|${esc(g.long.i)}"`, $t('Plus long message'), `${pl(g.long.n, 'caractère', 'caractères')}, ${fdm(g.long.tm)}`);
    return L.length ? `<h3 class="sec">${$t`Repères`}</h3><div class="plist">${L.join('')}</div>` : '';
  };
  const rhythmHTML = id => `<h3 class="sec">${$t`Mois par mois`}</h3><div class="chart" id="${id}"></div>`, restHTML = (g, c) => { const K = contents(g); return `<h3 class="sec">${$t`À quelle heure`}</h3>${hoursHTML(g.hours, $t('de tes messages'))}${recordsHTML(g, c)}${K.length ? `<h3 class="sec">${$t`Dans tes messages`}</h3>${hbars(contents(g))}` : ''}`; };
  async function chanSheet(id) {
    const c = chanOf(id);
    if (!c) return toast($t('Salon introuvable dans ton archive.'));
    const sh = sheet(KINDS[c.k] || KINDS.autre), G = T.measure(await T.chanRecords(S.db, id)), g = c.g && guildOf(c.g), days = Object.keys(G.days).length;
    sh.el.classList.add('tt-fiche');
    sh.body.innerHTML = `<div class="ent-head">${face(c, true)}<div><div class="n${chanName(c) ? ' pii' : ''}">${esc(chanText(c))}</div><div class="u">${range(G.first, G.last)}</div></div></div>
      <div class="kv two trio">${kvn(G.n, 'message envoyé', 'messages envoyés')}<div><b>${avg(G)}</b><span>${$t`mots par message`}</span></div>${kvn(days, 'jour où tu as écrit', 'jours où tu as écrit')}</div>
      ${g ? `<p class="faint">${$t`Sur le serveur ${guildHTML(g)}${c.y && TYPES[c.y] ? $t` (${TYPES[c.y]})` : ''}.`}</p>` : c.k === 'grp' && c.m ? `<p class="faint">${$t`${pl(c.m.length, 'autre membre', 'autres membres')} : ${c.m.map(m => (A().names[m] ? P(A().names[m]) : '')).filter(Boolean).join(', ') || $t('aucun de tes amis connus')}.`}</p>` : ''}${OWN()}
      ${rhythmHTML('dc-cm')}${restHTML(G, id)}<div class="actions"><button class="btn sm pri" data-dcread="${esc(id)}">${$t`Relire tes messages`}</button>${g ? `<button class="btn sm" data-dcguild="${esc(g.g)}">${$t`Fiche du serveur`}</button>` : ''}</div>`;
    fill(sh.body);
    drawBars($('#dc-cm', sh.body), G.months, $t('messages'));
  }
  async function guildSheet(id) {
    const g = guildOf(id), a = A();
    if (!g) return toast($t('Serveur introuvable dans ton archive.'));
    const C = a.chans.filter(c => c.g === id), voc = ((a.tel && a.tel.places) || []).find(p => p[0] === 'g' + id), sh = sheet($t('Serveur')), G = T.measure((await Promise.all(C.map(c => T.chanRecords(S.db, c.c)))).flat().sort((x, y) => x.tm - y.tm)), max = Math.max(1, ...C.map(c => c.n));
    const state = !a.srv.listed ? '' : g.on ? (g.n ? '' : $t('Tu en es membre, et l\'archive n\'y trouve aucun message de toi.')) : $t('Il n\'est plus dans ta liste : tu l\'as quitté, ou il a fermé.');
    sh.el.classList.add('tt-fiche');
    sh.body.innerHTML = `<div class="ent-head">${guildFace(true)}<div><div class="n${g.t ? ' pii' : ''}">${esc(guildText(g))}</div><div class="u">${G.n ? range(G.first, G.last) : $t('serveur silencieux')}</div></div></div>
      ${G.n || voc ? `<div class="kv two trio">${kvn(G.n, 'message envoyé', 'messages envoyés')}${kvn(C.length, 'salon où tu as écrit', 'salons où tu as écrit')}${voc ? `<div><b>${dur(voc[1])}</b><span>${$t`en vocal`}</span></div>` : `<div><b>${avg(G)}</b><span>${$t`mots par message`}</span></div>`}</div>` : ''}
      ${g.own ? `<p class="faint">${$t`Ce serveur est à toi.`}</p>` : ''}${state ? `<p class="faint">${state}</p>` : ''}${G.n ? OWN() : ''}
      ${C.length ? `<h3 class="sec">${$t`Ses salons`}</h3><div class="plist ranks wr">${moreList(C.map((c, i) => rkRow(`data-dcchan="${esc(c.c)}"`, i + 1, face(c), chanHTML(c), msgs(c.n), pc(c.n, G.n), (100 * c.n) / max)), 6)}</div>${rhythmHTML('dc-gm')}${restHTML(G, '')}` : ''}`;
    fill(sh.body);
    if (C.length) drawBars($('#dc-gm', sh.body), G.months, $t('messages'));
  }

  /* ---------- Relire tes messages ----------
   * focus : { tm, i } un message ; ou { dk } une journée */
  function bubble(r, cn) {
    const K = [...(r.p || '')], cnt = {}; for (const k of K) cnt[k] = (cnt[k] || 0) + 1;
    const JOINT = { i: [$k('image'), $k('images')], g: [$k('GIF'), $k('GIF')], v: [$k('vidéo'), $k('vidéos')], a: [$k('audio'), $k('audios')], f: [$k('fichier'), $k('fichiers')] }, x = r.x ? `<span class="pii">${esc(T.show(r.x, A().names, cn))}</span>` : '', joint = Object.keys(cnt).filter(k => JOINT[k]).map(k => pl(cnt[k], ...JOINT[k])).join(', ');
    return `<div class="msg me"><small>${HM.format(new Date(r.tm))}</small>${x}${joint ? `${x ? ' ' : ''}<i class="faint">${joint}</i>` : x ? '' : `<i class="faint">${$t`message sans texte`}</i>`}</div>`;
  }
  async function readSheet(id, focus) {
    const c = chanOf(id);
    if (!c) return toast($t('Salon introuvable dans ton archive.'));
    const sh = sheet(chanText(c));
    sh.el.classList.add('dc-lire');
    if (chanName(c)) sh.el.classList.add('pii-title');
    sh.body.innerHTML = `<p class="hint">${$t`Lecture de tes messages…`}</p>`;
    const all = await T.chanRecords(S.db, id), cn = names(), at = !focus ? -1 : all.findIndex(r => (focus.dk ? T.dkOf(r.tm) === focus.dk : r.tm === focus.tm && r.i === focus.i));
    let from = at >= 0 ? Math.max(0, at - 20) : Math.max(0, all.length - 150), to = at >= 0 ? Math.min(all.length, at + 130) : all.length;
    const draw = () => {
      let html = '', day = '';
      for (let i = from; i < to; i++) { const r = all[i], d = DAYF.format(new Date(r.tm)); if (d !== day) { html += `<div class="day">${esc(d)}</div>`; day = d; } html += `<div class="mwrap${i === at && !focus.dk ? ' focus' : ''}"${i === at ? ' data-here' : ''}>${bubble(r, cn)}</div>`; }
      return html;
    };
    sh.body.innerHTML = `<p class="faint">${$t`Un monologue, faute de mieux : Discord n'exporte pas les réponses.`}</p>
      <div class="actions"><button class="btn sm" data-dcchan="${esc(id)}">${$t`Fiche du salon`}</button></div>
      <div class="reader"><button class="btn sm full" data-dcolder>${$t`Plus anciens`}</button><div class="msgs">${draw()}</div><button class="btn sm full" data-dcnewer>${$t`Plus récents`}</button></div>`;
    const older = $('[data-dcolder]', sh.body), newer = $('[data-dcnewer]', sh.body), box = $('.msgs', sh.body), ends = () => { older.classList.toggle('hidden', from <= 0); newer.classList.toggle('hidden', to >= all.length); };
    ends();
    older.addEventListener('click', () => { const h0 = box.scrollHeight; from = Math.max(0, from - 200); box.innerHTML = draw(); ends(); sh.body.scrollTop += box.scrollHeight - h0; });
    newer.addEventListener('click', () => { to = Math.min(all.length, to + 200); box.innerHTML = draw(); ends(); });
    const f = $('[data-here]', box);
    setTimeout(() => { if (f) f.scrollIntoView({ block: focus.dk ? 'start' : 'center' }); else sh.body.scrollTop = sh.body.scrollHeight; }, 350);
  }
  // Une journée : les salons où tu as écrit, et ce que Discord a noté ce jour-là
  async function daySheet(dk, id) {
    if (id) return readSheet(id, { dk });
    const L = await T.dayRecords(S.db, dk), by = new Map(), ev = (A().tel && A().tel.days[dk]) || 0; for (const r of L) { const x = by.get(r.c) || [0, r.tm, r.tm]; x[0]++; x[2] = r.tm; by.set(r.c, x); }
    const sh = sheet(dayTitle(dk));
    sh.body.innerHTML = `<div class="kv">${kvn(L.length, 'message envoyé', 'messages envoyés')}${ev ? kvn(ev, 'évènement noté par Discord', 'évènements notés par Discord') : ''}</div>
      ${by.size ? `<h3 class="sec">${$t`Où tu as écrit`}</h3><div class="plist">${[...by].sort((x, y) => y[1][0] - x[1][0]).map(([k, x]) => `<button class="frow" data-dcday="${esc(dk)}" data-dcin="${esc(k)}"><div class="main"><div class="t">${chanHTML(chanOf(k))}</div><div class="faint">${whereHTML(chanOf(k))} · ${x[0] > 1 ? $t`de ${HM.format(new Date(x[1]))} à ${HM.format(new Date(x[2]))}` : $t`à ${HM.format(new Date(x[1]))}`}</div></div><div class="end num">${n(x[0])}</div></button>`).join('')}</div>` : `<p class="faint">${$t`Aucun message de toi ce jour-là. Discord, lui, prenait des notes.`}</p>`}`;
    fill(sh.body);
  }

  /* ---------- Activité ---------- */
  const both = g => g.n > 0 && !!g.tel, mesOf = g => (g.tel && (st.mes === 'tel' || !g.n) ? 'tel' : 'msg'), seg = (attr, cur, L) => `<div class="chips small">${L.map(([k, l]) => `<button class="chip${cur === k ? ' on' : ''}" ${attr}="${k}">${l}</button>`).join('')}</div>`;
  const MES = LG.keep(() => [['msg', $t('Tes messages')], ['tel', $t('Évènements notés')]]), CLK = LG.keep(() => [['msg', $t('Tes messages')], ['app', $t('Ouvertures')]]);
  function activity() {
    const g = A(), t = g.tel;
    main.innerHTML = `<div class="view dc"><h1 class="ttl">${$t`Activité`}</h1><p class="lede">${t ? $t('Quand tu écris, quand tu parles, à quoi tu joues, et ce que Discord en retient.') : $t('Quand tu écris. Le reste demande la rubrique « Activité » : elle n\'est pas dans cette archive.')}</p>
      ${monthCard(g)}${clockCard(g)}${voiceCard(t)}${gamesCard()}${actionsCard(t)}${devicesCard(t)}${noteCard(g)}</div>`;
    fill(main);
    placeHourLabels(main);
    drawMonths(g);
  }
  const drawMonths = g => { const b = $('#dc-m'); if (b) drawBars(b, mesOf(g) === 'tel' ? g.tel.months : g.months, mesOf(g) === 'tel' ? $t('évènements') : $t('messages')); };
  function monthCard(g) {
    const m = mesOf(g), D = m === 'tel' ? g.tel : g, ys = {}; for (const [k, v] of Object.entries(D.months)) ys[k.slice(0, 4)] = (ys[k.slice(0, 4)] || 0) + v;
    if (!D.first) return '';
    const Y = Object.keys(ys).sort();
    return `<div class="card" id="dc-mois"><h2>${$t`Mois par mois`}</h2>${both(g) ? seg('data-dcmes', m, MES) : ''}<p class="faint">${m === 'tel' ? pl(g.tel.n, 'évènement', 'évènements') : msgs(g.n)} ${range(D.first, D.last)}.</p><div class="chart" id="dc-m"></div>
      ${Y.length > 1 ? `<h3 class="sec">${$t`Année par année`}</h3>${hbars(Y.map(y => [y, ys[y]]))}` : ''}<h3 class="sec">${$t`Jour par jour`}</h3><div id="dc-jours">${calHTML(g)}</div></div>`;
  }
  // Un mois en calendrier. La couleur dit le nombre : quatre degrés, à l'échelle de la plus grosse journée du mois
  function calHTML(g) {
    const m = mesOf(g), days = m === 'tel' ? g.tel.days : g.days, ks = Object.keys(days).filter(k => days[k] > 0).sort(), lo = ks[0].slice(0, 7), hi = ks[ks.length - 1].slice(0, 7);
    if (!st.mois || st.mois < lo || st.mois > hi) st.mois = hi;
    const [y, mo] = st.mois.split('-').map(Number), nb = new Date(y, mo, 0).getDate(), lead = (new Date(y, mo - 1, 1).getDay() + 6) % 7, key = d => st.mois + '-' + String(d).padStart(2, '0'), V = Array.from({ length: nb }, (_, i) => days[key(i + 1)] || 0), max = Math.max(1, ...V), tot = V.reduce((a, b) => a + b, 0), lab = v => (m === 'tel' ? pl(v, 'évènement', 'évènements') : msgs(v));
    return `<div class="daynav"><button class="icon-btn" data-dcmonth="-1" aria-label="${$t`Mois précédent`}"${st.mois <= lo ? ' disabled' : ''}>‹</button><b>${esc(cap(MSF.format(new Date(y, mo - 1, 15))))}</b><button class="icon-btn" data-dcmonth="1" aria-label="${$t`Mois suivant`}"${st.mois >= hi ? ' disabled' : ''}>›</button></div>
      <div class="cal">${U.DAYS.map(d => `<span class="cd">${esc(d[0])}</span>`).join('')}${'<span></span>'.repeat(lead)}${V.map((v, i) => { const q = v ? Math.min(4, 1 + Math.floor((3.999 * v) / max)) : 0; return v ? `<button data-dcday="${key(i + 1)}" aria-label="${esc(`${dayName(key(i + 1))} : ${lab(v)}`)}">${i + 1}<i class="q${q}"></i></button>` : `<span class="no">${i + 1}<i class="q0"></i></span>`; }).join('')}</div>
      <p class="faint">${tot ? $t`${lab(tot)} ce mois-là. Touche un jour pour l'ouvrir.` : $t('Rien ce mois-là.')}</p>`;
  }
  function clockCard(g) {
    const t = g.tel, op = t && t.k.app, m = op && (st.clk === 'app' || !g.n) ? 'app' : 'msg', wd = new Array(7).fill(0);
    if (m === 'msg' && !g.n) return '';
    g.heat.forEach((v, i) => { wd[Math.floor(i / 24)] += v; });
    return `<div class="card" id="dc-horloge"><h2>${$t`Horloge`}</h2>${op && g.n ? seg('data-dcclk', m, CLK) : ''}${m === 'app' ? hoursHTML(t.opens, $t('des ouvertures')) + `<p class="faint">${$t`${pl(op, 'ouverture', 'ouvertures')} de l'appli, ${dec(op / Math.max(1, t.active))} par jour d'activité.`}${t.bestOpen ? ` ${$t`Record : ${n(t.bestOpen.n)} le ${fdk(t.bestOpen.dk)}.`}` : ''}</p>`
      : `${hoursHTML(g.hours, $t('de tes messages'))}<h3 class="sec">${$t`Jours de la semaine`}</h3>${hbars(U.DAYS.map((d, i) => [d, wd[i]]))}<h3 class="sec">${$t`Jour × heure`}</h3>${heatHTML(g.heat, 'dcheat', $t('messages'))}`}</div>`;
  }
  function voiceCard(t) {
    const k = (t && t.k) || {}, C = [[$t('Salons vocaux'), k.vj], [$t('Appels privés'), k.vd], [$t('Appels lancés'), k.call], [$t('Appels rejoints'), k.jc], [$t('Appels manqués'), k.miss], [$t('Messages vocaux'), k.vm]];
    if (!t || (!t.sec && !kept(C).length)) return '';
    const W = t.places.map(([p, s]) => { const id = p.slice(1), c = p[0] === 'c' ? chanOf(id) : null, g = p[0] === 'g' ? guildOf(id) : null, nm = g ? g.t : c ? chanName(c) : p[0] === 'c' ? A().names[id] || '' : ''; return [nm, s, p]; }), known = W.filter(x => x[0]), other = W.filter(x => !x[0]).reduce((a, x) => a + x[1], 0), max = Math.max(1, ...known.map(x => x[1]));
    return `<div class="card" id="dc-vocal"><h2>${$t`Vocal et appels`}</h2>${t.sec ? `<div class="kv two trio"><div><b>${dur(t.sec)}</b><span>${$t`en vocal`}</span></div>${kvn(k.vs || 0, 'passage', 'passages')}<div><b>${dur(t.long)}</b><span>${$t`le plus long, le ${fdm(t.longAt)}`}</span></div></div>` : ''}
      ${kept(C).length ? `<div class="gap">${hbars(kept(C))}</div>` : ''}${known.length ? `<h3 class="sec">${$t`Où tu parles`}</h3><div class="plist ranks wr">${moreList(known.map(([nm, s, p], i) => rkRow(p[0] === 'g' ? `data-dcguild="${esc(p.slice(1))}"` : `data-dcchan="${esc(p.slice(1))}"`, i + 1, p[0] === 'g' ? guildFace() : avatar(nm), P(nm), p[0] === 'g' ? $t('serveur') : $t('appel privé'), dur(s), (100 * s) / max)), 5)}</div>` : ''}${other ? `<p class="faint">${$t`${dur(other)} dans des lieux que l'archive ne nomme pas.`}</p>` : ''}
      ${t.sec ? why($t('Comment c\'est compté'), $t('Discord écrit la durée de chaque passage au moment du départ, micro coupé compris. Un passage noté deux fois ne compte qu\'une fois ; au-delà de 24 heures, il est écarté : c\'est l\'appli qui a oublié de raccrocher.')) : ''}</div>`;
  }
  function gamesCard() {
    const J = T.gamesOf(st.r), L = J.list, max = Math.max(1, ...L.map(x => x[1])), top = Math.max(1, ...L.map(x => x[2] + x[3]));
    if (!L.length && !J.unnamed) return '';
    const timed = L.some(x => x[1]), row = ([t, s, a, b], i) => `<div class="prow rk"><span class="rkn num">${i + 1}</span><div class="main"><div class="t">${P(t)}</div><div class="s">${[a ? pl(a, 'lancement', 'lancements') : '', b ? pl(b, 'relevé en cours de partie', 'relevés en cours de partie') : ''].filter(Boolean).join(' · ') || $t('temps noté dans ton compte')}</div><div class="bar-track"><i data-w="${timed ? (100 * s) / max : (100 * (a + b)) / top}"></i></div></div><span class="end num">${s ? dur(s) : ''}</span></div>`;
    return `<div class="card" id="dc-jeux"><h2>${$t`Jeux`}</h2><p class="faint">${$t`Ce que Discord a vu tourner sur ton appareil, que tu en aies parlé ou non.`}</p>${L.length ? `<div class="plist ranks wr">${moreList(L.map(row), 6)}</div>` : ''}${J.unnamed ? `<p class="faint">${L.length ? $t`${pl(J.unnamed, 'jeu', 'jeux')} de plus sans nom : ton compte n'en donne que le numéro.` : $t`${pl(J.unnamed, 'jeu', 'jeux')} sans nom, ${dur(J.sec)} en tout : ton compte n'en donne que le numéro.`}</p>` : ''}</div>`;
  }
  function actionsCard(t) {
    const k = (t && t.k) || {}, L = [[$t('Réactions ajoutées'), k.re], [$t('Réactions retirées'), k.rr], [$t('Recherches ouvertes'), k.so], [$t('Recherches lancées'), k.se], [$t('Messages modifiés'), k.ed], [$t('Messages supprimés'), k.de], [$t('Commandes de bots'), k.cmd]];
    if (!kept(L).length) return '';
    return `<div class="card" id="dc-actions"><h2>${$t`Tes gestes`}</h2><p class="faint">${$t`Tout ce qui n'est pas un message, et que Discord note quand même.`}</p>${hbars(kept(L))}${t.reacts.length ? `<h3 class="sec">${$t`Tes réactions préférées`}</h3><div class="words">${t.reacts.slice(0, 16).map(([e, v]) => `<span class="word${/^:/.test(e) ? ' pii' : ''}">${esc(emoShow(e))} <b>${n(v)}</b></span>`).join('')}</div>` : ''}</div>`;
  }
  function devicesCard(t) {
    const L = (t && t.devices) || [], ses = Object.entries((st.r.prof && st.r.prof.ses) || {}).sort((x, y) => y[1] - x[1]), k = (t && t.k) || {};
    if (!L.length && !ses.length) return '';
    return `<div class="card" id="dc-appareils"><h2>${$t`Appareils`}</h2>${L.length ? `<p class="faint">${$t`Relevés à chaque ouverture de l'appli.`}</p><div class="plist">${moreList(L.map(([d, v, a, b]) => { const [os, md, cl] = d.split('|'); return `<div class="frow"><div class="main"><div class="t">${P(md || os || cl || $t('Appareil sans nom'))}</div><div class="faint">${[md ? esc(os) : '', md || os ? esc(cl) : ''].filter(Boolean).join(' · ')}${(md && os) || ((md || os) && cl) ? ' · ' : ''}${range(a, b)}</div></div><div class="end num">${pl(v, 'relevé', 'relevés')}</div></div>`; }), 6)}</div>` : ''}
      ${k.su ? `<p class="faint">${$t`${pl(k.su, 'session complète', 'sessions complètes')}, ${dur(t.used)} en tout, appli ouverte.`}</p>` : ''}${ses.length ? `<h3 class="sec">${$t`Sessions connues de ton compte`}</h3><div class="plist">${ses.slice(0, 8).map(([d, v]) => `<div class="frow"><div class="main"><div class="t">${P(d)}</div></div><div class="end num">${pl(v, 'session', 'sessions')}</div></div>`).join('')}</div>` : ''}</div>`;
  }

  /* ---------- « Ce que Discord note sur toi » ----------
   * Le profil publicitaire (traits.json, quêtes), puis la télémétrie : combien, dans quels dossiers, sous quels noms, et ce qu'elle relève de l'appareil */
  const PLATE = LG.keep(() => ({ desktop: $t('Ordinateur'), mobile: $t('Téléphone'), web: $t('Navigateur'), android: 'Android', ios: 'iPhone', iphone: 'iPhone', console: $t('Console') }));
  const GEN = LG.keep(() => ({ jeux: $t('Genres de jeux, sur 90 jours'), mobile: $t('Genres de jeux mobiles'), video: $t('Films et séries'), musique: $t('Musique et audio') })), SPAN = LG.keep(() => [['g30', $t('30 derniers jours')], ['g90', $t('90 derniers jours')], ['g365', $t('un an')], ['g730', $t('deux ans')]]);
  // Les genres d'évènements les plus courants, en clair ; les autres restent sous leur nom de code, tel que Discord l'écrit
  const EV = LG.keep(() => ({ __proto__: null, app_opened: $t('Appli ouverte'), app_backgrounded: $t('Appli mise en arrière-plan'), app_ui_viewed: $t('Écran affiché'), session_start: $t('Début de session'), session_end: $t('Fin de session'), send_message: $t('Message envoyé'), ack_messages: $t('Messages marqués comme lus'), channel_opened: $t('Salon ouvert'), guild_viewed: $t('Serveur affiché'), open_modal: $t('Fenêtre ouverte'), open_popout: $t('Fiche ouverte'), notification_viewed: $t('Notification affichée'), notification_clicked: $t('Notification touchée'), add_reaction: $t('Réaction ajoutée'), join_voice_channel: $t('Salon vocal rejoint'), leave_voice_channel: $t('Salon vocal quitté'), launch_game: $t('Jeu lancé'), running_game_heartbeat: $t('Jeu en cours, relevé régulier'), message_edited: $t('Message modifié'), message_deleted: $t('Message supprimé'), search_started: $t('Recherche lancée'), experiment_user_triggered: $t('Test mené sur ton compte'), activity_updated: $t('Statut d\'activité mis à jour') }));
  const LINKED = { __proto__: null, battlenet: 'Battle.net', epicgames: 'Epic Games', github: 'GitHub', leagueoflegends: 'League of Legends', playstation: 'PlayStation', 'playstation-stg': 'PlayStation', riotgames: 'Riot Games', youtube: 'YouTube', tiktok: 'TikTok', paypal: 'PayPal', ebay: 'eBay', twitter: 'X (Twitter)', 'amazon-music': 'Amazon Music' };
  const tags = (L, max) => `<div class="words">${moreList(L.map(x => `<span class="word pub">${esc(x)}</span>`), max || 24)}</div>`;
  function noteCard(g) {
    const r = st.r, t = g.tel, a = r.arch, D = r.ads, k = (t && t.k) || {}, pr = r.prof, con = Object.keys((pr && pr.con) || {});
    if (!D && !a && !con.length) return '';
    let h = `<div class="card" id="dc-note"><h2>${$t`Ce que Discord note sur toi`}</h2><p class="faint">${$t`Tout vient de ton archive : son avis sur toi d'un côté, son registre de l'autre.`}</p>`;
    if (D) {
      const age = T.ageOf(D.age), kv = [D.age ? `<div><b>${age ? (age[1] ? $t`${age[0]} à ${age[1]} ans` : $t`${age[0]} ans et plus`) : esc(D.age)}</b><span>${$t`l'âge qu'il te donne`}</span></div>` : '', D.plat ? `<div><b>${esc(PLATE[D.plat.toLowerCase()] || D.plat)}</b><span>${$t`ton appareil principal, sur 30 jours`}</span></div>` : '', D.aud ? kvn(D.aud, 'liste d\'annonceur où tu figures', 'listes d\'annonceurs où tu figures') : '', D.apps ? kvn(D.apps, 'appli repérée sur ton téléphone', 'applis repérées sur ton téléphone') : '', D.sub == null ? '' : `<div><b>${D.sub ? $t('Oui') : $t('Non')}</b><span>${$t`abonnement payant en cours`}</span></div>`].filter(Boolean);
      const named = id => (a && a.apps && Object.hasOwn(a.apps, id) ? a.apps[id] : ''), ids = SPAN.filter(([q]) => (D.ids[q] || []).length), known = [...new Set(Object.values(D.ids).flat().map(named).filter(Boolean))];
      h += `<h3 class="sec">${$t`Pour ses annonceurs`}</h3>${kv.length ? `<div class="kv">${kv.join('')}</div>` : ''}${Object.keys(GEN).filter(q => (D.gen[q] || []).length).map(q => `<h4 class="sub4">${GEN[q]}</h4>${tags([...new Set(D.gen[q].map(q === 'jeux' || q === 'mobile' ? LX.genre : LX.sujet))])}`).join('')}
        ${ids.length ? `<h4 class="sub4">${$t`Jeux qu'il t'attribue`}</h4>${hbars(ids.map(([q, l]) => [l, D.ids[q].length]))}${known.length ? `<p class="faint">${$t`Parmi eux : ${known.slice(0, 12).map(P).join(', ')}.`}</p>` : ''}` : ''}
        ${D.audL ? `<h4 class="sub4">${$t`Listes d'annonceurs`}</h4>${tags(D.audL, 12)}` : ''}${D.appL ? `<h4 class="sub4">${$t`Applis repérées`}</h4><div class="words">${moreList(D.appL.map(x => `<span class="word pii">${esc(x)}</span>`), 16)}</div>` : ''}
        ${D.q ? `<p class="faint">${$t`Quêtes sponsorisées : ${pl(D.q[0], 'proposée', 'proposées')}, ${pl(D.q[1], 'acceptée', 'acceptées')}, ${pl(D.q[2], 'terminée', 'terminées')}.`}</p>` : ''}${U.K.noteLX(Object.values(D.gen).flat())}`;
    }
    if (con.length) h += `<h3 class="sec">${$t`Comptes reliés`}</h3>${tags(con.map(x => LINKED[x] || cap(x)))}<p class="faint">${$t`Le service seulement. Leurs noms, Miroir ne les garde pas.`}</p>`;
    if (a) {
      const by = Object.entries(a.by).sort((x, y) => y[1][0] - x[1][0]), extra = a.raw - a.uniq;
      h += `<h3 class="sec">${$t`Son registre`}</h3><div class="kv two trio">${kvn(a.uniq, 'évènement', 'évènements')}${kvn(a.raw, 'ligne écrite', 'lignes écrites')}${t && t.msgs ? `<div><b>${n(Math.round(t.n / t.msgs))}</b><span>${$t`évènements par message`}</span></div>` : `<div><b>${size(a.size)}</b><span>${$t`de texte`}</span></div>`}</div>
        ${by.length ? `<div class="gap">${hbars(by.map(([f, v]) => [f, v[0]]))}</div>` : ''}<p class="faint">${extra > 0 ? $t`Les dossiers se recopient : ${n(extra)} lignes en double, reconnues à leur identifiant et comptées une seule fois.` : $t('Aucune ligne en double entre les dossiers.')}</p>
        ${a.top.length ? `<h4 class="sub4">${$t`Le plus souvent noté`}</h4><div class="plist">${moreList(a.top.map(([e, v]) => `<div class="frow"><div class="main"><div class="t">${esc(EV[e] || e)}</div>${EV[e] ? `<div class="faint">${esc(e)}</div>` : ''}</div><div class="end num">${n(v)}</div></div>`), 6)}</div><p class="faint">${$t`${pl(a.kinds, 'genre d\'évènement', 'genres d\'évènements')} en tout. Sans traduction connue, le nom de code reste tel quel.`}</p>` : ''}`;
    }
    const M = [[$t('Adresse IP'), k.ip], [$t('Ville'), k.city], [$t('Fournisseur d\'accès'), k.isp], [$t('Décisions de pub'), k.ad], [$t('Mémoire utilisée'), k.mem], [$t('Processeur'), k.cpu], [$t('Température'), k.th], [$t('Saccades à l\'écran'), k.ja], [$t('Plantages'), k.cr]].sort((x, y) => (y[1] || 0) - (x[1] || 0));
    if (kept(M).length) h += `<h3 class="sec">${$t`Relevés au passage`}</h3><p class="faint">${$t`Le nombre d'évènements qui portent chacun de ces relevés.`}</p>${hbars(kept(M))}${t.isps.length ? `<p class="faint">${$t`Fournisseurs d'accès cités : ${t.isps.slice(0, 8).map(x => P(x[0])).join(', ')}.`}</p>` : ''}${k.ip || k.city ? `<p class="faint">${$t`Adresses IP et villes : comptées, jamais gardées.`}</p>` : ''}`;
    return h + '</div>';
  }

  // Aller à une carte, dans l'onglet qui la contient
  const PLACE = { contenu: 'accueil', choc: 'accueil', couverture: 'accueil', top: 'accueil', muets: 'relations' };
  function jump(sec) {
    const id = 'dc-' + sec, there = PLACE[sec] || 'activite', reach = k => { const el = document.getElementById(id); if (el) { if (el.tagName === 'DETAILS') el.open = true; el.scrollIntoView({ block: 'start' }); } else if (k) setTimeout(() => reach(k - 1), 60); };
    if (sec === 'muets') { st.tab = 'srv'; st.by = 'g'; if (S.view === there) channels(); }
    if (S.view !== there) { U.go(there); setTimeout(() => reach(20), 60); } else reach(0);
  }
  function tab(k) { st.tab = k; if (S.view !== 'relations') U.go('relations'); else channels(); }

  /* ---------- Anecdotes ---------- */
  function anecdotesView() {
    const g = A(), key = g.at + '|' + LG.lang();
    if (!st.an || st.an.key !== key) { const facts = T.anecdotes(st.r); st.an = { key, facts, order: shuffle(facts.map((_, i) => i)), pos: 0 }; }
    const emo = g.emojis.length || g.own.length ? `<h3 class="sec">${$t`Émojis`}</h3><div class="words">${g.emojis.map(([e, v]) => `<span class="word">${esc(emoShow(e))} <b>${n(v)}</b></span>`).join('')}${g.own.slice(0, 12).map(([e, v]) => `<span class="word pii">:${esc(e)}: <b>${n(v)}</b></span>`).join('')}</div>` : '';
    const W = g.words.length || emo ? `<div class="card" id="dc-mots"><h2>${$t`Tes mots`}</h2>${g.words.length ? `<p class="faint">${$t`Hors mots courants. Touche un mot pour le chercher.`}</p><div class="words">${g.words.slice(0, 30).map(([w, v]) => `<button class="word pii" data-dcsearch="${esc(w)}">${esc(w)} <b>${n(v)}</b></button>`).join('')}</div>` : ''}${emo}</div>` : '';
    main.innerHTML = `<div class="view" id="anec"><h1 class="ttl">${$t`Anecdotes`}</h1><p class="lede">${$t`Des faits tirés de ton archive Discord. Rien n'est estimé ni inventé.`}</p><section class="anec" aria-live="polite">${U.K.factHTML(st.an, FACT)}</section>${W}</div>`;
    fill(main);
  }
  const curFact = () => U.K.factOf(st.an);
  const FACT = LG.keep(() => ({ none: $t('Pas encore assez de données pour une anecdote.'), src: 'data-dcfsrc', share: 'data-dcanec="share"', next: 'data-dcanec="next"', txt: { chan: $t('Voir la fiche'), srv: $t('Voir la fiche'), day: $t('Voir la journée'), msg: $t('Lire le message'), tab: $t('Voir le détail'), search: $t('Chercher') } }));
  function factSource() {
    const f = curFact(), s0 = f && f.src;
    if (!s0) return;
    if (s0.chan) chanSheet(s0.chan);
    else if (s0.srv) guildSheet(s0.srv);
    else if (s0.day) daySheet(s0.day);
    else if (s0.msg) readSheet(s0.msg[0], { tm: s0.msg[1], i: s0.msg[2] });
    else if (s0.search) openSearch(s0.search);
    else if (s0.tab === 'dm') tab('dm');
    else if (s0.tab) jump(s0.tab);
  }

  /* ---------- Recherche : tes messages, les salons, les serveurs ---------- */
  function openSearch(q0) {
    if (!hasData()) return toast($t("Importe d'abord ton archive Discord."));
    return U.K.search({ p: 'dcs', st, title: $t('Rechercher dans Discord'), ph: $t('Mot d\'un message, salon, serveur'), kinds: [['all', $t('Tout')], ['0', $t('Messages')], ['1', $t('Salons')], ['2', $t('Serveurs')]],
      load: () => T.loadCorpus(S.db), idle: C => $t`${n(C.msgs.length)} messages écrits, ${pl(C.chans.length, 'salon', 'salons')}, ${pl(C.guilds.length, 'serveur', 'serveurs')}.`, draw: found }, q0);
  }
  async function found(G, C, plan) {
    const g = A(), refs = G(0).map(i => C.msgs[i]).sort((x, y) => y[1] - x[1]), recs = await Promise.all(refs.slice(0, 60).map(m => E.getOne(S.db, 'dcm', [T.ACC, m[0], m[1], m[2]]))), cn = names();
    let h = '';
    if (G(2).length) h += group($t('Serveurs'), G(2).length, G(2).map(i => guildOf(C.guilds[i])).filter(Boolean).map(s => `<button class="frow" data-dcguild="${esc(s.g)}"><div class="main"><div class="t pii">${hlText(s.t, plan)}</div><div class="faint">${s.n ? pl(s.n, 'message envoyé', 'messages envoyés') : $t('jamais un message de toi')}</div></div><div class="end">›</div></button>`));
    if (G(1).length) h += group($t('Salons'), G(1).length, G(1).map(i => chanOf(C.chans[i])).filter(Boolean).map(c => `<button class="frow" data-dcchan="${esc(c.c)}"><div class="main"><div class="t pii">${hlText(chanName(c), plan)}</div><div class="faint">${whereHTML(c)} · ${pl(c.n, 'message envoyé', 'messages envoyés')}</div></div><div class="end">›</div></button>`));
    if (refs.length) h += group($t('Messages'), refs.length, refs.slice(0, 60).map((m, i) => { const r = recs[i], c = chanOf(m[0]); return r ? `<button class="frow cmt" data-dcread="${esc(m[0])}" data-dcfocus="${+m[1] || 0}|${esc(m[2])}"><div class="main"><div class="t pii">${hlText(T.show(r.x || '', g.names, cn), plan)}</div><div class="faint">${chanHTML(c)} · ${fdtm(m[1])}</div></div></button>` : ''; }).filter(Boolean), refs.length > 60 ? $t('Les 60 plus récents ; précise ta recherche pour les autres.') : '');
    return h;
  }

  /* ---------- Réglages et import ---------- */
  function settingsHTML() {
    if (!st.r) return '';
    const a = st.r.acc;
    return U.K.imports({ acc: { user: a.user, imports: a.imports }, a: 'dc', label: 'Discord', line: i => `${$t`+${n(+i.added || 0)} messages`}${+i.events ? ` · ${pl(+i.events, 'évènement lu', 'évènements lus')}` : ''}` });
  }
  // Ce que l'import a trouvé, et ce que l'archive ne contenait pas : une rubrique décochée en la demandant n'est pas une panne
  function resultHTML(r) {
    const L = [], say = t => L.push(esc(U.nbspFr(t))), has = r.has || {};
    if (has.msgs) say(`${pl(r.added, 'message ajouté', 'messages ajoutés')}${r.known ? `, ${pl(r.known, 'déjà connu', 'déjà connus')}` : ''} ${$t`dans ${pl(r.chans, 'salon', 'salons')}`}`);
    if (r.guilds) say(pl(r.guilds, 'serveur dans ta liste', 'serveurs dans ta liste'));
    if (r.tel) say(r.tel.raw > r.tel.uniq ? $t`Télémétrie : ${n(r.tel.raw)} lignes lues, ${n(r.tel.uniq)} évènements différents. Les copies n'ont pas été comptées.` : $t`Télémétrie : ${pl(r.tel.uniq, 'évènement lu', 'évènements lus')}, sans en garder un seul : seulement des comptes, heure par heure.`);
    const miss = [[has.msgs, $t('Messages')], [has.tel, $t('Activité')], [has.guilds, $t('Serveurs')], [has.user, $t('Compte')]].filter(x => !x[0]).map(x => x[1]);
    if (miss.length && !(r.errors || []).length) say($t`Pas dans cette archive : ${miss.join(', ')}. Discord n'envoie que les rubriques cochées en la demandant.`);
    if (r.older) say($t('Archive plus ancienne que ce qui était connu : rien de remplacé, seuls les éléments manquants ont été ajoutés'));
    if (r.undated) say(pl(r.undated, 'message sans date lisible, écarté', 'messages sans date lisible, écartés'));
    const B = U.badLines({ errors: r.errors }).map(l => esc(U.nbspFr(l)));
    return `<div class="res">${$t`<b>Discord</b> · jusqu'au ${esc(fdk(r.date))} · ${pl(r.parts, 'fichier', 'fichiers')} (${size(r.size)})`}<br><span class="faint">${[...L, ...B].join('<br>')}</span></div>`;
  }
  async function wipe() {
    if (!(await U.dialog({ title: $t('Effacer Discord ?'), text: $t('Messages, salons, serveurs et comptes d\'évènements sont supprimés de Miroir, pas de Discord. Les autres plateformes ne bougent pas. Impossible à annuler, sauf avec une sauvegarde.'), buttons: [{ label: $t('Effacer'), value: true, cls: 'danger' }, { label: $t('Annuler'), value: false }] }))) return;
    const r = await U.runTask('mod', { plat: 'discord', op: 'wipe' }, { phase: 'final', show: false });
    toast(r && r.error ? $t`Effacement impossible : ${U.$x(r.error)}` : $t('Discord effacé'));
    U.go('reglages');
  }

  /* ---------- Clics ---------- */
  const still = fn => { const y = main.scrollTop; fn(); main.scrollTop = y; };
  async function click(t) {
    const g = sel => t.closest(sel);
    let x;
    if ((x = g('[data-dcread]'))) { const f = x.dataset.dcfocus ? x.dataset.dcfocus.split('|') : null; readSheet(x.dataset.dcread, f && { tm: +f[0], i: f[1] }); return true; }
    if ((x = g('[data-dcday]'))) { daySheet(x.dataset.dcday, x.dataset.dcin); return true; }
    if ((x = g('[data-dcchan]'))) { chanSheet(x.dataset.dcchan); return true; }
    if ((x = g('[data-dcguild]'))) { guildSheet(x.dataset.dcguild); return true; }
    if ((x = g('[data-dctab]'))) { tab(x.dataset.dctab); return true; }
    if ((x = g('[data-dcby]'))) { st.by = x.dataset.dcby; channels(); return true; }
    if ((x = g('[data-dcmes]'))) { st.mes = x.dataset.dcmes; still(activity); return true; }
    if ((x = g('[data-dcclk]'))) { st.clk = x.dataset.dcclk; still(activity); return true; }
    if ((x = g('[data-dcmonth]'))) { const [y, m] = st.mois.split('-').map(Number), d = new Date(y, m - 1 + +x.dataset.dcmonth, 15), b = $('#dc-jours'); st.mois = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); if (b) b.innerHTML = calHTML(A()); return true; }
    if ((x = g('[data-dcjump]'))) { jump(x.dataset.dcjump); return true; }
    if ((x = g('[data-dcsearch]'))) { openSearch(x.dataset.dcsearch); return true; }
    if ((x = g('[data-dcotd]'))) { const v = +x.dataset.dcotd; st.off = v === 0 ? 0 : st.off + v; const c = $('#dcotd'); if (c) c.innerHTML = otdHTML(); return true; }
    if (g('[data-dcfsrc]')) { factSource(); return true; }
    if ((x = g('[data-dcanec]'))) {
      if (x.dataset.dcanec === 'share') { const f = curFact(); if (f) U.shareFact(Object.assign({}, f, { id: 'dc-' + f.id })); return true; }
      U.K.nextFact(st.an, FACT);
      return true;
    }
    if (g('[data-dcrecalc]')) { const r = await U.runTask('aggregate', { accs: [], mods: ['discord'] }, { phase: 'final' }); toast(r && r.error ? $t`Recalcul impossible : ${U.$x(r.error)}` : $t('Statistiques Discord recalculées')); U.render(); return true; }
    if (g('[data-dcwipe]')) { await wipe(); return true; }
    return false;
  }
  main.addEventListener('input', e => { if (e.target.id === 'dcq') drawList(e.target.value); });

  /* Résumé à partager (cards.js) : des nombres, des dates et des libellés fixes, jamais un nom, un salon, un jeu ni un mot. tiles : [nombre, au singulier, au pluriel] */
  function resume() {
    const g = A(), t = g.tel, k = (t && t.k) || {}, sv = g.srv.on + g.srv.mute;
    return { n: g.n, label: word(g.n, 'message envoyé', 'messages envoyés'), per: range(g.first, g.last), months: g.months, hours: g.hours,
      tiles: [[g.w, $k('mot écrit'), $k('mots écrits')], [sv, $k('serveur'), $k('serveurs')], [t ? t.n : 0, $k('évènement noté'), $k('évènements notés')], [t ? Math.round(t.sec / 3600) : 0, $k('heure en vocal'), $k('heures en vocal')], [k.app || 0, $k('ouverture de l\'appli'), $k('ouvertures de l\'appli')], [g.streak ? g.streak.n : 0, $k('jour de suite, record'), $k('jours de suite, record')]], note: '' };
  }

  // Guide d'export, d'après l'aide de Discord : sur ordinateur on choisit ses rubriques, sur téléphone c'est tout ou rien
  const guide = LG.keep(() => [
    { mood: 'pensif', h: $t('Demande tes données'), body: () => `<h2>${$t`Sur ordinateur`}</h2><ol class="g-steps"><li>${$t`Dans Discord ou sur <b>discord.com</b> : la <b>roue dentée</b> en bas à gauche, puis <b>Données et confidentialité</b>.`}</li>
      <li>${$t`Descends jusqu'à la demande de données. Coche <b>Compte</b>, <b>Messages</b>, <b>Serveurs</b>, <b>Activité</b> et <b>Publicités</b>.`}</li><li>${$t`Confirme : le lien partira vers l'adresse e-mail du compte.`}</li></ol>
      <h2>${$t`Sur téléphone`}</h2><ol class="g-steps"><li>${$t`Ton <b>avatar</b> en bas à droite, la <b>roue dentée</b> en haut à droite, puis <b>Données et confidentialité</b>.`}</li><li>${$t`Demande toutes tes données : là, pas de cases à cocher.`}</li></ol>` },
    { mood: 'surpris', h: $t('Attends l\'e-mail'), body: () => `<p>${$t`Discord prend <b>jusqu'à 30 jours</b> pour tout réunir, et n'accepte qu'une demande à la fois. Le lien reçu ne vaut ensuite que 30 jours : télécharge le fichier dès qu'il arrive.`}</p>
      <p class="faint">${$t`L'adresse e-mail du compte doit être vérifiée, et désactiver ou supprimer le compte entre-temps annule la demande.`}</p>` },
    { mood: 'fier', h: $t('Importe le fichier tel quel'), body: () => `<p>${$t`Importe ici <b>package.zip</b> sans l'ouvrir. Déjà décompressé ? Choisis son dossier, depuis les Réglages.`}</p>
      <p>${$t`Sa rubrique « Activité » pèse souvent des centaines de Mo : Miroir la lit ligne par ligne, compte chaque évènement une seule fois, et n'en garde aucun. Reste sur la page pendant l'import.`}</p>
      <p class="faint">${$t`Dedans, seulement ce que tu as envoyé, jamais les réponses. E-mail, téléphone et paiements ne sont pas lus ; adresses IP et villes, pas gardées.`}</p>
      ${S.installEvt ? `<button class="btn" data-guide-install>${$t`Installer Miroir`}</button>` : ''}` },
  ]);

  return { id: 'discord', label: 'Discord', nav, sens, resume, me: () => (st.r ? [st.r.acc.user, st.r.acc.name].filter(Boolean) : []), load, hasData, summary, switchOpts: () => [], setFilter() {}, view, click, openSearch, settingsHTML, resultHTML, guide, cardRows: () => (hasData() ? T.cardRows(A()) : []) };
}
discordUI.VERSION = '5.8.0';
if (typeof self !== 'undefined') (self.MIROIR_UI = self.MIROIR_UI || {}).discord = discordUI;
