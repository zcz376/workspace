(function (global) {
  'use strict';
  const WB = global.WB || (global.WB = {});
  WB.pages = WB.pages || {};
  const U = WB.utils, S = WB.store, UI = WB.ui;
  let activeTab = 'idea';
  let keyword = '';

  function formFields(m) {
    m = m || {};
    return [
      { name: 'title', label: '标题', required: true, value: m.title || '', placeholder: '选题或内容标题' },
      { name: 'platform', label: '平台', value: m.platform || '', placeholder: '如 B站 / 公众号 / 抖音' },
      { name: 'status', label: '状态', type: 'select', value: m.status || 'idea', options: [
        { value: 'idea', label: '选题' }, { value: 'scheduled', label: '排期' }, { value: 'published', label: '已发布' }] },
      { name: 'publishDate', label: '计划发布日期', type: 'date', value: m.publishDate || '' },
      { name: 'link', label: '链接', value: m.link || '', placeholder: '发布后的链接' },
      { name: 'views', label: '数据表现', value: m.views || '', placeholder: '阅读量 / 播放量' },
      { name: 'note', label: '备注', type: 'textarea', value: m.note || '' }
    ];
  }

  function openForm(id) {
    const m = id ? S.getState().media.find(function (x) { return x.id === id; }) : null;
    UI.openModal({
      title: m ? '编辑选题' : '新选题', fields: formFields(m),
      onSubmit: function (v) {
        activeTab = v.status;
        S.update(function (d) {
          if (m) {
            const item = d.media.find(function (x) { return x.id === id; });
            if (item) Object.assign(item, {
              title: v.title.trim(), platform: v.platform, status: v.status,
              publishDate: v.publishDate, link: v.link, views: v.views, note: v.note
            });
          } else {
            d.media.push({ id: U.uid(), title: v.title.trim(), platform: v.platform,
              status: v.status, publishDate: v.publishDate, link: v.link,
              views: v.views, note: v.note, createdAt: new Date().toISOString() });
          }
        });
      }
    });
  }

  function card(m) {
    return '<div class="card">' +
      '<h3>' + U.esc(m.title) + '</h3>' +
      '<p>' + UI.statusTag(m.status) + (m.platform ? '<span class="tag">' + U.esc(m.platform) + '</span>' : '') + '</p>' +
      (m.publishDate ? '<p>计划发布：' + U.esc(m.publishDate) + '</p>' : '') +
      (m.note ? '<p>' + U.esc(m.note) + '</p>' : '') +
      (m.link ? '<p><a href="' + U.esc(m.link) + '" target="_blank" rel="noopener">打开链接</a></p>' : '') +
      (m.views ? '<p>数据表现：' + U.esc(m.views) + '</p>' : '') +
      '<p><button type="button" class="btn" data-media-edit="' + U.esc(m.id) + '">编辑</button> ' +
      '<button type="button" class="btn" data-media-del="' + U.esc(m.id) + '">删除</button></p>' +
      '</div>';
  }

  function filteredItems() {
    const all = S.getState().media;
    return all.filter(function (m) {
      if (m.status !== activeTab) return false;
      if (!keyword) return true;
      return [m.title, m.platform, m.note, m.link].some(function (s) {
        return String(s || '').toLowerCase().indexOf(keyword.toLowerCase()) >= 0;
      });
    });
  }

  function bindCards(view) {
    U.qsa('[data-media-edit]', view).forEach(function (btn) {
      btn.addEventListener('click', function () { openForm(btn.getAttribute('data-media-edit')); });
    });
    U.qsa('[data-media-del]', view).forEach(function (btn) {
      btn.addEventListener('click', function () {
        const id = btn.getAttribute('data-media-del');
        UI.confirmBox('确定删除这条选题？', function () {
          S.update(function (d) { d.media = d.media.filter(function (m) { return m.id !== id; }); });
        });
      });
    });
  }

  function chartData(list) {
    return list.filter(function (m) { return m.status === 'published'; }).map(function (m) {
      return { label: m.title, value: U.parseCount(m.views) };
    }).filter(function (x) { return x.value > 0; });
  }

  function chartHtml(list) {
    if (activeTab !== 'published') return '';
    const data = chartData(list);
    if (!data.length) return '';
    return '<div class="card chart-card">' +
      '<div class="card-title">发布后数据概览 <span class="card-sub">按播放/阅读量统计</span></div>' +
      WB.chart.summary(data) +
      WB.chart.horizontalBar(data, { height: Math.max(120, data.length * 34 + 40) }) +
      '</div>';
  }

  function paintCards(view) {
    const box = U.qs('#media-cards', view);
    if (!box) return;
    const list = filteredItems();
    const html = chartHtml(list) + (list.length ? list.map(card).join('') : UI.emptyState('这里还没有内容，点“新选题”添加'));
    box.innerHTML = html;
    bindCards(view);
  }

  function render(view) {
    const tabs = [['idea', '选题库'], ['scheduled', '发布排期'], ['published', '已发布']];
    view.innerHTML =
      '<div class="section">' +
      '<div class="page-head"><h1 class="page-title">自媒体</h1><button type="button" class="btn btn-primary" id="media-add">+ 新选题</button></div>' +
      '<div class="tabs">' + tabs.map(function (t) {
        return '<button type="button" class="tab' + (activeTab === t[0] ? ' active' : '') + '" data-tab="' + t[0] + '">' + t[1] + '</button>';
      }).join('') + '</div>' +
      '<div class="toolbar"><input type="text" id="media-search" placeholder="搜索标题、平台、备注" value="' + U.esc(keyword) + '"></div>' +
      '<div class="grid-cards" id="media-cards"></div>' +
      '</div>';

    const doc = view.ownerDocument;
    doc.querySelector('#media-add').addEventListener('click', function () { openForm(); });
    U.qsa('[data-tab]', view).forEach(function (btn) {
      btn.addEventListener('click', function () { activeTab = btn.getAttribute('data-tab'); render(view); });
    });
    const search = doc.querySelector('#media-search');
    search.addEventListener('input', U.debounce(function () {
      keyword = search.value.trim();
      paintCards(view);
    }, 150));
    paintCards(view);
  }

  WB.pages.media = { render, quickAdd: function () { activeTab = 'idea'; openForm(); } };
})(typeof window !== 'undefined' ? window : globalThis);
