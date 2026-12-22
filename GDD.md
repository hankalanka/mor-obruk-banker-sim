# Mor Obruk Bankası — Oyun Tasarım Dokümanı (GDD)

> **Belge Sürümü:** GDD v4.0 · **Oyun Sürümü (Canlı Build):** `v0.28`
> **Tamamlayıcı Şartnameler:** `OBRUK_OS_SPEC.md` (çekirdek OS) · `OBRUK_OS_V2_APPS.md` (16 uygulama + `CAST_CATALOG`) · `OBRUK_OS_V3_ENDGAME_SPEC.md` (MegaMod ilhamlı **20 uygulama**, Money Sinks/Emlak, Tutorial, Gazete, Boss Günleri, Ses/Ambiyans) · `DIALOGUE_DESIGN.md` (özel karakter dallanmaları) · `CUSTOMER_DIALOGUES_1000.md` (20 el yapımı müşteri + **1.050** genel diyalog) · `VAULT_AND_HUD_SPEC.md` (diegetik HUD, `200 OBD` desteleri, arka kasa & goblin Burhi)
> **Hedef Kullanım:** Tasarım referansı ve Claude Code / AI destekli aşamalı geliştirme şartnamesi.

---

## 1. Oyun Özeti ve Vizyon (High Concept)

