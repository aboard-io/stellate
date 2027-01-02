// STELLATE 88's service worker: the screen offline, once it has been opened at its own site (docs/IPHONE.md).
// tools/build.mjs web writes the deployable copy of ui/ and fills in VERSION (a hash of every file) and ASSETS (every
// file in the tree) below; this file as it is in ui/ (VERSION 'dev', no list) keeps what it fetches as it goes and
// asks the network first, so a page served straight from ui/ while working on it is never stale.
// A new deployment changes VERSION, so this file changes, so the browser installs it: it fetches the whole list into
// a new cache and only then takes over, and the old cache is deleted. A file is answered from the cache first.
'use strict';
const VERSION = 'dev'; /* @VERSION */
const ASSETS = []; /* @ASSETS */
const PACKS = []; /* @PACKS */
const ROM = ''; /* @ROM */
const CACHE = 's88-' + VERSION;
const DEV = VERSION === 'dev';

// The first Acid registered bare sw.js, kept one page for every address, and has no way to say it is out of date. A visit to
// its repair addresses (acid.html, ?refresh=acid, ?repair=1) is sent on to Acid in the Studio once this worker has taken over.
const recovery = client => {
  const url=new URL(client.url);
  return client.frameType==='top-level' && (url.pathname===new URL('acid.html',self.registration.scope).pathname ||
    url.searchParams.get('refresh')==='acid' || url.searchParams.get('repair')==='1');
};
const windows = () => self.clients.matchAll({type:'window',includeUncontrolled:true});
self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    // The sound banks' parts, by their content stamp: those that the page has had come from the browser's own store. A
    // browser that cannot unpack them keeps the two WAVs.
    const can = typeof DecompressionStream === 'function', bank = file => /^(samples|tables)\.wav$|^banks\//.test(file);
    const roms = ROM ? ASSETS.filter(file => bank(file) && file.startsWith('banks/') === can) : [];
    for (let i = 0; i < roms.length; i += 8) await Promise.all(roms.slice(i, i + 8).map(async file => {
      const response=await fetch(can ? file+'?rom='+ROM : file,{cache:'force-cache'});
      if (!response.ok) throw Error('Missing '+file);
      await c.put(file,response);
    }));
    // The rest comes in a few packs (tools/targets/web-bundle.mjs), each file kept under its own address with the
    // site's own isolation headers. What no pack brought, the pages always, is fetched by itself below.
    const kept=new Set();
    if (PACKS.length && typeof DecompressionStream==='function') {
      const own=(await fetch('./',{cache:'no-cache'})).headers, site=['Cross-Origin-Opener-Policy','Cross-Origin-Embedder-Policy','Cross-Origin-Resource-Policy'].filter(h=>own.get(h)).map(h=>[h,own.get(h)]);
      for (const name of PACKS) {
        const r=await fetch(name,{cache:'no-store'});
        if (!r.ok) throw Error('Missing '+name);
        const all=await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(), n=new DataView(all).getUint32(0,true);
        let at=4+n;
        for (const [file,type,size] of JSON.parse(new TextDecoder().decode(new Uint8Array(all,4,n)))) {
          await c.put(file,new Response(new Uint8Array(all,at,size),{headers:[['Content-Type',type],['Content-Length',String(size)],...site]}));
          at+=size; kept.add(file);
        }
      }
    }
    const files=ASSETS.filter(file=>!kept.has(file) && !bank(file));
    // in pieces, so one slow file does not hold the rest; any file missing fails the install (and the old one stays)
    for (let i = 0; i < files.length; i += 8) await c.addAll(files.slice(i, i + 8).map(a => new Request(a, { cache: 'reload' })));
    // (a release that came while this was being kept has given it some of its files: it is kept from the start by its own worker)
    if (!DEV) { const now=await fetch('build.txt',{cache:'no-store'}); if (now.ok && (await now.text()).split('\n')[0]!==VERSION) throw Error('A newer release came'); }
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith('s88-') && k !== CACHE) await caches.delete(k);
    await self.clients.claim();
    // Only the first Acid's registration (bare sw.js) needs this: a page of the Studio registers sw.js?editor=1, and may
    // be mid-edit while Client.url still says how it was first reached.
    if (new URL(self.location.href).search) return;
    for (const w of await windows()) {
      if (recovery(w)) void w.navigate(new URL('./?studio=acid',self.registration.scope).href).catch(()=>{});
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
  // Comments, scores and Atlas queries are the server's own. Files are kept by path alone: one kept answer would stand for every question.
  if (/^\/(audio-log|scores|atlas|time)(\/|$)/.test(url.pathname)) return;
  // a page, whatever its query or hash: a file of its own name (script.html, the hidden page a loop plays on), or the Studio's
  const page = /\/((?!index\.)[\w-]+\.html)$/.exec(url.pathname)?.[1] || '';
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
