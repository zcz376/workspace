(function (global) {
  'use strict';
  const WB = global.WB || (global.WB = {});
  const U = WB.utils;
  const S = WB.store;
  const UI = WB.ui;
  const R = WB.router;

  function setSaveStatus(saving) {
    const el = U.byId('save-status');
    if (!el) return;
    el.textContent = saving ? '保存中…' : '已保存';
    if (saving) el.classList.add('saving'); else el.classList.remove('saving');
    if (!saving) updateFoot();
  }

  function two(n) { return n < 10 ? '0' + n : String(n); }

  function updateFoot() {
    const sizeEl = U.byId('foot-size');
    const timeEl = U.byId('foot-time');
    if (!timeEl) return;
    const now = new Date();
    timeEl.textContent = two(now.getHours()) + ':' + two(now.getMinutes());
    if (!sizeEl) return;
    let raw = null;
    try { raw = global.localStorage ? global.localStorage.getItem('workbench.data.v1') : null; } catch (e) { raw = null; }
    const bytes = raw ? (raw.length * 2) : 0;
    sizeEl.textContent = bytes < 1024 ? bytes + ' B' : (Math.round(bytes / 1024 * 10) / 10) + ' KB';
  }

  function bindMoreMenu() {
    const btn = U.byId('btn-more');
    const menu = U.byId('more-menu');
    if (!btn || !menu) return;
    btn.addEventListener('click', function (e) {
      e.stopPropagation();
      const next = menu.hasAttribute('hidden');
      if (next) menu.removeAttribute('hidden'); else menu.setAttribute('hidden', '');
      btn.setAttribute('aria-expanded', next ? 'true' : 'false');
    });
    document.addEventListener('click', function () {
      if (!menu.hasAttribute('hidden')) {
        menu.setAttribute('hidden', '');
        btn.setAttribute('aria-expanded', 'false');
      }
    });
    menu.addEventListener('click', function (e) { e.stopPropagation(); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !menu.hasAttribute('hidden')) {
        menu.setAttribute('hidden', '');
        btn.setAttribute('aria-expanded', 'false');
      }
    });
  }

  function bindTopbar() {
    const dateEl = U.byId('top-date');
    if (dateEl) dateEl.textContent = U.fmtDate(U.today(), true);

    const quick = U.byId('btn-quick-add');
    if (quick) quick.addEventListener('click', function () {
      const icons = {
        plan: '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M8.5 12.2l2.3 2.2 4.7-5"/>',
        media: '<circle cx="12" cy="12" r="8.5"/><path d="M10.6 9.3l4.6 2.7-4.6 2.7z"/>',
        dev: '<path d="M9 8l-4 4 4 4"/><path d="M15 8l4 4-4 4"/>',
        fitness: '<path d="M4 9v6M7 6.5v11M17 6.5v11M20 9v6M7 12h10"/>',
        diet: '<path d="M3.5 11h17a8.5 8.5 0 0 1-17 0z"/><path d="M9 7.6L12 4l3 3.6"/>',
        fun: '<rect x="3" y="8" width="18" height="9" rx="4.5"/><path d="M8 11v3M6.5 12.5h3M16 12.2h.01M18 13.6h.01"/>'
      };
      const items = [
        ['plan', '今日计划', '新任务'],
        ['media', '自媒体', '新选题'],
        ['dev', '开发工作', '新任务'],
        ['fitness', '健身计划', '新训练'],
        ['diet', '饮食计划', '新记录'],
        ['fun', '游戏娱乐', '新条目']
      ];
      UI.openModal({
        title: '快速添加',
        body: '<div class="quick-menu">' + items.map(function (it) {
          return '<button type="button" data-quick="' + it[0] + '">' +
            '<span class="quick-icon"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" ' +
            'stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + icons[it[0]] + '</svg></span>' +
            '<span class="quick-text"><b>' + U.esc(it[1]) + '</b><small>' + U.esc(it[2]) + '</small></span>' +
            '</button>';
        }).join('') + '</div>',
        fields: [],
        hideSubmit: true,
        cancelText: '关闭',
        onOpen: function (root, close) {
          U.qsa('[data-quick]', root).forEach(function (btn) {
            btn.addEventListener('click', function () {
              const page = btn.getAttribute('data-quick');
              close();
              R.navigate('/' + page);
              const mod = WB.pages[page];
              if (mod && typeof mod.quickAdd === 'function') mod.quickAdd();
            });
          });
        }
      });
    });

    const exportBtn = U.byId('btn-export');
    if (exportBtn) exportBtn.addEventListener('click', function () { WB.backup.doExport(); });
    const importBtn = U.byId('btn-import');
    if (importBtn) importBtn.addEventListener('click', function () { WB.backup.doImport(); });

    bindMoreMenu();
    if (WB.theme && typeof WB.theme.init === 'function') WB.theme.init();
    updateFoot();
  }

  function bootstrap() {
    S.load();
    S.subscribe(function (data, reason) {
      setSaveStatus(true);
      setTimeout(function () { setSaveStatus(false); }, 500);
      if (reason === 'nav' || reason === 'silent') return;
      R.render();
    });
    bindTopbar();
    R.init();
    if (WB.backup && typeof WB.backup.init === 'function') WB.backup.init();
    setSaveStatus(false);
  }

  WB.app = { bootstrap, setSaveStatus };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bootstrap);
  else bootstrap();
})(typeof window !== 'undefined' ? window : globalThis);
