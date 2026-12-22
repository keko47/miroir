// Petite base IndexedDB en mémoire, pour passer par la vraie chaîne d'import sans navigateur : seulement ce que le moteur utilise,
// avec l'ordre des clés de la norme (nombre < texte < tableau). Les tests Chromium, eux, se servent de la vraie base.
const rank = x => (typeof x === 'number' ? 1 : typeof x === 'string' ? 3 : Array.isArray(x) ? 5 : 0);
export function cmp(a, b) {
  const p = rank(a), q = rank(b);
  if (!p || !q) throw new Error('clé refusée');
  if (p !== q) return p < q ? -1 : 1;
  if (p < 5) return a < b ? -1 : a > b ? 1 : 0;
  for (let i = 0; i < Math.min(a.length, b.length); i++) { const c = cmp(a[i], b[i]); if (c) return c; }
  return a.length - b.length;
}
export const IDBKeyRange = { bound: (lo, hi) => ({ lo, hi }), only: k => ({ lo: k, hi: k }) };
const copy = v => (v === undefined ? v : structuredClone(v));
// stores : la table STORES du moteur (keyPath de chaque magasin)
export function memDB(stores) {
  const T = Object.fromEntries(Object.entries(stores).map(([n, d]) => [n, { kp: d.keyPath, m: new Map() }]));
  const keyOf = (s, v) => { const k = Array.isArray(s.kp) ? s.kp.map(p => v[p]) : v[s.kp]; cmp(k, k); return k; };
  const inR = (k, q) => q == null || (q && q.lo !== undefined ? cmp(k, q.lo) >= 0 && cmp(k, q.hi) <= 0 : cmp(k, q) === 0);
  const rows = (s, q) => [...s.m.values()].filter(r => inR(r.k, q)).sort((x, y) => cmp(x.k, y.k));
  return {
    writes: 0, close() {},
    transaction(names, mode) {
      const db = this, t = { oncomplete: null, onerror: null }, req = fn => { const r = { result: fn() }; queueMicrotask(() => r.onsuccess && r.onsuccess({ target: r })); return r; };
      setTimeout(() => t.oncomplete && t.oncomplete(), 0);
      t.objectStore = n => {
        const s = T[n];
        if (!s || !(Array.isArray(names) ? names : [names]).includes(n)) throw new Error('magasin inconnu : ' + n);
        const wr = fn => { if (mode !== 'readwrite') throw new Error('lecture seule'); db.writes++; return req(fn); };
        return {
          get: k => req(() => copy((rows(s, k)[0] || {}).v)), getAll: (q, c) => req(() => rows(s, q).slice(0, c || undefined).map(r => copy(r.v))), getAllKeys: q => req(() => rows(s, q).map(r => copy(r.k))), count: q => req(() => rows(s, q).length),
          put: v => wr(() => { const k = keyOf(s, v); s.m.set(JSON.stringify(k), { k, v: copy(v) }); }), delete: q => wr(() => { for (const r of rows(s, q)) s.m.delete(JSON.stringify(r.k)); }),
        };
      };
      return t;
    },
    dump: n => rows(T[n]).map(r => copy(r.v)),
    all() { return Object.fromEntries(Object.keys(T).map(n => [n, this.dump(n)])); },
  };
}
