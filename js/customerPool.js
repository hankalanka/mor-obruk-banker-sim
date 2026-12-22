/* MOR OBRUK BANKASI — müşteri havuzu: yüz ve diyalog torbaları (OBRUK_OS_V2_APPS §5.3). DOM yok.
   Torba bitmeden aynı yüz ya da aynı replik gelmez. Replik, işlemin gerçeğiyle çelişecekse o müşteriye verilmez;
   içinde tutar geçen replikler fişle uyuşsun diye ekrana uyarlanır (bankadaki metin değişmez). */
(function () {
  'use strict';
  const FVD = (globalThis.FVD = globalThis.FVD || {});
  const SIGNATURE_RATE = 0.35;

  // ---------------------------------------------------------------- yazıyla ve rakamla tutar
  const ONES = { bir: 1, iki: 2, üç: 3, dört: 4, beş: 5, altı: 6, yedi: 7, sekiz: 8, dokuz: 9 };
  const TENS = { on: 10, yirmi: 20, otuz: 30, kırk: 40, elli: 50, altmış: 60, yetmiş: 70, seksen: 80, doksan: 90 };
  function wordsToNumber(words) {
    let total = 0, part = 0;
    for (const w of words) {
      if (ONES[w]) part += ONES[w];
      else if (TENS[w]) part += TENS[w];
      else if (w === 'yüz') part = (part || 1) * 100;
      else if (w === 'bin') { total += (part || 1) * 1000; part = 0; }
      else return null;
    }
    return total + part;
  }
  const NUM = Object.keys(ONES).concat(Object.keys(TENS), 'yüz', 'bin').join('|');
  const WORDED = new RegExp('((?:(?:' + NUM + ')\\s+)*bin(?:\\s+(?:' + NUM + '))*)\\s+(?:OBD|maaş)', 'i');
  const DIGITS = /\d{1,3}(?:\.\d{3})+(?= OBD)/g;
  const lower = (t) => t.toLocaleLowerCase('tr');
  /* Çekme / yatırma repliğinin söylediği tutar (yoksa null) */
  function amountIn(text) {
    const m = WORDED.exec(lower(text).replace(/obd/g, 'OBD'));
    if (m) return wordsToNumber(m[1].trim().split(/\s+/));
    const deck = /(bir|iki|üç|dört|beş) deste/.exec(lower(text));
    return deck ? ONES[deck[1]] * 20000 : null;
  }

  // ---------------------------------------------------------------- işlem ayrıntıları (sıra bankadakiyle aynıdır)
  const CASH_FIX = { NAKIT_CEKME: { 11: 20000, 41: 45000 }, NAKIT_YATIRMA: { 9: 100000, 13: 23600 } };
  const PURPOSES = {
    KREDI_BASVURUSU: ['Kira depozitosu', 'Düğün salonu peşinatı', 'Kombi değişimi', 'Üniversite harcı ve yurt', 'İkinci el Şahin', 'Diş implantı', 'Çamaşır makinesi', 'Düğün takısı', 'Mutfak tadilatı', 'Gübre ve mazot',
      'Şanzıman tamiri', 'Taşınma masrafı', 'Çeyiz beyaz eşyası', 'Telefon', 'Kart borçlarını toplama', 'Geciken maaş köprüsü', 'Gözlük camı', 'Çatı tamiri', 'Kurye motoru', 'Okul servisi ve kırtasiye',
      'Üç günlük tatil', 'Fizik tedavi', 'İlk maaşa kadar yaşam', 'Doğum masrafı', 'Buzdolabı', 'Traktör lastiği', 'Bilgisayar', 'Kayınpedere borç', 'Lastik ve kasko', 'Dil kursu ve vize',
      'Nefes payı', 'Kentsel dönüşüm', 'Klima', 'Kurban hissesi', 'Elektrik tesisatı', 'Ameliyat', 'Askerlik bedeli', 'Ehliyet harcı', 'Köpek ameliyatı', 'Gelinlik ve fotoğrafçı',
      'Bebek odası', 'Tapu harcı', 'Elektrikli bisiklet', 'Mantolama payı', 'Borç birleştirme', 'Piyano', 'Odun ve kömür', 'Komşunun arabası', 'Dikiş makinesi', 'İki senelik dert'],
    YATIRIM_ROI_GERCEKCI: ['Overlok makinesi', 'Tazyikli pompa', 'İkinci börek fırını', 'Bisiklet yedek parçası', 'Şerit testere', 'Kuaför bakım odası', 'Döner ocağı', 'Kablo test cihazı', 'Fotokopi makinesi', 'Ütü presi',
      'Yirmi arı kovanı', 'Paket servis motoru', 'Semaver ve tost makinesi', 'Taban presi', 'Süt soğutma tankı', 'Gazaltı kaynak', 'Boya karıştırıcı', 'Çiçek dolabı', 'Yedek motor stoğu', 'Bulaşık makinesi',
      'Balans cihazı', 'Kesim bıçağı', 'Termal kamera', 'Halı santrifüjü', 'Soğuk hava deposu', 'Hamur merdanesi', 'Ekran ayırma makinesi', 'Damla sulama', 'Anahtar kopyalama cihazı', 'Stüdyo ışığı ve yazıcı',
      'Pet kurutma kabini', 'Hamur kazanı', 'Kurutma makinesi', 'Zımba ve kumaş', 'Isıtıcı lamba', 'Vakum makinesi', 'Lehim istasyonu', 'Simit tezgâhı', 'Otomatik yemlik', 'Kamera ve gimbal',
      'Kahve kavurma makinesi', 'Jeneratör', 'Şok dondurucu', 'Saat mekanizması stoğu', 'Masa ve tente'],
    YATIRIM_ROI_SAHTE_BATIK: ['Köpekli coin', 'Elmas madeni kargosu', '50x kaldıraç', 'Rüya yorumlayan yapay zekâ', 'Simit NFT’si', 'Mars’tan arsa', 'Tavuk çiftliği uygulaması', 'Astrolojik borsa botu', 'Dropshipping reklamı', 'Sanal düğün salonu',
      'Derbi tahmini', 'ObrukPepe likiditesi', 'Sonsuz enerji motoru', 'Hologram çiğköfte', 'Motivasyon kursu', 'Sahte saat “outlet”', 'Bankalar arası puan', 'Reklam izleme çiftliği', 'Bir milyon iade kampanyası', 'Akıllı taş',
      'Kripto rövanşı', 'Yapay zekâlı fal kafesi', 'Tarifsiz gazoz', 'Atlantis hazinesi', 'Yabancı prens mirası', 'Şişelenmiş dağ havası', 'Kırmızı al yeşil sat', 'Kredi çekme semineri', 'Solucan borsası', 'Üçüncü lig bonservisi',
      'Kuantum olumlama suyu', 'Daha büyük coin', 'VIP sinyal grubu', 'Balkon telefon operatörü', 'Ters üçgen dayanışma', 'Coin basan çorap', 'Rüyada görülen hisse', 'Takas bankası', 'Kedi çeviri tasması', 'Nadir oyun kılıcı',
      'Piyango bileti borsası', 'Sahte dolar sergisi', 'Stop-loss’suz altın', 'Şarkıcıya benzeyen kuzen', 'Kâğıda sığmayan vizyon']
  };
  const TAX_KINDS = [
    [/güneş/, 'Güneş Işığı Faydalanma Harcı'], [/kuş/, 'Kuş Cıvıltısı Dinleme Harcı'], [/balkon/, 'Balkondan Bakış Harcı'], [/oksijen/, 'Oksijen Tüketim Vergisi'], [/sıra fiş/, 'Sıra Fişi İsraf Vergisi'], [/gölge/, 'Gölge İşgal Payı'], [/kaldırım/, 'Kaldırım Aşındırma Bedeli'],
    [/su fatura/, 'Su Faturası'], [/internet/, 'İnternet Faturası'], [/telefon/, 'Telefon Faturası'], [/doğalgaz/, 'Doğalgaz Faturası'], [/elektrik/, 'Elektrik Faturası'], [/çöp/, 'Çöp ve Düğüm Katkı Payı'], [/merdiven/, 'Merdiven Sesi Vergisi'],
    [/yağmur/, 'Yağmur Suyu Toplama Vergisi'], [/gökyüz/, 'Gökyüzüne Bakma Harcı'], [/rüzgâr/, 'Rüzgâr Koridoru Harcı'], [/asansör/, 'Asansörde Sessizlik Harcı'], [/gülümse/, 'Gülümsemeden Yürüme Harcı'], [/mürekkep/, 'Mürekkepten Yararlanma Harcı']
  ];
  const LATE = { 3: 1, 9: 1, 14: 2, 24: 1, 29: 1, 43: 1 };
  const FX_LINES = {
    AL: [4, 8, 11, 14, 23, 37, 39, 44, 45], SAT: [3, 5, 7, 15, 18, 20, 26, 29, 32, 34, 42], KUR: [3, 6, 9, 11, 13, 22, 25, 27, 30, 40], UNITS: { 8: 200, 15: 300, 23: 600, 32: 50, 34: 100 }
  };
  // Ekrana uyarlanan replikler: { kategori: { sıra: metin } }. Süslü alanlar müşterinin gerçeğinden dolar.
  const ADAPT = {
    SAHTE_PARA_VE_KISMI_YATIRMA: {
      1: 'Ne, {sahte} OBD’si sahte mi çıktı?! Tamam, onları ayırın kalan {gercek} OBD\'yi yatırın lütfen.', 4: '{sahte} OBD çöpe gitti desenize... Neyse canımız sağ olsun, temiz olan tutarı yatırın lütfen.',
      9: '{sahte} OBD sahte mi? Ucuz kurtulduk yine de, kalan tutarı hemen yatıralım lütfen.', 15: '{sahte} OBD gitti mi şimdi? Sağlık olsun, kalan miktarı hesabıma geçin, makbuz yeter bana.',
      20: '{sahte} OBD için moral bozmayayım şimdi, onu ayırın da kalanını hızlıca hesaba alın lütfen.', 28: '{sahte} OBD eksik yatarsa fatura ödenmez, vazgeçtim, komple işlemi iptal edebilir misiniz?',
      36: 'Madem {sahte} OBD çöp oldu, bugün yatırmıyorum; kalan paramı geri verin lütfen.', 44: 'Yok yok, tam {toplam} olmadan yatırmam, simetri takıntım var; iptal edin yarın gelirim.',
      52: 'Tutanak mı?! Ne tutanağı kardeşim, altı üstü {sahte} OBD, görmezden geliverin işte!'
    },
    FATURA_VE_ABSURT_VERGI: {
      14: '{gun} gün gecikti diye {zam} OBD zam gelmiş, bu faizi tefeci bile utanır koymaya!', 24: 'Su faturasının son ödeme günü dünmüş, bir gecede nasıl %{oran} gecikme zammı biner ya?!',
      34: 'Elektrik faturası {ana} OBD gelmiş, evde sadece buzdolabı çalışıyor, o da yakında istifa edecek!', 39: 'Doğalgaz gecikme zammı {zam} OBD tutmuş, zaten ev buz gibi, bir de soğuk ter döktürdünüz!'
    },
    KIRALIK_KASA: {
      1: '{kasa} numaralı kiralık kasama bakacağım, anahtarımı kaybettim ama şifreyi ezbere biliyorum!', 20: 'Kiralık kasamın borcu {borc} OBD olmuş, içindekileri satsam yarısı etmez, nasıl yapacağız?',
      43: 'Anahtarım sağlam ama kilide girmiyor, yoksa benim kasa numaram {kasa} değil miydi?', 45: 'Kira borcu faiziyle {borc} OBD olmuş; ödeyeceğim mecbur, içerdeki diplomayı almam lazım!'
    },
    RUSVET_TORPIL_VE_SOYGUN: {
      3: 'Evrakta ufak bir eksik var biliyorum ama şu zarftaki {zarf} OBD o eksiği fazlasıyla kapatır bence!', 13: 'Şu {zarf} OBD\'yi şahsi teşekkürüm olarak kabul et, kimlik fotoğrafı benzemiyor diye uzatma!',
      29: 'Kuralları harfiyen uygulasak kimsenin işi bitmez, al şu {zarf} OBD\'yi de dostluğumuz pekişsin!'
    }
  };

  /* Kredi repliğindeki istenen tutarı fişteki tutarla değiştirir; "ayda 25.000 kazanırım" gibi öteki rakamlara dokunmaz */
  function withLoan(cat, no, text, amount) {
    const all = text.match(DIGITS);
    if (!all || (cat === 'YATIRIM_ROI_SAHTE_BATIK' && no === 19)) return text;
    const min = cat === 'YATIRIM_ROI_SAHTE_BATIK' ? 150000 : 40000, big = all.filter((x) => Number(x.replace(/\./g, '')) >= min);
    const old = cat === 'KREDI_BASVURUSU' ? all[all.length - 1] : big[0];
    if (!old) return text;
    const at = text.lastIndexOf(old + ' OBD');
    return text.slice(0, at) + amount + text.slice(at + old.length);
  }

  // ---------------------------------------------------------------- hangi replik kime uyar: [desen, koşul(ctx)]
  const CREDIT = (c) => c.type === 'kredi' || c.type === 'yapilandirma';
  const RULES = {
    GIRIS_SELAMLAMA: [
      [/kredi çekmeye değil/, (c) => !CREDIT(c)], [/krediyle|eski borcumu/, CREDIT], [/poşetle|tuğla|ağırlaştı|OBD dolu|emanet etmeye/, (c) => c.type === 'yatirma'],
      [/para verin|son kuruşu|maaş yattı/, (c) => c.type === 'cekme'], [/fatura/, (c) => c.type === 'vergi'], [/yüzüm biraz asık/, (c) => !c.tags.smiling]
    ],
    SIRA_VE_GENELGE_ITIRAZ: [
      [/gözlü/, (c) => c.tags.glasses], [/şapka/, (c) => c.tags.hat], [/kravat/, (c) => !c.tags.tie], [/sırıt|gülümseme/, (c) => !c.tags.smiling], [/kredi skoru|kredi borcu/, CREDIT], [/döviz/, (c) => c.type === 'doviz'], [/soyadı/, () => true]
    ],
    ONAY_CIKIS: [[/kredi|taksit/, CREDIT], [/deste|poşet|paramı|parayı|200 OBD/, (c) => c.type === 'cekme'], [/fatura/, (c) => c.type === 'vergi'], [/komisyon/, (c) => c.type === 'doviz' || c.type === 'yatirim'], [/kravatla/, (c) => !c.tags.tie]],
    RED_CIKIS: [[/kredi|para vermemek/, CREDIT], [/kravat/, (c) => !c.tags.tie && CREDIT(c)]],
    KIRALIK_KASA: [[/anahtar|şifre|kasa kart/, (c) => c.fault === 'ANAHTAR'], [/kira(?!lık)|borc/, (c) => c.fault === 'KASA_BORC'], [/kaplumbağa|beyan dışı/, (c) => c.fault === 'YASAK']],
    FATURA_VE_ABSURT_VERGI: [[/geci?k|son ödeme|geç kal/, (c) => c.late > 0]],
    RUSVET_TORPIL_VE_SOYGUN: [[/çek[ie ]|ciro|haciz|vergi borcu|sahte|çorba|3\.000 obd|kravat|imza tutmuyor|kimlik süresi/, () => false]],
    KARSI_TEKLIF_TEPKILERI: [[/vade biraz uzadı/, (c) => c.longer], [/vade.*kısa|yirmi dört aya|vadeyi kısalt/, () => false], [/iki yüz bin istedim/, () => false]],
    UPSELL_TEPKILERI: [[/sigorta|güvence|teminat|poliçe/, (c) => c.policy], [/kart/, (c) => c.card], [/limit|kredi|yüksek/, (c) => !c.policyOnly]]
  };

  /* Torba: bitmeden tekrar yok. Uygun replik kalmadıysa uygunların en uzun süredir söylenmeyeni gelir. */
  function createBag(size, rng) {
    let left = [], said = [];
    const use = (i) => { said = said.filter((x) => x !== i).concat(i); return i; };
    const refill = () => {
      left = Array.from({ length: size }, (x, i) => i);
      for (let i = size - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [left[i], left[j]] = [left[j], left[i]]; }
    };
    return {
      dump: () => [left, said],
      load: (d) => { [left, said] = d; },
      left: () => left.length,
      draw(ok) {
        if (!left.length) refill();
        let at = left.findIndex(ok);
        if (at < 0) {
          const oldest = said.find(ok);
          return oldest == null ? -1 : use(oldest);
        }
        return use(left.splice(at, 1)[0]);
      }
    };
  }

  const fill = (text, v) => text.replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m));

  function create(rngIn) {
    const rng = rngIn || Math.random;
    const bank = FVD.CustomerDialogues, catalog = FVD.CAST_CATALOG;
    const bags = {}, people = {}, usedSignature = {}, away = new Set();
    let queue = [], last = null, recent = [];

    // ---------------------------------------------------------------- yüzler
    const shuffled = (list) => {
      const a = list.slice();
      for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
      return a;
    };
    function refillCast() {
      // yeni turda az önce görülenler sona kalır: aynı yüz tur sınırında da hemen dönmez
      const half = recent.slice(-Math.floor(catalog.length / 2)), ids = catalog.map((c) => c.id);
      queue = shuffled(ids.filter((id) => !half.includes(id))).concat(half);
      catalog.forEach((c) => { usedSignature[c.id] = new Set(); });
    }
    const byId = (id) => catalog.find((c) => c.id === id) || null;
    /* Sıradaki yüz. ok(cast) kuralı sağlayan ilk kişi gelir, ötekiler sırasını bekler.
       Torbada uygun kimse kalmadıysa null döner: çağıran işlemi değiştirir. */
    function draw(ok) {
      const free = (id) => !away.has(id) && (!ok || ok(byId(id)));
      if (!queue.some((id) => !away.has(id))) refillCast();
      const at = queue.findIndex(free);
      if (at < 0) return null;
      last = queue.splice(at, 1)[0];
      recent = recent.filter((id) => id !== last).concat(last);
      return byId(last);
    }
    const reserve = (id) => { away.add(id); };                 // açık yatırımı var: vadesine kadar sıraya girmez
    const release = (id) => { away.delete(id); last = id; recent = recent.filter((x) => x !== id).concat(id); queue = queue.filter((x) => x !== id); };
    /* Kişinin değişmeyen bilgileri: kimlik no ve imza her ziyarette aynıdır */
    function person(id, make) { return people[id] || (people[id] = make()); }

    // ---------------------------------------------------------------- replikler
    const allowed = (cat, i, ctx) => {
      const t = lower(bank[cat][i]);
      return (RULES[cat] || []).every(([re, test]) => !re.test(t) || test(ctx, i + 1));
    };
    /* { text, no } — no bankadaki 1'den başlayan sıradır */
    function pick(cat, ctx, extra) {
      const bag = bags[cat] || (bags[cat] = createBag(bank[cat].length, rng));
      const i = bag.draw((k) => allowed(cat, k, ctx) && (!extra || extra(ctx, k + 1)));
      if (i < 0) return null;
      return { cat, no: i + 1, text: (ADAPT[cat] && ADAPT[cat][i + 1]) || bank[cat][i] };
    }
    function signature(id, key) {
      const c = byId(id), used = usedSignature[id] || (usedSignature[id] = new Set());
      if (!c || used.has(key) || rng() >= SIGNATURE_RATE) return null;
      used.add(key);
      return c.signatureDialogues[key];
    }
    /* Karakterin sözü: %35 imza (bu turda kullanılmadıysa), yoksa genel banka */
    function line(ctx, key, cat, extra) {
      const only = byId(ctx.id)[key + 'Types']; // islemTypes, girisTypes
      const own = (!only || only.includes(ctx.type)) && signature(ctx.id, key);
      if (own) return { cat: 'IMZA', no: 0, text: own };
      return pick(cat, ctx, extra);
    }

    const dump = () => ({ queue, last, recent, people, away: [...away], used: Object.fromEntries(Object.entries(usedSignature).map(([k, v]) => [k, [...v]])), bags: Object.fromEntries(Object.entries(bags).map(([k, b]) => [k, b.dump()])) });
    function load(d) {
      const known = (id) => !!byId(id);
      queue = d.queue.filter(known);
      last = d.last;
      recent = d.recent.filter(known);
      Object.assign(people, d.people);
      d.away.filter(known).forEach((id) => away.add(id));
      Object.keys(d.used).forEach((id) => { usedSignature[id] = new Set(d.used[id]); });
      Object.keys(d.bags).filter((cat) => bank[cat]).forEach((cat) => { (bags[cat] = createBag(bank[cat].length, rng)).load(d.bags[cat]); });
    }
    return { dump, load, draw, reserve, release, person, pick, line, signature, byId, remaining: () => queue.slice(), away: () => [...away] };
  }

  const taxKind = (text) => { const hit = TAX_KINDS.find(([re]) => re.test(lower(text))); return hit ? hit[1] : 'Karma Vergi Borcu'; };
  FVD.CustomerPool = { create, createBag, amountIn, withLoan, fill, taxKind, CASH_FIX, PURPOSES, LATE, FX_LINES, DIGITS, SIGNATURE_RATE, TAX_KINDS };
})();
