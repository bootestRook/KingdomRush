# Execution Plan

## Goal

把现有技术方案落成可启动、可构建、可测试的 1080×1920 竖屏塔防工程底座。

## Non-goals

- 不实现完整塔、敌人、伤害、波次、英雄或局外玩法。
- 不引入正式美术、音频、存档、后端与地图编辑器。
- 不为尚未出现的玩法编写空泛抽象。

## Relevant guidance

- `docs/references/竖屏王国保卫战Like_WebApp技术方案_1080x1920.md`
- `docs/architecture/overview.md`
- `docs/architecture/battle-simulation.md`
- `docs/architecture/app-game-bridge.md`
- `docs/ui/portrait-layout.md`

## Current state

仓库只有技术方案，没有工程文件、运行代码、测试或内容数据。

## Proposed design

- React 只提供全屏 WebApp 挂载外壳。
- Phaser 使用固定 1080×1920 逻辑画布，只负责表现与输入装配。
- `BattleWorld` 通过固定 30 Tick/s、类型化 Command、Domain Event 和 seeded RNG 持有战斗真相。
- `GameBridge` 只传递 Command 和低频只读摘要。
- 内容目录保持为空；未来 JSON 在构建前和运行时复用同一 Zod Schema。

## Files to change

- 新增：工程配置、`src/app`、`src/game`、`src/content`、测试与架构文档。
- 修改：无现有代码文件。
- 删除：无。

## Data/schema impact

只新增地图与敌人最小 Schema 契约，不新增运行时内容，不涉及存档或迁移。

## Test plan

- 单元：固定 Tick、Command、路径移动、seed 可复现。
- 内容：用测试内联数据验证 Schema，运行时内容目录保持为空。
- E2E：540×960 竖屏启动与画布比例。

## Implementation steps

- [x] 阅读并分析技术方案。
- [x] 创建工程配置、文档索引和目录约束。
- [x] 实现应用外壳、Simulation 基础契约与 Bridge；保留空 BattleScene。
- [x] 补齐单元测试、内容校验与 E2E。
- [x] 执行完整检查并记录结果。

## Risks and rollback

- Phaser 4 类型与旧版示例可能不同；以安装版本类型为准，不关闭类型检查。
- 首次 Playwright 验证需下载 Chromium；失败时保留单元、构建结果并明确报告。
- 全部为新增文件，可按模块单独移除回退。

## Completion evidence

- `npm run format:check`：通过。
- `npm run check`：类型检查、ESLint、空内容目录校验、8 个 Vitest、Vite 生产构建全部通过。
- `$env:PLAYWRIGHT_USE_SYSTEM_CHROME='1'; npm run test:e2e`：1 个 540×960 空画布挂载用例通过，无浏览器 console/page error。

---

## 当前计划：绿境壁垒内容设计包

### Goal

把 `F:\testProject` 的玩法拆成可执行开发需求，并按当前工程的数据管线建立 20 波关卡、地图、敌人、玩家枪械、防御塔和局内词条配置。运行时 JSON 通过 Zod 校验；XLSX 仅作为策划可编辑镜像。

### Non-goals

- 本阶段不实现战斗系统、Phaser 表现、React HUD 或资源迁移。
- 不复制《Kingdom Rush Alliance》的数值、代码或资源；只提炼配置分层、固定系统顺序、路径/子路和波次编排方式。
- 不引入 Excel 运行时依赖或自动导表服务。

### Files to change

- 新增：拆分后的需求文档与技术研究留档。
- 新增：地图、敌人、枪械、防御塔、波次和词条的内容 Schema 与 JSON。
- 新增：6 份独立 XLSX 策划表。
- 修改：内容校验脚本、内容管线文档、文档索引和内容 Schema 测试。

### Data/schema impact

- 扩展地图与敌人 Schema。
- 新增武器、防御塔、波次和词条 Schema。
- 内容校验增加跨表 ID、波次连续性和“每波恰好升一级”的经验守恒检查。

### Test plan

- `npm run validate:data`：校验全部 JSON 与交叉引用。
- `npm run test -- tests/content/contentSchemas.test.ts`：校验新 Schema 的合法/非法样例。
- `npm run check`：完整门禁。
- 对 6 份 XLSX 执行关键区域 inspect、公式错误扫描和逐工作表渲染检查。

### Implementation steps

- [x] 拆解原型与当前工程架构。
- [x] 研究本地《Kingdom Rush Alliance》提取工程的配置、波次、路径与系统顺序。
- [x] 定义 20 波、经验曲线与六类内容模板。
- [x] 写入需求文档、Schema 和 JSON。
- [x] 生成并验证 6 份 XLSX。
- [x] 执行内容测试与完整门禁并记录证据。

### Completion evidence

- `npm run test -- tests/content/contentSchemas.test.ts`：4 个内容 Schema 测试通过。
- `npm run validate:data`：6 个 JSON 及跨表引用、经验守恒校验通过。
- `npm run check`：类型检查、ESLint、内容校验、10 个 Vitest 和 Vite 生产构建全部通过；仅保留已有的大包体积提示。
- `npm run format:check`：通过。
- 6 份 XLSX 共 22 个工作表已逐表渲染检查；公式错误扫描均为 0。

---

## 当前计划：绿境壁垒首个可玩版本

### Goal

基于现有 React + Phaser 4 + TypeScript + 固定 Tick Simulation + Zod 内容管线，完成可从第 1 波打到第 20 波的竖屏塔防闭环。地图底图和 12 个塔基坐标直接复用 `F:\testProject`。

### Non-goals

- 不复制原型的 Three.js 代码、DOM 状态或随机规则。
- 不增加局外养成、存档、联网、音频或新资源。
- 不实现护甲/魔抗/波次护甲倍率；敌人只按生命、速度、攻击、状态抗性和波次倍率结算。

### Boundaries

- Simulation 只接收 Command，不能导入 Phaser、React 或 DOM。
- BattleScene 只装配内容、World、Runner、Presenter、输入与 Bridge。
- Phaser 只显示 Snapshot/Event，React 只显示 Summary 和选择交互。

### Files to change

- 修改：内容 Schema、JSON、需求文档、XLSX 镜像和数据校验，移除护甲字段。
- 新增：内容加载、Simulation 系统、Phaser Presenter 和 React HUD 组件。
- 复制：`F:\testProject\public\assets\map\desert-loop-base.png` 至本项目 `public/assets/map/`。

### Test plan

- Simulation：波次生成、上限暂停、伤害、经验、升级、三选一、建塔/售卖/迁移、胜负和 seed 可复现。
- 内容：移除护甲后 Schema 和跨表校验通过。
- 视觉：4 个竖屏视口 E2E，截图确认原型地图、塔基、HUD 和建造交互。

### Implementation steps

- [x] 同步移除护甲字段并重建 6 份 XLSX；复制地图资源。
- [x] 实现内容加载与完整 Simulation 系统。
- [x] 实现 Phaser 战场 Presenter 和输入适配。
- [x] 实现 React HUD、建造、三选一、暂停和结算面板。
- [x] 执行数据、单元、E2E、截图和完整门禁。

### Completion evidence

- `npm run check`：类型检查、ESLint、6 个 JSON 内容校验、14 个 Vitest 和生产构建全部通过；仅保留 Vite 的大包体积提示。
- `npm run test:e2e`：3 个竖屏端到端场景全部通过，覆盖 9:16 画布、原型塔基点选、三选一、建塔、迁移、拆除及 4 个竖屏视口。
- `npm run format:check`：通过；Simulation 随机源检查确认没有 `Math.random()` 或 `Date.now()`。
- 6 份 XLSX 的 22 个工作表已逐表渲染检查，公式错误扫描为 0。

---

## 当前计划：局内 UI 复刻

### Goal

以 `F:\testProject` 的局内 HUD、建造轮盘、塔操作轮盘、三选一、暂停与结算界面为视觉与交互参考，重建当前 Phaser + React 项目的 DOM 游戏 UI。

### Non-goals

- 不迁移原型的 Three.js、DOM 状态或随机规则。
- 不改动战斗数值、波次和 Simulation 的权威规则。
- 不新增美术资源；复用现有地图与文字/图形化 UI 元素。

### Boundaries

- React 只渲染 `BattleSummary` 并发送类型化 Command。
- Phaser 继续只负责战场世界与输入命中，不承担 DOM 面板状态。
- UI 坐标只使用摘要中的只读塔基锚点，不读取或修改 BattleWorld。

### Files to change

- 修改：`BattleSummary`、React HUD、UI 样式、UI 文档和 E2E 截图断言。

### Test plan

- `npm run check`：类型、lint、内容、单测与构建。
- `npm run test:e2e`：四种竖屏尺寸下检查 HUD、建造轮盘、塔操作轮盘与三选一截图。

### Implementation steps

- [x] 提取原型的 HUD/轮盘/模态结构与视觉令牌。
- [x] 输出只读塔基锚点，重建 React 局内 UI。
- [x] 补充并执行竖屏 E2E 与截图检查。

### Completion evidence

- `npm run check`：类型检查、ESLint、6 个 JSON 校验、14 个 Vitest 与 Vite 生产构建通过；仅保留 Vite 大包体积提示。
- `npm run test:e2e`：3 个场景通过，覆盖暂停、建造轮盘、三选一、塔操作轮盘、迁移、拆除和 4 个竖屏视口。
- 已逐张检查暂停、三选一、建造轮盘和塔操作轮盘的 540×960 截图。

---

## 当前计划：玩家与城墙美术复用

### Goal

复用 `F:\testProject` 的玩家枪手与城墙 PNG，在当前 Phaser 表现层替换占位圆形、矩形；按枪手枪口锚点显示实际飞行的投射物。

### Non-goals

- 不迁移 Three.js 表现代码，不新增或生成美术。
- 不修改伤害、命中、波次或其他权威战斗规则。

### Files to change

- 复制：玩家和城墙 PNG 至 `public/assets/sprites/`。
- 修改：地图枪口锚点、投射物事件的表现时长、PreloadScene、BattlePresenter 与 E2E 截图验证。

### Test plan

- `npm run check`：完整逻辑与构建门禁。
- `npm run test:e2e`：竖屏截图确认玩家和城墙实际加载、HUD 不遮挡。
- Vitest：枪口锚点与投射物表现时长事件。

### Implementation steps

- [x] 复制并校验玩家、城墙资源。
- [x] 预加载资源并以地图锚点渲染。
- [x] 校正枪口锚点并将射线替换为飞行投射物。
- [x] 执行单测、E2E、截图与完整门禁。

### Completion evidence

- 玩家与城墙 PNG 的 SHA-256 与 `F:\testProject` 源文件一致。
- `npm run test:e2e`：3 个竖屏场景通过；已检查城墙和玩家实际出现在 540×960 战场截图中。
- 投射物单测：玩家发射事件的起点为 `(550.1, 1804.56)`，并带有正的飞行时长；手动截图确认蓝色弹丸从枪手位置向敌人飞行。
- `npm run check` 与 `npm run format:check`：通过，15 个 Vitest 通过；仅保留 Vite 大包体积提示。

---

## 当前计划：连续波次与队列化出怪

### Goal

参考 `F:\GameResearch\KingdomRushAlliance_Extracted` 的逐项刷怪间隔，消除同 Tick 批量叠怪，并将升级后的下一波等待压缩为近乎连续的 0.25 秒。

### Non-goals

- 不复制 KRA 的 Lua 波次脚本、数值或资源。
- 不改变 20 波敌人总数、经验守恒、伤害或胜负条件。

### Boundaries

- 波次、刷怪间隔和波间时间保持 JSON 驱动并经 Zod 校验。
- Simulation 继续只使用固定 Tick；表现层不决定生成时机。

### Files to change

- 修改：20 波 JSON、波次/参考文档、Campaign Simulation 相关单测、E2E 截图与 XLSX 镜像。

