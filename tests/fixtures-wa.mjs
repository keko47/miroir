// Discussions WhatsApp de test (5.7), calquées sur les formats réels d'Android et d'iPhone, en français et en anglais. Aucune donnée réelle.
// Un même monde (trois discussions, le hasard semé) s'écrit dans chaque format : les statistiques obtenues doivent être les mêmes.
import { deflateRawSync } from 'node:zlib';
import { makeZip } from './zip.mjs';

export const L = '\u200e', R = '\u200f', NB = '\u00a0', NN = '\u202f', BOM = '\ufeff';
export const ME = 'Robin Essai', LEA = 'Léa Martin', THEO = 'Théo', ZOE = 'Zoé 🌻', NUM = '+33 6 12 34 56 78', GROUP = 'Biarritz: on y va 🌊';
// Ce qui ne doit jamais entrer dans la base : positions, fiches de contact, noms de documents, options de sondage, adresse complète d'un lien
export const SECRETS = { lat: '43.4831519', lon: '-1.5586259', vcf: 'Docteur Secret', doc: 'Bulletin de paie SECRET', option: 'Hôtel Secret', lien: 'jeton-SECRET-42' };
const pad = x => String(x).padStart(2, '0'), S = SECRETS, MIN = 60000, HOUR = 3600000, DAY = 864e5;
export const at = (y, m, d, h = 12, mi = 0, s = 0) => new Date(y, m - 1, d, h, mi, s).getTime();
function rng(seed) { let s = seed; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; }

/* ---------- Le monde ----------
 * Un évènement : { tm, who, k, x } ; k : texte, photo, video, vocal, doc, sticker, contact, lieu, sondage, lien, retire (own : par toi), modif, sys, appel */
const SAY = ['On part à quelle heure demain ?', 'Ok', 'J\'arrive dans dix minutes, commandez sans moi', 'mdr', 'Trop bien 😂😂', 'Tu peux ramener la glacière ? Et des glaçons, c\'est-à-dire beaucoup', 'Non', 'Qui a les clés ?', 'C\'est réservé ❤️', 'Il pleut encore', 'On verra demain matin', 'Parfait, à ce soir', '👍', 'Je confirme : 12/03/2024 à 14:05, train de 9h', 'Deux lignes\nparce que voilà', 'Liste :\n- pain\n- lait\n\n- café'];
function talk(rand, who, t0, days, perDay) {
  const out = []; let w = 0;
  for (let d = 0; d < days; d++) {
    if (rand() < 0.25) continue;
    let t = t0 + d * DAY + Math.floor(rand() * 13) * HOUR;
    for (let k = Math.ceil(rand() * perDay); k > 0; k--) {
      t += Math.floor(rand() * rand() * 40) * MIN + Math.floor(rand() * 60) * 1000; if (rand() < 0.65) w = Math.floor(rand() * who.length);
      const q = rand(), e = { tm: t, who: who[w], k: 'texte', x: SAY[Math.floor(rand() * SAY.length)] };
      if (q < 0.05) Object.assign(e, { k: 'photo', x: rand() < 0.4 ? 'Regardez ça' : '' }); else if (q < 0.07) Object.assign(e, { k: 'video', x: '' }); else if (q < 0.1) Object.assign(e, { k: 'vocal', x: '' }); else if (q < 0.12) Object.assign(e, { k: 'sticker', x: '' }); else if (q < 0.13) Object.assign(e, { k: 'doc', x: '' }); else if (q < 0.145) Object.assign(e, { k: 'lien', x: '' }); else if (q < 0.16) Object.assign(e, { k: 'retire', x: '' }); else if (q < 0.18) e.k = 'modif';
      out.push(e);
    }
  }
  return out;
}
export function world(o = {}) {
  const r = rng(o.seed || 11), t0 = o.from || at(2024, 3, 2, 8), days = o.days || 240, per = o.per || 14, one = (tm, who, k, x) => ({ tm, who, k, x: x || '' });
  const g = [one(t0 - 2 * DAY, '', 'sys', 'crypt'), one(t0 - 2 * DAY + 1000, '', 'sys', 'cree'), one(t0 - 2 * DAY + MIN, '', 'sys', 'ajoute'), ...talk(r, [ME, LEA, THEO, ZOE, NUM, LEA, LEA], t0, days, per), one(t0 + days * DAY, THEO, 'sondage'), one(t0 + days * DAY + MIN, ZOE, 'contact'), one(t0 + days * DAY + 2 * MIN, LEA, 'lieu'), one(t0 + days * DAY + 3 * MIN, '', 'sys', 'nom'), one(t0 + days * DAY + 9 * MIN, '', 'sys', 'parti')];
  const p = [one(t0 - 3 * DAY, '', 'sys', 'crypt'), ...talk(r, [ME, LEA, LEA], t0 + 3 * DAY, days, Math.ceil(per * 0.7)), one(t0 + days * DAY + 5 * DAY, ME, 'retire'), one(t0 + days * DAY + 5 * DAY + 5 * MIN, '', 'appel'), one(t0 + days * DAY + 5 * DAY + 7 * MIN, LEA, 'texte', 'Tu as essayé d\'appeler ?')];
  const n = [one(t0 + 10 * DAY, '', 'sys', 'crypt'), ...talk(r, [NUM, ME], t0 + 10 * DAY, Math.ceil(days / 6), 5)];
  const sort = X => X.map((e, i) => [e, i]).sort((a, b) => a[0].tm - b[0].tm || a[1] - b[1]).map(x => x[0]);
  return { group: { title: GROUP, g: 1, L: sort(g) }, lea: { title: LEA, L: sort(p) }, num: { title: NUM, L: sort(n) } };
}

