# 静态发行包标准流程

## 目的

本流程以可正常游玩的参考包 `T8demo-webapp-750x1334-580c00d.zip` 为上传结构基准，适用于当前 Phaser 4 + Vite + React WebApp。

参考包本身是 Godot Web 导出，包含 `game.html`、`index.js`、`index.wasm` 和标准 Godot `index.pck`。当前项目不是 Godot，不能直接复制 Godot 运行时文件或伪造 Godot PCK；当前项目只复用它的部署约束：根入口、相对资源路径、可被静态服务器直接加载、无禁止扩展名。

## 固定发行结构

标准包由 7 个文件组成：

```text
发行包/
├─ index.html
├─ asset-pack.pck
├─ static-package-sw.js
├─ server.mjs
├─ README.txt
└─ assets/
   ├─ index-<hash>.js
   └─ index-<hash>.css
```

规则：

1. `index.html` 必须位于 ZIP 根目录。
2. `asset-pack.pck` 使用 `.pck` 扩展名，禁止使用 `.bin`。
3. `.pck` 是当前项目自定义的 `T8PK0001` 资源包，由 `static-package-sw.js` 读取，不是 Godot PCK。
4. `assets/` 只保留 Vite 主 JS 和 CSS；地图、精灵、特效等运行时资源进入 `asset-pack.pck`。
5. 必须排除 `raw-sheet`、`raw-sheet-clean`、`sheet-transparent`、`animation.gif`、`pipeline-meta.json`、`prompt-used.txt`、`README.md` 等中间资料。
6. 不打包任何 `.cmd` 文件；本地启动使用 `server.mjs`。
7. 入口、JS、CSS 和 Service Worker 必须使用相对路径或基于 `document.baseURI` / Service Worker scope 的路径，禁止写死 `/assets/`、`/asset-pack.pck` 等站点根路径。
8. Service Worker 必须能在子路径挂载下工作。部署 iframe 可能不是站点根路径，不能假设资源位于域名根目录。

## 标准构建命令

在项目根目录执行：

```powershell
npm run check

$packageDirectory = 'artifacts/package/Portrait-Tower-Defense-NoCmd-<版本号>'
node scripts/build-static-package.mjs $packageDirectory

$zipPath = "$packageDirectory.zip"
Compress-Archive -Path (Join-Path $packageDirectory '*') `
  -DestinationPath $zipPath -CompressionLevel Optimal
```

`scripts/build-static-package.mjs` 是唯一标准打包入口，负责：

- 复制 `artifacts/dist`；
- 生成 `asset-pack.pck` 和 `static-package-sw.js`；
- 复制本地启动用 `server.mjs`；
- 删除中间资源和物理资源文件；
- 检查 `index.html`、`.pck`、Service Worker 和 `server.mjs` 是否存在；
- 拒绝 `.bin` 和 `.cmd` 文件。

不要手工从 `dist` 复制部分资源，也不要直接把整个 `public/assets` 目录塞进 ZIP。

## 验收门禁

### 文件结构

```powershell
$files = @(Get-ChildItem $packageDirectory -Recurse -File)
$files.Count
@($files | Where-Object Extension -in '.bin', '.cmd').Count
Test-Path (Join-Path $packageDirectory 'index.html')
Test-Path (Join-Path $packageDirectory 'asset-pack.pck')
```

预期：文件数为 7，禁止扩展名数量为 0，两个 `Test-Path` 均为 `True`。

### ZIP 结构

ZIP 必须直接包含 `index.html`，不能多包一层项目目录：

```powershell
$archive = [System.IO.Compression.ZipFile]::OpenRead($zipPath)
try {
  $entries = @($archive.Entries | ForEach-Object FullName)
  $entries.Count
  $entries -contains 'index.html'
  $entries -contains 'asset-pack.pck'
} finally {
  $archive.Dispose()
}
```

### 运行验证

1. 用 `node server.mjs` 启动发行包，确认战场、HUD、倒计时和美术资源正常。
2. 在浏览器控制台确认无 `error` / `warn`，尤其不能有资源 404、Service Worker 注册失败或资源包解析失败。
3. 额外将包挂载到 `/preview/` 等子路径验证一次；根路径能运行不代表部署 iframe 能运行。
4. 最少检查一张竖屏截图和一次实际战斗推进，不得只检查 `index.html` 能打开。

## 与旧流程的冲突处理

旧流程曾经把全部 `public/assets` 复制进发行包，产生两千多个文件；也曾把自定义资源包命名为 `.bin`，并在入口和 Service Worker 中写死域名根路径。这些做法全部废止。

以后以本文件和 `scripts/build-static-package.mjs` 为准：7 文件、`.pck`、相对路径、子路径可运行、排除中间资源、不含 `.cmd`。
