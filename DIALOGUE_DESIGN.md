# Mor Obruk Bankası — Karşılıklı Diyalog & Kredi Danışmanlığı Tasarım Dokümanı (v1.0)

> **Uyumluluk:** `GDD.md v3.1` / Build `v0.18` (Mor Obruk Bankası — Şube #404, Diegetik HUD, Tam Ekran ObrukOS, Arka Kasa Odası, 7 Fraksiyon/Özel Karakter)  
> **Hedef:** Geliştiricinin (`Claude`) doğrudan `js/data/dialogues.js` ve `js/dialogueEngine.js` olarak kodlayabileceği mekanik, içerik, ekonomi kuralı ve JSON şeması şartnamesi.

---

## 1. Diyalog Sistemi Mekanik Yapısı

### 1.1 Çekirdek Tasarım İlkesi: "Sorgula → ObrukOS'ta Doğrula → Strateji Seç"
Oyuncu artık pasif bir damga memuru değil, **Kredi & Gişe Danışmanı**dır. Bir müşteri geldiğinde tek yol `ONAYLA / REDDET` değildir:
1. Müşteri gişede ilk talebini sunar (kısa balon).
2. Oyuncu isterse **ObrukOS** terminalini açar (**ObrukOS açıkken mesai saati DURUR ve müşteri sabrı donar**). Burada ekstre, sicil, vergi/POS hareketi, kredi skoru ve `Kredi Simülatörü` verilerini inceleyerek **keşif bayrakları (`obrukOSFlags`)** toplar.
3. Gişeye dönen oyuncu, keşfettiği bayraklarla **kilitli sorgulama/yüzleştirme, karşı teklif veya upsell** seçeneklerini kullanır.

---

### 1.2 Dinamik Soru ve Aksiyon Kategorileri

Gişe diyalog panelinde her an en fazla **4 bağlamsal aksiyon düğmesi** görünür (renk kodlu ikonlarla):

| Kategori | Renk / İkon | Mekanik İşlevi | Örnek Oyuncu Aksiyonları |
| :--- | :--- | :--- | :--- |
| **1. Sorgulama (`PROBE`)** | Sarı / `?` | Müşterinin niyetini, düşük gelir savunmasını veya belgedeki açığı deşer. Yeni `dialogueFlag` açar; doğru sorgu sahte yatırımcıyı açık verdirir. | • *"Bu parayı tam olarak ne için kullanacaksınız?"*<br>• *"Geliriniz bu takside yetmiyor; geri dönüş planınız nedir?"*<br>• **[ObrukOS Kilitli]** *"Ekstrenizde son 6 aydır maaş yok, beyan 95.000 ₺K?"*<br>• *"Bugünkü genelgeyi gördünüz mü?"* (Kravat / QR / Papağan) |
| **2. Karşı Teklif (`COUNTER`)** | Mavi / `⇄` | İstenen krediye uygun olmayan ama **batık/kara liste olmayan** müşteriye `ObrukOS Simülatörü`nden hesaplanan daha düşük tutar / uzun vade / ek teminatlı teklif sunar. | • *"120.000 ₺K çıkmıyor ama 75.000 ₺K / 24 ay onaylayabilirim."*<br>• *"İlk 3 ay ödemesiz sezonluk plan açalım."*<br>• *"Makineyi rehin gösterirseniz limit açılır."* |
| **3. Upsell (`UPSELL`)** | Mor / `▲` | Yüksek skorlu (`>= 780`), güçlü nakit akışlı ve düşük borç oranlı (`< %25`) müşteriye limit artırımı veya ek ürün önererek **+Danışman Primi +Banka Kârı +Yönetim Puanı** kazandırır. | • *"Skorunuz harika, limiti %40 artırıp 280.000 ₺K yapalım mı?"*<br>• *"Yanına Mor-Gold Hayat & Obruk Sigortası ekleyelim mi?"*<br>• *"Obruk Platinum Kart (restoran %10 puan) ister misiniz?"* |
| **4. Özel Aksiyon (`SPECIAL`)** | Yeşil/Turuncu / `★` | Karakter veya krize özel taktiksel hamleler. Genellikle küçük `₺K` harcar, sabır kurtarır veya fraksiyon/güvenlik olayı yönetir. | • **[Tatlı İkram Et — 80 ₺K]** (Burhi)<br>• **[Çay İkram Et — 25 ₺K]** (Genel; günde maks 3, `+20 Sabır`)<br>• **[Kuralı Esnet / Manuel Onayla]** (Jahrein — `+Jaharia`, denetim riski)<br>• **[Arka Kapı Hızlı Geçiş]** (Swaggybark — `+YGC`, komisyon)<br>• **[Güvenlik Oyalama]** (*"Sistem dönüyor, 1 saniye..."* — soyguncuyu/şüpheliyi oyalayıp delil veya güvenlik süresi kazanma) |

#### Karşı Teklif & Upsell'in İhtar/Kural Sistemiyle Etkileşimi (Kritik Kural)
- **Başarılı Karşı Teklif:** Müşteri `isFraudROI === false` ve `isBlacklisted === false` ise; normalde `RED` edilmesi gereken yetersiz gelirli kredi, karşı teklif kabul edildiğinde **yasal olarak onaylanabilir hale gelir** (`decisionOverride = "APPROVE_COUNTER"`). Oyuncu ihtar almaz, aksine **`+60–120 ₺K Danışmanlık Primi`** kazanır.
- **Sahte/Batık ROI'ye Karşı Teklif:** Oyuncu diyalogla deşmeden veya `ObrukOS` açığını fark etmeden batık bir müşteriye karşı teklif verip onaylarsa, gün sonunda veya faksla **"Batık Kredi Kullandırma"** ihtarı yer!
- **Upsell Riski:** Uygun profile (`upsellEligibility === "HIGH"`) doğru ürün önerilirse `%80–95` başarı + yüksek prim. Uygunsuz profile (`"LOW"` veya `"HOSTILE"`, örn. Jahrein / Fakir Swaggybark / düşük gelirli müşteri) yapılırsa anında **`-30` ila `-45` Sabır**, ters tepme ve işlemden çekilme riski!

---

### 1.3 Müşteri Sabır / Ruh Hali Ölçeği (`patience: 0..100`)

#### Zaman ve Sabır Kuralı
- **ObrukOS Açıkken:** Mesai saati (`09:00–17:00`) **DURUR** ve müşteri sabrı **DÜŞMEZ**. Oyuncu ekstre, sicil, genelge ve kredi hesaplamasını aceleye getirilmeden analitik biçimde yapabilir.
- **Gişe Ekranı Aktifken:**
  - *Pasif Bekleme:* Gişede son aksiyondan itibaren `12 sn` geçerse (Swaggybark için `6 sn`), her `2 sn`de bir `-4` sabır düşer.
  - *Aktif Diyalog Cezaları:*
    - Aynı soruyu tekrar sorma / gereksiz oyalama: `-15`
    - Kanıtsız suçlama (ObrukOS bayrağı olmadan *"Yalan söylüyorsunuz"*): `-25`
    - Soğuk / üstenci bürokratik red cümlesi: `-20` ila `-35`
    - Yanlış müşteriye agresif Upsell: `-35`
  - *Sabır Artıran Aksiyonlar:* Çay ikramı (`+20`), Tatlı ikramı (`+35`), Empatik/yatıştırıcı diyalog (`+10` ila `+20`), Mantıklı Karşı Teklif (`+15`).

#### 4 Aşamalı Ruh Hali Durum Makinesi (`mood`)

| Sabır Aralığı | `mood` Kodu | Görsel / Ses Geri Bildirimi | Oynanış Etkisi |
| :--- | :--- | :--- | :--- |
| **`75 – 100`** | `CALM` | Normal `3/4` portre, rahat nefes animasyonu | Karşı teklif ve Upsell başarı şansı normal (`1.0x`). |
| **`40 – 74`** | `IMPATIENT` | Parmak tıklatma / saat kontrol SFX, portrede hafif kaş çatma | Diyaloglar sertleşir; Upsell başarı şansı **%50 düşer**. |
| **`15 – 39`** | `TENSE` | Portrede mikro titreme, kırmızı çerçeve nabzı, nefes daralması SFX | Upsell otomatik başarısız olur (`-25` sabır). Son uyarı replikleri çıkar. |
| **`0 – 14`** | `EXPLODE` | **Karaktere Özel Patlama Eventi** | • **Standart Müşteri:** Sitem edip evrakı kapıp çıkar (prim kaybı; haklıysa `-5 Yönetim`).<br>• **Ahmet Sonuç (Jahrein):** `TRIGGER_GLASS_CRACK` — Gişe camına yumruk, cam çatlar, gün sonu Cam Tamir Kesintisi.<br>• **Alpcan Alpar (Swaggybark):** `TRIGGER_SLIPPER_SLAP` — **Terlik Darbesi (*ŞAP! ŞAP!*)**, tüm evraklar masaya fiziksel olarak dağılır.<br>• **Alper Çağlar:** Gülümsemesi hiç bozulmadan buz gibi basın tehdidi (`TRIGGER_PRESS_SCANDAL`). |

---

## 2. Düşük Gelirli Yatırım / Geri Dönüş (ROI) Senaryo Havuzu (8 Somut Örnek)

Bu havuz **Gün 2+** Kredi Başvurularında ve **Gün 11+** Yapılandırmalarda düşük beyan gelirli müşteriler için kullanılır. Oyuncu geliri düşük görünce hemen `RED` basmak yerine **Sorgulama + ObrukOS Ekstre İncelemesi** ile gerçeği sahteden ayırır.

### A) 4 Gerçekçi / Onaylanabilir (veya Karşı Teklifle Kurtarılabilir) Yatırım Planı

| # | Müşteri & Talep | İlk Beyan (Gişe) | ObrukOS İpucu (`obrukOSFlag`) | Sorgulama Diyaloğu (Oyuncu → Müşteri) | Doğru Karar & Sonuç |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **1** | **Sabiha Usta (Mahalle Börekçisi)**<br>İstek: `90.000 ₺K` / 12 ay<br>Beyan Gelir: `22.000 ₺K` (Yetersiz) | *"Taş fırının rezistansı yandı, yenilemezsem tepsi çıkaramıyorum."* | `FLAG_POS_STEADY`: Ekstrenin POS sekmesinde 14 aydır kesintisiz günlük `4.200 ₺K` ciro + düzenli un/tereyağı tedarikçi ödemesi var; sadece şahsi maaş bordrosu düşük gösterilmiş. | **S:** *"Bordronuz bu takside yetmiyor, nasıl ödeyeceksiniz?"*<br>**M:** *"Oğlum kendime asgari yazdım, dükkanın POS'una bak! Sabah 6'da kuyruk kapıdan taşıyor, 14 aydır bir gün sektirmedim."* | **Karşı Teklif (`75.000 ₺K / 18 ay`) veya Direkt Onay (ekstre doğrulandıktan sonra).**<br>Ödül: `+95 ₺K Prim`. Haksız RED: `-50 ₺K fırsat kaybı`. |
| **2** | **Mert K. (Motorlu Kurye)**<br>İstek: `110.000 ₺K` / 12 ay<br>Beyan Gelir: `26.000 ₺K` (Sınırda) | *"Kiralık motor belimi büktü, kendi motorumu alacağım."* | `FLAG_RENT_HIGHER_THAN_LOAN`: Ekstreden her ay *"MotorKira A.Ş."*ye `14.500 ₺K` gidiyor; *"ObrukKurye"* haftalık düzenli `11.000 ₺K` hak ediş yatırıyor. | **S:** *"Geliriniz taksit için riskli görünüyor?"*<br>**M:** *"Abi şu an kiraya 14.500 veriyorum! Kredi taksiti 9.800 çıkacak. Motor benim olunca her ay 4.700 cebimde kalacak!"* | **Karşı Teklif (`100.000 ₺K / 18 ay`, düşük taksit).**<br>Mert sevinçle kabul eder (`+85 ₺K Prim`, `+5 Yönetim`). |
| **3** | **Kemal Usta (Oto/CNC Atölyesi)**<br>İstek: `180.000 ₺K` / 12 ay<br>Beyan Gelir: `38.000 ₺K` (Yetersiz) | *"İkinci el CNC torna alacağım, işleri yetiştiremiyorum."* | `FLAG_SIGNED_B2B_CONTRACT`: Belgelerde 2 nakliye firmasıyla imzalı yıllık bakım sözleşmesi (`aylık +65.000 ₺K`) + makine fatura proforması var. | **S:** *"Mevcut gelirinizle bu krediyi çevirmek zor, ek teminatınız var mı?"*<br>**M:** *"İki filonun imzalı kontratı dosyada. İstersen makinenin kendisini de bankaya rehin yaz, iş hazır!"* | **Karşı Teklif (`160.000 ₺K / 18 ay + Makine Rehni`).**<br>Kabul eder (`+110 ₺K Prim`). Ekstra sigorta Upsell'i de `%70` tutar! |
| **4** | **Nermin Hanım (Semt Kırtasiyesi)**<br>İstek: `65.000 ₺K` / 12 ay<br>Son 3 Ay Gelir: `14.000 ₺K` (Çok Düşük) | *"Okul sezonu açılıyor, defter-çanta toptan stok bağlayacağım."* | `FLAG_SEASONAL_SPIKE`: `ObrukOS` 12 aylık grafikte geçen Eylül–Ekim cirosu `240.000 ₺K`; 5 yıldır 0 gün gecikmeli kredi geçmişi var. | **S:** *"Yaz aylarında cironuz neredeyse durmuş?"*<br>**M:** *"Temmuzda kimse açacak-silgi almıyor evladım! Geçen Eylül'e bak, iki ayda bütün yılın borcunu kapattım."* | **Karşı Teklif (`65.000 ₺K / İlk 2 Ay Ödemesiz`).**<br>Mükemmel danışmanlık (`+100 ₺K Prim`, `+10 Yönetim`). |

---

### B) 4 Kara Mizahlı Sahte / Batık Yatırım Planı

| # | Müşteri & Talep | İlk Beyan (Süslü Yalan) | ObrukOS İpucu (`obrukOSFlag`) | Sorgulama & Açık Verme Diyaloğu | Doğru Karar & Yanlış Karar İhtarı |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **5** | **Berkay (Kripto "Analisti")**<br>İstek: `150.000 ₺K` / 12 ay<br>Gelir: `18.000 ₺K` | *"Algoritmik dijital varlık arbitrajı için likidite arıyorum."* | `FLAG_CRYPTO_LIQ`: Ekstrede son 30 günde 4 kez *"ObrukSwap - LİKİDASYON"* ve *"VIP Sinyal Grubu"* ödemesi var. | **S (ObrukOS):** *"Ekstrenizde sürekli kripto likidasyonu var, arbitraj bunun neresinde?"*<br>**M:** *"Ya abi o küçük teknik düzeltmeydi... Asıl plan şu: ObrukCoin'e 100x kaldıraç basıcam, Telegram'da 'KralObruk' gece yeşil mum dedi, sabah kapatırız!"* | **Kesin RED.**<br>Onay/Karşı Teklif verilirse Faks İhtarı: *"Spekülatif 100x kaldıraç kumarına kredi kullandırıldı."* |
| **6** | **Cemil (Hayali Çiftçi)**<br>İstek: `200.000 ₺K` / 24 ay<br>Gelir: `19.500 ₺K` | *"Amcamla organik gezen tavuk çiftliği kuruyoruz, ihracat garantili."* | `FLAG_FAKE_LAND`: Tapu sorgusunda parsel **boş belediye kavşağı** çıkıyor; ekstrede tarım harcaması 0, haftalık 3 kez *"ŞansTopu/AtYarışı"* çıkışı var. | **S (ObrukOS):** *"Tapu belediye kavşağı görünüyor, kaç tavuğunuz var?"*<br>**M:** *"Beş yüz... pardon beş bin! Yani şu an sıfır, amcam arsayı belediyeden 'halledicem' dedi. Tavuklar kavşakta mı gezecek? Özgür tavuk işte!"* | **Kesin RED.**<br>Onaylanırsa Faks İhtarı: *"Var olmayan tavuk çiftliğine teminatsız kredi verildi."* |
| **7** | **Emirhan (Girişimci Adayı)**<br>İstek: `85.000 ₺K` / 12 ay<br>Gelir: `12.000 ₺K` | *"Küresel e-ticaret ve tedarik zinciri operasyonumu ölçekliyorum."* | `FLAG_GURU_COURSE`: Fatura/proforma tedarikçiye değil *"AlfaMentor_3GundeMilyoner_PDF"* hesabına `45.000 ₺K` olarak kesilmiş. | **S (ObrukOS):** *"Bu para tedarikçiye değil bir PDF kursuna gidiyor?"*<br>**M:** *"Sen vizyonsuzsun abi! Dropshipping kursu alıp 3 günde milyoner olucam, stok yok, Dubai'den yöneteceğim. İngilizce mi? Translate ne güne duruyor!"* | **Kesin RED.**<br>Onaylanırsa Faks İhtarı: *"Dropshipping kursu hayaline batık kredi açıldı."* |
| **8** | **Şinasi Bey (Vizyoner Esnaf)**<br>İstek: `400.000 ₺K` / 24 ay<br>Gelir: `21.000 ₺K` | *"Yapay zeka destekli yeni nesil sıcak içecek franchise'ı kuruyorum."* | `FLAG_SHELL_COMPANY`: Ticaret sicilinde şirket **dün kurulmuş**, sermaye `100 ₺K`, son 10 günde 3 ayrı bankadan kredi reddi mevcut. | **S (ObrukOS):** *"Şirketiniz dün 100 ₺K sermayeyle kurulmuş, yapay zeka nerede?"*<br>**M:** *"Çay kazanına eski tableti bantlayacağım evladım! Müşteri QR okutup 'tavşan kanı' diyecek, kazan bip diyecek. Silikon Vadisi arıyor diyorum!"* | **Kesin RED** *(Opsiyonel kara mizah: `ObrukOS`ta reddetmeden önce "Tebrikler, çok yaratıcı" dersen sabrı artar ama yine RED basmalısın).* |

---

## 3. 5 Ana Fraksiyon / Özel Karakterin Tam Dallanan Diyalog Senaryoları

> **Görsel/Ton Notu:** Tüm replikler gişe konuşma balonuna (maks. 2–3 kısa cümle / ~140 karakter) sığacak şekilde tempolu ve vurucu yazılmıştır.

---

### 3.1 Ahmet Sonuç (Jahrein) — Jaharia Lideri
- **Görsel/Bağlam:** Gözlüklü, mor metal-logolu tişört, **omuzunda pembe papağan**. Tetikleyici genelge: **`"Tüm işlemlerde Mor-App QR onayı zorunludur"`** (opsiyonel ek genelge: **`"Evcil hayvanla şubeye giriş yasaktır"`**).
- **Başlangıç Sabrı:** `55` (`IMPATIENT` — şubeye zaten gergin girer).
- **ObrukOS İpucu (`FLAG_JAHREIN_NO_APP`):** Sicil notunda kırmızı uyarıyla yazar: *"MÜŞTERİ NOTU: Mobil uygulama kesinlikle kullanmıyor. Dijital ürün/QR dayatması yüksek cam hasarı riski taşır."*

#### Dallanma Akışı
- **NODE 0 (Giriş):**
  - *Jahrein (`IMPATIENT`):* *"Siz benim sıra beklemeyi sevmediğimi bilmiyor musunuz?! Şu nakit çekimi hızlıca halledelim, boş muhabbet yapmadan keselim fişi."*
  - *(Arkaya dönüp para sayarken gecikilirse: cama vurup aynı sıra bekleme öfkesini patlatır → cam çatlama riski!)*
  - *(Eğer "Evcil Hayvan Yasağı" genelgesi aktifse papağan *"CİYAK! FAİZ!"* diye bağırır.)*
- **Oyuncu Seçenekleri:**
  - **[A — Kuralı Dayat (Sert):** *"Üzgünüm, genelge gereği Mor-App QR okutmadan işlem yapamıyorum."* → **NODE 1A**
  - **[B — Papağan & Burhi Şakasına Pas Ver (Yumuşatma):** *"Abi QR genelgesi var da... önce omuzundaki misafiri ve eski avukatının dosyalarını nasıl halledeceğiz?"* → **NODE 1B**
  - **[C — ObrukOS Notunu Kullan (Akıllı Orta Yol — Kilitli: `FLAG_JAHREIN_NO_APP`):** *"Sistemde Mor-App kullanmadığınız not düşülmüş. Islak imzalı manuel form açabilirim ama 30 saniye sürer."* → **NODE 1C**
  - **[D — Agresif Upsell (Tuzak!):** *"Hazır gelmişken Mor-App indirip Mor-Gold Sigorta açarsanız QR bedava!"* → **NODE 1D (ANINDA PATLAMA)**

- **NODE 1A (Kriz & İkonik Replik):**
  - *Jahrein (`TENSE`, sabır `-35` → `20`):* **"Sen benim mobil bankacılık / Mor-App kullanmadığımı bilmiyor musun?! Koca şubede kâğıt-kalem mi bitti?!"**
  - *Alt Seçenekler:*
    - `[A1 — Genelgeye Sadık Kal & Reddet]:` *"Kurallar herkes için geçerli, maalesef RED."* → **EXPLODE (`TRIGGER_GLASS_CRACK`)**: Jahrein cama yumruğu indirir! *"Al sana QR kod!"* Cam çatlar, gün sonu Cam Tamir Kesintisi (`-300 ₺K`), `+15 Yönetim`, `-20 Jaharia`.
    - `[A2 — Geri Adım At & Manuel Onayla]:` *"Tamam abi sakin, şube inisiyatifiyle manuel geçiyorum."* → Cam kurtulur! `+10 Jaharia`, `auditRisk +25%`, `-5 Yönetim`.

- **NODE 1B (Papağan & Burhi Taşı):**
  - *Jahrein (`CALM`, sabır `+20` → `75`):* *"Hahaha! O benim mali müşavirim, papağan değil. Bu arada bu QR genelgesini kesin eski avukatım Burhi öğle yemeği arası yazmıştır, baklava parasını buradan çıkarıyorlar!"*
  - *Alt Seçenekler:*
    - `[B1 — Kuralı Esnet / Manuel Onayla]:` *"O zaman mali müşavirin hatırına elden onaylıyorum abi."* → Cam sağlam! `+20 Jaharia`, `-5 Yönetim`, `auditRisk +15%`.
    - `[B2 — Nazik Karşı Teklif (Kasa Çeki / Kağıt Makbuz)]:` *"QR'sız nakit limitli ama aynı tutarı resmi kağıt makbuzla hemen verebilirim."* → *"Hah şöyle konuş! Bürokrat olup beynini kullanan tek memur sensin."* → **İhtarsız Temiz Onay**, `+15 Jaharia`, `+50 ₺K Prim`!

- **NODE 1C (Profesyonel Çözüm):**
  - *Jahrein (`CALM`, sabır `+15`):* *"Vay, ekrana bakıp okuyan biri çıkmış sonunda. Tamam kardeşim, 30 saniye beklerim. Şu papağan da zaten faiz oranlarına şaşırdı."*
  - → Temiz Manuel Onay: `+18 Jaharia`, `+60 ₺K Prim`, düşük denetim riski (`+10%`).

- **NODE 1D (Ters Tepen Upsell — Felaket):**
  - *Jahrein (`EXPLODE`, sabır `0`):* **"Bana bir de Mor-App sigortası mı satıyorsun?! YAYIN AÇIP ŞUBEYİ İFŞA EDERİM!"** → `TRIGGER_GLASS_CRACK` (Çift çatlak sarsıntısı!), `-25 Jaharia`, işlemi iptal edip çıkar.

---

### 3.2 Burhi — Jaharia / Jahrein'in Eski Avukatı
- **Görsel/Bağlam:** Kır saçlı-sakallı, noktalı gömlekli, ağırbaşlı ama iştahı dillere destan. İşlem: **Devasa Restoran/Yemek Kredi Kartı Borcu Yapılandırması (`140.000 ₺K`)**.
- **Başlangıç Sabrı:** `80` (`CALM`).
- **ObrukOS İpucu (`FLAG_BURHI_FOOD_EXTRE`):** Ekstrenin `%92`'si restoran, kebapçı, gece kokoreççisi ve tatlıcılardan oluşuyor (14 sayfa). Geliri (avukatlık danışmanlığı) fena değil ama mevcut 6 aylık taksite yetmiyor; **18 ay vade** ile rahatça ödeyebilir.

#### Dallanma Akışı
- **NODE 0 (Giriş):**
  - *Burhi (`CALM`):* *"Selamlar güzel kardeşim. Şu kredi kartı ekstresi biraz... bereketli gelmiş. Yapılandırmaya geldim. Bu arada eski müvekkilim uğradı mı bugün? Cam sağlam görünüyor, hayret."*
  - *(**Arka Kasa Goblin Modu:** Oyuncu para saymak için `S` ile arkaya döndüğünde ensede üfleme/nefes sesi (`sfx_neck_breath`) gelir; öne dönüldüğünde Burhi parayı çok sevdiği için yüzünü gişe camına yapıştırmış goblin gibi seni ve desteleri izliyor olur!)*
- **Oyuncu Seçenekleri:**
  - **[A — ObrukOS Ekstreyi Sorgula (`FLAG_BURHI_FOOD_EXTRE`):** *"Abi ekstre 14 sayfa... 'İskender', 'Gece Kokoreç', 'Antep Katmer'... Tek başına mı yedin bunları?"* → **NODE 1A**
  - **[B — Karşı Teklif Sun (18 Ay Vade + Restoran Limiti):** *"6 ayda sıkışırsın abi. 18 ay vade yapalım ama kartın restoran harcamasına aylık 35.000 ₺K tavan koyalım."* → **NODE 1B**
  - **[C — Özel Upsell (Komedi Fırsatı!):** *"Yapılandırmanın yanına 'Mor-Gurme Platinum Kart' vereyim; tüm restoranlarda %10 puan geri dönüyor."* → **NODE 1C**
  - **[D — Yargılayıcı RED:** *"Bu kadar yemek borcuna yapılandırma açamayız, diyet yapmanız lazım."* → **NODE 1D**

- **NODE 1A (Eski Müvekkil & Tatlı Sorusu):**
  - *Burhi (`CALM`, hafif tebessüm):* *"Kardeşim stresli iş yapıyoruz. Yıllarca Ahmet'in davalarına baktım, o gerilim başka türlü çıkmıyor... Neyse, imzayı atalım da; **bu işlemin üzerine tatlı var mı?**"*
  - *Alt Seçenekler (Burhi'nin İmza Anı):*
    - `[SPECIAL — Tatlı İkram Et (-80 ₺K, masadaki gizli baklava kutusu)]:` *"Senin için iki dilim fıstıklı saklamıştım abi, buyur."* → *Burhi:* **"İşte hukuk devleti budur! Al şu kartvizitimi; başın müfettişle derde girerse tek dilekçeyle cezanı indiririm."** → `-80 ₺K`, `+25 Jaharia`, **`PERK_BURHI_DISCOUNT` (Sonraki ihtar cezası %50 indirim veya 1 ücretsiz itiraz)**, yapılandırma onaylanır!
    - `[A2 — Şakayla Geç & Standart Onayla]:` *"Tatlı bütçesi genelgeyle kesildi abi ama çayın hazır."* → *Burhi:* *"Ah bu Mor Obruk... Canın sağ olsun."* → `+10 Jaharia`, standart prim.

- **NODE 1B (Karşı Teklif Pazarlığı):**
  - *Burhi (`IMPATIENT`, sabır `-10`):* *"35.000 restoran tavanı mı? Kardeşim o benim sadece kahvaltı ve gece çorbam. 45.000 yap, el sıkışalım."*
  - *Alt Seçenekler:*
    - `[B1 — Ortada Buluş (45.000 ₺K Tavan + 18 Ay)]:` → Kabul eder! *"Makul müzakere, stajyerim olsan alırdım."* → `+12 Jaharia`, `+100 ₺K Danışmanlık Primi` + Tatlı Sorusu tetiklenir (Node 1A'nın tatlı dalına bağlanır).
    - `[B2 — 35.000'de Israr Et]:` → İstemeye istemeye kabul eder (`+5 Yönetim`, `+50 ₺K Prim`, Tatlı bonusu açılmaz).

- **NODE 1C (Başarılı Komedi-Upsell!):**
  - *Burhi (`CALM`, gözleri parlar, sabır `+15`):* **"Restoranlarda %10 puan mı?! Oğlum ben bu kartla yılda 2 bedava kuzu çevirme çıkarırım! Getir sözleşmeyi, nereye basıyoruz?!"**
  - → **Dev Upsell Başarısı!** `+160 ₺K Prim`, `+120 ₺K Banka Kârı`, `+15 Jaharia`, `+10 Yönetim`! *(Not: Üzerine yine Tatlı İkramı opsiyonu açılır!)*

- **NODE 1D (Yargılama — Ters Tepme):**
  - *Burhi (`TENSE`, sabır `-40`):* *"Bankacı mısın diyetisyen mi kardeşim? Tüketici Hakem Heyeti'ne 12 sayfa dilekçe yazarım, müdürün bile okuyamaz."* → Evrakı toplar, `-15 Jaharia`, işlem iptal.

---

### 3.3 Alpcan Alpar (Swaggybark Normal) — YGC Lideri
- **Görsel/Bağlam:** Siyah kapüşonlu, sakallı, yorgun bakışlı. İşlem: **Acil / Torpilli Çek Bozdurma veya Hızlı İşletme Kredisi (`125.000 ₺K`)**.
- **Başlangıç Sabrı:** `60` (`IMPATIENT`), **Pasif sabır erime hızı `2x`** (bekletilmeye hiç tahammülü yok!).
- **ObrukOS İpucu (`FLAG_YGC_MISSING_STAMP`):** Çekin/dosyanın arka ciro kaşesinde küçük bir eksik veya skor 20 puan sınırda (`630 / 650`); ancak nakit akışı ve kefil ağı çok güçlü.

#### Dallanma Akışı
- **NODE 0 (Giriş):**
  - *Swaggybark (`IMPATIENT`):* *"Kanka selam, vaktim yok, arkada ekip bekliyor. Şu işi iki dakikada bağla, sırayı da biraz hızlı geçtik kusura bakma. Hadi seri."*
- **Oyuncu Seçenekleri:**
  - **[A — Hızlı Arka Kapı Onayı (`SPECIAL`):** *"Lafı mı olur abi, YGC hızlı hattından direkt geçiriyorum."* → **NODE 1A**
  - **[B — Eksik Evrakı/Skoru Nazikçe Söyle & Akıllı Karşı Teklif (`FLAG_YGC_MISSING_STAMP`):** *"Abi skor 20 puan altta kalmış; ama tutarı `105.000 ₺K` yaparsak sisteme takılmadan saniyesinde onaylanır."* → **NODE 1B**
  - **[C — Prosedürü Uzat / Sertçe Sorgula:** *"Öyle 'seri hallet' olmaz! Önce sıraya geçin, sonra bu geliri tek tek belgeleyin."* → **NODE 1C (TERLİK TEHLİKESİ!)**
  - **[D — VIP Kurumsal Upsell (Yalnızca `patience >= 50` ise mantıklı):** *"Bu işlem biterken sana 'YGC Ekspres Kasa Hattı' tanımlayayım mı? Bir daha sırada beklemezsin."* → **NODE 1D**

- **NODE 1A (Arka Kapı Anlaşması):**
  - *Swaggybark (`CALM`, sabır `+20`):* *"Hah, adam gibi adam. Al şu çorba parasını, ileride şubede sıkışırsan bir telefon yeter."*
  - → `+20 YGC`, `+120 ₺K Arka Kapı Komisyonu`, **`auditRisk +30%`** (Müfettiş baskını riski artar; YGC Seviye 2 Perki varsa yarıya iner).

- **NODE 1B (Karşı Teklif & Hızlı Pazarlık):**
  - *Swaggybark (`IMPATIENT`):* *"20 puan için 20 bin mi kırpıyorsun kanka? İyi tamam, bekletmemenden kurtardın. `110.000` yap el sıkışalım, yoksa terlik konuşur."*
  - *Alt Seçenekler:*
    - `[B1 — 110.000 ₺K Onayla (Yasal Sınır İçi)]:` → *"Helal, hızın iyi."* → **İhtarsız Temiz Onay**, `+12 YGC`, `+90 ₺K Prim`.
    - `[B2 — 105.000'de Diret & Uzat]:` → Sabır `-45` → **NODE 1C (Patlama!)**.

- **NODE 1C (TERLİK DARBESİ — *ŞAP! ŞAP!*):**
  - *Swaggybark (`EXPLODE`, sabır `0`):* **"Sıraya geç, belge getir... Oğlum benimle dalga mı geçiyorsun?! AL SANA PROSEDÜR!"**
  - → **`TRIGGER_SLIPPER_SLAP`**! Masaya iki kez terlikle vurur (*ŞAP! ŞAP!*). Ekrandaki tüm kimlik, fiş, çek ve banknotlar fiziksel olarak havalanıp masanın dört bir yanına saçılır! (Ağır Evrak Klipsi yoksa büyük zaman kaybı). `-20 YGC`, `+10 Yönetim`.

- **NODE 1D (VIP Upsell):**
  - *Swaggybark (`CALM`):* *"Sırada beklememek mi? Kanka bunu baştan desene! Aç hemen, masrafı neyse kes."*
  - → **Upsell Başarılı!** `+140 ₺K Prim`, `+100 ₺K Banka Kârı`, `+15 YGC`, `+5 Yönetim`.

---

### 3.4 Swaggybark (Fakir Versiyon) — YGC Kriz Varyantı
- **Görsel/Bağlam:** Kulaklıklı, lekeli beyaz atletli, oyuncu koltuğundan fırlayıp gelmiş bitkin hal. **Tetiklenme:** Yüksek enflasyon günlerinde (`>= 1.5x`), ani kur patlaması sonrası veya önceki YGC talebi reddedildiğinde gelir.
- **İşlem:** Acil Küçük Avans / Borç Yapılandırma (`35.000 ₺K`). Gelir belgesi neredeyse sıfır görünüyor.
- **Başlangıç Sabrı:** `45` (`IMPATIENT` + kırılgan).
- **ObrukOS İpucu (`FLAG_SWAGGY_TEMP_CRISIS`):** Geçmiş 12 ay nakit akışı çok iyi ama son 10 günde kur patlaması yüzünden döviz borcu katlanmış; yani **batık dolandırıcı değil, geçici kriz mağduru**.

#### Dallanma Akışı
- **NODE 0 (Giriş):**
  - *Swaggybark Fakir (`IMPATIENT`):* *"Kanka... yüzüme öyle bakma, atletim dün geceden kalma. Kur patladı, elektrik faturası ekran kartını geçti. Acil 35 bin avans lazım, toparlayınca katıyla dönerim."*
- **Oyuncu Seçenekleri:**
  - **[A — Gelirini Sorgula (Empatik):** *"Gelirin şu an çok düşük görünüyor kanka, bunu nasıl geri çevireceksin?"* → **NODE 1A**
  - **[B — Mikro Karşı Teklif (`FLAG_SWAGGY_TEMP_CRISIS`):** *"35.000 direkt çıkmıyor ama 22.000 ₺K acil mikro-yapılandırma + 60 gün erteleme yapabilirim."* → **NODE 1B**
  - **[C — Tam Destek (Kuralı Esnet / 35.000 ₺K Onayla):** *"Gün kara gün dostu günüdür. 35 bini çıkarıyorum, toparla kendini."* → **NODE 1C**
  - **[D — Soğuk RED / Alay:** *"Bu kılıkla ve bu gelirle sana 5 lira çıkmaz, sıradaki!"* → **NODE 1D**

- **NODE 1A (Kriz Savunması):**
  - *Swaggybark Fakir (`TENSE`, sabır `-10`):* *"Kanka ne satayım, kulaklığı mı bırakayım masaya?! İki sponsorluk haftaya yatıyor, ObrukOS'ta eski girişlere baksana! Sadece bu haftayı atlatmam lazım."* → Oyuncu buradan **[B]**, **[C]** veya **[D]**'ye döner.

- **NODE 1B (Akıllı Kurtarma — Win-Win):**
  - *Swaggybark Fakir (`CALM`, sabır `+25`):* *"22 bin artı 60 gün nefes mi? Vallahi hayat kurtardın kanka. İki gün sonra eski halimle gelip bunu misliyle ödeyeceğim, unutma."*
  - → **İhtarsız Onay**, `+20 YGC`, `+75 ₺K Prim`, **`FLAG_SWAGGY_RECOVERED = true`** (2 gün sonra Normal versiyon olarak dönüp **`+250 ₺K Teşekkür Bonusu`** bırakır!).

- **NODE 1C (Tam Riskli Destek):**
  - *Swaggybark Fakir (`CALM`, gözleri dolar):* *"Sen bu bankanın en kral memurusun... Şu lekeli atlet şahidim olsun, YGC arkanda."*
  - → `+35 YGC` (Dev puan!), `FLAG_SWAGGY_RECOVERED = true`, ancak `auditRisk +25%` (veya 1 küçük uyarı riski).

- **NODE 1D (Hüzünlü-Öfkeli Terlik Darbesi!):**
  - *Swaggybark Fakir (`EXPLODE`, sabır `0`):* **"Atletim lekeli olabilir ama bilek refleksim hâlâ sağlam! AL SANA İCRALIK TERLİK!"**
  - → **`TRIGGER_SLIPPER_SLAP`** (*ŞAP!*), evraklar dağılır, `-25 YGC`, `+10 Yönetim` *(müdürden soğuk tebrik mesajı gelir: "Düşene bir tekme de siz attınız, örnek memur!")*.

---

### 3.5 Alper Çağlar — Özel Konuk Yönetmen
- **Görsel/Bağlam:** Kocaman gözlü, aşırı yoğun ve hiç kırpmayan sabit gülümseme. Eğer **`"Gülümsemeyen müşterilere işlem yok"`** genelgesi aktifse ekstra komedi diyaloğu tetiklenir.
- **İşlem:** Dev Prodüksiyon / Film Bütçesi Kredisi (`500.000 ₺K` veya eşdeğer Döviz).
- **Başlangıç Sabrı:** `85` (`CALM` — ama gülümsemesi yüzünden sinirlendiği sadece diyalog tonundan anlaşılır!).
- **ObrukOS İpucu (`FLAG_CAGLAR_BOX_OFFICE`):** Önceki 3 filmin gişe ve dijital platform gelirleri gerçek ve devasa (`ROI: 3.4x`), ancak şahsi vergi matrahı proje bazlı dalgalı görünüyor.

#### Dallanma Akışı
- **NODE 0 (Giriş — Sıra Kaynatma Olayı):**
  - *Alper Çağlar (`CALM`, yoğun gülümseme):* *"Ya kral sıra benimdi kral!!! Bu kaynak yaptı araya yoksa sıra benim kral!! :) Neyse, yeni film için `500.000 OBD` prodüksiyon kredisi istiyorum."*
  - *(**Arka Kasa Gecikme Repliği:** Oyuncu para saymak için `S` ile arkaya döndüğünde çok beklerse sürekli bağırır: **"Ya kral nerde kaldı param?!"**)*
- **Oyuncu Seçenekleri:**
  - **[A — Yatırım / Gişe ROI Sorgula:** *"Bütçe şube limitini zorluyor yönetmenim. Bu paranın gişe geri dönüş garantisi nedir?"* → **NODE 1A**
  - **[B — Aşamalı Karşı Teklif (`FLAG_CAGLAR_BOX_OFFICE`):** *"Önceki hasılatlar harika ama tek seferde riskli. 350.000 ₺K ön prodüksiyon, çekim başlayınca 150.000 ₺K ikinci dilim yapalım."* → **NODE 1B**
  - **[C — Dev Prodüksiyon Upsell (`FLAG_CAGLAR_BOX_OFFICE`):** *"Gişe geçmişiniz mükemmel. 650.000 ₺K'ya çıkıp içine 'Patlama & Helikopter Set Sigortası' ekleyelim mi?"* → **NODE 1C**
  - **[D — Bütçeyi Reddet:** *"Burası Hollywood değil, Mor Obruk Şubesi. Bu bütçe RED."* → **NODE 1D**

- **NODE 1A (Epik Yönetmen Savunması):**
  - *Alper Çağlar (`CALM`, gözlerini hiç kırpmadan):* *"Bakın... :) Bu sıradan bir bütçe değil. Gerçek helikopter, askeri danışman, 4K toz bulutu... Kredi çıkmazsa yeni film **2 yıl ertelenir**. O vebali gözlerimin içine bakarak alabilir misiniz? :)"* → Buradan **[B]**, **[C]**, **[D]** veya **[Direkt 500.000 Onayla]** açılır.

- **NODE 1B (Aşamalı Karşı Teklif — Profesyonel Pazarlık):**
  - *Alper Çağlar (`IMPATIENT`, hâlâ gülümsüyor):* *"İki dilimli ödeme... Mantıklı ama ilk çekimde tank kiralayacağım. İlk dilimi 400.000 yapın, senaryonun bir köşesine Mor Obruk şubesi sahnesi yazayım. :)"*
  - *Alt Seçenekler:*
    - `[B1 — 400k + 100k Anlaş]:` → **Kabul!** `+140 ₺K Danışmanlık Primi`, `+15 Yönetim`, ertesi gün gazetede haber: *"Yeni Gişe Filmine Mor Obruk Desteği (Günlük Prim +%10)"*.
    - `[B2 — 350k'da Israr Et]:` → Gülümseyerek kabul eder (`+80 ₺K Prim`, standart).

- **NODE 1C (Dev Upsell — Riskli Ama Büyük Ödül):**
  - *Alper Çağlar (`CALM`, gözleri daha da açılır):* **"Set sigortası ve ekstra efekt bütçesi mi?! :) Memur bey, sizde yapımcı vizyonu var! İmzayı nereye atıyorum, iki helikopter birden uçuracağım!"**
  - → **Efsanevi Upsell!** `+250 ₺K Prim`, `+300 ₺K Banka Kârı`, `+20 Yönetim`, ertesi gün **"Gişe Morali"** bonusu (tüm müşteriler `+15` ekstra başlangıç sabrıyla gelir!).

- **NODE 1D (Ürkütücü Kibarlıkta Ret):**
  - *Alper Çağlar (`EXPLODE`, gülümseme gram bozulmaz):* *"Gülümsememden anlaşılmıyor olabilir ama... :) şu an son derece kırgınım. Film 2 yıl ertelendi. İzleyicilere selamınızı ileteceğim. :)"*
  - → Cam kırmaz, terlik atmaz; ama ertesi sabah sosyal medya/basın krizi (`TRIGGER_PRESS_SCANDAL`): Şube önünde hayran protestosu → gün boyu pasif sabır akışı `%20` hızlanır ve `-10 Jaharia`, `-10 YGC`.

### 3.6 Burak Tut (`"Burak Sakin Ol"`) — Müstakil Ev Tutkunu Müdavim
- **Görsel/Bağlam:** `assets/references/burak_tut.jpg` — Turuncu-kırmızı dikey çizgili gömlek, kısa saç, gür sakal, **sol kulakta küçük halka küpe**.
- **Kişilik Özelliği:** Aşırı **müstakil ev alma takıntısı** vardır; işlem ne olursa olsun (kredi, nakit çekme, döviz, fatura) her sohbette mutlaka bahçeli müstakil eve bağlar.
- **Başlangıç Sabrı:** `60` (`IMPATIENT` — konu müstakil eve geldikçe heyecanlanıp hızlanır!).
- **İşlem:** Birikim / Konut Kredisi veya Yüksek Nakit Çekimi (`60.000 – 180.000 OBD`).

#### Dallanma Akışı
- **NODE 0 (Giriş):**
  - *Burak Tut (`IMPATIENT`):* *"Selam kardeşim, şu birikim işini bağlayalım artık. Apartmanda üst komşu yine yürüdü, bahçeli müstakil ev almadan rahat edemeyeceğim!"*
- **Oyuncu Seçenekleri:**
  - **[A — SPECIAL — "Burak sakin ol, çözeceğiz":** *"Burak sakin ol, nefes al. Bahçeli müstakil evini çözeceğiz, önce şu evraklara bakalım."* → **NODE 1A**
  - **[B — PROBE — Konut/Yatırım Planını Sor:** *"Bu parayla hemen müstakil ev çıkıyor mu, yoksa arsa mı düşünüyorsun?"* → **NODE 1B**
  - **[C — COUNTER — Uygun Konut Birikim Teklifi:** *"İstediğin kredi yüksek ama `120.000 OBD` / 36 ay konut peşinatı paketi çıkarabilirim."* → **NODE 1C**
  - **[D — UPSELL — Müstakil Ev Sigortası:** *"Yanına 'Bahçe & Müstakil Ev Çit Sigortası' ekleyelim mi?"* → **NODE 1D**

- **NODE 1A (İkonik Sakinleşme Anı):**
  - *Burak Tut (`CALM`, sabır `+30`):* *"Haklısın ya... heyecanlandım yine. Sen öyle 'Burak sakin ol' deyince içim soğudu. Düşünsene şöyle veranda, domates, sıfır aidat..."* → Tüm teklif kabul şansı `+%20` artar!
- **NODE 1B (Müstakil Ev Planı):**
  - *Burak Tut (`CALM`):* *"Önce küçük bi' arsa kapatayım, sonra taş duvar, tek katlı müstakil ev... Mangal dumanı kimseye gitmeyecek kardeşim!"* → `ObrukOS`ta gerçekçi/temiz konut birikimi olarak doğrulanır.
- **NODE 1C (Başarılı Karşı Teklif):**
  - *Burak Tut (`CALM`):* *"36 ay mı? Öderiz be! Yeter ki apartman dairesinden kurtulup müstakil eve geçeyim. İmzayı ver!"* → İhtarsız onay, `+Prim` + ileriki günlerde *"Müstakil Ev İçin Teşekkürler"* ziyareti!
- **NODE 1D (Komedi Upsell):**
  - *Burak Tut (`CALM`, gözleri parlar):* *"Çit sigortası mı?! Ekle kardeşim! Kedi komşunun bahçesine kaçarsa bile teminatı olsun, müstakil ev bu!"* → **Başarılı Upsell** (`+150 OBD Prim`, yüksek memnuniyet).

---

### 3.7 Erlik (`████████` — İsmi Bilinmiyor) — Zorba Makinesi
- **Görsel/Bağlam:** `assets/references/erlik.jpg` — Siyah ceket, beyaz tişört, keskin kaşlar, kirli sakal *(sağ üstteki gri `<` ikonu kırpılıp oyun piksel/çerçeve stiline uyarlanır)*.
- **Kimlik Tuzağı (`FLAG_ERLIK_ANON_VALID`):** Kimlik kartındaki ad hanesinde gerçek isim yerine **`████████ (ERLİK)`** yazar. Dikkatsiz oyuncu *"isimsiz kimlik"* diye direkt `RED` basarsa ihtar yer! `ObrukOS → Müşteri Profili`nde şu not bulunur: **`"ÖZEL ANONİM HESAP — Üst yönetim onayıyla geçerlidir. İsim boşluğu RED sebebi değildir."`**
- **Kişilik & Rol:** Tüm boss'lara ve fraksiyon liderlerine (Jahrein, Swaggybark, Burhi, Şube Müdürü) soğukkanlı, iğneleyici esprilerle taş atar; **en çok Alper Çağlar'ı zorbalar** *(kamusal persona sınırları içinde: film erteleme şakaları, sıra/kaynak lafları, abartılı bütçe ve gülümseme göndermeleri)*.
- **Başlangıç Sabrı:** `90` (`CALM` — sinirlenmez, sadece daha acımasız laf sokar!).

#### Dallanma Akışı
- **NODE 0 (Giriş):**
  - *Erlik (`CALM`):* *"Selam memur bey. İsim kısmına takılma, sistemde onaylı. Benden önce Alper geçtiyse şubenin 'kral' kotası dolmuştur, Allah sabır versin."*
- **Oyuncu Seçenekleri:**
  - **[A — PROBE — Alper Çağlar Konusunu Aç:** *"Alper Çağlar az önce 'kaynak yaptılar, film 2 yıl ertelenir' dedi..."* → **NODE 1A**
  - **[B — PROBE — Diğer Boss'lar Hakkında Sor:** *"Jahrein, Swaggybark, Burhi... onlara bir şey demeyecek misin?"* → **NODE 1B**
  - **[C — COUNTER / ObrukOS (`FLAG_ERLIK_ANON_VALID`):** *"Anonim hesabınız onaylı görünüyor, işlemi sessizce ve hızlıca tamamlıyorum."* → **NODE 1C**
  - **[D — RED Tuzağı (Tuzak!):** *"Kimlikte adınız sansürlü, işlem yapamam, RED!"* → **NODE 1D**

- **NODE 1A (Zirve Alper Çağlar Taşlaması):**
  - *Erlik (`CALM`, hafif tebessüm):* *"Film 2 yıl ertelenecek diye kredi istiyor ama o bütçeyle benim montaj süremden kısa film çıkar. Bir dahakine 'kral sıra senindi, prodüksiyon beklemez' de, donup kalır."*
  - *Etkisi:* **`EFFECT_WEAKEN_NEXT_BOSS`** (Eğer Alper Çağlar'dan aktif basın skandalı varsa iptal eder; yoksa bir sonraki özel karakterin başlangıç gerilimini kırar!). `-10` diğer fraksiyonlar (Alper'i/boss'ları hafif kızdırır), `+90 OBD` / kurumsal prim bonusu.
- **NODE 1B (Toplu Boss Zorbalama):**
  - *Erlik (`CALM`):* *"Ahmet QR görünce cama saldırıyor, Alpcan terlikle masayı dövüyor, Burhi zaten her şeye 'tatlı var mı' diye bakıyor... Bir de Müdür'e sor bakalım o 'Oksijen Payı' kesintisi hangi bütçeye gidiyor."*
  - *Etkisi:* **`FLAG_ERLIK_ROAST_ALL`** — Etkileşime girersen ertesi gün 1 absürt kesinti düşer (`+10` mizah/moral), ama yönetimden ufak bir gözdağı maili gelir (`auditRisk +10%`).
- **NODE 1C (Temiz & Profesyonel Onay):**
  - *Erlik (`CALM`):* *"İşte işini bilen tek memur. Kolay gelsin, bir sonraki Alper ziyaretinde kulak tıkacını unutma."* → İhtarsız onay, `+Standart Prim`, sıfır denetim riski.
- **NODE 1D (Yanlış RED Tuzağı):**
  - *Erlik (`CALM`, buz gibi alaycı):* *"Sistemi açıp okumak bu kadar zor mu? Alper'in bütçesini okuyunca gözlerin yoruldu galiba. Faks birazdan düşer."* → **Faks İhtarı:** *"Onaylı anonim hesap usulsüz reddedildi."*

---

### 3.8 Nadir `5 OBD / 1 OBD` Banknot Talebi (50 Müşteride 1 = `%2` Olasılık)
Hiperenflasyon dünyasında en büyük banknot `200 OBD` olup bankadan yalnızca `200, 100, 50, 20, 10 OBD` verilebilir. `5` ve `1 OBD` içeren bir tutar (ör. `40.005 OBD`) veya *"Bozuk 5'lik / 1'lik lazım"* talebi geldiğinde:
- **Müşteri:** *"Kardeşim şu `40.005 OBD`'yi tam ver, ekmek alacağım."*
- **Oyuncu Özel Seçeneği (`SPECIAL`):** *"Bankamızdan 5 ve 1 OBD çekilememektedir; en yakın `10 OBD`'ye (`40.000` / `40.010`) yuvarlayalım."*
- Doğru bilgilendirme yapılırsa müşteri homurdanıp kabul eder (`+0 İhtar`); bilgilendirmeden eksik/fazla verilirse ihtar ve fark kesintisi uygulanır.

---

### 3.9 Sahte Banknot Tespiti & Kısmi Temiz Yatırma Diyaloğu
Arka kasadaki sayım makinesi (Pro) veya UV ışıkla yapılan kontrolde yatırılan paranın bir kısmı sahte çıktığında (`FLAG_PARTIAL_COUNTERFEIT`, örn. `toplam = 15.400`, `sahte = 800`, `gercek = 14.600`):
- **Oyuncu Seçeneği (`COUNTER` / `SPECIAL`):** *"Getirdiğiniz `{toplam} OBD`'nin `{sahte} OBD`'si sahte çıktı. Kalan `{gercek} OBD` gerçek parayı hesabınıza yatıralım mı?"*
- **3 Müşteri Tepki Arketipi:**
  1. **Dürüst / Şaşıran Müşteri (`~%65`):** *"Eyvah, pazarda vermişler demek! Tamam kardeşim, `{gercek} OBD`'yi yatır bari, sahteyi de yak gitsin."* → Fiş **`{gercek} OBD`** olarak güncellenir; oyuncu fiziksel **`ONAYLA`** damgasını basıp **`+Temiz Ayıklama Primi`** kazanır!
  2. **Vazgeçen / Gergin Müşteri (`~%20`):** *"Yok ya, eksik yatıracaksan vazgeçtim, temiz paralarımı geri ver!"* → Oyuncu fiziksel **`REDDET`** damgasını basar (sahtelere tutanakla el konulur, ihtar yok).
  3. **Bilinçli Dolandırıcı (`~%15`):** *"Ne sahtesi kardeşim, matbaadan yeni çıktı... pardon esnaftan aldım! İstersen 2.000'ini sana bırakayım?"* → Oyuncu **`GÜVENLİK`** butonuna basıp yakalama ödülü alabilir veya reddedebilir (rüşvete göz yumarsan ağır denetim riski!).

---

## 4. Karşı Teklif & Upsell Diyalog Kalıpları (Prosedürel Havuz)

Standart prosedürel müşterilerde kullanılacak placeholder'lı (`{istenen}`, `{onerilen}`, `{vade}`, `{taksit}`, `{urun}`) şablonlar ve sayısal kurallar:

### 4.1 Sayısal Hesaplama Kuralları (Geliştirici İçin)

```text
// 1) Karşı Teklif Kabul Olasılığı
teklifOrani = onerilenTutar / istenenTutar  // örn: 0.70 (%70)
bazKabul    = (teklifOrani >= 0.75) ? 0.85 : (teklifOrani >= 0.55) ? 0.55 : 0.20
sabirCarpani = (patience >= 75) ? 1.15 : (patience >= 40) ? 0.90 : 0.45
kabulSansi   = clamp(bazKabul * sabirCarpani + (uzunVade ? 0.15 : 0), 0.05, 0.98)

// Sonuç Dalları:
// roll < kabulSansi * 0.70         -> DİREKT KABUL
// roll < kabulSansi                -> PAZARLIK (2. Tur: Müşteri +%10 tutar veya -2 ay ister)
// roll >= kabulSansi               -> RET & ÖFKE (patience -= 35; 0'a düşerse masadan kalkar)

// 2) Upsell Başarı Olasılığı
// Uygunluk (ObrukOS verisiyle otomatik belirlenir):
// HIGH    (skor >= 780 && nakitAkisi === 'HIGH' && borcOrani < 0.25) -> baz 0.80
// MEDIUM  (skor >= 680 && nakitAkisi === 'MID')                      -> baz 0.40
// LOW     (düşük gelir / borçlu)                                     -> baz 0.08
// HOSTILE (Jahrein, Fakir Swaggybark, 'antiBank' özelliği)           -> baz 0.00 (otomatik ters teper!)
upsellSansi = (patience < 40) ? 0 : bazUpsell * (patience >= 75 ? 1.1 : 0.5)
```

### 4.2 Diyalog Şablon Havuzu

| Senaryo | Oyuncu Cümlesi (Seçenek) | Müşteri Tepki Varyasyonları (Rastgele Seçilir) | Mekanik Etki |
| :--- | :--- | :--- | :--- |
| **Başarılı Karşı Teklif** | *"İstediğiniz `{istenen} ₺K` çıkmıyor ama `{onerilen} ₺K` / `{vade}` ay olarak hemen onaylayabilirim."* | 1. *"Hiç yoktan iyidir memur bey, en azından işim görülür. İmzayı nereye atayım?"*<br>2. *"Taksit `{taksit} ₺K` oluyorsa beni hiç yormaz, tamam anlaştık!"*<br>3. *"Başka şube kapıdan kovmuştu, sağ olun, kabul ediyorum."* | `decisionOverride = "APPROVE_COUNTER"`, `cash += 75`, `patience += 15` |
| **Pazarlık İsteyen Müşteri (2. Tur)** | *(Yukarıdakiyle aynı)* | 1. *"`{onerilen} ₺K` biraz az kaldı... Şunu `{pazarlikTutar} ₺K` yapın, hemen el sıkışalım?"*<br>2. *"Vade çok uzun olmuş, faize çalışmayayım. `{pazarlikVade}` ay yaparsanız tamam."* | 2. tur açılır: `[Ortada Buluş]` (kabul %95, `+55 ₺K`), `[Sabit Kal]` (kabul %45, `patience -15`), `[İptal/RED]` |
| **Sinirlenip Kalkıp Giden Müşteri** | *(Aşırı düşük teklif veya düşük sabırda)* | 1. *"`{onerilen} ₺K` ile ben sakız mı alacağım?! Ver kimliğimi, karşı bankaya gidiyorum!"*<br>2. *"Hem yarım saat beklettin hem de sadaka verir gibi limit çıkardın! Kalsın!"* | `patience = 0` (`EXPLODE`), müşteri çıkar, işlem primsiz kapanır |
| **Başarılı Upsell (`+Prim`)** | • *Limit:* *"Skorunuz çok güçlü; limiti `{onerilen} ₺K` yapalım mı?"*<br>• *Ek Ürün:* *"Yanına `{urun}` ekleyelim, tek imzada güvenceye alın."* | 1. *"Hazır gelmişken yükseltelim tabii, bir daha şubeye uğramam. Mantıklı!"*<br>2. *"`{urun}` zaten aklımdaydı, iyi hatırlattınız. Ekleyin gitsin!"*<br>3. *"Vay be, ilk defa banka bana para teklif ediyor. Tamam, ekle!"* | `cash += 110–180` (Danışman Primi), `bankProfit += 150`, `faction.management += 8` |
| **Ters Tepen Upsell (Yanlış Profil)** | *(Düşük bütçeli veya sabırsız müşteriye agresif öneri)* | 1. *"Kardeşim ben taksidi zor ödüyorum, sen bana `{urun}` mu kitlemeye çalışıyorsun?!"*<br>2. *"Bankacı mısın yoksa pazarlamacı mı? İstemiyorum, işlemimi de iptal et!"*<br>3. *"Bakın şubenin orta yerinde bağıracağım şimdi, sadece paramı verin!"* | `patience -= 35`, upsell kilitlenir; `patience <= 14` ise patlama/çıkış! |

---

## 5. Geliştirici (Claude) İçin Hazır Veri Şeması (JSON / JS)

### 5.1 Şema Tanımı (`js/data/dialogues.js` & `js/dialogueEngine.js`)

```javascript
/**
 * @typedef {'CALM' | 'IMPATIENT' | 'TENSE' | 'EXPLODE'} CustomerMood
 * @typedef {'PROBE' | 'COUNTER' | 'UPSELL' | 'SPECIAL' | 'DECISION'} ChoiceCategory
 *
 * @typedef {Object} ChoiceCondition
 * @property {string[]} [requiresObrukOSFlags] - Oyuncunun ObrukOS'ta keşfetmesi gereken ipucu ID'leri
 * @property {string[]} [requiresDialogueFlags] - Önceki diyalog adımlarında açılmış bayraklar
 * @property {string[]} [requiresActiveRules] - Günün aktif genelge ID'leri (örn. 'RULE_MOR_APP_QR')
 * @property {number}   [minPatience] - Seçeneğin görünmesi/etkin olması için minimum sabır
 * @property {number}   [minCash] - Oyuncu kasasında olması gereken nakit (örn. Tatlı: 80)
 * @property {boolean}  [requiresCounterCalculated] - ObrukOS Simülatöründe karşı teklif üretilmiş olmalı
 * @property {boolean}  [once] - Aynı müşteri oturumunda yalnızca 1 kez seçilebilir
 *
 * @typedef {Object} ChoiceEffects
 * @property {number}  [patience] - Sabır değişimi (+/-)
 * @property {{ jaharia?: number, ygc?: number, management?: number }} [faction]
 * @property {number}  [cash] - Oyuncu prim/harcama değişimi (+/- ₺K)
 * @property {number}  [bankProfit] - Gün sonu performans / banka kârı metriği
 * @property {number}  [auditRisk] - Müfettiş baskını / ihtar riski artışı (0..100)
 * @property {string}  [triggerEvent] - 'TRIGGER_GLASS_CRACK' | 'TRIGGER_SLIPPER_SLAP' | 'TRIGGER_PRESS_SCANDAL' | 'UNLOCK_PERK_BURHI_DISCOUNT' | 'CUSTOMER_WALKOUT'
 * @property {string[]} [setFlags] - Oturum veya kalıcı dünya bayrakları (örn. 'FLAG_SWAGGY_RECOVERED')
 * @property {'APPROVE_STANDARD' | 'APPROVE_COUNTER' | 'APPROVE_OVERRIDE' | 'FORCE_REJECT' | null} [decisionOverride]
 * @property {string}  [sfx] - Web Audio tetikleyicisi ('sfx_glass_crack', 'sfx_slipper_slap', 'sfx_parrot', 'sfx_cash', 'sfx_tension')
 *
 * @typedef {Object} DialogueChoice
 * @property {string} id
 * @property {ChoiceCategory} category
 * @property {string} label - Gişe butonundaki kısa metin (maks. 65 karakter)
 * @property {string} [hintTag] - UI rozeti (örn. 'ObrukOS İpucu', '-80 ₺K', 'Riskli!')
 * @property {ChoiceCondition} [conditions]
 * @property {ChoiceEffects} [effects]
 * @property {string} nextNodeId - 'END_APPROVE' | 'END_REJECT' | 'END_WALKOUT' | <nodeId>
 *
 * @typedef {Object} DialogueNode
 * @property {string} nodeId
 * @property {string} speaker - Konuşan karakter adı
 * @property {CustomerMood} mood - Portre ifadesi / çerçeve efekti
 * @property {string} text - Gişe balon metni (maks. 160 karakter)
 * @property {string} [sfx] - Düğüm açıldığında çalacak ses
 * @property {DialogueChoice[]} choices
 */
```

### 5.2 Tam Çalışan Örnek JSON — Ahmet Sonuç (Jahrein): Mor-App & Pembe Papağan Krizi

```json
{
  "scenarioId": "FACTION_JAHREIN_MOR_APP_CRISIS",
  "characterId": "jahrein",
  "faction": "jaharia",
  "initialPatience": 55,
  "passivePatienceDrainMultiplier": 1.25,
  "upsellEligibility": "HOSTILE",
  "obrukOSDiscoverables": [
    {
      "flagId": "FLAG_JAHREIN_NO_APP",
      "tab": "SICIL",
      "highlightText": "NOT: Müşteri Mor-App kullanmıyor. QR dayatması YÜKSEK CAM HASARI RİSKİ taşır!"
    }
  ],
  "startNodeId": "node_intro",
  "nodes": {
    "node_intro": {
      "nodeId": "node_intro",
      "speaker": "Ahmet Sonuç (Jahrein)",
      "mood": "IMPATIENT",
      "sfx": "sfx_parrot_squawk",
      "text": "Kardeşim şu nakit çekimi hızlıca halledelim. Kimlik burada, imza burada. Boş muhabbet yapmadan keselim fişi.",
      "choices": [
        {
          "id": "ch_enforce_qr",
          "category": "PROBE",
          "label": "Genelge gereği Mor-App QR okutmadan işlem yapamıyorum.",
          "hintTag": "Kurala Uy",
          "conditions": {
            "requiresActiveRules": ["RULE_MOR_APP_QR"]
          },
          "effects": {
            "patience": -35,
            "sfx": "sfx_tension"
          },
          "nextNodeId": "node_qr_explosion_warning"
        },
        {
          "id": "ch_parrot_burhi_joke",
          "category": "SPECIAL",
          "label": "Abi QR genelgesi var da... papağanı ve Burhi'nin dosyasını ne yapalım?",
          "hintTag": "Yumuşat",
          "conditions": { "once": true },
          "effects": {
            "patience": 20,
            "sfx": "sfx_parrot_squawk"
          },
          "nextNodeId": "node_parrot_banter"
        },
        {
          "id": "ch_obrukos_manual_way",
          "category": "COUNTER",
          "label": "Sistemde Mor-App kullanmadığınız yazıyor. Islak imzalı manuel form açayım.",
          "hintTag": "ObrukOS İpucu",
          "conditions": {
            "requiresObrukOSFlags": ["FLAG_JAHREIN_NO_APP"]
          },
          "effects": {
            "patience": 15,
            "faction": { "jaharia": 18, "management": -3 },
            "cash": 60,
            "auditRisk": 10,
            "decisionOverride": "APPROVE_OVERRIDE"
          },
          "nextNodeId": "node_calm_resolution"
        },
        {
          "id": "ch_bad_upsell",
          "category": "UPSELL",
          "label": "Mor-App indirip Mor-Gold Sigorta alırsanız QR ücretsiz olur!",
          "hintTag": "Upsell (Riskli!)",
          "effects": {
            "patience": -60,
            "faction": { "jaharia": -25, "management": 5 },
            "triggerEvent": "TRIGGER_GLASS_CRACK",
            "sfx": "sfx_glass_crack"
          },
          "nextNodeId": "node_upsell_glass_crack"
        }
      ]
    },
    "node_qr_explosion_warning": {
      "nodeId": "node_qr_explosion_warning",
      "speaker": "Ahmet Sonuç (Jahrein)",
      "mood": "TENSE",
      "text": "Sen benim mobil bankacılık / Mor-App kullanmadığımı bilmiyor musun?! Koca şubede kâğıt-kalem mi bitti?!",
      "choices": [
        {
          "id": "ch_stick_to_rule_reject",
          "category": "DECISION",
          "label": "Kurallar herkes için geçerli, maalesef işlem RED.",
          "hintTag": "Yönetim +15",
          "effects": {
            "patience": -25,
            "faction": { "management": 15, "jaharia": -20 },
            "triggerEvent": "TRIGGER_GLASS_CRACK",
            "decisionOverride": "FORCE_REJECT",
            "sfx": "sfx_glass_crack"
          },
          "nextNodeId": "node_glass_cracked_end"
        },
        {
          "id": "ch_backdown_manual",
          "category": "SPECIAL",
          "label": "Tamam abi sakin, şube inisiyatifiyle manuel onaylıyorum.",
          "hintTag": "Denetim Riski",
          "effects": {
            "patience": 20,
            "faction": { "jaharia": 10, "management": -5 },
            "auditRisk": 25,
            "decisionOverride": "APPROVE_OVERRIDE"
          },
          "nextNodeId": "node_calm_resolution"
        }
      ]
    },
    "node_parrot_banter": {
      "nodeId": "node_parrot_banter",
      "speaker": "Ahmet Sonuç (Jahrein)",
      "mood": "CALM",
      "text": "Haha! O benim mali müşavirim, papağan değil. Bu QR genelgesini de kesin eski avukatım Burhi öğle yemeği arası yazmıştır!",
      "choices": [
        {
          "id": "ch_paper_receipt_counter",
          "category": "COUNTER",
          "label": "QR'sız nakit limitli ama resmi kâğıt makbuzla hemen verebilirim.",
          "hintTag": "İhtarsız Çözüm",
          "effects": {
            "patience": 15,
            "faction": { "jaharia": 15, "management": 5 },
            "cash": 50,
            "decisionOverride": "APPROVE_COUNTER",
            "sfx": "sfx_cash"
          },
          "nextNodeId": "node_smart_win"
        },
        {
          "id": "ch_flex_rule_bro",
          "category": "SPECIAL",
          "label": "Mali müşavirin hatırına genelgeyi esnetip elden onaylıyorum abi.",
          "hintTag": "Jaharia +20",
          "effects": {
            "patience": 20,
            "faction": { "jaharia": 20, "management": -5 },
            "auditRisk": 15,
            "decisionOverride": "APPROVE_OVERRIDE"
          },
          "nextNodeId": "node_calm_resolution"
        }
      ]
    },
    "node_smart_win": {
      "nodeId": "node_smart_win",
      "speaker": "Ahmet Sonuç (Jahrein)",
      "mood": "CALM",
      "text": "Hah şöyle konuş! Bürokrat olup beynini kullanan tek memur sensin. Al bakalım, kolay gelsin kardeşim.",
      "choices": [
        {
          "id": "ch_finish_approve",
          "category": "DECISION",
          "label": "[İşlemi Tamamla — ONAYLA]",
          "nextNodeId": "END_APPROVE"
        }
      ]
    },
    "node_calm_resolution": {
      "nodeId": "node_calm_resolution",
      "speaker": "Ahmet Sonuç (Jahrein)",
      "mood": "CALM",
      "text": "Vay, ekrana bakıp okuyan biri çıkmış sonunda. Eyvallah kardeşim, şu cam da bugünlük sağlam kaldı.",
      "choices": [
        {
          "id": "ch_finish_manual",
          "category": "DECISION",
          "label": "[Manuel Formu Damgala — ONAYLA]",
          "nextNodeId": "END_APPROVE"
        }
      ]
    },
    "node_glass_cracked_end": {
      "nodeId": "node_glass_cracked_end",
      "speaker": "Ahmet Sonuç (Jahrein)",
      "mood": "EXPLODE",
      "text": "Al sana QR kod!! Bu şubenin genelgesini de, uygulamasını da akşam konuşacağız!",
      "choices": [
        {
          "id": "ch_finish_cracked",
          "category": "DECISION",
          "label": "[Cam Çatladı — Müşteri Ayrıldı]",
          "nextNodeId": "END_REJECT"
        }
      ]
    },
    "node_upsell_glass_crack": {
      "nodeId": "node_upsell_glass_crack",
      "speaker": "Ahmet Sonuç (Jahrein)",
      "mood": "EXPLODE",
      "text": "Bana bir de Mor-App sigortası mı satıyorsun?! YAYIN AÇIP ŞUBEYİ İFŞA EDERİM!",
      "choices": [
        {
          "id": "ch_finish_walkout",
          "category": "DECISION",
          "label": "[Cam Çatladı — İşlem İptal]",
          "nextNodeId": "END_WALKOUT"
        }
      ]
    }
  }
}
```

### 5.3 Motor Entegrasyonu (Özet JS Mantığı)
```javascript
// js/dialogueEngine.js için temel kilit/filtreleme kuralı:
function isChoiceUnlocked(choice, state) {
  const c = choice.conditions || {};
  if (c.once && state.usedChoices.has(choice.id)) return false;
  if (c.minPatience && state.patience < c.minPatience) return false;
  if (c.minCash && state.playerCash < c.minCash) return false;
  if (c.requiresActiveRules && !c.requiresActiveRules.every(r => state.activeRules.includes(r))) return false;
  if (c.requiresObrukOSFlags && !c.requiresObrukOSFlags.every(f => state.discoveredFlags.has(f))) return false;
  return true;
}
// Not: requiresObrukOSFlags eksikse seçeneği gizlemek yerine KİLİTLİ (gri + "ObrukOS'ta İncele" etiketi) göstermek
// oyuncuyu terminali aktif kullanmaya harika şekilde teşvik eder!
```

---

## 6. Yazım ve Ton Rehberi

### 6.1 Gerçek Kişiler İçin Parodi / Kurgu Sınırları
1. **Kamusal Persona & GDD Memleri İle Sınırlı Kal:** Mizah yalnızca karakterlerin bilinen yayın/kamusal personaları ve GDD'de onaylanan görsel/anlatı motifleriyle (Jahrein'in mobil uygulama alerjisi, pembe papağanı, dobra itirazcılığı; Burhi'nin eski avukatlık taşlamaları, ağırbaşlı hukuk dili ve yemek/tatlı sevgisi; Swaggybark'ın hız/torpil sabırsızlığı, terlik refleksi ve enflasyon/fakir varyantı; Alper Çağlar'ın yoğun sabit gülümsemesi ve dev askeri/aksiyon film tutkusu) sınırlı tutulur.
2. **Kırmızı Çizgiler:** Hakaret, küfür, özel hayat/aile göndermesi, gerçek adli/siyasi davalarla birebir itham **kesinlikle yasaktır**. Tüm çatışmalar *"Mor Obruk Bankası'nın absürt bürokrasisi"* etrafında döner.
3. **Sevimli Çatışma:** En sert patlamada bile (cam çatlatma, terlik darbesi) ton öfkeli-komik ve karikatürize kalır; oyuncu bu karakterler gişeye geldiğinde gerilmekle birlikte gülmelidir.

### 6.2 Gişe Balonu & Okunabilirlik Kuralları (Pixel-Art UI)
- **Müşteri Balonu Uzunluğu:** En fazla **2–3 kısa cümle (`110–155 karakter`)**. Oyuncu duvar gibi metin okumaz; vurucu ilk cümle + bilgi/şaka taşıyan ikinci cümle yeterlidir.
- **Oyuncu Buton Metni:** Maksimum **`60–65 karakter`** (1–2 satır). Eylem niyeti ilk 3 kelimede belli olur (*"Ekstrenizde maaş yok..."*, *"75.000 ₺K teklif et..."*).
- **Vurgu & Ritim:** Büyük harf yalnızca patlama (`EXPLODE`) anlarında kısa patlamalar için kullanılır (*"ŞAP! ŞAP!"*, *"AL SANA QR KOD!"*). Sayılar (`₺K`, ay, skor) daima rakamla yazılır ki oyuncu `ObrukOS` verisiyle anında eşleştirebilsin.
- **Mor Obruk Bürokrasi Dili:** Banka tarafı soğuk, aşırı resmi ama içten içe absürt terimler kullanır (*"Uyum Komisyonu"*, *"Şube İnisiyatifi"*, *"Oksijen Amortismanı"*, *"Yüksek Şüpheli Gülümseme Eksikliği"*). Müşteriler ise günlük, tanıdık, samimi ve sitemkâr Türk sokağı diliyle bu soğuk duvarla çarpışır — oyunun ana mizahı bu **kontrasttan** doğar.
