/* OBD görsellerini (assets/currency/src/*.jpg) saydam PNG'lere ayırır (assets/currency).
   note_*   : tekli banknot (sayfadan kesilir)      bundle_* : bantlı 100'lük deste
   stack_*  : bandı sökülmüş deste. Aynı banknot destenin üst yüzüne oturtulur, yan yüzdeki bant kâğıtla kapatılır.
   band_*   : sökülen bant parçası
   Kullanım: node tools/crop-currency.js   (Edge veya Chrome; BROWSER değişkeniyle yol verilebilir) */
const fs = require('fs'), path = require('path'), os = require('os'), { spawnSync } = require('child_process');
const dir = path.join(__dirname, '..', 'assets', 'currency'), src = path.join(dir, 'src');
const VALUES = [10, 20, 50, 100, 200];

const run = VALUES => {
  const res = {}, info = {};
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d', { willReadFrequently: true })]; };
  const lum = (d, o) => (d[o] * 3 + d[o + 1] * 6 + d[o + 2]) / 10;
  /* Kenardan başlayıp koyu zemini siler, kalan parlak sınır pikselini de bir kat soyar */
  function clear(c, x, dark) {
    const w = c.width, h = c.height, p = x.getImageData(0, 0, w, h), d = p.data, bg = new Uint8Array(w * h), st = [];
    const push = i => { if (!bg[i] && lum(d, i * 4) < dark) { bg[i] = 1; st.push(i); } };
    for (let i = 0; i < w; i++) { push(i); push((h - 1) * w + i); }
    for (let j = 0; j < h; j++) { push(j * w); push(j * w + w - 1); }
    while (st.length) { const i = st.pop(), a = i % w; if (a) push(i - 1); if (a < w - 1) push(i + 1); if (i >= w) push(i - w); if (i < w * (h - 1)) push(i + w); }
    let L = w, T = h, R = 0, B = 0;
    // JPEG gürültüsünden kalan adacıklar: yalnız en büyük parça kalır
    const comp = new Int32Array(w * h), size = [0];
    for (let i = 0; i < w * h; i++) {
      if (bg[i] || comp[i]) continue;
      const id = size.length, q = [i]; comp[i] = id; let n = 0;
      while (q.length) { const k = q.pop(), a = k % w; n++; [a && k - 1, a < w - 1 && k + 1, k >= w && k - w, k < w * (h - 1) && k + w].forEach(m => { if (m !== false && !bg[m] && !comp[m]) { comp[m] = id; q.push(m); } }); }
      size.push(n);
    }
    const big = size.indexOf(Math.max(...size));
    for (let i = 0; i < w * h; i++) {
      if (comp[i] !== big) { d[i * 4 + 3] = 0; continue; }
      const a = i % w, b = (i - a) / w; L = Math.min(L, a); R = Math.max(R, a); T = Math.min(T, b); B = Math.max(B, b);
    }
    x.putImageData(p, 0, 0);
    return [L, T, R + 1, B + 1];
  }
  function save(name, c, box, W) {
    const [L, T, R, B] = box, H = Math.round((B - T) * W / (R - L)), [o, g] = canvas(W, H);
    g.imageSmoothingQuality = 'high';
    g.drawImage(c, L, T, R - L, B - T, 0, 0, W, H);
    const p = g.getImageData(0, 0, W, H);
    for (let i = 3; i < p.data.length; i += 4) p.data[i] = p.data[i] > 127 ? 255 : 0;
    g.putImageData(p, 0, 0);
    res[name] = o.toDataURL('image/png'); info[name] = [box, W, H];
  }
  const sheet = document.getElementById('sheet'), notes = {};
  VALUES.forEach((v, i) => {
    const [c, x] = canvas(500, 190);
    x.drawImage(sheet, 134, 29 + i * 194, 500, 190, 0, 0, 500, 190);
    const box = clear(c, x, 110);
    box[0] += 2; box[1] += 2; box[2] -= 2; box[3] -= 2;      // bulanık kenar
    notes[v] = [c, box];
    save('note_' + v, c, box, 420);
  });
  // Destenin üst yüzü bir paralelkenar: sol, üst, alt köşe
  const P = [137, 318], U = [637, -172], V = [113, 214];
  const BAND = [[563, 201], [648, 177], [760, 383], [760, 491], [677, 511], [677, 404]];
  const poly = x => { x.beginPath(); BAND.forEach((p, k) => (k ? x.lineTo(...p) : x.moveTo(...p))); x.closePath(); };
  VALUES.forEach(v => {
    const im = document.getElementById('b' + v), [c, x] = canvas(im.naturalWidth, im.naturalHeight);
    x.drawImage(im, 0, 0);
    const box = clear(c, x, 78);
    save('bundle_' + v, c, box, 376);
    const [b, bx] = canvas(c.width, c.height);
    bx.save(); poly(bx); bx.clip(); bx.drawImage(c, 0, 0); bx.restore();
    save('band_' + v, b, [563, 177, 760, 511], 98);
    // yan yüz: soldaki temiz kâğıdı eğim boyunca bandın üstüne kaydır
    const [s, sx] = canvas(c.width, c.height);
    sx.drawImage(c, 0, 0);
    const slope = U[1] / U[0], shift = 90;
    sx.save(); sx.beginPath(); sx.moveTo(672, 400); sx.lineTo(764, 376); sx.lineTo(764, 500); sx.lineTo(672, 520); sx.closePath(); sx.clip();
    sx.clearRect(660, 370, 110, 160);
    sx.drawImage(c, shift, slope * shift);
    sx.restore();
    const [n, nb] = notes[v], nw = nb[2] - nb[0], nh = nb[3] - nb[1];
    sx.imageSmoothingQuality = 'high';
    sx.setTransform(U[0] / nw, U[1] / nw, V[0] / nh, V[1] / nh, P[0], P[1]);
    sx.drawImage(n, nb[0], nb[1], nw, nh, 0, 0, nw, nh);
    sx.setTransform(1, 0, 0, 1, 0, 0);
    save('stack_' + v, s, box, 376);
  });
  const pre = document.createElement('pre'); pre.id = 'out'; pre.textContent = JSON.stringify({ res, info }); document.body.append(pre);
};

