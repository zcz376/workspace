(function (global) {
  'use strict';
  const WB = global.WB || (global.WB = {});
  WB.pages = WB.pages || {};
  const U = WB.utils, S = WB.store, UI = WB.ui;

  const DEFAULT_PLATFORMS = ['B站', '公众号', '抖音'];
  const DIRECTIONS = [
    { value: 'tutorial', label: '教程' },
    { value: 'review', label: '复盘' },
    { value: 'checklist', label: '清单' },
    { value: 'combo', label: '跨模块组合' }
  ];
  const DEFAULT_TOPICS = [
    '本地工作台', '周计划方法', '深色模式', '数据看板', '效率工具'
  ];
  const STOP_WORDS = [
    '这个', '那个', '一个', '我们', '我的', '记录', '分享', '视频', '内容',
    '系列', '完整', '如何', '怎么', '什么', '以及', '并且', '还是', '不是',
    '就是', '可以', '使用', '问题', '时间', '教程', '复盘', '清单', '方法'
  ];

  let activeTab = 'idea';
  let keyword = '';
  let recPlatform = 'all';
  let recDirection = 'all';
  let recPage = 0;
  let currentRecommendations = [];
  const skipped = new Set();

  function hash(text) {
    let h = 0;
    const s = String(text || '');
    for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
    return Math.abs(h).toString(36);
  }

  function cleanText(value) {
    return String(value == null ? '' : value).trim()
      .replace(/^["'「《]/, '').replace(/["'」》]$/, '');
  }

  function usable(word) {
    const w = cleanText(word);
    if (w.length < 2 || w.length > 16) return false;
    if (STOP_WORDS.indexOf(w) >= 0) return false;
    if (/^\d+$/.test(w)) return false;
    return true;
  }

  function splitWords(text) {
    return String(text || '')
      .split(/[\s，,、：:；;·|/\\（）()【】\[\]「」《》\-—_]+/)
      .map(function (s) { return s.trim(); })
      .filter(usable);
  }

  function addTopic(map, text, source, score) {
    const clean = cleanText(text);
    if (!usable(clean)) return;
    const key = source + '|' + clean;
    if (!map.has(key)) {
      map.set(key, { id: hash(key), text: clean, source: source, score: 0 });
    }
    map.get(key).score += score;
  }

  function buildSignals(state) {
    const data = state || S.getState();
    const media = Array.isArray(data.media) ? data.media : [];
    const notes = Array.isArray(data.devNotes) ? data.devNotes : [];
    const tasks = Array.isArray(data.tasks) ? data.tasks : [];
    const published = media.filter(function (m) { return m && m.status === 'published'; });
    const ranked = published.slice().sort(function (a, b) {
      return U.parseCount(b.views) - U.parseCount(a.views);
    });

    // 话题来源优先级：已发布内容数据 > 技术笔记 > 近期任务；本机无数据时回退到通用话题。
    const topics = new Map();
    ranked.slice(0, 5).forEach(function (m, i) {
      const score = 100 - i * 10 + Math.min(U.parseCount(m.views), 40);
      const words = splitWords(m.title);
      if (words.length) {
        words.slice(0, 2).forEach(function (word) { addTopic(topics, word, 'published', score); });
      } else {
        addTopic(topics, m.title, 'published', score);
      }
    });
    notes.forEach(function (n) {
      if (!n) return;
      String(n.tags || '').split(/[,，、\s]+/).forEach(function (tag) {
        addTopic(topics, tag, 'note', 18);
      });
      splitWords(n.title).slice(0, 2).forEach(function (word) { addTopic(topics, word, 'note', 12); });
    });
    tasks.forEach(function (t) {
      if (!t) return;
      splitWords(t.title).slice(0, 1).forEach(function (word) { addTopic(topics, word, 'task', 8); });
    });
    if (!topics.size) {
      DEFAULT_TOPICS.forEach(function (topic) { addTopic(topics, topic, 'default', 1); });
    }

    const platformSet = new Set();
    media.forEach(function (m) { if (m && m.platform) platformSet.add(String(m.platform)); });
    const platforms = Array.from(platformSet).slice(0, 6);
    if (!platforms.length) platforms.push.apply(platforms, DEFAULT_PLATFORMS);

    const haystack = notes.filter(Boolean).map(function (n) {
      return [n.title, n.content, n.tags].join(' ');
    }).concat(tasks.filter(Boolean).map(function (t) { return t.title; })).join(' ').toLowerCase();
    const hotDirections = DIRECTIONS.filter(function (d) {
      return haystack.indexOf(d.label) >= 0 || haystack.indexOf(d.value) >= 0;
    }).map(function (d) { return d.label; });
    if (!hotDirections.length) hotDirections.push('教程', '复盘', '清单');

    return {
      publishedCount: published.length,
      highPerformers: ranked.filter(function (m) { return U.parseCount(m.views) > 0; }).length,
      platforms: platforms,
      topics: Array.from(topics.values()).sort(function (a, b) { return b.score - a.score; }).slice(0, 6),
      hotDirections: hotDirections.slice(0, 4)
    };
  }

  function templateTitles(direction, topic) {
    switch (direction) {
      case 'tutorial':
        return [topic + '：从零开始的完整教程', topic + '入门：3 个关键步骤'];
      case 'review':
        return [topic + '踩坑复盘：从想法到落地', '我做「' + topic + '」的三个教训'];
      case 'checklist':
        return [topic + '必备清单：每次都用得上', topic + '自检清单：容易漏掉的 5 件事'];
      default:
        return ['把「' + topic + '」做成一套可复用流程', topic + ' + 工作台：一次讲清怎么配合'];
    }
  }

  function reasonOf(topic) {
    if (topic.source === 'published') return '依据：已发布「' + topic.text + '」的数据表现';
    if (topic.source === 'note') return '依据：技术笔记高频词「' + topic.text + '」';
    if (topic.source === 'task') return '依据：近期任务「' + topic.text + '」';
    return '依据：本地数据较少，先给你几个通用方向';
  }

  function recommend(state, options) {
    options = options || {};
    const data = state || S.getState();
    const signals = buildSignals(data);
    const skip = new Set(options.skip || []);
    const existing = new Set((Array.isArray(data.media) ? data.media : []).map(function (m) {
      return String(m && m.title || '').trim();
    }));
    const pool = [];

    signals.topics.forEach(function (topic, ti) {
      DIRECTIONS.forEach(function (dir, di) {
        templateTitles(dir.value, topic.text).forEach(function (title, k) {
          pool.push({
            id: 'rec-' + topic.id + '-' + dir.value + '-' + k,
            title: title,
            platform: signals.platforms[(ti + di + k) % signals.platforms.length],
            direction: dir.value,
            directionLabel: dir.label,
            reason: reasonOf(topic)
          });
        });
      });
    });

    let list = pool.filter(function (r) {
      return !existing.has(r.title.trim()) && !skip.has(r.id);
    });
    if (options.platform && options.platform !== 'all') {
      list = list.filter(function (r) { return r.platform === options.platform; });
    }
    if (options.direction && options.direction !== 'all') {
      list = list.filter(function (r) { return r.direction === options.direction; });
    }
    if (!list.length) return [];

    // 每批固定 4 条，页码超出候选数时循环取，避免“换一批”走到空白。
    const pageSize = 4;
    const rawPage = Number(options.page);
    const page = Number.isFinite(rawPage) && rawPage > 0 ? Math.floor(rawPage) : 0;
    const start = (page * pageSize) % list.length;
    const result = [];
    for (let i = 0; i < pageSize && i < list.length; i++) {
      result.push(list[(start + i) % list.length]);
    }
    return result;
  }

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

  function recItemsHtml(list) {
    if (!list.length) return UI.emptyState('没有更多推荐了，换个筛选或点“换一批”看看');
    return list.map(function (r) {
      return '<div class="rec-item">' +
        '<div class="rec-item-main">' +
        '<div class="rec-item-title">' + U.esc(r.title) + '</div>' +
        '<div class="rec-meta">' + UI.tag(r.platform, 'blue') + UI.tag(r.directionLabel, 'green') + '</div>' +
        '<div class="rec-reason">' + U.esc(r.reason) + '</div>' +
        '</div>' +
        '<div class="rec-actions">' +
        '<button type="button" class="btn btn-small btn-primary" data-rec-adopt="' + U.esc(r.id) + '">采用</button>' +
        '<button type="button" class="btn btn-small" data-rec-skip="' + U.esc(r.id) + '">跳过</button>' +
        '</div></div>';
    }).join('');
  }

  function recommendHtml() {
    const state = S.getState();
    const signals = buildSignals(state);
    if (recPlatform !== 'all' && signals.platforms.indexOf(recPlatform) < 0) recPlatform = 'all';
    if (recDirection !== 'all' && !DIRECTIONS.some(function (d) { return d.value === recDirection; })) recDirection = 'all';
    currentRecommendations = recommend(state, {
      platform: recPlatform, direction: recDirection, page: recPage, skip: Array.from(skipped)
    });
    const platformOptions = ['all'].concat(signals.platforms).map(function (p) {
      const value = p === 'all' ? 'all' : p;
      const label = p === 'all' ? '全部平台' : p;
      return '<option value="' + U.esc(value) + '"' + (recPlatform === value ? ' selected' : '') + '>' + U.esc(label) + '</option>';
    }).join('');
    const directionOptions = ['all'].concat(DIRECTIONS.map(function (d) { return d.value; })).map(function (d) {
      const label = d === 'all' ? '全部方向' : DIRECTIONS.find(function (x) { return x.value === d; }).label;
      return '<option value="' + U.esc(d) + '"' + (recDirection === d ? ' selected' : '') + '>' + U.esc(label) + '</option>';
    }).join('');

    return '<div class="rec-layout">' +
      '<div class="card rec-main-card">' +
      '<div class="rec-head"><div class="card-title">今日推荐 <span class="card-sub">基于本地已发布内容与数据表现生成 · 不联网</span></div>' +
      '<button type="button" class="btn btn-small" id="rec-refresh">换一批</button></div>' +
      '<div class="toolbar rec-filters">' +
      '<select id="rec-platform" aria-label="按平台筛选">' + platformOptions + '</select>' +
      '<select id="rec-direction" aria-label="按方向筛选">' + directionOptions + '</select>' +
      '</div>' +
      '<div class="rec-list" id="rec-list">' + recItemsHtml(currentRecommendations) + '</div>' +
      '</div>' +
      '<div class="card rec-side">' +
      '<div class="card-title">推荐依据</div>' +
      '<div class="rec-stat"><span>已发布内容</span><b>' + signals.publishedCount + ' 条</b></div>' +
      '<div class="rec-stat"><span>高表现主题</span><b>' + signals.highPerformers + ' 个</b></div>' +
      '<div class="rec-stat"><span>参考话题</span><b>' + signals.topics.length + ' 个</b></div>' +
      '<div class="rec-side-label">最近关注方向</div>' +
      '<div class="rec-tags">' + signals.hotDirections.map(function (d) { return UI.tag(d, 'green'); }).join('') + '</div>' +
      '<div class="rec-foot">采用后写入选题库，可继续编辑。</div>' +
      '</div></div>';
  }

  function adoptRecommendation(rec, view) {
    const id = U.uid();
    S.update(function (d) {
      d.media.push({
        id: id, title: rec.title, platform: rec.platform, status: 'idea',
        publishDate: '', link: '', views: '',
        note: '来自选题推荐 · ' + rec.reason.replace(/^依据：/, ''),
        createdAt: new Date().toISOString()
      });
    });
    activeTab = 'idea';
    keyword = '';
    render(view);
    openForm(id);
  }

  function bindRecommend(view) {
    const platform = U.qs('#rec-platform', view);
    const direction = U.qs('#rec-direction', view);
    if (platform) platform.addEventListener('change', function () {
      recPlatform = platform.value; recPage = 0; render(view);
    });
    if (direction) direction.addEventListener('change', function () {
      recDirection = direction.value; recPage = 0; render(view);
    });
    U.qsa('[data-rec-adopt]', view).forEach(function (btn) {
      btn.addEventListener('click', function () {
        const rec = currentRecommendations.find(function (r) { return r.id === btn.getAttribute('data-rec-adopt'); });
        if (rec) adoptRecommendation(rec, view);
      });
    });
    U.qsa('[data-rec-skip]', view).forEach(function (btn) {
      btn.addEventListener('click', function () {
        skipped.add(btn.getAttribute('data-rec-skip'));
        UI.toast('已跳过，这条推荐不会再出现');
        render(view);
      });
    });
    const refresh = U.qs('#rec-refresh', view);
    if (refresh) refresh.addEventListener('click', function () { recPage += 1; render(view); });
  }

  function render(view) {
    const tabs = [
      ['idea', '选题库'], ['scheduled', '发布排期'], ['published', '已发布'], ['recommend', '选题推荐']
    ];
    const body = activeTab === 'recommend'
      ? recommendHtml()
      : '<div class="toolbar"><input type="text" id="media-search" placeholder="搜索标题、平台、备注" value="' + U.esc(keyword) + '"></div>' +
        '<div class="grid-cards" id="media-cards"></div>';

    view.innerHTML =
      '<div class="section">' +
      '<div class="page-head"><h1 class="page-title">自媒体</h1><button type="button" class="btn btn-primary" id="media-add">+ 新选题</button></div>' +
      '<div class="tabs">' + tabs.map(function (t) {
        return '<button type="button" class="tab' + (activeTab === t[0] ? ' active' : '') + '" data-tab="' + t[0] + '">' + t[1] + '</button>';
      }).join('') + '</div>' +
      body +
      '</div>';

    const doc = view.ownerDocument;
    doc.querySelector('#media-add').addEventListener('click', function () { openForm(); });
    U.qsa('[data-tab]', view).forEach(function (btn) {
      btn.addEventListener('click', function () { activeTab = btn.getAttribute('data-tab'); render(view); });
    });
    if (activeTab === 'recommend') {
      bindRecommend(view);
    } else {
      const search = doc.querySelector('#media-search');
      search.addEventListener('input', U.debounce(function () {
        keyword = search.value.trim();
        paintCards(view);
      }, 150));
      paintCards(view);
    }
  }

  WB.media = {
    render, quickAdd: function () { activeTab = 'idea'; openForm(); },
    recommend, buildSignals, DIRECTIONS
  };
  WB.pages.media = WB.media;
})(typeof window !== 'undefined' ? window : globalThis);
