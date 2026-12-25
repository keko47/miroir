/* Miroir 5.3 — module Messenger (interface).
 * Créé au lancement par app.js avec la boîte à outils commune (U) et les fonctions du moteur Messenger (T).
 * Mêmes 4 places en bas que les autres plateformes : Accueil, Proches (personnes, groupes, perdus de vue, demandes), Rythmes
 * (horaires, mois, silences, délais) et Échanges (formats, appels, réactions, mots). Pas de filtre rapide en haut.
 * Règle d'honnêteté : tout vient des discussions présentes dans l'archive. Celles passées au chiffrement de bout en bout n'y sont
 * que jusqu'à ce passage : l'accueil le dit, et un silence qui commence ce jour-là n'en est peut-être pas un.
 * Tout ce qui nomme une personne, un groupe ou reprend un message porte la classe pii : le mode discret le floute. */
function messengerUI(U, T) {
  'use strict';
  const { S, E, $, esc, n, pl, size, DAYF, ICON, main, sheet, toast, drawBars, heatHTML, placeHourLabels, moreList, avatar, LG, $t, $x, $k, word } = U;
  const { P, fdm, fdtm, fdk, HM, range, cap, kvn, fill, split, balrow, hbars, hoursHTML, hlText, group } = U.K; // pièces communes (kit.js)
  const st = (S.P.messenger = { acc: null, agg: null, tab: 'people', q: '', corpus: null, vocab: null, kind: 'all' });
  const dayTitle = U.K.dayName; // sans majuscule : toujours au milieu d'une phrase
  const ago = d => (d < 60 ? pl(d, 'jour', 'jours') : d < 730 ? $t`${Math.round(d / 30.44)} mois` : $t`${LG.n(Math.round(d / 36.525) / 10)} ans`);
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
    if (!hasData()) return $t('Pas encore importé');
    const A = st.agg;
    return A.n ? `${pl(A.n, 'message', 'messages')} · ${pl(A.people.length, 'personne', 'personnes')}${A.groups.length ? ' · ' + pl(A.groups.length, 'groupe', 'groupes') : ''}` : $t('Archive sans message');
  }
  const switchOpts = () => [];
  async function setFilter() { /* Messenger : pas de filtre rapide */ }
  const nav = LG.keep(() => ({ accueil: [$t('Accueil')], relations: [$t('Proches'), IC.ppl], activite: [$t('Rythmes'), IC.clock], anecdotes: [$t('Échanges'), IC.msg] }));
  const sens = { gens: 'relations', activite: 'activite' }; // l'onglet des gens, celui de l'activité : pour garder le même en changeant de plateforme
  const SLOT = { people: 'relations', rhythm: 'activite', talk: 'anecdotes' };
  function view(v) {
    if (!hasData()) { main.innerHTML = `<div class="view empty"><p>${$t`Pas encore de données Messenger.`}</p><p class="faint">${$t`Elles sont dans l'export Facebook de Meta, au format JSON (pas HTML) : le guide explique où le demander.`}</p><p><button class="btn pri" data-act="pick">${ICON.upload}${$t`Importer mon archive`}</button></p><p><button class="btn" data-act="guide">${$t`Comment obtenir mon archive ?`}</button></p></div>`; return; }
    ({ accueil: home, relations: people, activite: rhythm, anecdotes: talk })[v]();
  }
  function goSlot(name, after) { const v = SLOT[name]; if (S.view !== v) { U.go(v); if (after) setTimeout(after, 60); } else if (after) after(); }

  /* ---------- Morceaux communs ---------- */
  const sum2 = m => Object.fromEntries(Object.entries(m || {}).map(([k, v]) => [k, v[0] + v[1]]));
  const nm = id => { const p = st.agg.P[id]; return p ? U.K.own(p.name) : ''; };
  const label = p => (p.g ? $t('Groupe ') : '') + P(p.name);
  const more = p => [p.homo ? $t('homonyme') : '', p.left ? $t('discussion quittée') : ''].filter(Boolean).map(x => ` · ${x}`).join('');
  const row = (id, sub, end, rank) => { const p = st.agg.P[id]; return p ? `<button class="prow${rank ? ' rk' : ''}" data-msp="${esc(id)}">${rank ? `<span class="rkn num">${rank}</span>` : p.g ? `<span class="pav">${IC.ppl}</span>` : avatar(p.name)}<div class="main"><div class="t">${label(p)}</div><div class="s">${sub}</div>${rank && st.agg.meKnown ? split(p.me, p.th) : ''}</div>${end ? `<span class="end num">${end}</span>` : ''}</button>` : ''; };
  // Formats de message, en libellés assez courts pour les barres
  const FMT = LG.keep(() => ({ texte: $t('Écrits'), photo: $t('Photos'), video: $t('Vidéos'), audio: $t('Vocaux'), partage: $t('Liens'), sticker: $t('Autocollants'), gif: 'GIF', fichier: $t('Fichiers'), appel: $t('Appels'), lieu: $t('Positions'), argent: $t('Paiements'), retire: $t('Retirés'), autre: $t('Autres') }));
  // Durée d'appel, à la seconde sous une minute
  const callDur = s => (s < 60 ? pl(s, 'seconde', 'secondes') : U.fmtDur(s));

  /* ---------- Accueil ---------- */
  function home() {
    const A = st.agg, t = A.tot;
    if (!A.n) { main.innerHTML = `<div class="view tt meta"><p class="empty">${$t`Aucun message daté dans tes exports.`}</p>${U.backupReminder()}${coverHTML()}</div>`; return; }
    const cut = A.boxes.e2ee_cutover && !A.boxes.e2ee;
    let h = '<div class="view tt meta">' + U.K.hero({ plat: 'messenger', badge: 'Messenger', who: A.me.length ? P(A.me[A.me.length - 1]) : '', n: A.n, sub: word(A.n, 'message échangé', 'messages échangés'), per: range(A.first, A.last), months: T.activity(A).months,
      note: cut ? $t('Une partie de tes discussions est passée au chiffrement de bout en bout : dans cette archive, elles s\'arrêtent à ce jour-là.') : '',
      quips: [['nuit', { n: A.clock.night, tot: A.clock.n || 1, quoi: A.meKnown ? $t('messages envoyés') : $t('messages') }], ['serie', { n: A.streak ? A.streak.n : 0 }], ['rafale', { n: A.clock.bestDay ? A.clock.bestDay.n : 0, quoi: $t('messages') }],
        ['ecrase', { n: A.people[0] ? A.P[A.people[0]].n : 0, next: A.people[1] ? A.P[A.people[1]].n : 0, tot: A.n, sujet: $t('Ta discussion n° 1'), quoi: $t('messages'), suivant: $t('la suivante') }]] });
    const K = U.K.tile;
    h += U.K.tiles([
      A.meKnown && K('data-msslot="people"', $t('Messages envoyés'), n(t.me), $t`${n(t.th)} reçus`, { w: 1, bar: split(t.me, t.th) }),
      K('data-mstab="people"', $t('Personnes'), n(A.people.length), $t('discussions à deux')), K('data-mstab="groups"', $t('Groupes'), n(A.groups.length), $t`${n(t.grp[0])} messages`),
      A.calls.n + A.calls.missed > 0 && K('data-msgo="appels"', $t('Appels'), n(A.calls.n), A.calls.dur ? $t`${esc(callDur(A.calls.dur))} au total` : pl(A.calls.missed, 'manqué', 'manqués')),
      A.react.given + A.react.got > 0 && K('data-msgo="reactions"', $t('Réactions'), n(A.react.given), pl(A.react.got, 'reçue', 'reçues')),
      A.streak && A.streak.n > 1 && K(`data-msp="${esc(A.streak.id)}"`, $t('Plus longue série'), `${n(A.streak.n)} <span class="faint">${$t`jours`}</span>`, $t`avec ${P(nm(A.streak.id))}`),
    ]);
    h += `<div class="card" id="ms-prive"><h2>${$t`À deux ou en groupe`}</h2><p class="faint">${$t`${Math.round((100 * t.priv[0]) / A.n)} % de tes messages s'échangent à deux.`}</p><div class="kv">${kvn(t.priv[0], 'message à deux', 'messages à deux')}${kvn(t.grp[0], 'message en groupe', 'messages en groupe')}</div>
      ${A.meKnown ? `<div class="bal">${balrow($t('À deux'), t.priv[1], t.priv[0] - t.priv[1])}${balrow($t('En groupe'), t.grp[1], t.grp[0] - t.grp[1])}</div><p class="faint">${$t`Violet : toi ; vert : les autres.`}</p>` : `<p class="faint">${$t`Ton nom n'a pas pu être distingué dans cette archive : qui écrit quoi ne peut pas être séparé.`}</p>`}</div>`;
    h += `<div class="card" id="ms-annees"><h2>${$t`Année par année`}</h2><p class="faint">${$t`Le nombre de messages, et la personne avec qui tu as le plus échangé cette année-là.`}</p><div class="plist">${moreList(A.years.slice().reverse().map(y => `<${y[3] ? `button data-msp="${esc(y[3])}"` : 'div'} class="frow"><div class="main"><div class="t">${esc(y[0])}</div><div class="faint">${y[3] ? $t`n° 1 : ${P(nm(y[3]))}, ${pl(y[4], 'message', 'messages')}` : $t('en groupe seulement')}</div></div><div class="end num">${n(y[1] + y[2])}</div></${y[3] ? 'button' : 'div'}>`), 6)}</div></div>`;
    h += `<div class="card"><h2>${$t`Ton horloge Messenger`}</h2><p class="faint">${$t`${A.meKnown ? $t('Tes messages envoyés') : $t('Tous les messages')}, heure du téléphone.`}</p>${hoursHTML(A.clock.hours, A.meKnown ? $t('de tes messages') : $t('des messages'))}<div class="actions"><button class="btn sm" data-msslot="rhythm">${$t`Voir tes rythmes`}</button></div></div>`;
    h += U.shareTiles() + coverHTML() + '</div>';
    main.innerHTML = h;
    fill(main);
  }
  // Ce que couvre l'archive : les dossiers de discussions trouvés, et ce qui n'est jamais gardé
  function coverHTML() {
    const A = st.agg, by = A.boxes, imps = st.acc.imports || [];
    const L = Object.keys(T.BOX_FR).filter(b => by[b]).map(b => U.K.coverRow(esc(T.BOX_FR[b]), $t`${pl(by[b][0], 'discussion', 'discussions')}, dernier message le ${fdm(by[b][1])}`));
    return U.K.cover('ms-couverture', $t`Miroir additionne les exports sans doublon (${pl(imps.length, 'import', 'imports')} jusqu'ici)${A.tot.dup ? ` ${$t`; ${pl(A.tot.dup, 'message rangé en double par Meta n\'est compté', 'messages rangés en double par Meta ne sont comptés')} qu'une fois`}` : ''}. Une personne présente dans plusieurs dossiers n'a qu'une fiche.`, L, $t`Jamais gardés : photos, vidéos et vocaux, positions partagées, paiements, liens d'invitation des groupes.`);
  }

  /* ---------- Proches ---------- */
  const TABS = LG.keep(() => [['people', $t('Personnes')], ['groups', $t('Groupes')], ['quiet', $t('Perdus de vue')], ['side', $t('Demandes')]]);
  function people() {
    const A = st.agg, cnt = { people: A.people.length, groups: A.groups.length, quiet: A.quiet.length, side: A.side.length };
    if (!cnt[st.tab]) st.tab = 'people';
    const lede = { people: $t('Tes discussions à deux, de la plus fournie à la plus calme. En violet ce qui vient de toi, en vert ce qui vient de l\'autre.'), groups: $t('Tes discussions de groupe.'),
      quiet: $t('Au moins 50 messages échangés, puis plus rien pendant l\'année qui précède la fin de l\'archive.'), side: $t('Demandes de messages et discussions filtrées auxquelles tu n\'as pas répondu : à part, et jamais comptées parmi tes proches.') }[st.tab];
    main.innerHTML = `<div class="view tt meta"><h1 class="ttl">${$t`Proches`}</h1><p class="lede">${esc(lede)}</p>
      <div class="chips" role="tablist">${TABS.filter(([k]) => cnt[k] || k === 'people').map(([k, l]) => `<button class="chip${st.tab === k ? ' on' : ''}" data-mstab="${k}" role="tab" aria-selected="${st.tab === k}">${l} <b>${n(cnt[k])}</b></button>`).join('')}</div>
      <label class="search">${ICON.search}<input type="search" id="msq" placeholder="${$t`Filtrer par nom`}" autocomplete="off" autocapitalize="off" spellcheck="false" value="${esc(st.q || '')}"></label><div class="lbox" id="mslist"></div></div>`;
    drawList();
  }
  function drawList() {
    const box = $('#mslist');
    if (!box) return;
    const A = st.agg, q = E.normText(st.q || '').trim(), L = A[st.tab].filter(id => A.P[id]).map((id, i) => [id, i + 1]).filter(([id]) => !q || E.normText(A.P[id].name).includes(q));
    const sub = { people: p => `${$t`${pl(p.n, 'message', 'messages')} · dernier le ${fdm(p.last)}`}${more(p)}`, groups: p => `${$t`${pl(p.n, 'message', 'messages')}, dont ${n(p.me)} de toi${p.who && p.who[0] ? ` · ${$t`le plus bavard : ${P(p.who[0][0])}`}` : ''} · dernier le ${fdm(p.last)}`}${more(p)}`,
      quiet: p => $t`${pl(p.n, 'message', 'messages')} · dernier le ${fdm(p.last)}`, side: p => $t`${pl(p.n, 'message reçu', 'messages reçus')} · ${esc(T.BOX_FR[p.box[0]] || '')} · le ${fdm(p.last)}` }[st.tab];
    box.innerHTML = `<div class="plist${st.tab === 'people' ? ' ranks' : ''}">${moreList(L.map(([id, rank]) => row(id, sub(A.P[id]), '', st.tab === 'people' ? rank : 0)), 25) || `<p class="empty">${$t`Personne ici.`}</p>`}</div>`;
    fill(box);
  }
  const TL = { first: () => $t('Premier message dans tes exports'), last: () => $t('Dernier message'), year: x => $t`Votre année la plus bavarde : ${pl(x[2], 'message', 'messages')}`, day: x => $t`Journée record : ${pl(x[2], 'message', 'messages')}`, streak: x => $t`Début de votre plus longue série : ${pl(x[2], 'jour', 'jours')} de suite`,
    hush: x => $t`Début de votre plus long silence : ${ago(x[2])}`, back: x => $t`Silence rompu par ${x[2] ? $t('toi') : $t('l\'autre')}`, long: (x, g) => { const k = pl(x[2], 'caractère', 'caractères'); return x[3] ? $t`Ton plus long message : ${k}` : g ? $t`Le plus long message : ${k}` : $t`Son plus long message : ${k}`; } };
  const chronoHTML = p => `<h3 class="sec">${$t`Chronologie`}</h3><ul class="tl">${T.chrono(p).reverse().map(x => `<li><span class="when">${x[1] === 'year' ? esc(x[3]) : fdm(x[0])}</span><span class="what">${esc(TL[x[1]](x, p.g))}</span></li>`).join('')}</ul>`;
  // Même nom sur Facebook : une piste, jamais un lien fait tout seul
  const fbTwin = p => { const o = S.P.facebook, q = !p.g && !p.gone && o && o.agg && o.agg.P && o.agg.P['n:' + p.name]; return q ? q : null; };
  function personSheet(id) {
    const p = st.agg.P[id];
    if (!p) return toast($t('Discussion introuvable dans tes exports.'));
    const D = p.deep || {}, A = st.agg, sh = sheet(p.g ? $t('Groupe') : $t('Fiche')), k = p.k, tw = fbTwin(p);
    sh.el.classList.add('pii-title', 'tt-fiche');
    let h = `<div class="ent-head">${p.g ? `<span class="pav">${IC.ppl}</span>` : avatar(p.name, true)}<div><div class="n pii">${esc(U.K.own(p.name))}</div><div class="u">${Object.keys(T.BOX_FR).filter(b => p.box.includes(b)).map(b => esc(T.BOX_FR[b])).join(' · ')}${more(p)}</div></div></div>
      <div class="kv">${kvn(p.n, 'message', 'messages')}${D.days ? kvn(D.days, 'jour d\'échange', 'jours d\'échange') : ''}${p.g ? kvn(p.size, 'participant', 'participants') : D.streak ? kvn(D.streak.n, 'jour de suite au mieux', 'jours de suite au mieux') : ''}</div>`;
    if (p.homo) h += `<p class="faint">${$t`Plusieurs de tes contacts portent ce nom : chacun garde sa propre fiche.`}</p>`;
    if (A.meKnown) h += `<h3 class="sec">${$t`Qui envoie quoi`}</h3><div class="bal">${Object.keys(FMT).filter(x => k[x]).map(x => balrow(FMT[x], k[x][0], k[x][1])).join('')}</div><p class="faint">${$t`Violet : toi ; vert : ${p.g ? $t('les autres') : P(p.name)}.`}</p>`;
    if (p.g && p.who && p.who.length) h += `<h3 class="sec">${$t`Qui parle le plus`}</h3><div class="plist">${moreList((A.meKnown ? [[$t('Toi'), p.me, 1]] : []).concat(p.who).sort((x, y) => y[1] - x[1]).map(w => `<div class="frow"><div class="main"><div class="t">${w[2] ? $t('Toi') : P(w[0])}</div></div><div class="end num">${n(w[1])}</div></div>`), 6)}</div>`;
    if (!p.g && p.deep && !p.self) {
      const L = [];
      if (D.rtMe != null || D.rtThem != null) L.push($t`Délai de réponse médian : toi ${esc(U.fmtDur(D.rtMe))}, l'autre ${esc(U.fmtDur(D.rtThem))}`);
      if (D.relMe + D.relThem) L.push($t`Reprises après 2 jours de silence : ${n(D.relMe)} par toi, ${n(D.relThem)} par l'autre`);
      if (D.silence && D.silence.d >= 2) L.push($t`Plus long silence : ${ago(D.silence.d)}, ${range(D.silence.from, D.silence.to)}`);
      if (D.avgMe && D.avgThem) L.push($t`Longueur moyenne : ${n(D.avgMe)} caractères pour toi, ${n(D.avgThem)} pour l'autre`);
      if (D.laughMe + D.laughThem) L.push($t`Rires écrits : ${n(D.laughMe)} de toi, ${n(D.laughThem)} de l'autre`);
      if (D.night) L.push($t`${pl(D.night, 'message', 'messages')} entre minuit et 5 h`);
      if (L.length) h += `<h3 class="sec">${$t`Votre rythme`}</h3><ul class="g-list">${L.map(x => `<li>${x}</li>`).join('')}</ul>`;
    }
    if (p.calls[0] || p.calls[2]) h += `<h3 class="sec">${$t`Appels`}</h3><p class="faint">${pl(p.calls[0], 'appel', 'appels')}${p.calls[1] ? $t`, ${esc(callDur(p.calls[1]))} au total, le plus long de ${esc(callDur(p.calls[3]))}` : ''}${p.calls[2] ? ` · ${pl(p.calls[2], 'appel manqué', 'appels manqués')}` : ''}.</p>`;
    if (p.emo.length) h += `<h3 class="sec">${$t`Réactions`}</h3><div class="words">${p.emo.map(([e, v]) => `<span class="word">${esc(U.emoShow(e))} <b>${n(v)}</b></span>`).join('')}</div>${A.meKnown ? `<p class="faint">${$t`${n(p.re[0])} de toi, ${n(p.re[1])} sur tes messages.`}</p>` : ''}`;
    if (tw) h += `<h3 class="sec">${$t`Sur Facebook`}</h3><p class="faint">${$t`Un contact porte le même nom : ${[tw.r ? pl(tw.r, 'réaction', 'réactions') : '', tw.c ? pl(tw.c, 'commentaire', 'commentaires') : '', tw.fr ? $t`ami depuis le ${fdm(tw.fr)}` : ''].filter(Boolean).join(', ') || $t('présent dans tes listes')}.`}</p><div class="actions"><button class="btn sm" data-msfb="${esc(tw.id)}">${$t`Voir sa fiche Facebook`}</button></div>`;
    h += chronoHTML(p) + `<h3 class="sec">${$t`Mois par mois`}</h3><div class="chart" id="ms-pm"></div><h3 class="sec">${$t`À quelle heure`}</h3>${hoursHTML(p.hours, $t('des messages'))}
      <div class="actions"><button class="btn sm pri" data-msconv="${esc(id)}">${$t`Ouvrir la discussion`}</button></div>`;
    sh.body.innerHTML = h;
    fill(sh.body);
    drawBars($('#ms-pm', sh.body), sum2(p.months), $t('messages'));
  }
  const KTXT = LG.keep(() => ({ photo: $t('photo'), video: $t('vidéo'), audio: $t('message vocal'), sticker: $t('autocollant'), gif: 'GIF', fichier: $t('fichier'), lieu: $t('position partagée (jamais gardée)'), argent: $t('paiement (jamais lu)'), retire: $t('message retiré'), autre: $t('élément') }));
  function rowOf(r, group, me) {
    const hm = HM.format(new Date(r.tm)), mine = me.has(r.f), x = r.x ? `<span class="pii">${esc(r.x)}</span>` : '';
    if (r.k === 'systeme') return `<div class="msg sys">${x || $t('évènement')} · ${hm}</div>`;
    const body = r.k === 'texte' ? x : r.k === 'appel' ? `<i class="faint">📞 ${r.v ? $t('appel manqué') : (r.d > 0 ? $t`appel, ${esc(callDur(r.d))}` : $t('appel'))}</i>` : r.k === 'partage' ? `<i class="faint">${$t`🔗 lien${r.l ? ' · ' + esc(r.l) : ''}`}</i>${x ? ' ' + x : ''}` : `<i class="faint">${KTXT[r.k] || KTXT.autre}</i>${x ? ' ' + x : ''}`;
    const re = (Array.isArray(r.r) ? r.r : []).filter(q => Array.isArray(q)).map(q => String(q[0])).join('');
    return `<div class="msg${mine ? ' me' : ''}"><small>${!mine && group ? `<span class="pii">${esc(r.f)}</span> · ` : ''}${hm}</small>${body}${re ? `<span class="react">${esc(re)}</span>` : ''}</div>`;
  }
  async function convSheet(id, focus) {
    const p = st.agg.P[id];
    if (!p) return toast($t('Discussion introuvable dans tes exports.'));
    const sh = sheet(p.g ? $t`Groupe ${U.K.own(p.name)}` : U.K.own(p.name));
    sh.el.classList.add('pii-title');
    sh.body.innerHTML = `<p class="hint">${$t`Lecture de la discussion…`}</p>`;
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
      <p class="faint">${all.length ? `${$t`${cap(range(all[0].tm, all[all.length - 1].tm))}, dans l'ordre du temps.`} ` : ''}${$t`Photos, vidéos et vocaux restent dans l'archive ; un lien ne garde que son site.`}</p>
      <div class="actions"><button class="btn sm" data-msp="${esc(id)}">${p.g ? $t('Fiche du groupe') : $t`Fiche de ${P(p.name)}`}</button></div>
      <div class="reader"><button class="btn sm full" data-msolder>${$t`Plus anciens`}</button><div class="msgs">${draw()}</div></div>`;
    const older = $('[data-msolder]', sh.body), box = $('.msgs', sh.body);
    older.classList.toggle('hidden', shown >= all.length);
    older.addEventListener('click', () => { const h0 = box.scrollHeight; shown = Math.min(all.length, shown + 200); box.innerHTML = draw(); older.classList.toggle('hidden', shown >= all.length); sh.body.scrollTop += box.scrollHeight - h0; });
    const f = $('.focus', box);
    setTimeout(() => { if (f) f.scrollIntoView({ block: 'center' }); else sh.body.scrollTop = sh.body.scrollHeight; }, 350);
  }

  /* ---------- Rythmes ---------- */
  function rhythm() {
    const A = st.agg, C = A.clock, wd = new Array(7).fill(0);
    if (!A.n) { main.innerHTML = `<div class="view tt meta"><h1 class="ttl">${$t`Rythmes`}</h1><p class="empty">${$t`Aucun message daté dans tes exports.`}</p></div>`; return; }
    C.heat.forEach((v, i) => { wd[Math.floor(i / 24)] += v; });
    const rt = A.people.map(id => A.P[id]).filter(p => p.deep && p.deep.nRtMe >= 5 && p.deep.nRtThem >= 5).slice(0, 30);
    let h = `<div class="view tt meta"><h1 class="ttl">${$t`Rythmes`}</h1><p class="lede">${$t`Quand tu écris, quand ça s'accélère, et quand plus personne n'écrit.`}</p>
      <div class="card" id="ms-mois"><h2>${$t`Mois par mois`}</h2><p class="faint">${pl(A.n, 'message', 'messages')} ${range(A.first, A.last)}.</p><div class="chart" id="ms-m"></div>
        ${C.bestDay ? `<p class="faint">${$t`Journée record : le ${esc(dayTitle(C.bestDay.dk))}, ${pl(C.bestDay.n, 'message', 'messages')}${C.bestDay.id ? $t`, surtout avec ${P(nm(C.bestDay.id))}` : ''}.`}</p>${U.quipP(E.quip('rafale', { n: C.bestDay.n, quoi: $t('messages') }))}` : ''}</div>
      <div class="card" id="ms-horloge"><h2>${$t`À quelle heure`}</h2><p class="faint">${$t`${A.meKnown ? $t('Tes messages envoyés') : $t('Tous les messages')}, heure du téléphone.`}${C.bestNight ? ` ${$t`Nuit record : le ${esc(dayTitle(C.bestNight.dk))} (${pl(C.bestNight.n, 'message', 'messages')} entre minuit et 5 h).`}` : ''}</p>${hoursHTML(C.hours, A.meKnown ? $t('de tes messages') : $t('des messages'))}
        <h3 class="sec">${$t`Jours de la semaine`}</h3>${hbars(U.DAYS.map((d, i) => [d, wd[i]]))}<h3 class="sec">${$t`Jour × heure`}</h3>${heatHTML(C.heat, 'msheat', $t('messages'))}</div>`;
    if (A.silences.length) h += `<div class="card" id="ms-silences"><h2>${$t`Les plus longs silences`}</h2><p class="faint">${$t`Entre deux messages d'une même discussion à deux. Une conversation passée au chiffrement, ou poursuivie ailleurs, peut ressembler à un silence.`}</p><div class="plist">${moreList(A.silences.map(id => { const s = A.P[id].deep.silence; return row(id, $t`${range(s.from, s.to)} · rompu par ${s.me ? $t('toi') : $t('l\'autre')}`, esc(ago(s.d))); }), 6)}</div></div>`;
    if (rt.length) h += `<div class="card" id="ms-delais"><h2>${$t`Délais de réponse`}</h2><p class="faint">${$t`Médiane dans tes discussions les plus fournies, hors silences de plus de 2 jours.`}</p><div class="plist">${moreList(rt.map(p => row(p.id, $t`toi : ${esc(U.fmtDur(p.deep.rtMe))} · l'autre : ${esc(U.fmtDur(p.deep.rtThem))}`)), 6)}</div></div>`;
    main.innerHTML = h + '</div>';
    fill(main);
    placeHourLabels(main);
    drawBars($('#ms-m'), sum2(C.months), $t('messages'));
  }

  /* ---------- Échanges : formats, appels, réactions, mots ---------- */
  function talk() {
    const A = st.agg, C = A.calls, R = A.react, t = A.tot.k;
    let h = `<div class="view tt meta"><h1 class="ttl">${$t`Échanges`}</h1><p class="lede">${$t`Ce que tu envoies et ce que tu reçois : écrits, vocaux, appels, réactions.`}</p>`;
    if (A.n) h += `<div class="card" id="ms-formats"><h2>${$t`Formats`}</h2>${hbars(Object.keys(FMT).filter(k => t[k]).map(k => [FMT[k], t[k][0] + t[k][1]]).sort((x, y) => y[1] - x[1]))}${A.meKnown && t.audio ? `<div class="bal">${balrow($t('Vocaux'), t.audio[0], t.audio[1])}</div><p class="faint">${$t`Violet : toi ; vert : les autres.`}</p>` : ''}</div>`;
    if (C.n + C.missed) h += `<div class="card" id="ms-appels"><h2>${$t`Appels`}</h2><div class="kv">${kvn(C.n, 'appel', 'appels')}${C.dur ? `<div><b>${esc(callDur(C.dur))}</b><span>${$t`au total`}</span></div>` : ''}${kvn(C.missed, 'appel manqué', 'appels manqués')}</div>
        ${C.longest ? `<p class="faint">${$t`Le plus long : ${esc(callDur(C.longest.d))}, le ${fdm(C.longest.tm)}, avec ${P(nm(C.longest.id))}.`}</p>` : ''}<div class="plist">${moreList(C.top.map(id => { const c = A.P[id].calls; return row(id, `${pl(c[0], 'appel', 'appels')}${c[2] ? `, ${pl(c[2], 'manqué', 'manqués')}` : ''}`, c[1] ? esc(callDur(c[1])) : ''); }), 6)}</div></div>`;
    if (R.given + R.got + R.emoTh.length) h += `<div class="card" id="ms-reactions"><h2>${$t`Réactions`}</h2><div class="kv">${A.meKnown ? kvn(R.given, 'réaction donnée', 'réactions données') + kvn(R.got, 'réaction reçue', 'réactions reçues') : ''}</div>
        ${R.emoMe.length ? `<h3 class="sec">${$t`Les tiennes`}</h3><div class="words">${R.emoMe.map(([e, v]) => `<span class="word">${esc(U.emoShow(e))} <b>${n(v)}</b></span>`).join('')}</div>` : ''}${R.emoTh.length ? `<h3 class="sec">${$t`Celles des autres`}</h3><div class="words">${R.emoTh.map(([e, v]) => `<span class="word">${esc(U.emoShow(e))} <b>${n(v)}</b></span>`).join('')}</div>` : ''}
        ${R.top.length ? `<h3 class="sec">${$t`Avec qui`}</h3><div class="plist">${moreList(R.top.map(id => { const r = A.P[id].re; return row(id, $t`${n(r[0])} de toi, ${n(r[1])} sur tes messages`, n(r[0] + r[1])); }), 6)}</div>` : ''}</div>`;
    if (A.words.length) h += `<div class="card" id="ms-mots"><h2>${A.meKnown ? $t('Tes mots') : $t('Les mots')}</h2><p class="faint">${$t`Hors mots courants. Touche un mot pour le chercher.`}</p><div class="words">${A.words.slice(0, 30).map(([w, v]) => `<button class="word pii" data-mssearch="${esc(w)}">${esc(w)} <b>${n(v)}</b></button>`).join('')}</div>${A.emojis.length ? `<h3 class="sec">${$t`Émojis`}</h3><div class="words">${A.emojis.map(([e, v]) => `<span class="word">${esc(U.emoShow(e))} <b>${n(v)}</b></span>`).join('')}</div>` : ''}</div>`;
    main.innerHTML = h + (A.n ? '' : `<p class="empty">${$t`Aucun message dans tes exports.`}</p>`) + '</div>';
    fill(main);
  }
  const SECT = { appels: 'talk', reactions: 'talk', mots: 'talk', silences: 'rhythm' };
  function jump(sec) { goSlot(SECT[sec] || 'talk', () => { const el = document.getElementById('ms-' + sec); if (el) el.scrollIntoView({ block: 'start' }); }); }

  /* ---------- Recherche globale : messages écrits, personnes et groupes ---------- */
  function openSearch(q0) {
    if (!hasData()) return toast($t("Importe d'abord une archive Messenger."));
    return U.K.search({ p: 'mss', st, title: $t('Rechercher dans Messenger'), ph: $t('Mot d\'un message, personne, groupe'), kinds: [['all', $t('Tout')], ['0', $t('Messages')], ['1', $t('Personnes et groupes')]],
      load: () => T.loadCorpus(S.db), idle: C => $t`${n(C.msgs.length)} messages écrits, ${n(C.people.length)} personnes et groupes.`, draw: found }, q0);
  }
  async function found(G, C, plan) {
    const refs = G(0).map(i => C.msgs[i]).sort((x, y) => y[1] - x[1]);
    const recs = await Promise.all(refs.slice(0, 60).map(m => E.getOne(S.db, 'msm', [T.ACC, m[0], m[1], m[2]])));
    if (!st.idOf) { st.idOf = new Map(); st.idFor = null; }
    if (st.idFor !== st.agg) { st.idFor = st.agg; st.idOf.clear(); for (const [id, p] of Object.entries(st.agg.P)) for (const c of p.cs) st.idOf.set(c, id); }
    let h = '';
    if (G(1).length) h += group($t('Personnes et groupes'), G(1).length, G(1).map(i => C.people[i]).filter(([id]) => st.agg.P[id]).map(([id, name]) => `<button class="frow" data-msp="${esc(id)}"><div class="main"><div class="t pii">${hlText(name, plan)}</div><div class="faint">${st.agg.P[id].g ? $t('groupe') : $t('discussion à deux')} · ${pl(st.agg.P[id].n, 'message', 'messages')}</div></div><div class="end">›</div></button>`));
    if (refs.length) h += group($t('Messages'), refs.length, refs.slice(0, 60).map((m, i) => { const r = recs[i], id = st.idOf.get(m[0]) || '', p = st.agg.P[id]; return r && p ? `<button class="frow cmt" data-msconv="${esc(id)}" data-msfocus="${+m[1] || 0}|${esc(m[2])}|${esc(m[0])}"><div class="main"><div class="t pii">${hlText(r.x || '', plan)}</div><div class="faint">${m[3] ? $t('toi') + ' · ' : ''}${label(p)} · ${fdtm(m[1])}</div></div></button>` : ''; }).filter(Boolean), refs.length > 60 ? $t('Les 60 plus récents ; précise ta recherche pour les autres.') : '');
    return h;
  }

  /* ---------- Réglages et import ---------- */
  // Réglages : ce que déplie la ligne de cette plateforme
  function settingsHTML() {
    if (!st.acc) return '';
    return U.K.imports({ acc: st.acc, a: 'ms', label: 'Messenger', line: i => $t`+${n(+i.added || 0)} messages · ${pl(+i.convs || 0, 'discussion', 'discussions')}` });
  }
  function resultHTML(r) {
    const L = [$t`Messages : ${pl(r.added, 'message ajouté', 'messages ajoutés')}${r.known ? `, ${pl(r.known, 'déjà connu', 'déjà connus')}` : ''}, dans ${pl(r.convs, 'discussion', 'discussions')}`];
    const bx = Object.keys(T.BOX_FR).filter(b => r.boxes[b]).map(b => $t`${T.BOX_FR[b]}\u00a0: ${n(r.boxes[b])}`);
    if (bx.length) L.push($t`Dossiers lus : ${bx.join('\u00a0· ')}`);
    if (r.period && r.period[0]) L.push($t`Période de cette archive : ${range(r.period[0], r.period[1])}`);
    if (!r.meKnown) L.push($t('Ton nom n\'a pas pu être distingué : envoyés et reçus ne sont pas séparés'));
    L.push($t('Jamais gardés : photos, vidéos, vocaux, positions partagées, paiements, liens d\'invitation'));
    if (r.media) L.push(`${pl(r.media, 'média ignoré sans être ouvert', 'médias ignorés sans être ouverts')} (${size(r.mediaSize)})`);
    if (r.older) L.push($t('Archive plus ancienne que la dernière importée : rien de remplacé, seuls les messages manquants ont été ajoutés'));
    L.push(...U.badLines(r));
    return `<div class="res">${$t`<b>Messenger</b> · export du ${esc(fdk(r.date))} · ${pl(r.parts, 'fichier', 'fichiers')} (${size(r.size)})`}<br><span class="faint">${L.map(esc).join('<br>')}</span></div>`;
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
    if (g('[data-msrecalc]')) { const r = await U.runTask('aggregate', { accs: [], mods: ['messenger'] }, { phase: 'final' }); toast(r && r.error ? $t`Recalcul impossible : ${$x(r.error)}` : $t('Statistiques Messenger recalculées')); U.render(); return true; }
    if (g('[data-mswipe]')) {
      const ok = await U.dialog({ title: $t('Effacer Messenger ?'), text: $t('Toutes les discussions Messenger sont supprimées de ce téléphone. Facebook, Instagram et les autres plateformes ne bougent pas. Impossible à annuler, sauf avec une sauvegarde.'), buttons: [{ label: $t('Effacer'), value: true, cls: 'danger' }, { label: $t('Annuler'), value: false }] });
      if (!ok) return true;
      const r = await U.runTask('mod', { plat: 'messenger', op: 'wipe' }, { phase: 'final', show: false });
      toast(r && r.error ? $t`Effacement impossible : ${$x(r.error)}` : $t('Messenger effacé'));
      U.go('reglages');
      return true;
    }
    return false;
  }
  main.addEventListener('input', e => { if (e.target.id === 'msq') { st.q = e.target.value; drawList(); } });

  /* ---------- Guide de démarrage ---------- */
  const guide = LG.keep(() => U.metaGuide('Messenger', `<li>${$t`Dans <b>Personnaliser les informations</b>, garde au moins <b>Messages</b>. Laisse le reste coché pour importer aussi Facebook : un seul fichier suffit aux deux.`}</li>`,
    `<p class="faint">${$t`Depuis le chiffrement de bout en bout, les messages les plus récents ne sont plus dans l'export de Facebook. Messenger les propose à part, sur ordinateur seulement et si le stockage sécurisé est activé : messenger.com › Confidentialité et sécurité › Discussions chiffrées de bout en bout › Stockage des messages. Ce ZIP-là s'importe aussi.`}</p>`));

  /* Résumé à partager (cards.js) : des nombres, des dates et des libellés fixes, jamais un nom ni un texte venu de l'archive. tiles : [nombre, au
   * singulier, au pluriel] */
  function resume() {
    const A = st.agg, t = A.tot;
    return { n: A.n, label: word(A.n, 'message échangé', 'messages échangés'), per: range(A.first, A.last), months: T.activity(A).months, hours: A.clock.hours,
      tiles: [[A.meKnown ? t.me : 0, $k('message envoyé'), $k('messages envoyés')], [A.meKnown ? t.th : 0, $k('message reçu'), $k('messages reçus')], [A.people.length, $k('discussion à deux'), $k('discussions à deux')], [A.groups.length, $k('groupe'), $k('groupes')], [A.streak ? A.streak.n : 0, $k('jour de suite, mon record'), $k('jours de suite, mon record')], [A.calls.n, $k('appel'), $k('appels')]] };
  }

  return { id: 'messenger', label: 'Messenger', nav, sens, resume, me: () => st.agg.me || [], get switchLabel() { return $t('Filtre'); }, load, hasData, summary, switchOpts, setFilter, view, click, openSearch, settingsHTML, resultHTML, guide, personSheet, convSheet, cardRows: () => (hasData() ? T.cardRows(st.agg) : []) };
}
messengerUI.VERSION = '5.6.0';
if (typeof self !== 'undefined') (self.MIROIR_UI = self.MIROIR_UI || {}).messenger = messengerUI;
