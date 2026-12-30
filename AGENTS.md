# Agent Rules — PrimarySchoolMathematics

## 浏览器实测
修改完 UI 相关问题后，必须用浏览器实测验证，不能想当然推给用户测。
- window.__psm_debug.answerN(4, true) 提供了快速测试工具
- 启动 dev server → 打开页面 → 操作验证 → 检查控制台错误
- 确认无误后再提交

## Dev Server 管理
- 固定使用端口 8080（与 vite.config.js 一致）
- 卡死就 kill 旧进程，重启新的
- 不要来回去换端口

## 继承与封装
- 时刻记住 Question → Answer → WrongAnswer 三大类继承关系，从适当的祖先节点添加成员函数/变量
- services 里已有的类，能封装到类的要封装
- 每一次修改，都是理顺业务逻辑的机会
- 时刻遵循构架文档 ARCHITECTURE.md
- 功能设计遵循设计哲学 DESIGN.md

## 构建与发布
- 唯一源码：x1tablet `~/workspace/PrimarySchoolMathematics`；不要在 dewfor / fa 保留源码副本。
- 不再使用 Docker / docker-compose 部署（PSM 容器与 compose/dockers 已删除）。
- 构建只在 x1tablet 宿主机跑 `node node_modules/vite/bin/vite.js build --base=/math/`（有 npm 时等价 `npm run build:math`）；dewfor 内存小，禁止在 dewfor 构建。
- 发布用 `bash scripts/deploy-psm.sh`（`scripts/deploy-psm.sh` 用 node 直调 vitest/vite，不依赖 npm/容器）：测试 → 构建 → rsync 静态产物到 dewfor 与 fa 的 `/home/dr/workspace/amberHomework/math` → 停止本仓库 dev server。
- 开发/验证完成后及时关闭 dev server；清理临时文件、旧备份和构建垃圾。
- 细节见 readme.md「开发、构建与发布（当前流程）」。
- 项目技能在 `.hermes/skills/primary-school-mathematics/`，随仓库维护，不发布到 MCP。
