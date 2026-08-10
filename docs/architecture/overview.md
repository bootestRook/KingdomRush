# 总体架构

## 目的

隔离战斗真相、游戏表现和 WebApp 界面，避免 `BattleScene` 与 React 状态承载逐帧规则。

## 边界

- `src/game/simulation`：唯一权威战斗状态，纯 TypeScript，可脱离浏览器测试。
- `src/game/presentation`：把只读快照渲染为 Phaser 对象。
- `src/game/scenes`：生命周期和模块装配，不实现具体规则。
- `src/game/bridge`：类型化 Command 下行，低频摘要上行。
- `src/app`：React 外壳、局外页面与复杂面板。
- `src/content`：Schema 和运行时加载；根 `content` 存放策划 JSON。

## 数据流

```text
React/Phaser 输入 → Command → BattleWorld → Snapshot/Domain Event
                                      ├→ Phaser Presentation
                                      └→ GameBridge → React 低频摘要
```

## 不变量

- 表现不决定战斗结果。
- 所有战斗写入先经过 Command。
- Simulation 不依赖 Phaser、React、DOM、真实帧率与系统随机数。
- 内容文件在进入运行时前通过 Zod 校验。

## 验证方式

运行 `npm run check`；视觉或输入变更再运行 `npm run test:e2e`。
