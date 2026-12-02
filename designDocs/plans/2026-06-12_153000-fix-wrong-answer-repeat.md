# 错题重复 + 架构重构 综合修复计划

> **设计原则：**
> - Question = 纯题目模板，不含答题数据、不含掌握值
> - Answer = 用户行为，自己控制写入，拥有掌握值体系
> - Profile = 用户，持有活跃缓存（_rawAnswers + masteryMap）
> - PracticeSession = 系统记录，纯 metadata，不写 answer
> - DB 只存不可计算的原始数据

---

## Task 1: Profile 升级为活跃缓存

**文件：** `src/services/abilityProfile.js`

### 1a. load() 新增 masteryMap 计算

```diff
  static async load(studentId = 'default') {
    const rows = await Answer.getAllByStudent(studentId)
    const answers = rows.map(r => Answer.fromJSON(r))
    const groups = Question.groupAnswersByLevel(answers)
+   const masteryMap = Answer.computeMastery(answers)
    return new Profile({
      difficultyIdx: Profile.computeDifficultyIdx(answers),
      strongLevelIndices: ...,
      weakLevelIndices: ...,
+     masteryMap,          // ← new: Map<equation_solution, mastery>
      _rawAnswers: rows,
    })
  }
```

### 1b. snapshot() 方法

```js
  /** 返回当前用户状态快照（可序列化，用于 session 对比） */
  snapshot() {
    return {
      difficultyIdx: this.difficultyIdx,
      strongLevelIndices: [...this.strongLevelIndices],
      weakLevelIndices: [...this.weakLevelIndices],
      masteredCount: [...(this.masteryMap || [])].filter(([, v]) => v >= Answer.MASTERY_THRESHOLD).length,
      totalAnswers: (this._rawAnswers || []).length,
    }
  }
```

### 1c. recordAnswer() — 每题后更新缓存

```js
  /** 记录一条新 answer，更新缓存 + 增量 mastery */
  recordAnswer(answer) {
    if (!answer) return
    const inst = answer instanceof Answer ? answer : new Answer(answer)
    // 缓存追加
    this._rawAnswers = this._rawAnswers || []
    this._rawAnswers.push(inst)
    // mastery 增量更新（O(1)）
    const key = `${inst.equation || ''}_${inst.solution}`
    const cur = this.masteryMap?.get(key) ?? 0
    let delta = 0
    if (!inst.isCorrect) {
      delta = Answer.MASTERY_WRONG_PENALTY
    } else if ((inst.previousAttemptCount ?? 0) > 0) {
      const bonus = Answer.MASTERY_MODE_BONUS[inst.inputMode] ?? 0
      delta = Answer.MASTERY_CORRECT_REWARD + bonus
    }
    const updated = Math.max(-999, Math.min(Answer.MASTERY_THRESHOLD, cur + delta))
    this.masteryMap = this.masteryMap || new Map()
    this.masteryMap.set(key, updated)
  }
```

---

## Task 2: Answer 自己控制写入

**文件：** `src/utils/algorithm/answer.js`

### 2a. 移入掌握值体系（从 Question 搬来）

```diff
+ // ── 掌握值管理（从 Question 迁入）──
+ static MASTERY_WRONG_PENALTY = -100
+ static MASTERY_CORRECT_REWARD = 30
+ static MASTERY_THRESHOLD = 100
+ static MASTERY_MODE_BONUS = {
+   horizontal_keypad: 20, vertical_keypad: 10, choice2: 0, choice4: 5,
+ }
+
+ /** 是否已完全掌握（基于外部预计算的 mastery 字段，非 async getter） */
+ get isMastered() {
+   return (this.mastery ?? 0) >= Answer.MASTERY_THRESHOLD
+ }
+
+ /** 从一组 answer 记录归算掌握值 */
+ static computeMastery(answers) {
+   // 同 Question 现有逻辑，内部用 Answer.MASTERY_*
+ }
```

### 2b. save() 自动补齐 + 返回 id

