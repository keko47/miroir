/* Rattrapage — ce fichier n'est PAS chargé par le site vitrine.
 * Chez quelqu'un qui a déjà ouvert Miroir, son script hors ligne répond à toute page de /miroir/, site compris, avec la page de
 * l'appli. Cette page demande alors « app.js » ici, dans site/ : ce fichier réserve le dossier au site (sw.js), puis recharge.
 * Cela n'arrive qu'une fois par navigateur, et rien n'est changé dans l'appli. */
(() => {
  'use strict';
  const KEY = 'miroir-site-rattrapage', here = location.pathname.replace(/[^/]*$/, '');
  document.body.style.visibility = 'hidden';
  const giveUp = () => {
    document.body.textContent = '';
    const a = document.createElement('a');
    a.href = '../'; a.textContent = document.documentElement.lang === 'en' ? 'Open Miroir' : 'Ouvrir Miroir';
    document.body.append(a);
    document.body.style.visibility = '';
  };
  let tries = 0;
  try { tries = +sessionStorage.getItem(KEY) || 0; sessionStorage.setItem(KEY, tries + 1); } catch (_) { tries = 0; }
  if (tries > 2 || !('serviceWorker' in navigator)) { giveUp(); return; }
  navigator.serviceWorker.register(here + 'sw.js', { scope: here }).then(reg => new Promise(ok => {
    if (reg.active) return ok();
    const w = reg.installing || reg.waiting;
    w.addEventListener('statechange', () => { if (w.state === 'activated') ok(); });
  })).then(() => location.reload()).catch(giveUp);
})();
