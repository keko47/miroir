// Met la démo à jour d'après l'appli : à relancer quand style.css, kit.js, geste.js, i18n.js ou en.js changent (node site/maj-demo.mjs).
//   kit.js, geste.js et i18n.js : copies exactes, pour que ce dossier reste publiable seul ;
//   kit-en.js : les phrases anglaises de kit.js et geste.js, prises dans le en.js de l'appli ;
//   demo.css : les règles de style.css dont la démo a besoin, limitées à .mi pour ne rien changer au reste du site.
// « node site/maj-demo.mjs --verifie » ne modifie rien et échoue si la démo n'est plus à jour (lancé par les tests).
import { readFileSync, writeFileSync } from 'node:fs';
import vm from 'node:vm';
import { enSource, keysOf } from '../tests/cles.mjs';
const here = f => new URL(f, import.meta.url), src = f => readFileSync(here(f), 'utf8');

// La page de l'appli et le téléphone de la démo ne portent pas les mêmes noms
const IDS = { '#top': '.d-top', '#main': '.d-main', '#nav': '.d-nav', '#switch': '.d-switch', '#toast': '.d-toast', '#btn-plat': '.plat-pill' };
const used = new Set((src('demo.js') + src('../kit.js') + src('../geste.js')).match(/[\w-]+/g));
for (const [k, a, b] of [['h', 0, 11], ['r', 1, 3], ['q', 0, 4]]) for (let i = a; i <= b; i++) used.add(k + i); // avatars, podium, chaleur : classes composées par le code
for (const [, id] of src('../style.css').matchAll(/\.p-(\w+) \{ --pa/g)) used.add('p-' + id); // teinte de chaque plateforme, composée elle aussi

function blocks(css) {
  const out = []; let i = 0;
  while (i < css.length) {
    const o = css.indexOf('{', i); if (o < 0) break;
    let d = 1, j = o + 1; while (d) { const c = css[j++]; if (c === '{') d++; else if (c === '}') d--; }
    out.push([css.slice(i, o).trim(), css.slice(o + 1, j - 1).trim()]); i = j;
  }
  return out;
}
function split(sel) { const L = []; let d = 0, s = ''; for (const c of sel) { if (c === '(' || c === '[') d++; else if (c === ')' || c === ']') d--; if (c === ',' && !d) { L.push(s.trim()); s = ''; } else s += c; } return L.concat(s.trim()); }
function selector(s) {
  s = s.replace(/^:root:not\(\.retro\) /, '').replace(/:not\(\.reg\)/g, ''); // la démo n'a ni terminal vert, ni écran Réglages
  if (/data-theme|\.retro|html|::-webkit-details|:root\.|body\.(?!discreet)|^\*|^body$/.test(s)) return '';
  for (const [a, b] of Object.entries(IDS)) s = s.replaceAll(a, b);
  if (/#[a-z]/i.test(s) || !(s.match(/\.[a-z][\w-]*/gi) || []).every(c => used.has(c.slice(1)))) return '';
  if (s === ':root') return '.mi';
  if (/^(?::is\()?\[data-plat/.test(s)) return `.mi${s}, .mi ${s}`; // le téléphone entier, ou une ligne de la liste des plateformes
  if (s.startsWith('body.discreet')) return '.mi.discreet' + s.slice(13);
  return '.mi ' + s;
}
const names = new Set();
function rules(css, indent = '') {
  let out = '';
  for (let [head, body] of blocks(css)) {
    if (head.startsWith('@keyframes')) { const k = head.slice(11).trim(); names.add(k); out += `${indent}@keyframes mi-${k} { ${body.replace(/\s+/g, ' ')} }\n`; continue; }
    if (head.startsWith('@')) {
      if (/dvh|prefers-reduced-motion: reduce/.test(head)) continue;
      head = head.replace(/@media \((m(?:in|ax)-width: \d+px)\)/, '@container ($1)'); // la largeur du téléphone, pas celle de la page
      const r = rules(body, indent + '  ');
      if (r) out += `${indent}${head} {\n${r}${indent}}\n`;
      continue;
    }
    const L = split(head).map(selector).filter(Boolean);
    if (!L.length) continue;
    body = body.replace(/--safe-\w: env[^;]+;\s*/g, '').replace(/color-scheme: dark;\s*/, '').replace(/position: fixed/g, 'position: absolute').replace(/\s*\n\s*/g, ' ');
    out += `${indent}${L.join(', ')} { ${body} }\n`;
  }
  return out;
}
let css = rules(src('../style.css').replace(/\/\*[\s\S]*?\*\//g, ''));
css = css.replace(/(animation: )([\w-]+)/g, (m, a, k) => (names.has(k) ? a + 'mi-' + k : m));
const kept = new Set([...css.matchAll(/animation: mi-([\w-]+)/g)].map(m => m[1]));
css = css.replace(/^@keyframes mi-([\w-]+) .*\n/gm, (m, k) => (kept.has(k) ? m : ''));
css = '/* Produit par maj-demo.mjs à partir de ../style.css : ne pas modifier ici. Les ajouts propres à la démo sont dans style.css (site). */\n' + css;

// Phrases communes : celles que kit.js et geste.js demandent, avec leur anglais de l'appli
const box = vm.createContext({}); vm.runInContext('var self = this;' + enSource(f => src('../' + f)), box);
const EN = new Map(Object.values(box.MIROIR_EN).flatMap(o => Object.entries(o))), keys = [...new Set(['kit.js', 'geste.js'].flatMap(f => [...keysOf(src('../' + f)).keys()]))].filter(k => EN.has(k));
const kitEN = "/* Produit par maj-demo.mjs à partir de ../en.js : ne pas modifier ici. Textes anglais de kit.js et geste.js. */\nObject.assign(self.MIROIR_EN, { 'kit.js': {\n" + keys.map(k => `  ${JSON.stringify(k)}: ${JSON.stringify(EN.get(k))},\n`).join('') + '} });\n';

const files = { 'demo.css': css, 'kit.js': src('../kit.js'), 'geste.js': src('../geste.js'), 'i18n.js': src('../i18n.js'), 'kit-en.js': kitEN }, late = [];
for (const [f, t] of Object.entries(files)) {
  let cur = ''; try { cur = src(f); } catch (_) { /* pas encore là */ }
  if (cur === t) continue;
  if (process.argv.includes('--verifie')) late.push(f); else { writeFileSync(here(f), t); console.log('mis à jour :', f); }
}
if (late.length) { console.error(`Démo en retard sur l'appli (${late.join(', ')}) : lance « node site/maj-demo.mjs ».`); process.exit(1); }
