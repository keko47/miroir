# Miroir

Application web installable (PWA) qui analyse les exports officiels de données Instagram (format JSON), entièrement sur le téléphone.

- **Confidentialité** : aucune connexion réseau autorisée (`connect-src 'none'` dans la politique de sécurité de `index.html`). Les archives sont lues par le navigateur, rien n'est envoyé.
- **Archives lourdes** : seul le sommaire de chaque ZIP est lu, puis uniquement les fichiers JSON. Les photos et vidéos ne sont jamais décompressées. ZIP64 (plus de 4 Go) géré. Les parties d'un export (`part-1`, `part-2`…) sont des ZIP indépendants, fusionnés par chemin, même importés à des moments différents.
- **Imports souples (V2)** :
  - « Depuis le début » : la liste d'abonnés devient un instantané daté ; arrivées et départs calculés entre deux instantanés.
  - « Période partielle » : la liste d'abonnés n'est pas utilisée pour les comparaisons (pas de faux départs).
  - L'activité (likes, commentaires, messages, historiques) est toujours fusionnée : chaque élément a une empreinte stable (conversation + seconde + rang pour un message, identifiant court de la publication pour un like), donc réimporter n'ajoute que les nouveautés. Un export plus ancien que le dernier importé ne remplace rien.
  - Les conversations gardent leur identité (et leurs liens manuels vers un pseudo) même si leur dossier change d'un export à l'autre.
- **Recherche dans les messages** : le texte normalisé (minuscules, sans accents) de tous les messages est écrit d'un bloc à chaque import et parcouru en entier à chaque recherche.
- **Sauvegarde** : fichier `.miroir` compressé, chiffré en option (AES-GCM, clé dérivée du mot de passe par PBKDF2).
- **Stockage** : IndexedDB, sur l'appareil.

## Fichiers

| Fichier | Rôle |
|---|---|
| `index.html` | Page et politique de sécurité |
| `style.css` | Thème OLED |
| `engine.js` | Lecture des ZIP, décodage, empreintes, fusion, statistiques, migration, sauvegarde (tourne dans un fil en arrière-plan) |
| `app.js` | Interface |
| `sw.js` | Fonctionnement hors ligne et mises à jour |
| `manifest.webmanifest`, `icon-*.png` | Installation sur l'écran d'accueil |

## Mettre à jour

Remplacer les fichiers modifiés, et changer `VERSION` dans `sw.js` : l'appli installée affiche alors « Nouvelle version prête ». Une base V1 est convertie automatiquement au premier lancement de la V2.
