# 范围与技术架构

## 目标

在当前工程底座内重建“绿境壁垒”20 波竖屏路径塔防：双路线、12 个塔基、城墙防守、玩家自动枪械、4 种防御塔、每波升级一次、局内三选一、精英波和最终 Boss。

## 原型现状

`F:\testProject` 使用 Three.js + 原生 DOM：战斗状态、规则、渲染、输入和 UI 集中在 `src/main.js`。逻辑依赖真实帧间隔和 `Math.random()`，没有 TypeScript、Schema、固定 Tick 或自动化测试。资源与玩法可复用，代码结构不复用。

## 目标数据流

```text
React/Phaser Input
       ↓ Typed Command
BattleWorld（唯一权威状态，30 Tick/s）
       ↓ Snapshot + Domain Event
       ├─ Phaser Presentation
       └─ GameBridge → React HUD / Modal
```

## 模块职责

- `src/game/simulation`：波次、出怪、移动、索敌、攻击、伤害、状态、经验、升级、城墙、胜负。
- `src/game/presentation`：地图、精灵、血条、弹道、范围圈、命中特效和对象生命周期。
- `src/game/scenes`：只装配 World、Runner、Presenter、输入适配器和 Bridge。
- `src/game/bridge`：类型化 Command 下行；低频、只读 UI Model 上行。
- `src/app`：HUD、建造、升级、暂停、失败和胜利面板。
- `src/content`：Schema、加载和交叉引用校验；根 `content` 保存运行时 JSON。

## 不变量

- Simulation 禁止导入 Phaser、React、DOM 或浏览器布局状态。
- 表现层只读取 Snapshot/Event，不修改战斗真实状态。
- 所有玩家操作通过类型化 Command。
- Simulation 禁止 `Math.random()`；规则随机只使用 seed RNG。
- `BattleScene` 不承载具体塔、敌人、技能或波次规则。
- 内容 ID 稳定；显示名变化不得修改 ID。

## 范围外

- 局外养成、存档、账号、联网、商店、付费、音频和地图编辑器。
- 英雄自由移动、士兵阻挡、A* 网格寻路。
- 复制《Kingdom Rush Alliance》的代码、数值或资源。
- 原型中未被调用的 Three.js 程序化道路、水体、森林和桥梁代码。
