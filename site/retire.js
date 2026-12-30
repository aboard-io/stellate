// Served as /sw.js. The music box was the whole site and had a worker for all
// of it. This takes that worker's place, removes its cache of pages, unregisters
// itself, and says so to the old pages that are open. Such a page loads again by
// itself when nothing has played in it, and otherwise shows a button. It is never
// sent away: a page saves its song as it goes, and an old tab would save an old
// one. What people kept, and the caches of other pages, stay.
/** @param {ServiceWorkerGlobalScope} worker */
async function retire(worker) {
  for (const name of await caches.keys()) if (/^stellate-(app-|v\d+$)/.test(name)) await caches.delete(name);
  await worker.clients.claim();
  await worker.registration.unregister();
  for (const page of await worker.clients.matchAll({ type: 'window', includeUncontrolled: true }))
    page.postMessage({ type: 'sw:activated', version: 'website', replaced: true });
}
/** @param {ServiceWorkerGlobalScope} worker */
function begin(worker) {
  worker.addEventListener('install', () => { void worker.skipWaiting(); });
  worker.addEventListener('activate', event => { event.waitUntil(retire(worker)); });
}
if (self instanceof ServiceWorkerGlobalScope) begin(self);
