'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { makeApp, click, submit, fillForm } = require('./harness');

function goto(app, route) { click(app.document.querySelector('#nav a[data-route="' + route + '"]')); }

test('阶段5-验收1 打开即用：七个导航入口存在', function () {
  const app = makeApp();
  assert.equal(app.document.querySelectorAll('#nav a').length, 7);
  assert.ok(app.document.querySelector('#btn-quick-add'));
  assert.ok(app.document.querySelector('#btn-export'));
  assert.ok(app.document.querySelector('#btn-import'));
  app.dom.window.close();
});

test('阶段5-验收2 导航切换不整体刷新且高亮正确', function () {
  const app = makeApp();
  goto(app, '/media');
  assert.equal(app.WB.router.getCurrent(), '/media');
  assert.ok(app.document.querySelector('#nav a[data-route="/media"]').classList.contains('active'));
  assert.equal(app.document.querySelectorAll('#nav a.active').length, 1);
  app.dom.window.close();
});

test('阶段5-验收3 快速添加选择模块可新增记录', function () {
  const app = makeApp();
  click(app.document.querySelector('#btn-quick-add'));
  click(app.document.querySelector('[data-quick="fun"]'));
  fillForm(app.document, { title: '新游戏', type: 'game' });
  submit(app.document.querySelector('#modal-form'));
  assert.equal(app.WB.store.getState().fun.wishlist.length, 1);
  app.dom.window.close();
});

