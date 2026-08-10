# 枪械与防御塔技能系统开发方案

## 目标

用一条确定性的技能执行管线组合出玩家枪械和 5 座防御塔，不为枪械、加特林塔、燃油塔、冰封塔、引雷塔、量子塔分别编写专属战斗类。

本方案只定义开发边界、数据契约、系统顺序、迁移步骤和验收标准；本轮不修改战斗数值与运行时代码。

## 现状根因

当前 `WeaponDefinition`、`TowerDefinition` 和 `CombatSystem` 把索敌、弹道、范围、连锁、集束、减速和伤害压在同一组扁平字段里，存在以下问题：

- 枪械与塔重复定义相同字段，运行时又分别复制为两套 Stats。
- 每种攻击都携带无关字段，Schema 无法拒绝“直射却配置抛物延迟”等非法组合。
- `CombatSystem` 同时承担索敌、发射、飞行、范围、连锁、集束、减速与伤害结算；继续加入持续地面、延迟落雷和量子控制会变成按塔 ID 分支。
- 溅射、集束范围和伤害系数存在运行时魔法默认值，内容表不是唯一真相。
- 当前伤害是绝对值，不能直接表达“攻击力的 30% / 180%”。
- 敌人没有空中/地面层，无法落实技能的应对类型。
- 当前自由字符串 `AffixEffect.targetField` 对模块重构不安全，路径写错时会静默失效。

## 设计边界

- Simulation 只执行固定的类型化模块，不读取 Phaser、DOM、Tween 或系统时间。
- 不建立任意脚本、任意节点图或通用行为树；只实现本批需求实际用到的模块联合类型。
- 技能 JSON 只描述行为和数值；表现资源与表现事件不能决定命中、控制或伤害结果。
- 禁止出现 `if (skillId === 'skill.tower.quantum')` 一类内容特判。
- 伤害仍先进入 `DamageIntent`，集中结算；技能模块不得直接扣 HP。
- 所有相同距离、相同优先级的目标以实体序号稳定排序；需要随机时只使用战斗 seed。

## 总体模型

枪械和塔只保留所有者属性与技能引用：

```text
Weapon / Tower Definition
├─ attackPower
├─ skillIds[]
└─ presentation

Skill Definition
├─ activation      激活、初始冷却、重复冷却
├─ targeting       索敌范围、层级、数量、优先级、锁定方式
├─ sequence        单发、齐射、持续连发、发射间隔、散射、发射点偏移
├─ delivery        瞬发、直线弹道、抛物弹道、延迟定点、自身范围
├─ area            作用中心、形状、半径和目标过滤
├─ effects[]       伤害、减速、周期区域、位移控制
└─ presentation    只读表现键，不放战斗真相
```

运行时固定经过以下管线：

```text
激活检查 → 索敌 → 锁定实体/位置 → 发射序列 → 弹道/延迟 → 范围查询
                                                     ↓
                              EffectIntent → 伤害/状态/控制结算 → 事件
```

## 模块契约

### 1. 所有者属性

| 属性          | 类型            | 规则                                            |
| ------------- | --------------- | ----------------------------------------------- |
| `attackPower` | `number > 0`    | 技能基础攻击力来源；伤害不再直接写绝对 `damage` |
| `skillIds`    | `string[]`      | 引用技能目录，加载时校验存在性和所有者类型      |
| `targetLayer` | `ground \| air` | 加到敌人定义；当前已有敌人全部迁移为 `ground`   |

单次伤害公式固定为：

```text
rawDamage = ownerRuntimeAttackPower × coefficient + flatDamage
```

`coefficient` 使用小数，30% 写 `0.3`。`penetration` 本批全部为 `0`；由于当前项目没有护甲/魔抗，它先作为受校验的伤害载荷字段保留，不引入虚假的减伤系统。

### 2. 激活与冷却 `ActivationSpec`

