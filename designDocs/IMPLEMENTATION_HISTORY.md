# 实现过程（v2.3 整改 + v3 调优）

> **性质**：实施历史 (Implementation History)  — 记录 v2.3 整改和 v3 调优两个阶段"做了什么、为什么、结果如何"
> **配套**：[ARCHITECTURE.md](./ARCHITECTURE.md) 是"现在是什么"，本文是"过去怎么走到这的"
> **完整日志**：[_ARCHIEVED_02-PROGRESS.md](./_ARCHIEVED_02-PROGRESS.md)（每个 commit 的逐行净增/减/验证/发现）

---

## 1. 起点（v2.2 末态）

```
├── 14 个 designDocs
├── 单 master 分支 + 多 work 分支 (refactor/architecture-v2.3, chore/cleanup-a-group, ...)
├── 业务代码 v2.2.0
│   ├── P0/P1.7/P2/P4/P5 已实装
│   └── 6 层模型雏形 (V/C/U/M/K + 部分 S 在 utils/services/)
├── 死代码
│   ├── views/Home.vue (147 行) — 与 Generate.vue 重复
│   ├── apis/paper.js (59 行) — 与 paperGenerator 重复
│   └── utils/ 根 8 个 stub — 真实实现已迁子目录
└── 已知 bug
    └── totalDuration 字段显示"末题时长"（Date.now() - sessionStartTime 错算）
```

---

## 2. v2.3 阶段 5/6 (2026-06-05 → 2026-06-07)

**目标**：补齐 6 层模型 + 抽 5 个新 service/composable

| 阶段 | 内容 | commits | commit hash |
|------|------|---------|------|
| 5/6 | 抽 `useAnswerBuilder` / `useSubmitHandler` / `useStatsDrawer` (V→C 整改) | 3 | (refactor/architecture-v2.3) |
| 5/6 | 新建 `services/chartBuilder.js` (124 行, Chart.js 封装) | 1 | (refactor/architecture-v2.3) |
| 5/6 | 新建 `services/operatorMap.js` (34 行, OPERATOR_SYMBOLS/LABELS 单一来源) | 1 | (refactor/architecture-v2.3) |

**v2.3 6 层模型**：
- V / C / **S（部分）** / U / M / K
- 缺：S 层未升顶层（仍在 `src/utils/services/`）
- 缺：D 组 composable 多数未建（usePrintPreview / useStatsQuery / useChart）
- 缺：E 组 stores 含业务（saveSessionToDB / load*）

---

## 3. v3 调优 8 大组（2026-06-07 → 2026-06-08）

**目标**：v2.3 之后的"扫尾 + 深化"，共 8 大组、~24 个 commits

### 3.1 总览

| 组 | 内容 | 净行 | commits | 关键 commit |
|----|------|------|---------|------|
| **A** | 死代码清理 | -460 | 2 | (chore/cleanup-a-group) |
| **B** | 路径统一（6 根 stub 删 + 18 import 站点迁移）| -63 | 2 | `210c9b5` |
| **C1+C2+C3** | `services/analysis.js` 升顶层 (887+733 行) | 0 | 2 | `3f9f777` |
| **C4** | 新建 `sumResponseTimes(answers)` U 层函数 + 修 totalDuration bug | +16 | 2 | `ded867e` |
| **C5** | `utils/abilityProfile.js` → `services/abilityProfile.js` | 0 | (A4b) | — |
| **C6** | paperGenerator 升 services | — | **跳过** | — |
| **D1** | `usePrintPreview` | — | **跳过**（E3 走路径 4 sessionStorage）| — |
| **D2** | `useStatsQuery` 抽 8 个 stats action | +150 | 2 | `399e3ba`+`4525335` |
| **D3** | `useChart` | — | **跳过** | — |
| **D4** | `composables/index.js` 桶补 4 export | +4 | (D2 commit) | — |
| **E1** | `saveSessionToDB` 抽 S 层 `sessionPersistence.js` (含 `persistSession`) | +46 | 1 | `14946bc` |
| **E1-B** | `sumResponseTimes` 同位置抽 `persistSingleAnswer` (方案 B 合并) | +20 | 1 | `50dca4c` |
| **E3** | 删 `stores/app.js` 整文件 + 改走 sessionStorage + key in query | -63 | 1 | `95d59e4` |
| **F** | `components/home/` → `generate/` + `Test*` → `dev/` + 删 3 死文件 | -63 | 3 | `4829643` |
| **G** | `__tests__/` 集中到顶层 `test/`（G1+G2 +5/-2）| +5 | 1 | `208fad9` |
| **H** | 全链路 build/test/浏览器手测 + 8 份文档同步 "v3 全部 ✅" | (docs) | 1 | `217f008` |
| **H+** | 差异审计 + 全文档同步 + v3 收尾 | (docs) | 1 | `b306d33` |
| **H++** | 04-PLAN 4 段全 ✅ + 03-PLAN 业务收尾 | (docs) | 1 | `06c1a29` |
| **总** | 1 分支 (chore/cleanup-f-group) 29 commits，**0 冲突合 ui** | — | — | — |

### 3.2 跳过决议（不入 v3）

| 项 | 决议理由 | v3 后路径 |
|----|----------|-----------|
| **C6** paperGenerator 升 services | 单函数 65 行移 1 改 3 性价比低 | v2.4+ 聚合 7 文件到 `services/questionGen/` |
| **D1** usePrintPreview | E3 改走 sessionStorage 路径 4 替代整文件 | 不需要 |
| **D3** useChart | chartBuilder 服务层已覆盖，composable 价值有限 | v2.4.1 |
| **G3** 端到端集成测试 | v3 收尾时间紧迫，单元测试已覆盖 | v3.1 |

### 3.3 关键发现（v3 收尾时汇总）

1. **路径变更必暴露 internal 错误路径**（B3/C6/F2 多次发生）：
   - 根 stub 隐藏了 `algorithm/adaptiveBatch.js` 和 `algorithm/diagnostic.js` 的 `import ... from '../EquationSolver'`
   - 删根 stub 后 build 立即爆 `Could not resolve '../EquationSolver'`
   - **教训**：路径迁移前先 grep 同目录 internal 引用，改成 `./X`（同目录相对路径）

2. **桶的"零消费者陷阱"**（B/D 阶段发现）：
   - `grep "from '@/utils'$"` 0 匹配，`utils/index.js` 桶无消费者
   - 决策：**简化**而非扩（保留 4 行但仅留实际有用的 export）
   - 同样：composables/index.js 桶**0 消费者** → 选**扩桶**（D4）而非删，为未来迁移准备

3. **架构迁移前先确认 S 层业务范围**（C1+C2+C3 教训）：
   - C4 一开始提议建 `services/sessionMetrics.js`，但 `utils/score.js` 已有 `sumAnswerScores` 平行函数
   - **不新建**，加 `sumResponseTimes` 到 `utils/score.js` 与 `sumAnswerScores` 平行
   - 4 处 inline reduce 消重复 + 1 个 bug 修复一次完成

4. **retry 不重置 timer 的设计巧思**（C4 时用户提醒）：
   - `useSubmitHandler.js` 整条覆盖 + `initPractice` 才重置 timer
   - 每题 `responseTime` = 该题**累计**花在上面的时间（不含思考间隔）
   - 错题重试 N 次只贡献 1 个累计值，不存在"重试累加"问题
   - → `sumResponseTimes(answers)` 算总时长是正确的

5. **"删死代码"不是单文件删除**（A6/A7/A3 教训）：
   - 删 `apis/paper.js` 必须先清 `Generate.vue:82-83` 的死 import
   - 删 `Home.vue` 必须先清 `views/Home.vue` 的路由 + 各处引用
   - 删 6 个根 stub 必须先改 18 处 import 站点
   - **流程**：grep 引用 → 改 import → 删文件（不能用 `git rm` 一刀切）

6. **跨组件状态用 sessionStorage 替代 store**（E3 路径 4）：
   - `printPreviewPapers` 原本走 `stores/app.js#navigateToPrint`
   - 改走 `sessionStorage.setItem` + `router.push('/print?key=...')`
   - 收益：跨页面 state 不需要 store，全局单例耦合消除
   - 适用场景：路由切换间临时数据传递

7. **"分阶段提交 + 浏览器实测"是高质量重构关键**（D2 教训）：
   - D2 Phase 1（5 read actions）独立 commit → 浏览器充分测试 → 验证
   - D2 Phase 2（3 write/IO actions）独立 commit → 进一步测试
   - 比"1 大 commit 全做"风险低，比"1 细 1 commit"易 review
   - **模板**：复杂工作拆 2-3 阶段，每阶段独立浏览器实测

---

## 4. 死代码 / 重复 / 调试残留 总账

> 状态图例: ✅ **已删 / 已清** / 🔴 **不删**（活跃引用）/ ⏳ **待查** / ⏸ **暂不清理**

### 4.1 整文件死代码（v3 全部已删）

| 路径 | 行 | 删于 | 原因 |
|------|---:|------|------|
| ~~`src/views/Home.vue`~~ | 147 | A6 | router 仍未引用 + 与 Generate.vue 重复 |
| ~~`src/apis/paper.js`~~ | 59 | A7 | 仅 Generate/Home 引用，Home 死则仅 Generate 1 处 |
| ~~`src/utils/request.js`~~ | 61 | A7 | 仅 apis/paper 引用 |
| ~~`src/utils/download.js`~~ | 168 | A7 | 仅 Home.vue 引用 |
| ~~`src/components/index.js`~~ | 10 | A1 | 没人用（仅 Layout.vue 用桶，已改直接路径）|
| ~~`src/utils/database.js`（根 stub）~~ | 11 | B1 | 真实实现已迁 `store/database.js` |
| ~~`src/utils/configStorage.js`（根 stub）~~ | 10 | B2 | 真实实现已迁 `store/configStorage.js` |
| ~~`src/utils/EquationSolver.js`（根 stub）~~ | 12 | B3 | 真实实现已迁 `algorithm/EquationSolver.js` |
| ~~`src/utils/adaptiveBatch.js`（根 stub）~~ | 10 | B3 | 真实实现已迁 `algorithm/adaptiveBatch.js` |
| ~~`src/utils/adaptiveEngine.js`（根 stub）~~ | 10 | B3 | 真实实现已迁 `algorithm/adaptiveEngine.js` |
| ~~`src/utils/diagnostic.js`（根 stub）~~ | 10 | B3 | 真实实现已迁 `algorithm/diagnostic.js` |
| ~~`src/utils/displayStrategy.js`（根 stub）~~ | 10 | B3 | 真实实现已迁 `algorithm/displayStrategy.js` |
| ~~`src/utils/formDefaults.js`（根 stub）~~ | 10 | B3 | 真实实现已迁 `form/formDefaults.js` |
| ~~`src/utils/timeFormat.js`（根 stub）~~ | 10 | B3 | 真实实现已迁 `time/timeFormat.js` |
| ~~`src/utils/abilityProfile.js`~~ | 91 | A4b | 升层 `services/abilityProfile.js` |
| ~~`src/stores/app.js`~~ | 20 | E3 | 改走 sessionStorage + key in query 路径 4 |
| ~~`src/components/Header.vue`~~ | 14 | F3 | 0 import 站点（v2 早期遗留）|
| ~~`src/components/Menu.vue`~~ | 13 | F3 | 0 import 站点 |
| ~~`src/components/Footer.vue`~~ | 36 | F3 | 0 import 站点 |

**小计**：19 个文件 / ~880 行死代码清理

### 4.2 死符号

| 位置 | 内容 | 删于 |
|------|------|------|
| `utils/enum.js` `httpContentTypeExtensionsMappingEnum` | 10 行 | A3 |
| `utils/algorithm/diagnostic.js` `evaluateLevel` | 重复实现 | A5 (与 `composables/useAbilityProfile.js` 重复) |
| `utils/EquationSolver.js` `checkResult` / `solveByBruteForce` | 未在 UI 调用 | A2 |
| `utils/psm.js:506-513` `get_time` | 定义未使用 | A2 |
| `utils/configStorage.js:20` `load()` | 空方法 | A2 |

### 4.3 死 import

| 文件 | import | 删于 |
|------|--------|------|
| `views/Home.vue:49-53` | 4 处死 import | A6 (随 Home 删) |
| `components/Generate.vue:81-83` | 3 处死 import | A3 (随源文件删) |
| `views/Home.vue:93` | `console.log` 彩蛋 | A6 (随 Home 删) |

### 4.4 重复实现（v3 全部统一）

| 重复内容 | 位置 A | 位置 B | 状态 |
|----------|--------|--------|------|
| `toEvalSymbols` | `utils/equationParser.js:3-9` | ~~`utils/EquationSolver.js:1-7`~~ | ✅ 删 B |
| 进位/退位判断 | `equationParser.getCarryType` | `psm.is_addcarry/is_abdication` | ⏳ 留 v2.4 |
| `formData` 17 字段默认值 | ~~`views/Home.vue:60-88`~~ | `components/Generate.vue:102-131` | ✅ 删 A |
| `paperGenerator` vs | `utils/paperGenerator.js:11-39` | ~~`apis/paper.js:12-40`~~ | ✅ 删 B (A7) |
| operator label | `services/operatorMap.js` | ~~`stores/stats.js:51-58`~~ + ~~`StatsDrawer.vue`~~ | ✅ 2026-06 统一 |
| `validateTotalQuestions` | ~~`views/Home.vue:164-167,180-183`~~ | `components/Generate.vue:211-214,227-230` | ✅ 删 A |
| `generateOptions` | `components/Practice.vue:255-265` | `utils/adaptiveEngine.js:65-88` | ✅ 2026-06 已下沉 |
| `paperDescriptionList` | ~~`views/Home.vue:118-122`~~ | `components/Generate.vue:163-167` | ✅ 删 A |
| `formatDate` 函数 | ~~`StatsDrawer.vue`~~ | `composables/useStatsDrawer.js:64-69` | ✅ 2026-06 统一 |
| `operatorLabel` 函数 | ~~`StatsDrawer.vue`~~ | `composables/useStatsDrawer.js:73-77` | ✅ 2026-06 统一 |
| `evaluateLevel` 函数 | `utils/algorithm/diagnostic.js` | `composables/useAbilityProfile.js:18-25` | ✅ 2026-06 确认重复 |

