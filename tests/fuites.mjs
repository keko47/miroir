// Chasse aux fuites de langue dans la vraie appli (depuis la 5.6.0), pour tests/e2e-560.mjs.
//   marques : posé avant le chargement, entoure chaque phrase de en.js et des en-….js qui s'y ajoutent de ⟦ ⟧. Ce qui s'affiche hors des marques n'est donc pas passé par
//             le dictionnaire : un nom, une date, un nombre… ou un texte oublié.
//   releve  : tout le texte d'un écran hors des marques et hors des noms (.pii), info-bulles et libellés d'accessibilité compris
//   reste   : ce qu'il en reste une fois retirés dates, unités, noms de plateformes et tout ce qui vient mot pour mot de l'archive.
//             faits : textes de Miroir rangés en base en français ($k), à traduire à l'affichage ; en base ou non, ils n'ont pas à paraître
export const marques = () => {
  const mark = o => Object.fromEntries(Object.entries(o).map(([k, s]) => [k, s.split(/(\{\d+(?::h)?\})/).map((p, i) => (i % 2 || !/[A-Za-z]/.test(p) ? p : p.replace(/^(\s*)([\s\S]*?)(\s*)$/, '$1⟦$2⟧$3'))).join('')]));
  let D;
  Object.defineProperty(window, 'MIROIR_EN', { configurable: true, get: () => D, set(v) {
    D = new Proxy({}, { set: (o, f, part) => { o[f] = mark(part); return true; } }); Object.assign(D, v);
  } });
};
export const releve = (page, sel = 'body') => page.evaluate(sel => {
  document.querySelectorAll('#main details, .sheet.on details').forEach(d => { d.open = true; });
  for (let i = 0; i < 40; i++) { const b = document.querySelector('.sheet.on .more[data-mv="all"], #main .more[data-mv="all"]'); if (!b) break; b.click(); }
  const out = new Set(), strip = (v, st) => { let s = ''; for (const c of v) { if (c === '⟦') st.d++; else if (c === '⟧') st.d--; else if (!st.d) s += c; } return s.replace(/\s+/g, ' ').trim(); };
  for (const root of document.querySelectorAll(sel)) {
    const st = { d: 0 }, w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    while (w.nextNode()) { const n = w.currentNode, e = n.parentElement; if (/SCRIPT|STYLE/.test(e.tagName) || e.matches('.hd')) continue; const s = strip(n.nodeValue, st); if (!e.closest('.pii, .mono, .av') && /[A-Za-zÀ-ÿ]{2}/.test(s)) out.add(s); }
    for (const e of root.querySelectorAll('[aria-label], [title], [placeholder], [alt]')) { if (e.closest('.pii')) continue; for (const a of ['aria-label', 'title', 'placeholder', 'alt']) { const s = strip(e.getAttribute(a) || '', { d: 0 }); if (/[A-Za-zÀ-ÿ]{2}/.test(s)) out.add(s); } }
  }
  return [...out];
}, sel);
const DATE = /\b(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec|January|February|March|April|June|July|August|September|October|November|December|Sun|Mon|Tues|Wednes|Thurs|Fri|Satur)(?:day)?\b/g;
const NOM = /\b(?:YouTube Music|YouTube|Instagram|Snapchat|TikTok|Facebook|Messenger|WhatsApp|Netflix|Discord|Miroir|Meta|Marketplace|Spotlight|Android|iPhone|iPad|iOS|Chrome|Windows|Français|English|Langue|Language|AM|PM|min|km|KB|MB|GB|kB)\b/g;
export const reste = (L, db, faits = new Set()) => {
  const base = db.replace(/\\u([0-9a-f]{4})/gi, (m, h) => String.fromCharCode(parseInt(h, 16))).replace(/\\"/g, '"').replace(/\s+/g, ' ').toLowerCase(), out = [];
  for (const t of L) for (const p of t.split(/ · |, | → |[“”]|\(|\)/)) {
    const x = p.replace(DATE, ' ').replace(NOM, ' ').replace(/[\d\s.,:;!?…%×↗›+−–-]+/g, ' ').trim(), whole = p.replace(/^[\s:;.,!?…]+|[\s:;,…]+$/g, '').trim();
    if (/[A-Za-zÀ-ÿ]{2}/.test(x) && (!base.includes(whole.toLowerCase()) || faits.has(whole.toLowerCase()))) out.push(t);
  }
  return [...new Set(out)];
};
// Un bouton de chaque sorte, sur chaque écran et dans chaque fiche ouverte (deux niveaux). at reçoit le chemin suivi
const PASSE = '#btn-plat, #btn-settings, #btn-discreet, [data-v], [data-close], .more, [data-theme-set], [data-lang-set], [data-act="import"], [data-act="backup"], [data-act="wipe"], [data-act="restore"], [data-act="upd-check"], [href^="http"], [data-advanced]';
export async function fouille(page, { plat, go, settings, closeSheets, PLATS, VIEWS }, at) {
  const seen = new Set(), wait = ms => page.waitForTimeout(ms), nSheets = () => page.evaluate(() => document.querySelectorAll('.sheet.on').length);
  const kinds = sel => page.evaluate(([sel, PASSE]) => { const root = [...document.querySelectorAll(sel)].pop(), out = new Set(); if (!root) return []; for (const b of root.querySelectorAll('button, [role="button"], summary, label')) { if (b.matches(PASSE) || b.disabled || !b.getClientRects().length) continue; const s = Object.keys(b.dataset).filter(k => !/^(w|hh|mx|k|n|sorte)$/.test(k)).sort().map(k => k + (/^act$|tab|sort$|sec$|^dc(?:by|mes|clk|jump)$/.test(k) ? '=' + b.dataset[k] : '')).join(); if (s && !out.has(s)) { out.add(s); b.dataset.sorte = s; } } return [...out]; }, [sel, PASSE]);
  async function dig(nom, sel, depth) {
    for (const s of await kinds(sel)) {
      const id = nom.split('>')[0] + '>' + s; if (seen.has(id)) continue; seen.add(id); const n0 = await nSheets();
      if (!(await page.evaluate(([sel, s]) => { const r = [...document.querySelectorAll(sel)].pop(), b = r && [...r.querySelectorAll('[data-sorte]')].find(x => x.dataset.sorte === s); if (b) b.click(); return !!b; }, [sel, s]))) continue;
      await wait(400); await at(id);
      const ask = page.locator('.modal-wrap .btn').last(); if (await ask.count()) { await ask.click().catch(() => {}); await wait(250); continue; }
      if ((await nSheets()) > n0) { if (depth < 2) await dig(id, '.sheet.on', depth + 1); for (let i = 0; i < 6 && (await nSheets()) > n0; i++) { await page.evaluate(() => { const L = document.querySelectorAll('.sheet.on [data-close]'); if (L.length) L[L.length - 1].click(); }); await wait(330); } }
    }
  }
  for (const p of PLATS) for (const v of VIEWS) {
    await plat(page, p); await go(page, v); const T = v === 'accueil' ? 1 : Math.max(1, await page.locator('#main [role="tab"]').count());
    for (let i = 0; i < T; i++) { await closeSheets(page); await plat(page, p); await go(page, v); if (T > 1) { await page.locator('#main [role="tab"]').nth(i).click(); await wait(200); } const nom = `${p}-${v}-${i}`; await at(nom); await dig(nom, '#main', 0); }
  }
  await settings(page); if (await page.$('[data-act="advanced-on"]')) await page.click('[data-act="advanced-on"]'); await wait(500); await at('reglages'); await dig('reglages', '#main', 0);
  return seen.size;
}
