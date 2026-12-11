'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { makeApp, click, submit, fillForm } = require('./harness');

function goto(app, route) {
  click(app.document.querySelector('#nav a[data-route="' + route + '"]'));
}

test('娱乐改版-01 默认停在娱乐类型，四个栏目齐全且旧控件已移除', function () {
  const app = makeApp();
  goto(app, '/fun');
  const view = app.document.querySelector('#view');
  assert.equal(view.querySelector('.tab.active').getAttribute('data-fun-tab'), 'types');
  assert.ok(view.textContent.includes('娱乐类型'));
  ['game', 'movie', 'book', 'other'].forEach(function (type) {
    assert.ok(view.querySelector('[data-type-col="' + type + '"]'), '缺少栏目 ' + type);
  });
  assert.equal(view.querySelectorAll('.fun-type-col').length, 4);
  assert.equal(view.querySelector('#fun-add'), null);
  assert.equal(view.querySelector('#fun-filter'), null);
  assert.equal(view.querySelector('.toolbar select'), null);
  app.dom.window.close();
});

test('娱乐改版-02 条目按类型进入对应栏目，计数正确', function () {
  const app = makeApp();
  app.WB.store.update(function (d) {
    d.fun.wishlist.push({ id: 'a', title: '游戏甲', type: 'game' });
    d.fun.wishlist.push({ id: 'b', title: '电影乙', type: 'movie' });
    d.fun.wishlist.push({ id: 'c', title: '书丙', type: 'book' });
    d.fun.wishlist.push({ id: 'd', title: '桌游丁', type: 'other' });
  });
  goto(app, '/fun');
  const pairs = [['game', '游戏甲'], ['movie', '电影乙'], ['book', '书丙'], ['other', '桌游丁']];
  pairs.forEach(function (pair) {
    const col = app.document.querySelector('[data-type-col="' + pair[0] + '"]');
    assert.ok(col.textContent.includes(pair[1]));
    assert.equal(col.querySelectorAll('.fun-type-card').length, 1);
    assert.equal(col.querySelector('.fun-type-count').textContent, '1');
  });
  app.dom.window.close();
});

test('娱乐改版-03 四个栏目的 + 均可新增，类型锁定为该栏', function () {
  const app = makeApp();
  const types = [['game', '游戏', '新游戏'], ['movie', '影视', '新影视'], ['book', '书籍', '新书'], ['other', '其他', '新娱乐']];
  types.forEach(function (entry, idx) {
    goto(app, '/fun');
    click(app.document.querySelector('[data-fun-add="' + entry[0] + '"]'));
    const form = app.document.querySelector('#modal-form');
    assert.ok(form.elements.type.disabled, entry[1] + ' 栏类型应锁定');
    assert.equal(form.elements.type.value, entry[0]);
    fillForm(app.document, { title: entry[2], reason: '测试', priority: 'high' });
    submit(form);
    const list = app.WB.store.getState().fun.wishlist;
    assert.equal(list.length, idx + 1);
    assert.equal(list[idx].type, entry[0]);
    const col = app.document.querySelector('[data-type-col="' + entry[0] + '"]');
    assert.ok(col.textContent.includes(entry[2]));
  });
  app.dom.window.close();
});

test('娱乐改版-04 点栏目卡片可编辑，改类型后归入新栏', function () {
  const app = makeApp();
  app.WB.store.update(function (d) {
    d.fun.wishlist.push({ id: 'a', title: '原游戏', type: 'game' });
  });
  goto(app, '/fun');
  click(app.document.querySelector('[data-fun-open="a"]'));
  const form = app.document.querySelector('#modal-form');
  assert.equal(form.elements.title.value, '原游戏');
  assert.equal(form.elements.type.disabled, false);
  fillForm(app.document, { title: '改成书', type: 'book' });
  submit(form);
  assert.equal(app.WB.store.getState().fun.wishlist[0].type, 'book');
  assert.ok(app.document.querySelector('[data-type-col="book"]').textContent.includes('改成书'));
  assert.ok(!app.document.querySelector('[data-type-col="game"]').textContent.includes('改成书'));
  app.dom.window.close();
});

