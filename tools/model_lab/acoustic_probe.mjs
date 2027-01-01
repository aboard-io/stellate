// Generalized isolated-note probe through the shipping WASM engine.
// Usage: node tools/model_lab/acoustic_probe.mjs <preset_id> <lo_midi> <hi_midi> <out_raw>
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { runInNewContext } from 'node:vm';
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';

const require = createRequire(import.meta.url);
const read = f => readFileSync(new URL('../../ui/' + f, import.meta.url));
const window = {};
const fetch = async f => ({ ok: true, text: async () => read(f).toString() });
for (const f of ['os/core/spl.js', 'spl-bridge.js', 'model.js', 'model-tuning.js', 'model-kit.js']) {
  runInNewContext(read(f).toString(), { window, fetch, performance, structuredClone, TextEncoder, TextDecoder, console });
}
const spl = window.S88SplBridge;
await spl.ensureReady();
const kit = window.S88ModelKit.build(spl.meta, spl.physicalInstrument);
const engine = require('../../ui/s88engine.js');
const wasmBinary = read('s88engine.wasm');

const [presetId, loArg, hiArg, outRaw] = process.argv.slice(2);
assert.ok(presetId && loArg && hiArg && outRaw, 'Usage: acoustic_probe.mjs <preset> <lo> <hi> <out.raw>');
const lo = Number(loArg);
const hi = Number(hiArg);

let e;
function call(cmd, ...args) {
  const str = s => { const b = Buffer.from(s + '\0'), p = e._malloc(b.length); e.HEAPU8.set(b, p); return p; };
  const a = str(cmd), b = str(JSON.stringify(args));
  const result = JSON.parse(e.UTF8ToString(e._s88_call(a, b)));
  e._free(a); e._free(b);
  return result;
}
function blocks(n) {
  const a = new Float32Array(n * 128);
  for (let i = 0; i < n; ++i) {
    e._s88_process(128);
    const p = e._s88_out_left() >> 2;
    a.set(e.HEAPF32.subarray(p, p + 128), 128 * i);
  }
  assert.ok(a.every(Number.isFinite), 'Non-finite output for ' + presetId);
  return a;
}

const { patch } = await kit.preset(presetId);
patch.slop = 0;
const mix = { monoBass: 0, comp: 0, tape: 0, limiter: 0, dither: 0 };
const song = JSON.stringify({ v: 5, tracks: [{ mode: 0, patch }], mix, machine: { dac: 'CLEAN' } });

const rows = [];
for (let key = lo; key <= hi; key++) {
  for (const velocity of [54, 84]) {
    e = await engine({ wasmBinary });
    e._s88_init(48000, 128);
    assert.ok(call('setSong', song, 1));
    blocks(32);
    call('noteOn', 0, key, velocity);
    const x = blocks(160);
    rows.push(Buffer.from(x.buffer));
    call('noteOff', 0, key);
  }
}
mkdirSync(dirname(outRaw), { recursive: true });
writeFileSync(outRaw, Buffer.concat(rows));
