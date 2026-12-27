/* Miroir 5.8.0 — registre des plateformes : tout ce que l'appli doit savoir d'une plateforme pour l'afficher, une seule fois (5.7.1).
 * Le sélecteur, le changement rapide, les Réglages, les guides, les images à partager et la recherche lisent ce fichier. En ajouter une : une
 * entrée ici, son moteur et son interface (TECHNIQUE.md, « Ajouter une plateforme »). L'ordre de la liste est celui de l'écran.
 *   id, name                      identifiant et nom ; long : nom complet là où la place le permet
 *   icon, tone                    icône ; couleur du trait et du fond pour les images (les mêmes que --p- et --t- du thème sombre, style.css)
 *   files, card                   ses fichiers (moteur, interface, textes anglais ; le moteur d'Instagram est dans engine.js) ; sa ligne dans les Réglages
 *   file, how, start              le fichier attendu : en une ligne, en détail, et au premier écran du guide
 *   format                        redemander l'archive en JSON, pour une plateforme qui en propose un autre : adresse, lien, étapes, note
 *   yearNote, social              remarque sous le bilan annuel ; false si ce n'est pas un réseau (le bilan change de titre)
 *   asks                          questions de son moteur avant l'import : genre → fonction de son interface qui y répond
 *   stat, text                    ses statistiques et son texte de recherche dans la base (« kv ») ; native : une par compte Instagram
 *   unit, who, hours, hoursWho    ce que comptent sa frise et son horloge, et si c'est ton activité (« toi ») ou celle de tout le monde (« tous »)
 *   kinds                         genres de résultats de sa recherche, dans l'ordre de ses codes
 * Rien ici n'écrit dans la base. $k signale une phrase à traduire, que l'appli passe à $t au moment de l'afficher. */
