(function (global) {
  'use strict';
  const WB = global.WB || (global.WB = {});
  const U = WB.utils, S = WB.store, UI = WB.ui;

  function triggerDownload(filename, text) {
    const blob = new Blob([text], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  function doExport() {
    const text = S.exportBackup();
    triggerDownload(S.backupFilename(), text);
    UI.toast('备份已导出');
    return text;
  }

  function doImport() {
    const input = U.byId('import-file');
    if (!input) return;
    input.value = '';
    input.onchange = function () {
      const file = input.files && input.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = function () {
        const text = String(reader.result || '');
        const parsed = (function () {
          try { return JSON.parse(text); } catch (e) { return null; }
        })();
        const check = S.validateBackup(parsed);
        if (!check.ok) {
          UI.toast('导入失败：' + check.error);
          return;
        }
        let currentBackup = null;
        UI.confirmBox('导入将覆盖当前全部数据。系统会自动先备份当前数据，确认继续？', function () {
          currentBackup = S.exportBackup();
          const result = S.importBackup(text);
          if (!result.ok) {
            UI.toast('导入失败：' + result.error);
            return;
          }
          if (currentBackup) {
            triggerDownload('workbench-before-import-' + U.today() + '.json', currentBackup);
          }
          UI.toast('数据已恢复');
        });
      };
      reader.readAsText(file);
    };
    input.click();
  }

  WB.backup = { init: function () {}, doExport, doImport, triggerDownload };
})(typeof window !== 'undefined' ? window : globalThis);
