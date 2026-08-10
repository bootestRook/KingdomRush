# Presentation Rules

- 表现层渲染 Snapshot 与 Domain Event，不承担战斗真相。
- 禁止计算权威伤害、索敌、奖励或胜负。
- View 必须可销毁，并可由完整 Snapshot 重建。
- 使用统一 depth 区间；视觉或布局变更必须跑 Playwright 竖屏截图。
