// Les sauvegardes figées, une par version, restaurées par deux versions de Miroir : la base obtenue doit être la même, à l'octet près.
// Lancement : node tests/figees.mjs <dossier d'une version de référence>   (5.7.0 : comparée à la 5.6.0)
import { readFileSync, readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';

const SAVES = new URL('sauvegardes/', import.meta.url), files = readdirSync(SAVES).filter(f => f.endsWith('.miroir')).sort();
if (process.env.MIROIR_FIGEES) {
  // Une version seule (MIROIR_ROOT) : l'empreinte de la base après chaque restauration (« at », l'heure du calcul, mise à part), et ce que la restauration en dit
  const { thread, STORES } = await import('./fil.mjs'), out = [];
  for (const f of files) {
    const t = thread(), r = await t.task('restore', { file: new File([readFileSync(new URL(f, SAVES))], f), password: '' }, { restore: () => true }), h = createHash('sha256');
    for (const s of Object.keys(STORES).sort()) { const L = t.db.dump(s).filter(x => !(s === 'kv' && /^(lastBackup|persist)/.test(x.k))); if (L.length) h.update(s + JSON.stringify(L, (k, v) => (k === 'at' ? 0 : v && v.buffer ? [...v] : v))); } // un magasin vide (plateforme plus récente que la référence) ne compte pas
    out.push([f, r.error || '', r.res ? [r.res.records, r.res.fixed || 0, r.res.dropped || 0] : null, h.digest('hex')]);
  }
  console.log('RESULTAT' + JSON.stringify(out));
} else {
  const REF = process.argv[2]; if (!REF) throw new Error('Donne le dossier de la version de référence');
  const run = root => JSON.parse(execFileSync(process.execPath, [new URL(import.meta.url).pathname], { env: { ...process.env, MIROIR_FIGEES: '1', MIROIR_ROOT: root }, maxBuffer: 1e8 }).toString().split('RESULTAT')[1]);
  const a = run(REF), b = run(new URL('..', import.meta.url).pathname);
  assert.deepEqual(b, a); assert.ok(b.every(x => !x[1] && x[2][1] === 0 && x[2][2] === 0));
  console.log(`ok ${files.length} sauvegardes figées, de la ${files[0].slice(7, -7)} à la ${files[files.length - 1].slice(7, -7)} : restaurées sans perte ni écart, base identique à l'octet près`);
}
