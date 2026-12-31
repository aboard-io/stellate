// Takes the place of the studio's worker at 3.stellate.app, so that the page
// there comes from the server again. A studio that is open is told there is
// something newer, and goes on working: its files are still served. Songs stay.
/** @param {ServiceWorkerGlobalScope} worker */
async function retire(worker) {
  for (const name of await caches.keys()) if (name.startsWith('s88-')) await caches.delete(name);
  await worker.clients.claim();
  await worker.registration.unregister();
}
/** @param {ServiceWorkerGlobalScope} worker */
function begin(worker) {
  worker.addEventListener('install', () => { void worker.skipWaiting(); });
  worker.addEventListener('activate', event => { event.waitUntil(retire(worker)); });
  worker.addEventListener('message', event => {
    if (event.data === 'stellate.build') event.source?.postMessage({ type: 'stellate.build', version: 'moved' });
  });
}
if (self instanceof ServiceWorkerGlobalScope) begin(self);
