# 内容数据管线

## 权威链路

```text
XLSX 策划镜像 → 人工审核/同步 → content/*.json → Zod Schema → 运行时只读 Definition
```

`scripts/validate-content.ts` 与运行时 loader 复用 `src/content/schemas`，避免构建校验和线上规则分叉。

XLSX 不进入运行时，也不是构建输入。JSON 是可审查、可 diff、可校验的运行时权威源；修改 XLSX 后必须同步 JSON 并运行内容校验。

## 目录契约

- `content/maps`：设计尺寸、路径折线与建塔点。
- `content/enemies`：敌人基础属性、攻击、经验、生命倍率规则、表现和 Buff ID。
- `content/buffs`：Buff 触发条件、施加目标、持续时间、叠加规则和属性修正。
- `content/weapons`：玩家枪械所有者属性和技能引用。
- `content/towers`：五座防御塔所有者属性和技能引用。
- `content/skills`：索敌、发射序列、弹道、范围、伤害、状态、周期区域和控制模块。
- `content/waves`：刷怪阵列、20 波配置、全局触发时间、逐事件生命系数、出怪口、倍率和普通怪数量驱动的升级目标。
- `content/affixes`：局内三选一词条池、前置、权重和效果。
- `content/statuses`：技能词条触发的状态、持续时间、重施加策略和状态效果。

防御塔 `presentation` 必须提供 `texture`、4 帧 `actionTextures` 和 `icon`。塔帧由表现层在 `skillActivated` 事件驱动下播放 Q 弹攻击动作；枪械与加特林的 `projectileKey` 可直接引用细长弹道 PNG，仍由 Phaser 预加载，不进入 Simulation。

地图路径的 `laneOffsets` 是运行时横向车道来源；刷怪系统在固定 seed 下根据全局出怪序号追加少量路径起始距离偏移，表现层不自行改写导航路径。

波次刷怪组的 `spawnGate` 固定绑定出怪口：`1` 使用 `route.left`，`2` 使用 `route.right`；它不再根据全局出怪序号交替或拆分路径。

敌人的 `presentation.animationSet` 必须引用已登记的运行时序列帧资源；`texture` 指向该动画集的正面移动首帧，用于内容引用校验和静态预览。

ID 使用稳定命名空间；显示名称变化不得改 ID。校验脚本同时检查跨表引用、波次连续性、普通怪数量和 20 级封顶规则。