| 属性                 | 类型                                                 | 说明                             |
| -------------------- | ---------------------------------------------------- | -------------------------------- |
| `mode`               | `auto`                                               | 本批技能均为自动施放             |
| `initialCooldownMs`  | `integer >= 0`                                       | 入场到第一次可施放的时间         |
| `cooldownMs`         | `integer >= 0`                                       | 后续冷却                         |
| `cooldownStartsAt`   | `activation \| sequence-end \| impact \| effect-end` | 明确冷却从哪个事实开始           |
| `requiresTarget`     | `boolean`                                            | 没有合法目标时不消耗冷却         |
| `maxConcurrentCasts` | `positive integer`                                   | 防止同一技能重叠施放；本批默认 1 |

`initialCooldownMs` 与 `cooldownMs` 必须分开，避免把“首次等待”和“每轮冷却”混为一个字段。截图中除加特林、引雷明确说明冷却起点外，其余技能先采用 `activation`；内容确认后只改 JSON。

### 3. 索敌 `TargetingSpec`

| 属性                | 类型                                                              | 说明                                                              |
| ------------------- | ----------------------------------------------------------------- | ----------------------------------------------------------------- |
| `origin`            | `owner \| muzzle`                                                 | 从塔中心或枪口计算距离                                            |
| `range`             | `number \| global`                                                | 数值单位为 1080×1920 设计像素；枪械可用 `global`                  |
| `allowedLayers`     | `(ground \| air)[]`                                               | 对应“应对类型”                                                    |
| `maxTargets`        | `positive integer`                                                | 一次选中的不同实体数                                              |
| `priority`          | `frontmost \| nearest \| nearest-wall \| highest-hp \| lowest-hp` | 支持优先锁定范围内距离城墙最近的单位（当前全幅城墙按锚点 Y 距离） |
| `lockMode`          | `entity \| position \| none`                                      | 追踪实体、记录施放时位置或仅作为激活检测                          |
| `refresh`           | `once \| per-shot`                                                | 整轮共用目标，或每发重新索敌                                      |
| `excludeStatusTags` | `string[]`                                                        | 例如排除已被量子领域控制的目标                                    |

索敌范围与伤害范围严格分开。冰封塔可以在 200 像素内发现敌人后，对 210 像素范围结算；引雷塔在 1200 像素内取一个目标位置，再对该位置 180 像素结算。

### 4. 发射序列 `SequenceSpec`

使用判别联合，避免同一配置同时出现互相冲突的 `shotCount` 和 `durationMs`：

- `single`：`shotCount`、`shotIntervalMs`、`spreadDeg`。
- `duration`：`durationMs`、`shotIntervalMs`、`fireAtStart`、`spreadDeg`。

公共属性：

| 属性                   | 说明                                                 |
| ---------------------- | ---------------------------------------------------- |
| `projectilesPerShot`   | 每次发射的子弹数                                     |
| `spreadDeg`            | 齐射时以瞄准方向为中轴的总角度步进；本批默认 5°      |
| `originOffset`         | `fixed`、左右交替或 seeded-jitter；包含 X/Y 最大偏移 |
| `refreshTargetPerShot` | 每发是否重新索敌                                     |

持续模式采用半开区间 `[0, durationMs)`。加特林 10 秒、间隔 100ms、起始立即开火，严格得到 100 次发射，不产生 101 发边界歧义。

### 5. 传递方式 `DeliverySpec`

| 类型               | 必需属性                                            | 用途                     |
| ------------------ | --------------------------------------------------- | ------------------------ |
| `instant`          | 无飞行时间                                          | 冰封塔自身范围           |
| `projectile`       | `trajectory`、`speed` 或 `travelMs`、`impactPolicy` | 枪械、加特林、燃油弹     |
| `delayed-position` | `delayMs`                                           | 引雷塔记录位置后延迟落雷 |

