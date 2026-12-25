# Miroir

**Français** · [English](#miroir-in-english)

Miroir lit les archives de données que les réseaux sociaux te remettent sur demande, et te montre ce qu'elles contiennent. Tout se passe sur ton appareil : rien n'est envoyé, il n'y a ni compte, ni serveur, ni publicité.

**[Ouvrir l'appli](https://keko47.github.io/miroir/)** · [Présentation et démo](https://keko47.github.io/miroir/site/)

## Ce qu'il montre

| Plateforme | Ce que tu y trouves | Archive à demander |
|---|---|---|
| Instagram | Abonnés arrivés et partis, vraies conversations, heures, annonceurs, centres d'intérêt attribués | « Exporter vos informations », JSON |
| YouTube et YouTube Music | Chaînes, artistes et morceaux par année, titres en boucle, abonnements jamais regardés | Google Takeout, historique en JSON (HTML lu aussi) |
| Snapchat | Meilleurs amis, séries, Souvenirs et lieux, ce que Snapchat sait de toi | « Mes données », JSON |
| TikTok | Vidéos ouvertes, sessions, messages, ce que d'autres applis racontent à TikTok | « Télécharger tes données », JSON |
| Facebook | À qui vont tes réactions, amis arrivés et partis, annonceurs, activité hors Facebook | « Exporter vos informations », JSON |
| Messenger | Proches, groupes, délais de réponse, silences, appels | dans l'archive Facebook |
| Netflix | Heures par profil, marathons, Ma liste oubliée | archive complète (ZIP) ou liste rapide (CSV) |

L'appli explique pas à pas comment demander chaque archive. Comptes réglés en français ou en anglais.

## Vie privée

- La politique de sécurité de l'appli interdit toute connexion (`connect-src 'none'`). Pour vérifier : passe en mode avion, importe une archive, tout marche.
- Paiements, connexions, positions, contacts et étiquettes privées (situation, opinions, santé…) ne sont jamais lus ou jamais gardés.
- Le site de présentation a un compteur de visites anonyme (GoatCounter). L'appli n'en a aucun.
- Le ZIP téléchargé reste sensible. Une fois importé, supprime-le ou range-le en lieu sûr.

## L'installer

Miroir est une application web : ouvre-la dans Chrome (Android, ordinateur) ou Safari (iPhone), puis « Ajouter à l'écran d'accueil ». Elle marche ensuite sans réseau. Les données restent dans le navigateur : pense à la sauvegarde (Réglages › Tes données), chiffrée si tu veux.

## Nouveautés de la 5.6.0 (français et anglais)

- **Deux langues** (`i18n.js`, `en.js`) : Réglages › Appli › Langue, au choix Automatique, Français ou English. Le changement est immédiat, partout : écrans, guides, erreurs, images à partager, secrets, verrouillage. Nombres, dates, heures et pluriels suivent. Le choix reste sur l'appareil, jamais dans une sauvegarde ; la base est la même dans les deux langues.
- **Pubs et centres d'intérêt en français** (`lexique.js`) : 1 526 catégories publicitaires et 85 codes techniques traduits à l'affichage, hors ligne, sans réimport. Un nom propre ou un libellé rare reste tel quel : jamais de mot à mot. La recherche trouve le mot de l'archive ou sa traduction.
- **Archives d'un compte en anglais** : les sept lecteurs donnent les mêmes chiffres qu'en français. Corrigé : textes automatiques d'Instagram et de Messenger comptés comme des messages écrits, photo de profil et vidéo en direct sur Facebook, étiquettes privées en anglais. Un compte passé d'une langue à l'autre entre deux exports ne compte plus rien deux fois.
- **Site et démo** dans les deux langues, avec le même choix que l'appli.
- **Première visite** : chaque fichier n'est plus téléchargé qu'une fois (`sw.js`) : 2 Mo au lieu de 3,1, l'anglais et le lexique compris. La barre de raccourcis des Réglages tient sur 360 px.
- **Sans réimport** : base v8, schéma 5 et format de sauvegarde inchangés.

Limites connues : les archives anglaises des tests sont fabriquées d'après les formats connus, aucune ne vient d'un vrai compte anglais ; les autres langues d'export ne sont pas garanties ; le rapport de structure anonyme et l'image d'aperçu du site restent en français ; quelques catégories ambiguës (« Football », « Holidays ») sont laissées telles quelles.

## Pour le code

HTML, CSS et JavaScript purs, sans dépendance ni étape de construction. Pour l'essayer : un serveur de fichiers quelconque à la racine du dépôt.

- [TECHNIQUE.md](TECHNIQUE.md) : fonctionnement, rôle de chaque fichier, mise à jour, ajout d'une plateforme, tests
- [HISTORIQUE.md](HISTORIQUE.md) : versions précédentes, de la 5.5.0 à la 4.0
- [CLAUDE.md](CLAUDE.md) : règles permanentes du projet
- [site/README.md](site/README.md) : site de présentation et démo

Un bug, une idée : [ouvrir un ticket](https://github.com/keko47/miroir/issues), sans jamais y joindre ton archive.

---

# Miroir in English

[Français](#miroir) · **English**

Miroir reads the data archives social networks hand over when you ask, and shows you what's in them. Everything happens on your device: nothing is sent, and there's no account, no server and no ads.

**[Open the app](https://keko47.github.io/miroir/)** · [Presentation and demo](https://keko47.github.io/miroir/site/)

## What it shows

| Platform | What you'll find | Archive to request |
|---|---|---|
| Instagram | Followers who came and went, real conversations, hours, advertisers, assigned interests | “Export your information”, JSON |
| YouTube and YouTube Music | Channels, artists and tracks by year, songs on a loop, subscriptions never watched | Google Takeout, history in JSON (HTML works too) |
| Snapchat | Best friends, streaks, Memories and places, what Snapchat knows about you | “My Data”, JSON |
| TikTok | Videos opened, sessions, messages, what other apps tell TikTok | “Download your data”, JSON |
| Facebook | Who gets your reactions, friends who came and went, advertisers, off-Facebook activity | “Export your information”, JSON |
| Messenger | Close friends, groups, reply times, silences, calls | inside the Facebook archive |
| Netflix | Hours per profile, marathons, the forgotten My List | full archive (ZIP) or quick list (CSV) |

The app walks you through requesting each archive. Works with accounts set to English or French.

## Privacy

- The app's security policy forbids any connection (`connect-src 'none'`). To check: switch to airplane mode, import an archive, everything works.
- Payments, logins, locations, contacts and private labels (relationship status, opinions, health…) are never read or never kept.
- The presentation site has an anonymous visit counter (GoatCounter). The app has none.
- The ZIP you downloaded is sensitive too. Once it's imported, delete it or keep it somewhere safe.

## Installing it

Miroir is a web app: open it in Chrome (Android, computer) or Safari (iPhone), then “Add to Home Screen”. It then works offline. Your data stays in the browser, so do make a backup (Settings › Your data), encrypted if you like.

## What's new in 5.6.0 (French and English)

- **Two languages** (`i18n.js`, `en.js`): Settings › App › Language, with Automatic, Français or English. The switch is immediate, everywhere: screens, guides, errors, images to share, secrets, lock screen. Numbers, dates, times and plurals follow. The choice stays on the device, never in a backup; the database is the same in both languages.
- **Ad categories in French** (`lexique.js`): 1,526 ad categories and 85 technical codes translated on display, offline, with no reimport. In English, they stay as the archive wrote them, with readable codes.
- **Archives from accounts set to English**: all seven readers give the same figures as in French. Switching an account's language between two exports no longer counts anything twice.
- **Site and demo** in both languages, sharing the app's choice.
- **First visit**: each file is only downloaded once (`sw.js`): 2 MB instead of 3.1, with English and the ad categories included.
- **No reimport**: database v8, schema 5 and backup format unchanged.

Known limits: the English archives used in tests are built from the known formats, none comes from a real English account; exports in other languages aren't guaranteed; the anonymous structure report and the site's preview image stay in French.

## For developers

Plain HTML, CSS and JavaScript, no dependencies, no build step. To try it, serve the root of the repository with any file server. The documentation for the code, listed [above](#pour-le-code), is in French, like the code's comments.

A bug, an idea: [open an issue](https://github.com/keko47/miroir/issues), and never attach your archive.
