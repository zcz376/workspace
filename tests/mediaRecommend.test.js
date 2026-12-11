'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { makeApp, click, setValue } = require('./harness');

function goto(app, route) {
  click(app.document.querySelector('#nav a[data-route="' + route + '"]'));
}

test('选题推荐-依据本地已发布内容与技术笔记生成信号', function () {
  const app = makeApp();
  app.WB.store.update(function (d) {
    d.media.push({ id: 'p1', title: '本地工作台搭建', status: 'published', views: '2万', platform: 'B站' });
    d.media.push({ id: 'p2', title: '低播放测试', status: 'published', views: '100', platform: '抖音' });
    d.devNotes.push({ id: 'n1', title: '深色模式笔记', tags: '主题切换,效率工具', content: '教程' });
  });
  const signals = app.WB.media.buildSignals(app.WB.store.getState());
  assert.equal(signals.publishedCount, 2);
  assert.equal(signals.highPerformers, 2);
  assert.ok(signals.topics.some(function (t) { return t.text.indexOf('本地工作台搭建') >= 0; }));
  assert.ok(signals.hotDirections.indexOf('教程') >= 0);
  assert.ok(signals.platforms.indexOf('B站') >= 0);
  app.dom.window.close();
});

test('选题推荐-生成、筛选、换一批与跳过', function () {
  const app = makeApp();
  app.WB.store.update(function (d) {
    d.media.push({ id: 'p1', title: '本地工作台搭建', status: 'published', views: '2万', platform: 'B站' });
    d.devNotes.push({ id: 'n1', title: '交互体验笔记', tags: '交互,体验', content: '复盘' });
  });
  const state = app.WB.store.getState();
  const list = app.WB.media.recommend(state, {});
  assert.equal(list.length, 4);
  assert.ok(list.every(function (r) { return r.title && r.reason && r.platform && r.directionLabel; }));
  assert.ok(list.some(function (r) { return r.reason.indexOf('已发布') >= 0; }));

  const reviews = app.WB.media.recommend(state, { direction: 'review' });
  assert.ok(reviews.length > 0);
  assert.ok(reviews.every(function (r) { return r.direction === 'review'; }));

  const next = app.WB.media.recommend(state, { page: 1 });
  assert.notDeepEqual(next.map(function (r) { return r.id; }), list.map(function (r) { return r.id; }));

  const skippedId = list[0].id;
  const afterSkip = app.WB.media.recommend(state, { skip: [skippedId] });
  assert.ok(!afterSkip.some(function (r) { return r.id === skippedId; }));

  state.media.push({ id: 'dup', title: list[1].title, status: 'idea' });
  const afterDuplicate = app.WB.media.recommend(state, {});
  assert.ok(!afterDuplicate.some(function (r) { return r.title === list[1].title; }));
  app.dom.window.close();
});

test('选题推荐-无数据时仍给出通用候选', function () {
  const app = makeApp();
  const list = app.WB.media.recommend(app.WB.store.getState(), {});
  assert.equal(list.length, 4);
  assert.ok(list.every(function (r) { return r.reason.indexOf('本地数据较少') >= 0; }));
  app.dom.window.close();
});

test('选题推荐-界面切换、筛选、换批与跳过', function () {
  const app = makeApp();
  goto(app, '/media');
  click(app.document.querySelector('[data-tab="recommend"]'));
  assert.equal(app.document.querySelectorAll('#rec-list .rec-item').length, 4);
  assert.ok(app.document.querySelector('#view').textContent.includes('今日推荐'));
  assert.ok(app.document.querySelector('#view').textContent.includes('推荐依据'));

  const firstBefore = app.document.querySelector('.rec-item-title').textContent;
  click(app.document.querySelector('#rec-refresh'));
  assert.notEqual(app.document.querySelector('.rec-item-title').textContent, firstBefore);

  setValue(app.document.querySelector('#rec-direction'), 'review');
  assert.equal(app.document.querySelectorAll('#rec-list .rec-item').length, 4);
  assert.ok(app.document.querySelector('#view').textContent.includes('复盘'));

  const skipBtn = app.document.querySelector('[data-rec-skip]');
  const skipId = skipBtn.getAttribute('data-rec-skip');
  click(skipBtn);
  assert.equal(app.document.querySelectorAll('[data-rec-skip="' + skipId + '"]').length, 0);
  app.dom.window.close();
});

test('选题推荐-采用后写入选题库并打开编辑表单', function () {
  const app = makeApp();
  goto(app, '/media');
  click(app.document.querySelector('[data-tab="recommend"]'));
  const title = app.document.querySelector('.rec-item-title').textContent;
  const before = app.WB.store.getState().media.length;
  click(app.document.querySelector('[data-rec-adopt]'));
  const media = app.WB.store.getState().media;
  assert.equal(media.length, before + 1);
  assert.equal(media[media.length - 1].title, title);
  assert.equal(media[media.length - 1].status, 'idea');
  assert.ok(media[media.length - 1].note.indexOf('来自选题推荐') === 0);
  assert.ok(app.document.querySelector('#modal-form'), '采用后应打开编辑表单');
  assert.ok(app.document.querySelector('#view').textContent.includes(title));
  app.dom.window.close();
});

test('选题推荐-异常数据与非有限页码不崩溃', function () {
  const app = makeApp();
  app.WB.store.update(function (d) {
    d.devNotes.push(null);
    d.tasks.push(null);
  });
  const list = app.WB.media.recommend(app.WB.store.getState(), { page: Infinity });
  assert.equal(list.length, 4);
  assert.ok(list.every(function (r) { return r && r.title; }));
  app.dom.window.close();
});

test('选题推荐-筛选平台消失后回退到全部平台', function () {
  const app = makeApp();
  app.WB.store.update(function (d) {
    d.media.push({ id: 'p', title: '本地工作台搭建', platform: '知乎', status: 'published', views: '2万' });
  });
  goto(app, '/media');
  click(app.document.querySelector('[data-tab="recommend"]'));
  setValue(app.document.querySelector('#rec-platform'), '知乎');
  assert.equal(app.document.querySelector('#rec-platform').value, '知乎');

  app.WB.store.update(function (d) { d.media = []; });
  app.WB.router.render();
  assert.equal(app.document.querySelector('#rec-platform').value, 'all');
  assert.equal(app.document.querySelectorAll('#rec-list .rec-item').length, 4);
  app.dom.window.close();
});

test('选题推荐-过长已发布标题按短语提取话题', function () {
  const app = makeApp();
  app.WB.store.update(function (d) {
    d.media.push({ id: 'p', title: '从零搭建本地个人工作台：完整架构与数据设计', platform: 'B站', status: 'published', views: '2万' });
  });
  const signals = app.WB.media.buildSignals(app.WB.store.getState());
  assert.ok(signals.topics.some(function (t) { return t.text === '从零搭建本地个人工作台'; }));
  app.dom.window.close();
});
