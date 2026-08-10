# 竖屏版《王国保卫战》Like WebApp 技术方案

> 目标：使用 Codex 长期开发一个默认设计分辨率为 **1080 × 1920** 的竖屏路径塔防 WebApp。  
> 本方案不限定首版内容规模，重点确保项目能够持续加入微创新，而不会把逻辑堆进 `BattleScene` 或形成单文件巨型代码。

---

## 0. 核心结论

推荐基线：

- **Phaser 4**：战斗场景、精灵、动画、输入、音频、摄像机与渲染。
- **Vite + TypeScript**：工程、热更新、类型检查与构建。
- **React**：仅承担 WebApp 外壳、局外界面、复杂面板、开发工具；不管理逐帧战斗对象。
- **Zod**：运行时数据校验。
- **Vitest**：纯逻辑单元测试与战斗模拟测试。
- **Playwright**：竖屏交互、视觉回归和完整流程测试。
- **JSON 作为运行时数据格式**；策划需要时可使用 XLSX 作为编辑源，经脚本校验后导出 JSON。

推荐直接基于 Phaser 官方 React + TypeScript + Vite 模板创建项目。如果确定整个项目永远只有单一战斗画布，也可以移除 React，但 `src/game` 内部架构不应因此改变。

---

# 1. 项目目标与设计约束

## 1.1 默认设计分辨率

```text
逻辑设计宽度：1080
逻辑设计高度：1920
宽高比：9:16
默认方向：portrait
```

所有地图坐标、UI锚点、点击区域、技能范围和建塔点均使用逻辑设计坐标，不直接使用设备物理像素。

## 1.2 适配原则

采用：

```text
固定逻辑画布 1080×1920
+ Phaser.Scale.FIT
+ 居中显示
+ 外围延展背景
+ 安全区域约束交互UI
```

现代手机通常比 9:16 更修长。不要为了铺满所有屏幕而拉伸战斗区域；战斗规则仍以 1080×1920 为基准，超出的上下空间由 WebApp 外壳背景、装饰或安全区承接。

## 1.3 技术目标

必须支持：

- 单路线、多路线、交叉路线和分支路线。
- 固定建塔点、条件建塔点、移动建塔点。
- 兵营单位拦截与集结点移动。
- 英雄移动、技能和自动战斗。
- 多种索敌规则、投射物、状态效果和伤害类型。
- 波次预览、提前出怪、倍速、暂停。
- 塔升级树和特殊技能。
- 随机强化、肉鸽选择、卡牌、地形变化等微创新模块。
- 可复现战斗、自动测试和战斗统计。
- 完整手绘地图，而非必须依赖瓦片地图。

---

# 2. 技术栈

## 2.1 推荐依赖

### 运行时

```text
phaser
react
react-dom
zod
zustand
```

说明：

- `zustand` 只保存 WebApp/UI 状态，例如当前页面、面板开关、设置和低频战斗摘要。
- 敌人坐标、投射物坐标、动画帧等高频状态不得放入 React State 或 Zustand。
- 战斗真实状态由 `BattleWorld` 持有。

### 开发依赖

```text
typescript
vite
vitest
playwright
eslint
prettier
```

## 2.2 不建议首选的技术

### 不使用完整物理引擎作为战斗底层

路径塔防的核心是：

- 路径进度；
- 圆形/扇形范围；
- 索敌；
- 拦截；
- 投射物命中；
- 状态效果。

这些规则使用自定义数学计算更可控。除非创新机制明确需要刚体、绳索或真实碰撞，否则不要引入 Matter.js 作为基础依赖。

### 不直接引入大型 ECS 框架

该类型项目需要“实体 + 系统”的设计思想，但不一定需要第三方 ECS。优先使用：

```text
BattleWorld
+ EntityState
+ 独立 Systems
+ Typed Commands
+ Domain Events
```

只有在实体数量和性能数据证明需要时，再考虑数据导向 ECS。

---

# 3. Phaser 初始化与 1080×1920 适配

## 3.1 推荐配置

```ts
import Phaser from "phaser";

export const DESIGN_WIDTH = 1080;
export const DESIGN_HEIGHT = 1920;

export const gameConfig: Phaser.Types.Core.GameConfig = {
  type: Phaser.AUTO,
  parent: "game-root",
  width: DESIGN_WIDTH,
  height: DESIGN_HEIGHT,
  backgroundColor: "#111318",
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  render: {
    antialias: true,
    pixelArt: false,
    roundPixels: false,
    powerPreference: "high-performance",
  },
  fps: {
    target: 60,
    forceSetTimeOut: false,
  },
};
```

版本升级时以当前 Phaser 类型定义为准，不要为了匹配旧示例而关闭类型检查。

## 3.2 HTML Viewport

```html
<meta
  name="viewport"
  content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover"
/>
```

## 3.3 CSS 容器

```css
html,
body,
#root {
  width: 100%;
  height: 100%;
  margin: 0;
  overflow: hidden;
  background: #111318;
}

#app-shell {
  position: fixed;
  inset: 0;
  width: 100vw;
  height: 100dvh;
}

#game-root {
  position: absolute;
  inset: 0;
}
```

不要给整个 Canvas 直接加 `safe-area` 内边距。Canvas 保持完整画面，HUD布局系统读取安全区后，将关键按钮放在安全矩形内。

## 3.4 安全区域

定义统一接口：

```ts
export interface SafeInsets {
  top: number;
  right: number;
  bottom: number;
  left: number;
}
```

安全区只影响：

- 顶部资源栏；
- 底部英雄技能；
- 暂停和倍速按钮；
- 弹窗确认按钮；
- 关键拖拽区域。

地图背景、路径和非交互装饰可以延伸到安全区外。

---

# 4. 总体架构

