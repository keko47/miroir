// Tests des fonctions pures du moteur (sans navigateur) : node tests/unit.mjs
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const here = new URL('..', import.meta.url);
const ctx = vm.createContext({ TextDecoder, TextEncoder, TextDecoderStream, ReadableStream, TransformStream, DecompressionStream, Response, Blob, console, crypto: globalThis.crypto, btoa, atob });
// Moteur commun + modules YouTube, Snapchat, TikTok, Facebook, Messenger, Netflix, WhatsApp et Discord, comme dans l'appli (engineMain(modules))
vm.runInContext(readFileSync(new URL('lecture.js', here), 'utf8') + '\n' + readFileSync(new URL('engine.js', here), 'utf8') + '\n' + readFileSync(new URL('yt-engine.js', here), 'utf8') + '\n' + readFileSync(new URL('snap-engine.js', here), 'utf8') + '\n' + readFileSync(new URL('tt-engine.js', here), 'utf8') + '\n' + readFileSync(new URL('fb-engine.js', here), 'utf8') + '\n' + readFileSync(new URL('ms-engine.js', here), 'utf8') + '\n' + readFileSync(new URL('nf-engine.js', here), 'utf8') + '\n' + readFileSync(new URL('wa-engine.js', here), 'utf8') + '\n' + readFileSync(new URL('dc-engine.js', here), 'utf8') + '\nthis.E = engineMain([youtubeEngine, snapchatEngine, tiktokEngine, facebookEngine, messengerEngine, netflixEngine, whatsappEngine, discordEngine]);', ctx);
const E = ctx.E, Y = E.MODULES.youtube.api, Sc = E.MODULES.snapchat.api, Tt = E.MODULES.tiktok.api, Fb = E.MODULES.facebook.api, Ms = E.MODULES.messenger.api, Nf = E.MODULES.netflix.api;
let n = 0;
const ok = (name, fn) => { fn(); n++; console.log('ok', name); };

ok('lvPairs garde les libellés des sous-blocs', () => {
  const r = { timestamp: 1, label_values: [{ label: 'URL', value: 'https://www.instagram.com/p/AB12/', href: 'https://www.instagram.com/p/AB12/' },
    { label: 'Owner', dict: [{ dict: [{ label: 'Name', value: 'Marque Alpha' }, { label: 'Username', value: 'marque_alpha' }], title: '' }] }] };
  const keys = E.lvPairs(r).map(p => p.k + '=' + p.v);
  assert.ok(keys.includes('Owner › Name=Marque Alpha'), keys.join(' | '));
  assert.ok(keys.includes('Owner › Username=marque_alpha'));
  const vec = E.lvPairs({ label_values: [{ label: 'Nom', vec: [{ value: 'Pêche' }, { value: 'Jeux' }] }] }).map(p => p.v);
  assert.deepEqual([...vec], ['Pêche', 'Jeux']);
});

ok('userFromUrl : profil, _u, stories, /pseudo/reel/, jamais /p/ ni /reel/', () => {
  const f = E.userFromUrl;
  assert.equal(f('https://www.instagram.com/alice_a'), 'alice_a');
  assert.equal(f('https://www.instagram.com/_u/alice_a'), 'alice_a');
  assert.equal(f('https://www.instagram.com/stories/erin_e/3002/'), 'erin_e');
  assert.equal(f('https://www.instagram.com/carol_c/reel/SCR00001/'), 'carol_c');
  assert.equal(f('https://www.instagram.com/p/SCA00001/'), null);
  assert.equal(f('https://www.instagram.com/reel/SVD00001/'), null);
  assert.equal(f('https://www.instagram.com/stories/highlights/123/'), null);
  assert.equal(f('https://www.threads.net/@zed_z'), null);
});

ok('ownerOf : V2 d\'abord, puis les nouveaux cas, jamais une réponse de sondage', () => {
  const like = { title: '', string_list_data: [{ href: 'https://www.instagram.com/p/SCD00001/', value: '👍', timestamp: 5 }] };
  assert.equal(E.ownerOf(like, 'like'), null);
  assert.equal(E.ownerOf({ timestamp: 1, label_values: [{ label: 'Owner', dict: [{ dict: [{ label: 'Username', value: '@frank_f' }] }] }] }, 'like'), 'frank_f');
  assert.equal(E.ownerOf({ timestamp: 1, label_values: [{ label: 'URL', value: 'https://www.instagram.com/gina_g/reel/X1234/' }] }, 'saved'), 'gina_g');
  const poll = { title: '', string_list_data: [{ href: 'https://www.instagram.com/stories/alice_a/4001/', value: 'Oui', timestamp: 9 }] };
  assert.equal(E.ownerOfV2(poll, 'story'), 'Oui'); // défaut de la V2
  assert.equal(E.ownerOf(poll, 'story'), 'alice_a');
  assert.equal(E.ownerOf({ string_map_data: { 'Media Owner': { value: 'bob_b' }, Comment: { value: 'x' } } }, 'comment'), 'bob_b');
});

ok('uaInfo regroupe les versions de l\'appli', () => {
  const a = E.uaInfo('Instagram 431.0.0.37.103 Android (34/14; 480dpi; 1080x2400; samsung; SM-A546B; a54x; s5e8835; fr_FR; 1)');
  const b = E.uaInfo('Instagram 449.0.0.37.103 Android (35/15; 480dpi; 1080x2400; samsung; SM-A546B; a54x; s5e8835; fr_FR; 2)');
  assert.equal(a.key, b.key);
  assert.equal(a.ver, 431); assert.equal(b.ver, 449); assert.equal(b.os, 'Android 15');
  assert.equal(E.uaInfo('Instagram 312.0.0.24.104 (iPhone14,5; iOS 17_1; fr_FR; fr; scale=3.00; 1170x2532; 5)').os, 'iOS 17.1');
  assert.equal(E.uaInfo('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36').label, 'Navigateur Chrome · Windows');
});

ok('nameKey : polices stylisées, petites capitales, accents décomposés, émojis', () => {
  assert.equal(E.nameKey('ℳ𝒶𝓉𝒽𝒾𝓈 🌙'), 'mathis');
  assert.equal(E.nameKey('𝕬𝖑𝖎𝖝'), 'alix');
  assert.equal(E.nameKey('ᴛʜᴏᴍᴀs'), 'thomas');
  assert.equal(E.nameKey('Le\u0301a  Dupont !'), 'lea dupont');
  assert.equal(E.nameExact('Le\u0301a Dupont'), E.nameExact('Léa Dupont'));
  assert.notEqual(E.nameExact('ℳ𝒶𝓉𝒽𝒾𝓈'), E.nameExact('Mathis')); // forme exacte : deux noms différents
});

ok('skeleton ne garde aucune valeur', () => {
  const r = { timestamp: 1735689600, media: [], label_values: [{ label: 'URL', value: 'https://www.instagram.com/reel/SECRET1/', href: 'https://www.instagram.com/reel/SECRET1/' }, { label: 'Owner', dict: [{ dict: [{ label: 'Name', value: 'Jean Secret' }] }] }] };
  const s = JSON.stringify(E.skeleton(r));
  assert.ok(!/SECRET|Jean/.test(s), s);
  assert.ok(s.includes('lien /reel/…') && s.includes('"Owner"') && s.includes('date'), s);
});

ok('describe et evKey distinguent Threads et abonnements', () => {
  assert.equal(E.describe('your_instagram_activity/threads/followers.json').title, 'Threads : tes abonnés');
  assert.equal(E.describe('connections/followers_and_following/followers_1.json').title, 'Tes abonnés');
  assert.equal(E.describe('your_instagram_activity/subscriptions/reels.json').title, 'Abonnements payants : reels');
  assert.equal(E.describe('your_instagram_activity/media/reels.json').title, 'Tes reels');
  assert.equal(E.describe('threads/followers.json').title, 'Threads : tes abonnés'); // clé de journal
  assert.equal(E.evKey('your_instagram_activity/threads/followers.json'), 'threads/followers');
  assert.equal(E.evKey('your_instagram_activity/subscriptions/reels.json'), 'subscriptions/reels');
  assert.equal(E.evKey('your_instagram_activity/media/reels.json'), 'reels');
  assert.equal(E.folderOf('your_instagram_activity/threads/liked_threads.json').key, 'threads');
  assert.ok(E.describe('ads_information/x/posts_you\'re_not_interested_in.json').title);
});

ok('realCount compte la liste emballée', () => {
  assert.equal(E.realCount({ label_values: [{ label: 'Nom', vec: [{ value: 'a' }, { value: 'b' }, { value: 'c' }] }] }, 1), 3);
  assert.equal(E.realCount({ likes: [1, 2] }, 2), 2);
});

ok('liaison : sûr, probable, ambigu, supprimé, entre comptes, exclusions', () => {
  const D = E.buildDir(Object.entries({
    alice_a: 'Alice A', 'mathis.k': 'ℳ𝒶𝓉𝒽𝒾𝓈 🌙', mathis_b: 'Mathis', 'emma.m1': 'Emma Martin', emmamartin_: 'Emma Martin',
    'lea.dpt': 'Le\u0301a Dupont', thomas_x: 'Thomas', test_public: 'Robin Test', test_prive: 'Robin Privé',
  }).map(([k, n]) => ({ k, n })));
  const conv = (c, otherName, extra) => Object.assign({ c, otherName, slug: c, group: false }, extra || {});
  const A = { acct: { u: 'test_public', name: 'Robin Test', selfNames: ['Robin Test'] }, known: new Set(['alice_a', 'mathis.k', 'emma.m1', 'lea.dpt', 'thomas_x']), convs: [
    conv('alicea', 'Alice A'), conv('instagramuser', 'Utilisateur Instagram'), conv('user', 'ℳ𝒶𝓉𝒽𝒾𝓈 🌙', { sl: [['mathis.k', 2]], slN: 2 }),
    conv('emma', 'Emma Martin'), conv('lea', 'Léa Dupont'), conv('zoe', 'Zoé Inconnue'), conv('robinprive', 'Robin Privé'), conv('thomas', 'ᴛʜᴏᴍᴀs'),
    conv('grp', '', { group: true }),
  ] };
  const B = { acct: { u: 'test_prive', name: 'Robin Privé', selfNames: ['Robin Privé'] }, known: new Set(['mathis.k']), convs: [conv('u', 'ℳ𝒶𝓉𝒽𝒾𝓈 🌙'), conv('robintest', 'Robin Test')] };
  const links = new Map([['test_public|lea', { k: 'test_public|lea', not: ['lea.dpt'] }]]);
  E.linkAll({ own: new Set(['test_public', 'test_prive']), D, links, accs: { test_public: A, test_prive: B } });
  const got = Object.fromEntries([...A.convs, ...B.convs].map(c => [c.c, [c.st || c.conf || null, c.au || null]]));
  assert.deepEqual(got.alicea, ['sur', 'alice_a']);
  assert.deepEqual(got.instagramuser, ['supprime', null]);
  assert.deepEqual(got.user, ['sur', 'mathis.k']);
  assert.deepEqual(got.emma, ['ambigu', null]);
  assert.deepEqual(got.lea, [null, null]); // exclu à la main : plus de suggestion
  assert.deepEqual(got.zoe, [null, null]);
  assert.deepEqual(got.robinprive, ['moi', 'test_prive']);
  assert.deepEqual(got.thomas, ['probable', 'thomas_x']);
  assert.deepEqual(got.grp, [null, null]);
  assert.deepEqual(got.u, ['sur', 'mathis.k']); // même nom déjà relié sur l'autre compte
  assert.deepEqual(got.robintest, ['moi', 'test_public']);
});

ok('un homonyme ne relie jamais automatiquement, même avec un indice de relation', () => {
  const D = E.buildDir([{ k: 'emma.m1', n: 'Emma Martin' }, { k: 'emmamartin_', n: 'Emma Martin' }]);
  const A = { acct: { u: 'me', name: 'Moi' }, known: new Set(['emma.m1', 'emmamartin_']), convs: [{ c: 'x', otherName: 'Emma Martin', slug: 'x', group: false }] };
  E.linkAll({ own: new Set(['me']), D, links: new Map(), accs: { me: A } });
  assert.notEqual(A.convs[0].conf, 'sur');
});

// ---------- 3.0.1 : structures réelles des exports de décembre 2026 ----------
const proprio = (u, name) => ({ title: 'Propriétaire', dict: [{ title: '', dict: [{ label: 'URL', value: 'https://linktr.ee/x' }, { label: 'Nom', value: name }, ...(u ? [{ label: 'Nom de profil', value: u }] : [])] }] });
const partner = u => ({ title: 'Partenaire de marque', dict: u ? [{ title: '', dict: [{ label: 'Nom de profil', value: u }] }] : [] });
const post = (owner, p2) => ({ timestamp: 1735689600, media: [], label_values: [{ label: 'URL', value: 'https://www.instagram.com/reel/AB12/', href: 'https://www.instagram.com/reel/AB12/' }, { label: 'Légende', value: 'x' }, { label: 'Titre', value: '' }, { title: 'Hashtags', dict: [{ label: 'Nom', value: '#a' }] }, owner, partner(p2)] });

ok('blocs « title » : le titre entre dans le chemin des libellés', () => {
  const keys = E.lvPairs(post(proprio('hugo_h', 'Hugo H'))).map(p => p.k + '=' + p.v);
  assert.ok(keys.includes('Propriétaire › Nom de profil=hugo_h'), keys.join(' | '));
  assert.ok(keys.includes('Propriétaire › Nom=Hugo H'));
  assert.ok(keys.includes('Hashtags › Nom=#a'));
  const ts = E.lvPairs({ label_values: [{ label: 'Heure de fin', timestamp_value: 1735689600 }] });
  assert.equal(ts[0].k, 'Heure de fin'); assert.equal(ts[0].v, 1735689600);
});

ok('ownerOf : Nom de profil du propriétaire, jamais son nom affiché ni le partenaire', () => {
  assert.equal(E.ownerOfV2(post(proprio('hugo_h', 'Hugo H')), 'like'), null); // la V2 ne le trouvait pas
  assert.equal(E.ownerOf(post(proprio('hugo_h', 'Hugo H')), 'like'), 'hugo_h');
  assert.equal(E.ownerOf(post(proprio('nina_n', 'Robin')), 'like'), 'nina_n');
  assert.equal(E.ownerOf(post(proprio(null, 'Robin')), 'like'), null);
  assert.equal(E.ownerOf(post(proprio(null, 'Zed'), 'marque_x'), 'like'), null);
  assert.equal(E.ownerOf(post(proprio('iris_i', 'Iris I'), 'marque_x'), 'saved'), 'iris_i');
  const poll = { timestamp: 1, media: [], label_values: [{ label: 'Option 1', value: 'Oui' }, { label: 'Ta réponse', value: 'Oui' }, proprio('bob_b', 'Bob B')] };
  assert.equal(E.ownerOf(poll, 'story'), 'bob_b');
});

ok('fichier à élément unique : un seul élément, pas un par libellé', () => {
  const one = { timestamp: 5, media: [], label_values: [{ label: 'Question', value: 'Ça va ?' }, { label: 'Ta réponse', value: '0.8' }, proprio('hugo_h', 'Hugo H')] };
  assert.equal(E.recordsOf(one).length, 1);
  assert.equal(E.recordsOf({ likes: [1, 2, 3] }).length, 3);
  assert.equal(E.recordsOf([1, 2]).length, 2);
  assert.equal(E.realCount(one, 3), 1);
  const adv = { media: [], label_values: [{ label: 'liste', vec: [{ value: 'A' }, { value: 'B' }, { value: 'C' }] }, { label: 'interactions', vec: [{ value: 'A' }, { value: 'D' }] }, { label: 'boutique', vec: [] }] };
  assert.equal(E.realCount(adv, 3), 5);
  assert.equal(E.realCount({ media: [], label_values: [{ label: 'Nom', vec: [{ value: 'x' }, { value: 'y' }] }] }, 1), 2);
});

ok('journaux : date rangée dans le premier média', () => {
  assert.equal(E.tsOfEv({ media: [{ uri: 'a.jpg', creation_timestamp: 1735689600 }], title: 'x' }), 1735689600);
  assert.equal(E.tsOfEv({ label_values: [{ label: 'Heure de création', timestamp_value: 1735689600 }] }), 1735689600);
  assert.equal(E.evKey('logged_information/past_instagram_insights/stories.json'), 'insights/stories');
  assert.equal(E.evKey('your_instagram_activity/media/stories.json'), 'stories');
});

