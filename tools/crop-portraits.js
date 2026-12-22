/* Referans sayfalarını (assets/references) oyun portrelerine ayırır (assets/portraits).
   Kullanım: node tools/crop-portraits.js   (Edge veya Chrome gerekir; BROWSER değişkeniyle yol verilebilir)
   Her kare: fotoğraf alanını kes -> arka planı kenardan doldurarak sök -> yalnız en büyük parçayı (kişi) tut.
   "ARSTOTZKA APPROVED" damgası ve polaroid köşeleri bu son adımda düşer. */
const fs = require('fs'), path = require('path'), os = require('os'), { spawnSync } = require('child_process');
const root = path.join(__dirname, '..'), out = path.join(root, 'assets', 'portraits');
// rect: [sol, üst, sağ, alt]; bg: arka plan renkleri; floor: bundan koyusu kişi sayılır
const SHEETS = JSON.parse(fs.readFileSync(path.join(__dirname, 'crop-config.json'), 'utf8'));

function page(sheets) {
  const run = () => {
    const res = {}, info = {}; window.info = info;
    for (const [id, s] of Object.entries(sheets)) {
      const im = document.getElementById(id);
      for (const [view, r] of Object.entries(s.rects)) {
        const [L, T, R, B] = r, w = R - L, h = B - T;
        const c = document.createElement('canvas'); c.width = w; c.height = h;
        const x = c.getContext('2d', { willReadFrequently: true });
        x.drawImage(im, L, T, w, h, 0, 0, w, h);
        const img = x.getImageData(0, 0, w, h), d = img.data, N = w * h;
        const pal = {};
        for (let j = Math.floor(h * 0.12); j < h * s.side; j++) for (const px of [2, 5, 8, 11, 14, 17, w - 18, w - 15, w - 12, w - 9, w - 6, w - 3]) {
          const o = (j * w + px) * 4, k = [0, 1, 2].map(z => Math.round(d[o + z] / 10) * 10).join();
          pal[k] = (pal[k] || 0) + 1;
        }
        const top = Object.entries(pal).sort((a, b) => b[1] - a[1]).slice(0, s.colors).map(e => e[0].split(',').map(Number)).filter(q => (q[0] * 3 + q[1] * 6 + q[2]) / 10 >= s.floor);
        info[id + view] = top.join(' | ');
        const isBg = i => {
          const a = d[i * 4], b = d[i * 4 + 1], e = d[i * 4 + 2];
          if ((a * 3 + b * 6 + e) / 10 < s.floor) return false;
          return top.some(q => Math.hypot(a - q[0], b - q[1], e - q[2]) < s.tol);
        };
        const bg = new Uint8Array(N), st = [];
        const push = i => { if (!bg[i] && isBg(i)) { bg[i] = 1; st.push(i); } };
        for (let i = 0; i < w; i++) push(i);
        for (let j = 0; j < h * s.side; j++) { push(j * w); push(j * w + w - 1); }
        while (st.length) {
          const i = st.pop(), px = i % w;
          // 2 piksel sıçrama: dither noktalarını aşar
          for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [2, 0], [-2, 0], [0, 2], [0, -2], [1, 1], [-1, 1], [1, -1], [-1, -1]]) {
            const nx = px + dx, ny = (i - px) / w + dy;
            if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
            if ((Math.abs(dx) > 1 || Math.abs(dy) > 1) && !s.jump) continue;
            push(ny * w + nx);
          }
        }
        const comp = new Int32Array(N).fill(-1), size = [];
        for (let i = 0; i < N; i++) {
          if (bg[i] || comp[i] >= 0) continue;
          const id2 = size.length, q = [i]; comp[i] = id2; let n = 0;
          while (q.length) {
            const k = q.pop(), px = k % w; n++;
            for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
              const nx = px + dx, ny = (k - px) / w + dy; if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
              const m = ny * w + nx; if (!bg[m] && comp[m] < 0) { comp[m] = id2; q.push(m); }
            }
          }
          size.push(n);
        }
        const minY = new Array(size.length).fill(h);
        for (let i = 0; i < N; i++) if (comp[i] >= 0) minY[comp[i]] = Math.min(minY[comp[i]], Math.floor(i / w));
        const big = size.indexOf(Math.max(...size));
        for (let i = 0; i < N; i++) if (comp[i] !== big && !(comp[i] >= 0 && size[comp[i]] > N * 0.012 && (minY[comp[i]] > h * 0.25))) d[i * 4 + 3] = 0;
        // Damga saça değiyorsa: verilen saç çizgisinin üstünü sil, saçın içindeki kırmızı mürekkebi saç rengine boya
        const line = s.hairline && s.hairline[view];
        if (line) for (let k = 1; k < line.length; k++) {
          const [x0, y0] = line[k - 1], [x1, y1] = line[k];
          for (let X = x0; X < x1; X++) {
            const edge = y0 + (y1 - y0) * (X - x0) / (x1 - x0) - T;
            for (let y = 0; y < 60; y++) {
              const o = (y * w + X - L) * 4;
              if (y < edge) d[o + 3] = 0;
              else if (d[o] > d[o + 1] * 1.35) { d[o] = 46; d[o + 1] = 40; d[o + 2] = 34; }
            }
          }
        }
        x.putImageData(img, 0, 0);
        const save = (name, W, H, box, back) => {
          const o = document.createElement('canvas'); o.width = W; o.height = H; const g = o.getContext('2d');
          g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
          const [bx, by, bw, bh] = box;
          g.drawImage(c, bx, by, bw, bh, 0, 0, W, H);
          const p = g.getImageData(0, 0, W, H), q = p.data;
          for (let i = 0; i < W * H; i++) {
            const on = q[i * 4 + 3] > 127;
            if (on) q[i * 4 + 3] = 255;
            else if (back) { const y = Math.floor(i / W), k = ((i % W) + y) % 2 && y > H * 0.55 ? 0.9 : 1; for (let z = 0; z < 3; z++) q[i * 4 + z] = back[z] * k; q[i * 4 + 3] = 255; }
            else q[i * 4 + 3] = 0;
          }
          g.putImageData(p, 0, 0); res[id + '_' + name] = o.toDataURL('image/png');
        };
        const v = s.view[view];
        if (view === 'kimlik') save('kimlik', 80, 96, v, [168, 160, 130]);
        else save(view, 120, 120, v, null);
        if (view === 'kimlik' && s.front) save('on', 120, 120, s.front, null);   // cama yapışma sahnesi: saydam önden kare
      }
    }
    const pre = document.createElement('pre'); pre.id = 'out'; pre.textContent = JSON.stringify({ res, info }); document.body.append(pre);
  };
  const imgs = Object.entries(sheets).map(([id, s]) => '<img id="' + id + '" src="' + s.data + '">').join('');
  const conf = JSON.stringify(sheets, (k, v) => (k === 'data' ? undefined : v));
  return '<body>' + imgs + '<script>const sheets=' + conf + ';addEventListener("load",()=>{try{(' + run + ')()}catch(e){document.body.append("HATA: "+e.stack)}})</script>';
}