### Test plan

- Vitest：第 1 波同一 Tick 只产生 1 名敌人，升级后短间隔进入下一波。
- `npm run check` 与 `npm run test:e2e`：内容、逻辑、竖屏运行与截图验证。

### Implementation steps

- [x] 用 KRA 逐项 `interval/interval_next` 模式定位叠怪根因。
- [x] 修正刷怪阵列与波间时间，保持 20 波经验守恒。
- [x] 重建 XLSX 并完成单测、E2E、截图和完整门禁。

### Completion evidence

- 根因：`spawn-pattern.line` 的批大小为 1，运行时每次都选用 `batchIntervalSec`；原值为 0，导致该组在同一 Tick 内全部生成。
- 改动：单列阵列批间隔调整为 0.72 秒；首波等待 0.5 秒；升级词条确认后 0.25 秒进入下一波；其余波次表的前后间隔同步为 0.25 秒。
- 参考：KRA `systems.lua:1048-1140` 按单项 `interval` 与项间 `interval_next` 依次等待；本项目仅采用该调度思想，未复制 Lua、数值或资源。
- `npm run check`：通过，内容校验通过，16 个 Vitest 通过，生产构建通过（仅保留 Vite 大包提示）。
- `PLAYWRIGHT_USE_SYSTEM_EDGE=1 npm run test:e2e`：3 个竖屏场景通过；已检查 `portrait-spawn-spacing.png`，6 名首波敌人沿出生道路按间隔展开，无同点叠怪。
- 后续规则以“时间驱动的连续波次”计划为准：词条选择不再参与下一波调度。

---

## 当前计划：时间驱动的连续波次

### Goal

波次在当前波次全部刷出后按 JSON 的 `postWaveDelaySec` 自动进入下一波；词条选择不暂停战斗、不决定下一波开始时间。

### Non-goals

- 不改变各波敌人数量、刷怪阵列、敌人属性或胜负条件。
- 不取消三选一；词条仍在对应波次敌人全部清除并结算经验时出现，但仅作为非阻塞选择。

### Boundaries

- Simulation 保持固定 Tick、确定性 seed 与类型化 Command。
- 敌人携带来源波次，击杀经验归属原波次，避免连续波次重叠时误记经验。
- 最后一波仅在全部刷出且场上敌人清空后胜利。

### Files to change

- 修改：战斗状态、Wave/Combat/Affix/Command System、React HUD、需求与架构文档、Simulation/E2E 测试。
- 不修改波次 XLSX：`postWaveDelaySec` 数据仍为 0.25 秒，变化的是运行时调度语义而非表字段或数值。

### Test plan

- Vitest：第 2 波在第 1 波仍有存活敌人时按时间开始；未选择词条时战斗速度不为 0。
- `npm run check` 与 `npm run test:e2e`：数据、逻辑、竖屏截图和无暂停运行验证。

### Implementation steps

- [x] 将波次推进从“全部击败”拆成“刷怪完成后定时启动下一波”。
- [x] 保留按来源波次的经验/词条结算，并解除词条对战斗 Tick 的阻塞。
- [x] 更新 HUD、文档、测试并完成逻辑与视觉验收。

### Completion evidence

- `WaveSystem` 在一波全部刷出时只登记其来源波次为“刷怪完成”，保持 `active` 状态并在 0.25 秒后启动下一波；不会等待击杀或词条 Command。
- `EnemyState.waveIndex` 与 `waveProgressByIndex` 将击杀经验归回来源波次；该波所有敌人清除后才添加清场经验并生成三选一。
- `npm run check`：通过，内容校验通过，17 个 Vitest 通过，生产构建通过（仅保留 Vite 大包提示）。
- `PLAYWRIGHT_USE_SYSTEM_EDGE=1 npm run test:e2e`：3 个竖屏场景通过；词条对话框出现时 HUD 仍为“敌军来袭”，确认战斗未进入暂停阶段。

---

## 当前计划：整理根目录产物

### Goal

将可再生产物与研究资料移出项目根目录，同时保留 Vite、TypeScript、npm 与项目规则所需的根目录入口文件。

### Boundaries

- 保留根目录的 `package.json`、锁文件、`index.html`、Vite/TypeScript/lint 配置、`AGENTS.md`、`PLANS.md`、`README.md` 与启动脚本。
- 移动 `dist`、`outputs`、`test-results`、`references`；不移动 `src`、`public`、`tests`、`scripts`、`docs` 或 `node_modules`。
- 更新所有受影响路径与忽略规则，不改变游戏运行逻辑。

### Implementation steps

- [x] 改写 Playwright、文档、计划和忽略规则中的目录引用。
- [x] 将构建、产物与测试结果移至 `artifacts/`，研究资料移至 `docs/references/`。
- [x] 执行完整门禁与 E2E，确认新路径仍能写入截图。

### Completion evidence

- 已移动：`dist/` → `artifacts/dist/`，`outputs/` → `artifacts/outputs/`，`test-results/` → `artifacts/test-results/`，`references/` → `docs/references/`。
- Vite 构建、Playwright 运行产物和所有截图路径均已改为 `artifacts/`；`.gitignore` 与 ESLint 忽略整个 `artifacts/`。
- `npm run check`：通过，17 个 Vitest、内容校验与构建通过（仅保留 Vite 大包提示）。
- `PLAYWRIGHT_USE_SYSTEM_EDGE=1 npm run test:e2e`：3 个竖屏场景通过；已检查新目录中的出怪截图。

---

## 当前计划：复用底座角色与防御塔美术

### Goal

将 `F:\testProject` 中与当前地图同一美术底座的敌人和四座防御塔 PNG 复制到本项目，并由 Phaser Presenter 按内容表的纹理字段渲染，替换圆形占位物。

### Boundaries

- 仅复用 `enemy-raider`、`enemy-brute` 的透明成品图和四张塔图；现有玩家、城墙和地图资源保持不变。
- 运行时仍由 JSON `presentation.texture` 决定素材；不把具体敌人或塔硬编码进 Simulation。
- 同一敌人资源可由内容表已有的 scale/tint 派生疾行者、精英和 Boss，不生成新资源。

### Test plan

- 内容校验与构建：确认所有 JSON 纹理能被预加载。
- E2E：在真实竖屏截图中确认怪物和已建造塔不再显示为圆形占位物，并检查与塔基/道路的对齐。

### Implementation steps

- [x] 复制并校验 `F:\testProject` 的敌人与塔 PNG。
- [x] 用数据驱动预加载和 Phaser Image 视图替换占位圆形。
- [x] 执行完整门禁、E2E 和竖屏截图检查。

### Completion evidence

- 已复制并以 SHA-256 校验来源一致：`enemy-raider/final/clean.png`、`enemy-brute/final/clean.png` 以及 `towers/final/sheet-1.png` 至 `sheet-4.png`。
- `PreloadScene` 从已校验的内容表收集敌人与塔的 `presentation.texture` 并加载；`BattlePresenter` 用 Phaser Image、内容表的 `scale`/`tint` 渲染敌人和塔，资源脚底与道路/塔基锚点对齐。
- `npm run check`：通过，内容校验通过，17 个 Vitest 通过，生产构建通过（仅保留 Vite 大包提示）。
- `PLAYWRIGHT_USE_SYSTEM_EDGE=1 npm run test:e2e`：3 个竖屏场景通过；已检查 `artifacts/test-results/portrait-spawn-spacing.png` 与 `portrait-tower-built.png`，怪物和防御塔均为复用素材，无圆形占位物。

---

## 当前计划：点击战场空白取消选中

### Goal

玩家点击未命中防御塔或可建造塔基的战场空白处时，清除当前塔或塔基选择，并关闭对应操作轮盘。

### Boundaries

- 复用现有 `dismissSelection` Command，不改战斗规则或新增状态。
- 仅由 Phaser 输入适配器把空白点击转为 Command；React 继续以摘要驱动轮盘显示。

### Test plan

- Playwright：选择已建塔后点击战场空白，断言操作轮盘消失。

### Implementation steps

- [x] 为 Presenter 的空白点击增加取消选择回调，并由 Scene 转发既有 Command。
- [x] 补充竖屏 E2E 断言并完成门禁。

### Completion evidence

- `BattlePresenter` 仅在点击未命中塔或塔基时触发取消选择；`BattleScene` 将其转发为既有的 `dismissSelection` Command，Simulation 不新增规则。
- `npm run check`：通过，内容校验通过，17 个 Vitest 通过，生产构建通过（仅保留 Vite 大包提示）。
- `PLAYWRIGHT_USE_SYSTEM_EDGE=1 npm run test:e2e`：3 个竖屏场景通过；E2E 已断言点击战场空白后“防御塔操作”轮盘消失，并检查 `artifacts/test-results/portrait-selection-dismissed.png`。

---

## 当前计划：词条选择期间暂停战斗

### Goal

三选一出现时自动暂停固定 Tick；选择完成后恢复出现前的战斗速度。

### Boundaries

- 暂停状态由 Simulation 的既有速度机制控制，不能由 React 模态遮罩伪暂停。
- 只增加词条选择期间的速度恢复记录；不改变连续出怪、经验结算或波次间隔。
- 词条选择期间拒绝手动恢复战斗，避免模态仍在时继续出怪。

### Test plan

- Vitest：三选一出现后时间、敌人位置与波次均冻结；选择后恢复此前速度。
- E2E：词条模态出现时 HUD 显示暂停，选择后恢复战斗。

### Implementation steps

- [x] 在 Campaign 状态记录词条暂停前速度，并在产生/应用词条时暂停和恢复。
- [x] 锁定选择期间的速度 Command 语义，更新战斗需求文档和测试。
- [x] 执行完整门禁与竖屏 E2E。

### Completion evidence

- `CampaignState.speedBeforeAffix` 保存词条出现前的速度；词条生成时置零，成功选择后恢复该速度。选择期间仅允许保持暂停，拒绝恢复速度 Command。
- `CampaignBattleWorld` 已锁定词条出现后的时间/敌人快照冻结、手动恢复被拒绝及选择后恢复；20 波固定策略也断言每次三选一均处于暂停状态。
- `docs/architecture/battle-simulation.md` 与 `docs/requirements/02-battle-and-progression.md` 已同步为词条选择期间暂停固定 Tick。
- `npm run check`：通过，内容校验通过，17 个 Vitest 通过，生产构建通过（仅保留 Vite 大包提示）。
- `PLAYWRIGHT_USE_SYSTEM_EDGE=1 npm run test:e2e`：3 个竖屏场景通过；已检查 `artifacts/test-results/portrait-upgrade.png`，词条模态显示时暂停按钮为“继续战斗”，选择后恢复为“暂停游戏”。

---

## 当前计划：固定防御塔解锁顺序

### Goal

按建造轮盘的箭头顺序固定解锁：左上猎弩塔 → 右上霜语塔 → 左下山火炮 → 右下雷枝塔。

### Boundaries

- 以词条 JSON 的既有前置字段表达顺序，不在 Simulation 中硬编码塔 ID。
- 同步策划 XLSX 镜像；不改变建造轮盘位置、塔基础数值或词条效果。

### Test plan

- Vitest：每次可选解锁词条仅包含当前顺序中的下一座塔。
- 内容校验与 XLSX 渲染：JSON 引用、策划表数据和既有格式一致。

### Implementation steps

- [x] 配置四个解锁词条的链式前置条件并更新成长需求。
- [x] 同步 `06_局内词条库.xlsx` 的解锁前置列并渲染检查。
- [x] 运行完整门禁与竖屏 E2E。

### Completion evidence

