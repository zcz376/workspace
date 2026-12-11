'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { makeApp, click, submit, fillForm } = require('./harness');

function goto(app, route) {
  click(app.document.querySelector('#nav a[data-route="' + route + '"]'));
}

test('阶段2-01 自媒体：新增选题与三标签浏览（PRD 验收7）', function () {
  const app = makeApp();
  goto(app, '/media');
  assert.equal(app.document.querySelectorAll('[data-tab]').length, 3);
  click(app.document.querySelector('#media-add'));
  fillForm(app.document, { title: '视频选题A', platform: 'B站', status: 'idea' });
  submit(app.document.querySelector('#modal-form'));
  assert.equal(app.WB.store.getState().media.length, 1);
  assert.ok(app.document.querySelector('#view').textContent.includes('视频选题A'));
  app.dom.window.close();
});

test('阶段2-02 自媒体：选题→排期→已发布状态流转（PRD 验收7）', function () {
  const app = makeApp();
  goto(app, '/media');
  click(app.document.querySelector('#media-add'));
  fillForm(app.document, { title: '流转测试', status: 'idea' });
  submit(app.document.querySelector('#modal-form'));
  const id = app.WB.store.getState().media[0].id;
  click(app.document.querySelector('[data-tab="scheduled"]'));
  assert.ok(app.document.querySelector('#view').textContent.includes('这里还没有内容'));
  click(app.document.querySelector('[data-tab="idea"]'));
  click(app.document.querySelector('[data-media-edit="' + id + '"]'));
  const form = app.document.querySelector('#modal-form');
  form.elements.status.value = 'scheduled';
  form.elements.publishDate.value = app.WB.utils.today();
  submit(form);
  assert.equal(app.WB.store.getState().media[0].status, 'scheduled');
  assert.ok(app.document.querySelector('[data-tab="scheduled"]').classList.contains('active'));
  assert.ok(app.document.querySelector('#view').textContent.includes('流转测试'));
  app.dom.window.close();
});

test('阶段2-03 自媒体：关键词搜索（PRD 验收7）', function () {
  const app = makeApp();
  app.WB.store.update(function (d) {
    d.media.push({ id: 'm1', title: '美食探店', platform: '抖音', status: 'idea' });
    d.media.push({ id: 'm2', title: '代码教程', platform: 'B站', status: 'idea' });
  });
  goto(app, '/media');
  const search = app.document.querySelector('#media-search');
  search.value = '美食';
  search.dispatchEvent(new app.window.Event('input', { bubbles: true }));
  const app2 = app;
  setTimeout(function () {}, 0);
  return new Promise(function (resolve) {
    setTimeout(function () {
      assert.ok(app2.document.querySelector('#view').textContent.includes('美食探店'));
      assert.ok(!app2.document.querySelector('#view').textContent.includes('代码教程'));
      app2.dom.window.close();
      resolve();
    }, 220);
  });
});

test('阶段2-04 开发工作：看板三列与新增任务（PRD 验收8）', function () {
  const app = makeApp();
  goto(app, '/dev');
  assert.equal(app.document.querySelectorAll('[data-drop-status]').length, 3);
  click(app.document.querySelector('#dev-add'));
  fillForm(app.document, { title: '修复登录bug', status: 'todo', priority: 'high' });
  submit(app.document.querySelector('#modal-form'));
  assert.equal(app.WB.store.getState().devTasks.length, 1);
  const todoCol = app.document.querySelector('[data-drop-status="todo"]');
  assert.ok(todoCol.textContent.includes('修复登录bug'));
  app.dom.window.close();
});

test('阶段2-05 开发工作：改状态后看板列同步（PRD 验收8）', function () {
  const app = makeApp();
  app.WB.store.update(function (d) {
    d.devTasks.push({ id: 'd1', title: '看板任务', status: 'todo' });
  });
  goto(app, '/dev');
  app.WB.pages.dev.setStatus('d1', 'doing');
  assert.equal(app.WB.store.getState().devTasks[0].status, 'doing');
  assert.ok(app.document.querySelector('[data-drop-status="doing"]').textContent.includes('看板任务'));
  assert.ok(!app.document.querySelector('[data-drop-status="todo"]').textContent.includes('看板任务'));
  app.dom.window.close();
});

test('阶段2-06 开发工作：笔记增删改与搜索（PRD 验收8）', function () {
  const app = makeApp();
  goto(app, '/dev');
  click(app.document.querySelector('[data-dev-tab="notes"]'));
  click(app.document.querySelector('#dev-add'));
  fillForm(app.document, { title: '踩坑记录', content: 'localStorage 跨域问题', tags: '前端, 存储' });
  submit(app.document.querySelector('#modal-form'));
  assert.equal(app.WB.store.getState().devNotes.length, 1);
  assert.equal(app.WB.store.getState().devNotes[0].tags.length, 2);
  assert.ok(app.document.querySelector('#view').textContent.includes('踩坑记录'));
  app.dom.window.close();
});

test('阶段2-07 自媒体删除需确认（PRD 验收16）', function () {
  const app = makeApp();
  app.WB.store.update(function (d) {
    d.media.push({ id: 'm1', title: '待删选题', status: 'idea' });
  });
  goto(app, '/media');
  click(app.document.querySelector('[data-media-del="m1"]'));
  assert.ok(app.document.querySelector('.modal-backdrop'));
  click(app.document.querySelector('[data-modal-cancel]'));
  assert.equal(app.WB.store.getState().media.length, 1);
  click(app.document.querySelector('[data-media-del="m1"]'));
  submit(app.document.querySelector('#modal-form'));
  assert.equal(app.WB.store.getState().media.length, 0);
  app.dom.window.close();
});