`projectile.trajectory` 仅允许 `straight` 或 `ballistic`。Simulation 只计算命中时刻与命中规则；弧高、旋转等纯表现参数进入 `presentation`。`impactPolicy` 明确是命中实体当前位置、施放时锁定位置，还是目标死亡后取消。

### 6. 范围 `AreaSpec`

| 属性                   | 说明                                                    |
| ---------------------- | ------------------------------------------------------- |
| `center`               | `owner \| target \| locked-position \| impact-position` |
| `shape`                | 本批只实现 `circle`                                     |
| `radius`               | 设计像素，必须大于 0                                    |
| `allowedLayers`        | 范围效果自己的空中/地面过滤                             |
| `includePrimaryTarget` | 主目标是否重复包含在范围查询中                          |
| `maxTargets`           | 可选；未配置表示范围内全部合法目标                      |
| `priority`             | 超过数量上限时的稳定排序方式                            |

不在本批加入扇形、矩形、碰撞体或复杂衰减曲线。

### 7. 效果 `EffectSpec`

效果使用判别联合，一次命中可顺序产生多个 EffectIntent：

#### `damage`

- `damageType`: `physical | fire | frost | lightning | energy | true`。
- `coefficient`: 攻击力倍率。
- `flatDamage`: 默认 0。
- `penetration`: 本批为 0。
- `applyTo`: `primary | area`。

中文显示映射为物理、火、冰、电、能量、真实；保留现有 `frost`、`lightning` 机器值，减少无意义迁移。

#### `slow`

- `moveSpeedMultiplier`: 冰封塔 30% 减速写 `0.7`。
- `durationMs`: 冰封塔写 `2000`。
- `resistancePolicy`: `status-resistance`，继续复用敌人状态抗性。
- `stacking`: `strongest-refresh-duration`，避免多座冰塔产生不确定叠乘。

#### `periodic-area`

- `durationMs`、`tickIntervalMs`、`tickAtStart`。
- `area`：每次 Tick 重新查询地面区域。
- `tickEffects`：本批只允许 `damage` 和 `slow`，禁止递归生成新的周期区域。

燃油地面持续 3 秒、每秒一次定义为 `durationMs=3000`、`tickIntervalMs=1000`、`tickAtStart=false`，在 1/2/3 秒各结算一次，共 3 次。

#### `capture-control`

这是可复用的“抓取/放逐/监禁”控制模块，不是量子塔特判：

- `durationMs`: 逻辑控制总时长。
- `transitionMs`: 拉向锚点并隐藏所需的表现阶段时长。
- `anchor`: 本批为 `owner`。
- `movement`: `disabled`。
- `visibilityDuringHold`: `hidden`。
- `targetableDuringHold`: 明确是否仍可被其他技能选中。
- `saveAndRestore`: 保存并恢复 `pathId`、`routeDistance`、`laneOffset` 和位置。
- `onReleaseEffects`: 释放时执行的伤害等效果。

目标控制期间若已死亡，结束时只清理控制状态，不复活、不回放模型。多个抓取技能通过状态标签和目标过滤保证同一敌人不会重复进入领域。

## 六个技能的组合结果

