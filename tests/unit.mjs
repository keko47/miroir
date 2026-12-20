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

console.log(`\n${n} groupes de tests réussis`);
