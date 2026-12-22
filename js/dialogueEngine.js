/* MOR OBRUK BANKASI — dallanan diyalog, sabır ve ruh hali motoru (DIALOGUE_DESIGN.md). DOM yok. */
(function () {
  'use strict';
  const FVD = (globalThis.FVD = globalThis.FVD || {});

  const MAX_CHOICES = 4;
  const DRAIN_EVERY = 2, DRAIN_AMOUNT = 4, DEFAULT_GRACE = 12;
  const FOLLOW_AFTER = 4.2;                    // selamdan sonra asıl isteğin söylenmesi (sn)
  const OFFER_TYPES = ['COUNTER', 'UPSELL'];
  const moodOf = p => (p >= 75 ? 'CALM' : p >= 40 ? 'IMPATIENT' : p >= 15 ? 'TENSE' : 'EXPLODE');

  /* host (motor sağlar): rng, flags:Set, cash(), activeRules(), evidence(), code(), teaLeft(), bribe(),
     effect(e), sfx(ad), emit(tip, veri), finish('onay'|'red'|'walkout'), answerBribe(bool), tea(), stall(), acceptOffer(), refuseOffer(neden), reviseOffer(tutar, vade), eligibility() */
  function create(host) {
    const F = FVD.Finance;
    const data = () => FVD.Dialogues;
    const s = {
      active: false, customer: null, scenario: null, node: null, closed: true, patience: 100, mood: 'CALM',
      used: new Set(), dialogueFlags: new Set(), override: null, frozen: false, idle: 0, drain: 0, drainMul: 1,
      haggle: null, upsellLocked: false, slaps: 0, warned: null, acceptBonus: 0, spoken: null, follow: null, followIn: 0
    };

    const pick = list => (Array.isArray(list) && list.length ? list[Math.floor(host.rng() * list.length)] : '');
    // Kadrodan gelen müşteri kendi sesiyle konuşur; özel karakterler ortak kalıpları kullanır
    const tpl = (name, more) => (s.customer && s.customer.talk && s.customer.talk(name, more)) || pick(data().templates[name]);
    const num = n => FVD.Content.formatTL(n).replace(/\s*OBD$/, '');
    const fill = (text, v) => String(text).replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)).replace(/OBD OBD/g, 'OBD');

    function say(text, name) {
      host.emit('say', { name: name || s.customer.name, text, mood: s.mood });
    }
    function setPatience(value) {
      s.patience = F.clamp(Math.round(value), 0, 100);
      const mood = moodOf(s.patience);
      if (mood !== s.mood) {
        s.mood = mood;
        host.emit('mood', { mood, patience: s.patience });
      }
      host.emit('patience', { patience: s.patience, mood: s.mood });
    }

    function start(customer, options) {
      const o = options || {};
      Object.assign(s, {
        active: true, customer, node: null, closed: true, used: new Set(), dialogueFlags: new Set(), override: null,
        frozen: !!customer.robberyNote, idle: 0, drain: 0, haggle: null, upsellLocked: false, slaps: 0, warned: null, mood: '', acceptBonus: 0, spoken: null, follow: customer.business || null, followIn: FOLLOW_AFTER
      });
      s.scenario = customer.scenarioId ? data().scenarios[customer.scenarioId] || null : null;
      const base = s.scenario && s.scenario.initialPatience != null ? s.scenario.initialPatience : customer.initialPatience || 75;
      s.drainMul = (s.scenario && s.scenario.passivePatienceDrainMultiplier || 1) * (o.drainMul == null ? 1 : o.drainMul);
      s.start = F.clamp(Math.round(base * (o.patienceMul || 1) + (o.patienceBonus || 0)), 20, 100);
      setPatience(s.start);
      if (s.scenario) enter(s.scenario.startNodeId);
      else say(customer.greeting);
      host.emit('choices');
    }
    function stop() { s.active = false; s.haggle = null; }

    function enter(nodeId) {
      const node = s.scenario.nodes[nodeId];
      s.node = node;
      s.closed = false;
      if (node.mood === 'EXPLODE') { s.frozen = true; setPatience(0); }
      if (node.sfx) host.sfx(node.sfx);
      say(nodeId === s.scenario.startNodeId && s.customer.opening ? s.customer.opening : node.text, s.customer.name);
    }

    /* ---------- seçenekler ---------- */
    function status(choice) {
      const c = choice.conditions || {};
      const hidden = { show: false };
      if (c.once !== false && s.used.has(choice.id)) return hidden;
      if (c.requiresActiveRules && !c.requiresActiveRules.every(r => host.activeRules().includes(r))) return hidden;
      if (c.requiresDialogueFlags && !c.requiresDialogueFlags.every(f => s.dialogueFlags.has(f))) return hidden;
      if (c.requiresObrukOSFlags && !c.requiresObrukOSFlags.every(f => host.flags.has(f))) return { show: true, locked: 'ObrukOS’ta incele' };
      if (c.requiresCounterCalculated && !(host.code() && host.code().type === 'COUNTER')) return { show: true, locked: 'Teklif hesapla' };
      if (c.minPatience && s.patience < c.minPatience) return { show: true, locked: 'Sabrı yetmez' };
      if (c.minCash && host.cash() < c.minCash) return { show: true, locked: 'Bütçe yok' };
      return { show: true, locked: null };
    }
    const isCredit = () => !!(s.customer.slip && (s.customer.slip.type === 'kredi' || s.customer.slip.type === 'yapilandirma'));
    const guilty = () => host.evidence().find(e => e.severity !== 'INFO');

    function choices() {
      if (!s.active) return [];
      const list = [], code = host.code();
      const add = (id, category, label, tag, locked) => list.push({ id, category, label, tag: locked || tag || '', locked: !!locked });
      if (s.haggle) {
        const h = s.haggle;
        add('haggle_meet', 'COUNTER', h.kind === 'amount' ? 'Ortada buluşalım: ' + num(h.amount) + ' OBD olsun.' : 'Ortada buluşalım: ' + h.term + ' ay olsun.', 'Kabul %95');
        add('haggle_hold', 'COUNTER', 'Teklifim ' + num(h.offer.amount) + ' OBD / ' + h.offer.termMonths + ' ay. Son sözüm.', 'Kabul %45');
        add('haggle_cancel', 'DECISION', 'Anlaşamadık, bu teklifi geri çekiyorum.', 'İptal');
        return list;
      }
      if (s.customer.robberyNote) {
        if (!s.used.has('stall')) add('stall', 'SPECIAL', tpl('stall') || 'Sistem dönüyor, bir saniye…', 'Ödül +3.000');
        return list;
      }
      if (s.spoken === 'red') return list;
      if (s.override && s.closed) {         // karar konuşularak verildi: geriye kasa ve damga kaldı
        if (!s.used.has('tea') && host.teaLeft() > 0) add('tea', 'SPECIAL', 'Bir çay ikram edeyim, soluklanın.', '−' + host.teaCost + ' OBD · Sabır +20', host.cash() < host.teaCost ? 'Bütçe yok' : null);
        return list;
      }
      if (host.bribe() === 'bekliyor') {
        add('bribe_take', 'SPECIAL', 'Zarfı cebe indir.', '+' + num(host.bribeOffer()) + ' OBD · Riskli');
        add('bribe_push', 'DECISION', 'Zarfı geri it, işleme dön.', 'Yönetim +');
      }
      const mixed = host.partial();
      if (mixed) add('partial', 'COUNTER', 'Getirdiğiniz ' + num(mixed.total) + ' OBD’nin ' + num(mixed.fake) + ' OBD’si sahte çıktı. Kalan ' + num(mixed.real) + ' OBD’yi hesabınıza yatıralım mı?', 'KISMİ TEMİZ YATIRMA');
      const free = (!s.scenario || s.closed) && !s.override, proven = guilty();
      if (free && proven && !s.used.has('confront')) add('confront', 'PROBE', 'Yalanını yüzüne vur: elimde kanıt var.', 'Kanıtlı');
      if (code && OFFER_TYPES.includes(code.type) && code.status === 'READY' && !code.invalidReason) {
        const p = code.payload, up = code.type === 'UPSELL';
        add('offer', code.type, (up ? 'Limiti yükseltelim: ' : 'Şöyle yapalım: ') + num(p.amount) + ' OBD / ' + p.termMonths + ' ay.',
          'TEKLİFİ SUN', up && s.upsellLocked ? 'Kapandı' : null);
      }
      if (s.scenario && !s.closed && s.node) {
        s.node.choices.forEach(ch => {
          const st = status(ch);
          if (st.show) add(ch.id, ch.category, ch.label, ch.hintTag, st.locked);
        });
      }
      const invest = s.customer.invest;
      if (free && invest) {
        if (!s.used.has('risk')) add('risk', 'PROBE', 'Risk tercihiniz nedir? Kırmızı ekran görünce ne yaparsınız?', 'RİSK PROFİLİ');
        if (!s.used.has('term')) add('term', 'PROBE', 'Bu para ne kadar dursun, ne zaman dönersiniz?', 'VADE');
      }
      const cover = host.policy();
      if (free && cover) add('policy', 'UPSELL', 'Yanına ' + cover.name + ' ekleyelim mi? Prim ' + cover.premium + ' OBD.', 'SİGORTA');
      if (free && isCredit()) {
        if (!s.scenario && !s.used.has('purpose')) add('purpose', 'PROBE', 'Bu parayı tam olarak ne için kullanacaksınız?', 'İstihbarat');
        if (!s.scenario && !s.used.has('income')) add('income', 'PROBE', 'Geliriniz bu takside yetecek mi, planınız ne?', 'İstihbarat');
        if (!s.used.has('confront')) { if (!proven) add('confront', 'PROBE', 'Beyanınız bana inandırıcı gelmedi.', 'Kanıtsız −25'); }
      }
      if (!s.used.has('tea') && host.teaLeft() > 0 && !s.frozen) {
        add('tea', 'SPECIAL', 'Bir çay ikram edeyim, soluklanın.', '−' + host.teaCost + ' OBD · Sabır +20', host.cash() < host.teaCost ? 'Bütçe yok' : null);
      }
      return list.slice(0, MAX_CHOICES);
    }

    /* ---------- seçim ---------- */
    function choose(id) {
      if (!s.active) return false;
      const option = choices().find(c => c.id === id);
      if (!option || option.locked) return false;
      s.idle = 0;
      s.follow = null;
      s.used.add(id);
      if (builtin[id]) builtin[id]();
      else scripted(s.node.choices.find(c => c.id === id));
      if (s.active) host.emit('choices');
      return true;
    }

    function scripted(choice) {
      const e = choice.effects || {};
      const next = choice.nextNodeId;
      const target = s.scenario.nodes[next];
      if (e.decisionOverride) s.override = e.decisionOverride;
      if (e.acceptBonus) s.acceptBonus = Math.max(s.acceptBonus, e.acceptBonus);
      (e.setFlags || []).forEach(f => s.dialogueFlags.add(f));
      if (e.sfx) host.sfx(e.sfx);
      if (e.patience) setPatience(s.patience + e.patience);
      host.effect(e, choice);
      if (!s.active) return;
      if (e.triggerEvent === 'CUSTOMER_WALKOUT') { host.finish('walkout'); return; }
      if (target) {
        enter(next);
        if (s.patience <= 14 && target.mood !== 'EXPLODE' && !e.triggerEvent) explode();
      } else if (next === 'END_APPROVE') host.finish('onay');
      else if (next === 'END_REJECT') host.finish('red');
      else if (next === 'END_WALKOUT') host.finish('walkout');
      else {
        s.closed = true;
        if (s.patience <= 14) explode();
      }
    }

    const hurt = amount => {
      setPatience(s.patience - amount);
      if (s.patience <= 14) explode();
    };
    const builtin = {
      purpose() {
        const purpose = s.customer.slip.purpose || '';
        const f = s.customer.file, text = pick(data().templates[f.isFraudROI ? 'purposeBad' : f.roiRisk < 0 ? 'purposeGood' : 'purposeAnswer']);
        say(fill(text, { amac: purpose }));
        host.effect({ reveals: Object.assign({ explanation: 'Amaç: ' + purpose }, s.customer.file.isFraudROI ? { roi: 'BATIK' } : s.customer.file.roiRisk < 0 ? { roi: 'SAGLAM' } : null) });
      },
      income() {
        const text = tpl('incomeAnswer');
        say(fill(text, { taksit: num(host.monthly()) }));
        host.effect({ reveals: { explanation: 'Gelir planı soruldu', collateral: s.customer.file.collateral } });
      },
      confront() {
        const proven = guilty();
        if (proven) {
          say(fill(tpl('confrontReply'), { kanit: proven.label }));
          host.sfx('tension');
          setPatience(Math.max(20, s.patience - 10));
          host.effect({ bankProfit: 0, provenConfront: proven });
        } else {
          say(tpl('tense'));
          hurt(25);
        }
      },
      tea() {
        host.tea();
        setPatience(s.patience + 20);
        say(tpl('teaReply'));
      },
      stall() {
        host.stall();
        say(tpl('stallReply'), '???');
      },
      partial() {
        const p = host.answerPartial(), v = { toplam: num(p.total), sahte: num(p.fake), gercek: num(p.real) };
        say(fill(tpl({ durust: 'partialHonest', vazgecti: 'partialQuit', dolandirici: 'partialFraud' }[p.answer]), v));
        if (p.answer === 'dolandirici') host.sfx('tension');
        else if (p.answer === 'vazgecti') setPatience(Math.max(20, s.patience - 10));
      },
      bribe_take() { host.answerBribe(true); },
      bribe_push() { host.answerBribe(false); },
      offer: present,
      risk() {
        const inv = s.customer.invest;
        say(pick(FVD.Market.PROFILES[inv.profile].answers));
        host.effect({ reveals: { riskProfile: inv.profile } });
      },
      term() {
        const days = s.customer.invest.days;
        say(days === 1 ? 'Yarın gelirim. Uyuyamazsam daha da erken.' : 'İki gün dursun. Üçüncü gün sabrım yok.');
        host.effect({ reveals: { maturity: days } });
      },
      policy() {
        s.used.delete('policy');
        const taken = host.answerPolicy(s.patience);
        say(tpl(taken ? 'policyAccept' : 'policyReject') || tpl(taken ? 'upsellAccept' : 'upsellReject'));
        if (taken) setPatience(s.patience + 5); else hurt(12);
      },
      haggle_meet() {
        const h = s.haggle;
        s.haggle = null;
        host.reviseOffer(h.amount, h.term);
        if (host.rng() < 0.95) accept();
        else refuse(15);
      },
      haggle_hold() {
        s.haggle = null;
        if (host.rng() < 0.45) accept();
        else refuse(15);
      },
      haggle_cancel() {
        s.haggle = null;
        host.refuseOffer('Teklif geri çekildi');
        say(tpl('impatient'));
      }
    };

    const vars = p => ({
      istenen: num(s.customer.requestedAmount), onerilen: num(p.amount), vade: p.termMonths, taksit: num(p.monthlyPayment),
      urun: (p.packages || []).map(id => F.PACKAGES.find(x => x.id === id).name).join(' ve ') || 'ek limit'
    });
    // Repliğin sunulan teklife uyması için
    const traits = p => ({ longer: p.termMonths > s.customer.requestedTerm, policy: (p.packages || []).includes('INSURANCE') || (p.policies || []).length > 0, card: (p.packages || []).includes('PLATINUM_CARD') });
    function accept() {
      const p = host.code().payload;
      host.acceptOffer();
      setPatience(s.patience + 15);
      say(fill(tpl(host.code().type === 'UPSELL' ? 'upsellAccept' : 'counterAccept', traits(p)), vars(p)));
    }
    function refuse(anger) {
      const p = host.code().payload;
      host.refuseOffer('Müşteri reddetti');
      say(fill(tpl('counterReject'), vars(p)));
      hurt(anger);
    }
    function present() {
      const code = host.code(), p = code.payload;
      s.used.delete('offer');
      if (code.type === 'UPSELL') {
        const fit = host.eligibility();
        const chance = fit === 'HOSTILE' || fit === 'LOW' ? 0 : p.acceptChance * F.upsellMood(s.patience) * (fit === 'MEDIUM' ? 0.6 : 1) + s.acceptBonus;
        if (host.rng() < chance) return accept();
        s.upsellLocked = true;
        host.refuseOffer('Upsell geri tepti');
        say(fill(tpl('upsellReject', traits(p)), vars(p)));
        return hurt(35);
      }
      const chance = F.clamp(p.acceptChance * F.counterMood(s.patience) + s.acceptBonus, 0.05, 0.98);
      const roll = host.rng();
      if (roll < chance * 0.7) return accept();
      if (roll < chance) {
        const requested = s.customer.requestedAmount;
        const amount = Math.min(requested, Math.round(p.amount * 1.1 / 1000) * 1000);
        const byAmount = amount > p.amount && (host.rng() < 0.5 || p.termMonths <= F.TERM_MIN + 1);
        const term = Math.max(F.TERM_MIN, p.termMonths - 2);
        s.haggle = byAmount ? { kind: 'amount', amount, term: p.termMonths, offer: p } : { kind: 'term', amount: p.amount, term, offer: p };
        const v = Object.assign(vars(p), { pazarlikTutar: num(amount), pazarlikVade: term });
        return say(fill(tpl(byAmount ? 'counterHaggleAmount' : 'counterHaggleTerm'), v));
      }
      return refuse(35);
    }

    /* ---------- sabır ---------- */
    function explode() {
      if (s.frozen || !s.active) return;
      const id = s.customer.special;
      if (id === 'swaggy' || id === 'swaggyFakir') {
        s.slaps += 1;
        say(s.slaps === 1 ? 'AL SANA PROSEDÜR! ŞAP! ŞAP! Şimdi hızlandı mı işler?' : 'ŞAP! ŞAP! Yeter, ben arka kapıdan giderim!');
        host.effect({ triggerEvent: 'TRIGGER_SLIPPER_SLAP', faction: { ygc: s.slaps === 1 ? -4 : -16, management: s.slaps === 1 ? 0 : 5 } });
        if (s.slaps === 1) { setPatience(35); s.idle = 0; return; }
      } else if (id === 'jahrein') {
        say('Bu kadar mı beklenir kardeşim?! Papağan bile sıkıldı! AL SANA SIRA FİŞİ!');
        host.effect({ triggerEvent: 'TRIGGER_GLASS_CRACK', faction: { jaharia: -20 } });
      } else if (id === 'alper') {
        say('Hiç sorun değil. :) Film ertelendi. :) İzleyicilere bu şubeyi anlatacağım. :)');
        host.effect({ triggerEvent: 'TRIGGER_PRESS_SCANDAL', faction: { jaharia: -10, ygc: -10 } });
      } else if (id === 'burak') say('Olmuyor kardeşim, sakin olamıyorum! Müstakil evde sıra beklenmez!');
      else say(tpl('walkout'));
      s.frozen = true;
      setPatience(0);
      host.finish('walkout');
    }

    /* Pazarlık sürerken ObrukOS'ta yeni kod kesilirse eski pazarlık düşer */
    function codeChanged(code) {
      if (s.haggle && code && code.code !== s.haggle.offer.code) s.haggle = null;
    }
    /* Arka odadayken müşterinin huzursuzluğu */
    function annoy(amount) {
      if (!s.active || s.frozen) return;
      setPatience(s.patience - amount);
      if (s.patience <= 14) explode();
    }
    /* Karar sözle verildi: konuşma kapanır, müşteri damgayı bekler */
    function hold(decision, freeze) {
      s.closed = true;
      s.spoken = decision;
      if (freeze) s.frozen = true;
    }
    function touch() { s.idle = 0; }
    /* Ekstra Yudum: sabır, müşterinin geldiği andaki değerine döner (en az +25) */
    function refresh() {
      if (!s.active || s.frozen) return false;
      s.idle = 0;
      setPatience(Math.max(s.start, s.patience + 25));
      return true;
    }
    function tick(dt) {
      if (!s.active || s.frozen) return;
      if (s.follow && (s.followIn -= dt) <= 0) { const text = s.follow; s.follow = null; say(text); }
      s.idle += dt;
      const grace = s.scenario && s.scenario.idleGrace || DEFAULT_GRACE;
      if (s.idle < grace) { s.drain = 0; return; }
      s.drain += dt;
      while (s.drain >= DRAIN_EVERY && s.active && !s.frozen) {
        s.drain -= DRAIN_EVERY;
        const before = s.mood;
        setPatience(s.patience - DRAIN_AMOUNT * s.drainMul * (host.drain ? host.drain() : 1));
        if (s.mood !== before && s.mood !== 'EXPLODE' && s.warned !== s.mood) {
          s.warned = s.mood;
          say(tpl(s.mood === 'TENSE' ? 'tense' : 'impatient'));
          host.sfx(s.mood === 'TENSE' ? 'tension' : 'tap');
        }
        if (s.patience <= 14) explode();
      }
    }

    return { state: s, start, stop, choices, choose, tick, touch, say, codeChanged, annoy, hold, refresh };
  }

  FVD.DialogueEngine = { create, moodOf };
})();
