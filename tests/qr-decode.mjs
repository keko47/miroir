// Lecteur de QR code minimal pour les tests, écrit à part de qr.js : il part de la grille (ou du SVG affiché), relit les deux copies
// du format, retire le masque, remet les blocs dans l'ordre, exige des syndromes de Reed-Solomon nuls, puis rend le texte.
// Versions 1 à 6, correction M, texte en octets : exactement ce que Miroir produit.
import assert from 'node:assert/strict';

const BLOCKS_M = { 1: [[16, 10]], 2: [[28, 16]], 3: [[44, 26]], 4: [[32, 18], [32, 18]], 5: [[43, 24], [43, 24]], 6: [[27, 16], [27, 16], [27, 16], [27, 16]] };
const FORMAT_M = [0x5412, 0x5125, 0x5e7c, 0x5b4b, 0x45f9, 0x40ce, 0x4f97, 0x4aa0]; // table de la norme (annexe C), correction M, masques 0 à 7
const gfMul = (a, b) => { let r = 0; for (; b; b >>= 1) { if (b & 1) r ^= a; a <<= 1; if (a & 256) a ^= 285; } return r; };

export function readQR(size, dark) {
  const ver = (size - 17) / 4, at = (x, y) => (dark(x, y) ? 1 : 0);
  assert.ok(BLOCKS_M[ver], 'version ' + ver);
  // Repères : les trois coins, bord compris
  for (const [ox, oy] of [[0, 0], [size - 7, 0], [0, size - 7]]) for (let y = 0; y < 7; y++) for (let x = 0; x < 7; x++) {
    const ring = x === 0 || y === 0 || x === 6 || y === 6, core = x >= 2 && x <= 4 && y >= 2 && y <= 4;
    assert.equal(at(ox + x, oy + y), ring || core ? 1 : 0, `repère ${ox},${oy}`);
  }
  // Format : bit de poids fort d'abord, lu autour du repère en haut à gauche, puis dans la seconde copie
  const c1 = [[0, 8], [1, 8], [2, 8], [3, 8], [4, 8], [5, 8], [7, 8], [8, 8], [8, 7], [8, 5], [8, 4], [8, 3], [8, 2], [8, 1], [8, 0]];
  const c2 = [...Array.from({ length: 7 }, (_, i) => [8, size - 1 - i]), ...Array.from({ length: 8 }, (_, i) => [size - 8 + i, 8])];
  const f1 = parseInt(c1.map(([x, y]) => at(x, y)).join(''), 2), f2 = parseInt(c2.map(([x, y]) => at(x, y)).join(''), 2);
  assert.equal(f1, f2, 'deux copies du format identiques');
  const mask = FORMAT_M.indexOf(f1);
  assert.ok(mask >= 0, 'format de correction M'); assert.equal(at(8, size - 8), 1, 'module noir');
  const inv = [(r, c) => (r + c) % 2 === 0, r => r % 2 === 0, (r, c) => c % 3 === 0, (r, c) => (r + c) % 3 === 0, (r, c) => ((r >> 1) + Math.floor(c / 3)) % 2 === 0,
    (r, c) => ((r * c) % 2) + ((r * c) % 3) === 0, (r, c) => (((r * c) % 2) + ((r * c) % 3)) % 2 === 0, (r, c) => (((r + c) % 2) + ((r * c) % 3)) % 2 === 0][mask];
  const ali = size - 7, reserved = (x, y) => x === 6 || y === 6 || (x < 9 && y < 9) || (x >= size - 8 && y < 9) || (x < 9 && y >= size - 8) || (ver > 1 && Math.abs(x - ali) <= 2 && Math.abs(y - ali) <= 2);
  let bits = '', up = true;
  for (let c = size - 1; c > 0; c -= 2) {
    if (c === 6) c--;
    for (let i = 0; i < size; i++) { const r = up ? size - 1 - i : i; for (const x of [c, c - 1]) if (!reserved(x, r)) bits += at(x, r) ^ (inv(r, x) ? 1 : 0); }
    up = !up;
  }
  const words = bits.match(/.{8}/g).map(b => parseInt(b, 2)), B = BLOCKS_M[ver], blocks = B.map(() => []);
  let p = 0;
  for (let i = 0; i < Math.max(...B.map(b => b[0])); i++) B.forEach((b, j) => { if (i < b[0]) blocks[j].push(words[p++]); });
  for (let i = 0; i < B[0][1]; i++) B.forEach((_, j) => blocks[j].push(words[p++]));
  // Une seule erreur de module donnerait un syndrome non nul
  blocks.forEach((bl, j) => { for (let k = 0, a = 1; k < B[j][1]; k++, a = gfMul(a, 2)) assert.equal(bl.reduce((s, w) => gfMul(s, a) ^ w, 0), 0, `bloc ${j}, syndrome ${k}`); });
  const data = blocks.flatMap((bl, j) => bl.slice(0, B[j][0])).map(w => w.toString(2).padStart(8, '0')).join('');
  assert.equal(data.slice(0, 4), '0100', 'mode octet');
  const len = parseInt(data.slice(4, 12), 2);
  return { text: Buffer.from(data.slice(12, 12 + len * 8).match(/.{8}/g).map(b => parseInt(b, 2))).toString('utf8'), version: ver, mask };
}
// Grille relue depuis le SVG affiché (tracés « M x y h largeur v1 … »), marge blanche de 4 modules vérifiée
export function readSVG(svg) {
  const S = +svg.match(/viewBox="0 0 (\d+) \1"/)[1], d = [...svg.matchAll(/<path fill="#000" d="([^"]+)"/g)].map(m => m[1]).join(''), on = new Set();
  for (const m of d.matchAll(/M(\d+) (\d+)h(\d+)v1h-(\d+)z/g)) { assert.equal(m[3], m[4]); for (let i = 0; i < +m[3]; i++) on.add(+m[1] + i + ',' + m[2]); }
  for (const k of on) { const [x, y] = k.split(',').map(Number); assert.ok(x >= 4 && y >= 4 && x < S - 4 && y < S - 4, 'marge de 4 modules'); }
  return readQR(S - 8, (x, y) => on.has(x + 4 + ',' + (y + 4)));
}
