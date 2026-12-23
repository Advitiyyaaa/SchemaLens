/// <reference lib="webworker" />
import { build, files, version, base } from '$service-worker';

const worker = self as unknown as ServiceWorkerGlobalScope;
const prefix = 'schemalens-' + base + ':';
const cacheName = prefix + version;
const assets = [base + '/', ...build, ...files];

worker.addEventListener('install', event => {
  event.waitUntil(caches.open(cacheName).then(cache => cache.addAll(assets)));
});

worker.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith(prefix) && key !== cacheName) await caches.delete(key);
    }
    await worker.clients.claim();
  })());
});

worker.addEventListener('fetch', event => {
  if (event.request.method !== 'GET' || new URL(event.request.url).origin !== worker.location.origin) return;
  event.respondWith((async () => {
    const cache = await caches.open(cacheName);
    return await cache.match(event.request, { ignoreSearch: true }) ?? fetch(event.request);
  })());
});
