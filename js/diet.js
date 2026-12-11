(function (global) {
  'use strict';
  const WB = global.WB || (global.WB = {});
  WB.pages = WB.pages || {};
  const U = WB.utils, S = WB.store, UI = WB.ui;
  let activeTab = 'plan';
  let viewDate = U.today();
  const MEALS = [['breakfast', '早餐', '07:30'], ['lunch', '午餐', '12:00'], ['dinner', '晚餐', '18:30'], ['snack', '加餐', '15:30']];

  function render(view) {
    const d = S.getState();
    view.innerHTML =
      '<div class="section">' +
      '<div class="page-head"><h1 class="page-title">饮食计划</h1>' +
      '<button type="button" class="btn btn-primary" id="diet-add">+ 新饮食记录</button></div>' +
      '<div class="tabs">' +
      '<button type="button" class="tab' + (activeTab === 'plan' ? ' active' : '') + '" data-diet-tab="plan">食谱安排</button>' +
      '<button type="button" class="tab' + (activeTab === 'records' ? ' active' : '') + '" data-diet-tab="records">今日饮食</button>' +
      '</div>' + (activeTab === 'plan' ? renderPlan(d) : renderRecords(d)) + '</div>';
    bind(view);
  }

  function renderPlan(d) {
    return '<div class="card"><div class="card-title">食谱安排 <span class="card-sub">输入即自动保存</span></div>' +
      '<div class="meal-grid">' +
      MEALS.map(function (meal) {
        return '<div class="field"><label>' + meal[1] + ' · ' + meal[2] + '</label>' +
          '<input type="text" data-meal="' + meal[0] + '" value="' + U.esc(d.diet.plan[meal[0]] || '') + '" placeholder="计划吃什么"></div>';
      }).join('') + '</div></div>';
  }

  function renderRecords(d) {
    const records = d.diet.records.filter(function (r) { return r.date === viewDate; });
    return '<div class="toolbar">' +
      '<button type="button" class="btn btn-icon" data-diet-prev aria-label="前一天">' +
        '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M14.5 6l-6 6 6 6"/></svg></button>' +
      '<strong style="font-size:13px;font-weight:500">' + U.fmtDate(viewDate, true) + '</strong>' +
      '<button type="button" class="btn btn-icon" data-diet-next aria-label="后一天">' +
        '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M9.5 6l6 6-6 6"/></svg></button>' +
      '<button type="button" class="btn btn-small" data-diet-today>今天</button>' +
      '<label class="date-pick">' +
        '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="4" y="5" width="16" height="15" rx="2.5"/><path d="M4 10h16M8 3v4M16 3v4"/></svg>' +
        '选日期' +
        '<input type="date" id="diet-date" value="' + U.esc(viewDate) + '" aria-label="选择日期">' +
      '</label>' +
      '</div>' +
      '<div class="list">' + (records.length ? records.map(function (r) {
        return '<div class="item"><div class="item-main"><div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">' +
          UI.statusTag(r.meal === 'breakfast' ? 'life' : (r.meal || '')) +
          '<span>' + U.esc(r.content) + '</span></div>' +
          '<div class="item-meta">' + (r.portion ? U.esc(r.portion) : '') + (r.note ? ' · ' + U.esc(r.note) : '') + '</div></div>' +
          '<span class="item-actions">' +
          '<button type="button" class="btn btn-small" data-diet-edit="' + U.esc(r.id) + '">编辑</button>' +
          '<button type="button" class="btn btn-small" data-diet-del="' + U.esc(r.id) + '">删除</button>' +
          '</span></div>';
      }).join('') : UI.emptyState('这天还没有饮食记录，点右上角新增')) + '</div>';
  }

  function formFields(r) {
    r = r || {};
    return [
      { name: 'date', label: '日期', type: 'date', required: true, value: r.date || viewDate },
      { name: 'meal', label: '时段', type: 'select', value: r.meal || 'breakfast', options: MEALS.map(function (m) { return { value: m[0], label: m[1] }; }) },
      { name: 'content', label: '吃了什么', required: true, value: r.content || '', placeholder: '如 米饭、青菜、鸡蛋' },
      { name: 'portion', label: '份量或热量', value: r.portion || '', placeholder: '如 一碗 / 500 千卡' },
      { name: 'note', label: '备注', type: 'textarea', value: r.note || '' }
    ];
  }

  function openForm(id) {
    const r = id ? S.getState().diet.records.find(function (x) { return x.id === id; }) : null;
    UI.openModal({
      title: r ? '编辑饮食记录' : '新饮食记录', fields: formFields(r),
      onSubmit: function (v) {
        activeTab = 'records';
        viewDate = v.date || viewDate;
        S.update(function (d) {
          if (r) {
            const item = d.diet.records.find(function (x) { return x.id === id; });
            if (item) Object.assign(item, { date: v.date, meal: v.meal, content: v.content.trim(), portion: v.portion, note: v.note });
          } else {
            d.diet.records.push({ id: U.uid(), date: v.date, meal: v.meal,
              content: v.content.trim(), portion: v.portion, note: v.note, createdAt: new Date().toISOString() });
          }
        });
      }
    });
  }

  function bind(view) {
    const doc = view.ownerDocument;
    doc.querySelector('#diet-add').addEventListener('click', function () { openForm(); });
    U.qsa('[data-diet-tab]', view).forEach(function (btn) {
      btn.addEventListener('click', function () { activeTab = btn.getAttribute('data-diet-tab'); render(view); });
    });
    U.qsa('[data-meal]', view).forEach(function (input) {
      input.addEventListener('input', U.debounce(function () {
        const key = input.getAttribute('data-meal');
        const value = input.value;
        S.update(function (d) { d.diet.plan[key] = value; }, 'silent');
      }, 200));
    });
    const prev = doc.querySelector('[data-diet-prev]');
    if (prev) {
      prev.addEventListener('click', function () { viewDate = U.shiftDate(viewDate, -1); render(view); });
      doc.querySelector('[data-diet-next]').addEventListener('click', function () { viewDate = U.shiftDate(viewDate, 1); render(view); });
      doc.querySelector('[data-diet-today]').addEventListener('click', function () { viewDate = U.today(); render(view); });
      const dateInput = doc.querySelector('#diet-date');
      dateInput.addEventListener('change', function () { if (dateInput.value) { viewDate = dateInput.value; render(view); } });
    }
    U.qsa('[data-diet-edit]', view).forEach(function (btn) {
      btn.addEventListener('click', function () { openForm(btn.getAttribute('data-diet-edit')); });
    });
    U.qsa('[data-diet-del]', view).forEach(function (btn) {
      btn.addEventListener('click', function () {
        const id = btn.getAttribute('data-diet-del');
        UI.confirmBox('确定删除这条饮食记录？', function () {
          S.update(function (d) { d.diet.records = d.diet.records.filter(function (r) { return r.id !== id; }); });
        });
      });
    });
  }

  WB.pages.diet = { render, quickAdd: function () { activeTab = 'records'; openForm(); } };
})(typeof window !== 'undefined' ? window : globalThis);
