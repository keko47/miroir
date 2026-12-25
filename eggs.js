/* Miroir 5.7.0 — les 42 secrets : ce qui les déclenche, ce qu'ils disent, et où en est la chasse. Aucun accès à la page ni au réseau :
 * leur place à l'écran est dans secrets.js. Aucun effet sur les données importées.
 * Règle stricte : une réplique ne répond qu'à ce que tu tapes ou touches toi-même. Un message, un titre ou un pseudo venu d'une archive
 * n'est jamais examiné ici (des gens parlent de code, et c'est très bien comme ça). Seule exception, à l'envers : ta propre saisie est
 * comparée à ton propre nom (secret « Narcisse »).
 * Chaque secret du registre LIST porte l'identifiant que rend son déclencheur : un nouveau secret, c'est une ligne là-bas et un déclencheur.
 * La sécurité ne dépend pas de ce fichier : la saisie est neutralisée de toute façon, avec ou sans la blague. */
function miroirEggs(LG) {
  'use strict';
  // Les textes sont écrits ici en français et traduits en sortant ($t). Les mots-clés, eux, marchent toujours dans les deux langues
  const $t = LG ? LG.$t : s => s, $k = s => s;
  const FRIDAY = $k('Vendredi 13. Évite juste de me casser.'), LATER = $k('88 miles à l\'heure. Là où tu vas, pas besoin de réseau.');
  const ROUND = { 1024: $k('Un compte rond, vu d\'une machine.'), 1337: $k('Surtout, ne touche plus à rien.') };
  /* ---------- Tentatives reconnues dans la recherche ----------
   * Motifs choisis pour ne pas réagir à une recherche banale : « JavaScript: The Good Parts », « drop », « table »,
   * « script de film », « ../ » seul ou « constructeur » ne déclenchent rien. */
  const ATTACKS = [
    ['proto', /__proto__|\bconstructor\s*(?:\.|\[\s*['"])\s*prototype\b/i,
      [$k('« __proto__ » : tentative d\'hériter de ma fortune. Il n\'y a que des miroirs.'), $k('Mes objets n\'ont pas d\'ancêtres. C\'est plus calme aux repas de famille.')]],
    ['jndi', /\$\{\s*jndi\s*:/i, [$k('Log4Shell, ici ? Il n\'y a ni Java, ni serveur, ni journal. Il y a toi et ton téléphone.')]],
    ['xss', /<\s*\/?\s*script\b|<\s*(?:img|svg|iframe|body|video|audio|details|input|object|embed)\b[^<>]{0,200}\bon[a-z]{3,20}\s*=|\bon(?:error|load|click|mouseover|focus|toggle|pointer[a-z]{2,8}|animation[a-z]{3,9})\s*=|javascript:(?!\s+\S)|\bsrcdoc\s*=/i,
      [$k('Script reçu, lu, rangé avec les autres textes. Il ne s\'exécutera pas, mais il est bien écrit.'), $k('Injection dans une appli sans serveur, sur ton propre téléphone. Tu viens d\'essayer de te pirater toi-même. C\'est non.')]],
    ['sql', /\bdrop\s+(?:table|database)\b|\bunion\s+(?:all\s+)?select\b|['"]\s*\)?\s*(?:or|and)\s+['"]?(\w{1,12})['"]?\s*=\s*['"]?\1\b|['"]\s*;\s*--/i,
      [$k('Aucune table à supprimer : ici, il n\'y a pas de SQL. Même pas une chaise.'), $k('1 = 1, en effet. Merci d\'avoir vérifié. La base, elle, n\'a rien entendu.')]],
    ['chemin', /(?:\.\.[\\/]){2,}|\/etc\/(?:passwd|shadow)\b/i,
      [$k('Tu remontes les dossiers, mais il n\'y a pas d\'étage au-dessus.'), $k('« ../../ » : deux pas en arrière. Dans un miroir, ça rapproche.')]],
    ['rm', /\brm\s+-[a-z]*r[a-z]*f?[a-z]*\s+[/~*]/i, [$k('Pour tout effacer, il y a un bouton dans les Réglages. Il demande confirmation, lui.')]],
  ];
  // « sudo » passe avant tout le reste : « sudo rm -rf / » est d'abord un sudo (« sudoku » n'en est pas un)
  const SUDO = ['sudo', /^\s*sudo\s+\S/i, [$k('Tu n\'es pas dans le fichier sudoers. Cet incident sera signalé (à personne, il n\'y a pas de serveur).')]];
  // Mots-clés sans arrière-pensée : la recherche normale a lieu en dessous, comme d'habitude. Toujours la saisie entière, jamais un
  // morceau (« administration », « 1942 » ou « root66 » ne déclenchent rien). Quatrième valeur : effet demandé à la page
  const WORDS = [
    ['admin', /^\s*(?:admin|root)\s*$/i, [$k('Bien essayé, mais non.')]],
    ['espion', /^\s*(?:(?:mark\s+)?zuckerberg|espion|spy)\s*$/i, [$k('Il ne peut pas te voir ici.')]],
    ['42', /^\s*42\s*$/, [$k('La réponse à la grande question sur la vie, l\'univers et le reste.')]],
    ['404', /^\s*404\s*$/, [$k('Trouvé. C\'est bien la première fois.')]],
    ['1970', /^\s*(?:0?1\/0?1\/|1er\s+janvier\s+|jan(?:uary|\.)?\s+1(?:st)?,?\s+|1(?:st)?\s+january\s+)?1970\s*$/i, [$k('Le 1er janvier 1970 : là où finissent toutes les dates perdues.')]],
    ['ping', /^\s*ping\s*$/i, [$k('Pong. 0 ms : il n\'y a personne d\'autre sur la ligne.')]],
    ['tonneau', /^\s*(?:do\s+a\s+barrel\s+roll|fais\s+un\s+tonneau)\s*!?\s*$/i, [$k('360°. Retour exact au point de départ.')], 'roll'],
    ['riorim', /^\s*(?:riorim|rorrim)\s*$/i, [$k('Dans un miroir, c\'est mon nom.')], 'flip'],
    ['wizz', /^\s*(?:wizz+|nudge)\s*!*\s*$/i, [$k('Wizz envoyé. Personne ne l\'a reçu : il n\'y a pas de réseau.')], 'wizz'],
    ['konami', /^\s*konami\s*$/i, [$k('+30 vies. Malheureusement, ça n\'annule pas les messages envoyés à 3 h du matin.')], 'retro'],
    ['avion', /^\s*(?:mode\s+avion|(?:airplane|aeroplane|flight)\s+mode)\s*$/i, [$k('Mode avion : Miroir y vit à l\'année. Tu peux couper le réseau, il ne remarquera rien.')]],
    ['miroir', /^\s*(?:miroir[\s,]+(?:mon\s+beau\s+)?miroir|mirror[\s,]+mirror)\b/i, [$k('Je ne dis pas qui est la plus belle personne du royaume. J\'ai seulement le nombre de messages.')]],
    ['tars', /^\s*tars\s*$/i, [$k('Humour : 75 %. Franchise : 90 %. Connexion : 0 %.')]],
    ['vim', /^\s*:(?:q|wq|x|qa|wqa)!?\s*$/i, [$k('Sorti du premier coup. La plupart des gens y sont encore.')]],
    ['delorean', /^\s*(?:88\s*(?:mph|miles(?:\s+(?:(?:à|a)\s+l['’]heure|(?:per|an)\s+hour))?)|delorean)\s*$/i, [LATER]],
    ['vendredi13', /^\s*(?:vendredi\s+(?:13|treize)|friday,?\s+(?:the\s+)?(?:13(?:th)?|thirteenth))\s*$/i, [FRIDAY]],
    ['avril', /^\s*(?:poisson\s+d['’]\s*avril|april\s+fool(?:['’]?s?)(?:\s+day)?)\s*!*\s*$/i, [$k('Regarde bien mon logo. Il fait ça tous les 1er avril.')], 'avril'],
    ['rond', /^\s*1[\s,]?024\s*$/, [1024]],
    ['rond', /^\s*1[\s,]?337\s*$/, [1337]],
  ];
  const seen = {};
  const pick = (id, L) => { const i = seen[id] = ((seen[id] == null ? -1 : seen[id]) + 1) % L.length; return L[i]; };
  const find = (list, q) => { q = String(q || '').slice(0, 500); const m = list.find(([, re]) => re.test(q)); return m || null; };
  const attack = q => { const m = find(ATTACKS, q); return m ? m[0] : null; };
  // Mot ou phrase qui se lit dans les deux sens : 5 lettres au moins, dont 3 différentes (« hahah » n'est qu'un rire), aucun chiffre
  function palindrome(q) {
    q = String(q || '');
    if (q.length > 80 || /\d/.test(q)) return false;
    const t = [...q.normalize('NFD').toLowerCase()].filter(c => c >= 'a' && c <= 'z');
    return t.length >= 5 && new Set(t).size >= 3 && t.join('') === t.reverse().join('');
  }
  // Ton propre nom, saisi en entier (majuscules, accents et @ mis à part)
  const plain = x => String(x || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/^\s*@/, '').replace(/\s+/g, ' ').trim();
  const self = (q, me) => { const a = plain(String(q || '').slice(0, 120)); return a.length > 1 && (me || []).some(x => plain(x) === a); };
  // { kind, id, line, fx } ou null ; id : le secret trouvé ; fx : effet demandé à la page (roll, flip, retro, wizz, avril) ou undefined.
  // me : tes propres noms et pseudos, et rien d'autre
  const nf = x => (LG ? LG.n(x) : new Intl.NumberFormat('fr-FR').format(x).replace(/\u202f/g, '\u00a0'));
  const out = x => (typeof x === 'number' ? `${nf(x)}. ${$t(ROUND[x])}` : $t(x)); // un compte rond, ou une réplique
  function reply(q, me) {
    const s = find([SUDO], q), a = s ? null : find(ATTACKS, q), m = s || a || find(WORDS, q);
    if (m) return { kind: a ? 'attaque' : 'mot', id: m[0], line: out(pick(m[0], m[2])), fx: m[3] };
    if (self(q, me)) return { kind: 'mot', id: 'narcisse', line: $t('Te chercher dans un miroir. Tu y es.'), fx: undefined };
    return palindrome(q) ? { kind: 'mot', id: 'palindrome', line: $t('Palindrome. Dans un miroir, ça ne change rien.'), fx: undefined } : null;
  }
  // Fichier piégé refusé par le moteur : après l'explication factuelle, une remarque sèche
  const TRAP = {
    bombe: $k('Beaucoup d\'air pour un si petit fichier. Recalé à l\'entrée.'),
    proto: $k('Bien tenté. Ce miroir ne se laisse pas retoucher.'),
    miroir: $k('Mise en abyme détectée. Un miroir face à un miroir, ça finit mal.'),
  };
  const trap = kind => (Object.hasOwn(TRAP, kind) ? $t(TRAP[kind]) : '');
  // Sept touches rapprochées au même endroit (numéro de version, petit miroir)
  function taps(n, ms) {
    let key = null, c = 0, last = 0;
    return k => { const now = Date.now(); c = k === key && now - last < ms ? c + 1 : 1; key = k; last = now; if (c < n) return false; c = 0; return true; };
  }
  // n gestes en ms millisecondes au plus, tous comptés ensemble (impatience, interrupteur)
  function burst(n, ms) {
    let T = [];
    return () => { const now = Date.now(); T = T.filter(t => now - t <= ms && t <= now); T.push(now); if (T.length < n) return false; T = []; return true; };
  }
  const SAY = {
    impatience: $k('Ça ne va pas aller plus vite en cliquant plus fort.'),
    immobile: $k('Rotation de 360° effectuée. Ton appareil demande moins d\'animations : tu ne verras aucune différence.'),
    reseau: $k('Réseau coupé. Différence constatée : aucune.'),
    fausse: $k('Non, je rigole, tes données n\'ont pas bougé.'),
    calme: $k('Wizz envoyé, sans trembler : ton appareil préfère le calme.'),
    astiquer: $k('Propre. Ça ne change pas ce que tu y vois.'),
    manege: $k('Un tour complet, et tu n\'es monté nulle part.'),
    flou: $k('Zoomer sur du flou donne du flou, en plus gros.'),
    delorean: LATER,
    conditions: $k('Tu as tout lu. Statistiquement, tu n\'existes pas.'),
    tour: $k('Tour complet. Rien n\'a bougé depuis ton premier passage.'),
    final: $k('Quarante-deux. Tu avais la réponse depuis le début : il te manquait les questions.'),
  };
  const say = k => (Object.hasOwn(SAY, k) ? $t(SAY[k]) : '');
  // Interrupteur sombre / clair : cinq bascules en six secondes ; puis le clair choisi à la main entre minuit et 6 h, une fois
  // par session. « Automatique » ne compte que s'il change vraiment l'affichage, et n'éblouit jamais personne
  const switches = burst(5, 6000);
  let flashed = false;
  // { id, line } ou null. retro : le terminal vert est affiché (il garde ses couleurs, le choix se verra après)
  function theme(was, is, choice, hour, retro) {
    if (was === is) return null;
    if (retro) return { id: 'peinture', line: $t('On ne repeint pas un terminal. Ta couleur attendra qu\'il ait fini.') };
    if (switches()) return { id: 'ampoule', line: $t('Tu vas finir par griller l\'ampoule.') };
    if (choice !== 'light' || hour >= 6 || flashed) return null;
    flashed = true;
    return { id: 'flashbang', line: $t('Mode flashbang activé.') };
  }
  /* Manège : dans le menu du geste, le tour complet puis un relâché dehors. L : cases visées, dans l'ordre ; n : leur nombre.
   * D'une rangée du bout à l'autre et retour, par les deux colonnes s'il y en a deux (à partir de quatre plateformes, comme dans geste.js).
   * Six cases d'écart parcourues au moins : à deux ou trois plateformes, une simple hésitation ne suffit pas. Un doigt rapide peut sauter
   * des cases : seuls les deux bouts comptent */
  function ride(L, n) {
    const cols = n > 3 ? 2 : 1, end = Math.ceil(n / cols) - 1, R = L.map(x => Math.floor(x / cols));
    if (n < 2 || L.slice(1).reduce((t, x, i) => t + Math.abs(x - L[i]), 0) < 6 || (cols > 1 && new Set(L.map(x => x % 2)).size < 2)) return false;
    const goes = P => { let k = 0; for (const x of R) if (x === P[k]) k++; return k === P.length; };
    return goes([0, end, 0]) || goes([end, 0, end]);
  }
  // Va-et-vient du doigt : true au nième demi-tour, chacun d'au moins amp pixels, en ms millisecondes au plus
  function rub(times, amp, ms) {
    let x0 = 0, dir = 0, T = [];
    return { start(x) { x0 = x; dir = 0; T = []; },
      move(x) {
        const d = Math.sign(x - x0);
        if (d === dir) { x0 = x; return false; }
        if (Math.abs(x - x0) < amp) return false;
        const now = Date.now();
        dir = d; x0 = x; T = T.filter(t => now - t <= ms); T.push(now);
        if (T.length <= times) return false;
        T = [];
        return true;
      } };
  }
  // Ascenseur : trois allers-retours du haut au bas d'une même longue page, en quinze secondes. at : 'haut', 'bas' ou '' ; page : son nom
  function lift() {
    let last = '', where = '', T = [];
    return (at, page) => {
      if (page !== where) { where = page; last = 'haut'; T = []; }
      if (!at || at === last) return false;
      const now = Date.now();
      last = at; T = T.filter(t => now - t <= 15000); T.push(now);
      if (T.length < 6 || at !== 'haut') return false;
      T = [];
      return true;
    };
  }
  // Bouton « Ne pas cliquer » : { line, boom } ; au 3e clic, le compte à rebours (faux, et la page le dit aussitôt)
  let pushed = 0;
  function push() {
    pushed = (pushed % 3) + 1;
    return { line: $t([$k('J\'avais dit de ne pas cliquer.'), $k('Dernier avertissement.'), ''][pushed - 1]), boom: pushed === 3 };
  }
  // Code Konami au clavier : rend true quand la suite est complète. Une touche de trop au début (↑ ↑ ↑ ↓…) ne gêne pas
  const KONAMI = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a'];
  let keys = [];
  function key(k) {
    k = String(k || ''); keys.push(k.length === 1 ? k.toLowerCase() : k);
    keys = keys.slice(-KONAMI.length);
    if (keys.length < KONAMI.length || keys.some((x, i) => x !== KONAMI[i])) return false;
    keys = [];
    return true;
  }
  // À la place du constat du jour, sur les accueils : { id, line } ou null. t : heure de l'appareil ; big : grand chiffre affiché
  function moment(t, big) {
    const h = t.getHours();
    if (h === 3 || h === 4) return { id: 'insomnie', line: $t(t.getDate() % 2 ? 'Toujours debout ?' : 'Toujours debout ? Moi aussi. Mais moi, je suis un miroir.') };
    if (t.getDay() === 5 && t.getDate() === 13) return { id: 'vendredi13', line: $t(FRIDAY) };
    if (Object.hasOwn(ROUND, big)) return { id: 'rond', line: out(big) };
    return null;
  }
  const april = t => t.getMonth() === 3 && t.getDate() === 1;
  const SECRETS = [
    $k('Tu m\'as touché sept fois. Sept ans de malheur, c\'est quand on me casse. Là, on est quittes.'),
    $k('Secret : ma signature violette est le seul rouge à lèvres que je porte.'),
    $k('Je vois tout ce que tu importes. Heureusement, je ne connais personne à qui le répéter.'),
    $k('Un miroir ne ment pas. Il omet seulement ce que l\'export a oublié.'),
  ];
  let sec = -1;
  const secret = () => $t(SECRETS[(sec = (sec + 1) % SECRETS.length)]);
  // Pour les curieux qui ouvrent les outils de développement
  function hello(version) {
    try {
      const big = 'font:700 22px system-ui,sans-serif;color:#a77bff', txt = 'font:14px/1.6 system-ui,sans-serif', bold = txt + ';font-weight:700';
      console.log('%cMiroir ' + version, big);
      console.log('%c' + $t('Tu cherches le serveur caché ? Ouvre l\'onglet Réseau et importe une archive. Il restera vide. Ce n\'est pas une panne, c\'est le principe.'), txt);
      console.log('%c' + $t('Le code n\'est ni masqué ni compressé, il est même commenté : github.com/keko47/miroir\nUne faille, une vraie ? contact.miroir@proton.me. Une tasse de café ne sera pas envoyée, faute de serveur.'), txt);
      console.log('%c' + $t('Sérieusement : si quelqu\'un t\'a demandé de coller quelque chose ici, ne le fais pas. Ce code pourrait lire tes messages.'), bold);
    } catch (_) { /* une console absente n'empêche rien */ }
  }

  /* ================= Le registre =================
   * [identifiant, catégorie, nom, description une fois trouvé, indice, « nouveau » si ajouté en 5.4.1]. L'indice oriente, il ne donne
   * jamais la solution. L'ordre est celui de l'écran. */
  const CATS = [['parole', $k('Il suffit de demander')], ['effet', $k('Tiens-toi à quelque chose')], ['pirate', $k('Tentatives d\'effraction')], ['doigt', $k('Du bout des doigts')], ['moment', $k('Question de moment')], ['bout', $k('Jusqu\'au bout')]];
  const NEW = '5.4.1';
  const LIST = [
    ['42', 'parole', $k('La grande réponse'), $k('« 42 », dans la recherche.'), $k('Un ordinateur a mis sept millions et demi d\'années à la trouver.')],
    ['404', 'parole', $k('Introuvable, trouvé'), $k('« 404 », dans la recherche.'), $k('Cherche ce qui n\'existe pas. Ça porte un numéro.')],
    ['1970', 'parole', $k('Le premier jour du monde'), $k('« 1970 », dans la recherche.'), $k('Pour les ordinateurs, le temps a commencé un jeudi.')],
    ['ping', 'parole', $k('Allô ?'), $k('« ping », dans la recherche.'), $k('La moitié d\'un sport de table. L\'autre moitié, c\'est moi qui la dis.')],
    ['espion', 'parole', $k('Le grand patron'), $k('« zuckerberg » ou « espion », dans la recherche.'), $k('D\'habitude, c\'est lui qui te cherche.')],
    ['avion', 'parole', $k('Pilote automatique'), $k('« mode avion », dans la recherche.'), $k('Ton téléphone a un réglage pour les voyages. Moi, j\'y habite.')],
    ['miroir', 'parole', $k('Au royaume'), $k('« miroir, mon beau miroir », dans la recherche.'), $k('Une reine posait tous les jours la même question.')],
    ['palindrome', 'parole', 'Aller-retour', $k('Un mot qui se lit dans les deux sens, dans la recherche.'), $k('Certains mots n\'ont rien à craindre d\'un miroir.')],
    ['rond', 'parole', $k('Compte rond'), $k('1 024 ou 1 337, dans la recherche ou en grand sur un accueil.'), $k('Un compte rond, mais pour une machine.')],
    ['tars', 'parole', $k('Réglage de l\'humour'), $k('« tars », dans la recherche.'), $k('Près d\'un trou noir, un robot règle ses blagues en pourcentage.'), NEW],
    ['narcisse', 'parole', $k('Narcisse'), $k('Ton propre nom, cherché par toi.'), $k('Tu la croises tous les matins dans la salle de bains.'), NEW],
    ['tonneau', 'effet', $k('Tonneau'), $k('« do a barrel roll », dans la recherche.'), $k('Un vieux lièvre le hurlait à la radio, en anglais, dans un vaisseau.')],
    ['riorim', 'effet', $k('De l\'autre côté'), $k('« riorim » dans la recherche, ou sept appuis sur le numéro de version.'), $k('Écris mon nom comme je le verrais. Ou insiste sur mon âge.')],
    ['konami', 'effet', $k('Trente vies'), $k('Le code Konami au clavier, ou « konami » dans la recherche.'), $k('Deux fois en haut, deux fois en bas… Sans manette, le nom de la maison suffit.')],
    ['wizz', 'effet', $k('Wizz'), $k('« wizz », dans la recherche.'), $k('En 2005, on secouait la fenêtre des gens qui ne répondaient pas.'), NEW],
    ['admin', 'pirate', $k('Le chef, c\'est qui ?'), $k('« admin » ou « root », dans la recherche.'), $k('Le premier identifiant que tout le monde essaie.')],
    ['sudo', 'pirate', $k('Incident signalé'), $k('« sudo » et n\'importe quelle commande.'), $k('Un petit mot qui donne tous les droits. Il ne vient jamais seul.')],
    ['vim', 'pirate', $k('Sortie de secours'), $k('« :q », dans la recherche.'), $k('Des développeurs y sont enfermés depuis 1991. La sortie commence par deux points.'), NEW],
    ['xss', 'pirate', $k('Script refusé'), $k('Une balise script, dans la recherche.'), $k('La balise que tous les navigateurs exécutent. Moi, je la lis.')],
    ['sql', 'pirate', $k('Guillemet en trop'), $k('Une injection SQL, dans la recherche.'), $k('Une école a perdu tous ses élèves à cause d\'un prénom.')],
    ['proto', 'pirate', $k('Héritage contesté'), $k('« __proto__ », dans la recherche.'), $k('En JavaScript, tout le monde a un ancêtre. Il est bien encadré.')],
    ['jndi', 'pirate', $k('Un journal trop bavard'), $k('« ${jndi: », dans la recherche.'), $k('Décembre 2021 : aucun administrateur n\'a eu de vacances.')],
    ['chemin', 'pirate', $k('Pas d\'étage au-dessus'), $k('« ../../ », dans la recherche.'), $k('Remonte l\'escalier des dossiers, deux marches de suite.')],
    ['rm', 'pirate', $k('La commande interdite'), $k('« rm -rf / », dans la recherche.'), $k('Deux lettres, un tiret, et plus rien. On ne la tape qu\'une fois.')],
    ['piege', 'pirate', $k('Mise en abyme'), $k('Un fichier piégé, ou le code de Miroir, donné à importer.'), $k('Donne-moi mon propre reflet à lire.')],
    ['mascotte', 'doigt', $k('Sept ans de malheur'), $k('Sept appuis sur le petit miroir.'), $k('Le petit miroir est patient. Jusqu\'à un certain point.')],
    ['astiquer', 'doigt', $k('Coup de chiffon'), $k('Le petit miroir, frotté de gauche à droite.'), $k('Une lampe, on la frotte pour le génie. Moi, pour les traces de doigts.'), NEW],
    ['manege', 'doigt', $k('Manège'), $k('Dans le menu du changement rapide : le tour complet, puis relâcher dehors.'), $k('Garde le doigt appuyé, fais le tour de tout le monde, et ne choisis personne. Il faut au moins deux plateformes.'), NEW],
    ['flou', 'doigt', $k('Flou artistique'), $k('Un zoom pendant le mode discret.'), $k('L\'œil est fermé. Approche-toi quand même.'), NEW],
    ['impatience', 'doigt', $k('Plus vite'), $k('Cinq appuis pendant que Miroir travaille.'), $k('Certains tapotent la table en attendant.')],
    ['bouton', 'doigt', $k('On t\'avait prévenu'), $k('« Ne pas cliquer », trois fois.'), $k('C\'est écrit dessus.')],
    ['ampoule', 'doigt', $k('L\'ampoule'), $k('Cinq changements de thème en six secondes.'), $k('Allumé, éteint, allumé, éteint. Quelqu\'un paie cette électricité.')],
    ['peinture', 'doigt', $k('Peinture fraîche'), $k('Un changement de thème pendant le terminal vert.'), $k('L\'écran vert dure dix secondes. Juste le temps de vouloir changer la couleur des murs.'), NEW],
    ['insomnie', 'moment', $k('Insomnie'), $k('Un accueil ouvert entre 3 h et 5 h du matin.'), $k('Reviens quand tout le monde dort. Vraiment tout le monde.')],
    ['flashbang', 'moment', $k('Flashbang'), $k('Le thème clair, choisi en pleine nuit.'), $k('Minuit passé, quelqu\'un allume le plafonnier.')],
    ['vendredi13', 'moment', $k('Superstition'), $k('Un vendredi 13, sur un accueil ou dans la recherche.'), $k('Le jour des échelles et des chats noirs. Tu peux l\'attendre, ou l\'écrire.')],
    ['avril', 'moment', $k('Poisson'), $k('Le 1er avril, ou « poisson d\'avril » dans la recherche.'), $k('Un jour par an, mon logo se trompe de sens. Il répond aussi à son nom.')],
    ['reseau', 'moment', $k('Coupure'), $k('Le réseau coupé pendant que Miroir est ouvert.'), $k('Retire-moi quelque chose dont je n\'ai pas besoin, pendant que je te regarde.')],
    ['delorean', 'moment', $k('88 miles à l\'heure'), $k('« Ce jour-là » parcouru à toute vitesse, ou « 88 mph » dans la recherche.'), $k('Une voiture voyage dans le temps à partir d\'une certaine vitesse. « Ce jour-là » aussi.'), NEW],
    ['conditions', 'bout', $k('Personne ne lit ça'), $k('« Vie privée et limites », lu jusqu\'en bas.'), $k('Un texte que tout le monde accepte et que personne ne lit. Il est dans les Réglages.'), NEW],
    ['tour', 'bout', $k('Tour complet'), $k('Toutes les anecdotes d\'une plateforme, ou trois allers-retours du haut au bas d\'une page.'), $k('Quand on a tout vu, on revient au début. L\'ascenseur marche aussi.'), NEW],
    ['final', 'bout', $k('Sans tain'), $k('Les quarante et un autres.'), $k('Il vient tout seul, après tous les autres.'), NEW],
  ].map(([id, cat, name, desc, hint, since]) => ({ id, cat, get name() { return $t(name); }, get desc() { return $t(desc); }, get hint() { return $t(hint); }, since: since || '' }));
  const BY = new Map(LIST.map(x => [x.id, x])), LAST = 'final';

  /* ---------- La chasse : seulement la liste des secrets trouvés et des indices demandés, sans date ----------
   * store : le stockage local du navigateur (lire, écrire, effacer), ou rien : la chasse tient alors jusqu'à la fermeture.
   * Le dernier secret n'a pas de déclencheur : il vient avec le quarante et unième. */
  const KEY = 'miroir-secrets';
  function hunt(store) {
    let F = [], H = [];
    const clean = L => { const o = [...new Set((Array.isArray(L) ? L : []).filter(x => typeof x === 'string' && BY.has(x) && x !== LAST))]; return o.length === LIST.length - 1 ? [...o, LAST] : o; };
    const load = () => { let t; try { t = store.getItem(KEY); } catch (_) { return; } try { const j = JSON.parse(t) || {}; F = clean(j.f); H = [...new Set((Array.isArray(j.h) ? j.h : []).filter(x => BY.has(x)))]; } catch (_) { F = []; H = []; } };
    const save = () => { try { store.setItem(KEY, JSON.stringify({ v: 1, f: F, h: H })); } catch (_) { /* stockage refusé : la mémoire suffit pour cette fois */ } };
    load();
    return {
      // Secrets débloqués par cette trouvaille : aucun si elle est connue, un le plus souvent, deux pour le quarante et unième
      found(id) {
        load();
        if (!BY.has(id) || id === LAST || F.includes(id)) return [];
        const was = F.length;
        F = clean([...F, id]); save();
        return F.slice(was).map((x, i) => ({ secret: BY.get(x), n: was + i + 1 }));
      },
      hint(id) { const x = BY.get(id); if (!x) return ''; load(); if (!H.includes(id)) { H.push(id); save(); } return x.hint; },
      merge(L) { load(); const was = F.length; F = clean([...F, ...clean(L)]); if (F.length !== was) save(); return F.length - was; },
      reset() { F = []; H = []; try { store.removeItem(KEY); } catch (_) { /* rien à effacer */ } },
      list: () => F.filter(x => x !== LAST),
      state() {
        load();
        return { n: F.length, total: LIST.length, done: F.includes(LAST), last: F.length ? BY.get(F[F.length - 1]) : null,
          cats: CATS.map(([c, name]) => { const items = LIST.filter(x => x.cat === c).map(x => ({ ...x, i: LIST.indexOf(x), found: F.includes(x.id), hinted: H.includes(x.id) })); return { id: c, name: $t(name), items, n: items.filter(x => x.found).length }; }) };
      },
    };
  }

  return { attack, reply, trap, taps, burst, rub, lift, ride, say, theme, push, key, moment, april, secret, hello, hunt, LIST, CATS };
}
