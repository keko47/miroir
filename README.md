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
| Discord | Salons et serveurs, vocal et appels, jeux, ce que Discord note sur toi | « Demander mes données », `package.zip` ou son dossier |

L'appli explique pas à pas comment demander chaque archive. Comptes réglés en français ou en anglais.

## Vie privée

- La politique de sécurité de l'appli interdit toute connexion (`connect-src 'none'`). Pour vérifier : passe en mode avion, importe une archive, tout marche.
- Paiements, connexions, positions, contacts et étiquettes privées (situation, opinions, santé…) ne sont jamais lus ou jamais gardés.
- Le site de présentation a un compteur de visites anonyme (GoatCounter). L'appli n'en a aucun.
- D'une discussion WhatsApp, Miroir garde les messages, jamais les médias, leurs noms, les positions partagées, les fiches de contact ni l'adresse complète d'un lien.
- De la télémétrie de Discord, Miroir garde des comptes heure par heure, jamais les évènements : adresses IP et villes sont comptées, jamais gardées.
- Le ZIP téléchargé reste sensible. Une fois importé, supprime-le ou range-le en lieu sûr.

## L'installer

Miroir est une application web : ouvre-la dans Chrome (Android, ordinateur) ou Safari (iPhone), puis « Ajouter à l'écran d'accueil ». Elle marche ensuite sans réseau. Installée sur Android, elle apparaît aussi dans le menu « Partager » de WhatsApp. Les données restent dans le navigateur : pense à la sauvegarde (Réglages › Tes données), chiffrée si tu veux.

## Nouveautés de la 5.8.0 (Discord)

- **Discord, neuvième plateforme** (`dc-engine.js`, `dc-app.js`) : le fichier `package.zip` ou son dossier décompressé, d'un compte en français ou en anglais, messages en JSON (récents) ou en CSV (anciens). Salons privés, groupes et serveurs, serveurs où tu n'as jamais écrit, horloge, vocal et appels, jeux, appareils, anecdotes, recherche, lecteur, fiches de salon, de serveur et de journée.
- **Tes messages seulement** : Discord n'exporte pas ceux des autres. Miroir le dit à l'écran, et n'affiche ni délai de réponse, ni part de discussion.
- **Ce que Discord note sur toi** : l'âge et les goûts qu'il te prête pour ses annonceurs, puis son registre. La télémétrie, souvent des centaines de Mo, est lue ligne par ligne. Les mêmes évènements y sont recopiés dans deux ou trois dossiers : chacun est compté une fois, d'après son identifiant.
- **Dossiers décompressés** : l'import accepte un dossier, choisi ou déposé sur la page, pour les neuf plateformes.
- **Images à partager** : résumé Discord ; le bilan annuel réunit jusqu'à neuf plateformes.
- **Sans réimport** : base v10, où seuls s'ajoutent les magasins de Discord ; schéma 5 et format de sauvegarde inchangés.

Limites connues : aucune vraie archive Discord n'a servi aux tests ; elles sont fabriquées d'après l'aide de Discord et des lecteurs publics récents. Un nom d'évènement que Discord changerait serait compté dans le total, pas dans sa rubrique. Une durée en vocal n'apparaît que si Discord l'a écrite, ou si l'arrivée et le départ sont tous deux notés. Entre deux archives, une même heure garde le plus grand des deux comptes. Discord ne garde pas toujours la télémétrie depuis le début du compte : la période couverte est affichée à côté.

## Pour le code

HTML, CSS et JavaScript purs, sans dépendance ni étape de construction. Pour l'essayer : un serveur de fichiers quelconque à la racine du dépôt.

- [TECHNIQUE.md](TECHNIQUE.md) : fonctionnement, rôle de chaque fichier, mise à jour, ajout d'une plateforme, tests
- [HISTORIQUE.md](HISTORIQUE.md) : versions précédentes, de la 5.7.1 à la 4.0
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
| Discord | Channels and servers, voice and calls, games, what Discord logs about you | “Request your data”, `package.zip` or its folder |

The app walks you through requesting each archive. Works with accounts set to English or French.

## Privacy

- The app's security policy forbids any connection (`connect-src 'none'`). To check: switch to airplane mode, import an archive, everything works.
- Payments, logins, locations, contacts and private labels (relationship status, opinions, health…) are never read or never kept.
- The presentation site has an anonymous visit counter (GoatCounter). The app has none.
- From a WhatsApp chat, Miroir keeps the messages, never the media, their file names, shared locations, contact cards or the full address of a link.
- From Discord's telemetry, Miroir keeps hourly counts, never the events: IP addresses and cities are counted, never kept.
- The ZIP you downloaded is sensitive too. Once it's imported, delete it or keep it somewhere safe.

## Installing it

Miroir is a web app: open it in Chrome (Android, computer) or Safari (iPhone), then “Add to Home Screen”. It then works offline. Once installed on Android, it also shows up in WhatsApp's share menu. Your data stays in the browser, so do make a backup (Settings › Your data), encrypted if you like.

## What's new in 5.8.0 (Discord)

- **Discord, the ninth platform** (`dc-engine.js`, `dc-app.js`): the `package.zip` file or its unzipped folder, from an account set to English or French, with messages in JSON (recent) or CSV (older). Direct messages, groups and servers, servers where you've never written, clock, voice and calls, games, devices, trivia, search, reader, and a page for each channel, server and day.
- **Your messages only**: Discord doesn't export anyone else's. Miroir says so on screen, and shows no reply times and no share of the conversation.
- **What Discord logs about you**: the age and tastes it assigns you for its advertisers, then its records. The telemetry, often hundreds of MB, is read line by line. The same events are copied across two or three folders: each one is counted once, by its ID.
- **Unzipped folders**: you can now import a folder, picked or dropped on the page, for all nine platforms.
- **Shareable images**: a Discord summary; the yearly recap brings together up to nine platforms.
- **No reimport**: database v10, which only adds Discord's own stores; schema 5 and backup format unchanged.

Known limits: no real Discord archive was used for testing; the test archives are built from Discord's help pages and recent public readers. If Discord renames an event, it is counted in the total but not under its heading. Time in voice only appears if Discord wrote it down, or if both joining and leaving were logged. When two archives cover the same hour, the higher of the two counts is kept. Discord doesn't always keep telemetry from the start of the account: the period covered is shown next to it. WhatsApp chats with advanced chat privacy on can't be exported, very long ones are trimmed, and without a day above 12, day and month order is a guess, shown as such.

## For developers

Plain HTML, CSS and JavaScript, no dependencies, no build step. To try it, serve the root of the repository with any file server. The documentation for the code, listed [above](#pour-le-code), is in French, like the code's comments.

A bug, an idea: [open an issue](https://github.com/keko47/miroir/issues), and never attach your archive.
