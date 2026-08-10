# Portrait Tower Defense — Agent Guidance

## Project

- 1080×1920 竖屏路径塔防 WebApp。
- 技术栈：Phaser 4 + TypeScript + Vite；React 只负责应用外壳和复杂面板。
- 运行时内容使用经 Zod 校验的 JSON。
- 文档、注释、UI 与报告默认使用中文。

## Non-negotiable boundaries

- `src/game/simulation` 不得导入 Phaser、React、DOM API 或浏览器布局状态。
- `src/game/presentation` 只能读取快照/事件，不得修改战斗真实状态。
- `BattleScene` 只装配模块，不放具体塔、敌人或技能规则。
- 所有玩家操作通过类型化 Command 进入 Simulation。
- Simulation 禁止使用 `Math.random()`，战斗随机数必须来自可复现 seed。
- 塔、敌人、波次、地图、状态和升级必须数据驱动并通过 Schema 校验。
- 不得通过放宽 TypeScript、lint、数据校验或测试来让改动通过。

## Progressive disclosure

- 修改前先打开 `docs/agents/INDEX.md`，只读取任务对应文档。
- 修改含局部 `AGENTS.md` 的目录前，先读取该文件。
- 跨模块、规则、Schema 或公共接口变更先更新 `PLANS.md`。

## Required verification

- 逻辑/数据改动：先运行最近测试，再运行 `npm run check`。
- 视觉/输入/布局改动：额外运行 `npm run test:e2e` 并检查竖屏截图。
- 完成报告必须列出实际命令与结果。

## Definition of done

- 模块边界未被破坏。
- 新行为有测试，或说明不适合自动测试的原因。
- 数据与引用校验通过。
- 架构契约变化已同步文档或 ADR。
