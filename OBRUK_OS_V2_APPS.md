# ObrukOS v2.0 — Uygulama Genişleme Paketi & El Yapımı Müşteri Havuzu Mimarisi

> **Uyumluluk:** `GDD.md` v3.2 (`OBD` hiperenflasyon ekonomisi, `pausedByOS = true`, `HATA 503`, `VIP Terminal`) ve `OBRUK_OS_SPEC.md` v1.0 (`windowManager`, `evidenceTray`, `discoveredFlags`, şeffaf masaüstü kısayol ızgarası) ile %100 uyumludur.

---

## 1. `ObrukBorsa & Yatırım Yönetimi` (`invest_desk` — Gün 2 Açılır)

### 1.1 Oynanış Döngüsü & Gişe Entegrasyonu
- **Tetikleyici (Gün 2+):** Müşteri gişeye nakit/hesap talimatıyla gelir: *"Elimde `80.000 OBD` var, benim adıma değerlendir / yatırım yap!"* (Masaya `Kimlik + Yatırım Talimat Fişi` konur; nakit yatırmaysa arka kasada `200 OBD` desteleriyle sayılır).
- **Risk Profili Sorgusu (Gişe Diyaloğu):** Fişte risk profili **yazmaz**. Oyuncu gişede `[💬 Risk Tercihini Sor]` (ve varsa `[💬 Vade / Sabır Sor]`) sorusunu sorar → cevap `DIALOGUE_INTEL_REVEALED` (`key: 'riskProfile'`) ile `invest_desk`'e düşer:
  - `MUHAFAZAKAR` (Max Risk Skoru `<= 25`): *"Ana param erimesin, az olsun temiz olsun."*
  - `DENGELİ` (`<= 55`): *"Enflasyondan korusun, biraz da borsa heyecanı olabilir."*
  - `AGRESİF` (`<= 80`): *"Yükselen hisseye bas, kâr yüksek olsun!"*
  - `KUMARBAZ` (`0..100`): *"Ya ikiye katlarız ya batarız memur, kripto bas!"*
- **Dağıtım & Sertifika Üretimi:** Oyuncu `invest_desk`'te parayı 1 veya daha fazla enstrümana dağıtır (toplam `%100` / tam `OBD` olmalı) → **`[SERTİFİKA ÜRET: OBR-YAT-XXXX]`** → gişeye dönüp `[ONAYLA]` damgası basar.

### 1.2 4 Yatırım Enstrümanı & 5 Mor-Borsa Şirketi
| Enstrüman ID | Ad / Ticker | Risk Puanı (`R_i`) | Baz Günlük Getiri (`μ`) | Baz Volatilite (`σ`) | Özellik & Rol |
| :--- | :--- | :---: | :---: | :---: | :--- |
| `DEPOSIT` | **Vadeli Mevduat** | `5` | `+0.03 * enflasyon` | `0.00` | Sıfır risk, sabit getiri, muhafazakâr güvenli liman. |
| `GOLD_MAG` | **Altın / Emtia (`MAG`)** | `25` | `+0.05 * enflasyon` | `0.06` | `fx_market` `MAG` fiyatıyla bağlı; enflasyon kalkanı. |
| `STOCK_OBCM` | **ObrukÇimento (`OBCM`)** | `55` | `+0.04` | `0.16` | İnşaat/ihale haberlerine aşırı duyarlı. |
| `STOCK_BRKT` | **BörekTech (`BRKT`)** | `60` | `+0.05` | `0.18` | Gıda/un zammı ve teknoloji balonu hisseleri. |
| `STOCK_TRLK` | **TerlikHold (`TRLK`)** | `65` | `+0.04` | `0.20` | YGC / tekstil haberleriyle sert sıçrar. |
| `STOCK_GISE` | **GişeFilmleri A.Ş. (`GISE`)** | `70` | `+0.06` | `0.24` | Alper Çağlar / sinema erteleme haberlerine bağlı! |
| `STOCK_OKSJ` | **OksijenGaz (`OKSJ`)** | `50` | `+0.03` | `0.14` | Absürt vergi & enerji genelgelerine ters/düz tepki. |
| `CRYPTO_OBC` | **ObrukCoin (`OBC`)** | `98` | `+0.08` | `0.58` | Aşırı volatil: tek günde **`+120%` (2.2x)** veya **`-70%` çöküş!** |

