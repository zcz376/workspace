'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { makeApp, click, ROOT } = require('./harness');

function html(app) { return app.document.documentElement; }
function styleId(app) { return html(app).getAttribute('data-style'); }
function themeId(app) { return html(app).getAttribute('data-theme'); }
function uiPrefs(app) {
  const raw = app.dom.window.localStorage.getItem('workbench.ui.v1');
  return raw ? JSON.parse(raw) : null;
}

test('主题-01 顶栏存在深浅色按钮与风格按钮，默认为浅色 + 现代轻量', function () {
  const app = makeApp();
  assert.ok(app.document.querySelector('.top-actions #btn-theme'), '顶栏缺少深浅色切换按钮');
  assert.ok(app.document.querySelector('.top-actions #btn-style'), '顶栏缺少风格切换按钮');
  assert.ok(app.document.querySelector('#style-pop'), '缺少风格面板容器');
  assert.equal(themeId(app), 'light');
  assert.equal(styleId(app), 'clean');
  assert.equal(app.WB.theme.getPrefs().style, 'clean');
  app.dom.window.close();
});

test('主题-02 点击深浅色按钮可在 light / dark 之间切换并写入偏好', function () {
  const app = makeApp();
  const btn = app.document.querySelector('#btn-theme');

  click(btn);
  assert.equal(themeId(app), 'dark', '点击一次应切到深色');
  assert.equal(btn.getAttribute('aria-pressed'), 'true');
  assert.equal(uiPrefs(app).theme, 'dark', '偏好应写入 localStorage');

  click(btn);
  assert.equal(themeId(app), 'light', '再次点击应回到浅色');
  assert.equal(btn.getAttribute('aria-pressed'), 'false');
  assert.equal(uiPrefs(app).theme, 'light');
  app.dom.window.close();
});

test('主题-03 打开风格面板：列出 5 种风格并标记当前风格', function () {
  const app = makeApp();
  const pop = app.document.querySelector('#style-pop');
  assert.ok(pop.hasAttribute('hidden'), '面板初始应为收起状态');

  click(app.document.querySelector('#btn-style'));
  assert.equal(pop.hasAttribute('hidden'), false, '点击后面板应展开');
  assert.equal(app.document.querySelector('#btn-style').getAttribute('aria-expanded'), 'true');

  const items = app.document.querySelectorAll('#style-pop [data-style-id]');
  assert.equal(items.length, 5, '应提供 5 种风格');
  const ids = Array.prototype.map.call(items, function (el) { return el.getAttribute('data-style-id'); });
  ['clean', 'brutal', 'glass', 'neon', 'paper'].forEach(function (id) {
    assert.ok(ids.indexOf(id) >= 0, '缺少风格：' + id);
  });

  const current = app.document.querySelector('#style-pop [data-style-id="clean"]');
  assert.ok(current.classList.contains('on'), '当前风格应标记为选中');
  assert.equal(current.getAttribute('aria-pressed'), 'true');
  app.dom.window.close();
});

test('主题-04 选择风格后立即生效、记住偏好并更新选中态', function () {
  const app = makeApp();
  click(app.document.querySelector('#btn-style'));
  click(app.document.querySelector('#style-pop [data-style-id="brutal"]'));

  assert.equal(styleId(app), 'brutal', '选中粗野主义后 html 应带对应风格');
  assert.equal(uiPrefs(app).style, 'brutal');

  const brutal = app.document.querySelector('#style-pop [data-style-id="brutal"]');
  const clean = app.document.querySelector('#style-pop [data-style-id="clean"]');
  assert.ok(brutal.classList.contains('on'));
  assert.equal(brutal.getAttribute('aria-pressed'), 'true');
  assert.equal(clean.classList.contains('on'), false);
  app.dom.window.close();
});

test('主题-05 面板内的亮度切换与顶栏按钮效果一致', function () {
  const app = makeApp();
  click(app.document.querySelector('#btn-style'));
  click(app.document.querySelector('#style-pop [data-appearance="dark"]'));
  assert.equal(themeId(app), 'dark');
  assert.equal(uiPrefs(app).theme, 'dark');
  assert.equal(app.document.querySelector('#btn-theme').getAttribute('aria-pressed'), 'true');

  click(app.document.querySelector('#style-pop [data-appearance="light"]'));
  assert.equal(themeId(app), 'light');
  app.dom.window.close();
});

