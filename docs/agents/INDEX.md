# Agent Query Index

只读取与当前任务直接相关的文档。

| 任务类型             | 必读                                            | 按需读取                                 |
| -------------------- | ----------------------------------------------- | ---------------------------------------- |
| 理解整体架构         | `docs/architecture/overview.md`                 | `docs/architecture/runtime-flow.md`      |
| 修改战斗 Tick 或状态 | `docs/architecture/battle-simulation.md`        | `docs/quality/determinism.md`            |
| React/Phaser 通信    | `docs/architecture/app-game-bridge.md`          | `docs/ui/portrait-layout.md`             |
| 1080×1920 适配       | `docs/ui/portrait-layout.md`                    | `docs/quality/testing.md`                |
| 数据 Schema/校验     | `docs/data/content-pipeline.md`                 | `src/content/AGENTS.md`                  |
| 枪械/防御塔技能系统  | `docs/architecture/combat-skill-system-plan.md` | `docs/architecture/battle-simulation.md` |
| 绿境壁垒内容/玩法    | `docs/requirements/README.md`                   | 对应分册与研究留档                       |
| 测试或 Bug 复现      | `docs/quality/testing.md`                       | `docs/quality/determinism.md`            |
| 静态发行包/部署      | `docs/workflows/static-package-release.md`      | `docs/quality/testing.md`                |
| 大型改动             | `docs/workflows/execution-plans.md`             | `docs/adr/README.md`                     |

## 查询规则

1. 先读“必读”。
2. 只有接口、规则或背景不清楚时才读“按需读取”。
3. 文档与代码冲突时检查测试和最近 ADR，不猜测。
4. 长期系统约束写入最接近的专题文档；只有每次任务都必须知道的规则才进入根 `AGENTS.md`。
