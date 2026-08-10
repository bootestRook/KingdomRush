# Kingdom Rush Alliance 技术参考留档

## 研究范围

本地参考目录：`F:\GameResearch\KingdomRushAlliance_Extracted`，版本 `kr5-desktop-7.00.62`。该工程来自 LÖVE + LuaJIT，不是 Unity。本文只提炼可迁移的工程思想，不复制代码、数值或资源。

## 可采用的思想

### 固定系统顺序

参考工程在 `decompiled_source/all/game.lua:52-76` 明确列出 simulation systems：关卡、波次、事件、实体脚本、计时、生命、经验、终点和升级等按固定顺序执行。当前项目应保留同样的“系统顺序显式化”原则，但使用纯 TypeScript System，不使用 Lua 协程。

### 模板与实例分离

参考工程使用模板继承和组件默认值：模板只定义静态配置，实体实例保存运行状态。当前项目对应为：Zod JSON Definition + BattleState Entity。禁止把 HP、技能或塔型特例硬编码进 Scene。

### 波次是命令/刷怪组

参考工程波次支持 `creep/max/interval/interval_next/path/fixed_sub_path/delay`，TSV 还支持 `wave/spawn/event/signal/wait`。其波次系统会在单个刷怪项内等待 `interval` 后再生成下一只，并在刷怪项之间等待 `interval_next`；不会在同一个更新 Tick 内把整项怪物压到同一出生点。当前项目首版不实现通用脚本语言，只保留实际需要的：敌人、数量、阵列、每批数量、批内间隔、批间间隔、启动延迟、路径策略和子路策略。

### 路径与自由寻路分离

参考工程的道路敌人使用预采样路径节点和 3 条平行子路；A* 只用于英雄、士兵等自由移动单位。当前项目首版只有道路敌人，因此只实现 Catmull-Rom 路径采样和 3 子路，不引入 A*、NavMesh 或 terrain grid。

### 伤害集中结算

参考工程的攻击只创建 damage 记录，由 health system 统一处理死亡和击杀追踪。当前项目使用 DamageIntent/队列集中结算，避免每个塔自行修改敌人 HP；本项目不引入护甲或魔抗。

### 复杂能力单独处理

参考工程普通敌人复用基础行为，Boss、召唤、变形和阶段切换使用专属 handler。当前项目首版只为精英/Boss保留能力 ID；真正需要特殊状态机时新增对应 System/handler，不把分支塞进通用移动系统。

## 明确不采用

- Lua 模板深拷贝继承：改用显式 JSON 组合和稳定 ID。
- 每实体 Lua 协程：改用固定 Tick System 和明确状态字段。
- 以 frame 为单位的波次间隔：当前 JSON 统一使用秒。
- `math.random()` 选择子路：改用 seed RNG。
- 英雄/士兵 A*、阻挡槽位、动态地形和关卡脚本语言：不在当前范围。
- 参考工程的任何美术、声音、文案、源码或原始数值。

## 证据索引

- 架构：`analysis/代码架构与逻辑.md`
- 配置：`analysis/数据配置.md`
- 路径：`analysis/寻路与路径.md`
- 敌人：`analysis/敌人AI.md`
- 塔与特效：`analysis/防御塔资源与特效.md`
- 系统顺序：`decompiled_source/all/game.lua:52-76`
- 波次运行：`decompiled_source/all/systems.lua:1048-1140`
- 波次字段样本：`data_tables/readable_lua/kr5/data/waves/level01_waves_campaign.lua`
- 组件：`decompiled_source/all/components.lua`
- 数据索引：`data_tables/extracted/wave_spawns.csv`、`path_nodes.csv`、`unit_balance_direct_values.csv`

参考目录版权属于原权利人，只用于本地研究和架构比较，不进入本项目发布物。