/* ---------- Les formats ----------
 * head(date) : l'en-tête d'une ligne ; w : les mots de WhatsApp dans cette langue ; ios : crochets, secondes, et une marque invisible devant tout ce que WhatsApp écrit */
const FRW = { joint: '(fichier joint)', tag: 'pièce jointe : ', omis: '<Médias omis>', modif: '<Ce message a été modifié>', del: 'Ce message a été supprimé', mine: 'Vous avez supprimé ce message', call: 'Appel vocal manqué', loc: 'position : ', poll: ['SONDAGE :', 'OPTION : ', 'votes'], io: { photo: 'image absente', video: 'vidéo absente', vocal: 'audio omis', sticker: 'sticker omis', doc: 'document manquant', contact: 'fiche contact omise' },
  sys: { crypt: 'Les messages et les appels sont chiffrés de bout en bout. Aucun tiers, pas même WhatsApp, ne peut les lire ni les écouter. Appuyez pour en savoir plus.', cree: `Vous avez créé le groupe "${GROUP}"`, ajoute: `Vous avez ajouté ${LEA}`, nom: `${ZOE} a changé le nom du groupe de "Vacances: 2024" à "${GROUP}"`, parti: `${NUM} a quitté le groupe` }, file: t => `Discussion WhatsApp avec ${t}` };
const ENW = { joint: '(file attached)', tag: 'attached: ', omis: '<Media omitted>', modif: '<This message was edited>', del: 'This message was deleted', mine: 'You deleted this message', call: 'Missed voice call', loc: 'location: ', poll: ['POLL:', 'OPTION: ', 'votes'], io: { photo: 'image omitted', video: 'video omitted', vocal: 'audio omitted', sticker: 'sticker omitted', doc: 'document omitted', contact: 'Contact card omitted' },
  sys: { crypt: 'Messages and calls are end-to-end encrypted. Only people in this chat can read, listen to, or share them. Learn more.', cree: `You created group "${GROUP}"`, ajoute: `You added ${LEA}`, nom: `${ZOE} changed the group name from "Vacances: 2024" to "${GROUP}"`, parti: `${NUM} left` }, file: t => `WhatsApp Chat with ${t}` };
