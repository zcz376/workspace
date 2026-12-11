(function (global) {
  'use strict';
  const WB = global.WB || (global.WB = {});
  WB.pages = WB.pages || {};
  const U = WB.utils, S = WB.store, UI = WB.ui;
  let viewDate = U.today();
  let filterCategory = 'all';

  function generateRepeats() {
    const d = S.getState();
    let changed = false;
    d.tasks.filter(function (t) { return t.repeat === 'daily' || t.repeat === 'weekly'; }).forEach(function (source) {
      const step = source.repeat === 'daily' ? 1 : 7;
      let cursor = source.date;
      let guard = 0;
      while (guard < 400) {
        cursor = U.shiftDate(cursor, step);
        if (cursor > U.today()) break;
        const exists = d.tasks.some(function (x) { return x.sourceId === source.id && x.date === cursor; });
        if (!exists) {
          d.tasks.push({
            id: U.uid(), title: source.title, date: cursor,
            priority: source.priority || 'medium', category: source.category || 'other',
            done: false, repeat: 'none', sourceId: source.id, createdAt: new Date().toISOString()
          });
          changed = true;
        }
        guard += 1;
      }
    });
    if (changed) S.update(function () {});
  }

  function formFields(t) {
    t = t || {};
    return [
      { name: 'title', label: '任务标题', required: true, value: t.title || '', placeholder: '要做什么' },
      { name: 'date', label: '日期', type: 'date', required: true, value: t.date || viewDate },
      { name: 'priority', label: '优先级', type: 'select', value: t.priority || 'medium', options: [
        { value: 'high', label: '高' }, { value: 'medium', label: '中' }, { value: 'low', label: '低' }] },
      { name: 'category', label: '分类', type: 'select', value: t.category || 'work', options: [
        { value: 'work', label: '工作' }, { value: 'life', label: '生活' }, { value: 'other', label: '其他' }] },
      { name: 'repeat', label: '重复', type: 'select', value: t.repeat || 'none', options: [
        { value: 'none', label: '不重复' }, { value: 'daily', label: '每天' }, { value: 'weekly', label: '每周' }] }
    ];
  }

  function addTask() {
    UI.openModal({
      title: '新任务', fields: formFields(),
      onSubmit: function (v) {
        if (v.date) viewDate = v.date;
        S.update(function (d) {
          d.tasks.push({
            id: U.uid(), title: v.title.trim(), date: v.date || U.today(),
            priority: v.priority, category: v.category, done: false,
            repeat: v.repeat, createdAt: new Date().toISOString()
          });
        });
        UI.toast('任务已添加');
      }
    });
  }

  function editTask(id) {
    const t = S.getState().tasks.find(function (x) { return x.id === id; });
    if (!t) return;
    UI.openModal({
      title: '编辑任务', fields: formFields(t),
      onSubmit: function (v) {
        S.update(function (d) {
          const item = d.tasks.find(function (x) { return x.id === id; });
          if (item) {
            item.title = v.title.trim(); item.date = v.date || item.date;
            item.priority = v.priority; item.category = v.category; item.repeat = v.repeat;
          }
        });
      }
    });
  }

  function taskRow(t) {
    const tags = UI.statusTag(t.priority || 'medium') + UI.statusTag(t.category || 'other') +
      (t.sourceId ? '<span class="tag">重复</span>' : '');
    return '<div class="item">' +
      '<input type="checkbox" data-toggle-task="' + U.esc(t.id) + '"' + (t.done ? ' checked' : '') + ' aria-label="完成">' +
      '<div style="flex:1">' +
      (t.done ? '<s>' + U.esc(t.title) + '</s>' : U.esc(t.title)) +
      '<div>' + tags + '</div></div>' +
      '<span class="item-actions">' +
      '<button type="button" class="btn" data-edit-task="' + U.esc(t.id) + '">编辑</button> ' +
      '<button type="button" class="btn" data-delete-task="' + U.esc(t.id) + '">删除</button>' +
      '</span></div>';
  }

  function render(view) {
    generateRepeats();
    const all = S.getState().tasks.filter(function (t) { return t.date === viewDate; });
    const list = filterCategory === 'all' ? all : all.filter(function (t) { return t.category === filterCategory; });
    const pending = list.filter(function (t) { return !t.done; });
    const done = list.filter(function (t) { return t.done; });

    view.innerHTML =
      '<div class="section">' +
      '<div class="toolbar">' +
      '<button type="button" class="btn" data-prev>前一天</button>' +
      '<strong>' + U.fmtDate(viewDate, true) + '</strong>' +
      '<button type="button" class="btn" data-next>后一天</button>' +
      '<button type="button" class="btn" data-today>今天</button>' +
      '<input type="date" id="plan-date" value="' + U.esc(viewDate) + '">' +
      '<span class="spacer"></span>' +
      '<select id="plan-filter">' +
      [['all', '全部分类'], ['work', '工作'], ['life', '生活'], ['other', '其他']].map(function (pair) {
        return '<option value="' + pair[0] + '"' + (filterCategory === pair[0] ? ' selected' : '') + '>' + pair[1] + '</option>';
      }).join('') + '</select>' +
      '<button type="button" class="btn btn-primary" id="plan-add">+ 新任务</button>' +
      '</div>' +
      '<h3 class="section-title">未完成（' + pending.length + '）</h3>' +
      '<div class="list">' + (pending.length ? pending.map(taskRow).join('') : UI.emptyState('还没有待办任务，点右上角新增')) + '</div>' +
      '<h3 class="section-title" style="margin-top:20px">已完成（' + done.length + '）</h3>' +
      '<div class="list">' + (done.length ? done.map(taskRow).join('') : UI.emptyState('暂无已完成任务')) + '</div>' +
      '</div>';

    const doc = view.ownerDocument;
    doc.querySelector('[data-prev]').addEventListener('click', function () { viewDate = U.shiftDate(viewDate, -1); render(view); });
    doc.querySelector('[data-next]').addEventListener('click', function () { viewDate = U.shiftDate(viewDate, 1); render(view); });
    doc.querySelector('[data-today]').addEventListener('click', function () { viewDate = U.today(); render(view); });
    const dateInput = doc.querySelector('#plan-date');
    dateInput.addEventListener('change', function () { if (dateInput.value) { viewDate = dateInput.value; render(view); } });
    const filter = doc.querySelector('#plan-filter');
    filter.addEventListener('change', function () { filterCategory = filter.value; render(view); });
    doc.querySelector('#plan-add').addEventListener('click', addTask);

    U.qsa('[data-toggle-task]', view).forEach(function (cb) {
      cb.addEventListener('change', function () {
        const id = cb.getAttribute('data-toggle-task');
        S.update(function (d) {
          const t = d.tasks.find(function (x) { return x.id === id; });
          if (t) t.done = cb.checked;
        });
      });
    });
    U.qsa('[data-edit-task]', view).forEach(function (btn) {
      btn.addEventListener('click', function () { editTask(btn.getAttribute('data-edit-task')); });
    });
    U.qsa('[data-delete-task]', view).forEach(function (btn) {
      btn.addEventListener('click', function () {
        const id = btn.getAttribute('data-delete-task');
        UI.confirmBox('确定删除这条任务？', function () {
          S.update(function (d) {
            d.tasks = d.tasks.filter(function (x) { return x.id !== id && x.sourceId !== id; });
          });
          UI.toast('任务已删除');
        });
      });
    });
  }

  WB.pages.plan = { render, quickAdd: addTask, generateRepeats,
    setViewDate: function (d) { viewDate = d; }, getViewDate: function () { return viewDate; } };
})(typeof window !== 'undefined' ? window : globalThis);
