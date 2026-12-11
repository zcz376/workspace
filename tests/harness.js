'use strict';
const fs = require('fs');
const path = require('path');
const { JSDOM } = require('jsdom');

const ROOT = path.resolve(__dirname, '..');
const SCRIPTS = [
  'utils.js', 'chart.js', 'store.js', 'ui.js', 'router.js', 'theme.js',
  'home.js', 'plan.js', 'media.js', 'dev.js', 'fitness.js', 'diet.js', 'fun.js',
  'backup.js', 'app.js'
];

function makeApp(options) {
  options = options || {};
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8').replace(/<script[^>]*><\/script>/g, '');
  const dom = new JSDOM(html, {
    url: 'https://localhost/',
    runScripts: 'dangerously',
    pretendToBeVisual: true
  });
  const w = dom.window;
  if (!w.URL.createObjectURL) w.URL.createObjectURL = function () { return 'blob:test'; };
  if (!w.URL.revokeObjectURL) w.URL.revokeObjectURL = function () {};
  if (options.seed !== undefined) w.localStorage.setItem('workbench.data.v1', options.seed);
  if (options.ui !== undefined) w.localStorage.setItem('workbench.ui.v1', JSON.stringify(options.ui));
  w.console.error = function () {};
  SCRIPTS.forEach(function (file) {
    const code = fs.readFileSync(path.join(ROOT, 'js', file), 'utf8');
    w.eval(code);
  });
  if (options.noBootstrap !== true) {
    const evt = new w.Event('DOMContentLoaded', { bubbles: true });
    w.document.dispatchEvent(evt);
  }
  return { dom, window: w, document: w.document, WB: w.WB };
}

function click(el) {
  if (!el) throw new Error('click target not found');
  el.dispatchEvent(new el.ownerDocument.defaultView.MouseEvent('click', { bubbles: true, cancelable: true }));
}

function setValue(el, value) {
  if (!el) throw new Error('input not found');
  el.value = String(value);
  el.dispatchEvent(new el.ownerDocument.defaultView.Event('input', { bubbles: true }));
  el.dispatchEvent(new el.ownerDocument.defaultView.Event('change', { bubbles: true }));
}

function submit(form) {
  if (!form) throw new Error('form not found');
  form.dispatchEvent(new form.ownerDocument.defaultView.Event('submit', { bubbles: true, cancelable: true }));
}

function fillForm(doc, values) {
  Object.keys(values).forEach(function (name) {
    const el = doc.querySelector('#modal-form [name="' + name + '"], [data-quick-form] [name="' + name + '"]');
    if (el) setValue(el, values[name]);
  });
}

module.exports = { ROOT, makeApp, click, setValue, submit, fillForm, SCRIPTS };