const h12 = d => (d.getHours() % 12 || 12), ap = d => (d.getHours() < 12 ? 'AM' : 'PM'), hm = d => `${pad(d.getHours())}:${pad(d.getMinutes())}`, hms = d => `${hm(d)}:${pad(d.getSeconds())}`, dmy = d => `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`, us = d => `${d.getMonth() + 1}/${d.getDate()}/${pad(d.getFullYear() % 100)}`, iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const FMT = {
  androidFR: { w: FRW, head: d => `${dmy(d)}, ${hm(d)} - ` }, androidFRa: { w: FRW, head: d => `${dmy(d)} à ${hm(d)} - ` }, androidEN: { w: ENW, head: d => `${dmy(d)}, ${hm(d)} - ` },
  androidUS: { w: ENW, head: d => `${us(d)}, ${h12(d)}:${pad(d.getMinutes())}${NN}${ap(d)} - ` }, androidAU: { w: ENW, head: d => `${dmy(d)}, ${h12(d)}:${pad(d.getMinutes())} ${ap(d).toLowerCase()} - ` }, androidISO: { w: ENW, head: d => `${iso(d)}, ${hm(d)} - ` }, androidCA: { w: FRW, head: d => `${iso(d)} ${pad(d.getHours())} h ${pad(d.getMinutes())} - ` },
  iphoneFR: { w: FRW, ios: 1, head: d => `[${dmy(d)} ${hms(d)}] ` }, iphoneFRv: { w: FRW, ios: 1, head: d => `[${dmy(d)}, ${hms(d)}] ` }, iphoneUS: { w: ENW, ios: 1, head: d => `[${us(d)}, ${h12(d)}:${pad(d.getMinutes())}:${pad(d.getSeconds())}${NN}${ap(d)}] ` }, iphoneISO: { w: ENW, ios: 1, head: d => `[${iso(d)}, ${hms(d)}] ` },
};
const AND = { photo: ['IMG', 'jpg'], video: ['VID', 'mp4'], vocal: ['PTT', 'opus'], sticker: ['STK', 'webp'], doc: ['DOC', 'pdf'] }, IOS = { photo: ['PHOTO', 'jpg'], video: ['VIDEO', 'mp4'], vocal: ['AUDIO', 'opus'], sticker: ['STICKER', 'webp'] };
/* Une discussion écrite dans un format. o.media : 'joint' (avec les médias) ou 'omis' ; o.crlf ; o.names : { auteur: autre nom } ; o.marks : false, sans caractères invisibles.
 * Rend { text, files: [[nom, octets]] } */
