# Simulation Rules

- 本目录是纯粹、确定性的战斗逻辑。
- 禁止导入 Phaser、React、DOM、Canvas、音频或布局 API。
- 禁止 `Math.random()`、`Date.now()` 和依赖渲染帧率的规则。
- 状态改变经类型化 Command 和固定顺序 System 完成。
- 表现层只接收 Snapshot 与 Domain Event。
- 规则改动必须更新最近 Vitest；时间、RNG、回放或倍速改动先读 `docs/quality/determinism.md`。
