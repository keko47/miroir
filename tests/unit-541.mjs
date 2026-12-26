// Tests unitaires de la 5.4.1 : registre des 42 secrets, chacun de ses déclencheurs, et la chasse (lancés par unit.mjs)
import { chrono } from './chrono.mjs';
export async function run({ E, vm, ok, eq, assert, readFileSync, here }) {
  const src = f => readFileSync(new URL(f, here), 'utf8');
  let clock = 1e12;
  const fresh = () => new vm.Script(src('eggs.js') + '\nmiroirEggs').runInNewContext({ console: { log() {} }, Date: { now: () => clock }, Intl })();
  const G = fresh(), ME = ['robin_test', 'Robin Été', null, ''], id = q => { const r = G.reply(q, ME); return r && r.id; };
  const mem = (init = {}) => { const m = { ...init }; return { m, getItem: k => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); }, removeItem: k => { delete m[k]; } }; };

  ok('registre : 42 secrets distincts, rangés dans des familles connues, chacun avec un nom court, une description et un indice', () => {
    eq([G.LIST.length, new Set(G.LIST.map(x => x.id)).size, new Set(G.LIST.map(x => x.name)).size, new Set(G.LIST.map(x => x.hint)).size], [42, 42, 42, 42]);
    const cats = G.CATS.map(c => c[0]); assert.ok(G.LIST.every(x => cats.includes(x.cat))); assert.ok(cats.every(c => G.LIST.some(x => x.cat === c)));
    for (const x of G.LIST) { assert.ok(x.name.length >= 4 && x.name.length <= 26, x.name); assert.ok(x.desc.length > 8 && x.desc.length < 95 && x.hint.length > 12 && x.hint.length < 125, x.id); assert.ok(!/[<>]/.test(x.name + x.desc + x.hint)); }
    eq([G.LIST[41].id, G.LIST.filter(x => x.since).length], ['final', 12]);
  });
  ok('indices : aucun ne donne la solution (ni le mot à taper, ni le nom du secret)', () => {
    const KEY = { 42: /42|quarante-deux/i, 404: /404/, 1970: /1970/, ping: /ping|pong/i, espion: /espion|zuckerberg/i, avion: /avion/i, miroir: /miroir/i, palindrome: /palindrome|kayak/i, rond: /1\s?024|1\s?337/, tars: /tars/i, narcisse: /ton (?:propre )?nom/i,
      tonneau: /barrel|tonneau/i, riorim: /riorim|version/i, konami: /konami/i, wizz: /wizz/i, admin: /admin|root/i, sudo: /sudo/i, vim: /vim|:q/i, xss: /script|</i, sql: /sql|drop/i, proto: /proto/i, jndi: /jndi|log4/i, chemin: /\.\./, rm: /\brm\b/, delorean: /88|delorean/i, vendredi13: /vendredi|13|treize/i, avril: /avril|poisson/i };
    for (const x of G.LIST) if (KEY[x.id]) assert.ok(!KEY[x.id].test(x.hint), `${x.id} : ${x.hint}`);
  });
  ok('recherche : les 27 secrets qui se tapent, un par un ; les mots ordinaires qui leur ressemblent ne donnent rien', () => {
    const T = { 42: '42', 404: '404', 1970: '1970', ping: 'ping', espion: 'zuckerberg', avion: 'mode avion', miroir: 'miroir, mon beau miroir', palindrome: 'ressasser', rond: '1024', tars: 'TARS', narcisse: '@Robin_Test', tonneau: 'do a barrel roll', riorim: 'riorim', konami: 'konami', wizz: 'wizz !', admin: 'root', sudo: 'sudo ls', vim: ':wq',
      xss: '<script>', sql: "' or 1=1", proto: '__proto__', jndi: '${jndi:ldap', chemin: '../../', rm: 'rm -rf /', vendredi13: 'Vendredi 13', avril: 'poisson d’avril', delorean: '88 miles à l\'heure' };
    for (const [k, q] of Object.entries(T)) eq([q, id(q)], [q, k]);
    eq([id('robin ete'), id('1 337'), id(':q!'), id('delorean'), id('88mph')], ['narcisse', 'rond', 'vim', 'delorean', 'delorean']);
    for (const q of ['tarsier', 'guitars', 'vim', 'q', ':)', ':p', 'exit', 'quit', 'wizard', 'wizz air', 'vendredi', 'vendredi 12', 'le vendredi 13 mars', 'poisson', 'avril', 'poisson avril', '88', '88 minutes', '1025', '10241', '2024', 'robin', 'robin_test2', 'moi', 'a', '1.024']) eq([q, id(q)], [q, null]);
    eq([G.reply('Robin Été', []), G.reply('robin', undefined), G.reply('', ME)], [null, null, null]); // sans tes noms, rien ; un champ vide non plus
    const t0 = chrono(); for (const c of ['88 miles ', 'poisson ', 'wizz', ':q', '1 ', 'vendredi ', ' ']) G.reply(c.repeat(30000), ME); assert.ok(chrono() - t0 < 150);
  });
  ok('manège : le tour complet puis relâché dehors, par les deux colonnes s\'il y en a deux ; une hésitation, même longue, ne suffit pas', () => {
    const r = (s, k) => G.ride([...s].map(Number), k);
    eq([r('010', 2), r('0101010', 2), r('01210', 3), r('0121012', 3), r('0', 1), r('', 8)], [false, true, false, true, false, false]); // en liste
    eq([r('02467531', 8), r('13576420', 8), r('0246420', 8), r('0461', 8), r('023', 8), r('024675', 8), r('6420135', 8), r('64201357', 8)], [true, true, false, true, false, false, false, true]); // en grille : descendre par une colonne, remonter par l'autre
    eq([r('024875310', 9), r('02480', 9), r('0231', 4), r('02310', 4), r('01', 4)], [true, false, false, true, false]);
    const geste = vm.runInNewContext(src('geste.js') + '\nmiroirGeste;', { Math }); for (let k = 2; k < 13; k++) assert.equal(src('eggs.js').includes('n > 3 ? 2 : 1'), geste.cols(k) === (k > 3 ? 2 : 1), 'eggs.js et geste.js ne comptent pas les mêmes colonnes');
  });
  ok('coup de chiffon : cinq demi-tours francs en trois secondes ; ni un tremblement, ni un simple glissement', () => {
    const go = (xs, dt) => { const k = fresh().rub(5, 14, 3000); k.start(0); return xs.map(x => { clock += dt; return k.move(x); }).some(Boolean); };
    eq([go([30, 0, 30, 0, 30, 0], 200), go([30, 0, 30, 0, 30], 200), go([30, 0, 30, 0, 30, 0], 900), go([5, 0, 5, 0, 5, 0, 5, 0, 5, 0], 50), go([10, 20, 30, 40, 50, 60, 70, 80], 50), go([10, 20, 30, 20, 8, 22, 30, 12, 0, 16, 30, 10, 0], 60)], [true, false, false, false, false, true]);
  });
  ok('ascenseur : trois allers-retours sur la même page en quinze secondes ; changer d\'onglet ou prendre son temps remet à zéro', () => {
    const go = (L, dt, pages) => { const k = fresh().lift(); return L.map((at, i) => { clock += dt; return k(at, pages ? pages[i] : 'p'); }).some(Boolean); }, T = ['bas', 'haut', 'bas', 'haut', 'bas', 'haut'];
    eq([go(T, 2000), go(T, 3100), go(T.slice(0, 5), 500), go(['bas', 'bas', '', 'bas', 'haut'], 100), go(T, 500, ['a', 'b', 'a', 'b', 'a', 'b']), go(['bas', '', 'haut', '', 'bas', 'haut', 'bas', 'haut'], 900)], [true, false, false, false, false, true]);
  });
  ok('thème : repeindre le terminal vert ne compte ni pour l\'ampoule ni pour le flashbang', () => {
    clock += 9e5; const H = fresh(); eq([H.theme('dark', 'light', 'light', 14, true).id, H.theme('light', 'light', 'light', 14, true)], ['peinture', null]);
    eq(H.theme('dark', 'light', 'light', 2, false).id, 'flashbang'); const b = []; for (let i = 0; i < 4; i++) { clock += 300; const r = H.theme(i % 2 ? 'dark' : 'light', i % 2 ? 'light' : 'dark', 'dark', 14); b.push(r && r.id); } eq(b, [null, null, null, 'ampoule']);
  });
  ok('chasse : chaque secret compte une fois ; le quarante et unième amène le dernier, qui ne vient jamais autrement', () => {
    const st = mem(), H = G.hunt(st), ids = G.LIST.map(x => x.id).filter(x => x !== 'final');
    eq([H.state().n, H.found('final'), H.found('constructor'), H.found(undefined)], [0, [], [], []]); assert.ok(!('miroir-secrets' in st.m), 'rien d\'écrit avant la première trouvaille');
    ids.forEach((x, i) => { const r = H.found(x); eq([x, r.map(z => [z.secret.id, z.n])], [x, i < 40 ? [[x, i + 1]] : [[x, 41], ['final', 42]]]); eq(H.found(x), []); eq(H.state().done, i === 40); });
    const T = H.state(); eq([T.n, T.total, T.done, T.last.id, T.cats.map(c => c.n === c.items.length)], [42, 42, true, 'final', [true, true, true, true, true, true]]);
    eq(H.list().length, 41); H.reset(); eq([H.state().n, 'miroir-secrets' in st.m, H.found('42').length], [0, false, 1]);
  });
  ok('chasse : relue d\'une fois sur l\'autre, réunie depuis une sauvegarde ; un stockage abîmé, trafiqué ou refusé ne casse rien', () => {
    const st = mem(), H = G.hunt(st); H.found('ping'); eq(H.hint('sudo'), G.LIST.find(x => x.id === 'sudo').hint); H.hint('final');
    const H2 = G.hunt(st), s2 = H2.state(); eq([s2.n, s2.cats[2].items.find(x => x.id === 'sudo').hinted, s2.cats[5].items.at(-1).hinted, s2.cats[2].items.find(x => x.id === 'sudo').found], [1, true, true, false]);
    eq([H2.merge(['ping', '42', 'final', 'inconnu', 7, null]), H2.state().n, H2.state().done, H2.merge(null), H2.merge('42')], [1, 2, false, 0, 0]);
    H2.found('404'); eq(H.found('ping'), []); eq(H.state().n, 3); // l'autre onglet a avancé
    for (const v of ['', 'null', '[]', '{"f":3}', '{"f":["final"]}', '{', '{"f":["__proto__","constructor"],"h":{}}', '"x"']) { const K = G.hunt(mem({ 'miroir-secrets': v })); eq([v, K.state().n, K.state().done, K.found('42').length], [v, 0, false, 1]); }
    const no = () => { throw new Error('refusé'); }; for (const bad of [null, { getItem: no, setItem: no, removeItem: no }]) { const K = G.hunt(bad); eq([K.found('42').length, K.found('42').length, K.state().n], [1, 0, 1]); K.reset(); eq(K.state().n, 0); }
  });
  ok('images à partager : mêmes couleurs que le thème sombre de style.css ; aucune police, image ni adresse extérieure', () => {
    const css = src('style.css').split(':root[data-theme="light"]')[0], js = src('cards.js'), reg = src('plateformes.js'), v = k => css.match(new RegExp('--' + k + ': (#[0-9a-f]{3,6})'))[1];
    for (const p of ['instagram', 'youtube', 'snapchat', 'tiktok', 'facebook', 'messenger', 'whatsapp', 'netflix']) assert.ok(reg.includes(`id: '${p}'`) && reg.split(`id: '${p}'`)[1].split('icon:')[0].includes(`tone: ['${v('p-' + p)}', '${v('t-' + p)}']`), p);
    for (const [k, c] of [['INK', 'ink'], ['INK2', 'ink2'], ['INK3', 'ink3'], ['S1', 's1'], ['S3', 's3'], ['LINE', 'line']]) assert.ok(js.includes(`${k} = '${v(c)}'`), k + ' ' + v(c));
    assert.ok(!/@font-face|https?:|new Image|\.src = '/.test(js));
  });
  ok('chaque secret a un déclencheur dans la page (secrets.js, kit.js, geste.js) ou dans la recherche', () => {
    const page = src('secrets.js'), typed = new Set(['42', '404', '1970', 'ping', 'espion', 'avion', 'miroir', 'palindrome', 'tars', 'narcisse', 'tonneau', 'wizz', 'admin', 'sudo', 'vim', 'xss', 'sql', 'proto', 'jndi', 'chemin', 'rm']);
    for (const x of G.LIST) if (!typed.has(x.id) && !['final', 'rond', 'insomnie', 'vendredi13', 'ampoule', 'flashbang', 'peinture'].includes(x.id)) assert.ok(page.includes(`found('${x.id}'`), x.id);
    assert.ok(/found\(r\.id/.test(page) && /found\(m\.id/.test(page)); assert.ok(src('kit.js').includes('U.tour()') && src('geste.js').includes('o.out(path, k)'));
    assert.ok(!/indexedDB|kvSet|kvGet|innerHTML = .*i\.value/.test(page)); assert.ok(!/\bfetch\s*\(|XMLHttpRequest|sendBeacon/.test(page + src('eggs.js')));
  });

  // Lecteurs en flux : le même texte, coupé en morceaux au hasard ; ce qui est lisible est remis, ce qui manque est dit
  const flow = (t, k) => new ReadableStream({ start(c) { const u = new TextEncoder().encode(t); for (let i = 0; i < u.length; i += k) c.enqueue(u.slice(i, i + k)); c.close(); } });
  const read = async (fn, t, k, ...o) => { const L = []; let err = ''; try { await fn(flow(t, k), async b => { L.push(...b); }, ...o); } catch (e) { err = e.message; } return { L, err }; };
  const CASES = { '': /^fichier vide$/, ' \n ': /^fichier vide$/, 'null': /^contenu inattendu$/, '42': /^contenu inattendu$/, '<!DOCTYPE html>': /^page web à la place des données$/ }, out = [];
  for (const k of [1, 3, 7, 4096]) {
    for (const [t, re] of Object.entries(CASES)) for (const fn of ['jsonItems', 'jsonGroups', 'jsonDeep']) { const r = await read(E[fn], t, k); out.push([`${fn} ${JSON.stringify(t)} ${k}`, !r.L.length && re.test(r.err), r.err]); }
    const a = await read(E.jsonItems, '[{"a":1},{"a":NaN},{"a":3}]', k), b = await read(E.jsonItems, '[{"a":1},{"a":2},{"a"', k), c = await read(E.jsonItems, '[{"a":1},{"a":2}]', k), z = await read(E.jsonItems, '[]', k);
    out.push(['élément abîmé', JSON.stringify(a.L) === '[{"a":1},{"a":3}]' && a.err === 'lu en partie (un élément abîmé ignoré)', a.err], ['liste coupée', b.L.length === 2 && b.err === 'lu en partie (fichier incomplet, la fin manque)', b.err], ['liste saine', c.L.length === 2 && !c.err, c.err], ['liste vide', !z.err, z.err]);
    const g = await read(E.jsonGroups, '{"x":[{"a":1},{"a":oups},{"a":3}],"y":[{"a":4}]}', k), h = await read(E.jsonGroups, '{"x":[{"a":1}],"y":[{"a":', k), i = await read(E.jsonGroups, "{'x':[{'a':1}]}", k), j = await read(E.jsonGroups, '{"x":[],"y":null}', k);
    out.push(['groupes, élément abîmé', g.L.map(r => r[0]).join('') === 'xxy' && /un élément abîmé/.test(g.err), g.err], ['groupes coupés', h.L.length === 1 && /la fin manque/.test(h.err), h.err], ['groupes, mauvais guillemets', /mal formé|abîmé/.test(i.err), i.err], ['groupes sains', !j.err, j.err]);
    const d = await read(E.jsonDeep, '{"p":{"L":[{"a":1},{"a":-},{"a":3}]},"q":{"M":[{"b":2}]}}', k), e = await read(E.jsonDeep, '{"p":{"L":[{"a":1},{"a":2}', k), f = await read(E.jsonDeep, "{'p':{'L':[1]}}", k), m = await read(E.jsonDeep, '{"p":{"L":[]},"q":null}', k);
    out.push(['imbriqué, élément abîmé', d.L.length === 3 && d.err === 'lu en partie (un élément abîmé ignoré)', d.err], ['imbriqué coupé', e.L.length === 2 && /la fin manque/.test(e.err), e.err], ['imbriqué, mauvais guillemets', /texte mal formé/.test(f.err), f.err], ['imbriqué sain', !m.err, m.err]);
  }
  ok(`lecture en flux : ${out.length} cas (fichier vide, coupé, page web, élément abîmé, mauvais guillemets), quel que soit le découpage`, () => { for (const [n, good, err] of out) assert.ok(good, n + ' : ' + err); });
  ok('erreurs du navigateur : jamais montrées telles quelles', () => {
    for (const e of [new SyntaxError('Unexpected token'), new TypeError("Cannot read properties of null (reading 'x')"), new RangeError('Invalid array length'), Object.assign(new Error('x'), { name: 'NotReadableError' }), Object.assign(new Error('incorrect header check'), { code: 'Z_DATA_ERROR' })]) { const t = E.why(e); assert.ok(/^(?:JSON abîmé|contenu inattendu|fichier devenu inaccessible)/.test(t), t); }
    assert.equal(E.why(new Error('Message de Miroir.')), 'Message de Miroir.'); assert.equal(E.readErr(new TypeError('terminated')).message, 'données compressées abîmées');
  });
  ok('dates : une date dans l\'avenir vaut « sans date », sur les six plateformes ; un téléphone à l\'horloge en retard ne perd aucune vraie date', () => {
    const now = Date.now() / 1000, far = now + 30 * 86400; assert.equal(E.normTs(Math.floor(far)), 0); assert.ok(E.normTs(Math.floor(now)) > 0); assert.equal(E.normTs(-5), 0); assert.ok(E.lastTs() >= Date.UTC(2026, 11, 24) / 1000);
    const M = E.MODULES, iso = new Date(far * 1000).toISOString(); assert.equal(M.youtube.api.watchEntry({ time: iso, title: 'Vous avez regardé X', titleUrl: 'https://www.youtube.com/watch?v=abcdefghijk' }), null); assert.equal(M.tiktok.api.ttTime(iso.slice(0, 19).replace('T', ' ')), 0); assert.equal(M.facebook.api.tmOf({ timestamp: Math.floor(far) }), 0);
  });
  ok('un objet à la place d\'un texte ne devient jamais « [object Object] » ; deux copies d\'une liste d\'amis comptent une fois, deux homonymes restent deux', () => {
    eq([E.txt({}), E.txt([1]), E.txt(null), E.txt('a'), E.txt(5), E.nameExact({}), E.nameExact([['x']])], ['', '', '', 'a', '5', '', '']);
    const U = E.MODULES.facebook.api.union, L = [['Léa', 1], ['Léa', 1], ['Zoé', 2]]; eq(U(null, L), L); eq(U(L, L), L); eq(U(L, [['Léa', 1], ['Ali', 3]]), [...L, ['Ali', 3]]);
  });
  ok('identifiant démesuré dans une sauvegarde : cet élément est écarté, la sauvegarde reste valable ; une clé du mauvais type la refuse toujours', () => {
    const f = { n: 0 }; assert.equal(E.cleanRecord('ytc', { a: 'yt', id: 'x'.repeat(30000), x: 'a' }, f), 1); assert.equal(E.cleanRecord('ytc', { a: 'yt', id: 5 }, f), 0); assert.equal(typeof E.cleanRecord('ytc', { a: 'yt', id: 'x', x: 'a' }, f), 'object');
  });
  ok('archive mal nommée : le contenu décide, le nom confirme ou sert de dernier recours', () => {
    const at = (name, ...P) => E.platsOf({ name, entries: P.map(n => ({ name: n })) })[0], SN = ['json/chat_history.json', 'json/friends.json'], IG = 'connections/followers_and_following/followers_1.json';
    eq([at('instagram-moi.zip', ...SN), at('instagram-moi.zip', 'user_data_tiktok.json'), at('mydata~1797000000000.zip', IG), at('instagram-moi.zip', IG), at('instagram-moi-2.zip', 'media/posts/a.jpg')], ['snapchat', 'tiktok', 'instagram', 'instagram', 'instagram']);
  });
}