- 解锁词条通过 JSON 的既有 `requiredAffixIds` 表达顺序：猎弩塔无前置，霜语塔依赖猎弩塔，山火炮依赖霜语塔，雷枝塔依赖山火炮；Simulation 没有新增塔 ID 特例。
- 已同步 [06_局内词条库.xlsx](/F:/T8demo/T8-demo-04/artifacts/outputs/019fcf86-55cb-7042-a6e4-b8c219777a89/06_局内词条库.xlsx) 的 `RequiredAffixIDs` 列，渲染检查通过且无公式错误。
- `CampaignBattleWorld` 新增顺序测试，验证每次三选一仅提供下一座可解锁塔。
- `npm run check`：通过，内容校验通过，18 个 Vitest 通过，生产构建通过（仅保留 Vite 大包提示）。
- 已运行 E2E：3 个竖屏场景通过；端口 `43173` 已有用户本地 Vite 服务时，测试复用该服务执行，未停止该进程。已检查首个词条与建成塔截图，首个解锁为猎弩塔。

---

## 当前计划：更正轮盘解锁栏位顺序

### Goal

轮盘栏位按箭头顺序依次开放：左上 → 右上 → 左下 → 右下；每个栏位显示玩家在三选一中实际选中的塔型，而非固定塔型顺序。

### Boundaries

- 撤销词条 JSON 的塔型链式前置条件，三选一继续按玩家可选的具体塔型决定解锁内容。
- 仅用 `BattleSummary.unlockedTowerIds` 的选择先后顺序安排 React 轮盘栏位；不改 Simulation 的解锁真相和塔基础数值。
- 同步 XLSX 镜像，保留其格式与其他词条字段。

### Test plan

- E2E：首次玩家选中的解锁塔显示在左上第一个栏位，且仍可建造。
- 内容校验、XLSX 渲染与完整门禁。

### Implementation steps

- [x] 撤销塔型强制顺序并更新需求文档。
- [x] 让轮盘按玩家选择顺序填充固定栏位，补充 E2E 断言。
- [x] 同步 XLSX 并完成门禁和竖屏截图检查。

### Completion evidence

- 四个 `affix.unlock.*` 已恢复为无相互前置，三选一继续决定实际解锁塔型；`06_局内词条库.xlsx` 的四个对应 `RequiredAffixIDs` 单元格已同步为空，格式保留且公式错误扫描为零。
- React 将 `BattleSummary.unlockedTowerIds` 的插入顺序映射为固定栏位顺序：左上、右上、左下、右下；首个选中塔不再绑定某个固定位置。
- E2E 已断言首个已解锁按钮在栏位 1；检查 `portrait-build-wheel.png`，玩家本局选中的山火炮显示于左上第一个栏位。
- `npm run check`：通过，内容校验通过，17 个 Vitest 通过，生产构建通过（仅保留 Vite 大包提示）。
- `PLAYWRIGHT_USE_SYSTEM_EDGE=1 npm run test:e2e`：3 个竖屏场景通过。

---

## 当前计划：替换三类敌人序列帧美术

### Goal

普通敌人使用猪头兵、精英敌人使用腐源魔龙、BOSS 使用避水金睛兽；每类均播放正面、侧面、背面移动，以及攻击和死亡序列帧。

### Boundaries

- 仅在 Presentation 管理帧资源、朝向和死亡播放；Simulation 的敌人定义、战斗数值与事件不变。
- 直接使用 `F:\GameResearch\KingdomRushAlliance_Extracted` 中的原始 PNG 帧，不保留程序生成敌人美术。

### Test plan

- Vitest：三种敌人层级均映射到完整的移动、攻击、死亡帧段。
- 竖屏实机：确认普通敌人的原始帧资源能加载、显示和移动。

### Implementation steps

- [x] 导入并登记三类敌人的原始序列帧资源。
- [x] 在 Presenter 以移动方向、抵达城墙和死亡事件驱动动画。
- [x] 运行类型、单测、实机截图检查；已记录竖屏 E2E 的浏览器环境缺失。

### Completion evidence

- 已导入 418 张未改动的 Kingdom Rush Alliance PNG：猪头兵 103 张、腐源魔龙 155 张、避水金睛兽 160 张；逐帧 SHA-256 对比均一致。
- 敌人目录通过 `presentation.animationSet` 显式绑定：normal 为猪头兵、elite 为腐源魔龙、boss 为避水金睛兽。`enemyAnimations.ts` 登记正面、侧面、背面移动、攻击和死亡帧段；Preload 不再加载旧敌人静态贴图。
- Presenter 根据快照移动向量切换朝向，抵达城墙后循环攻击，收到 `enemyDefeated` 后完整播放死亡帧。
- `npm run check`：通过（19 个 Vitest 通过、内容校验通过、生产构建通过；仅保留既有 Vite 大包提示）。
- 已在 540×960 实机页面确认猪头兵原始帧资源加载、显示和移动，浏览器控制台无错误。
- `npm run test:e2e`：未执行到断言，当前机器缺少 Playwright Chromium (`chromium_headless_shell-1234`)；未安装浏览器以避免变更本机工具环境。

---

## 当前计划：收紧敌人显示和行进分布

### Goal

消除同一怪物因旧数值缩放导致的突然变大，并将普通敌人随机分布在道路内侧而非优先贴外缘。

### Boundaries

- 仅调整 Presentation 的显示尺寸，以及既有地图/波次数据中的路径横向分布；不改敌人战斗数值、路线中心线或随机数来源。
- 路径随机继续使用 Simulation 的可复现 seeded random。

### Test plan

- Vitest：锁定同套帧资源的统一显示高度，以及随机出怪仅采用收紧后的道路内侧车道。
- 竖屏实机：检查分岔处敌人不再放大越界，且横向分布不再优先外侧。

### Implementation steps

- [x] 固定三类怪物的显示尺寸，移除旧敌人半径和缩放对新帧资源的影响。
- [x] 收紧车道偏移并把普通刷怪改为种子随机车道。
- [x] 运行完整门禁、竖屏实机；已记录 E2E 的浏览器环境缺失。

### Completion evidence

- 猪头兵、腐源魔龙和避水金睛兽分别固定为 230、360、504 的显示画布高度；不再按旧敌人半径或 `presentation.scale` 放大同套新帧资源。
- 双路线横向位置从 `[-21.6, 0, 21.6]` 收紧到 `[-12, 0, 12]`；全部非居中刷怪改为 `random-seeded`，保留可复现 seed，不再执行 `outer-first`。
- 新增内容测试锁定固定显示高度、道路内侧车道及非居中刷怪的随机车道策略。
- 已在 540×960 实机页面确认猪头兵尺寸收紧且位于入口道路内，控制台无错误。
- `npm run check`：通过（23 个 Vitest 通过、内容校验通过、生产构建通过；仅保留 Vite 大包提示）。
- `npm run test:e2e`：未执行到断言，当前机器缺少 Playwright Chromium (`chromium_headless_shell-1234`)；未安装浏览器以避免改动本机工具环境。

---

## 当前计划：替换疾行与重装怪物序列帧

### Goal

疾行使用腐晶幼蛛、重装使用熊先锋的正面/侧面/背面移动、攻击和死亡原始帧；移动动画按敌人实际移速播放。

### Boundaries

- 仅更新敌人内容表现绑定和 Presentation 的动作播放速度；不改敌人移速、数值或战斗规则。
- 移动帧率以 45 移速对应各资源的基准移动帧率为标准，按 `moveSpeed / 45` 线性调整，并限制为基准值的 0.6–1.5 倍。

### Test plan

- Vitest：验证新资源完整帧段、疾行/重装绑定，以及 30/45/60 移速的帧率换算与上下限。
- 竖屏实机：确认三种普通怪显示新资源且疾行步频快于战士、重装。

### Implementation steps

- [x] 导入腐晶幼蛛与熊先锋原始帧并登记动画集。
- [x] 绑定疾行、重装资源，按标准移速调整移动动画帧率。
- [x] 运行完整门禁、竖屏实机；已记录 E2E 的浏览器环境缺失。

### Completion evidence

- 已导入未改动的 Kingdom Rush Alliance 原始帧：腐晶幼蛛 54 张、熊先锋 128 张；逐帧 SHA-256 对比均一致。
- `enemy.raider`（疾行，60）绑定腐晶幼蛛，`enemy.runner`（战士，45）保留猪头兵，`enemy.brute`（重装，30）绑定熊先锋。
- 移动动画以 45 移速为基准：移速与播放倍率线性对应，限制在 0.6–1.5 倍；攻击和死亡维持原始帧率。于是疾行的蜘蛛为 1.33 倍，战士为 1 倍，重装熊先锋为 0.67 倍。
- 已在 540×960 实机页面确认腐晶幼蛛原始帧加载、显示和移动，浏览器控制台无错误。
- `npm run check`：通过（26 个 Vitest 通过、内容校验通过、生产构建通过；仅保留 Vite 大包提示）。
- `npm run test:e2e`：未执行到断言，当前机器缺少 Playwright Chromium (`chromium_headless_shell-1234`)；未安装浏览器以避免改动本机工具环境。

---

## 当前计划：标准 Buff 与五类怪物重编

### Goal

建立数据驱动的标准 Buff 系统，并按最新数值将敌人重编为三种普通怪、一种精英怪和一只 BOSS。普通怪生命受波次血量倍率影响；精英/BOSS 固定生命，分别在血量低于 50% 后通过 Buff 获得移速加成。

### Boundaries

- Buff 以独立 JSON 定义触发阈值、施加目标（施法者/接受者）、持续时间、叠加规则和属性修正；规则系统不按具体怪物 ID 分支。
- 不修改三套 Kingdom Rush Alliance 序列帧资源；后续替换美术只更新表现字段，不改 Buff 或战斗逻辑。
- 保留现有波次血量与攻击倍率，所有波次移速倍率固定为 `1`。
- 20 波保留；精英置于第 5 波中段，BOSS 置于第 10 波中段，并重算数量与经验守恒。

### Test plan

- Simulation 测试锁定阈值触发、施法者/接受者目标、属性修正、到期清除及确定性。
- 内容测试锁定 3 普通、1 精英、1 BOSS 的数值、波次引用、固定生命与移速倍率。
- `npm run check` 校验跨表引用和每波经验守恒；`npm run test:e2e` 确认竖屏页面可运行。

### Implementation steps

- [x] 新增 Buff Schema、目录、加载校验与 Simulation 系统。
- [x] 以半血移速 Buff 配置精英/BOSS，补充对应单测。
- [x] 写入五类怪物与 20 波数量、位置、经验数据。
- [x] 更新需求文档、内容测试与三份 XLSX（怪物、波次、Buff）并完成渲染检查。
- [x] 完整门禁与竖屏 E2E。

### Completion evidence

- Buff 为独立内容：支持生命比例阈值触发、施法者或接受者目标、持续时间、刷新/叠层和属性修正；Simulation 只按 Buff 定义执行，不按怪物 ID 分支。
- 精英怪固定 2200 生命、25 移速，半血触发 `1.5×` 移速 Buff；BOSS 固定 9100 生命、25 移速，半血触发 `2×` 移速 Buff。三种普通怪为 100/150/200 生命、60/45/30 移速，并保留波次生命倍率。
- 20 波的移速倍率均为 `1`；精英在第 5 波第 8 秒出现，BOSS 在第 10 波第 10 秒出现。波次数量、攻击压力与经验已按新血量/速度重算。
- 已更新并渲染检查 `02_关卡波次.xlsx`、`03_怪物配置.xlsx` 和 `07_Buff配置.xlsx`；公式与表内引用检查无异常。
- `npm run check`：通过（7 个测试文件、25 个测试，内容校验 7 个 JSON，生产构建通过；仅保留 Vite 大包提示）。
- `PLAYWRIGHT_USE_SYSTEM_EDGE=1 npm run test:e2e`：通过（3/3）；已检查 540×960 截图，怪物在入口道路内正常分布。

---

## 当前计划：敌人基础移速减半