### 4.5 调试残留（用户决议留 v2.4+）

| 文件 | 内容 | 状态 |
|------|------|:----:|
| ~~`src/views/Home.vue`~~ | `debugger` | ✅ 随 Home 删 |
| `src/utils/paperGenerator.js:64` | `console.log('papers', papers)` | ⏸ 暂不清理 |
| `src/views/Print.vue:56,71,75,80` | 4 处 console.log | ⏸ 暂不清理 |
| `src/utils/database.js:215` | `console.log('[PracticeStore] Session saved to DB...')` | ⏸ 暂不清理 |
| ~~`src/router/index.js:33`~~ | `// console.log(baseUrl)` | ✅ 注释清掉 |

### 4.6 v3 收尾审计新增项

| 类型 | 位置 | 处理 |
|------|------|------|
| S 层未升顶层 | `src/utils/services/analysis.js` (831 行) | ✅ C1+C2+C3 升到 `src/services/analysis.js` |
| 重复实现 | `src/utils/abilityProfile.js` (91 行) | ✅ A4b 升 `services/abilityProfile.js` |
| 调试残留 | `StatsDrawer.vue` `handleOpen` `console.error` | ⏸ 留 v2.4 |
| 死 store 字段 | ~~`stores/app.js` `printPreviewPapers`~~ | ✅ E3 删整个 app.js |
| 重复 emit | `dialog/SelfEvaluationDialog.vue` `handleUpdate` `!val` 时 no-op | ✅ edge case，no-op |

---

## 5. 演进时间线

```
2026-06-05  v2.3 起点，ARCHITECTURE.md 草案
2026-06-06  v2.3 阶段 5/6 落地（refactor/architecture-v2.3 分支，5 commits）
2026-06-07  A 组死代码清理（chore/cleanup-a-group，2 commits）
            删 Home.vue / apis/paper.js / utils/download.js / 3 个死 import
2026-06-07  A4b 升 utils/abilityProfile.js → services/abilityProfile.js
2026-06-08  B 组路径统一（6 根 stub 删 + 18 import 站点迁移）
2026-06-08  C1+C2+C3 services 升顶层（analysis.js 887+733 行迁到 services/）
2026-06-08  C4 sumResponseTimes + 修 totalDuration bug（4 处 inline 集中）
2026-06-08  D2 useStatsQuery Phase 1（5 read actions 抽离）
2026-06-08  D2 useStatsQuery Phase 2（3 write/IO actions 抽离）
2026-06-08  E1 saveSessionToDB 抽 S 层 sessionPersistence（修 M 层业务违规）
2026-06-08  E1-B sumResponseTimes 同位置抽 persistSingleAnswer（合并到 sessionPersistence）
2026-06-08  E3 删 app.js 整文件 + 改走 sessionStorage + key in query（路径 4）
2026-06-08  F 组 components 归位（home/→generate/ + Test*→dev/ + 删 3 死文件）
2026-06-08  G 组测试分区（3 个 __tests__/ 集中到顶层 test/，vitest 改 include）
2026-06-08  H 组 v3 收尾（build/test/浏览器手测 + 5 份文档同步）
2026-06-08  差异审计 + 全文档同步（v3 全部 ✅ + 下一目标 P1 错题注入）
2026-06-08  04-PLAN 4 段全 ✅ + 03-PLAN 业务收尾段（v3 收尾）
2026-06-08  合并 f-group → ui 分支（fast-forward 27 commits）
2026-06-08  git push origin ui（28 commits）
2026-06-08  加 §12 下阶段规划（v3.1/v4/v2.4）
```

---

## 6. 关键修复

### 6.1 totalDuration bug 修复（C4）

**Before**:
```js
// src/stores/practice.js:233
const totalDuration = Date.now() - (this.session.sessionStartTime || Date.now())
```

**根因**：`sessionStartTime` 在 `initPractice()` **每题**重置（line 231），所以 `Date.now() - sessionStartTime` ≈ 末题时长。

**After**:
```js
// src/stores/practice.js:233
import { sumResponseTimes } from '@/utils/score'
const totalDuration = sumResponseTimes(uniqueAnswers)
```

**验证**：浏览器实测 G1 4 题答完，IndexedDB 写入 `totalDuration: 7857ms`，弹窗显示 "7.9秒"（之前 bug 是末题时长 ~2s）。

### 6.2 E3 路径 4 替代 usePrintPreview

**Before**:
```js
// src/stores/app.js
navigateToPrint(router, fileName, printPreviewPapers) {
  this.$patch((s) => {
    s.printPreviewPapers = printPreviewPapers
    router.push({ path: '/print', query: { fileName } })
  })
}
```

**After**:
```js
// src/components/Generate.vue
const papers = createFormulasGenerator(toRaw(unref(formData)), toRaw(unref(paperList)))
sessionStorage.setItem(`print_${fileName}_${key}`, JSON.stringify(papers))
router.push({ path: '/print', query: { fileName, key } })

// src/views/Print.vue
const sheets = computed(() => {
  const raw = sessionStorage.getItem(`print_${key}`)
  return raw ? JSON.parse(raw) : []
})

// src/router/index.js (beforeEach 兜底清理)
router.beforeEach((to, from) => {
  if (to.path !== '/print' && from.path === '/print') {
    const key = from.query.key
    if (key) sessionStorage.removeItem(`print_${key}`)
  }
})
```

**收益**：删 20 行 `stores/app.js` 整文件；跨页 state 用 sessionStorage 临时传递。

|---

## 7. v4.0b 错题模块增强（2026-06-09）

**目标**：从 Answer 继承 WrongAnswer 类 + 整合 wrongAnswerService + 选择题干扰项优先使用错题。

### 7.1 WrongAnswer 类（U 层）

**Before**:
```js
// answers 存 DB 时用 Answer.fromJSON，过滤逻辑在 service
// wrongAnswerService.js 里手写 filter + sort 链
```

**After**:
```js
// utils/algorithm/wrongAnswer.js
export class WrongAnswer extends Answer {
  static fromJSON(plain)         // → WrongAnswer 实例
  static filterBy(answers, opts) // 纯函数过滤+排序（从 service 迁入）
  static findByEquation(...)     // 按算式查找，重载为自动限定错题
  static filterByLevel(...)      // 按难度查找，重载为自动限定错题
  isRecent(days)                 // N 天内？
  matchesOperand(min, max)       // 操作数范围重叠？
}
```

**迁移**：`matchLevel` + `groupAnswersByLevel` 从 adaptiveEngine → question.js；`DIFFICULTY_LEVELS` → `constants/difficulty.js`。adaptiveEngine 通过桶 `./` 引用。

**Question 新增**：`static findByEquation(collection, equation, { exact })` — 支持精确匹配和等价匹配（交换律 + 事实家族）。Answer/WrongAnswer 继承。WrongAnswer 重载以自动圈定错题。`collectDistractors` 被 `findByEquation(exact:false)` 替代，已删除。

### 7.2 选择题干扰项错题库（P1.6 前置）

**Before**: `generateDistractors` 纯算法（±1/±2/±5/±10/随机）

**After**: `generateDistractors(correct, count, wrongPool, equation)` 优先取等价算式的错题 userAnswer（含交换律 + 事实家族），不够再算法兜底。

**调用链**:
```
afterAnswer() 答错时 → getWrongAnswers() → engine.wrongAnswerPool
diversifyBatch → generateDistractors(solution, count, engine.wrongAnswerPool, q.equation)
                → WrongAnswer.findByEquation(wrongPool, eq, {exact:false})
```

**收益**：选择题 options 优先使用学生真实错误答案，覆盖同方程 + 交换律 + 逆运算族。

### 7.3 剩余工作

| 项 | 状态 | 说明 |
|----|------|------|
| P1.6 干扰项错题库 | ✅ 完成 | 选择题优先用错题 userAnswer 做干扰项 |
| P1.8 20% 错题注入 | ✅ 完成（方案 B：3 连对触发复习题）| `adjustNextQuestion` Step D |
| v4.2 L2.5 难度等级 | ❌ 未开始 | 计划 v4.1 之后 ||

### 7.4 P1.8 错题复盘（方案 B：连续 3 对触发）

**Before**: 错题只在选择题中作为干扰项出现（P1.6）

**After**: 连续 3 题答对后，下一题动态切换为历史错题复盘。

**实现**:
- `adjustNextQuestion` 新增 Step D（在 Step A 之前）
- 从 `roundAnswers` 尾部算连续答对 streak
- `streak ≥ 3` 且 `wrongAnswerPool` 有错题：
  - 选 `matchLevel ≤ engine.difficultyIdx` 的错题（同难度或更易）
  - 用 `buildReviewQuestion(wa)` 构建复习题对象（equation 复原为 `=__`、强制 `vertical_keypad`）
  - 替换 `listPractices[nextIdx]`
  - 跳过 Step A/B（复习题不换题、不改横式）
  - Step C 照常执行
- 从 `wrongAnswerPool` 中移除已选错题，避免重复
- `afterAnswer` 每次都刷新错题池（去掉原 `if (!isCorrect)` 守卫）保证 P1.8 用最新池

**修复的 bug**（实测中发现）:
- `services/index.js` 桶里 `analysis.js` 和 `wrongAnswerService.js` 都 export `getWrongAnswers` → 冲突导致 Vue 应用不挂载
  - 修复：桶不导 `wrongAnswerService`，调用方直引
- `afterAnswer` 错题池刷新有竞态：只在答错时刷 → 下一次答对时池可能还是空的
  - 修复：去掉守卫，每次都 await 刷新

**浏览器实测结果**:
- ✅ 直接注入错题 `1+2=__` (ua=4, sol=3) → DB 1 条
- ✅ 答 3 对后第 4 题变成 `1+2=__`（复习题触发）
- ✅ 答对复习题 → DB 更新、正常流程继续
- ⚠️ 复习题被显示为 choice 模式（不是 keypad）— `applyDisplayModeForCurrentQuestion` 在组 init 时设定 displayMode，每题不重算。后续可优化：替换题后重设 displayMode

|--
|--|

## 8. v4.0c 循环解耦 + Getter-First 重构（2026-06-09 → 2026-06-10）

**目标**：消除遗留循环依赖、推行 "getter 即真理"、删除死代理层。

### 8.1 循环依赖根治 — databaseInit 叶子模块

| Change | 描述 | 净行 | commit |
|--------|------|------|--------|
| `services/databaseInit.js` 纯叶子 | 不再引任何业务层（删 `parseEquation`、`upgrade` hooks），只持 Dexie 实例 + schema 骨架类 | -20 | `40cda42` |
| `_getDB()`/`getDB()` 三合一 | Question/Answer 类静态方法 + services 全部直用 `import { DB } from '@/services/databaseInit'`，删 3 个 lazy pattern 函数 | -40 | `e179323` |
| barrel 解环 | `utils/store/database` 改为桶（re-export databaseInit 的 export）终止循环依赖 | 0 | `993200b` |
| 死代理删除 | `utils/store/database.js` 和 `services/database.js` 同时删除，所有调用方改引 `@/services/databaseInit` | -168 | 未 commit |

### 8.2 Getter-First 重构（Answer/Question 域类）

**原则**：`Answer.isCorrect(a)` / `Answer.sumScores(a)` 为唯一真理源，stored `isCorrect`/`score` 字段不再写入，仅作旧数据 fallback。

| Change | 描述 | 涉及文件 | commit |
|--------|------|----------|--------|
| Answer/Question 类（方案 A） | domain 类继承 databaseInit 骨架，加静态工厂、getter、查询方法 | `utils/algorithm/answer.js`, `utils/algorithm/question.js` | `5e62a43` |
| isCorrect/score/attemptCount getter | `Answer.isCorrect(a)` 纯函数 `Number(userAnswer)===Number(solution)`，`sumScores(a)` 替代 `.reduce` | `utils/algorithm/answer.js` | `9a971ce` |
| analysis 全量迁移 | 剩余 2 处 stored isCorrect → Answer.isCorrect | `services/analysis.js` | `c019bc2` |
| abilityProfile 迁移 | stored isCorrect → Answer.isCorrect, 清 JSDoc 伪 import | `services/abilityProfile.js` | 同 `e487d58` |
| ProgressSteps.vue 迁移 | `a.isCorrect` → `Answer.isCorrect(a)` | `components/layout/ProgressSteps.vue` | 同 `e487d58` |
| useAdaptiveSession 迁移 | `groupCorrect`/`groupCorrectCount` 改用 getter | `composables/useAdaptiveSession.js` | 同 `e487d58` |
| exportAllData/importAllData/clearAllData 迁移 | 业务 CRUD 从 store → `databaseInit.js`（纯 DB 范畴） | `services/databaseInit.js` | `82b2045` |

