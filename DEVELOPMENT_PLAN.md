# 本地个人工作台 — 开发计划

- 依据：PRD.md v1.0
- 日期：2026-12-11
- 原则：**先数据层、再框架、后模块；先核心闭环、后周边模块**。每个阶段结束都能独立验收，不写“以后再补”的临时代码。
- 交付形态：纯前端静态页面，双击 `index.html` 即可运行；无构建、无框架、无外部依赖、无网络请求。

---

## 一、技术选型（固定，不再讨论）

| 项目 | 选择 | 理由 |
| --- | --- | --- |
| 页面 | 原生 HTML + CSS + JavaScript（ES6+） | 免构建、双击即用、无外部依赖 |
| 架构 | 单页应用（SPA），hash 路由切换七个页面 | 不刷新页面、无服务端 |
| 样式 | 单个 `app.css`，CSS 变量统一配色与间距 | 便于整体换肤与统一状态标签 |
| 主存储 | `localStorage`，键名 `workbench.data.v1` | 刷新 / 关闭 / 重启不丢，符合本机单用户 |
| 备份 | JSON 文件导出 / 导入（Blob + `<a download>` + FileReader） | 满足本地数据文件、备份与恢复要求 |
| 日期 | 原生 `Date`，统一 `YYYY-MM-DD` 字符串为键 | 避免时区解析歧义 |
| ID | `crypto.randomUUID()`，不可用时用时间戳 + 随机数兜底 | 无需后端发号 |
| 图标 | 内联 SVG 或 Unicode 字符 | 不引外部图标库 |
| 拖拽 | 原生 HTML5 Drag and Drop API | 开发看板够用，无需第三方库 |

明确不引入：React/Vue 等框架、打包工具、UI 组件库、任何 CDN 资源、任何联网请求。

---

## 二、项目文件结构

```
D:/新建APP/
├── PRD.md                    # 已存在，需求依据
├── DEVELOPMENT_PLAN.md       # 本文件
├── index.html                # 应用入口：顶栏 + 左导航 + 内容容器 + 弹窗容器
├── css/
│   └── app.css               # 全局样式、组件样式、状态标签、响应式（仅桌面）
├── js/
│   ├── store.js              # 数据层：默认值、读写、导出、导入、订阅通知
│   ├── utils.js              # ID、日期、转义、防抖、DOM 助手
│   ├── ui.js                 # 通用组件：弹窗、确认框、Toast、空状态、状态标签
│   ├── router.js             # hash 路由与导航高亮
│   ├── home.js               # 首页总览
│   ├── plan.js               # 今日计划
│   ├── media.js              # 自媒体
│   ├── dev.js                # 开发工作
│   ├── fitness.js            # 健身计划
│   ├── diet.js               # 饮食计划
│   └── fun.js                # 游戏与娱乐
└── backups/                  # 约定俗成的备份存放目录（用户也可另存别处）
```

`index.html` 通过普通 `<script src>` 按顺序加载以上 JS（无 `type="module"`，避免 file:// 下的跨域模块限制）。

---

## 三、统一数据模型（Store 的唯一结构）

所有模块共用一份对象，写入 `localStorage` 的 `workbench.data.v1`：

```js
{
  version: 1,
  updatedAt: "2026-12-11T09:00:00.000Z",
  memos: [
    { id, text, createdAt }
  ],
  tasks: [
    { id, title, date: "YYYY-MM-DD", priority: "high|medium|low",
      category: "work|life|other", done: false,
      repeat: "none|daily|weekly", createdAt }
  ],
  media: [
    { id, title, platform, status: "idea|scheduled|published",
      publishDate, note, link, views, createdAt }
  ],
  devTasks: [
    { id, title, project, status: "todo|doing|done", priority,
      estimatedHours, progress: 0-100, createdAt }
  ],
  devNotes: [
    { id, title, content, relatedTaskId, tags: [], createdAt }
  ],
  fitness: {
    weeklyPlan: { mon: "", tue: "", wed: "", thu: "", fri: "", sat: "", sun: "" },
    records: [ { id, date, exercise, sets, reps, weightOrDuration, note, createdAt } ],
    checkins: [ "YYYY-MM-DD" ]
  },
  diet: {
    plan: { breakfast: "", lunch: "", dinner: "", snack: "" },
    records: [ { id, date, meal: "breakfast|lunch|dinner|snack",
                 content, portion, note, createdAt } ]
  },
  fun: {
    wishlist: [ { id, title, type: "game|movie|book", reason, priority, createdAt } ],
    played: [ { id, title, type, rating: 1-5, note, hours, finishedAt } ]
  }
}
```

