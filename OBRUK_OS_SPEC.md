# ObrukOS — Teknik & UX Tasarım Şartnamesi (v1.0)

> **Hedef Oyun:** Mor Obruk Bankası (Merkez Şube #404) — `GDD.md` v2.0 ile %100 Uyumlu  
> **Tasarım Referansı:** *Software Inc.* (MegaMod çok pencereli masaüstü ergonomisi & gruplanmış alt araç çubuğu) × *Papers, Please* (çapraz kontrol & fiziksel belge gerilimi) × *Hypnospace Outlaw* (kurumsal retro-modern OS kişiliği)  
> **Amaç:** Gişedeki yüzeysel *"2 yazıya bak, damga bas"* hissini tamamen kaldırıp; mesai saatini duraklatarak gerçek bankacı araştırması, hesap ekstresi dedektifliği, kredi risk/ROI analizi, **Karşı Teklif (Counter-Offer)**, **Upsell** ve **İşlem/Teklif Kodu Üretme** döngüsü kurmak.

---

## 0. Çekirdek Tasarım İlkeleri & GDD Entegrasyon Özeti

1. **Zaman Duraklatma Kuralı (Anti-Rush Derinlik):**
   - Mesai günü `09:00 – 17:00` arası **5–7 dakika** gerçek zaman (`300–420 sn`, baz: `360 sn`; *Üçlü Espresso Termosu* yükseltmesiyle `%20` yavaşlar → `432 sn`) sürer.
   - Oyuncu `[OBRUK-OS]` butonuna veya `TAB` tuşuna bastığında **tam ekran ObrukOS** açılır ve **`gameClock.pausedByOS = true`** olur. Mesai saati, müşteri sabır barı ve Swaggybark terlik zamanlayıcısı tamamen donar.
   - *İstisna (Bilinçli Gerilim):* Gişede **Silahlı/Amatör Soygun Tehdit Notu** varken `TAB` engellenir (*"Kriz anında bilgisayar kullanılamaz — GÜVENLİK butonuna bas!"*).
2. **Fiziksel Masa ↔ ObrukOS Simbiyozu:**
   - ObrukOS, gişe masasının yerini almaz; onu derinleştirir.
   - **Fiziksel Masada Kalanlar:** UV ışıkla banknot/çek sahtecilik kontrolü, gişe penceresinden kravat/gözlük/şapka/gülümseme/papağan gözlemi, müşteriyle karşılıklı diyalog, rüşvet zarfı red/kabul, terlik darbesi sonrası evrak toplama, fiziksel `[ONAYLA]` / `[REDDET]` damgası ve `[GÜVENLİK]` alarmı.
   - **ObrukOS'ta Yapılanlar:** Sicil/imza çapraz kontrolü, hesap ekstresi kara para & bloke incelemesi, Kredi DTI/ROI analizi, Karşı Teklif & Upsell üretimi, döviz kur hesaplama & onay kodu üretimi, MASAK/çek/icra sorgusu, gelen kutusu kriz/fraksiyon mesajları ve perk aktivasyonu.
3. **Kriz Olaylarıyla Uyum (`GDD.md` §7):**
   - **Sistem Çökmesi (`HATA 503`):** ObrukOS açılabilir ancak ağ bağlantılı uygulamalar (`Müşteri Profili`, `Hesap Ekstresi`, `Piyasa & Kur`, `Kara Liste`) amber renkli **`HATA 503 — MERKEZ SUNUCU YANIT VERMİYOR`** kilidi alır. Yerel uygulamalar (`Taranmış Evraklar`, `Kasa & Muhasebe`, `ObrukNot`, `Gelen Kutusu [Çevrimdışı Önbellek]`) çalışmaya devam eder; oyuncu 1–2 müşteri boyunca gişedeki hesap makinesi ve kağıt kurallarla idare eder.
   - **Elektrik Kesintisi:** ObrukOS **"UPS YEDEK GÜÇ MODU (%18)"** uyarısıyla düşük kontrastlı/titreyen CRT tarama çizgili karanlık modda çalışır (işlevsel ama atmosferik baskı yüksek; fiziksel masa ise sadece UV/fener konisiyle aydınlanır).
   - **Ani Kur Patlaması (`~12:30`):** Masaüstünde acil sesli toast + `ObrukMail` ve `Piyasa & Kur` üzerinde kırmızı yanıp sönen rozet çıkar; eski kurla üretilmiş kullanılmamış `OBR-DVZ-*` kodları otomatik **`GEÇERSİZ (KUR GÜNCELLENDİ)`** durumuna düşer!

---

## 1. Masaüstü Kabuğu (Desktop Shell & UX Mimarisi)

### 1.1 Görsel Dil & CSS Tasarım Tokenları

Eski fosfor yeşili CRT terminalin aksine ObrukOS; **yüksek okunabilirlikli koyu antrasit/arduvaz modern-retro kurumsal OS** estetiğine sahiptir. *Mor Obruk* moru yalnızca aktif odak, kurumsal başlık ve kritik aksiyon vurgularında kullanılır.

```css
:root {
  /* Ana OS Yüzeyleri */
  --os-wallpaper: #12151B;        /* İnce piksel grid + soluk Mor Obruk filigranı */
  --os-surface-0: #16191F;        /* Pencere gövdesi arka planı */
  --os-surface-1: #1E232C;        /* Kartlar, iç paneller, aktif olmayan başlık */
  --os-surface-2: #262C38;        /* Tablo başlıkları, input alanları, hover */
  --os-border:    #363E4F;        /* 1px keskin kurumsal çerçeve */
  --os-border-hi: #525E75;        /* Aktif kenar vurgusu */

  /* Mor Obruk Kurumsal Vurgular */
  --os-purple:      #8C5BC2;      /* Aktif pencere başlığı, birincil aksiyon */
  --os-purple-dark: #6D4C93;      /* Hover / gölge / ikincil marka */
  --os-purple-glow: rgba(140, 91, 194, 0.22);

  /* Semantik Durum Renkleri */
  --os-ok:      #2FA84F;          /* Onay, güvenli DTI, temiz kayıt */
  --os-warn:    #FFB000;          /* Orta risk, kur uyarısı, karşı teklif */
  --os-danger:  #E04848;          /* Kara liste, sahtecilik, ihtar, yüksek DTI */
  --os-info:    #3B9EFF;          /* Upsell, kopyalandı, sistem bilgisi */
  --os-uv:      #7C6BFF;          /* UV tarama doğrulama rozeti */

  /* Tipografi */
  --font-ui:   'Silkscreen', 'Pixelify Sans', 'Segoe UI', monospace;
  --font-data: 'JetBrains Mono', 'Consolas', 'Courier New', monospace;
  --os-text-main: #E6EAF2;
  --os-text-dim:  #9AA4B8;
  --os-text-mute: #646F85;
}
```

### 1.2 Tam Ekran ObrukOS Wireframe Yerleşimi

```text
+---------------------------------------------------------------------------------------------------+
| [MASAÜSTÜ İKONLARI (Şeffaf Grid)]      MASAÜSTÜ ÇALIŞMA ALANI                       [SAĞ ÜST WIDGET]|
|  [📄]       [📊]    +---------------------------+  +-------------------------+   +---------------+|
| Evraklar  KrediRisk |📄 Taranmış Evraklar  [_][x]|  |📊 Kredi & Risk  [_][□][x]|   | GÜN 05 | 11:24||
|                     +---------------------------+  +-------------------------+   | [⏸ DURAKLAT] ||
|  [👤]       [📈]    | [Kimlik][Kredi Fişi][Gelir]|  | DTI: 48% [UYARI]        |   | ₺K 4.250      ||
| Profil    KurMonit. | TCKN: 4049918271 [📋][⚑]  |  | Doğr. Gelir: 22.000 ₺K  |   | İHTAR: 1/3    ||
|                     | Beyan: 45.000 ₺K [📋][⚑]  |  | [Onay][Karşı][Upsell]   |   | ✉ 2  ⚖ 2 Gen.||
|  [📑]       [⚖]     | UV: TARANDI (TEMİZ)       |  |  Tutar: [====|---] 65K  |   +---------------+|
| Ekstre    KaraListe +---------------------------+  |  Vade:  [======|-] 36ay |                   |
|                                                    |  [TEKLİF OLUŞTUR →]     |                   |
|  [✉]        [⚑]                                    +-------------------------+                   |
| ObrukMail Fraksiyon                                                                               |
|                               +---------------------------------------------+                     |
|  [💰]       [📝]              |📑 Hesap Ekstresi — Ahmet Yılmaz      [_][x] |                     |
| Kasa      ObrukNot            | 14.05 | HAVALE | "MAAŞ" | +45.000 [⚑]       |                     |
|                               | 15.05 | FAST   | "İADE" | -44.500 [⚑]       |                     |
| (Yeni uygulamalar otomatik    +---------------------------------------------+                     |
|  sonraki sütuna eklenir)                                                                          |
+---------------------------------------------------------------------------------------------------+
| [🟣 OBRUK] | [📄 Evraklar] [📊 Kredi*] [📑 Ekstre] |               [KOD: OBR-CT-402] | [← GİŞEYE DÖN (TAB)] |
+---------------------------------------------------------------------------------------------------+
```

### 1.3 Masaüstü Kabuğu Bileşen Kuralları

1. **Şeffaf Masaüstü Kısayol İkonları (Sabit Sol Bar KALDIRILDI):**
   - Sabit opak sol panel yerine tüm uygulama simgeleri **doğrudan duvar kağıdı üzerinde**, sol üstten başlayıp dikey dolunca sonraki sütuna akan (`grid-auto-flow: column`) gerçek OS masaüstü kısayollarıdır.
   - `z-index` değeri pencerelerin altındadır (`z-index: 2`); açık pencereler ikonların üzerine serbestçe sürüklenebilir. İleride eklenecek yeni uygulamalar tek bir veri satırıyla otomatik yeni kısayol olarak belirir.
   - 3 görsel durum: **Açık** (net ikon + hover çerçevesi), **Yeni Açıldı** (mor `"YENİ"` rozeti), **Kilitli** (`%35` opaklık + kilit ikonu + `"GÜN X"` etiketi).
   - **Dinamik Bildirim Rozetleri:** `ObrukMail` (okunmamış mail), `Hesap Ekstresi` (incelenmemiş yeni müşteri), `Kredi & Risk` (yeni diyalog istihbaratı), `Piyasa & Kur` (ani kur sıçraması).
2. **Sağ Üst Mini Durum Widget'ı (`width: 210px`, masaüstüne sabit, pencerelerin altında `z-index: 5`, hover ile detay açılır):**
   - **Satır 1:** `GÜN 05` · `11:24` · `[⏸ DURAKLATILDI]` (sabit kehribar rozet — zamanın akmadığını oyuncuya psikolojik olarak güvence altına alır).
   - **Satır 2:** Kişisel Bakiye (`₺K 4.250`) · İhtar Göstergesi (`● ○ ○ 1/3`).
   - **Satır 3 (Tıklanabilir Kısayollar):**
     - `✉ 2` → Tıklanınca `ObrukMail`'i öne getirir.
     - `⚖ 2 Genelge` → Hover/tıkla ile o günün aktif absürt genelgelerini (ör. *"Kravatsız kredi yasak"*, *"Min. skor 650"*) hızlı özet kartında gösterir.
     - `⚑ Kanıt: 2` → Mevcut müşteri için işaretlenmiş kanıt sayısını gösterir; tıklanınca `ObrukNot → Kanıtlar` sekmesini açar.
3. **Alt Görev Çubuğu (`Taskbar`, `height: 44px`, en üst katman `z-index: 9000`):**
   - **Sol:** `[🟣 OBRUK]` Başlat menüsü (tüm uygulamaların kategorili listesi, klavye kısayolları rehberi, ses ayarı).
   - **Orta:** Açık/minimize pencere sekmeleri. Aktif pencere mor alt çizgili; minimize pencere soluk gri. Tıklayınca öne getirir veya zaten öndeyse minimize eder.
   - *(Temizleme Notu: İşlevsiz kalan `[⊞ Yan Yana]`, `[❐ Diz]` ve `[▬]` butonları görev çubuğundan kaldırılmıştır; görev çubuğu sade ve odaklanmış kalır.)*
   - **Sağ (Aktif Müşteri & Gişeye Dönüş):**
     - Aktif müşteri için **tıklanabilir Kod Rozeti** (kod varken yeşil/kehribar parlar ve tıklanınca özetini gösterir; yoksa sade `"KOD YOK"` olarak pasif durur).
     - En sağda yüksek kontrastlı **`[← GİŞEYE DÖN (TAB)]`** butonu.

### 1.4 Pencere Yönetimi (Window Manager) Kuralları

| Özellik | Davranış & Teknik Kural |
| :--- | :--- |
| **Sürükleme (Drag)** | Sadece başlık çubuğundan (`titlebar`) sürüklenir. `viewport` dışına çıkma engellenir: `top >= 0`, `top <= vh - taskbarH - 36`, `left >= 0` (ikonların üstüne de serbestçe taşınabilir). |
| **Odaklanma (`z-index`)** | Pencere gövdesine veya başlığına tıklandığında `win.zIndex = ++windowManager.topZ`. Aktif pencere başlığı `#8C5BC2` (Obruk Moru), pasif pencereler `#1E232C`. |
| **Maksimum Görünür Pencere** | Aynı anda ekranda **en fazla 4 görünür pencere** açık kalabilir. 5. uygulama açıldığında, en uzun süredir odaklanılmayan görünür pencere (`Taranmış Evraklar` hariç!) otomatik taskbar'a **minimize** edilir. |
| **Başlık Çubuğu Kontrolleri** | `[Sol/Sağ Yasla ◧]` · `[Küçült _]` · `[Geniş/Normal □]` · `[Kapat ×]`. Başlık çubuğuna çift tıklamak `Geniş/Normal` arası geçiş yapar. |
| **Kısayollar** | `TAB`: ObrukOS Aç/Kapa · `Alt+1..9`: İlgili uygulamayı odakla/aç · `ESC`: Aktif pencereyi kapat (hiç pencere yoksa Gişeye Dön). |

### 1.5 Monitöre Yaklaşma & Eski CRT Açılma/Kapanma Geçiş Efekti

- **Gişe → ObrukOS Açılış Animasyonu (`~400ms`):**
  1. **Aşama 1 (`0–180ms` — Monitöre Yaklaşma):** Gişe ekranı container'ı, fiziksel `ObrukPC` monitörünün gerçek bounding box merkezini (`getBoundingClientRect()`) `transform-origin` alarak `scale(1) → scale(2.6)` ile yakınlaşır; kenarlar kararır (vignette) ve `sfx_crt_power_on` (kısa tüplü monitör açılma uğultusu + tık) çalar.
  2. **Aşama 2 (`180–400ms` — CRT Yatay Çizgiden Açılma):** Eski monitör efektiyle ekran ortada parlak ince beyaz/mor yatay bir çizgi olarak belirir ve **ortadan yukarı-aşağı açılarak** (`scaleY(0.015) → scaleY(1)`) kısa bir parlama + scanline geçişi sonrası tam ekran `ObrukOS`'u ortaya çıkarır.
- **ObrukOS → Gişe Kapanış Animasyonu (`~260ms`):**
  1. **Aşama 1 (`0–130ms` — CRT Çökme):** `ObrukOS` ortadaki parlak yatay çizgiye/noktaya doğru dikey olarak kapanır (`scaleY(1) → scaleY(0.01)`) ve `sfx_crt_power_off` çalar.
  2. **Aşama 2 (`130–260ms` — Uzaklaşma):** Gişe ekranı monitörden geriye (`scale(2.6) → scale(1)`) yumuşakça uzaklaşır ve mesai saati yeniden akmaya başlar.

---

## 2. "Taranmış Evraklar" (`doc_scanner`) Penceresi

### 2.1 Çalışma Mantığı
- Masaya yeni bir müşteri evrak koyduğu anda, gişe tarayıcısı tüm evrakları otomatik dijitalleştirir ve `Taranmış Evraklar` penceresinin içeriğini günceller.
- **Üst Sekmeler (Dinamik):** `[Kimlik Kartı]` · `[İşlem / Kredi Fişi]` · `[Gelir Belgesi]` · `[Çek / Senet]` · `[Fatura / Tebligat]` · `[Kasa Kartı / İcra]`.
- **Fiziksel Masa ile Senkron (UV & Görsel Köprü):**
  - Banknot, çek veya kimlik üzerindeki UV filigranları **ObrukOS'tan görülmez!** Durum bandı:
    - Masada UV uygulanmadıysa: `[⚠ UV TARANMADI — Gişede UV Işıkla Kontrol Et]` (kehribar).
    - UV ile tarandıysa: `[✓ UV DOĞRULANDI: TEMİZ]` (yeşil) veya `[✖ UV TESPİTİ: SAHTE / TAHRİFATLI!]` (kırmızı — tek tıkla `[⚑ Kanıt Ekle]`).
  - Kimlik fotoğrafı (`FRONT` portre) büyütülmüş görünür; gişedeki görünüş özellikleri (kravat, gözlük, şapka, papağan) **yazılmaz** — oyuncu bizzat gişe camından gözlemler.

### 2.2 Tıklanabilir Kopyalama & Akıllı Arama
- Her veri alanı (`TCKN`, `Ad Soyad`, `IBAN/Hesap No`, `Talep Tutarı`, `Beyan Geliri`, `Çek Seri No`, `Abone No`, `İmza Görseli`) etkileşimli satır kartıdır:
  - **Sol Tık:** Değeri `osClipboard`'a kopyalar + `"KOPYALANDI"` mikro bildirimi.
  - **Hızlı Aksiyon İkonu (`🔍`):** İlgili sorgu uygulamasını (`Müşteri Profili` veya `Kara Liste`) açıp arama kutusunu otomatik doldurur.
  - **`Otomatik Sicil Aktarıcı` Yükseltmesi:** Alınmadıysa oyuncu kopyala-yapıştır yapar; alındıysa `Müşteri Profili` ve `Hesap Ekstresi` yeni müşteride otomatik kilitlenir.

### 2.3 Tutarsızlık İşaretleme (Cross-Check Flag & Kanıt Eşleştirme)
1. Her kritik alanın sağında **`[⚑]` (Şüpheli İşaretle)** düğmesi bulunur.
2. İşaretlenen alan kırmızı çerçeve alır ve **`Kanıt Tepsisi`'ne (`evidenceTray`)** eklenir:
   - **Tekil Hata:** Örn. Kimlik `Son Geçerlilik: 12.02.2024` işaretlenirse anında **`KANIT OLUŞTU: Süresi Geçmiş Kimlik`** rozeti parlar.
   - **Çift Kaynaklı Çapraz Eşleştirme:** `Taranmış Evraklar → Gelir Belgesi` (`Beyan Geliri: 45.000 ₺K`) ve `Hesap Ekstresi` (`Gerçek Maaş: 18.500 ₺K`) aynı `contradictionGroupId` ile işaretlenince **`✓ KANIT EŞLEŞTİ: Şişirilmiş / Sahte Gelir Beyanı`** banner'ı çıkar.
3. Eşleşen kanıtlar; `Kredi & Risk Motoru`'nda doğrulanmış geliri günceller, resmi red gerekçesini `"KANITLI"` yapar, gişe diyaloğunda **`[Yalanını Yüzüne Vur]`** seçeneğini açar ve `Kara Liste`'de sessiz güvenlik ihbarını güçlendirir.

---

## 3. Kademeli Açılan Tüm ObrukOS Uygulamaları (10 Uygulama)

| Açılış Günü | Uygulama ID | Uygulama Adı | Rolü |
| :---: | :--- | :--- | :--- |
| **Gün 1** | `doc_scanner` | **Taranmış Evraklar** | Masadaki belgelerin dijital kopyası & `⚑` çapraz kontrol. |
| **Gün 1** | `customer_crm` | **Müşteri Profili & Sicil** | Kimlik, imza üst üste bindirme, Mor-App durumu, bakiye/bloke özeti. |
| **Gün 1** | `ledger_audit` | **Hesap Ekstresi** | Son 6–12 hareket, bloke bakiye, kara para & sahte maaş tespiti. |
| **Gün 1** | `obruk_mail` | **ObrukMail (Gelen Kutusu)** | Müdür genelgeleri, kriz uyarıları, Jaharia & YGC gizli mesajları. |
| **Gün 1** | `vault_accounting` | **Kasa & Muhasebe** | Günlük primler, canlı gün sonu bilanço simülasyonu, ihtar geçmişi. |
| **Gün 1** | `obruk_notes` | **ObrukNot** | Serbest yapışkan notlar + aktif müşterinin `⚑` Kanıt Panosu. |
| **Gün 2** | `credit_engine` | **Kredi & Risk Motoru** | DTI, ROI, Karşı Teklif, Upsell & Resmi Red Gerekçesi. |
| **Gün 2** | `faction_net` | **Fraksiyon & İtibar Ağı** | Jaharia/YGC/Yönetim puanları & 3 seviyeli perk aktivasyonu. |
| **Gün 3** | `fx_market` | **Piyasa & Kur Monitörü** | Canlı grafik, döviz hesaplayıcı & `OBR-DVZ-*` onay kodu. |
| **Gün 4–5** | `compliance_db` | **Kara Liste & Hukuk/İhbar** | MASAK-404 taraması, çek/senet (Gün 5), icra/kefil (Gün 11+), sessiz ihbar. |

### 3.2 Uygulama İçerik Özeti
1. **`Müşteri Profili & Sicil` (`customer_crm`):** Normalde `0.7 sn` sorgu (`VIP Terminal` ile anlık). Sekmeler:
   - `[Kimlik & Kayıt]`: Kayıtlı imza SVG karşılaştırması — **`"Üst Üste Bindir"`** butonu tıklandığında `Müşteri Profili` içinde etkileşimli bir karşılaştırma katmanı açılır: veritabanındaki kayıtlı imza (yeşil/mavi) ile taranmış evraktaki imza (kırmızı/mor) **%50 opaklıkla üst üste** gösterilir; `[Üst Üste / Yan Yana]` geçiş düğmesi ve `[⚑ Sahte İmza Kanıtı Ekle]` butonu yer alır (aktif müşteri/evrak yoksa net boş durum uyarısı: *"Karşılaştırılacak taranmış evrak yok."*). Ayrıca `Mor-App Durumu` (Jahrein'de kıpkırmızı `ASLA KULLANMAZ`!) gösterilir.
   - `[Hesap & Teminat Özeti]`: `Toplam`, `Bloke`, `Kullanılabilir Bakiye`, `Mevcut Aylık Borç`.
   - `[Şube Ziyaret Notları]`: Eski memur notları & gizli ROI/karakter ipuçları.
2. **`Hesap Ekstresi` (`ledger_audit`):** 30 günlük giriş/çıkış/net nakit akışı grafiği, filtre barı ve 6–12 satır hareket tablosu. **5 Gizli Kalıp:** `FRAUD_SMURFING` (9.900 ₺K paravan girişler), `FRAUD_FAKE_SALARY` (+45K maaş → ertesi gün -44K iade), `TRAP_BLOCKED_FUNDS` (icra bloke şerhi), `RISK_GAMBLING_CRYPTO` (gece ObrukBet/100xCoin çıkışları → `Davranış Riski +35%`), `TRAP_BOUNCED_HISTORY` (karşılıksız çek / kasa kira borcu).
3. **`ObrukMail` (`obruk_mail`):** `Gelen Kutusu`, `Genelgeler (Resmi)`, `Şifreli Kanal` (Jaharia/YGC/Muhbir aksiyon butonlu teklifleri: Kabul / Red / Müdüre İhbar), `Gönderilen`.
4. **`Kasa & Muhasebe` (`vault_accounting`):** `[Günlük Performans & Prim]`, `[Gün Sonu Bilanço Simülatörü]` (enflasyon, absürt kesinti, cam tamir bedeli ve iflas uyarısı dahil), `[İhtar & Denetim Sicili]` (0–100% Müfettiş Denetim Riski barı).
5. **`Kredi & Risk Motoru` (`credit_engine` — Gün 2):**
   - **Panel A (Finansal & DTI):** Beyan vs. doğrulanmış gelir, mevcut borç, yeni taksit, DTI yüzdesi, kredi skoru kırılımı (dinamik eşik çizgisi).
   - **Panel B (ROI & Diyalog İstihbaratı):** Gişede sorulan amaç, teminat ve şüpheli hareket cevapları anlık buraya düşer ve `PD%` ile `EV` (Banka Beklenen Kârı) yeniden hesaplanır.
   - **Panel C (4 Karar Aracı):** `(1) Standart Onay (OBR-KRD-XXXX)` · `(2) Karşı Teklif Stüdyosu (OBR-CT-XXXX)` (tutar/vade kaydırıcısı + kefil/rehin) · `(3) Upsell Stüdyosu (OBR-UP-XXXX)` (limit artırımı + sigorta/kart/erteleme çapraz satış kutuları) · `(4) Resmi Red Gerekçesi (OBR-RED-XXXX)` (8 zorunlu gerekçeden doğru seçim!).
6. **`Piyasa & Kur Monitörü` (`fx_market` — Gün 3):** `OBD`, `EUK`, `MAG` canlı piksel çizgi grafiği, `14:00` sonrası genelge kilidi, `VIP Terminal` ile 30 sn ön istihbarat, döviz fiş fark doğrulayıcı ve `OBR-DVZ-XXXX` kod üretici.
7. **`Kara Liste & Hukuk/İhbar` (`compliance_db` — Gün 4–5):** `[MASAK-404 & Kara Liste]`, `[Çek / Senet & İcra Dosyaları]`, `[Sessiz Güvenlik & Müfettiş İhbarı]` (`Kanıt Tepsisi` ile açılınca gişede `[GÜVENLİK]` +%50 bonus verir!).
8. **`Fraksiyon & İtibar Ağı` (`faction_net` — Gün 2+):** `GDD.md` §6.5'teki 3 fraksiyonun 3 seviyeli aktif/pasif perk kartları, bekleme sayaçları (`CD`) ve itibar hareket günlüğü.
9. **`ObrukNot` (`obruk_notes` — Gün 1):** `[⚑ Aktif Müşteri Kanıtları]` + `localStorage` kayıtlı `[📝 Kişisel Notlar]`.

---

## 4. Çift Aşamalı İşlem Akışı (Simple vs. Complex Operations)

- **Basit İşlemler (`Nakit Yatırma/Çekme`, `Basit Fatura`):** Gişede UV + görsel kontrol → `TAB` ile ObrukOS'ta hızlı profil/ekstre doğrulama (kod üretmek zorunlu değil) → Gişeye dönüp `[ONAYLA]` / `[REDDET]` damgası.
- **Kompleks İşlemler (`Kredi`, `Döviz`, `Çek/Senet`, `Kiralık Kasa`, `Borç Yapılandırma`):** **ObrukOS'tan karar/teklif kodu üretilmesi ZORUNLUDUR.** Kod üretilmeden damga basılırsa uyarı çıkar; zorla basılırsa *"Kodu Eksik Prosedürsüz İşlem"* ihtarı verilir.

```mermaid
flowchart TD
    A["Müşteri Gişeye Gelir (Kompleks İşlem)"] --> B["Gişe: UV Işık Kontrolü + Ön Diyalog Soruları"]
    B -->|"Cevaplar İstihbarat Olarak İşlenir"| C["TAB → ObrukOS Açılır (Mesai DURUR ⏸)"]
    C --> D["Çapraz Kontrol: Evraklar ↔ Profil ↔ Ekstre ↔ Kara Liste"]
    D --> E{"Tutarsızlık / Risk Tespiti?"}
    E -->|"Dolandırıcılık / Kural İhlali"| F["⚑ Kanıt Eşleştir → Resmi Red Gerekçesi → OBR-RED Kodu"]
    E -->|"Ağır Suç (Kara Para / Çalıntı Çek)"| G["Sessiz Güvenlik İhbarı Oluştur"]
    E -->|"Riskli ama Ödeyebilir (DTI > %40)"| H["Karşı Teklif Stüdyosu → OBR-CT Paketi"]
    E -->|"Çok Güvenli / Altın Müşteri"| I["Upsell Stüdyosu → OBR-UP Paketi"]
    E -->|"Standart Uygun"| J["Standart Onay → OBR-KRD / DVZ / CEK Kodu"]
    F --> K["TAB → Gişeye Dön (Mesai AKAR ▶)"]
    G --> K
    H --> K
    I --> K
    J --> K
    K --> L{"Üretilen Paket Tipi?"}
    L -->|"Standart Onay / Resmi Red"| M["Masada [ONAYLA] veya [REDDET] Damgası"]
    L -->|"Sessiz İhbar"| N["[GÜVENLİK] Alarmı (+%50 Kanıtlı Ödül)"]
    L -->|"Karşı Teklif / Upsell"| O["Gişe Diyaloğu: [TEKLİFİ MÜŞTERİYE SUN]"]
    O --> P{"Müşteri Kabul Etti mi?"}
    P -->|"EVET"| Q["Fiş Yeni Rakamla Güncellenir → [ONAYLA] (+Yüksek Prim)"]
    P -->|"HAYIR / PAZARLIK"| R["TAB ile Revize Teklif Hazırla veya [REDDET] Damgala"]
```

### Kod Formatları
`OBR-KRD-XXXX` (Kredi Onay) · `OBR-CT-XXXX` (Karşı Teklif) · `OBR-UP-XXXX` (Upsell) · `OBR-DVZ-XXXX` (Döviz) · `OBR-CEK-XXXX` (Çek/Senet) · `OBR-KAS-XXXX` (Kiralık Kasa / Yapılandırma) · `OBR-RED-XXXX` (Resmi Gerekçeli Red).

---

## 5. Gişe Ekranı ↔ ObrukOS Yeni HUD & Araç Çubuğu Tasarımı

```text
+---------------------------------------------------------------------------------------------------+
| [GÜN 05] [11:24 ▶] [BAKİYE: ₺K 4.250] [İHTAR: ●○○ 1/3] [JAH:45 YGC:30 YÖN:60] [⚖ 2 GENELGE] [🔊] |
+---------------------------------+-----------------------------------------------------------------+
| SOL ÜST: GİŞE PENCERESİ         | SAĞ GENİŞ ALAN: ÇALIŞMA MASASI (Ahşap Masa)                     |
| +-----------------------------+ |                                                                 |
| |   [3/4 Pixel Art Portre]    | |     +-------------------+       +------------------------+      |
| |   (Cam Çatlak Overlay'i)    | |     | KİMLİK KARTI      |       | KREDİ BAŞVURU FİŞİ     |      |
| +-----------------------------+ |     | [FRONT]  Alper Ç. |       | Talep: 250.000 ₺K      |      |
| 💬 "Kredi çıkmazsa yeni film    |     | TCKN: 404...      |       | Vade:  24 Ay           |      |
|     2 yıl ertelenir memur bey!" |     +-------------------+       +------------------------+      |
| [💬 Amaç Sor] [💬 Teminat Sor]  |             +----------------------+                            |
| [📦 TEKLİFİ SUN: 220K/36ay ★]   |             | GELİR BELGESİ        |  (UV Işık imleci aktifken  |
| [🔔 SIRADAKİ]                   |             | Beyan: 65.000 ₺K     |   mor tarama konisi)       |
+---------------------------------+             +----------------------+                            |
| SOL ALT: FİZİKSEL BANKA PC'Sİ   |                                                                 |
|  [🟣 ObrukOS v4.04]             |                                                                 |
|  ✉ 2 Yeni Mail  📊 Kredi        |                                                                 |
|  ✓ KOD: OBR-CT-402 HAZIR        |                                                                 |
|  [TIKLA VEYA TAB]               |                                                                 |
+---------------------------------+-----------------------------------------------------------------+
| [💻 OBRUK-OS (TAB)] [📖 GENELGE (G)] | [🔦 UV (U)] [🧮 HESAP (C)] [🗂 TOPLA (R)] | [📦 OBR-CT-402] | [✅ ONAYLA] [❌ REDDET] [🚨 GÜVENLİK] |
+---------------------------------------------------------------------------------------------------+
```

---

## 6. Matematiksel Formüller & Denge Sistemi

### 6.1 Aylık Taksit (Anüite)
`AylıkTaksit(P, r, n) = Math.round(P * (r * (1 + r) ** n) / ((1 + r) ** n - 1))`  
*(Baz aylık faiz `r = 0.032 * enflasyonÇarpanı`; `6 <= n <= 48`.)*

### 6.2 Doğrulanmış DTI (Borç / Gelir Oranı)
`DTI = (mevcutAylikBorc + AylıkTaksit(P, r, n)) / Math.max(1, dogrulanmisNetGelir)`
- `<= 0.35`: Yeşil (Upsell Adayı) · `0.35–0.42`: Kabul · `0.42–0.55`: Karşı Teklif Önerilir · `> 0.55`: Yüksek Batık.

### 6.3 Maksimum Güvenli Kredi Limiti (`P_safe`)
`M_max = Math.max(0, 0.40 * dogrulanmisNetGelir - mevcutAylikBorc)`  
`P_safe(n) = Math.floor(M_max * (((1 + r) ** n - 1) / (r * (1 + r) ** n)) * C_skor)`  
*(`C_skor`: eşik altı `0`, eşik+0..99 `0.85`, eşik+100..199 `1.00`, eşik+200+ `1.15`.)*

### 6.4 Temerrüt Olasılığı (`PD`) & Banka Beklenen Kârı (`EV`)
`PD = clamp(basePD(skor) + dtiPenalty(DTI) + roiRisk - (teminatOranı * 0.22) + ledgerPenalty, 0.02, 0.98)`  
`EV = (1 - PD) * (n * Taksit - P) - PD * P * (1 - teminatOranı * 0.6)`

### 6.5 Karşı Teklif Kabul Olasılığı & Primi
`R_tutar = P_off / P_req`, `B_taksit = clamp(((Taksit_req - Taksit_off) / Taksit_req) * 0.25, -0.15, 0.20)`  
`P_accept_counter = clamp(0.25 + 0.55 * R_tutar + B_taksit + flexibility - extraCollateralPenalty, 0.05, 0.95)`  
**Prim:** `Math.round(bazKrediPrimi * 1.35 + P_off * 0.0012)`.

### 6.6 Upsell Kabul Olasılığı & Ekstra Prim Formülü
`U = P_up / P_req` (`> 1.0`) olmak üzere:  
`P_accept_upsell = clamp(0.88 - (U - 1.0) * 0.85 - sum(paketDirenci) + trustBonus - Math.max(0, (DTI_up - 0.35) * 2.0), 0.05, 0.92)`  
**Başarılı Upsell Primi:**
```javascript
upsellPrim = bazKrediPrimi
  + Math.round((P_up - P_req) * 0.0035)
  + selectedPackages.reduce((acc, pkg) => acc + pkg.commission, 0);
// + faction.management += 8..15
// + bankProfit += Math.round((P_up - P_req) * 0.14)
```
**Agresif Upsell Ters Tepme Kuralı:** `upsellEligibility === 'LOW' | 'HOSTILE'` olan müşteriye veya `patience < 40` iken upsell sunulursa otomatik başarısız olur: `patience -= 35` (Jahrein'de doğrudan `TRIGGER_GLASS_CRACK`, standart müşteride masadan kalkıp çıkma riski!).

### 6.7 Yanlış Red Gerekçesi & Prosedür Cezaları
| İhlal Türü | Ne Zaman Tetiklenir? | Ceza |
| :--- | :--- | :--- |
| **Hatalı Gerekçe / Usulsüz Red** | Müşteri reddedilmeyi hak ediyor ama oyuncu yanlış gerekçe seçti (örn. temiz müşteriye `Kara Liste` seçmek). | 1. kez: **`-150 ₺K` ceza + faks uyarısı**; tekrarında **+1 İhtar**. |
| **Kodu Eksik Prosedürsüz İşlem** | Kompleks işlemde (Kredi/Döviz/Çek/Kasa/Yapılandırma) ObrukOS kodu üretmeden damga basmaya zorlamak. | Gişede önce uyarı çıkar; zorlanırsa **`+1 İhtar`** (*"Prosedürsüz İşlem"*). |
| **Batık Kredi Kullandırma** | `PD > 0.55`, `isFraudROI === true` veya sahte gelir/kara para tespiti yapmadan onay/karşı teklif vermek. | Gün sonunda **`+1 İhtar`** + kredi tutarının `%20`'si kadar batık kesintisi (tavan `600 ₺K`). |
| **Eski Kurla Döviz İşlemi** | Ani kur sıçraması sonrası geçersizleşen `OBR-DVZ-*` koduyla damga basmak. | Kur farkı kadar maaş kesintisi + faks uyarısı. |

---

## 7. Geliştirici (Claude) İçin Hazır State & Mimari Şeması

`js/obrukOS.js`, `js/windowManager.js` ve `js/dialogueEngine.js` modülleri arasındaki veri kontratı:

```javascript
// 1) Pencere Yöneticisi State (js/windowManager.js)
const windowManagerState = {
  isDesktopOpen: false,
  topZ: 100,
  maxVisibleWindows: 4,
  snapMode: null, // 'SPLIT_CHECK' | 'CASCADE' | null
  windows: {
    doc_scanner: { id: 'doc_scanner', title: 'Taranmış Evraklar', isOpen: true, isMinimized: false, isMaximized: false, x: 96, y: 18, w: 380, h: 520, zIndex: 101, locked: false, unlockDay: 1 },
    // customer_crm, ledger_audit, obruk_mail, vault_accounting, obruk_notes,
    // credit_engine (Day 2), faction_net (Day 2), fx_market (Day 3), compliance_db (Day 4)
  }
};

// 2) ObrukOS Ana State (js/obrukOS.js)
const obrukOSState = {
  osClipboard: null,            // { label, value, sourceApp }
  serverOutage503: false,       // HATA 503 krizi
  upsBatteryPct: null,          // Elektrik kesintisinde örn. 18
  unreadMailCount: 0,
  discoveredFlags: new Set(),   // dialogue-designer ile ORTAK SET: 'FLAG_JAHREIN_NO_APP', 'FLAG_POS_STEADY' vb.
  evidenceTray: [],             // [{ id, groupId, label, sourceApp, fieldKey, matched: boolean, severity: 'LOW'|'HIGH'|'CRIME' }]
  activeDecisionCode: null,     // { code: 'OBR-CT-4021', type: 'COUNTER'|'UPSELL'|'APPROVE'|'REJECT'|'FX'|'CHECK', payload, invalidReason: null }
  silentReportFiled: false,     // true olunca gişedeki GÜVENLİK butonu +%50 bonus verir
  notesText: ''                 // localStorage ile kalıcı
};

// 3) Kredi Karşı Teklif / Upsell Paketi (credit_engine -> dialogueEngine)
/**
 * @typedef {Object} CreditOfferPayload
 * @property {string} code - 'OBR-KRD-XXXX' | 'OBR-CT-XXXX' | 'OBR-UP-XXXX' | 'OBR-RED-XXXX'
 * @property {'APPROVE'|'COUNTER'|'UPSELL'|'REJECT'} offerType
 * @property {number} amount - Önerilen / onaylanan tutar (₺K)
 * @property {number} termMonths - Vade (6..48)
 * @property {number} monthlyPayment - Hesaplanan aylık taksit
 * @property {number} dti - Hesaplanan yeni DTI (0..1+)
 * @property {number} pd - Temerrüt olasılığı (0.02..0.98)
 * @property {string[]} packages - ['INSURANCE', 'PLATINUM_CARD', 'GRACE_PERIOD']
 * @property {boolean} requiresCollateral
 * @property {string|null} rejectReasonId - Sadece offerType === 'REJECT' için zorunlu
 * @property {number} acceptChance - 0.05..0.95
 * @property {number} estimatedBonus - Başarıda verilecek tahmini prim (₺K)
 */

// 4) Köprü Eventleri (EventBus: ObrukOS <-> DialogueEngine <-> MainEngine)
// 'OS_OPENED'                -> gameClock.pausedByOS = true; patienceTimer.paused = true
// 'OS_CLOSED'                -> gameClock.pausedByOS = false; patienceTimer.paused = false
// 'OS_FLAG_DISCOVERED'       -> { flagId } -> dialogueEngine.discoveredFlags.add(flagId)
// 'OS_EVIDENCE_MATCHED'      -> { evidence } -> credit_engine verifiedIncome / risk güncellenir + dialogueEngine yüzleşme seçeneğini açar
// 'OS_OFFER_CREATED'         -> { creditOfferPayload } -> gişe alt çubuğunda rozet + diyalogda [TEKLİFİ SUN] butonu aktifleşir
// 'DIALOGUE_INTEL_REVEALED'  -> { key: 'roiType'|'collateral'|'explanation', value } -> credit_engine Panel B güncellenir
// 'DIALOGUE_DECISION_EFFECT' -> { decisionOverride, triggerEvent, faction, cash, auditRisk } -> MainEngine işler
// 'FX_RATE_SPIKED'           -> eski OBR-DVZ-* kodları invalidate edilir + toast & kırmızı rozet
```

> **Uygulama Notu:** `js/dialogueEngine.js` ve `js/obrukOS.js` aynı `discoveredFlags` (`Set<string>`) ve `activeDecisionCode` nesnesini paylaşmalıdır. Bu sayede `DIALOGUE_DESIGN.md` içindeki `requiresObrukOSFlags` ve `requiresCounterCalculated` koşulları hiçbir ekstra adaptör olmadan doğrudan çalışır.
