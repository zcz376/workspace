(function (global) {
  'use strict';
  const WB = global.WB || (global.WB = {});
  WB.pages = WB.pages || {};
  const U = WB.utils, S = WB.store, UI = WB.ui;
  let activeTab = 'types';
  const TYPES = [['book', '书籍'], ['movie', '影视'], ['game', '游戏'], ['other', '其他']];

  function typeLabel(type) {
    const found = TYPES.find(function (t) { return t[0] === type; });
    return found ? found[1] : '其他';
  }

  function render(view) {
    const d = S.getState();
    const tabs = [
      ['types', '娱乐类型'], ['wishlist', '想玩清单'], ['played', '已玩记录']
    ];
    view.innerHTML =
      '<div class="section">' +
      '<div class="page-head"><h1 class="page-title">游戏与娱乐</h1></div>' +
      '<div class="tabs">' + tabs.map(function (t) {
        return '<button type="button" class="tab' + (activeTab === t[0] ? ' active' : '') +
          '" data-fun-tab="' + t[0] + '">' + t[1] + '</button>';
      }).join('') + '</div>' +
      (activeTab === 'types' ? renderTypes(d) : (activeTab === 'wishlist' ? renderWishlist(d) : renderPlayed(d))) +
      '</div>';
    bind(view);
  }

  function typeCard(x) {
    return '<div class="fun-type-card" data-fun-open="' + U.esc(x.id) + '" role="button" tabindex="0">' +
      '<div class="fun-type-card-title">' + U.esc(x.title) + '</div>' +
      '<div class="fun-type-card-meta">' + UI.statusTag(x.priority || 'medium') + '</div>' +
      '</div>';
  }

  function renderTypes(d) {
    const all = U.sortByTime(d.fun.wishlist);
    return '<div class="fun-types">' + TYPES.map(function (t) {
      const items = all.filter(function (x) { return (x.type || 'game') === t[0]; });
      return '<div class="fun-type-col" data-type-col="' + t[0] + '">' +
        '<div class="fun-type-head">' +
        '<span class="fun-type-name">' + t[1] + '</span>' +
        '<span class="fun-type-count">' + items.length + '</span>' +
        '<button type="button" class="fun-type-add" data-fun-add="' + t[0] +
        '" aria-label="在' + t[1] + '中新增" title="在' + t[1] + '中新增">+</button>' +
        '</div>' +
        '<div class="fun-type-body">' + (items.length ? items.map(typeCard).join('') :
          '<div class="fun-type-empty">还没有条目<br>点右上角 + 添加</div>') + '</div>' +
        '</div>';
    }).join('') + '</div>';
  }

  function renderWishlist(d) {
    const items = U.sortByTime(d.fun.wishlist);
    return '<div class="list">' + (items.length ? items.map(function (x) {
      return '<div class="item"><div class="item-main"><div>' + U.esc(x.title) + '</div>' +
        '<div class="item-meta">' + UI.statusTag(x.type || 'game') + UI.statusTag(x.priority || 'low') +
        (x.reason ? ' · ' + U.esc(x.reason) : '') + '</div></div>' +
        '<span class="item-actions">' +
        '<button type="button" class="btn btn-small btn-primary" data-fun-finish="' + U.esc(x.id) + '">标记完成</button> ' +
        '<button type="button" class="btn btn-small" data-fun-edit="' + U.esc(x.id) + '">编辑</button> ' +
        '<button type="button" class="btn btn-small" data-fun-del="' + U.esc(x.id) + '">删除</button>' +
        '</span></div>';
    }).join('') : UI.emptyState('想玩清单是空的，去「娱乐类型」栏目里添加')) + '</div>';
  }

  function renderPlayed(d) {
    const items = U.sortByTime(d.fun.played);
    return '<div class="list">' + (items.length ? items.map(function (x) {
      return '<div class="item"><div class="item-main"><div>' + U.esc(x.title) + '</div>' +
        '<div class="item-meta">' + UI.statusTag(x.type || 'game') +
        '<span class="stars">' + '★'.repeat(U.safeNumber(x.rating, 0)) + '</span>' +
        (x.hours ? ' · ' + U.esc(x.hours) + ' 小时' : '') + '</div>' +
        (x.note ? '<div class="item-meta">' + U.esc(x.note) + '</div>' : '') + '</div>' +
        '<span class="item-actions"><button type="button" class="btn btn-small" data-fun-del="' + U.esc(x.id) + '">删除</button></span></div>';
    }).join('') : UI.emptyState('还没有已玩记录，把想玩条目标记完成试试')) + '</div>';
  }

  function wishFields(x, lockedType) {
    x = x || {};
    const typeField = {
      name: 'type', label: '类型', type: 'select', value: x.type || 'game',
      options: TYPES.map(function (t) { return { value: t[0], label: t[1] }; })
    };
    if (lockedType) typeField.disabled = true;
    return [
      { name: 'title', label: '名称', required: true, value: x.title || '', placeholder: '游戏 / 影视 / 书的名称' },
      typeField,
      { name: 'reason', label: '想玩原因', value: x.reason || '' },
      { name: 'priority', label: '优先级', type: 'select', value: x.priority || 'medium', options: [
        { value: 'high', label: '高' }, { value: 'medium', label: '中' }, { value: 'low', label: '低' }] }
    ];
  }

  function openForm(id, presetType) {
    const item = id ? S.getState().fun.wishlist.find(function (i) { return i.id === id; }) : null;
    const lockedType = !item && !!presetType;
    const seed = item || { type: presetType || 'game' };
    const returnTab = activeTab;
    UI.openModal({
      title: item ? '编辑条目' : ('新条目 · ' + typeLabel(presetType || 'game')),
      fields: wishFields(seed, lockedType),
      extraButtons: item ? '<button type="button" class="btn" data-fun-modal-del>删除</button>' : '',
      onOpen: function (root, close) {
        const del = U.qs('[data-fun-modal-del]', root);
        if (!del) return;
        del.addEventListener('click', function () {
          UI.confirmBox('确定删除这个条目？', function () {
            S.update(function (d) {
              d.fun.wishlist = d.fun.wishlist.filter(function (i) { return i.id !== id; });
              d.fun.played = d.fun.played.filter(function (i) { return i.id !== id; });
            });
            close();
          });
        });
      },
      onSubmit: function (v) {
        S.update(function (d) {
          if (item) {
            const found = d.fun.wishlist.find(function (i) { return i.id === id; });
            if (found) Object.assign(found, { title: v.title.trim(), type: v.type, reason: v.reason, priority: v.priority });
          } else {
            d.fun.wishlist.push({ id: U.uid(), title: v.title.trim(), type: v.type || presetType || 'game',
              reason: v.reason, priority: v.priority, createdAt: new Date().toISOString() });
          }
        });
        activeTab = item ? returnTab : 'types';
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
    U.qsa('[data-fun-tab]', view).forEach(function (btn) {
      btn.addEventListener('click', function () { activeTab = btn.getAttribute('data-fun-tab'); render(view); });
    });
    U.qsa('[data-fun-add]', view).forEach(function (btn) {
      btn.addEventListener('click', function () { openForm(null, btn.getAttribute('data-fun-add')); });
    });
    U.qsa('[data-fun-open]', view).forEach(function (card) {
      const id = card.getAttribute('data-fun-open');
      card.addEventListener('click', function () { openForm(id); });
      card.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openForm(id); }
      });
    });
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

  WB.pages.fun = { render, quickAdd: function () { openForm(null, null); } };
})(typeof window !== 'undefined' ? window : globalThis);