test('娱乐改版-05 卡片编辑弹窗内可删除，需二次确认', function () {
  const app = makeApp();
  app.WB.store.update(function (d) {
    d.fun.wishlist.push({ id: 'a', title: '待删除', type: 'game' });
  });
  goto(app, '/fun');
  click(app.document.querySelector('[data-fun-open="a"]'));
  click(app.document.querySelector('[data-fun-modal-del]'));
  click(app.document.querySelector('[data-modal-cancel]'));
  assert.equal(app.WB.store.getState().fun.wishlist.length, 1, '取消确认不应删除');
  goto(app, '/fun');
  click(app.document.querySelector('[data-fun-open="a"]'));
  click(app.document.querySelector('[data-fun-modal-del]'));
  submit(app.document.querySelector('#modal-form'));
  assert.equal(app.WB.store.getState().fun.wishlist.length, 0);
  app.dom.window.close();
});

test('娱乐改版-06 想玩清单仍可标记完成并保留类型', function () {
  const app = makeApp();
  app.WB.store.update(function (d) {
    d.fun.wishlist.push({ id: 'a', title: '看部电影', type: 'movie' });
  });
  goto(app, '/fun');
  click(app.document.querySelector('[data-fun-tab="wishlist"]'));
  click(app.document.querySelector('[data-fun-finish="a"]'));
  fillForm(app.document, { rating: '4', hours: '2', note: '不错' });
  submit(app.document.querySelector('#modal-form'));
  const d = app.WB.store.getState();
  assert.equal(d.fun.wishlist.length, 0);
  assert.equal(d.fun.played.length, 1);
  assert.equal(d.fun.played[0].type, 'movie');
  assert.equal(d.fun.played[0].rating, 4);
  assert.equal(app.document.querySelector('.tab.active').getAttribute('data-fun-tab'), 'played');
  app.dom.window.close();
});

test('娱乐改版-07 顶栏快速添加仍可用，且可选择任意类型', function () {
  const app = makeApp();
  click(app.document.querySelector('#btn-quick-add'));
  click(app.document.querySelector('[data-quick="fun"]'));
  const form = app.document.querySelector('#modal-form');
  assert.equal(form.elements.type.disabled, false);
  fillForm(app.document, { title: '快速条目', type: 'other' });
  submit(form);
  assert.equal(app.WB.store.getState().fun.wishlist[0].type, 'other');
  goto(app, '/fun');
  assert.ok(app.document.querySelector('[data-type-col="other"]').textContent.includes('快速条目'));
  app.dom.window.close();
});

test('娱乐改版-08 标题特殊字符被转义，不生成额外元素', function () {
  const app = makeApp();
  app.WB.store.update(function (d) {
    d.fun.wishlist.push({ id: 'a', title: '<img src=x onerror=alert(1)>', type: 'game' });
  });
  goto(app, '/fun');
  const col = app.document.querySelector('[data-type-col="game"]');
  assert.equal(col.querySelectorAll('img').length, 0);
  assert.ok(col.textContent.includes('<img src=x onerror=alert(1)>'));
  app.dom.window.close();
});

test('娱乐改版-09 新增条目持久化，重新打开后仍在栏目中', function () {
  const app = makeApp();
  goto(app, '/fun');
  click(app.document.querySelector('[data-fun-add="book"]'));
  fillForm(app.document, { title: '持久化的书' });
  submit(app.document.querySelector('#modal-form'));
  const backup = app.WB.store.exportBackup();
  app.dom.window.close();

  const reopened = makeApp({ seed: backup });
  goto(reopened, '/fun');
  assert.ok(reopened.document.querySelector('[data-type-col="book"]').textContent.includes('持久化的书'));
  reopened.dom.window.close();
});

test('娱乐改版-10 五种主题下四栏结构保持一致', function () {
  ['clean', 'brutal', 'glass', 'neon', 'paper'].forEach(function (style) {
    const app = makeApp({ ui: { theme: 'light', style: style } });
    goto(app, '/fun');
    assert.equal(app.document.querySelectorAll('.fun-type-col').length, 4);
    assert.ok(app.document.querySelector('[data-fun-add="other"]'));
    app.dom.window.close();
  });
});
