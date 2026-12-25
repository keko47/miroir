/* Miroir 5.6.0 — les images à partager : une anecdote, le bilan d'une année, le résumé d'une plateforme.
 * Dessinées dans la page (zone de dessin du navigateur), sans serveur ni image extérieure. Toujours sur fond noir, quel que soit le thème.
 * Deux formats, chacun avec sa mise en page : Story (9:16) et Carré (1:1).
 * L'image est faite pour être publiée. Bilan et résumé ne reçoivent que des libellés fixes, des nombres et des dates : aucun nom, pseudo (pas
 * même le tien), mot, titre ni recherche ne leur est donné. Seule une anecdote peut citer quelqu'un ; ses noms se floutent, et un nom
 * flouté n'est jamais dessiné. */
function miroirCards(U) {
  'use strict';
  const { S, E, $, esc, n, sheet, toast, ICON, PLAT_ICON, PLAT_NAME, mascot, nbspFr, LG, $t, word } = U;
  const FORMATS = LG.keep(() => ({
    story: { id: 'story', name: $t('Story'), ratio: '9:16', w: 1080, h: 1920, m: 56, top: 190, end: 1734, foot: 1816 }, // le haut et le bas restent libres : les réseaux y posent leurs boutons
    carre: { id: 'carre', name: $t('Carré'), ratio: '1:1', w: 1080, h: 1080, m: 48, top: 48, end: 976, foot: 1040 },
  }));
  // Les couleurs du thème sombre de style.css (un test vérifie qu'elles n'en divergent pas)
  const INK = '#f4f2f7', INK2 = '#b3adc0', INK3 = '#9b95a8', S1 = '#121017', S2 = '#1c1924', S3 = '#28242f', LINE = '#26222e', VIO = '#a77bff', ACC = '#6200ee';
  const TONE = { instagram: ['#ee6fa0', '#331e2c'], youtube: ['#ff8f73', '#332224'], snapchat: ['#f4df66', '#2b2720'], tiktok: ['#45eddf', '#182b2f'], facebook: ['#8ab8ff', '#24293a'], messenger: ['#c47fe6', '#2e2238'], whatsapp: ['#4bb84f', '#1a2c1d'], netflix: ['#ff3b47', '#2e1116'], miroir: [VIO, '#251745'] };
  const tone = p => TONE[p] || TONE.miroir;
  const FAMILY = 'system-ui, "Google Sans Text", Roboto, -apple-system, "Segoe UI", sans-serif';

  /* ================= Le crayon ================= */
  // Dessins vectoriels de l'appli (petit miroir, icônes) : les classes portent les couleurs, comme dans style.css
  const STYLE = {
    mfr: { fill: '#0b0a0f', stroke: VIO, lw: 6 }, mhd: { fill: S3, stroke: '#3b3646', lw: 2 }, msh: { fill: 'rgba(0,0,0,.35)' },
    mgl: { stroke: 'rgba(255,255,255,.22)', lw: 5 }, mfc: { stroke: INK, lw: 3.5 }, mf: { fill: INK, stroke: null },
    mm: { fill: VIO, stroke: null }, marm: { stroke: VIO, lw: 4 }, mh: { fill: VIO, stroke: null },
    mck: { fill: 'rgba(167,123,255,.22)' }, ma: { stroke: VIO, lw: 3 }, mono: { stroke: '#ffb74d', lw: 3.5 }, mz: { fill: INK3, text: true }, mt: { fill: INK3 },
  };
  function drawSVG(ctx, svg, x, y, scale, color) {
    const tpl = document.createElement('template');
    tpl.innerHTML = svg;
    const num = (el, k) => +el.getAttribute(k) || 0, paint = v => (v === 'currentColor' ? color : v === 'none' ? null : v);
    ctx.save();
    ctx.translate(x, y); ctx.scale(scale, scale);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.textAlign = 'left';
    (function walk(el, st) {
      for (const ch of el.children) {
        const own = (ch.getAttribute('class') || '').split(/\s+/).map(c => STYLE[c]).filter(Boolean), at = {};
        for (const k of ['fill', 'stroke']) if (ch.hasAttribute(k)) at[k] = paint(ch.getAttribute(k));
        const s = Object.assign({ fill: null, stroke: null, lw: 1 }, st, ...own, at), tag = ch.tagName.toLowerCase();
        if (tag === 'g') { walk(ch, s); continue; }
        let p = null;
        if (tag === 'path') p = new Path2D(ch.getAttribute('d'));
        else if (tag === 'ellipse' || tag === 'circle') { p = new Path2D(); p.ellipse(num(ch, 'cx'), num(ch, 'cy'), num(ch, 'rx') || num(ch, 'r'), num(ch, 'ry') || num(ch, 'r'), 0, 0, Math.PI * 2); }
        else if (tag === 'rect') { p = new Path2D(); p.roundRect(num(ch, 'x'), num(ch, 'y'), num(ch, 'width'), num(ch, 'height'), num(ch, 'rx')); }
        else if (tag === 'text') { ctx.fillStyle = s.fill || INK3; ctx.font = `600 ${num(ch, 'font-size') || 14}px system-ui, sans-serif`; ctx.fillText(ch.textContent, num(ch, 'x'), num(ch, 'y')); }
        if (!p) continue;
        // Un élément sans classe ni couleur à lui hérite du trait de son groupe et n'est pas rempli (comme dans la feuille de style)
        if (s.fill && (own.length || at.fill || !st.stroke)) { ctx.fillStyle = s.fill; ctx.fill(p); }
        if (s.stroke) { ctx.strokeStyle = s.stroke; ctx.lineWidth = s.lw; ctx.stroke(p); }
      }
    })(tpl.content.firstElementChild, color ? { stroke: color, lw: 2 } : {});
    ctx.restore();
  }
  function pen(fmt) {
    const F = FORMATS[fmt] || FORMATS.story, cv = document.createElement('canvas');
    cv.width = F.w; cv.height = F.h;
    const ctx = cv.getContext('2d'), tight = 'letterSpacing' in ctx;
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, F.w, F.h);
    ctx.textBaseline = 'alphabetic';
    // Un grand chiffre se resserre, comme à l'écran
    const font = (fs, w) => { ctx.font = `${w || 400} ${fs}px ${FAMILY}`; if (tight) ctx.letterSpacing = fs >= 56 ? (-0.03 * fs).toFixed(1) + 'px' : '0px'; };
    const width = (t, fs, w) => { font(fs, w); return ctx.measureText(t).width; };
    // Plus grande taille, jusqu'à fs, à laquelle tous ces textes tiennent dans la largeur
    const fit = (texts, fs, w, maxW) => { let s = fs; for (const t of [].concat(texts)) { const m = width(t, s, w); if (m > maxW) s = Math.max(10, Math.floor((s * maxW) / m)); while (s > 10 && width(t, s, w) > maxW) s--; } return s; };
    const put = (t, x, y, fs, w, color, align) => { font(fs, w); ctx.fillStyle = color; ctx.textAlign = align || 'left'; ctx.fillText(t, x, y); ctx.textAlign = 'left'; };
    // Coupure en lignes, sur les espaces ordinaires seulement ; runs : [{ t, h }], h : un nom à flouter
    function wrap(runs, fs, w, maxW, hard) {
      font(fs, w);
      // hard : à la plus petite taille, un mot encore trop large (une adresse, un titre collé) est coupé plutôt que rogné
      const cut = t => { const L = ['']; for (const c of t) { if (L[L.length - 1] && ctx.measureText(L[L.length - 1] + c).width > maxW) L.push(''); L[L.length - 1] += c; } return L; };
      const toks = runs.flatMap(r => r.t.split(/( +)/).filter(Boolean).flatMap(t => (hard && ctx.measureText(t).width > maxW ? cut(t) : [t])).map(t => ({ t, h: r.h, sp: /^ +$/.test(t), w: ctx.measureText(t).width }))), lines = [];
      let line = [], x = 0;
      for (const k of toks) {
        if (k.sp) { if (line.length) { line.push(k); x += k.w; } continue; }
        if (x + k.w > maxW && line.length) { while (line.length && line[line.length - 1].sp) line.pop(); lines.push(line); line = []; x = 0; }
        line.push(k); x += k.w;
      }
      if (line.length) lines.push(line);
      return lines;
    }
    // Un mot plus large que la place réduit la taille au lieu de dépasser
    const wrapFit = (runs, fs, min, w, maxW, maxH, lh) => { for (let s = fs; ; s -= 2) { const L = wrap(runs, s, w, maxW, s <= min); if (s <= min || (L.length * s * lh <= maxH && L.every(l => l.reduce((t, k) => t + k.w, 0) <= maxW))) return { fs: s, lines: L, h: L.length * s * lh }; } };
    // Carte : surface de l'appli, ou teintée de sa plateforme par le haut
    function panel(x, y, w, h, plat) {
      ctx.beginPath(); ctx.roundRect(x, y, w, h, 44);
      if (plat) { const g = ctx.createLinearGradient(x, y, x + w * 0.35, y + h); g.addColorStop(0, tone(plat)[1]); g.addColorStop(0.8, S1); ctx.fillStyle = g; } else ctx.fillStyle = S1;
      ctx.fill();
      ctx.beginPath(); ctx.roundRect(x + 1, y + 1, w - 2, h - 2, 43); ctx.strokeStyle = LINE; ctx.lineWidth = 2; ctx.stroke();
    }
    // Icône de plateforme dans sa pastille
    function badge(plat, x, y, size) {
      ctx.beginPath(); ctx.roundRect(x, y, size, size, size * 0.3); ctx.fillStyle = tone(plat)[1]; ctx.fill();
      ctx.beginPath(); ctx.roundRect(x, y, size, size, size * 0.3); ctx.fillStyle = 'rgba(255,255,255,.05)'; ctx.fill();
      if (PLAT_ICON[plat]) drawSVG(ctx, PLAT_ICON[plat], x + size * 0.2, y + size * 0.2, (size * 0.6) / 24, tone(plat)[0]);
    }
    // Grande icône en filigrane, rognée par sa carte : l'identité de la plateforme, sans rien dire de plus
    function ghost(plat, x, y, w, h, size) {
      if (!PLAT_ICON[plat]) return;
      ctx.save(); ctx.beginPath(); ctx.roundRect(x, y, w, h, 44); ctx.clip(); ctx.globalAlpha = 0.09;
      drawSVG(ctx, PLAT_ICON[plat], x + w - size * 0.86, y + h - size * 0.82, size / 24, tone(plat)[0]);
      ctx.restore();
    }
    /* Colonnes, chacune à l'échelle de la plus haute. Une valeur nulle garde un trait éteint : on voit qu'il n'y a rien, pas qu'il manque.
     * marks : libellés sous les colonnes, [colonne, texte] */
    function bars(L, x, y, w, h, color, marks) {
      const fs = 24, foot = marks ? fs + 16 : 0, H = h - foot, gap = L.length > 12 ? 7 : 12, bw = (w - gap * (L.length - 1)) / L.length, max = Math.max(1, ...L);
      L.forEach((v, i) => { const b = v ? Math.max(8, (H * v) / max) : 6; ctx.beginPath(); ctx.roundRect(x + i * (bw + gap), y + H - b, bw, b, Math.min(bw / 2, 9, b / 2)); ctx.fillStyle = v ? color : S3; ctx.fill(); });
      for (const [i, t] of marks || []) { const cx = x + i * (bw + gap) + bw / 2, tw = width(t, fs, 500); put(t, Math.max(x, Math.min(x + w - tw, cx - tw / 2)), y + h - 2, fs, 500, INK3); }
    }
    // Signature discrète
    function sign() {
      const y = F.foot;
      ctx.strokeStyle = ACC; ctx.lineWidth = 4.5; ctx.beginPath(); ctx.ellipse(F.m + 12, y - 10, 10.5, 14, 0, 0, Math.PI * 2); ctx.stroke();
      put('Miroir', F.m + 38, y, 30, 600, INK2);
      put(U.CARD_SITE, F.m + 38 + width('Miroir', 30, 600) + 16, y, 27, 400, INK3);
    }
    return { F, cv, ctx, width, fit, put, wrap, wrapFit, panel, badge, ghost, bars, sign, mirror: (mood, x, y, h) => drawSVG(ctx, mascot(mood), x, y, h / 192) };
  }
  const plainRuns = t => [{ t: String(t), h: false }];
  const MONTHS = [...'JFMAMJJASOND'].map((c, i) => [i, c]), hours = () => [0, 6, 12, 18, 23].map(h => [h, LG.fr() ? h + ' h' : LG.hr(h)]);

  /* ================= Une anecdote ================= */
  // Morceaux de texte : visibles, ou à masquer (noms)
  function textRuns(text, hide) {
    let runs = [{ t: text, h: false }];
    for (const s of [...new Set(hide || [])].filter(Boolean).sort((a, b) => b.length - a.length)) {
      runs = runs.flatMap(r => (r.h || !r.t.includes(s) ? [r] : r.t.split(s).flatMap((p, i, arr) => (i < arr.length - 1 ? [{ t: p, h: false }, { t: s, h: true }] : [{ t: p, h: false }]))));
    }
    return runs.filter(r => r.t);
  }
  function drawFact(f, plat, blur, fmt) {
    const D = pen(fmt), { F, ctx } = D, M = F.m, W = F.w - 2 * M, story = F.id === 'story', runs = textRuns(nbspFr(f.text), (f.hide || []).map(nbspFr)), LH = 1.32, name = PLAT_NAME[plat] || 'Miroir';
    let y = F.top, h;
    if (story) {
      // La carte du petit miroir, puis le texte ; les deux ensemble au milieu de l'écran
      const T = D.wrapFit(runs, 84, 44, 500, W - 112, 820, LH), th = Math.max(400, T.h + 128), mh = Math.min(760, F.end - F.top - th - 20);
      y += (F.end - F.top - mh - 20 - th) / 2;
      D.panel(M, y, W, mh, plat);
      D.badge(plat, M + 40, y + 40, 84);
      D.put($t('Une anecdote'), M + 148, y + 74, 30, 500, INK2); D.put(name, M + 148, y + 114, 40, 600, INK);
      const s = Math.min(530, mh - 170); D.mirror(f.mood, F.w / 2 - (80 * s) / 192, y + mh - s - 28, s);
      y += mh + 20; h = th; text(T, M, y, W, h, 56);
    } else {
      // Le petit miroir et la plateforme côte à côte, le texte sur toute la largeur
      const T = D.wrapFit(runs, 72, 36, 500, W - 104, 560, LH), th = Math.min(640, Math.max(420, T.h + 104)), top = F.end - F.top - th - 18, mw = 344;
      D.panel(M, y, mw, top, plat); const s = Math.min(270, top - 36); D.mirror(f.mood, M + mw / 2 - (80 * s) / 192, y + (top - s) / 2, s);
      D.panel(M + mw + 18, y, W - mw - 18, top); D.ghost(plat, M + mw + 18, y, W - mw - 18, top, Math.min(360, top)); D.badge(plat, M + mw + 58, y + top / 2 - 78, 72);
      D.put($t('Une anecdote'), M + mw + 58, y + top / 2 + 48, 32, 500, INK2); D.put(name, M + mw + 58, y + top / 2 + 98, 48, 600, INK);
      y += top + 18; text(T, M, y, W, th, 52);
    }
    function text(T, x0, y0, w, h0, pad) {
      D.panel(x0, y0, w, h0);
      const lh = T.fs * LH, t0 = y0 + (h0 - T.h) / 2;
      T.lines.forEach((line, i) => {
        let x = x0 + pad;
        const base = t0 + i * lh + T.fs * 0.98;
        for (const k of line) {
          if (k.h && blur && !k.sp) {
            // Tache floue de la largeur du nom : le nom lui-même n'est jamais dessiné
            ctx.save();
            if ('filter' in ctx) ctx.filter = 'blur(9px)';
            ctx.fillStyle = 'rgba(244,242,247,.42)';
            ctx.beginPath(); ctx.roundRect(x + 2, base - T.fs * 0.72, Math.max(8, k.w - 4), T.fs * 0.82, T.fs * 0.3); ctx.fill();
            ctx.restore();
          } else if (!k.sp) D.put(k.t, x, base, T.fs, 500, INK);
          x += k.w;
        }
      });
    }
    D.sign();
    return D.cv;
  }

  /* ================= Une plateforme en grand : son résumé, ou l'année quand elle est seule =================
   * R : { plat, kicker, title, n, label, per, tiles: [[nombre, libellé, période]], charts: [{ title, note, list, marks }], legend } */
  function drawSolo(R, fmt) {
    const D = pen(fmt), { F } = D, M = F.m, W = F.w - 2 * M, G = 20, [col] = tone(R.plat), story = F.id === 'story', tiles = R.tiles.slice(0, story ? 6 : 4), charts = R.charts.filter(c => c.list.some(Boolean));
    function tile(t, x, y, w, h) {
      const p = 32, L = D.wrapFit(plainRuns(t[1]), 30, 24, 400, w - 2 * p, 76, 1.22), per = t[2] ? 32 : 0, fs = D.fit(n(t[0]), Math.max(52, Math.min(84, Math.round((h - 2 * 28 - 14 - L.h - per) / 0.78))), 600, w - 2 * p), tot = fs * 0.78 + 14 + L.h + per, y0 = y + (h - tot) / 2;
      D.panel(x, y, w, h);
      D.put(n(t[0]), x + p - fs * 0.03, y0 + fs * 0.76, fs, 600, INK);
      L.lines.forEach((l, i) => D.put(l.map(k => k.t).join(''), x + p, y0 + fs * 0.78 + 14 + L.fs * (0.92 + i * 1.22), L.fs, 400, INK2));
      if (per) D.put(t[2], x + p, y0 + tot, D.fit(t[2], 25, 400, w - 2 * p), 400, INK3);
    }
    function chart(c, x, y, w, h) {
      const p = 34;
      D.panel(x, y, w, h);
      D.put(c.title, x + p, y + p + 26, 32, 600, INK);
      if (c.note) D.put(c.note, x + w - p, y + p + 26, D.fit(c.note, 27, 400, w - 2 * p - D.width(c.title, 32, 600) - 24), 400, INK3, 'right');
      D.bars(c.list, x + p, y + p + 56, w - 2 * p, h - 2 * p - 56, col, c.marks);
    }
    function hero(x, y, w, h, head) {
      const p = story ? 48 : 40, big = n(R.n), low = big.includes(',') ? 0.12 : 0, /* une virgule anglaise descend sous la ligne : la suite s'écarte */ room = h - 2 * p - head, fs = D.fit(big, Math.min(story ? 270 : 184, Math.round(room * ((story ? 0.62 : 0.56) - low / 2))), 600, w - 2 * p), L = D.wrapFit(plainRuns(R.label), story ? 50 : 38, 28, 500, w - 2 * p, 110, 1.2), P = R.per ? D.wrapFit(plainRuns(R.per), story ? 32 : 27, 24, 400, w - 2 * p, 76, 1.25) : null;
      const tot = fs * (0.76 + low) + 22 + L.h + (P ? 8 + P.h : 0), y0 = y + p + head + Math.max(0, (room - tot) / 2);
      D.put(big, x + p - fs * 0.04, y0 + fs * 0.74, fs, 600, INK);
      let yy = y0 + fs * (0.76 + low) + 22;
      for (const [T, w8, c] of [[L, 500, INK], ...(P ? [[P, 400, INK2]] : [])]) { T.lines.forEach((l, i) => D.put(l.map(k => k.t).join(''), x + p, yy + T.fs * (0.92 + i * 1.2), T.fs, w8, c)); yy += T.h + 8; }
    }
    if (story) {
      let y = F.top;
      D.badge(R.plat, M, y, 104);
      D.put(R.kicker, M + 130, y + 36, 36, 500, INK2);
      D.put(R.title, M + 130, y + 98, D.fit(R.title, 70, 600, W - 130 - 150), 600, INK);
      D.mirror('fier', F.w - M - 118, y - 28, 142);
      y += 104 + 28;
      const rows = Math.ceil(tiles.length / 2), left = F.end - y, th = 172, ch = Math.min(charts.length, 2, Math.max(1, Math.floor((left - 430 - rows * (th + G)) / 262))), used = rows * (th + G) + ch * G, free = left - used, hh = ch ? Math.min(560, Math.max(400, free * (ch > 1 ? 0.42 : 0.56))) : Math.min(700, free);
      D.panel(M, y, W, hh, R.plat); D.ghost(R.plat, M, y, W, hh, Math.min(hh, 480)); hero(M, y, W, hh, 0); y += hh + G;
      tiles.forEach((t, i) => { const wide = i === tiles.length - 1 && tiles.length % 2, tw = wide ? W : (W - G) / 2; tile(t, M + (i % 2) * ((W - G) / 2 + G), y + Math.floor(i / 2) * (th + G), tw, th); });
      y += rows * (th + G);
      const cH = ch ? (F.end - y - (ch - 1) * G) / ch : 0;
      charts.slice(0, ch).forEach((c, i) => chart(c, M, y + i * (cH + G), W, cH));
    } else {
      // Asymétrique : la grande carte et deux tuiles en haut ; dessous, les graphiques et le reste
      const y = F.top, H = F.end - F.top, lw = tiles.length ? 590 : W, rw = W - lw - G, low = charts.length || tiles.length > 2, h1 = low ? 500 : H, h2 = H - h1 - G, head = 108;
      D.panel(M, y, lw, h1, R.plat); D.ghost(R.plat, M, y, lw, h1, 340); D.badge(R.plat, M + 40, y + 38, 80);
      D.put(R.kicker, M + 140, y + 66, 28, 500, INK2); D.put(R.title, M + 140, y + 110, D.fit(R.title, 46, 600, lw - 180), 600, INK);
      hero(M, y, lw, h1, head);
      const stack = (L, x, y0, w, h) => L.forEach((t, i) => { const th = (h - G * (L.length - 1)) / L.length; tile(t, x, y0 + i * (th + G), w, th); });
      if (tiles.length) stack(tiles.slice(0, 2), M + lw + G, y, rw, h1);
      if (low) {
        const rest = tiles.slice(2), cw = !charts.length ? 0 : rest.length ? lw : W, y2 = y + h1 + G;
        if (charts.length) { const two = charts.length > 1 && h2 > 520, k = two ? 2 : 1, cH = (h2 - (k - 1) * G) / k; charts.slice(0, k).forEach((c, i) => chart(c, M, y2 + i * (cH + G), cw, cH)); }
        if (rest.length) { if (charts.length) stack(rest, M + lw + G, y2, rw, h2); else rest.forEach((t, i) => tile(t, M + i * ((W - G) / 2 + G), y2, rest.length > 1 ? (W - G) / 2 : W, h2)); }
      }
    }
    D.sign();
    return D.cv;
  }

  /* ================= Le bilan d'une année, une à huit plateformes =================
   * Une seule : sa carte en grand. Deux à quatre : une carte chacune. Cinq et plus : une ligne chacune, toutes de la même taille.
   * Huit (5.7) : l'en-tête et les marges cèdent un peu de place, les textes gardent leur taille.
   * shown reçoit combien de nombres chaque ligne a pu montrer : la description de l'image ne dit rien de plus que l'image */
  function drawYear(year, C, fmt, shown = {}) {
    if (C.length === 1) {
      const c = C[0], [h, ...rest] = c.rows;
      return drawSolo({ plat: c.id, kicker: $t`Mon année sur ${c.label}`, title: String(year), n: h.n, label: h.label, per: c.period || h.period, tiles: rest.map(r => [r.n, r.label, r.period]),
        charts: [{ title: $t('Mois par mois'), note: h.label, list: c.months, marks: MONTHS }] }, fmt);
    }
    const D = pen(fmt), { F } = D, M = F.m, W = F.w - 2 * M, story = F.id === 'story', many = C.length > 4, full = C.length > 7, G = full ? (story ? 14 : 10) : many ? (story ? 16 : 12) : 20, half = (W - G) / 2;
    // En-tête : l'année en très grand, un peu moins haut quand il y a beaucoup de lignes à loger dessous
    const hh = story ? (full ? 220 : many ? 244 : 300) : full ? 106 : many ? 126 : 152, p0 = story ? 48 : 34, ms = story ? (full ? 170 : many ? 186 : 226) : full ? 88 : many ? 104 : 122, mx = F.w - M - p0 - ms * 0.83;
    D.panel(M, F.top, W, hh, 'miroir');
    // Netflix n'est pas un réseau : avec lui, le titre change d'un mot
    D.put(C.some(c => c.id === 'netflix') ? $t('Mon année en ligne') : $t('Mon année sur les réseaux'), M + p0, F.top + (story ? (full ? 58 : many ? 64 : 74) : full ? 34 : many ? 42 : 50), story ? 38 : full ? 25 : 29, 500, INK2);
    D.put(String(year), M + p0 - 6, F.top + hh - (story ? (full ? 64 : many ? 70 : 78) : full ? 19 : many ? 20 : 26), story ? (full ? 116 : many ? 128 : 170) : full ? 56 : many ? 68 : 92, 600, INK);
    const legend = [$t('Une barre par mois,'), $t('chaque plateforme à son échelle.')];
    if (story) D.put(legend.join(' '), M + p0, F.top + hh - (full ? 24 : many ? 28 : 34), 27, 400, INK3); else legend.forEach((t, i) => D.put(t, mx - 26, F.top + hh / 2 - 4 + i * 32, 24, 400, INK3, 'right'));
    D.mirror('fier', mx, F.top + (hh - ms) / 2, ms);
    /* Une carte par plateforme : le premier nombre en grand, les autres dessous, les douze mois en bas. Dans une petite carte, le libellé
     * passe à côté du nombre. Chaque nombre garde sa vraie période quand elles diffèrent */
    const Y0 = F.top + hh + G, H = F.end - Y0;
    function card(c, x, y, w, h) {
      const small = h < 420, p = small ? 28 : 36, [col] = tone(c.id), bs = small ? 52 : 68, [a, ...rest] = c.rows, iw = w - 2 * p, wide = w > 700, lx = x + p + bs + 16, lw = iw - bs - 16;
      D.panel(x, y, w, h, c.id); D.badge(c.id, x + p, y + p, bs);
      if (c.period) { D.put(c.label, lx, y + p + bs * 0.4, small ? 28 : 33, 600, col); D.put(c.period, lx, y + p + bs * 0.96, D.fit(c.period, 24, 400, lw), 400, INK2); }
      else D.put(c.label, lx, y + p + bs * 0.68, small ? 32 : 38, 600, col);
      const top = y + p + bs + (small ? 16 : 26), bot = y + h - p, line = r => (r.period ? 63 : 40), listH = rest.reduce((t, r) => t + line(r), 0), colW = wide ? iw * 0.5 - 20 : iw;
      let yy;
      if (small && !wide) {
        const la = D.fit(a.label, 27, 500, iw * 0.62), pw = a.period ? D.fit(a.period, 23, 400, iw * 0.62) : 0, tw = Math.max(D.width(a.label, la, 500), pw ? D.width(a.period, pw, 400) : 0), fs = D.fit(n(a.n), 84, 600, iw - tw - 18), nx = x + p + D.width(n(a.n), fs, 600) + 14;
        yy = top + 62;
        D.put(n(a.n), x + p - fs * 0.03, yy, fs, 600, INK);
        D.put(a.label, nx, yy - (pw ? 27 : 2), la, 500, INK); if (pw) D.put(a.period, nx, yy + 1, pw, 400, INK3);
      } else {
        const per = a.period ? 30 : 0, room = bot - top, need = 40 + per + (wide ? 0 : listH + 14), fs = D.fit(n(a.n), Math.max(64, Math.min(wide ? 156 : 132, Math.round((room - need - (small ? 60 : 130)) / 0.76))), 600, colW);
        yy = top + fs * 0.75;
        D.put(n(a.n), x + p - fs * 0.03, yy, fs, 600, INK); yy += 42;
        D.put(a.label, x + p, yy, D.fit(a.label, 31, 500, colW), 500, INK);
        if (per) { yy += 31; D.put(a.period, x + p, yy, D.fit(a.period, 25, 400, colW), 400, INK3); }
      }
      let lyy = wide ? top + 2 : yy + (small ? 8 : 18);
      const lxx = wide ? x + p + iw * 0.5 + 20 : x + p, nf = D.fit(rest.map(r => n(r.n)), 33, 600, colW * 0.36), nw = Math.max(0, ...rest.map(r => D.width(n(r.n), nf, 600)));
      for (const r of rest) {
        lyy += 38;
        D.put(n(r.n), lxx, lyy, nf, 600, INK); D.put(r.label, lxx + nw + 14, lyy, D.fit(r.label, 27, 400, colW - nw - 14), 400, INK2);
        if (r.period) { lyy += 25; D.put(r.period, lxx + nw + 14, lyy, D.fit(r.period, 23, 400, colW - nw - 14), 400, INK3); }
      }
      const b0 = Math.max(yy, lyy) + (small ? 18 : 28), bh = bot - b0;
      if (bh >= 20) D.bars(c.months, x + p, b0, iw, bh, col, bh > 96 ? MONTHS : null);
    }
    /* Une ligne par plateforme : son nom et son premier nombre à gauche, ses douze mois à droite. Les nombres suivants viennent dessous,
     * tant qu'ils tiennent à une taille lisible */
    function band(c, x, y, w, h) {
      const p = full ? (story ? 22 : 12) : story ? 28 : 18, px = Math.max(p, full ? 26 : 0) /* une carte basse et très ronde : rien dans ses coins */, [col] = tone(c.id), [a, ...rest] = c.rows, room = h - 2 * p, k = Math.min(1.3, room / 116), bs = Math.min(92, room), bw = w * 0.31, bx = x + w - px - bw, tx = x + px + bs + (story ? 28 : 22), tw = bx - tx - 28, per = c.period || a.period;
      D.panel(x, y, w, h, c.id); D.badge(c.id, x + px, y + (h - bs) / 2, bs);
      const fN = Math.round(Math.max(27, Math.min(36, 30 * k))), fL = story ? 28 : 26, fO = 25, third = room >= 104 && rest.length > 0, lw = D.width(a.label, fL, 500), fB = D.fit(n(a.n), Math.round(Math.max(46, 62 * k)), 600, Math.max(tw * 0.3, tw - lw - 14)), g = Math.max(12, (room - (fN + fB + (third ? fO : 0)) * 0.75) / (third ? 3 : 2.4));
      let yy = y + (h - (fN + fB + (third ? fO : 0)) * 0.75 - g * (third ? 2 : 1)) / 2 + fN * 0.75;
      D.put(c.label, tx, yy, fN, 600, col);
      if (per) { const lx = D.width(c.label, fN, 600) + 16; D.put(per, tx + lx, yy, D.fit(per, 25, 400, tw - lx), 400, INK3); }
      yy += g + fB * 0.75;
      const nw = D.width(n(a.n), fB, 600);
      D.put(n(a.n), tx - fB * 0.03, yy, fB, 600, INK); D.put(a.label, tx + nw + 14, yy, D.fit(a.label, fL, 500, tw - nw - 14), 500, INK);
      shown[c.id] = 1;
      if (third) {
        yy += g + fO * 0.75;
        let lx = tx;
        for (const r of rest) {
          const t = r.label + (r.period ? ` (${r.period})` : ''), v = D.width(n(r.n), fO, 600) + 8, all = v + D.width(t, fO, 400);
          if (lx + all > tx + tw) break; // plutôt un nombre de moins qu'un nombre illisible
          D.put(n(r.n), lx, yy, fO, 600, INK2); D.put(t, lx + v, yy, fO, 400, INK2); lx += all + 24; shown[c.id]++;
        }
      }
      D.bars(c.months, bx, y + p, bw, room, col, null);
    }
    if (many) { const h = (H - G * (C.length - 1)) / C.length; C.forEach((c, i) => band(c, M, Y0 + i * (h + G), W, h)); }
    else if (C.length === 2) { if (story) C.forEach((c, i) => card(c, M, Y0 + i * ((H - G) / 2 + G), W, (H - G) / 2)); else C.forEach((c, i) => card(c, M + i * (half + G), Y0, half, H)); }
    else if (C.length === 3) { const h1 = story ? H * 0.42 : H * 0.47; card(C[0], M, Y0, W, h1); C.slice(1).forEach((c, i) => card(c, M + i * (half + G), Y0 + h1 + G, half, H - h1 - G)); }
    else C.forEach((c, i) => card(c, M + (i % 2) * (half + G), Y0 + Math.floor(i / 2) * ((H - G) / 2 + G), half, (H - G) / 2));
    D.sign();
    return D.cv;
  }
  const drawResume = (R, fmt) => drawSolo({ plat: R.plat, kicker: $t('Mon résumé'), title: PLAT_NAME[R.plat] || '', n: R.n, label: R.label, per: R.per, tiles: R.tiles, charts: resumeCharts(R) }, fmt);
  // Le rythme : les heures, puis les douze derniers mois de l'archive
  const MONTH_YEAR = LG.date({ month: 'short', year: 'numeric' });
  function resumeCharts(R) {
    const L = [], H = R.hours;
    if (H && H.some(Boolean)) L.push({ title: $t('Mon rythme'), note: $t`pic vers ${H.indexOf(Math.max(...H))}\u00a0h`, list: H, marks: hours() });
    const ks = Object.keys(R.months || {}).filter(k => R.months[k] > 0).sort();
    if (ks.length > 2) {
      const [y, m] = ks[ks.length - 1].split('-').map(Number), M = Array.from({ length: 12 }, (_, i) => new Date(y, m - 12 + i, 15)), lab = d => MONTH_YEAR.format(d);
      L.push({ title: $t('Les douze derniers mois'), note: '', list: M.map(d => R.months[d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0')] || 0), marks: [[0, lab(M[0])], [11, lab(M[11])]] });
    }
    return L;
  }

  /* ================= L'atelier : aperçu, format, partage =================
   * o : title, share (titre du partage), file(st, format), click(e, st) → vrai s'il faut redessiner, faux si le clic ne le regarde pas,
   *     paint(st) → { cv, alt, top (boutons au-dessus), notes }, ou { empty: phrase } */
  async function studio(o) {
    const sh = sheet(o.title), st = { fmt: FORMATS[S.ui.cardFmt] ? S.ui.cardFmt : 'story', blob: null, url: '', turn: 0 };
    sh.lockClose = true;
    sh.body.innerHTML = `<p class="hint">${$t`Dessin de l'image…`}</p>`;
    const free = () => { if (st.url) URL.revokeObjectURL(st.url); st.url = ''; st.blob = null; };
    sh.onClose = free;
    const draw = async () => {
      const turn = ++st.turn, r = await o.paint(st);
      if (sh.closed || turn !== st.turn) return;
      if (r.empty) { sh.body.innerHTML = `<p class="empty">${esc(r.empty)}</p>`; return; }
      const blob = await new Promise(ok => r.cv.toBlob(ok, 'image/png'));
      if (sh.closed || turn !== st.turn) return;
      free();
      if (!blob) { sh.body.innerHTML = `<p class="empty">${$t`Impossible de créer l'image sur ce navigateur.`}</p>`; return; }
      st.blob = blob; st.url = URL.createObjectURL(blob);
      sh.body.innerHTML = `<div class="seg2 fmt" role="group" aria-label="${$t`Format de l'image`}">${Object.values(FORMATS).map(f => `<button class="${f.id === st.fmt ? 'on' : ''}" data-cfmt="${f.id}" aria-pressed="${f.id === st.fmt}"><i class="fi ${f.id}" aria-hidden="true"></i>${f.name} (${f.ratio})</button>`).join('')}</div>${r.top || ''}
        <img class="yearimg ${st.fmt}" width="${FORMATS[st.fmt].w}" height="${FORMATS[st.fmt].h}" alt="${esc(r.alt)}">
        <div class="actions"><button class="btn pri" data-cshare>${ICON.share}${$t`Partager`}</button><button class="btn" data-csave>${ICON.save}${$t`Enregistrer`}</button></div>${r.notes || ''}`;
      $('.yearimg', sh.body).src = st.url;
    };
    sh.body.addEventListener('click', async e => {
      const f = e.target.closest('[data-cfmt]');
      if (f) { st.fmt = f.dataset.cfmt; S.ui.cardFmt = st.fmt; try { await E.kvSet(S.db, 'ui', S.ui); } catch (_) { /* le choix tient jusqu'à la fermeture */ } return draw(); }
      if (o.click && o.click(e, st)) return draw();
      if (!st.blob) return;
      const name = `${o.file(st)}-${st.fmt}.png`;
      if (e.target.closest('[data-csave]')) { U.saveImage(st.blob, name); return toast($t`Image enregistrée : ${name}`); }
      if (e.target.closest('[data-cshare]') && (await sendImage(st.blob, name, o.share(st))) === 'fichier') toast($t`Image enregistrée : ${name}`);
    });
    return draw();
  }
  // Partage natif du téléphone ; sinon, le fichier PNG est téléchargé. Rend 'partage', 'fichier', ou '' si tu as annulé
  async function sendImage(blob, name, title) {
    const file = new File([blob], name, { type: 'image/png' });
    if (navigator.canShare && navigator.share && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file], title }); return 'partage'; }
      catch (e) { if (e && e.name === 'AbortError') return ''; }
    }
    U.saveImage(blob, name);
    return 'fichier';
  }

  /* ---------- Une anecdote ---------- */
  function shareFact(f) {
    const named = !!(f.hide && f.hide.length), st0 = { blur: !!S.ui.discreet }, plat = S.plat || 'instagram';
    return studio({ title: $t('Partager une anecdote'), share: () => $t('Une anecdote Miroir'), file: () => 'miroir-anecdote-' + f.id,
      click: e => { const b = e.target.closest('[data-cblur]'); if (!b || S.ui.discreet) return false; st0.blur = !st0.blur; return true; },
      paint: async st => {
        const blur = st0.blur || !!S.ui.discreet;
        return { cv: drawFact(f, plat, blur, st.fmt), alt: named && blur ? $t('Une anecdote Miroir, noms floutés.') : $t`Une anecdote Miroir : ${f.text}`,
          top: named && !S.ui.discreet ? `<label class="switch"><input type="checkbox" data-cblur${blur ? ' checked' : ''}><span>${$t`Flouter les noms`}</span></label>` : '',
          notes: `<p class="faint">${!named ? $t('Aucun nom sur cette image.') : S.ui.discreet ? $t('Mode discret : les noms sont floutés.') : blur ? $t('Les noms sont remplacés par des taches floues : ils ne sont pas dans l\'image.') : $t('Les noms sont lisibles sur cette image.')}</p>` };
      } });
  }

  /* ---------- Le résumé de la plateforme affichée ---------- */
  function openResume() {
    const plat = S.plat || 'instagram', R0 = U.resumeOf(plat);
    if (!R0 || !R0.n) return toast($t('Pas encore assez de données pour un résumé.'));
    const R = { ...R0, plat, tiles: R0.tiles.filter(t => t && t[0] > 0).map(([k, one, many]) => [k, word(k, one, many)]) };
    return studio({ title: $t`Mon résumé ${PLAT_NAME[plat]}`, share: () => $t`Mon résumé ${PLAT_NAME[plat]}`, file: () => 'miroir-resume-' + plat,
      paint: async st => ({ cv: drawResume(R, st.fmt), alt: $t`Mon résumé ${PLAT_NAME[plat]}. ${n(R.n)} ${R.label}${R.per ? ', ' + R.per : ''}. ${R.tiles.map(t => `${n(t[0])} ${t[1]}`).join(', ')}.`,
        notes: `<p class="faint">${$t`Seulement des nombres et des dates : aucun nom, pseudo, mot, titre ni recherche n'est écrit sur l'image.`}${R.note ? ' ' + esc(R.note) : ''}</p>` }) });
  }

  /* ---------- Le bilan d'une année ---------- */
  const cardAlt = (year, C) => `${$t`Mon année ${year}.`} ` + C.map(c => $t`${`${c.label}${c.period ? ', ' + c.period : ''}`} : ${c.rows.map(r => `${n(r.n)} ${r.label}${r.period ? ` (${r.period})` : ''}`).join(', ')}.`).join(' ');
  async function openYear(year0) {
    const plats = U.platsWithData();
    if (!plats.length) return toast($t("Pas encore d'activité importée."));
    const label = Object.fromEntries(E.platforms().map(p => [p.id, p.short])), off = new Set();
    let years = null, year = 0;
    return studio({ title: $t('Ton année en image'), share: () => $t`Mon année ${year}`, file: () => 'miroir-bilan-' + year,
      click: e => {
        const y = e.target.closest('[data-cyear]'), p = e.target.closest('[data-cplat]');
        if (y) { year = +y.dataset.cyear; return true; }
        if (!p) return false;
        const id = p.dataset.cplat;
        if (!off.delete(id)) off.add(id);
        return true;
      },
      paint: async st => {
        if (!years) { const ys = new Set(); for (const id of plats) for (const y of E.cardYears(await U.cardRowsOf(id, 0))) ys.add(y); years = [...ys].sort((a, b) => b - a); year = years.includes(year0) ? year0 : years[0]; }
        if (!years.length) return { empty: $t('Aucune activité datée dans tes exports.') };
        const all = [];
        for (const id of plats) { const c = E.yearCard(id, label[id] || id, await U.cardRowsOf(id, year), year); if (c) all.push(c); }
        // Au moins une plateforme reste choisie ; toutes le sont d'abord
        let C = all.filter(c => !off.has(c.id));
        if (!C.length) { off.clear(); C = all; }
        const ig = C.some(c => c.id === 'instagram') && S.accounts.length > 1, shown = {}, cv = drawYear(year, C, st.fmt, shown), seen = C.map(c => ({ ...c, rows: c.rows.slice(0, shown[c.id] || c.rows.length) }));
        return { cv, alt: cardAlt(year, seen),
          top: `<div class="chips small" role="group" aria-label="${$t`Année`}">${years.map(y => `<button class="chip${y === year ? ' on' : ''}" data-cyear="${y}" aria-pressed="${y === year}">${y}</button>`).join('')}</div>
            ${all.length > 1 ? `<div class="chips small" role="group" aria-label="${$t`Plateformes sur l'image`}">${all.map(c => { const k = C.includes(c); return `<button class="chip${k ? ' on' : ''}" data-cplat="${esc(c.id)}" aria-pressed="${k}">${esc(c.label)}</button>`; }).join('')}</div>` : ''}`,
          notes: `<p class="faint">${$t`Seulement des totaux et des dates : aucun nom, pseudo, mot, titre ni recherche n'est écrit sur l'image.`}${all.length > 1 ? $t(' Touche une plateforme pour la retirer.') : ''}${seen.some((c, i) => c.rows.length < C[i].rows.length) ? $t(' Faute de place, certaines n\'y gardent que leurs premiers nombres : avec quatre plateformes ou moins, ils y sont tous.') : ''}${ig ? ` ${$t`Instagram : ${S.sel === 'all' ? $t('tes comptes réunis') : `${$t`compte`} <span class="pii">${esc(U.accLabel(S.sel))}</span> ${$t`seulement`}`}, comme en haut de l'écran.`}` : ''}</p>
            <p class="faint">${$t`Les dates sont celles de tes archives : une plateforme qui n'a gardé que quelques mois l'affiche.`}${C.some(c => c.id === 'snapchat') ? $t(' Snapchat n\'exporte presque aucun snap envoyé : seuls les reçus sont comptés.') : ''}${C.some(c => c.id === 'tiktok') ? $t(' TikTok compte une vidéo dès qu\'elle s\'affiche, même une seconde.') : ''}</p>` };
      } });
  }
  // Les deux tuiles « à partager » d'un accueil
  const tiles = () => `<div class="row2"><button class="tile x2" data-act="resume-img"><span class="l">${$t`À partager`}</span><span class="v vt">${$t`Mon résumé ${esc(PLAT_NAME[S.plat || 'instagram'])}`}</span><span class="d">${$t`Chiffres clés et rythme, sans aucun nom`}</span></button><button class="tile x2" data-act="bilan-img"><span class="l">${$t`Bilan annuel`}</span><span class="v vt">${$t`Ton année en image`}</span><span class="d">${$t`Toutes plateformes réunies, sans aucun nom`}</span></button></div>`;

  return { shareFact, openResume, openYear, tiles, draw: { fact: drawFact, year: drawYear, resume: drawResume }, FORMATS, TONE };
}
miroirCards.VERSION = '5.6.0';