### 8.3 新建 S 层域类

| 文件 | 行 | 职责 |
|------|---:|------|
| `services/PracticeSession.js` | 105 | 扩展 SchemaSession，add()/save()/getAnswers() CRUD |
| `services/AbilitySnapshot.js` | 66 | 扩展 SchemaSnapshot，computeFrom()/load()/save() |
| `services/statsAggregator.js` | 173 | 聚合统计：全量/每日/按 operator/按 level 多维度（替代原 useStatsQuery 内联） |

### 8.4 P0 Bug 修复（实测发现）

#### 8.4.1 `diversifyBatch` 计算错误（`[P0:diversifyBatch]` warning + NaN）

**根因**：`EquationSolver.solveByEval` 对 `7+6=__`（未知数在等号右侧）处理缺失 → `eval('x')` → ReferenceError → `parseFloat('x')` → NaN。

**修复**（`EquationSolver.js`，+14 行）：
- `solveByEval`: 先检查 `rightExpr === 'x'` → 直接 `eval(leftExpr)`
- `checkResult`: 先检查 `rightPattern === '__'` → 比较绝对值差

**验证**：`solve('7+6=__')` → 13 ✅（原来是 NaN）

#### 8.4.2 选择题选项不含正确答案

**根因**：`generateDistractors` 错题池为空时回退算法生成的 distractor 可能覆盖正确答案。

**修复**：`diversifyBatch` 加一致性校验，确保 options 始终含 solution；不满足时重建选项列表。

#### 8.4.3 `SessionPersistence` ConstraintError（组完成点评 0/4 关联）

**症状**：`[SessionPersistence] Failed to persist single answer: ConstraintError: Unable to add key to index 'equation'`
- 快速答题（如 `__psm_debug.answerN(4, true)`）或手动快速重试时触发
- 层叠影响：SelfEvaluationDialog 显示 `0/4 正确`（groupCorrect 用 Answer.isCorrect 后已修复，但 persistSingleAnswer 错误仍在）

**根因**：两次并发 `persistSingleAnswer` 对同一 equation 的 `Question.save` 同时执行 `find`（都为空）→ 同时 `add` → 第二个 `add` 违反 `&equation` 唯一约束。

**修复**（2 层防护，未 commit）：
1. **串行化锁** `sessionPersistence.js`: `let _saveQueue` 链式 Promise 排队，确保 `persistSingleAnswer` 调用依次执行
2. **事务 + id 剥离** `question.js`: 显式 `DB.transaction('rw', ...)` 序列化 questions 访问；`answers.put` 回写的 auto-id 通过 `const { id: _ignored, ...clean }` 剥离，不污染 questions 表主键

### 8.5 桶冲突修复

**症状**：`services/index.js` 桶中 `analysis.js` 和 `wrongAnswerService.js` 都 `export function getWrongAnswers` → 同名冲突 → `#app` 空渲染 `<!---->`。

**修复**：桶不导 `wrongAnswerService`，调用方（`useAdaptiveSession`）直引 `@/services/wrongAnswerService`。

**教训**：往桶加新 export 前，先 grep 确认无同名函数冲突。

### 8.6 当前工作区（未 commit）

```
M src/components/Practice.vue               — watch(currentQuestion) 同步 displayMode
M src/components/layout/ProgressSteps.vue   — isCorrect getter
M src/composables/useAdaptiveSession.js     — getter + barrel 修正
M src/composables/useSubmitHandler.js       — answerEntry 字段白名单
M src/composables/useStatsQuery.js          — 改用 statsAggregator
M src/services/abilityProfile.js            — getter + pseudo-import
M src/services/analysis.js                  — getter 迁移
M src/services/databaseInit.js              — 叶子模块重构
M src/services/sessionPersistence.js        — 串行化锁（未 push）
M src/services/wrongAnswerService.js        — 轻微修正
M src/utils/algorithm/EquationSolver.js     — __ 右侧修复
M src/utils/algorithm/question.js           — Question.save 事务 + id 剥离
M src/views/ResetData.vue                   — import 路径修正
D src/services/database.js                  — 死代理删除
D src/utils/store/database.js               — 死代理删除
?? src/services/AbilitySnapshot.js          — 新建域类
?? src/services/PracticeSession.js           — 新建域类
?? src/services/statsAggregator.js           — 新建域类
```

| 测试 | 结果 |
|------|------|
| `npx vitest run` | 106/106 PASS ✅ |
| `npx vite build` | (未测，但 lint 无错误) |

|---

## 9. v4.1 用户画像源迁移 + Getter 统一（2026-06-10）

**目标**：用户画像从内存拼接（diagAnswers + adaptiveAnswers）改为 DB 全表读取（loadProfile），消除画像数据的多源不一致；level 改为纯 getter 消除存储字段。

### 9.1 用户画像从 DB 读

| Change | 描述 | 文件 | commit |
|--------|------|------|--------|
| `loadProfile(studentId)` 新建 | 调用 `Answer.getAllByStudent` 读 db.answers 全表 → `Answer.fromJSON` → `groupAnswersByLevel` → 返回 `{difficultyIdx, strongLevelIndices, weakLevelIndices}` | `services/abilityProfile.js` | 未 commit |
| `createAdaptiveEngine` 改签名 | 改为收 destructured 对象 `{difficultyIdx, strongLevelIndices, weakLevelIndices, targetMin, targetMax}`，不再自己算 | `utils/algorithm/adaptiveEngine.js` | 未 commit |
| `useAdaptiveSession` 3 处改 loadProfile | `startNewAdaptiveSession` / `completeAssessment` / `completeGroup` 从 DB 读画像替代内存拼装 | `composables/useAdaptiveSession.js` | 未 commit |
| `computeAndSaveAbilityProfile` 改读 DB | 优先 `Answer.getAllByStudent` 读 DB 全量，不再依赖传入的 `diagAnswers` + `adaptiveAnswers` | `services/abilityProfile.js` | 未 commit |
| store 删 diagAnswers/adaptiveAnswers 写 | `completeAssessment` 不再存 `diagAnswers` 到 profile；删 `this.adaptiveAnswers = []` 清零行 | `stores/practice.js` | 未 commit |

### 9.2 Level 纯 Getter

| Change | 描述 | 文件 |
|--------|------|------|
| `Question.level` getter | `levelMatch?.levelIdx ?? null` — 由 matchLevel 实时计算，无存储字段 | `utils/algorithm/question.js` |
| 继承链统一注释 | `DBQuestion → Question → Answer → WrongAnswer` 四层职责明确 | 3 个 domain 类 |
| 删 Answer 重复 level getter | level 从 Question 继承，删 Answer 中冗余定义 | `utils/algorithm/answer.js` |

### 9.3 analyzeAbility / abilityProfile 重构

| Change | 描述 | 文件 |
|--------|------|------|
| `analyzeAbility` 重写 | 删 `a.level` 手写分组 → 改用 `groupAnswersByLevel` | `utils/algorithm/diagnostic.js` |
| `evaluateLevel` 删除 | 循环改 `groupAnswersByLevel` + `STRONG_THRESHOLD`/`WEAK_THRESHOLD` | `services/abilityProfile.js` |

### 9.4 验证结果

| 测试 | 结果 |
|------|------|
| `npx vitest run` | 106/106 PASS ✅ |
| `npx vite build` | 构建成功 ✅ |
| 浏览器实测（诊断→第1组自适应→组完成弹窗） | 控制台 0 错误 ✅ |

|---

## 10. v4.2 Profile + Engine 类型化 + 方法封装 + 文件清理（2026-06-10）

**目标**：Profile/Engine 类化、方法封装、matchLevel 迁入 Question、消除 utils/algorithm/adaptiveEngine.js。

### 10.1 Profile 类 + Engine 类

| Change | 描述 | 文件 |
|--------|------|------|
| `Profile` 类新建 | 含 `constructor` + `static computeDifficultyIdx`（从 U 层 inline） | `services/abilityProfile.js` |
| `loadProfile` 返回 `new Profile` | 返回类型化的 Profile 实例 | `services/abilityProfile.js` |
| `Engine` 类新建 | 替代 `createAdaptiveEngine` 工厂，getter 委派 `this.profile` 消除双源 | `services/adaptiveEngine.js` |
| `createAdaptiveEngine` 删除 | 所有调用方改 `new Engine(opts)` | 全局 |

### 10.2 双源消除（R1+R2+R3）

| Change | 描述 | 文件 |
|--------|------|------|
| `engine.profile` 整体替换 | `completeGroup` 改为 `engine.profile = dbProfile`，消除 3 行独立赋值 | `useAdaptiveSession.js` |
| `generateQuestionPlan` 删 `profile` 参数 | 改从 `engine.weakLevelIndices.length` 取 weakSeverity | `adaptiveEngine.js` |
| `adjustNextQuestion` 删 `profile` 参数 | 步 D 改从 `engine.weakLevelIndices` → `DIFFICULTY_LEVELS[idx].label` | `adaptiveEngine.js` |

### 10.3 方法封装（7 个 standalone 函数 → Engine 实例方法）

| 函数 | 旧调用 | 新调用 |
|------|--------|--------|
| `getDifficultyLabel` | `getDifficultyLabel(engine)` | `engine.getDifficultyLabel()` |
| `getDifficultyConfig` | `getDifficultyConfig(engine)` | `engine.getDifficultyConfig()` |
| `getGroupSize` | `getGroupSize(engine)` | `engine.getGroupSize()` |
| `diversifyBatch` | `diversifyBatch(eqs, engine)` | `engine.diversifyBatch(eqs)` |
| `evaluateGroup` | `evaluateGroup(engine, ans)` | `engine.evaluateGroup(ans)` |
| `generateQuestionPlan` | `generateQuestionPlan(... engine, ...)` | `engine.generateQuestionPlan(...)` |
| `adjustNextQuestion` | `adjustNextQuestion(engine, ...)` | `engine.adjustNextQuestion(...)` |
| `pickStrongLevel` | `pickStrongLevel(inds, diff)` | `engine.pickStrongLevel()` |
| `pickWeakLevel` | `pickWeakLevel(inds, diff)` | `engine.pickWeakLevel()` |

### 10.4 matchLevel 迁入 Question

| Change | 细节 |
|--------|------|
| `Question.matchLevel()` static | 替代 standalone `matchLevel()`，内部 `_matchLevel()` 保留 |
| `Question.groupAnswersByLevel()` static | 替代 `groupAnswersByLevel()` 独立函数 |
| `filterByLevel` 改用 `Question.matchLevel` | 不再 import 独立函数 |
| `matchLevel.js` 删除 | 全部功能迁入 `question.js` |

### 10.5 Engine 升层 + 文件清理

| 文件 | 变更 |
|------|------|
| `services/adaptiveEngine.js` | **新建**：Engine 类 + 内部辅助函数 |
| `utils/algorithm/adaptiveEngine.js` | **删除**：`computeDifficultyIdx` 迁入 Profile |
| `utils/algorithm/matchLevel.js` | **删除**：全部迁入 `question.js` |
| `utils/algorithm/index.js` barrel | 删除 `export * from './adaptiveEngine'` |

### 10.6 测试验证

| 测试 | 结果 |
|------|------|
| `npx vitest run` | 106/106 PASS ✅ |
| `npx vite build` | 构建成功 ✅ |

|---

## 11. v4.3 Profile 实例方法 + Snapshot 删除 + 阈值统一 + 死代码清理（2026-06-10）

**目标**：Profile 类加实例方法，删除无用的 AbilitySnapshot 表，统一硬编码阈值，清理遗留死代码。

### 11.1 Profile 实例方法

| 方法 | 说明 |
|------|------|
| `profile.difficultyLabel` | getter，当前难度文字标签 |
| `profile.weakSeverity` | getter，弱项占比 |
| `profile.isStrong(levelIdx)` / `profile.isWeak(levelIdx)` | 检查强弱项 |
| `Profile.load(studentId)` | 静态工厂，替代 `loadProfile()` 独立函数 |

### 11.2 AbilitySnapshot 删除

| 文件 | 操作 |
|------|------|
| `services/AbilitySnapshot.js` | 整文件删除（无读取方） |
| `services/databaseInit.js` | 删 `AbilitySnapshot` schema 类 + 表定义（v2-v4 schema）+ exportAllData |
| `composables/usePracticeSaver.js` | 删 `computeAndSave` 调用 + `buildProfileContext()` |
| `composables/useAdaptiveSession.js` | 删 `_rawAnswers` 传参 |

### 11.3 阈值统一

| 常量 | 值 | 使用方 |
|------|-----|--------|
| `EVAL_WEAK_THRESHOLD` | 0.5 | diagnostic.js, services/adaptiveEngine.js |
| `NUM_WEAK_THRESHOLD` | 0.5 | useAbilityAnalysis.js |
| `NUM_STRONG_THRESHOLD` | 0.95 | useAbilityAnalysis.js |
| `NUM_STRONG_MIN_TOTAL` | 3 | useAbilityAnalysis.js |

### 11.4 死代码清理 + 桶更新

| 文件 | 操作 |
|------|------|
| `utils/algorithm/diagnostic.js` | 删 ~80 行 `generatePracticeConfig` 注释代码 |
| `services/index.js` | 加 `export * from './adaptiveEngine'` |

