/* MOR OBRUK BANKASI — emlak merdiveni ve ofis lüksleri (OBRUK_OS_V3_ENDGAME_SPEC §2.2, §2.3). Saf veri, DOM yok. */
(function () {
  'use strict';
  const FVD = (globalThis.FVD = globalThis.FVD || {});
  // Sıra atlanmaz. upkeep: günlük bakım (enflasyonla çarpılır); 0. kademede günün kirası geçerlidir.
  const TIERS = [
    { id: 'bodrum', name: 'Bodrum Kira', price: 0, upkeep: null, bonus: 'Baz başlangıç. Pencereden ayakkabı modasını takip edersiniz.', text: 'Rutubet demirbaşa dahildir, sökülemez.' },
    { id: 'studyo', name: '1+1 Stüdyo Daire', price: 150000, upkeep: 2000, bonus: 'Kira biter. 12:30’a kadar saat %8 yavaş akar.', text: 'Mutfak, salon ve yatak odası aynı yerde: toplantı yapmaları kolay.' },
    { id: 'site', name: '3+1 Güvenlikli Site', price: 450000, upkeep: 3500, bonus: 'Her müşteri 10 fazla sabırla gelir. Her sabah Yönetim +10.', text: 'Güvenlik sizi de içeri almaz, ama saygıyla almaz.' },
    { id: 'mustakil', name: 'Bahçeli Müstakil Ev', price: 1200000, upkeep: 6000, bonus: 'Upsell kabul şansı kalıcı +%15. Birinin bunu duyması an meselesi.', text: 'Bahçe, hamak, mangal. Çit alınmadı, danışman aranıyor.' },
    { id: 'villa', name: 'Boğaz Villası', price: 3500000, upkeep: 12000, bonus: 'Absürt kesintiler %50 düşer. İki günde bir +1 Yükseltme Puanı (Şube Ağacı).', text: 'Boğaz manzaralı. Boğaz da size manzaralı, o ayrı ücret.' },
    { id: 'ada', name: 'Özel Obruk Adası', price: 10000000, upkeep: 25000, bonus: 'Absürt kesinti sıfır. Şube kârı +%25, kazanılan itibar iki kat, Ada rozeti.', text: 'Dört yanı su, ortası obruk. Vapur saatleri size göre ayarlanır.' }
  ];
  const LUXURIES = [
    { id: 'altinDamga', name: 'Altın Damga', price: 85000, bonus: 'Onaylanan doğru işlemlerin primi +%15.', text: 'Reddederken de altın. Müşteri en azından ışığa bakar.' },
    { id: 'deriKoltuk', name: 'Deri Yönetici Koltuğu', price: 120000, bonus: 'Gişe ile kasa odası arasında iki kat hızlı dönersiniz. Çay Molası etkisi gün sonuna kadar sürer.', text: 'Müdürünkinden iki santim yüksek. Ölçtürmeyin.' },
    { id: 'neon', name: 'Mor Neon “ŞUBE #404” Tabelası', price: 190000, bonus: 'Yatırım talimatıyla gelen müşteri oranı +%20.', text: 'Gece de yanar. Elektriği Umut Vergisi’nden düşülür.' },
    { id: 'kahveMakinesi', name: 'Özel İtalyan Kahve Makinesi', price: 240000, bonus: 'Saat %10 daha yavaş akar. Günde bir kez [Ekstra Yudum] müşterinin sabrını yeniler.', text: 'İtalyanca bozulur, Türkçe tamir edilir.' }
  ];
  FVD.LifeMarket = { TIERS, LUXURIES };
})();
