# 元数据原则审计 + savePerQuestion 修复计划

> **For Hermes:** Use subagent-driven-development skill to implement this plan task-by-task.

**Goal:** 让 DB 只存元数据，所有可计算量通过计算获得；同时修复 P5 回归测试发现的 `savePerQuestion` 漏写诊断题 bug

**原则（用户原话）：**"数据库只记录元数据，所有可计算量都通过计算，不入库"

**当前违规清单：**

| 字段 | 位置 | 状态 | 计算方法 |
|---|---|---|---|
| `isCorrect` (answers 表) | `sessionPersistence.js:70` | ❌ 存 | `userAnswer === solution` |
| `attemptCount` (answers 表) | `sessionPersistence.js:78` | ❌ 存 | `previousAttemptCount + 1` |
| `score` (answers 表) | `sessionPersistence.js:79` | ❌ 存 | `isCorrect ? 1 - (attempt-1)/3 : 0` |
| `correctCount` (sessions 表) | `sessionPersistence.js:60` | ❌ 存 | `Answer.sumScores(answers)` |
| `accuracy` (sessions 表) | `sessionPersistence.js:61` | ❌ 存 | `correctCount / totalQuestions` |
| `totalDuration` (sessions 表) | `sessionPersistence.js:62` | ❌ 存 | `sumResponseTimes(answers)` |

**Answer 类内部已合规**：`toJSON()` 只输出 own properties（userAnswer/responseTime/previousAttemptCount 等），不输出 computed getters（isCorrect/attemptCount/score）。违规来自 `sessionPersistence.js:66-81` 手动重建 payload 时重复加入了 computed 值。

---

## Task 1: 修 `savePerQuestion` 漏写诊断题 bug（主因）

**Objective:** 诊断阶段的题也要写 DB（用于 `Profile.load()` 重算画像）

**Files:**
- Modify: `src/composables/usePracticeSaver.js:50-59` (`savePerQuestion` 函数)
- Test: `src/composables/__tests__/usePracticeSaver.spec.js` (新建)

**Step 1: 写失败测试**

```js
import { describe, it, expect, vi } from 'vitest'
import { usePracticeSaver } from '@/composables/usePracticeSaver'

describe('usePracticeSaver.savePerQuestion', () => {
  it('诊断阶段写 diagnosticAnswers 最后一条', () => {
    const store = {
      phase: 'assessment',
      session: { diagnosticAnswers: [{ equation: '1+1=', userAnswer: 2, solution: 2 }] }
    }
    // 注入 stub
    // ... 期望 persistSingleAnswer 被调且拿到 diagnosticAnswers[0]
  })
  it('练习阶段写 answers 最后一条', () => {
    const store = { phase: 'practice', session: { answers: [{ equation: '2+2=', userAnswer: 4 }] } }
    // ... 期望拿 answers[0]
  })
})
```

**Step 2: 跑测试 → 期望 FAIL**（当前 savePerQuestion 只看 session.answers）

**Step 3: 改 savePerQuestion（3 行）**

```js
function savePerQuestion() {
  // P2-2: 诊断阶段答在 diagnosticAnswers，练习阶段答在 answers
  const target = practiceStore.phase === 'assessment'
    ? practiceStore.session.diagnosticAnswers
    : practiceStore.session.answers
  const lastAnswer = target[target.length - 1]
  if (lastAnswer) { void persistSingleAnswer(lastAnswer) }
}
```

**Step 4: 跑测试 → PASS**

**Step 5: Commit**

```bash
git add src/composables/usePracticeSaver.js src/composables/__tests__/usePracticeSaver.spec.js
git commit -m "fix: savePerQuestion 写诊断阶段答题到 DB

诊断阶段答案存在 session.diagnosticAnswers（P2-2 隔离），
但 savePerQuestion 只读 session.answers，导致 diagnosticAnswers
永不写 DB，Profile.load() 读 DB 0 行 → strongLevelIndices=[] →
G1 永远 L0 起步。"
```

---

## Task 2: 移除 answers 表的 `isCorrect` / `attemptCount` / `score`（3 个可计算字段）

**Objective:** sessionPersistence 写 DB 时不再重复存可计算字段

**Files:**
- Modify: `src/services/sessionPersistence.js:66-81` (`answersData` 构造)

**Step 1: 写失败测试**

