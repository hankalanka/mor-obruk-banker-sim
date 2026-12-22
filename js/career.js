/* MOR OBRUK BANKASI — kariyer istatistikleri ve kalıcı rozetler (OBRUK_OS_V2_APPS §3.4). DOM yok; saklama işini store yapar. */
(function () {
  'use strict';
  const FVD = (globalThis.FVD = globalThis.FVD || {});

  // sayaç: [istatistik alanı, hedef] — ilerleme çubuğu buradan çizilir
  const BADGES = [
    { id: 'ILK_DAMGA', name: 'İlk Damga', desc: 'İlk doğru işlemini bitir.', of: ['correct', 1] },
    { id: 'SERI_MEMUR', name: 'Seri Memur', desc: 'Toplam 100 doğru işlem yap.', of: ['correct', 100] },
    { id: 'TEMIZ_SICIL', name: 'Temiz Sicil', desc: 'Bir günü tek hata yapmadan kapat.', of: ['cleanDays', 1] },
    { id: 'DENEME_BITTI', name: 'Deneme Süresi Bitti', desc: '4. günü gör.', of: ['bestDay', 4] },
    { id: 'DEMIRBAS', name: 'Demirbaş', desc: '10. günü gör. Envantere kaydedildin.', of: ['bestDay', 10] },
    { id: 'MUZ_AVCISI', name: 'Muz Avcısı', desc: '3 soyguncu yakala.', of: ['robbers', 3] },
    { id: 'MOR_ISIK', name: 'Mor Işık', desc: '10 sahteciliği ortaya çıkar.', of: ['fakes', 10] },
    { id: 'BORSA_KURDU', name: 'Mor-Borsa Kurdu', desc: '5 yatırımcıyı kârla geri getir.', of: ['profits', 5] },
    { id: 'OBRUKTAN_DONEN', name: 'Obruktan Dönen', desc: 'Bir portföyü tek vadede en az %50 büyüt.', of: ['moonshots', 1] },
    { id: 'CIT_USTASI', name: 'Çit Ustası', desc: '10 sigorta poliçesi sat.', of: ['policies', 10] },
    { id: 'ROENTGEN', name: 'Röntgenci (Kasa)', desc: 'X-Ray ile 3 yasaklı eşya yakala.', of: ['xrays', 3] },
    { id: 'KASA_DOLU', name: 'Hiperzengin', desc: 'Kişisel kasanda 250.000 OBD gör.', of: ['bestCash', 250000] },
    { id: 'ADA', name: 'Ada Sahibi', desc: 'Özel Obruk Adası’nı satın al. Obruk dahil.', of: ['islands', 1] },
    { id: 'PATRON', name: 'Şubenin Sahibi', desc: 'Şube #404’ün tamamını satın al. Kendini kovamazsın.', of: ['owned', 1] },
    { id: 'BOSS_AVCISI', name: 'Boss Avcısı', desc: '3 boss gününü kazan.', of: ['bosses', 3] }
  ];
  const BLANK = { bestDay: 1, bestCash: 0, served: 0, correct: 0, cleanDays: 0, robbers: 0, fakes: 0, managed: 0, profit: 0, profits: 0, storms: 0, moonshots: 0, commission: 0, policies: 0, xrays: 0, taxes: 0, points: 0, runs: 0, islands: 0, owned: 0, bosses: 0 };

  /* store: { load():object|null, save(object) } */
  function create(store, emit) {
    const saved = (store && store.load && store.load()) || {};
    const state = { stats: Object.assign({}, BLANK), badges: {} };
    Object.keys(BLANK).forEach((k) => { if (Number.isFinite((saved.stats || {})[k])) state.stats[k] = saved.stats[k]; });
    BADGES.forEach((b) => { if (saved.badges && saved.badges[b.id]) state.badges[b.id] = saved.badges[b.id]; });
    function check(day) {
      BADGES.filter((b) => !state.badges[b.id] && state.stats[b.of[0]] >= b.of[1]).forEach((b) => {
        state.badges[b.id] = { day };
        emit('badge', b);
      });
      if (store && store.save) store.save(state);
    }
    return {
      state,
      add(key, amount, day) { state.stats[key] += amount; check(day); },
      best(key, value, day) { if (value > state.stats[key]) { state.stats[key] = value; check(day); } }
    };
  }

  FVD.Career = { create, BADGES };
})();