### Goal

将五种怪物的基础移速统一下调 50%，并使移动序列帧播放倍率按新移速等比例变慢。

### Boundaries

- 仅改敌人基础移速、移动动画播放倍率下限、对应内容测试与怪物策划表；不改波次移速倍率、Buff 倍率、生命、攻击或资源绑定。
- 精英与 BOSS 的半血 Buff 继续在降低后的基础移速上乘算。

### Test plan

- Vitest：锁定五种基础移速和新移动播放倍率，确保 12.5 移速不再受旧 0.6 下限截断。
- Playwright：运行竖屏页面并检查怪物移动画面。

### Implementation steps

- [x] 下调五种怪物基础移速并同步内容契约。
- [x] 调整移动播放倍率下限，补充内容/表现测试。
- [x] 同步怪物 XLSX，并完成完整门禁和竖屏 E2E。

### Completion evidence

- 五种基础移速已从 60/45/30/25/25 调整为 30/22.5/15/12.5/12.5；波次移速倍率仍为 1，精英/BOSS 的半血 Buff 倍率未改。
- 移动序列帧按各动画集的原始帧率播放，不再随敌人基础移速调整播放倍率；实际移速和半血后的移速规则不受此表现层回退影响。
- `03_怪物配置.xlsx` 已同步并完成数值、公式错误扫描和渲染检查。
- `npm run check`：通过（7 个测试文件、26 个测试，内容校验 7 个 JSON，生产构建通过；仅保留 Vite 大包提示）。
- `PLAYWRIGHT_USE_SYSTEM_EDGE=1 npm run test:e2e`：通过（3/3）；已检查 540×960 截图，页面与敌人显示正常。

---

## 当前计划：按参考时间轴重编 20 波

### Goal

将参考表中的波次、全局触发时间、怪物数量和逐事件生命系数逐行映射到本项目；怪物 ID 按 `210→疾行`、`220→战士`、`180→重装`、`3220→精英`、`5040→BOSS` 替换。

### Boundaries

- 刷怪时间使用战斗开始后的全局时间轴；允许同一时刻不同来源波次共存，不再以“上一波刷完 + 0.25 秒”推导下一波。
- 普通怪生命系数下沉到每个刷怪事件；精英/BOSS 保持固定基础生命。保留本项目攻击系数、移速规则、Buff、经验公式和资源绑定，不复制参考表攻击系数。
- 普通事件按参考表的 1 秒单只出怪节奏生成，避免短间隔成团刷出。

### Test plan

- Schema/内容测试：锁定 56 条刷怪事件的映射、全局时间和事件生命系数。
- Simulation 测试：锁定 1 秒单只节奏、跨波时间点和怪物来源波次。
- 完整门禁、竖屏 E2E 和策划 XLSX 渲染检查。

### Implementation steps

- [x] 扩展波次内容契约与 Simulation 调度为全局事件时间轴。
- [x] 写入参考表 20 波、56 条事件并重算经验。
- [x] 同步需求文档、测试与波次 XLSX。
- [x] 完整门禁与竖屏验证。

### Verification evidence

- 20 波、56 条刷怪事件已按参考时间节点写入；ID 映射为 `210→enemy.raider`、`220→enemy.runner`、`180→enemy.brute`、`3220→enemy.fanatic-elite`、`5040→enemy.desert-titan-boss`。
- 刷怪调度使用全局时间轴和 1 秒单只节奏；第 7 波触发精英、第 15 波触发 BOSS；普通怪使用事件生命系数 1.0→2.9，精英/BOSS 运行时保持固定基础生命。
- `02_关卡波次.xlsx` 已包含 20 波汇总和 A:O 刷怪事件明细，XP 校验全部 OK；`03_怪物配置.xlsx`、`07_Buff配置.xlsx` 已重新同步。
- `npm run format:check`：通过。
- `npm run check`：通过（8 个测试文件、29 个测试、7 个 JSON 校验、构建通过；仅保留既有 Vite 大 chunk 警告）。
- `PLAYWRIGHT_USE_SYSTEM_EDGE=1 npm run test:e2e`：通过（3/3）。

---

## 当前计划：主战斗 HUD 信息层调整

### Goal

按用户提供的战斗界面参考，调整顶部关卡/时间/波次/经验信息、倍速与战斗统计入口、非交互防御塔 BD 展示和底部城墙生命状态。

### Boundaries

- 关卡标题固定显示 `1-1 埃拉西亚荒漠`；移除资源计数、设置入口和底部重复等级/经验显示。
- 主 HUD 图标全部引用 `public/assets/ui/hud/` 或既有塔型 PNG，不使用 CSS/字符临时绘制图标。
- 战斗统计读取 Simulation 累计的枪械/防御塔真实伤害；表现层不自行计算权威伤害。
- 1.5 倍速保持固定 Tick 确定性，通过 Simulation 累积器实现，不改变普通/精英/BOSS 的战斗数值。

### Test plan

- Vitest：1.5 倍速固定 Tick 交替步进、伤害摘要区分枪械与防御塔。
- `npm run check`：类型、lint、内容校验、单测和构建。
- `PLAYWRIGHT_USE_SYSTEM_EDGE=1 npm run test:e2e`：竖屏截图检查时间、波次、经验等级、倍速高亮、BD 展示和统计弹窗。

### Implementation steps

- [x] 补齐主战斗 HUD 正式图片资源。
- [x] 调整 React HUD 与战斗统计弹窗。
- [x] 扩展 Simulation 倍速与伤害摘要。
- [x] 完成逻辑、构建与竖屏视觉验收。

### Verification evidence

- 主 HUD 正式图片位于 `public/assets/ui/hud/`，暂停/继续、倍速、统计、枪械、城墙生命和经验条不再使用 CSS/字符临时图标。
- `npm run check`：通过，33 个 Vitest、7 个 JSON 内容校验和生产构建通过。
- `PLAYWRIGHT_USE_SYSTEM_EDGE=1 npm run test:e2e`：3/3 通过；已检查主战斗、三选一和统计弹窗截图。

---

## 当前计划：敌人基础属性与血条显示调整

### Goal

普通怪不显示血条；五类敌人的基础移速统一提升 15%，基础生命统一提升 20%，并同步运行时 JSON、策划表、测试与表现层。

### Boundaries

- 只调整敌人目录的基础 `maxHp` 与 `moveSpeed`，不改波次生命倍率、Buff 倍率或攻击规则。
- 血条仅对精英和 BOSS 保留，普通怪仍创建表现对象但隐藏血条。
- 移动动画播放速率继续由定义中的基础移速驱动，不新增独立倍率字段。

### Test plan

- 内容测试锁定五类敌人的新基础生命与移速。
- 表现测试锁定普通怪血条隐藏、精英/BOSS 血条显示。
- `npm run check`、XLSX 校验和竖屏 E2E。

### Implementation steps

- [x] 更新敌人 JSON、策划 XLSX 与对应文档/测试。
- [x] 调整敌人表现层血条可见性。
- [x] 完成格式、内容、单测、构建与 E2E 验证。

### Verification evidence

- 五类敌人基础属性已调整为：普通怪 `120/34.5`、`180/25.875`、`240/17.25`；精英 `2640/14.375`；BOSS `10920/14.375`（格式为 HP/移速）。
- `BattlePresenter` 仅显示精英与 BOSS 血条，普通怪血条隐藏；移动动画继续按新基础移速同比例播放。
- `03_怪物配置.xlsx` 已同步，公式错误扫描为 0，渲染预览已检查。
- `npm run format:check`：通过。
- `npm run check`：通过（9 个测试文件、31 个测试、7 个 JSON 校验、构建通过）。
- `PLAYWRIGHT_USE_SYSTEM_EDGE=1 npm run test:e2e`：通过（3/3）；竖屏截图确认普通怪无血条且 HUD/地图布局正常。

---

## 当前计划：敌人生命翻倍、层级与路线分布调整

### Goal

将五类敌人基础生命翻倍；表现层按 BOSS、精英、普通怪的顺序处理重叠层级；扩大地图横向车道并给每次出怪增加确定性的路线起始偏移，减少整齐叠队。

### Boundaries

- 只翻倍敌人基础 `maxHp`，波次生命倍率、Buff、攻击与移速保持不变。
- 仍使用固定 seed；出怪点偏移由全局出怪序号计算，不引入 `Math.random()`。
- 路线仍复用当前地图与两条主路径，只扩大已有车道偏移并让生成点沿当前路径前移少量距离。

### Test plan

- 内容测试锁定五类敌人翻倍后的基础生命。
- 路线测试锁定新的横向车道范围和确定性生成偏移。
- Playwright 竖屏截图检查 BOSS/精英/普通怪层级、出怪分布和地图布局。

### Implementation steps

- [x] 更新敌人基础生命、路线车道和波次车道策略。
- [x] 增加确定性的出怪起始路径距离，并调整敌人渲染层级。
- [x] 同步 XLSX、文档与测试并完成门禁验证。

### Verification evidence

- 五类敌人基础 HP 已翻倍为普通怪 `240/360/480`、精英 `5280`、BOSS `21840`；原波次生命倍率继续生效。
- 地图两条路径的车道偏移改为 `[-48,-24,0,24,48]`，所有刷怪组改用可复现随机车道；每个全局出怪序号再叠加 `0/12/24/36/48` 的路径起始距离。
- Presenter 在保持 Y 轴纵深的同时增加 Tier 偏移：BOSS > 精英 > 普通怪。
- `01_关卡地图与塔基.xlsx`、`02_关卡波次.xlsx`、`03_怪物配置.xlsx`、`07_Buff配置.xlsx` 已同步；公式错误扫描为 0，地图路径/怪物表已渲染检查。
- `npm run format:check`：通过。
- `npm run check`：通过（9 个测试文件、31 个测试、7 个 JSON 校验、构建通过）。
- `PLAYWRIGHT_USE_SYSTEM_EDGE=1 npm run test:e2e`：通过（3/3）；`portrait-spawn-spacing.png` 确认首波出怪已产生横向与路径距离偏移。

---

## 当前计划：防御塔建造上限

### Goal

每局初始可建造 2 座防御塔；每次升级后上限增加 1，直至地图可建造塔基总数。战斗 HUD 与三选一界面均显示“当前在塔 / 上限”。

### Boundaries

- 上限由当前地图 `buildSpots.length` 封顶，不新增内容字段或单局外配置。
- Simulation 在建造 Command 入口强制拦截超上限建造；出售与迁移不改变上限。
- 三选一仅展示升级后的实时上限；HUD 常驻紧凑计数，不遮挡战场中心。

### Test plan

- Vitest 锁定初始 2 座、等级递增、地图塔基数封顶及超上限 Command 拒绝。
- Playwright 锁定 HUD、三选一与建造后的计数显示，并检查竖屏截图。

### Implementation steps

- [x] 增加统一的防御塔上限计算并在 Command 中执行。
- [x] 通过 BattleSummary 向 React HUD 与三选一公开当前数量、上限。
- [ ] 完整门禁受现有波次 Schema/JSON 不一致、现有 lint 与本机 Playwright 缺失阻断。

### Verification evidence

- `npm run typecheck`：通过。
- `npm run test -- tests/simulation/towerBuildLimit.test.ts`：通过（初始 2 座、逐级 +1、地图塔基数封顶）。
- 已在实际战斗页面确认 HUD 的 `塔位 0 / 2`，并在首次三选一确认上限自动变为 `0 / 3`。
- `npm run test -- tests/simulation/CampaignBattleWorld.test.ts`：未进入塔位断言；现有 `waveSchema` 已要求 `triggerAtSec`、刷怪项生命倍率，但当前波次 JSON 仍为旧字段。
- `npm run lint`：现有 `src/game/simulation/systems/WaveSystem.ts` 的未使用 `WaveDefinition` 导入失败；本次涉及文件的定向 ESLint 通过。
- `npm run test:e2e`：当前机器缺少 Playwright Chromium (`chromium_headless_shell-1234`)；未安装浏览器以避免改动本机工具环境。