| 所有者   | 模块组合                                                          | 关键参数                                                                                                                                     |
| -------- | ----------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| 枪械     | 自动激活 → 全局索敌 → 单发/齐射序列 → 直线弹道 → 单体伤害         | 首次/基础冷却 500ms；每次 1 发；连发间隔 100ms；多弹道间隔角 5°；空中/地面；物理 `0.3×攻击力`；穿透 0                                        |
| 加特林塔 | 自动激活 → 每发重新索敌 → 持续序列 → 直线弹道 → 单体伤害          | 范围 500；空中/地面；首次冷却 10000ms；持续 10000ms；每 100ms 1 发，共 100 发；发射点左右偏移；序列结束后冷却 10000ms；物理 `0.3×攻击力`     |
| 燃油塔   | 自动激活 → 地面单目标 → 单发 → 抛物弹道 → 爆炸范围伤害 + 周期区域 | 范围 180；首次/基础冷却 7500ms；1 发；序列间隔 500ms；爆炸半径 100；火焰 `1.8×攻击力`；地面区域 3000ms，每 1000ms 造成 `0.4×攻击力`，共 3 次 |
| 冰封塔   | 敌人检测 → 自身瞬发范围 → 范围伤害 + 减速                         | 检测范围 200；作用半径 210；空中/地面；首次/基础冷却 4500ms；冰 `0.8×攻击力`；移速乘 `0.7`，持续 2000ms                                      |
| 引雷塔   | 自动激活 → 锁定 1 个目标位置 → 延迟定点 → 范围伤害                | 索敌 1200；空中/地面；锁定位置后延迟 3000ms；半径 180；电 `3.0×攻击力`；落雷后进入 9000ms 冷却                                               |
| 量子塔   | 自动激活 → 最多 3 个实体 → 抓取控制 → 释放伤害并回位              | 索敌 250；空中/地面；首次/基础冷却 12000ms；总控制 5000ms；前 3000ms 完成拉取/隐藏表现；释放时能量 `1.2×攻击力`；恢复原路径状态              |

上表采用以下明确默认，实施时不写死在代码：枪械射程为 `global`；除引雷塔和加特林塔外冷却从激活开始；量子领域控制期间目标不可再次被索敌；弹速和加特林发射点偏移量由表现验收时补入内容值。

## 运行时状态

替换当前把所有能力字段塞入 `PendingHitState` 的做法，增加最小的类型化状态：

- `SkillRuntimeState`：技能阶段、首次可用时间、下一次可用时间、当前 Cast ID。
- `CastState`：所有者、技能、已锁定实体/位置、序列进度、结束时间。
- `ProjectileState`：发射与命中时刻、目标策略、命中载荷。
- `AreaState`：中心、开始/结束时间、下一 Tick 时间、范围与 Tick 效果。
- `ControlState`：目标、原路径状态、控制截止时间、恢复策略。
- `EffectIntent`：`DamageIntent`、`SlowIntent`、`ControlIntent` 的判别联合。

这些状态只保存运行时事实，Definition 始终只读；词条修改生成独立的 `SkillRuntimeStats`，不得反写内容 JSON 对象。

## 固定 Tick 系统顺序

实施后每个逻辑 Tick 固定为：

1. Command。
2. 波次调度与生成。
3. 状态到期与量子控制结束/回位。
4. 路径移动与城墙攻击；被控制目标跳过移动。
5. `SkillActivationSystem`：检查初始冷却、冷却、合法目标和并发限制。
6. `SkillTimelineSystem`：推进延迟施法和连发序列，生成 Projectile/即时 EffectIntent。
7. `ProjectileSystem`：结算到时弹道与命中位置。
8. `AreaSystem`：结算爆炸、自身范围和周期区域 Tick。
9. `EffectSystem`：稳定顺序应用减速/控制并写入 DamageIntent。
10. `DamageSystem`：统一伤害、死亡和伤害统计。
11. Buff 阈值、升级、波次完成。
12. Cleanup。

系统顺序必须由一个专门测试锁定，尤其锁定“同 Tick 控制到期后先回位再移动”和“死亡目标不会在控制结束时恢复”。

## 表现事件

Simulation 只发已发生的事实：

- `skillActivated`、`shotFired`、`projectileLaunched`、`projectileImpacted`。
- `areaCreated`、`areaTicked`、`areaExpired`。
- `controlStarted`、`controlTransitioned`、`controlEnded`。
- `damageResolved`、`statusApplied`。

事件携带 `skillId`、Cast ID、实体 ID、位置、持续时间和 `presentationKey`。Presenter 根据事件播放直线弹、抛物线、地面火焰、冰圈、落雷、拉取/隐藏/回位；Presenter 不修改敌人位置、命中目标或时间。

## 第二阶段：技能模块词条扩展

### 来源与边界