export function write(conv, fmt, o = {}) {
  const F = FMT[fmt], w = F.w, out = [], files = [], nm = x => (o.names && o.names[x]) || x, M = o.marks === false ? '' : L; let i = 0;
  for (const e of conv.L) {
    const d = new Date(e.tm), day = `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}`, who = nm(e.who); i++;
    const line = (body, mark) => out.push(F.ios ? `${mark ? M : ''}${F.head(d)}${who || nm(conv.title)}: ${mark ? M : ''}${body}` : `${F.head(d)}${who ? who + ': ' : ''}${body}`);
    if (e.k === 'sys') { line(w.sys[e.x], 1); continue; }
    if (e.k === 'texte') { line(e.x); continue; }
    if (e.k === 'modif') { line(`${e.x}${F.ios ? ' ' + M : ' '}${w.modif}`); continue; }
    if (e.k === 'retire') { line((e.who === ME ? w.mine : w.del) + (F.ios ? '.' : ''), 1); continue; }
    if (e.k === 'appel') { line(w.call, 1); continue; }
    if (e.k === 'lien') { line(`https://www.example.org/page?id=${S.lien}${i}`); continue; }
    if (e.k === 'lieu') { line(`${w.loc}https://maps.google.com/?q=${S.lat},${S.lon}`, 1); continue; }
    if (e.k === 'sondage') { line(`${w.poll[0]}\nOn mange où ?\n${w.poll[1]}${S.option} (3 ${w.poll[2]})\n${w.poll[1]}Chez Théo (0 ${w.poll[2]})`, 1); continue; }
    if (o.media === 'omis') { if (F.ios) line(`${e.k === 'doc' ? `${S.doc}.pdf • ${M}2 pages ${M}` : ''}${w.io[e.k]}${e.x ? '\n' + e.x : ''}`, 1); else line(w.omis + (e.x ? '\n' + e.x : '')); continue; }
    const f = e.k === 'contact' ? (F.ios ? `${String(i).padStart(8, '0')}-${S.vcf}.vcf` : `${S.vcf}.vcf`) : F.ios ? (IOS[e.k] ? `${String(i).padStart(8, '0')}-${IOS[e.k][0]}-${iso(d)}-${hms(d).replace(/:/g, '-')}.${IOS[e.k][1]}` : `${String(i).padStart(8, '0')}-${S.doc}.pdf`) : `${AND[e.k][0]}-${day}-WA${String(i % 10000).padStart(4, '0')}.${AND[e.k][1]}`;
    files.push([f, { photo: 180000, video: 9000000, vocal: 24000, sticker: 30000, doc: 400000, contact: 300 }[e.k]]);
    if (F.ios) line(`${e.k === 'doc' ? `${S.doc}.pdf • ${M}2 pages ${M}` : ''}<${w.tag}${f}>${e.x ? '\n' + e.x : ''}`, 1); else line(`${M}${f} ${w.joint}${e.k === 'doc' ? '\n' + S.doc + '.pdf' : e.x ? '\n' + e.x : ''}`);
  }
  return { text: out.join(o.crlf ? '\r\n' : '\n') + (o.crlf ? '\r\n' : '\n'), files };
}
const safe = t => t.replace(/[:/\\?*]/g, '');
export const txt = (conv, fmt, o = {}) => ({ name: o.name || (FMT[fmt].ios ? '_chat.txt' : FMT[fmt].w.file(safe((o.names && o.names[conv.title]) || conv.title)) + '.txt'), buf: Buffer.from((o.bom ? BOM : '') + write(conv, fmt, { media: 'omis', ...o }).text, 'utf8') });
/* Le ZIP de WhatsApp. Les médias y sont rangés sans compression, comme les vrais ; leur contenu est du bruit. o.size : octets par média (défaut : 40) */
export function zip(conv, fmt, o = {}) {
  const w = write(conv, fmt, { media: 'joint', ...o }), ios = FMT[fmt].ios, base = ios ? `WhatsApp Chat - ${safe(conv.title)}` : FMT[fmt].w.file(safe((o.names && o.names[conv.title]) || conv.title));
  const noise = n => Buffer.from(Array.from({ length: n }, (_, i) => (i * 7919 + 13) % 251)), text = [ios ? '_chat.txt' : base + '.txt', w.text];
  return { name: o.name || base + '.zip', buf: makeZip([text, ...(o.media === 'omis' ? [] : w.files.map(([n]) => [n, noise(o.size || 40)]))]), files: w.files };
}
/* Un ZIP énorme sans l'écrire : le texte et le sommaire sont vrais, les médias annoncent leur poids sans exister. Le fichier note chaque lecture :
 * une seule plage dans un média et le test le voit. sizes : poids des médias, en octets. Rend { file, reads, zones } */