**实现要点**
- `store.js` 暴露：`load()`、`save()`、`update(mutator)`、`exportBackup()`、`importBackup(file)`、`subscribe(fn)`。
- `update()` 内部：改数据 → 写 localStorage → 更新 `updatedAt` → 通知所有订阅者重绘 → 顶栏显示“已保存”。
- `load()` 读不到或解析失败时，返回默认结构，**不覆盖**原有坏数据（留给用户先导出再处理）。
- `importBackup(file)` 顺序：读文件 → 解析 JSON → 校验 `version` 与顶层字段 → 二次确认 → 自动导出当前数据为备份 → 覆盖写入 → 通知重绘。校验失败只提示，不改动现有数据。

---

## 四、开发阶段与任务清单

### 阶段 0 — 骨架与基础设施（依赖：无）

**目标**：能打开应用、切换七个空页面、数据能存能取、通用组件可用。

- [ ] 创建目录结构与全部空文件。
- [ ] `index.html`：顶栏（应用名、日期、快速添加按钮）、左侧七项导航、`<main id="view">`、`<div id="modal-root">`、`<div id="toast-root">`。
- [ ] `app.css`：CSS 变量（颜色、间距、圆角、字号）、布局、导航高亮、卡片、按钮、表单、状态标签、空状态样式。
- [ ] `utils.js`：`uid()`、`today()`、`fmtDate()`、`esc()` 转义（防内容里的尖括号破坏页面）、`$` 选择器助手。
- [ ] `store.js`：默认数据、`load/save/update/subscribe`、`exportBackup/importBackup`。
- [ ] `ui.js`：`openModal(title, formHtml, onSubmit)`、`confirmBox(msg)`、`toast(msg)`、`emptyState(text)`、`tag(text, type)`。
- [ ] `router.js`：hash 路由（`#/home`、`#/plan` …），导航点击与高亮，渲染入口 `renderCurrent()`。
- [ ] 七个模块文件先各导出一个 `render()`，返回占位内容，保证路由能跑通。

**阶段验收**：打开 `index.html` 无报错；点击七个导航能切换、高亮正确、页面不刷新；控制台执行 `store.update(d=>d.memos.push(...))` 后刷新，数据仍在。

---

### 阶段 1 — 首页 + 今日计划 + 快速备忘（核心闭环，依赖：阶段 0）

**目标**：PRD 验收标准 4、5、6 中的计划与备忘部分通过。

- [ ] `plan.js` 日期切换器：前一天 / 今天 / 后一天 + 日历选择，切换只重绘计划区。
- [ ] `plan.js` 任务列表：分“未完成 / 已完成”两组，已完成可折叠；每条显示标题、优先级、分类、日期。
- [ ] `plan.js` 任务增删改：弹窗表单字段对齐数据模型；删除走 `confirmBox`。
- [ ] `plan.js` 勾选完成：调用 `store.update`，首页同步（靠 `subscribe` 重绘）。
- [ ] `plan.js` 分类筛选与优先级标记：状态标签用 `ui.tag`。
- [ ] `plan.js` 重复任务：新建 / 编辑时可设每天 / 每周；每次进入某日期时，检查该日期是否已有由重复任务生成的实例，没有则自动生成（用来源任务 id + 日期去重，避免重复生成）。
- [ ] `home.js` 今日计划卡片：读取当天任务，显示未完成数量，复选框可直接勾选完成。
- [ ] `home.js` 快速备忘：输入框回车新增（空内容忽略），列表倒序显示最近若干条，每条可删除。
- [ ] `home.js` 六个摘要卡片：各取对应模块一条关键信息，无数据显示引导语；点击跳 `#/media` 等对应路由。
- [ ] 顶栏「+ 快速添加」：菜单列出七类，选中后打开对应模块的新增弹窗，保存后留在当前页并 Toast 提示。

