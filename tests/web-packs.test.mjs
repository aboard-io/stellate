// The packs of the web build, as a page of it reads them (tools/targets/web-bundle.mjs): one is let go when it has been used, and not before
// it has all come. The loader itself is run, with a site that sends a pack as slowly as it is told. node tests/web-packs.test.mjs
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { head, pack } from '../tools/targets/web-bundle.mjs';

const files = { 'start.bin': ['a.json', 'b.json'], 'later.bin': ['c.json', 'd.json', 'e.json'] }, data = Object.fromEntries(Object.entries(files).flatMap(([p, l]) => l.map(f => [f, p])));
// (a pack is unpacked beside the page, on a thread that a busy machine may keep waiting)
const settle = async () => { for (let i = 0; i < 4; ++i) { await new Promise(r => setTimeout(r, 15)); for (let k = 0; k < 10; ++k) await new Promise(r => setImmediate(r)); } };
/** a page: what it asked the site for, its clock, and the rest of a pack that was held back */
function page() {
  const asked = [], rest = {}, timers = []; let at = 0;
  const real = async what => {
    const name = String(what).replace(/^.*\/|[?#].*$/g, ''); asked.push(name); if (!files[name]) return new Response('alone');
    const all = pack(files[name].map(f => [f, Buffer.from(f + ' packed ' + Array.from({ length: 4000 }, (_, i) => (i * 7919 % 9973).toString(36)).join(''))])), half = all.length >> 1;
    return new Response(new ReadableStream({ start(c) { c.enqueue(new Uint8Array(all.subarray(0, half))); rest[name] = () => { c.enqueue(new Uint8Array(all.subarray(half))); c.close(); }; } }));
  };
  const w = { fetch: real, location: { href: 'http://x/index.html' }, document: { baseURI: 'http://x/' }, URL, Response, DecompressionStream, TextDecoder, DataView, Uint8Array, setTimeout: (f, ms, ...a) => { timers.push({ at: at + ms, go: () => f(...a) }); } };
  w.window = w; vm.runInNewContext(head({}, { ...data }, ['start.bin']).replace(/<\/?script>/g, ''), w);
  const wait = async ms => { at += ms; await settle(); for (const t of timers.splice(0)) if (t.at <= at) t.go(); else timers.push(t); await settle(); };
  return { asked, rest, wait, finish: () => w.S88FinishPacks(), read: async f => (await (await w.fetch(f)).text()).split(' ')[1] || 'alone' };
}

{ // a page that has started keeps what is for later: it is one file when it is wanted, however late
  const p = page(); await settle(); p.rest['start.bin'](); assert.equal(await p.read('a.json'), 'packed');
  p.finish(); await settle(); assert.equal(await p.read('b.json'), 'alone', 'what the start did not use has gone');
  const c = p.read('c.json'), d = p.read('d.json'); await settle(); p.rest['later.bin'](); assert.deepEqual([await c, await d], ['packed', 'packed']);
  assert.deepEqual(p.asked, ['start.bin', 'b.json', 'later.bin']);
  // and it goes when it has been whole for a while
  await p.wait(14000); assert.equal(await p.read('e.json'), 'packed'); await p.wait(2000); assert.equal(await p.read('c.json'), 'alone');
}
{ // a slow line: nothing goes while it is still coming, and the page may say that it has started before that
  const p = page(); await settle(); p.finish(); await p.wait(40000);
  const b = p.read('b.json'), e = p.read('e.json'); await settle(); await p.wait(40000); const d = p.read('d.json'); await settle(); assert.deepEqual(p.asked, ['start.bin', 'later.bin'], 'nothing asked for by itself');
  p.rest['start.bin'](); p.rest['later.bin'](); assert.deepEqual([await b, await e, await d], ['packed', 'packed', 'packed']); await settle();
  assert.equal(await p.read('a.json'), 'alone'); assert.equal(await p.read('c.json'), 'packed', 'finishing the start takes nothing else with it');
}
{ // a page that is slow to start has its files until it says so
  const p = page(); await settle(); p.rest['start.bin'](); await p.wait(60000); assert.equal(await p.read('b.json'), 'packed'); assert.deepEqual(p.asked, ['start.bin']);
}
console.log('web-packs: each pack is let go when it has been used, and not before');
