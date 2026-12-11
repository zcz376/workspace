'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { makeApp, click, submit, fillForm } = require('./harness');

function goto(app, route) {
  click(app.document.querySelector('#nav a[data-route="' + route + '"]'));
}

test('阶段3-01 健身：本周安排编辑（PRD 验收9）', function () {
  const app = makeApp();
  goto(app, '/fitness');
  const input = app.document.querySelector('[data-week="mon"]');
  assert.ok(input);
  input.value = '胸部训练';
  input.dispatchEvent(new app.window.Event('input', { bubbles: true }));
  return new Promise(function (resolve) {
    setTimeout(function () {
      assert.equal(app.WB.store.getState().fitness.weeklyPlan.mon, '胸部训练');
      app.dom.window.close();
      resolve();
    }, 260);
  });
});

test('阶段3-02 健身：训练记录新增与首页摘要（PRD 验收9）', function () {
  const app = makeApp();
  goto(app, '/fitness');
  click(app.document.querySelector('[data-fit-tab="records"]'));
  click(app.document.querySelector('#fit-add'));
  fillForm(app.document, { date: app.WB.utils.today(), exercise: '跑步 5 公里', sets: '1', reps: '', weightOrDuration: '30 分钟' });
  submit(app.document.querySelector('#modal-form'));
  const d = app.WB.store.getState();
  assert.equal(d.fitness.records.length, 1);
  assert.equal(d.fitness.records[0].exercise, '跑步 5 公里');
  assert.ok(d.fitness.checkins.indexOf(app.WB.utils.today()) >= 0, '新增训练应自动打卡');
  assert.ok(app.document.querySelector('#view').textContent.includes('跑步 5 公里'));
  goto(app, '/home');
  assert.ok(app.document.querySelector('#view').textContent.includes('跑步 5 公里'));
  app.dom.window.close();
});

test('阶段3-03 健身：打卡日历与连续天数（PRD 验收9）', function () {
  const app = makeApp();
  const U = app.WB.utils;
  app.WB.store.update(function (d) {
    d.fitness.checkins = [U.today(), U.shiftDate(U.today(), -1), U.shiftDate(U.today(), -2)];
  });
  goto(app, '/fitness');
  click(app.document.querySelector('[data-fit-tab="checkin"]'));
  assert.ok(app.document.querySelector('#view').textContent.includes('连续打卡 3 天'));
  const cell = app.document.querySelector('[data-checkin="' + U.today() + '"]');
  assert.ok(cell.classList.contains('checked'));
  click(cell);
  assert.equal(app.WB.store.getState().fitness.checkins.indexOf(U.today()), -1);
  app.dom.window.close();
});

test('阶段3-04 饮食：食谱安排编辑（PRD 验收10）', function () {
  const app = makeApp();
  goto(app, '/diet');
  const input = app.document.querySelector('[data-meal="breakfast"]');
  assert.ok(input);
  input.value = '燕麦 + 鸡蛋';
  input.dispatchEvent(new app.window.Event('input', { bubbles: true }));
  return new Promise(function (resolve) {
    setTimeout(function () {
      assert.equal(app.WB.store.getState().diet.plan.breakfast, '燕麦 + 鸡蛋');
      app.dom.window.close();
      resolve();
    }, 260);
  });
});

test('阶段3-05 饮食：记录新增与按日期回看（PRD 验收10）', function () {
  const app = makeApp();
  const U = app.WB.utils;
  goto(app, '/diet');
  click(app.document.querySelector('#diet-add'));
  fillForm(app.document, { date: U.today(), meal: 'lunch', content: '米饭和青菜', portion: '一碗' });
  submit(app.document.querySelector('#modal-form'));
  assert.equal(app.WB.store.getState().diet.records.length, 1);
  assert.ok(app.document.querySelector('#view').textContent.includes('米饭和青菜'));
  click(app.document.querySelector('[data-diet-prev]'));
  assert.ok(!app.document.querySelector('#view').textContent.includes('米饭和青菜'));
  click(app.document.querySelector('[data-diet-today]'));
  assert.ok(app.document.querySelector('#view').textContent.includes('米饭和青菜'));
  app.dom.window.close();
});

test('阶段3-06 娱乐：想玩清单新增与标记完成评分（PRD 验收11）', function () {
  const app = makeApp();
  goto(app, '/fun');
  click(app.document.querySelector('[data-fun-add="game"]'));
  fillForm(app.document, { title: '塞尔达', reason: '口碑好', priority: 'high' });
  submit(app.document.querySelector('#modal-form'));
  assert.equal(app.WB.store.getState().fun.wishlist.length, 1);
  const id = app.WB.store.getState().fun.wishlist[0].id;
  click(app.document.querySelector('[data-fun-tab="wishlist"]'));
  click(app.document.querySelector('[data-fun-finish="' + id + '"]'));
  const form = app.document.querySelector('#modal-form');
  form.elements.rating.value = '4';
  fillForm(app.document, { hours: '30', note: '很好玩' });
  submit(form);
  const d = app.WB.store.getState();
  assert.equal(d.fun.wishlist.length, 0);
  assert.equal(d.fun.played.length, 1);
  assert.equal(d.fun.played[0].rating, 4);
  assert.equal(d.fun.played[0].note, '很好玩');
  assert.ok(app.document.querySelector('#view').textContent.includes('塞尔达'));
  app.dom.window.close();
});

test('阶段3-07 娱乐：按类型分栏展示（PRD 验收11）', function () {
  const app = makeApp();
  app.WB.store.update(function (d) {
    d.fun.wishlist.push({ id: 'f1', title: '游戏A', type: 'game' });
    d.fun.wishlist.push({ id: 'f2', title: '电影B', type: 'movie' });
  });
  goto(app, '/fun');
  assert.ok(app.document.querySelector('[data-type-col="game"]').textContent.includes('游戏A'));
  assert.ok(app.document.querySelector('[data-type-col="movie"]').textContent.includes('电影B'));
  assert.ok(!app.document.querySelector('[data-type-col="movie"]').textContent.includes('游戏A'));
  app.dom.window.close();
});

test('阶段3-08 健身/饮食/娱乐删除需确认（PRD 验收16）', function () {
  const app = makeApp();
  const U = app.WB.utils;
  app.WB.store.update(function (d) {
    d.fitness.records.push({ id: 'r1', date: U.today(), exercise: '深蹲' });
    d.diet.records.push({ id: 'dr1', date: U.today(), meal: 'lunch', content: '面条' });
    d.fun.wishlist.push({ id: 'w1', title: '游戏X', type: 'game' });
  });
  goto(app, '/fitness');
  click(app.document.querySelector('[data-fit-tab="records"]'));
  click(app.document.querySelector('[data-fit-del="r1"]'));
  click(app.document.querySelector('[data-modal-cancel]'));
  assert.equal(app.WB.store.getState().fitness.records.length, 1);
  goto(app, '/diet');
  click(app.document.querySelector('[data-diet-tab="records"]'));
  click(app.document.querySelector('[data-diet-del="dr1"]'));
  click(app.document.querySelector('[data-modal-cancel]'));
  assert.equal(app.WB.store.getState().diet.records.length, 1);
  goto(app, '/fun');
  click(app.document.querySelector('[data-fun-tab="wishlist"]'));
  click(app.document.querySelector('[data-fun-del="w1"]'));
  click(app.document.querySelector('[data-modal-cancel]'));
  assert.equal(app.WB.store.getState().fun.wishlist.length, 1);
  app.dom.window.close();
});
