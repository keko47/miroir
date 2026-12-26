# Site vitrine de Miroir

Page de présentation publique, séparée de l'appli : `https://keko47.github.io/miroir/site/` (avec la barre oblique finale).
Rien, dans ce dossier, ne modifie ni ne lit l'appli ou ses données.

| Fichier | Rôle |
|---|---|
| `index.html`, `style.css` | La page |
| `site.js` | Langue, démo, installation, copie de l'adresse, événements GoatCounter |
| `en.js` | Textes anglais de la page, de la démo et du profil inventé |
| `demo.js` | Démo interactive : profil inventé, écrans de l'appli 5.7.1, dans les deux langues |
| `kit.js`, `geste.js`, `i18n.js`, `kit-en.js`, `demo.css` | Repris de l'appli par `maj-demo.mjs` : à ne pas modifier ici |
| `maj-demo.mjs` | Remet ces fichiers à jour : `node site/maj-demo.mjs`, à relancer quand `kit.js`, `geste.js`, `i18n.js`, `style.css` ou un `en*.js` changent dans l'appli (les tests le vérifient) |
| `count.js` | Copie figée du script officiel de GoatCounter, sans aucune modification |
| `sw.js` | Script hors ligne vide : réserve le dossier au site |
| `app.js` | Rattrapage quand l'appli, déjà installée, s'affiche à la place du site (voir plus bas) |
| `og.png`, `icon-192.png` | Image de partage et icône |
| `tests/site.mjs` | Tests dans Chromium : `node site/tests/site.mjs` |

## Langues

La page est écrite en français. Un élément marqué `data-h` est une phrase entière, balises comprises ; `data-ta` marque un nom lu par un lecteur d'écran. L'anglais est dans `en.js`, avec la phrase française pour clé. À la première visite, la langue du navigateur ; ensuite, le choix fait en haut de la page, rangé à la même place que celui de l'appli : c'est le même choix. Les tests refusent une phrase sans anglais, ou un mot de français dans la page anglaise.

Le profil inventé de la démo a aussi ses textes anglais (rubrique « profil » de `en.js`) ; ses nombres sont les mêmes dans les deux langues. L'image de partage (`og.png`) et les balises lues par les réseaux sociaux restent en français : ils n'exécutent pas de script.

## Mesure

GoatCounter compte les visites et quatre événements : `event/open-app`, `event/demo`, `event/install-click`, `event/app-installed`. GoatCounter refuse une barre oblique au début d'un nom d'événement. Pour ne pas compter ses propres visites : ouvrir une fois la page avec `#toggle-goatcounter` à la fin de l'adresse.

`count.js` vient de `https://raw.githubusercontent.com/arp242/goatcounter/master/public/count.js` (licence ISC), copié le 22 décembre 2026. Il est servi par le site et non par GoatCounter, car le site et l'appli partagent la même adresse, donc le même stockage : un script extérieur modifié à distance pourrait y lire les données de Miroir. La politique de sécurité n'autorise que les scripts du site. Pour le mettre à jour : relire la nouvelle version, remplacer le fichier, puis l'empreinte dans `tests/site.mjs`.

## Cohabitation avec l'appli

Le script hors ligne de l'appli (`../sw.js`) couvre tout `/miroir/`, et répond à toute page de ce dossier avec celle de l'appli. Le site enregistre donc son propre script, limité à `site/`, que le navigateur préfère. Si l'appli était installée avant la première visite du site, sa page demande `app.js` ici : ce fichier enregistre le script du site, puis recharge. Pour simplifier un jour : dans `../sw.js`, ne pas intercepter les adresses qui contiennent `/site/`.

## Déplacer le site (Cloudflare Pages)

Publier ce dossier tel quel, puis dans `index.html` remplacer `../` par `https://keko47.github.io/miroir/` (liens « Ouvrir l'application »), retirer la ligne du manifeste (l'installation se fait alors depuis l'appli) et mettre à jour les adresses `canonical` et `og:`. À une autre adresse, le site et l'appli n'ont plus aucun stockage en commun.
