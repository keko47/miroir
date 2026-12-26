// Chromium pour toutes les suites (depuis la 5.7.1). Playwright : la variable PLAYWRIGHT_MODULE (chemin de son index.mjs), sinon le module installé.
// Les suites attendent souvent un temps fixe (« 200 ms, l'écran s'est redessiné ») : vrai sur un ordinateur libre, faux quand huit navigateurs
// travaillent de front. Ici, une attente fixe dure ce qui est écrit, puis vérifie que la page répond : une page qui met longtemps à rendre deux
// images de suite est une page ralentie, et l'attente se prolonge d'autant. Aucune vérification ne change, elles arrivent seulement au bon moment.
let pw; for (const m of [process.env.PLAYWRIGHT_MODULE, '/opt/npm-tools/node_modules/playwright/index.mjs', 'playwright'].filter(Boolean)) { try { pw = await import(m); break; } catch (e) { if (m === process.env.PLAYWRIGHT_MODULE) throw e; } }
if (!pw) throw new Error('Playwright introuvable : donne le chemin de son index.mjs dans PLAYWRIGHT_MODULE');
const FLUIDE = 90; // ms : deux images de suite, au pire, sur une page qui n'est pas ralentie
// Mesuré d'ici, car l'horloge de la page est souvent figée par le test. Page fermée, rechargée ou qui ne dessine plus : rien à attendre
async function lag(page) {
  const t = performance.now(), drawn = await page.evaluate(() => new Promise(r => { requestAnimationFrame(() => requestAnimationFrame(() => r(true))); setTimeout(() => r(false), 2500); })).catch(() => false);
  return drawn ? performance.now() - t : 0;
}
let done = false;
function patient(page) {
  if (done || !page) return; done = true;
  const proto = Object.getPrototypeOf(page), sleep = proto.waitForTimeout;
  proto.waitForTimeout = async function (ms) { await sleep.call(this, ms); for (let k = 0, l; k < 20 && (l = await lag(this)) > FLUIDE; k++) await sleep.call(this, Math.min(1500, Math.max(ms, l))); };
}
export const chromium = {
  async launchPersistentContext(...a) { const ctx = await pw.chromium.launchPersistentContext(...a); patient(ctx.pages()[0]); ctx.setDefaultTimeout(+process.env.MIROIR_ATTENTE || 120000); return ctx; }, // attente maximale : un import lourd peut retenir la page longtemps
  async launch(...a) { const b = await pw.chromium.launch(...a), p = await b.newPage(); patient(p); await p.context().close(); return b; },
};
