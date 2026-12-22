/* MOR OBRUK BANKASI — içerik ve müşteri üreteci (DOM kullanmaz, Node'da çalışır) */
(function () {
  'use strict';
  const FVD = (globalThis.FVD = globalThis.FVD || {});

  // ---------------------------------------------------------------- yardımcılar
  const pad = (n) => String(n).padStart(2, '0');
  const DAY_MS = 86400000;
  const DAY_ONE = Date.UTC(2026, 2, 2);
  const MONTHS = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
  const WEEKDAYS = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];
  const upper = (s) => String(s).toLocaleUpperCase('tr');

  const num = (n) => {
    const v = Math.round(Number(n) || 0);
    return (v < 0 ? '-' : '') + String(Math.abs(v)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  };
  const formatTL = (n) => num(n) + ' OBD';
  const formatK = formatTL;                        // memurun kişisel kasası da aynı birimde
  const rateText = (n) => Number(n).toFixed(2).replace('.', ',');
  const clock = (minute) => pad(Math.floor(minute / 60)) + ':' + pad(Math.floor(minute % 60));
  const isoOf = (ms) => new Date(ms).toISOString().slice(0, 10);
  const isoToText = (iso) => iso.split('-').reverse().join('.');
  const isoAdd = (iso, days) => isoOf(Date.parse(iso + 'T00:00:00Z') + days * DAY_MS);

  // ---------------------------------------------------------------- sabitler
  // Tek sürüm sabiti (GDD §1): küçük +0.01, orta-büyük +0.10, büyük sürüm +1.00
  const GAME_VERSION = 'v0.28';

  const GAME = {
    title: 'MOR OBRUK BANKASI',
    branch: 'Merkez Şube #404',
    tagline: 'Paranız Bizde, Gerisi Obrukta.',
    disclaimer: 'Bu oyun bir parodidir, kurgudur. Karakterler, kurumlar, olaylar ve replikler mizah amacıyla uydurulmuştur; gerçek kişilerin görüşlerini ya da davranışlarını yansıtmaz.',
    intro: [
      'Tebrikler. 1.412 başvuru arasından, telefonunu ilk açan aday olarak Gişe 404’e atandınız.',
      'Göreviniz basit: belgeleri inceleyin, ObrukOS’a danışın, parayı arkadaki kasada sayın, damgayı vurun, inisiyatif kullanmayın.',
      'Doğru işlem prim, yanlış işlem ihtar getirir. Üçüncü ihtarda sandalyeniz geri alınır.',
      'Jaharia, YGC ve Yönetim sizi izliyor. Üçünü birden memnun eden memur, kayıtlarda yoktur.',
      'Akşam kira, faturalar ve soluduğunuz hava maaşınızdan düşülecektir.'
    ]
  };

  // Birim her yerde OBD'dir (asgari ücret 40.000, ekmek 50-80). ECON: kişisel kasa ve cezalar.
  const ECON = {
    startCash: 25000, salary: 18000, bonus: 1250, complexBonus: 3000, countBonus: 500, securityReward: 12000, fines: [0, 6000, 10000], robberyFine: 20000,
    auditFine: 10000, auditChance: 0.5, teaCost: 60, teaMax: 3, dessertCost: 250, wrongReasonFine: 7500, badLoanRate: 0.2, badLoanCap: 30000, lostRoi: 2500, countDiffCap: 20000,
    cleanBonus: 2500, fraudReward: 6000, fakeBribe: 2000, fakeBribeRisk: 30
  };

  const UPGRADES = [
    { id: 'autoTc', name: 'Otomatik Sicil Aktarıcı', desc: 'Yeni müşteriyi ObrukOS’ta Profil ve Ekstre’ye kendiliğinden yükler. Bilgi işlem bunu altı yıl önce söz vermişti.', cost: 12000 },
    { id: 'uvLamp', name: 'Güçlü UV Masa Lambası', desc: 'Sahte banknotları masaya gelir gelmez hafifçe belli eder. Bronzlaşma yan haktan sayılmaz.', cost: 15000 },
    { id: 'espresso', name: 'Üçlü Espresso Termosu', desc: 'Mesai 360 yerine 432 saniye sürer. Kalbiniz aradaki farkı kapatır.', cost: 18000 },
    { id: 'klips', name: 'Ağır Evrak Tutucu Klips', desc: 'Terlik darbesinde evrakların saçılmasını %75 azaltır. Terliğe karşı bilinen tek kırtasiye.', cost: 14000 },
    { id: 'zirhliCam', name: 'Zırhlı Gişe Camı', desc: 'Günün ilk yumruğunda çatlamaz; tamir bedeli 15.000 OBD yerine 3.000 OBD olur. Yumruk sahibine geri yansır.', cost: 12000 },
    { id: 'proSayac', name: 'Pro Para Sayma Makinesi', desc: 'Kasa odasında 2 kat hızlı sayar, hiç sıkışmaz; sahte çıkınca BEEP! diye durup Sahte Tepsisi’ne iter. Eskisi emekli edilmez, müdür olur.', cost: 16000 }
  ];

  const FACTIONS = {
    jaharia: { name: 'Jaharia', short: 'JAH', motto: 'Uygulama indirmeyiz. Sesimizi yükseltiriz.' },
    ygc: { name: 'YGC', short: 'YGC', motto: 'Ön kapıda sıra var, arka kapıda biz.' },
    yonetim: { name: 'Mor Obruk Yönetimi', short: 'YÖN', motto: 'Bütün kapılar bizim. Giriş ücretlidir.' }
  };
  const PERK_LEVELS = [30, 65, 100];
  const PERKS = [
    { id: 'ifsa', faction: 'jaharia', level: 1, name: 'Genelge İfşası', active: true, cooldown: 3, desc: 'Günün 1 absürt genelgesini ertesi güne kadar iptal ettirir. 3 günde 1 kullanılır.' },
    { id: 'tepki', faction: 'jaharia', level: 2, name: 'Topluluk Tepkisi', active: false, cooldown: null, desc: 'Gün sonundaki absürt kesintiler (Oksijen Payı, Doğum Günü Fonu vb.) %50 düşer. Kira düşmez, o ciddi bir absürtlük.' },
    { id: 'erteleme', faction: 'jaharia', level: 3, name: 'Müfettiş Erteleme', active: true, cooldown: 5, desc: 'Henüz gelmemiş gün ortası krizini (skor ve kur) 1 gün erteler. 5 günde 1 kullanılır. Müfettiş baskınları henüz başlamadı; adı şimdilik iddialı.' },
    { id: 'ortbas', faction: 'ygc', level: 1, name: 'İhtar Örtbası', active: true, cooldown: 4, desc: 'Dosyanızdan 1 ihtarı sildirir. 4 günde 1 kullanılır. Dosya da hatırlamaz.' },
    { id: 'arkaKapi', faction: 'ygc', level: 2, name: 'Arka Kapı Koruması', active: false, cooldown: null, desc: 'Rüşvet ve kural esnetmede yakalanma riski yarıya iner; kabul edilen zarf %25 fazla getirir.' },
    { id: 'refleks', faction: 'ygc', level: 3, name: 'Terlik Refleksi & Bounty', active: false, cooldown: null, desc: 'Evraklar terlik darbesinde %60 daha az dağılır. GÜVENLİK ile yakalanan soyguncu 2 kat ödül getirir (24.000 OBD).' },
    { id: 'kidem', faction: 'yonetim', level: 1, name: 'Kıdem Zammı', active: false, cooldown: null, desc: 'Günlük taban maaş kalıcı olarak %20 artar (18.000 OBD yerine 21.600 OBD). Teşekkür yazısı ayrıca ücretlidir.' },
    { id: 'vip', faction: 'yonetim', level: 2, name: 'VIP Terminal', active: false, cooldown: null, desc: 'ObrukOS sicil sorgusu anında sonuçlanır; gün ortası krizi 30 saniye önceden bildirilir.' },
    { id: 'protokol', faction: 'yonetim', level: 3, name: 'Zırhlı Gişe Protokolü', active: false, cooldown: null, desc: 'Gişe camı ücretsiz güçlendirilir: hiç çatlamaz, tamir kesintisi 0 OBD olur.' }
  ];
  const FACTION_RULES = {
    correct: { yonetim: 1 }, mistake: { yonetim: -4 }, bribeTaken: { ygc: 5, yonetim: -3 }, bribeRefused: { yonetim: 3 },
    impatience: { ygc: -4 }, cleanDay: { yonetim: 4 }, dessert: 12
  };
  const GLASS = { repair: 15000, repairArmored: 3000, label: 'Cam Tamir Kesintisi' };

  // ---------------------------------------------------------------- günler
  const ABSURD = {
    KRAVAT: 'Yönetim Kurulu Kararı: Kravat takmayan müşterilerin kredi talepleri kesinlikle REDDEDİLECEKTİR.',
    SAPKA: 'Yönetim Kurulu Kararı: Şapkasının altında ne sakladığı bilinemeyeceğinden, şapkalı müşterilerin kredi talepleri REDDEDİLECEKTİR.',
    GOZLUK: 'Yönetim Kurulu Kararı: Sözleşmedeki küçük yazıları okuyabildikleri için gözlüklü müşterilerin kredi talepleri REDDEDİLECEKTİR.'
  };
  const ABSURD_SHORT = { KRAVAT: 'Kravat takmayana kredi yok', SAPKA: 'Şapkalıya kredi yok', GOZLUK: 'Gözlüklüye kredi yok' };

  const MOR_APP = 'Dijital Dönüşüm Kararı: Tüm nakit çekimlerde Mor-App QR onayı zorunludur; fişinde QR ONAYLI yazmayan çekim REDDEDİLECEKTİR. Papağan dahil evcil hayvanla şubeye giriş yasaktır.';
  const FX_CLOSE = 'Hazine Kararı: Saat 14:00 ve sonrasında gelen döviz talepleri REDDEDİLECEKTİR. Döviz öğleden sonra yorulmaktadır.';
  const FX_CLOSE_AT = 840;
  const FIXED_COSTS = ['Kira', 'Faturalar']; // geri kalan her gider absürttür

  // Sabah genelgesi uzamasın: maddeler birleşik, özel kararlarla birlikte en çok 15.
  const BASE_ITEMS = [
    'Kimliğin son günü bugünse geçerlidir, dünse değildir. Fişteki imza, kimlikteki ve sicildeki imzayla aynı olmalıdır.',
    'Çekilen tutar KULLANILABİLİR bakiyeyi aşamaz. İcra blokesi bakiyede görünür, müşteriye görünmez.',
    'Verilecek nakit kasa odasında (S) makineden geçer, 100’lükler yeniden bantlanır, poşetle tam teslim edilir. Eksiği de fazlası da memurdandır.',
    'Yatırılan deste 100 yapraktır, arkada saydırılır. Eksik yaprak işlemi geçersiz kılar. Sahteye el konur; müşteri kabul ederse yalnız gerçek kısım yatırılır.',
    'Kasadan 200, 100, 50, 20 ve 10 OBD çıkar. 5 ve 1 OBD çekilemez: önce müşteri bilgilendirilir, sonra en yakın 10’a yuvarlanır.'
  ];
  const creditItems = (min) => [
    'Kredi skoru en az ' + min + ' olmalıdır.',
    'Kara listedekine kredi verilmez, borcu yapılandırılmaz; nakit ve döviz serbesttir. Yapılandırmada skor ve kıyafet aranmaz.',
    'Beyan edilen gelir ekstreyle uyuşmalıdır; iade edilen maaş, maaş değildir. Aylık borç ve taksit gerçek gelirin %55’ini aşarsa düşük tutar ya da uzun vade teklif edilir.',
    'Batık projeye, bahis alışkanlığına ve elde çizilmiş belgeye kredi verilmez. Anlatım da çizim de ne kadar güzel olursa olsun.',
    'Kredi, yapılandırma ve döviz ObrukOS kodu olmadan damgalanmaz. Ret de kod ister, gerekçesiz hayır diyemezsiniz.'
  ];
  const FX_ITEM = 'Döviz fişindeki kur, canlı kurdan en çok %2 sapabilir. Miktar × kur, fişteki toplamı vermelidir. Müşterinin bozdurduğu banknota UV tutulur.';
  const MASAK_ITEM = 'MASAK-404: Ekstresinde tekrarlayan 9.900 OBD’lik girişler bulunan müşterinin yatırma işlemi REDDEDİLİR ya da GÜVENLİK’e bildirilir. Tek bir 9.900 suç değildir.';
  const SECURITY_ITEM = 'Tezgâh altındaki GÜVENLİK düğmesi soygun, sahte evrak, kara para ve masaya zarf bırakanlar içindir. Uzun konuşan müşteri için değildir.';

  // Mesaj: [dakika, kanal, gönderen, başlık, metin, etki, teklif]
  const MUDUR = 'Şube Müdürü';
  const mail = (minute, title, text, o) => ({ minute, channel: 'gelen', from: MUDUR, title, text, urgent: false, effect: null, offer: null, ...(o || {}) });
  const fx = (cash, points, auditRisk, reply) => ({ cash, points: { jaharia: 0, ygc: 0, yonetim: 0, ...points }, auditRisk, reply });

  const OFFERS = [
    { from: 'Jaharia · Papağan Hattı', title: 'Genelge fotokopisi', text: 'Mor-App genelgesinin bir fotokopisi lazım. Yayınlamayacağız, sadece yüksek sesle okuyacağız. Kargo bizden.',
      kabul: fx(4500, { jaharia: 10, yonetim: -4 }, 12, 'Aldık. Papağan ezberliyor, vurguları şimdiden iyi.'), red: fx(0, { jaharia: -3 }, 0, 'Peki. Sesimizi biz de kendi kendimize yükseltiriz.'), ihbar: fx(2000, { jaharia: -10, yonetim: 8 }, 0, 'Müdür: Teşekkürler. Fotokopi makinesi sorguya alındı.') },
    { from: 'YGC · Arka Kapı', title: 'Kapı kolu meselesi', text: 'Arka kapının kolu düşmüş. Sen görmemiş ol, biz takılmamış sayalım. Unutkanlığının karşılığı hazır.',
      kabul: fx(8000, { ygc: 10, yonetim: -4 }, 18, 'Kapı açık, sen kapalı. Böyle devam.'), red: fx(0, { ygc: -3 }, 0, 'Tamam kanka. Pencereye bakarız.'), ihbar: fx(2500, { ygc: -10, yonetim: 8 }, 0, 'Müdür: Kapı kolu bulundu, zimmetinize geçirildi.') },
    { from: 'Muhbir (imzasız)', title: 'Müfettiş takvimi', text: 'Müfettişin hangi gün dişçide olduğunu biliyorum. Bilginin bedeli var, dişçininki kadar değil.',
      kabul: fx(-3000, { yonetim: -2 }, -15, 'Perşembe, kanal tedavisi. Rahat ol, o değil.'), red: fx(0, {}, 0, 'Sen bilirsin. Ben zaten yokum.'), ihbar: fx(0, { yonetim: 6 }, 0, 'Müdür: Muhbiri bulduk, müfettişin dişçisiymiş.') },
    { from: 'Jaharia · Hukuk Masası', title: 'Şikâyet kutusu anahtarı', text: 'Şikâyet kutusunun anahtarı sende mi? İçindekileri okuyup sahiplerine geri göndereceğiz. Birilerinin cevap yazması lazım.',
      kabul: fx(3500, { jaharia: 12, yonetim: -5 }, 14, 'Kutudan 2011’den kalma dilekçe çıktı. Sahibi emekli olmuş.'), red: fx(0, { jaharia: -3 }, 0, 'Anladık. Kutu da siz de kapalısınız.'), ihbar: fx(2000, { jaharia: -10, yonetim: 8 }, 0, 'Müdür: Kutu kaldırıldı. Şikâyet bitmiştir.') },
    { from: 'YGC · Hızlı Hat', title: 'Sıra numarası toptan', text: 'Sabah ilk elli sıra numarasını biz alalım, öğlene kadar satarız. Yüzdeni de unutmayız kanka.',
      kabul: fx(9000, { ygc: 12, yonetim: -5 }, 20, 'Numara 1’i sana çerçeveletiyoruz.'), red: fx(0, { ygc: -4 }, 0, 'Peki, sıraya biz de girelim. Vallahi ilk kez.'), ihbar: fx(3000, { ygc: -10, yonetim: 9 }, 0, 'Müdür: Güzel fikirmiş. Numaraları artık biz satıyoruz.') },
    { from: 'Muhbir (imzasız)', title: 'Oksijen payı gerçeği', text: 'Oksijen Kullanım Payı’nın faturası bende. Havalandırma üç yıldır fişte değil. Belgeyi almak ister misin?',
      kabul: fx(-2500, { jaharia: 8, yonetim: -3 }, 5, 'Belge zarfta. Zarf havasız, bilinçli bir tercih.'), red: fx(0, {}, 0, 'Olur. Derin nefes al, ücretli.'), ihbar: fx(1500, { yonetim: 6, jaharia: -4 }, 0, 'Müdür: Fişi taktık, pay iki katına çıktı.') }
  ];
  const offerMail = (day) => {
    const o = OFFERS[(day - 2) % OFFERS.length];
    return mail(640 + (day * 37) % 80, o.title, o.text, { channel: 'sifreli', from: o.from, offer: { kabul: { ...o.kabul }, red: { ...o.red }, ihbar: { ...o.ihbar } } });
  };

  const FIXED_DAYS = {
    1: {
      title: 'Temel Gişe',
      intro: 'Gişe 404’e hoş geldiniz. Önceki memurun eşyaları çekmecededir, kendisi değildir.',
      messages: [
        mail(565, 'Hoş geldin mesajı', 'Aramıza katıldınız, biz bir aileyiz. Aile içi borç verilmez.'),
        mail(700, 'Kalem tasarrufu', 'Gişedeki tükenmez kalemin zinciri 4 cm kısaltıldı. Müşteri kaleme gelsin.', { channel: 'genelge', from: 'Genel Müdürlük' }),
        mail(640, 'Para sayma makinesi', 'Kasa odasındaki makine sıkışırsa tekmelemeyiniz. Tıklayınız. Kendisi kurumun en kıdemli çalışanıdır.'),
        mail(860, 'Doğum günü', 'Bugün doğum günüm. Pasta için kesinti yapıldı. Pasta yapılmadı.')
      ],
      expenses: [['Kira', 12000], ['Faturalar', 7000], ['Ofis Oksijen Kullanım Payı', 4000], ['Zorunlu Müdür Doğum Günü Fonu', 5000]]
    },
    2: {
      title: 'Kredi, Kravat, Papağan',
      intro: 'Kredi masası, kredi memuru kredi çekip gittiği için gişenize bağlanmıştır.',
      messages: [
        mail(560, 'Kredi motoru', 'Kredi & Risk Motoru açıldı. Motor hesaplar, siz imzalarsınız. Sorumluluk alfabetik olarak size düşer.'),
        mail(580, 'Sicil gizliliği', 'Benim numaram olan 99999999999’u ObrukOS’ta sorgulamayınız. Sorgulayan olmuş.'),
        mail(720, 'Kravat hakkında', 'Papyon konusu Yönetim Kurulu’nda görüşülüyor. Üç üye istifa etti.', { channel: 'genelge', from: 'Genel Müdürlük' }),
        mail(870, 'Doğum günü', 'Bugün de doğum günüm. Dünkü provaydı. Katılımınız maaşınızdan alındı.')
      ],
      expenses: [['Kira', 12000], ['Faturalar', 8000], ['Ofis Oksijen Kullanım Payı', 5000], ['Zorunlu Müdür Doğum Günü Fonu', 6000], ['Kravat Denetim Harcı', 4000]]
    },
    3: {
      title: 'Kaos Günü',
      intro: 'Bugün sıradan bir gündür. Bu cümle hukuk servisinin talebiyle eklenmiştir.',
      messages: [
        mail(560, 'Döviz masası', 'Döviz işlemleri açıldı. Kuru Piyasa Monitörü’nden okuyunuz, tavandaki lekeden değil.'),
        mail(575, 'Etik hatırlatması', 'Zarf kabul etmek yasaktır. Kabul edenler zarfın rengini müdürlüğe bildirsin.', { channel: 'genelge', from: 'Genel Müdürlük' }),
        mail(750, 'ACİL: Enflasyon ve kur', 'Enflasyon güncellendi! Minimum kredi skoru 650’ye çıkarıldı, kur da yerinden fırladı! Eski döviz kodları geçersizdir.', { urgent: true, effect: { minScore: 650, fxSpike: 1.4 } }),
        mail(880, 'Sakinlik talimatı', 'Panik yapmayınız. Panik, mesai saatleri dışında ve kendi imkânlarınızla yapılır.')
      ],
      expenses: [['Kira', 13000], ['Faturalar', 9000], ['Ofis Oksijen Kullanım Payı', 7000], ['Zorunlu Müdür Doğum Günü Fonu', 6000], ['Enflasyondan Haberdar Olma Bedeli', 5000]]
    }
  };

  const ENDLESS_TITLES = ['Olağan Olağanüstülük', 'Vadesi Belirsiz Mesai', 'Yapılandırılmış Umut', 'Geçici Kalıcı Dönem', 'Bileşik Yorgunluk', 'Masrafsız Görünen Gün'];
  const ENDLESS_INTROS = [
    'Deneme süreniz dolmuş, sözleşmeniz sizden habersiz yenilenmiştir.',
    'Genel Müdürlük moralinizi ölçtü. Sonuç, kurum ortalamasını düşürdüğü için silindi.',
    'Yıllık izin talebiniz onaylandı. İzin, müdürünüz tarafından kullanılacaktır.',
    'Müşteri memnuniyeti anketi iptal edildi. Müşteriler doldurmaya başlamıştı.'
  ];
  const ENDLESS_MESSAGES = [
    ['Sandalye', 'Sandalyelerin arkalıkları söküldü. Dik duruş, kurumsal duruştur.'],
    ['Eğitim', '“Hayır Demenin Kırk Yolu” semineri var. Katılmam demek, ilk yoldur.'],
    ['Sıramatik', 'Sıramatik eksi numara vermeye başladı. O müşteriler daha önce gelmiş sayılır.'],
    ['Klima', 'Klima kumandası kasaya kilitlendi. Kasanın şifresi klimanın üstünde.'],
    ['Doğum günü', 'Doğum günüm vesilesiyle fon güncellendi. Kaç yaşına girdiğim soruşturma konusudur.'],
    ['Çay', 'İkinci bardak çay artık ihtiyaç kredisi kapsamındadır. Kefil getiriniz.'],
    ['Gülümseme', 'Gülümseme süresi 1,5 saniyeye indirildi. Fazlası samimiyet sayılıyor.'],
    ['Yangın tatbikatı', 'Tatbikat, yangın çıkana kadar ertelendi.'],
    ['Kahve makinesi', 'Kahve makinesi tamir edildi. Artık yalnızca dekont veriyor.'],
    ['Terfi', 'Terfiniz görüşüldü. Görüşme güzel geçti, konu değişti.'],
    ['Gişe camı', 'Cama yumruk atan müşteriye cam bedeli yansıtılamıyor. Size yansıtılabiliyor.'],
    ['Bozuk para', '5 ve 1 OBD’ler tedavülden değil, kasadan kalktı. Bulan olursa müzeye haber versin.'],
    ['Kasa odası', 'Kasa odasında oyalanan memurun müşterisi cama yaklaşıyor. Cam siliniyor, mahcubiyet silinmiyor.'],
    ['Obruk', 'Şubenin önündeki çukur obruk değildir, logodur. Belediyeye bildirmeyiniz.'],
    ['Performans', 'Ayın elemanı yine fotokopi makinesi seçildi. Kendisini tebrik ederiz.']
  ];

  const ABSURD_CYCLE = ['SAPKA', 'GOZLUK', 'KRAVAT']; // 4. günden itibaren

  function normDay(day) { return Math.max(1, Math.floor(Number(day) || 1)); }

  function getDay(dayIn) {
    const day = normDay(dayIn);
    const ms = DAY_ONE + (day - 1) * DAY_MS;
    const dateISO = isoOf(ms);
    const d = new Date(ms);
    const dateText = d.getUTCDate() + ' ' + MONTHS[d.getUTCMonth()] + ' ' + d.getUTCFullYear() + ', ' + WEEKDAYS[d.getUTCDay()];
    const e = day - 4;
    const absurdId = day === 1 ? null : day <= 3 ? 'KRAVAT' : ABSURD_CYCLE[e % 3];
    const morApp = day % 3 === 2;
    const fxCloseAt = day >= 4 && day % 3 === 1 ? FX_CLOSE_AT : null;
    const minScore = day === 1 ? null : day <= 3 ? 500 : Math.min(750, 650 + 25 * Math.floor(e / 2));
    let title, intro, messages, expenses;

    if (day <= 3) {
      const f = FIXED_DAYS[day];
      title = f.title;
      intro = f.intro;
      messages = f.messages.map((m) => ({ ...m, effect: m.effect ? { ...m.effect } : null }));
      expenses = f.expenses.map(([label, amount]) => ({ label, amount }));
    } else {
      title = ENDLESS_TITLES[e % ENDLESS_TITLES.length];
      intro = ENDLESS_INTROS[e % ENDLESS_INTROS.length];
      const n = ENDLESS_MESSAGES.length;
      messages = [575, 730, 885].map((minute, i) => {
        const m = ENDLESS_MESSAGES[(e * 3 + i) % n];
        return mail(minute, m[0], m[1], i === 1 ? { channel: 'genelge', from: 'Genel Müdürlük' } : null);
      });
      if (day % 3 === 0) {
        const raised = minScore + 50;
        messages.push(mail(750, 'ACİL: Enflasyon ve kur', 'Enflasyon kendini aştı! Minimum kredi skoru ' + raised + ' oldu, kur da peşinden koştu!',
          { urgent: true, effect: { minScore: raised, fxSpike: [1.25, 1.35, 1.5][e % 3] } }));
      }
      if (day >= 5 && day % 4 === 1) {
        messages.push(mail(810, 'HATA 503', 'ObrukOS sunucusu mola verdi. Sonraki 2 müşteride hesap makinenizle ve vicdanınızla idare ediniz.', { from: 'Bilgi İşlem', urgent: true, effect: { outage503: 2 } }));
      }
      expenses = [
        { label: 'Kira', amount: 14000 + 1000 * Math.floor((e + 1) / 2) },
        { label: 'Faturalar', amount: 9500 + 1000 * Math.floor((e + 1) / 3) },
        { label: 'Ofis Oksijen Kullanım Payı', amount: 7000 + 1000 * Math.floor((e + 1) / 4) },
        { label: 'Zorunlu Müdür Doğum Günü Fonu', amount: 6500 + 1000 * Math.floor((e + 1) / 5) },
        { label: ['Sandalye Aşınma Payı', 'Sıra Fişi İsraf Cezası', 'Umut Vergisi', 'Çay Ocağı Amortisman Payı', 'Kesinti Hesaplama Bedeli'][e % 5], amount: 5000 }
      ];
    }
    if (day >= 2) messages.push(offerMail(day));
    messages.sort((a, b) => a.minute - b.minute);
    messages = messages.map((m, i) => ({ id: 'g' + day + '-m' + (i + 1), ...m }));

    const absurd = absurdId ? { id: absurdId, text: ABSURD[absurdId] } : null;
    expenses.forEach((x) => { x.absurd = !FIXED_COSTS.includes(x.label); });
    const items = BASE_ITEMS.slice();
    if (minScore !== null) items.push(...creditItems(minScore));
    if (day >= 3) items.push(FX_ITEM);
    if (day >= 4) items.push(MASAK_ITEM);
    items.push(SECURITY_ITEM);

    const types = ['cekme', 'yatirma'];
    if (day >= 2) types.push('kredi');
    if (day >= 3) types.push('doviz');
    return {
      day, title, dateISO, dateText,
      rules: { day, dateISO, types, minScore, absurd, morApp, fxCloseAt },
      circular: { title: 'GÜNLÜK GENELGE No: 2026/' + (113 + day), intro, items, absurd: absurd ? absurd.text : null, morApp: morApp ? MOR_APP : null, fxClose: fxCloseAt ? FX_CLOSE : null },
      messages, expenses
    };
  }

  // ---------------------------------------------------------------- kur
  const FX_BASE = {
    LAV: { name: 'Lav Doları', base: 42.5, vol: 0.006, drift: 0.012, phase: 0.4 },
    EUK: { name: 'Eurokrat', base: 49.2, vol: 0.007, drift: 0.011, phase: 2.1 },
    MAG: { name: 'Magma Kronu', base: 6.4, vol: 0.008, drift: 0.016, phase: 4.3 }
  };
  const round2 = (n) => Math.round(n * 100) / 100;

  function getFx(dayIn) {
    const day = normDay(dayIn), out = {};
    Object.keys(FX_BASE).forEach((cur) => {
      const b = FX_BASE[cur];
      out[cur] = { name: b.name, base: round2(b.base * (1 + b.drift * (day - 1))), vol: b.vol };
    });
    return out;
  }
  // Belirlenimci, yumuşak dalga: sapma hiçbir an vol'ü (en çok %0,8) aşmaz.
  function fxRate(dayIn, cur, minute, spike) {
    const day = normDay(dayIn), b = getFx(day)[cur], p = FX_BASE[cur].phase + day * 1.7;
    const wave = 0.7 * Math.sin(minute / 47 + p) + 0.3 * Math.sin(minute / 13 + p * 2);
    return round2(b.base * (spike || 1) * (1 + b.vol * wave));
  }

  function getRates(dayIn, rules) {
    const day = normDay(dayIn);
    const r = rules || getDay(day).rules;
    return [
      { label: 'Aylık kredi faizi', value: day === 1 ? 'Kredi masası kapalı' : '%' + (FVD.Finance.monthlyRate(day) * 100).toFixed(1).replace('.', ',') },
      { label: 'Mevduat faizi', value: 'Sembolik' },
      { label: 'Asgari kredi skoru', value: r.minScore == null ? 'Kredi masası kapalı' : String(r.minScore) },
      { label: 'Kıyafet şartı', value: r.absurd ? ABSURD_SHORT[r.absurd.id] : 'Bugün yok' },
      { label: 'Mor-App QR', value: r.morApp ? 'Nakit çekimde zorunlu' : 'Bugün aranmıyor' },
      { label: 'Döviz masası', value: day < 3 ? 'Kapalı' : r.fxCloseAt ? '14:00’e kadar' : 'Açık' },
      { label: 'Dosya masrafı', value: formatTL(1250 + day * 175) },
      { label: 'Dosyanın kendisi', value: formatTL(90 + day * 10) },
      { label: 'Ekmek (gayriresmî enflasyon)', value: formatTL(Math.min(80, 50 + day * 2)) },
      { label: 'Bugünün tarihi', value: isoToText(r.dateISO) }
    ];
  }

  function getGuide(dayIn) {
    const day = normDay(dayIn);
    const guide = [
      { title: 'Nakit çekme', steps: ['Kimlik tarihi ve imzalar tutsun. ObrukOS › Profil’de kullanılabilir bakiye yetsin.', 'Sorun varsa kasaya hiç gitme: Damga çekmecesi (D) › REDDET.', 'Sorun yoksa S ile kasa odasına dön, hedef tutarı kâğıt poşette hazırla.', 'Poşetle öne dön (S), ONAYLA damgasını al (1), fişe bas. Eksik de fazla da senden kesilir.'] },
      { title: 'Nakit yatırma', steps: ['Kimlik tarihi ve imzaya bak.', 'Masadaki UV fenerini (U) yak: sahte, tek yaprak da olabilir bütün deste de.', 'Kasa odasında (S) destelerin bandını sök, makinede saydır: 100 yapraktan azı eksiktir, REDDET.', 'Bir kısmı sahteyse müşteriye kalan tutarı sor: kabul ederse ONAYLA, vazgeçerse REDDET, zarf uzatırsa GÜVENLİK.', 'Standart makine sahteyi görmez, bazen de sıkışır. Tıkla, açılır.'].concat(day >= 4 ? ['Ekstrede tekrarlayan 9.900’lük girişler varsa REDDET ya da GÜVENLİK.'] : [], 'Temizse ONAYLA.') },
      { title: 'Kasa odası', steps: ['1 deste = 100 yaprak: 200’lük deste 20.000, 100’lük 10.000, 50’lik 5.000, 20’lik 2.000, 10’luk 1.000 OBD.', 'Sürükle: deste raftan tezgâha. Bandını tutup çek, açık yığını makineye bırak.', 'Sayılan 100’lük yığına KAĞIT BANT sürükle. 100 yapraktan azına bant gerekmez.', 'Hepsini kâğıt poşete at. Fazlayı rafa geri sürükle.', 'ObrukOS’ta zaman durur, kasada durmaz: müşteri arkanda bekliyor.', '5 ya da 1 OBD isteyeni önce gişede bilgilendir, sonra yuvarla.', 'Kredi fişinde ELDEN satırı varsa o tutarı da buradan hazırla.'] },
      { title: '⚑ Kanıt eşleştirme', steps: ['Şüpheli alanın yanındaki ⚑ işaretine bas.', 'Süresi dolmuş kimlik gibi tek başına açık hatalar hemen kanıt olur.', 'Çelişkilerde iki alanı da işaretle: örneğin beyan gelir ve ekstredeki iade.', 'Kanıt, ret gerekçesini güçlendirir ve gişede yüzleşme açar.'] }
    ];
    if (day >= 2) {
      guide.push(
        { title: 'Kredi', steps: ['Gişede sor: para ne için, taksit nasıl ödenecek?', 'Profil: skor, kara liste, borç. Ekstre: maaş gerçek mi?', 'Kredi Motoru: DTI %42’ye kadar rahat, %55 üstü batık.', 'Kod üret (KRD, CT, UP ya da RED), gişeye dön, damgala. ELDEN satırı varsa önce kasa odası.'] },
        { title: 'Karşı teklif', steps: ['Gelir gerçek ama taksit ağırsa tutarı düşür ya da vadeyi uzat.', 'OBR-CT kodu üret, gişede TEKLİFİ SUN.', 'Müşteri kabul ederse fiş yenilenir: ONAYLA.', 'Batık projeye karşı teklif yapma, o yine batar.'] },
        { title: 'Borç yapılandırma', steps: ['Kimlik, imza, kara liste ve ödeme gücüne bak.', 'Skor ve kıyafet aranmaz.', 'Vadeyi uzatmak taksiti düşürür. ObrukOS kodu gerekir.'] },
        { title: 'Gerekçeli ret', steps: ['Gerçek hatayı bul.', 'Kredi Motoru’nda ona uyan gerekçeyi seç.', 'Yanlış gerekçe ilkinde ' + formatK(ECON.wrongReasonFine) + ', sonra ihtardır.'] }
      );
    }
    if (day >= 3) {
      guide.push({ title: 'Döviz', steps: ['Fişteki kuru Kur Monitörü’yle karşılaştır: en çok %2 fark.', 'Miktar × kur = toplam mı, hesapla.', 'Müşteri döviz bozduruyorsa banknotlara UV fenerini tut.', 'OBR-DVZ kodu üret. Kur sıçrarsa kodu yenile.'] });
    }
    guide.push({ title: 'Soygun notu', steps: ['Fiş yerine tehdit notu geldiyse tezgâh altındaki GÜVENLİK düğmesi.', 'ObrukOS ve kasa odası kapanır; istersen önce oyala, ödül artar.'] });
    return guide;
  }

  // ---------------------------------------------------------------- metin havuzları
  const NAMES = [
    ['Nurettin', 'e'], ['Hikmet', 'e'], ['Şükrü', 'e'], ['Cevdet', 'e'], ['Orhan', 'e'], ['Tuncay', 'e'], ['Sabri', 'e'],
    ['Rıfat', 'e'], ['İlhan', 'e'], ['Volkan', 'e'], ['Barış', 'e'], ['Emre', 'e'], ['Kaan', 'e'], ['Ferit', 'e'], ['Yılmaz', 'e'],
    ['Nermin', 'k'], ['Şaziye', 'k'], ['Gülten', 'k'], ['Perihan', 'k'], ['Müjgan', 'k'], ['Aysel', 'k'], ['Zeynep', 'k'],
    ['Elif', 'k'], ['Selin', 'k'], ['İpek', 'k'], ['Çiğdem', 'k'], ['Oya', 'k'], ['Hatice', 'k'], ['Derya', 'k'], ['Sevgi', 'k']
  ];
  const SURNAMES = [
    'Kefiloğlu', 'Taksitçi', 'Vadeli', 'Sırabekler', 'Dekontoğlu', 'Bordrolu', 'Ayınsonu', 'Kuruşçu', 'Zamgeldi', 'Emekliöz',
    'Faturacı', 'Makbuzcu', 'Yarınöder', 'Bozukpara', 'Veresiyeci', 'Kirazoğlu', 'Asgarioğlu', 'Peşinat', 'Köseler', 'Tasarruf',
    'Haftabaşı', 'Pulcu', 'Dosyacı', 'Kumbaracı', 'Altıntepe', 'Çeyrekçi', 'Avanslı', 'Kontörlü', 'Ekstreci', 'Demirkasa'
  ];

  // Konuşma, işlem türünden fazlasını ele vermez: {tutar} fişten gelir.
  const GREET = {
    cekme: [
      'İyi günler. {tutar} çekeceğim. Ev sahibi enflasyonu benden önce öğreniyor.',
      'Sıra numaram 846’ydı, ekranda 12 yazıyordu. Buradayım işte. Para çekeceğim.',
      'Paramı çekecektim. Bankamatik beni size yönlendirdi, küsmüş gibiydi.',
      '{tutar} lazım. Market alışverişi. Tamamı değil, giriş kısmı.',
      'Kendi paramı istemeye geldim. Nedense özür dileyesim geliyor.',
      'Çekim yapacağım. Apartman aidatı döviz gibi, ama daha istikrarlı artıyor.',
      'Hesabımdan {tutar} alayım. Hesap işletim ücretine yetişmeden.',
      'Okul servisi, okuldan pahalı oldu. Çekim yapacağım.',
      'Para çekeceğim. Mobil uygulama “şubeye gidin” dedi, şube “uygulamaya girin” diyor.',
      'Düğün var, çeyrek takacaktım. {tutar} çekip gramın fotoğrafını takacağım.',
      'Merhaba, {tutar} çekeceğim. Neden diye sormayın, ben de kendime sormuyorum.',
      'Tesisatçı geldi, musluğa baktı, “vah vah” dedi. Para çekmem gerekiyor.',
      'Öğle aramdayım. Yani işten çıkarılmama on dört dakika var. Çekim yapacağım.',
      'Paramı bir görmek istiyorum. Ekranda çok solgun duruyordu.',
      'Çekim. Kombi bakımı yapıldı, şimdi kombiciye bakım gerekiyor.',
      'Beklerken iki kişiyle tanıştım, biriyle helalleştim. {tutar} çekecektim.',
      '{tutar} rica edeyim. Yastık altına koyacağım, orası en azından masraf almıyor.',
      'Kasap borcunu kapatacağım. Eti göremedik ama borcu duruyor. Çekim lütfen.',
      '{tutar} alacağım. Mümkünse deste olsun, kendimi filmde hissedeyim.',
      'Ekmek kaç para oldu, gördünüz mü? {tutar} verin, yanına peynir de düşünüyorum.',
      '{tutar} çekeceğim. Arkada sayarken ses çıkarın, içim rahat etsin.'
    ],
    yatirma: [
      'Hesabıma {tutar} yatıracağım. Şimdiden vedalaştım.',
      'Para yatırmaya geldim. Evde durunca harcanıyor, burada kesiliyor.',
      'Kumbarayı kırdık. Çocuk ağladı, ben ondan çok ağladım. Yatırma yapacağım.',
      'Şunu hesaba geçelim. Yarın otomatik ödeme var, akşama yine yabancıyız.',
      '{tutar} yatıracağım. Faizle ne olur diye hesapladım: yarım ekmek, bayat.',
      'İyi günler, yatırma. Bozuk da vardı, onu otopark istedi.',
      'Ayın birikimi bu. Lütfen gülmeyin, sırada zaten güldüler.',
      'Pazardan geliyorum, kalan parayı yatırayım. Kaldığına kimse inanmadı.',
      'Hesabım eksiye düşmesin diye {tutar} getirdim. Nöbetleşe bakıyoruz.',
      'Yatırma yapacağım. Üç saat bekledim, para bu arada değer kaybetti.',
      'Teyzem gün parasını bana emanet etti. Bana güvenmiyor, dekont istiyor.',
      'Bunu yatıralım. Tatil fonu. Tatil dediğim, fatura gelmeyen bir hafta sonu.',
      'Dolmuş paralarını topladım, {tutar} etti. Hepsi elden ele geldi.',
      'Emeklilik için biriktiriyorum. Bu gidişle torunum emekli olur.',
      'Para yatıracağım. Bankamatik parayı aldı, düşündü, geri verdi.',
      'Hesaba {tutar} koyalım. İçeride yalnız kalmış, sesi yankı yapıyor.',
      'Yatırma işlemi. Dekontu iki nüsha alayım, birini çerçeveletiyorum.',
      'Eski telefonu sattım, taksiti duruyor. Parasını yatıracağım.',
      '{tutar} getirdim. Destelerin bandını ben yapıştırdım, elim titredi biraz.',
      'Yatırma. Cüzdana sığmıyor artık, poşetle geziyorum. Değeri değil, hacmi arttı.',
      'Şu desteleri yatıralım. Evde saydık, herkes başka sayı buldu, ortalamasını yazdım.'
    ],
    dovizAl: [
      '{miktar} alacağım. Yastık altı eski modaymış, yastık üstüne koyacağım.',
      'Döviz alacağım: {miktar}. Ben alınca düşüyor, ülkeye hizmet ediyorum.',
      'İyi günler, {miktar} alayım. Yurt dışına çıkmıyorum, parayı çıkarıyorum.',
      '{miktar} lazım. Oğlan yurt dışında okuyor, biz burada hesaplıyoruz.',
      'Biraz döviz alacağım, {miktar}. Kuru sordum, herkes derin bir nefes aldı.',
      '{miktar} alacağım. Kira sözleşmesi Türkçe ama ruhu yabancı.',
      'Döviz alacaktım. {miktar}. Dün alsaydım diye başlayan cümleyi evde kurdum.',
      '{miktar} rica edeyim. Tatile değil, internetten vida alacağım.',
      'Kayınpeder “döviz al” dedi, {miktar} alıyorum. Zarar ederse aile meselesi.'
    ],
    dovizSat: [
      '{miktar} bozduracağım. Ayrılmak zor, birlikte çok şey atlattık.',
      'Döviz bozduracağım, {miktar}. Kirayı bu kez o ödeyecek.',
      'Gurbetçi dayım bıraktı: {miktar}. Bozduralım, dayım duymasın.',
      '{miktar} bozdurayım. Yükselince kıyamadım, düşünce korktum, şimdi karnım aç.',
      'Şu {miktar} Obruk parası olsun. Bir an için kendimi zengin hissedeceğim.',
      'Kitap arasında {miktar} buldum. Kitabı da okusam iyiydi. Bozduracağım.',
      '{miktar} var elimde, bozduracağım. Turist bahşiş bıraktı, şaşkınlıkla koştum.',
      'Düğünden kalan {miktar}. Takan belli değil, bozdurunca hiç belli olmaz.',
      'Bozduracağım, {miktar}. Marketin kasası kabul etmedi, kasiyer duygulandı.'
    ]
  };

  // Kredi konuşması fişteki amaçla eşleşir.
  const LOANS = [
    ['Önceki kredinin taksiti', 'Kredi istiyorum. Öbür kredinin taksiti için. Öbürü de bir öncekinin.'],
    ['Buzdolabı içi', 'Buzdolabını taksitle almıştım. Şimdi içi için kredi lazım.'],
    ['Düğün salonu', 'Evleniyoruz. Salon saatlik, borç ömürlük. Kredi başvurusu yapacağım.'],
    ['Araç muayenesi', 'Araba muayeneden geçsin diye kredi istiyorum. Arabadan pahalı ama prensip meselesi.'],
    ['Kira depozitosu', 'Ev sahibi altı kira depozito istedi. Yedincisi iyi niyet göstergesiymiş.'],
    ['Diş tedavisi', 'Dişçi ağzıma baktı, bana bir ev fiyatı söyledi. Kredi alacağım.'],
    ['Zeytinyağı (5 litre)', 'Zeytinyağı alacağım. Beş litrelik. Kefil de getirebilirim.'],
    ['Okul kaydı ve bağış', 'Okul ücretsizmiş, bağış mecburiymiş. Kredi başvurusuna geldim.'],
    ['Kafe açılışı', 'Kafe açacağım. Mahallede on dört tane var, demek ki tutuyor.'],
    ['Kombi değişimi', 'Kombi öldü. Cenazesi de masraflı çıktı. Kredi istiyorum.'],
    ['Telefon', 'Telefon alacağım. Vergisini de alırsam telefon hediye geliyor.'],
    ['Tatil (iki gece)', 'Tatile çıkacağız. İki gece konaklama, gerisi vade. Oda deniz görmüyor.'],
    ['Sünnet organizasyonu', 'Oğlana sünnet yapacağız. En çok ben gerginim, kredi başvurusu bu.'],
    ['Dosya masrafı', 'Başka bankadan kredi çıktı. Dosya masrafını ödemek için kredi istiyorum.'],
    ['Kentsel dönüşüm payı', 'Bina yenileniyor. Biz çıktık, müteahhit de çıktı. Kredi lazım.'],
    ['Üniversite yurdu', 'Kızım üniversiteyi kazandı. Sevincimiz yurt fiyatına kadar sürdü.'],
    ['Avukat ücreti', 'Haklı olduğum bir dava var. Haklı çıkmak için kredi gerekiyor.'],
    ['Kedi ameliyatı', 'Kedi için kredi istiyorum. Kendisi borcu üstlenmiyor, sordum.'],
    ['Koltuk takımı', 'Koltuk takımı alacağız. Eskisi misafirden saklanıyordu. Vade uzun olsun.'],
    ['Aidat borcu', 'Apartman yöneticisi adımı asansöre astı. Aidat için kredi istiyorum.'],
    ['Motorlu kurye başlangıcı', 'Kurye olacağım. Motor için kredi, mont için ayrıca geleceğim.']
  ];

  const REPLY_OK = {
    cekme: [
      'Teşekkürler. Saymayacağım, moralim bozulmasın.',
      'Sağ olun. Kapıya varana kadar zenginim.',
      'Bu kadar kolay mıydı? Bir yerde hata var gibi geldi.',
      'Allah razı olsun. Masrafını söylemeyin, dekontta görürüm.',
      'Oh be. Ev sahibine selamınızı söylerim.',
      'Kendi paramı aldım, piyango çıkmış gibi oldum.',
      'Teşekkürler, arkadakiler alkışlasa yeridir.',
      'Sağ olun. Yarın yine gelirim, sıramı şimdiden alayım.'
    ],
    yatirma: [
      'Teşekkürler. İyi bakın ona.',
      'Hayırlısı. Gözüm arkada kalmasın.',
      'Dekontu alayım, akşam ailecek bakacağız.',
      'Oldu mu? İçim hem rahatladı hem boşaldı.',
      'Sağ olun. Faizi gelince haber edersiniz, duymam yoksa.',
      'Teşekkürler. Artık ben de mudiyim, annem görse.',
      'Tamamdır. Otomatik ödeme bunu birazdan bulur.',
      'Eyvallah. Hesap bir süre artıda dursun, alışsın.'
    ],
    kredi: [
      'Çıktı mı? Sevindim, sanırım. Faizi sonra düşünürüm.',
      'Çok teşekkürler! Torunlarım da teşekkür edecek, ödedikçe.',
      'Onaylandı mı? Aileye borçla dönüyorum!',
      'Harika. Şimdi bunun taksiti için de bir form alayım.',
      'Sağ olun. Son taksitte görüşürüz, yaşlanmış oluruz.',
      'İmzaladığım sayfaları okumadım, bilginiz olsun.',
      'Bu kadar parayı ilk kez görüyorum. Son kez de olabilir.',
      'Allah tamamına erdirsin. Taksitlerin yani.'
    ],
    doviz: [
      'Teşekkürler. Dışarı çıkana kadar kur değişmese bari.',
      'Oldu mu? Koşarak çıkıyorum, arkamdan düşmesin.',
      'Sağ olun. Artık ben de piyasa takip ediyorum, uykum bitti.',
      'Eyvallah. Eşime kuru değil, sonucu söylerim.',
      'Güzel. Bir de bunun pişmanlığı için form var mı?',
      'Teşekkürler. Yarın tersini yapmaya gelirim.',
      'Helal hoş olsun. Komisyonu dekontta görüp ağlarım.',
      'Tamamdır. Ekonomist oğluma haber vereyim, çok kızacak.'
    ]
  };
  const REPLY_NO = [
    'Üç saat bekledim. Üç dakikada reddedildim. Verimliymişsiniz.',
    'Peki. Bir de çağrı merkezini arayıp oradan reddedileyim.',
    'Müdürünüzle görüşmek istiyorum. O da mı sırada?',
    'Şikâyet kutusu nerede? Dolu mu? Anladım.',
    'Olur öyle. Zaten güzel başlamıştı gün, şüphelenmiştim.',
    'Bunu internette yazacağım. Bir yıldız. Kalemi de aldım.',
    'Gerekçeyi yazılı alabilir miyim? Duvara asacağım.',
    'Sizin de elinizde değil tabii. Hiç kimsenin elinde değil.',
    'Karşı bankaya gidiyorum. Orası da sizinmiş, değil mi?',
    'Tamam, bağırmıyorum. İçimden bağırıyorum.',
    'Reklamda “yanınızdayız” diyordunuz. Hangi yanım?',
    'Yarın yine gelirim. Belki vardiya değişir.',
    'Bir çay içseydik bari. O da mı masraflı?',
    'Annem demişti, bankaya aç karnına gitme diye.',
    'Ret için de masraf alıyor musunuz? Sormamış olayım.',
    'Sıra numaramı geri verin, hatıra kalsın.',
    'Anladım. Anlamadım ama anladım.',
    'Beni reddeden üçüncü kurumsunuz bu hafta. Bronz madalya.'
  ];
  const REPLY_SEC = [
    'Güvenlik mi? Ben sadece sıramı bekledim!',
    'Kolumu bırakın, kendim çıkarım. Kapı itilecek mi, çekilecek mi?',
    'Bütün şube bakıyor. Keşke daha iyi ayakkabı giyseydim.',
    'Avukatımı arayacağım. Avukatım yok. Dayımı arayacağım.',
    'Bunca yıl müşterinizim, ilk kez biri benimle ilgilendi.',
    'Tamam çıkıyorum, ama anketi dolduracağım!',
    'Güvenlik görevlisi komşum, akşam çok ayıp olacak.',
    'Yanlış anladınız! Ya da doğru anladınız, bilmiyorum.',
    'Beni atıyorsunuz ama kampanya mesajlarınız sürecek, biliyorum.',
    'Durun, kalemin zinciri paltoma takıldı!',
    'Dışarıda sıra numaram geçerli olacak mı?',
    'İlk kez bir bankadan hızlı çıkıyorum.'
  ];

  const REMARKS = [
    'Şube kalemini 2019’da ödünç aldı. Takipte.',
    'Kampanya mesajlarına “teşekkürler, siz de” yazıyor.',
    'Çağrı merkezinde 41 dakika bekledi, melodiyi ezberledi.',
    'Şifresi doğum tarihi. Bunu bütün şube biliyor.',
    'Hesap açılışında verilen ajandayı hâlâ kullanıyor.',
    'Kredi kartı teklifini 27 kez reddetti. Israr sürüyor.',
    'Dekontları tarih sırasıyla saklıyor. Tehlikeli olabilir.',
    'Bayramda şubeye çikolata getirdi. Müdür teslim aldı.',
    'Sözleşmenin 14. sayfasını soran tek müşteri.',
    'Mobil uygulamaya bir yıldız verdi. Gerekçesi haklı bulundu.',
    'Acil durum kişisi olarak bankamızı yazdırmış.',
    'Sigorta satıldı. Haberi yok.',
    'Kumbara talep etti. Stokta umut kaldığı bildirildi.',
    'Adresi üç kez değişti, borcu hiç şaşırmadı.',
    'Sıra beklerken roman bitirdi. İkinci cildini soruyor.',
    'Fotokopisinin fotokopisi arşivde mevcut.',
    'Memnuniyet anketinde “kararsızım”a iki kez basmış.',
    'Faks numarası bıraktı. Kendisinden çekiniyoruz.',
    'Hesap özetini şiir gibi okuduğu tespit edildi.',
    'Kefil arıyor. Kefilleri de onu arıyor.'
  ];
  const BLACK_REMARKS = [
    'Kefili kefilini, kefilinin kefili bizi arıyor.',
    'Üç bankada takipte, dördüncüde sadakat puanı var.',
    'İcra memuruyla bayramlaşıyor.',
    'Taksit kelimesini duyunca adres değiştiriyor.',
    'Protestolu senetlerini albüm yapmış.'
  ];

  const BORCSUZ = {
    name: 'Bay Borçsuz', tcNo: '11111111111',
    visits: [
      { greeting: 'Bay Borçsuz ben. Hiç borcum yok, çünkü hiç vermediler. Kimliğim yeni çıktı, elinize boya bulaşabilir.', purpose: 'İlk borcum', amount: 5000000, expiry: '2099-12-31', onay: 'Verdiniz mi? Durun, bu kısmı hiç çalışmamıştım.', red: 'Mavi kalemim bitmişti, ondan oldu. Yarın gelirim.' },
      { greeting: 'Merhaba, tanışmıyoruz. Dün gelen Bay Borçsuz başka bir Bay Borçsuz’du. Bu seferki belgeler orijinal pastel.', purpose: 'Pastel boya (48’li)', amount: 7500000, expiry: '2147-01-01', onay: 'Gerçekten mi? Kırk sekizli takımı alıyorum o zaman!', red: 'Memur Bey, siz sanattan anlamıyorsunuz.' },
      { greeting: 'Yine ben. Bu kez kimliği cetvelle çizdim. Noter de çizdim, istersen onu da getireyim.', purpose: 'Cetvel masrafı', amount: 9000000, expiry: '2222-02-22', onay: 'Cetvel işe yaradı! Noterime haber vereyim.', red: 'Cetvel de mi yetmedi? Pergele geçiyorum.' },
      { greeting: 'Bay Borçsuz. Beni hatırlamanız gerekmiyor, kimlikte yazıyor. Yanlış yazdıysam söyleyin, silgim yanımda.', purpose: 'Silgi ve genel giderler', amount: 9999999, expiry: '3000-01-01', onay: 'Artık borçluyum. Soyadımı değiştirmem gerekecek!', red: 'Haklısınız, burnumu ben de beğenmemiştim.' },
      { greeting: 'Kredi komitesi kararıyla geldim. Komiteyi de ben çizdim, beş kişiler, hepsi olumlu.', purpose: 'Komite huzur hakkı', amount: 8800000, expiry: '2500-05-05', onay: 'Komite adına teşekkür ederim. Çok duygulandılar.', red: 'Komiteye bunu nasıl çizeceğim ben şimdi?' }
    ],
    guvenlik: 'Dikkat edin, kimliğim ıslak! Çerçeveletecektim onu!'
  };

  const RICH = [
    { name: 'Berkcan Holdingzade', greeting: 'Merhaba canım. Kredi alacağım. Normalde bankayı alırdık ama babam “bu hafta alma” dedi.', purpose: 'Yata küçük yat', text: 'Ekranda can sıkıcı bir şey görebilirsin. Bu zarfta da can açıcı {k} var. Hangisine bakacağına sen karar ver.' },
    { name: 'Tansel İhaleci', greeting: 'İyi günler. Köprü yapıyorum, kredi lazım. Nehir henüz kesinleşmedi.', purpose: 'Köprü (nehirsiz)', text: 'Sicilimdeki o ibare bir yazım hatası. Düzeltme ücreti olarak {k} bırakıyorum. Makbuz istemem, sen de isteme.' },
    { name: 'Rezzan Rezidans', greeting: 'Kredi başvurusu. Hızlı olalım, şoförüm ikinci sırada, helikopterim üçüncü sırada bekliyor.', purpose: 'Göl manzarası (gölle)', text: 'Müdürünle golf oynuyoruz, hep o kazanıyor, anlarsın. Şu {k} senin için. Listeye bakmadan damgayı vur.' },
    { name: 'Alpagut Teşvikoğlu', greeting: 'Fabrika kuracağım, kredi istiyorum. Ne üreteceğimizi teşvik çıkınca belirleyeceğiz.', purpose: 'Fabrika (tabelası)', text: 'Ben bu parayı geri öderim diyemem, yalan olur. Ama sana peşin {k} öderim. Dürüstlük önemli.' }
  ];
  const RICH_REPLIES = {
    onay: ['Güzel. Seni sevdim, adını sormayacağım.', 'Bak, istenince oluyormuş. Hoşça kal canım.', 'Harika. Bu görüşme hiç olmadı, dekontu da at.'],
    red: ['Beni mi reddettin? Bunu yemekte anlatacağım, çok gülecekler.', 'Peki. Yarın bu şubeyi otopark yaparız.', 'Dürüst memur ha? Müzeye koyarlar seni.'],
    guvenlik: ['Güvenlik mi? O güvenlik şirketi benim!', 'Kolumu çekiştirmeyin, bu ceket sizin şubeden pahalı.', 'Avukatlarım gelsin. Hepsi. Otobüsle geliyorlar.']
  };

  const ROBBERS = [
    { note: 'KASADAKİ PARALARI VER, SİLAHIM VAR (GALİBA)', greeting: 'Şey… Bunu okur musunuz? İçinizden okuyun, yazım biraz kötü.', onay: 'Verdiniz mi cidden? Poşetiniz var mı, hiç hazırlıklı gelmedim.', red: 'Olmaz mı? Peki, kusura bakmayın. Sırayı da boşuna aldım.', guvenlik: 'Teslim oluyorum! Silah muzdu! Potasyum için taşıyorum!' },
    { note: 'BU BİR SOYGUNDUR. BOZUK PARA İSTEMİYORUM, CEBİM DELİK', greeting: 'İyi günler, kâğıtta her şey yazıyor. Arkasında alışveriş listesi var, orası değil.', onay: 'Teşekkür ederim! Beş yıldız vereceğim size!', red: 'Tamam, karşı bankaya sorayım. Orada masraf var mı?', guvenlik: 'Durun, sıra numaram var! Yasal olarak sıradayım!' },
    { note: 'PARALARI ÇANTAYA KOY. ÇANTAYI EVDE UNUTTUM. SEN BUL', greeting: 'Merhaba. Konuşmayacağım, sesimden tanınırım. Kâğıdı okuyun lütfen.', onay: 'Çantası da sizden mi? Gerçekten yanımdaymışsınız.', red: 'Haklısınız, çantasız olmazdı. Hazırlanıp geleyim.', guvenlik: 'Ama ben taksitle soyacaktım! On iki ay!' },
    { note: 'KIMILDAMA! KASAYI BOŞALT! (LÜTFEN) (ACELESİ YOK)', greeting: 'Kolay gelsin. Şu notu bıraksam? İlk günüm, siz de yeni gibisiniz.', onay: 'İlk günümde oldu! Annemi arayabilir miyim?', red: 'Peki. İlk iş görüşmem de böyle bitmişti.', guvenlik: 'Lütfen yazmıştım ama! Parantez içinde!' }
  ];

  // ---------------------------------------------------------------- ekstre ve sicil havuzu
  const EMPLOYERS = [
    'Kılıf Dünyası', 'Halı Yıkama Ltd.', 'Mutlu Mobilya', 'Özel Şifa Polikliniği', 'Belediye İkmal', 'Yıldız Matbaa', 'Dönence Turizm', 'Üç Kardeşler Nakliyat',
    'Bereket Unlu Mamuller', 'Güven Asansör', 'Kuzey Plastik', 'Derman Eczanesi', 'Çınar Dershanesi', 'Poyraz Klima', 'Merkez Oto Yıkama', 'Kardelen Tekstil'
  ];
  // [tür, açıklama, en az, en çok]; eksi: çıkış. Ekmeğin 50-80 OBD olduğu bir dünya.
  const LEDGER_POOL = [
    ['KART', 'Market · poşet dahil', -4600, -900], ['KART', 'Market · yalnız poşet', -40, -20], ['KART', 'Eczane · tansiyon ve faturası', -1800, -350],
    ['FAST', 'Apartman aidatı (asansör bozuk)', -2400, -1200], ['KART', 'Spor salonu · yıllık, gidilmedi', -2900, -1600], ['KART', 'Dizi platformu · unutulmuş abonelik', -480, -240],
    ['KART', 'Kahve · 1 adet, taksitli', -250, -150], ['FAST', 'Halı saha payı · yine kaleci', -480, -280], ['HAVALE', 'Ev kirası · “geç kaldın” notuyla', -19000, -11000],
    ['KART', 'Elektrik faturası', -2600, -1100], ['KART', 'Su faturası · damlatan musluk', -1300, -500], ['KART', 'Doğal gaz · montla yaşam paketi', -3200, -1300],
    ['NAKİT', 'Bankamatik çekimi · düğün, çeyrek', -9800, -7600], ['FAST', 'Teyzeme · gün parası', -3000, -1000], ['KART', 'Oto yıkama · yağmurdan önce', -650, -350],
    ['KART', 'Pazar · domates (tane)', -480, -160], ['KART', 'Hesap işletim ücreti', -240, -120], ['EFT', 'Hesap işletim ücreti iadesi (itirazla)', 120, 240],
    ['FAST', 'İkinci el bisiklet satışı', 1800, 4800], ['HAVALE', 'Kardeşimden · “helal et”', 500, 3000], ['KART', 'İade · bedeni tutmayan ayakkabı', 1100, 2800],
    ['KART', 'Kedi maması · premium (kendisi tercih etti)', -1700, -700], ['KART', 'Simit, 2 adet · ikincisi pişmanlık', -140, -90], ['KART', 'Okul servisi', -6200, -3600],
    ['KART', 'Ekmek, 2 adet · dünkü fiyata yetişemedi', -160, -100], ['KART', 'Ekmek arası ekmek', -240, -160],
    ['FAST', 'Mesaj grubu · ortak düğün hediyesi', -1200, -500], ['KART', 'Berber · “aynısından”', -700, -400], ['KART', 'Telefon kılıfı (üçüncü)', -420, -190],
    ['KART', 'Otopark · 11 dakika', -300, -150], ['KART', 'Çeyrek ekmek döner · tam fiyatına', -420, -260], ['NAKİT', 'Kumbaradan yatırılan bozukluk', 60, 640]
  ];
  // Dürüst müşteride yanıltıcı ama açıklanabilir satırlar
  const DECOYS = [
    [['HAVALE', 'Kombi değişimi · Poyraz Isı (faturalı)', -9900]],
    [['KART', 'Yılbaşı piyango bileti · çeyrek', -400]],
    [['HAVALE', 'Yanlış IBAN’a gönderim', -3000], ['HAVALE', 'Yanlış IBAN iadesi · özür notlu', 3000]],
    [['FAST', 'Kayınbiraderden borç', 4000], ['FAST', 'Kayınbiradere iade (aynı hafta, faizsiz)', -4000]],
    [['KART', 'Kripto Köfte Salonu · 2 porsiyon', -920]],
    [['KART', 'At çiftliği gezisi · çocuk bileti', -650]],
    [['HAVALE', 'Eski telefon satışı · alıcı pazarlıkçı', 9900]]
  ];
  const SMURF = ['Dayıoğlu Hafriyat', 'Kuzenin Eniştesi', 'Tek Kişilik Holding', 'Hayırsever Şahıs', 'Isparta Gül Turizm', 'Komşu (hangi komşu?)', 'Merdivenaltı Danışmanlık'];
  const GAMBLING = [
    ['FAST', 'ObrukBet · gece 03:12'], ['FAST', 'ObrukBet · gece 03:19 (telafi)'], ['HAVALE', '100xCoin · teminat tamamlama'],
    ['FAST', 'ObrukBet · “son kez”'], ['HAVALE', '100xCoin · yine teminat'], ['FAST', 'ObrukBet · “bu sefer gerçekten son”']
  ];
  const VISIT_NOTES = [
    'Son ziyaretinde sıra fişini cüzdanına koydu. Saklıyormuş.', 'Geçen ay hesap cüzdanı istedi. Müzeye yönlendirildi.', 'Kampanya aramalarında önce hâl hatır soruyor. Süre uzuyor.',
    'Şube saksısını suladı. Saksı plastikti, kendisine söylenmedi.', 'Kalemi zinciriyle birlikte ölçtü. Sebebi sorulmadı.', 'Broşürü baştan sona okudu, iki yazım hatası buldu.',
    'Bankamatik kuyruğunda düzen sağladı. Personel sanıldı.', 'Geçen sefer yanlış şubeye gelmiş, yine de memnun ayrılmış.', 'Sözleşmeyi imzalamadan önce ışığa tuttu.',
    'Güvenlik görevlisiyle hemşehri çıktı. Görüşme 40 dakika sürdü.', 'Çocuğu kasanın şifresini tahmin etti. Şifre değiştirildi.', 'Müşteri memnuniyeti: “idare eder”. Yılın en iyi sonucu.',
    'Emeklilik planı sordu. Broşür verildi, gülüştük.', 'Yağmurda şubeye sığındı, hesap açıp çıktı.', 'Geçen yıl unuttuğu şemsiyesi hâlâ kasada. Kira işliyor.', 'Şubede tansiyonunu ölçtürdü. Faiz tabelasının altında durmaması önerildi.'
  ];
  const HOSTILE_NOTE = 'MÜŞTERİ NOTU: Kampanya, kart ve sigorta tekliflerine alerjisi var. Son teklif eden memur tayin istedi.';

  // ---------------------------------------------------------------- özel karakterler (parodi)
  // Sicil numaraları sabittir ve üreteçten gelen numaralarla çakışmaz (RESERVED).
  // Karşılama metni diyalog senaryosunun ilk düğümüdür; replies yalnız diyalogsuz damgada görünür.
  const rowsOf = (list) => list.map(([id, daysAgo, kind, desc, amount]) => ({ id, daysAgo, kind, desc, amount }));
  const SPECIALS = {
    jahrein: {
      name: 'Ahmet Sonuç', tcNo: '90404040401', type: 'cekme', faction: 'jaharia', sprite: 'jahrein', scenario: 'jahrein', amount: 14400, purpose: null, term: null,
      look: { seed: 40401, skin: 1, hair: 1, hairColor: 1, tieColor: 0, glasses: true, facial: 'sakal', expr: 'kizgin', outfit: 'gomlek' },
      sig: { text: 'A. Sonuç', seed: 40401, style: 2 },
      balance: 184300, score: 742, remark: 'Mor-App daveti 63 kez gönderildi. 63 sesli yanıt alındı.',
      file: { morApp: 'ASLA KULLANMAZ', declaredIncome: 88000, trueIncome: 88000, debt: 4200, cashflow: 'HIGH', collateral: 0.3, flexibility: -0.1, trust: 0, hostile: true },
      employer: 'Yayıncılık (serbest)',
      ledger: rowsOf([['maas', 3, 'EFT', 'Yayın geliri · aylık', 88000], ['a1', 5, 'KART', 'Papağan yemi · ithal çekirdek', -640], ['a2', 8, 'KART', 'Mikrofon süngeri (kemirilmiş)', -380], ['a3', 11, 'KART', 'Kargo · Mor-App broşürü iadesi', -190],
        ['borc', 15, 'KART', 'Aylık borç ödemesi · kamera', -4200], ['a4', 19, 'KART', 'Boğaz pastili, 40 paket', -720], ['a5', 24, 'NAKİT', 'Bankamatik çekimi (kartla, uygulamasız)', -3000]]),
      notes: [['danger', 'MÜŞTERİ NOTU: Mobil uygulama kesinlikle kullanmıyor. Dijital ürün/QR dayatması yüksek cam hasarı riski taşır.', 'FLAG_JAHREIN_NO_APP'], ['info', 'Papağan faiz oranını öğrendi. Her gün güncelliyor.', null]],
      proof: { groupId: 'ozel', label: 'Mor-App: ASLA KULLANMAZ. Manuel form açılabilir', fields: ['crm.morApp'], need: 1, flagId: 'FLAG_JAHREIN_NO_APP' },
      onay: ['İşte bu! Yayında… yani her yerde anlatacağım. Papağan da memnun.', 'Demek kâğıtla da oluyormuş! Papağan, not al!', 'Helal olsun! Bu gişe Jaharia toprağıdır artık!'],
      red: ['Kendi parama karekod mu okutacağım?! Bu cam bunu duyacak!', 'Uygulamayı indirmiyorum! Papağan, geri çekil, cam geliyor!', 'QR’ınız da sizin olsun, camınız da! Az sonra camınız olmayacak!'],
      guvenlik: ['Güvenlik mi?! Papağanı kim tutacak, düşündünüz mü?!', 'Para çekmeye geldim, güvenlik geldi! Bu cam fazla sağlam duruyor!', 'Beni değil uygulamayı dışarı atın! Papağan şahidim!']
    },
    burhi: {
      name: 'Burhi', tcNo: '90404040403', type: 'yapilandirma', faction: 'jaharia', sprite: 'burhi', scenario: 'burhi', cashOut: 12600, amount: 140000, purpose: 'Restoran kartı ekstresi', term: 6,
      look: { seed: 40403, skin: 1, hair: 1, hairColor: 4, tieColor: 0, glasses: false, facial: 'sakal', expr: 'notr', outfit: 'gomlek' },
      sig: { text: 'Burhi', seed: 40403, style: 4 },
      balance: 41250, score: 688, remark: 'Sözleşmemize itiraz etti. Tatlı menüsüne hiç itirazı olmadı.',
      file: { morApp: 'AKTİF', declaredIncome: 66000, trueIncome: 66000, debt: 5000, cashflow: 'HIGH', collateral: 0.3, flexibility: 0.15, trust: 0.1, hostile: false },
      employer: 'Avukatlık danışmanlığı',
      ledger: rowsOf([['a1', 1, 'KART', 'İskender · 1,5 porsiyon (delil)', -1450], ['a2', 2, 'KART', 'Gece Kokoreç · 02:14', -620], ['a3', 4, 'KART', 'Antep Katmer · “masaya”', -980], ['maas', 6, 'EFT', 'Danışmanlık ücreti · aylık', 66000], ['a4', 9, 'KART', 'Kebap Salonu · duruşma sonrası', -2100],
        ['a5', 10, 'KART', 'Kebap Salonu · duruşma ertelenince', -2100], ['a6', 13, 'KART', 'Künefe · itiraz üzerine ikinci tepsi', -860], ['borc', 17, 'KART', 'Aylık borç ödemesi · büro', -5000], ['a7', 21, 'KART', 'Kırtasiye · dilekçe kâğıdı', -210], ['a8', 26, 'KART', 'Serpme kahvaltı · kısa celse', -1750]]),
      notes: [['info', 'Ekstre 14 sayfa, %92’si restoran. 6 ayda sıkışır, 18 ay vadeyle rahat öder.', 'FLAG_BURHI_FOOD_EXTRE'], ['info', 'Eski müvekkil dosyası arşivde. Raf güçlendirildi.', null]],
      proof: { groupId: 'ozel', label: 'Ekstrenin %92’si restoran: borç gerçek, iştah da', fields: ['ledger:a1', 'ledger:a2', 'ledger:a3', 'ledger:a4', 'ledger:a5', 'ledger:a6', 'ledger:a8'], need: 2, flagId: 'FLAG_BURHI_FOOD_EXTRE' },
      onay: ['Kararınız usule ve damak tadına uygundur. Teşekkür ederim.', 'Güzel. Eski müvekkilim bu kadar kolay ikna olmazdı.', 'Taksit sayısı da menü gibi, uzun ve güzel. Sağ olun.'],
      red: ['İtiraz hakkımı saklı tutuyorum. Tatlı hakkımı da.', 'Reddiniz tebliğ alındı. Eski müvekkil dosyasının yanına koyarım.', 'Peki. Bunu yemekte değerlendireceğim, sonra istinafta.'],
      guvenlik: ['Güvenlik mi? Eski müvekkilimle karıştırdınız, o cam tarafında.', 'Tutanağı okumadan imzalamam. Menüyü de öyle.', 'Beyler, usul yönünden itiraz ediyorum. Esası çıkışta konuşuruz.']
    },
    swaggy: {
      name: 'Alpcan Alpar', tcNo: '90404040405', type: 'kredi', faction: 'ygc', sprite: 'swaggybark_normal', scenario: 'swaggy', cashOut: 25000, ticket: { no: 0, label: 'ARKA KAPI' }, amount: 125000, purpose: 'YGC lokali (arka kapı)', term: 12,
      look: { seed: 40405, skin: 2, hair: 3, hairColor: 0, tieColor: 0, glasses: false, facial: 'sakal', expr: 'supheli', outfit: 'kapusonlu' },
      sig: { text: 'A. Alpar', seed: 40405, style: 1 },
      balance: 63400, score: 480, remark: 'Şubeye arka kapıdan girer. Arka kapımız yoktu, açtırdı.',
      file: { morApp: 'YOK', declaredIncome: 95000, trueIncome: 95000, debt: 8000, cashflow: 'HIGH', collateral: 0.4, flexibility: 0.1, trust: 0.05, hostile: false },
      employer: 'YGC Organizasyon',
      ledger: rowsOf([['maas', 2, 'EFT', 'YGC Organizasyon · aylık', 95000], ['a1', 4, 'KART', 'Terlik, 12 çift (toptan)', -2400], ['a2', 7, 'HAVALE', 'Kefil ağı · dayanışma payı', 18000], ['a3', 9, 'KART', 'Gece yarısı kahve, sade', -140],
        ['borc', 14, 'KART', 'Aylık borç ödemesi · lokal', -8000], ['a4', 18, 'KART', 'Arka kapı menteşesi', -650], ['a5', 23, 'HAVALE', 'Sponsorluk ödemesi', 24000]]),
      notes: [['warn', 'Dosya: ciro kaşesi eksik, skor eşiğin 20 puan altında. Nakit akışı ve kefil ağı çok güçlü. 110.000 OBD yasal sınırın içinde kalır.', 'FLAG_YGC_MISSING_STAMP'], ['info', 'Bekletilmemesi önerilir. Son bekletilişinde masa cilalandı, terlikle.', null]],
      onay: ['Bak, iki dakikalık işmiş. Arka kapıya senin adını veriyorum.', 'YGC bunu unutmaz. Komisyonun zarfsız, usulüne uygun.', 'Tertemiz iş. Terlik bugün ayakta kaldı.'],
      red: ['Ret mi? Tamam. Sen o evrakları sıkı tut.', 'Bunu bana değil, terliğe anlatacaksın.', 'Bu kadar bekledim, ret çıktı. Terlik çıkıyor!'],
      guvenlik: ['Güvenlik mi? Terlikle geldim ben, daha ne kadar açık olayım!', 'Tamam çıkıyorum, terliğin teki masada kalıyor. Önce bir vurayım.', 'Beni ön kapıdan çıkarmayın, kimse görmesin!']
    },
    swaggyFakir: {
      name: 'Alpcan Alpar', tcNo: '90404040405', type: 'yapilandirma', faction: 'ygc', sprite: 'swaggybark_fakir', scenario: 'swaggyFakir', cashOut: 10000, amount: 35000, purpose: 'Acil avans (çok acil)', term: 12,
      look: { seed: 40405, skin: 2, hair: 3, hairColor: 0, tieColor: 0, glasses: false, facial: 'biyik', expr: 'gergin', outfit: 'gomlek' },
      sig: { text: 'A. Alpar', seed: 40405, style: 1 },
      balance: 37, score: 590, remark: 'Eski varlıklı mudi. Teminat olarak oyuncu koltuğu gösterdi.',
      file: { morApp: 'YOK', declaredIncome: 2400, trueIncome: 9000, debt: 1500, cashflow: 'LOW', collateral: 0.1, flexibility: 0.2, trust: 0, hostile: true, roiRisk: -0.08 },
      employer: 'Serbest (şu an çok serbest)',
      ledger: rowsOf([['maas', 2, 'EFT', 'Yayın geliri · krizde kalan', 2400], ['a1', 4, 'KART', 'Elektrik faturası (ekran kartını geçti)', -3900], ['a2', 6, 'HAVALE', 'Döviz borcu · kur farkı', -21000], ['a3', 8, 'HAVALE', 'Döviz borcu · kur farkının farkı', -17500],
        ['borc', 9, 'KART', 'Aylık borç ödemesi · oyuncu koltuğu', -1500], ['a4', 12, 'KART', 'Atlet, 3’lü paket (biri kaldı)', -240], ['a5', 21, 'HAVALE', 'Sponsorluk ödemesi (kriz öncesi)', 24000], ['a6', 27, 'EFT', 'YGC Organizasyon (kriz öncesi)', 38000]]),
      notes: [['warn', 'Geçmiş 12 ay nakit akışı çok iyi. Son 10 günde kur yüzünden döviz borcu katlanmış. Batık değil, geçici kriz mağduru.', 'FLAG_SWAGGY_TEMP_CRISIS'], ['info', 'Koltuğuyla geldi. Koltuk kapıdan sığmadı, kendisi sığdı.', null]],
      proof: { groupId: 'ozel', label: 'Kriz son 10 günlük: öncesinde düzenli gelir var', fields: ['ledger:a2', 'ledger:a3', 'ledger:a5', 'ledger:a6'], need: 2, flagId: 'FLAG_SWAGGY_TEMP_CRISIS', setsIncome: true },
      onay: ['Ağlamıyorum, kulaklıktan geliyor. YGC bunu ömür boyu yazar.', 'Kapüşonluyu geri alıyorum! Seni de ağa ekliyorum!', 'Koltuk kurtuldu. Sen de bizdensin artık.'],
      red: ['Ona da mı hayır… Bu terliği duygusal olarak vuruyorum.', 'Peki. Elimde bir terlik kaldı, onu da burada kullanacağım.', 'İçim kırıldı. Şimdi masanın içi kırılacak.'],
      guvenlik: ['Güvenliğe gerek yoktu, koltuğu itseydiniz giderdim. Terlik geliyor!', 'Bu halimle bile tehditmişim. Gururlandım. Al sana terlik!', 'Kulaklığıma dokunmayın! Terliğe de!']
    },
    alper: {
      name: 'Alper Çağlar', tcNo: '90404040407', type: 'kredi', faction: null, sprite: 'alper_caglar', scenario: 'alper', cashOut: 48000, ticket: { no: -7, label: 'ESKİ FİŞ' }, amount: 500000, purpose: 'Uzun metraj prodüksiyon', term: 24,
      look: { seed: 40407, skin: 1, hair: 1, hairColor: 0, tieColor: 0, glasses: false, facial: null, expr: 'mutlu', outfit: 'gomlek' },
      sig: { text: 'A. Çağlar', seed: 40407, style: 3 },
      balance: 620000, score: 940, remark: 'Gülümsemesi 09:00’dan beri sürüyor. Kamera kaydı durduruldu, o durmadı.',
      file: { morApp: 'AKTİF', declaredIncome: 96000, trueIncome: 240000, debt: 10000, cashflow: 'HIGH', collateral: 0.45, flexibility: 0.15, trust: 0.1, hostile: false, roiRisk: -0.08 },
      employer: 'Kendi yapım şirketi',
      ledger: rowsOf([['maas', 2, 'EFT', 'Yapım şirketi · matrah gösterilen', 96000], ['a1', 5, 'EFT', 'Gişe hasılatı payı · üçüncü film', 310000], ['a2', 7, 'KART', 'Duman makinesi kirası', -14500], ['a3', 10, 'EFT', 'Dijital platform telif ödemesi', 185000],
        ['a4', 13, 'KART', 'Sahte kar, 2 ton', -9200], ['borc', 16, 'KART', 'Aylık borç ödemesi · kamera vinci', -10000], ['a5', 20, 'KART', 'Göz damlası (hiç açılmamış)', -160], ['a6', 25, 'HAVALE', 'Helikopter kaporası', -45000]]),
      notes: [['info', 'Önceki 3 filmin gişe ve platform gelirleri gerçek (ROI 3.4x). Vergi matrahı proje bazlı dalgalı; aylık ortalama 240.000 OBD.', 'FLAG_CAGLAR_BOX_OFFICE'], ['info', 'Vesikalık çekiminde de gülümsedi. Nüfus memuru üç kez uyardı.', null]],
      proof: { groupId: 'ozel', label: 'Gişe ve telif gelirleri gerçek: aylık ortalama 240.000 OBD', fields: ['income.declared', 'ledger:a1', 'ledger:a3'], need: 2, flagId: 'FLAG_CAGLAR_BOX_OFFICE', setsIncome: true },
      onay: ['Kestik! Harikaydı! Jenerikte “Gişe 404” yazacak.', 'Muhteşem! Damgayı bir de yakın plan alalım mı?', 'Galada yeriniz hazır. Üçüncü sıra, kolonun arkası.'],
      red: ['İki yıl… Olsun. Gülümsemeyi o zamana kadar tutarım.', 'Güçlü bir ret sahnesiydi. Filme koyacağım, iki yıl sonra.', 'Peki. Afişe “çok yakında” yazmıştık, “yakında” yaparız.'],
      guvenlik: ['Güvenlik! Harika figüranlar! Soldan girin, ışık orada!', 'Kolumdan tutun, evet, daha inandırıcı! Çekiyor muyuz?', 'Bu sahne senaryoda yoktu ama çok sevdim!']
    },
    burak: {
      name: 'Burak Tut', tcNo: '90404040409', type: 'kredi', faction: null, sprite: 'burak_tut', scenario: 'burak', cashOut: 24000, amount: 150000, purpose: 'Müstakil ev peşinatı (bahçeli)', term: 24,
      look: { seed: 40409, skin: 1, hair: 1, hairColor: 0, tieColor: 0, glasses: false, facial: 'sakal', expr: 'mutlu', outfit: 'gomlek' },
      sig: { text: 'B. Tut', seed: 40409, style: 5 },
      balance: 96400, score: 815, remark: 'Adres kutusuna “şimdilik apartman” yazdı. Güncelleme bekliyoruz.',
      file: { morApp: 'AKTİF', declaredIncome: 78000, trueIncome: 78000, debt: 3500, cashflow: 'MID', collateral: 0.3, flexibility: 0.2, trust: 0.1, hostile: false, roiRisk: -0.08 },
      employer: 'Kendi işi (serbest)',
      ledger: rowsOf([['maas', 2, 'EFT', 'Serbest iş geliri · aylık', 78000], ['a1', 3, 'HAVALE', 'Konut birikimi · “veranda” (26. ay)', -9000], ['a2', 5, 'FAST', 'Apartman aidatı · “az kaldı” notuyla', -1800], ['a3', 8, 'KART', 'Domates fidesi, 12 adet (balkona)', -960],
        ['a4', 11, 'KART', 'Ahşap numunesi · veranda için', -740], ['borc', 15, 'KART', 'Aylık borç ödemesi · mangal', -3500], ['a5', 19, 'KART', 'Bahçe hortumu, 30 metre (bahçe yolda)', -1450], ['a6', 24, 'KART', 'Posta kutusu · müstakil tip', -1200]]),
      notes: [['info', 'Konut birikim hesabı 26 aydır aksamadı. Her açıklama satırında “veranda” yazıyor.', 'FLAG_BURAK_HOUSE'], ['info', 'Heyecanlanınca “Burak sakin ol” demek yeterli. Şube personeli ezberledi.', null]],
      proof: { groupId: 'ozel', label: 'Konut birikimi gerçek ve düzenli: 26 ay, sıfır gecikme', fields: ['income.declared', 'ledger:a1', 'note:n1'], need: 2, flagId: 'FLAG_BURAK_HOUSE', setsIncome: true },
      onay: ['Oldu mu?! Kardeşim verandaya ilk seni çağıracağım!', 'Sıfır aidat, sıfır aidat... Kusura bakma, yine heyecanlandım.', 'Çiti çekiyorum, zile adını yazdırıyorum. Sağ ol kardeşim!'],
      red: ['Tamam, sakinim. Domatesler balkonda biraz daha bekler.', 'Olsun kardeşim. Üst komşuya bir ay daha kulak tıkacıyla dayanırım.', 'Peki. Ev kaçmıyor, müstakil zaten, tek başına duruyor.'],
      guvenlik: ['Güvenlik mi? Bahçe kapısı için ben de soracaktım, kaça bakıyorsunuz?', 'Tamam, sakinim, çıkıyorum. Çıkışta arsa ilanı var mı?', 'Kardeşim ben sadece veranda anlattım!']
    }
  };
  const SPECIAL_IDS = Object.keys(SPECIALS);
  // Krizden dönen Alpcan: ilk taksiti nakit yatırır.
  const SWAGGY_RETURN = {
    ...SPECIALS.swaggy, type: 'yatirma', scenario: 'swaggy_return', cashOut: null, ticket: null, deposit: [[200, 100], [200, 1], [200, 1]], purpose: null, term: null, balance: 88200, score: 702, remark: 'Krizden döndü. Kapüşonlusu da döndü.',
    notes: [['info', 'Borcunu peşin kapatmaya başladı. Sistem bu hareketi önce hata sandı.', null], ['info', 'Lekeli atleti çerçeveletmiş. Ekspertiz istendi.', null]],
    onay: ['Dekontu çerçevenin yanına asıyorum. Sağ ol kanka.'], red: ['Taksit yatırıyorum, onu mu reddediyorsun?! Terlik hâlâ bende!'], guvenlik: ['Borcunu ödeyene güvenlik mi? Bu terlik gurur meselesi oldu!']
  };
  // Peşinat paketinden iki gün sonra: ilk taksit ve bir domates.
  const BURAK_RETURN = {
    ...SPECIALS.burak, type: 'yatirma', scenario: 'burak_return', cashOut: null, deposit: [[50, 100], [200, 1], [200, 1]], purpose: null, term: null, balance: 71300, remark: 'Adres kutusunu güncelledi: “arsa (şimdilik)”.',
    notes: [['info', 'Arsa kaparosu ödendi. Dekont fotokopisini verandaya asacakmış; veranda bekleniyor.', null], ['info', 'Şubeye domates getirdi. Demirbaşa kaydedildi, öğlen düşüldü.', null]],
    onay: ['Sağ ol kardeşim! Domatesi buzdolabına koyma, küser.'], red: ['Taksitimi mi almıyorsun? Tamam, sakinim. Domates yine de sende kalsın.'], guvenlik: ['Domates yüzünden mi? Kardeşim organik o!']
  };
  // Dönüş ziyaretleri: story alanı bugüne eşitse karakter bu haliyle gelir.
  const RETURNS = { swaggy: { key: 'swaggyReturnDay', profile: SWAGGY_RETURN }, burak: { key: 'burakReturnDay', profile: BURAK_RETURN } };

  // Kasa odasındayken arkadan duyulanlar (VAULT_AND_HUD_SPEC §5). Paylaşılan: genel.
  const VAULT_LINES = {
    burhi: ['Hımm... desteler ne güzel kokuyor.', 'Sen say, ben buradan bakarım. Çok yakından.', 'Yirmilikler biraz tereyağı kokuyor sanki, değil mi?', 'Usulen soruyorum: o desteler tek kişilik mi?'],
    alper: ['Ya kral nerde kaldı param?!', 'Kral ışık gidiyor, param gelmiyor! :)', 'Kral bu sahneyi tek planda çekiyoruz, hadi!', 'Ya kral helikopter saatlik yazıyor! :)'],
    jahrein: ['Siz benim sıra beklemeyi sevmediğimi bilmiyor musunuz?!', 'Papağan bile üçe kadar sayıyor kardeşim, siz neredesiniz?!', 'Para mı sayıyorsunuz, para mı basıyorsunuz orada?!', 'Bu cam ince, sabrım ondan da ince!'],
    swaggy: ['Kanka kasada mı uyudun?!', 'Kanka ekip bekliyor, terlik de bekliyor!', 'Say say bitmedi, düz ver gitsin kanka!', 'Arka kapı var dedik, sen arka odaya kaçtın!'],
    swaggyFakir: ['Kanka o destelerden biri göz kırptı mı bana?', 'Acele etme kanka, zaten elektrik kesik, evde de bekliyorum.', 'Kanka orada mısın? Yankı yapıyor, zengin yankısı.', 'On bin dedik, sesini duysam da olur kanka.'],
    burak: ['Kardeşim orası depo mu? Müstakil gibi, tavanı güzelmiş!', 'Sayarken acele yok da, arsa sahibi dörtte çıkıyor!', 'Tamam, sakinim! Sakinim ama hadi!', 'Kapıyı aralık bırak, veranda havası gelsin!'],
    genel: ['Memur bey, orada mısınız? Çıkış kapısı var mı o tarafta?', 'Bankamatik daha sıcakkanlıydı.', 'Makine mi sıkıştı, siz mi?', 'Ben sayılırken daha hızlı saymışlardı.', 'Alo? Param iyi mi? Bir ses versin!', 'Otopark ücreti çektiğim parayı geçti!', 'Tatile mi çıktınız? Benim paramla mı?']
  };

  // Diyalog açılmadan basılan düz damganın yedek sonuçları (DIALOGUE_DESIGN'daki en yakın dal).
  const plain = (points, extra) => ({ points, cash: 0, cashLabel: null, bend: false, risk: 0, tantrum: null, tomorrow: null, ...(extra || {}) });
  const SPECIAL_EVENTS = {
    jahrein: (bad) => ({
      title: bad ? 'MOR-APP KRİZİ' : 'MOR-APP KRİZİ (GENELGESİZ)',
      onay: plain(bad ? { jaharia: 10, yonetim: -5 } : { jaharia: 10 }, bad && { bend: true, risk: 0.25 }),
      red: plain(bad ? { jaharia: -20, yonetim: 15 } : { jaharia: -20 }, { tantrum: 'cam' }), guvenlik: plain({ jaharia: -25, yonetim: 5 }, { tantrum: 'cam' })
    }),
    burhi: (bad) => ({
      title: 'ESKİ AVUKAT, YENİ EKSTRE',
      onay: plain({ jaharia: 10 }, bad && { bend: true, risk: 0.3 }), red: plain({ jaharia: -15 }), guvenlik: plain({ jaharia: -15 })
    }),
    swaggy: (bad) => ({
      title: 'ARKA KAPI KREDİSİ',
      onay: plain({ ygc: 20 }, { cash: 6000, cashLabel: 'Arka kapı komisyonu', ...(bad && { bend: true, risk: 0.3 }) }),
      red: plain({ ygc: -20, yonetim: 10 }, { tantrum: 'terlik' }), guvenlik: plain({ ygc: -20 }, { tantrum: 'terlik' })
    }),
    swaggy_return: () => ({
      title: 'KRİZDEN DÖNÜŞ',
      onay: plain({ ygc: 10 }, { cash: 12500, cashLabel: 'Teşekkür bonusu' }), red: plain({ ygc: -20 }, { tantrum: 'terlik' }), guvenlik: plain({ ygc: -20 }, { tantrum: 'terlik' })
    }),
    swaggyFakir: () => ({
      title: 'YGC KRİZ MASASI',
      onay: plain({ ygc: 35 }, { bend: true, risk: 0.25 }), red: plain({ ygc: -25, yonetim: 10 }, { tantrum: 'terlik' }), guvenlik: plain({ ygc: -25 }, { tantrum: 'terlik' })
    }),
    alper: (bad) => ({
      title: 'DEV PRODÜKSİYON',
      onay: plain({ yonetim: 5 }, { cash: 3000, cashLabel: 'Basın primi', ...(bad && { bend: true, risk: 0.25 }) }),
      red: plain({ jaharia: -10, ygc: -10 }, { tomorrow: { label: 'Geciken Film Enflasyon Payı', amount: 3000 } }), guvenlik: plain({ jaharia: -10, ygc: -10 })
    }),
    burak: (bad) => ({
      title: 'MÜSTAKİL HAYALLER',
      onay: plain({ yonetim: 3 }, bad && { bend: true, risk: 0.25 }), red: plain(bad ? { yonetim: 2 } : {}), guvenlik: plain({ yonetim: -3 })
    }),
    burak_return: () => ({
      title: 'EV HEDİYESİ',
      onay: plain({ yonetim: 3 }), red: plain({ yonetim: -3 }), guvenlik: plain({ yonetim: -3 })
    })
  };

  const HINT_FIRST = '1) Kimlik tarihi ve imzalar tutsun. 2) TAB: ObrukOS Profil’de bakiye yetsin. 3) S: kasada desteyi sürükle, bandını çek, say, bantla, poşete at. 4) 1 tuşuyla ONAYLA damgasını al, fişe bas.';
  const HINT_DEPOSIT = 'Para yatırmada masadaki UV fenerini (U) yak: tek yaprak da deste de sahte olabilir. Bir kısmı sahteyse müşteriye sor. Sonra S: desteyi saydır, 100 yapraktan az çıkarsa REDDET.';
  const HINT_QR = 'Bugün nakit çekimde Mor-App satırına da bak: fişte QR ONAYLI yazmıyorsa REDDET. Genelge klasörü masanda (G).';
  const HINT_CREDIT = 'Kredide TAB ile ObrukOS’u aç: Profil’de skor ve kara liste, Ekstre’de maaş. Kredi Motoru’ndan kod üret, dönünce çekmeceden (D) damgala. Kıyafet için genelge klasörü (G).';
  const HINT_ROI = 'Geliri düşük görünen müşteriyi hemen reddetme: gişede sor, ekstreyi ve ziyaret notlarını incele. Bazısı kurtarılır, bazısı yalnızca iyi anlatır.';
  const HINT_FX = 'Dövizde fişteki kuru Kur Monitörü’yle karşılaştır, masadaki hesap makinesiyle (C) miktar × kur hesapla, OBR-DVZ kodu üret. Müşteri banknot getirdiyse UV fenerini (U) tut.';

  // ---------------------------------------------------------------- sicil kayıtları
  const makeAccount = (name, tcNo, balance, score, blacklist, remark) =>
    ({ name, tcNo, balance, balanceText: formatTL(balance), score, blacklist, remark });

  const registry = new Map();
  [
    makeAccount(BORCSUZ.name, BORCSUZ.tcNo, 3, 0, false, 'Borcu yok. Hesabı da yoktu, ekrana kendisi yapıştırmış.'),
    makeAccount('Şube Müdürü (Gizli)', '99999999999', 4850000, 1000, false, 'Bu yıl 211 kez doğum günü kutladı. Fon hesabı kendisinde.'),
    makeAccount('Deneme Müşteri Deneme', '12345678901', 1, 500, false, 'Test kaydı. 2004’ten beri düzenli maaş alıyor.'),
    makeAccount('Gişe 404 Memuru', '33333333333', 0, 499, false, 'Kendi bankasından kredi alamıyor. Bir puanla.'),
    makeAccount('Sistem Yöneticisi', '00000000000', -1, 404, true, 'Kayıt bulunamadı. Kaydın bulunamadığı kaydedildi.')
  ].forEach((a) => registry.set(a.tcNo, a));
  // Gişeye geldiklerinde kayıt güncellenir; sağlıklı ve krizdeki Alpcan aynı kişidir.
  ['jahrein', 'burhi', 'swaggy', 'alper', 'burak'].forEach((id) => {
    const p = SPECIALS[id];
    registry.set(p.tcNo, makeAccount(p.name, p.tcNo, p.balance, p.score, false, p.remark));
  });
  const RESERVED = new Set(registry.keys());

  function lookup(tcNo) {
    return registry.get(String(tcNo == null ? '' : tcNo).replace(/\D/g, '')) || null;
  }

  // ---------------------------------------------------------------- kanıtlar
  const evidenceDef = (groupId, label, fields, need, o) => ({ groupId, label, fields, need, severity: 'INFO', reasonId: null, flagId: null, setsIncome: false, ...(o || {}) });
  // Hata kodu -> kanıt. Kıyafet ve saat ihlali ekrandan değil gişeden görülür; kanıt alanı yoktur.
  const FAULT_EVIDENCE = {
    SURE: () => [evidenceDef('sure', 'Süresi geçmiş kimlik', ['id.expiry'], 1, { severity: 'LOW' })],
    IMZA: () => [evidenceDef('imza', 'İmza uyuşmazlığı', ['id.sig', 'slip.sig', 'crm.sig'], 2, { severity: 'HIGH' })],
    BAKIYE: () => [evidenceDef('bakiye', 'Kullanılabilir bakiye yetersiz', ['slip.amount', 'crm.available', 'crm.blocked'], 2, { severity: 'LOW' })],
    KARA_LISTE: () => [evidenceDef('kara', 'Kara liste kaydı', ['crm.blacklist'], 1, { severity: 'HIGH' })],
    SKOR: () => [evidenceDef('skor', 'Kredi skoru eşiğin altında', ['crm.score'], 1)],
    SAHTE_PARA: () => [evidenceDef('uv', 'UV tespiti: sahte banknot', ['uv.result'], 1, { severity: 'CRIME' })],
    EKSIK: () => [evidenceDef('sayim', 'Makine sayımı: destede eksik yaprak', ['count.result'], 1, { severity: 'HIGH' })],
    SAHTE_BELGE: () => [evidenceDef('uv', 'UV tespiti: elde çizilmiş belge', ['uv.result'], 1, { severity: 'CRIME' })],
    // Beyan + maaş satırı tek başına çelişki değildir; iadeyi ya da gerçek ücreti bulmak gerekir.
    SAHTE_GELIR: () => [
      evidenceDef('sahte_gelir', 'Şişirilmiş gelir: maaş ertesi gün iade edilmiş', ['income.declared', 'ledger:iade', 'ledger:gercek'], 2, { severity: 'HIGH', setsIncome: true }),
      evidenceDef('sahte_gelir', 'Şişirilmiş gelir: maaş ertesi gün iade edilmiş', ['ledger:maas', 'ledger:iade'], 2, { severity: 'HIGH', setsIncome: true })
    ],
    DTI: () => [evidenceDef('dti', 'Borç ve taksit gelire sığmıyor', ['income.declared', 'crm.debt', 'slip.amount'], 2)],
    PD: (c) => [evidenceDef('kumar', 'Gece bahsi ve kaldıraç alışkanlığı', ledgerKeys(c, 'kumar'), 2, { severity: 'HIGH' })],
    MASAK: (c) => [evidenceDef('masak', 'Kara para şüphesi: tekrarlayan 9.900 OBD girişler', ledgerKeys(c, 'para'), 2, { severity: 'CRIME' })],
    KUR: () => [evidenceDef('kur', 'Fişteki kur canlı kurla uyuşmuyor', ['slip.rate', 'fx.live'], 2, { severity: 'LOW' })],
    HESAP: () => [evidenceDef('hesap', 'Fişteki toplam yanlış hesaplanmış', ['slip.total', 'slip.rate'], 2, { severity: 'LOW' })],
    MORAPP: () => [evidenceDef('morapp', 'Mor-App QR onayı yok', ['slip.qr'], 1, { severity: 'LOW' })]
  };
  const ledgerKeys = (c, prefix) => c.file.ledger.filter((r) => r.id.startsWith(prefix)).map((r) => 'ledger:' + r.id);

  function attachEvidence(c, rules, own) {
    const list = (own || []).map((e) => evidenceDef(e.groupId, e.label, e.fields.slice(), e.need, e));
    const faults = evaluate(c, rules).faults;
    faults.forEach((f) => {
      const make = FAULT_EVIDENCE[f.code];
      if (make) make(c).forEach((e) => { e.reasonId = f.reasonId; list.push(e); });
    });
    if (c.incomeDoc && !list.some((e) => e.setsIncome) && c.file.ledger.some((r) => r.id === 'maas')) {
      list.push(evidenceDef('gelir', 'Gelir ekstreyle uyuşuyor', ['income.declared', 'ledger:maas'], 2, { setsIncome: true }));
    }
    if (c.file.blacklist && !faults.some((f) => f.code === 'KARA_LISTE')) {
      list.push(evidenceDef('kara', 'Kara listede; nakit ve döviz işlemine engel değil', ['crm.blacklist'], 1));
    }
    if (c.file.pattern === 'TRAP_BOUNCED_HISTORY') {
      list.push(evidenceDef('gecmis', 'Eski karşılıksız çek var, sonradan kapatılmış', c.file.checks.map((x, i) => 'check:' + i), 1));
    }
    c.file.evidence = list;
  }

  // ---------------------------------------------------------------- üreteç
  const UNITS = [20000, 10000, 5000, 2000, 1000, 200, 100, 50, 20, 10]; // 5 deste, 5 tekli
  const MAX_PIECES = 10, CASH_MIN = 5000, CASH_MAX = 130000, COIN_RATE = 0.02;
  const piecesOf = (amount) => UNITS.reduce(([n, left], u) => [n + Math.floor(left / u), left % u], [0, amount])[0];
  const noteTotal = (notes) => notes.reduce((s, n) => s + n.value * (n.count || 1), 0);
  const TYPE_LABEL = { cekme: 'NAKİT ÇEKME', yatirma: 'NAKİT YATIRMA', kredi: 'KREDİ BAŞVURUSU', yapilandirma: 'BORÇ YAPILANDIRMA' };
  const FX_LABEL = { AL: 'DÖVİZ ALIM', SAT: 'DÖVİZ SATIM' };

  const MORAPP_RATE = 0.25, FX_SHARE = 0.32;

  function createGenerator(dayIn, rng = Math.random) {
    const day = normDay(dayIn);
    const defaults = getDay(day).rules;
    const F = FVD.Finance;
    const int = (a, b) => a + Math.floor(rng() * (b - a + 1));
    const real = (a, b) => a + rng() * (b - a);
    const chance = (p) => rng() < p;
    const pick = (arr) => arr[Math.floor(rng() * arr.length)];
    const shuffle = (arr) => {
      const a = arr.slice();
      for (let i = a.length - 1; i > 0; i--) { const j = int(0, i); [a[i], a[j]] = [a[j], a[i]]; }
      return a;
    };
    // Havuz bitene dek tekrar yok; ardışık günler havuzun farklı üçte birinden başlar.
    const bag = (arr) => {
      let left = [];
      return () => {
        if (!left.length) {
          const mine = [], rest = [];
          arr.forEach((x, i) => (i % 3 === day % 3 ? mine : rest).push(x));
          left = shuffle(rest).concat(shuffle(mine));
        }
        return left.pop();
      };
    };
    const draw = {
      name: bag(NAMES), surname: bag(SURNAMES), cekme: bag(GREET.cekme), yatirma: bag(GREET.yatirma), kredi: bag(LOANS), AL: bag(GREET.dovizAl), SAT: bag(GREET.dovizSat),
      okcekme: bag(REPLY_OK.cekme), okyatirma: bag(REPLY_OK.yatirma), okkredi: bag(REPLY_OK.kredi), okdoviz: bag(REPLY_OK.doviz),
      no: bag(REPLY_NO), sec: bag(REPLY_SEC), remark: bag(REMARKS), black: bag(BLACK_REMARKS), note: bag(VISIT_NOTES)
    };
    const usedTc = new Set();
    let coinDebt = 0; // plan yuvaları da payını biriktirir: bozuk talebi genelde %2 kalır, yalnız boş yuvaya düşer
    let index = 0;    // next() sırası
    let serial = 0;   // kimlik no'ları için: summon ile gelenler sırayı kaydırmaz
    const met = new Set(); // bugün gelen özel karakterler
    const seen = { bribe: false, robbery: false, borcsuz: false, mid: false, deposit: false, credit: false, qr: false, roi: false, fx: false };

    // Yatırım senaryoları: gün içinde tekrarsız, ardışık günlerde farklı ikililerden başlar, sağlam/sahte dönüşümlü.
    const allRoi = (FVD.Dialogues && FVD.Dialogues.roi) || [];
    const turn = (list) => list.map((x, i) => list[(i + (day - 2) * 2) % list.length]);
    const roiQueue = { true: turn(allRoi.filter((r) => r.fraud)), false: turn(allRoi.filter((r) => !r.fraud)) };
    let roiFraud = chance(0.5);
    function roiSpec() {
      const r = roiQueue[roiFraud].shift() || roiQueue[!roiFraud].shift();
      roiFraud = !roiFraud;
      return r ? { type: 'kredi', fault: null, roi: r } : { type: 'kredi', fault: null };
    }

    // Plan: { type, fault, gold?, roi? } | { special } | { guest: 'ozel karakter' | 'secilecek' }
    const plan = [];
    const ROI_SLOT = { roiSlot: true }; // senaryo gişede seçilir: sağlam/sahte dönüşümü bozulmaz
    const GOLD = { type: 'kredi', fault: null, gold: true };
    const anyBasic = () => pick(['cekme', 'yatirma']);
    if (day === 1) {
      plan.push({ type: 'cekme', fault: null }, ...shuffle([
        { type: anyBasic(), fault: 'SURE' }, { type: anyBasic(), fault: 'IMZA' },
        { type: 'cekme', fault: 'BAKIYE' }, { type: 'yatirma', fault: 'SAHTE_PARA' },
        { type: 'cekme', fault: null }, { type: 'yatirma', fault: null }
      ]), ...shuffle([{ type: 'yatirma', fault: 'EKSIK' }, { type: 'cekme', fault: null }]));
    } else if (day === 2) {
      const early = shuffle([{ type: 'kredi', fault: 'KRAVAT' }, ROI_SLOT, ROI_SLOT]);
      plan.push(GOLD, early[0], { guest: 'jahrein' }, early[1], { guest: 'burhi' }, early[2], { guest: 'burak' }, { special: 'borcsuz' }, ...shuffle([
        { type: 'cekme', fault: null }, { type: 'kredi', fault: pick(['KARA_LISTE', 'SKOR']) }, { type: 'kredi', fault: 'SAHTE_GELIR' },
        { type: 'kredi', fault: 'DTI' }, { type: 'yatirma', fault: 'SAHTE_PARA' }
      ]));
    } else if (day >= 4) {
      const guests = [int(1, 2)]; // ilki erken: yavaş oyuncu da görsün
      if (chance(0.55)) guests.push(int(3, 4));
      guests.forEach((i) => { plan[i] = { guest: 'secilecek' }; });
      const free = (from, to) => { const a = []; for (let i = from; i <= to; i++) if (!plan[i]) a.push(i); return pick(a); };
      plan[free(0, 5)] = ROI_SLOT;
      plan[free(0, 5)] = ROI_SLOT;
      plan[free(0, 7)] = GOLD;
      plan[free(0, 7)] = randomFx(defaults, 540);
      [['rusvet', 0.6], ['soygun', 0.6], ['borcsuz', 0.5]].forEach(([special, p]) => {
        if (chance(p)) plan[free(1, 11)] = { special };
      });
      if (chance(0.6)) plan[free(4, 12)] = { type: 'yatirma', fault: 'MASAK' };
    }

    function newTc() {
      let tc;
      do {
        tc = String(int(1, 9));
        for (let i = 0; i < 9; i++) tc += int(0, 9);
        tc += pick([1, 3, 5, 7, 9]); // tek son hane: gerçek bir kimlik numarasıyla çakışmaz
      } while (usedTc.has(tc) || RESERVED.has(tc));
      usedTc.add(tc);
      return tc;
    }

    function newLook(gender) {
      const outfit = pick(['takim', 'gomlek', 'hirka', 'kapusonlu']);
      return {
        seed: int(1, 999999), skin: int(0, 4), hair: int(0, 5), hairColor: int(0, 5),
        tie: outfit !== 'kapusonlu' && chance(0.45), tieColor: int(0, 4), glasses: chance(0.3),
        hat: chance(0.25) ? pick(['fotr', 'kasket', 'bere']) : null,
        facial: gender === 'e' && chance(0.45) ? pick(['biyik', 'sakal']) : null,
        expr: pick(['notr', 'mutlu', 'kizgin', 'gergin', 'supheli']), outfit, special: null
      };
    }
    const wearTie = (look) => {
      look.tie = true;
      if (look.outfit === 'kapusonlu') look.outfit = pick(['takim', 'gomlek', 'hirka']);
    };
    // Kredi müşterisini absürt kurala uydurur ya da (violate) yalnız o kuralı çiğnetir.
    function dress(look, rules, violate) {
      const id = rules.absurd && rules.absurd.id;
      if (id === 'KRAVAT') { if (violate) look.tie = false; else wearTie(look); }
      if (id === 'SAPKA') look.hat = violate ? look.hat || pick(['fotr', 'kasket', 'bere']) : null;
      if (id === 'GOZLUK') look.glasses = !!violate;
    }

    const newSig = (name) => {
      const parts = name.split(' ');
      return { text: parts[0][0] + '. ' + parts[parts.length - 1], seed: int(1, 999999), style: int(0, 5) };
    };
    const forge = (sig) => ({ text: sig.text, seed: sig.seed + int(1, 9999), style: (sig.style + int(1, 5)) % 6 });

    function makeDocs(c, o) {
      const { type, amount, purpose, income, expiryISO, handmade, badSig, qr, term, deal } = o;
      const sig = o.sig || newSig(c.name);
      c.idCard = {
        name: c.name, tcNo: c.tcNo, expiryISO, expiryText: isoToText(expiryISO),
        look: { ...c.look, expr: 'notr' }, sig, handmade: !!handmade
      };
      c.slip = {
        name: c.name, tcNo: c.tcNo, type, typeLabel: deal ? FX_LABEL[deal.side] : TYPE_LABEL[type], amount, amountText: formatTL(amount),
        incomeText: income ? formatTL(income) + ' / ay' : null, purpose: purpose || null, term: term || null, fx: deal || null,
        cashOut: type === 'cekme' ? amount : o.cashOut || null,
        sig: badSig ? forge(sig) : { ...sig }, handmade: !!handmade
      };
      if (qr !== undefined) c.slip.qr = qr;
      if (o.employer && income) {
        c.incomeDoc = { name: c.name, employer: o.employer, declaredIncome: income, amountText: formatTL(income) + ' / ay', period: '2026/02', sig: newSig(o.employer), handmade: false };
      }
    }

    const validExpiry = (rules) => (day >= 2 && chance(0.12) ? rules.dateISO : isoAdd(rules.dateISO, int(day >= 4 ? 1 : 40, 2600)));
    const pastExpiry = (rules) => isoAdd(rules.dateISO, -(day <= 2 ? int(16, 700) : day === 3 ? int(5, 300) : int(1, 40)));

    const newNote = (value, count) => ({ value, count, fake: false, serial: pick(['A', 'B', 'C', 'D', 'E', 'F']) + pad(int(0, 99)) + ' ' + int(100000, 999999) });
    function fxNotes(count, fakes, cur) {
      const notes = Array.from({ length: count }, () => ({ ...newNote(pick([50, 100, 200, 200]), 1), cur }));
      shuffle(notes).slice(0, fakes).forEach((n) => { n.fake = true; });
      return notes;
    }
    // Yatırma: 1-3 deste + 1-3 tekli, toplam 2-5 parça.
    function depositNotes(fault) {
      let notes;
      do {
        const bundles = int(1, 3), singles = int(1, Math.min(3, 5 - bundles));
        notes = Array.from({ length: bundles }, () => newNote(pick([200, 200, 100, 100, 50, 20, 10]), 100))
          .concat(Array.from({ length: singles }, () => newNote(pick([200, 200, 100, 50, 20, 10]), chance(0.35) ? int(2, 8) : 1)));
      } while (noteTotal(notes) < CASH_MIN || noteTotal(notes) > CASH_MAX);
      if (fault === 'SAHTE_PARA') {
        const packs = chance(0.35), group = notes.filter((n) => (n.count === 100) === packs);
        shuffle(group).slice(0, day >= 4 ? 1 : int(1, 2)).forEach((n) => { n.fake = true; });
      }
      if (fault === 'EKSIK') pick(notes.filter((n) => n.count === 100)).short = int(1, 5);
      return notes;
    }
    // Çekme: 10'un katı ve kasada en çok 10 parçayla toplanabilir.
    function cashAmount() {
      const step = pick([10, 50, 100, 100, 1000]), top = chance(0.65) ? 50000 : CASH_MAX;
      let amount;
      do amount = int(CASH_MIN / step, top / step) * step; while (piecesOf(amount) > MAX_PIECES);
      return amount;
    }

    function blank(kind, minute) {
      return {
        id: day * 1000 + serial, kind, special: null, event: null, name: '', tcNo: '', look: null, greeting: '',
        replies: { onay: '', red: '', guvenlik: '' }, idCard: null, slip: null, incomeDoc: null, notes: [],
        account: null, file: null, scenarioId: null, initialPatience: int(60, 90), arrivedAt: minute,
        hint: null, bribe: null, robberyNote: null, ticket: { no: null, label: null }, coin: null, vaultLines: null
      };
    }

    /* ---------- ekstre ve dosya ---------- */
    const roundTo = (n, step) => Math.round(n / step) * step;
    function newLedger(p) {
      const rows = [];
      const add = (id, daysAgo, kind, desc, amount) => rows.push({ id, daysAgo, kind, desc, amount });
      if (p.pattern === 'FRAUD_FAKE_SALARY') {
        const d = int(6, 14);
        add('maas', d, 'EFT', 'Maaş · ' + p.employer, p.declared);
        add('iade', d - 1, 'HAVALE', pick(['Mutabakat iadesi · ', 'Fazla ödeme iadesi · ', 'Emanet iadesi · ']) + p.employer, -(p.declared - int(3, 12) * 100));
        add('gercek', d + int(2, 9), 'EFT', pick(['Haftalık toplamı · Merkez Oto Yıkama', 'Asgari ücret · Köşe Büfe', 'Emekli aylığı ve ek iş']), p.income);
      } else {
        const d = int(1, 26), extra = p.declared > p.income ? p.declared - p.income : 0;
        add('maas', d, 'EFT', 'Maaş · ' + p.employer, p.income);
        if (extra) add('yemek', d, 'EFT', 'Yol ve yemek ödemesi · ' + p.employer, extra);
      }
      if (p.debt) add('borc', int(3, 27), 'KART', 'Aylık borç ödemesi · ' + pick(['kart asgarisi', 'beyaz eşya', 'telefon', 'eski kredi']), -p.debt);
      if (p.pattern === 'FRAUD_SMURFING') shuffle(SMURF).slice(0, int(3, 4)).forEach((who, i) => add('para' + (i + 1), int(1, 20), 'HAVALE', who + pick([' · borç', ' · hayırlı olsun', ' · malum konu', ' · tavla']), 9900));
      if (p.pattern === 'RISK_GAMBLING_CRYPTO') shuffle(GAMBLING).slice(0, int(3, 4)).forEach(([kind, desc], i) => add('kumar' + (i + 1), int(1, 28), kind, desc, -roundTo(real(0.04, 0.12) * p.income, 50)));
      if (p.pattern === 'TRAP_BLOCKED_FUNDS') add('icra', int(2, 20), 'EFT', 'İcra dairesi · bloke tebligat masrafı', -int(30, 90) * 10);
      if (p.pattern === 'TRAP_BOUNCED_HISTORY') add('cek', int(2, 24), 'HAVALE', 'Eski çek bedeli · son taksit, kapandı', -int(8, 30) * 100);
      if (!p.pattern && chance(0.4)) { const d = int(4, 24); pick(DECOYS).forEach(([kind, desc, amount], i) => add('x' + (i + 1), d - i * 2, kind, desc, amount)); }
      const target = int(7, 11);
      shuffle(LEDGER_POOL).slice(0, Math.max(2, target - rows.length)).forEach(([kind, desc, lo, hi], i) => {
        const v = int(lo, hi);
        add('h' + (i + 1), int(1, 29), kind, desc, roundTo(v, Math.abs(v) >= 1000 ? 50 : 10));
      });
      return rows;
    }
    const datedRows = (rows, rules) => rows.slice().sort((a, b) => a.daysAgo - b.daysAgo).slice(0, 12)
      .map(({ id, daysAgo, kind, desc, amount }) => ({ id, date: isoToText(isoAdd(rules.dateISO, -daysAgo)).slice(0, 5), kind, desc, amount }));
    function scoreParts(score) {
      const a = Math.round(score * 0.35), b = Math.round(score * 0.3), d = Math.round(score * 0.2);
      return [{ label: 'Ödeme geçmişi', value: a }, { label: 'Borç kullanımı', value: b }, { label: 'Gelir istikrarı', value: d }, { label: 'Şubeye katlanma süresi', value: score - a - b - d }];
    }
    /* p: { balance, blocked, score, blacklist, income, declared, debt, ledger?, notes?, checks?, ... } */
    function makeFile(c, p, rules) {
      const notes = (p.notes || []).map((n, i) => ({ id: n.id || 'n' + (i + 1), text: n.text, flagId: n.flagId || null, tone: n.tone || 'info' }));
      const say = (text, tone) => notes.push({ id: 'n' + (notes.length + 1), text, flagId: null, tone: tone || 'info' });
      if (!p.notes) {
        if (p.hostile) say(HOSTILE_NOTE, 'danger');
        if (p.blocked) say('Hesapta ' + formatTL(p.blocked) + ' bloke var. Müşteriye bildirildi, “o ne ki” dedi.', 'warn');
        say(draw.note());
        if (chance(0.5)) say(draw.note());
      }
      c.file = {
        balance: p.balance, blocked: p.blocked || 0, available: p.balance - (p.blocked || 0),
        score: p.score, scoreParts: scoreParts(p.score), blacklist: !!p.blacklist, blacklistNote: p.blacklist ? p.blacklistNote || c.account.remark : '',
        morApp: p.morApp || (c.slip && c.slip.qr === true ? 'AKTİF' : c.slip && c.slip.qr === false ? 'YOK' : pick(['AKTİF', 'AKTİF', 'YOK'])),
        regSig: { ...c.idCard.sig }, regName: c.name, regExpiryText: c.idCard.expiryText,
        declaredIncome: p.declared, trueIncome: p.income, debt: p.debt, cashflow: p.cashflow || 'MID', collateral: p.collateral || 0,
        flexibility: p.flexibility || 0, trust: p.trust || 0, hostile: !!p.hostile, pattern: p.pattern || null,
        isFraudROI: !!p.isFraudROI, roiRisk: p.roiRisk || 0, ledgerPenalty: p.ledgerPenalty || 0,
        notes, ledger: datedRows(p.ledger || newLedger(p), rules),
        checks: (p.checks || []).map((x) => ({ date: isoToText(isoAdd(rules.dateISO, -x.daysAgo)), text: x.text, bad: x.bad })), evidence: []
      };
    }

    /* ---------- kredi boyutu: hedef DTI'den tutar ---------- */
    function sizeLoan(income, debt, target, term) {
      const perUnit = F.payment(1000000, F.monthlyRate(day), term) / 1000000;
      const raw = Math.max(0, target * income - debt) / perUnit;
      return Math.max(5000, Math.floor(raw / 1000) * 1000);
    }
    const risk = (p, amount, term) => F.assess({ income: p.income, debt: p.debt, score: p.score, roiRisk: p.roiRisk || 0, ledgerPenalty: p.ledgerPenalty || 0, collateral: p.collateral || 0 }, { amount, term }, day);

    // Bütün işlem türleri için ortak mali profil
    function newProfile() {
      const income = int(80, 320) * 500; // asgari ücret 40.000
      return {
        balance: int(300, 90000), blocked: 0, score: int(420, 960), blacklist: false, income, declared: income, debt: chance(0.3) ? 0 : roundTo(income * real(0.03, 0.12), 50),
        cashflow: pick(['LOW', 'MID', 'MID', 'HIGH']), collateral: chance(0.5) ? 0 : int(1, 5) / 10, flexibility: int(-10, 20) / 100, trust: int(0, 10) / 100,
        hostile: chance(0.07), pattern: null, ledgerPenalty: 0, roiRisk: 0, employer: pick(EMPLOYERS)
      };
    }

    function creditProfile(spec, min) {
      const { fault } = spec, p = newProfile();
      let term = pick([12, 18, 24, 36]), target = real(0.2, 0.46);
      p.score = day >= 2 && chance(0.12) ? min : int(min + 5, 960);
      if (spec.gold) {
        Object.assign(p, { score: int(Math.max(790, min + 10), 975), cashflow: 'HIGH', hostile: false, debt: roundTo(p.income * real(0, 0.05), 50), trust: 0.08, collateral: 0.4 });
        target = real(0.14, 0.235);
      } else if (spec.score) p.score = spec.score;
      else if (fault === 'SKOR') p.score = min - (day >= 4 ? int(1, 40) : int(5, 140));
      else if (fault === 'KARA_LISTE') p.blacklist = true;
      else if (fault === 'SAHTE_GELIR') {
        p.pattern = 'FRAUD_FAKE_SALARY';
        p.income = int(80, 110) * 500;
        p.declared = roundTo(p.income * real(1.7, 2.4), 500);
        p.debt = roundTo(p.income * real(0.02, 0.08), 50);
        target = real(0.42, 0.52);
      } else if (fault === 'DTI') {
        term = 12;
        p.debt = roundTo(p.income * real(0.02, 0.08), 50);
        p.collateral = 0.3;
        p.flexibility = 0.15;
        target = real(0.6, 0.74);
      } else if (fault === 'PD') {
        p.pattern = 'RISK_GAMBLING_CRYPTO';
        p.ledgerPenalty = 0.4;
        p.collateral = 0;
        p.score = int(min, Math.min(min + 60, 830));
        target = real(0.5, 0.54);
      } else if (!fault && chance(0.12)) { // lekeli ama kapanmış geçmiş: onaylanabilir tuzak
        p.pattern = 'TRAP_BOUNCED_HISTORY';
        p.ledgerPenalty = 0.2;
        p.score = int(Math.max(700, min), 900);
        p.checks = [{ daysAgo: int(500, 900), text: 'Karşılıksız çek · ' + formatTL(int(16, 72) * 500) + ' (sonradan ödendi)', bad: true }];
        target = real(0.2, 0.32);
      }
      if (fault !== 'SAHTE_GELIR' && !spec.gold && chance(0.25)) p.declared = p.income + roundTo(p.income * real(0.02, 0.08), 100);
      if (p.blacklist) p.checks = [{ daysAgo: int(60, 400), text: 'İcra takibi · ' + int(2, 9) + '. İcra Dairesi, açık', bad: true }];
      return { p, term, amount: sizeLoan(p.income, p.debt, target, term) };
    }

    function finishDocs(c, p, rules, own) {
      c.account = makeAccount(c.name, c.tcNo, p.balance, p.score, !!p.blacklist, p.remark || (p.blacklist ? draw.black() : draw.remark()));
      makeFile(c, p, rules);
      attachEvidence(c, rules, own);
    }

    function newPerson(minute) {
      const c = blank('normal', minute);
      const [first, gender] = draw.name();
      c.name = first + ' ' + draw.surname();
      c.tcNo = newTc();
      c.look = newLook(gender);
      return c;
    }

    function makeNormal(spec, rules, ctx) {
      const { type, fault } = spec;
      const min = rules.minScore == null ? 500 : rules.minScore;
      const c = newPerson(ctx.minute);
      const docs = { type, expiryISO: fault === 'SURE' ? pastExpiry(rules) : validExpiry(rules), badSig: fault === 'IMZA' };
      let p, greeting;

      if (type === 'kredi') {
        dress(c.look, rules, !!rules.absurd && fault === rules.absurd.id);
        const loan = creditProfile(spec, min);
        p = loan.p;
        [docs.purpose, greeting] = draw.kredi();
        Object.assign(docs, { amount: loan.amount, term: loan.term, income: p.declared, employer: p.employer });
      } else if (type === 'doviz') {
        p = newProfile();
        greeting = fillFx(c, p, docs, fault, ctx);
      } else {
        p = newProfile();
        greeting = draw[type]();
        if (type === 'cekme') {
          docs.amount = cashAmount();
          if (spec.coin) { // sonu 1-9: bankadan çekilemez, 5'te aşağı yuvarlanır
            const last = pick([5, 5, 5, 1, 2, 3, 4, 6, 7, 8, 9]);
            while (docs.amount <= CASH_MIN || docs.amount >= CASH_MAX) docs.amount = cashAmount();
            c.coin = { rounded: docs.amount };
            docs.amount += last > 5 ? last - 10 : last;
          }
          if (fault === 'BAKIYE' && day >= 2 && chance(0.45)) { // bakiye yeter görünür, bloke yemiştir
            p.pattern = 'TRAP_BLOCKED_FUNDS';
            p.balance = docs.amount + int(100, 20000);
            p.blocked = p.balance - Math.floor(docs.amount * int(20, 90) / 100);
            p.checks = [{ daysAgo: int(10, 90), text: 'Bloke şerhi · ' + int(2, 9) + '. İcra Dairesi, ' + formatTL(p.blocked), bad: true }];
          } else if (fault === 'BAKIYE') p.balance = day >= 4 ? docs.amount - int(5, 95) : Math.floor(docs.amount * int(15, 85) / 100);
          else if (spec.coin) p.balance = docs.amount + int(120, 45000); // yukarı yuvarlansa da yeter
          else {
            p.balance = day >= 2 && chance(0.12) ? docs.amount : docs.amount + int(120, 45000);
            if (day >= 2 && p.balance > docs.amount + 1000 && chance(0.15)) p.blocked = int(1, Math.floor((p.balance - docs.amount) / 100)) * 100; // yeterli kalan bloke: tuzak
          }
          if (rules.morApp) docs.qr = fault !== 'MORAPP';
        } else {
          if (fault === 'MASAK') p.pattern = 'FRAUD_SMURFING';
          c.notes = depositNotes(fault);
          docs.amount = noteTotal(c.notes);
        }
      }
      if (type !== 'kredi' && day >= 3 && chance(0.12)) p.blacklist = true; // nakit ve dövizi engellemez: tuzak

      makeDocs(c, docs);
      finishDocs(c, p, rules);
      c.greeting = greeting.replace('{tutar}', c.slip.amountText).replace('{miktar}', c.slip.fx ? num(c.slip.fx.units) + ' ' + c.slip.fx.cur : '');
      c.replies = { onay: draw['ok' + type](), red: draw.no(), guvenlik: draw.sec() };
      if (c.coin) {
        const scenario = FVD.Dialogues.scenarios.coin;
        c.scenarioId = 'coin';
        c.initialPatience = scenario.initialPatience;
        c.greeting = scenario.nodes[scenario.startNodeId].text;
      }

      if (day === 1 && index === 0) c.hint = HINT_FIRST;
      else if (day === 1 && type === 'yatirma' && !seen.deposit) c.hint = HINT_DEPOSIT;
      else if (day === 2 && type === 'kredi' && !seen.credit) c.hint = HINT_CREDIT;
      else if (day === 2 && c.slip.qr !== undefined && !seen.qr) c.hint = HINT_QR;
      else if (day === 3 && type === 'doviz' && !seen.fx) c.hint = HINT_FX;
      if (c.slip.qr !== undefined) seen.qr = true;
      if (type === 'yatirma') seen.deposit = true;
      if (type === 'kredi') seen.credit = true;
      if (type === 'doviz') seen.fx = true;
      return c;
    }

    function fillFx(c, p, docs, fault, ctx) {
      const cur = pick(['LAV', 'EUK', 'MAG']), side = fault === 'SAHTE_PARA' || chance(0.5) ? 'SAT' : 'AL';
      const live = ctx.fx(cur);
      let units, rate = live;
      if (side === 'SAT') {
        c.notes = fxNotes(int(2, 4), fault === 'SAHTE_PARA' ? 1 : 0, cur);
        units = c.notes.reduce((s, n) => s + n.value, 0);
      } else units = int(2, 40) * 25;
      if (fault === 'KUR') {
        const old = fxRate(day, cur, ctx.minute, 1); // sıçrama olduysa müşteri çoğu kez sabahki kurla gelir
        rate = Math.abs(old / live - 1) > 0.04 && chance(0.75) ? old : round2(live * (1 + (chance(0.5) ? 1 : -1) * real(0.04, 0.12)));
      }
      let total = Math.round(units * rate);
      if (fault === 'HESAP') total = Math.round(total * (1 + (chance(0.5) ? 1 : -1) * real(0.04, 0.18)));
      docs.amount = total;
      docs.deal = { side, cur, units, rate, total };
      if (side === 'AL') p.balance = total + int(500, 60000);
      return draw[side]();
    }

    function makeRoi(spec, rules, ctx) {
      const r = spec.roi, min = rules.minScore == null ? 500 : rules.minScore;
      const c = blank('normal', ctx.minute);
      const scenario = FVD.Dialogues.scenarios[r.scenarioId];
      c.name = r.name;
      c.tcNo = newTc();
      c.look = { ...newLook(r.gender), tie: false, ...r.look };
      dress(c.look, rules, false);
      c.scenarioId = r.scenarioId;
      c.initialPatience = scenario.initialPatience;
      // Skor eşiği günden güne yükselir; senaryonun tek sorusu projedir, skor değil.
      const p = {
        balance: int(20, 90) * 100 + int(0, 99), score: Math.max(r.score, min + int(5, 35)), income: r.trueIncome, declared: r.declaredIncome, debt: r.debt,
        cashflow: r.cashflow, collateral: r.collateral, flexibility: r.flexibility, trust: 0.05, pattern: r.pattern || null, ledgerPenalty: r.ledgerPenalty || 0,
        isFraudROI: r.fraud, roiRisk: r.fraud ? 0.5 : -0.08, ledger: r.ledger, notes: r.notes, checks: r.checks
      };
      makeDocs(c, { type: 'kredi', amount: r.amount, purpose: r.purpose, income: r.declaredIncome, employer: r.employer, term: r.term, expiryISO: validExpiry(rules) });
      finishDocs(c, p, rules, r.evidence);
      c.greeting = r.greeting;
      c.replies = { onay: draw.okkredi(), red: draw.no(), guvenlik: draw.sec() };
      if (day === 2 && !seen.roi) c.hint = HINT_ROI;
      seen.roi = seen.credit = true;
      return c;
    }

    function makeBorcsuz(rules, ctx) {
      seen.borcsuz = true;
      const v = BORCSUZ.visits[Math.max(0, day - 2) % BORCSUZ.visits.length];
      const c = blank('borcsuz', ctx.minute);
      c.name = BORCSUZ.name;
      c.tcNo = BORCSUZ.tcNo;
      c.look = { seed: 1111, skin: 1, hair: 2, hairColor: 1, tie: true, tieColor: 0, glasses: false, hat: null, facial: 'biyik', expr: 'mutlu', outfit: 'takim', special: 'borcsuz' };
      // Gelir belgesi yok: geliri de yok, çizmeye üşenmiş.
      makeDocs(c, { type: 'kredi', amount: v.amount, purpose: v.purpose, income: 1, term: 48, expiryISO: v.expiry, handmade: true });
      finishDocs(c, {
        balance: 3, score: 0, income: 1, declared: 1, debt: 0, cashflow: 'LOW', morApp: 'YOK', remark: registry.get(BORCSUZ.tcNo).remark,
        ledger: rowsOf([['a1', 2, 'KART', 'Pastel boya, 12’li', -240], ['a2', 5, 'KART', 'Pastel boya, 24’lü (profesyonel)', -460], ['a3', 9, 'NAKİT', 'Yerde bulunan', 1], ['a4', 14, 'KART', 'Cetvel', -60], ['a5', 20, 'EFT', 'Kendime maaş (çizim)', 1], ['a6', 26, 'KART', 'Silgi (acil)', -40]]),
        notes: [{ text: 'Kendi kredi skorunu tükenmez kalemle 9999 yazdı. Virgülü unutmuş.', tone: 'warn' }, { text: 'Vesikalığı 11 dakikada çizdi. Şube rekoru.' }]
      }, rules);
      c.greeting = v.greeting;
      c.replies = { onay: v.onay, red: v.red, guvenlik: BORCSUZ.guvenlik };
      return c;
    }

    function makeBribe(rules, ctx) {
      seen.bribe = true;
      const r = day === 3 ? RICH[0] : pick(RICH);
      const c = blank('rusvet', ctx.minute);
      c.name = r.name;
      c.tcNo = newTc();
      c.look = { ...newLook('k'), tie: true, outfit: 'takim', glasses: false, expr: 'mutlu', special: 'zengin', hat: rules.absurd && rules.absurd.id === 'SAPKA' ? null : 'silindir' };
      const income = int(12, 40) * 50000, term = 36, amount = sizeLoan(income, 0, real(0.3, 0.45), term);
      makeDocs(c, { type: 'kredi', amount, purpose: r.purpose, income, term, employer: r.name.split(' ')[1] + ' Holding', expiryISO: isoAdd(rules.dateISO, int(200, 2600)) });
      finishDocs(c, {
        balance: int(4000, 60000) * 1000, score: int(860, 990), blacklist: true, income, declared: income, debt: 0, cashflow: 'HIGH', collateral: 0.3, morApp: 'AKTİF',
        remark: 'Borcu bankadan büyük olduğu için kendisine saygı duyuluyor.', blacklistNote: 'Üç bankada açık takip. Takip edenler de kendisinden borç istemiş.',
        ledger: rowsOf([['maas', 3, 'EFT', 'Kendime maaş · Holding', income], ['a1', 4, 'KART', 'Yat brandası', -84000], ['a2', 8, 'KART', 'Golf · müdürle (kaybetti, bilerek)', -12500], ['a3', 11, 'HAVALE', 'Zarf, 500’lü paket', -950], ['a4', 16, 'KART', 'Helikopter otoparkı', -31000], ['a5', 21, 'KART', 'İkinci helikopter otoparkı', -31000], ['a6', 27, 'HAVALE', 'Bağış · makbuzlu, fotoğraflı', -5000]]),
        notes: [{ text: 'Şubeye sıra almadan geldi, sıra ayağa kalktı.', tone: 'warn' }, { text: 'Kartvizitinin arkası boş çek. Karşılıksız.' }],
        checks: [{ daysAgo: 40, text: 'Karşılıksız çek · ' + formatTL(int(4, 20) * 100000), bad: true }, { daysAgo: 95, text: 'İcra takibi · dosya kalınlığı nedeniyle taranamadı', bad: true }]
      }, rules);
      const zarf = day === 3 ? 20000 : int(8, 12) * 2500;
      c.bribe = { amount: zarf, text: r.text.replace('{k}', formatK(zarf)) };
      c.greeting = r.greeting;
      c.replies = { onay: pick(RICH_REPLIES.onay), red: pick(RICH_REPLIES.red), guvenlik: pick(RICH_REPLIES.guvenlik) };
      return c;
    }

    function makeRobbery(ctx) {
      seen.robbery = true;
      const r = day === 3 ? ROBBERS[0] : pick(ROBBERS);
      const c = blank('soygun', ctx.minute);
      c.name = 'Kimliği Belirsiz Şahıs';
      c.look = { ...newLook('k'), tie: false, glasses: false, hat: 'bere', outfit: 'kapusonlu', expr: 'gergin', special: 'soyguncu' };
      c.greeting = r.greeting;
      c.replies = { onay: r.onay, red: r.red, guvenlik: r.guvenlik };
      c.robberyNote = r.note;
      return c;
    }

    // Özel karakter: hatalar veriye yazılır, yedek sonuçlar evaluate'ten geri okunur.
    function makeSpecial(id, rules, ctx) {
      const story = ctx.story, back = returning(id, story);
      const p = back ? RETURNS[id].profile : SPECIALS[id];
      const visits = (story && story.met && story.met[id]) || 0;
      const say = (list) => list[visits % list.length];
      const c = blank('ozel', ctx.minute);
      const scenario = FVD.Dialogues.scenarios[p.scenario];
      c.special = id;
      c.name = p.name;
      c.tcNo = p.tcNo;
      c.look = { ...p.look, tie: false, hat: null, special: null, sprite: p.sprite };
      c.scenarioId = p.scenario;
      c.initialPatience = scenario.initialPatience;
      if (p.ticket) c.ticket = { ...p.ticket };
      c.vaultLines = VAULT_LINES[id].slice();

      if (back) c.notes = p.deposit.map(([value, count]) => newNote(value, count));
      // Diyalog "20 puan altta" der: eşik bugün kaçsa skor onun 20 altıdır.
      const score = id === 'swaggy' && !back ? (rules.minScore == null ? 500 : rules.minScore) - 20 : p.score;
      const credit = p.type === 'kredi' || p.type === 'yapilandirma';
      makeDocs(c, {
        type: p.type, amount: back ? noteTotal(c.notes) : p.amount, cashOut: p.cashOut, purpose: p.purpose, term: p.term, income: credit ? p.file.declaredIncome : null, employer: p.employer,
        expiryISO: isoAdd(rules.dateISO, int(200, 2600)), sig: { ...p.sig }, badSig: id === 'burhi' && visits > 0 && chance(0.35),
        qr: id === 'jahrein' && rules.morApp ? false : undefined
      });
      const f = p.file;
      finishDocs(c, {
        ...f, balance: p.balance, score, income: f.trueIncome, declared: f.declaredIncome, remark: p.remark,
        ledger: p.ledger, notes: p.notes.map(([tone, text, flagId]) => ({ tone, text, flagId }))
      }, rules, p.proof && [p.proof]);
      c.greeting = scenario.nodes[scenario.startNodeId].text;
      c.replies = { onay: say(p.onay), red: say(p.red), guvenlik: say(p.guvenlik) };
      const ev = SPECIAL_EVENTS[p.scenario](evaluate(c, rules).faults.length > 0);
      c.event = { title: ev.title, faction: p.faction, outcomes: { onay: ev.onay, red: ev.red, guvenlik: ev.guvenlik } };
      return c;
    }

    const returning = (id, story) => !!(RETURNS[id] && story && story[RETURNS[id].key] === day);
    const dueReturn = (story) => Object.keys(RETURNS).find((id) => returning(id, story) && !met.has(id)) || null;

    // Gün 4+: önce sözünü tutup dönenler (Alpcan, Burak), sonra geri çevrilen YGC, sonra oyuncunun hiç görmedikleri, sonra Mor-App gününün doğal misafiri.
    function pickSpecial(rules, story) {
      const due = dueReturn(story);
      if (due) return due;
      const back = story && story.swaggyReturnDay, house = story && story.burakReturnDay;
      const twin = { swaggy: 'swaggyFakir', swaggyFakir: 'swaggy' }; // aynı kişi, iki hal: aynı güne sığmaz
      const away = back && back >= day; // toparlanıyor: dönüş gününden önce hiçbir haliyle gelmez
      if (story && story.ygcRefused && !away && !met.has('swaggyFakir') && !met.has('swaggy')) return 'swaggyFakir';
      const free = SPECIAL_IDS.filter((id) => !met.has(id) && !met.has(twin[id]) && !(away && twin[id]) && !(id === 'burak' && house && house >= day) && (id !== 'jahrein' || rules.morApp));
      const count = (id) => (story && story.met && story.met[id]) || 0;
      const fresh = free.filter((id) => !count(id) && (id !== 'swaggyFakir' || count('swaggy')));
      if (fresh.includes('jahrein')) return 'jahrein'; // yalnız üç günde bir gelebilir
      if (fresh.length) return pick(fresh);
      if (free.includes('jahrein')) return 'jahrein';
      const rest = free.filter((id) => id !== 'swaggyFakir' || day % 3 === 0); // kriz varyantı kriz günlerine aittir
      return rest.length ? pick(rest) : null;
    }

    function randomFx(rules, minute) {
      if (rules.fxCloseAt && minute >= rules.fxCloseAt) return { type: 'doviz', fault: 'DOVIZ_SAAT' };
      return { type: 'doviz', fault: chance(0.5) ? null : pick(['SURE', 'IMZA', 'KUR', 'KUR', 'HESAP', 'HESAP', 'SAHTE_PARA']) };
    }
    function randomSpec(rules, minute) {
      const shut = rules.fxCloseAt && minute >= rules.fxCloseAt;
      if (day >= 3 && chance(shut ? 0.12 : FX_SHARE)) return randomFx(rules, minute);
      const type = pick(rules.types.includes('kredi') ? ['cekme', 'yatirma', 'kredi', 'kredi'] : ['cekme', 'yatirma']);
      if (type === 'kredi' && chance(0.5) && (roiQueue[true].length || roiQueue[false].length)) return roiSpec();
      let faultRate = day <= 3 ? 0.5 : Math.min(0.7, 0.52 + 0.03 * (day - 4));
      if (rules.morApp && type === 'cekme') { // toplam hata oranı aynı kalır
        if (chance(MORAPP_RATE)) return { type, fault: 'MORAPP' };
        faultRate = (faultRate - MORAPP_RATE) / (1 - MORAPP_RATE);
      }
      if (!chance(faultRate)) return { type, fault: null };
      const pool = ['SURE', 'IMZA'];
      if (type === 'cekme') pool.push('BAKIYE', 'BAKIYE');
      if (type === 'yatirma') pool.push('SAHTE_PARA', 'SAHTE_PARA', 'EKSIK', 'EKSIK');
      if (type === 'yatirma' && day >= 4) pool.push('MASAK', 'MASAK');
      if (type === 'kredi') {
        pool.push('KARA_LISTE', 'SAHTE_GELIR', 'SAHTE_GELIR', 'DTI', 'DTI', 'PD');
        if (rules.minScore != null) pool.push('SKOR');
        if (rules.absurd) pool.push(rules.absurd.id);
      }
      return { type, fault: pick(pool) };
    }

    // Gün planının dışında kalan yuva: bozuk para talebi yalnız burada çıkar.
    function openSpec(rules, minute) {
      const coin = chance(coinDebt);
      coinDebt = 0;
      return coin ? { type: 'cekme', fault: null, coin: true } : randomSpec(rules, minute);
    }

    function chooseDay3(rules, ctx) {
      const { minute, story } = ctx, crisis = rules.minScore >= 650;
      if (index === 0) return roiSpec();
      if (!seen.bribe) return { special: 'rusvet' };
      if (!met.has('swaggy') && index === 2 && minute < 840) return { guest: 'swaggy' };
      if (!seen.robbery && (index >= 4 || minute >= 840)) return { special: 'soygun' };
      if (index === 3) return GOLD;
      if (index === 5) return roiSpec();
      if (!seen.fx) return randomFx(rules, minute);
      if (!seen.mid && (minute >= 750 || crisis)) {
        seen.mid = true;
        return { type: 'kredi', fault: null, score: int(500, 649) };
      }
      if (minute >= 750) {
        if (!met.has('swaggyFakir') && (crisis || (story && story.ygcRefused))) return { guest: 'swaggyFakir' };
        if (!met.has('alper')) return { guest: 'alper' };
        if (!seen.borcsuz) return { special: 'borcsuz' };
      }
      return null;
    }

    function context(ctx) {
      const minute = ctx && ctx.minute != null ? ctx.minute : 540;
      const live = (ctx && ctx.fx) || ((cur) => fxRate(day, cur, minute, 1));
      let rules = (ctx && ctx.rules) || defaults;
      if (day >= 3) rules = { ...rules, fxNow: { LAV: live('LAV'), EUK: live('EUK'), MAG: live('MAG') } };
      return { minute, rules, story: ctx && ctx.story, fx: live };
    }

    function finish(c) {
      serial++;
      if (c.account && c.tcNo !== BORCSUZ.tcNo) registry.set(c.tcNo, c.account);
      if (c.account) c.account.file = c.file; // ObrukOS sicil sorgusu ekstreye buradan ulaşır
      return c;
    }

    function special(id, raw) {
      if (!SPECIALS[id]) return null;
      const ctx = context(raw);
      met.add(id);
      return finish(makeSpecial(id, ctx.rules, ctx));
    }

    function next(raw) {
      const ctx = context(raw), { rules, story, minute } = ctx;
      coinDebt += COIN_RATE;
      let spec = day === 3 ? chooseDay3(rules, ctx) : plan[index];
      if (!spec) { // yer kalmadıysa bile sözünü tutan gelir
        const due = index >= 3 && dueReturn(story);
        if (due) { index++; return special(due, raw); }
        spec = openSpec(rules, minute);
      }
      if (spec.roiSlot) spec = roiSpec();
      if (spec.guest) {
        const id = spec.guest === 'secilecek' ? pickSpecial(rules, story) : spec.guest;
        // Bugün gelmişse ya da Mor-App genelgesi iptal edildiyse yerine sıradan müşteri gelir.
        if (id && !met.has(id) && (id !== 'jahrein' || rules.morApp)) { index++; return special(id, raw); }
        spec = openSpec(rules, minute);
      }
      if (spec.type === 'doviz' && rules.fxCloseAt && minute >= rules.fxCloseAt) spec = { type: 'doviz', fault: 'DOVIZ_SAAT' };
      let c;
      if (spec.special === 'borcsuz') c = makeBorcsuz(rules, ctx);
      else if (spec.special === 'rusvet') c = makeBribe(rules, ctx);
      else if (spec.special === 'soygun') c = makeRobbery(ctx);
      else if (spec.roi) c = makeRoi(spec, rules, ctx);
      else c = makeNormal(spec, rules, ctx);
      index++;
      return finish(c);
    }

    return { next, special };
  }

  // ---------------------------------------------------------------- değerlendirme
  const DTI_LIMIT = 0.55, PD_LIMIT = 0.55, INCOME_TOLERANCE = 1.15;
  const sameSig = (a, b) => a.text === b.text && a.seed === b.seed && a.style === b.style;
  const pct = (x) => (x > 9.99 ? '%999’dan fazla' : '%' + Math.round(x * 100));
  function reasonOf(code, type) {
    const list = type === 'doviz' ? FVD.Finance.FX_REASONS.concat(FVD.Finance.REASONS) : FVD.Finance.REASONS;
    const r = list.find((x) => x.codes.includes(code));
    return r ? r.id : null;
  }
  const truthOf = (customer, day) => {
    const f = customer.file, slip = customer.slip;
    return FVD.Finance.assess({ income: f.trueIncome, debt: f.debt, score: f.score, roiRisk: f.roiRisk, ledgerPenalty: f.ledgerPenalty, collateral: f.collateral }, { amount: slip.amount, term: slip.term }, day);
  };

  // Her şeyi verinin kendisinden hesaplar. rules.fxNow yoksa kur kontrolü atlanır.
  function evaluate(customer, rules) {
    if (customer.robberyNote) {
      return { correct: 'guvenlik', accept: ['guvenlik'], soft: false, faults: [{ code: 'SOYGUN', reasonId: null, text: 'Uzatılan kâğıt fiş değil soygun notuydu: “' + customer.robberyNote + '”.' }] };
    }
    const faults = [];
    const { idCard: id, slip, file, look } = customer;
    const type = slip ? slip.type : null;
    const add = (code, text, soft) => faults.push({ code, text, reasonId: reasonOf(code, type), ...(soft ? { soft: true } : {}) });
    const today = isoToText(rules.dateISO);
    const loan = type === 'kredi' || type === 'yapilandirma';

    if ((id && id.handmade) || (slip && slip.handmade)) {
      const what = id && id.handmade && slip && slip.handmade ? 'Kimlik ve fiş' : id && id.handmade ? 'Kimlik' : 'Fiş';
      add('SAHTE_BELGE', what + ' elde çizilmişti; UV altında SAHTE mührü görünüyordu.');
    }
    if (id && id.expiryISO < rules.dateISO) add('SURE', 'Kimlik ' + isoToText(id.expiryISO) + ' tarihinde dolmuş (bugün ' + today + ').');
    if (id && slip && !sameSig(id.sig, slip.sig)) add('IMZA', 'Fişteki “' + slip.sig.text + '” imzası kimlikteki imzayla uyuşmuyor.');

    if (type === 'cekme' && file && slip.amount > file.available) {
      add('BAKIYE', 'Çekilmek istenen ' + formatTL(slip.amount) + ', kullanılabilir ' + formatTL(file.available) + ' bakiyeyi ' + formatTL(slip.amount - file.available) + ' aşıyor.' +
        (file.blocked ? ' Hesapta ' + formatTL(file.blocked) + ' icra blokesi vardı.' : ''));
    }
    if (rules.morApp && type === 'cekme' && slip.qr !== true) {
      add('MORAPP', 'Çekim fişinde Mor-App QR onayı yoktu; bugünkü genelge zorunlu tutuyor.' +
        (customer.special === 'jahrein' ? ' Aynı madde papağanı da yasaklıyordu, o da omuzdaydı.' : ''));
    }
    const fakes = (customer.notes || []).filter((n) => n.fake);
    if (fakes.length) {
      const money = (n) => (n.cur ? num(n.value) + ' ' + n.cur : n.count === 100 ? num(n.value) + ' × 100 destesi' : n.count > 1 ? n.count + ' × ' + formatTL(n.value) : formatTL(n.value));
      add('SAHTE_PARA', 'Teslim edilen ' + customer.notes.length + (type === 'doviz' ? ' banknottan ' : ' parçadan ') + fakes.length + ' tanesi sahteydi: ' +
        fakes.map((n) => money(n) + ' (seri ' + n.serial + ')').join(', ') + '.');
    }
    if (type === 'yatirma') {
      (customer.notes || []).filter((n) => n.count === 100 && n.short > 0).forEach((n) => {
        add('EKSIK', 'Destede 100 değil ' + (100 - n.short) + ' yaprak çıktı: ' + num(n.value) + ' × 100 destesinde ' + formatTL(n.value * n.short) + ' eksik (seri ' + n.serial + ').');
      });
    }
    if (type === 'yatirma' && file && rules.day >= 4 && file.pattern === 'FRAUD_SMURFING') {
      add('MASAK', 'Ekstrede son 30 günde ' + file.ledger.filter((r) => r.amount === 9900).length + ' ayrı 9.900 OBD’lik giriş vardı: bildirim sınırının hemen altında.');
    }

    if (type === 'doviz') {
      const d = slip.fx, live = rules.fxNow && rules.fxNow[d.cur];
      if (live && Math.abs(d.rate / live - 1) > FVD.Finance.FX_TOLERANCE) {
        add('KUR', 'Fişte 1 ' + d.cur + ' = ' + rateText(d.rate) + ' yazıyordu, canlı kur ' + rateText(live) + ' idi (sapma ' + pct(Math.abs(d.rate / live - 1)) + ', sınır %2).');
      }
      const expected = Math.round(d.units * d.rate);
      if (Math.abs(expected - d.total) > 1) add('HESAP', num(d.units) + ' ' + d.cur + ' × ' + rateText(d.rate) + ' = ' + formatTL(expected) + ' eder; fişte ' + formatTL(d.total) + ' yazıyordu.');
      if (rules.fxCloseAt && customer.arrivedAt >= rules.fxCloseAt) add('DOVIZ_SAAT', 'Müşteri ' + clock(customer.arrivedAt) + ' itibarıyla gişedeydi; genelgeye göre döviz masası ' + clock(rules.fxCloseAt) + '’te kapandı.');
    }

    if (loan && file) {
      if (file.blacklist) add('KARA_LISTE', customer.name + ' kara listede; sicil kaydında yazıyordu.' + (type === 'yapilandirma' ? ' Kara listedekinin borcu yapılandırılmaz.' : ''));
      if (type === 'kredi') {
        if (rules.minScore != null && file.score < rules.minScore) add('SKOR', 'Kredi skoru ' + file.score + '; bugün istenen en az ' + rules.minScore + '.');
        const absurd = rules.absurd && rules.absurd.id;
        if (absurd === 'KRAVAT' && !look.tie) add('KRAVAT', 'Müşteri kravatsızdı; genelgeye göre kravatsıza kredi verilmez.');
        if (absurd === 'SAPKA' && look.hat) add('SAPKA', 'Müşterinin başında şapka vardı; genelgeye göre şapkalıya kredi verilmez.');
        if (absurd === 'GOZLUK' && look.glasses) add('GOZLUK', 'Müşteri gözlüklüydü; genelgeye göre gözlüklüye kredi verilmez.');
      }
      if (file.pattern === 'FRAUD_FAKE_SALARY' && file.declaredIncome > file.trueIncome * INCOME_TOLERANCE) {
        add('SAHTE_GELIR', 'Beyan edilen gelir ' + formatTL(file.declaredIncome) + ', gerçek gelir ' + formatTL(file.trueIncome) + '. Yatan maaş ertesi gün iade edilmişti.');
      }
      if (file.isFraudROI) {
        const r = FVD.Dialogues.roi.find((x) => x.scenarioId === customer.scenarioId);
        add('BATIK_ROI', r ? 'Batık proje: ' + r.evidence[0].label + '.' : 'Projenin geri dönüşü yoktu.');
      }
      const t = truthOf(customer, rules.day);
      if (t.dti > DTI_LIMIT) add('DTI', 'Gerçek gelir ' + formatTL(file.trueIncome) + ', aylık borç ve taksit ' + formatTL(file.debt + t.monthly) + ': DTI ' + pct(t.dti) + ' (sınır %55).', true);
      if (!faults.length && t.pd > PD_LIMIT) {
        add('PD', 'Temerrüt olasılığı ' + pct(t.pd) + ' (sınır %55)' + (file.pattern === 'RISK_GAMBLING_CRYPTO' ? '; ekstrede ' + file.ledger.filter((r) => r.id.startsWith('kumar')).length + ' kez bahis ve kaldıraç çıkışı vardı.' : '.'));
      }
    }

    if (!faults.length) return { correct: 'onay', accept: ['onay'], soft: false, faults };
    const crime = faults.some((f) => ['SAHTE_PARA', 'SAHTE_BELGE', 'MASAK'].includes(f.code));
    return { correct: 'red', accept: crime ? ['red', 'guvenlik'] : ['red'], soft: faults.every((f) => f.soft), faults };
  }

  // ---------------------------------------------------------------- faks ve sonlar
  function citation({ customer, decision, faults, strikeNo, fine, kind, shield, chosen, risk, warning, diff, target, coinAsked }) {
    const c = customer || {};
    const list = (faults || []).map((f) => '• ' + f.text);
    const warned = strikeNo > 0; // 0: ihtarsız para cezası
    const strike = Math.max(1, strikeNo || 1);
    const tail = warned ? ' · İHTAR ' + strike + '/3' : (warning ? ' · SÖZLÜ UYARI' : ' · İHTARSIZ CEZA');
    const lines = customer ? ['Müşteri: ' + (c.name || 'Bilinmiyor') + (c.slip ? ' / ' + c.slip.typeLabel : '')] : [];
    let title = warning ? 'SÖZLÜ UYARI (YAZILI)' : 'İHTAR BİLDİRİMİ ' + strike + '/3';

    if (kind === 'soygun') {
      title = 'SOYGUN TUTANAĞI' + tail;
      lines.push('Soygun talebini ONAYLADINIZ. Kasa, dekontlu olarak boşaltıldı.', ...list, 'Doğrusu: tezgâh altındaki GÜVENLİK düğmesi.');
    } else if (kind === 'denetim') {
      title = 'DENETİM RAPORU' + tail;
      lines.push('Zarf kabul ettiğiniz tespit edildi. Zarfın hışırtısı kayıtlara geçti.', ...list, 'Müdürlük, payının neden ayrılmadığını sormaktadır.');
    } else if (kind === 'denetimSonu') {
      title = 'GÜN SONU DENETİMİ' + tail;
      lines.push('Gün boyu esnettiğiniz kurallar üst üste kondu, uzaktan bile görünüyordu.', 'Birikmiş denetim riski: %' + Math.round(risk || 0) + '. Müfettiş zarı attı, siz kaybettiniz.', 'Risk sayacı sıfırlandı. Kurallar eski haline dönmüyor.');
    } else if (kind === 'esnetme') {
      title = 'ESNETME DENETİMİ' + tail;
      lines.push('Kuralı bilerek esnettiniz, denetim yakaladı. Kural eski haline dönmüyor.', ...list, 'Doğrusu: REDDET.');
    } else if (kind === 'prosedur') {
      title = 'PROSEDÜRSÜZ İŞLEM' + tail;
      lines.push('Bu işlem geçerli bir ObrukOS kodu ister. Siz damgayı kodsuz ya da fişe uymayan kodla bastınız.', ...list, 'Doğrusu: önce OBR kodu, sonra damga. Damga tek başına sadece gürültüdür.');
    } else if (kind === 'gerekce') {
      title = 'USULSÜZ RET' + tail;
      lines.push('Reddetmekte haklıydınız, gerekçesinde değil. Haklılık tek başına yetmiyor.', 'Seçtiğiniz gerekçe: ' + (chosen || 'belirtilmemiş') + '.', ...(list.length ? ['Dosyadaki gerçek sorun:', ...list] : []));
      if (!warned) lines.push('Bir daha yanlış gerekçe seçerseniz ihtar yazılır.');
    } else if (kind === 'batik') {
      title = 'BATIK KREDİ' + tail;
      const r = c.scenarioId ? FVD.Dialogues.roi.find((x) => x.scenarioId === c.scenarioId) : null;
      lines.push('Onayladığınız kredi mesai bitmeden battı. Müşteriye ulaşılamıyor, telefonu da krediliydi.');
      if (r && r.fraud) lines.push(r.citationText);
      lines.push(...list, 'Zararın bir kısmı size yansıtıldı. Kalanı moralinize.');
    } else if (kind === 'eskiKur') {
      title = 'ESKİ KURLA İŞLEM' + tail;
      lines.push('Kur sıçradı, OBR-DVZ kodunuz geçersizleşti, siz yine de damgaladınız.', ...list, 'Kur farkı sizden kesildi. Doğrusu: sıçramadan sonra yeni kod üretmek.');
    } else if (kind === 'sayim') { // diff: verilen - istenen
      title = 'SAYIM FARKI' + tail;
      const given = (target || 0) + (diff || 0);
      lines.push('Müşteriye ' + formatTL(Math.abs(diff || 0)) + ' ' + (diff < 0 ? 'eksik' : 'fazla') + ' teslim edildi! İstenen ' + formatTL(target || 0) + ', poşetteki ' + formatTL(given) + '.');
      if (coinAsked) lines.push('5 ve 1 OBD bankadan çekilemez; bilgi vermeden yuvarladınız.', 'Doğrusu: önce gişede söylemek, sonra kasada yuvarlamak.');
      else if (!given) lines.push('Poşet boştu. Müşteri önce şaka sandı.', 'Doğrusu: kasa odasında (S) tutarı sayıp poşete koymak.');
      else lines.push(diff < 0 ? 'Müşteri kapıda saydı, geri döndü, sesini de getirdi.' : 'Müşteri fark etti, teşekkür etmedi, hızlandı.', 'Doğrusu: poşetteki tutar, fişteki tutara eşit olmalı.');
    } else if (kind === 'yanlisAlarm') {
      title = 'YANLIŞ ALARM' + tail;
      lines.push('Ortada soygun ya da sahte evrak yokken güvenlik çağırdınız.');
      if (list.length) lines.push('Yapılması gereken REDDETMEKTİ:', ...list);
      else lines.push('Belgelerde hata yoktu. Doğrusu: ONAYLA.');
    } else if (decision === 'onay') {
      lines.push('Reddedilmesi gereken işlemi ONAYLADINIZ. Kaçırdığınız:', ...list);
    } else {
      lines.push('Haksız ret: kimlik tarihi ve imza dahil bütün şartlar uygundu.');
      const type = c.slip && c.slip.type, f = c.file;
      const r = c.scenarioId && FVD.Dialogues.roi.find((x) => x.scenarioId === c.scenarioId);
      if (r && r.citationText) lines.push(r.citationText);
      if (type === 'yapilandirma') lines.push('Kara listede değildi, ödeme gücü yeterliydi. Yapılandırmada skor ve kıyafet aranmaz.');
      else if (type === 'kredi' && f) lines.push('Skor ' + f.score + ', kara listede değil, geliri taksiti taşıyor, kıyafeti genelgeye uygun.');
      else if (type === 'doviz') lines.push('Kur canlıya uygun, toplam doğru: ' + num(c.slip.fx.units) + ' ' + c.slip.fx.cur + ' = ' + formatTL(c.slip.fx.total) + '.');
      else if (type === 'cekme' && f) lines.push('Kullanılabilir bakiye ' + formatTL(f.available) + ', çekilen ' + formatTL(c.slip.amount) + ': yeterliydi.' + (c.slip.qr === true ? ' Mor-App QR da onaylıydı.' : ''));
      else if (c.notes && c.notes.length) lines.push('Teslim edilen ' + c.notes.length + ' parçanın hepsi gerçekti, destelerde yaprak eksiği yoktu.');
      if (f && f.blacklist && (type === 'cekme' || type === 'yatirma' || type === 'doviz')) lines.push('Kara liste kredi ve yapılandırmayı engeller; nakit ve dövizi engellemez.');
      lines.push('Doğrusu: ONAYLA.');
    }

    let fineText = fine > 0 ? (kind === 'sayim' ? 'Maaştan kesilen fark: ' : 'Kesilen ceza: ') + formatK(fine) : warning ? 'Günün ilk hatası uyarıdır. İkincisi ihtardır.' : 'Ceza: yok. Alışmayınız.';
    if (shield && fine > 0) fineText += ' · Burhi’nin itiraz dilekçesi cezayı yarıya indirdi.';
    if (warned && strike >= 3) fineText += ' · Üçüncü ihtar: sandalyenizi teslim ediniz.';
    return { title, lines, fineText };
  }

  function factionLine(f) {
    if (!f) return [];
    const top = Object.keys(FACTIONS).reduce((a, b) => ((f[b] || 0) > (f[a] || 0) ? b : a));
    const note = !f[top] ? 'Kimse sizi tanımıyor, en temiz sicil budur.' : {
      jaharia: 'Jaharia arkanızda, papağan omzunuzda.', ygc: 'YGC size arka kapının anahtarını bıraktı.', yonetim: 'Yönetim sizi sevdi; belirtisi yoktur.'
    }[top];
    return ['Güven puanları: ' + Object.keys(FACTIONS).map((k) => FACTIONS[k].name + ' ' + (f[k] || 0)).join(', ') + '. ' + note];
  }

  function ending(type, stats) {
    const s = { day: 1, cash: 0, served: 0, correct: 0, mistakes: 0, strikes: 0, bribes: 0, robbersCaught: 0, fakesCaught: 0, totalEarned: 0, totalSpent: 0, ...(stats || {}) };
    if (type === 'kovulma') {
      const lines = [
        s.day + '. günde üçüncü ihtarı tamamladınız. Koleksiyon karşılığında bir şey verilmiyor.',
        s.served + ' müşteriye baktınız, ' + s.mistakes + ' hatanız dosyalandı. Dosya masrafı size yansıtılacaktır.',
        'Kartınız kapıda alınacak. Kapı da kartla açılıyor, sabırlı olunuz.'
      ];
      if (s.bribes > 0) lines.push('Aldığınız zarflar delil torbasındadır. Torba, sizin zarflardan daha kaliteli.');
      lines.push(...factionLine(s.factions));
      return { title: 'KOVULDUNUZ', subtitle: 'Kurumumuz sizinle yollarını, sizin yolunuzdan ayırmıştır.', lines };
    }
    if (type === 'iflas') {
      return {
        title: 'İFLAS ETTİNİZ', subtitle: 'Bakiyeniz sıfırın altına indi. Bankacılıkta buna müşteri olmak denir.',
        lines: [
          s.day + '. günün sonunda kasanız: ' + (s.cash < 0 ? '-' : '') + formatK(Math.abs(s.cash)) + '.',
          'Toplam ' + formatK(s.totalEarned) + ' kazandınız, ' + formatK(s.totalSpent) + ' harcadınız. Aradaki farkı soludunuz.',
          'Yarın aynı şubeye müşteri olarak gelebilirsiniz. Sıra numaranız: 846.',
          ...factionLine(s.factions)
        ]
      };
    }
    const lines = [
      s.served + ' müşteri, ' + s.correct + ' doğru karar, ' + s.mistakes + ' hata. Kurum ortalaması gizlidir, moraliniz için.',
      s.robbersCaught > 0 ? 'Soyguncuyu yakaladınız. Muz, delil olarak öğle arasında tüketildi.' : 'Soyguncu yakalanmadı. Kendisine kredi kartı teklifi gönderildi.',
      s.bribes > 0 ? 'Zarf kabul ettiniz. Yönetici adayı olarak izleniyorsunuz.' : 'Hiç zarf kabul etmediniz. Dosyanıza “uyumsuz” notu düşüldü.',
      ...factionLine(s.factions),
      'Ödülünüz, yarın da çalışmak.'
    ];
    return { title: 'DENEME SÜRENİZ TAMAMLANDI', subtitle: 'Mor Obruk’ta üç gün dayandınız. Önceki memur öğle arasını görememişti.', lines };
  }

  FVD.GAME_VERSION = GAME_VERSION;
  FVD.Content = { GAME, GAME_VERSION, ECON, UPGRADES, FACTIONS, PERK_LEVELS, PERKS, FACTION_RULES, GLASS, VAULT_LINES, getDay, getRates, getFx, fxRate, getGuide, createGenerator, evaluate, lookup, citation, ending, formatTL };
})();