本阶段以 `核心技能、词条相关.xlsx` 的“词条”子表为策划来源，把 44 条词条同步到运行时 JSON。XLSX 仍是人工审核镜像，运行时只读取通过 Zod 和交叉引用校验的 JSON。

- “是否需要额外特效”只作为制作备注，不进入正式词条 Definition；需要表现的效果改为明确的 `presentationKey` 和事实事件。
- 保留稳定的语义化运行时 `affix.*` ID，同时增加唯一数字 `sourceId` 对应 XLSX 的词条 ID；词条目录增加 `sourceGroupId: 1001`。
- 权重 `100 / 60 / 30` 分别映射为 `common / rare / epic`，但抽取概率仍直接使用原始权重。
- `可选次数`映射为 `maxStacks`；最低等级本批统一为 2。
- 枪械、塔和技能 Definition 保持只读；不得把词条结果反写到内容对象。
- 不恢复自由字符串 `targetField`，不加入任意脚本、节点图或按词条 ID 分支。

用户已确认的规则覆盖表内旧措辞：子弹爆炸半径固定 80 像素；额外雷电优先不同目标，合法目标不足时允许重复；前置次数表示“至少 N 次”；最终单次伤害不得低于当前攻击力的 5%。

### 词条数据契约

`AffixDefinition` 将前置与效果改成类型化结构：

```text
AffixDefinition
├─ sourceId                 XLSX 词条 ID，目录内唯一
├─ requirements[]           { affixId, minStacks }，全部满足才可选
├─ excludedAffixIds[]       双向互斥
└─ effects[]
   ├─ unlock-tower
   ├─ modify-skill-number
   ├─ add-casts
   ├─ projectile-impact-area
   ├─ projectile-impact-split
   ├─ damage-status-proc
   ├─ skill-activated-projectiles
   ├─ control-periodic-damage
   ├─ control-release-area-damage
   ├─ kill-cooldown-credit
   └─ cooldown-aura
```

`modify-skill-number` 的目标不是字符串路径，而是受 Schema 限制的判别联合：

- `activation.cooldown`：直接冷却倍率或冷却回复速度。
- `targeting.range`：索敌范围倍率。
- `sequence.shotCount / projectilesPerShot / duration`：连发、齐射、持续时间。
- `delivery.penetration`：直线子弹额外穿透次数。
- `area.radius`：按技能或周期区域的稳定 effect ID 定位。
- `effect.coefficient / duration / moveSpeedMultiplier`：按稳定 effect ID 定位伤害、控制和减速。

Loader 和 `validate-content` 必须交叉校验目标技能属于词条目标所有者、effect ID 存在、模块与字段组合合法。前置校验还必须拒绝未知 ID、自引用、循环、`minStacks` 超过前置词条上限以及非双向互斥。

### 数值结算

词条不按选择顺序逐次改写当前值，而是在施法开始时由基础 Definition、目标所有者和 `affixStacks` 纯函数生成 `SkillRuntimeProfile`：

```text
伤害系数 = max(0.05, 基础系数 × (1 + 累计增伤率 - 累计减伤率))
范围/持续时间 = 基础值 × (1 + 累计倍率修正)
冷却初值 = 基础冷却 × (1 + 直接冷却修正)
每 Tick 冷却推进 = deltaMs × (1 + 固定回复速度 + 当前光环回复速度)
```

- `+60%` 多次选取按基础值加算，不使用 `1.6^N` 复利。
- `射速+10%`进入冷却回复速度，因此等价于 `基础冷却 / (1 + 射速)`。
- 冷却 `+20% / -15%`属于直接冷却修正；量子光环 `+20%冷却回复速度`属于动态推进速度。
- 数量类字段使用整数加法；设置减速强度使用 `set`，不与旧值叠乘。
- Profile 在 Cast 创建时快照到 Cast、Projectile、Area 和 Control；其中延迟定点技能在词条改变后、命中前会按当前索敌范围重新校验，超出新范围的已锁定位置取消结算并重新进入冷却。
- 词条对目标塔型的所有现存和未来新建实例生效。

