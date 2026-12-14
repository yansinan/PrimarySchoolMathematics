# PrimarySchoolMathematics 设计文档

> 设计文档入口。版本化、可逐项 review。

---

## 当前状态（2026-11-27）

**多设备快照同步** ✅ — 接入自建 `indexDB-snapshot-sync`（分支 `feat/snapshot-sync`）：
练习轮次/答案、出题配置（含练习量）、档位配比、起点档位、挑战题、自动升档、音效、保存的配置全部同步；
双设备配对 + 首绑、自动同步 + 页头状态点、重置前断开同步。
详见 [IMPLEMENTATION_HISTORY.md](./IMPLEMENTATION_HISTORY.md) §19–§24 与 [15-PLAN-snapshot-sync.md](./15-PLAN-snapshot-sync.md)。

**儿童端视口锁 + 按钮焦点/音效** ✅（2026-12-14）：
浏览器捏合/双击缩放与整页拖动被挡（`?zoom=1` 留家长逃生口）；选项虚拟焦点环只在键盘操作时出现，
换题/指针点选即收起；焦点在按钮上按 Enter 不再被练习页抢去提交答案；所有按钮统一音效
（答题键保留原有专属音效，不叠声）。详见 [IMPLEMENTATION_HISTORY.md](./IMPLEMENTATION_HISTORY.md) §27。

**升档方式** ✅ — 默认手动，家长点「升一档」才推进（[14-FIX-level-ladder.md](./14-FIX-level-ladder.md) §九）。

**v3 架构调优** ✅ — A/B/C/D/E/F/G/H 8 大组完成，已合 ui。

**v4 业务阶段** ✅ v4.0a/b/c + P1.6 + P1.8 完成：
- v4.0a 数据库代理（已删，直引 databaseInit）
- v4.0b 错题模块 `wrongAnswerService.js`
- v4.0c 循环解耦 + Getter-First 重构（databaseInit 叶子模块、Answer/Question 域类、死代理清理、串行化锁）
- P1.6 干扰项错题库（选择题优先用错题答案）
- P1.8 3 连对触发复习题（方案 B）

详见 [IMPLEMENTATION_HISTORY.md](./IMPLEMENTATION_HISTORY.md) §8 和 [v4-PLAN-error-injection.md](./v4-PLAN-error-injection.md)。

**准备开始页改版 + 分组练习** ✅（2026-11-26，分支 `feat/start-page-redesign`）：
- 准备开始页：去重复（删「这次练什么」）、历史正确率→**上次正确率**、自适应设置进页内（默认折叠）、
  档位 **降/升一档**、档位配比迁入设置区（24 档限高滚动）、灰说明改 ⓘ 气泡
- 出题抽屉：练习档位区 / 自适应练习量隐藏（观察期到 2026-12-30）、「其他设置」二级抽屉**删除**
  （出题规则内联）、数字范围表格化、卷子五项进「生成卷子」对话框、口算题数+卷子份数同一行
- 自定义练习**按卷子分组**：一张卷子 = 一组，每组结束自评一次，进度按本组算（与自适应对齐）
- 题目多时进度改**细条**（≤10 题用数字小格，>10 用细条）；题组可单个删除；练习全流程**可全键盘操作**
- 选择题干扰项按**真实错因**生成（忘进位 / 忘退位 / 口诀串行 / 把×当+ / 余数当商 …）
- 生成卷子改为**新窗口**打开打印页（数据经 localStorage 跨标签页传递），配置页留在原处
- 清理：删除从未被引用的 `PrintPreviewDialog.vue` / `PaperDownloadDialog.vue`

**错因体系 + 错题库** ✅（2026-11-27，同一分支）：
- `utils/algorithm/explainError.js`：按「算式 + 正确答案 + 孩子答案」反推错因
  （忘进位 / 忘退位 / 看成加减法 / 口诀串行 / 试商偏差 / 余数当商 …），与干扰项模块同源
- 答题时**答错即时给错因**：题目下方常驻错因条（留到答对或换题）+ toast；
  文字输入 / 竖式 / **选择题**三种题型都覆盖
- 错题复习**整题高亮**：当前题命中错题历史 → 橙色渐变底 + 描边 + 「重点复习」徽标
- **错题库分页**：题目来源分页 = 错题库 / 自动生成 / 手动添加；
  行显示「算式 + 划掉的错误答案 + 错因 + 掌握度(历史正确率)」，
  运算符筛选、4 种排序（默认最该练）、点击/Shift 连选/全选/选 N 题自动选择，
  「加入练习」产出题组，可与其它题组混排后统一打印或开练
- 修 `paperGenerator` 丢自定义题组的老 bug（手动添加 / 错题库的题此前不进卷子也不进练习）
- 点「已保存的配置」自动切回「自动生成」页并载入参数（去掉多余确认框）

