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

## Nouveautés de la 5.7.0 (WhatsApp)

- **WhatsApp, huitième plateforme** (`wa-engine.js`, `wa-app.js`) : une discussion exportée à la fois, groupe ou privée, `.txt` ou `.zip`, d'Android ou d'iPhone, en français ou en anglais, sur 24 heures ou AM/PM. Les exports s'additionnent sans rien compter deux fois. Plus bavards en %, mots par message, délai de réponse médian, relances après huit heures de silence, horloge, photos, vidéos, vocaux, documents, médias omis, messages supprimés ou modifiés, anecdotes, recherche, lecteur, fiches de discussion et de participant.
- **« Qui es-tu ? »** : un export WhatsApp ne dit pas toujours qui l'a fait. Avant d'écrire quoi que ce soit, Miroir propose le nom de la discussion et le tien, avec la raison ; tu confirmes ou tu corriges. À revoir dans les Réglages, où chaque discussion s'efface seule.
- **ZIP lourds** : seul le texte est décompressé. Les médias sont comptés et pesés d'après le sommaire du ZIP, sans en lire un octet.
- **Partage direct sur Android** (`share_target`) : Miroir installé apparaît dans « Partager » de WhatsApp et ouvre l'import. Le fichier est reçu par l'appli elle-même, sur le téléphone ; `connect-src 'none'` ne bouge pas.
- **Changement rapide en grille** (`geste.js`) : deux colonnes à partir de quatre plateformes. Huit tiennent en quatre rangées sur 360 × 640, et une neuvième aussi.
- **Images à partager** : résumé WhatsApp, bilan annuel jusqu'à huit plateformes.
- **Traduction automatique du navigateur bloquée**, dans l'appli et sur le site : Chrome ne réécrit plus « Messenger » en « Messager ».
- **Sans réimport** : base v9, où seuls s'ajoutent les magasins de WhatsApp ; schéma 5 et format de sauvegarde inchangés.

Limites connues : le partage direct a été vérifié avec le vrai script hors ligne dans Chromium, pas sur un téléphone ; si les données du navigateur ont été effacées alors que Miroir reste installé, il faut l'ouvrir une fois avant de partager, sinon le fichier part vers le site qui héberge l'appli. WhatsApp refuse l'export d'une discussion où la confidentialité avancée est activée, et coupe les très longues. Sans un jour au-dessus de 12, l'ordre du jour et du mois se devine ; le doute est affiché. Les archives des tests sont fabriquées d'après les formats connus ; les autres langues d'export ne sont pas garanties.

## Pour le code

HTML, CSS et JavaScript purs, sans dépendance ni étape de construction. Pour l'essayer : un serveur de fichiers quelconque à la racine du dépôt.

- [TECHNIQUE.md](TECHNIQUE.md) : fonctionnement, rôle de chaque fichier, mise à jour, ajout d'une plateforme, tests
- [HISTORIQUE.md](HISTORIQUE.md) : versions précédentes, de la 5.6.0 à la 4.0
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

## What's new in 5.7.0 (WhatsApp)

- **WhatsApp, the eighth platform** (`wa-engine.js`, `wa-app.js`): one exported chat at a time, group or one-on-one, `.txt` or `.zip`, from Android or iPhone, in English or French, 24-hour or AM/PM. Exports add up without counting anything twice. Biggest talkers in %, words per message, median reply time, who breaks an eight-hour silence, clock, photos, videos, voice notes, documents, omitted media, deleted and edited messages, trivia, search, reader, a page per chat and per member.
- **“Which one is you?”**: a WhatsApp export doesn't always say who made it. Before writing anything, Miroir suggests the chat's name and yours, and says why; you confirm or correct. It can be changed later in Settings, where each chat can be deleted on its own.
- **Heavy ZIPs**: only the text is unpacked. Media are counted and weighed from the ZIP's table of contents, without reading a single byte of them.
- **Direct sharing on Android** (`share_target`): once installed, Miroir shows up in WhatsApp's share menu and opens the import. The app itself receives the file, on the phone; `connect-src 'none'` hasn't moved.
- **Quick switch as a grid** (`geste.js`): two columns from four platforms up. Eight fit in four rows on 360 × 640, and so does a ninth.
- **Images to share**: WhatsApp recap, year in review with up to eight platforms.
- **Browser auto-translation blocked** in the app and on the site: Chrome no longer rewrites a page that already speaks both languages.
- **No reimport**: database v9, which only adds WhatsApp's stores; schema 5 and backup format unchanged.

Known limits: direct sharing was checked with the real offline script in Chromium, not on a phone; if the browser's data was cleared while Miroir stayed installed, open it once before sharing, otherwise the file goes to the site that hosts the app. WhatsApp refuses to export a chat with advanced chat privacy on, and trims very long ones. Without a day above 12, day and month order is a guess, and the doubt is shown. Test archives are built from the known formats; exports in other languages aren't guaranteed.

## For developers

Plain HTML, CSS and JavaScript, no dependencies, no build step. To try it, serve the root of the repository with any file server. The documentation for the code, listed [above](#pour-le-code), is in French, like the code's comments.

A bug, an idea: [open an issue](https://github.com/keko47/miroir/issues), and never attach your archive.