ok('squelette : tous les libellés, titres de blocs gardés, aucune valeur', () => {
  const sk = E.skeleton(post(proprio('hugo_h', 'Hugo Secret')));
  const txt = JSON.stringify(sk);
  assert.ok(txt.includes('"Propriétaire"') && txt.includes('"Nom de profil"') && txt.includes('"Partenaire de marque"'), txt);
  assert.ok(!/hugo_h|Hugo Secret|AB12/.test(txt), txt);
  assert.equal(sk.label_values.length, 6);
  // « title » d'un ancien élément = pseudo : anonymisé
  assert.ok(!JSON.stringify(E.skeleton({ title: 'alice_a', string_list_data: [] })).includes('alice_a'));
});

ok('inventaire des libellés : chemins et types, sans valeurs', () => {
  const inv = E.labelInventory([post(proprio('hugo_h', 'Hugo H')), post(proprio(null, 'Zed'))]);
  const m = new Map(inv.labs.map(([k, n, t]) => [k, [n, t]]));
  assert.deepEqual(m.get('Propriétaire › Nom de profil'), [1, 'texte (un mot ou un pseudo)']);
  assert.equal(m.get('Propriétaire › Nom')[0], 2);
  assert.ok(!JSON.stringify(inv).includes('hugo_h'));
});

ok('relations sans emballage : reconnues par le nom du fichier', () => {
  assert.equal(E.relFileCat("profiles_you've_favorited"), 'favorites');
  assert.equal(E.relFileCat('close_friends'), 'close');
  const rl = E.relLists([{ title: '', string_list_data: [{ href: 'https://www.instagram.com/alice_a', value: 'alice_a', timestamp: 9 }] }], 'close_friends');
  assert.equal(rl[0][0], 'close');
  assert.equal(E.relItem({ timestamp: 9, media: [], label_values: [{ label: 'URL', value: 'https://www.instagram.com/troll_t' }, { label: 'Nom de profil', value: 'troll_t' }] }).u, 'troll_t');
  assert.equal(E.relLists([{}], 'followers_1')[0][0], 'followers');
});

/* ---------- 3.1 ---------- */
const eq = (a, b) => assert.equal(JSON.stringify(a), JSON.stringify(b));
// meta_account.json : « Services partagés » dont les libellés sont tes identifiants, ton nom et tes pseudos
const metaAccount = {
  timestamp: 1735689600, media: [], label_values: [
    { label: 'Identifiant du compte', value: '17841400000000001' },
    { title: 'Services partagés', dict: [
      { label: '17841400000000001', value: 'Instagram' },
      { label: '1000123456789', value: 'Facebook' },
      { label: 'Robin Tabanon', value: 'Facebook' },
      { label: 'rob.tbn', value: 'Instagram' },
      { label: 'rob.tbn.pv', value: 'Instagram' },
      { label: 'robintabanon', value: 'Threads' },
    ] },
    { label: 'Site web', value: 'https://www.jules-et-john-gravure.fr/contact', href: 'https://www.jules-et-john-gravure.fr/contact' },
    { label: 'Lien Facebook', value: 'https://www.facebook.com/robin.tabanon' },
    { label: 'Profil', value: 'https://www.instagram.com/robintabanon/' },
  ],
};
const SECRETS = /17841400000000001|1000123456789|Robin Tabanon|rob\.tbn|robintabanon|jules-et-john|robin\.tabanon/i;

ok('rapport : libellés-données masqués dès la création (sans contexte)', () => {
  const sk = JSON.stringify(E.skeleton(metaAccount));
  assert.ok(!SECRETS.test(sk), sk);
  assert.ok(sk.includes('"Services partagés"') && sk.includes('"Identifiant du compte"') && sk.includes('lien externe') && sk.includes('lien facebook.com') && sk.includes('lien de profil'), sk);
  const inv = JSON.stringify(E.labelInventory([metaAccount]));
  assert.ok(!SECRETS.test(inv), inv);
  assert.ok(inv.includes('Services partagés › ‹identifiant›'), inv);
});

ok('rapport : une structure enregistrée par la 3.0.1 est masquée à l\'affichage (sans réimport)', () => {
  // Ce que la 3.0.1 enregistrait : libellés en clair, domaine externe, segment de pseudo dans un lien Instagram
  const old = { label_values: [{ title: 'Services partagés', dict: [{ label: '17841400000000001', value: 'texte' }, { label: 'Robin Tabanon', value: 'texte' }, { label: 'rob.tbn', value: 'texte' }, { label: 'Robin', value: 'texte' }] },
    { label: 'Site web', value: 'lien www.jules-et-john-gravure.fr', href: 'lien jules-et-john-gravure.fr' }, { label: 'Profil', value: 'lien instagram.com/robintabanon/…' }, { label: 'Explorer', value: 'lien instagram.com/explore/…' }] };
  const oldLabs = { of: 1, total: 1, labs: [['Services partagés › Robin Tabanon', 1, 'texte'], ['Services partagés › 17841400000000001', 1, 'texte'], ['Site web', 1, 'lien jules-et-john-gravure.fr / texte']] };
  const K = E.scrubKeys(['rob.tbn', 'rob.tbn.pv', 'robintabanon'], ['Robin Tabanon']);
  const s1 = JSON.stringify(E.scrubSkel(old, K)), s2 = JSON.stringify(E.scrubLabs(oldLabs, K));
  assert.ok(!SECRETS.test(s1) && !/"Robin"/.test(s1), s1);
  assert.ok(!SECRETS.test(s2), s2);
  assert.ok(s1.includes('lien /explore/…') && s1.includes('lien /<pseudo>/…') && s1.includes('lien externe'), s1);
  assert.ok(s1.includes('"Services partagés"') && s1.includes('"Site web"'), s1);
  assert.equal(E.scrubPath('your_instagram_activity/messages/inbox/rob.tbn_1784140000/message_1.json', K), 'your_instagram_activity/messages/inbox/‹dossier›/message_1.json');
});

ok('rapport : les vrais libellés de Meta restent lisibles', () => {
  for (const l of ['Propriétaire', 'Nom de profil', 'URL externe', 'Partenaire de marque', 'Hashtags', 'Media Owner', 'Cookie Name', 'Date de création', 'Heure', 'Adresse IP', 'Identifiant du compte', 'Compte Instagram', 'Services partagés'])
    assert.equal(E.scrubText(l, null, 'label'), l, l);
  for (const [l, want] of [['robin@exemple.fr', '‹e-mail›'], ['@rob.tbn', '‹@pseudo›'], ['+33 6 12 34 56 78', '‹numéro›'], ['Jules & John', '‹nom ?›'], ['Page de Robin Tabanon', '‹contient un nom ?›'], ['monsite.fr', '‹pseudo ou domaine›'], ['facebook.com', 'facebook.com']])
    assert.equal(E.scrubText(l, null, 'label'), want, l);
});

ok('liens : domaines externes masqués, plateformes connues gardées, aucun segment de pseudo', () => {
  assert.equal(E.linkKind('https://www.monsite-perso.fr/robin'), 'lien externe');
  assert.equal(E.linkKind('https://l.facebook.com/l.php?u=x'), 'lien facebook.com');
  assert.equal(E.linkKind('https://www.threads.net/@zed_z'), 'lien threads.net');
  assert.equal(E.linkKind('https://www.instagram.com/robtbn/'), 'lien de profil');
  assert.equal(E.linkKind('https://www.instagram.com/robtbn/saved/'), 'lien /<pseudo>/…');
  assert.equal(E.linkKind('https://www.instagram.com/explore/tags/peche/'), 'lien /explore/…');
  assert.equal(E.linkKind('https://www.instagram.com/p/AB12/'), 'lien /p/…');
});

ok('titres : Threads en français, deux fichiers jamais sous le même titre', () => {
  assert.equal(E.describe("your_instagram_activity/threads/follow_requests_you've_received.json").title, "Threads : demandes d'abonnement reçues");
  assert.equal(E.describe('threads/blocked_profiles.json').title, 'Threads : comptes bloqués');
  assert.ok(!/[a-z]_[a-z]/.test(E.describe('threads/some_new_file.json').title));
  const t = E.uniqueTitles(['posts', 'posts_1', 'liked_posts']);
  assert.notEqual(t.get('posts'), t.get('posts_1'));
  assert.equal(t.get('posts_1'), 'Tes publications · partie 1');
  assert.equal(t.get('liked_posts'), 'Publications aimées');
  const t2 = E.uniqueTitles(['a/x/stories.json', 'b/y/stories.json']);
  assert.notEqual(t2.get('a/x/stories.json'), t2.get('b/y/stories.json'));
});

ok('historique : arrivées, départs, retours, points exacts et fourchette entre les instantanés', () => {
  const D = s => Date.UTC(...s.split('-').map((x, i) => (i === 1 ? x - 1 : +x))) / 1000;
  const M = o => new Map(Object.entries(o).map(([u, d]) => [u, d ? D(d) : 0]));
  const H = E.relHistory([
    { id: 'c', date: '2026-12-01', F: M({ ana: '2025-03-01', bob: '2025-06-01', eve: '2026-02-01', fay: 0 }), G: M({ ana: '2025-01-01' }) },
    { id: 'a', date: '2026-01-10', F: M({ ana: '2025-03-01', bob: '2025-06-01', cid: 0, dan: '2025-12-01' }), G: M({ ana: '2025-01-01', zed: '2024-01-01' }) },
    { id: 'b', date: '2026-06-10', F: M({ ana: '2025-03-01', cid: 0, dan: '2026-04-01', eve: '2026-02-01' }), G: M({ ana: '2025-01-01' }), unf: M({ zed: '2026-03-05' }) },
  ]);
  eq([...H.dates], ['2026-01-10', '2026-06-10', '2026-12-01']);
  const f = H.cats.followers, [s1, s2] = f.steps;
  eq(s1.plus.map(p => p.u), ['eve']);
  eq(s1.minus.map(p => p.u), ['bob']);
  eq(s1.refollow.map(p => p.u), ['dan']); // date d'abonnement postérieure au premier export : parti puis revenu
  eq(s2.plus.map(p => p.u + ':' + p.kind), ['bob:back', 'fay:new']);
  eq(s2.minus.map(p => p.u).sort(), ['cid', 'dan']);
  assert.equal(f.stints.get('bob').length, 2);
  // Aux instantanés : compte exact ; entre eux : minimum ≤ maximum ; avant le premier : minimum seul
  for (const p of f.curve) {
    if (p.snap >= 0) { assert.equal(p.lo, f.counts[p.snap]); assert.equal(p.hi, p.lo); }
    else if (p.t < H.T[0]) assert.equal(p.hi, null);
    else assert.ok(p.lo <= p.hi);
  }
  assert.ok(f.curve.some(p => p.hi > p.lo));
  // Désabonnement noté par Instagram : date exacte
  const z = H.cats.following.steps[0].minus.find(m => m.u === 'zed');
  assert.ok(z.exact && z.lo === D('2026-03-05'));
  // Un seul instantané : une courbe minimale honnête
  const H1 = E.relHistory([{ id: 'x', date: '2026-12-01', F: M({ a: '2026-01-01', b: 0 }), G: new Map() }]);
  const last = H1.cats.followers.curve[H1.cats.followers.curve.length - 1];
  assert.equal(last.lo, 2); assert.equal(last.hi, 2);
  assert.ok(H1.cats.followers.curve.filter(p => p.snap < 0).every(p => p.hi === null && p.lo <= 1));
  const df = E.snapDiff(H.sets[0].F, H.sets[2].F);
  eq(df.plus.map(p => p.u).sort(), ['eve', 'fay']);
  eq(df.minus.map(p => p.u).sort(), ['cid', 'dan']);
});

/* ---------- 3.2 ---------- */
ok('rapport : clés techniques et libellés courants ne sont plus masqués à tort', () => {
  const K = E.scrubKeys(['rob.tbn', 'test_public', 'nature'], ['Robin Test', 'Rose Dupont', 'Marie Test']);
  for (const k of ['exif_data', 'scene_capture_type', 'date_time_original', 'source_type', 'image_versions2', 'has_camera_metadata'])
    assert.equal(E.scrubText(k, K, 'label'), k, k);
  for (const w of ['iso', 'aperture', 'software', 'orientation', 'lens_model'])
    assert.equal(E.scrubText(w, null, 'label'), w, w);
  // Libellés de Meta en français où un mot courant recoupe un prénom ou un pseudo connu
  for (const l of ['Mode test des publicités', 'Couleur rose du thème', 'Paramètres de nature', 'Nom de la page Test'])
    assert.equal(E.scrubText(l, K, 'label'), l, l);
  // … mais les vrais noms et pseudos restent masqués
  for (const [l, want] of [['Robin Test', '‹nom›'], ['Rose', '‹contient un nom›'], ['Page de Robin Test', '‹contient un nom›'], ['Profil Rose Dupont', '‹contient un nom›'],
    ['rob.tbn', '‹pseudo›'], ['test_public', '‹pseudo›'], ['nature', '‹pseudo›'], ['Compte rob.tbn', '‹pseudo›'], ['17841400000000001', '‹identifiant›'], ['marius_47', '‹pseudo ou domaine›']])
    assert.equal(E.scrubText(l, K, 'label'), want, l);
  const labs = JSON.stringify(E.scrubLabs({ of: 1, total: 1, labs: [['media_metadata › photo_metadata › exif_data › scene_capture_type', 1, 'texte']] }, K));
  assert.ok(labs.includes('exif_data › scene_capture_type'), labs);
});

await (async () => {
  const lock = await E.pinMake('2468', 60);
  assert.equal(lock.len, 4); assert.equal(lock.delay, 60);
  assert.ok(!JSON.stringify(lock).includes('2468'));
  assert.equal(await E.pinCheck('2468', lock), true);
  assert.equal(await E.pinCheck('2469', lock), false);
  assert.equal(await E.pinCheck('', lock), false);
  assert.equal(await E.pinCheck('2468', null), false);
  const other = await E.pinMake('2468', 0);
  assert.notEqual(other.hash, lock.hash); // sel différent à chaque fois
  eq([1, 4, 5, 6, 9, 20].map(E.pinWait), [0, 0, 30, 60, 480, 900]);
  n++; console.log('ok code de verrouillage : empreinte salée, jamais le code, attente après 5 erreurs');
})();

ok('bilan annuel : totaux, évolution, mois, jour le plus actif, personnes, mots', () => {
  const D = (s, h = 12) => new Date(s + 'T' + String(h).padStart(2, '0') + ':00:00').getTime() / 1000;
  const acts = [
    { k: 'like', u: 'ana', ts: D('2025-03-02') }, { k: 'like_c', u: 'ana', ts: D('2025-03-02', 13) }, { k: 'comment', u: 'bob', ts: D('2025-03-02', 14) },
    { k: 'story_like', u: 'ana', ts: D('2025-07-10') }, { k: 'saved', u: null, ts: D('2025-07-11') }, { k: 'view', u: 'zed', ts: D('2025-07-11') },
    { k: 'like', u: 'moi_pv', ts: D('2025-08-01') }, { k: 'like', u: 'ana', ts: D('2024-05-01') }, { k: 'like', u: 'ana', ts: D('2024-05-02') }, { k: 'like', u: 'x', ts: 0 },
  ];
  const convs = [
    { a: 'p', c: 'c1', u: 'bob', title: 'Bob', months: { '2025-03': [3, 2], '2025-04': [1, 0], '2024-12': [2, 2] } },
    { a: 'p', c: 'c2', u: null, title: 'Les potes', group: true, months: { '2025-03': [1, 9] } },
  ];
  const msgs = [
    { f: 'Moi', ts: D('2025-03-02', 20), x: 'Vivement le barbecue samedi 🔥' }, { f: 'Moi', ts: D('2025-03-02', 21), x: 'barbecue confirmé 🔥🔥' },
    { f: 'Bob', ts: D('2025-03-02', 22), x: 'parfait parfait parfait' }, { f: 'Moi', ts: D('2024-12-31', 22), x: 'ancien barbecue' },
  ];
  const Y = E.yearStats({ acts, convs, msgs, ads: [D('2025-01-05'), D('2024-01-05')], logins: [D('2025-02-01')],
    F: new Map([['eve', D('2025-06-01')], ['old', D('2023-01-01')], ['moi_pv', D('2025-01-01')]]), G: new Map([['bob', D('2025-02-01')]]),
    self: new Set(['Moi']), own: new Set(['moi_pv']) }, 2025);
  eq(Y.totals, { like: 3, comment: 1, story: 1, saved: 1, sent: 5, received: 11, convs: 2, ads: 1, logins: 1 });
  eq([Y.prev.like, Y.prev.sent, Y.prev.convs, Y.prev.ads], [2, 2, 1, 1]);
  assert.equal(Y.months['2025-03'], 3); assert.equal(Y.months['2025-07'], 2); assert.equal(Object.keys(Y.months).length, 12);
  assert.equal(Y.monthsMsg['2025-03'], 4);
  eq(Y.bestDay, { date: '2025-03-02', n: 5 }); // 3 interactions + 2 messages envoyés
  eq(Y.bestMonth, { month: '2025-03', n: 7 });
  eq(Y.people.map(p => p.u), ['bob', 'ana']); // bob : 6 messages + 1 commentaire ; ton propre compte jamais classé
  assert.equal(Y.topConv.c, 'c2'); assert.equal(Y.topConv.n, 10);
  assert.equal(Y.words[0][0], 'barbecue'); assert.equal(Y.words[0][1], 2);
  assert.ok(!Y.words.some(([w]) => w === 'parfait'), 'mots des autres exclus');
  eq(Y.emos[0], ['🔥', 3]);
  eq(Y.newF.map(x => x.u), ['eve']); eq(Y.newG.map(x => x.u), ['bob']);
  assert.equal(Y.heat.reduce((a, b) => a + b, 0), 8); // 6 interactions (vues exclues) + 2 messages envoyés
  assert.equal(Y.days, 4);
});