```text
玩家输入 / React UI
          │
          ▼
       Command
          │
          ▼
┌───────────────────────────────┐
│ Battle Simulation            │
│ BattleWorld + Systems        │
│ 唯一真实战斗状态源             │
└───────────────────────────────┘
          │
          ├── State Snapshot
          └── Domain Events
                 │
                 ▼
┌───────────────────────────────┐
│ Phaser Presentation          │
│ Renderers / VFX / Audio      │
│ 只表现，不决定战斗结果          │
└───────────────────────────────┘
          │
          ▼
  React面板 / 调试工具 / 统计
```

## 4.1 三条硬边界

### Simulation

负责：

- 敌人路径进度；
- 塔索敌；
- 攻击与伤害；
- 状态效果；
- 拦截；
- 波次；
- 经济；
- 技能；
- 胜负；
- 随机数；
- 战斗统计。

禁止依赖：

- Phaser；
- React；
- DOM；
- 浏览器尺寸；
- 精灵和动画对象。

### Presentation

负责：

- 地图与角色显示；
- 动画；
- 粒子；
- 音效；
- 飘字；
- 镜头；
- 选中框；
- 路径和范围调试显示。

禁止直接修改真实战斗状态。

### App/UI

负责：

- 页面路由；
- 关卡选择；
- 局外养成；
- 设置；
- 复杂弹窗；
- 调试面板；
- 数据工具；
- 战斗摘要。

战斗操作必须转换为 Command，再提交给 Simulation。

---

# 5. 推荐目录结构

```text
project-root/
├─ AGENTS.md
├─ PLANS.md
├─ package.json
├─ vite.config.ts
├─ tsconfig.json
│
├─ public/
│  └─ assets/
│     ├─ atlases/
│     ├─ maps/
│     ├─ audio/
│     ├─ fonts/
│     └─ raw/
│
├─ src/
│  ├─ app/
│  │  ├─ App.tsx
│  │  ├─ routes/
│  │  ├─ panels/
│  │  └─ stores/
│  │
│  ├─ game/
│  │  ├─ bootstrap/
│  │  │  ├─ createGame.ts
│  │  │  └─ gameConfig.ts
│  │  │
│  │  ├─ scenes/
│  │  │  ├─ BootScene.ts
│  │  │  ├─ PreloadScene.ts
│  │  │  └─ BattleScene.ts
│  │  │
│  │  ├─ simulation/
│  │  │  ├─ AGENTS.md
│  │  │  ├─ BattleWorld.ts
│  │  │  ├─ BattleClock.ts
│  │  │  ├─ BattleRunner.ts
│  │  │  ├─ commands/
│  │  │  ├─ events/
│  │  │  ├─ entities/
│  │  │  ├─ systems/
│  │  │  ├─ targeting/
│  │  │  ├─ effects/
│  │  │  ├─ rules/
│  │  │  └─ random/
│  │  │
│  │  ├─ presentation/
│  │  │  ├─ AGENTS.md
│  │  │  ├─ BattlePresenter.ts
│  │  │  ├─ renderers/
│  │  │  ├─ views/
│  │  │  ├─ animation/
│  │  │  ├─ vfx/
│  │  │  └─ audio/
│  │  │
│  │  ├─ input/
│  │  ├─ camera/
│  │  ├─ ui/
│  │  └─ bridge/
│  │
│  ├─ content/
│  │  ├─ AGENTS.md
│  │  ├─ schemas/
│  │  ├─ loaders/
│  │  ├─ definitions/
│  │  └─ generated/
│  │
│  ├─ tools/
│  │  ├─ map-editor/
│  │  ├─ battle-sandbox/
│  │  └─ data-inspector/
│  │
│  └─ shared/
│     ├─ math/
│     ├─ ids/
│     ├─ collections/
│     └─ types/
│
├─ content/
│  ├─ maps/
│  ├─ towers/
│  ├─ enemies/
│  ├─ waves/
│  ├─ heroes/
│  ├─ effects/
│  └─ localization/
│
├─ scripts/
│  ├─ validate-content.ts
│  ├─ export-xlsx.ts
│  ├─ build-atlas.ts
│  └─ check-assets.ts
│
├─ tests/
│  ├─ simulation/
│  ├─ content/
│  ├─ integration/
│  └─ e2e/
│
└─ docs/
   ├─ agents/
   │  └─ INDEX.md
   ├─ architecture/
   ├─ design/
   ├─ data/
   ├─ art/
   ├─ quality/
   ├─ workflows/
   └─ adr/
```

---

# 6. 战斗循环

## 6.1 固定逻辑帧

推荐：

```text
渲染：最高60 FPS
战斗逻辑：30 Tick/s
UI摘要：5～10次/s
长周期统计：1～2次/s
```

使用 accumulator：

```ts
const FIXED_DELTA_MS = 1000 / 30;

export class BattleRunner {
  private accumulatorMs = 0;

  update(realDeltaMs: number): void {
    this.accumulatorMs += Math.min(realDeltaMs, 250);

    let steps = 0;
    while (this.accumulatorMs >= FIXED_DELTA_MS && steps < 8) {
      this.world.step(FIXED_DELTA_MS);
      this.accumulatorMs -= FIXED_DELTA_MS;
      steps += 1;
    }

    this.presenter.render(this.accumulatorMs / FIXED_DELTA_MS);
  }
}
```

## 6.2 固定帧的价值

- 暂停、二倍速、三倍速更稳定；
- 战斗可复现；
- 自动测试不依赖渲染帧率；
- 方便战斗回放；
- 不同设备结果一致；
- 微创新机制不会被帧率耦合。

## 6.3 随机数

Simulation 内禁止直接调用 `Math.random()`。

统一使用：

```ts
interface RandomSource {
  nextFloat(): number;
  nextInt(min: number, max: number): number;
  pick<T>(items: readonly T[]): T;
}
```

每场战斗记录 seed。Bug报告应至少包含：

```text
关卡ID
数据版本
随机种子
输入命令序列
```

---

# 7. BattleWorld 与 Systems

## 7.1 BattleWorld

`BattleWorld` 是唯一真实状态源：

