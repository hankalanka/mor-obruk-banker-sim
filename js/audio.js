/* MOR OBRUK BANKASI - prosedürel ses efektleri (FVD.Audio). Harici dosya yok, DOM yok. */
(function () {
  'use strict';
  const FVD = (globalThis.FVD = globalThis.FVD || {});

  const STORE_KEY = 'fvd-muted', ATMOS_KEY = 'mor-obruk-ambiyans';
  const MASTER = 0.6;
  const EPS = 0.0001;      // üstel rampalar sıfıra inemez
  const MAX_VOICES = 14;   // aşılırsa en eski ses kesilir
  const FADE = 0.02;

  let ctx = null;
  let master = null;
  let noiseBuf = null;
  let muted = readMuted();
  const voices = new Set();
  const lastPlayed = Object.create(null);

  function storage() {
    return globalThis.window ? globalThis.window.localStorage : null;
  }
  function readMuted() {
    try { return storage().getItem(STORE_KEY) === '1'; } catch (e) { return false; }
  }
  function writeMuted() {
    try { storage().setItem(STORE_KEY, muted ? '1' : '0'); } catch (e) { /* depolama kapalı */ }
  }

  function rand(a, b) { return a + Math.random() * (b - a); }

  /* ---------- Sentez yapı taşları ---------- */

  function makeNoise() {
    const len = Math.floor(ctx.sampleRate * 2);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return buf;
  }

  // Zarf: sıfırdan yumuşak giriş, isteğe bağlı sabit bölüm, üstel sönüm.
  function envelope(param, t, o) {
    const a = o.a || 0.003;
    const hold = o.hold || 0;
    param.setValueAtTime(EPS, t);
    param.linearRampToValueAtTime(o.vol, t + a);
    if (hold) param.setValueAtTime(o.vol, t + a + hold);
    param.exponentialRampToValueAtTime(EPS, t + a + hold + o.dec);
    return t + a + hold + o.dec + 0.01;
  }

  function attach(v, src, chain, start, end, offset) {
    const rec = { src: src, chain: chain };
    v.live.add(rec);
    src.onended = function () {
      try {
        src.onended = null;
        src.disconnect();
        chain.forEach(function (n) { n.disconnect(); });
      } catch (e) { /* zaten kopuk */ }
      v.live.delete(rec);
      if (!v.live.size) release(v);
    };
    if (offset === undefined) src.start(start); else src.start(start, offset);
    src.stop(end);
  }

  // o: { at, f, to, glide, type, vol, a, hold, dec, lp, vib, vibDepth }
  function tone(v, o) {
    const t = v.t + (o.at || 0);
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(o.f, t);
    const end = envelope(g.gain, t, o);
    if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t + (o.glide || o.dec));
    const chain = [g];
    if (o.lp) {
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.setValueAtTime(o.lp, t);
      osc.connect(f); f.connect(g);
      chain.push(f);
    } else {
      osc.connect(g);
    }
    g.connect(v.bus);
    if (o.vib) {
      const lfo = ctx.createOscillator();
      const depth = ctx.createGain();
      lfo.frequency.setValueAtTime(o.vib, t);
      depth.gain.setValueAtTime(o.vibDepth, t);
      lfo.connect(depth); depth.connect(osc.frequency);
      attach(v, lfo, [depth], t, end);
    }
    attach(v, osc, chain, t, end);
  }

  // o: { at, filter, f, to, q, vol, a, hold, dec }
  function noise(v, o) {
    const t = v.t + (o.at || 0);
    const src = ctx.createBufferSource();
    const f = ctx.createBiquadFilter();
    const g = ctx.createGain();
    src.buffer = noiseBuf;
    src.loop = true;
    f.type = o.filter || 'bandpass';
    f.frequency.setValueAtTime(o.f, t);
    f.Q.setValueAtTime(o.q || 0.8, t);
    const end = envelope(g.gain, t, o);
    if (o.to) f.frequency.exponentialRampToValueAtTime(o.to, end);
    src.connect(f); f.connect(g); g.connect(v.bus);
    attach(v, src, [f, g], t, end, Math.random() * 1.9);
  }

  // Metalik çan: uyumsuz kısmi tonlar, tizler daha çabuk söner.
  function chime(v, at, f, vol, dec) {
    [[1, 1, 1], [2.76, 0.5, 0.6], [5.4, 0.28, 0.35], [8.93, 0.14, 0.18]].forEach(function (p) {
      tone(v, { at: at, f: f * p[0], vol: vol * p[1], a: 0.002, dec: dec * p[2] });
    });
  }

  // İnsan sesi: testere dişi kaynak, paralel formant süzgeçleri. o: { at, pitch: [[sn, Hz]...], formants: [[f, to, q, kazanç]...], vol, a, hold, dec }
  function vocal(v, o) {
    const t = v.t + (o.at || 0);
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    const end = envelope(g.gain, t, o);
    o.pitch.forEach(function (p, i) {
      if (i) osc.frequency.exponentialRampToValueAtTime(p[1], t + p[0]);
      else osc.frequency.setValueAtTime(p[1], t);
    });
    const chain = [g];
    o.formants.forEach(function (m) {
      const f = ctx.createBiquadFilter();
      const mix = ctx.createGain();
      f.type = 'bandpass';
      f.frequency.setValueAtTime(m[0], t);
      f.frequency.exponentialRampToValueAtTime(m[1], end);
      f.Q.setValueAtTime(m[2], t);
      mix.gain.setValueAtTime(m[3], t);
      osc.connect(f); f.connect(mix); mix.connect(g);
      chain.push(f, mix);
    });
    g.connect(v.bus);
    attach(v, osc, chain, t, end);
  }

  // Para sayma makinesi: kalkan motor, yaprak yaprak tıkırtı, duruş tıkı. len: tıka kadar geçen sn, rate: yaprak/sn
  function counter(v, len, rate) {
    const p = rand(0.97, 1.03);
    const run = len - 0.06;
    tone(v, { f: 62 * p, to: 118 * p, glide: 0.12, type: 'sawtooth', lp: 520, vol: 0.2, a: 0.04, hold: run - 0.12, dec: 0.08, vib: rate, vibDepth: 9 });
    noise(v, { f: 3400, q: 0.7, vol: 0.07, a: 0.05, hold: run - 0.13, dec: 0.08 });
    const n = Math.floor((run - 0.05) * rate);
    for (let i = 0; i < n; i++) {
      const at = 0.05 + i / rate;
      const g = i % 2 ? 0.82 : 1;
      noise(v, { at: at, f: rand(1700, 2300) * p, q: 1.1, vol: 0.62 * g, a: 0.002, dec: 0.026 });
      tone(v, { at: at, f: 210 * p, to: 130, type: 'triangle', vol: 0.3 * g, a: 0.002, dec: 0.024 });
    }
    noise(v, { at: len, f: 2500, q: 1.4, vol: 0.75, a: 0.001, dec: 0.03 });
    tone(v, { at: len, f: 300, to: 120, type: 'triangle', vol: 0.6, a: 0.001, dec: 0.06 });
  }

  function melody(v, notes, step, o) {
    notes.forEach(function (f, i) {
      tone(v, Object.assign({ at: i * step, f: f }, o));
    });
  }

  /* ---------- Sesler ---------- */

  const SOUNDS = {
    // Tok vuruş + kauçuk şaplağı + masanın tınlaması
    stamp(v) {
      const p = rand(0.95, 1.05);
      tone(v, { f: 170 * p, to: 42, glide: 0.11, vol: 1.15, a: 0.002, hold: 0.02, dec: 0.24 });
      tone(v, { f: 95 * p, to: 60, type: 'triangle', vol: 0.35, dec: 0.16 });
      noise(v, { filter: 'lowpass', f: 1500, to: 300, vol: 0.7, a: 0.001, dec: 0.07 });
      noise(v, { f: 2600, q: 1.2, vol: 0.22, a: 0.001, dec: 0.025 });
      tone(v, { at: 0.045, f: 230 * p, to: 190, vol: 0.12, dec: 0.12 });
    },
    paper(v) {
      const n = 2 + Math.floor(Math.random() * 2);
      let at = 0;
      for (let i = 0; i < n; i++) {
        noise(v, {
          at: at, f: rand(2200, 4200), to: rand(3000, 6200), q: rand(0.6, 1.3),
          vol: rand(0.16, 0.28), a: rand(0.01, 0.025), dec: rand(0.05, 0.1)
        });
        at += rand(0.03, 0.06);
      }
    },
    drop(v) {
      noise(v, { filter: 'lowpass', f: 900, to: 250, vol: 0.9, a: 0.002, dec: 0.08 });
      noise(v, { f: 3200, vol: 0.25, a: 0.004, dec: 0.06 });
      tone(v, { f: 120, to: 65, vol: 0.55, dec: 0.09 });
    },
    beep(v) {
      tone(v, { f: 880, type: 'square', lp: 3000, vol: 0.16, hold: 0.05, dec: 0.04 });
    },
    key(v) {
      noise(v, { f: rand(1800, 2600), q: 1.5, vol: 0.8, a: 0.001, dec: 0.03 });
      tone(v, { f: rand(280, 340), to: 180, type: 'triangle', vol: 0.32, a: 0.001, dec: 0.035 });
    },
    denied(v) {
      [0, 0.16].forEach(function (at) {
        tone(v, { at: at, f: 155, type: 'sawtooth', lp: 1100, vol: 0.2, hold: 0.08, dec: 0.05 });
        tone(v, { at: at, f: 164, type: 'square', lp: 900, vol: 0.1, hold: 0.08, dec: 0.05 });
      });
    },
    bell(v) {
      noise(v, { f: 5000, vol: 0.12, a: 0.001, dec: 0.012 });
      chime(v, 0, 1180, 0.3, 1.1);
      tone(v, { f: 1186, vol: 0.12, a: 0.002, dec: 0.9 });
    },
    // Faks el sıkışması: arama tonları, taşıyıcı, cızırtılı veri, kapanış bip'i
    fax(v) {
      tone(v, { f: 1100, vol: 0.2, hold: 0.12, dec: 0.03 });
      tone(v, { at: 0.17, f: 2100, vol: 0.16, hold: 0.16, dec: 0.03 });
      tone(v, { at: 0.38, f: 1650, type: 'square', lp: 2600, vol: 0.09, hold: 0.42, dec: 0.05, vib: 47, vibDepth: 420 });
      noise(v, { at: 0.38, f: 1900, q: 2.5, vol: 0.22, a: 0.01, hold: 0.42, dec: 0.06 });
      for (let i = 0; i < 7; i++) {
        noise(v, { at: 0.4 + i * 0.062, f: rand(900, 3000), q: 4, vol: 0.3, dec: 0.03 });
      }
      tone(v, { at: 0.94, f: 1300, vol: 0.18, hold: 0.06, dec: 0.04 });
    },
    alarm(v) {
      for (let i = 0; i < 6; i++) {
        const f = i % 2 ? 620 : 830;
        tone(v, { at: i * 0.25, f: f, type: 'square', lp: 2400, vol: 0.22, a: 0.006, hold: 0.2, dec: 0.035 });
        tone(v, { at: i * 0.25, f: f / 2, type: 'sawtooth', lp: 1400, vol: 0.12, a: 0.006, hold: 0.2, dec: 0.035 });
      }
    },
    // Mandal, çekmece kayması, dayanma vuruşu, çan
    cash(v) {
      noise(v, { f: 2400, q: 1.5, vol: 0.35, a: 0.001, dec: 0.03 });
      noise(v, { at: 0.03, f: 700, to: 1500, vol: 0.25, a: 0.03, hold: 0.04, dec: 0.08 });
      tone(v, { at: 0.15, f: 140, to: 70, vol: 0.4, dec: 0.1 });
      noise(v, { at: 0.15, f: 1800, vol: 0.2, a: 0.001, dec: 0.04 });
      chime(v, 0.18, 1568, 0.24, 0.8);
      chime(v, 0.25, 2093, 0.16, 0.7);
    },
    uv(v) {
      noise(v, { f: 3000, q: 1.5, vol: 0.2, a: 0.001, dec: 0.02 });
      tone(v, { at: 0.02, f: 180, to: 720, glide: 0.18, type: 'triangle', vol: 0.18, a: 0.02, hold: 0.08, dec: 0.22 });
      tone(v, { at: 0.02, f: 100, type: 'sawtooth', lp: 900, vol: 0.14, a: 0.03, hold: 0.15, dec: 0.2 });
    },
    message(v) {
      melody(v, [784, 1047, 784], 0.09, { type: 'square', lp: 3200, vol: 0.15, hold: 0.04, dec: 0.05 });
    },
    // Sinsi, kromatik inen fısıltı
    bribe(v) {
      melody(v, [330, 311, 294, 277], 0.13, { type: 'triangle', vol: 0.3, a: 0.008, hold: 0.04, dec: 0.12, vib: 7, vibDepth: 5 });
      noise(v, { at: 0.5, f: 3500, to: 5000, vol: 0.14, a: 0.03, dec: 0.12 });
    },
    coin(v) {
      tone(v, { f: 988, type: 'square', lp: 4000, vol: 0.16, hold: 0.05, dec: 0.03 });
      tone(v, { at: 0.075, f: 1319, type: 'square', lp: 4000, vol: 0.16, hold: 0.06, dec: 0.28 });
    },
    gameover(v) {
      melody(v, [392, 370, 349, 330], 0.24, { type: 'square', lp: 1600, vol: 0.2, hold: 0.12, dec: 0.1 });
      tone(v, { at: 0.96, f: 311, to: 150, type: 'sawtooth', lp: 1200, vol: 0.24, hold: 0.2, dec: 0.8, glide: 1, vib: 6, vibDepth: 6 });
      tone(v, { at: 0.96, f: 78, to: 40, vol: 0.4, hold: 0.1, dec: 0.8 });
    },
    win(v) {
      melody(v, [523, 659, 784], 0.12, { type: 'square', lp: 3200, vol: 0.18, hold: 0.06, dec: 0.06 });
      [523, 659, 784, 1047].forEach(function (f) {
        tone(v, { at: 0.38, f: f, type: 'square', lp: 2800, vol: 0.1, hold: 0.25, dec: 0.5 });
      });
      tone(v, { at: 0.38, f: 131, type: 'triangle', vol: 0.3, hold: 0.25, dec: 0.45 });
    },
    click(v) {
      tone(v, { f: 620, to: 380, type: 'triangle', vol: 0.5, a: 0.001, dec: 0.045 });
      noise(v, { f: 2800, vol: 0.1, a: 0.001, dec: 0.012 });
    },
    // Fabrika tipi mesai bitti düdüğü
    shift(v) {
      [233, 294, 349].forEach(function (f) {
        tone(v, { f: f * 0.94, to: f, glide: 0.12, type: 'sawtooth', lp: 1500, vol: 0.15, a: 0.06, hold: 0.7, dec: 0.3 });
      });
      noise(v, { f: 1200, vol: 0.1, a: 0.06, hold: 0.7, dec: 0.25 });
    },
    // Keskin çatlama, ardından dökülen ve çınlayan kırıklar
    glass(v) {
      noise(v, { filter: 'highpass', f: 2400, vol: 0.75, a: 0.001, dec: 0.06 });
      noise(v, { f: 1500, q: 1, vol: 0.6, a: 0.001, dec: 0.035 });
      tone(v, { f: 190, to: 70, vol: 0.6, a: 0.001, dec: 0.09 });
      noise(v, { at: 0.03, filter: 'highpass', f: 5200, vol: 0.16, a: 0.01, dec: 0.45 });
      for (let i = 0; i < 11; i++) {
        const at = 0.015 + i * 0.052 + rand(0, 0.03);
        const f = rand(2300, 5600);
        const vol = 0.17 * (1 - i / 15);
        tone(v, { at: at, f: f, vol: vol, a: 0.001, dec: rand(0.08, 0.2) });
        tone(v, { at: at, f: f * 1.53, vol: vol * 0.45, a: 0.001, dec: rand(0.04, 0.09) });
      }
    },
    // ŞAP! ŞAP! - iki ayrı terlik darbesi: şaklama, kauçuk gövde, esneyip geri dönme
    slap(v) {
      const p = rand(0.96, 1.05);
      [[0, 1, 0.67], [0.25, 0.86, 0.72]].forEach(function (h) {
        const at = h[0], k = p * h[1], g = h[2];
        noise(v, { at: at, filter: 'highpass', f: 1500, vol: 0.95 * g, a: 0.001, dec: 0.028 });
        noise(v, { at: at, f: 1700 * k, to: 600, q: 1.1, vol: 1.3 * g, a: 0.001, hold: 0.012, dec: 0.1 });
        tone(v, { at: at, f: 620 * k, to: 150 * k, glide: 0.045, type: 'triangle', vol: 0.75 * g, a: 0.001, hold: 0.008, dec: 0.1 });
        tone(v, { at: at, f: 165 * k, to: 62, glide: 0.07, vol: 0.8 * g, a: 0.002, dec: 0.13 });
        tone(v, { at: at + 0.05, f: 210 * k, to: 400 * k, glide: 0.08, type: 'triangle', vol: 0.34 * g, a: 0.008, hold: 0.02, dec: 0.14 });
      });
    },
    // Zırhlı cam: boğuk gövde, tiz yok, kısa levha titreşimi
    thud(v) {
      const p = rand(0.95, 1.05);
      tone(v, { f: 125 * p, to: 46, glide: 0.1, vol: 1.05, a: 0.003, hold: 0.02, dec: 0.24 });
      noise(v, { filter: 'lowpass', f: 520, to: 160, vol: 0.9, a: 0.002, dec: 0.09 });
      tone(v, { at: 0.01, f: 236 * p, type: 'triangle', lp: 600, vol: 0.2, a: 0.004, dec: 0.22, vib: 24, vibDepth: 7 });
    },
    perk(v) {
      melody(v, [523, 659, 784], 0.075, { type: 'square', lp: 3200, vol: 0.17, hold: 0.04, dec: 0.05 });
      [1047, 1319].forEach(function (f, i) {
        tone(v, { at: 0.225, f: f, type: 'square', lp: 3600, vol: 0.15 - i * 0.05, hold: 0.12, dec: 0.3 });
      });
      tone(v, { at: 0.225, f: 262, type: 'triangle', vol: 0.28, hold: 0.12, dec: 0.28 });
      chime(v, 0.24, 2093, 0.07, 0.4);
    },
    // Havalanma hışırtısı, çırpınma, masaya tek tek düşüş
    scatter(v) {
      noise(v, { f: 900, to: 3600, q: 0.8, vol: 0.4, a: 0.05, dec: 0.2 });
      for (let i = 0; i < 5; i++) {
        noise(v, { at: 0.09 + i * 0.045, f: rand(2400, 4600), q: 1, vol: rand(0.16, 0.26), a: 0.008, dec: 0.04 });
      }
      let at = 0.34;
      for (let i = 0; i < 4; i++) {
        const g = 1 - i * 0.15;
        noise(v, { at: at, filter: 'lowpass', f: rand(900, 1500), to: 280, vol: 0.75 * g, a: 0.002, dec: 0.07 });
        noise(v, { at: at, f: rand(2600, 3800), vol: 0.24 * g, a: 0.003, dec: 0.05 });
        tone(v, { at: at, f: rand(110, 150), to: 70, vol: 0.35 * g, dec: 0.07 });
        at += rand(0.06, 0.11);
      }
    },

    /* --- ObrukOS --- */
    // Tüplü monitör: şalter tıkı, yükselen uğultu, ince yatay tarama ıslığı
    crtOn(v) {
      noise(v, { f: 2400, q: 1.2, vol: 0.3, a: 0.001, dec: 0.018 });
      tone(v, { f: 48, to: 118, glide: 0.24, type: 'triangle', vol: 0.42, a: 0.02, hold: 0.08, dec: 0.3 });
      tone(v, { at: 0.17, f: 1800, to: 7800, glide: 0.16, vol: 0.05, a: 0.02, hold: 0.04, dec: 0.2 });
      noise(v, { at: 0.18, f: 3200, to: 900, q: 0.7, vol: 0.14, a: 0.01, dec: 0.16 });
    },
    // Çöken görüntü: hızla alçalan ıslık ve tok kapanış
    crtOff(v) {
      tone(v, { f: 6800, to: 260, glide: 0.13, vol: 0.07, a: 0.003, dec: 0.15 });
      noise(v, { f: 2600, to: 400, q: 0.8, vol: 0.16, a: 0.002, dec: 0.1 });
      tone(v, { at: 0.11, f: 130, to: 46, glide: 0.1, vol: 0.4, a: 0.003, dec: 0.13 });
    },
    copy(v) {
      tone(v, { f: 1240, type: 'triangle', vol: 0.24, a: 0.001, hold: 0.008, dec: 0.03 });
      tone(v, { at: 0.055, f: 1660, type: 'triangle', vol: 0.24, a: 0.001, hold: 0.008, dec: 0.045 });
    },
    // Bayrak iğnesi: keskin saplanma + alçalan uyarı
    flag(v) {
      noise(v, { f: 2100, q: 1.3, vol: 0.55, a: 0.001, dec: 0.035 });
      tone(v, { f: 260, to: 120, vol: 0.45, a: 0.001, dec: 0.08 });
      tone(v, { at: 0.03, f: 740, to: 587, glide: 0.09, type: 'square', lp: 2600, vol: 0.13, hold: 0.04, dec: 0.1 });
    },
    // İki parça yerine oturur, ardından parlak onay
    match(v) {
      [0, 0.09].forEach(function (at) {
        noise(v, { at: at, f: 1900, q: 1.4, vol: 0.4, a: 0.001, dec: 0.03 });
        tone(v, { at: at, f: 210, to: 130, vol: 0.4, a: 0.001, dec: 0.06 });
      });
      melody(v, [659, 988], 0.09, { type: 'square', lp: 3000, vol: 0.13, hold: 0.05, dec: 0.12 });
      chime(v, 0.2, 1319, 0.17, 0.7);
    },
    // Yazıcı tıkırtısı, mühür darbesi, onay çanı
    code(v) {
      for (let i = 0; i < 5; i++) {
        noise(v, { at: i * 0.042, f: rand(2200, 3200), q: 2, vol: 0.4, a: 0.001, dec: 0.022 });
      }
      tone(v, { at: 0.25, f: 160, to: 45, glide: 0.1, vol: 0.95, a: 0.002, hold: 0.015, dec: 0.2 });
      noise(v, { at: 0.25, filter: 'lowpass', f: 1400, to: 300, vol: 0.6, a: 0.001, dec: 0.07 });
      chime(v, 0.33, 1047, 0.18, 0.6);
    },

    /* --- Diyalog --- */
    // Yarım ses sürtüşen pes tonlar + iki kalp atışı
    tension(v) {
      [110, 116.5, 164.8].forEach(function (f, i) {
        tone(v, { f: f, to: f * 1.05, glide: 1.2, type: 'sawtooth', lp: 620, vol: 0.2 - i * 0.03, a: 0.5, hold: 0.35, dec: 0.4 });
      });
      [0.1, 0.3, 0.75, 0.95].forEach(function (at, i) {
        tone(v, { at: at, f: 74, to: 42, vol: i % 2 ? 0.45 : 0.65, a: 0.006, dec: 0.15 });
      });
    },
    sigh(v) {
      noise(v, { f: 1500, to: 520, q: 0.9, vol: 0.42, a: 0.16, hold: 0.06, dec: 0.6 });
      tone(v, { at: 0.06, f: 235, to: 135, glide: 0.6, type: 'triangle', lp: 700, vol: 0.2, a: 0.1, hold: 0.06, dec: 0.5 });
    },
    // "Cİ-YAK": çatlak sesli iki hece
    parrot(v) {
      const p = rand(0.94, 1.08);
      tone(v, { f: 1500 * p, to: 2500 * p, glide: 0.08, type: 'sawtooth', lp: 4200, vol: 0.24, a: 0.006, hold: 0.05, dec: 0.05, vib: 68, vibDepth: 260 });
      noise(v, { f: 2600, q: 3, vol: 0.3, a: 0.006, hold: 0.04, dec: 0.05 });
      tone(v, { at: 0.14, f: 2500 * p, to: 1050 * p, glide: 0.24, type: 'sawtooth', lp: 3800, vol: 0.3, a: 0.006, hold: 0.1, dec: 0.14, vib: 74, vibDepth: 330 });
      tone(v, { at: 0.14, f: 1240 * p, to: 540 * p, glide: 0.24, type: 'square', lp: 2600, vol: 0.12, a: 0.006, hold: 0.1, dec: 0.12, vib: 74, vibDepth: 160 });
      noise(v, { at: 0.36, f: 3000, q: 1.2, vol: 0.4, a: 0.001, dec: 0.03 });
    },
    // Sabırsız parmaklar: serçeden işarete tek tur, son vuruş vurgulu
    tap(v) {
      [0, 0.075, 0.15, 0.235].forEach(function (at, i) {
        const g = i === 3 ? 1 : 0.6 + i * 0.08;
        noise(v, { at: at, f: rand(1300, 1800), q: 1.6, vol: 0.6 * g, a: 0.001, dec: 0.025 });
        tone(v, { at: at, f: rand(330, 390), to: 170, type: 'triangle', vol: 0.5 * g, a: 0.001, dec: 0.045 });
      });
    },
    phone(v) {
      [0, 0.55].forEach(function (at) {
        tone(v, { at: at, f: 1320, type: 'square', lp: 3000, vol: 0.13, a: 0.005, hold: 0.32, dec: 0.08, vib: 22, vibDepth: 130 });
        tone(v, { at: at, f: 1056, vol: 0.18, a: 0.005, hold: 0.32, dec: 0.1, vib: 22, vibDepth: 100 });
      });
    },
    // Üç heceli mırıltı: "mer-ha-ba"
    hello(v) {
      const p = rand(0.92, 1.1);
      [[0, 175, 190], [0.13, 215, 240], [0.27, 225, 165]].forEach(function (h, i) {
        tone(v, { at: h[0], f: h[1] * p, to: h[2] * p, type: 'sawtooth', lp: 950, vol: 0.32, a: 0.018, hold: 0.04, dec: i === 2 ? 0.17 : 0.06 });
        noise(v, { at: h[0], f: 1500, q: 2, vol: 0.09, a: 0.012, dec: 0.05 });
      });
    },

    /* --- Sıra ve arka kasa --- */
    // DİNG-DONG: inen büyük üçlü, iki metal çubuk
    queueDing(v) {
      [[0, 1319, 0.25, 0.7], [0.32, 1047, 0.28, 1]].forEach(function (h) {
        noise(v, { at: h[0], f: 4200, vol: 0.1, a: 0.001, dec: 0.012 });
        chime(v, h[0], h[1], h[2], h[3]);
        tone(v, { at: h[0], f: h[1] / 2, vol: h[2] * 0.4, a: 0.003, dec: h[3] * 0.7 });
      });
    },
    // 850 ms'lik yürüyüş: beş adım, sağ/sol ayak farkı, gişeye yaklaştıkça güçlenir
    footsteps(v) {
      for (let i = 0; i < 5; i++) {
        const at = i * 0.17 + (i ? rand(-0.008, 0.008) : 0);
        const g = 0.68 + i * 0.08;
        const k = (i % 2 ? 0.88 : 1) * rand(0.96, 1.04);
        tone(v, { at: at, f: 135 * k, to: 58, glide: 0.05, vol: 0.6 * g, a: 0.002, dec: 0.085 });
        noise(v, { at: at, filter: 'lowpass', f: 850 * k, to: 240, vol: 0.36 * g, a: 0.002, dec: 0.05 });
        noise(v, { at: at + 0.035, f: 1500 * k, q: 1.2, vol: 0.16 * g, a: 0.004, dec: 0.03 });
      }
    },
    cashCounter(v) { counter(v, 1.33, 27); },
    cashCounterPro(v) { counter(v, 0.63, 42); },
    // Kâğıt ezilir, dişliler takılır, motor boğulup durur
    machineJam(v) {
      noise(v, { f: 2600, to: 900, q: 1, vol: 0.5, a: 0.004, hold: 0.06, dec: 0.16 });
      tone(v, { f: 120, to: 46, glide: 0.45, type: 'sawtooth', lp: 700, vol: 0.32, a: 0.006, hold: 0.25, dec: 0.22, vib: 31, vibDepth: 18 });
      let at = 0.05;
      for (let i = 0; i < 7; i++) {
        noise(v, { at: at, f: rand(1100, 2100), q: 2.2, vol: 0.6 - i * 0.05, a: 0.001, dec: 0.035 });
        at += 0.04 + i * 0.012;
      }
      tone(v, { at: 0.56, f: 150, to: 60, vol: 0.6, a: 0.002, dec: 0.12 });
      noise(v, { at: 0.56, filter: 'lowpass', f: 1000, to: 300, vol: 0.45, a: 0.001, dec: 0.06 });
    },
    // Sahte tespiti: tek uzun, iki kısa sert bip
    fakeBeep(v) {
      [[0, 0.2], [0.29, 0.06], [0.42, 0.06]].forEach(function (b) {
        tone(v, { at: b[0], f: 1760, type: 'square', lp: 3600, vol: 0.2, a: 0.003, hold: b[1], dec: 0.03 });
        tone(v, { at: b[0], f: 1245, type: 'square', lp: 2800, vol: 0.12, a: 0.003, hold: b[1], dec: 0.03 });
      });
    },
    // Ensede nefes: kısa burun çekişi, ardından yavaş ve sıcak "hhhaah"
    neckBreath(v) {
      const p = rand(0.93, 1.07);
      noise(v, { f: 900 * p, to: 1500 * p, q: 1.1, vol: 0.13, a: 0.26, dec: 0.12 });
      noise(v, { at: 0.46, f: 820 * p, to: 330, q: 0.8, vol: 0.42, a: 0.2, hold: 0.18, dec: 0.95 });
      noise(v, { at: 0.46, filter: 'lowpass', f: 420, to: 170, vol: 0.34, a: 0.16, hold: 0.15, dec: 0.8 });
      noise(v, { at: 0.5, f: 2300 * p, to: 1300, q: 1.6, vol: 0.09, a: 0.18, hold: 0.1, dec: 0.6 });
    },
    // Cama yumruk: tok gövde, çerçevede kısa zangırtı; kırık sesi yok
    glassThud(v) {
      const p = rand(0.95, 1.05);
      tone(v, { f: 185 * p, to: 74, glide: 0.06, vol: 0.95, a: 0.002, hold: 0.01, dec: 0.17 });
      noise(v, { filter: 'lowpass', f: 1100, to: 260, vol: 0.7, a: 0.001, dec: 0.05 });
      tone(v, { f: 412 * p, type: 'triangle', lp: 1300, vol: 0.24, a: 0.002, dec: 0.2 });
      tone(v, { f: 655 * p, vol: 0.1, a: 0.002, dec: 0.12 });
      [0.05, 0.085, 0.115].forEach(function (at, i) {
        noise(v, { at: at, f: 1500, q: 2.5, vol: 0.2 - i * 0.05, a: 0.001, dec: 0.02 });
      });
    },
    // Banknot destesi masaya konur
    bundle(v) {
      const p = rand(0.94, 1.06);
      noise(v, { filter: 'lowpass', f: 1300 * p, to: 280, vol: 1.2, a: 0.002, dec: 0.065 });
      tone(v, { f: 155 * p, to: 72, vol: 0.9, a: 0.002, dec: 0.08 });
      noise(v, { at: 0.012, f: 3300 * p, q: 0.9, vol: 0.2, a: 0.005, dec: 0.06 });
    },
    // Kâğıt bant kopar: kısa gerilme, hızlanan yırtık, son şaklama
    bandRip(v) {
      const p = rand(0.92, 1.08);
      for (let i = 0; i < 9; i++) {
        noise(v, { at: i * 0.013, f: (1700 + i * 330) * p, q: 1.5, vol: 0.2 + i * 0.035, a: 0.002, dec: 0.022 });
      }
      noise(v, { at: 0.02, filter: 'highpass', f: 2600, to: 5200, vol: 0.2, a: 0.02, hold: 0.06, dec: 0.07 });
      noise(v, { at: 0.13, f: 2900 * p, q: 0.7, vol: 0.75, a: 0.001, dec: 0.045 });
    },
    // Bant sarılır: iki tur sürtünme, avuçla bastırma
    bandWrap(v) {
      const p = rand(0.95, 1.06);
      noise(v, { f: 1500 * p, to: 3300, q: 1.1, vol: 0.34, a: 0.03, hold: 0.03, dec: 0.07 });
      noise(v, { at: 0.13, f: 1900 * p, to: 3900, q: 1.1, vol: 0.34, a: 0.03, hold: 0.02, dec: 0.07 });
      noise(v, { at: 0.27, filter: 'lowpass', f: 1100, to: 260, vol: 0.95, a: 0.002, dec: 0.07 });
      tone(v, { at: 0.27, f: 180 * p, to: 88, vol: 0.55, a: 0.002, dec: 0.07 });
    },
    // Kâğıt poşete düşüş: hışırtı ve dipteki tok vuruş
    bagDrop(v) {
      for (let i = 0; i < 5; i++) {
        noise(v, { at: i * 0.03, f: rand(1800, 4600), q: 0.9, vol: rand(0.14, 0.3), a: 0.006, dec: rand(0.03, 0.07) });
      }
      noise(v, { at: 0.09, filter: 'lowpass', f: 700, to: 180, vol: 1, a: 0.003, dec: 0.1 });
      tone(v, { at: 0.09, f: 112, to: 58, vol: 0.7, a: 0.003, dec: 0.1 });
    },
    // Arkaya dönüş: sandalye gıcırtısı ve savrulan hava
    turn(v) {
      noise(v, { f: 420, to: 1300, q: 0.9, vol: 0.45, a: 0.12, hold: 0.03, dec: 0.2 });
      tone(v, { at: 0.05, f: 390, to: 540, glide: 0.16, type: 'sawtooth', lp: 1500, vol: 0.07, a: 0.03, hold: 0.06, dec: 0.09, vib: 38, vibDepth: 28 });
      tone(v, { at: 0.31, f: 125, to: 62, vol: 0.45, a: 0.002, dec: 0.08 });
    },
    // Damga çekmecesi: ray sürtünmesi ve dayanma
    drawer(v) {
      noise(v, { f: 650, to: 1500, q: 1, vol: 0.42, a: 0.03, hold: 0.06, dec: 0.09 });
      for (let i = 0; i < 4; i++) {
        noise(v, { at: 0.02 + i * 0.035, f: rand(1700, 2300), q: 2, vol: 0.17, a: 0.001, dec: 0.018 });
      }
      tone(v, { at: 0.17, f: 165, to: 78, vol: 0.55, a: 0.002, dec: 0.08 });
      noise(v, { at: 0.17, filter: 'lowpass', f: 1500, to: 400, vol: 0.4, a: 0.001, dec: 0.04 });
    },
    // Sözsüz sesleniş: "heeey!"
    shout(v) {
      const p = rand(0.9, 1.12);
      noise(v, { f: 1500, q: 0.8, vol: 0.2, a: 0.02, dec: 0.07 });
      vocal(v, {
        at: 0.035, pitch: [[0, 185 * p], [0.1, 285 * p], [0.26, 265 * p], [0.45, 175 * p]],
        formants: [[680, 460, 4, 1], [1450, 1950, 7, 0.75], [2600, 2700, 8, 0.4]],
        vol: 0.85, a: 0.03, hold: 0.19, dec: 0.2
      });
    },

    /* --- v0.40 --- */
    // Gazete: silkeleme, uzun sayfa süpürmesi, düzeltme şaplağı
    newspaperFlip(v) {
      for (let i = 0; i < 3; i++) noise(v, { at: i * 0.05, f: rand(1800, 3000), to: rand(3600, 5200), q: 0.7, vol: 0.34, a: 0.012, dec: 0.06 });
      noise(v, { at: 0.17, f: 900, to: 4200, q: 0.6, vol: 0.5, a: 0.1, hold: 0.04, dec: 0.16 });
      noise(v, { at: 0.42, filter: 'lowpass', f: 1500, to: 320, vol: 0.7, a: 0.002, dec: 0.08 });
    },
    // Emir çalıştı: iki kısa uyarı, düşen ton, kasa tıkı
    stopLoss(v) {
      [0, 0.09].forEach(function (at) { tone(v, { at: at, f: 1320, type: 'square', lp: 2600, vol: 0.16, a: 0.002, hold: 0.03, dec: 0.03 }); });
      tone(v, { at: 0.2, f: 880, to: 294, glide: 0.24, type: 'triangle', vol: 0.4, a: 0.004, hold: 0.06, dec: 0.22 });
      noise(v, { at: 0.46, f: 2600, q: 1.4, vol: 0.4, a: 0.001, dec: 0.03 });
      chime(v, 0.48, 1180, 0.12, 0.3);
    },
    // Büyük alım: üç basamak yukarı, zil ve anahtar şıngırtısı
    upgradeBuy(v) {
      melody(v, [392, 523, 784], 0.085, { type: 'triangle', vol: 0.36, a: 0.004, hold: 0.03, dec: 0.12 });
      chime(v, 0.27, 1047, 0.26, 0.6);
      for (let i = 0; i < 4; i++) tone(v, { at: 0.34 + i * 0.05, f: rand(2600, 3900), vol: 0.07, a: 0.001, dec: 0.07 });
    },
    // Kurul tokmağı: iki tok vuruş, salon uğultusu
    scandalGavel(v) {
      [0, 0.24].forEach(function (at, i) {
        noise(v, { at: at, filter: 'lowpass', f: 1900, to: 320, vol: 0.9 - i * 0.12, a: 0.001, dec: 0.07 });
        tone(v, { at: at, f: 310, to: 128, glide: 0.06, type: 'triangle', vol: 0.75 - i * 0.1, a: 0.001, dec: 0.17 });
        tone(v, { at: at, f: 640, to: 420, vol: 0.2, a: 0.001, dec: 0.06 });
      });
      noise(v, { at: 0.3, f: 520, to: 380, q: 0.7, vol: 0.16, a: 0.18, hold: 0.25, dec: 0.5 });
    },
    // Höpürdetme ve bardağın tabağa konması
    teaSip(v) {
      noise(v, { f: 1100, to: 2700, q: 2.2, vol: 0.4, a: 0.08, hold: 0.16, dec: 0.09 });
      noise(v, { at: 0.05, f: 3400, to: 4800, q: 1.4, vol: 0.12, a: 0.06, hold: 0.14, dec: 0.08 });
      chime(v, 0.5, 2100, 0.2, 0.25);
      vocal(v, { at: 0.62, pitch: [[0, 150], [0.25, 105]], formants: [[620, 480, 5, 0.8], [1080, 900, 6, 0.4]], vol: 0.3, a: 0.05, hold: 0.06, dec: 0.22 });
    }
  };

  // Diyalog belgesindeki sfx_* adlarının karşılıkları
  const ALIAS = {
    sfx_glass_crack: 'glass',
    sfx_slipper_slap: 'slap',
    sfx_parrot: 'parrot',
    sfx_parrot_squawk: 'parrot',
    sfx_cash: 'cash',
    sfx_tension: 'tension',
    sfx_crt_power_on: 'crtOn',
    sfx_crt_power_off: 'crtOff',
    sfx_queue_ding: 'queueDing',
    sfx_footsteps: 'footsteps',
    sfx_cash_counter: 'cashCounter',
    sfx_stamp_thunk: 'stamp',
    sfx_band_rip: 'bandRip',
    sfx_band_wrap: 'bandWrap',
    sfx_bag_drop: 'bagDrop',
    sfx_machine_jam: 'machineJam',
    sfx_fake_beep: 'fakeBeep',
    sfx_neck_breath: 'neckBreath',
    sfx_glass_thud: 'glassThud',
    sfx_shout_cue: 'shout',
    sfx_newspaper_flip: 'newspaperFlip',
    sfx_stop_loss_trigger: 'stopLoss',
    sfx_upgrade_buy: 'upgradeBuy',
    sfx_tea_sip: 'teaSip',
    sfx_scandal_gavel: 'scandalGavel'
  };
  function has(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }

  // Aynı sesin iki çalışı arasındaki en kısa süre (ms)
  const LIMIT = {
    paper: 90, key: 35, copy: 60, tap: 300, parrot: 350, tension: 1200, phone: 900,
    queueDing: 250, footsteps: 700, cashCounter: 300, cashCounterPro: 200, machineJam: 300, fakeBeep: 300,
    neckBreath: 1800, glassThud: 110, bundle: 45, bandRip: 90, bandWrap: 150, bagDrop: 90, turn: 200, drawer: 120, shout: 450, newspaperFlip: 300, stopLoss: 500, upgradeBuy: 150, teaSip: 600, scandalGavel: 700
  };
  const DEFAULT_LIMIT = 25;

  /* ---------- Ses ömrü ---------- */

  function release(v) {
    voices.delete(v);
    try { v.bus.disconnect(); } catch (e) { /* zaten kopuk */ }
  }

  function silence(v) {
    voices.delete(v);
    try {
      const t = ctx.currentTime;
      v.bus.gain.setValueAtTime(1, t);
      v.bus.gain.linearRampToValueAtTime(0, t + FADE);
      v.live.forEach(function (rec) {
        // Henüz başlamamış kaynaklar da bu çağrıyla iptal olur.
        try { rec.src.stop(t + FADE + 0.005); } catch (e) { /* zaten bitti */ }
      });
    } catch (e) { /* bağlam kapanmış */ }
  }

  function resume() {
    if (ctx.state === 'running' || !ctx.resume) return;
    const p = ctx.resume();
    if (p && p.catch) p.catch(function () {});
  }

  /* ---------- Genel API ---------- */

  function init() {
    try {
      if (!ctx) {
        const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
        if (!AC) return;
        ctx = new AC();
        master = ctx.createGain();
        master.gain.value = MASTER;
        const comp = ctx.createDynamicsCompressor();
        comp.threshold.value = -9;
        comp.knee.value = 10;
        comp.ratio.value = 8;
        comp.attack.value = 0.006;
        comp.release.value = 0.15;
        master.connect(comp);
        comp.connect(ctx.destination);
        noiseBuf = makeNoise();
        applyAmbience();
      }
      resume();
    } catch (e) {
      if (!noiseBuf) ctx = null;   // yarım kurulum kullanılmasın
    }
  }

  function play(name) {
    try {
      if (has(ALIAS, name)) name = ALIAS[name];
      if (!ctx || muted || !has(SOUNDS, name)) return;
      const now = Date.now();
      const since = now - (lastPlayed[name] || 0);
      if (since >= 0 && since < (LIMIT[name] || DEFAULT_LIMIT)) return;
      lastPlayed[name] = now;
      resume();
      if (voices.size >= MAX_VOICES) silence(voices.values().next().value);
      const bus = ctx.createGain();
      bus.connect(master);
      const v = { name: name, bus: bus, live: new Set(), t: ctx.currentTime + 0.005 };
      voices.add(v);
      SOUNDS[name](v);
    } catch (e) { /* ses hatası oyunu asla durdurmaz */ }
  }

  // Adı (veya alias'ı) verilen sesin çalan bütün örneklerini yumuşakça keser; hız sınırını da sıfırlar.
  function stop(name) {
    try {
      if (has(ALIAS, name)) name = ALIAS[name];
      if (!has(SOUNDS, name)) return;
      delete lastPlayed[name];
      Array.from(voices).forEach(function (v) { if (v.name === name) silence(v); });
    } catch (e) { /* ses hatası oyunu asla durdurmaz */ }
  }

  /* ---------- Karakter mırıltıları: daktilo metni akarken 2-3 harfte bir, 45-75 ms ---------- */
  // [dalga, Hz, ± oynama]
  const VOICES = {
    jahrein: ['sawtooth', 135, 22], burhi: ['triangle', 110, 10], swaggy: ['square', 185, 30], alper: ['sawtooth', 265, 45], burak: ['triangle', 215, 25], erlik: ['sawtooth', 100, 14],
    cekingen: ['square', 160, 12], yumusak: ['sine', 310, 18], sert: ['sawtooth', 240, 26]
  };
  const VOICE_VOL = { sawtooth: 0.1, square: 0.075, triangle: 0.2, sine: 0.17 };   // kulağa eşit gelsin diye dalgaya göre
  function playVoiceBlip(profile) {
    try {
      const p = VOICES[profile] || VOICES.yumusak;
      if (!ctx || muted || !atmosphere || voices.size > MAX_VOICES - 5) return;      // efektlerin yerini çalmaz
      resume();
      const bus = ctx.createGain(), len = rand(0.045, 0.075), f = p[1] + rand(-p[2], p[2]);
      bus.connect(master);
      const v = { name: 'mirilti', bus: bus, live: new Set(), t: ctx.currentTime + 0.003 };
      voices.add(v);
      tone(v, { f: f, to: f * rand(0.9, 1.08), glide: len, type: p[0], lp: p[0] === 'sine' ? 0 : 1500, vol: VOICE_VOL[p[0]], a: 0.006, hold: Math.max(0.005, len - 0.036), dec: 0.03 });
    } catch (e) { /* ses hatası oyunu asla durdurmaz */ }
  }

  /* ---------- Lo-fi bürokrasi ambiyansı: klima ve floresan uğultusu, uzaktan klavye ve zil ---------- */
  const AMBIENCE_GAIN = 0.028, HUM_CUT = 180, HUM_CUT_VAULT = 95, FAR_CUT = 1700, FAR_CUT_VAULT = 260;
  let atmosphere = readAtmosphere(), ambienceWanted = false, muffled = false, room = null, farTimer = 0;
  function readAtmosphere() { try { return storage().getItem(ATMOS_KEY) !== '0'; } catch (e) { return true; } }
  function buildRoom() {
    const bus = ctx.createGain(), hum = ctx.createBiquadFilter(), far = ctx.createBiquadFilter(), air = ctx.createBufferSource(), airGain = ctx.createGain();
    bus.gain.value = 0;
    hum.type = far.type = 'lowpass';
    hum.frequency.value = muffled ? HUM_CUT_VAULT : HUM_CUT;
    far.frequency.value = muffled ? FAR_CUT_VAULT : FAR_CUT;
    air.buffer = noiseBuf;
    air.loop = true;
    airGain.gain.value = 7;                       // 180 Hz altında gürültüden az şey kalır, süzmeden önce açılır
    air.connect(airGain); airGain.connect(hum);
    const nodes = [air];
    [[50, 'triangle', 0.55], [100, 'sawtooth', 0.4], [150, 'sine', 0.2]].forEach(function (h) {      // floresan balastı
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = h[1];
      o.frequency.value = h[0];
      g.gain.value = h[2];
      o.connect(g); g.connect(hum);
      nodes.push(o);
    });
    hum.connect(bus); far.connect(bus); bus.connect(master);
    nodes.forEach(function (n) { n.start(); });
    return { bus: bus, hum: hum, far: far };
  }
  // Uzaktan sesler: çoğu zaman klavye, arada zil ya da telefon
  function farSound() {
    clearTimeout(farTimer);
    farTimer = setTimeout(function () {
      if (!room || !audible()) return;
      try {
        const bus = ctx.createGain();
        bus.connect(room.far);
        const v = { name: 'uzak', bus: bus, live: new Set(), t: ctx.currentTime + 0.01 }, roll = Math.random();
        voices.add(v);
        if (roll < 0.72) { let at = 0; for (let i = 0, n = 5 + Math.floor(rand(0, 9)); i < n; i++) { noise(v, { at: at, f: rand(1100, 1900), q: 1.6, vol: rand(2.2, 4.2), a: 0.001, dec: 0.03 }); at += rand(0.07, 0.24); } }
        else if (roll < 0.9) chime(v, 0, 990, 2.1, 0.7);
        else [0, 0.5].forEach(function (at) { tone(v, { at: at, f: 620, type: 'triangle', vol: 1.7, a: 0.01, hold: 0.26, dec: 0.08, vib: 22, vibDepth: 60 }); });
      } catch (e) { /* ses hatası oyunu asla durdurmaz */ }
      farSound();
    }, rand(3500, 11000));
  }
  const audible = function () { return ambienceWanted && atmosphere && !muted; };
  function applyAmbience() {
    try {
      if (!ctx) return;
      if (audible() && !room) room = buildRoom();
      if (!room) return;
      const t = ctx.currentTime, ease = function (param, value, k) { param.cancelScheduledValues(t); param.setTargetAtTime(value, t, k); };
      ease(room.bus.gain, audible() ? AMBIENCE_GAIN : 0, audible() ? 0.6 : 0.12);
      ease(room.hum.frequency, muffled ? HUM_CUT_VAULT : HUM_CUT, 0.12);
      ease(room.far.frequency, muffled ? FAR_CUT_VAULT : FAR_CUT, 0.12);
      if (audible()) farSound(); else clearTimeout(farTimer);
    } catch (e) { /* ses hatası oyunu asla durdurmaz */ }
  }
  /* on: mesai sürüyor. Arka kasada setMuffled(true) sesi duvarın arkasına alır */
  function setAmbience(on) { if (ambienceWanted === !!on) return; ambienceWanted = !!on; applyAmbience(); }
  function setMuffled(on) { if (muffled === !!on) return; muffled = !!on; applyAmbience(); }
  function setAtmosphere(on) {
    atmosphere = !!on;
    try { storage().setItem(ATMOS_KEY, atmosphere ? '1' : '0'); } catch (e) { /* depolama kapalı */ }
    applyAmbience();
  }

  function setMuted(m) {
    muted = !!m;
    writeMuted();
    if (muted) Array.from(voices).forEach(silence);
    applyAmbience();
  }

  FVD.Audio = {
    alias: ALIAS,
    init: init,
    play: play,
    stop: stop,
    playVoiceBlip: playVoiceBlip,
    VOICES: VOICES,
    setAmbience: setAmbience,
    setMuffled: setMuffled,
    setAtmosphere: setAtmosphere,
    hasAtmosphere: function () { return atmosphere; },
    setMuted: setMuted,
    isMuted: function () { return muted; },
    toggleMuted: function () { setMuted(!muted); return muted; }
  };
})();
