// The engine with no screen and no loudspeaker, in node, as ui/web-backend.js makes it in a browser: what a test
// listens with (tools/spl-test-worker.js), and the manual's cells (tools/manual/machine.mjs).
'use strict';
const fs = require('fs'),
  path = require('path');
const UI = path.join(__dirname, '../ui');

/** @param {number} rate */
module.exports = async function offline(rate) {
  const wasmBinary = fs.readFileSync(path.join(UI, 's88engine.wasm'));
  const m = await require('../ui/s88engine.js')({ wasmBinary, print() {}, printErr() {} });
  const text = (/** @type {string} */ s) => {
    const n = m.lengthBytesUTF8(s) + 1,
      p = m._malloc(n);
    m.stringToUTF8(s, p, n);
    return p;
  };
  m._s88_init(rate, 128);
  for (const [load, name] of [
    [m._s88_load_library, 'samples'],
    [m._s88_load_tables, 'tables'],
  ]) {
    const wav = fs.readFileSync(path.join(UI, name + '.wav')),
      json = text(fs.readFileSync(path.join(UI, name + '.json'), 'utf8'));
    const at = m._malloc(wav.length);
    m.HEAPU8.set(wav, at);
    load(json, at, wav.length);
    m._free(at);
    m._free(json);
  }
  return {
    rate,
    call(/** @type {string} */ cmd, /** @type {any[]} */ ...args) {
      const a = text(cmd),
        b = text(JSON.stringify(args)),
        r = JSON.parse(m.UTF8ToString(m._s88_call(a, b)));
      m._free(a);
      m._free(b);
      return r;
    },
    process(/** @type {number} */ n) {
      m._s88_process(n);
      const l = m._s88_out_left() >> 2,
        r = m._s88_out_right() >> 2;
      return [m.HEAPF32.subarray(l, l + n), m.HEAPF32.subarray(r, r + n)];
    },
    status: () => JSON.parse(m.UTF8ToString(m._s88_status(0))),
    free() {},
  };
};