为支持动态光环，`SkillRuntimeState` 从绝对 `nextReadyAtMs` 改为确定性的剩余冷却状态；暂停时不推进，倍速仍只由固定 Tick 数决定。量子光环只影响范围内友方非量子塔，不包含来源塔和其他量子塔；本计划暂定多光环不叠加、取最高值，离开范围后只停止后续加速，不回算已推进时间。

### 前置、互斥与抽取

- `requirements` 采用 AND 语义，栈数比较为 `selectedStacks >= minStacks`。
- 达到 `maxStacks` 后不再进入候选；互斥任一方已选后，另一方不再进入候选。
- 单次三选一仍保证至少一个枪械词条；未解锁全部塔型前仍保证一个塔型解锁词条。
- 权重只在当前合法候选集合内归一化，随机数继续使用战斗 seed。
- `AffixChoiceSummary` 增加 `targetKind / targetId / category / currentStacks / maxStacks`，React 和测试不再通过解析词条 ID 判断枪械、塔型或解锁目标。

### 技能状态

新增独立的技能状态目录和 `StatusDefinitionSchema`，不把技能施加状态塞进现有敌人半血 Buff 触发器。首批状态为：

| 状态            | 持续时间 | 重复施加             | 权威效果                                |
| --------------- | -------- | -------------------- | --------------------------------------- |
| `vulnerability` | 3 秒     | 刷新持续时间，不叠层 | 受到全部伤害提高 50%                    |
| `burn`          | 3 秒     | 忽略，不叠层、不刷新 | 1/2/3 秒各造成一次 10% 攻击力火属性伤害 |
| `freeze`        | 2 秒     | 忽略，不叠层、不刷新 | 禁止移动和城墙攻击，不受状态抗性        |
| `paralysis`     | 1 秒     | 忽略，不叠层、不刷新 | 禁止移动和城墙攻击，不受状态抗性        |

冻结和麻痹使用不同状态 ID，可同时存在且各自到期；任一行动禁止状态存在时敌人都不能移动或攻击。现有内容 Buff 与慢速字段先保持不变，伤害结算时把 Buff 与技能状态提供的受伤倍率统一相乘。

### 触发器与递归边界

触发器只响应 Simulation 内部已发生的类型化事实，不消费 Domain Event 反向驱动规则：

- `skill-activated`：冰封塔每次施法固定发射 10 枚追踪冰凌。
- `projectile-hit`：原始枪械子弹每次命中（包括穿透命中）都触发爆炸和分裂。
- `damage-applied`：加特林破甲、冰冻和麻痹按目标逐个进行 seeded 概率判定。
- `control-tick / control-ended`：量子持续伤害和回位范围伤害。
- `enemy-defeated-by-cast`：十万伏特记录下一轮冷却抵扣。

Projectile、DamageIntent 和触发上下文增加 `castId / effectId / projectileRole / triggerPolicy`：

- 主子弹允许命中、爆炸、分裂和穿透触发。
- 分裂次级子弹不继承穿透、爆炸和分裂，且其伤害不能再次触发分裂。
- 冰凌子弹伤害不再次触发冰凌冲击。
- 同一触发器在一条触发链中最多执行一次；所有生成物必须显式声明是否允许后续触发。

直线投射物穿透沿初始飞行方向继续，按射线投影距离、碰撞半径、实体序号稳定选择下一命中；每次命中分别产生 Impact、伤害、爆炸和分裂事实。燃油与引雷的额外释放采用“优先未选目标、范围内 seeded 随机、无新目标时允许重复”的共同策略。

十万伏特的本次落雷击杀不缩短刚开始的冷却；抵扣值保存到技能运行时，并在下一次落雷完成、开始再下一段冷却时使用。抵扣后冷却不得小于 0。

