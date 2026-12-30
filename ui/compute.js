// STELLATE 88 in a browser: a second engine, in a Web Worker, for the long sums (SMART MIX measures every sound by
// playing it: a second and more). Run in the AudioWorklet they stopped the sound (Paul: "I play and playhead moves
// but no sound and it takes three seconds to start"). This engine has the ROMs (fetched here: the browser has them
// cached) but not a song's recorded samples or audio clips: web-backend.js sends it only what it can answer alike.
//   main -> worker: {type: 'init', rate, program}: the page's, compiled, if it has it  {type: 'call', id, cmd, args}
//   worker -> main: {type: 'ready'}  {type: 'error', message}  {type: 'result', id, json}
'use strict';
try { importScripts('faults.js'); } catch { /* it works without it */ }
const engineTag = self.location?.search || '';
if (!engineTag) throw Error('Reload Studio');
importScripts('s88engine.js' + engineTag);
/** @type {S88EngineModule} */
let m; // (set by init; a call waits on ready first)
const str = (/** @type {string} */ s) => { const n = m.lengthBytesUTF8(s) + 1, p = m._malloc(n) || (m._s88_heap_ask?.(n) ? m._malloc(n) : 0); if (!p) throw new Error('no memory'); m.stringToUTF8(s, p, n); return p; };
const get = (/** @type {string} */ f, /** @type {RequestInit} */ options = {}) => fetch(f, options).then(r => { if (!r.ok) throw new Error(f + ': ' + r.status); return r; });
/** a bank's list and its file, which stays the browser's: read a piece at a time @param {string} name */
const bank = async name => {
  const [json, blob] = await Promise.all([get(name + '.json').then(r => r.text()), get(name + '.wav').then(r => r.blob())]);
  return { json, blob };
};
/** @type {Promise<void> | null} */
let ready = null;
// Scala needs only the engine. Fetch the sample banks once, on the first mix request.
/** @type {Promise<void> | null} */
let banks = null;
/** @type {EnginePieces} */
let pieces;
let read = /** @type {PieceReader} */ (() => null);
const loadBanks = async () => {
  const [lib, tables] = await Promise.all([bank('samples'), bank('tables')]);
  read = pieces.open({ lib, tables });
};
self.onmessage = async e => {
  /** @type {any} */
  const d = e.data || {};
  if (d.type === 'init') {
    ready = (async () => {
      m = await self.S88Engine.of(d.program || await get('s88engine.wasm' + engineTag, { cache: 'no-store' }).then(r => r.arrayBuffer()), { print() {}, printErr() {} });
      m._s88_init(d.rate || 48000, 128);
      pieces = self.S88Engine.pieces(m);
    })();
    ready.then(() => self.postMessage({ type: 'ready' }), err => self.postMessage({ type: 'error', message: String(err && err.message || err) }));
    return;
  }
  if (d.type === 'call') {
    let json;
    try {
      await ready;
      if (d.cmd === 'sungPart') {
        const x = d.data, meta = str(JSON.stringify(d.args[0])), p = m._malloc(x.byteLength);
        if (!p) throw new Error('No room for this take');
        m.HEAPF32.set(x, p >> 2);
        const id = m._s88_take_put(1, meta, p, x.length / 2);
        m._free(p);
        m._free(meta);
        self.postMessage({ type: 'result', id: d.id, json: String(id) });
        return;
      }
      if (d.cmd === 'sungBuild') {
        const job = str(JSON.stringify(d.args[0]));
        const ok = m._s88_sung_build(1, job);
        m._free(job);
        self.postMessage({ type: 'result', id: d.id, json: String(ok) });
        return;
      }
      if (d.cmd === 'sungRead') {
        const k = d.args[0], p = m._s88_take_part(-1, k) >> 2;
        if (!p) throw new Error('Missing fixed part');
        const x = m.HEAPF32.slice(p, p + m._s88_take_part_frames(-1, k) * 2);
        self.postMessage({ type: 'result', id: d.id, data: x }, { transfer: [x.buffer] });
        return;
      }
      if (d.cmd === 'sungFree') {
        m._s88_sung_build(1, 0);
        d.cmd = 'audioGc';
        d.args = [[]];
      } else if (!/^(scala|sungFind|fourthHits|tabletopHits)$/.test(d.cmd)) await (banks ??= loadBanks());
      if (d.cmd === 'sungFind') {
        /** @type {any} */ (self).s88SungProgress = (/** @type {number} */ percent) =>
          self.postMessage({ type: 'sungProgress', media: d.args[0].original, percent });
      }
      const a = str(d.cmd), b = str(JSON.stringify(d.args || []));
      json = pieces.run(read, () => m.UTF8ToString(m._s88_call(a, b)));
      m._free(a); m._free(b);
    } catch (err) { self.S88Faults?.error('the engine\'s ' + d.cmd, err); json = JSON.stringify({ error: d.cmd + ': ' + String(err && /** @type {Error} */ (err).message || err) }); }
    if (d.cmd === 'sungFind') {
      delete /** @type {any} */ (self).s88SungProgress;
      self.postMessage({ type: 'result', id: d.id, data: JSON.parse(json) });
    } else self.postMessage({ type: 'result', id: d.id, json });
  }
};
