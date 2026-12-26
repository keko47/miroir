/* Miroir 5.7.1 — langues : français ou anglais, au choix ou d'après le navigateur.
 * Le français reste écrit dans le code, là où il s'affiche : $t`Il reste ${n(k)} fichiers` ou $t('Fermer'). En français, $t rend ce texte tel quel.
 * En anglais, il cherche sa traduction dans en.js, où chaque phrase a pour clé sa version française : « Il reste {0} fichiers ».
 * Une clé sans traduction reste en français plutôt que de casser l'écran ; les tests (tests/unit-560.mjs) refusent qu'il en existe une.
 *   Dans une traduction : {0} la valeur, {0|file|files} l'accord, {0:h} une heure de la journée (14 → 2 PM).
 *   $t('Séries‖tv') : même mot français, autre sens. Ce qui suit ‖ ne s'affiche jamais, il distingue seulement les deux traductions.
 *   $k : ne traduit rien, signale seulement une phrase traduite plus tard ($k('like donné') dans une liste que lira pl ou word).
 *   $x : même travail pour un texte arrivé tout fait du fil d'arrière-plan ou de la base. Eux ne parlent que français : la base et les
 *   sauvegardes sont les mêmes, à l'octet près, dans les deux langues.
 * Le choix vit dans le stockage local, comme le thème : il est propre à l'appareil et ne part jamais dans une sauvegarde. */
