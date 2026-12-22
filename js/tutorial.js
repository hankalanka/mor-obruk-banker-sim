/* MOR OBRUK BANKASI — etkileşimli 1. gün eğitimi: 7 adım, vurgulu halka, yön oku (OBRUK_OS_V3_ENDGAME_SPEC §3) */
(function () {
  'use strict';
  const FVD = globalThis.FVD;
  const LAST = 6;

  /* host: { stage, scale(), game(), os(), busy(), overlayOpen(), onStep(no), onDone(skipped) } */
  function create(host) {
    const root = document.createElement('div'), ring = document.createElement('div'), arrow = document.createElement('div'), card = document.createElement('div');
    const step = document.createElement('b'), text = document.createElement('p'), skip = document.createElement('button');
    root.id = 'tutorial';
    root.className = 'hidden';
    ring.className = 'tut-ring';
    arrow.className = 'tut-arrow';
    card.className = 'tut-card';
    card.setAttribute('role', 'status');
    skip.type = 'button';
    skip.textContent = 'Eğitimi Atla ×';
    skip.addEventListener('click', () => finish(true));
    card.append(step, text, skip);
    root.append(ring, arrow, card);
    host.stage.append(root);
    const q = (sel) => host.stage.querySelector(sel);
    const G = () => host.game(), S = () => G().state, V = () => G().vault;
    let at = -1, shown = '', praised = 0;

    /* Kasa odasında sıradaki iş neyse o gösterilir */
    function vaultStep() {
      const st = V().state, items = st.items, due = G().cashDue();
      if (V().trayTotal() === due) return ['#vault .turn-strip', 'Poşet tamam! S ile öne dön, müşteri seni bekliyor.'];
      if (V().trayTotal() > due) return ['.vt-undo', 'Fazla koydun. Son atılanı çıkar.'];
      if (st.machine === 'jam') return ['.vt-knock', 'Makine sıkıştı. VUR düğmesine bas, alışıktır.'];
      if (st.machine === 'running') return ['.vt-machine', 'Makine sayıyor. Bittiğinde para tezgâha düşer.'];
      const has = (test) => items.find(test);
      if (has((i) => i.counted && i.banded)) return ['.vt-bag', 'Bantladığın desteyi tutup kâğıt poşete sürükle.'];
      if (has((i) => i.counted && !i.banded && i.n >= 100)) return ['.vt-tape', 'KAĞIT BANT’ı tutup sayılan destenin üstüne sürükle.'];
      if (has((i) => i.counted)) return ['.vt-bag', 'Sayılan parayı kâğıt poşete sürükle.'];
      if (has((i) => i.banded)) return ['.vt-item .vt-band', 'Destenin bandını basılı tut ve çek.'];
      if (items.length) return ['.vt-machine', 'Açık desteyi para sayma makinesine sürükle.'];
      return ['.vt-slot[data-kind="b"][data-d="200"]', '200’lük desteye tıkla: 100 yaprak × 200 = tam 20.000 OBD.'];
    }
    const STEPS = [
      { event: 'customer', at: () => ['#btn-next', 'Zile bas ve günün ilk müşterisini gişeye çağır. (Boşluk)'] },
      { event: 'uvScanned', at: () => ['#btn-uv', 'Kimlik tarihini ve iki imzayı karşılaştır; sonra UV feneriyle (U) belgeleri tara.'] },
      { event: 'OS_OPENED', at: () => ['#pc', 'ObrukPC’ye tıkla veya TAB bas. Bilgisayardayken zaman DURUR!'] },
      {
        done: () => host.os().checked(),
        at() {
          if (!S().pausedByOS) return ['#pc', 'ObrukPC’ye geri dön (TAB): bakiyeyi henüz doğrulamadın.'];
          if (host.os().wm.isOpen('customer_crm')) return q('#os .os-mini[title="Sicilde sorgula"]') ? ['#os .os-mini[title="Sicilde sorgula"]', 'Kimlik No’nun yanındaki 🔍 simgesine bas: müşterinin sicili açılsın.'] : ['#os-icons [data-app="doc_scanner"]', 'Evraklar’ı aç, Kimlik No’nun yanındaki 🔍 simgesine bas.'];
          return ['#os-icons [data-app="customer_crm"]', 'Profil & Sicil’i aç. Bakiyeyi buradan doğrularsın.'];
        }
      },
      {
        done: () => !!G().cashDue() && V().trayTotal() === G().cashDue() && !S().inVault,
        at() {
          if (S().pausedByOS) return ['#os-back', 'Bakiye yetiyor. Şüpheli bir şey görseydin ⚑ ile işaretlerdin. Şimdi gişeye dön (TAB).'];
          return S().inVault ? vaultStep() : ['#btn-vault', 'S ile Arka Kasa’ya geç: 20.000 OBD’lik desteyi çöz, say ve poşete at!'];
        }
      },
      {
        event: 'resolved',
        at() {
          if (S().pausedByOS) return ['#os-back', 'Her şey hazır. Gişeye dön (TAB).'];
          if (S().inVault) return ['#vault .turn-strip', 'Öne dön (S).'];
          if (!q('#stamp-cursor').classList.contains('hidden')) return ['.doc-slip .stamp-zone', 'Damga elinde! Fişin üstüne tıkla.'];
          return q('#drawer').classList.contains('open') ? ['#btn-approve', 'ONAYLA damgasını al (1).'] : ['#drawer-tab', 'Sağdaki damga çekmecesini aç (D) ve ONAYLA’yı fişe bas!'];
        }
      },
      { event: 'report', at: () => (S().phase === 'report' ? ['#overlay .shop', 'Bilançon burada. Kârla yükseltme al; oyun her sabah kendiliğinden kaydedilir.'] : [null, 'Harika! Gerisi sende. Gün sonunda bilançonu görecek, kârla yükseltme alacaksın.']) }
    ];

    function start() { at = 0; praised = 0; shown = ''; }
    function finish(skipped) {
      if (at < 0) return;
      at = -1;
      root.classList.add('hidden');
      host.onDone(!!skipped);
    }
    function next() { host.onStep(at + 1); at += 1; praised = at === LAST ? performance.now() : 0; }
    /* Motor olayları: sıradaki adımın olayı gelince ilerler */
    function event(type, data) {
      if (at < 0) return;
      if (type === 'day' && data.day > 1) return finish(false);
      if (type === 'over') return finish(true);
      if (type === 'resolved') { if (at < LAST) { at = LAST; praised = performance.now(); } return; }     // yol ne olursa olsun ilk müşteri bitti
      if (at < LAST && STEPS[at].event === type) next();
      else if (at === LAST && type === 'report') praised = performance.now();
    }
    function place(node, message) {
      const s = host.scale(), o = host.stage.getBoundingClientRect(), W = 330;
      const r = node && node.getBoundingClientRect();
      ring.classList.toggle('hidden', !r);
      arrow.classList.toggle('hidden', !r);
      card.classList.toggle('free', !r);
      if (!r) { card.style.left = '14px'; card.style.top = '450px'; return; }
      const b = { x: (r.left - o.left) / s - 5, y: (r.top - o.top) / s - 5, w: r.width / s + 10, h: r.height / s + 10 };
      Object.assign(ring.style, { left: b.x + 'px', top: b.y + 'px', width: b.w + 'px', height: b.h + 'px' });
      const H = card.offsetHeight || 120, cx = b.x + b.w / 2, cy = b.y + b.h / 2, clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
      // yer olan ilk yön: üst, alt, sol, sağ
      const side = b.y - H - 34 > 40 ? 'ust' : b.y + b.h + H + 34 < 715 ? 'alt' : b.x - W - 34 > 5 ? 'sol' : 'sag';
      const vertical = side === 'ust' || side === 'alt';
      card.style.left = (vertical ? clamp(cx - W / 2, 8, 1272 - W) : side === 'sol' ? b.x - W - 32 : Math.min(1272 - W, b.x + b.w + 32)) + 'px';
      card.style.top = (vertical ? (side === 'ust' ? b.y - H - 32 : b.y + b.h + 32) : clamp(cy - H / 2, 44, 712 - H)) + 'px';
      arrow.dataset.side = side;
      arrow.style.left = (vertical ? cx - 12 : side === 'sol' ? b.x - 28 : b.x + b.w + 4) + 'px';
      arrow.style.top = (vertical ? (side === 'ust' ? b.y - 28 : b.y + b.h + 4) : cy - 12) + 'px';
      if (message !== shown) card.classList.remove('hidden');
    }
    function frame() {
      if (at < 0) return;
      const def = STEPS[at];
      if (def.done && def.done()) { next(); return; }
      const overlay = host.overlayOpen(), late = at === LAST && performance.now() - praised > (S().phase === 'report' ? 14000 : 8000);
      const hide = (overlay && !(at === LAST && S().phase === 'report')) || (host.busy() && at > 0) || late || S().phase === 'brief' || S().phase === 'menu';
      root.classList.toggle('hidden', hide);
      if (hide) return;
      const [sel, message] = def.at();
      if (message !== shown) { shown = message; step.textContent = 'EĞİTİM ' + (at + 1) + '/' + STEPS.length; text.textContent = message; }
      place(sel ? q(sel) : null, message);
    }
    return { start, finish, event, frame, active: () => at >= 0, step: () => at + 1 };
  }
  FVD.Tutorial = { create };
})();
