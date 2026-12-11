'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { makeApp, click } = require('./harness');

test('阶段0-01 应用能启动并渲染首页，七个导航入口存在', function () {
  const app = makeApp();
  const doc = app.document;
  assert.equal(doc.querySelectorAll('#nav a').length, 7);
  assert.equal(app.WB.router.getCurrent(), '/home');
  assert.ok(doc.querySelector('#view').textContent.includes('首页总览'));
  assert.ok(doc.querySelector('#nav a[data-route="/home"]').classList.contains('active'));
  app.dom.window.close();
});

test('阶段0-02 默认数据结构完整且写入 localStorage', function () {
  const app = makeApp();
  const data = app.WB.store.load();
  assert.equal(data.version, 1);
  assert.equal(data.memos.length, 0);
  assert.equal(data.tasks.length, 0);
  assert.equal(data.media.length, 0);
  assert.equal(data.devTasks.length, 0);
  assert.equal(data.devNotes.length, 0);
  assert.equal(data.fitness.weeklyPlan.mon, '');
  assert.equal(data.fitness.records.length, 0);
  assert.equal(data.fitness.checkins.length, 0);
  assert.equal(data.diet.plan.breakfast, '');
  assert.equal(data.diet.records.length, 0);
  assert.equal(data.fun.wishlist.length, 0);
  assert.equal(data.fun.played.length, 0);
  const raw = app.window.localStorage.getItem('workbench.data.v1');
  assert.ok(raw && JSON.parse(raw).version === 1);
  app.dom.window.close();
});

test('阶段0-03 数据更新后立即持久化', function () {
  const app = makeApp();
  app.WB.store.update(function (d) { d.memos.push({ id: 'm1', text: '测试备忘', createdAt: new Date().toISOString() }); });
  const raw = JSON.parse(app.window.localStorage.getItem('workbench.data.v1'));
  assert.equal(raw.memos[0].text, '测试备忘');
  app.dom.window.close();
});

test('阶段0-04 重新打开后数据从 localStorage 恢复（持久化）', function () {
  const app1 = makeApp();
  app1.WB.store.update(function (d) { d.tasks.push({ id: 't1', title: '持久任务', date: '2026-12-11' }); });
  const raw = app1.window.localStorage.getItem('workbench.data.v1');
  app1.dom.window.close();

  const app2 = makeApp({ seed: raw });
  assert.equal(app2.WB.store.getState().tasks[0].title, '持久任务');
  app2.dom.window.close();
});

test('阶段0-05 导航切换页面且不整体刷新', function () {
  const app = makeApp();
  const doc = app.document;
  click(doc.querySelector('#nav a[data-route="/plan"]'));
  assert.equal(app.WB.router.getCurrent(), '/plan');
  assert.ok(doc.querySelector('#nav a[data-route="/plan"]').classList.contains('active'));
  assert.ok(doc.querySelector('#view #plan-add'), '今日计划页应渲染新增按钮');
  app.dom.window.close();
});

test('阶段0-06 通用弹窗打开、必填校验、取消关闭', function () {
  const app = makeApp();
  const doc = app.document;
  let saved = null;
  app.WB.ui.openModal({
    title: '测试表单',
    fields: [
      { name: 'title', label: '标题', required: true },
      { name: 'note', label: '备注' }
    ],
    onSubmit: function (values) { saved = values; }
  });
  assert.ok(doc.querySelector('.modal-backdrop'));
  const form = doc.querySelector('#modal-form');
  form.dispatchEvent(new app.window.Event('submit', { bubbles: true, cancelable: true }));
  assert.equal(saved, null);
  assert.equal(doc.querySelector('[data-error-for="title"]').textContent, '此项为必填');
  form.elements.title.value = '填写后';
  form.dispatchEvent(new app.window.Event('submit', { bubbles: true, cancelable: true }));
  assert.equal(saved.title, '填写后');
  assert.equal(doc.querySelector('.modal-backdrop'), null);
  app.dom.window.close();
});

test('阶段0-07 工具函数：日期、转义、连续天数', function () {
  const app = makeApp();
  const U = app.WB.utils;
  assert.equal(U.shiftDate('2026-12-11', 1), '2026-12-12');
  assert.equal(U.shiftDate('2026-12-01', -1), '2026-11-30');
  assert.equal(U.esc('<b>&"\'') , '&lt;b&gt;&amp;&quot;&#39;');
  const t = U.today();
  assert.equal(U.streak([t, U.shiftDate(t, -1), U.shiftDate(t, -2)]), 3);
  assert.equal(U.streak([U.shiftDate(t, -2)]), 0);
  app.dom.window.close();
});

test('阶段0-08 store 订阅在数据变更时收到通知', function () {
  const app = makeApp();
  let hits = 0;
  const off = app.WB.store.subscribe(function () { hits += 1; });
  app.WB.store.update(function () {});
  assert.equal(hits, 1);
  off();
  app.WB.store.update(function () {});
  assert.equal(hits, 1);
  app.dom.window.close();
});
