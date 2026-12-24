/* Miroir 5.5 — module Netflix (interface).
 * Créé au lancement par app.js avec la boîte à outils commune (U) et les fonctions du moteur Netflix (Y).
 * 4 onglets : Accueil, Classements (séries, films, notes, appareils), Activité, Anecdotes ; en haut, le profil affiché, ou tous ensemble.
 * Temps : la durée notée par Netflix, jamais une estimation. Une liste rapide n'a ni heure ni durée : l'écran compte alors des titres et le dit.
 * Un nom de profil, un titre, une recherche portent la classe pii : le mode discret les floute, chiffres et graphiques restent lisibles. */
function netflixUI(U, Y) {
  'use strict';
  const { S, E, esc, n, pl, size, ICON, main, toast } = U;
  const { P, fdm, fill } = U.K; // pièces communes (kit.js)
  const st = (S.P.netflix = { profs: [], aggs: {}, u: '', tab2: 'series', off: 0, an: null, corpus: null, vocab: null, kind: 'all' });
  const ALL = Y.ALL, hm = Y.hm, A = () => st.aggs[st.u] || null; // statistiques de ce qui est affiché : un profil, ou tous
  const timed = g => !!g && g.sec > 0; // une liste rapide seule n'a aucune durée
  const SCREEN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4.5" width="18" height="12.5" rx="3"/><path d="M8 20.5h8"/></svg>';

  /* ---------- Données et profils ---------- */
  // Liste rapide rangée à part : elle ne dit pas de quel profil elle vient
  const quickOnly = p => { const g = st.aggs[p.u]; return !!g && !!g.n && g.quick === g.n; };
  const profName = p => p.name || (quickOnly(p) ? 'Liste rapide' : 'Profil sans nom');
  const profHTML = p => (p.name ? P(p.name) : esc(profName(p)));
  const profOf = u => st.profs.find(p => p.u === u) || null;
  const several = () => st.profs.length > 1;
  // Profils derrière la vue affichée
  const shown = () => (st.u === ALL ? st.profs.map(p => p.u) : [st.u]);
  const views = () => (several() ? [ALL, ...st.profs.map(p => p.u)] : st.profs.map(p => p.u));
  async function load() {
    const r = await Y.load(S.db);
    st.profs = r ? r.profs : []; st.aggs = r ? r.aggs : {};
    const V = views();
    st.u = V.includes(S.ui.nfp) ? S.ui.nfp : V[0] || '';
    st.an = null; st.corpus = null; st.vocab = null;
  }
  const hasData = () => !!(st.profs.length && A());
  const period = g => `du ${fdm(g.first)} au ${fdm(g.last)}`;
  function summary() {
    if (!hasData()) return 'Pas encore importé';
    const g = st.aggs[views()[0]];
    return `${several() ? pl(st.profs.length, 'profil', 'profils') + ' · ' : ''}${g.n ? `${pl(g.n, 'visionnage', 'visionnages')} · ${period(g)}` : 'recherches, notes et Ma liste, sans visionnage'}`;
  }
  // Un seul profil : pas de sélecteur
  const switchOpts = () => (hasData() && several() ? [[ALL, 'Tous', st.u === ALL], ...st.profs.map(p => [p.u, profName(p), st.u === p.u, !!p.name])] : []);
  async function setFilter(v) {
    if (!views().includes(v) || st.u === v) return;
    st.u = v; S.ui.nfp = v; st.an = null; st.corpus = null; st.vocab = null;
    try { await E.kvSet(S.db, 'ui', S.ui); } catch (_) { /* ignoré */ }
    const y = main.scrollTop;
    U.render();
    main.scrollTop = y;
  }
  const RANK_IC = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="3"/><path d="M8 5v14M16 5v14M3 9.7h5M3 14.3h5M16 9.7h5M16 14.3h5"/></svg>';
  const nav = { accueil: ['Accueil'], relations: ['Classements', RANK_IC], activite: ['Activité'], anecdotes: ['Anecdotes'] };
  const sens = { gens: 'relations', activite: 'activite', anecdotes: 'anecdotes' }; // pour garder le même onglet en changeant de plateforme

  function emptyHTML() {
    return `<div class="view empty"><p>Rien à refléter ici pour l'instant : pas encore de données Netflix.</p><p><button class="btn pri" data-act="pick">${ICON.upload}Importer mon archive Netflix</button></p></div>`;
  }
  function view() {
    if (!hasData()) { main.innerHTML = emptyHTML(); return; }
    home();
  }

  /* ---------- Accueil ---------- */
  const monthly = (g, i) => Object.fromEntries(Object.entries(g.months).map(([k, v]) => [k, v[i]]));
  const day24 = g => { const H = new Array(24).fill(0); g.heat.forEach((v, i) => { H[i % 24] += v; }); return H; };
  const QUICK = 'Liste rapide : un titre et une date par ligne, sans heure, sans durée et sans profil. L\'archive complète de Netflix les ajoutera, sans rien compter deux fois.';
  function hero(g) {
    const who = st.u === ALL ? `${n(st.profs.length)} profils` : profHTML(profOf(st.u)), t = timed(g), h = Math.round(g.sec / 3600);
    const o = { plat: 'netflix', badge: 'Netflix', who, per: g.n ? period(g) : '', months: monthly(g, t ? 1 : 0), hours: day24(g) };
    if (!g.n) return U.K.hero(Object.assign(o, { n: 0, sub: 'visionnage dans les fichiers importés' }));
    if (!t) return U.K.hero(Object.assign(o, { n: g.n, sub: g.n > 1 ? 'visionnages' : 'visionnage', note: QUICK }));
    const less = g.quick + g.noDur;
    return U.K.hero(Object.assign(o, { n: h, sub: `${h > 1 ? 'heures' : 'heure'} de visionnage, soit ${Y.daysOf(g.sec)} sans interruption`,
      note: less ? `${pl(less, 'visionnage n\'a', 'visionnages n\'ont')} pas de durée dans tes fichiers : ${less > 1 ? 'comptés, sans être ajoutés' : 'compté, sans être ajouté'} aux heures.` : '' }));
  }
  function home() {
    main.innerHTML = `<div class="view nf">${hero(A())}</div>`;
    fill(main);
  }

  /* ---------- Réglages et import ---------- */
  const added = a => [a.w && `+${pl(a.w, 'ligne', 'lignes')} de visionnage`, a.s && `+${pl(a.s, 'recherche', 'recherches')}`, a.r && `+${pl(a.r, 'note', 'notes')}`, a.l && `+${pl(a.l, 'titre', 'titres')} dans Ma liste`].filter(Boolean).join(', ') || 'rien de nouveau';
  const impLine = i => added(i.added) + (i.files && i.files.quick && !i.files.view ? ' · liste rapide' : '');
  // Un bloc par profil quand il y en a plusieurs ; sinon la même ligne que les autres plateformes
  function settingsHTML() {
    if (!st.profs.length) return '';
    const more = '<p class="faint">Pour ajouter un autre profil, réimporte l\'archive et coche-le : ce qui est déjà là ne sera pas compté deux fois.</p>';
    if (!several()) { const p = st.profs[0]; return U.K.imports({ acc: p, a: 'nf', label: 'Netflix', who: !!p.name, line: impLine }) + more; }
    return st.profs.map(p => {
      const g = st.aggs[p.u];
      return `<div class="acc-b"><div class="t">${profHTML(p)}</div><p class="faint">${pl((p.imports || []).length, 'import', 'imports')}${g && g.n ? ` · ${pl(g.n, 'visionnage', 'visionnages')} · ${period(g)}` : ''}</p>${U.K.importRows(p, impLine)}
        <div class="actions"><button class="btn sm danger" data-nfdrop="${esc(p.u)}">Effacer ce profil</button></div></div>`;
    }).join('') + more + U.K.upkeep('nf', 'Netflix');
  }
  function resultHTML(r) {
    const L = [], say = t => L.push(esc(t)), who = p => (p.name ? P(p.name) : 'Liste rapide'), tab = (k, one, new1, newN, f) => { const a = r.added[k], o = r.known[k]; if (a || o) say(`${one} : ${pl(a, new1, newN)}${o ? `, ${pl(o, 'déjà connu' + f, `déjà connu${f}s`)}` : ''}`); };
    tab('w', 'Lignes de visionnage', 'ajoutée', 'ajoutées', 'e'); tab('s', 'Recherches', 'ajoutée', 'ajoutées', 'e'); tab('r', 'Notes', 'ajoutée', 'ajoutées', 'e'); tab('l', 'Ma liste', 'titre ajouté', 'titres ajoutés', '');
    if (r.aside) say(`Aperçus, bandes-annonces et lancements de moins d'une minute : ${n(r.aside)}, comptés à part, jamais dans tes heures`);
    // Profils : leur nom est à flouter
    if (r.profiles.length > 1 || r.left) L.push(`Profils : ${r.profiles.map(p => `${who(p)} (${pl(p.n, 'visionnage', 'visionnages')}${p.fresh ? '' : ', déjà suivi'})`).join(', ')}`);
    for (const p of r.profiles) if (p.was) L.push(`${P(p.name)} s'appelait ${P(p.was)} : même profil, reconnu à ses visionnages`);
    if (r.left) say(`${pl(r.left, 'profil laissé de côté : rien de lui n\'a été enregistré', 'profils laissés de côté : rien d\'eux n\'a été enregistré')}`);
    for (const q of r.quick) {
      const p = r.profiles.find(x => x.u === q.u);
      L.push(`Liste rapide (${pl(q.n, 'titre', 'titres')}, sans heure ni durée) : ${p && p.name ? `rattachée au profil ${P(p.name)}, dont elle partage les titres et les dates` : several() ? 'gardée à part, aucun profil ne lui ressemble' : 'l\'archive complète pourra la préciser, sans doublon'}`);
      if (!q.sure) say(`Dates de cette liste lues ${q.order === 'md' ? 'mois puis jour' : 'jour puis mois'} : rien dans le fichier ne permettait d'en être certain`);
    }
    if (r.upgraded) say(`${pl(r.upgraded, 'ligne de la liste rapide remplacée', 'lignes de la liste rapide remplacées')} par ${r.upgraded > 1 ? 'celles' : 'celle'} de l'archive complète, avec l'heure et la durée`);
    if (r.dup) say(`${pl(r.dup, 'ligne écrite deux fois dans l\'archive, comptée', 'lignes écrites deux fois dans l\'archive, comptées')} une seule fois`);
    if (r.odd) say(`${pl(r.odd, 'durée ou note illisible, laissée vide', 'durées ou notes illisibles, laissées vides')}`);
    if (r.noView) say('Pas de visionnages dans cette archive : le tableau ViewingActivity.csv manque');
    if (r.media) say(`${pl(r.media, 'fichier jamais ouvert', 'fichiers jamais ouverts')} (compte, paiements, adresses, appareils… : ${size(r.mediaSize)})`);
    if (r.older) say('Archive plus ancienne que la dernière importée : rien de remplacé, seuls les éléments manquants ont été ajoutés');
    U.badLines(r).forEach(say);
    return `<div class="res"><b>Netflix</b> · jusqu'au ${esc(U.fday(r.date))} · ${pl(r.parts, 'fichier', 'fichiers')} (${size(r.size)})<br><span class="faint">${L.join('<br>')}</span></div>`;
  }

  /* ---------- Clics ---------- */
  async function wipe(u) {
    const p = u && profOf(u);
    const ok = await U.dialog(p ? { title: 'Effacer ce profil ?', text: 'Ses visionnages, ses recherches, ses notes et sa liste sont supprimés de ce téléphone. Les autres profils ne bougent pas. Impossible à annuler, sauf avec une sauvegarde.', buttons: [{ label: 'Effacer ce profil', value: true, cls: 'danger' }, { label: 'Annuler', value: false }] }
      : { title: 'Effacer Netflix ?', text: 'Visionnages, recherches, notes et Ma liste, pour tous les profils, sont supprimés de ce téléphone. Les autres plateformes ne bougent pas. Impossible à annuler, sauf avec une sauvegarde.', buttons: [{ label: 'Effacer', value: true, cls: 'danger' }, { label: 'Annuler', value: false }] });
    if (!ok) return;
    const r = await U.runTask('mod', { plat: 'netflix', op: 'wipe', a: p ? p.u : '' }, { phase: 'final', show: false });
    toast(r && r.error ? 'Effacement impossible : ' + r.error : p ? 'Profil effacé' : 'Netflix effacé');
    U.go('reglages');
  }
  async function click(t) {
    const g = sel => t.closest(sel);
    let x;
    if (g('[data-nfrecalc]')) { const r = await U.runTask('aggregate', { accs: [], mods: ['netflix'] }, { phase: 'final' }); toast(r && r.error ? 'Recalcul impossible : ' + r.error : 'Statistiques Netflix recalculées'); U.render(); return true; }
    if (g('[data-nfwipe]')) { await wipe(); return true; }
    if ((x = g('[data-nfdrop]'))) { await wipe(x.dataset.nfdrop); return true; }
    return false;
  }

  /* ---------- Guide de démarrage : les écrans propres à Netflix (marche à suivre vérifiée sur son centre d'aide) ---------- */
  const ASK = 'https://www.netflix.com/account/getmyinfo', HISTORY = 'https://www.netflix.com/settings/viewed';
  const guide = [
    { mood: 'pensif', h: 'Deux fichiers, au choix', body: () => `<div class="g-choice"><div><span class="g-ok" aria-hidden="true">✓</span><b>L'archive complète, un ZIP</b><span class="faint">Tout ce que Miroir sait montrer : heures et durées réelles, profils, marathons, recherches, notes, Ma liste, appareils. Netflix peut mettre jusqu'à 30 jours à l'envoyer.</span></div>
      <div><span class="g-ok" aria-hidden="true">✓</span><b>La liste rapide, un petit CSV</b><span class="faint">Prête tout de suite, pour un seul profil : un titre et une date par ligne. Ni heure, ni durée, ni recherche.</span></div></div>
      <p>Le mieux : demande l'archive complète maintenant, et commence avec la liste rapide en attendant. À l'arrivée du ZIP, Miroir remplace les lignes de la liste par les vraies, sans rien compter deux fois.</p>` },
    { mood: 'surpris', h: 'Les obtenir', body: () => `<h2>L'archive complète</h2><ol class="g-steps"><li>Ouvre la <b>page de demande</b> de Netflix, bouton ci-dessous, et connecte-toi. Seul le titulaire du compte peut la demander.</li>
      <li>Suis les étapes à l'écran, puis confirme ta demande.</li><li>Netflix te prévient quand l'archive est prête : télécharge le ZIP.</li></ol>
      <a class="btn full" data-guide-netflix href="${ASK}" target="_blank" rel="noopener noreferrer">Demander mon archive à Netflix</a>
      <h2>La liste rapide</h2><ol class="g-steps"><li>Dans un <b>navigateur</b>, pas dans l'appli : <b>Compte</b> › <b>Profils</b> › ton profil › <b>Historique</b>.</li><li>Tout en bas de la page : <b>Tout télécharger</b>.</li></ol>
      <a class="btn full" data-guide-netflix href="${HISTORY}" target="_blank" rel="noopener noreferrer">Ouvrir l'historique</a><p class="faint">Ces pages s'ouvrent dans ton navigateur, sur le site de Netflix. Miroir n'y a pas accès.</p>` },
    { mood: 'fier', h: 'Importe le fichier tel quel', body: () => `<p>Importe ici le <b>ZIP sans le décompresser</b>, ou <span class="mono">NetflixViewingHistory.csv</span>. Si l'archive réunit plusieurs profils, Miroir te demande lesquels garder : des autres, rien n'est enregistré.</p>
      <p class="faint">Miroir n'ouvre que quatre tableaux du ZIP : visionnages, recherches, notes et Ma liste. Le compte, les paiements, les adresses IP et les appareils restent fermés.</p>
      ${S.installEvt ? '<button class="btn" data-guide-install>Installer Miroir</button>' : ''}` },
  ];

  /* Résumé à partager (cards.js) : des nombres, des dates et des libellés fixes, jamais un titre, un profil ni une recherche.
   * tiles : [nombre, au singulier, au pluriel] */
  function resume() {
    const g = A(), t = timed(g), h = Math.round(g.sec / 3600);
    return { n: t ? h : g.n, label: t ? (h > 1 ? 'heures de visionnage' : 'heure de visionnage') : g.n > 1 ? 'visionnages' : 'visionnage', per: g.n ? period(g) : '', months: monthly(g, t ? 1 : 0), hours: day24(g),
      tiles: [[g.series.length, 'série', 'séries'], [g.films.length, 'film', 'films'], [g.nEps, 'épisode différent', 'épisodes différents'], [g.run.top[0] ? g.run.top[0][2] : 0, 'épisode d\'affilée, mon record', 'épisodes d\'affilée, mon record'], [g.streak ? g.streak.n : 0, 'jour de suite, mon record', 'jours de suite, mon record'], [g.search ? g.search.n : 0, 'recherche', 'recherches']],
      note: several() ? (st.u === ALL ? 'Netflix : tes profils réunis, comme en haut de l\'écran.' : 'Netflix : seulement le profil choisi en haut de l\'écran.') : '' };
  }

  return { id: 'netflix', label: 'Netflix', nav, sens, resume, me: () => (st.profs.length === 1 ? [st.profs[0].name] : []), switchLabel: 'Profil affiché', load, hasData, summary, switchOpts, setFilter, view, click, openSearch: () => {}, settingsHTML, resultHTML, guide,
    cardRows: () => (hasData() ? Y.cardRows(A()) : []) };
}
netflixUI.VERSION = '5.4.1';
if (typeof self !== 'undefined') (self.MIROIR_UI = self.MIROIR_UI || {}).netflix = netflixUI;