test('阶段5-验收4 备忘回车新增、删除、刷新后保持', function () {
  const app = makeApp();
  const input = app.document.querySelector('#memo-input');
  input.value = '验收备忘';
  input.dispatchEvent(new app.window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
  const id = app.WB.store.getState().memos[0].id;
  const raw = app.window.localStorage.getItem('workbench.data.v1');
  assert.ok(JSON.parse(raw).memos[0].text === '验收备忘');
  const app2 = makeApp({ seed: raw });
  click(app2.document.querySelector('[data-memo-del="' + id + '"]'));
  submit(app2.document.querySelector('#modal-form'));
  assert.equal(app2.WB.store.getState().memos.length, 0);
  app.dom.window.close(); app2.dom.window.close();
});

test('阶段5-验收5 任务勾选后首页与计划页状态一致', function () {
  const app = makeApp();
  const t = app.WB.utils.today();
  app.WB.store.update(function (d) { d.tasks.push({ id: 'x', title: '一致任务', date: t, done: false }); });
  goto(app, '/plan');
  const cb = app.document.querySelector('[data-toggle-task="x"]');
  cb.checked = true;
  cb.dispatchEvent(new app.window.Event('change', { bubbles: true }));
  goto(app, '/home');
  assert.equal(app.document.querySelector('[data-home-toggle="x"]').checked, true);
  assert.ok(app.document.querySelector('#view').textContent.includes('一致任务'));
  app.dom.window.close();
});

test('阶段5-验收6 重复任务生成且不重复', function () {
  const app = makeApp();
  const U = app.WB.utils;
  app.WB.store.update(function (d) {
    d.tasks.push({ id: 'src', title: '每日重复', date: U.shiftDate(U.today(), -1), repeat: 'daily', priority: 'low', category: 'work' });
  });
  goto(app, '/plan');
  const n1 = app.WB.store.getState().tasks.length;
  app.WB.pages.plan.generateRepeats();
  assert.equal(app.WB.store.getState().tasks.length, n1);
  assert.ok(app.WB.store.getState().tasks.some(function (t) { return t.sourceId === 'src' && t.date === U.today(); }));
  app.dom.window.close();
});

test('阶段5-验收7 自媒体三标签与搜索', function () {
  const app = makeApp();
  app.WB.store.update(function (d) {
    d.media.push({ id: 'a', title: '美食', status: 'idea' });
    d.media.push({ id: 'b', title: '科技', status: 'scheduled' });
  });
  goto(app, '/media');
  assert.equal(app.document.querySelectorAll('[data-tab]').length, 3);
  click(app.document.querySelector('[data-tab="scheduled"]'));
  assert.ok(app.document.querySelector('#view').textContent.includes('科技'));
  assert.ok(!app.document.querySelector('#view').textContent.includes('美食'));
  app.dom.window.close();
});

test('阶段5-验收8 开发看板三列与笔记', function () {
  const app = makeApp();
  app.WB.store.update(function (d) { d.devTasks.push({ id: 'd1', title: '任务', status: 'todo' }); });
  goto(app, '/dev');
  assert.equal(app.document.querySelectorAll('[data-drop-status]').length, 3);
  app.WB.pages.dev.setStatus('d1', 'done');
  assert.ok(app.document.querySelector('[data-drop-status="done"]').textContent.includes('任务'));
  click(app.document.querySelector('[data-dev-tab="notes"]'));
  assert.ok(app.document.querySelector('#note-search'));
  app.dom.window.close();
});

test('阶段5-验收9 健身安排、记录、打卡连续天数', function () {
  const app = makeApp();
  const U = app.WB.utils;
  app.WB.store.update(function (d) {
    d.fitness.weeklyPlan.mon = '胸';
    d.fitness.records.push({ id: 'r1', date: U.today(), exercise: '卧推' });
    d.fitness.checkins = [U.today(), U.shiftDate(U.today(), -1)];
  });
  goto(app, '/fitness');
  click(app.document.querySelector('[data-fit-tab="week"]'));
  assert.equal(app.document.querySelector('[data-week="mon"]').value, '胸');
  click(app.document.querySelector('[data-fit-tab="records"]'));
  assert.ok(app.document.querySelector('#view').textContent.includes('卧推'));
  click(app.document.querySelector('[data-fit-tab="checkin"]'));
  assert.ok(app.document.querySelector('#view').textContent.includes('连续打卡 2 天'));
  app.dom.window.close();
});

test('阶段5-验收10 饮食安排与按日期回看', function () {
  const app = makeApp();
  const U = app.WB.utils;
  app.WB.store.update(function (d) {
    d.diet.plan.breakfast = '牛奶';
    d.diet.records.push({ id: 'r1', date: U.today(), meal: 'lunch', content: '汉堡' });
  });
  goto(app, '/diet');
  assert.equal(app.document.querySelector('[data-meal="breakfast"]').value, '牛奶');
  click(app.document.querySelector('[data-diet-tab="records"]'));
  assert.ok(app.document.querySelector('#view').textContent.includes('汉堡'));
  click(app.document.querySelector('[data-diet-prev]'));
  assert.ok(!app.document.querySelector('#view').textContent.includes('汉堡'));
  app.dom.window.close();
});

test('阶段5-验收11 娱乐想玩→已玩评分与归类', function () {
  const app = makeApp();
  app.WB.store.update(function (d) {
    d.fun.wishlist.push({ id: 'w1', title: '游戏A', type: 'game', priority: 'low' });
  });
  goto(app, '/fun');
  click(app.document.querySelector('[data-fun-tab="wishlist"]'));
  click(app.document.querySelector('[data-fun-finish="w1"]'));
  const form = app.document.querySelector('#modal-form');
  fillForm(app.document, { rating: '5', hours: '10', note: '好玩' });
  submit(form);
  const d = app.WB.store.getState();
  assert.equal(d.fun.played.length, 1);
  assert.equal(d.fun.played[0].rating, 5);
  assert.equal(d.fun.wishlist.length, 0);
  app.dom.window.close();
});

test('阶段5-验收12 持久化：刷新、关闭、重开数据不丢', function () {
  const app = makeApp();
  app.WB.store.update(function (d) {
    d.tasks.push({ id: 'p', title: '持久化', date: app.WB.utils.today() });
    d.devTasks.push({ id: 'dv', title: '持久开发' });
    d.fun.wishlist.push({ id: 'f', title: '持久娱乐', type: 'game' });
  });
  const raw = app.window.localStorage.getItem('workbench.data.v1');
  const app2 = makeApp({ seed: raw });
  const d = app2.WB.store.getState();
  assert.equal(d.tasks[0].title, '持久化');
  assert.equal(d.devTasks[0].title, '持久开发');
  assert.equal(d.fun.wishlist[0].title, '持久娱乐');
  app.dom.window.close(); app2.dom.window.close();
});

test('阶段5-验收13 导出备份文件名带日期且内容完整', function () {
  const app = makeApp();
  const text = app.WB.store.exportBackup();
  const data = JSON.parse(text);
  assert.equal(data.version, 1);
  assert.match(app.WB.store.backupFilename(), /^workbench-\d{4}-\d{2}-\d{2}\.json$/);
  ['memos', 'tasks', 'media', 'devTasks', 'devNotes', 'fitness', 'diet', 'fun'].forEach(function (k) {
    assert.ok(data[k] !== undefined, '缺少字段 ' + k);
  });
  app.dom.window.close();
});

test('阶段5-验收14 导入前确认且自动备份现有数据', function () {
  const app = makeApp();
  app.WB.store.update(function (d) { d.tasks.push({ id: 't1', title: '原数据' }); });
  const backup = app.WB.store.exportBackup();
  app.WB.store.update(function (d) { d.tasks = []; });
  const result = app.WB.store.importBackup(backup);
  assert.equal(result.ok, true);
  assert.ok(result.previous && JSON.parse(result.previous).tasks.length === 0, 'previous 应是导入前一刻的数据');
  assert.equal(app.WB.store.getState().tasks[0].title, '原数据');
  app.dom.window.close();
});

test('阶段5-验收15 异常文件导入不破坏现有数据', function () {
  const app = makeApp();
  app.WB.store.update(function (d) { d.tasks.push({ id: 't1', title: '完好数据' }); });
  const before = app.WB.store.exportBackup();
  const bad = app.WB.store.importBackup('plain text');
  assert.equal(bad.ok, false);
  assert.equal(app.WB.store.exportBackup(), before);
  app.dom.window.close();
});

test('阶段5-验收16 删除需二次确认，取消不删除', function () {
  const app = makeApp();
  app.WB.store.update(function (d) { d.tasks.push({ id: 't1', title: '别删我', date: app.WB.utils.today() }); });
  goto(app, '/plan');
  click(app.document.querySelector('[data-delete-task="t1"]'));
  assert.ok(app.document.querySelector('.modal-backdrop'));
  click(app.document.querySelector('[data-modal-cancel]'));
  assert.equal(app.WB.store.getState().tasks.length, 1);
  app.dom.window.close();
});

test('阶段5-验收17 空状态提示存在', function () {
  const app = makeApp();
  assert.ok(app.document.querySelector('#view').textContent.includes('还没有任务') ||
    app.document.querySelector('#view').textContent.includes('今天还没有任务'));
  goto(app, '/media');
  assert.ok(app.document.querySelector('#view').textContent.includes('这里还没有内容'));
  goto(app, '/diet');
  assert.ok(app.document.querySelector('[data-meal="breakfast"]'));
  app.dom.window.close();
});

test('阶段5-全局 内容转义：特殊字符不破坏页面', function () {
  const app = makeApp();
  app.WB.store.update(function (d) { d.memos.push({ id: 'm', text: '<script>alert(1)</script>' }); });
  goto(app, '/home');
  assert.equal(app.document.querySelectorAll('#view script').length, 0);
  assert.ok(app.document.querySelector('#view').textContent.includes('<script>'));
  app.dom.window.close();
});

test('阶段5-全局 表单校验：超范围进度被拒绝', function () {
  const app = makeApp();
  goto(app, '/dev');
  click(app.document.querySelector('#dev-add'));
  const form = app.document.querySelector('#modal-form');
  form.elements.title.value = '任务';
  form.elements.progress.value = '999';
  form.dispatchEvent(new app.window.Event('submit', { bubbles: true, cancelable: true }));
  assert.equal(app.WB.store.getState().devTasks.length, 0);
  assert.ok(app.document.querySelector('[data-error-for="progress"]').textContent.length > 0);
  app.dom.window.close();
});
