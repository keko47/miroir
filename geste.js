/* Miroir 5.7.0 — le geste du sélecteur : rester appuyé (ou glisser franchement), viser une plateforme, relâcher.
 * Un appui court ne passe jamais par ici : le clic ordinaire du bouton reste seul, sans attente. Rien n'est retenu ni envoyé.
 * o : ready() le geste est-il permis maintenant ; items() [{ id, name, icon, on }], dans un ordre qui ne change pas ;
 *     show(id ou null) la plateforme visée ; choose(id, from) au relâché ; out(cases visées, nombre) si l'on relâche dehors ; vibrate(ms) ; origins [[élément, sens, nom]], sens 1 : le
 *     menu descend, -1 : il monte ; host() l'élément où dessiner le menu, sinon la page entière. La démo du site s'en sert.
 * Le menu (5.7) : une liste jusqu'à trois plateformes ; à partir de quatre, une grille de deux colonnes, dans l'ordre de lecture.
 * Nombre impair : la dernière case prend toute la largeur. Huit plateformes tiennent en quatre rangées, dix en cinq. */
function miroirGeste(o) {
  'use strict';
  const HOLD = 350, SLIDE = 14, STRAY = 12;
  let a = null, eat = 0; // geste en cours ; heure du dernier geste terminé, dont le clic éventuel est avalé
  const els = o.origins.map(x => x[0]);

  function open() {
    const host = o.host ? o.host() : document.body, H = o.host ? host.getBoundingClientRect() : { left: 0, top: 0, width: document.documentElement.clientWidth, height: window.innerHeight }, r = a.el.getBoundingClientRect();
    const box = o.ready() ? miroirGeste.place({ left: r.left - H.left, right: r.right - H.left, top: r.top - H.top, bottom: r.bottom - H.top }, a.dir, a.items.length, H.width, H.height) : null;
    clearTimeout(a.timer);
    if (!box) return stop();
    a.box = box; a.ox = H.left; a.oy = H.top;
    const veil = document.createElement('div'), list = document.createElement('div');
    veil.className = 'qm-veil'; list.className = 'qm' + (box.cols > 1 ? ' g2' : '') + (a.dir < 0 ? ' up' : '');
    veil.setAttribute('aria-hidden', 'true'); list.setAttribute('aria-hidden', 'true'); // le même choix s'ouvre d'un appui court, en liste ordinaire
    list.innerHTML = a.items.map(p => `<div class="qm-r pl p-${p.id}${p.on ? ' on' : ''}" data-q="${p.id}"><span class="pav">${p.icon}</span><b>${p.name}</b></div>`).join('');
    Object.assign(list.style, { top: box.top + 'px', left: box.left + 'px', width: box.width + 'px', height: box.height + 'px' });
    for (const r of list.children) r.style.height = box.row + 'px';
    host.append(veil, list); // enfants directs de la page : rien au-dessus ne peut les rogner ni les décaler
    a.nodes = [veil, list]; a.rows = [...list.children];
    a.el.classList.add('qm-src'); // le bouton d'origine reste allumé : on voit d'où part le menu
    o.vibrate(10);
  }
  function aim(x, y) {
    const i = miroirGeste.aim(a.box, x - a.ox, y - a.oy, a.aim);
    if (i === a.aim) return;
    if (a.rows[a.aim]) a.rows[a.aim].classList.remove('aim');
    a.aim = i;
    if (a.rows[i]) { a.rows[i].classList.add('aim'); a.path.push(i); o.vibrate(6); }
    o.show(i < 0 ? null : a.items[i].id);
  }
  function stop() {
    if (!a) return;
    clearTimeout(a.timer);
    const g = a;
    a = null;
    try { g.el.releasePointerCapture(g.id); } catch (_) { /* déjà rendue */ }
    if (g.nodes) { g.nodes.forEach(x => x.remove()); g.el.classList.remove('qm-src'); eat = Date.now(); o.show(null); }
  }

  for (const [el, dir, from] of o.origins) {
    el.addEventListener('pointerdown', e => {
      eat = 0;
      if (a || !e.isPrimary || e.button || !o.ready()) return;
      const items = o.items();
      if (items.length < 2) return;
      a = { id: e.pointerId, el, dir, from, items, x: e.clientX, y: e.clientY, aim: -1, path: [], box: null, timer: setTimeout(open, HOLD) };
      try { el.setPointerCapture(e.pointerId); } catch (_) { /* doigt déjà levé */ }
    });
    el.addEventListener('pointermove', e => {
      if (!a || e.pointerId !== a.id) return;
      if (!a.box) {
        const dx = Math.abs(e.clientX - a.x), dy = (e.clientY - a.y) * a.dir;
        if (dy > SLIDE && dy > dx) open();
        else if (Math.max(dx, Math.abs(dy)) > STRAY && dy <= SLIDE) clearTimeout(a.timer); // parti ailleurs : ce n'est plus un appui long
      }
      if (a && a.box) aim(e.clientX, e.clientY);
    });
    el.addEventListener('pointerup', e => {
      if (!a || e.pointerId !== a.id) return;
      if (a.box) aim(e.clientX, e.clientY);
      const it = a.box && a.items[a.aim], path = a.path, k = a.box && a.items.length;
      stop();
      if (it) o.choose(it.id, from); else if (k && o.out) o.out(path, k);
    });
    el.addEventListener('pointercancel', e => { if (a && e.pointerId === a.id) stop(); });
    // Le menu du téléphone (copier, partager…) ne s'ouvre pas pendant l'appui
    el.addEventListener('contextmenu', e => { if (a) e.preventDefault(); });
  }
  // Un second doigt, Échap, l'appli quittée, l'écran tourné : on annule, rien ne change
  document.addEventListener('pointerdown', e => { if (a && e.pointerId !== a.id) stop(); }, true);
  document.addEventListener('keydown', e => { if (a && a.box && e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); stop(); } }, true);
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });
  for (const t of ['blur', 'resize', 'orientationchange', 'pagehide']) window.addEventListener(t, stop);
  // Le clic qui suit un geste (souris, certains téléphones) ne doit pas ouvrir la liste ni changer d'onglet
  document.addEventListener('click', e => {
    const mine = eat && Date.now() - eat < 500 && els.some(el => el.contains(e.target));
    eat = 0;
    if (mine) { e.preventDefault(); e.stopImmediatePropagation(); }
  }, true);
  return { stop, active: () => !!(a && a.box) };
}
miroirGeste.cols = n => (n > 3 ? 2 : 1);
/* Place du menu. Vers le bas, sous la pastille ; vers le haut, à côté du doigt si la largeur le permet. Sur un téléphone, la grille prend
 * toute la largeur : le doigt peut en cacher une case, la pastille du haut dit alors le nom visé.
 * Rangées de 52 px, resserrées jusqu'à 36 si l'écran est trop bas ; null si même cela ne tient pas. */
