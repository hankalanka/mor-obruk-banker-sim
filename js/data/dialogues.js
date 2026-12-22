/* MOR OBRUK BANKASI — diyalog verisi (DIALOGUE_DESIGN.md). Saf veri: DOM yok, oyun mantığı yok. */
(function () {
  'use strict';
  const FVD = (globalThis.FVD = globalThis.FVD || {});

  // ---------------------------------------------------------------- kısa kurucular
  const ch = (id, category, label, hintTag, nextNodeId, effects, conditions) => {
    const c = { id, category, label, nextNodeId };
    if (hintTag) c.hintTag = hintTag;
    if (conditions) c.conditions = conditions;
    if (effects) c.effects = effects;
    return c;
  };
  const os = (flag) => ({ requiresObrukOSFlags: [flag] });
  function graph(speaker, list) {
    const nodes = {};
    list.forEach(([nodeId, mood, text, choices, sfx]) => {
      nodes[nodeId] = { nodeId, speaker, mood, text, choices };
      if (sfx) nodes[nodeId].sfx = sfx;
    });
    return nodes;
  }
  const approve = (id, label) => ch(id, 'DECISION', label, null, 'END_APPROVE');
  const reject = (id, label) => ch(id, 'DECISION', label, null, 'END_REJECT');
  const leave = (id, label) => ch(id, 'DECISION', label, null, 'END_WALKOUT');

  const scenarios = {};

  // ---------------------------------------------------------------- Ahmet Sonuç (Jahrein)
  scenarios.jahrein = {
    scenarioId: 'jahrein', characterId: 'jahrein', faction: 'jaharia',
    initialPatience: 55, passivePatienceDrainMultiplier: 1.25, idleGrace: 12, upsellEligibility: 'HOSTILE',
    discoverables: [{ flagId: 'FLAG_JAHREIN_NO_APP', app: 'customer_crm', text: 'NOT: Müşteri Mor-App kullanmıyor. QR dayatması YÜKSEK CAM HASARI RİSKİ taşır!' }],
    startNodeId: 'node_intro',
    nodes: graph('Ahmet Sonuç (Jahrein)', [
      ['node_intro', 'IMPATIENT', 'Siz benim sıra beklemeyi sevmediğimi bilmiyor musunuz?! Şu nakit çekimi hızlıca halledelim, boş muhabbet yapmadan keselim fişi.', [
        ch('ch_enforce_qr', 'PROBE', 'Genelge gereği Mor-App QR okutmadan işlem yapamıyorum.', 'Kurala Uy', 'node_qr_explosion_warning',
          { patience: -35, sfx: 'sfx_tension' }, { requiresActiveRules: ['RULE_MOR_APP_QR'] }),
        ch('ch_parrot_burhi_joke', 'SPECIAL', 'Abi QR genelgesi var... papağanı ve Burhi dosyasını ne yapalım?', 'Yumuşat', 'node_parrot_banter',
          { patience: 20, sfx: 'sfx_parrot_squawk' }, { once: true }),
        ch('ch_obrukos_manual_way', 'COUNTER', 'Mor-App kullanmadığınız notlu. Islak imzalı manuel form açayım.', 'ObrukOS İpucu', 'node_manual_form',
          { patience: 15, faction: { jaharia: 18, management: -3 }, cash: 3000, auditRisk: 10, decisionOverride: 'APPROVE_OVERRIDE' }, os('FLAG_JAHREIN_NO_APP')),
        ch('ch_bad_upsell', 'UPSELL', 'Mor-App indirip Mor-Gold Sigorta alırsanız QR ücretsiz olur!', 'Upsell (Riskli!)', 'node_upsell_glass_crack',
          { patience: -60, faction: { jaharia: -25, management: 5 }, triggerEvent: 'TRIGGER_GLASS_CRACK', sfx: 'sfx_glass_crack' })
      ], 'sfx_parrot_squawk'],
      ['node_qr_explosion_warning', 'TENSE', 'Sen benim mobil bankacılık / Mor-App kullanmadığımı bilmiyor musun?! Koca şubede kâğıt-kalem mi bitti?!', [
        ch('ch_stick_to_rule_reject', 'DECISION', 'Kurallar herkes için geçerli, maalesef işlem RED.', 'Yönetim +15', 'node_glass_cracked_end',
          { patience: -25, faction: { management: 15, jaharia: -20 }, triggerEvent: 'TRIGGER_GLASS_CRACK', decisionOverride: 'FORCE_REJECT', sfx: 'sfx_glass_crack' }),
        ch('ch_backdown_manual', 'SPECIAL', 'Tamam abi sakin, şube inisiyatifiyle manuel onaylıyorum.', 'Denetim Riski', 'node_calm_resolution',
          { patience: 20, faction: { jaharia: 10, management: -5 }, auditRisk: 25, decisionOverride: 'APPROVE_OVERRIDE' })
      ]],
      ['node_parrot_banter', 'CALM', 'Haha! O benim mali müşavirim, papağan değil. Bu QR genelgesini de kesin eski avukatım Burhi öğle yemeği arası yazmıştır!', [
        ch('ch_paper_receipt_counter', 'COUNTER', 'QR’sız nakit limitli ama resmi kâğıt makbuzla hemen verebilirim.', 'İhtarsız Çözüm', 'node_smart_win',
          { patience: 15, faction: { jaharia: 15, management: 5 }, cash: 2500, decisionOverride: 'APPROVE_COUNTER', sfx: 'sfx_cash' }),
        ch('ch_flex_rule_bro', 'SPECIAL', 'Mali müşavirin hatırına genelgeyi esnetip elden onaylıyorum abi.', 'Jaharia +20', 'node_parrot_thanks',
          { patience: 20, faction: { jaharia: 20, management: -5 }, auditRisk: 15, decisionOverride: 'APPROVE_OVERRIDE' })
      ]],
      ['node_smart_win', 'CALM', 'Hah şöyle konuş! Bürokrat olup beynini kullanan tek memur sensin. Al bakalım, kolay gelsin kardeşim.', [approve('ch_finish_approve', '[İşlemi Tamamla — ONAYLA]')]],
      ['node_manual_form', 'CALM', 'Vay, ekrana bakıp okuyan biri çıkmış sonunda. Tamam, 30 saniye beklerim. Papağan da zaten faiz oranlarına şaşırdı.', [approve('ch_finish_form', '[Islak İmzayı Al — ONAYLA]')], 'sfx_parrot'],
      ['node_parrot_thanks', 'CALM', 'Müşavir teşekkür ediyor, danışmanlık faturasını çekirdekle keser. Eyvallah kardeşim, bu gişe Jaharia toprağıdır.', [approve('ch_finish_parrot', '[Elden Damgala — ONAYLA]')], 'sfx_parrot'],
      ['node_calm_resolution', 'CALM', 'Demek kâğıtla da oluyormuş! Eyvallah kardeşim, şu cam da bugünlük sağlam kaldı.', [approve('ch_finish_manual', '[Manuel Formu Damgala — ONAYLA]')]],
      ['node_glass_cracked_end', 'EXPLODE', 'Al sana QR kod!! Bu şubenin genelgesini de, uygulamasını da akşam konuşacağız!', [reject('ch_finish_cracked', '[Cam Çatladı — Müşteri Ayrıldı]')]],
      ['node_upsell_glass_crack', 'EXPLODE', 'Bana bir de Mor-App sigortası mı satıyorsun?! YAYIN AÇIP ŞUBEYİ İFŞA EDERİM!', [leave('ch_finish_walkout', '[Cam Çatladı — İşlem İptal]')]]
    ])
  };

  // ---------------------------------------------------------------- Burhi
  const dessert = (id, next) => ch(id, 'SPECIAL', 'Senin için iki dilim fıstıklı saklamıştım abi, buyur.', '−250 OBD · Tatlı', next,
    { patience: 35, cash: -250, faction: { jaharia: 25 }, triggerEvent: 'UNLOCK_PERK_BURHI_DISCOUNT', decisionOverride: 'APPROVE_STANDARD' }, { minCash: 250 });
  // Pazarlıktan sonra gelen tatlı, önceki karar kodunu bozmaz.
  const dessertAfterDeal = (id) => {
    const c = dessert(id, 'node_dessert');
    delete c.effects.decisionOverride;
    return c;
  };
  scenarios.burhi = {
    scenarioId: 'burhi', characterId: 'burhi', faction: 'jaharia',
    initialPatience: 80, passivePatienceDrainMultiplier: 1, idleGrace: 12, upsellEligibility: 'HIGH',
    discoverables: [{ flagId: 'FLAG_BURHI_FOOD_EXTRE', app: 'ledger_audit', text: 'Ekstrenin %92’si restoran, kebapçı, gece kokoreççisi ve tatlıcı. 14 sayfa. 6 ay dar gelir, 18 ay rahat.' }],
    startNodeId: 'node_intro',
    nodes: graph('Burhi', [
      ['node_intro', 'CALM', 'Selamlar güzel kardeşim. Ekstre biraz... bereketli gelmiş, yapılandıralım, 12.600’ü elden alayım. Eski müvekkilim uğradı mı? Cam sağlam da.', [
        ch('ch_food_statement', 'PROBE', 'Abi ekstre 14 sayfa: İskender, kokoreç, katmer... Tek başına mı?', 'ObrukOS İpucu', 'node_food', { patience: 5 }, os('FLAG_BURHI_FOOD_EXTRE')),
        ch('ch_term_counter', 'COUNTER', '18 ay vade yapalım, restoran harcamasına aylık 35.000 OBD tavan.', 'Karşı Teklif', 'node_haggle', { patience: -10 }),
        ch('ch_gourmet_upsell', 'UPSELL', 'Mor-Gurme Platinum Kart vereyim: restoranlarda %10 puan sizin.', 'Upsell', 'node_gourmet',
          { patience: 15, cash: 8000, bankProfit: 6000, faction: { jaharia: 15, management: 10 }, decisionOverride: 'APPROVE_COUNTER', sfx: 'sfx_cash' }),
        ch('ch_menu_critic', 'DECISION', 'Bu menüyle yapılandırma olmaz. Gece ikide kokoreç zayıf seçim.', 'Riskli!', 'node_judged',
          { patience: -40, faction: { jaharia: -15 }, sfx: 'sfx_tension' })
      ]],
      ['node_food', 'CALM', 'Stresli iş yapıyoruz. Yıllarca Ahmet’in dosyalarına baktım, o gerilim başka türlü çıkmıyor. İmzayı atalım da; üzerine tatlı var mı?', [
        dessert('ch_dessert_food', 'node_dessert'),
        ch('ch_no_dessert', 'SPECIAL', 'Tatlı bütçesi genelgeyle kesildi abi ama çayın hazır.', 'Jaharia +10', 'node_tea_only',
          { patience: 5, faction: { jaharia: 10 }, cash: 3000, decisionOverride: 'APPROVE_STANDARD' }),
        ch('ch_food_counter', 'COUNTER', 'Önce vadeyi 18 aya yayalım, restorana 35.000 OBD tavan koyalım.', 'Karşı Teklif', 'node_haggle', { patience: -10 })
      ]],
      ['node_haggle', 'IMPATIENT', '35.000 restoran tavanı mı? Kardeşim o benim sadece kahvaltı ve gece çorbam. 45.000 yap, el sıkışalım.', [
        ch('ch_meet_45', 'COUNTER', 'Anlaştık: 45.000 OBD tavan, 18 ay vade.', '+5.000 OBD Prim', 'node_deal',
          { patience: 15, cash: 5000, faction: { jaharia: 12 }, decisionOverride: 'APPROVE_COUNTER', sfx: 'sfx_cash' }),
        ch('ch_hold_35', 'COUNTER', 'Tavan 35.000 OBD. Gece çorbası ayrıca değerlendirilir.', 'Yönetim +5', 'node_hold_35',
          { patience: -10, cash: 2500, faction: { management: 5 }, decisionOverride: 'APPROVE_COUNTER' })
      ]],
      ['node_deal', 'CALM', 'Makul müzakere, stajyerim olsan alırdım. Eski müvekkilim bu masada üç saat bağırırdı. Peki, üzerine tatlı var mı?', [
        dessertAfterDeal('ch_dessert_deal'),
        approve('ch_deal_finish', '[Tatlısız Bitir — ONAYLA]')
      ]],
      ['node_hold_35', 'IMPATIENT', 'Peki, tavan 35.000. Çorbayı evde içerim, şerhimi de tutanağa düşerim. İmza burada, iştahım saklıdır.', [approve('ch_hold_finish', '[Şerhli İmzayı Al — ONAYLA]')]],
      ['node_gourmet', 'CALM', 'Restoranlarda %10 puan mı?! Ben bu kartla yılda 2 bedava kuzu çevirme çıkarırım! Getir sözleşmeyi, nereye basıyoruz?!', [
        dessertAfterDeal('ch_dessert_gourmet'),
        approve('ch_gourmet_finish', '[Sözleşmeyi İmzalat — ONAYLA]')
      ]],
      ['node_dessert', 'CALM', 'İşte hukuk devleti budur! Al kartvizitimi; başın müfettişle derde girerse tek dilekçeyle cezanı indiririm.', [approve('ch_dessert_finish', '[Peçeteyi Uzat — ONAYLA]')]],
      ['node_tea_only', 'CALM', 'Ah bu Mor Obruk... Canın sağ olsun. Çayı alırım, tatlı hakkımı saklı tutarım.', [approve('ch_tea_finish', '[Çayı Koy — ONAYLA]')]],
      ['node_judged', 'TENSE', 'Bankacı mısın menü eleştirmeni mi kardeşim? Tüketici Hakem Heyeti’ne 12 sayfa dilekçe yazarım, müdürün bile okuyamaz.', [leave('ch_judged_finish', '[Evrakını Topladı — İşlem İptal]')]]
    ])
  };

  // ---------------------------------------------------------------- Alpcan Alpar (Swaggybark)
  const slap = (faction) => ({ patience: -100, faction, triggerEvent: 'TRIGGER_SLIPPER_SLAP', decisionOverride: 'FORCE_REJECT', sfx: 'sfx_slipper_slap' });
  scenarios.swaggy = {
    scenarioId: 'swaggy', characterId: 'swaggybark_normal', faction: 'ygc',
    initialPatience: 60, passivePatienceDrainMultiplier: 2, idleGrace: 6, upsellEligibility: 'MEDIUM',
    discoverables: [{ flagId: 'FLAG_YGC_MISSING_STAMP', app: 'customer_crm', text: 'Skor eşiğin 20 puan altında, ciro kaşesi eksik. Nakit akışı ve kefil ağı çok güçlü.' }],
    startNodeId: 'node_intro',
    nodes: graph('Alpcan Alpar (Swaggybark)', [
      ['node_intro', 'IMPATIENT', 'Kanka selam, arkada ekip bekliyor, sırayı hızlı geçtik kusura bakma. Şu işi iki dakikada bağla, 25.000’i elden ver. Hadi seri.', [
        ch('ch_back_door', 'SPECIAL', 'Lafı mı olur abi, YGC hızlı hattından direkt geçiriyorum.', 'Denetim +%30', 'node_back_door',
          { patience: 20, faction: { ygc: 20 }, cash: 6000, auditRisk: 30, decisionOverride: 'APPROVE_OVERRIDE', sfx: 'sfx_cash' }),
        ch('ch_score_counter', 'COUNTER', 'Abi skor 20 puan altta; 105.000 OBD yaparsak sisteme takılmaz.', 'ObrukOS İpucu', 'node_haggle', { patience: 5 }, os('FLAG_YGC_MISSING_STAMP')),
        ch('ch_procedure', 'PROBE', 'Öyle “seri hallet” olmaz! Önce sıraya, sonra belgeler tek tek.', 'Terlik Riski!', 'node_slipper', slap({ ygc: -20, management: 10 })),
        ch('ch_vip_upsell', 'UPSELL', 'YGC Ekspres Kasa Hattı tanımlayayım mı? Bir daha sıra yok.', 'Sabır 50+', 'node_vip',
          { patience: 15, cash: 7000, bankProfit: 5000, faction: { ygc: 15, management: 5 }, decisionOverride: 'APPROVE_COUNTER', sfx: 'sfx_cash' }, { minPatience: 50 })
      ]],
      ['node_back_door', 'CALM', 'Hah, adam gibi adam. Al şu çorba parasını, ileride şubede sıkışırsan bir telefon yeter.', [approve('ch_back_door_finish', '[Arka Kapıyı Arala — ONAYLA]')]],
      ['node_haggle', 'IMPATIENT', '20 puan için 20 bin mi kırpıyorsun kanka? İyi tamam, bekletmedin. 110.000 yap el sıkışalım, yoksa terlik konuşur.', [
        ch('ch_accept_110', 'COUNTER', '110.000 OBD yasal sınırın içinde. Anlaştık.', '+4.500 OBD Prim', 'node_deal',
          { patience: 15, cash: 4500, faction: { ygc: 12 }, decisionOverride: 'APPROVE_COUNTER', sfx: 'sfx_cash' }),
        ch('ch_insist_105', 'COUNTER', '105.000 OBD dedim. Gerekçesini madde madde okuyayım.', 'Terlik Riski!', 'node_slipper', slap({ ygc: -20, management: 10 }))
      ]],
      ['node_deal', 'CALM', 'Helal, hızın iyi. Terlik bugün ayakta kaldı.', [approve('ch_deal_finish', '[Hızlıca Damgala — ONAYLA]')]],
      ['node_vip', 'CALM', 'Sırada beklememek mi? Kanka bunu baştan desene! Aç hemen, masrafı neyse kes.', [approve('ch_vip_finish', '[Ekspres Hattı Aç — ONAYLA]')]],
      ['node_slipper', 'EXPLODE', 'Sıraya geç, belge getir... Oğlum benimle dalga mı geçiyorsun?! AL SANA PROSEDÜR! ŞAP! ŞAP!', [reject('ch_slipper_finish', '[Evraklar Uçtu — Müşteri Ayrıldı]')]]
    ])
  };

  scenarios.swaggy_return = {
    scenarioId: 'swaggy_return', characterId: 'swaggybark_normal', faction: 'ygc',
    initialPatience: 90, passivePatienceDrainMultiplier: 1, idleGrace: 6, upsellEligibility: 'MEDIUM',
    discoverables: [], startNodeId: 'node_intro',
    nodes: graph('Alpcan Alpar (Swaggybark)', [
      ['node_intro', 'CALM', 'Kanka tanıdın mı? Atletli olan bendim. Toparladım, ilk taksiti peşin yatırıyorum. Şu 12.500 OBD de senin, itiraz istemem.', [
        ch('ch_take_thanks', 'SPECIAL', 'Eyvallah kanka. Kapüşonlu yakışmış, leke de çıkmış.', '+12.500 OBD', 'node_thanks',
          { patience: 5, cash: 12500, faction: { ygc: 10 }, decisionOverride: 'APPROVE_STANDARD', sfx: 'sfx_cash' }),
        ch('ch_refuse_thanks', 'DECISION', 'Bonusu alamam, uyum formu 9 sayfa. Taksiti yatıralım yeter.', 'Yönetim +10', 'node_modest',
          { patience: -5, faction: { ygc: 5, management: 10 }, decisionOverride: 'APPROVE_STANDARD' })
      ]],
      ['node_thanks', 'CALM', 'Leke çıkmadı, atleti çerçeveletip YGC lokaline astım. Altında senin adın yazıyor. Kriz görürsen ara.', [approve('ch_thanks_finish', '[Taksiti Yatır — ONAYLA]')]],
      ['node_modest', 'CALM', '9 sayfa mı? Kanka krizde bile bu kadar form doldurmadım. Peki, 12.500’ü terliğe yatırıyorum, adını tabanına yazdırırım.', [approve('ch_modest_finish', '[Taksiti Yatır — ONAYLA]')]]
    ])
  };

  const microDeal = (id) => ch(id, 'COUNTER', '22.000 OBD mikro-yapılandırma ve 60 gün erteleme yapabilirim.', 'ObrukOS İpucu', 'node_rescued',
    { patience: 25, cash: 3750, faction: { ygc: 20 }, setFlags: ['FLAG_SWAGGY_RECOVERED'], decisionOverride: 'APPROVE_COUNTER', sfx: 'sfx_cash' }, os('FLAG_SWAGGY_TEMP_CRISIS'));
  const fullHelp = (id) => ch(id, 'SPECIAL', 'Gün kara gün dostu günüdür. 35.000 OBD’yi çıkarıyorum, toparlan.', 'Denetim +%25', 'node_full_help',
    { patience: 30, faction: { ygc: 35 }, auditRisk: 25, setFlags: ['FLAG_SWAGGY_RECOVERED'], decisionOverride: 'APPROVE_OVERRIDE' });
  const coldNo = (id) => ch(id, 'DECISION', 'Bu kılıkla ve bu gelirle sana 5 OBD bile çıkmaz, sıradaki!', 'Terlik Riski!', 'node_sad_slipper', slap({ ygc: -25, management: 10 }));
  scenarios.swaggyFakir = {
    scenarioId: 'swaggyFakir', characterId: 'swaggybark_fakir', faction: 'ygc',
    initialPatience: 45, passivePatienceDrainMultiplier: 1, idleGrace: 6, upsellEligibility: 'HOSTILE',
    discoverables: [{ flagId: 'FLAG_SWAGGY_TEMP_CRISIS', app: 'ledger_audit', text: 'Geçmiş 12 ay nakit akışı çok iyi; son 10 günde kur patlaması döviz borcunu katlamış. Batık değil, geçici kriz.' }],
    startNodeId: 'node_intro',
    nodes: graph('Alpcan Alpar (Kriz Hali)', [
      ['node_intro', 'IMPATIENT', 'Kanka, yüzüme öyle bakma, atletim dünden kalma. Kur patladı, elektrik faturası ekran kartını geçti. Acil 35.000 lazım, 10.000’i elden.', [
        ch('ch_ask_income', 'PROBE', 'Gelirin çok düşük görünüyor kanka, bunu nasıl geri çevireceksin?', 'Sorgula', 'node_defense',
          { patience: -10, reveals: { explanation: 'İki sponsorluk ödemesi haftaya yatıyor; kriz son 10 günlük.' } }),
        microDeal('ch_micro_intro'), fullHelp('ch_full_intro'), coldNo('ch_cold_intro')
      ]],
      ['node_defense', 'TENSE', 'Ne satayım, kulaklığı mı bırakayım masaya?! İki sponsorluk haftaya yatıyor, ekranda eski girişlere bak! Sadece bu haftayı atlatayım.', [
        microDeal('ch_micro_defense'), fullHelp('ch_full_defense'), coldNo('ch_cold_defense')
      ]],
      ['node_rescued', 'CALM', '22 bin artı 60 gün nefes mi? Vallahi hayat kurtardın kanka. İki gün sonra eski halimle gelip bunu misliyle ödeyeceğim, unutma.', [approve('ch_rescued_finish', '[Mikro Planı Damgala — ONAYLA]')]],
      ['node_full_help', 'CALM', 'Sen bu bankanın en kral memurusun... Ağlamıyorum, kulaklıktan geliyor. Şu lekeli atlet şahidim olsun, YGC arkanda.', [approve('ch_full_finish', '[Tamamını Çıkar — ONAYLA]')]],
      ['node_sad_slipper', 'EXPLODE', 'Atletim lekeli olabilir ama bilek refleksim hâlâ sağlam! AL SANA İCRALIK TERLİK! ŞAP!', [reject('ch_sad_finish', '[Evraklar Uçtu — Müşteri Ayrıldı]')]]
    ])
  };

  // ---------------------------------------------------------------- Alper Çağlar
  const staged = (id) => ch(id, 'COUNTER', '350.000 OBD ön prodüksiyon, çekim başlayınca 150.000 OBD yapalım.', 'ObrukOS İpucu', 'node_staged', { patience: -10 }, os('FLAG_CAGLAR_BOX_OFFICE'));
  const setInsurance = (id) => ch(id, 'UPSELL', '650.000 OBD olsun, Patlama & Helikopter Set Sigortası ekleyelim.', 'Dev Upsell', 'node_epic',
    { patience: 15, cash: 12500, bankProfit: 15000, faction: { management: 20 }, setFlags: ['FLAG_MORALE'], decisionOverride: 'APPROVE_COUNTER', sfx: 'sfx_cash' }, os('FLAG_CAGLAR_BOX_OFFICE'));
  const noFilm = (id) => ch(id, 'DECISION', 'Burası Hollywood değil, Mor Obruk Şubesi. Bu bütçe RED.', 'Basın Krizi!', 'node_scandal',
    { patience: -100, faction: { jaharia: -10, ygc: -10 }, triggerEvent: 'TRIGGER_PRESS_SCANDAL', decisionOverride: 'FORCE_REJECT', sfx: 'sfx_tension' });
  scenarios.alper = {
    scenarioId: 'alper', characterId: 'alper_caglar', faction: null,
    initialPatience: 85, passivePatienceDrainMultiplier: 1, idleGrace: 12, upsellEligibility: 'HIGH',
    discoverables: [{ flagId: 'FLAG_CAGLAR_BOX_OFFICE', app: 'ledger_audit', text: 'Önceki 3 filmin gişe ve platform gelirleri gerçek ve devasa (ROI 3.4x). Vergi matrahı proje bazlı dalgalı.' }],
    startNodeId: 'node_intro',
    nodes: graph('Alper Çağlar', [
      ['node_intro', 'CALM', 'Ya kral sıra benimdi kral!!! Bu kaynak yaptı araya yoksa sıra benim kral!! :) Neyse, yeni film için 500.000 OBD kredi istiyorum. 48.000’i elden.', [
        ch('ch_ask_roi', 'PROBE', 'Bütçe şube limitini zorluyor. Gişe geri dönüş garantisi nedir?', 'Sorgula', 'node_defense',
          { patience: -5, reveals: { explanation: 'Üç filmin gişe geçmişi var; gelir proje bazlı dalgalanıyor.' } }),
        staged('ch_staged_intro'), setInsurance('ch_insurance_intro'), noFilm('ch_reject_intro')
      ]],
      ['node_defense', 'CALM', 'Gerçek helikopter, askeri danışman, 4K toz bulutu... Kredi çıkmazsa yeni film 2 yıl ertelenir! Gözlerime bakıp o vebali alır mısınız? :)', [
        staged('ch_staged_defense'), setInsurance('ch_insurance_defense'),
        ch('ch_direct_approve', 'SPECIAL', 'O vebali alamam yönetmenim. 500.000 OBD’nin tamamı onaylandı.', '+3.000 OBD Prim', 'node_direct',
          { patience: 10, cash: 3000, faction: { management: 5 }, decisionOverride: 'APPROVE_STANDARD' }),
        noFilm('ch_reject_defense')
      ]],
      ['node_staged', 'IMPATIENT', 'Mantıklı ama ilk çekimde tank kiralayacağım. İlk dilimi 400.000 yapın, senaryoya Mor Obruk şubesi sahnesi yazayım. :)', [
        ch('ch_deal_400', 'COUNTER', '400.000 + 100.000 OBD. Şube sahnesinde vantilatör dönsün.', '+7.000 OBD Prim', 'node_deal',
          { patience: 15, cash: 7000, faction: { management: 15 }, setFlags: ['FLAG_PRESS_GOOD'], decisionOverride: 'APPROVE_COUNTER', sfx: 'sfx_cash' }),
        ch('ch_hold_350', 'COUNTER', 'İlk dilim 350.000 OBD. Tankı yarım gün kiralarsınız.', '+4.000 OBD Prim', 'node_hold',
          { patience: -10, cash: 4000, decisionOverride: 'APPROVE_COUNTER' })
      ]],
      ['node_deal', 'CALM', 'Anlaştık! :) Yarın gazetede: “Yeni Gişe Filmine Mor Obruk Desteği”. Siz de kendinizi oynarsınız, repliğiniz yok ama bakışınız var.', [approve('ch_deal_finish', '[İki Dilimi Damgala — ONAYLA]')]],
      ['node_hold', 'IMPATIENT', 'Yarım tank... Olur. :) Diğer yarısını kamera açısıyla tamamlarız. Gülümsemem değişmedi, fark ettiyseniz değişmez. :)', [approve('ch_hold_finish', '[İlk Dilimi Damgala — ONAYLA]')]],
      ['node_epic', 'CALM', 'Set sigortası ve ekstra efekt bütçesi mi?! :) Sizde yapımcı vizyonu var! İmza nereye? İki helikopter birden uçuracağım!', [approve('ch_epic_finish', '[Helikopterleri Sigortala — ONAYLA]')]],
      ['node_direct', 'CALM', 'Kestik! Harikaydı! :) Jenerikte “Gişe 404” yazacak, helikopterin hemen altında.', [approve('ch_direct_finish', '[Tek Çekimde Damgala — ONAYLA]')]],
      ['node_scandal', 'EXPLODE', 'Gülümsememden anlaşılmıyor olabilir ama... :) şu an son derece kırgınım. Film 2 yıl ertelendi. İzleyicilere selamınızı ileteceğim. :)', [reject('ch_scandal_finish', '[Hâlâ Gülümsüyor — Müşteri Ayrıldı]')]]
    ])
  };

  // ---------------------------------------------------------------- Burak Tut (sevecen ev sevdası parodisi)
  // Aynı id her düğümde: sakinleştirme bir kez kullanılır, nerede basılırsa oradan devam eder.
  const calmBurak = (next) => ch('ch_calm', 'SPECIAL', 'Burak sakin ol, çözeceğiz. Önce şu evraklara bakalım.', 'Sabır +30', next, { patience: 30, acceptBonus: 0.2 });
  const askHouse = () => ch('ch_house_plan', 'PROBE', 'Bu parayla hemen müstakil ev mi, yoksa önce arsa mı?', 'Sorgula', 'node_plan',
    { patience: 5, reveals: { roi: 'SAGLAM', explanation: 'Önce küçük arsa, sonra tek katlı ev. Konut birikimi gerçek ve düzenli.' } });
  const houseDeal = () => ch('ch_house_counter', 'COUNTER', '120.000 OBD / 36 ay konut peşinatı paketi çıkarabilirim.', '+5.000 OBD Prim', 'node_deal',
    { patience: 15, cash: 5000, faction: { management: 8 }, setFlags: ['FLAG_BURAK_THANKS'], decisionOverride: 'APPROVE_COUNTER', sfx: 'sfx_cash' });
  const fenceUpsell = () => ch('ch_fence_upsell', 'UPSELL', 'Yanına “Bahçe & Müstakil Ev Çit Sigortası” ekleyelim mi?', '+7.500 OBD Prim', 'node_fence',
    { patience: 15, cash: 7500, bankProfit: 5000, faction: { management: 10 }, decisionOverride: 'APPROVE_COUNTER', sfx: 'sfx_cash' });
  const lookFile = (id) => ch(id, 'DECISION', 'Tamamdır, dosyana ekrandan bakıyorum.', 'Soruları Bitir', 'END_STAY');
  scenarios.burak = {
    scenarioId: 'burak', characterId: 'burak_tut', faction: null,
    initialPatience: 60, passivePatienceDrainMultiplier: 1.25, idleGrace: 12, upsellEligibility: 'MEDIUM',
    discoverables: [{ flagId: 'FLAG_BURAK_HOUSE', app: 'ledger_audit', text: 'Konut birikimi 26 aydır aksamadan yatıyor. Plan gerçekçi, borç düşük. Açıklama satırında hep “veranda” yazıyor.' }],
    startNodeId: 'node_intro',
    nodes: graph('Burak Tut', [
      ['node_intro', 'IMPATIENT', 'Selam kardeşim, şu birikim işini bağlayalım artık. Apartmanda üst komşu yine yürüdü, bahçeli müstakil ev almadan rahat edemeyeceğim!',
        [calmBurak('node_calm'), askHouse(), houseDeal(), fenceUpsell()]],
      ['node_calm', 'CALM', 'Haklısın ya... heyecanlandım yine. Sen “Burak sakin ol” deyince içim soğudu. Düşünsene şöyle veranda, domates, sıfır aidat...',
        [askHouse(), houseDeal(), fenceUpsell(), lookFile('ch_look_calm')]],
      ['node_plan', 'CALM', 'Önce küçük bi’ arsa, sonra taş duvar, tek katlı müstakil ev... 24.000’i elden alırım, kapora. Mangal dumanı kimseye gitmeyecek kardeşim!',
        [calmBurak('node_calm'), houseDeal(), fenceUpsell(), lookFile('ch_look_plan')]],
      ['node_deal', 'CALM', '36 ay mı? Öderiz be! Yeter ki apartman dairesinden kurtulup müstakil eve geçeyim. 24.000’i elden, imzayı ver!',
        [calmBurak('node_calm_signed'), approve('ch_house_finish', '[Peşinat Paketini Damgala — ONAYLA]')]],
      ['node_fence', 'CALM', 'Çit sigortası mı?! Ekle kardeşim! Kedi komşunun bahçesine kaçarsa bile teminatı olsun, müstakil ev bu! 24.000’i de elden alayım.',
        [calmBurak('node_calm_signed'), approve('ch_fence_finish', '[Çiti Sigortala — ONAYLA]')]],
      ['node_calm_signed', 'CALM', 'Sakinim, sakinim. İmzayı attım, domates fidesini seçtim, posta kutusunun rengi kaldı. O da yeşil olur herhalde.',
        [approve('ch_signed_finish', '[Sakince Damgala — ONAYLA]')]]
    ])
  };
  scenarios.burak_return = {
    scenarioId: 'burak_return', characterId: 'burak_tut', faction: null,
    initialPatience: 90, passivePatienceDrainMultiplier: 1, idleGrace: 12, upsellEligibility: 'MEDIUM',
    discoverables: [], startNodeId: 'node_intro',
    nodes: graph('Burak Tut', [
      ['node_intro', 'CALM', 'Kardeşim arsa tamam! İlk taksiti yatırıyorum, yanında ev hediyesi: domates. Bahçe daha yok, saksıdan. Müstakil ev için teşekkürler!', [
        ch('ch_take_tomato', 'SPECIAL', 'Eline sağlık Burak. İlk domatesi çerçeveletiyoruz.', '+5.000 OBD Prim', 'node_tomato',
          { patience: 5, cash: 5000, faction: { management: 5 }, decisionOverride: 'APPROVE_STANDARD', sfx: 'sfx_cash' }),
        ch('ch_calm_return', 'SPECIAL', 'Burak sakin ol, önce taksit. Domates için 9 sayfa form var.', 'Yönetim +10', 'node_form',
          { patience: 5, faction: { management: 10 }, decisionOverride: 'APPROVE_STANDARD' })
      ]],
      ['node_tomato', 'CALM', 'Müdürüne memnuniyet mektubu yazdım, primin oradan. Verandaya senin için sandalye koyuyorum. Aidatı yok, istediğin kadar otur.', [approve('ch_tomato_finish', '[Taksiti Yatır — ONAYLA]')]],
      ['node_form', 'CALM', 'Dokuz sayfa mı? Tamam, sakinim. Domatesin mesleğine “serbest” yazıyorum. Adres kısmına da müstakil!', [approve('ch_form_finish', '[Taksiti Yatır — ONAYLA]')]]
    ])
  };

  // Memur bahçeli müstakil ev alınca (OBRUK_OS_V3_ENDGAME_SPEC §2.2, BURAK_ENVY_EVENT)
  const ENVY_EXIT = 'Bahçede hamak da kurmuşsundur şimdi, çim de biçiyorsundur! Burak sakin ol, memur maaşıyla almıştır kesin... Kesin! Bir gün ben de alacağım, görürsün!';
  scenarios.burak_envy = {
    scenarioId: 'burak_envy', characterId: 'burak_tut', faction: null,
    initialPatience: 85, passivePatienceDrainMultiplier: 1, idleGrace: 14, upsellEligibility: 'MEDIUM',
    discoverables: [], startNodeId: 'node_intro',
    nodes: graph('Burak Tut', [
      ['node_intro', 'TENSE', 'Bahçeli müstakil ev almışsın öyle mi?! Ben burada 200 OBD sayarken adam mangal yakıyor... Yok, sakinim! Burak sakin ol, nefes al... Hangi krediyle aldın onu, ÇABUK SÖYLE!', [
        ch('ch_envy_fence', 'SPECIAL', 'Çit işinden anlamıyorum Burak. Bana danışmanlık yapar mısın?', '+50.000 OBD Çit Danışmanlığı', 'node_exit',
          { patience: 15, cash: 50000, faction: { management: 3 }, decisionOverride: 'APPROVE_STANDARD', sfx: 'sfx_cash' }),
        ch('ch_envy_calm', 'SPECIAL', 'Burak sakin ol. Anahtarın yedeği sende dursun, çitin projesini de sen çiz.', '+50.000 OBD · Sabır +25', 'node_exit',
          { patience: 25, cash: 50000, decisionOverride: 'APPROVE_STANDARD', sfx: 'sfx_cash' }),
        ch('ch_envy_mock', 'SPECIAL', 'Hamakta sallanırken imzalarım Burak, şu fişi uzat.', 'Ortaklık yok', 'node_mock', { patience: -20, decisionOverride: 'APPROVE_STANDARD' })
      ]],
      ['node_exit', 'IMPATIENT', ENVY_EXIT, [approve('ch_envy_finish', '[Parayı Yatır — ONAYLA]')]],
      ['node_mock', 'TENSE', 'Hamak mı?! Hamak da mı var?! Sakinim. Çitini kendin çak o zaman, çekiç de vermiyorum. Parayı yatır, gözüm çimde kalmasın!', [approve('ch_envy_mock_finish', '[Parayı Yatır — ONAYLA]')]]
    ])
  };

  // ---------------------------------------------------------------- 5 / 1 OBD talebi
  // Tutar fişte yazar; replik rakam vermez ki her tutarla uyuşsun.
  scenarios.coin = {
    scenarioId: 'coin', characterId: 'coin', faction: null,
    initialPatience: 70, passivePatienceDrainMultiplier: 1, idleGrace: 12, upsellEligibility: null,
    discoverables: [], startNodeId: 'node_intro',
    nodes: graph('Müşteri', [
      ['node_intro', 'IMPATIENT', 'Kardeşim, fişte ne yazıyorsa son hanesine kadar tam ver. O bozuklukla ekmek alacağım.', [
        ch('ch_round_cash', 'SPECIAL', '5 ve 1 OBD çekilemiyor; en yakın 10 OBD’ye yuvarlayalım.', 'Bilgilendir', 'node_rounded', { patience: -5, roundCash: true })
      ]],
      ['node_rounded', 'IMPATIENT', 'Bankada bozuk yok, fırında veresiye yok... İyi, yuvarlayın bakalım. Yuvarlana yuvarlana bu hale geldik zaten.', [
        ch('ch_round_done', 'DECISION', 'Anlayışınız için teşekkürler, paranızı hazırlıyorum.', null, 'END_STAY')
      ]]
    ])
  };

  // ---------------------------------------------------------------- 8 yatırım senaryosu
  // Satır: [id, kaç gün önce, tür, açıklama, tutar]. Tutarda eksi: çıkış.
  const rows = (list) => list.map(([id, daysAgo, kind, desc, amount]) => ({ id, daysAgo, kind, desc, amount }));
  const note = (id, text, tone, flagId) => ({ id, text, tone: tone || 'info', flagId: flagId || null });
  const proof = (groupId, label, fields, need, o) => ({ groupId, label, fields, need, severity: 'INFO', reasonId: null, flagId: null, setsIncome: false, ...(o || {}) });
  const sound = (label, fields, need, flagId) => proof('roi_gelir', label, fields, need, { flagId, setsIncome: true });
  const batik = (label, fields, need, flagId) => proof('roi_batik', label, fields, need, { severity: 'HIGH', reasonId: 'BATIK_PROJE', flagId });

  const roi = [
    {
      scenarioId: 'roi_1', fraud: false, name: 'Sabiha Taşfırın', gender: 'k', look: { expr: 'gergin', outfit: 'hirka', glasses: false, hat: null },
      amount: 90000, term: 12, declaredIncome: 22000, trueIncome: 41000, debt: 3400, score: 705, collateral: 0.25, flexibility: 0.15,
      cashflow: 'MID', employer: 'Taşfırın Börek (kendi işi)', purpose: 'Fırın rezistansı', counter: { amount: 75000, term: 18, packages: [], collateral: false },
      greeting: 'Taş fırının rezistansı yandı, yenilemezsem tepsi çıkaramıyorum. 90.000 OBD lazım, mahalle sabaha böreksiz.',
      ledger: rows([
        ['p1', 1, 'POS', 'Gün sonu POS · Taşfırın Börek', 4200], ['k1', 2, 'KART', 'Un, 20 çuval · Değirmenci Gıda', -11800],
        ['p2', 3, 'POS', 'Gün sonu POS · Taşfırın Börek', 4180], ['f1', 6, 'FAST', 'Torun harçlığı (kıymalı karşılığı)', -400],
        ['p3', 9, 'POS', 'Gün sonu POS · Taşfırın Börek', 4260], ['k2', 12, 'KART', 'Tereyağı (toptan) · Yayla Süt', -9400],
        ['m1', 17, 'EFT', 'Kendime maaş · yarım gün yazdırılmış', 22000], ['b1', 20, 'KART', 'Aylık borç ödemesi · derin dondurucu', -3400], ['h1', 24, 'KART', 'Oklava (yedek)', -350]
      ]),
      notes: [note('n1', 'POS cihazı 14 aydır her gün çalışmış. Bayramda da çalışmış, uyarılmış.'), note('n2', 'Şubeye tepsiyle geldi. Tepsi incelendi, kanıt kalmadı.')],
      evidence: [sound('POS cirosu düzenli: masraf sonrası net 41.000 OBD', ['income.declared', 'ledger:p1', 'ledger:p2', 'ledger:p3'], 2, 'FLAG_POS_STEADY')],
      flag: 'FLAG_POS_STEADY', app: 'ledger_audit', clue: '14 aydır kesintisiz günlük 4.200 OBD POS cirosu ve düzenli tedarikçi ödemesi var; yalnız bordro düşük.',
      reward: 4750, citationText: 'Mahallenin tek çalışan fırını bordrosu düşük diye geri çevrildi.',
      talk: {
        ask: ['Bordronuz bu takside yetmiyor, nasıl ödeyeceksiniz?', 'Oğlum kendimi yarım gün yazdırdım, asgarinin altı ondan. Sen POS’a bak! Kuyruk sabah 6’da kapıdan taşıyor, 14 aydır böyle.', 'Kendini yarım gün yazdırmış, beyanı asgarinin altında; asıl gelir dükkânın POS cirosunda.'],
        probe: ['Günlük 4.200 OBD POS cironuz var. Bordro neden düşük?', 'Muhasebeci “gösterişe gerek yok” dedi, ben de göstermedim. Ciro da orada, borcuna sadık kadın da burada.', 'POS cirosu 14 aydır kesintisiz; tedarikçiler düzenli ödeniyor.'],
        side: ['Fırın dışında bankaya gösterebileceğiniz bir teminat var mı?', 'Derin dondurucu benim, hamur açma makinesi benim. Kıymalının tarifi de benim ama onu rehin vermem.', 'Dondurucu ve hamur makinesi teminata yazılabilir.'],
        mood: ['Bu gelirle kredi mi olur teyzeciğim? Olmaz.', 'Teyzen sana börek mi borçlu? Elim hamurlu ama aklım yerinde. Bakacaksan kasaya bak, kılığıma değil.', -25]
      }
    },
    {
      scenarioId: 'roi_2', fraud: false, name: 'Mert Kontak', gender: 'e', look: { expr: 'gergin', outfit: 'hirka', glasses: false, hat: null },
      amount: 110000, term: 12, declaredIncome: 26000, trueIncome: 30500, debt: 3200, score: 672, collateral: 0.3, flexibility: 0.18,
      cashflow: 'MID', employer: 'ObrukKurye (esnaf kurye)', purpose: 'Kendi motoru', counter: { amount: 100000, term: 18, packages: [], collateral: false },
      greeting: 'Kiralık motor belimi büktü, kendi motorumu alacağım. 110.000 OBD. Kask kafamda kaldı, park cezası yemeden bitirelim.',
      ledger: rows([
        ['g1', 2, 'EFT', 'ObrukKurye haftalık hak ediş', 11000], ['x1', 3, 'KART', 'Benzin · yol üstü', -650], ['r1', 5, 'HAVALE', 'MotorKira A.Ş. aylık kira', -14500],
        ['g2', 9, 'EFT', 'ObrukKurye haftalık hak ediş', 11000], ['x2', 11, 'KART', 'Yağmurluk (üçüncü)', -480], ['g3', 16, 'EFT', 'ObrukKurye haftalık hak ediş', 11000],
        ['t1', 18, 'NAKİT', 'Bahşiş birikimi (bozuk)', 1000], ['b1', 21, 'KART', 'Aylık borç ödemesi · telefon taksiti', -3200], ['g4', 23, 'EFT', 'ObrukKurye haftalık hak ediş', 11000]
      ]),
      notes: [note('n1', 'Üç yıldır aynı semtte çalışıyor. Şube öğle siparişinin tamamını o getiriyor.'), note('n2', 'Beyanı asgarinin altında: muhasebecisi yarım gün yazmış. Asansör bozukken 7. kata tam gün çıktı.')],
      evidence: [sound('Hak ediş eksi motor kirası: net 30.500 OBD', ['income.declared', 'ledger:g1', 'ledger:g2', 'ledger:g3', 'ledger:g4', 'ledger:r1'], 2, 'FLAG_RENT_HIGHER_THAN_LOAN')],
      flag: 'FLAG_RENT_HIGHER_THAN_LOAN', app: 'ledger_audit', clue: 'Her ay MotorKira A.Ş.’ye 14.500 OBD gidiyor; ObrukKurye haftalık 11.000 OBD yatırıyor.',
      reward: 4250, citationText: 'Kirası taksitinden pahalı bir kurye kirada bırakıldı.',
      talk: {
        // Taksit güne göre değiştiği için replik rakam vermez; her enflasyonda kiranın altında kalır.
        ask: ['Geliriniz taksit için riskli görünüyor?', 'Abi şu an kiraya ayda 14.500 veriyorum! Kredi taksiti bunun altında kalıyor. Motor benim olunca aradaki fark cebimde kalacak!', 'Aylık 14.500 OBD motor kirası bitecek, yerine daha düşük taksit gelecek.'],
        probe: ['MotorKira A.Ş.’ye ayda 14.500 OBD ödüyorsunuz, doğru mu?', 'Doğru abi, üç yıldır. O paraya iki motor bitti, ikisi de onların oldu. Üçüncüsü benim olsun istiyorum.', 'Kira çıkışı kredi taksitinden yüksek; haftalık hak ediş düzenli.'],
        side: ['Vade uzarsa taksit düşer. Biraz da tutarı kıssak olur mu?', 'Olur abi, 100.000’e de alırım, çantası eksik olur. Vade uzasın yeter, yokuşta taksit düşünmek istemiyorum.', 'Düşük tutar ve uzun vadeye açık; motor rehin yazılabilir.'],
        mood: ['Kuryeye kredi mi verilir? Yarın kaza yaparsın.', 'Abi senin döneri dün ben getirdim, soğumamıştı. Dua et, yarın da ben getiriyorum.', -25]
      }
    },
    {
      scenarioId: 'roi_3', fraud: false, name: 'Kemal Tornacı', gender: 'e', look: { expr: 'notr', outfit: 'gomlek', facial: 'biyik', glasses: false, hat: null },
      amount: 180000, term: 12, declaredIncome: 38000, trueIncome: 50000, debt: 4000, score: 718, collateral: 0.5, flexibility: 0.12,
      cashflow: 'MID', employer: 'Tornacı Oto & CNC', purpose: 'İkinci el CNC torna', counter: { amount: 160000, term: 18, packages: [], collateral: true },
      greeting: 'İkinci el CNC torna alacağım, işleri yetiştiremiyorum. 180.000 OBD. Proforma dosyada, yağ lekesi benden.',
      ledger: rows([
        ['c1', 4, 'EFT', 'Hızlı Nakliyat · filo bakım sözleşmesi', 35000], ['x1', 5, 'KART', 'Kesme yağı, 60 litre', -4800], ['c2', 8, 'EFT', 'Dağyolu Lojistik · filo bakım sözleşmesi', 30000],
        ['x2', 10, 'HAVALE', 'Çırak haftalığı ve ayakkabısı', -6200], ['x3', 13, 'KART', 'Matkap ucu (yine)', -1900], ['x4', 15, 'KART', 'Atölye elektriği', -7600],
        ['b1', 19, 'KART', 'Aylık borç ödemesi · eski torna', -4000], ['x5', 22, 'FAST', 'Çay ocağı, atölye hesabı', -900], ['x6', 26, 'NAKİT', 'Tamir, senetsiz müşteri', 2400]
      ]),
      notes: [note('n1', 'Dosya eki: 2 nakliye firmasıyla imzalı yıllık bakım sözleşmesi, toplam aylık 65.000 OBD. Makine proforması tam.', 'info', 'FLAG_SIGNED_B2B_CONTRACT'), note('n2', 'Şubenin dönmeyen kapısını bekleme süresinde tamir etti. Fatura kesmedi.')],
      evidence: [sound('İki filo sözleşmesi ekstrede: gider sonrası net 50.000 OBD', ['income.declared', 'ledger:c1', 'ledger:c2', 'note:n1'], 2, 'FLAG_SIGNED_B2B_CONTRACT')],
      flag: 'FLAG_SIGNED_B2B_CONTRACT', app: 'customer_crm', clue: '2 nakliye firmasıyla imzalı yıllık bakım sözleşmesi (aylık +65.000 OBD) ve makine proforması var.',
      reward: 5500, citationText: 'İki filonun sözleşmesi dosyadayken makinesiz bırakılan bir atölye.',
      talk: {
        ask: ['Mevcut gelirinizle bunu çevirmek zor, ek teminatınız var mı?', 'İki filonun imzalı kontratı dosyada. İstersen makinenin kendisini de bankaya rehin yaz, iş hazır!', 'İki filo sözleşmesi var; makine rehnine razı.', 0.5],
        probe: ['Dosyada aylık 65.000 OBD’lik iki sözleşme var. Neden yazmadınız?', 'Beyan kutusu küçüktü, asgarinin altında kalan maaşımı yazdım. Kontratı ek yaptım, zımba eğri diye kimse açmamış.', 'Aylık 65.000 OBD’lik iki yıllık sözleşme imzalı ve ekstrede görünüyor.'],
        side: ['Makineyi sigortalatmayı düşünür müsünüz?', 'Düşünürüm tabii. Çırak yeni, makine yeni, dua eski. Mantıklı fiyatla gel, imzalarım.', 'Makine sigortasına sıcak bakıyor.'],
        mood: ['İkinci el makineye ikinci el kredi veriyoruz.', 'Güldüm. Şimdi torna kaç devir döner, onu da sen söyle. Bilmiyorsan dosyayı aç, orada yazıyor.', -20]
      }
    },
    {
      scenarioId: 'roi_4', fraud: false, name: 'Nermin Silgioğlu', gender: 'k', look: { expr: 'notr', outfit: 'hirka', glasses: false, hat: null },
      amount: 65000, term: 12, declaredIncome: 14000, trueIncome: 26000, debt: 2000, score: 764, collateral: 0.2, flexibility: 0.15,
      cashflow: 'MID', employer: 'Silgioğlu Kırtasiye', purpose: 'Okul sezonu stoku', counter: { amount: 65000, term: 12, packages: ['GRACE_PERIOD'], collateral: false },
      greeting: 'Okul sezonuna defter-çanta toptan stok bağlayacağım. 65.000 OBD. Kapaklı defter erken biter, geç kalan çizgisiz alır.',
      ledger: rows([
        ['s1', 3, 'POS', 'Kırtasiye POS (sezon dışı)', 1900], ['x1', 6, 'KART', 'Raf tozu bezi ve sabır', -340], ['s2', 11, 'POS', 'Fotokopi, 212 sayfa', 640],
        ['z1', 14, 'EFT', 'Mor Obruk · sezon hesabı virmanı (Eylül–Ekim cirosu 240.000)', 26000], ['x2', 16, 'HAVALE', 'Dükkân kirası', -8500],
        ['b1', 20, 'KART', 'Aylık borç ödemesi · 5 yıldır gününde', -2000], ['x3', 23, 'FAST', 'Komşu çocuğuna pergel (hediye)', -240], ['s3', 27, 'POS', 'Kalem ucu, 0,5', 180]
      ]),
      notes: [note('n1', '12 aylık grafikte tek bir tepe var: geçen Eylül–Ekim, 240.000 OBD. Sistem bunu arıza sanıp düzeltmeye çalışmış.', 'info', 'FLAG_SEASONAL_SPIKE'), note('n2', '5 yılda 0 gün gecikme. Tebrik yazısı bütçe nedeniyle gönderilmedi.')],
      evidence: [sound('Sezon cirosu yıla yayıldığında aylık net 26.000 OBD', ['income.declared', 'ledger:z1', 'note:n1'], 2, 'FLAG_SEASONAL_SPIKE')],
      flag: 'FLAG_SEASONAL_SPIKE', app: 'customer_crm', clue: 'Geçen Eylül–Ekim cirosu 240.000 OBD; 5 yıldır 0 gün gecikmeli kredi geçmişi var.',
      reward: 5000, citationText: 'Beş yıldır bir gün gecikmeyen kırtasiye, yazın kalem satamadı diye reddedildi.',
      talk: {
        ask: ['Yaz aylarında cironuz neredeyse durmuş?', 'Temmuzda kimse silgi almıyor evladım, beyanım o yüzden asgarinin altında! Geçen Eylül’e bak, iki ayda bütün yılın borcunu kapattım.', 'Ciro mevsimlik; borç Eylül–Ekim gelirinden ödeniyor.'],
        probe: ['Geçen Eylül–Ekim cironuz 240.000 OBD. Bu yıl da olur mu?', 'Okul kapanmazsa olur. İlk iki ay ödemesiz verirsen zil çalınca hepsini kapatırım, defterime de yazarım.', 'Geçen sezon 240.000 OBD ciro yaptı; ilk 2 ay ödemesiz plan rahatlatır.'],
        side: ['Stok elde kalırsa ne yapacaksınız?', 'Defter bayatlamaz evladım. Bir tek ajanda bayatlar, onu da size satarım, siz hep geçen yılı kullanıyorsunuz.', 'Stok bozulmaz; elde kalanı ertesi sezon satılır.'],
        mood: ['Kırtasiye mi kaldı? Herkes tablet kullanıyor.', 'Senin masada dört kalem var, dördü de yazmıyor. Birini vereyim, ret yazarken lazım olur.', -20]
      }
    },
    {
      scenarioId: 'roi_5', fraud: true, name: 'Berkay Kaldıraç', gender: 'e', look: { expr: 'mutlu', outfit: 'gomlek', hat: null },
      amount: 150000, term: 12, declaredIncome: 18000, trueIncome: 18000, debt: 2600, score: 655, collateral: 0, flexibility: 0.1,
      cashflow: 'LOW', pattern: 'RISK_GAMBLING_CRYPTO', ledgerPenalty: 0.4, employer: 'Serbest Analist (kendi beyanı)', purpose: 'Arbitraj likiditesi',
      greeting: 'Algoritmik dijital varlık arbitrajı için likidite arıyorum. 150.000 OBD. Basitçe: para giriyor, daha akıllı çıkıyor.',
      ledger: rows([
        ['m1', 2, 'EFT', 'Maaş · Telefon Kılıfı Dünyası (yarım gün)', 18000], ['q1', 3, 'FAST', 'ObrukSwap · LİKİDASYON', -4200], ['x1', 6, 'KART', 'Enerji içeceği, 24’lü', -720],
        ['q2', 9, 'FAST', 'ObrukSwap · LİKİDASYON', -3800], ['x2', 12, 'KART', 'Abonelik · Üçüncü monitör taksiti', -950], ['v1', 14, 'HAVALE', 'VIP Sinyal Grubu · aylık', -2500],
        ['q3', 18, 'FAST', 'ObrukSwap · LİKİDASYON', -2900], ['a1', 20, 'HAVALE', 'Annem (sorma)', 3000], ['b1', 22, 'KART', 'Aylık borç ödemesi · kart asgarisi', -2600], ['q4', 27, 'FAST', 'ObrukSwap · LİKİDASYON', -3600]
      ]),
      notes: [note('n1', 'Mesleğini “piyasa” olarak beyan etti. Hangisi olduğu sorulmadı.'), note('n2', 'Beklerken üç müşteriye yeşil mum anlattı. Elektrikler kesik değildi.')],
      evidence: [batik('30 günde 4 likidasyon ve ücretli sinyal grubu', ['ledger:q1', 'ledger:q2', 'ledger:q3', 'ledger:q4', 'ledger:v1'], 2, 'FLAG_CRYPTO_LIQ')],
      flag: 'FLAG_CRYPTO_LIQ', app: 'ledger_audit', clue: 'Son 30 günde 4 kez “ObrukSwap · LİKİDASYON” ve “VIP Sinyal Grubu” ödemesi var.',
      reward: 0, citationText: 'Spekülatif 100x kaldıraç kumarına kredi kullandırıldı.',
      talk: {
        ask: ['Bu parayı tam olarak neye yatıracaksınız?', 'Piyasa verimsizliklerine. İki borsa arasında fiyat farkı var, ben tam o farkın içinde oturuyorum. Sandalyem hazır.', 'İki borsa arasındaki fiyat farkından kazanacağını söylüyor.'],
        probe: ['Ekstrenizde sürekli kripto likidasyonu var, arbitraj nerede?', 'Teknik düzeltmeydi... Asıl plan: ObrukCoin’e 100x kaldıraç! “KralObruk” gece yeşil mum dedi, sabah kapatırız!', 'Plan: tek coine 100x kaldıraç. Kaynak: bir mesajlaşma grubu.'],
        side: ['Zarar ederseniz geri ödeme planınız nedir?', 'Zarar yok abi, realize edilmemiş öğrenme var. En kötü ihtimalle ortalama düşürür, bir kredi daha çekeriz.', 'Zarar planı: ikinci kredi.'],
        mood: ['Çok etkileyici. Grafiği ters tutuyor olabilir misiniz?', 'Abi tersten bakınca yükseliyor zaten, sır orada. Sen bu işi biliyorsun, gruba alayım seni.', 10]
      }
    },
    {
      scenarioId: 'roi_6', fraud: true, name: 'Cemil Kümesoğlu', gender: 'e', look: { expr: 'mutlu', outfit: 'takim', facial: 'biyik', hat: null },
      amount: 200000, term: 24, declaredIncome: 19500, trueIncome: 19500, debt: 2100, score: 668, collateral: 0, flexibility: 0.05,
      cashflow: 'LOW', pattern: 'RISK_GAMBLING_CRYPTO', ledgerPenalty: 0.4, employer: 'Kavşak Tarım (kuruluş aşamasında)', purpose: 'Gezen tavuk çiftliği',
      greeting: 'Amcamla organik gezen tavuk çiftliği kuruyoruz, ihracat garantili. 200.000 OBD. Yumurtalar iki dil bilecek.',
      ledger: rows([
        ['m1', 2, 'EFT', 'Maaş · Halı Yıkama Ltd. (yarım gün)', 19500], ['q1', 3, 'KART', 'ŞansTopu · 6 kolon', -900], ['q2', 5, 'KART', 'AtYarışı · altılı', -1200], ['x1', 7, 'KART', 'Pilav üstü tavuk (tek tarım harcaması)', -260],
        ['q3', 8, 'KART', 'ŞansTopu · 6 kolon', -900], ['a1', 13, 'HAVALE', 'Amcam · “arsa işi için, güven bana”', -3000], ['q4', 15, 'KART', 'AtYarışı · altılı', -1500],
        ['x2', 19, 'KART', 'Çizme (temiz)', -650], ['b1', 22, 'KART', 'Aylık borç ödemesi · televizyon', -2100]
      ]),
      notes: [note('n1', 'Tapu sorgusu: 404 ada, 7 parsel. Cinsi: boş belediye kavşağı. Maliki: belediye. Tavuk: yok.', 'warn', 'FLAG_FAKE_LAND'), note('n2', 'Kartvizitinde horoz resmi var. Horoz stok fotoğraf.')],
      evidence: [batik('Çiftlik arsası boş kavşak, tarım harcaması yerine bahis', ['note:n1', 'ledger:q1', 'ledger:q2', 'ledger:q3', 'ledger:q4'], 2, 'FLAG_FAKE_LAND')],
      flag: 'FLAG_FAKE_LAND', app: 'customer_crm', clue: 'Tapu sorgusunda parsel boş belediye kavşağı; tarım harcaması yok, düzenli bahis çıkışı var.',
      reward: 0, citationText: 'Var olmayan tavuk çiftliğine teminatsız kredi verildi.',
      talk: {
        ask: ['Çiftlik nerede, şu an ne aşamada?', 'Merkezî konumda, dört yola da cephe. Tavuk trafiğe alışsın diye özellikle seçtik. Gerisi formalite.', 'Arazinin “dört yola cephe” olduğunu söylüyor.'],
        probe: ['Tapu belediye kavşağı görünüyor, kaç tavuğunuz var?', 'Beş yüz... pardon beş bin! Yani şu an sıfır. Amcam arsayı belediyeden “halledicem” dedi. Kavşakta gezen, özgür tavuk işte!', 'Tavuk sayısı: 0. Arsa: belediye kavşağı.'],
        side: ['İhracat garantisini kim veriyor?', 'Amcam. Kendisi bir kere sınır kapısına kadar gitti, oradaki çayı çok beğendi. Bağlantı sağlam yani.', 'İhracat garantisi amcanın sözüne dayanıyor.'],
        mood: ['Gezen tavuk güzel fikir. Nereye geziyorlar?', 'Işık yeşilken karşıya. Kırmızıda bekliyorlar, eğitim veriyoruz. Sen anladın bu işi memur bey!', 10]
      }
    },
    {
      scenarioId: 'roi_7', fraud: true, name: 'Emirhan Vizyon', gender: 'e', look: { expr: 'supheli', outfit: 'takim', glasses: false, hat: null },
      amount: 85000, term: 12, declaredIncome: 12000, trueIncome: 12000, debt: 1500, score: 641, collateral: 0, flexibility: 0,
      cashflow: 'LOW', employer: 'Vizyon Global (tek kişilik)', purpose: 'E-ticaret ölçekleme',
      greeting: 'Küresel e-ticaret ve tedarik zinciri operasyonumu ölçekliyorum. 85.000 OBD. Ekibim şu an benim ama vizyon kalabalık.',
      ledger: rows([
        ['m1', 3, 'EFT', 'Maaş · Kuzen Tekstil (yarı zamanlı)', 12000], ['k1', 4, 'HAVALE', 'AlfaMentor_3GundeMilyoner_PDF · kapora', -5000], ['x1', 6, 'KART', 'Kiralık spor araba · 1 saat, fotoğraflı', -1800],
        ['x2', 9, 'KART', 'Kahve ve priz kullanımı', -420], ['s1', 12, 'POS', 'Mağaza satışı · 1 adet telefon halkası', 490], ['s2', 13, 'POS', 'İade · 1 adet telefon halkası', -490],
        ['k2', 17, 'HAVALE', 'AlfaMentor · “Sabah 5 Kulübü” modülü', -1500], ['b1', 21, 'KART', 'Aylık borç ödemesi · dizüstü', -1500], ['x3', 25, 'KART', 'Motivasyon posteri (İngilizce)', -680]
      ]),
      notes: [note('n1', 'Ek proforma: 45.000 OBD. Kesen: AlfaMentor_3GundeMilyoner_PDF. Açıklama kısmında yalnız roket çizimi var.', 'warn'), note('n2', 'Mesleğine “kurucu” yazdı. Neyin kurucusu olduğu kutuya sığmamış.')],
      evidence: [batik('Proforma tedarikçiye değil PDF kursuna kesilmiş', ['ledger:k1', 'ledger:k2', 'note:n1'], 2, 'FLAG_GURU_COURSE')],
      flag: 'FLAG_GURU_COURSE', app: 'ledger_audit', clue: 'Proforma tedarikçiye değil “AlfaMentor_3GundeMilyoner_PDF” hesabına 45.000 OBD olarak kesilmiş.',
      reward: 0, citationText: 'Dropshipping kursu hayaline batık kredi açıldı.',
      talk: {
        ask: ['Tam olarak ne satıyorsunuz, kime?', 'Ürün önemli değil, süreç önemli. Dünya pazarına açığım, şimdilik bir satışım var. O da iade etti ama yorumu olumluydu.', 'Ürünü tarif edemiyor; tek satışı iade edilmiş.'],
        probe: ['Bu para tedarikçiye değil bir PDF kursuna gidiyor?', 'Vizyonsuzsun abi! Kursu alıp 3 günde milyoner olucam. Stok yok, Dubai’den yöneteceğim. İngilizce mi? Çeviri ne güne duruyor!', 'Paranın 45.000 OBD’si bir PDF kursuna gidiyor. Stok yok.'],
        side: ['Kurs işe yaramazsa krediyi nasıl ödeyeceksiniz?', 'Modül 4’te anlatıyormuş. Henüz Modül 1’deyim, orada “şüphe etme” diyor. Etmiyorum abi.', 'Ödeme planı kursun henüz açılmamış 4. modülünde.'],
        mood: ['Bu vizyonu çerçeveletmek lazım.', 'Çerçeve yaptırdım zaten abi, ofise asacağım. Ofis de Modül 6’da geliyor.', 10]
      }
    },
    {
      scenarioId: 'roi_8', fraud: true, name: 'Şinasi Demlik', gender: 'e', look: { expr: 'mutlu', outfit: 'takim', facial: 'biyik', hat: null },
      amount: 400000, term: 24, declaredIncome: 21000, trueIncome: 21000, debt: 2800, score: 662, collateral: 0, flexibility: 0.05,
      cashflow: 'LOW', employer: 'DemlikAI Teknoloji (yeni)', purpose: 'Yapay zekâ çay franchise’ı',
      greeting: 'Yapay zekâ destekli yeni nesil sıcak içecek franchise’ı kuruyorum. 400.000 OBD. Demini sunucu alacak evladım.',
      ledger: rows([
        ['m1', 3, 'EFT', 'Emekli aylığı (asgarinin yarısı)', 21000], ['k1', 1, 'HAVALE', 'Şirket sermayesi · DemlikAI (tamamı)', -100], ['x1', 5, 'KART', 'İkinci el tablet (çatlak)', -1400],
        ['x2', 7, 'KART', 'Koli bandı, 6 rulo', -540], ['x3', 10, 'KART', 'Çay, 5 kilo', -1100], ['r1', 12, 'HAVALE', 'Başvuru dosya masrafı · başka banka (iade yok)', -900],
        ['b1', 18, 'KART', 'Aylık borç ödemesi · semaver', -2800], ['x4', 24, 'FAST', 'Kahvehane hesabı (kurul toplantısı)', -450]
      ]),
      notes: [note('n1', 'Ticaret sicili: DemlikAI Teknoloji, kuruluş tarihi DÜN, sermaye 100 OBD. Faaliyet konusu: “gelecek”.', 'warn', 'FLAG_SHELL_COMPANY'), note('n2', 'Veznedeki çayı “eski nesil” diye geri çevirdi, sonra içti.')],
      checks: [{ daysAgo: 3, text: 'Kredi başvurusu reddi · A bankası', bad: true }, { daysAgo: 6, text: 'Kredi başvurusu reddi · B bankası', bad: true }, { daysAgo: 9, text: 'Kredi başvurusu reddi · C bankası (gülerek)', bad: true }],
      evidence: [batik('Dün kurulmuş 100 OBD’lik şirket, 10 günde 3 banka reddi', ['note:n1', 'ledger:k1', 'check:0', 'check:1', 'check:2'], 2, 'FLAG_SHELL_COMPANY')],
      flag: 'FLAG_SHELL_COMPANY', app: 'customer_crm', clue: 'Şirket dün kurulmuş, sermaye 100 OBD, son 10 günde 3 ayrı bankadan kredi reddi var.',
      reward: 0, citationText: 'Çay kazanına bantlanmış tablete yapay zekâ kredisi açıldı.',
      talk: {
        ask: ['Yapay zekâ çayın neresinde devreye giriyor?', 'Tam ortasında evladım. Kazan düşünüyor, bardak hissediyor, müşteri ödüyor. Üçüncüsü çalışıyor, ilk ikisi yolda.', 'Teknolojinin çalışan tek kısmı ödeme adımı.'],
        probe: ['Şirketiniz dün 100 OBD sermayeyle kurulmuş, yapay zekâ nerede?', 'Kazana eski tableti bantlayacağım! QR okutup “tavşan kanı” diyecek, kazan bip diyecek. Silikon Vadisi arıyor diyorum!', 'Yapay zekâ: kazana bantlanmış eski tablet.'],
        side: ['Diğer üç banka neden reddetmiş?', 'Vizyon meselesi. Birincisi çay içmiyormuş, ikincisi kahveciymiş, üçüncüsü çok güldü, duygulandı sandım.', 'Üç banka reddini vizyon eksikliğine bağlıyor.'],
        mood: ['Tebrikler, çok yaratıcı.', 'Hah! Nihayet aydın bir memur! İlk şubemizin adını sana danışacağım: Demlik 2.0 mı, Dem Atölyesi mi?', 10]
      }
    }
  ];

  // ROI diyaloğu karar vermez; istihbarat toplar ve gişeye bırakır.
  roi.forEach((r) => {
    const t = r.talk, reveal = (x) => ({ explanation: x[2] });
    const done = (n) => ch('ch_done_' + n, 'DECISION', 'Teşekkürler, sorum bu kadar. Dosyanıza bakıyorum.', 'Soruları Bitir', 'END_STAY');
    const ask = () => ch('ch_ask', 'PROBE', t.ask[0], 'Sorgula', 'node_ask', { patience: 5, reveals: { ...reveal(t.ask), ...(t.ask[3] ? { collateral: t.ask[3] } : {}) } });
    const probe = () => ch('ch_probe', 'PROBE', t.probe[0], 'ObrukOS İpucu', 'node_probe',
      { patience: r.fraud ? -5 : 10, reveals: { roi: r.fraud ? 'BATIK' : 'SAGLAM', ...reveal(t.probe) }, ...(r.fraud ? { sfx: 'sfx_tension' } : {}) }, os(r.flag));
    const side = () => ch('ch_side', 'PROBE', t.side[0], 'Sorgula', 'node_side', { patience: -5, reveals: { ...reveal(t.side), collateral: r.collateral } });
    const mood = () => ch('ch_mood', 'SPECIAL', t.mood[0], t.mood[2] > 0 ? 'Sabır +' + t.mood[2] : 'Kırıcı!', 'node_mood', { patience: t.mood[2] });
    const m = r.fraud ? 'IMPATIENT' : 'CALM';
    scenarios[r.scenarioId] = {
      scenarioId: r.scenarioId, characterId: r.scenarioId, faction: null,
      initialPatience: 75, passivePatienceDrainMultiplier: 1, idleGrace: 12, upsellEligibility: r.scenarioId === 'roi_3' ? 'MEDIUM' : 'LOW',
      discoverables: [{ flagId: r.flag, app: r.app, text: r.clue }], startNodeId: 'node_intro',
      nodes: graph(r.name, [
        ['node_intro', 'CALM', r.greeting, [ask(), probe(), mood(), done('intro')]],
        ['node_ask', 'CALM', t.ask[1], [probe(), side(), done('ask')]],
        ['node_probe', m, t.probe[1], [side(), done('probe')]],
        ['node_side', 'CALM', t.side[1], [probe(), done('side')]],
        ['node_mood', t.mood[2] > 0 ? 'CALM' : 'IMPATIENT', t.mood[1], [ask(), probe(), done('mood')]]
      ])
    };
  });

  // ---------------------------------------------------------------- prosedürel havuz
  const templates = {
    // DD §3.9: yatırılan paranın bir kısmı sahte
    partialHonest: ['Eyvah, pazarda vermişler demek! Tamam kardeşim, {gercek} OBD’yi yatır bari, sahteyi de yak gitsin.', 'Nasıl sahte ya? Ben onlara gözüm gibi baktım! Peki, {gercek} OBD’yi yatırın, gerisini görmemiş olayım.', 'Demek üstü fazla veren esnaf buymuş. Tamam, {gercek} OBD yatsın. Sahte olanla da vedalaşayım.'],
    partialQuit: ['Yok ya, eksik yatıracaksan vazgeçtim, temiz paralarımı geri ver!', '{toplam} getirdim, {gercek} yatacakmış. Bu hesabı evde de yapardım. İptal, temizleri geri alayım!'],
    partialFraud: ['Ne sahtesi kardeşim, matbaadan yeni çıktı... pardon, esnaftan aldım! İstersen 2.000’ini sana bırakayım?', 'Sahte mi? İmkânsız, daha mürekkebi kurumadı... yani, tertemiz para! Al şu 2.000’i, ikimiz de görmemiş olalım.'],
    purposeAsk: ['Bu parayı tam olarak ne için kullanacaksınız?', 'Fişteki amacı bir de sizden duyayım?'],
    purposeAnswer: [
      '{amac}, fişte yazdığı gibi. Fişe yalan yazmam, yer dar.', '{amac} için. Eşe dosta sordum, hepsi “bankaya git” dedi.', '{amac} diyelim. Kalan olursa haber veririm, kalmaz.',
      '{amac}. Lüks değil, gecikmiş ihtiyaç. Faizi lüks.', '{amac} işte. Ertelendikçe pahalandı, ben de geldim.'
    ],
    purposeGood: [
      '{amac}. Defterim burada: siparişler hazır, eksik olan bir tek makine.', '{amac} için. Hesabını yaptım, kendini aylar içinde ödüyor. Ben de o arada çay içiyorum.', '{amac}. Müşteri kapıda bekliyor, ben sizde bekliyorum. Hangisi daha kısa sürer?'
    ],
    purposeBad: [
      '{amac}! Riski yok, çünkü riskini hesaplayan da yok. Vizyon bu.', '{amac} dedim ya. Rakamları sormayın, onlar heyecanı öldürüyor.', '{amac}. Garantisi var: bana bunu anlatan çocuk yemin etti.'
    ],
    incomeAsk: ['Geliriniz bu takside yetecek mi, planınız ne?', 'Taksiti hangi gelirle çevireceksiniz?'],
    incomeAnswer: [
      'Aylık {taksit} OBD, değil mi? Maaş belgede yazıyor. Kalanıyla da nefes alırız, o da masraflı.',
      'Hesapladım: taksit {taksit} OBD. Kahveyi keseriz, çayı seyreltiriz, tatili haritadan bakarız.',
      '{taksit} OBD taksit ayın üçünde çıkar, ben de dördünden sonra dikkatli yaşarım.',
      'Eşimle konuştuk, {taksit} OBD’yi ayırırız dedi. Neyden ayıracağımızı söylemedi.'
    ],
    confront: ['Elimde kanıt var: {kanit}. Ne diyorsunuz?'],
    confrontReply: [
      '“{kanit}” mı? Demek o ekran gerçekten çalışıyormuş. Ben süs sanıyordum.',
      '“{kanit}”... Bakın, bunu bana komşum anlattı, “bakmıyorlar” dedi.',
      'Tamam, “{kanit}” doğru. Ama sorana kadar yalan sayılmaz, değil mi?'
    ],
    counterOffer: ['İstediğiniz {istenen} OBD çıkmıyor ama {onerilen} OBD / {vade} ay olarak hemen onaylayabilirim.'],
    counterAccept: [
      'Hiç yoktan iyidir memur bey, en azından işim görülür. İmzayı nereye atayım?',
      'Taksit {taksit} OBD oluyorsa beni hiç yormaz, tamam anlaştık!',
      'Başka şube kapıdan kovmuştu, sağ olun, kabul ediyorum.',
      '{onerilen} OBD, {vade} ay... Olur. Zaten {istenen} OBD’yi alsam evdekiler duyardı.'
    ],
    counterHaggleAmount: [
      '{onerilen} OBD biraz az kaldı... Şunu {pazarlikTutar} OBD yapın, hemen el sıkışalım?',
      'Pazarda büyüdüm ben. {pazarlikTutar} OBD deyin, poşet de istemem.'
    ],
    counterHaggleTerm: [
      'Vade çok uzun olmuş, faize çalışmayayım. {pazarlikVade} ay yaparsanız tamam.',
      '{vade} ay mı? O zamana şube kalmaz. {pazarlikVade} ay olsun, bitirelim.'
    ],
    counterReject: [
      '{onerilen} OBD ile ben sakız mı alacağım?! Bu teklifi geri çekin.',
      'Yarım saat bekledim, sadaka verir gibi limit çıkardınız! İstemem öyle!',
      '{istenen} OBD dedim, {onerilen} OBD duydunuz. Ya kulağınız ağır ya vicdanınız hafif.'
    ],
    upsellOffer: ['Skorunuz çok güçlü; limiti {onerilen} OBD yapalım mı?', 'Yanına {urun} ekleyelim, tek imzada güvenceye alın.'],
    upsellAccept: [
      'Hazır gelmişken yükseltelim tabii, bir daha şubeye uğramam. Mantıklı!',
      '{urun} zaten aklımdaydı, iyi hatırlattınız. Ekleyin gitsin!',
      'Vay be, ilk defa banka bana para teklif ediyor. Tamam, ekle!'
    ],
    upsellReject: [
      'Kardeşim ben taksidi zor ödüyorum, sen bana {urun} mu kitlemeye çalışıyorsun?!',
      'Bankacı mısın yoksa pazarlamacı mı? İstemiyorum, başka bir şey de sorma!',
      'Bakın şubenin orta yerinde bağıracağım şimdi, sadece işimi görün!'
    ],
    policyAccept: ['Poliçe mi? Olsun, çekmecede durur. Çekmece de sigortalı mı?', 'Yaz gitsin. Başıma gelmezse sana kızarım, gelirse şirkete.', 'Tamam, ekle. Küçük yazıları sen oku, bana hüznünü anlat.'],
    policyReject: ['Sigorta mı? Benim tek teminatım kötü bir hafızam.', 'Yok, almayayım. Başıma gelecek varsa gelsin, sıra numarası alsın.', 'İstemem. Korkutup satmak pazarcının işiydi, siz ne ara öğrendiniz?'],
    tea: ['Bir çay ikram edeyim, soluklanın.'],
    teaReply: [
      'Çay mı? Bankadan ilk kez karşılıksız bir şey alıyorum. Karşılıksız, değil mi?',
      'Sağ olun. Demi geçmiş ama niyeti taze.',
      'Oh, iyi geldi. Şekeri cebime attım, enflasyona karşı.',
      'Bardağı geri vereceğim, kefil göstermeme gerek var mı?'
    ],
    stall: ['Sistem dönüyor, bir saniye…', 'Yazıcı ısınıyor, notunuzu da taratmam gerekiyor.'],
    stallReply: [
      'Peki, beklerim. Soygun da olsa sıraya saygım var.',
      'Acele etmeyin, ben de biraz gerginim. İlk seferim.',
      'Tamam ama çok uzamasın, dışarıda çift park ettim.'
    ],
    walkout: [
      'Yeter! Verin kimliğimi, karşı bankaya gidiyorum. Orada en azından sandalye var!',
      'Hem beklettiniz hem sorguya çektiniz. Evrakımı alıyorum, kalemi de!',
      'Ben gidiyorum. Sıra numaramı da saklıyorum, mahkemede lazım olur!'
    ],
    impatient: ['Bir sorun mu var? Öğle aram bitti, akşam aram başlıyor.', 'Pardon, uyudunuz mu yoksa sistem mi uyudu?', 'Otoparka saatlik ödüyorum, bilginiz olsun.'],
    tense: ['Bakın, sabrımın son taksitindeyim!', 'Son kez soruyorum: işlemim olacak mı, olmayacak mı?', 'Herkesin içinde konuşturmayın beni. Sesim gür, haklılığım daha gür!'],
    bribeTake: ['Zarfı cebe indir.'],
    bribePush: ['Zarfı geri it, işleme dön.']
  };

  FVD.Dialogues = { scenarios, roi, templates };
})();
