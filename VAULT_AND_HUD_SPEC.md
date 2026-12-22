# Mor Obruk Bankası — Hibrit Diegetik HUD, Sıra Sistemi, `200 OBD` Hiperenflasyon & Arka Kasa Odası Şartnamesi (v1.0)

> **Uyumluluk:** `GDD.md v3.0` · `OBRUK_OS_SPEC.md` · `DIALOGUE_DESIGN.md`  
> **Amaç:** Gişe HUD'ındaki kalabalığı tamamen ortadan kaldırıp fiziksel/diegetik masa hissine geçmek, **sıra fişi + soldan yürüyerek giriş** akışını eklemek, para birimini **hiperenflasyonlu Obruk Doları (`OBD`)** ölçeğine taşımak ve oyuncunun **`S` tuşuyla arkaya dönüp çelik kasadan 100'lük destelerle para sayma makinesinden para hazırladığı** ikinci ekranı kurmak.

---

## 1. Hibrit Diegetik + Ultra-Minimal Gişe HUD

Eski gişe ekranındaki kalabalık alt renkli buton şeridi (`OBRUK-OS`, `GENELGE`, `UV`, `HESAP`, `TOPLA`, `ONAYLA`, `REDDET`, `GÜVENLİK`) ve sol ortadaki boş `"GİŞE BOŞ"` kutusu **tamamen kaldırılır**. Yerine fiziksel eşyalar + sağdan kayarak açılan ince bir çekmece kullanılır:

```text
+---------------------------------------------------------------------------------------------------+
| [GÜN 01] [11:24 ▶] [BAKİYE: 42.650 OBD] [İHTAR: ○○○ 0/3]                [⚑ Frak. & Genelge ▾] [🔊]|
+--------------------------------------+------------------------------------------------------------+
| SOL: BÜYÜTÜLMÜŞ GİŞE PENCERESİ       | SAĞ: AHŞAP ÇALIŞMA MASASI (Diegetik Fiziksel Eşyalar)      |
| [GİŞE 404 — SIRA: 012]               |                                                            |
| +----------------------------------+ |   [SIRA FİŞİ: 012]    +---------------+  +---------------+ |
| |   [Müşteri Soldan Yürür →]       | |                       | KİMLİK KARTI  |  | İŞLEM FİŞİ    | |
| |   [3/4 Portre + Cam Çatlak]      | |                       | [FRONT]       |  | 42.600 OBD    | |
| |   💬 Konuşma balonu (pencere içi)| |                       +---------------+  +---------------+ |
| +----------------------------------+ |                                                            |
| [Dinamik Cevap Şeridi — SADECE       | [📖 Genelge]  [🔦 UV Feneri]  [🧮 Hesap]                  |
|  konuşma varken açılır, maks. 4 şık] |                                            +--------------+|
| [🔔 SIRADAKİ]                        |                                            | ◀ DAMGA      ||
+--------------------------------------+                                            |  ÇEKMECESİ   ||
| SOL ALT: FİZİKSEL ObrukPC MONİTÖRÜ   | [🔴 Tezgâh Altı                            | [ONAYLA]     ||
|  [🟣 ObrukOS — 1 ileti / KOD HAZIR]  |     GÜVENLİK]                              | [REDDET]     ||
|  (Monitöre tıkla veya TAB bas)       |                                            | [TOPLA (R)]  ||
+--------------------------------------+--------------------------------------------+--------------+|
|                              [↺ ARKAYA DÖN: KASA & PARA SAYMA ODASI (S)]                          |
+---------------------------------------------------------------------------------------------------+
```

### Temel HUD Kuralları
1. **Ultra-Minimal Üst Bar (`height: 36px`):** Yalnızca `GÜN`, `SAAT`, `BAKİYE (OBD)`, `İHTAR (○○○)` ve sağda tıklanınca açılan **`[⚑ Frak. & Genelge ▾]`** açılır kartı + **`[🔊]`** ses ikonu.
   - **Versiyon Etiketi (`GAME_VERSION = 'v0.18'`):** Ana Menü sağ alt, Gişe ekranı köşesi (küçük, sade), ve **`ObrukOS`** masaüstü filigranı + Başlat menüsü altında görünür (`+0.01` küçük, `+0.10` orta-büyük, `+1.00` büyük sürüm).