```ts
export interface BattleWorldState {
  tick: number;
  timeMs: number;
  speed: 0 | 1 | 2 | 3;
  seed: number;

  enemies: Map<EntityId, EnemyState>;
  towers: Map<EntityId, TowerState>;
  soldiers: Map<EntityId, SoldierState>;
  heroes: Map<EntityId, HeroState>;
  projectiles: Map<EntityId, ProjectileState>;
  statuses: Map<EntityId, StatusCollection>;

  economy: EconomyState;
  wave: WaveRuntimeState;
  objective: ObjectiveState;
}
```

## 7.2 推荐系统顺序

每个 Tick 按固定顺序执行：

```text
1. CommandSystem
2. WaveSystem
3. SpawnSystem
4. RouteMovementSystem
5. BlockerSystem
6. TargetingSystem
7. AttackSystem
8. AbilitySystem
9. ProjectileSystem
10. DamageSystem
11. StatusSystem
12. DeathSystem
13. EconomySystem
14. ObjectiveSystem
15. CleanupSystem
16. StatisticsSystem
```

顺序必须被测试锁定。不要让系统通过 Phaser EventEmitter 随机互调。

## 7.3 Command 与 Event 的区别

### Command

玩家或外部系统请求改变战斗：

```text
BuildTower
UpgradeTower
SellTower
MoveHero
SetRallyPoint
CastGlobalSkill
StartNextWave
SetBattleSpeed
ChooseRoguelikeOption
```

Command 可以被校验、拒绝或排队。

### Domain Event

战斗已经发生的事实：

```text
EnemySpawned
EnemyDamaged
EnemyKilled
TowerBuilt
ProjectileImpacted
StatusApplied
WaveStarted
WaveCompleted
BattleWon
BattleLost
```

表现层监听 Event 生成动画、音效和飘字，但不得反向决定伤害结果。

---

# 8. 地图与路径系统

## 8.1 地图表现

推荐一张完整手绘地图拆为：

```text
background       地表和不可交互背景
path-overlay     道路阴影、脚印、标记
gameplay-objects 可交互地图物件
occluders        树冠、屋顶、前景遮挡
foreground-vfx   雾、落叶、天气、光效
```

地图图片不承担规则。所有规则坐标放在 `MapDefinition`。

## 8.2 MapDefinition

```ts
export interface MapDefinition {
  id: string;
  designSize: { width: 1080; height: 1920 };

  paths: PathDefinition[];
  buildSpots: BuildSpotDefinition[];
  heroZones: PolygonDefinition[];
  blockers: PolygonDefinition[];
  interactables: MapInteractableDefinition[];
  visualLayers: VisualLayerDefinition[];
  camera: CameraDefinition;
}
```

## 8.3 路径定义

```ts
export interface PathDefinition {
  id: string;
  segments: PathSegmentDefinition[];
  spawnPoint: Point;
  goalPoint: Point;
  laneWidth: number;
  checkpoints: PathCheckpoint[];
  tags: string[];
}
```

路径可以由直线、贝塞尔曲线和样条组合。

## 8.4 不把 PathFollower 当作真实状态

真实敌人状态使用：

```ts
export interface EnemyRouteState {
  pathId: string;
  distance: number;
  laneOffset: number;
  movementState: "moving" | "blocked" | "stunned" | "teleporting";
}
```

每 Tick：

```text
distance += effectiveSpeed × deltaTime
position = RouteSampler.sampleByDistance(pathId, distance)
```

Phaser 的 Path/Curve 用于：

- 路径编辑；
- 坐标采样；
- 调试显示；
- 表现层插值。

不要让 Tween 或 PathFollower 的内部进度成为胜负逻辑的唯一依据。

## 8.5 路径预采样

加载地图时构建弧长查找表：

```text
PathDefinition
→ 高密度采样
→ 累计距离
→ ArcLengthTable
→ sampleByDistance()
```

这样可稳定实现：

- 减速；
- 加速；
- 击退；
- 传送；
- 路径分叉；
- 距离终点排序；
- 提前索敌；
- 多路线比较。

## 8.6 地图编辑工具

建议在项目内提供 `/tools/map-editor`：

- 导入地图底图；
- 拖动路径控制点；
- 编辑曲线；
- 添加建塔点；
- 设置兵营集结区域；
- 设置遮挡多边形；
- 设置特殊交互点；
- 检查路径是否越界；
- 导出 `map_xxx.json`。

不要长期手改大量坐标。

---

# 9. 敌人系统

## 9.1 EnemyState

```ts
export interface EnemyState {
  id: EntityId;
  definitionId: string;

  pathId: string;
  routeDistance: number;
  laneOffset: number;

  hp: number;
  maxHp: number;
  armor: number;
  magicResistance: number;
  moveSpeed: number;

  blockable: boolean;
  engagedBy: EntityId[];
  tags: string[];
}
```

## 9.2 敌人能力

敌人能力复用通用触发与效果系统：

```text
OnSpawn
OnBlocked
OnDamageTaken
OnHpThreshold
OnAllyDeath
OnReachCheckpoint
OnDeath
```

不要在 `Enemy.ts` 中逐个写：

```ts
if (enemy.type === "shaman") { ... }
if (enemy.type === "wolf") { ... }
```

特殊行为通过 `behaviorId` 或 `effectId` 注册。

---

# 10. 防御塔系统

## 10.1 防御塔由组件组合

```ts
export interface TowerDefinition {
  id: string;
  category: TowerCategory;
  cost: number;
  attackProfileId?: string;
  abilityIds: string[];
  targetPolicyId: string;
  upgradeNodeIds: string[];
  tags: string[];
}
```

核心组件：

```text
AttackProfile
TargetPolicy
ProjectileProfile
DamageProfile
AbilityDefinition
UpgradeDefinition
AuraDefinition
SummonDefinition
```

## 10.2 索敌策略

将索敌拆成：

```text
TargetFilter
+ TargetScore
+ TargetLockPolicy
```