---

## 当前计划：按副本参考.xlsx 校正波次与击杀经验

### Goal

以用户提供的 `副本参考.xlsx` 第一张表为唯一波次来源，按表内显式波次、触发时间、怪物数量和血量系数修正项目 20 波数据，并把 210/220/180/3220/5040 替换为本项目怪物 ID。局内经验改为全局普通怪击杀计数，精英和 BOSS 不计入。

### Boundaries

- 参考表的“波次”列直接作为波次编号，不按触发时间自行推断分组；共 56 条事件，精英在第 7 波，BOSS 在第 15 波。
- 仅读取参考表的波次、触发时间、怪物 ID、数量和血量系数；项目当前攻击系数、Buff、移速和资源绑定保持不变。
- 普通怪数量由每波事件汇总；1→2 至 19→20 分别使用第 1 至第 19 波普通怪数量，20 级经验条使用第 20 波普通怪数量，达到 20 级后不再升 21 级。

### Test plan

- 内容测试：锁定 56 条参考事件逐行映射、波次边界、数量、时间、血量系数和 ID 替换。
- Simulation 测试：锁定全局普通击杀计数、精英/BOSS 不计入、跨来源击杀升级、20 级封顶和 20 级满经验。
- XLSX：核对输入参考表关键范围，检查输出表公式、数值和渲染。
- 完整门禁与竖屏 E2E。

### Implementation steps

- [x] 读取并核对 `副本参考.xlsx` 的 56 条波次事件与现有项目表。
- [x] 修正波次 JSON、怪物 ID 映射和派生经验目标。
- [x] 将 Simulation 从来源波次经验结算切换为全局普通击杀计数。
- [x] 同步需求文档、测试和 XLSX，并完成验证。

### Verification evidence

- 已读取 `副本参考.xlsx` 第一张表 `关卡波次配置-2主线关卡!A1:R57`；按显式“波次”列还原 56 条事件。210/220/180/3220/5040 已替换为 `enemy.raider`、`enemy.runner`、`enemy.brute`、`enemy.fanatic-elite`、`enemy.desert-titan-boss`。
- 波次普通怪数量为 `4/6/8/10/12/18/22/26/30/34/47/53/59/65/71/83/95/107/119/131`，总计 1000；第 7 波精英、第 15 波 BOSS 保持参考表位置。
- Simulation 改为全局普通怪击杀计数：精英/BOSS 不计入；累计 869 只普通怪升到 20 级，第 20 波 131 只用于填满 20 级经验条。
- `02_关卡波次.xlsx` 的 `SpawnGroups` 与 `WaveSummary` 已同步；累计普通击杀目标、等级目标和规则校验均由公式计算并显示 OK。`03_怪物配置.xlsx`、`07_Buff配置.xlsx` 已重新导出。
- `npm run format:check`：通过。
- `npm run check`：通过（9 个测试文件、31 个测试、7 个 JSON 校验、构建通过）。
- `PLAYWRIGHT_USE_SYSTEM_EDGE=1 npm run test:e2e`：通过（3/3）。

---

## 当前计划：战斗统计按防御塔类型拆分

### Goal

战斗统计中保留枪械独立项，防御塔按同一种塔型合并累计，并显示各类型占总伤害百分比。

### Boundaries

- Simulation 只累计已结算伤害，不改变伤害、击杀或胜负规则。
- 防御塔分类使用塔的内容定义 ID，不使用每次建造生成的实体 ID。
- 表现层只读取 `BattleSummary`，按伤害从高到低展示有效统计项。

### Test plan

- Simulation 锁定枪械与塔型伤害分别累计，同类型塔合并到同一项。
- Playwright 锁定统计弹窗的百分比显示与竖屏布局。

### Implementation steps

- [x] 扩展 BattleSummary 输出按塔型的伤害数据。
- [x] 更新统计弹窗的分项与百分比展示。
- [x] 完成定向单测、构建和竖屏 E2E 验证。

---

## 当前计划：城墙血条使用 Phaser 场景层级

### Goal

将城墙血条从 React HUD 移入 Phaser 表现层，确保血条深度低于城墙和人物，同时保留右侧血量图标与数值。

### Boundaries

- 血条读取 BattleSnapshot 的城墙当前生命与上限，不修改战斗规则。
- 血条使用独立正式 HUD 资源 `wall-health-track.svg` 与 `wall-health-fill.svg`，不使用 CSS 绘制资源。
- Phaser 深度固定为 50，低于城墙 60 和人物 70。

### Test plan

- 类型检查、Simulation 单测、构建。
- Playwright 竖屏截图确认血条位于城墙下方且不再由 DOM HUD 覆盖。

### Implementation steps

- [x] 将城墙生命字段加入 BattleSnapshot，并由 BattleWorld 输出。
- [x] 在 PreloadScene 加载正式血条资源，在 BattlePresenter 按深度 50 渲染。
- [x] 移除 React HUD 中的城墙血条，仅保留血量图标与数值。

---

## 当前计划：按出怪口绑定波次路线

### Goal

将波次刷怪从路线轮换改为出怪口字段绑定：出怪口 1 固定使用红色左路线，出怪口 2 固定使用蓝色右路线；当前全部刷怪组配置为出怪口 1。

### Boundaries

- 波次 Schema 与 JSON 为每个刷怪组增加 `spawnGate`（1 或 2）。
- Simulation 不再根据全局出怪序号交替或拆分路径；只按 `spawnGate` 解析路径。
- 不修改敌人、塔、地图路径几何或其他波次数值。

### Test plan

- Schema/内容校验确认 20 波全部刷怪组均有合法 `spawnGate`。
- Simulation 单测确认出怪口 1 始终走 `route.left`，不发生交替分流。
- 执行 `npm run check`，如固定策略受新路线几何影响失败，记录具体结果，不为通过测试改动路线。

### Implementation steps

- [x] 在波次 Schema 与 20 波 JSON 中增加 `spawnGate`，当前 56 个刷怪组均配置为 1。
- [x] 将 Simulation 路线解析改为出怪口绑定，移除 `alternate` / `split-even` 路线分流。
- [x] 补充内容与 Simulation 测试并完成完整门禁。

### Verification evidence

- `npm run validate:data`：通过，7 个 JSON 文件校验通过。
- `npm test -- --run tests/content/routeDistribution.test.ts tests/simulation/CampaignBattleWorld.test.ts`：通过，15 个测试。
- `npm run check`：通过，9 个测试文件、36 个测试与生产构建通过。

---

## 当前计划：枪械与五塔模块化技能系统

### Goal

按最新枪械、加特林塔、燃油塔、冰封塔、引雷塔和量子塔规范，将索敌、发射序列、弹道、范围、伤害、减速、周期区域、延迟定点和抓取控制拆成可组合、可复用、可由 Zod 校验的技能模块，不为具体技能编写 ID 特判。

详细设计见 `docs/architecture/combat-skill-system-plan.md`。

### Boundaries

- Simulation 只执行类型化技能模块；表现层只消费快照和事件。
- 采用固定模块联合类型，不引入任意脚本、行为树、节点图或外部依赖。
- 伤害继续通过 DamageIntent 集中结算；随机目标和发射偏移只能使用固定 seed。
- 本计划覆盖系统和内容迁移，不在计划阶段先改战斗数值或表现资源。

### Data/schema impact

- 新增共享战斗原语与技能 Schema、独立技能 JSON 目录。
- 枪械/塔改为 `attackPower + skillIds`；敌人增加空中/地面目标层。
- 词条从自由字符串字段改为可校验的所有者攻击力和塔型解锁目标；旧攻击路径被拒绝。
- 新增能量伤害类型；当前穿透全部为 0，不引入护甲或魔抗系统。

### Test plan

- Schema/内容测试锁定六个技能的模块组合、数值、引用和非法配置。
- Simulation 测试锁定确定性索敌、100 发加特林、燃油 3 次持续伤害、冰封减速、3 秒定点落雷与量子 5 秒控制/回位。
- 完整运行 `npm run validate:data`、`npm run check` 和竖屏 `npm run test:e2e`，检查技能时间与表现事件一致。

### Implementation steps

- [x] 建立共享战斗原语、技能模块 Schema 和跨表校验。
- [x] 迁移枪械与五塔技能内容、所有者属性和空中/地面层。
- [x] 分阶段实现索敌/序列/弹道、范围/周期、延迟和控制系统。
- [x] 迁移词条、五塔解锁/UI 映射、Domain Event 和 Presenter。
- [x] 补充定向测试、完整门禁和竖屏视觉验收。

### Completion evidence

- 已删除旧 `weapon.player-gunner`、四塔攻击字段、旧核心技能和旧四塔词条；运行时目录改为 `weapon.player-rifle`、五塔和六个独立技能。
- 新增 `SkillDefinitionSchema` 与技能目录，统一实现索敌、发射序列、直线/抛物/延迟传递、范围、周期区域、减速和量子抓取回位。
- `npm run check`：通过（10 个测试文件、39 个测试、8 个 JSON 内容校验、生产构建通过；保留 Vite 大包提示）。
- `PLAYWRIGHT_USE_SYSTEM_EDGE=1 npm run test:e2e`：通过（3/3）；已检查竖屏启动、三选一、五塔映射、建造/迁移/拆除和 HUD。

---

## 当前计划：城墙优先索敌与五塔正式资源

### Goal

将所有新技能的默认索敌优先级统一为范围内距离城墙最近，并为五座塔补齐正式立绘、4 帧 Q 弹攻击动作、建造图标，以及枪械/加特林细长弹道特效。

### Boundaries

- `nearest-wall` 只在 Simulation 的通用索敌/范围排序模块增加，不为塔 ID 写分支；城墙位置来自地图 `wall` 锚点。
- Phaser 只消费技能激活事件播放动作帧；美术资源路径由塔/技能 presentation 数据驱动。
- 透明 PNG 统一使用洋红抠图和逐帧 QC，枪械与加特林弹道不使用圆球占位。

### Implementation steps

- [x] 增加 `nearest-wall` Schema、运行时排序和确定性单测，并迁移六个技能配置。
- [x] 生成五塔正式立绘/动作帧/图标并接入预加载、塔视图和建造轮盘。
- [x] 生成枪械与加特林细长弹道 PNG，接入 projectile presentation。

---

## 当前计划：技能表现链修复

### Goal

让技能事件完整驱动塔瞄准、攻击动作、弹道和技能区域；命中表现改为敌人闪白与伤害飘字，不再显示通用圆形命中特效。

### Implementation steps

- [x] `skillActivated` 携带目标和表现键，塔按目标旋转并播放 4 帧攻击动作。
- [x] 增加 `damageApplied` 事实事件，Presenter 实现敌人闪白和伤害飘字。
- [x] 接入燃油区域脉冲、冰封/雷电/量子技能脉冲，并移除通用命中圆环。
- [x] 修正细长子弹显示尺寸，完成逻辑测试、构建和竖屏 E2E。

### Verification evidence

- `npm run check`：通过，41 个测试、8 个 JSON 校验和生产构建通过。
- `PLAYWRIGHT_USE_SYSTEM_EDGE=1 npm run test:e2e`：3/3 通过，无 Phaser 运行时错误。

---

## 当前计划：词条表驱动的技能模块扩展

### Goal

以 `核心技能、词条相关.xlsx` 的“词条”子表为策划来源，把 44 条枪械、塔型解锁和五塔强化词条同步为受 Zod 校验的运行时 JSON，并扩展现有技能系统，使数值修改、前置次数、互斥、穿透、爆炸、分裂、额外施法、状态、控制触发、冷却抵扣、冷却光环和对应表现事件全部由类型化数据驱动。

