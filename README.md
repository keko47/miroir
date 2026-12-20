# Miroir

Application web installable (PWA) qui analyse les exports officiels de données Instagram (format JSON), entièrement sur le téléphone.

- **Confidentialité** : aucune connexion réseau autorisée (`connect-src 'none'` dans la politique de sécurité de `index.html`). Les archives sont lues par le navigateur, rien n'est envoyé.
- **Archives lourdes** : seul le sommaire de chaque ZIP est lu, puis uniquement les fichiers JSON. Les photos et vidéos ne sont jamais décompressées. ZIP64 (plus de 4 Go) géré. Les parties d'un export (`part-1`, `part-2`…) sont des ZIP indépendants, fusionnés par chemin, même importés à des moments différents.
- **Imports souples** :
  - « Depuis le début » : la liste d'abonnés devient un instantané daté ; arrivées et départs calculés entre deux instantanés.
  - « Période partielle » : la liste d'abonnés n'est pas utilisée pour les comparaisons (pas de faux départs).
  - L'activité (likes, commentaires, messages, historiques) est toujours fusionnée : chaque élément a une empreinte stable (conversation + seconde + rang pour un message, identifiant court de la publication pour un like), donc réimporter n'ajoute que les nouveautés. Un export plus ancien que le dernier importé ne remplace rien.
  - Les conversations gardent leur identité (et leurs liens manuels vers un pseudo) même si leur dossier change d'un export à l'autre.
