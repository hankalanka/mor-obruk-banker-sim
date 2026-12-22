/* MOR OBRUK BANKASI — şube yönetimi: yükseltme ağacı, hedefler, miras, kontratlar, yönetim kurulu, memur sınıfları, boss günleri, çay molası
   (OBRUK_OS_V3_ENDGAME_SPEC §1.2-1.4, §5). DOM yok. Durumun tamamı engine.state.hq içindedir, kayda kendiliğinden girer. */
(function () {
  'use strict';
  const FVD = (globalThis.FVD = globalThis.FVD || {});

  // ---------------------------------------------------------------- yükseltme ağacı
  const TREE_COST = [{ cash: 15000, yp: 1 }, { cash: 45000, yp: 2 }, { cash: 120000, yp: 3 }, { cash: 300000, yp: 5 }];
  const TREE = [
    { id: 'hazine', name: 'Hazine & Finans', nodes: ['Yatırım komisyonu +%15', 'Hisse temettüsü +%25', 'Şahsi portföyde komisyon %0', 'Hazine arbitrajı: gün sonu bakiyesine %3 gecelik getiri'] },
    { id: 'operasyon', name: 'Operasyon & Kasa', nodes: ['Kasa odasında zaman 0,50 hızla akar', 'Tek tıkla otomatik deste bantlama', 'Sıra yürüyüşü ve sayım %25 hızlı', 'Çift kuyruk: 17:00’den sonra 3 müşteri daha'] },
    { id: 'guvenlik', name: 'Güvenlik & Hukuk', nodes: ['Yakalanan her sahtecilik +150 OBD', 'Günün ilk hatalı ret gerekçesi affedilir', 'Denetim riski her sabah 10 düşer', 'Sahte faturada kırmızı uyarı rozeti'] },
    { id: 'satis', name: 'Müşteri & Satış', nodes: ['Müşteri sabrı +%20', 'Karşı teklif ve upsell kabulü +%12', 'Sigorta primi +%35', 'Yatırımcı tazminatında %35 hukuk indirimi'] },
    { id: 'kurul', name: 'Kurul & İtibar', nodes: ['Kazanılan fraksiyon puanı +%20', 'Şube hissesi %15 ucuz', 'Personel maaşları %20 az', 'Skandal hasarı yarıya iner'] }
  ];

  // ---------------------------------------------------------------- hedefler: [ölçü, hedef, metin, ilk gün]
  const GOAL_DAYS = 2;
  const GOALS = {
    kolay: { cash: [15000, 25000], yp: 1, list: [['correct', 5, '5 müşteriye hatasız işlem yap', 1], ['served', 9, '9 müşteriye hizmet ver', 1], ['counts', 3, '3 nakit işlemini tam sayımla bitir', 1], ['fakes', 1, '1 sahteciliği ortaya çıkar', 1]] },
    orta: { cash: [35000, 50000], yp: 2, list: [['managed', 100000, '100.000 OBD yatırım yönet', 2], ['policies', 2, '2 sigorta poliçesi sat', 3], ['offers', 2, '2 teklifini müşteriye kabul ettir', 2], ['correct', 11, '11 müşteriye hatasız işlem yap', 1], ['fx', 2, '2 döviz işlemini bitir', 3]] },
    zor: { cash: [70000, 90000], yp: 3, list: [['managed', 220000, '220.000 OBD yatırım yönet', 3], ['credit', 400000, '400.000 OBD kredi hacmi yap', 3], ['cleanDays', 1, 'Bir günü tek hata yapmadan kapat', 1], ['policies', 4, '4 sigorta poliçesi sat', 4], ['commission', 3000, '3.000 OBD yatırım komisyonu kazan', 4]] }
  };

  // ---------------------------------------------------------------- miras
  const LEGACY = [
    { id: 'sermaye', name: 'Başlangıç Sermayesi', desc: 'Yeni kariyer kademe başına 25.000 OBD fazla başlar.', max: 5, cost: 10 },
    { id: 'yp', name: 'Aile Yadigârı', desc: 'Yeni kariyer kademe başına 1 Yükseltme Puanı ile başlar.', max: 3, cost: 12 },
    { id: 'yastik', name: 'Enflasyon Yastığı', desc: 'Günlük giderler kademe başına %3 az.', max: 5, cost: 14 },
    { id: 'sigorta', name: 'İhtar Sigortası', desc: 'Her kariyerde bir ihtar kendiliğinden silinir.', max: 1, cost: 30 }
  ];
  const earnedLegacy = ({ day, managed, badges, equity }) => Math.floor(day * 2 + managed / 250000 + badges * 3 + equity / 10);

  // ---------------------------------------------------------------- kontratlar
  const CONTRACTS = [
    { id: 'CREDIT_VOLUME', name: 'Kredi Hacmi Taahhüdü', days: 2, target: 300000, reward: 80000, metric: 'credit', text: (n, d) => 'Bugün dahil ' + d + ' günde ' + n + ' kredi hacmi sağla.' },
    { id: 'LIQUIDITY_VAULT', name: 'Likidite Teminatı', days: 2, target: 180000, reward: 45000, metric: null, text: (n, d) => 'İmza günü dahil ' + d + '. günün akşamı kasanda en az ' + n + ' tut.' },
    { id: 'INVEST_RETURN', name: 'Getiri Garantisi', days: 3, target: 40000, reward: 110000, metric: 'profit', text: (n, d) => 'Bugün dahil ' + d + ' günde müşterilere toplam ' + n + ' net kâr yazdır.' },
    { id: 'CLEAN_STREAK', name: 'Sıfır Kusur Sözleşmesi', days: 2, target: 14, reward: 60000, metric: 'served', text: (n, d) => 'Bugün dahil ' + d + ' gün hiç ihtar almadan ' + n + ' müşteri bitir.' }
  ];
  const CLIENTS = ['Hafriyat Kooperatifi', 'Turşucular Odası', 'Obruk Belediyesi Otopark A.Ş.', 'Noterler Vakfı', 'Terlik İhracatçıları Birliği', 'Emekli Müfettişler Derneği', 'Çay Ocakları Konfederasyonu', 'Kravat Kiralama Holding'];
  const MAX_CONTRACTS = 2, REWARD_MIN = 35000, REWARD_MAX = 180000, SUE_STRIKE = 0.4;

  // ---------------------------------------------------------------- şube ortaklığı ve personel
  const EQUITY = [{ pct: 10, price: 200000, title: 'Küçük Ortak' }, { pct: 25, price: 550000, title: 'Hissedar' }, { pct: 50, price: 1400000, title: 'Müdür Vekili' }, { pct: 100, price: 3200000, title: 'Şube Sahibi' }];
  const BRANCH_PROFIT = 45000, STAFF_BONUS = 2500, OWNER_FINE = 150000;
  const STAFF = [
    { id: 'asistan', name: 'Gişe Asistanı', hire: 60000, wage: 8000, desc: 'Basit nakit ve fatura müşterilerinin dörtte birini yan gişede kendisi bitirir, primini size yazar.' },
    { id: 'cayci', name: 'Şube Çaycısı', hire: 40000, wage: 5000, desc: 'Sabır %30 yavaş azalır. 12:30 Çay Molası’nda iki seçim yaparsınız.' },
    { id: 'guvenlik', name: 'Özel Güvenlik', hire: 85000, wage: 10000, desc: 'Amatör soyguncuyu kapıda yakalar. Gişe camına inen yumrukların yarısını karşılar.' },
    { id: 'analist', name: 'Yatırım Analisti', hire: 110000, wage: 14000, desc: 'Dedikoduların gerçek yönünü işaretler. Şube kârı payınız +%35.' }
  ];
  // mods: salary, absurd, bonus, drain çarpanları; 4 gün sürer
  const VOTES = [
    { id: 'cay', title: 'Çayın Ücretli Olması', text: 'Müşteriye verilen çay bardak başı faturalansın mı?', yes: { label: 'Kabul: prim +%15, sabır %15 hızlı düşer', mods: { bonus: 1.15, drain: 1.15 } }, no: { label: 'Ret: sabır %10 yavaş düşer', mods: { drain: 0.9 } } },
    { id: 'zam', title: 'Memur Zammı', text: 'Taban maaşlar artsın, fark absürt kesintilerden karşılansın mı?', yes: { label: 'Kabul: maaş +%30, absürt kesinti +%15', mods: { salary: 1.3, absurd: 1.15 } }, no: { label: 'Ret: absürt kesinti −%15', mods: { absurd: 0.85 } } },
    { id: 'pasta', title: 'Doğum Günü Fonunun Kaldırılması', text: 'Müdürün doğum günü yılda bire indirilsin mi?', yes: { label: 'Kabul: absürt kesinti −%35, Yönetim −8', mods: { absurd: 0.65 }, points: { yonetim: -8 } }, no: { label: 'Ret: Yönetim +8', mods: {}, points: { yonetim: 8 } } },
    { id: 'kapi', title: 'Arka Kapının Resmîleşmesi', text: 'Arka kapıya da sıra numarası konsun mu?', yes: { label: 'Kabul: YGC +12, denetim riski +10', mods: {}, points: { ygc: 12 }, risk: 10 }, no: { label: 'Ret: Yönetim +5, YGC −6', mods: {}, points: { yonetim: 5, ygc: -6 } } },
    { id: 'prim', title: 'Primlerin Gelecek Aya Ertelenmesi', text: 'İşlem primleri bu hafta ertelensin, karşılığında toplu ödeme yapılsın mı?', yes: { label: 'Kabul: hemen 60.000 OBD, prim −%20', mods: { bonus: 0.8 }, cash: 60000 }, no: { label: 'Ret: prim +%5', mods: { bonus: 1.05 } } },
    { id: 'papagan', title: 'Papağan Yasağının Kaldırılması', text: 'Şubeye omuzda evcil hayvanla girilebilsin mi?', yes: { label: 'Kabul: Jaharia +12, sabır %5 hızlı düşer', mods: { drain: 1.05 }, points: { jaharia: 12 } }, no: { label: 'Ret: Yönetim +5, Jaharia −6', mods: {}, points: { yonetim: 5, jaharia: -6 } } }
  ];
  const VOTE_EVERY = 4;
  const SCANDALS = [
    { id: 'cukur', title: 'KASADA OBRUK MU VAR?', text: 'Basın, kasa odasının altında 11 metrelik boşluk olduğunu yazdı. Boşluk doğru, 11 metre abartı.' },
    { id: 'fis', title: 'SIRA FİŞİ KARABORSASI', text: 'Şubenin sıra fişleri kapıda üç katına satılıyormuş. Satanın yaka kartı mor.' },
    { id: 'cay', title: 'ÇAYDA FAİZ SKANDALI', text: 'İkram edilen çayların kredi kartı ekstresine “tahsis ücreti” diye yansıdığı ortaya çıktı.' },
    { id: 'kravat', title: 'KRAVAT KARTELİ', text: 'Kapıdaki kravat kiralama tezgâhının ortakları arasında şubenin kendisi görünüyor.' },
    { id: 'matbaa', title: 'YAZICIDAN ÇIKAN 200’LÜK', text: 'Şube yazıcısı arıza verip 200 OBD bastı. İki müşteri kabul etti, biri beğenmedi.' }
  ];
  const SCANDAL_COST = 60000, SCANDAL_GAP = 4, SCANDAL_CHANCE = 0.35;

  // ---------------------------------------------------------------- memur sınıfları
  const CLASSES = [
    { id: 'stajyer', name: 'Stajyer', cash: 20000, salary: 0.85, ypMul: 1.5, desc: 'Herkes size “evladım” diyor.', perks: ['20.000 OBD ile başlar', 'Yükseltme Puanı +%50', 'İlk ihtar affedilir'], cons: ['Taban maaş −%15'] },
    { id: 'kurt', name: 'Eski Kurt', cash: 65000, yp: 1, ypMul: 0.8, points: { yonetim: 15 }, drain: 0.8, vault: 1.2, desc: 'Dört müdür eskittiniz. Beşincisi endişeli.', perks: ['65.000 OBD ve 1 Yükseltme Puanı', 'Yönetim +15', 'Müşteri sabrı %20 yavaş düşer', 'Para sayımı %20 hızlı'], cons: ['Yükseltme Puanı −%20'] },
    { id: 'torpilli', name: 'Torpilli Yeğen', cash: 45000, points: { ygc: 30 }, risk: 25, debt: 15, cover: true, desc: 'Kimin yeğeni olduğunuzu herkes biliyor, siz hariç.', perks: ['45.000 OBD ile başlar', 'YGC +30', 'İlk rüşvet denetimi örtbas edilir'], cons: ['Denetim riski %25 başlar', 'Yönetim −15: ilk 15 puanı borca gider'] }
  ];

  // ---------------------------------------------------------------- boss günleri: her 5 günde bir, sırayla
  const BOSSES = [
    { id: 'MAAS', name: 'Maaş İzdihamı', need: '7 doğru işlem, en çok 1 ihtar', text: 'Bütün şehir maaşını aynı saatte çekmeye karar verdi. Kasa odası sizi bekliyor.', cash: 40000, yp: 2, points: null, done: (t) => t.correct >= 7 && t.strikes <= 1, progress: (t) => [t.correct, 7] },
    { id: 'DEVALUASYON', name: 'Büyük Devalüasyon', need: '6 doğru işlem, 2’si döviz', text: '11:00’de kur yerinden fırlayacak. Eski kurla damgalayan, farkı cebinden öder.', cash: 90000, yp: 3, points: null, done: (t) => t.correct >= 6 && t.fx >= 2, progress: (t) => [Math.min(4, t.correct - Math.min(2, t.fx)) + Math.min(2, t.fx), 6] },
    { id: 'MUFETTIS', name: 'Müfettiş Baskını', need: '6 müşteri, sıfır hata', text: 'Müfettiş arkanızda oturuyor. Bugün sözlü uyarı yok: her hata doğrudan ihtar.', cash: 150000, yp: 5, points: { yonetim: 25 }, done: (t) => t.served >= 6 && t.mistakes === 0, progress: (t) => [t.mistakes ? 0 : t.served, 6] }
  ];
  const bossOf = (day) => (day >= 5 && day % 5 === 0 ? BOSSES[(day / 5 - 1) % BOSSES.length] : null);

  // ---------------------------------------------------------------- 12:30 çay molası
  const TEA_FROM = 2, TEA_UNTIL = 870;
  const TEA = [
    { id: 'cay', name: 'Kaçak Çay İç', desc: 'Saat %15 yavaş akar, gelen her müşteri 20 fazla sabırla oturur.' },
    { id: 'kulis', name: 'Kulis & Kur Sızdır', desc: 'ObrukHaber’deki bugünkü haberlerin kesin yönünü öğrenirsiniz.' },
    { id: 'sakin', name: 'Kuyruğu Sakinleştir', desc: 'Müşteri sabrı yarı hızla azalır.' },
    { id: 'islem', name: 'Hızlı Kişisel İşlem', desc: 'Şahsi portföyde komisyon %0. ObrukBorsa hemen açılır.' }
  ];

  const blank = () => ({
    cls: null, legacy: {}, tree: {}, goals: [], goalsDay: 0, contracts: [], offers: [], offersDay: 0, contractLog: [], equity: 0, staff: {}, vote: null, votes: [], mods: {}, modsUntil: 0,
    scandal: null, scandalDay: 0, scandals: [], metrics: {}, pardon: 0, insured: 0, cover: false, debt: 0, tea: { due: false, picks: [], until: 0, day: 0 }, overtime: 0, lastProfit: 0, serial: 0
  });

  /* api: { state, rng, emit, earn(key, n), pay(key, n), points(o, why), risk(n), badge(sayaç), inflation() } — hq = state.hq */
  function create(api) {
    const S = api.state, hq = () => S.hq, rng = api.rng;
    const pick = (list) => list[Math.floor(rng() * list.length)];
    const has = (branch, level) => (hq().tree[branch] || 0) >= level;
    const staff = (id) => !!hq().staff[id];
    const cls = () => CLASSES.find((c) => c.id === hq().cls) || null;
    const legacy = (id) => hq().legacy[id] || 0;
    const mod = (key) => (S.day <= hq().modsUntil && hq().mods[key]) || 1;
    const metric = (key) => hq().metrics[key] || 0;
    const round = (n, step) => Math.round(n / step) * step;
    const next = (prefix) => prefix + (++hq().serial);

    function giveYp(n) {
      const c = cls(), gain = Math.round(n * ((c && c.ypMul) || 1) * 10) / 10;
      S.yp = Math.round((S.yp + gain) * 10) / 10;
      return gain;
    }
    function bump(key, amount) {
      hq().metrics[key] = metric(key) + amount;
      checkGoals();
    }

    /* Yeni kariyer: sınıf ve miras; startDay(1)'den önce */
    function begin(classId, perks) {
      const c = CLASSES.find((x) => x.id === classId) || null, h = hq();
      h.cls = c && c.id;
      h.legacy = Object.assign({}, perks);
      if (c) S.cash = c.cash;
      S.cash += legacy('sermaye') * 25000;
      S.yp = ((c && c.yp) || 0) + legacy('yp');
      h.pardon = classId === 'stajyer' ? 1 : 0;
      h.insured = legacy('sigorta');
      h.cover = !!(c && c.cover);
      h.debt = (c && c.debt) || 0;
      if (c && c.risk) S.auditRisk = c.risk;
      if (c && c.points) api.points(c.points, c.name);
    }
    /* Kesilecek ihtarı affeden hak; varsa adı döner */
    function pardon() {
      const h = hq();
      if (h.pardon > 0) { h.pardon -= 1; return 'Stajyer affı'; }
      if (h.insured > 0) { h.insured -= 1; return 'İhtar Sigortası'; }
      return null;
    }

    // ---------------------------------------------------------------- ağaç
    const nextNode = (branch) => { const level = hq().tree[branch] || 0; return level < 4 ? Object.assign({ level: level + 1 }, TREE_COST[level]) : null; };
    function buyNode(branch) {
      const def = TREE.find((b) => b.id === branch), n = def && nextNode(branch);
      if (!n || S.cash < n.cash || S.yp < n.yp) return false;
      api.pay('hq', n.cash);
      S.yp = Math.round((S.yp - n.yp) * 10) / 10;
      hq().tree[branch] = n.level;
      api.emit('UPGRADE_NODE_BOUGHT', { branch, level: n.level, text: def.nodes[n.level - 1] });
      return true;
    }

    // ---------------------------------------------------------------- hedefler
    function newGoals() {
      const h = hq(), used = new Set();
      h.goalsDay = S.day;
      h.goals = Object.keys(GOALS).map((level) => {
        const g = GOALS[level], row = pick(g.list.filter((x) => S.day >= x[3] && !used.has(x[0])));
        used.add(row[0]);
        return { id: next('h'), level, metric: row[0], target: row[1], text: row[2], base: metric(row[0]), cash: round(g.cash[0] + rng() * (g.cash[1] - g.cash[0]), 1000), yp: g.yp, done: false };
      });
    }
    const goalNow = (g) => (g.done ? g.target : Math.max(0, Math.min(g.target, metric(g.metric) - g.base)));
    function checkGoals() {
      hq().goals.forEach((g) => {
        if (g.done || metric(g.metric) - g.base < g.target) return;
        g.done = true;
        api.earn('goals', g.cash);
        const yp = giveYp(g.yp);
        api.emit('GOAL_COMPLETED', { goal: g, yp });
      });
    }

    // ---------------------------------------------------------------- kontratlar
    function newOffers() {
      const h = hq(), k = api.inflation(), names = CLIENTS.slice().sort(() => rng() - 0.5);
      h.offersDay = S.day;
      h.offers = CONTRACTS.slice().sort(() => rng() - 0.5).slice(0, 3).map((c, i) => {
        const people = c.id === 'CLEAN_STREAK', hard = 0.9 + rng() * 0.4;
        return { id: next('k'), type: c.id, client: names[i], days: c.days, target: people ? c.target : round(c.target * k * hard / 1.25, 5000), reward: Math.max(REWARD_MIN, Math.min(REWARD_MAX, round(c.reward * k * hard, 5000))) };
      });
    }
    const contractDef = (c) => CONTRACTS.find((x) => x.id === c.type);
    function sign(id) {
      const h = hq(), at = h.offers.findIndex((o) => o.id === id);
      if (at < 0 || h.contracts.length >= MAX_CONTRACTS || h.contracts.some((c) => c.type === h.offers[at].type)) return false;
      const c = h.offers.splice(at, 1)[0], def = contractDef(c);
      Object.assign(c, { from: S.day, due: S.day + c.days - 1, base: def.metric ? metric(def.metric) : 0, strikes: metric('strikes') });
      h.contracts.push(c);
      api.emit('contractSigned', c);
      return true;
    }
    const contractNow = (c) => (c.type === 'LIQUIDITY_VAULT' ? Math.max(0, S.cash) : Math.max(0, metric(contractDef(c).metric) - c.base));
    const contractBroken = (c) => c.type === 'CLEAN_STREAK' && metric('strikes') > c.strikes;
    /* Gün sonu: tutan kontrat ödenir, süresi dolan ya da bozulan dava olur. Dava ihtar yazdırabilir: strike true döner */
    function settleContracts() {
      const h = hq(), out = [];
      h.contracts = h.contracts.filter((c) => {
        const broken = contractBroken(c), last = S.day >= c.due, reached = contractNow(c) >= c.target && !broken;
        const early = c.type === 'CREDIT_VOLUME' || c.type === 'INVEST_RETURN';
        if (reached && (early || last)) {
          api.earn('contracts', c.reward);
          const yp = giveYp(2);
          api.points({ yonetim: 15 }, 'Kontrat: ' + c.client);
          out.push({ contract: c, ok: true, amount: c.reward, yp, strike: false });
        } else if (broken || last) {
          const fine = Math.round(c.reward / 2);
          api.pay('lawsuits', fine);
          api.points({ yonetim: -15 }, 'Dava: ' + c.client);
          out.push({ contract: c, ok: false, amount: fine, yp: 0, strike: rng() < SUE_STRIKE });
        } else return true;
        return false;
      });
      out.forEach((r) => {
        h.contractLog.unshift({ day: S.day, client: r.contract.client, type: r.contract.type, ok: r.ok, amount: r.amount });
        api.emit('CONTRACT_SETTLED', r);
      });
      h.contractLog.length = Math.min(h.contractLog.length, 8);
      return out;
    }

    // ---------------------------------------------------------------- ortaklık ve personel
    function nextEquity() {
      const step = EQUITY.find((e) => e.pct > hq().equity);
      return step ? Object.assign({}, step, { price: Math.round(step.price * (has('kurul', 2) ? 0.85 : 1)) }) : null;
    }
    function buyEquity() {
      const e = nextEquity();
      if (!e || S.cash < e.price) return false;
      api.pay('hq', e.price);
      hq().equity = e.pct;
      if (e.pct === 100) api.badge('owned');
      api.emit('EQUITY_PURCHASED', e);
      return true;
    }
    const title = () => { const e = EQUITY.filter((x) => x.pct <= hq().equity).pop(); return e ? e.title : 'Memur'; };
    const branchShare = () => Math.round((BRANCH_PROFIT * api.inflation() + Object.keys(hq().staff).length * STAFF_BONUS) * hq().equity / 100 * (staff('analist') ? 1.35 : 1) * (S.life >= 5 ? 1.25 : 1));
    const wageOf = (p) => Math.round(p.wage * api.inflation() * (has('kurul', 3) ? 0.8 : 1));
    const wages = () => STAFF.filter((p) => staff(p.id)).reduce((t, p) => t + wageOf(p), 0);
    function hire(id) {
      const p = STAFF.find((x) => x.id === id);
      if (!p || staff(id) || S.cash < p.hire) return false;
      api.pay('hq', p.hire);
      hq().staff[id] = S.day;
      api.emit('staff', { id, on: true, name: p.name });
      return true;
    }
    function fire(id) {
      if (!staff(id)) return false;
      delete hq().staff[id];
      api.emit('staff', { id, on: false, name: STAFF.find((x) => x.id === id).name });
      return true;
    }

    // ---------------------------------------------------------------- kurul oylaması
    const voteDef = () => { const v = hq().vote; return v && VOTES.find((x) => x.id === v.id); };
    const canVeto = () => hq().equity >= 50;
    const voteChance = () => Math.min(0.95, 0.35 + hq().equity / 100 + S.factions.yonetim / 400);
    function openVote() {
      const h = hq();
      let left = VOTES.filter((v) => !h.votes.includes(v.id));
      if (!left.length) { h.votes = []; left = VOTES; }
      const v = pick(left);
      h.votes.push(v.id);
      h.vote = { id: v.id, day: S.day, result: null };
      api.emit('voteOpen', v);
    }
    /* side: 'yes' | 'no' | null (oy kullanılmadı) ; veto: sonucu tek başına belirler */
    function castVote(side, veto) {
      const h = hq(), def = voteDef();
      if (!def || h.vote.result) return null;
      const sure = veto && canVeto(), wins = side && (sure || rng() < voteChance()), result = side ? (wins ? side : side === 'yes' ? 'no' : 'yes') : rng() < 0.5 ? 'yes' : 'no';
      const e = def[result];
      Object.assign(h.vote, { result, side: side || null, veto: !!sure });
      h.mods = Object.assign({}, e.mods);
      h.modsUntil = S.day + VOTE_EVERY - 1;
      if (e.points) api.points(e.points, 'Kurul: ' + def.title);
      if (e.risk) api.risk(e.risk);
      if (e.cash) api.earn('board', e.cash);
      api.emit('voteResult', { vote: def, result, wins: !!wins, veto: !!sure, label: e.label });
      return result;
    }

    // ---------------------------------------------------------------- skandal
    const scandalDef = () => { const x = hq().scandal; return x && SCANDALS.find((s) => s.id === x.id); };
    const damage = () => (has('kurul', 4) ? 0.5 : 1);
    function rollScandal() {
      const h = hq(), hot = S.auditRisk >= 30 || h.lastProfit > 100000 * api.inflation();
      if (S.day < 6 || h.scandal || S.day - h.scandalDay < SCANDAL_GAP || !hot || rng() >= SCANDAL_CHANCE) return;
      let left = SCANDALS.filter((s) => !h.scandals.includes(s.id));
      if (!left.length) { h.scandals = []; left = SCANDALS; }
      const s = pick(left);
      h.scandals.push(s.id);
      h.scandalDay = S.day;
      h.scandal = { id: s.id, day: S.day, cost: round(SCANDAL_COST * api.inflation() * damage(), 1000) };
      api.emit('SCANDAL_TRIGGERED', s);
    }
    const blameChance = () => (hq().equity >= 50 || S.perks.arkaKapi ? 0.85 : 0.3);
    /* how: 'ortbas' | 'itiraf' | 'suclu' | null (gün bitti, cevap verilmedi) */
    function answerScandal(how) {
      const h = hq(), s = h.scandal;
      if (!s) return null;
      const d = damage(), r = { how, ok: true, cost: 0, title: scandalDef().title };
      if (how === 'ortbas') {
        if (S.cash < s.cost) return null;
        r.cost = s.cost;
        api.risk(25);
      } else if (how === 'itiraf') {
        r.cost = Math.round(s.cost * 0.35);
        api.points({ yonetim: -Math.round(12 * d), jaharia: 4 }, 'Skandal itirafı');
      } else if (how === 'suclu') {
        r.ok = rng() < blameChance();
        if (r.ok) api.points({ ygc: 3 }, 'Suç eski müdürde');
        else { r.cost = Math.round(s.cost * 1.5); api.points({ yonetim: -Math.round(18 * d) }, 'Skandal büyüdü'); }
      } else {
        r.ok = false;
        r.cost = Math.round(s.cost * 1.5);
        api.points({ yonetim: -Math.round(15 * d) }, 'Skandala cevap yok');
      }
      if (r.cost) api.pay('scandal', r.cost);
      h.scandal = null;
      api.emit('scandalClosed', r);
      return r;
    }

    // ---------------------------------------------------------------- çay molası
    const teaLeft = () => (staff('cayci') ? 2 : 1);
    const teaOn = (id) => { const t = hq().tea; return t.day === S.day && t.picks.includes(id) && (id === 'kulis' || S.minute < t.until); };
    function drinkTea(ids) {
      const t = hq().tea, picks = [...new Set(ids)].filter((id) => TEA.some((x) => x.id === id)).slice(0, teaLeft());
      if (!t.due || !picks.length) return false;
      hq().tea = { due: false, picks, until: S.decor.deriKoltuk ? 1021 : TEA_UNTIL, day: S.day };
      api.emit('teaDone', { picks, until: hq().tea.until });
      return true;
    }

    // ---------------------------------------------------------------- gün akışı
    function morning() {
      const h = hq();
      h.tea = { due: false, picks: [], until: 0, day: S.day };
      h.overtime = has('operasyon', 4) ? 3 : 0;
      if (h.vote && h.vote.day < S.day) h.vote = null;
      if (has('guvenlik', 3) && S.auditRisk > 0) api.risk(-10);
      if (S.day >= 2 && (!h.goalsDay || S.day - h.goalsDay >= GOAL_DAYS)) newGoals();
      if (S.day >= 4 && (!h.offersDay || S.day - h.offersDay >= 2)) newOffers();
      if (S.day >= 6 && S.day % VOTE_EVERY === 0) openVote();
      rollScandal();
    }
    /* Defter kapanmadan önce; { strikes: ihtar yazdıran kontratlar } döner */
    function evening() {
      const h = hq(), boss = bossOf(S.day);
      if (h.vote && !h.vote.result) castVote(null);
      if (h.scandal) answerScandal(null);
      if (boss) {
        const won = boss.done(S.today);
        let yp = 0;
        if (won) { api.earn('boss', boss.cash); yp = giveYp(boss.yp); if (boss.points) api.points(boss.points, boss.name); }
        if (won) api.badge('bosses');
        S.bossResult = { id: boss.id, won, yp };
        api.emit('bossResult', { boss, won, yp });
      }
      const settled = settleContracts();
      if (h.equity) api.earn('branch', branchShare());
      const w = wages();
      if (w) api.pay('wages', w);
      if (has('hazine', 4) && S.cash > 0) api.earn('overnight', Math.round(S.cash * 0.03));
      return { sued: settled.filter((r) => r.strike) };
    }

    return {
      has, staff, cls, legacy, mod, metric, bump, giveYp, begin, pardon, nextNode, buyNode, newGoals, goalNow, sign, contractDef, contractNow, contractBroken, nextEquity, buyEquity, title, branchShare, wageOf, wages, hire, fire,
      voteDef, canVeto, voteChance, castVote, scandalDef, blameChance, answerScandal, teaLeft, teaOn, drinkTea, morning, evening
    };
  }

  FVD.Branch = { create, blank, bossOf, earnedLegacy, TREE, TREE_COST, GOALS, GOAL_DAYS, LEGACY, CONTRACTS, MAX_CONTRACTS, EQUITY, STAFF, VOTES, SCANDALS, CLASSES, BOSSES, TEA, TEA_FROM, OWNER_FINE };
})();
