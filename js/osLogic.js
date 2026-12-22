/* MOR OBRUK BANKASI — ObrukOS mantığı: kanıt tepsisi, bayraklar, teklif ve kod üretimi (OBRUK_OS_SPEC §2.3, §3, §7). DOM yok. */
(function () {
  'use strict';
  const FVD = (globalThis.FVD = globalThis.FVD || {});
  const PREFIX = { APPROVE: 'KRD', COUNTER: 'CT', UPSELL: 'UP', FX: 'DVZ', REJECT: 'RED' };
  const COMPLEX = ['kredi', 'yapilandirma', 'doviz'];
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
    { id: 'obruk_notes', title: 'ObrukNot', label: 'ObrukNot', day: 1, win: [640, 100, 480, 460] }
  ];

  /* api: { rng, emit, customer(), rules(), day(), fxRate(cur), base:number } */
  function create(api) {
    const F = FVD.Finance;
    const state = {
      osClipboard: null, serverOutage503: false, unreadMailCount: 0,
      discoveredFlags: new Set(), evidenceTray: [], matched: [],
      activeDecisionCode: null, silentReportFiled: false, reveals: {}, intel: 0
    };

    function reset() {
      state.discoveredFlags.clear();
      state.evidenceTray.length = 0;
      state.matched.length = 0;
      state.activeDecisionCode = null;
      state.silentReportFiled = false;
      state.reveals = {};
      state.intel = 0;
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
      const upsell = F.upsellChance({ requested, offered: Math.max(requested, o.amount), packages, trust: f.trust, dtiUp: a.dti });
      return Object.assign(a, {
        view, asked, requested, requestedTerm: term0,
        safe: F.safeLimit({ income: view.income, debt: view.debt, r: a.rate, n: a.term, score: view.score, minScore: api.rules().minScore }),
        counterChance: counter, upsellChance: upsell,
        eligibility: F.eligibility({ score: view.score, cashflow: f.cashflow, dti: asked.dti, hostile: f.hostile }),
        counterBonus: F.counterBonus(api.base, o.amount), upsellBonus: F.upsellBonus(api.base, requested, o.amount, packages)
      });
    }

    function setCode(type, payload) {
      const prefix = type === 'APPROVE' && api.customer().slip.type === 'yapilandirma' ? 'KAS' : PREFIX[type];
      const code = { code: 'OBR-' + prefix + '-' + (1000 + Math.floor(api.rng() * 9000)), type, payload, status: 'READY', invalidReason: null };
      payload.code = code.code;
      state.activeDecisionCode = code;
      api.emit('osCode', code);
      return code;
    }
    function createOffer(type, o) {
      const c = api.customer();
      if (!c || !c.slip || !c.file || c.slip.type === 'doviz' || !COMPLEX.includes(c.slip.type)) return null;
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
      if (next) next.payload.estimatedBonus = Math.min(next.payload.estimatedBonus, old.payload.estimatedBonus);
    }
    function createReject(reasonId) {
      const c = api.customer();
      const known2 = F.REASONS.concat(F.FX_REASONS).some(r => r.id === reasonId);
      if (!c || !c.slip || !COMPLEX.includes(c.slip.type) || !known2) return null;
      return setCode('REJECT', { offerType: 'REJECT', rejectReasonId: reasonId, proven: state.matched.some(m => m.reasonId === reasonId) });
    }
    function createFx(cur, units) {
      const c = api.customer();
      if (!c || !c.slip || c.slip.type !== 'doviz' || !(units > 0)) return null;
      const rate = api.fxRate(cur);
      return setCode('FX', { offerType: 'FX', cur, units, rate, total: Math.round(units * rate) });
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
      state, reset, discover, mark, isMarked, known, quote, createOffer, reviseOffer, createReject, createFx, autoCode,
      invalidateFx, canReport, fileReport
    };
  }

  FVD.OSLogic = { create, APPS, COMPLEX };
})();
