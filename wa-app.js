/* Miroir 5.7.0 — module WhatsApp (interface).
 * Créé au lancement par app.js avec la boîte à outils commune (U) et les fonctions du moteur WhatsApp (T).
 * 4 onglets : Accueil, Discussions (groupes, privées, personnes), Rythmes (horloge, délais, relances), Anecdotes ; en haut, la discussion affichée, ou toutes.
 * Règle d'honnêteté : tout vient des discussions que tu as exportées, une par une, et WhatsApp coupe les plus longues. L'accueil le dit.
 * Un nom de discussion, de personne, un message portent la classe pii : le mode discret les floute, chiffres et graphiques restent lisibles. */
function whatsappUI(U, T) {
  'use strict';
  const { S, E, $, $$, esc, n, pl, size, DAYF, ICON, main, sheet, toast, drawBars, heatHTML, placeHourLabels, moreList, avatar, emoShow, LG, $x, $k, word } = U;
  // Le traducteur commun, plus l'espace insécable devant « : ; ? ! » : posée sur les phrases de Miroir, jamais sur les noms qu'elles contiennent
  const glued = new WeakMap(), $t = (s, ...v) => { if (!LG.fr() || !Array.isArray(s)) return typeof s === 'string' ? U.nbspFr(U.$t(s)) : U.$t(s, ...v); if (!glued.has(s)) glued.set(s, s.map(U.nbspFr)); return glued.get(s).reduce((out, x, i) => out + v[i - 1] + x); };
  const { P, fdm, fdtm, fdk, HM, range, dayName, dayTitle, kvn, fill, hbars, balrow, hoursHTML, shuffle, hlText, group, why } = U.K; // pièces communes (kit.js)
  const ALL = T.ALL, st = (S.P.whatsapp = { acc: null, convs: [], agg: null, aggs: {}, u: ALL, corpus: null, vocab: null, kind: 'all', an: null, off: 0, tab: 'all', sort: 'n', mine: false });
  const A = () => st.aggs[st.u] || null; // statistiques de ce qui est affiché : une discussion, ou toutes
  const line = paths => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${paths}</svg>`;
  const CHAT_IC = line('<path d="M4 5.5A1.5 1.5 0 0 1 5.5 4h13A1.5 1.5 0 0 1 20 5.5v9a1.5 1.5 0 0 1-1.5 1.5H10l-4.5 4v-4A1.5 1.5 0 0 1 4 14.5z"/><path d="M8 8.5h8M8 11.7h5"/>'), CLOCK_IC = line('<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>'),
    PPL_IC = line('<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.6-3.6 3.3-5.5 6.5-5.5s5.9 1.9 6.5 5.5"/><path d="M16 4.8a3.5 3.5 0 0 1 0 6.4M18.5 14.8c1.7.8 2.8 2.5 3 5.2"/>'), ME_IC = line('<circle cx="12" cy="8" r="3.8"/><path d="M4.8 20c.7-4 3.7-6 7.2-6s6.5 2 7.2 6"/>');

  /* ---------- Données et discussion affichée ---------- */
  const infoOf = c => st.convs.find(x => x.c === c) || null, titleOf = c => { const w = infoOf(c); return (w && w.t) || ''; };
  const convName = c => titleOf(c) || $t('Discussion sans nom'), convHTML = c => (titleOf(c) ? P(titleOf(c)) : esc($t('Discussion sans nom')));
  const ranked = () => (st.agg ? st.agg.convs.filter(x => infoOf(x.c)) : []);
  const views = () => (st.convs.length > 1 ? [ALL, ...ranked().map(x => x.c)] : ranked().map(x => x.c));
  const forget = () => { st.an = null; st.corpus = null; st.vocab = null; };
  async function need(c) { if (!st.aggs[c]) { const g = await T.loadConv(S.db, c); if (g) st.aggs[c] = g; } return st.aggs[c] || null; }
  async function load() {
    const r = await T.load(S.db);
    st.acc = r ? r.acc : null; st.convs = r ? r.convs : []; st.agg = r ? r.agg : null; st.aggs = {};
    if (st.agg) st.aggs[ALL] = st.agg;
    const V = views();
    st.u = V.includes(S.ui.wac) ? S.ui.wac : V[0] || ALL;
    if (st.u !== ALL && !(await need(st.u))) st.u = ALL;
    forget();
  }
  const hasData = () => !!(st.acc && st.agg);
  function summary() {
    if (!hasData()) return $t('Pas encore importé');
    return `${pl(st.agg.n, 'message', 'messages')} · ${pl(st.convs.length, 'discussion', 'discussions')}`;
  }
  const switchOpts = () => (hasData() && st.convs.length > 1 ? [[ALL, $t('Toutes'), st.u === ALL], ...ranked().map(x => [x.c, convName(x.c), st.u === x.c, !!titleOf(x.c)])] : []);
  async function setFilter(v) {
    if (!views().includes(v) || st.u === v || (v !== ALL && !(await need(v)))) return;
    st.u = v; S.ui.wac = v; forget();
    try { await E.kvSet(S.db, 'ui', S.ui); } catch (_) { /* ignoré */ }
    const y = main.scrollTop;
    U.render();
    main.scrollTop = y;
  }
  const nav = LG.keep(() => ({ accueil: [$t('Accueil')], relations: [$t('Discussions'), CHAT_IC], activite: [$t('Rythmes'), CLOCK_IC], anecdotes: [$t('Anecdotes')] }));
  const sens = { gens: 'relations', activite: 'activite', anecdotes: 'anecdotes' }; // pour garder le même onglet en changeant de plateforme

  function view(v) {
    if (!hasData()) { main.innerHTML = `<div class="view empty"><p>${$t`Rien à refléter ici pour l'instant : pas encore de discussion WhatsApp.`}</p><p><button class="btn pri" data-act="pick">${ICON.upload}${$t`Importer une discussion`}</button></p><p><button class="btn" data-act="guide">${$t`Comment l'exporter`}</button></p></div>`; return; }
    if (!A().n) { main.innerHTML = `<div class="view wa"><p class="empty">${$t`Aucun message à compter dans cette discussion.`}</p></div>`; return; }
    ({ accueil: home, relations: chats, activite: rhythm, anecdotes: anecdotesView })[v]();
  }

  /* ---------- Morceaux communs ---------- */
  const one = c => c !== ALL, dec = x => LG.n(Math.round(10 * x) / 10), avg = p => (p.t ? dec(p.w / p.t) : '—');
  const pc = (a, b) => { const v = (100 * a) / (b || 1); return $t`${v < 10 ? dec(v) : n(Math.round(v))} %`; };
  const sum2 = m => Object.fromEntries(Object.entries(m || {}).map(([k, v]) => [k, v[0] + v[1]]));
  const msgs = k => pl(k, 'message', 'messages'), kc = (g, k) => T.kindCount(g, k);
  // Deux informations sur une ligne, ou l'une sous l'autre si la place manque : jamais coupées en plein milieu
  const two = (a, b) => `<span class="two"><span>${a}</span> <span>${b}</span></span>`;
  const whoHTML = p => (p.me ? $t`Toi` : P(p.f)), kindName = g => (g ? $t('Groupe') : $t('Privée'));
  // Libellés courts, pour les barres. « Médias omis » : WhatsApp a exporté la discussion sans eux, et n'en dit pas plus
  const FMT = LG.keep(() => ({ photo: $t('Photos'), video: $t('Vidéos'), vocal: $t('Vocaux'), audio: $t('Audios'), sticker: $t('Autocollants'), gif: 'GIF', doc: $t('Documents'), contact: $t('Contacts'), omis: $t('Omis') }));
  const OTHER = LG.keep(() => ({ lien: $t('Liens'), sondage: $t('Sondages'), lieu: $t('Positions'), autre: $t('Autres') }));
  const chatIcon = g => `<span class="pav">${g ? PPL_IC : CHAT_IC}</span>`;
  // Une ligne de classement : rang, visage, nom, détail, barre à l'échelle du premier
  const rkRow = (attr, rank, face, name, sub, end, bar) => `<button class="prow rk" ${attr}><span class="rkn num">${rank}</span>${face}<div class="main"><div class="t">${name}</div><div class="s">${sub}</div>${bar == null ? '' : `<div class="bar-track"><i data-w="${bar}"></i></div>`}</div><span class="end num">${end}</span></button>`;
  const chatRow = (x, rank, tot, max) => rkRow(`data-wachat="${esc(x.c)}"`, rank, chatIcon(x.g), convHTML(x.c), `${kindName(x.g)} · ${msgs(x.n)}`, pc(x.n, tot), (100 * x.n) / max);
  const manRow = (p, rank, tot, max) => rkRow(`data-wawho="${esc(p.f)}"`, rank, p.me ? `<span class="pav">${ME_IC}</span>` : avatar(p.f), whoHTML(p), two(msgs(p.n), $t`${avg(p)} mots par message`), pc(p.n, tot), (100 * p.n) / max);

  /* ---------- Accueil ---------- */
  function quips(g) {
    const c = g.convs || [], L = [['serie', { n: g.streak ? g.streak.n : 0 }], ['rafale', { n: g.best ? g.best.n : 0, quoi: $t('messages') }], ['vocaux', { n: kc(g, 'vocal') }], ['omis', { n: kc(g, 'omis') }], ['modifies', { n: g.me.ed + g.th.ed }]];
    if (g.knows) L.unshift(['nuit', { n: g.me.night, tot: g.me.n || 1, quoi: $t('messages envoyés') }]);
    if (c[1]) L.push(['ecrase', { n: c[0].n, next: c[1].n, tot: g.n, sujet: $t('Ta discussion n° 1'), quoi: $t('messages'), suivant: $t('la suivante') }]);
    return L;
  }
  function home() {
    const g = A(), all = g.u === ALL, K = U.K.tile, med = T.mediaCount(g), L = [];
    if (g.knows) L.push(K('data-waslot="activite"', all ? $t('Messages envoyés') : $t('Ta part'), all ? n(g.me.n) : pc(g.me.n, g.n), all ? $t`${n(g.th.n)} reçus` : $t`${n(g.me.n)} messages sur ${n(g.n)}`, { w: 1, bar: U.K.split(g.me.n, g.th.n) }));
    if (all) { const k = f => g.convs.filter(x => x.n && !!x.g === f).length; L.push(K('data-watab="priv"', $t('Privées'), n(k(false)), $t`${n(g.priv[0])} messages`), K('data-watab="grp"', $t('Groupes'), n(k(true)), $t`${n(g.grp[0])} messages`)); }
    else if (g.g) L.push(K('data-waslot="relations"', $t('Participants'), n(g.nWho), $t('ont écrit au moins une fois')));
    if (g.knows && g.me.t) L.push(K('data-waslot="relations"', $t('Mots par message'), avg(g.me), g.th.t ? $t`${avg(g.th)} en face` : $t('les tiens')));
    if (g.knows && g.me.nRt) L.push(K('data-wajump="delais"', $t('Tu réponds en'), T.lag(g.me.rt), g.th.nRt ? $t`une fois sur deux ; en face : ${T.lag(g.th.rt)}` : $t('une fois sur deux'), { vt: 1 }));
    if (med) L.push(K('data-wajump="medias"', $t('Médias'), n(med), kc(g, 'omis') === med ? $t('omis à l\'export') : $t`dont ${pl(kc(g, 'photo'), 'photo', 'photos')}`));
    if (g.streak && g.streak.n > 1) L.push(K(`data-waday="${esc(g.streak.from)}"`, $t('Plus longue série'), `${n(g.streak.n)} <span class="faint">${$t`jours`}</span>`, $t`depuis le ${fdk(g.streak.from)}`));
    main.innerHTML = `<div class="view wa">${U.K.hero({ plat: 'whatsapp', badge: all ? 'WhatsApp' : kindName(g.g), who: all ? '' : convHTML(g.u), n: g.n, sub: word(g.n, 'message', 'messages'), per: range(g.first, g.last), months: T.activity(g).months, hours: g.hours, quips: quips(g) })}
      ${U.K.tiles(L)}${all ? topChats(g) : topWriters(g)}${mediaCard(g)}${marksCard(g)}${U.shareTiles()}<div class="card" id="waotd">${otdHTML()}</div>${coverHTML(g)}</div>`;
    fill(main);
  }
  function topChats(g) {
    const L = g.convs.filter(x => x.n), max = Math.max(1, ...L.map(x => x.n));
    return `<div class="card" id="wa-top"><h2>${$t`Tes discussions`}</h2><p class="faint">${$t`Part de chacune dans tes messages. Appuie sur une ligne pour sa fiche ; en haut de l'écran, choisis-en une pour n'afficher qu'elle.`}</p><div class="plist ranks wr">${moreList(L.map((x, i) => chatRow(x, i + 1, g.n, max)), 5)}</div></div>`;
  }
  function topWriters(g) {
    const max = Math.max(1, ...g.who.map(p => p.n));
    return `<div class="card" id="wa-top"><h2>${g.g ? $t('Les plus bavards') : $t('Qui écrit le plus')}</h2><p class="faint">${$t`Part de chacun dans les messages de la discussion.`}</p><div class="plist ranks wr">${moreList(g.who.map((p, i) => manRow(p, i + 1, g.n, max)), 5)}</div><div class="actions"><button class="btn sm" data-waread="${esc(g.u)}">${$t`Ouvrir la discussion`}</button><button class="btn sm" data-wachat="${esc(g.u)}">${$t`Sa fiche`}</button></div></div>`;
  }
  const bars = (g, D) => Object.keys(D).map(k => [D[k], kc(g, k)]).filter(x => x[1]).sort((x, y) => y[1] - x[1]);
  function mediaCard(g) {
    const L = bars(g, FMT), O = bars(g, OTHER), by = (g.med && g.med.by) || {}, W = Object.entries(by).filter(([k, v]) => FMT[k] && Array.isArray(v) && v[1] > 0).map(([k, v]) => [FMT[k], v[1]]).sort((x, y) => y[1] - x[1]), om = kc(g, 'omis'), tot = W.reduce((t, x) => t + x[1], 0);
    if (!L.length && !O.length) return '';
    return `<div class="card" id="wa-medias"><h2>${$t`Médias`}</h2><p class="faint">${$t`Comptés d'après la discussion et le sommaire du ZIP. Miroir n'en a ouvert aucun.`}</p>${L.length ? hbars(bars(g, FMT)) : ''}
      ${om ? `<p class="faint">${$t`${pl(om, 'média omis', 'médias omis')} : exporté « sans médias », WhatsApp dit qu'il y en avait un, pas lequel.`}</p>` : ''}
      ${W.length ? `<h3 class="sec">${$t`Leur poids dans le ZIP`}</h3>${hbars(W, v => size(v))}<p class="faint">${$t`${size(tot)} en tout.`}${tot >= 1e8 ? ` ${$t`Un téléphone plein commence souvent ici.`}` : ''}</p>` : ''}
      ${O.length ? `<h3 class="sec">${$t`Et aussi`}</h3>${hbars(bars(g, OTHER))}` : ''}</div>`;
  }
  function marksCard(g) {
    const R = [g.me.ret, g.th.ret], M = [g.me.ed, g.th.ed], r = R[0] + R[1], m = M[0] + M[1], c = g.calls[0] + g.calls[1];
    if (!r && !m && !c) return '';
    return `<div class="card" id="wa-marques"><h2>${$t`Supprimés, modifiés`}</h2><div class="kv">${kvn(r, 'message supprimé', 'messages supprimés')}${kvn(m, 'message modifié', 'messages modifiés')}${c ? kvn(g.calls[1], 'appel manqué', 'appels manqués') : ''}</div>
      ${g.knows && r + m ? `<div class="bal">${r ? balrow($t('Supprimés'), R[0], R[1]) : ''}${m ? balrow($t('Modifiés'), M[0], M[1]) : ''}</div><p class="faint">${$t`Violet : toi ; vert : les autres.`}</p>` : ''}
      <p class="faint">${$t`L'export garde la trace d'un message supprimé, pas son texte. Un message connu d'un export précédent garde le sien.`}</p></div>`;
  }
  function coverHTML(g) {
    const L = (g.convs || [{ c: g.u, n: g.n, first: g.first, last: g.last }]).filter(x => x.n).map(x => U.K.coverRow(convHTML(x.c), `${msgs(x.n)}, ${range(x.first, x.last)}`));
    return U.K.cover('wa-couverture', $t`WhatsApp n'exporte qu'une discussion à la fois, et coupe les plus longues : seuls leurs messages récents y sont. Miroir additionne tes exports sans doublon (${pl((st.acc.imports || []).length, 'import', 'imports')} jusqu'ici).`, L, $t('Jamais gardés : photos, vidéos, vocaux et documents, leurs noms de fichier, positions partagées, fiches de contact, choix des sondages. D\'un lien, seul le site reste.'));
  }

  /* ---------- Ce jour-là ---------- */
  const otdHTML = () => U.K.otdHTML({ off: st.off, items: T.otdItems(A()), attr: 'data-waotd', intro: one(st.u) ? $t('Ce qui s\'écrivait ici à cette date exacte, les années précédentes (heure du téléphone).') : $t('Ce qui s\'écrivait à cette date exacte, les années précédentes (heure du téléphone).'), rows: L => L.map(i => { const top = Array.isArray(i.top) ? convHTML(i.top[0]) : i.top ? P(i.top) : ''; return `<button class="frow" data-waday="${esc(i.dk)}"><div class="main"><div class="t">${msgs(i.n)}</div>${top ? `<div class="faint">${Array.isArray(i.top) ? $t`surtout dans ${top}` : $t`surtout de ${top}`}</div>` : ''}</div><div class="end">${$t`Voir la journée ›`}</div></button>`; }).join('') });

  /* ---------- Discussions, ou participants de celle qui est affichée ---------- */
  const TABS = LG.keep(() => [['all', $t('Toutes')], ['grp', $t('Groupes')], ['priv', $t('Privées')], ['gens', $t('Personnes')]]);
  const SORTS = LG.keep(() => [['n', $t('Messages')], ['mots', $t('Mots par message')], ['delai', $t('Rapidité')], ['init', $t('Relances')]]);
  function chats() {
    const g = A(), all = g.u === ALL;
    if (all) {
      const L = g.convs.filter(x => x.n), cnt = { all: L.length, grp: L.filter(x => x.g).length, priv: L.filter(x => !x.g).length, gens: g.nPeople };
      if (!cnt[st.tab]) st.tab = 'all';
      const lede = { all: $t('Groupes et discussions privées, de la plus fournie à la plus calme.'), grp: $t('Tes groupes, du plus bruyant au plus calme.'), priv: $t('Tes discussions à deux.'), gens: $t('Chaque personne, toutes discussions réunies, sous le nom que lui donne ton téléphone.') }[st.tab];
      main.innerHTML = `<div class="view wa"><h1 class="ttl">${$t`Discussions`}</h1><p class="lede">${esc(lede)}</p>
        <div class="chips" role="tablist">${TABS.filter(([k]) => cnt[k] || k === 'all').map(([k, l]) => `<button class="chip${st.tab === k ? ' on' : ''}" data-watab="${k}" role="tab" aria-selected="${st.tab === k}">${l} <b>${n(cnt[k])}</b></button>`).join('')}</div>${field()}<div class="plist ranks lbox wr" id="walist"></div></div>`;
    } else {
      main.innerHTML = `<div class="view wa"><h1 class="ttl">${$t`Participants`}</h1><p class="lede">${g.g ? $t`${pl(g.nWho, 'personne a écrit', 'personnes ont écrit')} dans ${convHTML(g.u)}.` : $t`${pl(g.nWho, 'personne a écrit', 'personnes ont écrit')} dans cette discussion privée.`}</p>
        <div class="chips">${SORTS.map(([k, l]) => `<button class="chip${st.sort === k ? ' on' : ''}" data-wasort="${k}">${l}</button>`).join('')}</div>${g.nWho > 8 ? field() : ''}<div class="plist ranks lbox wr" id="walist"></div>${why($t('Comment c\'est compté'), HOWTO())}
        <div class="actions"><button class="btn sm pri" data-waread="${esc(g.u)}">${$t`Ouvrir la discussion`}</button><button class="btn sm" data-wachat="${esc(g.u)}">${$t`Sa fiche`}</button></div></div>`;
    }
    drawList('');
    fill(main);
  }
  const field = () => `<label class="search">${ICON.search}<input type="search" id="waq" placeholder="${$t`Filtrer par nom`}" autocomplete="off" autocapitalize="off" spellcheck="false"></label>`;
  const HOWTO = () => $t('Mots par message : dans les messages écrits seulement, liens non compris. Rapidité : le délai médian entre un message de quelqu\'un d\'autre et celui qui suit, s\'il vient dans les huit heures ; un export Android ne connaît que la minute. Relance : le premier message après au moins huit heures sans un mot. Une question restée sans réponse ne se voit dans aucun de ces chiffres.');
  // Ce que mesure chaque ordre, ce qu'il affiche, et qui il garde
  const ORD = { n: [p => p.n, (p, g) => pc(p.n, g.n), () => true], mots: [p => p.w / p.t, p => avg(p), p => p.t >= 5], delai: [p => -p.rt, p => T.lag(p.rt), p => p.nRt >= 5], init: [p => p.init, p => n(p.init), p => p.init > 0] };
  function drawList(q) {
    const box = $('#walist'), g = A(), nq = E.normText(q || '').trim(), hit = t => !nq || E.normText(t).includes(nq);
    if (!box) return;
    let rows;
    if (g.u !== ALL) {
      const [val, show, keep] = ORD[st.sort], L = g.who.filter(keep).sort((x, y) => val(y) - val(x)), top = Math.max(...L.map(p => Math.abs(val(p))), 1e-9);
      rows = L.map((p, i) => (hit(p.me ? $t('Toi') : p.f) ? rkRow(`data-wawho="${esc(p.f)}"`, i + 1, p.me ? `<span class="pav">${ME_IC}</span>` : avatar(p.f), whoHTML(p), st.sort === 'n' ? two(msgs(p.n), $t`${avg(p)} mots par message`) : msgs(p.n), show(p, g), (100 * Math.abs(val(p))) / top) : '')).filter(Boolean);
    } else if (st.tab === 'gens') { const max = Math.max(1, ...g.people.map(p => p.n)); rows = g.people.map((p, i) => (hit(p.f) ? rkRow(`data-wawho="${esc(p.f)}"`, i + 1, avatar(p.f), P(p.f), two($t`${avg(p)} mots par message`, pl(p.in.length, 'discussion', 'discussions')), n(p.n), (100 * p.n) / max) : '')).filter(Boolean); }
    else { const L = g.convs.filter(x => x.n && (st.tab === 'all' || !!x.g === (st.tab === 'grp'))), max = Math.max(1, ...L.map(x => x.n)); rows = L.map((x, i) => (hit(convName(x.c)) ? chatRow(x, i + 1, g.n, max) : '')).filter(Boolean); }
    box.innerHTML = moreList(rows, 25) || `<p class="empty">${nq ? $t('Personne de ce nom ici.') : $t('Pas encore assez de messages pour ce classement.')}</p>`;
    fill(box);
  }

  /* ---------- Fiches ---------- */
  const share = (g, p) => `<div class="kv">${kvn(p.n, 'message', 'messages')}<div><b>${pc(p.n, g.n)}</b><span>${$t`de la discussion`}</span></div><div><b>${avg(p)}</b><span>${$t`mots par message`}</span></div></div>`;
  const rhythmLines = p => [p.nRt >= 5 && $t`Répond en ${T.lag(p.rt)} une fois sur deux`, p.init && $t`Relance après huit heures de silence : ${pl(p.init, 'fois', 'fois')}`, p.run >= 5 && $t`Jusqu'à ${pl(p.run, 'message', 'messages')} d'affilée`, p.night && $t`${pl(p.night, 'message', 'messages')} entre minuit et 5 h`, p.ret && pl(p.ret, 'message supprimé', 'messages supprimés'), p.ed && pl(p.ed, 'message modifié', 'messages modifiés')].filter(Boolean);
  const ul = L => (L.length ? `<ul class="g-list">${L.map(x => `<li>${x}</li>`).join('')}</ul>` : '');
  const kindsHTML = k => { const L = { ...FMT, ...OTHER }; return Object.keys(L).some(x => k[x]) ? `<h3 class="sec">${$t`Ce qui n'est pas du texte`}</h3>${hbars(Object.keys(L).filter(x => k[x]).map(x => [L[x], k[x]]).sort((x, y) => y[1] - x[1]))}` : ''; };
  async function chatSheet(c) {
    const g = await need(c);
    if (!g || !infoOf(c)) return toast($t('Discussion introuvable dans tes exports.'));
    const sh = sheet(g.g ? $t('Groupe') : $t('Discussion privée')), max = Math.max(1, ...g.who.map(p => p.n)), k = {}; for (const p of g.who) for (const [x, v] of Object.entries(p.k)) k[x] = (k[x] || 0) + v;
    sh.el.classList.add('tt-fiche');
    sh.body.innerHTML = `<div class="ent-head"><span class="pav big">${g.g ? PPL_IC : CHAT_IC}</span><div><div class="n pii">${esc(convName(c))}</div><div class="u">${range(g.first, g.last)}</div></div></div>
      <div class="kv">${kvn(g.n, 'message', 'messages')}${g.g ? kvn(g.nWho, 'participant', 'participants') : g.streak ? kvn(g.streak.n, 'jour de suite au mieux', 'jours de suite au mieux') : ''}${kvn(Object.keys(g.days).length, 'jour d\'échange', 'jours d\'échange')}</div>
      <h3 class="sec">${g.g ? $t('Les plus bavards') : $t('Qui écrit le plus')}</h3><div class="plist ranks wr">${moreList(g.who.map((p, i) => `<button class="prow rk" data-wawho="${esc(p.f)}" data-wain="${esc(c)}"><span class="rkn num">${i + 1}</span>${p.me ? `<span class="pav">${ME_IC}</span>` : avatar(p.f)}<div class="main"><div class="t">${whoHTML(p)}</div><div class="s">${two(msgs(p.n), $t`${avg(p)} mots par message`)}</div><div class="bar-track"><i data-w="${(100 * p.n) / max}"></i></div></div><span class="end num">${pc(p.n, g.n)}</span></button>`), 5)}</div>
      ${kindsHTML(k)}<h3 class="sec">${$t`Mois par mois`}</h3><div class="chart" id="wa-cm"></div><h3 class="sec">${$t`À quelle heure`}</h3>${hoursHTML(g.hours, $t('des messages'))}
      ${records(g)}<div class="actions"><button class="btn sm pri" data-waread="${esc(c)}">${$t`Ouvrir la discussion`}</button>${st.u === c || st.convs.length < 2 ? '' : `<button class="btn sm" data-waonly="${esc(c)}">${$t`N'afficher qu'elle`}</button>`}</div>`;
    fill(sh.body);
    drawBars($('#wa-cm', sh.body), sum2(g.months), $t('messages'));
  }
  // Repères datés d'une discussion : chacun mène à sa journée
  function records(g) {
    const L = [], go = (dk, t, d) => L.push(`<button class="frow" data-waday="${esc(dk)}" data-wain="${esc(g.u)}"><div class="main"><div class="t">${t}</div><div class="faint">${d}</div></div><div class="end">${$t`Voir ›`}</div></button>`);
    if (g.best) go(g.best.dk, $t('Journée record'), `${msgs(g.best.n)}, ${esc(dayName(g.best.dk))}`);
    if (g.run && g.run.n >= 5) go(T.dkOf(g.run.tm), $t('Plus long monologue'), g.run.me ? $t`${msgs(g.run.n)} d'affilée, de toi, le ${fdm(g.run.tm)}` : $t`${msgs(g.run.n)} d'affilée, de ${P(g.run.f)}, le ${fdm(g.run.tm)}`);
    if (g.streak && g.streak.n >= 3) go(g.streak.from, $t('Plus longue série'), $t`${pl(g.streak.n, 'jour', 'jours')} de suite, à partir du ${fdk(g.streak.from)}`);
    if (g.hush && g.hush.ms >= 3 * 864e5) go(T.dkOf(g.hush.to), $t('Plus longue pause'), $t`${T.lag(g.hush.ms)} sans un mot, ${range(g.hush.from, g.hush.to)}`);
    if (g.long && g.long.n >= 200) L.push(`<button class="frow" data-waread="${esc(g.u === ALL ? g.long.c : g.u)}" data-wafocus="${+g.long.tm}|${+g.long.o}"><div class="main"><div class="t">${$t`Plus long message`}</div><div class="faint">${g.long.me ? $t`${pl(g.long.n, 'caractère', 'caractères')}, de toi` : $t`${pl(g.long.n, 'caractère', 'caractères')}, de ${P(g.long.f)}`}</div></div><div class="end">${$t`Voir ›`}</div></button>`);
    return L.length ? `<h3 class="sec">${$t`Repères`}</h3><div class="plist">${L.join('')}</div>` : '';
  }
  // Une personne : dans une discussion, ou dans toutes celles où ton téléphone lui donne ce nom
  async function personSheet(f, c) {
    const where = c || (one(st.u) ? st.u : ''), G = where ? [await need(where)] : (await Promise.all(st.convs.map(w => need(w.c)))), L = G.filter(Boolean).map(g => [g, g.who.find(p => p.f === f)]).filter(x => x[1]).sort((x, y) => y[1].n - x[1].n);
    if (!L.length) return toast($t('Personne introuvable dans tes exports.'));
    const me = L.some(x => x[1].me), sh = sheet(me ? $t('Toi') : $t('Participant')), k = {}, tot = { n: 0, w: 0, t: 0 }; for (const [, p] of L) { for (const q in tot) tot[q] += p[q]; for (const [x, v] of Object.entries(p.k)) k[x] = (k[x] || 0) + v; }
    const first = Math.min(...L.map(x => x[1].first)), last = Math.max(...L.map(x => x[1].last)), solo = L.length === 1 && L[0];
    const others = where && !me && st.agg ? (st.agg.people.find(p => p.f === f) || { in: [] }).in.filter(x => x[0] !== where) : [];
    sh.el.classList.add('tt-fiche');
    sh.body.innerHTML = `<div class="ent-head">${me ? `<span class="pav big">${ME_IC}</span>` : avatar(f, true)}<div><div class="n pii">${esc(f)}</div><div class="u">${range(first, last)}</div></div></div>
      ${solo ? share(solo[0], solo[1]) : `<div class="kv">${kvn(tot.n, 'message', 'messages')}${kvn(L.length, 'discussion', 'discussions')}<div><b>${avg(tot)}</b><span>${$t`mots par message`}</span></div></div>`}
      ${solo ? `<p class="faint">${solo[0].g ? $t`Dans ${convHTML(solo[0].u)}.` : $t`Dans une discussion privée.`}</p>${rhythmLines(solo[1]).length ? `<h3 class="sec">${$t`Ses habitudes`}</h3>${ul(rhythmLines(solo[1]))}` : ''}` : `<h3 class="sec">${$t`Discussion par discussion`}</h3><div class="plist">${moreList(L.map(([g, p]) => `<button class="frow" data-wawho="${esc(f)}" data-wain="${esc(g.u)}"><div class="main"><div class="t">${convHTML(g.u)}</div><div class="faint">${$t`${pc(p.n, g.n)} des messages`}</div></div><div class="end num">${n(p.n)}</div></button>`), 8)}</div>`}
      ${kindsHTML(k)}${others.length ? `<h3 class="sec">${$t`Écrit aussi dans`}</h3><div class="plist">${others.map(([o, v]) => `<button class="frow" data-wawho="${esc(f)}" data-wain="${esc(o)}"><div class="main"><div class="t">${convHTML(o)}</div></div><div class="end num">${n(v)}</div></button>`).join('')}</div>` : ''}
      ${solo ? `<div class="actions"><button class="btn sm pri" data-waread="${esc(solo[0].u)}">${$t`Ouvrir la discussion`}</button></div>` : ''}`;
    fill(sh.body);
  }

  /* ---------- Lire une discussion ---------- */
  const KTXT = LG.keep(() => ({ photo: $t('photo'), video: $t('vidéo'), vocal: $t('message vocal'), audio: $t('fichier audio'), sticker: $t('autocollant'), gif: 'GIF', doc: $t('document'), contact: $t('fiche de contact (jamais gardée)'), lieu: $t('position partagée (jamais gardée)'), sondage: $t('sondage'), omis: $t('média omis'), retire: $t('message supprimé'), autre: $t('élément') }));
  function bubble(r, g, me) {
    const hm = HM.format(new Date(r.tm)), mine = !!me && r.f === me, x = r.x ? `<span class="pii">${esc(r.x)}</span>` : '';
    if (r.k === 'systeme') return `<div class="msg sys">${hm} · ${x || $t('évènement')}</div>`;
    if (r.k === 'appel') return `<div class="msg sys">${hm} · ${r.v ? $t('appel manqué') : $t('appel')}</div>`;
    const body = r.k === 'texte' ? x : r.k === 'lien' ? `<i class="faint">${$t`🔗 lien${r.l ? ` · <span class="pii">${esc(r.l)}</span>` : ''}`}</i>` : `<i class="faint">${KTXT[r.k] || KTXT.autre}</i>${x ? ' ' + x : ''}`, marks = [r.e ? $t('modifié') : '', r.u && r.k !== 'retire' ? $t('supprimé depuis') : ''].filter(Boolean).join(', ');
    return `<div class="msg${mine ? ' me' : ''}"><small>${!mine && g ? `<span class="pii">${esc(r.f)}</span> · ` : ''}${hm}${marks ? ` · ${marks}` : ''}</small>${body}</div>`;
  }
  // focus : { tm, o } un message ; ou { dk } une journée
  async function readSheet(c, focus) {
    const w = infoOf(c);
    if (!w) return toast($t('Discussion introuvable dans tes exports.'));
    const sh = sheet(convName(c));
    sh.el.classList.add('pii-title');
    sh.body.innerHTML = `<p class="hint">${$t`Lecture de la discussion…`}</p>`;
    const all = await T.convRecords(S.db, c), at = !focus ? -1 : all.findIndex(r => (focus.dk ? T.dkOf(r.tm) === focus.dk : r.tm === focus.tm && r.o === focus.o));
    let from = at >= 0 ? Math.max(0, at - 20) : Math.max(0, all.length - 150), to = at >= 0 ? Math.min(all.length, at + 130) : all.length;
    const draw = () => {
      let html = '', day = '';
      for (let i = from; i < to; i++) { const r = all[i], d = DAYF.format(new Date(r.tm)); if (d !== day) { html += `<div class="day">${esc(d)}</div>`; day = d; } html += `<div class="mwrap${i === at && !focus.dk ? ' focus' : ''}"${i === at ? ' data-here' : ''}>${bubble(r, !!w.g, w.me)}</div>`; }
      return html;
    };
    sh.body.innerHTML = `<p class="faint">${all.length ? `${$t`${U.K.cap(range(all[0].tm, all[all.length - 1].tm))}, dans l'ordre du temps.`} ` : ''}${$t`Les médias restent dans WhatsApp ; un lien ne garde que son site.`}</p>
      <div class="actions"><button class="btn sm" data-wachat="${esc(c)}">${$t`Fiche de la discussion`}</button></div>
      <div class="reader"><button class="btn sm full" data-waolder>${$t`Plus anciens`}</button><div class="msgs">${draw()}</div><button class="btn sm full" data-wanewer>${$t`Plus récents`}</button></div>`;
    const older = $('[data-waolder]', sh.body), newer = $('[data-wanewer]', sh.body), box = $('.msgs', sh.body), ends = () => { older.classList.toggle('hidden', from <= 0); newer.classList.toggle('hidden', to >= all.length); };
    ends();
    older.addEventListener('click', () => { const h0 = box.scrollHeight; from = Math.max(0, from - 200); box.innerHTML = draw(); ends(); sh.body.scrollTop += box.scrollHeight - h0; });
    newer.addEventListener('click', () => { to = Math.min(all.length, to + 200); box.innerHTML = draw(); ends(); });
    const f = $('[data-here]', box);
    setTimeout(() => { if (f) f.scrollIntoView({ block: focus.dk ? 'start' : 'center' }); else sh.body.scrollTop = sh.body.scrollHeight; }, 350);
  }
  // Une journée : la discussion à cette date, ou la liste de celles qui ont servi ce jour-là
  async function daySheet(dk, c) {
    if (c && one(c)) return readSheet(c, { dk });
    const L = await T.dayRecords(S.db, dk, ALL), by = new Map(); for (const r of L) if (r.f && r.k !== 'systeme' && r.k !== 'appel') { const x = by.get(r.c) || [0, r.tm, r.tm]; x[0]++; x[1] = Math.min(x[1], r.tm); x[2] = Math.max(x[2], r.tm); by.set(r.c, x); }
    if (by.size === 1) return readSheet([...by.keys()][0], { dk });
    const sh = sheet(dayTitle(dk));
    sh.body.innerHTML = `<p class="faint">${$t`${msgs([...by.values()].reduce((t, x) => t + x[0], 0))} dans ${pl(by.size, 'discussion', 'discussions')}, heure du téléphone.`}</p><div class="plist">${[...by].sort((x, y) => y[1][0] - x[1][0]).map(([k, x]) => `<button class="frow" data-waday="${esc(dk)}" data-wain="${esc(k)}"><div class="main"><div class="t">${convHTML(k)}</div><div class="faint">${$t`de ${HM.format(new Date(x[1]))} à ${HM.format(new Date(x[2]))}`}</div></div><div class="end num">${n(x[0])}</div></button>`).join('')}</div>`;
  }

  /* ---------- Rythmes ---------- */
  function rhythm() {
    const g = A(), all = g.u === ALL, mine = g.knows && st.mine, H = mine ? g.hoursMe : g.hours, heat = mine ? g.heatMe : g.heat, wd = new Array(7).fill(0), ys = Object.keys(g.years).sort();
    heat.forEach((v, i) => { wd[Math.floor(i / 24)] += v; });
    main.innerHTML = `<div class="view wa"><h1 class="ttl">${$t`Rythmes`}</h1><p class="lede">${all ? $t('Quand ça écrit, qui répond, et qui reprend la parole le premier.') : g.g ? $t`Quand ça écrit dans ${convHTML(g.u)}, qui répond, et qui reprend la parole le premier.` : $t`Quand ça écrit avec ${convHTML(g.u)}, qui répond, et qui reprend la parole le premier.`}</p>
      <div class="card" id="wa-mois"><h2>${$t`Mois par mois`}</h2><p class="faint">${msgs(g.n)} ${range(g.first, g.last)}.</p><div class="chart" id="wa-m"></div>${g.best ? `<p class="faint">${$t`Journée record :`} <button class="lnk" data-waday="${esc(g.best.dk)}">${esc(dayName(g.best.dk))} (${msgs(g.best.n)})</button>.</p>` : ''}
        ${ys.length > 1 ? `<h3 class="sec">${$t`Année par année`}</h3>${hbars(ys.map(y => [y, g.years[y][0] + g.years[y][1]]))}` : ''}</div>
      <div class="card" id="wa-horloge"><h2>${$t`Horloge`}</h2>${g.knows ? `<div class="chips small"><button class="chip${mine ? '' : ' on'}" data-wamine="0">${$t`Tout le monde`}</button><button class="chip${mine ? ' on' : ''}" data-wamine="1">${$t`Toi seulement`}</button></div>` : ''}${hoursHTML(H, mine ? $t('de tes messages') : $t('des messages'))}
        <h3 class="sec">${$t`Jours de la semaine`}</h3>${hbars(U.DAYS.map((d, i) => [d, wd[i]]))}<h3 class="sec">${$t`Jour × heure`}</h3>${heatHTML(heat, 'waheat', $t('messages'))}</div>
      ${delayCard(g)}${startCard(g)}<div class="card" id="wa-reperes">${records(g).replace(/^<h3 class="sec">[^<]*<\/h3>/, `<h2>${$t`Repères`}</h2>`)}</div></div>`;
    fill(main);
    placeHourLabels(main);
    drawBars($('#wa-m'), sum2(g.months), $t('messages'));
  }
  const METHOD = () => why($t('Comment c\'est compté'), HOWTO());
  function delayCard(g) {
    if (g.u === ALL) {
      const L = g.convs.filter(x => x.rt && x.rt[2] >= 5 && x.rt[3] >= 5);
      if (!g.knows || !L.length) return '';
      return `<div class="card" id="wa-delais"><h2>${$t`Délais de réponse`}</h2><div class="kv two"><div><b>${T.lag(g.me.rt)}</b><span>${$t`toi, une fois sur deux`}</span></div><div><b>${T.lag(g.th.rt)}</b><span>${$t`en face`}</span></div></div><p class="faint">${$t`Dans tes discussions privées.`}</p><div class="plist">${moreList(L.map(x => `<button class="frow" data-wachat="${esc(x.c)}"><div class="main"><div class="t">${convHTML(x.c)}</div><div class="faint">${$t`toi : ${T.lag(x.rt[0])} · l'autre : ${T.lag(x.rt[1])}`}</div></div><div class="end">›</div></button>`), 6)}</div>${METHOD()}</div>`;
    }
    const L = g.who.filter(p => p.nRt >= 5).sort((x, y) => x.rt - y.rt);
    return L.length < 2 ? '' : `<div class="card" id="wa-delais"><h2>${$t`Délais de réponse`}</h2><p class="faint">${$t`Du plus rapide au plus posé, en délai médian.`}</p><div class="plist">${moreList(L.map(p => `<button class="frow" data-wawho="${esc(p.f)}"><div class="main"><div class="t">${whoHTML(p)}</div><div class="faint">${pl(p.nRt, 'réponse', 'réponses')}</div></div><div class="end num">${T.lag(p.rt)}</div></button>`), 6)}</div>${METHOD()}</div>`;
  }
  function startCard(g) {
    const tot = g.me.init + g.th.init;
    if (!tot) return '';
    const L = g.u === ALL ? g.convs.filter(x => x.init && x.init[0] + x.init[1] >= 3).map(x => `<button class="frow" data-wachat="${esc(x.c)}"><div class="main"><div class="t">${convHTML(x.c)}</div>${g.knows ? U.K.split(x.init[0], x.init[1]) : ''}</div><div class="end num">${g.knows ? `${n(x.init[0])} / ${n(x.init[1])}` : n(x.init[1])}</div></button>`)
      : g.who.filter(p => p.init).sort((x, y) => y.init - x.init).map(p => `<button class="frow" data-wawho="${esc(p.f)}"><div class="main"><div class="t">${whoHTML(p)}</div><div class="faint">${$t`${pc(p.init, tot)} des relances`}</div></div><div class="end num">${n(p.init)}</div></button>`);
    return `<div class="card" id="wa-relances"><h2>${$t`Qui relance`}</h2><p class="faint">${g.knows ? $t`Le premier message après au moins huit heures sans un mot : ${pl(tot, 'relance', 'relances')}, dont ${n(g.me.init)} de toi.` : $t`Le premier message après au moins huit heures sans un mot : ${pl(tot, 'relance', 'relances')}.`}${g.u === ALL && g.knows ? ` ${$t`Violet : toi ; vert : les autres.`}` : ''}</p><div class="plist">${moreList(L, 6)}</div></div>`;
  }
  const PLACE = { medias: 'accueil', marques: 'accueil', top: 'accueil' };
  function jump(sec) {
    const id = 'wa-' + sec, there = PLACE[sec] || 'activite', reach = k => { const el = document.getElementById(id); if (el) el.scrollIntoView({ block: 'start' }); else if (k) setTimeout(() => reach(k - 1), 60); };
    if (S.view !== there) { U.go(there); setTimeout(() => reach(20), 60); } else reach(0);
  }

  /* ---------- Anecdotes ---------- */
  function anecdotesView() {
    const g = A(), key = st.u + '|' + g.at + '|' + LG.lang();
    if (!st.an || st.an.key !== key) { const facts = T.anecdotes(g, Object.fromEntries(st.convs.map(w => [w.c, w.t]))); st.an = { key, facts, order: shuffle(facts.map((_, i) => i)), pos: 0 }; }
    const W = g.words.length ? `<div class="card" id="wa-mots"><h2>${one(st.u) ? $t('Les mots de la discussion') : g.knows ? $t('Tes mots') : $t('Les mots')}</h2><p class="faint">${$t`Hors mots courants. Touche un mot pour le chercher.`}</p><div class="words">${g.words.slice(0, 30).map(([w, v]) => `<button class="word pii" data-wasearch="${esc(w)}">${esc(w)} <b>${n(v)}</b></button>`).join('')}</div>${g.emojis.length ? `<h3 class="sec">${$t`Émojis`}</h3><div class="words">${g.emojis.map(([e, v]) => `<span class="word">${esc(emoShow(e))} <b>${n(v)}</b></span>`).join('')}</div>` : ''}</div>` : '';
    main.innerHTML = `<div class="view" id="anec"><h1 class="ttl">${$t`Anecdotes`}</h1><p class="lede">${$t`Des faits tirés de tes discussions WhatsApp. Rien n'est estimé ni inventé.`}</p><section class="anec" aria-live="polite">${U.K.factHTML(st.an, FACT)}</section>${W}</div>`;
    fill(main);
  }
  const curFact = () => U.K.factOf(st.an);
  const FACT = LG.keep(() => ({ none: $t('Pas encore assez de messages pour une anecdote.'), src: 'data-wafsrc', share: 'data-waanec="share"', next: 'data-waanec="next"', txt: { conv: $t('Voir la fiche'), who: $t('Voir la fiche'), day: $t('Voir la journée'), msg: $t('Lire le message'), tab: $t('Voir le détail'), search: $t('Chercher') } }));
  function factSource() {
    const f = curFact(), s0 = f && f.src;
    if (!s0) return;
    if (s0.conv) chatSheet(s0.conv);
    else if (s0.who) personSheet(s0.who);
    else if (s0.day) daySheet(s0.day, st.u);
    else if (s0.msg) readSheet(s0.msg[0], { tm: s0.msg[1], o: s0.msg[2] });
    else if (s0.search) openSearch(s0.search);
    else if (s0.tab) jump(s0.tab);
  }

  /* ---------- Recherche : messages écrits, personnes, discussions ; dans celle qui est affichée, ou dans toutes ---------- */
  function openSearch(q0) {
    if (!hasData()) return toast($t("Importe d'abord une discussion WhatsApp."));
    const g = A(), here = one(st.u);
    return U.K.search({ p: 'was', st, title: here ? $t('Rechercher dans cette discussion') : $t('Rechercher dans WhatsApp'), ph: here ? $t('Mot d\'un message, participant') : $t('Mot d\'un message, personne, discussion'), kinds: [['all', $t('Tout')], ['0', $t('Messages')], ['1', $t('Personnes')], ...(here ? [] : [['2', $t('Discussions')]])],
      load: async () => T.corpusOf(await T.loadCorpus(S.db), st.u, g), idle: C => (here ? $t`${n([...C.ci].filter(k => !k).length)} messages écrits, ${pl([...C.ci].filter(k => k === 1).length, 'personne', 'personnes')}.` : $t`${n(C.msgs.length)} messages écrits, ${pl(C.people.length, 'personne', 'personnes')}, ${pl(C.convs.length, 'discussion', 'discussions')}.`), draw: found }, q0);
  }
  async function found(G, C, plan) {
    const refs = G(0).map(i => C.msgs[i]).sort((x, y) => y[1] - x[1]), recs = await Promise.all(refs.slice(0, 60).map(m => E.getOne(S.db, 'wam', [T.ACC, m[0], m[1], m[2]])));
    let h = '';
    if (G(2).length) h += group($t('Discussions'), G(2).length, G(2).map(i => C.convs[i]).filter(infoOf).map(c => `<button class="frow" data-wachat="${esc(c)}"><div class="main"><div class="t pii">${hlText(convName(c), plan)}</div><div class="faint">${kindName(infoOf(c).g)}</div></div><div class="end">›</div></button>`));
    if (G(1).length) h += group($t('Personnes'), G(1).length, G(1).map(i => C.people[i]).map(f => `<button class="frow" data-wawho="${esc(f)}"><div class="main"><div class="t pii">${hlText(f, plan)}</div></div><div class="end">›</div></button>`));
    if (refs.length) h += group($t('Messages'), refs.length, refs.slice(0, 60).map((m, i) => { const r = recs[i]; return r ? `<button class="frow cmt" data-waread="${esc(m[0])}" data-wafocus="${+m[1] || 0}|${+m[2] || 0}"><div class="main"><div class="t pii">${hlText(r.x || '', plan)}</div><div class="faint">${m[3] ? $t('toi') : P(r.f)}${one(st.u) ? '' : ` · ${convHTML(m[0])}`} · ${fdtm(m[1])}</div></div></button>` : ''; }).filter(Boolean), refs.length > 60 ? $t('Les 60 plus récents ; précise ta recherche pour les autres.') : '');
    return h;
  }

  /* ---------- « Qui es-tu ? » ----------
   * Posée avant toute écriture : WhatsApp exporte des noms, pas qui tient le téléphone. Une réponse est toujours demandée, même devinée.
   * q.list : [{ id, title, group, n, first, last, names: [[nom, messages]], guess, why, known, files, media, mediaSize, doubt, twin }] ; edit : une discussion
   * déjà en base, à corriger. Rend [{ id, title, group, me, join }], ou null si tu annules. */
  const WHY = LG.keep(() => ({ supprime: $t('Deviné : c\'est ce nom qui a supprimé des messages depuis ce téléphone.'), vous: $t('Deviné : l\'export lui-même t\'appelle ainsi.'), connu: $t('Reconnu : c\'est ton nom dans une autre discussion.'), autre: $t('Deviné : l\'autre nom est celui de la discussion.'), deja: $t('C\'est ce que tu avais indiqué pour cette discussion.') }));
  function askWho(q, edit) {
    return new Promise(resolve => {
      const L = q.list, sh = sheet($t('Qui es-tu ?')), pick = L.map(x => (x.guess ? x.names.findIndex(y => y[0] === x.guess) : x.mute ? -1 : null)), all = new Set(), NOBODY = -1;
      let ans = null;
      sh.onClose = () => resolve(ans);
      const FIRST = 4;
      const row = (i, k, name, sub) => `<label class="prow brow"><input type="radio" name="wa-moi-${i}" data-wapick="${i}|${k}"${pick[i] === k ? ' checked' : ''}><div class="main"><div class="t">${name}</div>${sub ? `<div class="s">${sub}</div>` : ''}</div></label>`;
      const names = i => {
        // Le nom deviné d'abord, puis les plus bavards
        const x = L[i], g = x.names.findIndex(y => y[0] === x.guess), N = x.names.map((y, k) => [y, k]).sort((a, b) => (b[1] === g) - (a[1] === g)), more = !all.has(i) && N.length > FIRST + 1, show = more ? N.filter(([, k], at) => at < FIRST || k === pick[i]) : N;
        return `${show.map(([y, k]) => row(i, k, P(y[0]), pl(y[1], 'message', 'messages'))).join('')}${more ? `<button class="more" data-waall="${i}">${$t`Voir ${pl(N.length - show.length, 'autre nom', 'autres noms')}`}</button>` : ''}${row(i, NOBODY, $t('Aucun d\'eux : je n\'y ai rien écrit'), '')}`;
      };
      const card = (x, i) => `<div class="card who-card" data-wacard="${i}"><p class="faint">${pl(x.n, 'message', 'messages')} · ${range(x.first, x.last)}${x.media ? ` · ${$t`${pl(x.media, 'média', 'médias')} dans le ZIP, laissés fermés (${size(x.mediaSize)})`}` : ''}${x.files > 1 ? ` · ${pl(x.files, 'fichier', 'fichiers')}` : ''}</p>
          ${x.known && !edit ? `<div class="status"><span class="badge acc">${$t`Déjà importée`}</span> <span class="faint">${$t`Seules les nouveautés seront ajoutées.`}</span></div>` : ''}
          <label class="field">${$t`Nom de la discussion`}<input type="text" class="pii" data-watitle="${i}" maxlength="200" autocomplete="off" spellcheck="false" value="${esc(x.title)}" placeholder="${$t`Donne-lui un nom`}"></label>
          <div class="seg2" role="group" aria-label="${$t`Genre de discussion`}"><button data-wagrp="${i}|0" class="${x.group ? '' : 'on'}" aria-pressed="${!x.group}">${$t`Privée`}</button><button data-wagrp="${i}|1" class="${x.group ? 'on' : ''}" aria-pressed="${!!x.group}">${$t`Groupe`}</button></div>
          <h3 class="sec">${$t`Dans cette discussion, tu es`}</h3><p class="faint" data-wawhy="${i}">${x.guess && pick[i] != null ? WHY[x.why] || '' : ''}</p>
          <div class="plist picks" role="radiogroup" data-wanames="${i}">${names(i)}</div>
          ${x.twin ? `<label class="switch"><input type="checkbox" data-wajoin="${i}"${x.twin.on ? ' checked' : ''}><span>${$t`C'est la suite de ${P(x.twin.title)}, déjà importée : les réunir`}</span></label>` : ''}
          ${x.doubt ? `<p class="warnbox">${x.doubt === 'mdy' ? $t('Dates lues mois puis jour : rien dans ce fichier ne permet d\'en être certain.') : $t('Dates lues jour puis mois : rien dans ce fichier ne permet d\'en être certain.')}</p>` : ''}</div>`;
      sh.body.innerHTML = U.nbspFr(`<p class="lede tight">${edit ? $t('Corrige ce qui doit l\'être : les statistiques seront recalculées.') : $t('WhatsApp exporte des noms, sans dire lequel tient le téléphone. Confirme le tien : rien n\'est enregistré avant.')}</p>
        ${L.map(card).join('')}<div class="actions sticky-act"><button class="btn pri" data-go></button><button class="btn" data-cancel>${$t`Annuler`}</button></div>`);
      sh.el.classList.add('p-whatsapp', 'who-sheet');
      const draw = () => { const b = $('[data-go]', sh.body), left = pick.filter(p => p == null).length; b.disabled = left > 0; b.textContent = edit ? $t('Enregistrer') : left ? $t('Indique qui tu es') : L.length > 1 ? $t`Importer ${n(L.length)} discussions` : $t('C\'est bien moi, importer'); };
      const redraw = i => { $(`[data-wanames="${i}"]`, sh.body).innerHTML = U.nbspFr(names(i)); };
      sh.body.addEventListener('change', e => {
        const t = e.target;
        if (!t.dataset.wapick) return;
        const [i, k] = t.dataset.wapick.split('|').map(Number);
        pick[i] = k; $(`[data-wawhy="${i}"]`, sh.body).textContent = '';
        // Le même nom ailleurs : proposé là où rien n'est encore choisi
        if (k >= 0) L.forEach((x, j) => { const at = x.names.findIndex(y => y[0] === L[i].names[k][0]); if (pick[j] == null && at >= 0) { pick[j] = at; redraw(j); $(`[data-wawhy="${j}"]`, sh.body).textContent = WHY.connu; } });
        draw();
      });
      sh.body.addEventListener('click', e => {
        const g = sel => e.target.closest(sel);
        let x;
        if ((x = g('[data-waall]'))) { all.add(+x.dataset.waall); return redraw(+x.dataset.waall); }
        if ((x = g('[data-wagrp]'))) { const [i, v] = x.dataset.wagrp.split('|').map(Number); L[i].group = !!v; for (const b of $$(`[data-wagrp^="${i}|"]`, sh.body)) { b.classList.toggle('on', b === x); b.setAttribute('aria-pressed', String(b === x)); } return; }
        if (g('[data-cancel]')) return sh.close();
        if (g('[data-go]') && pick.every(p => p != null)) { ans = L.map((y, i) => ({ id: y.id, title: ($(`[data-watitle="${i}"]`, sh.body).value || '').trim(), group: !!y.group, me: pick[i] >= 0 ? y.names[pick[i]][0] : '', join: !!($(`[data-wajoin="${i}"]`, sh.body) || {}).checked })); sh.close(); }
      });
      draw();
    });
  }

  /* ---------- Réglages et import ---------- */
  // Un bloc par discussion : ce qu'elle contient, corriger, effacer ; puis les imports et l'entretien de l'ensemble
  function settingsHTML() {
    if (!st.acc) return '';
    const by = new Map(((st.agg && st.agg.convs) || []).map(x => [x.c, x])), L = st.convs.slice().sort((x, y) => ((by.get(y.c) || {}).n || 0) - ((by.get(x.c) || {}).n || 0));
    return `${L.map(w => { const x = by.get(w.c) || { n: 0 }; return `<div class="acc-b"><div class="t">${convHTML(w.c)}</div><p class="faint">${w.g ? $t('Groupe') : $t('Privée')} · ${pl(x.n, 'message', 'messages')}${x.n ? ` · ${range(x.first, x.last)}` : ''}<br>${w.me ? $t`Tu y es ${P(w.me)}` : $t('Tu n\'y as rien écrit, ou ton nom n\'est pas indiqué')}</p>
        <div class="actions"><button class="btn sm" data-waedit="${esc(w.c)}">${$t`Corriger`}</button><button class="btn sm danger" data-wadrop="${esc(w.c)}">${$t`Effacer cette discussion`}</button></div></div>`; }).join('')}
      <div class="acc-b"><p class="faint">${$t`Pour ajouter une discussion ou la prolonger, exporte-la depuis WhatsApp : ce qui est déjà là ne sera pas compté deux fois.`}</p><div class="actions"><button class="btn sm" data-how="whatsapp">${$t`Comment l'exporter`}</button></div>
        ${U.K.imports({ acc: { imports: st.acc.imports }, a: 'wa', label: 'WhatsApp', line: i => $t`+${n(+i.added || 0)} messages · ${pl(+i.convs || 0, 'discussion', 'discussions')}` })}</div>`;
  }
  function resultHTML(r) {
    const L = [], say = t => L.push(esc(U.nbspFr(t)));
    for (const x of r.convs || []) {
      L.push($t`${x.t ? P(x.t) : esc($t('Discussion sans nom'))} : ${pl(x.added, 'message ajouté', 'messages ajoutés')}${x.known ? `, ${pl(x.known, 'déjà connu', 'déjà connus')}` : ''}`);
      for (const [a, b] of x.renamed || []) L.push($t`${P(a)} s'appelle maintenant ${P(b)} : même personne, reconnue à ses messages`);
      if (!x.me) say($t('Ton nom n\'y est pas indiqué : envoyés et reçus ne sont pas séparés'));
    }
    if (r.better) say($t`${pl(r.better, 'message complété', 'messages complétés')} par ce nouvel export (média, modification ou suppression)`);
    if (r.period && r.period[0]) say(r.parts > 1 ? $t`Période de ces fichiers : ${range(r.period[0], r.period[1])}` : $t`Période de ce fichier : ${range(r.period[0], r.period[1])}`);
    if (r.doubt) say(r.doubt === 'mdy' ? $t('Dates lues mois puis jour : rien dans ce fichier ne permet d\'en être certain.') : $t('Dates lues jour puis mois : rien dans ce fichier ne permet d\'en être certain.'));
    if (r.media) say(`${pl(r.media, 'média compté sans être ouvert', 'médias comptés sans être ouverts')} (${size(r.mediaSize)})`);
    if (r.lost) say(`${pl(r.lost, 'ligne sans date en tête de fichier, écartée', 'lignes sans date en tête de fichier, écartées')}`);
    if (r.hurt) say(`${pl(r.hurt, 'ligne abîmée, gardée telle quelle', 'lignes abîmées, gardées telles quelles')}`);
    if (r.older) say($t('Export plus ancien que ce qui était connu : rien de remplacé, seuls les messages manquants ont été ajoutés'));
    if (r.undated) say(pl(r.undated, 'message sans date lisible, écarté', 'messages sans date lisible, écartés'));
    for (const [f, why] of r.unread || []) L.push($t`Illisible : ${P(f)} (${esc($x(why))})`);
    return `<div class="res">${$t`<b>WhatsApp</b> · jusqu'au ${esc(fdk(r.date))} · ${pl(r.parts, 'fichier', 'fichiers')} (${size(r.size)})`}<br><span class="faint">${L.join('<br>')}</span></div>`;
  }

  /* ---------- Clics ---------- */
  async function edit(c) {
    const w = infoOf(c), g = await need(c);
    if (!w) return;
    const who = g ? g.who.map(p => [p.f, p.n]) : [];
    const r = await askWho({ list: [{ id: c, title: w.t, group: !!w.g, n: g ? g.n : 0, first: w.first, last: w.last, names: who, guess: w.me, why: 'deja', mute: !w.me, files: 1 }] }, true);
    if (!r) return;
    const o = await U.runTask('mod', { plat: 'whatsapp', op: 'edit', c, t: r[0].title, g: r[0].group ? 1 : 0, me: r[0].me }, { phase: 'final', show: false });
    toast(o && o.error ? $t`Correction impossible : ${$x(o.error)}` : $t('Discussion corrigée'));
    U.render();
  }
  async function wipe(c) {
    const ok = await U.dialog(c ? { title: $t('Effacer cette discussion ?'), text: $t('Ses messages sont supprimés de ce téléphone, pas de WhatsApp. Les autres discussions ne bougent pas. Impossible à annuler, sauf avec une sauvegarde.'), buttons: [{ label: $t('Effacer cette discussion'), value: true, cls: 'danger' }, { label: $t('Annuler'), value: false }] }
      : { title: $t('Effacer WhatsApp ?'), text: $t('Toutes les discussions importées sont supprimées de Miroir, pas de WhatsApp. Les autres plateformes ne bougent pas. Impossible à annuler, sauf avec une sauvegarde.'), buttons: [{ label: $t('Effacer'), value: true, cls: 'danger' }, { label: $t('Annuler'), value: false }] });
    if (!ok) return;
    const r = await U.runTask('mod', { plat: 'whatsapp', op: 'wipe', c: c || '' }, { phase: 'final', show: false });
    toast(r && r.error ? $t`Effacement impossible : ${$x(r.error)}` : c ? $t('Discussion effacée') : $t('WhatsApp effacé'));
    U.go('reglages');
  }
  async function click(t) {
    const g = sel => t.closest(sel);
    let x;
    if ((x = g('[data-waread]'))) { const f = x.dataset.wafocus ? x.dataset.wafocus.split('|').map(Number) : null; readSheet(x.dataset.waread, f && { tm: f[0], o: f[1] }); return true; }
    if ((x = g('[data-waday]'))) { daySheet(x.dataset.waday, x.dataset.wain || st.u); return true; }
    if ((x = g('[data-wawho]'))) { personSheet(x.dataset.wawho, x.dataset.wain); return true; }
    if ((x = g('[data-wachat]'))) { chatSheet(x.dataset.wachat); return true; }
    if ((x = g('[data-waonly]'))) { const c = x.dataset.waonly; for (const s of U.sheets().slice()) s.close(); await setFilter(c); main.scrollTop = 0; return true; }
    if ((x = g('[data-watab]'))) { st.tab = x.dataset.watab; if (S.view !== 'relations') U.go('relations'); else chats(); return true; }
    if ((x = g('[data-wasort]'))) { st.sort = x.dataset.wasort; chats(); return true; }
    if ((x = g('[data-wamine]'))) { st.mine = x.dataset.wamine === '1'; const y = main.scrollTop; rhythm(); main.scrollTop = y; return true; }
    if ((x = g('[data-waslot]'))) { U.go(x.dataset.waslot); return true; }
    if ((x = g('[data-wajump]'))) { jump(x.dataset.wajump); return true; }
    if ((x = g('[data-wasearch]'))) { openSearch(x.dataset.wasearch); return true; }
    if ((x = g('[data-waotd]'))) { const v = +x.dataset.waotd; st.off = v === 0 ? 0 : st.off + v; const c = $('#waotd'); if (c) c.innerHTML = otdHTML(); return true; }
    if (g('[data-wafsrc]')) { factSource(); return true; }
    if ((x = g('[data-waanec]'))) {
      if (x.dataset.waanec === 'share') { const f = curFact(); if (f) U.shareFact(Object.assign({}, f, { id: 'wa-' + f.id })); return true; }
      U.K.nextFact(st.an, FACT);
      return true;
    }
    if ((x = g('[data-waedit]'))) { await edit(x.dataset.waedit); return true; }
    if ((x = g('[data-wadrop]'))) { await wipe(x.dataset.wadrop); return true; }
    if (g('[data-warecalc]')) { const r = await U.runTask('aggregate', { accs: [], mods: ['whatsapp'] }, { phase: 'final' }); toast(r && r.error ? $t`Recalcul impossible : ${$x(r.error)}` : $t('Statistiques WhatsApp recalculées')); U.render(); return true; }
    if (g('[data-wawipe]')) { await wipe(''); return true; }
    return false;
  }
  main.addEventListener('input', e => { if (e.target.id === 'waq') drawList(e.target.value); });

  /* Résumé à partager (cards.js) : des nombres, des dates et des libellés fixes, jamais un nom, un groupe ni un mot. tiles : [nombre, au singulier, au pluriel] */
  function resume() {
    const g = A(), all = g.u === ALL;
    return { n: g.n, label: word(g.n, 'message', 'messages'), per: range(g.first, g.last), months: T.activity(g).months, hours: g.hours,
      tiles: [[g.knows ? g.me.n : 0, $k('message envoyé'), $k('messages envoyés')], [g.knows ? g.me.w : 0, $k('mot écrit'), $k('mots écrits')], [all ? g.convs.filter(x => x.n).length : g.nWho, all ? $k('discussion') : $k('participant'), all ? $k('discussions') : $k('participants')], [T.mediaCount(g), $k('média échangé'), $k('médias échangés')], [g.streak ? g.streak.n : 0, $k('jour de suite, record'), $k('jours de suite, record')], [g.me.init, $k('discussion relancée'), $k('discussions relancées')]],
      note: st.convs.length > 1 ? (all ? $t('WhatsApp : toutes tes discussions importées, comme en haut de l\'écran.') : $t('WhatsApp : seulement la discussion choisie en haut de l\'écran. Son nom n\'apparaît pas sur l\'image.')) : '' };
  }
  // Guide d'export. WhatsApp n'a pas de demande d'archive : une discussion à la fois, depuis l'appli, et le fichier est prêt tout de suite
  const guide = LG.keep(() => [
    { mood: 'pensif', h: $t('Exporte une discussion'), body: () => `<ul class="g-list"><li>${$t`<b>Android</b> : ouvre la discussion, puis <b>⋮</b> › <b>Plus</b> › <b>Exporter la discussion</b>.`}</li><li>${$t`<b>iPhone</b> : ouvre la discussion, touche son nom en haut, puis descends jusqu'à <b>Exporter la discussion</b>.`}</li><li>${$t`<b>Ordinateur</b> : dans WhatsApp Web, ouvre la discussion, puis <b>⋮</b> › <b>Exporter la discussion</b>. Toutes les versions ne l'ont pas encore ; sinon, passe par le téléphone.`}</li></ul>
      <p class="faint">${$t`Une seule discussion à la fois, groupe ou privée : c'est WhatsApp qui l'a décidé. Le fichier est prêt tout de suite, et personne n'est prévenu.`}</p>
      <p class="faint">${$t`Export refusé ? La confidentialité avancée est activée dans cette discussion : c'est elle qui le bloque.`}</p>` },
    { mood: 'surpris', h: $t('Sans médias, de préférence'), body: () => `<div class="g-choice"><div><span class="g-ok" aria-hidden="true">✓</span><b>${$t`Sans médias`}</b><span class="faint">${$t`un fichier léger, et des messages qui remontent en général plus loin`}</span></div>
      <div><span class="g-ok" aria-hidden="true">✓</span><b>${$t`Avec médias`}</b><span class="faint">${$t`possible aussi : Miroir compte et pèse les photos et les vidéos du ZIP, sans en ouvrir une seule`}</span></div></div>
      <p>${$t`WhatsApp coupe les discussions très longues : seuls les messages les plus récents y sont. Réexporte de temps en temps, Miroir recolle les morceaux sans rien compter deux fois.`}</p>` },
    { mood: 'fier', h: $t('Direction Miroir'), body: () => `<ul class="g-list"><li>${$t`<b>Android, Miroir installé</b> : dans le menu de partage, choisis <b>Miroir</b>. L'import s'ouvre tout seul.`}</li><li>${$t`<b>Android, sans l'installer</b> : enregistre le fichier (Fichiers, Drive…), puis importe-le ici.`}</li><li>${$t`<b>iPhone</b> : <b>Enregistrer dans Fichiers</b>, puis importe-le ici. Apple ne laisse pas les applis web figurer dans ce menu.`}</li></ul>
      <p>${$t`Miroir te demande alors qui tu es dans la discussion, puis l'ajoute aux autres. Recommence pour chacune.`}</p>
      <p class="faint">${$t`Tu as effacé les données de ton navigateur ? Ouvre Miroir une fois avant de partager : sans cela, le fichier partirait vers le site qui héberge l'appli au lieu de rester sur le téléphone.`}</p>
      ${S.installEvt ? `<button class="btn" data-guide-install>${$t`Installer Miroir`}</button>` : ''}` },
  ]);

  return { id: 'whatsapp', label: 'WhatsApp', nav, sens, resume, me: () => (st.acc && st.acc.me) || [], get switchLabel() { return $t('Discussion affichée'); }, load, hasData, summary, switchOpts, setFilter, view, click, openSearch, askWho, chatSheet, personSheet, settingsHTML, resultHTML, guide, cardRows: () => (hasData() ? T.cardRows(st.agg) : []) };
}
whatsappUI.VERSION = '5.7.0';
if (typeof self !== 'undefined') (self.MIROIR_UI = self.MIROIR_UI || {}).whatsapp = whatsappUI;
