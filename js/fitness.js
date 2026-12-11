(function (global) {
  'use strict';
  const WB = global.WB || (global.WB = {});
  WB.pages = WB.pages || {};
  const U = WB.utils, S = WB.store, UI = WB.ui;
  let activeTab = 'week';
  const DAYS = [['mon', '周一'], ['tue', '周二'], ['wed', '周三'], ['thu', '周四'], ['fri', '周五'], ['sat', '周六'], ['sun', '周日']];

  function weekDates() {
    const today = new Date(U.today() + 'T00:00:00');
    const day = today.getDay();
    const mondayOffset = (day === 0 ? -6 : 1 - day);
    const monday = new Date(today);
    monday.setDate(today.getDate() + mondayOffset);
    const map = {};
    DAYS.forEach(function (entry, i) {
      const d = new Date(monday);
      d.setDate(monday.getDate() + i);
      map[entry[0]] = U.dateKey(d);
    });
    return map;
  }

  function ensureWeekDates() {
    const fresh = weekDates();
    const stored = S.getState().fitness.weekDates || {};
    const isSameWeek = stored.mon === fresh.mon;
    if (!isSameWeek) S.update(function (d) { d.fitness.weekDates = fresh; }, 'silent');
    return fresh;
  }

  function planRecordKey(dayKey) { return 'plan:' + weekDates()[dayKey]; }

  function togglePlanDone(dayKey, done) {
    const dates = ensureWeekDates();
    const date = dates[dayKey];
    const plan = S.getState().fitness.weeklyPlan[dayKey] || '';
    if (done && !plan.trim()) {
      UI.toast('请先填写该日训练内容');
      return;
    }
    activeTab = 'week';
    S.update(function (d) {
      d.fitness.weekDone[dayKey] = !!done;
      d.fitness.records = d.fitness.records.filter(function (r) { return r.planKey !== planRecordKey(dayKey); });
      if (done) {
        d.fitness.records.push({
          id: U.uid(), date: date, exercise: plan.trim(), sets: '', reps: '',
          weightOrDuration: '', note: '由本周安排同步', planKey: planRecordKey(dayKey),
          createdAt: new Date().toISOString()
        });
        if (d.fitness.checkins.indexOf(date) < 0) d.fitness.checkins.push(date);
      } else {
        const i = d.fitness.checkins.indexOf(date);
        if (i >= 0) d.fitness.checkins.splice(i, 1);
      }
    });
    UI.toast(done ? '已同步到训练记录与打卡' : '已取消完成状态');
  }

  function recordFields(r) {
    r = r || {};
    return [
      { name: 'date', label: '日期', type: 'date', required: true, value: r.date || U.today() },
      { name: 'exercise', label: '训练动作/项目', required: true, value: r.exercise || '', placeholder: '如 卧推 / 跑步 5 公里' },
      { name: 'sets', label: '组数', value: r.sets || '' },
      { name: 'reps', label: '每组次数', value: r.reps || '' },
      { name: 'weightOrDuration', label: '重量或时长', value: r.weightOrDuration || '', placeholder: '如 60kg / 30 分钟' },
      { name: 'note', label: '备注', type: 'textarea', value: r.note || '' }
    ];
  }

  function render(view) {
    ensureWeekDates();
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
    if (activeTab === 'week') return renderWeek(d);
    if (activeTab === 'records') return renderRecords(d);
    return renderCheckin(d);
  }

  function renderWeek(d) {
    const dates = d.fitness.weekDates || weekDates();
    return '<div class="card"><h3>本周训练安排（输入自动保存，完成后同步到记录与打卡）</h3>' +
      '<table class="week-table"><thead><tr><th>星期</th><th>训练内容</th><th>日期</th><th>状态</th></tr></thead><tbody>' +
      DAYS.map(function (day) {
        const done = !!d.fitness.weekDone[day[0]];
        return '<tr><th>' + day[1] + '</th>' +
          '<td><input type="text" data-week="' + day[0] + '" value="' + U.esc(d.fitness.weeklyPlan[day[0]] || '') + '" placeholder="填当天训练内容"></td>' +
          '<td class="card-sub">' + U.esc(dates[day[0]] || '') + '</td>' +
          '<td><span class="seg">' +
          '<button type="button" class="seg-btn' + (done ? ' on is-done' : '') + '" data-plan-done="' + day[0] + '">完成</button>' +
          '<button type="button" class="seg-btn' + (!done ? ' on' : '') + '" data-plan-undone="' + day[0] + '">未完成</button>' +
          '</span></td></tr>';
      }).join('') + '</tbody></table></div>';
  }

  function recordsChart(records) {
    const byExercise = {};
    records.forEach(function (r) {
      const name = r.exercise || '未命名';
      byExercise[name] = (byExercise[name] || 0) + 1;
    });
    const data = Object.keys(byExercise).map(function (name) { return { label: name, value: byExercise[name] }; })
      .sort(function (a, b) { return b.value - a.value; }).slice(0, 8);
    if (!data.length) return '';
    return '<div class="card"><div class="card-title">训练项目次数统计 <span class="card-sub">各动作训练次数</span></div>' +
      WB.chart.summary(data) +
      WB.chart.horizontalBar(data, { height: Math.max(120, data.length * 34 + 40) }) + '</div>';
  }

  function renderRecords(d) {
    const records = U.sortByTime(d.fitness.records);
    return recordsChart(d.fitness.records) +
      '<div class="list" style="margin-top:14px">' + (records.length ? records.map(function (r) {
        return '<div class="item"><div style="flex:1"><div>' + U.esc(r.exercise) + (r.planKey ? ' <span class="tag tag-blue">安排同步</span>' : '') + '</div>' +
          '<div class="item-meta">' + U.esc(r.date) + (r.sets ? ' · ' + U.esc(r.sets) + '组' : '') +
          (r.reps ? ' × ' + U.esc(r.reps) : '') + (r.weightOrDuration ? ' · ' + U.esc(r.weightOrDuration) : '') + '</div>' +
          (r.note ? '<div class="item-meta">' + U.esc(r.note) + '</div>' : '') + '</div>' +
          '<button type="button" class="btn" data-fit-edit="' + U.esc(r.id) + '">编辑</button> ' +
          '<button type="button" class="btn" data-fit-del="' + U.esc(r.id) + '">删除</button></div>';
      }).join('') : UI.emptyState('还没有训练记录，点“新训练记录”添加')) + '</div>';
  }

  function checkinChart(checkins) {
    const set = new Set(checkins);
    const data = [];
    const cursor = new Date(U.today() + 'T00:00:00');
    for (let i = 13; i >= 0; i--) {
      const d = new Date(cursor);
      d.setDate(cursor.getDate() - i);
      const key = U.dateKey(d);
      data.push({ label: U.fmtDate(key), value: set.has(key) ? 1 : 0 });
    }
    const checkedDays = data.filter(function (x) { return x.value > 0; }).length;
    return '<div class="card"><div class="card-title">近 14 天打卡 <span class="card-sub">打卡 ' + checkedDays + ' / 14 天</span></div>' +
      WB.chart.horizontalBar(data, { height: 14 * 26 + 40, labelWidth: 70 }) + '</div>';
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
      '<div class="calendar">' + cells + '</div></div>' +
      '<div style="margin-top:14px">' + checkinChart(d.fitness.checkins) + '</div>';
  }

  function dateFrom(year, month, day) {
    return year + '-' + U.pad(month + 1) + '-' + U.pad(day);
  }

  function openForm(id) {
    const r = id ? S.getState().fitness.records.find(function (x) { return x.id === id; }) : null;
    UI.openModal({
      title: r ? '编辑训练记录' : '新训练记录', fields: recordFields(r),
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
    U.qsa('[data-plan-done]', view).forEach(function (btn) {
      btn.addEventListener('click', function () { togglePlanDone(btn.getAttribute('data-plan-done'), true); });
    });
    U.qsa('[data-plan-undone]', view).forEach(function (btn) {
      btn.addEventListener('click', function () { togglePlanDone(btn.getAttribute('data-plan-undone'), false); });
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

  WB.pages.fitness = { render, quickAdd: function () { activeTab = 'records'; openForm(); }, togglePlanDone, weekDates };
})(typeof window !== 'undefined' ? window : globalThis);
