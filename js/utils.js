(function (global) {
  'use strict';
  const WB = global.WB || (global.WB = {});

  function uid() {
    if (global.crypto && typeof global.crypto.randomUUID === 'function') return global.crypto.randomUUID();
    return 'id-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
  }

  function pad(n) { return String(n).padStart(2, '0'); }

  function dateKey(date) {
    const d = date instanceof Date ? date : new Date(date);
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }

  function today() { return dateKey(new Date()); }

  function shiftDate(key, days) {
    const d = new Date(key + 'T00:00:00');
    d.setDate(d.getDate() + days);
    return dateKey(d);
  }

  function weekday(key) {
    const names = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
    return names[new Date(key + 'T00:00:00').getDay()];
  }

  function fmtDate(key, withWeekday) {
    if (!key) return '';
    const parts = key.split('-');
    const base = Number(parts[1]) + '月' + Number(parts[2]) + '日';
    return withWeekday ? base + ' ' + weekday(key) : base;
  }

  function esc(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function debounce(fn, wait) {
    let timer = null;
    return function () {
      const args = arguments, ctx = this;
      clearTimeout(timer);
      timer = setTimeout(function () { fn.apply(ctx, args); }, wait || 300);
    };
  }

  function byId(id) { return document.getElementById(id); }
  function qs(selector, root) { return (root || document).querySelector(selector); }
  function qsa(selector, root) { return Array.prototype.slice.call((root || document).querySelectorAll(selector)); }

  function sortByTime(arr) {
    return arr.slice().sort(function (a, b) { return String(b.createdAt || '').localeCompare(String(a.createdAt || '')); });
  }

  function safeNumber(value, fallback) {
    const n = Number(value);
    return Number.isFinite(n) ? n : (fallback || 0);
  }

  function streak(dates) {
    if (!dates || !dates.length) return 0;
    const set = new Set(dates);
    let cursor = today();
    if (!set.has(cursor)) cursor = shiftDate(cursor, -1);
    let count = 0;
    while (set.has(cursor)) { count += 1; cursor = shiftDate(cursor, -1); }
    return count;
  }

  function parseCount(value) {
    if (value == null) return 0;
    const s = String(value).replace(/,/g, '').trim();
    const m = s.match(/^(-?\d+(?:\.\d+)?)\s*([万亿wWkK千]?)/);
    if (!m) return 0;
    let n = parseFloat(m[1]);
    if (!Number.isFinite(n)) return 0;
    const unit = m[2].toLowerCase();
    if (unit === '万' || unit === 'w') n *= 10000;
    else if (unit === '亿') n *= 100000000;
    else if (unit === '千' || unit === 'k') n *= 1000;
    return Math.round(n);
  }

  WB.utils = { uid, pad, dateKey, today, shiftDate, weekday, fmtDate, esc, debounce, byId, qs, qsa, sortByTime, safeNumber, streak, parseCount };
})(typeof window !== 'undefined' ? window : globalThis);
