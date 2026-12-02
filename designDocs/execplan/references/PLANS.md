# ExecPlan 方法论（PSM 适配版）

> **来源**：本方法论源自 [OpenAI Cookbook · Codex Execution Plans](https://cookbook.openai.com/articles/codex_exec_plans)，由 [tiann/execplan-skill](https://github.com/tiann/execplan-skill) 移植到 Agent Skills 格式。
>
> **本副本**：针对 PrimarySchoolMathematics（PSM）项目做了如下适配：
> - 路径全部用 PSM 真实目录（`src/services/`、`src/composables/`、`test/` 等）
> - Skeleton 示例从 Rust trait 改为 Vue 3 composable / Pinia store 风格
> - Validation 段加入"浏览器实测 + dev server 8080 + `__psm_debug.answerN`"等 PSM 工作流
> - 触发条件呼应 V→C→S→U→M 分层与继承链调整

---

## 如何使用本文件

**写计划时**：严格按 PLANS.md 的方法论与骨架执行。若上下文丢失，重新通读本文件。

**执行计划时**：不要向用户索要"下一步"。直接推进到下一个里程碑。每个停顿点都要在 Progress 段记录。决策要进 Decision Log。

**讨论计划时**：决策必须落到文档里。仅靠口头/记忆不算数。

**研究设计时**：对需求或未知项做"原型里程碑"（toy implementation / spike）来验证可行性。

---

## Requirements（不可妥协）

1. **完全自包含（self-contained）**：新人只能看当前代码树 + 这份 ExecPlan 文件就能上手，没有"之前的记忆"和"外部上下文"。
2. **活文档（living document）**：进展中持续更新，发现新东西就改，每次修订都保持自包含。
3. **零基础可执行**：完全没接触过本仓库的人也能照着做完。
4. **产出可观察行为**：不是"加了 struct"就完事，要让用户能跑、能看、能验证功能真的生效。
5. **每个术语就地解释**：用了"daemon"、"middleware"、"RPC gateway"等术语必须立刻用大白话解释一次。

**Purpose/intent 先行**：开篇先用几句话讲清楚为什么这事重要——做完之后用户能做什么以前做不了的，怎么看见它在工作。然后才进入具体步骤。

执行者能力范围：能列文件、读文件、搜索、跑项目、跑测试。**不知道任何先验上下文**——别假设它记得前面里程碑。重复写任何你依赖的假设。不要指向外部博客/文档，所需知识必须用你自己的话写进计划里。

---

## Formatting

每个 ExecPlan **必须是单个 `md` 围栏代码块**（三反引号开头和结尾）。**不要在里面再嵌套三反引号**——需要展示命令、diff、代码时，用缩进块。段落、列表都用两层换行隔开。

如果 ExecPlan 是单独的 `.md` 文件，文件内容就是这份 ExecPlan 本身，可以省略三反引号。

**散文优先**。句子 > 列表。除非简洁到不用列表会模糊含义，否则不要用 checklist/表格。checklist 只允许出现在 Progress 段（且必须用）。

---

## Guidelines

- **自包含 + 大白话是底线**。引入非常用英语词（"daemon"、"middleware"、"filter graph"）立即用大白话定义，并指明本仓库里的对应文件/命令。不要说"如前所述"、"按架构文档"。重复要解释的东西。
- **避开常见失败模式**。不依赖未定义术语。不把"特性字面定义"写得过窄导致代码编译了但啥也没做。不把关键决策甩给读者。有歧义就在计划里自己解释并说明为什么这么选。宁可过度解释用户可见效果，也不要欠描述实现细节。
- **用可观察结果锚定计划**。说清楚"完成后用户能做什么"+"跑什么命令"+"看到什么输出"。验收用**人类可验证的行为**（"启动 server 后访问 http://localhost:8080/health 返回 HTTP 200 body OK"），不用"加了 HealthCheck struct"。如果是内部改动，说明怎么证明它的影响（例如：跑测试，变更前 fail / 变更后 pass；或演示一个用到新行为的端到端场景）。
- **明确指明仓库上下文**。文件用仓库根相对路径，函数/模块用确切签名，新文件写明创建位置。跨多区域改动加一段简短 orientation 段说明它们怎么组合。命令给完整工作目录和命令行。环境依赖说清假设，必要时给备选方案。
- **可幂等、可安全**。步骤要能多次跑不破坏状态。如果某步会中途失败，写明重试或适配方式。破坏性操作（迁移/删除）必须写明备份或回退路径。**优先 additive（加新代码不删旧的），测试通过后再减去旧代码**——这是 PSM 重构的常用模式。
- **Validation 不是可选项**。计划必须包含"跑测试 / 启动系统 / 看到有用输出"的步骤和预期。新增功能/能力要写全面测试。给出预期输出和错误信息让新手能区分成败。**PSM 特别要求**：UI 改动必须用浏览器实测（`yarn dev` 起 8080 端口，`window.__psm_debug.answerN(4, true)` 快速测一题，再 console 查错误），不能只跑单测。
- **保留证据**。终端输出、short diff、log 用缩进块包在单个围栏里。补丁优先选 file-scoped diff 或可重现的小片段，而不是大段粘贴。

---

## Milestones

里程碑是叙事，不是官僚。分阶段时，每个里程碑开头写一段话讲：
- **scope**：本里程碑覆盖什么
- **新增物**：结束时什么**之前不存在现在存在**
- **运行命令**：跑什么
- **验收**：期望观察到什么

让里程碑读起来像故事：目标 → 干活 → 结果 → 证据。Progress 和 Milestone 都要有，不要混。绝不为了"省事"省略里程碑里可能对后续实现关键的细节。

每个里程碑**必须独立可验证**、**逐步推进**整体目标。

---

## Living plans & design decisions

- ExecPlan 是活文档。关键设计决策落地时，**同时记录决策和当时的思考**到 Decision Log。
- ExecPlan 必须有并维护四个常驻段：**Progress**、**Surprises & Discoveries**、**Decision Log**、**Outcomes & Retrospective**。不可选。
- 遇到 optimizer 行为、性能取舍、意外 bug、反向/unapply 语义——写到 Surprises & Discoveries 段，配简短证据（测试输出最佳）。
- 中途改方向要在 Decision Log 写明原因，Progress 段反映影响。计划既是你的 checklist，更是下个接手人的指南。
- 主要任务或整个计划完成时，写 Outcomes & Retrospective 总结：达成了什么、还差什么、教训。

---

## Prototyping milestones & parallel implementations

大型改动前**强烈建议**加显式的原型里程碑。例如：给某个依赖加底层算子验证可行性，或在两个组合顺序间实测 optimizer 效果。原型要 additive、可测试、明确标注 "prototyping"，写明怎么跑、怎么观察、怎么晋升/丢弃。

**优先 additive 改动再 subtraction**——保持测试通过。迁移场景下并行实现（保留旧路径 + 新适配器）可以降低风险，描述怎么验证两条路径都通、怎么用测试安全下线其中一条。多个新库/新特性时，考虑用 spike **独立**验证每个外部库按预期工作，不互相耦合。

---

## Skeleton of a Good ExecPlan

以下是**直接复制可用**的骨架。改 `<...>` 占位符即可。

````md
# <简短、动作导向的描述>

This ExecPlan is a living document. The sections `Progress`, `Surprises & Discoveries`, `Decision Log`, and `Outcomes & Retrospective` must be kept up to date as work proceeds.

如果 PLANS.md 在仓库里已 check in，从仓库根引用路径并注明本计划必须按 PLANS.md 维护。

## Purpose / Big Picture

用几句话解释这次改动完成后**用户能做什么以前做不了的**，以及**怎么看见它在工作**。说明你将启用的用户可见行为。

## Progress

用 checkbox 列表汇总细粒度步骤。**每个停顿点都要记录**，即使要把半成品拆成"完成部分 + 剩余部分"两条。本段必须始终反映真实当前状态。

- [x] (2026-06-13 14:00Z) 已完成的例子。
- [ ] 未完成的例子。
- [ ] 半成品例子（已完成：X；剩余：Y）。

时间戳用 UTC+8 测量进度速率。

## Surprises & Discoveries

记录实现中发现的意外行为、bug、优化、洞察。给精炼证据。

- Observation: …
  Evidence: …

## Decision Log

按下面格式记录每个决策：

- Decision: …
  Rationale: …
  Date/Author: …

## Outcomes & Retrospective

在主要里程碑或完成时总结：达成了什么、还差什么、教训。对照最初目的看结果。

## Context and Orientation

把当前与本任务相关的状态讲清楚，假设读者啥都不知道。**用 PSM 仓库根相对路径**指明关键文件和模块。定义任何不显然的术语。不要指"之前的计划"。

涉及架构层时引用 [designDocs/ARCHITECTURE.md](../../designDocs/ARCHITECTURE.md) 的 V→C→S→U→M 分层规则。涉及产品决策时引用 [DESIGN.md](../../DESIGN.md)。

## Plan of Work

用散文描述编辑/新增的顺序。每个改动要指明：
- **文件位置**：仓库根相对路径 + 函数/模块名
- **改什么**：插入/替换/删除的内容描述
- **为什么**：动机一句话

具体且最小化。**优先 additive 改动**（先加新代码不删旧的），测试通过后再做减法。

## Concrete Steps

给出确切命令和工作目录。命令有输出时贴一段预期片段便于对比。**本段在推进过程中必须更新**。

```bash
# 工作目录：/home/dr/workspace/PrimarySchoolMathematics
# 跑测试
yarn vitest run

# 启动 dev server（固定 8080 端口，与 vite.config.js 一致）
yarn dev
```

预期输出片段：

    ✓ test/services/abilityProfile.test.js (5 tests) 12ms
    VITE v5.x  ready in 234 ms
      ➜  Local:   http://localhost:8080/

## Validation and Acceptance

**PSM 特别要求**——按改动类型分别验证：

### 内部逻辑改动

```bash
yarn vitest run
```

预期：新增测试 fail before / pass after，已有测试不退步。

### UI 改动（强制浏览器实测）

1. 启动 dev server：`yarn dev`（端口 8080，卡死就 kill 旧进程再重启，**不换端口**）
2. 浏览器打开 http://localhost:8080/
3. 操作目标功能路径
4. 用 `window.__psm_debug.answerN(4, true)` 快速跑几道题验证
5. 查 console 必须**零错误**（[AGENTS.md](../../AGENTS.md) 硬性要求）

写明"用户在浏览器里具体做什么能验证功能生效"。

### 跨层改动（V→C→S→U→M）

按 [designDocs/ARCHITECTURE.md](../../designDocs/ARCHITECTURE.md) 第 1.2 节"跨层规则"自检：
- V 不直接 import `database` 或 `services/*` ✓
- M 只放字段，不做业务变换 ✓
- S 不引 V ✓
- U/M 不引 S ✓

## Idempotence and Recovery

步骤要能反复跑不破坏状态。有破坏性的步骤写明回滚/重试路径。完成后环境保持干净。

迁移或删除操作的回退示例：
```bash
# 备份
cp src/services/foo.js src/services/foo.js.bak

# 出错时回滚
mv src/services/foo.js.bak src/services/foo.js
```

## Artifacts and Notes

重要的终端输出、diff、片段用缩进块收录。精炼且聚焦于"证明成功"。

    +   static async load(studentId = 'default') {
    +     const rows = await Answer.getAllByStudent(studentId)
    +     const masteryMap = Answer.computeMastery(rows)
    +     return new Profile({ ..., masteryMap })
    +   }

## Interfaces and Dependencies

明确指明要用的库、模块、服务及理由。规定结束前必须存在的类型、trait/interface、函数签名。**用稳定命名和路径**（`src/services/abilityProfile.js` 里的 `Profile` 类），避免"see PR #42"这类脆弱引用。

示例（PSM 风格）：

在 `src/composables/usePractice.js` 定义：

    export function usePractice() {
      const session = ref(null)
      const currentQuestion = ref(null)

      async function startSession(config) {
        // 调用 services/ 下方法，不直接触 database
      }

      async function submitAnswer(answer) {
        // 经 Profile.recordAnswer() 唯一写入口
      }

      return { session, currentQuestion, startSession, submitAnswer }
    }

在 `src/stores/practice.js`（Pinia）定义：

    export const usePracticeStore = defineStore('practice', () => {
      const session = ref(null)
      const stats = ref({ correct: 0, total: 0 })
      // 只放字段，不放业务规则
      return { session, stats }
    })
````

---

**如果按上述指引做，一个无状态的 agent（或人类新手）就能从顶到底读完你的 ExecPlan 产出可观察的工作结果。这就是标尺：SELF-CONTAINED, SELF-SUFFICIENT, NOVICE-GUIDING, OUTCOME-FOCUSED。**

修订计划时，确保你的改动在所有段（含活文档段）都反映出来，并在文档末尾写一条变更说明记录"改了什么 + 为什么"。