self.miroirPlateformes = (function () {
  'use strict';
  const VERSION = '5.8.0', $k = s => s, META_DYI = 'https://accountscenter.instagram.com/info_and_permissions/dyi/', FB_DYI = 'https://accountscenter.facebook.com/info_and_permissions/dyi/';
  // Une horloge de 24 heures, tirée de tableaux de 24 heures ou de 168 (sept jours de 24 heures)
  const fold = L => { const H = new Array(24).fill(0); for (const a of L) (a || []).forEach((v, i) => { H[i % 24] += +v || 0; }); return H; };
  const LIST = [
    {
      id: 'instagram', name: 'Instagram', card: 'ig-card', tone: ['#ee6fa0', '#331e2c'], native: true, files: ['ig-app.js', 'en-ig.js'],
      icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="3.5" width="17" height="17" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.2" cy="6.8" r=".6" fill="currentColor"/></svg>',
      file: $k('ZIP de l\'export, format JSON'), start: $k('export JSON depuis l\'Espace Comptes de Meta'),
      how: $k('Toutes ses parties, avec la période « Depuis toujours ». Les pages web (HTML) ne se lisent pas.'),
      format: { url: META_DYI, link: $k('Ouvrir la page d\'export de Meta'), steps: [$k('Instagram › <b>Paramètres</b> › <b>Espace Comptes</b> › <b>Vos informations et autorisations</b> › <b>Exporter vos informations</b>.'), $k('Crée une exportation <b>sur ton appareil</b>.'), $k('Format : <b>JSON</b>, à la place de HTML. Plage de dates : <b>Depuis toujours</b>.'), $k('Importe ici le nouveau ZIP, sans l\'ouvrir.')] },
      stat: 'agg|', text: 'corpus|', unit: [$k('interaction'), $k('interactions')], who: 'tous', kinds: [$k('Messages')],
      hours: g => fold([g.heat, g.clock && g.clock.msg]), hoursWho: 'toi',
    },
    {
      id: 'youtube', name: 'YouTube', long: $k('YouTube et YouTube Music'), card: 'yt-card', tone: ['#ff8f73', '#332224'], files: ['yt-engine.js', 'yt-app.js', 'en-yt.js'],
      icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><rect x="2.5" y="5.5" width="19" height="13" rx="4"/><path d="M10 9.2v5.6l4.8-2.8z" fill="currentColor"/></svg>',
      file: $k('ZIP de Google Takeout, tel quel'), start: $k('export Google Takeout, le .zip tel quel'),
      how: $k('Même 2 Go, photos et vidéos comprises : seuls les fichiers de données sont lus. Historique en JSON ou en HTML, les deux passent.'),
      format: { url: 'https://takeout.google.com/', link: $k('Ouvrir Google Takeout'), steps: [$k('Google Takeout › <b>Tout désélectionner</b>, puis coche <b>YouTube et YouTube Music</b>.'), $k('<b>Formats multiples</b> › ligne « historique » : choisis <b>JSON</b>.'), $k('Importe ici le ZIP reçu, sans l\'ouvrir.')], note: $k('L\'historique YouTube est la seule exception : dans le ZIP de Takeout, Miroir sait aussi le lire en HTML.') },
      stat: 'ytagg|yt', text: 'ytcorpus|yt', unit: [$k('visionnage ou écoute'), $k('visionnages et écoutes')], who: 'toi', kinds: [$k('Titres'), $k('Chaînes et artistes'), $k('Recherches'), $k('Commentaires')],
      hours: g => fold([g.B && g.B.all && g.B.all.hours]), hoursWho: 'toi',
    },
    {
      id: 'snapchat', name: 'Snapchat', card: 'sc-card', tone: ['#f4df66', '#2b2720'], files: ['snap-engine.js', 'snap-app.js', 'en-snap.js'],
      icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M12 3.5c3 0 4.8 2.2 4.8 5v2.2l2.2-.6-.6 1.6-1.9.8c.5 1.6 1.9 2.8 3.5 3.3-.6.8-1.9 1-2.9 1.1l-.4 1.3c-1.2-.2-2.4.1-3.4.8-.6.4-1.1.6-1.3.6s-.7-.2-1.3-.6c-1-.7-2.2-1-3.4-.8l-.4-1.3c-1-.1-2.3-.3-2.9-1.1 1.6-.5 3-1.7 3.5-3.3l-1.9-.8-.6-1.6 2.2.6V8.5c0-2.8 1.8-5 4.8-5z"/></svg>',
      file: $k('ZIP « mydata », format JSON'), start: $k('archive « Mes données » en JSON, le .zip tel quel'),
      how: $k('Toutes ses parties. Coche l\'historique des discussions en le demandant.'),
      format: { url: 'https://accounts.snapchat.com/', link: $k('Ouvrir le site de Snapchat'), steps: [$k('Snapchat › <b>Paramètres</b> › <b>Mes données</b>.'), $k('Active <b>« Exporter des fichiers JSON »</b> : sans ça, Snapchat n\'envoie que des pages web.'), $k('Laisse la plage de dates désactivée, puis envoie la demande.'), $k('Importe ici le fichier <b>mydata~….zip</b>, sans l\'ouvrir.')] },
      yearNote: $k(' Snapchat n\'exporte presque aucun snap envoyé : seuls les reçus sont comptés.'),
      stat: 'scagg|sc', text: 'sccorpus|sc', unit: [$k('snap ou message échangé'), $k('snaps et messages échangés')], who: 'tous', kinds: [$k('Messages'), $k('Amis'), $k('Groupes')],
      hours: g => fold([g.B && g.B.all && g.B.all.hours]), hoursWho: 'tous',
    },
    {
      id: 'tiktok', name: 'TikTok', card: 'tt-card', tone: ['#45eddf', '#182b2f'], files: ['tt-engine.js', 'tt-app.js', 'en-tt.js'],
      icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 3v11.5a3.5 3.5 0 1 1-3.5-3.5"/><path d="M14 3c.4 2.7 2.3 4.6 5 5"/></svg>',
      file: $k('ZIP « TikTok_Data », format JSON'), start: $k('« Télécharger tes données » en JSON (pas TXT), le .zip tel quel'),
      how: $k('JSON, pas TXT ; ou le fichier user_data_tiktok.json seul. Le lien de TikTok expire au bout de 4 jours.'),
      format: { steps: [$k('TikTok › <b>Profil</b> › menu <b>☰</b> › <b>Paramètres et confidentialité</b> › <b>Compte</b> › <b>Télécharger tes données</b>.'), $k('Choisis <b>Toutes les données</b>.'), $k('Format du fichier : <b>JSON</b>, à la place de TXT.'), $k('Télécharge-la dans les 4 jours (ensuite le lien expire), puis importe ici le ZIP, sans l\'ouvrir.')] },
      yearNote: $k(' TikTok compte une vidéo dès qu\'elle s\'affiche, même une seconde.'),
      stat: 'ttagg|tt', text: 'ttcorpus|tt', unit: [$k('action datée'), $k('actions datées')], who: 'toi', kinds: [$k('Messages'), $k('Comptes'), $k('Commentaires'), $k('Recherches')],
      hours: g => fold([g.clock && g.clock.hours]), hoursWho: 'toi',
    },
    {
      id: 'facebook', name: 'Facebook', card: 'fb-card', tone: ['#8ab8ff', '#24293a'], files: ['fb-engine.js', 'fb-app.js', 'en-fb.js'],
      icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8.5"/><path d="M12.2 20.4v-9.2c0-1.9 1-2.9 3-2.9M9.5 13h5"/></svg>',
      file: $k('ZIP de Meta, format JSON'), start: $k('export JSON depuis l\'Espace Comptes de Meta'),
      how: $k('JSON, pas HTML. Le même fichier contient Messenger. Photos, vidéos et dossiers sensibles ne sont jamais ouverts.'),
      format: { url: FB_DYI, link: $k('Ouvrir la page d\'export de Meta'), steps: [$k('Facebook › <b>Paramètres</b> › <b>Espace Comptes</b> › <b>Vos informations et autorisations</b> › <b>Exporter vos informations</b>.'), $k('Crée une exportation, choisis ton profil <b>Facebook</b>, puis <b>Exporter vers l\'appareil</b>.'), $k('Format : <b>JSON</b>, à la place de HTML. Plage de dates : <b>Depuis toujours</b>.'), $k('Importe ici le nouveau ZIP, sans l\'ouvrir : Messenger est dedans.')] },
      stat: 'fbagg|fb', text: 'fbcorpus|fb', unit: [$k('action datée'), $k('actions datées')], who: 'toi', kinds: [$k('Commentaires'), $k('Publications'), $k('Recherches'), $k('Personnes'), $k('Marketplace')],
      hours: g => fold([g.clock && g.clock.hours]), hoursWho: 'toi',
    },
    {
      id: 'messenger', name: 'Messenger', card: 'ms-card', tone: ['#c47fe6', '#2e2238'], files: ['ms-engine.js', 'ms-app.js', 'en-ms.js'],
      icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3.5c5 0 8.7 3.5 8.7 8s-3.7 8-8.7 8c-.9 0-1.8-.1-2.6-.4L6 20.8v-3.3c-1.7-1.5-2.7-3.6-2.7-6 0-4.5 3.7-8 8.7-8z"/><path d="m7.8 13.2 2.7-2.8 3 2 2.7-2.7"/></svg>',
      file: $k('Le même ZIP que Facebook'), start: $k('dans le même fichier que Facebook'),
      how: $k('Un seul fichier à importer pour les deux : Miroir les sépare tout seul.'),
      format: { url: FB_DYI, link: $k('Ouvrir la page d\'export de Meta'), steps: [$k('Messenger est dans l\'export de Facebook : <b>Espace Comptes</b> › <b>Vos informations et autorisations</b> › <b>Exporter vos informations</b>.'), $k('Crée une exportation, choisis ton profil <b>Facebook</b>, puis <b>Exporter vers l\'appareil</b>. Garde au moins <b>Messages</b> dans les informations à inclure.'), $k('Format : <b>JSON</b>, à la place de HTML. Plage de dates : <b>Depuis toujours</b>.'), $k('Importe ici le nouveau ZIP, sans l\'ouvrir.')] },
      stat: 'msagg|ms', text: 'mscorpus|ms', unit: [$k('message échangé'), $k('messages échangés')], who: 'tous', kinds: [$k('Messages'), $k('Personnes et groupes')],
      hours: g => fold([g.clock && g.clock.hours]), hoursWho: 'toi',
    },
    {
      id: 'whatsapp', name: 'WhatsApp', card: 'wa-card', tone: ['#4bb84f', '#1a2c1d'], files: ['wa-engine.js', 'wa-app.js', 'en-wa.js'], asks: { moi: 'askWho' },
      icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6.5 4.2h11a3.2 3.2 0 0 1 3.2 3.2v5.7a3.2 3.2 0 0 1-3.2 3.2h-6L6.6 20v-3.7h-.1a3.2 3.2 0 0 1-3.2-3.2V7.4a3.2 3.2 0 0 1 3.2-3.2z"/><path d="m7.3 10.6 2.1 2.1 4-4.6M12.6 12.7l4-4.6"/></svg>',
      file: $k('Une discussion, .txt ou .zip'), start: $k('une discussion exportée, .txt ou .zip'),
      how: $k('Une discussion à la fois, groupe ou privée, et autant que tu veux. « Sans médias » suffit : Miroir compte les photos et les vidéos d\'un ZIP sans jamais les ouvrir.'),
      stat: 'waagg|*', text: 'wacorpus|*', unit: [$k('message'), $k('messages')], who: 'tous', kinds: [$k('Messages'), $k('Personnes'), $k('Discussions')],
      hours: g => fold([g.hours]), hoursWho: 'tous',
    },
    {
      id: 'netflix', name: 'Netflix', card: 'nf-card', tone: ['#ff3b47', '#2e1116'], files: ['nf-engine.js', 'nf-app.js', 'en-nf.js'], social: false,
      icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M7.5 20V4l9 16V4"/></svg>',
      file: $k('ZIP demandé à Netflix, ou liste rapide'), start: $k('le ZIP demandé à Netflix, ou la liste rapide de l\'historique'),
      how: $k('Le ZIP donne tout : heures, durées, profils, recherches, notes et Ma liste. NetflixViewingHistory.csv, prêt tout de suite, n\'a qu\'un titre et une date par ligne. Le ZIP peut le compléter plus tard, sans doublon.'),
      stat: 'nfagg|*', text: 'nfcorpus|*', unit: [$k('visionnage'), $k('visionnages')], who: 'toi', kinds: [$k('Séries‖tv'), $k('Films'), $k('Épisodes'), $k('Recherches'), $k('Ma liste')],
      hours: g => fold([g.heat]), hoursWho: 'toi',
    },
    {
      id: 'discord', name: 'Discord', card: 'dc-card', tone: ['#6e7cff', '#1a1c37'], files: ['dc-engine.js', 'dc-app.js', 'en-dc.js'],
      icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9.6 4.2 7.6 19.8M16.4 4.2l-2 15.6M4.6 9.2h15.6M3.8 14.8h15.6"/></svg>',
      file: $k('ZIP « package.zip », ou son dossier'), start: $k('l\'archive « package.zip » reçue par e-mail'),
      how: $k('Tel que tu l\'as reçu, ou déjà décompressé. Discord n\'y met que tes messages à toi. La télémétrie, souvent des centaines de Mo, est lue ligne par ligne, puis oubliée.'),
      yearNote: $k(' Discord n\'exporte que les messages envoyés, et sa télémétrie ne remonte pas toujours aussi loin.'),
      stat: 'dcagg|dc', text: 'dccorpus|dc', unit: [$k('message envoyé'), $k('messages envoyés')], who: 'toi', kinds: [$k('Messages'), $k('Salons'), $k('Serveurs')],
      hours: g => fold([g.hours]), hoursWho: 'toi',
    },
  ];
  const ORDER = LIST.map(p => p.id), of = id => LIST.find(p => p.id === id) || null, map = f => Object.fromEntries(LIST.map(p => [p.id, f(p)]));
  const title = ($t, p) => (p.long ? $t(p.long) : p.name);
  // « Instagram, YouTube et Netflix ». last : la liaison (« et », « ou ») ; o.long : noms complets ; o.but : sans celle-ci
  function names($t, last, o = {}) { const L = LIST.filter(p => p.id !== o.but).map(p => (o.long ? title($t, p) : p.name)); return L.slice(0, -1).join(', ') + $t(last) + L[L.length - 1]; }
  // Onglets de l'alerte de format, les archives le plus souvent en cause d'abord
  const FORMATS = [...new Set(['instagram', 'tiktok', 'snapchat', 'facebook', 'messenger', 'youtube', ...ORDER])].filter(id => of(id) && of(id).format);

  /* ---------- Lire n'importe quelle plateforme au même format ----------
   * Socle de la vue croisée. E : le moteur ; db : la base ouverte. Seules les statistiques déjà calculées sont lues, jamais recalculées ni complétées :
   * une plateforme sans donnée rend null, une donnée absente reste absente. */
  async function stored(E, db, p, key) {
    const keys = p.native ? (await E.getAll(db, 'accounts')).map(a => p[key] + a.u) : [p[key]];
    return (await Promise.all(keys.map(k => E.kvGet(db, k)))).filter(Boolean);
  }
  const add = (T, o) => { for (const [k, v] of Object.entries(o || {})) if (v > 0) T[k] = (T[k] || 0) + v; return T; };
  /* read(E, db, id) → { id, unit, who, n, months, years, days, from, to, clock: { hours, n, who }, people }
   *   months, years, days : { 'AAAA-MM': n }, { 'AAAA': n }, { 'AAAA-MM-JJ': n } (null si la plateforme ne garde pas le jour), à l'heure du téléphone
   *   from, to : premier et dernier jour connus (mois, sans le jour)   ·   clock.hours : 24 cases   ·   people : [{ id, name, n, first, last }] */
  async function read(E, db, id) {
    const p = of(id), G = p ? await stored(E, db, p, 'stat') : [];
    if (!G.length) return null;
    const api = p.native ? { activity: E.igActivity, people: E.igPeople } : E.MODULES[id].api, A = G.map(g => api.activity(g)), months = {}, years = {}, who = new Map(), days = A.every(a => a.days) ? {} : null;
    for (const a of A) { add(months, a.months); if (days) add(days, a.days); }
    for (const [k, v] of Object.entries(months)) add(years, { [k.slice(0, 4)]: v });
    for (const x of G.flatMap(g => api.people(g))) { const w = who.get(x.id); if (!w) who.set(x.id, { ...x }); else { w.n += x.n; w.first = Math.min(w.first || x.first, x.first || w.first); w.last = Math.max(w.last, x.last); } }
    const K = Object.keys(days || months).sort(), hours = fold(G.map(p.hours)), sum = o => Object.values(o).reduce((a, b) => a + b, 0);
    return { id, unit: p.unit, who: p.who, n: sum(months), months, years, days, from: K[0] || '', to: K[K.length - 1] || '', clock: { hours, n: sum(hours), who: p.hoursWho }, people: [...who.values()].sort((a, b) => b.n - a.n) };
  }
  /* find(E, db, id, q, { mode }) → { total, hits: [{ tm, kind, text }] } : la recherche de cette plateforme, avec le moteur commun. text est la forme
   * normalisée (minuscules, sans accents) ; tm en millisecondes, 0 sans date ; mode : « word » (mot entier) ou « contains ». hits : les plus récents, total : tous */
  async function find(E, db, id, q, o = {}) {
    const p = of(id), out = { total: 0, hits: [] }, plan = E.searchPlan(q, { mode: o.mode || 'word' }, null);
    for (const C of p ? await stored(E, db, p, 'text') : []) {
      const R = E.searchIn(C, plan, {}); out.total += R.total;
      for (const h of R.hits) out.hits.push({ tm: C.ts[h.i] * 1000, kind: p.kinds[p.native ? 0 : C.ci[h.i]], text: C.text.slice(C.off[h.i], h.i + 1 < C.off.length ? C.off[h.i + 1] - 1 : undefined) });
    }
    out.hits.sort((a, b) => b.tm - a.tm);
    return out;
  }
  // Ce que l'interface d'une plateforme doit savoir faire (yt-app.js… et Instagram, dans app.js) : le résumé et le bilan annuel viennent de là
  const UI = ['id', 'sens', 'load', 'hasData', 'summary', 'settingsHTML', 'openSearch', 'resume', 'cardRows'];

  return { VERSION, LIST, ORDER, FORMATS, UI, of, map, title, names, read, find };
})();