export function heavy(conv, fmt, sizes, o = {}) {
  const w = write(conv, fmt, { media: 'joint', ...o }), txtB = Buffer.from(w.text, 'utf8'), comp = deflateRawSync(txtB), crcT = new Uint32Array(256).map((_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; }); let crc = -1; for (const b of txtB) crc = crcT[(crc ^ b) & 255] ^ (crc >>> 8); crc = (crc ^ -1) >>> 0;
  const base = FMT[fmt].ios ? `WhatsApp Chat - ${safe(conv.title)}` : FMT[fmt].w.file(safe(conv.title)), E = [[FMT[fmt].ios ? '_chat.txt' : base + '.txt', comp.length, txtB.length, crc, 8], ...sizes.map((n, i) => [`VID-20240312-WA${String(i).padStart(4, '0')}.mp4`, n, n, 0, 0])], parts = [], cds = []; let off = 0;
  for (const [name, cs, us, c, m] of E) {
    const nb = Buffer.from(name, 'utf8'), lh = Buffer.alloc(30), ch = Buffer.alloc(46);
    lh.writeUInt32LE(0x04034b50, 0); lh.writeUInt16LE(m, 8); lh.writeUInt32LE(c, 14); lh.writeUInt32LE(cs, 18); lh.writeUInt32LE(us, 22); lh.writeUInt16LE(nb.length, 26);
    ch.writeUInt32LE(0x02014b50, 0); ch.writeUInt16LE(0x800, 8); ch.writeUInt16LE(m, 10); ch.writeUInt32LE(c, 16); ch.writeUInt32LE(cs, 20); ch.writeUInt32LE(us, 24); ch.writeUInt16LE(nb.length, 28); ch.writeUInt32LE(off, 42);
    parts.push([off, Buffer.concat([lh, nb, ...(m ? [comp] : [])])]); cds.push(ch, nb); off += 30 + nb.length + cs;
  }
  const cd = Buffer.concat(cds), eo = Buffer.alloc(22); eo.writeUInt32LE(0x06054b50, 0); eo.writeUInt16LE(E.length, 8); eo.writeUInt16LE(E.length, 10); eo.writeUInt32LE(cd.length, 12); eo.writeUInt32LE(off, 16); parts.push([off, Buffer.concat([cd, eo])]);
  const size = off + cd.length + 22, reads = [], first = parts[1] ? parts[1][0] + parts[1][1].length : size;
  const bytes = (a, b) => { const out = Buffer.alloc(b - a); for (const [at0, buf] of parts) { const x = Math.max(a, at0), y = Math.min(b, at0 + buf.length); if (x < y) buf.copy(out, x - a, x - at0, y - at0); } return new Uint8Array(out); };
  const slice = (a = 0, b = size) => { a = Math.max(0, a); b = Math.min(size, b); return { size: b - a, arrayBuffer: async () => { reads.push([a, b]); return bytes(a, b).buffer; }, stream: () => { reads.push([a, b]); let p = a; return new ReadableStream({ pull(c) { if (p >= b) return c.close(); const q = Math.min(b, p + 65536); c.enqueue(bytes(p, q)); p = q; } }); }, slice: (x = 0, y = b - a) => slice(a + x, Math.min(b, a + y)) }; };
  return { file: Object.assign(slice(), { name: base + '.zip', slice }), reads, medias: [first, off], textSize: comp.length, size };
}
// Trois discussions dans une langue, telles qu'un téléphone les exporte : le groupe avec ses médias, les deux autres sans
export const phone = (W = world(), lang = 'fr') => (lang === 'fr' ? [zip(W.group, 'androidFR'), txt(W.lea, 'androidFR'), txt(W.num, 'androidFR')] : [zip(W.group, 'androidUS'), txt(W.lea, 'androidUS'), txt(W.num, 'androidUS')]);

/* Discussions piégées : du HTML dans les noms, le titre, les messages, les légendes, les sites, l'objet du groupe et les noms de médias ; des auteurs « __proto__ » et « constructor » */
export function waXss(X) {
  const who = [X, '__proto__', 'constructor', LEA], rows = [], file = X.replace(/\//g, '∕'), t0 = at(2025, 2, 3, 9);
  rows.push('03/02/2025, 08:59 - Les messages et les appels sont chiffrés de bout en bout.', `03/02/2025, 08:59 - ${X} a créé le groupe "${X}"`);
  for (let i = 0; i < 260; i++) {
    const d = new Date(t0 + i * 5 * HOUR + (i % 7) * MIN), w = who[i % 4], txt = i % 9 === 1 ? `${L}IMG-20250203-WA${String(i).padStart(4, '0')}.jpg (fichier joint)\n${X}` : i % 9 === 4 ? `https://${X}.exemple.fr/${X}` : i % 9 === 6 ? `${X}\n${X} ?` : `Message ${i} ${X} 😂`;
    rows.push(`${dmy(d)}, ${hm(d)} - ${w}: ${txt}`);
  }
  const text = rows.join('\n') + '\n';
  return [{ name: 'Discussion WhatsApp avec groupe.zip', buf: makeZip([[`Discussion WhatsApp avec ${file}.txt`, text], [`IMG-${file}.jpg`, 'x'], ['__proto__', 'x'], ['PTT-20250203-WA0001.opus', 'x']]) },
    { name: '_chat.txt', buf: Buffer.from(rows.slice(2).filter(l => /^\d/.test(l)).map(l => l.replace(/ - (?:__proto__|constructor): /, ' - ' + LEA + ': ')).join('\n') + '\n') }];
}
