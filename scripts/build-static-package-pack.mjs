/* global Buffer, console, process */

import { readFile, readdir, writeFile } from 'node:fs/promises';
import { extname, join, relative, resolve } from 'node:path';

const packageDirectory = resolve(process.argv[2] ?? '');
if (!packageDirectory) {
  throw new Error(
    '用法：node scripts/build-static-package-pack.mjs <发行包目录>',
  );
}

const assetsDirectory = join(packageDirectory, 'assets');
const packPath = join(packageDirectory, 'asset-pack.pck');
const workerSourcePath = resolve('scripts/static-package-sw.js');
const workerTargetPath = join(packageDirectory, 'static-package-sw.js');
const mimeTypes = {
  '.css': 'text/css; charset=utf-8',
  '.gif': 'image/gif',
  '.json': 'application/json',
  '.js': 'text/javascript; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain; charset=utf-8',
  '.webp': 'image/webp',
};

function isIntermediateAsset(filePath) {
  const fileName = filePath.split(/[\\/]/).pop() ?? '';
  return (
    fileName === 'animation.gif' ||
    fileName === 'pipeline-meta.json' ||
    fileName === 'prompt-used.txt' ||
    fileName === 'README.md' ||
    fileName === 'raw.png' ||
    fileName === 'raw-sheet.png' ||
    fileName === 'raw-sheet-clean.png' ||
    fileName === 'sheet-transparent.png' ||
    fileName.endsWith('-raw-sheet.png')
  );
}

function normalizeAssetUrls(source, extension) {
  if (extension === '.js') return source.replaceAll('/assets/', 'assets/');
  if (extension === '.css') {
    return source
      .replaceAll("url('/assets/", "url('../assets/")
      .replaceAll('url("/assets/', 'url("../assets/')
      .replaceAll('url(/assets/', 'url(../assets/');
  }
  return source;
}

async function listFiles(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const absolutePath = join(directory, entry.name);
    if (entry.isDirectory()) files.push(...(await listFiles(absolutePath)));
    else files.push(absolutePath);
  }
  return files;
}

const candidates = await listFiles(assetsDirectory);
const packedFiles = candidates.filter((filePath) => {
  const relativePath = relative(packageDirectory, filePath).replaceAll(
    '\\',
    '/',
  );
  return (
    !/^assets\/index-[^/]+\.(?:js|css)$/.test(relativePath) &&
    !isIntermediateAsset(filePath)
  );
});

for (const filePath of candidates) {
  const extension = extname(filePath).toLowerCase();
  if (extension !== '.js' && extension !== '.css') continue;
  const source = await readFile(filePath, 'utf8');
  const normalized = normalizeAssetUrls(source, extension);
  if (normalized !== source) await writeFile(filePath, normalized, 'utf8');
}

const chunks = [];
const manifest = [];
let offset = 0;
for (const filePath of packedFiles) {
  const bytes = await readFile(filePath);
  const relativePath = relative(packageDirectory, filePath).replaceAll(
    '\\',
    '/',
  );
  manifest.push({
    p: relativePath,
    o: offset,
    l: bytes.length,
    t: mimeTypes[extname(filePath).toLowerCase()] ?? 'application/octet-stream',
  });
  chunks.push(bytes);
  offset += bytes.length;
}

const manifestBytes = Buffer.from(JSON.stringify(manifest), 'utf8');
const header = Buffer.alloc(12);
header.write('T8PK0001', 0, 'ascii');
header.writeUInt32LE(manifestBytes.length, 8);
await writeFile(packPath, Buffer.concat([header, manifestBytes, ...chunks]));
await writeFile(workerTargetPath, await readFile(workerSourcePath));

const indexPath = join(packageDirectory, 'index.html');
const indexSource = await readFile(indexPath, 'utf8');
const mainScriptMatch = indexSource.match(
  /<script type="module" crossorigin src="([^"]+)"><\/script>/,
);
if (!mainScriptMatch) throw new Error('index.html 中找不到 Vite 主脚本');

const mainScript = mainScriptMatch[1];
const bootstrap = `<script>
(() => {
  const mainScript = new URL(${JSON.stringify(mainScript)}, document.baseURI).href;
  const loadMainScript = () => {
    const script = document.createElement('script');
    script.type = 'module';
    script.crossOrigin = 'anonymous';
    script.src = mainScript;
    document.body.appendChild(script);
  };
  if (!('serviceWorker' in navigator)) {
    loadMainScript();
    return;
  }
  navigator.serviceWorker
    .register(new URL('./static-package-sw.js', document.baseURI), {
      updateViaCache: 'none',
    })
    .then(() => navigator.serviceWorker.ready)
    .then(() => {
      if (navigator.serviceWorker.controller) return;
      return new Promise((resolve) => {
        const timeout = window.setTimeout(resolve, 3000);
        const onControllerChange = () => {
          window.clearTimeout(timeout);
          navigator.serviceWorker.removeEventListener(
            'controllerchange',
            onControllerChange,
          );
          resolve();
        };
        navigator.serviceWorker.addEventListener(
          'controllerchange',
          onControllerChange,
        );
      });
    })
    .then(loadMainScript)
    .catch(loadMainScript);
})();
</script>`;
await writeFile(
  indexPath,
  indexSource.replace(mainScriptMatch[0], bootstrap),
  'utf8',
);

console.log(
  `静态资源已合并：${packedFiles.length} 个文件，${(offset / 1024 / 1024).toFixed(2)} MB`,
);
