/* MOR OBRUK BANKASI — oyun mantığı (DOM içermez) */
(function () {
  'use strict';
  const FVD = (globalThis.FVD = globalThis.FVD || {});

  const OPEN = 540, CLOSE = 1020;            // 09:00 - 17:00
  const DAY_SECONDS = 360;                   // espresso ile 432
  const ESPRESSO = 1.2;
  const CLOSE_DELAY = 2.5;                   // son müşteriden sonra bilançoya kadar
  const MAX_STRIKES = 3, STORY_DAYS = 3;
  const CLEAN_DAY_MIN = 3, CLEAN_DAY_MAX_ERRORS = 1;
  const STREAK_CLEARS = 4;                   // art arda bu kadar hatasız işlem bir ihtar siler
  // Merkez sunucu çökünce (HATA 503) görülemeyen, bu yüzden memura yazılmayan hatalar
  const NET_FAULTS = ['BAKIYE', 'KARA_LISTE', 'SKOR', 'SAHTE_GELIR', 'BATIK_ROI', 'PD', 'DTI', 'MASAK', 'SAHTE_FATURA', 'ABONE', 'KASA_BORC'];
  const MAX_POINTS = 100, MAX_CRACKS = 3;
  const WARNING_SECONDS = 30;                // VIP Terminal kriz ön bildirimi
  const STALL_BONUS = 3000, PROOF_BONUS = 500;
  const VAULT_SPEED = 0.65;                  // arka kasadayken saat ve sabır hızı (VAULT_AND_HUD_SPEC §5)
  // Arkadan gelen sesler: aralık (sn), ses, sabır kaybı
  const VAULT_CUES = {
    burhi: { every: [4, 6], sfx: 'neckBreath', anger: 0 }, alper: { every: [4, 6], sfx: 'shout', anger: 3 },
    jahrein: { every: [5, 7], sfx: 'glassThud', anger: 4 }, swaggy: { every: [5, 7], sfx: 'tap', anger: 4 },
    swaggyFakir: { every: [6, 8], sfx: 'tap', anger: 3 }, burak: { every: [6, 8], sfx: 'shout', anger: 2 }, genel: { every: [11, 15], sfx: 'tap', anger: 1 }
  };
  const GOBLIN_AFTER = 2.5;
  const MIDDAY = 750;                        // 12:30: fiyatlar oynar, otomatik emirler bakılır
  const LATE_FAULTS = ['SAHTE_GELIR', 'BATIK_ROI', 'PD', 'DTI'];   // zararı mesai sonunda anlaşılır

  function create(options) {
    const content = options.content || FVD.Content;
    const F = FVD.Finance;
    const rng = options.rng || Math.random;
    const emit = options.emit || function () {};
    const ECON = content.ECON;

    const state = {
      phase: 'menu',           // menu | brief | shift | closing | report | complete | over
      day: 0, dayInfo: null, rules: null, minute: OPEN,
      pausedByOS: false, inVault: false, vaultTime: 0, queueNo: 0,
      cash: ECON.startCash, strikes: 0, upgrades: {},
      customer: null, bribe: null,             // null | bekliyor | kabul | red
      messages: [], sent: [], scoreUpdate: null, fxSpike: 1,
      today: null, report: null, lastCitation: null, history: [], endType: null,
      factions: { jaharia: 0, ygc: 0, yonetim: 0 }, reputation: [],
      perks: {}, perkUsed: {}, cracks: 0, punches: 0, shield: false, messy: false, cancelled: {},
      life: 0, decor: {}, yp: 0, press: [], told: [], paper: null, night: [], midday: false, seasonId: null, hq: FVD.Branch.blank(), bossResult: null, runId: null,
      auditRisk: 0, bankProfit: 0, wrongReasons: 0, outageLeft: 0,
      story: {
        met: { jahrein: 0, burhi: 0, swaggy: 0, swaggyFakir: 0, alper: 0, burak: 0 }, ygcRefused: false, burakReturnDay: null,
        swaggyReturnDay: null, burakEnvyDay: null, moraleDay: null, scandalDay: null, pressDay: null
      },
      stats: { served: 0, correct: 0, mistakes: 0, bribes: 0, robbersCaught: 0, fakesCaught: 0, totalEarned: 0, totalSpent: 0, offers: 0, upsells: 0, walkouts: 0 }
    };
    // Koşu boyunca yaşayan dünya: yüz ve diyalog torbaları, kiralık kasalar, borsa, kariyer
    const world = { pool: FVD.CustomerPool.create(rng), safe: FVD.BankOps.createSafe(rng) };
    const macro = d => (d > 1 ? content.getFx(d).MAG.base / content.getFx(d - 1).MAG.base - 1 : 0);
    const market = FVD.Market.create({ rng, inflation: F.inflation, macro, season: d => { const s = F.seasonOf(d); return s && s.id; } });
    const hq = FVD.Branch.create({ state, rng, emit, earn: (k, n) => earn(k, n), pay: (k, n) => pay(k, n), points: (o, why) => applyPoints(o, why), risk: n => addRisk(n), badge: key => career.add(key, 1, state.day), inflation: () => F.inflation(state.day) });
    const personal = FVD.Portfolio.create({
      market, rng, day: () => state.day, cash: () => state.cash, feeRate: () => (hq.has('hazine', 3) || hq.teaOn('islem') ? 0 : FVD.Portfolio.FEE), dividendMul: () => (hq.has('hazine', 2) ? 1.25 : 1),
      move(key, amount) { state.cash += amount; state.today[key] += Math.abs(amount); }
    });
    const career = FVD.Career.create(options.store, (type, data) => emit(type, data));
    // Kariyer sayaçları bu koşunun hedef ve kontrat ölçülerini de besler
    const addCareer = career.add;
    career.add = (key, amount, day) => { addCareer(key, amount, day); hq.bump(key, amount); };
    let returns = [];
    const counted = { correct: 0, fakesCaught: 0, robbersCaught: 0 };
    let generator = null, pending = [], postponed = [], arrivalRules = null, arrivalFx = null;
    let closeTimer = 0, closing = null, booked = false, overtimeWait = 0, bribeAmount = 0, warned = false;
    let nextDayExpenses = [], todayExtras = [], forceArmed = null, stalled = false, decided = false, slapped = false, streak = 0, spoken = null, talkCash = 0, seri = 0;
    let cueIn = 0, cueCount = 0, cashArmed = false, goblinSeen = false, vaultWorked = false, miscount = false, stamped = null;

    const os = FVD.OSLogic.create({
      rng, base: ECON.complexBonus,
      emit(type, data) {
        if (type === 'osCode' && data) { forceArmed = null; dlg.codeChanged(data); }
        emit(type, data);
      },
      customer: () => state.customer, rules: () => state.rules, day: () => state.day, fxRate: cur => fxRate(cur),
      offerBonus: () => { const k = hq.has('satis', 2) ? 0.12 : 0; return { upsell: (state.life >= 3 ? 0.15 : 0) + k, counter: k }; }
    });
    const vault = FVD.Vault.create({ rng, emit: vaultEvent, pro: () => !!state.upgrades.proSayac, quick: () => !!state.upgrades.hizliSayac, speed: () => ((hq.cls() || {}).vault || 1) * (hq.has('operasyon', 3) ? 1.25 : 1), customer: () => state.customer });
    const dlg = FVD.DialogueEngine.create({
      rng, emit, teaCost: ECON.teaCost, flags: os.state.discoveredFlags,
      sfx: name => emit('sfx', name),
      cash: () => state.cash,
      drain: () => (hq.staff('cayci') ? 0.7 : 1) * ((hq.cls() || {}).drain || 1) * (hq.teaOn('sakin') ? 0.5 : 1) * hq.mod('drain'),
      activeRules, evidence: () => os.state.matched, code: () => os.state.activeDecisionCode,
      teaLeft: () => ECON.teaMax - state.today.tea,
      bribe: () => state.bribe, bribeOffer, answerBribe, tea, stall, effect: dialogueEffect, partial: () => { const c = state.customer; return c && c.partial && !c.partial.answer ? c.partial : null; }, answerPartial,
      finish: decision => finishDialogue(decision),
      monthly: () => F.payment(state.customer.requestedAmount, F.monthlyRate(state.day), state.customer.requestedTerm || 12),
      eligibility: trueEligibility,
      acceptOffer() {
        const code = os.state.activeDecisionCode;
        code.status = 'ACCEPTED';
        const policy = os.state.policy;
        if (policy && policy.embedded && policy.linked === code.code && policy.status === 'READY') sellPolicy(policy);
        state.stats.offers += 1;
        hq.bump('offers', 1);
        emit('offer', code);
        emit('osCode', code);
      },
      policy: () => { const p = os.state.policy; return p && p.status === 'READY' && !p.embedded ? p : null; },
      answerPolicy(patience) {
        const p = os.state.policy, taken = rng() < FVD.BankOps.policyChance(p.id, os.policyFit(p.id), patience);
        os.state.policyTried.add(p.id);
        if (taken) sellPolicy(p); else { p.status = 'REFUSED'; emit('osPolicy', p); }
        return taken;
      },
      refuseOffer(reason) {
        const code = os.state.activeDecisionCode;
        code.status = 'REFUSED';
        code.invalidReason = reason;
        emit('osCode', code);
      },
      reviseOffer: (amount, term) => os.reviseOffer(amount, term)
    });

    function sellPolicy(p) {
      p.status = 'ACCEPTED';
      os.state.policyTried.add(p.id);
      state.customer.policies.push(p.id);
      if (hq.has('satis', 3)) p.premium = Math.round(p.premium * 1.35);
      earn('policy', p.premium);
      state.bankProfit += FVD.BankOps.policy(p.id).profit;
      applyPoints({ yonetim: 1 }, 'Poliçe');
      career.add('policies', 1, state.day);
      emit('policySold', p);
      emit('hud');
    }

    function vaultEvent(type, data) {
      if (type === 'vaultRun') vaultWorked = true;
      // iş ilerledikçe müşteri sesini duyar: sabır kendiliğinden düşmez, yalnız arkadan bağırdıkça düşer
      if (type === 'vaultStep' || ((type === 'vaultBag' || type === 'vaultDone') && data.fresh)) dlg.touch();
      emit(type, data);
      if (type === 'vaultDone' && data.counted && data.counted.fakes) checkPartial('makine');
    }

    /* ---------- yardımcılar ---------- */
    const isComplex = c => !!(c && c.slip && FVD.OSLogic.COMPLEX.includes(c.slip.type));
    const snapshotStats = () => Object.assign({}, state.stats, { day: state.day, cash: state.cash, strikes: state.strikes, bankProfit: state.bankProfit, factions: Object.assign({}, state.factions) });
    function earn(key, amount) {
      state.cash += amount;
      state.stats.totalEarned += amount;
      state.today[key] += amount;
    }
    function pay(key, amount) {
      state.cash -= amount;
      state.stats.totalSpent += amount;
      if (key) state.today[key] += amount;
    }
    const fxRate = cur => content.fxRate(state.day, cur, state.minute, state.fxSpike);
    const fxNow = () => ({ LAV: fxRate('LAV'), EUK: fxRate('EUK'), MAG: fxRate('MAG') });
    const liveRules = () => Object.assign({}, state.rules, state.day >= 3 ? { fxNow: fxNow() } : null);
    function activeRules() {
      const r = [];
      if (state.rules.morApp) r.push('RULE_MOR_APP_QR', 'RULE_PET');
      if (state.rules.absurd && state.rules.absurd.id === 'KRAVAT') r.push('RULE_TIE');
      return r;
    }
    function trueEligibility() {
      const f = state.customer.file;
      const scenario = dlg.state.scenario;
      if (scenario && scenario.upsellEligibility) return scenario.upsellEligibility;
      const a = F.assess({ income: f.trueIncome, debt: f.debt, score: f.score }, { amount: state.customer.requestedAmount, term: state.customer.requestedTerm }, state.day);
      return F.eligibility({ score: f.score, cashflow: f.cashflow, dti: a.dti, hostile: f.hostile });
    }
    function truth(offer) {
      const f = state.customer.file;
      return F.assess({ income: f.trueIncome, debt: f.debt, score: f.score, roiRisk: f.roiRisk, ledgerPenalty: f.ledgerPenalty, collateral: f.collateral },
        { amount: offer.amount, term: offer.termMonths, collateral: offer.requiresCollateral }, state.day);
    }

    /* ---------- fraksiyonlar ve perkler ---------- */
    function addPoints(faction, amount, why) {
      if (!amount || !(faction in state.factions)) return;
      if (faction === 'yonetim' && amount > 0 && state.hq.debt > 0) {      // torpilin borcu önce kapanır
        const paid = Math.min(state.hq.debt, amount);
        state.hq.debt -= paid;
        amount -= paid;
        if (amount <= 0) return;
      }
      const value = Math.max(0, Math.min(MAX_POINTS, state.factions[faction] + Math.round(amount)));
      const delta = value - state.factions[faction];
      state.factions[faction] = value;
      if (delta) state.reputation.unshift({ day: state.day, minute: state.minute, faction, delta, why: why || '' });
      if (state.reputation.length > 40) state.reputation.length = 40;
      emit('factions', { faction, delta, value });
      content.PERKS.filter(k => k.faction === faction && !state.perks[k.id] && value >= content.PERK_LEVELS[k.level - 1])
        .forEach(k => { state.perks[k.id] = true; emit('perkOpen', k); });
    }
    const fame = v => (v > 0 ? v * (state.life >= 5 ? 2 : 1) * (hq.has('kurul', 1) ? 1.2 : 1) : v);          // adası olana itibar iki kat gelir
    const applyPoints = (points, why) => Object.keys(points || {}).forEach(k => addPoints(k === 'management' ? 'yonetim' : k, fame(points[k]), why));
    const press = id => { if (!state.press.includes(id)) state.press.push(id); };
    function perkCooldown(id) {
      const perk = content.PERKS.find(k => k.id === id);
      if (!perk || !perk.active || !(id in state.perkUsed)) return 0;
      return Math.max(0, state.perkUsed[id] + perk.cooldown - state.day);
    }
    const isCrisis = m => !!(m.effect && (m.effect.minScore || m.effect.fxSpike));
    function canUsePerk(id) {
      const perk = content.PERKS.find(k => k.id === id);
      if (!perk || !perk.active || !state.perks[id] || state.phase !== 'shift' || perkCooldown(id) > 0) return false;
      if (id === 'ifsa') return !!(state.rules.absurd || state.rules.morApp);
      if (id === 'ortbas') return state.strikes > 0;
      if (id === 'erteleme') return pending.some(isCrisis);
      return false;
    }
    function usePerk(id, target) {
      if (!canUsePerk(id)) return false;
      let detail = null;
      if (id === 'ifsa') {
        detail = target === 'morApp' && state.rules.morApp ? 'morApp' : state.rules.absurd ? 'absurd' : 'morApp';
        state.rules = Object.assign({}, state.rules, detail === 'absurd' ? { absurd: null } : { morApp: false });
        state.cancelled[detail] = true;
      } else if (id === 'ortbas') state.strikes -= 1;
      else {
        postponed = postponed.concat(pending.filter(isCrisis));
        pending = pending.filter(m => !isCrisis(m));
      }
      state.perkUsed[id] = state.day;
      emit('perkUsed', { id, detail });
      if (id === 'ifsa') { emit('rulesChanged', { detail }); emit('choices'); }
      return true;
    }
    const glassProof = () => !!state.perks.protokol;
    const scatterFactor = () => (state.upgrades.klips ? 0.25 : 1) * (state.perks.refleks ? 0.4 : 1);
    // GDD 8.1: yaşam giderleri sonsuz modda enflasyon çarpanıyla büyür
    const LIFE = FVD.LifeMarket;
    const absurdCut = day => (state.life >= 5 ? 0 : (state.life >= 4 ? 0.5 : 1) * (state.perks.tepki ? 0.5 : 1) * (F.inSeason(day, 'TAX_MONTH') ? 1.15 : 1) * hq.mod('absurd'));
    const dayExpenses = info => info.expenses.map(e => {
      const inflation = F.inflation(info.day) * (1 - 0.03 * hq.legacy('yastik')), home = LIFE.TIERS[state.life];
      if (e.label === 'Kira' && home.upkeep) return { label: 'Ev bakımı: ' + home.name, amount: Math.round(home.upkeep * inflation) };
      return { label: e.label, amount: Math.ceil(e.amount * inflation * (e.absurd ? absurdCut(info.day) : 1)) };
    }).filter(e => e.amount > 0);
    function tantrum(type) {
      const leaving = decided;
      if (type === 'cam') {
        state.punches += 1;
        const blocked = glassProof() || (!!state.upgrades.zirhliCam && state.punches === 1) || (hq.staff('guvenlik') && rng() < 0.5);
        press('EVENT_GLASS_CRACK');
        if (!blocked) state.cracks = Math.min(MAX_CRACKS, state.cracks + 1);
        emit('tantrum', { type, blocked, cracks: state.cracks, leaving });
      } else {
        slapped = true;
        press('EVENT_SLIPPER_SLAP');
        if (leaving) state.messy = true;
        emit('tantrum', { type, blocked: false, factor: scatterFactor(), leaving });
      }
    }

    /* ---------- diyalog etkileri ---------- */
    function dialogueEffect(e) {
      if (e.cash > 0) {
        state.today.specialLabel = 'Diyalog primleri ve hediyeler';
        const gain = Math.round(e.cash * (state.story.pressDay === state.day ? 1.1 : 1));
        talkCash += gain;
        earn('special', gain);
      } else if (e.cash < 0) pay('gifts', -e.cash);
      if (e.faction) applyPoints(e.faction, state.customer.name);
      if (e.bankProfit) state.bankProfit += e.bankProfit;
      if (e.auditRisk) addRisk(e.auditRisk);
      if (e.reveals) {
        Object.assign(os.state.reveals, e.reveals);
        os.state.intel += 1;
        emit('intel', e.reveals);
      }
      (e.setFlags || []).forEach(flag => {
        if (flag === 'FLAG_SWAGGY_RECOVERED') state.story.swaggyReturnDay = state.day + 2;
        if (flag === 'FLAG_BURAK_THANKS') state.story.burakReturnDay = state.day + 2;
        if (flag === 'FLAG_MORALE') state.story.moraleDay = state.day + 1;
        if (flag === 'FLAG_PRESS_GOOD') state.story.pressDay = state.day + 1;
      });
      if (e.roundCash && state.customer.coin) {
        const slip = state.customer.slip;
        slip.amount = slip.cashOut = state.customer.requestedAmount = state.customer.coin.rounded;
        slip.amountText = content.formatTL(slip.amount);
        state.customer.coin.told = true;
        emit('slipChanged', state.customer);
      }
      if (e.triggerEvent === 'TRIGGER_GLASS_CRACK') tantrum('cam');
      if (e.triggerEvent === 'TRIGGER_SLIPPER_SLAP') tantrum('terlik');
      if (e.triggerEvent === 'TRIGGER_PRESS_SCANDAL') { state.story.scandalDay = state.day + 1; emit('scandal'); }
      if (e.triggerEvent === 'UNLOCK_PERK_BURHI_DISCOUNT') { state.shield = true; emit('shield'); }
      if (e.decisionOverride && e.decisionOverride !== 'FORCE_REJECT') os.autoCode(e.decisionOverride === 'APPROVE_COUNTER' ? 'COUNTER' : 'APPROVE');
      emit('hud');
    }
    function addRisk(amount) {
      state.auditRisk = Math.max(0, Math.min(100, state.auditRisk + amount));
      emit('risk', { value: state.auditRisk, delta: amount });
    }
    function tea() {
      state.today.tea += 1;
      pay('gifts', ECON.teaCost);
      emit('hud');
    }
    function stall() { stalled = true; }
    function finishDialogue(decision) {
      if (!state.customer) return;
      if (decision === 'walkout') walkout();
      else {
        spoken = decision;                         // söz verildi; damgayı oyuncu basar
        dlg.hold(decision, decision === 'red' || !cashDue() || vault.trayTotal() > 0);   // geriye yalnız damga kaldıysa sabır donar
        emit('spoken', { decision });
        emit('choices');
      }
    }

    /* ---------- gün akışı ---------- */
    function startDay(day) {
      state.day = day;
      state.dayInfo = content.getDay(day);
      state.rules = Object.assign({}, state.dayInfo.rules);
      state.minute = OPEN;
      state.midday = false;
      state.pausedByOS = state.inVault = false;
      state.queueNo = 0;
      dlg.stop();
      os.reset();
      vault.startDay();
      Object.assign(state, {
        customer: null, bribe: null, messages: [], sent: [], scoreUpdate: null, fxSpike: 1, fxSpikeAt: null, report: null,
        cracks: 0, punches: 0, messy: false, cancelled: {}, outageLeft: 0
      });
      os.state.serverOutage503 = false;
      market.startDay(day);
      returns = market.due();
      career.best('bestDay', day, day);
      warned = false;
      closing = null;
      booked = false;
      overtimeWait = 0;
      closeTimer = 0;
      todayExtras = nextDayExpenses;
      nextDayExpenses = [];
      state.today = {
        served: 0, correct: 0, mistakes: 0, bonus: 0, security: 0, bribe: 0, special: 0, specialLabel: '',
        invest: 0, policy: 0, claims: 0, fines: 0, gifts: 0, tea: 0, bought: 0, sold: 0, dividend: 0, estate: 0, sip: false, strikes: 0, fx: 0, reasonFree: true,
        goals: 0, contracts: 0, boss: 0, branch: 0, overnight: 0, assist: 0, board: 0, lawsuits: 0, hq: 0, wages: 0, scandal: 0, warned: false, badLoans: 0, losses: 0, startCash: state.cash, pendingBad: []
      };
      morning(day);
      world.vip = !!state.decor.neon;
      generator = content.createGenerator(day, rng, world);
      postponed = postponed.filter(m => (m.effect.minScore || 0) > (state.rules.minScore || 0) || m.effect.fxSpike);
      pending = state.dayInfo.messages.concat(postponed).sort((a, b) => a.minute - b.minute);
      postponed = [];
      state.phase = 'brief';
      emit('day', { day, info: state.dayInfo, restored: false });
    }
    /* Gece olanlar: kapanış, temettü, otomatik emirler, gazete. Özet state.night'ta, sabah genelgesinin üstünde okunur */
    function morning(day) {
      const M = FVD.Market, tick = id => M.byId(id).ticker;
      state.night = [];
      if (day > 1 && market.state.last.CRYPTO_OBC <= -0.45) press('EVENT_CRYPTO_CRASH');
      const paid = personal.payDividends();
      if (paid.length) state.night.push({ kind: 'ok', text: 'Temettü: ' + paid.map(p => tick(p.id) + ' +' + content.formatTL(p.amount)).join(', ') });
      runOrders('sabah').forEach(o => state.night.push({ kind: o.why === 'STOP' ? 'danger' : 'ok', text: orderText(o) }));
      if (state.life >= 2) applyPoints({ yonetim: 10 }, 'Güvenlikli site prestiji');
      if (state.life >= 4 && day % 2 === 0) { hq.giveYp(1); state.night.push({ kind: 'ok', text: LIFE.TIERS[state.life].name + ': +1 Yükseltme Puanı' }); }
      state.bossResult = null;
      hq.morning();
      const season = F.seasonOf(day), id = season && season.id;
      const turned = id !== state.seasonId;
      state.seasonId = id;
      if (turned && season) emit('SEASON_CHANGED', season);
      state.paper = day > 1 ? Object.assign(FVD.Newspaper.compose(state.press, state.told, rng), { season: turned ? id : null }) : null;
      state.press = [];
    }
    const orderText = o => o.code + ': ' + (o.why === 'STOP' ? 'Stop-Loss' : 'Take-Profit') + ' çalıştı, ' + FVD.Market.byId(o.id).ticker + ' %' + Math.round(Math.abs(o.change) * 100) + (o.change < 0 ? ' düşüşte' : ' yükselişte') + ' satıldı. Kasaya ' + content.formatTL(o.amount - o.fee) + '.';
    function runOrders(when) {
      const filled = personal.evalAutoOrders();
      filled.forEach(o => emit('PERSONAL_ORDER_FILLED', Object.assign({ when, text: orderText(o) }, o)));
      return filled;
    }

    /* ---------- kayıt: her zaman sabahın görüntüsü ---------- */
    function snapshot() {
      if (state.phase !== 'brief') return null;
      const s = Object.assign({}, state, { dayInfo: null, customer: null });
      return JSON.parse(JSON.stringify({ state: s, day: state.day, cash: state.cash, version: content.GAME_VERSION, streak, seri, pending, todayExtras, pool: world.pool.dump(), boxes: world.safe.boxes, market: market.dump(), personal: personal.dump() }));
    }
    function restore(data) {
      const d = JSON.parse(JSON.stringify(data));
      Object.keys(d.state).forEach(k => {                  // eski kayıtta olmayan alanlar varsayılanıyla kalır
        const now = state[k], old = d.state[k], plain = v => v && typeof v === 'object' && !Array.isArray(v);
        state[k] = plain(now) && plain(old) ? Object.assign(now, old) : old;
      });
      state.dayInfo = content.getDay(state.day);
      state.customer = null;
      state.phase = 'brief';
      ({ streak, seri, pending, todayExtras } = d);
      nextDayExpenses = [];
      world.pool.load(d.pool);
      world.safe.boxes.splice(0, 16, ...d.boxes);
      market.load(d.market);
      personal.load(d.personal);
      Object.keys(counted).forEach(k => { counted[k] = state.stats[k]; });
      returns = market.due();
      world.vip = !!state.decor.neon;
      world.tutorial = false;
      generator = content.createGenerator(state.day, rng, world);
      os.reset();
      os.state.serverOutage503 = false;
      vault.startDay();
      emit('day', { day: state.day, info: state.dayInfo, restored: true });
    }

    /* ---------- emlak ve ofis ---------- */
    const trading = () => state.phase === 'shift' || state.phase === 'closing';
    function buyLife() {
      const next = LIFE.TIERS[state.life + 1];
      if (!trading() || state.day < 3 || !next || state.cash < next.price) return false;
      pay('estate', next.price);
      state.life += 1;
      if (next.id === 'mustakil') { state.story.burakEnvyDay = state.day + 1; press('EVENT_BOUGHT_DETACHED_HOUSE'); }
      if (next.id === 'ada') career.add('islands', 1, state.day);
      emit('LIFE_TIER_UPGRADED', next);
      emit('hud');
      return true;
    }
    function buyLuxury(id) {
      const item = LIFE.LUXURIES.find(l => l.id === id);
      if (!trading() || state.day < 3 || !item || state.decor[id] || state.cash < item.price) return false;
      pay('estate', item.price);
      state.decor[id] = true;
      emit('luxury', item);
      emit('hud');
      return true;
    }
    const canSip = () => !!state.decor.kahveMakinesi && trading() && !!state.customer && !state.customer.robberyNote && !state.today.sip && !decided;
    function sip() {
      if (!canSip() || !dlg.refresh()) return false;
      state.today.sip = true;
      emit('sip');
      return true;
    }
    const teaReady = () => state.hq.tea.due && state.phase === 'shift' && !state.customer && !state.inVault && !state.pausedByOS;
    /* Haberin gerçek yönü biliniyor mu: çay molası sızıntısı ya da analist */
    const leaks = n => hq.teaOn('kulis') || (hq.staff('analist') && n.source !== 'RESMI');
    const trade = {
      buy: (id, amount) => { const r = trading() && state.day >= 2 ? personal.buy(id, amount) : { ok: false, reason: 'Borsa mesai saatinde açık.' }; if (r.ok) emit('hud'); return r; },
      sell: (id, ratio) => { const r = trading() ? personal.sell(id, ratio) : { ok: false, reason: 'Borsa mesai saatinde açık.' }; if (r.ok) emit('hud'); return r; },
      orders: (id, stop, take) => personal.setOrders(id, stop, take)
    };
    function beginShift() {
      if (state.phase !== 'brief') return false;
      state.phase = 'shift';
      emit('shift', { day: state.day });
      return true;
    }
    function deliverMessages() {
      while (pending.length && pending[0].minute <= state.minute) {
        const msg = Object.assign({}, pending.shift(), { read: false, answered: null });
        state.messages.push(msg);
        const e = msg.effect || {};
        if (e.minScore > (state.rules.minScore || 0)) {
          state.rules = Object.assign({}, state.rules, { minScore: e.minScore });
          state.scoreUpdate = e.minScore;
        }
        if (e.fxSpike) {
          state.fxSpike = e.fxSpike;
          state.fxSpikeAt = state.minute;
          os.invalidateFx();
          emit('fxSpike', { factor: e.fxSpike });
        }
        if (e.outage503) {
          state.outageLeft = e.outage503;
          os.state.serverOutage503 = true;
          if (state.customer) state.customer.offline = true;
        }
        emit('message', msg);
      }
    }
    function tick(dt) {
      if (state.pausedByOS) return;
      vault.tick(dt);                              // makine gerçek zamanlı çalışır
      if (state.inVault) { vaultTick(dt); dt *= hq.has('operasyon', 1) ? 0.5 : VAULT_SPEED; }
      if (state.phase === 'shift' || state.phase === 'closing') dlg.tick(dt);
      if (state.phase === 'shift') {
        const slow = (state.upgrades.espresso ? ESPRESSO : 1) * (state.decor.kahveMakinesi ? 1.1 : 1) * (state.life >= 1 && state.minute < MIDDAY ? 1.08 : 1) * (hq.teaOn('cay') ? 1.15 : 1);
        const speed = (CLOSE - OPEN) / (DAY_SECONDS * slow);
        state.minute = Math.min(CLOSE, state.minute + dt * speed);
        deliverMessages();
        if (!state.midday && state.minute >= MIDDAY) {
          state.midday = true;
          if (state.day >= 2) { market.midday(); emit('marketTick'); runOrders('12:30'); }
          if (state.day >= FVD.Branch.TEA_FROM) state.hq.tea.due = true;
        }
        const crisis = pending.find(isCrisis);
        if (state.perks.vip && !warned && crisis && crisis.minute - state.minute <= WARNING_SECONDS * speed) {
          warned = true;
          emit('crisisWarning', crisis);
        }
        emit('clock', { minute: state.minute });
        // Çift kuyruk: 17:00'den sonra birkaç müşteri daha; 20 sn kimse çağrılmazsa kepenk iner
        if (state.minute >= CLOSE && state.hq.overtime > 0) {
          if (!overtimeWait) emit('overtime', { left: state.hq.overtime });
          overtimeWait += state.customer ? 0.0001 : dt;
          if (overtimeWait > 20) state.hq.overtime = 0;
        }
        if (state.minute >= CLOSE && !state.hq.overtime) {
          state.phase = 'closing';
          closeTimer = CLOSE_DELAY;
          emit('shiftOver', { waiting: !!state.customer });
        }
      } else if (state.phase === 'closing' && !state.customer) {
        closeTimer -= dt;
        if (closeTimer <= 0) closeBooks();
      }
    }
    /* Mesai sonu: önce batık krediler, sonra denetim, en son bilanço */
    function closeBooks() {
      if (!closing) {
        closing = state.today.pendingBad.map(b => () => {
          const fine = Math.min(ECON.badLoanCap - state.today.badLoans, Math.round(b.amount * ECON.badLoanRate));
          state.today.badLoans += Math.max(0, fine);
          strike('batik', Math.max(0, fine), b.customer, 'onay', b.faults, 'losses');
        });
        const risk = Math.round(state.auditRisk * (state.perks.arkaKapi ? 0.5 : 1));
        if (risk > 0) {
          closing.push(() => {
            if (rng() * 100 < risk) {
              state.auditRisk = 0;
              strike('denetimSonu', ECON.auditFine, null, 'onay', [], 'fines', { risk });
            } else {
              state.auditRisk = Math.floor(state.auditRisk / 2);
              emit('auditPassed', { risk });
              return false;
            }
          });
        }
      }
      while (closing.length) {
        if (closing.shift()() !== false) {
          if (fired()) return end('kovulma');
          closeTimer = 1;
          return;
        }
      }
      if (!booked) {                               // şube defteri: boss, kontrat, ortaklık, maaşlar
        booked = true;
        hq.evening().sued.forEach(r => closing.push(() => strike('dava', 0, null, 'onay', [], null, { client: r.contract.client, amount: r.amount })));
        if (closing.length) return closeBooks();
      }
      openReport();
    }

    /* Üçüncü ihtar. Şubenin tamamı memurunsa kovacak kimse yoktur: ağır ceza ödenir, sicil sıfırlanır */
    function fired() {
      if (state.strikes < MAX_STRIKES) return false;
      if (state.hq.equity < 100) return true;
      const fine = Math.round(FVD.Branch.OWNER_FINE * F.inflation(state.day));
      pay('fines', fine);
      state.strikes = 0;
      emit('ownerSaved', { fine });
      return false;
    }

    /* ---------- arka kasa odası ---------- */
    const cueOf = c => VAULT_CUES[c.special] ? c.special : 'genel';
    function nextCue() {
      const [a, b] = VAULT_CUES[cueOf(state.customer)].every;
      cueIn = a + rng() * (b - a);
    }
    function goVault() {
      if (state.inVault || state.pausedByOS || (state.phase !== 'shift' && state.phase !== 'closing')) return false;
      if (state.customer && state.customer.robberyNote) { emit('vaultBlocked'); return false; }
      state.inVault = true;
      vault.layOwn();
      state.vaultTime = 0;
      vaultWorked = false;
      cueCount = 0;
      if (state.customer) { nextCue(); cueIn *= 0.4; }
      emit('VAULT_OPENED');
      return true;
    }
    function leaveVault() {
      if (!state.inVault) return false;
      state.inVault = false;
      if (vaultWorked) dlg.touch();               // boş gidip gelmek müşteriyi oyalamaz
      const goblin = !!state.customer && state.customer.special === 'burhi' && state.vaultTime >= GOBLIN_AFTER;
      if (spoken === 'onay' && vault.trayTotal() > 0) dlg.hold(spoken, true);   // nakit hazır: geriye yalnız damga kaldı
      emit('VAULT_CLOSED', { goblin, first: goblin && !goblinSeen });
      if (goblin) goblinSeen = true;
      emit('choices');
      return true;
    }
    function vaultTick(dt) {
      state.vaultTime += dt;
      if (!state.customer) return;
      cueIn -= dt;
      if (cueIn > 0) return;
      const id = cueOf(state.customer), cue = VAULT_CUES[id], own = id === 'genel' && state.customer.talk && state.customer.talk('kasa'), lines = own ? [own] : content.VAULT_LINES[id];
      emit('vaultCue', { id, name: state.customer.name, sfx: cue.sfx, text: lines[cueCount % lines.length] });
      cueCount += 1;
      nextCue();
      if (cue.anger && !state.customer.tutorial) dlg.annoy(cue.anger);
    }
    /* Müşteriye elden verilecek tutar (yoksa 0) */
    const cashDue = () => (state.customer && state.customer.slip && state.customer.slip.cashOut) || 0;
    const bringsCash = c => c.slip.type === 'yatirma' || !!(c.invest && c.invest.cash);
    /* Onayın para tarafı: çekimde teslim, yatırmada sayım */
    function settleCash(c, result, after) {
      const due = cashDue(), given = vault.trayTotal();
      if (due) {
        const diff = given - due;
        vault.deliver();
        if (diff) {
          result.ok = false;
          result.outcome = 'sayim';
          result.diff = diff;
          after.push(() => strike('sayim', Math.min(Math.abs(diff), ECON.countDiffCap), c, 'onay', [], null, { diff, target: due, coinAsked: !!c.coin && !c.coin.told }));
        } else countBonus(result);
      } else if (c.slip && bringsCash(c)) {
        if (vault.state.counted) countBonus(result);
        if (c.partial && c.partial.answer === 'durust') {
          earn('bonus', ECON.cleanBonus);
          result.clean = ECON.cleanBonus;
          state.stats.fakesCaught += 1;
        }
        vault.bank(c.notes);
      }
    }
    function countBonus(result) {
      hq.bump('counts', 1);
      earn('bonus', ECON.countBonus);
      result.counted = ECON.countBonus;
    }

    /* ---------- kısmi sahte yatırma (DIALOGUE_DESIGN §3.9) ---------- */
    function checkPartial(source) {
      const c = state.customer;
      if (!c || !c.slip || c.slip.type !== 'yatirma' || c.partial) return;
      const sum = list => list.reduce((t, n) => t + n.value * (n.count || 1), 0);
      const fake = sum(c.notes.filter(n => n.fake)), total = sum(c.notes);
      if (!fake || fake === total) return;           // hepsi sahteyse yatıracak bir şey yok
      c.partial = { total, fake, real: total - fake, source, answer: null };
      os.discover('FLAG_PARTIAL_COUNTERFEIT');
      emit('partial', c.partial);
      emit('choices');
    }
    /* Müşteriye soruldu: dürüst %65, vazgeçen %20, dolandırıcı %15 */
    function answerPartial() {
      const c = state.customer, roll = rng(), p = c.partial;
      p.answer = roll < 0.65 ? 'durust' : roll < 0.85 ? 'vazgecti' : 'dolandirici';
      if (p.answer === 'durust') {
        c.seized = c.notes.filter(n => n.fake);
        c.notes = c.notes.filter(n => !n.fake);
        c.slip.amount = c.requestedAmount = p.real;
        c.slip.amountText = content.formatTL(p.real);
        vault.seize();
        emit('slipChanged', c);
        emit('seized', c);
      } else if (p.answer === 'dolandirici') {
        c.bribe = { amount: ECON.fakeBribe, text: '' };
        state.bribe = 'bekliyor';
      }
      emit('partialAnswer', p);
      return p;
    }

    /* ---------- ObrukOS ---------- */
    function openOS() {
      if (state.inVault) return false;
      if (state.pausedByOS || (state.phase !== 'shift' && state.phase !== 'closing')) return false;
      if (state.customer && state.customer.robberyNote) { emit('osBlocked'); return false; }
      state.pausedByOS = true;
      emit('OS_OPENED');
      return true;
    }
    function closeOS() {
      if (!state.pausedByOS) return false;
      state.pausedByOS = false;
      dlg.touch();
      emit('OS_CLOSED');
      emit('choices');
      return true;
    }
    function markUv() {
      if (state.customer && !state.customer.uvScanned) { state.customer.uvScanned = true; emit('uvScanned'); }
      checkPartial('uv');
    }
    function answerMail(id, key) {
      const m = state.messages.find(x => x.id === id);
      if (!m || !m.offer || m.answered || !m.offer[key]) return null;
      const fx = m.offer[key];
      m.answered = key;
      if (fx.cash > 0) { state.today.specialLabel = 'Diyalog primleri ve hediyeler'; earn('special', fx.cash); }
      if (fx.cash < 0) pay('gifts', -fx.cash);
      applyPoints(fx.points, m.from);
      if (fx.auditRisk) addRisk(fx.auditRisk);
      state.sent.unshift({ minute: state.minute, to: m.from, title: 'YNT: ' + m.title, text: { kabul: 'Kabul edildi.', red: 'Reddedildi.', ihbar: 'Müdüre iletildi.' }[key], reply: fx.reply });
      emit('hud');
      return fx;
    }

    /* ---------- müşteri ---------- */
    function seat(customer) {
      state.customer = customer;
      decided = false;
      slapped = false;
      forceArmed = null;
      stalled = false;
      spoken = null;
      talkCash = 0;
      customer.policies = [];
      customer.uvScanned = false;
      customer.offline = false;
      customer.requestedAmount = customer.slip ? customer.slip.amount : 0;
      customer.requestedTerm = customer.slip ? customer.slip.term : 0;
      cashArmed = false;
      vault.newCustomer();
      state.queueNo += 1;
      const ticket = customer.ticket || { no: null, label: null };
      customer.ticketNo = ticket.no == null ? state.queueNo : ticket.no < 0 ? (state.queueNo + ticket.no > 0 ? state.queueNo + ticket.no : 990 + state.queueNo) : ticket.no;
      customer.ticketLabel = ticket.label || null;
      state.bribe = customer.bribe ? 'bekliyor' : null;
      if (customer.special) state.story.met[customer.special] += 1;
      if (customer.special === 'swaggyFakir') state.story.ygcRefused = false;
      if (customer.scenarioId === 'burak_return') state.story.burakReturnDay = null;
      if (customer.scenarioId === 'burak_envy') state.story.burakEnvyDay = null;
      if (customer.scenarioId === 'swaggy_return') state.story.swaggyReturnDay = null;
      if (state.outageLeft > 0) state.outageLeft -= 1;
      else os.state.serverOutage503 = false;
      customer.offline = os.state.serverOutage503;
      arrivalRules = state.rules;
      arrivalFx = state.day >= 3 ? fxNow() : null;
      os.reset();
      const messy = state.messy;
      state.messy = false;
      emit('customer', { customer, messy, factor: scatterFactor(), quick: hq.has('operasyon', 3) });
      if (customer.bill && customer.bill.fake && hq.has('guvenlik', 4)) emit('billWarning', customer);
      dlg.start(customer, {
        patienceBonus: (state.story.moraleDay === state.day ? 15 : 0) + (state.life >= 2 ? 10 : 0) + (hq.teaOn('cay') ? 20 : 0),
        patienceMul: (F.inSeason(state.day, 'HOLIDAY_RUSH') ? 0.85 : 1) * (hq.has('satis', 1) ? 1.2 : 1),
        drainMul: customer.tutorial ? 0 : state.story.scandalDay === state.day ? 1.2 : 1
      });
      return customer;
    }
    const context = () => ({ minute: state.minute, rules: state.rules, story: state.story, fx: fxRate, factions: state.factions });
    function callNext() {
      if (state.phase !== 'shift' || state.customer || state.pausedByOS || state.inVault) return null;
      if (returns.length && state.queueNo % 2 === 0 && generator.back) return seatReturn(returns.shift());     // sözleşilen gün: sıranın önü
      if (state.minute >= CLOSE) { state.hq.overtime -= 1; overtimeWait = 0.0001; }
      let c = generator.next(context());
      for (let i = 0; i < 2 && sideDesk(c); i++) c = generator.next(context());
      return seat(c);
    }
    /* Personelin müşteriyi gişeye varmadan karşılaması */
    function sideDesk(c) {
      if (c.robberyNote && hq.staff('guvenlik')) {
        state.stats.robbersCaught += 1;
        press('EVENT_ROBBER_CAUGHT');
        miscount = false;
        stamped = null;
        emit('guarded', { amount: reward('security', ECON.securityReward * (state.perks.refleks ? 2 : 1)) });
        return true;
      }
      const plain = c.kind === 'normal' && !c.special && !c.scenarioId && c.slip && ['cekme', 'yatirma', 'vergi'].includes(c.slip.type);
      if (!plain || !hq.staff('asistan') || rng() >= 0.25) return false;
      state.queueNo += 1;
      earn('assist', ECON.assistBonus);
      emit('assisted', { name: c.name, amount: ECON.assistBonus });
      return true;
    }
    function seatReturn(p) {
      const c = seat(generator.back(p, context()));
      if (p.result.kind === 'baskin') emit('storm', { customer: c, portfolio: p });
      return c;
    }
    function summon(id) {        // deneme ve test için: karakteri hemen gişeye çağırır
      if (state.phase !== 'shift' || state.customer || state.pausedByOS || state.inVault) return null;
      return seat(typeof id === 'string' ? generator.special(id, context()) : generator.make(id, context()));
    }
    function bribeOffer() { return Math.round(state.customer.bribe.amount * (state.perks.arkaKapi ? 1.25 : 1)); }
    function answerBribe(accept) {
      if (!state.customer || state.bribe !== 'bekliyor') return false;
      state.bribe = accept ? 'kabul' : 'red';
      const amount = bribeAmount = bribeOffer();
      if (accept) state.cash += amount;
      dlg.say(accept ? 'Güzel. Şimdi şu damgayı da vurdun mu, tanışmamış oluruz.' : 'Peki. Bazı insanlara iyilik yaramıyor.');
      emit('bribeResult', { accepted: !!accept, amount });
      return true;
    }

    function strike(kind, fineOverride, customer, decision, faults, bucket, extra) {
      const boss = FVD.Branch.bossOf(state.day), strict = !!boss && boss.id === 'MUFETTIS';
      streak = 0;
      state.stats.mistakes += 1;
      state.today.mistakes += 1;
      // Günün ilk sıradan hatası sözlü uyarıdır; ağır kusurlar doğrudan ihtardır
      const mild = !strict && !state.today.warned && ['hata', 'yanlisAlarm'].includes(kind);
      if (mild) {
        state.today.warned = true;
        applyPoints(content.FACTION_RULES.mistake, 'Uyarı');
        notice(kind, 0, customer, decision, faults, 0, bucket, Object.assign({ warning: true }, extra));
        return;
      }
      const saved = hq.pardon();
      if (saved) {                                 // hak varsa ihtar yazılmaz; para cezası ayrıca kesilir
        applyPoints(content.FACTION_RULES.mistake, saved);
        notice(kind, fineOverride || 0, customer, decision, faults, 0, bucket, Object.assign({ warning: true, pardon: saved }, extra));
        emit('pardoned', { by: saved });
        return;
      }
      state.strikes += 1;
      state.today.strikes += 1;
      hq.bump('strikes', 1);
      const fine = fineOverride != null ? fineOverride : ECON.fines[Math.min(state.strikes, ECON.fines.length) - 1];
      applyPoints(content.FACTION_RULES.mistake, 'İhtar');
      notice(kind, fine, customer, decision, faults, state.strikes, bucket, extra);
    }
    function notice(kind, amount, customer, decision, faults, strikeNo, bucket, extra) {
      let fine = amount;
      const shield = state.shield && fine > 0;
      if (shield) { fine = Math.ceil(fine / 2); state.shield = false; }
      if (fine) pay(bucket || 'fines', fine);
      const citation = content.citation(Object.assign({ customer, decision, faults, strikeNo, fine, kind, shield }, extra));
      state.lastCitation = citation;
      state.history.unshift({ day: state.day, minute: state.minute, title: citation.title, lines: citation.lines, fine, strike: strikeNo > 0 });
      emit('citation', citation);
    }
    function reward(key, amount) {
      if (miscount) return 0;                      // para yanlış sayıldıysa işlem doğru sayılmaz
      const boost = key === 'bonus' ? (F.inSeason(state.day, 'HOLIDAY_RUSH') ? 1.25 : 1) * (state.decor.altinDamga && stamped === 'onay' ? 1.15 : 1) * hq.mod('bonus') : 1;
      const value = Math.round(amount * (state.story.pressDay === state.day ? 1.1 : 1) * boost);
      state.stats.correct += 1;
      state.today.correct += 1;
      streak += 1;
      if (streak >= STREAK_CLEARS && state.strikes > 0) {
        streak = 0;
        state.strikes -= 1;
        emit('strikeCleared');
      }
      if (state.customer && state.customer.slip && state.customer.slip.type === 'doviz') { state.today.fx += 1; hq.bump('fx', 1); }
      applyPoints(content.FACTION_RULES.correct, 'Doğru işlem');
      earn(key, value);
      if (state.upgrades.ciftMuhur && ++seri % ECON.seriEvery === 0) { earn('bonus', ECON.seriBonus); emit('seri', { amount: ECON.seriBonus }); }
      return value;
    }

    /* ---------- karar ---------- */
    function codeProblem(decision) {
      const c = state.customer, code = os.state.activeDecisionCode;
      if (!isComplex(c) || decision === 'guvenlik' || c.offline) return null;
      if (decision === 'onay') {
        if (!code || code.type === 'REJECT') return 'Kompleks işlem ObrukOS onay kodu ister.';
        if ((code.type === 'COUNTER' || code.type === 'UPSELL') && code.status !== 'ACCEPTED') {
          return code.status === 'REFUSED' ? 'Müşteri bu teklifi reddetti. Yeni kod gerekir.' : 'Teklif henüz müşteriye sunulup kabul edilmedi.';
        }
        return null;
      }
      return code && code.type === 'REJECT' ? null : 'Resmi red için gerekçeli OBR-RED kodu gerekir.';
    }

    /* 503'te kod yenilenemez: eskimiş ya da karara uymayan kod yok sayılır, damga kodsuz işlenir */
    function usableCode(c, decision) {
      const code = os.state.activeDecisionCode;
      if (!code || !c.offline) return code;
      const offer = code.type === 'COUNTER' || code.type === 'UPSELL';
      const fits = decision === 'onay' ? code.type !== 'REJECT' && !code.invalidReason && (!offer || code.status === 'ACCEPTED') && (code.type !== 'TAX' || code.payload.amount === c.bill.total) : code.type === 'REJECT';
      return fits ? code : null;
    }
    function decide(decision) {
      if ((state.phase !== 'shift' && state.phase !== 'closing') || !state.customer || state.pausedByOS || state.inVault || decided) return null;
      if (!['onay', 'red', 'guvenlik'].includes(decision)) return null;
      const customer = state.customer;
      const override = dlg.state.override;
      const free = decision === 'onay' ? !!override && override !== 'FORCE_REJECT' : decision === 'red' && (override === 'FORCE_REJECT' || spoken === 'red');
      if (((override && override !== 'FORCE_REJECT') || spoken === 'onay') && decision !== 'onay') {      // ödülünü aldığı sözden dönemez
        emit('promised');
        return { blocked: true };
      }
      if ((override === 'FORCE_REJECT' || spoken === 'red') && decision === 'onay') {
        emit('refused');
        return { blocked: true };
      }
      const problem = free ? null : codeProblem(decision);
      if (problem && forceArmed !== decision) {
        forceArmed = decision;
        emit('codeMissing', { decision, reason: problem });
        return { blocked: true };
      }
      if (decision === 'onay' && cashDue() && !vault.trayTotal() && !cashArmed) {
        cashArmed = true;
        emit('cashMissing', { target: cashDue() });
        return { blocked: true };
      }
      if (decision === 'onay' && !cashArmed && customer.slip && bringsCash(customer) && !vault.state.counted && customer.notes.some(n => n.count === 100)) {
        cashArmed = true;
        emit('countMissing');
        return { blocked: true };
      }
      if (state.bribe === 'bekliyor') answerBribe(false);
      const bribed = state.bribe === 'kabul';
      const verdict = content.evaluate(customer, liveRules());
      const earlier = content.evaluate(customer, Object.assign({}, arrivalRules, arrivalFx ? { fxNow: arrivalFx } : null));
      const accepted = verdict.accept.includes(decision) || earlier.accept.includes(decision) || (customer.kind === 'rusvet' && decision === 'guvenlik') ||
        (customer.offline && decision === 'onay' && verdict.faults.every(f => NET_FAULTS.includes(f.code)));
      const faults = verdict.faults;
      const faked = faults.some(f => f.code === 'SAHTE_PARA' || f.code === 'SAHTE_BELGE' || f.code === 'MASAK' || f.code === 'SAHTE_FATURA' || f.code === 'YASAK');
      const code = usableCode(customer, decision);
      const special = customer.event ? customer.event.outcomes[decision] : null;

      decided = true;
      stamped = decision;
      miscount = decision === 'onay' && !!cashDue() && vault.trayTotal() !== cashDue();
      const act = { customer, decision, override, accepted, verdict, faults, faked, code, special, bribed, late: earlier.accept.includes(decision) };
      const result = { customer, decision, ok: true, earned: 0, extra: 0, outcome: 'dogru', tantrum: null };
      const after = [];                       // 'resolved' olayından sonra kesilecek ihtarlar
      if (customer.robberyNote) resolveRobbery(act, result, after);
      else if (bribed && decision === 'onay') resolveBribe(act, result, after, problem);
      else {
        if (bribed) state.cash -= bribeAmount;      // zarf iade
        if (customer.kind === 'rusvet' && accepted) applyPoints(content.FACTION_RULES.bribeRefused, 'Zarf reddi');
        if (problem) {
          result.ok = false;
          result.outcome = 'prosedur';
          after.push(() => strike('prosedur', null, customer, decision, faults));
        } else if (free && decision === 'onay') {
          result.outcome = 'diyalog';
          if (!miscount) { state.stats.correct += 1; state.today.correct += 1; }
        } else if (decision === 'onay') resolveApprove(act, result, after);
        else if (decision === 'red') resolveReject(act, result, after, free);
        else resolveSecurity(act, result, after);
      }
      if (decision === 'onay' && ['dogru', 'diyalog', 'esnetme', 'onaylandi', 'donus'].includes(result.outcome)) settleCash(customer, result, after);
      else if (decision !== 'onay' && result.ok && vault.state.counted) countBonus(result);
      // Diyalogsuz damga: karakterin yedek tepkisi
      if (special && !override && !customer.robberyNote) {
        after.push(() => {
          const lifted = decision === 'onay' && special.bend && !faults.length;
          applyPoints(lifted ? Object.assign({}, special.points, { yonetim: 0 }) : special.points, customer.name);
          if (special.tomorrow) nextDayExpenses.push(special.tomorrow);
          if (special.tantrum) tantrum(special.tantrum);
        });
        result.tantrum = special.tantrum || null;
      }
      if (customer.special === 'swaggy') state.story.ygcRefused = decision !== 'onay';
      leave(result, after);
      return result;
    }

    /* Yatırımcının vadesi: karar ne olursa olsun sonuç dosyaya işler (§1.4, §4.2) */
    function settleReturn(result, after) {
      const c = result.customer, p = c.portfolio, r = p.result;
      if (hq.has('hazine', 1)) r.commission = Math.round(r.commission * 1.15);
      if (hq.has('satis', 4)) r.compensation = Math.round(r.compensation * 0.65);
      market.finish(p);
      world.pool.release(p.castId);
      career.add('profit', r.profit, state.day);
      if (r.kind === 'baskin') {
        career.add('storms', 1, state.day);
        result.storm = r;
        after.push(() => {
          if (r.strike) strike('yatirim', r.compensation, c, 'onay', [], 'claims');
          else notice('yatirim', r.compensation, c, 'onay', [], 0, 'claims');
        });
      } else if (r.profit >= 0 && result.decision === 'onay' && result.ok) {
        earn('invest', r.commission);
        result.commission = r.commission;
        career.add('commission', r.commission, state.day);
        if (r.kind === 'kar') {
          applyPoints({ yonetim: 3, jaharia: 2 }, 'Kârlı yatırım');
          career.add('profits', 1, state.day);
          career.add('points', Math.round(r.pct * 100), state.day);
        }
        if (r.pct >= 0.5) career.add('moonshots', 1, state.day);
        if (r.pct >= 0.2 || r.profit >= 20000) press('EVENT_HIGH_INVESTMENT_PROFIT');
      }
      emit('settled', { customer: c, portfolio: p });
    }
    /* Alper ya da Alpcan geri çevrilirse borsa da duyar */
    const GOSSIP = {
      alper: { inst: 'STOCK_GISE', bias: -0.18, source: 'KULIS', title: 'SON DAKİKA: Ünlü yönetmen gişeden eli boş döndü', text: 'Kredi çıkmayınca vizyon takvimi rafa kalktı. GişeFilmleri yatırımcısı fragmanla yetiniyor.' },
      swaggy: { inst: 'STOCK_TRLK', bias: 0.16, source: 'KULIS', title: 'SON DAKİKA: Merkez şubede terlik sesi duyuldu', text: 'Tanıklar “ŞAP” dedi. TerlikHold bunu ücretsiz tanıtım saydı.' }
    };

    function leave(result, after) {
      dlg.stop();
      const gone = result.customer;
      if (gone.portfolio) settleReturn(result, after);
      if (GOSSIP[gone.special] && result.decision !== 'onay' && state.day >= 2) market.publish(GOSSIP[gone.special], Math.min(CLOSE, state.minute));
      if (gone.special === 'alper' && result.decision !== 'onay') press('EVENT_CAGLAR_DELAY');
      if (slapped) state.messy = true;            // terlik indiyse sonraki belgeler de dağınık iner
      vault.clear();
      state.customer = null;
      state.bribe = null;
      state.stats.served += 1;
      state.today.served += 1;
      career.add('served', 1, state.day);
      emit('resolved', result);
      after.forEach(fn => fn());
      [['correct', 'correct'], ['fakes', 'fakesCaught'], ['robbers', 'robbersCaught']].forEach(([key, from]) => {
        const gain = state.stats[from] - counted[from];
        if (gain > 0) career.add(key, gain, state.day);
        if (gain > 0 && key === 'fakes' && hq.has('guvenlik', 1)) earn('security', 150 * gain);
        counted[from] = state.stats[from];
      });
      os.state.activeDecisionCode = null;
      emit('osCode', null);
      if (fired()) end('kovulma');
      else if (state.phase === 'closing') closeTimer = CLOSE_DELAY;
    }

    function resolveRobbery(a, result, after) {
      if (a.decision === 'guvenlik') {
        state.stats.robbersCaught += 1;
        press('EVENT_ROBBER_CAUGHT');
        result.earned = reward('security', (ECON.securityReward + (stalled ? STALL_BONUS : 0)) * (state.perks.refleks ? 2 : 1));
        result.outcome = 'yakalandi';
      } else if (a.decision === 'red') result.outcome = 'kacti';
      else {
        result.ok = false;
        result.outcome = 'soygun';
        after.push(() => strike('soygun', ECON.robberyFine, a.customer, a.decision, a.faults));
      }
    }
    function resolveBribe(a, result, after, problem) {
      state.stats.bribes += 1;
      state.stats.totalEarned += bribeAmount;
      state.today.bribe += bribeAmount;
      let audited = rng() < ECON.auditChance * (state.perks.arkaKapi ? 0.5 : 1);
      if (audited && state.hq.cover) { audited = false; state.hq.cover = false; after.push(() => emit('covered')); }      // torpilli: bir kerelik
      result.ok = !audited && !problem;
      result.outcome = audited ? 'denetim' : problem ? 'prosedur' : 'rusvet';
      after.push(() => {
        applyPoints(content.FACTION_RULES.bribeTaken, 'Zarf');
        if (a.customer.partial) addRisk(ECON.fakeBribeRisk);     // sahteyi bilerek yatırdı
        if (audited) strike('denetim', ECON.auditFine, a.customer, a.decision, a.faults);
        else if (problem) strike('prosedur', null, a.customer, a.decision, a.faults);
      });
    }
    function resolveApprove(a, result, after) {
      const c = a.customer, p = a.code && a.code.payload;
      if (a.code && a.code.type === 'FX') {
        const slip = c.slip.fx;
        if (a.code.invalidReason) {                 // sıçramadan önceki kurla damga
          const gap = Math.round(Math.abs(fxRate(p.cur) - p.rate) * p.units);
          result.ok = false;
          result.outcome = 'eskiKur';
          after.push(() => notice('eskiKur', Math.max(2500, Math.min(10000, gap)), c, 'onay', a.faults, 0));
          return;
        }
        if (a.accepted && (p.cur !== slip.cur || p.units !== slip.units)) {
          result.ok = false;
          result.outcome = 'prosedur';
          after.push(() => strike('prosedur', null, c, 'onay', []));
          return;
        }
      }
      const plain = !a.code || a.code.type === 'APPROVE';
      const hard = a.accepted ? [] : a.faults.filter(f => !LATE_FAULTS.includes(f.code));
      if (hard.length || (a.special && a.special.bend && !a.accepted && plain)) {
        if (a.special && a.special.bend) {          // karakter için bilerek esnetme: risk gün sonuna birikir
          addRisk(Math.round((a.special.risk || 0) * 100));
          result.outcome = 'esnetme';
          if (a.special.cash) { state.today.specialLabel = 'Diyalog primleri ve hediyeler'; earn('special', a.special.cash); result.extra = a.special.cash; }
          return;
        }
        result.ok = false;
        result.outcome = 'hata';
        after.push(() => strike('hata', null, c, 'onay', a.faults));
        return;
      }
      if (c.portfolio) {
        const kind = c.portfolio.result.kind;
        result.outcome = 'donus';
        if (kind !== 'baskin' && kind !== 'agir') result.earned = reward('bonus', ECON.bonus);
        return;
      }
      if (c.bill && a.code && p.amount !== c.bill.total) {
        const diff = p.amount - c.bill.total;
        result.ok = false;
        result.outcome = 'tahsilat';
        after.push(() => strike('tahsilat', Math.min(ECON.countDiffCap, Math.max(500, Math.abs(diff))), c, 'onay', [], null, { diff, target: c.bill.total }));
        return;
      }
      if (c.invest) openPortfolio(c, a.code);
      if (c.bill) career.add('taxes', c.bill.total, state.day);
      if (!isComplex(c)) {
        const gift = a.special && a.special.cash || 0;
        if (gift >= 50000) { state.today.specialLabel = a.special.cashLabel; earn('special', gift); result.extra = gift; }
        result.earned = reward('bonus', ECON.bonus + (gift >= 50000 ? 0 : gift));
        return;
      }
      if (!a.code) { result.earned = reward('bonus', ECON.complexBonus); return; }      // 503: kodsuz damga serbest
      if (['FX', 'INVEST', 'TAX', 'SAFE'].includes(a.code.type)) { result.earned = reward('bonus', ECON.complexBonus); return; }

      hq.bump('credit', p.amount);
      const t = truth(p);
      const late = a.faults.filter(f => f.code === 'SAHTE_GELIR' || f.code === 'BATIK_ROI');
      if (!late.length && t.dti > content.dtiLimit(c, state.rules)) late.push({ code: 'DTI', reasonId: 'DTI', text: 'Gerçek gelirle DTI %' + Math.round(t.dti * 100) + '; taksit ' + content.formatTL(t.monthly) + '.' });
      if (!late.length && t.pd > 0.55) late.push({ code: 'PD', reasonId: 'BATIK_PROJE', text: 'Temerrüt olasılığı %' + Math.round(t.pd * 100) + ' idi.' });
      let bonus = a.code.type === 'APPROVE' ? ECON.complexBonus : p.estimatedBonus;
      const spec = roiSpec(c);
      if (spec && !spec.fraud && !late.length) bonus = Math.max(bonus, spec.reward || 0);
      if (a.code.type === 'UPSELL') {
        state.stats.upsells += 1;
        state.bankProfit += Math.round((p.amount - c.requestedAmount) * 0.07);
        applyPoints({ yonetim: 8 + Math.min(7, p.packages.length * 3) }, 'Upsell');
      }
      state.bankProfit += Math.max(0, Math.round(t.ev / 2));
      if (a.special && a.special.cash) bonus += a.special.cash;
      if (late.length) {
        state.today.pendingBad.push({ customer: c, faults: late, amount: p.amount });
        earn('bonus', ECON.complexBonus);
        result.earned = ECON.complexBonus;
        result.outcome = 'onaylandi';
      } else result.earned = reward('bonus', bonus);
    }
    /* Sertifika damgalandı: para borsada, müşteri vadesine kadar sırada değil */
    function openPortfolio(c, code) {
      const alloc = code ? code.payload.alloc : { DEPOSIT: c.requestedAmount };      // 503: sistem kapalıyken para mevduatta bekler
      const p = market.open({
        code: code ? code.code : 'OBR-YAT-0503', castId: c.castId, name: c.name, amount: c.requestedAmount, alloc, profile: c.invest.profile, asked: !!os.state.reveals.riskProfile,
        day: state.day, maturityDay: state.day + c.invest.days, insured: c.policies.includes('INS_CRYPTO') && (alloc.CRYPTO_OBC || 0) >= c.requestedAmount * 0.2
      });
      world.pool.reserve(c.castId);
      career.add('managed', p.amount, state.day);
      emit('portfolio', p);
    }
    function resolveReject(a, result, after, free) {
      const c = a.customer;
      if (!a.accepted && free) {                     // sonucu diyalog zaten kesti
        result.outcome = 'diyalog';
        return;
      }
      if (!a.accepted) {
        result.ok = false;
        result.outcome = 'hata';
        after.push(() => strike('hata', null, c, 'red', a.faults));
        return;
      }
      if (!isComplex(c) || free || !a.code) {
        if (a.faked) state.stats.fakesCaught += 1;
        result.earned = reward('bonus', isComplex(c) ? ECON.complexBonus : ECON.bonus);
        return;
      }
      const chosen = a.code.payload.rejectReasonId;
      const reason = F.reason(chosen);
      const all = a.faults.concat(content.evaluate(c, Object.assign({}, arrivalRules, arrivalFx ? { fxNow: arrivalFx } : null)).faults);
      if (!reason || !all.some(f => reason.codes.includes(f.code))) {
        result.ok = false;
        result.outcome = 'gerekce';
        if (state.today.reasonFree && hq.has('guvenlik', 2)) {
          state.today.reasonFree = false;
          after.push(() => emit('reasonForgiven', { chosen: reason && reason.name }));
          return;
        }
        state.wrongReasons += 1;
        const again = state.wrongReasons > 1;
        after.push(() => (again ? strike('gerekce', null, c, 'red', a.faults, null, { chosen: reason && reason.name })
          : notice('gerekce', ECON.wrongReasonFine, c, 'red', a.faults, 0, null, { chosen: reason && reason.name })));
        return;
      }
      if (a.verdict.soft) {                          // kurtarılabilirdi: ihtar yok, prim yok
        const spec = roiSpec(c);
        result.outcome = 'firsat';
        if (spec && !spec.fraud) { pay('losses', ECON.lostRoi); result.extra = -ECON.lostRoi; }
        state.stats.correct += 1;
        state.today.correct += 1;
        return;
      }
      if (a.faked) state.stats.fakesCaught += 1;
      result.earned = reward('bonus', ECON.complexBonus + (a.code.payload.proven ? PROOF_BONUS : 0));
      result.proven = a.code.payload.proven;
    }
    function resolveSecurity(a, result, after) {
      if (!a.accepted) {
        result.ok = false;
        result.outcome = 'yanlisAlarm';
        after.push(() => strike('yanlisAlarm', null, a.customer, 'guvenlik', a.faults));
        return;
      }
      if (a.faked) state.stats.fakesCaught += 1;
      if (a.faults.some(f => f.code === 'YASAK') && a.customer.box.scanned) career.add('xrays', 1, state.day);
      const fraud = a.customer.partial && a.customer.partial.answer === 'dolandirici';
      const base = fraud ? ECON.fraudReward : isComplex(a.customer) ? ECON.complexBonus : ECON.bonus * 2;
      result.earned = reward('security', base * (os.state.silentReportFiled ? 1.5 : 1));
      result.outcome = 'ihbar';
    }
    const roiSpec = c => (c.scenarioId ? FVD.Dialogues.roi.find(r => r.scenarioId === c.scenarioId) || null : null);

    function walkout() {
      const customer = state.customer;
      if (!customer || decided) return;
      decided = true;
      const verdict = content.evaluate(customer, liveRules());
      const wronged = verdict.correct === 'onay' || verdict.soft;
      if (state.bribe === 'kabul') state.cash -= bribeAmount;
      state.stats.walkouts += 1;
      // Onay sözü verilip tutulmadıysa sözün parası da gider
      const promised = spoken === 'onay' || (dlg.state.override && dlg.state.override !== 'FORCE_REJECT');
      const back = promised ? talkCash : 0;
      if (back) earn('special', -back);
      if (customer.special === 'swaggy') state.story.ygcRefused = true;
      const after = wronged && !customer.special ? [() => addPoints('yonetim', -5, 'Müşteri kaçtı')] : [];
      leave({ customer, decision: 'walkout', ok: false, earned: 0, extra: 0, outcome: 'kacti', wronged, back, tantrum: null }, after);
    }

    const legacyNow = () => FVD.Branch.earnedLegacy({ day: state.day, managed: hq.metric('managed'), badges: Object.keys(career.state.badges).length, equity: state.hq.equity });
    function end(type) {
      dlg.stop();
      state.phase = 'over';
      state.pausedByOS = state.inVault = false;
      state.endType = type;
      emit('over', { type, stats: snapshotStats(), legacy: legacyNow(), runId: state.runId, citation: type === 'kovulma' ? state.lastCitation : null });
    }

    /* ---------- bilanço ---------- */
    function ledger() {
      const t = state.today;
      const salary = Math.round(ECON.salary * (state.perks.kidem ? 1.2 : 1) * F.salaryCover(state.day) * ((hq.cls() || {}).salary || 1) * hq.mod('salary'));
      const income = [{ label: state.perks.kidem ? 'Taban maaş (kıdem zamlı)' : 'Günlük taban maaş', amount: salary, due: true }, { label: 'Doğru işlem primi', amount: t.bonus }];
      if (t.security) income.push({ label: 'Güvenlik ödülü', amount: t.security });
      if (t.bribe) income.push({ label: 'Kaynağı sorulmayan zarf', amount: t.bribe });
      if (t.invest) income.push({ label: 'Yatırım komisyonu', amount: t.invest });
      if (t.policy) income.push({ label: 'Poliçe primi', amount: t.policy });
      if (t.special) income.push({ label: t.specialLabel, amount: t.special });
      [['goals', 'Hedef ödülü'], ['contracts', 'Kurumsal kontrat'], ['boss', 'Boss günü ikramiyesi'], ['branch', 'Şube kârı payı (%' + state.hq.equity + ')'], ['overnight', 'Hazine arbitrajı (%3)'], ['assist', 'Yan gişe primi'], ['board', 'Kurul kararı ödemesi']].forEach(([k, label]) => { if (t[k]) income.push({ label, amount: t[k] }); });
      if (t.dividend) income.push({ label: 'Hisse temettüsü', amount: t.dividend });
      if (t.sold) income.push({ label: 'Şahsi portföy satışı', amount: t.sold });
      const expenses = dayExpenses(state.dayInfo).concat(todayExtras).map(e => ({ label: e.label, amount: e.amount, due: true }));
      if (state.cracks && !glassProof()) {
        expenses.push({ label: content.GLASS.label, amount: state.upgrades.zirhliCam ? content.GLASS.repairArmored : content.GLASS.repair, due: true });
      }
      if (t.losses) expenses.push({ label: 'Batık kredi ve kaçan fırsat', amount: t.losses });
      if (t.claims) expenses.push({ label: 'Yatırımcı tazminatı', amount: t.claims });
      if (t.fines) expenses.push({ label: 'Gün içi para cezaları', amount: t.fines });
      if (t.gifts) expenses.push({ label: 'Çay, tatlı ve gönül alma', amount: t.gifts });
      [['wages', 'Personel maaşları'], ['lawsuits', 'Sözleşme tazminatı'], ['scandal', 'Skandal masrafı'], ['hq', 'Şube yatırımı (ağaç, hisse, personel)']].forEach(([k, label]) => { if (t[k]) expenses.push({ label, amount: t[k] }); });
      if (t.bought) expenses.push({ label: 'Şahsi portföy alımı', amount: t.bought });
      if (t.estate) expenses.push({ label: 'Emlak ve ofis lüksü', amount: t.estate });
      const due = income.filter(i => i.due).reduce((s, i) => s + i.amount, 0) - expenses.filter(i => i.due).reduce((s, i) => s + i.amount, 0);
      return { startCash: t.startCash, income, expenses, projected: state.cash + due };
    }
    function openReport() {
      const t = state.today, l = ledger();
      l.income.filter(i => i.due).forEach(i => { state.cash += i.amount; state.stats.totalEarned += i.amount; });
      l.expenses.filter(e => e.due).forEach(e => pay(null, e.amount));
      let forced = 0;
      if (state.cash < 0 && personal.total() > 0) {                 // iflastan önce portföy bozdurulur
        const before = state.cash;
        personal.cover(-state.cash);
        forced = state.cash - before;
        l.income.push({ label: 'Zorunlu portföy satışı', amount: forced });
      }
      if (t.mistakes === 0 && t.served >= CLEAN_DAY_MIN) press('EVENT_PERFECT_DAY');
      if (t.mistakes === 0 && t.served >= CLEAN_DAY_MIN) applyPoints(content.FACTION_RULES.cleanDay, 'Hatasız gün');
      const cleanDay = t.mistakes <= CLEAN_DAY_MAX_ERRORS && t.served >= CLEAN_DAY_MIN;
      const strikeRemoved = cleanDay && state.strikes > 0;
      if (strikeRemoved) state.strikes -= 1;
      state.hq.lastProfit = l.income.reduce((sum, i) => sum + i.amount, 0) - (t.sold || 0) - forced;
      state.report = {
        day: state.day, startCash: t.startCash, income: l.income, expenses: l.expenses, endCash: state.cash,
        served: t.served, correct: t.correct, mistakes: t.mistakes, cleanDay, strikeRemoved, bankProfit: state.bankProfit, forced,
        nextExpenses: dayExpenses(content.getDay(state.day + 1)).concat(nextDayExpenses).reduce((sum, e) => sum + e.amount, 0) + hq.wages()
      };
      career.best('bestCash', state.cash, state.day);
      if (t.mistakes === 0 && t.served >= CLEAN_DAY_MIN) career.add('cleanDays', 1, state.day);
      state.phase = 'report';
      emit('report', state.report);
    }
    function buy(id) {
      if (state.phase !== 'report' || state.upgrades[id]) return false;
      const item = content.UPGRADES.find(u => u.id === id);
      if (!item || state.cash < item.cost) return false;
      pay(null, item.cost);
      state.upgrades[id] = true;
      return true;
    }
    function finishReport() {
      if (state.phase !== 'report') return;
      if (state.cash < 0) end('iflas');
      else if (state.day === STORY_DAYS) {
        state.phase = 'complete';
        emit('complete', { stats: snapshotStats() });
      } else startDay(state.day + 1);
    }
    function continueEndless() {
      if (state.phase === 'complete') startDay(STORY_DAYS + 1);
    }

    return {
      state, os, vault, dialogue: dlg, market, personal, trade, buyLife, buyLuxury, sip, canSip, snapshot, restore, hq, legacyNow, teaReady, leaks,
      openTea() { if (!teaReady()) return false; emit('TEA_BREAK_OPENED'); return true; },
      drinkTea: ids => { const ok = hq.drinkTea(ids); if (ok) emit('hud'); return ok; }, setTutorial: on => { world.tutorial = !!on; }, career, safe: world.safe, pool: world.pool, bringsCash, goVault, leaveVault, cashDue, spoken: () => spoken, startDay, beginShift, tick, callNext, decide, buy, finishReport, continueEndless, snapshotStats,
      addPoints, canUsePerk, perkCooldown, usePerk, summon, openOS, closeOS, markUv, answerMail, answerBribe, bribeOffer,
      isComplex, codeProblem, fxRate, ledger, liveRules, activeRules
    };
  }

  FVD.Engine = { create, OPEN, CLOSE, DAY_SECONDS, MAX_STRIKES, STORY_DAYS };
})();