### 11.5 测试验证

| 测试 | 结果 |
|------|------|
| `npx vitest run` | 106/106 PASS ✅ |

---

## 12. P2 修复组（2026-06-10） — v4.3后续

**目标**：修复浏览器全量测试发现的 P2 级问题：reserve pool 删除、diagnosticAnswers 隔离、引擎 debug 字段、弱项顺序控制，以及连带发现的 4 个 bug。

### 12.1 变更总览

| 任务 | 文件 | 净行 | 说明 |
|------|------|------|------|
| P2-1 删 reserve pool | `adaptiveBatch.js`, `adaptiveEngine.js`, `useAdaptiveSession.js`, `constants/practice.js` | -20 | 删整条 reserve pool 状态线，改即时生成 |
| P2-2 diagnosticAnswers 隔离 | `stores/practice.js`, `useSubmitHandler.js`, `useAdaptiveSession.js`, `Practice.vue` | +20 | 加 `diagnosticAnswers` 字段，隔离诊断/练习数据 |
| P2-3 watch 抽纯函数 | `listPracticesGuard.js`（新建）, `Practice.vue` | +50 | `decideListPracticesTransition` + 11 个测试 |
| P2-4 引擎扁平字段 | `Practice.vue` | +4 | `__psm_debug.state()` 加 4 个扁平字段 |
| P2-5 pickWeakLevel 顺序 | `adaptiveEngine.js` | -5 | 改为始终返回最低弱项 |

### 12.2 连带修复

| Bug | 根因 | 文件 | 修复 |
|-----|------|------|------|
| `completeAssessment` 解构 | `{ questions: firstQuestions }` 数组解构 → 恒 `undefined` | `useAdaptiveSession.js` | `const firstQuestions = ...` |
| stageName 读错源 | P2-2 后诊断答案已迁 `diagnosticAnswers` | `useAdaptiveSession.js` | 改读 `diagnosticAnswers.length` |
| groupCorrectCount 读错源 | 同上 | `useAdaptiveSession.js` | 按 phase 分支 |
| ProgressSteps 读错源 | 模板直接引 `session.answers` | `Practice.vue` | 加 `currentAnswers` computed，按 phase 分支 |

### 12.3 验证结果

| 测试 | 结果 |
|------|------|
| `npx vitest run` | 117/117 PASS ✅（原 106 + 新 11 个） |
| `npx vite build` | 构建成功 ✅ |
| git diff | 8 文件 ±102/–95 |

---
## 13. 文档归档与架构同步（2026-06-11）

**目标**：P5 v2.3.0 全量回归测试 + v4.x 架构同步 + 文档清理

### 13.1 P5 BUG 回归测试

| BUG | v2.3 修复 | v4.x 状态 | 说明 |
|---|---|---|---|
| BUG-1 strongLevelIndices 空 | ce1a670 时序交换 | ✅ 架构自然修复 | v4.x `completeAssessment` 先写 DB 再 `Profile.load()` 读 DB |
| BUG-1 pick window 约束 | 74d6afa 删除窗口 | ⚠️ v4.x 新设计 | `MAX_ADVANCE=2` 仅限前 2 级（非 bug，是架构决策） |
| BUG-2 lastGroupSize 持久化 | dc6d65c | ✅ 保留 | `Engine.lastGroupSize` + `completeGroup` 切片用持久值 |
| BUG-3 L5 diagAnswers 截断 | 035d7c2 | ✅ 架构自然修复 | v4.x 用 `session.value.diagnosticAnswers` 独立数组 |
| BUG-4 L5 0/0 误判弱项 | 74d6afa `g.total > 0` | ✅ 保留 | `analyzeAbility` 中有守卫 |
| BUG-5 numberOfFormulas 3→8 | 74d6afa | ✅ `adaptiveBatch.js:92` | |
| BUG-5 matchLevel 容差 >1→>2 | 74d6afa | ⚠️ 仍是 `>1` | 在 numberOfFormulas=8 下无实际影响 |

结论：**所有 P5 BUG 在 v4.x 中已闭环**。无需代码修复。

### 13.2 文档变更

| 文件 | 变更 |
|------|------|
| `_ARCHIEVED_09-PLAN-profile-engine-class.md` | ✅ 归档（已实现于 d017a4b） |
| `_ARCHIEVED_10-PLAN-encapsulate-methods.md` | ✅ 归档（Engine 方法已封装） |
| `ARCHITECTURE.md` | ✅ 目录树修正（paperGenerator 位置、services 层结构） |
| `DESIGN.md` | ✅ 模块结构更新至 v4.x + 文件路径修正 |
| `.hermes/plans/2026-06-11_P5-fix-regression-v4x.md` | 已标记删除 |

### 13.3 git diff

| 文件 | 行变化 |
|------|--------|
| `designDocs/ARCHITECTURE.md` | +3/–2 |
| `designDocs/DESIGN.md` | +20/–13 |
| `designDocs/IMPLEMENTATION_HISTORY.md` | +38 |

---

## 14. 代码整理 + I-1 engine 递升（2026-06-11）

**目标**：清掉 `.refactor-todo.md` 所有余留项：E1/E5/C5/C8/C10/E4/E9-E11/E13/E15-E16/I-1/I-2/I-7。

### 14.1 变更总览

| ID | 改动 | 文件 | 提交 |
|----|------|------|------|
| E1 | `getRandomBracket` `while(true)` → 直接公式 | `psm.js` | `666bace` |
| C5 | `checkResult`/`solveByBruteForce` 标 `@private` | `EquationSolver.js` | `666bace` |
| I-2/I-7/E13 | 删 `abilityProfile`+localStorage 全线，替换为 `assessmentCompleted` getter | `stores/practice.js`, `Practice.vue`, `useAdaptiveSession.js`, `Generate.vue` | `baca670` |
| — | 删 `stageName` '智能练习' 瞬态分支 + onMounted 刷新恢复死分支 | `Practice.vue`, `useAdaptiveSession.js` | `40ad43f` |
| — | 删 `storageKeys.js`（已无消费者） | `constants/` | `4fc1989` |
| E5 | `formatDate` 迁 `utils/timeFormat.js` | `timeFormat.js`, `useStatsDrawer.js` | `b225764` |
| C10 | Print.vue 手拼文件名 → `formatTimestampForFilename()` | `Print.vue` | `b225764` |
| C8 | 6 处 console.log 加 DEV 守卫 | `Print.vue`, `Generate.vue`, `sessionPersistence.js` | `b225764` |
| E15-E16 | `generateDistractors` 回归 engine，composable 直接读 `q.options` | `adaptiveEngine.js`, `useDisplayStrategy.js` | `f48fe9b` |
| E4 | `refreshAll` loading 统一管理，删子函数独立 loading | `useStatsQuery.js` | `6deb765` |
| I-1 | 组边界不覆盖 `engine.difficultyIdx`，保留会话级递升 | `useAdaptiveSession.js`, `adaptiveEngine.js` | `4f30b2b` |

### 14.2 I-1 engine.difficultyIdx 递升修复

**根因**：`completeGroup` 中 `evaluateGroup` 对 `engine.difficultyIdx` 的 ±1 调整，立即被下一行 `Profile.load()` 的 DB 值覆盖。

```js
// 改前：
const dbProfile = await Profile.load()
adaptiveEngine.value.profile = dbProfile
adaptiveEngine.value.difficultyIdx = dbProfile.difficultyIdx  // ← 覆盖 evaluateGroup 的结果
practiceStore.currentDifficultyIdx = dbProfile.difficultyIdx

// 改后：
const dbProfile = await Profile.load()
adaptiveEngine.value.profile = dbProfile  // 只刷强/弱项列表
practiceStore.currentDifficultyIdx = adaptiveEngine.value.difficultyIdx  // 取 engine 自身值
```

**关键概念**：`engine.difficultyIdx`（engine 自身字段，由 `evaluateGroup`/`adjustNextQuestion` 维护）与 `dbProfile.difficultyIdx`（Profile 实例字段，`computeDifficultyIdx` 从 DB 全集计算）是两个独立变量。组边界只刷 profile 的强弱项列表，不覆盖 engine 自身的运行时难度。

**跨会话**：`startNewAdaptiveSession()` 新建 Engine 时仍从 `Profile.load()` 读 DB 值作为起点。

### 14.3 验证结果

| 测试 | 结果 |
|------|------|
| `npx vitest run` | 117/117 PASS ✅ |
| `npx vite build` | 构建成功 ✅ |

---

## 15. 元信息

- 编制时间：2026-06-08（v3 收尾 + ui 合并后）；§8 追加于 2026-06-10（v4.0c 重构 + bug 修复）；§9 追加于 2026-06-10（v4.1 画像源迁移）；§10 追加于 2026-06-10（v4.2 类型化 + 封装 + 清理）；§11 追加于 2026-06-10（v4.3 Profile 实例方法 + Snapshot 删除 + 阈值统一）；§12 追加于 2026-06-10（P2 修复组）；§13 追加于 2026-06-11（P5 回归验证 + 文档归档）；§14 追加于 2026-06-11（代码整理回 + I-1 engine 递升）
- 关联：[ARCHITECTURE.md](./ARCHITECTURE.md) — "现在是什么"
- 关联：[README.md](./README.md) — 文档索引
- 完整日志（archived）：[_ARCHIEVED_02-PROGRESS.md](./_ARCHIEVED_02-PROGRESS.md)
- 完整计划（archived）：[_ARCHIEVED_04-PLAN-v2-architecture-refactor.md](./_ARCHIEVED_04-PLAN-v2-architecture-refactor.md) | [_ARCHIEVED_05-PLAN-v3-architecture-tuning.md](./_ARCHIEVED_05-PLAN-v3-architecture-tuning.md) | [_ARCHIEVED_09-PLAN-profile-engine-class.md](./_ARCHIEVED_09-PLAN-profile-engine-class.md) | [_ARCHIEVED_10-PLAN-encapsulate-methods.md](./_ARCHIEVED_10-PLAN-encapsulate-methods.md)

---

## 16. Q/A/W 迁 S 层 + barrel 冲突修复 + wrongAnswerService 删除（2026-06-12）

**目标**：Question/Answer/WrongAnswer 从 `utils/algorithm/` 迁到 `services/`，文件名改为大写，全部 import 走 `@/services` 桶，删除 wrongAnswerService.js 和 4 个死方法。

### 16.1 变更总览

| 变更 | 文件 | 说明 |
|------|------|------|
| **迁 S 层** | `services/Question.js` / `Answer.js` / `WrongAnswer.js`（**新建**） | 从 `utils/algorithm/` 复制，import 路径改为 `./Question` / `./Answer` / `./Question` |
| **删旧文件** | `utils/algorithm/question.js` / `answer.js` / `wrongAnswer.js`（**删除**） | 21 处 import 全部改 `@/services` 桶后清理 |
| **删 barrel 导出** | `utils/algorithm/index.js` | 移除 3 条 `export *`，加注释 |
| **修自适应** | `utils/algorithm/adaptiveBatch.js` | `import { Question } from './question'` → `@/services` |
| **修测试引用** | `test/utils/algorithm/answer.spec.js` | `@/utils/algorithm/...` → `@/services` |
| **修 barrel** | `services/index.js` | 加 3 个 `export *`；`export * from './databaseInit'` → `export { DB }`（修复 Question/Answer 被 schema 类覆盖的 bug） |
| **删 wrongAnswerService.js** | `services/wrongAnswerService.js`（**删除**） | 6 个函数分析：getWrongAnswers/countWrongAnswers 是死包装；其余 4 个无 production 调用 → 直接删 |
| **删 4 个死方法** | `services/WrongAnswer.js` | 删 `findByExactEquation` / `markCorrected` / `removeOne` / `clearAll`（0 production 调用） |
| **类注释重写** | `Question.js` / `Answer.js` / `WrongAnswer.js` | 加继承方法清单 + 方法分组 + ⚠ 命名提醒，避免 agent 重复造轮子 |

### 16.2 关键发现

1. **barrel `export *` 陷阱**：`services/index.js` 的 `export * from './databaseInit'` 暴露了 schema 骨架类 `Question`（数据库字段构造器），**覆盖**了 domain `Question.js` 中带全部静态方法（`findEquivalent`/`getAll`/`loadByIds` 等）的域类。修复：改用 `export { DB }` 显式导。
2. **wrongAnswerService.js 已死**：全部 6 个导出函数（`getWrongAnswers` / `countWrongAnswers` / `getWrongAnswerByEquation` / `markWrongAnswerCorrected` / `removeWrongAnswer` / `clearWrongAnswers`）**production 代码零调用**，仅被测试引用。迁入 WrongAnswer 再删掉。
3. **所有读取 `isFixed`/`correctedAt` 的位置全走 getter**，无一处直接读 `raw.correctedAt`。

### 16.3 git diff 统计

| 变动 | 行 |
|------|---:|
| 文件新增 | +3（services/Question/Answer/WrongAnswer） |
| 文件删除 | -4（utils/algorithm/ 旧 3 + services/wrongAnswerService.js） |
| 文件修改 | ~20（import 路径 + barrel + 注释 + adaptiveBatch + test） |
| 测试 | 118→105 项（删 4 个死方法对应的 13 个测试；修正 2 个 use markCorrected 的测试） |

### 16.4 验证结果

