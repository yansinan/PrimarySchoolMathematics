---
name: execplan
description: When working on complex features, significant refactors, or multi-file changes in PrimarySchoolMathematics, write and follow an ExecPlan from design to implementation.
---

按 `references/PLANS.md` 的方法论创建并执行 ExecPlan。

1. **先读 [PLANS.md](references/PLANS.md)** —— 包含方法论、要求、骨架模板
2. **严格按 PLANS.md 的过程和骨架执行**

## 何时触发

- 跨多文件的重构
- 涉及 V→C→S→U→M 多层的设计变更
- 跨多个组件 / 服务 / store 的新功能
- 涉及继承链调整（Question / Answer / WrongAnswer / Profile / PracticeSession）
- 用户明确说"做个计划"或"先规划再动手"
- 一时半会写不完的工作

## 何时不触发

- 单行 / 单函数 bug 修复
- 加新常量或新工具函数
- 改文档 / 注释 / 文案
- AGENTS.md / ARCHITECTURE.md 里有明确答案的小修小补

## 输出位置

计划文档保存到项目根 `/execplan/` 目录（与 `.hermes/plans/` 区分：前者是 living document，后者是已落地的归档）。
