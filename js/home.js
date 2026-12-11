(function (global) {
  'use strict';
  const WB = global.WB || (global.WB = {});
  WB.pages = WB.pages || {};
  const U = WB.utils, S = WB.store, UI = WB.ui;

  function todayTasks() {
    const t = U.today();
    return S.getState().tasks.filter(function (x) { return x.date === t; });
  }

  function summaries() {
    const d = S.getState();
    const t = U.today();
    const media = d.media.find(function (x) { return x.status === 'scheduled'; }) || d.media[d.media.length - 1];
    const dev = d.devTasks.find(function (x) { return x.status === 'doing'; }) || d.devTasks[d.devTasks.length - 1];
    const fit = d.fitness.records.find(function (x) { return x.date === t; });
    const day = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'][new Date(t + 'T00:00:00').getDay()];
    const fitPlan = d.fitness.weeklyPlan[day];
    const diet = d.diet.records.find(function (x) { return x.date === t; });
    const fun = d.fun.wishlist[d.fun.wishlist.length - 1] || d.fun.played[d.fun.played.length - 1];
    return [
      { route: '/media', label: '自媒体', value: media ? (media.title + (media.status === 'scheduled' ? ' · 待发布' : '')) : '暂无选题' },
      { route: '/dev', label: '开发工作', value: dev ? (dev.title + (dev.status === 'doing' ? ' · 进行中' : '')) : '暂无任务' },
      { route: '/fitness', label: '健身计划', value: fit ? (fit.exercise + ' · 已训练') : (fitPlan ? '今日：' + fitPlan : '暂无安排') },
      { route: '/diet', label: '饮食计划', value: diet ? diet.content : '暂无记录' },
      { route: '/fun', label: '游戏与娱乐', value: fun ? fun.title : '暂无清单' },
      { route: '/plan', label: '今日计划', value: todayTasks().filter(function (x) { return !x.done; }).length + ' 项待办' }
    ];
  }

  function render(view) {
    const d = S.getState();
    const tasks = todayTasks();
    const pending = tasks.filter(function (x) { return !x.done; });
    const memos = U.sortByTime(d.memos).slice(0, 8);

    view.innerHTML =
      '<div class="section">' +
      '<div class="page-head"><h1 class="page-title">首页总览</h1><span class="card-sub">' + U.fmtDate(U.today(), true) + '</span></div>' +
      '<div class="grid grid-2">' +
      '<div class="card"><h2 class="card-title">今日计划 <span class="card-sub">未完成 ' + pending.length + ' 项</span><span class="spacer"></span><button type="button" class="btn btn-small" id="home-plan-more">查看全部</button></h2>' +
      '<div class="list">' + (tasks.length ? tasks.slice(0, 6).map(function (t) {
        return '<div class="item">' +
          '<input type="checkbox" data-home-toggle="' + U.esc(t.id) + '"' + (t.done ? ' checked' : '') + '>' +
          '<div style="flex:1">' + (t.done ? '<s>' + U.esc(t.title) + '</s>' : U.esc(t.title)) + '</div>' +
          '<span class="card-sub">' + U.esc({ high: '高', medium: '中', low: '低' }[t.priority] || '中') + '</span></div>';
      }).join('') : UI.emptyState('今天还没有任务，去今日计划添加')) + '</div></div>' +
      '<div class="card"><h2 class="card-title">快速备忘</h2>' +
      '<div class="row"><input type="text" id="memo-input" placeholder="随手记一笔，回车保存" style="flex:1">' +
      '<button type="button" class="btn btn-primary" id="memo-add">添加</button></div>' +
      '<div class="list" style="margin-top:12px">' + (memos.length ? memos.map(function (m) {
        return '<div class="item"><div style="flex:1">' + U.esc(m.text) + '<div class="item-meta">' + U.esc(m.createdAt ? m.createdAt.slice(0, 16).replace('T', ' ') : '') + '</div></div>' +
          '<button type="button" class="btn" data-memo-del="' + U.esc(m.id) + '">删除</button></div>';
      }).join('') : UI.emptyState('还没有备忘，输入框回车即可记录')) + '</div></div>' +
      '</div>' +
      '<h2 class="section-title" style="margin-top:24px">模块摘要</h2>' +
      '<div class="grid-cards">' + summaries().map(function (s) {
        return '<div class="card clickable" data-goto="' + s.route + '"><h3>' + U.esc(s.label) + '</h3><p>' + U.esc(s.value) + '</p></div>';
      }).join('') + '</div>' +
      '</div>';

    const doc = view.ownerDocument;
    doc.querySelector('#home-plan-more').addEventListener('click', function () { WB.router.navigate('/plan'); });
    U.qsa('[data-goto]', view).forEach(function (card) {
      card.addEventListener('click', function () { WB.router.navigate(card.getAttribute('data-goto')); });
    });

    const input = doc.querySelector('#memo-input');
    function addMemo() {
      const value = input.value.trim();
      if (!value) return;
      S.update(function (d) {
        d.memos.push({ id: U.uid(), text: value, createdAt: new Date().toISOString() });
      });
      input.value = '';
      UI.toast('备忘已记录');
    }
    doc.querySelector('#memo-add').addEventListener('click', addMemo);
    input.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); addMemo(); } });
    U.qsa('[data-memo-del]', view).forEach(function (btn) {
      btn.addEventListener('click', function () {
        const id = btn.getAttribute('data-memo-del');
        UI.confirmBox('确定删除这条备忘？', function () {
          S.update(function (d) { d.memos = d.memos.filter(function (m) { return m.id !== id; }); });
        });
      });
    });
    U.qsa('[data-home-toggle]', view).forEach(function (cb) {
      cb.addEventListener('change', function () {
        const id = cb.getAttribute('data-home-toggle');
        S.update(function (d) {
          const t = d.tasks.find(function (x) { return x.id === id; });
          if (t) t.done = cb.checked;
        });
      });
    });
  }

  WB.pages.home = { render };
})(typeof window !== 'undefined' ? window : globalThis);
