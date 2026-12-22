/* El yapımı müşteri kartlarını (assets/cast/src/<id>.jpg) saydam portrelere ayırır:
     <id>_front.png  kimlik fotoğrafı (zeminli)     <id>_left.png / <id>_right.png  gişe (saydam)
   Kullanım: node tools/crop-cast.js [id ...]   (Edge ya da Chrome; BROWSER değişkeniyle yol verilebilir)
   Yeni karakter: jpg'yi src klasörüne koy, betiği çalıştır, js/data/castPool.js'e tek obje ekle.
   Fotoğraf alanı kesilir; zemin üstten ve yanlardan doldurularak sökülür. ARSTOTZKA APPROVED damgası,
   kart köşeleri ve kâğıt kenarı kişiye değmeyen parçalar olarak düşer.
   Çerçevenin üst boşluğu ve oranı korunur: kısa boylu biri gişede de kısa görünür. */
const fs = require('fs'), path = require('path'), os = require('os'), { spawnSync } = require('child_process');
const dir = path.join(__dirname, '..', 'assets', 'cast'), src = path.join(dir, 'src');
const conf = JSON.parse(fs.readFileSync(path.join(__dirname, 'crop-cast.json'), 'utf8'));
const ids = process.argv.slice(2).length ? process.argv.slice(2) : fs.readdirSync(src).filter(f => f.endsWith('.jpg')).map(f => f.slice(0, -4));