| Özellik | Tanım |
| :--- | :--- |
| **Kurumsal Marka / Banka** | **Mor Obruk Bankası** (Merkez Şube #404) |
| **Önerilen Oyun Adları** | *Mor Obruk Bankası: Gişe #404* · *Faiz ve Düzen* · *Mor Obruk: Sıradaki!* |
| **Tür** | Tek Oyunculu (Single-Player) Evrak İnceleme & Bankacı Simülasyonu / Sonsuz Roguelike |
| **İlham Kaynağı** | *Papers, Please* (ekran yerleşimi, bürokratik baskı, anlık ihtar) |
| **Görsel Stil** | PC Odaklı 2D Pixel Art (`image-rendering: pixelated`, keskin piksel ızgarası) |
| **Atmosfer & Ton** | Modern günümüz bankacılığının kurumsal stresi + distopik bürokrasi + tanıdık kara mizah/satir |
| **Oyuncu Rolü** | Kademeli olarak yeni işlemler ve yetkiler açılan **Hibrit Şube Memuru** |
| **Ana Mod (MVP & v1.0)** | **Sonsuz / Roguelike Döngü** (artan enflasyon, biriken genelgeler, rekor gün hedefi) |
| **Canlı Oyun Versiyonu** | **`v0.28`** *(Küçük güncelleme `+0.01` / `+0.001` → yerel commit · Orta-büyük `+0.10` / Büyük `+1.00` → GitHub push & tag)* |
| **GitHub Deposu (Private)** | `hankalanka/mor-obruk-banker-sim` (`All Rights Reserved`) |

### Versiyonlama Standardı (`GAME_VERSION`) ve GitHub Push Politikası
- Oyunun tek merkezî sürüm sabiti (`GAME_VERSION = 'v0.28'`) bulunur.
- **Artış & Push Kuralı:**
  - **`+0.001` (mikro hata düzeltmesi) & `+0.01` (küçük yama / karakter / ayar):** Yalnızca **yerelde `git commit`** — GitHub'a **push edilmez** (sonraki `+0.10` sürümünde toplu pushlanır).
  - **`+0.10` (orta-büyük sistem güncellemesi) & `+1.00` (büyük sürüm / kampanya):** `git commit` + `git tag` + GitHub'a (`origin main` ve tag) **push edilir**.
- **Görünürlük:** Ana Menü sağ alt köşe, Gişe ekranında zarif/küçük köşe etiketi ve **`ObrukOS`** masaüstü filigranı + Başlat menüsü altında gösterilir.

### Vizyon Cümlesi (Elevator Pitch)
*"Enflasyonun saat başı güncellendiği, kuralların akılla çeliştiği **Mor Obruk Bankası**'nın #404 numaralı şubesinde; hem sahte banknotlarla, torpilli yeğenlerle ve amatör soyguncularla boğuş hem de **Jaharia**, **YGC** ve **Banka Yönetimi** arasında ezilmeden ayakta kalmaya çalış."*

### Temel Satış Noktaları (USP)
1. **Gerçekçi Temel + Absürt Genelge Dengesi:** Kimlik, imza, UV sahte para, kredi skoru ve döviz hesabı gibi gerçekçi doğrulamalar; her sabah gelen kara mizahlı yönetim genelgeleriyle çarpışır.
2. **Fiziksel Masa + CRT Terminal Hibriti:** Kağıt evrakları sürükleyip UV ışığıyla tararken eş zamanlı olarak retro-modern bankacılık terminalinde sicil, kur ve müdür mesajlarını yönetme.
3. **İmza Fiziksel Fraksiyon Tepkileri:** *Jaharia* lideri Ahmet Sonuç'un **gişe camını çatlatması** ve *YGC* lideri Alpcan Alpar'ın **terlikle masaya vurup tüm evrakları dağıtması** doğrudan oynanışı ve bütçeyi etkiler.
4. **Çift Katmanlı Gün Sonu Baskısı:** Hem büyüyen geçim giderleri/absürt kesintilerle hayatta kalma hem de artan parayla kaosa direnen masa yükseltmeleri satın alma.

---

## 2. Dünya, Görsel Yönetim ve Arayüz (Art Direction & UI Layout)

### 2.1 Kurumsal Kimlik — Mor Obruk Bankası
- **Slogan Havuzu (Yükleme/Fiş/Afislerde):**
  - *"Paranız Bizde, Gerisi Obrukta."*
  - *"Güveniniz Teminattır, Sıra Fişiniz Kutsaldır."*
  - *"Her Çekiş Bir Borç, Her Gülümseme Ek Komisyondur."*
- **Renk Paleti (Onaylanan Karakter Referanslarına Uyumlu):**
  - **Ana Bürokrasi & Arka Plan:** Soluk Zeytin-Haki (`#787B5A`), Eskitilmiş Parşömen Beji (`#E4DBBE`), Kömür Piksel Kontur (`#1E1B18`), Sıcak Sepya/Dither Gölgeleme (`#5A5542`).
  - **Çalışma Masası & Evraklar:** Eskimiş Maun / Koyu Ahşap (`#2B211C`), Sararmış Fiş Kağıdı (`#E6D9B8`), Polaroid/Pasaport Köşe Çerçevesi (`#B8AF96`).
  - **Mor Obruk Vurgu Rengi (Sadece Marka/Logo/Damga):** Mat Obruk Moru (`#6D4C93`) ve Parlak Logo Moru (`#8C5BC2`) — *Jahrein*'in tişörtündeki mor yazı gibi yalnızca vurgu olarak parlar.
  - **CRT Banka Terminali:** Fosfor Yeşili (`#4AF626`) / Koyu Monitör (`#0B140C`), Kriz Uyarı Kehribarı (`#FFB000`).
  - **Geri Bildirim & Damgalar:** Onay Yeşili (`#2FA84F`), Red / İhtar Kırmızısı (`#C93333`), UV Mor-Mavisi (`#6C5CE7` / `#00E5FF`).
- **Görsel Stil & Dithering:** Düzenli noktalama (**ordered Bayer dithering**), kalın koyu dış konturlar ve Polaroid/pasaport köşe tutuculu eski bürokratik fotoğraf çerçeveleri kullanılır. Müşteri portrelerindeki genelge kontrol özellikleri (**kravat, gözlük, şapka, bıyık, kıyafet, yüz ifadesi, omuz aksesuarı**) ve imzalar ilk bakışta seçilebilir olmalıdır.

### 2.2 Portre Asset Hattı (Sprite Pipeline)
Her karakter referans sayfasında **3 açı** (`HAFİF SOL ÖNDEN / 3/4 LEFT`, `ÖNDEN / FRONT`, `HAFİF SAĞ ÖNDEN / 3/4 RIGHT`) bulunur:
- **`ÖNDEN (FRONT)`** karesi → Doğrudan **Kimlik Kartı / Pasaport fotoğrafı** olarak kırpılır.
- **`3/4 LEFT` veya `3/4 RIGHT`** kareleri → **Gişe Penceresi canlı müşteri portresi** olarak kırpılır (hafif nefes/tepki animasyonuyla).
- **Damga Temizliği:** Referans görsellerin sağ üstündeki `"ARSTOTZKA APPROVED"` damgası kırpılır/silinir; oyun içinde dinamik olarak `"MOR OBRUK ONAYLI"` veya `"REDDEDİLDİ"` damgası basılır.

### 2.3 Hibrit Diegetik Gişe HUD, Sıra Sistemi & Arka Kasa Odası Geçişi

Eski hantal alt renkli buton şeridi ve sol ortadaki boş `"GİŞE BOŞ"` kutusu **tamamen kaldırılmıştır** *(tam wireframe ve akış için bkz. `VAULT_AND_HUD_SPEC.md`)*:
- **Ultra-Minimal Üst Bar:** Yalnızca `GÜN | SAAT | BAKİYE (OBD) | İHTAR (○○○)` + sağda açılır `[⚑ Frak. & Genelge ▾]` kartı ve `SES` ikonu.
- **Büyütülmüş Gişe Penceresi + Sıra Sistemi:** Üstte **`GİŞE 404 — SIRA: 012`** LED panosu bulunur. `[SIRADAKİ]` ziline basılınca müşteri soldan **yürüyerek** (ayak sesiyle) girer ve masaya fiziksel **Sıra Fişi** bırakır. Konuşma balonu pencere içindedir; cevap şıkları yalnızca konuşma varken gişe altında zarifçe açılır.
- **Diegetik Masa + Açılır Damga Çekmecesi:** Sol alttaki `ObrukPC` monitörüne (veya `TAB`) tıklanınca monitöre yaklaşma + CRT yatay çizgi açılma efektiyle tam ekran **`ObrukOS`** açılır. UV feneri, hesap makinesi ve genelge klasörü masada fiziksel eşyadır; sağ kenardaki ince **`[◀ DAMGA]`** çekmecesinden çıkan **`ONAYLA / REDDET`** damgaları **fare imlecine takılıp fiziksel olarak belge üzerine basılır** (mürekkep izi + sarsıntı; sağ tık/`ESC` ile bırakılır).
- **Arka Kasa & Para Sayma Odası (`S` Tuşu):** Alt kenardaki ince **`[↺ ARKAYA DÖN: KASA ODASI (S)]`** şeridine basılınca müşteriyi görmediğimiz ayrı arka oda açılır; oyuncu **`assets/currency/`** görsellerindeki `100`'lük bantlı desteleri ve tekli banknotları **sürükleyip** alır, **bandı sökerek** makineden geçirir, `>= 100` banknotsa **tekrar bantlar** (`< 100` ise bantlamaz) ve hazırladığı parayı **kahverengi kağıt poşete sürükleyip atarak** teslim eder. *(Yatırmada sahte çıkarsa `15.400 → 800 sahte → 14.600 gerçek` kısmi yatırma diyalogu açılır!)* *(Arka kasada zaman `0.65x` akar; `ObrukOS`'ta tamamen durur!)*
- **Tam Ekran `ObrukOS` (*Software Inc.* Referansı):** Şeffaf masaüstü kısayol ızgarası (`grid-auto-flow: column`), kademeli 10 uygulama, `Taranmış Evraklar`, `⚑` kanıt eşleştirme ve çalışan **`"Üst Üste Bindir"`** imza karşılaştırması. *(Detaylar: `OBRUK_OS_SPEC.md`.)*

---

## 3. Çekirdek Oynanış Döngüsü (Core Loop — Sonsuz Roguelike Mod)

Mesai saati gerçek zamanlı akar (**`09:00` – `17:00`**, baz süre **5–7 dakika / 360 sn**; *Üçlü Espresso Termosu* yükseltmesiyle `432 sn`).

> **Kritik Zaman Kuralı:** **`ObrukOS` açıkken mesai saati ve müşteri sabır barı TAMAMEN DURUR (`pausedByOS = true`).** Bu sayede oyuncu acele etmeden ekstre, kara liste, kredi ROI ve çapraz kontrol araştırması yapabilir. *(İstisna: Silahlı/Amatör soygun tehdit notu masadayken bilgisayar kilitlidir.)*

### Çift Aşamalı İşlem Akışı
- **Basit İşlemler (Nakit Yatırma/Çekme, Basit Fatura):** Gişede UV + görsel kontrol → `ObrukOS`'ta hızlı profil/ekstre doğrulama → doğrudan damgalama.
- **Kompleks İşlemler (Kredi, Döviz, Çek/Senet, Kiralık Kasa, Borç Yapılandırma):** Müşteriyle **karşılıklı diyalog** (*amaç/ROI/teminat sorgula*, *şüpheli hareket sor*) + **`ObrukOS`'ta karar/teklif kodu üretme** (`OBR-KRD`, `OBR-CT` Karşı Teklif, `OBR-UP` Upsell, `OBR-DVZ`, `OBR-RED`) zorunludur; ardından gişede teklif sunulup fiziksel belge damgalanır. *(Detaylar: `DIALOGUE_DESIGN.md` & `OBRUK_OS_SPEC.md`.)*

