/* Site vitrine de Miroir : langue, démo, installation, copie de l'adresse et comptage anonyme (GoatCounter). */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const doc = document.documentElement;
  const APP = new URL($('a[data-open]').href);

  /* ---------- Langue ----------
   * i18n.js est celui de l'appli : la langue du navigateur au départ, puis le choix fait en haut de la page. Il est retenu à la même place que
   * celui de l'appli, qui partage cette adresse : choisir ici, c'est choisir pour les deux. data-h : tout le contenu de l'élément est une phrase
   * de en.js ; l'original français est gardé pour y revenir. */
  const LG = window.miroirLangue, { $t } = LG, net = t => t.replace(/&nbsp;/g, ' ').replace(/=""/g, '').replace(/\s+/g, ' ').trim(), blocs = $$('[data-h]').map(e => [e, e.innerHTML, net(e.innerHTML)]), desc = $('meta[name="description"]'), desc0 = desc.content;
  function paint() {
    for (const [e, fr, key] of blocs) { const v = LG.fr() ? fr : $t(key); if (e.innerHTML !== v) e.innerHTML = v; }
    LG.page(document);
    desc.content = $t(desc0);
    $('a[href^="mailto:"]').href = 'mailto:contact.miroir@proton.me?subject=' + encodeURIComponent($t('Retour sur Miroir'));
    $$('[data-lang]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.lang === LG.lang())));
  }
  LG.reload(); // en.js est arrivé : le titre de l'onglet peut suivre
  paint();
  doc.classList.add('pret');
  $$('[data-lang]').forEach(b => b.addEventListener('click', () => LG.set(b.dataset.lang)));

  /* ---------- Comptage anonyme ----------
   * Si le script est bloqué ou absent, il ne se passe rien. S'il n'est pas encore arrivé, l'événement attend son chargement.
   * GoatCounter n'accepte pas de « / » au début du nom d'un événement : event/open-app, pas /event/open-app. */
  let wait = [];
  const gc = $('script[data-goatcounter]');
  function track(name, title) {
    const hit = { path: 'event/' + name, title, event: true };
    try {
      if (window.goatcounter && window.goatcounter.count) window.goatcounter.count(hit);
      else if (wait) wait.push(hit);
    } catch (_) { /* le comptage ne doit jamais gêner la visite */ }
  }
  if (gc) {
    gc.addEventListener('load', () => { const w = wait || []; wait = null; if (window.goatcounter && window.goatcounter.count) w.forEach(h => { try { window.goatcounter.count(h); } catch (_) { /* idem */ } }); });
    gc.addEventListener('error', () => { wait = null; });
  }

  document.addEventListener('click', e => { if (e.target.closest('[data-open]')) track('open-app', "Ouvrir l'application"); }, true);

  /* ---------- Cohabitation avec l'appli ----------
   * Le script hors ligne de Miroir couvre tout /miroir/, donc aussi ce dossier. Le site enregistre le sien, vide et limité à son
   * dossier : le navigateur choisit toujours le plus précis, et le site reste le site. L'inverse (appli déjà installée, site jamais
   * visité) est rattrapé par app.js. */
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(() => { /* sans importance */ });

  /* ---------- Démo ---------- */
  let Demo = window.miroirDemo && window.miroirDemo(LG), phone = $('#phone'), late = false;
  const frame = $('#frame'), stage = $('#demo');
  const small = window.matchMedia('(max-width: 959px), (max-height: 560px)');
  let started = false, full = false, quitting = false, from = null;
  const extracts = () => $$('[data-extract]').forEach(el => Demo.extract(el, el.dataset.extract));
  if (Demo) {
    window.MiroirDemo = Demo;
    Demo.mount(phone);
    extracts();
    let rw = window.innerWidth;
    window.addEventListener('resize', () => { if (window.innerWidth === rw) return; rw = window.innerWidth; extracts(); });
  }
  // Autre langue : la page est réécrite sur place, la démo refaite au même écran. En plein écran, on attend qu'elle soit fermée
  function relang() {
    if (full) { late = true; return; }
    paint();
    $$('#install-msg, #copy-msg').forEach(e => { e.textContent = ''; });
    if (!Demo) return;
    const at = Demo.at, blank = phone.cloneNode(false);
    phone.replaceWith(blank); phone = blank;
    window.MiroirDemo = Demo = window.miroirDemo(LG);
    Demo.mount(phone);
    Demo.setPlat(...at);
    extracts();
  }
  LG.onChange(relang);
  const others = () => [$('.top'), $('main'), $('.foot')];
  function openDemo(plat, btn) {
    if (!Demo) return;
    if (!started) { started = true; track('demo', 'Démo lancée'); }
    if (plat) { while (!full && Demo.pop()); Demo.setPlat(plat); }
    phone.inert = false;
    doc.classList.add('demo-on');
    if (small.matches) {
      if (full) return;
      full = true; from = btn;
      document.body.append(frame);
      doc.classList.add('full');
      others().forEach(e => { e.inert = true; });
      Demo.setFull(true);
      history.pushState({ demo: 0 }, '');
      $('[data-demo-quit]').focus({ preventScroll: true });
    } else {
      if (plat) frame.scrollIntoView({ block: 'center' });
      $('.d-main', phone).focus({ preventScroll: true });
    }
  }
  function closeFull() {
    full = quitting = false;
    Demo.setFull(false);
    while (Demo.pop());
    others().forEach(e => { e.inert = false; });
    doc.classList.remove('full', 'demo-on');
    $('.ring', stage).after(frame);
    phone.inert = true;
    if (from) from.focus({ preventScroll: true });
    if (late) { late = false; relang(); }
  }
  $$('[data-demo]').forEach(b => b.addEventListener('click', () => openDemo(b.dataset.demo, b)));
  $('[data-demo-quit]').addEventListener('click', () => { quitting = true; history.go(-(Demo.open + 1)); });
  // Bouton Retour du téléphone : ferme d'abord la fiche ouverte, puis la démo
  window.addEventListener('popstate', () => { if (full && (quitting || !Demo.pop())) closeFull(); });

  /* ---------- Installation ---------- */
  const ua = navigator.userAgent, msg = $('#install-msg');
  const dev = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1) ? 'ios' : /Android/.test(ua) ? 'android' : 'pc';
  function showDev(d) {
    $$('[data-dev]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.dev === d)));
    $$('[data-panel]').forEach(p => { p.hidden = p.dataset.panel !== d; });
  }
  $$('[data-dev]').forEach(b => b.addEventListener('click', () => showDev(b.dataset.dev)));
  showDev(dev);
  if (/Instagram|FBAN|FBAV|FB_IAB|Snapchat|musical_ly|BytedanceWebview|TikTok/i.test(ua)) $('#inapp').hidden = false;
  let ask = null;
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); ask = e; });
  $('[data-install]').addEventListener('click', async () => {
    track('install-click', 'Installer Miroir');
    if (!ask) {
      showDev(dev);
      msg.textContent = dev === 'ios' ? $t("Sur iPhone et iPad, l'installation passe par Safari : suis les étapes.") : $t("Ton navigateur ne propose pas l'installation en un clic, ou Miroir est déjà installé. Sinon, suis les étapes.");
      return;
    }
    const e = ask;
    ask = null;
    try {
      await e.prompt();
      if ((await e.userChoice).outcome === 'accepted') {
        msg.textContent = $t('Installation en cours…');
        // Les fichiers de l'appli sont mis de côté tout de suite : elle s'ouvrira même en mode avion
        if (APP.origin === location.origin) await navigator.serviceWorker.register(new URL('sw.js', APP), { scope: APP.pathname });
      }
    } catch (_) { /* installation refusée ou déjà proposée : les étapes restent affichées */ }
  });
  window.addEventListener('appinstalled', () => { track('app-installed', 'Miroir installé'); msg.textContent = $t('Miroir est installé. Ouvre-le une première fois avec du réseau, puis fais le test du mode avion.'); });

  /* ---------- Copie de l'adresse ---------- */
  $('[data-copy]').addEventListener('click', async () => {
    const out = $('#copy-msg'), box = $('#mail');
    try { await navigator.clipboard.writeText(box.textContent.trim()); out.textContent = $t('Adresse copiée.'); } catch (_) {
      const r = document.createRange(), s = window.getSelection();
      r.selectNodeContents(box); s.removeAllRanges(); s.addRange(r);
      let ok = false;
      try { ok = document.execCommand('copy'); } catch (e) { /* sélection manuelle */ }
      out.textContent = ok ? $t('Adresse copiée.') : $t("L'adresse est sélectionnée : copie-la depuis le menu de ton appareil.");
    }
  });
})();
