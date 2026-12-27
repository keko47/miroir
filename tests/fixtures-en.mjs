// Les mêmes archives que les autres fabriques, telles que les sept plateformes les écrivent pour un compte réglé en anglais (5.6.0).
// Les noms de fichiers, les dates, les personnes et les nombres ne changent pas : seuls changent les textes produits par la plateforme.
// Une archive anglaise doit donc donner exactement les mêmes statistiques que sa jumelle française (tests/unit-en.mjs).
import { makeZip, readZip } from './zip.mjs';
import { exportA, exportB } from './fixtures.mjs';
import { ytTakeoutEN, ytTakeoutHtml } from './fixtures-yt.mjs';
import { snapExports } from './fixtures-snap.mjs';
import { tiktokExport1 } from './fixtures-tt.mjs';
import * as M from './fixtures-meta.mjs';
import * as N from './fixtures-nf.mjs';
import { phone as waPhone, world as waWorld } from './fixtures-wa.mjs';
import * as DC from './fixtures-dc.mjs';

/* ---------- Facebook et Messenger ---------- */
const S = M.SECRETS, NOUN = { 'la publication': 'post', 'la photo': 'photo', 'la vidéo': 'video', 'au commentaire': 'comment' };
const RULES = [
  [/^(.+) aime sa propre publication\.$/, '$1 likes his own post.'], [/^(.+) aime la publication de (.+)\.$/, "$1 likes $2's post."], [/^(.+) a réagi à la photo de (.+)\.$/, "$1 reacted to $2's photo."],
  [/^(.+) a commenté (la photo|la vidéo) d(?:e |')(.+)\.$/, (z, a, b, c) => `${a} commented on ${c}'s ${NOUN[b]}.`], [/^(.+) a commenté la publication de (.+?) dans (.+)\.$/, "$1 commented on $2's post in $3."], [/^(.+) a commenté sa propre publication\.$/, '$1 commented on his own post.'],
  [/^(.+) a répondu au commentaire de (.+)\.$/, "$1 replied to $2's comment."], [/^(.+) est à (.+) avec (.+)\.$/, '$1 is in $2 with $3.'], [/^(.+) a partagé un lien\.$/, '$1 shared a link.'], [/^(.+) a écrit sur le journal de (.+)\.$/, "$1 wrote on $2's timeline."], [/^(.+) a ajouté une nouvelle vidéo\.$/, '$1 added a new video.'],
  [/^(.+) vous a appelé\.$/, '$1 called you.'], [/^Vous avez manqué un appel de (.+)\.$/, 'You missed a call from $1.'], [/^(.+) vous a envoyé (.+)\.$/, '$1 sent you $2.'], [/^(.+) a modifié le thème en Cerise\.$/, '$1 changed the chat theme to Cherry.'], [/^Vous avez nommé le groupe (.+)\.$/, 'You named the group $1.'], [/^(.+) a démarré un appel vidéo\.$/, '$1 started a video chat.'],
];
const WORDS = { Réaction: 'Reaction', "J'aime": 'Like', "J'adore": 'Love', Waouh: 'Wow', Nom: 'Name', 'Vous avez cherché': 'You searched Facebook', 'Vidéos et émissions': 'Facebook Watch Videos and Shows', 'Vidéos regardées': 'Videos You Have Watched', 'Articles Marketplace': 'Marketplace Items', 'Publicité cliquée': 'Clicked ad',
  "Centres d'intérêt": 'Interests', 'Crêpes': 'Cooking', 'Randonnée': 'Hiking', 'Situation amoureuse': 'Relationship status', 'Téléphone': 'Phone number', 'Utilisateur Facebook': 'Facebook user' };
export const metaText = s => { if (WORDS[s]) return WORDS[s]; for (const [re, to] of RULES) if (re.test(s)) return s.replace(re, to); return s; };
const walk = v => (typeof v === 'string' ? metaText(Buffer.from(v, 'latin1').toString('utf8')) : Array.isArray(v) ? v.map(walk) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, walk(x)])) : v);
// Étiquettes privées d'un compte en anglais, rangées par Meta parmi les préférences : aucune ne doit entrer dans la base
export const PRIVATE_EN = { 'Relationship status': 'Married to zorglub', 'Interested in': 'men and women zorglub', 'Job title': 'Plumber zorglub', Work: 'Zorglub Inc.', Hometown: 'Zorglub City', Sex: 'zorglub', 'Sexual orientation': 'zorglub too', 'Political views': 'Zorglub Party', 'Religious views': 'Zorglubism', Education: 'Zorglub University', 'Medical conditions': 'zorglubitis', Birthday: 'January 1 zorglub', 'Current city': 'Port Zorglub' };
const meta = z => ({ name: z.name, buf: makeZip(readZip(z.buf).map(([n, b]) => {
  if (!/\.json$/.test(n)) return [n, b];
  let j; try { j = JSON.parse(b.toString('utf8')); } catch (_) { return [n, b]; } // « jamais lu » : laissé tel quel
  j = walk(j); if (/ad_preferences\.json$/.test(n)) j.label_values.push(...Object.entries(PRIVATE_EN).map(([label, value]) => ({ label, value })));
  return [n, M.metaJSON(j)];
})) });
export const metaEN = () => meta(M.metaUnified()), facebookEN = () => meta(M.facebookOnly()), messengerEN = () => meta(M.messengerOnly()), genericEN = () => meta(M.genericOnly());

/* ---------- Snapchat et TikTok : clés toujours en anglais ; changent les valeurs ---------- */
export const TOPICS = ['Food & Drink', 'Consumer Electronics', 'Shopping > Apparel', 'Video Gamers', 'LEGO', 'Adventure Seekers'];
export const snapEN = () => { const z = snapExports().exp1; return { name: z.name, buf: makeZip(readZip(z.buf).map(([n, b]) => { if (!/user_profile\.json$/.test(n)) return [n, b]; const j = JSON.parse(b.toString('utf8')); for (const k of Object.keys(j)) if (/interest/i.test(k) && Array.isArray(j[k])) j[k] = TOPICS; return [n, JSON.stringify(j)]; })) }; };

/* ---------- Netflix : titres anglais, dates américaines dans la liste rapide ---------- */
const TITLE = [[/^Bande-annonce : /, 'Trailer: '], [/ : Saison (\d+) : /, ': Season $1: '], [/ : Mini-série : /, ': Limited Series: '], [/ : Partie (\d+) : /, ': Part $1: '], [/ : Livre (\d+) : /, ': Book $1: '], [/ : Volume (\d+) : /, ': Volume $1: '], [/ : Chapitre (\d+)/, ': Chapter $1'], [/\(Épisode (\d+)\)/, '(Episode $1)'], [/ : Épisode (\d+)/, ': Episode $1'], [/ : /g, ': ']];
export const nfTitle = t => TITLE.reduce((s, [re, to]) => s.replace(re, to), t);
export const nfWorld = () => N.household({ from: N.U(2024, 9, 1) });
export const nfEN = W => Object.fromEntries(Object.entries(W).map(([k, L]) => [k, L.map(r => ({ ...r, ...(r.t ? { t: nfTitle(r.t) } : {}), ...(r.d && k === 'search' ? { d: nfTitle(r.d) } : {}) }))]));

/* ---------- Les sept ---------- */
export const igEN = () => [exportA('en'), exportB('en')], ytEN = () => ytTakeoutEN().parts, ttEN = () => tiktokExport1();
export const sevenEN = () => [...igEN(), ...ytEN(), snapEN(), ttEN(), metaEN(), N.archive(nfEN(nfWorld()))];
// Avec WhatsApp (5.7) : les mêmes discussions, telles qu'un téléphone en anglais les exporte
export const eightEN = () => [...sevenEN(), ...waPhone(waWorld(), 'en')];
// Avec Discord (5.8) : dossiers et noms de salons en anglais
export const nineEN = () => [...eightEN(), DC.archive(DC.world(), { lang: 'en' })];
