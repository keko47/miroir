// Tests unitaires de la 5.2.3 : garde-fous (ZIP, JSON, dates, textes piégés), parties manquantes, sauvegardes, rapport anonyme,
// clins d'œil, en-têtes de sécurité (lancés par unit.mjs)
import { chrono } from './chrono.mjs';
import { makeZip } from './zip.mjs';
import { SECRETS, secretFiles, bombs, protoZip, traversal, rawZip, XSS } from './fixtures-523.mjs';
export async function run({ E, Y, Sc, Tt, vm, ok, eq, assert, readFileSync, here }) {
  const src = f => readFileSync(new URL(f, here), 'utf8');
  const file = ({ name, buf }) => new File([buf], name);
  const caught = async p => { try { await p; return null; } catch (e) { return e; } };
  const guard = async (f, plat) => { const z = { file: file(f), name: f.name, size: f.buf.length, plat }; z.entries = await E.readZipIndex(z.file); await E.guardArchive(z, e => /\.json$/.test(e.name)); return z; };

  /* ---------- Bombes ZIP, chemins, pollution ---------- */
  const B = bombs(), eb = {};
  for (const [k, f] of Object.entries(B)) eb[k] = await caught(guard(f));
  ok('bombe ZIP : annoncée, menteuse (1,2 Ko annoncé, 120 Mo réels) ou à fichiers superposés, toujours refusée', () => {
    for (const k of Object.keys(B)) { assert.ok(eb[k], k); eq([k, eb[k].guard], [k, 'bombe']); assert.match(eb[k].message, /[Rr]ien n'a été écrit\.$/); }
    assert.ok(B.menteuse.buf.length < 150000);
  });
  // Grosse archive réelle : très répétitive, mais dans les plafonds
  const big = JSON.stringify({ likes_media_likes: Array.from({ length: 90000 }, (_, i) => ({ title: '', string_list_data: [{ href: 'https://www.instagram.com/p/AAAA' + i + '/', value: '👍', timestamp: 1600000000 + i * 60 }] })) }, null, 2);
  const eBig = await caught(guard({ name: 'gros.zip', buf: makeZip([['likes/liked_posts.json', big], ['media/a.mp4', Buffer.alloc(3e6, 7)]]) }));
  ok('vraie grosse archive (fichier de likes de 15 Mo, médias très compressibles) : acceptée', () => { assert.ok(big.length > 13e6); eq(eBig, null); });
  const e1 = await caught(guard(protoZip(false))), e2 = await caught(guard(protoZip(true)));
  const talk = await caught(guard({ name: 'a.zip', buf: makeZip([['m.json', JSON.stringify({ messages: [{ content: 'la clé "__proto__": {"a":1} en JS, et {"constructor":{"prototype":1}}' }, { content: '__proto__' }], constructor: [1] })]]) }));
  ok('pollution de prototype : clé piégée refusée (même écrite en « \\u005f ») ; un message qui en parle, ou un pseudo « constructor », passe', () => {
    for (const e of [e1, e2]) { assert.ok(e); eq(e.guard, 'proto'); }
    eq(talk, null);
    for (const [t, r] of [['{"__proto__":1}', true], ['{"constructor" : { "prototype" : {"a":1}}}', true], ['{"constructor":{"n":1}}', false], ['{"a":"__proto__"}', false], ['{"a":"\\"__proto__\\":1"}', false], ['["__proto__"]', false]]) eq([t, E.hasProtoKey(t)], [t, r]);
  });
  const tr = await E.readZipIndex(file(traversal()));
  ok('chemins : « ../ », racine, lecteur et caractères de contrôle écartés du sommaire, le reste lu', () => {
    eq([tr.length, tr.odd], [2, 4]); assert.ok(tr.every(e => e.name.startsWith('instagram-')));
    for (const p of ['../a', 'a/../b', '/a', 'C:/a', '\\\\x\\a', 'a\u0000b', '']) assert.ok(E.unsafePath(p), p);
    for (const p of ['a/b.json', 'a/..b/c.json', 'photo...jpg', 'Vidéos de été (1).csv']) assert.ok(!E.unsafePath(p), p);
  });
  const vol = Buffer.from(makeZip([['a.json', '[]']])); vol.writeUInt16LE(2, vol.length - 18);
  const eVol = await caught(E.readZipIndex(file({ name: 'x.zip', buf: vol }))), bad = Buffer.from(makeZip([['a.json', '[]']])); bad.writeUInt16LE(60000, bad.length - 22 - 6 - 46 + 30);
  const eBad = await caught(E.readZipIndex(file({ name: 'x.zip', buf: bad })));
  ok('sommaire abîmé ou archive en volumes : expliqué en français, sans erreur technique', () => { assert.match(eVol.message, /volumes/); assert.ok(!eBad || !/bounds|Offset/i.test(eBad.message)); });

  ok('pseudos « constructor » et « __proto__ » : de simples clés, rien n\'est ajouté aux objets de la page', () => {
    const d = E.dict(); d.__proto__ = 1; d.constructor = 2; eq([Object.keys(d), {}.pollue === undefined], [['__proto__', 'constructor'], true]);
    const M = [1, 2, 3].map(i => ({ a: 'sc', c: i < 3 ? 'constructor' : '__proto__', tm: 1764000000000 + i * 1e6, h: 'h' + i, f: i < 3 ? 'constructor' : '__proto__', me: 0, t: 'T', x: 'salut' }));
    const A = Sc.buildAgg(M, [], [], { me: 'moi', alias: { vieux: 'constructor' }, friends: [{ date: '2026-01-01', F: [['constructor', 'Con', 1, '', 0]], lists: {} }] });
    eq([A.P.constructor.mR, A.P.constructor.old, Object.keys(A.convs).sort(), A.convs.constructor[1]], [2, ['vieux'], ['__proto__', 'constructor'], 'Con']);
    eq(Sc.readProfile({ Engagement: [{ Event: 'constructor', Occurrences: 2 }] }).eng, [['constructor', 2]]);
    assert.equal(E.folderOf('constructor/x.json').title, 'constructor'); assert.equal(Sc.classify('json/constructor.json'), null);
    assert.equal(({}).like, undefined); assert.equal(({}).n, undefined);
  });
  ok('structure anormalement imbriquée repérée sans déborder la pile', () => { let v = 1; for (let i = 0; i < 50000; i++) v = [v]; assert.ok(E.tooDeep(v, 200)); assert.ok(!E.tooDeep({ a: [{ b: { c: [1] } }] }, 200)); });

  /* ---------- Textes et dates piégés ---------- */
  ok('textes piégés (60 000 caractères) : chaque lecture reste sous 150 ms, là où la 5.2.2 figeait plus de 3 s', () => {
    const N = 60000, r = (c, t = '') => c.repeat(N / c.length) + t, slow = [];
    const run = (nm, f) => { const t0 = chrono(); f(); const dt = chrono() - t0; if (dt > 150) slow.push(nm + ' ' + Math.round(dt)); };
    for (const c of [' ', 'a', '\n', '- ', "a'", '·']) run('message ' + JSON.stringify(c), () => { E.cleanMsgText(r(c, 'x')); E.eachWord(r(c, 'x'), () => {}); E.normText(r(c, 'x')); });
    for (const c of ['a', 'a.', 'a@', '@']) run('libellé ' + c, () => E.scrubText(r(c), null, 'label'));
    for (const c of [' ', 'a', '-', ' - ', '_ ']) run('titre ' + c, () => { Y.cleanArtist(r(c, 'x')); Y.keyOf(r(c, 'x')); Y.playlistName(r(c, 'x')); });
    run('lieu', () => Sc.latLon(r('1', ','))); run('discussion', () => Tt.convName && Tt.convName(r(' ', 'x')));
    eq(slow, []);
  });
  ok('mêmes résultats qu\'avant sur les vrais textes : marque « modifié », artistes, playlists, lieux', () => {
    eq(['salut (edited)', 'salut  · Modifié ', 'ok - edited', '(modifié)', 'un article edited', 'rien  '].map(E.cleanMsgText), ['salut', 'salut', 'ok', '', 'un article edited', 'rien  ']);
    eq([Y.cleanArtist('Damso - Topic'), Y.keyOf('DamsoVEVO'), Y.keyOf('VEVO'), Y.keyOf('AVEVO'), Y.playlistName('Vidéos de Road trip').name, Y.playlistName('Road trip-videos').name], ['Damso', 'damso', 'vevo', 'avevo', 'Road trip', 'Road trip']);
    eq([Sc.latLon('Latitude, Longitude: 48.8566, 2.3522'), Sc.latLon('0.0, 0.0'), Sc.latLon('-33.9,151.2'), Sc.latLon('1234.5, 6')], [[48.8566, 2.3522], null, [-33.9, 151.2], null]);
  });
  ok('dates impossibles (an 33 658, an 275 760) : élément gardé sans date, jamais des milliers d\'années à tracer', () => {
    eq([E.tsOf({ timestamp: 1e12 }), E.tsOf({ timestamp: 9e18 }), E.tsOf({ timestamp: 1764000000 }), E.tsOf({ timestamp_ms: 1764000000123 })], [0, 0, 1764000000, 1764000000]);
    eq([Sc.snapTime('9999-01-01 00:00:00 UTC'), Tt.ttTime('9999-01-01 00:00:00'), Sc.numTime(9e13), Y.watchEntry({ header: 'YouTube', title: 'Vous avez regardé x', time: '+275000-01-01T00:00:00Z' })], [0, 0, 0, null]);
  });

  /* ---------- Parties manquantes ---------- */
  ok('parties : numéros reconnus chez les quatre plateformes, jamais une date ni un horodatage', () => {
    const p = n => { const q = E.partOf(n); return q && (q.alt || q).n; };
    eq(['part1.zip', 'instagram-x-2026-12-19-abc-part-2.zip', 'x_part_3_of_5.zip', 'takeout-20261220T101010Z-002.zip', 'takeout-20261220T101010Z-3-001.zip', 'mydata~1712345678901.zip', 'mydata~1712345678901-2.zip', 'takeout-003.zip', 'takeout-20261220T101010Z-002 (1).zip', 'Partie 4.zip'].map(p), [1, 2, 3, 2, 3, 1, 2, 3, 2, 4]);
    eq(['instagram-rob.tbn-2026-12-19.zip', 'TikTok_Data_1734567890.zip', 'user_data_tiktok.json', 'instagram-x-2026-12-01-abc123.zip', 'watch-history.json', 'depart 3.zip', 'photos-2024.zip'].map(E.partOf), [null, null, null, null, null, null, null]);
  });
  ok('parties manquantes : 1 et 3 sans la 2, première absente, total écrit dans le nom ; rien si tout est là ou déjà importé', () => {
    const m = (a, k) => E.missingParts(a, k).map(g => g.missing);
    const T = n => `takeout-20261220T101010Z-${n}.zip`;
    eq([m(['part1.zip', 'part3.zip']), m([T('001'), T('003')]), m([T('002')]), m(['a_part_1_of_3.zip']), m([T('1-001'), T('3-001')]), m([T('1-001'), T('1-003')])], [[[2]], [[2]], [[1]], [[2, 3]], [[2]], [[2]]]);
    eq([m([T('001'), T('002')]), m([T('001')]), m([T('003')], [T('001'), T('002')]), m(['mydata~1712345678901-2.zip', 'mydata~1712345678901.zip']), m(['a.zip', 'b.json']), m([T('001'), 'takeout-20261221T101010Z-001.zip'])], [[], [], [], [], [], []]);
    eq(m([T('004')], [T('001')]), [[2, 3]]);
  });

  /* ---------- Sauvegarde ---------- */
  ok('élément de sauvegarde : clé invalide refusée, date impossible écartée, champ au mauvais type retiré', () => {
    const c = (s, v) => { const fix = { n: 0 }; const r = E.cleanRecord(s, v, fix); return [r === 0 || r === 1 ? r : JSON.parse(JSON.stringify(r)), fix.n]; };
    eq(c('msg', { a: 'x', c: 'c', ts: XSS, o: 0 }), [0, 0]); eq(c('msg', { a: 'x', c: 'c', ts: 9e15, o: 0 }), [1, 0]); eq(c('msg', null), [0, 0]); eq(c('kv', { k: 5 }), [0, 0]);
    eq(c('msg', { a: 'x', c: 'c', ts: 5, o: 0, x: { a: 1 }, k: 'texte', autre: 3 }), [{ a: 'x', c: 'c', ts: 5, o: 0, k: 'texte', autre: 3 }, 1]);
    eq(c('tags', { k: 'a|b', tag: XSS }), [1, 0]); eq(c('scmem', { a: 'sc', tm: 1764000000000, h: 'h', lat: XSS, lon: 2 }), [{ a: 'sc', tm: 1764000000000, h: 'h', lon: 2 }, 1]);
    eq(c('kv', { k: 'labels', v: { defs: [{ id: 'l1', name: 'Famille', c: 'x' }, { id: XSS, name: 'x' }], by: { bob: ['l1', 'l9'], constructor: ['l1'] }, next: 4 } })[0].v, { defs: [{ id: 'l1', name: 'Famille', c: 0 }], by: { bob: ['l1'], constructor: ['l1'] }, next: 4 });
  });
  const hd = async h => { const r = await caught(E.readHeader(file({ name: 'a', buf: Buffer.from('MIROIR-SAUVEGARDE\n' + (typeof h === 'string' ? h : JSON.stringify(h)) + '\nxx') }))); return r ? r.message : 'ok'; };
  const H = await Promise.all([{ v: 1 }, { v: 2 }, { v: 1, schema: 99 }, {}, '{"v":1', '[1]', { v: 1, enc: true, salt: 'a' }, '{"v":1,"__proto__":{"a":1}}'].map(hd));
  const gb = Buffer.from('MIROIR-SAUVEGARDE\n{"v":1,"app":"miroir","date":"2026-12-22T10:00:00.000Z","records":3,"enc":false}\nxx'), good = await E.readHeader(file({ name: 'a', buf: gb }));
  ok('en-tête de sauvegarde : version explicite exigée, version future ou en-tête abîmé expliqués ; ceux d\'avant la 5.2.3 lus', () => {
    eq(H[0], 'ok'); assert.match(H[1], /plus récente/); assert.match(H[2], /plus récente/); assert.match(H[3], /version absent/); for (const i of [4, 5]) assert.match(H[i], /en-tête/); assert.match(H[6], /chiffrement/); assert.match(H[7], /piégé/);
    eq([good.head.v, good.head.records, good.head.appv, good.offset], [1, 3, null, gb.length - 2]);
    assert.match(src('engine.js'), /const head = \{ v: BACKUP_V, app: 'miroir', appv: VERSION, schema: SCHEMA/); eq(E.BACKUP_V, 1);
  });

  /* ---------- Rapport de structure anonyme ---------- */
  const files = secretFiles(), one = [];
  for (const f of files) one.push(await E.structureReport([file(f)]));
  const all = await E.structureReport(files.map(file)), R = one.map(t => JSON.parse(t).fichiers[0]);
  ok('rapport anonyme : aucun des 29 secrets semés (pseudos, noms, messages, liens, e-mail, IP, téléphone, dates, dossiers, clés), même en morceau', () => {
    for (const t of [...one, all]) { const low = t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); for (const s of SECRETS) { assert.ok(!low.includes(s.toLowerCase()), s); for (const w of s.toLowerCase().split(/[^a-z0-9]+/).filter(x => x.length > 4 && x !== 'proton' && x !== 'story')) assert.ok(!low.includes(w), s + ' → ' + w); } assert.ok(!/\d{5,}|https?:|@|\b20[12]\d\b/.test(t.replace(/"miroir": "[^"]+"/, ''))); }
  });
  ok('rapport anonyme : vocabulaire fermé, relu mot à mot ; un mot étranger est masqué, où qu\'il soit', () => {
    for (const t of one) assert.ok(E.structAudit(JSON.parse(t)));
    for (const x of ['raclette', { zorglub: 1 }, ['liste de 3', { title: 'Azertine' }], '2025-11-24']) { assert.ok(!E.structAudit({ rapport: x })); const c = E.structClean({ rapport: x }); assert.ok(E.structAudit(c) && !/raclette|zorglub|azertine|2025/i.test(JSON.stringify(c))); }
    // Aucun mot du rapport lui-même n'est masqué par erreur
    for (const t of one) assert.ok(!/: "‹masqué›"/.test(t.replace(/\[\s*"‹masqué›",/g, '[')), t);
    eq(['alice_m', 'Chat History with alice_m:', 'Chat History with music:', 'marie', 'secretkey', '1764001234', '2025-11-24', 'Robin Tabanon', '__proto__', ''].map(k => E.structKey(k)), new Array(10).fill(null));
    eq(['string_list_data', 'Conversation Title', 'ID de la vidéo', 'new_followers_list', 'videoCommentCount'].map(k => E.structKey(k)), ['string_list_data', 'Conversation Title', 'ID de la vidéo', 'new_followers_list', null].map((v, i) => (i === 4 ? E.structKey('videoCommentCount') : v)));
    eq([E.structPath('your_instagram_activity/messages/inbox/marie_12345/message_1.json'), E.structPath('Takeout/YouTube et YouTube Music/playlists/Music.csv'), E.structPath('instagram-rob-2025-11-24/connections/followers_1.json')], ['your_instagram_activity/messages/inbox/‹dossier›/message_1.json', 'Takeout/YouTube et YouTube Music/playlists/‹fichier›.csv', '‹dossier›/connections/followers_1.json']);
  });
  ok('rapport anonyme : assez parlant pour réparer (chemins, clés connues, types, formats de date, tailles, endroit de l\'erreur)', () => {
    const t = one[0], sc = R[1].contenu.find(x => /chat_history/.test(x.chemin)).structure, k = Object.keys(sc);
    assert.match(t, /messages\/inbox\/‹dossier›\/message_1\.json/); assert.match(t, /"copies": "2, 2 lues"/); assert.match(t, /"timestamp_ms": "nombre \(date en ms\)"/); assert.match(t, /"liste de \d+"/);
    eq(k, ['‹masqué› × 3']); assert.match(one[1], /texte \(date AAAA-MM-JJ hh:mm:ss UTC\)/); assert.match(one[2], /"SearchTerm": "texte"/); assert.match(one[3], /texte \(date AAAA-MM-JJThh:mm:ss\.ms UTC\)/);
    eq(R.map(r => r['plateforme reconnue']), ['instagram', 'snapchat', 'tiktok', 'youtube', 'aucune']); assert.match(R[4].contenu[0].erreur, /^JSON invalide près du caractère \d+ : virgule ou fin attendue$/);
    eq(R.map(r => r.nom), ['instagram-‹masqué›.zip', 'mydata~‹date›-n.zip', '‹fichier›.json', 'takeout-‹date›-n.zip', '‹fichier›.json']);
  });
  // Découpage au hasard : le même rapport, quel que soit le morcellement du flux
  const J = JSON.stringify({ a: [1, 'x', null, true, { 'Conversation Title': 'é"\\\u2028' }], messages: [[], [1.5e3]], b: {} });
  const rp = async parts => E.structureReport([{ name: 'a.json', size: J.length, slice: (a, b) => new Blob([Buffer.from(J)]).slice(a, b), stream: () => new ReadableStream({ start(c) { const B2 = Buffer.from(J); let i = 0; for (const n of parts) { c.enqueue(new Uint8Array(B2.subarray(i, i + n))); i += n; } if (i < B2.length) c.enqueue(new Uint8Array(B2.subarray(i))); c.close(); } }) }]);
  const ref = await rp([]), cuts = []; for (let i = 0; i < 25; i++) cuts.push(await rp(Array.from({ length: 40 }, () => 1 + Math.floor(Math.random() * 4))));
  ok('rapport anonyme : même résultat quel que soit le découpage du fichier', () => { assert.ok(!/erreur/.test(ref), ref); for (const c of cuts) eq(c, ref); });

  /* ---------- Clins d'œil ---------- */
  const eggs = new vm.Script(src('eggs.js') + '\nmiroirEggs').runInNewContext({ console: { log() {} } })();
  ok('recherche : chaque tentative a sa réplique, selon son type', () => {
    const T = { '<script>alert(1)</script>': 'xss', '<img src=x onerror=alert(1)>': 'xss', 'onerror=': 'xss', 'javascript:alert(1)': 'xss', 'javascript:': 'xss', 'DROP TABLE users': 'sql', "' OR 1=1": 'sql', "' or '1'='1": 'sql', "x' UNION SELECT *": 'sql', '../../': 'chemin', '../../etc/passwd': 'chemin', '..\\..\\': 'chemin', '__proto__': 'proto', 'constructor.prototype': 'proto', '${jndi:ldap://x}': 'jndi', 'rm -rf /': 'rm' };
    for (const [q, k] of Object.entries(T)) { eq([q, eggs.attack(q)], [q, k]); const r = eggs.reply(q); eq(r.kind, 'attaque'); assert.ok(r.line.length > 20 && !/[<>]/.test(r.line)); }
    assert.notEqual(eggs.reply('<script>').line, eggs.reply("' OR 1=1").line);
  });
  ok('recherche : aucune réplique sur une recherche banale', () => {
    for (const q of ['', 'salut', 'script', 'le script du film', 'JavaScript', 'JavaScript: The Good Parts', 'javascript débutant', 'drop', 'table basse', 'drop the beat', 'union', 'sélection', "l'or 1", "aujourd'hui or not", '1=1', "c'est 50/50", '../', '...', 'a../b', 'proto', 'prototype', 'constructor', 'constructeur', 'on = off', 'on arrive', 'onglet', 'one', 'error', '<3', '< 3 >', 'mode', 'avion', 'mode avion Tokyo', 'miroir', 'rm', 'etc', 'image', 'select', "d'accord", "l'an 2000", 'and', 'a@b.fr', 'load', 'onload', 'focus']) eq([q, eggs.reply(q)], [q, null]);
    eq([eggs.reply('Mode avion').id, eggs.reply('miroir, mon beau miroir').id, eggs.reply('mode avion').kind], ['avion', 'miroir', 'mot']);
    const t0 = chrono(); for (const c of ['<', "' ", 'on', 'a', '../', '$ {']) eggs.reply(c.repeat(50000)); assert.ok(chrono() - t0 < 100);
  });
  ok('sept touches rapprochées au même endroit, pas six ; remarques de fichier piégé', () => {
    const t = eggs.taps(7, 1200); eq(Array.from({ length: 8 }, () => t('v')), [false, false, false, false, false, false, true, false]);
    const u = eggs.taps(7, 1200); eq([1, 2, 3, 4, 5, 6].map(() => u('a')).concat(u('b'), u('a')).some(Boolean), false);
    assert.ok(eggs.trap('bombe') && eggs.trap('proto')); eq([eggs.trap('constructor'), eggs.trap(undefined)], ['', '']);
  });

  /* ---------- Règles de sécurité ---------- */
  ok('CSP stricte, identique dans index.html et _headers, à frame-ancestors et form-action près ; site/ garde la sienne', () => {
    const csp = src('index.html').match(/Content-Security-Policy" content="([^"]+)"/)[1], hd2 = src('_headers'), L = hd2.split('\n');
    for (const r of ["default-src 'none'", "script-src 'self'", "script-src-attr 'none'", "connect-src 'none'", "object-src 'none'", "frame-src 'none'", "base-uri 'none'", "form-action 'none'"]) assert.ok(csp.includes(r), r);
    assert.ok(!/unsafe-|https?:|\*/.test(csp));
    assert.ok(L.includes(`  Content-Security-Policy: ${csp.replace("form-action 'none'", "form-action 'self'")}; frame-ancestors 'none'`)); // 5.7 : l'adresse du partage d'Android ; les deux règles s'ajoutent, la plus stricte l'emporte
    assert.ok(L.every(l => l.length < 2000));
    assert.ok(hd2.includes("/sw.js\n  Cache-Control: no-cache\n  ! Content-Security-Policy\n  Content-Security-Policy: default-src 'none'; connect-src 'self'; frame-ancestors 'none'\n")); // sinon le script hors ligne ne pourrait pas s'installer
    const sc = src('site/index.html').match(/Content-Security-Policy" content="([^"]+)"/)[1];
    assert.ok(hd2.indexOf('/site/*') > hd2.indexOf('/*\n') && hd2.includes(`/site/*\n  ! Content-Security-Policy\n  Content-Security-Policy: ${sc}; frame-ancestors 'none'`));
  });
  ok('liens vers l\'extérieur : chacun ouvre un onglet sans accès à Miroir (noopener noreferrer)', () => {
    let k = 0;
    for (const f of ['app.js', 'ig-app.js', 'kit.js', 'geste.js', 'yt-app.js', 'snap-app.js', 'tt-app.js', 'fb-app.js', 'ms-app.js', 'wa-app.js', 'nf-app.js', 'index.html', 'site/index.html']) for (const m of src(f).matchAll(/<a\b[^>]*target="_blank"[^>]*>/g)) { k++; assert.match(m[0], f.startsWith('site/') ? /rel="noopener/ : /rel="noopener noreferrer"/, f + ' ' + m[0].slice(0, 80)); }
    assert.ok(k >= 6);
  });
}
