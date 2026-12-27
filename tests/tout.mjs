// Toute la batterie d'un coup, en parallèle (depuis la 5.7.1) : unitaires, sauvegardes figées, résistance en français et en anglais, site, Chromium.
//   node tests/tout.mjs                              tout
//   node tests/tout.mjs unitaires resistance         seulement ces familles (unitaires, figees, resistance, site, chromium)
//   node tests/tout.mjs --nom=e2e-560,site           seulement les tâches dont le nom contient un de ces textes
//   --travailleurs=2 : calculs menés de front (par défaut, un par processeur) ; --ecrans=6 : navigateurs ouverts de front (par défaut, trois
//   par processeur : une suite Chromium passe les trois quarts de son temps à attendre une animation) ; --captures=<dossier> ;
//   --journal=<dossier> : la sortie de chaque tâche, et resultats.json (durées, vérifications) ; --liste : les tâches, sans rien lancer
// Rien n'est allégé : ce sont les mêmes fichiers de tests, découpés selon leurs parties (MIROIR_PARTIES). Une vérification compte une fois,
// même si deux tâches de la même suite la portent ; s'il en manque par rapport à FLOOR, la batterie échoue. Une tâche qui échoue n'est pas
// relancée : sa sortie est affichée à la fin.
// Les anciennes versions dont Chromium a besoin sont tirées de l'historique de Git (il faut un dépôt complet : git fetch --unshallow).
import { fork, execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { availableParallelism, setPriority, tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { local } from './serveur.mjs';

const HERE = resolve(new URL('.', import.meta.url).pathname), CUR = resolve(HERE, '..'), CPU = availableParallelism();
const opt = (k, d) => { const a = process.argv.find(x => x.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; }, FAM = process.argv.slice(2).filter(a => !a.startsWith('--')), NOM = opt('nom', '');
const FAMS = ['unitaires', 'figees', 'resistance', 'site', 'chromium'], odd = process.argv.slice(2).filter(a => !(FAMS.includes(a) || a === '--liste' || /^--(?:nom|travailleurs|ecrans|captures|journal)=/.test(a)));
if (odd.length) { console.error(`Inconnu : ${odd.join(' ')}\nUsage : node tests/tout.mjs [${FAMS.join('] [')}] [--nom=…] [--travailleurs=…] [--ecrans=…] [--captures=…] [--journal=…] [--liste]`); process.exit(2); }
const WORK = mkdtempSync(join(tmpdir(), 'miroir-tout-')), LOG = resolve(opt('journal', join(WORK, 'journal'))), SHOTS = resolve(opt('captures', join(WORK, 'captures')));

/* ---------- Les versions d'avant ---------- */
// La version de référence des sauvegardes figées : la dernière fusionnée dans main
const VERSIONS = { v2: '19e35d9', '3.0': 'f73227a', '3.0.1': 'a6b3d31', 3.1: 'f0f6536', 3.2: '6552ede', '4.0': '0fc5dab', 4.1: '20f6d86', '5.0': 'ac4d4e9', '5.1.1': 'd5a6cca', '5.1.2': '098e04f', '5.2.0': '604f841', '5.2.1': 'b91d99c', '5.2.2': '1afd779', '5.2.3': 'c15d474', '5.3.0': 'a267f9b', '5.7.0': '98c7452', '5.7.1': '24d57be' };
const REFERENCE = '5.7.1', V = v => join(tmpdir(), 'miroir-versions', VERSIONS[v]);
function extract(v) {
  const d = V(v); if (existsSync(join(d, 'engine.js'))) return;
  const part = d + '.' + process.pid; mkdirSync(part, { recursive: true });
  try { execFileSync('tar', ['-x', '-C', part], { input: execFileSync('git', ['-C', CUR, 'archive', VERSIONS[v]], { maxBuffer: 1e9, stdio: ['ignore', 'pipe', 'pipe'] }) }); } catch (e) { throw new Error(`Version ${v} (${VERSIONS[v]}) absente de l'historique : git fetch --unshallow origin main\n${e.message}`); }
  rmSync(d, { recursive: true, force: true }); execFileSync('mv', [part, d]);
}

// Nombre de vérifications en dessous duquel une famille entière a perdu quelque chose en route : à relever quand on en ajoute
const FLOOR = { unitaires: 376, figees: 1, resistance: 170, site: 11, chromium: 398 };
/* ---------- Les tâches ----------
 * [famille, nom, fichier, arguments, variables, durée habituelle en secondes, versions voulues]. Les plus longues partent d'abord */
const PLATS = ['instagram', 'youtube', 'snapchat', 'tiktok', 'facebook', 'messenger', 'netflix', 'whatsapp', 'discord'], CHAIN = ['v2', '3.0', '3.0.1', '3.1', '3.2', '4.0', '4.1', '5.0', '5.1.1', '5.1.2', '5.2.0', '5.2.1'], P = k => ({ MIROIR_PARTIES: k });
const T = [], add = (fam, nom, file, args = [], env = {}, s = 10, need = []) => T.push({ fam, nom, file, args, env, s, need, suite: nom.replace(/^(resistance-\w\w|e2e-5\d\d|e2e|unit).*/, '$1') });
add('unitaires', 'unit', 'unit.mjs', [], { MIROIR_SANS: '550,560,570,571,580,en' }, 12); for (const [k, s] of [['550', 14], ['560', 2], ['570', 9], ['571', 2], ['580', 9], ['en', 8]]) add('unitaires', 'unit-' + k, `unit-${k}.mjs`, [], {}, s);
add('figees', 'figees', 'figees.mjs', [V(REFERENCE)], {}, 6, [REFERENCE]);
for (const [l, a] of [['fr', []], ['en', ['--anglais']]]) { add('resistance', `resistance-${l}-archives`, 'resistance.mjs', a, P('1'), 60); for (const p of PLATS) add('resistance', `resistance-${l}-${p}`, 'resistance.mjs', [p, ...a], P('2345'), /insta|you/.test(p) ? 90 : 40); }
for (const k of 'abcdefghijk') add('resistance', 'resistance-nf-' + k, 'resistance-nf.mjs', [], P(k), 40);
for (const k of 'abcdefghij') add('resistance', 'resistance-wa-' + k, 'resistance-wa.mjs', [], P(k), 40);
for (const [k, s] of Object.entries({ a: 9, b: 45, c: 18, d: 6, e: 50, f: 15, g: 3, h: 90, i: 25, j: 55 })) add('resistance', 'resistance-dc-' + k, 'resistance-dc.mjs', [], P(k), s);
// Durées relevées sur deux processeurs, tout étant lancé de front : elles ne servent qu'à l'ordre de départ
const LONG = { 5401: 85, 5402: 100, 5403: 125, 5404: 90, 5405: 170, 5411: 120, 5412: 60, 5413: 80, 5414: 140, 5415: 340, 5416: 125, 5417: 180, 5418: 130, 5419: 130, 5501: 40, 5502: 45, 5503: 25, 5504: 55, 5505: 30, 5506: 65, 5601: 170, 5602: 235, 5603: 105, 5604: 130, 5605: 230, 5606: 110, 5607: 250, 5701: 15, 5702: 25, 5703: 50, 5704: 95, 5705: 40, 5711: 15, 5712: 20, 5713: 40, 5714: 40, 5715: 20 };
add('site', 'site', '../site/tests/site.mjs', [], {}, 100);
for (const k of 'abcdefghijkl') add('chromium', 'e2e-' + k, 'e2e.mjs', [...CHAIN.map(V), SHOTS], P(k), k === 'd' ? 115 : 25, CHAIN);
for (const [k, s] of [['0', 15], ['b', 15], ['1', 170], ['2', 85], ['3', 110], ['4', 10], ['5', 10], ['6', 10]]) add('chromium', 'e2e-523-' + k, 'e2e-523.mjs', [V('5.2.2'), SHOTS], P(k), s, ['5.2.2']);
add('chromium', 'e2e-530', 'e2e-530.mjs', [V('5.2.3'), SHOTS], {}, 140, ['5.2.3']); add('chromium', 'e2e-531', 'e2e-531.mjs', [V('5.3.0'), SHOTS], {}, 300, ['5.3.0']);
for (const [f, ks] of [['540', '12345'], ['541', '123456789'], ['550', '123456'], ['560', '1234567'], ['570', '12345'], ['571', '12345']]) for (const k of ks) add('chromium', `e2e-${f}-${k}`, `e2e-${f}.mjs`, [SHOTS], f === '541' && k === '2' ? { ...P(k), MIROIR_ANCIENNES: CHAIN.map(V).join(':') } : P(k), LONG[f + k] || 90, f === '541' && k === '2' ? CHAIN : []);
for (const [k, s] of [['1', 60], ['2', 40], ['3', 60], ['4', 150], ['5', 120], ['6', 60]]) add('chromium', 'e2e-580-' + k, 'e2e-580.mjs', [SHOTS, V('5.7.1')], P(k), s, k === '6' ? ['5.7.1'] : []);

const todo = T.filter(t => (!FAM.length || FAM.includes(t.fam)) && NOM.split(',').some(x => t.nom.includes(x))).sort((a, b) => b.s - a.s);
if (process.argv.includes('--liste')) { for (const t of todo) console.log(t.fam.padEnd(11), t.nom.padEnd(26), t.s + ' s'); process.exit(0); }
if (!todo.length) { console.error('Aucune tâche de ce nom'); process.exit(2); }
mkdirSync(LOG, { recursive: true }); mkdirSync(SHOTS, { recursive: true }); for (const v of new Set(todo.flatMap(t => t.need))) extract(v);

/* ---------- Le lancement ---------- */
// Un seul serveur pour toutes les suites : elles demandent une adresse et changent ce qu'elle sert par messages (serveur.mjs)
const sites = new Map(); let nSite = 0;
async function served(child, m) {
  if (m.ouvre) { const state = m.ouvre, server = await local(state), id = ++nSite; sites.set(id, { state, server, child }); return child.connected && child.send({ srv: m.srv, id, port: server.address().port }); }
  const s = sites.get(m.id); if (!s) return;
  if (m.sert) { Object.assign(s.state, m.sert); if (child.connected) child.send({ srv: m.srv }); }
  if (m.ferme) { sites.delete(m.id); s.server.close(); s.server.closeAllConnections(); }
}
const hhmm = ms => { const s = Math.round(ms / 1000); return s < 60 ? s + ' s' : `${Math.floor(s / 60)} min ${String(s % 60).padStart(2, '0')}`; }, T0 = Date.now(), done = [], LIMIT = 20 * 60000;
const wide = t => t.fam === 'chromium' || t.fam === 'site'; // une suite qui ouvre un navigateur
// Batterie interrompue : aucune suite, aucun navigateur ne reste derrière
const alive = new Set(); for (const sig of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(sig, () => { for (const c of alive) c.kill('SIGTERM'); setTimeout(() => process.exit(130), 1500); });
const run = t => new Promise(end => {
  const t0 = Date.now(), c = fork(join(HERE, t.file), t.args, { silent: true, env: { ...process.env, TZ: 'Europe/Paris', LC_ALL: 'C.UTF-8', ...t.env, MIROIR_SERVEUR: '1' } }); let out = ''; alive.add(c); c.on('exit', () => alive.delete(c));
  if (!wide(t)) try { setPriority(c.pid, 19); } catch (_) { /* système qui ne sait pas faire */ }
  const stuck = setTimeout(() => { out += `\nBloquée : arrêtée après ${LIMIT / 60000} minutes`; c.kill('SIGKILL'); }, LIMIT);
  c.on('message', m => served(c, m)); for (const s of [c.stdout, c.stderr]) s.setEncoding('utf8').on('data', d => { out += d; });
  c.on('close', (code, sig) => {
    clearTimeout(stuck);
    for (const [id, s] of sites) if (s.child === c) { s.server.close(); s.server.closeAllConnections(); sites.delete(id); }
    const oks = out.split('\n').filter(l => /^ok\s/.test(l)).map(l => l.replace(/^ok\s+/, '')), r = { ...t, code: code ?? sig, ms: Date.now() - t0, oks, out };
    writeFileSync(join(LOG, t.nom + '.txt'), out); done.push(r);
    console.log(`${r.code ? 'ÉCHEC' : 'ok   '} ${t.nom.padEnd(26)} ${String(oks.length).padStart(4)} vérifications ${hhmm(r.ms).padStart(12)}   (${done.length}/${todo.length}, ${hhmm(Date.now() - T0)})`); end(r);
  });
});
// Deux files de front : les navigateurs, qui attendent surtout, et les calculs, en priorité basse : ils prennent le temps que les autres laissent
const lane = async (L, k) => Promise.all(Array.from({ length: k }, async () => { while (L.length) await run(L.shift()); }));
const screens = todo.filter(wide), calc = todo.filter(t => !wide(t));
console.log(`${todo.length} tâches, ${CPU} processeurs`);
await Promise.all([lane(calc, +opt('travailleurs', CPU)), lane(screens, +opt('ecrans', CPU * 3))]);

/* ---------- Le bilan ---------- */
const wall = Date.now() - T0, bad = done.filter(r => r.code), fams = [...new Set(done.map(r => r.fam))];
for (const r of bad) console.log(`\n──── ${r.nom} ────\n${r.out.split('\n').slice(-45).join('\n')}`);
console.log('');
const count = L => new Set(L.flatMap(r => r.oks.map(o => r.suite + ' ' + o))).size, few = [];
for (const f of fams) { const L = done.filter(r => r.fam === f), n = count(L); if (!NOM && n < FLOOR[f]) few.push(`${f} : ${n} vérifications au lieu de ${FLOOR[f]}`); console.log(`${f.padEnd(11)} ${String(n).padStart(4)} vérifications, ${L.length} tâches, ${hhmm(L.reduce((k, r) => k + r.ms, 0))} bout à bout`); }
console.log(`${bad.length || few.length ? `ÉCHEC : ${[...bad.map(r => r.nom), ...few].join(', ')}` : 'Tout passe'} · ${count(done)} vérifications en ${hhmm(wall)}, au lieu de ${hhmm(done.reduce((n, r) => n + r.ms, 0))} à la suite`);
writeFileSync(join(LOG, 'resultats.json'), JSON.stringify({ quand: new Date(T0).toISOString(), ms: wall, taches: done.map(({ fam, nom, ms, code, oks }) => ({ fam, nom, ms, code, oks })) }, null, 1)); console.log('Journal :', LOG);
process.exit(bad.length || few.length ? 1 : 0);