详见 [17-start-page-redesign.md](./17-start-page-redesign.md)、[18-PLAN-manual-groups.md](./18-PLAN-manual-groups.md)
与 `mockups/{start-page,ratio-title,drawer-compact,progress,wrong-tab,review}/`。

**出题抽屉信息架构定稿** ✅（2026-11-27，v2.3.0）：
题目来源三段分页（错题库/自动生成/手动添加）；自动生成页 = 「已保存的配置」+「出题配置」两块平级；
出题配置一张卡片内分段（几步运算 / 取值范围 / 出题规则 / 数量），不套娃；
添加/清空口算题移到卡片外作为下一步操作；底部出口条独立（带份数/组数）；
行距全量统一 12px；「已添加的题组（N）」取代原来裸标签行。
详见 [17-start-page-redesign.md](./17-start-page-redesign.md) §十三/§十四 与
[RELEASE-v2.3.0.md](./RELEASE-v2.3.0.md)。

**上一版**：[RELEASE-v2.2.0.md](./RELEASE-v2.2.0.md)（准备开始页改版 + 分组自评 + 错因体系 + 错题库）

**下一目标**：
- **v4.2** P3 L2.5 难度等级
- **v3.1** G3 端到端集成测试
- **v2.4.1-3** D3 useChart / C6 出题聚合 / Practice.vue 拆分

---

## 推荐阅读顺序

| # | 文档 | 性质 | 何时读 |
|---|------|------|--------|
| 1 | **[ARCHITECTURE.md](./ARCHITECTURE.md)** | 架构宪法 | 必读 — 任何 PR 前看一遍 |
| 2 | **[DESIGN.md](./DESIGN.md)** | 产品设计 | 业务必读 — 出题流程、profile、stats 三套设计 |
| 3 | **[IMPLEMENTATION_HISTORY.md](./IMPLEMENTATION_HISTORY.md)** | 实施过程 | 选读 — 了解 v2.3+v3 "过去怎么走到这" |
| 4 | [v4-PLAN-error-injection.md](./v4-PLAN-error-injection.md) | v4 业务规划（错题注入 + L2.5）| 必读 — 当前活跃 |
| 5 | [15-PLAN-snapshot-sync.md](./15-PLAN-snapshot-sync.md) | 多设备同步（规划 + 实施记录）| 必读 — 同步相关改动前 |
| 6 | [10-IdeaByUser.md](./10-IdeaByUser.md) | 用户原始创意 | 业务必读 |
| 7 | [17-start-page-redesign.md](./17-start-page-redesign.md) | 准备开始页改版 + 抽屉调整 | 近期改动必读 |
| 8 | [18-PLAN-manual-groups.md](./18-PLAN-manual-groups.md) | 自定义练习分组 + 自评 + 进度 + 键盘 | 练习流程改动必读 |

**v3 调优计划完整版**（archived）：[_ARCHIEVED_05-PLAN-v3-architecture-tuning.md](./_ARCHIEVED_05-PLAN-v3-architecture-tuning.md)

---

## 文档结构

```
designDocs/
├── README.md                              ← 本文件（入口）
│
├── 固定核心（项目必读）
│   ├── ARCHITECTURE.md                   架构宪法（分层 + 目录 + 规则）
│   └── DESIGN.md                          产品设计（业务流程）
│
├── 业务规划（活跃）
│   ├── v4-PLAN-error-injection.md       v4.1 错题注入 + v4.2 L2.5 难度
│   ├── 15-PLAN-snapshot-sync.md         多设备快照同步（可行性 + 阶段计划）
│   ├── 16-PLAN-sfx.md                   音效丰富（成功/失败/结束）
│   ├── 17-start-page-redesign.md        准备开始页改版 + 出题抽屉调整
│   └── 18-PLAN-manual-groups.md         自定义练习分组 + 自评 + 进度 + 全键盘
│
├── 设计图（PNG，随改动一起更新）
│   └── mockups/{start-page,ratio-title,drawer-compact,progress}/
│
├── 实施历史（参考）
│   ├── IMPLEMENTATION_HISTORY.md          v2.3+v3 实施过程（合并历史）
│   ├── RELEASE-v2.2.0.md / RELEASE-v2.3.0.md
│   └── plans/                             历史实施计划（2026-06）
│
├── 工具（方法论）
│   └── execplan/                          ExecPlan 方法论 + SKILL（PSM 适配版）
│
└── _ARCHIEVED_*.md                         已落地计划 / 报告 / smoke test（不读）
    ├── _ARCHIEVED_02-PROGRESS.md          v3 收尾前的逐行 commit 日志
    ├── _ARCHIEVED_03-PLAN-v2-roadmap.md   v2 业务路线图（已落地）
    ├── _ARCHIEVED_04-PLAN-v2-architecture-refactor.md   v2.3 7 阶段计划（已落地）
    ├── _ARCHIEVED_05-PLAN-v3-architecture-tuning.md    v3 8 大组计划（已落地）
    ├── _ARCHIEVED_06-PLAN-v2-ability-analysis.md       P2 阶段（已落地）
    ├── _ARCHIEVED_07-PLAN-v2-ui-roadmap.md   v3.0+ UI 业务规划
    ├── _ARCHIEVED_08-PLAN-v2-自适应出题.md              暂缓
    ├── _ARCHIEVED_11-PLAN-browser-smoke-test.md        smoke test 计划（旧）
    ├── _ARCHIEVED_12-TODO-browser-smoke-test-v2.3.md   smoke test 清单（12/12 通过）
    └── _ARCHIEVED_13-SMOKE-TEST-REPORT-v2.3.md         smoke test 报告
```

