(function (global) {
  'use strict';
  const WB = global.WB || (global.WB = {});
  const U = WB.utils;
  const KEY = 'workbench.data.v1';
  const VERSION = 1;
  const listeners = [];
  let state = null;

  function defaults() {
    return {
      version: VERSION,
      updatedAt: new Date().toISOString(),
      memos: [],
      tasks: [],
      media: [],
      devTasks: [],
      devNotes: [],
      fitness: {
        weeklyPlan: { mon: '', tue: '', wed: '', thu: '', fri: '', sat: '', sun: '' },
        weekDone: { mon: false, tue: false, wed: false, thu: false, fri: false, sat: false, sun: false },
        weekDates: {},
        records: [],
        checkins: []
      },
      diet: { plan: { breakfast: '', lunch: '', dinner: '', snack: '' }, records: [] },
      fun: { wishlist: [], played: [] }
    };
  }

  function normalize(data) {
    const base = defaults();
    if (!data || typeof data !== 'object') return base;
    base.version = data.version === VERSION ? VERSION : VERSION;
    base.updatedAt = data.updatedAt || base.updatedAt;
    ['memos', 'tasks', 'media', 'devTasks', 'devNotes'].forEach(function (k) {
      base[k] = Array.isArray(data[k]) ? data[k] : [];
    });
    if (data.fitness && typeof data.fitness === 'object') {
      base.fitness.weeklyPlan = Object.assign(base.fitness.weeklyPlan, data.fitness.weeklyPlan || {});
      base.fitness.weekDone = Object.assign(base.fitness.weekDone, data.fitness.weekDone || {});
      base.fitness.weekDates = Object.assign({}, data.fitness.weekDates || {});
      base.fitness.records = Array.isArray(data.fitness.records) ? data.fitness.records : [];
      base.fitness.checkins = Array.isArray(data.fitness.checkins) ? data.fitness.checkins : [];
    }
    if (data.diet && typeof data.diet === 'object') {
      base.diet.plan = Object.assign(base.diet.plan, data.diet.plan || {});
      base.diet.records = Array.isArray(data.diet.records) ? data.diet.records : [];
    }
    if (data.fun && typeof data.fun === 'object') {
      base.fun.wishlist = Array.isArray(data.fun.wishlist) ? data.fun.wishlist : [];
      base.fun.played = Array.isArray(data.fun.played) ? data.fun.played : [];
    }
    return base;
  }

  function readRaw() {
    try { return global.localStorage ? global.localStorage.getItem(KEY) : null; }
    catch (e) { return null; }
  }

  function load() {
    if (state) return state;
    const raw = readRaw();
    if (!raw) { state = defaults(); persist(); return state; }
    try { state = normalize(JSON.parse(raw)); }
    catch (e) { state = defaults(); }
    return state;
  }

  function persist() {
    try {
      if (global.localStorage) global.localStorage.setItem(KEY, JSON.stringify(state));
    } catch (e) { /* storage unavailable: keep in-memory state */ }
  }

  function notify(reason) {
    listeners.forEach(function (fn) { try { fn(state, reason); } catch (e) { console.error(e); } });
  }

  function update(mutator, reason) {
    const data = load();
    const result = typeof mutator === 'function' ? mutator(data) : undefined;
    data.updatedAt = new Date().toISOString();
    persist();
    notify(reason || 'update');
    return result;
  }

  function getState() { return load(); }

  function subscribe(fn) {
    listeners.push(fn);
    return function () {
      const i = listeners.indexOf(fn);
      if (i >= 0) listeners.splice(i, 1);
    };
  }

  function validateBackup(data) {
    if (!data || typeof data !== 'object') return { ok: false, error: '文件内容不是有效对象' };
    if (data.version !== VERSION) return { ok: false, error: '数据版本不兼容（期望 v' + VERSION + '）' };
    const required = ['memos', 'tasks', 'media', 'devTasks', 'devNotes'];
    for (let i = 0; i < required.length; i++) {
      if (!Array.isArray(data[required[i]])) return { ok: false, error: '缺少或损坏的字段：' + required[i] };
    }
    if (!data.fitness || !data.diet || !data.fun) return { ok: false, error: '缺少模块数据：fitness / diet / fun' };
    return { ok: true };
  }

  function exportBackup() {
    const data = load();
    return JSON.stringify(data, null, 2);
  }

  function backupFilename() {
    return 'workbench-' + U.today() + '.json';
  }

  function importBackup(text) {
    let parsed;
    try { parsed = JSON.parse(text); }
    catch (e) { return { ok: false, error: '不是有效的 JSON 文件' }; }
    const check = validateBackup(parsed);
    if (!check.ok) return check;
    const current = exportBackup();
    state = normalize(parsed);
    persist();
    notify('import');
    return { ok: true, previous: current };
  }

  function replaceState(data) {
    state = normalize(data);
    persist();
    notify('import');
  }

  function resetForTest() {
    state = null;
    try { if (global.localStorage) global.localStorage.removeItem(KEY); } catch (e) {}
  }

  WB.store = { KEY, VERSION, defaults, load, update, getState, subscribe, validateBackup, exportBackup, backupFilename, importBackup, replaceState, resetForTest };
})(typeof window !== 'undefined' ? window : globalThis);
