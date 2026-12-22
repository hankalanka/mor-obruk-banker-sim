/* MOR OBRUK BANKASI — arka kasa ve para sayma odası (VAULT_AND_HUD_SPEC §4).
   FVD.Vault: DOM'suz kasa mantığı (engine.js kullanır). FVD.VaultRoom: sürükle-bırak arayüzü.
   Akış: raftan sürükle -> bandı sök -> makinede say -> 100'lükleri bantla -> kâğıt poşete at. */
(function () {
  'use strict';
  const FVD = (globalThis.FVD = globalThis.FVD || {});

  const DENOMS = [200, 100, 50, 20, 10], BUNDLE = 100;
  const STOCK = { b: { 200: 8, 100: 5, 50: 5, 20: 5, 10: 5 }, s: { 200: 40, 100: 40, 50: 40, 20: 40, 10: 40 } };
  const LOW = { b: 3, s: 12 };                 // altına düşen göz, yeni müşteride tazelenir
  const LOW_200 = 7;                           // en büyük talep 140.000
  const COUNT_SECONDS = 1.5, PRO_FACTOR = 0.5, JAM_CHANCE = 0.15, JAM_CLICKS = 3, FAKE_SECONDS = 1.1, MAX_RIPS = 8;

  const worth = list => list.reduce((t, i) => t + i.d * i.n, 0);

  /* api: { rng, emit, pro():bool, customer() }
     Tezgâhtaki yığın: { id, d, n, banded, counted, own (müşterinin), fake (içindeki sahte yaprak sayısı; oyuncuya gösterilmez), x, y } */
  function create(api) {
    const state = {
      stock: { b: {}, s: {} }, items: [], hopper: [], batch: [], bag: [], fakeTray: [],
      machine: 'idle',                        // idle | running | jam | fake | done
      progress: 0, jamLeft: 0, screen: 0, fakeLeft: 0,
      counted: null                           // müşteri parası: { total, fakes, fakeTotal, real, short }
    };
    let jamAt = null, nextId = 1, laid = false, rips = 0;

    const change = () => api.emit('vault', state);
    const deposit = () => { const c = api.customer(); return c && c.slip && (c.slip.type === 'yatirma' || (c.invest && c.invest.cash)) ? c.notes : null; };
    const busy = () => state.machine === 'running' || state.machine === 'jam' || state.machine === 'fake';
    const find = id => state.items.find(i => i.id === id) || null;
    const remove = it => { state.items = state.items.filter(i => i !== it); };
    const make = o => Object.assign({ id: nextId++, d: 0, n: 0, banded: false, counted: false, own: false, fake: 0, x: null, y: null }, o);
    const no = reason => ({ ok: false, reason });
    const yes = extra => Object.assign({ ok: true }, extra);

    function store(it) {                      // rafa döner; tam 100'lük yığın bantlanıp konur
      state.stock.b[it.d] += Math.floor(it.n / BUNDLE);
      state.stock.s[it.d] += it.n % BUNDLE;
    }
    function reset() {
      Object.assign(state, { items: [], hopper: [], batch: [], bag: [], fakeTray: [], machine: 'idle', progress: 0, jamLeft: 0, screen: 0, fakeLeft: 0, counted: null });
      jamAt = null;
      laid = false;
      rips = 0;
    }
    function startDay() {
      state.stock = { b: Object.assign({}, STOCK.b), s: Object.assign({}, STOCK.s) };
      reset();
    }
    function clear() {                        // müşteri gitti: kasadan çıkan her şey rafa döner
      state.items.concat(state.hopper, state.batch, state.bag).filter(i => !i.own).forEach(store);
      reset();
      change();
    }
    function newCustomer() {
      let filled = false;
      clear();                                // sahipsiz hazırlanan para yeni müşteriye geçmez
      DENOMS.forEach(d => {
        if (state.stock.b[d] < (d === 200 ? LOW_200 : LOW.b)) { state.stock.b[d] = STOCK.b[d]; filled = true; }
        if (state.stock.s[d] < LOW.s) { state.stock.s[d] = STOCK.s[d]; filled = true; }
      });
      if (filled) api.emit('restock');
    }
    /* Müşterinin getirdiği para tezgâha dizilir (odaya ilk girişte) */
    function layOwn() {
      const notes = deposit();
      if (!notes || laid) return;
      laid = true;
      notes.forEach(n => state.items.push(make({ d: n.value, n: (n.count || 1) - (n.short || 0), banded: n.count === BUNDLE, own: true, fake: n.fake ? n.count || 1 : 0 })));
      change();
    }
    /* Kısmi temiz yatırma kabul edildi: sahteler tepsiye, kalanlar olduğu gibi durur */
    function seize() {
      const notes = deposit() || [], was = state.counted;
      const total = notes.reduce((t, n) => t + n.value * ((n.count || 1) - (n.short || 0)), 0);
      state.items = state.items.concat(state.hopper, state.batch).filter(i => !i.own);     // makinedeki kasa parası tezgâha döner
      state.hopper = [];
      state.batch = [];
      if (busy()) state.machine = 'idle';
      state.counted = null;
      laid = false;
      if (was) {
        layOwn();
        state.items.filter(i => i.own).forEach(i => { i.banded = false; i.counted = true; });
        state.counted = { total, fakes: 0, fakeTotal: 0, real: total, short: 0 };
      }
      change();
    }

    function take(kind, d) {                  // raftan ele: 'b' bantlı deste, 's' tek banknot
      if (!(state.stock[kind][d] > 0)) return null;
      state.stock[kind][d] -= 1;
      const it = make({ d, n: kind === 'b' ? BUNDLE : 1, banded: kind === 'b' });
      state.items.push(it);
      change();
      return it;
    }
    function putBack(id) {
      const it = find(id);
      if (!it) return no('yok');
      if (it.own) return no('musteri');
      remove(it);
      store(it);
      change();
      return yes();
    }
    function unband(id) {
      const it = find(id);
      if (!it || !it.banded) return no('yok');
      it.banded = false;
      if (rips++ < MAX_RIPS) api.emit('vaultStep');      // sök-iade ile sabır sonsuza dek tazelenmez
      change();
      return yes();
    }
    function band(id) {
      const it = find(id);
      if (!it) return no('yok');
      if (it.banded) return no('bantli');
      if (it.n < BUNDLE) return no('az');
      if (!it.counted) return no('sayilmadi');
      it.banded = true;
      if (!it.worked) { it.worked = true; api.emit('vaultStep'); }      // bir yığın sabrı bir kez tazeler
      change();
      return yes();
    }
    /* Operasyon dalı 2: sayılmış bütün 100'lükler tek tıkla bantlanır */
    function bandAll() { return state.items.filter(i => i.counted && !i.banded && !i.own && i.n >= BUNDLE).filter(i => band(i.id).ok).length; }
    /* Aynı kupürün açık yığınları birleşir; 100'ü aşan kısım yerinde kalır */
    function merge(fromId, toId) {
      const a = find(fromId), b = find(toId);
      if (!a || !b || a === b || a.banded || b.banded || a.d !== b.d || a.own !== b.own || a.counted !== b.counted || b.n >= BUNDLE) return no('olmaz');
      const moved = Math.min(a.n, BUNDLE - b.n), bad = Math.min(a.fake, moved);
      b.fake += bad;
      a.fake -= bad;
      b.n += moved;
      a.n -= moved;
      if (!a.n) remove(a);
      change();
      return yes({ moved });
    }
    function feed(id) {                       // makinenin haznesine bırak
      const it = find(id);
      if (!it) return no('yok');
      if (it.banded) return no('bantli');
      if (state.machine === 'jam' || state.machine === 'fake') return no('mesgul');
      remove(it);
      state.hopper.push(it);
      if (!it.counted) api.emit('vaultStep');
      if (state.machine !== 'running') start(); else change();
      return yes();
    }
    function start() {
      state.batch = state.hopper;
      state.hopper = [];
      Object.assign(state, { machine: 'running', progress: 0, screen: 0 });
      jamAt = !api.pro() && api.rng() < JAM_CHANCE ? 0.25 + api.rng() * 0.5 : null;
      api.emit('vaultRun', { pro: api.pro() });
      change();
    }
    function next() { if (state.hopper.length) start(); }
    function tick(dt) {
      if (state.machine === 'fake') {
        state.fakeLeft -= dt;
        if (state.fakeLeft <= 0) { state.machine = 'done'; change(); next(); }
        return;
      }
      if (state.machine !== 'running') return;
      state.progress += dt * (api.speed ? api.speed() : 1) / (COUNT_SECONDS * (api.pro() || (api.quick && api.quick()) ? PRO_FACTOR : 1));
      if (jamAt != null && state.progress >= jamAt) {
        jamAt = null;
        state.machine = 'jam';
        state.jamLeft = JAM_CLICKS;
        api.emit('vaultJam');
        change();
        return;
      }
      const total = worth(state.batch);
      state.screen = Math.floor(total * Math.min(1, state.progress) / 10) * 10;
      if (state.progress < 1) { api.emit('vaultCount', state.screen); return; }
      finish(total);
    }
    function finish(total) {
      const batch = state.batch, pro = api.pro(), fresh = batch.some(i => !i.counted), fakes = pro ? batch.filter(i => i.fake).map(i => make({ d: i.d, n: i.fake, own: i.own, fake: i.fake })) : [];
      state.batch = [];
      state.fakeTray = state.fakeTray.concat(fakes);
      // Sayılan para kupür kupür, en çok 100'lük yığınlar hâlinde çıkar
      const groups = new Map();
      batch.forEach(i => {
        const key = i.d + '/' + i.own, g = groups.get(key) || { d: i.d, n: 0, own: i.own, fake: 0 };
        g.n += pro ? i.n - i.fake : i.n;
        if (!pro) g.fake += i.fake;
        groups.set(key, g);
      });
      const out = [];
      Array.from(groups.values()).sort((a, b) => b.d - a.d).forEach(g => {
        for (let left = g.n, bad = g.fake; left > 0;) {
          const n = Math.min(left, BUNDLE), fake = Math.min(bad, n);
          out.push(make({ d: g.d, n, own: g.own, fake, counted: true, fresh: true }));
          left -= n;
          bad -= fake;
        }
      });
      state.items = state.items.concat(out);
      state.screen = total;
      const own = batch.some(i => i.own);
      if (own && !state.counted && !state.items.concat(state.hopper).some(i => i.own && !i.counted)) settle(pro);
      if (fakes.length) {
        state.machine = 'fake';
        state.fakeLeft = FAKE_SECONDS;
        const c = api.customer();
        if (c) c.uvScanned = true;             // makine ayırdı: kanıt sayılır
        api.emit('vaultFake', { total: worth(fakes) });
      } else state.machine = 'done';
      api.emit('vaultDone', { own, total, fresh, counted: own ? state.counted : null });
      change();
      if (state.machine === 'done') next();
    }
    function settle(pro) {
      const notes = deposit() || [], value = n => n.value * ((n.count || 1) - (n.short || 0));
      const total = notes.reduce((t, n) => t + value(n), 0), fakes = pro ? notes.filter(n => n.fake) : [], fakeTotal = fakes.reduce((t, n) => t + value(n), 0);
      state.counted = { total, fakes: fakes.length, fakeTotal, real: total - fakeTotal, short: notes.reduce((t, n) => t + (n.short || 0), 0) };
    }
    function unjam() {
      if (state.machine !== 'jam') return false;
      state.jamLeft -= 1;
      if (state.jamLeft <= 0) { state.machine = 'running'; api.emit('vaultRun', { pro: false, resumed: true }); }
      change();
      return true;
    }
    function drop(id) {                       // kâğıt poşete at
      const it = find(id);
      if (!it) return no('yok');
      if (it.own) return no('musteri');
      if (!it.counted) return no('sayilmadi');
      if (it.n >= BUNDLE && !it.banded) return no('bantsiz');
      remove(it);
      state.bag.push(it);
      api.emit('vaultBag', { total: worth(state.bag), fresh: !it.bagged });
      it.bagged = true;
      change();
      return yes();
    }
    function unbag() {                        // son atılanı geri çıkar
      const it = state.bag.pop();
      if (!it) return null;
      it.x = it.y = null;
      state.items.push(it);
      change();
      return it;
    }
    function deliver() { state.bag = []; change(); }
    function bank(notes) {
      notes.forEach(n => {
        if (n.fake || n.cur || !DENOMS.includes(n.value)) return;
        if (n.count === BUNDLE) state.stock.b[n.value] += 1; else state.stock.s[n.value] += n.count || 1;
      });
    }
    startDay();
    return {
      state, startDay, newCustomer, clear, layOwn, seize, take, putBack, unband, band, bandAll, merge, feed, drop, unbag, tick, unjam, deliver, bank, find, busy, deposit,
      trayTotal: () => worth(state.bag), stockTotal: () => DENOMS.reduce((t, d) => t + d * (BUNDLE * state.stock.b[d] + state.stock.s[d]), 0)
    };
  }
  FVD.Vault = { create, DENOMS, BUNDLE, worth };

  /* ---------- oda ---------- */
  const PULL = 26;                             // bandın kopması için gereken çekiş (px)
  const TABLE = { x: 444, y: 300, w: 822, h: 376 };
  const SIZE = { deste: [160, 102], yaprak: [142, 66] };
  const WHY = {
    bantli: 'Bantlı deste makineye girmez. Önce kâğıt bandı tutup çekin.',
    mesgul: 'Makine meşgul. Önce sorununu çözün.',
    sayilmadi: 'Makineden geçmemiş para poşete girmez, bant da tutmaz.',
    bantsiz: '100 yaprak bantsız verilmez. Üstüne KAĞIT BANT sürükleyin.',
    az: '100 yapraktan az: bant gerekmez. Doğrudan poşete.',
    musteri: 'Bu müşterinin parası. Saymanız yeter, kasaya onaylayınca geçer.',
    zatenBantli: 'Bu deste zaten bantlı.'
  };

  /* host: { root, game(), scale(), onExit(), onSound() } */
  function room(host) {
    const { Art, Audio, Content } = FVD;
    const root = host.root, G = () => host.game(), V = () => G().vault, S = () => G().state;
    const tl = n => Content.formatTL(n), dots = n => tl(n).replace(' OBD', '');
    function el(tag, cls, text) {
      const n = document.createElement(tag);
      if (cls) n.className = cls;
      if (text != null) n.textContent = text;
      return n;
    }
    const add = (p, ...kids) => { p.append(...kids.filter(Boolean)); return p; };
    function btn(cls, text, fn) {
      const b = el('button', cls, text);
      b.type = 'button';
      b.addEventListener('click', fn);
      return b;
    }
    let voiceTimer = 0, tipTimer = 0, drag = null, zTop = 5, proShown = null, bagShown = '';
    const nodes = new Map();

    /* sabit iskelet */
    const bar = el('header', 'vt-bar'), day = el('span', 'vt-cell'), clock = el('span', 'vt-cell'), goal = el('span', 'vt-goal'), trayText = el('span', 'vt-tray'), left = el('span', 'vt-left');
    const mood = el('span', 'vt-mood'), moodFill = el('i'), sound = btn('vt-sound', '🔊', () => host.onSound());
    add(mood, moodFill);
    add(bar, day, clock, goal, trayText, left, mood, sound);

    const shelf = el('section', 'vt-shelf'), slots = {};
    function slot(kind, d) {
      const s = el('div', kind === 'b' ? 'vt-slot vt-bundle' : 'vt-slot vt-single'), stock = el('em');
      s.dataset.kind = kind;
      s.dataset.d = d;
      s.title = kind === 'b' ? d + ' OBD × 100 = ' + tl(d * BUNDLE) + '. Tezgâha sürükleyin.' : 'Tek ' + d + ' OBD. Tezgâha sürükleyin.';
      add(s, Art.money(kind === 'b' ? 'bundle' : 'note', d), el('b', '', kind === 'b' ? dots(d * BUNDLE) : '+' + d), stock);
      slots[kind + d] = { s, stock };
      return s;
    }
    const stockText = el('p', 'vt-stock');
    add(shelf, el('h3', '', '100’LÜK DESTELER'), el('h3', '', 'TEKLİ'));
    DENOMS.forEach(d => add(shelf, slot('b', d), slot('s', d)));
    add(shelf, stockText);

    const machine = el('div', 'vt-machine'), art = el('div', 'vt-machine-art'), screen = el('output', 'vt-screen'), notesFx = el('div', 'vt-notes-fx'), knockBtn = btn('vt-btn danger vt-knock hidden', '', knock);
    add(machine, art, screen, notesFx, knockBtn);
    machine.addEventListener('click', e => { if (!e.target.closest('button') && V().state.machine === 'jam') knock(); });
    const bagBox = el('div', 'vt-bag'), bagArt = el('div', 'vt-bag-art'), bagTag = el('b', 'vt-bag-tag'), undo = btn('vt-undo', '↶ son atılanı çıkar', () => { if (V().unbag()) Audio.play('paper'); });
    add(bagBox, bagArt, bagTag, undo);
    const fakeBox = el('div', 'vt-fakes'), fakeList = el('div', 'vt-fake-list');
    add(fakeBox, el('h3', '', 'SAHTE TEPSİSİ'), fakeList);
    const tape = el('div', 'vt-tape');
    const autoBand = btn('vt-btn vt-autoband hidden', 'OTOMATİK BANTLA', () => { if (V().bandAll()) { Audio.play('bandWrap'); render(); } else deny('sayilmadi'); });
    tape.title = '100 yapraklık sayılmış yığının üstüne sürükleyin';
    add(tape, Art.tapeRoll(), el('b', '', 'KAĞIT BANT'));
    const table = el('div', 'vt-table'), hint = el('p', 'vt-hint'), ghost = el('div', 'vt-strip hidden');
    const tip = el('div', 'vt-tip'), voice = el('div', 'vt-voice');
    tip.setAttribute('role', 'status');
    voice.setAttribute('aria-live', 'polite');
    root.replaceChildren(Art.vaultScene(), bar, shelf, machine, bagBox, fakeBox, tape, autoBand, hint, table, ghost, tip, voice, btn('turn-strip', '↻ ÖNE DÖN: GİŞE & MÜŞTERİ PENCERESİ (S)', () => host.onExit()));

    function knock() { if (V().unjam()) Audio.play('tap'); }
    function deny(reason) {
      Audio.play('denied');
      tip.textContent = WHY[reason] || 'Olmaz.';
      tip.classList.add('show');
      clearTimeout(tipTimer);
      tipTimer = setTimeout(() => tip.classList.remove('show'), 2600);
    }

    /* ---------- tezgâhtaki yığınlar ---------- */
    const sizeOf = it => (it.banded || it.n >= 20 ? SIZE.deste : SIZE.yaprak);
    const clampAt = (it, x, y) => {
      const [w, h] = sizeOf(it);
      it.x = Math.round(Math.max(TABLE.x, Math.min(TABLE.x + TABLE.w - w, x)));
      it.y = Math.round(Math.max(TABLE.y, Math.min(TABLE.y + TABLE.h - h, y)));
    };
    /* Boş yer: satır satır bakılır, dolmuşsa kaydırarak üst üste konur */
    function spot(it) {
      const [w, h] = sizeOf(it), others = V().state.items.filter(o => o !== it && o.x != null);
      for (let y = TABLE.y + 8; y + h <= TABLE.y + TABLE.h; y += 116) for (let x = TABLE.x + 6; x + w <= TABLE.x + TABLE.w; x += 164) {
        if (!others.some(o => { const [ow, oh] = sizeOf(o); return x < o.x + ow - 12 && o.x < x + w - 12 && y < o.y + oh - 12 && o.y < y + h - 12; })) return clampAt(it, x, y);
      }
      clampAt(it, TABLE.x + 30 + (it.id * 47) % 600, TABLE.y + 30 + (it.id * 31) % 220);
    }
    function paint(it) {
      let n = nodes.get(it.id);
      const look = it.d + (it.banded ? 'b' : it.n >= 20 ? 'k' : 'y') + it.n + it.counted;
      if (!n) {
        n = el('div', 'vt-item');
        n.dataset.id = it.id;
        nodes.set(it.id, n);
        table.append(n);
        n.style.zIndex = ++zTop;
        if (it.fresh) { n.classList.add('pop'); delete it.fresh; }
      }
      if (it.x == null) spot(it);
      if (n.dataset.look !== look) {
        n.dataset.look = look;
        n.replaceChildren(Art.pile(it.d, it.n, it.banded));
        if (it.banded) add(n, Object.assign(el('span', 'vt-band'), { title: 'Bandı tutup çekin' }));
        else add(n, el('span', 'vt-count', it.n + ' × ' + it.d));
        if (it.counted) add(n, el('span', 'vt-ok', '✓'));
        n.classList.toggle('needs-band', !it.own && it.counted && !it.banded && it.n >= BUNDLE);
        n.classList.toggle('own', it.own);
      }
      n.style.left = it.x + 'px';
      n.style.top = it.y + 'px';
    }

    /* ---------- sürükleme ---------- */
    function at(e) {
      const r = root.getBoundingClientRect(), k = host.scale();
      return { x: (e.clientX - r.left) / k, y: (e.clientY - r.top) / k };
    }
    const inside = (node, p, pad = 0) => {
      const r = node.getBoundingClientRect(), o = root.getBoundingClientRect(), k = host.scale();
      const l = (r.left - o.left) / k, t = (r.top - o.top) / k;
      return p.x >= l - pad && p.x <= l + r.width / k + pad && p.y >= t - pad && p.y <= t + r.height / k + pad;
    };
    const itemAt = (p, skip) => {
      const hits = V().state.items.filter(i => i.id !== skip && i.x != null && (([w, h]) => p.x >= i.x && p.x <= i.x + w && p.y >= i.y && p.y <= i.y + h)(sizeOf(i)));
      return hits.sort((a, b) => nodes.get(b.id).style.zIndex - nodes.get(a.id).style.zIndex)[0] || null;
    };
    root.addEventListener('pointerdown', e => {
      if (e.button !== 0 || drag || !S().inVault) return;
      const p = at(e), s = e.target.closest('.vt-slot'), n = e.target.closest('.vt-item');
      if (e.target.closest('.vt-tape')) drag = { kind: 'tape' };
      else if (s) {
        const it = V().take(s.dataset.kind, Number(s.dataset.d));
        if (!it) return Audio.play('denied');
        const [w, h] = sizeOf(it);
        drag = { kind: 'item', id: it.id, dx: w / 2, dy: h / 2, fromShelf: true };
        Audio.play(it.banded ? 'bundle' : 'paper');
      } else if (n) {
        const it = V().find(Number(n.dataset.id));
        if (!it) return;
        if (e.target.closest('.vt-band')) drag = { kind: 'band', id: it.id, sx: p.x, sy: p.y };
        else drag = { kind: 'item', id: it.id, dx: p.x - it.x, dy: p.y - it.y };
      } else return;
      e.preventDefault();
      drag.pointer = e.pointerId;
      drag.start = p;
      if (drag.id) { const node = nodes.get(drag.id); node.style.zIndex = ++zTop; if (drag.kind === 'item') node.classList.add('dragging'); }
      root.dataset.drag = drag.kind;
      move(p);
    });
    function move(p) {
      if (drag.kind === 'tape') {
        ghost.className = 'vt-strip';
        ghost.style.backgroundImage = '';
        place(p);
      } else if (drag.kind === 'band') {
        const node = nodes.get(drag.id), d = Math.hypot(p.x - drag.sx, p.y - drag.sy);
        if (!node) return stop();
        node.style.setProperty('--pull', Math.min(1, d / PULL));
        node.classList.toggle('pulling', d > 3);
        if (d < PULL) return;
        const it = V().find(drag.id);
        node.classList.remove('pulling');
        if (!V().unband(it.id).ok) return stop();
        Audio.play('bandRip');
        litter(it.d, p);
        stop();
      } else {
        const it = V().find(drag.id);
        if (!it) return stop();
        const node = nodes.get(it.id);
        node.style.left = p.x - drag.dx + 'px';
        node.style.top = p.y - drag.dy + 'px';
        if (Math.hypot(p.x - drag.start.x, p.y - drag.start.y) > 4) drag.moved = true;
        machine.classList.toggle('over', inside(machine, p));
        bagBox.classList.toggle('over', inside(bagBox, p));
      }
    }
    function place(p) { ghost.style.left = p.x - 49 + 'px'; ghost.style.top = p.y - 22 + 'px'; }
    /* Kopan bant yere süzülür */
    function litter(d, p) {
      const b = el('div', 'vt-litter');
      b.append(Art.money('band', d));
      b.style.left = p.x - 26 + 'px';
      b.style.top = p.y - 40 + 'px';
      root.append(b);
      setTimeout(() => b.remove(), 700);
    }
    function stop() {
      drag = null;
      delete root.dataset.drag;
      ghost.className = 'vt-strip hidden';
      machine.classList.remove('over');
      bagBox.classList.remove('over');
      nodes.forEach(n => { n.classList.remove('dragging', 'pulling'); n.style.removeProperty('--pull'); });
    }
    addEventListener('pointermove', e => { if (drag && e.pointerId === drag.pointer) move(at(e)); });
    addEventListener('pointerup', e => {
      if (!drag || e.pointerId !== drag.pointer) return;
      const d = drag, p = at(e);
      stop();
      if (!S().inVault) return;
      if (d.kind === 'band') { tipBand(); return; }
      if (d.kind === 'tape') {
        const it = itemAt(p);
        if (!it) return;
        const r = V().band(it.id);
        if (r.ok) { Audio.play('bandWrap'); flash(it.id); } else deny(r.reason === 'bantli' ? 'zatenBantli' : r.reason);
        return;
      }
      drop(d, p);
      render();
    });
    addEventListener('pointercancel', e => { if (drag && e.pointerId === drag.pointer) { stop(); render(); } });
    function tipBand() {
      tip.textContent = 'Bandı basılı tutup çekin.';
      tip.classList.add('show');
      clearTimeout(tipTimer);
      tipTimer = setTimeout(() => tip.classList.remove('show'), 1800);
    }
    function flash(id) { const n = nodes.get(id); if (n) { n.classList.remove('pop'); void n.offsetWidth; n.classList.add('pop'); } }
    function drop(d, p) {
      const v = V(), it = v.find(d.id);
      if (!it) return;
      if (p.x < TABLE.x - 14) {                 // rafa geri
        if (d.fromShelf && !d.moved) { spot(it); return; }      // rafta tek tık: tezgâha bırakır
        const r = v.putBack(it.id);
        if (r.ok) Audio.play('paper'); else deny(r.reason);
        return;
      }
      if (inside(machine, p)) {
        const r = v.feed(it.id);
        if (r.ok) return;
        if (it.x == null) spot(it);
        return deny(r.reason);
      }
      if (inside(bagBox, p)) {
        const r = v.drop(it.id);
        if (r.ok) return Audio.play('bagDrop');
        if (it.x == null) spot(it);
        return deny(r.reason);
      }
      if (!it.banded && it.n < BUNDLE) {
        const other = itemAt(p, it.id);
        if (other && v.merge(it.id, other.id).ok) { flash(other.id); Audio.play('paper'); if (v.find(it.id)) spot(it); return; }
      }
      clampAt(it, p.x - d.dx, p.y - d.dy);
      if (d.moved) Audio.play(it.n >= 20 ? 'bundle' : 'paper');
    }

    /* ---------- çizim ---------- */
    function render() {
      const s = S(), v = V(), st = v.state, c = s.customer, due = G().cashDue(), own = v.deposit(), pro = !!s.upgrades.proSayac;
      if (pro !== proShown) { art.replaceChildren(Art.counterMachine(pro)); proShown = pro; }
      day.textContent = 'GÜN ' + s.day;
      const total = v.trayTotal(), rest = due - total, count = st.counted;
      goal.textContent = due ? 'HEDEF: ' + tl(due) : own ? 'FİŞTE: ' + c.slip.amountText : 'HEDEF YOK';
      trayText.textContent = own ? 'SAYILAN: ' + (count ? tl(count.total) : '—') : 'POŞETTEKİ: ' + tl(total);
      const shortBy = own && count ? c.slip.amount - count.total : 0;
      left.className = 'vt-left' + (due ? (rest === 0 ? ' ok' : rest < 0 ? ' over' : '') : count ? (!shortBy && !count.fakes ? ' ok' : ' over') : '');
      left.textContent = due ? (rest < 0 ? 'FAZLA: ' : 'KALAN: ') + tl(Math.abs(rest)) : own && count ? (count.fakes ? 'SAHTE ' + tl(count.fakeTotal) + ' · GERÇEK ' + tl(count.real) : shortBy ? 'EKSİK: ' + tl(shortBy) : 'TUTAR TAMAM') : '';
      DENOMS.forEach(d => ['b', 's'].forEach(k => {
        const n = st.stock[k][d], x = slots[k + d];
        x.stock.textContent = n;
        x.s.classList.toggle('empty', !n);
      }));
      stockText.textContent = 'KASA TOPLAMI: ' + tl(v.stockTotal());
      const over = machine.classList.contains('over');
      machine.className = 'vt-machine ' + st.machine + (pro ? ' pro' : '') + (over ? ' over' : '');
      countTo(st.screen);
      knockBtn.classList.toggle('hidden', st.machine !== 'jam');
      knockBtn.textContent = 'SIKIŞTI! VUR (' + st.jamLeft + ')';
      const live = new Set(st.items.map(i => i.id));
      nodes.forEach((n, id) => { if (!live.has(id)) { n.remove(); nodes.delete(id); } });
      st.items.forEach(it => { if (!(drag && drag.kind === 'item' && drag.id === it.id && nodes.has(it.id))) paint(it); });
      if (drag && drag.id && !live.has(drag.id)) stop();
      const key = st.bag.map(i => i.d + ':' + i.n).join();
      if (key !== bagShown || !bagArt.firstChild) { bagShown = key; bagArt.replaceChildren(Art.paperBag(st.bag)); }
      bagTag.textContent = 'POŞETTEKİ: ' + tl(total);
      bagTag.classList.toggle('ok', !!due && total === due);
      undo.classList.toggle('hidden', !st.bag.length);
      fakeBox.classList.toggle('hidden', !pro && !st.fakeTray.length);
      fakeList.replaceChildren(...st.fakeTray.slice(0, 3).map(i => Art.pile(i.d, i.n, false)), el('b', '', st.fakeTray.length ? tl(FVD.Vault.worth(st.fakeTray)) : 'boş'));
      autoBand.classList.toggle('hidden', !G().hq.has('operasyon', 2));
      autoBand.disabled = !st.items.some(i => i.counted && !i.banded && !i.own && i.n >= BUNDLE);
      hint.textContent = advice(st, due, own, total, pro);
      time();
    }
    /* Tezgâhın üst kenarında sıradaki iş */
    function advice(st, due, own, total, pro) {
      const items = st.items;
      if (own) {
        if (st.counted) return st.counted.fakes ? 'Sahteler ayrıldı. Öne dönüp (S) müşteriye kalan tutarı sorun.' : st.counted.short ? 'Destede ' + st.counted.short + ' yaprak eksik. Öne dönün (S).' : 'Sayım bitti. Öne dönün (S).' + (pro ? '' : ' Bu makine sahteyi tanımaz, UV’ye bakın.');
        return items.some(i => i.own && i.banded) ? 'Müşterinin destelerinin bandını çekip sökün.' : 'Açık yığınları makineye sürükleyin.';
      }
      if (!due) return 'Hazırlanacak nakit yok.';
      if (total === due) return 'Tutar tamam. Poşet önde hazır olacak: öne dönün (S).';
      if (total > due) return 'Fazla koydunuz. Son atılanı çıkarın.';
      if (items.some(i => i.counted && !i.banded && i.n >= BUNDLE)) return '100’lük yığına KAĞIT BANT sürükleyin.';
      if (items.some(i => i.counted)) return 'Sayılan parayı kâğıt poşete sürükleyin.';
      if (items.some(i => i.banded)) return 'Destenin bandını tutup çekin, sonra makineye sürükleyin.';
      if (items.length) return 'Açık parayı makineye sürükleyin.';
      return 'Raftan deste ya da tek banknot sürükleyin.';
    }
    function countTo(n) {
      const m = V().state.machine;
      screen.textContent = m === 'fake' ? 'BEEP! SAHTE!' : m === 'jam' ? 'SIKIŞTI!' : dots(n) + ' OBD';
    }
    function time() {
      const s = S(), m = Math.floor(s.minute);
      clock.textContent = String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
      const d = G().dialogue.state;
      mood.classList.toggle('hidden', !s.customer);
      mood.dataset.mood = d.mood || '';
      moodFill.style.width = (s.customer ? d.patience : 0) + '%';
    }
    function say(text) {
      voice.textContent = text;
      voice.classList.add('show');
      clearTimeout(voiceTimer);
      voiceTimer = setTimeout(() => voice.classList.remove('show'), 2600);
    }
    function hush() { voice.classList.remove('show'); tip.classList.remove('show'); if (drag) stop(); }
    return { render, count: countTo, time, say, hush, sound: text => { sound.textContent = text; } };
  }
  FVD.VaultRoom = { create: room };
})();
