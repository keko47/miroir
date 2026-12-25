// Tests unitaires de la 5.3.1 : thème clair (choix, jetons, contrastes calculés), clins d'œil sans faux positif, code de Miroir
// refusé comme archive (lancés par unit.mjs)
import { makeZip } from './zip.mjs';
import * as F from './fixtures-meta.mjs';
import { exportA } from './fixtures.mjs';
import { ytTakeout } from './fixtures-yt.mjs';
export async function run({ E, vm, ok, eq, assert, readFileSync, here }) {
  const src = f => readFileSync(new URL(f, here), 'utf8');

  /* ---------- Thème : theme.js seul, dans une fausse page ---------- */
  const themeIn = ({ stored, light = false, store = true, mm = true } = {}) => {
    const mem = new Map(stored === undefined ? [] : [['miroir-theme', stored]]), metas = {}, on = {}, cls = new Set(), mq = { matches: light, addEventListener: (_, f) => { mq.fire = f; } };
    const ls = { getItem: k => { if (!store) throw new Error('refusé'); return mem.has(k) ? mem.get(k) : null; }, setItem: (k, v) => { if (!store) throw new Error('refusé'); mem.set(k, String(v)); } };
    const root = { dataset: {}, classList: { contains: c => cls.has(c) } }, win = { addEventListener: (t, f) => { on[t] = f; } }, self = {};
    if (mm) win.matchMedia = () => mq;
    const document = { documentElement: root, querySelector: s => { const n = s.match(/name="([^"]+)"/)[1]; return { setAttribute: (_, v) => { metas[n] = v; } }; } };
    vm.runInNewContext(src('theme.js'), { document, window: win, self, localStorage: ls });
    return { T: self.miroirTheme, root, metas, mem, mq, on, cls };
  };
  ok('thème : sombre par défaut même si l\'appareil est en clair ; clair et automatique relus au démarrage ; valeur inconnue ignorée', () => {
    for (const [o, choix, vu] of [[{}, 'dark', 'dark'], [{ light: true }, 'dark', 'dark'], [{ stored: 'light' }, 'light', 'light'], [{ stored: 'auto' }, 'auto', 'dark'], [{ stored: 'auto', light: true }, 'auto', 'light'], [{ stored: '"><b>', light: true }, 'dark', 'dark'], [{ store: false, light: true }, 'dark', 'dark'], [{ stored: 'auto', mm: false }, 'auto', 'dark']]) {
      const { T, root, metas } = themeIn(o); eq([o, T.get(), root.dataset.theme, metas['theme-color'], metas['color-scheme']], [o, choix, vu, vu === 'light' ? '#f3f0f8' : '#000000', vu]);
    }
  });
  ok('thème : choix gardé, appliqué sur place, suivi de l\'appareil seulement en automatique, d\'un onglet à l\'autre, et sans stockage', () => {
    const a = themeIn(); let n = 0; a.T.onChange(() => n++);
    a.T.set('light'); eq([a.root.dataset.theme, a.mem.get('miroir-theme'), n], ['light', 'light', 1]);
    a.mq.matches = true; a.mq.fire(); eq([a.root.dataset.theme, n], ['light', 1]);
    a.T.set('auto'); a.mq.matches = false; a.mq.fire(); eq([a.root.dataset.theme, a.T.get()], ['dark', 'auto']);
    a.mem.set('miroir-theme', 'light'); a.on.storage({ key: 'miroir-theme' }); eq([a.T.get(), a.root.dataset.theme], ['light', 'light']);
    a.on.storage({ key: 'autre' }); a.cls.add('retro'); a.T.paint(); eq(a.metas['theme-color'], '#000000');
    const b = themeIn({ store: false }); b.T.set('light'); eq([b.T.get(), b.root.dataset.theme], ['light', 'light']);
  });
  const css = src('style.css');
  const block = sel => { const i = css.indexOf(sel + ' {'); assert.ok(i >= 0, sel); return Object.fromEntries([...css.slice(i, css.indexOf('\n}', i)).matchAll(/(--[\w-]+):\s*([^;]+);/g)].map(m => [m[1], m[2].trim()])); };
  const D = block(':root'), Li = block(':root[data-theme="light"]'), Re = block(':root.retro, :root[data-theme="light"].retro');
  const isCol = v => /^#|^rgba?\(|^\d+, \d+, \d+$/.test(v);
  ok('jetons : chaque couleur du thème sombre a sa version claire et sa version terminal ; chaque jeton utilisé existe', () => {
    const cols = Object.keys(D).filter(k => isCol(D[k])); assert.ok(cols.length >= 40, String(cols.length));
    eq(cols.filter(k => !Li[k]), []); eq(cols.filter(k => !Re[k]), []); eq(Object.keys({ ...Li, ...Re }).filter(k => !D[k]), []);
    const all = css + src('app.js') + src('kit.js') + src('index.html') + ['yt', 'snap', 'tt', 'fb', 'ms', 'wa', 'nf'].map(p => src(p + '-app.js')).join('');
    const dyn = new Set(['--app-h']), def = new Set([...css.slice(0, css.indexOf('@media (prefers-reduced-motion')).matchAll(/(--[\w-]+):/g)].map(m => m[1])); eq([...new Set([...all.matchAll(/var\((--[\w-]+)/g)].map(m => m[1]))].filter(k => !def.has(k) && !dyn.has(k)), []);
  });
  ok('aucune couleur en dur ne reste hors des jetons, sauf l\'image partagée, le QR code, les avatars et les étiquettes (qui ont leur version claire)', () => {
    const rules = css.slice(css.indexOf('@media (prefers-reduced-motion'), css.indexOf('5.3.1 : thème clair, ce')).split('\n').filter(l => /[:\s(,]#[0-9a-f]{3,8}\b|rgba?\(\d/i.test(l.replace(/#[a-z][\w-]*(?=[^{]*\{)/gi, '')));
    eq(rules.filter(l => !/^\.(?:h|lc)\d|^\.yearimg|^\.qrbox|mask-image/.test(l.trim())), []);
    for (let i = 0; i < 12; i++) assert.ok(css.includes(`:root[data-theme="light"] .h${i} {`), 'h' + i); for (let i = 0; i < 8; i++) assert.ok(css.includes(`:root[data-theme="light"] .lc${i} {`), 'lc' + i);
    const svg = ['app', 'yt-app', 'snap-app', 'tt-app', 'fb-app', 'ms-app', 'wa-app', 'nf-app'].flatMap(f => [...src(f + '.js').matchAll(/(?:fill|stroke|stop-color)="(#[^"]+)"/g)].map(m => m[1])); eq([...new Set(svg)], ['#6200ee']); // le violet de la marque, lisible sur les deux fonds
  });
  const lum = h => { h = h.slice(1); if (h.length === 3) h = [...h].map(c => c + c).join(''); const [r, g, b] = [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(v => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const cr = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  const PL = ['instagram', 'youtube', 'snapchat', 'tiktok', 'facebook', 'messenger', 'whatsapp', 'netflix'];
  ok('contrastes des trois habillages, calculés : textes ≥ 4,5 sur le fond, les cartes, leur relief et les huit fonds teintés ; tracés et séries ≥ 3', () => {
    const low = []; const need = (T, name, a, b, min) => { const v = cr(a, b); if (v < min) low.push([T, name, +v.toFixed(2)]); };
    for (const [n, T] of [['sombre', D], ['clair', Li], ['terminal', Re]]) {
      for (const k of ['--ink', '--ink2', '--ink3', '--acc2', '--acc3', '--keep', '--drop', '--warn', '--tn', ...PL.map(p => '--p-' + p)]) for (const b of ['--bg', '--s1', '--s2', '--pop']) need(n, k + ' sur ' + b, T[k], T[b], 4.5);
      for (const p of PL) for (const k of ['--ink', '--ink2', '--ink3', '--p-' + p, '--warn', '--keep', '--drop']) need(n, k + ' sur la teinte de ' + p, T[k], T['--t-' + p], 4.5);
      for (const k of ['--ink', '--ink3']) need(n, k + ' sur --me', T[k], T['--me'], 4.5);
      need(n, 'bouton', T['--onacc'], T['--acc'], 4.5); for (const k of ['--sa', '--sb', '--sc', '--mu', '--cross', ...PL.map(p => '--p-' + p)]) for (const b of ['--bg', '--s1']) need(n, k + ' sur ' + b, T[k], T[b], 3);
      // La teinte écrite en trois nombres est bien la même couleur
      for (const p of PL) eq(T['--r-' + p], [1, 3, 5].map(i => parseInt(T['--p-' + p].slice(i, i + 2), 16)).join(', '));
      // Les surfaces se détachent l'une de l'autre, dans l'ordre
      const S = ['--bg', '--s1', '--s2', '--s3'].map(k => lum(T[k])); if (n === 'clair') { if (!(S[1] > S[0] && S[2] < S[0] && S[3] < S[2])) low.push([n, 'ordre des surfaces', S]); need(n, 'relief sur carte', T['--s2'], T['--s1'], 1.2); } else if (!S.every((v, i) => !i || v > S[i - 1])) low.push([n, 'ordre des surfaces', S]);
    }
    for (const m of css.matchAll(/:root\[data-theme="light"\] \.h\d+ \{ background: (#\w+); color: (#\w+); \}/g)) need('clair', 'avatar ' + m[1], m[2], m[1], 4.5);
    for (const m of css.matchAll(/:root\[data-theme="light"\] \.lc\d \{ background: (#\w+); \}/g)) need('clair', 'étiquette ' + m[1], m[1], '#ffffff', 3);
    eq(low, []);
  });
  ok('chaque plateforme a sa teinte, reprise par tout ce qui la désigne ; carte de chaleur graduée ; Snapchat en clair : surfaces jaunes, traits foncés', () => {
    for (const p of PL) assert.ok(css.includes(`[data-plat="${p}"], .p-${p} { --pa: var(--p-${p}); --pr: var(--r-${p}); --pt: var(--t-${p}); }`), p);
    const k = [...css.match(/--pf: var\(--pa\);[^}]+/)[0].matchAll(/rgba\(var\(--pr\), (\.\d+)\)/g)].map(m => +m[1]); assert.ok(k.length === 3 && k.every((v, i) => !i || v > k[i - 1]));
    const sc = Object.fromEntries([...css.match(/:not\(\.retro\) :is\(\[data-plat="snapchat"\][^{]+\{([^}]+)\}/)[1].matchAll(/(--\w+): ([^;]+);/g)].map(m => [m[1], m[2]]));
    assert.ok(cr(Li['--p-snapchat'], sc['--pf']) >= 4.5 && sc['--pw'] === '1px'); const q = ['--k1', '--k2', '--k3', '--k4'].map(x => lum(sc[x])); assert.ok(q.every((v, i) => !i || v < q[i - 1]));
    // Netflix : son rouge exact en barres, lisible sous un chiffre et sur toute surface ; en texte, une teinte plus claire, faute de contraste
    const nx = Object.fromEntries([...css.match(/:not\(\.retro\) :is\(\[data-plat="netflix"\][^{]+\{([^}]+)\}/)[1].matchAll(/(--\w+): ([^;]+);/g)].map(m => [m[1], m[2]])); eq(nx['--pf'], '#e50914'); assert.ok(cr(nx['--po'], nx['--pf']) >= 4.5 && cr(nx['--pf'], D['--s1']) < 4.5);
    for (const T of [D, Li]) for (const b of ['--bg', '--s1', '--s2', '--t-netflix']) assert.ok(cr(nx['--pf'], T[b]) >= 3, b);
    // Le fond pastel est un jaune clair, pas un kaki
    const [r, g, b] = [1, 3, 5].map(i => parseInt(Li['--t-snapchat'].slice(i, i + 2), 16)); assert.ok(r > 245 && g > 235 && b < 215);
  });
  ok('thème posé avant la feuille de style, gardé hors ligne, absent des sauvegardes (jamais dans la base)', () => {
    const html = src('index.html'); assert.ok(html.indexOf('<script src="theme.js">') > html.indexOf('name="color-scheme"') && html.indexOf('<script src="theme.js">') < html.indexOf('rel="stylesheet"'));
    assert.ok(src('sw.js').includes("'./theme.js'")); assert.ok(!/miroir-theme/.test(src('app.js') + src('engine.js'))); assert.ok(!/S\.ui\.theme/.test(src('app.js')));
    assert.ok(!/\bfetch\s*\(|XMLHttpRequest|WebSocket|sendBeacon|importScripts|\bimport\(/.test(src('theme.js')));
  });

  /* ---------- Clins d'œil ---------- */
  let clock = 1e12;
  const fresh = () => new vm.Script(src('eggs.js') + '\nmiroirEggs').runInNewContext({ console: { log() {} }, Date: { now: () => clock }, Intl })();
  const G = fresh(), R = q => { const r = G.reply(q); return r ? [r.kind, r.id, r.fx || ''] : null; }, L = q => G.reply(q).line, th = r => (r ? r.line : '');
  ok('recherche : chaque mot donne la phrase validée, au mot près', () => {
    for (const q of ['admin', 'root', ' ROOT ']) eq(L(q), 'Bien essayé, mais non.');
    for (const q of ['sudo ls', 'sudo rm -rf /', 'SUDO make me a sandwich', "sudo ' or 1=1"]) { eq(R(q), ['mot', 'sudo', '']); eq(L(q), 'Tu n\'es pas dans le fichier sudoers. Cet incident sera signalé (à personne, il n\'y a pas de serveur).'); }
    for (const q of ['zuckerberg', 'Mark Zuckerberg', 'espion']) eq(L(q), 'Il ne peut pas te voir ici.');
    eq(L('42'), 'La réponse à la grande question sur la vie, l\'univers et le reste.'); eq(L('404'), 'Trouvé. C\'est bien la première fois.');
    eq(L('ping'), 'Pong. 0 ms : il n\'y a personne d\'autre sur la ligne.'); for (const q of ['1970', '01/01/1970', '1/1/1970', '1er janvier 1970']) eq(L(q), 'Le 1er janvier 1970 : là où finissent toutes les dates perdues.');
    eq([R('do a barrel roll'), R('Do a Barrel Roll!'), R('riorim'), R('konami')], [['mot', 'tonneau', 'roll'], ['mot', 'tonneau', 'roll'], ['mot', 'riorim', 'flip'], ['mot', 'konami', 'retro']]);
    eq(L('konami'), '+30 vies. Malheureusement, ça n\'annule pas les messages envoyés à 3 h du matin.');
  });
  ok('recherche : palindromes d\'au moins 5 lettres, accents, espaces et ponctuation ignorés ; ni rire, ni mot court, ni nombre', () => {
    for (const q of ['kayak', 'Ressasser', 'radar', 'Hannah', 'Ésope reste ici et se repose', 'Élu par cette crapule']) { eq([q, R(q)], [q, ['mot', 'palindrome', '']]); eq(L(q), 'Palindrome. Dans un miroir, ça ne change rien.'); }
    for (const q of ['elle', 'été', 'ici', 'non', 'Anna', 'hahah', 'hahahahah', 'aaaaaaa', 'mmmmm', 'ohoho', '12321', '20/02/2002', 'kayaks', 'le kayak', 'x'.repeat(5000), 'ab'.repeat(3000) + 'a']) eq([q.slice(0, 20), R(q)], [q.slice(0, 20), null]);
  });
  ok('recherche : aucune réplique pour une recherche ordinaire qui contient un de ces mots', () => {
    for (const q of ['administration', 'admin_club', 'le root', 'groot', 'rootard', 'sudoku', 'sudo', 'pseudo', 'espionnage', 'film d\'espion', 'zuckerberg audition', '1942', '42 km', 'route 42', '1970s', 'né en 1970', 'erreur 404', 'ping pong', 'camping', 'barrel', 'rock and roll', 'konami football', 'miroir', '']) eq([q, R(q)], [q, null]);
    const t0 = performance.now(); for (const c of ['sudo ', 'admin ', 'do a barrel ', ' ', '1er janvier ', 'é']) G.reply(c.repeat(20000)); assert.ok(performance.now() - t0 < 100);
  });
  ok('impatience et interrupteur : cinq gestes rapprochés, jamais cinq gestes espacés', () => {
    const b = G.burst(5, 1200); eq([0, 200, 200, 200, 200, 200].map(d => { clock += d; return b(); }), [false, false, false, false, true, false]);
    clock += 9e5; eq(Array.from({ length: 12 }, () => { clock += 400; return b(); }).some(Boolean), false);
    const H = fresh(); clock += 9e5; const s = []; for (let i = 0; i < 5; i++) { clock += 700; s.push(th(H.theme(i % 2 ? 'light' : 'dark', i % 2 ? 'dark' : 'light', i % 2 ? 'dark' : 'light', 14))); }
    eq(s, ['', '', '', '', 'Tu vas finir par griller l\'ampoule.']); clock += 9e5;
    const slow = fresh(); eq(Array.from({ length: 10 }, (_, i) => { clock += 2000; return th(slow.theme(i % 2 ? 'light' : 'dark', i % 2 ? 'dark' : 'light', 'light', 14)); }).join(''), '');
  });
  ok('flashbang : clair choisi à la main entre minuit et 6 h, une fois ; jamais en automatique, le jour, ni sans changement', () => {
    const f = 'Mode flashbang activé.', on = (h, c = 'light', a = 'dark', b = 'light') => { clock += 9e5; return th(fresh().theme(a, b, c, h)); };
    eq([0, 1, 5, 6, 12, 23].map(h => on(h)), [f, f, f, '', '', '']); eq([on(1, 'auto'), on(1, 'light', 'light', 'light'), on(1, 'dark', 'light', 'dark')], ['', '', '']);
    const H = fresh(); eq([th(H.theme('dark', 'light', 'light', 1)), (clock += 9e5, th(H.theme('light', 'dark', 'dark', 1))), (clock += 9e5, th(H.theme('dark', 'light', 'light', 1)))], [f, '', '']);
  });
  ok('« Ne pas cliquer », Konami, fichier de Miroir : textes validés, suite exacte', () => {
    const H = fresh(); eq(Array.from({ length: 4 }, () => { const r = H.push(); return [r.line, r.boom]; }), [['J\'avais dit de ne pas cliquer.', false], ['Dernier avertissement.', false], ['', true], ['J\'avais dit de ne pas cliquer.', false]]);
    eq([H.say('fausse'), H.say('impatience'), H.say('reseau'), H.say('constructor')], ['Non, je rigole, tes données n\'ont pas bougé.', 'Ça ne va pas aller plus vite en cliquant plus fort.', 'Réseau coupé. Différence constatée : aucune.', '']);
    eq(H.trap('miroir'), 'Mise en abyme détectée. Un miroir face à un miroir, ça finit mal.');
    const U = 'ArrowUp', B = 'ArrowDown', Lf = 'ArrowLeft', Rt = 'ArrowRight', code = [U, U, B, B, Lf, Rt, Lf, Rt, 'b', 'a'], t = K => { const k = fresh(); return K.map(x => k.key(x)); };
    eq(t(code), [...new Array(9).fill(false), true]); eq(t([U, ...code.slice(0, 8), 'B', 'A']).pop(), true); eq(t([...code, 'a']).filter(Boolean).length, 1);
    eq([t([...code.slice(0, 8), 'a', 'b']), t(code.slice(1)), t([...code.slice(0, 5), 'x', ...code.slice(5)])].flat().some(Boolean), false);
  });
  ok('accueil : nuit blanche de 3 h à 5 h, vendredi 13, comptes ronds ; sinon rien, et le constat du jour reste', () => {
    const at = (y, m, d, h) => new Date(y, m - 1, d, h, 30), id = (t, b) => { const m = G.moment(t, b); return m && m.id; };
    eq([2, 3, 4, 5, 15].map(h => id(at(2026, 12, 23, h))), [null, 'insomnie', 'insomnie', null, null]); assert.match(G.moment(at(2026, 12, 23, 3)).line, /^Toujours debout \?$/); assert.match(G.moment(at(2026, 12, 24, 4)).line, /^Toujours debout \?/);
    eq([id(at(2026, 11, 13, 12)), id(at(2026, 12, 13, 12)), id(at(2026, 11, 20, 12)), id(at(2026, 11, 13, 3))], ['vendredi13', null, null, 'insomnie']);
    const N = s => s.replace(/[\u202f\u00a0]/g, ' '); eq([N(G.moment(at(2026, 12, 23, 12), 1024).line), N(G.moment(at(2026, 12, 23, 12), 1337).line)], ['1 024. Un compte rond, vu d\'une machine.', '1 337. Surtout, ne touche plus à rien.']);
    for (const b of [0, 1, 1000, 1023, 1025, 1336, null, undefined, 'constructor']) eq([b, G.moment(at(2026, 12, 23, 12), b)], [b, null]);
    eq([G.april(at(2027, 4, 1, 9)), G.april(at(2027, 4, 2, 9)), G.april(at(2027, 1, 4, 9))], [true, false, false]);
  });

  /* ---------- Le code de Miroir pris pour une archive ---------- */
  const single = (name, head) => ({ single: true, name, head: head.slice(0, 65536), entries: [{ name }], prefix: '' });
  const zip = async (name, files) => { const z = { name, file: new File([makeZip(files)], name) }; z.entries = await E.readZipIndex(z.file); const f = z.entries[0].name.split('/')[0]; z.prefix = z.entries.every(e => e.name.startsWith(f + '/')) ? f + '/' : ''; return z; };
  const ALL = ['index.html', 'style.css', 'theme.js', 'kit.js', 'geste.js', 'cards.js', 'engine.js', 'app.js', 'eggs.js', 'secrets.js', 'qr.js', 'sw.js', 'yt-engine.js', 'yt-app.js', 'snap-engine.js', 'snap-app.js', 'tt-engine.js', 'tt-app.js', 'fb-engine.js', 'fb-app.js', 'ms-engine.js', 'ms-app.js', 'wa-engine.js', 'wa-app.js', 'nf-engine.js', 'nf-app.js', 'site/index.html', 'site/demo.js'];
  const repo = p => ['engine.js', 'app.js', 'sw.js', 'manifest.webmanifest', 'index.html', 'tests/unit.mjs'].map(f => [p + f, src(f)]);
  const Z1 = await zip('miroir-main.zip', repo('miroir-main/')), Z2 = await zip('miroir.zip', repo(''));
  const TK = ytTakeout().parts[0], Z3 = await zip('takeout.zip', [['Takeout/YouTube et YouTube Music/historique/watch-history.json', '[]'], ...repo('Takeout/Drive/miroir/')]), Z4 = await zip('ig.zip', [['connections/followers_and_following/followers_1.json', '[]'], ['a.js', 'x']]);
  ok('code de Miroir reconnu : chacun de ses fichiers, le ZIP de GitHub, et la page enregistrée depuis un navigateur', () => {
    for (const f of ALL) assert.ok(E.ownCode(single(f.replace(/.*\//, ''), src(f))), f);
    assert.ok(E.ownCode(single('Miroir.html', src('index.html').replace(/src="(\w+-?\w*\.js)"/g, 'src="./Miroir_files/$1"')))); assert.ok(E.ownCode(Z1) && E.ownCode(Z2));
  });
  ok('jamais pris pour lui : un script quelconque, une discussion ou une page qui parle de Miroir, un Takeout qui contient une copie du dépôt', () => {
    const page = (t, b) => `<html><head><title>${t}</title></head><body>${b}</body></html>`;
    for (const [n, h] of [['notes.js', '// mon script\nconst a = 1;'], ['message_1.html', page('Miroir', 'Tu as vu &lt;script src="engine.js"&gt; ?')], ['message_1.html', page('Miroir', 'le code est sur https://keko47.github.io/miroir/site/')], ['watch-history.html', page('Historique', 'Miroir : épisode 1')], ['conversations.json', JSON.stringify({ t: '/* Miroir */ engineMain <title>Miroir</title><script src="engine.js"' })], ['vide.js', '']]) assert.ok(!E.ownCode(single(n, h)), n);
    assert.ok(!E.ownCode(Z3) && !E.ownCode(Z4)); assert.ok(TK && F && exportA);
    eq(E.ownCode({ single: false, entries: [], prefix: '' }), false);
  });
}