2. **Büyütülmüş Gişe Penceresi:** Boş `"GİŞE BOŞ"` kutusu kalktığı için gişe penceresi dikeyde %35 büyür. Müşteri balonu pencere içinde belirir; oyuncunun diyalog butonları **sadece aktif konuşma varken** pencerenin hemen altında ince, şık bir şerit halinde açılır (müşteri yokken gizlenir!).
3. **Diegetik Masa Nesneleri:**
   - **Fiziksel `ObrukPC` Monitörü (sol alt):** Monitörün kendisine tıklamak veya `TAB` basmak `ObrukOS`'u açar (eski CRT yaklaşma + yatay çizgili açılma/kapanma efektiyle).
   - **UV Feneri, Kağıt Genelge Klasörü, Hesap Makinesi:** Ahşap masanın kenarında gerçek tıklanabilir piksel eşyalar olarak durur (`U`, `G`, `C` kısayolları da çalışır).
   - **Tezgâh Altı Kırmızı Güvenlik Butonu:** Yalnızca gerektiğinde göze çarpan gerçekçi panik düğmesi.
4. **Sağ Kenar Açılır Damga Çekmecesi (Ultra-Minimal Hybrid):** Sağ kenarda küçük bir **`[◀ DAMGA]`** kulakçığı durur; tıklayınca (veya `D` tuşuyla) kayarak açılır ve içinde fiziksel **`ONAYLA`**, **`REDDET`**, **`EVRAKLARI TOPLA (R)`** ve varsa aktif **`OBR-*`** kod rozeti bulunur. Evrak onaylama anında çekmece yumuşakça açılır, iş bitince kapanır (oyuncu isterse pinleyip açık bırakabilir).
5. **Tek İnce Alt Geçiş Şeridi (`height: 28px`):** Ekranın altında yalnızca **`[↺ ARKAYA DÖN: KASA & PARA SAYMA ODASI (S)]`** şeridi yer alır.
6. **Fiziksel Fareyle Damgalama (Physical Mouse Stamp):**
   - Çekmecedeki yeşil **`ONAYLA`** veya kırmızı **`REDDET`** damgasına tıklamak işlemi anında bitirmez; **fiziksel damga fare imlecine takılır** (`cursor: none` + custom piksel damga gövdesi).
   - Oyuncu damgayı mouse ile evrakın üzerinde istediği `(x, y)` noktasına taşır ve sol tıklar → kısa aşağı basma animasyonu + `sfx_stamp_thunk` + mikro ekran sarsıntısı + kalıcı mürekkep izi (`MOR OBRUK ONAYLI` / `REDDEDİLDİ`).
   - Belge dışına (ahşap masaya) yanlışlıkla damgalanılırsa masa üstünde komik bir mürekkep lekesi kalır ama işlem bitmez; **sağ tık** veya **`ESC`** damgayı çekmeceye geri bırakır.

---

## 2. Sıra Numarası & Soldan Yürüyerek Giriş Sistemi

- **LED Sıra Panosu:** Gişe penceresinin üst arka duvarında `GİŞE 404 — SIRA: 012` yazılı koyu kırmızı/kehribar piksel LED pano bulunur.
- **`[SIRADAKİ]` Akışı:**
  1. Oyuncu `[SIRADAKİ]` ziline basar (`sfx_queue_ding`: *DİNG-DONG!*).
  2. Pano numarası `+1` artar (`011 → 012`).
  3. Müşteri aniden belirmez: **sol kenardan sağa doğru piksel yürüme animasyonu (`~0.85 sn`, hafif dikey sekme + `sfx_footsteps` ayak sesi)** ile gişe camının ortasına gelir.
  4. Masaya diğer evraklarla birlikte küçük kağıt **`SIRA FİŞİ #012`** bırakır.
- **Sıra Kaynatma / Özel Karakter Olayları:**
  - Standart müşteriler **her zaman doğru sıra numarasıyla** gelir (oyuncuyu gereksiz yormaz).
  - Özel karakterlerde sıra gerilimi tetiklenebilir:
    - **Alper Çağlar:** Başkasının/eski/yanlış numarasıyla araya girip patlatır:
      > *"Ya kral sıra benimdi kral!!! Bu kaynak yaptı araya yoksa sıra benim kral!!"*
    - **Swaggybark (Normal):** Aceleci/torpilli şekilde sırayı geçip gelir (*"Arkada ekip bekliyor, hızlı geçtik kusura bakma"*).
    - **Ahmet Sonuç (Jahrein):** Sıra beklemiş olarak gergin girer:
      > *"Siz benim sıra beklemeyi sevmediğimi bilmiyor musunuz?!"* *(yavaş kalınırsa veya terslenirse cama vurur!)*

