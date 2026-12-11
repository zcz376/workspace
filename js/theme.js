(function (global) {
  'use strict';
  const WB = global.WB || (global.WB = {});
  const KEY = 'workbench.ui.v1';
  const DEFAULT = { theme: 'light', style: 'clean' };

  const STYLES = [
    { id: 'clean', name: '现代轻量', desc: '青蓝强调 · 柔和卡片 · 轻阴影',
      colors: ['#0e8fa8', '#ffffff', '#e6f2f6'] },
    { id: 'brutal', name: '新粗野主义', desc: '粗黑描边 · 撞色 · 纸感网格',
      colors: ['#d92b1f', '#1e6b46', '#f7f0dd'] },
    { id: 'glass', name: '玻璃极光', desc: '磨砂玻璃 · 渐变光晕',
      colors: ['#6b5cf0', '#cfe3ff', '#e6d6ff'] },
    { id: 'neon', name: '暗夜霓虹', desc: '深色底 · 荧光青绿 · 网格',
      colors: ['#4ee6a8', '#0d1418', '#2a4048'] },
    { id: 'paper', name: '暖纸手账', desc: '米色纸感 · 衬线标题 · 虚线',
      colors: ['#b4552f', '#f6efe2', '#e3d2b7'] }
  ];

  const themeIds = ['light', 'dark'];
  const styleIds = STYLES.map(function (s) { return s.id; });

  function sanitize(raw) {
    const out = { theme: DEFAULT.theme, style: DEFAULT.style };
    if (!raw || typeof raw !== 'object') return out;
    if (themeIds.indexOf(raw.theme) >= 0) out.theme = raw.theme;
    if (styleIds.indexOf(raw.style) >= 0) out.style = raw.style;
    return out;
  }

  function read() {
    try {
      const raw = global.localStorage ? global.localStorage.getItem(KEY) : null;
      return sanitize(raw ? JSON.parse(raw) : null);
    } catch (e) {
      return { theme: DEFAULT.theme, style: DEFAULT.style };
    }
  }

  function save(prefs) {
    try {
      if (global.localStorage) global.localStorage.setItem(KEY, JSON.stringify(prefs));
    } catch (e) { /* 隐私模式下写入失败不影响使用 */ }
  }

  function root() {
    return global.document ? global.document.documentElement : null;
  }

  function apply(prefs) {
    const p = sanitize(prefs);
    const el = root();
    if (el) {
      el.setAttribute('data-theme', p.theme);
      el.setAttribute('data-style', p.style);
      el.style.colorScheme = p.theme === 'dark' ? 'dark' : 'light';
    }
    const btn = global.document ? global.document.getElementById('btn-theme') : null;
    if (btn) {
      btn.setAttribute('aria-pressed', p.theme === 'dark' ? 'true' : 'false');
      btn.setAttribute('title', p.theme === 'dark' ? '切换到浅色模式' : '切换到深色模式');
    }
    return p;
  }

  let prefs = { theme: DEFAULT.theme, style: DEFAULT.style };

  function commit(next) {
    prefs = sanitize(next);
    save(prefs);
    apply(prefs);
    syncPanel();
    return prefs;
  }

  function getPrefs() {
    return { theme: prefs.theme, style: prefs.style };
  }

  function setTheme(theme) {
    return commit({ theme: theme, style: prefs.style });
  }

  function setStyle(style) {
    return commit({ theme: prefs.theme, style: style });
  }

  function toggleTheme() {
    return commit({ theme: prefs.theme === 'dark' ? 'light' : 'dark', style: prefs.style });
  }

  function panelHtml() {
    const swatches = STYLES.map(function (s) {
      return '<button type="button" class="style-item' + (prefs.style === s.id ? ' on' : '') + '" data-style-id="' + s.id + '" ' +
        'aria-pressed="' + (prefs.style === s.id ? 'true' : 'false') + '">' +
        '<span class="style-prev" aria-hidden="true">' +
        s.colors.map(function (c) { return '<i style="background:' + c + '"></i>'; }).join('') +
        '</span>' +
        '<span class="style-info"><b>' + s.name + '</b><small>' + s.desc + '</small></span>' +
        '<span class="style-tick" aria-hidden="true">✓</span>' +
        '</button>';
    }).join('');

    return '<div class="style-pop-head"><b>界面风格</b><small>偏好只存本机</small></div>' +
      '<div class="style-appearance"><span>亮度</span>' +
        '<span class="seg">' +
          '<button type="button" class="seg-btn' + (prefs.theme === 'light' ? ' on' : '') + '" data-appearance="light">浅色</button>' +
          '<button type="button" class="seg-btn' + (prefs.theme === 'dark' ? ' on' : '') + '" data-appearance="dark">深色</button>' +
        '</span>' +
      '</div>' +
      '<div class="style-list">' + swatches + '</div>' +
      '<div class="style-foot">切换只影响外观，不改变任何数据与操作。</div>';
  }

  function syncPanel() {
    const pop = global.document ? global.document.getElementById('style-pop') : null;
    if (!pop) return;
    if (pop.hasAttribute('hidden')) return;
    pop.innerHTML = panelHtml();
    bindPanel();
  }

  function bindPanel() {
    const doc = global.document;
    if (!doc) return;
    const pop = doc.getElementById('style-pop');
    if (!pop) return;
    pop.querySelectorAll('[data-style-id]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        setStyle(btn.getAttribute('data-style-id'));
      });
    });
    pop.querySelectorAll('[data-appearance]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        setTheme(btn.getAttribute('data-appearance'));
      });
    });
  }

  function closePanel() {
    const doc = global.document;
    if (!doc) return;
    const pop = doc.getElementById('style-pop');
    const btn = doc.getElementById('btn-style');
    if (pop) pop.setAttribute('hidden', '');
    if (btn) btn.setAttribute('aria-expanded', 'false');
  }

  function togglePanel() {
    const doc = global.document;
    if (!doc) return;
    const pop = doc.getElementById('style-pop');
    const btn = doc.getElementById('btn-style');
    if (!pop || !btn) return;
    const willOpen = pop.hasAttribute('hidden');
    if (willOpen) {
      pop.innerHTML = panelHtml();
      bindPanel();
      pop.removeAttribute('hidden');
      btn.setAttribute('aria-expanded', 'true');
    } else {
      closePanel();
    }
  }

  function init() {
    const doc = global.document;
    if (!doc) return prefs;
    prefs = read();
    apply(prefs);

    const themeBtn = doc.getElementById('btn-theme');
    if (themeBtn) {
      themeBtn.addEventListener('click', function () { toggleTheme(); });
    }

    const styleBtn = doc.getElementById('btn-style');
    if (styleBtn) {
      styleBtn.addEventListener('click', function (e) {
        e.stopPropagation();
        const more = doc.getElementById('more-menu');
        if (more) more.setAttribute('hidden', '');
        togglePanel();
      });
    }

    const pop = doc.getElementById('style-pop');
    if (pop) {
      pop.addEventListener('click', function (e) { e.stopPropagation(); });
    }

    doc.addEventListener('click', function (e) {
      const p = doc.getElementById('style-pop');
      if (!p || p.hasAttribute('hidden')) return;
      if (p.contains(e.target)) return;
      closePanel();
    });
    doc.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') closePanel();
    });

    return prefs;
  }

  WB.theme = {
    KEY: KEY,
    DEFAULT: DEFAULT,
    STYLES: STYLES,
    read: read,
    apply: apply,
    init: init,
    getPrefs: getPrefs,
    setTheme: setTheme,
    setStyle: setStyle,
    toggleTheme: toggleTheme,
    closePanel: closePanel
  };
})(typeof window !== 'undefined' ? window : globalThis);
