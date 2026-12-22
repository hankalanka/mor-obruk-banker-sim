/* MOR OBRUK BANKASI — ObrukOS masaüstü kabuğu ve ilk 10 uygulama (OBRUK_OS_SPEC.md); v2.0'ın 6 uygulaması osApps2.js'te */
(function () {
  'use strict';
  const FVD = globalThis.FVD;
  const { Art, Audio, Content, OSLogic } = FVD;
  const F = FVD.Finance;
  const NOTES_KEY = 'mor-obruk-notlar';
  const QUERY_MS = 700;

  const $ = id => document.getElementById(id);
  function el(tag, cls, text) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  const add = (parent, ...kids) => { parent.append(...kids.filter(Boolean)); return parent; };
  function btn(cls, text, fn, disabled) {
    const b = el('button', cls, text);
    b.type = 'button';
    b.disabled = !!disabled;
    b.addEventListener('click', fn);
    return b;
  }
  const tl = n => Content.formatTL(n);
  const dots = n => String(Math.round(Math.abs(n))).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const money = n => (n < 0 ? '−' : '') + dots(n) + ' OBD';
  const pct = x => '%' + Math.round(x * 100);
  const clock = m => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(Math.floor(m % 60)).padStart(2, '0');
  const fixed = r => r.toFixed(2).replace('.', ',');
  const parseNum = v => Number(String(v).replace(/[^\d,.-]/g, '').replace(/\.(?=\d{3}\b)/g, '').replace(',', '.')) || 0;
  const strikes = n => '●'.repeat(n) + '○'.repeat(Math.max(0, 3 - n));

  /* host: { game():engine, scale():number, onExit(), sound(), soundOn() } */
  function create(host) {
    const root = $('os'), desktop = $('os-desktop'), icons = $('os-icons'), taskbar = $('os-taskbar'), widget = $('os-widget');
    const startMenu = $('os-startmenu'), toastBox = $('os-toast');
    const tasks = el('div');
    tasks.id = 'os-tasks';
    let ui, toastTimer = 0, queryTimer = 0;
    const seenApps = new Set(['doc_scanner', 'customer_crm', 'ledger_audit', 'obruk_mail', 'vault_accounting', 'obruk_notes', 'career_hub']);
    const G = () => host.game(), S = () => G().state, OS = () => G().os, cust = () => S().customer;

    const wm = FVD.WindowManager.create({ desktop, tasks, scale: host.scale, onChange: () => { if (ui && S().dayInfo) renderIcons(); }, area: { w: 1280, h: 676 } });
    OSLogic.APPS.forEach(a => {
      const [x, y, w, h] = a.win || [320, 60, 560, 480];
      wm.register({
        id: a.id, title: a.title, x, y, w, h, icon: () => Art.icon(a.id),
        render: body => { body.replaceChildren(); if (a.net && OS().state.serverOutage503) outage(body); else (apps[a.id] || a.render)(body); }
      });
    });

    function freshUi() {
      ui = Object.assign(FVD.OSApps2.BLANK(), FVD.OSApps3.BLANK(), FVD.OSApps4.BLANK(), {
        doc: 'id', crm: 'kimlik', crmTc: '', crmInput: '', crmBusy: false, sig: null, sigWarn: false, ledgerFilter: 'hepsi', ledgerSeen: false,
        mail: ui ? ui.mail : 'gelen', mailSel: null, vault: ui ? ui.vault : 'gun', comp: 'masak', compTc: '', tool: 'APPROVE', studio: null, reason: null,
        fxCur: 'LAV', fxUnits: '', fxRate: '', fxReason: null, fxSeen: true, notes: 'kanit'
      });
    }

    /* ---------- ortak bileşenler ---------- */
    function toast(text, ms) {
      toastBox.textContent = text;
      toastBox.classList.remove('hidden');
      clearTimeout(toastTimer);
      toastTimer = setTimeout(() => toastBox.classList.add('hidden'), ms || 2200);
    }
    function copy(label, value, source) {
      OS().state.osClipboard = { label, value, sourceApp: source };
      Audio.play('copy');
      toast('KOPYALANDI — ' + label + ': ' + value);
    }
    function flagButton(key, label, value, source) {
      const on = OS().isMarked(key);
      const b = btn('os-flag' + (on ? ' on' : ''), '⚑', () => {
        const r = OS().mark({ key, label, value: String(value), source });
        if (!r) return;
        Audio.play(r.matched.length ? 'match' : 'flag');
        if (r.matched.length) {
          const m = r.matched[0];
          toast((m.severity === 'INFO' ? '✓ DOĞRULANDI: ' : '✓ KANIT EŞLEŞTİ: ') + m.label, 3600);
        } else if (r.on) {
          const known = OS().state.matched.some(m => m.fields.includes(key));
          toast(known ? 'Mevcut kanıta eklendi: ' + label : 'İşaretlendi: ' + label + '. Çelişen ikinci kaynağı da işaretleyin.', 2600);
        }
        refreshAll();
      });
      b.title = 'Şüpheli işaretle';
      return b;
    }
    function field(label, value, o) {
      const opt = o || {};
      const row = el('div', 'os-field' + (opt.key && OS().isMarked(opt.key) ? ' flagged' : ''));
      add(row, el('span', 'osf-k', label));
      if (opt.node) add(row, opt.node);
      else {
        const v = btn('osf-v', String(value), () => copy(label, String(value), opt.app));
        v.title = 'Kopyalamak için tıkla';
        add(row, v);
      }
      if (opt.search) add(row, Object.assign(btn('os-mini', '🔍', () => search(String(value))), { title: 'Sicilde sorgula' }));
      if (opt.key) add(row, flagButton(opt.key, label, value, opt.app));
      return row;
    }
    function section(title, ...kids) { return add(el('section', 'os-sec'), title ? el('h4', '', title) : null, ...kids); }
    function note(kind, text) { return el('div', 'os-note ' + kind, text); }
    function empty(text) { return el('div', 'os-empty', text); }
    function tabs(current, defs, pick) {
      return add(el('div', 'os-tabs'), ...defs.map(([id, label]) => btn('os-tab' + (id === current ? ' active' : ''), label, () => { Audio.play('click'); pick(id); refreshAll(); })));
    }
    function stat(label, value, kind) { return add(el('div', 'os-stat' + (kind ? ' ' + kind : '')), el('span', '', label), el('b', '', value)); }
    function meter(ratio, kind, mark) {
      const m = el('div', 'os-meter ' + (kind || '')), fill = el('i');
      fill.style.width = Math.max(0, Math.min(100, ratio * 100)) + '%';
      add(m, fill);
      if (mark != null) { const k = el('span', 'os-mark'); k.style.left = mark * 100 + '%'; add(m, k); }
      return m;
    }
    function outage(body) {
      add(body, add(el('div', 'os-503'), el('b', '', 'HATA 503'), el('p', '', 'MERKEZ SUNUCU YANIT VERMİYOR'), el('p', '', 'Kodsuz damga serbest. Kâğıt kur bülteni gişedeki GENELGE defterinde.')));
    }
    function needCustomer(body) {
      if (cust() && cust().slip) return true;
      add(body, empty('Gişede dosyası açık müşteri yok. SIRADAKİ düğmesi gişededir.'));
      return false;
    }
    function searchBox(value, onGo, onInput) {
      const form = el('form', 'os-search'), input = el('input', 'os-input');
      input.dataset.key = 'search';
      input.placeholder = 'Kimlik No';
      input.maxLength = 14;
      input.value = value;
      input.addEventListener('input', () => onInput(input.value));
      const paste = btn('os-btn', 'YAPIŞTIR', () => {
        const c = OS().state.osClipboard;
        if (!c) return toast('Pano boş. Evraklardan bir alana tıklayın.');
        input.value = c.value;
        onInput(c.value);
        Audio.play('copy');
      });
      const go = btn('os-btn primary', 'SORGULA', () => {});
      go.type = 'submit';
      form.addEventListener('submit', e => { e.preventDefault(); onGo(input.value.trim()); });
      return add(form, input, paste, go);
    }
    function query(tc) {
      if (!tc) { Audio.play('denied'); return toast('Kimlik No boş.'); }
      ui.crmInput = tc;
      Audio.play('beep');
      clearTimeout(queryTimer);
      const done = () => {
        ui.crmBusy = false;
        ui.crmTc = tc;
        if (!Content.lookup(tc)) Audio.play('denied');
        refreshAll();
      };
      if (S().perks.vip) return done();
      ui.crmBusy = true;
      refreshAll();
      queryTimer = setTimeout(done, QUERY_MS);
    }
    function search(tc) { wm.open('customer_crm'); query(tc); }
    const isCurrent = () => !!(cust() && cust().file && ui.crmTc === cust().tcNo);
    /* İmza karşılaştırma: kayıtlı imza mavi, taranan fişteki imza kırmızı */
    const NO_SCAN = 'Karşılaştırılacak taranmış evrak yok.';
    function inked(sig, color) {
      const c = Art.signature(sig), x = c.getContext('2d');
      x.globalCompositeOperation = 'source-in';
      x.fillStyle = color;
      x.fillRect(0, 0, c.width, c.height);
      return c;
    }
    function signatures(file) {
      const c = cust(), scanned = c && c.slip ? c.slip.sig : null, ready = !!(file && scanned);
      const box = section('İMZA KARŞILAŞTIRMA');
      const toggle = text => btn('os-btn primary', text, () => {
        if (!ready) { ui.sigWarn = true; Audio.play('denied'); toast(NO_SCAN); }
        else { ui.sig = ui.sig === 'ust' ? 'yan' : 'ust'; Audio.play('paper'); }
        refreshAll();
      });
      if (!ready) return add(box, ui.sigWarn ? note('warn', NO_SCAN) : null, add(el('div', 'os-actions'), toggle('ÜST ÜSTE BİNDİR')));
      const over = ui.sig === 'ust';
      const pad = (sig, color, label, cls) => add(el('figure', 'sig-sheet ' + cls), inked(sig, color), el('figcaption', '', label));
      const reg = pad(file.regSig, '#1b6fd0', 'KAYITLI', 'reg'), doc = pad(scanned, '#d3213d', 'TARANAN FİŞ', 'scan');
      return add(box, add(el('div', 'sig-compare ' + (over ? 'over' : 'side')), reg, doc), add(el('div', 'os-actions'), toggle(over ? 'YAN YANA' : 'ÜST ÜSTE BİNDİR'),
        btn('os-btn danger', OS().state.matched.some(m => m.reasonId === 'IMZA' && m.fields.includes('crm.sig')) ? '⚑ KANIT DOSYADA' : '⚑ SAHTE İMZA KANITI EKLE', () => forgeryProof(file, scanned),
          OS().state.matched.some(m => m.reasonId === 'IMZA' && m.fields.includes('crm.sig')))));
    }
    function forgeryProof(file, scanned) {
      const fields = [['crm.sig', 'Kayıtlı imza', file.regSig.text, 'customer_crm'], ['slip.sig', 'Fişteki imza', scanned.text, 'doc_scanner']];
      const added = fields.filter(([key]) => !OS().isMarked(key));
      const found = [];
      added.forEach(([key, label, value, source]) => found.push(...OS().mark({ key, label, value, source }).matched));
      if (found.length) { Audio.play('match'); toast('✓ KANIT EŞLEŞTİ: ' + found[0].label, 3600); }
      else {                                  // imzalar tutuyor: tepside boş işaret bırakma
        added.forEach(([key, label, value, source]) => OS().mark({ key, label, value, source }));
        Audio.play('denied');
        toast('Kanıt oluşmadı: iki imza birbirini tutuyor.', 3000);
      }
      refreshAll();
    }
    function lockCustomer(body) {
      add(body, searchBox(ui.crmInput, query, v => { ui.crmInput = v; }));
      if (ui.crmBusy) { add(body, empty('SORGULANIYOR…')); return false; }
      if (!ui.crmTc) { add(body, empty('Kimlik No’yu Taranmış Evraklar’dan kopyalayıp yapıştırın ya da 🔍 simgesine basın.')); if (!cust() && body === wm.body('customer_crm')) add(body, signatures(null)); return false; }
      if (!Content.lookup(ui.crmTc)) { add(body, note('danger', 'KAYIT BULUNAMADI: ' + ui.crmTc)); return false; }
      return true;
    }

    /* ---------- uygulamalar ---------- */
    const apps = {
      doc_scanner(body) {
        const c = cust();
        if (!c) return add(body, empty('Tarayıcı camı boş. Müşteri gelince belgeler kendiliğinden taranır.'));
        const A = 'doc_scanner', id = c.idCard, sl = c.slip, inc = c.incomeDoc;
        const defs = [['id', 'Kimlik'], ['slip', sl && sl.type === 'doviz' ? 'Döviz Fişi' : 'İşlem Fişi']];
        if (inc) defs.push(['income', 'Gelir Belgesi']);
        if (c.bill) defs.push(['bill', 'Fatura']);
        if (c.box) defs.push(['box', 'Anahtar & Beyan']);
        if (c.notes.length) defs.push(['notes', 'Banknot']);
        if (!defs.some(d => d[0] === ui.doc)) ui.doc = 'id';
        add(body, tabs(ui.doc, defs, t => { ui.doc = t; }));
        const fake = (id && id.handmade) || (sl && sl.handmade) || c.notes.some(n => n.fake) || !!(c.bill && c.bill.fake);
        const uvText = !c.uvScanned ? '⚠ UV TARANMADI — Gişede UV ışıkla kontrol et' : fake ? '✖ UV TESPİTİ: SAHTE / TAHRİFATLI!' : '✓ UV DOĞRULANDI: TEMİZ';
        const uv = add(el('div', 'os-note os-uv ' + (!c.uvScanned ? 'warn' : fake ? 'danger' : 'ok')), el('span', '', uvText));
        if (c.uvScanned && fake) add(uv, flagButton('uv.result', 'UV sonucu', 'SAHTE', A));
        add(body, uv);
        const sig = s => add(el('div', 'os-sigbox'), Art.signature(s));
        if (ui.doc === 'id' && id) {
          add(body, add(el('div', 'os-photo'), Art.portrait(id.look, { size: 'kimlik' })),
            field('Ad Soyad', id.name, { app: A, key: 'id.name' }), field('Kimlik No', id.tcNo, { app: A, key: 'id.tcNo', search: true }),
            field('Son Geçerlilik', id.expiryText, { app: A, key: 'id.expiry' }), field('İmza', id.sig.text, { app: A, key: 'id.sig', node: sig(id.sig) }));
        } else if (ui.doc === 'slip' && sl) {
          add(body, field('İşlem', sl.typeLabel, { app: A }), field('Ad Soyad', sl.name, { app: A, key: 'slip.name' }),
            field('Kimlik No', sl.tcNo, { app: A, key: 'slip.tcNo', search: true }));
          if (sl.fx) {
            add(body, field('Miktar', dots(sl.fx.units) + ' ' + sl.fx.cur, { app: A }), field('Fişteki Kur', fixed(sl.fx.rate), { app: A, key: 'slip.rate' }),
              field('Fiş Toplamı', tl(sl.fx.total), { app: A, key: 'slip.total' }));
          } else if (sl.type !== 'kasa') add(body, field('Tutar', sl.amountText, { app: A, key: 'slip.amount' }));
          (sl.rows || []).forEach(r => add(body, field(r[0], r[1], { app: A })));
          if (sl.cashOut && sl.type !== 'cekme') add(body, field('Elden Ödenecek', tl(sl.cashOut), { app: A }));
          if (sl.term) add(body, field('Vade', sl.term + ' ay', { app: A, key: 'slip.term' }));
          if (sl.purpose) add(body, field('Amaç', sl.purpose, { app: A, key: 'slip.purpose' }));
          if (sl.qr !== undefined) add(body, field('Mor-App QR', sl.qr ? 'ONAYLI' : 'YOK', { app: A, key: 'slip.qr' }));
          add(body, field('İmza', sl.sig.text, { app: A, key: 'slip.sig', node: sig(sl.sig) }));
        } else if (ui.doc === 'income' && inc) {
          add(body, field('Ad Soyad', inc.name, { app: A }), field('İşveren', inc.employer, { app: A, key: 'income.employer' }),
            field('Beyan Geliri', inc.amountText, { app: A, key: 'income.declared' }), field('Dönem', inc.period, { app: A }));
        } else if (ui.doc === 'bill' && c.bill) {
          const b = c.bill;
          add(body, field('Tür', b.kind, { app: A }), field('Abone No', b.aboneNo, { app: A }), field('Ana Para', tl(b.base), { app: A }), field('Son Ödeme', b.dueText, { app: A }), field('Barkod', b.barcode, { app: A }));
        } else if (ui.doc === 'box' && c.box) {
          add(body, field('Kasa No', c.box.no, { app: A }), field('Anahtar Seri No', c.box.cardKey, { app: A, key: 'key.serial' }), ...c.box.declared.map((t, i) => field('Beyan ' + (i + 1), t, { app: A })));
        } else {
          const count = G().vault.state.counted;
          if (sl && G().bringsCash(c)) {
            add(body, count ? field('Makine Sayımı', tl(count.total), { app: A, key: 'count.result' }) : note('warn', '⚠ SAYILMADI — Kasa odasındaki makineden geçirin (S)'));
            const part = c.partial;
            if (part) add(body, note(part.answer === 'durust' ? 'ok' : 'danger', 'FLAG_PARTIAL_COUNTERFEIT · Toplam ' + tl(part.total) + ' = ' + tl(part.fake) + ' sahte + ' + tl(part.real) + ' gerçek.' + (part.answer === 'durust' ? ' Fiş düzeltildi.' : part.answer ? '' : ' Gişede müşteriye sorun.')));
            if (count && count.total !== sl.amount) add(body, note('danger', 'Fişte ' + sl.amountText + ', makinede ' + tl(count.total) + '.'));
          }
          c.notes.forEach((n, i) => add(body, field((i + 1) + (n.count === 100 ? '. deste' : n.count > 1 ? '. tutam' : '. banknot'), (n.count > 1 ? n.count + ' × ' : '') + n.value + (n.cur ? ' ' + n.cur : ' OBD') + ' · ' + n.serial, { app: A })));
        }
        if (OS().state.matched.length) add(body, section('EŞLEŞEN KANITLAR', ...OS().state.matched.map(m => el('div', 'os-evidence matched' + (m.severity === 'CRIME' ? ' crime' : ''), '✓ ' + m.label))));
      },

      customer_crm(body) {
        if (!lockCustomer(body)) return;
        const A = 'customer_crm';
        if (!isCurrent()) {
          const a = Content.lookup(ui.crmTc);
          return add(body, note('info', 'Bu kayıt gişedeki müşteriye ait değil.'), field('Ad Soyad', a.name, { app: A }), field('Kimlik No', a.tcNo, { app: A }),
            field('Bakiye', a.balanceText, { app: A }), field('Kredi Skoru', a.score, { app: A }), field('Kara Liste', a.blacklist ? 'KAYITLI' : 'TEMİZ', { app: A }), note('info', a.remark), signatures(null));
        }
        const c = cust(), f = c.file;
        add(body, tabs(ui.crm, [['kimlik', 'Kimlik & Kayıt'], ['hesap', 'Hesap & Teminat'], ['notlar', 'Ziyaret Notları (' + f.notes.length + ')']], t => { ui.crm = t; }));
        if (ui.crm === 'kimlik') {
          add(body, field('Kayıtlı Ad', f.regName, { app: A }), field('Kimlik No', c.tcNo, { app: A }), field('Kimlik Bitiş (kayıt)', f.regExpiryText, { app: A }),
            signatures(f),
            field('Mor-App Durumu', f.morApp, { app: A, key: 'crm.morApp' }), field('Kara Liste', f.blacklist ? 'KAYITLI' : 'TEMİZ', { app: A, key: 'crm.blacklist' }));
          if (f.morApp === 'ASLA KULLANMAZ') add(body, note('danger', 'Mor-App: ASLA KULLANMAZ. Israr etmeyiniz, camımız pahalı.'));
          if (f.blacklist) add(body, note('danger', f.blacklistNote || 'Kara listede kayıtlı.'));
        } else if (ui.crm === 'hesap') {
          add(body, add(el('div', 'os-grid3'), stat('Toplam', tl(f.balance)), stat('Bloke', tl(f.blocked), f.blocked ? 'danger' : ''), stat('Kullanılabilir', tl(f.available), 'ok')),
            field('Kullanılabilir Bakiye', tl(f.available), { app: A, key: 'crm.available' }), field('Bloke Tutar', tl(f.blocked), { app: A, key: 'crm.blocked' }),
            field('Kredi Skoru', f.score, { app: A, key: 'crm.score' }), field('Mevcut Aylık Borç', tl(f.debt), { app: A, key: 'crm.debt' }),
            field('Nakit Akışı', { LOW: 'ZAYIF', MID: 'ORTA', HIGH: 'GÜÇLÜ' }[f.cashflow], { app: A }));
        } else {
          f.notes.forEach(n => OS().discover(n.flagId));
          if (!f.notes.length) add(body, empty('Not yok. Önceki memur bu müşteriyi hatırlamak istememiş.'));
          f.notes.forEach(n => add(body, add(el('div', 'os-field' + (OS().isMarked('note:' + n.id) ? ' flagged' : '')), note(n.tone || 'info', n.text), flagButton('note:' + n.id, 'Ziyaret notu', n.text, A))));
        }
      },

      ledger_audit(body) {
        ui.ledgerSeen = true;
        if (!lockCustomer(body)) return;
        if (!isCurrent()) return add(body, note('info', 'Bu kişinin ekstresi için gişede hazır bulunması gerekir.'));
        const f = cust().file, inn = f.ledger.filter(r => r.amount > 0).reduce((s, r) => s + r.amount, 0), out = -f.ledger.filter(r => r.amount < 0).reduce((s, r) => s + r.amount, 0);
        const big = Math.max(inn, out, 1);
        add(body, add(el('div', 'os-grid3'), add(stat('30 gün giriş', '+' + dots(inn), 'ok'), meter(inn / big, 'ok')), add(stat('30 gün çıkış', '−' + dots(out), 'danger'), meter(out / big, 'danger')),
          stat('Net', (inn >= out ? '+' : '−') + dots(inn - out), inn >= out ? 'ok' : 'warn')),
          tabs(ui.ledgerFilter, [['hepsi', 'Hepsi'], ['giris', 'Girişler'], ['cikis', 'Çıkışlar']], t => { ui.ledgerFilter = t; }));
        const table = el('div', 'os-table');
        table.style.setProperty('--cols', '56px 76px 1fr 112px 34px');
        add(table, add(el('div', 'os-tr head'), ...['TARİH', 'TÜR', 'AÇIKLAMA', 'TUTAR OBD', ''].map((t, i) => el('span', i === 3 ? 'num' : '', t))));
        f.ledger.filter(r => ui.ledgerFilter === 'hepsi' || (ui.ledgerFilter === 'giris') === r.amount > 0).forEach(r => {
          const key = 'ledger:' + r.id;
          add(table, add(el('div', 'os-tr ' + (r.amount > 0 ? 'in' : 'out') + (OS().isMarked(key) ? ' flagged' : '')), el('span', '', r.date), el('span', '', r.kind), el('span', '', r.desc),
            el('span', '', (r.amount > 0 ? '+' : '−') + dots(r.amount)), flagButton(key, r.desc, r.amount, 'ledger_audit')));
        });
        add(body, table);
        if (f.blocked) add(body, note('warn', 'BLOKE ŞERHİ: ' + tl(f.blocked) + ' kullanıma kapalıdır.'));
      },

      obruk_mail(body) {
        const all = S().messages.slice().reverse();
        const count = ch => all.filter(m => m.channel === ch && !m.read).length;
        const label = (t, ch) => t + (count(ch) ? ' (' + count(ch) + ')' : '');
        add(body, tabs(ui.mail, [['gelen', label('Gelen', 'gelen')], ['genelge', label('Genelgeler', 'genelge')], ['sifreli', label('Şifreli Kanal', 'sifreli')], ['giden', 'Gönderilen']], t => { ui.mail = t; ui.mailSel = null; }));
        if (ui.mail === 'giden') {
          if (!S().sent.length) return add(body, empty('Henüz kimseye cevap yazmadınız. Akıllıca.'));
          return add(body, ...S().sent.map(m => section(clock(m.minute) + ' · ' + m.to, el('p', '', m.title + ' — ' + m.text), note('info', m.reply))));
        }
        const list = el('div', 'os-list'), view = el('div', 'os-mailbody');
        const items = all.filter(m => m.channel === ui.mail);
        if (ui.mail === 'genelge') {
          const c = S().dayInfo.circular;
          [c.absurd, c.morApp, c.fxClose].filter(Boolean).forEach(t => add(view, note('warn', t)));
        }
        items.forEach(m => add(list, btn('os-mail' + (m.read ? '' : ' unread') + (m.urgent ? ' urgent' : '') + (ui.mailSel === m.id ? ' sel' : ''), clock(m.minute) + ' · ' + m.from + '\n' + m.title, () => {
          ui.mailSel = m.id;
          m.read = true;
          Audio.play('click');
          refreshAll();
        })));
        const m = items.find(x => x.id === ui.mailSel);
        if (m) {
          view.replaceChildren(el('h4', '', m.title), el('p', 'os-from', 'Kimden: ' + m.from + ' · ' + clock(m.minute)), el('p', '', m.text));
          if (m.offer) {
            const act = (key, text, cls) => btn('os-btn ' + cls, text, () => {
              const fx = G().answerMail(m.id, key);
              if (fx) { Audio.play('beep'); toast(fx.reply, 4200); refreshAll(); }
            }, !!m.answered);
            add(view, add(el('div', 'os-actions'), act('kabul', 'KABUL', 'ok'), act('red', 'REDDET', ''), act('ihbar', 'MÜDÜRE İHBAR', 'danger')));
            if (m.answered) add(view, note('info', m.offer[m.answered].reply));
          }
        } else if (!view.childNodes.length) add(view, empty(items.length ? 'Okumak için bir ileti seçin.' : 'Bu kutu boş. Tadını çıkarın.'));
        add(body, add(el('div', 'os-mailsplit'), list, view));
      },

      vault_accounting(body) {
        const s = S(), t = s.today;
        add(body, tabs(ui.vault, [['gun', 'Günlük Performans'], ['bilanco', 'Bilanço Simülatörü'], ['ihtar', 'İhtar & Denetim']], x => { ui.vault = x; }));
        if (ui.vault === 'gun') {
          add(body, add(el('div', 'os-grid3'), stat('Müşteri', t.served), stat('Doğru işlem', t.correct, 'ok'), stat('Hata', t.mistakes, t.mistakes ? 'danger' : ''), stat('İşlem primi', money(t.bonus), 'ok'),
            stat('Diyalog geliri', money(t.special)), stat('Banka kârına katkı', money(s.bankProfit))), note('info', 'Kabul edilen teklif: ' + s.stats.offers + ' · Upsell: ' + s.stats.upsells + ' · Kapıyı çarpan: ' + s.stats.walkouts));
        } else if (ui.vault === 'bilanco') {
          const l = G().ledger(), table = el('div', 'os-table');
          table.style.setProperty('--cols', '1fr 130px');
          add(table, add(el('div', 'os-tr head'), el('span', '', 'KALEM'), el('span', 'num', 'OBD')), add(el('div', 'os-tr'), el('span', '', 'Sabahki bakiye'), el('span', 'num', dots(l.startCash))));
          l.income.forEach(i => add(table, add(el('div', 'os-tr in'), el('span', '', i.label), el('span', 'num', '+' + dots(i.amount)))));
          l.expenses.forEach(i => add(table, add(el('div', 'os-tr out'), el('span', '', i.label), el('span', 'num', '−' + dots(i.amount)))));
          add(body, table, stat('Şimdi 17:00 olsa', money(l.projected), l.projected < 0 ? 'danger' : 'ok'));
          if (l.projected < 0) add(body, note('danger', 'İFLAS UYARISI: Bu tempoyla akşam şube icrası sizinle tanışacak.'));
        } else {
          const risk = s.auditRisk;
          add(body, section('MÜFETTİŞ DENETİM RİSKİ: ' + pct(risk / 100), meter(risk / 100, risk > 50 ? 'danger' : risk > 20 ? 'warn' : 'ok'), note('info', 'Mesai sonunda bir kez zar atılır' + (s.perks.arkaKapi ? ' (Arka Kapı ile yarı risk)' : '') + '.')),
            section('İHTAR SİCİLİ ' + strikes(s.strikes)));
          if (!s.history.length) add(body, empty('Siciliniz temiz. Müdürlük bunu şüpheli buluyor.'));
          s.history.slice(0, 12).forEach(h => add(body, section('Gün ' + h.day + ' ' + clock(h.minute) + ' · ' + h.title, ...h.lines.map(x => el('p', '', x)), h.fine ? el('p', '', 'Kesinti: ' + money(h.fine)) : null)));
        }
      },

      credit_engine(body) {
        OS().state.intel = 0;
        if (!needCustomer(body)) return;
        const c = cust();
        const elsewhere = { doviz: 'Döviz işlemi Piyasa & Kur Monitörü’nden yürür.', yatirim: 'Yatırım talimatı ObrukBorsa’dan yürür.', vergi: 'Fatura ve vergi Vergi Portalı’ndan yürür.', kasa: 'Kasa ziyareti Kiralık Kasa uygulamasından yürür.' }[c.slip.type];
        if (elsewhere) return add(body, empty(elsewhere));
        if (!G().isComplex(c)) return add(body, empty('Basit nakit işlemi: kod gerekmez. Kontrol edip gişede damgalayın.'));
        if (c.offline) return add(body, note('warn', 'HATA 503 tutanağı: bu müşteride kod aranmaz, gişede damgalayın.'));
        if (!isCurrent()) return add(body, note('warn', 'Önce müşterinin sicilini sorgulayın.'), btn('os-btn primary', 'SİCİLİ SORGULA', () => search(c.tcNo)));
        const f = c.file, view = OS().known();
        const st = ui.studio || (ui.studio = { amount: c.requestedAmount, term: c.requestedTerm, packages: [], collateral: false });
        const asked = OS().quote({ amount: c.requestedAmount, term: c.requestedTerm });
        const min = S().rules.minScore || 500;
        const limit = Content.dtiLimit(c, S().rules), tight = limit < 0.55, easy = tight ? limit : 0.42;
        const kind = asked.dti <= Math.min(0.35, easy) ? 'ok' : asked.dti <= limit ? 'warn' : 'danger';

        const a = section('A · FİNANSAL DURUM & DTI', add(el('div', 'os-grid3'),
          stat('Beyan geliri', tl(f.declaredIncome)), stat('Doğrulanmış gelir', view.verified ? tl(view.income) : 'DOĞRULANMADI', view.verified ? 'ok' : 'warn'), stat('Mevcut borç / ay', tl(view.debt)),
          stat('Talep', tl(c.requestedAmount) + ' / ' + c.requestedTerm + ' ay'), stat('Yeni taksit', tl(asked.monthly)), stat('DTI', pct(asked.dti), kind)), meter(Math.min(1, asked.dti), kind, easy),
          tight ? note('warn', 'OKUL DÖNEMİ: bu dosyada DTI sınırı %38. Üstü karşı teklif ya da ret.') : el('p', 'os-dim', 'DTI: %35 altı upsell adayı · %42’ye kadar kabul · %55’e kadar karşı teklif · üstü yüksek batık.'),
          add(el('div', 'os-field'), el('span', 'osf-k', 'Kredi skoru ' + f.score + ' (eşik ' + min + ')'), meter(f.score / 1000, f.score < min ? 'danger' : f.score >= 780 ? 'ok' : 'warn', min / 1000)));
        const b = section('B · ROI & DİYALOG İSTİHBARATI', add(el('div', 'os-grid3'), stat('Temerrüt (PD)', pct(asked.pd), asked.pd > 0.55 ? 'danger' : asked.pd > 0.3 ? 'warn' : 'ok'),
          stat('Banka kârı (EV)', (asked.ev < 0 ? '−' : '+') + dots(asked.ev), asked.ev < 0 ? 'danger' : 'ok'), stat('Proje', view.roi === 'BATIK' ? 'BATIK / SPEKÜLATİF' : view.roi === 'SAGLAM' ? 'SAĞLAM' : 'BİLİNMİYOR', view.roi === 'BATIK' ? 'danger' : view.roi === 'SAGLAM' ? 'ok' : 'warn')),
          note(view.explanation ? 'info' : 'warn', view.explanation || 'Gişede amaç ve geri ödeme planını sorun; cevaplar buraya düşer. Geliri doğrulamak için belge ile ekstredeki satırı ⚑ işaretleyin.'));

        const tools = tabs(ui.tool, [['APPROVE', '1 Standart Onay'], ['COUNTER', '2 Karşı Teklif'], ['UPSELL', '3 Upsell'], ['REJECT', '4 Resmi Red']], t => {
          ui.tool = t;
          ui.studio = { amount: t === 'COUNTER' ? Math.max(1000, Math.round(c.requestedAmount * 0.8 / 1000) * 1000) : c.requestedAmount, term: t === 'COUNTER' ? Math.min(F.TERM_MAX, c.requestedTerm + 6) : c.requestedTerm, packages: [], collateral: false };
        });
        const panel = el('section', 'os-sec os-studio');
        if (ui.tool === 'APPROVE') {
          add(panel, el('p', '', 'Talep edilen koşullarla onay: ' + tl(c.requestedAmount) + ' / ' + c.requestedTerm + ' ay.'), stat('Tahmini prim', '+' + dots(Content.ECON.complexBonus), 'ok'),
            btn('os-btn ok', 'ONAY KODU ÜRET →', () => makeOffer('APPROVE')));
        } else if (ui.tool === 'REJECT') {
          const grid = el('div', 'os-grid2');
          F.REASONS.forEach(r => add(grid, reasonButton(r, ui.reason === r.id, () => { ui.reason = r.id; })));
          add(panel, el('p', '', 'Gerekçe gerçek hatayla uyuşmalı. Yanlış gerekçe: ' + money(Content.ECON.wrongReasonFine) + ', tekrarında ihtar.'), grid,
            btn('os-btn danger', 'RED KODU ÜRET →', () => makeReject(ui.reason), !ui.reason));
        } else studio(panel, ui.tool, st);
        add(body, a, b, section('C · KARAR ARACI', tools), panel, codeCard());
      },

      faction_net(body) {
        const s = S(), grid = el('div', 'os-grid3');
        Object.keys(Content.FACTIONS).forEach(id => {
          const info = Content.FACTIONS[id], box = el('div', 'os-fac');
          box.dataset.f = id;
          add(box, el('h4', '', info.name + ' ' + s.factions[id]), el('p', 'os-dim', info.motto), meter(s.factions[id] / 100, ''));
          Content.PERKS.filter(k => k.faction === id).forEach(k => {
            const open = !!s.perks[k.id], wait = G().perkCooldown(k.id);
            const perk = add(el('div', 'os-perk ' + (!open ? 'locked' : wait ? 'cooling' : 'open')), el('b', '', 'Sv.' + k.level + ' ' + k.name + (open ? '' : ' · ' + Content.PERK_LEVELS[k.level - 1] + ' puan')), el('p', '', k.desc));
            if (open && k.active) {
              const use = (text, target) => add(perk, btn('os-btn primary', wait ? wait + ' GÜN SONRA' : text, () => { if (G().usePerk(k.id, target)) refreshAll(); }, !G().canUsePerk(k.id)));
              if (k.id === 'ifsa' && !wait && s.rules.absurd && s.rules.morApp) { use('KIYAFETİ İPTAL ET', 'absurd'); use('MOR-APP’İ İPTAL ET', 'morApp'); } else use('KULLAN');
            }
            add(box, perk);
          });
          add(grid, box);
        });
        add(body, grid, section('İTİBAR GÜNLÜĞÜ', ...(s.reputation.length ? s.reputation.slice(0, 10).map(r => el('p', '', 'Gün ' + r.day + ' ' + clock(r.minute) + ' · ' + Content.FACTIONS[r.faction].short + ' ' + (r.delta > 0 ? '+' : '') + r.delta + (r.why ? ' · ' + r.why : ''))) : [empty('Henüz kimse sizi umursamıyor.')])));
      },

      fx_market(body) {
        ui.fxSeen = true;
        const s = S(), info = Content.getFx(s.day), c = cust(), slip = c && c.slip && c.slip.fx;
        add(body, tabs(ui.fxCur, Object.keys(info).map(k => [k, k + ' ' + fixed(G().fxRate(k))]), t => { ui.fxCur = t; }));
        const live = G().fxRate(ui.fxCur);
        add(body, add(el('div', 'os-grid3'), stat(info[ui.fxCur].name, fixed(live), s.fxSpike > 1 ? 'danger' : 'ok'), stat('Açılış', fixed(Content.fxRate(s.day, ui.fxCur, 540, 1))), stat('Saat', clock(s.minute))), chart(ui.fxCur));
        add(body, field('Canlı kur (' + ui.fxCur + ')', fixed(live), { app: 'fx_market', key: slip && slip.cur === ui.fxCur ? 'fx.live' : null }));
        if (s.rules.fxCloseAt) add(body, note(s.minute >= s.rules.fxCloseAt ? 'danger' : 'warn', 'Genelge: ' + clock(s.rules.fxCloseAt) + ' sonrası gelen döviz talepleri kapalıdır.'));
        if (!slip) return add(body, empty('Gişede döviz işlemi yok. Grafik bedava izlenebilir.'));
        const input = (key, label) => {
          const i = el('input', 'os-input');
          i.dataset.key = key;
          i.value = ui[key];
          i.placeholder = label;
          i.addEventListener('input', () => { ui[key] = i.value; verify(); });
          return add(el('label', 'os-inline'), el('span', '', label), i);
        };
        const out = el('div', 'os-note info');
        function verify() {
          const units = parseNum(ui.fxUnits), rate = parseNum(ui.fxRate);
          if (!units || !rate) { out.className = 'os-note info'; out.textContent = 'Fişteki miktarı ve kuru girin; canlı kurla farkı hesaplansın.'; return; }
          const diff = rate / live - 1, bad = Math.abs(diff) > F.FX_TOLERANCE;
          out.className = 'os-note ' + (bad ? 'danger' : 'ok');
          out.textContent = 'Kur farkı ' + (diff >= 0 ? '+' : '−') + '%' + Math.abs(diff * 100).toFixed(1).replace('.', ',') + (bad ? ' (sınır %2: UYGUNSUZ)' : ' (sınır %2: uygun)') + ' · Fişe göre toplam: ' + tl(Math.round(units * rate));
        }
        verify();
        add(body, section('FİŞ DOĞRULAYICI', add(el('div', 'os-grid3'), input('fxUnits', 'Miktar'), input('fxRate', 'Fişteki kur'),
          btn('os-btn', 'FİŞTEN AKTAR', () => { ui.fxCur = slip.cur; ui.fxUnits = String(slip.units); ui.fxRate = fixed(slip.rate); Audio.play('copy'); refreshAll(); })), out,
          btn('os-btn ok', 'DÖVİZ ONAY KODU ÜRET →', () => {
            const code = OS().createFx(ui.fxCur, parseNum(ui.fxUnits));
            if (!code) return toast('Önce miktarı girin.');
            made(code);
          })));
        const grid = el('div', 'os-grid2');
        F.FX_REASONS.concat(F.REASONS.filter(r => ['KIMLIK', 'IMZA', 'GENELGE'].includes(r.id))).forEach(r => add(grid, reasonButton(r, ui.fxReason === r.id, () => { ui.fxReason = r.id; })));
        add(body, section('RESMİ RED', grid, btn('os-btn danger', 'RED KODU ÜRET →', () => makeReject(ui.fxReason), !ui.fxReason)), codeCard());
      },

      compliance_db(body) {
        add(body, tabs(ui.comp, [['masak', 'MASAK-404 & Kara Liste'], ['cek', 'Çek & İcra Geçmişi'], ['ihbar', 'Sessiz İhbar']], t => { ui.comp = t; }));
        if (ui.comp === 'ihbar') {
          const os = OS(), proof = os.state.matched.filter(m => m.severity === 'CRIME');
          add(body, el('p', '', 'Sahtecilik ya da kara para kanıtı gerekir; öteki kusurlar yalnız ret konusudur. İhbar sonrası gişedeki GÜVENLİK düğmesi +%50 ödül getirir.'), ...proof.map(m => el('div', 'os-evidence matched' + (m.severity === 'CRIME' ? ' crime' : ''), m.label)));
          if (!proof.length) add(body, empty('Kanıt tepsisi boş.'));
          return add(body, btn('os-btn danger', os.state.silentReportFiled ? 'İHBAR GÖNDERİLDİ' : 'SESSİZ GÜVENLİK İHBARI GÖNDER', () => {
            if (os.fileReport()) { Audio.play('match'); toast('Güvenlik sessizce yaklaşıyor. Gişede GÜVENLİK düğmesine basın.', 3600); refreshAll(); }
          }, !os.canReport() || os.state.silentReportFiled));
        }
        if (!lockCustomer(body)) return;
        const a = Content.lookup(ui.crmTc), f = isCurrent() ? cust().file : null;
        if (ui.comp === 'masak') {
          const bad = f ? f.blacklist : a.blacklist;
          add(body, field('Ad Soyad', a.name, { app: 'compliance_db' }), field('Kara Liste', bad ? 'KAYITLI' : 'TEMİZ', { app: 'compliance_db', key: f ? 'crm.blacklist' : null }),
            note(bad ? 'danger' : 'ok', bad ? (f && f.blacklistNote) || a.remark : 'MASAK-404 taraması temiz. Yine de bakışları not edildi.'));
        } else if (!f) add(body, note('info', 'Çek ve icra dosyası için kişinin gişede olması gerekir.'));
        else if (!f.checks.length) add(body, empty('Karşılıksız çek ya da icra kaydı yok.'));
        else f.checks.forEach((k, i) => add(body, add(el('div', 'os-field' + (OS().isMarked('check:' + i) ? ' flagged' : '')), note(k.bad ? 'danger' : 'info', k.date + ' · ' + k.text), flagButton('check:' + i, 'Çek/İcra kaydı', k.text, 'compliance_db'))));
      },

      obruk_notes(body) {
        add(body, tabs(ui.notes, [['kanit', '⚑ Müşteri Kanıtları'], ['not', 'Kişisel Notlar']], t => { ui.notes = t; }));
        if (ui.notes === 'kanit') {
          const st = OS().state;
          if (!st.evidenceTray.length) add(body, empty('Kanıt tepsisi boş. Belgelerdeki ve ekstredeki ⚑ düğmelerini kullanın.'));
          st.matched.forEach(m => add(body, el('div', 'os-evidence matched' + (m.severity === 'CRIME' ? ' crime' : ''), '✓ ' + m.label)));
          st.evidenceTray.forEach(e => add(body, el('div', 'os-evidence' + (e.matched ? ' matched' : ''), '⚑ ' + e.label + ': ' + e.value)));
          return;
        }
        const area = el('textarea', 'os-notes');
        area.dataset.key = 'notes';
        area.placeholder = 'Müdüre söylenmeyecek şeyler…';
        try { area.value = localStorage.getItem(NOTES_KEY) || ''; } catch (e) { /* depolama kapalı */ }
        area.addEventListener('input', () => { try { localStorage.setItem(NOTES_KEY, area.value); } catch (e) { /* depolama kapalı */ } });
        add(body, area);
      }
    };

    const kit = {
      el, add, btn, field, section, note, empty, tabs, stat, meter, tl, dots, money, pct, clock, parseNum, toast, flagButton, reasonButton, makeReject, codeCard, made, openApp, Audio, Content,
      ui: () => ui, G, S, OS, cust, refresh: refreshAll, icons: () => renderIcons(), meta: host.meta
    };
    const v3 = FVD.OSApps3.create(kit);
    kit.personalTab = v3.personalTab;
    kit.buyButton = v3.buyButton;
    Object.assign(apps, FVD.OSApps2.create(kit), v3, FVD.OSApps4.create(kit));

    function reasonButton(r, selected, pick) {
      const proven = OS().state.matched.some(m => m.reasonId === r.id);
      return btn('os-reason' + (selected ? ' sel' : '') + (proven ? ' proven' : ''), r.name, () => { pick(); Audio.play('click'); refreshAll(); });
    }
    function studio(panel, type, st) {
      const c = cust(), up = type === 'UPSELL', out = el('div', 'os-grid3'), go = btn('os-btn ' + (up ? 'primary' : 'warn'), '', () => makeOffer(type, st));
      const range = (label, min, max, step, value, fmt, set) => {
        const box = el('div', 'os-range'), input = el('input'), o = el('output', '', fmt(value));
        Object.assign(input, { type: 'range', min, max, step });
        input.value = value;
        input.dataset.key = 'r' + label;
        input.addEventListener('input', () => { set(Number(input.value)); o.textContent = fmt(Number(input.value)); update(); });
        return add(box, el('label', '', label), input, o);
      };
      const check = (label, on, set) => {
        const box = el('label', 'os-check'), i = el('input');
        i.type = 'checkbox';
        i.checked = on;
        i.addEventListener('change', () => { set(i.checked); Audio.play('click'); update(); });
        return add(box, i, el('span', '', label));
      };
      const step = c.requestedAmount >= 50000 ? 1000 : 500, req = c.requestedAmount;
      function update() {
        const q = OS().quote(st), chance = up ? q.upsellChance : q.counterChance;
        out.replaceChildren(stat('Yeni taksit', tl(q.monthly)), stat('Yeni DTI', pct(q.dti), q.dti <= Math.min(0.42, Content.dtiLimit(c, S().rules)) ? 'ok' : q.dti <= Content.dtiLimit(c, S().rules) ? 'warn' : 'danger'), stat('PD', pct(q.pd), q.pd > 0.55 ? 'danger' : q.pd > 0.3 ? 'warn' : 'ok'),
          stat('Banka kârı (EV)', (q.ev < 0 ? '−' : '+') + dots(q.ev), q.ev < 0 ? 'danger' : 'ok'), stat('Kabul şansı (sakinse)', pct(chance), chance > 0.6 ? 'ok' : chance > 0.35 ? 'warn' : 'danger'), stat('Tahmini prim', '+' + dots(up ? q.upsellBonus : q.counterBonus), 'ok'));
        go.textContent = (up ? 'UPSELL' : 'KARŞI TEKLİF') + ' OLUŞTUR: ' + tl(st.amount) + ' / ' + st.term + ' ay →';
        go.disabled = up ? st.amount <= req && !st.packages.length : st.amount === req && st.term === c.requestedTerm && !st.collateral;
        if (hint) hint.textContent = up ? 'Müşteri uygunluğu: ' + { HIGH: 'YÜKSEK', MEDIUM: 'ORTA', LOW: 'DÜŞÜK (ters teper)', HOSTILE: 'DÜŞMANCA (denemeyin)' }[q.eligibility] : 'Bu vadede güvenli limit: ' + tl(q.safe) + '.';
      }
      const hint = el('p', 'os-dim');
      add(panel, up ? range('Tutar', req, Math.round(req * 1.6 / step) * step, step, st.amount, tl, v => { st.amount = v; }) : range('Tutar', Math.max(step, Math.round(req * 0.3 / step) * step), req, step, st.amount, tl, v => { st.amount = v; }),
        range('Vade', F.TERM_MIN, F.TERM_MAX, 1, st.term, v => v + ' ay', v => { st.term = v; }));
      if (up) F.PACKAGES.forEach(p => add(panel, check(p.name + ' (+' + p.commission + ' prim)', st.packages.includes(p.id), on => { st.packages = st.packages.filter(x => x !== p.id).concat(on ? [p.id] : []); })));
      else add(panel, check('Kefil / rehin iste (riski düşürür, kabul şansını azaltır)', st.collateral, on => { st.collateral = on; }));
      add(panel, hint, out, go);
      update();
    }
    function made(code) {
      Audio.play('code');
      toast((code.type === 'COUNTER' || code.type === 'UPSELL' ? 'TEKLİF HAZIR: ' : 'KOD HAZIR: ') + code.code + '. TAB ile gişeye dönün.', 3200);
      refreshAll();
    }
    function makeOffer(type, st) { const code = OS().createOffer(type, st); if (code) made(code); }
    function makeReject(reason) { const code = OS().createReject(reason); if (code) made(code); }
    function codeCard() {
      const code = OS().state.activeDecisionCode;
      if (!code) return note('warn', 'Bu işlem için henüz kod üretilmedi.');
      return note(code.invalidReason ? 'danger' : code.type === 'REJECT' ? 'warn' : 'ok', 'AKTİF: ' + code.code + (code.invalidReason ? ' — ' + code.invalidReason : code.status === 'ACCEPTED' ? ' — müşteri kabul etti' : (code.type === 'COUNTER' || code.type === 'UPSELL') ? ' — gişede müşteriye sunun' : ' — damgaya hazır'));
    }
    function chart(cur) {
      const cv = el('canvas', 'os-chart'), s = S(), W = 320, H = 90;
      cv.width = W;
      cv.height = H;
      const x = cv.getContext('2d'), pts = [];
      for (let m = 540; m <= s.minute; m += 4) pts.push(Content.fxRate(s.day, cur, m, s.fxSpikeAt != null && m >= s.fxSpikeAt ? s.fxSpike : 1));
      pts.push(G().fxRate(cur));
      const lo = Math.min(...pts) * 0.995, hi = Math.max(...pts) * 1.005;
      x.fillStyle = '#12151B';
      x.fillRect(0, 0, W, H);
      x.fillStyle = '#262C38';
      for (let i = 1; i < 4; i++) x.fillRect(0, Math.round(H * i / 4), W, 1);
      x.fillStyle = s.fxSpike > 1 ? '#E04848' : '#2FA84F';
      let prev = null;
      pts.forEach((p, i) => {
        const px = Math.round(i / Math.max(1, pts.length - 1) * (W - 4)), py = Math.round(H - 4 - (p - lo) / (hi - lo || 1) * (H - 8));
        if (prev != null) x.fillRect(px, Math.min(prev, py), 2, Math.abs(prev - py) + 2);
        x.fillRect(px, py, 3, 2);
        prev = py;
      });
      return cv;
    }

    /* ---------- kabuk ---------- */
    function openApp(id) {
      const app = OSLogic.APPS.find(a => a.id === id);
      if (S().day < app.day) { Audio.play('denied'); return toast('Merkez Şube Yetkisi Gün ' + app.day + '’te tanımlanacak.'); }
      seenApps.add(id);
      Audio.play('click');
      wm.open(id);
      renderIcons();
    }
    function unread() { return S().messages.filter(m => !m.read).length; }
    const freshNews = () => G().market.visible(S().minute, OS().state.serverOutage503).filter(n => !n.read).length;
    const WORK = { invest_desk: 'yatirim', tax_portal: 'vergi', safe_vault_os: 'kasa' };      // gişedeki iş hangi uygulamada
    function renderIcons() {
      const s = S();
      icons.replaceChildren(...OSLogic.APPS.map((a, i) => {
        const locked = s.day < a.day, fresh = !locked && a.day > 1 && !seenApps.has(a.id);
        const b = btn('os-icon' + (locked ? ' locked' : '') + (wm.isOpen(a.id) ? ' open' : '') + (fresh ? ' new' : ''), '', () => openApp(a.id));
        b.dataset.app = a.id;
        b.title = locked ? 'Merkez Şube Yetkisi Gün ' + a.day + '’te tanımlanacak.' : a.title + ' ' + (i < 10 ? '(Alt+' + ((i + 1) % 10) + ')' : '');
        add(b, Art.icon(a.id), el('span', 'os-icon-label', locked ? 'GÜN ' + a.day : a.label));
        const badge = (text, cls) => add(b, el('span', 'os-badge' + (cls ? ' ' + cls : ''), text));
        if (a.id === 'obruk_mail' && unread()) badge(unread(), 'red');
        else if (a.id === 'ledger_audit' && cust() && cust().slip && !ui.ledgerSeen) badge('•', 'blue');
        else if (a.id === 'credit_engine' && !locked && OS().state.intel) badge('•', 'blue');
        else if (a.id === 'fx_market' && !locked && !ui.fxSeen) badge('!', 'red');
        else if (a.id === 'obruk_news' && !locked && freshNews()) badge(freshNews(), 'red');
        else if (a.id === 'branch_tree' && !locked && s.yp >= 1 && FVD.Branch.TREE.some(t => { const n = G().hq.nextNode(t.id); return n && s.yp >= n.yp && s.cash >= n.cash; })) badge('+', '');
        else if (a.id === 'boardroom_app' && !locked && (s.hq.scandal || (s.hq.vote && !s.hq.vote.result))) badge('!', 'red');
        else if (WORK[a.id] && !locked && cust() && cust().slip && cust().slip.type === WORK[a.id] && !OS().state.activeDecisionCode) badge('•', 'blue');
        return b;
      }));
    }
    function renderWidget() {
      const s = S(), c = s.dayInfo.circular;
      const rules = [s.rules.absurd && c.absurd, s.rules.morApp && c.morApp, s.rules.fxCloseAt && c.fxClose].filter(Boolean);
      const link = (text, fn, title) => Object.assign(btn('osw-link', text, fn), { title });
      const pop = add(el('div', 'osw-pop hidden'), ...(rules.length ? rules.map(t => el('p', '', t)) : [el('p', '', 'Bugün absürt genelge yok. Yarın telafi edilir.')]), s.rules.minScore ? el('p', '', 'Asgari kredi skoru: ' + s.rules.minScore) : null);
      widget.replaceChildren(
        add(el('div', 'osw-row'), el('span', '', 'GÜN ' + String(s.day).padStart(2, '0') + ' · ' + clock(s.minute)), el('span', 'osw-paused', '⏸ DURAKLATILDI')),
        add(el('div', 'osw-row'), el('span', '', money(s.cash)), el('span', '', 'İHTAR ' + strikes(s.strikes))),
        add(el('div', 'osw-row'), link('✉ ' + unread(), () => openApp('obruk_mail'), 'ObrukMail'), link('⚖ ' + rules.length + ' Genelge', () => pop.classList.toggle('hidden'), 'Günün genelgeleri'),
          link('⚑ ' + OS().state.evidenceTray.length, () => { ui.notes = 'kanit'; openApp('obruk_notes'); }, 'Kanıt panosu'), pop));
    }
    const codeSlot = Object.assign(btn('hidden', '', () => { Audio.play('click'); codeCardBox.classList.toggle('hidden'); }), { id: 'os-code', title: 'Kod özeti' });
    const codeCardBox = el('div', 'hidden');
    codeCardBox.id = 'os-codecard';
    root.append(codeCardBox);
    add(taskbar, Object.assign(btn('', '◉ OBRUK', () => startMenu.classList.toggle('hidden')), { id: 'os-start' }), tasks,
      codeSlot, Object.assign(btn('', '← GİŞEYE DÖN (TAB)', () => host.onExit()), { id: 'os-back' }));
    function renderCode() {
      const c = OS().state.activeDecisionCode;
      if (!c) codeCardBox.classList.add('hidden');
      codeSlot.className = c ? (c.invalidReason ? 'invalid' : c.type === 'REJECT' ? 'reject' : c.type === 'COUNTER' || c.type === 'UPSELL' ? 'offer' : 'ready') : 'hidden';
      if (!c) return;
      const p = c.payload, offer = c.type === 'COUNTER' || c.type === 'UPSELL';
      codeSlot.textContent = c.code + (c.invalidReason ? ' ✖' : '');
      const kind = { APPROVE: 'Standart onay', COUNTER: 'Karşı teklif', UPSELL: 'Upsell', FX: 'Döviz onayı', REJECT: 'Resmi red', INVEST: 'Yatırım sertifikası', TAX: 'Tahsilat makbuzu', SAFE: 'Kasa erişimi' }[c.type];
      const rows = [['Tür', kind]];
      if (c.type === 'FX') rows.push(['Miktar', dots(p.units) + ' ' + p.cur], ['Kur', fixed(p.rate)], ['Toplam', tl(p.total)]);
      else if (c.type === 'INVEST') rows.push(['Tutar', tl(p.amount)], ['Risk', Math.round(p.risk) + ' / 100'], ['Dağılım', Object.keys(p.alloc).map(id => FVD.Market.byId(id).ticker).join(', ')]);
      else if (c.type === 'TAX') rows.push(['Vergi', p.kind], ['Tahsilat', tl(p.amount)]);
      else if (c.type === 'SAFE') rows.push(['Kasa', p.box], ['X-Ray', p.scanned ? 'TARANDI' : 'ATLANDI']);
      else if (c.type === 'REJECT') rows.push(['Gerekçe', F.reason(p.rejectReasonId).name], ['Kanıt', p.proven ? 'VAR' : 'YOK']);
      else if (!c.auto) rows.push(['Tutar', tl(p.amount)], ['Vade', p.termMonths + ' ay'], ['Taksit', tl(p.monthlyPayment)], ['DTI', pct(p.dti)], ['Tahmini prim', '+' + dots(p.estimatedBonus)]);
      rows.push(['Durum', c.invalidReason || (offer && c.status !== 'ACCEPTED' ? 'Gişede müşteriye sunun' : 'Damgaya hazır')]);
      codeCardBox.replaceChildren(el('h4', '', c.code), ...rows.map(([k, v]) => add(el('p', ''), el('span', '', k), el('b', '', v))));
    }
    function renderStart() {
      startMenu.replaceChildren(el('h4', '', 'ObrukOS v3.0 (yama 4.04)'), ...OSLogic.APPS.filter(a => S().day >= a.day).map(a => btn('os-btn', a.title, () => { startMenu.classList.add('hidden'); openApp(a.id); })),
        el('p', 'os-dim os-build', 'Mor Obruk Bankası ' + Content.GAME_VERSION),
        el('p', 'os-dim', 'TAB gişe · Alt+1..9 uygulama · ESC pencereyi kapat'), btn('os-btn', host.soundOn() ? 'Ses: açık' : 'Ses: kapalı', () => { host.sound(); renderStart(); }));
    }
    function refreshAll() {
      renderIcons();
      renderWidget();
      renderCode();
      wm.refresh();
    }

    function show() {
      root.classList.remove('hidden');
      startMenu.classList.add('hidden');
      codeCardBox.classList.add('hidden');
      renderStart();
      const c = cust();
      if (c && c.slip && S().upgrades.autoTc && !ui.crmTc) { ui.crmTc = ui.crmInput = c.tcNo; }
      if (!wm.visible().length) {
        wm.open('doc_scanner');
        if (c && c.slip) wm.open('customer_crm');
      }
      refreshAll();
    }
    function hide() { root.classList.add('hidden'); toastBox.classList.add('hidden'); }
    function newCustomer() {
      clearTimeout(queryTimer);
      freshUi();
    }
    function reset() {                    // yeni oyun
      clearTimeout(queryTimer);
      ui = null;
      freshUi();
      ['credit_engine', 'faction_net', 'fx_market', 'compliance_db', 'invest_desk', 'obruk_news', 'insurance_hub', 'tax_portal', 'safe_vault_os', 'life_market', 'branch_tree', 'bank_contracts', 'boardroom_app'].forEach(id => seenApps.delete(id));
      OSLogic.APPS.forEach(a => wm.close(a.id));
    }
    function key(e) {                     // true: tuş tüketildi
      if (e.altKey && /^[0-9]$/.test(e.key)) { openApp(OSLogic.APPS[(Number(e.key) + 9) % 10].id); return true; }
      if (e.key === 'Escape') { if (!wm.closeActive()) host.onExit(); return true; }
      return false;
    }
    freshUi();
    return { show, hide, reset, newCustomer, refresh: () => { if (!root.classList.contains('hidden')) refreshAll(); }, key, openApp, unread, freshNews, copy, wm, tab: (key, value) => { ui[key] = value; },
      checked: () => isCurrent() && !ui.crmBusy && (wm.isOpen('customer_crm') || wm.isOpen('ledger_audit')), spike: () => { ui.fxSeen = false; }, prefill: tc => { ui.crmInput = tc; } };
  }

  FVD.ObrukOS = { create };
})();
