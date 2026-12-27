/* Miroir 5.7.1 — module Discord (interface).
 * Créé au lancement par app.js avec la boîte à outils commune (U) et les fonctions du moteur Discord (T).
 * 4 onglets : Accueil, Salons (privés, groupes, serveurs), Activité (rythme, vocal, jeux, appareils, « Ce que Discord note sur toi »), Anecdotes.
 * Règle d'honnêteté : Discord n'exporte que ce que tu as envoyé. Aucune réponse reçue, donc ni délai, ni part de discussion ; l'accueil et les fiches le disent.
 * Un nom de personne, de salon, de serveur, un message, un jeu portent la classe pii : le mode discret les floute, chiffres et graphiques restent lisibles. */
function discordUI(U, T) {
  'use strict';
  const { S, E, $, esc, n, pl, size, main, toast, LG, $k, word } = U;
  // Le traducteur commun, plus l'espace insécable devant « : ; ? ! » : posée sur les phrases de Miroir, jamais sur les noms qu'elles contiennent
  const glued = new WeakMap(), $t = (s, ...v) => { if (!LG.fr() || !Array.isArray(s)) return typeof s === 'string' ? U.nbspFr(U.$t(s)) : U.$t(s, ...v); if (!glued.has(s)) glued.set(s, s.map(U.nbspFr)); return glued.get(s).reduce((out, x, i) => out + v[i - 1] + x); };
  const { P, fdk, fdtm, range, fill, hlText, group } = U.K; // pièces communes (kit.js)
  const st = (S.P.discord = { r: null, corpus: null, vocab: null, kind: 'all', an: null, off: 0 });
  const A = () => (st.r && st.r.agg) || null;

  /* ---------- Données ---------- */
  async function load() { st.r = await T.load(S.db); st.an = null; st.corpus = null; st.vocab = null; }
  const hasData = () => !!A();
  function summary() {
    if (!hasData()) return $t('Pas encore importé');
    const g = A(), sv = g.srv.on + g.srv.mute;
    return [g.n ? pl(g.n, 'message envoyé', 'messages envoyés') : '', sv ? pl(sv, 'serveur', 'serveurs') : '', !g.n && g.tel ? pl(g.tel.n, 'évènement', 'évènements') : ''].filter(Boolean).join(' · ') || $t('Importé');
  }
  const nav = LG.keep(() => ({ accueil: [$t('Accueil')], relations: [$t('Salons')], activite: [$t('Activité')], anecdotes: [$t('Anecdotes')] }));
  const sens = { gens: 'relations', activite: 'activite', anecdotes: 'anecdotes' }; // pour garder le même onglet en changeant de plateforme
  // Noms : un salon sans nom se dit par ses membres, sinon « Salon sans nom » ; l'archive ne connaît parfois plus la personne en face
  const chanOf = c => (A() ? A().chans.find(x => x.c === c) : null) || null, guildOf = g => (A() ? A().guilds.find(x => x.g === g) : null) || null;
  const chanName = c => (c && (c.t || T.groupName(c.m, A().names))) || '', noName = c => (c && c.k === 'dm' ? $t('Compte inconnu') : c && c.k === 'grp' ? $t('Groupe sans nom') : $t('Salon sans nom'));
  const chanHTML = c => (chanName(c) ? P((c.k === 'srv' ? '#' : '') + chanName(c)) : esc(noName(c))), guildHTML = g => (g && g.t ? P(g.t) : esc($t('Serveur sans nom')));

  function view() {
    const g = A();
    main.innerHTML = `<div class="view dc">${U.K.hero({ plat: 'discord', badge: 'Discord', n: g.n, sub: word(g.n, 'message envoyé', 'messages envoyés'), per: range(g.first, g.last), months: g.months, hours: g.hours, quips: [['nuit', { n: g.night, tot: g.n || 1, quoi: $t('messages envoyés') }]] })}</div>`;
    fill(main);
  }

  /* ---------- Recherche : tes messages, les salons, les serveurs ---------- */
  function openSearch(q0) {
    if (!hasData()) return toast($t("Importe d'abord ton archive Discord."));
    return U.K.search({ p: 'dcs', st, title: $t('Rechercher dans Discord'), ph: $t('Mot d\'un message, salon, serveur'), kinds: [['all', $t('Tout')], ['0', $t('Messages')], ['1', $t('Salons')], ['2', $t('Serveurs')]],
      load: () => T.loadCorpus(S.db), idle: C => $t`${n(C.msgs.length)} messages écrits, ${pl(C.chans.length, 'salon', 'salons')}, ${pl(C.guilds.length, 'serveur', 'serveurs')}.`, draw: found }, q0);
  }
  const whereHTML = c => { const g = c && c.g ? guildOf(c.g) : null; return `${chanHTML(c)}${g ? ` · ${guildHTML(g)}` : ''}`; };
  async function found(G, C, plan) {
    const g = A(), refs = G(0).map(i => C.msgs[i]).sort((x, y) => y[1] - x[1]), recs = await Promise.all(refs.slice(0, 60).map(m => E.getOne(S.db, 'dcm', [T.ACC, m[0], m[1], m[2]]))), cn = names();
    let h = '';
    if (G(2).length) h += group($t('Serveurs'), G(2).length, G(2).map(i => guildOf(C.guilds[i])).filter(Boolean).map(s => `<button class="frow" data-dcguild="${esc(s.g)}"><div class="main"><div class="t pii">${hlText(s.t, plan)}</div><div class="faint">${s.n ? pl(s.n, 'message envoyé', 'messages envoyés') : $t('jamais un message de toi')}</div></div><div class="end">›</div></button>`));
    if (G(1).length) h += group($t('Salons'), G(1).length, G(1).map(i => chanOf(C.chans[i])).filter(Boolean).map(c => `<button class="frow" data-dcchan="${esc(c.c)}"><div class="main"><div class="t pii">${hlText(chanName(c), plan)}</div><div class="faint">${c.g ? guildHTML(guildOf(c.g)) + ' · ' : ''}${pl(c.n, 'message envoyé', 'messages envoyés')}</div></div><div class="end">›</div></button>`));
    if (refs.length) h += group($t('Messages'), refs.length, refs.slice(0, 60).map((m, i) => { const r = recs[i]; return r ? `<button class="frow cmt" data-dcread="${esc(m[0])}" data-dcfocus="${+m[1] || 0}|${esc(m[2])}"><div class="main"><div class="t pii">${hlText(T.show(r.x || '', g.names, cn), plan)}</div><div class="faint">${whereHTML(chanOf(m[0]))} · ${fdtm(m[1])}</div></div></button>` : ''; }).filter(Boolean), refs.length > 60 ? $t('Les 60 plus récents ; précise ta recherche pour les autres.') : '');
    return h;
  }
  const names = () => Object.fromEntries(A().chans.filter(c => c.t).map(c => [c.c, c.t])); // « <#123> » dans un message

  /* ---------- Réglages et import ---------- */
  function settingsHTML() {
    if (!st.r) return '';
    const a = st.r.acc;
    return `${a.user ? `<p class="faint"><span class="pii">@${esc(a.user)}</span></p>` : ''}${U.K.imports({ acc: { imports: a.imports }, a: 'dc', label: 'Discord', line: i => `${$t`+${n(+i.added || 0)} messages`}${+i.events ? ` · ${pl(+i.events, 'évènement lu', 'évènements lus')}` : ''}` })}`;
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
  async function click(t) {
    const g = sel => t.closest(sel);
    if (g('[data-dcrecalc]')) { const r = await U.runTask('aggregate', { accs: [], mods: ['discord'] }, { phase: 'final' }); toast(r && r.error ? $t`Recalcul impossible : ${U.$x(r.error)}` : $t('Statistiques Discord recalculées')); U.render(); return true; }
    if (g('[data-dcwipe]')) { await wipe(); return true; }
    return false;
  }

  /* Résumé à partager (cards.js) : des nombres, des dates et des libellés fixes, jamais un nom, un salon, un jeu ni un mot. tiles : [nombre, au singulier, au pluriel] */
  function resume() {
    const g = A(), t = g.tel, k = (t && t.k) || {}, sv = g.srv.on + g.srv.mute;
    return { n: g.n, label: word(g.n, 'message envoyé', 'messages envoyés'), per: range(g.first, g.last), months: g.months, hours: g.hours,
      tiles: [[g.w, $k('mot écrit'), $k('mots écrits')], [sv, $k('serveur'), $k('serveurs')], [t ? t.n : 0, $k('évènement noté par Discord'), $k('évènements notés par Discord')], [t ? Math.round(t.sec / 3600) : 0, $k('heure en vocal'), $k('heures en vocal')], [k.app || 0, $k('ouverture de l\'appli'), $k('ouvertures de l\'appli')], [g.streak ? g.streak.n : 0, $k('jour de suite, record'), $k('jours de suite, record')]], note: '' };
  }

  return { id: 'discord', label: 'Discord', nav, sens, resume, me: () => (st.r ? [st.r.acc.user, st.r.acc.name].filter(Boolean) : []), load, hasData, summary, switchOpts: () => [], setFilter() {}, view, click, openSearch, settingsHTML, resultHTML, cardRows: () => (hasData() ? T.cardRows(A()) : []) };
}
discordUI.VERSION = '5.7.1';
if (typeof self !== 'undefined') (self.MIROIR_UI = self.MIROIR_UI || {}).discord = discordUI;
