// The service worker keeps files by their path. What the server answers itself (scores, comments) must go past it:
// one kept answer would come back for every question.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

/** @type {Record<string, (e: object) => void>} */
const on = {};
const scope = 'https://example.test/';
const self = {
  registration: { scope }, location: new URL('sw.js', scope), clients: {},
  addEventListener: (/** @type {string} */ name, /** @type {(e: object) => void} */ f) => { on[name] = f; },
};
const cache = { match: async () => undefined, put: async () => undefined };
vm.runInNewContext(readFileSync(new URL('../ui/sw.js', import.meta.url), 'utf8'),
  { self, URL, Request, Response, caches: { open: async () => cache, match: async () => undefined }, fetch: async () => new Response('') });

/** whether the worker answers for this address @param {string} path */
function answers(path) {
  let taken = false;
  on.fetch?.({
    request: { url: new URL(path, scope).href, method: 'GET', mode: 'cors', headers: new Headers() },
    respondWith: (/** @type {Promise<unknown>} */ p) => { taken = true; p.catch(() => {}); },
    waitUntil() {},
  });
  return taken;
}
for (const path of ['/scores', '/scores/find?shelf=Carols', '/scores/abc.spl', '/audio-log', '/audio-log?x=1',
  '/atlas', '/atlas/manifest.json', '/atlas/search?q=a', '/atlas/search?q=b', '/atlas/events',
  '/time', '/time/about', '/time/find?q=a', '/time/loose?unit=year&at=1'])
  assert.equal(answers(path), false, path + ' is the server\'s');
for (const path of ['/room-scores.js', '/spl/scores/index.json', '/surface.js', '/atlas.html', '/atlas-page.js', '/lib/atlas/time.js', '/time.js', '/fonts/smufl/leland.json'])
  assert.equal(answers(path), true, path + ' is kept');
console.log('ok   the server\'s own answers go past the service worker');