**阶段验收**：按 PRD 验收标准 3、4、5、6 逐条操作；首页勾选后计划页状态一致；刷新后全部保持。

---

### 阶段 2 — 自媒体 + 开发工作（依赖：阶段 1）

**目标**：PRD 验收标准 7、8 通过。

- [ ] `media.js` 三标签：选题库 / 发布排期 / 已发布，标签状态存内存或 hash 参数即可，不写进数据文件。
- [ ] `media.js` 新增 / 编辑弹窗：标题、平台、状态、计划日期、备注、链接、数据表现。
- [ ] `media.js` 状态流转：选题 → 排期 → 已发布；改状态后条目自动落到对应标签页。
- [ ] `media.js` 关键词搜索：标题 / 备注 / 平台模糊匹配。
- [ ] `dev.js` 看板三列：待办 / 进行中 / 已完成，卡片显示标题、项目、优先级、进度。
- [ ] `dev.js` 拖拽换列：HTML5 dragstart / dragover / drop，落下后更新 `status` 并保存；同时保留卡片内“改状态”下拉作为无拖拽时的替代。
- [ ] `dev.js` 任务增删改：字段对齐数据模型，进度 0–100。
- [ ] `dev.js` 笔记标签页：增删改，关联任务下拉，标签按逗号拆分存数组，关键词搜索。

**阶段验收**：按 PRD 验收标准 7、8 逐条操作；刷新后看板列状态、笔记搜索结果保持。

---

### 阶段 3 — 健身 + 饮食 + 游戏娱乐（依赖：阶段 1）

**目标**：PRD 验收标准 9、10、11 通过。

- [ ] `fitness.js` 本周安排：周一至周日七行可编辑，输入即保存（防抖）。
- [ ] `fitness.js` 训练记录：增删改，字段含日期、动作、组数 × 次数、重量 / 时长、备注。
- [ ] `fitness.js` 一键带入：新增记录时选“从本周安排带入”，自动填当天安排的动作。
- [ ] `fitness.js` 打卡：日历点某天打卡 / 取消，显示连续天数（按日期连续计算，非记录条数）。
- [ ] `diet.js` 食谱安排：早 / 午 / 晚 / 加餐四个时段，输入即保存（防抖）。
- [ ] `diet.js` 饮食记录：增删改，字段含日期、时段、内容、份量 / 热量、备注；日期切换查看往日。
- [ ] `fun.js` 想玩清单：增删改，字段含名称、类型、想玩原因、优先级。
- [ ] `fun.js` 标记完成：从 `wishlist` 移到 `played`，弹窗补填评分（1–5 星）、感想、用时。
- [ ] `fun.js` 按类型筛选：全部 / 游戏 / 影视 / 书。

**阶段验收**：按 PRD 验收标准 9、10、11 逐条操作；打卡连续天数计算正确；刷新后数据保持。

---

### 阶段 4 — 备份恢复与持久化强化（依赖：阶段 0–3）

**目标**：PRD 验收标准 12、13、14、15 通过。