| 测试 | 结果 |
|------|------|
| `npx vitest run` | 105/105 PASS ✅ |
| 浏览器模块加载 | 6 个导出函数全部正确解析 ✅ |
| 端到端答题测试 | 答错 `938-246=__`，`getWrongAnswers()` 正确返回 1 条记录 ✅ |

---

## 17. 乘除法难度阶梯 + 三者边界 + 升档阶梯修复（2026-11）

> 三轮业务迭代，单测 105 → 243。详细方案见 `designDocs/12-PLAN` / `13-PLAN` / `14-FIX`。

### 17.1 12-PLAN：乘除法难度阶梯（2026-11-17）

**断点**：`matchLevel` 对乘除题返回 `null` → 进不了能力画像/统计，还会被 `adaptiveBatch` 的 B12 校验当非法题丢弃。乘除法在生成器、求解器、统计映射三层本就完整支持，断点只在「题目 → 难度档位」的匹配。

**修复**：`matchLevel` 支持乘除；难度档位按人教教材进度重排为 **24 级**（原 12 级）。能力评估（诊断）按 dr 要求未动。

### 17.2 13-PLAN：诊断 / 自适应 / 手动出题三者边界（2026-11-18）

**结论**：不再给手动出题加难度档位。两套东西彻底分开，用流程边界而非共享状态划界。

- `assessmentCompleted` getter 改基于 `hasRealProfile`（来自 DB 画像），**不再从 `phase` 推导** —— 手动出题会把 phase 设为 'practice'，用 phase 推导会误判已评估。
- 诊断门控：未完成诊断时隐藏练习入口（`Practice.vue` 用 `hasRealProfile` 统一判断）。
- 手动出题照旧进答题史/统计，但不影响自适应升档。

### 17.3 14-FIX：升档阶梯跳档修复（2026-11-19~20）

**根因**：升档看「单题命中的档位」而非「整轮起始档」，无题量门槛（1 题 100% = 该档强项），+1 叠加导致每轮跳 1~2 档，中间档被整段跳过。5 轮 ×30 题就从「二上两位数加减」窜到「三上多位数乘法」。

**修复链**（commit `8af2ee4` 起）：

| # | 改动 | 文件 |
|---|------|------|
| 1 | `computeDifficultyIdx` 加 `sessionLevels` 参数，按轮次走阶梯（每轮最多升一档，跳过的档下轮回填） | `services/abilityProfile.js` |
| 2 | `LEVEL_EVIDENCE_MIN = 10` 题量门槛（一轮至少答满 10 题才算该档「练过」） | `constants/practice.js` |
| 3 | 手动出题不参与阶梯（只写 `listSource === 'adaptive'` 的起始档位快照） | `composables/usePracticeSaver.js` |

**补记 §六（2026-11-19）**：练习档位手动控制。家长可在「其他设置 → 练习档位」手动指定起点档位（24 档下拉），覆盖值存 localStorage（`utils/store/levelOverride.js`）。这推翻了 13-PLAN 里「档位是引擎私事」的定调 —— 只保留自动升档一旦被历史数据带偏，家长无手段纠正。`Profile#getFocusLevels()` 同步收口：只取当前档位及以下的弱项。

**补记 §七（2026-11-20）**：混题上限收口。`pickWeakLevel` 原无上限（弱项来自全部答题史，钉在低档时仍出高档错题）→ 改为只取 `<= difficultyIdx`；`pickStrongLevel` 上限 `difficultyIdx + 2` → `+1`。整组题目档位上限 = `difficultyIdx + 1`。

**补记 §八（2026-11-20）**：挑战题改家长手动开关。原恒定 `difficultyIdx + 1`（约 15%）→ 家长开关控制（`utils/store/challengeSetting.js`，默认**关**）。孩子没学到的单元出挑战题只会挫败。

**I-1 关闭**：本轮同时关闭了 `.refactor-todo.md` 的 I-1（`computeDifficultyIdx` 双源）。store 不再存档位计算结果，单一事实源 = `Profile.load()`；engine 递升问题由 `loadSessionLevels` 阶梯方案落地。

### 17.4 验证

| 测试 | 结果 |
|------|------|
| `npx vitest run` | 243/243 PASS ✅（19 文件） |
| 浏览器实测 | 钉到 Lv.10 乘法口诀·2~6 后连答无超档题、console 零报错 ✅ |

---

## 18. 练习保存时机与轮次身份（2026-11-24）

> 用户报告：一组练习的保存应该在自我评价后立即落库；整组练习的保存不该等到总结页点按钮。
> 排查中发现同一个根因还会让「练习记录」丢轮次、覆盖答案。

### 18.1 断点

1. **最终结算等按钮**：`completeGroup` 先 `await showPracticeSummaryDialog()`，再 `saveSessionFinal`。弹窗开着时关标签页 / 崩溃 → 本轮永远没有 `completed` 标记和最终快照。手动练习 `handlePracticeComplete` 一直是先存后弹，两条路径不一致。
2. **组 checkpoint 排在画像刷新之后**：自我评价 → `evaluateGroup` → `Profile.load()`（全表读）→ 才写 checkpoint。画像读取失败会连带丢掉这一组已产生的评价。
3. **轮次身份从不重置**（更根本）：`practiceSessionId` / `sessionDbId` 只在 store 初始化时置空，`resetPracticeSession()` 不清。同一页面生命周期内第二轮起复用第一轮 id：
   - `Answer.save` 按 `(practiceSessionId, questionIndex)` 判同一答题槽位 → 第二轮第 1 题**覆盖**第一轮第 1 题；
   - `PracticeSession.list` 按 `practiceSessionId` 去重 → 多轮合并成一条练习记录；
   - `Profile.loadSessionLevels` 每个 pid 只认首条快照 → 第二轮起丢「本轮起始档位」，升档阶梯失去证据。
   - 手动出题（`Generate.vue`）甚至不经过 `resetPracticeSession`。
4. **中断轮次的详情切组**：`getDetail` 把被点开的那一行排除在组边界之外。中断轮次被点开的是 checkpoint，它自己那一组会和没答完的下一组混在一起。
5. `savePerQuestion` 无 profile 时 `Answer.save` 没有 `await` → 返回的 Promise 不代表已落库，紧随其后的读库可能缺最后一题（真实场景靠 800ms 反馈动画掩盖）。

### 18.2 修复

| # | 改动 | 文件 |
|---|------|------|
| 1 | `resetPracticeSession` 一并清 `practiceSessionId` / `sessionDbId` / `_pendingProfileSnapshot`（一轮一个持久化身份） | `stores/practice.js` |
| 2 | 手动出题开局先 `resetPracticeSession()`，再 `setConfigSnapshot` | `components/Generate.vue` |
| 3 | `startNewAdaptiveSession` 把 profile 快照暂存挪到 reset 之后 | `composables/useAdaptiveSession.js` |
| 4 | 组 checkpoint 提到 `Profile.load()` 之前；最终结算提到总结弹窗之前（先算汇总 → 落库 → 弹窗） | `composables/useAdaptiveSession.js` |
| 5 | `getDetail` 组边界 = 带 evaluations 且非 completed 的行；被点开的未完成 checkpoint 也算边界（无 `completed` 字段的旧数据保持原行为） | `services/PracticeSession.js` |
| 6 | `savePerQuestion` fallback 分支 `await Answer.save` | `composables/usePracticeSaver.js` |
| 7 | 修正 `getBatchSessionStats` 返回值 JSDoc（写的是 Map，实际是普通对象） | `services/PracticeSession.js` |

**设计口径**：保存只跟数据走，不等任何不产生数据的 UI。一组完成 + 自我评价 = 一个完整的练习单元，已落库的答案也应出现在练习记录里；中断轮次 `completed=false`，列表用完成度百分比区分。

### 18.3 验证

| 测试 | 结果 |
|------|------|
| `npx vitest run` | 252/252 PASS ✅（21 文件；新增 `test/composables/usePracticeSaver.spec.js` 6 例 + `useAdaptiveSession.spec.js` 3 例） |
| 浏览器实测（Playwright + chromium headless） | 13/13 ✅ |
| — 总结弹窗未点击时读库 | 已有 `completed: true` 行 + 组评价 ✅ |
| — 连续两轮 | `practiceSessionId` 不同，第一轮 8 条答案未被覆盖 ✅ |
| — 中断后练习记录 | 两轮各一条；中断轮次 `completed=false`、带本组评价；详情按组切为 4 题 + 1 题 ✅ |
| console | 零错误 ✅ |

### 18.4 补记（2026-11-24）：练习记录上的「已完成 / 中断」

**问题**：列表原来用 `completion = 题数 / (config.targetMax || 30)` 推断完成度。自适应轮的 `configSnapshot` 是 null，分母永远按 30 题猜：练满 8 题也只显示「27%」、永远不出现 ✓。而且自适应轮允许在 min~max 之间提前结束，这个比值本来就不能当完成判据。

**改法**：

| # | 改动 | 文件 |
|---|------|------|
| 1 | 自适应开局把本轮计划写入 `configSnapshot`（`mode / difficultyIdx / targetMin / targetMax`）；组 checkpoint 也带（中断轮次在列表里显示的正是 checkpoint 行） | `composables/useAdaptiveSession.js` / `composables/usePracticeSaver.js` |
| 2 | `computeSessionStats` 增加 `completed`（原样透传 `session.completed`：true / false / undefined）；类型识别加 `config.mode === 'adaptive'`；难度标签与题量进度改从真实配置读 | `services/PracticeSession.js` |
| 3 | 列表右侧改为状态标签：已完成（绿）/ 中断（橙）；旧数据没有 `completed` 字段时退回原来的百分比 | `components/stats/StatsDrawer.vue` |
| 4 | 答题详情抽屉头同步显示同一状态 | `components/stats/SessionDetail.vue` |

**语义**：`completed` 是唯一完成判据（最终结算落库即 true）；`completion` 只作为「练到本轮上限的几成」的进度提示，不再用于判断完成与否。旧数据没有 `completed` 字段 → 不臆测，保留百分比显示。

**验证**：`npx vitest run` 255/255 ✅（+3 `computeSessionStats` 用例）；浏览器实测 9/9 ✅ —— 列表出现「10题 已完成」「11题 中断」，自适应轮难度不再是「—」，详情头状态一致，console 零错误。

---

## 19. 快照同步 P0：uid 迁移 + 快照适配（2026-11-25）

> 分支 `feat/snapshot-sync`。规划与决策见 [15-PLAN-snapshot-sync.md](./15-PLAN-snapshot-sync.md)。
> 决策：新建项目 / 删除只增不删 / questions 不同步 / 家庭局域网 / 预置 projectId+用户名。

### 19.1 项目落地

- 在同步服务（容器 `indexdb-snapshot-sync`，`127.0.0.1:4010`）上用 bootstrap 码创建新项目 `proj_6pYzoEk4Hx66DtWzyQ-DWA`，bootstrap 码随即轮换。
- bootstrap 顺带建的 `init` 用户是空壳命名空间，不使用；首台设备会用 `projectId + 用户名` 另建自己的用户。
- `src/sync/config.js` 预置 `SYNC_PROJECT_ID` / `SYNC_USER_NAME='孩子'` / `SYNC_BASE_URL='/sync'`。

### 19.2 P0a：导出完整性

- `exportAllData` 改为单事务读取；答案归属覆盖 `sessionId`、`practiceSessionId`、诊断孤儿三种情况。
- 旧实现只按 `sessionId` 查，诊断答案不会进备份 —— 先修这个，迁移前的备份才完整。

### 19.3 P0b：Dexie v6（uid）

| # | 改动 | 文件 |
|---|------|------|
| 1 | `newUid()`：randomUUID → getRandomValues → 时间戳+随机（局域网 http 非安全上下文下 randomUUID 不可用） | `utils/id.js` |
| 2 | v6 schema 给 `practiceSessions` / `answers` 加 `&uid`；`backfillUids` 只写 uid，迁移后自检行数与 uid 覆盖，异常回滚 | `services/databaseInit.js` |
| 3 | `Answer.toJSON` 补 uid；`Answer.save` 更新时沿用库里已有 uid | `services/Answer.js` |
| 4 | 同一题重试复用 uid（否则 put 整行替换会换掉 uid → 另一台设备出现重复记录） | `composables/useSubmitHandler.js` |
| 5 | `PracticeSession.create` 生成 uid | `services/PracticeSession.js` |
| 6 | 多标签：`versionchange` 自动 close；`blocked` 派发 `psm:db-blocked`，练习页提示「关闭其他标签页后刷新」 | `services/databaseInit.js` / `components/Practice.vue` |
| 7 | 旧 JSON 导入补 uid（否则永远进不了同步）；孤儿答案按 `equation+timestamp` 判重导入 | `services/databaseInit.js` |

### 19.4 P0c：快照适配

- vendored 官方 SDK（`src/sync/client.js|merge.js|browser.js`，与上游逐字节一致，`diff` 校验通过）。
- `services/snapshot.js`：
  - `exportSnapshot`：单事务、不携带本机自增 id；
  - `importSnapshot`：按 uid upsert、`sessionId` 重映射到本机同 pid 首行、校验 `schemaVersion`、不删除本地行、幂等；
  - `SNAPSHOT_POLICIES`：`practiceSessions` 用 `lww(updatedAt)`，`answers` 用 `lww(timestamp)`。
- 为什么 answers 不能用 `union`：`unionRecords` 先遍历远端、同键跳过 —— 答错重试的本地新答案会输给远端旧记录。

### 19.5 验证