---

## 3. Hiperenflasyon Ekonomisi — Obruk Doları (`OBD`) & 100'lük Desteler

- **Para Birimi:** **Obruk Doları (`OBD`)**. *(Eski `₺K` yerine tüm UI, maaş, fatura, kredi ve primler `OBD` ölçeğine taşınır.)*
- **Dünya Ölçeği:**
  - Ekmek: `50 – 80 OBD`
  - Asgari Ücret: `40.000 OBD`
  - Günlük tipik gişe çekim/yatırma tutarları: `12.400`, `40.000`, `62.850`, `118.200 OBD` (sonu daima `10`'un katı; `%2` nadir istisna hariç!).
  - Taban maaş, kira ve yükseltme fiyatları da bu dünyaya göre ölçeklenir (ör. Gün 1 taban maaş `18.000 OBD`, Kira `12.000 OBD`, ekmek/kahve/tatlı `60–250 OBD`).
- **Kupürler & Sabit 100'lük Deste Standardı:**

| Banknot Kupürü | 1 Tekli Yaprak | **1 Sabit Deste (100 Banknot)** | Bankadan Çekilebilir mi? |
| :---: | :---: | :---: | :---: |
| **`200 OBD`** *(Max Kupür!)* | `200 OBD` | **`20.000 OBD`** | **Evet** |
| **`100 OBD`** | `100 OBD` | **`10.000 OBD`** | **Evet** |
| **`50 OBD`** | `50 OBD` | **`5.000 OBD`** | **Evet** |
| **`20 OBD`** | `20 OBD` | **`2.000 OBD`** | **Evet** |
| **`10 OBD`** | `10 OBD` | **`1.000 OBD`** | **Evet** |
| **`5 OBD`** | `5 OBD` | *(Kullanılmaz)* | **HAYIR (Nadir %2 Talep)** |
| **`1 OBD`** | `1 OBD` | *(Kullanılmaz)* | **HAYIR (Nadir %2 Talep)** |

- **Nadir `5 OBD / 1 OBD` Kuralı (50 Müşteride 1 = `%2` Olasılık):**
  - Müşteri `40.005 OBD`, `12.341 OBD` gibi sonu `1–9` ile biten veya açıkça *"5'lik / 1'lik ver"* dediği bir tutar ister.
  - Gişede oyuncu özel diyalog şıkkıyla bilgilendirir: **`[Bankamızdan 5 ve 1 OBD çekilememektedir — En yakın 10 OBD'ye yuvarla]`**.
  - Bilgilendirmeden rastgele yuvarlayıp eksik/fazla verirsen ihtar veya fark kesintisi yersin!

---

## 4. Arka Ekran — Kasa & Para Sayma Odası (`js/vaultRoom.js`, `S` Tuşu)

Oyuncu **`S`** tuşuna veya alt kenardaki **`[↺ ARKAYA DÖN: KASA & PARA SAYMA ODASI]`** şeridine basınca **yatay dönüş (flip/pan `~300ms`)** animasyonuyla müşteriyi görmediğimiz ayrı 2D pixel-art arka odaya döner.

```text
+---------------------------------------------------------------------------------------------------+
| [GÜN 01] [11:25 ▶]   HEDEF TUTAR: 42.650 OBD  |  TEPSİDEKİ: 42.000 OBD  |  KALAN: 650 OBD   [🔊] |
+-------------------------------------------------+-------------------------------------------------+
| SOL: ÇELİK KASA RAFLARI                         | SAĞ: PARA SAYMA TEZGÂHI                         |
|                                                 |                                                 |
| [100'LÜK DESTELER — 1 Deste = 100 Banknot]      |   +-----------------------------------------+   |
|  [200x100 = 20.000]  [100x100 = 10.000]         |   |     PARA SAYMA MAKİNESİ (Standart)      |   |
|  [ 50x100 =  5.000]  [ 20x100 =  2.000]         |   |     [BRRRRRRT! → SAYILAN: 0 OBD]        |   |
|  [ 10x100 =  1.000]                             |   |     [HAZNEYE EKLE]  [SIFIRLA]             |   |
|                                                 |   +-----------------------------------------+   |
| [TEKLİ BANKNOT GÖZLERİ]                         |                                                 |
|  [+200] [+100] [+50] [+20] [+10]                |   +-----------------------------------------+   |
|  (Sağ tık = -1 adet / geri bırak)               |   |     TESLİMAT TEPSİSİ / NAKİT POŞETİ     |   |
|                                                 |   |  2x(20K) + 1x(2K) = 42.000 OBD          |   |
| [STOK: Kasa Toplam 240.000 OBD]                 |   |  [POŞETİ HAZIRLA & ÖNE DÖN (S)]         |   |
+-------------------------------------------------+-------------------------------------------------+
|                       [↻ ÖNE DÖN: GİŞE & MÜŞTERİ PENCERESİ (S)]                                   |
+---------------------------------------------------------------------------------------------------+
```

### 4.0 Para Görselleri Asset Hattı (`assets/currency/`)
- `notes_sheet.jpg`: 5 tekli banknot (`10`, `20`, `50`, `100`, `200 OBD`) — satır satır kırpılıp koyu arka planı şeffaflaştırılarak `note_10.png` .. `note_200.png` olarak kullanılır.
- `bundle_10.jpg`, `bundle_20.jpg`, `bundle_50.jpg`, `bundle_100.jpg`, `bundle_200.jpg`: 100'lük bantlı desteler — koyu arka planı kaldırılıp `bundle_10.png` .. `bundle_200.png` olarak kullanılır (üzerlerinde `100 ADET` ve toplam `OBD` bandı hazırdır).

### 4.1 Nakit Çekme Dokunsal Akışı (Sürükle → Bant Sök → Say → 100'lük Bantla → Poşete At)
1. Müşterinin talebi `ObrukOS` / evraklardan doğrulandıktan sonra **`S`** ile arka kasaya dönülür; üst barda **`HEDEF: 42.650 OBD`** görünür.
2. **Kasadan Sürükle:** Oyuncu çelik kasa rafındaki **100'lük bantlı desteleri** (`bundle_200..10`) veya **tekli banknotları** (`note_200..10`) **fareyle sürükleyerek** tezgâha/hazneye taşır.
3. **Ayrıştırma Bandını Sök (Unband):** Bantlı bir 100'lük deste doğrudan para sayma makinesine giremez! Oyuncu destenin üzerindeki kâğıt bandı **tıklayıp çekerek / sürükleyerek söker** (`sfx_band_rip`, bant düşer ve deste açık 100'lük yığına dönüşür).
4. **Para Sayma Makinesine Sürükle:** Açık yığın ve tekli banknotlar sayma makinesinin haznesine bırakılır → *`sfx_cash_counter`: BRRRRRRT!* ile hızlıca sayılır.
5. **100'erli Tekrar Bantlama Kuralı (Re-Band):** Sayımı biten aynı kupürdeki banknot sayısı **`>= 100` adet** ise oyuncu üzerindeki **`[KAĞIT BANT]`** şeridini her `100`'lük yığına sürükleyip tekrar bantlar (`sfx_band_wrap` → tekrar `bundle_*.png` görünümüne döner!). **`100` banknottan az ise bantlama gerekmez** — açık deste olarak kalır.
6. **Kağıt Poşete Sürükle & At:** Oyuncu hazırlanan her bantlı desteyi ve `< 100` açık yığını tezgâhtaki **Mor Obruk kahverengi kağıt poşetine** **fareyle sürükleyip içine bırakır** (`sfx_bag_drop`, poşet doldukça şişer, üstünde canlı `POŞETTEKİ: X OBD` etiketi güncellenir).
7. **`S` ile Öne Dön & Damgala:** Poşet gişe masasında hazır belirir; oyuncu fiziksel **`ONAYLA`** damgasını mouse ile evrakın üstüne götürüp basar. *(Eksik/fazla tutar fark kesintisi + ihtar!)*

