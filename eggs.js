/* Miroir 5.2.3 — clins d'œil cachés. Aucun effet sur les données, aucun accès réseau, rien n'est enregistré.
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
  // Mots-clés sans arrière-pensée : la recherche normale a lieu en dessous, comme d'habitude
  const WORDS = [
    ['avion', /^\s*mode\s+avion\s*$/i, ['Mode avion : Miroir y vit à l\'année. Tu peux couper le réseau, il ne remarquera rien.']],
    ['miroir', /^\s*miroir[\s,]+(?:mon\s+beau\s+)?miroir\b/i, ['Je ne dis pas qui est la plus belle personne du royaume. J\'ai seulement le nombre de messages.']],
  ];
  const seen = {};
  const pick = (id, L) => { const i = seen[id] = ((seen[id] == null ? -1 : seen[id]) + 1) % L.length; return L[i]; };
  const find = (list, q) => { q = String(q || '').slice(0, 500); const m = list.find(([, re]) => re.test(q)); return m || null; };
  const attack = q => { const m = find(ATTACKS, q); return m ? m[0] : null; };
  // { kind, id, line } ou null
  function reply(q) {
    const a = find(ATTACKS, q), m = a || find(WORDS, q);
    return m ? { kind: a ? 'attaque' : 'mot', id: m[0], line: pick(m[0], m[2]) } : null;
  }
  // Fichier piégé refusé par le moteur : après l'explication factuelle, une remarque sèche
  const TRAP = {
    bombe: 'Beaucoup d\'air pour un si petit fichier. Recalé à l\'entrée.',
    proto: 'Bien tenté. Ce miroir ne se laisse pas retoucher.',
  };
  const trap = kind => (Object.hasOwn(TRAP, kind) ? TRAP[kind] : '');
  // Sept touches rapprochées au même endroit (numéro de version, petit miroir)
  function taps(n, ms) {
    let key = null, c = 0, last = 0;
    return k => { const now = Date.now(); c = k === key && now - last < ms ? c + 1 : 1; key = k; last = now; if (c < n) return false; c = 0; return true; };
  }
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
  return { attack, reply, trap, taps, secret, hello };
}
