// The engine with no screen and no loudspeaker, in node, as ui/web-backend.js makes it in a browser: what a test
// listens with (tools/spl-test-worker.js), and the manual's cells (tools/manual/machine.mjs).
'use strict';
const fs = require('fs'),
  path = require('path');
const UI = path.join(__dirname, '../ui');

/** @param {number} rate
 * @param {{program?: WebAssembly.Module, banks?: boolean}} [options] Reuse compiled code for many independent renders. Pure synth probes can skip the sample banks. */
module.exports = async function offline(rate, {program, banks=true}={}) {
  const base = path.resolve(process.env.S88_ENGINE_DIR || UI, 's88engine'); // (S88_ENGINE_DIR=build/heap: a build of your own)
  const engine = require(base + '.js');
  const quiet = { print() {}, printErr() {} };
  const m = program ? await engine.of(program, quiet) : await engine({ wasmBinary: fs.readFileSync(base + '.wasm'), ...quiet });
  const text = (/** @type {string} */ s) => {
    const n = m.lengthBytesUTF8(s) + 1,
      p = m._malloc(n);
    if (!p) throw new Error('no memory');
    m.stringToUTF8(s, p, n);
    return p;
  };
  m._s88_init(rate, 128);
  // (the banks' lists, and then what a song reads of them, as in a browser: src/stellate88/Pieces.h)
  const P = globalThis.S88Engine.pieces(m);
  /** @type {Record<string, Buffer>} */ const files = {};
  if (banks) for (const [kind, name] of [['library', 'samples'], ['tables', 'tables']]) {
    const wav = fs.readFileSync(path.join(UI, name + '.wav')),
      { at, bytes } = globalThis.S88Engine.wavData(wav);
    files[name] = wav.subarray(at, at + bytes);
    P.list(kind, fs.readFileSync(path.join(UI, name + '.json'), 'utf8'), bytes);
  }
  const read = (/** @type {string} */ file, /** @type {number} */ at, /** @type {number} */ n) => (files[file] ? files[file].subarray(at, at + n) : null); // (no nets that sing: her part is SUNG's here)
  const TAP_KINDS = { gain: 0, level: 1, spectrum: 2, hits: 3, pitch: 4 };
  /** @type {Map<number, any>} */
  const tapWatchers = new Map();
  let tapFrames = 0;
  const parsePlace = (/** @type {any} */ pl) => {
    if (!pl || typeof pl !== 'object') throw new Error('Tap place must be an object.');
    if (pl.master) return [3, 0, -1];
    if (pl.bus === -1) return [3, 0, pl.slot == null ? -1 : pl.slot | 0];
    if (pl.bus != null) return [1, pl.bus | 0, pl.slot == null ? -1 : pl.slot | 0];
    if (pl.t != null) return [0, pl.t | 0, pl.slot == null ? -1 : pl.slot | 0];
    throw new Error('Tap place must name t, bus, or master.');
  };
  const makeTapState = (/** @type {number} */ kd) => {
    if (kd === 4) return { payload: { at: 0, live: false, heard: new Float32Array(0), given: new Float32Array(0) } };
    if (kd === 0) { const buf = new Float32Array(3072); return { buf, payload: { at: 0, live: false, gr: buf.subarray(0, 0), bands: 1 } }; }
    if (kd === 1) { const inB = new Float32Array(1024), outB = new Float32Array(1024), keyB = new Float32Array(1024); return { inB, outB, keyB, payload: { at: 0, live: false, in: inB.subarray(0, 0), out: outB.subarray(0, 0), key: null } }; }
    if (kd === 2) { const inB = new Float32Array(96).fill(-120), outB = new Float32Array(96).fill(-120); return { inB, outB, payload: { at: 0, live: false, in: inB, out: outB } }; }
    const pool = Array.from({ length: 2048 }, () => ({ at: 0, level: 0 })); return { pool, payload: { at: 0, live: false, hits: [] } };
  };
  const flushTaps = () => {
    if (tapWatchers.size === 0 || !m._s88_tap_pack || !m._s88_tap_data) return;
    const len = m._s88_tap_pack(-1);
    if (len <= 0) return;
    const ptr = m._s88_tap_data();
    const bytes = m.HEAPU8.subarray(ptr, ptr + len);
    const dv = new DataView(bytes.buffer, bytes.byteOffset, len);
    for (let off = 0; off + 24 <= len;) {
      const id = dv.getUint32(off, true), kind = bytes[off + 4], bands = bytes[off + 5] || 1, flags = bytes[off + 6];
      const fresh = (flags & 1) !== 0, hasKey = (flags & 2) !== 0, count = dv.getUint32(off + 8, true), padded = dv.getUint32(off + 12, true), at = dv.getFloat64(off + 16, true);
      const pOff = off + 24; off = pOff + padded; if (off > len) break;
      const w = tapWatchers.get(id); if (!w || w.kind !== kind || !fresh) continue;
      const pay = w.state.payload; pay.at = at; pay.live = true;
      if (kind === 0) { const tot = Math.min(bands * count, w.state.buf.length); for (let i = 0; i < tot; ++i) w.state.buf[i] = dv.getFloat32(pOff + i * 4, true); pay.gr = w.state.buf.subarray(0, tot); pay.bands = bands; }
      else if (kind === 1) { const n = Math.min(count, w.state.inB.length); for (let i = 0; i < n; ++i) { w.state.inB[i] = dv.getFloat32(pOff + i * 4, true); w.state.outB[i] = dv.getFloat32(pOff + (count + i) * 4, true); } pay.in = w.state.inB.subarray(0, n); pay.out = w.state.outB.subarray(0, n); if (hasKey) { for (let i = 0; i < n; ++i) w.state.keyB[i] = dv.getFloat32(pOff + (count * 2 + i) * 4, true); pay.key = w.state.keyB.subarray(0, n); } else pay.key = null; }
      else if (kind === 2) { const n = Math.min(96, count); for (let i = 0; i < n; ++i) { w.state.inB[i] = dv.getFloat32(pOff + i * 4, true); w.state.outB[i] = dv.getFloat32(pOff + (n + i) * 4, true); } }
      else if (kind === 4) {
        pay.heard = Float32Array.from({length:count}, (_,i)=>dv.getFloat32(pOff+4*i,true));
        pay.given = Float32Array.from({length:count}, (_,i)=>dv.getFloat32(pOff+4*(count+i),true));
      }
      else if (kind === 3) { const n = Math.min(count, w.state.pool.length); pay.hits.length = n; for (let i = 0; i < n; ++i) { const s = w.state.pool[i]; s.at = dv.getFloat64(pOff + i * 16, true); s.level = dv.getFloat32(pOff + i * 16 + 8, true); pay.hits[i] = s; } }
      w.fn(pay);
    }
  };
  // (the chores a page's engine does between two blocks: what the song before had goes, and what this one had no room for comes)
  let since = 0;
  const chores = () => { if (since && (++since === 8 || since === 40 || since % 160 === 0)) P.run(read, () => m._s88_status(0)); if (since > 1000) since = 0; };
  return {
    rate,
    call(/** @type {string} */ cmd, /** @type {any[]} */ ...args) {
      if (cmd === 'setSong') since = 1;
      const a = text(cmd),
        b = text(JSON.stringify(args)),
        r = JSON.parse(P.run(read, () => m.UTF8ToString(m._s88_call(a, b))));
      m._free(a);
      m._free(b);
      return r;
    },
    process(/** @type {number} */ n) {
      m._s88_process(n);
      chores();
      if (tapWatchers.size > 0) {
        tapFrames += 30 * n;
        if (tapFrames >= rate) { tapFrames %= rate; flushTaps(); }
      }
      const l = m._s88_out_left() >> 2,
        r = m._s88_out_right() >> 2;
      return [m.HEAPF32.subarray(l, l + n), m.HEAPF32.subarray(r, r + n)];
    },
    watch(/** @type {any} */ place, /** @type {string} */ kind, /** @type {(data: any) => void} */ fn, /** @type {{ hz?: number }} */ opts) {
      if (typeof fn !== 'function') throw new Error('Tap watcher requires a callback function.');
      const [pk, idx, slot] = parsePlace(place);
      const kd = /** @type {Record<string, number>} */ (TAP_KINDS)[String(kind)];
      if (kd == null) throw new Error('Unknown tap kind: use gain, level, spectrum, hits, or pitch.');
      if (tapWatchers.size >= 8) throw new Error('At most eight taps can be watched at once.');
      if (!m._s88_tap_watch) throw new Error('Engine taps require a rebuilt WebAssembly module.');
      const id = m._s88_tap_watch(pk, idx, slot, kd);
      if (id < 0) throw new Error(m._s88_tap_error ? m.UTF8ToString(m._s88_tap_error()) : 'Tap watch failed.');
      const w = { id, kind: kd, fn, hz: (opts && opts.hz) || 30, state: makeTapState(kd) };
      tapWatchers.set(id, w);
      return () => {
        if (!tapWatchers.has(id)) return;
        tapWatchers.delete(id);
        if (m._s88_tap_stop) m._s88_tap_stop(id);
      };
    },
    status: () => JSON.parse(m.UTF8ToString(m._s88_status(0))),
    free() {
      tapWatchers.clear();
      if (m._s88_tap_stop_all) m._s88_tap_stop_all();
    },
  };
};