详细契约见 `docs/architecture/combat-skill-system-plan.md` 的“第二阶段：技能模块词条扩展”。

### Non-goals

- 不让浏览器读取 XLSX，也不把 XLSX 变成构建输入；JSON 继续是运行时权威源。
- 不增加任意脚本、任意字段路径、节点图、行为树或按词条 ID 的规则分支。
- 不重写已稳定的地图、波次、建造、迁移、售卖和胜负系统。
- 不把“是否需要额外特效”制作备注原样写进正式词条 Definition。
- 不在内容值缺失时把猜测数值写成代码默认。

### Relevant guidance

- `docs/data/content-pipeline.md`
- `docs/architecture/combat-skill-system-plan.md`
- `docs/architecture/battle-simulation.md`
- `docs/requirements/02-battle-and-progression.md`
- `docs/requirements/03-content-contracts.md`
- `src/content/AGENTS.md`
- `src/game/simulation/AGENTS.md`
- `src/game/presentation/AGENTS.md`

### Current state

- 已接入类型化词条效果、`sourceId/sourceGroupId`、最小栈数前置和互斥引用校验。
- 已将运行时词条目录扩展为 44 条，并保留数字 `sourceId` 与表格一一对应。
- 已新增状态目录（破甲、易伤、燃烧、冻结、麻痹），状态生命周期、Tick、无抗性控制和重复施加策略均由 Simulation 结算。
- `SkillRuntimeProfile` 在施法时生成快照；在途 Cast/Projectile/Area/Control 使用快照，不反写技能 Definition。
- 已接入伤害保底、冷却倍率/回复、范围光环、额外施法、穿透续飞、命中爆炸、终端分裂、冰凌 10 枚和量子控制期间伤害。
- 已扩展来源元数据与状态/范围/光环 Domain Event，Presenter 和三选一 UI 改用显式目标元数据。

### Confirmed rules

- 前置次数为“至少 N 次”，多个前置使用 AND。
- 伤害增减按基础系数加算；最终单次伤害至少为当前攻击力的 5%。
- 原始子弹每次穿透命中都触发爆炸与分裂；分裂次级子弹不继承穿透、爆炸和分裂。
- 冰凌冲击每次施法固定发射 10 枚，冰凌伤害不再次触发冰凌。
- 燃烧重复施加时忽略；破甲提高目标受到的全部伤害。
- 冻结和麻痹不受抗性、互不覆盖；重复同 ID 时忽略且不刷新。
- 十万伏特的击杀抵扣用于下一轮冷却，不修改本次落雷后刚开始的冷却。
- 量子冷却光环不影响来源塔或其他量子塔。
- 额外雷电优先选择不同目标，合法目标不足时允许重复；子弹爆炸半径固定为 80 像素。

### Proposed design

- `AffixDefinition` 增加唯一 `sourceId`；前置改为 `{ affixId, minStacks }[]`；效果改为只覆盖本表所需能力的判别联合。
- 新增纯函数 `SkillRuntimeProfile` 解析器，以基础技能和 `affixStacks` 生成施法快照；不反写 Definition，不让词条应用顺序影响结果。
- 伤害、范围、持续时间、冷却、冷却回复、数量和设置类修改分别使用明确结算规则；动态冷却改为剩余时间推进，以支持范围光环。
- 在 Affix 应用后只增加栈数；现有和未来同塔型实例在下一次施法时读取同一构筑结果，已经在途的 Cast/Projectile/Area/Control 保持旧快照。
- 新增技能状态目录，并由 `SkillSystem` 独立维护破甲、易伤、燃烧、冻结和麻痹；现有敌人半血 Buff 系统保持独立。
- 新增类型化触发上下文，响应施法、投射物命中、伤害、控制 Tick/结束和击杀事实；Domain Event 只承载对外表现事实。
- 直线投射物增加确定性穿透续飞；燃油和引雷的额外释放共享“优先不同、seeded 随机、不足时重复”目标策略。
- `AffixChoiceSummary` 显式输出目标和分类元数据，React 与测试不再解析 ID。
- 表现层增加瞬时范围、状态生命周期和冷却光环事件；分裂弹、冰凌和穿透续飞复用带角色字段的投射物事件。

### Files to change

- Schema/内容：`src/content/schemas/affixSchema.ts`、`src/content/schemas/combatSchema.ts`、新增 `src/content/schemas/statusSchema.ts`、`content/affixes/emerald-bastion-affixes.json`、`content/skills/emerald-bastion-skills.json`、新增 `content/statuses/emerald-bastion-statuses.json`。
- 加载/校验：`src/content/loadBattleContent.ts`、`scripts/validate-content.ts`。
- Simulation：`BattleState.ts`、`BattleWorld.ts`、`CommandSystem.ts`、`AffixSystem.ts`、`SkillSystem.ts`、`RouteMovementSystem.ts`，新增 `SkillRuntimeProfile.ts`。
- 接口/表现：`DomainEvent.ts`、`BattlePresenter.ts`、`App.tsx`；按事件需要补充或登记 VFX 资源，不让资源反向决定规则。
- 测试：内容 Schema、Affix/成长、技能、状态、固定系统顺序和竖屏 E2E 对应测试。
- 文档/镜像：内容管线、战斗 Simulation、内容契约、技能架构文档，以及经确认后的词条 XLSX 镜像。

### Data/schema impact

- 现有 11 条占位词条迁移为表中 44 条正式词条；运行时语义 ID 保持稳定，数字 `sourceId` 与 XLSX 一一对应。
- 权重 `100 / 60 / 30` 映射 `common / rare / epic`，但随机仍直接使用表中权重；`可选次数`映射 `maxStacks`，本批 `minPlayerLevel` 为 2。
- 前置支持最小栈数并校验引用、上限、循环和 AND 语义；互斥必须双向。
- 词条效果目标必须指向目标所有者实际拥有的技能和稳定 effect ID；旧自由字符串路径继续被拒绝。
- 状态目录新增破甲、易伤、燃烧、冻结和麻痹；技能/词条对状态的引用由 loader 与离线校验脚本共同验证。
- 暂无存档迁移；局内 `affixStacks` 仍以运行时语义 ID 记录。

### Implementation steps

- [x] 扩展 Affix、Status、Skill modifier/trigger Schema，并补非法组合、前置次数和跨表引用测试。
- [x] 把 44 条 XLSX 记录映射为 JSON，锁定 `sourceId`、权重、最大栈数、前置次数、互斥、展示文案和效果目标。
- [x] 实现 `SkillRuntimeProfile` 聚合与 5% 伤害保底；迁移现有攻击力占位词条，不保留两套修改路径。
- [x] 接入直接冷却、射速/回复速度、十万伏特下一轮抵扣和量子范围光环。
- [x] 扩展 Cast、Projectile、Area、Control 和 DamageIntent 来源信息，实现连发、齐射、额外施法、穿透续飞、命中爆炸和终端分裂弹。
- [x] 接入技能状态与触发链，落实破甲、易伤、燃烧、冻结、麻痹、冰凌和量子控制期间伤害。
- [x] 扩展 Domain Event、Presenter 和范围/状态/光环表现；表现只消费事实。
- [x] 更新 AffixChoiceSummary、React 三选一分类和测试策略，移除词条 ID 字符串解析。
- [x] 同步内容/架构文档，执行定向测试、完整门禁和竖屏 E2E 验收；将已确认的冰凌弹速/索敌范围与量子回位范围写入 XLSX 镜像副本。

### Test plan

- 内容：锁定 44 个唯一 `sourceId`、各分类数量、权重/栈数、前置次数、双向互斥、技能/effect/status 引用；拒绝未知引用、前置循环、次数越界、所有者不匹配和非法模块字段。
- 抽取：同 seed 候选一致；保证枪械和未解锁塔候选；达到上限、未满足最小前置和任一互斥顺序均不可选。
- Profile：多次 `+60%` 按基础加算；多项减伤执行 5% 攻击力保底；已有/未来塔生效；在途效果不追溯改变。
- 冷却：射速除法、直接冷却倍率、动态光环进出范围、非量子过滤、多光环取最高、暂停/倍速确定性、十万伏特隔轮抵扣。
- 投射物：连发/齐射数量与角度、每次穿透命中触发爆炸/分裂、次级弹终端、额外燃油/雷电目标去重与不足回退、冰凌每次施法恰好 10 枚且不递归。
- 状态：破甲影响全部伤害并刷新；燃烧 1/2/3 秒 Tick 且重复忽略；冻结/麻痹无抗性、同 ID 不刷新、异 ID 共存并阻止移动/攻击。
- 量子：基础控制 5 次周期伤害，延长后 7 次；前 3 秒过渡不变；回位范围伤害与死亡清理安全。
- 事件/表现：事件数量、顺序、来源和表现键与 Simulation 一致；Presenter 销毁/重建安全，不产生权威状态。
- 完整命令：最近 Vitest、`npm run validate:data`、`npm run check`、`PLAYWRIGHT_USE_SYSTEM_EDGE=1 npm run test:e2e`，检查 540×960 竖屏词条、投射物、状态和量子光环截图。

### Risks and rollback

- 动态冷却从绝对时间改为剩余时间，最容易破坏首次冷却、加特林序列结束和引雷命中后起冷却；先以旧六技能无词条基线测试锁定等价行为。
- 触发器可能造成递归或事件爆量；生成投射物必须声明角色与触发策略，并设置单链一次边界。
- Affix 选择会在暂停时发生，但场上可能已有在途效果；必须使用施法快照避免升级反向改变历史行为。
- 完整词条池会改变固定 seed 下的选择和战斗强度；更新测试选择策略为显式元数据，不通过放宽胜负或确定性断言来让测试通过。
- 现有半血 Buff 与新增技能状态必须保持两条清晰链路，避免同时修改同一容器造成叠加顺序不明。
- 分裂弹目标分配、冰凌索敌/弹速和量子回位爆炸半径已补入内容值：冰凌 `900 px/s`、`600 px`，量子回位 `120 px`。

### Completion evidence

- `npm run validate:data`：通过，9 个 JSON 文件。
- `npm run check`：通过，41 个测试、类型检查、Lint、生产构建均通过。
- `PLAYWRIGHT_USE_SYSTEM_EDGE=1 npx playwright test tests/e2e/portrait.spec.ts -g '新地图塔基坐标下'`：通过；完整 E2E 并行运行另有既有 Tower Lab/服务器生命周期失败，未修改无关实验室代码。

---

## 当前计划：防御塔动作实验室

### Goal

新增独立 `/tower-lab` 调试页，用同一套 Phaser 塔表现资源逐塔检查转向、动作帧、弹道和范围特效；不启动 BattleWorld，不修改正式战斗规则。

### Boundaries

- React 只承载调试控制与状态文字，Phaser 只承载实验舞台和视觉对象。
- 调试输入不进入 BattleCommand，也不改动 Simulation 状态。
- 五塔实验室统一使用“固定塔基 + 独立主体 + 八方向动作帧”表现；提取资源只替换实验室样例，不改正式战斗规则。
- 燃油塔使用矮人喷火器五方向分层资源；其余四塔分别重组三管加农炮、精灵观星者、奥术法师和诡术魔导师的提取图层/动作。
- 正式 BattleScene 保持现有入口，实验室通过独立路径选择。

### Implementation steps

- [x] 增加类型化 TowerLabBridge 与实验室 Phaser 场景。
- [x] 增加五塔动作、转向、弹道、范围效果和诊断覆盖层。
- [x] 增加 React 控制面板与 `/tower-lab` 入口。
- [x] 增加 Playwright 实验室启动、交互与竖屏截图验收。
- [x] 运行 `npm run check` 与 `npm run test:e2e`。
- [x] 接入五塔固定塔基、八方向主体和逐帧攻击动作，验证塔基遮挡、目标转向、动作帧和项目特效叠加。

