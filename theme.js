/* Miroir 5.7.1 — thème : sombre (par défaut), clair, ou automatique (celui de l'appareil).
 * Chargé dans l'en-tête de la page, avant la feuille de style : le bon thème est posé avant le premier affichage, y compris derrière
 * le code de verrouillage (les réglages rangés dans la base ne sont lus qu'après le code).
 * Le choix vit dans le stockage local du navigateur : il est propre à l'appareil et ne part jamais dans une sauvegarde. */
(() => {
  'use strict';
  const KEY = 'miroir-theme', root = document.documentElement;
  const mq = typeof window.matchMedia === 'function' ? window.matchMedia('(prefers-color-scheme: light)') : null;
  const BAR = { dark: '#000000', light: '#f3f0f8' };
  const clean = v => (v === 'light' || v === 'auto' ? v : 'dark');
  const read = () => { try { return clean(localStorage.getItem(KEY)); } catch (_) { return 'dark'; } };
  const meta = (name, v) => { const m = document.querySelector(`meta[name="${name}"]`); if (m) m.setAttribute('content', v); };
  let choice = read(), listener = null;
  // Thème réellement affiché. Sans préférence connue de l'appareil, « Automatique » reste sombre
  const now = () => (choice === 'light' || (choice === 'auto' && mq && mq.matches) ? 'light' : 'dark');
  function paint() {
    const t = now();
    root.dataset.theme = t;
    meta('theme-color', root.classList.contains('retro') ? BAR.dark : BAR[t]); // barre d'état du téléphone
    meta('color-scheme', t);
    if (listener) listener();
  }
  function set(v) {
    choice = clean(v);
    try { localStorage.setItem(KEY, choice); } catch (_) { /* stockage indisponible : le choix tient jusqu'à la fermeture */ }
    paint();
  }
  if (mq && mq.addEventListener) mq.addEventListener('change', () => { if (choice === 'auto') paint(); });
  // Miroir ouvert dans deux onglets : le choix fait dans l'un vaut pour l'autre
  window.addEventListener('storage', e => { if (e.key === KEY || e.key === null) { choice = read(); paint(); } });
  paint();
  self.miroirTheme = { get: () => choice, now, set, paint, onChange: fn => { listener = fn; } };
})();