### 1.3 Pencere İçi Sekme & UI Yapısı (`w: 640, h: 480`)
- **Üst Şerit:** Aktif Yatırımcı Adı · Bütçe (`80.000 OBD`) · Risk Profili Rozeti (`[? SORULMADI]` veya `DENGELİ — Maks Risk: 55`) · Vade (`1` veya `2` gün sonra dönüş).
- **Sekme 1 `[📊 Piyasa & Grafikler]`:** Sol listede 8 enstrüman (fiyat, günlük `%` ok, haber ikonu `📰`); sağda 7 günlük piksel çizgi grafiği + son ilgili haber özeti.
- **Sekme 2 `[💼 Portföy Dağıtıcı]`:** Her enstrüman için `%` / `OBD` kaydırıcı + hızlı butonlar (`%25 / %50 / %100 / Temizle`). Sağda canlı **Portföy Risk Ölçer Barı (`0–100`)**, **Uyumluluk Uyarısı** (profili aşarsa kırmızı `"⚠ YANLIŞ RİSK PROFİLİ"`), opsiyonel **`Kripto Teselli Poliçesi`** kutusu (`insurance_hub` açıkken) ve **`[OBR-YAT-XXXX ÜRET]`** butonu.
- **Sekme 3 `[📁 Aktif Müşteri Portföyleri]`:** Bankanın yönettiği açık yatırımlar tablosu (`Müşteri | Ana Para | Dağılım | Dönüş Günü | Anlık Kâr/Zarar %`).

