# React / Phaser Bridge

## 目的

避免 React 与 Phaser 共享可变战斗对象，同时保留类型安全的控制和低频信息展示。

## 契约

- `send(command)`：React 提交类型化战斗 Command。
- `bindCommandSink(handler)`：BattleScene 在存活期间绑定唯一写入口。
- `publishSummary(summary)`：Scene 低频发布不可变摘要。
- `subscribeSummary(listener)`：React 订阅摘要并负责取消订阅；订阅后立即收到最后一次已发布摘要。

局内轮盘只使用摘要中的 `selectedBuildSpotAnchor` 与 `selectedTowerAnchor` 定位；它们是设计坐标的只读副本，不暴露或共享 BattleWorld。

Bridge 不暴露敌人集合、Phaser 对象或 `BattleWorld` 实例。