const run = (ids, conf) => {
  const res = {}, info = {};
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d', { willReadFrequently: true })]; };
  for (const id of ids) {
    const o = Object.assign({}, conf.varsayilan, conf[id]);
    for (const [view, r] of Object.entries(o.rects)) {
      const [L, T, R, B] = r, w = R - L, h = B - T, N = w * h, [c, x] = canvas(w, h);
      x.drawImage(document.getElementById(id), L, T, w, h, 0, 0, w, h);
      const img = x.getImageData(0, 0, w, h), d = img.data, full = new Uint8ClampedArray(d);
      // zemin: boz haki; parlaklığı değişir, tonu değişmez
      const [ba, bb, be] = o.zemin;
      const like = i => {
        const a = d[i * 4], b = d[i * 4 + 1], e = d[i * 4 + 2], l = (a * 3 + b * 6 + e) / 10;
        if (l < o.enKoyu || l > o.enAcik) return false;
        const k = l / ((ba * 3 + bb * 6 + be) / 10);
        return Math.hypot(a - ba * k, b - bb * k, e - be * k) < o.tol;
      };
      // damga kişiye değiyorsa: mürekkep, kubbe [orta x, tepe y, yarı genişlik, renk] içindeyse o renge boyanır, dışındaysa zemine döner
      const dome = o.kubbe && o.kubbe[view];
      if (dome) for (let y = 0; y < o.damgaAlt - T; y++) for (let X = 0; X < w; X++) {
        const a = (y * w + X) * 4, l = (d[a] * 3 + d[a + 1] * 6 + d[a + 2]) / 10;
        if (l > 128 || d[a] - d[a + 1] > 40) continue;
        const u = (X + L - dome[0]) / dome[2], inside = Math.abs(u) < 1.2 && y + T >= dome[1] + u * u * 10;
        const c2 = inside ? dome[3] : o.zemin;
        for (let ny = y - 1; ny <= y + 1; ny++) for (let nx = X - 1; nx <= X + 1; nx++) if (ny >= 0 && nx >= 0 && nx < w) for (let z = 0; z < 3; z++) full[(ny * w + nx) * 4 + z] = c2[z];
      }
      d.set(full);
      const bg = new Uint8Array(N), st = [], push = i => { if (!bg[i] && like(i)) { bg[i] = 1; st.push(i); } };
      for (let i = 0; i < w; i++) for (let y = 0; y < 3; y++) push(y * w + i);
      for (let j = 0; j < h * o.yan; j++) for (let k = 0; k < 3; k++) { push(j * w + k); push(j * w + w - 1 - k); }
      while (st.length) {
        const i = st.pop(), px = i % w, py = (i - px) / w;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) {
          const nx = px + dx, ny = py + dy;
          if (nx >= 0 && ny >= 0 && nx < w && ny < h) push(ny * w + nx);
        }
      }
      // üst köşelerdeki noktalı gölge ve damga: kişinin kutusuna girmeyen küçük parçalar
      const comp = new Int32Array(N).fill(-1), size = [];
      for (let i = 0; i < N; i++) {
        if (bg[i] || comp[i] >= 0) continue;
        const k = size.length, q = [i]; comp[i] = k; let n = 0;
        while (q.length) {
          const m = q.pop(), px = m % w; n++;
          for (const [t, ok] of [[m - 1, px > 0], [m + 1, px < w - 1], [m - w, m >= w], [m + w, m < N - w]]) if (ok && !bg[t] && comp[t] < 0) { comp[t] = k; q.push(t); }
        }
        size.push(n);
      }
      const big = size.indexOf(Math.max(...size));
      for (let i = 0; i < N; i++) if (comp[i] !== big) d[i * 4 + 3] = 0;
      // alt kart köşeleri: üçgenin yerine aynı satırdaki en yakın kişi rengi
      const tri = o.kose;
      for (let y = h - tri; y < h; y++) {
        const reach = y - (h - tri) + 3;
        if (reach > 0) for (const side of [0, 1]) for (let k = 0; k < reach; k++) {
          const X = side ? w - 1 - k : k, from = side ? w - 1 - reach - k % 4 : reach + k % 4, a = (y * w + X) * 4, b = (y * w + from) * 4;
          for (let z = 0; z < 4; z++) d[a + z] = d[b + z];
        }
      }
      let top = h;
      for (let i = 0; i < N && top === h; i++) if (d[i * 4 + 3]) top = Math.floor(i / w);
      info[id + '_' + view] = [size[big], top];
      x.putImageData(img, 0, 0);
      const save = (W, H, box, back) => {
        const [k, g] = canvas(W, H);
        g.imageSmoothingQuality = 'high';
        g.drawImage(c, ...box, 0, 0, W, H);
        const p = g.getImageData(0, 0, W, H), q = p.data;
        for (let i = 0; i < W * H; i++) {
          if (q[i * 4 + 3] > 127) q[i * 4 + 3] = 255;
          else if (back) { const y = Math.floor(i / W), f = ((i % W) + y) % 2 && y > H * 0.55 ? 0.9 : 1; for (let z = 0; z < 3; z++) q[i * 4 + z] = back[z] * f; q[i * 4 + 3] = 255; }
          else q[i * 4 + 3] = 0;
        }
        g.putImageData(p, 0, 0);
        res[id + '_' + view] = k.toDataURL('image/png');
      };
      if (view === 'front') save(80, 96, o.kimlik, [168, 160, 130]); else save(120, 177, [0, 0, w, h], null);
    }
  }
  const pre = document.createElement('pre'); pre.id = 'out'; pre.textContent = JSON.stringify({ res, info }); document.body.append(pre);
};
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'kadro-')), html = path.join(tmp, 'p.html');
fs.writeFileSync(html, '<body>' + ids.map(id => '<img id="' + id + '" src="data:image/jpeg;base64,' + fs.readFileSync(path.join(src, id + '.jpg')).toString('base64') + '">').join('') +
  '<script>addEventListener("load",()=>{try{(' + run + ')(' + JSON.stringify(ids) + ',' + JSON.stringify(conf) + ')}catch(e){document.body.append("HATA: "+e.stack)}})</script>');
const browser = process.env.BROWSER || ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe'].find(p => fs.existsSync(p));
if (!browser) throw new Error('Edge/Chrome bulunamadı; BROWSER değişkenini ayarlayın.');
const r = spawnSync(browser, ['--headless=new', '--disable-gpu', '--no-first-run', '--user-data-dir=' + path.join(tmp, 'prof'), '--dump-dom', 'file:///' + html.replace(/\\/g, '/')], { encoding: 'utf8', maxBuffer: 1 << 28, timeout: 90000 });
const m = /<pre id="out">([^<]*)<\/pre>/.exec(r.stdout || '');
if (!m) throw new Error('Kırpma başarısız: ' + (/HATA[^<]*/.exec(r.stdout) || r.stderr));
const data = JSON.parse(m[1]);
for (const [name, url] of Object.entries(data.res)) fs.writeFileSync(path.join(dir, name + '.png'), Buffer.from(url.split(',')[1], 'base64'));
if (process.argv.includes('--bilgi') || process.env.BILGI) console.log(data.info);
console.log(Object.keys(data.res).length + ' portre yazıldı.');
