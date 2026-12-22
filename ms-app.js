/* Miroir 5.3 — module Messenger (interface).
 * Créé au lancement par app.js avec la boîte à outils commune (U) et les fonctions du moteur Messenger (T).
 * Mêmes 4 places en bas que les autres plateformes : Accueil, Proches (personnes, groupes, perdus de vue, demandes), Rythmes
 * (horaires, mois, silences, délais) et Échanges (formats, appels, réactions, mots). Pas de filtre rapide en haut.
 * Règle d'honnêteté : tout vient des discussions présentes dans l'archive. Celles passées au chiffrement de bout en bout n'y sont
 * que jusqu'à ce passage : l'accueil le dit, et un silence qui commence ce jour-là n'en est peut-être pas un.
 * Tout ce qui nomme une personne, un groupe ou reprend un message porte la classe pii : le mode discret le floute. */
function messengerUI(U, T) {
  'use strict';
  const { S, E, $, $$, esc, n, pl, fd, fdt, size, DAYF, ICON, main, sheet, toast, applyWidths, drawBars, heatHTML, placeHourLabels, moreList, avatar } = U;
  const st = (S.P.messenger = { acc: null, agg: null, tab: 'people', q: '', corpus: null, vocab: null, kind: 'all' });
  const fdm = tm => (tm ? fd(tm / 1000) : 'date inconnue');
  const fdtm = tm => (tm ? fdt(tm / 1000) : 'date inconnue');
  const fdk = k => (k ? fd(new Date(k + 'T12:00:00').getTime() / 1000) : '—');
  const HM = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' });
  const dayTitle = dk => DAYF.format(new Date(dk + 'T12:00:00'));
  const P = s => `<span class="pii">${esc(s)}</span>`;
  const range = (a, b) => (a ? (fdm(a) === fdm(b) ? `le ${fdm(a)}` : `du ${fdm(a)} au ${fdm(b)}`) : '');
  const cap = s => s.replace(/^./, c => c.toUpperCase());
  const ago = d => (d < 60 ? pl(d, 'jour', 'jours') : d < 730 ? Math.round(d / 30.44) + ' mois' : (Math.round(d / 36.525) / 10).toLocaleString('fr-FR') + ' ans');
  const applyHeights = root => { $$('[data-hh]', root).forEach(e => { e.style.height = Math.max(0, Math.min(100, +e.dataset.hh)) + '%'; }); };
  const fill = root => { applyWidths(root); applyHeights(root); };
  const LOGO = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3.5c5 0 8.7 3.5 8.7 8s-3.7 8-8.7 8c-.9 0-1.8-.1-2.6-.4L6 20.8v-3.3c-1.7-1.5-2.7-3.6-2.7-6 0-4.5 3.7-8 8.7-8z"/><path d="m7.8 13.2 2.7-2.8 3 2 2.7-2.7"/></svg>';
  const IC = {
    ppl: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.6-3.6 3.3-5.5 6.5-5.5s5.9 1.9 6.5 5.5"/><path d="M16 4.8a3.5 3.5 0 0 1 0 6.4M18.5 14.8c1.7.8 2.8 2.5 3 5.2"/></svg>',
    clock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></svg>',
    msg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M4 5.5A1.5 1.5 0 0 1 5.5 4h13A1.5 1.5 0 0 1 20 5.5v9a1.5 1.5 0 0 1-1.5 1.5H10l-4.5 4v-4A1.5 1.5 0 0 1 4 14.5z"/></svg>',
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
    const A = st.agg;
    return A.n ? `${pl(A.n, 'message', 'messages')} · ${pl(A.people.length, 'personne', 'personnes')}${A.groups.length ? ' · ' + pl(A.groups.length, 'groupe', 'groupes') : ''}` : 'Archive sans message';
  }
  const switchOpts = () => [];
  async function setFilter() { /* Messenger : pas de filtre rapide */ }
  const nav = { accueil: ['Accueil'], relations: ['Proches', IC.ppl], activite: ['Rythmes', IC.clock], anecdotes: ['Échanges', IC.msg] };
  const SLOT = { people: 'relations', rhythm: 'activite', talk: 'anecdotes' };
  function view(v) {
    if (!hasData()) { main.innerHTML = `<div class="view empty"><p>Pas encore de données Messenger.</p><p class="faint">Elles sont dans l'export Facebook de Meta, au format JSON (pas HTML) : le guide explique où le demander.</p><p><button class="btn pri" data-act="pick">${ICON.upload}Importer mon archive</button></p><p><button class="btn" data-act="guide">Comment obtenir mon archive ?</button></p></div>`; return; }
    ({ accueil: home, relations: people, activite: rhythm, anecdotes: talk })[v]();
  }
  function goSlot(name, after) { const v = SLOT[name]; if (S.view !== v) { U.go(v); if (after) setTimeout(after, 60); } else if (after) after(); }

  /* ---------- Morceaux communs ---------- */
  const kvn = (v, one, many) => `<div><b>${n(v)}</b><span>${v > 1 ? many : one}</span></div>`;
  const split = (a, b) => { const t = Math.max(1, a + b); return `<span class="split" role="img" aria-label="${n(a)} de toi, ${n(b)} de l'autre"><i class="me" data-w="${(100 * a) / t}"></i><i class="th" data-w="${(100 * b) / t}"></i></span>`; };
  const balrow = (l, a, b) => `<div class="balrow"><span class="l">${l}</span>${split(a, b)}<span class="v num">${n(a)} / ${n(b)}</span></div>`;
  function hbars(entries) {
    const max = Math.max(1, ...entries.map(e => e[1]));
    return `<div class="hbars">${entries.map(([l, v]) => `<div class="hb"><span class="hl">${esc(l)}</span><span class="ht"><i data-w="${(100 * v) / max}"></i></span><span class="hv num">${n(v)}</span></div>`).join('')}</div>`;
  }
  function hoursHTML(hours, unit) {
    const max = Math.max(1, ...hours), tot = hours.reduce((a, b) => a + b, 0), night = hours.slice(0, 5).reduce((a, b) => a + b, 0), bi = hours.indexOf(Math.max(...hours));
    return `<div class="hours" role="img" aria-label="Répartition sur 24 heures">${hours.map((v, h) => `<span class="hc${h < 6 || h >= 22 ? ' nt' : ''}${h === bi ? ' pk' : ''}" title="${h} h : ${v}"><i data-hh="${(100 * v) / max}"></i></span>`).join('')}</div>
      <div class="hours-ax"><span>0 h</span><span>6 h</span><span>12 h</span><span>18 h</span><span>23 h</span></div>
      ${tot ? `<p class="faint">Pic vers ${bi} h. ${Math.round((100 * night) / tot)} % ${esc(unit || '')} entre minuit et 5 h.</p>` : ''}`;
  }
  const sum2 = m => Object.fromEntries(Object.entries(m || {}).map(([k, v]) => [k, v[0] + v[1]]));
  const nm = id => { const p = st.agg.P[id]; return p ? p.name : ''; };
  const label = p => (p.g ? 'Groupe ' : '') + P(p.name);
  const more = p => [p.homo ? 'homonyme' : '', p.left ? 'discussion quittée' : ''].filter(Boolean).map(x => ` · ${x}`).join('');
  const row = (id, sub, end, rank) => { const p = st.agg.P[id]; return p ? `<button class="prow${rank ? ' rk' : ''}" data-msp="${esc(id)}">${rank ? `<span class="rkn num">${rank}</span>` : p.g ? `<span class="pav">${IC.ppl}</span>` : avatar(p.name)}<div class="main"><div class="t">${label(p)}</div><div class="s">${sub}</div>${rank && st.agg.meKnown ? split(p.me, p.th) : ''}</div>${end ? `<span class="end num">${end}</span>` : ''}</button>` : ''; };
  // Formats de message, en libellés assez courts pour les barres
  const FMT = { texte: 'Écrits', photo: 'Photos', video: 'Vidéos', audio: 'Vocaux', partage: 'Liens', sticker: 'Autocollants', gif: 'GIF', fichier: 'Fichiers', appel: 'Appels', lieu: 'Positions', argent: 'Paiements', retire: 'Retirés', autre: 'Autres' };
  // Durée d'appel, à la seconde sous une minute
  const callDur = s => (s < 60 ? pl(s, 'seconde', 'secondes') : U.fmtDur(s));

  /* ---------- Accueil ---------- */
  function home() {
    const A = st.agg, t = A.tot;
    if (!A.n) { main.innerHTML = `<div class="view tt meta">${U.backupReminder()}<p class="empty">Aucun message daté dans tes exports.</p>${coverHTML()}</div>`; return; }
    const cut = A.boxes.e2ee_cutover && !A.boxes.e2ee;
    let h = `<div class="view tt meta">${U.backupReminder()}<div class="hero"><div class="who"><span class="badge acc">Messenger</span>${A.me.length ? P(A.me[A.me.length - 1]) : ''}</div>${U.bigNum(A.n)}<div class="sub">${A.n > 1 ? 'messages échangés' : 'message échangé'} · ${range(A.first, A.last)}</div>
      ${cut ? '<p class="faint tt-honest">Une partie de tes discussions est passée au chiffrement de bout en bout : dans cette archive, elles s\'arrêtent à ce jour-là.</p>' : ''}</div>`;
    const tiles = [`<button class="tile" data-mstab="people"><span class="l">Personnes</span><span class="v">${n(A.people.length)}</span><span class="d">discussions à deux</span></button>`, `<button class="tile" data-mstab="groups"><span class="l">Groupes</span><span class="v">${n(A.groups.length)}</span><span class="d">${n(t.grp[0])} messages</span></button>`];
    if (A.meKnown) tiles.push(`<button class="tile" data-msslot="people"><span class="l">Messages envoyés</span><span class="v">${n(t.me)}</span><span class="d">${n(t.th)} reçus</span></button>`);
    if (A.calls.n + A.calls.missed) tiles.push(`<button class="tile" data-msgo="appels"><span class="l">Appels</span><span class="v">${n(A.calls.n)}</span><span class="d">${A.calls.dur ? esc(callDur(A.calls.dur)) + ' au total' : pl(A.calls.missed, 'manqué', 'manqués')}</span></button>`);
    if (A.react.given + A.react.got) tiles.push(`<button class="tile" data-msgo="reactions"><span class="l">Réactions</span><span class="v">${n(A.react.given)}</span><span class="d">${pl(A.react.got, 'reçue', 'reçues')}</span></button>`);
    if (A.streak && A.streak.n > 1) tiles.push(`<button class="tile" data-msp="${esc(A.streak.id)}"><span class="l">Plus longue série</span><span class="v">${pl(A.streak.n, 'jour', 'jours')}</span><span class="d">avec ${P(nm(A.streak.id))}</span></button>`);
    h += `<div class="row2">${tiles.slice(0, tiles.length - (tiles.length % 2)).join('')}</div>`;
    h += U.homeQuip([['nuit', { n: A.clock.night, tot: A.clock.n || 1, quoi: A.meKnown ? 'messages envoyés' : 'messages' }], ['serie', { n: A.streak ? A.streak.n : 0 }], ['rafale', { n: A.clock.bestDay ? A.clock.bestDay.n : 0, quoi: 'messages' }],
      ['ecrase', { n: A.people[0] ? A.P[A.people[0]].n : 0, next: A.people[1] ? A.P[A.people[1]].n : 0, tot: A.n, sujet: 'Ta discussion n° 1', quoi: 'messages', suivant: 'la suivante' }]]);
    h += `<div class="card" id="ms-prive"><h2>À deux ou en groupe</h2><p class="faint">${Math.round((100 * t.priv[0]) / A.n)} % de tes messages s'échangent à deux.</p><div class="kv">${kvn(t.priv[0], 'message à deux', 'messages à deux')}${kvn(t.grp[0], 'message en groupe', 'messages en groupe')}</div>
      ${A.meKnown ? `<div class="bal">${balrow('À deux', t.priv[1], t.priv[0] - t.priv[1])}${balrow('En groupe', t.grp[1], t.grp[0] - t.grp[1])}</div><p class="faint">Violet : toi ; vert : les autres.</p>` : '<p class="faint">Ton nom n\'a pas pu être distingué dans cette archive : qui écrit quoi ne peut pas être séparé.</p>'}</div>`;
    h += `<div class="card" id="ms-annees"><h2>Année par année</h2><p class="faint">Le nombre de messages, et la personne avec qui tu as le plus échangé cette année-là.</p><div class="plist">${moreList(A.years.slice().reverse().map(y => `<${y[3] ? `button data-msp="${esc(y[3])}"` : 'div'} class="frow"><div class="main"><div class="t">${esc(y[0])}</div><div class="faint">${y[3] ? `n° 1 : ${P(nm(y[3]))}, ${pl(y[4], 'message', 'messages')}` : 'en groupe seulement'}</div></div><div class="end num">${n(y[1] + y[2])}</div></${y[3] ? 'button' : 'div'}>`), 6)}</div></div>`;
    h += `<div class="card"><h2>Ton horloge Messenger</h2><p class="faint">${A.meKnown ? 'Tes messages envoyés' : 'Tous les messages'}, heure du téléphone.</p>${hoursHTML(A.clock.hours, A.meKnown ? 'de tes messages' : 'des messages')}<div class="actions"><button class="btn sm" data-msslot="rhythm">Voir tes rythmes</button></div></div>`;
    h += U.yearTile() + coverHTML() + '</div>';
    main.innerHTML = h;
    fill(main);
  }
  // Ce que couvre l'archive : les dossiers de discussions trouvés, et ce qui n'est jamais gardé
  function coverHTML() {
    const A = st.agg, by = A.boxes, imps = st.acc.imports || [];
    const L = Object.keys(T.BOX_FR).filter(b => by[b]).map(b => `<div class="frow"><div class="main"><div class="t">${esc(T.BOX_FR[b])}</div><div class="faint">${pl(by[b][0], 'discussion', 'discussions')}, dernier message le ${fdm(by[b][1])}</div></div></div>`);
    return `<div class="card" id="ms-couverture"><h2>Ce que couvre ton archive</h2><p class="faint">Miroir additionne les exports sans doublon (${pl(imps.length, 'import', 'imports')} jusqu'ici)${A.tot.dup ? ` ; ${pl(A.tot.dup, 'message rangé en double par Meta n\'est compté', 'messages rangés en double par Meta ne sont comptés')} qu'une fois` : ''}. Une personne présente dans plusieurs dossiers n'a qu'une fiche.</p><div class="plist">${L.join('') || '<p class="faint">Aucune discussion.</p>'}</div>
      <p class="faint">Jamais gardés : photos, vidéos et vocaux, positions partagées, paiements, liens d'invitation des groupes.</p></div>`;
  }

  /* ---------- Proches ---------- */
  const TABS = [['people', 'Personnes'], ['groups', 'Groupes'], ['quiet', 'Perdus de vue'], ['side', 'Demandes']];
  function people() {
    const A = st.agg, cnt = { people: A.people.length, groups: A.groups.length, quiet: A.quiet.length, side: A.side.length };
    if (!cnt[st.tab]) st.tab = 'people';
    const lede = { people: 'Tes discussions à deux, de la plus fournie à la plus calme. En violet ce qui vient de toi, en vert ce qui vient de l\'autre.', groups: 'Tes discussions de groupe.',
      quiet: 'Au moins 50 messages échangés, puis plus rien pendant l\'année qui précède la fin de l\'archive.', side: 'Demandes de messages et discussions filtrées auxquelles tu n\'as pas répondu : à part, et jamais comptées parmi tes proches.' }[st.tab];
    main.innerHTML = `<div class="view tt meta"><h1 class="ttl">Proches</h1><p class="lede">${esc(lede)}</p>
      <div class="chips" role="tablist">${TABS.filter(([k]) => cnt[k] || k === 'people').map(([k, l]) => `<button class="chip${st.tab === k ? ' on' : ''}" data-mstab="${k}" role="tab" aria-selected="${st.tab === k}">${l} <b>${n(cnt[k])}</b></button>`).join('')}</div>
      <label class="search">${ICON.search}<input type="search" id="msq" placeholder="Filtrer par nom" autocomplete="off" autocapitalize="off" spellcheck="false" value="${esc(st.q || '')}"></label><div id="mslist"></div></div>`;
    drawList();
  }
  function drawList() {
    const box = $('#mslist');
    if (!box) return;
    const A = st.agg, q = E.normText(st.q || '').trim(), L = A[st.tab].filter(id => A.P[id] && (!q || E.normText(A.P[id].name).includes(q)));
    const sub = { people: p => `${pl(p.n, 'message', 'messages')} · dernier le ${fdm(p.last)}${more(p)}`, groups: p => `${pl(p.n, 'message', 'messages')}, dont ${n(p.me)} de toi${p.who && p.who[0] ? ` · le plus bavard : ${P(p.who[0][0])}` : ''} · dernier le ${fdm(p.last)}${more(p)}`,
      quiet: p => `${pl(p.n, 'message', 'messages')} · dernier le ${fdm(p.last)}`, side: p => `${pl(p.n, 'message reçu', 'messages reçus')} · ${esc(T.BOX_FR[p.box[0]] || '')} · le ${fdm(p.last)}` }[st.tab];
    box.innerHTML = `<div class="plist${st.tab === 'people' ? ' ranks' : ''}">${moreList(L.map((id, i) => row(id, sub(A.P[id]), '', st.tab === 'people' ? i + 1 : 0)), 25) || '<p class="empty">Personne ici.</p>'}</div>`;
    fill(box);
  }
  const TL = { first: () => 'Premier message dans tes exports', last: () => 'Dernier message', year: x => `Votre année la plus bavarde : ${pl(x[2], 'message', 'messages')}`, day: x => `Journée record : ${pl(x[2], 'message', 'messages')}`, streak: x => `Début de votre plus longue série : ${pl(x[2], 'jour', 'jours')} de suite`,
    hush: x => `Début de votre plus long silence : ${ago(x[2])}`, back: x => `Silence rompu par ${x[2] ? 'toi' : 'l\'autre'}`, long: x => `${x[3] ? 'Ton' : 'Son'} plus long message : ${pl(x[2], 'caractère', 'caractères')}` };
  const chronoHTML = p => `<h3 class="sec">Chronologie</h3><ul class="tl">${T.chrono(p).reverse().map(x => `<li><span class="when">${x[1] === 'year' ? esc(x[3]) : fdm(x[0])}</span><span class="what">${esc(p.g && x[1] === 'long' ? TL.long([0, 0, x[2], x[3]]).replace(/^Son/, 'Le') : TL[x[1]](x))}</span></li>`).join('')}</ul>`;
  // Même nom sur Facebook : une piste, jamais un lien fait tout seul
  const fbTwin = p => { const o = S.P.facebook, q = !p.g && !p.gone && o && o.agg && o.agg.P && o.agg.P['n:' + p.name]; return q ? q : null; };
  function personSheet(id) {
    const p = st.agg.P[id];
    if (!p) return toast('Discussion introuvable dans tes exports.');
    const D = p.deep || {}, A = st.agg, sh = sheet(p.g ? 'Groupe' : 'Fiche'), k = p.k, tw = fbTwin(p);
    sh.el.classList.add('pii-title', 'tt-fiche');
    let h = `<div class="ent-head">${p.g ? `<span class="pav">${IC.ppl}</span>` : avatar(p.name, true)}<div><div class="n pii">${esc(p.name)}</div><div class="u">${Object.keys(T.BOX_FR).filter(b => p.box.includes(b)).map(b => esc(T.BOX_FR[b])).join(' · ')}${more(p)}</div></div></div>
      <div class="kv">${kvn(p.n, 'message', 'messages')}${D.days ? kvn(D.days, 'jour d\'échange', 'jours d\'échange') : ''}${p.g ? kvn(p.size, 'participant', 'participants') : D.streak ? kvn(D.streak.n, 'jour de suite au mieux', 'jours de suite au mieux') : ''}</div>`;
    if (p.homo) h += '<p class="faint">Plusieurs de tes contacts portent ce nom : chacun garde sa propre fiche.</p>';
    if (A.meKnown) h += `<h3 class="sec">Qui envoie quoi</h3><div class="bal">${Object.keys(FMT).filter(x => k[x]).map(x => balrow(FMT[x], k[x][0], k[x][1])).join('')}</div><p class="faint">Violet : toi ; vert : ${p.g ? 'les autres' : P(p.name)}.</p>`;
    if (p.g && p.who && p.who.length) h += `<h3 class="sec">Qui parle le plus</h3><div class="plist">${moreList((A.meKnown ? [['Toi', p.me, 1]] : []).concat(p.who).sort((x, y) => y[1] - x[1]).map(w => `<div class="frow"><div class="main"><div class="t">${w[2] ? 'Toi' : P(w[0])}</div></div><div class="end num">${n(w[1])}</div></div>`), 6)}</div>`;
    if (!p.g && p.deep && !p.self) {
      const L = [];
      if (D.rtMe != null || D.rtThem != null) L.push(`Délai de réponse médian : toi ${esc(U.fmtDur(D.rtMe))}, l'autre ${esc(U.fmtDur(D.rtThem))}`);
      if (D.relMe + D.relThem) L.push(`Reprises après 2 jours de silence : ${n(D.relMe)} par toi, ${n(D.relThem)} par l'autre`);
      if (D.silence && D.silence.d >= 2) L.push(`Plus long silence : ${ago(D.silence.d)}, ${range(D.silence.from, D.silence.to)}`);
      if (D.avgMe && D.avgThem) L.push(`Longueur moyenne : ${n(D.avgMe)} caractères pour toi, ${n(D.avgThem)} pour l'autre`);
      if (D.laughMe + D.laughThem) L.push(`Rires écrits : ${n(D.laughMe)} de toi, ${n(D.laughThem)} de l'autre`);
      if (D.night) L.push(`${pl(D.night, 'message', 'messages')} entre minuit et 5 h`);
      if (L.length) h += `<h3 class="sec">Votre rythme</h3><ul class="g-list">${L.map(x => `<li>${x}</li>`).join('')}</ul>`;
    }
    if (p.calls[0] || p.calls[2]) h += `<h3 class="sec">Appels</h3><p class="faint">${pl(p.calls[0], 'appel', 'appels')}${p.calls[1] ? `, ${esc(callDur(p.calls[1]))} au total, le plus long de ${esc(callDur(p.calls[3]))}` : ''}${p.calls[2] ? ` · ${pl(p.calls[2], 'appel manqué', 'appels manqués')}` : ''}.</p>`;
    if (p.emo.length) h += `<h3 class="sec">Réactions</h3><div class="words">${p.emo.map(([e, v]) => `<span class="word">${esc(U.emoShow(e))} <b>${n(v)}</b></span>`).join('')}</div>${A.meKnown ? `<p class="faint">${n(p.re[0])} de toi, ${n(p.re[1])} sur tes messages.</p>` : ''}`;
    if (tw) h += `<h3 class="sec">Sur Facebook</h3><p class="faint">Un contact porte le même nom : ${[tw.r ? pl(tw.r, 'réaction', 'réactions') : '', tw.c ? pl(tw.c, 'commentaire', 'commentaires') : '', tw.fr ? 'ami depuis le ' + fdm(tw.fr) : ''].filter(Boolean).join(', ') || 'présent dans tes listes'}.</p><div class="actions"><button class="btn sm" data-msfb="${esc(tw.id)}">Voir sa fiche Facebook</button></div>`;
    h += chronoHTML(p) + `<h3 class="sec">Mois par mois</h3><div class="chart" id="ms-pm"></div><h3 class="sec">À quelle heure</h3>${hoursHTML(p.hours, 'des messages')}
      <div class="actions"><button class="btn sm pri" data-msconv="${esc(id)}">Ouvrir la discussion</button></div>`;
    sh.body.innerHTML = h;
    fill(sh.body);
    drawBars($('#ms-pm', sh.body), sum2(p.months), 'messages');
  }
  const KTXT = { photo: 'photo', video: 'vidéo', audio: 'message vocal', sticker: 'autocollant', gif: 'GIF', fichier: 'fichier', lieu: 'position partagée (jamais gardée)', argent: 'paiement (jamais lu)', retire: 'message retiré', autre: 'élément' };
  function rowOf(r, group, me) {
    const hm = HM.format(new Date(r.tm)), mine = me.has(r.f), x = r.x ? `<span class="pii">${esc(r.x)}</span>` : '';
    if (r.k === 'systeme') return `<div class="msg sys">${x || 'évènement'} · ${hm}</div>`;
    const body = r.k === 'texte' ? x : r.k === 'appel' ? `<i class="faint">📞 ${r.v ? 'appel manqué' : 'appel' + (r.d > 0 ? ', ' + esc(callDur(r.d)) : '')}</i>` : r.k === 'partage' ? `<i class="faint">🔗 lien${r.l ? ' · ' + esc(r.l) : ''}</i>${x ? ' ' + x : ''}` : `<i class="faint">${KTXT[r.k] || KTXT.autre}</i>${x ? ' ' + x : ''}`;
    const re = (Array.isArray(r.r) ? r.r : []).filter(q => Array.isArray(q)).map(q => String(q[0])).join('');
    return `<div class="msg${mine ? ' me' : ''}"><small>${!mine && group ? `<span class="pii">${esc(r.f)}</span> · ` : ''}${hm}</small>${body}${re ? `<span class="react">${esc(re)}</span>` : ''}</div>`;
  }
  async function convSheet(id, focus) {
    const p = st.agg.P[id];
    if (!p) return toast('Discussion introuvable dans tes exports.');
    const sh = sheet(p.g ? 'Groupe ' + p.name : p.name);
    sh.el.classList.add('pii-title');
    sh.body.innerHTML = '<p class="hint">Lecture de la discussion…</p>';
    const all = await T.convRecords(S.db, p.cs), me = new Set(st.agg.me), same = r => focus && r.tm === focus[1] && r.h === focus[2] && r.c === focus[0];
    let shown = Math.min(all.length, 150);
    if (focus) { const i = all.findIndex(same); if (i >= 0) shown = Math.max(shown, all.length - i + 20); }
    const draw = () => {
      let html = '', day = '';
      for (const r of all.slice(Math.max(0, all.length - shown))) {
        const d = DAYF.format(new Date(r.tm));
        if (d !== day) { html += `<div class="day">${esc(d)}</div>`; day = d; }
        html += `<div class="mwrap${same(r) ? ' focus' : ''}">${rowOf(r, !!p.g, me)}</div>`;
      }
      return html;
    };
    sh.body.innerHTML = `<div class="kv">${kvn(p.n, 'message', 'messages')}${kvn(all.filter(r => r.k === 'texte').length, 'écrit', 'écrits')}</div>
      <p class="faint">${all.length ? cap(range(all[0].tm, all[all.length - 1].tm)) + ', dans l\'ordre du temps. ' : ''}Photos, vidéos et vocaux restent dans l'archive ; un lien ne garde que son site.</p>
      <div class="actions"><button class="btn sm" data-msp="${esc(id)}">Fiche ${p.g ? 'du groupe' : 'de ' + P(p.name)}</button></div>
      <div class="reader"><button class="btn sm full" data-msolder>Plus anciens</button><div class="msgs">${draw()}</div></div>`;
    const older = $('[data-msolder]', sh.body), box = $('.msgs', sh.body);
    older.classList.toggle('hidden', shown >= all.length);
    older.addEventListener('click', () => { const h0 = box.scrollHeight; shown = Math.min(all.length, shown + 200); box.innerHTML = draw(); older.classList.toggle('hidden', shown >= all.length); sh.body.scrollTop += box.scrollHeight - h0; });
    const f = $('.focus', box);
    setTimeout(() => { if (f) f.scrollIntoView({ block: 'center' }); else sh.body.scrollTop = sh.body.scrollHeight; }, 350);
  }

  /* ---------- Rythmes ---------- */
  function rhythm() {
    const A = st.agg, C = A.clock, wd = new Array(7).fill(0);
    if (!A.n) { main.innerHTML = '<div class="view tt meta"><h1 class="ttl">Rythmes</h1><p class="empty">Aucun message daté dans tes exports.</p></div>'; return; }
    C.heat.forEach((v, i) => { wd[Math.floor(i / 24)] += v; });
    const rt = A.people.map(id => A.P[id]).filter(p => p.deep && p.deep.nRtMe >= 5 && p.deep.nRtThem >= 5).slice(0, 30);
    let h = `<div class="view tt meta"><h1 class="ttl">Rythmes</h1><p class="lede">Quand tu écris, quand ça s'accélère, et quand plus personne n'écrit.</p>
      <div class="card" id="ms-mois"><h2>Mois par mois</h2><p class="faint">${pl(A.n, 'message', 'messages')} ${range(A.first, A.last)}.</p><div class="chart" id="ms-m"></div>
        ${C.bestDay ? `<p class="faint">Journée record : le ${esc(dayTitle(C.bestDay.dk))}, ${pl(C.bestDay.n, 'message', 'messages')}${C.bestDay.id ? `, surtout avec ${P(nm(C.bestDay.id))}` : ''}.</p>${U.quipP(E.quip('rafale', { n: C.bestDay.n, quoi: 'messages' }))}` : ''}</div>
      <div class="card" id="ms-horloge"><h2>À quelle heure</h2><p class="faint">${A.meKnown ? 'Tes messages envoyés' : 'Tous les messages'}, heure du téléphone.${C.bestNight ? ` Nuit record : le ${esc(dayTitle(C.bestNight.dk))} (${pl(C.bestNight.n, 'message', 'messages')} entre minuit et 5 h).` : ''}</p>${hoursHTML(C.hours, A.meKnown ? 'de tes messages' : 'des messages')}
        <h3 class="sec">Jours de la semaine</h3>${hbars(U.DAYS.map((d, i) => [d, wd[i]]))}<h3 class="sec">Jour × heure</h3>${heatHTML(C.heat, 'msheat', 'messages')}</div>`;
    if (A.silences.length) h += `<div class="card" id="ms-silences"><h2>Les plus longs silences</h2><p class="faint">Entre deux messages d'une même discussion à deux. Une conversation passée au chiffrement, ou poursuivie ailleurs, peut ressembler à un silence.</p><div class="plist">${moreList(A.silences.map(id => { const s = A.P[id].deep.silence; return row(id, `${range(s.from, s.to)} · rompu par ${s.me ? 'toi' : 'l\'autre'}`, esc(ago(s.d))); }), 6)}</div></div>`;
    if (rt.length) h += `<div class="card" id="ms-delais"><h2>Délais de réponse</h2><p class="faint">Médiane dans tes discussions les plus fournies, hors silences de plus de 2 jours.</p><div class="plist">${moreList(rt.map(p => row(p.id, `toi : ${esc(U.fmtDur(p.deep.rtMe))} · l'autre : ${esc(U.fmtDur(p.deep.rtThem))}`)), 6)}</div></div>`;
    main.innerHTML = h + '</div>';
    fill(main);
    placeHourLabels(main);
    drawBars($('#ms-m'), sum2(C.months), 'messages');
  }

  /* ---------- Échanges : formats, appels, réactions, mots ---------- */
  function talk() {
    const A = st.agg, C = A.calls, R = A.react, t = A.tot.k;
    let h = '<div class="view tt meta"><h1 class="ttl">Échanges</h1><p class="lede">Ce que tu envoies et ce que tu reçois : écrits, vocaux, appels, réactions.</p>';
    if (A.n) h += `<div class="card" id="ms-formats"><h2>Formats</h2>${hbars(Object.keys(FMT).filter(k => t[k]).map(k => [FMT[k], t[k][0] + t[k][1]]).sort((x, y) => y[1] - x[1]))}${A.meKnown && t.audio ? `<div class="bal">${balrow('Vocaux', t.audio[0], t.audio[1])}</div><p class="faint">Violet : toi ; vert : les autres.</p>` : ''}</div>`;
    if (C.n + C.missed) h += `<div class="card" id="ms-appels"><h2>Appels</h2><div class="kv">${kvn(C.n, 'appel', 'appels')}${C.dur ? `<div><b>${esc(callDur(C.dur))}</b><span>au total</span></div>` : ''}${kvn(C.missed, 'appel manqué', 'appels manqués')}</div>
        ${C.longest ? `<p class="faint">Le plus long : ${esc(callDur(C.longest.d))}, le ${fdm(C.longest.tm)}, avec ${P(nm(C.longest.id))}.</p>` : ''}<div class="plist">${moreList(C.top.map(id => { const c = A.P[id].calls; return row(id, `${pl(c[0], 'appel', 'appels')}${c[2] ? `, ${pl(c[2], 'manqué', 'manqués')}` : ''}`, c[1] ? esc(callDur(c[1])) : ''); }), 6)}</div></div>`;
    if (R.given + R.got + R.emoTh.length) h += `<div class="card" id="ms-reactions"><h2>Réactions</h2><div class="kv">${A.meKnown ? kvn(R.given, 'réaction donnée', 'réactions données') + kvn(R.got, 'réaction reçue', 'réactions reçues') : ''}</div>
        ${R.emoMe.length ? `<h3 class="sec">Les tiennes</h3><div class="words">${R.emoMe.map(([e, v]) => `<span class="word">${esc(U.emoShow(e))} <b>${n(v)}</b></span>`).join('')}</div>` : ''}${R.emoTh.length ? `<h3 class="sec">Celles des autres</h3><div class="words">${R.emoTh.map(([e, v]) => `<span class="word">${esc(U.emoShow(e))} <b>${n(v)}</b></span>`).join('')}</div>` : ''}
        ${R.top.length ? `<h3 class="sec">Avec qui</h3><div class="plist">${moreList(R.top.map(id => { const r = A.P[id].re; return row(id, `${n(r[0])} de toi, ${n(r[1])} sur tes messages`, n(r[0] + r[1])); }), 6)}</div>` : ''}</div>`;
    if (A.words.length) h += `<div class="card" id="ms-mots"><h2>${A.meKnown ? 'Tes mots' : 'Les mots'}</h2><p class="faint">Hors mots courants. Touche un mot pour le chercher.</p><div class="words">${A.words.slice(0, 30).map(([w, v]) => `<button class="word pii" data-mssearch="${esc(w)}">${esc(w)} <b>${n(v)}</b></button>`).join('')}</div>${A.emojis.length ? `<h3 class="sec">Émojis</h3><div class="words">${A.emojis.map(([e, v]) => `<span class="word">${esc(U.emoShow(e))} <b>${n(v)}</b></span>`).join('')}</div>` : ''}</div>`;
    main.innerHTML = h + (A.n ? '' : '<p class="empty">Aucun message dans tes exports.</p>') + '</div>';
    fill(main);
  }
  const SECT = { appels: 'talk', reactions: 'talk', mots: 'talk', silences: 'rhythm' };
  function jump(sec) { goSlot(SECT[sec] || 'talk', () => { const el = document.getElementById('ms-' + sec); if (el) el.scrollIntoView({ block: 'start' }); }); }

  /* ---------- Recherche globale : messages écrits, personnes et groupes ---------- */
  const KINDS = [['all', 'Tout'], ['0', 'Messages'], ['1', 'Personnes et groupes']];
  async function openSearch(q0) {
    if (!hasData()) return toast("Importe d'abord une archive Messenger.");
    const sh = sheet('Rechercher dans Messenger');
    sh.body.innerHTML = `<label class="search">${ICON.search}<input type="search" id="mssq" placeholder="Mot d'un message, personne, groupe" autocomplete="off" autocapitalize="off" spellcheck="false"></label>
      <div class="chips small sopts"><button class="chip${S.ui.smode === 'contains' ? '' : ' on'}" data-mssmode="word">Mot entier</button><button class="chip${S.ui.smode === 'contains' ? ' on' : ''}" data-mssmode="contains">Contient</button><button class="chip${S.ui.fuzzy ? ' on' : ''}" data-mssfuzzy aria-pressed="${!!S.ui.fuzzy}">Orthographe approchante</button></div>
      <div class="chips small">${KINDS.map(([k, l]) => `<button class="chip${st.kind === k ? ' on' : ''}" data-msskind="${k}">${l}</button>`).join('')}</div><div id="mssres"><p class="hint">Lecture du texte…</p></div>`;
    if (!st.corpus) st.corpus = await T.loadCorpus(S.db);
    const inp = $('#mssq', sh.body);
    let seq = 0, tm = 0;
    const run = () => drawSearch(sh, inp.value, ++seq, () => seq);
    inp.addEventListener('input', () => { clearTimeout(tm); tm = setTimeout(run, 200); });
    sh.body.addEventListener('click', async e => {
      const md = e.target.closest('[data-mssmode]'), fz = e.target.closest('[data-mssfuzzy]'), kd = e.target.closest('[data-msskind]');
      if (md) { S.ui.smode = md.dataset.mssmode === 'contains' ? 'contains' : 'word'; $$('[data-mssmode]', sh.body).forEach(z => z.classList.toggle('on', z === md)); }
      else if (fz) { S.ui.fuzzy = !S.ui.fuzzy; fz.classList.toggle('on', S.ui.fuzzy); fz.setAttribute('aria-pressed', String(S.ui.fuzzy)); }
      else if (kd) { st.kind = kd.dataset.msskind; $$('[data-msskind]', sh.body).forEach(z => z.classList.toggle('on', z === kd)); }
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
    const box = $('#mssres', sh.body), C = st.corpus;
    if (!box) return;
    if (!C || !C.off) { box.innerHTML = '<p class="empty">Rien à chercher pour l\'instant.</p>'; return; }
    if (!q.trim()) { box.innerHTML = `<p class="hint">${n(C.msgs.length)} messages écrits, ${n(C.people.length)} personnes et groupes.</p>`; return; }
    const t0 = performance.now();
    if (S.ui.fuzzy && !st.vocab) st.vocab = E.buildVocab(C.text);
    const plan = E.searchPlan(q, { mode: S.ui.smode === 'contains' ? 'contains' : 'word', fuzzy: !!S.ui.fuzzy }, S.ui.fuzzy ? st.vocab : null);
    const R = E.searchIn(C, plan, st.kind === 'all' ? {} : { ci: +st.kind }), G = [[], []];
    for (const hh of R.hits) G[C.ci[hh.i]].push(C.ref[hh.i]);
    const refs = G[0].map(i => C.msgs[i]).sort((x, y) => y[1] - x[1]);
    const recs = await Promise.all(refs.slice(0, 60).map(m => E.getOne(S.db, 'msm', [T.ACC, m[0], m[1], m[2]])));
    if (my !== cur()) return;
    if (!st.idOf) { st.idOf = new Map(); st.idFor = null; }
    if (st.idFor !== st.agg) { st.idFor = st.agg; st.idOf.clear(); for (const [id, p] of Object.entries(st.agg.P)) for (const c of p.cs) st.idOf.set(c, id); }
    let html = `<p class="faint search-count">${pl(R.total, 'résultat', 'résultats')} · ${Math.round(performance.now() - t0)} ms</p>`;
    if (G[1].length) html += `<h3 class="sec">Personnes et groupes <span class="faint">${n(G[1].length)}</span></h3><div class="plist">${moreList(G[1].map(i => C.people[i]).filter(([id]) => st.agg.P[id]).map(([id, name]) => `<button class="frow" data-msp="${esc(id)}"><div class="main"><div class="t pii">${hlText(name, plan)}</div><div class="faint">${st.agg.P[id].g ? 'groupe' : 'discussion à deux'} · ${pl(st.agg.P[id].n, 'message', 'messages')}</div></div><div class="end">›</div></button>`), 10)}</div>`;
    if (refs.length) {
      const rows = refs.slice(0, 60).map((m, i) => { const r = recs[i], id = st.idOf.get(m[0]) || '', p = st.agg.P[id]; return r && p ? `<button class="frow cmt" data-msconv="${esc(id)}" data-msfocus="${+m[1] || 0}|${esc(m[2])}|${esc(m[0])}"><div class="main"><div class="t pii">${hlText(r.x || '', plan)}</div><div class="faint">${m[3] ? 'toi · ' : ''}${label(p)} · ${fdtm(m[1])}</div></div></button>` : ''; }).filter(Boolean);
      html += `<h3 class="sec">Messages <span class="faint">${n(refs.length)}</span></h3><div class="plist">${moreList(rows, 10)}</div>${refs.length > 60 ? '<p class="faint">Les 60 plus récents ; précise ta recherche pour les autres.</p>' : ''}`;
    }
    box.innerHTML = R.total ? html : html + '<p class="empty">Aucun résultat. Essaie un mot plus court.</p>';
  }

  /* ---------- Réglages et import ---------- */
  function settingsHTML() {
    if (!st.acc) return '';
    const imps = (st.acc.imports || []).slice().reverse();
    return `<div class="card" id="ms-card"><h2><span class="h-ic">${LOGO}</span>Messenger</h2><p class="faint">${pl(imps.length, 'import', 'imports')} · ${esc(summary())}</p>
      <details class="fold"><summary>Imports Messenger (${n(imps.length)})</summary>${imps.map(i => `<div class="snap"><div class="main"><div>${esc(fdk(i.date))}${i.older ? ' <span class="badge">Plus ancien</span>' : ''}</div>
        <div class="faint">${pl((i.parts || []).length, 'fichier', 'fichiers')} · ${size(+i.size || 0)} · +${n(+i.added || 0)} messages · ${pl(+i.convs || 0, 'discussion', 'discussions')}</div></div></div>`).join('')}
        <div class="actions"><button class="btn sm" data-msrecalc>Recalculer les statistiques</button><button class="btn sm danger" data-mswipe>Effacer Messenger</button></div></details></div>`;
  }
  function resultHTML(r) {
    const L = [`Messages : ${pl(r.added, 'message ajouté', 'messages ajoutés')}${r.known ? `, ${n(r.known)} déjà connu${r.known > 1 ? 's' : ''}` : ''}, dans ${pl(r.convs, 'discussion', 'discussions')}`];
    const bx = Object.keys(T.BOX_FR).filter(b => r.boxes[b]).map(b => `${T.BOX_FR[b]} : ${n(r.boxes[b])}`);
    if (bx.length) L.push('Dossiers lus : ' + bx.join(' · '));
    if (r.period && r.period[0]) L.push('Période de cette archive : ' + range(r.period[0], r.period[1]));
    if (!r.meKnown) L.push('Ton nom n\'a pas pu être distingué : envoyés et reçus ne sont pas séparés');
    if (r.undated) L.push(`${pl(r.undated, 'message sans date lisible, écarté', 'messages sans date lisible, écartés')}`);
    L.push('Jamais gardés : photos, vidéos, vocaux, positions partagées, paiements, liens d\'invitation');
    if (r.media) L.push(`${pl(r.media, 'média ignoré', 'médias ignorés')} sans être ouvert${r.media > 1 ? 's' : ''} (${size(r.mediaSize)})`);
    if (r.older) L.push('Archive plus ancienne que la dernière importée : rien de remplacé, seuls les messages manquants ont été ajoutés');
    for (const e of r.errors || []) L.push('Illisible : ' + e);
    return `<div class="res"><b>Messenger</b> · export du ${esc(fdk(r.date))} · ${pl(r.parts, 'fichier', 'fichiers')} (${size(r.size)})<br><span class="faint">${L.map(esc).join('<br>')}</span></div>`;
  }

  /* ---------- Clics ---------- */
  async function click(t) {
    const g = sel => t.closest(sel);
    let x;
    if ((x = g('[data-msconv]'))) { const f = x.dataset.msfocus ? x.dataset.msfocus.split('|') : null; convSheet(x.dataset.msconv, f ? [f.slice(2).join('|'), +f[0], f[1]] : null); return true; }
    if ((x = g('[data-msp]'))) { personSheet(x.dataset.msp); return true; }
    if ((x = g('[data-msfb]'))) { const ui = U.uiOf('facebook'); if (ui && ui.personSheet) ui.personSheet(x.dataset.msfb); return true; }
    if ((x = g('[data-msgo]'))) { jump(x.dataset.msgo); return true; }
    if ((x = g('[data-msslot]'))) { goSlot(x.dataset.msslot); return true; }
    if ((x = g('[data-mstab]'))) { st.tab = x.dataset.mstab; st.q = ''; if (S.view !== SLOT.people) U.go(SLOT.people); else people(); return true; }
    if ((x = g('[data-mssearch]'))) { openSearch(x.dataset.mssearch); return true; }
    if (g('[data-msrecalc]')) { const r = await U.runTask('aggregate', { accs: [], mods: ['messenger'] }, { phase: 'final' }); toast(r && r.error ? 'Recalcul impossible : ' + r.error : 'Statistiques Messenger recalculées'); U.render(); return true; }
    if (g('[data-mswipe]')) {
      const ok = await U.dialog({ title: 'Effacer Messenger ?', text: 'Toutes les discussions Messenger sont supprimées de ce téléphone. Facebook, Instagram et les autres plateformes ne bougent pas. Impossible à annuler, sauf avec une sauvegarde.', buttons: [{ label: 'Effacer', value: true, cls: 'danger' }, { label: 'Annuler', value: false }] });
      if (!ok) return true;
      const r = await U.runTask('mod', { plat: 'messenger', op: 'wipe' }, { phase: 'final', show: false });
      toast(r && r.error ? 'Effacement impossible : ' + r.error : 'Messenger effacé');
      U.go('reglages');
      return true;
    }
    return false;
  }
  main.addEventListener('input', e => { if (e.target.id === 'msq') { st.q = e.target.value; drawList(); } });

  /* ---------- Guide de démarrage ---------- */
  const guide = U.metaGuide('Messenger', `<li>Dans <b>Personnaliser les informations</b>, garde au moins <b>Messages</b>. Laisse le reste coché pour importer aussi Facebook : un seul fichier suffit aux deux.</li>`,
    `<p class="faint">Depuis le chiffrement de bout en bout, les messages les plus récents ne sont plus dans l'export de Facebook. Messenger les propose à part, sur ordinateur seulement et si le stockage sécurisé est activé : messenger.com › Confidentialité et sécurité › Discussions chiffrées de bout en bout › Stockage des messages. Ce ZIP-là s'importe aussi.</p>`);

  return { id: 'messenger', label: 'Messenger', nav, switchLabel: 'Filtre', load, hasData, summary, switchOpts, setFilter, view, click, openSearch, settingsHTML, resultHTML, guide, personSheet, convSheet, cardRows: () => (hasData() ? T.cardRows(st.agg) : []) };
}
messengerUI.VERSION = '5.3.0';
if (typeof self !== 'undefined') (self.MIROIR_UI = self.MIROIR_UI || {}).messenger = messengerUI;
