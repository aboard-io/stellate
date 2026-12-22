// STELLATE 88 in a browser: a second engine, in a Web Worker, for the long sums (SMART MIX measures every sound by
// playing it: a second and more). Run in the AudioWorklet they stopped the sound (Paul: "I play and playhead moves
// but no sound and it takes three seconds to start"). This engine has the ROMs (fetched here: the browser has them
// cached) but not a song's recorded samples or audio clips: web-backend.js sends it only what it can answer alike.
//   main -> worker: {type: 'init', rate}  {type: 'call', id, cmd, args}
//   worker -> main: {type: 'ready'}  {type: 'error', message}  {type: 'result', id, json}
'use strict';
importScripts('s88engine.js?v=53');
/** @type {S88EngineModule} */
let m; // (set by init; a call waits on ready first)
const str = (/** @type {string} */ s) => { const n = m.lengthBytesUTF8(s) + 1, p = m._malloc(n); m.stringToUTF8(s, p, n); return p; };
const get = (/** @type {string} */ f) => fetch(f).then(r => { if (!r.ok) throw new Error(f + ': ' + r.status); return r; });
const load = async (/** @type {(json: number, p: number, n: number) => number | boolean} */ fn, /** @type {string} */ name) => {
  const [json, bytes] = await Promise.all([get(name + '.json').then(r => r.text()), get(name + '.wav').then(r => r.arrayBuffer())]);
  const u = new Uint8Array(bytes), j = str(json), p = m._malloc(Math.max(1, u.length));
  if (!p) throw new Error('no memory for ' + name);
  m.HEAPU8.set(u, p);
  const ok = fn(j, p, u.length);
  m._free(j); m._free(p);
  if (!ok) throw new Error(name + ' did not load');
};
/** @type {Promise<void> | null} */
let ready = null;
// Scala needs only the engine. Fetch the sample banks once, on the first mix request.
/** @type {Promise<void> | null} */
let banks = null;
const loadBanks = async () => {
  await load(m._s88_load_library, 'samples');
  await load(m._s88_load_tables, 'tables');
};
self.onmessage = async e => {
  /** @type {{ type: 'init', rate?: number } | { type: 'call', id: number, cmd: string, args?: unknown[] } | { type?: undefined }} */
  const d = e.data || {};
  if (d.type === 'init') {
    ready = (async () => {
      const wasm = await get('s88engine.wasm?v=53').then(r => r.arrayBuffer());
      m = await self.S88Engine({ wasmBinary: wasm, print() {}, printErr() {} });
      m._s88_init(d.rate || 48000, 128);
    })();
    ready.then(() => self.postMessage({ type: 'ready' }), err => self.postMessage({ type: 'error', message: String(err && err.message || err) }));
    return;
  }
  if (d.type === 'call') {
    let json;
    try {
      await ready;
      if (d.cmd !== 'scala') await (banks ??= loadBanks());
      const a = str(d.cmd), b = str(JSON.stringify(d.args || []));
      json = m.UTF8ToString(m._s88_call(a, b));
      m._free(a); m._free(b);
    } catch (err) { json = JSON.stringify({ error: d.cmd + ': ' + String(err && /** @type {Error} */ (err).message || err) }); }
    self.postMessage({ type: 'result', id: d.id, json });
  }
};