test('主题-06 重新打开应用后沿用上次的风格与亮度', function () {
  const first = makeApp();
  first.WB.theme.setTheme('dark');
  first.WB.theme.setStyle('neon');
  const saved = first.dom.window.localStorage.getItem('workbench.ui.v1');
  first.dom.window.close();

  const second = makeApp({ ui: JSON.parse(saved) });
  assert.equal(themeId(second), 'dark', '重启后应保持深色');
  assert.equal(styleId(second), 'neon', '重启后应保持暗夜霓虹');
  assert.equal(second.WB.theme.getPrefs().theme, 'dark');
  assert.equal(second.WB.theme.getPrefs().style, 'neon');
  assert.equal(second.document.querySelector('#btn-theme').getAttribute('aria-pressed'), 'true');
  second.dom.window.close();
});

test('主题-07 偏好值异常时回退到默认，不出现空白界面', function () {
  const app = makeApp({ ui: { theme: 'rainbow', style: 'unknown' } });
  assert.equal(themeId(app), 'light');
  assert.equal(styleId(app), 'clean');
  assert.equal(app.WB.theme.getPrefs().theme, 'light');
  assert.equal(app.WB.theme.getPrefs().style, 'clean');
  app.dom.window.close();
});

test('主题-08 Esc 与点击外部都能收起风格面板', function () {
  const app = makeApp();
  const pop = app.document.querySelector('#style-pop');

  click(app.document.querySelector('#btn-style'));
  assert.equal(pop.hasAttribute('hidden'), false);
  app.document.dispatchEvent(new app.dom.window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  assert.ok(pop.hasAttribute('hidden'), 'Esc 应收起面板');

  click(app.document.querySelector('#btn-style'));
  assert.equal(pop.hasAttribute('hidden'), false);
  click(app.document.querySelector('#view'));
  assert.ok(pop.hasAttribute('hidden'), '点击面板外部应收起面板');
  app.dom.window.close();
});

test('主题-09 切换外观不触发重绘，也不影响任何数据与当前页面', function () {
  const app = makeApp();
  const today = app.WB.utils.today();
  app.WB.store.update(function (d) {
    d.tasks.push({ id: 'tt1', title: '切换外观前的任务', date: today, priority: 'high', category: 'work', done: false, repeat: 'none', createdAt: '' });
  });
  click(app.document.querySelector('#nav a[data-route="/plan"]'));

  const beforeHtml = app.document.querySelector('#view').innerHTML;
  const beforeRoute = app.WB.router.getCurrent();

  click(app.document.querySelector('#btn-theme'));
  click(app.document.querySelector('#btn-style'));
  click(app.document.querySelector('#style-pop [data-style-id="paper"]'));

  assert.equal(themeId(app), 'dark');
  assert.equal(styleId(app), 'paper');
  assert.equal(app.document.querySelector('#view').innerHTML, beforeHtml, '切换外观不应重建页面');
  assert.equal(app.WB.router.getCurrent(), beforeRoute);
  assert.equal(app.WB.store.getState().tasks.length, 1, '数据不应受影响');
  assert.ok(app.document.querySelector('#view').textContent.indexOf('切换外观前的任务') >= 0);
  app.dom.window.close();
});

test('主题-10 样式表与脚本按依赖顺序加载，五种风格均有定义', function () {
  const css = fs.readFileSync(path.join(ROOT, 'css', 'themes.css'), 'utf8');
  ['clean', 'brutal', 'glass', 'neon', 'paper'].forEach(function (id) {
    assert.ok(css.indexOf('html[data-style="' + id + '"]') >= 0, '样式表缺少风格定义：' + id);
  });
  assert.ok(css.indexOf('html[data-theme="dark"]') >= 0, '样式表缺少深色定义');

  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  assert.ok(html.indexOf('css/themes.css') >= 0, '首页未引入主题样式表');
  assert.ok(html.indexOf('workbench.ui.v1') >= 0, '首页缺少提前应用主题的脚本，会出现闪白');
  assert.ok(html.indexOf('js/theme.js') >= 0, '首页未引入主题脚本');

  const themeAt = html.indexOf('js/theme.js');
  const appAt = html.indexOf('js/app.js');
  assert.ok(themeAt >= 0 && appAt > themeAt, 'theme.js 必须在 app.js 之前加载');
});