例如：

```text
过滤：只攻击地面单位
评分：距离终点最近优先
锁定：目标仍有效时保持锁定
```

可复用评分器：

- 距离终点最近；
- 当前血量最低；
- 最大生命最高；
- 距离塔最近；
- 敌人密度最高；
- 特定Tag优先；
- 未被控制优先；
- Boss优先。

## 10.3 空间索引

敌人规模增加后，禁止每座塔每帧遍历全部敌人。

使用二维 Spatial Hash：

```text
世界划分固定尺寸格子
敌人更新所在格子
塔只查询攻击范围覆盖的格子
```

第一版也可以先使用统一查询接口，内部暂时线性扫描。以后替换为空间索引时，塔系统无需重写。

---

# 11. 兵营与拦截系统

兵营是《王国保卫战》类玩法的重要区别，不能按普通召唤物简单处理。

## 11.1 SoldierState

```ts
export interface SoldierState {
  id: EntityId;
  towerId: EntityId;
  rallyPoint: Point;
  hp: number;
  state: "idle" | "moving" | "engaging" | "dead" | "respawning";
  targetEnemyId?: EntityId;
}
```

## 11.2 拦截规则

`BlockerSystem` 负责：

- 判断敌人能否被拦截；
- 分配士兵和敌人；
- 限制单个士兵阻挡数量；
- 限制敌人同时交战单位；
- 处理敌人脱离、士兵死亡和重新配对；
- 将敌人从 `moving` 切换为 `blocked`；
- 计算双方站位偏移。

## 11.3 禁止做法

不要让士兵与敌人依靠物理碰撞后自然停下。拦截关系必须是明确的数据状态，否则会出现：

- 多人抢同一目标；
- 被击退后无法恢复路径；
- 倍速时穿透；
- 动画位置与逻辑位置分离；
- 存档无法还原。

---

# 12. 投射物与伤害

## 12.1 投射物类型

统一支持：

```text
Hitscan        瞬时命中
Linear         直线飞行
Ballistic      抛物线
Homing         追踪
AreaMarker     延迟范围
Beam           持续射线
Chain          连锁
Orbit          环绕
```

## 12.2 命中时机

真实伤害默认在命中时结算，而不是发射时。

需要明确配置：

```ts
type TargetLossPolicy =
  | "miss"
  | "hitLastKnownPosition"
  | "retarget"
  | "explodeAtCurrentPosition";
```

## 12.3 伤害管线

```text
Raw Damage
→ 攻击者修正
→ 目标Tag修正
→ 暴击
→ 护甲/魔抗
→ 易伤/减伤
→ 护盾
→ HP
→ 伤害后触发
→ 死亡判定
```

每一步必须可记录，方便调试伤害来源。

---

# 13. 状态效果系统

## 13.1 通用状态结构

```ts
export interface StatusInstance {
  id: EntityId;
  definitionId: string;
  sourceId: EntityId;
  targetId: EntityId;

  durationMs: number;
  elapsedMs: number;
  stacks: number;
  magnitude: number;
}
```

## 13.2 叠层策略

```text
Replace
RefreshDuration
AddDuration
AddStacks
IndependentInstances
TakeHighest
TakeLowest
```

必须由配置明确声明，禁止系统自行猜测。

## 13.3 状态分类

- 控制：眩晕、定身、沉默、恐惧；
- 移动：减速、加速、击退抗性；
- 持续伤害：燃烧、中毒、流血；
- 属性：护甲变化、易伤、攻击降低；
- 标记：悬赏、湿润、感电、破甲；
- 规则状态：无法被阻挡、不可选中、阶段无敌。

---

# 14. 技能、升级与微创新底座

## 14.1 不把所有机制写成脚本分支

采用四层结构：

```text
Trigger
Condition
TargetSelector
Effect
```

示例：

```json
{
  "id": "archer_burning_split",
  "trigger": { "type": "onProjectileImpact" },
  "conditions": [
    { "type": "targetHasStatus", "statusId": "burning" }
  ],
  "targetSelector": {
    "type": "nearestEnemies",
    "count": 2,
    "radius": 180
  },
  "effects": [
    {
      "type": "dealDamage",
      "damageType": "physical",
      "coefficient": 0.5
    }
  ]
}
```

## 14.2 通用 Effect 节点

建议至少支持：

```text
DealDamage
Heal
ApplyStatus
RemoveStatus
ModifyResource
SpawnProjectile
SpawnUnit
Teleport
Knockback
CreateArea
ModifyCooldown
ResetCooldown
AddModifier
RemoveModifier
ChangePath
CreateObstacle
ModifyBuildSpot
EmitEvent
```

## 14.3 特殊机制扩展

无法由通用节点表达时：

```ts
interface CustomEffectHandler {
  readonly type: string;
  execute(context: EffectContext, config: unknown): void;
}
```

规则：

- 先确认通用节点不能表达；
- 注册为独立 handler；
- 不得把特殊机制塞进 `EffectExecutor` 的巨大 `switch`；
- 必须带独立测试；
- 必须在数据文档登记。

## 14.4 微创新插件接口

为不确定的创新方向预留稳定接口：

```ts
export interface BattleRulePlugin {
  id: string;
  onBattleSetup?(context: BattleSetupContext): void;
  registerSystems?(registry: SystemRegistry): void;
  registerEffects?(registry: EffectRegistry): void;
  registerCommands?(registry: CommandRegistry): void;
}
```

推荐扩展点：

```text
BattleRulePlugin       改变整局规则
MapMechanic            地图机关
WaveModifier           波次变体
BuildSpotPolicy        建塔限制与动态塔位
UpgradeOfferProvider   肉鸽/卡牌/随机升级
ResourceModel          新经济模型
ObjectiveRule          新胜负目标
RouteRule              路径变化
WeatherRule            天气与场地
```

这样可以融合：

