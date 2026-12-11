/* Moritz muss ins Kino – Pixel-Jump-'n'-Run (Auto-Runner)
   Alles wird in Spielauflösung (VW × 216) gemalt und ganzzahlig hochskaliert. */
window.Game = (() => {
  'use strict';
  const VH = 216, LEN = 7400, END = 6930, NONE = 999;
  let VW = 384;
  const cv = document.getElementById('game'), ctx = cv.getContext('2d');
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.imageSmoothingEnabled = false; return [c, x]; };
  const [lo, g] = mk(VW, VH);
  let k = 1;

  /* ---------- Zufall ---------- */
  let seed = 1;
  const rnd = () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const ri = (a, b) => a + Math.floor(rnd() * (b - a + 1));
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => (v + .5) / 16);
  const bay = (x, y) => BAYER[(y & 3) * 4 + (x & 3)];
  const hash = (x, y) => { let h = x * 374761393 + y * 668265263; h = (h ^ h >>> 13) * 1274126177; return ((h ^ h >>> 16) >>> 0) / 4294967296; };

  /* ---------- Figuren-Atlas (1 Pixel = 1 Spielpixel) ---------- */
  const ATLAS = {"p_katha":{"x":0,"y":0,"w":30,"h":63,"n":2,"ax":15,"foot":63},"p_tom":{"x":62,"y":0,"w":30,"h":61,"n":2,"ax":15,"foot":61},"p_yannis":{"x":124,"y":0,"w":30,"h":59,"n":2,"ax":15,"foot":59},"p_daniel":{"x":186,"y":0,"w":30,"h":59,"n":2,"ax":15,"foot":59},"p_david":{"x":248,"y":0,"w":30,"h":59,"n":2,"ax":15,"foot":59},"p_anna":{"x":310,"y":0,"w":30,"h":56,"n":2,"ax":15,"foot":56},"p_paul":{"x":372,"y":0,"w":30,"h":55,"n":2,"ax":15,"foot":55},"p_noah":{"x":434,"y":0,"w":30,"h":54,"n":2,"ax":15,"foot":54},"mor_cheer":{"x":0,"y":64,"w":42,"h":51,"n":13,"ax":21.3,"foot":51},"p_aaron":{"x":559,"y":64,"w":30,"h":51,"n":2,"ax":15,"foot":51},"p_buket":{"x":621,"y":64,"w":30,"h":51,"n":2,"ax":15,"foot":51},"kim_cheer":{"x":0,"y":116,"w":40,"h":50,"n":14,"ax":20.0,"foot":50},"mor_run":{"x":0,"y":167,"w":44,"h":48,"n":20,"ax":34.0,"foot":48},"p_jiyoon":{"x":900,"y":167,"w":30,"h":48,"n":2,"ax":15,"foot":48},"mor_std":{"x":962,"y":167,"w":23,"h":47,"n":1,"ax":10.7,"foot":47},"kim_std":{"x":986,"y":167,"w":24,"h":45,"n":1,"ax":13.6,"foot":45},"dogstand":{"x":0,"y":216,"w":20,"h":14,"n":1,"ax":10.0,"foot":14},"dog":{"x":21,"y":216,"w":20,"h":14,"n":4,"ax":10,"foot":14},"hen0":{"x":105,"y":216,"w":13,"h":12,"n":5,"ax":6.5,"foot":12},"hen1":{"x":175,"y":216,"w":13,"h":12,"n":5,"ax":6.5,"foot":12},"hen2":{"x":245,"y":216,"w":13,"h":12,"n":5,"ax":6.5,"foot":12},"igel0":{"x":315,"y":216,"w":16,"h":11,"n":1,"ax":8.0,"foot":11},"igel1":{"x":332,"y":216,"w":16,"h":11,"n":1,"ax":8.0,"foot":11},"katze":{"x":349,"y":216,"w":12,"h":8,"n":1,"ax":6.0,"foot":7}};
  const atlas = new Image(); atlas.src = 'spr/atlas.png';
  function spr(name, f, x, y, flip) {
    const m = ATLAS[name]; if (!m || !atlas.complete || !atlas.naturalWidth) return;
    f = ((Math.floor(f) % m.n) + m.n) % m.n;
    const sx = m.x + f * (m.w + 1), dy = Math.round(y - m.foot);
    if (flip) { const dx = Math.round(x - (m.w - m.ax)); g.save(); g.translate(dx + m.w, dy); g.scale(-1, 1); g.drawImage(atlas, sx, m.y, m.w, m.h, 0, 0, m.w, m.h); g.restore(); }
    else g.drawImage(atlas, sx, m.y, m.w, m.h, Math.round(x - m.ax), dy, m.w, m.h);
  }

  /* ---------- Pixel-Karten mit automatischer Kontur ---------- */
  const OUT = '#0b0d0a';
  function pmap(rows, pal, outline = OUT) {
    const h = rows.length, w = rows[0].length, [c, x] = mk(w + 2, h + 2);
    if (outline) { x.fillStyle = outline; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (rows[j][i] !== '.') for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) x.fillRect(i + 1 + a, j + 1 + b, 1, 1); }
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const ch = rows[j][i]; if (ch !== '.') { x.fillStyle = pal[ch]; x.fillRect(i + 1, j + 1, 1, 1); } }
    return c;
  }
  const S = {};
  function buildSprites() {
    // Münze: 4 Drehphasen
    S.coin = [8, 6, 2, 6].map((cw, fi) => {
      const [c, x] = mk(10, 10); const cx = 5;
      for (let y = 0; y < 8; y++) for (let i = 0; i < 10; i++) {
        const dx = (i + .5 - cx) / (cw / 2 + .01), dy = (y + .5 - 4) / 4;
        if (dx * dx + dy * dy <= 1) { x.fillStyle = OUT; x.fillRect(i, y + 1, 1, 1); }
      }
      for (let y = 0; y < 8; y++) for (let i = 0; i < 10; i++) {
        const dx = (i + .5 - cx) / (cw / 2 - .7 + .01), dy = (y + .5 - 4) / 3.3;
        if (dx * dx + dy * dy <= 1) { x.fillStyle = dx < -.3 && dy < .2 ? '#fff1a8' : dx > .45 || dy > .6 ? '#b8862c' : '#f2c14e'; x.fillRect(i, y + 1, 1, 1); }
      }
      if (cw >= 6) { x.fillStyle = '#b8862c'; x.fillRect(cx - (fi === 1 ? 1 : 0), 3, 1, 4); }
      return c;
    });
    S.pop = pmap(['..wyw.w..', '.wwwwyww.', 'wywwwwwyw', '.wwywwyw.', 'rwrwrwrwr', 'rwrwrwrwr', '.rwrwrwr.', '.rwrwrwr.', '.rwrwrwr.', '..rwrwr..'], { w: '#f6f2e0', y: '#f2c14e', r: '#c0392b' });
    S.stone = pmap(['...gggg.....', '.ggLLgggg...', 'gLLgggggggg.', 'gLgggggggdgg', 'ggggggggddgg', 'gggggdggggdg', '.dddddddddd.'], { g: '#7e8580', L: '#b4b9b0', d: '#4a4f4c' });
    S.crate = pmap(['..c.c..c.c.c..', '..b.b..b.b.b..', '..b.b..b.b.b..', 'RRRRRRRRRRRRRR', 'RrrrrrrrrrrrrR', 'RrHHrrrrrrHHrR', 'RrrrrrrrrrrrrR', 'RRRRRRRRRRRRRR', 'RrrrrrrrrrrrrR', 'RrrrrrrrrrrrrR', 'RRRRRRRRRRRRRR'], { c: '#d9b44a', b: '#2c5a3a', R: '#7a2620', r: '#b8483a', H: '#3a1410' });
    S.pot = pmap(['..g.gg.g....', '.gGgGGgGg...', 'gGGgGGGgGg..', '.gGGgGGgG...', 'TTTTTTTTTT..', '.tttttttt...', '.tTttttTt...', '.tttttttt...', '..tttttt....', '..dddddd....'].map(r => r.slice(0, 10)), { g: '#2e5a32', G: '#4f8a44', T: '#c0683a', t: '#9a4f2c', d: '#6a3520' });
    S.basket = pmap(['..p.pp.p.p..', '.pPpPPpPpPp.', 'pPPpPPPpPPPp', 'bBbBbBbBbBbB', 'BbBbBbBbBbBb', 'bBbBbBbBbBbB', '.BbBbBbBbBb.', '..bbbbbbbb..'], { p: '#4a2a5a', P: '#7a4a8a', b: '#8a6a3a', B: '#b8935a' });
    S.wasp = [pmap(['...w.w...', '..wwwww..', 'kyykyyky.', 'yykyykyyS', '.kyykyk..'], { w: '#cfe6f0', y: '#f2c14e', k: '#1a1a14', S: '#3a2a10' }),
              pmap(['.........', '..w...w..', 'kyykyyky.', 'yykyykyyS', '.kyykyk..'], { w: '#cfe6f0', y: '#f2c14e', k: '#1a1a14', S: '#3a2a10' })];
    S.toxic = pmap(['.ssssssssss.', 'sLssssssssds', 'sLssssssssds', 'GGGGGGGGGGGG', 'sLsskkkksssd', 'sLskgkkgkssd', 'sLsskkkkssds', 'sLsssggsssds', 'GGGGGGGGGGGG', 'sLssssssssds', 'sLssssssssds', '.dddddddddd.'], { s: '#3a4440', L: '#6a7670', d: '#22292a', G: '#8fc96e', k: '#c8d4bd', g: '#1a201c' });
    S.drone = [pmap(['rrrrrr....rrrrrr', '...gg......gg...', '.gGGGGGGGGGGGGg.', 'gGGGGGeeeeGGGGGg', '.gGGGGGGGGGGGGg.', '...dd......dd...'], { r: '#cfd8d3', g: '#4a4f4c', G: '#7e8580', e: '#e04a3a', d: '#2a2e2c' }),
               pmap(['..rr........rr..', '...gg......gg...', '.gGGGGGGGGGGGGg.', 'gGGGGGeEeeGGGGGg', '.gGGGGGGGGGGGGg.', '...dd......dd...'], { r: '#cfd8d3', g: '#4a4f4c', G: '#7e8580', e: '#e04a3a', E: '#ffb0a0', d: '#2a2e2c' })];
    S.cone = pmap(['...oo...', '...oo...', '..oooo..', '..wwww..', '..oooo..', '.oooooo.', '.wwwwww.', '.oooooo.', 'oooooooo', 'dddddddd'], { o: '#e07a2e', w: '#f0ecd8', d: '#3a3e3e' });
    S.fence = pmap(['gggggggggggggggggg', 'g...g...g...g...gg', 'g...g...g...g...gg', 'g...g...g...g...gg', 'g...g...g...g...gg', 'gggggggggggggggggg', 'g...g...g...g...gg', 'g...g...g...g...gg', 'gggggggggggggggggg', '.d..............d.', 'dd..............dd'], { g: '#a9aea6', d: '#4a4f4c' });
    S.meteor = pmap(['..rrrr....', '.rRRRRr...', 'rRRcRRRr..', 'rRcccRRr..', 'rRRcRRRr..', '.rRRRRr...', '..rrrr....'], { r: '#2a2e2c', R: '#4a4f4c', c: '#b9dca0' });
    S.crater = pmap(['...rrrrrr.....', '.rrRRcRRRrr...', 'rRRRRRRcRRRr..', 'rrrrrrrrrrrrr.'], { r: '#2a2e2c', R: '#4a4f4c', c: '#8fc96e' });
    S.barrel = [0, 1, 2, 3].map(f => {
      const [c, x] = mk(16, 16), r = 7, cx = 8, cy = 8, a = f * Math.PI / 4;
      for (let j = 0; j < 16; j++) for (let i = 0; i < 16; i++) {
        const dx = i + .5 - cx, dy = j + .5 - cy, d = Math.hypot(dx, dy);
        if (d <= r + 1) { x.fillStyle = OUT; x.fillRect(i, j, 1, 1); }
        if (d <= r) {
          const along = Math.abs(dx * Math.cos(a) + dy * Math.sin(a));
          let col = d > r - 1.2 ? '#3b2416' : along < 1 ? '#2b2b28' : (d < 2 ? '#3b2416' : (dx * Math.sin(a) - dy * Math.cos(a)) > 0 ? '#9a6a3c' : '#7a4f2c');
          if (d < r - 1.2 && d > r - 2.4) col = '#555a55';
          x.fillStyle = col; x.fillRect(i, j, 1, 1);
        }
      }
      return c;
    });
    S.bigHeart = pmap(['.RR...RR.', 'RwrR.RrrR', 'RwrrRrrrR', 'RrrrrrrrR', '.RrrrrrR.', '..RrrrR..', '...RrR...', '....R....'], { R: '#9a2a22', r: '#e04a3a', w: '#ffd0c8' });
    S.heart = [pmap(['.rr.rr.', 'rRrrrrr', 'rrrrrrr', '.rrrrr.', '..rrr..', '...r...'], { r: '#d0473a', R: '#ffb0a0' }),
               pmap(['.rr.rr.', 'rrrrrrr', 'rrrrrrr', '.rrrrr.', '..rrr..', '...r...'], { r: '#3a3e3a' })];
    S.beacon = [0, 1].map(on => pmap(['.ggg.', 'gLLLg', 'gLLLg', '.ggg.', '..p..', '..p..', '..p..', '..p..', '..p..', '..p..', '..p..', '..p..', '..p..', '..p..', '..p..', '..p..', '..p..', '..p..', '.ppp.', 'ppppp'], { g: '#2a2e2c', L: on ? '#f2c66d' : '#4a4f4c', p: '#3a3e3a' }));
  }

  /* ---------- Pixel-Text (Silkscreen) ---------- */
  const FONT = 'Silkscreen';
  function ptextLo(c, str, x, y, col, align = 'left', sc = 1) { // auf Ebenen-Canvas, scharf
    const [t, tx] = mk(Math.max(8, str.length * 8 + 8), 12);
    tx.font = `8px ${FONT}`; tx.textBaseline = 'top'; tx.fillStyle = '#fff'; tx.fillText(str, 1, 1);
    const id = tx.getImageData(0, 0, t.width, t.height), d = id.data;
    let w = Math.ceil(tx.measureText(str).width) + 1;
    const ox = align === 'center' ? Math.round(x - w * sc / 2) : align === 'right' ? x - w * sc : x;
    c.fillStyle = col;
    for (let j = 0; j < t.height; j++) for (let i = 0; i < t.width; i++) if (d[(j * t.width + i) * 4 + 3] > 110) c.fillRect(ox + (i - 1) * sc, y + (j - 1) * sc, sc, sc);
  }
  function ptext(str, x, y, size, col, align = 'left', shadow = '#050605') { // auf dem großen Canvas, pixelgenau
    ctx.font = `${8 * size * k}px ${FONT}`; ctx.textBaseline = 'top'; ctx.textAlign = align;
    const X = Math.round(x) * k, Y = Math.round(y) * k;
    if (shadow) { ctx.fillStyle = shadow; ctx.fillText(str, X + size * k, Y + size * k); }
    ctx.fillStyle = col; ctx.fillText(str, X, Y);
  }
  const ptw = (str, size) => { ctx.font = `${8 * size * k}px ${FONT}`; return ctx.measureText(str).width / k; };

  /* ---------- Zonen ---------- */
  const ZONES = [{ x: 0, name: 'RIEGEL AM KAISERSTUHL' }, { x: 1500, name: 'ÜBER DEN KAISERSTUHL' }, { x: 3250, name: 'DOOMSDAY-STURM' }, { x: 4850, name: 'EUROPA-PARK' }, { x: 6600, name: 'DAS KINO' }];
  const CPS = [1500, 3250, 4850];
  const zoneAt = x => x >= 6600 ? 4 : x >= 4850 ? 3 : x >= 3250 ? 2 : x >= 1500 ? 1 : 0;

  /* ---------- Level ---------- */
  let G, plats, haz, coins, pops, deco, total, heartItem;
  const LD = { smoke: [], tvLight: null, mid: null };
  function buildLevel() {
    seed = 22122026;
    G = new Int16Array(LEN).fill(176); plats = []; haz = []; coins = []; pops = []; deco = { lights: [], trees: [] };
    let x = 0, h = 176;
    const put = (n, f) => { for (let i = 0; i < n && x < LEN; i++) { G[x] = f(i); x++; } };
    const flat = n => put(n, () => h);
    const ramp = (n, dh) => { const h0 = h; put(n, i => Math.round(h0 + dh * (i + 1) / n)); h = h0 + dh; };
    const gap = n => put(n, () => NONE);
    const coinLine = (x0, y, n, dx = 12) => { for (let i = 0; i < n; i++) coins.push({ x: x0 + i * dx, y, got: false }); };
    const coinArc = (x0, w, y, n, hgt = 24) => { for (let i = 0; i < n; i++) { const t = i / (n - 1); coins.push({ x: Math.round(x0 + t * w), y: Math.round(y - Math.sin(t * Math.PI) * hgt), got: false }); } };
    const pop = (xx, y) => pops.push({ x: xx, y, got: false });
    const H = (type, xx, o = {}) => haz.push(Object.assign({ type, x: xx, y: G[xx] !== NONE ? G[xx] : h }, o));
    const plat = (xx, y, w, z) => plats.push({ x: xx, y, w, z });
    const groundHaz = z => z === 0 ? ['stone', 'crate', 'pot'][ri(0, 2)] : z === 1 ? ['stone', 'basket'][ri(0, 1)] : z === 2 ? ['toxic', 'stone'][ri(0, 1)] : ['cone', 'fence'][ri(0, 1)];
    const z = () => zoneAt(x);

    const P = {
      flat() { const n = ri(130, 170); const x0 = x; flat(n); const hx = x0 + ri(55, 75); H(groundHaz(z()), hx); coinArc(hx - 22, 50, h - 26, 5, 18); },
      double() { const x0 = x; flat(190); H(groundHaz(z()), x0 + 50); H(groundHaz(z()), x0 + 130); coinLine(x0 + 78, h - 14, 3); },
      hill() {
        if (h < 140) return P.valley();
        const dh = -ri(18, 34), up = ri(34, 50); flat(16); ramp(up, dh);
        const x0 = x, pl = ri(100, 140); flat(pl); coinLine(x0 + 12, h - 14, 4);
        if (rnd() < .6) H(groundHaz(z()), x0 + pl - 40);
        if (rnd() < .5) { ramp(up, -dh); } else { h -= dh; coinArc(x - 4, 60, h + dh - 20, 4, 12); flat(30); }
      },
      valley() {
        if (h > 170) return P.hill();
        const dh = ri(16, 24); flat(14); ramp(30, dh); const x0 = x; flat(70); coinLine(x0 + 14, h - 12, 4); pop(x0 + 35, h - 34); ramp(30, -dh);
      },
      gap() {
        flat(24); const x0 = x;
        if (rnd() < .5) { const n = ri(46, 64); gap(n); coinArc(x0 - 6, n + 12, h - 30, 5, 18); }
        else { const n = ri(92, 120); gap(n); const pw = 40; plat(x0 + Math.round((n - pw) / 2), h - 26, pw, z()); coinLine(x0 + Math.round((n - pw) / 2) + 8, h - 40, 3); }
        flat(36);
      },
      plats() {
        const x0 = x; flat(230); const zz = z();
        plat(x0 + 30, h - 30, 50, zz); plat(x0 + 104, h - 60, 50, zz); plat(x0 + 172, h - 36, 40, zz);
        coinLine(x0 + 38, h - 44, 3); pop(x0 + 129, h - 76); coinLine(x0 + 178, h - 50, 2);
        H(groundHaz(zz), x0 + 120); if (rnd() < .5) H(groundHaz(zz), x0 + 196);
      },
      stairs() {
        if (h < 150) return P.valley();
        flat(10); for (let i = 0; i < 3; i++) { ramp(5, -8); flat(24); coinLine(x - 18, h - 14, 2); }
        const x0 = x; flat(70); pop(x0 + 34, h - 30); ramp(48, 24);
      },
      flyer() {
        const x0 = x; flat(170); const zz = z(); const hi = zz >= 2 && rnd() < .45;
        const type = zz === 1 ? 'wasp' : 'drone';
        H(type, x0 + 85, { y0: h - (hi ? 54 : 14), hi, ph: rnd() * 6 });
        if (hi) coinLine(x0 + 66, h - 10, 4); else coinArc(x0 + 62, 46, h - 34, 4, 12);
      },
      barrel() {
        if (h < 150) return P.flat();
        flat(20); ramp(150, -40); const x0 = x; flat(80); H('barrel', x0 + 30, { home: x0 + 30 }); coinLine(x0 + 12, h - 14, 4); ramp(60, 40);
      },
      meteor() { const x0 = x; flat(190); H('meteor', x0 + 110, { st: 0, t: 0 }); coinLine(x0 + 30, h - 12, 3); },
      pond() { // Teich/Bach als Loch mit Wasser
        flat(20); const x0 = x, n = ri(70, 90); gap(n); deco.trees.push({ water: true, x: x0, w: n, y: h }); plat(x0 + Math.round(n / 2) - 16, h - 22, 32, z()); coinArc(x0 - 4, n + 8, h - 40, 6, 14); flat(30);
      }
    };
    const LIST = [
      ['flat', 'stairs', 'plats', 'double', 'pond', 'flat'],
      ['hill', 'barrel', 'flyer', 'gap', 'hill', 'plats', 'valley', 'barrel', 'hill', 'flyer'],
      ['meteor', 'flyer', 'gap', 'double', 'meteor', 'plats', 'flyer', 'flat', 'meteor', 'gap'],
      ['plats', 'flat', 'pond', 'flyer', 'plats', 'hill', 'double', 'gap', 'plats']
    ];
    // Start: Party-Haus, ruhiger Anlauf
    flat(300);
    const zEnd = [1500, 3250, 4850, 6600];
    for (let zz = 0; zz < 4; zz++) {
      const L = LIST[zz]; let i = 0;
      while (x < zEnd[zz] - 260) { P[L[i % L.length]](); flat(ri(40, 70)); i++; }
      // zur Grundhöhe zurück und Leuchtfeuer
      if (h !== 176) { const d = 176 - h; ramp(Math.max(24, Math.abs(d) * 2), d); }
      flat(Math.max(0, zEnd[zz] - x)); flat(60);
    }
    flat(LEN - x);
    // keine Gefahren auf schrägem Boden oder über Löchern
    haz = haz.filter(o => o.type === 'wasp' || o.type === 'drone' || o.type === 'meteor' || o.type === 'barrel' || (G[o.x] !== NONE && G[o.x + 10] === G[o.x] && G[o.x - 4] === G[o.x]));
    { const p = plats.find(q => q.z === 2 && q.x > 3400) || plats.find(q => q.z === 2);
      heartItem = p ? { x: Math.round(p.x + p.w / 2), y: p.y - 16, got: false } : { x: 3500, y: (G[3500] !== NONE ? G[3500] : 176) - 34, got: false }; }
    total = { coins: coins.length, pops: pops.length };
  }

  /* ---------- Ebenen (vorgerendert) ---------- */
  let SKY, MOON, CLOUD, FAR, KS, MID, WORLD, DITH;
  const F_FAR = .1, F_KS = .25, F_MID = .5;
  const lxKS = wx => wx * F_KS + 150, lxMID = wx => wx * F_MID + 110;
  const R = (c, x, y, w, h, col) => { c.fillStyle = col; c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };

  function buildSky() {
    const cols = ['#070d12', '#0a1419', '#0d1b20', '#112327', '#162c2c', '#1d3531', '#263f35', '#334939', '#45543c', '#5c5f40', '#776845', '#94724a', '#b07d50', '#c78956', '#d6955c'];
    const [c, x] = mk(400, VH); const top = 0, bot = 168;
    for (let y = 0; y < VH; y++) {
      const t = clamp((y - top) / (bot - top), 0, 1) * (cols.length - 1), i = Math.floor(t), f = t - i;
      for (let xx = 0; xx < 400; xx++) { x.fillStyle = cols[Math.min(cols.length - 1, i + (f > bay(xx, y) ? 1 : 0))]; x.fillRect(xx, y, 1, 1); }
    }
    SKY = c;
    // Mond mit Rissen
    const [m, mx] = mk(64, 64), r = 25, cx = 32, cy = 32, tones = ['#2f3f2e', '#4f6a4b', '#7d9a73', '#a9c094', '#d3e0bd'];
    for (let j = 0; j < 64; j++) for (let i = 0; i < 64; i++) {
      const dx = i + .5 - cx, dy = j + .5 - cy, d = Math.hypot(dx, dy);
      if (d <= r) {
        const nz = Math.sqrt(1 - (d / r) ** 2), l = clamp(nz * .55 + (-dx * .55 - dy * .7) / r * .5 + .25, 0, 1);
        let ti = Math.floor(l * 4.99 + (bay(i, j) - .5) * .6); ti = clamp(ti, 0, 4);
        mx.fillStyle = tones[ti]; mx.fillRect(i, j, 1, 1);
      } else if (d <= r + 3 && bay(i, j) < (r + 3 - d) / 6) { mx.fillStyle = '#5c6f55'; mx.fillRect(i, j, 1, 1); }
    }
    for (const [a, b, rr] of [[24, 22, 4], [40, 38, 6], [30, 44, 3], [42, 22, 3], [18, 36, 3]]) for (let j = -rr; j <= rr; j++) for (let i = -rr; i <= rr; i++) if (i * i + j * j <= rr * rr) { mx.fillStyle = i + j > rr * .6 ? '#a9c094' : '#4f6a4b'; mx.fillRect(a + i, b + j, 1, 1); }
    const crack = [[8, 24], [14, 26], [19, 24], [24, 29], [29, 28], [33, 33], [37, 32], [42, 37], [47, 38], [54, 42]];
    const branch = [[33, 33], [31, 39], [34, 44], [32, 51]], br2 = [[19, 24], [17, 18], [20, 12]];
    for (const line of [crack, branch, br2]) for (let s = 0; s < line.length - 1; s++) {
      const [x0, y0] = line[s], [x1, y1] = line[s + 1], n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
      for (let q = 0; q <= n; q++) { const px = Math.round(x0 + (x1 - x0) * q / n), py = Math.round(y0 + (y1 - y0) * q / n); if (Math.hypot(px - cx, py - cy) < r) { mx.fillStyle = '#121812'; mx.fillRect(px, py, 1, 1); mx.fillStyle = '#e3ecd4'; if (Math.hypot(px - cx, py - 1 - cy) < r) mx.fillRect(px, py - 1, 1, 1); } }
    }
    MOON = m;
    // Wolken
    const [cl, clx] = mk(1400, 110);
    seed = 77;
    for (let n = 0; n < 9; n++) {
      const bx = n * 155 + ri(0, 60), by = ri(30, 80), parts = [];
      for (let p = 0; p < 6; p++) parts.push([bx + ri(-30, 30), by + ri(-6, 4), ri(8, 16)]);
      const inC = (i, j) => parts.some(([a, b, rr]) => ((i - a) ** 2) / (rr * 1.9) ** 2 + ((j - b) ** 2) / rr ** 2 <= 1 && j <= by + 8);
      for (let j = by - 24; j < by + 10; j++) for (let i = bx - 70; i < bx + 70; i++) {
        if (!inC(i, j)) continue;
        const under = !inC(i, j + 2), over = !inC(i, j - 2);
        clx.fillStyle = under ? (bay(i, j) < .5 ? '#9a7550' : '#6e5a44') : over ? '#43574e' : (bay(i, j) < .3 ? '#2e3f3a' : '#26352f');
        clx.fillRect(((i % 1400) + 1400) % 1400, j, 1, 1);
      }
    }
    CLOUD = cl;
  }

  function buildFar() {
    const W = Math.ceil(LEN * F_FAR) + 420, [c, x] = mk(W, VH);
    for (let i = 0; i < W; i++) {
      const h = Math.round(134 + 9 * Math.sin(i * .012) + 6 * Math.sin(i * .031 + 1) + 3 * Math.sin(i * .083 + 2));
      R(x, i, h, 1, VH - h, '#1a2b27'); R(x, i, h, 1, 1, '#2b3f37');
      for (let y = h + 1; y < VH; y++) if (bay(i, y) < clamp((y - 150) / 30, 0, .5)) R(x, i, y, 1, 1, '#16231f');
    }
    FAR = c;
  }

  function buildKS() {
    const W = Math.ceil(LEN * F_KS) + 420, [c, x] = mk(W, VH);
    const env = lx => smooth(40, 200, lx) * (1 - smooth(950, 1180, lx));
    const hgt = new Int16Array(W);
    for (let i = 0; i < W; i++) {
      let h = 150 - env(i) * (24 + 12 * Math.sin(i * .017) + 8 * Math.sin(i * .043 + 2) + 4 * Math.sin(i * .11 + 1));
      h -= 26 * Math.exp(-(((i - 610) / 70) ** 2)); // Totenkopf
      const mb = 138 - 14 * Math.exp(-(((i - 190) / 40) ** 2)); // Michaelsberg
      if (i > 120 && i < 260) h = Math.min(h, mb);
      hgt[i] = Math.round(Math.min(156, h));
    }
    for (let i = 0; i < W; i++) {
      const h = hgt[i];
      for (let y = h; y < VH; y++) {
        const dd = y - h; let col = '#1b2c24';
        if (dd < 46 && ((y + Math.floor(i * .35)) % 5 === 0) && env(i) > .2) col = '#24392c';
        if (hash(Math.floor(i / 6), Math.floor(y / 5)) > .72 && dd < 30) col = bay(i, y) < .6 ? '#142219' : col;
        if (dd === 0) col = '#3e5b41';
        if (dd === 1 && bay(i, y) < .5) col = '#2c4433';
        x.fillStyle = col; x.fillRect(i, y, 1, 1);
      }
    }
    // Dörfer am Fuß (Lichter)
    for (let i = 0; i < W; i += ri(6, 18)) { const y = 154 + ri(0, 4); if (hgt[i] < y - 2) R(x, i, y, 1, 1, rnd() < .7 ? '#d8a25a' : '#f2d08a'); }
    // Michaelskapelle
    const mx = 190, my = hgt[190];
    R(x, mx - 5, my - 7, 11, 7, '#b9b39e'); R(x, mx - 6, my - 10, 13, 3, '#5a3a30'); R(x, mx - 5, my - 11, 11, 1, '#5a3a30');
    R(x, mx + 3, my - 16, 3, 9, '#b9b39e'); R(x, mx + 3, my - 19, 3, 3, '#5a3a30'); R(x, mx + 4, my - 21, 1, 2, '#5a3a30');
    R(x, mx - 2, my - 5, 2, 3, '#f2c66d'); R(x, mx + 1, my - 5, 2, 3, '#f2c66d');
    // Sendeturm auf dem Totenkopf
    const tx = 610, ty = hgt[610];
    R(x, tx - 1, ty - 34, 3, 34, '#5e6863'); R(x, tx, ty - 46, 1, 12, '#5e6863'); R(x, tx - 2, ty - 28, 5, 3, '#7e8a85'); R(x, tx - 2, ty - 16, 5, 2, '#7e8a85');
    LD.tvLight = { x: tx, y: ty - 47 };
    KS = c;
  }

  function buildMid() {
    const W = Math.ceil(LEN * F_MID) + 520, [c, x] = mk(W, VH), base = 172;
    LD.mid = { wheel: null, coaster: [], drop: null, lights: [] };
    // Grundlinie
    for (let i = 0; i < W; i++) { const h = base - Math.round(3 * Math.sin(i * .02)); R(x, i, h, 1, VH - h, '#16221d'); }
    const zx = wx => lxMID(wx);
    // Riegel: Dächer, Kirche, Brauerei
    for (let i = zx(0) - 60; i < zx(1450);) {
      const w = ri(20, 34), hh = ri(16, 30), y = base - hh;
      R(x, i, y, w, hh, '#1d2a25');
      for (let r = 0; r < w / 2 + 1; r++) R(x, i - 2 + r, y - r * .9, w + 4 - r * 2, 1, '#2a2622');
      for (let wy = y + 5; wy < base - 4; wy += 7) for (let wx = i + 3; wx < i + w - 3; wx += 6) if (rnd() < .55) R(x, wx, wy, 2, 2, rnd() < .8 ? '#e0ad5e' : '#f2d08a');
      if (rnd() < .5) R(x, i + w - 7, y - w / 2 + 2, 3, 6, '#2a2622');
      i += w + ri(2, 8);
    }
    { const cx = zx(640); R(x, cx - 20, base - 34, 34, 34, '#24302a'); for (let r = 0; r < 18; r++) R(x, cx - 22 + r, base - 34 - r * .8, 38 - r * 2, 1, '#2f2a26');
      R(x, cx + 10, base - 74, 12, 74, '#2a3630'); for (let r = 0; r < 7; r++) R(x, cx + 10 + r, base - 74 - r * 3, 12 - r * 2, 3, '#2f3d35'); R(x, cx + 15, base - 98, 2, 6, '#d6c46a');
      R(x, cx + 13, base - 64, 6, 6, '#d6c46a'); R(x, cx + 15, base - 63, 2, 3, '#2a3630'); R(x, cx + 14, base - 46, 4, 7, '#e0ad5e'); }
    { const cx = zx(1180); R(x, cx - 22, base - 30, 40, 30, '#3a2a24'); for (let yy = base - 30; yy < base; yy += 3) for (let xx = cx - 22 + ((yy / 3) % 2) * 2; xx < cx + 18; xx += 4) R(x, xx, yy, 3, 1, '#4a3428');
      R(x, cx + 8, base - 80, 7, 52, '#4a3428'); R(x, cx + 7, base - 82, 9, 3, '#2a1e1a'); LD.smoke.push({ x: cx + 11, y: base - 84 });
      for (let xx = cx - 18; xx < cx + 14; xx += 6) R(x, xx, base - 22, 3, 4, '#e0ad5e'); }
    // Kaiserstuhl: nahe Rebhänge
    for (let i = zx(1450); i < zx(3300); i++) {
      const h = Math.round(base - 6 - smooth(zx(1450), zx(1650), i) * (1 - smooth(zx(3050), zx(3300), i)) * (22 + 12 * Math.sin(i * .021) + 6 * Math.sin(i * .057)));
      for (let y = h; y < base; y++) { const dd = y - h; R(x, i, y, 1, 1, dd === 0 ? '#3d5c3e' : ((y + Math.floor(i * .5)) % 4 === 0 && dd > 2) ? '#2f4c33' : '#22382a'); }
      if (i % 90 === 40 && h < base - 12) { R(x, i, h - 9, 9, 7, '#8a7a62'); for (let r = 0; r < 6; r++) R(x, i - 1 + r, h - 9 - r, 11 - r * 2, 1, '#5a3a30'); R(x, i + 3, h - 6, 2, 3, '#e0ad5e'); }
      if (i % 37 === 0 && rnd() < .5) { const ty = h - ri(8, 12); for (let j = 0; j < 9; j++) for (let q = -4; q <= 4; q++) if (q * q + (j - 4) ** 2 < 18) R(x, i + q, ty + j - 4, 1, 1, bay(i + q, j) < .4 ? '#2f4c33' : '#1f3526'); R(x, i, ty + 4, 1, h - ty - 4, '#2a2018'); }
    }
    // Rheinebene im Sturm: Pappeln, Strommasten
    for (let i = zx(3250); i < zx(4850); i += ri(14, 30)) {
      if (rnd() < .6) { const th = ri(26, 40); for (let j = 0; j < th; j++) { const ww = Math.round(Math.sin(j / th * Math.PI) * 3) + 1; R(x, i - ww, base - th + j - 2, ww * 2 + 1, 1, '#13201b'); } R(x, i, base - 4, 1, 4, '#13201b'); }
    }
    for (let i = zx(3300); i < zx(4800); i += 120) {
      const py = base - 52; R(x, i - 4, py + 8, 1, 44, '#1d2b25'); R(x, i + 4, py + 8, 1, 44, '#1d2b25'); for (let j = 0; j < 44; j += 6) R(x, i - 4 + (j / 6 % 2) * 4, py + 8 + j, 5, 1, '#1d2b25');
      R(x, i - 10, py + 8, 21, 2, '#1d2b25'); R(x, i - 6, py + 16, 13, 1, '#1d2b25'); R(x, i, py, 1, 8, '#1d2b25');
      for (let q = 0; q < 120; q++) { const sag = Math.round(Math.sin(q / 120 * Math.PI) * 8); R(x, i + 10 + q, py + 9 + sag, 1, 1, '#25352e'); }
    }
    // Europa-Park-Kulisse
    const e0 = zx(4850);
    { // Hyper-Coaster
      const pts = []; const sx = e0 + 30;
      const ys = q => q < 70 ? base - 8 - q * 1.6 : q < 92 ? 50 + (q - 70) * 5.2 : q < 140 ? 165 - Math.sin((q - 92) / 48 * Math.PI) * 70 : q < 190 ? 165 - Math.sin((q - 140) / 50 * Math.PI) * 45 : q < 240 ? 165 - Math.sin((q - 190) / 50 * Math.PI) * 28 : 165;
      for (let q = 0; q < 260; q++) pts.push([sx + q, Math.round(Math.min(base - 6, ys(q)))]);
      for (const [px, py] of pts) { if (px % 6 === 0) for (let yy = py + 2; yy < base; yy += 1) if ((yy + px) % 3 !== 0) R(x, px, yy, 1, 1, '#2a3833'); }
      for (const [px, py] of pts) { R(x, px, py, 1, 2, '#7e8a85'); R(x, px, py - 1, 1, 1, '#b4bdb7'); }
      LD.mid.coaster = pts;
    }
    { // Kugel-Halle (Kuppel)
      const cx = e0 + 360, cy = base - 30, r = 28, tones = ['#3a4441', '#5e6a66', '#8e9a94', '#c2cbc5', '#e8ede6'];
      for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { const d = Math.hypot(i, j); if (d > r || cy + j > base - 8) continue; const l = clamp(Math.sqrt(1 - (d / r) ** 2) * .6 + (-i - j) / r * .35 + .2, 0, 1); let ti = clamp(Math.floor(l * 4.99 + (bay(i + 99, j + 99) - .5) * .5), 0, 4); if ((i + 99) % 9 === 0 || (j + i * .55 + 99) % 9 < .8 || (j - i * .55 + 99) % 9 < .8) ti = Math.max(0, ti - 1); R(x, cx + i, cy + j, 1, 1, tones[ti]); }
      R(x, cx - 30, base - 8, 60, 8, '#2a3833'); for (let i = cx - 26; i < cx + 26; i += 6) R(x, i, base - 6, 3, 3, '#e0ad5e');
    }
    { // Schloss
      const cx = e0 + 470, wy = base - 30;
      R(x, cx - 26, wy, 52, 30, '#5d5a50'); for (let i = cx - 26; i < cx + 26; i += 4) R(x, i, wy - 3, 2, 3, '#5d5a50');
      for (const [tx, th] of [[cx - 30, 52], [cx + 22, 46], [cx - 6, 64]]) { R(x, tx, base - th, 10, th, '#6d6a5e'); for (let r = 0; r < 9; r++) R(x, tx - 1 + r * .6, base - th - r * 2.2, 12 - r * 1.2, 2.2, '#2f4a55'); R(x, tx + 4, base - th - 26, 1, 8, '#4a4f4c'); R(x, tx + 5, base - th - 26, 4, 3, '#4f7a49'); for (let y = base - th + 8; y < base - 8; y += 10) R(x, tx + 4, y, 2, 4, '#e0ad5e'); }
      R(x, cx - 4, base - 12, 8, 12, '#2a221c');
    }
    LD.mid.wheel = { x: e0 + 590, y: base - 50, r: 38 };
    R(x, e0 + 590 - 1, base - 50, 3, 50, '#3a4441'); for (let j = 0; j < 50; j++) { R(x, e0 + 590 - 1 - j * .5, base - 50 + j, 1, 1, '#3a4441'); R(x, e0 + 591 + j * .5, base - 50 + j, 1, 1, '#3a4441'); }
    LD.mid.drop = { x: e0 + 720, top: base - 132 };
    R(x, e0 + 718, base - 132, 5, 132, '#4a5450'); for (let y = base - 130; y < base; y += 4) R(x, e0 + 718, y, 5, 1, '#3a4441'); R(x, e0 + 716, base - 136, 9, 4, '#5e6a66');
    // Lichterketten Park
    for (let i = e0; i < e0 + 820; i += 3) { const y = base - 14 + Math.round(Math.abs(Math.sin((i - e0) / 40 * Math.PI)) * -6); if (i % 6 === 0) LD.mid.lights.push({ x: i, y, c: ['#f2c14e', '#e04a3a', '#8fc96e', '#f0ecd8'][(i / 6) % 4 | 0] }); }
    // Stadt am Kino
    for (let i = zx(6500); i < W; i += ri(26, 40)) { const hh = ri(24, 50); R(x, i, base - hh, ri(20, 30), hh, '#1b2622'); for (let wy = base - hh + 5; wy < base - 4; wy += 7) for (let wx = i + 3; wx < i + 18; wx += 6) if (rnd() < .5) R(x, wx, wy, 2, 3, '#e0ad5e'); }
    MID = c;
  }

  /* Fachwerkhaus */
  const WALLS = [['#a39a80', '#8f876f'], ['#b3a582', '#9c8f6e'], ['#9aa18a', '#868d77'], ['#ad9682', '#97806d'], ['#b9b2a0', '#a29b89']], ROOFS = [['#5e3328', '#4a2820'], ['#4a4448', '#3a3538'], ['#6e4a2a', '#56391f'], ['#6a2e26', '#52231d']];
  function house(x, X, base, w, hh, party) {
    const [wall, wall2] = party ? WALLS[0] : WALLS[ri(0, 4)], beam = '#3b2a20', [roof, roof2] = party ? ROOFS[0] : ROOFS[ri(0, 3)];
    const y = base - hh;
    R(x, X, y, w, hh, wall); for (let j = y; j < base; j++) for (let i = X; i < X + w; i++) if (bay(i, j) < .2) R(x, i, j, 1, 1, wall2);
    R(x, X, base - 8, w, 8, '#5a5a52'); for (let i = X; i < X + w; i += 5) R(x, i, base - 8 + (i % 2) * 4, 4, 1, '#44443e');
    const floors = hh > 46 ? 2 : 1, fh = (hh - 8) / floors;
    for (let f = 0; f <= floors; f++) R(x, X, Math.round(y + f * fh), w, 2, beam);
    R(x, X, y, 2, hh - 8, beam); R(x, X + w - 2, y, 2, hh - 8, beam);
    for (let f = 0; f < floors; f++) {
      const fy = Math.round(y + f * fh) + 2, fH = Math.round(fh) - 2;
      for (let i = X + 2; i < X + w - 4; i += 12) {
        R(x, i + 10, fy, 2, fH, beam);
        const win = (i / 12 + f) % 2 === 0 || party;
        if (win && i + 9 < X + w - 2) {
          R(x, i + 2, fy + 3, 7, 8, beam); R(x, i + 3, fy + 4, 5, 6, '#f2c66d'); R(x, i + 3, fy + 4, 5, 1, '#fff0b0'); R(x, i + 5, fy + 4, 1, 6, beam); R(x, i + 3, fy + 7, 5, 1, beam);
          R(x, i + 1, fy + 3, 1, 8, '#2f5a3a'); R(x, i + 9, fy + 3, 1, 8, '#2f5a3a');
          if (f === floors - 1 || rnd() < .5) { R(x, i + 2, fy + 11, 7, 2, '#6b3a24'); for (let q = 0; q < 7; q += 2) R(x, i + 2 + q, fy + 10, 1, 1, rnd() < .5 ? '#d0473a' : '#4f8a44'); }
        } else if (i + 10 < X + w - 2) {
          for (let q = 0; q < fH; q++) { R(x, i + 1 + Math.round(q * 9 / fH), fy + q, 1, 1, beam); R(x, i + 9 - Math.round(q * 9 / fH), fy + q, 1, 1, beam); }
        }
      }
    }
    // Tür
    const dx = X + Math.round(w / 2) - 3; R(x, dx, base - 14, 7, 14, beam); R(x, dx + 1, base - 13, 5, 13, '#4a2c1c'); R(x, dx + 1, base - 13, 5, 2, '#f2c66d'); R(x, dx + 4, base - 7, 1, 1, '#d9b44a');
    // Dach
    const rh = Math.round(w * .55);
    for (let r = 0; r < rh; r++) { const ww = Math.round(w + 6 - r * (w + 6) / rh); R(x, X + (w - ww) / 2, y - r - 1, ww, 1, r % 3 === 0 ? roof2 : roof); }
    for (let r = 0; r < rh; r += 3) for (let i = 0; i < w; i += 4) if (bay(i, r) < .4) R(x, X + i + (r % 2) * 2, y - r - 1, 1, 1, '#6e3e2e');
    R(x, X + w - 10, y - rh * .7, 4, 10, '#4a3a32');
    if (rnd() < .5) { R(x, X + w / 2 - 3, y - rh * .55, 6, 6, beam); R(x, X + w / 2 - 2, y - rh * .55 + 1, 4, 4, '#f2c66d'); }
  }

  function buildWorld() {
    const [c, x] = mk(LEN, VH);
    // ---------- Hintergrund-Deko auf Spielebene ----------
    const baseAt = (a, b) => { let m = 0; for (let i = a; i < b; i++) { if (G[i] === NONE) return null; m = Math.max(m, G[i]); } return m; };
    // Riegel
    { // Party-Haus
      house(x, 6, 176, 96, 64, true);
      for (let i = 0; i < 96; i += 4) { const y = 176 - 64 + 1 + Math.round(Math.sin(i / 96 * Math.PI) * 6); R(x, 6 + i, y, 3, 3, i % 8 ? '#8fc96e' : '#2f5a3a'); R(x, 7 + i, y + 3, 1, 1, i % 8 ? '#8fc96e' : '#2f5a3a'); }
      for (const [bx, by, col] of [[104, 120, '#4f8a44'], [112, 112, '#8fc96e'], [100, 106, '#2f5a3a'], [118, 124, '#8fc96e']]) { for (let j = 0; j < 9; j++) for (let i = 0; i < 7; i++) if (((i - 3) / 3.5) ** 2 + ((j - 4) / 4.5) ** 2 <= 1) R(x, bx + i, by + j, 1, 1, i === 2 && j === 2 ? '#d8f0c0' : col); for (let j = 0; j < 176 - by - 9; j++) R(x, bx + 3 + (j % 4 === 0 ? 1 : 0), by + 9 + j, 1, 1, '#c8ccc0'); }
      ptextLo(x, 'PARTY', 54, 101, '#fff0b0', 'center');
    }
    for (let i = 160; i < 1460;) {
      const w = ri(56, 84), hh = ri(48, 68), b = baseAt(i, i + w);
      if (b != null && b === G[i] && b === G[i + w - 1]) { house(x, i, b, w, hh, false); i += w + ri(6, 18);
        const lx = i - 4, lb = baseAt(lx, lx + 1); if (lb) { R(x, lx, lb - 30, 1, 30, '#2a2f2c'); R(x, lx - 2, lb - 34, 5, 4, '#2a2f2c'); R(x, lx - 1, lb - 33, 3, 2, '#f2c66d'); deco.lights.push({ x: lx, y: lb - 33, c: '#f2c66d', glow: 1 }); }
      } else i += 14;
    }
    // Kaiserstuhl: Rebzeilen hinter dem Weg, Lösswand
    for (let i = 1500; i < 3250; i += 7) {
      const b = G[i]; if (b === NONE || G[i + 4] === NONE) continue;
      R(x, i, b - 13, 1, 13, '#5a3e26');
      for (let q = -3; q <= 3; q++) for (let j = 0; j < 7; j++) if (hash(i + q, j) < .75 - Math.abs(q) * .12) R(x, i + q, b - 15 + j, 1, 1, hash(i + q, j + 9) < .4 ? '#3f7a3f' : '#2a5230');
      if (i % 21 === 0) { R(x, i - 1, b - 9, 2, 3, '#4a2a5a'); R(x, i + 2, b - 8, 2, 3, '#5e3a70'); }
    }
    for (let i = 1700; i < 3200; i += ri(260, 380)) { const b = baseAt(i, i + 22); if (b && b === G[i] && b === G[i + 21]) { R(x, i, b - 16, 22, 16, '#c9b48a'); R(x, i + 2, b - 14, 18, 14, '#b39d72'); for (let r = 0; r < 12; r++) R(x, i - 2 + r, b - 16 - r, 26 - r * 2, 1, '#6e3e2e'); R(x, i + 8, b - 10, 6, 10, '#4a2c1c'); R(x, i + 3, b - 12, 3, 3, '#f2c66d'); } }
    // Sturm: Leitplanke, Schilder, tote Bäume
    for (let i = 3250; i < 4850; i++) { const b = G[i]; if (b === NONE) continue; if (i % 16 === 0) R(x, i, b - 10, 2, 10, '#5a605c'); if (G[i] === G[i - 1]) { R(x, i, b - 9, 1, 2, '#8a948e'); R(x, i, b - 7, 1, 1, '#4a4f4c'); } }
    for (const [sx, txt] of [[3400, 'RUST 9'], [4100, 'RUST 4'], [4700, 'EUROPA-PARK']]) { const b = baseAt(sx, sx + 2) || 176; const w = Math.max(30, txt.length * 6 + 6); R(x, sx, b - 44, 2, 44, '#4a4f4c'); R(x, sx - w / 2 + 1, b - 54, w, 13, '#f0ecd8'); R(x, sx - w / 2 + 2, b - 53, w - 2, 11, '#2f5a3a'); ptextLo(x, txt, sx + 1, b - 51, '#f0ecd8', 'center'); }
    for (let i = 3500; i < 4800; i += ri(200, 320)) { const b = baseAt(i, i + 2); if (!b) continue; R(x, i, b - 36, 3, 36, '#1d1a16'); for (const [a, y, l, d] of [[0, 26, 10, -1], [2, 20, 12, 1], [0, 12, 8, -1], [2, 8, 9, 1]]) for (let q = 0; q < l; q++) R(x, i + a + q * d, b - y - Math.round(q * .5), 1, 1, '#1d1a16'); }
    // Europa-Park: Tor, Laternen, Weihnachtsbäume, Buden
    { const gx = 4870, b = 176; R(x, gx - 40, b - 70, 14, 70, '#6d6a5e'); R(x, gx + 26, b - 70, 14, 70, '#6d6a5e'); for (let r = 0; r < 8; r++) { R(x, gx - 41 + r * .7, b - 70 - r * 2, 16 - r * 1.4, 2, '#2f4a55'); R(x, gx + 25 + r * .7, b - 70 - r * 2, 16 - r * 1.4, 2, '#2f4a55'); }
      R(x, gx - 26, b - 64, 52, 12, '#5d5a50'); R(x, gx - 26, b - 64, 52, 2, '#7e7a6c'); ptextLo(x, 'EUROPA-PARK', gx, b - 61, '#f2c66d', 'center');
      for (const fx of [gx - 34, gx + 32]) { R(x, fx, b - 96, 1, 18, '#4a4f4c'); R(x, fx + 1, b - 96, 7, 4, '#4f7a49'); }
      for (let i = gx - 26; i < gx + 26; i += 4) deco.lights.push({ x: i, y: b - 52, c: ['#f2c14e', '#e04a3a', '#8fc96e'][(i / 4) % 3 | 0] }); }
    for (let i = 4960; i < 6560; i += ri(70, 120)) {
      const b = baseAt(i, i + 26); if (!b || b !== G[i] || b !== G[i + 25]) continue;
      const kind = ri(0, 2);
      if (kind === 0) { for (let j = 0; j < 34; j++) { const ww = Math.round(j * .45) + 1; R(x, i + 13 - ww, b - 38 + j, ww * 2, 1, j % 6 === 5 ? '#1f4a2a' : '#2c6a3a'); } R(x, i + 12, b - 4, 3, 4, '#4a2c1c'); R(x, i + 12, b - 41, 3, 3, '#f2c14e'); for (let q = 0; q < 6; q++) deco.lights.push({ x: i + 13 + ri(-8, 8), y: b - 32 + q * 5, c: ['#e04a3a', '#f2c14e', '#f0ecd8'][q % 3] }); }
      else if (kind === 1) { R(x, i, b - 24, 26, 24, '#6b4a30'); R(x, i + 2, b - 16, 22, 10, '#2a1e16'); R(x, i + 3, b - 15, 20, 1, '#f2c66d'); for (let q = 0; q < 26; q += 4) R(x, i + q, b - 28, 4, 4, q % 8 ? '#f0ecd8' : '#2f5a3a'); R(x, i - 1, b - 29, 28, 1, '#3a2a1c'); }
      else { R(x, i + 12, b - 30, 2, 30, '#2a2f2c'); R(x, i + 9, b - 34, 8, 4, '#2a2f2c'); R(x, i + 10, b - 33, 6, 2, '#f2c66d'); deco.lights.push({ x: i + 13, y: b - 33, c: '#f2c66d', glow: 1 }); }
    }
    // Kino
    { const kx = END - 30, b = 176, w = 300;
      R(x, kx, b - 112, w, 112, '#2a302b'); for (let j = b - 112; j < b; j += 6) for (let i = kx + ((j / 6) % 2) * 3; i < kx + w; i += 6) R(x, i, j, 5, 1, '#323a34');
      R(x, kx - 6, b - 118, w + 12, 8, '#1a1f1c'); R(x, kx + 30, b - 100, w - 60, 30, '#141814'); R(x, kx + 32, b - 98, w - 64, 26, '#1d231e');
      for (let i = kx - 4; i < kx + w + 4; i += 4) deco.lights.push({ x: i, y: b - 115, c: '#f2c66d', run: 1 });
      for (let i = kx + 30; i < kx + w - 30; i += 4) { deco.lights.push({ x: i, y: b - 102, c: '#f2c66d', run: 1 }); deco.lights.push({ x: i, y: b - 69, c: '#f2c66d', run: 1 }); }
      // Plakatkästen mit Mond-Motiv
      for (const px of [kx + 14, kx + w - 46]) { R(x, px, b - 64, 32, 46, '#0e120e'); R(x, px + 2, b - 62, 28, 42, '#1d2a22'); for (let j = 0; j < 12; j++) for (let i = 0; i < 12; i++) if ((i - 6) ** 2 + (j - 6) ** 2 < 30) R(x, px + 10 + i, b - 58 + j, 1, 1, '#93a889'); R(x, px + 14, b - 42, 3, 8, '#4f7a49'); R(x, px + 5, b - 30, 22, 3, '#e4e1cf'); }
      R(x, kx + 118, b - 60, 64, 60, '#0e120e'); for (let d = 0; d < 4; d++) { R(x, kx + 120 + d * 16, b - 58, 14, 58, '#1e3a28'); R(x, kx + 121 + d * 16, b - 57, 12, 20, '#f2c66d'); R(x, kx + 121 + d * 16, b - 57, 12, 2, '#fff0b0'); }
      ptextLo(x, 'DOOMSDAY  20:00', kx + w / 2, b - 95, '#f2c66d', 'center');
      ptextLo(x, 'HAPPY BIRTHDAY, MORITZ!', kx + w / 2, b - 83, '#f0ecd8', 'center');
      R(x, kx + w / 2 - 40, b - 146, 80, 26, '#141814'); R(x, kx + w / 2 - 38, b - 144, 76, 22, '#1d231e'); ptextLo(x, 'KINO', kx + w / 2, b - 141, '#f2c66d', 'center', 2);
      for (let i = kx + w / 2 - 38; i < kx + w / 2 + 38; i += 4) { deco.lights.push({ x: i, y: b - 146, c: '#f2c66d', run: 1 }); deco.lights.push({ x: i, y: b - 121, c: '#f2c66d', run: 1 }); }
      R(x, kx + w / 2 - 30, b - 120, 2, 8, '#2a2f2c'); R(x, kx + w / 2 + 28, b - 120, 2, 8, '#2a2f2c');
      deco.kino = { x: kx, w };
    }
    // ---------- Gelände ----------
    for (let i = 0; i < LEN; i++) {
      const top = G[i], zz = zoneAt(i);
      if (top === NONE) { let ref = 176; for (let q = i; q >= 0; q--) if (G[q] !== NONE) { ref = G[q]; break; } for (let y = ref + 3; y < VH; y++) { x.fillStyle = y < ref + 6 ? '#1c2018' : (bay(i, y) < clamp((y - ref) / 40, 0, 1) ? '#050605' : '#10130e'); x.fillRect(i, y, 1, 1); } continue; }
      const lc = i > 0 ? G[i - 1] : top, rc = i < LEN - 1 ? G[i + 1] : top;
      for (let y = top; y < VH; y++) {
        const d = y - top; let col;
        if (zz === 0) { // Kopfsteinpflaster, darunter Mauer
          if (d === 0) col = '#b4b9b0'; else if (d < 9) { const cx = (i + (Math.floor((d - 1) / 4) % 2) * 3) % 6, cy = (d - 1) % 4; col = (cx === 0 || cy === 3) ? '#3e423f' : (cx === 1 || cy === 0) ? '#8a908a' : '#686e69'; }
          else { const row = Math.floor((y - top - 9) / 5), cx = (i + (row % 2) * 6) % 12, cy = (y - top - 9) % 5; col = cx === 0 || cy === 0 ? '#1e1f1c' : (d > 24 ? '#2c2e2a' : '#3a3c37'); }
        } else if (zz === 1) { // Gras auf Löss
          if (d === 0) col = '#8cbf5c'; else if (d < 3) col = '#5c9a4f'; else if (d < 5) col = bay(i, y) < .5 ? '#3f7a45' : '#7a6440';
          else { const strata = (Math.floor(y + Math.sin(i * .05) * 2) % 7 === 0); col = strata ? '#9a7f52' : (hash(i >> 1, y >> 1) > .93 ? '#6e5a3c' : (d > 26 ? (bay(i, y) < .5 ? '#7a6440' : '#8a714a') : '#b89a64')); }
        } else if (zz === 2) { // Landstraße
          if (d === 0) col = '#8a908a'; else if (d < 3) col = '#5a605c'; else if (d < 14) { col = (d === 7 && (i % 24) < 12) ? '#e4e1cf' : (hash(i, y) > .9 ? '#3a3e3b' : '#2c302d'); }
          else col = d < 16 ? '#22251f' : (bay(i, y) < .4 ? '#2c2418' : '#3a3020');
        } else if (zz === 3) { // Parkplatten mit Beet-Kante
          if (d === 0) col = '#d6d0bc'; else if (d < 10) { const cx = i % 10, cy = (d - 1) % 9; col = cx === 0 || cy === 8 ? '#7e7a6c' : (cx === 1 || cy === 0 ? '#c4bfac' : '#aaa592'); }
          else if (d < 12) col = '#3a3d38'; else col = d < 18 ? (bay(i, y) < .5 ? '#2c5a32' : '#3f7a3f') : '#3a3020';
        } else { // Kino: grüner Teppich vor dem Eingang, Pflaster
          const carpet = i > END + 80 && i < END + 160;
          if (d === 0) col = carpet ? '#5c9a4f' : '#c4bfac'; else if (d < 4 && carpet) col = '#2f6a3a'; else if (d < 10) { const cx = i % 8; col = cx === 0 ? '#6a665a' : '#99948a'; } else col = '#2c2e2a';
        }
        // Kanten zu Löchern/Klippen
        if ((lc === NONE || lc > y) || (rc === NONE || rc > y)) col = d < 2 ? '#d6d6c8' : '#14160f';
        x.fillStyle = col; x.fillRect(i, y, 1, 1);
      }
      // Grasbüschel/Blumen
      if (zz === 1 && hash(i, 7) > .82 && G[i - 1] === top) { R(x, i, top - 2, 1, 2, '#8cbf5c'); if (hash(i, 9) > .7) R(x, i, top - 3, 1, 1, hash(i, 3) > .5 ? '#d6c46a' : '#c8a0d8'); }
    }
    // Wasser in Teichen/Bächen
    for (const wtr of deco.trees.filter(t => t.water)) for (let i = wtr.x; i < wtr.x + wtr.w; i++) for (let y = wtr.y + 18; y < VH; y++) R(x, i, y, 1, 1, y === wtr.y + 18 ? '#8ab8b0' : (bay(i, y) < .3 ? '#2a5a5a' : '#1d4448'));
    // Plattformen
    for (const p of plats) {
      if (p.z === 0) { R(x, p.x, p.y, p.w, 5, '#7a5230'); R(x, p.x, p.y, p.w, 1, '#c49a62'); for (let i = p.x; i < p.x + p.w; i += 8) R(x, i, p.y + 1, 1, 4, '#4a301a'); R(x, p.x + 3, p.y + 5, 2, 6, '#4a301a'); R(x, p.x + p.w - 5, p.y + 5, 2, 6, '#4a301a'); R(x, p.x, p.y + 5, p.w, 1, '#2a1a10'); }
      else if (p.z === 1) { for (let j = 0; j < 8; j++) for (let i = 0; i < p.w; i++) { const st = ((i + (j % 2) * 3) % 7 === 0) || j % 4 === 3; R(x, p.x + i, p.y + j, 1, 1, j === 0 ? '#c4bfac' : st ? '#4a4a42' : (hash(p.x + i, j) > .5 ? '#8a8676' : '#a39e8a')); } R(x, p.x, p.y - 1, p.w, 1, '#5c9a4f'); }
      else if (p.z === 2) { R(x, p.x, p.y, p.w, 6, '#4a524d'); R(x, p.x, p.y, p.w, 1, '#a9aea6'); R(x, p.x, p.y + 5, p.w, 1, '#22251f'); for (let i = p.x + 2; i < p.x + p.w - 2; i += 6) { R(x, i, p.y + 2, 4, 1, '#22251f'); R(x, i + 1, p.y + 3, 2, 1, '#22251f'); } }
      else { R(x, p.x, p.y, p.w, 2, '#b4bdb7'); R(x, p.x, p.y + 2, p.w, 1, '#5e6a66'); for (let i = p.x + 1; i < p.x + p.w; i += 5) R(x, i, p.y + 3, 3, 2, '#6b4a30'); R(x, p.x, p.y + 5, p.w, 2, '#7e8a85'); const pb = G[p.x + p.w / 2 | 0]; const bottom = pb === NONE ? VH : pb; for (const sx of [p.x + 4, p.x + p.w - 6]) for (let y = p.y + 7; y < bottom; y++) R(x, sx + ((y >> 1) % 2), y, 2, 1, '#4a5450'); }
    }
    WORLD = c;
  }

  /* ---------- Zustand ---------- */
  let state = 'title', cam = 0, camV = 0, look = 0, lookV = 0, lookDir = 1, turnT = 0, t = 0, run = 0, P, banner = { txt: '', t: 9 }, lastZone = -1, cpIdx = -1, winT = 0, parts = [], sound = true, built = false;
  const fmt = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  const PTS = { coin: 10, pop: 50, hit: -100 };
  const score = () => Math.max(0, P.coins * PTS.coin + P.pop * PTS.pop + P.hits * PTS.hit);
  const maxScore = () => total.coins * PTS.coin + total.pops * PTS.pop;
  const best = () => { try { return JSON.parse(localStorage.getItem('dd-best3') || 'null'); } catch (e) { return null; } };
  function showBest() { const b = best(), el = document.getElementById('best'); if (el) el.textContent = b ? `Dein Bestwert: ${b.score} Punkte · ${fmt(b.time)}` : ''; }
  function reset() {
    for (const c of coins) c.got = false; for (const p of pops) p.got = false; if (heartItem) heartItem.got = false;
    for (const o of haz) { o.dead = false; if (o.type === 'meteor') { o.st = 0; o.t = 0; } if (o.type === 'barrel') { o.x = o.home; o.act = false; o.vx = undefined; o.rot = 0; o.y = gAt(o.x); } }
    look = VW * LOOK; lookV = 0; camV = 0; lookDir = 1; turnT = 0; cam = 0; t = 0; run = 0; cpIdx = -1; lastZone = -1; winT = 0; parts = [];
    P = { x: 150, y: 176, vx: 0, vy: 0, face: 1, on: true, plat: null, jumps: 0, inv: 0, hearts: 2, coins: 0, pop: 0, hits: 0, dist: 0, hold: false, spd: 0 };
    try { dispatchEvent(new CustomEvent('dd-reset')); } catch (e) {}
  }

  /* ---------- Ton ---------- */
  let ac = null;
  function beep(type) {
    if (!sound) return;
    try {
      ac = ac || new (window.AudioContext || window.webkitAudioContext)();
      if (ac.state === 'suspended') ac.resume();
      const o = ac.createOscillator(), v = ac.createGain(), n = ac.currentTime;
      const D = { jump: ['square', 300, 620, .12, .04], jump2: ['square', 450, 900, .12, .04], coin: ['square', 988, 1319, .09, .035], pop: ['triangle', 600, 1400, .14, .07], hit: ['sawtooth', 220, 60, .3, .06], cp: ['triangle', 520, 1040, .3, .06], win: ['square', 523, 1046, .6, .04] }[type];
      o.type = D[0]; o.frequency.setValueAtTime(D[1], n); o.frequency.exponentialRampToValueAtTime(D[2], n + D[3]);
      v.gain.setValueAtTime(D[4], n); v.gain.exponentialRampToValueAtTime(.0001, n + D[3]);
      o.connect(v).connect(ac.destination); o.start(n); o.stop(n + D[3] + .02);
    } catch (e) {}
  }

  /* ---------- Steuerung ---------- */
  function press() {
    if (!built) return;
    if (state === 'title') { state = 'run'; beep('cp'); return; }
    if (state === 'paused') { state = 'run'; syncBtn(); return; }
    if (state === 'dead' || state === 'win') return; // Ende: nur über die Knöpfe neu starten
    if (state !== 'run') return;
    P.hold = true;
    if (P.on) { P.vy = -335; P.on = false; P.plat = null; P.jumps = 1; beep('jump'); dust(P.x, P.y, 4); }
    else if (P.jumps < 2) { P.vy = -300; P.jumps = 2; beep('jump2'); }
  }
  const release = () => { if (!P) return; P.hold = false; if (P.vy < -130) P.vy = -130; };
  const K = { l: false, r: false };
  function dirKey(side, on) { K[side] = on; if (on && state === 'title' && built) { state = 'run'; beep('cp'); } if (on && state === 'paused') { state = 'run'; syncBtn(); } }
  for (const [id, side] of [['leftBtn', 'l'], ['rightBtn', 'r']]) { const b = document.getElementById(id); if (!b) continue; b.addEventListener('pointerdown', e => { e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch (_) {} dirKey(side, true); }); for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(ev, () => dirKey(side, false)); b.addEventListener('contextmenu', e => e.preventDefault()); }
  addEventListener('blur', () => { K.l = K.r = false; });
  cv.addEventListener('pointerdown', e => { e.preventDefault(); press(); });
  cv.addEventListener('pointerup', release); cv.addEventListener('pointercancel', release);
  const jb = document.getElementById('jumpBtn');
  if (jb) { jb.addEventListener('pointerdown', e => { e.preventDefault(); press(); }); jb.addEventListener('pointerup', release); jb.addEventListener('pointercancel', release); }
  addEventListener('keydown', e => {
    if (!visible) return;
    if (['Space', 'ArrowUp', 'KeyW'].includes(e.code)) { e.preventDefault(); if (!e.repeat) press(); }
    if (['ArrowLeft', 'KeyA'].includes(e.code)) { e.preventDefault(); dirKey('l', true); }
    if (['ArrowRight', 'KeyD'].includes(e.code)) { e.preventDefault(); dirKey('r', true); }
    if (e.code === 'KeyP' || e.code === 'Escape') togglePause();
  });
  addEventListener('keyup', e => { if (['Space', 'ArrowUp', 'KeyW'].includes(e.code)) release(); if (['ArrowLeft', 'KeyA'].includes(e.code)) K.l = false; if (['ArrowRight', 'KeyD'].includes(e.code)) K.r = false; });
  const pb = document.getElementById('gPause');
  function syncBtn() { if (pb) pb.textContent = state === 'paused' ? 'Weiter' : 'Pause'; }
  function togglePause() { if (state === 'run') state = 'paused'; else if (state === 'paused') state = 'run'; syncBtn(); }
  if (pb) pb.onclick = togglePause;
  const rb = document.getElementById('gRestart'); if (rb) rb.onclick = () => { if (!built) return; reset(); state = 'run'; syncBtn(); };
  const sb = document.getElementById('gSound');
  if (sb) sb.onclick = () => { sound = !sound; sb.textContent = sound ? 'Ton an' : 'Ton aus'; sb.setAttribute('aria-pressed', String(sound)); };

  /* ---------- Spiellogik ---------- */
  const gAt = x => G[clamp(Math.round(x), 0, LEN - 1)];
  function dust(x, y, n) { for (let i = 0; i < n; i++) parts.push({ x: x - 4 + Math.random() * 8, y: y - 1, vx: (Math.random() - .5) * 30, vy: -Math.random() * 30, life: .35, c: '#c4bfac' }); }
  function sparkle(x, y, c) { for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; parts.push({ x, y, vx: Math.cos(a) * 50, vy: Math.sin(a) * 50, life: .3, c }); } }
  function die() { state = 'dead'; try { dispatchEvent(new CustomEvent('dd-dead', { detail: { score: score(), pct: Math.round(clamp(P.x / END, 0, 1) * 100) } })); } catch (e) {} }
  function hurt() {
    if (P.inv > 0) return;
    P.hearts--; P.hits++; P.inv = 1.4; beep('hit');
    if (P.hearts <= 0) die();
  }
  function respawn(x0, full) {
    let x = Math.round(x0);
    while (x < LEN - 40) { let ok = true; for (let i = -12; i < 30; i++) if (gAt(x + i) === NONE) { ok = false; break; } if (ok && !haz.some(o => Math.abs(o.x - x) < 40 && !o.hi)) break; x += 4; }
    P.x = x; P.y = gAt(x); P.vy = 0; P.on = true; P.plat = null; P.inv = 1.5;
    for (const o of haz) { if (o.type === 'meteor' && o.x > x) { o.st = 0; o.t = 0; } if (o.type === 'barrel' && o.home > x) { o.x = o.home; o.dead = false; o.act = false; } }
  }
  const HB = { stone: [12, 7], crate: [14, 11], pot: [10, 10], basket: [12, 8], toxic: [12, 12], cone: [8, 10], fence: [18, 11] };
  function step(dt) {
    t += dt;
    for (const q of parts) { q.x += q.vx * dt; q.y += q.vy * dt; q.vy += 120 * dt; q.life -= dt; }
    parts = parts.filter(q => q.life > 0);
    if (state === 'win') { winT += dt; P.spd = Math.max(0, P.spd - 300 * dt); P.x += P.spd * dt; P.dist += P.spd * dt; P.y = gAt(P.x); camTo(dt); if (Math.random() < .5) parts.push({ x: END + 60 + Math.random() * 200, y: 20 + Math.random() * 40, vx: (Math.random() - .5) * 20, vy: 10, life: 2.5, c: ['#8fc96e', '#f2c14e', '#e04a3a', '#f0ecd8', '#5c9a4f'][Math.random() * 5 | 0], conf: 1 }); return; }
    if (state !== 'run') return;
    run += dt;
    const dir = (K.r ? 1 : 0) - (K.l ? 1 : 0), MAXV = 140;
    if (dir) { P.vx += dir * (P.on ? 1000 : 650) * dt; P.face = dir; }
    else { const d = (P.on ? 1200 : 260) * dt; P.vx = Math.abs(P.vx) <= d ? 0 : P.vx - Math.sign(P.vx) * d; }
    P.vx = clamp(P.vx, -MAXV, MAXV);
    const dx = P.vx * dt, x0 = P.x, y0 = P.y;
    P.x = clamp(P.x + dx, 16, LEN - 16); P.dist += Math.abs(dx);
    if (P.on) {
      let gy;
      if (P.plat) gy = (P.x >= P.plat.x - 3 && P.x <= P.plat.x + P.plat.w + 3) ? P.plat.y : null;
      else gy = gAt(P.x);
      if (gy == null || gy === NONE) { P.on = false; P.plat = null; P.vy = 0; }
      else if (gy > P.y) { if (gy - P.y <= Math.abs(dx) * 1.3 + 2) P.y = gy; else { P.on = false; P.plat = null; P.vy = 0; } }
      else if (gy < P.y) { if (P.y - gy <= 10) P.y = gy; else { P.x = x0; P.vx = 0; } }
    }
    if (!P.on) {
      P.vy += (P.hold && P.vy < 0 ? 900 : 1150) * dt; P.y += P.vy * dt;
      const ga = gAt(P.x);
      if (ga !== NONE && y0 > ga + 6) { P.x = x0; P.vx = 0; } // Wand: Klippe oder Lochrand
      if (P.vy >= 0) {
        for (const p of plats) if (P.x > p.x - 4 && P.x < p.x + p.w + 4 && y0 <= p.y + 1 && P.y >= p.y) { P.y = p.y; P.vy = 0; P.on = true; P.plat = p; dust(P.x, P.y, 3); break; }
        const gb = gAt(P.x);
        if (!P.on && gb !== NONE && P.y >= gb && y0 <= gb + 8) { P.y = gb; P.vy = 0; P.on = true; P.plat = null; dust(P.x, P.y, 3); }
      }
    }
    if (P.on) P.jumps = 0;
    if (P.inv > 0) P.inv -= dt;
    if (P.y > VH + 40) { P.hearts--; P.hits++; beep('hit'); if (P.hearts <= 0) { die(); return; } respawn(P.x + 10, false); }
    // Gefahren
    const bx0 = P.x - 5, bx1 = P.x + 5, by0 = P.y - 38, by1 = P.y - 2;
    for (const o of haz) {
      if (o.dead) continue;
      if (o.type === 'barrel') {
        if (!o.act && o.x - cam < VW + 30) o.act = true;
        if (o.act) { const ahead = gAt(o.x - 3); const slope = ahead !== NONE ? (ahead - gAt(o.x)) : 4; o.vx = clamp((o.vx || -40) - slope * 18 * dt - 10 * dt, -95, -30); o.x += o.vx * dt; o.rot = (o.rot || 0) - o.vx * dt / 4; const gy = gAt(o.x); if (gy === NONE) o.dead = true; else o.y = gy; }
        if (Math.abs(P.x - o.x) < 11 && by1 > o.y - 14 && by0 < o.y) hurt();
      } else if (o.type === 'wasp' || o.type === 'drone') {
        o.cx = o.x + (o.type === 'wasp' ? Math.sin(t * 1.4 + o.ph) * 10 : 0); o.cy = o.y0 + Math.sin(t * (o.type === 'wasp' ? 5 : 3) + o.ph) * (o.type === 'wasp' ? 6 : 3);
        if (Math.abs(P.x - o.cx) < (o.type === 'wasp' ? 8 : 11) && o.cy > by0 - 4 && o.cy < by1 + 4) hurt();
      } else if (o.type === 'meteor') {
        if (o.st === 0 && cam + VW - 30 > o.x - 150) { o.st = 1; o.t = 0; }
        if (o.st === 1) { o.t += dt; if (o.t >= 1.3) { o.st = 2; for (let i = 0; i < 10; i++) parts.push({ x: o.x, y: o.y - 2, vx: (Math.random() - .5) * 90, vy: -Math.random() * 80, life: .5, c: i % 2 ? '#b9dca0' : '#4a4f4c' }); } }
        const my = o.st === 1 ? -20 + (o.y + 20) * (o.t / 1.3) ** 2 : o.y - 3, mx = o.st === 1 ? o.x - 90 * (1 - o.t / 1.3) : o.x;
        o.mx = mx; o.my = my;
        if (o.st > 0 && Math.abs(P.x - mx) < (o.st === 2 ? 9 : 7) && my > by0 && my - 6 < by1) hurt();
      } else {
        const [w, hh] = HB[o.type];
        if (bx1 > o.x + 2 && bx0 < o.x + w - 2 && by1 > o.y - hh + 2 && by0 < o.y) hurt();
      }
    }
    for (const c of coins) if (!c.got && Math.abs(P.x - c.x) < 9 && c.y > P.y - 44 && c.y < P.y + 2) { c.got = true; P.coins++; beep('coin'); sparkle(c.x, c.y, '#f2c14e'); }
    for (const p of pops) if (!p.got && Math.abs(P.x - p.x) < 10 && p.y > P.y - 46 && p.y < P.y + 4) { p.got = true; P.pop++; beep('pop'); sparkle(p.x, p.y, '#f0ecd8'); }
    if (heartItem && !heartItem.got && P.hearts < 2 && Math.abs(P.x - heartItem.x) < 11 && heartItem.y > P.y - 48 && heartItem.y < P.y + 6) { heartItem.got = true; P.hearts++; beep('cp'); sparkle(heartItem.x, heartItem.y, '#e04a3a'); banner = { txt: 'HERZ ZURÜCK!', t: 0 }; }
    const z = zoneAt(P.x); if (z !== lastZone) { lastZone = z; banner = { txt: ZONES[z].name, t: 0 }; }
    banner.t += dt;
    if (P.x >= END && P.on) {
      state = 'win'; winT = 0; beep('win'); P.spd = Math.max(0, P.vx);
      const sc = score(), b = best(); if (!b || sc > b.score || (sc === b.score && run < b.time)) { try { localStorage.setItem('dd-best3', JSON.stringify({ score: sc, time: run })); } catch (e) {} }
      showBest();
      try { dispatchEvent(new CustomEvent('dd-win', { detail: { score: sc, coins: P.coins, pop: P.pop, hits: P.hits, time: Math.round(run * 10) / 10, max: maxScore() } })); } catch (e) {}
    }
    camTo(dt);
  }
  /* Kamera nach „Scroll Back“ (Itay Keren): Kamerafenster + doppelter Vorausblick mit Schwelle + weiches Nachziehen */
  const LOOK = .13, WIN_HALF = 12, TURN_T = .35;
  // kritisch gedämpfte Feder (wie SmoothDamp): Position UND Tempo bleiben stetig
  function damp(cur, target, vel, smoothTime, dt, maxSpeed) {
    const om = 2 / smoothTime, x = om * dt, ex = 1 / (1 + x + .48 * x * x + .235 * x * x * x);
    let ch = clamp(cur - target, -maxSpeed * smoothTime, maxSpeed * smoothTime);
    const tg = cur - ch, tmp = (vel + om * ch) * dt;
    let nv = (vel - om * tmp) * ex, out = tg + (ch + tmp) * ex;
    return [out, nv];
  }
  function camTo(dt) {
    if (!dt) return;
    if (state === 'win') { [cam, camV] = damp(cam, P.x - 34, camV, .5, dt, 400); cam = clamp(cam, 0, LEN - VW); return; }
    // Vorausblick wechselt erst, wenn man eine Weile in die neue Richtung läuft
    const mv = Math.abs(P.vx) > 40 ? Math.sign(P.vx) : 0;
    if (mv && mv !== lookDir) { turnT += dt; if (turnT > TURN_T) { lookDir = mv; turnT = 0; } } else turnT = 0;
    [look, lookV] = damp(look, lookDir * VW * LOOK, lookV, .7, dt, 110);
    // Kamerafenster um den Fokuspunkt: innerhalb bleibt die Kamera stehen
    const focus = P.x + look, center = cam + VW / 2;
    let target = cam;
    if (focus > center + WIN_HALF) target = focus - WIN_HALF - VW / 2;
    else if (focus < center - WIN_HALF) target = focus + WIN_HALF - VW / 2;
    [cam, camV] = damp(cam, target, camV, .16, dt, 420);
    cam = clamp(cam, 0, LEN - VW);
  }

  /* ---------- Zeichnen ---------- */
  function layer(L, f, offX = 0) { const ox = Math.round(cam * f + offX); g.drawImage(L, ox, 0, VW, VH, 0, 0, VW, VH); return ox; }
  function stormAmt() { return smooth(3150, 3400, cam + VW / 2) * (1 - smooth(4700, 4950, cam + VW / 2)); }
  function draw() {
    const cr = Math.round(cam);
    g.drawImage(SKY, 0, 0, VW, VH, 0, 0, VW, VH);
    for (let i = 0; i < 46; i++) { const sx = (i * 97 + 13) % VW, sy = (i * 53 + 7) % 92; if (hash(i, 1) > .25 && (hash(i, 2) > .3 || Math.sin(t * 3 + i) > 0)) { g.fillStyle = hash(i, 3) > .8 ? '#f0ecd8' : '#8fa79a'; g.fillRect(sx, sy, 1, 1); } }
    g.drawImage(MOON, Math.round(VW * .62 - cam * .01), 14);
    { const ox = Math.round(cam * .05 + t * 3) % 1400; g.drawImage(CLOUD, ox, 0, Math.min(VW, 1400 - ox), 110, 0, 0, Math.min(VW, 1400 - ox), 110); if (1400 - ox < VW) g.drawImage(CLOUD, 0, 0, VW - (1400 - ox), 110, 1400 - ox, 0, VW - (1400 - ox), 110); }
    layer(FAR, F_FAR);
    const oks = layer(KS, F_KS, 0);
    if (LD.tvLight && Math.sin(t * 3) > 0) { g.fillStyle = '#e04a3a'; g.fillRect(LD.tvLight.x - oks, LD.tvLight.y, 1, 1); }
    const st = stormAmt();
    if (st > 0) { g.fillStyle = `rgba(4,9,8,${(.5 * st).toFixed(3)})`; g.fillRect(0, 0, VW, VH); }
    const om = layer(MID, F_MID);
    midDynamic(om);
    if (st > 0 && Math.sin(t * 1.3) > .985 && Math.sin(t * 7.1) > 0) { g.fillStyle = `rgba(200,230,210,${(.28 * st).toFixed(3)})`; g.fillRect(0, 0, VW, VH * .8); }
    g.drawImage(WORLD, cr, 0, VW, VH, 0, 0, VW, VH);
    worldDynamic(cr);
    if (st > 0) for (let i = 0; i < 70 * st; i++) { const rx = ((i * 37 + t * 220 * (1 + (i % 3) * .3)) % (VW + 40)) - 20, ry = ((i * 71 + t * 300) % (VH + 20)) - 10; g.fillStyle = 'rgba(160,190,180,.55)'; g.fillRect(Math.round(VW - rx), Math.round(ry), 1, 3); }
    hud();
    // hochskalieren
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(lo, 0, 0, cv.width, cv.height);
    hudText();
  }
  function midDynamic(om) {
    const m = LD.mid; if (!m) return;
    if (m.wheel) { const W = m.wheel, cx = W.x - om, cy = W.y; if (cx > -50 && cx < VW + 50) {
      for (let a = 0; a < 360; a += 3) { const r = a * Math.PI / 180; g.fillStyle = '#5e6a66'; g.fillRect(Math.round(cx + Math.cos(r) * W.r), Math.round(cy + Math.sin(r) * W.r), 1, 1); }
      for (let s = 0; s < 10; s++) { const a = s / 10 * Math.PI * 2 + t * .25; for (let q = 0; q < W.r; q += 2) { g.fillStyle = '#4a5450'; g.fillRect(Math.round(cx + Math.cos(a) * q), Math.round(cy + Math.sin(a) * q), 1, 1); }
        const gx = Math.round(cx + Math.cos(a) * W.r), gy = Math.round(cy + Math.sin(a) * W.r); g.fillStyle = ['#8fc96e', '#f2c14e', '#e04a3a', '#f0ecd8', '#4f7a49'][s % 5]; g.fillRect(gx - 2, gy + 1, 5, 4); g.fillStyle = '#2a2e2c'; g.fillRect(gx, gy - 1, 1, 2); }
      g.fillStyle = '#f2c14e'; g.fillRect(Math.round(cx) - 1, cy - 1, 3, 3); } }
    if (m.coaster.length) { const n = m.coaster.length, head = Math.floor((t * 60) % (n + 80)); for (let c = 0; c < 5; c++) { const i = head - c * 6; if (i < 0 || i >= n) continue; const [px, py] = m.coaster[i], sx = px - om; if (sx < -6 || sx > VW + 6) continue; g.fillStyle = c === 0 ? '#e04a3a' : '#c0392b'; g.fillRect(sx - 2, py - 4, 5, 3); g.fillStyle = '#f0ecd8'; g.fillRect(sx - 1, py - 5, 1, 1); g.fillRect(sx + 1, py - 5, 1, 1); } }
    if (m.drop) { const sx = m.drop.x - om; if (sx > -10 && sx < VW + 10) { const cyc = (t % 6) / 6, y = cyc < .7 ? 172 - 10 - cyc / .7 * 110 : 62 + ((cyc - .7) / .3) ** 2 * 100; g.fillStyle = '#f2c14e'; g.fillRect(sx - 3, Math.round(y), 11, 4); g.fillStyle = '#2a2e2c'; g.fillRect(sx - 3, Math.round(y) + 4, 11, 1); if (Math.sin(t * 5) > 0) { g.fillStyle = '#e04a3a'; g.fillRect(sx + 2, m.drop.top - 5, 1, 1); } } }
    for (const L of m.lights) { const sx = L.x - om; if (sx < 0 || sx >= VW) continue; if (Math.sin(t * 2 + L.x * .7) > -.3) { g.fillStyle = L.c; g.fillRect(sx, L.y, 1, 1); } }
    for (const s of LD.smoke) { const sx = s.x - om; if (sx < -30 || sx > VW + 30) continue; for (let i = 0; i < 7; i++) { const a = ((t * .4 + i / 7) % 1), px = sx + Math.round(a * 26 + Math.sin(a * 6 + i) * 3), py = s.y - Math.round(a * 34), r = 1 + Math.round(a * 3); g.fillStyle = a < .5 ? '#5a6460' : '#3e4844'; g.fillRect(px - r, py - r, r * 2, r * 2); } }
  }
  function worldDynamic(cr) {
    const vis = x => x - cr > -40 && x - cr < VW + 40;
    for (const L of deco.lights) { if (!vis(L.x)) continue; const sx = L.x - cr; let on = L.run ? (Math.floor(t * 8 + L.x / 4) % 3 !== 0) : Math.sin(t * 2.4 + L.x) > -.5; if (L.glow) { g.fillStyle = 'rgba(242,198,109,.18)'; g.fillRect(sx - 3, L.y - 2, 7, 6); on = true; } if (on) { g.fillStyle = L.c; g.fillRect(sx, L.y, L.run ? 2 : 1, L.run ? 2 : 1); } }
    // Sammelsachen
    for (const c of coins) { if (c.got || !vis(c.x)) continue; g.drawImage(S.coin[Math.floor(t * 8 + c.x * .1) % 4], c.x - cr - 5, Math.round(c.y - 5 + Math.sin(t * 4 + c.x) * 1)); }
    for (const p of pops) { if (p.got || !vis(p.x)) continue; const by = Math.round(p.y - 6 + Math.sin(t * 3 + p.x) * 1.5); g.drawImage(S.pop, p.x - cr - 5, by); if (Math.sin(t * 6 + p.x) > .7) { g.fillStyle = '#fff'; g.fillRect(p.x - cr + 4, by - 1, 1, 1); } }
    if (heartItem && !heartItem.got && vis(heartItem.x)) { const by = Math.round(heartItem.y - 5 + Math.sin(t * 4) * 2); g.drawImage(S.bigHeart, heartItem.x - cr - 5, by); if (P.hearts >= 2) { g.fillStyle = 'rgba(10,13,10,.45)'; g.fillRect(heartItem.x - cr - 5, by, 11, 10); } else if (Math.sin(t * 8) > .5) { g.fillStyle = '#fff'; g.fillRect(heartItem.x - cr + 4, by - 1, 1, 1); } }
    // Gefahren
    for (const o of haz) {
      if (o.dead || !vis(o.x)) continue; const sx = Math.round(o.x - cr);
      if (o.type === 'barrel') g.drawImage(S.barrel[Math.floor(o.rot || 0) & 3], sx - 8, Math.round(o.y) - 15);
      else if (o.type === 'wasp') g.drawImage(S.wasp[Math.floor(t * 20) % 2], Math.round((o.cx ?? o.x) - cr) - 5, Math.round((o.cy ?? o.y0)) - 4, 11, 7);
      else if (o.type === 'drone') { const dx = Math.round((o.cx ?? o.x) - cr) - 9, dy = Math.round(o.cy ?? o.y0) - 4; g.drawImage(S.drone[Math.floor(t * 18) % 2], dx, dy); if (!o.hi) { g.fillStyle = 'rgba(224,74,58,.25)'; g.fillRect(dx + 8, dy + 8, 2, Math.max(0, gAt(o.x) - dy - 8)); } }
      else if (o.type === 'meteor') {
        if (o.st === 0) continue;
        if (o.st === 1) { if (Math.sin(t * 22) > 0) { g.fillStyle = '#e04a3a'; g.fillRect(sx - 6, o.y - 1, 13, 1); g.fillRect(sx - 1, o.y - 3, 3, 1); } const mx = Math.round(o.mx - cr), my = Math.round(o.my); for (let i = 1; i < 9; i++) { g.fillStyle = i < 4 ? '#b9dca0' : '#5c7a58'; g.fillRect(mx - 2 - i * 2, my - 3 - i * 3, 3, 3); } g.drawImage(S.meteor, mx - 6, my - 8); }
        else g.drawImage(S.crater, sx - 8, o.y - 5);
      } else g.drawImage(S[o.type], sx - 1, Math.round(o.y - S[o.type].height + 1));
    }
    // Freunde vorm Kino
    crowd(cr);
    // Moritz
    const blink = P.inv > 0 && Math.floor(t * 14) % 2;
    if (!blink) {
      if (state === 'win' && P.spd < 6) spr('mor_cheer', [3, 4, 5, 6, 7, 8, 9, 8, 7, 6, 5, 4][Math.floor(winT * 9) % 12], P.x - cr, P.y);
      else if (!P.on && state === 'run') spr('mor_run', P.vy < 0 ? 3 : 13, P.x - cr, P.y, P.face < 0);
      else if (Math.abs(P.vx) > 8 && state !== 'title') spr('mor_run', Math.floor(P.dist / 4.2), P.x - cr, P.y, P.face < 0);
      else spr('mor_std', 0, P.x - cr, P.y);
    }
    for (const q of parts) { g.fillStyle = q.c; g.fillRect(Math.round(q.conf ? q.x - cr : q.x - cr), Math.round(q.y), q.conf ? 2 : 1, q.conf ? 2 : 1); }
  }
  const CROWD = [['kim', 46, 'KIM'], ['anna', 68, 'ANNA'], ['aaron', 94, 'AARON'], ['jiyoon', 108, 'JIYOON'], ['yannis', 132, 'YANNIS'], ['noah', 156, 'NOAH'], ['buket', 171, 'BUKET'], ['paul', 195, 'PAUL'], ['tom', 219, 'TOM'], ['katha', 235, 'KATHA'], ['daniel', 261, 'DANIEL'], ['david', 277, 'DAVID']];
  const crowdF = () => clamp((VW - 84) / 280, .72, 1);
  const crowdX = ox => END + 40 + Math.round(ox * crowdF());
  function crowd(cr) {
    const cheer = state === 'win' && winT > .3;
    if (crowdX(320) - cr < -40 || END - cr > VW + 300) return;
    // Tiere hinten/zwischen den Leuten
    spr('katze', 0, crowdX(300) - cr, 176, true);
    [0, 1].forEach(c => { const hx = crowdX(84 + c * 96) - cr, pose = cheer ? 3 + Math.floor(t * 10 + c) % 2 : (Math.sin(t * 2 + c * 2) > .6 ? 2 : Math.floor(t * 3 + c) % 2); spr('hen' + c, pose, hx, 176 - (cheer ? Math.abs(Math.sin(t * 6 + c)) * 6 : 0), c === 1); });
    CROWD.forEach(([n, ox], i) => {
      const x = crowdX(ox) - cr, up = cheer && Math.sin(winT * 8 + i * 1.7) > -.2, hop = cheer ? Math.max(0, Math.sin(winT * 8 + i * 1.7)) * 4 : 0, y = 176 - Math.round(hop);
      if (n === 'kim') { spr(cheer ? 'kim_cheer' : 'kim_std', cheer ? 1 + Math.floor(winT * 10) % 10 : 0, x, 176, false); return; }
      spr('p_' + n, up ? 1 : 0, x, y, false);
      if (n === 'noah') { // Rauchfaden
        const tx = x + (up ? 14 : 12), ty = y - (up ? 48 : 12);
        for (let q = 0; q < 4; q++) { const a = (t * .8 + q / 4) % 1; g.fillStyle = a < .5 ? '#c8ccc4' : '#8a908a'; g.fillRect(Math.round(tx + Math.sin(a * 7 + q) * 2), Math.round(ty - 2 - a * 12), 1, 1); }
      }
    });
    const dogx = crowdX(62) - cr, dogRun = cheer ? Math.floor(t * 12) % 4 : 0;
    spr(cheer ? 'dog' : 'dogstand', dogRun, dogx + (cheer ? Math.sin(t * 2) * 10 : 0), 176 - (cheer ? Math.abs(Math.sin(t * 8)) * 3 : 0), true);
    spr(Math.floor(t * 4) % 2 ? 'igel1' : 'igel0', 0, crowdX(150) - cr, 176, false);
  }
  function hud() {
    if (state !== 'win') { for (let i = 0; i < 2; i++) g.drawImage(S.heart[i < P.hearts ? 0 : 1], 5 + i * 9, 5); g.drawImage(S.coin[0], 26, 4); g.drawImage(S.pop, 62, 3); }
    const bw = VW - 16, bx = 8, by = VH - 7;
    g.fillStyle = '#0b0d0a'; g.fillRect(bx - 1, by - 1, bw + 2, 5); g.fillStyle = '#2a2e2c'; g.fillRect(bx, by, bw, 3);
    g.fillStyle = '#8fc96e'; g.fillRect(bx, by, Math.round(bw * clamp(P.x / END, 0, 1)), 3);
    ZONES.forEach(Z => { g.fillStyle = '#f2c66d'; g.fillRect(bx + Math.round(bw * Z.x / END), by - 1, 1, 5); });
    g.fillStyle = '#f0ecd8'; g.fillRect(bx + Math.round(bw * clamp(P.x / END, 0, 1)) - 1, by - 2, 3, 7);
    // Abdunkeln für Overlays (geditherter Schleier)
    if (state === 'title' || state === 'paused' || state === 'dead' || (state === 'win' && winT > 1.4)) {
      if (state === 'win') { const w = Math.min(VW - 8, 330), x0 = Math.round(VW / 2 - w / 2); g.fillStyle = '#0b0d0a'; g.fillRect(x0, 4, w, 62); g.fillStyle = '#f2c66d'; g.fillRect(x0, 4, w, 1); g.fillRect(x0, 65, w, 1); g.fillRect(x0, 4, 1, 62); g.fillRect(x0 + w - 1, 4, 1, 62); }
      else g.drawImage(DITH, 0, 0, VW, VH, 0, 0, VW, VH);
      if (state !== 'win') { g.fillStyle = 'rgba(6,8,6,.35)'; g.fillRect(0, 0, VW, VH); }
    }
    if (state === 'run' && banner.t < 2.6 && lastZone > 0) { const w = Math.min(VW - 20, ptw(banner.txt, 1) * 2 + 16); g.fillStyle = '#0b0d0a'; g.fillRect(Math.round(VW / 2 - w / 2), 34, Math.round(w), 22); g.fillStyle = '#f2c66d'; g.fillRect(Math.round(VW / 2 - w / 2), 34, Math.round(w), 1); g.fillRect(Math.round(VW / 2 - w / 2), 55, Math.round(w), 1); }
  }
  function fitSize(str, max) { return ptw(str, 2) <= max ? 2 : 1; }
  function hudText() {
    if (state !== 'win') { ptext(String(P.coins), 38, 5, 1, '#f0ecd8'); ptext(String(P.pop), 74, 5, 1, '#f0ecd8'); ptext(String(score()), VW - 40, 5, 1, '#f2c66d', 'right'); ptext(fmt(run), VW - 5, 5, 1, '#9aa695', 'right'); }
    if (state === 'run' && banner.t < 2.6 && lastZone > 0) ptext(banner.txt, VW / 2, 39, fitSize(banner.txt, VW - 30), banner.txt.startsWith('HERZ') ? '#ff8a7a' : '#f2c66d', 'center');
    const mid = (a, b, c) => { const L = a.split('|'); let y = 52; for (const l of L) { const s = fitSize(l, VW - 20); ptext(l, VW / 2, y, s, '#f0ecd8', 'center'); y += 8 * s + 6; } ptext(b, VW / 2, y + 10, 1, '#f2c66d', 'center'); if (c) { const cs = c.split('|'); cs.forEach((q, i) => ptext(q, VW / 2, y + 28 + i * 12, 1, '#9aa695', 'center')); } };
    if (state === 'title') mid('MORITZ MUSS|INS KINO', 'TIPPEN ODER TASTE DRÜCKEN', 'PFEILTASTEN LAUFEN · LEERTASTE SPRINGEN|MÜNZE 10 · POPCORN 50 · TREFFER -100|2 LEBEN + 1 HERZ UNTERWEGS');
    else if (state === 'paused') mid('PAUSE', 'TIPPEN ZUM WEITERSPIELEN');
    else if (state === 'dead') mid('GAME OVER', 'DOOM IST ENTTÄUSCHT.', `${Math.round(clamp(P.x / END, 0, 1) * 100)} % GESCHAFFT · SCORE ${score()}`);
    else if (state === 'win' && winT > 1.4) { ptext('GESCHAFFT!', VW / 2, 9, 2, '#f2c66d', 'center'); ptext(`SCORE ${score()} VON ${maxScore()}`, VW / 2, 29, 1, '#f2c66d', 'center'); ptext(`${P.coins}/${total.coins} MÜNZEN · ${P.pop}/${total.pops} POPCORN · ${P.hits} TREFFER · ${fmt(run)}`, VW / 2, 41, 1, '#f0ecd8', 'center'); ptext('DOOM IST ZUFRIEDEN.', VW / 2, 53, 1, '#9aa695', 'center'); }
    if (state === 'win' && winT > 1.2) { const rows = 3; CROWD.forEach(([n, ox, nm], i) => ptext(nm, crowdX(ox) - Math.round(cam), 180 + (i % rows) * 9, 1, '#f2c66d', 'center')); }
    if (state === 'title' && !built) ptext('LADE …', VW / 2, VH - 30, 1, '#9aa695', 'center');
  }

  /* ---------- Schleife ---------- */
  let visible = false, raf = 0, last = 0;
  function frame(ts) {
    const dt = Math.min(1 / 30, (ts - last) / 1000 || 0); last = ts;
    if (built) { step(dt); draw(); }
    raf = visible ? requestAnimationFrame(frame) : 0;
  }
  function size() {
    const w = cv.clientWidth || 360, hgt = cv.clientHeight || w * 9 / 16, dpr = Math.min(3, window.devicePixelRatio || 1);
    VW = Math.round(clamp(VH * w / hgt, 288, 384)); lo.width = VW; g.imageSmoothingEnabled = false;
    k = Math.max(1, Math.round(w * dpr / VW)); cv.width = VW * k; cv.height = VH * k;
    if (!raf && built) draw();
  }
  const ro = new ResizeObserver(size); ro.observe(cv);
  async function init() {
    try { await Promise.race([document.fonts.load(`8px ${FONT}`), new Promise(r => setTimeout(r, 2500))]); } catch (e) {}
    buildSprites(); buildSky(); buildFar(); buildLevel(); buildWorld(); buildKS(); buildMid();
    [DITH] = mk(400, VH); const dx = DITH.getContext('2d'); dx.fillStyle = '#060806'; for (let y = 0; y < VH; y++) for (let x = y % 2; x < 400; x += 2) dx.fillRect(x, y, 1, 1);
    reset();
    built = true; showBest(); size(); draw();
  }
  init();
  return {
    show() { visible = true; size(); if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); } },
    hide() { visible = false; if (state === 'run') { state = 'paused'; syncBtn(); } },
    restart() { if (!built) return; reset(); state = 'run'; syncBtn(); },
    _debug: { get cam() { return cam; }, get P() { return P; }, get state() { return state; }, set state(v) { state = v; }, L: () => ({ G, haz, plats, coins, heartItem }), press, release, get built() { return built; }, setX(x) { P.x = x; P.y = gAt(x); look = VW * LOOK; lookDir = 1; cam = x + look - VW / 2; } }
  };
})();