```diff
-  static async save(answerLike) {
+  static async save(answerLike, { practiceSessionId } = {}) {
     if (!answerLike) return
     const plain = answerLike instanceof Answer
       ? answerLike.toJSON()
       : JSON.parse(JSON.stringify(answerLike))
-    await DB.answers.put(plain)
+
+    // 自动补齐 practiceSessionId（有传入就写）
+    if (practiceSessionId) plain.practiceSessionId = practiceSessionId
+
+    // 自动补齐 questionId
+    if (!plain.questionId && plain.equation) {
+      const q = await DB.questions.where('equation').equals(plain.equation).first()
+      if (q?.id) plain.questionId = q.id
+    }
+
+    return await DB.answers.put(plain)  // ← 返回 auto id
   }
```

### 2c. 删除旧的 isMastered getter

```diff
-  /** 答对且非修正（即"真正掌握"） */
-  get isMastered() {
-    return this.isCorrect && !this.isFixed
-  }
```

### 2d. toJSON() 新增 practiceSessionId

```diff
   toJSON() {
     return {
       ...super.toJSON(),
       userAnswer: this.userAnswer,
       responseTime: this.responseTime,
       questionIndex: this.questionIndex,
       timestamp: this.timestamp,
       startedAt: this.startedAt,
       endedAt: this.endedAt,
       previousAttemptCount: this.previousAttemptCount,
       correctedAt: this.correctedAt,
       sessionId: this.sessionId,
       questionId: this.questionId,
+      practiceSessionId: this.practiceSessionId,
     }
   }
```

---

## Task 3: Question 清理

**文件：** `src/utils/algorithm/question.js`

### 3a. 删除掌握值管理整块（第 177-224 行）

```diff
-  // ── 掌握值管理 ──
-  static MASTERY_WRONG_PENALTY = -100
-  ...
-  get isMastered() { ... }
-  static computeMastery(answers) { ... }
```

### 3b. 补充可计算字段的 getter

当前可计算字段在 DB 时存值到 `this`，拿走后的后备：

```js
  /** 从 equation 解析操作数并取最小 */
  get operandMin() {
    if (this._operandMin != null) return this._operandMin
    const [a, b] = this._parsedOperands
    if (a != null) this._operandMin = Math.min(a, b)
    return this._operandMin ?? 0
  }
  get operandMax() { ...类似... }
  get solution() {
    if (this._solution != null) return this._solution
    const s = EquationSolver.solve(this.equation)
    if (s != null) this._solution = s
    return this._solution ?? 0
  }
  get isCarry() {
    if (this._isCarry != null) return this._isCarry
    const [a, b] = this._parsedOperands
    return a != null ? _isCarry(a, b) : false
  }
  get isBorrow() { ...类似... }
  get difficulty() {
    if (this._difficulty != null) return this._difficulty
    const m = Question.matchLevel(this)
    return m?.levelIdx ?? 0
  }
```

构造时对已存储的值做一次缓存：

```js
  constructor(raw) {
    super()
    if (!raw) return
    const { isCorrect, attemptCount, score, ...rest } = raw
    Object.assign(this, rest)
    // 缓存已存储的可计算值（兼容旧数据）
    if (raw.operandMin != null) this._operandMin = raw.operandMin
    if (raw.operandMax != null) this._operandMax = raw.operandMax
    if (raw.solution != null) this._solution = raw.solution
    if (raw.isCarry != null) this._isCarry = raw.isCarry
    if (raw.isBorrow != null) this._isBorrow = raw.isBorrow
    if (raw.difficulty != null) this._difficulty = raw.difficulty
  }
```

### 3c. toJSON() 删除可计算字段

```diff
   toJSON() {
     return {
       id: this.id, equation: this.equation, solution: this.solution,
       operator: this.operator,
-      operandMin: this.operandMin, operandMax: this.operandMax,
-      operands: this.operands, isCarry: this.isCarry, isBorrow: this.isBorrow,
-      stepCount: this.stepCount, difficulty: this.difficulty,
-      inputMode: this.inputMode, layout: this.layout,
-      assistLevel: this.assistLevel, blankMode: this.blankMode,
       createdAt: this.createdAt, synced: this.synced,
     }
   }
```

---

## Task 4: WrongAnswer 简化

**文件：** `src/utils/algorithm/wrongAnswer.js`

### 4a. dedup() 删除死过滤