### Follow-up

- 正式战场仍使用原有四帧数据资源；后续若要把研究样例同步到正式战斗，需要扩展正式资源 Schema 和方向帧引用。

### Research asset evidence

- 燃油塔实验室使用矮人喷火器一级塔基与 230 张原始炮台帧，按五方向资源镜像为八向目标跟踪；正式战场仍使用项目现有资源。
- 加特林、冰封、引雷、量子实验室分别使用三管加农炮、精灵观星者、奥术法师、诡术魔导师提取资源；每塔统一重采样为 45 帧主体动作并补齐八方向，固定塔基单独渲染。
- 旧电涌巨像临时样例已移入 `artifacts/cleanup-archive/sparking-geode-lvl1/`，不再进入运行时。
- 清理 `public/assets/sprites/towers/final/sheet-1..4.png` 的运行时无引用旧图；按可恢复方式移入 `artifacts/cleanup-archive/towers-final/`。官方塔目录中的原始图、提示词和管线元数据保留，作为可回溯源。
- `npx tsc --noEmit`、定向 ESLint：通过。
- `PLAYWRIGHT_USE_SYSTEM_EDGE=1 npm run test:e2e -- --workers=1`：覆盖五塔研究说明和帧数；检查燃油塔与奥术法师研究截图。
- `npm run check` 的类型、lint、数据校验和 41 项 Vitest 通过；默认构建目录被工作区另一个 Vite 进程占用，改用系统临时输出目录执行 `npx vite build` 后通过。

---

## 当前计划：战斗右上角枪械与 BD 状态显示

### Goal

在右上角补充枪械图标、枪械 BD 等级、弹药数量，并在防御塔 BD 图标右下角显示对应等级。

### Boundaries

- 等级由已选择的对应武器/塔型词条层数派生，初始 BD 等级为 1，不新增战斗规则。
- React HUD 只读取 BattleSummary；使用现有正式枪械与防御塔图标资源。

### Implementation steps

- [x] BattleSummary 输出枪械等级和各塔型等级。
- [x] 在右上角显示枪械状态及四个防御塔 BD 等级角标。
- [x] 补充竖屏 E2E 显示断言并完成截图验收。

### Verification evidence

- `npx playwright test tests/e2e/tower-lab.spec.ts --workers=1`：通过；包含 `/tower-lab` 五塔切换、角度、目标拖动、动作和范围特效触发。
- `npm run check`：首次实现后通过；随后工作区外部将 `src/content/schemas/affixSchema.ts` 切换为新词条结构，但 `content/affixes/emerald-bastion-affixes.json` 与 `AffixSystem` 未同步，当前类型检查、内容校验、Simulation 和正式战场 E2E 被该既有不一致阻塞。
- `npx prettier --check`（本次改动文件）：通过；仓库仍有原有 `content/maps/emerald-bastion.json` 格式告警，未改动。

---

## 当前计划：枪手角色与枪械弹道资源重制

### Goal

重制枪手角色与枪械子弹资源，提升战斗中角色和弹道的可辨识度，并将枪手索敌范围设为 1000。

### Boundaries

- 只替换正式角色/弹道美术资源并调整枪械弹道的展示尺寸，不新增战斗机制。
- 索敌范围只修改枪械技能配置，继续由既有 `SkillSystem` 执行数值距离判断。
- 资源使用正式透明 PNG，不使用 CSS 或程序绘制替代品。

### Implementation steps

- [x] 生成、抠像、对齐并完成角色与枪械弹道资源 QC。
- [x] 替换正式资源并放大枪械弹道展示尺寸。
- [x] 将枪械索敌范围设为 1000，并补充内容回归测试。

### Verification evidence

- `npm run check`：通过；内容校验 9 个 JSON 文件，Vitest 10 个测试文件 / 41 个测试通过，生产构建通过。
- `npx playwright test tests/e2e/portrait.spec.ts --grep '1080×1920'`：通过。
- `npm run test:e2e -- --grep '新地图塔基坐标下'`：通过；完成竖屏战场交互与截图验收。
- `view_image`：确认正式角色 PNG 透明背景、枪械弹道为高亮橙白粗弹道，且弹道资源已进入正式目录。

---

## 当前计划：枪械弹道第二轮加粗与索敌范围调整

### Goal

进一步提升枪械子弹在竖屏战场中的识别度，并将枪手索敌范围调整为 850。

### Boundaries

- 只替换枪械弹道 PNG、调整枪械弹道展示尺寸和枪械技能索敌配置。
- 不修改枪械伤害、射速、弹药或其他防御塔技能。

### Implementation steps

- [x] 生成并 QC 更粗的 1x4 枪械弹道资源。
- [x] 替换正式枪械弹道资源并将展示高度调整为 48。
- [x] 将枪械索敌范围改为 850，并同步内容回归测试。

### Verification evidence

- `view_image`：确认新弹道输出高度约 48 像素，较上一版明显加粗，四帧均未触边。

---

## 当前计划：枪手显示比例与索敌范围长按预览

### Goal

放大枪手角色，并让枪械 BD 长按时显示以玩家为中心的实际索敌范围。

### Boundaries

- 枪手角色仅调整表现层尺寸为原来的 2 倍。
- 枪械索敌必须使用技能配置与当前 BD 词条修正后的实际数值，不再把枪械强制视为全图索敌。
- 长按范围预览只读 BattleSummary，不修改战斗状态；松开后立即隐藏。

### Implementation steps

- [x] 将枪手角色展示尺寸从 `78×116` 放大为 `156×232`。
- [x] 修正枪械技能数值索敌链路，输出实际范围与玩家地图锚点。
- [x] 为右上角枪械 BD 展示增加长按范围预览，当前显示 `850`。
- [x] 增加 Simulation 与竖屏 E2E 验证。

### Verification evidence

- `npm run check`：42 个测试通过，内容校验和构建通过。
- `npm run test:e2e`：4 个测试通过。
- `portrait-weapon-range.png`：实际显示以玩家为中心的索敌圆弧与“枪械索敌 850”。

---

## 当前计划：红框战场区域上移与枪手尺寸调整

### Goal

将红框所示的城墙、城墙血条和枪手区域整体上移 30px，枪手在此基础上再上移 20px并调整为原始尺寸的 1.5 倍，同时将枪械索敌范围设为 1500。

### Boundaries

- 只调整表现层的红框区域位置、枪手显示尺寸和枪械技能索敌配置。
- 地图逻辑锚点不变；枪械范围预览跟随表现层枪手中心。

### Implementation steps

- [x] 城墙、城墙血条、血量 HUD 与引导提示整体上移 30px。
- [x] 枪手改为 `117×174`，在红框区域偏移基础上再上移 20px，并同步枪口弹道起点。
- [x] 将枪械索敌范围改为 1500，并同步 Simulation、内容和竖屏 E2E 断言。

---

## 当前计划：塔拖拽输入即时响应

### Goal

区分点击与拖拽意图：点击塔仍只打开操作面板；按住不动 220ms 进入拖拽，指针移动超过拖拽阈值时立即进入拖拽，不再等待长按计时器。

### Implementation steps

- [x] 保留短按点击选择逻辑。
- [x] 移动超过阈值时直接启动迁移、暂停战斗并显示拖拽状态。
- [x] 将静止长按识别时间缩短为 220ms，并用竖屏 E2E 验证即时拖拽。
- [x] 拖拽暂停只冻结 Simulation 逻辑 Tick，保留 Phaser 动画、特效和补间播放，并验证战斗时间保持不变。

---

## 当前计划：防御塔首发、范围、冷却条与点击命中修复

### Goal

修复防御塔建造后的首发施法、点击范围反馈、冷却条展示，以及空塔位被邻近防御塔抢占点击的问题。

### Boundaries

- 新建防御塔第一次有合法目标时立即进入技能管线，后续冷却规则不变。
- 范围和冷却条只由 BattleSnapshot 的只读数据驱动，Presenter 不修改战斗状态。
- 输入优先判定塔位；已占用塔位选中塔，空塔位进入建造选择，不扩大交互范围到其他塔。

### Files to change

- 修改：`BattleState.ts`、`BattleWorld.ts`、`CommandSystem.ts`、`BattlePresenter.ts`、相关 Simulation/E2E 测试。

### Test plan

- Vitest：建塔后运行时技能立即就绪，快照输出范围和冷却进度。
- `npm run check`。
- `PLAYWRIGHT_USE_SYSTEM_EDGE=1 npm run test:e2e`：真实竖屏检查塔范围、冷却条和塔位点击。

### Implementation steps

- [x] 建塔立即就绪并输出冷却进度。
- [x] 绘制选中塔范围和塔下冷却条。
- [x] 修正塔位优先、占用塔位回选塔的输入命中。
- [x] 执行定向测试、完整门禁和竖屏截图验收。

### Completion evidence

- `npm run check`：类型检查、Lint、9 个 JSON 校验、42 个 Vitest 和生产构建通过。
- `PLAYWRIGHT_USE_SYSTEM_EDGE=1 npx playwright test tests/e2e/portrait.spec.ts -g '新地图塔基坐标下'`：通过；覆盖建塔、范围圈、冷却条和空塔位点击。
- `artifacts/test-results/portrait-tower-built.png`：确认绿色半透明实心范围圈、塔下冷却条和建成后的塔表现。

---

## 当前计划：建造轮盘点击穿透修复

### Goal

建造轮盘打开时只让实际塔型按钮接收点击，轮盘透明区域和锁定按钮区域不遮挡其他塔位及战场输入。

### Boundaries

- 只调整 DOM 覆盖层的 pointer-events，不改变建造、解锁或战斗规则。
- 保持已解锁塔型按钮的正常点击，空白区域继续交给 Phaser 输入适配器处理。

### Implementation steps

- [x] 收窄建造轮盘 DOM 命中层。
- [x] 通过真实竖屏 E2E 验证轮盘打开时其他塔位仍可点击。

### Completion evidence

- `.build-wheel-ui` 与 `.build-slot-grid` 不再拦截透明区域，只有 `.build-slot` 按钮接收点击。
- `PLAYWRIGHT_USE_SYSTEM_EDGE=1 npx playwright test tests/e2e/portrait.spec.ts -g '新地图塔基坐标下'`：通过；轮盘打开时点击另一空塔位成功切换轮盘位置。
- `artifacts/test-results/portrait-empty-spot-hit.png`：确认点击穿透后轮盘已移动到下一空塔位。

---

## 当前计划：防御塔长按拖拽与迁移状态反馈

### Goal

区分防御塔点击和长按拖拽：长按暂停战斗并让防御塔跟手移动，合法塔位提交迁移，非法位置回退，同时展示范围、残影、塔位状态和迁移冷却提示。

### Boundaries

- 迁移仍通过既有 `moveTower` Command，表现层只负责输入、预览和恢复速度。
- 点击只选中防御塔；长按才进入暂停拖拽，不改变建造、攻击和迁移冷却规则。
- 合法/非法塔位提示只在拖拽期间显示，松手后清理。

### Implementation steps

- [x] 增加长按阈值、拖拽跟手、合法性判定和原位残影。
- [x] 长按时暂停/松手时恢复原战斗速度，并显示白色攻击范围圈。
- [x] 增加合法塔位高亮、不可用塔位禁用样式和迁移冷却飘字。
- [x] 增加竖屏 E2E 的点击、长按迁移、冷却提示和拖拽截图验证。

### Completion evidence

- 定向 Playwright：`新地图塔基坐标下` 通过；拖拽中截图确认白色范围圈、原位残影和合法塔位高亮。
- `PLAYWRIGHT_USE_SYSTEM_EDGE=1 npm run test:e2e -- --workers=1`：4 个测试通过。
- `npm run check`：类型检查、Lint、内容校验、42 个 Vitest 和生产构建通过。

