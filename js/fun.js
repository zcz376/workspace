(function (global) {
  'use strict';
  const WB = global.WB || (global.WB = {});
  WB.pages = WB.pages || {};
  const U = WB.utils, S = WB.store, UI = WB.ui;
  let activeTab = 'wishlist';
  let filterType = 'all';
  const TYPES = [['game', '游戏'], ['movie', '影视'], ['book', '书']];

  function render(view) {
    const d = S.getState();
    view.innerHTML =
      '<div class="section">' +
      '<div class="page-head"><h1 class="page-title">游戏与娱乐</h1>' +
      '<button type="button" class="btn btn-primary" id="fun-add">+ 新条目</button></div>' +
      '<div class="tabs">' +
      '<button type="button" class="tab' + (activeTab === 'wishlist' ? ' active' : '') + '" data-fun-tab="wishlist">想玩清单</button>' +
      '<button type="button" class="tab' + (activeTab === 'played' ? ' active' : '') + '" data-fun-tab="played">已玩记录</button>' +
      '</div>' +
      '<div class="toolbar"><span class="spacer"></span><select id="fun-filter">' +
      [['all', '全部类型']].concat(TYPES).map(function (t) {
        return '<option value="' + t[0] + '"' + (filterType === t[0] ? ' selected' : '') + '>' + t[1] + '</option>';
      }).join('') + '</select></div>' +
      (activeTab === 'wishlist' ? renderWishlist(d) : renderPlayed(d)) + '</div>';
    bind(view);
  }

  function renderWishlist(d) {
    const items = U.sortByTime(d.fun.wishlist).filter(function (x) { return filterType === 'all' || x.type === filterType; });
    return '<div class="list">' + (items.length ? items.map(function (x) {
      return '<div class="item"><div style="flex:1"><div>' + U.esc(x.title) + '</div>' +
        '<div class="item-meta">' + UI.statusTag(x.type || 'game') + UI.statusTag(x.priority || 'low') +
        (x.reason ? ' · ' + U.esc(x.reason) : '') + '</div></div>' +
        '<button type="button" class="btn btn-primary btn-small" data-fun-finish="' + U.esc(x.id) + '">标记完成</button> ' +
        '<button type="button" class="btn" data-fun-edit="' + U.esc(x.id) + '">编辑</button> ' +
        '<button type="button" class="btn" data-fun-del="' + U.esc(x.id) + '">删除</button></div>';
    }).join('') : UI.emptyState('想玩清单是空的，点“新条目”添加')) + '</div>';
  }

  function renderPlayed(d) {
    const items = U.sortByTime(d.fun.played).filter(function (x) { return filterType === 'all' || x.type === filterType; });
    return '<div class="list">' + (items.length ? items.map(function (x) {
      return '<div class="item"><div style="flex:1"><div>' + U.esc(x.title) + '</div>' +
        '<div class="item-meta">' + UI.statusTag(x.type || 'game') +
        '<span class="stars">' + '★'.repeat(U.safeNumber(x.rating, 0)) + '</span>' +
        (x.hours ? ' · ' + U.esc(x.hours) + ' 小时' : '') + '</div>' +
        (x.note ? '<div class="item-meta">' + U.esc(x.note) + '</div>' : '') + '</div>' +
        '<button type="button" class="btn" data-fun-del="' + U.esc(x.id) + '">删除</button></div>';
    }).join('') : UI.emptyState('还没有已玩记录，把想玩条目标记完成试试')) + '</div>';
  }

  function wishFields(x) {
    x = x || {};
    return [
      { name: 'title', label: '名称', required: true, value: x.title || '', placeholder: '游戏 / 影视 / 书的名称' },
      { name: 'type', label: '类型', type: 'select', value: x.type || 'game', options: TYPES.map(function (t) { return { value: t[0], label: t[1] }; }) },
      { name: 'reason', label: '想玩原因', value: x.reason || '' },
      { name: 'priority', label: '优先级', type: 'select', value: x.priority || 'medium', options: [
        { value: 'high', label: '高' }, { value: 'medium', label: '中' }, { value: 'low', label: '低' }] }
    ];
  }

  function openForm(id) {
    const x = id ? S.getState().fun.wishlist.find(function (i) { return i.id === id; }) : null;
    UI.openModal({
      title: x ? '编辑条目' : '新条目', fields: wishFields(x),
      onSubmit: function (v) {
        S.update(function (d) {
          if (x) {
            const item = d.fun.wishlist.find(function (i) { return i.id === id; });
            if (item) Object.assign(item, { title: v.title.trim(), type: v.type, reason: v.reason, priority: v.priority });
          } else {
            d.fun.wishlist.push({ id: U.uid(), title: v.title.trim(), type: v.type,
              reason: v.reason, priority: v.priority, createdAt: new Date().toISOString() });
          }
        });
        activeTab = 'wishlist';
      }
    });
  }

  function openFinish(id) {
    const x = S.getState().fun.wishlist.find(function (i) { return i.id === id; });
    if (!x) return;
    UI.openModal({
      title: '标记完成 · ' + x.title,
      fields: [
        { name: 'rating', label: '评分', type: 'stars', value: 5 },
        { name: 'hours', label: '用时（小时）', type: 'number', min: '0', step: '0.5', value: '' },
        { name: 'note', label: '感想', type: 'textarea', value: '' }
      ],
      onSubmit: function (v) {
        activeTab = 'played';
        S.update(function (d) {
          const idx = d.fun.wishlist.findIndex(function (i) { return i.id === id; });
          if (idx >= 0) {
            const item = d.fun.wishlist[idx];
            d.fun.played.push({ id: U.uid(), title: item.title, type: item.type,
              rating: U.safeNumber(v.rating, 5), hours: v.hours, note: v.note,
              finishedAt: new Date().toISOString(), createdAt: new Date().toISOString() });
            d.fun.wishlist.splice(idx, 1);
          }
        });
      }
    });
  }

  function bind(view) {
    const doc = view.ownerDocument;
    doc.querySelector('#fun-add').addEventListener('click', function () { openForm(); });
    U.qsa('[data-fun-tab]', view).forEach(function (btn) {
      btn.addEventListener('click', function () { activeTab = btn.getAttribute('data-fun-tab'); render(view); });
    });
    const filter = doc.querySelector('#fun-filter');
    filter.addEventListener('change', function () { filterType = filter.value; render(view); });
    U.qsa('[data-fun-edit]', view).forEach(function (btn) {
      btn.addEventListener('click', function () { openForm(btn.getAttribute('data-fun-edit')); });
    });
    U.qsa('[data-fun-finish]', view).forEach(function (btn) {
      btn.addEventListener('click', function () { openFinish(btn.getAttribute('data-fun-finish')); });
    });
    U.qsa('[data-fun-del]', view).forEach(function (btn) {
      btn.addEventListener('click', function () {
        const id = btn.getAttribute('data-fun-del');
        UI.confirmBox('确定删除这个条目？', function () {
          S.update(function (d) {
            d.fun.wishlist = d.fun.wishlist.filter(function (i) { return i.id !== id; });
            d.fun.played = d.fun.played.filter(function (i) { return i.id !== id; });
          });
        });
      });
    });
  }

  WB.pages.fun = { render, quickAdd: function () { activeTab = 'wishlist'; openForm(); } };
})(typeof window !== 'undefined' ? window : globalThis);
