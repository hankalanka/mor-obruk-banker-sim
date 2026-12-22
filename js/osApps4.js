/* MOR OBRUK BANKASI — şube yönetimi uygulamaları: Şube Ağacı, Kontratlar, Yönetim Kurulu (OBRUK_OS_V3_ENDGAME_SPEC §1.2-1.4). Mantık branch.js'te. */
(function () {
  'use strict';
  const FVD = globalThis.FVD;

  function create(k) {
    const { el, add, btn, section, note, empty, tabs, stat, meter, tl, dots, money, pct, Audio, buyButton } = k;
    const B = FVD.Branch, S = k.S, G = k.G, ui = k.ui, refresh = k.refresh;
    const HQ = () => G().hq, h = () => S().hq, yp = (n) => String(n).replace('.', ',') + ' YP';
    const LEVEL = { kolay: 'KOLAY', orta: 'ORTA', zor: 'ZOR' };
    const bought = (text) => { Audio.play('sfx_upgrade_buy'); k.toast(text, 3200); };
    const purse = () => add(el('div', 'os-grid3'), stat('Kasanız', money(S().cash), S().cash < 0 ? 'danger' : ''), stat('Yükseltme Puanı', yp(S().yp), S().yp >= 1 ? 'ok' : 'warn'), stat('Unvan', HQ().title() + (HQ().cls() ? ' · ' + HQ().cls().name : '')));

    function treeTab(body) {
      const grid = el('div', 'tree');
      B.TREE.forEach((b) => {
        const level = h().tree[b.id] || 0, next = HQ().nextNode(b.id), col = el('div', 'tree-col');
        add(col, el('h4', '', b.name));
        b.nodes.forEach((text, i) => {
          const cost = B.TREE_COST[i], own = i < level, open = i === level, node = el('div', 'tree-node' + (own ? ' own' : open ? ' open' : ''));
          add(node, el('b', '', 'K' + (i + 1) + (own ? ' ✓' : '')), el('p', '', text), own ? null : el('small', '', dots(cost.cash) + ' + ' + cost.yp + ' YP'));
          if (open) {
            const poor = S().cash < next.cash, dry = S().yp < next.yp;
            add(node, buyButton('dal' + b.id, dry ? 'YP YETMİYOR' : poor ? 'OBD YETMİYOR' : 'AÇ →', poor || dry, () => { if (HQ().buyNode(b.id)) bought(b.name + ' K' + (i + 1) + ': ' + text + '.'); }));
          }
          add(col, node);
        });
        add(grid, col);
      });
      add(body, grid, el('p', 'os-dim', 'Yükseltme Puanı hedeflerden, kontratlardan ve boss günlerinden gelir. Dallar sırayla açılır.'));
    }
    function goalTab(body) {
      if (!h().goals.length) return add(body, empty('Hedefler 2. gün sabahı açılır.'));
      h().goals.forEach((g) => {
        const now = HQ().goalNow(g);
        add(body, add(el('div', 'goal ' + g.level + (g.done ? ' done' : '')), add(el('div', 'goal-head'), el('b', '', LEVEL[g.level]), el('span', '', g.text), el('strong', '', '+' + tl(g.cash) + ' · ' + g.yp + ' YP')), meter(now / g.target, g.done ? 'ok' : ''), el('small', '', g.done ? 'TAMAMLANDI, ödül kasada' : dots(now) + ' / ' + dots(g.target))));
      });
      const left = h().goalsDay + B.GOAL_DAYS - S().day;
      add(body, el('p', 'os-dim', left > 1 ? 'Hedefler yarından sonraki sabah yenilenir.' : 'Hedefler yarın sabah yenilenir. Yarım kalan hedef arşive kalkar, arşiv de kalkmıştır.'));
      const boss = S().dayInfo.boss;
      if (boss) { const [a, b] = boss.progress(S().today); add(body, section('BUGÜN BOSS GÜNÜ: ' + boss.name, el('p', '', boss.need + '. Ödül: ' + tl(boss.cash) + ' + ' + boss.yp + ' YP.'), meter(a / b, 'warn'), el('small', '', a + ' / ' + b))); }
    }
    function legacyTab(body) {
      const meta = k.meta(), now = G().legacyNow();
      add(body, add(el('div', 'os-grid3'), stat('Birikmiş miras', meta.legacy + ' puan', 'ok'), stat('Bugün ayrılsanız', '+' + now + ' puan'), stat('Bugüne dek toplam', meta.legacyTotal + ' puan')),
        note('info', 'Miras, kovulunca ya da iflas edince hesaplanır: gün × 2 + yönetilen yatırım / 250.000 + rozet × 3 + hisse / 10. Yeni kariyer ekranında harcanır.'));
      B.LEGACY.forEach((p) => { const n = h().legacy[p.id] || 0, own = meta.legacyPerks[p.id] || 0; add(body, add(el('div', 'shop-row' + (own ? ' own' : '')), add(el('div'), el('b', '', p.name + ' ' + own + '/' + p.max), el('p', 'os-dim', p.desc)), stat('Bu kariyerde', n ? 'kademe ' + n : 'yok', n ? 'ok' : ''))); });
    }

    function equityTab(body) {
      const e = HQ().nextEquity(), own = h().equity, share = HQ().branchShare();
      add(body, add(el('div', 'os-grid3'), stat('Hisseniz', '%' + own, own ? 'ok' : ''), stat('Unvanınız', HQ().title()), stat('Günlük kâr payı', tl(share), share ? 'ok' : '')));
      const ladder = el('div', 'equity');
      B.EQUITY.forEach((x) => add(ladder, add(el('div', 'equity-step' + (x.pct <= own ? ' own' : e && x.pct === e.pct ? ' next' : '')), el('b', '', '%' + x.pct), el('span', '', x.title), el('small', '', x.pct <= own ? 'SİZDE' : e && x.pct === e.pct ? tl(e.price) : dots(x.price)))));
      add(body, ladder);
      if (e) { const poor = S().cash < e.price; add(body, buyButton('hisse', poor ? 'EKSİK ' + dots(e.price - S().cash) + ' OBD' : 'HİSSEYİ %' + e.pct + '’E ÇIKAR: ' + tl(e.price) + ' →', poor, () => { if (HQ().buyEquity()) bought('Hisse devri tamam. Yeni unvanınız: ' + HQ().title() + '.'); })); }
      add(body, note('info', '%50 hisse kurulda veto ve skandalda güç verir. %100’de üçüncü ihtar sizi kovamaz, yalnızca ' + tl(B.OWNER_FINE) + ' × enflasyon ceza keser.'),
        el('p', 'os-dim', 'Kâr payı her akşam yatar: (45.000 × enflasyon + personel katkısı) × hisse. Analist +%35, Obruk Adası +%25.'));
    }
    function staffTab(body) {
      const grid = el('div', 'os-grid2');
      B.STAFF.forEach((p) => {
        const on = HQ().staff(p.id), poor = S().cash < p.hire;
        add(grid, add(el('div', 'policy' + (on ? ' fit' : '')), el('h4', '', p.name), el('p', '', p.desc), add(el('div', 'os-grid2'), stat('İşe alım', tl(p.hire)), stat('Günlük maaş', tl(HQ().wageOf(p)), 'warn')),
          on ? btn('os-btn danger', 'İŞTEN ÇIKAR', () => { HQ().fire(p.id); Audio.play('paper'); k.toast(p.name + ' eşyalarını topladı. Çay bardağı sizindi.', 2800); refresh(); })
            : buyButton('kadro' + p.id, poor ? 'EKSİK ' + dots(p.hire - S().cash) : 'İŞE AL →', poor, () => { if (HQ().hire(p.id)) bought(p.name + ' işe başladı. Yaka kartı yolda, üç aydır.'); })));
      });
      add(body, add(el('div', 'os-grid3'), stat('Kadro', Object.keys(h().staff).length + ' / 4'), stat('Akşam ödenecek maaş', tl(HQ().wages()), HQ().wages() ? 'warn' : ''), stat('Kasanız', money(S().cash))), grid);
    }
    function voteTab(body) {
      const v = HQ().voteDef(), sc = HQ().scandalDef(), x = h().scandal;
      if (sc) {
        const poor = S().cash < x.cost, act = (how) => () => { const r = HQ().answerScandal(how); if (r) k.toast(r.how === 'suclu' ? (r.ok ? 'Eski müdür suçu kabul etti. Zaten her şeyi kabul ederdi.' : 'Eski müdür belgeleri saklamış. Hepsini.') : r.how === 'ortbas' ? 'Dosya kayboldu. Dolap da kayboldu.' : 'Özür metni okundu. Halk virgülleri beğendi.', 3600); refresh(); };
        add(body, add(el('section', 'os-sec scandal'), el('h4', '', 'SKANDAL: ' + sc.title), el('p', '', sc.text), add(el('div', 'os-grid3'),
          add(el('div', 'choice-card'), btn('os-btn warn', '💼 ÖRTBAS ET', act('ortbas'), poor), el('p', 'os-dim', tl(x.cost) + ' gider, denetim riski +25.')),
          add(el('div', 'choice-card'), btn('os-btn primary', '📰 İTİRAF ET, ÖZÜR DİLE', act('itiraf')), el('p', 'os-dim', tl(Math.round(x.cost * 0.35)) + ' ceza, Yönetim düşer, Jaharia sever.')),
          add(el('div', 'choice-card'), btn('os-btn danger', '👉 SUÇU ESKİ MÜDÜRE AT', act('suclu')), el('p', 'os-dim', 'Tutma şansı ' + pct(HQ().blameChance()) + '. Tutmazsa ' + tl(Math.round(x.cost * 1.5)) + ' ve ağır itibar kaybı.'))),
          note('danger', 'Bugün cevap vermezseniz akşam basın sizin yerinize cevap verir: ' + tl(Math.round(x.cost * 1.5)) + '.')));
      }
      if (v) {
        const r = h().vote, box = section('KURUL KARARI: ' + v.title, el('p', '', v.text));
        if (r.result) add(box, note(r.side === r.result ? 'ok' : 'warn', (r.veto ? 'VETO İLE ' : '') + 'SONUÇ — ' + v[r.result].label + '. Dört gün geçerli.'));
        else {
          add(box, el('p', 'os-dim', 'Oyunuzun kazanma şansı ' + pct(HQ().voteChance()) + ' (hisse ve Yönetim puanıyla artar). Oy kullanmazsanız akşam yazı tura atılır.'));
          const row = el('div', 'os-grid2');
          ['yes', 'no'].forEach((side) => add(row, add(el('div', 'choice-card'), btn('os-btn ' + (side === 'yes' ? 'ok' : 'danger'), side === 'yes' ? 'KABUL OYU VER' : 'RET OYU VER', () => { HQ().castVote(side, false); refresh(); }), el('p', 'os-dim', v[side].label), HQ().canVeto() ? btn('os-btn', '⚖ VETO İLE GEÇİR', () => { HQ().castVote(side, true); refresh(); }) : null)));
          add(box, row);
        }
        add(body, box);
      } else {
        const days = 4 - S().day % 4;
        add(body, empty('Bugün gündemde oylama yok. Kurul ' + (days === 1 ? 'yarın' : days + ' gün sonra') + ' toplanır, çay servisi şimdiden başladı.'));
      }
      if (S().day <= h().modsUntil && Object.keys(h().mods).length) {
        const NAMES = { salary: 'Taban maaş', absurd: 'Absürt kesinti', bonus: 'İşlem primi', drain: 'Sabır azalması' };
        add(body, section('YÜRÜRLÜKTEKİ KARAR (gün ' + h().modsUntil + ' sonuna kadar)', ...Object.keys(h().mods).map((key) => el('p', '', NAMES[key] + ': ' + (h().mods[key] >= 1 ? '+' : '−') + '%' + Math.abs(Math.round((h().mods[key] - 1) * 100))))));
      }
      if (!sc) add(body, el('p', 'os-dim', 'Skandal, denetim riski 30’u geçince ya da çok kârlı bir günün ertesinde patlayabilir. Şu anki risk: %' + Math.round(S().auditRisk) + '.'));
    }

    return {
      branch_tree(body) {
        const u = ui(), open = h().goals.filter((g) => !g.done).length;
        add(body, tabs(u.tree, [['agac', '🌳 Yükseltme Ağacı'], ['hedef', '🎯 Aktif Hedefler (' + open + ')'], ['miras', '🏛 Miras']], (t) => { u.tree = t; u.armed = null; }), u.tree === 'miras' ? null : purse());
        (u.tree === 'agac' ? treeTab : u.tree === 'hedef' ? goalTab : legacyTab)(body);
      },
      bank_contracts(body) {
        const u = ui(), active = h().contracts;
        add(body, note('info', 'Aynı anda en çok ' + B.MAX_CONTRACTS + ' kontrat. Tutarsa ödül + 2 YP + Yönetim 15. Tutmazsa ödülün yarısı tazminat, Yönetim −15, %40 olasılıkla ihtar.'));
        const card = (c, tail) => {
          const def = HQ().contractDef(c), n = def.id === 'CLEAN_STREAK' ? c.target : tl(c.target);
          return add(el('div', 'goal ' + (tail ? 'zor' : 'orta')), add(el('div', 'goal-head'), el('b', '', def.name), el('span', '', c.client), el('strong', '', '+' + tl(c.reward))), el('p', '', def.text(n, c.days)));
        };
        add(body, el('h4', 'os-h', 'AKTİF (' + active.length + '/' + B.MAX_CONTRACTS + ')'));
        if (!active.length) add(body, empty('İmzalı kontrat yok. Avukatınız rahat, muhasebeniz değil.'));
        active.forEach((c) => {
          const now = HQ().contractNow(c), broken = HQ().contractBroken(c), left = c.due - S().day;
          add(body, add(card(c, true), meter(now / c.target, broken ? 'danger' : now >= c.target ? 'ok' : 'warn'), el('small', '', dots(now) + ' / ' + dots(c.target) + ' · ' + (broken ? 'BOZULDU: akşam dava' : left ? left + ' gün daha var' : 'SON GÜN, akşam hesaplaşma'))));
        });
        add(body, el('h4', 'os-h', 'MASADAKİ TEKLİFLER'));
        if (!h().offers.length) add(body, empty('Teklif kalmadı. Yenileri iki günde bir gelir.'));
        h().offers.forEach((c) => {
          const full = active.length >= B.MAX_CONTRACTS, twin = active.some((a) => a.type === c.type);
          add(body, add(card(c), buyButton('kont' + c.id, full ? 'İKİ KONTRAT DOLU' : twin ? 'AYNI TÜR ZATEN İMZALI' : 'İMZALA →', full || twin, () => { if (HQ().sign(c.id)) { Audio.play('stamp'); k.toast('İmzalandı: ' + c.client + '. Son gün: ' + (S().day + c.days - 1) + '.', 3000); } })));
        });
        if (h().contractLog.length) add(body, section('GEÇMİŞ', ...h().contractLog.map((x) => el('p', 'os-dim', 'Gün ' + x.day + ' · ' + x.client + ' · ' + (x.ok ? 'tuttu, +' : 'dava, −') + tl(x.amount)))));
      },
      boardroom_app(body) {
        const u = ui(), hot = (HQ().scandalDef() ? 1 : 0) + (h().vote && !h().vote.result ? 1 : 0);
        add(body, tabs(u.board, [['hisse', '🏢 Şube Ortaklığı'], ['kadro', '👥 Yan Personel'], ['oy', '⚖ Oylama & Skandal' + (hot ? ' (' + hot + ')' : '')]], (t) => { u.board = t; u.armed = null; }));
        (u.board === 'hisse' ? equityTab : u.board === 'kadro' ? staffTab : voteTab)(body);
      }
    };
  }
  const BLANK = () => ({ tree: 'agac', board: 'hisse' });
  FVD.OSApps4 = { create, BLANK };
})();