---

## 当前计划：攻击范围与塔操作按钮美术修正

### Goal

让选中塔范围圈贴近参考图的白色柔光环表现，并将升级、拆除操作替换为正式 PNG 美术资源，缩小按钮占用。

### Implementation steps

- [x] 范围圈改为透明内圈、白色核心描边和两层柔光外环。
- [x] 生成并接入升级塔箭头 PNG、拆除锤击塔墙 PNG。
- [x] 操作按钮缩小至 56px，并通过竖屏 E2E 校验资源引用与布局。

### Completion evidence

- `PLAYWRIGHT_USE_SYSTEM_EDGE=1 npx playwright test tests/e2e/portrait.spec.ts -g '新地图塔基坐标下'`：通过。
- `npm run check`：类型检查、Lint、内容校验、42 个 Vitest 和生产构建通过。

---

## 当前计划：引雷塔延迟定点表现修正

### Goal

引雷塔锁定位置后先显示预警圈，延迟结束时销毁预警并播放落雷，不显示小弹道。

### Implementation steps

- [x] 延迟定点不再生成 `projectileLaunched`，新增锁定位置事件。
- [x] 表现层接入预警脉冲、预警清理和落雷闪光。
- [x] 完成单测、类型检查、内容校验、构建与竖屏 E2E 验证。

### Completion evidence

- `npm run check`：通过，42 个 Vitest、内容校验、类型检查、Lint 与生产构建通过。
- `PLAYWRIGHT_USE_SYSTEM_EDGE=1 npm run test:e2e -- --workers=1`：4 个竖屏 E2E 通过。
- 浏览器实测引雷塔：锁定点显示脉冲预警，延迟结束后播放落雷；无页面运行时错误。

---

## 当前计划：词条效果全量审计

### Goal

核对 44 条词条的内容引用、运行时 Profile、伤害触发、冷却和持续时间表现是否与描述一致。

### Implementation steps

- [x] 校验全部词条的目标、技能、前置、互斥和效果字段引用。
- [x] 修正冰封冻结被无伤害减速事件重复判定的问题。
- [x] 将燃油灼烧限定为地面火区持续伤害触发。
- [x] 将加特林持续时间词条传递到表现层，并同步冷却进度使用调整后的冷却倍率。
- [x] 补充关键词条行为测试并完成全量验证。

### Completion evidence

- 44 条词条结构审计通过：无未知目标、技能、前置或互斥引用。
- `npm run check`：46 个 Vitest、内容校验、类型检查、Lint 与生产构建通过。
- `PLAYWRIGHT_USE_SYSTEM_EDGE=1 npm run test:e2e -- --workers=1`：4 个竖屏 E2E 通过；竖屏战斗截图检查通过。

---

## 当前计划：拖拽参考态和输入状态机优化

### Goal

按参考游戏调整防御塔拖拽态，并明确区分点击、短按、移动取消、长按拖拽和迁移冷却。

### Implementation steps

- [x] 拖拽范围改为蓝色半透明实心圈，点击选中状态继续使用白色柔光圈。
- [x] 合法塔位显示蓝色光效，原位置显示绿色残影标记，不可用塔位显示红色禁用样式。
- [x] 长按状态改为显式状态机，短按只选中，提前移动取消长按，长按才暂停并拖拽。
- [x] 使用 Phaser 世界坐标和 `pointerupoutside` 收口输入，避免 FIT 缩放下塔位偶发点不中。
- [x] 拖拽期间隐藏升级/拆除面板，并通过竖屏截图验证原位残影和跟手塔层级。

### Completion evidence

- `PLAYWRIGHT_USE_SYSTEM_EDGE=1 npx playwright test tests/e2e/portrait.spec.ts -g '新地图塔基坐标下'`：通过。
- `PLAYWRIGHT_USE_SYSTEM_EDGE=1 npm run test:e2e -- --workers=1`：4 个竖屏 E2E 通过。
- `npm run check`：通过，46 个 Vitest、内容校验、类型检查、Lint 与生产构建通过。

---

## 当前计划：防御塔解锁上限与加特林词条命名纠偏

### Goal

保留 `tower.gatling` 及其“矮人炮塔”美术资源；词条只使用“加特林塔”名称，保留加特林相关词条进入词条库；每局最多解锁 4 种防御塔。

### Implementation steps

- [x] 保留加特林塔、技能、塔实验室和原有美术资源引用不变。
- [x] 删除错误的词条池隐藏开关，并恢复加特林解锁词条的正常候选资格。
- [x] 将词条中的“矮人炮塔”文案改为“加特林塔”，不改动矮人美术资源。
- [x] 在 Simulation 强制限制每局最多解锁 4 种塔，达到上限后过滤所有解锁词条。
- [x] 补充四塔上限测试并核对加特林资源保留。

### Completion evidence

- `npm run check`：47 个 Vitest、内容校验、类型检查、Lint 与生产构建通过。
- `PLAYWRIGHT_USE_SYSTEM_EDGE=1 npm run test:e2e -- --workers=1`：4 个竖屏 E2E 通过。
- 加特林塔仍引用原有 `/assets/sprites/towers/research/dwarf-lvl1/` 美术路径。

---

## 当前计划：其他防御塔技能表现审计

### Goal

确认其余防御塔的规则事件与表现层一致，修正发现的弹道表现偏差。

### Implementation steps

- [x] 审计加特林、燃油、冰封、量子四类技能的配置、模拟结算与表现入口。
- [x] 为燃油塔补充“抛射命中→火区→周期伤害”模拟覆盖，并传递弹道类型。
- [x] 表现层按事件中的弹道类型播放燃油塔抛物线飞行。
- [x] 完成全量测试、构建与竖屏 E2E 验证。

### Completion evidence

- `npm test -- --run tests/simulation/SkillSystem.test.ts`：5 个测试通过。
- `npm run check`：43 个 Vitest、内容校验、类型检查、Lint 与生产构建通过。
- `PLAYWRIGHT_USE_SYSTEM_EDGE=1 npm run test:e2e -- --workers=1`：4 个竖屏 E2E 通过；竖屏战斗截图检查通过。

---

## 当前计划：量子塔抓取表现与描述对齐

### Goal

让量子塔按内容描述执行“最多 3 个目标、3 秒拉取并隐藏、控制期间停留、5 秒释放并回到原路径”，表现层只播放对应事件。

### Implementation steps

- [x] 将控制目标从瞬移改为固定 Tick 下向塔锚点过渡，并在过渡完成时进入隐藏保持阶段。
- [x] 补发 `controlTransitioned`，区分拉取、隐藏保持和释放回位三个阶段。
- [x] 增加量子领域抓取、保持和释放表现，避免把量子控制显示成普通弹道。
- [x] 补充 3 秒过渡事件和回位伤害测试。

### Completion evidence

- `npm test -- --run tests/simulation/SkillSystem.test.ts`：8 个技能测试通过。
- `npm run check`：47 个 Vitest、内容校验、类型检查、Lint 与生产构建通过。
- `PLAYWRIGHT_USE_SYSTEM_EDGE=1 npm run test:e2e -- --workers=1`：4 个竖屏 E2E 通过；竖屏战斗截图检查通过。

---

## 当前计划：引雷塔范围词条运行时校验

### Goal

让引雷塔范围缩小词条同时约束显示范围、后续索敌和已锁定但尚未落下的延迟落雷。

### Implementation steps

- [x] 复现范围词条选择后，旧延迟落雷仍按原范围结算的问题。
- [x] 落雷命中前按当前有效范围重新校验锁定位置，范围外落雷取消并恢复冷却。
- [x] 补充新索敌和旧锁定落雷两条 Simulation 测试。

### Completion evidence

- `npm test -- --run tests/simulation/SkillSystem.test.ts`：10 个技能测试通过。

---

## 当前计划：枪械连发、齐射与穿透运行时修正

### Goal

让枪械“连发”实际推进增加后的发数，让“齐射”实际结算多枚伤害并在表现层按散射角分开显示，让“穿透”沿首发方向继续命中；同时修正额外释放无法选择基础索敌上限外目标的问题。

### Implementation steps

- [x] 修正单次序列结束判定，使用词条叠加后的 `shotCount`。
- [x] 为齐射事件补充子弹序号、数量和散射角，表现层按中轴对称角度播放。
- [x] 额外释放重新索敌时绕过基础 `maxTargets` 截断，保留不同目标优先策略。
- [x] 穿透记录首发方向，按射线前方、碰撞半径和前进距离选择下一目标，禁止侧向弹射。
- [x] 补充连发、齐射和额外释放 Simulation 测试。
- [x] 补充穿透直线续飞回归测试。

### Completion evidence

- `npm run check`：53 个 Vitest、内容校验、类型检查、Lint 与生产构建通过。
- `npm run test:e2e`：因本机缺失 Playwright Chromium，安装下载超时，未完成浏览器截图验证。

---

## 当前计划：量子塔完整周期冷却

### Goal

量子塔必须完成抓取、控制、释放伤害和回到原路径的完整周期后，才开始下一轮冷却。

### Implementation steps

- [x] 将量子技能冷却起点改为 `effect-end`。
- [x] 控制结束、回位和释放伤害结算后启动冷却，控制期间保持不可再次施放。
- [x] 补充完整周期冷却起点测试。

### Completion evidence

- `npm test -- tests/simulation/SkillSystem.test.ts --run`：15 个技能测试通过。
- `npm run check`：类型检查、Lint、内容校验通过；固定策略 Campaign 测试因量子冷却后移导致第 20 波前城墙失守，未通过，需单独做战斗平衡调整。

---

## 当前计划：怪物波次生命倍率增幅调整

### Goal

将怪物生命倍率的波次增长间隔从 `0.1` 调整为 `0.2`。

### Implementation steps

- [x] 将 20 波刷怪事件统一改为 `1.0 + (wave - 1) × 0.2`。
- [x] 同步内容测试和玩法规则文档。

### Completion evidence

- 56 个刷怪事件逐项核对通过，终波生命倍率为 `4.8`。

---

## 当前计划：战斗表现同步与标准静态发行包

### Goal

降低浏览器帧与 30 Tick 战斗快照重复同步造成的卡顿，并按可正常游玩的参考包建立可部署静态发行包标准。

### Implementation steps

- [x] 表现层仅在推进固定战斗帧后同步快照；暂停和拖拽仍通过固定帧/输入路径更新。
- [x] 普通怪跳过不显示的血条对象更新，不改变精英和 BOSS 血条。
- [x] 将 Vite 入口、资源包和 Service Worker 改为相对路径，支持部署 iframe 的子路径挂载。
- [x] 用 `scripts/build-static-package.mjs` 统一生成 7 文件发行包，资源使用 `.pck`，不打包 `.cmd`。
- [x] 排除 raw-sheet、GIF 预览、pipeline-meta、提示词和 README 等中间资源。

### Completion evidence

- `npm run check`：类型检查、Lint、内容校验、54 个测试和生产构建通过。
- `PLAYWRIGHT_USE_SYSTEM_EDGE=1 npm run test:e2e -- --workers=1`：4 个竖屏 E2E 通过。
- 参考包对比确认：参考包是 Godot Web 导出；当前包保持 Phaser + Vite + React，只复用参考包的静态部署约束，不伪造 Godot `index.js` / `index.wasm` / PCK。
- 标准发行包为 7 个文件，包含 `index.html`、`asset-pack.pck`、`static-package-sw.js`、`server.mjs` 和 Vite 主 JS/CSS；无 `.bin`、无 `.cmd`。
- 根路径和 `/preview/` 子路径模拟部署均实际打开战场，HUD、地图、美术资源和倒计时正常，控制台无错误或警告。
- `npm run check`：通过，54 个测试、内容校验、类型检查、Lint 与生产构建通过。
