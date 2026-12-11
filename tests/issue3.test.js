'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { makeApp, click } = require('./harness');

function goto(app, route) { click(app.document.querySelector('#nav a[data-route="' + route + '"]')); }

test('问题3-01 本周安排每行有完成与未完成按钮', function () {
  const app = makeApp();
  goto(app, '/fitness');
  assert.equal(app.document.querySelectorAll('[data-plan-done]').length, 7);
  assert.equal(app.document.querySelectorAll('[data-plan-undone]').length, 7);
  app.dom.window.close();
});

test('问题3-02 点击完成同步到训练记录与打卡', function () {
  const app = makeApp();
  app.WB.store.update(function (d) { d.fitness.weeklyPlan.mon = '卧推 4组'; }, 'silent');
  goto(app, '/fitness');
  click(app.document.querySelector('[data-plan-done="mon"]'));
  const d = app.WB.store.getState();
  const dates = app.WB.pages.fitness.weekDates();
  assert.equal(d.fitness.weekDone.mon, true);
  assert.equal(d.fitness.records.length, 1, '应生成一条训练记录');
  assert.equal(d.fitness.records[0].exercise, '卧推 4组');
  assert.equal(d.fitness.records[0].date, dates.mon);
  assert.ok(d.fitness.checkins.indexOf(dates.mon) >= 0, '应同步打卡');
  app.dom.window.close();
});

test('问题3-03 重复点击完成不产生重复记录', function () {
  const app = makeApp();
  app.WB.store.update(function (d) { d.fitness.weeklyPlan.tue = '跑步'; }, 'silent');
  goto(app, '/fitness');
  click(app.document.querySelector('[data-plan-done="tue"]'));
  click(app.document.querySelector('[data-plan-done="tue"]'));
  assert.equal(app.WB.store.getState().fitness.records.length, 1);
  app.dom.window.close();
});

test('问题3-04 点击未完成撤销同步的记录与打卡', function () {
  const app = makeApp();
  app.WB.store.update(function (d) { d.fitness.weeklyPlan.wed = '深蹲'; }, 'silent');
  goto(app, '/fitness');
  click(app.document.querySelector('[data-plan-done="wed"]'));
  const dates = app.WB.pages.fitness.weekDates();
  assert.equal(app.WB.store.getState().fitness.records.length, 1);
  click(app.document.querySelector('[data-plan-undone="wed"]'));
  const d = app.WB.store.getState();
  assert.equal(d.fitness.weekDone.wed, false);
  assert.equal(d.fitness.records.length, 0, '应移除同步生成的记录');
  assert.equal(d.fitness.checkins.indexOf(dates.wed), -1, '应取消同步生成的打卡');
  app.dom.window.close();
});

test('问题3-05 未填写内容时点完成不生成记录', function () {
  const app = makeApp();
  goto(app, '/fitness');
  click(app.document.querySelector('[data-plan-done="thu"]'));
  assert.equal(app.WB.store.getState().fitness.records.length, 0);
  assert.equal(app.WB.store.getState().fitness.weekDone.thu, false);
  app.dom.window.close();
});

test('问题3-06 训练记录模块有可视化图表', function () {
  const app = makeApp();
  app.WB.store.update(function (d) {
    d.fitness.records.push({ id: 'r1', date: '2026-12-01', exercise: '卧推' });
    d.fitness.records.push({ id: 'r2', date: '2026-12-02', exercise: '卧推' });
    d.fitness.records.push({ id: 'r3', date: '2026-12-03', exercise: '跑步' });
  });
  goto(app, '/fitness');
  click(app.document.querySelector('[data-fit-tab="records"]'));
  const svg = app.document.querySelector('#view svg.chart-svg');
  assert.ok(svg, '训练记录页应渲染图表');
  assert.equal(svg.querySelectorAll('rect.chart-bar').length, 2, '两个动作两根柱');
  assert.ok(app.document.querySelector('#view').textContent.includes('训练项目次数统计'));
  app.dom.window.close();
});

test('问题3-07 打卡模块有可视化图表', function () {
  const app = makeApp();
  app.WB.store.update(function (d) { d.fitness.checkins = [app.WB.utils.today()]; });
  goto(app, '/fitness');
  click(app.document.querySelector('[data-fit-tab="checkin"]'));
  const svg = app.document.querySelector('#view svg.chart-svg');
  assert.ok(svg, '打卡页应渲染图表');
  assert.equal(svg.querySelectorAll('rect.chart-bar').length, 14, '近14天每天一根柱');
  assert.ok(app.document.querySelector('#view').textContent.includes('近 14 天打卡'));
  app.dom.window.close();
});

test('问题3-08 同步生成的记录在训练记录页标记来源', function () {
  const app = makeApp();
  app.WB.store.update(function (d) { d.fitness.weeklyPlan.fri = '硬拉'; }, 'silent');
  goto(app, '/fitness');
  click(app.document.querySelector('[data-plan-done="fri"]'));
  click(app.document.querySelector('[data-fit-tab="records"]'));
  assert.ok(app.document.querySelector('#view').textContent.includes('安排同步'));
  assert.ok(app.document.querySelector('#view').textContent.includes('硬拉'));
  app.dom.window.close();
});
