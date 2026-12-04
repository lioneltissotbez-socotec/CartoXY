const prefix = `inspecteur-ign:${self.registration.scope}:`;
const cacheName = `${prefix}v6`;
const shell = ['./index.html', './install.js', './mission.js', './jszip.min.js', './qrcode.js', './manifest.webmanifest', './icons/icon-192.png',
  './icons/icon-512.png', './icons/icon-maskable-512.png', './icons/apple-touch-icon.png']
  .map(path => new URL(path, self.registration.scope).href);

self.addEventListener('install', event => {
  event.waitUntil(caches.open(cacheName).then(cache => cache.addAll(shell.map(url => new Request(url, {cache: 'reload'})))));
});

self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(
    keys.filter(key => key.startsWith(prefix) && key !== cacheName).map(key => caches.delete(key))
  )).then(() => self.clients.claim()));
});

self.addEventListener('fetch', event => {
  const {request} = event;
  if (request.method !== 'GET' || !request.url.startsWith(self.registration.scope)) return;
  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).catch(async () => {
      const cache = await caches.open(cacheName);
      return (await cache.match(shell[0])) || Response.error();
    }));
  } else if (shell.includes(request.url)) {
    event.respondWith(fetch(request).catch(() => caches.match(request, {cacheName})));
  }
});