- 肉鸽三选一；
- 自走棋单位；
- 技能BD；
- 卡牌；
- 背包构筑；
- 动态路线；
- 地图机关；
- 资源生产链；
- 英雄编队；
- 塔位移动；
- 敌我双方构筑。

而不需要重写战斗底层。

---

# 15. 波次系统

## 15.1 WaveDefinition

```ts
export interface WaveDefinition {
  id: string;
  index: number;
  startMode: "automatic" | "manual" | "condition";
  startDelayMs: number;
  groups: SpawnGroupDefinition[];
  completionRules: CompletionRuleDefinition[];
  rewards: RewardDefinition[];
}
```

```ts
export interface SpawnGroupDefinition {
  enemyId: string;
  pathId: string;
  count: number;
  intervalMs: number;
  delayMs: number;
  formation?: FormationDefinition;
  modifiers?: string[];
}
```

## 15.2 波次预览

UI不要读取 `WaveSystem` 内部临时变量，而是通过只读 ViewModel：

```ts
export interface WavePreviewViewModel {
  waveIndex: number;
  groups: {
    enemyId: string;
    count: number;
    pathId: string;
    tags: string[];
  }[];
  earlyStartReward: number;
}
```

## 15.3 提前出怪

提前出怪是 Command：

```text
RequestStartNextWave
→ 校验是否允许
→ 计算奖励
→ WaveStarted Event
```

不要直接让按钮操作计时器。

---

# 16. UI 架构

## 16.1 Phaser UI

适合：

- 塔头顶升级按钮；
- 攻击范围；
- 路径上的波次提示；
- 世界坐标血条；
- 拖拽集结点；
- 技能落点；
- 高频HUD数值；
- 战斗飘字。

## 16.2 React UI

适合：

- 主菜单；
- 关卡选择；
- 局外成长；
- 图鉴；
- 复杂弹窗；
- 设置；
- 数据调试器；
- 地图编辑器；
- 战斗结算；
- 开发者面板。

## 16.3 React 与 Phaser 桥

只暴露少量接口：

```ts
interface GameBridge {
  send(command: BattleCommand): void;
  subscribe<T extends BridgeEvent>(
    type: T["type"],
    listener: (event: T) => void,
  ): () => void;
  getBattleSummary(): Readonly<BattleSummary>;
}
```

禁止：

- React直接持有 `EnemyState[]` 并每帧刷新；
- Phaser Scene直接修改 React Store 内的局外数据；
- 双方共享可变对象；
- 通过几十个任意字符串事件拼接系统。

## 16.4 UI 九宫格

可伸缩面板、按钮背景和提示框使用 NineSlice，避免不同长度文本导致边框变形。

---

# 17. 数据驱动

## 17.1 权威数据链

推荐：

```text
XLSX（可选，策划编辑源）
→ 导出脚本
→ Zod校验
→ content/generated/*.json
→ 游戏加载
```

运行时不直接读取 XLSX。

## 17.2 数据目录

```text
content/
├─ towers/
├─ enemies/
├─ heroes/
├─ maps/
├─ waves/
├─ effects/
├─ statuses/
├─ projectiles/
├─ upgrades/
└─ localization/
```

按内容实体拆分，不要把所有数据放进一个 `game-data.json`。

## 17.3 ID规则

```text
tower.archer.t1
tower.archer.t2
enemy.goblin.normal
status.burning
effect.chain_lightning
map.forest.001
wave.forest.001.01
```

ID一旦进入存档或引用，不随显示名称变化。

## 17.4 校验要求

`npm run validate:data` 至少检查：

- ID唯一；
- 引用存在；
- 升级树无环；
- 波次路径存在；
- 建塔点未越界；
- 状态叠层规则完整；
- 本地化Key存在；
- 素材Key存在；
- 数值范围合法；
- 不可达升级节点；
- 重复Tag和拼写错误。

---

# 18. 美术资源规范

## 18.1 坐标与比例

所有美术资源必须围绕 1080×1920 设计稿校验：

- 地图底图：默认 1080×1920 或其整数倍；
- 战斗精灵：以逻辑像素定义显示尺寸；
- 大图不要依赖 CSS 缩放后再猜坐标；
- 地图规则坐标与底图使用同一设计坐标系。

## 18.2 图集

同类资源打入 Atlas：

```text
enemies-common
towers-common
heroes
battle-vfx
battle-ui
map-forest
```

不要将数百张小PNG逐张加载。

## 18.3 Depth 规范

统一深度层：

```text
0–99       地图背景
100–199    道路与地面装饰
200–499    敌人、士兵、英雄、塔
500–699    地图遮挡前景
700–899    世界空间VFX
900–1099   世界空间UI
1100+      屏幕HUD与弹窗
```

同层对象再依据脚底Y排序，不要随意写魔法数字。

## 18.4 资源清单

每个内容定义只引用逻辑资源Key：

```text
atlasKey
frameKey
animationSetId
audioCueId
vfxId
```

业务代码不出现真实文件路径。

---

# 19. 性能策略

## 19.1 优先措施

- 投射物对象池；
- VFX对象池；
- 飘字对象池；
- Spatial Hash；
- Texture Atlas；
- 可见性裁剪；
- 避免每帧创建数组和对象；
- 预计算路径长度；
- 缓存范围查询候选；
- 限制粒子上限；
- 低频更新非关键UI；
- 音效并发限制。

## 19.2 性能预算

建议建立明确预算，而不是“感觉不卡”：

```text
目标设备：中低端移动浏览器
目标帧率：稳定50–60 FPS
逻辑帧率：30 Tick/s
普通敌人：200个同屏基准
投射物：300个同屏基准
活跃VFX：150个基准
Draw Calls：通过Atlas持续观察
单帧GC：战斗稳定期尽量为0
```

数值只是初始工程预算，最终以目标平台真机测试修正。

## 19.3 禁止的性能模式

