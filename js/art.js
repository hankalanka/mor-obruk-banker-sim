/* MOR OBRUK BANKASI — prosedürel pixel-art (FVD.Art) */
(function () {
  'use strict';
  const FVD = (globalThis.FVD = globalThis.FVD || {});

  /* ---------- yardımcılar ---------- */
  function rngFrom(seed) {
    let a = (Number(seed) || 0) >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function pick(arr, i) {
    const n = Math.floor(Math.abs(Number(i) || 0));
    return arr[n % arr.length];
  }
  function shade(hex, f) {
    const n = parseInt(hex.slice(1), 16);
    const c = [n >> 16, (n >> 8) & 255, n & 255].map((v) =>
      Math.max(0, Math.min(255, Math.round(f < 0 ? v * (1 + f) : v + (255 - v) * f))));
    return '#' + c.map((v) => v.toString(16).padStart(2, '0')).join('');
  }
  function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined && text !== null) e.textContent = String(text);
    return e;
  }

  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

  /* Renk ızgarası: her şey önce buraya çizilir, sonra canvas'a dökülür. */
  class Grid {
    constructor(w, h) { this.w = w; this.h = h; this.d = new Array(w * h).fill(null); }
    get(x, y) { return x < 0 || y < 0 || x >= this.w || y >= this.h ? null : this.d[y * this.w + x]; }
    p(x, y, c) {
      x = Math.round(x); y = Math.round(y);
      if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.d[y * this.w + x] = c;
    }
    r(x, y, w, h, c) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.p(x + i, y + j, c); }
    line(x0, y0, x1, y1, c, t) {
      const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
      for (let i = 0; i <= n; i++) {
        this.r(Math.round(x0 + ((x1 - x0) * i) / n), Math.round(y0 + ((y1 - y0) * i) / n), t || 1, t || 1, c);
      }
    }
    disc(cx, cy, rad, c) {
      for (let y = -rad; y <= rad; y++) for (let x = -rad; x <= rad; x++)
        if (x * x + y * y <= rad * rad + rad * 0.6) this.p(cx + x, cy + y, c);
    }
    /* Bayer 4x4 sıralı noktalama: yalnız dolu piksellerin üstüne, level 0..16 */
    dither(x, y, w, h, c, level) {
      for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++)
        if (BAYER[(j & 3) * 4 + (i & 3)] < level && this.get(i, j)) this.p(i, j, c);
    }
    outline(c) {
      const add = [];
      for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
        if (this.get(x, y)) continue;
        if (this.get(x - 1, y) || this.get(x + 1, y) || this.get(x, y - 1) || this.get(x, y + 1)) add.push([x, y]);
      }
      add.forEach((q) => this.p(q[0], q[1], c));
    }
    paint(ctx, scale, ox) {
      const s = scale || 1, off = ox || 0;
      for (let y = 0; y < this.h; y++) {
        let x = 0;
        while (x < this.w) {
          const c = this.d[y * this.w + x];
          let e = x + 1;
          while (e < this.w && this.d[y * this.w + e] === c) e++;
          if (c) { ctx.fillStyle = c; ctx.fillRect((x - off) * s, y * s, (e - x) * s, s); }
          x = e;
        }
      }
    }
  }
  function makeCanvas(w, h, cssW, cssH, cls) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    c.className = 'px' + (cls ? ' ' + cls : '');
    c.style.width = (cssW || w) + 'px';
    c.style.height = (cssH || h) + 'px';
    return c;
  }
  function gridCanvas(g, cssW, cssH, cls) {
    const c = makeCanvas(g.w, g.h, cssW, cssH, cls);
    g.paint(c.getContext('2d'));
    return c;
  }

  /* 5x7 nokta yazı tipi: LED pano, duvar yazıları ve kasa etiketleri. Satır başına 5 bit. */
  const FONT = {
    A: [14, 17, 17, 31, 17, 17, 17], B: [30, 17, 17, 30, 17, 17, 30], C: [14, 17, 16, 16, 16, 17, 14], D: [30, 17, 17, 17, 17, 17, 30],
    E: [31, 16, 16, 30, 16, 16, 31], F: [31, 16, 16, 30, 16, 16, 16], G: [14, 17, 16, 23, 17, 17, 15], H: [17, 17, 17, 31, 17, 17, 17],
    I: [14, 4, 4, 4, 4, 4, 14], J: [7, 2, 2, 2, 2, 18, 12], K: [17, 18, 20, 24, 20, 18, 17], L: [16, 16, 16, 16, 16, 16, 31],
    M: [17, 27, 21, 21, 17, 17, 17], N: [17, 25, 21, 19, 17, 17, 17], O: [14, 17, 17, 17, 17, 17, 14], P: [30, 17, 17, 30, 16, 16, 16],
    R: [30, 17, 17, 30, 20, 18, 17], S: [15, 16, 16, 14, 1, 1, 30], T: [31, 4, 4, 4, 4, 4, 4], U: [17, 17, 17, 17, 17, 17, 14],
    V: [17, 17, 17, 17, 17, 10, 4], Y: [17, 17, 10, 4, 4, 4, 4], Z: [31, 1, 2, 4, 8, 16, 31],
    0: [14, 17, 19, 21, 25, 17, 14], 1: [4, 12, 4, 4, 4, 4, 14], 2: [14, 17, 1, 2, 4, 8, 31], 3: [31, 2, 4, 2, 1, 17, 14], 4: [2, 6, 10, 18, 31, 2, 2],
    5: [31, 16, 30, 1, 1, 17, 14], 6: [6, 8, 16, 30, 17, 17, 14], 7: [31, 1, 2, 4, 8, 8, 8], 8: [14, 17, 17, 14, 17, 17, 14], 9: [14, 17, 17, 15, 1, 2, 12],
    ':': [0, 4, 4, 0, 4, 4, 0], '-': [0, 0, 0, 31, 0, 0, 0], '#': [10, 10, 31, 10, 31, 10, 10], '.': [0, 0, 0, 0, 0, 12, 12], ',': [0, 0, 0, 0, 12, 4, 8]
  };
  const MARK = { 'İ': ['I', 'dot'], 'Ö': ['O', 'dots'], 'Ü': ['U', 'dots'], 'Ğ': ['G', 'bar'], 'Ş': ['S', 'ced'], 'Ç': ['C', 'ced'] };
  function ptext(g, text, x, y, c, k) {
    const s = k || 1;
    [...String(text)].forEach((ch, i) => {
      const m = MARK[ch], rows = FONT[m ? m[0] : ch], ox = x + i * 6 * s;
      if (!rows) return;
      rows.forEach((bits, r) => { for (let b = 0; b < 5; b++) if (bits & (16 >> b)) g.r(ox + b * s, y + r * s, s, s, c); });
      if (!m) return;
      if (m[1] === 'dot') g.r(ox + 2 * s, y - 2 * s, s, s, c);
      else if (m[1] === 'dots') { g.r(ox + s, y - 2 * s, s, s, c); g.r(ox + 3 * s, y - 2 * s, s, s, c); }
      else if (m[1] === 'bar') g.r(ox + s, y - 2 * s, 3 * s, s, c);
      else g.r(ox + 2 * s, y + 7 * s, s, s, c);
    });
  }

  /* ---------- portre ---------- */
  const INK = '#1e1b18';
  const SKIN = ['#f2cfae', '#e0ad83', '#c68a5e', '#97613d', '#6b4229'];
  const HAIR = ['#2a211c', '#5b3a22', '#8d5a2b', '#c9a04a', '#8f8f8a', '#9c3b22'];
  const TIE = ['#f0322b', '#ffd21f', '#2b8cff', '#2fd64f', '#ff7a1a'];
  const SUIT = ['#2f3b52', '#3a3a40', '#4b3a2c', '#2e4438'];
  const SHIRT = ['#b9cbd6', '#d3c49c', '#a9c1a3', '#cbaaa2'];
  const KNIT = ['#7a4632', '#4d6440', '#3f5f73', '#8a6a2c'];
  const HOOD = ['#565b63', '#3d5a50', '#6a3b3b', '#3c4467'];
  const HATC = ['#4a3b2c', '#3d4038', '#5a2f2a', '#2f3e4a'];

  const HEAD = [6, 7, 8, 8, 9, 9, 9, 9, 9, 9, 9, 9, 9, 9, 8, 8, 7, 7, 6, 5, 4]; // y 10..30 yarı genişlik

  function drawBody(g, L, skin) {
    const purple = L.special === 'borcsuz';
    const outfit = purple ? 'hirka' : L.outfit;
    const s = Math.abs(L.seed | 0);
    const base = purple ? '#8a3fb0'
      : outfit === 'takim' ? (L.special === 'zengin' ? '#232028' : pick(SUIT, s))
      : outfit === 'hirka' ? pick(KNIT, s)
      : outfit === 'kapusonlu' ? pick(HOOD, s) : pick(SHIRT, s);
    const dark = shade(base, -0.28), light = shade(base, 0.16);
    const from = [14, 11, 9, 8, 7];
    for (let y = 34; y < 48; y++) {
      const x0 = from[Math.min(4, y - 34)], x1 = 47 - x0;
      g.r(x0, y, x1 - x0 + 1, 1, base);
      g.r(x0, y, 2, 1, light);
      g.r(x1 - 3, y, 4, 1, dark);
      g.dither(x1 - 7, y, 4, 1, dark, 8);
    }
    g.r(12, 41, 1, 7, dark); g.r(35, 41, 1, 7, shade(base, -0.45));

    const white = '#eee9d8', whiteD = '#c3bda8';
    if (outfit === 'takim' || outfit === 'hirka') {
      for (let y = 34; y < 48; y++) {
        const hw = Math.max(outfit === 'takim' ? 4 : 3, 8 - Math.floor((y - 34) / 3));
        g.r(24 - hw, y, hw * 2, 1, white);
        g.p(24 - hw - 1, y, dark); g.p(23 + hw + 1, y, INK);
        if (outfit === 'takim') { g.p(24 - hw - 2, y, light); g.p(23 + hw + 2, y, dark); }
      }
      if (outfit === 'hirka') {
        for (let y = 38; y < 48; y += 3) { g.r(8, y, 9, 1, dark); g.r(31, y, 8, 1, shade(base, -0.42)); }
        g.p(18, 42, '#e8c65a'); g.p(18, 46, '#e8c65a');
        if (purple) { g.r(10, 42, 5, 4, '#d8a23a'); g.p(10, 42, INK); g.p(14, 42, INK); g.p(10, 45, INK); g.p(14, 45, INK); }
      } else {
        g.r(32, 41, 4, 1, L.special === 'zengin' ? '#f0c840' : white);
      }
    } else if (outfit === 'gomlek') {
      g.r(23, 38, 1, 10, dark);
      g.p(24, 40, INK); g.p(24, 44, INK);
      g.r(30, 41, 6, 1, dark); g.r(30, 41, 1, 5, dark);
    } else {
      g.r(14, 32, 20, 4, dark); g.r(16, 32, 16, 3, shade(base, -0.45));
      g.r(15, 44, 18, 1, dark);
      g.r(19, 37, 1, 4, whiteD); g.r(28, 37, 1, 3, whiteD);
    }

    // boyun
    const sd = shade(skin, -0.22);
    g.r(20, 29, 8, 6, skin); g.r(20, 30, 8, 2, sd); g.r(26, 29, 2, 6, sd);

    const collar = outfit === 'gomlek' ? shade(base, 0.45) : white;
    if (L.tie) {
      if (outfit !== 'kapusonlu') {
        g.r(18, 33, 4, 2, collar); g.r(26, 33, 4, 2, collar);
        g.r(19, 35, 3, 2, collar); g.r(26, 35, 3, 2, collar);
        g.p(18, 35, whiteD); g.p(29, 35, whiteD); g.r(19, 37, 2, 1, whiteD); g.r(27, 37, 2, 1, whiteD);
      }
      const t = pick(TIE, L.tieColor), tl = shade(t, 0.5), td = shade(t, -0.35);
      g.r(21, 33, 6, 4, INK); g.r(22, 33, 4, 3, t); g.p(22, 33, tl);
      for (let y = 36; y < 48; y++) {
        const hw = y < 38 ? 2 : 3;
        g.p(23 - hw, y, INK); g.p(24 + hw, y, INK);
        g.r(24 - hw, y, hw * 2, 1, t); g.p(23 + hw, y, td);
      }
      [39, 43].forEach((y) => { for (let i = 0; i < 5; i++) { g.p(21 + i, y + 3 - Math.floor(i / 2), tl); } });
    } else if (outfit !== 'kapusonlu') {
      // açık yaka: ten V'si + iki yana yatmış yaka
      const hw = [4, 4, 4, 3, 3, 2, 2, 1];
      hw.forEach((h, i) => { g.r(24 - h, 33 + i, h * 2, 1, i < 2 ? sd : skin); });
      for (let i = 0; i < 6; i++) {
        g.r(17 + Math.floor(i / 3), 33 + i, 3, 1, collar); g.r(28 - Math.floor(i / 3), 33 + i, 3, 1, collar);
      }
      g.r(18, 39, 3, 1, whiteD); g.r(27, 39, 3, 1, whiteD);
    } else {
      g.r(20, 33, 8, 3, skin); g.r(20, 33, 8, 1, sd); g.r(21, 36, 6, 1, skin);
    }
  }

  function drawHead(g, skin) {
    const sd = shade(skin, -0.18), li = shade(skin, 0.25);
    g.r(13, 18, 2, 5, skin); g.p(13, 20, sd); g.r(33, 18, 2, 5, sd);
    HEAD.forEach((hw, i) => {
      const y = 10 + i;
      g.r(24 - hw, y, hw * 2, 1, skin);
      g.r(23 + hw - 1, y, 2, 1, sd);
      if (i > 17) g.r(24 - hw, y, hw * 2, 1, sd);
      else g.dither(23 + hw - 4, y, 3, 1, sd, 8);
    });
    g.dither(17, 26, 14, 2, sd, 5);
    g.r(18, 13, 4, 1, li);
    g.r(17, 23, 2, 1, li);
    g.r(23, 20, 2, 4, li); g.r(25, 21, 1, 3, sd); g.r(22, 24, 4, 1, shade(skin, -0.32));
  }

  function drawHair(g, L, hc) {
    const hasHat = !!L.hat, hl = shade(hc, 0.25), hd = shade(hc, -0.3);
    const sides = (len) => { g.r(14, 11, 2, len, hc); g.r(32, 11, 2, len, hd); };
    const cap = (bot) => {
      const hw = [6, 8, 9, 10, 10, 10, 10];
      for (let i = 0; i <= bot - 7; i++) g.r(24 - hw[Math.min(i, 6)], 7 + i, hw[Math.min(i, 6)] * 2, 1, hc);
      g.r(18, 8, 7, 1, hl);
    };
    if (L.special === 'borcsuz') {
      sides(8);
      if (!hasHat) {
        cap(11);
        [[13, 5], [16, 2], [19, 5], [22, 1], [25, 4], [28, 0], [31, 4], [34, 3]].forEach((q, i) =>
          g.line(q[0], q[1], 17 + i * 2, 9, i % 2 ? hl : hc, 2));
        g.r(17, 12, 2, 2, hc); g.r(23, 12, 1, 3, hc); g.r(28, 12, 2, 2, hd);
      }
      return;
    }
    switch (Math.abs(L.hair | 0) % 6) {
      case 0:
        sides(6);
        if (!hasHat) { cap(11); g.r(15, 12, 11, 1, hc); g.r(15, 13, 6, 1, hc); g.line(26, 7, 27, 11, hd); }
        break;
      case 1:
        g.r(14, 15, 2, 6, hc); g.r(32, 15, 2, 6, hd);
        break;
      case 2:
        g.r(13, 12, 3, 18, hc); g.r(32, 12, 3, 18, hd); g.r(12, 20, 2, 11, hc); g.r(34, 20, 2, 11, hd);
        if (!hasHat) { cap(12); g.r(23, 7, 1, 5, hd); g.r(16, 13, 4, 1, hc); g.r(28, 13, 4, 1, hc); }
        break;
      case 3:
        sides(9); g.r(13, 13, 2, 5, hc); g.r(33, 13, 2, 5, hd);
        if (!hasHat) {
          [[15, 9], [19, 6], [24, 5], [29, 6], [33, 9], [22, 9], [27, 9]].forEach((q, i) => g.disc(q[0], q[1], 3, i % 2 ? hc : shade(hc, -0.12)));
          [[14, 8], [19, 5], [24, 4], [29, 5], [32, 8]].forEach((q) => g.r(q[0], q[1], 2, 1, hl));
        }
        break;
      case 4:
        sides(4);
        if (!hasHat) { cap(10); [17, 21, 25, 29].forEach((x) => g.line(x, 10, x + 2, 7, hd)); g.r(21, 11, 6, 1, hc); }
        break;
      default:
        sides(8);
        if (!hasHat) { g.disc(24, 4, 4, hc); g.r(21, 2, 3, 1, hl); g.r(20, 7, 8, 1, hd); cap(11); g.r(20, 7, 8, 1, hd); }
    }
  }

  function drawFace(g, L, skin, hc) {
    const ex = L.special === 'borcsuz' ? 'mutlu' : L.expr;
    const brow = Math.abs(L.hair | 0) % 6 === 1 && !L.special ? shade(hc, -0.2) : shade(hc, -0.35);
    const lip = shade(skin, -0.5), white = '#fbf8ec';
    const borc = L.special === 'borcsuz', rob = L.special === 'soyguncu';

    // sakal ağızdan önce
    if (L.facial === 'sakal') {
      for (let y = 23; y <= 31; y++) {
        const hw = y > 30 ? 4 : HEAD[y - 10];
        if (y < 25) { g.r(24 - hw, y, 3, 1, hc); g.r(21 + hw, y, 3, 1, shade(hc, -0.2)); }
        else { g.r(24 - hw, y, hw * 2, 1, hc); g.r(21 + hw, y, 3, 1, shade(hc, -0.2)); }
      }
      g.r(21, 27, 6, 1, lip);
    }
    if (borc) for (let i = 0; i < 9; i++) g.p(17 + ((i * 5) % 14), 24 + (i % 2) + (i > 5 ? 4 : 0), shade(skin, -0.3));

    if (rob) {
      g.r(14, 17, 20, 6, '#17161c'); g.r(15, 16, 18, 1, '#17161c'); g.r(22, 22, 4, 1, skin);
      g.r(10, 18, 4, 2, '#17161c'); g.r(9, 20, 2, 3, '#17161c'); g.r(15, 17, 18, 1, '#3b3946');
    }
    if (L.glasses) {
      g.r(16, 17, 7, 6, '#c9e4ea'); g.r(25, 17, 7, 6, '#c9e4ea');
    }

    // gözler
    const eye = (x, h) => { g.r(x, 21 - h, 4, h, white); g.r(x + (ex === 'supheli' ? 2 : 1), 21 - h, 2, h, INK); };
    if (borc) {
      g.r(16, 17, 6, 5, white); g.r(26, 17, 6, 5, white); g.r(17, 18, 2, 2, INK); g.r(29, 19, 2, 2, INK);
    } else {
      const h = ex === 'supheli' ? 1 : ex === 'gergin' ? 3 : 2;
      eye(17, h); eye(27, h);
      if (ex === 'supheli') { g.r(17, 19, 4, 1, shade(skin, -0.3)); g.r(27, 19, 4, 1, shade(skin, -0.3)); }
    }
    // kaşlar
    if (!rob) {
      const by = L.glasses ? 15 : 16;
      if (ex === 'kizgin') {
        g.r(16, by - 1, 2, 2, brow); g.r(18, by, 2, 2, brow); g.r(20, by + 1, 2, 2, brow);
        g.r(30, by - 1, 2, 2, brow); g.r(28, by, 2, 2, brow); g.r(26, by + 1, 2, 2, brow);
      } else if (ex === 'gergin') {
        g.r(20, by - 2, 2, 1, brow); g.r(18, by - 1, 2, 1, brow); g.r(16, by, 2, 1, brow);
        g.r(26, by - 2, 2, 1, brow); g.r(28, by - 1, 2, 1, brow); g.r(30, by, 2, 1, brow);
      } else if (ex === 'supheli') {
        g.r(16, by + 1, 6, 1, brow); g.r(26, by - 2, 6, 1, brow);
      } else {
        g.r(17, by - (ex === 'mutlu' ? 1 : 0), 4, 1, brow); g.r(27, by - (ex === 'mutlu' ? 1 : 0), 4, 1, brow);
      }
    }
    if (L.glasses) {
      const f = L.special === 'zengin' ? '#e0b020' : INK;
      [16, 25].forEach((x) => { g.r(x - 1, 16, 8, 1, f); g.r(x - 1, 23, 8, 1, f); g.r(x - 1, 16, 1, 8, f); g.r(x + 6, 16, 1, 8, f); g.p(x + 4, 17, '#ffffff'); });
      g.r(23, 18, 1, 2, f); g.r(13, 18, 2, 1, f); g.r(32, 18, 2, 1, f);
    }
    if (L.special === 'zengin' && !L.glasses) {
      const gold = '#ffce2e';
      g.r(26, 16, 6, 1, gold); g.r(26, 23, 6, 1, gold); g.r(25, 17, 1, 6, gold); g.r(32, 17, 1, 6, gold);
      g.p(30, 18, '#ffffff');
      for (let i = 0; i < 12; i++) g.p(33 + (i % 2), 23 + i, i % 2 ? '#b98a12' : gold);
    }

    // ağız
    if (borc) {
      g.r(17, 24, 14, 1, INK); g.r(17, 25, 14, 3, INK); g.r(19, 28, 10, 1, INK);
      for (let x = 18; x < 30; x += 3) g.r(x, 25, 2, 2, '#f3e6a0');
      g.r(24, 25, 2, 2, INK); g.r(21, 27, 6, 1, '#c2453d');
      g.p(16, 23, lip); g.p(31, 23, lip);
    } else if (ex === 'mutlu') {
      g.p(19, 25, lip); g.p(28, 25, lip); g.r(20, 26, 8, 1, lip); g.r(21, 27, 6, 1, white); g.r(21, 28, 6, 1, lip);
    } else if (ex === 'kizgin') {
      g.r(21, 26, 6, 1, lip); g.r(20, 27, 2, 1, lip); g.r(26, 27, 2, 1, lip); g.p(19, 28, lip); g.p(28, 28, lip);
    } else if (ex === 'gergin') {
      [20, 21, 24, 25].forEach((x) => g.p(x, 27, lip)); [22, 23, 26, 27].forEach((x) => g.p(x, 26, lip));
      [[34, 12], [12, 15], [35, 25]].forEach((q) => { g.p(q[0], q[1], '#d9f4ff'); g.r(q[0], q[1] + 1, 1, 2, '#5cb8e6'); });
    } else if (ex === 'supheli') {
      g.r(20, 27, 5, 1, lip); g.r(25, 26, 3, 1, lip);
    } else {
      g.r(20, 27, 8, 1, lip); g.r(21, 28, 6, 1, shade(skin, -0.22));
    }
    if (L.facial === 'biyik') {
      g.r(19, 25, 10, 1, hc); g.r(18, 26, 4, 1, hc); g.r(26, 26, 4, 1, hc);
    } else if (L.facial === 'sakal') g.r(20, 25, 8, 1, shade(hc, -0.2));
    if (L.special === 'zengin' && !L.facial) {
      g.r(20, 25, 8, 1, hc); g.r(17, 26, 4, 1, hc); g.r(27, 26, 4, 1, hc); g.p(16, 25, hc); g.p(31, 25, hc);
    }
  }

  function drawHat(g, L) {
    const c = L.special === 'soyguncu' ? '#26242c' : pick(HATC, L.seed >>> 2);
    const li = shade(c, 0.2), dk = shade(c, -0.35);
    if (L.hat === 'fotr') {
      g.r(15, 3, 18, 8, c); g.r(17, 2, 5, 1, c); g.r(26, 2, 5, 1, c); g.r(23, 3, 2, 3, dk);
      g.r(29, 3, 4, 8, dk); g.r(16, 4, 2, 4, li);
      g.r(15, 9, 18, 2, '#d8b04a');
      g.r(9, 11, 30, 2, c); g.r(9, 11, 30, 1, li); g.r(11, 13, 26, 1, dk);
    } else if (L.hat === 'kasket') {
      const k = pick(['#b03428', '#2c6b9a', '#3f7a3a'], L.seed);
      g.r(16, 4, 16, 1, k); g.r(15, 5, 18, 7, k); g.r(29, 5, 4, 7, shade(k, -0.3)); g.r(23, 3, 2, 1, k);
      g.r(20, 6, 8, 4, '#f0ead6'); g.r(22, 7, 4, 2, k);
      g.r(12, 12, 24, 2, shade(k, -0.45)); g.r(13, 12, 14, 1, shade(k, -0.1));
    } else if (L.hat === 'bere') {
      const b = pick(['#a3283a', '#274f8a', '#2f6a4a'], L.seed);
      g.r(14, 4, 18, 2, b); g.r(11, 6, 25, 4, b); g.r(10, 7, 3, 4, b); g.r(13, 10, 22, 1, b);
      g.r(30, 6, 6, 4, shade(b, -0.3)); g.r(22, 2, 2, 2, dk); g.r(15, 5, 7, 1, shade(b, 0.35));
      g.r(14, 11, 20, 2, shade(b, -0.5));
    } else if (L.hat === 'silindir') {
      const s = '#25232b';
      g.r(15, 0, 18, 10, s); g.r(17, 0, 2, 7, '#5a566a'); g.r(29, 0, 4, 10, '#121116');
      g.r(15, 7, 18, 2, L.special === 'zengin' ? '#e0b020' : '#a83232');
      g.r(10, 10, 28, 2, s); g.r(10, 10, 28, 1, '#5a566a'); g.r(12, 12, 24, 1, '#121116');
    }
  }

  function portraitGrid(look, isId) {
    const L = Object.assign({ seed: 1, skin: 0, hair: 0, hairColor: 0, tie: false, tieColor: 0, glasses: false,
      hat: null, facial: null, expr: 'notr', outfit: 'gomlek', special: null }, look || {});
    if (isId && !L.special) L.expr = 'notr';
    const skin = pick(SKIN, L.skin), hc = L.special === 'zengin' ? '#b9b6ae' : pick(HAIR, L.hairColor);
    const g = new Grid(48, 48);
    drawBody(g, L, skin);
    drawHead(g, skin);
    drawHair(g, L, hc);
    drawFace(g, L, skin, hc);
    drawHat(g, L);
    g.outline(INK);
    return g;
  }

  const SPRITES = ['jahrein', 'burhi', 'swaggybark_normal', 'swaggybark_fakir', 'alper_caglar', 'burak_tut'];
  /* El yapımı kadro: kimlikte önden, gişede 3/4. Çerçevenin üst boşluğu kırpılmaz; kısa boylu olan tezgâhın ardından ancak görünür. */
  function castPortrait(cast, look, isId) {
    const img = document.createElement('img');
    img.className = 'px sprite portrait' + (isId ? ' portrait-id' : '');
    img.draggable = false;
    img.alt = '';
    img.src = isId ? cast.portraits.front : cast.portraits.left;
    img.onerror = () => img.replaceWith(drawnPortrait(look, isId));
    if (isId) { img.style.width = '80px'; img.style.height = '96px'; return img; }
    const box = el('div', 'cast-frame' + (cast.short ? ' hop' : ''));
    box.appendChild(img);
    if (look.rentTie) box.appendChild(rentalTie());
    return box;
  }
  /* Kapıdaki esnaftan kiralık kravat: mor, çizgili, etiketi üstünde */
  function rentalTie() {
    const g = new Grid(26, 40);
    g.r(9, 0, 8, 6, '#6d3fa0'); g.r(10, 1, 6, 1, '#c9a8ea'); g.r(10, 6, 6, 2, '#4a2a70');
    for (let i = 0; i < 26; i++) { const w = 5 + Math.floor(i / 5); g.r(13 - Math.ceil(w / 2), 8 + i, w, 1, i % 7 < 3 ? '#8c5bc2' : '#5a3288'); }
    [6, 4, 2].forEach((w, i) => g.r(13 - w / 2 - 1, 34 + i, w + 1, 1, '#5a3288'));
    g.outline(INK);
    g.r(17, 9, 8, 6, '#f1ead2'); g.r(17, 9, 8, 1, '#c33a30'); g.r(18, 11, 6, 1, '#6a6656'); g.r(18, 13, 4, 1, '#6a6656');
    const c = gridCanvas(g, 52, 80, 'rent-tie');
    c.title = 'Kiralık kravat';
    return c;
  }
  function portrait(look, opts) {
    const isId = !!opts && opts.size === 'kimlik';
    const cast = look && look.cast && (FVD.CAST_CATALOG || []).find((c) => c.id === look.cast);
    if (cast) return castPortrait(cast, look, isId);
    if (!look || !SPRITES.includes(look.sprite)) return drawnPortrait(look, isId);
    const img = document.createElement('img');
    img.className = 'px sprite portrait' + (isId ? ' portrait-id' : '');
    img.draggable = false;
    img.alt = '';
    img.style.width = (isId ? 80 : 300) + 'px';
    img.style.height = (isId ? 96 : 300) + 'px';
    img.onerror = () => img.replaceWith(drawnPortrait(look, isId));
    img.src = 'assets/portraits/' + look.sprite + (isId ? '_kimlik' : opts && opts.view === 'sag' ? '_sag' : '_sol') + '.png';
    return img;
  }
  function drawnPortrait(look, isId) {
    const g = portraitGrid(look, isId);
    const c = isId ? makeCanvas(40, 48, 80, 96, 'portrait portrait-id') : makeCanvas(48, 48, 288, 288, 'portrait');
    const ctx = c.getContext('2d');
    if (isId) {
      const bg = new Grid(40, 48);
      bg.r(0, 0, 40, 48, '#a3a380');
      for (let y = 0; y < 48; y++) bg.dither(0, y, 40, 1, '#787b5a', Math.round(y / 4));
      bg.paint(ctx);
    }
    g.paint(ctx, 1, isId ? 4 : 0);
    return c;
  }

  function stickPortrait() {
    const g = new Grid(40, 48);
    g.r(0, 0, 40, 48, '#fff6c9');
    const red = '#d8392b', blue = '#2b5bd8', green = '#2f9a3b', pur = '#9238b8';
    g.r(0, 43, 40, 5, green); g.disc(35, 5, 4, '#ffb400');
    for (let a = 0; a < 40; a++) {
      const t = (a / 40) * Math.PI * 2;
      g.r(19 + Math.cos(t) * 9, 16 + Math.sin(t) * 8.5, 2, 2, red);
    }
    g.r(15, 13, 2, 3, blue); g.r(23, 12, 2, 4, blue);
    g.line(14, 19, 18, 22, red, 1); g.line(18, 22, 25, 18, red, 1);
    [[11, 3], [15, 1], [20, 3], [25, 1], [29, 5]].forEach((q) => g.line(q[0], q[1], 20, 9, '#7a4a1e'));
    g.line(20, 26, 19, 37, pur, 2); g.line(20, 29, 8, 24, pur, 2); g.line(20, 29, 33, 33, pur, 2);
    g.line(19, 37, 12, 45, blue, 2); g.line(20, 37, 27, 45, blue, 2);
    return gridCanvas(g, 80, 96, 'portrait portrait-id');
  }

  /* ---------- imza ---------- */
  function signature(sig) {
    const S = sig || { text: '', seed: 1, style: 0 };
    const W = 150, H = 44, g = new Grid(W, H), R = rngFrom((S.seed | 0) ^ 0x51f15e);
    const ink = '#1a2a72';
    const j = (a) => (R() * 2 - 1) * a;
    const pts = (arr, t) => { for (let i = 1; i < arr.length; i++) g.line(arr[i - 1][0], arr[i - 1][1], arr[i][0], arr[i][1], ink, t || 2); };
    const curve = (fn, n) => { const a = []; for (let i = 0; i <= n; i++) a.push(fn(i / n)); pts(a); };
    const style = Math.abs(S.style | 0) % 6;
    const initial = (String(S.text || 'X').trim()[0] || 'X').toLocaleUpperCase('tr-TR');

    if (style === 0) { // yatık dalga
      const am = 14 + R() * 3, cyc = 3 + Math.floor(R() * 2), ph = R();
      curve((t) => [8 + t * 132, 22 + Math.sin((t * cyc + ph) * Math.PI * 2) * am * (1 - t * 0.8)], 160);
    } else if (style === 1) { // sivri zikzak
      const n = 7 + Math.floor(R() * 3), a = [];
      for (let i = 0; i <= n; i++) a.push([10 + (i * 120) / n + j(3), i % 2 ? 5 + R() * 8 : 32 + R() * 7]);
      a.push([143, 20]);
      pts(a);
    } else if (style === 2) { // ilmekler
      const n = 5 + Math.floor(R() * 2), r = 11 + R() * 2;
      curve((t) => { const a = t * n * Math.PI * 2; return [18 + t * 112 - Math.sin(a) * 10, 22 + Math.cos(a) * r]; }, 340);
    } else if (style === 3) { // dik çubuklar + kesen çizgi
      const n = 6 + Math.floor(R() * 3);
      for (let i = 0; i < n; i++) { const x = 20 + (i * 104) / (n - 1) + j(3); pts([[x, 5 + R() * 6], [x + j(2), 33 + R() * 6]]); }
      pts([[6, 25 + j(3)], [143, 18 + j(3)]]);
    } else if (style === 5) { // sarmal + kuyruk
      const turns = 3 + R() * 0.6, a = [];
      for (let i = 0; i <= 160; i++) { const t = i / 160, q = t * turns * Math.PI * 2; a.push([36 + Math.cos(q) * t * 26, 22 + Math.sin(q) * t * 18]); }
      a.push([84, 34 + j(3)], [142, 28 + j(4)]);
      pts(a);
    } else { // düz çizgi (büyük harf aşağıda)
      const y = 34 + j(2);
      pts([[40, y], [142, y - 2 + j(2)]], 2);
      pts([[128, y - 6], [134, y + 5]], 2);
    }
    const c = gridCanvas(g, W, H, 'signature');
    if (style === 4) {
      const ctx = c.getContext('2d');
      ctx.fillStyle = ink;
      ctx.font = 'italic bold 42px "Times New Roman", serif';
      ctx.textBaseline = 'alphabetic';
      ctx.fillText(initial, 8, 36);
    }
    c.setAttribute('role', 'img');
    c.setAttribute('aria-label', 'imza');
    return c;
  }

  /* ---------- belgeler ---------- */
  function uvLayer(fake, text) {
    const u = el('div', 'uv-layer ' + (fake ? 'uv-fake' : 'uv-real'));
    u.setAttribute('aria-hidden', 'true');
    if (!fake) u.appendChild(logo());
    u.appendChild(el('span', 'uv-text', fake ? 'SAHTE' : text));
    return u;
  }
  function doc(cls, fake) {
    const d = el('div', 'doc ' + cls);
    d.dataset.fake = fake ? '1' : '0';
    return d;
  }
  function tcLink(tcNo) {
    const b = el('button', 'tc-link', tcNo);
    b.type = 'button';
    b.dataset.tc = String(tcNo);
    b.title = 'Numarayı ObrukOS panosuna kopyala';
    return b;
  }
  function field(label, value, cls) {
    const f = el('div', 'field' + (cls ? ' ' + cls : ''));
    f.appendChild(el('span', 'fl', label));
    if (value instanceof Node) f.appendChild(value);
    else f.appendChild(el('span', 'fv', value));
    return f;
  }

  /* Arka yüz: bütün belgelerde aynıdır, .flipped iken ön yüzü tamamen örter. */
  function docBack() {
    const b = el('div', 'doc-back'), t = el('div', 'doc-back-text');
    b.setAttribute('aria-hidden', 'true');
    for (let i = 0; i < 24; i++) t.appendChild(el('span', '', 'MOR OBRUK BANKASI · MOR OBRUK BANKASI · MOR OBRUK BANKASI'));
    b.append(t, logo());
    return b;
  }
  function qrCode(seed) {
    // 21x21 modül: üç köşe karesi, zamanlama çizgileri, tohumdan veri
    const g = new Grid(48, 48), R = rngFrom((seed | 0) ^ 0x404), N = 21;
    const m = (x, y, on) => g.r(3 + x * 2, 3 + y * 2, 2, 2, on ? INK : '#f6f1df');
    g.r(0, 0, 48, 48, '#f6f1df');
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) m(x, y, x === 6 || y === 6 ? (x + y) % 2 === 0 : R() < 0.5);
    [[0, 0], [14, 0], [0, 14]].forEach((q) => {
      for (let y = -1; y < 8; y++) for (let x = -1; x < 8; x++) {
        const X = q[0] + x, Y = q[1] + y;
        if (X < 0 || Y < 0 || X >= N || Y >= N) continue;
        const d = Math.max(Math.abs(x - 3), Math.abs(y - 3));
        m(X, Y, d === 3 || d <= 1);
      }
    });
    return gridCanvas(g, 48, 48, 'qr');
  }
  function qrRow(ok, seed) {
    const r = el('div', 'field qr-row ' + (ok ? 'qr-ok' : 'qr-none'));
    r.appendChild(el('span', 'fl', 'MOR-APP'));
    if (ok) r.appendChild(qrCode(seed));
    r.appendChild(el('b', 'qr-state', ok ? 'ONAYLI' : 'QR YOK'));
    return r;
  }

  function idCard(card) {
    const d = doc('doc-id' + (card.handmade ? ' handmade' : ''), card.handmade);
    d.appendChild(el('div', 'id-head', card.handmade ? 'KİMLİK (ORJİNAL)' : 'YURTTAŞ KİMLİK KARTI'));
    const ph = el('div', 'id-photo');
    ph.appendChild(card.handmade ? stickPortrait() : portrait(card.look, { size: 'kimlik' }));
    d.appendChild(ph);
    const f = el('div', 'id-fields');
    const nm = field('ADI SOYADI', card.name);
    // Kimlik dar: uzun adda parantez içi düşer, fişte ve sicilde tam yazar
    if (String(card.name).length > 26) nm.lastChild.textContent = card.name.replace(/\s*\(.*\)/, '');
    if (String(card.name).length > 22) { nm.lastChild.style.fontSize = '12px'; nm.lastChild.style.whiteSpace = 'nowrap'; }
    f.appendChild(nm);
    f.appendChild(field('KİMLİK NO', tcLink(card.tcNo)));
    f.appendChild(field('SON GEÇERLİLİK', card.expiryText));
    d.appendChild(f);
    d.appendChild(el('div', 'id-siglabel', 'İMZA'));
    const s = el('div', 'id-sig');
    s.appendChild(signature(card.sig));
    d.appendChild(s);
    d.appendChild(uvLayer(card.handmade, 'ASIL KİMLİK'));
    d.appendChild(docBack());
    return d;
  }

  function slip(s) {
    const d = doc('doc-slip' + (s.handmade ? ' handmade' : ''), s.handmade);
    const h = el('div', 'slip-head');
    h.appendChild(el('small', '', s.handmade ? 'BANGA FİŞİ (GERÇEK)' : 'MOR OBRUK · MERKEZ ŞUBE #404'));
    h.appendChild(el('b', '', s.typeLabel));
    d.appendChild(h);
    const f = el('div', 'slip-fields');
    f.appendChild(field('AD SOYAD', s.name));
    f.appendChild(field('KİMLİK NO', tcLink(s.tcNo)));
    if (s.fx) {
      const n = (v, d) => Number(v).toLocaleString('tr-TR', { minimumFractionDigits: d, maximumFractionDigits: d ? 4 : 2 });
      f.appendChild(field('İŞLEM', (s.fx.side === 'AL' ? 'ALIM' : 'SATIM') + ' · ' + s.fx.cur));
      f.appendChild(field('MİKTAR', n(s.fx.units, 0) + ' ' + s.fx.cur));
      f.appendChild(field('KUR', '1 ' + s.fx.cur + ' = ' + n(s.fx.rate, 2)));
      f.appendChild(field('TOPLAM', s.amountText, 'amount'));
    } else if (s.type !== 'kasa') f.appendChild(field(s.type === 'donus' ? 'VADE SONU' : 'TUTAR', s.amountText, 'amount'));
    (s.rows || []).forEach((r) => f.appendChild(field(r[0], r[1], 'purpose')));
    if (s.cashOut && s.type !== 'cekme') f.appendChild(field('ELDEN', obd(s.cashOut), 'cashout'));
    if (s.term) f.appendChild(field('VADE', s.term + ' AY'));
    if (s.incomeText) f.appendChild(field('GELİR', s.incomeText));
    if (s.purpose) f.appendChild(field('AMAÇ', s.purpose, 'purpose'));
    if (s.qr === true || s.qr === false) f.appendChild(qrRow(s.qr, s.sig ? s.sig.seed : 1));
    d.appendChild(f);
    const sg = el('div', 'slip-sig');
    sg.appendChild(el('span', 'fl', 'MÜŞTERİ İMZASI'));
    sg.appendChild(signature(s.sig));
    d.appendChild(sg);
    d.appendChild(el('div', 'stamp-zone'));
    d.appendChild(uvLayer(s.handmade, 'ASIL EVRAK'));
    d.appendChild(docBack());
    return d;
  }

  /* Vergi tebligatı / fatura: UV'de sahte olan mührünü belli eder */
  function bill(b) {
    const d = doc('doc-income doc-bill', b.fake);
    const h = el('div', 'slip-head');
    h.appendChild(el('small', '', 'TAHSİLAT TEBLİGATI'));
    h.appendChild(el('b', '', b.kind.toLocaleUpperCase('tr')));
    d.appendChild(h);
    const f = el('div', 'slip-fields');
    [['ABONE NO', b.aboneNo], ['ANA PARA', obd(b.base)], ['SON ÖDEME', b.dueText], ['BARKOD', b.barcode]].forEach((r) => f.appendChild(field(r[0], r[1])));
    d.appendChild(f);
    const g = new Grid(100, 14), R = rngFrom(Number(b.barcode.slice(3, 10)) | 0);
    for (let x = 2; x < 97;) { const w = 1 + Math.floor(R() * 3); g.r(x, 1, w, 12, INK); x += w + 1 + Math.floor(R() * 2); }
    d.appendChild(gridCanvas(g, 200, 28, 'barcode'));
    d.appendChild(uvLayer(b.fake, 'ASIL TEBLİGAT'));
    d.appendChild(docBack());
    return d;
  }
  /* Kiralık kasa: anahtar kartı ve içerik beyanı */
  function keyCard(b) {
    const d = doc('doc-key', false);
    const g = new Grid(40, 16);
    g.disc(8, 8, 6, '#c9a040'); g.disc(8, 8, 3, '#3a2f1c'); g.r(14, 6, 22, 4, '#c9a040'); g.r(14, 6, 22, 1, '#f3d77a'); g.r(28, 10, 3, 4, '#c9a040'); g.r(33, 10, 2, 3, '#c9a040');
    g.outline(INK);
    d.append(gridCanvas(g, 80, 32, 'key-art'), el('small', '', 'KASA ' + b.no), el('b', '', b.cardKey));
    d.appendChild(uvLayer(false, 'ASIL KART'));
    d.appendChild(docBack());
    return d;
  }
  function declaration(b) {
    const d = doc('doc-income doc-declare', false);
    const h = el('div', 'slip-head');
    h.appendChild(el('small', '', 'KİRALIK KASA ' + b.no));
    h.appendChild(el('b', '', 'İÇERİK BEYANI'));
    d.appendChild(h);
    const list = el('ol', 'declare-list');
    b.declared.forEach((t) => list.appendChild(el('li', '', t)));
    d.append(list, el('small', 'declare-foot', 'Başka eşya yoktur, varsa da haberim yoktur.'));
    d.appendChild(uvLayer(false, 'RESMÎ KÂĞIT'));
    d.appendChild(docBack());
    return d;
  }

  /* Gelir belgesi: UV yalnız kâğıdın resmî olduğunu gösterir, beyanın doğruluğunu değil. */
  function incomeDoc(o) {
    const d = doc('doc-income' + (o.handmade ? ' handmade' : ''), o.handmade);
    const h = el('div', 'slip-head');
    h.appendChild(el('small', '', 'İŞVEREN BEYANI · ' + o.period));
    h.appendChild(el('b', '', 'GELİR BELGESİ'));
    d.appendChild(h);
    const f = el('div', 'slip-fields');
    f.appendChild(field('AD SOYAD', o.name));
    f.appendChild(field('İŞVEREN', o.employer, 'purpose'));
    f.appendChild(field('AYLIK NET', o.amountText, 'amount'));
    d.appendChild(f);
    const sg = el('div', 'slip-sig');
    sg.appendChild(el('span', 'fl', 'BEYAN EDEN İMZASI'));
    sg.appendChild(signature(o.sig));
    d.appendChild(sg);
    d.appendChild(uvLayer(o.handmade, 'RESMÎ KÂĞIT'));
    d.appendChild(docBack());
    return d;
  }

  const FX_NOTE = { LAV: ['#cfc8b8', '#4a4238'], EUK: ['#d9c9a0', '#2f4a86'], MAG: ['#e0b69c', '#8a2f1c'] };
  /* Yerli para gerçek görseldir: assets/currency (tools/crop-currency.js). tür: note | bundle | stack | band */
  function money(kind, value) {
    const i = el('img', 'money money-' + kind);
    i.src = 'assets/currency/' + kind + '_' + value + '.png';
    i.alt = '';
    i.draggable = false;
    return i;
  }
  // Sürüklerken görsel boş gelmesin: hepsi baştan yüklenir
  const preloaded = ['note', 'bundle', 'stack', 'band'].flatMap((k) => [10, 20, 50, 100, 200].map((v) => money(k, v)));
  /* Tezgâhtaki yığın: bantlı deste, açık yığın ya da birkaç yaprak */
  function pile(value, n, banded) {
    const d = el('div', 'pile ' + (banded ? 'pile-bundle' : n >= 20 ? 'pile-stack' : 'pile-notes'));
    if (banded || n >= 20) d.append(money(banded ? 'bundle' : 'stack', value));
    else for (let i = Math.min(n, 4) - 1; i >= 0; i--) {
      const m = money('note', value);
      m.style.left = i * 4 + 'px';
      m.style.top = i * 4 + 'px';
      d.append(m);
    }
    return d;
  }
  const dots = (n) => String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const obd = (n) => dots(n) + ' OBD';
  function noteGrid(n) {
    // Çizim yalnız değere bağlıdır; sahtelik burada HİÇBİR piksele yansımaz.
    const fx = n.cur, col = FX_NOTE[n.cur], bg = col[0], ink = col[1], mid = shade(ink, 0.45);
    const g = new Grid(105, 48);
    g.r(0, 0, 105, 48, bg);
    for (let x = 0; x < 105; x++) {
      for (let k = 0; k < 4; k++) g.p(x, 24 + Math.sin(x / (6 + k * 2) + k) * (17 - k * 3), shade(bg, -0.16));
    }
    g.r(2, 2, 101, 1, ink); g.r(2, 45, 101, 1, ink); g.r(2, 2, 1, 44, ink); g.r(102, 2, 1, 44, ink);
    for (let x = 4; x < 101; x += 3) { g.p(x, 4, mid); g.p(x, 43, mid); }
    g.disc(82, 24, 16, shade(bg, 0.3)); g.disc(82, 24, 14, mid);
    for (let y = 6; y < 42; y += 4) g.r(60, y, 4, 2, y % 8 === 6 ? ink : mid);      // sol kenar değer şeridi
    if (fx === 'LAV') { // lav gölü: kararmış kabuk, kor çatlaklar
      g.disc(82, 24, 12, ink); g.disc(82, 25, 9, '#e0641c'); g.disc(82, 26, 5, '#ffb347');
      [[74, 20, 82, 26], [90, 19, 83, 27], [82, 14, 80, 24], [75, 31, 82, 27], [91, 30, 84, 26]].forEach((q) => g.line(q[0], q[1], q[2], q[3], ink));
    } else if (fx === 'EUK') { // sütunlu daire başkanlığı
      for (let i = 0; i < 6; i++) g.r(82 - i * 2, 11 + i, i * 4 + 1, 1, ink);
      g.r(70, 17, 25, 2, ink); [72, 77, 82, 87, 91].forEach((x) => g.r(x, 19, 2, 11, ink)); g.r(69, 30, 27, 2, ink); g.r(67, 32, 31, 2, ink);
    } else if (fx === 'MAG') { // yanardağ
      for (let i = 0; i < 16; i++) g.r(79 - Math.floor(i * 0.7), 19 + i, 7 + Math.floor(i * 0.7) * 2, 1, ink);
      g.r(79, 18, 7, 2, '#ff8a3c'); g.r(81, 20, 2, 7, '#ff8a3c'); g.r(84, 20, 1, 4, '#ff8a3c');
      [[82, 12], [78, 14], [86, 13], [80, 9], [85, 9]].forEach((q) => g.r(q[0], q[1], 2, 2, '#ff8a3c'));
    }
    return g;
  }
  function banknote(n) {
    if (n.count === 100) return bundle(n);
    if (n.cur) {
      const d = doc('doc-note fx', n.fake), c = shade(FX_NOTE[n.cur][1], -0.35), v = el('b', 'note-value', n.value);
      v.appendChild(el('span', 'note-cur', n.cur));
      d.appendChild(gridCanvas(noteGrid(n), 210, 96, 'note-art'));
      [v, el('span', 'note-bank', 'DÖVİZ BANKNOTU'), el('span', 'note-serial', n.serial)].forEach((e) => { e.style.color = c; d.appendChild(e); });
      d.append(uvLayer(n.fake, n.value + ' ' + n.cur + ' ASIL'), docBack());
      return d;
    }
    const d = doc('doc-note', n.fake), k = n.count || 1;
    d.append(pile(n.value, k, false), el('span', 'note-serial', (k > 1 ? k + ' yaprak · ' : '') + n.serial), uvLayer(n.fake, n.value + ' OBD ASIL'), docBack());
    if (k > 1) d.append(el('b', 'note-count', '×' + k));
    return d;
  }
  /* 100'lük deste. Eksik yaprak (n.short) bilerek çizilmez: onu yalnız sayma makinesi bulur. */
  function bundle(n) {
    const d = doc('doc-bundle', n.fake);
    d.append(money('bundle', n.value), el('span', 'note-serial', n.serial), uvLayer(n.fake, n.value + ' OBD ASIL'), docBack());
    return d;
  }

  function robberyNote(text) {
    const d = doc('doc-robbery', false), p = el('p', 'rob-text'), R = rngFrom(404);
    String(text).split(/\s+/).filter(Boolean).forEach((w) => {
      const s = el('span', '', w);
      s.style.transform = 'rotate(' + (R() * 8 - 4).toFixed(1) + 'deg)';
      s.style.fontSize = 17 + Math.floor(R() * 5) + 'px';
      p.append(s, ' ');
    });
    d.appendChild(p);
    d.appendChild(uvLayer(false, 'PARMAK İZİ VAR'));
    d.appendChild(docBack());
    return d;
  }

  /* ---------- damgalar ---------- */
  function stampMark(kind) {
    const ok = kind === 'onay', W = 200, H = 64;
    const d = el('div', 'stamp-mark ' + (ok ? 'onay' : 'red'));
    const c = makeCanvas(W, H, W, H), ctx = c.getContext('2d'), R = rngFrom(ok ? 11 : 23);
    ctx.fillStyle = ok ? '#6d4c93' : '#b3201a';
    [[0, 0, W, 5], [0, H - 5, W, 5], [0, 0, 5, H], [W - 5, 0, 5, H],
      [8, 8, W - 16, 2], [8, H - 10, W - 16, 2], [8, 8, 2, H - 16], [W - 10, 8, 2, H - 16]].forEach((q) => ctx.fillRect(q[0], q[1], q[2], q[3]));
    const say = (text, size, y) => { ctx.font = 'bold ' + size + 'px "Courier New", monospace'; ctx.fillText(text, W / 2, y, W - 26); };
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    if (ok) { say('MOR OBRUK', 20, 22); say('ONAYLI', 29, 44); } else say('REDDEDİLDİ', 29, H / 2 + 2);
    for (let i = 0; i < 110; i++) { const s = R() < 0.8 ? 2 : 4; ctx.clearRect(Math.floor(R() * 100) * 2, Math.floor(R() * 32) * 2, s, 2); }
    d.appendChild(c);
    d.setAttribute('role', 'img');
    d.setAttribute('aria-label', ok ? 'MOR OBRUK ONAYLI' : 'REDDEDİLDİ');
    return d;
  }
  function stampTool(kind) {
    const c = kind === 'onay' ? '#2f9a48' : '#cc332a', g = new Grid(24, 26);
    g.r(8, 1, 8, 2, '#a8683a'); g.r(6, 3, 12, 5, '#8a4f28'); g.r(8, 3, 3, 4, '#c98a55'); g.r(8, 8, 8, 2, '#6b3a1c');
    g.r(10, 10, 4, 5, '#8a4f28'); g.r(10, 10, 1, 5, '#c98a55');
    g.r(3, 15, 18, 5, '#5b5e58'); g.r(3, 15, 18, 1, '#a0a498'); g.r(3, 20, 18, 3, c); g.r(3, 22, 18, 1, shade(c, -0.4));
    g.outline('#0d0f0c');
    return gridCanvas(g, 48, 52, 'stamp-tool');
  }

  /* ---------- sahne ve süsler ---------- */
  function boothScene() {
    const g = new Grid(250, 203), R = rngFrom(404);
    g.r(0, 0, 250, 132, '#787b5a');
    for (let y = 0; y < 132; y++) g.dither(0, y, 250, 1, '#5a5542', Math.round(Math.abs(y - 40) / 10));
    for (let x = 0; x < 250; x += 25) g.r(x, 0, 1, 132, '#686a4c');
    for (let i = 0; i < 46; i++) g.r(Math.floor(R() * 250), Math.floor(R() * 130), 1 + Math.floor(R() * 3), 1, '#686a4c');
    g.r(0, 130, 250, 3, '#2b211c'); g.r(0, 133, 250, 70, '#5a5542');
    for (let x = 4; x < 250; x += 26) { g.r(x, 138, 20, 40, '#4b4636'); g.r(x, 138, 20, 1, '#787b5a'); }
    // floresan
    g.r(18, 0, 66, 4, INK); g.r(21, 4, 60, 3, '#eef6cf');
    for (let i = 0; i < 14; i++) for (let x = 16 - i * 2; x < 86 + i * 2; x += 2) if ((x + i) % 4 === 0) g.p(x, 8 + i, '#a5a67c');
    // cam kapı: müşteriler soldan gelir
    g.r(6, 44, 46, 134, INK); g.r(8, 46, 42, 132, '#4a3529'); g.r(12, 50, 34, 92, INK); g.r(13, 51, 32, 90, '#a9b89a');
    for (let y = 51; y < 141; y++) g.dither(13, y, 32, 1, '#7f9080', Math.round((y - 51) / 8));
    for (let i = 0; i < 26; i++) g.r(38 - i, 56 + i * 2, 3, 2, '#cbd6b8');
    g.r(28, 51, 2, 90, '#4a3529'); g.r(12, 150, 34, 22, '#3a281d'); g.r(43, 108, 5, 12, '#c9a040');
    // saat
    g.disc(76, 48, 13, INK); g.disc(76, 48, 11, '#e4dbbe'); [[76, 39], [76, 57], [67, 48], [85, 48]].forEach((q) => g.p(q[0], q[1], INK)); g.line(76, 48, 76, 41, INK); g.line(76, 48, 81, 51, '#a83228');
    // LED panonun askıları (pano #queue-led)
    g.r(122, 0, 3, 5, INK); g.r(228, 0, 3, 5, INK);
    // afiş
    g.r(196, 36, 44, 58, INK); g.r(198, 38, 40, 54, '#e4dbbe'); blit(g, logoGrid(), 206, 42); ptext(g, 'MOR', 210, 69, '#6d4c93'); ptext(g, 'OBRUK', 203, 80, '#1e1b18');
    // kuyruktakiler ve sıra şeridi
    [[104, 88, 0], [134, 82, 1], [164, 90, 2]].forEach((q) => {
      const c = q[2] === 1 ? '#38342a' : '#423d30', hi = shade(c, 0.12);
      g.disc(q[0], q[1], 8, c); g.r(q[0] - 3, q[1] + 8, 6, 5, c); g.r(q[0] - 11, q[1] + 11, 22, 2, c); g.r(q[0] - 13, q[1] + 13, 26, 100, c); g.r(q[0] - 13, q[1] + 14, 2, 90, hi);
      if (q[2] === 1) { g.r(q[0] - 12, q[1] - 6, 24, 2, c); g.r(q[0] - 8, q[1] - 13, 16, 8, c); }
      if (q[2] === 2) g.disc(q[0] + 5, q[1] - 8, 4, c);
    });
    [88, 148, 206].forEach((x) => { g.r(x, 136, 3, 42, '#c9a040'); g.r(x, 136, 1, 42, '#f3d77a'); g.r(x - 1, 133, 5, 3, '#c9a040'); });
    [[90, 148], [150, 206]].forEach((q) => { for (let x = q[0]; x < q[1]; x++) { const t = (x - q[0]) / (q[1] - q[0]); g.r(x, 138 + Math.sin(t * Math.PI) * 9, 1, 3, '#962020'); } });
    // bitki
    g.r(222, 152, 18, 26, '#6b3a26'); g.r(220, 150, 22, 4, '#8a4f36');
    [[210, 118], [218, 106], [230, 100], [241, 108], [247, 122], [213, 134]].forEach((q) => { g.line(230, 150, q[0], q[1], '#3f7a45', 3); g.line(230, 150, q[0], q[1], '#5c9a58'); });
    // gişe çerçevesi
    g.r(0, 0, 3, 203, INK); g.r(247, 0, 3, 203, INK); g.r(0, 0, 250, 2, INK); g.r(3, 2, 1, 201, '#b8af96');
    return gridCanvas(g, 500, 406, 'booth-bg');
  }
  /* Mor obruk: kenarı kırık, aşağı kayarak çöken halkalar */
  function logoGrid() {
    const g = new Grid(24, 24);
    const ell = (cy, rx, ry, c) => {
      for (let y = 0; y < 24; y++) for (let x = 0; x < 24; x++)
        if (((x - 11.5) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1) g.p(x, y, c);
    };
    ell(11.5, 11.5, 11.5, INK);
    ell(11.5, 10.5, 10.5, '#8c5bc2');
    ell(12.5, 8.4, 8.2, INK); ell(13, 7.6, 7.2, '#6d4c93');
    ell(14, 5.6, 5.2, INK); ell(14.5, 4.8, 4.4, '#4a3168');
    ell(15.5, 2.9, 2.6, INK);
    [[7, 2], [8, 3], [8, 4], [18, 5], [17, 6], [3, 14], [4, 14], [20, 15], [19, 16]].forEach((q) => g.p(q[0], q[1], INK)); // çatlaklar
    [[10, 1], [11, 1], [12, 1], [13, 1], [3, 7], [4, 6], [5, 5]].forEach((q) => g.p(q[0], q[1], '#c9a8ea'));
    return g;
  }
  function logo() { return gridCanvas(logoGrid(), 48, 48, 'logo'); }

  /* Cam çatlağı: her darbe kendi tohumundan çizilir, seviye artınca eskiler yerinde kalır. */
  function glassCrack(level, seed) {
    const W = 250, H = 176, g = new Grid(W, H), n = Math.max(1, Math.min(3, Math.floor(Number(level) || 1)));
    const LIGHT = '#f4faf2', MID = '#b9cbc4', DARK = '#1e1b18';
    const HITS = [[92, 86], [40, 46], [104, 134]]; // mantıksal piksel; ekranda x2
    for (let k = 0; k < n; k++) {
      const R = rngFrom(((seed | 0) + k * 7919) ^ 0x6c617373);
      const cx = HITS[k][0] + Math.round(R() * 10 - 5), cy = HITS[k][1] + Math.round(R() * 8 - 4);
      const rays = (k ? 7 : 11) + Math.floor(R() * 3), nodes = [];
      const seg = (p, q, c) => { g.line(p[0] + 1, p[1] + 1, q[0] + 1, q[1] + 1, DARK); g.line(p[0], p[1], q[0], q[1], c); };
      for (let i = 0; i < rays; i++) {
        let a = ((i + R() * 0.6) / rays) * Math.PI * 2, r = 0, p = [cx, cy];
        const max = ((i % 3 === 0 ? 75 : 30) + R() * (i % 3 === 0 ? 75 : 25)) * (k ? 0.6 : 1), path = [p];
        while (r < max) {
          const step = 7 + R() * 9;
          a += (R() - 0.5) * 0.45; r += step;
          const q = [p[0] + Math.cos(a) * step, p[1] + Math.sin(a) * step];
          seg(p, q, r < 45 ? LIGHT : MID);
          if (R() < (k ? 0.12 : 0.3)) { const b = a + (R() < 0.5 ? 0.8 : -0.8), l = 5 + R() * 13; seg(q, [q[0] + Math.cos(b) * l, q[1] + Math.sin(b) * l], MID); }
          path.push(p = q);
        }
        nodes.push(path);
      }
      [1, 2].forEach((ring) => nodes.forEach((path, i) => { // ışınları bağlayan örümcek ağı halkaları
        const next = nodes[(i + 1) % rays];
        if (path[ring] && next[ring] && R() < (ring === 1 ? 0.9 : k ? 0 : 0.55)) seg(path[ring], next[ring], ring === 1 ? LIGHT : MID);
      }));
      g.disc(cx, cy, 3, LIGHT); g.disc(cx, cy, 1, DARK);
      for (let i = 0; i < 12; i++) g.r(cx + (R() - 0.5) * 26, cy + (R() - 0.5) * 26, 1 + Math.floor(R() * 2), 1, LIGHT);
    }
    const c = makeCanvas(W * 2, H * 2, 500, 352, 'glass-crack');
    g.paint(c.getContext('2d'), 2);
    return c;
  }

  /* Banyo terliği: üstten görünüş */
  function slipper() {
    const g = new Grid(85, 45);
    const sole = (grow, c, dy) => {
      for (let x = 0; x < 85; x++) for (let y = 0; y < 45; y++) {
        const t = (x - 3) / 78; // topuk 0, burun 1
        if (t < 0 || t > 1) continue;
        const hw = (t < 0.18 ? 12 * Math.sqrt(1 - ((0.18 - t) / 0.18) ** 2) : t < 0.45 ? 12 - Math.sin(((t - 0.18) / 0.27) * Math.PI) * 1.5
          : t < 0.74 ? 12 + ((t - 0.45) / 0.29) * 5 : 17 * Math.sqrt(1 - ((t - 0.74) / 0.26) ** 2)) + grow;
        if (hw > 0 && Math.abs(y - 21 - dy) <= hw) g.p(x, y, c);
      }
    };
    sole(0, '#1b4a5c', 3); sole(0, '#2f8aa6', 0); sole(-3, '#58b4cc', 0);
    for (let x = 10; x < 76; x += 4) for (let y = 8; y < 36; y += 3) if (g.get(x, y) === '#58b4cc') g.r(x, y, 2, 1, '#2f8aa6');
    for (let x = 44; x < 66; x++) { // kayış
      const h = 19 - Math.floor(Math.abs(x - 55) / 6);
      g.r(x, 21 - h, 1, h * 2 + 1, x < 47 || x > 62 ? '#a3282a' : '#d8433c');
      if (x > 51 && x < 58) g.r(x, 21 - h, 1, h * 2 + 1, '#f1ead2');
      g.r(x, 21 + h - 3, 1, 4, '#7a1c1e');
    }
    g.r(48, 5, 3, 10, '#ff8a7c');
    g.outline(INK);
    return gridCanvas(g, 170, 90, 'slipper');
  }
  function faxHeader() {
    const g = new Grid(200, 12), R = rngFrom(77);
    for (let x = 0; x < 200; x += 8) g.r(x + 2, 1, 3, 3, '#8b8672');
    let x = 4;
    while (x < 194) { const w = 1 + Math.floor(R() * 3); g.r(x, 6, w, 5, '#2a2822'); x += w + 1 + Math.floor(R() * 2); }
    return gridCanvas(g, 400, 24, 'fax-header');
  }

  /* ---------- banka bilgisayarı ---------- */
  function pc() {
    const g = new Grid(95, 65), B = '#b8af96', BL = '#d8cfb2', BD = '#857d66', K = '#5a5542';
    g.r(10, 1, 62, 46, B); g.r(10, 1, 62, 2, BL); g.r(10, 1, 2, 46, BL); g.r(69, 3, 3, 44, BD); g.r(12, 44, 60, 3, BD);
    g.dither(12, 38, 57, 6, BD, 5);
    g.r(15, 5, 52, 35, INK); g.r(17, 7, 48, 31, '#12151b');
    // ekran: ikon şeridi, iki pencere, görev çubuğu
    g.r(17, 7, 5, 28, '#1e232c'); [9, 14, 19, 24, 29].forEach((y, i) => g.r(18, y, 3, 3, ['#e6eaf2', '#3b9eff', '#2fa84f', '#ffb000', '#8c5bc2'][i]));
    g.r(24, 10, 15, 20, '#262c38'); g.r(24, 10, 15, 3, '#525e75'); [15, 18, 21, 24, 27].forEach((y, i) => g.r(26, y, [10, 7, 11, 6, 9][i], 1, '#9aa4b8'));
    g.r(41, 9, 21, 23, '#262c38'); g.r(41, 9, 21, 3, '#8c5bc2'); g.r(43, 14, 17, 3, '#363e4f'); g.r(43, 14, 11, 3, '#2fa84f');
    g.r(43, 19, 17, 3, '#363e4f'); g.r(43, 19, 14, 3, '#ffb000'); g.r(43, 25, 8, 4, '#6d4c93'); g.r(53, 25, 7, 4, '#363e4f');
    g.r(17, 35, 48, 3, '#1e232c'); g.r(17, 35, 7, 3, '#8c5bc2'); g.r(57, 35, 8, 3, '#2fa84f');
    g.line(19, 8, 22, 8, '#e6eaf2'); g.r(62, 42, 4, 2, '#4af626'); g.r(56, 42, 3, 2, K); g.r(15, 42, 12, 2, '#6d4c93');
    // ayak ve klavye
    g.r(30, 47, 22, 4, BD); g.r(24, 50, 34, 2, B);
    g.r(4, 53, 72, 10, B); g.r(4, 53, 72, 1, BL); g.r(4, 61, 72, 2, BD);
    for (let y = 0; y < 3; y++) for (let x = 0; x < 16; x++) g.r(7 + x * 4 + (y & 1), 55 + y * 2, 3, 1, x > 13 ? '#6d4c93' : K);
    // fare ve çay
    g.r(80, 55, 8, 7, B); g.r(80, 55, 8, 1, BL); g.r(83, 55, 1, 3, K); g.line(80, 50, 84, 55, K);
    g.r(79, 34, 9, 13, '#a8492a'); g.r(79, 34, 2, 13, '#c9673f'); g.r(79, 33, 9, 2, '#e6eaf2'); g.r(77, 47, 13, 2, '#e4dbbe');
    g.outline(INK);
    return gridCanvas(g, 190, 130, 'pc-canvas');
  }

  /* ---------- 32x32 simgeler (16x16 mantıksal) ---------- */
  const IC = { w: '#e6eaf2', d: '#9aa4b8', k: '#2a3140', p: '#8c5bc2', pl: '#c9a8ea', g: '#3fbf63', y: '#ffb000', r: '#e04848', b: '#3b9eff', c: '#45dccb' };
  const ICONS = {
    doc_scanner(g) { g.r(3, 1, 8, 11, IC.w); g.r(5, 3, 8, 11, IC.w); g.r(4, 3, 1, 9, IC.d); [5, 7, 9].forEach((y) => g.r(7, y, 5, 1, IC.d)); g.r(1, 11, 14, 2, IC.b); g.r(7, 11, 2, 2, IC.w); },
    customer_crm(g) { g.r(1, 2, 14, 12, IC.w); g.r(1, 2, 14, 2, IC.p); g.r(3, 6, 4, 3, IC.b); g.r(2, 10, 6, 2, IC.b); g.r(9, 6, 5, 1, IC.k); g.r(9, 8, 4, 1, IC.d); g.r(9, 10, 5, 1, IC.d); },
    ledger_audit(g) { g.r(2, 1, 12, 14, IC.w); g.r(2, 1, 2, 14, IC.y); [3, 6, 9, 12].forEach((y, i) => { g.r(5, y, 4, 1, IC.d); g.r(10, y, 3, 1, i % 2 ? IC.r : IC.g); }); },
    obruk_mail(g) { g.r(1, 3, 14, 10, IC.w); for (let i = 0; i < 6; i++) { g.r(1 + i, 3 + i, 2, 1, IC.p); g.r(13 - i, 3 + i, 2, 1, IC.p); } g.r(1, 12, 14, 1, IC.d); },
    vault_accounting(g) { g.r(1, 1, 14, 13, IC.d); g.r(3, 3, 10, 9, IC.k); g.disc(8, 7, 3, IC.y); g.r(7, 6, 2, 2, IC.k); g.r(12, 5, 2, 4, IC.w); g.r(2, 14, 3, 1, IC.d); g.r(11, 14, 3, 1, IC.d); },
    obruk_notes(g) { g.r(2, 2, 12, 12, '#ffe27a'); g.r(2, 2, 12, 2, IC.y); g.r(4, 6, 8, 1, IC.k); g.r(4, 8, 6, 1, IC.k); g.r(4, 10, 7, 1, IC.k); g.r(11, 11, 3, 3, IC.y); },
    credit_engine(g) { g.r(1, 14, 14, 1, IC.w); g.r(2, 10, 3, 4, IC.g); g.r(6, 7, 3, 7, IC.y); g.r(10, 3, 3, 11, IC.r); g.line(1, 7, 6, 3, IC.w); g.line(6, 3, 8, 4, IC.w); g.line(8, 4, 11, 0, IC.w); },
    faction_net(g) { g.line(8, 3, 3, 12, IC.d); g.line(8, 3, 13, 12, IC.d); g.line(3, 12, 13, 12, IC.d); g.disc(8, 3, 2, IC.p); g.disc(3, 12, 2, '#ff9d42'); g.disc(13, 12, 2, IC.c); },
    fx_market(g) { g.r(1, 1, 1, 14, IC.d); g.r(1, 14, 14, 1, IC.d); g.line(3, 11, 6, 7, IC.g, 2); g.line(6, 7, 9, 9, IC.g, 2); g.line(9, 9, 13, 3, IC.g, 2); g.r(10, 2, 5, 2, IC.g); g.r(13, 2, 2, 5, IC.g); },
    compliance_db(g) { g.r(7, 2, 2, 12, IC.y); g.r(2, 3, 12, 1, IC.y); g.r(4, 14, 8, 1, IC.y); [[3], [12]].forEach((q) => { g.p(q[0], 5, IC.d); g.line(q[0], 5, q[0] - 2, 9, IC.d); g.line(q[0], 5, q[0] + 2, 9, IC.d); g.r(q[0] - 2, 9, 5, 2, IC.w); }); },
    invest_desk(g) { g.r(1, 14, 14, 1, IC.d); [[2, 8, 5, IC.g], [5, 5, 6, IC.r], [8, 6, 6, IC.g], [11, 2, 7, IC.g]].forEach((q) => { g.r(q[0] + 1, q[1] - 1, 1, q[2] + 3, IC.w); g.r(q[0], q[1], 3, q[2], q[3]); }); },
    obruk_news(g) { g.r(1, 2, 13, 12, IC.w); g.r(13, 4, 2, 10, IC.d); g.r(2, 3, 11, 2, IC.k); g.r(2, 6, 5, 5, IC.r); g.r(3, 7, 3, 2, '#ffb3ad'); [6, 8, 10].forEach((y) => g.r(8, y, 5, 1, IC.d)); g.r(2, 12, 11, 1, IC.d); },
    insurance_hub(g) { for (let i = 0; i < 7; i++) g.r(8 - i, 2 + i, i * 2 + 1, 1, i % 2 ? IC.p : IC.pl); g.r(8, 1, 1, 13, IC.w); g.r(5, 13, 1, 2, IC.w); g.r(5, 14, 4, 1, IC.w); },
    tax_portal(g) { g.r(3, 1, 10, 13, IC.w); for (let x = 3; x < 13; x += 2) g.r(x, 14, 1, 1, IC.w); [3, 5, 7].forEach((y) => g.r(5, y, 6, 1, IC.d)); g.r(5, 9, 6, 1, IC.r); [4, 6, 7, 9, 11].forEach((x) => g.r(x, 11, 1, 2, IC.k)); },
    safe_vault_os(g) { g.r(1, 1, 14, 14, IC.d); for (let y = 0; y < 3; y++) for (let x = 0; x < 3; x++) { const c = [IC.g, IC.g, IC.y, IC.k, IC.g, IC.r, IC.y, IC.g, IC.k][y * 3 + x]; g.r(2 + x * 4 + (x > 0 ? 0 : 0), 2 + y * 4, 3, 3, c); g.p(4 + x * 4, 3 + y * 4, IC.w); } },
    life_market(g) { for (let i = 0; i < 6; i++) g.r(8 - i - 1, 1 + i, 2 + i * 2, 1, IC.r); g.r(3, 7, 10, 7, IC.w); g.r(4, 8, 3, 3, IC.y); g.r(9, 9, 3, 5, IC.p); g.r(0, 14, 16, 1, IC.g); g.r(14, 8, 1, 6, '#8a5a34'); g.r(13, 6, 3, 3, IC.g); },
    branch_tree(g) { g.r(7, 6, 2, 9, '#8a5a34'); g.r(4, 14, 8, 1, IC.d); [[8, 4, 3, IC.g], [3, 7, 2, IC.y], [13, 7, 2, IC.p], [5, 2, 1, IC.c], [12, 2, 1, IC.r]].forEach((q) => g.disc(q[0], q[1], q[2], q[3])); g.line(8, 9, 4, 8, '#8a5a34'); g.line(8, 9, 12, 8, '#8a5a34'); },
    bank_contracts(g) { g.r(2, 1, 10, 13, IC.w); [3, 5, 7].forEach((y) => g.r(4, y, 6, 1, IC.d)); g.line(4, 11, 8, 10, IC.b); g.disc(11, 11, 3, IC.r); g.r(10, 10, 2, 2, '#ffb3ad'); g.r(10, 14, 1, 2, IC.r); g.r(13, 14, 1, 2, IC.r); },
    boardroom_app(g) { g.r(2, 8, 12, 3, '#8a5a34'); g.r(2, 8, 12, 1, '#c08a58'); g.r(4, 11, 2, 4, '#5b3a22'); g.r(10, 11, 2, 4, '#5b3a22'); [[4, IC.p], [8, IC.y], [12, IC.c]].forEach((q) => { g.disc(q[0], 3, 1, '#f2cfae'); g.r(q[0] - 1, 5, 3, 3, q[1]); }); },
    career_hub(g) { g.r(4, 1, 8, 7, IC.y); g.r(2, 2, 2, 4, IC.y); g.r(12, 2, 2, 4, IC.y); g.r(5, 2, 1, 4, '#ffe9a8'); g.r(6, 8, 4, 2, IC.y); g.r(7, 10, 2, 2, IC.y); g.r(4, 12, 8, 2, IC.p); g.r(4, 14, 8, 1, IC.k); },
    os(g) { g.r(1, 1, 14, 11, IC.d); g.r(2, 2, 12, 9, IC.k); g.disc(8, 6, 3, IC.p); g.r(7, 6, 3, 2, IC.k); g.r(6, 3, 3, 1, IC.pl); g.r(6, 12, 4, 2, IC.d); g.r(4, 14, 8, 1, IC.w); },
    rules(g) { g.r(1, 3, 7, 10, IC.w); g.r(8, 3, 7, 10, '#c9cfdb'); g.r(7, 3, 2, 11, IC.p); [5, 7, 9].forEach((y) => { g.r(2, y, 4, 1, IC.d); g.r(10, y, 4, 1, '#6f7a90'); }); g.r(11, 2, 2, 5, IC.r); },
    uv(g) { g.r(1, 6, 7, 4, IC.d); g.r(1, 6, 7, 1, IC.w); g.r(8, 4, 2, 8, IC.w); g.r(3, 5, 2, 1, IC.r); g.r(11, 5, 1, 6, '#7c6bff'); g.r(12, 4, 1, 8, '#7c6bff'); g.r(13, 3, 2, 10, '#7c6bff'); g.r(12, 7, 3, 2, IC.c); },
    calc(g) { g.r(3, 1, 10, 14, IC.d); g.r(4, 2, 8, 3, '#bfe8b0'); g.r(9, 3, 2, 1, IC.k); for (let y = 0; y < 4; y++) for (let x = 0; x < 3; x++) g.r(4 + x * 3, 6 + y * 2, 2, 1, x === 2 ? IC.y : IC.k); },
    tidy(g) { g.r(2, 9, 12, 5, IC.y); g.r(2, 9, 12, 1, '#ffe27a'); g.r(4, 6, 8, 3, IC.w); g.r(5, 3, 7, 3, IC.d); g.r(6, 11, 4, 1, IC.k); g.r(3, 1, 2, 5, IC.g); g.r(2, 4, 4, 1, IC.g); g.r(3, 5, 2, 2, IC.g); },
    security(g) { g.r(4, 5, 8, 7, IC.r); g.r(5, 3, 6, 2, IC.r); g.r(5, 5, 2, 5, '#ff9a8f'); g.r(2, 12, 12, 2, IC.w); g.r(7, 0, 2, 2, IC.y); g.r(1, 3, 2, 2, IC.y); g.r(13, 3, 2, 2, IC.y); g.r(0, 7, 2, 1, IC.y); g.r(14, 7, 2, 1, IC.y); },
    lock(g) { g.r(5, 1, 6, 2, IC.w); g.r(4, 2, 2, 5, IC.w); g.r(10, 2, 2, 5, IC.w); g.r(3, 7, 10, 7, IC.y); g.r(3, 13, 10, 1, '#b97a00'); g.r(7, 9, 2, 3, IC.k); }
  };
  function icon(name) {
    const g = new Grid(16, 16);
    (ICONS[name] || ICONS.os)(g);
    return gridCanvas(g, 32, 32, 'icon');
  }

  /* ================= FAZ 2.8: diegetik gişe ================= */
  function blit(g, src, ox, oy) {
    for (let y = 0; y < src.h; y++) for (let x = 0; x < src.w; x++) { const c = src.get(x, y); if (c) g.p(ox + x, oy + y, c); }
  }
  function planks(g, x, y, w, h, base, R, step) {
    g.r(x, y, w, h, base);
    for (let py = y; py < y + h; py += step) {
      g.r(x, py, w, 1, shade(base, -0.42)); g.r(x, py + 1, w, 1, shade(base, 0.07));
      for (let i = 0; i < w / 9; i++) {
        const l = 6 + Math.floor(R() * 34), gx = x + Math.floor(R() * w), gy = py + 3 + Math.floor(R() * Math.max(1, step - 4));
        if (gy < y + h) g.r(gx, gy, Math.min(l, x + w - gx), 1, shade(base, R() < 0.6 ? -0.16 : 0.06));
      }
      const jx = x + Math.floor(R() * w);
      g.r(jx, py, 1, Math.min(step, y + h - py), shade(base, -0.42));
    }
  }

  function queueLed(no) {
    const g = new Grid(140, 20), n = no === null || no === undefined ? '---' : String(Math.abs(no)).padStart(3, '0');
    g.r(0, 0, 140, 20, INK); g.r(1, 1, 138, 18, '#4a463c'); g.r(1, 1, 138, 1, '#8a8470'); g.r(3, 3, 134, 14, '#1c0705');
    for (let y = 4; y < 17; y += 2) for (let x = 4; x < 137; x += 2) g.p(x, y, '#2c0d09');
    ptext(g, 'GİŞE 404 - SIRA:', 11, 6, '#e0482c'); ptext(g, n, 113, 6, '#ffb000');
    const c = gridCanvas(g, 280, 40, 'queue-led');
    c.setAttribute('role', 'img'); c.setAttribute('aria-label', 'GİŞE 404 — SIRA: ' + n);
    return c;
  }
  /* ================= v0.40: ev merdiveni ve ofis lüksleri ================= */
  function home(level) {
    const g = new Grid(44, 32), W = '#f3d77a', sky = ['#38342a', '#4b5a6b', '#5b7d95', '#7fb0c4', '#8c5bc2', '#45a0c0'][level], land = level === 5 ? '#2f6f9c' : '#5c7a48';
    g.r(0, 0, 44, 32, sky); g.r(0, 24, 44, 8, level ? land : '#5a5542');
    const win = (x, y, w, h) => { g.r(x, y, w, h, W); g.r(x, y, w, 1, INK); };
    if (level === 0) { g.r(4, 2, 36, 18, '#6b4a3a'); g.r(4, 19, 36, 2, INK); win(14, 21, 16, 6); [17, 21, 25].forEach((x) => g.r(x, 21, 1, 6, INK)); g.r(7, 12, 6, 8, '#3a281d'); win(20, 6, 7, 6); win(30, 6, 7, 6); }
    if (level === 1) { g.r(12, 3, 20, 24, '#c0a888'); g.r(12, 3, 20, 2, INK); [7, 14].forEach((y) => { win(15, y, 5, 4); win(24, y, 5, 4); }); g.r(19, 20, 6, 7, '#3a281d'); }
    if (level === 2) { [[3, 6], [17, 2], [31, 6]].forEach((q) => { g.r(q[0], q[1], 11, 25 - q[1], '#d8d2c0'); g.r(q[0], q[1], 11, 2, '#6d4c93'); for (let y = q[1] + 4; y < 22; y += 5) { win(q[0] + 2, y, 3, 3); win(q[0] + 6, y, 3, 3); } }); g.r(0, 25, 44, 2, INK); g.r(19, 21, 7, 5, '#c33a30'); }
    if (level >= 3 && level < 5) {
      const big = level === 4;
      for (let i = 0; i < 8; i++) g.r((big ? 6 : 10) + 7 - i, 4 + i, (big ? 18 : 10) + i * 2, 1, '#a8492a');
      g.r(big ? 1 : 5, 12, big ? 28 : 20, 14, '#f1ead2'); win(big ? 4 : 8, 15, 5, 4); win(big ? 20 : 18, 15, 5, 4); g.r(big ? 12 : 13, 18, 5, 8, '#6b3a26');
      if (big) { g.r(30, 22, 14, 10, '#2f6f9c'); g.r(32, 25, 6, 1, '#8cc6ff'); g.r(33, 20, 9, 2, '#e6eaf2'); g.r(37, 13, 1, 7, INK); g.r(38, 14, 4, 5, '#f1ead2'); }
      else { for (let x = 27; x < 44; x += 3) g.r(x, 21, 2, 6, '#e6eaf2'); g.r(26, 23, 18, 1, '#e6eaf2'); g.disc(37, 15, 4, '#3f7a45'); g.r(36, 18, 2, 5, '#6b3a26'); }
    }
    if (level === 5) { for (let i = 0; i < 6; i++) g.r(8 - i, 20 + i, 28 + i * 2, 1, '#d9c07a'); g.disc(28, 23, 2, '#1e1b18'); g.r(26, 22, 5, 1, '#8c5bc2'); g.r(14, 11, 2, 11, '#6b3a26'); [[9, 9], [12, 7], [17, 8], [20, 10]].forEach((q) => g.line(15, 11, q[0], q[1], '#3f7a45', 2)); g.r(20, 15, 8, 6, '#f1ead2'); g.r(19, 13, 10, 2, '#a8492a'); win(23, 17, 3, 3); }
    g.r(0, 0, 44, 1, INK); g.r(0, 31, 44, 1, INK); g.r(0, 0, 1, 32, INK); g.r(43, 0, 1, 32, INK);
    return gridCanvas(g, 88, 64, 'home-art');
  }
  function neonSign() {
    const g = new Grid(98, 21);
    g.r(1, 1, 96, 19, '#1a1424'); g.r(3, 3, 92, 1, '#8c5bc2'); g.r(3, 17, 92, 1, '#8c5bc2'); g.r(3, 3, 1, 15, '#8c5bc2'); g.r(94, 3, 1, 15, '#8c5bc2');
    ptext(g, 'ŞUBE #404', 10, 8, '#e8ccff', 1);
    g.outline(INK);
    return gridCanvas(g, 196, 42, 'neon-art');
  }
  function chair() {
    const g = new Grid(44, 42), D = '#4a2417', M = '#6b3422', H = '#93503a';
    g.r(8, 2, 28, 26, M); g.r(10, 1, 24, 2, H); g.r(8, 2, 2, 26, H); g.r(34, 3, 2, 25, D);
    [[15, 8], [22, 8], [29, 8], [15, 15], [22, 15], [29, 15], [15, 22], [22, 22], [29, 22]].forEach((q) => { g.p(q[0], q[1], '#d8a23a'); g.p(q[0] + 1, q[1] + 1, D); });
    g.r(2, 18, 7, 4, H); g.r(35, 18, 7, 4, H); g.r(4, 22, 3, 10, D); g.r(37, 22, 3, 10, D); g.r(5, 28, 34, 6, M); g.r(5, 28, 34, 1, H); g.r(20, 34, 4, 5, '#8f96a3'); g.r(12, 39, 20, 2, '#33363c');
    g.outline(INK);
    return gridCanvas(g, 88, 84, 'item-art');
  }
  function espresso() {
    const g = new Grid(46, 42);
    g.r(4, 4, 38, 10, '#c33a30'); g.r(4, 4, 38, 1, '#ff9a8f'); g.r(6, 14, 10, 20, '#8f96a3'); g.r(6, 14, 2, 20, '#d8dbd0'); g.r(16, 14, 24, 14, '#33363c'); g.r(4, 34, 38, 5, '#8f96a3'); g.r(4, 34, 38, 1, '#e6eaf2');
    g.r(22, 14, 10, 4, '#d8dbd0'); g.r(18, 16, 5, 2, '#3a281d'); g.r(25, 18, 1, 6, '#5b3a22'); g.r(29, 18, 1, 6, '#5b3a22'); g.r(23, 27, 9, 7, '#f1ead2'); g.r(32, 28, 2, 4, '#f1ead2'); g.r(24, 28, 7, 1, '#5b3a22');
    g.disc(11, 9, 2, '#e4dbbe'); g.p(11, 8, INK); g.r(18, 7, 14, 3, '#2fa84f'); g.r(23, 7, 5, 3, '#f1ead2'); g.r(28, 7, 4, 3, '#c33a30');
    [[25, 1], [29, 0], [27, 2]].forEach((q) => g.p(q[0], q[1], '#e6eaf2'));
    g.outline(INK);
    return gridCanvas(g, 92, 84, 'item-art');
  }
  function bell() {
    const g = new Grid(32, 23);
    for (let i = 0; i < 12; i++) { const hw = Math.round(12 * Math.sqrt(1 - ((11 - i) / 12) ** 2)) + 1; g.r(16 - hw, 5 + i, hw * 2, 1, '#c9a040'); g.r(16 + hw - 3, 5 + i, 3, 1, '#7e5c1c'); }
    g.r(10, 7, 3, 2, '#fff0b0'); g.r(8, 9, 2, 5, '#f3d77a'); g.dither(17, 6, 8, 11, '#a37c2a', 7);
    g.r(14, 1, 4, 3, '#d8d2c0'); g.r(15, 4, 2, 1, '#6a6656');
    g.r(3, 17, 26, 2, '#8a8d86'); g.r(3, 17, 26, 1, '#d8dbd0'); g.r(1, 19, 30, 3, '#3b3d3a'); g.r(1, 19, 30, 1, '#5e615b');
    g.outline(INK);
    return gridCanvas(g, 64, 46, 'bell-art');
  }

  const DESK = {
    folder() {
      const g = new Grid(52, 38);
      g.r(6, 5, 42, 29, '#8a6a34'); g.r(8, 3, 38, 28, '#f1ead2'); g.r(10, 2, 37, 28, '#d8cfb2'); g.r(9, 4, 37, 27, '#efe7cc');
      g.r(3, 5, 16, 5, '#cda258'); g.r(3, 8, 43, 27, '#cda258'); g.r(3, 8, 43, 1, '#e8c884'); g.r(3, 5, 16, 1, '#e8c884'); g.r(3, 34, 43, 1, '#7c5a26'); g.r(44, 9, 2, 25, '#a67f3c');
      g.dither(5, 26, 38, 8, '#b48a44', 5);
      g.r(10, 13, 29, 13, '#efe7cc'); g.r(10, 13, 29, 1, '#a08a58'); ptext(g, 'GNLG', 13, 16, '#962020'); g.r(35, 1, 3, 9, '#c33a30'); g.r(18, 29, 14, 1, '#7c5a26');
      return [g, 104, 76];
    },
    torch() {
      const g = new Grid(56, 24);
      g.r(3, 7, 33, 11, '#33363c'); g.r(3, 7, 33, 2, '#737983'); g.r(3, 16, 33, 2, '#1d1f24'); g.r(2, 8, 2, 9, '#565b66');
      for (let x = 7; x < 26; x += 3) g.r(x, 9, 1, 7, '#1d1f24');
      g.r(28, 5, 5, 3, '#6d4c93'); g.r(28, 5, 5, 1, '#c9a8ea');
      for (let i = 0; i < 6; i++) g.r(36 + i, 7 - i, 1, 11 + i * 2, i < 3 ? '#4a4e57' : '#5c626d');
      g.r(42, 2, 6, 21, '#4a4e57'); g.r(42, 2, 6, 3, '#8f96a3'); g.r(48, 3, 3, 19, '#7c6bff'); g.r(48, 5, 1, 12, '#cfc7ff');
      return [g, 112, 48];
    },
    calc() {
      const g = new Grid(30, 38);
      g.r(2, 2, 25, 33, '#6b6f68'); g.r(2, 2, 25, 1, '#aeb3a8'); g.r(2, 2, 1, 33, '#aeb3a8'); g.r(2, 34, 25, 2, '#33352f'); g.r(26, 3, 1, 32, '#4a4d47');
      g.r(5, 5, 19, 8, '#26281f'); g.r(6, 6, 17, 6, '#b9c9a2'); g.r(17, 7, 1, 4, '#26281f'); g.r(19, 7, 3, 1, '#26281f'); g.r(19, 10, 3, 1, '#26281f'); g.r(19, 7, 1, 4, '#26281f'); g.r(21, 7, 1, 4, '#26281f');
      for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { const c = x === 3 ? (y === 3 ? '#2f9a48' : '#d8a23a') : y === 0 && x === 0 ? '#c33a30' : '#e4dbbe'; g.r(5 + x * 5, 16 + y * 4, 4, 3, c); g.r(5 + x * 5, 18 + y * 4, 4, 1, shade(c, -0.35)); }
      return [g, 60, 76];
    },
    calendar() {
      const g = new Grid(36, 38);
      g.r(3, 33, 30, 3, '#5b3a22'); g.r(2, 35, 32, 2, '#3a2415'); g.r(4, 5, 28, 29, '#b8af96'); g.r(4, 5, 27, 28, '#f1ead2'); g.r(4, 5, 28, 8, '#962020'); g.r(4, 5, 28, 1, '#d8605a');
      [9, 17, 25].forEach((x) => { g.r(x, 2, 2, 6, '#8f96a3'); g.r(x, 2, 1, 6, '#e6eaf2'); });
      g.p(30, 32, '#b8af96'); g.p(29, 32, '#b8af96'); g.p(30, 31, '#b8af96');
      return [g, 72, 76];
    },
    panic() {
      const g = new Grid(42, 32);
      g.r(2, 14, 37, 15, '#5b5e58'); g.r(2, 14, 37, 1, '#a0a498'); g.r(2, 28, 37, 2, '#2b2d29');
      for (let x = 2; x < 39; x++) for (let y = 24; y < 28; y++) g.p(x, y, (x + y) % 8 < 4 ? '#d8a23a' : INK);
      [[4, 16], [36, 16]].forEach((q) => g.r(q[0], q[1], 2, 2, '#26281f'));
      g.r(10, 17, 21, 4, '#26281f'); g.r(12, 9, 17, 10, '#7c1a16'); g.r(13, 6, 15, 4, '#a8281f'); g.r(12, 8, 17, 4, '#a8281f'); g.r(14, 7, 6, 2, '#d8605a'); g.r(12, 17, 17, 2, '#4a0f0d');
      return [g, 84, 64];
    }
  };
  function deskItem(name) {
    const q = (DESK[name] || DESK.folder)();
    q[0].outline(INK);
    return gridCanvas(q[0], q[1], q[2], 'item-art');
  }

  function ticket(no, label) {
    const d = doc('doc-ticket', false), n = no === null || no === undefined ? '---' : String(Math.abs(no)).padStart(3, '0');
    d.append(el('small', '', 'SIRA FİŞİ'), el('b', '', '#' + n), el('span', label ? 'tk-label' : '', label || 'GİŞE 404'), uvLayer(false, 'ASIL'), docBack());
    return d;
  }

  function bagGrid() {
    const g = new Grid(100, 76), R = rngFrom(31), C = '#b79a62';
    for (let y = 14; y < 74; y++) {
      const t = (y - 14) / 60, hw = Math.round(30 + Math.sin(Math.min(1, t * 1.25) * Math.PI / 2) * 17 - (y > 69 ? (y - 69) * 2 : 0));
      g.r(50 - hw, y, hw * 2, 1, C); g.r(50 - hw, y, 3, 1, shade(C, 0.3)); g.r(50 + hw - 7, y, 7, 1, shade(C, -0.32)); g.dither(50 + hw - 15, y, 8, 1, shade(C, -0.32), 8);
    }
    g.r(20, 13, 60, 5, '#d2b67c'); g.r(20, 17, 60, 1, '#7c6234');
    for (let i = 0; i < 26; i++) g.r(12 + Math.floor(R() * 70), 24 + Math.floor(R() * 44), 1, 3 + Math.floor(R() * 5), shade(C, -0.13));
    g.disc(50, 31, 9, '#6d4c93'); g.disc(50, 32, 6, C); g.disc(50, 33, 4, '#6d4c93'); g.disc(50, 34, 2, C);
    g.outline(INK);
    return g;
  }
  /* Kahverengi kâğıt poşet: içindekiler ağzından görünür, doldukça şişer (lv0-lv4) */
  function paperBag(items) {
    const list = items || [], packs = list.filter((i) => i.n >= 100).length, loose = list.length - packs;
    const d = el('div', 'paper-bag lv' + Math.min(4, packs + (loose ? 1 : 0))), body = el('div', 'bag-body');
    list.slice(-4).forEach((i, k) => {
      const m = money(i.n >= 100 ? 'bundle' : 'note', i.d);
      m.classList.add('peek');
      m.style.left = 34 + k * 22 + 'px';
      m.style.transform = 'rotate(' + [-72, -98, -80, -104][k] + 'deg)';
      d.append(m);
    });
    body.append(gridCanvas(bagGrid(), 200, 152));
    d.append(body);
    return d;
  }
  function cashBag(total, items) {
    const d = doc('doc-bag', false);
    d.append(paperBag(items), el('b', 'bag-tag', obd(total)), uvLayer(false, 'SAYILDI'), docBack());
    return d;
  }
  function tapeRoll() {
    const g = new Grid(62, 36);
    g.r(6, 27, 50, 6, '#5b6066'); g.r(6, 27, 50, 1, '#a9afb5'); g.r(9, 14, 4, 14, '#6f757c'); g.r(49, 14, 4, 14, '#6f757c');
    g.disc(31, 16, 14, '#b0925a'); g.disc(31, 16, 12, '#efdcb0'); g.disc(31, 16, 9, '#d9c08c'); g.disc(31, 16, 5, '#8f7340'); g.disc(31, 16, 3, '#33261f');
    g.r(31, 3, 27, 8, '#efdcb0'); g.r(31, 3, 27, 1, '#fff3d2'); g.r(31, 4, 27, 1, '#6d4c93'); g.r(31, 9, 27, 1, '#6d4c93');
    g.outline(INK);
    return gridCanvas(g, 124, 72, 'tape-art');
  }

  /* Burhi cama yapışınca: göz parıltıları ve avuç izleri. #booth ya da #glass içine eklenir. */
  function goblinFx() {
    const d = el('div', 'goblin-fx');
    d.setAttribute('aria-hidden', 'true');
    const palm = (flip) => {
      const g = new Grid(30, 36), c = 'rgba(240,214,190,.62)', e = 'rgba(255,248,236,.8)', X = (x, w) => flip ? 30 - x - w : x;
      [[5, 6, 12], [11, 2, 16], [17, 3, 15], [23, 8, 10]].forEach((q) => { g.r(X(q[0], 4), q[1], 4, q[2], c); g.r(X(q[0], 4), q[1], 4, 2, e); });
      g.r(X(5, 22), 17, 22, 13, c); g.r(X(8, 16), 30, 16, 3, c); g.r(X(1, 5), 20, 5, 4, c); g.r(X(8, 14), 21, 14, 2, e);
      return gridCanvas(g, 90, 108, 'goblin-palm ' + (flip ? 'right' : 'left'));
    };
    const spark = () => {
      const g = new Grid(11, 11);
      g.r(5, 0, 1, 11, '#ffe27a'); g.r(0, 5, 11, 1, '#ffe27a'); g.r(4, 3, 3, 5, '#ffe27a'); g.r(3, 4, 5, 3, '#ffe27a'); g.r(5, 3, 1, 5, '#ffffff'); g.r(3, 5, 5, 1, '#ffffff');
      return gridCanvas(g, 22, 22);
    };
    const eyes = el('div', 'goblin-eyes');
    eyes.append(spark(), spark());
    d.append(palm(false), palm(true), eyes);
    return d;
  }

  /* ================= FAZ 2.8: kasa odası ================= */
  /* 420x216; ekran boşluğu CSS'te .vt-screen ile örtüşür (x 40-380, y 60-116), çıkış ağzı y 150-190. */
  function counterMachine(pro) {
    const g = new Grid(210, 108), B = pro ? '#41454f' : '#b8af8c', L = shade(B, 0.3), D = shade(B, -0.32), R = rngFrom(12);
    // üst hazne
    g.r(52, 3, 106, 22, D); g.r(56, 5, 98, 20, shade(B, -0.55)); g.r(52, 3, 106, 1, L); g.r(48, 8, 4, 17, D); g.r(158, 8, 4, 17, D);
    g.r(60, 20, 98, 4, INK); g.r(62, 21, 94, 1, '#5b5e58');      // boş hazne ağzı
    // gövde
    g.r(6, 24, 198, 74, B); g.r(6, 24, 198, 2, L); g.r(6, 24, 2, 74, L); g.r(200, 26, 4, 72, D); g.r(6, 95, 198, 3, D);
    g.dither(8, 84, 192, 11, D, 5);
    g.r(16, 27, 178, 34, INK); g.r(18, 29, 174, 30, '#0b140c');
    // çıkış ağzı ve silindirler
    g.r(46, 70, 118, 27, INK); g.r(48, 72, 114, 23, '#26241f'); g.r(48, 72, 114, 3, '#5b5e58'); for (let x = 50; x < 160; x += 6) g.r(x, 72, 3, 3, '#a0a498');
    g.r(48, 93, 114, 2, '#5b5e58');
    // düğmeler, kulplar, ayaklar
    [['#2f9a48', 68], ['#d8a23a', 77], ['#c33a30', 86]].forEach((q) => { g.r(18, q[1], 14, 6, q[0]); g.r(18, q[1], 14, 1, shade(q[0], 0.4)); g.r(18, q[1] + 5, 14, 1, shade(q[0], -0.4)); });
    if (!pro) { g.disc(182, 79, 9, D); g.disc(182, 79, 7, shade(B, -0.15)); g.r(181, 73, 3, 7, INK); }
    g.r(16, 98, 22, 6, INK); g.r(172, 98, 22, 6, INK);
    if (pro) {
      g.r(6, 63, 198, 2, '#8c5bc2'); g.r(172, 91, 22, 2, '#00e5ff'); ptext(g, 'PRO', 174, 76, '#c9a8ea');
    } else { // bantla tutturulmuş, paslı emektar
      for (let i = 0; i < 34; i++) g.r(R() < 0.5 ? 8 + Math.floor(R() * 34) : 167 + Math.floor(R() * 30), 84 + Math.floor(R() * 11), 1 + Math.floor(R() * 3), 1, '#8a4f28');
      for (let i = 0; i < 9; i++) g.line(150 + i, 22, 166 + i, 32, '#d8cfa8'); g.r(168, 66, 6, 3, '#6d4c93'); g.r(9, 40, 4, 10, '#8a4f28');
    }
    g.outline(INK);
    return gridCanvas(g, 420, 216, 'machine-art');
  }
  function vaultScene() {
    const g = new Grid(640, 360), R = rngFrom(4040), ST = '#4d5350';
    // sol: çelik dolap (0-212)
    g.r(0, 0, 214, 360, ST);
    for (let y = 0; y < 360; y += 3) if (R() < 0.5) g.r(Math.floor(R() * 170), y, 8 + Math.floor(R() * 34), 1, shade(ST, R() < 0.5 ? -0.1 : 0.06));
    g.r(0, 18, 214, 4, '#7d837d'); g.r(0, 22, 214, 1, INK); g.r(206, 18, 8, 330, '#7d837d'); g.r(206, 18, 1, 330, INK); g.r(213, 0, 1, 360, INK);
    for (let y = 30; y < 346; y += 18) { g.r(209, y, 2, 2, '#26281f'); g.p(209, y, '#d8dbd0'); }
    // sağ: badanalı duvar ve sıcak lamba
    g.r(214, 0, 426, 134, '#6b6447');
    for (let y = 18; y < 134; y++) for (let x = 214; x < 640; x++) {
      const dd = Math.hypot((x - 430) / 2, y - 14), q = BAYER[(y & 3) * 4 + (x & 3)];
      if (dd < 95 && q < (95 - dd) / 6) g.p(x, y, '#8f8258'); else if (dd > 80 && q < (dd - 80) / 8) g.p(x, y, '#4a4430');
    }
    g.r(214, 100, 426, 2, '#3a3426'); g.r(214, 102, 426, 32, '#51492f');
    for (let x = 220; x < 640; x += 30) g.r(x, 104, 1, 30, '#3a3426');
    // duvarı kesen boru
    g.r(216, 0, 3, 118, '#7a4a30'); g.r(216, 0, 1, 118, '#b0744e');
    // sağ: ahşap tezgâh
    planks(g, 214, 126, 426, 234, '#5f4231', R, 26);
    g.r(214, 124, 426, 3, '#a07850'); g.r(214, 127, 426, 2, '#33261f');
    for (let i = 0; i < 7; i++) { const x = 224 + Math.floor(R() * 396), y = 150 + Math.floor(R() * 190); g.line(x, y, x + 6 + R() * 12, y + R() * 4 - 2, '#4a3324'); }
    g.r(0, 0, 640, 18, '#1a1713');
    return gridCanvas(g, 1280, 720, 'vault-bg');
  }

  /* ---------- CSS dokuları: mantıksal çözünürlükte PNG, --tx-* değişkenleri ---------- */
  function deskTexture() {
    const g = new Grid(390, 284), R = rngFrom(77);
    planks(g, 0, 0, 390, 284, '#4a3427', R, 31);
    // deri sümen
    g.r(29, 20, 330, 247, '#241a14'); g.r(26, 16, 330, 247, INK); g.r(27, 17, 328, 245, '#3c4632'); g.r(27, 17, 328, 1, '#5f6b4c'); g.r(27, 17, 1, 245, '#5f6b4c');
    for (let i = 0; i < 900; i++) g.p(29 + Math.floor(R() * 324), 19 + Math.floor(R() * 241), R() < 0.5 ? '#364029' : '#434e38');
    for (let x = 33; x < 350; x += 5) { g.r(x, 22, 3, 1, '#59654a'); g.r(x, 257, 3, 1, '#59654a'); }
    for (let y = 25; y < 255; y += 5) { g.r(32, y, 1, 3, '#59654a'); g.r(350, y, 1, 3, '#59654a'); }
    for (let i = 0; i < 24; i++) { // pirinç köşeler
      const c = i > 21 ? '#6b4d18' : '#a8823a';
      g.r(26, 16 + i, 24 - i, 1, c); g.r(356 - 24 + i, 16 + i, 24 - i, 1, c); g.r(26, 262 - i, 24 - i, 1, c); g.r(356 - 24 + i, 262 - i, 24 - i, 1, c);
    }
    // sümene gömük mor obruk amblemi, çay halkası, ataş
    [[40, '#35402b'], [37, '#3c4632'], [28, '#35402b'], [25, '#3c4632'], [15, '#35402b']].forEach((q, i) => g.disc(191, 134 + i * 3, q[0], q[1]));
    for (let a = 0; a < 200; a++) { const t = a / 200 * Math.PI * 2; if (a % 23 < 17) g.p(368 + Math.cos(t) * 13, 50 + Math.sin(t) * 13, '#38261b'); }
    [[8, 190, 1, 12], [12, 190, 1, 9], [8, 189, 5, 1], [8, 202, 4, 1], [10, 193, 1, 7]].forEach((q) => g.r(q[0], q[1], q[2], q[3], '#a9afb5'));
    return g;
  }
  function railTexture() {
    const g = new Grid(390, 44), R = rngFrom(9);
    planks(g, 0, 0, 390, 44, '#6a4a35', R, 44);
    g.r(0, 0, 390, 2, INK); g.r(0, 2, 390, 2, '#a07850'); g.r(0, 34, 390, 1, '#3a281d'); g.r(0, 35, 390, 9, '#4a3427'); g.r(0, 35, 390, 1, '#7a5a42');
    return g;
  }
  function shelfTexture() {
    const g = new Grid(250, 126), R = rngFrom(55);
    g.r(0, 0, 250, 126, '#4b4636');
    for (let y = 0; y < 56; y++) g.dither(0, y, 250, 1, '#3a3529', Math.max(0, 10 - y));
    for (let x = 12; x < 250; x += 28) g.r(x, 0, 1, 56, '#3f3a2c');
    // çerçeveli kurum sözü
    g.r(10, 9, 126, 31, INK); g.r(11, 10, 124, 29, '#7a5a42'); g.r(11, 10, 124, 1, '#a07850'); g.r(14, 13, 118, 23, '#e4dbbe');
    ptext(g, 'PARANIZ BİZDE,', 31, 16, '#1e1b18'); ptext(g, 'GERİSİ OBRUKTA.', 28, 27, '#6d4c93');
    // klasörler
    let x = 148;
    [['#962020', 27], ['#45462f', 30], ['#2f4a86', 25], ['#a8823a', 29], ['#6d4c93', 27], ['#45462f', 30], ['#7a4632', 24]].forEach((q) => {
      const y = 50 - q[1]; g.r(x, y, 11, q[1], INK); g.r(x + 1, y + 1, 9, q[1] - 1, q[0]); g.r(x + 1, y + 1, 1, q[1] - 1, shade(q[0], 0.3));
      g.r(x + 3, y + 5, 5, 8, '#e4dbbe'); g.r(x + 4, y + 7, 3, 1, '#5a5542'); g.r(x + 4, y + 9, 3, 1, '#5a5542'); g.disc(x + 5, y + q[1] - 6, 1, INK); x += 11;
    });
    g.r(229, 38, 13, 12, INK); g.r(230, 39, 11, 11, '#b0592e'); g.r(228, 36, 15, 4, '#c9673f'); [[232, 26], [235, 20], [239, 27], [229, 30], [243, 31]].forEach((q) => g.line(235, 36, q[0], q[1], '#4f8a4a', 2));
    g.r(142, 50, 106, 3, '#8a6446'); g.r(142, 50, 106, 1, '#b0845c'); g.r(142, 53, 106, 1, INK); g.r(150, 54, 3, 2, INK); g.r(236, 54, 3, 2, INK);
    // bilgisayar masası
    planks(g, 0, 56, 250, 70, '#523a2b', R, 35);
    g.r(0, 56, 250, 1, INK); g.r(0, 57, 250, 2, '#8a6446');
    return g;
  }
  function counterTexture() {
    const g = new Grid(250, 28), R = rngFrom(3);
    planks(g, 0, 0, 250, 28, '#5a3f2e', R, 28);
    g.r(0, 0, 250, 1, INK); g.r(0, 1, 250, 2, '#a07850'); g.r(0, 22, 250, 6, '#33261f'); g.r(0, 22, 250, 1, INK);
    g.r(92, 5, 66, 13, INK); g.r(93, 6, 64, 11, '#7d837d'); g.r(93, 6, 64, 1, '#d8dbd0'); g.r(97, 9, 56, 6, '#26241f'); g.r(97, 14, 56, 1, '#a0a498');
    return g;
  }
  function fogTexture() {
    const g = new Grid(250, 176);
    for (let y = 0; y < 176; y++) for (let x = 0; x < 250; x++) {
      const d = Math.hypot((x - 126) / 1.55, y - 134), v = (46 - d) / 2.6;
      if (BAYER[(y & 3) * 4 + (x & 3)] < v) g.p(x, y, d < 20 ? 'rgba(240,246,242,.62)' : 'rgba(226,236,232,.5)');
    }
    return g;
  }
  function installTextures() {
    const put = (name, g) => {
      const c = makeCanvas(g.w, g.h);
      g.paint(c.getContext('2d'));
      document.documentElement.style.setProperty('--tx-' + name, 'url("' + c.toDataURL() + '")');
    };
    put('desk', deskTexture()); put('rail', railTexture()); put('shelf', shelfTexture()); put('counter', counterTexture());
    put('fog', fogTexture());
  }

  installTextures();
  FVD.Art = { portrait, signature, idCard, slip, banknote, robberyNote, stampMark, stampTool, boothScene, faxHeader, logo,
    glassCrack, slipper, qrCode, incomeDoc, bill, keyCard, declaration, pc, icon,
    home, neonSign, chair, espresso, queueLed, bell, deskItem, ticket, bundle, money, preloaded, pile, paperBag, tapeRoll, cashBag, goblinFx, vaultScene, counterMachine };
})();