const data = f => 'data:image/jpeg;base64,' + fs.readFileSync(path.join(src, f)).toString('base64');
const html = '<body><img id="sheet" src="' + data('notes_sheet.jpg') + '">' + VALUES.map(v => '<img id="b' + v + '" src="' + data('bundle_' + v + '.jpg') + '">').join('') +
  '<script>addEventListener("load",()=>{try{(' + run + ')(' + JSON.stringify(VALUES) + ')}catch(e){document.body.append("HATA: "+e.stack)}})</script>';
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'para-')), file = path.join(tmp, 'p.html');
fs.writeFileSync(file, html);
const browser = process.env.BROWSER || ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe'].find(p => fs.existsSync(p));
if (!browser) throw new Error('Edge/Chrome bulunamadı; BROWSER değişkenini ayarlayın.');
const r = spawnSync(browser, ['--headless=new', '--disable-gpu', '--no-first-run', '--user-data-dir=' + path.join(tmp, 'prof'), '--dump-dom', 'file:///' + file.replace(/\\/g, '/')], { encoding: 'utf8', maxBuffer: 1 << 28, timeout: 60000 });
const m = /<pre id="out">([^<]*)<\/pre>/.exec(r.stdout || '');
if (!m) throw new Error('Kırpma başarısız: ' + (/HATA[^<]*/.exec(r.stdout) || r.stderr));
const out = JSON.parse(m[1]);
for (const [name, url] of Object.entries(out.res)) fs.writeFileSync(path.join(dir, name + '.png'), Buffer.from(url.split(',')[1], 'base64'));
console.log(JSON.stringify(out.info));
