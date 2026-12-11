(function (global) {
  'use strict';
  const WB = global.WB || (global.WB = {});
  const U = WB.utils;

  function fieldHtml(f) {
    const name = U.esc(f.name);
    const label = U.esc(f.label || f.name);
    const value = f.value == null ? '' : f.value;
    let control = '';
    if (f.type === 'textarea') {
      control = '<textarea name="' + name + '" rows="' + (f.rows || 4) + '" placeholder="' + U.esc(f.placeholder || '') + '">' + U.esc(value) + '</textarea>';
    } else if (f.type === 'select') {
      control = '<select name="' + name + '"' + (f.disabled ? ' disabled' : '') + '>' + (f.options || []).map(function (o) {
        const v = typeof o === 'object' ? o.value : o;
        const t = typeof o === 'object' ? o.label : o;
        return '<option value="' + U.esc(v) + '"' + (String(v) === String(value) ? ' selected' : '') + '>' + U.esc(t) + '</option>';
      }).join('') + '</select>';
    } else if (f.type === 'stars') {
      control = '<select name="' + name + '">' + [1, 2, 3, 4, 5].map(function (n) {
        return '<option value="' + n + '"' + (Number(value) === n ? ' selected' : '') + '>' + '★'.repeat(n) + '</option>';
      }).join('') + '</select>';
    } else {
      control = '<input type="' + U.esc(f.type || 'text') + '" name="' + name + '" value="' + U.esc(value) + '" placeholder="' + U.esc(f.placeholder || '') + '"' + (f.min != null ? ' min="' + U.esc(f.min) + '"' : '') + (f.max != null ? ' max="' + U.esc(f.max) + '"' : '') + (f.step ? ' step="' + U.esc(f.step) + '"' : '') + (f.disabled ? ' disabled' : '') + '>';
    }
    return '<div class="field"><label for="f-' + name + '">' + label + '</label>' + control + '<div class="field-error" data-error-for="' + name + '"></div></div>';
  }

  function openModal(config) {
    const root = U.byId('modal-root');
    if (!root) return;
    const fields = config.fields || [];
    const html = '<div class="modal-backdrop"><div class="modal" role="dialog" aria-modal="true">' +
      '<h3>' + U.esc(config.title || '') + '</h3>' +
      (config.body || '') +
      '<form id="modal-form">' + fields.map(fieldHtml).join('') +
      '<div class="modal-foot">' +
      (config.extraButtons || '') +
      '<button type="button" class="btn" data-modal-cancel>' + U.esc(config.cancelText || '取消') + '</button>' +
      (config.hideSubmit ? '' : '<button type="submit" class="btn btn-primary" data-modal-submit>确定</button>') +
      '</div></form></div></div>';
    root.innerHTML = html;

    function close() { root.innerHTML = ''; }
    U.qs('[data-modal-cancel]', root).addEventListener('click', close);
    U.qs('.modal-backdrop', root).addEventListener('click', function (e) { if (e.target === e.currentTarget) close(); });

    const form = U.qs('#modal-form', root);
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      const values = {};
      let invalid = false;
      fields.forEach(function (f) {
        const el = form.elements[f.name];
        const val = el ? el.value : '';
        values[f.name] = val;
        const errEl = U.qs('[data-error-for="' + f.name + '"]', form);
        if (errEl) errEl.textContent = '';
        if (f.required && !String(val).trim()) {
          invalid = true;
          if (errEl) errEl.textContent = '此项为必填';
        }
        if (f.type === 'number' && val !== '' && !Number.isFinite(Number(val))) {
          invalid = true;
          if (errEl) errEl.textContent = '请输入数字';
        }
        if (f.type === 'number' && val !== '' && Number.isFinite(Number(val))) {
          const num = Number(val);
          if (f.min != null && num < Number(f.min)) { invalid = true; if (errEl) errEl.textContent = '不能小于 ' + f.min; }
          else if (f.max != null && num > Number(f.max)) { invalid = true; if (errEl) errEl.textContent = '不能大于 ' + f.max; }
        }
      });
      if (invalid) return;
      const result = config.onSubmit ? config.onSubmit(values, close) : undefined;
      if (result !== false) close();
    });
    if (config.onOpen) config.onOpen(root, close);
    return close;
  }

  function confirmBox(message, onYes) {
    return openModal({
      title: '请确认',
      body: '<p class="modal-message">' + U.esc(message) + '</p>',
      fields: [],
      onSubmit: function () { if (onYes) onYes(); }
    });
  }

  function toast(message) {
    const root = U.byId('toast-root');
    if (!root) return;
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = message;
    root.appendChild(el);
    setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 2600);
  }

  function emptyState(text) {
    return '<div class="empty">' + U.esc(text) + '</div>';
  }

  function tag(text, kind) {
    return '<span class="tag' + (kind ? ' tag-' + kind : '') + '">' + U.esc(text) + '</span>';
  }

  function statusTag(status) {
    const map = {
      todo: ['待办', ''], doing: ['进行中', 'blue'], done: ['已完成', 'green'],
      idea: ['选题', ''], scheduled: ['排期', 'amber'], published: ['已发布', 'green'],
      high: ['高', 'red'], medium: ['中', 'amber'], low: ['低', ''],
      work: ['工作', 'blue'], life: ['生活', 'green'], other: ['其他', ''],
      game: ['游戏', 'blue'], movie: ['影视', 'amber'], book: ['书', 'green'],
      breakfast: ['早餐', 'amber'], lunch: ['午餐', 'blue'], dinner: ['晚餐', 'green'], snack: ['加餐', '']
    };
    const item = map[status] || [status, ''];
    return tag(item[0], item[1]);
  }

  function actions(id, kind) {
    return '<span class="item-actions" data-' + kind + '-id="' + U.esc(id) + '">' +
      '<button type="button" class="btn" data-action="edit" title="编辑">编辑</button> ' +
      '<button type="button" class="btn" data-action="delete" title="删除">删除</button></span>';
  }

  WB.ui = { openModal, confirmBox, toast, emptyState, tag, statusTag, actions };
})(typeof window !== 'undefined' ? window : globalThis);
