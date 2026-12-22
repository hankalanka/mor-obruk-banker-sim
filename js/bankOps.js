/* MOR OBRUK BANKASI — sigorta poliçeleri, vergi/fatura ve kiralık kasa verisi ile kuralları (OBRUK_OS_V2_APPS §3). DOM yok. */
(function () {
  'use strict';
  const FVD = (globalThis.FVD = globalThis.FVD || {});
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  // ---------------------------------------------------------------- sigorta (§3.1)
  const POLICIES = [
    { id: 'INS_FENCE', name: 'Müstakil Ev Çit Sigortası', premium: 180, resistance: 0.12, profit: 180, desc: 'Çit yıkılırsa öder. Çit yoksa hayalini öder. Ev ve konut derdi olana sunun.' },
    { id: 'INS_SINKHOLE', name: 'Obruk Çökme Kaskosu', premium: 220, resistance: 0.18, profit: 350, desc: 'Araç ya da ev obruğa inerse asansör masrafını karşılar. Muhafazakâr müşteri ile ev ve araç kredisi alan sever.' },
    { id: 'INS_CRYPTO', name: 'Kripto Teselli Poliçesi', premium: 260, resistance: 0.15, profit: 260, desc: 'Coin çökerse müşteriye mendil, size huzur. Şube basma ihtarını önler, tazminatı %60 düşürür. Portföyde en az %20 OBC ister.' },
    { id: 'INS_RESTO', name: 'Restoran & Kart Koruma', premium: 150, resistance: 0.1, profit: 150, desc: 'Hesap gelince bayılanlara. Ekstresinde sık yemek ya da yüklü nakit çekimi olana sunun.' }
  ];
  const policy = (id) => POLICIES.find((p) => p.id === id) || null;
  const HOME = /\bev\b|evin|konut|müstakil|çatı|mutfak|kira|tadilat|tapu|kentsel|mantolama|kombi|veranda|depozito|elektrik tesisat/i;
  const VEHICLE = /araç|araba|motor|şahin|lastik|traktör|kasko|şanzıman|kurye/i;
  const FOOD = /restoran|lokanta|kafe|kahve|yemek|döner|pide|kebap|çorba|börek|büfe/i;
  /* c: müşteri; crypto: portföydeki OBC payı (0..1); profile: müşterinin risk profili */
  function policyFit(id, c, o) {
    const slip = c.slip || {}, purpose = slip.purpose || '', rows = (c.file && c.file.ledger) || [];
    if (id === 'INS_FENCE') return c.special === 'burak' || HOME.test(purpose) ? { bonus: 0.45, why: c.special === 'burak' ? 'Müstakil ev lafı açılınca gözleri parlıyor' : 'Ev derdi var' } : { bonus: 0, why: null };
    if (id === 'INS_SINKHOLE') return o.profile === 'MUHAFAZAKAR' || (slip.type === 'kredi' && (HOME.test(purpose) || VEHICLE.test(purpose))) ? { bonus: 0.3, why: 'Temkinli ya da ev/araç kredisi alıyor' } : { bonus: 0, why: null };
    if (id === 'INS_CRYPTO') return (o.crypto || 0) >= 0.2 ? { bonus: 0.25, why: 'Portföyünde ObrukCoin var' } : { bonus: 0, why: null, blocked: 'Önce portföyde en az %20 ObrukCoin olmalı.' };
    const meals = rows.filter((r) => r.amount < 0 && FOOD.test(r.desc)).length;
    return meals >= 2 || (slip.type === 'cekme' && slip.amount >= 50000) ? { bonus: 0.3, why: meals >= 2 ? 'Ekstresinde ' + meals + ' yemek harcaması' : 'Yüklü nakit çekiyor' } : { bonus: 0, why: null };
  }
  function policyChance(id, fit, patience) {
    const mood = patience >= 75 ? 0.08 : patience >= 40 ? -0.08 : -0.35;
    return clamp(0.5 - policy(id).resistance + fit.bonus + mood, 0.03, 0.95);
  }

  // ---------------------------------------------------------------- vergi ve fatura (§3.2)
  const lateFee = (base, days, inflation) => Math.round(base * (1 + Math.max(0, days) * 0.04 * inflation));

  // ---------------------------------------------------------------- kiralık kasa (§3.3)
  const ROWS = ['A', 'B', 'C', 'D'];
  const ITEMS = ['Tapu fotokopisi', 'Dededen kalma saat', 'Gizli börek tarifi', 'Beş paket lüks çay', 'Porselen kedi biblosu', 'Eski futbol kartları', 'Bir kavanoz tarhana', 'Nişan yüzüğü', 'Mektup destesi', 'İki altın bilezik', 'Üç adet 5 OBD (nadir)', 'Kuru fasulye (1 kg)', 'Diploma', 'Koleksiyon gazoz kapağı', 'Yedek araba anahtarı', 'Antika ütü'];
  const BANNED = ['Canlı kaplumbağa', 'Kaçak kolonya matbaası', 'Sahte 200 OBD kalıbı', 'Müdürün kayıp dosyası', 'Maytap sandığı', 'Isırılmış altın külçe (çikolata değil)', 'İzinsiz oksijen tüpü', 'Emekli müfettişin çalıntı mührü'];
  const TENANTS = ['Hafriyat Kooperatifi', 'Müdürün Teyzesi', 'Eski Memur (Gişe 404)', 'Papağan Sevenler Derneği', 'Noter Yedek Mührü', 'Turşucular Odası', 'Kayıp Eşya Bürosu', 'Sıra Fişi Arşivi', 'Kimsenin Hatırlamadığı Biri'];
  const STATUS = { aktif: 'AKTİF', borclu: 'KİRA BORÇLU', bloke: 'MÜFETTİŞ MÜHÜRLÜ', bos: 'BOŞ' };

  function createSafe(rng) {
    const int = (a, b) => a + Math.floor(rng() * (b - a + 1));
    const key = () => 'KEY-' + int(1000, 9999);
    const names = TENANTS.slice().sort(() => rng() - 0.5);
    const boxes = [];
    ROWS.forEach((r) => {
      for (let k = 1; k <= 4; k++) {
        const roll = rng(), status = !names.length || roll < 0.35 ? 'bos' : roll < 0.75 ? 'aktif' : roll < 0.92 ? 'borclu' : 'bloke';
        boxes.push({ no: r + k, status, owner: status === 'bos' ? null : names.pop(), castId: null, key: status === 'bos' ? null : key(), rentDebt: status === 'borclu' ? int(4, 24) * 500 : 0 });
      }
    });
    /* Ziyaretçinin kasası: varsa eskisi, yoksa boş bir göz onun olur. fault: ANAHTAR | KASA_BORC | MUHUR | YASAK | null */
    function visit(castId, owner, fault) {
      let box = boxes.find((b) => b.castId === castId) || boxes.find((b) => b.status === 'bos');
      if (!box) { box = boxes.find((b) => !b.castId) || boxes[int(0, 15)]; }
      Object.assign(box, { castId, owner, key: box.castId === castId && box.key ? box.key : key(), status: fault === 'KASA_BORC' ? 'borclu' : fault === 'MUHUR' ? 'bloke' : 'aktif', rentDebt: fault === 'KASA_BORC' ? int(6, 28) * 500 : 0 });
      const pool = ITEMS.slice().sort(() => rng() - 0.5), declared = pool.slice(0, int(2, 3));
      let cardKey = box.key;
      while (fault === 'ANAHTAR' && cardKey === box.key) {            // tek rakam farkı: gözle ayırt edilir
        const at = 4 + int(0, 3);
        cardKey = box.key.slice(0, at) + int(0, 9) + box.key.slice(at + 1);
      }
      const extra = fault === 'YASAK' ? BANNED[int(0, BANNED.length - 1)] : null;
      return { no: box.no, key: box.key, cardKey, rentDebt: box.rentDebt, status: box.status, declared, contents: declared.concat(extra || []).sort(() => rng() - 0.5), extra, scanned: false };
    }
    return { boxes, visit };
  }

  FVD.BankOps = { POLICIES, policy, policyFit, policyChance, lateFee, createSafe, STATUS, ROWS };
})();
