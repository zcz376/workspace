(function (global) {
  'use strict';
  const WB = global.WB || (global.WB = {});
  WB.pages = WB.pages || {};
  const U = WB.utils, S = WB.store, UI = WB.ui;
  let activeTab = 'week';
  const DAYS = [['mon', '周一'], ['tue', '周二'], ['wed', '周三'], ['thu', '周四'], ['fri', '周五'], ['sat', '周六'], ['sun', '周日']];

  function recordFields(r) {
    r = r || {};
    const planToday = (function () {
      const key = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'][new Date((r.date || U.today()) + 'T00:00:00').getDay()];
      return S.getState().fitness.weeklyPlan[key] || '';
    })();
    return [
      { name: 'date', label: '日期', type: 'date', required: true, value: r.date || U.today() },
      { name: 'exercise', label: '训练动作/项目', required: true, value: r.exercise || '', placeholder: '如 卧推 / 跑步 5 公里',
        description: planToday },
      { name: 'sets', label: '组数', value: r.sets || '' },
      { name: 'reps', label: '每组次数', value: r.reps || '' },
      { name: 'weightOrDuration', label: '重量或时长', value: r.weightOrDuration || '', placeholder: '如 60kg / 30 分钟' },
      { name: 'note', label: '备注', type: 'textarea', value: r.note || '' }
    ];
  }

  function render(view) {
    const d = S.getState();
    view.innerHTML =
      '<div class="section">' +
      '<div class="page-head"><h1 class="page-title">健身计划</h1>' +
      '<button type="button" class="btn btn-primary" id="fit-add">+ 新训练记录</button></div>' +
      '<div class="tabs">' +
      '<button type="button" class="tab' + (activeTab === 'week' ? ' active' : '') + '" data-fit-tab="week">本周安排</button>' +
      '<button type="button" class="tab' + (activeTab === 'records' ? ' active' : '') + '" data-fit-tab="records">训练记录</button>' +
      '<button type="button" class="tab' + (activeTab === 'checkin' ? ' active' : '') + '" data-fit-tab="checkin">打卡</button>' +
      '</div>' + renderTab(view, d) + '</div>';
    bind(view);
  }

  function renderTab(view, d) {
    if (activeTab === 'week') {
      return '<div class="card"><h3>本周训练安排（输入自动保存）</h3>' +
        '<table class="week-table"><tbody>' + DAYS.map(function (day) {
          return '<tr><th>' + day[1] + '</th><td><input type="text" data-week="' + day[0] + '" value="' + U.esc(d.fitness.weeklyPlan[day[0]] || '') + '" placeholder="填当天训练内容"></td></tr>';
        }).join('') + '</tbody></table></div>';
    }
    if (activeTab === 'records') {
      const records = U.sortByTime(d.fitness.records);
      return '<div class="list">' + (records.length ? records.map(function (r) {
        return '<div class="item"><div style="flex:1"><div>' + U.esc(r.exercise) + '</div>' +
          '<div class="item-meta">' + U.esc(r.date) + (r.sets ? ' · ' + U.esc(r.sets) + '组' : '') +
          (r.reps ? ' × ' + U.esc(r.reps) : '') + (r.weightOrDuration ? ' · ' + U.esc(r.weightOrDuration) : '') + '</div>' +
          (r.note ? '<div class="item-meta">' + U.esc(r.note) + '</div>' : '') + '</div>' +
          '<button type="button" class="btn" data-fit-edit="' + U.esc(r.id) + '">编辑</button> ' +
          '<button type="button" class="btn" data-fit-del="' + U.esc(r.id) + '">删除</button></div>';
      }).join('') : UI.emptyState('还没有训练记录，点“新训练记录”添加')) + '</div>';
    }
    return renderCheckin(d);
  }

  function renderCheckin(d) {
    const today = U.today();
    const first = new Date(today + 'T00:00:00');
    const year = first.getFullYear(), month = first.getMonth();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const firstWeekday = new Date(year, month, 1).getDay();
    const checked = new Set(d.fitness.checkins);
    let cells = '';
    for (let i = 0; i < firstWeekday; i++) cells += '<div class="calendar-day blank"></div>';
    for (let day = 1; day <= daysInMonth; day++) {
      const key = dateFrom(year, month, day);
      cells += '<div class="calendar-day' + (checked.has(key) ? ' checked' : '') + '" data-checkin="' + key + '">' +
        day + (checked.has(key) ? '<small>已练</small>' : '') + '</div>';
    }
    return '<div class="card"><h3>连续打卡 ' + U.streak(d.fitness.checkins) + ' 天</h3>' +
      '<p class="card-sub">点击日期打卡或取消</p>' +
      '<div class="calendar">' + cells + '</div></div>';
  }

  function dateFrom(year, month, day) {
    return year + '-' + U.pad(month + 1) + '-' + U.pad(day);
  }

  function openForm(id) {
    const r = id ? S.getState().fitness.records.find(function (x) { return x.id === id; }) : null;
    const fields = recordFields(r);
    let usePlan = false;
    UI.openModal({
      title: r ? '编辑训练记录' : '新训练记录',
      body: r ? '' : '<p class="card-sub">当前日期安排：<span id="plan-hint">' +
        U.esc((function () {
          const key = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'][new Date(U.today() + 'T00:00:00').getDay()];
          return S.getState().fitness.weeklyPlan[key] || '未安排';
        })()) + '</span> <button type="button" id="use-plan" class="btn btn-small">带入当天安排</button></p>',
      fields: fields,
      onOpen: function (root) {
        const btn = root.querySelector('#use-plan');
        if (btn) btn.addEventListener('click', function () {
          const key = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'][new Date(U.today() + 'T00:00:00').getDay()];
          const plan = S.getState().fitness.weeklyPlan[key];
          if (plan) root.querySelector('#modal-form [name="exercise"]').value = plan;
          usePlan = true;
        });
      },
      onSubmit: function (v) {
        S.update(function (d) {
          if (r) {
            const item = d.fitness.records.find(function (x) { return x.id === id; });
            if (item) Object.assign(item, {
              date: v.date, exercise: v.exercise.trim(), sets: v.sets, reps: v.reps,
              weightOrDuration: v.weightOrDuration, note: v.note
            });
          } else {
            d.fitness.records.push({
              id: U.uid(), date: v.date, exercise: v.exercise.trim(), sets: v.sets, reps: v.reps,
              weightOrDuration: v.weightOrDuration, note: v.note, createdAt: new Date().toISOString()
            });
            if (d.fitness.checkins.indexOf(v.date) < 0) d.fitness.checkins.push(v.date);
          }
        });
        activeTab = 'records';
      }
    });
  }

  function bind(view) {
    const doc = view.ownerDocument;
    doc.querySelector('#fit-add').addEventListener('click', function () { openForm(); });
    U.qsa('[data-fit-tab]', view).forEach(function (btn) {
      btn.addEventListener('click', function () { activeTab = btn.getAttribute('data-fit-tab'); render(view); });
    });
    U.qsa('[data-week]', view).forEach(function (input) {
      input.addEventListener('input', U.debounce(function () {
        const key = input.getAttribute('data-week');
        const value = input.value;
        S.update(function (d) { d.fitness.weeklyPlan[key] = value; }, 'silent');
      }, 200));
    });
    U.qsa('[data-fit-edit]', view).forEach(function (btn) {
      btn.addEventListener('click', function () { openForm(btn.getAttribute('data-fit-edit')); });
    });
    U.qsa('[data-fit-del]', view).forEach(function (btn) {
      btn.addEventListener('click', function () {
        const id = btn.getAttribute('data-fit-del');
        UI.confirmBox('确定删除这条训练记录？', function () {
          S.update(function (d) { d.fitness.records = d.fitness.records.filter(function (r) { return r.id !== id; }); });
        });
      });
    });
    U.qsa('[data-checkin]', view).forEach(function (cell) {
      cell.addEventListener('click', function () {
        const key = cell.getAttribute('data-checkin');
        S.update(function (d) {
          const i = d.fitness.checkins.indexOf(key);
          if (i >= 0) d.fitness.checkins.splice(i, 1); else d.fitness.checkins.push(key);
        });
      });
    });
  }

  WB.pages.fitness = { render, quickAdd: function () { activeTab = 'records'; openForm(); } };
})(typeof window !== 'undefined' ? window : globalThis);
