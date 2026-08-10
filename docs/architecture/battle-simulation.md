# Battle Simulation

## 固定时钟

- 固定步长：`1000 / 30 ms`。
- 单次渲染帧最多追赶 8 个逻辑帧，真实 `delta` 最大按 250 ms 计入。
- 倍速通过每个固定帧执行 0/1/1.5/2/3 个逻辑步实现；1.5 倍速由固定 Tick 累积器交替执行 1/2 个逻辑步，暂停仍消费 Command，确保可恢复。

## 当前系统顺序

1. Command 处理。
2. 波次倒计时、刷怪组与同屏上限调度。
3. 路径移动、抵达城墙和城墙攻击。
4. 技能激活与索敌；按技能 Definition 创建 Cast 和发射序列。
5. 弹道/延迟定点、范围与周期区域结算。
6. 减速、抓取控制和统一伤害队列结算。
7. Buff 阈值触发、属性修正与到期清理。
8. 普通怪全局击杀计数、等级阈值、三选一暂停与胜负。
9. Cleanup。

新增系统必须明确插入位置并用测试锁定顺序。

## 状态与接口

- `BattleWorld` 持有敌人、防御塔、塔基、城墙、波次、枪械、词条、时钟、速度、seed、命令队列和事件队列。
- Campaign 只在 `countdown`、`active`、`victory`、`defeat` 四种阶段间转换。刷怪事件使用战斗开始后的全局时间轴，允许不同来源波次同时调度；三选一由 `pendingAffixIds` 表示，出现时将逻辑速度置为 `0`，选择后恢复出现前速度。
- 战斗伤害先写入 `DamageIntent`，不允许塔或枪械直接扣除敌人 HP；死亡结算只将普通怪击杀计入局内升级。
- 本项目没有护甲、魔抗或波次减伤倍率；敌人强度只来自基础属性、波次生命/攻击倍率、状态抗性和数据驱动 Buff。
- Buff 由独立内容目录定义触发、施法者/接受者目标、持续时间、叠加规则和属性修正；Simulation 在固定 Tick 内维护生效与到期，表现层只读取结果。
- `BattleCommand` 是允许的外部写入口。
- 枪械和塔只提供 `attackPower + skillIds`；索敌、弹道、范围、持续伤害和控制均由独立技能模块组合。
- `SkillSystem` 不按具体技能 ID 分支；技能目录通过 `SkillDefinitionSchema` 校验所有模块组合和跨表引用。
- `BattleSnapshot` 与 `BattleSummary` 是只读输出。
- Domain Event 只描述已发生事实，不能反向承担规则；`projectileLaunched.travelMs` 和 `trajectory` 只供表现层同步飞行表现，`delayedPositionLocked` 供延迟定点技能显示锁定位置预警，`damageApplied` 供表现层做受击闪白和伤害飘字。

## 禁止项

不得使用 `Math.random()`、`Date.now()`、Tween 进度或 Phaser EventEmitter 决定战斗状态。
