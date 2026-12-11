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
  }

  function bindTopbar() {
    const dateEl = U.byId('top-date');
    if (dateEl) dateEl.textContent = U.fmtDate(U.today(), true);

    const quick = U.byId('btn-quick-add');
    if (quick) quick.addEventListener('click', function () {
      const items = [
        ['plan', '今日计划 · 新任务'],
        ['media', '自媒体 · 新选题'],
        ['dev', '开发工作 · 新任务'],
        ['fitness', '健身计划 · 新训练'],
        ['diet', '饮食计划 · 新记录'],
        ['fun', '游戏娱乐 · 新条目']
      ];
      UI.openModal({
        title: '快速添加',
        body: '<div class="quick-menu">' + items.map(function (it) {
          return '<button type="button" class="btn" data-quick="' + it[0] + '">' + U.esc(it[1]) + '</button>';
        }).join('') + '</div>',
        fields: [],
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