for (const [id, s] of Object.entries(SHEETS)) s.data = 'data:image/jpeg;base64,' + fs.readFileSync(path.join(root, 'assets', 'references', id + '.jpg')).toString('base64');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'portre-')), html = path.join(tmp, 'p.html');
fs.writeFileSync(html, page(SHEETS));
const browser = process.env.BROWSER || ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe'].find(p => fs.existsSync(p));
if (!browser) throw new Error('Edge/Chrome bulunamadı; BROWSER değişkenini ayarlayın.');
const r = spawnSync(browser, ['--headless=new', '--disable-gpu', '--no-first-run', '--user-data-dir=' + path.join(tmp, 'prof'), '--dump-dom', 'file:///' + html.replace(/\\/g, '/')], { encoding: 'utf8', maxBuffer: 1 << 28, timeout: 60000 });
const m = /<pre id="out">([^<]*)<\/pre>/.exec(r.stdout || '');
if (!m) throw new Error('Kırpma başarısız: ' + (/HATA[^<]*/.exec(r.stdout) || r.stderr));
const data = JSON.parse(m[1]);
if (process.argv.includes('--renk')) console.log(data.info);
fs.mkdirSync(out, { recursive: true });
for (const [name, url] of Object.entries(data.res)) fs.writeFileSync(path.join(out, name + '.png'), Buffer.from(url.split(',')[1], 'base64'));
console.log(fs.readdirSync(out).join(' '));
