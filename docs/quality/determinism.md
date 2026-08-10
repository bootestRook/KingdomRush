# 可复现性

- Simulation 随机数统一使用 `SeededRandom`。
- 相同 seed、初始内容与 Command 序列必须得到相同快照和事件。
- 固定 Tick 测试不能依赖浏览器渲染帧率。
- Bug 快照至少记录内容版本、关卡 ID、seed 与 Command 序列。
