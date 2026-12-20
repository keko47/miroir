# Miroir

Application web installable (PWA) qui analyse les exports officiels de données Instagram (format JSON), entièrement sur le téléphone.

- **Confidentialité** : aucune connexion réseau autorisée (`connect-src 'none'` dans la politique de sécurité de `index.html`). Les archives sont lues par le navigateur, rien n'est envoyé.
- **Archives lourdes** : seul le sommaire de chaque ZIP est lu, puis uniquement les fichiers JSON. Les photos et vidéos ne sont jamais décompressées. ZIP64 (plus de 4 Go) géré. Les parties d'un export (`part-1`, `part-2`…) sont des ZIP indépendants, fusionnés par chemin, même importés à des moments différents.
- **Imports souples** :
  - « Depuis le début » : la liste d'abonnés devient un instantané daté ; arrivées et départs calculés entre deux instantanés.
  - « Période partielle » : la liste d'abonnés n'est pas utilisée pour les comparaisons (pas de faux départs).
  - L'activité (likes, commentaires, messages, historiques) est toujours fusionnée : chaque élément a une empreinte stable (conversation + seconde + rang pour un message, identifiant court de la publication pour un like), donc réimporter n'ajoute que les nouveautés. Un export plus ancien que le dernier importé ne remplace rien.
  - Les conversations gardent leur identité (et leurs liens manuels vers un pseudo) même si leur dossier change d'un export à l'autre.
- **Lecteur des formats Meta (V3)** : un seul lecteur (`lvPairs`) parcourt l'ancien format (`title`, `string_list_data`, `string_map_data`) comme le récent (`label_values` avec sous-blocs `dict` et listes `vec`) sans perdre les libellés. Un élément sans pseudo n'est plus jeté : il est gardé avec un auteur inconnu, compté dans les totaux, pas dans les classements de personnes.
- **Rapport de lecture (V3)** : pour chaque fichier, éléments lus, gardés, gardés sans pseudo, rejetés, en double, et la structure anonymisée du premier élément (noms de champs, libellés de Meta, type de chaque valeur, jamais la valeur). Copiable pour signaler un format inconnu.
- **Fichiers identifiés par leur chemin (V3)** : les fichiers de Threads (appli séparée) ont leur propre rubrique et ne sont jamais mêlés aux chiffres Instagram ; `subscriptions/reels.json` et `media/reels.json` sont distincts.
- **Liaison des conversations (V3)** : aucun lien automatique sans preuve qui ne désigne qu'une personne (dossier = pseudo, ou nom affiché unique + un indice indépendant : stories partagées dans la conversation, même nom déjà relié sur l'autre compte). Le reste devient une suggestion à confirmer, avec ses indices affichés. Comptes supprimés (« Utilisateur Instagram ») et conversations entre tes propres comptes sont mis de côté automatiquement. Écran « Relier en série » : une conversation à la fois, balayage, annulation.
- **Annuaire local (V3)** : fichier JSON `{ "pseudo": "Nom affiché" }`, importé depuis le téléphone, rangé dans la base locale (magasin `dir`), exclu des sauvegardes sauf demande. Les noms sont comparés d'abord sous leur forme exacte, puis simplifiée (polices stylisées, petites capitales, accents, émojis) ; un nom partagé par plusieurs pseudos ne relie jamais seul.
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

Remplacer les fichiers modifiés, et changer `VERSION` dans `sw.js` : l'appli installée affiche alors « Nouvelle version prête ». Une base V1 ou V2 est mise à jour automatiquement au premier lancement (rien n'est effacé). Pour profiter du nouveau lecteur sur des exports déjà importés, réimporte-les : seules les nouveautés sont ajoutées.

## Tests (sur ordinateur, Node 22)

- `node tests/unit.mjs` : fonctions de lecture, noms, appareils, liaison.
- `node tests/e2e.mjs <dossier de la V2>` : dans Chromium (Playwright), import avec la V2, migration V2 → V3, réimport sans doublon, annuaire, liaison en série, installation neuve.
- `node tests/perf.mjs` : temps d'import d'un gros export synthétique (~130 000 likes, ~120 000 messages).