- 每座塔每帧遍历全部敌人；
- 每个敌人创建一个 React 组件；
- 每次攻击创建新纹理或新动画；
- 每帧字符串拼接大量日志；
- `update()` 内频繁 `filter/map/reduce`；
- 通过销毁/创建代替对象池；
- 同一素材重复加载不同Key。

---

# 20. 调试与开发工具

## 20.1 Debug Overlay

通过 `?debug=1` 或开发快捷键开启：

- FPS；
- Tick耗时；
- 系统耗时；
- 敌人数量；
- 投射物数量；
- VFX数量；
- 路径曲线；
- 路径距离；
- 建塔点范围；
- 塔攻击范围；
- 当前目标；
- 拦截关系；
- 安全区域；
- UI锚点；
- Spatial Hash格子。

## 20.2 Battle Sandbox

独立工具页：

- 选择地图；
- 生成任意敌人；
- 放置任意塔；
- 修改星级和技能；
- 调整倍速；
- 固定随机种子；
- 查看伤害统计；
- 保存复现场景；
- 导出Bug快照。

## 20.3 战斗统计

至少记录：

```text
塔伤害
技能伤害
状态伤害
击杀
控制时长
拦截时长
漏怪
金币来源
金币消耗
波次耗时
目标切换次数
```

微创新是否有效，应能通过统计验证。

---

# 21. 测试方案

## 21.1 单元测试

重点测试纯 Simulation：

- 伤害顺序；
- 护甲与魔抗；
- 暴击；
- 状态叠层；
- 冷却；
- 路径距离；
- 减速和击退；
- 拦截分配；
- 索敌；
- 波次时间；
- 升级树；
- 资源变化；
- 胜负条件。

## 21.2 战斗模拟测试

不启动 Phaser，直接运行：

```ts
const result = simulateBattle({
  mapId: "map.forest.001",
  loadoutId: "test.archer",
  seed: 12345,
  maxTicks: 30 * 60 * 10,
});
```

断言：

```text
战斗结束
没有NaN
没有悬空引用
实体数量未泄漏
结果符合允许区间
同一seed结果一致
```

## 21.3 Playwright

至少测试：

- 进入关卡；
- 点击建塔点；
- 建造、升级和出售；
- 拖动英雄；
- 调整兵营集结点；
- 释放技能；
- 暂停和倍速；
- 提前出怪；
- 胜利和失败；
- 1080×1920截图；
- 常见竖屏比例下交互按钮未出安全区。

## 21.4 推荐视口

```text
540×960，DPR 2      对应1080×1920逻辑比例
390×844             常见长屏手机
430×932             大屏长比例手机
768×1024 portrait   平板竖屏
```

重点检查逻辑画面是否保持9:16，以及外围背景和UI安全区是否正确。

---

# 22. 构建与脚本

推荐 `package.json` scripts：

```json
{
  "scripts": {
    "dev": "vite",
    "build": "tsc -b && vite build",
    "preview": "vite preview",
    "typecheck": "tsc --noEmit",
    "lint": "eslint .",
    "format:check": "prettier --check .",
    "test": "vitest run",
    "test:watch": "vitest",
    "test:e2e": "playwright test",
    "validate:data": "tsx scripts/validate-content.ts",
    "check": "npm run typecheck && npm run lint && npm run validate:data && npm run test && npm run build"
  }
}
```

视觉或交互改动额外执行：

```bash
npm run test:e2e
```

---

# 23. Codex 工作流

## 23.1 小任务

```text
1. 定位模块
2. 阅读 docs/agents/INDEX.md 对应条目
3. 阅读目标文件及相邻测试
4. 修改
5. 执行最小相关测试
6. 执行 npm run check
7. 汇报改动、验证和剩余风险
```

## 23.2 大任务

满足任一条件时使用 `PLANS.md`：

- 跨越三个以上模块；
- 修改战斗规则；
- 修改数据Schema；
- 新增微创新系统；
- 修改存档；
- 引入依赖；
- 重构公共接口；
- 预估会新增或修改多个核心文件。

流程：

```text
Explore
→ Proposal
→ Plan
→ Implement
→ Verify
→ Update Docs/ADR
```

## 23.3 防止 Codex 局部实现

每次新增具体塔、敌人、技能之前，Codex必须先回答：

```text
1. 这是新内容，还是新机制？
2. 现有Trigger/Condition/Selector/Effect能否表达？
3. 是否存在相同能力的重复实现？
4. 数据Schema是否足够？
5. 是否需要新增通用节点？
6. 对其他内容是否可复用？
```

---

# 24. AGENTS.md：渐进式披露设计

## 24.1 原则

根目录 `AGENTS.md` 只放：

- 项目身份；
- 不可违反的硬边界；
- 工作入口；
- 验证命令；
- 文档索引位置；
- 完成标准。

不要放：

- 所有数据字段；
- 每个系统的完整设计；
- 美术细则全文；
- 具体技能列表；
- 大段代码示例；
- 已废弃历史；
- 临时任务说明；
- 容易变化的数值。

具体知识放进 `docs/`，通过 `docs/agents/INDEX.md` 路由。局部强规则放在对应目录的 `AGENTS.md`。

## 24.2 推荐披露层级

```text
第一层：根 AGENTS.md
只告诉 Codex 必须遵守什么、去哪里查。

第二层：docs/agents/INDEX.md
根据任务类型指向1～3份相关文档。

第三层：专题文档
架构、地图、战斗、数据、UI、美术、测试。

第四层：目录级 AGENTS.md
只约束该目录代码，例如 Simulation 纯逻辑。

第五层：ADR
记录关键决策及原因，需要追溯时再读取。
```

## 24.3 重要注意

Codex 会组合根目录到当前工作目录路径上的 `AGENTS.md`；更靠近当前目录的规则优先。自动发现通常在一次运行/会话开始时完成。

因此：

