/* MOR OBRUK BANKASI — Mor-Borsa: enstrümanlar, haberler, müşteri portföyleri (OBRUK_OS_V2_APPS §1, §2, §4). DOM yok. */
(function () {
  'use strict';
  const FVD = (globalThis.FVD = globalThis.FVD || {});
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  const INSTRUMENTS = [
    { id: 'DEPOSIT', ticker: 'VADELİ', name: 'Vadeli Mevduat', risk: 5, mu: 0.03, scaled: true, sigma: 0, color: '#9aa4b8', desc: 'Sıfır risk, sabit getiri. Heyecanı da sabittir: yoktur.' },
    { id: 'GOLD_MAG', ticker: 'MAG', name: 'Altın / Emtia', risk: 25, mu: 0.05, scaled: true, sigma: 0.06, color: '#ffb000', desc: 'Enflasyon kalkanı. Kur Monitörü’ndeki Magma Kronu’yla birlikte yürür.' },
    { id: 'STOCK_OKSJ', ticker: 'OKSJ', name: 'OksijenGaz', risk: 50, mu: 0.03, sigma: 0.14, color: '#45dccb', desc: 'Absürt vergi ve enerji genelgelerine ters ya da düz tepki verir.' },
    { id: 'STOCK_OBCM', ticker: 'OBCM', name: 'ObrukÇimento', risk: 55, mu: 0.04, sigma: 0.16, color: '#c9cfdb', desc: 'İnşaat ve ihale haberlerine aşırı duyarlı. Çukur açılınca yükselir.' },
    { id: 'STOCK_BRKT', ticker: 'BRKT', name: 'BörekTech', risk: 60, mu: 0.05, sigma: 0.18, color: '#ff9d42', desc: 'Un zammı ile teknoloji balonu arasında kat kat açılır.' },
    { id: 'STOCK_TRLK', ticker: 'TRLK', name: 'TerlikHold', risk: 65, mu: 0.04, sigma: 0.2, color: '#e04848', desc: 'Kauçuk, tekstil ve arka kapı haberleriyle sert sıçrar.' },
    { id: 'STOCK_GISE', ticker: 'GISE', name: 'GişeFilmleri A.Ş.', risk: 70, mu: 0.06, sigma: 0.24, color: '#c9a8ea', desc: 'Vizyon tarihine bağlıdır. Vizyon tarihi hiçbir şeye bağlı değildir.' },
    { id: 'CRYPTO_OBC', ticker: 'OBC', name: 'ObrukCoin', risk: 98, mu: 0.08, sigma: 0.58, color: '#7c6bff', desc: 'Bir günde ikiye katlar ya da obruğa iner. İkisine de “düzeltme” denir.' }
  ];
  const byId = (id) => INSTRUMENTS.find((i) => i.id === id);

  const PROFILES = {
    MUHAFAZAKAR: { label: 'MUHAFAZAKÂR', max: 25, answers: ['Ana param erimesin, az olsun temiz olsun.', 'Ben riski asansörde bile sevmem. Param nerede duruyorsa orada dursun, yanına azıcık arkadaş gelsin.', 'Kırmızı ekran görmeyeyim yeter. Mevduat, altın, dua; bu sırayla.'] },
    DENGELI: { label: 'DENGELİ', max: 55, answers: ['Enflasyondan korusun, biraz da borsa heyecanı olabilir.', 'Ne uyutsun ne uykumu kaçırsın. Ortasını bulun, ben de ortadan geldim.', 'Biraz altın, biraz hisse. Salata gibi düşünün, sirkesi az olsun.'] },
    AGRESIF: { label: 'AGRESİF', max: 80, answers: ['Yükselen hisseye bas, kâr yüksek olsun!', 'Mevduat deme, uyurum. Hisse olsun, hareketli olsun; ama evi de satmayalım.', 'Düşerse söverim, yükselirse öperim. Hisseye gir!'] },
    KUMARBAZ: { label: 'KUMARBAZ', max: 100, answers: ['Ya ikiye katlarız ya batarız memur, kripto bas!', 'Risk mi? Ben bankaya karşıdan karşıya bakmadan geldim. Hepsini en deli olana!', 'Kaybedersem anlatacak hikâyem olur, kazanırsam anlatmam. Bas!'] }
  };

  const SOURCES = { RESMI: { label: 'RESMİ AJANS', trust: 0.9 }, KULIS: { label: 'SEKTÖR KULİSİ', trust: 0.75 }, ANONIM: { label: 'ANONİM DEDİKODU', trust: 0.55 } };
  // [enstrüman, sapma, kaynak, başlık, özet]
  const N = (inst, bias, source, title, text) => ({ inst, bias, source, title, text });
  const POOL = {
    makro: [
      N('GOLD_MAG', 0.16, 'RESMI', 'Merkez şube altın rezervlerini artırdı; enflasyon ateşi harlanıyor', 'Altınlar sayıldı, bir tanesi çikolata çıktı. Yine de rezerv sayıldı.'),
      N('GOLD_MAG', 0.12, 'RESMI', 'Enflasyon beklentisi yukarı çekildi', 'Beklenti, beklentinin beklentisini aştı. Altın sessizce gülümsedi.'),
      N('GOLD_MAG', -0.1, 'RESMI', 'Hazine altın ithalatına “parlaklık harcı” getirdi', 'Fazla parlayan külçe geri çevrilecek. Kuyumcular ışığı kıstı.'),
      N('GOLD_MAG', 0.14, 'RESMI', 'Düğün sezonu açıldı, çeyrek kuyruğu şubeyi dolandı', 'Takı talebi rekor kırdı. Damatlar kur takip ediyor.'),
      N('STOCK_OKSJ', 0.18, 'RESMI', 'Oksijen Kullanım Payı yüzde kırk zamlandı', 'Nefes pahalandı, satan sevindi. Halk nefesini tuttu.'),
      N('STOCK_OKSJ', -0.17, 'RESMI', 'Oksijen Payı tahsilatı mahkeme kararıyla durduruldu', 'Hâkim kararı tek nefeste okudu. OksijenGaz itiraz edecek.'),
      N('STOCK_OBCM', 0.15, 'RESMI', 'Bütçeden “çukur kapatma” ödeneği çıktı', 'Açma ödeneği zaten vardı. Çimentoya iki yönlü talep bekleniyor.'),
      N('GOLD_MAG', -0.09, 'RESMI', 'Enflasyon bu sabah iki dakika durdu', 'Yetkililer sistemi kapatıp açmış. Altın o iki dakikada düştü.')
    ],
    sinyal: [
      N('STOCK_BRKT', -0.22, 'RESMI', 'BörekTech’e un ve peynir zammı şoku', 'Çeyrek beklentisi düştü. Kıymalı hattı askıya alındı, ıspanaklı umut veriyor.'),
      N('STOCK_BRKT', 0.22, 'KULIS', 'BörekTech’in yapay zekâlı fırını ilk böreği yakmadı', 'Fırın kendi kendine öğreniyormuş. Dün kol böreğini öğrenmiş.'),
      N('STOCK_BRKT', 0.18, 'KULIS', 'BörekTech havalimanı büfesini aldı', 'Dilim fiyatı bilet fiyatına yaklaştı. Yatırımcı iştahlı.'),
      N('STOCK_BRKT', -0.2, 'KULIS', 'BörekTech sunucuları tereyağından kaydı', 'Sipariş ekranı iki saattir su böreğini gösteriyor.'),
      N('STOCK_OBCM', 0.26, 'RESMI', 'ObrukÇimento yeni dev obruk köprüsü ihalesini kaptı!', 'Köprü obruğun üstünden geçmeyecek, obruk köprünün altına getirilecek.'),
      N('STOCK_OBCM', -0.24, 'RESMI', 'Obruk köprüsü ihalesi iptal edildi', 'Şartnamede köprünün iki ucu olması unutulmuş.'),
      N('STOCK_OBCM', -0.18, 'KULIS', 'ObrukÇimento’nun ana deposu obruğa indi', 'Şirket “stokları yer altına taşıdık” açıklaması yaptı.'),
      N('STOCK_OBCM', 0.17, 'KULIS', 'Kentsel dönüşümde iki mahalle aynı anda yıkıldı', 'Biri planlıymış. Çimento siparişi ikiye katlandı.'),
      N('STOCK_GISE', -0.3, 'KULIS', 'GişeFilmleri yönetmeni sette krize girdi, vizyon 2 yıl ertelendi', 'Fragman hazır, film değil. Yatırımcıya mısır dağıtıldı.'),
      N('STOCK_GISE', 0.28, 'RESMI', 'GişeFilmleri’nin helikopterli sahnesi tek planda bitti', 'Bütçe de tek planda bitti ama ön satışlar rekor kırdı.'),
      N('STOCK_GISE', 0.22, 'KULIS', 'Devam filminin devamı da onaylandı', 'Birinci film henüz çekilmedi. Seri şimdiden kült.'),
      N('STOCK_GISE', -0.22, 'KULIS', 'Sinema biletine “karanlık payı” eklendi', 'Seyirci evde ışığı kapatmayı tercih ediyor.'),
      N('STOCK_TRLK', 0.24, 'KULIS', 'TerlikHold’un kauçuk fabrikasında rekor sipariş; YGC destekliyor', 'Siparişin ayak numarası gizli tutuluyor.'),
      N('STOCK_TRLK', -0.23, 'RESMI', 'TerlikHold’un yeni modeli “masaya dayanıksız” çıktı', 'Test ekibi üçüncü darbede tabanı kaybetti.'),
      N('STOCK_TRLK', 0.2, 'KULIS', 'Kamu dairelerinde terlik serbestliği konuşuluyor', 'Taslak metin koridorda şıpıdık sesiyle duyuldu.'),
      N('STOCK_TRLK', -0.18, 'KULIS', 'Kauçuk gemisi limanda sekiyor, inemiyor', 'Yük boşaltılamadı. Gemi her denemede geri zıpladı.'),
      N('STOCK_OKSJ', 0.17, 'KULIS', 'OksijenGaz aromalı tüpe geçiyor', 'İlk aroma: sabah. İkincisi: maaş günü.'),
      N('STOCK_OKSJ', -0.16, 'KULIS', 'OksijenGaz tüplerinden hava çıktı', 'Şirket bunun beklenen sonuç olduğunu savundu. Piyasa ikna olmadı.')
    ],
    dedikodu: [
      N('CRYPTO_OBC', -0.55, 'ANONIM', 'ObrukCoin kurucusu cüzdan şifresini fırında unuttu iddiası', 'Şifre pide kâğıdının arkasındaymış. Pide yenmiş.'),
      N('CRYPTO_OBC', 0.5, 'ANONIM', 'Ünlü bir milyarder ObrukCoin’e göz kırptı', 'Gözüne toz kaçtığı da söyleniyor. Grafik beklemedi.'),
      N('CRYPTO_OBC', 0.42, 'ANONIM', 'ObrukCoin ile simit alınabilecek', 'Simitçinin haberi yok. Simidin var.'),
      N('CRYPTO_OBC', -0.45, 'ANONIM', 'ObrukCoin madencisi gerçek madende kayboldu', 'Yanında kürek götürmüş. Ağ yavaşladı.'),
      N('CRYPTO_OBC', 0.36, 'ANONIM', 'Merkez şubenin müdürü doğum günü fonunu OBC’ye çevirdi', 'Her gün doğum günü olduğu için alım da sürekliymiş.'),
      N('CRYPTO_OBC', -0.38, 'ANONIM', 'ObrukCoin logosu çakma çıktı', 'Logo, bir çorap markasınınmış. Çorapçı dava açacak.'),
      N('STOCK_GISE', 0.2, 'ANONIM', 'GişeFilmleri’nin gizli konuğu bir papağanmış', 'Rolü ezberlemiş, ötekilerinkini de.'),
      N('STOCK_TRLK', -0.2, 'ANONIM', 'TerlikHold tek tek satışa geçiyormuş', 'Sağ tek alan, solu aboneliğe bağlanacakmış.'),
      N('STOCK_BRKT', 0.19, 'ANONIM', 'BörekTech’in gizli tarifi bankanın kiralık kasasındaymış', 'Kasanın hafif tereyağı koktuğu söyleniyor.'),
      N('STOCK_OBCM', -0.19, 'ANONIM', 'ObrukÇimento torbalarında pudra şekeri iddiası', 'Bir pastane üç kat çıkmış, bina gibi duruyormuş.')
    ],
    sondakika: [
      N('STOCK_BRKT', -0.2, 'RESMI', 'SON DAKİKA: Ülke genelinde yufka krizi', 'Oklavalar indirildi. BörekTech açıklama yapmak için hamurun dinlenmesini bekliyor.'),
      N('STOCK_OBCM', 0.2, 'RESMI', 'SON DAKİKA: Şehir merkezinde yeni obruk açıldı', 'Belediye “otopark” dedi. ObrukÇimento kamyonları yolda.'),
      N('STOCK_TRLK', 0.2, 'KULIS', 'SON DAKİKA: Terlik ihracat yasağı kalktı', 'Sınırda bekleyen on iki tır aynı anda şıpırdadı.'),
      N('CRYPTO_OBC', 0.4, 'ANONIM', 'SON DAKİKA: ObrukCoin borsası bakımdan döndü', 'Bakıma kimin baktığı bilinmiyor. Bakiye yerinde diyorlar.'),
      N('CRYPTO_OBC', -0.42, 'ANONIM', 'SON DAKİKA: ObrukCoin cüzdanları “kısa süreliğine” kilitlendi', 'Kısa sürenin tanımı da kilitlendi.'),
      N('STOCK_GISE', -0.22, 'KULIS', 'SON DAKİKA: Sette elektrik gitti', 'Yönetmen karanlık sahneyi uzatıyor. Muhasebe ağlıyor.')
    ]
  };

  const LOSS_LIMIT = -0.15, PROFIT_LINE = 0.05, STORM_OVERFLOW = 20;
  const COMPENSATION = { rate: 0.25, insured: 0.1, cap: 1200 };
  const HISTORY = 7;

  const sum = (o) => Object.keys(o).reduce((t, k) => t + o[k], 0);
  const riskOf = (alloc) => { const total = sum(alloc); return total ? Object.keys(alloc).reduce((t, id) => t + alloc[id] / total * byId(id).risk, 0) : 0; };
  const overflowOf = (risk, profile) => Math.max(0, risk - PROFILES[profile].max);

  /* §4.2 ve §4.3: portföyün sonucu. value: vadedeki toplam */
  function settle(p, value) {
    const profit = Math.round(value - p.amount), pct = profit / p.amount, overflow = overflowOf(p.risk, p.profile);
    const r = { value: Math.round(value), profit, pct, overflow, commission: 0, compensation: 0, strike: false, kind: 'yatay' };
    if (profit < 0) {
      const heavy = pct < LOSS_LIMIT;
      r.kind = heavy ? 'agir' : 'hafif';
      if (heavy && overflow >= STORM_OVERFLOW) {
        r.kind = 'baskin';
        r.compensation = Math.min(COMPENSATION.cap, Math.round(-profit * COMPENSATION.rate));
        if (p.insured) r.compensation = Math.round(r.compensation * COMPENSATION.insured / COMPENSATION.rate);
        r.strike = !p.insured;
      }
      return r;
    }
    const fee = Math.min(600, Math.round(p.amount * 0.008)), perf = Math.min(1400, Math.round(profit * 0.065));
    r.commission = Math.round((fee + perf) * (overflow === 0 && pct >= 0.12 ? 1.25 : 1));
    if (pct >= PROFIT_LINE) r.kind = 'kar';
    return r;
  }

  // Mevsimin günlük itişi (OBRUK_OS_V3_ENDGAME_SPEC §4.2)
  const SEASON_LIFT = { TAX_MONTH: { STOCK_OKSJ: 0.06 }, BACK_TO_SCHOOL: { STOCK_BRKT: 0.06 }, DEVALUATION: { GOLD_MAG: 0.04 } };

  /* api: { rng, inflation(day), macro(day): MAG kurunun o günkü değişimi, season(day): mevsim id'si } */
  function create(api) {
    const rng = api.rng;
    const state = { day: 0, prices: {}, history: {}, last: {}, mid: {}, midNews: {}, news: [], past: [], portfolios: [], closed: [] };
    const bags = {}, told = {};
    let serial = 0;

    function draw(kind, ok) {                       // havuz bitmeden aynı haber çıkmaz
      let bag = bags[kind] || (bags[kind] = []);
      let at = bag.findIndex(ok);
      if (at < 0) {
        // kalanlar sırasını korur; kullanılanların eskileri karışıp arkaya, yenileri en sona gider
        const used = told[kind] || POOL[kind].slice(), half = told[kind] ? Math.ceil(used.length / 2) : used.length, again = used.slice(0, half);
        told[kind] = [];
        for (let i = again.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [again[i], again[j]] = [again[j], again[i]]; }
        bag = bags[kind] = bag.concat(again, used.slice(half));
        at = bag.findIndex(ok);
      }
      const n = bag.splice(at, 1)[0];
      (told[kind] = told[kind] || []).push(n);
      return n;
    }
    function publish(raw, kind, minute) {
      const base = SOURCES[raw.source].trust, trust = clamp(base + (rng() * 2 - 1) * 0.05, 0.5, 0.97);
      const n = Object.assign({ id: 'h' + (++serial), day: state.day, minute, kind, trust, read: false, outcome: null }, raw);
      n.impact = rng() < trust ? raw.bias : -raw.bias * 0.6;      // ters köşe: dedikodu bazen aksini doğurur
      state.news.push(n);
      return n;
    }
    const impactOf = (id) => clamp(state.news.filter((n) => n.inst === id).reduce((t, n) => t + n.impact, 0), -0.7, 0.7);

    /* §4.1 */
    function dailyReturn(inst, impact, day) {
      const infl = api.inflation(day), season = api.season ? api.season(day) : null, push = (SEASON_LIFT[season] || {})[inst.id] || 0;
      if (inst.id === 'DEPOSIT') return inst.mu * infl;
      const shock = (rng() * 2 - 1) * inst.sigma * (season === 'DEVALUATION' && inst.id === 'CRYPTO_OBC' ? 2 : 1);
      const lift = inst.id === 'GOLD_MAG' ? (infl - 1) * 0.12 + api.macro(day) : 0;
      let r = inst.mu * (inst.scaled ? infl : 1) + lift + push + impact + shock;
      if (inst.id === 'CRYPTO_OBC' && rng() < 0.14) r = impact >= 0 && rng() < 0.48 ? 1.15 : -0.7;
      return clamp(r, -0.75, 1.35);
    }
    function push(id, r) {
      state.prices[id] = Math.max(0.5, Math.round(state.prices[id] * (1 + r) * 100) / 100);
      state.history[id].push(state.prices[id]);
      if (state.history[id].length > HISTORY + 1) state.history[id].shift();
      state.last[id] = r;
    }
    INSTRUMENTS.forEach((i) => {                    // oyundan önceki hafta
      state.prices[i.id] = 100;
      state.history[i.id] = [];
      for (let d = 0; d <= HISTORY; d++) push(i.id, dailyReturn(i, 0, 1) * (i.id === 'DEPOSIT' ? 1 : 0.6));
    });

    /* 12:30 tiki: son dakika haberinin yarısı ve biraz gürültü hemen fiyata girer; kapanış kalanını tamamlar */
    function midday() {
      INSTRUMENTS.forEach((i) => {
        if (!i.sigma) return;
        const flash = state.news.filter((n) => n.inst === i.id && n.kind === 'sondakika' && n.minute <= 750).reduce((t, n) => t + n.impact, 0) * 0.5;
        const m = clamp(flash + (rng() * 2 - 1) * i.sigma * 0.25, -0.4, 0.4);
        state.mid[i.id] = m;
        state.midNews[i.id] = flash;
        state.prices[i.id] = Math.max(0.5, Math.round(state.prices[i.id] * (1 + m) * 100) / 100);
      });
    }

    /* Dünün kapanışı: haberler gerçekleşir, portföyler işler, vadesi gelenler sonuçlanır */
    function close(day) {
      INSTRUMENTS.forEach((i) => {
        const m = state.mid[i.id] || 0;
        push(i.id, dailyReturn(i, impactOf(i.id) - (state.midNews[i.id] || 0), day));
        state.last[i.id] = (1 + m) * (1 + state.last[i.id]) - 1;                 // günün tamamı
      });
      state.mid = {};
      state.midNews = {};
      state.news.forEach((n) => { n.outcome = state.last[n.inst]; n.hit = Math.sign(n.outcome) === Math.sign(n.bias); });
      state.past = state.news.concat(state.past).slice(0, 24);
      state.portfolios.forEach((p) => {
        if (p.status !== 'acik') return;
        Object.keys(p.holding).forEach((id) => { p.holding[id] *= 1 + state.last[id]; });
        p.value = sum(p.holding);
        if (day + 1 >= p.maturityDay) { p.status = 'vadesi geldi'; p.result = settle(p, p.value); }
      });
    }
    function startDay(day) {
      if (state.day && day > state.day) close(state.day);
      state.day = day;
      state.news = [];
      if (day < 2) return;
      const used = new Set(), fresh = (n) => !used.has(n.inst);
      const take = (kind) => { const n = draw(kind, fresh); used.add(n.inst); publish(n, kind, 540); };
      take('makro');
      take('sinyal');
      take('sinyal');
      if (rng() < 0.75) take('dedikodu');
      if (rng() < 0.5) publish(draw('sondakika', () => true), 'sondakika', 750);
    }
    function open(p) {
      const risk = riskOf(p.alloc);
      const item = Object.assign({ risk, insured: false, status: 'acik', value: p.amount, holding: Object.assign({}, p.alloc), result: null }, p);
      state.portfolios.push(item);
      return item;
    }
    const due = () => state.portfolios.filter((p) => p.status === 'vadesi geldi');
    function finish(p) {
      p.status = 'kapandı';
      state.portfolios = state.portfolios.filter((x) => x !== p);
      state.closed.unshift(p);
      if (state.closed.length > 20) state.closed.length = 20;
    }
    /* outage: HATA 503'te yalnız sabah önbelleği görünür */
    const visible = (minute, outage) => state.news.filter((n) => n.minute <= (outage ? 540 : minute));
    const dump = () => ({ state, bags, told, serial });
    function load(d) {
      Object.assign(state, d.state);
      Object.assign(bags, d.bags);
      Object.assign(told, d.told);
      serial = d.serial;
    }
    return { state, dump, load, midday, startDay, open, due, finish, visible, publish: (raw, minute) => publish(raw, 'sondakika', minute), returnOf: (id) => state.last[id] };
  }

  FVD.Market = { create, settle, riskOf, overflowOf, byId, INSTRUMENTS, PROFILES, SOURCES, POOL, LOSS_LIMIT, STORM_OVERFLOW };
})();