### 4.2 Nakit Yatırma Akışı (Deposit)
1. Müşterinin uzattığı deste/poşet **`S`** ile arka odaya taşınır; bantlıysa önce **bandı sökülür** ve **Para Sayma Makinesine** sürüklenir.
2. **Standart (Eski Mor Obruk) Makinesi:**
   - Sayım hızı orta (`~1.5 sn`); **`%15` ihtimalle sıkışır** (tıklayarak açarsın).
   - **Sahte banknotları yakalamaz!** (Sahte tespiti için öne dönüp UV ışıkla kontrol etmek gerekir.)
3. **Pro Para Sayma Makinesi *(Gün Sonu Mağaza Yükseltmesi)*:**
   - Sayım 2x hızlı, hiç sıkışmaz.
   - İçinde sahte banknot varsa **`BEEP! SAHTE!`** diye durup kırmızı işaretler ve sahteleri ayrı **"Sahte Tepsisi"**ne iter!

### 4.3 Sahte Para Ayıklama & Kısmi Temiz Yatırma Akışı
- Örnek: Müşteri **`15.400 OBD`** yatıracağını beyan eder; sayım / UV kontrolünde **`800 OBD`** (`4×200 OBD`) **sahte**, **`14.600 OBD`** **gerçek** çıkar.
- Makine/UV iki net tutarı ekranda gösterir ve `ObrukOS`/gişe diyaloğuna **`FLAG_PARTIAL_COUNTERFEIT`** düşer (`toplam=15400, sahte=800, gercek=14600`).
- Oyuncu `S` ile öne döndüğünde müşteriye özel diyalog şıkkıyla sorar (*"Getirdiğiniz `15.400 OBD`'nin `800 OBD`'si sahte çıktı. Kalan `14.600 OBD`'yi hesabınıza yatıralım mı?"*) — bkz. `DIALOGUE_DESIGN.md` §3.9.
  - Müşteri kabul ederse fiş **`14.600 OBD`** olarak güncellenir → fiziksel **`ONAYLA`** damgası + temiz ayıklama primi!
  - Müşteri vazgeçerse **`REDDET`** damgası (sahtelere el konulur).
  - Bilinçli dolandırıcıysa rüşvet/panik → **`GÜVENLİK`** butonuyla yakalama ödülü!

