/* Miroir — QR code (5.2.2), dessiné sur place : aucune requête, aucune API, aucun script extérieur.
 * Norme ISO 18004 réduite au nécessaire : texte en octets, correction d'erreurs M (15 % de la surface peut être abîmée),
 * versions 1 à 6 (106 octets au plus, largement assez pour une adresse).
 * miroirQR(texte) rend { version, size, mask, get(x, y), svg(libellé) }. */
function miroirQR(text) {
  'use strict';
  // Par version, en correction M : octets de correction par bloc, nombre de blocs, octets de données
  const TAB = [null, [10, 1, 16], [16, 1, 28], [26, 1, 44], [18, 2, 64], [24, 2, 86], [16, 4, 108]];
  const bytes = new TextEncoder().encode(String(text));
  const ver = TAB.findIndex(t => t && t[2] - 2 >= bytes.length);
  if (ver < 0) throw new Error('Texte trop long pour ce QR code.');
  const [nEc, nBlk, nData] = TAB[ver], N = 17 + 4 * ver;

  // Corps fini GF(256) et reste de Reed-Solomon
  const EXP = [], LOG = [];
  for (let i = 0, x = 1; i < 255; i++) { EXP[i] = x; LOG[x] = i; x <<= 1; if (x & 256) x ^= 0x11d; }
  const mul = (a, b) => (a && b ? EXP[(LOG[a] + LOG[b]) % 255] : 0);
  let gen = [1];
  for (let i = 0; i < nEc; i++) { const g = new Array(gen.length + 1).fill(0); gen.forEach((c, j) => { g[j] ^= c; g[j + 1] ^= mul(c, EXP[i]); }); gen = g; }
  const ecOf = data => { const r = data.concat(new Array(nEc).fill(0)); for (let i = 0; i < data.length; i++) { const f = r[i]; if (f) gen.forEach((c, j) => { r[i + j] ^= mul(c, f); }); } return r.slice(data.length); };

  // Données : mode octet (0100), longueur, texte, fin, bourrage ; puis blocs entrelacés
  const bits = [], push = (v, k) => { for (let i = k - 1; i >= 0; i--) bits.push((v >> i) & 1); };
  push(4, 4); push(bytes.length, 8); bytes.forEach(b => push(b, 8)); push(0, Math.min(4, nData * 8 - bits.length));
  while (bits.length % 8) bits.push(0);
  const data = [];
  for (let i = 0; i < bits.length; i += 8) data.push(parseInt(bits.slice(i, i + 8).join(''), 2));
  for (let p = 0xec; data.length < nData; p ^= 0xec ^ 0x11) data.push(p);
  const len = Math.floor(nData / nBlk), short = nBlk - (nData % nBlk), blocks = [];
  for (let b = 0, at = 0; b < nBlk; b++) { const l = len + (b >= short ? 1 : 0); blocks.push(data.slice(at, at + l)); at += l; }
  const ecs = blocks.map(ecOf), out = [];
  for (let i = 0; i <= len; i++) for (const b of blocks) if (i < b.length) out.push(b[i]);
  for (let i = 0; i < nEc; i++) for (const e of ecs) out.push(e[i]);

  // Motifs fixes : trois repères, ligne de cadence, repère d'alignement, module noir ; places du format réservées
  const grid = Array.from({ length: N }, () => new Array(N).fill(0)), fix = Array.from({ length: N }, () => new Array(N).fill(false));
  const set = (x, y, v) => { if (x >= 0 && y >= 0 && x < N && y < N) { grid[y][x] = v ? 1 : 0; fix[y][x] = true; } };
  for (let i = 0; i < N; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
  const square = (cx, cy, r) => { for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) { const d = Math.max(Math.abs(dx), Math.abs(dy)); set(cx + dx, cy + dy, r === 4 ? d !== 2 && d !== 4 : d !== 1); } };
  square(3, 3, 4); square(N - 4, 3, 4); square(3, N - 4, 4);
  if (ver > 1) square(N - 7, N - 7, 2);
  const format = mask => {
    let r = mask; // correction M : 00, puis le numéro du masque
    for (let i = 0; i < 10; i++) r = (r << 1) ^ ((r >> 9) * 0x537);
    const f = ((mask << 10) | r) ^ 0x5412, bit = i => (f >> i) & 1;
    for (let i = 0; i <= 5; i++) set(8, i, bit(i));
    set(8, 7, bit(6)); set(8, 8, bit(7)); set(7, 8, bit(8));
    for (let i = 9; i < 15; i++) set(14 - i, 8, bit(i));
    for (let i = 0; i < 8; i++) set(N - 1 - i, 8, bit(i));
    for (let i = 8; i < 15; i++) set(8, N - 15 + i, bit(i));
    set(8, N - 8, 1);
  };
  format(0);
  // Octets posés en zigzag, deux colonnes à la fois, de droite à gauche
  let k = 0;
  for (let right = N - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let v = 0; v < N; v++) for (let j = 0; j < 2; j++) {
      const x = right - j, y = ((right + 1) & 2) === 0 ? N - 1 - v : v;
      if (fix[y][x]) continue;
      grid[y][x] = k < out.length * 8 ? (out[k >> 3] >> (7 - (k & 7))) & 1 : 0;
      k++;
    }
  }

  // Masque : celui qui laisse le moins de grandes zones unies et de faux repères
  const MASKS = [(x, y) => (x + y) % 2, (x, y) => y % 2, x => x % 3, (x, y) => (x + y) % 3, (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2,
    (x, y) => ((x * y) % 2) + ((x * y) % 3), (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2, (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2];
  const flip = m => { for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (!fix[y][x] && MASKS[m](x, y) === 0) grid[y][x] ^= 1; };
  const penalty = () => {
    let p = 0, dark = 0;
    const lines = [...grid, ...grid.map((_, x) => grid.map(r => r[x]))];
    for (const l of lines) {
      const s = l.join('');
      for (const run of s.match(/0{5,}|1{5,}/g) || []) p += run.length - 2;
      for (let i = 0; i + 11 <= N; i++) { const w = s.slice(i, i + 11); if (w === '10111010000' || w === '00001011101') p += 40; }
    }
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      dark += grid[y][x];
      if (x && y && grid[y][x] === grid[y][x - 1] && grid[y][x] === grid[y - 1][x] && grid[y][x] === grid[y - 1][x - 1]) p += 3;
    }
    return p + 10 * Math.floor(Math.abs((dark * 20) / (N * N) - 10));
  };
  let mask = 0, best = Infinity;
  for (let m = 0; m < 8; m++) { format(m); flip(m); const p = penalty(); flip(m); if (p < best) { best = p; mask = m; } }
  format(mask); flip(mask);

  return {
    version: ver, size: N, mask, get: (x, y) => grid[y][x],
    // Noir sur blanc avec la marge de 4 modules exigée par la norme, quel que soit le thème de l'appli
    svg(label) {
      const S = N + 8, safe = String(label || '').replace(/[&<>"]/g, c => '&#' + c.charCodeAt(0) + ';');
      let d = '';
      grid.forEach((row, y) => { for (let x = 0; x < N; x++) { if (!row[x]) continue; let w = 1; while (row[x + w]) w++; d += `M${x + 4} ${y + 4}h${w}v1h-${w}z`; x += w; } });
      return `<svg class="qr" viewBox="0 0 ${S} ${S}" role="img" aria-label="${safe}" shape-rendering="crispEdges"><path fill="#fff" d="M0 0h${S}v${S}H0z"/><path fill="#000" d="${d}"/></svg>`;
    },
  };
}