- [ ] 顶栏或首页角落放「导出备份」「导入恢复」两个入口。
- [ ] `store.exportBackup()`：序列化当前数据，生成 `workbench-YYYY-MM-DD.json` 并触发下载。
- [ ] `store.importBackup(file)`：解析 → 校验 `version` 与顶层字段完整性 → `confirmBox` 二次确认 → 自动先导出当前数据 → 覆盖 → 全局重绘。
- [ ] 校验失败：Toast 明确提示“文件不是本应用备份 / 格式损坏”，且不改动现有数据。
- [ ] 持久化全链路测试：新增数据 → F5 刷新 → 关闭浏览器 → 重新打开 → 数据完整。
- [ ] 首页摘要在导入恢复后立即刷新为恢复后的数据。

**阶段验收**：按 PRD 验收标准 12–15 逐条操作，尤其是“异常文件不破坏现有数据”。

---

### 阶段 5 — 全局体验与整体验收（依赖：阶段 4）

**目标**：PRD 全部 17 条验收标准通过。

- [ ] 全模块删除确认：逐处检查删除都经过 `confirmBox`，取消不删除。
- [ ] 全模块空状态：清空后显示引导语，无空白 / 报错。
- [ ] 状态标签一致性：待办 / 进行中 / 完成、优先级、类型在各页颜色和文案一致。
- [ ] 表单校验：必填项为空时禁止提交并给出提示；日期格式统一。
- [ ] 内容转义：输入含 `<`、`&` 的文本，显示正常、不破坏页面结构。
- [ ] 桌面端窗口缩放：常见宽度下布局不溢出、不重叠（不做手机端）。
- [ ] 逐条跑 PRD 第 10 节 1–17 项验收标准，记录结果。
- [ ] 修复验收中发现的问题后，重跑受影响的条目。

**阶段验收**：PRD 17 条全部标记通过。

---

## 五、开发顺序与依赖关系

```
阶段 0（骨架 / 数据层）
   │
   ├── 阶段 1（首页 + 今日计划 + 备忘 + 快速添加）
   │      │
   │      ├── 阶段 2（自媒体 + 开发工作）
   │      └── 阶段 3（健身 + 饮食 + 娱乐，可与阶段 2 并行）
   │
   ├── 阶段 4（备份恢复，依赖阶段 0 数据层 + 各模块数据结构定型）
   │
   └── 阶段 5（全局体验 + 整体验收，依赖阶段 1–4）
```

先做阶段 0 和 1 的价值：最早形成“能打开、能记事、能管任务、数据不丢”的可用闭环，后续模块只是往同一套骨架上加页面。

---

## 六、已知风险与应对

| 风险 | 应对 |
| --- | --- |
| 浏览器在 `file://` 下 localStorage 行为差异 | 主流 Chrome / Edge 可用；阶段 0 先做一次读写刷新验证。若个别浏览器异常，提供一键启动脚本用本地静态服务兜底（不联网），但不作为默认方式。 |
| 用户清理浏览器站点数据导致本地存储被清空 | PRD 已明确此边界；靠阶段 4 的导出备份规避，导入恢复可还原。 |
| 导入时误覆盖现有数据 | 导入前二次确认 + 自动先导出当前数据；校验失败不写入。 |
| 重复任务每天重复生成多条 | 用“来源任务 id + 目标日期”做唯一键，进入日期时检测已存在则跳过。 |
| 首页与子页面状态不同步 | 所有写操作统一走 `store.update` 并 `subscribe` 通知重绘，禁止模块直接改 DOM 冒充数据变更。 |
| 内容含特殊字符破坏页面 | 所有用户文本插入 DOM 前统一 `esc()` 转义。 |
| 拖拽在个别环境失灵 | 保留卡片内“改状态”下拉作为等价替代路径。 |

---

## 七、完成定义（DoD）

一个阶段只有同时满足以下条件才算完成：

1. 该阶段任务清单全部勾选。
2. 对应的 PRD 验收标准逐条实测通过。
3. 刷新、关闭、重开后数据保持。
4. 浏览器控制台无报错。
5. 没有留下 TODO 占位或“临时方案”代码。

全部五个阶段通过后，交付物为：`index.html` + `css/app.css` + `js/` 下各模块 + 本计划与 PRD，双击 `index.html` 即可使用。
