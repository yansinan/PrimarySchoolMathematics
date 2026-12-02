# DataCloneError 调查计划

> **Goal:** 定位 PracticeSession 调试期间快速答题时 `IDBObjectStore.add` DataCloneError 的根因，提出修复方案。

**Known:** 此问题非本次迁移引入，属 pre-existing bug，且间歇性复现（快速答题时概率触发）。

---

## 根因分析（静态推理）

### 继承链 & 数据流回顾

```
processAnswer()           (useSubmitHandler.js)
  → answerEntry (plain object, 全 primitives)
    → push into Pinia store (session.answers → 变成 reactive proxy)
  → saver.savePerQuestion()  (usePracticeSaver.js)
    → lastAnswer = target[last]            ← 从 Pinia store 读，reactive proxy
    → answerData = { ...lastAnswer }        ← 浅拷贝，primitive 值正常
    → profile?.recordAnswer(answerData)
       → new Answer(answerData) → Answer.save(inst)
         → inst.toJSON() → DB.answers.put(plain)    ← 此处 plain 无 proxy
    → OR: Answer.save(answerData) fallback
       → JSON.parse(JSON.stringify(answerLike))
         → DB.answers.put(plain)                    ← 此处 plain 无 proxy
```

### 嫌疑 1（高级）: Reactive Proxy 泄漏到 IndexedDB

Pinia store 中所有对象都是 deep reactive proxy。当 `PracticeSession.create()` 从 store 读取 `configSnapshot` / `_pendingProfileSnapshot` 时拿到的是 **Proxy 对象**，直接传递给 `DB.practiceSessions.add()`：

```
// usePracticeSaver.js:69
sessionDbId = await PracticeSession.create({
  configSnapshot: practiceStore.session.configSnapshot,  // ← 这是 reactive Proxy 吗？
  profileSnapshot: snapshot,                              // ← 若 snapshot 之前存过 store 也是 Proxy
})

// PracticeSession.js:36
return await DB.practiceSessions.add({
  config: configSnapshot || null,      // ← IndexedDB 遇到 Proxy → DataCloneError
  profileSnapshot: profileSnapshot || null,
})
```

**IndexedDB 的 structured clone 算法无法序列化 Proxy 对象。**

同样风险存在于：
- `practiceStore.session.configSnapshot` ← 从 `Generate.vue` 存进来的 `toRaw(unref(formData))`，但赋值给 Pinia 后又被 reactive 包裹
- `practiceStore.session._pendingProfileSnapshot` ← `dbProfile.snapshot()` 刚创建时是 plain object，赋值给 Pinia 后变成 Proxy

### 嫌疑 2（中）: Answer 实例上的 Map/getter-only 属性残留

如果 `Answer.save()` 路径 (line 199-201) 遇到 Answer 实例时走 `toJSON()`，`toJSON()` 返回所有 primitive。但若有以下情况可能出问题：

- `toJSON()` 返回的字段中 `undefined` 存在于对象上（IDB 不同浏览器对 undefined 行为不一致）
- 但 `Answer.toJSON()` + `Question.toJSON()` 的所有字段都有值（skeleton 有默认值）

**可能性较低。**

### 嫌疑 3（低）: 原生 `Map` 实例流入 IndexedDB

`Profile.masteryMap` 是 `Map` 实例。虽然 Chrome ≥ 60 支持 Map 的 structured clone，但若：
- 某路径将 Profile 实例本身或 `masteryMap` 完整传给 `DB.*.add()`
- 或 `_rawAnswers` 包含 Answer 实例（非 plain object）→ 其 getter-only 属性被 structured clone 尝试序列化 → 触发 DataCloneError

### 嫌疑 4（中）: Dexie mapToClass + getter 交互

`DB.answers.mapToClass(Answer)` 在 databaseInit.js 只定义了 Answer **骨架**（不含 domain getter）。但当读出来的行通过 `mapToClass` 自动实例化为骨架 Answer 后，再通过 `DB.answers.put()` 写回去——Dexie 内部 serialize 的是该实例的 own properties。如果骨架字段和输入字段有冲突（如 `isCorrect`、`attemptCount` 等 getter-only 字段被意外设为 own property），可能干扰。