/* ---------- 4.0 ---------- */
ok('messages : appels et textes automatiques reconnus, mots courants écartés', () => {
  const k = x => E.msgClass({ k: 'texte', x });
  for (const x of ['Audio call ended', 'Video chat ended', 'You missed an audio call', 'Robin started an audio call', 'Appel vocal terminé', 'Léa a manqué votre appel vidéo', 'Missed video call'])
    assert.equal(k(x), 'appel', x);
  for (const x of ['Robin named the group Les potes', 'Léa a quitté le groupe', 'Liked a message', 'Bob a défini votre surnom sur Bobby', 'This message was unsent', 'Vous pouvez maintenant vous envoyer des messages'])
    assert.equal(k(x), 'systeme', x);
  for (const x of ['Tu as appelé ta grand-mère ?', 'appel moi ce soir', 'Le call de demain est annulé', 'On se fait un appel vidéo ?'])
    assert.equal(k(x), 'texte', x);
  assert.equal(E.msgClass({ k: 'partage', l: 'https://www.instagram.com/reel/AB12/' }), 'partage');
  assert.equal(E.fmtOf({ l: 'https://www.instagram.com/reel/AB12/' }, 'partage'), 'reel');
  assert.equal(E.fmtOf({ l: 'https://www.instagram.com/p/AB12/' }, 'partage'), 'publication');
  assert.equal(E.fmtOf({}, 'audio'), 'vocal');
  const words = [];
  E.eachWord("Comment tu étais ? J'avais dit que le barbecue était génial, audio call", w => words.push(w));
  eq(words, ['barbecue', 'génial']);
});

ok('conversation : envois, relances, délais médians, records, formats, rires, nuit', () => {
  const T = s => new Date(s).getTime() / 1000;
  const me = 'Moi', ot = 'Léa';
  const msgs = [
    { f: me, ts: T('2025-03-01T10:00:00'), o: 0, k: 'texte', x: 'Salut ça va ?' },
    { f: ot, ts: T('2025-03-01T10:10:00'), o: 0, k: 'texte', x: 'Oui mdr et toi 😂' },
    { f: me, ts: T('2025-03-01T10:12:00'), o: 0, k: 'texte', x: 'Tranquille hahaha' },
    { f: ot, ts: T('2025-03-02T02:30:00'), o: 0, k: 'texte', x: 'Tu dors ?' },
    { f: me, ts: T('2025-03-02T02:34:00'), o: 0, k: 'texte', x: 'Non, je regarde un film très long avec beaucoup de mots dedans' },
    { f: ot, ts: T('2025-03-02T02:35:00'), o: 0, k: 'texte', x: 'Audio call ended' },
    { f: ot, ts: T('2025-03-03T09:00:00'), o: 0, k: 'partage', l: 'https://www.instagram.com/reel/XYZ/' },
    { f: me, ts: T('2025-03-20T12:00:00'), o: 0, k: 'texte', x: 'Hey, ça fait longtemps !' }, // relance après 17 jours
    { f: ot, ts: T('2025-03-20T12:20:00'), o: 0, k: 'audio' },
    { f: ot, ts: T('2025-03-20T12:21:00'), o: 0, k: 'texte', x: 'Bob a quitté le groupe' },
  ];
  const { D } = E.convDeep(msgs, new Set([me]), false);
  assert.equal(D.sent, 4); assert.equal(D.recv, 5); assert.equal(D.sys, 1);
  assert.equal(D.relMe, 1); assert.equal(D.relThem, 0); assert.equal(D.firstMe, true);
  // Délais de Léa : 10 min, 16 h 18 (nuit), 1 min, 20 min → médiane (10 + 20) / 2 = 15 min ; les tiens : 2 et 4 min → 3 min
  assert.equal(D.rtThem, 900); assert.equal(D.nRtThem, 4);
  assert.equal(D.rtMe, 180); assert.equal(D.nRtMe, 2);
  assert.equal(D.night, 3); assert.equal(D.nightMe, 1);
  assert.equal(D.laughMe, 1); assert.equal(D.laughThem, 2);
  assert.equal(D.fmt.reel, 1); assert.equal(D.fmt.appel, 1); assert.equal(D.fmt.vocal, 1); assert.equal(D.fmt.texte, 6);
  assert.equal(D.longest.me, true);
  eq(D.streak, { n: 3, from: '2025-03-01', to: '2025-03-03' });
  assert.equal(D.silence.me, true); assert.ok(D.silence.s > 16 * 86400);
  eq(D.bestDay, { date: '2025-03-01', n: 3 });
  const b = E.relationBalance(Object.assign({}, D, { nRtMe: 5, nRtThem: 5 }));
  assert.ok(b.v > 0 && b.v < 1);
  eq(E.longestStreak(['2025-01-01', '2025-01-03', '2025-01-04', '2025-01-05', '2024-12-31']), { n: 3, from: '2025-01-03', to: '2025-01-05' });
});

ok('mots-dièse : bloc Hashtags et légende d\'une publication aimée', () => {
  const r = { timestamp: 1, label_values: [{ label: 'Légende', value: 'Super sortie #Peche #brochet' }, { title: 'Hashtags', dict: [{ label: 'Nom', value: '#peche' }, { label: 'Nom', value: '#lot' }] }, { label: 'URL', value: 'https://www.instagram.com/p/AB/#x' }] };
  eq(E.tagsOf(r).sort(), ['brochet', 'lot', 'peche']);
});