> **plans/ 与 execplan/ 的来历**：原为 `.hermes/`（Hermes 工具的机器级目录，一直未纳入版本管理）。
> 2026-12-02 迁移到 x1tablet 时按「一个位置一份资产」收进仓库：项目相关的实施计划进 `plans/`，
> 通用方法论进 `execplan/`；与机器运维相关的计划（如装 Copilot CLI）留在 helix 全局 `~/.hermes/plans/`。

---

## 文档关系图

```
[ARCHITECTURE]   ← 宪法性，所有文档的上位（"现在是什么"）
       │
       ↓ 引用
[README]  ← 当前在哪步（入口索引）
       │
       ├──→ [DESIGN]                          产品设计（业务流程）
       │         │
       │         ↓ 业务规划（活跃）
       │         [v4-PLAN-error-injection]       v4.1 错题注入 + v4.2 L2.5
       │              │
       │              └──→ [_ARCHIEVED_03-PLAN-v2-roadmap]   历史 P0-P5 路线
       │              └──→ [_ARCHIEVED_05-PLAN-v3-architecture-tuning § 12.3.2-4]  粗略规划
       │
       ├──→ [IMPLEMENTATION_HISTORY]        v2.3+v3 实施过程（"过去怎么走"）
       │         │
       │         └──→ [_ARCHIEVED_02-PROGRESS]  逐行 commit 日志
       │         └──→ [_ARCHIEVED_04/05/06-PLAN-*]  已落地的计划
       │
       └──→ [_ARCHIEVED_05-PLAN-v3]          v3 调优 8 大组（含 § 12 下阶段规划）
                │
                ├──→ [_ARCHIEVED_12-TODO-browser-smoke-test]  smoke 清单
                └──→ [_ARCHIEVED_13-...-report]              smoke 报告
```

---

## 编号规范

- **`README.md`** — 入口（无编号）
- **`ARCHITECTURE.md` / `DESIGN.md`** — 核心文档（无编号，长期保留）
- **`IMPLEMENTATION_HISTORY.md`** — 实施历史（无编号）
- **`0X-NAME.md`** — 主线计划 / 业务路线（X 为顺序号，保留以便交叉引用）
- **`_ARCHIEVED_XX-NAME.md`** — 已落地 / 历史（不读，仅保留备查）

字母后缀无序（按阅读顺序排）— 如需进一步分类，加数字小数位（如 `04.1-...`）

---

## 速查表

| 想看什么？ | 看哪份 |
|-----------|--------|
| 当前架构 + 死代码 | [ARCHITECTURE.md](./ARCHITECTURE.md) |
| 已经做了哪些 | [IMPLEMENTATION_HISTORY.md](./IMPLEMENTATION_HISTORY.md) |
| v2 整体规划（archived）| [_ARCHIEVED_03-PLAN-v2-roadmap.md](./_ARCHIEVED_03-PLAN-v2-roadmap.md) |
| v4 业务（错题注入 + L2.5）| [v4-PLAN-error-injection.md](./v4-PLAN-error-injection.md) |
| 怎么把代码迁成目标态 | [_ARCHIEVED_04-PLAN-v2-architecture-refactor.md](./_ARCHIEVED_04-PLAN-v2-architecture-refactor.md) |
| 怎么清死代码 / 调优 | [_ARCHIEVED_05-PLAN-v3-architecture-tuning.md](./_ARCHIEVED_05-PLAN-v3-architecture-tuning.md) |
| 产品设计 | [DESIGN.md](./DESIGN.md) |
| P2 阶段细节 | [_ARCHIEVED_06-PLAN-v2-ability-analysis.md](./_ARCHIEVED_06-PLAN-v2-ability-analysis.md) |
| UI 业务 v3.0+ | [_ARCHIEVED_07-PLAN-v2-ui-roadmap.md](./_ARCHIEVED_07-PLAN-v2-ui-roadmap.md) |
| 出题流程业务 | [DESIGN.md](./DESIGN.md) |
| 浏览器实测细节 | [_ARCHIEVED_12-TODO-browser-smoke-test-v2.3.md](./_ARCHIEVED_12-TODO-browser-smoke-test-v2.3.md) |
| 多设备同步（规划） | [15-PLAN-snapshot-sync.md](./15-PLAN-snapshot-sync.md) |