- 从仓库根目录启动 Codex 时，不要只依赖深层 `AGENTS.md` 自动加载；
- 根 `AGENTS.md` 必须要求在修改某个子系统前读取该目录的 `AGENTS.md`；
- 修改 `AGENTS.md` 后，建议新开会话或让 Codex重新读取并总结当前有效规则；
- 不要依赖未正式支持的 `@include` 语法；
- 根文件保持短小，避免超过上下文限制或产生无关噪音。

---

# 25. 可直接使用的根目录 AGENTS.md

```md
# Portrait Tower Defense — Agent Guidance

## Project

- 1080×1920 portrait path-tower-defense WebApp.
- Stack: Phaser 4 + TypeScript + Vite; React is the app shell and complex-panel layer.
- Runtime game data is validated JSON.
- The repository language for docs, comments, UI and reports is Chinese unless an external API requires English.

## Non-negotiable boundaries

- `src/game/simulation` must not import Phaser, React, DOM APIs or browser layout state.
- `src/game/presentation` may read snapshots/events but must not mutate battle truth.
- `BattleScene` only assembles modules; do not place concrete tower, enemy or skill logic in it.
- All player actions enter Simulation through typed Commands.
- Battle randomness must use the seeded RNG; never use `Math.random()` in Simulation.
- Tower, enemy, wave, map, status and upgrade content must be data-driven and schema-validated.
- Prefer reusable Trigger/Condition/TargetSelector/Effect nodes over content-specific branches.
- Do not add a production dependency without explaining why existing code cannot solve the need.
- Do not weaken TypeScript, lint, data validation or tests to make a change pass.

## Progressive disclosure

Before editing, open `docs/agents/INDEX.md` and read only the documents mapped to the task.

Before modifying a directory that contains its own `AGENTS.md`, read that file.

For multi-module features, rule changes, schema changes or refactors, create/update `PLANS.md` before implementation.

## Required verification

- Logic/data changes: run the nearest relevant tests, then `npm run check`.
- Visual/input/layout changes: also run `npm run test:e2e` and inspect portrait screenshots.
- Never claim completion without listing commands run and their results.

## Definition of done

- Module boundaries remain intact.
- New behavior has tests or an explicit reason why automated testing is not practical.
- Data and references validate.
- No obvious duplicate mechanism or hard-coded content branch was introduced.
- Relevant documentation or ADR is updated when contracts or architecture change.
```

建议控制在约 40～80 行。只有“每次任务都必须知道”的事项才进入根文件。

---

# 26. 可直接使用的 docs/agents/INDEX.md

```md
# Agent Query Index

只读取与当前任务直接相关的文档。不要一次性加载整个 `docs/`。

| 任务类型 | 必读 | 按需读取 |
|---|---|---|
| 理解整体架构 | `docs/architecture/overview.md` | `docs/architecture/runtime-flow.md` |
| 修改战斗Tick或状态 | `docs/architecture/battle-simulation.md` | `docs/quality/determinism.md` |
| 新增/修改防御塔 | `docs/design/tower-system.md` | `docs/data/effect-schema.md` |
| 新增/修改敌人 | `docs/design/enemy-system.md` | `docs/data/behavior-schema.md` |
| 兵营、拦截、召唤物 | `docs/design/blocker-system.md` | `docs/architecture/path-system.md` |
| 投射物、伤害、状态 | `docs/design/combat-pipeline.md` | `docs/data/effect-schema.md` |
| 地图、路线、建塔点 | `docs/architecture/path-system.md` | `docs/workflows/map-authoring.md` |
| 波次与关卡 | `docs/design/wave-system.md` | `docs/data/content-schema.md` |
| 肉鸽/卡牌/其他微创新 | `docs/design/innovation-hooks.md` | `docs/architecture/plugin-contracts.md` |
| React/Phaser通信 | `docs/architecture/app-game-bridge.md` | `docs/ui/portrait-layout.md` |
| 1080×1920适配 | `docs/ui/portrait-layout.md` | `docs/quality/visual-testing.md` |
| 美术资源与图集 | `docs/art/asset-pipeline.md` | `docs/art/depth-and-occlusion.md` |
| 数据Schema/XLSX导出 | `docs/data/content-pipeline.md` | `docs/data/schema-index.md` |
| 性能优化 | `docs/quality/performance-budget.md` | 相关系统文档 |
| 测试或Bug复现 | `docs/quality/testing.md` | `docs/quality/determinism.md` |
| 大型重构 | `docs/workflows/execution-plans.md` | `docs/adr/README.md` |

## 查询规则

1. 先读“必读”。
2. 只有遇到接口、规则或背景不清楚时才读“按需读取”。
3. 文档与代码冲突时，不要猜；指出冲突并检查最近ADR和测试。
4. 新增长期有效的系统约束时，更新最接近该知识的专题文档。
5. 只有需要每次任务都执行的规则，才回写根 `AGENTS.md`。
```

---

# 27. 目录级 AGENTS.md 示例

## 27.1 src/game/simulation/AGENTS.md

```md
# Simulation Rules

- This directory is pure deterministic battle logic.
- Do not import Phaser, React, DOM, canvas, audio or layout APIs.
- No `Math.random()`, `Date.now()` or frame-rate-dependent behavior.
- State changes occur through Systems processing typed Commands.
- Emit Domain Events for presentation; never call presentation code.
- Add or update Vitest tests for rule changes.
- Read `docs/architecture/battle-simulation.md` before changing world state or system order.
- Read `docs/quality/determinism.md` before changing time, RNG, replay or speed control.
```

## 27.2 src/game/presentation/AGENTS.md

```md
# Presentation Rules

- Presentation renders snapshots and Domain Events; it is not battle truth.
- Never calculate authoritative damage, targeting, rewards or victory here.
- Views must be disposable and recoverable from a world snapshot.
- Pool projectiles, transient VFX and damage text.
- Use the shared depth policy; do not introduce arbitrary depth numbers.
- Read `docs/art/depth-and-occlusion.md` for layering changes.
- Visual changes require Playwright portrait screenshots.
```

## 27.3 src/content/AGENTS.md

