/* MOR OBRUK BANKASI — kayıt yöneticisi: otomatik kayıt, 3 slot, kalıcı meta (OBRUK_OS_V3_ENDGAME_SPEC §4.3). DOM yok.
   Kayıt her zaman bir sabahın görüntüsüdür: gün ortasında kaydedilse de o günün başına dönülür. */
(function () {
  'use strict';
  const FVD = (globalThis.FVD = globalThis.FVD || {});
  const AUTO = 'obruk_autosave', META = 'obruk_meta', SLOT = 'obruk_save_slot_', OLD_CAREER = 'mor-obruk-kariyer', SLOTS = 3, FORMAT = 1;
  const BLANK_META = { career: null, bestDay: 1, bestCash: 0, tutorialDone: false, legacy: 0, legacyTotal: 0, legacyPerks: {}, runs: {} };

  /* storage: localStorage benzeri; yoksa ya da kapalıysa sessizce çalışmaz */
  function create(storage) {
    const read = (key) => { try { return JSON.parse(storage.getItem(key)); } catch (e) { return null; } };
    const write = (key, data) => { try { storage.setItem(key, JSON.stringify(data)); return true; } catch (e) { return false; } };
    const drop = (key) => { try { storage.removeItem(key); } catch (e) { /* depolama kapalı */ } };
    const saved = read(META) || {}, meta = Object.assign({}, BLANK_META, saved);
    if (!meta.career) meta.career = read(OLD_CAREER);                // v0.38 kariyeri taşınır
    const saveMeta = () => write(META, meta);
    const valid = (d) => (d && d.format === FORMAT && d.state && Number.isFinite(d.state.day) ? d : null);
    const keyOf = (slot) => (slot === 'auto' ? AUTO : SLOT + slot);
    return {
      meta, saveMeta, SLOTS,
      save: (slot, data) => write(keyOf(slot), Object.assign({ format: FORMAT, savedAt: Date.now() }, data)),
      load: (slot) => valid(read(keyOf(slot))),
      remove: (slot) => drop(keyOf(slot)),
      career: { load: () => meta.career, save(state) { meta.career = state; meta.bestDay = Math.max(meta.bestDay, state.stats.bestDay); meta.bestCash = Math.max(meta.bestCash, state.stats.bestCash); saveMeta(); } }
    };
  }
  FVD.SaveManager = { create, SLOTS, AUTO, META, SLOT };
})();
