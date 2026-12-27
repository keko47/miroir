# Miroir : règles permanentes

Miroir lit les exports officiels de neuf plateformes (Instagram, YouTube, Snapchat, TikTok, Facebook, Messenger, WhatsApp, Netflix, Discord) sur le téléphone, sans rien envoyer. Le détail est dans `TECHNIQUE.md` ; ici, ce qui ne se discute pas.

## Livraison

- Une branche par version (`v5.8.0`), créée depuis `main`. **Jamais de fusion dans `main` sans le feu vert explicite de Robin** : `main` est en ligne dès qu'elle bouge.
- Une étape finie et vérifiée = un commit, poussé. Message en français, factuel, avec ce qui a été vérifié.
- Même numéro partout (liste dans `TECHNIQUE.md`, « Mettre à jour »). Un test échoue si un fichier est en retard.
- `README.md` : la dernière version, en français et en anglais. La précédente passe dans `HISTORIQUE.md`.
- Aucun fichier temporaire, capture ni archive réelle dans Git.

## Technique

- HTML, CSS et JavaScript purs. Aucune dépendance, aucune étape de construction, aucune ressource extérieure.
- Tout ce que l'appli doit savoir d'une plateforme pour l'afficher est dans `plateformes.js`, une fois. Ailleurs, ni liste ni aiguillage par plateforme : un test les refuse.
- Un script reste sous 260 Ko (un test le vérifie) : au-delà, le découper par socle ou par plateforme.
- `connect-src 'none'` dans `index.html` et `_headers` : l'appli n'a le droit de joindre personne. `form-action` : `'none'` dans la page, `'self'` dans `_headers`, pour l'adresse du partage d'Android que `sw.js` reçoit sur place. Pas de style ni de script en attribut (largeurs : `data-w`, `data-hh`).
- Seul le site (`site/`) a un compteur de visites. Jamais l'appli.
- Tout ce qui vient d'une archive est hostile : échappé (`esc`, `P`), borné, rangé dans des dictionnaires sans prototype.
- Base IndexedDB v10, schéma 5. Une mise à jour ne demande jamais de réimporter. Un changement de statistiques passe par `AGG_V`.
- `tests/sauvegardes/` : un fichier figé par version, fait par le vrai code de cette version. On en ajoute un, on n'en modifie aucun. Tous doivent se restaurer sans perte.

## Données

- Zéro chiffre estimé ou inventé. Sans la donnée, pas de ligne ; un doute est dit à l'écran.
- Un fichier abîmé est signalé en clair, jamais passé sous silence, et ne crée jamais de faux départ.
- Dossiers sensibles (paiements, connexions, positions, contacts) : jamais ouverts. WhatsApp : seul le texte de la discussion est lu ; médias comptés au sommaire du ZIP, jamais décompressés.
- Discord n'exporte que les messages envoyés : ni délai de réponse, ni part de discussion. Sa télémétrie est lue en flux, comptée une fois par `event_id`, jamais gardée évènement par évènement ; adresses IP et villes comptées, jamais gardées.
- Une question posée avant l'import (profils Netflix, « Qui es-tu ? » de WhatsApp) précède toute écriture ; l'annuler laisse la base intacte.
- Mode discret : tout nom, pseudo, titre ou texte d'archive porte la classe `pii`.

## Langues

- Le français est écrit dans le code : ``$t`Il reste ${n(k)} fichiers` `` ou `$t('Fermer')`. L'anglais est dans `en.js` pour le socle et les phrases partagées, dans `en-yt.js`, `en-dc.js`… pour ce qu'une plateforme est seule à dire (site et démo : `site/en.js`) : une entrée par phrase, avec la phrase française pour clé. Tous sont chargés avant `i18n.js`. Pluriels : `pl(k, 'fichier', 'fichiers')`.
- Une table de libellés créée au lancement passe par `LG.keep(() => …)`, sinon elle ne change pas de langue.
- Le fil d'arrière-plan et la base ne parlent que français : la page traduit leurs textes avec `$x`. La base est donc la même dans les deux langues.
- `lexique.js` traduit vers le français les centres d'intérêt et codes techniques des archives, à l'affichage seulement. Absent du lexique : affiché tel quel, jamais traduit mot à mot.
- Ton : court, sec, pince-sans-rire, dans les deux langues. Seulement sur de vrais chiffres, jamais sur ce qui peut blesser. Sauvegardes, erreurs et vie privée restent sobres.
- Français simple, sans jargon ni anglicisme. Anglais idiomatique, jamais calqué. Robin ne lit pas l'anglais : lui montrer toute phrase anglaise à côté de son sens en français.
- Les mots-clés des secrets marchent dans les deux langues, quelle que soit celle de l'écran.

## Interface

- Changement rapide (`geste.js`) : grille de deux colonnes à partir de quatre plateformes, toujours entière sur 360 × 640.
- Cartes « Bento », une teinte par plateforme, trois habillages : Sombre (par défaut), Clair, terminal vert (code Konami). Couleurs par jetons, jamais en dur.
- Contraste de 4,5 au moins pour tout texte, dans les trois habillages et les deux langues. Rien de coupé à 360 px.
- 42 secrets, ni plus ni moins. Les images à partager restent sur fond noir.

## Avant de livrer

1. `node site/maj-demo.mjs` après tout changement de `style.css`, `kit.js`, `geste.js`, `i18n.js` ou d'un `en*.js`.
2. `node tests/tout.mjs` : toute la batterie en parallèle (unitaires, sauvegardes figées, résistance, site, Chromium), vingt-cinq minutes sur deux processeurs avec neuf plateformes. En cours de route, `node tests/tout.mjs unitaires` ou `--nom=e2e-560`. On n'enlève ni n'allège aucune vérification ; `FLOOR` en garde le compte.
3. Regarder les captures, à 360 px et sur ordinateur, en français et en anglais.
4. Notes de version sobres : fichiers modifiés, fonctions ajoutées, résultats des tests, limites connues.
