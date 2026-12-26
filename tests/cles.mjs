// Toutes les phrases à traduire, relevées dans le code lui-même : $t`…`, $t('…'), $k('…'), et les deux formes données à pl, word et kvn.
// Petit lecteur de JavaScript (textes, gabarits imbriqués, expressions régulières, commentaires), sans dépendance.
const CALLS = new Set(['$t', '$k', 'pl', 'word', 'kvn']), WORD = /[\w$]/, BEFORE_RE = /(?:^|[(,=:[!&|?{};+\-*%~^<>]|=>|\b(?:return|typeof|case|in|of|delete|void|throw|new|else|do))\s*$/;
const cook = s => (0, eval)('`' + s.replace(/\\?`/g, '\\`').replace(/\\?\$(?=\{)/g, '\\$') + '`');
export function keysOf(src) {
  const out = new Map(); let i = 0, line = 1;
  const add = (k, l) => { if (!out.has(k)) out.set(k, l); };
  function str(q) { let s = ''; i++; while (src[i] !== q) { if (src[i] === '\\') s += src[i++]; s += src[i++]; } i++; return cook(s.replace(/\\(['"])/g, '$1')); }
  // Gabarit : ses morceaux réunis en une clé « … {0} … », ses expressions lues à leur tour
  function tpl(ctx) { let s = '', k = 0; i++; while (src[i] !== '`') { if (src[i] === '\\') { s += src[i++] + src[i++]; continue; } if (src[i] === '$' && src[i + 1] === '{') { i += 2; code('}', null, 0); s += `{${k++}}`; continue; } if (src[i] === '\n') line++; s += src[i++]; } i++; return cook(s); }
  // fn : la fonction dont on lit les arguments ; arg : le rang de l'argument
  function code(end, fn) {
    let arg = 0, tail = '';
    while (i < src.length) {
      const c = src[i], l = line;
      if (c === end) { i++; return; }
      if (c === '\n') { line++; i++; tail += ' '; continue; }
      if (c === '/' && src[i + 1] === '/') { while (i < src.length && src[i] !== '\n') i++; continue; }
      if (c === '/' && src[i + 1] === '*') { const e = src.indexOf('*/', i + 2); line += src.slice(i, e).split('\n').length - 1; i = e + 2; continue; }
      if (c === '/' && BEFORE_RE.test(tail)) { let cls = false; i++; while (cls || src[i] !== '/') { if (src[i] === '\\') i++; else if (src[i] === '[') cls = true; else if (src[i] === ']') cls = false; i++; } i++; while (/[a-z]/.test(src[i])) i++; tail += ')'; continue; }
      if (c === '"' || c === "'") { const s = str(c); if (fn && (fn[0] === '$' || arg > 0) && s && !/[=!]==?\s*$/.test(tail)) add(s, l); tail += ')'; continue; }
      if (c === '`') { const t = /(?:^|[^\w$.])\$t$/.test(tail), s = tpl(); if (t) add(s, l); tail += ')'; continue; }
      if (c === '(' || c === '[' || c === '{') { const m = c === '(' && tail.match(/([\w$]+)$/), f = m && CALLS.has(m[1]) && !/function\s+[\w$]+$/.test(tail) ? m[1] : null; i++; const keep = c === '(' && !m ? fn : c === '[' && fn && fn[0] === '$' ? fn : f; code(c === '(' ? ')' : c === '[' ? ']' : '}', keep && !f ? [keep[0], keep[1]].join('') : keep); tail += c === '{' ? '}' : ')'; if (c === '{') tail = '}'; continue; }
      if (c === ',') arg++;
      tail = (tail + c).slice(-40); i++;
    }
  }
  code('', null);
  return out;
}
// Textes de index.html : data-t (contenu) et data-ta (aria-label)
export const pageKeys = html => [...[...html.matchAll(/<title>([^<]+)<\/title>/g)].map(m => m[1]), ...[...html.matchAll(/<(\w+)[^>]*\sdata-t(?:=""|(?=[\s>]))[^>]*>([^<]+)</g)].map(m => m[2]), ...[...html.matchAll(/<[^>]*\sdata-ta\s[^>]*?aria-label="([^"]+)"/g)].map(m => m[1])];
// Les textes anglais de l'appli : tous les en*.js de la page, dans l'ordre où elle les charge (découpés par plateforme depuis la 5.7.1)
export const EN_FILE = /^en(?:-\w+)?\.js$/;
export const scriptsOf = html => [...html.matchAll(/<script src="([^"]+)"/g)].map(m => m[1].replace(/^\.\//, ''));
export const enSource = read => scriptsOf(read('index.html')).filter(f => EN_FILE.test(f)).map(read).join('\n');
