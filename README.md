# Miroir

Application web installable (PWA) qui analyse les exports officiels de données Instagram (format JSON), entièrement sur le téléphone.

- **Confidentialité** : aucune connexion réseau autorisée (`connect-src 'none'` dans la politique de sécurité de `index.html`). Les archives sont lues par le navigateur, rien n'est envoyé.
- **Archives lourdes** : seul le sommaire de chaque ZIP est lu, puis uniquement les fichiers JSON. Les photos et vidéos ne sont jamais décompressées. ZIP64 (plus de 4 Go) géré. Les parties d'un export (`part-1`, `part-2`…) sont des ZIP indépendants, fusionnés par chemin.
- **Stockage** : IndexedDB, sur l'appareil.

## Fichiers

| Fichier | Rôle |
|---|---|
| `index.html` | Page et politique de sécurité |
| `style.css` | Thème OLED |
| `engine.js` | Lecture des ZIP, décodage, classement, base locale (tourne dans un fil en arrière-plan) |
| `app.js` | Interface |
| `sw.js` | Fonctionnement hors ligne et mises à jour |
| `manifest.webmanifest`, `icon-*.png` | Installation sur l'écran d'accueil |

## Mettre à jour

Remplacer les fichiers modifiés, et changer `VERSION` dans `sw.js` : l'appli installée affiche alors « Nouvelle version prête ».