ok('anecdotes : uniquement des faits présents dans les données, noms à flouter listés', () => {
  assert.equal(E.anecdotes({}).length, 0); // aucune donnée, aucune anecdote inventée
  const day = s => Math.floor(new Date(s).getTime() / 1000);
  const deep = { sent: 400, recv: 600, laughMe: 12, laughThem: 30, nightMe: 40, wordsMe: 90000, longest: { n: 1200, ts: day('2024-05-02T21:00:00'), me: true },
    bestDay: { date: '2024-05-02', n: 85 }, streak: { n: 12, from: '2024-04-01', to: '2024-04-12' }, silence: { s: 200 * 86400, from: day('2023-01-01T10:00:00'), to: day('2023-07-20T10:00:00'), me: false },
    fmt: { vocal: 20, reel: 2 }, relMe: 5, relThem: 9 };
  const F = E.anecdotes({ deep, nightName: 'Léa', bestDayName: 'Emma', streakName: 'Emma', silenceName: 'Bob', rtMe: 240, rtThem: 1800,
    emo: ['😂', 50], word: ['barbecue', 9], peak: { i: 6 * 24 + 22, n: 40 }, likes: 3000, likesFrom: day('2022-01-01T00:00:00'), likesTo: day('2022-12-31T23:59:00'),
    topLike: ['Alice A', 120], ghosts: 4, lost: { name: 'Mathis', n: 340, since: 240 * 86400 }, ads: 900, adsFrom: day('2025-01-01T12:00:00'), advertisers: 3,
    logins: 40, loginsFrom: day('2024-06-01T12:00:00'), oldest: { name: 'Pierre', ts: day('2019-02-03T12:00:00') }, followers: 200, mutual: 150,
    epoch: { year: '2021', name: 'Azur', n: 4000 }, bestMonth: { label: 'mars 2024', n: 2100 }, firstMsg: { ts: day('2018-06-01T12:00:00'), name: 'Pierre' } });
  const by = Object.fromEntries(F.map(f => [f.id, f]));
  assert.ok(!by.reels, 'reels : moins de 3, pas d\'anecdote');
  assert.match(by.rires.text, /Tu as ri 12 fois/); assert.match(by.rires.text, /On rit plus avec toi/);
  assert.match(by.nuit.text, /40 de tes messages .* 10 % de tout ce que tu as envoyé\. Ton complice de nuit : Léa\./); eq(by.nuit.hide, ['Léa']);
  assert.match(by.pages.text, /90\u202f000 mots .* 360 pages de livre, soit 1,1 roman\./);
  assert.match(by.long.text, /^Ton plus long message fait 1\u202f200 caractères, le 2 mai 2024/);
  assert.match(by.delais.text, /tu réponds en 4 min ; on te répond en 30 min\. Tu dégaines plus vite\./);
  assert.match(by.heure.text, /le dimanche vers 22 h/);
  assert.match(by.likes.text, /3\u202f000 likes donnés depuis janvier 2022, soit 8,2 par jour/);
  assert.match(by.mutuels.text, /^75 %/);
  assert.match(by.silence.text, /on t'a relancé le 20 juillet 2023/);
  assert.match(by.premier.text, /1 juin 2018, avec Pierre\./);
  for (const f of F) {
    assert.ok(['content', 'rieur', 'surpris', 'nuit', 'fier', 'pensif', 'nostalgique'].includes(f.mood), f.id);
    for (const h of f.hide) assert.ok(f.text.includes(h), f.id + ' : nom à flouter absent du texte');
  }
  assert.equal(new Set(F.map(f => f.id)).size, F.length);
});

ok('ce jour-là : même jour et même mois, années précédentes seulement, le plus récent d\'abord', () => {
  const ts = s => Math.floor(new Date(s).getTime() / 1000);
  const items = [{ ts: ts('2024-04-10T09:00:00'), k: 'a' }, { ts: ts('2022-04-10T23:30:00'), k: 'b' }, { ts: ts('2024-04-11T00:30:00'), k: 'c' },
    { ts: ts('2026-04-10T08:00:00'), k: 'cette année' }, { ts: 0, k: 'sans date' }, { ts: ts('2024-04-10T20:00:00'), k: 'd' }];
  const R = E.onThisDay(items, new Date('2026-04-10T12:00:00'));
  eq(R.map(r => [r.year, r.ago, r.list.map(x => x.k)]), [[2024, 2, ['a', 'd']], [2022, 4, ['b']]]);
});

ok('moments datés : publications, photo et changements de profil (jamais l\'e-mail ni le téléphone)', () => {
  eq(E.momentOf('posts_1', { media: [{ uri: 'x.jpg', creation_timestamp: 1, title: '' }], title: 'Sortie brochet' }), { kind: 'post', caption: 'Sortie brochet' });
  eq(E.momentOf('reels', { media: [{ title: 'Soudure du tournebroche' }] }), { kind: 'reel', caption: 'Soudure du tournebroche' });
  eq(E.momentOf('profile_photos', { media: [] }), { kind: 'photo' });
  const ch = (field, nv) => ({ string_map_data: { Changed: { value: field }, 'Previous Value': { value: 'ancien' }, 'New Value': { value: nv }, 'Change Date': { timestamp: 1700000000 } } });
  eq(E.momentOf('profile_changes', ch('Name', 'Robin T.')), { kind: 'profil', field: 'nom', value: 'Robin T.' });
  eq(E.momentOf('profile_changes', ch('Email', 'robin@exemple.fr')), { kind: 'profil', field: 'adresse e-mail', value: '' });
  eq(E.momentOf('profile_changes', ch('Phone Number', '0600000000')), { kind: 'profil', field: 'numéro de téléphone', value: '' });
  assert.equal(E.momentOf('login_activity', {}), null);
  assert.equal(E.momentOf('insights/stories', {}), null); // statistiques passées : pas une de tes stories
  assert.ok(E.MOMENT_F.test('posts_12') && !E.MOMENT_F.test('posts_viewed'));
});

ok('messages : modifications, réactions, suppressions et pièces jointes écartées (anglais et français)', () => {
  const sys = x => E.msgClass({ k: 'texte', x });
  for (const x of ['Edited', '(modifié)', 'Message supprimé', 'You edited a message', 'Léa a modifié un message', 'Vous avez modifié votre message',
    'Reacted ❤️ to your message', 'Léa a réagi 😂 à votre message', 'Bob removed a reaction', 'Vous avez retiré votre réaction', 'You unsent a message',
    'Léa a annulé l\u2019envoi d\u2019un message', 'This message was deleted', 'Bob sent a photo', 'Léa a envoyé un autocollant', 'Vous avez envoyé une pièce jointe.'])
    assert.equal(sys(x), 'systeme', x);
  for (const x of ["J'ai modifié", 'Message supprimé par erreur ?', "T'as vu ton message ?", 'Je t\u2019ai envoyé une photo hier, tu l\u2019as vue ?', 'Edited à 2 h du mat 😂'])
    assert.equal(sys(x), 'texte', x);
  assert.equal(E.cleanMsgText('On se voit demain (edited)'), 'On se voit demain');
  assert.equal(E.cleanMsgText('Rdv 18 h · Modifié'), 'Rdv 18 h');
  const words = []; E.eachWord(E.cleanMsgText('Barbecue demain (edited) edited modifié'), w => words.push(w));
  eq(words, ['barbecue', 'demain']);
  assert.equal(E.AGG_V, 5);
});

ok('recherche : mot entier par défaut, accents, cédille et ligatures, « contient » en option', () => {
  const corpus = msgs => { const text = msgs.map(E.normText); const off = []; let p = 0; for (const t of text) { off.push(p); p += t.length + 1; }
    return { text: text.join('\n'), off: Uint32Array.from(off), ci: Uint32Array.from(msgs.map(() => 0)), ts: Uint32Array.from(msgs.map((_, i) => 1000 + i)), me: Uint8Array.from(msgs.map((_, i) => i % 2)) }; };
  const C = corpus(['Notre amitié compte', "Salut l'ami !", 'AMI pour la vie', 'Les amis du lycée', 'Un garçon génial', 'Il était une fois', 'Mon cœur', 'ami ami ami']);
  const find = (q, o) => { const r = E.searchIn(C, E.searchPlan(q, o, E.buildVocab(C.text)), {}); return [r.total, r.occ, r.hits.map(h => h.i).sort()]; };
  eq(find('ami'), [3, 5, [1, 2, 7]]); // ni « amitié » ni « amis »
  eq(find('ami', { mode: 'contains' }), [5, 7, [0, 1, 2, 3, 7]]);
  eq(find('garcon'), [1, 1, [4]]); // c trouve ç
  eq(find('ETAIT'), [1, 1, [5]]); // casse et accents
  eq(find('coeur'), [1, 1, [6]]); // œ
  eq(find('été'), [0, 0, []]); // mot entier : « été » n'est pas dans « était »
  eq(find('ami vie'), [1, 1, [2]]); // tous les termes
  const me = E.searchIn(C, E.searchPlan('ami'), { who: 'me' });
  eq(me.hits.map(h => h.i).sort(), [1, 7]);
});

ok('recherche : orthographe approchante (pluriels, une faute à partir de 5 lettres)', () => {
  assert.ok(E.within1('barbecu', 'barbecue') && E.within1('barbceue', 'barbecue') && E.within1('barbekue', 'barbecue'));
  assert.ok(!E.within1('barbe', 'barbecue') && !E.within1('brabceue', 'barbecue'));
  const vocab = E.buildVocab('barbecue barbecues ami amis chat chats cheval chevaux soiree soirees soire');
  eq(E.termVariants('barbecu', vocab, true).sort(), ['barbecu', 'barbecue', 'barbecues']);
  eq(E.termVariants('chat', vocab, true).sort(), ['chat', 'chats']); // pluriel oui, faute de frappe non (moins de 5 lettres)
  eq(E.termVariants('chat', vocab, false), ['chat']); // option désactivée
  eq(E.termVariants('cheval', vocab, true).sort(), ['cheval', 'chevaux']);
  const P = E.searchPlan('soirée', { fuzzy: true }, vocab);
  eq(P.parts[0].vs.sort(), ['soire', 'soiree', 'soirees']);
  const R = E.hlRanges('La Soirée était top, les soirées aussi', P);
  eq(R, [[3, 9], [25, 32]]);
});


/* ---------- 5.0 : socle multi-plateformes, lecteur sélectif, YouTube et YouTube Music ---------- */
const { ytTakeout, ytWatchOnly, snapArchive } = await import(new URL('tests/fixtures-yt.mjs', here));
const TK = ytTakeout(new Date(2026, 11, 20, 12));
const W0 = TK.W.map(it => Y.watchEntry(it)).filter(Boolean).sort((a, b) => a.tm - b.tm);
const S0 = TK.S.map(it => Y.searchEntry(it)).filter(Boolean);

ok('YouTube : titres et artistes nettoyés (préfixes FR et EN, « - Topic », « - Sujet »)', () => {
  const w = Y.watchEntry({ header: 'YouTube Music', title: 'Vous avez regardé DAMBALLAH', titleUrl: 'https://music.youtube.com/watch?v=abcdef123', subtitles: [{ name: 'Luidji - Topic', url: 'https://www.youtube.com/channel/UCabcdefghijklmn' }], time: '2026-12-20T17:35:36.123Z', products: ['YouTube'] });
  eq([w.t, w.c, w.k, w.m, w.v, w.cu, w.tm], ['DAMBALLAH', 'Luidji', 'luidji', 1, 'abcdef123', 'UCabcdefghijklmn', Date.parse('2026-12-20T17:35:36.123Z')]);
  eq(Y.cleanTitle('Watched Lomepal - Trop beau'), 'Lomepal - Trop beau');
  eq([Y.cleanArtist('Lomepal - Sujet'), Y.cleanArtist('Nekfeu - Topic'), Y.cleanArtist('Topic Records')], ['Lomepal', 'Nekfeu', 'Topic Records']);
  // La chaîne officielle des clips rejoint l'artiste
  eq([Y.keyOf('DamsoVEVO'), Y.keyOf('Damso'), Y.keyOf('Élodie')], ['damso', 'damso', 'elodie']);
});
ok('YouTube : musique ou vidéo d\'après « header » ou le lien, jamais « products »', () => {
  const base = { title: 'Vous avez regardé X', subtitles: [{ name: 'A' }], time: '2025-01-01T10:00:00Z', products: ['YouTube'] };
  eq(Y.watchEntry(Object.assign({}, base, { header: 'YouTube Music', titleUrl: 'https://www.youtube.com/watch?v=aaaaaa1' })).m, 1);
  eq(Y.watchEntry(Object.assign({}, base, { header: 'YouTube', titleUrl: 'https://music.youtube.com/watch?v=aaaaaa1' })).m, 1);
  eq(Y.watchEntry(Object.assign({}, base, { header: 'YouTube', titleUrl: 'https://www.youtube.com/watch?v=aaaaaa1', products: ['YouTube Music'] })).m, 0);
});
ok('YouTube : vidéos supprimées ou indisponibles gardées sans titre, publicités marquées (FR et EN)', () => {
  const g1 = Y.watchEntry({ header: 'YouTube', title: 'Vous avez regardé une vidéo qui a été supprimée', time: '2020-04-01T10:00:00Z' });
  const g2 = Y.watchEntry({ header: 'YouTube', title: 'Watched https://www.youtube.com/watch?v=xyzxyz1', titleUrl: 'https://www.youtube.com/watch?v=xyzxyz1', time: '2020-04-01T10:00:00Z' });
  eq([g1.g, g1.t, g1.k, g2.g, g2.t], [1, '', '', 1, '']);
  const a1 = Y.watchEntry({ header: 'YouTube', title: 'Vous avez regardé Promo', titleUrl: 'https://www.youtube.com/watch?v=pubpub1', time: '2025-01-01T10:00:00Z', details: [{ name: 'Issu des annonces Google' }] });
  const a2 = Y.watchEntry({ header: 'YouTube', title: 'Watched Sale', time: '2025-01-01T10:00:00Z', titleUrl: 'https://www.youtube.com/watch?v=pubpub2', details: [{ name: 'From Google Ads' }] });
  eq([a1.ad, a2.ad], [1, 1]);
  eq(Y.watchEntry({ header: 'YouTube', title: 'Vous avez recherché chats', time: '2025-01-01T10:00:00Z' }), null); // une recherche n'est pas un visionnage
  eq(Y.watchEntry({ header: 'YouTube', title: 'Vous avez regardé X', time: 'pas une date' }), null);
  eq([W0.length, W0.filter(r => r.ad).length, W0.filter(r => r.g).length], [TK.EXPECT.watch, TK.EXPECT.ads, TK.EXPECT.gone]);
});
ok('YouTube : recherches (préfixes FR et EN, lien de recherche, publicités écartées)', () => {
  eq(S0.length, TK.EXPECT.searches);
  eq(Y.searchEntry({ header: 'YouTube', title: 'Searched for fouloscopie', time: '2026-01-01T10:00:00Z' }).q, 'fouloscopie');
  eq(Y.searchEntry({ header: 'YouTube', title: 'Autre chose', titleUrl: 'https://www.youtube.com/results?search_query=relativit%C3%A9+g%C3%A9n%C3%A9rale', time: '2026-01-01T10:00:00Z' }).q, 'relativité générale');
  eq(S0.find(x => /lomepal/.test(x.q)).m, 1);
});
ok('CSV : guillemets, guillemets doublés, retours à la ligne, BOM, point-virgule, tableaux séparés', () => {
  eq(E.parseCSV('\uFEFFa,b\r\n"x, y","il a dit ""oui"""\r\n"deux\nlignes",3'), [['a', 'b'], ['x, y', 'il a dit "oui"'], ['deux\nlignes', '3']]);
  eq(E.parseCSV('Titre;Nombre\n"A;B";2\n'), [['Titre', 'Nombre'], ['A;B', '2']]);
  const T = E.csvTables('Playlist Id,Title\nPL1,Road trip\n\nVideo Id,Time Added\nabc,2022-01-01 10:00:00 UTC\n');
  eq(T.map(t => [t.head, t.rows]), [[['Playlist Id', 'Title'], [['PL1', 'Road trip']]], [['Video Id', 'Time Added'], [['abc', '2022-01-01 10:00:00 UTC']]]]);
  eq(Y.parseTime('2023-05-04 18:22:10 UTC'), Date.UTC(2023, 4, 4, 18, 22, 10));
});
ok('YouTube : fichiers Takeout reconnus (français et anglais), médias et pages web sans données ignorés, historique HTML lu (5.1)', () => {
  const R = 'Takeout/YouTube et YouTube Music/';
  const k = p => (Y.classify(p) || {}).kind || null;
  eq([k(R + 'historique/watch-history.json'), k(R + 'historique/historique-des-vidéos-regardées.json'), k('Takeout/YouTube and YouTube Music/history/search-history.json'), k(R + 'historique/Historique des recherches.json')], ['watch', 'watch', 'search', 'search']);
  eq([k(R + 'abonnements/abonnements.csv'), k('Takeout/YouTube and YouTube Music/subscriptions/subscriptions.csv'), k(R + 'commentaires/commentaires.csv'), k(R + 'commentaires/commentaires(2).csv'), k('Takeout/YouTube and YouTube Music/comments/comments (1).csv')], ['subs', 'subs', 'comments', 'comments', 'comments']);
  eq([k(R + 'playlists/Vidéos de Road trip.csv'), k(R + 'playlists/playlists.csv'), k(R + 'music (library and uploads)/music library songs.csv'), k(R + 'chaînes/chaîne.csv'), k('Takeout/YouTube and YouTube Music/channels/channel.csv')], ['playlist', 'plindex', 'library', 'channel', 'channel']);
  eq([k(R + 'vidéos/Ma vidéo.mp4'), k(R + 'playlists/Road trip.jpg'), k('Takeout/archive_browser.html'), k(R + 'vidéos/Ma vidéo.json'), k(R + 'chaînes/Fonctionnalités de la chaîne.csv'), k(R + 'historique/watch-history.html')], [null, null, null, null, null, 'watch']);
  eq(Y.playlistName('Vidéos de Road trip').name, 'Road trip');
  eq([Y.playlistName('Watch later-videos').name, Y.playlistName('Watch later-videos').wl], ['À regarder plus tard', true]);
  eq(Y.playlistName('Ma liste-vidéos').name, 'Ma liste');
});
// Fichier simulé qui note chaque lecture (début, fin) : preuve que les médias ne sont jamais lus
function tracedFile(name, buf) {
  const reads = [];
  const f = { name, size: buf.length, reads, slice(a, b) { a = a || 0; b = b == null ? buf.length : b; reads.push([a, b]); return new Blob([buf.subarray(a, b)]); }, stream() { reads.push([0, buf.length]); return new Blob([buf]).stream(); }, text() { reads.push([0, buf.length]); return Promise.resolve(buf.toString('utf8')); } };
  return f;
}
await (async () => {
  const p1 = TK.parts[0], p2 = TK.parts[1];
  const f1 = tracedFile(p1.name, p1.buf), f2 = tracedFile(p2.name, p2.buf);
  const ent1 = await E.readZipIndex(f1), ent2 = await E.readZipIndex(f2);
  // Le sommaire se lit à la fin de l'archive (qui couvre ici tout le fichier, minuscule) : on ne compte que les lectures suivantes
  f1.reads.length = 0; f2.reads.length = 0;
  const useful = ent1.concat(ent2).filter(e => { const c = Y.classify(e.name); return c && !c.html; });
  const ignored = ent1.concat(ent2).filter(e => !Y.classify(e.name));
  const watch = ent1.find(e => Y.classify(e.name) && Y.classify(e.name).kind === 'watch');
  let nb = 0, got = 0, batches = 0;
  await E.jsonItems(await E.entryStream(f1, watch, b => { nb += b; }), async items => { got += items.length; batches++; }, 25);
  for (const e of useful.filter(x => Y.classify(x.name).kind !== 'watch' && Y.classify(x.name).kind !== 'search')) await E.entryText(ent1.includes(e) ? f1 : f2, e);
  // Aucune lecture ne touche les octets d'un média (en-tête local + données compressées)
  const touched = (f, e) => f.reads.some(([a, b]) => a < e.off + 30 + Buffer.byteLength(e.name) + e.csize && b > e.off + 30);
  const mediaRead = ignored.filter(e => touched(ent1.includes(e) ? f1 : f2, e)).map(e => e.name);
  ok('lecteur ZIP sélectif : sommaire seul, puis uniquement les JSON et CSV utiles ; médias jamais lus', () => {
    eq(useful.length, 10);
    eq(ignored.length, TK.EXPECT.media);
    eq(mediaRead, []);
    eq(nb, watch.csize); // seuls les octets compressés de l'historique ont été lus pour lui
    eq(got, TK.EXPECT.watch);
    assert.ok(batches >= 3, 'paquets : ' + batches);
  });
})();
await (async () => {
  // Liste JSON découpée au hasard (crochets et guillemets dans les chaînes, échappements, accents) : éléments intacts
  const items = Array.from({ length: 3000 }, (_, i) => ({ title: `Vous avez regardé « ${i} » [x] {y} \\ "z" é`, n: i, a: [1, { b: ']' }] }));
  const enc = new TextEncoder().encode('\uFEFF  ' + JSON.stringify(items, null, i => 0) + '\n');
  for (const seed of [1, 2, 3]) {
    let pos = 0, s = seed;
    const st = new ReadableStream({ pull(c) { if (pos >= enc.length) return c.close(); s = (s * 9301 + 49297) % 233280; const k = 1 + (s % 997); c.enqueue(enc.slice(pos, pos + k)); pos += k; } });
    const out = [];
    const tot = await E.jsonItems(st, async b => { out.push(...b); }, 500);
    ok(`lecture en flux : liste JSON en morceaux aléatoires (essai ${seed}), éléments intacts`, () => { eq(tot, 3000); assert.deepEqual(JSON.parse(JSON.stringify(out)), items); });
  }
  // Fichier qui n'est pas une liste : lu d'un bloc
  const st2 = new ReadableStream({ start(c) { c.enqueue(new TextEncoder().encode('{"items":[{"a":1},{"a":2}]}')); c.close(); } });
  const o2 = [];
  await E.jsonItems(st2, async b => { o2.push(...b); });
  ok('lecture en flux : objet JSON lu d\'un bloc', () => eq(o2.length, 2));
})();
ok('commentaires : fichiers numérotés fusionnés sans doublon, texte JSON de Takeout', () => {
  const head = 'ID du commentaire,ID de la chaîne,Horodatage de la création du commentaire,Prix,ID du commentaire parent,ID du post,ID de la vidéo,Texte du commentaire\n';
  const a = Y.readComments(head + 'c1,UC,2022-05-08T20:31:00+00:00,0,,,v1,"{""takeoutSegments"":[{""text"":""Génial, ""},{""text"":""merci 😂""}]}"\nc2,UC,2023-01-02T10:00:00+00:00,0,p0,,v2,"{""text"":""D\'accord""}"\n');
  const b = Y.readComments(head.replace('Texte du commentaire', 'Texte du commentaire') + 'c2,UC,2023-01-02T10:00:00+00:00,0,p0,,v2,"{""text"":""D\'accord""}"\nc3,UC,2026-06-02 22:15:00 UTC,0,,,v3,Texte brut\n');
  const m = Y.mergeComments([a, b]);
  eq(m.map(c => [c.id, c.x, !!c.p]), [['c1', 'Génial, merci 😂', false], ['c2', "D'accord", true], ['c3', 'Texte brut', false]]);
  const en = Y.readComments('Comment ID,Channel ID,Comment Create Timestamp,Price,Parent Comment ID,Post ID,Video ID,Comment Text\nx9,UC,2024-01-01T00:00:00Z,0,,,v9,"{""text"":""Nice""}"\n');
  eq([en[0].id, en[0].x, en[0].v], ['x9', 'Nice', 'v9']);
});
ok('abonnements, playlists, bibliothèque et chaîne : colonnes françaises et anglaises', () => {
  const subs = Y.readSubs('\uFEFFID de la chaîne,URL de la chaîne,Titre de la chaîne\nUC1,http://www.youtube.com/channel/UC1,Science Étonnante\n');
  eq(subs.map(x => [x.id, x.c, x.k]), [['UC1', 'Science Étonnante', 'science etonnante']]);
  eq(Y.readSubs('Channel Id,Channel Url,Channel Title\nUC2,u,Fouloscopie\n')[0].c, 'Fouloscopie');
  const pl = Y.readPlaylist('Video ID,Playlist Video Creation Timestamp\nabc123,2025-01-01T10:00:00+00:00\n', 'Watch later-videos');
  eq([pl.name, pl.wl, pl.items], ['À regarder plus tard', true, [['abc123', Date.UTC(2025, 0, 1, 10)]]]);
  const old = Y.readPlaylist('Playlist Id,Title\nPL1,Vacances\n\nVideo Id,Time Added\nzz1,2022-01-01 10:00:00 UTC\n', 'Vacances');
  eq([old.name, old.items.length], ['Vacances', 1]);
  eq(Y.readLibrary('Song Title,Album Title,Artist Name 1,Artist Name 2\nTrop beau,Jeannine,Lomepal,\n'), [{ t: 'Trop beau', al: 'Jeannine', ar: ['Lomepal'] }]);
  eq(Y.readChannel('ID de la chaîne,Titre de la chaîne (original),Visibilité\nUCmoi,Robin Test,Public\n').name, 'Robin Test');
});
const X0 = { searches: S0, comments: Y.mergeComments([Y.readComments('ID du commentaire,Horodatage de la création du commentaire,ID de la vidéo,Texte du commentaire\nk1,2022-05-08T20:31:00+00:00,' + TK.idOf('Le paradoxe n°5') + ',Bravo\n')]),
  subs: { date: '2026-12-20', v: Y.readSubs('ID de la chaîne,URL de la chaîne,Titre de la chaîne\nUCscience00000000000001,u,Science Étonnante\nUCnozman000000000000001,u,Dr Nozman\nUCfoulo0000000000000001,u,Fouloscopie\nUCcuisine00000000000001,u,Cuisine Ancienne\nUCoubliee00000000000001,u,Chaîne Oubliée\nUCgrandjd00000000000001,u,Le Grand JD\n') },
  pl: { date: '2026-12-20', v: [Y.readPlaylist('Video ID,Playlist Video Creation Timestamp\nwl1,2025-01-01T10:00:00Z\nwl2,2025-01-01T10:00:00Z\nwl3,2025-01-01T10:00:00Z\n', 'Watch later-videos')] } };
const AG = Y.buildAgg(W0, X0);
ok('statistiques YouTube : totaux par filtre, publicités à part, supprimées hors classements', () => {
  const real = W0.filter(r => !r.ad);
  eq([AG.B.all.n, AG.B.music.n, AG.B.video.n, AG.ads.n], [real.length, TK.EXPECT.music, TK.EXPECT.video, TK.EXPECT.ads]);
  eq(AG.B.all.gone, TK.EXPECT.gone);
  assert.ok(!AG.B.video.ents.some(e => e[1] === 'Marque Pub'), 'publicité hors classement');
  assert.ok(!AG.B.all.items.some(i => !i[0]), 'aucun titre vide (vidéos supprimées écartées)');
  eq([AG.B.video.ents[0][1], AG.B.music.ents[0][1], AG.B.music.items[0][0]], [TK.EXPECT.topChannel, TK.EXPECT.topArtist, TK.EXPECT.topTrack]);
  eq(Object.values(AG.B.all.years).reduce((a, b) => a + b, 0), AG.B.all.n);
  eq(AG.B.all.heat.reduce((a, b) => a + b, 0), AG.B.all.n);
  eq([AG.B.music.oldest.t, AG.B.video.oldest.t], [TK.EXPECT.oldestMusic, TK.EXPECT.oldestVideo]);
});
ok('statistiques YouTube : « Damso - Topic » et « DamsoVEVO » regroupés, fiches complètes', () => {
  eq([AG.E.damso[1], AG.E.damso[2], AG.E.damso[3]], [TK.EXPECT.damso.all, TK.EXPECT.damso.music, TK.EXPECT.damso.video]);
  const D = Y.entDetail(W0.filter(r => r.k === 'luidji'));
  eq([D.n, D.first.t, D.top[0].t, D.top[0].n], [27, 'DAMBALLAH', 'DAMBALLAH', 20]);
  eq(D.bestWeek.n, 14);
  assert.ok(D.peaks[0][0] === '2024-03');
});
ok('phases d\'obsession : 14 écoutes du même morceau en 7 jours, part de la semaine', () => {
  const ob = AG.B.music.obs[0];
  eq([ob.t, ob.n, ob.kind, Math.round(ob.share * 100)], [TK.EXPECT.obsession.t, TK.EXPECT.obsession.n, 'morceau', 100]);
  eq(AG.B.all.obs[0].t, 'DAMBALLAH');
  // Pas d'obsession sous le seuil
  eq(Y.obsessions(new Map([['x', [1, 2, 3]]]), [1, 2, 3], 10, () => ({})), []);
});
ok('abonnements fantômes : jamais regardés, ou plus depuis un an', () => {
  eq([AG.subs.n, AG.subs.never, AG.subs.old, AG.subs.watched], [6, 2, 1, 4]);
  eq(AG.subs.ghosts.map(g => g[0]), ['Chaîne Oubliée', 'Le Grand JD', 'Cuisine Ancienne']);
});
ok('recherches, commentaires, playlists : bilans', () => {
  eq([AG.search.n, AG.search.distinct, AG.search.top[0][0], AG.search.top[0][1]], [7, 4, 'damballah luidji', 3]);
  eq([AG.comments.n, AG.comments.first.t, AG.comments.chans[0][1]], [1, 'Le paradoxe n°5', 'Science Étonnante']);
  eq([AG.pl[0].name, AG.pl[0].wl, AG.pl[0].n], ['À regarder plus tard', true, 3]);
});
ok('anecdotes YouTube : uniquement des faits présents, noms à flouter, source de chacune', () => {
  const F = Y.anecdotes(AG, 'all'), ids = F.map(f => f.id);
  for (const id of ['plus-vieux', 'rejoue', 'obsession', 'fantomes', 'recherche', 'part', 'numero1']) assert.ok(ids.includes(id), id + ' / ' + ids.join(','));
  const rj = F.find(f => f.id === 'rejoue');
  assert.match(rj.text, /« DAMBALLAH » de Luidji : ton morceau le plus rejoué, 20 écoutes/);
  eq(rj.hide, ['DAMBALLAH', 'Luidji']);
  assert.ok(F.every(f => f.src), 'chaque anecdote a sa source');
  const FM = Y.anecdotes(AG, 'music').map(f => f.id);
  assert.ok(!FM.includes('fantomes') && !FM.includes('pubs') && FM.includes('artiste1'));
  eq(Y.anecdotes({ B: { all: { n: 0 } } }, 'all'), []);
});
ok('ce jour-là YouTube : journées et premières lectures à la même date, les années précédentes', () => {
  const items = Y.otdItems(AG, 'all'), [mo, d] = TK.EXPECT.md;
  const G = E.onThisDay(items, new Date(2026, mo - 1, d, 12));
  eq(G.map(g => g.year), [2025, 2024]);
  const d24 = G[1].list.find(i => i.k === 'day');
  eq([d24.n, d24.t, d24.tn], [2, 'Ce jour-là, chanson', 2]);
});
ok('recherche YouTube : titres, chaînes et artistes, recherches et commentaires, sans accents', () => {
  W0.vidMap = new Map(W0.filter(r => r.v).map(r => [r.v, { t: r.t, c: r.c }]));
  const C = Y.buildCorpus(W0, AG, X0);
  const find = (q, o, f) => { const R = E.searchIn(C, E.searchPlan(q, o || {}, E.buildVocab(C.text)), f || {}); return R.hits.map(h => [C.ci[h.i], h.i]); };
  const k = (q, o, f) => [...new Set(find(q, o, f).map(x => x[0]))].sort();
  eq(k('damballah'), [0, 2]); // un titre et une recherche
  eq(k('science etonnante'), [1]); // une chaîne, accents facultatifs
  eq(k('BRAVO'), [3]); // un commentaire
  eq(k('damballah', {}, { ci: 2 }), [2]); // filtre par sorte
  eq(find('relativ').length, 0); // mot entier
  assert.ok(find('relativ', { mode: 'contains' }).length >= 2);
  eq(C.items.find(it => it[0] === 'DAMBALLAH')[4], 20);
});
ok('plateformes : Instagram, YouTube, Snapchat, TikTok (depuis la 5.2), Facebook et Messenger (depuis la 5.3), Netflix (depuis la 5.5), WhatsApp (depuis la 5.7), Discord (depuis la 5.8) et Takeout sans YouTube reconnus', () => {
  const z = (names, name) => ({ name: name || 'x.zip', entries: names.map(n0 => ({ name: n0, usize: 1, csize: 1 })) });
  eq(E.platforms().map(p => [p.id, p.ready]), [['instagram', true], ['youtube', true], ['snapchat', true], ['tiktok', true], ['facebook', true], ['messenger', true], ['netflix', true], ['whatsapp', true], ['discord', true]]);
  eq([['Compte/user.json', 'Messages/index.json', 'Messages/c123456789012345678/channel.json'], ['package/activity/analytics/events-2026-00000-of-00001.json'], ['servers/123456789012345678/guild.json'], ['Publicités/traits.json'], ['notes/user.json', 'index.json']].map(L => E.detectPlatform(z(L))), ['discord', 'discord', 'discord', 'discord', null]);
  eq([E.detectPlatform(z(['Discussion WhatsApp avec Léa.txt', 'IMG-20240312-WA0001.jpg'])), E.detectPlatform(z(['_chat.txt'])), E.detectPlatform(z(['notes.txt', 'IMG-20240312-WA0001.jpg']))], ['whatsapp', 'whatsapp', null]);
  eq(E.detectPlatform(z(['personal_information/personal_information/personal_information.json', 'your_instagram_activity/likes/liked_posts.json'])), 'instagram');
  eq(E.detectPlatform(z(['Takeout/YouTube et YouTube Music/historique/watch-history.json', 'Takeout/YouTube et YouTube Music/vidéos/a.mp4'])), 'youtube');
  eq(E.detectPlatform(z(['json/account.json', 'json/chat_history.json', 'chat_media/a.jpg'])), 'snapchat');
  eq(E.detectPlatform(z(['Takeout/Chrome/Historique.json'])), null);
  eq(E.detectPlatform({ name: 'watch-history.json', single: true, head: '[{"header":"YouTube","title":"Watched x","titleUrl":"https://www.youtube.com/watch?v=abcdefg"}]', entries: [{ name: 'watch-history.json' }] }), 'youtube');
  eq(E.detectPlatform({ name: 'export.json', single: true, head: '[{"header":"YouTube","title":"Vous avez recherché x"}]', entries: [{ name: 'export.json' }] }), 'youtube');
  eq(Y.classifySingle('export.json', '[{"header":"YouTube","title":"Vous avez recherché x"}]').kind, 'search');
  eq(E.detectPlatform({ name: 'annuaire.json', single: true, head: '{"alice_a":"Alice"}', entries: [{ name: 'annuaire.json' }] }), null);
  const sn = snapArchive();
  assert.ok(sn.buf.length > 0);
});


/* ---------- 5.1 : lecture en flux d'un objet de listes ---------- */
const chunked = (text, seed, max) => { const enc = new TextEncoder().encode(text); let pos = 0, x = seed; return new ReadableStream({ pull(c) { if (pos >= enc.length) return c.close(); x = (x * 9301 + 49297) % 233280; const k = 1 + (x % (max || 997)); c.enqueue(enc.slice(pos, pos + k)); pos += k; } }); };
await (async () => {
  const obj = { 'ami "1"': Array.from({ length: 1500 }, (_, i) => ({ From: 'x', Content: i % 7 ? `texte ${i} [crochet] {accolade} \\ "guillemets" é 😂` : null, n: i, a: [1, { b: ']}' }] })),
    vide: [], 'Conversation:2': [1, 'deux', null, true, { z: [] }, 3.5], titre: 'une valeur seule', nombre: 42, rien: null, reglage: { a: [1, 2], b: { c: '}' } }, fin: Array.from({ length: 30 }, (_, i) => ({ i })) };
  const text = '\uFEFF ' + JSON.stringify(obj, null, 1);
  for (const seed of [1, 2, 3, 4]) {
    const got = [];
    const tot = await E.jsonGroups(chunked(text, seed, seed === 4 ? 7 : 997), async b => { got.push(...b); }, 400);
    ok(`lecture en flux : objet de listes en morceaux aléatoires (essai ${seed}), clés et éléments intacts`, () => {
      const lists = {}, whole = {};
      for (const [k, v, w] of got) { if (w) whole[k] = v; else (lists[k] || (lists[k] = [])).push(v); }
      eq(tot, got.length);
      assert.deepEqual(JSON.parse(JSON.stringify(lists['ami "1"'])), obj['ami "1"']);
      assert.deepEqual(JSON.parse(JSON.stringify(lists['Conversation:2'])), obj['Conversation:2']);
      assert.deepEqual(JSON.parse(JSON.stringify(lists.fin)), obj.fin);
      assert.ok(!lists.vide);
      assert.deepEqual(JSON.parse(JSON.stringify(whole)), { titre: 'une valeur seule', nombre: 42, rien: null, reglage: obj.reglage });
    });
  }
  const arr = [];
  await E.jsonGroups(chunked(JSON.stringify([{ a: 1 }, { a: 2 }, 'x']), 5, 3), async b => { arr.push(...b); });
  ok('lecture en flux : liste au premier niveau, clé vide', () => eq(JSON.parse(JSON.stringify(arr)), [['', { a: 1 }], ['', { a: 2 }], ['', 'x']]));
})();

/* ---------- 5.1 : historique YouTube en pages HTML ---------- */
const { ytHtml } = await import(new URL('tests/fixtures-yt.mjs', here));
ok('dates de Takeout : langues, AM/PM, fuseaux écrits (abréviations, UTC±h, signe moins Unicode), sans fuseau', () => {
  const t = s0 => { const r = Y.takeoutTime(s0); return r && [new Date(r.tm).toISOString(), r.guess]; };
  eq(t('20 déc. 2026, 15:27:34 UTC+1'), ['2026-12-20T14:27:34.000Z', false]);
  eq(t('3 juil. 2026, 22:05:09 UTC+2'), ['2026-07-03T20:05:09.000Z', false]);
  eq(t('Dec 20, 2026, 3:27:34\u202fPM EST'), ['2026-12-20T20:27:34.000Z', false]);
  eq(t('Dec 20, 2026, 12:05:00 AM GMT+1'), ['2026-12-19T23:05:00.000Z', false]);
  eq(t('20 Dec 2026, 15:27:34 CET'), ['2026-12-20T14:27:34.000Z', false]);
  eq(t('20.12.2026, 15:27:34 MEZ'), ['2026-12-20T14:27:34.000Z', false]);
  eq(t('20 de dez. de 2026, 15:27:34 GMT-3'), ['2026-12-20T18:27:34.000Z', false]);
  eq(t('3 juill. 2026, 22 h 05 min 09 s UTC\u22124'), ['2026-07-04T02:05:09.000Z', false]);
  eq(t('4 juil. 2026, 01:35:09 UTC+5:30'), ['2026-07-03T20:05:09.000Z', false]);
  eq(t('20 gru 2026, 15:27:34 CET'), ['2026-12-20T14:27:34.000Z', false]);
  assert.equal(t('20 déc. 2026, 15:27:34')[1], true);
  eq(t('n\'importe quoi'), null);
});
await (async () => {
  const W = TK.W, html = ytHtml(W, 'vrai');
  const items = [];
  const r = await Y.htmlItems(chunked(html, 7, 4000), async b => { items.push(...b); }, 30);
  const H = items.map(it => Y.watchEntry(it)).filter(Boolean).sort((a, b) => a.tm - b.tm);
  ok('page HTML de Takeout : chaque carte relue comme son élément JSON (même empreinte, même seconde), publicités et vidéos supprimées comprises', () => {
    eq([r.total, r.bad], [W.length, 0]);
    eq(H.length, W0.length);
    const key = x => x.h + '|' + Math.floor(x.tm / 1000);
    eq(H.map(key).sort(), W0.map(key).sort());
    eq(H.filter(x => x.ad).length, W0.filter(x => x.ad).length); eq(H.filter(x => x.g).length, W0.filter(x => x.g).length); eq(H.filter(x => x.m).length, W0.filter(x => x.m).length);
    const a = H.find(x => x.t === 'DAMBALLAH'), b = W0.find(x => x.t === 'DAMBALLAH');
    eq([a.c, a.k, a.v, a.m], [b.c, b.k, b.v, b.m]);
    assert.ok(items.every(it => it.html && !it.tzg));
  });
  const S2 = [];
  await Y.htmlItems(chunked(ytHtml(TK.S, 'vrai'), 3, 999), async b => { S2.push(...b); });
  ok('page HTML des recherches : mêmes recherches que le JSON (publicité écartée)', () => eq(S2.map(it => Y.searchEntry(it)).filter(Boolean).map(x => x.q).sort(), S0.map(x => x.q).sort()));
  // Fuseau faux dans la page (« UTC » au lieu de l'heure de Paris) : recalé sur les données déjà connues
  const winter = W.filter(w => { const m = new Date(w.time).getUTCMonth(); return m <= 1 || m >= 10; });
  const wrong = [];
  await Y.htmlItems(chunked(ytHtml(winter, 'faux'), 1, 5000), async b => { wrong.push(...b); });
  const WR = wrong.map(it => Y.watchEntry(it)).filter(Boolean);
  const known = W0.filter(x => WR.some(y => y.h === x.h));
  ok('recalage du fuseau : page écrite en « UTC » au lieu de l\'heure de Paris (+1 h l\'hiver), décalage retrouvé sur les données connues', () => {
    const z = Y.tzShift(WR, known);
    eq(z.delta, -3600000);
    eq(Y.tzShift(H, W0).delta, 0); // fuseau juste : aucun recalage
    eq(Y.tzShift([], W0).delta, 0);
  });
  // Été et hiver mêlés (« UTC » écrit partout) : seule l'hypothèse « heure du téléphone » explique tout (si le téléphone est à l'heure de Paris)
  const paris = new Date(2026, 0, 1).getTimezoneOffset() === -60 && new Date(2026, 6, 1).getTimezoneOffset() === -120;
  if (paris) {
    const mixed = [];
    await Y.htmlItems(chunked(ytHtml(W, 'faux'), 2, 5000), async b => { mixed.push(...b); });
    const MX = mixed.map(it => Y.watchEntry(it)).filter(Boolean);
    ok('recalage du fuseau : été et hiver mêlés dans la même page, « heure du téléphone » retenue (le décalage suit l\'heure d\'été)', () => {
      const z = Y.tzShift(MX, W0);
      eq([z.local, z.delta], [true, 0]);
      const ok2 = MX.every(r => W0.some(k => k.h === r.h && Math.floor(k.tm / 1000) === Math.floor((r.tm + Y.tzo(r.tm)) / 1000)));
      assert.ok(ok2, 'chaque entrée retrouve sa jumelle');
    });
  }
})();
ok('YouTube : pages HTML de l\'historique reconnues (dans le ZIP et seules), plus jamais « ignorées sans être ouvertes »', () => {
  eq([Y.classify('Takeout/YouTube et YouTube Music/historique/watch-history.html').kind, Y.classify('Takeout/YouTube et YouTube Music/historique/watch-history.html').html], ['watch', true]);
  eq(Y.classify('Takeout/YouTube and YouTube Music/history/search-history.html').kind, 'search');
  eq(Y.classify('Takeout/YouTube et YouTube Music/historique/historique-des-vidéos-regardées.html').kind, 'watch');
  eq(Y.classify('Takeout/archive_browser.html'), null);
  eq(Y.classifySingle('mon-historique.html', '<!DOCTYPE html><html><body><div class="outer-cell"><a href="https://www.youtube.com/watch?v=x">a</a> Vous avez regardé</div>').kind, 'watch');
  eq(E.detectPlatform({ name: 'watch-history.html', single: true, head: '<html><div class="outer-cell">Vous avez regardé <a href="https://www.youtube.com/watch?v=x">x</a></div>', entries: [{ name: 'watch-history.html' }] }), 'youtube');
});

/* ---------- 5.1 : Snapchat ---------- */
const { snapExports, snapOldChat, snapHtmlOnly, snapOtherAccount, tiktokArchives, ME } = await import(new URL('tests/fixtures-snap.mjs', here));
const SX = snapExports(new Date(2026, 11, 20, 12));
const readGroups = async (obj, fn) => { const out = []; await E.jsonGroups(chunked(JSON.stringify(obj), 11, 3000), async b => { for (const [k, it, w] of b) if (!w) { const r = fn(k, it); if (r) out.push(r); } }, 50); return out; };
await (async () => {
  const R = Sc.newRead();
  const M = (await readGroups(SX.chat, (k, it) => Sc.convRec(k, it, false, R, ME, 'sc'))).sort((a, b) => a.tm - b.tm || (a.ms || 0) - (b.ms || 0));
  R.rankConv = null; R.ranks.clear();
  const Sn = (await readGroups(SX.snaps, (k, it) => Sc.convRec(k, it, true, R, ME, 'sc'))).sort((a, b) => a.tm - b.tm);
  const R2 = Sc.newRead();
  const Mem = await readGroups({ 'Saved Media': SX.M }, (k, it) => Sc.memRec(it, R2, 'sc'));
  const X = SX.EXPECT;
  ok('Snapchat : extrait réel relu tel quel (« Created(microseconds) » en millisecondes, Content null, NOTE, IsSaved, Media IDs)', () => {
    const r1 = Sc.convRec('ami_1', { From: 'ami_1', 'Media Type': 'NOTE', Created: '2026-12-20 15:27:34 UTC', Content: null, 'Conversation Title': null, IsSender: false, 'Created(microseconds)': 1797780454142, IsSaved: false, 'Media IDs': '' }, false, Sc.newRead(), 'moi', 'sc');
    eq([r1.c, r1.tm, r1.ms, r1.f, r1.me, r1.t, r1.x, r1.sv], ['ami_1', Date.UTC(2026, 11, 20, 15, 27, 34), 142, 'ami_1', 0, 'N', undefined, undefined]);
    const r2 = Sc.convRec('ami_1', { From: 'moi', 'Media Type': 'TEXT', Created: '2026-12-20 15:23:22 UTC', Content: 'Salut', 'Conversation Title': null, IsSender: true, 'Created(microseconds)': 1797780202471, IsSaved: true, 'Media IDs': '' }, false, Sc.newRead(), '', 'sc');
    eq([r2.me, r2.t, r2.x, r2.sv, r2.ms], [1, 'T', 'Salut', 1, 471]);
    const s1 = Sc.convRec('ami_2', { From: 'ami_2', 'Media Type': 'IMAGE', Created: '2026-12-20 16:32:47 UTC', 'Conversation Title': null, IsSender: false, 'Created(microseconds)': 1797784367679 }, true, Sc.newRead(), '', 'sc');
    eq([s1.c, s1.me, s1.v, s1.ms], ['ami_2', 0, 0, 679]);
    // Grandeur du nombre : secondes, millisecondes ou vraies microsecondes ; incohérent avec la date écrite : ignoré
    eq([Sc.numTime(1797780454), Sc.numTime(1797780454142), Sc.numTime(1797780454142000)], [1797780454000, 1797780454142, 1797780454142]);
    eq(Sc.whenOf({ Created: '2026-12-20 15:27:34 UTC', 'Created(microseconds)': 1 }), Date.UTC(2026, 11, 20, 15, 27, 34));
    eq(Sc.snapTime('2021/05/02 08:00:00 UTC'), Date.UTC(2021, 4, 2, 8));
  });
  ok('Snapchat : « isSender » en minuscules, deux messages dans la même seconde, genres et statuts', () => {
    eq(M.length, X.chat);
    const em = M.filter(r => r.c === 'emma_s');
    assert.ok(em.some(r => !r.me && r.x), 'messages d\'Emma (isSender) reconnus comme reçus');
    eq(em.filter(r => r.me).length + em.filter(r => !r.me).length, em.length);
    const same = em.filter(r => r.x === 'Premier' || r.x === 'Second');
    eq(same.length, 2); assert.notEqual(same[0].h, same[1].h); eq(same[0].tm, same[1].tm);
    eq(Sc.msgFam('STATUSCONVERSATIONCAPTURESCREENSHOT'), 'X'); eq(Sc.msgFam('STATUSERASEDMESSAGE'), 'E'); eq(Sc.msgFam('STATUSCALLMISSEDAUDIO'), 'C');
    eq(Sc.msgFam('STATUSSAVETOCAMERAROLL'), 'Z'); eq(Sc.msgFam('NOTE'), 'N'); eq(Sc.msgFam('SHARESAVEDSTORY'), 'S'); eq(Sc.msgFam('MEDIA'), 'M'); eq(Sc.msgFam('TRUC_INCONNU'), 'O'); eq(Sc.msgFam('', true), 'T');
    eq(M.find(r => r.t === 'M' && r.nm).nm, 2);
    assert.ok(M.every(r => !('Download Link' in r)));
  });
  ok('Souvenirs : deux Souvenirs identiques gardés tous les deux, « 0.0, 0.0 » et lieu vide = sans lieu, liens jamais gardés', () => {
    eq(Mem.length, X.mem);
    const twin = Mem.filter(r => r.tm === Date.UTC(2026, 11, 18, 16, 43, 44));
    eq(twin.length, 2); assert.notEqual(twin[0].h, twin[1].h);
    eq(Mem.filter(r => r.lat == null).length, X.memNoLoc);
    eq(Sc.latLon('Latitude, Longitude: 48.8566, 2.3522'), [48.8566, 2.3522]);
    eq([Sc.latLon('Latitude, Longitude: 0.0, 0.0'), Sc.latLon(''), Sc.latLon('Latitude, Longitude: 95, 2')], [null, null, null]);
    assert.ok(Mem.every(r => Object.keys(r).every(k => ['a', 'tm', 'h', 'v', 'lat', 'lon'].includes(k))));
  });
  ok('amis : listes reconnues, nom vide remplacé par le pseudo, sources en français ; profil sans e-mail, téléphone ni IP', () => {
    const F = Sc.readFriends(SX.friends);
    eq(F.F.length, X.friends2);
    eq(F.F.find(f => f[0] === 'hugo_m')[1], '');
    eq([F.lists.deleted.length, F.lists.blocked.length, F.lists.sent.length, F.lists.pending.length, F.lists.ignored.length], [1, 1, 1, 1, 1]);
    eq([Sc.srcLabel('added by added me back'), Sc.srcLabel('added by group chat'), Sc.srcLabel('added by quick add'), Sc.srcLabel('added by username'), Sc.srcLabel('added by snapcode'), Sc.srcLabel('added by phone'), Sc.srcLabel('')],
      ['Ajouté en retour', 'Discussion de groupe', 'Ajout rapide', 'Recherche du pseudo', 'Snapcode', 'Contacts du téléphone', 'Inconnue']);
    let P = Sc.readProfile(SX.account); P = Sc.readProfile(SX.profile, P); P = Sc.readProfile(SX.ranking, P);
    eq([P.user, P.name, new Date(P.created).toISOString().slice(0, 10), P.score], [ME, 'Robin', X.created, X.score]);
    eq(P.eng[0], ["ouvertures de l'appli", 12345]); eq(P.interests, ['Comédie', 'Jeux vidéo', 'Musique']);
    assert.ok(!/example\.invalid|\+336|203\.0\.113/.test(JSON.stringify(P)), 'aucune donnée sensible');
  });
  const FS = [{ a: 'sc', date: X.date1, F: Sc.readFriends({ Friends: SX.friends.Friends.filter(f => f.Username !== 'tom_v').concat([{ Username: 'lea_t', 'Display Name': 'Léa', 'Creation Timestamp': '2022-01-01 12:00:00 UTC', Source: 'added by quick add' }]) }).F, lists: {} },
    { a: 'sc', date: X.date2, ...Sc.readFriends(SX.friends) }];
  const AG = Sc.buildAgg(M, Sn, Mem.slice().sort((a, b) => a.tm - b.tm), { me: ME, titles: { [SX.GROUP]: X.group }, friends: FS, profile: Sc.readProfile(SX.ranking, Sc.readProfile(SX.account)) });
  ok('statistiques Snapchat : totaux par filtre, statuts à part, My AI et groupes hors classement des amis', () => {
    eq([AG.B.snaps.n, AG.B.msgs.n, AG.B.all.n], [X.snaps, X.msgs, X.snaps + X.msgs]);
    eq(AG.B.all.ranks[0][0], X.top);
    assert.ok(!AG.B.all.ranks.some(r => r[0] === 'my_ai'), 'My AI n\'est pas un ami');
    eq(AG.msgs.fam.N, X.notes); eq([AG.msgs.erased, AG.msgs.calls], [1, 1]);
    eq(AG.msgs.shots[0].slice(0, 1).concat(AG.msgs.shots[0][2]), X.shots);
    eq([AG.groups[0][1], AG.groups[0][2], AG.groups[0][4]], [X.group, X.groupN, 4]);
    eq(AG.convs[SX.GROUP][0], 1);
    eq(Object.values(AG.B.all.years).reduce((a, b) => a + b, 0), AG.B.all.n);
    eq(AG.B.all.heat.reduce((a, b) => a + b, 0), AG.B.all.n);
    assert.ok(AG.P.emma_s.rtMe != null && AG.P.emma_s.rtThem != null);
  });
  ok('séries d\'échanges (snap ou message, envoyé ou reçu, journée basculant à 4 h) : 26 jours en cours avec Emma, 6 terminés avec Lucas ; snaps sans retour', () => {
    const f = AG.series.find(x => x[0] === X.serie.u), g = AG.series.find(x => x[0] === X.serie2.u);
    eq([f[2], f[5]], [X.serie.n, X.serie.cur]); eq([g[2], g[5]], [X.serie2.n, 0]);
    // 5.1.2 : début de la série en cours ; record = série en cours (mêmes dates), jamais deux séries de même longueur
    eq(f[6], f[3]); eq(AG.P.emma_s.ser, AG.P.emma_s.serCur); eq(g[6], '');
    eq(AG.series[0][0], X.serie.u); eq(AG.P.emma_s.ser.n, X.serie.n);
    // Zoé : snaps envoyés seulement, une série quand même (8 jours) ; Nina : 2 h du matin, une seule journée → pas de série
    eq(AG.series.find(x => x[0] === 'zoe_r')[2], 8); assert.ok(!AG.series.some(x => x[0] === 'nina_k'));
    // Tom (ancien pseudo) : 14 déc. 13 h, 16 déc. 1 h 30 (→ 15 déc.), 16 déc. 20 h → 3 jours ; au calendrier ordinaire, il y aurait un trou
    eq(AG.P.tom_old.ser.n, X.serieTom); eq(AG.P.tom_old.serCur, null);
    eq([Sc.day4(new Date(2026, 11, 16, 3, 59).getTime()), Sc.day4(new Date(2026, 11, 16, 4, 0).getTime()), Sc.day4(new Date(2026, 0, 1, 0, 30).getTime())], ['2026-12-15', '2026-12-16', '2025-12-31']);
    // « En cours » : dernier échange le dernier jour couvert ou la veille
    const mk = (u, ts) => ts.map((t, i) => ({ a: 'sc', c: u, tm: t, h: 'h' + i, me: false, f: u, v: false }));
    const T = (d, h, mi = 0) => new Date(2026, 11, d, h, mi).getTime();
    const ag2 = Sc.buildAgg([], mk('ami', [T(10, 20), T(11, 20), T(12, 2)]).concat(mk('fin', [T(13, 1)])).sort((a, b) => a.tm - b.tm), [], { friends: [] });
    eq([ag2.P.ami.ser.n, ag2.P.ami.serCur && ag2.P.ami.serCur.n], [2, 2]); // 12 déc. 2 h → le 11 ; dernier jour couvert : le 12 (13 déc. 1 h) → la veille : en cours
    const ag3 = Sc.buildAgg([], mk('ami', [T(10, 20), T(11, 20)]).concat(mk('fin', [T(13, 5)])).sort((a, b) => a.tm - b.tm), [], { friends: [] });
    eq(ag3.P.ami.serCur, null); // dernier jour couvert : le 13 (13 déc. 5 h) → le 11 est trop loin
    eq(AG.balance.noBack.map(r => r[0]), [X.noBack]); eq(AG.balance.noReply.map(r => r[0]), [X.noReply]);
    eq(Sc.runs(['2026-12-01', '2026-12-02', '2026-12-04'], '2026-12-05').best.n, 2);
    eq(Sc.runs(['2026-12-01', '2026-12-02', '2026-12-04'], '2026-12-05').cur.n, 1);
  });
  ok('amis Snapchat : années, sources, plus anciens, arrivées et départs entre deux exports, listes', () => {
    const F = AG.friends;
    eq(F.n, X.friends2); eq(F.oldest[0][0], 'paul_d');
    eq(F.hist[0].plus, [X.newFriend]); eq(F.hist[0].minus, [X.goneFriend]);
    eq(F.bySrc[0], ['Ajout rapide', 2]);
    eq(F.list.find(f => f[0] === 'hugo_m')[1], 'hugo_m');
    eq([F.deleted[0][0], F.blocked[0][0], F.sent[0][0], F.pending[0][0]], ['old_pal', 'spam_bot', 'star_x', 'fan_1']);
    eq(F.silent.map(s0 => s0[0]).sort(), ['paul_d', 'tom_v']);
  });
  ok('pseudos renommés : piste horaire proposée, jamais appliquée seule ; association et dissociation réversibles', () => {
    // Sans association : tom_old reste à part, une piste vers tom_v (ajouté 9 s avant le premier échange), Tom toujours « silencieux »
    eq(AG.renamed, { [X.renamed.from]: [X.renamed.to, X.renamed.d] });
    assert.ok(AG.P.tom_old && !AG.P.tom_v); eq(AG.friends.silent.map(s0 => s0[0]).sort(), ['paul_d', 'tom_v']);
    // Hors fenêtre (premier échange 61 min après l'ajout, ou 6 min avant) : aucune piste ; plusieurs candidats : le plus proche
    const fr0 = (u, t) => [u, u.toUpperCase(), t, 'added by quick add'];
    const one = (first, F) => Sc.buildAgg([{ a: 'sc', c: 'old1', tm: first, h: 'x', me: false, f: 'old1', t: 'T', x: 'salut' }], [], [], { friends: [{ a: 'sc', date: '2026-12-20', F, lists: {} }] }).renamed;
    const t0 = Date.UTC(2026, 5, 1, 12);
    eq(one(t0 + 61 * 60000, [fr0('n1', t0)]), {}); eq(one(t0 - 6 * 60000, [fr0('n1', t0)]), {});
    eq(one(t0 + 4 * 60000, [fr0('n1', t0), fr0('n2', t0 + 3 * 60000)]), { old1: ['n2', 60000] });
    eq(one(t0 - 4 * 60000, [fr0('n1', t0)]), { old1: ['n1', -4 * 60000] });
    // Associé : nom d'affichage, pseudo, date d'ajout et source partout ; plus silencieux ; recherche par l'ancien pseudo
    const AL = Sc.buildAgg(M, Sn, Mem.slice().sort((a, b) => a.tm - b.tm), { me: ME, titles: { [SX.GROUP]: X.group }, friends: FS, alias: { tom_old: 'tom_v' } });
    assert.ok(!AL.P.tom_old && AL.P.tom_v); eq(AL.P.tom_v.name, 'Tom'); eq(AL.P.tom_v.old, ['tom_old']); eq(AL.P.tom_v.c, 'tom_old');
    eq(AL.P.tom_v.ser.n, X.serieTom); eq(AL.renamed, {}); eq(AL.alias, { tom_old: 'tom_v' });
    eq(AL.friends.silent.map(s0 => s0[0]), ['paul_d']);
    eq(AL.convs.tom_old.slice(1, 3), ['Tom', 'tom_v']);
    assert.ok(AL.B.all.ranks.some(r => r[0] === 'tom_v' && r[1] === 'Tom') && !AL.B.all.ranks.some(r => r[0] === 'tom_old'));
    const C = Sc.buildCorpus(M, AL), k = C.people.indexOf('tom_v');
    assert.ok(k >= 0 && /tom_old/.test(C.text.split('\n')[[...C.ci].findIndex((c, i) => c === 1 && C.ref[i] === k)]));
    // Totaux inchangés : l'association ne crée ni ne perd aucun échange
    eq([AL.B.all.n, AL.B.snaps.n, AL.B.msgs.n], [AG.B.all.n, AG.B.snaps.n, AG.B.msgs.n]);
  });
  ok('Souvenirs et lieux : lieu habituel, le plus loin, escapades à plus de 50 km', () => {
    const Mm = AG.mem;
    eq([Mm.n, Mm.vid, Mm.noLoc], [X.mem, X.memVid, X.memNoLoc]);
    eq([Mm.home.lat, Mm.home.lon], [48.8566, 2.3522]);
    assert.ok(Mm.maxKm >= X.maxKmMin && Mm.maxKm < 6000, 'Paris → New York : ' + Mm.maxKm);
    eq(Mm.nTrips, X.trips);
    eq(Mm.trips.find(t => t[0] === '2025-07-14').slice(0, 4), ['2025-07-14', '2025-07-16', 3, 6]);
  });
  ok('anecdotes Snapchat : faits présents seulement, noms à flouter, source de chacune', () => {
    const F = Sc.anecdotes(AG, 'all'), ids = F.map(f => f.id);
    for (const id of ['ami1', 'serie-ami', 'sans-retour', 'ancien-ami', 'souvenirs', 'loin', 'escapades', 'vocaux', 'captures', 'groupe', 'score', 'anciennete']) assert.ok(ids.includes(id), id + ' / ' + ids.join(','));
    const fl = F.find(f => f.id === 'serie-ami');
    // 5.1.2 : la plus longue série est celle en cours → dite une seule fois, sans seconde anecdote « série en cours » aux mêmes 26 jours
    assert.match(fl.text, /^Ta plus longue série d'échanges : 26 jours de suite avec Emma 🌸, depuis le .+, toujours en cours à ton dernier export\.$/); eq(fl.hide, ['Emma 🌸']);
    assert.ok(!ids.includes('serie-cours'), ids.join(','));
    assert.match(F.find(f => f.id === 'score').text, /45\s678\.$/);
    assert.ok(F.every(f => f.src));
    const FM = Sc.anecdotes(AG, 'msgs').map(f => f.id);
    assert.ok(!FM.includes('sans-retour') && FM.includes('vocaux'));
    eq(Sc.anecdotes({ B: { all: { n: 0, ranks: [] } } }, 'all'), []);
  });
  ok('ce jour-là Snapchat : Souvenirs, échanges et amitiés à la même date, les années précédentes', () => {
    const G = E.onThisDay(Sc.otdItems(AG, 'all'), new Date(2026, X.md[0] - 1, X.md[1], 12));
    eq(G.map(g => g.year), [2025, 2024, 2023]);
    eq(G[0].list.map(i => i.k).sort(), ['day', 'mem']); eq(G[2].list[0].k, 'ami');
  });
  ok('recherche Snapchat : messages écrits, amis (nom et pseudo), groupes, sans accents', () => {
    const C = Sc.buildCorpus(M, AG);
    const kinds = q => [...new Set(E.searchIn(C, E.searchPlan(q, {}), {}).hits.map(h0 => C.ci[h0.i]))].sort();
    eq(kinds('cafe'), [0]); eq(kinds('emma'), [1]); eq(kinds('potes'), [2]);
    eq(E.searchIn(C, E.searchPlan('anniversaire', {}), { who: 'them' }).total, 1);
    eq(C.msgs.length, M.filter(r => r.t === 'T' && r.x).length);
  });
  const OC = snapOldChat(), R3 = Sc.newRead();
  const OM = await readGroups(JSON.parse(OC.buf.toString()), (k, it) => Sc.convRec(k, it, false, R3, ME, 'sc'));
  ok('ancienne forme (« Received / Sent Saved Chat History », « To », « Text », date à barres obliques) : conversations par ami, envoyés et reçus', () => {
    eq(OM.length, OC.n);
    eq(OM.filter(r => r.c === 'emma_s').map(r => [r.me, r.t, r.x || '']), [[0, 'T', 'Ancien message gardé'], [0, 'M', ''], [1, 'T', 'Je l\'ai gardé aussi']]);
    eq(OM.find(r => r.c === 'paul_d').tm, Date.UTC(2021, 4, 2, 8));
    eq(OM.find(r => r.c === 'paul_d').f, ME);
  });
})();
ok('reconnaissance Snapchat : archive JSON, pages HTML seules, fichiers seuls, sans voler ceux de YouTube', () => {
  const z = (names, name) => ({ name: name || 'x.zip', entries: names.map(n0 => ({ name: n0, usize: 1, csize: 1 })) });
  eq(E.detectPlatform(z(['mydata~1/json/chat_history.json', 'mydata~1/json/friends.json', 'mydata~1/memories/a.jpg'], 'mydata~1797780000000.zip')), 'snapchat');
  eq(E.detectPlatform(z(['index.html', 'html/chat_history.html', 'html/friends.html'], 'mydata~1790000000000.zip')), 'snapchat');
  // Seconde partie d'un gros export, sans fichier de données : rangée avec Snapchat (ou YouTube), jamais lue comme Instagram
  eq(E.detectPlatform(z(['memories/2025-07-14_bbb-main.mp4', 'memories/2025-07-15_ccc-main.jpg'], 'mydata~1797780000000-2.zip')), 'snapchat');
  eq(E.detectPlatform(z(['Takeout/YouTube et YouTube Music/vidéos/Ma vidéo.mp4'], 'takeout-20261220T171500Z-003.zip')), 'youtube');
  eq(E.detectPlatform(z(['photos/a.jpg'], 'vacances.zip')), null);
  eq([Sc.classify('json/chat_history.json').kind, Sc.classify('a/json/memories_history.json').kind, Sc.classify('json/location_history.json').kind, Sc.classify('memories/x.jpg')], ['chat', 'mem', 'other', null]);
  const single = (name, head) => E.detectPlatform({ name, single: true, head, entries: [{ name }] });
  eq(single('friends.json', '{"Friends":[{"Username":"a","Display Name":"A"}]}'), 'snapchat');
  eq(single('export.json', '{"emma":[{"From":"emma","Media Type":"TEXT","Created":"2026-12-20 15:23:22 UTC","Content":"x","IsSender":false}]}'), 'snapchat');
  eq(Sc.classifySingle('x.json', '{"emma":[{"From":"emma","Media Type":"IMAGE","Created":"2026-12-20 15:23:22 UTC","IsSender":false}]}').kind, 'snap');
  eq(Sc.classifySingle('memories.json', '{"Saved Media":[{"Date":"2026-12-18 16:43:44 UTC"}]}').kind, 'mem');
  eq(single('watch-history.json', '[{"header":"YouTube","title":"Watched x","titleUrl":"https://www.youtube.com/watch?v=abcdefg"}]'), 'youtube');
  eq(single('annuaire.json', '{"alice_a":"Alice"}'), null);
  assert.ok(snapHtmlOnly().buf.length && snapOtherAccount().buf.length);
});

/* ---------- 5.1.2 : correctifs Snapchat ---------- */
ok('Score Snap : nombre décimal de ranking.json lu sans facteur ×10, formats anglais et français ; ancienne valeur corrigée une fois', () => {
  const f = Sc.scoreNum;
  eq(['59307.0', 59307, 59307.0, '59 307', '59\u202f307', '59,307', '59.307', '1,234,567.0', '1.234.567', '45678', '0', '0.0', '1.5e4'].map(f),
    [59307, 59307, 59307, 59307, 59307, 59307, 59307, 1234567, 1234567, 45678, 0, 0, 15000]);
  eq(['', null, undefined, 'abc', '-3', 'n/a'].map(f), [null, null, null, null, null, null]);
  const P = Sc.readProfile({ Statistics: { Snapscore: '59307.0' } });
  eq([P.score, P.sraw], [59307, '59307.0']);
  eq(Sc.readProfile({ 'Basic Information': { 'Snap Score': 1200 } }).score, 1200);
  // Base 5.1.1 : la valeur gardée sans sa forme brute (« 59307.0 » lu 593070) est divisée par 10 une fois, puis marquée
  eq(Sc.fixLegacyScore({ score: 593070, user: 'x' }), { score: 59307, user: 'x', sfix: 1 });
  eq(Sc.fixLegacyScore({ score: 45677 }), { score: 45677, sfix: 1 });
  eq([Sc.fixLegacyScore({ score: 59307, sraw: '59307.0' }), Sc.fixLegacyScore({ score: 59307, sfix: 1 }), Sc.fixLegacyScore({ score: null }), Sc.fixLegacyScore(null)], [null, null, null, null]);
});
ok('« Sans retour » : seuls les envois absents de l\'export ne comptent plus (aucune trace de réponse : ni snap ni message de toi)', () => {
  const T = d => Date.UTC(2026, 11, d, 12);
  const sn = (u, me, d) => ({ a: 'sc', c: u, tm: T(d), h: u + d + me, me: me ? 1 : 0, f: me ? 'moi' : u, v: 0 });
  const ms = (u, me, d) => ({ a: 'sc', c: u, tm: T(d) + 60000, h: 'm' + u + d + me, me: me ? 1 : 0, f: me ? 'moi' : u, t: 'T', x: 'ok' });
  // a : 5 snaps reçus, rien de toi → aucune trace ; b : 5 snaps reçus, tu lui écris → tu as répondu (par message) ;
  // c : 5 de tes snaps, ses messages seulement → « ne te renvoie pas tes snaps », ses messages comptés à côté
  const Sn = [1, 2, 3, 4, 5].flatMap(d => [sn('a', 0, d), sn('b', 0, d), sn('c', 1, d)]).sort((x, y) => x.tm - y.tm);
  const M = [ms('b', 1, 2), ms('c', 0, 3), ms('c', 0, 4)];
  const ag = Sc.buildAgg(M, Sn, [], { me: 'moi', friends: [] });
  eq(ag.balance.noReply.map(r => [r[0], r[2], r[4]]), [['a', 5, 0]]);
  eq(ag.balance.noBack.map(r => [r[0], r[2], r[4]]), [['c', 5, 2]]);
});
ok('Snapchat, compte réglé en français ou en anglais : sources et listes d\'amis reconnues dans les deux langues', () => {
  eq(['Ajouté par Ajout rapide', 'ajouté via recherche', "M'a ajouté en retour", 'Ajouté par Snapcode', 'Ajouté par discussion de groupe', 'Added by Quick Add', 'Added by Search'].map(Sc.srcLabel),
    ['Ajout rapide', 'Recherche du pseudo', 'Ajouté en retour', 'Snapcode', 'Discussion de groupe', 'Ajout rapide', 'Recherche du pseudo']);
  const fr = { 'Display Name': 'X', 'Creation Timestamp': '2024-01-01 10:00:00 UTC', Source: 'Ajout rapide' };
  const F = Sc.readFriends({ Amis: [Object.assign({ Username: 'a' }, fr)], 'Amis supprimés': [Object.assign({ Username: 'b' }, fr)], 'Utilisateurs bloqués': [Object.assign({ Username: 'c' }, fr)], 'Demandes envoyées': [Object.assign({ Username: 'd' }, fr)] });
  eq([F.F.map(f => f[0]), F.lists.deleted.map(f => f[0]), F.lists.blocked.map(f => f[0]), F.lists.sent.map(f => f[0])], [['a'], ['b'], ['c'], ['d']]);
});

/* ---------- 5.1.2 : exports de comptes réglés en anglais ---------- */
ok('Instagram en anglais : « Brand partner › Username » jamais pris pour l\'auteur ; empreinte jumelle d\'un élément numéroté', () => {
  const post = (owner, partner) => ({ timestamp: 1, media: [], label_values: [{ label: 'URL', value: 'https://www.instagram.com/p/RP3/', href: 'https://www.instagram.com/p/RP3/' },
    { title: 'Owner', dict: [{ title: '', dict: [{ label: 'Name', value: 'Zed' }, ...(owner ? [{ label: 'Username', value: owner }] : [])] }] },
    { title: 'Brand partner', dict: [{ title: '', dict: [{ label: 'Name', value: 'Brand X' }, { label: 'Username', value: partner }] }] }] });
  eq(E.ownerOf(post(null, 'marque_x'), 'like'), null);
  eq(E.ownerOf(post('iris_i', 'marque_x'), 'like'), 'iris_i');
  eq(E.ownerOf(post('marque_x', 'marque_x'), 'like'), 'marque_x'); // le propriétaire est aussi le partenaire : gardé
  // Même chose en français (« Propriétaire », « Partenaire de marque », « Nom de profil ») : inchangé
  const fr = { timestamp: 1, media: [], label_values: [{ title: 'Propriétaire', dict: [{ title: '', dict: [{ label: 'Nom', value: 'Zed' }] }] }, { title: 'Partenaire de marque', dict: [{ title: '', dict: [{ label: 'Nom de profil', value: 'marque_x' }] }] }] };
  eq(E.ownerOf(fr, 'like'), null);
  eq([E.rankTwin('story|polls|1740232800|#0'), E.rankTwin('story|polls|1740232800|#n12'), E.rankTwin('like_c||5|#n1|#c2'), E.rankTwin('like||5|RP3'), E.rankTwin('')],
    ['story|polls|1740232800|#n0', 'story|polls|1740232800|#12', 'like_c||5|#1|#c2', null, null]);
});
const { ytTakeoutEN, ytHtmlEN } = await import(new URL('tests/fixtures-yt.mjs', here));
await (async () => {
  const TF = ytTakeout(new Date(2026, 11, 21)), TE = ytTakeoutEN(new Date(2026, 11, 21));
  ok('YouTube en anglais : dossiers et fichiers de Takeout (« YouTube and YouTube Music », history/, channels/…) reconnus comme en français', () => {
    const R = 'Takeout/YouTube and YouTube Music/';
    const k = p => (Y.classify(R + p) || {}).kind || null;
    eq(['history/watch-history.json', 'history/search-history.json', 'history/watch-history.html', 'subscriptions/subscriptions.csv', 'comments/comments(1).csv', 'channels/channel.csv', 'channels/channel feature data.csv', 'playlists/Road trip-videos.csv', 'music (library and uploads)/music library songs.csv', 'videos/My first video.json'].map(k),
      ['watch', 'search', 'watch', 'subs', 'comments', 'channel', null, 'playlist', 'library', null]);
    eq(E.detectPlatform({ name: 'takeout-20261220T171500Z-001.zip', entries: [{ name: R + 'history/watch-history.json' }, { name: R + 'videos/x.mp4' }] }), 'youtube');
  });
  ok('YouTube en anglais : historique (« Watched », « Searched for », « From Google Ads », vidéo supprimée), mêmes entrées et mêmes empreintes qu\'en français', () => {
    const wF = TF.W.map(x => Y.watchEntry(x, 'yt')).filter(Boolean), wE = TE.W.map(x => Y.watchEntry(x, 'yt')).filter(Boolean);
    eq(wE.length, TE.EXPECT.watch); eq(wE.filter(r => r.ad).length, TE.EXPECT.ads); eq(wE.filter(r => r.g).length, TE.EXPECT.gone);
    eq(wE.filter(r => !r.ad && r.m).length, TE.EXPECT.music);
    eq(wE.filter(r => !r.g).map(r => [r.tm, r.h, r.t, r.c, r.m]), wF.filter(r => !r.g).map(r => [r.tm, r.h, r.t, r.c, r.m]));
    const sE = TE.S.map(x => Y.searchEntry(x, 'yt')).filter(Boolean), sF = TF.S.map(x => Y.searchEntry(x, 'yt')).filter(Boolean);
    eq(sE.map(r => [r.tm, r.h, r.q]), sF.map(r => [r.tm, r.h, r.q]));
  });
  ok('YouTube en anglais : tableaux CSV aux en-têtes anglais (abonnements, commentaires, playlists, bibliothèque, chaîne)', () => {
    const subs = 'Channel Id,Channel Url,Channel Title\r\nUC1,http://www.youtube.com/channel/UC1,Science Étonnante\r\nUC2,,Luidji - Topic\r\n';
    eq(Y.readSubs(subs).map(r => [r.c, r.id]), [['Science Étonnante', 'UC1'], ['Luidji', 'UC2']]);
    const com = 'Comment ID,Channel ID,Comment Create Timestamp,Price,Parent Comment ID,Post ID,Video ID,Comment Text\r\nUgx1,UCmoi,2022-05-08T20:31:00.123+00:00,0,,,vid1,"{""text"":""Great""}"\r\n';
    eq(Y.readComments(com, 'yt').map(r => [r.id, r.tm, r.v, r.x]), [['Ugx1', Date.parse('2022-05-08T20:31:00.123Z'), 'vid1', 'Great']]);
    eq(Y.readPlaylist('Video ID,Playlist Video Creation Timestamp\r\nv1,2025-01-01T10:00:00+00:00\r\n', 'Watch later-videos'), { name: 'À regarder plus tard', wl: true, items: [['v1', Date.parse('2025-01-01T10:00:00Z')]] });
    eq(Y.readLibrary('Song Title,Album Title,Artist Name 1\r\nDAMBALLAH,Saison 00,Luidji\r\n'), [{ t: 'DAMBALLAH', al: 'Saison 00', ar: ['Luidji'] }]);
    eq(Y.readChannel('Channel ID,Channel Title (Original),Channel Visibility\r\nUCmoi,Robin Test,Public\r\n'), { name: 'Robin Test', id: 'UCmoi' });
  });
  const want = TE.W.slice(0, 40), cells = [];
  await Y.htmlItems(chunked(ytHtmlEN(want), 7, 900), async b => { for (const it of b) cells.push(it); });
  ok('YouTube en anglais : pages web aux dates anglaises (« Jun 4, 2026, 3:27:34 PM CEST », « Details: From Google Ads »), lues à la seconde comme le JSON', () => {
    eq(cells.length, want.length);
    eq(cells.map(c => [Date.parse(c.time), Y.cleanTitle(c.title), c.titleUrl || '', c.tzg || 0, !!c.details]), want.map(w => [Math.floor(Date.parse(w.time) / 1000) * 1000, Y.cleanTitle(w.title), w.titleUrl || '', 0, !!w.details]));
    // Même empreinte que l'entrée lue en JSON : jamais de doublon entre les deux formats
    eq(cells.map(c => Y.watchEntry(c, 'yt')).filter(Boolean).map(r => r.h), want.map(w => Y.watchEntry(w, 'yt')).filter(Boolean).map(r => r.h));
  });
})();

/* ---------- 5.1 → 5.2 : TikTok reconnu (et, depuis la 5.2, lu par son module) ---------- */
ok('TikTok : archive JSON (user_data_tiktok.json), archive TXT, fichier seul ; jamais pris pour une autre plateforme', () => {
  const z = (names, name) => ({ name: name || 'x.zip', entries: names.map(n0 => ({ name: n0, usize: 1, csize: 1 })) });
  eq(E.detectPlatform(z(['user_data_tiktok.json'], 'TikTok_Data_1797000000.zip')), 'tiktok');
  eq(E.detectPlatform(z(['user_data.json'], 'export.zip')), 'tiktok');
  eq(E.detectPlatform(z(['Activity/Browsing History.txt', 'Activity/Like List.txt', 'Profile/Profile Info.txt'], 'TikTok_Data_1.zip')), 'tiktok');
  const TT = tiktokArchives();
  const head = TT.single.buf.toString().slice(0, 2000);
  eq(E.detectPlatform({ name: 'user_data_tiktok.json', single: true, head, entries: [{ name: 'user_data_tiktok.json' }] }), 'tiktok');
  eq(E.detectPlatform({ name: 'mes-donnees.json', single: true, head, entries: [{ name: 'mes-donnees.json' }] }), 'tiktok');
  eq(E.detectPlatform(z(['Takeout/YouTube et YouTube Music/historique/watch-history.json'])), 'youtube');
  eq(E.detectPlatform(z(['json/chat_history.json'])), 'snapchat');
  const p = E.platforms().find(x => x.id === 'tiktok');
  eq([p.ready, p.label, p.VERSION], [true, 'TikTok', E.VERSION]);
  // Sans son module (version 5.1 de l'appli, ou module absent), l'archive reste reconnue et refusée poliment
  const E0 = vm.runInContext('engineMain([youtubeEngine, snapchatEngine])', ctx);
  const p0 = E0.platforms().find(x => x.id === 'tiktok');
  eq([p0.ready, p0.soon], [false, '5.2']);
  eq(E0.detectPlatform(z(['user_data_tiktok.json'], 'TikTok_Data_1797000000.zip')), 'tiktok');
});

/* ---------- 5.1 : socle commun pour croiser les plateformes ---------- */
ok('croisement des plateformes : activité sur un même calendrier, personnes en piste seulement (jamais reliées d\'office)', () => {
  const X = E.crossActivity([{ plat: 'youtube', months: { '2026-01': 3, '2026-02': 1 }, days: { '2026-01-05': 3 } }, { plat: 'snapchat', months: { '2026-01': 2 }, days: { '2026-01-05': 2, '2026-01-06': 0 } }, null]);
  eq(X.plats, ['youtube', 'snapchat']); eq(X.months['2026-01'], { youtube: 3, snapchat: 2 }); eq(X.days['2026-01-05'], { youtube: 3, snapchat: 2 }); assert.ok(!X.days['2026-01-06']);
  const C = E.crossPeople([{ plat: 'instagram', people: [{ id: 'emma.m1', name: 'Emma 🌸' }, { id: 'jo', name: 'Jo' }, { id: 'lu1', name: 'Lucas' }, { id: 'lu2', name: 'Lucas' }] }, { plat: 'snapchat', people: [{ id: 'emma_s', name: 'EMMA' }, { id: 'jo_s', name: 'Jo' }, { id: 'lucas_b', name: 'Lucas' }] }]);
  eq(C.map(c => [c.key, c.plats.instagram[0].id, c.plats.snapchat[0].id]), [['emma', 'emma.m1', 'emma_s']]); // « Jo » trop court, « Lucas » porté par deux personnes
  eq(Y.people(), []); eq(Object.keys(Y.activity(AG).months).length > 0, true);
  eq(E.igActivity({ monthly: { '2026-01': { like: 2, comment: 1, view: 9 } }, msg: { months: { '2026-01': [3, 4] } } }).months, { '2026-01': 10 });
  eq(E.igPeople({ people: { bob: { like: 2, comment: 1, view: 5, last: 1 } } })[0].n, 3);
});

/* ---------- 5.2.1 : bilan en image, toutes plateformes ---------- */
ok('bilan en image : période vraie de la liste, coupée à l\'année, jamais étendue', () => {
  const T = (y, m, d) => new Date(y, m - 1, d, 12).getTime();
  eq(E.cardSpan(T(2026, 9, 3), T(2026, 12, 20)), 'du 3 sept. au 20 déc.');
  eq(E.cardSpan(T(2026, 1, 1), T(2026, 12, 20)), 'du 1er janv. au 20 déc.');
  eq(E.cardSpan(T(2026, 1, 1), T(2026, 12, 31)), 'année entière');
  eq(E.cardSpan(T(2026, 5, 4), T(2026, 5, 4)), 'le 4 mai'); eq(E.cardSpan(0, T(2026, 5, 4)), '');
  const row = (k, first, last, months) => ({ k, one: k, many: k + 's', months, first, last });
  // Liste commencée des années avant et poursuivie après : l'année est entière ; le total ne prend que l'année demandée
  const C = E.yearCard('x', 'X', [row('a', T(2023, 1, 5), T(2026, 3, 1), { '2024-12': 50, '2025-01': 2, '2025-12': 3, '2026-01': 9 })], 2025);
  eq([C.period, C.rows[0].n, C.rows[0].label, C.months[0], C.months[11]], ['année entière', 5, 'as', 2, 3]);
  // Mêmes bornes à quelques jours près : une seule période ; sinon chaque nombre porte la sienne
  const S1 = E.yearCard('x', 'X', [row('a', T(2020, 1, 1), T(2026, 12, 20), { '2026-02': 4 }), row('b', T(2021, 1, 1), T(2026, 12, 12), { '2026-05': 1 })], 2026);
  eq([S1.period, S1.rows.map(r => r.period), S1.rows[1].label], ['du 1er janv. au 20 déc.', ['', ''], 'b']);
  const S2 = E.yearCard('x', 'X', [row('a', T(2026, 9, 3), T(2026, 12, 20), { '2026-10': 4 }), row('b', T(2021, 1, 1), T(2026, 12, 20), { '2026-05': 1 })], 2026);
  eq([S2.period, S2.rows.map(r => r.period)], ['', ['du 3 sept. au 20 déc.', 'du 1er janv. au 20 déc.']]);
  // Lignes vides écartées, trois au plus, rien du tout : pas de bloc
  const m = { '2026-01': 1 }, d = [T(2026, 1, 2), T(2026, 1, 9)];
  eq(E.yearCard('x', 'X', [row('a', ...d, {}), row('b', ...d, m), row('c', ...d, m), row('d', ...d, m), row('e', ...d, m)], 2026).rows.map(r => r.k), ['b', 'c', 'd']);
  eq(E.yearCard('x', 'X', [row('a', ...d, m)], 2024), null); eq(E.yearCard('x', 'X', null, 2026), null);
});
ok('bilan en image, Instagram : mêmes totaux que le bilan annuel, aucun pseudo', () => {
  const D = (s, h = 12) => new Date(`${s}T${String(h).padStart(2, '0')}:00:00`).getTime() / 1000;
  const acts = [{ k: 'like', u: 'bob', ts: D('2025-03-02') }, { k: 'like_c', u: 'ana', ts: D('2025-07-02') }, { k: 'like', u: 'bob', ts: D('2024-07-02') }, { k: 'story_like', u: 'ana', ts: D('2025-05-02') },
    { k: 'comment', u: 'ana', ts: D('2025-06-02') }, { k: 'saved', u: 'ana', ts: D('2025-06-03') }, { k: 'view', u: 'eve', ts: D('2025-01-02') }];
  const convs = [{ a: 'x', c: 'c1', u: 'bob', title: 'Bob', months: { '2025-03': [4, 6], '2024-03': [1, 1] }, first: D('2024-03-01'), last: D('2025-03-09') }, { a: 'x', c: 'c2', title: 'Les potes', group: true, months: { '2025-07': [1, 5] }, first: D('2025-07-01'), last: D('2025-07-09') }];
  const rows = E.igCardRows(acts, convs), Yr = E.yearStats({ acts, convs }, 2025), by = Object.fromEntries(rows.map(r => [r.k, Object.entries(r.months).reduce((t, [k, v]) => t + (k.startsWith('2025') ? v : 0), 0)]));
  for (const k of ['like', 'sent', 'story', 'comment', 'saved']) eq([k, by[k]], [k, Yr.totals[k]]);
  const C = E.yearCard('instagram', 'Instagram', rows, 2025);
  eq(C.rows.map(r => [r.k, r.n]), [['like', 2], ['sent', 5], ['story', 1]]);
  assert.ok(!/bob|ana|eve|potes/i.test(JSON.stringify([rows, C])));
});
ok('bilan en image, YouTube et Snapchat : totaux de l\'année justes, jamais un titre, un artiste, une recherche ni un ami', () => {
  const rows = Y.cardRows(AG, 2026), sum = (r, y) => Object.entries(r.months).reduce((t, [k, v]) => t + (k.startsWith(y + '-') ? v : 0), 0);
  eq(rows.map(r => r.k).sort(), ['music', 'search', 'video']); eq(rows[2].k, 'search');
  assert.ok(sum(rows[0], 2026) >= sum(rows[1], 2026), 'la plus fournie de l\'année en premier');
  for (const y of E.cardYears(rows)) eq(sum(rows.find(r => r.k === 'video'), y) + sum(rows.find(r => r.k === 'music'), y), AG.B.all.years[y] || 0);
  for (const r of rows) eq(Object.keys(r).sort(), ['first', 'k', 'last', 'many', 'months', 'one']);
  const names = AG.B.all.ents.map(e => e[1]).concat(AG.search.top.map(q => q[0])).filter(x => x && x.length > 3);
  const out = JSON.stringify([rows, E.yearCard('youtube', 'YouTube', rows, 2026)]);
  assert.ok(names.length > 10); for (const w of names) assert.ok(!out.includes(w), w);
  const T = (m0, d) => new Date(2026, m0 - 1, d, 12).getTime(), rec = (tm, me, t) => ({ a: 'sc', c: 'zoe_z', tm, h: 'h' + tm, me, f: me ? 'moi' : 'zoe_z', t, x: 'salut' });
  const ag = Sc.buildAgg([rec(T(3, 1), true, 'T'), rec(T(3, 2), false, 'T'), rec(T(4, 2), false, 'T')], [{ a: 'sc', c: 'zoe_z', tm: T(8, 1), h: 'a', me: false, f: 'zoe_z', v: 0 }, { a: 'sc', c: 'zoe_z', tm: T(8, 3), h: 'b', me: true, f: 'moi', v: 1 }], [], { me: 'moi', friends: [] });
  const C = E.yearCard('snapchat', 'Snapchat', Sc.cardRows(ag), 2026);
  eq(C.rows.map(r => [r.n, r.label, r.period]), [[1, 'snap reçu', 'du 1er août au 3 août'], [1, 'message envoyé', 'du 1er mars au 2 avr.'], [2, 'messages reçus', 'du 1er mars au 2 avr.']]);
  assert.ok(!/zoe|salut|moi/.test(JSON.stringify(C))); eq(E.yearCard('snapchat', 'Snapchat', Sc.cardRows(null), 2026), null); eq(Y.cardRows(null, 2026), []);
});

// Une suite par version. MIROIR_SANS=550,570 : pas celles-là, que tests/tout.mjs lance de leur côté, en même temps
const avec = k => !(process.env.MIROIR_SANS || '').split(',').includes(k);
if (avec('tt')) await import(new URL('tests/unit-tt.mjs', here)).then(m => m.run({ E, Tt, Y, Sc, ctx, vm, ok, eq, assert, chunked, readFileSync, here }));
if (avec('522')) await import(new URL('tests/unit-522.mjs', here)).then(m => m.run({ E, Tt, Y, Sc, ctx, vm, ok, eq, assert, readFileSync, here }));
if (avec('523')) await import(new URL('tests/unit-523.mjs', here)).then(m => m.run({ E, Tt, Y, Sc, ctx, vm, ok, eq, assert, readFileSync, here }));
if (avec('530')) await import(new URL('tests/unit-530.mjs', here)).then(m => m.run({ E, Fb, Ms, ctx, vm, ok, eq, assert, chunked, readFileSync, here }));

if (avec('531')) await import(new URL('tests/unit-531.mjs', here)).then(m => m.run({ E, vm, ok, eq, assert, readFileSync, here }));
if (avec('540')) await import(new URL('tests/unit-540.mjs', here)).then(m => m.run({ E, vm, ok, eq, assert, readFileSync, here }));
if (avec('541')) await import(new URL('tests/unit-541.mjs', here)).then(m => m.run({ E, vm, ok, eq, assert, readFileSync, here }));
if (avec('550')) await import(new URL('tests/unit-550.mjs', here)).then(m => m.run({ E, Nf, ok, eq, assert, chunked, readFileSync, here }));
if (avec('560')) await import(new URL('tests/unit-560.mjs', here)).then(m => m.run({ ok, E }));
if (avec('en')) await import(new URL('tests/unit-en.mjs', here)).then(m => m.run({ ok }));
if (avec('570')) await import(new URL('tests/unit-570.mjs', here)).then(m => m.run({ ok }));
if (avec('571')) await import(new URL('tests/unit-571.mjs', here)).then(m => m.run({ ok }));
if (avec('580')) await import(new URL('tests/unit-580.mjs', here)).then(m => m.run({ ok }));

console.log(`\n${n} groupes de tests réussis`);