```mermaid
flowchart TD
    A["Sabah Brifingi (Yeni Genelge ve Enflasyon)"] --> B["Mesai Başlar (09:00 - 17:00)"]
    B --> C["SIRADAKİ Zili: Müşteri Gişeye Gelir"]
    C --> D["Evrakları Sürükle, UV ve Terminal Kontrolü Yap"]
    D --> E{"Karar Ver"}
    E -->|"ONAYLA / REDDET"| F{"İşlem Doğru mu?"}
    E -->|"GÜVENLİK"| G["Soygun / Tehdit Yakalandı (+Ödül)"]
    E -->|"Fraksiyon Olayı"| H["Jaharia / YGC Etkileşimi (Puan veya Ceza)"]
    F -->|"Evet"| I["+Prim ve Kredi Kazancı"]
    F -->|"Hayır"| J["Anında Faks İhtarı (Tam Sebep + Ceza)"]
    G --> K{"Saat 17:00 oldu mu?"}
    H --> K
    I --> K
    J --> L{"3 İhtar Doldu mu?"}
    L -->|"Evet"| M["Kovulma / Oyun Bitti Ekranı"]
    L -->|"Hayır"| K
    K -->|"Hayır"| C
    K -->|"Evet (Mevcut Müşteri Bitince)"| N["Gün Sonu Bilanço (Gelir - Gider - Kesintiler)"]
    N --> O{"Bakiye 0'ın Altında mı?"}
    O -->|"Evet"| M
    O -->|"Hayır"| P["Masa Yükseltme Mağazası ve Perk Seçimi"]
    P --> Q["Enflasyon Artar, Yeni Gün Başlar"]
    Q --> A
```

### İhtar ve Başarısızlık Sistemi
- **Anında Faks İhtarı:** Yanlış onay, haksız ret veya kaçırılan soygun durumunda ekranın üstünden/yanından kağıt çıkma sesiyle faks ihtarı düşer ve **tam olarak hangi kuralın atlandığını** açıkça yazar (örn. *"Süresi geçmiş kimlik onaylandı"*, *"Kravatsız müşteriye kredi verildi"*, *"Sahte 200 ₺K UV'de tespit edilmedi"*).
- **Ceza Kademesi:**
  - `1. İhtar`: Resmi Uyarı (düşük veya sıfır ceza).
  - `2. İhtar`: Orta düzey para cezası + müdürden azar mesajı.
  - `3. İhtar`: **Derhal Kovulma** (kara mizahlı fesih belgesiyle Oyun Bitti ekranı).
- **İflas:** Gün sonu bilançosunda toplam bakiye `< 0` olursa **"Bireysel İflas & Şube İcra"** ekranıyla oyun sona erer.

---

## 4. Kademeli Açılan 7 Bankacılık İşlemi (Progression Table)

Oyuncu ilk günde bunaltılmaz; her birkaç günde yeni bir bankacılık işlemi kalıcı olarak havuza eklenir ve terminal/masa daha yoğun hale gelir.

| Açılış Günü | İşlem Türü | Gelen Evraklar | Zorunlu Kontroller | Dolandırıcılık / Hata Tuzakları |
| :--- | :--- | :--- | :--- | :--- |
| **Gün 1** | **Nakit Yatırma & Çekme** | Kimlik Kartı, İşlem Fişi, Banknotlar (yatırmada) | Kimlik son geçerlilik tarihi, imza uyumu, terminal bakiyesi kontrolü, UV ışıkla banknot testi | Tarihi geçmiş kimlik, taklit imza, bakiyeyi aşan çekim, UV'de `"SAHTE"` mührü çıkan banknot |
| **Gün 2** | **Kredi Başvurusu** | Kimlik, Kredi Formu, Gelir Belgesi | Kara liste sorgusu, minimum kredi skoru (dinamik eşik), beyan gelir tutarlılığı, günlük genelge | Kara listedeki müşteri, yetersiz skor, şişirilmiş gelir beyanı, genelge ihlali (ör. kravatsız) |
| **Gün 3** | **Döviz Alım-Satım** | Kimlik, Döviz Talep Fişi, Döviz/Nakit | Terminalde anlık dalgalanan kur kontrolü, doğru çarpan/tutar kontrolü (hesap makinesi) | Eski/yanlış kurdan yazılmış fiş, gün ortası kur sıçraması sonrası yanlış hesap, sahte döviz |
| **Gün 5** | **Çek & Senet Bozdurma** | Kimlik, Çek/Senet Yaprağı, Ciro Kaşesi | Vade tarihi, keşideci imzası, arka yüz ciro/kaşe, terminalde karşılıksız sorgusu | Vadesi gelmemiş/geçmiş çek, eksik ciro kaşesi, karşılıksız hesap, silinip değiştirilmiş rakam |
| **Gün 7** | **Fatura & Absürt Vergi Tahsilatı** | Fatura/Vergi Tebligatı, Nakit, Kimlik | Doğru abone/kimlik no, son ödeme tarihi, gecikme zammı hesabı, doğru para üstü verme | Yanlış abone numarası, eksik ödeme, *"Oksijen/Balkon Bakış Vergisi"* gecikme zammını atlama |
| **Gün 9** | **Kiralık Kasa İşlemleri** | Kimlik, Kasa Anahtar Kartı, İçerik Beyanı | Şifre/anahtar seri no eşleşmesi, kira borcu sorgusu, yasaklı/absürt eşya beyanı | Sahte anahtar kodu, ödenmemiş kasa kirası, beyan dışı şüpheli/yasaklı eşya (**GÜVENLİK** veya RED) |
| **Gün 11+** | **Borç Yapılandırma & Haciz İtirazı** | Kimlik, İcra Dosyası, İtiraz Dilekçesi | Terminalde borç/haciz durumu, geçerli kefil/gelir şartı, diyalog üzerinden doğru karar | Sahte kefil, usulsüz erteleme talebi, yüksek riskli pazarlık ve fraksiyon bağlantılı itirazlar |

---

## 5. Kurallar ve Absürt Günlük Genelgeler

