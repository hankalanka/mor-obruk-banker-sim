/* MOR OBRUK BANKASI — ObrukOS v2.0 uygulamaları: Borsa, Haber, Sigorta, Vergi, Kiralık Kasa, Kariyer (OBRUK_OS_V2_APPS)
   k: obrukOS.js'in ortak bileşenleri. Mantık market.js, bankOps.js, career.js ve osLogic.js'tedir; burası yalnız çizer. */
(function () {
  'use strict';
  const FVD = globalThis.FVD;
  const SCAN_MS = 1100;

  function create(k) {
    const { el, add, btn, field, section, note, empty, tabs, stat, meter, tl, dots, money, pct, clock, Audio } = k;
    const M = FVD.Market, B = FVD.BankOps, F = FVD.Finance;
    const S = k.S, OS = k.OS, G = k.G, cust = k.cust, ui = k.ui, refresh = k.refresh;
    const signedPct = (r) => (r < 0 ? '−' : '+') + '%' + Math.abs(r * 100).toFixed(1).replace('.', ',');
    const tone = (r) => (r > 0.0005 ? 'ok' : r < -0.0005 ? 'danger' : '');
    const arrow = (r) => (r > 0.0005 ? '▲' : r < -0.0005 ? '▼' : '■');
    const news = () => G().market.visible(S().minute, OS().state.serverOutage503);
    const day = () => S().day;
    let scanTimer = 0;

    /* Resmi ret kutusu: gerekçeler işlem türüne göre */
    function rejectBox(ids) {
      const grid = el('div', 'os-grid2'), u = ui();
      ids.map(F.reason).forEach((r) => add(grid, k.reasonButton(r, u.opReason === r.id, () => { u.opReason = r.id; })));
      return section('RESMİ RED', grid, btn('os-btn danger', 'RED KODU ÜRET →', () => k.makeReject(u.opReason), !u.opReason));
    }
    function input(key, label, onInput) {
      const i = el('input', 'os-input'), u = ui();
      i.dataset.key = key;
      i.value = u[key];
      i.placeholder = label;
      i.addEventListener('input', () => { u[key] = i.value; if (onInput) onInput(); });
      return add(el('label', 'os-inline'), el('span', '', label), i);
    }

    /* ---------- ObrukBorsa ---------- */
    function weekChart(inst) {
      const cv = el('canvas', 'os-chart'), W = 330, H = 120, x = cv.getContext('2d'), pts = G().market.state.history[inst.id];
      cv.width = W;
      cv.height = H;
      const lo = Math.min(...pts) * 0.96, hi = Math.max(...pts) * 1.04, px = (i) => Math.round(8 + i / (pts.length - 1) * (W - 20)), py = (v) => Math.round(H - 14 - (v - lo) / (hi - lo || 1) * (H - 24));
      x.fillStyle = '#12151B';
      x.fillRect(0, 0, W, H);
      x.fillStyle = '#262C38';
      for (let i = 1; i < 4; i++) x.fillRect(0, Math.round(H * i / 4), W, 1);
      pts.forEach((v, i) => x.fillRect(px(i), H - 8, 2, 4));
      x.fillStyle = inst.color;
      for (let i = 1; i < pts.length; i++) {                         // piksel çizgi: 2 px adımlarla
        const n = Math.ceil((px(i) - px(i - 1)) / 2);
        for (let j = 0; j <= n; j++) x.fillRect(px(i - 1) + Math.round(j / n * (px(i) - px(i - 1))), py(pts[i - 1] + (pts[i] - pts[i - 1]) * j / n), 3, 3);
      }
      pts.forEach((v, i) => { x.fillStyle = i === pts.length - 1 ? '#fff' : inst.color; x.fillRect(px(i) - 2, py(v) - 2, 7, 7); });
      cv.title = inst.name + ', son yedi kapanış';
      return cv;
    }
    function investorStrip(c) {
      const inv = c && c.invest;
      if (!inv) return note('info', 'Gişede yatırım talimatı yok. Piyasa bedava izlenir.');
      const known = OS().state.reveals.riskProfile, days = OS().state.reveals.maturity, p = known && M.PROFILES[known];
      return add(el('div', 'inv-strip'), stat('Yatırımcı', c.name), stat('Bütçe', tl(c.requestedAmount)), stat('Risk profili', p ? p.label + ' · en çok ' + p.max : '? SORULMADI', p ? 'ok' : 'warn'),
        stat('Vade', days ? days + ' gün sonra dönüş' : '? sorulmadı', days ? '' : 'warn'));
    }
    const alloc = () => { const u = ui(); return u.invest || (u.invest = { pct: {}, insure: false }); };
    const share = (a) => Object.keys(a.pct).reduce((t, id) => t + a.pct[id], 0);
    const toMoney = (a, budget) => Object.fromEntries(Object.entries(a.pct).filter((e) => e[1] > 0).map(([id, p]) => [id, Math.round(budget * p / 100)]));

    function marketTab(body) {
      const u = ui(), st = G().market.state, list = el('div', 'inv-list'), inst = M.byId(u.inst), today = news();
      M.INSTRUMENTS.forEach((i) => {
        const r = st.last[i.id], row = btn('inv-row' + (i.id === u.inst ? ' sel' : ''), '', () => { u.inst = i.id; Audio.play('click'); refresh(); });
        add(list, add(row, el('b', '', i.ticker), el('span', 'inv-name', i.name), el('span', '', st.prices[i.id].toFixed(2).replace('.', ',')), el('span', 'inv-ch ' + tone(r), arrow(r) + ' ' + signedPct(r)),
          el('span', 'inv-news', today.some((n) => n.inst === i.id) ? '▣' : '')));
      });
      const mine = today.filter((n) => n.inst === inst.id), side = el('div', 'inv-side');
      add(side, el('h4', '', inst.ticker + ' · ' + inst.name), weekChart(inst), add(el('div', 'os-grid2'), stat('Risk puanı', inst.risk + ' / 100', inst.risk <= 25 ? 'ok' : inst.risk <= 65 ? 'warn' : 'danger'), stat('Dünkü kapanış', signedPct(st.last[inst.id]), tone(st.last[inst.id]))),
        el('p', 'os-dim', inst.desc), ...(mine.length ? mine.map((n) => note(n.source === 'RESMI' ? 'info' : 'warn', M.SOURCES[n.source].label + ': ' + n.title)) : [el('p', 'os-dim', 'Bugün bu kâğıtla ilgili haber yok. Sessizlik de bir haberdir, ama ücretsizdir.')]));
      if (cust() && cust().invest) add(side, btn('os-btn primary', 'PORTFÖY DAĞITICIYA GEÇ →', () => { u.inv = 'dagit'; Audio.play('click'); refresh(); }));
      add(body, add(el('div', 'inv-split'), list, side));
    }
    function allocTab(body) {
      const c = cust();
      if (!c || !c.invest) return add(body, empty('Dağıtılacak para yok. Yatırım talimatıyla gelen müşteriyi bekleyin.'));
      const u = ui(), a = alloc(), budget = c.requestedAmount, rows = el('div', 'inv-alloc'), side = el('div', 'inv-side'), parts = {};
      const known = OS().state.reveals.riskProfile;
      const set = (id, v) => {
        const others = share(a) - (a.pct[id] || 0);
        a.pct[id] = Math.max(0, Math.min(100 - others, Math.round(v / 5) * 5));
        update();
      };
      M.INSTRUMENTS.forEach((i) => {
        const range = el('input'), out = el('output'), quick = el('div', 'inv-quick');
        Object.assign(range, { type: 'range', min: 0, max: 100, step: 5 });
        range.dataset.key = 'inv' + i.id;
        range.setAttribute('aria-label', i.name + ' payı');
        range.addEventListener('input', () => set(i.id, Number(range.value)));
        [25, 50, 100].forEach((p) => add(quick, btn('os-mini', '%' + p, () => { Audio.play('click'); set(i.id, p); })));
        add(quick, Object.assign(btn('os-mini', '✕', () => { Audio.play('click'); set(i.id, 0); }), { title: 'Temizle' }));
        parts[i.id] = [range, out];
        add(rows, add(el('div', 'inv-item'), add(el('div', 'inv-head'), el('b', '', i.ticker), el('span', 'os-dim', i.name + ' · risk ' + i.risk), out), range, quick));
      });
      const gauge = el('div'), verdict = el('div'), left = el('div'), cover = el('label', 'os-check'), box = el('input');
      box.type = 'checkbox';
      box.checked = a.insure;
      box.addEventListener('change', () => { a.insure = box.checked; Audio.play('click'); });
      add(cover, box, el('span', '', 'Kripto Teselli Poliçesi öner (prim 260 OBD)'));
      const go = btn('os-btn ok', '', () => {
        const code = OS().createInvest(toMoney(a, budget));
        if (!code) return k.toast('Paranın tamamı dağıtılmalı.');
        if (a.insure && !box.disabled) OS().createPolicy('INS_CRYPTO', true);
        k.made(code);
      });
      function update() {
        const total = share(a), money2 = toMoney(a, budget), risk = M.riskOf(money2), max = known ? M.PROFILES[known].max : null, crypto = a.pct.CRYPTO_OBC || 0;
        M.INSTRUMENTS.forEach((i) => { const [r, o] = parts[i.id], p = a.pct[i.id] || 0; r.value = p; o.textContent = '%' + p + ' · ' + dots(budget * p / 100); });
        left.replaceChildren(stat('Dağıtılan', '%' + total + ' · ' + tl(budget * total / 100), total === 100 ? 'ok' : 'warn'));
        const kind = max == null ? 'warn' : risk <= max ? 'ok' : 'danger';
        gauge.replaceChildren(el('p', 'inv-risk', 'PORTFÖY RİSKİ: ' + Math.round(risk) + ' / 100'), meter(risk / 100, kind, max == null ? null : max / 100));
        verdict.replaceChildren(max == null ? note('warn', 'Risk profili sorulmadı. Yanlış tahmin, yarın gişeye bağırarak döner.') : risk > max ? note('danger', '⚠ YANLIŞ RİSK PROFİLİ: ' + M.PROFILES[known].label + ' en çok ' + max + ' kaldırır.') : note('ok', 'Profille uyumlu. Kalanı piyasanın insafına.'));
        const open = day() >= 3 && !OS().state.policyTried.has('INS_CRYPTO') && !OS().state.serverOutage503;
        box.disabled = !open || crypto < 20;
        cover.classList.toggle('off', box.disabled);
        cover.title = day() < 3 ? 'Sigorta Stüdyosu Gün 3’te açılır.' : crypto < 20 ? 'En az %20 ObrukCoin gerekir.' : '';
        go.disabled = total !== 100;
        go.textContent = total === 100 ? 'OBR-YAT SERTİFİKASI ÜRET →' : 'ÖNCE %' + (100 - total) + ' DAHA DAĞIT';
      }
      update();
      add(side, left, gauge, verdict, cover, go, btn('os-btn', 'HEPSİNİ TEMİZLE', () => { a.pct = {}; Audio.play('click'); update(); }), k.codeCard());
      add(body, add(el('div', 'inv-split wide'), rows, side), rejectBox(['KIMLIK', 'IMZA', 'BAKIYE', 'SAHTE_NAKIT']));
    }
    function bookTab(body) {
      const st = G().market.state, open = st.portfolios, table = el('div', 'os-table');
      table.style.setProperty('--cols', '1.2fr 92px 1.4fr 62px 74px');
      add(table, add(el('div', 'os-tr head'), ...['MÜŞTERİ', 'ANA PARA', 'DAĞILIM', 'DÖNÜŞ', 'ŞİMDİ'].map((t) => el('span', '', t))));
      const mix = (p) => Object.keys(p.alloc).map((id) => M.byId(id).ticker + ' %' + Math.round(p.alloc[id] / p.amount * 100)).join(', ');
      const row = (p, when) => { const r = p.value / p.amount - 1; return add(el('div', 'os-tr ' + (r >= 0 ? 'in' : 'out')), el('span', '', p.name + (p.insured ? ' ☂' : '')), el('span', '', dots(p.amount)), el('span', '', mix(p)), el('span', '', when), el('span', 'inv-ch ' + tone(r), signedPct(r))); };
      open.forEach((p) => add(table, row(p, p.status === 'acik' ? 'GÜN ' + p.maturityDay : 'BUGÜN')));
      if (open.length) add(body, table); else add(body, empty('Bankanın yönettiği açık yatırım yok. Kimsenin parası sizde değil, kimse size kızgın değil.'));
      if (st.closed.length) {
        const t2 = el('div', 'os-table');
        t2.style.setProperty('--cols', '1.2fr 92px 1.4fr 62px 74px');
        st.closed.slice(0, 8).forEach((p) => add(t2, row(p, { kar: 'KÂR', yatay: 'YATAY', hafif: 'HAFİF', agir: 'ZARAR', baskin: 'BASKIN' }[p.result.kind])));
        add(body, section('KAPANANLAR', t2));
      }
    }

    /* ---------- ObrukHaber ---------- */
    function newsCard(n) {
      const src = M.SOURCES[n.source], inst = M.byId(n.inst), vip = !!S().perks.vip;
      n.read = true;
      const card = add(el('article', 'news-card ' + n.source.toLowerCase()), add(el('div', 'news-top'), el('b', '', src.label), el('span', '', clock(n.minute)), el('span', 'news-tick', inst.ticker)), el('h4', '', n.title), el('p', '', n.text));
      if (G().leaks(n)) add(card, el('p', 'news-vip', '✔ KESİN YÖN: ' + (n.impact > 0 ? '▲ YUKARI' : '▼ AŞAĞI') + (Math.sign(n.impact) === Math.sign(n.bias) ? '' : ' · haber ters köşe')));
      else if (vip) add(card, el('p', 'news-vip', 'VIP TERMİNAL: güven ' + pct(n.trust) + ' · beklenen yön ' + (n.bias > 0 ? '▲ YUKARI' : '▼ AŞAĞI')));
      return add(card, btn('os-btn', 'GRAFİĞE GİT →', () => { ui().inst = n.inst; ui().inv = 'piyasa'; k.openApp('invest_desk'); refresh(); }));
    }

    /* ---------- Kiralık kasa ---------- */
    function visitorPanel(c, sel) {
      const b = c.box, A = 'safe_vault_os', u = ui(), panel = section('GİŞEDEKİ ZİYARETÇİ: ' + c.name);
      add(panel, field('Anahtar kartı', b.cardKey, { app: A, key: 'key.serial' }), field('Beyan', b.declared.join(', '), { app: A }));
      if (sel !== b.no) return add(panel, note('warn', 'Fişteki kasa no: ' + b.no + '. Soldan o gözü seçin.'));
      const scan = btn('os-btn primary', b.scanned ? '📡 TARANDI' : u.scanning ? 'TARANIYOR…' : '📡 X-RAY TARA', () => {
        u.scanning = true;
        Audio.play('uv');
        clearTimeout(scanTimer);
        scanTimer = setTimeout(() => { u.scanning = false; b.scanned = true; Audio.play(b.extra ? 'fakeBeep' : 'beep'); refresh(); }, SCAN_MS);
        refresh();
      }, b.scanned || u.scanning);
      add(panel, add(el('div', 'xray' + (u.scanning ? ' on' : '')), ...(b.scanned ? b.contents.map((t) => {
        const odd = !b.declared.includes(t), row = add(el('div', 'xray-item' + (odd ? ' odd' : '')), el('span', '', (odd ? '✖ ' : '✓ ') + t), el('span', 'os-dim', odd ? 'BEYANDA YOK' : 'beyanda var'));
        return odd ? add(row, k.flagButton('safe.xray', 'X-Ray: beyan dışı', t, A)) : row;
      }) : [el('p', 'os-dim', u.scanning ? 'Işın kasayı geziyor. Kasa rahatsız.' : 'İçerik taranmadı. Beyan, müşterinin kendi yazısıdır.')])), add(el('div', 'os-actions'), scan));
      return add(panel, btn('os-btn ok', 'OBR-KAS KODU ÜRET →', () => { const code = OS().createSafe(); if (code) k.made(code); }), b.scanned ? null : el('p', 'os-dim', 'X-Ray yapmadan da kod üretilir. İhtar da öyle.'), k.codeCard());
    }

    return {
      invest_desk(body) {
        const u = ui();
        add(body, u.inv === 'sahsi' ? null : investorStrip(cust()), tabs(u.inv, [['piyasa', 'Piyasa & Grafikler'], ['dagit', 'Portföy Dağıtıcı'], ['aktif', 'Aktif Portföyler (' + G().market.state.portfolios.length + ')'], ['sahsi', 'Şahsi Portföy']], (t) => { u.inv = t; }));
        (u.inv === 'piyasa' ? marketTab : u.inv === 'dagit' ? allocTab : u.inv === 'sahsi' ? k.personalTab : bookTab)(body);
      },

      obruk_news(body) {
        const u = ui(), all = news(), quiet = OS().state.serverOutage503;
        const label = (t, list) => { const n = list.filter((x) => !x.read).length; return t + (n ? ' (' + n + ')' : ''); };
        const front = all.filter((n) => n.source === 'RESMI'), back = all.filter((n) => n.source !== 'RESMI');
        add(body, tabs(u.news, [['manset', label('Günün Manşetleri', front)], ['kulis', label('Kulis & Dedikodu', back)], ['gecmis', 'Etki Geçmişi']], (t) => { u.news = t; }));
        if (quiet) add(body, note('danger', 'HATA 503: yalnız sabah önbelleği. Son dakika akışı kesik.'));
        if (u.news === 'gecmis') {
          const past = G().market.state.past, table = el('div', 'os-table');
          if (!past.length) return add(body, empty('Geçmiş yok. Haberin etkisi ertesi sabah kapanışta görülür.'));
          table.style.setProperty('--cols', '46px 1fr 62px 78px 30px');
          add(table, add(el('div', 'os-tr head'), ...['GÜN', 'HABER', 'KÂĞIT', 'KAPANIŞ', ''].map((t) => el('span', '', t))));
          past.slice(0, 14).forEach((n) => add(table, add(el('div', 'os-tr ' + (n.outcome >= 0 ? 'in' : 'out')), el('span', '', String(n.day)), el('span', '', n.title), el('span', '', M.byId(n.inst).ticker), el('span', 'inv-ch ' + tone(n.outcome), signedPct(n.outcome)), el('span', '', n.hit ? '✓' : '✗'))));
          return add(body, table, el('p', 'os-dim', '✓ haber yönü tuttu · ✗ ters köşe. Resmi Ajans %90, Sektör Kulisi %75, Anonim Dedikodu %55 tutar.'));
        }
        const list = u.news === 'manset' ? front : back;
        if (!list.length) add(body, empty('Bu masada haber yok. Muhabir de müşteri, sırada bekliyor.'));
        list.slice().sort((a, b) => b.minute - a.minute).forEach((n) => add(body, newsCard(n)));
        k.icons();
      },

      insurance_hub(body) {
        const c = cust(), st = OS().state, seated = !!(c && c.slip), p = st.policy;
        add(body, note('info', 'Doğru müşteriye doğru korku satılır. Reddedilen poliçe aynı müşteriye ikinci kez önerilmez.'));
        if (p) add(body, note(p.status === 'ACCEPTED' ? 'ok' : p.status === 'REFUSED' ? 'danger' : 'warn', p.name + ' · ' + p.code + ' — ' + { READY: p.embedded ? 'teklifin içinde, gişede sunun' : 'gişede müşteriye önerin', ACCEPTED: 'müşteri aldı', REFUSED: 'müşteri istemedi' }[p.status]));
        if (!seated) add(body, empty('Gişede müşteri yok. Kimse kendi kendine sigorta yaptırmaz.'));
        const code = st.activeDecisionCode, linkable = !!code && !code.invalidReason && code.status !== 'ACCEPTED' && ['APPROVE', 'COUNTER', 'UPSELL', 'INVEST'].includes(code.type);
        const grid = el('div', 'os-grid2');
        B.POLICIES.forEach((o) => {
          const fit = seated ? OS().policyFit(o.id) : { bonus: 0 }, tried = st.policyTried.has(o.id), have = seated && c.policies.includes(o.id);
          const chance = seated ? B.policyChance(o.id, fit, G().dialogue.state.patience) : 0;
          const make = (attach) => { const made = OS().createPolicy(o.id, attach); if (!made) { Audio.play('denied'); return k.toast('Bu poliçe şu an sunulamaz.'); } Audio.play('code'); k.toast('POLİÇE HAZIR: ' + made.code + '. TAB ile gişeye dönüp önerin.', 3000); refresh(); };
          const box = add(el('div', 'policy' + (fit.why ? ' fit' : '')), el('h4', '', o.name), el('p', '', o.desc), add(el('div', 'os-grid2'), stat('Prim', '+' + o.premium + ' OBD', 'ok'), stat('Kabul şansı', seated && !fit.blocked ? pct(chance) : '—', chance > 0.6 ? 'ok' : chance > 0.35 ? 'warn' : 'danger')));
          add(box, el('p', 'os-dim', have ? '✓ Bu müşteride var.' : fit.blocked || fit.why || 'Bu müşteride belirgin bir ihtiyaç görünmüyor.'));
          const off = !seated || tried || !!fit.blocked;
          add(grid, add(box, btn('os-btn primary', 'POLİÇE PAKETLE: OBR-SIG →', () => make(false), off), btn('os-btn', code && linkable ? 'EKLE: ' + code.code : 'TEKLİFE EKLE (kod yok)', () => make(true), off || !linkable)));
        });
        add(body, grid);
      },

      tax_portal(body) {
        const c = cust(), b = c && c.bill, u = ui(), A = 'tax_portal', infl = F.inflation(day());
        add(body, tabs(u.tax, [['sorgu', 'Abone & Tebligat Sorgu'], ['hesap', 'Gecikme Zammı'], ['sahte', 'Sahte Fatura Doğrulama']], (t) => { u.tax = t; }));
        const copyIn = (text, fn) => btn('os-btn', text, () => { fn(); Audio.play('copy'); refresh(); }, !b);
        if (u.tax === 'sorgu') {
          add(body, add(el('div', 'os-row'), input('taxNo', 'Abone no'), copyIn('FATURADAN AKTAR', () => { u.taxNo = b.aboneNo; }), btn('os-btn primary', 'SORGULA', () => { u.taxDone = u.taxNo.trim(); Audio.play('beep'); refresh(); })));
          if (!u.taxDone) add(body, empty('Abone numarası girin. Devlet sizi zaten biliyor, siz de onu bilin.'));
          else if (!b || u.taxDone !== b.aboneNo || b.fake) add(body, note('danger', 'KAYITLI ABONE YOK: ' + u.taxDone));
          else {
            const other = b.regName !== c.name;
            add(body, field('Kayıtlı ad', b.regName, { app: A, key: 'tax.owner' }), field('Tür', b.kind, { app: A }), field('Ana para', tl(b.base), { app: A }), field('Son ödeme', b.dueText, { app: A }),
              field('Gecikme', b.lateDays ? b.lateDays + ' gün' : 'yok', { app: A }), note(other ? 'danger' : 'ok', other ? 'Bu abonelik müşterinin adına değil.' : 'Kayıt müşteriyle uyuşuyor.'));
          }
        } else if (u.tax === 'hesap') {
          const out = el('div', 'tax-total'), base = () => k.parseNum(u.taxBase), days = () => k.parseNum(u.taxDays), total = () => B.lateFee(base(), days(), infl);
          const go = btn('os-btn ok', '', () => { const code = OS().createTax(total()); if (code) k.made(code); });
          const update = () => {
            out.textContent = base() ? tl(base()) + ' × (1 + ' + days() + ' × 0,04 × ' + String(infl).replace('.', ',') + ') = ' + tl(total()) : 'Ana parayı ve gecikme gününü girin.';
            go.textContent = 'OBR-VER MAKBUZU ÜRET' + (base() ? ': ' + tl(total()) : '') + ' →';
            go.disabled = !b || !base();
          };
          add(body, add(el('div', 'os-grid3'), input('taxBase', 'Ana para', update), input('taxDays', 'Gecikme (gün)', update),
            btn('os-btn', 'SORGUDAN AKTAR', () => { u.taxBase = String(b.base); u.taxDays = String(b.lateDays); Audio.play('copy'); refresh(); }, !b || b.fake || u.taxDone !== b.aboneNo)), out,
            el('p', 'os-dim', 'Enflasyon çarpanı bugün ' + String(infl).replace('.', ',') + '. Müşterinin fişe yazdığı tutar bağlayıcı değildir, dilek niteliğindedir.'), go, k.codeCard());
          update();
        } else {
          add(body, add(el('div', 'os-row'), input('taxBar', 'Barkod no'), copyIn('FATURADAN OKUT', () => { u.taxBar = b.barcode; }), btn('os-btn primary', 'DOĞRULA', () => { u.barDone = u.taxBar.trim(); Audio.play(b && b.fake && u.barDone === b.barcode ? 'denied' : 'beep'); refresh(); })));
          if (u.barDone) {
            const real = b && !b.fake && u.barDone === b.barcode, row = add(el('div', 'os-field'), note(real ? 'ok' : 'danger', real ? 'BARKOD GEÇERLİ: ' + b.kind : 'KAYITLI ABONE YOK / SAHTE BARKOD'));
            if (b && b.fake && u.barDone === b.barcode) add(row, k.flagButton('tax.barcode', 'Sahte barkod', b.barcode, A));
            add(body, row);
          } else add(body, empty('Barkodu okutun. Fazla düzgün çizgilere güvenmeyin.'));
        }
        add(body, b ? rejectBox(['KIMLIK', 'IMZA', 'FATURA', 'BAKIYE']) : empty('Gişede fatura ya da vergi işlemi yok.'));
      },

      safe_vault_os(body) {
        const c = cust(), u = ui(), boxes = G().safe.boxes, down = OS().state.serverOutage503, A = 'safe_vault_os';
        if (!u.box) u.box = 'A1';
        const grid = el('div', 'safe-grid');
        boxes.forEach((x) => add(grid, Object.assign(add(btn('safe-box ' + x.status + (x.no === u.box ? ' sel' : ''), '', () => { u.box = x.no; Audio.play('click'); refresh(); }), el('b', '', x.no), el('small', '', B.STATUS[x.status])), { title: x.owner || 'Boş göz' })));
        const x = boxes.find((q) => q.no === u.box), mine = !!(c && c.box && c.box.no === x.no), card = section('KASA ' + x.no + ' · ' + B.STATUS[x.status]);
        if (x.status === 'bos') add(card, empty('Boş. İçinde sadece bir önceki memurun umudu var.'));
        else {
          add(card, field('Kiracı', x.owner, { app: A }), field('Anahtar seri no', x.key, { app: A, key: mine ? 'safe.serial' : null }));
          if (down) add(card, note('danger', 'HATA 503: kira kaydı merkezde. Borç bilgisi görünmüyor.'));
          else add(card, field('Kira borcu', x.rentDebt ? tl(x.rentDebt) : 'yok', { app: A, key: mine ? 'safe.rent' : null }));
          add(card, field('Durum', B.STATUS[x.status], { app: A, key: mine ? 'safe.status' : null }));
        }
        const legend = add(el('div', 'safe-legend'), ...Object.keys(B.STATUS).map((s) => el('span', s, B.STATUS[s])));
        add(body, add(el('div', 'safe-split'), add(el('div'), grid, legend), add(el('div'), card, c && c.box ? visitorPanel(c, u.box) : empty('Gişede kasa ziyaretçisi yok.'))));
        if (c && c.box) add(body, rejectBox(['KIMLIK', 'IMZA', 'ANAHTAR', 'KASA', 'YASAK']));
      },

      career_hub(body) {
        const u = ui(), car = G().career.state, st = car.stats, list = FVD.Career.BADGES, got = list.filter((b) => car.badges[b.id]).length, s = S();
        add(body, tabs(u.career, [['skor', 'Skor & İstatistikler'], ['rozet', 'Şube Duvarı (' + got + '/' + list.length + ')'], ['magaza', 'Mağaza Önizleme']], (t) => { u.career = t; }));
        if (u.career === 'skor') {
          add(body, section('BÜTÜN KOŞULAR', add(el('div', 'os-grid3'), stat('Rekor gün', st.bestDay, 'ok'), stat('En dolu kasa', tl(st.bestCash)), stat('Kariyer puanı', dots(st.points)), stat('Müşteri', dots(st.served)), stat('Doğru işlem', dots(st.correct), 'ok'), stat('Temiz gün', st.cleanDays),
            stat('Yönetilen toplam', tl(st.managed)), stat('Müşteriye kazandırılan', money(st.profit), st.profit < 0 ? 'danger' : 'ok'), stat('Alınan komisyon', tl(st.commission)), stat('Şube baskını', st.storms, st.storms ? 'danger' : ''), stat('Satılan poliçe', st.policies), stat('Tahsil edilen vergi', tl(st.taxes)))),
            section('BU KOŞU', add(el('div', 'os-grid3'), stat('Gün', s.day), stat('Müşteri', s.stats.served), stat('Doğru / hata', s.stats.correct + ' / ' + s.stats.mistakes))), note('info', 'Rekorlar bu tarayıcıda saklanır. Müdürlük ayrıca saklamaz, hatırlamaz da.'));
        } else if (u.career === 'rozet') {
          const wall = el('div', 'badge-wall');
          list.forEach((b) => {
            const open = car.badges[b.id], [key, goal] = b.of, now = Math.min(goal, st[key]);
            add(wall, add(el('div', 'badge' + (open ? ' got' : '')), el('span', 'badge-mark', open ? '★' : '☆'), el('b', '', b.name), el('p', '', b.desc), open ? el('small', '', 'Asıldığı gün: ' + open.day) : add(el('div'), meter(now / goal, 'ok'), el('small', '', dots(now) + ' / ' + dots(goal)))));
          });
          add(body, wall);
        } else {
          add(body, el('p', '', 'Mağaza mesai bitince açılır. Kasanız: ' + money(s.cash) + '.'));
          k.Content.UPGRADES.forEach((o) => {
            const own = !!s.upgrades[o.id], rest = o.cost - s.cash;
            add(body, add(el('div', 'shop-row' + (own ? ' own' : '')), add(el('div'), el('b', '', o.name), el('p', 'os-dim', o.desc)), own ? stat('Durum', 'MASADA', 'ok') : stat(rest > 0 ? 'Eksik ' + dots(rest) : 'Yeterli', tl(o.cost), rest > 0 ? 'warn' : 'ok'), own ? null : meter(Math.max(0, s.cash) / o.cost, rest > 0 ? 'warn' : 'ok')));
          });
        }
      }
    };
  }

  const BLANK = () => ({ invest: null, inst: 'GOLD_MAG', inv: 'piyasa', news: 'manset', tax: 'sorgu', taxNo: '', taxDone: '', taxBase: '', taxDays: '', taxBar: '', barDone: '', box: null, scanning: false, career: 'skor', opReason: null });
  FVD.OSApps2 = { create, BLANK };
})();
