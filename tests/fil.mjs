// Le vrai fil d'arrière-plan de Miroir (engineMain et ses modules), lancé dans Node sur une base en mémoire : mêmes messages,
// mêmes questions, mêmes erreurs que dans l'appli, sans navigateur. Sert aux milliers d'imports des tests de résistance.
import { existsSync, readFileSync } from 'node:fs';
import vm from 'node:vm';
import { memIDB, IDBKeyRange } from './idb.mjs';

const ROOT = process.env.MIROIR_ROOT ? new URL('file://' + process.env.MIROIR_ROOT.replace(/\/?$/, '/')) : new URL('..', import.meta.url), src = f => readFileSync(new URL(f, ROOT), 'utf8');
const FILES = ['lecture.js', 'engine.js', 'yt-engine.js', 'snap-engine.js', 'tt-engine.js', 'fb-engine.js', 'ms-engine.js', 'nf-engine.js', 'wa-engine.js', 'dc-engine.js'].filter(f => existsSync(new URL(f, ROOT))), FACT = `[${['youtube', 'snapchat', 'tiktok', 'facebook', 'messenger', 'netflix', 'whatsapp', 'discord'].slice(0, FILES.filter(f => /-engine/.test(f)).length).map(p => p + 'Engine')}]`; // une version d'avant la 5.7 n'a pas WhatsApp ; d'avant la 5.7.1, pas de lecture.js
const code = new vm.Script(FILES.map(src).join('\n') + `\n;engineMain(${FACT});`, { filename: 'fil' });
const GLOBALS = () => ({ TextDecoder, TextEncoder, TextDecoderStream, ReadableStream, TransformStream, DecompressionStream, CompressionStream, Response, Blob, File, console, crypto: globalThis.crypto, btoa, atob, IDBKeyRange, setTimeout, clearTimeout, structuredClone });
// Table des magasins : lue une fois dans le moteur, comme le fait la page
const page = vm.createContext(GLOBALS()); vm.runInContext(FILES.map(src).join('\n') + `\n;this.E = engineMain(${FACT});`, page);
export const E = page.E, STORES = page.E.STORES;
export const file = f => new File([f.buf], f.name);
// answers : { plan, account, parts, format, restore, profils, moi } → valeur ou fonction(question)
// « Qui es-tu ? » : ce que Miroir a deviné, sinon le premier nom de la liste
export const moi = q => q.list.map(x => ({ id: x.id, title: x.title, group: x.group, me: x.guess || x.names[0][0], join: !!(x.twin && x.twin.on) }));
// resume(t) : un fil neuf devant une copie de la base de t, comme l'appli, qui ouvre un nouveau fil à chaque import
export const resume = t => thread(memIDB(STORES, t.db.version, t.db));
export function thread(idb = memIDB(STORES)) {
  const wait = [], asked = [];
  class WorkerGlobalScope {}
  const self = new WorkerGlobalScope(), ctx = vm.createContext(Object.assign(GLOBALS(), { WorkerGlobalScope, self, indexedDB: idb }));
  let answers = {};
  const DEF = { plan: q => ({ modes: Object.fromEntries(q.groups.map(g => [g.key, 'full'])) }), account: () => 'test_public', parts: () => true, format: () => true, restore: () => true, profils: q => q.list.map(p => p.u), moi };
  self.postMessage = m => {
    if (m.type === 'ask') { asked.push(m.q); const a = m.q.kind in answers ? answers[m.q.kind] : DEF[m.q.kind]; setImmediate(() => self.onmessage({ data: { type: 'answer', id: m.id, value: typeof a === 'function' ? a(m.q) : a } })); }
    else if (m.type === 'done') wait.shift()({ res: m.res });
    else if (m.type === 'error') wait.shift()({ error: m.message, guard: m.guard });
  };
  code.runInContext(ctx);
  return { idb, db: idb.db, asked, task: (type, data = {}, a = {}) => new Promise(res => { answers = a; wait.push(res); self.onmessage({ data: { type, ...data } }); }), import(files, a) { return this.task('import', { files: files.map(file) }, a); } };
}