```diff
  return [...groups.values()]
-   .filter(g => !g.item.isMastered)
    .map(g => {
      g.item.wrongCount = g.wrongCount
      g.item.correctedCount = g.correctedCount
      return g.item
    })
    .sort((a, b) => (a.mastery ?? 0) - (b.mastery ?? 0))
```

### 4b. loadPool() 新增 — 读 profile 的 masteryMap

```js
  /**
   * 加载错题池（去重 + mastery 过滤）
   * 与 Profile.masteryMap 协作，不再自己 getAll()
   * @param {Profile} profile   — 用户画像（含 masteryMap）
   * @param {Object}  [opts]    — { days, limit }
   * @returns {Promise<WrongAnswer[]>}
   */
  static async loadPool(profile, { days = 90, limit = 200 } = {}) {
    const raw = await this.getWrongAnswers({ days, limit })
    if (!raw.length) return []
    const deduped = this.dedup(raw)
    if (!profile.masteryMap) return deduped
    for (const a of deduped) {
      const key = `${a.equation || ''}_${a.solution}`
      a.mastery = profile.masteryMap.get(key) ?? 0
    }
    return deduped.filter(a => (a.mastery ?? 0) < Answer.MASTERY_THRESHOLD)
  }
```

---

## Task 5: PracticeSession 重构

**文件：** `src/services/PracticeSession.js`

### 5a. DB skeleton — 新增/删除字段

```diff
// databaseInit.js
 class PracticeSession {
   constructor() {
     this.studentId = 'default'; this.config = null
-    this.totalQuestions = 0; this.correctCount = 0; this.accuracy = 0
-    this.totalDuration = 0
     this.evaluations = null; this.practiceSessionId = null
+    this.profileSnapshot = null          // ← 开始练习时的用户状态
+    this.finalProfileSnapshot = null     // ← 结束时的用户状态
     this.createdAt = new Date().toISOString(); this.synced = 0; this.updatedAt = new Date().toISOString()
   }
 }
```

### 5b. 拆为 create() + update()

```js
  /** 练习开始：创建 session 空壳 */
  static async create({ practiceSessionId, configSnapshot, profileSnapshot, studentId = 'default' }) {
    if (!practiceSessionId) return null
    const now = new Date().toISOString()
    await DB.practiceSessions.add({
      studentId,
      practiceSessionId,
      config: configSnapshot || null,
      profileSnapshot: profileSnapshot || null,
      completed: false,
      createdAt: now,
      synced: 0,
      updatedAt: now,
    })
  }

  /** 组/轮完成：更新 session（不写 answers） */
  static async update({ practiceSessionId, evaluations, finalProfileSnapshot }) {
    if (!practiceSessionId) return
    await DB.practiceSessions
      .where('practiceSessionId').equals(practiceSessionId)
      .modify({
        ...(evaluations != null ? { evaluations } : {}),
        ...(finalProfileSnapshot != null ? { finalProfileSnapshot, completed: true } : {}),
        updatedAt: new Date().toISOString(),
      })
  }
```

### 5c. 删除旧 save() 中的 answer bulkAdd

直接删掉 `answersData` 构建和 `DB.answers.bulkAdd(chunk)` 相关代码。session 创建只写 session 记录。

---

## Task 6: usePracticeSaver 重构

**文件：** `src/composables/usePracticeSaver.js`

```js
  function savePerQuestion() {
    const target = practiceStore.phase === 'assessment'
      ? practiceStore.session.diagnosticAnswers
      : practiceStore.session.answers
    const lastAnswer = target[target.length - 1]
    if (lastAnswer) {
      // 由 profile 执行写入；profile 会自动补齐 practiceSessionId + questionId
      profile.recordAnswer(lastAnswer)
    }
  }

  async function saveGroupCheckpoint(history) {
    const evaluations = extractEvaluationsJSON(history)
    if (!evaluations) return
    await PracticeSession.update({
      practiceSessionId: getPracticeSessionId(),
      evaluations,
    })
  }

  // saveAdaptiveFinal + savePracticeFinal → 合并为：
  async function saveSessionFinal({ evaluations, finalProfileSnapshot } = {}) {
    const pid = getPracticeSessionId()
    await PracticeSession.update({
      practiceSessionId: pid,
      evaluations: evaluations || null,
      finalProfileSnapshot: finalProfileSnapshot || null,
    })
    practiceStore.session.lastSavedAnswerCount = practiceStore.session.answers.length
    await refreshAll()
  }
```

