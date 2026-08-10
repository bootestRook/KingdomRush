# 运行时流程

1. React 挂载 `#game-root`，创建 `GameBridge` 与 Phaser 实例。
2. `BootScene` 进入 `PreloadScene`，资源就绪后进入 `BattleScene`。
3. `PreloadScene` 载入复用自 `F:\testProject` 的荒漠地图底图。
4. `BattleScene` 装配经 Zod 解析的内容、`BattleWorld`、`BattleRunner`、`BattlePresenter`、输入适配和 `GameBridge`。
5. Phaser 每帧把真实 `delta` 交给 Runner；Runner 以 30 Tick/s 推进 World。
6. World 先消费 Command，再按固定系统顺序推进状态并产生 Domain Event。
7. Presenter 读取快照/事件并处理塔基点击、塔选择和拖拽；所有意图经 Bridge 转成 Command。
8. Bridge 向 React 发布低频只读摘要；React 显示 HUD、建造、三选一和结算面板。
