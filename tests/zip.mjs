// Petit écrivain de ZIP (méthode « deflate ») pour fabriquer des exports de test.
import { deflateRawSync, inflateRawSync } from 'node:zlib';

const CRC = new Uint32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) c = CRC[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

// entries : [[chemin, contenu (objet JSON, chaîne ou Buffer)], …] dans l'ordre voulu du sommaire
export function makeZip(entries) {
  const locals = [], centrals = [];
  let offset = 0;
  for (const [name, content] of entries) {
    const raw = Buffer.isBuffer(content) ? content : Buffer.from(typeof content === 'string' ? content : JSON.stringify(content, null, 1), 'utf8');
    const comp = deflateRawSync(raw);
    const nameB = Buffer.from(name, 'utf8');
    const crc = crc32(raw);
    const lh = Buffer.alloc(30);
    lh.writeUInt32LE(0x04034b50, 0); lh.writeUInt16LE(20, 4); lh.writeUInt16LE(0x800, 6); lh.writeUInt16LE(8, 8);
    lh.writeUInt32LE(crc, 14); lh.writeUInt32LE(comp.length, 18); lh.writeUInt32LE(raw.length, 22); lh.writeUInt16LE(nameB.length, 26);
    const ch = Buffer.alloc(46);
    ch.writeUInt32LE(0x02014b50, 0); ch.writeUInt16LE(20, 4); ch.writeUInt16LE(20, 6); ch.writeUInt16LE(0x800, 8); ch.writeUInt16LE(8, 10);
    ch.writeUInt32LE(crc, 16); ch.writeUInt32LE(comp.length, 20); ch.writeUInt32LE(raw.length, 24); ch.writeUInt16LE(nameB.length, 28);
    ch.writeUInt32LE(offset, 42);
    locals.push(lh, nameB, comp);
    centrals.push(ch, nameB);
    offset += 30 + nameB.length + comp.length;
  }
  const cd = Buffer.concat(centrals);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(entries.length, 8); end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(cd.length, 12); end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, cd, end]);
}
// L'inverse, pour un ZIP écrit par makeZip : [[chemin, Buffer], …]
export function readZip(buf) {
  const out = []; let p = buf.readUInt32LE(buf.length - 6);
  while (buf.readUInt32LE(p) === 0x02014b50) {
    const cs = buf.readUInt32LE(p + 20), nl = buf.readUInt16LE(p + 28), at = buf.readUInt32LE(p + 42), name = buf.toString('utf8', p + 46, p + 46 + nl), d = at + 30 + buf.readUInt16LE(at + 26) + buf.readUInt16LE(at + 28);
    out.push([name, inflateRawSync(buf.subarray(d, d + cs))]); p += 46 + nl;
  }
  return out;
}