miroirGeste.place = (r, dir, n, vw, vh) => {
  const PAD = 6, GAP = 8, M = 12, cols = miroirGeste.cols(n), rows = Math.ceil(n / cols), room = (dir > 0 ? vh - r.bottom : r.top) - GAP - M - 2 * PAD, row = Math.min(52, Math.floor(room / rows));
  if (row < 36) return null;
  const height = row * rows + 2 * PAD, width = Math.min(cols > 1 ? 340 : 264, vw - 2 * M), cx = (r.left + r.right) / 2, want = dir < 0 ? cx + 34 : cols > 1 ? cx - width / 2 : r.left - 6;
  const left = Math.max(M, Math.min(vw - M - width, want)), top = dir > 0 ? r.bottom + GAP : r.top - GAP - height;
  return { top, left, width, height, row, rows, cols, pad: PAD, dir, n, cx };
};
/* Case visée, par la seule géométrie : le doigt appartient au bouton d'origine, pas à ce qu'il survole. -1 : dehors, ou encore sur le bouton.
 * cur : la case déjà visée, gardée un peu au-delà de ses bords (6 px en hauteur, 10 en largeur) pour ne pas clignoter entre deux. */
miroirGeste.aim = (b, x, y, cur) => {
  const OUT = 28, lo = Math.min(b.left, b.cx - 30) - OUT, hi = Math.max(b.left + b.width, b.cx + 30) + OUT, t = b.top + b.pad, bot = t + b.rows * b.row, mid = b.left + b.width / 2;
  if (x < lo || x > hi || y < t - (b.dir < 0 ? OUT : b.pad) || y > bot + (b.dir > 0 ? OUT : b.pad)) return -1;
  if (cur >= 0) {
    const cr = Math.floor(cur / b.cols), wide = b.cols < 2 || (cur === b.n - 1 && b.n % 2), side = wide || (cur % 2 ? x > mid - 10 : x < mid + 10);
    if (side && y > t + cr * b.row - 6 && y < t + (cr + 1) * b.row + 6) return cur;
  }
  const row = Math.max(0, Math.min(b.rows - 1, Math.floor((y - t) / b.row)));
  return Math.min(b.n - 1, row * b.cols + (b.cols > 1 && x >= mid ? 1 : 0));
};
miroirGeste.VERSION = '5.7.0';
