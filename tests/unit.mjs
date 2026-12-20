// Tests des fonctions pures du moteur (sans navigateur) : node tests/unit.mjs
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const here = new URL('..', import.meta.url);
const ctx = vm.createContext({ TextDecoder, TextEncoder, console });
vm.runInContext(readFileSync(new URL('engine.js', here), 'utf8') + '\nthis.E = engineMain();', ctx);
const E = ctx.E;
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

console.log(`\n${n} groupes de tests réussis`);