---

## 5. Arkaya Dönükken Zaman Akışı & 4 İkonik Karakter Gerilim Olayı

`ObrukOS` açıkken zaman tamamen durur; **ancak arka kasada para sayarken mesai saati ve müşteri sabrı yavaşça akar (`0.65x` hız)**. Oyuncu çok oyalanırsa arkadan sesler/olaylar gelir:

| Karakter | Arka Kasadayken (Ses & Tehdit) | Öne (`S`) Dönünce Görülen Sahne / Sonuç |
| :--- | :--- | :--- |
| **Burhi** *(Parayı Çok Sever — Goblin Modu!)* | Her `4–6 sn`'de bir **`sfx_neck_breath`** (ensede derin sıcak üfleme / nefes alma sesi + hafif *"Hımm... desteler ne güzel kokuyor"*). | **GOBLİN YAKLAŞMASI!** Öne döndüğünde Burhi **yüzünü gişe camına iyice yaklaştırmış/yapıştırmış (`scale(1.45)`, burun cama dayalı)** gözleri parlayarak seni ve paraları izliyor olur! *(İlk görüşte jumpscare-komedi etkisi!)* |
| **Alper Çağlar** | Sürekli sabırsız bağırma (`sfx_shout_cue`): ***"Ya kral nerde kaldı param?!"*** | Sabır barı düşmüş halde yoğun gülümsemeyle cama kilitlenmiş bakıyor. |
| **Ahmet Sonuç (Jahrein)** | Cama tok yumruk/tıklama sesi (`sfx_glass_thud`): ***"Siz benim sıra beklemeyi sevmediğimi bilmiyor musunuz?!"*** | Çok gecikilirse **`TRIGGER_GLASS_CRACK`** (cam çatlar!). |
| **Alpcan Alpar (Swaggybark)** | Sabırsız masa tıklaması: ***"Kanka kasada mı uyudun?!"*** | Çok gecikilirse öne döndüğün an **`TRIGGER_SLIPPER_SLAP`** (*ŞAP! ŞAP!*, evraklar dağılır!). |
| **Erlik (`████████`)** | Soğukkanlı, alaycı ses: ***"100'lük desteyi sayamıyorsan ben geleyim, Alper'in bütçesini hesaplamaktan zor değil herhalde..."*** | Sabrı bitmez; ama gecikirsen ekstra iğneleyici replik ve prim bonusu düşüşü. |

> **Ses İpucu:** `js/audio.js` içine `sfx_queue_ding` (*DİNG-DONG*), `sfx_footsteps` (piksel yürüme), `sfx_band_rip` (kâğıt bant yırtma/sökme), `sfx_band_wrap` (100'lük bant sarma), `sfx_bag_drop` (kağıt poşete düşme hışırtısı), `sfx_stamp_thunk` (fiziksel damga darbesi), `sfx_cash_counter` (*BRRRRRRT* mekanik sayım), `sfx_machine_jam` (sıkışma cızırtısı), `sfx_fake_beep` (`BEEP! SAHTE!`), `sfx_neck_breath` (Burhi üfleme efekti) ve `sfx_glass_thud` eklenmelidir.
