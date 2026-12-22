# ObrukOS v3.0 — MegaMod Core Bankacılık Derinliği, Money Sinks, Tutorial & v0.40–v0.60 Şartnamesi

> **Referans:** `GDD.md` v4.0, `OBRUK_OS_SPEC.md` v1.0, `OBRUK_OS_V2_APPS.md` (16 uygulama + `CAST_CATALOG`) ve *Software Inc. MegaMod Core* (`3813626791`) finans/endgame mimarisiyle %100 uyumludur.

---

## 1. MegaMod Core Uyarlamalı 4 Yeni `ObrukOS` Uygulaması + Kişisel Portföy (Toplam 20 Uygulama)

> **Masaüstü Kısayol Toplamı:** v2.0'daki **16 uygulama** + aşağıdaki **4 yeni uygulama** (`life_market`, `branch_tree`, `bank_contracts`, `boardroom_app`) = **20 Uygulama** (`grid-auto-flow: column` ile 3 sütuna temiz akar).

### 1.1 `invest_desk` Sekme 4: Kişisel Portföy & Otomatik Emirler (`MegaInvest`)
Oyuncu kendi şahsi `OBD` bakiyesiyle de 8 enstrümanda (`DEPOSIT`, `GOLD_MAG`, 5 hisse, `CRYPTO_OBC`) pozisyon açar:
- **Al/Sat & Komisyon:** Anlık alım/satımda `%0.5` aracı komisyonu (`12:30` Çay Molası'nda `%0`).
- **Otomatik Emirler (`autoOrders`):** Her pozisyona opsiyonel **`Stop-Loss (%)`** (örn. `-12%` → altına inince otomatik satıp zararı keser) ve **`Take-Profit (%)`** (örn. `+25%` → üstüne çıkınca otomatik satıp kârı cebe atar) girilir.
  - **Tetikleme Zamanı:** Her sabah piyasa açılışında ve `12:30` son dakika kur/haber tikinde `evalAutoOrders()` çalışır; tetiklenirse `OBR-EMR` toast'ı + `sfx_stop_loss_trigger` çalar.
- **Günlük Temettü (`Dividends`):** 5 Mor-Borsa hissesi elinde `>= 1` gün tutulan lotlara her sabah pasif temettü öder (`OBCM: %1.8`, `BRKT: %1.5`, `TRLK: %1.2`, `GISE: %2.2`, `OKSJ: %2.0`; `CRYPTO_OBC` temettü vermez).

### 1.2 `Şube Yükseltme Ağacı, Hedefler & Miras` (`branch_tree` — Gün 2 Açılır)
`MegaUpgrades` + `MegaGoals` + `MegaLegacy` birleşimidir. İki para birimi ister: **`OBD`** + **`Yükseltme Puanı (YP)`**.

- **Sekme 1 `[🌳 5 Dallı Yükseltme Ağacı]` (Her dal 4 kademe — Maliyet: K1 `15K OBD + 1 YP`, K2 `45K + 2 YP`, K3 `120K + 3 YP`, K4 `300K + 5 YP`):**
  1. **Hazine & Finans:** K1 Yatırım komisyonu `+%15` → K2 Temettü `+%25` → K3 Kişisel emir komisyonu `0%` → K4 Hazine faiz arbitrajı (gün sonu boş kasa bakiyesine `%3` gecelik getiri).
  2. **Operasyon & Kasa:** K1 Arka kasa zaman akışı `0.50x` → K2 Tek tıkla otomatik deste bantlama → K3 Kuyruk yürüme/işlem hızı `+%25` → K4 Çift kuyruk kapasitesi (günlük `+3` müşteri tavanı).
  3. **Güvenlik & Hukuk:** K1 UV sahte tespiti `+150 OBD` ödül → K2 İlk hatalı red gerekçesi affı → K3 `auditRisk` günlük `-10%` pasif düşüş → K4 Sahte fatura/çek otomatik uyarı rozeti.
  4. **Müşteri & Satış:** K1 Müşteri sabrı `+%20` → K2 Karşı teklif/Upsell kabul şansı `+%12` → K3 Sigorta primi `+%35` → K4 Yanlış risk profili tazminatında `%35` hukuk indirimi.
  5. **Kurul & İtibar:** K1 Fraksiyon puan kazancı `+%20` → K2 Kurul hisse fiyatları `-%15` → K3 Yan personel maaşları `-%20` → K4 Skandal hasarı yarıya iner.
- **Sekme 2 `[🎯 Aktif Hedefler (Goals)]`:** Her 2 günde yenilenen **3 eşzamanlı hedef** (Kolay/Orta/Zor — örn. *"5 müşteriye hatasız işlem yap"*, *"100K OBD yatırım yönet"*, *"2 sigorta poliçesi sat"*). Ödül: `15K–90K OBD` + `1–3 YP`.
- **Sekme 3 `[🏛️ Legacy / Miras]`:** Kovulma veya iflas anında hesaplanıp `obruk_meta`'ya kalıcı kaydedilir:
  `earnedLegacy = Math.floor(day * 2 + totalManagedOBD / 250000 + badges.length * 3 + branchEquityPct / 10)`
  Yeni koşuda harcanan kalıcı Miras Perkleri: *Başlangıç Sermayesi (+25K OBD/svy)*, *Sabit +1 YP*, *Enflasyon Yastığı (-%3/svy)*, *İhtar Sigortası (Koşu başı 1 otomatik ihtar silme)*.

### 1.3 `Kurumsal Anlaşmalar & Hazine İhaleleri` (`bank_contracts` — Gün 4 Açılır)
`MegaContracts/MegaDeals` uyarlaması; aynı anda en fazla **2 aktif kontrat** alınabilir:
- **Kontrat Tipleri:** `CREDIT_VOLUME` (*"2 günde 300.000 OBD kredi hacmi sağla"*), `LIQUIDITY_VAULT` (*"Gün sonunda şahsi/kasa likiditesi >= 180.000 OBD tut"*), `INVEST_RETURN` (*"3 günde müşterilere toplam 40.000 OBD net kâr yazdır"*), `CLEAN_STREAK` (*"2 gün boyunca 0 ihtarla 14 müşteri bitir"*).
- **Risk/Ödül:** Başarıda **`+35.000 ~ +180.000 OBD` + `2 YP` + `+15 Yönetim İtibarı`**. Süre dolduğunda tamamlanmazsa **Sözleşme Tazminat Davası** (`ödülün %50'si ceza`, `-15 Yönetim`, `+1 İhtar` riski).

### 1.4 `Yönetim Kurulu, Skandallar & Şube Ortaklığı` (`boardroom_app` — Gün 6 Açılır)
`MegaBoardroom` + `MegaBoardroomScandals` uyarlaması — oyunun gerçek **Endgame Yönetim Merkezi**:
- **Sekme 1 `[🏢 Şube #404 Ortaklığı]`:** Oyuncu şube hisselerini kademeli satın alır:
  - `%10` (`200.000 OBD`) → `%25` (`550.000 OBD`) → `%50` (`1.400.000 OBD`, Müdür Vekili unvanı) → **`%100` (`3.200.000 OBD`, Şube Sahibi — 3. İhtarda kovulmaz, ağır para cezası öder!)**.
  - **Pasif Günlük Şube Kârı:** `dailyBranchDividend = Math.round((branchBaseProfit * inflationIndex + staffBonus) * (equityPct / 100))` *(baz `branchBaseProfit = 45.000 OBD`)*.
- **Sekme 2 `[👥 Yan Personel]` (4 Kiralanabilir Kadro):**
  | Personel | İşe Alım | Günlük Maaş | Somut Oynanış Etkisi |
  | :--- | :---: | :---: | :--- |
  | **Gişe Asistanı** | `60K` | `8K * enf` | Basit nakit/fatura müşterilerinin `%25`'ini yan gişede otomatik halleder (+pasif prim). |
  | **Şube Çaycısı** | `40K` | `5K * enf` | Tüm müşterilerin sabır azalma hızını `%30` düşürür; `12:30` Çay Molası'nda çift seçim açar. |
  | **Özel Güvenlik** | `85K` | `10K * enf` | Amatör soyguncuları otomatik yakalar; Jahrein cam yumruğunu `%50` hafifletir. |
  | **Yatırım Analisti** | `110K` | `14K * enf` | `obruk_news` dedikodularının gerçek yönünü işaretler; pasif şube kârını `+%35` artırır. |
- **Sekme 3 `[⚖️ Kurul Oylaması & Skandallar]`:** Her 4 günde 1 **Kurul Kararı** (`%50+` hissen varsa veto hakkı!). Yüksek kâr/risk dönemlerinde **Skandal Olayı** patlar: `[💼 Örtbas Et]` (rüşvet + `auditRisk +25%`), `[📰 İtiraf Et & Özür Dile]` (itibar kaybı, ceza düşük), `[👉 Suçu Eski Müdüre At]` (`%50+` hisse veya YGC Lv.2 ile yüksek başarı).

---

## 2. Sonsuz Mod Para Harcama Ekonomisi (`life_market` + Enflasyon Sıkıştırması)

### 2.1 `MegaInflation.Cover = 0.95` Enflasyon Sıkıştırma Formülü
```javascript
// Giderler %100 enflasyonla artar, TABAN MAAŞ en fazla %95'ini kapatır!
inflationIndex = prevInflation * (1 + dailyInflationRate);
const INFLATION_COVER = 0.95;
const expenseMult     = inflationIndex;
const salaryCoverMult = 1 + (inflationIndex - 1) * INFLATION_COVER;
// Gün 12+ civarında reel maaş gücü erir; yatırım, yükseltme ağacı ve şube hissesi zorunlu olur!
```

### 2.2 `Emlak & Yaşam Merdiveni` (`life_market` — Gün 3 Açılır)
| Kademe | Mülk | Fiyat (`OBD`) | Günlük Bakım | Somut Oynanış & Hikâye Bonusu |
| :---: | :--- | :---: | :---: | :--- |
| **0** | Bodrum Kira | `0` | `3.500 * enf` | Baz başlangıç. |
| **1** | 1+1 Stüdyo Daire | `150.000` | `2.000 * enf` | Kira biter! Mesai başlangıcında `+%8` daha yavaş saat akışı. |
| **2** | 3+1 Güvenlikli Site | `450.000` | `3.500 * enf` | Müşteri başlangıç sabrı `+10`; günlük `+10` Yönetim prestiji. |
| **3** | **Bahçeli Müstakil Ev** | `1.200.000` | `6.000 * enf` | **ÖZEL OLAY:** **Burak Tut** kıskançlık ziyareti (`+50K OBD` çit danışmanlığı + kalıcı `+%15` upsell kabul!). |
| **4** | Boğaz Villası | `3.500.000` | `12.000 * enf` | Tüm absürt kesintiler `%50` düşer; 2 günde bir `+1 YP`. |
| **5** | **Özel Obruk Adası** | `10.000.000` | `25.000 * enf` | **Endgame Taç:** Absürt kesinti `0`, şube kârı `+%25`, özel Ada rozeti & prestij `2x`! |

**Burak Tut — Bahçeli Müstakil Ev Kıskançlık Replikleri (`BURAK_ENVY_EVENT`):**
1. *Giriş:* **"Bahçeli müstakil ev almışsın öyle mi?! Ben burada 200 OBD sayarken adam mangal yakıyor... Yok, sakinim! Burak sakin ol, nefes al... Hangi krediyle aldın onu, ÇABUK SÖYLE!"**
2. *Çıkış:* **"Bahçede hamak da kurmuşsundur şimdi, çim de biçiyorsundur! Burak sakin ol, memur maaşıyla almıştır kesin... Kesin! Bir gün ben de alacağım, görürsün!"**

### 2.3 Ofis Lüksleri & Gişe Dekoru (`life_market` Sekme 2 — Gişede Fiziksel Görünür!)
- **Altın Damga (`85.000 OBD`):** Gişedeki damga altın parlar; onaylı işlemde `+15%` prestij primi.
- **Deri Yönetici Koltuğu (`120.000 OBD`):** Arka kasa geçişi hızlanır, `12:30` Çay Molası buff'ı gün sonuna yayılır.
- **Mor Neon "ŞUBE #404" Tabelası (`190.000 OBD`):** Gişe penceresi üstünde mor neon parlar; VIP yatırımcı oranı `+%20`.
- **Özel İtalyan Kahve Makinesi (`240.000 OBD`):** Saat akışını ek `%10` yavaşlatır; günde 1 kez `[☕ Ekstra Yudum]` ile müşteri sabrını yeniler.

---

## 3. Etkileşimli 1. Gün Tutorial (`tutorial_flow` — `js/tutorial.js`)

Scriptli 1. müşteri (temiz kimlikli, `20.000 OBD` nakit çekim isteyen nazik müşteri) üzerinden **7 adımda** vurgulu halka + yön oku + `[Eğitimi Atla ×]`:
1. `#btn-next-customer` → *"Zile bas ve günün ilk müşterisini gişeye çağır."* (`CUSTOMER_ARRIVED`)
2. `#desk-uv-lamp` & `.doc-item` → *"Kimlik tarihini ve imzayı incele; UV feneriyle belgeyi tara."* (`UV_SCANNED_ONCE`)
3. `#obruk-pc-monitor` → *"`ObrukPC`'ye tıkla veya `TAB` bas — bilgisayarda zaman DURUR!"* (`OS_OPENED`)
4. `[data-app="customer_crm"]` / `[data-flag]` → *"Müşteri Profili & Ekstre'den bakiyeyi doğrula; şüpheli alanları `⚑` ile işaretle."* (`CRM_OR_LEDGER_CHECKED`)
5. `#btn-turn-vault` (`S`) → *"Gişeye dön (`TAB`), sonra `S` ile Arka Kasa'ya geçip `20.000 OBD` desteyi çöz, say ve poşete at!"* (`VAULT_BAG_READY`)
6. `#stamp-drawer-tab` → *"Öne dön, sağdaki damga çekmecesini aç ve `ONAYLA` damgasını fareyle fişin üstüne bas!"* (`DOCUMENT_STAMPED`)
7. `#end-day-panel` → *"Harika! Gün sonunda bilançonu gör, kârla yükseltme al — oyun her sabah otomatik kaydedilir."* (`DAY_1_ENDED`)

---

## 4. Sabah "Mor Obruk Gazetesi", 15 Manşet, Ekonomik Mevsimler & Kayıt Sistemi

### 4.1 15 Sabah "Mor Obruk Gazetesi" Manşeti (`js/newspaper.js`)
*(Gün 2+ sabah `3.5 sn`, tıkla/`SPACE` ile geçilebilir, `sfx_newspaper_flip`.)*

**8 Dinamik Manşet (Dünkü Oyuncu Eylemine Göre):**
1. **`EVENT_GLASS_CRACK`:** `ŞUBE #404'TE CAM DEPREMİ: "QR KOD DEĞİL, YUMRUK OKUTULDU!"` — *Mor Obruk yönetimi tamir faturasını yine gişe memurunun maaşından kesti.*
2. **`EVENT_SLIPPER_SLAP`:** `GİŞEDE UÇAN EVRAKLAR: TERLİK DARBESİ BÜROKRASİYİ DAĞITTI!` — *Görgü tanıkları: "İki şaplakta üç haftalık evrak tavana yapıştı."*
3. **`EVENT_CRYPTO_CRASH`:** `OBRUKCOIN 100X BUHAR OLDU: BATIK YATIRIMCILAR ŞUBE ÖNÜNDE!` — *"Yeşil mum beklerken kırmızı damga gördük" diyen kalabalık çay ocağını bastı.*
4. **`EVENT_HIGH_INVESTMENT_PROFIT`:** `ŞUBE #404'TEN DAHİYANE KREDİ HAMLESİ: BANKA KASASI TAŞTI!` — *Yönetim memura teşekkür belgesi ve 1 adet ücretsiz sıra fişi takdim etti.*
5. **`EVENT_ROBBER_CAUGHT`:** `AMATÖR SOYGUNCU GİŞEDE AVLANDI: "SİLAHIM VAR (GALİBA)" TUTMADI!` — *Soğukkanlı memurun güvenlik alarmı mahallede alkışla karşılandı.*
6. **`EVENT_PERFECT_DAY`:** `SIFIR İHTARLA EFSANE MESAİ: MÜFETTİŞLER ŞAŞKINLIKTAN BAYILDI!` — *Genel müdürlük "Hatasız memur şüphe uyandırır" gerekçesiyle yeni genelge hazırlıyor.*
7. **`EVENT_CAGLAR_DELAY`:** `DEV FİLM 2 YIL ERTELENDİ: SİNEMA SEYİRCİSİ ŞUBE #404'E KÜSTÜ!` — *Ünlü yönetmen kredisi reddedilince "Gülümseyerek çok kırıldım" açıklaması yaptı.*
8. **`EVENT_BOUGHT_DETACHED_HOUSE`:** `BİR GİŞE MEMURU BAHÇELİ MÜSTAKİL EV ALDI: EKONOMİSTLER ŞOKTA!` — *Müfettişler araştırırken komşular mangal sırasına girdi.*

**7 Genel Mor Obruk / 200 OBD Enflasyon Manşeti:**
9. `MERKEZ DUYURDU: 200 OBD ARTIK RESMEN "BOZUK PARA" STATÜSÜNDE!` — *Dolmuş şoförleri para üstü olarak yarım sakız iade ediyor.*
10. `MOR OBRUK'TAN YENİ VERGİ: "ŞUBE İÇİNDE DERİN NEFES ALMA PAYI"!` — *Nefesini tutarak işlem yapana %2 komisyon indirimi var.*
11. `KRAVAT KİRALAMA TEZGAHI BANKA KAPISINDA REKOR KIRDI!` — *Saatlik kravat kirası 200 OBD; düğüm atma hizmeti ekstra 50 OBD.*
12. `ENFLASYON HIZINA YETİŞEMEYEN KUR TABELASI YANDI!` — *İtfaiye: "Rakamlar o kadar hızlı döndü ki LED ekran eridi."*
13. `GÜLÜMSEME GENELGESİ SONRASI YANAK KRAMPI VAKALARI PATLADI!` — *Eczanelerde "Gişe Öncesi Zoraki Tebessüm Kremi" tükendi.*
14. `200 OBD'LİK TUĞLA TAŞIMAK İÇİN EL ARABASI SATIŞLARI %400 ARTTI!` — *Cüzdan değil sırt çantasıyla ekmek almaya gidiyoruz.*
15. `MÜDÜR DOĞUM GÜNÜ FONU BU YIL ÜÇÜNCÜ KEZ TOPLANDI!` — *"Müdür yılda kaç kez doğuyor?" sorusu ihtarla yanıtlandı.*

### 4.2 4 Ekonomik Mevsim (`MegaSeasons` — Her 3 Günde 1)
- `TAX_MONTH` (**Vergi Ayı**): Fatura/vergi `2x`, absürt kesinti `+%15`, `STOCK_OKSJ` yükselir.
- `HOLIDAY_RUSH` (**Bayram Nakit İzdihamı**): Yüklü nakit `2x`, sabır `-%15`, işlem primi `+%25`.
- `BACK_TO_SCHOOL` (**Okul & Harç Açılışı**): Kredi `1.8x`, `STOCK_BRKT` yükselir, DTI sıkılaşır (`0.38`).
- `DEVALUATION` (**Devalüasyon Haftası**): Enflasyon `+%18`, `GOLD_MAG`/döviz fırlar, `CRYPTO_OBC` `2x` volatil.

### 4.3 Çoklu Slotlu Kayıt & Devam Sistemi (`js/saveManager.js`)
- `obruk_autosave` (her gün başı otomatik), `obruk_save_slot_1..3` (3 slot), `obruk_meta` (kalıcı Legacy, rozetler, yüksek skor, tutorial).
- Ana Menüde **`[▶ DEVAM ET — GÜN 08 | 145K OBD]`**, `[📂 Kayıt Slotları]`, `[🆕 Yeni Kariyer]`.

---

## 5. Boss Günleri, 3 Memur Sınıfı & 12:30 Çay Molası (`v0.50`)

- **3 Memur Sınıfı:** **Stajyer** (`20K`, `+%50 YP`, 1. ihtar affı, maaş `-%15`) · **Eski Kurt** (`65K`, `1 YP`, `+15 Yönetim`, sabır `%20` yavaş, kasa `+%20` hızlı, `-%20 YP`) · **Torpilli Yeğen** (`45K`, `+30 YGC`, 1 bedava rüşvet örtbası, `auditRisk %25`, `-15 Yönetim`).
- **Boss Günleri:** **Gün 5** (*Maaş İzdihamı*, `+40K + 2 YP`) · **Gün 10** (*Büyük Devalüasyon*, `+90K + 3 YP`) · **Gün 15** (*Müfettiş Baskını*, `+150K + 5 YP + 25 Yönetim`).
- **12:30 Çay Molası (`tea_break`):** *Kaçak Çay İç* (saat `%15` yavaş, sabır `+20`) · *Kulis & Kur Sızdır* (`obruk_news` kesin yönü) · *Kuyruğu Sakinleştir* · *Hızlı Kişisel İşlem* (`%0` komisyon).

---

## 6. Ses & Atmosfer Şartnamesi (`v0.60` — `js/audio.js`)

- **Karakter Konuşma Mırıltıları (`playVoiceBlip` — daktilo akışında her `2–3` harfte `45–75ms`):**
  - Jahrein (`sawtooth`, `135Hz±22`) · Burhi (`triangle`, `110Hz±10`) · Swaggybark (`square`, `185Hz±30`) · Alper Çağlar (`sawtooth`, `265Hz±45`) · Burak Tut (`triangle`, `215Hz±25`) · Erlik (`sawtooth`, `100Hz±14`) · `PARANOID/SHADY` (`square`, `160Hz`) · `SWEET/CALM` (`sine`, `310Hz`) · `CHAOTIC/ARROGANT` (`sawtooth`, `240Hz`).
- **Kısık Lo-Fi Bürokrasi Ambiyansı (`ambienceBus`, `gain: 0.028`):** Klima/floresan uğultusu (`180Hz` lowpass), rastgele uzaktan mekanik klavye/zil; arka kasada filtre `95Hz` boğuklaşır!
- **Yeni SFX:** `sfx_newspaper_flip`, `sfx_stop_loss_trigger`, `sfx_upgrade_buy`, `sfx_tea_sip`, `sfx_scandal_gavel`.
- **EventBus v3.0:** `TUTORIAL_STEP_DONE`, `PERSONAL_ORDER_FILLED`, `UPGRADE_NODE_BOUGHT`, `GOAL_COMPLETED`, `CONTRACT_SETTLED`, `EQUITY_PURCHASED`, `SCANDAL_TRIGGERED`, `LIFE_TIER_UPGRADED`, `TEA_BREAK_OPENED`, `SEASON_CHANGED`, `GAME_SAVED`.
