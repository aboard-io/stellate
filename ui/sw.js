// STELLATE 88's service worker: the screen offline, once it has been opened at its own site (docs/IPHONE.md).
// tools/build_pwa.mjs writes the deployable copy of ui/ and fills in VERSION (a hash of every file) and ASSETS (every
// file in the tree) below; this file as it is in ui/ (VERSION 'dev', no list) keeps what it fetches as it goes and
// asks the network first, so a page served straight from ui/ while working on it is never stale.
// A new deployment changes VERSION, so this file changes, so the browser installs it: it fetches the whole list into
// a new cache and only then takes over, and the old cache is deleted. A file is answered from the cache first.
'use strict';
const VERSION = 'dev'; /* @VERSION */
const ASSETS = []; /* @ASSETS */
const ROM = ''; /* @ROM */
const CACHE = 's88-' + VERSION;
const DEV = VERSION === 'dev';

// Old Acid registered bare sw.js and cached the entire workstation. Its
// page has no update handler. Keep an explicit recovery visit small even
// if the old page tries to register the full worker again.
const recovery = client => {
  const url=new URL(client.url);
  return client.frameType==='top-level' && (url.pathname===new URL('acid.html',self.registration.scope).pathname ||
    url.searchParams.get('refresh')==='acid');
};
const windows = () => self.clients.matchAll({type:'window',includeUncontrolled:true});
self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    // The engine has just fetched these by content stamp. Reuse those
    // responses under the canonical offline keys instead of reloading 37 MB.
    const query=new URL(self.location.href).search;
    const studio = /^\?studio(?:-\d+)?$/.test(query) || (!query &&
      (await windows()).some(w=>recovery(w) || new URL(w.url).searchParams.get('studio')==='acid'));
    const banks=['samples.wav','tables.wav'];
    const roms = ROM && !studio ? banks.map(file=>typeof DecompressionStream==='function'?file+'.bin':file) : [];
    await Promise.all(roms.map(async file=>{
      const response=await fetch(file+'?rom='+ROM,{cache:'force-cache'});
      if (!response.ok) throw Error('Missing '+file);
      await c.put(file,response);
    }));
    const files=ASSETS.filter(file=>!banks.some(bank=>file===bank || file===bank+'.bin') && (!studio ||
      /^(?:\.\/|index.html|machine.html|manifest.webmanifest|os\/(?:app\/(?:looper|studios|desk)|core\/micro)\.js|os\/toolkit\/studio\.css|(?:model|bridge|web-backend|midi-io|s88engine|worklet|clockin|studio)\.js|s88engine\.wasm|presets\/(?:patches|kits)\.json|spl\/libraries\/studio.spl)$/.test(file) ||
      /^(?:fonts|icons|studios|spl\/studios)\//.test(file)));
    // in pieces, so one slow file does not hold the rest; any file missing fails the install (and the old one stays)
    for (let i = 0; i < files.length; i += 8) await c.addAll(files.slice(i, i + 8).map(a => new Request(a, { cache: 'reload' })));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith('s88-') && k !== CACHE) await caches.delete(k);
    await self.clients.claim();
    // A broken, previously cached player may fail before registering its
    // own update. Only a dedicated repair visit opts into this navigation.
    if (new URL(self.location.href).search!=='?studio-11') for (const w of await windows()) {
      const u=new URL(w.url);
      if (w.frameType==='top-level' && u.searchParams.get('repair')==='1' && u.searchParams.get('studio')==='acid')
        void w.navigate(new URL('machine.html?studio=acid',self.registration.scope).href);
    }
    // Only the legacy registration (bare sw.js) needs a redirect.
    // A new studio can already be editing while Client.url still reports
    // the original recovery link, even after history.replaceState.
    if (new URL(self.location.href).search) return;
    for (const w of await windows()) {
      if (recovery(w)) void w.navigate(new URL('machine.html?studio=acid',self.registration.scope).href).catch(()=>{});
    }
  })());
});

// Only the worker controlling the page answers. A download still in
// progress (or one that failed) must never prompt a player to reload.
self.addEventListener('message', e => {
  if (e.data==='stellate.build') e.source?.postMessage({type:'stellate.build',version:VERSION});
});

self.addEventListener('fetch', e => {
  const r = e.request, url = new URL(r.url);
  if (r.method !== 'GET' || url.origin !== self.location.origin) return;
  // a page, whatever its query or hash: a file of its own name (acid.html is the machine's old address), or the Studio's
  const page = /\/((?!index\.)[\w-]+\.html)$/.exec(url.pathname)?.[1].replace('acid.', 'machine.') || '';
  const key = r.mode === 'navigate' ? new URL(page || './', self.registration.scope).href : url.origin + url.pathname;
  e.respondWith((async () => {
    const c = await caches.open(CACHE);
    const fresh = async () => {
      const res = await fetch(r.mode === 'navigate' ? key : r);
      if (res.ok && res.status === 200) c.put(key, res.clone()).catch(() => {});
      return res;
    };
    if (DEV) { try { return await fresh(); } catch (x) { const hit = await c.match(key); if (hit) return hit; throw x; } }
    const hit = await c.match(key) || (r.mode === 'navigate' && !page ? await c.match(new URL('index.html', self.registration.scope).href) : null);
    return hit || fresh();
  })());
});
