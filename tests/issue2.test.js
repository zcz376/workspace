'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { makeApp, click } = require('./harness');

function goto(app, route) { click(app.document.querySelector('#nav a[data-route="' + route + '"]')); }

test('问题2-01 parseCount 正确解析中文数量写法', function () {
  const app = makeApp();
  const p = app.WB.utils.parseCount;
  assert.equal(p(12000), 12000);
  assert.equal(p('5000'), 5000);
  assert.equal(p('1.2万'), 12000);
  assert.equal(p('3万'), 30000);
  assert.equal(p('2.5亿'), 250000000);
  assert.equal(p('1,024'), 1024);
  assert.equal(p('abc'), 0);
  app.dom.window.close();
});

test('问题2-02 已发布标签显示数据概览图表', function () {
  const app = makeApp();
  app.WB.store.update(function (d) {
    d.media.push({ id: 'm1', title: '视频甲', status: 'published', views: '1.2万' });
    d.media.push({ id: 'm2', title: '视频乙', status: 'published', views: '8000' });
  });
  goto(app, '/media');
  click(app.document.querySelector('[data-tab="published"]'));
  const view = app.document.querySelector('#view');
  assert.ok(view.textContent.includes('发布后数据概览'));
  const svg = view.querySelector('svg.chart-svg');
  assert.ok(svg, '应渲染可视化图表 SVG');
  assert.equal(svg.querySelectorAll('rect.chart-bar').length, 2, '两条数据对应两根柱子');
  assert.ok(view.textContent.includes('总计'));
  assert.ok(view.textContent.includes('2万'), '总计应为 12000+8000=20000，即 2万');
  app.dom.window.close();
});

test('问题2-03 图表数值与柱宽按数据比例绘制', function () {
  const app = makeApp();
  app.WB.store.update(function (d) {
    d.media.push({ id: 'a', title: '高播放', status: 'published', views: '10000' });
    d.media.push({ id: 'b', title: '低播放', status: 'published', views: '1000' });
  });
  goto(app, '/media');
  click(app.document.querySelector('[data-tab="published"]'));
  const bars = app.document.querySelectorAll('#media-cards .chart-bar');
  assert.equal(bars.length, 2);
  const w1 = Number(bars[0].getAttribute('width'));
  const w2 = Number(bars[1].getAttribute('width'));
  assert.ok(w1 > w2 * 5, '柱子宽度应与数值成比例');
  app.dom.window.close();
});

test('问题2-04 无可统计数据时图表不显示且不报错', function () {
  const app = makeApp();
  app.WB.store.update(function (d) {
    d.media.push({ id: 'a', title: '无数据视频', status: 'published', views: '' });
  });
  goto(app, '/media');
  click(app.document.querySelector('[data-tab="published"]'));
  assert.equal(app.document.querySelectorAll('#media-cards .chart-svg').length, 0, '无播放量数据不展示图表');
  assert.ok(app.document.querySelector('#media-cards').textContent.includes('无数据视频'));
  app.dom.window.close();
});

test('问题2-05 搜索过滤时图表随之更新且搜索框不受影响', function () {
  const app = makeApp();
  app.WB.store.update(function (d) {
    d.media.push({ id: 'a', title: '美食视频', status: 'published', views: '2万' });
    d.media.push({ id: 'b', title: '科技视频', status: 'published', views: '5000' });
  });
  goto(app, '/media');
  click(app.document.querySelector('[data-tab="published"]'));
  assert.equal(app.document.querySelectorAll('#media-cards .chart-bar').length, 2);
  const search = app.document.querySelector('#media-search');
  search.value = '美食';
  search.dispatchEvent(new app.window.Event('input', { bubbles: true }));
  return new Promise(function (resolve) {
    setTimeout(function () {
      const bars = app.document.querySelectorAll('#media-cards .chart-bar');
      assert.equal(bars.length, 1, '过滤后图表只剩匹配项');
      assert.equal(app.document.querySelector('#media-search').value, '美食', '图表更新不应影响搜索框');
      app.dom.window.close();
      resolve();
    }, 250);
  });
});
