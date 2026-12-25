/* Miroir 5.6.0 — les secrets à l'écran : leurs gestes, leurs effets, le bandeau « Secret découvert » et la carte des Réglages.
 * Les phrases, les règles et l'état de la chasse sont dans eggs.js ; ici, seulement ce qui touche à la page. L'appli marche sans ce fichier.
 * Aucun effet sur les données importées. Rien pendant une sauvegarde ou une restauration, ni sur l'écran de verrouillage. */
function miroirSecrets(U) {
  'use strict';
  const { S, $, $$, esc, n, toast, dialog, vibrate, applyWidths, main, $t } = U, THEME = self.miroirTheme || null, EGG = miroirEggs(U.LG);
  const calm = () => !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  const root = document.documentElement, body = document.body;
  const say = (id, ms) => toast(EGG.say(id), ms || 4500);

  /* ================= La chasse ================= */
  let store = null;
  try { store = window.localStorage; } catch (_) { /* stockage refusé : la chasse tient jusqu'à la fermeture */ }
  const H = EGG.hunt(store);
  /* Bandeau de découverte : une seule fois par secret, après l'effet qu'il annonce (wait), jamais à sa place. Il se ferme seul ou d'un
   * appui, et ne reçoit aucun autre geste : tout ce qui est autour reste utilisable. */
  const queue = [];
  let pop = null, popT = 0;
  function found(id, wait) {
    if (S.locked) return;
    const L = H.found(id);
    if (!L.length) return;
    queue.push(...L);
    if (!pop) { clearTimeout(popT); popT = setTimeout(next, wait || 700); }
    refresh();
  }
  function next() {
    const x = queue[0];
    if (!x) return;
    if (S.locked || document.hidden || $('#boom, #guide, #sas:not([data-again])')) { popT = setTimeout(next, 600); return; } // rien ne se perd : le bandeau attend son tour
    queue.shift();
    const end = x.secret.id === 'final', el = document.createElement('div');
    el.id = 'secret'; el.className = end ? 'last' : ''; el.setAttribute('role', 'status');
    el.innerHTML = `<div class="sc-ic" aria-hidden="true">${end ? U.mascot('fier') : KEYHOLE}</div><div class="sc-tx"><span class="sc-n">${$t`Secret découvert`} · <b class="num">${n(x.n)} / ${EGG.LIST.length}</b></span><b class="sc-t">${esc(x.secret.name)}</b>${end ? `<span class="sc-d">${esc(EGG.say('final'))}</span>` : x.n === 1 ? `<span class="sc-d">${$t`La suite est dans les Réglages.`}</span>` : ''}</div><i class="sc-bar"><i data-w="${(100 * x.n) / EGG.LIST.length}"></i></i>`;
    applyWidths(el);
    body.append(el);
    pop = el;
    float();
    el.addEventListener('click', close);
    vibrate(end ? [20, 60, 20] : 12);
    popT = setTimeout(close, end ? 12000 : 5200);
  }
  function close() {
    clearTimeout(popT);
    if (!pop) return;
    const el = pop;
    pop = null;
    el.classList.add('out');
    setTimeout(() => el.remove(), calm() ? 0 : 180);
    if (queue.length) popT = setTimeout(next, 500);
  }
  const KEYHOLE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="8" cy="8" r="4.5"/><path d="m11.4 11.4 8.1 8.1M16 16l2.4-2.4M18.6 18.6l1.9-1.9"/></svg>';
  // Boutons d'action réellement visibles dans la bande [y1, y2] : le bandeau ne doit pas se poser dessus
  function busy(y1, y2) {
    pop.style.visibility = 'hidden';
    const L = [...document.querySelectorAll('.btn, .chip, .lnk, .seg2 button, .sheet.on [data-close], input')].some(e => { const r = e.getBoundingClientRect(); if (!r.width || r.bottom <= y1 || r.top >= y2) return false; const at = document.elementFromPoint(r.left + r.width / 2, Math.min(Math.max(r.top + r.height / 2, y1 + 1), y2 - 1)); return !!at && (at === e || e.contains(at)); });
    pop.style.visibility = '';
    return L;
  }
  /* Bandeau et messages dans ce que tu vois vraiment : au-dessus du clavier, et dans la partie grossie si tu as zoomé.
   * Le message ordinaire (#toast) passe en dessous du bandeau : l'un n'efface jamais l'autre. */
  function float() {
    const v = window.visualViewport, t = $('#toast'), fl = $('#flip'), H0 = window.innerHeight, k = v ? v.scale : 1, low = v ? H0 - (v.offsetTop + v.height) : 0, off = k > 1.02 || low > 90;
    const place = (el, up) => {
      if (!off) { el.style.cssText = up ? `bottom: calc(var(--safe-b) + ${84 + up}px)` : ''; return; }
      el.style.cssText = `left: ${v.offsetLeft + 12 / k}px; right: auto; width: ${v.width * k - 24}px; bottom: ${low + (12 + up) / k}px; transform: scale(${1 / k}); transform-origin: 0 100%`;
    };
    place(t, 0);
    if (pop) { const under = Math.max(t.firstElementChild ? t.firstElementChild.offsetHeight : 0, fl ? fl.offsetHeight : 0); place(pop, under ? under + 8 : 0);
      // En bas d'ordinaire ; sous les barres du haut quand il couvrirait des boutons et que la place y est libre
      if (!off) { const h = pop.offsetHeight, low = H0 - h - 84, high = 10 + Math.max(...['#top', '#switch'].map(q => { const r = $(q).getBoundingClientRect(); return r.height && r.top < 140 ? r.bottom : 0; })); if (busy(low, low + h) && !busy(high, high + h)) pop.style.cssText = `bottom: auto; top: ${high}px`; } }
  }
  if (window.visualViewport) for (const e of ['resize', 'scroll']) visualViewport.addEventListener(e, float);
  new MutationObserver(float).observe($('#toast'), { childList: true });

  /* ---------- La carte des Réglages : absente tant que rien n'est trouvé ---------- */
  function card() {
    const T = H.state();
    if (!T.n) return '';
    const row = x => (x.found ? `<li class="on"><b>${esc(x.name)}</b><span class="faint">${esc(U.nbspFr(x.desc))}</span></li>`
      : `<li><b>???</b>${x.hinted ? `<span class="faint">${esc(U.nbspFr(x.hint))}</span>` : `<button class="btn sm" data-hunt="${x.i}">${$t`Voir un indice`}</button>`}</li>`);
    return `<div class="card hunt${T.done ? ' done' : ''}" id="hunt-card"><h2>${$t`Chasse aux secrets`}</h2>
      ${T.done ? `<div class="hunt-end">${U.mascot('fier')}<p><b>${$t`Miroir sans tain`}</b><span>${esc(EGG.say('final'))}</span></p></div>` : ''}
      <div class="hunt-top"><b class="num">${n(T.n)}<span> / ${T.total}</span></b><div class="bar-track" role="progressbar" aria-label="${$t`Secrets trouvés`}" aria-valuemin="0" aria-valuemax="${T.total}" aria-valuenow="${T.n}"><i data-w="${(100 * T.n) / T.total}"></i></div></div>
      <p class="faint">${T.done ? $t('Le petit miroir a gagné un monocle. Il le garde, même sur les images que tu partages.') : $t('Il y en a un peu partout, et aucun ne touche à tes données.')}</p>
      ${T.cats.map(c => `<details class="fold hunt-cat" data-hcat="${c.id}"${T.last && T.last.cat === c.id && T.n < 4 ? ' open' : ''}><summary><span>${esc(c.name)}</span><span class="num">${n(c.n)} / ${c.items.length}</span></summary><ul>${c.items.map(row).join('')}</ul></details>`).join('')}
      <p class="faint">${$t`Tes trouvailles restent sur cet appareil et partent dans tes sauvegardes. « Tout effacer » n'y touche pas.`}</p>
      <div class="actions"><button class="btn sm" data-hunt-reset>${$t`Réinitialiser la chasse`}</button></div></div>`;
  }
  // Une trouvaille faite dans les Réglages : la carte naît ou change sur place, sans redessiner ni déplacer ce que tu regardes
  function refresh() {
    const g = $('#share-card', main);
    if (S.view !== 'reglages' || !g) return;
    const old = $('#hunt-card', main), h = card(), open = old ? $$('[data-hcat]', old).filter(d => d.open).map(d => d.dataset.hcat) : null, H0 = main.scrollHeight, seen = g.getBoundingClientRect().bottom < main.getBoundingClientRect().top + 40;
    main.style.overflowAnchor = 'none';
    if (old) old.remove();
    if (h) {
      g.insertAdjacentHTML('afterend', h);
      const c = $('#hunt-card', main);
      applyWidths(c);
      if (open) $$('[data-hcat]', c).forEach(d => { d.open = open.includes(d.dataset.hcat) || d.open; });
    }
    if (seen) main.scrollTop += main.scrollHeight - H0;
    main.style.overflowAnchor = '';
  }
  document.addEventListener('click', async e => {
    const h = e.target.closest('[data-hunt]');
    if (h) {
      const x = EGG.LIST[+h.dataset.hunt], p = document.createElement('span');
      p.className = 'faint'; p.setAttribute('role', 'status'); p.textContent = H.hint(x.id);
      h.replaceWith(p);
      return;
    }
    if (!e.target.closest('[data-hunt-reset]')) return;
    const ok = await dialog({ title: $t('Réinitialiser la chasse ?'), text: $t`Tes ${n(H.state().n)} trouvailles et les indices demandés seront oubliés sur cet appareil. Tes données importées ne bougent pas.`, buttons: [{ label: $t('Réinitialiser'), value: true, cls: 'danger' }, { label: $t('Annuler'), value: false }] });
    if (!ok) return;
    H.reset(); queue.length = 0; close(); refresh();
    toast($t('Chasse remise à zéro. Les secrets, eux, n\'ont pas bougé.'));
  });

  /* ================= Barres de recherche =================
   * La réplique s'affiche sous le champ, la recherche a lieu normalement. Seul ce que tu tapes compte (évènement « input » de
   * l'utilisateur) : un mot cherché depuis un bouton, ou un message affiché, n'est jamais examiné. */
  let typeT = 0;
  document.addEventListener('input', e => {
    const i = e.target;
    if (!i.matches || !i.matches('input[type="search"]') || !e.isTrusted) return;
    const host = i.closest('label.search') || i;
    clearTimeout(typeT);
    typeT = setTimeout(() => {
      if (!i.isConnected) return;
      const old = host.nextElementSibling, r = EGG.reply(i.value, U.me()), has = old && old.classList.contains('egg');
      if (!r) { if (has) old.remove(); return; }
      if (has && old.dataset.egg === r.id) return;
      const p = has ? old : document.createElement('p');
      p.className = 'quip egg'; p.dataset.egg = r.id; p.dataset.kind = r.kind; p.setAttribute('role', 'status');
      p.textContent = r.fx === 'roll' && !roll() ? EGG.say('immobile') : r.fx === 'wizz' && !wizz() ? EGG.say('calme') : r.line;
      if (!has) host.after(p);
      if (r.fx === 'flip') flip(true); else if (r.fx === 'retro') retro(); else if (r.fx === 'avril') fish();
      found(r.id, r.fx === 'roll' ? 1500 : 900);
    }, 450);
  });

  /* ================= Effets ================= */
  // Une classe posée sur la page pour un temps ; false si l'appareil demande moins d'animations (la phrase le dit à la place)
  const timers = {};
  function flash(el, cls, ms, still) {
    if (!still && calm()) return false;
    clearTimeout(timers[cls]);
    el.classList.remove(cls); void el.offsetWidth;
    el.classList.add(cls);
    timers[cls] = setTimeout(() => el.classList.remove(cls), ms);
    return true;
  }
  const roll = () => flash(body, 'roll', 1200); // une rotation complète de la page
  const wizz = () => { const ok = flash(body, 'wizz', 700); if (ok) vibrate([40, 30, 40, 30, 40]); return ok; };
  const fish = () => flash(body, 'avril2', 10000, true); // le logo se retourne, dix secondes
  // Vieux terminal vert, dix secondes (jetons de style.css) : aucun écran n'est redessiné, rien de ce que tu faisais n'est perdu
  let retroT = 0;
  function retro() {
    const set = on => { root.classList.toggle('retro', on); if (THEME) THEME.paint(); };
    clearTimeout(retroT);
    set(true);
    retroT = setTimeout(() => set(false), 10000);
  }
  // Le reflet s'inverse, 15 s au plus, ou jusqu'à ce qu'on le remette à l'endroit
  let flipT = 0;
  function flip(on) {
    clearTimeout(flipT);
    body.classList.toggle('flip', on);
    const b = $('#flip');
    if (!on) { if (b) b.remove(); return; }
    if (!b) {
      const d = document.createElement('div');
      d.id = 'flip'; d.setAttribute('role', 'status');
      d.innerHTML = `<span>${$t`Reflet inversé : voilà comment les autres te voient.`}</span><button class="btn sm pri" data-flip-off>${$t`Remettre à l'endroit`}</button>`;
      body.append(d);
    }
    vibrate(20);
    flipT = setTimeout(() => flip(false), 15000);
  }
  // « Ne pas cliquer » : 3, 2, 1, une seconde d'écran noir, et la vérité tout de suite après. Un appui n'importe où arrête tout
  function boom(out) {
    const el = document.createElement('div');
    el.id = 'boom'; el.setAttribute('role', 'timer');
    let k = 3, t = 0;
    const end = () => {
      clearTimeout(t); el.remove(); document.removeEventListener('visibilitychange', end);
      if (out.isConnected) out.textContent = EGG.say('fausse');
      say('fausse', 6000);
      found('bouton');
    };
    const step = () => {
      if (k > 0) { el.textContent = String(k--); vibrate(15); t = setTimeout(step, 1000); return; }
      el.textContent = ''; el.classList.add('off'); t = setTimeout(end, 900);
    };
    el.addEventListener('click', end);
    document.addEventListener('visibilitychange', end);
    body.append(el);
    step();
  }

  /* ================= Ce que tu touches ================= */
  // Code Konami au clavier, hors d'un champ de saisie
  document.addEventListener('keydown', e => {
    if (S.locked || e.ctrlKey || e.metaKey || e.altKey || (e.target.closest && e.target.closest('input, textarea, select'))) return;
    if (EGG.key(e.key)) { retro(); toast(EGG.reply('konami').line, 10000); found('konami', 900); }
  });
  /* Impatience : cinq appuis en une seconde environ, pendant un import, un calcul ou le chargement du début. Jamais pendant une
   * sauvegarde ou une restauration, ni sur un vrai bouton, une question posée par l'import ou le code de verrouillage */
  const hurry = EGG.burst(5, 1200);
  document.addEventListener('pointerdown', e => {
    if (!(S.busy || S.booting) || S.locked || (S.busy && /^(backup|restore)$/.test(S.busy.phase))) return;
    if (!e.target.closest || e.target.closest('.pin, .modal-wrap, .sheet, .backdrop, #sas, #guide, #secret, button:not([disabled]), a, input, select, summary')) return;
    if (hurry()) { say('impatience'); found('impatience'); }
  }, true);
  // Mode avion activé pendant l'utilisation : une fois par session, et jamais par-dessus le sas d'entrée, le guide ou le verrou
  let cut = false;
  window.addEventListener('offline', () => {
    if (cut || S.locked || S.booting || S.busy || $('#sas, #guide, .pin')) return;
    cut = true;
    say('reseau'); found('reseau');
  });
  // Une phrase sous le petit miroir (l'anecdote affichée ne change pas)
  function under(m, line) {
    const host = m.closest('.anec') || m.parentElement, old = $('.egg-secret', host), p = old || document.createElement('p');
    p.className = 'quip egg-secret'; p.setAttribute('role', 'status'); p.textContent = line;
    if (!old) m.after(p);
  }
  const tap7 = EGG.taps(7, 1200), days = EGG.taps(16, 700);
  document.addEventListener('click', e => {
    if (e.target.closest('[data-flip-off]')) return flip(false);
    // « Ce jour-là » à toute vitesse : seize jours d'affilée dans le même sens
    const d = e.target.closest('.daynav .icon-btn');
    if (d) { if (days(d.getAttribute('aria-label'))) { say('delorean'); found('delorean'); } return; }
    const no = e.target.closest('[data-egg="non"]');
    if (no) {
      if (S.busy) return toast($t('Une opération est déjà en cours.'));
      const r = EGG.push(), out = no.parentElement.querySelector('.quip');
      out.textContent = r.line;
      return r.boom ? boom(out) : undefined;
    }
    const m = e.target.closest('.mascot'), v = e.target.closest('[data-egg="version"]');
    if (!(m || v) || !tap7(m ? 'mascotte' : 'version')) return;
    if (v) { flip(true); return found('riorim', 900); }
    under(m, EGG.secret()); vibrate(20); found('mascotte');
  }, true);
  /* Frotter le petit miroir, doigt ou bouton appuyé : cinq demi-tours en trois secondes. Seul le glissement horizontal lui appartient
   * (touch-action, style.css) : la page défile et se pince comme partout ailleurs. */
  const rub = EGG.rub(5, 14, 3000);
  let hand = null;
  document.addEventListener('pointerdown', e => { const m = e.isPrimary && e.target.closest && e.target.closest('.mascot'); hand = m ? { id: e.pointerId, m } : null; if (m) rub.start(e.clientX); });
  document.addEventListener('pointermove', e => {
    if (!hand || e.pointerId !== hand.id || !rub.move(e.clientX)) return;
    if (!hand.m.isConnected) { hand = null; return; }
    flash(hand.m, 'shine', 900); under(hand.m, EGG.say('astiquer')); vibrate(12); found('astiquer');
    hand = null;
  });
  for (const t of ['pointerup', 'pointercancel']) document.addEventListener(t, () => { hand = null; });
  /* Zoomer sur du flou, en mode discret, quand des noms sont vraiment à l'écran. Pincement sur téléphone (partie visible grossie) ; sur
   * ordinateur, zoom du navigateur, reconnu au rapport entre la fenêtre et la page (il ne change pas d'un écran à l'autre). */
  const ratio = () => (window.matchMedia && matchMedia('(hover: hover) and (pointer: fine)').matches && window.innerWidth ? window.outerWidth / window.innerWidth : 1);
  let base = ratio(), near = false;
  function zoomed() {
    if (!body.classList.contains('discreet')) { base = ratio(); near = false; return; }
    const z = Math.max(window.visualViewport ? visualViewport.scale : 1, base ? ratio() / base : 1);
    if (z < 1.3) near = false;
    if (near || z < 1.6 || S.locked || !$('.pii', $('.sheet.on .body') || main)) return;
    near = true;
    say('flou'); found('flou');
  }
  if (window.visualViewport) visualViewport.addEventListener('resize', zoomed);
  window.addEventListener('resize', zoomed);
  // L'ascenseur : du haut au bas d'une longue page, trois allers-retours
  const lift = EGG.lift();
  main.addEventListener('scroll', () => {
    const room = main.scrollHeight - main.clientHeight, y = main.scrollTop;
    if (room < main.clientHeight * 0.8) return;
    if (lift(y <= 4 ? 'haut' : y >= room - 4 ? 'bas' : '', S.plat + S.view)) { say('tour'); found('tour'); }
  }, { passive: true });

  /* ================= Appelés par l'appli ================= */
  return {
    found, card,
    done: () => H.state().done, // les 42 : le petit miroir porte un monocle (mascot, app.js)
    list: () => H.list(), // pour la sauvegarde
    merge: L => H.merge(L), // au retour d'une sauvegarde : rien de trouvé n'est jamais perdu
    // Toutes les anecdotes vues : la première revient (kit.js)
    tour() { say('tour'); found('tour'); },
    // Geste du sélecteur relâché dehors (geste.js) : lignes visées, nombre de plateformes
    ride(L, k) { if (EGG.ride(L, k)) { say('manege'); found('manege'); } },
    // À la place du constat du jour, sur les accueils : nuit blanche, vendredi 13 ou compte rond
    moment(big) { const m = EGG.moment(new Date(), big); if (m) found(m.id, 1500); return m; },
    // 1er avril : le logo est à l'envers toute la journée
    day() { const on = EGG.april(new Date()); body.classList.toggle('avril', on); if (on && !S.booting) found('avril', 1500); },
    theme(was, choice) { const r = EGG.theme(was, THEME.now(), choice, new Date().getHours(), root.classList.contains('retro')); if (r) { toast(r.line, 4500); found(r.id); } },
    // Fichier piégé refusé par le moteur : une remarque sèche après l'explication
    trap(kind) { const t = EGG.trap(kind); if (t) found('piege', 1500); return t; },
    // « Vie privée et limites », rouvert depuis les Réglages : lu jusqu'en bas, en prenant le temps de le lire
    reading(el) {
      const t0 = Date.now(), READ = 15000;
      let t = 0, done = false;
      const look = () => {
        clearTimeout(t);
        if (done || !el.isConnected || el.scrollTop + el.clientHeight < el.scrollHeight - 12) return;
        const left = READ - (Date.now() - t0);
        if (left > 0) { t = setTimeout(look, left); return; }
        done = true;
        const p = document.createElement('p');
        p.className = 'quip egg'; p.setAttribute('role', 'status'); p.textContent = EGG.say('conditions');
        $('.sas-body', el).append(p);
        el.scrollTop = el.scrollHeight;
        found('conditions');
      };
      el.addEventListener('scroll', look, { passive: true });
      look();
    },
    hello: v => EGG.hello(v),
  };
}
miroirSecrets.VERSION = '5.6.0';
