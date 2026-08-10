/* global self, URL, Response, TextDecoder, fetch */

let packPromise = null;

function getScopePath() {
  const scopePath = new URL(self.registration.scope).pathname;
  return scopePath.endsWith('/') ? scopePath : `${scopePath}/`;
}

function getPackUrl() {
  return new URL('./asset-pack.pck', self.registration.scope);
}

function readPack() {
  if (packPromise) return packPromise;
  packPromise = fetch(getPackUrl())
    .then((response) => {
      if (!response.ok) throw new Error(`资源包加载失败：${response.status}`);
      return response.arrayBuffer();
    })
    .then((buffer) => {
      const header = new TextDecoder().decode(new Uint8Array(buffer, 0, 8));
      if (header !== 'T8PK0001') throw new Error('资源包格式不受支持');
      const manifestLength = new DataView(buffer).getUint32(8, true);
      const manifestStart = 12;
      const manifestEnd = manifestStart + manifestLength;
      const manifest = JSON.parse(
        new TextDecoder().decode(
          new Uint8Array(buffer, manifestStart, manifestLength),
        ),
      );
      return {
        buffer,
        dataStart: manifestEnd,
        files: new Map(manifest.map((entry) => [entry.p, entry])),
      };
    });
  return packPromise;
}

self.addEventListener('install', (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', (event) => {
  const requestUrl = new URL(event.request.url);
  const scopeUrl = new URL(self.registration.scope);
  if (requestUrl.origin !== scopeUrl.origin) return;
  const scopePath = getScopePath();
  if (!requestUrl.pathname.startsWith(scopePath)) return;
  const path = requestUrl.pathname.slice(scopePath.length);
  if (!path.startsWith('assets/')) return;

  event.respondWith(
    readPack()
      .then((pack) => {
        const entry = pack.files.get(path);
        if (!entry) return fetch(event.request);
        const start = pack.dataStart + entry.o;
        const end = start + entry.l;
        return new Response(pack.buffer.slice(start, end), {
          headers: {
            'Cache-Control': 'public, max-age=31536000, immutable',
            'Content-Type': entry.t,
          },
        });
      })
      .catch(() => fetch(event.request)),
  );
});