### 44 条词条映射

- 枪械：`300101` 命中爆炸；`300102` 分裂 2 枚终端次级子弹；`300103` 主子弹伤害；`300104` 射速；`300105` 连发数与伤害；`300106` 齐射数与伤害；`300107` 穿透与伤害；`300108` 爆炸伤害；`300109` 爆炸半径；`300110` 次级子弹伤害。
- 加特林塔：`1000` 解锁；`1001` 伤害；`1002` 持续时间与冷却；`1003` 持续时间与冷却；`1004` 30% 破甲；`1005` 穿透与伤害；`1006` 索敌范围。
- 燃油塔：`2000` 解锁；`2001` 爆炸伤害与冷却；`2002` 地面燃烧半径与伤害；`2003` 额外释放与地面燃烧伤害；`2004` 爆炸伤害；`2005` 地面燃烧伤害；`2006` 地面燃烧命中施加燃烧。
- 冰封塔：`3000` 解锁；`3001` 伤害；`3002` 范围；`3003` 减速提升至 60%；`3004` 75% 冻结；`3005` 每次施法 10 枚追踪冰凌。
- 引雷塔：`4000` 解锁；`4001` 伤害；`4002` 额外释放与伤害；`4003` 麻痹；`4004` 伤害与冷却；`4005` 伤害与下一轮冷却抵扣；`4006` 索敌范围与伤害。
- 量子塔：`5000` 解锁；`5001` 伤害；`5002` 控制期间每秒伤害；`5003` 冷却；`5004` 回位范围伤害；`5005` 控制时长与冷却；`5006` 冷却期间的非量子塔光环。

复杂效果通过 effect ID 指向基础技能模块，不新增具体词条 ID 判断。`5002` 在基础 5 秒控制中于 1/2/3/4/5 秒结算 5 次；选择 `5005` 后控制 7 秒并结算 7 次，前 3 秒拉取阶段保持不变。

### 表现事件

现有事件补充 `castId / effectId / projectileId / projectileRole`，并新增：

- `instantAreaImpacted`：子弹爆炸、量子回位范围伤害等瞬时范围事实，携带中心、半径和 `presentationKey`。
- `controlStarted` / `controlTransitioned` / `controlEnded`：量子目标从原位置向塔锚点拉取、进入隐藏保持、回到原路径的阶段事实；开始事件携带起点、锚点和过渡时长，表现层不得把它降级成普通弹道。
- `statusApplied / statusExpired / statusTicked`：状态开始、结束和周期伤害事实。
- `towerCooldownAuraChanged`：量子光环对目标塔开始或停止生效的事实。

分裂弹、冰凌和穿透续飞继续使用 `projectileLaunched / projectileImpact`，但使用各自的 `projectileRole` 与表现键。Presenter 只根据事件播放爆炸缩放、冻结、冰凌、雷电预警/落雷和时间加速效果，不参与概率、目标、持续时间、冷却或伤害判断。

### 已确认并补齐的内容值

- 分裂次级子弹使用终端分裂规则，不继承穿透、爆炸或再次分裂；其表现继续由角色字段区分。
- `3005` 冰凌冲击每次施法发射 10 枚，弹速 `900 px/s`，索敌范围 `600 px`，按稳定轮询分配到范围内目标，不会再次触发冰凌。
- `5004` 量子爆破在目标回位时以 `120 px` 半径造成一次范围伤害。

这些值已同步到运行时 JSON 和词条表镜像；代码不再为上述字段提供魔法默认。

## 文件范围

计划新增：

- `src/content/schemas/combatSchema.ts`
- `src/content/schemas/skillSchema.ts`
- `content/skills/emerald-bastion-skills.json`
- `src/game/simulation/skills/TargetQuery.ts`
- `src/game/simulation/systems/SkillActivationSystem.ts`
- `src/game/simulation/systems/SkillTimelineSystem.ts`
- `src/game/simulation/systems/ProjectileSystem.ts`
- `src/game/simulation/systems/AreaSystem.ts`
- `src/game/simulation/systems/EffectSystem.ts`
- 对应内容与 Simulation 测试