**注意：** `savePerQuestion` 需要 profile 实例。在 `usePracticeSaver` 初始化时通过 options 注入：

```js
export function usePracticeSaver(profileRef) {
  // profileRef = adaptiveEngine.value?.profile 或直接传 profile 实例
}
```

---

## Task 7: useAdaptiveSession 编排

**文件：** `src/composables/useAdaptiveSession.js`

### 7a. 练习开始时创建 session

```diff
  async function startNewAdaptiveSession() {
    // ... 已有逻辑：loadProfile → create engine ...
+
+   // 创建 session 空壳（FK 先存在，后续 answer 引用）
+   const psId = getPracticeSessionId()
+   await PracticeSession.create({
+     practiceSessionId: psId,
+     configSnapshot: practiceStore.session.configSnapshot,
+     profileSnapshot: profile.snapshot(),
+   })
+
    engine.wrongAnswerPool = await loadWrongPool()
    // ...
  }
```

### 7b. afterAnswer() 简化

```js
  async function afterAnswer() {
    if (!adaptiveEngine.value) return
    const eng = adaptiveEngine.value
    const profile = eng.profile   // Profile 实例

    // 缓存最新 answer（由 profile 处理 mastery 增量）
    const roundAnswers = [...session.value.answers]
    const lastAnswer = roundAnswers[roundAnswers.length - 1]
    if (lastAnswer) profile.recordAnswer(lastAnswer)

    // 加载错题池（读 profile.masteryMap，不再 getAll）
    eng.wrongAnswerPool = await WrongAnswer.loadPool(profile)

    adaptiveEngine.value.adjustNextQuestion(
      roundAnswers,
      practiceStore.session.currentIndex,
      practiceStore.listPractices
    )
  }
```

### 7c. completeGroup() 结束时保存

```diff
  async function completeGroup() {
    // ... 已有逻辑 ...
    if (result.done || forceDone) {
-     await saver.saveAdaptiveFinal(finalAnswers, ...)
+     await saver.saveSessionFinal({
+       evaluations: extractEvaluationsJSON(result.engine.history),
+       finalProfileSnapshot: profile.snapshot(),
+     })
    }
  }
```

### 7d. 删除内联的 loadWrongPool

```diff
-  async function loadWrongPool() {
-    ...
-  }
   // 全部改为 WrongAnswer.loadPool(profile)
```

---

## Task 8: DB Skeleton 清理

**文件：** `src/services/databaseInit.js`

### 8a. Answer skeleton

```diff
 class Answer {
   constructor() {
     this.sessionId = 0; this.equation = ''; this.solution = 0; this.userAnswer = 0
-    this.isCorrect = false; this.attemptCount = 1; this.score = 0
     this.responseTime = 0; this.operator = ''; this.isCarry = false
     this.isBorrow = false; this.stepCount = 1; this.operandMin = 0
     this.operandMax = 0; this.inputMode = ''; this.blankMode = 'result'
     this.timestamp = Date.now(); this.synced = 0
+    this.questionId = null; this.questionIndex = 0
+    this.previousAttemptCount = 0; this.correctedAt = null
+    this.startedAt = null; this.endedAt = null
+    this.practiceSessionId = null
   }
 }
```

### 8b. Question skeleton

```diff
 class Question {
   constructor() {
     this.equation = ''; this.solution = 0; this.operator = ''
-    this.operandMin = 0; this.operandMax = 0; this.operands = []
-    this.isCarry = false; this.isBorrow = false; this.difficulty = 0
-    this.inputMode = ''; this.layout = ''; this.assistLevel = 0
-    this.blankMode = 'result'
     this.createdAt = Date.now(); this.synced = 0
   }
 }
```

### 8c. PracticeSession skeleton

```diff
 class PracticeSession {
   constructor() {
     this.studentId = 'default'; this.config = null
-    this.totalQuestions = 0; this.correctCount = 0; this.accuracy = 0
-    this.totalDuration = 0
     this.evaluations = null; this.practiceSessionId = null
+    this.profileSnapshot = null; this.finalProfileSnapshot = null
+    this.completed = false
     this.createdAt = new Date().toISOString(); this.synced = 0; this.updatedAt = new Date().toISOString()
   }
 }
```