```js
import { describe, it, expect, vi } from 'vitest'
import { persistSession } from '@/services/sessionPersistence'

describe('persistSession.answersData', () => {
  it('不存 isCorrect', async () => {
    const captor = vi.fn()
    // stub DB.practiceSessions.add → captor
    // stub DB.answers.bulkAdd → captor
    await persistSession({ answers: [{ equation: '1+1=', userAnswer: 2, solution: 2, isCorrect: true, attemptCount: 1, score: 1 }] })
    // 期望 captor 收到的 answersData[i] 没有 isCorrect/attemptCount/score 字段
  })
})
```

**Step 2: 跑测试 → 期望 FAIL**

**Step 3: 改 answersData 构造（删 3 行）**

```js
const answersData = answers.map((a) => ({
  equation: a.equation,
  solution: a.solution,
  userAnswer: a.userAnswer,
  // 删 isCorrect（userAnswer === solution 计算）
  responseTime: a.responseTime || 0,
  operator: a.operator || '',
  isCarry: a.isCarry || false,
  isBorrow: a.isBorrow || false,
  stepCount: a.stepCount || 1,
  operandMin: a.operandMin ?? 0,
  operandMax: a.operandMax ?? 0,
  // 删 attemptCount（previousAttemptCount + 1 计算）
  // 删 score（getAnswerScore 计算）
  timestamp: a.timestamp || Date.now(),
}))
```

**Step 4: 跑测试 → PASS**

**Step 5: 验证读路径兼容**

`src/utils/score.js:42-49` 已用 getter 优先：
```js
if (answer instanceof Answer) return answer.score  // ← 从 userAnswer/solution 算
return new Answer(answer).score
```
✅ 读取已不依赖 DB 中存的 score/attemptCount/isCorrect 字段。

**Step 6: Commit**

```bash
git add src/services/sessionPersistence.js src/services/__tests__/sessionPersistence.spec.js
git commit -m "refactor: answers 表不存 isCorrect/attemptCount/score

Answer 类已用 getter 派生这 3 个字段：
- isCorrect = userAnswer === solution
- attemptCount = previousAttemptCount + 1
- score = isCorrect ? 1 - (attempt-1)/3 : 0

sessionPersistence.js 写 DB 时重复存储，违反元数据原则。
读路径（score.js）已用 getter，无影响。"
```

---

## Task 3: 移除 sessions 表的 `correctCount` / `accuracy` / `totalDuration`

**Objective:** sessions 表只存元数据（studentId, config, evaluations, createdAt, sessionId 列表），所有统计读时算

**Files:**
- Modify: `src/services/sessionPersistence.js:54-63` (sessionData 构造)
- Modify: `src/services/databaseInit.js:11-17` (PracticeSession schema)
- Modify: 读路径 — `src/components/stats/SessionDetail.vue`, `StatsDrawer.vue`, `ProgressSteps.vue`

**Step 1: 写失败测试**

```js
describe('persistSession.sessionData', () => {
  it('不存 correctCount/accuracy/totalDuration', async () => {
    // stub captor
    await persistSession({ answers: [...], configSnapshot: {} })
    // 期望 captor 拿到的 sessionData 没有 correctCount/accuracy/totalDuration
  })
})
```

**Step 2: 跑测试 → 期望 FAIL**

**Step 3: 删 sessionData 3 个字段**

```js
const sessionData = {
  studentId,
  config: configSnapshot || {},
  // 删 correctCount, accuracy, totalDuration（读时算）
  evaluations: evaluations || null,
  // answerId 列表可保留（外键）
  answerIds: [],  // bulkAdd 后填入
}
```

**Step 4: 加 service 函数 `computeSessionStats(answers)`**

```js
// src/services/sessionStats.js （新文件）
import { Answer } from '@/utils/algorithm/answer'
import { sumResponseTimes } from '@/utils/score'

export function computeSessionStats(answers) {
  const seen = new Set()
  const unique = answers.filter(a => {
    const key = a.questionIndex ?? a.equation
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
  const correctCount = Answer.sumScores(unique)
  const totalDuration = sumResponseTimes(unique)
  return {
    totalQuestions: unique.length,
    correctCount,
    accuracy: unique.length > 0 ? correctCount / unique.length : 0,
    totalDuration,
  }
}
```

