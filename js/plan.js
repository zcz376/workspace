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
    return '<div class="item' + (t.done ? ' done' : '') + '">' +
      '<input type="checkbox" data-toggle-task="' + U.esc(t.id) + '"' + (t.done ? ' checked' : '') + ' aria-label="完成">' +
      '<div class="item-main">' +
      '<div class="item-title">' + U.esc(t.title) + '</div>' +
      '<div class="item-meta">' + tags + '</div></div>' +
      '<span class="item-actions">' +
      '<button type="button" class="btn btn-small" data-edit-task="' + U.esc(t.id) + '">编辑</button>' +
      '<button type="button" class="btn btn-small" data-delete-task="' + U.esc(t.id) + '">删除</button>' +
      '</span></div>';
  }

  function render(view) {
    generateRepeats();
    const all = S.getState().tasks.filter(function (t) { return t.date === viewDate; });
    const list = filterCategory === 'all' ? all : all.filter(function (t) { return t.category === filterCategory; });
    const pending = list.filter(function (t) { return !t.done; });
    const done = list.filter(function (t) { return t.done; });
    const isToday = viewDate === U.today();

    view.innerHTML =
      '<div class="section">' +
      '<div class="page-head">' +
        '<div>' +
          '<h1 class="page-title">今日计划</h1>' +
          '<div class="page-sub">共 ' + all.length + ' 项 · 未完成 ' + pending.length + ' · 已完成 ' + done.length + '</div>' +
        '</div>' +
        '<button type="button" class="btn btn-primary" id="plan-add">+ 新增任务</button>' +
      '</div>' +

      '<div class="toolbar">' +
        '<button type="button" class="btn btn-icon" data-prev aria-label="前一天">' +
          '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M14.5 6l-6 6 6 6"/></svg>' +
        '</button>' +
        '<strong style="font-size:13px;font-weight:500">' + U.esc(U.fmtDate(viewDate, true)) + '</strong>' +
        '<button type="button" class="btn btn-icon" data-next aria-label="后一天">' +
          '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M9.5 6l6 6-6 6"/></svg>' +
        '</button>' +
        (isToday ? '' : '<button type="button" class="btn btn-small" data-today>今天</button>') +
        '<label class="date-pick">' +
          '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="4" y="5" width="16" height="15" rx="2.5"/><path d="M4 10h16M8 3v4M16 3v4"/></svg>' +
          '选日期' +
          '<input type="date" id="plan-date" value="' + U.esc(viewDate) + '" aria-label="选择日期">' +
        '</label>' +
        '<span class="spacer"></span>' +
        '<select id="plan-filter" aria-label="按分类筛选">' +
        [['all', '全部分类'], ['work', '工作'], ['life', '生活'], ['other', '其他']].map(function (pair) {
          return '<option value="' + pair[0] + '"' + (filterCategory === pair[0] ? ' selected' : '') + '>' + pair[1] + '</option>';
        }).join('') + '</select>' +
      '</div>' +

      '<h2 class="section-title">未完成 <span class="card-sub">' + pending.length + ' 项</span></h2>' +
      (pending.length
        ? '<div class="list">' + pending.map(taskRow).join('') + '</div>'
        : UI.emptyState('还没有待办任务，点右上角新增')) +

      (done.length
        ? '<h2 class="section-title" style="margin-top:18px">已完成 <span class="card-sub">' + done.length + ' 项</span></h2>' +
          '<div class="list">' + done.map(taskRow).join('') + '</div>'
        : '<div class="empty" style="margin-top:14px">今天还没有已完成的任务</div>') +
      '</div>';

    const doc = view.ownerDocument;
    doc.querySelector('[data-prev]').addEventListener('click', function () { viewDate = U.shiftDate(viewDate, -1); render(view); });
    doc.querySelector('[data-next]').addEventListener('click', function () { viewDate = U.shiftDate(viewDate, 1); render(view); });
    const todayBtn = doc.querySelector('[data-today]');
    if (todayBtn) todayBtn.addEventListener('click', function () { viewDate = U.today(); render(view); });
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
