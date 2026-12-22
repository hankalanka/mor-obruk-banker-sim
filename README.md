# Mor Obruk Banker Sim

*Papers, Please* tarzında, 2D Pixel Art, modern-distopik ve kara mizahlı tek oyunculu bankacı simülasyonu (`ObrukOS` + Arka Kasa & Para Sayma Odası + `200 OBD` hiperenflasyon ekonomisi).

- **Güncel Sürüm:** `v0.50`
- **Çalıştırma:** `index.html` dosyasını modern bir tarayıcıda doğrudan açın (bundler/sunucu gerektirmez).
- **Lisans:** All Rights Reserved — bkz. [LICENSE](LICENSE).

## Versiyonlama ve GitHub Push Politikası

| Güncelleme Tipi | Artış | Git / GitHub Kuralı |
| :--- | :---: | :--- |
| **Büyük Sürüm** | `+1.0` | Yerelde `git commit` + `git tag vX.Y` + GitHub'a (`origin main` ve tag) **PUSH ET** |
| **Orta-Büyük Güncelleme** | `+0.1` | Yerelde `git commit` + `git tag vX.YY` + GitHub'a (`origin main` ve tag) **PUSH ET** |
| **Küçük Yama** | `+0.01` | **Yalnızca yerelde `git commit`** — GitHub'a push **ETME** |
| **Mikro Hata Düzeltmesi** | `+0.001` | **Yalnızca yerelde `git commit`** — GitHub'a push **ETME** |

Küçük (`+0.01` / `+0.001`) düzeltmeler bir sonraki **`+0.1`** veya **`+1.0`** sürümüne ulaşıldığında toplu olarak GitHub'a pushlanır.

## Proje Dokümanları

- `GDD.md` — Ana Oyun Tasarım Dokümanı
- `OBRUK_OS_SPEC.md` — Çok pencereli `ObrukOS` teknik ve UX şartnamesi
- `DIALOGUE_DESIGN.md` — Karşılıklı diyalog, karşı teklif, upsell ve karakter senaryoları
- `VAULT_AND_HUD_SPEC.md` — Diegetik HUD, sıra sistemi, `200 OBD` desteleri ve arka kasa şartnamesi
- `OBRUK_OS_V2_APPS.md` — ObrukOS v2.0 (6 yeni uygulama) ve el yapımı müşteri kadrosu
- `CUSTOMER_DIALOGUES_1000.md` — 1.050 genel + 120 imza replik
- `OBRUK_OS_V3_ENDGAME_SPEC.md` — ObrukOS v3.0: kişisel portföy, emlak, eğitim, gazete, kayıt, şube ağacı, yönetim kurulu, ses
- `ARCHITECTURE.md` — Modül ve kod mimarisi
