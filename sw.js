const SHELL_CACHE = 'fitness-plus-shell-v10';
const MEDIA_CACHE = 'fitness-plus-media-v3';

const SHELL_ASSETS = [
  './',
  './index.html',
  './styles.css?v=2.2.4',
  './data.js?v=2.2.4',
  './app.js?v=2.2.4',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/apple-touch-icon.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(SHELL_CACHE).then((cache) =>
      Promise.all(
        SHELL_ASSETS.map((asset) =>
          fetch(new Request(asset, { cache: 'reload' }))
            .then((resp) => (resp.ok ? cache.put(asset, resp) : null))
            .catch(() => {})
        )
      )
    )
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((k) => k !== SHELL_CACHE && k !== MEDIA_CACHE)
          .map((k) => caches.delete(k))
      )
    ).then(() => self.clients.claim())
  );
});

/**
 * Serve cached MP4 with proper HTTP 206 Partial Content Range support (required by iOS Safari).
 */
async function createRangeResponse(request, fullResponse) {
  const rangeHeader = request.headers.get('range');
  if (!rangeHeader) return fullResponse;

  const buffer = await fullResponse.arrayBuffer();
  const total = buffer.byteLength;
  const match = /bytes=(\d+)-(\d*)/.exec(rangeHeader);
  if (!match) {
    return new Response(buffer, {
      status: 200,
      headers: {
        'Content-Type': fullResponse.headers.get('Content-Type') || 'video/mp4',
        'Content-Length': String(total),
        'Accept-Ranges': 'bytes'
      }
    });
  }

  const start = parseInt(match[1], 10);
  const end = match[2] ? Math.min(parseInt(match[2], 10), total - 1) : total - 1;

  if (start >= total || start > end) {
    return new Response(null, {
      status: 416,
      headers: { 'Content-Range': `bytes */${total}` }
    });
  }

  const slice = buffer.slice(start, end + 1);
  return new Response(slice, {
    status: 206,
    statusText: 'Partial Content',
    headers: {
      'Content-Type': fullResponse.headers.get('Content-Type') || 'video/mp4',
      'Content-Range': `bytes ${start}-${end}/${total}`,
      'Content-Length': String(slice.byteLength),
      'Accept-Ranges': 'bytes'
    }
  });
}

async function handleVideoRequest(request) {
  const url = new URL(request.url);
  const cacheKey = new Request(url.origin + url.pathname);
  const cache = await caches.open(MEDIA_CACHE);
  const cached = await cache.match(cacheKey);
  if (cached) {
    return createRangeResponse(request, cached);
  }
  try {
    // Fetch cleanly from network (pass original Range request for fast streaming)
    const netResp = await fetch(request);
    // In background, cache full file if not already cached and request was successful
    if (netResp.ok && netResp.status === 200) {
      cache.put(cacheKey, netResp.clone()).catch(() => {});
    }
    return netResp;
  } catch (err) {
    return new Response('Offline video not cached yet', { status: 503 });
  }
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Video assets: cache-first with Safari Range support
  if (url.pathname.endsWith('.mp4')) {
    event.respondWith(handleVideoRequest(req));
    return;
  }

  // App shell: network-first bypassing HTTP max-age cache (revalidates via ETag), fallback to cache offline
  event.respondWith(
    fetch(new Request(req, { cache: 'no-cache' }))
      .then((resp) => {
        if (resp && resp.ok && resp.status === 200) {
          const clone = resp.clone();
          caches.open(SHELL_CACHE).then((cache) => cache.put(req, clone)).catch(() => {});
        }
        return resp;
      })
      .catch(() => caches.match(req).then((r) => r || caches.match('./index.html')))
  );
});

self.addEventListener('message', async (event) => {
  const data = event.data;
  if (!data) return;

  if (data.type === 'PRECACHE_VIDEOS' && Array.isArray(data.videos)) {
    const cache = await caches.open(MEDIA_CACHE);
    const unique = [...new Set(data.videos)];
    let done = 0;
    const total = unique.length;

    const notify = async (payload) => {
      const clients = await self.clients.matchAll({ includeUncontrolled: true });
      clients.forEach((c) => c.postMessage(payload));
    };

    for (const rel of unique) {
      const fullUrl = new URL(rel, self.location.href).href;
      const cacheKey = new Request(fullUrl);
      try {
        const existing = await cache.match(cacheKey);
        if (!existing) {
          const resp = await fetch(cacheKey);
          if (resp.ok && resp.status === 200) {
            await cache.put(cacheKey, resp);
          }
        }
      } catch (_) {}
      done++;
      await notify({ type: 'CACHE_PROGRESS', done, total });
    }
    await notify({ type: 'CACHE_COMPLETE', total });
  }

  if (data.type === 'GET_CACHE_STATUS' && Array.isArray(data.videos)) {
    const cache = await caches.open(MEDIA_CACHE);
    const unique = [...new Set(data.videos)];
    let cachedCount = 0;
    for (const rel of unique) {
      const fullUrl = new URL(rel, self.location.href).href;
      const match = await cache.match(new Request(fullUrl));
      if (match) cachedCount++;
    }
    if (event.source) {
      event.source.postMessage({
        type: 'CACHE_STATUS',
        cached: cachedCount,
        total: unique.length
      });
    }
  }

  if (data.type === 'CLEAR_MEDIA_CACHE') {
    await caches.delete(MEDIA_CACHE);
    if (event.source) {
      event.source.postMessage({ type: 'CACHE_STATUS', cached: 0, total: data.total || 0 });
    }
  }
});