function miroirI18n(env) {
  'use strict';
  const KEY = 'miroir-langue', { root, store, nav } = env;
  const clean = v => (v === 'fr' || v === 'en' ? v : 'auto');
  const read = () => { try { return clean(store().getItem(KEY)); } catch (_) { return 'auto'; } };
  // « Automatique » : français pour un navigateur francophone, ou qui ne dit rien ; anglais pour tous les autres
  const guess = () => { const l = String((nav && nav.language) || ''); return !l || /^fr\b/i.test(l) ? 'fr' : 'en'; };
  let choice = read(), lang = choice === 'auto' ? guess() : choice;
  const kept = [], subs = [], missing = new Set();

  /* ---------- Dictionnaire ---------- */
  let dico = null;
  // Rangé par fichier dans en.js, pour s'y retrouver ; ici, une seule table
  function words() {
    if (dico) return dico;
    const all = env.en(); if (!all) return new Map(); // en.js pas encore arrivé (site) : rien n'est retenu
    dico = new Map();
    for (const part of Object.values(all)) for (const [k, v] of Object.entries(part)) dico.set(k, v);
    return dico;
  }
  const PH = /\{(\d+)(?::(h)|\|([^{}|]*)\|([^{}|]*))?\}/g;
  const plain = a => String(a).replace(/<[^>]*>/g, '');
  const count = a => { const m = plain(a).replace(/[,\s]/g, '').match(/-?\d+(?:\.\d+)?/); return m ? Math.abs(+m[0]) : NaN; };
  const hour = a => { const h = ((parseInt(plain(a), 10) % 24) + 24) % 24; return (h % 12 || 12) + '\u00a0' + (h < 12 ? 'AM' : 'PM'); };
  const fill = (s, v) => s.replace(PH, (m, i, h, one, many) => (h ? hour(v[i]) : one !== undefined ? (count(v[i]) === 1 ? one : many) : String(v[i])));
  const asKey = strs => strs.reduce((k, s, i) => k + '{' + (i - 1) + '}' + s);
  const cache = new WeakMap(); // un appel de $t`…` garde toujours le même tableau de morceaux : sa clé n'est calculée qu'une fois
  function find(key) {
    const s = words().get(key);
    if (s === undefined) missing.add(key);
    return s;
  }
  const known = s => words().has(s);
  const bare = s => { const i = s.indexOf('‖'); return i < 0 ? s : s.slice(0, i); };
  function $t(strs, ...v) {
    if (typeof strs === 'string') { if (lang === 'fr' || !strs) return bare(strs); const s = find(strs); return s === undefined ? bare(strs) : s; }
    if (!Array.isArray(strs)) return strs == null ? '' : String(strs);
    if (lang !== 'fr') {
      let key = cache.get(strs);
      if (key === undefined) cache.set(strs, (key = asKey(strs)));
      const s = find(key);
      if (s !== undefined) return fill(s, v);
    }
    return strs.reduce((out, s, i) => out + v[i - 1] + s);
  }

  /* ---------- Textes tout faits ($x) ----------
   * Un message du moteur a déjà ses valeurs dedans : « Vérification : 1 200 éléments ». Chaque phrase à trous des moteurs devient un
   * modèle ; le premier qui correspond rend la traduction, ses valeurs relues de la même façon. Sans correspondance, le texte reste tel quel */
  let models = null;
  const lit = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/[\s\u00a0\u202f]+/g, '[\\s\u00a0\u202f]+');
  function patterns() {
    if (models) return models;
    models = [];
    for (const [file, part] of Object.entries(env.en() || {})) if (/engine|lecture/.test(file)) for (const [k, v] of Object.entries(part)) {
      if (!/\{\d+\}/.test(k)) continue;
      const bits = k.split(/\{\d+\}/), fixed = bits.join('').replace(/[^A-Za-zÀ-ÿ]/g, '').length;
      if (fixed >= 3) models.push({ re: new RegExp('^' + bits.map(lit).join('([\\s\\S]*?)') + '$'), v, fixed });
    }
    return models.sort((a, b) => b.fixed - a.fixed);
  }
  const UNIT = { o: 'B', Ko: 'KB', Mo: 'MB', Go: 'GB', To: 'TB' };
  function $x(s, deep = 0) {
    if (lang === 'fr' || s == null || s === '') return s == null ? '' : s;
    s = String(s);
    const w = words(), t = s.trim(), hit = w.get(s) || w.get(t);
    if (hit !== undefined) return hit;
    let m = t.match(/^(-?\d{1,3}(?:[\s\u00a0\u202f]\d{3})*)(?:,(\d+))?(?:[\s\u00a0\u202f]([KMGT]?o))?$/);
    if (m) return m[1].replace(/[\s\u00a0\u202f]/g, ',') + (m[2] ? '.' + m[2] : '') + (m[3] ? '\u00a0' + UNIT[m[3]] : '');
    if (deep > 4 || t.length > 2000 || !/[A-Za-zÀ-ÿ]{2}/.test(t)) return s;
    for (const p of patterns()) if ((m = t.match(p.re))) return fill(p.v, m.slice(1).map(a => $x(a, deep + 1)));
    for (const sep of [' ; ', ' · ', ', ']) if (t.includes(sep)) { const L = t.split(sep), T = L.map(a => $x(a, deep + 1)); if (T.some((a, i) => a !== L[i])) return T.join(sep === ' ; ' ? '; ' : sep); }
    return s;
  }

  /* ---------- Nombres et dates ----------
   * Milliers : espace insécable ordinaire en français (l'espace fine d'Intl se referme presque dans les grands chiffres), virgule en anglais */
  const tag = () => (lang === 'fr' ? 'fr-FR' : 'en-US');
  const NF = {};
  const num = (x, o) => { const k = lang + (o ? JSON.stringify(o) : ''); return (NF[k] || (NF[k] = new Intl.NumberFormat(tag(), o))).format(x || 0).replace(/\u202f/g, '\u00a0'); };
  // Même forme qu'Intl.DateTimeFormat, mais suit la langue. L'anglais écrit « 2:05 PM », pas « 02:05 PM »
  function date(o) {
    const F = {}, make = () => new Intl.DateTimeFormat(tag(), lang === 'en' && o.hour === '2-digit' ? { ...o, hour: 'numeric' } : o);
    return { format: d => { const t = (F[lang] || (F[lang] = make())).format(d); return lang === 'en' ? t.replace(/\s([AP]M)\b/g, '\u00a0$1') : t; } };
  }
  const one = k => (lang === 'fr' ? !(k > 1) : Math.abs(k) === 1); // zéro : « 0 abonné », mais « 0 followers »
  const word = (k, a, b) => $t(one(k) ? a : b);
  const hr = h => (lang === 'fr' ? h + '\u00a0h' : hour(h));

  /* ---------- Changement de langue ----------
   * Une table de libellés écrite une fois pour toutes au lancement passe par keep : elle est refaite sur place, ses lecteurs n'en savent rien */
  function keep(make) {
    const v = make();
    kept.push(() => { const w = make(); if (Array.isArray(v)) v.splice(0, v.length, ...w); else { for (const k of Object.keys(v)) if (!(k in w)) delete v[k]; Object.assign(v, w); } });
    return v;
  }
  // Textes écrits dans index.html : data-t (le texte), data-ta (le nom lu par un lecteur d'écran). L'original français y reste rangé
  function page(doc) {
    if (!doc) return;
    for (const e of doc.querySelectorAll('[data-t]')) { if (!e.dataset.t) e.dataset.t = e.textContent; const v = $t(e.dataset.t); if (e.textContent !== v) e.textContent = v; }
    for (const e of doc.querySelectorAll('[data-ta]')) { if (!e.dataset.ta) e.dataset.ta = e.getAttribute('aria-label'); e.setAttribute('aria-label', $t(e.dataset.ta)); }
  }
  function apply() {
    const was = lang;
    lang = choice === 'auto' ? guess() : choice;
    if (root) root.lang = lang;
    if (env.paint) env.paint(lang, $t);
    if (was === lang) return false;
    for (const f of kept) f();
    for (const f of subs) f(lang);
    return true;
  }
  function set(v) {
    choice = clean(v);
    try { store().setItem(KEY, choice); } catch (_) { /* stockage indisponible : le choix tient jusqu'à la fermeture */ }
    return apply();
  }
  apply();
  return { $t, $x, $k: s => s, known, low: s => (lang === 'fr' ? s.toLowerCase() : s), n: num, date, one, word, hr, keep, page, set, get: () => choice, lang: () => lang, fr: () => lang === 'fr', reload: () => { choice = read(); return apply(); }, onChange: f => { subs.push(f); }, missing, guess };
}
if (typeof document !== 'undefined') {
  const titre = document.title;
  self.miroirLangue = miroirI18n({
    root: document.documentElement, store: () => localStorage, nav: navigator, en: () => self.MIROIR_EN,
    // Titre de l'onglet (celui de la page : l'appli, ou le site) et fiche d'installation de l'appli
    paint(lang, $t) {
      document.title = $t(titre);
      const m = document.querySelector('link[rel="manifest"]'); if (m) m.setAttribute('href', m.getAttribute('href').replace(/manifest(?:-en)?\.webmanifest$/, lang === 'fr' ? 'manifest.webmanifest' : 'manifest-en.webmanifest'));
    },
  });
  // Miroir ouvert dans deux onglets : le choix fait dans l'un vaut pour l'autre. « Automatique » suit aussi le navigateur s'il change de langue
  window.addEventListener('storage', e => { if (e.key === 'miroir-langue' || e.key === null) self.miroirLangue.reload(); });
  window.addEventListener('languagechange', () => { if (self.miroirLangue.get() === 'auto') self.miroirLangue.reload(); });
}
