// Textes à traduire de la page du site : data-h (tout le contenu de l'élément, balises comprises), data-ta (aria-label), titre et description.
// Mêmes clés que site.js dans le navigateur : toute espace, insécable ou non, devient une espace simple.
export const net = s => s.replace(/&nbsp;/g, ' ').replace(/=""/g, '').replace(/\s+/g, ' ').trim();
export function blocs(html) {
  const out = [html.match(/<title>([^<]+)<\/title>/)[1], html.match(/<meta name="description" content="([^"]+)"/)[1]], src = html.replace(/<!--[\s\S]*?-->/g, m => ' '.repeat(m.length));
  for (const m of src.matchAll(/<([a-z][a-z0-9]*) data-h(?=[\s>])[^>]*>/g)) {
    const re = new RegExp(`<(/?)${m[1]}(?=[\\s>])[^>]*>`, 'g'); let d = 1, t; re.lastIndex = m.index + m[0].length;
    while (d && (t = re.exec(src))) d += t[1] ? -1 : 1;
    out.push(net(src.slice(m.index + m[0].length, t.index)));
  }
  for (const m of src.matchAll(/<[^>]*\sdata-ta\s[^>]*?aria-label="([^"]+)"/g)) out.push(m[1]);
  return [...new Set(out)];
}
