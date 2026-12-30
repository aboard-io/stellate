// Served as /sw.js. The music box was the whole site and had a worker for all
// of it. This takes that worker's place, removes its cache of pages, unregisters
// itself, and shows whoever has the old page open the new one. What people kept,
// and the caches of other pages, stay.
/** @param {ServiceWorkerGlobalScope} worker */
async function retire(worker) {
  for (const name of await caches.keys()) if (/^stellate-(app-|v\d+$)/.test(name)) await caches.delete(name);
  await worker.clients.claim();
  await worker.registration.unregister();
  for (const page of await worker.clients.matchAll({ type: 'window' })) {
    const { pathname } = new URL(page.url);
    if (pathname === '/' || pathname === '/index.html') await page.navigate(page.url).catch(() => null);
  }
}
/** @param {ServiceWorkerGlobalScope} worker */
function begin(worker) {
  worker.addEventListener('install', () => { void worker.skipWaiting(); });
  worker.addEventListener('activate', event => { event.waitUntil(retire(worker)); });
}
if (self instanceof ServiceWorkerGlobalScope) begin(self);
