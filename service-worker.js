const scope = new URL(self.registration.scope);
const cachePrefix = `doppelkopf:${scope.pathname}:`;
const cacheName = `${cachePrefix}v17`;
const entry = new URL('index.html', scope).href;
const music = new URL('Doppelkopf_Nachtlounge_mit_Ausklang.wav', scope).href;
const assets = [
  'index.html',
  'Kartenrunde.jpg',
  'Doppelkopf_Nachtlounge_mit_Ausklang.wav',
  'manifest.webmanifest',
  'favicon-v15.png',
  'icon-192-v15.png',
  'icon-512-v15.png',
  'apple-touch-icon-v15.png',
].map(path => new URL(path, scope).href);

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName);
    await cache.addAll(assets.map(url => new Request(url, { cache: 'reload' })));
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names
      .filter(name => name.startsWith(cachePrefix) && name !== cacheName)
      .map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});

async function serveAudioRange(cached, header) {
  const match = /^bytes=(\d*)-(\d*)$/i.exec(header.trim());
  if (!match || (!match[1] && !match[2])) return cached;

  const audio = await cached.blob();
  const total = audio.size;
  const first = match[1] ? Number(match[1]) : Math.max(0, total - Number(match[2]));
  const last = match[1] && match[2] ? Math.min(Number(match[2]), total - 1) : total - 1;
  if (first < 0 || first >= total || first > last) {
    return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${total}` } });
  }

  return new Response(audio.slice(first, last + 1), {
    status: 206,
    headers: {
      'Accept-Ranges': 'bytes',
      'Content-Length': String(last - first + 1),
      'Content-Range': `bytes ${first}-${last}/${total}`,
      'Content-Type': audio.type || 'audio/wav',
    },
  });
}

self.addEventListener('fetch', event => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== scope.origin) return;

  const canonical = request.mode === 'navigate' &&
    (url.pathname === scope.pathname || url.pathname === new URL(entry).pathname)
    ? entry
    : url.href;
  if (!assets.includes(canonical)) return;

  event.respondWith((async () => {
    const cache = await caches.open(cacheName);
    const cached = await cache.match(canonical);
    if (!cached) return fetch(request);
    const range = request.headers.get('Range');
    if (canonical === music && range) return serveAudioRange(cached, range);
    return cached;
  })());
});