计划修改：

- 枪械、防御塔、敌人、词条 Schema 与 JSON。
- `loadBattleContent.ts` 的技能目录加载和跨表引用校验。
- `BattleState.ts`、`BattleWorld.ts`、Domain Event 与 Presenter。
- HUD 中固定的四塔映射、解锁池、策划 XLSX 和内容文档。

不在 `BattleScene` 写具体技能规则，不新增外部依赖。

## 实施顺序

1. 先建立共享 DamageType、TargetLayer、Skill Module Schema 及非法组合测试。
2. 新建技能目录，把枪械与 5 塔按上表落成 JSON；补齐所有者引用、空地过滤和模块引用校验。
3. 引入新的运行时状态和固定系统顺序，先完成枪械/加特林共用的索敌、序列和直线弹道。
4. 完成范围与周期区域，使燃油塔、冰封塔只靠配置运行。
5. 完成锁定位置与延迟执行，使引雷塔只靠配置运行。
6. 完成可恢复的抓取控制，使量子塔只靠配置运行。
7. 迁移词条、五塔解锁/UI 映射和表现事件；删除旧扁平字段及 CombatSystem 对应逻辑。
8. 同步枪械、防御塔、技能和词条策划表，执行完整门禁和竖屏实机截图。

每一步都保持测试可运行，不保留新旧两套战斗执行器长期并行。

## 测试与验收

### Schema 与内容

- 拒绝未知技能、未知模块、重复模块 ID、非法层级、无效半径、无效时间和互斥字段。
- 锁定 1 把枪械、5 座塔及其技能引用；所有伤害倍率、冷却、范围和持续时间与规范一致。
- 锁定 5 座塔解锁词条、HUD 映射和技能引用完整。

### 纯 Simulation

- 相同 seed 和 Command 序列得到相同快照、伤害、目标顺序和事件顺序。
- 枪械多弹道角度以中轴对称；单弹为 0° 偏移。
- 加特林严格发射 100 次，随后完整冷却 10 秒；发射点偏移稳定可复现。
- 燃油爆炸只命中地面，地面区域恰好在 1/2/3 秒结算 3 次。
- 冰封塔以 200 范围触发、以 210 半径命中，并按状态抗性结算 30% 减速 2 秒。
- 引雷塔命中施法时记录的位置，不追踪 3 秒后的实体位置；落雷后才开始冷却。
- 量子塔最多抓取 3 个合法目标，控制 5 秒、表现阶段 3 秒、死亡安全、回到原路径状态。
- 空中/地面过滤、同优先级稳定排序、过量伤害统计和死亡清理均有定向测试。

### 完整验证

- 最近测试：技能 Schema 与 Skill Systems 定向 Vitest。
- `npm run validate:data`。
- `npm run check`。
- `PLAYWRIGHT_USE_SYSTEM_EDGE=1 npm run test:e2e`。
- 检查 540×960 竖屏截图和录制：六种技能弹道、范围、持续区域、落雷延迟、量子隐藏/回位均与 Simulation 事件时间一致。

## 风险控制

- 最大风险是一次性替换旧 `CombatSystem` 导致全局战力变化；按“直线弹道 → 范围/周期 → 延迟 → 控制”顺序逐段迁移，并为每段固定 seed 快照。
- 量子塔同时改变逻辑位置、可见性和可选中性，必须分别建模，不能用 Presenter 隐藏来代替控制。
- 加特林 100 发和周期区域会增加事件量；只保留战斗所需状态，表现层自行池化对象，不合并 Simulation Tick。
- 截图没有给出弹速、加特林偏移像素和各所有者 `attackPower`；这些是内容值，不阻塞系统开发，但进入数值验收前必须补齐，禁止在代码里猜默认值。
