const scope = new URL(self.registration.scope);
const cachePrefix = `doppelkopf:${scope.pathname}:`;
const cacheName = `${cachePrefix}v4`;
const entry = new URL('index.html', scope).href;
const assets = [
  'index.html',
  'Doppelkopf_Lounge_25s_App.wav',
  'manifest.webmanifest',
  'icon-192.png',
  'icon-512.png',
  'apple-touch-icon.png',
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
    return await cache.match(canonical) || fetch(request);
  })());
});