### 5.1 Sabit Temel Banka Kuralları (Her Zaman Geçerli)
1. Kimlik kartının son geçerlilik tarihi bugünden eski olamaz.
2. Evraktaki imza, kimlikteki imza örneği ile eşleşmelidir.
3. Yatırılan her banknot ve çek UV ışık altında sahte/tahrifatlı olmamalıdır.
4. Kara listedeki müşterilerin kredi ve yapılandırma talepleri (özel istisna yoksa) reddedilir.
5. Tehdit/soygun notu veya yasaklı eşya tespiti halinde **ONAYLA/REDDET** yerine **GÜVENLİK** butonuna basılır.

### 5.2 Günün Özel Genelgesi Havuzu (Prosedürel & Katmanlı)
Sonsuz modda Gün 2'den itibaren her sabah en az 1 absürt genelge eklenir; ileri günlerde aynı anda **2–3 genelge** (bazen birbiriyle gerilimli!) aktif olur:

- **Giyim & Görünüş:** *"Kravat takmayan müşterilerin kredi talepleri kesinlikle REDDEDİLECEKTİR."*
- **Teknoloji Dayatması:** *"Tüm nakit çekimlerde Mor-App QR onayı zorunludur."* *(Jaharia liderinin tetikleyicisi!)*
- **Rastgele Harf & Bürokrasi:** *"Soyadı 'K' veya 'S' ile başlayan müşterilerden 150 ₺K ekstra 'Uyum Komisyonu' kesilir / reddedilir."*
- **Duygu Polisi:** *"Gülümsemeyen müşterilerin başvuruları 'yüksek şüphe' gerekçesiyle REDDEDİLECEKTİR."*
- **Şapka Yasağı:** *"Şapkalı müşterilere kiralık kasa veya çek işlemi yapılamaz."*
- **Saat Kısıtı:** *"Saat `14:00` sonrası gelen döviz talepleri kapatılmıştır."*
- **Dinamik Eşik:** *"Enflasyon güncellemesi: Minimum kredi skoru 500 → 650 (ileri günlerde 750) olarak uygulanacaktır."*

---

## 6. Fraksiyonlar, Özel Karakterler ve Perk Sistemi

Oyuncu yalnızca kurallara değil; **Jaharia**, **YGC** ve **Mor Obruk Yönetimi** arasındaki güç dengesine de karar verir. Güven puanları belirli eşiklere ulaştığında sonsuz modda kalıcı veya günlük **aktif/pasif perkler** açılır.

### 6.1 Onaylanan 7 Fraksiyon ve Özel Karakter Portresi

