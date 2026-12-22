# Site vitrine de Miroir

Page de présentation publique, séparée de l'appli : `https://keko47.github.io/miroir/site/` (avec la barre oblique finale).
Rien, dans ce dossier, ne modifie ni ne lit l'appli ou ses données.

| Fichier | Rôle |
|---|---|
| `index.html`, `style.css` | La page |
| `site.js` | Démo, installation, copie de l'adresse, événements GoatCounter |
| `demo.js`, `demo.css` | Démo interactive : profil inventé, écrans et styles repris de l'appli 5.2.0 |
| `sw.js` | Script hors ligne vide : réserve le dossier au site |
| `app.js` | Rattrapage quand l'appli, déjà installée, s'affiche à la place du site (voir plus bas) |
| `og.png`, `icon-192.png` | Image de partage et icône |
| `tests/site.mjs` | Tests dans Chromium : `node site/tests/site.mjs` |

## Mesure

GoatCounter compte les visites et quatre événements : `event/open-app`, `event/demo`, `event/install-click`, `event/app-installed`. GoatCounter refuse une barre oblique au début d'un nom d'événement. Pour ne pas compter ses propres visites : ouvrir une fois la page avec `#toggle-goatcounter` à la fin de l'adresse.

## Cohabitation avec l'appli

Le script hors ligne de l'appli (`../sw.js`) couvre tout `/miroir/`, et répond à toute page de ce dossier avec celle de l'appli. Le site enregistre donc son propre script, limité à `site/`, que le navigateur préfère. Si l'appli était installée avant la première visite du site, sa page demande `app.js` ici : ce fichier enregistre le script du site, puis recharge. Pour simplifier un jour : dans `../sw.js`, ne pas intercepter les adresses qui contiennent `/site/`.

## Déplacer le site (Cloudflare Pages)

Publier ce dossier tel quel, puis dans `index.html` remplacer `../` par `https://keko47.github.io/miroir/` (liens « Ouvrir l'application »), retirer la ligne du manifeste (l'installation se fait alors depuis l'appli) et mettre à jour les adresses `canonical` et `og:`. À une autre adresse, le site et l'appli n'ont plus aucun stockage en commun.
