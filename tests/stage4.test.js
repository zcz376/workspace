'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { makeApp, click, submit } = require('./harness');

test('阶段4-01 导出备份：生成完整 JSON 数据（PRD 验收13）', function () {
  const app = makeApp();
  app.WB.store.update(function (d) {
    d.memos.push({ id: 'm1', text: '备份备忘' });
    d.tasks.push({ id: 't1', title: '备份任务', date: app.WB.utils.today() });
  });
  let captured = null;
  app.document.createElement = (function (orig) {
    return function (tag) {
      const el = orig.call(this, tag);
      if (tag === 'a') {
        Object.defineProperty(el, 'click', { value: function () { captured = { name: el.download, href: el.href }; } });
      }
      return el;
    };
  })(app.document.createElement.bind(app.document));
  app.WB.backup.doExport();
  assert.ok(captured, '应触发下载');
  assert.match(captured.name, /^workbench-\d{4}-\d{2}-\d{2}\.json$/);
  const data = JSON.parse(app.WB.store.exportBackup());
  assert.equal(data.version, 1);
  assert.equal(data.memos[0].text, '备份备忘');
  assert.equal(data.tasks[0].title, '备份任务');
  assert.ok(data.fitness && data.diet && data.fun);
  app.dom.window.close();
});

test('阶段4-02 导入恢复：还原备份时的数据（PRD 验收14）', function () {
  const app = makeApp();
  app.WB.store.update(function (d) {
    d.tasks.push({ id: 't1', title: '原始任务', date: app.WB.utils.today() });
  });
  const backupText = app.WB.store.exportBackup();
  app.WB.store.update(function (d) {
    d.tasks = [];
    d.memos.push({ id: 'm2', text: '误删后新增' });
  });
  assert.equal(app.WB.store.getState().tasks.length, 0);

  const result = app.WB.store.importBackup(backupText);
  assert.equal(result.ok, true);
  assert.ok(result.previous, '应返回导入前数据用于自动备份');
  assert.equal(app.WB.store.getState().tasks[0].title, '原始任务');
  assert.equal(app.WB.store.getState().memos.length, 0);
  app.dom.window.close();
});

test('阶段4-03 导入流程：格式错误的文件在确认前被拦截（PRD 验收14、15）', function () {
  const app = makeApp();
  app.WB.store.update(function (d) { d.tasks.push({ id: 't1', title: '当前数据' }); });
  const before = app.WB.store.exportBackup();
  let confirmCalled = false;
  app.WB.ui.confirmBox = function () { confirmCalled = true; };
  const input = app.document.querySelector('#import-file');
  Object.defineProperty(input, 'files', { configurable: true, value: [{}], writable: true });
  const origReadAsText = app.window.FileReader.prototype.readAsText;
  app.window.FileReader.prototype.readAsText = function () {
    Object.defineProperty(this, 'result', { value: 'bad content' });
    if (this.onload) this.onload();
  };
  input.onchange = null;
  app.WB.backup.doImport();
  input.onchange();
  assert.equal(confirmCalled, false, '格式错误不应进入确认流程');
  assert.equal(app.WB.store.exportBackup(), before, '数据不应被改动');
  app.window.FileReader.prototype.readAsText = origReadAsText;
  app.dom.window.close();
});

test('阶段4-04 格式校验：非法文件不破坏现有数据（PRD 验收15）', function () {
  const app = makeApp();
  app.WB.store.update(function (d) { d.tasks.push({ id: 't1', title: '保留的数据' }); });
  const before = app.WB.store.exportBackup();
  const r1 = app.WB.store.importBackup('not json');
  assert.equal(r1.ok, false);
  assert.match(r1.error, /JSON/);
  const r2 = app.WB.store.importBackup(JSON.stringify({ version: 99, tasks: [] }));
  assert.equal(r2.ok, false);
  assert.match(r2.error, /版本/);
  const r3 = app.WB.store.importBackup(JSON.stringify({ version: 1, memos: [] }));
  assert.equal(r3.ok, false);
  assert.equal(app.WB.store.exportBackup(), before, '失败导入不应改动现有数据');
  app.dom.window.close();
});

test('阶段4-05 持久化全链路：刷新/关闭/重开数据不丢（PRD 验收12）', function () {
  const app1 = makeApp();
  app1.WB.store.update(function (d) {
    d.tasks.push({ id: 't1', title: '跨会话任务', date: app1.WB.utils.today() });
    d.memos.push({ id: 'm1', text: '跨会话备忘' });
    d.media.push({ id: 'm2', title: '跨会话选题', status: 'idea' });
  });
  const raw = app1.window.localStorage.getItem('workbench.data.v1');
  app1.dom.window.close();

  const app2 = makeApp({ seed: raw });
  const d = app2.WB.store.getState();
  assert.equal(d.tasks[0].title, '跨会话任务');
  assert.equal(d.memos[0].text, '跨会话备忘');
  assert.equal(d.media[0].title, '跨会话选题');
  app2.dom.window.close();
});

test('阶段4-06 导入恢复后首页摘要刷新（PRD 验收14）', function () {
  const app = makeApp();
  app.WB.store.update(function (d) {
    d.media.push({ id: 'm1', title: '摘要选题', status: 'scheduled' });
  });
  const backupText = app.WB.store.exportBackup();
  app.WB.store.update(function (d) { d.media = []; });
  const result = app.WB.store.importBackup(backupText);
  assert.equal(result.ok, true);
  assert.equal(app.WB.router.getCurrent(), '/home');
  assert.ok(app.document.querySelector('#view').textContent.includes('摘要选题'));
  app.dom.window.close();
});
