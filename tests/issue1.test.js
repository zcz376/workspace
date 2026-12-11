'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { makeApp, click } = require('./harness');

function goto(app, route) { click(app.document.querySelector('#nav a[data-route="' + route + '"]')); }

test('问题1-01 搜索框输入文字后保持焦点且内容不丢失', function () {
  const app = makeApp();
  goto(app, '/media');
  const search = app.document.querySelector('#media-search');
  assert.ok(search, '搜索框应存在');
  assert.equal(search.value, '');

  search.value = '美食';
  search.dispatchEvent(new app.window.Event('input', { bubbles: true }));
  assert.equal(app.document.querySelector('#media-search').value, '美食', '输入后应立即保留文字，不被重绘清空');

  return new Promise(function (resolve) {
    setTimeout(function () {
      const after = app.document.querySelector('#media-search');
      assert.ok(after, '防抖重绘后搜索框必须仍存在');
      assert.equal(after.value, '美食', '防抖后输入内容必须保留');
      app.dom.window.close();
      resolve();
    }, 250);
  });
});

test('问题1-02 搜索框连续输入多个字符均被保留', function () {
  const app = makeApp();
  goto(app, '/media');
  const search = app.document.querySelector('#media-search');
  const typed = ['美', '美食', '美食探店'];
  typed.forEach(function (s) {
    search.value = s;
    search.dispatchEvent(new app.window.Event('input', { bubbles: true }));
  });
  assert.equal(app.document.querySelector('#media-search').value, '美食探店', '连续输入应完整保留');
  app.dom.window.close();
});

test('问题1-03 搜索过滤结果按关键词生效', function () {
  const app = makeApp();
  app.WB.store.update(function (d) {
    d.media.push({ id: 'm1', title: '美食探店', platform: '抖音', status: 'idea' });
    d.media.push({ id: 'm2', title: '代码教程', platform: 'B站', status: 'idea' });
  });
  goto(app, '/media');
  const search = app.document.querySelector('#media-search');
  search.value = '美食';
  search.dispatchEvent(new app.window.Event('input', { bubbles: true }));
  return new Promise(function (resolve) {
    setTimeout(function () {
      const cards = app.document.querySelector('#media-cards');
      assert.ok(cards.textContent.includes('美食探店'));
      assert.ok(!cards.textContent.includes('代码教程'), '不匹配项应被过滤');
      assert.equal(app.document.querySelector('#media-search').value, '美食', '过滤后搜索词仍保留');
      app.dom.window.close();
      resolve();
    }, 250);
  });
});

test('问题1-04 过滤后编辑与删除按钮仍可用', function () {
  const app = makeApp();
  app.WB.store.update(function (d) {
    d.media.push({ id: 'm1', title: '美食探店', platform: '抖音', status: 'idea' });
  });
  goto(app, '/media');
  const search = app.document.querySelector('#media-search');
  search.value = '美食';
  search.dispatchEvent(new app.window.Event('input', { bubbles: true }));
  return new Promise(function (resolve) {
    setTimeout(function () {
      assert.ok(app.document.querySelector('[data-media-edit="m1"]'), '过滤后编辑按钮应可用');
      assert.ok(app.document.querySelector('[data-media-del="m1"]'), '过滤后删除按钮应可用');
      app.dom.window.close();
      resolve();
    }, 250);
  });
});
