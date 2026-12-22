# Mor Obruk Bankası (Merkez Şube #404) — Mimari ve Arayüz Kontratı

Saf HTML5 + CSS + Vanilla JS. Derleme yok, dış kaynak yok. `file://` ile açılmalı, bu yüzden **ES module değil klasik `<script>`**.
Her dosya bir IIFE'dir ve tek global `window.FVD` altına yazar: `const FVD = (globalThis.FVD = globalThis.FVD || {});`
Oyuncuya görünen her metin TÜRKÇE. Placeholder / TODO yasak.

| Dosya | Sahibi | Dışa aktarır | DOM? |
|---|---|---|---|
| `index.html` | ana ajan | DOM iskeleti (id ve class'lar sabittir) | – |
| `css/style.css` | pixel-art-ui-agent | tüm stiller | – |
| `js/art.js` | pixel-art-ui-agent | `FVD.Art` | eleman üretir |
| `js/audio.js` | audio-juice-agent | `FVD.Audio` | hayır |
| `js/content.js` | gameplay-content-agent | `FVD.Content` | **hayır** (Node'da çalışmalı) |
| `js/engine.js` | ana ajan | `FVD.Engine` | **hayır** (Node'da çalışmalı) |
| `js/main.js` | ana ajan | `FVD.Game` | evet |

Yükleme sırası: art, audio, content, engine, main. Kimse sahibi olmadığı dosyayı değiştirmez.

## 1. Veri tipleri

```js
Look = { seed:int, skin:0..4, hair:0..5, hairColor:0..5,
  tie:bool, tieColor:0..4, glasses:bool,
  hat:null|'fotr'|'kasket'|'bere'|'silindir',
  facial:null|'biyik'|'sakal',
  expr:'notr'|'mutlu'|'kizgin'|'gergin'|'supheli',
  outfit:'takim'|'gomlek'|'hirka'|'kapusonlu',
  special:null|'borcsuz'|'soyguncu'|'zengin' }
// Kravat, kapüşonluda da çizilebilir olmalı ama içerik üretici kapusonlu+tie üretmez.

Sig = { text:string, seed:int, style:0..5 }   // aynı Sig => birebir aynı çizim
// Sahte imza: aynı text, FARKLI style ve seed. style'lar bir bakışta ayırt edilmeli.

IdCard = { name, tcNo:'11 hane', expiryISO:'YYYY-MM-DD', expiryText:'GG.AA.YYYY', look:Look, sig:Sig, handmade:bool }
Slip   = { name, tcNo, type:'cekme'|'yatirma'|'kredi', typeLabel:'NAKİT ÇEKME'|'NAKİT YATIRMA'|'KREDİ BAŞVURUSU',
           amount:number, amountText:'₺12.400', incomeText:null|string, purpose:null|string, sig:Sig, handmade:bool }
Note   = { value:50|100|200, fake:bool, serial:string }

Customer = {
  id:int, kind:'normal'|'borcsuz'|'rusvet'|'soygun',
  name, tcNo, look:Look,
  greeting:string,               // en çok 120 karakter
  replies:{ onay, red, guvenlik },// en çok 90 karakter
  idCard:IdCard|null, slip:Slip|null, notes:Note[],
  account:Account|null,
  hint:string|null,              // yalnız eğitici ilk müşteri(ler)
  bribe:null|{ amount:number /*₺K*/, text:string },
  robberyNote:null|string }      // soygunda idCard, slip null, notes []

Account = { name, tcNo, balance:number, balanceText, score:0..1000, blacklist:bool, remark:string } // remark: kısa kara mizah sicil notu

Rules = { day, dateISO, types:string[], minScore:number|null,
          absurd:null|{ id:'KRAVAT'|'SAPKA'|'GOZLUK', text:string } }  // absurd yalnız kredi için geçerli; SAPKA ve GOZLUK takanı, KRAVAT takmayanı reddettirir
Fault = { code:string, text:string }  // text: neyin nerede kaçırıldığını somut değerlerle söyler
```

Hata kodları: `SURE` (kimlik dolmuş), `IMZA`, `BAKIYE` (çekme > bakiye), `SAHTE_PARA`, `SAHTE_BELGE` (handmade), `KARA_LISTE`, `SKOR`, `KRAVAT`/`SAPKA`/`GOZLUK`, `SOYGUN`.
KARA_LISTE, SKOR ve absürt kurallar **yalnız krediye** uygulanır. Son geçerlilik günü bugünse kimlik geçerlidir.

## 2. `FVD.Content`

```js
GAME   = { title, branch, tagline, intro:string[] }
ECON   = { startCash:25, salary:15, bonus:4, securityReward:12, fines:[0,6,10], robberyFine:20, auditFine:10, auditChance:0.5 } // ₺K
UPGRADES = [ {id:'autoTc',name,desc,cost:12}, {id:'uvLamp',name,desc,cost:15}, {id:'espresso',name,desc,cost:18} ]
getDay(day) -> { day, title, dateISO, dateText, rules:Rules,
   circular:{ title, intro, items:string[], absurd:string|null },
   messages:[ { minute, title, text, urgent:bool, effect:null|{minScore:number} } ],  // minute: gece yarısından dakika, 12:30 = 750
   expenses:[ {label, amount} ] }        // ₺K, pozitif
getRates(day, rules) -> [ {label, value:string} ]   // 8-10 satır, güncel minScore dahil
createGenerator(day, rng=Math.random) -> { next({minute, rules}) -> Customer }
evaluate(customer, rules) -> { correct:'onay'|'red'|'guvenlik', accept:string[], faults:Fault[] }
lookup(tcNo) -> Account|null            // üretilmiş tüm müşteriler + birkaç easter egg kayıt
citation({customer, decision, faults, strikeNo, fine, kind}) -> { title, lines:string[], fineText }
   // kind: 'hata' | 'denetim' | 'soygun' | 'yanlisAlarm'
ending(type, stats) -> { title, subtitle, lines:string[] }  // type: 'kovulma'|'iflas'|'tamam'
formatTL(n) -> '₺12.400'
```

`evaluate` her şeyi **verinin kendisinden** hesaplar (etikete bakmaz):
- robberyNote → correct 'guvenlik', accept ['guvenlik'], SOYGUN
- hata yok → 'onay', accept ['onay']
- hata var → 'red', accept ['red']; SAHTE_PARA veya SAHTE_BELGE varsa accept ['red','guvenlik']

`stats` = { day, cash, served, correct, mistakes, strikes, bribes, robbersCaught, fakesCaught, totalEarned, totalSpent }

Günler: 1 = 02.03.2026, sonra her gün +1.
- **Gün 1:** çekme + yatırma. İlk müşteri temiz bir çekme işlemi + adım adım `hint`. Sonraki 6 müşteride 4 hata tipinin her biri en az bir kez; ~%50 temiz.
- **Gün 2:** + kredi, minScore 500, absurd KRAVAT. İlk 5 müşteride: kravatlı temiz kredi, kravatsız ama başka her şeyi temiz kredi, Bay Borçsuz.
- **Gün 3:** kurallar sürer (KRAVAT dahil); 12:30 mesajı minScore 650. Rüşvet index 1, soygun index 3 (ya da rüşvet sonrası, dakika >= 840 iken ilk müşteri). 12:30 sonrası skoru 500-649 kredi mutlaka görülsün. Bay Borçsuz tekrar.
- **Gün 4+ (Sonsuz):** minScore 650'den başlar; absurd kural günlere göre KRAVAT/SAPKA/GOZLUK arasında döner; rastgele rüşvet/soygun/Borçsuz; giderler yavaşça artar; hata oranı ve inceliği artar.
- Gün 1-3 giderleri: toplam ~28, ~33, ~37 ₺K. Her gün kira, faturalar, "Ofis Oksijen Kullanım Payı" ve/veya "Zorunlu Müdür Doğum Günü Fonu" içerir.
- Bir müşteride normalde tek hata olsun (Borçsuz ve rüşvetçi hariç). Rüşvetçi: kara listede, takım elbiseli, kravatlı, kredi ister, skoru yüksek.
- Yatırmada `amount` = banknot toplamı, 3-6 banknot; sahte para varsa 1-2 tanesi. Diğer işlemlerde `notes` boş.
- Borçsuz: "Bay Borçsuz", look.special 'borcsuz', kimlik ve fiş handmade.
- Her günde 2+ müdür mesajı.

## 3. `FVD.Art` — hepsi DOM elemanı döndürür

```js
portrait(look, {size:'gise'|'kimlik'}) -> HTMLCanvasElement  // gise CSS 240x240, kimlik 80x96; image-rendering: pixelated
signature(sig) -> HTMLCanvasElement                         // CSS ~150x44
idCard(IdCard)  -> .doc.doc-id    (300x185)   // tcNo [data-tc="..."] taşıyan <button class="tc-link">
slip(Slip)      -> .doc.doc-slip  (270x330)   // tcNo aynı şekilde tc-link; .stamp-zone boş alanı; #desk-surface'te imza net okunur
banknote(Note)  -> .doc.doc-note  (210x96)
robberyNote(text)-> .doc.doc-robbery (290x180)
stampMark('onay'|'red') -> .stamp-mark        // .stamp-zone içine eklenir, tok "basılma" animasyonu
stampTool('onay'|'red') -> canvas             // #btn-approve/.stamp-art içine
boothScene()    -> canvas                     // #booth-scene arka planı, 500x300
faxHeader(), logo() -> canvas                 // küçük dekoratif
```

UV: her belge gizli bir `.uv-layer` taşır. Gerçekte filigran, sahte/handmade'de büyük kırmızı `SAHTE` mührü.
- `#desk-surface.uv-on .uv-layer` görünür; masa morumsu karanlığa bürünür.
- `#desk-surface.uv-lamp .doc[data-fake="1"]` UV kapalıyken bile hafif, fark edilebilir ipucu verir (yalnız `.doc-note` için).
- Sahte banknot, UV olmadan gerçekten AYIRT EDİLEMEZ. `data-fake` yalnız CSS kancasıdır.
- handmade belgeler UV'siz de barizdir (pastel boya, yamuk yazı, çöp adam portre).

## 4. Ekran ve CSS

`#stage` sabit **1280x720**; `main.js` pencereye `transform: scale()` ile sığdırır ve ortalar (transform-origin 0 0, position absolute). Bölgeler kesin piksel:
- `#topbar` 0,0 1280x40
- `#booth` 0,40 500x300 (müşteri canvas'ı solda tezgâhın arkasında, balon sağda, düğmeler altta sağda; balon portreyi, özellikle boyun/kravat bölgesini KAPATMAZ)
- `#tools` 0,340 500x380 — sekme satırı + `#crt`; `#rulebook` bu bölgeyi kaplayan panel (masayı kapatmaz), kendi içinde kayar
- `#desk` 500,40 780x680 — `#desk-surface` 780x590 (position:relative; overflow:hidden), `#desk-tray` 780x90
- `.doc` position:absolute; konumu main.js `left/top` ile verir; `touch-action:none; user-select:none`
- `#fax` masanın üst-ortasında kâğıt faks (~430 genişlik), z-index docs üstünde; `#toast` üst-orta; `#overlay` tüm sahneyi kaplar, içerik uzunsa kayar

main.js'in kullandığı class'lar (CSS'te hepsi tanımlı olmalı):
`.hidden` (display:none !important), `.active`, `.dragging`, `.shake` (`#stage`'de değil `#desk`'te, ~250 ms), `.uv-on` (`#desk-surface` ve `#btn-uv`), `.uv-lamp`, `.alarm` (`#booth` kırmızı yanıp söner), `.enter`/`.leave` (`#customer`, 350 ms), `.pulse` (dikkat çeken düğme), `.warn` (HUD kırmızı), `.press` (damga düğmesi).
Terminal: `.row` (> `.k` + `.v`), `.v.bad`, `.v.good`, `.term-note`, `.term-err`; mesaj `.msg`, `.msg.urgent` (> `.msg-time`, `.msg-title`, `.msg-text`).
Genelge: `#rulebook-body` içinde `h3`, `p`, `ol > li`, `.absurd`, `li.updated`.
Faks: `.fax-title`, `.fax-line`, `.fax-fine`, `button.fax-close`.
Overlay içeriği: `.panel` (`.panel.wide`, `.panel.bad`, `.panel.good`) > `h1`, `h2`, `p`, `.lines`, `.cols`(iki sütun), `.ledger > .lrow` (`span` + `span.plus|.minus`), `.lrow.total`, `.shop > .item` (`.item.owned`, `.item.poor`; `b`, `p`, `button`), `.stats > .srow`, `.btn-main`, `.btn-alt`, `.actions`.
Rüşvet: `#overlay` DEĞİL, masada `.bribe-box` (`#desk-surface` içinde, alt-orta, > `p` + iki `button`: `.bribe-yes`, `.bribe-no`).
Sistem fontları (`"Courier New", monospace`) yeterli; Türkçe karakterler (ĞÜŞİÖÇ ₺) canvas'ta da doğru. En küçük metin 12px, kontrast yüksek. `prefers-reduced-motion` sarsıntıyı kapatır.

## 5. `FVD.Audio`

```js
init()            // ilk kullanıcı hareketinde; tekrar çağrılabilir, AudioContext yoksa sessizce no-op
play(name)        // init öncesi veya bilinmeyen ad: hata fırlatmaz
setMuted(bool), isMuted(), toggleMuted() -> bool(muted)   // localStorage 'fvd-muted' (try/catch)
```
Adlar: `stamp` `paper` `drop` `beep` `key` `denied` `bell` `fax` `alarm` `cash` `uv` `message` `bribe` `coin` `gameover` `win` `click` `shift` (mesai bitti düdüğü).

## 6. `FVD.Engine` (saf mantık)

`Engine.create({ content, rng, emit })` → `{ state, startDay(day), beginShift(), tick(dtSec), callNext(), decide('onay'|'red'|'guvenlik'), answerBribe(bool), buy(id), finishReport(), continueEndless() }`
Olaylar `emit(type, data)`: `day`, `shift`, `clock`, `customer`, `resolved`, `citation`, `message`, `bribeResult`, `shiftOver`, `report`, `over`, `complete`.
- 480 oyun dakikası = 100 sn; espresso ile akış ×0.8 (125 sn). 17:00'de masadaki müşteri bitirilir, sonra bilanço.
- Kural müşteri masadayken değişirse hem eski hem yeni kurala göre doğru karar kabul edilir.
- Her hata +1 ihtar; ceza `ECON.fines[ihtar-1]`. İhtarlar günler arası taşınır; en çok 1 hatayla (ve en az 3 müşteriyle) kapanan gün 1 ihtar siler. 3 ihtar = kovulma, bakiye < 0 (bilanço sonrası) = iflas.
- Rüşvet kabul + ONAYLA: nakit kalır, `auditChance` ile denetim ihtarı. Kabul + REDDET: zarf iade edilir, işlem doğru sayılır.
- Soygun: GÜVENLİK ödül; ONAYLA ihtar + `robberyFine`; REDDET soyguncu kaçar, ödül yok, ihtar yok.

---

# FAZ 2 — Mor Obruk, Fraksiyonlar, Özel Karakterler

Kaynak: `GDD.md` v1.1 (özellikle 2.1, 2.2, 5.2, 6, 8.2, 9). Çelişkide sıra: kullanıcının isteği > bu bölüm > GDD > Faz 1 metni.
Faz 2 kapsamı: marka/palet, 5 özel karakter, fraksiyon puanı + perk, 2 yükseltme, 2 ses. Döviz, çek, fatura, kasa, elektrik kesintisi Faz 3'tür; **yazılmaz**.
Görünen marka her yerde **MOR OBRUK BANKASI**, şube **Merkez Şube #404**. "FAİZ VE DÜZEN" hiçbir yerde görünmez.

**Gerçek kişiler:** Beş karakter gerçek kişilerin parodisidir. Mizah GDD'deki kamusal persona şakalarıyla sınırlı ve sevecen olsun. Beden/kilo, sağlık, aile, din, siyaset, suç isnadı, uydurma "gerçek" olay YOK. Yemek şakası iştah ve restoran üstünedir, beden üstüne değil. `GAME.disclaimer` açılışta görünür.

## 7. Veri tipi ekleri

```js
Look.sprite = undefined | 'jahrein'|'burhi'|'swaggybark_normal'|'swaggybark_fakir'|'alper_caglar'
// PNG'ler hazır: assets/portraits/<sprite>_{sol,sag}.png (120x120, saydam) ve _kimlik.png (80x96)
Slip.type += 'yapilandirma' (typeLabel 'BORÇ YAPILANDIRMA')
Slip.qr = undefined | true | false     // yalnız Mor-App gününde ve yalnız 'cekme' fişinde tanımlı
Rules.morApp = bool                    // tüm nakit çekimde Mor-App QR zorunlu + evcil hayvanla (papağan dahil) giriş yasak; TEK genelge sayılır
Expense.absurd = bool                  // Jaharia Sv.2 bunları yarıya indirir (kira, faturalar: false)
Customer.kind += 'ozel';  Customer.special = null | 'jahrein'|'burhi'|'swaggy'|'swaggyFakir'|'alper'
Customer.event = null | {
  title, brief,                        // brief: en çok 150 karakter; iki damganın sonucunu açıkça sezdirir
  faction: 'jaharia'|'ygc'|null,
  patience: null | saniye,             // gerçek saniye; dolunca terlik, sonra yeniden başlar
  patienceLines: string[],             // sabır %50'ye inince ve her terlikte balon metni
  action: null | { id:'tatli', label:'TATLI İKRAM ET', cost:2, reply:string },
  outcomes: { onay:Outcome, red:Outcome, guvenlik:Outcome } }
Outcome = { points:{jaharia?,ygc?,yonetim?}, cash:number /*₺K, 0 olabilir*/, cashLabel:string|null,
  bend:bool,                           // true: kural ihlali bilerek esnetilir, otomatik ihtar yok; yalnız `risk` olasılıkla 'esnetme' denetimi
  risk:0..1, tantrum:null|'cam'|'terlik', tomorrow:null|{label, amount} /* ertesi gün ek gideri */ }
Story = { met:{jahrein:0,burhi:0,swaggy:0,swaggyFakir:0,alper:0}, ygcRefused:bool }  // motor tutar, üreteç okur
```

Yeni hata kodu `MORAPP`: `rules.morApp` iken `cekme` fişinde `qr !== true`. Jahrein için metin papağanı da anar. `yapilandirma` türüne SURE, IMZA, SAHTE_BELGE, KARA_LISTE uygulanır; SKOR ve kıyafet **uygulanmaz**.

## 8. `FVD.Content` ekleri

```js
GAME.disclaimer : string        // "Bu oyun bir parodidir, kurgudur..." 
UPGRADES += {id:'klips', name:'Ağır Evrak Tutucu Klips', cost:14}, {id:'zirhliCam', name:'Zırhlı Gişe Camı', cost:12}
FACTIONS = { jaharia:{name:'Jaharia', short:'JAH', motto}, ygc:{name:'YGC', short:'YGC', motto}, yonetim:{name:'Mor Obruk Yönetimi', short:'YÖN', motto} }
PERK_LEVELS = [30, 65, 100]
PERKS = [ {id, faction, level:1..3, name, desc, active:bool, cooldown:gün|null} ]   // 9 adet, GDD 6.5
  // id: ifsa, tepki, erteleme | ortbas, arkaKapi, refleks | kidem, vip, protokol
FACTION_RULES = { correct:{yonetim:2}, mistake:{yonetim:-5}, bribeTaken:{ygc:5,yonetim:-3}, bribeRefused:{yonetim:3}, impatience:{ygc:-4}, cleanDay:{yonetim:4}, dessert:12 }   // dessert: tatlı ikramında karakterin fraksiyonuna
GLASS = { repair:8, repairArmored:3, label:'Cam Tamir Kesintisi' }
createGenerator(day,rng).next({minute, rules, story})
createGenerator(day,rng).special(id, {minute, rules, story}) -> Customer     // istendiği an o karakteri üretir (test ve motor için)
citation(...): kind += 'esnetme' (kuralı bilerek esnettiniz, denetim yakaladı); yeni alan shield:bool → fineText'te Burhi'nin itiraz dilekçesi cezayı yarıya indirdi notu
```

ERTELEME perk'i Faz 2'de yalnız gün ortası krizini erteler; açıklama bunu dürüstçe söyler. Perk açıklamaları oyuncuya sayıyla konuşur.

Takvim (`next`): `day % 3 === 2` günlerinde (2, 5, 8…) `rules.morApp = true`; genelge maddesi ayrı `circular.morApp:string` alanında (diğer günler null).
- **Gün 2:** Jahrein index 2; Burhi index 4. Faz 1 garantileri ilk 6 müşteriye esner (kravatlı temiz kredi, kravatsız kredi, Borçsuz).
- **Gün 3:** rüşvet index 1, Swaggy index 2, soygun index 3 (ya da dakika>=840), kriz sonrası 500-649 kredi, sonra `swaggyFakir` (dakika>=750 ve (story.ygcRefused ya da kriz oldu)), sonra Alper, sonra Borçsuz.
- **Gün 4+:** her gün 1-2 özel karakter, 1-4 arası index'te. Önce `story.met` 0 olanlar (yavaş oyuncunun kaçırdıkları). `ygcRefused` ise swaggyFakir öncelikli. Jahrein yalnız morApp günlerinde.
- Aynı gün aynı özel karakter iki kez gelmez. Mor-App günlerinde normal çekme fişlerinin ~%25'inde tek hata MORAPP olur.

| Karakter | İşlem ve hata | ONAYLA | REDDET | GÜVENLİK |
|---|---|---|---|---|
| Ahmet Sonuç | çekme; MORAPP hatası (QR yok, omzunda papağan), gerisi temiz | jaharia +18, yonetim −6, bend, risk .25 | doğru; jaharia −10, yonetim +6, `cam` | jaharia −15, `cam` |
| Burhi | yapılandırma; ilk geliş temiz, sonra %35 IMZA hatası. `action: tatli` | jaharia +8 (hatalıysa bend, risk .3) | jaharia −6 | jaharia −8 |
| Alpcan Alpar | kredi; skoru eşiğin 5-40 altında. patience 14 | ygc +18, yonetim −6, cash 6 "Arka kapı komisyonu", bend, risk .25 | doğru; ygc −10, yonetim +6, `terlik` | ygc −15, `terlik` |
| Alpcan Alpar (kriz) | yapılandırma; KARA_LISTE. patience 16 | ygc +30, yonetim −6, bend, risk .25 | doğru; ygc −12, yonetim +4, `terlik` | ygc −15, `terlik` |
| Alper Çağlar | kredi, ₺240 milyon; skoru yüksek; kravatsız, şapkasız, gözlüksüz (KRAVAT gününde ihlal, diğer günlerde temiz) | cash 8 "Basın primi", jaharia +5, ygc +5; ihlal varsa bend, risk .25 | yonetim +3, tomorrow {"Geciken Film Enflasyon Payı", 3} | jaharia −5, ygc −5 |

Look: jahrein glasses:true; hepsi tie:false, hat:null (kulaklık şapka değildir), diğer alanlar tam dolu, `special:null`, `sprite` dolu. Ad: "Ahmet Sonuç", "Burhi", "Alpcan Alpar", "Alper Çağlar". Kimlik no'ları sabit ve özel aralıkta; sicil notları karaktere göre.
Zorunlu replikler: "Sen benim mobil bankacılık / Mor-App kullanmadığımı bilmiyor musun?!", "Üzerine tatlı var mı?", "Kredi çıkmazsa yeni film 2 yıl ertelenir!", Burhi–"eski müvekkil dosyası" şakaları. Her karaktere 3+ farklı geliş metni.

## 9. `FVD.Art` ekleri ve DOM

- `portrait(look,{size,view})`: `look.sprite` varsa `<img class="px sprite" draggable=false>`; gise → `_sol` (view:'sag' ise `_sag`) 240x240, kimlik → `_kimlik` 80x96. `onerror`'da prosedürel portreye düşer. `file://` için yalnız göreli yol, canvas'a okuma yok.
- `glassCrack(level 1..3, seed)` → 500x250 saydam canvas: darbe noktasından yayılan keskin piksel çatlak; portre bölgesinde (x 60-220, y 40-200) yoğun, kravat/gözlüğü kısmen örter ama tümden kapatmaz.
- `slipper()` → ~170x90 terlik canvas'ı (masaya inen). `qrCode(seed)` → 48x48 canvas.
- `slip`: `qr` tanımlıysa "MOR-APP" satırı: true → küçük QR + "ONAYLI", false → kırmızı "QR YOK".
- `stampMark('onay')` metni **MOR OBRUK ONAYLI** (Mor Obruk moru), `'red'` **REDDEDİLDİ** (kırmızı).
- `logo()` mor obruk (iç içe çöken halkalar). Banknot, sahne, fiş markası yeni ada göre.
- Yeni DOM (index.html'de var): `#glass` (`#booth` içinde, müşteri üstünde, balon ve düğmelerin ALTINDA, pointer-events:none), `#hud-factions` (üst çubukta düğme; içinde 3 adet `.fg[data-f]` > `b`, `.fg-num`, `.fg-bar > i`), `#faction-panel` (`#rulebook` ile aynı yer/ölçü, iç kaydırma; `#faction-body`, `#btn-factions-close`).
- `#faction-body` içeriği: `.fac[data-f]` > `h3`, `.fac-motto`, `.fac-track > i` + 3 `.tick`, `.perk` (`.locked`/`.open`/`.cooling`) > `b`, `p`, `button.perk-use`.
- Masada `.event-box` (bribe-box gibi alt-orta, ~440px, en çok 150px yüksek) > `.event-title`, `p`, `.patience > i` (genişlik % ile), `button.event-action`.
- Terlik: main.js belgelere `--rx` (derece) verip `.scattered` ekler; `.flying` 450 ms zıplama animasyonu. `.flipped`: belgenin arka yüzü görünür, içeriği tamamen örtülür ("MOR OBRUK BANKASI" desenli). `.scattered` belge tıklanınca main.js class'ları kaldırır. `.slipper-hit` (masada mutlak konumlu terlik, 500 ms iniş animasyonu), `.sap` (büyük "ŞAP!" yazısı, 700 ms).
- `#booth.punch` 250 ms sert sarsıntı + beyaz parlama. `#customer.breath` hafif nefes. `#desk.quake` 400 ms güçlü sarsıntı. `prefers-reduced-motion` hepsini kapatır.
- Mağaza artık 5 ürün: `.panel.wide` 1280x720'ye kaydırmasız sığmalı (ürünler kompakt, gerekiyorsa 2 sütun). Bilançoda 10'a kadar satır olabilir.
- Üst çubuk tek satırda sığmalı: marka, gün, tarih, mesai, bakiye, ihtar, fraksiyon, ses.
- Palet GDD 2.1. Mor yalnız logo, damga, belge arkası ve kurumsal vurguda.

## 10. `FVD.Audio` ekleri

`glass` (keskin darbe + çınlayan kırıklar ~0.7 sn), `slap` (iki belirgin kauçuk terlik şaplağı "ŞAP! ŞAP!" ~0.45 sn, tok ve komik), `thud` (zırhlı cama yumruk: boğuk, kırılmaz), `perk` (kısa yükselen fanfar), `scatter` (belgelerin havalanıp düşmesi).

## 11. `FVD.Engine` ekleri

`state.factions {jaharia,ygc,yonetim}` 0-100, `state.perks {id:true}` (açılan perk kaybolmaz), `state.perkUsed {id:gün}`, `state.cracks` 0-3, `state.shield` bool, `state.messy` bool, `state.patience` null|{left,total}, `state.story`.
`doAction()` (tatlı), `usePerk(id, target)`, `canUsePerk(id)`, `addPoints(f,n)`, `summon(id)` (test: masadaki müşteri yoksa karakteri çağırır).
Yeni olaylar: `factions`, `perkOpen`, `tantrum {type, blocked, reason}`, `patience`, `action`, `perkUsed`, `rulesChanged`, `crisisWarning`.
- Cam: her yumruk +1 çatlak; gün sonunda `GLASS.repair` kesilir ve cam yenilenir. `zirhliCam`: günün ilk yumruğu çatlatmaz, tamir 3. `protokol`: hiç çatlamaz, kesinti yok.
- Terlik: `scatterFactor` = 1 × (klips .25) × (refleks .4). Müşteri giderken vurursa `messy`: sonraki müşterinin belgeleri dağınık iner.
- Kalkan (tatlı): sonraki para cezası yarıya iner, sonra biter.

---

# FAZ 2.5 — Gişe HUD, ObrukOS, Diyalog

Kaynak: `OBRUK_OS_SPEC.md` (OS), `DIALOGUE_DESIGN.md` (DD), `GDD.md` v2.0. Bu bölüm belgelerin çeliştiği yerleri karara bağlar ve önceki bölümleri geçersiz kılar. "Gerçek kişiler" sınırı + DD §6 geçerlidir.
Yükleme sırası: `finance, art, audio, data/dialogues, content, dialogueEngine, engine, windowManager, obrukOS, main` (klasik script). CSS: `css/style.css`, `css/obrukos.css`.

| Dosya | Sahibi |
|---|---|
| `js/finance.js`, `js/dialogueEngine.js`, `js/engine.js`, `js/obrukOS.js`, `js/main.js`, `index.html` | ana ajan |
| `js/content.js`, `js/data/dialogues.js` | gameplay-content-agent |
| `js/art.js`, `css/style.css`, `css/obrukos.css` | pixel-art-ui-agent |
| `js/audio.js`, `js/windowManager.js` | audio-juice-agent |

## 12. Kararlar

1. **Para ölçeği:** Her tutar ₺K'dir (belgelerdeki gibi). Müşteri tutarları `12.400 ₺K` biçiminde (`formatTL` artık bunu üretir), kişisel kasa `₺K 1.250`. Faz 2 ekonomisi x20 büyür:
   `ECON = { startCash:500, salary:300, bonus:25 /*nakit*/, complexBonus:60 /*bazKrediPrimi, döviz dahil*/, securityReward:240, fines:[0,120,200], robberyFine:400, auditFine:200, auditChance:0.5, teaCost:25, teaMax:3, dessertCost:80, wrongReasonFine:150, badLoanRate:0.2, badLoanCap:600 /*gün toplamı*/, lostRoi:50 }`
   Yükseltmeler: autoTc 240, uvLamp 300, espresso 360, klips 280, zirhliCam 240. `GLASS = {repair:300, repairArmored:60}`. Giderler Gün 1-3: ~560, ~700, ~800; sonsuzda bugünkü artış x20. Rüşvet 400-600.
2. **Süre:** gün 360 sn, espresso 432 sn. `state.pausedByOS` iken saat, sabır, mesaj, sayaçlar durur. Soygun notu varken OS açılmaz.
3. **Kabul olasılığı:** OS §6.5/6.6 formülü taban; gişede DD §4.1'deki ruh hali çarpanı uygulanır; sonra DD'nin üç dalı (kabul / pazarlık / öfke). Hepsi `FVD.Finance`'te.
4. **İşlem kapsamı:** Gün 1 nakit, Gün 2 kredi, **Gün 3 döviz** (OBR-DVZ için gerekli). Çek/senet, fatura, kiralık kasa GDD Faz 3'tür: yazılmaz. `yapilandirma` yalnız özel karakterlerde. Kara Liste uygulamasının "Çek & İcra" sekmesi kişinin karşılıksız çek / icra **geçmişini** gösterir.
5. **Kısayollar:** TAB OS · G genelge · U UV · C hesap · R topla · Boşluk sıradaki · 1 onayla · 2 reddet · 3 güvenlik · M ses.
6. Faz 2'nin `event-box`, `bribe-box`, sabır sayacı ve `#faction-panel` arayüzü kalkar; yerini diyalog düğmeleri ve OS alır. Rüşvet, diyalogda iki SPECIAL düğmesidir.
7. **Red:** Kompleks işlemde REDDET için gerekçeli `OBR-RED` gerekir. Gerekçe, gerçek hatalardan birini karşılamalı (`Finance.REASONS[].codes`). Batık kredi ihtarı mesai sonunda gelir.
8. **Denetim riski:** Diyalogdaki `auditRisk` gün boyu birikir (0-100); mesai sonunda bir kez zar atılır (Arka Kapı perki yarıya indirir). Yakalanırsa ihtar ve sıfırlanır, yoksa yarısı ertesi güne kalır.
9. Elektrik kesintisi, müfettiş baskını Faz 3. **HATA 503** Gün 5+ müdür mesajıyla gelebilir: `effect:{outage503:2}` = 2 müşteri boyunca.

## 13. Müşteri verisi (content.js üretir)

```js
Slip.type += 'doviz' (typeLabel 'DÖVİZ ALIM' | 'DÖVİZ SATIM')     // kompleks: kredi, yapilandirma, doviz
Slip += { term:number|null /*ay*/, fx:null|{ side:'AL'|'SAT', cur:'OBD'|'EUK'|'MAG', units:number, rate:number, total:number } }  // amount === fx.total
Note += { cur?: 'OBD'|'EUK'|'MAG' }          // müşteri döviz SATIYORSA masada döviz banknotu (2-4), sahte olabilir
Customer += {
  arrivedAt:dakika,
  incomeDoc: null | { name, employer, declaredIncome, amountText, period:'2026/02', sig:Sig, handmade:false },   // yalnız kredi/yapılandırma: masada 3. belge
  file: File, scenarioId: string|null,       // FVD.Dialogues.scenarios anahtarı; null ise prosedürel diyalog
  initialPatience: 60..90 }
File = {                                      // OS'un gösterdiği her şey + gizli gerçek
  balance, blocked, available /*balance-blocked*/, score, scoreParts:[{label, value}], blacklist, blacklistNote,
  morApp:'AKTİF'|'YOK'|'ASLA KULLANMAZ', regSig:Sig /*kayıtlı gerçek imza*/, regName, regExpiryText,
  declaredIncome, trueIncome, debt /*aylık*/, cashflow:'LOW'|'MID'|'HIGH', collateral:0..1, flexibility:-0.1..0.2, trust:0..0.1,
  hostile:bool, pattern:null|'FRAUD_SMURFING'|'FRAUD_FAKE_SALARY'|'TRAP_BLOCKED_FUNDS'|'RISK_GAMBLING_CRYPTO'|'TRAP_BOUNCED_HISTORY',
  isFraudROI:bool, roiRisk:number /*gerçek: sahte .5, sağlam -.08, yok 0*/, ledgerPenalty:number /*kumar .35, karşılıksız .2*/,
  notes:[{ id, text, flagId:null|string, tone:'info'|'warn'|'danger' }],            // Şube ziyaret notları; sekme açılınca flagId keşfedilir
  ledger:[{ id, date:'GG.AA', kind:'HAVALE'|'FAST'|'POS'|'KART'|'NAKİT'|'EFT', desc, amount }],   // 6-12 satır, son 30 gün
  checks:[{ date, text, bad:bool }],          // karşılıksız çek / icra geçmişi (boş olabilir)
  evidence:[EvidenceDef] }
EvidenceDef = { groupId, label, fields:[fieldKey], need:1|2, severity:'INFO'|'LOW'|'HIGH'|'CRIME', reasonId:null|REASONS.id, flagId:null|string, setsIncome:bool }
```
`fieldKey`: `id.name id.tcNo id.expiry id.sig` · `slip.name slip.tcNo slip.amount slip.sig slip.term slip.purpose slip.rate slip.total slip.qr` · `income.declared income.employer` · `crm.sig crm.available crm.blocked crm.score crm.blacklist crm.debt crm.morApp` · `ledger:<id>` · `note:<id>` · `check:<n>` · `fx.live` · `uv.result`.
Oyuncu `need` kadar farklı alanı işaretleyince kanıt oluşur. Her gerçek hatanın en az bir EvidenceDef'i olmalı: SURE → `id.expiry` (1); IMZA → `id.sig, slip.sig, crm.sig` (2); BAKIYE → `slip.amount, crm.available, crm.blocked` (2); KARA_LISTE → `crm.blacklist` (1); SKOR → `crm.score` (1); SAHTE_PARA/SAHTE_BELGE → `uv.result` (1, CRIME); SAHTE_GELIR → `income.declared` + maaş/iade satırları (2, setsIncome); MASAK → iki 9.900'lük satır (2, CRIME); KUR → `slip.rate, fx.live` (2); HESAP → `slip.total, slip.rate` (2); MORAPP → `slip.qr` (1); BATIK_ROI/kumar → ilgili satırlar (1-2). Dürüst müşteride `income.declared` + maaş satırı → INFO "Gelir ekstreyle uyuşuyor" (setsIncome).

**Hatalar** (`evaluate(customer, rules)`, kompleks dahil; fault'a `reasonId` eklenir):
- Eskiler + `KARA_LISTE, SKOR, KRAVAT/SAPKA/GOZLUK` (kredi). `BAKIYE` artık `amount > file.available`.
- `SAHTE_GELIR`: declaredIncome > trueIncome*1.15 ve pattern FRAUD_FAKE_SALARY. `BATIK_ROI`: file.isFraudROI. `DTI`: gerçek gelirle talep edilen koşulda DTI > .55 → fault.soft = true. `PD`: başka hata yokken gerçek PD > .55.
- `MASAK` (Gün 4+, yatırma): FRAUD_SMURFING → accept red+guvenlik. Genelge maddesi Gün 4'ten itibaren yazar.
- Döviz: `SURE, IMZA, KUR` (fiş kuru canlı kurdan > %2 sapmış), `HESAP` (units*rate ≠ total), `SAHTE_PARA`, `DOVIZ_SAAT` (rules.fxCloseAt ve arrivedAt >= o).
- soft DTI: kurtarılabilir. `evaluate(...)` → `{correct, accept, faults, soft:bool}`; soft ise correct 'red' ama motor uygun karşı teklifi kabul eder. PD/DTI için `Finance.assess({income:trueIncome, debt, score, roiRisk, ledgerPenalty, collateral}, {amount, term}, day)`.

**Rules ekleri:** `fxCloseAt:null|840`, `minScore` aynı. `circular` ekleri: `fxClose:string|null`. **Kur:** `getFx(day) -> { OBD:{name, base, vol}, EUK, MAG }`; `fxRate(day, cur, minute, spike) -> number` deterministik, yumuşak dalga (±%0.8), spike çarpanı motorun verdiği. Üreteç fişi `ctx.fx(cur)` (o anki canlı kur) ile yazar; KUR hatasında %4-12 sapma (sıçrama sonrası çoğu kez eski kur).
**Mesajlar:** `{ id, minute, channel:'gelen'|'genelge'|'sifreli', from, title, text, urgent, effect:null|{minScore?, fxSpike?:1.2..1.6, outage503?}, offer:null|{ kabul:Fx, red:Fx, ihbar:Fx } }`, `Fx = { cash, points:{jaharia,ygc,yonetim}, auditRisk, reply:string }`. Gün 3 12:30 krizi hem minScore 650 hem fxSpike. Gün 2'den itibaren her gün en çok 1 şifreli teklif.
**Müşteri akışı:** gün ~14-20 müşteri. Gün 1: 1. nakit temiz + ipucu, 4 hata tipi ilk 7'de. Gün 2+: kredilerin ~%50'si `Dialogues.roi` senaryosu (tekrarsız; ilk ikisi biri sağlam biri sahte, ilk 6 müşteride). Gün 3+: ~%25 döviz. Özel karakterler: Gün 2 Jahrein index 2, Burhi 4; Gün 3 rüşvet 1, Swaggy 2, soygun 4, kriz sonrası swaggyFakir ve Alper; sonsuzda eski mantık. En az bir "altın müşteri" (skor 780+, HIGH, DTI < .25) her gün 2+.
`story` ekleri: `{ swaggyReturnDay:null|gün, moraleDay, scandalDay, pressDay }`. `swaggyReturnDay === day` ise Swaggy normal gelir, `scenarioId:'swaggy_return'`.
`hint` metinleri yeni arayüze göre. Rehber: `getGuide(day) -> [{title, steps:[...]}]` (açık işlem rehberi).

## 14. `FVD.Dialogues` (data/dialogues.js; saf veri)

`{ scenarios:{ [id]:Scenario }, roi:[RoiSpec], templates }`. Şema DD §5.1 birebir. Senaryo id: `jahrein, burhi, swaggy, swaggy_return, swaggyFakir, alper, roi_1..roi_8`.
- `Scenario = { scenarioId, characterId, faction, initialPatience, passivePatienceDrainMultiplier, idleGrace /*sn; 12, swaggy 6*/, upsellEligibility:'HIGH'|'MEDIUM'|'LOW'|'HOSTILE'|null, discoverables:[{flagId, app, text}], startNodeId, nodes }`
- `effects.faction` anahtarları belge gibi `jaharia, ygc, management`. `setFlags` dünya bayrakları: `FLAG_SWAGGY_RECOVERED, FLAG_MORALE, FLAG_PRESS_GOOD`.
- `conditions.requiresActiveRules`: `RULE_MOR_APP_QR, RULE_PET, RULE_SMILE, RULE_TIE`.
- Her düğümde en çok 4 choice (motor "TEKLİFİ SUN" ve çay için yer açar). Terminal nextNodeId: `END_APPROVE | END_REJECT | END_WALKOUT | END_STAY` (END_STAY: diyalog biter, müşteri gişede; karar damgayla).
- ROI senaryoları karar vermez: PROBE'larla istihbarat açar, END_STAY'e düşer; karar OS kodu + damga. `effects.reveals:{ roi?:'SAGLAM'|'BATIK', collateral?:0..1, explanation?:string }` Panel B'ye akar.
- `RoiSpec = { scenarioId, fraud:bool, name, gender, look:{...kısmi}, amount, term, declaredIncome, trueIncome, debt, score, collateral, flexibility, employer, purpose, greeting, ledger:[...], notes:[...], evidence:[EvidenceDef], reward, citationText }`. Sayılar DD tablosu; sağlam olanlarda: beyan gelirle DTI > .55, gerçek gelirle tablodaki karşı teklif DTI <= .42.
- `templates`: DD §4.2 havuzu: `{ purposeAsk:[..], purposeAnswer:{[purpose]:..}|fn yok, incomeAsk, incomeAnswer, confront, confrontReply, counterOffer, counterAccept, counterHaggleAmount, counterHaggleTerm, counterReject, upsellOffer, upsellAccept, upsellReject, tea, teaReply, stall, stallReply, walkout, impatient, tense, bribeTake, bribePush }` — her biri metin dizisi; yer tutucular `{istenen} {onerilen} {vade} {taksit} {urun} {pazarlikTutar} {pazarlikVade} {amac} {kanit}`.

## 15. Gişe DOM (index.html hazır) ve CSS

`#stage` 1280x720: `#topbar` 40 · sol sütun 500: `#booth` y40 500x300 · `#dialogue` y340 500x176 · `#pc` y516 500x140 · `#desk` x500 y40 780x616 (`#desk-surface` tümü) · `#dock` y656 1280x64.
- `#dialogue` > `#mood` (`.mood-label`, `.mood-bar > i`, `[data-mood]`) + `#choices` (2x2 ızgara `button.choice[data-cat=PROBE|COUNTER|UPSELL|SPECIAL|DECISION]` > `.ch-icon`, `.ch-label`, `.ch-tag`; `.locked`). 65 karakter 2 satıra sığar.
- `#customer[data-mood]`: IMPATIENT hafif, TENSE mikro titreme + `#booth[data-mood=TENSE]` kırmızı nabız.
- `#pc` düğme: solda `.pc-art` (Art.pc()), sağda `#pc-status` satırları `.pc-line(.mail|.credit|.code|.fx|.idle)`, `.pc-cta`.
- `#dock` > `.dock-group` (aralarında ayraç) > `button.dock-btn` (`.di` ikon canvas + `b` + `kbd`), `#dock-code(.ready|.offer|.reject|.invalid|.need)`. ONAYLA/REDDET mevcut `.stamp` görünümünü kompakt taşır.
- `#calculator` (dock üstünde 220x290, sürüklenmez): `.calc-out`, `.calc-keys > button`.
- `#rulebook` artık x0 y340 500x316; içinde `.rb-tabs > button`, `#rulebook-body`.
- Üst çubuk fraksiyon rozeti: koyu zemin üstünde açık, kalın, ≥13px; JAH turuncu, YGC camgöbeği, YÖN mor; WCAG ≥ 4.5. `#hud-rules` "⚖ 2 GENELGE" düğmesi. İhtar `●○○`.
- Kalkanlar: `#tools, #crt, #tabs, .pane, #faction-panel, .event-box, .bribe-box, .patience` stilleri silinir.
Art ekleri: `pc()` (~190x130 CRT monitör+klavye), `icon(name)` 32x32 (`doc_scanner customer_crm ledger_audit obruk_mail vault_accounting obruk_notes credit_engine faction_net fx_market compliance_db os rules uv calc tidy security lock`), `incomeDoc(doc)` `.doc.doc-income` 270x230, `banknote` `cur` desteği, `slip` döviz satırları (İŞLEM, MİKTAR, KUR, TOPLAM) ve kredi VADE satırı; slip yüksekliği içerikle 330-360. Belgelerin `.tc-link`'i kalır (tıklayınca OS panosuna kopyalanır).

## 16. ObrukOS DOM ve class'ları (obrukos.css; kabuk `#os` 1280x720, z-index 650)

OS §1 token'ları `#os` içinde CSS değişkeni. Sınıflar:
- Kabuk: `#os-icons` (84px) > `button.os-icon[data-app](.open|.locked|.new)` > canvas, `.os-icon-label`, `.os-badge(.red|.blue)`; `#os-desktop` (x84 y0 1196x676, ızgara + filigran); `#os-widget` (210px, sağ üst, z 5) > `.osw-row`, `.osw-paused`, `button.osw-link`, `.osw-pop`; `#os-taskbar` (44px, z 9000) > `#os-start`, `#os-tasks > button.os-task(.active|.min)`, `button.os-tool`, `#os-code(.ready|.offer|.reject|.invalid)`, `#os-back`; `#os-startmenu`; `#os-toast`.
- Pencere: `.os-win(.active|.max)` > `.os-title` > `.os-title-text`, `.os-ctl > button`; `.os-body` (kayar).
- İçerik: `.os-tabs > button.os-tab(.active)`; `.os-sec > h4`; `.os-field(.flagged)` > `.osf-k`, `button.osf-v`, `button.os-mini`, `button.os-flag(.on)`; `.os-table > .os-tr(.head|.in|.out|.flagged)` (ızgara sütunları `--cols`); `.os-note(.info|.ok|.warn|.danger)`; `.os-input`; `.os-btn(.primary|.warn|.danger|.info|.ok)`; `.os-meter(.ok|.warn|.danger) > i, .os-mark`; `.os-grid2`, `.os-grid3`; `.os-stat(.ok|.warn|.danger) > span, b`; `.os-range > label, input[type=range], output`; `.os-check`; `button.os-reason(.sel|.proven)`; `.os-list`, `button.os-mail(.unread|.urgent|.sel)`, `.os-mailbody`; `canvas.os-chart`; `.os-evidence(.matched|.crime)`; `.os-fac[data-f]`, `.os-perk(.locked|.open|.cooling)`; `.os-photo`, `.os-sigbox`; `.os-empty`; `.os-503`; `textarea.os-notes`.
Metin ≥ 12px, veri 13-14px, yoğun ama ferah; iki pencere yan yana (%34 + %66) kaydırmadan okunur.

## 17. `FVD.WindowManager` (windowManager.js)

```js
WindowManager.create({ desktop, tasks, scale:()=>number, onChange:()=>void, area:{w:1196,h:676} }) -> wm
wm.register({ id, title, x, y, w, h, icon:()=>HTMLCanvasElement|null, render:(body)=>void })
wm.open(id) focus(id) close(id) minimize(id) toggleTask(id) toggleMax(id) snap(id,'left'|'right') splitCheck(rightId?) cascade() minimizeAll()
wm.closeActive()->bool  wm.activeId()  wm.visible()->ids  wm.isOpen(id)  wm.body(id)  wm.refresh(id?)  // açık pencereyi yeniden çizer, scrollTop ve odak korunur
wm.state  // OS §7: { topZ, maxVisibleWindows:4, snapMode, windows:{[id]:{id,title,isOpen,isMinimized,isMaximized,x,y,w,h,zIndex}} }
```
OS §1.4 birebir: yalnız başlıktan sürükleme (ölçek hesaba katılır), sınırlar (desktop'a göre `0<=top<=h-36`, `left>=0`, başlığın en az 80px'i görünür), 5. pencerede en eski odaklı (doc_scanner hariç) küçülür, çift tık max. `splitCheck`: doc_scanner %34 sol, aktif (ya da ekstre) %66 sağ. Kapanıp açılan pencere konumunu korur. Saf durum mantığı DOM'suz test edilebilir olsun (`WindowManager.logic`).

## 18. Ses ekleri

`osOpen osClose copy flag match code tension sigh parrot tap phone hello` (`match`: kanıt eşleşti; `code`: kod üretildi mührü; `parrot`: "CİYAK"; `tap`: parmak tıklatma). DD'deki `sfx_*` adları için `Audio.alias` haritası: sfx_glass_crack→glass, sfx_slipper_slap→slap, sfx_parrot(_squawk)→parrot, sfx_cash→cash, sfx_tension→tension; `play` bunları da kabul eder.

## 19. QA sonrası kararlar (Faz 2.5)

- Günün ilk sıradan hatası **sözlü uyarıdır** (ihtar ve ceza yok). Kodsuz damga, tekrarlanan yanlış gerekçe, soygun, zarf denetimi, gün sonu denetimi ve batık kredi doğrudan ihtardır. Art arda 6 hatasız işlem bir ihtar siler; gün sonu silme kuralı aynen sürer.
- HATA 503 altındaki müşteride kod aranmaz; yalnız ağdan görülebilen hatalar memura yazılmaz. Kur, gişedeki genelge defterinde kâğıt bülten olarak görünür.
- Sessiz ihbar yalnız CRIME kanıtıyla açılır. Onay sözü veren diyalogdan sonra yalnız ONAYLA basılabilir. Yeni kod üretmek süren pazarlığı düşürür.
- Karşı teklif, talebin aynısıysa üretilemez; teklif primlerindeki tutar payı tavanlıdır (60 / 80 ₺K). Sonsuz modda giderler `Finance.inflation` ile çarpılır.

## 20. ObrukOS kabuğu, ikinci tur (OBRUK_OS_SPEC §1.2-1.5 güncel hâli)

Bu bölüm 15-18'deki çelişen satırların yerine geçer.
- **DOM:** Gişe katmanının tamamı ve faks `#gise` içindedir; yaklaşma animasyonu bu kutuyu ölçekler. `#crt-dark` (z 640, OS'un altı) ve `#crt-fx` (z 660, çizgi + scanline + parlama, girdiyi kapatır) yalnız geçişte görünür.
- **Geçiş:** `main.js` → `openOs` 180 + 220 ms, `exitOs` 130 + 130 ms. Motor açılışın ilk anında durur, kapanışın son anında akar. `isTransitioning` sırasında klavye ve fare kilitlidir. `html.reduced-motion` varsa animasyonsuz geçilir.
- **Masaüstü:** `#os-icons` `#os-desktop` içinde (z 2), `grid-auto-flow: column`. `#os-desktop` 1280x676, sol kenar 0. Yeni uygulama `OSLogic.APPS`'a tek kayıttır: `{ id, title, label, day, net?, win:[x,y,g,y], render?(body) }`.
- **Görev çubuğu:** Başlat · pencere sekmeleri · `#os-code` (yalnız kod varken; tıklayınca `#os-codecard` özeti) · Gişeye Dön. WindowManager'dan `splitCheck`, `cascade`, `minimizeAll`, `snapMode` ve Alt+S kaldırıldı; başlıktaki ◧ yaslama duruyor.
- **İmza:** `.sig-compare.side|.over` > `.sig-sheet.reg` (mavi) + `.sig-sheet.scan` (kırmızı).
- **Ses:** `osOpen/osClose` yerine `crtOn/crtOff` (`sfx_crt_power_on/off`).

---

# FAZ 2.8 — Diegetik HUD, Sıra, OBD, Kasa Odası, Burak Tut

Kaynak: `VAULT_AND_HUD_SPEC.md` (VH), `DIALOGUE_DESIGN.md` §3.5-3.7, `GDD.md` v3.0. Bu bölüm belge çelişkilerini karara bağlar ve 12-20'deki çelişen satırların yerine geçer. Gerçek kişi sınırı (DD §6) aynen geçerlidir.

| Dosya | Sahibi |
|---|---|
| `index.html`, `js/main.js`, `js/engine.js`, `js/vaultRoom.js`, `js/dialogueEngine.js`, `js/osLogic.js`, `js/obrukOS.js`, `js/finance.js`, `tools/*`, `assets/portraits` | ana ajan |
| `js/content.js`, `js/data/dialogues.js` | gameplay-content-agent |
| `js/art.js`, `css/style.css`, `css/vault.css` | pixel-art-ui-agent |
| `js/audio.js` | audio-juice-agent |

## 21. Para ölçeği

- Her yerde birim `OBD`, her zaman sonda: `42.650 OBD`. `₺K`, `₺`, `TL` hiçbir görünür metinde kalmaz. `formatTL` (ve iç `formatK`) → `num(n) + ' OBD'`.
- **Müşteri/kredi tutarları sayıca aynı kalır** (90.000, 500.000…), yalnız birim değişir. Asgari ücret 40.000: prosedürel gelirler en az 40.000 olur (kredi gelirden türediği için ölçeklenir). DD tablosundaki asgari altı ROI beyanları kalır, metin bunu "asgarinin altında / yarım gün yazdırmış" diye açıklar.
- **Kişisel ekonomi x50:** `ECON = { startCash:25000, salary:18000, bonus:1250, complexBonus:3000, countBonus:500, securityReward:12000, fines:[0,6000,10000], robberyFine:20000, auditFine:10000, auditChance:.5, teaCost:60, teaMax:3, dessertCost:250, wrongReasonFine:7500, badLoanRate:.2, badLoanCap:30000, lostRoi:2500, countDiffCap:20000 }`. Diyalog/mail `cash`, `bankProfit`, giderler (Kira 240 → 12.000), rüşvet, `GLASS` (15.000 / 3.000) ve yükseltmeler x50 (12.000-18.000). Tatlı −250, çay −60. DD'deki "+150 OBD prim" gibi eski ölçekli primler de x50'dir (7.500).
- Yeni yükseltme: `{ id:'proSayac', name:'Pro Para Sayma Makinesi', cost:16000 }`.
- **Döviz kodu `OBD` artık yerli paradır.** Yabancı `OBD` yerine **`LAV` (Lav Doları)** gelir: `LAV, EUK, MAG`. `rules.fxNow`, `getFx`, `Note.cur`, Art renkleri hepsi.

## 22. Nakit verisi (content.js)

```js
Note += { count: 1 | 100, short?: n }       // count 100: bir deste. short: destede eksik yaprak (yalnız makine bulur). Döviz banknotu count 1.
Slip += { cashOut: number|null }            // müşteriye elden verilecek nakit. cekme: === amount
Customer += { ticket: { no:null|number, label:string|null }, coin: null | { rounded:number }, vaultLines: null }
```
- `yatirma`: `amount` = Σ value×(count) (short hariç nominal). 2-5 parça: 1-3 deste + 1-3 tekli. Kupürler yalnız 200/100/50/20/10. Tutar 5.000-130.000.
- `cekme`: tutar 5.000-130.000, 10'un katı, açgözlü parça sayısı (deste+tekli) ≤ 10. Örnek 12.400, 62.850.
- **Yeni hata `EKSIK`** (yatırma, Gün 1'den): bir destede `short` 1-5 yaprak. Metin: "Destede 100 değil 97 yaprak çıktı." accept `['red']`. Kanıt: `count.result` (1, HIGH, reasonId null). Genelge maddesi + ipucu: desteyi arkada saydır. `SAHTE_PARA`'da sahte olan not deste de olabilir (tamamı UV'de sahte görünür).
- **Bozuk talep (DD §3.7):** müşterilerin genelinde %2 (±0,3; özel karakter/gün planı yuvaları dışında dağıt). `cekme`, hatasız, `amount % 10` 1-9; `coin.rounded` = en yakın 10 (5'te aşağı); `slip.cashOut = amount`. `scenarioId:'coin'`: tek SPECIAL şık (bilgilendir + yuvarla) `effects.roundCash:true` → END_STAY, müşteri homurdanıp kabul eder.
- **Özel karakterlerin kredileri kısmen elden ödenir** (kasa olayları yaşansın): `cashOut` Burhi 12.600, Swaggy 25.000, SwaggyFakir 10.000, Alper 48.000, Burak 24.000; Jahrein çekmesi `amount`. Fişte "ELDEN" satırı, karşılamada/diyalogda bir yerde sözü geçsin. Prosedürel kredilerde null.
- `ticket`: normalde `{no:null}` (motor doğru numarayı yazar). Alper `{no:-7}` (motor: sıradan 7 eski) ve label "ESKİ FİŞ"; Swaggy `{no:0, label:'ARKA KAPI'}`; soyguncu normal fişle gelir.
- `EKSIK`/`SAHTE` dışında **`citation` yeni tür `sayim`**: `{ diff, target, coinAsked:bool }`: "Müşteriye 200 OBD eksik/fazla teslim edildi"; coinAsked ise "5 ve 1 OBD bankadan çekilemez; bilgi vermeden yuvarladınız."
- `special` id'lerine `burak` eklenir (Gün 2, index 6; sonsuzda diğerleriyle aynı havuz). `story.met.burak`, `story.burakReturnDay === day` → `scenarioId:'burak_return'` (hatasız küçük nakit yatırma + ev hediyesi teşekkürü). Kimlik no `90404040409`, sprite `burak_tut`, turuncu çizgili gömlek, halka küpe.
- `rehber` ve genelgeye "Nakit çekme / yatırma: kasa odası" adımları; ipuçları yeni arayüze göre (çekmece D, kasa S, masadaki fener/klasör).

## 23. Diyalog ekleri (dialogues.js)

- `effects` += `roundCash:true`, `acceptBonus:0..1` (Burak'ı sakinleştirme 0.20: o müşterinin bütün teklif şansına eklenir). `setFlags` += `FLAG_BURAK_THANKS` (2 gün sonra dönüş).
- Senaryolar: `burak`, `burak_return`, `coin`. Burak DD §3.6 birebir; 1A ve 1B'den diğer şıklara dönülür. Sakinleştirme şıkkı her düğümde bir kez açık kalsın. "Takıntı" sağlık diliyle değil, sevimli ev sevdası olarak yazılır.
- Alper NODE 0 yeni replik (DD §3.5). Jahrein girişinde "Siz benim sıra beklemeyi sevmediğimi bilmiyor musunuz?!" geçer. Swaggy "arkada ekip bekliyor, hızlı geçtik".
- `Content.VAULT_LINES = { burhi:[…≥3], alper:[…], jahrein:[…], swaggy:[…], swaggyFakir:[…], burak:[…], genel:[…≥5] }`: arkadayken duyulan sözler; ilk öğe VH §5'teki replik. ≤ 70 karakter.

## 24. Motor ve kasa (ana ajan)

- `state.queueNo` her gün 0'dan başlar, `callNext` +1. `customer.ticketNo`, `ticketLabel` motorca yazılır.
- `state.inVault`; `goVault()/leaveVault()`. Kasadayken saat, sabır x0.65; makine gerçek zamanlı. Soygun notu varken arkaya dönülmez. Kasadayken damga, zil ve OS kapalı.
- Nakit gerektiren onayda tepsi boşsa önce uyarı, ısrarda 0 teslim sayılır. Fark: `min(|fark|, countDiffCap)` kesinti + ihtar (`sayim`). Tam teslim: `countBonus`. Sayılmış yatırma: `countBonus`.

## 25. Gişe DOM/CSS (index.html hazır; VH §1)

`#stage` 1280x720: `#topbar` 0,0 1280x36 · `#booth` 0,36 500x405 · `#choices` 0,441 500x112 (müşteri varken 1-4 şık, 2 sütun; açılış `opening` animasyonu; `.hidden`) · `#pc-shelf` 0,441 500x251 (ahşap/duvar zemini; şıklar üstünü örter), `#pc` onun içinde 0,112 500x139 · `#desk` 500,36 780x656, içinde `#desk-surface` 780x568 ve altta `#desk-items` 88 px raf · `#btn-vault.turn-strip` 0,692 1280x28 · `#rulebook` 0,300 500x392 z 45 (kâğıt klasör) · `#calculator` 510,300 220x290 z 40 · `#fax` 675,36 z 500 · `#hud-card` sağ üst 0,36 330 px z 520.
- Üst bar tek ince koyu şerit; kutu kutu değil, ayraçlı düz metin.
- `#booth`: portre büyür (`#customer` ~300x300, zeminle/tezgâhla birleşir), balon portrenin sağında/üstünde, 160 karakter sığar. `#queue-led` üst arka duvarda LED pano: içeriği `Art.queueLed(no)`; balon LED'i örtmesin. `#mood` tezgâh kenarında ince bar, yalnız müşteri varken. `#btn-next` tezgâhta metal zil (`Art.bell()` `.bell` içine).
- `#customer.enter`: soldan yürüyüş 850 ms, `steps`, hafif dikey sekme. `.leave` sağa/sola çıkış 350 ms.
- `#customer.goblin`: `scale(1.45)`, cama yapışık, ağırlık yüz ortada, 2,4 sn sonra JS sınıfı kaldırır (yumuşak dönüş). `#booth.fogged`: ağız hizasında buğu; `.goblin-eyes` parıltısı (`Art.goblinFx()`). Yüz hatları bozulmaz.
- `.desk-item`: gerçek piksel eşya (kutu/çerçeve/düğme görünümü yok), hover'da hafif kalkar ve etiketi çıkar (`::after` content attr(title) değil, `data-item`'a göre kısa ad + tuş); açıkken `.active` (fener yanar: `.uv-on`). İçerik `Art.deskItem(name)`: folder, torch, calc, calendar, panic. `#desk-calendar b` gün, `span` ay-yıl. Panik düğmesi normalde sönük, `.alert` olunca parlar.
- `#drawer`: masanın sağ kenarında, kapalıyken yalnız 26 px dikey kulakçık; `.open` ile 200 px gövde kayar (transform, 220 ms). `.pinned`. `#code-badge(.ready|.offer|.reject|.invalid|.need|.cash)` = `<b>`+`<small>`. Damgalar fiziksel görünür.
- `#desk-surface` belgeleri: `.doc-ticket` (`Art.ticket(no,label)` ~110x70 küçük sıra fişi), `Art.bundle(note)` `.doc.doc-bundle` ~210x110 (kâğıt bantlı 100'lük deste, `200 × 100`, UV katmanı banknot gibi), `Art.cashBag(total)` `.doc.doc-bag` (teslimat poşeti, tutar etiketi). Banknot değerleri 10/20/50/100/200 OBD, renkleri ayrı.
- Eski `#dock*`, `.tb-brand`, `#hud-rules`, `#dialogue`, `#booth-actions` stilleri silinir; `.dock-btn` yok.

## 26. Kasa odası DOM/CSS (`css/vault.css`; DOM'u `vaultRoom.js` kurar)

`#vault` 0,0 1280x720 z 630, arka plan `Art.vaultScene()` (çelik kasa odası, müşteri görünmez).
```
#vault > .vt-bar(36px) > .vt-cell*(GÜN, SAAT) .vt-goal .vt-tray .vt-left(.ok|.over) .vt-mood(bar)   
 .vt-shelf (sol 0,36 640x656) > h3 + .vt-bundles > button.vt-bundle[data-d] (5 raf gözü: Art.vaultBundle(d) + b "200 × 100" + small "20.000 OBD" + em stok)
      + h3 + .vt-singles > button.vt-single[data-d] (5 göz: Art.vaultNote(d) + b "+200" + em stok) + .vt-stock
 .vt-bench (sağ 640,36 640x656) > .vt-machine(.idle|.running|.jam|.fake|.done|.pro) > .vt-machine-art (Art.counterMachine(pro)) .vt-screen (LED, yeşil/kırmızı) .vt-hopper (hazne içeriği chip'leri button.vt-chip) .vt-notes-fx (akan banknotlar) .vt-actions > button.vt-btn(.primary|.warn|.danger)
      + .vt-traybox > h3 .vt-tray-art (Art.cashTray()) .vt-chips .vt-actions
 .vt-voice(.show)      arkadan gelen söz balonu, alt ortada, konuşan görünmez
 button.turn-strip     28px alt şerit
```
Geçiş: `#gise` ve `#vault` 300 ms yatay kayar/döner (JS, WAAPI). `.vt-machine.running` titreşir; `.jam` kırmızı yanıp söner; `.fake` ekranı `BEEP! SAHTE!`.
Art ekleri: yukarıdakiler + `goblinFx() bell() queueLed(no)`.

## 27. Ses (VH §5 + §2)

`queueDing footsteps cashCounter(uzunluk: play('cashCounter') ~1.4 sn; 'cashCounterPro' ~0.7 sn) machineJam fakeBeep neckBreath glassThud bundle(deste konması) turn(arkaya dönüş) drawer shout`. Alias: `sfx_queue_ding sfx_footsteps sfx_cash_counter sfx_machine_jam sfx_fake_beep sfx_neck_breath sfx_glass_thud sfx_shout_cue`.

## 28. QA sonrası kararlar (Faz 2.8)

- Konuşmada verilen ret (`FORCE_REJECT`) yalnız REDDET ile kapanır; kod gerekmez. Onay sözü yalnız ONAYLA ile.
- Yanlış teslimde prim ve "doğru işlem" sayılmaz. Art arda **4** temiz işlem bir ihtar siler.
- Desteli yatırma sayılmadan onaylanırsa önce bir kez uyarılır. Makine çalıştırmadan kasaya girip çıkmak sabrı tazelemez.
- Hesap makinesi açıkken rakam ve işlem tuşları ona gider (1/2/3 damga basmaz).
- Kasadayken faks gelirse oyuncu öne döndürülür. Müşteri giderse de öyle.

## 29. v0.28: dokunsal para ve damga (22, 24 ve 26'yı bu bölüm günceller)

- **Sürüm:** tek sabit `GAME_VERSION` (content.js, `FVD.GAME_VERSION`). Küçük +0.01, orta-büyük +0.10, büyük +1.00. Menü sağ alt, gişe sağ alt (`#build-tag`), ObrukOS masaüstü (`#os-build`) ve Başlat menüsü.
- **Para görselleri:** `assets/currency/{note,bundle,stack,band}_{10,20,50,100,200}.png`; kaynak `src/*.jpg`, üreten `tools/crop-currency.js`. `stack` (bandı sökülmüş) ve `band` (kopan bant) verilen görsellerden türetilir. `Art.money(tür, değer)`, `Art.pile(değer, adet, bantlı)`, `Art.paperBag(yığınlar)`. Döviz banknotu prosedürel kalır. UV katmanı görselin üstüne biner, destede paralelkenara kırpılır.
- **`Note.count`:** 1, 2-99 (tutam) ya da 100 (deste).
- **`FVD.Vault`:** tezgâhta yığınlar `{ id, d, n, banded, counted, own, fake (sahte yaprak sayısı, oyuncuya sızmaz), x, y }`. İşlemler `take, putBack, unband, merge, feed, band, drop, unbag, unjam` → `{ ok, reason }`. Kurallar: bantlı deste makineye girmez; sayılmamış para bantlanmaz ve poşete girmez; 100 yaprak bantsız poşete girmez, 100'den az banda gerek duymaz; müşterinin parası rafa/poşete gitmez. Makine çalışırken bırakılan yığın sıraya girer. Sayım en çok 100'lük yığınlar çıkarır.
- **Sabır:** kasada iş ilerledikçe (ilk besleme, ilk sayım, ilk bant, ilk poşet; bant sökme müşteri başına en çok 8 kez) kendiliğinden düşme sıfırlanır; yalnız arkadan bağırmalar düşürür.
- **Kısmi sahte (DD §3.9):** UV ya da Pro makine → `customer.partial = { total, fake, real, answer }`, `FLAG_PARTIAL_COUNTERFEIT`, şık `partial`. Cevap %65 `durust` (fiş düzelir, sahteye el konur, ONAYLA'da +`cleanBonus`), %20 `vazgecti` (REDDET), %15 `dolandirici` (zarf; GÜVENLİK `fraudReward`, zarfla onay +30 denetim riski). Paranın tamamı sahteyse şık çıkmaz. Standart makine sahteyi bildirmez.
- **Damga:** `holdStamp(kind)` imlece takar; yalnız `.doc-slip` (soygunda not) işlemi bitirir. Masaya basış `.desk-ink` bırakır (gün boyu, en çok 12), başka belgeye basış iz bırakır. Sağ tık, ESC, aynı tuş ya da kasa/ObrukOS'a geçiş damgayı bırakır. Motor engellerse mürekkep değmez, damga elde kalır.
- **Diyalogla verilen karar** artık kendiliğinden damgalanmaz: `engine.spoken()` ('onay' | 'red'), `spoken` olayı, karşı damga kilitli; geriye yalnız damga kaldıysa sabır donar. Onay sözü tutulmadan müşteri giderse diyalogdan kazanılan para geri alınır.

## 30. v0.38: ObrukOS v2.0, el yapımı kadro, diyalog bankası (`OBRUK_OS_V2_APPS.md`)

**Script sırası:** finance, art, audio, data/dialogues, data/castPool, data/customerDialogues, customerPool, market, bankOps, career, content, dialogueEngine, osLogic, vaultRoom, engine, windowManager, osApps2, obrukOS, main. DOM'a yalnız art, audio, windowManager, osApps2, obrukOS, main ve `VaultRoom` dokunur.

- **Kadro (`js/data/castPool.js`):** `FVD.CAST_CATALOG`. Yeni karakter: jpg'yi `assets/cast/src/<id>.jpg` olarak koy, `node tools/crop-cast.js <id>`, kataloğa tek obje. Portre yolları id'den türer. İsteğe bağlı alanlar: `islemTypes`, `girisTypes`, `noTie`, `short`. Kırpma ayarı `tools/crop-cast.json` (özel ayar gerekirse id ile).
- **Etiketler:** `visualTags` değiştirilmez. Kıyafet genelgesi kurala uyan kişiyi seçer; KRAVAT gününde kravatsız temiz müşteri `look.rentTie` ile kiralık kravat takar (portrenin üstüne ayrı çizilir). Uygun yüz kalmadıysa müşteri krediye değil nakit işine gelir.
- **Torbalar (`js/customerPool.js`, `engine.pool`):** koşu boyunca yaşar. Yüz torbası bitmeden tekrar yok, tur sınırında en az 8 kişi ara. Replik torbası kategori başınadır; `RULES` işlemle çelişen repliği eler, `ADAPT` ve `withLoan` tutarı fişe uydurur (banka metni değişmez). Söz %35 imza (o turda söylenmediyse), %65 banka. Replik istendiğinde çekilir (`customer.talk`, `customer.replies`).
- **Banka (`js/data/customerDialogues.js`):** `node tools/import-dialogues.js` üretir ve imza repliklerini katalogla karşılaştırır. `CEK_VE_SENET` hazır bekler: çek işlemi oyunda henüz yok.
- **Konuşma:** `customer.greeting` selam, `customer.business` 4,2 sn sonra gelen asıl istek.
- **Yeni işlem türleri:** `yatirim` (gün 2, `customer.invest = { profile, days, cash }`), `donus` (vade ziyareti, `customer.portfolio`), `vergi` (gün 5, `customer.bill`), `kasa` (gün 6, `customer.box`), sıradan `yapilandirma` (gün 7). Kodlar: `INVEST` OBR-YAT, `TAX` OBR-VER, `SAFE` OBR-KAS; yapılandırma artık OBR-KRD.
- **Borsa (`js/market.js`, `engine.market`):** gün başında dünün kapanışı işlenir, vadesi gelenler sonuçlanır (`settle`). Şube baskını §4.2 formülüne göredir: zarar > %15 ve risk aşımı ≥ 20. Baskının ihtarı ve tazminatı müşteri gişeden ayrılınca kesilir. Dönenler sıranın önüne, birer atlayarak girer; yetişmezse ertesi gün gelir. Açık portföyü olan yüz sıraya girmez.
- **Haber:** `impact` gerçek etkidir (oyuncuya sızmaz), `trust` yalnız VIP Terminal'de görünür. Alper ya da Alpcan geri çevrilirse son dakika haberi düşer.
- **Poliçe:** `os.createPolicy(id, attach)`. Karşı teklif ve upsell'e gömülürse tek cevap, ötekilerde gişede ayrı soru. Aynı müşteriye aynı poliçe bir kez.
- **Vergi:** makbuz tutarı `bill.total` değilse `tahsilat` ihtarı. **Kasa:** `safe.boxes` 4×4, koşu boyunca kalıcı.
- **Kariyer (`js/career.js`):** `localStorage['mor-obruk-kariyer']`, 12 rozet. Motora `store` seçeneğiyle verilir.
- **Mağaza:** 8 yükseltme (`hizliSayac`, `ciftMuhur` eklendi).

## 31. v0.40: kişisel ekonomi, mevsimler, eğitim, gazete, kayıt (`OBRUK_OS_V3_ENDGAME_SPEC.md` §1.1, §2, §3, §4)

**Yeni dosyalar:** `js/lifeMarket.js` (ev kademeleri ve lüks verisi), `js/portfolio.js` (`FVD.Portfolio`), `js/newspaper.js` (`FVD.Newspaper`), `js/saveManager.js` (`FVD.SaveManager`): DOM'suz, career.js'ten önce yüklenir. `js/osApps3.js` (v3 uygulamaları) obrukOS.js'ten önce, `js/tutorial.js` main.js'ten önce. Görünüm `css/v3.css`.

- **Mevsimler (`finance.js`):** `seasonOf(day)` saf fonksiyondur; 4. günden başlar, 3 günde bir döner: HOLIDAY_RUSH, BACK_TO_SCHOOL, DEVALUATION, TAX_MONTH. Sıra, 5/10/15. günlere denk gelsin diye seçildi. `inflation(day)` devalüasyonda ×1,18. Kur, devalüasyonun her günü kalıcı %5 artar. `rules.dtiLimit` okul döneminde 0,38; `Content.dtiLimit(customer, rules)` senaryolu müşteride 0,55 döner.
- **Cover:** gider `inflation(day)`, taban maaş `salaryCover(day) = 1 + (inflation - 1) * 0.95` ile çarpılır.
- **Şahsi portföy (`engine.personal`, `engine.trade`):** fiyat `market.state.prices`. `market.midday()` 12:30'da son dakika haberinin yarısını ve küçük gürültüyü fiyata işler; kapanış kalanını tamamlar, `last` günün tamamıdır. Emirler sabah (`morning`) ve 12:30'da bakılır. Akşam bakiye eksiye düşerse iflastan önce portföy bozdurulur (`cover`).
- **Ev:** kademe 1+ olunca giderlerdeki “Kira” yerine “Ev bakımı” yazılır. Avantajlar birikir. 0. kademede günün kirası geçerlidir.
- **Burak kıskançlığı:** `story.burakEnvyDay`, senaryo `burak_envy`. `RETURNS` artık dizidir; `late: true` olan gün geçse de gelir.
- **Kayıt:** `engine.snapshot()` yalnız `brief` evresinde çalışır, sabahın görüntüsüdür; `restore(data)` eksik alanları varsayılanla doldurur. Yeni durum alanı eklemek için `state` başlangıcına yazmak yeter. Koşu bitince otomatik kayıt silinir, slotlar kalır. Kariyer artık `obruk_meta.career` içindedir; eski `mor-obruk-kariyer` ilk açılışta taşınır.
- **Eğitim:** `tutorial.event(tip, veri)` motor olaylarını dinler, `frame()` halkayı yerleştirir. İlk müşteri `world.tutorial` ile gelir: temiz, 20.000 OBD, sabrı azalmaz.
- **Olaylar:** `PERSONAL_ORDER_FILLED`, `LIFE_TIER_UPGRADED`, `SEASON_CHANGED`, `GAME_SAVED`, `marketTick`, `luxury`, `sip`.

## 32. v0.50: şube yönetimi (`OBRUK_OS_V3_ENDGAME_SPEC.md` §1.2-1.4, §5)

**Yeni dosyalar:** `js/branch.js` (`FVD.Branch`: bütün veri ve kurallar, DOM'suz; career.js'ten önce), `js/osApps4.js` (`branch_tree`, `bank_contracts`, `boardroom_app`; toplam 20 uygulama).

- **Durum:** her şey `state.hq` içindedir (`FVD.Branch.blank()`), kayda kendiliğinden girer; YP `state.yp`. Motor `engine.hq` üzerinden konuşur.
- **Ölçüler:** `career.add` sarılıdır: kariyer sayacını artıran her çağrı `hq.bump(key, n)` ile hedef ve kontratları da besler. Ek ölçüler: offers, credit, counts, fx, strikes.
- **Gün akışı:** `hq.morning()` (hedef, teklif, oylama, skandal) `morning` içinde; `hq.evening()` (oy, skandal, boss, kontrat, kâr payı, maaş, arbitraj) `closeBooks` içinde bir kez. Davalardan çıkan ihtar `strike('dava')`.
- **Etkiler:** `hq.has(dal, kademe)`, `hq.staff(id)`, `hq.teaOn(id)`, `hq.mod(anahtar)` ilgili satırlarda sorulur; ayrı etki tablosu yoktur. Çarpanlar: salary, absurd, bonus, drain (kurul kararı, 4 gün).
- **Çift kuyruk:** `hq.overtime` > 0 iken 17:00'de evre `shift` kalır, saat durur; çağrılan her müşteri bir hak düşer, 20 sn boş kalırsa kapanır.
- **Üçüncü ihtar:** `fired()`; %100 hissede ceza + sıfırlama. `strike` önce `hq.pardon()` sorar (stajyer affı, İhtar Sigortası).
- **Boss:** `FVD.Branch.bossOf(day)` saf fonksiyondur, her 5 günde bir döner. Üreteç müşteri karışımını, `getDay` devalüasyon mesajını buradan alır.
- **Miras:** `over` olayı `legacy` ve `runId` taşır; main.js farkı `obruk_meta`ya yazar, aynı koşu iki kez miras bırakmaz. Dükkân yeni kariyer ekranındadır.
- **Çay molası:** 12:30'da `hq.tea.due`; gişe boşalınca `openTea()` → `drinkTea(ids)`.
- **Olaylar:** `UPGRADE_NODE_BOUGHT`, `GOAL_COMPLETED`, `CONTRACT_SETTLED`, `EQUITY_PURCHASED`, `SCANDAL_TRIGGERED`, `TEA_BREAK_OPENED`, `voteResult`, `bossResult`, `ownerSaved`, `assisted`, `guarded`, `overtime`, `billWarning`.

## 33. v0.60: ses kimliği ve ambiyans (`OBRUK_OS_V3_ENDGAME_SPEC.md` §6)

- **Mırıltı:** `Audio.playVoiceBlip(profil)`; dokuz profil `Audio.VOICES` içinde. `main.js` `typeFrame` metni saniyede 42 harf akıtır, 2-3 harfte bir çağırır. Profil `voiceOf(customer)`: özel karakter kendi sesi, kadro kişiliğine göre (PARANOID/SHADY, SWEET/CALM, CHAOTIC/ARROGANT). Yazılmamış harfler `.untyped` ile yer tutar; `#bubble-text.textContent` her an metnin tamamıdır. Baloncuğa tıklamak metni tamamlar. Hareket efektleri kapalıyken metin bir anda gelir, mırıltı yoktur. `erlik` profili hazırdır, karakter henüz oyunda değildir.
- **Ambiyans:** `setAmbience(bool)` mesaiyle açılıp kapanır, `setMuffled(bool)` arka kasada uğultu süzgecini 180'den 95 Hz'e indirir. Veri yolu kazancı 0,028. Ses kapatma ikisini de susturur; menüdeki “Mırıltı ve Ambiyans” ayrı bir tercihtir (`mor-obruk-ambiyans`).
- **Efektler:** `sfx_newspaper_flip`, `sfx_stop_loss_trigger`, `sfx_upgrade_buy`, `sfx_tea_sip`, `sfx_scandal_gavel`.
- **Olay:** `TUTORIAL_STEP_DONE` { step }.
