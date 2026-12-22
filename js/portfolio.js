/* MOR OBRUK BANKASI — memurun kişisel portföyü: al/sat, temettü, Stop-Loss / Take-Profit (OBRUK_OS_V3_ENDGAME_SPEC §1.1). DOM yok. */
(function () {
  'use strict';
  const FVD = (globalThis.FVD = globalThis.FVD || {});
  const FEE = 0.005, MIN_TRADE = 1000, DUST = 1;
  const DIVIDENDS = { STOCK_OBCM: 0.018, STOCK_BRKT: 0.015, STOCK_TRLK: 0.012, STOCK_GISE: 0.022, STOCK_OKSJ: 0.02 };

  /* api: { market, rng, day(), cash(), move(tür, tutar), emit, feeRate(), dividendMul() }
     Pozisyon: { units, cost (ödenen, komisyonsuz), day (ilk alım), stop, take } — stop ve take oran, yoksa null */
  function create(api) {
    const state = { positions: {}, log: [], realized: 0 };
    const price = (id) => api.market.state.prices[id];
    const get = (id) => state.positions[id] || null;
    const value = (id) => { const p = get(id); return p ? p.units * price(id) : 0; };
    const change = (id) => { const p = get(id); return p ? value(id) / p.cost - 1 : 0; };
    const total = () => Object.keys(state.positions).reduce((t, id) => t + value(id), 0);
    const fee = (amount) => Math.round(amount * api.feeRate());
    /* Komisyon dahil alınabilecek en yüksek tutar */
    const maxBuy = () => Math.max(0, Math.floor(api.cash() / (1 + api.feeRate())));

    function note(entry) {
      state.log.unshift(Object.assign({ day: api.day() }, entry));
      if (state.log.length > 14) state.log.length = 14;
    }
    function buy(id, amountIn) {
      const amount = Math.floor(amountIn);
      if (!FVD.Market.byId(id) || !(amount >= MIN_TRADE)) return { ok: false, reason: 'En az ' + MIN_TRADE + ' OBD’lik alım yapılır.' };
      const cut = fee(amount);
      if (amount + cut > api.cash()) return { ok: false, reason: 'Bakiye yetmiyor.' };
      const p = state.positions[id] || (state.positions[id] = { units: 0, cost: 0, day: api.day(), stop: null, take: null });
      p.units += amount / price(id);
      p.cost += amount;
      api.move('bought', -(amount + cut));
      note({ kind: 'AL', id, amount, fee: cut });
      return { ok: true, amount, fee: cut };
    }
    /* ratio: 0-1; why: 'STOP' | 'KAR' | 'ZORUNLU' | null */
    function sell(id, ratio, why) {
      const p = get(id), part = Math.max(0, Math.min(1, ratio));
      if (!p || !part) return { ok: false, reason: 'Satılacak pozisyon yok.' };
      const gross = Math.round(value(id) * part), cut = fee(gross), cost = p.cost * part, profit = Math.round(gross - cut - cost);
      p.units -= p.units * part;
      p.cost -= cost;
      if (part === 1 || value(id) < DUST) delete state.positions[id];
      state.realized += profit;
      api.move('sold', gross - cut);
      note({ kind: why || 'SAT', id, amount: gross, fee: cut, profit });
      return { ok: true, amount: gross, fee: cut, profit };
    }
    /* Yüzde olarak girilir; boş ya da sıfır emri kaldırır */
    function setOrders(id, stop, take) {
      const p = get(id);
      if (!p) return false;
      const clean = (v, max) => (Number.isFinite(v) && Math.abs(v) >= 1 ? Math.min(max, Math.abs(v)) / 100 : null);
      p.stop = clean(stop, 95);
      p.take = clean(take, 900);
      return true;
    }
    /* Sabah açılışında ve 12:30 tikinde */
    function evalAutoOrders() {
      const filled = [];
      Object.keys(state.positions).forEach((id) => {
        const p = get(id), r = change(id), why = p.stop != null && r <= -p.stop ? 'STOP' : p.take != null && r >= p.take ? 'KAR' : null;
        if (!why) return;
        filled.push(Object.assign({ id, why, change: r, code: 'OBR-EMR-' + (1000 + Math.floor(api.rng() * 9000)) }, sell(id, 1, why)));
      });
      return filled;
    }
    /* En az bir gece elde tutulan hisseler */
    function payDividends() {
      const paid = [];
      Object.keys(state.positions).forEach((id) => {
        if (!DIVIDENDS[id] || get(id).day >= api.day()) return;
        const amount = Math.round(value(id) * DIVIDENDS[id] * api.dividendMul());
        if (amount > 0) { api.move('dividend', amount); paid.push({ id, amount }); }
      });
      return paid;
    }
    /* İflastan önce: açığı kapatacak kadar satılır, büyük pozisyondan başlanır */
    function cover(debt) {
      let left = debt;
      const ids = Object.keys(state.positions).sort((a, b) => value(b) - value(a)), sold = [];
      ids.forEach((id) => {
        if (left <= 0) return;
        const net = value(id) * (1 - api.feeRate()), r = sell(id, net <= left * 1.01 ? 1 : Math.min(1, (left + 1) / net), 'ZORUNLU');
        left -= r.amount - r.fee;
        sold.push({ id, amount: r.amount - r.fee });
      });
      return sold;
    }
    return {
      state, feeRate: () => api.feeRate(), buy, sell, setOrders, evalAutoOrders, payDividends, cover, value, change, total, maxBuy, price,
      dump: () => state, load: (d) => { if (d) Object.assign(state, d); }
    };
  }
  FVD.Portfolio = { create, FEE, MIN_TRADE, DIVIDENDS };
})();
