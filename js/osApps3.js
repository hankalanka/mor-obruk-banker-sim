/* MOR OBRUK BANKASI — ObrukOS v3.0 uygulamaları (OBRUK_OS_V3_ENDGAME_SPEC). k: obrukOS.js'in ortak bileşenleri; burası yalnız çizer. */
(function () {
  'use strict';
  const FVD = globalThis.FVD;

  function create(k) {
    const { el, add, btn, section, note, empty, tabs, stat, meter, tl, dots, money, Audio } = k;
    const M = FVD.Market, F = FVD.Finance, L = FVD.LifeMarket, P = FVD.Portfolio;
    const S = k.S, G = k.G, ui = k.ui, refresh = k.refresh;
    const signedPct = (r) => (r <= -0.0005 ? '−' : '+') + '%' + Math.abs(r * 100).toFixed(1).replace('.', ',');
    const tone = (r) => (r > 0.0005 ? 'ok' : r < -0.0005 ? 'danger' : '');
    const say = (r, done) => { if (!r.ok) { Audio.play('denied'); k.toast(r.reason, 2600); } else { Audio.play('cash'); k.toast(done(r), 2800); } refresh(); };
    const enf = () => String(F.inflation(S().day)).replace('.', ',');

    /* ---------- ObrukBorsa › Şahsi Portföy ---------- */
    function personalTab(body) {
      const u = ui(), pf = G().personal, st = pf.state, ids = Object.keys(st.positions), rate = pf.feeRate();
      const inst = M.byId(u.pInst), held = st.positions[inst.id], total = pf.total(), cost = ids.reduce((t, id) => t + st.positions[id].cost, 0);
      add(body, add(el('div', 'os-grid3'), stat('Kasanız', money(S().cash), S().cash < 0 ? 'danger' : ''), stat('Portföy değeri', tl(total)), stat('Açık kâr / zarar', (total >= cost ? '+' : '−') + dots(total - cost), tone(total - cost))));
      const pick = el('div', 'pf-pick');
      M.INSTRUMENTS.forEach((i) => {
        const mid = G().market.state.mid[i.id];
        add(pick, add(btn('os-btn' + (i.id === inst.id ? ' primary' : ''), '', () => { u.pInst = i.id; u.pStop = u.pTake = null; Audio.play('click'); refresh(); }), el('b', '', i.ticker), el('small', '', dots2(pf.price(i.id)) + (mid ? ' ' + signedPct(mid) : ''))));
      });
      const buyBox = section('AL: ' + inst.name + ' · risk ' + inst.risk), input = el('input', 'os-input'), out = el('p', 'os-dim');
      input.dataset.key = 'pfBuy';
      input.inputMode = 'numeric';
      input.placeholder = 'Tutar (OBD)';
      input.value = u.pAmount;
      const amount = () => Math.floor(k.parseNum(u.pAmount));
      const go = btn('os-btn ok', 'AL →', () => say(G().trade.buy(inst.id, amount()), (r) => { u.pAmount = ''; return inst.ticker + ' alındı: ' + tl(r.amount) + ', komisyon ' + tl(r.fee) + '.'; }));
      const update = () => { const a = amount(), max = pf.maxBuy(); out.textContent = a ? 'Komisyon ' + tl(a * rate) + ' (%' + (rate * 100).toFixed(1).replace('.', ',') + '). Toplam ' + tl(a * (1 + rate)) + '.' : 'Komisyon %' + (rate * 100).toFixed(1).replace('.', ',') + '. En çok ' + tl(max) + ' alabilirsiniz.'; go.disabled = a < P.MIN_TRADE || a > max; };
      input.addEventListener('input', () => { u.pAmount = input.value; update(); });
      const quick = add(el('div', 'pf-quick'), ...[0.25, 0.5, 1].map((r) => btn('os-mini', r === 1 ? 'HEPSİ' : '%' + r * 100, () => { u.pAmount = String(Math.floor(pf.maxBuy() * r)); Audio.play('click'); refresh(); })));
      add(buyBox, add(el('div', 'os-row'), add(el('label', 'os-inline'), el('span', '', 'Tutar'), input), quick, go), out,
        el('p', 'os-dim', P.DIVIDENDS[inst.id] ? 'Temettü: bir geceden uzun tutulan hisse her sabah %' + (P.DIVIDENDS[inst.id] * 100).toFixed(1).replace('.', ',') + ' öder.' : inst.id === 'CRYPTO_OBC' ? 'Temettü vermez. Hesap da vermez.' : 'Temettüsü yok, uykusu var.'));
      update();
      add(body, pick, buyBox);
      if (held) add(body, orderBox(inst, held));
      if (!ids.length) add(body, empty('Şahsi pozisyonunuz yok. Banka müşterilerinin parasıyla cesur, kendi paranızla tedbirlisiniz.'));
      else {
        const table = el('div', 'os-table');
        table.style.setProperty('--cols', '64px 92px 92px 74px 1fr 150px');
        add(table, add(el('div', 'os-tr head'), ...['KÂĞIT', 'MALİYET', 'DEĞER', 'FARK', 'EMİR', ''].map((t) => el('span', '', t))));
        ids.forEach((id) => {
          const p = st.positions[id], r = pf.change(id), orders = [p.stop != null ? 'SL −%' + Math.round(p.stop * 100) : null, p.take != null ? 'TP +%' + Math.round(p.take * 100) : null].filter(Boolean).join(' · ') || 'emir yok';
          const sell = (ratio, label) => btn('os-mini', label, () => say(G().trade.sell(id, ratio), (x) => M.byId(id).ticker + ' satıldı: ' + tl(x.amount - x.fee) + ' kasada (' + (x.profit < 0 ? '−' : '+') + dots(x.profit) + ').'));
          add(table, add(el('div', 'os-tr ' + (r >= 0 ? 'in' : 'out')), Object.assign(btn('osf-v', M.byId(id).ticker, () => { u.pInst = id; u.pStop = u.pTake = null; Audio.play('click'); refresh(); }), { title: 'Emirleri düzenle' }), el('span', '', dots(p.cost)), el('span', '', dots(pf.value(id))), el('span', 'inv-ch ' + tone(r), signedPct(r)), el('span', '', orders), add(el('span', 'pf-sell'), sell(0.5, 'YARI SAT'), sell(1, 'SAT'))));
        });
        add(body, table);
      }
      if (st.log.length) add(body, section('SON İŞLEMLER', ...st.log.slice(0, 6).map((x) => el('p', 'os-dim', 'Gün ' + x.day + ' · ' + { AL: 'Alım', SAT: 'Satım', STOP: 'Stop-Loss', KAR: 'Take-Profit', ZORUNLU: 'Zorunlu satış' }[x.kind] + ' ' + M.byId(x.id).ticker + ' ' + tl(x.amount) + (x.profit == null ? '' : ' · ' + (x.profit < 0 ? '−' : '+') + dots(x.profit))))));
      add(body, el('p', 'os-dim', 'Emirler sabah açılışında ve 12:30’da bakılır; arada fiyat çakılırsa satış da çakıldığı yerden olur.'));
    }
    const dots2 = (n) => n.toFixed(2).replace('.', ',');
    function orderBox(inst, held) {
      const u = ui(), box = section('OTOMATİK EMİRLER: ' + inst.ticker), row = el('div', 'os-row');
      if (u.pStop == null) u.pStop = held.stop != null ? String(Math.round(held.stop * 100)) : '';
      if (u.pTake == null) u.pTake = held.take != null ? String(Math.round(held.take * 100)) : '';
      const cell = (key, label, hint) => {
        const i = el('input', 'os-input');
        i.dataset.key = key;
        i.inputMode = 'numeric';
        i.placeholder = hint;
        i.value = u[key];
        i.addEventListener('input', () => { u[key] = i.value; });
        return add(el('label', 'os-inline'), el('span', '', label), i);
      };
      return add(box, add(row, cell('pStop', 'Stop-Loss: −%', '12'), cell('pTake', 'Take-Profit: +%', '25'), btn('os-btn warn', 'EMRİ KAYDET', () => {
        G().trade.orders(inst.id, k.parseNum(u.pStop) || NaN, k.parseNum(u.pTake) || NaN);
        u.pStop = u.pTake = null;
        Audio.play('code');
        k.toast(held.stop == null && held.take == null ? inst.ticker + ' için emir kaldırıldı.' : inst.ticker + ' emri kayıtta.', 2400);
        refresh();
      })));
    }

    /* Büyük alımlarda ikinci tık: yanlışlıkla kasa boşalmasın */
    function buyButton(id, label, off, run) {
      const u = ui(), armed = u.armed === id;
      return btn('os-btn ' + (armed ? 'warn' : 'ok'), armed ? 'EMİN MİSİNİZ? TEKRAR BASIN' : label, () => {
        if (!armed) { u.armed = id; Audio.play('click'); return refresh(); }
        u.armed = null;
        run();
        refresh();
      }, off);
    }

    return {
      personalTab, buyButton,
      life_market(body) {
        const u = ui(), s = S(), now = L.TIERS[s.life];
        const rent = s.dayInfo.expenses.find((e) => e.label === 'Kira'), care = (t) => Math.round((t.upkeep == null ? (rent ? rent.amount : 0) : t.upkeep) * F.inflation(s.day));
        add(body, tabs(u.life, [['emlak', 'Emlak Merdiveni'], ['ofis', 'Ofis Lüksleri & Gişe Dekoru']], (t) => { u.life = t; u.armed = null; }),
          add(el('div', 'os-grid3'), stat('Kasanız', money(s.cash)), stat('Eviniz', now.name, 'ok'), stat('Günlük bakım', tl(care(now)) + ' (enf. ×' + enf() + ')')));
        if (u.life === 'emlak') {
          const list = el('div', 'life-list');
          L.TIERS.forEach((t, i) => {
            const own = i <= s.life, next = i === s.life + 1, poor = s.cash < t.price;
            add(list, add(el('div', 'life-row' + (i === s.life ? ' here' : own ? ' own' : next ? ' next' : '')), add(el('div', 'life-art'), FVD.Art.home(i)),
              add(el('div'), el('b', '', t.name), el('p', '', t.bonus), el('p', 'os-dim', t.text + ' Bakım: ' + tl(care(t)) + '/gün.')),
              add(el('div', 'life-buy'), el('b', '', t.price ? tl(t.price) : 'bedava'), i === s.life ? el('span', 'life-tag', 'BURADASINIZ') : own ? el('span', 'os-dim', 'geçildi')
                : next ? buyButton('ev' + i, poor ? 'EKSİK ' + dots(t.price - s.cash) : 'SATIN AL →', poor, () => { if (!G().buyLife()) return Audio.play('denied'); Audio.play('sfx_upgrade_buy'); k.toast('Hayırlı olsun: ' + t.name + '. Tapu müdürlüğü de şaşırdı.', 3600); }) : el('span', 'os-dim', 'önce üst basamak')),
              next && poor ? meter(Math.max(0, s.cash) / t.price, 'warn') : null));
          });
          add(body, list, note('info', 'Kasanızı boşaltmadan önce akşamki gidere bakın: bugünkü zorunlu gider yaklaşık ' + tl(G().ledger().expenses.filter((e) => e.due).reduce((t, e) => t + e.amount, 0)) + '.'));
        } else {
          const grid = el('div', 'os-grid2');
          L.LUXURIES.forEach((x) => {
            const own = !!s.decor[x.id], poor = s.cash < x.price;
            add(grid, add(el('div', 'policy' + (own ? ' fit' : '')), el('h4', '', x.name), el('p', '', x.bonus), el('p', 'os-dim', x.text), stat('Fiyat', tl(x.price), own ? 'ok' : poor ? 'warn' : ''),
              own ? el('span', 'life-tag', 'GİŞEDE') : buyButton(x.id, poor ? 'EKSİK ' + dots(x.price - s.cash) : 'SATIN AL →', poor, () => { if (!G().buyLuxury(x.id)) return Audio.play('denied'); Audio.play('sfx_upgrade_buy'); k.toast(x.name + ' gişeye kuruldu. TAB ile dönüp bakın.', 3200); })));
          });
          add(body, grid);
        }
      }
    };
  }
  const BLANK = () => ({ pInst: 'STOCK_OBCM', pAmount: '', pStop: null, pTake: null, life: 'emlak', armed: null });
  FVD.OSApps3 = { create, BLANK };
})();
