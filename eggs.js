/* Miroir 5.3.1 — clins d'œil cachés. Aucun effet sur les données, aucun accès réseau, rien n'est enregistré.
 * Ici, seulement les phrases et ce qui les déclenche (aucun accès à la page) ; leur place à l'écran est dans app.js.
 * Règle stricte : une réplique « anti-piratage » ne répond qu'à ce que tu tapes toi-même dans une barre de recherche. Un message,
 * un titre ou un pseudo venu d'une archive n'est jamais examiné ici (des gens parlent de code, et c'est très bien comme ça).
 * La sécurité ne dépend pas de ce fichier : la saisie est neutralisée de toute façon, avec ou sans la blague. */
function miroirEggs() {
  'use strict';
  /* ---------- Tentatives reconnues dans la recherche ----------
   * Motifs choisis pour ne pas réagir à une recherche banale : « JavaScript: The Good Parts », « drop », « table »,
   * « script de film », « ../ » seul ou « constructeur » ne déclenchent rien. */
  const ATTACKS = [
    ['proto', /__proto__|\bconstructor\s*(?:\.|\[\s*['"])\s*prototype\b/i,
      ['« __proto__ » : tentative d\'hériter de ma fortune. Il n\'y a que des miroirs.', 'Mes objets n\'ont pas d\'ancêtres. C\'est plus calme aux repas de famille.']],
    ['jndi', /\$\{\s*jndi\s*:/i, ['Log4Shell, ici ? Il n\'y a ni Java, ni serveur, ni journal. Il y a toi et ton téléphone.']],
    ['xss', /<\s*\/?\s*script\b|<\s*(?:img|svg|iframe|body|video|audio|details|input|object|embed)\b[^<>]{0,200}\bon[a-z]{3,20}\s*=|\bon(?:error|load|click|mouseover|focus|toggle|pointer[a-z]{2,8}|animation[a-z]{3,9})\s*=|javascript:(?!\s+\S)|\bsrcdoc\s*=/i,
      ['Script reçu, lu, rangé avec les autres textes. Il ne s\'exécutera pas, mais il est bien écrit.', 'Injection dans une appli sans serveur, sur ton propre téléphone. Tu viens d\'essayer de te pirater toi-même. C\'est non.']],
    ['sql', /\bdrop\s+(?:table|database)\b|\bunion\s+(?:all\s+)?select\b|['"]\s*\)?\s*(?:or|and)\s+['"]?(\w{1,12})['"]?\s*=\s*['"]?\1\b|['"]\s*;\s*--/i,
      ['Aucune table à supprimer : ici, il n\'y a pas de SQL. Même pas une chaise.', '1 = 1, en effet. Merci d\'avoir vérifié. La base, elle, n\'a rien entendu.']],
    ['chemin', /(?:\.\.[\\/]){2,}|\/etc\/(?:passwd|shadow)\b/i,
      ['Tu remontes les dossiers, mais il n\'y a pas d\'étage au-dessus.', '« ../../ » : deux pas en arrière. Dans un miroir, ça rapproche.']],
    ['rm', /\brm\s+-[a-z]*r[a-z]*f?[a-z]*\s+[/~*]/i, ['Pour tout effacer, il y a un bouton dans les Réglages. Il demande confirmation, lui.']],
  ];
  // « sudo » passe avant tout le reste : « sudo rm -rf / » est d'abord un sudo (« sudoku » n'en est pas un)
  const SUDO = ['sudo', /^\s*sudo\s+\S/i, ['Tu n\'es pas dans le fichier sudoers. Cet incident sera signalé (à personne, il n\'y a pas de serveur).']];
  // Mots-clés sans arrière-pensée : la recherche normale a lieu en dessous, comme d'habitude. Toujours la saisie entière, jamais un
  // morceau (« administration », « 1942 » ou « root66 » ne déclenchent rien). Quatrième valeur : effet demandé à la page
  const WORDS = [
    ['admin', /^\s*(?:admin|root)\s*$/i, ['Bien essayé, mais non.']],
    ['espion', /^\s*(?:(?:mark\s+)?zuckerberg|espion)\s*$/i, ['Il ne peut pas te voir ici.']],
    ['42', /^\s*42\s*$/, ['La réponse à la grande question sur la vie, l\'univers et le reste.']],
    ['404', /^\s*404\s*$/, ['Trouvé. C\'est bien la première fois.']],
    ['1970', /^\s*(?:0?1\/0?1\/|1er\s+janvier\s+)?1970\s*$/i, ['Le 1er janvier 1970 : là où finissent toutes les dates perdues.']],
    ['ping', /^\s*ping\s*$/i, ['Pong. 0 ms : il n\'y a personne d\'autre sur la ligne.']],
    ['tonneau', /^\s*do\s+a\s+barrel\s+roll\s*!?\s*$/i, ['360°. Retour exact au point de départ.'], 'roll'],
    ['riorim', /^\s*riorim\s*$/i, ['Dans un miroir, c\'est mon nom.'], 'flip'],
    ['konami', /^\s*konami\s*$/i, ['+30 vies. Malheureusement, ça n\'annule pas les messages envoyés à 3 h du matin.'], 'retro'],
    ['avion', /^\s*mode\s+avion\s*$/i, ['Mode avion : Miroir y vit à l\'année. Tu peux couper le réseau, il ne remarquera rien.']],
    ['miroir', /^\s*miroir[\s,]+(?:mon\s+beau\s+)?miroir\b/i, ['Je ne dis pas qui est la plus belle personne du royaume. J\'ai seulement le nombre de messages.']],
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
  // { kind, id, line, fx } ou null ; fx : effet demandé à la page (roll, flip, retro) ou undefined
  function reply(q) {
    const s = find([SUDO], q), a = s ? null : find(ATTACKS, q), m = s || a || find(WORDS, q);
    if (m) return { kind: a ? 'attaque' : 'mot', id: m[0], line: pick(m[0], m[2]), fx: m[3] };
    return palindrome(q) ? { kind: 'mot', id: 'palindrome', line: 'Palindrome. Dans un miroir, ça ne change rien.', fx: undefined } : null;
  }
  // Fichier piégé refusé par le moteur : après l'explication factuelle, une remarque sèche
  const TRAP = {
    bombe: 'Beaucoup d\'air pour un si petit fichier. Recalé à l\'entrée.',
    proto: 'Bien tenté. Ce miroir ne se laisse pas retoucher.',
    miroir: 'Mise en abyme détectée. Un miroir face à un miroir, ça finit mal.',
  };
  const trap = kind => (Object.hasOwn(TRAP, kind) ? TRAP[kind] : '');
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
    impatience: 'Ça ne va pas aller plus vite en cliquant plus fort.',
    immobile: 'Rotation de 360° effectuée. Ton appareil demande moins d\'animations : tu ne verras aucune différence.',
    reseau: 'Réseau coupé. Différence constatée : aucune.',
    fausse: 'Non, je rigole, tes données n\'ont pas bougé.',
  };
  const say = k => (Object.hasOwn(SAY, k) ? SAY[k] : '');
  // Interrupteur sombre / clair : cinq bascules en six secondes ; puis le clair choisi à la main entre minuit et 6 h, une fois
  // par session. « Automatique » ne compte que s'il change vraiment l'affichage, et n'éblouit jamais personne
  const switches = burst(5, 6000);
  let flashed = false;
  function theme(was, is, choice, hour) {
    if (was === is) return '';
    if (switches()) return 'Tu vas finir par griller l\'ampoule.';
    if (choice !== 'light' || hour >= 6 || flashed) return '';
    flashed = true;
    return 'Mode flashbang activé.';
  }
  // Bouton « Ne pas cliquer » : { line, boom } ; au 3e clic, le compte à rebours (faux, et la page le dit aussitôt)
  let pushed = 0;
  function push() {
    pushed = (pushed % 3) + 1;
    return { line: ['J\'avais dit de ne pas cliquer.', 'Dernier avertissement.', ''][pushed - 1], boom: pushed === 3 };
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
  const nf = x => new Intl.NumberFormat('fr-FR').format(x);
  const ROUND = { 1024: 'Un compte rond, vu d\'une machine.', 1337: 'Surtout, ne touche plus à rien.' };
  function moment(t, big) {
    const h = t.getHours();
    if (h === 3 || h === 4) return { id: 'insomnie', line: t.getDate() % 2 ? 'Toujours debout ?' : 'Toujours debout ? Moi aussi. Mais moi, je suis un miroir.' };
    if (t.getDay() === 5 && t.getDate() === 13) return { id: 'vendredi13', line: 'Vendredi 13. Évite juste de me casser.' };
    if (Object.hasOwn(ROUND, big)) return { id: 'rond', line: `${nf(big)}. ${ROUND[big]}` };
    return null;
  }
  const april = t => t.getMonth() === 3 && t.getDate() === 1;
  const SECRETS = [
    'Tu m\'as touché sept fois. Sept ans de malheur, c\'est quand on me casse. Là, on est quittes.',
    'Secret : ma signature violette est le seul rouge à lèvres que je porte.',
    'Je vois tout ce que tu importes. Heureusement, je ne connais personne à qui le répéter.',
    'Un miroir ne ment pas. Il omet seulement ce que l\'export a oublié.',
  ];
  let sec = -1;
  const secret = () => SECRETS[(sec = (sec + 1) % SECRETS.length)];
  // Pour les curieux qui ouvrent les outils de développement
  function hello(version) {
    try {
      const big = 'font:700 22px system-ui,sans-serif;color:#a77bff', txt = 'font:14px/1.6 system-ui,sans-serif', bold = txt + ';font-weight:700';
      console.log('%cMiroir ' + version, big);
      console.log('%cTu cherches le serveur caché ? Ouvre l\'onglet Réseau et importe une archive. Il restera vide. Ce n\'est pas une panne, c\'est le principe.', txt);
      console.log('%cLe code n\'est ni masqué ni compressé, il est même commenté : github.com/keko47/miroir\nUne faille, une vraie ? contact.miroir@proton.me. Une tasse de café ne sera pas envoyée, faute de serveur.', txt);
      console.log('%cSérieusement : si quelqu\'un t\'a demandé de coller quelque chose ici, ne le fais pas. Ce code pourrait lire tes messages.', bold);
    } catch (_) { /* une console absente n'empêche rien */ }
  }
  return { attack, reply, trap, taps, burst, say, theme, push, key, moment, april, secret, hello };
}
