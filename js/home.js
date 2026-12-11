(function (global) {
  'use strict';
  const WB = global.WB || (global.WB = {});
  WB.pages = WB.pages || {};
  const U = WB.utils, S = WB.store, UI = WB.ui;

  const ICONS = {
    media: '<circle cx="12" cy="12" r="8.5"/><path d="M10.6 9.3l4.6 2.7-4.6 2.7z"/>',
    dev: '<path d="M9 8l-4 4 4 4"/><path d="M15 8l4 4-4 4"/>',
    fitness: '<path d="M4 9v6M7 6.5v11M17 6.5v11M20 9v6M7 12h10"/>',
    diet: '<path d="M3.5 11h17a8.5 8.5 0 0 1-17 0z"/><path d="M9 7.6L12 4l3 3.6"/>',
    fun: '<rect x="3" y="8" width="18" height="9" rx="4.5"/><path d="M8 11v3M6.5 12.5h3M16 12.2h.01M18 13.6h.01"/>',
    plan: '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M8.5 12.2l2.3 2.2 4.7-5"/>'
  };

  function icon(key, size) {
    return '<svg width="' + (size || 13) + '" height="' + (size || 13) + '" viewBox="0 0 24 24" fill="none" ' +
      'stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + ICONS[key] + '</svg>';
  }

  function todayTasks() {
    const t = U.today();
    return S.getState().tasks.filter(function (x) { return x.date === t; });
  }

  function greeting() {
    const h = new Date().getHours();
    if (h < 6) return '夜深了';
    if (h < 11) return '早上好';
    if (h < 13) return '中午好';
    if (h < 18) return '下午好';
    return '晚上好';
  }

  function summaries() {
    const d = S.getState();
    const t = U.today();
    const now = Date.now();
    const media = d.media.find(function (x) { return x.status === 'scheduled'; }) || d.media[d.media.length - 1];
    const dev = d.devTasks.find(function (x) { return x.status === 'doing'; }) || d.devTasks[d.devTasks.length - 1];
    const fit = d.fitness.records.find(function (x) { return x.date === t; });
    const day = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'][new Date(t + 'T00:00:00').getDay()];
    const fitPlan = d.fitness.weeklyPlan[day];
    const diet = d.diet.records.find(function (x) { return x.date === t; });
    const fun = d.fun.wishlist[d.fun.wishlist.length - 1] || d.fun.played[d.fun.played.length - 1];
    const pending = todayTasks().filter(function (x) { return !x.done; }).length;
    const doing = d.devTasks.filter(function (x) { return x.status === 'doing'; }).length;
    const weekAgo = new Date(now - 7 * 86400000).toISOString().slice(0, 10);
    const weekPosts = d.media.filter(function (x) { return x.status === 'published' && (x.publishDate || '') >= weekAgo; }).length;
    const waitMedia = d.media.filter(function (x) { return x.status !== 'published'; }).length;
    return [
      { route: '/media', key: 'media', label: '自媒体',
        value: media ? media.title : '暂无选题',
        meta: waitMedia ? waitMedia + ' 个待发布 · 本周已发 ' + weekPosts : '本周已发 ' + weekPosts },
      { route: '/dev', key: 'dev', label: '开发工作',
        value: dev ? dev.title : '暂无任务',
        meta: doing ? doing + ' 个进行中' : '暂无进行中的任务' },
      { route: '/fitness', key: 'fitness', label: '健身计划',
        value: fit ? fit.exercise : (fitPlan ? '今天：' + fitPlan : '今天没有安排'),
        meta: '连续打卡 ' + U.streak(d.fitness.checkins) + ' 天' },
      { route: '/diet', key: 'diet', label: '饮食计划',
        value: diet ? diet.content : '暂无饮食记录',
        meta: diet && diet.meal ? '今日已记 1 餐' : '今天还没记录' },
      { route: '/fun', key: 'fun', label: '游戏与娱乐',
        value: fun ? fun.title : '清单还是空的',
        meta: '想玩 ' + d.fun.wishlist.length + ' · 已玩 ' + d.fun.played.length },
      { route: '/plan', key: 'plan', label: '今日计划',
        value: pending ? '还有 ' + pending + ' 项待办' : '今天的任务都完成了',
        meta: '共 ' + todayTasks().length + ' 项任务' }
    ];
  }

  function ring(done, total) {
    const c = 94.25;
    const ratio = total ? Math.min(1, done / total) : 0;
    const dash = (c * ratio).toFixed(1) + ' ' + c;
    return '<svg width="30" height="30" viewBox="0 0 36 36" aria-hidden="true">' +
      '<circle cx="18" cy="18" r="15" fill="none" stroke="var(--border)" stroke-width="3"></circle>' +
      '<circle cx="18" cy="18" r="15" fill="none" stroke="var(--accent)" stroke-width="3" ' +
      'stroke-linecap="round" stroke-dasharray="' + dash + '" transform="rotate(-90 18 18)"></circle></svg>';
  }

  function taskRow(t) {
    return '<div class="item">' +
      '<input type="checkbox" data-home-toggle="' + U.esc(t.id) + '"' + (t.done ? ' checked' : '') + ' aria-label="完成">' +
      '<div class="item-main">' +
      '<div class="item-title">' + U.esc(t.title) + '</div>' +
      '<div class="item-meta">' +
      UI.statusTag(t.priority || 'medium') +
      (t.category ? UI.statusTag(t.category) : '') +
      '</div></div></div>';
  }

  function render(view) {
    const d = S.getState();
    const tasks = todayTasks();
    const pending = tasks.filter(function (x) { return !x.done; });
    const doneCount = tasks.length - pending.length;
    const memos = U.sortByTime(d.memos).slice(0, 5);
    const shown = pending.concat(tasks.filter(function (x) { return x.done; })).slice(0, 6);

    view.innerHTML =
      '<div class="section">' +
      '<div class="home-hero">' +
        '<div style="min-width:0">' +
          '<div class="eyebrow">首页总览</div>' +
          '<div class="greet">' + greeting() + '，今天' +
            (tasks.length ? '有 ' + tasks.length + ' 件事' : '还没有安排') + '</div>' +
        '</div>' +
        '<div class="spacer"></div>' +
        '<div class="ring-wrap">' + ring(doneCount, tasks.length) +
          '<div class="ring-meta"><div class="k">已完成</div>' +
          '<div class="v">' + doneCount + ' / ' + tasks.length + '</div></div>' +
        '</div>' +
      '</div>' +

      '<div class="home-cols">' +
        '<div class="home-col-main">' +
          '<div class="card">' +
            '<div class="card-title">今日计划 <span class="card-sub">未完成 ' + pending.length + ' 项</span>' +
              '<span class="spacer"></span>' +
              '<button type="button" class="btn btn-small" id="home-plan-more">查看全部</button>' +
            '</div>' +
            '<div class="list">' + (shown.length ? shown.map(taskRow).join('')
              : UI.emptyState('今天还没有任务，点右上角「快速添加」开始')) + '</div>' +
          '</div>' +
        '</div>' +

        '<div class="home-col-side">' +
          '<div class="card">' +
            '<div class="card-title">快速备忘 <span class="card-sub">' + d.memos.length + ' 条</span></div>' +
            '<div class="memo-input">' +
              '<input type="text" id="memo-input" placeholder="记点什么…" aria-label="快速备忘">' +
              '<button type="button" class="btn btn-primary" id="memo-add">记录</button>' +
            '</div>' +
            '<div class="list" style="margin-top:4px">' + (memos.length ? memos.map(function (m) {
              return '<div class="item" style="padding:8px 2px;gap:8px">' +
                '<div class="item-main"><div style="font-size:12.5px;line-height:1.5">' + U.esc(m.text) + '</div>' +
                '<div class="item-meta">' + U.esc(m.createdAt ? m.createdAt.slice(5, 16).replace('T', ' ') : '') + '</div></div>' +
                '<span class="item-actions"><button type="button" class="btn btn-small" data-memo-del="' + U.esc(m.id) + '">删除</button></span></div>';
            }).join('') : UI.emptyState('还没有备忘，输入后回车即可记录')) + '</div>' +
          '</div>' +
        '</div>' +
      '</div>' +

      '<h2 class="section-title" style="margin-top:22px">模块速览 <span class="card-sub">点击卡片进入对应模块</span></h2>' +
      '<div class="grid-cards">' + summaries().map(function (s) {
        return '<div class="sum-card" data-goto="' + s.route + '" role="button" tabindex="0">' +
          '<span class="sum-icon">' + icon(s.key) + '</span>' +
          '<span class="sum-body">' +
            '<span class="sum-label">' + U.esc(s.label) + '</span>' +
            '<div class="sum-value">' + U.esc(s.value) + '</div>' +
            '<div class="sum-meta">' + U.esc(s.meta) + '</div>' +
          '</span></div>';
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
      S.update(function (state) {
        state.memos.push({ id: U.uid(), text: value, createdAt: new Date().toISOString() });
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
          S.update(function (state) { state.memos = state.memos.filter(function (m) { return m.id !== id; }); });
        });
      });
    });
    U.qsa('[data-home-toggle]', view).forEach(function (cb) {
      cb.addEventListener('change', function () {
        const id = cb.getAttribute('data-home-toggle');
        S.update(function (state) {
          const t = state.tasks.find(function (x) { return x.id === id; });
          if (t) t.done = cb.checked;
        });
      });
    });
  }

  WB.pages.home = { render };
})(typeof window !== 'undefined' ? window : globalThis);