但 write 路径不经过 mapToClass，所以此嫌疑低。

---

## 调查步骤

### Step 1: 确认 reactive proxy 泄漏（核心嫌疑）

在 **3 个写入点各加一段 defensive clone**，看 DataCloneError 是否消失：

1. `PracticeSession.create()` 内部，`DB.practiceSessions.add()` 调用前：

```js
// PracticeSession.js:36 附近
const safe = JSON.parse(JSON.stringify({
  studentId, practiceSessionId,
  config: configSnapshot || null,
  profileSnapshot: profileSnapshot || null,
  evaluations: evaluations || null,
  completed: completed === true,
  createdAt: now, synced: 0, updatedAt: now,
}))
return await DB.practiceSessions.add(safe)
```

2. `Answer.save()` 内部，`DB.answers.put()` 调用前：

```js
// Answer.js:213 附近
return await DB.answers.put(JSON.parse(JSON.stringify(plain)))
```

3. `Question.save()` 内部，`DB.questions.add/update` 调用前（同模式）。

**预期：** 如 DataCloneError 消失，说明确认了 reactive proxy 泄漏。

### Step 2: 缩小范围——哪个字段是元凶

在 `PracticeSession.create()` 逐一用 `structuredClone/try-catch` 测试每个字段：

- `configSnapshot` 单独 clone
- `profileSnapshot` 单独 clone
- `evaluations`（字符串，不可能有问题）
- 看哪个字段 serialization 失败

### Step 3: 根因修复

根据 Step 2 结果，选择修复方式：

**方案 A（推荐）：保存进 Pinia 时深拷贝**

```js
// stores/practice.js setConfigSnapshot
setConfigSnapshot(config) {
  this.session.configSnapshot = JSON.parse(JSON.stringify(config))
}
```

同理在 `_pendingProfileSnapshot` 写入处深拷贝：
```js
// useAdaptiveSession.js:138
practiceStore.session._pendingProfileSnapshot = JSON.parse(
  JSON.stringify(dbProfile.snapshot())
)
```

**方案 B：DB 写入前深拷贝（防护更广）**

在 `PracticeSession.create()` 和 `Answer.save()` 封装统一的 `safeClone(val)` 工具：

```js
function safeClone(val) {
  try { return JSON.parse(JSON.stringify(val)) } catch { return val }
}
```

**方案 C（强力但多改）：在 Pinia action 入口对所有传入对象深拷贝**

对整个 Pinia state 的 `session` 对象加一层 `toRaw()` 守卫——但改量大，不推荐。

### Step 4: 验证

1. 手动在 DevTools 中模拟快速答题（每 200ms 一题，共 10+ 题）
2. 检查 console 无 `DataCloneError` 或 `DOMException` #25
3. 检查 `practiceSessions` 表和 `answers` 表数据完整（无 null entry，无异常）
4. 走一遍完整自适应流程：诊断 → 练习 → 多组 → 结束

---

## 改动范围

| 文件 | 改动 | 风险 |
|------|------|------|
| `src/services/PracticeSession.js` | `create()` 内对 `configSnapshot`/`profileSnapshot` 深拷贝 | 低——只影响写入路径 |
| `src/services/Answer.js` | `save()` 内对 `plain` 加 `JSON.parse(JSON.stringify())` 二次保险 | 极低——已有 JSON round-trip 逻辑 |
| OR `src/stores/practice.js` | `setConfigSnapshot` 内深拷贝 + 写入 `_pendingProfileSnapshot` 处深拷贝 | 稍高——影响 store 数据流 |

**推荐方案 A**：源头防治+写入防护双重保险。

---

## 开放问题

1. 确认是否只在 Chrome 中复现？Firefox/Safari 对 structured clone 中 Proxy 的行为是否一致？
2. `toRaw(unref(formData))` 产生的 `formulaList` 嵌套数组——`toRaw` 是浅层还是深层？若有深层 reactive，从 Pinia 读回来时仍是 Proxy。
3. 旧的 `sessionPersistence.js`（已删除）是否有同类的序列化处理？早期版本是否有同样的 try/catch 包装了 DataCloneError？