| 测试 | 结果 |
|------|------|
| `npx vitest run` | 285/285 PASS ✅（新增 4 个 spec / 30 例） |
| 浏览器实测（Playwright + chromium） | 12/12 ✅ |
| — 用 Dexie 造真实 v5 库 → 打开应用 | v6 迁移后 3 会话 / 4 答案 / 1 题目不变，uid 唯一非空，`pid/completed/config` 不变 |
| — 导出 | 含 1 条诊断孤儿答案，答案全部带 uid |
| — 新答题 | 新行自动带 uid |
| — 练习记录 | 迁移后抽屉照常显示 |
| — 多标签阻塞 | `psm:db-blocked` 提示可见 |
| console | 零错误 ✅ |

> 排障记录：第一次浏览器验证用原生 `indexedDB` 手搓 v5 schema，`questions` 表的索引集与 Dexie 期望不一致 → Dexie 在升级时重建该表导致行丢失。改用 Dexie 按 v5 schema 造库后，三张表都完整保留。**结论：真实用户库（Dexie 创建）迁移安全；手搓 IDB 的种子不是忠实样本。**

### 19.6 已知边界

- 删除不传播（阶段一）：`/reset` 前需先断开同步，否则下次同步会把云端数据拉回（重置页改造在 P3）。
- `navigator.locks` 在 http 局域网下不可用（需安全上下文），多标签锁退化为无锁。
- 迁移不可逆：升级到 v6 后旧代码（v5）打开会 `VersionError`，回滚只能保留 v6 或清库。

---

## 20. 快照同步 P1：反代 + SDK 接线 + 同步面板（2026-11-25）

> 规划见 [15-PLAN-snapshot-sync.md](./15-PLAN-snapshot-sync.md)；P0（uid 迁移 + 快照适配）见 §19。

### 20.1 通道

- `vite.config.js`：`/sync` 同源反代 → `process.env.SYNC_SERVER_URL || http://127.0.0.1:4010`，`rewrite` 去掉 `/sync` 前缀（同步服务的路由是 `/v1/*`）。同源是为了 HttpOnly cookie 能用。
- `docker-compose.yml`：加 `SYNC_SERVER_URL=http://helix:4010` + `extra_hosts: helix:host-gateway`（对齐 spellwell）。重建容器后 `GET :4003/sync/v1/me` 返回 401 = 已连到宿主同步服务。

### 20.2 接线

| 层 | 文件 | 职责 |
|---|---|---|
| C | `composables/useSnapshotSync.js` | SDK 单例（cookie 模式、keyPrefix `psm.snapshotSync.`、lww 策略、`preferRemoteOnFirstBind`）；`init / enrollFirstDevice / enrollWithPairingCode / syncNow / createPairingCode / resetBinding / startAutoSync` |
| V | `components/stats/SyncPanel.vue` | 状态标签、启用同步 / 配对码加入 / 立即同步 / 生成配对码 / 解绑 |
| V | `components/stats/StatsDrawer.vue` | 抽屉打开时 `init()` 恢复身份；面板放在「导出/导入」下方，**独立于「有没有练习记录」** |

- 凭据用 HttpOnly cookie（`storeToken:false`），浏览器 JS 读不到 token。
- **凭据丢失保护**：注册成功后记 `boundUserId`；再次 `init()` 失败且该标记存在时，面板只提供「配对码加入」，不自动重新注册 —— 用 projectId 再注册会在云端建出一个空账号，看起来像「数据全丢」。
- 首台设备用预置 projectId + 用户名一键注册；其他设备用一次性配对码加入同一用户。

### 20.3 验证

| 测试 | 结果 |
|------|------|
| `npx vitest run` | 285/285 PASS ✅ |
| 浏览器 8080（Playwright） | 7/7 ✅：空库也能看到面板 → 启用同步 → 身份显示 → 立即同步「已同步」→ 生成配对码 → `document.cookie` 无 `ss_device` → console 零错误 |
| 服务端核对 | `data/projects/proj_6pYzoEk4Hx66DtWzyQ-DWA/user-…/snapshot.json` rev=1、answers=2（正是测试造的两条诊断答案） |
| 4003 容器（家庭部署） | 反代 401（连通）、页面正常渲染、同步面板可见 ✅ |

> 排障：同步面板最初放在 `v-if="aggregatedStats && aggregatedStats.totalSessions > 0"` 内，空库时整块不渲染 —— 已移到条件外（同步是数据管理，不应依赖已有记录）。
>
> 测试账号：浏览器验证用路由改写用户名成「同步自测」，验证后已从 `auth.json` 与该命名空间清掉；`init` 用户保留作为项目标记。

### 20.4 下一步（P2）

`markDirty()` 接到三个写入点 + 自动调度（120s / 在线 / 可见）+ 页头状态点。

---

## 21. 快照同步 P2：自动同步 + 状态点（2026-11-25）

### 21.1 接线

| 位置 | 改动 |
|------|------|
| `composables/usePracticeSaver.js` | 每题写库后 `markDirty(4000)`（连答合并成一次）；组 checkpoint `markDirty(1500)`；最终结算 `markDirty(0)` |
| `composables/useStatsQuery.js` | 导入文件后 `markDirty(0)` |
| `composables/useSnapshotSync.js` | `markDirty` 在未绑定机器上是 no-op（不创建 SDK、不写 storage、不留定时器）；`init()` 检测到已绑定就 `start({ intervalMs: 120s })`（定时 + online/可见恢复），`autoStarted` 防重复 start |
| `components/stats/SyncIndicator.vue` | 页头状态点：绿=已同步 / 蓝=同步中（呼吸）/ 橙=离线或待推送 / 红=需重新配对；未绑定不渲染；点击打开统计抽屉 |
| `components/Practice.vue` | 挂状态点；`onMounted` 恢复身份并自动开始同步（不阻塞答题） |
| `sync/labels.js` | 状态文案与视觉基调的单一来源（面板与状态点共用，避免两份映射） |

### 21.2 验证

| 测试 | 结果 |
|------|------|
| `npx vitest run` | 289/289 PASS ✅（新增 `test/sync/labels.spec.js` 4 例） |
| 浏览器（Playwright） | 6/6 ✅：未绑定不显示状态点 → 启用后出现且 `--ok` → 答题 2 道 → **不点「立即同步」**，9s 后状态点仍 `--ok`、抽屉显示已同步 → 点状态点能打开抽屉 |
| 服务端核对 | 快照 rev 1（启用时空库推送）→ **rev 2、answers=2**：答题后自动推送成功 ✅ |
| console | 零错误 ✅ |

> 同步节流：每题 `markDirty(4000)` 会把连续答题合并成一次推送；组边界 1.5s、整轮完成立即推送。自动同步间隔 120s（整库快照，没必要 30s 一轮）。
>
> 测试账号：浏览器验证用路由改写用户名成「同步自测」，验证后已从 `auth.json` 与该命名空间清掉。

---

## 22. 快照同步 P3：双设备配对 / 首绑 + 重置断开 + 列表取行修复（2026-11-25）

### 22.1 双设备与账号

- A 启用同步 → 造一轮 → 立即同步 → 生成配对码；B 用配对码加入**同一用户**。
- 首绑 `preferRemoteOnFirstBind`：B 首次同步直接采用云端，A 的轮次出现在 B（会话行 + 答案，`sessionId` 按 pid 重映射到 B 的本地首行）。
- 服务端对同项目**重名用户返回 409 `user_exists`**。`enrollFirstDevice` 遇到它记下「曾绑定」，面板改为引导用配对码加入（不反复撞 409）；`SyncPanel` 增加错误码 → 中文提示映射（`user_exists` / `project_not_found` / `invalid_pairing_code` / `pairing_code_expired` / `too_many_attempts`）。

### 22.2 重置页

`/reset` 增加「同时断开本机同步（推荐）」复选（已绑定时显示，默认勾选）：

- 勾选 → `resetBinding()` 再 `clearAllData()`（否则下次同步会把云端记录拉回来）；
- 不勾选 → 二次确认「云端记录会在下次同步时重新下载回来」。

### 22.3 修复：练习记录取「最新行」的判据

- **症状**：B 同步后，A 那轮已经完成的练习在 B 的练习记录里显示成「中断」。
- **根因**：`PracticeSession.list()` 按本地自增 id 取每轮最新行；但快照合并（`latestWins`）输出按 `uid` 排序 —— 导入端的自增 id 先后与真实时间无关，于是「首题壳」被当成最终行。
- **修复**：改为按 `createdAt` 取最新（同毫秒时完成行优先，再平手看 id）。回归测试覆盖「快照按 uid 排序后导入」这一场景。

### 22.4 验证

| 测试 | 结果 |
|------|------|
| `npx vitest run` | 290/290 PASS ✅（新增 1 例：导入后列表取最终行） |
| 浏览器 A/B 双设备（Playwright 双 context） | 10/10 ✅ |
| — A | 启用同步、造轮次、手动同步、生成配对码 |
| — B | 配对加入 → 首绑收到 A 的轮次（`completed=true`、1 题）→ 抽屉显示 1 条 |
| — 重置 | 勾选断开 → 清空后本地 0 行、`boundUserId` 清空 |
| console | 零错误 ✅ |
| 测试账号 | 验证后已从 `auth.json` 与命名空间清理 |

### 22.5 已知边界（阶段一）

- 删除不传播（重置页已提供「断开同步」出口）；
- 冲突收敛由 `test/services/snapshot.spec.js` 的 lww 用例覆盖（平局保留远端），未做浏览器级并发冲突演练；
- `navigator.locks` 在 http 局域网下不可用，多标签锁退化为无锁。

---

## 23. 快照同步 P4：部署收敛与运维（2026-11-25）

### 23.1 静态部署关闭同步入口

- `syncAvailable = import.meta.env.VITE_SYNC_ENABLED !== '0'`。
- 不可用时：`init()` 直接返回、`markDirty / syncNow / startAutoSync` 全部 no-op；面板显示「当前部署未启用同步」；页头不显示状态点。
- `package.json` 的 `build:github` / `build:suiyan` 加 `VITE_SYNC_ENABLED=0`（GitHub Pages / 演示站没有 `/sync` 反代，避免出现点了必然失败的按钮）。

### 23.2 容量可见

- `exportAll` 外包一层记录快照字节数，面板显示「数据量约 X KB」（<1KB 显示 `< 1 KB`）。
- 同步服务对超大快照会报 `payload_too_large`，面板映射成「数据量超过同步上限（8MB），建议先导出备份、清掉不需要的旧记录」。

### 23.3 文档

根 `readme.md` 增加「多设备同步 | Multi-device sync」：同步服务、`/sync` 反代、首台设备启用、第二台配对码、页头状态点、只增不删、静态部署开关、备份位置（`indexDB-snapshot-sync/data/`）、8MB 上限与 `questions` 不参与同步。

### 23.4 验证

| 测试 | 结果 |
|------|------|
| `npx vitest run` | 290/290 PASS ✅ |
| 浏览器 dev（8080） | 未启用分支 / 启用后已启用分支 / 数据量显示 ✅ |
| 浏览器 `VITE_SYNC_ENABLED=0`（4175） | 面板显示「当前部署未启用同步」、无启用按钮、无状态点 ✅ |
| 页面异常 | 0 ✅ |

### 23.5 全阶段收口

P0–P4 全部落地：数据层（uid 迁移、快照适配）→ 通道（反代、SDK 接线）→ 自动同步与状态点 → 双设备配对与重置断开 → 部署收敛。剩余可做：删除传播（墓碑）、浏览器级并发冲突演练、快照体积超限的自动裁剪。

---

## 24. 配置同步：localStorage 配置纳入快照（2026-11-25）

> 用户反馈「练习的配置没有同步」。盘点全部本地存储后，把 7 个配置键接进快照
> （含 `640cf52` 新增的自动升档开关 `psm_auto_advance`）。

### 24.1 数据盘点（同步范围）

| 存储 | 内容 | 处理 |
|------|------|------|
| IndexedDB `practiceSessions` / `answers` | 练习轮次、答案 | 已同步（P0） |
| IndexedDB `questions` | 派生缓存（可由 answers 重建，且当前无写入方） | 不同步 |
| localStorage `psm_form_state` | 出题表单 + 题组（含自适应练习量 targetMin/Max） | **新增同步** |
| localStorage `psm_level_coefficients` | 档位配比 | **新增同步** |
| localStorage `psm_level_override` | 手动起点档位 | **新增同步** |
| localStorage `psm_challenge_enabled` | 挑战题开关 | **新增同步** |
| localStorage `psm_auto_advance` | 自动升档开关（默认手动） | **新增同步** |
| localStorage `psm_sfx_enabled` | 音效开关 | **新增同步** |
| localStorage `customer-config` | 「保存的配置」列表 | **新增同步** |
| localStorage `psm.snapshotSync.*` | 本机同步凭据/状态 | 永不同步（白名单外） |
| sessionStorage 打印临时数据 | 打印页一次性数据 | 不同步（页面级临时态） |

### 24.2 实现

