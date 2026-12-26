// Le serveur local des suites Chromium (depuis la 5.7.1), le même pour toutes.
//   Lancée par tests/tout.mjs, une suite passe par le serveur du lanceur : un seul processus sert toutes les suites à la fois, chacune à sa
//   propre adresse (son port), les fichiers restant en mémoire. Lancée seule, elle ouvre le sien. Mêmes réponses dans les deux cas.
//   const srv = await serve({ root })        srv.url : l'adresse, fermée par srv.close()
//   await srv.sert({ root, swap, tag, cf })  change ce qui est servi, à la même adresse : root, le dossier ; swap, { '/engine.js': autre dossier } ;
//                                            tag, ajouté au numéro du script hors ligne (une nouvelle version vient de paraître) ; cf, les
//                                            en-têtes de _headers, posés comme Cloudflare Pages
//   serve(état, { seul: true })              son propre serveur dans tous les cas, pour écouter chaque demande (srv.server)
import http from 'node:http';
import { readFileSync, statSync } from 'node:fs';
import { join, extname, resolve, sep } from 'node:path';

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const memo = new Map(), known = p => { if (!memo.has(p)) { let b = null; try { if (statSync(p).isFile()) b = readFileSync(p); } catch (_) { /* absent */ } memo.set(p, b); } return memo.get(p); };
// Les règles de _headers, appliquées comme Cloudflare Pages : dans l'ordre, « ! Nom » retire, deux règles pour un même nom s'ajoutent
const rules = new Map();
export function cfHeaders(root, p) {
  if (!rules.has(root)) rules.set(root, String(known(join(root, '_headers')) || '').split('\n').reduce((L, l) => { if (/^\//.test(l)) L.push([l.trim(), []]); else if (/^\s+\S/.test(l) && !/^\s*#/.test(l)) L[L.length - 1][1].push(l.trim()); return L; }, []));
  const h = {};
  for (const [g, L] of rules.get(root)) if (g.endsWith('*') ? p.startsWith(g.slice(0, -1)) : p === g) for (const l of L) { if (l[0] === '!') { delete h[l.slice(1).trim().toLowerCase()]; continue; } const i = l.indexOf(':'), k = l.slice(0, i).trim().toLowerCase(), v = l.slice(i + 1).trim(); h[k] = h[k] ? h[k] + ', ' + v : v; }
  return h;
}
// Un état, une adresse. L'état se relit à chaque demande
export async function local(state) {
  const server = http.createServer((req, res) => {
    let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    const cf = state.cf ? cfHeaders(resolve(state.root), p) : {}; if (p.endsWith('/')) p += 'index.html';
    const root = resolve((state.swap && state.swap[p]) || state.root), f = join(root, p), b = f.startsWith(root + sep) ? known(f) : null;
    if (!b) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'Content-Type': TYPES[extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store', ...cf });
    res.end(state.tag && p === '/sw.js' ? String(b).replace(/const VERSION = '([^']+)'/, `const VERSION = '$1${state.tag}'`) : b);
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  return server;
}
// Le canal vers le lanceur ne retient la suite que le temps d'une réponse : ouvert en permanence, il l'empêcherait de se terminer
const wait = new Map(), shared = !!process.send && !!process.env.MIROIR_SERVEUR; let seq = 0, heard = false;
function ask(m) {
  if (!heard) { heard = true; process.on('message', r => { if (!r || !wait.has(r.srv)) return; wait.get(r.srv)(r); wait.delete(r.srv); if (!wait.size) process.channel.unref(); }); }
  return new Promise(r => { const srv = ++seq; wait.set(srv, r); process.channel.ref(); process.send({ ...m, srv }); });
}
export async function serve(state, o = {}) {
  const cur = { ...state };
  if (!shared || o.seul) {
    const server = await local(cur);
    return { url: `http://127.0.0.1:${server.address().port}/`, server, sert: async s => { Object.assign(cur, s); }, close: () => { server.close(); server.closeAllConnections(); } };
  }
  const { id, port } = await ask({ ouvre: cur });
  return { url: `http://127.0.0.1:${port}/`, server: null, sert: s => ask({ id, sert: s }), close: () => { process.send({ id, ferme: true }); } };
}
