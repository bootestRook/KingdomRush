# 测试策略

- Vitest：纯 Simulation、路径采样、固定 Tick、seed 与内容 Schema。
- 数据校验：`npm run validate:data` 扫描根 `content`。
- Playwright：真实 Vite 页面、竖屏画布比例、关键 HUD 边界和截图。
- 完整门禁：`npm run check`；视觉变更额外运行 `npm run test:e2e` 并检查截图。
