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
| WhatsApp | Plus bavards, mots par message, délais, relances, médias et leur poids, supprimés et modifiés | « Exporter la discussion », `.txt` ou `.zip`, une à la fois |
| Netflix | Heures par profil, marathons, Ma liste oubliée | archive complète (ZIP) ou liste rapide (CSV) |

L'appli explique pas à pas comment demander chaque archive. Comptes réglés en français ou en anglais.

## Vie privée

- La politique de sécurité de l'appli interdit toute connexion (`connect-src 'none'`). Pour vérifier : passe en mode avion, importe une archive, tout marche.
- Paiements, connexions, positions, contacts et étiquettes privées (situation, opinions, santé…) ne sont jamais lus ou jamais gardés.
- Le site de présentation a un compteur de visites anonyme (GoatCounter). L'appli n'en a aucun.
- D'une discussion WhatsApp, Miroir garde les messages, jamais les médias, leurs noms, les positions partagées, les fiches de contact ni l'adresse complète d'un lien.
- Le ZIP téléchargé reste sensible. Une fois importé, supprime-le ou range-le en lieu sûr.

## L'installer

Miroir est une application web : ouvre-la dans Chrome (Android, ordinateur) ou Safari (iPhone), puis « Ajouter à l'écran d'accueil ». Elle marche ensuite sans réseau. Installée sur Android, elle apparaît aussi dans le menu « Partager » de WhatsApp. Les données restent dans le navigateur : pense à la sauvegarde (Réglages › Tes données), chiffrée si tu veux.

## Nouveautés de la 5.7.1 (passe technique)

Rien ne change à l'écran, sauf quatre défauts corrigés. Le reste prépare les prochaines plateformes.

- **Partage direct d'Android** : le texte que WhatsApp joint à une discussion (« shared.txt ») et les photos, vidéos, vocaux ou documents envoyés en vrac à côté d'elle sont écartés sans message d'erreur.
- **Initiales** : celles du premier et du dernier mot, accents et autres alphabets compris. « Léa Martin » donne « LM ».
- **Accords** : « 1 lien probable », et les libellés voisins des conversations à relier.
- **Guide d'export** : la dernière étape ne touche plus la barre du bas à 360 × 640.
- **Registre des plateformes** (`plateformes.js`) : nom, icône, teinte, fichier attendu, guide, unité, statistiques et recherche de chaque plateforme sont décrits à un seul endroit, lu par toute l'appli. Il rend aussi les huit au même format (frise, horloge, personnes, recherche), pour les croiser un jour.
- **Gros fichiers découpés** : les textes anglais ont un fichier par plateforme (`en-yt.js`…), Instagram a le sien (`ig-app.js`), la lecture des ZIP, JSON et CSV aussi (`lecture.js`).
- **Tests en parallèle** (`node tests/tout.mjs`) : la batterie complète passe d'une heure vingt-cinq à moins de vingt minutes, sans une vérification en moins.
- **Sans réimport** : base v9, schéma 5 et format de sauvegarde inchangés.

Limites connues : la première visite demande 47 fichiers au lieu de 34, pour 3 % d'octets en plus ; aucun n'est téléchargé deux fois, et l'appli s'ouvre ensuite sans réseau. Le partage direct a été vérifié avec le vrai script hors ligne dans Chromium, pas sur un téléphone ; si les données du navigateur ont été effacées alors que Miroir reste installé, il faut l'ouvrir une fois avant de partager. Les limites de la lecture de WhatsApp sont dans [HISTORIQUE.md](HISTORIQUE.md).

## Pour le code

HTML, CSS et JavaScript purs, sans dépendance ni étape de construction. Pour l'essayer : un serveur de fichiers quelconque à la racine du dépôt.

- [TECHNIQUE.md](TECHNIQUE.md) : fonctionnement, rôle de chaque fichier, mise à jour, ajout d'une plateforme, tests
- [HISTORIQUE.md](HISTORIQUE.md) : versions précédentes, de la 5.7.0 à la 4.0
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
| WhatsApp | Biggest talkers, words per message, reply times, who breaks the silence, media and their size, deleted and edited messages | “Export chat”, `.txt` or `.zip`, one at a time |
| Netflix | Hours per profile, marathons, the forgotten My List | full archive (ZIP) or quick list (CSV) |

The app walks you through requesting each archive. Works with accounts set to English or French.

## Privacy

- The app's security policy forbids any connection (`connect-src 'none'`). To check: switch to airplane mode, import an archive, everything works.
- Payments, logins, locations, contacts and private labels (relationship status, opinions, health…) are never read or never kept.
- The presentation site has an anonymous visit counter (GoatCounter). The app has none.
- From a WhatsApp chat, Miroir keeps the messages, never the media, their file names, shared locations, contact cards or the full address of a link.
- The ZIP you downloaded is sensitive too. Once it's imported, delete it or keep it somewhere safe.

## Installing it

Miroir is a web app: open it in Chrome (Android, computer) or Safari (iPhone), then “Add to Home Screen”. It then works offline. Once installed on Android, it also shows up in WhatsApp's share menu. Your data stays in the browser, so do make a backup (Settings › Your data), encrypted if you like.

## What's new in 5.7.1 (under the hood)

Nothing changes on screen, apart from four fixes. The rest paves the way for the next platforms.

- **Direct sharing on Android**: the text WhatsApp attaches to a chat (“shared.txt”), and any loose photos, videos, voice notes or documents sent along with it, are set aside without an error message.
- **Initials**: taken from the first and last word, accents and other alphabets included. “Léa Martin” gives “LM”.
- **Plurals**: “1 likely link”, and the labels around it in the list of chats to link.
- **Export guide**: the last step no longer touches the bottom bar at 360 × 640.
- **Platform registry** (`plateformes.js`): each platform's name, icon, color, expected file, guide, unit, statistics and search are described in one place that the whole app reads. It also returns all eight in the same format (timeline, clock, people, search), so they can be compared one day.
- **Large files split up**: the English texts have one file per platform (`en-yt.js`…), Instagram has its own (`ig-app.js`), and so does reading ZIP, JSON and CSV (`lecture.js`).
- **Tests in parallel** (`node tests/tout.mjs`): the full run drops from an hour and twenty-five minutes to under twenty, without losing a single check.
- **No reimport**: database v9, schema 5 and backup format unchanged.

Known limits: a first visit requests 47 files instead of 34, for 3% more bytes; none is downloaded twice, and the app then opens offline. Direct sharing was checked with the real offline script in Chromium, not on a phone; if the browser's data was cleared while Miroir stayed installed, open it once before sharing. The limits of reading WhatsApp chats are unchanged since 5.7.0: chats with advanced chat privacy on can't be exported, very long ones are trimmed, and without a day above 12, day and month order is a guess, shown as such.

## For developers

Plain HTML, CSS and JavaScript, no dependencies, no build step. To try it, serve the root of the repository with any file server. The documentation for the code, listed [above](#pour-le-code), is in French, like the code's comments.

A bug, an idea: [open an issue](https://github.com/keko47/miroir/issues), and never attach your archive.
