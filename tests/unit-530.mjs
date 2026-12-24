// Tests unitaires de la 5.3.0 : Facebook et Messenger (lancés par unit.mjs). Les imports passent par les vrais modules, sur une base
// en mémoire (idb.mjs) ; chaque octet demandé à l'archive est noté, pour prouver ce qui n'a jamais été ouvert.
import { memDB, IDBKeyRange } from './idb.mjs';
import { makeZip } from './zip.mjs';
import * as F from './fixtures-meta.mjs';
import { exportA } from './fixtures.mjs';

const X = '"><img src=x class=pwn onerror=window.__pwn=1><script>window.__pwn=2</script><b class=pwn>';

export async function run({ E, Fb, Ms, ctx, ok, eq, assert, chunked, readFileSync, here }) {
  ctx.IDBKeyRange = IDBKeyRange; ctx.File = File;
  const io = { progress() {}, ask: async () => true };
  const newDB = () => memDB(E.STORES);
  // Fichier qui note chaque plage lue
  const traced = ({ name, buf }) => { const f = new File([buf], name), reads = []; return { name, size: f.size, reads, slice: (a, b) => { reads.push([a, b == null ? f.size : b]); return f.slice(a, b); }, stream: () => { reads.push([0, f.size]); return f.stream(); }, arrayBuffer: () => { reads.push([0, f.size]); return f.arrayBuffer(); }, text: () => { reads.push([0, f.size]); return f.text(); } }; };
  const open = async f => { const z = { file: traced(f), name: f.name, size: f.buf.length }; z.entries = await E.readZipIndex(z.file); if (!E.detectPlatform(z)) await E.sniff(z); const p = E.detectPlatform(z); z.plat = p; z.plats = p ? E.platsOf(z) : []; return z; };
  // Même suite que runImport : reconnaissance, contrôle, puis chaque module
  const imp = async (db, ...fs) => {
    const zs = [], out = { zs };
    for (const f of fs) zs.push(await open(f));
    for (const z of zs) { const L = z.plats.map(i => E.MODULES[i]); await E.guardArchive(z, e => L.some(m => m.wants(e, z))); }
    for (const id of ['facebook', 'messenger']) { const L = zs.filter(z => z.plats.includes(id)); if (L.length) { try { out[id] = await E.MODULES[id].importArchives(db, L, io); } catch (e) { out[id] = { err: e.message }; } } }
    return out;
  };
  const kv = async (db, k) => { const r = db.dump('kv').find(x => x.k === k); return r && r.v; };
  const reacts = db => db.dump('fba').filter(r => r.k === 'R');
  // Contenu utile de la base, sans les heures d'import ni les historiques
  const core = db => JSON.stringify([db.dump('fba'), db.dump('msm'), db.dump('msc').map(c => ({ ...c, b: [...c.b].sort() }))]);
  const S = Object.entries(F.SECRETS);

  /* ---------- Reconnaissance ---------- */
  const kinds = {};
  for (const [k, f] of Object.entries({ unifie: F.metaUnified(), facebook: F.facebookOnly(), messenger: F.messengerOnly(), ancien: F.metaOld(), chiffre: F.e2eeZip(), html: F.metaHtml(), htmlM: F.messengerHtml(), instagram: exportA() })) kinds[k] = await open(f);
  ok('un seul ZIP de Meta : Facebook et Messenger reconnus ensemble ou séparément ; Instagram reste Instagram', () => {
    eq(Object.fromEntries(Object.entries(kinds).map(([k, z]) => [k, z.plats])), { unifie: ['facebook', 'messenger'], facebook: ['facebook'], messenger: ['messenger'], ancien: ['facebook', 'messenger'], chiffre: ['messenger'], html: ['facebook', 'messenger'], htmlM: ['messenger'], instagram: ['instagram'] });
    // Renommé, ou rangé dans un dossier : ce sont les chemins qui comptent
    const z = n => ({ name: 'export.zip', entries: n.map(name => ({ name, usize: 1, csize: 1 })) }), id = n => { const y = z(n), p = E.detectPlatform(y); return p ? E.platsOf(y) : null; };
    eq(id(['facebook-x/your_facebook_activity/messages/inbox/a_123456789/message_1.json', 'facebook-x/connections/friends/your_friends.json']), ['facebook', 'messenger']);
    eq(id(['personal_information/personal_information/personal_information.json', 'your_instagram_activity/messages/inbox/a_1/message_1.json', 'ads_information/x.json']), ['instagram']);
    eq(id(['messages/inbox/marie_12345/message_1.json']), ['instagram']); // ancienne archive Instagram, sans dossier propre à Facebook
  });
  ok('export en pages web : reconnu et expliqué avant toute écriture', () => {
    for (const [k, p] of [['html', 'facebook'], ['htmlM', 'messenger']]) eq(E.wrongFormat(Object.assign(kinds[k], { sure: true }), [kinds[k]]), { fmt: 'html', plat: p });
    eq(E.wrongFormat(Object.assign(kinds.unifie, { sure: true }), [kinds.unifie]), null);
  });

  const zs = await open({ name: 'export-inconnu.zip', buf: makeZip([['paiements/payment_history.json', '{"threadName":"x"}'], ['notes/liste.json', '{"a":1}']]) }), zEnt = zs.entries.map(e => e.off);
  ok('ZIP inconnu : le coup d\'œil qui sert à le reconnaître évite un fichier au nom sensible', () => { eq([zs.plat || null, zs.head], [null, '{"a":1}']); const lu = o => zs.file.reads.some(([a, b]) => a === o && b < zs.file.size); assert.ok(!lu(zEnt[0]) && lu(zEnt[1])); }); // sans compter la lecture du sommaire, qui va jusqu'au bout du fichier

  /* ---------- Import unifié ---------- */
  const db = newDB(), one = await imp(db, F.metaUnified()), fb = one.facebook, ms = one.messenger, FA = await kv(db, 'fbagg|fb'), MA = await kv(db, 'msagg|ms');
  ok('archive unifiée : Facebook et Messenger répartis depuis un seul fichier, sans erreur de lecture', () => {
    eq([fb.err, ms.err, fb.errors, ms.errors], [undefined, undefined, [], []]);
    eq(fb.added, { R: 50, C: 5, P: 4, Q: 3, M: 1, V: 3, I: 1, O: 3 }); eq(fb.net, { F: 5, W: 1, G: 1, S: 1, D: 1, X: 1 });
    eq([ms.added, ms.convs, ms.date, fb.date], [289, 10, '2026-12-20', '2026-12-20']);
    eq([fb.adv, fb.topics], [2, 2]);
  });
  // Les zones de chaque entrée du ZIP, pour savoir lesquelles ont été lues
  const z1 = one.zs[0], cdStart = z1.file.size - 22 - F.metaUnified().buf.readUInt32LE(F.metaUnified().buf.length - 10), ends = z1.entries.map(e => e.off).concat(cdStart).sort((a, b) => a - b);
  const touched = z1.entries.filter(e => { const a = e.off, b = ends[ends.indexOf(a) + 1]; return z1.file.reads.some(([p, q]) => p < b && q > a && !(p >= cdStart) && !(p <= Math.max(0, z1.file.size - 65557) && q === z1.file.size)); }).map(e => e.name);
  ok('médias et dossiers sensibles jamais ouverts : aucun de leurs octets n\'a été demandé à l\'archive', () => {
    const bad = F.sensitiveFiles().map(f => f[0]), med = F.mediaFiles().map(f => f[0]);
    assert.ok(touched.length >= 25 && bad.length === 12 && med.length > 20);
    eq(touched.filter(n => bad.includes(n) || med.includes(n) || !/\.json$/.test(n)), []);
    assert.ok(!touched.some(n => /likes_and_reactions\.json$|payment|autofill|lead|submitted/.test(n)), touched.join('\n'));
    eq([fb.shut >= 12, fb.media + ms.media], [true, med.length]);
  });
  ok('dossiers sensibles : refusés par la liste fermée et par la deuxième barrière, sous toutes leurs formes', () => {
    for (const n of ['security_and_login_information/account_activity.json', 'x/security_and_login_information/ip_address_activity.json', 'your_facebook_activity/facebook_payments/payment_history.json', 'location/location_history.json', 'logged_information/location/primary_location.json', 'about_you/your_address_books.json', 'personal_information/other_personal_information/your_address_books.json', 'connections/contacts/uploaded_contacts.json', 'personal_information/profile_information/contact_info.json', 'connections/friends/imported_contacts.json', 'your_facebook_activity/facebook_marketplace/payment_history.json', "ads_information/information_you've_submitted_to_advertisers.json", 'SECURITY_AND_LOGIN_INFORMATION/Connections/friends/your_friends.json', 'your_facebook_activity/facebook_dating/comments/comments.json', 'location/comments/comments.json', 'your_facebook_activity/messages/autofill_information.json']) eq([n, Fb.fileKind(n), E.metaDenied(n)], [n, null, true]);
    for (const n of ['photos/1.jpg', 'your_facebook_activity/posts/media/a.mp4', 'inconnu/fichier.json', 'preferences/feed/feed.json', 'your_facebook_activity/comments_and_reactions/comments.html']) eq([n, Fb.fileKind(n)], [n, null]);
    // Même chose côté Messenger : un dossier sensible au-dessus écarte la discussion ; un nom de personne, jamais
    const z = { name: 'facebook-x.zip', entries: [], fbz: true }, t = name => { const r = Ms.threadOf({ name }, z); return r && r.box; };
    eq(['your_facebook_activity/messages/inbox/a_123456789/message_2.json', 'your_facebook_activity/messages/inbox/paymentlocation_123456789/message_1.json', 'security_and_login_information/messages/inbox/a_1/message_1.json', 'your_facebook_activity/messages/inbox/a_1/photos/1.jpg', 'your_facebook_activity/messages/secret_groups/a_1/message_1.json', 'your_facebook_activity/messages/autofill_information.json'].map(t), ['inbox', 'inbox', null, null, null, null]);
  });
  ok('rien de sensible en base : IP, cartes, IBAN, montants, positions, téléphones, e-mail, contacts, liens d\'invitation, identifiants', () => {
    const all = JSON.stringify(db.all());
    for (const [k, v] of S) assert.ok(!all.includes(v), k + ' : ' + v);
    assert.ok(!/robinessai|\bfbid\b|"uri"|exif|lat(?:itude)?"|c_user|datr/i.test(all.replace(/facebook-robinessai-[\w-]+\.zip/g, '')));
    assert.ok(!all.includes('1999') && !all.includes('Vendeur') && !all.includes('Gagné'));
  });

  /* ---------- Accents ---------- */
  ok('accents cassés de Meta réparés partout : noms, messages, titres, réactions, recherches', () => {
    const all = JSON.stringify(db.all());
    assert.ok(!/Ã[\u0080-\u00bf]|Â[\u0080-\u00bf]|â[\u0080-\u009f]|ð[\u0080-\u009f]/.test(all));
    for (const w of ['Léa Martin', 'Zoé Noël', 'Hélène d\'Orgeval', 'Vélo d\'enfant', 'crêperie ouverte', 'Félicitations à vous deux 🎉', 'Boutique Été', 'à tout à l\'heure 😂', '❤']) assert.ok(all.includes(w), w);
  });
  // Même fichier, coupé n'importe où : le même résultat. Un UTF-8 déjà correct n'est jamais « réparé »
  const J = { messages: [{ content: 'Été à la crêperie 😂 “ok”', reactions: [{ reaction: '❤', actor: 'Zoé' }] }, { content: 'ligne\nA \\ "b" Ã©' }], title: 'Noël à Agen', participants: [{ name: 'Léa' }] };
  const read = async (t, seed, max) => { const o = []; await E.jsonDeep(chunked(t, seed, max), L => { o.push(...L); }, (p, k) => (k === 'o' ? 2 : k === 's' ? true : 1), 3, E.fixMoji); return JSON.stringify(o); };
  const refT = await read(F.metaJSON(J), 1, 100000), cuts = [];
  for (let i = 0; i < 30; i++) cuts.push(await read(F.metaJSON(J), 7 + i * 13, 1 + (i % 9)));
  const plain = await read(JSON.stringify({ messages: [{ content: 'Été déjà correct 😂' }], title: 'Noël' }), 5, 3);
  ok('double encodage : réparé quel que soit le découpage du flux, texte déjà correct intact', () => {
    for (const w of ['Été à la crêperie 😂 “ok”', '❤', 'Zoé', 'Noël à Agen', 'Léa']) assert.ok(refT.includes(w), w);
    for (const c of cuts) eq(c, refT);
    assert.ok(plain.includes('Été déjà correct 😂') && plain.includes('Noël'));
    eq(['L\\u00c3\\u00a9a', 'Léa', '\\u00e2\\u009d\\u00a4', '\\\\u00c3\\\\u00a9', 'l\\u00e0'].map(E.fixMoji), ['Léa', 'Léa', '❤', '\\\\u00c3\\\\u00a9', 'l\\u00e0']);
  });

  /* ---------- Messenger ---------- */
  const by = nm => Object.values(MA.P).filter(p => p.name === nm), { LEA, THEO, ZOE, INES, ALEX, SPAM } = F.NAMES;
  ok('Messenger : les dossiers inbox, e2ee_cutover, filtered_threads, message_requests et archived_threads sont lus, fichiers numérotés compris', () => {
    const srt = o => Object.entries(o).sort((x, y) => (x[0] < y[0] ? -1 : 1));
    eq(srt(ms.boxes), [['archived_threads', 1], ['e2ee_cutover', 1], ['filtered_threads', 1], ['inbox', 6], ['message_requests', 1]]);
    eq(srt(Object.fromEntries(Object.entries(MA.boxes).map(([k, v]) => [k, v[0]]))), srt(ms.boxes));
    const L = by(LEA); eq(L.length, 1); // boîte de réception (2 fichiers) et historique d'avant chiffrement : une seule fiche
    eq([L[0].cs.length, L[0].box.slice().sort()], [2, ['e2ee_cutover', 'inbox']]);
    const dup = 2, sys = 1; // 2 messages rangés dans les deux dossiers, 1 changement de thème
    eq([L[0].n, MA.tot.dup], [F.MSG.lea + F.MSG.leaOld + F.MSG.leaCut - dup - sys, dup]);
    eq([by(ZOE)[0].n, by(ZOE)[0].box], [F.MSG.zoe, ['archived_threads']]);
    eq([by(SPAM)[0].n, by(INES)[0].n, MA.side.map(id => MA.P[id].name).sort()], [2, 1, [INES, SPAM].sort()]);
    assert.ok(!MA.people.some(id => [SPAM, INES].includes(MA.P[id].name))); // des inconnus ne passent pas pour des proches
  });
  ok('Messenger : toi, à deux ou en groupe, homonymes jamais mélangés, compte supprimé à part', () => {
    eq([MA.me, MA.meKnown], [[F.ME], true]);
    eq(MA.groups.map(id => MA.P[id].name), ['Road trip d\'été']); eq(MA.P[MA.groups[0]].who.map(w => w[0]).sort(), [LEA, ZOE].sort());
    eq(by(ALEX).map(p => [p.n, p.homo]).sort((x, y) => y[0] - x[0]), [[8, 1], [4, 1]]);
    eq(by('Compte supprimé').length, 1); eq(MA.tot.priv[0] + MA.tot.grp[0], MA.n); eq(MA.tot.me + MA.tot.th, MA.n);
    eq(Object.values(MA.P).reduce((t, p) => t + p.n, 0), MA.n);
  });
  // Un faux compte qui porte le nom d'un ami écrit dans les demandes : jamais fondu dans la fiche de l'ami
  const rec = (c, f, tm, x) => ({ a: 'ms', c, tm, h: '0', f, k: 'texte', x }), T0 = F.T_END * 1000;
  const fake = Ms.buildAgg([...Array.from({ length: 30 }, (_, i) => rec('t:1', i % 2 ? 'Moi' : 'Léa', T0 - i * 6e6, 'salut ' + i)), rec('t:2', 'Léa', T0, 'envoie-moi ton code')], [{ a: 'ms', c: 't:1', t: 'Léa', p: ['Léa', 'Moi'], b: ['inbox'] }, { a: 'ms', c: 't:2', t: 'Léa', p: ['Léa', 'Moi'], b: ['message_requests'] }], { me: ['Moi'] });
  ok('Messenger : une demande au nom d\'un ami (faux compte) garde sa propre fiche', () => {
    eq(Object.values(fake.P).map(p => [p.name, p.n, p.homo]).sort((x, y) => y[1] - x[1]), [['Léa', 30, 1], ['Léa', 1, 1]]); eq([fake.people.length, fake.side.length], [1, 1]);
  });
  ok('Messenger : appels, formats, réactions, silences et rythmes', () => {
    const p = by(LEA)[0];
    eq(p.calls, [1, 754, 1, 754]); eq([MA.calls.n, MA.calls.missed, MA.calls.dur], [2, 1, 874]);
    for (const [k, n] of [['photo', 1], ['audio', 1], ['argent', 1], ['lieu', 1], ['retire', 1], ['partage', 1]]) eq([k, p.k[k][0] + p.k[k][1]], [k, n]);
    eq([MA.react.given, MA.react.got], [1, 1]); eq(MA.react.emoMe, [['❤', 1]]);
    assert.ok(p.deep.silence && p.deep.silence.d >= 200, JSON.stringify(p.deep.silence)); assert.ok(p.deep.rtMe > 0 && p.deep.rtThem > 0 && p.deep.streak.n >= 3);
    eq(MA.clock.hours.reduce((a, b) => a + b), MA.tot.me); eq(MA.clock.heat.reduce((a, b) => a + b), MA.tot.me);
    eq(Object.values(MA.clock.days).reduce((a, b) => a + b), MA.n); eq(MA.quiet.map(id => MA.P[id].name), [THEO]);
    eq(MA.years.reduce((t, y) => t + y[1] + y[2], 0), MA.n);
    const L = Ms.chrono(p); eq([L[0][1], L[L.length - 1][1]].map(k => k === 'first' || k === 'last' || k === 'year'), [true, true]); for (let i = 1; i < L.length; i++) assert.ok(L[i][0] >= L[i - 1][0]);
  });
  ok('Messenger : ni montant, ni position, ni lien d\'invitation ; un lien ne garde que son site', () => {
    const r = m => { const o = Ms.msgRec('ms', 'c', { sender_name: 'A', timestamp_ms: 1764000000123, ...m }, Ms.newRead()); return [o.k, o.x || '', o.l || '']; };
    eq(r({ content: 'A vous a envoyé 50 €.', payment_info: { amount: '50 €' } }), ['argent', '', '']);
    eq(r({ share: { link: 'https://maps.app.goo.gl/abc' }, content: 'ici' }), ['lieu', '', '']); eq(r({ content: 'https://www.google.fr/maps/place/12+rue+X' }), ['lieu', '', '']);
    eq(r({ content: 'on se voit https://maps.google.com/?q=44.2,0.6 à 20 h' }), ['texte', 'on se voit [position] à 20 h', '']);
    eq(r({ share: { link: 'https://l.facebook.com/l.php?u=https%3A%2F%2Fwww.lemonde.fr%2Fsecret%3Fid%3D9&h=1' }, content: 'regarde' }), ['partage', 'regarde', 'lemonde.fr']);
    eq(r({ share: { link: 'javascript:alert(1)' } })[0], 'partage'); assert.ok(!/alert/.test(JSON.stringify(r({ share: { link: 'javascript:alert(1)' } }))));
    eq(r({ is_unsent: true, content: 'secret' }), ['retire', '', '']); eq(r({ content: 'Léa a quitté le groupe.' })[0], 'systeme'); eq(r({ content: 'Il a quitté le lycée' })[0], 'texte');
    eq(r({ content: 'Vous avez manqué un appel de A.', call_duration: 0 })[0], 'appel');
    eq(Ms.msgRec('ms', 'c', { sender_name: 'A', timestamp_ms: 9e18, content: 'x' }, Ms.newRead()), null);
  });

  /* ---------- Facebook ---------- */
  ok('Facebook : réactions, commentaires, publications, recherches, Marketplace, amis et publicité', () => {
    eq([FA.react.n, FA.react.generic, FA.react.codes.reduce((t, c) => t + c[1], 0)], [50, 0, 50]);
    const p = FA.P['n:' + LEA]; assert.ok(p.r > 0 && p.c === 2 && p.tg === 1 && p.fr > 0);
    eq([FA.comments.n, FA.posts.n, FA.searches.n, FA.searches.distinct, FA.searches.top[0][0], FA.searches.top[0][1]], [5, 4, 3, 2, 'crêperie ouverte', 2]);
    eq(FA.posts.types.map(t => t[0]).sort(), ['lien', 'photo', 'texte', 'video']); eq(FA.posts.sites, [['lemonde.fr', 1]]); eq(FA.groups, [['Vide-greniers du 47', 1]]); // commentaire exporté dans deux fichiers : compté une fois
    eq([FA.market.n, FA.market.viewed], [2, 1]); eq([FA.net.F.length, FA.silent], [5, ['Ami Silencieux']]);
    eq([FA.ads.n, FA.ads.topics, FA.ads.touch.n], [2, ['Crêpes', 'Randonnée'], 1]); eq([FA.off.n, FA.off.nSources, Fb.eventFr('PAGE_VIEW')], [3, 2, 'Page vue']);
    eq(FA.clock.hours.reduce((a, b) => a + b), FA.n.R + FA.n.C + FA.n.P + FA.n.Q);
    // Date d'inscription gardée pour reconnaître le compte ; le nom du profil, jamais
    const acc = db.dump('fbacc')[0]; assert.ok(acc.since > 0 && !JSON.stringify(acc).includes(F.ME));
  });
  ok('titres de Meta : la personne visée, en français et en anglais ; un titre inconnu ne donne aucun nom', () => {
    const w = t => { const r = Fb.target(t); return [r.w, r.t]; };
    eq(['Robin aime la publication de Léa Martin.', 'Robin a réagi à la photo d\'Hélène d\'Orgeval.', 'Robin a commenté la vidéo de Zoé dans Vide-greniers.', 'Robin a répondu au commentaire de Théo.', 'Robin likes Léa Martin\'s post.', 'Robin commented on James\' photo.', 'Robin replied to Zoé\'s comment.'].map(w), [['Léa Martin', 'publication'], ['Hélène d\'Orgeval', 'photo'], ['Zoé', 'video'], ['Théo', 'commentaire'], ['Léa Martin', 'publication'], ['James', 'photo'], ['Zoé', 'commentaire']]);
    for (const t of ['Robin aime sa propre publication.', 'Robin commented on his own post.', 'Robin est à Ville-Secrète.', 'Robin hat auf einen Beitrag reagiert.', '', null, 5, {}]) eq(Fb.target(t).w, '');
    eq([Fb.codeOf('J\'aime'), Fb.codeOf('LIKE'), Fb.codeOf('Solidaire'), Fb.codeOf('constructor'), Fb.codeOf('__proto__')], ['LIKE', 'LIKE', 'CARE', 'AUTRE', 'AUTRE']);
  });

  /* ---------- Réactions exportées deux fois ---------- */
  const seq = async (...L) => { const d = newDB(); let r; for (const a of L) r = await imp(d, ...a); return { d, r: r.facebook, R: reacts(d) }; };
  const dd = { seul: await seq([F.metaUnified()]), parts: await seq(F.metaParts()), partsRev: await seq(F.metaParts().reverse()), gen: await seq([F.genericOnly()]), genPuis: await seq([F.genericOnly()], [F.metaUnified()]), puisGen: await seq([F.metaUnified()], [F.genericOnly()]), ensemble: await seq([F.genericOnly(), F.metaUnified()]), deuxFois: await seq([F.metaUnified()], [F.metaUnified()]) };
  ok('réactions : likes_and_reactions_1.json, _2.json… passent devant likes_and_reactions.json, jamais comptées deux fois', () => {
    const N = Object.fromEntries(Object.entries(dd).map(([k, v]) => [k, [v.R.length, v.R.filter(r => r.g).length]]));
    // 50 numérotées, le générique du même export (les mêmes 50) ignoré ; un vieux générique (30, dont 10 communes) n'apporte que ses 20 plus anciennes
    eq(N, { seul: [50, 0], parts: [50, 0], partsRev: [50, 0], gen: [30, 30], genPuis: [70, 20], puisGen: [70, 20], ensemble: [70, 20], deuxFois: [50, 0] });
    eq([dd.seul.r.skipped, dd.gen.r.skipped, dd.genPuis.r.replaced > 0 || dd.genPuis.R.filter(r => r.g).length === 20], [1, 0, true]);
    // Même contenu quel que soit l'ordre d'arrivée
    const sig = v => v.R.map(r => [r.tm, r.e, r.g || 0, r.w || '']).sort((a, b) => a[0] - b[0]); eq(sig(dd.puisGen), sig(dd.genPuis)); eq(sig(dd.ensemble), sig(dd.genPuis)); eq(sig(dd.parts), sig(dd.seul));
    eq(new Set(dd.genPuis.R.map(r => r.tm)).size, 70);
  });
  // Les deux formats ne donnent pas toujours la même seconde : une réaction générique décalée d'une seconde ne s'ajoute pas à la numérotée
  const [gp, gt] = F.genericFile(40, 70), off1 = { name: 'facebook-robinessai-2026-06-01-Decale.zip', buf: makeZip([[gp, gt.replace(/"timestamp": (\d+)/g, (_, t) => '"timestamp": ' + (+t + 1))], F.profileFile()]) }, sh = await seq([off1], [F.metaUnified()]), sh2 = await seq([F.metaUnified()], [off1]);
  ok('réactions : copie générique décalée d\'une seconde remplacée aussi, dans les deux ordres', () => { for (const v of [sh, sh2]) eq([v.R.length, v.R.filter(r => r.g).length], [70, 20]); eq(sh.r.replaced, 10); });
  // Chaque partie importée l'une après l'autre, dans tous les ordres
  const perms = [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]], PT = F.metaParts(), po = [];
  for (const p of perms) { const d = newDB(); for (const i of p) await imp(d, PT[i]); po.push([reacts(d).length, reacts(d).filter(r => r.g).length, d.dump('msm').length, core(d)]); }
  ok('export en plusieurs parties : même base que le ZIP unique, ensemble ou l\'une après l\'autre, dans les 6 ordres', () => {
    for (const x of po) { eq(x.slice(0, 3), [50, 0, 289]); eq(x[3], po[0][3]); }
    eq(core(dd.parts.d), po[0][3]);
  });

  /* ---------- Réimport, export plus récent, autre compte ---------- */
  const before = core(db), again = await imp(db, F.metaUnified()), same = core(db) === before, later = await imp(db, F.metaLater()), LA = await kv(db, 'msagg|ms'), LF = await kv(db, 'fbagg|fb');
  const all0 = core(db), other = await imp(db, F.otherAccount());
  ok('réimport : aucun doublon ; export plus récent : les seules nouveautés, amis partis, arrivés et renommés distingués', () => {
    eq([again.messenger.added, Object.values(again.facebook.added).reduce((a, b) => a + b), same], [0, 0, true]);
    eq([later.messenger.added, later.facebook.added.R, later.facebook.added.C, later.facebook.added.P], [1, 4, 1, 0]);
    const h = LF.net.hist[LF.net.hist.length - 1]; eq([h.plus, h.minus, h.renamed], [['Nouvelle Amie'], [ZOE], [[THEO, 'Théo Brun-Lefèvre']]]);
    eq([LA.react.got, MA.react.got], [2, 1]); // réaction arrivée après coup sur un message déjà connu
  });
  ok('archive d\'un autre compte : refusée par les deux modules, base inchangée', () => {
    assert.match(other.facebook.err, /autre compte/); assert.match(other.messenger.err, /autre compte/); eq(core(db) === all0, true);
  });
  const sep = newDB(); await imp(sep, F.messengerOnly()); await imp(sep, F.facebookOnly());
  ok('ZIP Facebook seul puis ZIP Messenger seul : même résultat que l\'archive unifiée', () => { eq(core(sep), core(dd.seul.d)); });
  const old = newDB(), oR = await imp(old, F.metaOld()), en = newDB(), eR = await imp(en, F.e2eeZip()), EA = await kv(en, 'msagg|ms');
  ok('ancienne arborescence (avant « your_facebook_activity ») lue de la même façon', () => {
    eq([oR.facebook.added.R, oR.facebook.added.C, oR.facebook.added.P, oR.facebook.added.Q, oR.facebook.net.F, oR.messenger.added], [4, 1, 1, 1, 2, 5]); eq([oR.facebook.errors, oR.messenger.errors], [[], []]);
  });
  ok('archive des discussions chiffrées (fichiers à plat) : messages, réactions et groupe lus', () => {
    eq([eR.messenger.added, eR.messenger.boxes, eR.messenger.errors], [5, { e2ee: 2 }, []]); assert.ok(en.dump('msm').some(r => r.x === 'message chiffré' && r.f === LEA)); eq(EA.n, 5);
  });
  // Fichier abîmé : signalé, le reste est importé
  const brk = newDB(), bz = F.messengerFiles().slice(0, 4).concat([['your_facebook_activity/messages/inbox/casse_1001234567891234/message_1.json', '{"participants":[{"name":"A"}],"messages":[{"sender_name":"A","timestamp_ms":1764000000000,"content":"ok"},{"sen']]), bR = await imp(brk, { name: 'facebook-robinessai-2026-12-20-Casse.zip', buf: makeZip(bz) });
  ok('fichier de discussion abîmé : signalé sans nommer personne, le reste est importé', () => { eq(bR.messenger.errors.length, 1); assert.ok(!/casse|A\b/.test(bR.messenger.errors[0].split(' : ')[0])); assert.ok(bR.messenger.added > 100); });
  const cutF = F.metaJSON({ friends_v2: [{ name: 'A', timestamp: 1700000000 }, { name: 'B', timestamp: 1700000001 }] }).slice(0, -30), cR = await imp(newDB(), { name: 'facebook-robinessai-2026-12-20-Coupe.zip', buf: makeZip([['connections/friends/your_friends.json', cutF], ...F.reactionFiles()]) });
  ok('liste d\'amis coupée en route : signalée et pas gardée (aucun faux départ)', () => { eq([cR.facebook.errors.length, cR.facebook.net, cR.facebook.added.R], [1, null, 50]); assert.match(cR.facebook.errors[0], /incomplet/); });

  /* ---------- Cas piégés ---------- */
  const xd = newDB(), xr = await imp(xd, F.metaXss(X)), xf = await kv(xd, 'fbagg|fb'), xm = await kv(xd, 'msagg|ms');
  ok('noms piégés (« constructor », « __proto__ », balises) : gardés comme du texte, compteurs justes, aucun prototype touché', () => {
    eq([xr.facebook.err, xr.messenger.err], [undefined, undefined]); eq(xf.react.n, 12); eq([({}).pollue, Object.prototype.r, Object.prototype.n], [undefined, undefined, undefined]);
    for (const p of [...Object.values(xf.P), ...Object.values(xm.P)]) assert.ok(typeof p.name === 'string' && Number.isInteger(p.n), JSON.stringify(p).slice(0, 200));
    assert.ok(Object.values(xf.P).some(p => p.name === 'constructor' && p.n > 0) && Object.values(xf.P).some(p => p.name === '__proto__'));
    assert.ok(!/javascript:/.test(JSON.stringify(xd.dump('fba').map(r => r.s)) + JSON.stringify(xd.dump('msm').map(r => r.l)))); // un site est un nom de domaine, jamais une adresse complète
    for (const r of xd.dump('fba')) if (r.s && r.k === 'P') assert.match(r.s, /^[a-z0-9.-]+$/);
    assert.ok(!xd.dump('msm').some(r => r.tm > 5e12));
  });
  const pr = []; for (const f of F.metaProto()) { try { await imp(newDB(), f); pr.push('passé'); } catch (e) { pr.push(e.guard); } }
  ok('clé __proto__ dans un fichier Facebook ou Messenger : archive refusée avant toute écriture', () => { eq(pr, ['proto', 'proto']); });
  ok('expressions régulières : textes et chemins faits exprès pour les figer, tous traités aussitôt', () => {
    const slow = [], T = (n, fn) => { const t = performance.now(); fn(); const d = performance.now() - t; if (d > 60) slow.push(n + ' ' + Math.round(d) + ' ms'); };
    for (const c of ['a ', 'la publication de ', ' a commenté la photo de ', "'s ", ' likes ', 'X a ', ' dans ', 'vous avez ajouté ', 'a ajouté ', '\u00a0', ' a modifié ', 'www.', 'https://', 'maps.', 'l.php?u=', 'http://a@', '&u=']) {
      const s = c.repeat(Math.ceil(60000 / c.length)), l4 = s.slice(0, 400);
      T('target ' + c, () => { Fb.target(s); Fb.wallOf(s); }); T('texte ' + c, () => { Ms.textClass(s); Ms.textClass(l4); Ms.scrubMaps(s); Ms.hostOf(s); Ms.isMap(s); });
      T('élément ' + c, () => { Fb.convert({ timestamp: 5, title: s, data: [{ comment: { comment: s } }] }, Fb.newRead('C', 'comments.json')); Ms.msgRec('ms', 'c', { sender_name: s, timestamp_ms: 1764000000000, content: s, share: { link: s } }, Ms.newRead()); });
    }
    for (const c of ['a', '/', 'login', 'payment', 'a/', '_1', 'messages/', 'messages/inbox/a/', 'connections/friends/', 'device_']) { const p = c.repeat(Math.ceil(65000 / c.length)); for (const x of ['', '.json', '/message_1.json']) T('chemin ' + c + x, () => { for (let i = 0; i < 5; i++) { E.metaDenied(p + x); Fb.fileKind(p + x); Ms.threadOf({ name: p + x }, { name: 'facebook-x', entries: [], fbz: true }); } }); }
    eq(slow, []);
  });
  ok('sauvegarde fabriquée : enregistrements Facebook et Messenger au mauvais type écartés ou nettoyés', () => {
    const c = (s, v) => { const fix = { n: 0 }, r = E.cleanRecord(s, v, fix); return [r === 0 || r === 1 ? r : JSON.parse(JSON.stringify(r)), fix.n]; }, tm = 1764000000000;
    eq(c('fba', { a: 'fb', k: 'R', tm: X, h: 'x' }), [0, 0]); eq(c('fba', { a: 'fb', k: 'R', tm: 9e18, h: 'x' }), [1, 0]);
    eq(c('fba', { a: 'fb', k: 'R', tm, h: 'x', w: { a: 1 }, p: 'x', e: 'LIKE' }), [{ a: 'fb', k: 'R', tm, h: 'x', e: 'LIKE' }, 2]);
    eq(c('msm', { a: 'ms', c: 't:1', tm, h: '0', x: ['a'], r: X, k: 'texte' }), [{ a: 'ms', c: 't:1', tm, h: '0', k: 'texte' }, 2]); eq(c('msm', { a: 'ms', c: {}, tm, h: '0' }), [0, 0]);
    // Même mal rangées, ces valeurs n'arrêtent pas les calculs
    const m = Ms.buildAgg([{ a: 'ms', c: 'constructor', tm, h: '0', f: '__proto__', k: 'constructor', x: X, r: [[X, 5], 'x', null, { a: 1 }] }], [{ a: 'ms', c: 'constructor', t: X, p: [null, 5, X], b: ['constructor', X] }], { me: [5, null, X] });
    assert.ok(m.n === 1 && !Object.hasOwn(m.boxes, 'constructor')); const f = Fb.buildAgg([{ a: 'fb', k: 'constructor', tm, h: 'x' }, { a: 'fb', k: 'R', tm, h: 'x', e: '__proto__', w: 'toString', p: [{}, 5] }], [{ a: 'fb', date: '2026-01-01', F: [null, 5, [{}, 1], ['__proto__', 'x']] }], { ads: { adv: [null, [5], [X, X]], topics: [null, X] } }); assert.ok(f.react.n === 1 && f.net.F.length === 1);
  });

  /* ---------- Rapport anonyme, bilan en image, recherche ---------- */
  const rep = await E.structureReport([new File([F.metaUnified().buf], F.metaUnified().name)]), rep2 = await E.structureReport([new File([F.metaXss(X).buf], 'facebook-secretnom-2026-12-22-a.zip')]);
  ok('rapport de structure : chemins et clés de Facebook et Messenger lisibles, aucun nom, texte ni secret, dossiers sensibles non ouverts', () => {
    const low = rep.toLowerCase();
    for (const [k, v] of S) assert.ok(!low.includes(v.toLowerCase()), k); for (const v of Object.values(F.NAMES).concat(F.ME, 'crêperie', 'greniers', 'leamartin', 'robinessai', 'roadtrip', 'été')) for (const w of v.toLowerCase().split(/[ -]/).filter(x => x.length > 3)) assert.ok(!low.includes(w), w);
    assert.ok(E.structAudit(JSON.parse(rep)) && E.structAudit(JSON.parse(rep2)) && !/pwn|secretnom|onerror/i.test(rep2));
    for (const p of ['your_facebook_activity/messages/inbox/‹dossier›/message_1.json', 'e2ee_cutover', 'filtered_threads', 'likes_and_reactions_1.json', 'your_friends.json', 'timestamp_ms', 'label_values', 'sender_name']) assert.ok(rep.includes(p), p);
    const R = JSON.parse(rep).fichiers[0]; eq(R['plateforme reconnue'].includes('facebook'), true); eq(R.nom, 'facebook-‹masqué›.zip'); assert.match(rep, /sensible, jamais ouvert/);
  });
  ok('bilan en image : des nombres et des dates, aucun nom, mot ni site', () => {
    const y = E.yearCard('facebook', 'Facebook', Fb.cardRows(FA), 2026), z = E.yearCard('messenger', 'Messenger', Ms.cardRows(MA), 2026), t = JSON.stringify([y, z]);
    assert.ok(y.rows.length && z.rows.length); for (const w of [...Object.keys(FA.P).map(k => k.slice(2)), ...Object.values(MA.P).map(p => p.name), F.ME, 'lemonde', 'Vélo']) assert.ok(!t.includes(w), w);
    eq([Fb.cardRows(null), Ms.cardRows(null)], [[], []]);
  });
  ok('recherche : commentaires, publications, messages et personnes, sans accents', () => {
    const f = (C, q) => { const R = E.searchIn(C, E.searchPlan(q, {}, E.buildVocab(C.text)), {}); return R.hits.map(h => C.ci[h.i]); };
    const cf = Fb.buildCorpus(db.dump('fba'), LF), cm = Ms.buildCorpus(db.dump('msm'), LA);
    assert.ok(f(cf, 'felicitations').includes(0) && f(cf, 'creperie').includes(2) && f(cf, 'lea martin').includes(3) && f(cf, 'velo').includes(4));
    assert.ok(f(cm, 'demenagement').length > 0 && f(cm, 'theo').includes(1)); eq(f(cm, 'cerise'), []); // changement de thème : texte automatique, pas un message
  });
  ok('versions et magasins : un module par plateforme, statistiques recalculées après restauration', () => {
    eq([E.MODULES.facebook.accStore, E.MODULES.messenger.accStore], ['fbacc', 'msacc']);
    for (const [m, L] of [['facebook', ['fbagg|fb', 'fbcorpus|fb']], ['messenger', ['msagg|ms', 'mscorpus|ms']]]) for (const k of L) assert.ok(E.MODULES[m].rebuiltKv.test(k));
    assert.ok(!E.MODULES.facebook.rebuiltKv.test('fbads|fb')); // annonceurs et centres d'intérêt : seule trace, donc sauvegardés
    for (const f of ['fb-app.js', 'ms-app.js', 'nf-app.js', 'kit.js']) { const s = readFileSync(new URL(f, here), 'utf8'); assert.ok(!/\sstyle="|\son\w+="/.test(s), f); }
  });
}