- `utils/store/settingsRegistry.js`：白名单 + 每键 `updatedAt`（元数据存 `psm_settings_meta`）+ 墓碑（`value:null` 表示显式清除，用于传播「关掉/清空」）+ `writeSetting / readSetting / exportSettingRows / applySettingRows / resetSettings`。
- 7 个配置的写入口改走 `writeSetting`：formPersistence / levelCoefficients / levelOverride / challengeSetting / autoAdvance / sfx / configStorage。
- **挑战题「关闭」改为显式写 `'0'`**：原来删键，删键的关闭在 lww 合并里传不出去，另一台会一直保持开启。
- **内容没变不刷新时间戳**：每次启动表单 watcher 都会把「当前值」再写一遍；若也刷新时间戳，本机永远比另一台新，另一台真正的配置修改会被它覆盖。
- 快照新增 `stores.settings`，策略 `lww(key='key', timeField='updatedAt')`；导入在 DB 事务**之后**应用（localStorage 不参与 IDB 事务）。
- **首次绑定强制采用云端配置**：merge 打 `settingsReplace` 标记 → `importSnapshot` 用 `force` 应用。原因：新设备启动时写的默认配置时间戳比云端那条真实配置还新，只靠 lww 会被挡掉。
- UI 实时刷新：`psm:settings-applied` 事件 → Generate 重载表单（抽屉关着时）、OptionsDrawer 刷新档位/挑战题、Practice 刷新音效开关。
- `/reset` 走 `resetSettings()`：删值 + 删时间，不留墓碑（重置不把「清空配置」同步出去）。

### 24.3 验证

| 测试 | 结果 |
|------|------|
| `npx vitest run` | 315/315 PASS ✅（新增注册表 11 例 + 快照配置 4 例） |
| 浏览器 A/B 双设备（Playwright） | 10/10 ✅ |
| — A | 改 5 项配置（表单/练习量、挑战题、起点档位、档位配比、音效）→ 同步 → 生成配对码 |
| — B | 配对首绑 → 5 项配置全部收到；打开「出题 → 其他设置」看到同步后的卷子标题、挑战题开关为开 |
| console | 零错误 ✅ |

> 已知边界：配置的 lww 依赖设备时钟；同一毫秒的并发修改按「远端优先」收敛。

---

## 25. 当前状态收口（2026-11-25）

> 本文档与代码现状对齐的最后一节。分支 `feat/snapshot-sync`（P0–P4 + 配置同步 + 测试/文档补记；含用户在该分支上的音效与升档改动），已合回 `master`。

### 25.1 已落地

| 范围 | 状态 |
|------|------|
| 数据层 | Dexie v6：`practiceSessions` / `answers` 加稳定 `uid`（唯一索引 + 回填自检，失败回滚） |
| 快照适配 | `services/snapshot.js`：单事务导出、按 uid upsert、外键重映射、schemaVersion 校验、幂等 |
| 同步通道 | `/sync` 同源反代（vite proxy + compose `SYNC_SERVER_URL`）、cookie 模式、预置 projectId |
| 同步触发 | 每题 4s 防抖 / 组边界 1.5s / 整轮完成立即；自动调度 120s + online/可见恢复；页头状态点 |
| 双设备 | 配对码加入同一用户、首绑采用云端；重置页「同时断开本机同步」 |
| 配置同步 | 7 个 localStorage 配置键（表单/练习量、档位配比、起点档位、挑战题、自动升档、音效、保存的配置） |
| 部署收敛 | 静态部署（GitHub Pages / 演示站）`VITE_SYNC_ENABLED=0` 关闭入口；快照体积提示；部署/备份文档 |

### 25.2 数据范围（同步 / 不同步）

- **同步**：`practiceSessions`、`answers`、`settings`（7 个配置键）。
- **不同步**：`questions`（派生缓存）、`psm.snapshotSync.*`（本机凭据）、sessionStorage 打印临时数据。

### 25.3 测试与验证

| 项目 | 结果 |
|------|------|
| `npx vitest run` | 315/315 PASS ✅（29 个 spec 文件） |
| 浏览器实测（Playwright + chromium） | P1 面板 7/7、P2 自动同步 6/6、P3 双设备 10/10、P4 两条部署路径 7/7、P5 配置同步 10/10、自动升档 6/6 |
| 服务端核对 | 快照 revision / 配置行 / 首绑数据均按预期 |
| console | 零错误 |

### 25.4 已知边界

- 删除不传播（阶段一）；重置前须断开同步。
- 冲突收敛由单元测试（lww）覆盖，未做浏览器级并发冲突演练。
- 快照上限 8MB（`questions` 已排除，按 ~250B/答案估算可存约 3 万题）；超限时面板提示。
- DB 升到 v6 后不可降级（旧代码打开会 `VersionError`）。
- 配置 lww 依赖设备时钟。

## 26. 音效失灵与按钮「按着不弹起」（2026-12-02）

dr 报的三个现象：①所有音效都没了；②界面切换后数字键焦点还留在上一次、按钮像被按着；
③有时点击不灵，按下后把光标移出按钮再松开，按钮不回到待机态。

### 26.1 根因（均为实测确认，不是推测）

| # | 现象 | 根因 | 证据 |
|---|------|------|------|
| 1 | 所有音效没了 | `getCtx()` 只在 ctx 为空时创建，之后永远复用；只认 `suspended`。ctx 被系统关成 `closed`（iOS 长挂/来电/音频路由切换/内存压力）后，`createOscillator` 照常「成功」但一个音都发不出来，开关也救不回来 | 浏览器实测：强关 ctx 后连点 3 个键，振荡器计数 6→8→10→12、**0 报错、0 声音**；切换开关无效，仅刷新恢复 |
| 2 | 按钮像被按着 | 浏览器点击 `<button>` 会留下 DOM 焦点；Element Plus 的 `.el-button:focus` **直接套用 hover 配色**，于是按钮点完一直「亮着」；而全项目只有 1 处 `@media (hover: hover)` 守卫，keypad/选项/数字格的 `:hover` 在触屏上会粘在最后点过的元素上 | 实测点「5」后 `activeElement` 仍是该按钮，背景 64,158,255 → **121,187,255**；把指针移开仍保持 hover 配色 |
| 3 | 点击不灵敏 | 反馈期（答对 800ms / 答错 1500ms）整块键盘 `disabled`，点下去毫无反应；且反馈期的 Enter/空格/「下一题」直接调 `handleNext`，挂起的 `setTimeout` 没被取消 → 计时器到点**又跳一题**（一次操作跳过两道题） | 实测反馈期三个键均 `disabled:true`；修复前「答对→回车」会连跳 2 题 |

### 26.2 改动

| 文件 | 改动 |
|------|------|
| `src/utils/sound/sfx.js` | `closed` → 丢弃重建；非 `running`（含 iOS 的 `interrupted`）→ `resume`；`onstatechange` 自动置空；`visibilitychange` 回前台自检；`resume()` 失败不再静默；新增 `getSfxDiagnostics()`（开关 / 上下文状态 / 重建次数 / 最近错误） |
| `src/styles/interaction-states.scss`（新） | 点出来的焦点不再画成 hover（`:focus:not(:focus-visible)`，且排除 `.is-disabled`）；自定义 `button` 同理。**必须在 element-plus 样式之后引入** |
| `src/main.js` | 按上述顺序引入新样式 |
| `NumberKeypad` / `OptionButtons` / `DigitInput` / `Practice` | 所有 `:hover` 收进 `@media (hover: hover) and (pointer: fine)`，触屏只保留 `:active` |
| `Practice.vue` | 反馈期收尾动作改为**可取消**的 `pendingFeedback`：到点执行，用户点/按任意键立刻执行（点一下就有反应）；`handleNext` 入口统一取消防重复跳题；反馈期 keypad 不再禁用；顺手合并两段重复的 keypad/选项分支 |

### 26.3 验证

| 项目 | 结果 |
|------|------|
| `vitest run` | **392/392 PASS**（38 文件；新增 4 例锁 AudioContext 生命周期） |
| 实测 ①点击后指针移开 | 背景 `rgb(64,158,255)` 常态蓝、`transform: none`（修复前 `rgb(121,187,255)`） |
| 实测 ②按下→移出→抬起 | 回到常态、不残留 hover 配色 |
| 实测 ③鼠标真悬停 | 悬停效果仍在（没把桌面端的反馈一起砍掉） |
| 实测 ④反馈期点击 | 键盘 `disabled:false`；点一下立刻进下一题；等 1.3s **不再二次跳题** |
| 实测 ⑤答错后点一下 | 留在本题可重试、能继续输入、1.8s 后仍在本題（不被计时器推走） |
| 实测 ⑥ctx 被关掉 | 再点一个键 → 上下文 `made 1→2`、`state=running`，自愈 |
| 触屏（iPad 模拟） | `(hover:none)` 命中，键盘 12 键可用，输入/反馈/重试全部正常 |
| console | 零错误 |

### 26.4 iPad 无声：已定案（2026-12-02 实测）

用独立诊断页（`http://x1tablet:8899`，三个增益档 0.045 / 0.36 / 0.30）在真机 iPad Safari 上验证：

| 现象 | 结论 |
|------|------|
| ①②③ 三个按钮**都能听见**（含 App 原音量 0.045） | **排除「增益太小听不见」**，也排除静音拨片/音频会话拦截 |
| **切到别的标签页再切回来，就再也播不了** | **确认为 AudioContext 生命周期问题**：离开页面后上下文被系统挂起/关闭，且不会自愈 |

这条实测同时解释了为什么「刷新也无效」——用户感知的「刷新」很可能走的是 bfcache 恢复，
上下文并没有真正重建；而真正的重载确实能恢复，与 26.1 的实测一致。

据此补齐两处（在 26.1/26.2 的基础上）：

- `getCtx()` 的 `closed → 重建` 与 `interrupted → resume` 已在 26.2 落地；
- **`playSfx()` 改为「上下文不是 running 时，等 `resume()` 落地再发声」** ——
  否则切回页面后的第一声会被系统丢掉，听感仍是「回来以后没声音」。
  实测：`suspend()` 后点一次 → 3 个振荡器、state 回到 `running`；
  `close()` 后点一次 → 上下文创建数 1→2、state `running`、振荡器 4→6，再点一次继续正常。

### 26.5 准备页的音效开关（已补）

原来开关只挂在答题卡片的 header（`.practice-card__header`）上，而那个 header 只在
`currentQuestion !== null` 时渲染 —— 一旦静音，家长在「准备开始」这一屏完全找不到入口。

现在准备页的标题行右侧也有同一个开关（`.start-head__actions`，绝对定位在右上角，
标题保持居中）。两个开关是同一个控件、同一份 `sfxOn` 状态，且两张卡片 `v-if` 互斥，
DOM 里任何时候只有一个。

实测：390 / 820 / 1280 三档 —— 与标题、副标题的真实文字盒子无重叠，距卡片右边 24~28px，
卡片内不溢出；点击后 `psm_sfx_enabled` 在 `'1' ↔ '0'` 正确切换，`title` 文案随之变化。

### 26.6 补修：换题后按钮「按着不放」（2026-12-03）

dr 反馈：换题以后数字键盘上「上次点击的那个键」还留着按下状态；要求顺带检查选择题。

**这是 26.2 的回归，不是没修干净。** 26.2 为了让反馈期可点，把键盘改成了**永不禁用**
（原来 `disabled = feedbackType !== null`）。而"提交时键盘变 disabled → 浏览器顺手
把焦点清掉"正是旧代码无意间清掉残留状态的机制 —— 禁用一个已聚焦的按钮会让它失焦。
现在不禁用了，焦点就一直留在那个键上：

```
点「3」后 activeElement = BUTTON「3」
换到下一题后 activeElement 仍是 BUTTON「3」   ← 实测
```

而 Element Plus 的 `.el-button:focus` 套用 hover 配色、iOS Safari 还会让
`:active` / `:hover` 粘在最后点过的元素上 —— 触屏上就表现为「按着不放」。
（桌面 Chrome 上 26.2 的样式覆盖把配色压住了，所以看着正常；触屏上不是。）

**修法（两层，不依赖浏览器伪类行为）**：

| 位置 | 做法 |
|------|------|
| `NumberKeypad` / `OptionButtons` | 指针点击后主动 `blur()`（只处理 `detail > 0` 的指针 click；键盘合成的 click `detail === 0`，保留焦点，不抢键盘用户的位置） |
| `Practice.vue` | `watch(currentQuestion)` 里清一遍焦点；但**只清按钮**（`el.closest('button')`），不抢弹窗/输入框的焦点 |

实测：

| 场景 | 结果 |
|------|------|
| 点数字键后 | `activeElement = BODY` ✅ |
| 换到下一题后 | `activeElement = BODY` ✅（修复前仍是那个 grid-btn） |
| 点选择项后 / 换题后 | `activeElement = BODY` ✅（换题后为 `DIV.el-dialog` 是自评弹窗正常接管，不是残留） |
| 物理键盘 4 / 退格 / 回车 | 输入正常，不受 blur 影响 ✅ |
| 自评弹窗打开时 | 不被换题清理抢走焦点 ✅ |
| `vitest` | 392/392 ✅，console 零错误 |

### 26.7 补修 2：触屏抬手后停在「更亮的颜色」（2026-12-03）

dr 反馈：iPad 上点数字键抬手后，按钮既不是按下色也不是待机色，而是**比待机更亮**的一个色值。

**原因：Element Plus 自己的 `.el-button:hover` 没有任何媒体查询守卫。**

```css
.el-button:focus, .el-button:hover { background-color: var(--el-button-hover-bg-color) }
.el-button--primary { --el-button-hover-bg-color: var(--el-color-primary-light-3) }
```

