// Tests unitaires de la 5.6.0 : langues (i18n.js, en.js), lexique, script hors ligne. Lancé par tests/unit.mjs, ou seul : node tests/unit-560.mjs
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { keysOf, pageKeys } from './cles.mjs';

// Mots qui s'écrivent de la même façon dans les deux langues
const IDEM = new Set(['{0} min', '{0} min {1} s', 'structure ›', 'Volume {0}', 'Collection {0}', 'Cycle {0}', ...'Sections message messages like likes Usage Messages Interactions interactions Likes Stories Story photos photo Photos Formats Records date import imports Import Public Protection Structure Flashbang Superstition Obsessions Playlist playlist Playlists playlists Snaps snaps snap action actions session sessions interaction participant participants Marathons marathon marathons Collections Mention Haha Console'.split(' ')]);
const root = new URL('..', import.meta.url), read = f => readFileSync(new URL(f, root), 'utf8'), eq = (a, b, m) => assert.deepEqual(JSON.parse(JSON.stringify(a)), JSON.parse(JSON.stringify(b)), m);
export async function run({ ok }) {
  const ctx = vm.createContext({ Intl }); vm.runInContext('var self = this;' + read('i18n.js') + '\n' + read('en.js') + '\nthis.make = miroirI18n;', ctx);
  const EN = ctx.MIROIR_EN;
  // Une page de poche : un choix rangé (ou un stockage refusé), un navigateur, un dictionnaire
  const lang = (o = {}) => { const box = new Map(o.stored ? [['miroir-langue', o.stored]] : []), html = {}; const L = ctx.make({ root: html, nav: 'nav' in o ? o.nav : { language: o.nl || 'fr-FR' }, en: () => o.en || EN, store: () => { if (o.refuse) throw new Error('refusé'); return { getItem: k => (box.has(k) ? box.get(k) : null), setItem: (k, v) => box.set(k, v) }; } }); return { L, html, box }; };

  ok('langue automatique : français pour un navigateur francophone ou muet, anglais pour tous les autres ; un choix fait passe devant, et un choix illisible ne casse rien', () => {
    for (const [nl, want] of [['fr', 'fr'], ['fr-FR', 'fr'], ['fr-CA', 'fr'], ['FR-be', 'fr'], ['en-US', 'en'], ['de-DE', 'en'], ['es', 'en'], ['fro', 'en'], ['frp-IT', 'en']]) eq([nl, lang({ nl }).L.lang(), lang({ nl }).html.lang], [nl, want, want]);
    eq([lang({ nav: {} }).L.lang(), lang({ nav: null }).L.lang(), lang({ nl: 'en-US', stored: 'fr' }).L.lang(), lang({ stored: 'en' }).L.lang(), lang({ stored: 'klingon' }).L.get(), lang({ nl: 'en-GB', refuse: true }).L.lang()], ['fr', 'fr', 'fr', 'en', 'auto', 'en']);
    const a = lang(); let told = 0; a.L.onChange(() => { told++; }); eq([a.L.set('en'), a.html.lang, a.box.get('miroir-langue'), told], [true, 'en', 'en', 1]); eq([a.L.set('en'), told, a.L.set('auto'), a.L.lang(), told, a.L.set('fr'), told], [false, 1, true, 'fr', 2, false, 2]);
    const b = lang({ refuse: true }); eq([b.L.set('en'), b.L.lang()], [true, 'en']); // stockage refusé : le choix tient jusqu'à la fermeture
  });
  const mini = { 'engine.js': { 'Vérification : {0} éléments': 'Checking: {0} {0|item|items}', 'fichier vide': 'empty file', 'lu en partie ({0})': 'partly read ({0})', '{0} éléments abîmés ignorés': '{0} damaged {0|item|items} skipped', 'fichier trop gros (plus de {0})': 'file too big (over {0})' }, 'app.js': { Fermer: 'Close', 'Il reste {0} fichiers pour {1}': '{1} still has {0} {0|file|files}', 'pic vers {0} h': 'peaks around {0:h}', '{0} fois': '{0} {0|time|times}', abonné: 'follower', abonnés: 'followers', 'Tout {0}': 'All {0}' } };
  ok('$t : le français rendu tel quel, l\'anglais avec ses valeurs, dans l\'ordre de sa phrase, accords et heures compris', () => {
    const { L } = lang({ en: mini }), { $t } = L, s = (a, b) => $t`Il reste ${a} fichiers pour ${b}`, h = x => $t`pic vers ${x} h`, f = x => $t`${x} fois`;
    eq([$t('Fermer'), s(3, 'Léa'), h(14), f(1), $t('')], ['Fermer', 'Il reste 3 fichiers pour Léa', 'pic vers 14 h', '1 fois', '']); L.set('en');
    eq([$t('Fermer'), s(3, 'Léa'), s(1, '<b>Léa</b>'), s('1,290', '{0}')], ['Close', 'Léa still has 3 files', '<b>Léa</b> still has 1 file', '{0} still has 1,290 files']);
    eq([0, 1, 11, 12, 13, 23, 24].map(h), ['12', '1', '11', '12', '1', '11', '12'].map((x, i) => `peaks around ${x}\u00a0${i > 2 && i < 6 ? 'PM' : 'AM'}`)); eq([f(0), f(1), f('1.5'), f('<b>1</b>')], ['0 times', '1 time', '1.5 times', '<b>1</b> time']);
    eq([$t('Sans traduction'), $t`Reste ${1}`, [...L.missing]], ['Sans traduction', 'Reste 1', ['Sans traduction', 'Reste {0}']]);
  });
  ok('nombres, dates et accords : « 1 290 » et « 1,290 », « 12 déc. 2026 » et « Dec 12, 2026 », « 0 abonné » et « 0 followers »', () => {
    const { L } = lang({ en: mini }), d = new Date(2026, 11, 12, 14, 5), D = L.date({ day: 'numeric', month: 'short', year: 'numeric' }), T = L.date({ hour: '2-digit', minute: '2-digit' }), w = k => L.n(k) + ' ' + L.word(k, 'abonné', 'abonnés');
    eq([L.n(1290), L.n(1234567), D.format(d), T.format(d), w(0), w(1), w(2), L.hr(14)], ['1\u00a0290', '1\u00a0234\u00a0567', '12 déc. 2026', '14:05', '0 abonné', '1 abonné', '2 abonnés', '14\u00a0h']); L.set('en');
    eq([L.n(1290), L.n(1234567), L.n(12.34, { maximumFractionDigits: 1 }), D.format(d), T.format(d), w(0), w(1), w(2), L.hr(14)], ['1,290', '1,234,567', '12.3', 'Dec 12, 2026', '2:05\u00a0PM', '0 followers', '1 follower', '2 followers', '2\u00a0PM']);
  });
  ok('$x : un texte tout fait du moteur retrouve sa phrase, ses nombres et ses unités ; un texte inconnu ne bouge pas', () => {
    const { L } = lang({ en: mini }), { $x } = L; eq([$x('fichier vide'), $x(null), $x(undefined)], ['fichier vide', '', '']); L.set('en');
    eq([$x('fichier vide'), $x('Vérification : 1\u202f200 éléments'), $x('Vérification\u00a0: 1 éléments'), $x('lu en partie (3 éléments abîmés ignorés ; fichier vide)'), $x('fichier trop gros (plus de 400 Mo)')], ['empty file', 'Checking: 1,200 items', 'Checking: 1 item', 'partly read (3 damaged items skipped; empty file)', 'file too big (over 400\u00a0MB)']);
    eq(['Léa a dit bonjour', 'Fermeture', 'photos/été.jpg', '2026-01-02'].map(x => $x(x)), ['Léa a dit bonjour', 'Fermeture', 'photos/été.jpg', '2026-01-02']);
  });
  ok('tables de libellés gardées à jour : refaites sur place, les anciens lecteurs voient la nouvelle langue', () => {
    const { L } = lang({ en: mini }), A = L.keep(() => [['x', L.$t('Fermer')]]), O = L.keep(() => (L.fr() ? { a: L.$t('Fermer'), b: 1 } : { a: L.$t('Fermer') })), A0 = A, O0 = O; L.set('en'); eq([A0, O0], [[['x', 'Close']], { a: 'Close' }]); L.set('fr'); eq([A, O], [[['x', 'Fermer']], { a: 'Fermer', b: 1 }]);
  });

  /* ---------- Le dictionnaire, face au code ---------- */
  const PH = /\{(\d+)(?::h|\|[^{}|]*\|[^{}|]*)?\}/g, vars = s => [...new Set([...s.matchAll(PH)].map(m => m[1]))].sort().join(), CODE = [...read('index.html').matchAll(/<script src="([^"]+)"/g)].map(m => m[1].replace(/^\.\//, '')).filter(f => f !== 'en.js');
  const asked = new Map(); for (const f of ['index.html', ...CODE]) for (const k of f === 'index.html' ? pageKeys(read(f)) : keysOf(read(f)).keys()) if (!asked.has(k)) asked.set(k, f);
  const known = new Map(), twice = []; for (const [f, part] of Object.entries(EN)) for (const [k, v] of Object.entries(part)) { if (known.has(k)) twice.push(k); known.set(k, v); assert.ok(f === 'index.html' || CODE.includes(f), f); }
  ok(`parité : les ${known.size} phrases du code ont toutes leur version anglaise, et en.js n'en contient aucune de trop`, () => {
    eq([...asked].filter(([k]) => !known.has(k)).map(([k, f]) => f + ' : ' + k), []); eq([...known.keys()].filter(k => !asked.has(k)), []); eq(twice, []); assert.ok(known.size > 1500);
    eq([...known].filter(([, v]) => typeof v !== 'string' || !v.trim()).map(([k]) => k), []);
  });
  ok('concordance : chaque phrase anglaise reprend exactement les valeurs de la française, balises et espaces du bord compris', () => {
    const tags = s => (s.match(/<\/?\w+/g) || []).sort().join(), edge = s => [/^\s(?![:;])/.test(s), /\s$/.test(s)].join(), bad = [];
    for (const [k, v] of known) { if (vars(k) !== vars(v)) bad.push(['valeurs', k, v]); if (tags(k) !== tags(v)) bad.push(['balises', k, v]); if (edge(k) !== edge(v)) bad.push(['bords', k, v]); if (/\{\d+(?!\d*(?::h|\|[^{}|]*\|[^{}|]*)?\})/.test(v)) bad.push(['accolade', k, v]); }
    eq(bad, []);
  });
  ok('fuites : aucun mot français dans les phrases anglaises ; une phrase laissée identique est un nom, un fichier ou un mot commun aux deux langues', () => {
    const FR = /[àâçèêëîïôûùœæ«»]|\b(?:le|la|les|des|du|une|et|est|sont|avec|pour|dans|sur|pas|ton|tes|ta|ce|cette|qui|que|aux|au|ou|où|jour|jours|mois|année|fois|depuis|sans|rien|tout|tous|encore|déjà|jamais|toi|moi|lui|aucun|aucune)\b/i;
    // Les mots français cités exprès : menus d'un téléphone en français, mots-clés d'un secret, noms propres
    const CITE = /Français|“é”/; const bad = [...known].filter(([k, v]) => FR.test(v.replace(/<[^>]+>|\{[^}]*\}/g, ' ')) && !CITE.test(v)).map(([k, v]) => v);
    eq(bad, []); const same = [...known].filter(([k, v]) => k === v && /[a-zà-ÿ]{3}/i.test(k)).map(([k]) => k);
    const COMMUN = /^(?:[\w.-]+\.(?:json|csv|html|zip|txt)|(?:ads_information|your_instagram_activity)\S*|https?:.*|.*\b(?:Instagram|YouTube|Snapchat|TikTok|Facebook|Messenger|Netflix|Meta|GIF|JSON|HTML|ZIP|CSV|Bitmoji|Snapcode|Reels?|Threads|Marketplace|Android|Miroir)\b.*)$/i;
    eq(same.filter(k => !COMMUN.test(k) && !IDEM.has(k)), []);
  });

  /* ---------- Script hors ligne ---------- */
  const SW = read('sw.js'), SHELL = eval(SW.match(/const SHELL = (\[[^\]]+\])/)[1]), VER = SW.match(/miroir-(\d+\.\d+\.\d+)/)[1];
  // Un site de poche : ce que le navigateur a déjà en mémoire (http), ce que le site sert vraiment (site), et chaque demande notée
  const worker = o => {
    const asked = [], caches = new Map(), on = {}, js = (u, v) => `/* Miroir */ const VERSION = '${v}'; // ${u}`;
    // Six connexions au plus, comme un vrai navigateur : une réponse qu'on ne lit pas garde la sienne, et la suite attend
    let free = 6; const queue = [], take = () => (free ? void free-- : new Promise(r => queue.push(r))), give = () => { if (queue.length) queue.shift()(); else free++; };
    const c = { URL, Set, Promise, Error, Response, Request: class { constructor(u, i) { this.url = u; this.cache = i.cache; } }, fetch: async q => {
        asked.push([q.url, q.cache]); await take(); const v = q.cache === 'default' && o.http ? o.http(q.url) : o.site(q.url);
        if (v === null) { give(); return { ok: false, status: 404 }; }
        const r = new Response(/\.js$/.test(q.url) ? js(q.url, v) : 'page', { headers: { 'Content-Type': /\.js$/.test(q.url) ? 'application/javascript' : 'text/html' } }), read = r.blob.bind(r); r.blob = async () => { const x = await read(); give(); return x; }; return r; },
      caches: { open: async k => { if (!caches.has(k)) caches.set(k, new Map()); return { put: async (u, r) => { caches.get(k).set(u, await r.text()); } }; }, keys: async () => [...caches.keys()], delete: async k => caches.delete(k), match: async () => undefined } };
    c.self = { registration: { active: o.active || null }, addEventListener: (t, f) => { on[t] = f; }, skipWaiting() {}, clients: { claim: async () => {} }, location: { origin: 'http://x' } };
    vm.runInContext(SW, vm.createContext(c)); const fire = async (t, e = {}) => { let p; on[t]({ ...e, waitUntil: x => { p = x; } }); try { await p; return ''; } catch (e2) { return e2.message; } };
    return { asked, caches, fire };
  };
  const first = worker({ site: () => VER }), e1 = await first.fire('install'), upd = worker({ site: () => VER, active: {} }), e2 = await upd.fire('install'), old = worker({ site: () => VER, http: () => '1.0.0' }), e3 = await old.fire('install'), half = worker({ site: u => (u === './kit.js' ? '1.0.0' : VER), active: {} }); half.caches.set('miroir-1.0.0', new Map([['./', 'ancienne']])); const e4 = await half.fire('install'), gone = worker({ site: u => (u === './app.js' ? null : VER) }), e5 = await gone.fire('install');
  ok('script hors ligne : chaque fichier demandé une seule fois à la première visite, sans forcer un second téléchargement ; la page une seule fois, pas sous deux noms', () => {
    eq([e1, first.asked.length, new Set(first.asked.map(a => a[0])).size, [...new Set(first.asked.map(a => a[1]))]], ['', SHELL.length, SHELL.length, ['default']]); assert.ok(SHELL.includes('./') && !SHELL.includes('./index.html')); eq(first.caches.get('miroir-' + VER).size, SHELL.length);
    eq([e2, upd.asked.length, [...new Set(upd.asked.map(a => a[1]))]], ['', SHELL.length, ['no-cache']]); // mise à jour : vérifié auprès du site, un par un
  });
  ok('script hors ligne : jamais deux versions mélangées ; un fichier resté en mémoire est repris, un site à moitié mis à jour laisse l\'ancienne version en place, entière', () => {
    eq([e3, old.asked.length, old.asked.slice(SHELL.length).every(a => a[1] === 'reload'), [...old.caches.get('miroir-' + VER).values()].some(t => t.includes('1.0.0'))], ['', 2 * SHELL.length, true, false]);
    assert.match(e4, /versions différentes/); eq([[...half.caches.keys()], half.caches.get('miroir-1.0.0').get('./')], [['miroir-1.0.0'], 'ancienne']); assert.match(e5, /app\.js : 404/); eq(gone.caches.size, 0);
  });
}
if (process.argv[1] && process.argv[1].endsWith('unit-560.mjs')) { let n = 0; await run({ ok: (name, fn) => { fn(); n++; console.log('ok', name); } }); console.log(`\n${n} groupes de tests réussis`); }