### 1.4 Ertesi Gün Sonuç & Geri Dönüş Döngüsü (`PortfolioSettlement`)
- Her sabah gün başlarken (`onNewDay`) piyasa kapanışları hesaplanır ve `maturityDay === currentDay` olan müşteriler **o günün sırasına öncelikli eklenir** (`visitType: 'INVEST_RETURN'`):
  - **Kâr (`returnPct >= 0.05`):** Müşteri sevinçle gelir, anapara + kârı çeker/yeniler; oyuncuya **yüksek komisyon + `+Yönetim/Topluluk` itibarı + kariyer puanı** bırakır.
  - **Hafif Zarar (`-0.15 <= returnPct < 0`) ve Profil Uyumlu:** Müşteri söylenerek alır, ceza/ihtar yok (`0` komisyon).
  - **Ağır Zarar (`returnPct < -0.15`) + Yanlış Risk Profili (`portfolioRisk > profileMaxRisk`):** **ŞUBE BASMA OLAYI!** Müşteri bağırarak gişeye dalar (*"Ben sana batmasın dedim, paramı ObrukCoin'de yaktın!"*) → **`+1 İhtar`** + **Tazminat Kesintisi** (zararın `%25`'i, tavan `1.200 OBD`) + cam/masa gerilimi! *(Not: `Kripto Teselli Poliçesi` satılmışsa tazminat `%60` düşer ve ihtar yerine sadece uyarı kesilir!)*

---

## 2. `ObrukHaber & Piyasa Dedikoduları` (`obruk_news` — Gün 2 Açılır)

- **Rol:** `invest_desk` için temel istihbarat kaynağı. Her sabah `09:00`'da **3–4 haber** düşer (`1` kesin makro/enflasyon haberi, `2` hisse/emtia sinyali, `1` dedikodu/kripto söylentisi). Gün ortası (`12:30`) 1 **Son Dakika** haberi gelebilir.
- **Sekmeler:** `[📰 Günün Manşetleri]` · `[🕵️ Kulis & Dedikodu]` · `[📈 Etki Geçmişi]`.
- **Haber Kartı Şeması:**
  - `sourceType`: **`RESMİ AJANS`** (`%90` doğruluk), **`SEKTÖR KULİSİ`** (`%75` doğruluk), **`ANONİM DEDİKODU`** (`%55` doğruluk — ters köşe riski!). *`VIP Terminal` (Yönetim Lv.2) perki her haberin gerçek güven yüzdesini ve yön okunu açığa çıkarır.*
  - Her kartta etkilenen enstrüman rozeti (`[BRKT]`, `[OBCM]`, `[OBC]`) ve **`[📊 Grafiğe Git →]`** kısayolu vardır (tıklanınca `invest_desk`'i o enstrümana odaklar).
- **Örnek Haber Havuzu:**
  - *"BörekTech'e un ve peynir zammı şoku — çeyrek beklentisi düştü"* (`STOCK_BRKT`, `bias: -0.22`, `RESMİ AJANS`)
  - *"ObrukÇimento yeni dev obruk köprüsü ihalesini kaptı!"* (`STOCK_OBCM`, `bias: +0.26`, `RESMİ AJANS`)
  - *"GişeFilmleri A.Ş. yönetmeni sette krize girdi, vizyon 2 yıl ertelendi"* (`STOCK_GISE`, `bias: -0.30`, `SEKTÖR KULİSİ`)
  - *"TerlikHold'un kauçuk fabrikasında rekor sipariş — YGC destekliyor"* (`STOCK_TRLK`, `bias: +0.24`, `SEKTÖR KULİSİ`)
  - *"ObrukCoin kurucusu cüzdan şifresini fırında unuttu iddiası"* (`CRYPTO_OBC`, `bias: -0.55`, `ANONİM DEDİKODU`)
  - *"Merkez şube altın rezervlerini artırdı; enflasyon ateşi harlanıyor"* (`GOLD_MAG`, `bias: +0.16`, `RESMİ AJANS`)
- **`HATA 503` Kuralı:** Sunucu çökmesinde yalnızca sabah önbelleğe alınan haberler görünür; gün ortası son dakika akışı kesilir.

---

## 3. 4 Ek Yeni ObrukOS Uygulaması (Kademeli Açılan)

### 3.1 `Sigorta & Paket Stüdyosu` (`insurance_hub` — Gün 3 Açılır)
- **4 Çapraz Satış Poliçesi:**
  1. **`INS_FENCE` — Müstakil Ev Çit Sigortası (`Prim: +180 OBD`, Direnç: `0.12`):** Konut/ev odaklı müşterilerde +**Burak Tut**'ta kabul şansı **`+%45`**!
  2. **`INS_SINKHOLE` — Obruk Çökme Kaskosu (`Prim: +220 OBD`, Direnç: `0.18`):** `MUHAFAZAKAR` veya ev/araç kredisi müşterisinde yüksek kabul; banka kârı `+350 OBD`.
  3. **`INS_CRYPTO` — Kripto Teselli Poliçesi (`Prim: +260 OBD`, Direnç: `0.15`):** `invest_desk`'te portföyde `CRYPTO_OBC >= %20` ise sunulur; kripto çöküşünde **şube basma ihtarını önler ve tazminatı `%60` azaltır**.
  4. **`INS_RESTO` — Restoran & Kart Koruma (`Prim: +150 OBD`, Direnç: `0.10`):** Ekstresinde sık yemek/kafe veya yüksek nakit çekimi olan müşteride **`+%30`** kabul bonusu.
- **Akış:** Doğrudan **`[POLİÇE PAKETLE: OBR-SIG-XXXX]`** üretilebilir veya **`[Kredi/Yatırım Teklifine Ekle]`** ile mevcut `OBR-UP` / `OBR-YAT` koduna gömülür.

### 3.2 `Vergi & Fatura Portalı` (`tax_portal` — Gün 5/7 Açılır)
- **Sekmeler:** `[🧾 Abone & Tebligat Sorgu]` · `[🧮 Gecikme Zammı Hesaplayıcı]` · `[⚠️ Sahte Fatura Doğrulama]`.
- **Absürt Vergiler:** *Oksijen Tüketim Vergisi*, *Balkondan Bakış Harcı*, *Gölge İşgal Payı*, *Kaldırım Aşındırma Bedeli*.
- **Gecikme Zammı Formülü:** `toplamBorc = Math.round(anapara * (1 + gecikenGun * 0.04 * enflasyonCarpani))`.
- **Sahte Fatura Tespiti:** `"KAYITLI ABONE YOK / SAHTE BARKOD"` çıkarsa `[⚑ Sahte Fatura Kanıtı]` → `OBR-RED-XXXX` veya `GÜVENLİK`. Temiz tahsilatta **`OBR-VER-XXXX`** üretilir.

### 3.3 `Kiralık Kasa & Envanter` (`safe_vault_os` — Gün 6/9 Açılır)
- **UI:** Solda **4×4 İnteraktif Kasa Izgarası (`A1..D4`)** (Yeşil: Aktif, Sarı: Kira Borçlu, Kırmızı: Bloke/Müfettiş Mühürlü, Gri: Boş); sağda seçili kasa kartı.
- **3 Zorunlu Kontrol:**
  1. **Anahtar Seri No Eşleştirme (`KEY-XXXX`).**
  2. **Kira Borcu Kontrolü (`rentDebt > 0`).**
  3. **X-Ray / İçerik Beyanı Karşılaştırma (`[📡 X-RAY TARA]`):** Beyan dışı tehlikeli/yasaklı eşya → **`[⚑ Yasaklı İçerik]` + `GÜVENLİK`!** Temiz işlemde **`OBR-KAS-XXXX`**.

### 3.4 `Kariyer, İstatistik & Rozetler` (`career_hub` — Gün 1 Açılır)
- **3 Sekme:** `[🏆 Skor & İstatistikler]` · `[🎖️ Şube Duvarı Rozetleri]` (`localStorage` kalıcı 12 başarım) · `[🛠️ Mağaza Önizleme]` (8 yükseltme durumu ve hedef bütçe çubuğu).

---

## 4. Yatırım & Borsa Matematiksel Formülleri

```javascript
// 4.1 Günlük Enstrüman Getiri Hesabı
const marketShock = (Math.random() * 2 - 1) * inst.sigma;
const inflationLift = inst.id === 'GOLD_MAG' ? (inflationMult - 1) * 0.12 : 0;
let dailyReturn = inst.mu + inflationLift + newsImpact + marketShock;
if (inst.id === 'CRYPTO_OBC' && Math.random() < 0.14) {
  dailyReturn = (newsImpact >= 0 && Math.random() < 0.48) ? +1.15 : -0.70;
}
dailyReturn = clamp(dailyReturn, -0.75, 1.35);

// 4.2 Portföy Riski, Getiri ve Şube Basma Cezası
const portfolioRisk   = sum(w_i * R_i);
const portfolioReturn = sum(w_i * dailyReturn_i);
const profitOBD       = Math.round(A * portfolioReturn);
const maxRiskByProfile = { MUHAFAZAKAR: 25, DENGELI: 55, AGRESIF: 80, KUMARBAZ: 100 };
const riskOverflow    = Math.max(0, portfolioRisk - maxRiskByProfile[customer.riskProfile]);
// profitOBD < -A * 0.15 && riskOverflow >= 20 -> Şube Basma!
// hasCryptoInsurance ? (compensation 10%, strike 0) : (compensation 25%, cap 1200 OBD, strike +1)

// 4.3 Başarılı Kârda Komisyon Formülü
const managementFee   = Math.min(600, Math.round(A * 0.008));
const perfBonus       = Math.min(1400, Math.round(profitOBD * 0.065));
const newsSkillMult   = (riskOverflow === 0 && portfolioReturn >= 0.12) ? 1.25 : 1.0;
const totalCommission = Math.round((managementFee + perfBonus) * newsSkillMult);
```

---

## 5. El Yapımı Müşteri Havuzu (`cast_pool`) Mimarisi

### 5.1 Ölçeklenebilir `CAST_CATALOG` Şeması (`js/data/castPool.js`)
Rastgele prosedürel yüz üreteci sıradan müşteriler için devre dışı bırakılır. Kullanıcı `assets/cast/<id>.jpg` (veya kırpılmış `<id>_{front,left,right}.png`) dosyalarını ekleyip `CAST_CATALOG` dizisine **tek bir obje** yazdığında karakter tüm sistemlere otomatik dahil olur:

```javascript
const CAST_CATALOG = [
  {
    id: 'cast_01_bay_samsa',
    name: 'Gregor "Bay" Samsa',
    portraits: {
      front: 'assets/cast/cast_01_bay_samsa_front.png',
      left:  'assets/cast/cast_01_bay_samsa_left.png',
      right: 'assets/cast/cast_01_bay_samsa_right.png'
    },
    visualTags: { tie: true, glasses: false, hat: false, smiling: false, hood: false, mustache: false },
    personality: 'PARANOID',
    riskProfile: 'MUHAFAZAKAR',
    allowedRoles: ['STANDARD', 'INVESTOR', 'TAX', 'VAULT'],
    signatureDialogues: { /* 6 imza replik — CUSTOMER_DIALOGUES_1000.md */ }
  }
  // Yeni karakter eklemek = sadece 1 obje eklemek!
];
```

### 5.2 İlk Parti 20 El Yapımı Karakter Matrisi (Görsel Olarak Doğrulanmış Etiketler!)

| # | Dosya / ID | Önerilen Ad | `tie` | `glasses` | `hat` | `smiling` | `hood` | `mustache` | Kişilik | Varsayılan Risk |
| :---: | :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :--- | :--- |
| 1 | `cast_01_bay_samsa` | Gregor "Bay" Samsa | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ | `PARANOID` | `MUHAFAZAKAR` |
| 2 | `cast_02_virus_bey` | Demir "Virüs" Koray | ❌ | ❌ | ❌ | ✅ | ❌ | ❌ | `CHAOTIC` | `DENGELİ` |
| 3 | `cast_03_iskeletor` | Lord Kuru Kemik | ❌ | ❌ | ✅ | ✅ | ✅ | ❌ | `ARROGANT` | `AGRESİF` |
| 4 | `cast_04_tavsan_adam` | Pamuk Abi (Tamer) | ❌ | ❌ | ✅ | ✅ | ✅ | ❌ | `SWEET` | `DENGELİ` |
| 5 | `cast_05_kapusonlu_sunger` | Sarı Kaan (Sünger) | ❌ | ❌ | ✅ | ❌ | ✅ | ❌ | `CHAOTIC` | `KUMARBAZ` |
| 6 | `cast_06_rapci_yuz` | Lil Yüzlük (MC 100) | ❌ | ✅ | ❌ | ❌ | ❌ | ❌ | `ARROGANT` | `KUMARBAZ` |
| 7 | `cast_07_haci_drip` | Hacı Karizma (Rıfat Bey) | ❌ | ✅ | ✅ | ❌ | ❌ | ❌ | `CALM` | `MUHAFAZAKAR` |
| 8 | `cast_08_kizil_genc` | Ege (Uykusuz Kızıl) | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | `CALM` | `AGRESİF` |
| 9 | `cast_09_tursu_adam` | Turşu Necmi | ❌ | ✅ | ✅ | ❌ | ✅ | ❌ | `SHADY` | `DENGELİ` |
| 10 | `cast_10_biyikli_ajan` | Başkomiser Hayalet | ❌ | ✅ | ❌ | ❌ | ❌ | ✅ | `SHADY` | `DENGELİ` |
| 11 | `cast_11_saskin_bagiran` | Şoktay (Oktay) | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | `CHAOTIC` | `AGRESİF` |
| 12 | `cast_12_sinsi_kulah` | Salyalı Sinsi (Mefisto) | ❌ | ❌ | ❌ | ✅ | ✅ | ❌ | `SHADY` | `KUMARBAZ` |
| 13 | `cast_13_kisa_hanim` | Merve "Parmakucu" (Kısa Hanım) | ❌ | ❌ | ❌ | ✅ | ❌ | ❌ | `SWEET` | `MUHAFAZAKAR` |
| 14 | `cast_14_yaban_kopek` | Yaban Köpek (Hırıltı) | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | `CHAOTIC` | `KUMARBAZ` |
| 15 | `cast_15_boyunluklu_genc` | Plaza Kaan (Yaka Kartlı) | ❌ | ❌ | ❌ | ✅ | ❌ | ❌ | `SWEET` | `DENGELİ` |
| 16 | `cast_16_ejder_kedi` | Kont Mırnav (Ejder-Tekir) | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | `ARROGANT` | `AGRESİF` |
| 17 | `cast_17_altin_goblin` | Cıngırak Gobi (Altın Goblin) | ❌ | ❌ | ❌ | ✅ | ❌ | ❌ | `CHAOTIC` | `KUMARBAZ` |
| 18 | `cast_18_magara_adami` | Taş-Yürek Grog | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | `CALM` | `MUHAFAZAKAR` |
| 19 | `cast_19_orgulu_cuce` | Maden Ustası Borin | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | `ARROGANT` | `DENGELİ` |
| 20 | `cast_20_kravatli_iskelet` | Merhum Beyefendi (Kemalettin) | ✅ | ❌ | ❌ | ✅ | ❌ | ❌ | `SWEET` | `MUHAFAZAKAR` |

> **Özel Görsel Kırpma Kuralı (`cast_13_kisa_hanim`):** Üstteki boşluğu **KESİNLİKLE kırpma veya yüze yakınlaştırma yapma!** Çerçevenin tamamı olduğu gibi korunmalıdır; böylece karakter hem kimlik fotoğrafında hem de gişe camında (soldan yürüyerek gelirken) tezgâhın altından **yalnızca kafasıyla seke seke** görünür!

> **Özel Boss/Fraksiyon Kuralı:** `assets/references/` içindeki 7 özel karakter (*Jahrein, Burhi, Swaggybark Normal/Fakir, Alper Çağlar, Burak Tut, Erlik*) kendi `SPECIAL_CAST` havuzunda kalır ve genel `1.050` diyalog bankasına **kesinlikle dahil edilmez**.

### 5.3 Tekrarsız `Shuffle-Bag` & 1.050+ Diyalog Eşleştirme
- **Yüz Tekrarsızlığı (`castBag`):** Fisher-Yates ile karıştırılan `CAST_CATALOG` kuyruğu bitmeden aynı yüz tekrar gelmez (aktif portföy vadesi dolan müşteri çantadan ayrılır ve **aynı ad + aynı yüzle** döner!).
- **Diyalog Tekrarsızlığı (`dialogueBag`):** `CUSTOMER_DIALOGUES_1000.md` içindeki 21 kategori kendi `shuffleBag` işaretçisine sahiptir; kullanılan replik o kategori bitmeden tekrar çıkmaz.
- **Oran:** `%35` karakterin kendi `signatureDialogues` (henüz kullanılmadıysa), `%65` genel `1.050` replik havuzundan!

---

## 6. Güncel `ObrukOS` Masaüstü Kısayol Listesi (16 Uygulama) & Event Köprüsü

| Gün | `appId` | Uygulama Adı | Kategori / `HATA 503` | Ürettiği Kod |
| :---: | :--- | :--- | :--- | :--- |
| **1** | `doc_scanner` | Taranmış Evraklar | Yerel (Çalışır) | — |
| **1** | `customer_crm` | Müşteri Profili & Sicil | Ağ (503 Kilitli) | — |
| **1** | `ledger_audit` | Hesap Ekstresi | Ağ (503 Kilitli) | — |
| **1** | `obruk_mail` | ObrukMail | Önbellek (503 Kısmi) | — |
| **1** | `vault_accounting` | Kasa & Muhasebe | Yerel (Çalışır) | — |
| **1** | `obruk_notes` | ObrukNot | Yerel (Çalışır) | — |
| **1** | `career_hub` *(YENİ)* | Kariyer & Rozetler | Yerel (Çalışır) | — |
| **2** | `credit_engine` | Kredi & Risk Motoru | Ağ (503 Kilitli) | `OBR-KRD/CT/UP/RED` |
| **2** | `faction_net` | Fraksiyon & İtibar | Yerel (Çalışır) | — |
| **2** | `invest_desk` *(YENİ)* | ObrukBorsa & Yatırım | Ağ (503 Kilitli) | **`OBR-YAT-XXXX`** |
| **2** | `obruk_news` *(YENİ)* | ObrukHaber & Dedikodu | Önbellek (503 Kısmi) | — |
| **3** | `fx_market` | Piyasa & Kur Monitörü | Ağ (503 Kilitli) | `OBR-DVZ-XXXX` |
| **3** | `insurance_hub` *(YENİ)* | Sigorta & Paket Stüdyosu | Yerel (Çalışır) | **`OBR-SIG-XXXX`** |
| **4** | `compliance_db` | Kara Liste & Hukuk | Ağ (503 Kilitli) | `OBR-CEK-XXXX` |
| **5/7** | `tax_portal` *(YENİ)* | Vergi & Fatura Portalı | Ağ (503 Kilitli) | **`OBR-VER-XXXX`** |
| **6/9** | `safe_vault_os` *(YENİ)* | Kiralık Kasa & Envanter | Yerel/Ağ (Kısmi) | **`OBR-KAS-XXXX`** |

### EventBus v2.0 & State Genişlemesi
```javascript
const obrukOSStateV2 = {
  marketState: {
    prices: { DEPOSIT: 100, GOLD_MAG: 100, STOCK_OBCM: 100, STOCK_BRKT: 100, STOCK_TRLK: 100, STOCK_GISE: 100, STOCK_OKSJ: 100, CRYPTO_OBC: 100 },
    history: {},
    dailyNews: []
  },
  activePortfolios: [],
  safeBoxes: [],
  careerStats: { bestDay: 1, totalManagedOBD: 0, totalProfitOBD: 0, badges: [] }
};
// Yeni olaylar: NEWS_CLICK_TICKER | OS_PORTFOLIO_CREATED | PORTFOLIO_SETTLED |
// INSURANCE_ATTACHED | BADGE_UNLOCKED | CAST_SPAWNED
```
