/* global console, process */

import {
  copyFile,
  cp,
  mkdir,
  readdir,
  rm,
  stat,
  writeFile,
} from 'node:fs/promises';
import { join, relative, resolve } from 'node:path';
import { promisify } from 'node:util';
import { execFile } from 'node:child_process';

const runFile = promisify(execFile);
const distDirectory = resolve('artifacts/dist');
const outputArgument = process.argv[2];

if (!outputArgument) {
  throw new Error(
    '用法：npm run build && node scripts/build-static-package.mjs <发行包目录>',
  );
}

const packageDirectory = resolve(outputArgument);
const serverTemplate = resolve('scripts/serve-package.mjs');

async function exists(path) {
  try {
    await stat(path);
    return true;
  } catch {
    return false;
  }
}

async function listFiles(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) files.push(...(await listFiles(path)));
    else files.push(path);
  }
  return files;
}

if (!(await exists(distDirectory))) {
  throw new Error(`找不到构建目录：${distDirectory}，请先执行 npm run build`);
}
if (await exists(packageDirectory)) {
  throw new Error(
    `发行包目录已存在，为避免覆盖用户文件而终止：${packageDirectory}`,
  );
}

await mkdir(packageDirectory, { recursive: true });
await cp(distDirectory, packageDirectory, { recursive: true });
await copyFile(serverTemplate, join(packageDirectory, 'server.mjs'));
await writeFile(
  join(packageDirectory, 'README.txt'),
  'Portrait Tower Defense 发行包\r\n\r\n本地启动：node server.mjs\r\n',
  'utf8',
);

await runFile(process.execPath, [
  'scripts/build-static-package-pack.mjs',
  packageDirectory,
]);

const assetsDirectory = join(packageDirectory, 'assets');
const assetFiles = await listFiles(assetsDirectory);
for (const filePath of assetFiles) {
  const relativePath = relative(assetsDirectory, filePath).replaceAll(
    '\\',
    '/',
  );
  if (!/^index-[^/]+\.(?:js|css)$/.test(relativePath)) {
    await rm(filePath);
  }
}

const assetDirectories = (
  await readdir(assetsDirectory, { withFileTypes: true })
)
  .filter((entry) => entry.isDirectory())
  .map((entry) => join(assetsDirectory, entry.name));
for (const directory of assetDirectories)
  await rm(directory, { recursive: true, force: true });

const outputFiles = await listFiles(packageDirectory);
const outputNames = outputFiles.map((filePath) =>
  relative(packageDirectory, filePath),
);
const requiredFiles = [
  'index.html',
  'asset-pack.pck',
  'static-package-sw.js',
  'server.mjs',
];
for (const requiredFile of requiredFiles) {
  if (!outputNames.includes(requiredFile))
    throw new Error(`发行包缺少：${requiredFile}`);
}
if (outputNames.some((filePath) => /\.(?:bin|cmd)$/i.test(filePath))) {
  throw new Error('发行包包含禁止上传的 .bin 或 .cmd 文件');
}

console.log(`发行包已生成：${packageDirectory}`);
console.log(`文件数：${outputFiles.length}`);