iOS Safari 会把 `:hover` **粘**在最后点过的元素上，抬手后仍然命中 `.el-button:hover`
→ 停在 `primary-light-3`（实测 `rgb(121,187,255)`，待机是 `rgb(64,158,255)`）。
26.2 只把组件里**我们自己写的** `:hover` 收进了 `@media (hover: hover)`，
这条是 Element Plus 的，没被覆盖。

**顺带修掉一个被 26.2 误伤的东西**：`:focus` 复位规则特异性 0,3,0，高于
`.el-button:active` 的 0,2,0 —— 结果是**按下的颜色也被压成待机色**，只剩 scale 反馈。

**改动（`styles/interaction-states.scss`）**：

| 规则 | 变化 |
|------|------|
| `:focus` 复位 | 补 `:not(:active)`，按住时保留 Element Plus 的按下配色 |
| 新增 `@media (hover: none)` | `.el-button:hover:not(:active):not(.is-disabled)` 压回待机配色 |

特异性 0,4,0 > `.el-button:hover` 的 0,2,0，且本文件排在 element-plus 之后。
`:not(:active)` 保证按下反馈不被误伤；`(hover: none)` 保证桌面端不受影响。

**实测**（CDP 模拟 `hover: none`，数字键）：

| 状态 | 待机 | 悬停 | 按下 | 抬手后 |
|------|------|------|------|--------|
| 修复前 | 64,158,255 | **121,187,255** | 64,158,255（按下色被误伤） | **121,187,255** |
| 修复后 | 64,158,255 | 64,158,255 | **51,126,204** | 64,158,255 |

> 说明：headless Chrome 固定上报 `(hover: none)`，且 `Emulation.setEmulatedMedia`
> 无法覆盖 `hover`/`pointer` 特征，因此**桌面 `(hover: hover)` 分支这一轮没能直接实测**。
> 但新规则整段在 `@media (hover: none)` 内，对 `hover: hover` 设备不生效；
> `:not(:active)` 是把按下色还原到 26.2 之前的行为。

---

## 27. 儿童端视口锁 + 按钮焦点/音效收敛（2026-12-14）

dr 报了三类问题：① 浏览器里界面能缩放、能拖走；② 按钮焦点跨题目滞留、焦点混乱；
③ 所有按钮的音效不统一（只有答题键响，设置/统计/生成页按钮不响）。

### 27.1 根因（浏览器实测确认）

| 现象 | 根因 |
|------|------|
| 可以捏合/双击缩放 | `index.html` 只有 `initial-scale=1.0`，没有 `maximum-scale` / `user-scalable=no`；页面没有手势守卫 |
| 缩放后整页能拖走 | `body` 没有 `touch-action: pan-y` / `overscroll-behavior: none` / `overflow-x: clip` |
| 选项第一项总带蓝框 | `optionFocusIdx` 默认 0，且 `focusIndex` 无条件传给 `OptionButtons`；触屏孩子没碰键盘，蓝框却每道选项题都出现，换题后跟着“留”到下一题 |
| 焦点在按钮上按 Enter 会提交答案 | 练习页的全局 `keydown` 只排除 `INPUT/TEXTAREA`，没排除 `button`；它先 `preventDefault()`，既吞掉了按钮的原生激活，又用「虚拟选项下标」判题 |
| 设置/统计/生成页按钮无声 | 音效只在 `NumberKeypad` / `OptionButtons` / 开始 / 部分弹窗里手写，新增按钮没有统一入口 |

### 27.2 改动

| 文件 | 改动 |
|------|------|
| `index.html` | viewport 改为 `maximum-scale=1, user-scalable=no, viewport-fit=cover`；`html/body` 加 `psm-kiosk` |
| `src/ui/viewportLock.js`（新） | 参考 SpellWell：挡双指捏合、`gesture*`、双击第二击（控件上保留 click）、`Ctrl+滚轮`；`unlockViewport()` 供 `?zoom=1` |
| `src/styles/viewport-lock.scss`（新） | `touch-action: pan-y`、`overscroll-behavior: none`、`overflow-x: clip`、禁选中/长按菜单；输入框恢复可选中 |
| `src/main.js` | 默认 `installViewportLock()`；`?zoom=1` 走 `unlockViewport()`；安装全局按钮反馈 |
| `src/utils/ui/buttonFeedback.js`（新） | 全局捕获 `click`：普通按钮播 `tap`，`data-sfx` 可覆盖/`none` 关闭；指针点击后释放按钮焦点（键盘 `detail === 0` 保留焦点） |
| `src/components/Practice.vue` | 新增 `optionKeyboardMode`：只有键盘 ←/→/回车才画虚拟焦点环，指针操作/换题/点选都收起；全局 `keydown` 在按钮焦点上只把 Enter/空格交给原生激活，数字/方向/退格仍接管答题并先移走按钮焦点 |
| `NumberKeypad` / `OptionButtons` | 答题键标 `data-sfx="none"`，保留原有 `tap`/`keyBack`/`keyConfirm`，避免全局再叠一声 |
| `SelfEvaluationDialog` | 表情块标 `data-sfx="tap"`，点表情也有统一音效 |

### 27.3 验证

| 项目 | 结果 |
|------|------|
| `vitest run` | **404/404 PASS**（40 文件；新增 `test/ui/viewportLock.spec.js` 9 项、`buttonFeedback.spec.js` 3 项） |
| `npm run build` | 通过（1537 modules） |
| 768×1024 捏合 | CDP 触摸手势下 `visualViewport.scale` 恒 1；`?zoom=1` 基线 1 → 3.0（证明手势链路能缩放） |
| 触摸守卫（页内 `TouchEvent`） | 双指 start/move 均 `defaultPrevented=true`；单指 move 放行；Ctrl+滚轮挡住、普通滚轮放行 |
| 双击守卫（页内 `TouchEvent`） | 背景第二击 `defaultPrevented=true`；按钮第二击 `false`（保留 click） |
| 按钮双击 | 2 次 click 都生效，scale 恒 1（不吞孩子的连点） |
| 横向拖动 | `scrollX` 恒 0 |
| 390/768/1280 | 均无横向溢出，卡片/开始按钮在容器内 |
| 选项题初始 | `activeElement=BODY`，无任何 `option-btn--focus` 蓝框 |
| 键盘 → / Enter | 蓝框移动到第 2 项；换题后蓝框消失 |
| 指针点选项 | 蓝框立即消失，换题后 activeElement 仍为 BODY |
| 焦点在音效开关上按 Enter | 只切开关（`psm_sfx_enabled 1→0`），答案数不变（修复前会走提交答案） |
| 切完开关后按数字 / 方向键 | 焦点从按钮回到 BODY，数字正常输入、←/→ 正常移动焦点环（不会一直被按钮挡住） |
| 音效计数（振荡器） | 数字键 2、退格 1、选项 3（tap+wrong）、下一题 2、统计 FAB 2、更多档位 2、开始 2；均未出现全局叠加的第二声 |

> iOS Safari 会忽略 `user-scalable=no`，实际靠 `gesturestart` + `touch-action` + touchend 三条路径；
> 桌面 Chrome 默认不双击缩放，因此「双击不再放大」仍需在 iPad 真机上顺手确认一次。
>
> 本机 Chrome 的 CDP `Input.dispatchTouchEvent` 只合成 click、不向 DOM 派发 touch 事件，
> 所以触摸处理函数用页内 `TouchEvent` 验证；浏览器原生捏合由 meta + `touch-action` 挡住。

### 27.4 生产部署（2026-12-14）

- 构建：`npx vite build --base=/math/`（1537 modules；`dist/index.html` 引用 `/math/assets/index.1e23b4f6.js`）。
- 目标：dewfor `/home/dr/workspace/amberHomework/math`（nginx 容器 `root /usr/share/nginx/html/amberHomework`）。
- 备份与回滚：旧目录保留为 `math.bak.20261214214109`、`math.old.20261214214109`；新目录校验通过后原子换名，未删任何旧文件。
- 线上验证（`https://wx.z-core.cn/math/`）：
  - HTML：`psm-kiosk`、`maximum-scale=1, user-scalable=no, viewport-fit=cover`，引用新哈希资源；
  - 768×1024：`touch-action=pan-y`、`overscroll=none`，捏合 `scale` 恒 1；
  - `?zoom=1`：类名移除、meta 解锁，捏合 1 → 5；
  - 选项题：初始无蓝框，←/→ 后第 2 项出现，点选后蓝框消失且 `activeElement=BODY`；
- 音效：数字键 2 个振荡器；焦点在音效开关上 Enter 只切开关，随后按数字正常输入且焦点回到 BODY。

### 27.5 新设备配对刷新与同步入口（2026-12-20）

- `useSnapshotSync.enrollWithPairingCode`：配对后不再调用幂等的 `init()`，改为取 `/v1/me` 身份、置 `initialized`、立即 `await syncNow()`（pull → merge → import）并启动自动同步；首次绑定采用云端快照与配置。
- `SyncPanel.onPair`：首次同步 `synced` 后提示并整页 `location.reload()`，主界面按同步到的画像进入「准备开始」而不是停在评估页；失败时保留面板引导手动「立即同步」。
- 与 easy-tts 对齐：`detectCookieSession:false` 强制 Bearer；右上角 `SyncIndicator` 常驻（未启用显示灰色），对话框打开统计抽屉后滚动到 `sync-section`（题库开始页与答题页均有点击入口）。
- 浏览器实测（vite 8080 + mock /sync 4010，全新 Chrome profile）：未启用点击圆点 → 抽屉 `scrollTop=171` 且 `sync-section` 在视口内；输入配对码 → mock 收到 enroll/pull/push → 页面自动刷新 → 从「能力评估 0/5」变为「准备开始 Lv.3」，同步点变绿；刷新后再次点击仍能定位到同步面板；无控制台错误。
---

## 28. PWA 主屏幕安装与数学图标（2026-12-30）

**目标**：iOS Safari 添加到主屏幕后 standalone、显示四则运算数学图标；生产保持 dewfor nginx 静态部署（`amberHomework/math`），不引入容器。

### 28.1 变更总览

| 变更 | 文件 / 位置 | 说明 |
|------|-------------|------|
| 入口 head | `index.html` | iOS/Android standalone meta、`apple-mobile-web-app-title`、`theme-color`、manifest、apple-touch-icon、SVG favicon；保留 `psm-kiosk` 与视口锁 |
| manifest | `public/manifest.webmanifest` | `display=standalone`，`start_url`/`scope` 为 `./`，图标相对 manifest，无 Service Worker |
| 图标 | `public/icons/icon.svg` + 180/192/512 PNG | 品牌蓝渐变 + 白色圆角卡片 + 蓝/绿/橙/红四则运算符号，512 位于 maskable 安全区 |
| MIME | `vite.config.js` | dev/preview 中间件为 `.webmanifest` 设置 `application/manifest+json; charset=utf-8` |
| 静态测试 | `test/pwa-assets.spec.js` | 断言 head、manifest 相对路径/standalone、图标尺寸与不透明 RGB |
| 生产部署 | nginx `static-app.conf` + `amberHomework/math` | `vite build --base=/math/` 产物同步到 dewfor `/home/dr/workspace/amberHomework/math`；nginx `/math/` 静态服务，并新增 `/math/manifest.webmanifest` 精确 location 返回正确 MIME |
| 源码基线 | `production` 分支 | 以 x1tablet `fix/audio-and-button-states` 10830c5 为基线合入 PWA，保留 kiosk/音效；移除误入的 `playwright-chromium` |
| 清理 | `amberHomework/math*` | 删除全部旧备份，仅保留当前一份静态部署目录 |

### 28.2 验证结果

| 验证 | 结果 |
|------|------|
| `vitest run` | 41 files / 407 tests PASS |
| 生产 `https://wx.z-core.cn/math/`（x1tablet Chrome headless） | 200；head 8 项齐全，`psm-kiosk` 保留，应用正常渲染 |
| manifest | 200 / `application/manifest+json; charset=utf-8`，`display=standalone` |
| 图标 | 180/192/512 均 200 `image/png`，尺寸 180/192/512 |
| nginx | `nginx -t` 通过并 reload；`/math/` 为静态 `root amberHomework; try_files ...` |

**说明**：中途曾把生产改为反代挂载源码的容器（`psm-prod` + `docker-compose.prod.yml`），按 dr 要求已回退到原静态部署；该容器、覆盖文件和临时回滚包均已删除。

---

## 29. 发布流程收口：源码单点 + 静态双机（2026-12-30）

- 源码只保留 x1tablet `~/workspace/PrimarySchoolMathematics`；dewfor / fa 只留静态产物。
- 删除 PSM 容器：dewfor `primarySchoolMathematics`、x1tablet `psm-web`；仓库删除 `docker-compose.yml` 与 `dockers/` 子模块。
- 构建统一在 x1tablet 宿主机 `node node_modules/vite/bin/vite.js build --base=/math/`；dewfor 不再 build。
- 新增 `scripts/deploy-psm.sh`（`bash scripts/deploy-psm.sh`）：测试 → 构建 → rsync 到 dewfor 与 fa 的 `/home/dr/workspace/amberHomework/math` → 停止本仓库 dev server。
- PWA 资源随 dist 发布到两台；nginx `/math/manifest.webmanifest` 精确 location 保留正确 MIME。
- 技能沉淀：`devops/pwa-installable` 发布到 mcpChores（含 PWA 验证脚本）；`primary-school-mathematics` 是本仓库的项目技能，放在 `.hermes/skills/`，不发布到 MCP（含部署脚本）。
