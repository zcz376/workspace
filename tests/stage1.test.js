'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { makeApp, click, setValue, submit, fillForm } = require('./harness');

function goto(app, route) {
  click(app.document.querySelector('#nav a[data-route="' + route + '"]'));
}

test('阶段1-01 今日计划：新增任务（PRD 验收5）', function () {
  const app = makeApp();
  goto(app, '/plan');
  click(app.document.querySelector('#plan-add'));
  fillForm(app.document, { title: '写周报', priority: 'high', category: 'work' });
  submit(app.document.querySelector('#modal-form'));
  const tasks = app.WB.store.getState().tasks;
  assert.equal(tasks.length, 1);
  assert.equal(tasks[0].title, '写周报');
  assert.equal(tasks[0].priority, 'high');
  assert.ok(app.document.querySelector('#view').textContent.includes('写周报'));
  app.dom.window.close();
});

test('阶段1-02 今日计划：勾选完成后首页同步（PRD 验收5）', function () {
  const app = makeApp();
  const today = app.WB.utils.today();
  app.WB.store.update(function (d) {
    d.tasks.push({ id: 'task1', title: '同步测试', date: today, done: false, priority: 'medium', category: 'work' });
  });
  goto(app, '/plan');
  const cb = app.document.querySelector('[data-toggle-task="task1"]');
  assert.ok(cb);
  cb.checked = true;
  cb.dispatchEvent(new app.window.Event('change', { bubbles: true }));
  assert.equal(app.WB.store.getState().tasks[0].done, true);
  goto(app, '/home');
  const homeCb = app.document.querySelector('[data-home-toggle="task1"]');
  assert.ok(homeCb && homeCb.checked === true);
  assert.ok(app.document.querySelector('#view').textContent.includes('同步测试'));
  app.dom.window.close();
});

test('阶段1-03 今日计划：日期切换、分类筛选', function () {
  const app = makeApp();
  const U = app.WB.utils;
  app.WB.store.update(function (d) {
    d.tasks.push({ id: 't1', title: '昨天任务', date: U.shiftDate(U.today(), -1), done: false, category: 'work', priority: 'low' });
    d.tasks.push({ id: 't2', title: '今天工作', date: U.today(), done: false, category: 'work', priority: 'low' });
    d.tasks.push({ id: 't3', title: '今天生活', date: U.today(), done: false, category: 'life', priority: 'low' });
  });
  goto(app, '/plan');
  assert.ok(app.document.querySelector('#view').textContent.includes('今天工作'));
  assert.ok(app.document.querySelector('#view').textContent.includes('今天生活'));
  const filter = app.document.querySelector('#plan-filter');
  filter.value = 'life';
  filter.dispatchEvent(new app.window.Event('change', { bubbles: true }));
  assert.ok(!app.document.querySelector('#view').textContent.includes('今天工作'));
  assert.ok(app.document.querySelector('#view').textContent.includes('今天生活'));
  filter.value = 'all';
  filter.dispatchEvent(new app.window.Event('change', { bubbles: true }));
  click(app.document.querySelector('[data-prev]'));
  assert.ok(app.document.querySelector('#view').textContent.includes('昨天任务'));
  app.dom.window.close();
});

test('阶段1-04 重复任务：每天重复生成下一条（PRD 验收6）', function () {
  const app = makeApp();
  const U = app.WB.utils;
  app.WB.store.update(function (d) {
    d.tasks.push({ id: 'src', title: '每日站会', date: U.shiftDate(U.today(), -1), done: false,
      repeat: 'daily', priority: 'medium', category: 'work' });
  });
  goto(app, '/plan');
  const generated = app.WB.store.getState().tasks.filter(function (t) { return t.sourceId === 'src'; });
  assert.ok(generated.length >= 1);
  assert.ok(generated.some(function (t) { return t.date === U.today(); }));
  const count1 = app.WB.store.getState().tasks.length;
  app.WB.pages.plan.generateRepeats();
  assert.equal(app.WB.store.getState().tasks.length, count1, '重复任务不应重复生成');
  app.dom.window.close();
});

test('阶段1-05 删除任务需二次确认，取消不删除（PRD 验收16）', function () {
  const app = makeApp();
  app.WB.store.update(function (d) {
    d.tasks.push({ id: 't1', title: '待删任务', date: app.WB.utils.today(), done: false });
  });
  goto(app, '/plan');
  click(app.document.querySelector('[data-delete-task="t1"]'));
  assert.ok(app.document.querySelector('.modal-backdrop'));
  click(app.document.querySelector('[data-modal-cancel]'));
  assert.equal(app.WB.store.getState().tasks.length, 1);
  click(app.document.querySelector('[data-delete-task="t1"]'));
  submit(app.document.querySelector('#modal-form'));
  assert.equal(app.WB.store.getState().tasks.length, 0);
  app.dom.window.close();
});

test('阶段1-06 快速备忘：回车新增与删除（PRD 验收4）', function () {
  const app = makeApp();
  const input = app.document.querySelector('#memo-input');
  assert.ok(input);
  setValue(input, '买牛奶');
  input.dispatchEvent(new app.window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
  assert.equal(app.WB.store.getState().memos.length, 1);
  assert.equal(app.WB.store.getState().memos[0].text, '买牛奶');
  assert.ok(app.document.querySelector('#view').textContent.includes('买牛奶'));
  const id = app.WB.store.getState().memos[0].id;
  click(app.document.querySelector('[data-memo-del="' + id + '"]'));
  submit(app.document.querySelector('#modal-form'));
  assert.equal(app.WB.store.getState().memos.length, 0);
  app.dom.window.close();
});

test('阶段1-07 首页六个摘要卡片可跳转到对应模块（PRD 验收3）', function () {
  const app = makeApp();
  const cards = app.document.querySelectorAll('[data-goto]');
  assert.equal(cards.length, 6);
  const expected = ['/media', '/dev', '/fitness', '/diet', '/fun', '/plan'];
  const actual = Array.from(cards).map(function (c) { return c.getAttribute('data-goto'); });
  assert.deepEqual(actual, expected);
  click(app.document.querySelector('[data-goto="/media"]'));
  assert.equal(app.WB.router.getCurrent(), '/media');
  app.dom.window.close();
});

test('阶段1-08 顶栏快速添加菜单可打开并跳转目标模块（PRD 验收3）', function () {
  const app = makeApp();
  click(app.document.querySelector('#btn-quick-add'));
  const btns = app.document.querySelectorAll('[data-quick]');
  assert.equal(btns.length, 6);
  const btn = app.document.querySelector('[data-quick="plan"]');
  assert.ok(btn);
  click(btn);
  assert.equal(app.WB.router.getCurrent(), '/plan');
  assert.ok(app.document.querySelector('#modal-form'), '应打开该模块的新增表单');
  fillForm(app.document, { title: '快速添加的任务' });
  submit(app.document.querySelector('#modal-form'));
  assert.equal(app.WB.store.getState().tasks.length, 1);
  app.dom.window.close();
});

test('阶段1-09 首页勾选任务与计划页状态一致', function () {
  const app = makeApp();
  const today = app.WB.utils.today();
  app.WB.store.update(function (d) {
    d.tasks.push({ id: 'x', title: '首页勾选', date: today, done: false });
  });
  const cb = app.document.querySelector('[data-home-toggle="x"]');
  cb.checked = true;
  cb.dispatchEvent(new app.window.Event('change', { bubbles: true }));
  goto(app, '/plan');
  assert.equal(app.document.querySelector('[data-toggle-task="x"]').checked, true);
  app.dom.window.close();
});