| # | Karakter | Fraksiyon / Rol | Referans Görsel & Görsel Özellikler | İmza Olay ve Oynanış Mekaniği |
| :--- | :--- | :--- | :--- | :--- |
| **1** | **Ahmet Sonuç (Jahrein)** | **Jaharia Lideri** | `assets/references/jahrein.jpg` — Gözlüklü, mor metal-logolu tişörtlü, **omuzunda pembe papağanlı** | **Mor-App, Sıra Öfkesi & Cam Çatlatma:** *"Sen benim mobil bankacılık / Mor-App kullanmadığımı bilmiyor musun?!"* ve *"Siz benim sıra beklemeyi sevmediğimi bilmiyor musunuz?!"*. Red/gecikmede **gişe camına vurup camı çatlatır** (+Cam Tamir Kesintisi, görüş zorluğu). |
| **2** | **Burhi** | **Jaharia / Jahrein'in Eski Avukatı** | `assets/references/burhi.jpg` — Kır saçlı ve sakallı, noktalı gömlekli, ağırbaşlı | **Tatlı Sorusu & Arka Kasa Goblin Modu:** *"Üzerine tatlı var mı?"* (`[Tatlı İkram Et]` → `+Jaharia Puanı` + hukuki ceza indirimi). Oyuncu **`S`** ile arkaya dönüp para sayarken **ensede üfleme sesi** gelir; öne dönüldüğünde parayı sevdiği için **yüzünü cama yapıştırmış goblin gibi** izliyor olur! |
| **3** | **Alpcan Alpar (Swaggybark)** | **YGC Lideri (Normal)** | `assets/references/swaggybark_normal.jpg` — Siyah kapüşonlu, sakallı, yorgun bakışlı | **Terlik Darbesi (*ŞAP! ŞAP!*):** İşlem uzatılır, arka kasada çok oyalanılır veya terslenirse masaya **terlikle vurur** → tüm açık evraklar fiziksel olarak dağılır. Hızlı uyumda `+YGC Puanı` ve komisyon. |
| **4** | **Swaggybark (Fakir Versiyon)** | **YGC Lideri (Kriz / Batık Varyantı)** | `assets/references/swaggybark_fakir.jpg` — Kulaklıklı, lekeli beyaz atletli, oyuncu koltuğunda | **Kriz Varyantı:** Yüksek enflasyon / kur patlaması sonrası veya önceki ret halinde gelir. Yardım edilirse büyük `+YGC Bonusu`, reddedilirse hüzünlü-öfkeli terlik darbesi. |
| **5** | **Alper Çağlar** | **Özel Konuk / Yönetmen** | `assets/references/alper_caglar.jpg` — Kocaman gözlü, aşırı yoğun ve sabit gülümsemeli | **Sıra Kaynatma & Dev Film Kredisi:** *"Ya kral sıra benimdi kral!!! Bu kaynak yaptı araya yoksa sıra benim kral!!"* Arka kasada gecikince **"Ya kral nerde kaldı param?!"** diye bağırır. Reddedilirse *"Film 2 yıl ertelenir!"* basın krizi. |
| **6** | **Burak Tut (`"Burak Sakin Ol"`)** | **Özel Müdavim / Konut Tutkunu** | `assets/references/burak_tut.jpg` — Turuncu-kırmızı dikey çizgili gömlek, kısa saç, sakal, sol kulakta halka küpe | **Müstakil Ev Takıntısı:** Her sohbette bahçeli müstakil ev lafı açar. **`[Burak sakin ol, çözeceğiz]`** özel sakinleştirme aksiyonu (`+30 Sabır` ve teklif kabul bonusu) vardır; konut/çit sigortası upsell'ine bayılır. |
| **7** | **Erlik (`████████`)** | **Bağımsız Zorba / Boss Avcısı** | `assets/references/erlik.jpg` — Siyah ceket, beyaz tişört, keskin kaşlar, hafif kirli sakal *(sağ üstteki gri `<` ikonu kırpılıp oyun stiline uyarlanır)* | **İsmi Bilinmeyen Zorba Makinesi:** Kimlikte gerçek ismi sansürlüdür (`ObrukOS`'ta *Anonim Özel Hesap — Geçerlidir* notu var; yanlışlıkla RED tuzağı!). Tüm boss'ları (Jahrein, Swaggybark, Burhi, Müdür) iğneler, **en çok Alper Çağlar'ı zorbalar** (film erteleme/sıra taşlaması). Taşlamasına pas verirsen sonraki boss/basın krizini zayıflatır veya iptal eder! |

### 6.2 Jaharia — Lider: Ahmet Sonuç (Jahrein)
- **Temsil Ettiği Tavır:** Sistemi, saçma banka uygulamalarını ve körü körüne bürokrasiyi gürültüyle sorgulayan, kurumsal baskıya alerjik, patlamaya hazır ama hakkını yedirmeyen muhalif topluluk.
- **İmza Özel Olayı — "Mor-App Krizi & Cam Çatlatma":**
  - Banka yönetimi *"Dijital QR / Mor-App onayı zorunludur"* (veya *"Evcil hayvanla / papağanla giriş yasaktır"*) genelgesi çıkardığında gişeye gelir.
  - Ünlü repliğin Mor Obruk versiyonunu patlatır:
    > **"Sen benim mobil bankacılık / Mor-App kullanmadığımı bilmiyor musun?!"**
  - **Oyuncu Seçimi ve Fiziksel Sonuç:**
    - *Genelgeye uyup reddetmek / ters cevap vermek:* **Gişe camına yumruğu indirir!** Ekran sert sarsılır, cam kırılma SFX'i çalar ve **gişe camında piksel çatlak oluşur**. Sonraki müşterilerin kravat, gözlük ve yüz ifadesi gibi detaylarını görmek zorlaşır; gün sonunda ekstra **"Cam Tamir Kesintisi"** çıkar. (`+Yönetim Puanı`, `-Jaharia Puanı`)
    - *Sakinleştirip kuralı esnetmek / manuel onaylamak:* Cam sağlam kalır, `+Jaharia Güven Puanı` kazanılır; ancak küçük bir denetim/ihtar riski doğar.

### 6.3 YGC — Lider: Alpcan Alpar (Swaggybark)
- **Temsil Ettiği Tavır:** Arka kapıdan iş bitiren, hızlı çözüm isteyen, bekletilmeye tahammülü olmayan ve kendi ağına özel kolaylıklar sağlayan paralel lobi/topluluk.
- **İmza Özel Olayı — "Terlik Darbesi & Evrak Dağıtma":**
  - Acil/tartışmalı bir işlem, torpilli bir talep veya *"çabuk hallet"* baskısıyla gişeye gelir; kriz/enflasyon sonrası veya önceki ret halinde **`Swaggybark (Fakir Versiyon)`** olarak ortaya çıkar.
  - **Oyuncu Seçimi ve Fiziksel Sonuç:**
    - *İşlemi çok uzatmak (zaman eşiği aşımı) / terslemek:* Masaya **terlikle vurur (*ŞAP! ŞAP!*)**! Kuvvetli bir masa sarsıntısıyla birlikte **açık olan tüm kimlikler, fişler, çekler ve banknotlar fiziksel olarak havalanıp masanın dört bir yanına saçılır** (büyük zaman kaybı; oyuncu evrakları yeniden toplayıp dizmek zorunda kalır).
    - *Hızlı ve uyumlu davranmak / talebi karşılamak:* `+YGC Güven Puanı` ve arka kapı avantajı/komisyonu kazanılır (riskli işlemlerde denetim ihtimali artar).

### 6.4 Mor Obruk Yönetimi
- **Temsil Ettiği Tavır:** Sıfır empati, maksimum kâr, saçma genelgeler ve sıkı müfettiş disiplini. Kurallara eksiksiz uydukça güven puanı artar.

### 6.5 3 Seviyeli Fraksiyon Perk Tablosu

| Seviye | **Jaharia Perkleri** | **YGC Perkleri** | **Mor Obruk Yönetimi Perkleri** |
| :--- | :--- | :--- | :--- |
| **Seviye 1 (30 Puan)** | **Genelge İfşası (Aktif):** Günün 1 absürt genelgesini ertesi güne kadar iptal ettirir (her 3 günde 1). | **İhtar Örtbası (Aktif):** Mevcut 1 ihtarı dosyadan sildirir (her 4 günde 1). | **Kıdem Zammı (Pasif):** Günlük taban maaş kalıcı olarak **+%20** artar. |
| **Seviye 2 (65 Puan)** | **Topluluk Tepkisi (Pasif):** Gün sonundaki absürt kesintiler (Oksijen Payı, Doğum Günü Fonu vb.) **%50** düşer. | **Arka Kapı Koruması (Pasif):** Rüşvet yakalanma riski yarıya iner; kabul edilen rüşvetten **+%25** komisyon gelir. | **VIP Terminal (Pasif):** Sicil ve karşılıksız çek sorgulama hızı anlık olur; kur güncellemeleri 30 sn önceden bildirilir. |
| **Seviye 3 (100 Puan)** | **Müfettiş Erteleme (Aktif):** Ani müfettiş baskınını veya gün ortası kur krizini 1 gün erteler (koşu başına 1 kez, sonra 5 günde 1). | **Terlik Refleksi & Bounty (Pasif):** Evraklar terlik darbesinde %60 daha az dağılır; **GÜVENLİK** butonuyla yakalanan soyguncular **2x ödül** verir. | **Zırhlı Gişe Protokolü (Pasif):** Gişe camı ücretsiz olarak güçlendirilmiş cama yükseltilir ve gün sonu cam tamir bedeli kalkar. |

### 6.6 Tekrarlayan Absürt Müdavimler
- **Bay Borçsuz:** Her birkaç günde bir el yazısı sahte kimlikle, tükenmez kalemle çizilmiş *"Kredi Skorum: 9999"* notuyla gelir.
- **Emekli Müfettiş Haluk:** Emekli olduğunu söyleyip her küçük kural hatasını test eder; mükemmel davranırsan bonus, hata yaparsan anında çift ihtar kesme potansiyeli taşır.
- **Torpilli Yeğen Berk:** Müdürün uzaktan akrabası; eksik evrakla *"Amcamla konuşayım mı?"* baskısı yapar (reddedersen müdür mesajı, onaylarsan müfettiş riski).

---

## 7. Kaos ve Anlık Özel Olaylar

| Olay Türü | Tetiklenme | Oynanış ve Karar Mekaniği |
| :--- | :--- | :--- |
| **Amatör Soygun / Tehdit Notu** | Rastgele (Gün 3+) | Evrak yerine *"KASADAKİ PARALARI VER, SİLAHIM VAR (GALİBA)"* notu uzatılır. **GÜVENLİK** butonuna bas → yakalanır, nakit ödül + zaman duraklaması. Yanlışlıkla **ONAYLA** dersen büyük para kaybı ve ihtar. |
| **Rüşvet ve Torpil Zarfları** | Rastgele (Gün 3+) | Kara listedeki veya eksik evraklı zengin müşteri masaya ekstra zarf bırakır. *Kabul Et:* Anlık yüksek `₺K` ama denetim/ihtar riski. *Reddet:* Temiz sicil, standart işlem. |
| **Ani Kur Patlaması** | Gün ortası (`~12:30`) | Müdür mesajı ve alarm düşer: *"Kur %300 fırladı!"* veya *"Minimum kredi skoru 650'ye çıktı!"* O andan sonraki tüm işlemler yeni kurala göre değerlendirilir. |
| **Sistem Çökmesi** | İleri günler | CRT terminal geçici olarak *"HATA 503"* verir; oyuncu 1–2 müşteri boyunca **elle hesap makinesi** ve kağıt kurallarıyla idare etmek zorunda kalır. |
| **Elektrik Kesintisi** | İleri günler | Ofis kararır; oyuncu belgeleri yalnızca **UV / Fener ışığı** konisiyle aydınlatıp inceleyebilir (gerilim + yüksek ödül). |
| **Ani Müfettiş Baskını** | İleri günler (YGC/Jaharia gerilimi yüksekse) | Son 3 işlem hızlıca denetlenir; gizli rüşvet/kural esnetme varsa ihtar veya ağır para cezası riski doğar. |

---

## 8. Ekonomi, Enflasyon ve Masa Yükseltme Mağazası

### 8.1 Hiperenflasyon Para Birimi — Obruk Doları (`OBD`) & Gün Sonu Bilanço Formülü
- **Para Birimi Ölçeği:** En büyük banknot **`200 OBD`**, asgari ücret **`40.000 OBD`**, ekmek **`50–80 OBD`**. Bankadan çekilebilen sabit `100`'lük desteler: `200×100 = 20.000 OBD`, `100×100 = 10.000`, `50×100 = 5.000`, `20×100 = 2.000`, `10×100 = 1.000 OBD` + tekli banknotlar. **`5` ve `1 OBD`** bankadan çekilemez (50 müşteride 1 nadir talep olayı).

```text
Gün Sonu Net Değişim = (Taban Maaş + Doğru İşlem Primleri + Özel Olay Ödülleri)
                       - (Sabit Yaşam Giderleri × Enflasyon Çarpanı)
                       - (Absürt Kesintiler + İhtar Cezaları + Varsa Cam Tamir Bedeli)
```

- **Enflasyon Çarpanı (Sonsuz Mod Ölçeklemesi):**
  - Örnek eğri: Gün 1–3 (`1.0x`), Gün 4–6 (`1.25x`), Gün 7–9 (`1.55x`), sonrası her 3 günde `+0.25x` (daha yüksek primlerle dengelenir ama hata payı daralır).
- **Gider ve Absürt Kesinti Havuzu:**
  - *Zorunlu:* Kira, Elektrik/Isınma, Ulaşım Kartı.
  - *Absürt / Satirik:* *"Ofis Oksijen Kullanım Payı"*, *"Zorunlu Müdür Doğum Günü Fonu"*, *"Sıra Fişi İsraf Cezası"*, *"Çay Ocağı Amortisman Payı"*, *"Gişe Camı Tamir Bedeli"* (yalnızca cam çatlakken!).

### 8.2 Masa Yükseltme Mağazası (7 Somut Ekipman)

| Yükseltme | Etki | Kime / Neye Karşı Hayat Kurtarır? |
| :--- | :--- | :--- |
| **1. Otomatik Sicil Aktarıcı** | Müşterinin Kimlik No'sunu terminale tek tıkla doldurur. | Hızlı mesai akışı ve yazım hatasını önler. |
| **2. Güçlü UV Masa Lambası** | Sahte banknot/tahrifatlı çekleri masaya gelir gelmez hafifçe mor parlatır. | Nakit ve çek yoğun günler. |
| **3. Üçlü Espresso Termosu** | Mesai saatinin akış hızını **%20** yavaşlatır. | Tüm karmaşık genelge ve kriz günleri. |
| **4. Ağır Evrak Tutucu Klips** | Belgeleri masaya sabitler; terlik darbesinde saçılma mesafesini **%75** azaltır. | **YGC (Swaggybark) terlik darbesine doğrudan karşı!** |
| **5. Zırhlı Gişe Camı** | Gişe camını tek darbede çatlamaktan korur ve tamir masrafını düşürür. | **Jaharia (Jahrein) cam yumruğuna doğrudan karşı!** |
| **6. Hızlı Banknot Sayıcı** | Yatırma ve fatura para üstü kontrol süresini yarıya indirir. | Gün 7+ yoğun gişe trafiği. |
| **7. Çift Mühür Kolu** | Damgalama animasyonunu hızlandırır ve her 10 doğru işlemde küçük *"Seri Memur Primi"* verir. | Yüksek tempo, yüksek prim kasma. |
| **8. Pro Para Sayma Makinesi** | Arka kasadaki sayım hızını 2x yapar, sıkışmayı bitirir ve sahte banknot çıkınca **`BEEP! SAHTE!`** diye durup ayırır. | Yüklü `200 OBD` yatırma/çekme işlemleri ve arka kasa gerilimi. |

---

## 9. Ses Tasarımı ve Oyun Hissi (Audio & Juice)

Harici dosya gerektirmeden **Web Audio API** ile (veya ileride retro chiptune/foley paketleriyle) üretilebilecek çekirdek efektler:

- **Tok Damga Sesi:** Kısa alt-frekans darbesi + küçük ekran sarsıntısı + mürekkep izi animasyonu.
- **Kağıt Sürükleme Hışırtısı:** Filtrelenmiş kısa beyaz gürültü.
- **Terminal Tuş & Bip Sesleri:** Klasik CRT mekanik tuş + onay/hata bip tonları.
- **Sıra Çağrı Zili:** Metalik *"DİNG!"* sesi.
- **Faks İhtar Sesi:** Eski nokta vuruşlu yazıcı / faks cızırtısı (hatanın gerilimini verir).
- **Gişe Camı Çatlama SFX (Jaharia):** Keskin cam darbesi + kısa çınlama + 0.25 sn ekran sarsıntısı + çatlak overlay çizimi.
- **Terlik *ŞAP!* SFX (YGC):** Çok belirgin, komik ve tokat gibi bir kauçuk/terlik şaplağı + belgelerin havalanıp masaya çarpma sesleri.
- **Güvenlik Alarmı:** Kısa sirenimsi iki tonlu uyarı.
- **Gün Sonu Kasa Sesi:** Mekanik yazar kasa *"Ça-çing!"* efekti.
- **Ses Kontrolü:** Üst barda her an erişilebilir **Ses Aç/Kapa** düğmesi.

---

## 10. Teknik Mimari ve Geliştirme Yol Haritası

### 10.1 Önerilen Modüler Mimari (Veri-Odaklı Yapı)
Harici kütüphane/bundler bağımlılığı olmadan (veya seçilecek motora kolayca taşınabilir şekilde) sorumluluklar ayrıştırılır:

| Dosya / Modül | Sorumluluk |
| :--- | :--- |
| `index.html` | Uygulama iskeleti, bölünmüş ekran kapları ve script sırası. |
| `css/style.css` | Mor Obruk renk paleti, `image-rendering: pixelated`, CRT ekran ve masa düzeni. |
| `js/art.js` | Prosedürel pixel-art müşteri portreleri (özel *Jahrein* / *Swaggybark* sprite varyantları dahil), cam çatlak katmanı, UV filigranları, banknotlar ve imza SVG'leri. |
| `js/audio.js` | Web Audio API prosedürel retro SFX motoru (damga, faks, terlik *şap*, cam çatlama, alarm, zil). |
| `js/data/rules.js` | Sabit kurallar, 7 bankacılık işleminin şemaları, günlük genelge havuzu ve çakışma kuralları. |
| `js/data/factions.js` | `Jaharia`, `YGC` ve `Mor Obruk Yönetimi` olayları, diyaloglar ve 3 seviyeli perk tanımları. |
| `js/data/economy.js` | Taban maaş, enflasyon eğrisi, absürt gider havuzu ve 7 masa yükseltmesi verisi. |
| `js/engine.js` | Gerçek zamanlı mesai saati (`5–7 dk`, `ObrukOS` açıkken duraklar), belge sürükleme/fiziksel dağılma (terlik), cam çatlağı durumu, karar doğrulama, ihtar ve kayıt sistemi. |
| `js/windowManager.js` | `ObrukOS` çok pencereli masaüstü yöneticisi (sürükleme, `z-index`, maks. 4 görünür pencere, yan yana yaslama). |
| `js/obrukOS.js` | Tam ekran `ObrukOS` 10 uygulama, `Taranmış Evraklar`, `⚑` kanıt eşleştirme, DTI/ROI/Karşı Teklif/Upsell motoru ve kod üreteci (`OBRUK_OS_SPEC.md`). |
| `js/dialogueEngine.js` | Dallanan diyalog motoru, müşteri sabır/ruh hali makinesi (`CALM/IMPATIENT/TENSE/EXPLODE`), `obrukOSFlags` köprüsü. |
| `js/data/dialogues.js` | 8 düşük gelirli ROI senaryosu, 5 özel karakterin dallanan JSON diyalogları ve prosedürel karşı teklif/upsell kalıpları (`DIALOGUE_DESIGN.md`). |
| `js/vaultRoom.js` | Arka Kasa & Para Sayma Odası (`S` tuşu), `200/100/50/20/10 OBD` 100'lük desteler, para sayma makinesi (sıkışma/Pro sahte tespiti) ve arka kasa karakter tepkileri (Burhi goblin, Alper Çağlar, Jahrein, Swaggybark). |
| `js/main.js` | UI olay bağlamaları, ekran geçişleri ve oyun döngüsü başlatıcısı. |
| `OBRUK_OS_SPEC.md` / `DIALOGUE_DESIGN.md` / `VAULT_AND_HUD_SPEC.md` | Alt ajanlar ve iterasyonlarla oluşturulan detaylı teknik ve anlatı şartnameleri. |
| `assets/references/` | Onaylanan karakter referansları: `jahrein.jpg`, `burhi.jpg`, `swaggybark_normal.jpg`, `swaggybark_fakir.jpg`, `alper_caglar.jpg`, `burak_tut.jpg`, `erlik.jpg` (kimlik için `FRONT`, gişe için `3/4` kırpılarak `assets/portraits/` altına alınır; `erlik.jpg`'deki sağ üst `<` kırpılır). |
| `assets/currency/` | Onaylanan **Obruk Doları (`OBD`)** banknot ve 100'lük deste görselleri: `notes_sheet.jpg` (`10, 20, 50, 100, 200 OBD` tekli sayfa) ve `bundle_10.jpg` .. `bundle_200.jpg` (koyu arka plan kırpılıp şeffaf PNG'ye dönüştürülür). |
| `assets/cast/` | Rastgele yüz üreteci yerine kullanılan **el yapımı 3-açılı müşteri portreleri** (`cast_01_bay_samsa.jpg` .. `cast_20_kravatli_iskelet.jpg`, yeni partiler eklendikçe `CAST_CATALOG`'a tek satırla dahil olur). |
| `OBRUK_OS_V2_APPS.md` / `OBRUK_OS_V3_ENDGAME_SPEC.md` / `CUSTOMER_DIALOGUES_1000.md` | Toplam **20 `ObrukOS` uygulaması**, MegaMod ilhamlı endgame/para harcama ekonomisi, 7 adımlı tutorial, 15 gazete manşeti ve 7 özel karakter hariç **1.050 genel + 120 imza = 1.170 benzersiz Türkçe diyalog**. |

### 10.2 Aşamalı Geliştirme Planı (Claude İçin Fazlar)

> **Faz Bazlı İlerleme:** Her faz tek başına oynanabilir ve test edilebilir tutulmalıdır; böylece denge ve mizah erken aşamada cilalanabilir.

1. **Faz 1 — Çekirdek MVP (Çalışan Prototip / 3 Gün):**
   - Bölünmüş ekran, sürüklenebilir kimlik/fiş/banknot, UV ışık, CRT terminal, 1–3. gün akışı (Nakit + Kredi + ilk genelge + basit soygun/rüşvet), temel gün sonu bilançosu ve ilk 3 yükseltme.
2. **Faz 2 — Kimlik & İmza Mekanikler (Mor Obruk + Fraksiyonlar):**
   - Kurumsal **Mor Obruk Bankası** teması ve renk paletine geçiş.
   - **Jaharia (Ahmet Sonuç)** cam çatlatma olayı + çatlak overlay + Cam Tamir Kesintisi.
   - **YGC (Alpcan Alpar)** terlik *ŞAP!* olayı + evrak fiziksel dağılma animasyonu + Ağır Evrak Tutucu Klips & Zırhlı Cam yükseltmeleri.
   - 3 seviyeli Fraksiyon Perk sisteminin devreye alınması.
2.5. **Faz 2.5 — Yeni Gişe HUD, Tam Ekran `ObrukOS` & Karşılıklı Diyalog Revizyonu:**
   - Sol alt yeşil terminalin kaldırılıp **Fiziksel `ObrukPC` + gruplanmış alt araç çubuğu (Action Dock)** tasarımına geçilmesi.
   - Mesai süresinin **5–7 dakika (baz 360 sn)** yapılması ve **`ObrukOS` açıkken zaman ile sabrın tamamen durması**.
   - `OBRUK_OS_SPEC.md` uyarınca tam ekran çok pencereli `ObrukOS` (`Taranmış Evraklar`, `Müşteri Profili`, `Hesap Ekstresi`, `ObrukMail`, `Kasa`, `Kredi & Risk Motoru`, `Piyasa/Kur`, `Kara Liste`, `Fraksiyon`, `ObrukNot`) ve `⚑` kanıt eşleştirmenin kurulması.
   - `DIALOGUE_DESIGN.md` uyarınca karşılıklı sorgulama, 8 ROI yatırım senaryosu, karşı teklif / upsell ve 5 karakterin dallanan diyaloglarının entegre edilmesi.
2.8. **Faz 2.8 — Hibrit Diegetik HUD, Sıra Sistemi, `200 OBD` Hiperenflasyon, Arka Kasa Odası & Burak Tut:**
   - Alt renkli buton şeridi ve boş `"GİŞE BOŞ"` kutusunun kaldırılması; büyütülmüş gişe penceresi, sağ açılır damga çekmecesi, LED sıra panosu ve soldan yürüyerek giriş animasyonu.
   - `200 OBD` max kupür, 100'lük sabit desteler, `%2` nadir `5/1 OBD` olayı ve **`S`** tuşuyla **Arka Kasa & Para Sayma Odası** (`js/vaultRoom.js`) + **Pro Para Sayma Makinesi** yükseltmesi.
   - Arka kasa gerilim tepkileri (**Burhi Goblin Modu**, **Alper Çağlar** bağırma, **Jahrein** sıra öfkesi & cam vurma, **Swaggybark** sabırsızlık) ve yeni karakter **Burak Tut (`"Burak Sakin Ol"`)**.
3. **Faz 3 — `ObrukOS v2.0` (16 Uygulama), El Yapımı Müşteri Havuzu & 1.050+ Diyalog (`+0.10` GitHub Push Sürümü):**
   - `OBRUK_OS_V2_APPS.md` uyarınca **`ObrukBorsa & Yatırım Yönetimi`** (`invest_desk` + ertesi gün kâr/şube basma geri dönüşü), **`ObrukHaber`**, **`Sigorta Stüdyosu`**, **`Vergi & Fatura Portalı`**, **`Kiralık Kasa & Envanter`** ve **`Kariyer & Rozetler`** eklenmesi.
   - Rastgele yüzlerin kaldırılıp `assets/cast/` içindeki 20 el yapımı müşteri portresinin (`CAST_CATALOG` + `shuffle-bag`) ve `CUSTOMER_DIALOGUES_1000.md` (**1.050 genel + 120 imza replik**) bankasının entegre edilmesi.
4. **Faz 4 — `v0.40` (Tutorial + Save/Continue + Mor Obruk Gazetesi + Money Sinks/Emlak/Kişisel Portföy):**
   - `OBRUK_OS_V3_ENDGAME_SPEC.md` §1.1, §2, §3, §4: 7 adımlı interaktif 1. Gün Tutorial, çoklu slotlu kayıt, 15 dinamik manşetli *Mor Obruk Gazetesi*, `life_market` (*Bodrum Kira → Bahçeli Müstakil Ev [Burak Tut kıskançlığı!] → Özel Obruk Adası* + ofis lüksleri), `Cover = 0.95` enflasyon sıkıştırması ve Kişisel Borsa/Stop-Loss/Temettü.
5. **Faz 5 — `v0.50` (Şube Ağacı, Kontratlar, Yönetim Kurulu + Boss Günleri + Memur Sınıfları + 12:30 Çay Molası):**
   - `OBRUK_OS_V3_ENDGAME_SPEC.md` §1.2–1.4, §5: `branch_tree` (5 dal + 3 Hedef + kalıcı Legacy), `bank_contracts`, `boardroom_app` (`%10→%100` Şube #404 ortaklığı, 4 personel, skandallar), *Stajyer/Eski Kurt/Torpilli*, Gün 5/10/15 Boss Günleri ve `12:30` Çay Molası.
6. **Faz 6 — `v0.60` (Ses Kimliği & Lo-Fi Bürokrasi Ambiyansı):**
   - `OBRUK_OS_V3_ENDGAME_SPEC.md` §6: 9 profilli karakter konuşma mırıltıları (`playVoiceBlip`), kısık lo-fi klima/klavye/zil ambiyansı, arka kasa akustik boğulması ve yeni mikro SFX'ler.
3. **Faz 3 — Tam Sonsuz Roguelike (7 İşlem + Krizler):**
   - Döviz (Gün 3), Çek/Senet (Gün 5), Fatura/Vergi (Gün 7), Kiralık Kasa (Gün 9) ve Borç Yapılandırma (Gün 11+) işlemlerinin eklenmesi.
   - Hesap makinesi aracı, enflasyon çarpanı, elektrik kesintisi / sistem çökmesi / ani müfettiş baskını olayları, tekrarlayan müdavimler ve `localStorage` ile en yüksek gün/skor kaydı.
4. **Faz 4 — Opsiyonel Gelecek Genişleme (İleriki Karar):**
   - Sonsuz modun dengesi oturduktan sonra isteğe bağlı olarak **14–30 günlük sabit Hikaye / Kampanya Modu** ve `Jaharia` / `YGC` / `Yönetim` çoklu sonları eklenebilir.
