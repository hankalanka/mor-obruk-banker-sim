/* CUSTOMER_DIALOGUES_1000.md -> js/data/customerDialogues.js
   Kullanım: node tools/import-dialogues.js
   Replikler harfi harfine aktarılır. BÖLÜM A (imza replikleri) js/data/castPool.js ile karşılaştırılır, eksik varsa söylenir. */
const fs = require('fs'), path = require('path'), root = path.join(__dirname, '..');
const md = fs.readFileSync(path.join(root, 'CUSTOMER_DIALOGUES_1000.md'), 'utf8').split(/\r?\n/);
const cats = {}, expected = {}, errors = [];
let cat = null, castId = null;
const signature = {};
for (const line of md) {
  const h = /^### \d+\. `([A-Z0-9_]+)` \((\d+)\)/.exec(line);
  if (h) { cat = h[1]; cats[cat] = []; expected[cat] = +h[2]; continue; }
  const who = /^\d+\. \*\*`(cast_\w+)`/.exec(line);
  if (who) { castId = who[1]; signature[castId] = []; continue; }
  const sig = /^\s+- ([^:]+): "(.*)"\s*$/.exec(line);
  if (sig && !cat) { signature[castId].push(sig[2]); continue; }
  const row = cat && /^\d+\. (.+)$/.exec(line);
  if (row) cats[cat].push(row[1].trim());
}
const all = Object.values(cats).flat();
for (const k in cats) if (cats[k].length !== expected[k]) errors.push(k + ': ' + cats[k].length + ' / ' + expected[k]);
if (new Set(all).size !== all.length) errors.push('tekrar eden replik var');
const q = t => "'" + t.replace(/\\/g, '\\\\').replace(/'/g, "\\'") + "'";
const out = '/* MOR OBRUK BANKASI — genel müşteri diyalogları: ' + Object.keys(cats).length + ' kategori, ' + all.length + ' replik.\n' +
  '   CUSTOMER_DIALOGUES_1000.md dosyasından tools/import-dialogues.js üretir; elle düzenlemeyin. 7 özel karakter bu havuzu kullanmaz. */\n' +
  "(function () {\n  'use strict';\n  const FVD = (globalThis.FVD = globalThis.FVD || {});\n  FVD.CustomerDialogues = {\n" +
  Object.entries(cats).map(([k, list]) => '    ' + k + ': [\n' + list.map(t => '      ' + q(t)).join(',\n') + '\n    ]').join(',\n') + '\n  };\n})();\n';
fs.writeFileSync(path.join(root, 'js', 'data', 'customerDialogues.js'), out);
const poolFile = path.join(root, 'js', 'data', 'castPool.js');
if (fs.existsSync(poolFile)) {
  require(poolFile);
  for (const id in signature) {
    const c = FVD.CAST_CATALOG.find(x => x.id === id), have = c ? Object.values(c.signatureDialogues) : [];
    if (!c) errors.push(id + ' katalogda yok');
    else signature[id].forEach(t => { if (!have.includes(t)) errors.push(id + ' imzası eksik ya da farklı: ' + t); });
  }
}
console.log(Object.keys(cats).length + ' kategori, ' + all.length + ' genel, ' + Object.values(signature).flat().length + ' imza replik.' + (errors.length ? '\nSORUN:\n' + errors.join('\n') : ' Sorun yok.'));
process.exitCode = errors.length ? 1 : 0;
module.exports = { signature };
