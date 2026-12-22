/* MOR OBRUK BANKASI - ObrukOS pencere yöneticisi (FVD.WindowManager).
   logic: DOM'suz durum mantığı. create(): aynı mantığı DOM'a bağlar.
   Görünüm css/obrukos.css'tedir; buradan yalnız left/top/width/height/z-index verilir. */
(function () {
  'use strict';
  const FVD = (globalThis.FVD = globalThis.FVD || {});

  const DOC = 'doc_scanner';
  const TITLE_H = 36;       // başlık her zaman masaüstünde kalır
  const MIN_VISIBLE = 80;   // başlığın sağdan taşarken görünen payı
  const BASE_Z = 100;
  const MAX_Z = 8900;       // görev çubuğu 9000'de
  const DRAG_START = 4;     // ekran pikseli; altındaki oynama tıklama sayılır

  /* ---------- Saf durum mantığı ---------- */

  function clamp(n, lo, hi) { return Math.max(lo, Math.min(hi, n)); }

  function createState(area) {
    return {
      topZ: BASE_Z, maxVisibleWindows: 4, windows: {},
      area: { w: (area && area.w) || 1280, h: (area && area.h) || 676 }
    };
  }

  function get(s, id) {
    return Object.prototype.hasOwnProperty.call(s.windows, id) ? s.windows[id] : null;
  }

  function place(s, w, x, y) {
    w.x = Math.round(clamp(x, 0, s.area.w - MIN_VISIBLE));
    w.y = Math.round(clamp(y, 0, s.area.h - TITLE_H));
  }

  function add(s, def) {
    let w = get(s, def.id);
    if (w) { w.title = def.title; return w; }
    w = s.windows[def.id] = {
      id: def.id, title: def.title, isOpen: false, isMinimized: false, isMaximized: false,
      x: 0, y: 0, w: Math.min(def.w || 480, s.area.w), h: Math.min(def.h || 420, s.area.h), zIndex: 0
    };
    place(s, w, def.x || 0, def.y || 0);
    return w;
  }

  function isVisible(w) { return !!w && w.isOpen && !w.isMinimized; }

  // Alttan üste sıralı
  function visible(s) {
    return Object.keys(s.windows)
      .filter(function (id) { return isVisible(s.windows[id]); })
      .sort(function (a, b) { return s.windows[a].zIndex - s.windows[b].zIndex; });
  }

  function active(s) {
    const v = visible(s);
    return v.length ? v[v.length - 1] : null;
  }

  function focus(s, id) {
    const w = get(s, id);
    if (!isVisible(w)) return false;
    if (s.topZ >= MAX_Z) {
      const all = Object.keys(s.windows).sort(function (a, b) { return s.windows[a].zIndex - s.windows[b].zIndex; });
      s.topZ = BASE_Z;
      all.forEach(function (k) { s.windows[k].zIndex = ++s.topZ; });
    }
    w.zIndex = ++s.topZ;
    return true;
  }

  function enforceLimit(s, keep) {
    const v = visible(s);
    let extra = v.length - s.maxVisibleWindows;
    v.forEach(function (id) {
      if (extra > 0 && id !== DOC && keep.indexOf(id) < 0) {
        s.windows[id].isMinimized = true;
        extra--;
      }
    });
  }

  function open(s, id, keep) {
    const w = get(s, id);
    if (!w) return false;
    w.isOpen = true;
    w.isMinimized = false;
    focus(s, id);
    enforceLimit(s, [id].concat(keep || []));
    return true;
  }

  function close(s, id) {
    const w = get(s, id);
    if (!w || !w.isOpen) return false;
    w.isOpen = false;
    w.isMinimized = false;
    return true;
  }

  function minimize(s, id) {
    const w = get(s, id);
    if (!isVisible(w)) return false;
    w.isMinimized = true;
    return true;
  }

  function toggleTask(s, id) {
    const w = get(s, id);
    if (!w || !w.isOpen) return false;
    if (w.isMinimized) return open(s, id);
    return active(s) === id ? minimize(s, id) : focus(s, id);
  }

  function toggleMax(s, id) {
    const w = get(s, id);
    if (!isVisible(w)) return false;
    w.isMaximized = !w.isMaximized;   // x/y/w/h normal boyutu saklamayı sürdürür
    return focus(s, id);
  }

  function setRect(w, x, y, width, height) {
    w.isMaximized = false;
    w.x = x; w.y = y; w.w = width; w.h = height;
  }

  function snap(s, id, side) {
    const w = get(s, id);
    if (!w) return false;
    open(s, id);
    const half = Math.round(s.area.w / 2);
    if (side === 'right') setRect(w, half, 0, s.area.w - half, s.area.h);
    else setRect(w, 0, 0, half, s.area.h);
    return true;
  }

  function moveTo(s, id, x, y) {
    const w = get(s, id);
    if (!w || w.isMaximized) return false;
    place(s, w, x, y);
    return true;
  }

  // Ekranda kaplanan dikdörtgen
  function rect(s, id) {
    const w = get(s, id);
    if (!w) return null;
    return w.isMaximized
      ? { x: 0, y: 0, w: s.area.w, h: s.area.h }
      : { x: w.x, y: w.y, w: w.w, h: w.h };
  }

  const logic = {
    createState: createState, add: add, open: open, focus: focus, close: close, minimize: minimize,
    toggleTask: toggleTask, toggleMax: toggleMax, snap: snap, moveTo: moveTo, rect: rect, visible: visible, active: active
  };

  /* ---------- Yeniden çizimde kullanıcı durumunu koruma ---------- */

  const TEXT_TYPES = /^(text|search|number|tel|email|url|password)$/;

  function keyOf(node) {
    if (node.id) return { attr: 'id', value: node.id };
    const key = node.getAttribute('data-key');
    return key ? { attr: 'data-key', value: key } : null;
  }

  function findByKey(body, key) {
    return Array.from(body.querySelectorAll('[' + key.attr + ']')).find(function (n) {
      return n.getAttribute(key.attr) === key.value;
    }) || null;
  }

  function sameClass(body, cls) {
    return Array.from(body.querySelectorAll('*')).filter(function (n) { return n.getAttribute('class') === cls; });
  }

  function capture(body) {
    const snapShot = { top: body.scrollTop, left: body.scrollLeft, inner: [], focus: null };
    body.querySelectorAll('*').forEach(function (n) {
      if (!n.scrollTop) return;
      const cls = n.getAttribute('class');
      const key = keyOf(n);
      if (key) snapShot.inner.push({ key: key, top: n.scrollTop });
      else if (cls) snapShot.inner.push({ cls: cls, index: sameClass(body, cls).indexOf(n), top: n.scrollTop });
    });
    const el = document.activeElement;
    const key = el && el !== body && body.contains(el) ? keyOf(el) : null;
    if (key) {
      const f = snapShot.focus = { key: key, text: false };
      if (el.tagName === 'TEXTAREA' || (el.tagName === 'INPUT' && TEXT_TYPES.test(el.type))) {
        f.text = true;
        f.value = el.value;
        f.start = el.selectionStart;   // number türünde null
        f.end = el.selectionEnd;
        f.dir = el.selectionDirection;
      }
    }
    return snapShot;
  }

  function restore(body, shot) {
    if (shot.focus) {
      const el = findByKey(body, shot.focus.key);
      if (el) {
        if (shot.focus.text && 'value' in el && el.value !== shot.focus.value) el.value = shot.focus.value;
        if (document.activeElement !== el) el.focus({ preventScroll: true });
        if (shot.focus.text && shot.focus.start !== null) {
          try { el.setSelectionRange(shot.focus.start, shot.focus.end, shot.focus.dir || 'none'); } catch (e) { /* imleçsiz tür */ }
        }
      }
    }
    shot.inner.forEach(function (r) {
      const n = r.key ? findByKey(body, r.key) : sameClass(body, r.cls)[r.index];
      if (n) n.scrollTop = r.top;
    });
    body.scrollTop = shot.top;
    body.scrollLeft = shot.left;
  }

  /* ---------- DOM ---------- */

  function el(tag, cls, text) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text) n.textContent = text;
    return n;
  }

  function create(opts) {
    const desktop = opts.desktop;
    const tasks = opts.tasks;
    const state = createState(opts.area);
    const recs = Object.create(null);   // id -> { def, win, body, titleText, maxBtn, task, shot, drawing, again }

    function scale() {
      const k = opts.scale ? Number(opts.scale()) : 1;
      return k > 0 && isFinite(k) ? k : 1;
    }

    function icon(def) {
      try { return (def.icon && def.icon()) || null; } catch (e) { return null; }
    }

    function build(rec) {
      const id = rec.def.id;
      const win = el('section', 'os-win hidden');
      win.dataset.app = id;
      win.setAttribute('aria-label', rec.def.title);
      const title = el('header', 'os-title');
      title.style.touchAction = 'none';
      const pic = icon(rec.def);
      if (pic) title.appendChild(pic);
      rec.titleText = el('span', 'os-title-text', rec.def.title);
      title.appendChild(rec.titleText);

      const ctl = el('span', 'os-ctl');
      function button(act, glyph, label, fn) {
        const b = el('button', '', glyph);
        b.type = 'button';
        b.dataset.act = act;
        b.title = label;
        b.setAttribute('aria-label', label);
        b.addEventListener('click', fn);
        ctl.appendChild(b);
        return b;
      }
      button('snap', '◧', 'Sola / sağa yasla', function () {
        const w = state.windows[id];
        const atLeft = !w.isMaximized && w.x === 0 && w.y === 0 && w.h === state.area.h;
        wm.snap(id, atLeft ? 'right' : 'left');
      });
      button('min', '_', 'Küçült', function () { wm.minimize(id); });
      rec.maxBtn = button('max', '□', 'Geniş / normal', function () { wm.toggleMax(id); });
      button('close', '×', 'Kapat', function () { wm.close(id); });
      title.appendChild(ctl);

      rec.win = win;
      rec.body = el('div', 'os-body');
      win.appendChild(title);
      win.appendChild(rec.body);

      // Yakalama evresi: içerik olayı durdursa da pencere öne gelir. Yeniden çizim yok, tıklama kaybolmaz.
      win.addEventListener('pointerdown', function () {
        if (active(state) !== id) wm.focus(id);
      }, true);
      title.addEventListener('dblclick', function (e) {
        if (!e.target.closest('.os-ctl')) wm.toggleMax(id);
      });
      bindDrag(id, win, title);
      desktop.appendChild(win);
    }

    function bindDrag(id, win, title) {
      let drag = null;

      title.addEventListener('pointerdown', function (e) {
        if (drag || e.button !== 0 || e.target.closest('.os-ctl')) return;
        const r = rect(state, id);
        drag = { pointer: e.pointerId, px: e.clientX, py: e.clientY, x: r.x, y: r.y, moved: false };
        // Hızlı harekette başlık imlecin gerisinde kalabilir: pencere genelinde dinlenir,
        // yakalama ise tarayıcı dışına çıkan sürüklemeyi sürdürür.
        try { title.setPointerCapture(e.pointerId); } catch (err) { /* işaretçi artık yok */ }
        listen(true);
      });

      function listen(on) {
        const fn = on ? 'addEventListener' : 'removeEventListener';
        window[fn]('pointermove', move, true);
        window[fn]('pointerup', end, true);
        window[fn]('pointercancel', end, true);
      }

      function move(e) {
        if (!drag || e.pointerId !== drag.pointer) return;
        const w = state.windows[id];
        if (!isVisible(w) || !e.buttons) { end(e); return; }   // kapandı ya da bırakma kaçtı
        const dx = e.clientX - drag.px, dy = e.clientY - drag.py;
        const k = scale();
        if (!drag.moved) {
          if (Math.abs(dx) < DRAG_START && Math.abs(dy) < DRAG_START) return;
          drag.moved = true;
          win.classList.add('dragging');
          if (w.isMaximized) {
            // Genişken çekilen pencere, imlecin altında aynı oranla normale döner
            const box = title.getBoundingClientRect();
            const ratio = (drag.px - box.left) / (box.width || 1);
            drag.x = (drag.px - box.left) / k - w.w * ratio;
            drag.y = 0;
            w.isMaximized = false;
            sync();
          }
        }
        moveTo(state, id, drag.x + dx / k, drag.y + dy / k);
        position(id);
      }

      function end(e) {
        if (!drag || e.pointerId !== drag.pointer) return;
        const moved = drag.moved;
        drag = null;
        listen(false);
        win.classList.remove('dragging');
        if (moved) changed();
      }
    }

    function position(id) {
      const r = rect(state, id);
      const st = recs[id].win.style;
      st.left = r.x + 'px';
      st.top = r.y + 'px';
      st.width = r.w + 'px';
      st.height = r.h + 'px';
      st.zIndex = String(state.windows[id].zIndex);
    }

    function syncTask(rec, w, isActive) {
      if (!w.isOpen) {
        if (rec.task) { rec.task.remove(); rec.task = null; }
        return;
      }
      if (!tasks) return;
      if (!rec.task) {
        const b = rec.task = el('button', 'os-task');
        b.type = 'button';
        b.dataset.app = w.id;
        const pic = icon(rec.def);
        if (pic) b.appendChild(pic);
        b.appendChild(el('span', '', w.title));
        b.addEventListener('click', function () { wm.toggleTask(w.id); });
        tasks.appendChild(b);
      }
      rec.task.title = w.title;
      rec.task.lastChild.textContent = w.title;
      rec.task.classList.toggle('active', isActive);
      rec.task.classList.toggle('min', w.isMinimized);
    }

    // Durumu DOM'a yansıtır. Yeni görünür olan pencereler çizilir.
    function sync() {
      const top = active(state);
      Object.keys(recs).forEach(function (id) {
        const rec = recs[id];
        const w = state.windows[id];
        const show = isVisible(w);
        if (show && !rec.win) build(rec);
        syncTask(rec, w, id === top);
        if (!rec.win) return;
        const wasShown = !rec.win.classList.contains('hidden');
        if (wasShown && !show) {
          rec.shot = capture(rec.body);   // gizlenince kaydırma konumu sıfırlanabilir
          rec.shot.focus = null;          // eski metin yeni müşteriye taşınmasın
        }
        rec.titleText.textContent = w.title;
        rec.win.classList.toggle('hidden', !show);
        rec.win.classList.toggle('active', id === top);
        rec.win.classList.toggle('max', w.isMaximized);
        rec.maxBtn.textContent = w.isMaximized ? '❐' : '□';
        position(id);
        if (show && !wasShown) draw(id);
      });
    }

    function draw(id) {
      const rec = recs[id];
      if (rec.drawing) { rec.again = true; return; }   // çizim sırasında tetiklenen yenileme
      const shot = rec.shot || capture(rec.body);
      rec.shot = null;
      rec.drawing = true;
      try {
        for (let pass = 0; pass < 2; pass++) {
          rec.again = false;
          rec.body.textContent = '';
          rec.def.render(rec.body);
          if (!rec.again) break;
        }
      } catch (e) {
        console.error('ObrukOS penceresi çizilemedi: ' + id, e);
        rec.body.textContent = '';
        rec.body.appendChild(el('div', 'os-empty', 'Uygulama yanıt vermiyor. Pencereyi kapatıp yeniden açın.'));
      }
      restore(rec.body, shot);
      rec.drawing = false;
    }

    function changed() {
      sync();
      if (opts.onChange) opts.onChange();
    }

    function act(fn) {
      return function (a, b) {
        const ok = fn(state, a, b);
        if (ok) changed();
        return ok;
      };
    }

    const wm = {
      state: state,
      register: function (def) {
        add(state, def);
        if (recs[def.id]) recs[def.id].def = def;
        else recs[def.id] = { def: def, win: null, body: null, task: null, shot: null };
        sync();
      },
      open: function (id) {
        const was = isVisible(get(state, id));
        if (!open(state, id)) return false;
        changed();
        if (was) wm.refresh(id);   // zaten görünürse sync çizmez
        return true;
      },
      focus: act(function (s, id) { return focus(s, id); }),
      close: act(close),
      minimize: act(minimize),
      toggleTask: act(toggleTask),
      toggleMax: act(toggleMax),
      snap: act(snap),
      closeActive: function () {
        const id = active(state);
        return id ? wm.close(id) : false;
      },
      activeId: function () { return active(state); },
      visible: function () { return visible(state); },
      isOpen: function (id) { const w = get(state, id); return !!w && w.isOpen; },
      body: function (id) { return recs[id] ? recs[id].body : null; },
      refresh: function (id) {
        (id ? [id] : visible(state)).forEach(function (k) {
          if (recs[k] && recs[k].win && isVisible(state.windows[k])) draw(k);
        });
      }
    };
    return wm;
  }

  FVD.WindowManager = { create: create, logic: logic };
})();
