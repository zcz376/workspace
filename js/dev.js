(function (global) {
  'use strict';
  const WB = global.WB || (global.WB = {});
  WB.pages = WB.pages || {};
  const U = WB.utils, S = WB.store, UI = WB.ui;
  let activeTab = 'board';
  let noteKeyword = '';

  const STATUS = [['todo', '待办'], ['doing', '进行中'], ['done', '已完成']];

  function taskCard(t) {
    return '<div class="kanban-card" draggable="true" data-dev-card="' + U.esc(t.id) + '">' +
      '<div>' + U.esc(t.title) + '</div>' +
      '<div>' + UI.statusTag(t.status === 'todo' ? 'todo' : t.status) +
      (t.priority ? UI.statusTag(t.priority) : '') + '</div>' +
      (t.project ? '<div class="card-sub">' + U.esc(t.project) + '</div>' : '') +
      (t.progress ? '<div class="card-sub">进度 ' + U.safeNumber(t.progress) + '%</div>' : '') +
      '<div style="margin-top:6px">' +
      '<button type="button" class="btn" data-dev-edit="' + U.esc(t.id) + '">编辑</button> ' +
      '<button type="button" class="btn" data-dev-del="' + U.esc(t.id) + '">删除</button>' +
      '</div></div>';
  }

  function noteFields(n) {
    n = n || {};
    const tasks = S.getState().devTasks;
    return [
      { name: 'title', label: '标题', required: true, value: n.title || '' },
      { name: 'content', label: '内容', type: 'textarea', rows: 6, value: n.content || '' },
      { name: 'relatedTaskId', label: '关联任务', type: 'select', value: n.relatedTaskId || '', options:
        [{ value: '', label: '无' }].concat(tasks.map(function (t) { return { value: t.id, label: t.title }; })) },
      { name: 'tags', label: '标签（逗号分隔）', value: (n.tags || []).join(', ') }
    ];
  }

  function openTaskForm(id) {
    const t = id ? S.getState().devTasks.find(function (x) { return x.id === id; }) : null;
    UI.openModal({
      title: t ? '编辑任务' : '新任务', fields: taskFields(t),
      onSubmit: function (v) {
        S.update(function (d) {
          if (t) {
            const item = d.devTasks.find(function (x) { return x.id === id; });
            if (item) Object.assign(item, {
              title: v.title.trim(), project: v.project, status: v.status, priority: v.priority,
              estimatedHours: v.estimatedHours, progress: U.safeNumber(v.progress, 0)
            });
          } else {
            d.devTasks.push({ id: U.uid(), title: v.title.trim(), project: v.project,
              status: v.status || 'todo', priority: v.priority || 'medium',
              estimatedHours: v.estimatedHours, progress: U.safeNumber(v.progress, 0),
              createdAt: new Date().toISOString() });
          }
        });
      }
    });
  }

  function taskFields(t) {
    t = t || {};
    return [
      { name: 'title', label: '任务标题', required: true, value: t.title || '' },
      { name: 'project', label: '项目名', value: t.project || '' },
      { name: 'status', label: '状态', type: 'select', value: t.status || 'todo', options: STATUS.map(function (s) { return { value: s[0], label: s[1] }; }) },
      { name: 'priority', label: '优先级', type: 'select', value: t.priority || 'medium', options: [
        { value: 'high', label: '高' }, { value: 'medium', label: '中' }, { value: 'low', label: '低' }] },
      { name: 'estimatedHours', label: '预计工时', type: 'number', min: '0', step: '0.5', value: t.estimatedHours || 0 },
      { name: 'progress', label: '进度（0-100）', type: 'number', min: '0', max: '100', value: t.progress || 0 }
    ];
  }

  function openNoteForm(id) {
    const n = id ? S.getState().devNotes.find(function (x) { return x.id === id; }) : null;
    UI.openModal({
      title: n ? '编辑笔记' : '新笔记', fields: noteFields(n),
      onSubmit: function (v) {
        S.update(function (d) {
          if (n) {
            const item = d.devNotes.find(function (x) { return x.id === id; });
            if (item) Object.assign(item, { title: v.title.trim(), content: v.content,
              relatedTaskId: v.relatedTaskId, tags: v.tags.split(/[,，]/).map(function (s) { return s.trim(); }).filter(Boolean) });
          } else {
            d.devNotes.push({ id: U.uid(), title: v.title.trim(), content: v.content,
              relatedTaskId: v.relatedTaskId,
              tags: v.tags.split(/[,，]/).map(function (s) { return s.trim(); }).filter(Boolean),
              createdAt: new Date().toISOString() });
          }
        });
      }
    });
  }

  function render(view) {
    const d = S.getState();
    view.innerHTML =
      '<div class="section">' +
      '<div class="page-head"><h1 class="page-title">开发工作</h1>' +
      '<button type="button" class="btn btn-primary" id="dev-add">' + (activeTab === 'board' ? '+ 新任务' : '+ 新笔记') + '</button></div>' +
      '<div class="tabs">' +
      '<button type="button" class="tab' + (activeTab === 'board' ? ' active' : '') + '" data-dev-tab="board">任务看板</button>' +
      '<button type="button" class="tab' + (activeTab === 'notes' ? ' active' : '') + '" data-dev-tab="notes">技术笔记</button>' +
      '</div>' + (activeTab === 'board' ? renderBoard(d) : renderNotes(d)) +
      '</div>';
    bind(view);
  }

  function renderBoard(d) {
    return '<div class="kanban">' + STATUS.map(function (s) {
      const items = d.devTasks.filter(function (t) { return (t.status || 'todo') === s[0]; });
      return '<div class="kanban-col" data-drop-status="' + s[0] + '"><h4>' + s[1] + '（' + items.length + '）</h4>' +
        (items.length ? items.map(taskCard).join('') : UI.emptyState('暂无任务')) + '</div>';
    }).join('') + '</div>';
  }

  function renderNotes(d) {
    const notes = U.sortByTime(d.devNotes).filter(function (n) {
      if (!noteKeyword) return true;
      return [n.title, n.content, (n.tags || []).join(' ')].some(function (s) {
        return String(s || '').toLowerCase().indexOf(noteKeyword.toLowerCase()) >= 0;
      });
    });
    return '<div class="toolbar"><input type="text" id="note-search" placeholder="搜索笔记" value="' + U.esc(noteKeyword) + '"></div>' +
      '<div class="grid-cards">' + (notes.length ? notes.map(function (n) {
        return '<div class="card"><h3>' + U.esc(n.title) + '</h3>' +
          '<p>' + U.esc(n.content) + '</p>' +
          '<p>' + (n.tags || []).map(function (tag) { return UI.tag(tag, 'blue'); }).join('') + '</p>' +
          '<p><button type="button" class="btn" data-note-edit="' + U.esc(n.id) + '">编辑</button> ' +
          '<button type="button" class="btn" data-note-del="' + U.esc(n.id) + '">删除</button></p></div>';
      }).join('') : UI.emptyState('还没有笔记，点“新笔记”添加')) + '</div>';
  }

  function bind(view) {
    const doc = view.ownerDocument;
    doc.querySelector('#dev-add').addEventListener('click', function () {
      if (activeTab === 'board') openTaskForm(); else openNoteForm();
    });
    U.qsa('[data-dev-tab]', view).forEach(function (btn) {
      btn.addEventListener('click', function () { activeTab = btn.getAttribute('data-dev-tab'); render(view); });
    });
    U.qsa('[data-dev-edit]', view).forEach(function (btn) {
      btn.addEventListener('click', function () { openTaskForm(btn.getAttribute('data-dev-edit')); });
    });
    U.qsa('[data-dev-del]', view).forEach(function (btn) {
      btn.addEventListener('click', function () {
        const id = btn.getAttribute('data-dev-del');
        UI.confirmBox('确定删除这个任务？', function () {
          S.update(function (d) { d.devTasks = d.devTasks.filter(function (t) { return t.id !== id; }); });
        });
      });
    });
    U.qsa('[data-note-edit]', view).forEach(function (btn) {
      btn.addEventListener('click', function () { openNoteForm(btn.getAttribute('data-note-edit')); });
    });
    U.qsa('[data-note-del]', view).forEach(function (btn) {
      btn.addEventListener('click', function () {
        const id = btn.getAttribute('data-note-del');
        UI.confirmBox('确定删除这条笔记？', function () {
          S.update(function (d) { d.devNotes = d.devNotes.filter(function (n) { return n.id !== id; }); });
        });
      });
    });
    const search = doc.querySelector('#note-search');
    if (search) search.addEventListener('input', U.debounce(function () { noteKeyword = search.value.trim(); render(view); }, 150));

    let dragged = null;
    U.qsa('[data-dev-card]', view).forEach(function (card) {
      card.addEventListener('dragstart', function () { dragged = card.getAttribute('data-dev-card'); });
    });
    U.qsa('[data-drop-status]', view).forEach(function (col) {
      col.addEventListener('dragover', function (e) { e.preventDefault(); });
      col.addEventListener('drop', function (e) {
        e.preventDefault();
        if (!dragged) return;
        const status = col.getAttribute('data-drop-status');
        S.update(function (d) {
          const t = d.devTasks.find(function (x) { return x.id === dragged; });
          if (t) t.status = status;
        });
        dragged = null;
      });
    });
  }

  WB.pages.dev = { render, quickAdd: function () { activeTab = 'board'; openTaskForm(); },
    setStatus: function (id, status) { S.update(function (d) { const t = d.devTasks.find(function (x) { return x.id === id; }); if (t) t.status = status; }); } };
})(typeof window !== 'undefined' ? window : globalThis);
