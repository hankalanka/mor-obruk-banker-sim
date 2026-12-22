/* MOR OBRUK BANKASI — el yapımı müşteri kadrosu (OBRUK_OS_V2_APPS §5). Saf veri.
   Yeni karakter eklemek: 1) jpg'yi assets/cast/src/<id>.jpg olarak koy, 2) node tools/crop-cast.js <id>, 3) aşağıya bir obje ekle.
   Portre yolları id'den türer; istenirse portraits: { front, left, right } ile değiştirilir.
   visualTags görselle birebir aynı olmalı: kıyafet genelgeleri buna göre denetlenir (kapüşon başa geçirilmişse hat: true).
   İsteğe bağlı: islemTypes / girisTypes (imza işlem / giriş repliğinin uyduğu işlem türleri), noTie (gişede kravat takılamaz), short (tezgâhın ardından seke seke görünür). 7 özel karakter buraya girmez. */
(function () {
  'use strict';
  const FVD = (globalThis.FVD = globalThis.FVD || {});
  const ALL = ['STANDARD', 'INVESTOR', 'TAX', 'VAULT'];

  const CAST_CATALOG = [
    {
      id: 'cast_01_bay_samsa', name: 'Gregor "Bay" Samsa',
      visualTags: { tie: true, glasses: false, hat: false, smiling: false, hood: false, mustache: false },
      personality: 'PARANOID', riskProfile: 'MUHAFAZAKAR', allowedRoles: ALL,
      signatureDialogues: {
        giris: 'Sabah altı bacakla uyandım ama yine de gişeye yetiştim.',
        islem: 'Kravatım düzgün, evrak tam; antenim biraz titriyor o kadar.',
        kasa: 'Arka kasada terlik aramıyorsunuz değil mi? Şaka bile kötü.',
        onay: 'Teşekkürler, şimdi mesaiye sürüne sürüne yetişebilirim.',
        red: 'Dönüşüm geçirdik diye kredi notumuz da mı düştü?',
        ekstra: '200 OBD artık sadece böcek ilacı parasını karşılıyor.'
      }
    },
    {
      id: 'cast_02_virus_bey', name: 'Demir "Virüs" Koray',
      visualTags: { tie: false, glasses: false, hat: false, smiling: true, hood: false, mustache: false },
      personality: 'CHAOTIC', riskProfile: 'DENGELI', allowedRoles: ALL, islemTypes: ['cekme', 'kredi'],
      signatureDialogues: {
        giris: 'Selam şampiyon! Bugün bulaşıcı derecede pozitifim!',
        islem: 'Protein tozu 200 OBD\'lik balyayla satılıyor, nakit lazım!',
        kasa: 'Arka tarafta ağırlık mı kaldırıyorsun, bir set de bana ver!',
        onay: 'Boom! Bağışıklık sistemim gibi tertemiz onay!',
        red: 'Beni karantinaya mı alıyorsun memur? Bu ret bağışıklık yapmaz!',
        ekstra: 'Maske takmana gerek yok, ben sadece faiz bulaştırıyorum!'
      }
    },
    {
      id: 'cast_03_iskeletor', name: 'Lord Kuru Kemik',
      visualTags: { tie: false, glasses: false, hat: true, smiling: true, hood: true, mustache: false },
      personality: 'ARROGANT', riskProfile: 'AGRESIF', allowedRoles: ALL, islemTypes: ['kredi'],
      signatureDialogues: {
        giris: 'Nyahaha! Mor Obruk\'un mor renklerini çaldınız ama affediyorum!',
        islem: 'Şatomun doğalgazı kesildi, acil kredi çekmem şart!',
        kasa: 'Bana arkanı mı döndün fani?! Kemiklerim sızlıyor çabuk gel!',
        onay: 'Nyahaha! Etin kemiğin sağ olsun ölümlü memur!',
        red: 'Lanet olsun! Kredi skorumda bir gram et bile bırakmadınız!',
        ekstra: 'Enflasyon yüzünden bir deri bir kemik kaldım, deri de gitti.'
      }
    },
    {
      id: 'cast_04_tavsan_adam', name: 'Pamuk Abi (Tamer)',
      visualTags: { tie: false, glasses: false, hat: true, smiling: true, hood: true, mustache: false },
      personality: 'SWEET', riskProfile: 'DENGELI', allowedRoles: ALL, islemTypes: ['yatirma', 'vergi'],
      signatureDialogues: {
        giris: 'Günaydın canım kardeşim! Kulaklarım camdan sığdı mı?',
        islem: 'Havuç fiyatları uçtu, 200 OBD\'lik deste deste ödeme yapacağım.',
        kasa: 'Hiç acele etme kuzum, ben burada neşemle beklerim.',
        onay: 'Allah razı olsun, zıplaya zıplaya gidiyorum vallahi!',
        red: 'Aaa üzüldüm bak, kulaklarım düştü hemen. Sağlık olsun canım.',
        ekstra: 'Gülümseme genelgesi mi var? Ben doğuştan genelgeye uygunum!'
      }
    },
    {
      id: 'cast_05_kapusonlu_sunger', name: 'Sarı Kaan (Sünger)',
      visualTags: { tie: false, glasses: false, hat: true, smiling: false, hood: true, mustache: false },
      personality: 'CHAOTIC', riskProfile: 'KUMARBAZ', allowedRoles: ALL, islemTypes: ['cekme'],
      signatureDialogues: {
        giris: 'Sıra fişi 404 nedir ya, beni mi sınıyorsunuz sabah sabah?',
        islem: 'Paramı ver gideyim, bütün stresi sünger gibi çektim zaten.',
        kasa: 'Nereye döndün birader? Kasada altın mı döküyorsun gel buraya!',
        onay: 'Sonunda! Bir kere de sinir krizi geçirmeden işim halloldu.',
        red: 'Sıksam benden sinir akar şu an! Al evrakını çürü burda!',
        ekstra: '200 OBD ile artık bulaşık süngeri bile zor alınıyor.'
      }
    },
    {
      id: 'cast_06_rapci_yuz', name: 'Lil Yüzlük (MC 100)',
      visualTags: { tie: false, glasses: true, hat: false, smiling: false, hood: false, mustache: false },
      personality: 'ARROGANT', riskProfile: 'KUMARBAZ', allowedRoles: ALL, islemTypes: ['cekme'],
      signatureDialogues: {
        giris: 'Yo! Mor saç, mor banka, nakit akıyor kanka!',
        islem: 'Klibe 200 OBD yağdıracam, taze banknot bas masaya bro.',
        kasa: 'Hey DJ arkaya döndün, beat durdu, gel şu işi bağla!',
        onay: 'Yüzde yüz onay! Şubeye freestyle bırakıp uçuyorum!',
        red: 'Bu ret hiç drip değil bro, diss şarkısında görüşürüz!',
        ekstra: 'Yanağımda 100 yazıyor ama enflasyonla 1000 yaptıracağım.'
      }
    },
    {
      id: 'cast_07_haci_drip', name: 'Hacı Karizma (Rıfat Bey)',
      visualTags: { tie: false, glasses: true, hat: true, smiling: false, hood: false, mustache: false },
      personality: 'CALM', riskProfile: 'MUHAFAZAKAR', allowedRoles: ALL,
      signatureDialogues: {
        giris: 'Selamün aleyküm evlat. İşlem temiz, tarzımız net.',
        islem: 'Şu havale bitsin, ikindiye yetişeceğim. Gözlüğüm çıkmaz.',
        kasa: 'Sabır imandandır ama arka kasada bu kadar oyalanma evlat.',
        onay: 'Bereketli olsun, gözlüğümün moru bile açıldı.',
        red: 'Takdir-i genelge diyelim, tarzımızı bozmadan çıkalım.',
        ekstra: 'Faiz haram ama Mor Obruk\'un komisyonu hepten günah.'
      }
    },
    {
      id: 'cast_08_kizil_genc', name: 'Ege (Uykusuz Kızıl)',
      visualTags: { tie: false, glasses: false, hat: false, smiling: false, hood: false, mustache: false },
      personality: 'CALM', riskProfile: 'AGRESIF', allowedRoles: ALL, islemTypes: ['yatirma'],
      signatureDialogues: {
        giris: 'Merhaba... Üç gündür uyumadım, yanlış gişedeysem söyleyin.',
        islem: 'Kirayı bölüp yatıracağım, son 200 OBD\'m de yol parası.',
        kasa: 'Sorun değil, ben burada ayakta biraz uyuklarım.',
        onay: 'Çok şükür, bu ay da ev sahibiyle göz göze gelmeyeceğim.',
        red: 'Tamam... Zaten bu hafta neyim onaylandı ki?',
        ekstra: 'Gülümseme genelgesi varsa yüz kaslarım için ek kredi lazım.'
      }
    },
    {
      id: 'cast_09_tursu_adam', name: 'Turşu Necmi',
      visualTags: { tie: false, glasses: true, hat: true, smiling: false, hood: true, mustache: false },
      personality: 'SHADY', riskProfile: 'DENGELI', allowedRoles: ALL, islemTypes: ['cekme'],
      signatureDialogues: {
        giris: 'Yüzüm niye mi ekşi? Enflasyon oranlarına bakınca normal.',
        islem: 'Salamura değil, nakit çekeceğim; evrakları sirkeleme lütfen.',
        kasa: 'Arka kasada beni bekletip iyice turşumu mu kuracaksın?',
        onay: 'İyi, bari bu işlem kıtır kıtır halloldu.',
        red: 'Suratın benimkinden ekşi çıktı memur! Kavanozu kapattım!',
        ekstra: 'Kırmızı kapüşonumu çıkarma, soğuk alırsam tadım kaçar.'
      }
    },
    {
      id: 'cast_10_biyikli_ajan', name: 'Başkomiser Hayalet',
      visualTags: { tie: false, glasses: true, hat: false, smiling: false, hood: false, mustache: true },
      personality: 'SHADY', riskProfile: 'DENGELI', allowedRoles: ALL, islemTypes: ['cekme'],
      signatureDialogues: {
        giris: 'Şşşt... Kimlik bende, görev gizli. Göz teması kurma.',
        islem: 'Örtülü ödenek çekimi. Banknot seri nolarını kimse bilmeyecek.',
        kasa: 'Arkanı döndün... Kasa tarafında şüpheli hareket mi var?',
        onay: 'Operasyon başarılı. Bu konuşma hiç yaşanmadı memur.',
        red: 'Dosyamı reddettin demek... Seni takibe aldım delikanlı.',
        ekstra: 'Bıyığım sahte değil, sadece 200 OBD\'lik berber zamlı.'
      }
    },
    {
      id: 'cast_11_saskin_bagiran', name: 'Şoktay (Oktay)',
      visualTags: { tie: false, glasses: false, hat: false, smiling: false, hood: false, mustache: false },
      personality: 'CHAOTIC', riskProfile: 'AGRESIF', allowedRoles: ALL,
      signatureDialogues: {
        giris: 'İNANAMIYORUM! GERÇEKTEN SIRA BANA GELDİ Mİ?!',
        islem: 'HAVALE ÜCRETİ NE KADAR?! İKİ YÜZ OBD Mİ?! ŞOKTAYIM!',
        kasa: 'HEY! ARKAYA DÖNDÜN! KASADAN ÇIKACAK MISIN?!',
        onay: 'ONAYLANDI MI?! HAYATIMIN EN BÜYÜK MUCİZESİ BU!',
        red: 'RED Mİ?! İNANMIYORUM! BU NASIL BİR DRAM?!',
        ekstra: 'Ağzım hep böyle açık çünkü her gün yeni zam görüyorum!'
      }
    },
    {
      id: 'cast_12_sinsi_kulah', name: 'Salyalı Sinsi (Mefisto)',
      visualTags: { tie: false, glasses: false, hat: false, smiling: true, hood: true, mustache: false },
      personality: 'SHADY', riskProfile: 'KUMARBAZ', allowedRoles: ALL, islemTypes: ['yatirma'],
      signatureDialogues: {
        giris: 'Hehehe... Güzel şube... Nemli ve karanlık, tam benlik...',
        islem: 'Şu ıslak banknotları yatıracaktım... Salya değil, yağmur suyu...',
        kasa: 'Hehehe... Arka kasada neler saklıyorsun bakalım memur...',
        onay: 'Harikaaa... Bu küçük sırrımız aramızda kalsın, hehehe...',
        red: 'Tısss! Evrakımı beğenmedin mi? Sinsi bir şikayet yazacağım!',
        ekstra: 'UV ışığı tutma lütfen, pelerinim parlayınca utanıyorum...'
      }
    },
    {
      id: 'cast_13_kisa_hanim', name: 'Merve "Parmakucu"',
      visualTags: { tie: false, glasses: false, hat: false, smiling: true, hood: false, mustache: false },
      personality: 'SWEET', riskProfile: 'MUHAFAZAKAR', allowedRoles: ALL, noTie: true, short: true,
      signatureDialogues: {
        giris: 'Alo! Aşağıdayım, buradayım! Tezgâhı gökdelen gibi yapmışsınız ya!',
        islem: 'Kimlikteki boşluk mu? Kamera beni görmeyince tavanı çekmiş yine...',
        kasa: 'Memur bey zıplamaktan baldırlarım koptu, dönün artık lütfen!',
        onay: 'Yaşasın! Bir sonraki gelişimde altıma süt kasası getireceğim söz!',
        red: 'Ret mi? Sırf tezgâhtan gözükmüyorum diye mi? Tabure verin bari!',
        ekstra: '200 OBD\'lik deste üst üste dizilince beni boy olarak geçiyor zaten!'
      }
    },
    {
      id: 'cast_14_yaban_kopek', name: 'Yaban Köpek (Hırıltı)',
      visualTags: { tie: false, glasses: false, hat: false, smiling: false, hood: false, mustache: false },
      personality: 'CHAOTIC', riskProfile: 'KUMARBAZ', allowedRoles: ALL, islemTypes: ['cekme'],
      signatureDialogues: {
        giris: 'GRRRRRR... *SNİF SNİF* [Çeviri: Sıra fişini koklayarak uzatır]',
        islem: 'HRRRR-GRR! [Çeviri: Kokuyla 200 OBD destesi istiyor, sahteyi 3 metreden alır]',
        kasa: 'GRRR!! *GİŞE CAMINI TIRMALAR* [Çeviri: Poşet nerede kaldı?!]',
        onay: '*HEF HEF* [Göğsündeki saat parladı, mutlu mutlu kuyruk sallar]',
        red: 'GRRRRRRRRR!! [Dişlerini gösterir, kağıdı kemirip uzaklaşır]',
        ekstra: 'Gözlüksüz geldim diye mi baktın? Gözüm yok ki zaten... *SNİF*'
      }
    },
    {
      id: 'cast_15_boyunluklu_genc', name: 'Plaza Kaan (Yaka Kartlı)',
      visualTags: { tie: false, glasses: false, hat: false, smiling: true, hood: false, mustache: false },
      personality: 'SWEET', riskProfile: 'DENGELI', allowedRoles: ALL,
      signatureDialogues: {
        giris: 'Selam! Bu konuyu hızlı bir quick sync ile gişede align edebilir miyiz?',
        islem: 'Boğazımdaki turkuaz yaka kartı ipi kravat sayılır mı, ASAP feedback lazım!',
        kasa: 'Arkada kasa tarafında blocker mı var? Gerekirse Q3\'e pushlayalım.',
        onay: 'Super! Bu işlemi done\'a çektik, stakeholder\'larıma immediately dönüyorum!',
        red: 'Bu decision biraz demoralizing oldu, konuyu director seviyesine escalate edeceğim!',
        ekstra: 'Bugün meeting üstüne meeting, kahvem 200 OBD ama synergy paha biçilemez!'
      }
    },
    {
      id: 'cast_16_ejder_kedi', name: 'Kont Mırnav (Ejder-Tekir)',
      visualTags: { tie: false, glasses: false, hat: false, smiling: false, hood: false, mustache: false },
      personality: 'ARROGANT', riskProfile: 'AGRESIF', allowedRoles: ALL, islemTypes: ['cekme'],
      signatureDialogues: {
        giris: 'Mırrr... Kulaklarımı diktim, hemen hazineme yakışır hizmet ver insan.',
        islem: 'Altın kasama 200 OBD\'lik kâğıt koymam, bana parlak külçe çıkar.',
        kasa: 'Arka kasada fare mi kovalıyorsun? Bir nefesle fişlerini yakarım!',
        onay: 'Mırrr... Aferin fani, belki bugün koltuğunu tırmalamam.',
        red: 'Tısss! Ejderha onuruma kırmızı damga mı?! Kuyruğumla evrakını deviririm!',
        ekstra: 'Madalyonuma UV tutma, o gerçek altın, sizin banknotlar gibi sahte değil.'
      }
    },
    {
      id: 'cast_17_altin_goblin', name: 'Cıngırak Gobi (Altın Goblin)',
      visualTags: { tie: false, glasses: false, hat: false, smiling: true, hood: false, mustache: false },
      personality: 'CHAOTIC', riskProfile: 'KUMARBAZ', allowedRoles: ALL, islemTypes: ['cekme', 'yatirim'],
      signatureDialogues: {
        giris: 'Hihihi! Altın kokusu aldım! Bugün faizler kaç kat arttı bakalım?!',
        islem: '200 OBD\'yi sikkeye çevir! Kâğıt erir ama altın gülümser hihihi!',
        kasa: 'Hey! Arka kasadan şıngırtı geliyor! Bana da bir avuç getir!',
        onay: 'Şıngır şıngır onay! Cebim doldu, enflasyon bile beni yakalayamaz!',
        red: 'Neee?! Altınımı mı reddettin?! Keskin dişlerimle sıra fişini kemiririm!',
        ekstra: 'Gülümseme genelgesi benim en sevdiğim kural, zaten hep sırıtarak sayarım!'
      }
    },
    {
      id: 'cast_18_magara_adami', name: 'Taş-Yürek Grog',
      visualTags: { tie: false, glasses: false, hat: false, smiling: false, hood: false, mustache: false },
      personality: 'CALM', riskProfile: 'MUHAFAZAKAR', allowedRoles: ALL,
      signatureDialogues: {
        giris: 'Hmph! Grog geldi. Grog\'un kürkü sıcak, banka soğuk.',
        islem: 'Eskiden bir mamut üç taştı; şimdi yarım ekmek 200 OBD. Saçma.',
        kasa: 'Memur mağaraya mı kaçtı? Grog bekler ama Grog\'un sopası sıkılır!',
        onay: 'İyi! Yeşil taş mühür güzel. Grog memnun, teşekkür!',
        red: 'Grog dürüst avcı! Niye kırmızı iz bastın?! Taş devrinde faiz yoktu!',
        ekstra: 'Kravat ne? Boyna bağlanan ince kürk mü? Grog\'un postu yetmiyor mu?'
      }
    },
    {
      id: 'cast_19_orgulu_cuce', name: 'Maden Ustası Borin',
      visualTags: { tie: false, glasses: false, hat: false, smiling: false, hood: false, mustache: false },
      personality: 'ARROGANT', riskProfile: 'DENGELI', allowedRoles: ALL, islemTypes: ['kredi'],
      signatureDialogues: {
        giris: 'Örgülü sakalım şahit olsun, bu şubede hakkımı bir kuruş yedirmem!',
        islem: 'Maden altını teminatım hazır; faizi iki puan düşür, el sıkışalım!',
        kasa: 'Arka kasada örs mü dövüyorsun evlat? Çabuk dön, ocağım soğuyor!',
        onay: 'İşte onurlu ticaret! Demir gibi sağlam anlaşma oldu memur!',
        red: 'Büyük İhanet Kitabı\'na adını yazdım! Cüceye kırmızı damga vurulmaz!',
        ekstra: '200 OBD\'lik banknot tüy gibi hafif; para dediğin elinde ağır basacak!'
      }
    },
    {
      id: 'cast_20_kravatli_iskelet', name: 'Merhum Beyefendi (Kemalettin)',
      visualTags: { tie: true, glasses: false, hat: false, smiling: true, hood: false, mustache: false },
      personality: 'SWEET', riskProfile: 'MUHAFAZAKAR', allowedRoles: ALL, girisTypes: ['yatirma'], islemTypes: ['yatirma'],
      signatureDialogues: {
        giris: 'İyi günler azizim, ebedi istirahatimden taksit için teşrif ettim.',
        islem: 'Kravatım jilet, tebessümüm kalıcıdır; borcumu ödeyip mezara döneyim.',
        kasa: 'Hiç telaş etmeyiniz efendim, bendenizde sonsuz zaman mevcuttur.',
        onay: 'Ziyadesiyle memnun oldum, ölsem de borçsuz ölürüm artık!',
        red: 'Ah ne talihsizlik... Kemiklerim sızladı, yarın tekrar dirilip geleyim.',
        ekstra: 'Hayat sigortası mı? Korkarım o treni biraz kaçırdım azizim!'
      }
    }
    // Yeni karakter buraya
  ];

  CAST_CATALOG.forEach((c) => {
    const at = 'assets/cast/' + c.id + '_';
    c.portraits = c.portraits || { front: at + 'front.png', left: at + 'left.png', right: at + 'right.png' };
  });
  FVD.CAST_CATALOG = CAST_CATALOG;
})();
