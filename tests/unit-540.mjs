// Tests unitaires de la 5.4.0 : pièces communes des accueils et des graphiques (kit.js), geste du sélecteur (lancés par unit.mjs)
export async function run({ E, vm, ok, eq, assert, readFileSync, here }) {
  const src = f => readFileSync(new URL(f, here), 'utf8');
  const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';'), n = x => Number(x).toLocaleString('fr-FR');
  const LG = E.LG, shown = [], U = { LG, $t: LG.$t, word: LG.word, S: { ui: {} }, E, $: () => null, $$: () => [], esc, n, pl: (k, a, b) => n(k) + ' ' + (k > 1 ? b : a), fd: t => 'j' + t, fdt: t => 'j' + t, DAYF: new Intl.DateTimeFormat('fr-FR'), ICON: {}, PLAT_ICON: { tiktok: '<svg></svg>' },
    bigNum: x => { shown.push(x); return `<div class="big">${n(x)}</div>`; }, homeQuip: () => { shown.push('constat'); return '<p class="quip home">…</p>'; }, backupReminder: () => '<button class="change bk"></button>' };
  const K = vm.runInNewContext(src('kit.js') + '\nmiroirKit;', { Intl, Math, Date, Object, Array, String, Number, Map, Set, document: {} })(U);

  ok('accueil : aucune tuile de côté ni trou dans la grille, de 1 à 9 tuiles, au téléphone (2 colonnes) comme sur ordinateur (4)', () => {
    eq(K.tiles([null, false, undefined]), '');
    for (let k = 1; k <= 9; k++) for (let w = -1; w < k; w++) {
      const h = K.tiles(Array.from({ length: k }, (_, i) => K.tile(`data-t="${i}"`, 'l', 'v', 'd', { w: i === w }))), T = [...h.matchAll(/<button class="tile([^"]*)" data-t="(\d+)"/g)].map(m => [m[1].trim().split(' ').filter(Boolean), +m[2]]);
      eq(T.map(t => t[1]).sort((a, b) => a - b), Array.from({ length: k }, (_, i) => i));
      // Place chaque tuile dans la grille, ligne après ligne : une ligne ne doit jamais finir sur un vide
      for (const cols of [2, 4]) { let c = 0; for (const [cls] of T) { const s = cols === 4 && cls.includes('x4') ? 4 : cls.includes('w') || (cols === 4 && cls.includes('x2')) ? 2 : 1; assert.ok(c + s <= cols, `${k} tuiles, large ${w}, ${cols} colonnes`); c = (c + s) % cols; } eq([k, w, cols, c], [k, w, cols, 0]); }
      if (k % 2 && w >= 0) assert.ok(T.find(t => t[1] === w)[0].includes('w'));
    }
  });
  ok('carte d\'ouverture : le constat est choisi après le grand chiffre, un seul par accueil ; le rappel de sauvegarde suit la carte', () => {
    shown.length = 0; const h = K.hero({ plat: 'tiktok', badge: 'Tik<Tok', n: 1200, sub: 'vidéos', per: 'du 1 au 2', quips: [] });
    eq(shown, [1200, 'constat']); eq(h.match(/class="quip home"/g).length, 1); assert.ok(h.indexOf('</section>') < h.indexOf('class="change bk"') && !h.includes('Tik<Tok'));
  });
  ok('mini-graphique : 24 mois au plus, terminés au dernier mois de l\'archive et non au mois en cours ; les heures si elle est courte ; rien sans donnée', () => {
    const M = {}; for (let i = 0; i < 40; i++) M[`${2020 + Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, '0')}`] = i + 1;
    const h = K.spark(M); eq(h.match(/<i /g).length, 24); assert.ok(/avr\.? 2023<\/span><\/div>$/.test(h), h.slice(-60)); assert.ok(h.includes('data-hh="100"'));
    eq(K.spark({ '2026-01': 1, '2026-02': 3, '2026-03': 2, '2026-04': 1 }).match(/<i /g).length, 12);
    assert.ok(K.spark({ '2026-01': 1 }, Array(24).fill(1)).includes('class="hours"')); eq(K.spark({ '2026-01': 1 }, null), ''); eq(K.spark(null, Array(24).fill(0)), '');
  });
  /* ---------- Geste du sélecteur (geste.js) : place de la liste et ligne visée ---------- */
  const { place, aim, cols } = vm.runInNewContext(src('geste.js') + '\nmiroirGeste;', { Math }), pill = { left: 116, right: 233, top: 14, bottom: 48 }, home = { left: 8, right: 107, top: 790, bottom: 838 };
  const homeAt = vh => ({ ...home, top: vh - 54, bottom: vh - 6 });
  ok('geste : le menu tient toujours à l\'écran, sous la pastille ou au-dessus d\'Accueil, de 320 à 1280 px et de 2 à 12 plateformes ; sinon il ne s\'ouvre pas', () => {
    for (const [r0, dir] of [[pill, 1], [home, -1]]) for (const vw of [320, 360, 412, 740, 1280]) for (const vh of [300, 360, 640, 844, 1000]) for (let k = 2; k <= 12; k++) {
      const r = dir > 0 ? r0 : homeAt(vh), b = place(r, dir, k, vw, vh), rows = Math.ceil(k / cols(k)); if (!b) { assert.ok((vh - 90) / rows < 45, `${k} plateformes sur ${vh} px : la place suffisait`); continue; }
      assert.ok(b.left >= 12 && b.left + b.width <= vw - 12 && b.top >= 12 && b.top + b.height <= vh - 12 && b.row >= 36 && b.row <= 52, JSON.stringify([vw, vh, k, b])); eq([b.rows, b.height], [rows, rows * b.row + 12]);
      assert.ok(dir > 0 ? b.top >= r.bottom + 8 : b.top + b.height <= r.top - 8);
    }
  });
  ok('geste : une liste jusqu\'à trois plateformes, puis deux colonnes ; huit, neuf et dix tiennent en pleine taille sur 360 × 640', () => {
    eq([2, 3, 4, 8, 9].map(k => cols(k)), [1, 1, 2, 2, 2]); for (const k of [8, 9, 10]) for (const b of [place(pill, 1, k, 360, 640), place(homeAt(640), -1, k, 360, 640)]) eq([b.row, b.rows, b.left, b.width], [52, Math.ceil(k / 2), 12, 336]);
  });
  ok('geste : chaque ligne se vise en son milieu ; le bouton, les côtés et le reste de l\'écran ne visent rien ; pas de clignotement entre deux lignes', () => {
    for (const [r, dir] of [[pill, 1], [home, -1]]) { const b = place(r, dir, 3, 412, 844), cx = (r.left + r.right) / 2, y = i => b.top + b.pad + (i + .5) * b.row;
      for (const x of [cx, b.left + b.width / 2]) eq([0, 1, 2].map(i => aim(b, x, y(i), -1)), [0, 1, 2]);
      eq([aim(b, cx, (r.top + r.bottom) / 2, -1), aim(b, cx, (r.top + r.bottom) / 2, dir > 0 ? 0 : 2), aim(b, cx, dir > 0 ? 800 : 20, -1), aim(b, Math.max(b.left + b.width, cx + 30) + 30, y(1), -1)], [-1, -1, -1, -1]);
      const edge = b.top + b.pad + b.row; eq([aim(b, cx, edge + 4, 0), aim(b, cx, edge - 4, 1), aim(b, cx, edge + 8, 0), aim(b, cx, edge - 8, 1)], [0, 1, 1, 0]);
    }
  });
  ok('geste, grille : chaque case se vise en son milieu, la dernière d\'un nombre impair sur toute sa largeur ; ni clignotement entre deux colonnes, ni case fantôme', () => {
    for (const k of [4, 5, 7, 8, 9, 12]) for (const [r, dir] of [[pill, 1], [homeAt(640), -1]]) { const b = place(r, dir, k, 360, 640), X = [b.left + b.width / 4, b.left + (3 * b.width) / 4], y = i => b.top + b.pad + (Math.floor(i / 2) + .5) * b.row, all = Array.from({ length: k }, (_, i) => i), mid = b.left + b.width / 2;
      eq(all.map(i => aim(b, X[i % 2], y(i), -1)), all); if (k % 2) eq([aim(b, X[1], y(k - 1), -1), aim(b, X[1], y(k - 1), k - 1)], [k - 1, k - 1]);
      eq([aim(b, mid + 8, y(0), 0), aim(b, mid - 8, y(0), 1), aim(b, mid + 12, y(0), 0), aim(b, mid - 12, y(0), 1)], [0, 1, 1, 0]); const e = b.top + b.pad + b.row; eq([aim(b, X[0], e + 4, 0), aim(b, X[0], e + 8, 0), aim(b, X[1], e + 8, 1)], [0, 2, 3]);
      eq([aim(b, (r.left + r.right) / 2, (r.top + r.bottom) / 2, 0), aim(b, X[0], dir > 0 ? 636 : 2, -1)], [-1, -1]);
      for (let x = b.left - 40; x < b.left + b.width + 40; x += 7) for (let y0 = 0; y0 < 640; y0 += 9) for (const cur of [-1, 0, k - 1]) { const i = aim(b, x, y0, cur); assert.ok(i >= -1 && i < k && Number.isInteger(i), [k, x, y0, i].join()); }
    }
  });
  ok('barres : la plus longue en gras, deux séries en violet et vert, libellés échappés', () => {
    const h = K.hbars([['a', 1], ['<b>', 5], ['c', 2]]); eq(h.match(/class="hb mx"><span class="hl">&#60;b&#62;/g).length, 1); assert.ok(!h.includes('hbars duo')); assert.ok(K.hbars([['a', 1], ['b', 2, 'mu']]).includes('hbars duo'));
    // Une liste de paires peut porter un troisième élément : il ne doit jamais passer pour une classe
    for (const f of ['tt-app.js', 'fb-app.js', 'ms-app.js', 'wa-app.js', 'nf-app.js', 'dc-app.js']) for (const m of src(f).matchAll(/hbars\(([A-Za-z.]+)\)/g)) assert.ok(false, `${f} : ${m[0]} donne une liste brute à hbars`);
  });
}
