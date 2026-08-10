/* global URL, console, process */

import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFile } from 'node:child_process';

const root = resolve(fileURLToPath(new URL('.', import.meta.url)));
const port = Number(process.env.PACKAGE_PORT ?? 5173);
const mimeTypes = {
  '.css': 'text/css; charset=utf-8',
  '.gif': 'image/gif',
  '.html': 'text/html; charset=utf-8',
  '.ico': 'image/x-icon',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain; charset=utf-8',
  '.webp': 'image/webp',
};

function resolveRequestPath(requestUrl) {
  const requestPath = decodeURIComponent(new URL(requestUrl, 'http://127.0.0.1').pathname);
  const candidate = resolve(root, `.${normalize(requestPath)}`);
  const relativePath = relative(root, candidate);
  return relativePath.startsWith('..') || relativePath.includes('..\\')
    ? null
    : candidate;
}

const server = createServer((request, response) => {
  const requestedPath = resolveRequestPath(request.url ?? '/');
  if (!requestedPath) {
    response.writeHead(403);
    response.end('Forbidden');
    return;
  }

  const filePath =
    existsSync(requestedPath) && statSync(requestedPath).isFile()
      ? requestedPath
      : join(root, 'index.html');
  const contentType = mimeTypes[extname(filePath).toLowerCase()] ?? 'application/octet-stream';
  response.writeHead(200, {
    'Cache-Control': 'no-cache',
    'Content-Type': contentType,
  });
  createReadStream(filePath).pipe(response);
});

server.on('error', (error) => {
  console.error(`无法启动本地服务：${error.message}`);
  process.exitCode = 1;
});

server.listen(port, '127.0.0.1', () => {
  const url = `http://127.0.0.1:${port}/`;
  console.log(`游戏已启动：${url}`);
  if (process.platform === 'win32') {
    execFile('cmd.exe', ['/c', 'start', '', url]);
  }
});
