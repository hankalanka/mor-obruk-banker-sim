/* MOR OBRUK BANKASI — sabah gazetesi: 8 dinamik + 7 genel manşet (OBRUK_OS_V3_ENDGAME_SPEC §4.1). DOM yok; main.js çizer. */
(function () {
  'use strict';
  const FVD = (globalThis.FVD = globalThis.FVD || {});
  // Önem sırasıyla: aynı gün birkaçı olduysa ilki manşet, sonrakiler yan haber olur.
  const DYNAMIC = [
    { id: 'EVENT_BOUGHT_DETACHED_HOUSE', title: 'BİR GİŞE MEMURU BAHÇELİ MÜSTAKİL EV ALDI: EKONOMİSTLER ŞOKTA!', text: 'Müfettişler araştırırken komşular mangal sırasına girdi.' },
    { id: 'EVENT_CRYPTO_CRASH', title: 'OBRUKCOIN 100X BUHAR OLDU: BATIK YATIRIMCILAR ŞUBE ÖNÜNDE!', text: '“Yeşil mum beklerken kırmızı damga gördük” diyen kalabalık çay ocağını bastı.' },
    { id: 'EVENT_CAGLAR_DELAY', title: 'DEV FİLM 2 YIL ERTELENDİ: SİNEMA SEYİRCİSİ ŞUBE #404’E KÜSTÜ!', text: 'Ünlü yönetmen kredisi reddedilince “Gülümseyerek çok kırıldım” açıklaması yaptı.' },
    { id: 'EVENT_GLASS_CRACK', title: 'ŞUBE #404’TE CAM DEPREMİ: “QR KOD DEĞİL, YUMRUK OKUTULDU!”', text: 'Mor Obruk yönetimi tamir faturasını yine gişe memurunun maaşından kesti.' },
    { id: 'EVENT_SLIPPER_SLAP', title: 'GİŞEDE UÇAN EVRAKLAR: TERLİK DARBESİ BÜROKRASİYİ DAĞITTI!', text: 'Görgü tanıkları: “İki şaplakta üç haftalık evrak tavana yapıştı.”' },
    { id: 'EVENT_ROBBER_CAUGHT', title: 'AMATÖR SOYGUNCU GİŞEDE AVLANDI: “SİLAHIM VAR (GALİBA)” TUTMADI!', text: 'Soğukkanlı memurun güvenlik alarmı mahallede alkışla karşılandı.' },
    { id: 'EVENT_HIGH_INVESTMENT_PROFIT', title: 'ŞUBE #404’TEN DAHİYANE KREDİ HAMLESİ: BANKA KASASI TAŞTI!', text: 'Yönetim memura teşekkür belgesi ve 1 adet ücretsiz sıra fişi takdim etti.' },
    { id: 'EVENT_PERFECT_DAY', title: 'SIFIR İHTARLA EFSANE MESAİ: MÜFETTİŞLER ŞAŞKINLIKTAN BAYILDI!', text: 'Genel müdürlük “Hatasız memur şüphe uyandırır” gerekçesiyle yeni genelge hazırlıyor.' }
  ];
  const GENERAL = [
    { id: 'GENEL_1', title: 'MERKEZ DUYURDU: 200 OBD ARTIK RESMEN “BOZUK PARA” STATÜSÜNDE!', text: 'Dolmuş şoförleri para üstü olarak yarım sakız iade ediyor.' },
    { id: 'GENEL_2', title: 'MOR OBRUK’TAN YENİ VERGİ: “ŞUBE İÇİNDE DERİN NEFES ALMA PAYI”!', text: 'Nefesini tutarak işlem yapana %2 komisyon indirimi var.' },
    { id: 'GENEL_3', title: 'KRAVAT KİRALAMA TEZGAHI BANKA KAPISINDA REKOR KIRDI!', text: 'Saatlik kravat kirası 200 OBD; düğüm atma hizmeti ekstra 50 OBD.' },
    { id: 'GENEL_4', title: 'ENFLASYON HIZINA YETİŞEMEYEN KUR TABELASI YANDI!', text: 'İtfaiye: “Rakamlar o kadar hızlı döndü ki LED ekran eridi.”' },
    { id: 'GENEL_5', title: 'GÜLÜMSEME GENELGESİ SONRASI YANAK KRAMPI VAKALARI PATLADI!', text: 'Eczanelerde “Gişe Öncesi Zoraki Tebessüm Kremi” tükendi.' },
    { id: 'GENEL_6', title: '200 OBD’LİK TUĞLA TAŞIMAK İÇİN EL ARABASI SATIŞLARI %400 ARTTI!', text: 'Cüzdan değil sırt çantasıyla ekmek almaya gidiyoruz.' },
    { id: 'GENEL_7', title: 'MÜDÜR DOĞUM GÜNÜ FONU BU YIL ÜÇÜNCÜ KEZ TOPLANDI!', text: '“Müdür yılda kaç kez doğuyor?” sorusu ihtarla yanıtlandı.' }
  ];
  /* events: dünün olayları; told: son basılan genel manşetler (yerinde güncellenir, 7'si bitmeden tekrar yok) */
  function compose(events, told, rng) {
    const news = DYNAMIC.filter((h) => events.includes(h.id));
    while (news.length < 3) {
      let left = GENERAL.filter((h) => !told.includes(h.id));
      if (!left.length) { told.splice(0, told.length - 2); left = GENERAL.filter((h) => !told.includes(h.id)); }
      const h = left[Math.floor(rng() * left.length)];
      told.push(h.id);
      news.push(h);
    }
    return { lead: news[0].id, side: news.slice(1, 3).map((h) => h.id) };
  }
  const byId = (id) => DYNAMIC.concat(GENERAL).find((h) => h.id === id);
  FVD.Newspaper = { DYNAMIC, GENERAL, compose, byId, SECONDS: 3.5 };
})();
