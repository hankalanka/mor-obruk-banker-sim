/* MOR OBRUK BANKASI — gişe arayüzü ve entegrasyon */
(function () {
  'use strict';
  const FVD = globalThis.FVD;
  const { Art, Audio, Content, Engine } = FVD;

  const $ = id => document.getElementById(id);
  const stage = $('stage'), booth = $('booth'), customerBox = $('customer'), bubble = $('bubble'), glass = $('glass');
  const surface = $('desk-surface'), desk = $('desk'), fax = $('fax'), toast = $('toast'), overlay = $('overlay');
  const btnNext = $('btn-next'), btnSecurity = $('btn-security'), btnApprove = $('btn-approve'), btnReject = $('btn-reject');
  const btnUv = $('btn-uv'), rulebook = $('rulebook'), choiceBox = $('choices'), moodBox = $('mood');
  const drawer = $('drawer'), codeBadge = $('code-badge'), hudCard = $('hud-card'), vaultBox = $('vault');
  const calculator = $('calculator'), stampCursor = $('stamp-cursor');

  let game = null, os = null, room = null;
  let busy = false;          // müşteri giriş/çıkış animasyonu
  let zTop = 10, scale = 1;
  let run = 0;               // yeni oyunda eski zamanlayıcıları geçersiz kılar
  let toastTimer = 0;
  let speaker = null;        // baloncuktaki kişi: mırıltısı buna göre seçilir
  let pendingSay = null;     // giriş animasyonu biterken gösterilecek söz
  let badges = [];            // aynı anda kazanılan rozetler tek bildirimde
  let openedPerks = [];      // aynı anda açılan perkler tek bildirimde toplanır
  let rbTab = 'gunluk';
  let isTransitioning = false;   // gişe <-> ObrukOS geçişi sürüyor: girdiler kilitli
  let crtAnimations = [];
  let pinned = false;            // damga çekmecesi sabit
  let delayedTantrums = [];      // arkadayken kopan öfke, öne dönünce görülür

  /* ---------- yardımcılar ---------- */
  function el(tag, cls, text) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = text;
    return node;
  }
  function button(cls, text, onClick) {
    const b = el('button', cls, text);
    b.type = 'button';
    b.addEventListener('click', onClick);
    return b;
  }
  const dots = n => String(Math.round(Math.abs(n))).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const money = n => (n < 0 ? '−' : '') + dots(n) + ' OBD';
  const signed = n => (n < 0 ? '−' : '+') + dots(n) + ' OBD';
  const clockText = m => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(Math.floor(m % 60)).padStart(2, '0');
  function later(ms, fn) {
    const token = run;
    return setTimeout(() => { if (token === run) fn(); }, ms);
  }
  function restartClass(node, cls, ms) {
    node.classList.remove(cls);
    void node.offsetWidth;
    node.classList.add(cls);
    later(ms, () => node.classList.remove(cls));
  }
  function fit() {
    scale = Math.min(innerWidth / 1280, innerHeight / 720);
    stage.style.transform = 'scale(' + scale + ')';
    stage.style.left = Math.max(0, (innerWidth - 1280 * scale) / 2) + 'px';
    stage.style.top = Math.max(0, (innerHeight - 720 * scale) / 2) + 'px';
  }

  /* ---------- HUD ---------- */
  function hud() {
    const s = game.state;
    $('hud-day').textContent = s.day > Engine.STORY_DAYS ? s.day + ' / ∞' : s.day + '/' + Engine.STORY_DAYS;
    const date = s.dayInfo ? s.dayInfo.dateISO.split('-') : ['----', '--', '--'];
    $('desk-calendar').querySelector('b').textContent = date[2];              // kimlikteki sırayla: GG.AA.YYYY
    $('desk-calendar').querySelector('span').textContent = date[1] + '.' + date[0];
    $('hud-cash').textContent = money(s.cash);
    $('hud-cash').classList.toggle('warn', s.cash < 0);
    $('hud-strikes').textContent = '●'.repeat(s.strikes) + '○'.repeat(Math.max(0, Engine.MAX_STRIKES - s.strikes));
    $('hud-strikes').classList.toggle('warn', s.strikes >= Engine.MAX_STRIKES - 1);
    const rules = activeCirculars();
    $('hud-circulars').replaceChildren(...(rules.length ? rules.map(t => el('p', '', t)) : [el('p', '', 'Bugün özel genelge yok.')]), ...(s.rules && s.rules.minScore ? [el('p', '', 'Asgari kredi skoru: ' + s.rules.minScore)] : []));
    factionHud();
    clock();
    bossHud();
    decor();
    pcStatus();
  }
  function factionHud() {
    document.querySelectorAll('#hud-factions .fg').forEach(g => {
      const value = game.state.factions[g.dataset.f];
      g.querySelector('.fg-num').textContent = value;
      g.querySelector('.fg-bar').firstElementChild.style.width = value + '%';
    });
  }
  /* Boss günü ve çift kuyruk sayacı üst şeritte */
  function bossHud() {
    const s = game.state, boss = s.dayInfo && s.dayInfo.boss, box = $('hud-boss'), on = !!boss && !!s.today && s.phase !== 'brief';
    box.classList.toggle('hidden', !on);
    if (!on) return;
    const [a, b] = boss.progress(s.today), won = boss.done(s.today);
    box.title = boss.need;
    box.classList.toggle('won', won);
    box.replaceChildren(el('span', 'tb-label', 'BOSS'), el('span', '', boss.name + ' ' + (won ? '✓' : a + '/' + b)));
  }
  /* Satın alınan lüksler gişede görünür */
  function decor() {
    const d = game.state.decor;
    stage.classList.toggle('gold-stamp', !!d.altinDamga);
    $('neon').classList.toggle('hidden', !d.neon);
    $('desk-chair').classList.toggle('hidden', !d.deriKoltuk);
    $('btn-sip').classList.toggle('hidden', !d.kahveMakinesi);
    $('btn-sip').disabled = !game.canSip() || busy;
    $('btn-sip').classList.toggle('used', !!(game.state.today && game.state.today.sip));
  }
  function clock() {
    const m = game.state.minute;
    $('hud-clock').textContent = clockText(m);
    $('hud-clock').classList.toggle('warn', m >= 960);
    $('hud-progress').firstElementChild.style.width = ((m - Engine.OPEN) / (Engine.CLOSE - Engine.OPEN) * 100) + '%';
  }
  function activeCirculars() {
    const s = game.state;
    if (!s.dayInfo) return [];
    const c = s.dayInfo.circular;
    return [s.rules.absurd && c.absurd, s.rules.morApp && c.morApp, s.rules.fxCloseAt && c.fxClose].filter(Boolean);
  }
  function controls() {
    const s = game.state;
    const active = !!s.customer && !busy;
    btnNext.disabled = s.phase !== 'shift' || !!s.customer || busy;
    btnNext.classList.toggle('pulse', !btnNext.disabled);
    btnApprove.disabled = btnReject.disabled = btnSecurity.disabled = !active;
    surface.classList.toggle('uv-lamp', !!s.upgrades.uvLamp);
    btnSecurity.classList.toggle('alert', active && (!!s.customer.robberyNote || game.os.state.silentReportFiled));
    dockStatus();
    decor();
    renderChoices();
    pcStatus();
  }
  /* Çekmecedeki rozet: aktif kod ya da sıradaki eksik */
  function dockStatus() {
    const c = game.state.customer, code = game.os.state.activeDecisionCode, due = game.cashDue(), ready = game.vault.trayTotal();
    let cls = '', head = '', sub = '';
    if (code) {
      const offer = code.type === 'COUNTER' || code.type === 'UPSELL';
      cls = code.invalidReason ? 'invalid' : code.type === 'REJECT' ? 'reject' : offer && code.status !== 'ACCEPTED' ? 'offer' : 'ready';
      head = code.code;
      sub = code.invalidReason || (code.type === 'REJECT' ? 'Red gerekçeli' : offer && code.status !== 'ACCEPTED' ? 'Müşteriye sun' : 'Damgaya hazır');
    } else if (c && (game.dialogue.state.override === 'FORCE_REJECT' || game.spoken() === 'red')) { cls = 'reject'; head = 'SÖZLÜ RET'; sub = 'REDDET damgası yeter'; }
    else if (c && c.offline) { cls = 'ready'; head = 'HATA 503'; sub = 'Kodsuz damga serbest'; }
    else if (c && game.isComplex(c)) { cls = 'need'; head = { yatirim: 'SERTİFİKA', vergi: 'MAKBUZ', kasa: 'KASA KODU' }[c.slip.type] || 'KOD'; head += ' GEREKLİ'; sub = 'ObrukOS’ta üret (TAB)'; }
    if (due && cls !== 'reject' && (!code || cls === 'ready')) {
      if (ready) { cls = 'cash'; sub = 'Poşette ' + dots(ready) + ' OBD'; head = head || 'NAKİT HAZIR'; }
      else if (!head || cls === 'ready') { cls = 'need'; sub = dots(due) + ' OBD hazırla (S)'; head = head || 'NAKİT GEREKLİ'; }
    }
    codeBadge.className = head && c && !busy ? cls : 'hidden';
    drawer.classList.toggle('has-code', cls === 'ready' || cls === 'reject' || cls === 'cash');
    codeBadge.replaceChildren(el('b', '', head), el('small', '', sub));
  }
  function toggleDrawer() {
    const open = !drawer.classList.contains('open');
    if (!open) { pinned = false; drawer.classList.remove('pinned'); }
    openDrawer(open);
  }
  function closeCard() {
    hudCard.classList.add('hidden');
    $('hud-more').setAttribute('aria-expanded', 'false');
  }
  function openDrawer(open) {
    if (open === drawer.classList.contains('open')) return;
    drawer.classList.toggle('open', open);
    $('drawer-tab').firstElementChild.textContent = open ? '▶ KAPAT' : '◀ DAMGA';
    Audio.play('drawer');
  }
  function pcStatus() {
    const s = game.state, c = s.customer, code = game.os.state.activeDecisionCode, lines = [];
    const line = (cls, text) => lines.push(el('span', 'pc-line ' + cls, text));
    const unread = s.messages.filter(m => !m.read).length;
    if (code) line('code', (code.invalidReason ? '✖ ' : '✓ ') + code.code);
    if (s.fxSpike > 1) line('fx', '! KUR SIÇRADI');
    if (unread) line('mail', '✉ ' + unread + ' yeni ileti');
    if (c && game.isComplex(c) && !code) line('credit', { doviz: '↗ Döviz onayı bekliyor', yatirim: '↗ Yatırım talimatı bekliyor', vergi: '▤ Fatura bekliyor', kasa: '▤ Kasa ziyareti bekliyor' }[c.slip.type] || '▤ Kredi dosyası bekliyor');
    if (os && os.freshNews()) line('mail', '▣ ' + os.freshNews() + ' yeni haber');
    if (!lines.length) line('idle', 'ObrukOS v4.04 — Paranız bizde.');
    lines.length = Math.min(lines.length, 3);
    $('pc-status').replaceChildren(...lines, el('span', 'pc-cta', 'TIKLA VEYA TAB'));
  }
  function soundLabel() { $('btn-sound').textContent = Audio.isMuted() ? '🔇' : '🔊'; if (room) room.sound(Audio.isMuted() ? '🔇' : '🔊'); }
  function showToast(text, ms) {
    toast.textContent = text;
    toast.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.add('hidden'), ms || 3200);
  }

  /* ---------- konuşma ---------- */
  const MOOD = { CALM: 'SAKİN', IMPATIENT: 'SABIRSIZ', TENSE: 'GERGİN', EXPLODE: 'PATLADI' };
  const ICON = { PROBE: '?', COUNTER: '⇄', UPSELL: '▲', SPECIAL: '★', DECISION: '■' };
  function renderChoices() {
    const s = game.state;
    const list = s.customer && !busy ? game.dialogue.choices() : [];
    choiceBox.classList.toggle('hidden', !list.length);
    choiceBox.replaceChildren(...list.map(c => {
      const b = button('choice' + (c.locked ? ' locked' : ''), '', () => { if (!busy) { Audio.play('click'); game.dialogue.choose(c.id); } });
      b.dataset.cat = c.category;
      b.dataset.id = c.id;
      b.disabled = c.locked;
      b.append(el('span', 'ch-icon', ICON[c.category] || '•'), el('span', 'ch-label', c.label), el('span', 'ch-tag', c.tag));
      return b;
    }));
  }
  function setMood(patience, mood) {
    moodBox.dataset.mood = mood || '';
    moodBox.classList.toggle('hidden', !mood);
    moodBox.querySelector('.mood-label').textContent = mood ? MOOD[mood] : '';
    moodBox.querySelector('i').style.width = (patience || 0) + '%';
    if (mood) { booth.dataset.mood = mood; customerBox.dataset.mood = mood; } else { delete booth.dataset.mood; delete customerBox.dataset.mood; }
  }
  /* Daktilo: metin harf harf belirir, karakterin mırıltısı eşlik eder. Kalan harfler görünmez durur, baloncuk zıplamaz */
  const TYPE_SPEED = 42;                         // harf/sn
  const SPECIAL_VOICE = { jahrein: 'jahrein', burhi: 'burhi', swaggy: 'swaggy', swaggyFakir: 'swaggy', alper: 'alper', burak: 'burak', erlik: 'erlik' };
  const MOOD_VOICE = { PARANOID: 'cekingen', SHADY: 'cekingen', SWEET: 'yumusak', CALM: 'yumusak', CHAOTIC: 'sert', ARROGANT: 'sert' };
  let typing = null;
  function voiceOf(c) {
    if (!c) return 'yumusak';
    if (SPECIAL_VOICE[c.special]) return SPECIAL_VOICE[c.special];
    const cast = c.castId && FVD.CAST_CATALOG.find(x => x.id === c.castId);
    return cast ? MOOD_VOICE[cast.personality] : c.robberyNote ? 'cekingen' : 'sert';
  }
  function finishTyping() {
    if (!typing) return;
    typing.shown.textContent = typing.text;
    typing.rest.textContent = '';
    typing = null;
  }
  function typeFrame(now) {
    if (!typing) return;
    if (bubble.classList.contains('hidden') || !overlay.classList.contains('hidden')) return finishTyping();
    const t = typing, n = Math.min(t.text.length, Math.floor((now - t.from) / 1000 * TYPE_SPEED));
    if (n <= t.at) return;
    const letters = t.text.slice(t.at, n).replace(/[^\p{L}\d]/gu, '').length;
    t.at = n;
    t.shown.textContent = t.text.slice(0, n);
    t.rest.textContent = t.text.slice(n);
    t.due -= letters;
    if (letters && t.due <= 0) { t.due = 2 + Math.round(Math.random()); if (!game.state.inVault && !osOpen()) Audio.playVoiceBlip(t.voice); }
    if (n >= t.text.length) typing = null;
  }
  function say(name, text) {
    const box = $('bubble-text'), shown = el('span', ''), rest = el('span', 'untyped', text);
    $('bubble-name').textContent = name;
    box.replaceChildren(shown, rest);
    box.scrollTop = 0;
    typing = { text: String(text), shown, rest, at: 0, due: 0, from: performance.now(), voice: voiceOf(speaker) };
    if (motionOff()) finishTyping();
    bubble.classList.remove('hidden');
  }

  /* ---------- genelge ---------- */
  function circularNodes(info, updatedScore, cancelled = {}) {
    const c = info.circular, list = el('ol');
    c.items.forEach(i => {
      const stale = updatedScore && /^Kredi skoru en az \d+/.test(i);
      list.append(el('li', stale ? 'updated' : '', stale ? i.replace(/\d+/, updatedScore) + ' (GÜNCELLENDİ)' : i));
    });
    const nodes = [];
    [['absurd', c.absurd], ['morApp', c.morApp], ['fxClose', c.fxClose]].forEach(([key, text]) => {
      if (!text) return;
      const off = cancelled[key];
      nodes.push(el('div', 'absurd' + (off ? ' cancelled' : ''), off ? 'JAHARIA İFŞASIYLA BUGÜN İPTAL: ' + text : text));
    });
    return { head: [el('h3', '', c.title), el('p', '', c.intro)], list, special: nodes };
  }
  function renderRules() {
    const s = game.state;
    if (!s.dayInfo) return;
    document.querySelectorAll('.rb-tabs button').forEach(b => b.classList.toggle('active', b.dataset.rb === rbTab));
    const n = circularNodes(s.dayInfo, s.scoreUpdate, s.cancelled), body = $('rulebook-body');
    if (rbTab === 'gunluk') body.replaceChildren(...n.head, ...(game.os.state.serverOutage503 ? [el('div', 'absurd', 'HATA 503 TUTANAĞI: Kod aranmaz. Yalnız kimlik, imza, UV, kıyafet ve kâğıt kur bülteninden sorumlusunuz. Bülten: ' + ['LAV', 'EUK', 'MAG'].map(k => k + ' ' + game.fxRate(k).toFixed(2).replace('.', ',')).join(' · '))] : []), ...(n.special.length ? n.special : [el('p', '', 'Bugün özel genelge yok. Tadını çıkarın.')]));
    else if (rbTab === 'temel') body.replaceChildren(n.list);
    else {
      body.replaceChildren(...Content.getGuide(s.day).flatMap(g => {
        const ol = el('ol');
        g.steps.forEach(t => ol.append(el('li', '', t)));
        return [el('h3', '', g.title), ol];
      }));
    }
  }
  function toggleRules(force) {
    const show = force != null ? force : rulebook.classList.contains('hidden');
    if (show === !rulebook.classList.contains('hidden')) return;
    if (show) renderRules();
    rulebook.classList.toggle('hidden', !show);
    $('btn-rules').classList.toggle('active', show);
    Audio.play('paper');
  }

  /* ---------- ObrukOS geçişi ---------- */
  function openOs(app) {
    if (busy || isTransitioning || !overlay.classList.contains('hidden')) return;
    if (game.state.inVault) { Audio.play('denied'); return showToast('Bilgisayar önde kaldı. Önce öne dönün (S).', 2200); }
    closeCard();
    if (!game.openOS()) {
      if (game.state.phase !== 'shift' && game.state.phase !== 'closing') Audio.play('denied');
      return;
    }
    const reveal = () => { os.show(); if (app) os.openApp(app); };
    Audio.play('crtOn');
    if (motionOff()) return reveal();
    // 0-180 ms: monitöre yaklaş. 180-400 ms: görüntü ortadaki çizgiden açılır.
    beginCrt();
    zoomGise(1, ZOOM, 180, 'cubic-bezier(.5,0,.9,.6)');
    fade('#crt-dark', [0, 1], 180);
    later(180, () => {
      $('crt-dark').classList.add('solid');
      reveal();
      crt($('os'), [{ transform: 'scaleY(0.015)', filter: 'brightness(4)' }, { transform: 'scaleY(1.02)', filter: 'brightness(1.7)', offset: 0.75 }, { transform: 'scaleY(1)', filter: 'brightness(1)' }], 220, 'cubic-bezier(.2,.8,.3,1)');
      fade('.crt-line', [1, 1, 0], 150);
      fade('.crt-flash', [0.4, 0.15, 0], 220);
      fade('.crt-scan', [1, 0.8, 0], 220);
    });
    later(400, endCrt);
  }
  function exitOs() {
    if (isTransitioning || !osOpen()) return;
    Audio.play('crtOff');
    if (motionOff()) { game.closeOS(); return; }
    // 0-130 ms: görüntü çizgiye çöker. 130-260 ms: monitörden uzaklaş, sonra saat akar.
    beginCrt();
    $('crt-dark').classList.add('solid');
    fade('#crt-dark', [1, 1], 130);
    crt($('os'), [{ transform: 'scaleY(1)', filter: 'brightness(1)' }, { transform: 'scaleY(0.01)', filter: 'brightness(4)' }], 130, 'cubic-bezier(.6,0,.9,.5)');
    fade('.crt-line', [0, 0.6, 1], 130);
    fade('.crt-scan', [0, 1], 130);
    later(130, () => {
      $('crt-dark').classList.remove('solid');
      os.hide();
      zoomGise(ZOOM, 1, 130, 'cubic-bezier(.1,.5,.4,1)');
      fade('#crt-dark', [1, 0], 130);
      fade('.crt-line', [1, 0], 70);
      fade('.crt-scan', [0, 0], 130);
    });
    later(260, () => { endCrt(); game.closeOS(); });
  }

  /* ---------- CRT geçişi ---------- */
  const ZOOM = 2.6;
  const motionOff = () => document.documentElement.classList.contains('reduced-motion');
  function crt(node, frames, duration, easing) {
    const a = node.animate(frames, { duration, easing: easing || 'linear', fill: 'forwards' });
    crtAnimations.push(a);
  }
  const fade = (sel, values, duration) => crt(stage.querySelector(sel), values.map(opacity => ({ opacity })), duration);
  function zoomGise(from, to, duration, easing) {
    const gise = $('gise'), box = stage.getBoundingClientRect(), pc = $('pc').querySelector('.pc-art canvas').getBoundingClientRect();
    // Tüpün ortası, kasa çiziminin %44 / %38 noktasındadır
    if (from === 1) gise.style.transformOrigin = (pc.left + pc.width * 0.44 - box.left) / scale + 'px ' + (pc.top + pc.height * 0.38 - box.top) / scale + 'px';
    crt(gise, [{ transform: 'scale(' + from + ')' }, { transform: 'scale(' + to + ')' }], duration, easing);
  }
  function beginCrt() {
    isTransitioning = true;
    $('crt-fx').classList.remove('hidden');
  }
  function endCrt() {
    crtAnimations.forEach(a => a.cancel());
    crtAnimations = [];
    $('crt-fx').classList.add('hidden');
    $('crt-dark').classList.remove('solid');
    isTransitioning = false;
  }
  /* ---------- arka kasa odası geçişi ---------- */
  const turnMs = () => (game.state.decor.deriKoltuk ? 150 : 300);
  let turnRun = 0;
  function turn(toVault, done) {
    Audio.play('turn');
    vaultBox.classList.remove('hidden');
    const out = toVault ? $('gise') : vaultBox, into = toVault ? vaultBox : $('gise'), dir = toVault ? 1 : -1;
    const token = ++turnRun, TURN = turnMs();
    const end = () => { if (token !== turnRun) return; endCrt(); vaultBox.classList.toggle('hidden', !toVault); $('gise').style.visibility = toVault ? 'hidden' : ''; done(); };
    $('gise').style.visibility = '';
    if (motionOff()) return end();
    endCrt();
    vaultBox.classList.remove('hidden');
    isTransitioning = true;
    crt(out, [{ transform: 'perspective(1400px) translateX(0) rotateY(0)' }, { transform: 'perspective(1400px) translateX(' + -100 * dir + '%) rotateY(' + 32 * dir + 'deg)' }], TURN, 'cubic-bezier(.5,0,.3,1)');
    crt(into, [{ transform: 'perspective(1400px) translateX(' + 100 * dir + '%) rotateY(' + -32 * dir + 'deg)' }, { transform: 'perspective(1400px) translateX(0) rotateY(0)' }], TURN, 'cubic-bezier(.5,0,.3,1)');
    later(TURN, end);
  }
  function enterVault() {
    if (busy || isTransitioning || !overlay.classList.contains('hidden') || osOpen()) return;
    if (!game.goVault()) { Audio.play('denied'); return; }
    setUv(false);
    toggleRules(false);
    closeCard();
    if (drag) endDrag();
    releaseStamp();
    room.hush();
    toast.classList.add('hidden');
    room.render();
    turn(true, () => {});
  }
  function exitVault() { if (!isTransitioning) game.leaveVault(); }
  function onVaultClosed(d) {
    Audio.setMuffled(false);
    const due = game.cashDue();
    showBag();
    hud();
    controls();
    if (d.goblin) goblin(d.first);
    turn(false, () => {
      if (due && game.vault.trayTotal()) openDrawer(true);
      const list = delayedTantrums;
      delayedTantrums = [];
      list.forEach((t, i) => later(i * 500, () => showTantrum(t)));
    });
  }
  /* Teslimat poşeti masada belirir */
  function showBag() {
    surface.querySelectorAll('.doc-bag').forEach(b => b.remove());
    const total = game.vault.trayTotal();
    if (total && game.state.customer) place(Art.cashBag(total, game.vault.state.bag), 316, 392);
  }
  /* Burhi: para kokusuna cama yapışır */
  let goblinRun = 0;
  function clearGoblin() {
    goblinRun += 1;
    booth.querySelectorAll('.goblin-fx').forEach(n => n.remove());
    booth.classList.remove('fogged');
  }
  function goblin(first) {
    clearGoblin();
    const token = ++goblinRun;
    const face = customerBox.querySelector('img'), normal = face && face.src;
    customerBox.className = 'goblin';
    if (face) face.src = normal.replace(/_(sol|sag)\./, '_on.');
    const fx = Art.goblinFx();
    booth.append(fx);
    booth.classList.add('fogged');
    bubble.classList.add('hidden');
    Audio.play('neckBreath');
    if (first) later(turnMs(), () => { Audio.play('tension'); showToast('Burhi desteleri saydı. Camdan. Burnuyla.', 2600); });
    later(2700, () => {
      if (token !== goblinRun) return;
      fx.remove();
      booth.classList.remove('fogged');
      if (game.state.customer) bubble.classList.remove('hidden');
      if (customerBox.className !== 'goblin') return;
      customerBox.className = 'breath';
      if (face) face.src = normal;
    });
  }

  const osOpen = () => game.state.pausedByOS;

  /* ---------- masa ---------- */
  function setUv(on) {
    surface.classList.toggle('uv-on', on);
    btnUv.classList.toggle('uv-on', on);
    if (on && !busy) game.markUv();
  }
  function place(doc, x, y) {
    surface.append(doc);
    doc.dataset.hx = x;
    doc.dataset.hy = y;
    moveDoc(doc, x, y);
    doc.style.zIndex = ++zTop;
  }
  function moveDoc(doc, x, y) {
    const w = doc.offsetWidth, h = doc.offsetHeight;
    const a = Math.abs(parseFloat(doc.style.getPropertyValue('--rx')) || 0) * Math.PI / 180;
    const padX = (w * Math.cos(a) + h * Math.sin(a) - w) / 2;    // dönmüş belgenin taşan köşe payı
    const padY = (w * Math.sin(a) + h * Math.cos(a) - h) / 2;
    const clamp = (v, size, limit, pad) => Math.min(Math.max(0, limit - size - pad), Math.max(pad, v));
    doc.style.left = clamp(x, w, surface.clientWidth, padX) + 'px';
    doc.style.top = clamp(y, h, surface.clientHeight, padY) + 'px';
  }
  const NOTE_SPOTS = [[15, 236], [15, 344], [15, 452], [304, 402], [552, 452], [552, 344]];
  function layDocuments(c) {
    if (c.robberyNote) place(Art.robberyNote(c.robberyNote), 240, 180);
    if (c.incomeDoc) place(Art.incomeDoc(c.incomeDoc), 20, 240);
    if (c.slip) place(Art.slip(c.slip), 304, 18);
    if (c.bill) place(Art.bill(c.bill), 16, 236);
    if (c.box) { place(Art.declaration(c.box), 16, 236); place(Art.keyCard(c.box), 60, 474); }
    if (c.idCard) place(Art.idCard(c.idCard), 2, 30);
    c.notes.forEach((n, i) => place(Art.banknote(n), ...NOTE_SPOTS[i % NOTE_SPOTS.length]));
    place(Art.ticket(c.ticketNo, c.ticketLabel), 612, 24);
    if (c.hint) surface.append(el('div', 'hint-note', c.hint));
    Audio.play('paper');
  }
  function clearDesk() {
    drag = null;
    surface.replaceChildren(...surface.querySelectorAll('.desk-ink'));     // masadaki mürekkep lekesi günlük hatıradır
    setUv(false);
  }
  function tidy() {
    const docs = surface.querySelectorAll('.doc');
    if (!docs.length || busy) return;
    docs.forEach(d => { straighten(d); moveDoc(d, Number(d.dataset.hx), Number(d.dataset.hy)); });
    game.dialogue.touch();
    Audio.play('scatter');
  }

  /* Terlik darbesi: belgeler savrulur, bazıları ters döner. factor 0..1 */
  function scatter(factor) {
    surface.querySelectorAll('.doc').forEach(doc => {
      const angle = Math.random() * Math.PI * 2, distance = (180 + Math.random() * 380) * factor;
      doc.classList.add('scattered');
      doc.style.setProperty('--rx', ((Math.random() * 2 - 1) * 32 * factor).toFixed(1) + 'deg');
      if (factor > 0.5 && Math.random() < 0.45) doc.classList.add('flipped');
      moveDoc(doc, doc.offsetLeft + Math.cos(angle) * distance, doc.offsetTop + Math.sin(angle) * distance);
      doc.style.zIndex = ++zTop;
      restartClass(doc, 'flying', 450);
    });
  }
  function straighten(doc) {
    if (!doc.classList.contains('scattered')) return false;
    doc.classList.remove('scattered', 'flipped', 'flying');
    doc.style.removeProperty('--rx');
    return true;
  }
  function slap(factor) {
    Audio.play('slap');
    if (drag) drag.doc.classList.remove('dragging');
    drag = null;
    const hit = el('div', 'slipper-hit'), text = el('div', 'sap', 'ŞAP! ŞAP!');
    hit.append(Art.slipper());
    surface.append(hit, text);
    later(120, () => { restartClass(desk, 'quake', 400); scatter(factor); });
    later(260, () => Audio.play('scatter'));
    later(520, () => hit.remove());
    later(760, () => text.remove());
  }
  function drawGlass() {
    const n = game.state.cracks;
    glass.replaceChildren(...(n ? [Art.glassCrack(n, 404)] : []));
  }

  /* ---------- fiziksel damga: çekmeceden alınır, fareyle taşınır, evraka basılır ---------- */
  let held = null, stampAt = null, pointer = { x: 800, y: 300 }, pressTimer = 0;
  const stagePoint = e => { const r = stage.getBoundingClientRect(); return { x: (e.clientX - r.left) / scale, y: (e.clientY - r.top) / scale }; };
  function moveStamp() { stampCursor.style.transform = 'translate(' + (pointer.x - 48) + 'px,' + (pointer.y - 98) + 'px)'; }
  function holdStamp(kind) {
    if (busy || isTransitioning || game.state.inVault || !game.state.customer || osOpen()) return;
    if (held === kind) return releaseStamp(true);
    if (drag) endDrag();
    held = kind;
    stampCursor.replaceChildren(Art.stampTool(kind));
    stampCursor.className = kind;
    moveStamp();
    stage.classList.add('stamping');
    btnApprove.classList.toggle('taken', kind === 'onay');
    btnReject.classList.toggle('taken', kind === 'red');
    openDrawer(true);
    Audio.play('drop');
  }
  function releaseStamp(sound) {
    if (!held) return;
    held = null;
    clearTimeout(pressTimer);
    stampCursor.className = 'hidden';
    stage.classList.remove('stamping');
    btnApprove.classList.remove('taken');
    btnReject.classList.remove('taken');
    if (sound) Audio.play('drop');
  }
  const INK = { onay: ['MASA ONAYLANDI', 'AHŞAP UYGUNDUR', 'BOŞLUK ONAYLI'], red: ['MASA REDDEDİLDİ', 'AHŞAP YETERSİZ', 'BOŞLUĞA RET'] };
  const MISS = ['Masayı damgaladınız. Masanın başvurusu yoktu.', 'Ahşap işlem görmez. Fişe basın.', 'Leke demirbaşa işlendi. Fiş hâlâ bekliyor.'];
  let misses = 0;
  /* Damga izi: tıklanan nokta izin ortasıdır */
  function inkOn(node, kind, x, y) {
    const mark = Art.stampMark(kind);
    mark.style.left = Math.round(x - 100) + 'px';
    mark.style.top = Math.round(y - 32) + 'px';
    node.append(mark);
    return mark;
  }
  function thunk() {
    Audio.play('sfx_stamp_thunk');
    restartClass(desk, 'shake', 260);
  }
  function pressStamp(e) {
    pointer = stagePoint(e);
    moveStamp();
    stampCursor.classList.remove('press');
    void stampCursor.offsetWidth;
    stampCursor.classList.add('press');
    clearTimeout(pressTimer);
    pressTimer = setTimeout(() => stampCursor.classList.remove('press'), 170);
    if (busy || !game.state.customer) return releaseStamp(true);
    const kind = held, box = surface.getBoundingClientRect(), x = (e.clientX - box.left) / scale, y = (e.clientY - box.top) / scale;
    const doc = e.target.closest('.doc');
    game.dialogue.touch();
    if (!doc) {
      const ink = el('div', 'desk-ink ' + kind), old = surface.querySelectorAll('.desk-ink');
      ink.append(el('b', '', INK[kind][misses % 3]));
      ink.style.left = Math.round(x - 74) + 'px';
      ink.style.top = Math.round(y - 30) + 'px';
      ink.style.setProperty('--turn', (Math.random() * 24 - 12).toFixed(1) + 'deg');
      if (old.length >= 12) old[0].remove();
      surface.append(ink);
      thunk();
      return showToast(MISS[misses++ % 3], 2400);
    }
    straighten(doc);
    doc.style.zIndex = ++zTop;
    const dx = x - doc.offsetLeft, dy = y - doc.offsetTop;
    if (!doc.matches('.doc-slip, .doc-robbery')) {
      inkOn(doc, kind, dx, dy);
      thunk();
      return showToast(doc.matches('.doc-id') ? 'Kimliği damgaladınız. Sahibi bunu her kontrolde anlatacak. İşlem fişte biter.' : 'Oldu bir kere. İşlem fişe basınca biter.', 2600);
    }
    stampAt = { doc, x: dx, y: dy };
    decide(kind);                                  // engellenirse mürekkep değmez, damga elde kalır
    stampAt = null;
  }
  surface.addEventListener('pointerdown', e => {
    if (!held || e.button !== 0) return;
    e.stopImmediatePropagation();
    e.preventDefault();
    suppressClick = true;
    setTimeout(() => { suppressClick = false; }, 250);
    pressStamp(e);
  }, true);
  stage.addEventListener('contextmenu', e => { if (held) { e.preventDefault(); releaseStamp(true); } });
  addEventListener('pointermove', e => { pointer = stagePoint(e); if (held) moveStamp(); });

  let drag = null, suppressClick = false;
  surface.addEventListener('pointerdown', e => {
    if (e.button !== 0 || drag || held) return;
    const doc = e.target.closest('.doc');
    if (!doc) return;
    game.dialogue.touch();
    doc.style.zIndex = ++zTop;
    const straightened = straighten(doc);
    if (straightened) Audio.play('paper');
    drag = { doc, straightened, id: e.pointerId, sx: e.clientX, sy: e.clientY, x: doc.offsetLeft, y: doc.offsetTop, moved: false };
  });
  addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = (e.clientX - drag.sx) / scale, dy = (e.clientY - drag.sy) / scale;
    if (!drag.moved) {
      if (Math.hypot(dx, dy) < 4) return;
      drag.moved = true;
      drag.doc.classList.add('dragging');
      Audio.play('paper');
    }
    moveDoc(drag.doc, drag.x + dx, drag.y + dy);
  });
  function endDrag(e) {
    if (!drag || (e && e.pointerId !== drag.id)) return;
    drag.doc.classList.remove('dragging');
    if (drag.moved || drag.straightened) {
      if (drag.moved) Audio.play('drop');
      suppressClick = true;
      setTimeout(() => { suppressClick = false; }, 0);
    }
    drag = null;
  }
  addEventListener('pointerup', endDrag);
  addEventListener('pointercancel', endDrag);
  surface.addEventListener('dragstart', e => e.preventDefault());
  surface.addEventListener('click', e => {
    const link = e.target.closest('[data-tc]');
    if (!link || suppressClick) return;
    os.copy('Kimlik No', link.dataset.tc, 'masa');
    os.prefill(link.dataset.tc);
    showToast('Kimlik No kopyalandı. ObrukOS’ta sicil kutusuna yazıldı.', 2200);
  });

  /* ---------- hesap makinesi ---------- */
  const calc = { text: '0', acc: null, op: null, fresh: true };
  function calcPress(k) {
    const value = () => Number(calc.text.replace(',', '.')) || 0;
    const show = n => { calc.text = String(Math.round(n * 10000) / 10000).replace('.', ','); };
    const run2 = () => {
      const b = value(), a = calc.acc;
      if (calc.op == null || a == null) return b;
      return calc.op === '+' ? a + b : calc.op === '−' ? a - b : calc.op === '×' ? a * b : b ? a / b : 0;
    };
    if (/^\d$/.test(k)) { calc.text = calc.fresh || calc.text === '0' ? k : (calc.text + k).slice(0, 14); calc.fresh = false; }
    else if (k === ',') { if (calc.fresh) { calc.text = '0,'; calc.fresh = false; } else if (!calc.text.includes(',')) calc.text += ','; }
    else if (k === 'C') { calc.text = '0'; calc.acc = calc.op = null; calc.fresh = true; }
    else if (k === '⌫') calc.text = calc.fresh || calc.text.length < 2 ? '0' : calc.text.slice(0, -1);
    else if (k === '%') { show(value() / 100); calc.fresh = true; }
    else {
      const r = calc.fresh && k !== '=' ? value() : run2();
      show(r);
      calc.acc = k === '=' ? null : r;
      calc.op = k === '=' ? null : k;
      calc.fresh = true;
    }
    calculator.querySelector('.calc-out').textContent = calc.text;
    Audio.play('key');
    game.dialogue.touch();
  }
  ['C', '⌫', '%', '÷', '7', '8', '9', '×', '4', '5', '6', '−', '1', '2', '3', '+', '0', ',', '='].forEach(k => {
    const b = button(k === '=' ? 'eq' : k === 'C' ? 'clr' : /\d|,/.test(k) ? '' : 'op', k, () => calcPress(k));
    calculator.querySelector('.calc-keys').append(b);
  });
  function toggleCalc() {
    calculator.classList.toggle('hidden');
    $('btn-calc').classList.toggle('active', !calculator.classList.contains('hidden'));
    Audio.play('click');
  }

  /* ---------- müşteri ---------- */
  function onCustomer({ customer: c, messy, factor, quick }) {
    busy = true;
    speaker = c;
    hideFax();
    clearDesk();
    os.newCustomer();
    clearGoblin();
    delayedTantrums = [];
    Audio.play('queueDing');
    Audio.play('footsteps');
    queueLed(true);
    customerBox.replaceChildren(Art.portrait(c.look, { size: 'gise' }));
    customerBox.className = 'enter';
    customerBox.style.animationDuration = quick ? '.66s' : '';
    drawGlass();
    later(motionOff() ? 300 : quick ? 660 : 880, () => {
      customerBox.style.animationDuration = '';
      customerBox.className = 'breath';
      layDocuments(c);
      if (messy) {
        scatter(factor);
        showToast('Masa hâlâ dağınık. Belgeye tıklayın ya da TOPLA (R).', 2600);
      }
      busy = false;
      if (surface.classList.contains('uv-on')) game.markUv();
      if (pendingSay) say(pendingSay.name, pendingSay.text);
      pendingSay = null;
      controls();
    });
    controls();
  }
  function queueLed(tick) {
    $('queue-led').replaceChildren(Art.queueLed(game.state.queueNo));
    if (tick) restartClass($('queue-led'), 'tick', 700);
  }
  function onResolved(r) {
    if (game.state.inVault) game.leaveVault();   // müşteri siz arkadayken gitti
    clearGoblin();
    if (customerBox.className === 'goblin') customerBox.className = 'breath';
    busy = true;
    later(220, releaseStamp);
    toggleRules(false);
    surface.querySelectorAll('.hint-note').forEach(b => b.remove());
    if (r.decision === 'guvenlik') {
      Audio.play('alarm');
      restartClass(booth, 'alarm', 1500);
    } else if (r.decision !== 'walkout') {
      if (stampAt) inkOn(stampAt.doc, r.decision, stampAt.x, stampAt.y);
      thunk();
    }
    if (r.outcome !== 'diyalog' && r.decision !== 'walkout') say(r.customer.robberyNote ? '???' : r.customer.name, r.customer.replies[r.decision]);
    const texts = {
      yakalandi: 'Soyguncu yakalandı! Ödül ' + signed(r.earned), kacti: r.back ? 'Söz tutulmadı: müşteri gitti, ' + money(r.back) + ' geri alındı.' : r.decision === 'walkout' ? (r.wronged ? 'Müşteri gitti. Haklıydı, Yönetim −5.' : 'Müşteri evrakı kapıp gitti.') : 'Soyguncu ret damgasını kabullenip kaçtı. Ödül yok.',
      rusvet: 'Kimse bir şey görmedi. Şimdilik.', esnetme: 'Kural esnetildi. Denetim riski birikti.' + (r.extra ? ' Gelir ' + signed(r.extra) : ''), firsat: 'Red geçerli, ama karşı teklifle kurtarılabilirdi.' + (r.extra ? ' Kaçan fırsat ' + signed(r.extra) : ''),
      onaylandi: 'Onaylandı. Prim ' + signed(r.earned), sayim: 'Teslim edilen tutar tutmadı!', ihbar: 'Güvenlik devraldı. Ödül ' + signed(r.earned), diyalog: 'İşlem tamam.',
      donus: r.storm ? '' : r.commission ? 'Yatırımcı memnun. Komisyon ' + signed(r.commission) : 'Vade kapandı. Komisyon yok, sitem var.', tahsilat: 'Tahsilat tutarı yanlış!'
    };
    if (r.earned) later(350, () => Audio.play('coin'));
    const text = texts[r.outcome] || (r.earned ? 'Doğru işlem. Prim ' + signed(r.earned) + (r.proven ? ' (kanıtlı)' : '') : '');
    if (text) showToast(text + (r.counted ? ' · Tam sayım ' + signed(r.counted) : '') + (r.clean ? ' · Temiz ayıklama ' + signed(r.clean) : ''), 3000);
    if (r.decision === 'onay' || r.decision === 'red') openDrawer(true);
    const linger = r.tantrum || r.outcome === 'diyalog' || r.decision === 'walkout' ? 900 : 0;
    later(1100 + linger, () => {
      customerBox.className = 'leave';
      clearDesk();
    });
    later(1450 + linger, () => {
      customerBox.className = 'hidden';
      customerBox.replaceChildren();
      bubble.classList.add('hidden');
      busy = false;
      setMood(0, null);
      if (!pinned) openDrawer(false);
      controls();
    });
    controls();
    hud();
  }

  /* ---------- faks ---------- */
  function hideFax() { fax.classList.add('hidden'); }
  function onCitation(c) {
    fax.replaceChildren(
      Art.faxHeader(), el('div', 'fax-title', c.title), ...c.lines.map(l => el('div', 'fax-line', l)), el('div', 'fax-fine', c.fineText),
      button('fax-close', 'OKUDUM, ANLADIM, UTANDIM', hideFax)
    );
    if (game.state.inVault) game.leaveVault();   // faks önde çıkar
    faxPending = true;
    later(500, () => { faxPending = false; toast.classList.add('hidden'); fax.classList.remove('hidden'); Audio.play('fax'); });
    hud();
  }
  let faxPending = false;

  /* ---------- katman ekranları ---------- */
  function showOverlay(panel, focusMain = true) {
    overlay.replaceChildren(panel);
    overlay.scrollTop = 0;
    overlay.classList.remove('hidden');
    const main = panel.querySelector('.btn-main');
    if (main && focusMain) main.focus({ preventScroll: true });
  }
  function hideOverlay() {
    overlay.classList.add('hidden');
    overlay.replaceChildren();
  }
  function actions(...buttons) {
    const box = el('div', 'actions');
    box.append(...buttons);
    return box;
  }
  function lines(list) {
    const box = el('div', 'lines');
    box.append(...list.map(t => el('p', '', t)));
    return box;
  }
  function motionReduced() {
    let saved = null;
    try { saved = localStorage.getItem('mor-obruk-hareket'); } catch (e) { /* depolama kapalı */ }
    return saved ? saved === 'kapali' : matchMedia('(prefers-reduced-motion: reduce)').matches;
  }
  function setMotion(reduced) { document.documentElement.classList.toggle('reduced-motion', reduced); }
  function motionButton() {
    const reducedNow = () => document.documentElement.classList.contains('reduced-motion');
    const label = () => 'HAREKET EFEKTLERİ: ' + (reducedNow() ? 'KAPALI' : 'AÇIK');
    const b = button('btn-alt', label(), () => {
      setMotion(!reducedNow());
      try { localStorage.setItem('mor-obruk-hareket', reducedNow() ? 'kapali' : 'acik'); } catch (e) { /* depolama kapalı */ }
      b.textContent = label();
      Audio.play('click');
    });
    return b;
  }
  /* ---------- kayıtlar ---------- */
  const short = n => (Math.abs(n) >= 1e6 ? (n / 1e6).toFixed(1).replace('.', ',') + 'M' : Math.round(n / 1000) + 'K') + ' OBD';
  const saveLabel = d => 'GÜN ' + String(d.day).padStart(2, '0') + ' | ' + short(d.cash);
  /* İlk tık sorar, ikinci tık yapar */
  function sure(cls, text, question, fn) {
    let armed = false;
    const b = button(cls, text, () => {
      Audio.play('click');
      if (!armed) { armed = true; b.textContent = question; b.classList.add('armed'); return; }
      fn();
    });
    return b;
  }
  function slotScreen(back, snapshot) {
    const p = el('div', 'panel'), list = el('div', 'slots');
    p.append(el('h1', '', 'KAYIT SLOTLARI'), el('p', '', snapshot ? 'Bu sabahın görüntüsü seçtiğiniz slota yazılır.' : 'Her kayıt bir sabahın görüntüsüdür: yüklenince o günün başına dönersiniz.'));
    const row = (slot, title) => {
      const d = saves.load(slot), r = el('div', 'slot'), box = el('div', 'slot-actions');
      r.append(el('b', '', title), el('span', '', d ? saveLabel(d) + ' · ' + new Date(d.savedAt).toLocaleString('tr', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : 'boş'), box);
      const write = () => { const ok = saves.save(slot, snapshot); if (ok) dispatch('GAME_SAVED', { slot }); showToast(ok ? title + ' yazıldı: ' + saveLabel(snapshot) : 'Tarayıcı kaydetmeye izin vermiyor.', 2600); slotScreen(back, snapshot); };
      if (snapshot && slot !== 'auto') box.append(d ? sure('btn-alt', 'ÜSTÜNE YAZ', 'EMİN MİSİNİZ?', write) : button('btn-alt', 'BURAYA KAYDET', write));
      if (!snapshot && d) box.append(button('btn-alt', 'YÜKLE', () => { Audio.init(); newGame(d); }), sure('btn-alt danger', 'SİL', 'SİLİNSİN Mİ?', () => { saves.remove(slot); slotScreen(back, snapshot); }));
      list.append(r);
    };
    if (!snapshot) row('auto', 'OTOMATİK');
    for (let i = 1; i <= saves.SLOTS; i++) row(String(i), 'SLOT ' + i);
    p.append(list, actions(button('btn-main', 'GERİ', () => { Audio.play('click'); back(); })));
    showOverlay(p);
  }
  /* Yeni kariyer: memur sınıfı ve miras dükkânı */
  let chosen = 'stajyer';
  function careerScreen() {
    const B = FVD.Branch, meta = saves.meta, p = el('div', 'panel career'), grid = el('div', 'class-grid');
    p.append(el('h1', '', 'YENİ KARİYER'), el('p', '', 'Personel dosyanızı seçin. Sonradan değişmez, dosya kilitlidir, anahtarı da dosyadadır.'));
    B.CLASSES.forEach(c => {
      const b = button('class-card' + (c.id === chosen ? ' sel' : ''), '', () => { chosen = c.id; Audio.play('click'); careerScreen(); }), good = el('ul', 'good'), bad = el('ul', 'bad');
      good.append(...c.perks.map(t => el('li', '', t)));
      bad.append(...c.cons.map(t => el('li', '', t)));
      b.setAttribute('aria-pressed', c.id === chosen);
      b.append(el('b', '', c.name), el('i', '', c.desc), good, bad);
      grid.append(b);
    });
    p.append(grid);
    if (meta.legacyTotal > 0) {
      const shop = el('div', 'legacy-shop');
      B.LEGACY.forEach(l => {
        const n = meta.legacyPerks[l.id] || 0, full = n >= l.max, row = el('div', 'legacy-row');
        const b = button('', full ? 'TAMAM' : l.cost + ' PUAN', () => { meta.legacy -= l.cost; meta.legacyPerks[l.id] = n + 1; saves.saveMeta(); Audio.play('sfx_upgrade_buy'); careerScreen(); });
        b.disabled = full || meta.legacy < l.cost;
        row.append(el('b', '', l.name + ' ' + n + '/' + l.max), el('span', '', l.desc), b);
        shop.append(row);
      });
      p.append(el('h2', '', 'MİRAS: ' + meta.legacy + ' PUAN'), shop);
    }
    p.append(actions(button('btn-main', 'İŞE BAŞLA', startCareer), button('btn-alt', 'GERİ', () => { Audio.play('click'); menuScreen(); })));
    showOverlay(p);
  }
  function startCareer() {
    Audio.init();
    Audio.play('click');
    game.state.runId = Date.now();
    game.hq.begin(chosen, saves.meta.legacyPerks);
    const lesson = !saves.meta.tutorialDone;
    game.setTutorial(lesson);
    game.startDay(1);
    if (lesson) tutorial.start();
  }
  function menuScreen() {
    const p = el('div', 'panel menu');
    p.append(Art.logo(), el('h1', '', Content.GAME.title), el('h2', '', Content.GAME.branch), el('p', '', Content.GAME.tagline),
      ...(saves.load('auto') ? [] : [lines(Content.GAME.intro)]), el('p', 'disclaimer', Content.GAME.disclaimer),
      actions(...menuButtons()), actions(lessonButton(), soundscapeButton(), motionButton()), el('span', 'build-menu', Content.GAME_VERSION));
    showOverlay(p);
  }
  function menuButtons() {
    const auto = saves.load('auto'), any = auto || [1, 2, 3].some(i => saves.load(String(i))), list = [];
    if (auto) list.push(button('btn-main', '▶ DEVAM ET — ' + saveLabel(auto), () => { Audio.init(); Audio.play('click'); newGame(auto); }));
    list.push(auto && auto.day > 1 ? sure('btn-alt', 'YENİ KARİYER', 'OTOMATİK KAYIT SİLİNİR. EMİN MİSİNİZ?', careerScreen) : button(auto ? 'btn-alt' : 'btn-main', 'YENİ KARİYER', () => { Audio.init(); Audio.play('click'); careerScreen(); }));
    if (any) list.push(button('btn-alt', 'KAYIT SLOTLARI', () => { Audio.play('click'); slotScreen(menuScreen); }));
    return list;
  }
  function soundscapeButton() {
    const label = () => 'MIRILTI VE AMBİYANS: ' + (Audio.hasAtmosphere() ? 'AÇIK' : 'KAPALI');
    const b = button('btn-alt', label(), () => { Audio.init(); Audio.setAtmosphere(!Audio.hasAtmosphere()); b.textContent = label(); Audio.play('click'); });
    return b;
  }
  function lessonButton() {
    const label = () => '1. GÜN EĞİTİMİ: ' + (saves.meta.tutorialDone ? 'KAPALI' : 'AÇIK');
    const b = button('btn-alt', label(), () => { saves.meta.tutorialDone = !saves.meta.tutorialDone; saves.saveMeta(); b.textContent = label(); Audio.play('click'); });
    return b;
  }

  /* ---------- sabah gazetesi: 3,5 sn, tıkla ya da Boşluk ile geçilir ---------- */
  let paperTimer = 0;
  function paperScreen(info, next) {
    const N = FVD.Newspaper, s = game.state, lead = N.byId(s.paper.lead), season = s.paper.season && info.season, p = el('div', 'panel paper');
    const pass = () => { clearTimeout(paperTimer); Audio.play('paper'); next(); };
    const stay = button('btn-alt', 'OKUYORUM, DUR', e => { e.stopPropagation(); clearTimeout(paperTimer); stay.disabled = true; stay.textContent = 'SAYFA AÇIK'; p.classList.add('held'); });
    const head = el('div', 'paper-head'), cols = el('div', 'paper-cols');
    head.append(el('span', '', 'SAYI ' + (403 + s.day)), el('b', '', 'MOR OBRUK GAZETESİ'), el('span', '', '200 OBD'));
    s.paper.side.map(N.byId).forEach(h => { const a = el('article', ''); a.append(el('h3', '', h.title), el('p', '', h.text)); cols.append(a); });
    p.append(head, el('div', 'paper-date', info.dateText), el('h1', '', lead.title), el('p', 'paper-lead', lead.text), cols);
    if (season) { const box = el('div', 'paper-season'); box.append(el('b', '', 'EKONOMİ SERVİSİ — ' + season.name.toLocaleUpperCase('tr')), el('p', '', season.desc)); p.append(box); }
    p.append(actions(button('btn-main', 'MESAİYE GEÇ (BOŞLUK)', e => { e.stopPropagation(); pass(); }), stay), el('i', 'paper-clock'));
    p.addEventListener('click', pass);
    showOverlay(p);
    Audio.play('sfx_newspaper_flip');
    clearTimeout(paperTimer);
    paperTimer = later(N.SECONDS * 1000, () => { if (p.isConnected) next(); });
  }
  function briefScreen(info) {
    const p = el('div', 'panel brief'), n = circularNodes(info, null), s = game.state, extra = [];
    if (info.boss) extra.push(el('div', 'boss-strip', 'BOSS GÜNÜ: ' + info.boss.name.toLocaleUpperCase('tr') + ' — ' + info.boss.text + ' Hedef: ' + info.boss.need + '. Ödül: ' + money(info.boss.cash) + ' + ' + info.boss.yp + ' YP.'));
    if (s.hq.scandal) extra.push(el('div', 'boss-strip scandal', 'SKANDAL: ' + game.hq.scandalDef().title + ' Bugün ObrukOS › Kurul’dan cevap verin.'));
    if (info.season) extra.push(el('div', 'season-strip', 'MEVSİM: ' + info.season.name.toLocaleUpperCase('tr') + ' — ' + info.season.desc));
    if (s.night.length) { const box = el('div', 'night'); box.append(el('b', '', 'GECE OLANLAR'), ...s.night.map(x => el('p', x.kind, x.text))); extra.push(box); }
    p.append(el('h1', '', info.title), el('h2', '', info.dateText), ...extra, ...n.head, ...n.special, n.list,
      actions(button('btn-main', 'MESAİYE BAŞLA', () => { hideOverlay(); game.beginShift(); }), button('btn-alt', 'SLOTA KAYDET', () => { Audio.play('click'); slotScreen(() => briefScreen(info), game.snapshot()); })));
    showOverlay(p);
  }
  function statsBlock(s) {
    const box = el('div', 'stats');
    [['Hizmet verilen müşteri', s.served], ['Doğru işlem', s.correct], ['Hata', s.mistakes], ['Kabul edilen teklif', s.offers + ' (' + s.upsells + ' upsell)'], ['Kapıyı çarpan', s.walkouts], ['Yakalanan sahtecilik', s.fakesCaught],
      ['Yakalanan soyguncu', s.robbersCaught], ['Kabul edilen zarf', s.bribes], ['Jaharia / YGC / Yönetim', s.factions.jaharia + ' / ' + s.factions.ygc + ' / ' + s.factions.yonetim],
      ['Banka kârına katkı', money(s.bankProfit)], ['Toplam kazanç', money(s.totalEarned)], ['Son bakiye', money(s.cash)], ['Yönetilen yatırım (kariyer)', money(game.career.state.stats.managed)]].forEach(([k, v]) => {
      const r = el('div', 'srow');
      r.append(el('span', '', k), el('span', '', String(v)));
      box.append(r);
    });
    return box;
  }
  function ledgerRow(label, amount, cls) {
    const r = el('div', 'lrow' + (cls ? ' ' + cls : ''));
    r.append(el('span', '', label), el('span', amount < 0 ? 'minus' : 'plus', cls ? money(amount) : signed(amount)));
    return r;
  }
  function reportScreen() {
    const s = game.state, r = s.report;
    const p = el('div', 'panel wide' + (s.cash < 0 ? ' bad' : ''));
    const left = el('div', 'ledger');
    left.append(el('h2', '', 'BİLANÇO'), ledgerRow('Sabahki bakiye', r.startCash, 'carry'));
    r.income.forEach(i => left.append(ledgerRow(i.label, i.amount)));
    r.expenses.forEach(i => left.append(ledgerRow(i.label, -i.amount)));
    Content.UPGRADES.filter(u => r.bought && r.bought.includes(u.id)).forEach(u => left.append(ledgerRow(u.name, -u.cost)));
    left.append(ledgerRow('KALAN BAKİYE', s.cash, 'total'),
      el('p', '', 'Yarınki zorunlu gider: ' + money(r.nextExpenses) + '. Alışverişten önce hatırlatılır, sonra hatırlanır.'));

    const right = el('div', 'shop');
    right.append(el('h2', '', 'MASA YÜKSELTMELERİ'));
    Content.UPGRADES.forEach(u => {
      const owned = !!s.upgrades[u.id], poor = s.cash < u.cost;
      const item = el('div', 'item' + (owned ? ' owned' : poor ? ' poor' : ''));
      const b = button('', owned ? 'MASADA' : 'AL ' + money(u.cost), () => {
        if (!game.buy(u.id)) return;
        (r.bought = r.bought || []).push(u.id);
        Audio.play('cash');
        hud();
        controls();
        reportScreen();
      });
      b.disabled = owned || poor;
      item.append(el('b', '', u.name), el('p', '', u.desc), b);
      right.append(item);
    });
    const cols = el('div', 'cols');
    cols.append(left, right);
    p.append(el('h1', '', 'GÜN ' + r.day + ' SONU'),
      el('p', '', r.served + ' müşteri, ' + r.correct + ' doğru işlem, ' + r.mistakes + ' hata. Banka kârına katkı ' + money(r.bankProfit) + '.' +
        (r.strikeRemoved ? ' En çok bir hatayla kapattınız: bir ihtar sicilden silindi.' : '')), cols,
      actions(button('btn-main', s.cash < 0 ? 'HESAPLA YÜZLEŞ' : 'DEVAM ET', () => { Audio.play('click'); game.finishReport(); })));
    showOverlay(p, false);   // yanlışlıkla Boşluk'a basınca mağaza atlanmasın
  }
  /* ---------- 12:30 çay molası ---------- */
  function teaScreen() {
    const B = FVD.Branch, left = game.hq.teaLeft(), picks = new Set(), p = el('div', 'panel tea'), grid = el('div', 'tea-grid');
    const until = game.state.decor.deriKoltuk ? 'gün sonuna kadar' : 'yaklaşık 14:30’a kadar';
    const go = button('btn-main', '', () => { hideOverlay(); game.drinkTea([...picks]); });
    const update = () => { go.disabled = picks.size !== left; go.textContent = picks.size === left ? 'MOLAYI BİTİR' : 'SEÇ: ' + picks.size + '/' + left; };
    B.TEA.forEach(t => {
      const b = button('tea-card', '', () => {
        if (picks.has(t.id)) picks.delete(t.id); else { if (picks.size >= left) { const first = picks.values().next().value; picks.delete(first); grid.querySelector('[data-id="' + first + '"]').classList.remove('sel'); } picks.add(t.id); }
        b.classList.toggle('sel', picks.has(t.id));
        Audio.play('click');
        update();
      });
      b.dataset.id = t.id;
      b.append(el('b', '', t.name), el('span', '', t.desc));
      grid.append(b);
    });
    p.append(el('h1', '', '12:30 — ÇAY MOLASI'), el('p', '', 'Kuyruk beş dakika bekler. ' + (left > 1 ? 'Çaycınız sayesinde iki seçim hakkınız var. ' : '') + 'Etkisi ' + until + ' sürer.'), grid, actions(go));
    update();
    Audio.play('sfx_tea_sip');
    showOverlay(p, false);
  }
  function endScreen(type, stats, citation, legacy) {
    const e = Content.ending(type, stats);
    const p = el('div', 'panel ' + (type === 'tamam' ? 'good' : 'bad'));
    p.append(el('h1', '', e.title), el('h2', '', e.subtitle), lines(e.lines));
    if (citation) p.append(lines(['SON İHTAR — ' + citation.lines.join(' ')]));
    if (legacy) p.append(lines(['MİRAS — Bu kariyerden ' + legacy.gain + ' puan kaldı' + (legacy.gain < legacy.earned ? ' (aynı kayıttan daha önce ' + (legacy.earned - legacy.gain) + ' alınmıştı)' : '') + '. Toplam ' + legacy.now + ' puan, yeni kariyerde harcanır.']));
    p.append(statsBlock(stats));
    const again = button(type === 'tamam' ? 'btn-alt' : 'btn-main', 'YENİDEN BAŞLA', () => { Audio.play('click'); newGame(); });
    if (type === 'tamam') p.append(actions(button('btn-main', 'SONSUZ MOD (4. GÜN+)', () => { Audio.play('click'); game.continueEndless(); }), again));
    else p.append(actions(again));
    showOverlay(p);
  }

  /* ---------- motor olayları ---------- */
  const handlers = {
    day(d) {
      Audio.setMuffled(false);
      busy = false;
      pendingSay = null;
      hideFax();
      releaseStamp();
      surface.querySelectorAll('.desk-ink').forEach(n => n.remove());
      clearDesk();
      os.hide();
      os.newCustomer();
      drawGlass();
      toggleRules(false);
      customerBox.className = 'hidden';
      bubble.classList.add('hidden');
      setMood(0, null);
      vaultBox.classList.add('hidden');
      $('gise').style.visibility = '';
      if (!pinned) openDrawer(false);
      queueLed();
      hud();
      controls();
      if (!d.restored && saves.save('auto', game.snapshot())) dispatch('GAME_SAVED', { slot: 'auto' });
      if (game.state.paper && !d.restored) paperScreen(d.info, () => briefScreen(d.info)); else briefScreen(d.info);
    },
    shift() { Audio.play('beep'); Audio.setAmbience(true); controls(); },
    VAULT_OPENED() { Audio.setMuffled(true); },
    TUTORIAL_STEP_DONE() { Audio.play('beep'); },
    clock() { clock(); if (game.state.inVault) room.time(); },
    hud,
    vault() { if (game.state.inVault) room.render(); },
    vaultCount(n) { if (game.state.inVault) room.count(n); },
    vaultRun(d) { Audio.play(d.pro ? 'cashCounterPro' : 'cashCounter'); },
    vaultJam() { Audio.stop('cashCounter'); Audio.play('machineJam'); if (!game.state.inVault) showToast('Arkadaki para sayma makinesi sıkıştı!', 2600); },
    vaultFake(d) { Audio.stop('cashCounterPro'); Audio.play('fakeBeep'); if (!game.state.inVault) showToast('Arkadaki makine öttü: ' + money(d.total) + ' sahte!', 3000); },
    vaultDone() { Audio.play('bundle'); },
    vaultBag: dockStatus,
    partial(p) {
      const text = 'Toplam ' + money(p.total) + ': ' + money(p.fake) + ' SAHTE, ' + money(p.real) + ' gerçek. Müşteriye sorun.';
      if (game.state.inVault) room.say(text); else later(busy ? 900 : 0, () => showToast(text, 4200));
    },
    partialAnswer(p) {
      showToast({ durust: 'Fiş ' + money(p.real) + ' olarak düzeltildi, sahteye el kondu. Fişe ONAYLA basın.', vazgecti: 'Müşteri vazgeçti. Fişe REDDET basın; sahteye tutanakla el konur.', dolandirici: 'Bu müşteri biliyordu! Tezgâh altındaki GÜVENLİK düğmesi (3) ödül getirir.' }[p.answer], 4600);
      if (p.answer === 'dolandirici') restartClass(btnSecurity, 'pulse', 4000);
      hud();
    },
    storm(d) {
      later(motionOff() ? 300 : 900, () => {
        Audio.play('glassThud');
        Audio.play('shout');
        restartClass(booth, 'punch', 250);
        restartClass(desk, 'shake', 260);
        showToast('ŞUBE BASILDI! ' + d.customer.name + ', ' + d.portfolio.code + ' sertifikasının hesabını soruyor.', 4600);
      });
    },
    settled() { os.refresh(); },
    marketTick() { os.refresh(); },
    PERSONAL_ORDER_FILLED(o) { if (o.when === 'sabah') return later(700, () => Audio.play('sfx_stop_loss_trigger')); Audio.play('sfx_stop_loss_trigger'); showToast(o.text, 5200); os.refresh(); },
    LIFE_TIER_UPGRADED() { hud(); },
    UPGRADE_NODE_BOUGHT() { hud(); controls(); },
    EQUITY_PURCHASED() { hud(); },
    staff() { hud(); },
    GOAL_COMPLETED(d) { later(1500, () => { Audio.play('perk'); showToast('HEDEF TAMAM: ' + d.goal.text + '. ' + signed(d.goal.cash) + ' ve ' + String(d.yp).replace('.', ',') + ' YP.', 4200); hud(); }); },
    CONTRACT_SETTLED(r) { Audio.play(r.ok ? 'cash' : 'sfx_scandal_gavel'); showToast(r.ok ? 'KONTRAT TUTTU: ' + r.contract.client + '. ' + signed(r.amount) : 'KONTRAT DAVASI: ' + r.contract.client + '. ' + signed(-r.amount), 4200); },
    SCANDAL_TRIGGERED() { later(600, () => Audio.play('sfx_scandal_gavel')); },
    voteOpen() { later(900, () => Audio.play('sfx_scandal_gavel')); },
    voteResult() { Audio.play('sfx_scandal_gavel'); hud(); },
    scandalClosed(r) { Audio.play('sfx_scandal_gavel'); hud(); if (r.how === null) showToast('Skandala cevap vermediniz. Basın verdi: ' + signed(-r.cost), 4200); },
    bossResult(d) { Audio.play(d.won ? 'win' : 'sigh'); showToast(d.won ? 'BOSS GÜNÜ KAZANILDI: ' + d.boss.name + '. ' + signed(d.boss.cash) + ' ve ' + String(d.yp).replace('.', ',') + ' YP.' : 'BOSS GÜNÜ GEÇTİ: ' + d.boss.name + '. Ödül başka memura kaldı. Başka memur yok.', 4600); },
    ownerSaved(d) { later(700, () => showToast('Üçüncü ihtar! Ama şube sizin: kendinizi kovamadınız. Ceza ' + money(d.fine) + ', sicil sıfırlandı.', 6000)); hud(); },
    pardoned(d) { showToast(d.by + ' kullanıldı: ihtar yazılmadı.', 3600); },
    covered() { showToast('Denetim dosyası “dayınız arayınca” kapandı. Bu ilk ve sondu.', 4200); },
    reasonForgiven(d) { showToast('Ret gerekçesi yanlıştı' + (d.chosen ? ' (' + d.chosen + ')' : '') + '. Hukuk dalı bugünlük düzeltti: ceza yok, prim de yok.', 4400); },
    guarded(d) { Audio.play('alarm'); showToast('Özel Güvenlik soyguncuyu kapıda yakaladı. Ödül ' + signed(d.amount), 3600); hud(); },
    assisted(d) { Audio.play('coin'); showToast('Gişe Asistanı ' + d.name + ' ile yan gişede ilgilendi. ' + signed(d.amount), 2800); hud(); },
    billWarning() { later(1000, () => { const b = surface.querySelector('.doc-bill'); if (b) b.append(el('span', 'fake-badge', '⚠ SAHTE FATURA ŞÜPHESİ')); Audio.play('fakeBeep'); }); },
    overtime(d) { Audio.play('queueDing'); showToast('ÇİFT KUYRUK: kepenk yarıda. ' + d.left + ' müşteri daha alabilirsiniz; 20 saniye çağırmazsanız mesai biter.', 5000); },
    TEA_BREAK_OPENED() { teaScreen(); },
    teaDone(d) {
      Audio.play('sfx_tea_sip');
      hud();
      const T = FVD.Branch.TEA;
      showToast('Mola bitti: ' + d.picks.map(id => T.find(t => t.id === id).name).join(' ve ') + '.', 3200);
      if (d.picks.includes('islem')) { os.tab('inv', 'sahsi'); openOs('invest_desk'); } else if (d.picks.includes('kulis')) openOs('obruk_news');
    },
    luxury() { hud(); controls(); },
    sip() { Audio.play('sfx_tea_sip'); decor(); showToast('Ekstra yudum: müşteriye de bir fincan. Sabır yenilendi.', 2600); },
    policySold(p) { Audio.play('coin'); showToast('Poliçe satıldı: ' + p.name + '. Prim ' + signed(p.premium), 3000); },
    osPolicy() { renderChoices(); },
    seri(d) { later(1300, () => { Audio.play('coin'); showToast('SERİ MEMUR PRİMİ: 10 doğru işlem, ' + signed(d.amount), 3000); }); },
    badge(b) { badges.push(b); if (badges.length === 1) later(1700, () => { const list = badges; badges = []; Audio.play('perk'); showToast('ROZET KAZANILDI — ' + list.map(x => x.name).join(' · ') + '. ObrukOS › Kariyer’de duvara asıldı.', 4200); }); },
    seized(c) {
      surface.querySelectorAll('.doc[data-fake="1"]').forEach(d => d.remove());
      const slip = surface.querySelector('.doc-slip');
      if (slip) { slip.querySelector('.amount').append(el('s', 'slip-old', dots(c.partial.total))); }
    },
    spoken(d) {
      openDrawer(true);
      dockStatus();
      if (d.decision === 'red') showToast('Karar söylendi. REDDET damgasını alıp (2) fişe basın.', 3200);
      else if (!game.cashDue() || game.vault.trayTotal()) showToast('Söz verildi. ONAYLA damgasını alıp (1) fişe basın.', 3200);
      else showToast('Söz verildi. Önce kasadan ' + money(game.cashDue()) + ' hazırlayın (S).', 3600);
    },
    countMissing() { Audio.play('denied'); showToast('Desteler sayılmadı; eksik çıkabilir. Kasa odasında makineden geçirin (S) ya da damgayı bir daha basın.', 4200); },
    refused() { Audio.play('denied'); showToast('Bu müşteriyi az önce sözle reddettiniz. Artık yalnız REDDET.', 3200); },
    vaultCue(d) { Audio.play(d.sfx); room.say(d.text); },
    vaultBlocked() { Audio.play('denied'); showToast('Soyguncuya arkanızı dönmeyin!', 2400); },
    VAULT_CLOSED: onVaultClosed,
    cashMissing(d) { Audio.play('denied'); restartClass(codeBadge, 'nudge', 600); openDrawer(true); dockStatus(); showToast('Önce kasadan ' + money(d.target) + ' hazırlayın (S). Yine de basarsanız eksik teslim sayılır.', 4200); },
    promised() { Audio.play('denied'); showToast('Müşteriye onay sözü verdiniz, karşılığını da aldınız. Artık yalnız ONAYLA.', 3200); },
    slipChanged(c) {
      const old = surface.querySelector('.doc-slip');
      if (old) {
        const x = old.offsetLeft, y = old.offsetTop, fresh = Art.slip(c.slip);
        fresh.append(...old.querySelectorAll('.stamp-mark'));
        old.remove();
        place(fresh, x, y);
      }
      dockStatus();
    },
    customer: onCustomer,
    say(d) {
      if (game.state.inVault) room.say(d.text);
      if (busy && game.state.customer && customerBox.className === 'enter') pendingSay = d;
      else say(d.name, d.text);
    },
    choices() { renderChoices(); dockStatus(); },
    mood(d) { setMood(d.patience, d.mood); },
    patience(d) { setMood(d.patience, d.mood); if (game.state.inVault) room.time(); },
    sfx(name) { Audio.play(name); },
    resolved: onResolved,
    citation: onCitation,
    codeMissing(d) {
      Audio.play('denied');
      openDrawer(true);
      restartClass(codeBadge, 'nudge', 600);
      showToast(d.reason + ' Yine de basarsanız: PROSEDÜRSÜZ İŞLEM ihtarı.', 4200);
    },
    OS_OPENED() { releaseStamp(); toggleRules(false); },
    OS_CLOSED() {
      os.hide();
      hud();
      controls();
      const code = game.os.state.activeDecisionCode;
      if (code && !code.invalidReason && code.type !== 'COUNTER' && code.type !== 'UPSELL') openDrawer(true);
    },
    strikeCleared() { later(1200, () => { Audio.play('perk'); showToast('Art arda 4 temiz işlem: bir ihtar sicilden düştü.', 3400); }); },
    osBlocked() { Audio.play('denied'); showToast('Kriz anında bilgisayar kullanılamaz — GÜVENLİK düğmesine basın!', 3000); },
    osCode() { dockStatus(); pcStatus(); },
    osFlag() { renderChoices(); },
    osMatch() { renderChoices(); },
    osReport() { restartClass(btnSecurity, 'pulse', 4000); },
    intel() { pcStatus(); },
    offer(code) { openDrawer(true); Audio.play('cash'); showToast('Müşteri kabul etti: ' + Content.formatTL(code.payload.amount) + ' / ' + code.payload.termMonths + ' ay. Şimdi ONAYLA.', 3600); updateSlip(code.payload); },
    shield() { later(700, () => showToast('Burhi’nin kartviziti cebinizde: sıradaki para cezası yarıya iner.', 3800)); },
    scandal() { showToast('Basın krizi: yarın müşteriler daha sabırsız gelecek.', 3600); },
    auditPassed(d) { showToast('Müfettiş %' + d.risk + ' riskle dosyaya baktı, esnedi, geçti.', 3000); },
    fxSpike() {
      os.spike();
      Audio.play('alarm');
    },
    message(m) {
      Audio.play('message');
      showToast((m.urgent ? 'ACİL — ' : '✉ ' + m.from + ': ') + (m.urgent ? m.text : m.title), m.urgent ? 6500 : 2600);
      renderRules();
      hud();
      dockStatus();
      os.refresh();
    },
    factions(d) {
      factionHud();
      const g = document.querySelector('#hud-factions [data-f="' + d.faction + '"]');
      if (d.delta) restartClass(g, d.delta > 0 ? 'up' : 'down', 900);
    },
    perkOpen(k) {
      openedPerks.push(k);
      if (openedPerks.length === 1) later(900, () => {
        const list = openedPerks;
        openedPerks = [];
        Audio.play('perk');
        showToast('PERK AÇILDI — ' + list.map(x => Content.FACTIONS[x.faction].name + ': ' + x.name).join(' · ') +
          (list.some(x => x.active) ? '. ObrukOS › Fraksiyon Ağı’ndan kullanın.' : ''), 5000 + 1500 * (list.length - 1));
      });
    },
    perkUsed(d) {
      Audio.play('perk');
      const texts = { ifsa: 'Genelge ifşa edildi. Yönetim “öyle bir şey demedik” dedi.', ortbas: 'Bir ihtar dosyadan düştü. Dosya da düştü.', erteleme: 'Bugünkü kriz iptal; en erken yarın. Kriz anlayışla karşıladı.' };
      showToast(texts[d.id], 4000);
      hud();
    },
    rulesChanged: renderRules,
    crisisWarning(m) {
      Audio.play('phone');
      showToast('VIP TERMİNAL: ' + clockText(m.minute) + ' itibarıyla kural değişecek. ' + m.title, 6000);
    },
    bribeResult(b) {
      Audio.play(b.accepted ? 'cash' : 'click');
      showToast(b.accepted ? 'Zarf cebinizde. ONAYLA derseniz denetim riski, REDDET derseniz iade.' : 'Zarf geri itildi. Normal prosedür.', 4500);
      hud();
    },
    tantrum(d) {
      if (game.state.inVault || (isTransitioning && !vaultBox.classList.contains('hidden'))) {
        if (d.type === 'cam') Audio.play(d.blocked ? 'thud' : 'glass');
        delayedTantrums.push(d);
      } else later(d.leaving ? 550 : 0, () => showTantrum(d));
    },
    shiftOver(d) {
      Audio.play('shift');
      if (d.waiting) showToast('Mesai bitti. Masadaki son müşteriyi tamamlayın.', 3600);
      controls();
    },
    report() {
      Audio.setAmbience(false);
      hideFax();
      Audio.play('cash');
      hud();
      controls();
      reportScreen();
    },
    over(d) {
      Audio.setAmbience(false);
      Audio.setMuffled(false);
      os.hide();
      hud();
      controls();
      saves.remove('auto');                        // biten koşuya devam edilmez; slotlar kalır
      // Aynı koşu slottan tekrar tekrar bitirilse de miras bir kez, en yüksek haliyle yazılır
      const meta = saves.meta, id = String(d.runId || 0), gain = Math.max(0, d.legacy - (meta.runs[id] || 0));
      meta.runs[id] = Math.max(d.legacy, meta.runs[id] || 0);
      Object.keys(meta.runs).slice(0, -20).forEach(old => { delete meta.runs[old]; });
      meta.legacy += gain;
      meta.legacyTotal += gain;
      saves.saveMeta();
      later(d.type === 'kovulma' ? 2600 : 0, () => {
        hideFax();
        Audio.play('gameover');
        endScreen(d.type, d.stats, d.citation, { earned: d.legacy, gain, now: meta.legacy });
      });
    },
    complete(d) {
      Audio.play('win');
      endScreen('tamam', d.stats, null);
    }
  };
  function showTantrum(d) {
    const face = customerBox.querySelector('img');
    if (face) face.src = face.src.replace('_sol.', '_sag.').replace('_left.', '_right.');
    if (d.type === 'cam') {
      Audio.play(d.blocked ? 'thud' : 'glass');
      restartClass(booth, 'punch', 250);
      restartClass(desk, 'shake', 260);
      drawGlass();
      showToast(d.blocked ? 'Cam dayandı. Yumruk dayanmadı.' : 'GİŞE CAMI ÇATLADI! Tamiri akşam bilançoya yazılacak.', 3600);
    } else slap(d.factor);
  }
  /* Kabul edilen teklif fişe yansır */
  function updateSlip(p) {
    const slip = surface.querySelector('.doc-slip');
    if (!slip) return;
    const note = el('div', 'slip-revised', 'YENİ KOŞUL: ' + Content.formatTL(p.amount) + ' / ' + p.termMonths + ' ay');
    slip.querySelectorAll('.slip-revised').forEach(n => n.remove());
    slip.append(note);
  }

  let storage = null;
  try { storage = localStorage; } catch (e) { /* depolama kapalı */ }
  const saves = FVD.SaveManager.create(storage);
  function dispatch(type, data) {
    if (handlers[type]) handlers[type](data);
    if (tutorial) tutorial.event(type, data);
  }
  let tutorial = null;
  /* data: kayıt; verilirse menü yerine o sabah açılır */
  function newGame(data) {
    run += 1;
    typing = null;
    speaker = null;
    Audio.setAmbience(false);
    Audio.setMuffled(false);
    releaseStamp();
    endCrt();
    openedPerks = [];
    badges = [];
    faxPending = false;
    clearTimeout(toastTimer);
    toast.classList.add('hidden');
    booth.classList.remove('alarm', 'punch', 'fogged');
    booth.querySelectorAll('.goblin-fx').forEach(n => n.remove());
    delayedTantrums = [];
    vaultBox.classList.add('hidden');
    $('gise').style.visibility = '';
    pinned = false;
    drawer.classList.remove('open', 'pinned');
    desk.classList.remove('shake', 'quake');
    busy = false;
    clearTimeout(paperTimer);
    tutorial.finish(true);
    game = FVD.Game.engine = Engine.create({ content: Content, store: saves.career, emit: dispatch });
    os.reset();
    os.hide();
    hideFax();
    clearDesk();
    drawGlass();
    queueLed();
    customerBox.className = 'hidden';
    bubble.classList.add('hidden');
    setMood(0, null);
    hud();
    controls();
    if (data) game.restore(data); else menuScreen();
  }

  /* ---------- girdiler ---------- */
  function callNext() { if (!busy) game.callNext(); }
  function decide(d) {
    if (busy || isTransitioning || game.state.inVault) return;
    if (d === 'guvenlik') releaseStamp();
    return game.decide(d);
  }
  function toggleUv() { if (game.state.inVault) return; setUv(!surface.classList.contains('uv-on')); game.dialogue.touch(); Audio.play('uv'); }
  function toggleSound() { Audio.init(); Audio.toggleMuted(); soundLabel(); Audio.play('click'); }

  btnNext.addEventListener('click', callNext);
  btnSecurity.addEventListener('click', () => decide('guvenlik'));
  btnApprove.addEventListener('click', () => holdStamp('onay'));
  btnReject.addEventListener('click', () => holdStamp('red'));
  btnUv.addEventListener('click', toggleUv);
  bubble.addEventListener('click', finishTyping);
  $('btn-sip').addEventListener('click', () => { if (!busy) game.sip(); });
  $('btn-calc').addEventListener('click', toggleCalc);
  $('btn-tidy').addEventListener('click', tidy);
  $('pc').addEventListener('click', () => openOs());
  $('hud-more').addEventListener('click', () => {
    const open = hudCard.classList.toggle('hidden') === false;
    $('hud-more').setAttribute('aria-expanded', open);
    Audio.play('paper');
  });
  $('btn-factions').addEventListener('click', () => {
    if (game.state.day < 2) return showToast('Fraksiyon Ağı 2. gün açılır.', 2400);
    openOs('faction_net');
  });
  $('btn-circulars').addEventListener('click', () => { closeCard(); toggleRules(true); });
  $('drawer-tab').addEventListener('click', toggleDrawer);
  $('drawer-pin').addEventListener('click', () => { pinned = !pinned; drawer.classList.toggle('pinned', pinned); Audio.play('click'); });
  $('btn-vault').addEventListener('click', enterVault);
  $('btn-sound').addEventListener('click', toggleSound);
  $('btn-rules').addEventListener('click', () => toggleRules());
  $('btn-rules-close').addEventListener('click', () => toggleRules(false));
  document.querySelectorAll('.rb-tabs button').forEach(b => b.addEventListener('click', () => { rbTab = b.dataset.rb; Audio.play('paper'); renderRules(); }));
  stage.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (b && !overlay.contains(b) && !$('os').contains(b)) b.blur();     // boşluk tuşu son düğmeyi tekrar tetiklemesin
  });
  document.addEventListener('pointerdown', () => Audio.init(), { capture: true });
  document.addEventListener('keydown', e => {
    Audio.init();
    if (isTransitioning) { e.preventDefault(); return; }
    if (!overlay.classList.contains('hidden')) return;
    if (e.key === 'Tab') {
      e.preventDefault();
      if (e.repeat) return;
      if (osOpen()) exitOs(); else openOs();
      return;
    }
    if (game.state.inVault) {
      const k = e.key.toLocaleLowerCase('tr');
      if (!e.repeat && (k === 's' || k === 'escape')) { e.preventDefault(); exitVault(); }
      else if (!e.repeat && k === 'm') toggleSound();
      return;
    }
    if (osOpen()) {
      if (os.key(e)) e.preventDefault();
      return;
    }
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    if (!calculator.classList.contains('hidden')) {
      const k = { '*': '×', 'x': '×', '/': '÷', '-': '−', '+': '+', '.': ',', ',': ',', '%': '%', '=': '=', Enter: '=', Backspace: '⌫', Delete: 'C' }[e.key] || (/^\d$/.test(e.key) ? e.key : null);
      if (k) { e.preventDefault(); calcPress(k); return; }
    }
    const map = {
      ' ': callNext, '1': () => holdStamp('onay'), '2': () => holdStamp('red'), escape: () => releaseStamp(true), '3': () => decide('guvenlik'),
      u: toggleUv, g: () => toggleRules(), c: toggleCalc, r: tidy, m: toggleSound, s: enterVault, d: toggleDrawer
    };
    const fn = map[e.key.toLocaleLowerCase('tr')];
    if (fn) { e.preventDefault(); fn(); }
  });
  addEventListener('resize', fit);

  /* ---------- döngü ---------- */
  let last = performance.now();
  function frame(now) {
    typeFrame(now);
    const dt = Math.min(0.25, Math.max(0, (now - last) / 1000));   // sekme arkadayken zaman birikmesin
    last = now;
    const waitingFax = game.state.phase === 'closing' && !game.state.customer && (faxPending || !fax.classList.contains('hidden'));
    if (overlay.classList.contains('hidden') && !waitingFax) game.tick(dt);
    if (game.teaReady() && !busy && !isTransitioning && overlay.classList.contains('hidden') && fax.classList.contains('hidden') && !faxPending) game.openTea();
    tutorial.frame();
    requestAnimationFrame(frame);
  }

  FVD.Game = { engine: null, newGame };
  $('booth-scene').append(Art.boothScene());
  $('pc').querySelector('.pc-art').append(Art.pc());
  document.querySelectorAll('.desk-item[data-item]').forEach(b => b.prepend(Art.deskItem(b.dataset.item)));
  btnNext.querySelector('.bell').append(Art.bell());
  btnApprove.querySelector('.stamp-art').append(Art.stampTool('onay'));
  btnReject.querySelector('.stamp-art').append(Art.stampTool('red'));
  os = FVD.Game.os = FVD.ObrukOS.create({
    game: () => game, scale: () => scale, onExit: exitOs, sound: toggleSound, soundOn: () => !Audio.isMuted(), meta: () => saves.meta
  });
  room = FVD.VaultRoom.create({ root: vaultBox, game: () => game, scale: () => scale, onExit: exitVault, onSound: toggleSound });
  $('neon').append(Art.neonSign());
  $('desk-chair').append(Art.chair());
  $('btn-sip').querySelector('.sip-art').append(Art.espresso());
  tutorial = FVD.Tutorial.create({
    stage, scale: () => scale, game: () => game, os: () => os, busy: () => busy || isTransitioning, overlayOpen: () => !overlay.classList.contains('hidden'),
    onStep: no => dispatch('TUTORIAL_STEP_DONE', { step: no }),
    onDone(skipped) { if (!game || game.state.phase === 'menu') return; saves.meta.tutorialDone = true; saves.saveMeta(); if (skipped && game.state.phase === 'shift') showToast('Eğitim kapatıldı. Genelge klasöründeki (G) İşlem Rehberi hep açık.', 3200); }
  });
  $('build-tag').textContent = $('os-build').textContent = Content.GAME_VERSION;
  soundLabel();
  setMotion(motionReduced());
  fit();
  newGame();
  requestAnimationFrame(frame);
})();