```md
# Content Rules

- Runtime content must pass Zod validation.
- IDs are stable references and must not change with display names.
- Do not add content-specific branches to loaders or schemas.
- Cross-file references must be validated by `npm run validate:data`.
- Schema changes require migration notes and updates to `docs/data/schema-index.md`.
- Generated files are not edited by hand.
```

---

# 28. 专题文档建议

```text
docs/
├─ architecture/
│  ├─ overview.md
│  ├─ runtime-flow.md
│  ├─ battle-simulation.md
│  ├─ path-system.md
│  ├─ app-game-bridge.md
│  └─ plugin-contracts.md
│
├─ design/
│  ├─ core-pillars.md
│  ├─ tower-system.md
│  ├─ enemy-system.md
│  ├─ blocker-system.md
│  ├─ combat-pipeline.md
│  ├─ wave-system.md
│  └─ innovation-hooks.md
│
├─ data/
│  ├─ content-pipeline.md
│  ├─ schema-index.md
│  ├─ effect-schema.md
│  └─ behavior-schema.md
│
├─ ui/
│  └─ portrait-layout.md
│
├─ art/
│  ├─ asset-pipeline.md
│  └─ depth-and-occlusion.md
│
├─ quality/
│  ├─ testing.md
│  ├─ determinism.md
│  ├─ performance-budget.md
│  └─ visual-testing.md
│
├─ workflows/
│  ├─ execution-plans.md
│  ├─ feature-development.md
│  └─ map-authoring.md
│
└─ adr/
   ├─ README.md
   └─ ADR-0001-fixed-step-simulation.md
```

每份专题文档只回答一个问题。建议结构：

```md
# 标题

## 目的
## 边界
## 核心接口
## 数据流
## 不变量
## 常见错误
## 验证方式
## 相关文件
## 相关ADR
```

不要把所有系统重新汇总成第二份巨型总文档。

---

# 29. PLANS.md 模板

```md
# Execution Plan

## Goal

一句话说明玩家可见结果。

## Non-goals

明确本次不处理什么。

## Relevant guidance

- `docs/...`
- `src/.../AGENTS.md`

## Current state

现有实现、限制和已知问题。

## Proposed design

接口、数据流、模块归属和兼容策略。

## Files to change

- 修改：
- 新增：
- 删除：

## Data/schema impact

是否影响配置、存档、ID或导出脚本。

## Test plan

- 单元：
- 模拟：
- E2E：
- 视觉：

## Implementation steps

- [ ] ...
- [ ] ...
- [ ] ...

## Risks and rollback

风险、监控方式和回退策略。

## Completion evidence

实际执行命令、结果、截图和剩余问题。
```

---

# 30. 初始化建议

## 30.1 使用官方模板

优先使用 Phaser 官方 React + TypeScript + Vite 模板，并以模板当前依赖版本为准，不在技术文档里永久锁死旧版本。

典型流程：

```bash
git clone https://github.com/phaserjs/template-react-ts portrait-tower-defense
cd portrait-tower-defense
npm install
npm run dev
```

随后：

```bash
npm install zod zustand
npm install -D vitest @playwright/test eslint prettier tsx
```

## 30.2 初始化后第一批工作

不按玩法内容规模划分，而按技术基础划分：

```text
1. 1080×1920画布与安全区
2. BattleWorld + 固定Tick
3. Command/Event
4. PathDefinition + RouteSampler
5. MapDefinition与编辑工具
6. Enemy移动
7. Tower索敌和攻击
8. Damage/Status
9. Barracks拦截
10. Wave系统
11. React/Phaser Bridge
12. 数据校验
13. Debug Overlay
14. Headless Simulation Test
15. Playwright竖屏测试
16. 微创新插件接口
```

这些是后续创新能够安全叠加的底座，不代表首版玩法范围。

---

# 31. 最重要的工程不变量

1. **战斗结果不能依赖动画是否播放完成。**
2. **敌人真实位置不能由Tween决定。**
3. **BattleScene不能成为系统容器和业务逻辑集合。**
4. **表现层不能修改战斗真实状态。**
5. **具体塔和敌人不能通过大量类型判断硬编码。**
6. **微创新通过稳定扩展点接入，不直接侵入全部系统。**
7. **所有随机战斗都能用seed复现。**
8. **所有运行时内容都经过Schema校验。**
9. **所有高频对象都不进入React状态。**
10. **根AGENTS.md保持短小，详细知识按索引渐进读取。**

---

# 32. 官方参考

- [Phaser Vite TypeScript Template](https://github.com/phaserjs/template-vite-ts)
- [Phaser React TypeScript Template](https://github.com/phaserjs/template-react-ts)
- [Phaser Scale Manager](https://docs.phaser.io/phaser/concepts/scale-manager)
- [Phaser Curves Path](https://docs.phaser.io/api-documentation/class/curves-path)
- [Phaser PathFollower](https://docs.phaser.io/api-documentation/class/gameobjects-pathfollower)
- [Phaser NineSlice](https://docs.phaser.io/api-documentation/class/gameobjects-nineslice)
- [OpenAI Codex：AGENTS.md](https://developers.openai.com/codex/agent-configuration/agents-md)
- [OpenAI Codex：Customization](https://developers.openai.com/codex/customization/overview)
- [OpenAI Codex：Best Practices](https://developers.openai.com/codex/learn/best-practices)
- [OpenAI Codex：Browser Games](https://developers.openai.com/codex/use-cases/browser-games)

---

# 33. 最终推荐

项目从一开始按以下边界搭建：

```text
Phaser负责战斗表现
BattleWorld负责战斗真相
React负责WebApp与复杂工具
JSON/Zod负责内容
Vitest负责规则
Playwright负责真实竖屏体验
AGENTS.md负责硬规则与查询入口
docs/负责按需披露的项目知识
```

这样后续无论加入肉鸽、自走棋、技能BD、卡牌、动态路径、背包构筑或地图机关，都能作为规则模块进入，而不是重写整套塔防。
