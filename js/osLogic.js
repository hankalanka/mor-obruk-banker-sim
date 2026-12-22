/* MOR OBRUK BANKASI — ObrukOS mantığı: kanıt tepsisi, bayraklar, teklif ve kod üretimi (OBRUK_OS_SPEC §2.3, §3, §7). DOM yok. */
(function () {
  'use strict';
  const FVD = (globalThis.FVD = globalThis.FVD || {});
  const PREFIX = { APPROVE: 'KRD', COUNTER: 'CT', UPSELL: 'UP', FX: 'DVZ', REJECT: 'RED', INVEST: 'YAT', TAX: 'VER', SAFE: 'KAS' };
  const COMPLEX = ['kredi', 'yapilandirma', 'doviz', 'yatirim', 'vergi', 'kasa'];
  const CREDIT = ['kredi', 'yapilandirma'];
  // Yeni uygulama eklemek için tek satır yeter: { id, title, label, day, win:[x,y,g,y], render(body) }.
  // Kısayolu masaüstüne kendiliğinden dizilir. net: HATA 503'te kapanır.
  const APPS = [
    { id: 'doc_scanner', title: 'Taranmış Evraklar', label: 'Evraklar', day: 1, win: [196, 14, 400, 580] },
    { id: 'customer_crm', title: 'Müşteri Profili & Sicil', label: 'Profil & Sicil', day: 1, net: true, win: [606, 20, 446, 560] },
    { id: 'ledger_audit', title: 'Hesap Ekstresi', label: 'Ekstre', day: 1, net: true, win: [500, 70, 720, 540] },
    { id: 'obruk_mail', title: 'ObrukMail', label: 'ObrukMail', day: 1, win: [380, 50, 720, 500] },
    { id: 'vault_accounting', title: 'Kasa & Muhasebe', label: 'Kasa', day: 1, win: [420, 60, 560, 520] },
    { id: 'credit_engine', title: 'Kredi & Risk Motoru', label: 'Kredi Risk', day: 2, win: [505, 14, 765, 650] },
    { id: 'faction_net', title: 'Fraksiyon & İtibar Ağı', label: 'Fraksiyon', day: 2, win: [330, 50, 760, 570] },
    { id: 'fx_market', title: 'Piyasa & Kur Monitörü', label: 'Kur Monitör', day: 3, net: true, win: [520, 30, 680, 600] },
    { id: 'compliance_db', title: 'Kara Liste & Hukuk/İhbar', label: 'Kara Liste', day: 4, net: true, win: [520, 60, 640, 520] },
    { id: 'obruk_notes', title: 'ObrukNot', label: 'ObrukNot', day: 1, win: [640, 100, 480, 460] },
    { id: 'invest_desk', title: 'ObrukBorsa & Yatırım Yönetimi', label: 'ObrukBorsa', day: 2, net: true, win: [440, 16, 770, 610] },
    { id: 'obruk_news', title: 'ObrukHaber & Piyasa Dedikoduları', label: 'ObrukHaber', day: 2, win: [200, 40, 560, 560] },
    { id: 'insurance_hub', title: 'Sigorta & Paket Stüdyosu', label: 'Sigorta', day: 3, win: [560, 40, 620, 590] },
    { id: 'tax_portal', title: 'Vergi & Fatura Portalı', label: 'Vergi Portalı', day: 5, net: true, win: [560, 36, 620, 580] },
    { id: 'safe_vault_os', title: 'Kiralık Kasa & Envanter', label: 'Kiralık Kasa', day: 6, win: [440, 30, 760, 590] },
    { id: 'career_hub', title: 'Kariyer, İstatistik & Rozetler', label: 'Kariyer', day: 1, win: [330, 40, 720, 580] },
    { id: 'life_market', title: 'Emlak & Yaşam Merdiveni', label: 'Emlak', day: 3, win: [360, 24, 780, 610] },
    { id: 'branch_tree', title: 'Şube Yükseltme Ağacı, Hedefler & Miras', label: 'Şube Ağacı', day: 2, win: [300, 14, 860, 640] },
    { id: 'bank_contracts', title: 'Kurumsal Anlaşmalar & Hazine İhaleleri', label: 'Kontratlar', day: 4, win: [380, 40, 700, 570] },
    { id: 'boardroom_app', title: 'Yönetim Kurulu, Skandallar & Ortaklık', label: 'Kurul', day: 6, win: [340, 24, 760, 610] }
  ];

  /* api: { rng, emit, customer(), rules(), day(), fxRate(cur), base:number } */
  function create(api) {
    const F = FVD.Finance;
    const state = {
      osClipboard: null, serverOutage503: false, unreadMailCount: 0,
      discoveredFlags: new Set(), evidenceTray: [], matched: [],
      activeDecisionCode: null, silentReportFiled: false, reveals: {}, intel: 0, policy: null, policyTried: new Set()
    };

    function reset() {
      state.discoveredFlags.clear();
      state.evidenceTray.length = 0;
      state.matched.length = 0;
      state.activeDecisionCode = null;
      state.silentReportFiled = false;
      state.reveals = {};
      state.intel = 0;
      state.policy = null;
      state.policyTried.clear();
    }
    function discover(flagId) {
      if (!flagId || state.discoveredFlags.has(flagId)) return;
      state.discoveredFlags.add(flagId);
      api.emit('osFlag', { flagId });
    }

    /* ⚑ işaretle / kaldır */
    function mark(field) {
      const c = api.customer();
      if (!c) return null;
      const at = state.evidenceTray.findIndex(e => e.key === field.key);
      if (at >= 0) {
        state.evidenceTray.splice(at, 1);
        api.emit('osEvidence', { on: false });
        return { on: false, matched: [] };
      }
      state.evidenceTray.push({ key: field.key, label: field.label, value: field.value, source: field.source, matched: false });
      const fresh = (c.file ? c.file.evidence : []).filter(def => !state.matched.some(m => m.groupId === def.groupId) &&
        def.fields.filter(k => state.evidenceTray.some(e => e.key === k)).length >= def.need);
      fresh.forEach(def => {
        state.matched.push(def);
        state.evidenceTray.forEach(e => { if (def.fields.includes(e.key)) e.matched = true; });
        discover(def.flagId);
        api.emit('osMatch', def);
      });
      api.emit('osEvidence', { on: true });
      return { on: true, matched: fresh };
    }
    const isMarked = key => state.evidenceTray.some(e => e.key === key);

    /* Oyuncunun bildiği kadarıyla müşteri */
    function known() {
      const f = api.customer().file;
      const has = test => state.matched.some(test);
      const incomeKnown = has(m => m.setsIncome);
      const roi = state.reveals.roi;
      const badProject = roi === 'BATIK' || has(m => m.reasonId === 'BATIK_PROJE');
      const goodProject = roi === 'SAGLAM' || (incomeKnown && !f.isFraudROI && f.roiRisk < 0);
      return {
        income: incomeKnown ? f.trueIncome : f.declaredIncome, verified: incomeKnown, debt: f.debt, score: f.score,
        roiRisk: badProject ? Math.max(0.5, f.roiRisk) : goodProject ? Math.min(-0.08, f.roiRisk) : 0,
        roi: badProject ? 'BATIK' : goodProject ? 'SAGLAM' : null,
        ledgerPenalty: badProject || has(m => m.reasonId) ? f.ledgerPenalty : 0,
        collateral: state.reveals.collateral != null ? state.reveals.collateral : 0,
        explanation: state.reveals.explanation || null
      };
    }

    function quote(o) {
      const c = api.customer(), f = c.file, view = known(), day = api.day();
      const requested = c.requestedAmount, term0 = c.requestedTerm;
      const packages = o.packages || [];
      const a = F.assess(view, { amount: o.amount, term: o.term, collateral: !!o.collateral }, day);
      const asked = F.assess(view, { amount: requested, term: term0 }, day);
      const counter = F.counterChance({
        requested, offered: o.amount, monthlyReq: asked.monthly, monthlyOff: a.monthly, flexibility: f.flexibility, extraCollateral: !!o.collateral && !view.collateral
      });
      const extra = api.offerBonus ? api.offerBonus() : { upsell: 0, counter: 0 };
      const upsell = F.clamp(F.upsellChance({ requested, offered: Math.max(requested, o.amount), packages, trust: f.trust, dtiUp: a.dti }) + extra.upsell, 0.05, 0.97);
      return Object.assign(a, {
        view, asked, requested, requestedTerm: term0,
        safe: F.safeLimit({ income: view.income, debt: view.debt, r: a.rate, n: a.term, score: view.score, minScore: api.rules().minScore }),
        counterChance: F.clamp(counter + extra.counter, 0.05, 0.97), upsellChance: upsell,
        eligibility: F.eligibility({ score: view.score, cashflow: f.cashflow, dti: asked.dti, hostile: f.hostile }),
        counterBonus: F.counterBonus(api.base, o.amount), upsellBonus: F.upsellBonus(api.base, requested, o.amount, packages)
      });
    }

    const serial = prefix => 'OBR-' + prefix + '-' + (1000 + Math.floor(api.rng() * 9000));
    function setCode(type, payload) {
      const code = { code: serial(PREFIX[type]), type, payload, status: 'READY', invalidReason: null };
      payload.code = code.code;
      state.activeDecisionCode = code;
      api.emit('osCode', code);
      return code;
    }
    function createOffer(type, o) {
      const c = api.customer();
      if (!c || !c.slip || !c.file || !CREDIT.includes(c.slip.type)) return null;
      const terms = type === 'APPROVE' ? { amount: c.requestedAmount, term: c.requestedTerm, packages: [], collateral: false } : o;
      const q = quote(terms);
      return setCode(type, {
        offerType: type, amount: terms.amount, termMonths: q.term, monthlyPayment: q.monthly, dti: q.dti, pd: q.pd, ev: q.ev,
        packages: (terms.packages || []).slice(), requiresCollateral: !!terms.collateral, rejectReasonId: null,
        acceptChance: type === 'UPSELL' ? q.upsellChance : type === 'COUNTER' ? q.counterChance : 1,
        estimatedBonus: type === 'UPSELL' ? q.upsellBonus : type === 'COUNTER' ? q.counterBonus : api.base
      });
    }
    function reviseOffer(amount, term) {
      const old = state.activeDecisionCode;
      if (!old) return;
      const next = createOffer(old.type, { amount, term, packages: old.payload.packages, collateral: old.payload.requiresCollateral });
      if (!next) return;
      next.payload.estimatedBonus = Math.min(next.payload.estimatedBonus, old.payload.estimatedBonus);
      if (old.payload.policies && state.policy && state.policy.linked === old.code) {      // pazarlıkta poliçe teklifte kalır
        next.payload.policies = old.payload.policies.slice();
        state.policy.linked = state.policy.code = next.code;
      }
    }
    function createReject(reasonId) {
      const c = api.customer();
      if (!c || !c.slip || !COMPLEX.includes(c.slip.type) || !F.reason(reasonId)) return null;
      return setCode('REJECT', { offerType: 'REJECT', rejectReasonId: reasonId, proven: state.matched.some(m => m.reasonId === reasonId) });
    }
    function createFx(cur, units) {
      const c = api.customer();
      if (!c || !c.slip || c.slip.type !== 'doviz' || !(units > 0)) return null;
      const rate = api.fxRate(cur);
      return setCode('FX', { offerType: 'FX', cur, units, rate, total: Math.round(units * rate) });
    }
    /* Yatırım sertifikası: paranın tamamı dağıtılmış olmalı. alloc: { enstrüman: OBD } */
    function createInvest(alloc) {
      const c = api.customer();
      if (!c || !c.invest) return null;
      const clean = {}, M = FVD.Market;
      Object.keys(alloc).forEach(id => { if (M.byId(id) && alloc[id] > 0) clean[id] = Math.round(alloc[id]); });
      const total = Object.keys(clean).reduce((t, id) => t + clean[id], 0);
      if (total !== c.requestedAmount) return null;
      return setCode('INVEST', { offerType: 'INVEST', amount: total, alloc: clean, risk: M.riskOf(clean), crypto: (clean.CRYPTO_OBC || 0) / total, asked: state.reveals.riskProfile || null });
    }
    function createTax(total) {
      const c = api.customer();
      if (!c || !c.bill || !(total > 0)) return null;
      return setCode('TAX', { offerType: 'TAX', kind: c.bill.kind, amount: Math.round(total) });
    }
    function createSafe() {
      const c = api.customer();
      if (!c || !c.box) return null;
      return setCode('SAFE', { offerType: 'SAFE', box: c.box.no, scanned: c.box.scanned });
    }
    /* Poliçe: gişede ayrıca sorulur. attach: kod varsa ona bağlanır (karşı teklif ve upsell'de tek cevap verilir) */
    function policyContext() {
      const code = state.activeDecisionCode;
      return { crypto: code && code.type === 'INVEST' ? code.payload.crypto : 0, profile: state.reveals.riskProfile || null };
    }
    const policyFit = id => FVD.BankOps.policyFit(id, api.customer(), policyContext());
    function createPolicy(id, attach) {
      const c = api.customer(), B = FVD.BankOps, p = B.policy(id), code = state.activeDecisionCode;
      if (!c || !c.slip || !p || state.policyTried.has(id) || policyFit(id).blocked) return null;
      const linked = attach && code && !code.invalidReason && ['APPROVE', 'COUNTER', 'UPSELL', 'INVEST'].includes(code.type) ? code : null;
      if (attach && !linked) return null;
      const offer = linked && ['COUNTER', 'UPSELL'].includes(linked.type) && linked.status === 'READY';
      state.policy = { id, name: p.name, premium: p.premium, code: linked ? linked.code : serial('SIG'), linked: linked ? linked.code : null, embedded: !!offer, status: 'READY' };
      if (offer) {
        linked.payload.policies = [id];
        const pay = linked.payload;                 // her ekleme ham şanstan hesaplanır, üst üste binmez
        if (pay.bareChance == null) pay.bareChance = pay.acceptChance;
        pay.acceptChance = F.clamp(pay.bareChance - p.resistance + policyFit(id).bonus / 3, 0.05, 0.95);
      }
      api.emit('osPolicy', state.policy);
      return state.policy;
    }
    /* Diyalogla doğan karar: kod sistem tarafından otomatik kesilir */
    function autoCode(type) {
      const c = api.customer();
      const code = setCode(type, { offerType: type, amount: c.slip ? c.slip.amount : 0, termMonths: c.requestedTerm || 0, packages: [], estimatedBonus: 0 });
      code.status = 'ACCEPTED';
      code.auto = true;
      return code;
    }
    function invalidateFx() {
      const code = state.activeDecisionCode;
      if (code && code.type === 'FX') {
        code.invalidReason = 'GEÇERSİZ (KUR GÜNCELLENDİ)';
        api.emit('osCode', code);
      }
    }
    const canReport = () => state.matched.some(m => m.severity === 'CRIME')   // yalnız sahtecilik ve kara para: ötekiler ret konusudur;
    function fileReport() {
      if (state.silentReportFiled || !canReport()) return false;
      state.silentReportFiled = true;
      api.emit('osReport');
      return true;
    }

    return {
      state, reset, discover, mark, isMarked, known, quote, createOffer, reviseOffer, createReject, createFx, createInvest, createTax, createSafe, createPolicy, policyFit, autoCode,
      invalidateFx, canReport, fileReport
    };
  }

  FVD.OSLogic = { create, APPS, COMPLEX };
})();
