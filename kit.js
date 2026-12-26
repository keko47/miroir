/* Miroir 5.7.1 — pièces communes aux huit plateformes : carte d'ouverture, tuiles, barres, horloge, « Ce jour-là », anecdotes, recherche.
 * Avant, chaque module en avait sa copie. Une nouvelle plateforme les reçoit toutes par la boîte à outils (U.K).
 * Rien ici ne lit ni n'écrit la base. Tout texte venu d'une archive arrive déjà échappé, ou passe par P() ou esc().
 * Largeurs et hauteurs : des attributs data-w et data-hh, posés en JavaScript (la politique de sécurité interdit les attributs style). */
function miroirKit(U) {
  'use strict';
  const { S, E, $, $$, esc, n, pl, fd, fdt, DAYF, ICON, sheet, toast, applyWidths, moreList, LG, $t } = U;

  /* ---------- Textes et dates ---------- */
  // Noms posés par Miroir quand l'archive n'en donne pas : la base les garde en français, l'écran les dit dans sa langue
  const OWN = new Set(['Sans titre', 'Compte supprimé', 'Groupe sans nom', 'Playlist', 'À regarder plus tard']), own = s => (OWN.has(s) ? $t(s) : s);
  const P = s => `<span class="pii">${esc(own(s))}</span>`;
  const fdm = tm => (tm ? fd(tm / 1000) : $t('date inconnue'));
  const fdtm = tm => (tm ? fdt(tm / 1000) : $t('date inconnue'));
  const fdk = k => (k ? fd(new Date(k + 'T12:00:00').getTime() / 1000) : '—');
  const HM = LG.date({ hour: '2-digit', minute: '2-digit' });
  const DMF = LG.date({ day: 'numeric', month: 'long' });
  const MSF = LG.date({ month: 'short', year: 'numeric' });
  const cap = s => s.replace(/^./, c => c.toUpperCase());
  const dayName = dk => DAYF.format(new Date(dk + 'T12:00:00'));
  const dayTitle = dk => cap(dayName(dk));
  const range = (a, b) => (a ? (fdm(a) === fdm(b) ? $t`le ${fdm(a)}` : $t`du ${fdm(a)} au ${fdm(b)}`) : '');
  const ext = (href, label) => `<a class="ext" href="${esc(href)}" target="_blank" rel="noopener noreferrer">${esc(label)} ↗</a>`;
  // Nombre et son libellé accordé
  const kvn = (v, one, many) => `<div><b>${n(v)}</b><span>${LG.word(v, one, many)}</span></div>`;
  function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

  /* ---------- Mise en place après l'écriture du HTML ---------- */
  const applyHeights = root => { $$('[data-hh]', root).forEach(e => { e.style.height = Math.max(0, Math.min(100, +e.dataset.hh)) + '%'; }); };
  // Une fiche ou des résultats de recherche : chaque titre de section et ce qui le suit deviennent une carte
  function box(root) {
    let cur = null;
    for (const e of [...root.children]) {
      if (e.matches('h3.sec')) { cur = document.createElement('section'); cur.className = 'card'; e.before(cur); cur.append(e); }
      else if (e.matches('.card, .reader, .search, .chips, .hint, .empty') || (e.matches('.actions') && !e.nextElementSibling)) cur = null;
      else if (cur) cur.append(e);
    }
  }
  /* Rangées de boutons d'une page. Collée en haut (raccourcis, recherche) : un filet et un fondu, seulement quand du texte passe dessous.
   * Qui défile de côté (onglets internes) : l'onglet choisi est toujours ramené à l'écran quand la page se redessine */
  function rows(scroller) {
    new MutationObserver(() => { for (const on of $$('.chips .on, .seg2 .on', scroller)) { const b = on.parentElement; if (b.scrollWidth > b.clientWidth + 1) { const r = on.getBoundingClientRect(), q = b.getBoundingClientRect(); if (r.right > q.right - 14 || r.left < q.left + 14) b.scrollLeft += r.left - q.left - (q.width - r.width) / 2; } } }).observe(scroller, { childList: true });
    const mark = () => { const b = $('.chips.jump, .tools', scroller); if (b) b.classList.toggle('stuck', scroller.scrollTop > 4 && b.getBoundingClientRect().top <= scroller.getBoundingClientRect().top + 1); };
    scroller.addEventListener('scroll', mark, { passive: true });
  }
  // Classements : les trois premiers se détachent, d'après leur rang et non leur place (une recherche peut n'en montrer qu'un)
  const podium = root => { $$('.rk .rkn', root).forEach(e => { const r = +e.textContent; if (r >= 1 && r <= 3) e.closest('.rk').classList.add('r' + r); }); };
  const fill = root => { applyWidths(root); applyHeights(root); podium(root); if (root.classList.contains('body')) box(root); };

  /* ---------- Accueils ---------- */
  // Mini-graphique de la carte d'ouverture : les 24 derniers mois de l'archive, ou les heures quand elle couvre moins de quatre mois
  function spark(months, hours) {
    const ks = Object.keys(months || {}).filter(k => months[k] > 0).sort();
    if (ks.length < 4) return hours && hours.some(Boolean) ? clock(hours) : '';
    const [y, m] = ks[ks.length - 1].split('-').map(Number), L = [], lab = k => MSF.format(new Date(k + '-15T12:00:00'));
    for (let i = 23; i >= 0; i--) { const d = new Date(y, m - 1 - i, 15); L.push(d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0')); }
    while (L.length > 12 && L[0] < ks[0]) L.shift();
    const max = Math.max(...L.map(k => months[k] || 0)), a = lab(L[0]), b = lab(L[L.length - 1]);
    return `<div class="spark" role="img" aria-label="${$t`Mois par mois, de ${esc(a)} à ${esc(b)}`}">${L.map(k => `<i data-hh="${(100 * (months[k] || 0)) / max}"></i>`).join('')}</div><div class="hours-ax"><span>${esc(a)}</span><span>${esc(b)}</span></div>`;
  }
  /* Carte d'ouverture, puis le rappel de sauvegarde. Un seul constat par accueil, dans la carte.
   * o : plat, badge, who (compte), n (grand chiffre), sub (ce qu'il compte), per (période), note, months, hours (mini-graphique), quips.
   * who, sub, per et note sont du HTML déjà échappé */
  function hero(o) {
    const big = o.n == null ? '' : U.bigNum(o.n), q = o.quips ? U.homeQuip(o.quips) : ''; // le constat regarde le grand chiffre : d'abord lui
    return `<section class="hero"><div class="who"><span class="badge acc">${U.PLAT_ICON[o.plat]}${esc(o.badge)}</span>${o.who || ''}</div>${big}
      ${o.sub ? `<div class="sub">${o.sub}${o.per ? ` <span class="per">${o.per}</span>` : ''}</div>` : ''}${o.note ? `<p class="faint tt-honest">${o.note}</p>` : ''}${spark(o.months, o.hours)}${q}</section>${U.backupReminder()}`;
  }
  // Une tuile : attribut de son lien, libellé, valeur, précision ; o.w : la large si leur nombre est impair, o.vt : un nom, pas un nombre, o.bar : une barre sous le chiffre
  const tile = (attr, l, v, d, o = {}) => ({ w: !!o.w, html: cls => `<button class="tile${cls}" ${attr}><span class="l">${l}</span><span class="v${o.vt ? ' vt' : ''}">${v}</span>${o.bar || ''}<span class="d">${d}</span></button>` });
  // La grille ne laisse ni trou ni tuile de côté : la large prend deux colonnes, et sur un écran large (quatre colonnes) la fin de la grille s'étire
  function tiles(list) {
    const L = list.filter(Boolean), odd = L.length % 2;
    if (!L.length) return '';
    let wi = odd ? L.findIndex(t => t.w) : -1;
    if (odd && wi < 0) wi = L.length - 1;
    const short = (L.length + odd) % 4 === 2, step = short ? 4 : 2, to = wi - (wi % step); // début de ligne le plus proche, sinon un vide avant elle
    if (wi > to) { L.splice(to, 0, L.splice(wi, 1)[0]); wi = to; }
    return `<div class="row2">${L.map((t, i) => t.html(i === wi ? (short ? ' w x4' : ' w') : short && !odd && i >= L.length - 2 ? ' x2' : '')).join('')}</div>`;
  }
  // Ce que couvre l'archive : replié, c'est une note de bas de page
  const cover = (id, intro, rows, foot) => `<details class="card dl" id="${id}"><summary><h2>${$t`Ce que couvre ton archive`}</h2><span class="faint">${$t`La période exacte de chaque liste`}</span></summary><p class="faint">${intro}</p><div class="plist">${rows.join('') || `<p class="faint">${$t`Aucune liste datée.`}</p>`}</div>${foot ? `<p class="faint">${foot}</p>` : ''}</details>`;
  const coverRow = (t, d) => `<div class="frow"><div class="main"><div class="t">${t}</div><div class="faint">${d}</div></div></div>`;

  /* ---------- Barres et horloge ---------- */
  // Une explication de méthode : repliée sous ce qu'elle explique, le chiffre passe d'abord
  const why = (title, html) => `<details class="fold why"><summary>${title}</summary><p class="faint">${U.nbspFr(html)}</p></details>`;
  // Barre partagée : violet ce qui vient de toi, vert ce qui vient de l'autre
  const split = (a, b, lab) => { const t = Math.max(1, a + b); return `<span class="split" role="img" aria-label="${lab || $t`${n(a)} de toi, ${n(b)} de l'autre`}"><i class="me" data-w="${(100 * a) / t}"></i><i class="th" data-w="${(100 * b) / t}"></i></span>`; };
  const balrow = (l, a, b) => `<div class="balrow"><span class="l">${l}</span>${split(a, b)}<span class="v num">${n(a)} / ${n(b)}</span></div>`;
  // Barres horizontales : [libellé, valeur, 'mu' pour la 2e série, vrai si le libellé est à flouter]. La plus longue est en gras. fmt : la valeur en clair (une durée)
  function hbars(entries, fmt) {
    const max = Math.max(1, ...entries.map(e => e[1])), top = entries.length > 2 ? entries.findIndex(e => e[1] === max) : -1, duo = entries.some(e => e[2]);
    return `<div class="hbars${duo ? ' duo' : ''}">${entries.map(([l, v, cls, pii], i) => `<div class="hb${i === top ? ' mx' : ''}"><span class="hl${pii ? ' pii' : ''}">${esc(l)}</span><span class="ht"><i${cls ? ` class="${esc(cls)}"` : ''} data-w="${(100 * v) / max}"></i></span><span class="hv num">${fmt ? esc(fmt(v)) : n(v)}</span></div>`).join('')}</div>`;
  }
  // 24 colonnes, l'heure de pointe nommée au-dessus de la sienne ; owl : remarque quand la nuit pèse au moins 15 %
  const hh = h => (LG.fr() ? h + ' h' : LG.hr(h));
  function clock(hours) {
    const max = Math.max(1, ...hours), bi = hours.some(Boolean) ? hours.indexOf(Math.max(...hours)) : -1;
    return `<div class="hours" role="img" aria-label="${$t`Répartition sur 24 heures`}">${hours.map((v, h) => `<span class="hc${h < 6 || h >= 22 ? ' nt' : ''}${h === bi ? ` pk" data-pk="${hh(h)}` : ''}" title="${$t`${hh(h)} : ${v}`}"><i data-hh="${(100 * v) / max}"></i></span>`).join('')}</div>
      <div class="hours-ax">${[0, 6, 12, 18, 23].map(h => `<span>${hh(h)}</span>`).join('')}</div>`;
  }
  function hoursHTML(hours, unit, owl) {
    const tot = hours.reduce((a, b) => a + b, 0), bi = hours.indexOf(Math.max(...hours)), night = tot ? Math.round((100 * hours.slice(0, 5).reduce((a, b) => a + b, 0)) / tot) : 0;
    return clock(hours) + (tot ? `<p class="faint">${$t`Pic vers ${bi}\u00a0h. ${night}\u00a0% ${unit ? esc(unit) + ' ' : ''}entre minuit et 5\u00a0h${owl && night >= 15 ? $t('\u00a0: un vrai oiseau de nuit') : ''}.`}</p>` : '');
  }

  /* ---------- Réglages ---------- */
  // Ce que déplie la ligne d'une plateforme : ses imports, puis recalculer et effacer. a : préfixe de ses boutons ; line(i) : le détail d'un import
  const importRows = (acc, line) => (acc.imports || []).slice().reverse().map(i => `<div class="snap"><div class="main"><div>${esc(fdk(i.date))}${i.older ? ` <span class="badge">${$t`Plus ancien`}</span>` : ''}</div><div class="faint">${pl((i.parts || []).length, 'fichier', 'fichiers')} · ${U.size(+i.size || 0)} · ${line(i)}</div></div></div>`).join('');
  const upkeep = (a, label) => `<div class="actions"><button class="btn sm" data-${a}recalc>${$t`Recalculer les statistiques`}</button><button class="btn sm danger" data-${a}wipe>${$t`Effacer ${esc(label)}`}</button></div>`;
  const imports = o => `<p class="faint">${o.acc.user ? `<span class="pii">@${esc(o.acc.user)}</span> · ` : o.who ? P(o.acc.name) + ' · ' : ''}${pl((o.acc.imports || []).length, 'import', 'imports')}</p>${importRows(o.acc, o.line)}
      ${upkeep(o.a, o.label)}`;

  /* ---------- « Ce jour-là » : la même date, les années précédentes ----------
   * o : off (décalage en jours), items, attr (attribut des flèches), intro, rows(lignes d'une année) */
  function otdHTML(o) {
    const t = new Date(), day = new Date(t.getFullYear(), t.getMonth(), t.getDate() + o.off, 12), G = E.onThisDay(o.items, day), lab = DMF.format(day);
    let nk = 0;
    if (!G.length) {
      // Prochaine date qui a quelque chose à dire
      const first = new Map();
      for (const it of o.items) { const d = new Date(it.ts * 1000), k = d.getMonth() + '-' + d.getDate(), y = d.getFullYear(); if (!first.has(k) || y < first.get(k)) first.set(k, y); }
      for (let k = 1; k <= 366 && !nk; k++) { const d = new Date(day.getFullYear(), day.getMonth(), day.getDate() + k, 12), y = first.get(d.getMonth() + '-' + d.getDate()); if (y !== undefined && y < d.getFullYear()) nk = k; }
    }
    const nav = `<div class="daynav"><button class="icon-btn" ${o.attr}="-1" aria-label="${$t`Jour précédent`}">‹</button><b>${$t`Le ${esc(lab)}`}</b><button class="icon-btn" ${o.attr}="1" aria-label="${$t`Jour suivant`}">›</button></div>`;
    const body = G.length ? G.map(g => `<div class="otd-y"><div class="oy">${g.year}<span>${$t`il y a ${g.ago > 1 ? n(g.ago) + $t(' ans') : $t('un an')}`}</span></div><div class="plist">${o.rows(g.list)}</div></div>`).join('')
      : `<p class="faint otd-empty">${$t`Rien ${o.dated ? $t('de daté ') : ''}un ${esc(lab)}, les années précédentes. Journée calme, ou absente de l'archive.`}</p>${nk ? `<button class="btn sm" ${o.attr}="${nk}">${$t`Aller au ${esc(DMF.format(new Date(day.getFullYear(), day.getMonth(), day.getDate() + nk, 12)))}`}</button>` : ''}`;
    return `<h2>${$t`Ce jour-là`}</h2><p class="faint">${o.intro}</p>${nav}${o.off ? `<button class="btn sm" ${o.attr}="0">${$t`Revenir à aujourd'hui`}</button>` : ''}${body}`;
  }

  /* ---------- Anecdotes : le petit miroir et sa bulle ----------
   * A : { facts, order, pos } ; o : none (sans anecdote), src (attribut du lien, valeur = genre), txt (libellés), share, next (attributs) */
  const factOf = A => A && A.facts[A.order[A.pos]];
  function factHTML(A, o) {
    const f = factOf(A);
    if (!f) return `${U.mascot('pensif')}<div class="bubble"><p class="fact">${o.none}</p></div>`;
    const sk = f.src && Object.keys(f.src)[0]; // un nom à flouter est cherché avec les espaces insécables que la phrase vient de recevoir (« Dune : … »)
    return `${U.mascot(f.mood)}<div class="bubble" data-fact="${esc(f.id)}"><p class="fact">${U.markHide(U.nbspFr(f.text), (f.hide || []).map(U.nbspFr))}</p>${sk ? `<button class="fact-src" ${o.src}="${esc(sk)}">${o.txt[sk] || $t('Voir')} ›</button>` : ''}</div>
      <div class="anec-nav"><span class="faint num">${$t`${n(A.pos + 1)} sur ${n(A.facts.length)}`}</span><span class="anec-btns"><button class="btn" ${o.share}>${ICON.share}${$t`Partager`}</button>${A.facts.length > 1 ? `<button class="btn pri" ${o.next}>${$t`Une autre`}</button>` : ''}</span></div>`;
  }
  function nextFact(A, o) {
    const sec = $('#anec .anec');
    if (!A || !sec || !A.facts.length) return;
    A.pos = (A.pos + 1) % A.facts.length;
    if (!A.pos && A.facts.length > 4 && U.tour) U.tour(); // toutes vues, la première revient
    sec.innerHTML = factHTML(A, o);
    const m = $('.mascot', sec), b = $('.bubble', sec);
    if (m) m.classList.add('pop');
    if (b) b.classList.add('in');
  }

  /* ---------- Recherche d'une plateforme ----------
   * Même moteur que les messages d'Instagram : mot entier, sans accents ni majuscules ; « Contient » et « Orthographe approchante » en option.
   * o : p (préfixe des identifiants), st (état du module), title, ph (texte du champ), kinds, load(), idle(corpus), draw(groupes, corpus, plan) */
  function hlText(x, plan) {
    const ranges = plan ? E.hlRanges(x, plan).sort((a, b) => a[0] - b[0]) : [];
    let out = '', p = 0;
    for (const [a, b] of ranges) { if (a < p) continue; out += esc(x.slice(p, a)) + '<mark>' + esc(x.slice(a, b)) + '</mark>'; p = b; }
    return out + esc(x.slice(p));
  }
  const group = (title, k, rows, note) => `<h3 class="sec">${title} <span class="faint">${n(k)}</span></h3><div class="plist">${moreList(rows, 10)}</div>${note ? `<p class="faint">${note}</p>` : ''}`;
  // Publicité dans la recherche (5.6) : un centre d'intérêt ou un type d'événement se trouve par le mot de l'archive ou par sa traduction.
  // o.pubs() rend [[libellé brut, 'sujet' ou 'evenement', nombre]]
  const noteLX = L => { const t = U.LX ? U.LX.note(L) : ''; return t ? `<p class="faint note-lx">${esc(t)}</p>` : ''; };
  function pubs(L, q, contient, cls) {
    const LX = U.LX, R = LX && q.trim() ? ['sujet', 'evenement'].flatMap(k => LX.trouve(L.filter(x => x[1] === k).map(x => x[0]), q, E.normText, contient, LX[k]).map(t => [t, k, (L.find(x => x[0] === t && x[1] === k) || [])[2]])) : [];
    return { n: R.length, html: R.length ? group($t('Publicité'), R.length, R.map(([t, k, v]) => { const dit = LX[k](t); return `<div class="frow"><div class="main"><div class="t${cls && k === 'sujet' ? ' ' + cls : ''}">${esc(dit)}</div><div class="faint">${k === 'sujet' ? $t('centre d\'intérêt attribué') : $t('type d\'événement reçu')}${dit !== t ? ` · ${$t`dans l'archive : ${esc(t)}`}` : ''}</div></div>${v ? `<div class="end num">${n(v)}</div>` : ''}</div>`; })) : '' };
  }
  async function search(o, q0) {
    const { p, st } = o, sh = sheet(o.title), has = () => S.ui.smode === 'contains';
    sh.body.innerHTML = `<label class="search">${ICON.search}<input type="search" id="${p}q" placeholder="${esc(o.ph)}" autocomplete="off" autocapitalize="off" spellcheck="false"></label>
      <div class="chips small">${o.kinds.map(([k, l]) => `<button class="chip${st.kind === k ? ' on' : ''}" data-${p}kind="${k}">${l}</button>`).join('')}</div>
      <div class="chips small sopts"><button class="chip${has() ? '' : ' on'}" data-${p}mode="word">${$t`Mot entier`}</button><button class="chip${has() ? ' on' : ''}" data-${p}mode="contains">${$t`Contient`}</button><button class="chip${S.ui.fuzzy ? ' on' : ''}" data-${p}fuzzy aria-pressed="${!!S.ui.fuzzy}">${$t`Orthographe approchante`}</button></div>
      <div id="${p}res"><p class="hint">${$t`Lecture du texte…`}</p></div>`;
    if (!st.corpus) st.corpus = await o.load();
    const inp = $(`#${p}q`, sh.body);
    let seq = 0, tm = 0;
    const run = async () => {
      const box0 = $(`#${p}res`, sh.body), C = st.corpus, q = inp.value, my = ++seq;
      if (!box0) return;
      if (!C || !C.off) { box0.innerHTML = `<p class="empty">${$t`Rien à chercher pour l'instant.`}</p>`; return; }
      if (!q.trim()) { box0.innerHTML = `<p class="hint">${o.idle(C)}</p>`; return; }
      const t0 = performance.now();
      if (S.ui.fuzzy && !st.vocab) st.vocab = E.buildVocab(C.text);
      const plan = E.searchPlan(q, { mode: has() ? 'contains' : 'word', fuzzy: !!S.ui.fuzzy }, S.ui.fuzzy ? st.vocab : null);
      const R = st.kind === 'pub' ? { hits: [], total: 0 } : E.searchIn(C, plan, st.kind === 'all' ? {} : { ci: +st.kind }), G = [], ad = o.pubs && /^(all|pub)$/.test(st.kind) ? pubs(o.pubs(), q, has(), o.pubCls) : { n: 0, html: '' };
      for (const h of R.hits) (G[C.ci[h.i]] || (G[C.ci[h.i]] = [])).push(C.ref[h.i]);
      const html = (R.total ? await o.draw(k => G[k] || [], C, plan) : '') + ad.html, tot = R.total + ad.n;
      if (my !== seq) return; // une frappe plus récente a pris la suite
      box0.innerHTML = `<p class="faint search-count">${$t`${pl(tot, 'résultat', 'résultats')} · ${Math.round(performance.now() - t0)} ms`}</p>${tot ? html : `<p class="empty">${$t`Aucun résultat. Essaie un mot plus court.`}</p>`}`;
      box(box0);
    };
    inp.addEventListener('input', () => { clearTimeout(tm); tm = setTimeout(run, 200); });
    sh.body.addEventListener('click', async e => {
      const md = e.target.closest(`[data-${p}mode]`), fz = e.target.closest(`[data-${p}fuzzy]`), kd = e.target.closest(`[data-${p}kind]`);
      if (md) { S.ui.smode = md.dataset[p + 'mode'] === 'contains' ? 'contains' : 'word'; $$(`[data-${p}mode]`, sh.body).forEach(z => z.classList.toggle('on', z === md)); }
      else if (fz) { S.ui.fuzzy = !S.ui.fuzzy; fz.classList.toggle('on', S.ui.fuzzy); fz.setAttribute('aria-pressed', String(S.ui.fuzzy)); }
      else if (kd) { st.kind = kd.dataset[p + 'kind']; $$(`[data-${p}kind]`, sh.body).forEach(z => z.classList.toggle('on', z === kd)); }
      else return;
      try { await E.kvSet(S.db, 'ui', S.ui); } catch (_) { /* ignoré */ }
      run();
    });
    if (q0) inp.value = q0;
    run();
    if (!q0) setTimeout(() => inp.focus(), 250);
  }

  return { P, own, fdm, noteLX, pubs, fdtm, fdk, HM, DMF, MSF, cap, dayName, dayTitle, range, ext, kvn, shuffle, applyHeights, box, rows, fill, podium, why, hero, tile, tiles, cover, coverRow, split, balrow, hbars, hoursHTML, spark, importRows, upkeep, imports, otdHTML, factOf, factHTML, nextFact, hlText, group, search, toast };
}
/* Initiales d'un avatar. Un nom : première lettre de son premier mot et de son dernier (« Léa Martin » : LM). Un mot seul, un pseudo : ses deux premiers
 * signes. Toute écriture : une lettre garde son accent, même rangé à part, et une lettre stylisée redevient ordinaire (NFKC). Rien de lisible : « ? » (5.7.1) */
miroirKit.initials = s => {
  const W = String(s).normalize('NFKC').split(/\s+/).map(w => w.match(/[\p{L}\p{N}]\p{M}*/gu) || []).filter(w => w.length), L = W.filter(w => w.some(c => /\p{L}/u.test(c)));
  const two = L.length > 1 ? [L[0][0], L[L.length - 1][0]] : (L[0] || W.flat()).slice(0, 2);
  return two.map(c => (c.toUpperCase().match(/[\p{L}\p{N}]\p{M}*/u) || [c])[0]).join('') || '?';
};
miroirKit.VERSION = '5.7.1';
