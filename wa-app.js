/* Miroir 5.7.0 — module WhatsApp (interface).
 * Créé au lancement par app.js avec la boîte à outils commune (U) et les fonctions du moteur WhatsApp (T).
 * 4 onglets : Accueil, Discussions (groupes, privées, personnes), Rythmes (horloge, délais, relances), Anecdotes ; en haut, la discussion affichée, ou toutes.
 * Règle d'honnêteté : tout vient des discussions que tu as exportées, une par une, et WhatsApp coupe les plus longues. L'accueil le dit.
 * Un nom de discussion, de personne, un message portent la classe pii : le mode discret les floute, chiffres et graphiques restent lisibles. */
function whatsappUI(U, T) {
  'use strict';
  const { S, E, $, $$, esc, n, pl, size, ICON, main, sheet, toast, LG, $t, $x, $k, word } = U;
  const { P, fdm, fdk, range, fill } = U.K; // pièces communes (kit.js)
  const ALL = T.ALL, st = (S.P.whatsapp = { acc: null, convs: [], agg: null, aggs: {}, u: ALL, corpus: null, vocab: null, kind: 'all', an: null, off: 0 });
  const A = () => st.aggs[st.u] || null; // statistiques de ce qui est affiché : une discussion, ou toutes
  const line = paths => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${paths}</svg>`;
  const CHAT_IC = line('<path d="M4 5.5A1.5 1.5 0 0 1 5.5 4h13A1.5 1.5 0 0 1 20 5.5v9a1.5 1.5 0 0 1-1.5 1.5H10l-4.5 4v-4A1.5 1.5 0 0 1 4 14.5z"/><path d="M8 8.5h8M8 11.7h5"/>'), CLOCK_IC = line('<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>');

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

  function view() {
    const g = A();
    if (!hasData()) { main.innerHTML = `<div class="view empty"><p>${$t`Rien à refléter ici pour l'instant : pas encore de discussion WhatsApp.`}</p><p><button class="btn pri" data-act="pick">${ICON.upload}${$t`Importer une discussion`}</button></p></div>`; return; }
    main.innerHTML = `<div class="view wa">${U.K.hero({ plat: 'whatsapp', badge: 'WhatsApp', who: st.u === ALL ? '' : convHTML(st.u), n: g.n, sub: word(g.n, 'message', 'messages'), per: range(g.first, g.last), months: T.activity(g).months, hours: g.hours })}</div>`;
    fill(main);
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
    if (r.period && r.period[0]) say($t`Période de ce fichier : ${range(r.period[0], r.period[1])}`);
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
    if ((x = g('[data-waedit]'))) { await edit(x.dataset.waedit); return true; }
    if ((x = g('[data-wadrop]'))) { await wipe(x.dataset.wadrop); return true; }
    if (g('[data-warecalc]')) { const r = await U.runTask('aggregate', { accs: [], mods: ['whatsapp'] }, { phase: 'final' }); toast(r && r.error ? $t`Recalcul impossible : ${$x(r.error)}` : $t('Statistiques WhatsApp recalculées')); U.render(); return true; }
    if (g('[data-wawipe]')) { await wipe(''); return true; }
    return false;
  }

  /* Résumé à partager (cards.js) : des nombres, des dates et des libellés fixes, jamais un nom, un groupe ni un mot. tiles : [nombre, au singulier, au pluriel] */
  function resume() {
    const g = A();
    return { n: g.n, label: word(g.n, 'message', 'messages'), per: range(g.first, g.last), months: T.activity(g).months, hours: g.hours, tiles: [] };
  }
  const guide = [];

  return { id: 'whatsapp', label: 'WhatsApp', nav, sens, resume, me: () => (st.acc && st.acc.me) || [], get switchLabel() { return $t('Discussion affichée'); }, load, hasData, summary, switchOpts, setFilter, view, click, askWho, settingsHTML, resultHTML, guide, cardRows: () => (hasData() ? T.cardRows(st.agg) : []) };
}
whatsappUI.VERSION = '5.6.0';
if (typeof self !== 'undefined') (self.MIROIR_UI = self.MIROIR_UI || {}).whatsapp = whatsappUI;