- **Lecteur des formats Meta (V3)** : un seul lecteur (`lvPairs`) parcourt l'ancien format (`title`, `string_list_data`, `string_map_data`) comme le récent (`label_values` avec sous-blocs `dict`, listes `vec`, dates `timestamp_value` et blocs nommés `{ title, dict }` comme « Propriétaire » ou « Partenaire de marque ») sans perdre les libellés. L'auteur d'un like ou d'un enregistrement est lu dans « Propriétaire › Nom de profil », jamais dans son nom affiché ni chez un partenaire de marque. Un élément sans pseudo n'est plus jeté : il est gardé avec un auteur inconnu, compté dans les totaux, pas dans les classements de personnes, et il n'écrase jamais le même élément connu avec son auteur.
- **Fichiers à élément unique (3.0.1)** : Meta écrit un fichier qui ne contient qu'un élément sans liste autour ; il est lu comme un seul élément (`recordsOf`).
- **Relations (3.0.1)** : amis proches, bloqués, restreints, demandes envoyées et reçues, désabonnements récents, suggestions retirées et favoris sont reconnus par leur nom de fichier, emballés ou non.
- **Commentaires aimés (3.0.1)** : deux likes sur le même reel dans la même seconde sont gardés tous les deux ; seuls les doublons au contenu identique sont écartés.
- **Rapport de lecture (V3)** : pour chaque fichier, éléments lus, gardés, gardés sans pseudo, rejetés, distincts malgré la même seconde, doublons exacts, la structure anonymisée du premier élément (tous ses libellés) et l'inventaire des libellés sur un échantillon (chemin, nombre d'éléments, type de valeur ; jamais la valeur). Copiable pour signaler un format inconnu.
- **Rapport sans fuite (3.1)** : quand Meta prend une donnée comme libellé (identifiants, nom et pseudos sous « Services partagés » de `meta_account.json`, par exemple), elle est remplacée par `‹identifiant›`, `‹nom›`, `‹pseudo›`, `‹e-mail›`… Règles sans contexte (chiffres, @, adresses, pseudos, noms propres), plus les pseudos et noms connus de l'appli (comptes, abonnés, annuaire, conversations). Les liens externes deviennent « lien externe », sauf les plateformes connues (Facebook, Threads, YouTube…), et un lien Instagram ne garde jamais un segment de pseudo. Le masquage se fait à l'affichage et à la copie : les rapports enregistrés par les versions précédentes sont couverts sans réimport.
- **Historique entre exports (3.1)** : chaque export complet est un instantané exact. Relations › Historique : frise des instantanés avec arrivées et départs, comparaison de deux instantanés au choix, « partis puis revenus » (date d'abonnement postérieure à l'export précédent), désabonnements (date exacte quand Instagram l'a notée). La courbe d'accueil est la vraie : point exact à chaque instantané, fourchette [minimum certain, maximum possible] entre deux, minimum seul avant le premier ; rien n'est inventé. La fiche d'une personne montre ses périodes de présence. Calcul pur : `relHistory` dans `engine.js`.
- **Comparaison des deux comptes (3.1)** : Accueil › « Les deux » › « Comparer en détail » : recouvrement des abonnés, abonnements et mutuels (chaque part s'ouvre en liste), personnes suivies depuis le « mauvais » compte, usage côte à côte (tableau, courbes mensuelles à deux séries, cartes des heures), cercles, centres d'intérêt et annonceurs communs ou propres à chaque compte.
- **Fichiers identifiés par leur chemin (V3)** : les fichiers de Threads (appli séparée) ont leur propre rubrique et ne sont jamais mêlés aux chiffres Instagram ; `subscriptions/reels.json` et `media/reels.json` sont distincts, comme les statistiques passées (`past_instagram_insights/`) et tes propres publications et stories. Les journaux lisent aussi les dates rangées dans les médias.
- **Liaison des conversations (V3)** : aucun lien automatique sans preuve qui ne désigne qu'une personne (dossier = pseudo, ou nom affiché unique + un indice indépendant : stories partagées dans la conversation, même nom déjà relié sur l'autre compte). Le reste devient une suggestion à confirmer, avec ses indices affichés. Comptes supprimés (« Utilisateur Instagram ») et conversations entre tes propres comptes sont mis de côté automatiquement. Écran « Relier en série » : une conversation à la fois, balayage, annulation. Écran « Valider en lot » (3.0.1) : les liens probables en liste à cocher (noms identiques à l'annuaire pré-cochés), validés d'un coup, annulables.
- **Annuaire local (V3)** : fichier JSON `{ "pseudo": "Nom affiché" }`, importé depuis le téléphone, rangé dans la base locale (magasin `dir`), exclu des sauvegardes sauf si tu coches l'interrupteur. Les noms sont comparés d'abord sous leur forme exacte, puis simplifiée (polices stylisées, petites capitales, accents, émojis) ; un nom partagé par plusieurs pseudos ne relie jamais seul.
- **Recherche dans les messages** : le texte normalisé (minuscules, sans accents) de tous les messages est écrit d'un bloc à chaque import et parcouru en entier à chaque recherche.
- **Sauvegarde** : fichier `.miroir` compressé, chiffré en option (AES-GCM, clé dérivée du mot de passe par PBKDF2).
- **Stockage** : IndexedDB, sur l'appareil.

## Fichiers

| Fichier | Rôle |
|---|---|
| `index.html` | Page et politique de sécurité |
| `style.css` | Thème OLED |
| `engine.js` | Lecture des ZIP, décodage, empreintes, fusion, rapport de lecture, liaison des conversations, statistiques, migrations, sauvegarde (tourne dans un fil en arrière-plan) |
| `app.js` | Interface |
| `sw.js` | Fonctionnement hors ligne et mises à jour |
| `manifest.webmanifest`, `icon-*.png` | Installation sur l'écran d'accueil |
| `tests/` | Exports synthétiques (aucune donnée réelle) et tests ; non chargés par l'appli |

## Mettre à jour

Remplacer les fichiers modifiés, changer `VERSION` dans `sw.js` et dans `engine.js` / `APP_VERSION` dans `app.js` (les trois doivent concorder). Une version en attente s'installe d'elle-même au lancement suivant ; pendant la session, « Nouvelle version prête » s'affiche et un import propose d'abord de l'installer. Si l'interface et le moteur ne viennent pas de la même version (cache mélangé pendant un déploiement), l'appli le détecte et recharge ses fichiers. Une base plus ancienne est mise à jour automatiquement au premier lancement (rien n'est effacé ; schéma actuel : 4, inchangé depuis la 3.0.1 : la 3.1 ne demande ni migration ni réimport). Pour profiter d'un nouveau lecteur sur des exports déjà importés, réimporte-les : seules les nouveautés sont ajoutées.

## Tests (sur ordinateur, Node 22)

- `node tests/unit.mjs` : fonctions de lecture, noms, appareils, liaison, masquage du rapport, titres, historique.
- `node tests/e2e.mjs <dossier V2> <dossier 3.0> <dossier 3.0.1> [captures]` : dans Chromium (Playwright), chaîne V2 → 3.0 → version de travail (migrations, réimports sans doublon, structures réelles, relations, collisions, annuaire, validation en lot, installation neuve, versions mélangées), puis base remplie par la 3.0.1 ouverte sans réimport (historique, fiche personne, comparaison, rapport et structure copiés sans fuite, 3e instantané). Les dossiers s'obtiennent avec `git archive <commit> | tar -x -C <dossier>`.
- `node tests/perf.mjs` : temps d'import d'un gros export synthétique (~130 000 likes, ~120 000 messages).
