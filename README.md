# Portrait Tower Defense

1080×1920 竖屏路径塔防 WebApp 工程骨架。当前不包含关卡、敌人、地图、HUD 或玩法内容。

## 启动

```powershell
npm install
npm run dev
```

浏览器只验证 React 外壳、Phaser 生命周期和 1080×1920 画布适配。

## 验证

```powershell
npm run format:check
npm run check
npx playwright install chromium
npm run test:e2e
```

若本机 Chromium 下载不可用，可临时使用已安装的 Chrome：

```powershell
$env:PLAYWRIGHT_USE_SYSTEM_CHROME='1'
npm run test:e2e
```

## 模块边界

- `src/game/simulation`：纯 TypeScript 战斗真相、固定 30 Tick/s、seed RNG、Command/Event。
- `src/game/presentation`：Phaser 表现，只读 Snapshot/Event。
- `src/game/bridge`：React/Phaser 的类型化低频桥接。
- `src/content` 与 `content`：共用 Zod Schema 的运行时内容管线。
- `docs/agents/INDEX.md`：按任务路由到最小必要文档。

详细决策见 `docs/architecture`、`docs/quality` 与 `docs/adr`；原始方案保留在 `references`。
