/* MOR OBRUK BANKASI — kredi matematiği (OBRUK_OS_SPEC §6, DIALOGUE_DESIGN §4.1). Saf fonksiyonlar, DOM yok. */
(function () {
  'use strict';
  const FVD = (globalThis.FVD = globalThis.FVD || {});
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  const TERM_MIN = 6, TERM_MAX = 48;
  const PACKAGES = [
    { id: 'INSURANCE', name: 'Mor-Gold Hayat & Obruk Sigortası', resistance: 0.08, commission: 1500 },
    { id: 'PLATINUM_CARD', name: 'Obruk Platinum Kart', resistance: 0.06, commission: 1250 },
    { id: 'GRACE_PERIOD', name: '3 Ay Erteleme Paketi', resistance: 0.02, commission: 750 }
  ];
  // 8 resmi red gerekçesi ve karşıladıkları hata kodları
  const REASONS = [
    { id: 'KIMLIK', name: 'Geçersiz / süresi dolmuş kimlik', codes: ['SURE'] },
    { id: 'IMZA', name: 'İmza uyuşmazlığı / sahte belge', codes: ['IMZA', 'SAHTE_BELGE'] },
    { id: 'KARA_LISTE', name: 'Kara liste / MASAK kaydı', codes: ['KARA_LISTE', 'MASAK'] },
    { id: 'SKOR', name: 'Yetersiz kredi skoru', codes: ['SKOR'] },
    { id: 'DTI', name: 'Ödeme gücü yetersiz (DTI)', codes: ['DTI'] },
    { id: 'SAHTE_GELIR', name: 'Şişirilmiş / sahte gelir beyanı', codes: ['SAHTE_GELIR'] },
    { id: 'BATIK_PROJE', name: 'Spekülatif / batık proje riski', codes: ['BATIK_ROI', 'PD'] },
    { id: 'GENELGE', name: 'Günlük genelgeye aykırılık', codes: ['KRAVAT', 'SAPKA', 'GOZLUK', 'MORAPP', 'DOVIZ_SAAT'] }
  ];
  const FX_REASONS = [
    { id: 'KUR', name: 'Fişteki kur / tutar hatalı', codes: ['KUR', 'HESAP'] },
    { id: 'SAHTE_DOVIZ', name: 'Sahte döviz (UV tespiti)', codes: ['SAHTE_PARA'] }
  ];

  // Yatırım, vergi ve kasa işlemlerinin gerekçeleri
  const OP_REASONS = [
    { id: 'BAKIYE', name: 'Yetersiz bakiye', codes: ['BAKIYE'] },
    { id: 'SAHTE_NAKIT', name: 'Sahte ya da eksik nakit', codes: ['SAHTE_PARA', 'EKSIK'] },
    { id: 'FATURA', name: 'Sahte fatura / yanlış abone', codes: ['SAHTE_FATURA', 'ABONE'] },
    { id: 'ANAHTAR', name: 'Anahtar seri no uyuşmuyor', codes: ['ANAHTAR'] },
    { id: 'KASA', name: 'Kasa borçlu ya da mühürlü', codes: ['KASA_BORC', 'MUHUR'] },
    { id: 'YASAK', name: 'Beyan dışı / yasaklı eşya', codes: ['YASAK'] }
  ];
  const reason = id => REASONS.concat(FX_REASONS, OP_REASONS).find(r => r.id === id) || null;

  // Ekonomik mevsimler (OBRUK_OS_V3_ENDGAME_SPEC §4.2): 4. günden başlar, her biri 3 gün sürer, sırayla döner
  const SEASONS = [
    { id: 'HOLIDAY_RUSH', name: 'Bayram Nakit İzdihamı', desc: 'Yüklü nakit iki katı, sabır %15 az, işlem primi +%25.' },
    { id: 'BACK_TO_SCHOOL', name: 'Okul & Harç Açılışı', desc: 'Kredi talebi 1,8 katı, BörekTech yükselişte. DTI sınırı %55 yerine %38.' },
    { id: 'DEVALUATION', name: 'Devalüasyon Haftası', desc: 'Enflasyon +%18. Altın ve döviz fırlar, ObrukCoin iki kat oynar.' },
    { id: 'TAX_MONTH', name: 'Vergi Ayı', desc: 'Fatura ve vergi müşterisi iki katı, absürt kesintiler +%15, OksijenGaz yükselişte.' }
  ];
  const SEASON_DAYS = 3;
  const seasonOf = day => (day < 4 ? null : SEASONS[Math.floor((day - 4) / SEASON_DAYS) % SEASONS.length]);
  const inSeason = (day, id) => { const s = seasonOf(day); return !!s && s.id === id; };
  const baseInflation = day => (day <= 3 ? 1 : day <= 6 ? 1.25 : day <= 9 ? 1.55 : 1.55 + 0.25 * Math.ceil((day - 9) / 3));
  const inflation = day => Math.round(baseInflation(day) * (inSeason(day, 'DEVALUATION') ? 1.18 : 1) * 100) / 100;
  /* Taban maaş enflasyonun en fazla %95'ini kapatır; giderler tamamıyla artar (§2.1) */
  const INFLATION_COVER = 0.95;
  const salaryCover = day => 1 + (inflation(day) - 1) * INFLATION_COVER;
  const monthlyRate = day => 0.032 * Math.min(2, inflation(day));

  function payment(P, r, n) {
    if (P <= 0) return 0;
    const q = Math.pow(1 + r, n);
    return Math.round(P * (r * q) / (q - 1));
  }
  const dti = (debt, monthly, income) => (debt + monthly) / Math.max(1, income);

  function scoreFactor(score, minScore) {
    const d = score - (minScore || 500);
    return d < 0 ? 0 : d < 100 ? 0.85 : d < 200 ? 1 : 1.15;
  }
  function safeLimit({ income, debt, r, n, score, minScore }) {
    const room = Math.max(0, 0.40 * income - debt), q = Math.pow(1 + r, n);
    return Math.floor(room * ((q - 1) / (r * q)) * scoreFactor(score, minScore));
  }
  const basePD = score => clamp(0.46 - score * 0.00042, 0.04, 0.5);

  /* view: {income, debt, score, roiRisk, ledgerPenalty, collateral} ; offer: {amount, term, packages, collateral:bool} */
  function assess(view, offer, day) {
    const r = monthlyRate(day), n = clamp(offer.term, TERM_MIN, TERM_MAX);
    const monthly = payment(offer.amount, r, n);
    const ratio = dti(view.debt, monthly, view.income);
    const collateral = offer.collateral ? Math.max(0.5, view.collateral || 0) : view.collateral || 0;
    const pd = clamp(basePD(view.score) + Math.max(0, ratio - 0.35) * 0.9 + (view.roiRisk || 0) - collateral * 0.22 + (view.ledgerPenalty || 0), 0.02, 0.98);
    const ev = Math.round((1 - pd) * (n * monthly - offer.amount) - pd * offer.amount * (1 - collateral * 0.6));
    return { monthly, dti: ratio, pd, ev, rate: r, term: n, collateral };
  }

  function counterChance({ requested, offered, monthlyReq, monthlyOff, flexibility, extraCollateral }) {
    const ratio = offered / requested;
    const relief = clamp(((monthlyReq - monthlyOff) / Math.max(1, monthlyReq)) * 0.25, -0.15, 0.20);
    return clamp(0.25 + 0.55 * ratio + relief + (flexibility || 0) - (extraCollateral ? 0.08 : 0), 0.05, 0.95);
  }
  function upsellChance({ requested, offered, packages, trust, dtiUp }) {
    const res = packages.reduce((a, id) => a + PACKAGES.find(p => p.id === id).resistance, 0);
    return clamp(0.88 - (offered / requested - 1) * 0.85 - res + (trust || 0) - Math.max(0, (dtiUp - 0.35) * 2), 0.05, 0.92);
  }
  function eligibility({ score, cashflow, dti: ratio, hostile }) {
    if (hostile) return 'HOSTILE';
    if (score >= 780 && cashflow === 'HIGH' && ratio < 0.25) return 'HIGH';
    if (score >= 680 && cashflow !== 'LOW') return 'MEDIUM';
    return 'LOW';
  }
  // Ruh hali çarpanları (gişede, teklif sunulurken)
  const counterMood = p => (p >= 75 ? 1.15 : p >= 40 ? 0.90 : 0.45);
  const upsellMood = p => (p < 40 ? 0 : p >= 75 ? 1.1 : 0.5);

  // Tutar payları tavanlı: dev krediler ekonomiyi patlatmasın
  const counterBonus = (base, offered) => Math.round(base * 1.35 + Math.min(3000, offered * 0.06));
  function upsellBonus(base, requested, offered, packages) {
    return base + Math.round(Math.min(4000, Math.max(0, offered - requested) * 0.175)) + packages.reduce((a, id) => a + PACKAGES.find(p => p.id === id).commission, 0);
  }

  FVD.Finance = {
    TERM_MIN, TERM_MAX, PACKAGES, REASONS, FX_REASONS, OP_REASONS, reason, FX_TOLERANCE: 0.02,
    SEASONS, SEASON_DAYS, seasonOf, inSeason, salaryCover, INFLATION_COVER,
    clamp, inflation, monthlyRate, payment, dti, safeLimit, basePD, assess,
    counterChance, upsellChance, eligibility, counterMood, upsellMood, counterBonus, upsellBonus
  };
})();