**Step 5: 改读路径 — SessionDetail.vue / StatsDrawer.vue / ProgressSteps.vue 调 service 函数**

- `SessionDetail.vue:35,49,55` 改用 `useSessionStats(sessionId).computed` 实时算
- `ProgressSteps.vue:34` 改读 `useSessionStats` 而不是 `session.correctCount`

**Step 6: 跑测试 → PASS**

**Step 7: Commit**

```bash
git add src/services/sessionPersistence.js src/services/sessionStats.js \
        src/services/databaseInit.js \
        src/components/stats/SessionDetail.vue src/components/stats/StatsDrawer.vue \
        src/components/layout/ProgressSteps.vue
git commit -m "refactor: sessions 表不存 correctCount/accuracy/totalDuration

3 个字段均可从 raw answers 实时计算：
- correctCount = sum(Answer.score)
- accuracy = correctCount / totalQuestions
- totalDuration = sum(responseTime)

新增 services/sessionStats.js 暴露 computeSessionStats(answers)，
读路径（SessionDetail/StatsDrawer/ProgressSteps）改调 service 函数。
DB 只剩元数据（studentId, config, evaluations）。"
```

---

## Task 4: 3 轮 E2E 浏览器全量验证

**Objective:** 确认以上 3 个 fix 后，画像驱动出题恢复

**Files:** 无代码改动，纯浏览器测试

**Step 1: 清存储 + 刷新**

```js
localStorage.clear()
const dbs = await indexedDB.databases()
for (const d of dbs) await new Promise(r => { 
  const req = indexedDB.deleteDatabase(d.name); req.onsuccess = r; req.onerror = r; req.onblocked = r 
})
location.reload()
```

**Step 2: R1 强项画像 (5/5 全对)**

逐题 `answer(true)`，完成后检查：
- `engine.profile.strongLevelIndices` 非空（应 ≥ 1 个 DIFFICULTY_LEVELS 索引）
- G1 题目 lvlDist 包含 ≥ 3 个不同 levelIdx
- G1 含 ≥ 1 道 L6+ 高索引挑战题

**Step 3: 答完 G1 + 自评 → 检查 G2 题目**

G2 lvlDist 应有弱项题或 challenge 槽。

**Step 4: R2 弱项画像（清状态，3 对 2 错）**

- `engine.profile.weakLevelIndices` 非空
- G1 weak slot 出的题 matchLevel 命中弱项等级

**Step 5: R3 混合画像（清状态，2 对 3 错）**

- `engine.profile.strongLevelIndices` 和 `weakLevelIndices` 都非空
- G1 题目 mix strong + weak

**Step 6: Commit (无代码改动，跳过)**

**Step 7: 追加 §14 到 IMPLEMENTATION_HISTORY.md**

记录 P5 v4.x 回归 + 元数据原则审计。

---

## 验收清单

| 验收项 | 通过条件 |
|---|---|
| 元数据原则 | DB 不存 isCorrect/attemptCount/score/correctCount/accuracy/totalDuration |
| `savePerQuestion` | 诊断 + 练习阶段都写 DB |
| `Profile.load()` | 诊断后能读到 strong/weak 索引 |
| 3 轮 E2E | 每轮 strong/weak 索引都非空，G1 出题反映画像 |
| 读路径兼容 | 所有 UI 页面（SessionDetail/StatsDrawer/ProgressSteps）正常显示 |

## 风险

1. **DB schema 变更需 migration**：删 `practiceSessions` 表字段需 v5 schema（升级时清空旧数据或迁移）
2. **读路径重构面广**：SessionDetail/StatsDrawer/ProgressSteps 都受影响，需全量 UI 回归
3. **外部消费者**：如果有 mobile/小程序同步逻辑读了 `session.correctCount`，需同步更新

## 推迟项（不进本计划）

- Question 表的 `difficulty` 字段 — 可能是 derived from equation/operands？需查 matchLevel
- `practiceSessions.evaluations` JSON 字段 — 是 self-eval 评分列表，是输入数据不算 computed

## 关联文档

- 设计：[ARCHITECTURE.md §1.1-1.2 分层模型 + §3 死代码目录]
- 历史：[IMPLEMENTATION_HISTORY.md §11-12 Profile/Engine 类化 + P2 修复]
- Skill: [primaryschoolmath-dev] — 强调"先查有没有再做新东西"

---

Plan complete. Ready to execute.