### 8d. Answer 表新增 practiceSessionId 索引

```diff
    this.version(5).stores({
      practiceSessions: '++id, studentId, createdAt, synced, updatedAt, practiceSessionId',
-     answers: '++id, sessionId, questionId, isCorrect, startedAt, synced, timestamp',
+     answers: '++id, sessionId, questionId, isCorrect, startedAt, synced, timestamp, practiceSessionId',
      questions: '++id, &equation, operator, difficulty, createdAt, *operands',
    })
```

---

## Task 9: Vue 组件适配

**文件：** `src/components/Practice.vue`

```diff
  // 非自适应练习完成
  const handlePracticeComplete = async () => {
-   await saver.savePracticeFinal()
+   await saver.saveSessionFinal({ finalProfileSnapshot: profile?.snapshot() })
    // ... 弹窗逻辑不变 ...
  }
```

需要确保 Practice.vue 能访问到 profile。profile 目前由 `useAdaptiveSession` 持有，可以通过 `useAdaptiveSession` 的返回值传出，或从 `adaptiveEngine.value?.profile` 读取。

---

## Task 10: 测试更新

**文件：** `test/utils/algorithm/answer.spec.js`

```diff
-  describe('isMastered getter', () => {
-    it('true when isCorrect=true and isFixed=false', () => {
-      const a = new Answer({ ...questionPart, ...answerPart, userAnswer: 70, solution: 70 })
-      expect(a.isMastered).toBe(true)
-    })
+  describe('isMastered getter', () => {
+    it('true when mastery >= MASTERY_THRESHOLD', () => {
+      const a = new Answer({ ...questionPart, ...answerPart })
+      a.mastery = 100
+      expect(a.isMastered).toBe(true)
+    })
+    it('false when mastery < MASTERY_THRESHOLD', () => {
+      const a = new Answer({ ...questionPart, ...answerPart })
+      a.mastery = 50
+      expect(a.isMastered).toBe(false)
+    })
+    it('false when no mastery set', () => {
+      const a = new Answer({ ...questionPart, ...answerPart })
+      a.mastery = undefined
+      expect(a.isMastered).toBe(false)
+    })
  })
```

---

## 改动汇总

| # | 文件 | 改动性质 |
|---|------|---------|
| 1 | `services/abilityProfile.js` | +load() 算 masteryMap, +recordAnswer(), +snapshot() |
| 2 | `utils/algorithm/answer.js` | +MASTERY_*, +isMastered, +computeMastery; save() 返回 id/补齐字段; toJSON +practiceSessionId |
| 3 | `utils/algorithm/question.js` | -掌握值管理整块; +衍生 getter; toJSON 删可计算字段 |
| 4 | `utils/algorithm/wrongAnswer.js` | dedup 删死过滤; +loadPool(profile) |
| 5 | `services/PracticeSession.js` | +create() +update(); -save()中的 answer bulkAdd |
| 6 | `services/databaseInit.js` | 三个 skeleton 清可计算字段; +practiceSessionId 索引 |
| 7 | `composables/usePracticeSaver.js` | save via profile; 合并 final 方法 |
| 8 | `composables/useAdaptiveSession.js` | start 时 create session; afterAnswer via profile; 删内联 loadWrongPool |
| 9 | `test/utils/algorithm/answer.spec.js` | isMastered 改测 mastery 阈值 |
| 10 | `components/Practice.vue` | handlePracticeComplete 调 unified save |

---

## 执行顺序

```
1. DB skeleton + schema     ← 先改表结构
2. Question 清理 + getter   ← Question 独立改动
3. Answer 重构              ← Answer 独立改动
4. WrongAnswer 调整          ← 依赖 Answer
5. Profile 升级             ← 依赖 Answer
6. PracticeSession 重构      ← 依赖 DB skeleton
7. usePracticeSaver          ← 依赖 Profile + PracticeSession
8. useAdaptiveSession        ← 依赖以上所有
9. Practice.vue              ← 依赖 composables
10. 测试                     ← 最后
```
