// Petite base IndexedDB en mémoire, pour passer par la vraie chaîne d'import sans navigateur : seulement ce que le moteur utilise,
// avec l'ordre des clés de la norme (nombre < texte < tableau). Les tests Chromium, eux, se servent de la vraie base.
// Une transaction se termine deux tours de boucle après sa dernière demande : setImmediate, et non setTimeout, qui attend au moins une milliseconde
// à chaque fois (les deux tiers du temps des tests de résistance, jusqu'à la 5.7.0).
const rank = x => (typeof x === 'number' && x === x ? 1 : typeof x === 'string' ? 3 : Array.isArray(x) ? 5 : 0);
export function cmp(a, b) {
  const p = rank(a), q = rank(b);
  if (!p || !q) throw new Error('clé refusée');
  if (p !== q) return p < q ? -1 : 1;
  if (p < 5) return a < b ? -1 : a > b ? 1 : 0;
  for (let i = 0; i < Math.min(a.length, b.length); i++) { const c = cmp(a[i], b[i]); if (c) return c; }
  return a.length - b.length;
}
export const IDBKeyRange = { bound: (lo, hi) => ({ lo, hi }), only: k => ({ lo: k, hi: k }) };
// Une copie entière, comme la norme. Les listes et les objets ordinaires sont recopiés ici même : structuredClone, trois fois plus lent, ne sert que pour le
// reste (dates, tableaux d'octets, fonctions qu'il refuse)
const TAG = Object.prototype.toString;
function copy(v) {
  if (v === null || (typeof v !== 'object' && typeof v !== 'function' && typeof v !== 'symbol')) return v;
  if (Array.isArray(v)) { const o = new Array(v.length); for (let i = 0; i < v.length; i++) if (i in v) o[i] = copy(v[i]); return o; }
  if (TAG.call(v) !== '[object Object]') return structuredClone(v);
  const o = {}; for (const k of Object.keys(v)) if (k === '__proto__') Object.defineProperty(o, k, { value: copy(v[k]), enumerable: true, writable: true, configurable: true }); else o[k] = copy(v[k]);
  return o;
}
// stores : la table STORES du moteur (keyPath de chaque magasin) ; from : une base dont reprendre le contenu. Une ligne rangée n'est jamais modifiée
// (chaque lecture et chaque écriture en fait une copie) : deux bases peuvent donc se partager les mêmes, et repartir d'une base remplie ne coûte rien
export function memDB(stores, from) {
  const T = Object.fromEntries(Object.entries(stores).map(([n, d]) => [n, { kp: d.keyPath, ix: Object.fromEntries(d.idx || []), m: new Map(from ? from.lines(n) : []) }]));
  const keyOf = (s, v) => { const k = Array.isArray(s.kp) ? s.kp.map(p => v[p]) : v[s.kp]; cmp(k, k); return k; };
  const inR = (k, q) => q == null || (q && q.lo !== undefined ? cmp(k, q.lo) >= 0 && cmp(k, q.hi) <= 0 : cmp(k, q) === 0);
  // Une clé exacte se prend directement ; un intervalle parcourt le magasin
  const rows = (s, q) => (q != null && q.lo === undefined ? (cmp(q, q), [s.m.get(JSON.stringify(q))].filter(Boolean)) : [...s.m.values()].filter(r => inR(r.k, q)).sort((x, y) => cmp(x.k, y.k)));
  return {
    writes: 0, version: 1, objectStoreNames: Object.assign(Object.keys(T), { contains: n => Object.hasOwn(T, n) }), close() {},
    transaction(names, mode) {
      // Annulation : chaque magasin touché revient à son état d'avant, comme une vraie transaction
      const db = this, old = mode === 'readwrite' ? new Map((Array.isArray(names) ? names : [names]).filter(n => T[n]).map(n => [n, new Map(T[n].m)])) : null;
      const t = { oncomplete: null, onerror: null, onabort: null, error: null, abort() { if (t.off) return; t.off = true; if (old) for (const [n, m] of old) T[n].m = m; setImmediate(() => t.onabort && t.onabort()); } }, req = fn => { const r = { result: fn() }; idle = 0; queueMicrotask(() => r.onsuccess && r.onsuccess({ target: r })); return r; };
      let idle = 0; const settle = () => { if (t.off) return; if (idle++ < 2) return setImmediate(settle); t.off = true; if (t.oncomplete) t.oncomplete(); }; setImmediate(settle);
      t.objectStore = n => {
        const s = T[n];
        if (!s || !(Array.isArray(names) ? names : [names]).includes(n)) throw new Error('magasin inconnu : ' + n);
        const wr = fn => { if (mode !== 'readwrite') throw new Error('lecture seule'); db.writes++; return req(fn); };
        return {
          get: k => req(() => copy((rows(s, k)[0] || {}).v)), getAll: (q, c) => req(() => rows(s, q).slice(0, c || undefined).map(r => copy(r.v))), getAllKeys: q => req(() => rows(s, q).map(r => copy(r.k))), count: q => req(() => rows(s, q).length),
          add: v => { const k = keyOf(s, v), j = JSON.stringify(k); if (!s.m.has(j)) return wr(() => { s.m.set(j, { k, v: copy(v) }); }); const r = {}; idle = 0; queueMicrotask(() => { let kept = false; if (r.onerror) r.onerror({ target: r, preventDefault: () => { kept = true; }, stopPropagation() {} }); if (!kept) t.abort(); }); return r; },
          put: v => wr(() => { const k = keyOf(s, v); s.m.set(JSON.stringify(k), { k, v: copy(v) }); }), delete: q => wr(() => { for (const r of rows(s, q)) s.m.delete(JSON.stringify(r.k)); }), clear: () => wr(() => { s.m = new Map(); }),
          index: i => ({ getAll: q => req(() => { if (!s.ix[i]) throw new Error('index inconnu : ' + i); const kp = s.ix[i], L = []; for (const r of s.m.values()) { const k = Array.isArray(kp) ? kp.map(p => r.v[p]) : r.v[kp]; let good = true; try { cmp(k, k); } catch (_) { good = false; } if (good && inR(k, q)) L.push([k, r]); } return L.sort((x, y) => cmp(x[0], y[0]) || cmp(x[1].k, y[1].k)).map(x => copy(x[1].v)); }) }),
        };
      };
      return t;
    },
    dump: n => rows(T[n]).map(r => copy(r.v)), lines: n => T[n].m,
    all() { return Object.fromEntries(Object.keys(T).map(n => [n, this.dump(n)])); },
  };
}
// « indexedDB » de la page, réduit à l'ouverture : la base garde son contenu d'une ouverture à l'autre
export function memIDB(stores, version = 10, from) {
  const db = memDB(stores, from); db.version = version;
  return { db, open: () => { const r = {}; queueMicrotask(() => { r.result = db; if (r.onsuccess) r.onsuccess({ target: r }); }); return r; } };
}
